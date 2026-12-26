"""把烘好的石头拼成一套：排版、叠山、写零件库。blender -b -P stones_pack.py -- set=qing
贴图另由 scripts/walk/stone_sheets.py 照同一份排版拼。零件叫「名字|q-taihu」「名字~far|q-qing」。"""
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
from pack import pack  # noqa: E402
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


def around(ob, name):
    """转一圈看剪影：不能像人、像动物、像家具、像圈。"""
    kit.dress(ob, kit.paint('Shade', 1.))
    p = kit.points(ob)
    c = (p.max(0) + p.min(0)) / 2
    r = max(p[:, 2].max(), np.linalg.norm(p[:, :2] - c[:2], axis=1).max() * 1.5)
    for k in range(8):
        a = k * np.pi / 4
        kit.look(CACHE.parent / f'圈-{name}-{k}.jpg', (c[0] + np.sin(a) * r * 1.9, c[1] - np.cos(a) * r * 1.9, p[:, 2].max() * .6), (c[0], c[1], p[:, 2].max() * .45), (420, 320), 50, 6, sun=(52, 0, np.degrees(a) + 48), power=4., sky=.4)


def shade(ob, soil, low=.30):
    """石头挨着石头的地方压暗：每个点往外看，有多少方向被挡住。"""
    p, n = kit.points(ob), kit.normals(ob)
    tree = BVHTree.FromPolygons([Vector(v) for v in p], [tuple(f.vertices) for f in ob.data.polygons])
    q = np.random.default_rng(1)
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
    v = low + (1 - low) * out ** 1.25
    kit.colour(ob, np.stack([v, v, np.where(soil, 0, v)], 1), 'Shade')  # 蓝比红少的地方是土
    return ob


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
    piles.setdefault(name, [(name, (0, 0, 0), one, (1, 1, 1))])
for name, bits in piles.items():
    for far in (False,) if 'try' in opt else (False, True):
        ob, soil = build(name, bits, far, hills.get(name))
        if name in hills:
            kit.say(name, '远' if far else '近', '面', len(ob.data.polygons), '八面剪影各几块', outline(kit.points(ob), np.array([tuple(f.vertices) for f in ob.data.polygons])))
        shade(ob, soil)
        parts[f'{name}{"~far" if far else ""}|q-{which}'] = kit.tris(ob, 'Shade')
        if 'round' in opt and not far:
            around(ob, name)
        kit.drop(ob)
if 'try' in opt:
    raise SystemExit
kit.write(OUT / f'{which}.bin', parts, {'note': '石头由 scripts/walk/blender/stones.py 捏，贴图 stone/%s_d、_n' % which})
pack(OUT / f'{which}.bin')
kit.say('压成', (OUT / f'{which}.bin').stat().st_size // 1024, 'KB')
