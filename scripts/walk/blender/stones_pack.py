"""把烘好的石头拼成一套：排版、叠山、写零件库。blender -b -P stones_pack.py -- set=qing
叠山不拼成大网格，只存哪块石头摆哪儿、哪些面看得见、每个点多暗（stonePile 在网页里照着拼），三十米的山只要几十 KB。
贴图另由 scripts/walk/stone_sheets.py 照同一份排版拼。零件叫「名字|q-taihu」「名字~far|q-qing」。"""
import base64
import importlib
import json
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit  # noqa: E402
from pack import add, pack, unpack  # noqa: E402
from stone_pile import buried, outline, sound, under  # noqa: E402

opt = kit.args()
which = opt.get('set', 'taihu')
lib = importlib.import_module(f'stones_{which}')
CACHE = Path('D:/Projects/myProject/虹桥试做/石头/cache')
OUT = kit.OUT / 'stone'
OUT.mkdir(exist_ok=True)
kit.clean()
have = {k: dict(np.load(CACHE / f'{k}.npz')) for k in lib.ALL if (CACHE / f'{k}.npz').exists()}
if 'try' in opt:  # 没烘之前先试叠：只出转圈图
    have = {k: {**dict(np.load(CACHE / f'{k}-形.npz')), 'ao': np.zeros((64, 64))} for k in lib.ALL if (CACHE / f'{k}-形.npz').exists()}


def layout(sizes, wide=2048):
    """大的先放，一格一格往里塞。"""
    cell = 64
    n = wide // cell
    full, out, deep = np.zeros((n * 4, n), bool), {}, 0
    for name, s in sorted(sizes.items(), key=lambda v: -v[1]):
        k = -(-s // cell)
        y, x = next((y, x) for y in range(n * 4) for x in range(n - k + 1) if not full[y:y + k, x:x + k].any())
        full[y:y + k, x:x + k] = True
        out[name] = (x * cell, y * cell, s)
        deep = max(deep, (y + k) * cell)
    return out, wide, 1 << int(np.ceil(np.log2(deep)))


where, W, H = layout({k: v['ao'].shape[0] for k, v in have.items()})
(CACHE / f'{which}.json').write_text(json.dumps({'where': where, 'w': W, 'h': H}, ensure_ascii=False), encoding='utf8')
kit.say('排版', W, H, where)


def sheet_uv(uv, name):
    x, y, s = where[name]
    return np.stack([(x + uv[..., 0] * s) / W, 1 - (y + (1 - uv[..., 1]) * s) / H], -1)


def build(name, bits, far=False, hill=None):
    """bits：[(哪块, 位置, 转, 大小)]；合成一个网格，uv 指到总图上。"""
    f = 'far_' if far else ''
    P, T, U, at = [], [], [], 0
    far_have = {k: {'co': v[f + 'co'], 'tri': v[f + 'tri']} for k, v in have.items()}
    hid = buried(bits, far_have) if hill else None
    for i, (kind, move, turn, size) in enumerate(bits):
        one = have[kind]
        p, t = (one[f + 'co'] * np.asarray(size)) @ np.asarray(turn).T + np.asarray(move), one[f + 'tri']
        uv = sheet_uv(one[f + 'uv'], kind)
        if hill:  # 埋在别的石头里、山芯里、地底下的面去掉
            keep = ~hid[i] & (hill.cull(p, t) if hasattr(hill, 'cull') else (p[t][..., 2] > -.30).any(1))
            t, uv = t[keep], uv[keep]
        P.append(p)
        T.append(t + at)
        U.append(uv)
        at += len(p)
    if hasattr(hill, 'body'):  # 山芯：露出来的地方画土和草，料子里认顶点颜色
        p, t = hill.body(.42 if far else .22)
        P.append(p)
        T.append(t + at)
        U.append(np.full((len(t), 3, 2), .5) + np.array(((0, 0), (1e-4, 0), (0, 1e-4)))[None])
    ob = kit.make(name, np.concatenate(P), np.concatenate(T).tolist(), np.concatenate(U).reshape(-1, 2))
    soil = np.zeros(len(ob.data.vertices), bool)
    if hasattr(hill, 'body'):
        soil[at:] = True
    kit.only(ob)
    bpy.ops.object.shade_smooth_by_angle(angle=np.radians(28 if which == 'qing' else 75))
    return ob, soil


def dim(p, n, tree, low=.30, seed=1):
    """石头挨着石头的地方压暗：每个点往外看，有多少方向被挡住。"""
    q = np.random.default_rng(seed)
    ways = q.normal(size=(28, 3))
    ways /= np.linalg.norm(ways, axis=1, keepdims=True)
    ways[:, 2] = np.abs(ways[:, 2])  # 天光从上半边来
    out = np.ones(len(p))
    for i, (a, b) in enumerate(zip(p, n)):
        see = ways[(ways @ b) > .05]
        if len(see) == 0:
            out[i] = .5
            continue
        o = Vector(a + b * .02)
        hit = sum(1 - (h[3] / 1.4) for h in (tree.ray_cast(o, Vector(w), 1.4) for w in see) if h[0] is not None)
        out[i] = 1 - hit / len(see)
    return low + (1 - low) * out ** 1.25


def grove(p, t):
    return BVHTree.FromPolygons([Vector(v) for v in p], np.asarray(t).tolist())


def shade(ob, soil):
    v = dim(kit.points(ob), kit.normals(ob), grove(kit.points(ob), [tuple(f.vertices) for f in ob.data.polygons]))
    kit.colour(ob, np.stack([v, v, np.where(soil, 0, v)], 1), 'Shade')  # 蓝比红少的地方是土
    return ob


TURN = np.array(((1, 0, 0), (0, 0, 1), (0, -1, 0.)))  # 这里 z 朝上，网页里 y 朝上
pic = lambda a: base64.b64encode(np.asarray(a).tobytes()).decode()


def nibbles(v):
    v = np.round((np.concatenate([v, np.zeros(len(v) % 2)]) - .25) / .75 * 15).clip(0, 15).astype('u1')
    return pic(v[::2] | v[1::2] << 4)


def lay(name, hill, stock):
    """一座山写成摆法：at 是每块 哪种、位置（毫米）、四元数（千分）、三向大小（百分）；keep 是哪些面看得见；dark 是用得着的点多暗。"""
    from mathutils import Matrix
    kinds = sorted({b[0] for b in hill.out})
    rows = []
    for kind, move, turn, size in hill.out:
        w = Matrix((TURN @ np.asarray(turn) @ TURN.T).tolist()).to_quaternion()
        rows.append([kinds.index(kind), *np.round(TURN @ np.asarray(move) * 1000).astype(int).tolist(), *(round(v * 1000) for v in (w.x, w.y, w.z, w.w)), *(round(float(size[i]) * 100) for i in (0, 2, 1))])
    out = {'kinds': kinds, 'at': [v for r in rows for v in r]}
    for far in (False, True):
        mine = {k: dict(zip(('co', 'n', 'tri'), stock[f'{k}{"~far" if far else ""}|q-{which}'])) for k in kinds}
        mine = {k: {'co': v['co'] @ TURN, 'n': v['n'] @ TURN, 'tri': v['tri']} for k, v in mine.items()}
        hid = buried(hill.out, mine)
        P, N, T, keep, at = [], [], [], [], 0
        for i, (kind, move, turn, size) in enumerate(hill.out):
            one, size, turn = mine[kind], np.asarray(size), np.asarray(turn)
            p, t = (one['co'] * size) @ turn.T + np.asarray(move), one['tri']
            ok = ~hid[i] & (hill.cull(p, t) if hasattr(hill, 'cull') else (p[t][..., 2] > -.30).any(1))
            n = (one['n'] / size) @ turn.T
            used = np.unique(t[ok])
            P.append(p), N.append(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)), T.append(t[ok] + at), keep.append((ok, used + at))
            at += len(p)
        soil = {}
        if hasattr(hill, 'body'):
            p, t = hill.body(.55 if far else .26)
            p = p[np.unique(t)]
            t = np.unique(t, return_inverse=True)[1].reshape(-1, 3)
            n = np.zeros_like(p)
            g = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
            for k in range(3):
                np.add.at(n, t[:, k], g)
            P.append(p), N.append(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)), T.append(t + at)
        co, nor, tri = np.concatenate(P), np.concatenate(N), np.concatenate(T)
        tree = grove(co, tri)
        used = np.concatenate([u for _, u in keep])
        part = {'keep': pic(np.packbits(np.concatenate([k for k, _ in keep]), bitorder='little')), 'dark': nibbles(dim(co[used], nor[used], tree))}
        if hasattr(hill, 'body'):
            part['soil'] = {'p': np.round(p @ TURN.T * 100).astype(int).ravel().tolist(), 't': t.ravel().tolist(), 'dark': nibbles(dim(p, N[-1], tree))}
        out['far' if far else 'near'] = part
        kit.say(name, '远' if far else '近', '面', len(tri), '八面剪影各几块', outline(co, tri))
    return out


