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
from stone_skin import SKIN  # noqa: E402

opt = kit.args()
which = opt.get('set', 'taihu')
lib = importlib.import_module(f'stones_{which}')
CACHE = Path('D:/Projects/myProject/虹桥试做/石头二/cache')
OUT = kit.OUT / 'stone'
OUT.mkdir(exist_ok=True)
kit.clean()
have = {k: dict(np.load(CACHE / f'{k}.npz')) for k in lib.ALL if (CACHE / f'{k}.npz').exists()}
if 'try' in opt:  # 没烘之前先试叠：只出转圈图
    have = {k: {**dict(np.load(CACHE / f'{k}-形.npz')), 'ao': np.zeros((64, 64))} for k in lib.ALL if (CACHE / f'{k}-形.npz').exists()}


def layout(sizes):
    """大的先放，一格一格往里塞。总图多大、哪一条留给石皮写死在 stone_skin.py：狮子林、大石头的贴图坐标都照它算的，不能跟着变。"""
    cell, (wide, high) = 64, SKIN[which]['sheet']
    n, (x0, y0), (w, h) = wide // cell, SKIN[which]['at'], SKIN[which]['size']
    full, out = np.zeros((high // cell, n), bool), {}
    full[y0 // cell:(y0 + h) // cell, x0 // cell:(x0 + w) // cell] = True
    for name, s in sorted(sizes.items(), key=lambda v: -v[1]):
        k = -(-s // cell)
        y, x = next((y, x) for y in range(high // cell - k + 1) for x in range(n - k + 1) if not full[y:y + k, x:x + k].any())
        full[y:y + k, x:x + k] = True
        out[name] = (x * cell, y * cell, s)
    if which == 'taihu':
        assert out.get('独乐峰') == (0, 0, 1024), '独乐峰的皮要在左上角，狮子林借着它'
    return out, wide, high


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


def shell(name, hill, most, step=.14):
    """整座山的远处简化版：把石头和山芯画成一格格的实心块，外皮抹一遍，减到 most 个面。剪影照着近处的走，换的时候不跳。
    贴图坐标：每个面各自贴着一块大石头的皮，远看只要有石头的斑驳就行。"""
    import openvdb
    from stone_pile import maps
    P = [(have[k]['co'] * np.asarray(s)) @ np.asarray(t).T + np.asarray(m) for k, m, t, s in hill.out]
    lo, hi = np.min([p.min(0) for p in P], 0) - .5, np.max([p.max(0) for p in P], 0) + .5
    lo[2] = -.5
    n = np.ceil((hi - lo) / step).astype(int)
    xs, ys, zs = (lo[i] + np.arange(n[i]) * step for i in range(3))
    full = np.zeros(n, bool)
    x, y = np.meshgrid(xs, ys, indexing='ij')
    if hasattr(hill, 'core'):
        for i, z in enumerate(zs):
            at = np.stack([x, y, x * 0 + z], -1)
            full[..., i] = hill.inside(at, 0) if hasattr(hill, 'inside') else hill.core(x, y) > z
    for (kind, *_), p in zip(hill.out, P):
        a, low, top = maps(p, have[kind]['tri'])  # maps 的格子是 .04 米，取离得最近的那格
        i = np.nonzero((xs > p[:, 0].min()) & (xs < p[:, 0].max()))[0]
        j = np.nonzero((ys > p[:, 1].min()) & (ys < p[:, 1].max()))[0]
        u, v = np.clip(np.round(xs[i] / .04).astype(int) - a[0], 0, low.shape[0] - 1), np.clip(np.round(ys[j] / .04).astype(int) - a[1], 0, low.shape[1] - 1)
        under_, over = low[np.ix_(u, v)][..., None], top[np.ix_(u, v)][..., None]
        full[np.ix_(i, j)] |= (zs >= under_ - step * .3) & (zs <= over + step * .3)
    d = full.astype('f4')
    for ax in (0, 1, 2):
        d = np.apply_along_axis(lambda r: np.convolve(r, (.25, .5, .25), 'same'), ax, d).astype('f4')
    grid = openvdb.FloatGrid(1.)
    grid.copyFromArray(np.ascontiguousarray(.5 - d, 'f4'))
    p, tri, quad = grid.convertToPolygons(0., 0.)
    ob = kit.make(name, np.asarray(p) * step + lo, np.asarray(quad).tolist() + np.asarray(tri).tolist())
    kit.only(ob)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    mod = ob.modifiers.new('d', 'TRIANGULATE')
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mod = ob.modifiers.new('d', 'DECIMATE')
    mod.ratio = most / len(ob.data.polygons)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    co, t = kit.points(ob), np.array([tuple(f.vertices) for f in ob.data.polygons])
    kit.drop(ob)
    t = t[(co[t][..., 2] > -.25).any(1)]
    g = np.cross(co[t[:, 1]] - co[t[:, 0]], co[t[:, 2]] - co[t[:, 0]])
    nor = np.zeros_like(co)
    for k in range(3):
        np.add.at(nor, t[:, k], g)
    nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-9)
    flat = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    dark = dim(co, nor, grove(co, t))
    big = max(where, key=lambda k: where[k][2])
    ux, uy, us = where[big]
    q, uv = np.random.default_rng(3), np.zeros((len(t), 3, 2))
    a = np.abs(flat)
    side = np.where((a[:, 2] > a[:, 0]) & (a[:, 2] > a[:, 1]), 2, np.where(a[:, 0] > a[:, 1], 0, 1))
    for f, c in enumerate(co[t]):
        w = c[:, {0: [1, 2], 1: [0, 2], 2: [0, 1]}[side[f]]] * 150  # 一米一百五十点，和近处差不多密
        w -= w.min(0)
        w *= min(1, us * .8 / max(w.max(), 1))
        w += q.uniform(0, us * .9 - w.max(0)) + us * .05
        uv[f] = (w + (ux, uy)) / (W, H)
    uv[..., 1] = 1 - uv[..., 1]
    nor = nor[t] * .5 + flat[:, None] * .5
    nor /= np.maximum(np.linalg.norm(nor, axis=2, keepdims=True), 1e-9)
    kit.say(name, '更远', '面', len(t), '最高', round(float(co[:, 2].max()), 2), '近处最高', round(float(hi[2] - .5), 2))
    v = np.repeat(dark[t].reshape(-1, 1), 3, 1)
    return {'position': co[t].reshape(-1, 3) @ TURN.T, 'normal': nor.reshape(-1, 3) @ TURN.T, 'uv': uv.reshape(-1, 2), 'color': np.concatenate([v, np.ones((len(v), 1))], 1)}, np.arange(len(t) * 3)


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
    if 'fast' in opt:  # 摆法没动、上次查过了，不再查一遍
        continue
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
FAR = getattr(lib, 'FAR', {})
for name, hill in hills.items():
    parts[f'{name}~shell|q-{which}'] = shell(name, hill, FAR.get(name, 700))
ALONE = getattr(lib, 'ALONE', {})  # 只有一处用的大山另存一个文件，别的城只要单块石头，不用多下载
for file, names in ALONE.items():
    mine = {f'{k}~shell|q-{which}': parts.pop(f'{k}~shell|q-{which}') for k in names}
    kit.write(OUT / f'{file}.bin', mine)
    pack(OUT / f'{file}.bin')
kit.write(OUT / f'{which}.bin', parts, {'note': '石头由 scripts/walk/blender/stones.py 捏，贴图 stone/%s_d、_n' % which})
pack(OUT / f'{which}.bin')
stock = unpack(OUT / f'{which}.bin')[1]
laid = {k: lay(k, h, stock) for k, h in hills.items()}
# solid：挡路的块，写法和地标一样（walk-marks.ts 的 Solid），x、z 是网页里的方向
solid = {k: fn(hills.get(k)) for k, fn in getattr(lib, 'SOLID', {}).items()}
for file, names in ALONE.items():
    add(OUT / f'{file}.bin', {'piles': {k: laid.pop(k) for k in names}})
    kit.say(file, '压成', (OUT / f'{file}.bin').stat().st_size // 1024, 'KB')
add(OUT / f'{which}.bin', {'piles': laid, 'solid': solid})
kit.say('压成', (OUT / f'{which}.bin').stat().st_size // 1024, 'KB')