parts, size = {}, {}
one = np.eye(3)
piles, hills = {}, {}
for name, fn in getattr(lib, 'PILES', {}).items():
    try:
        hill = fn(have)
    except KeyError as e:
        kit.say(name, '还缺', e)
        continue
    piles[name], hills[name] = hill.out, hill
    core = getattr(hill, 'core', None)
    got = sound(hill.out, have, lambda p, t: BVHTree.FromPolygons([Vector(v) for v in p], t.tolist()), core)
    kit.say(name, got, '接住不到三分之一', [f'{hill.out[i][0]}@{np.round(hill.out[i][1], 1).tolist()} {u:.2f}' for i, u in enumerate(under(hill.out, have, core)) if u < 1 / 3], hill.note)
for name in have:
    piles.setdefault(name, [(name, (0, 0, -getattr(lib, 'SINK', {}).get(name, 0)), one, (1, 1, 1))])
for name, bits in piles.items():
    if name in hills:
        continue
    for far in (False, True):
        ob, soil = build(name, bits, far)
        shade(ob, soil)
        parts[f'{name}{"~far" if far else ""}|q-{which}'] = kit.tris(ob, 'Shade')
        kit.drop(ob)
if 'try' in opt:
    raise SystemExit
kit.write(OUT / f'{which}.bin', parts, {'note': '石头由 scripts/walk/blender/stones.py 捏，贴图 stone/%s_d、_n' % which})
pack(OUT / f'{which}.bin')
stock = unpack(OUT / f'{which}.bin')[1]
add(OUT / f'{which}.bin', {'piles': {k: lay(k, h, stock) for k, h in hills.items()}})
kit.say('压成', (OUT / f'{which}.bin').stat().st_size // 1024, 'KB')
