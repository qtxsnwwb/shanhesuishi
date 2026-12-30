"""只有一块的大石头：玲峰（文源阁）、神运峰（艮岳）、桃花洞（武陵春色）。太大，没法像小石头那样单独烘一张贴图，用总图里能接着铺的石皮。
blender -b -P stones_big.py -- only=玲峰 [look] 。做好的存在 石头二/大/，由 graft.py 放进各自的零件文件，别的零件不动。

玲峰：北太湖石，产自北京房山，高六米多，正面看像翻卷的乌云，有八十四个孔；立在文源阁前水池当中，底下是大条石拼的平座。出处见 docs/圆明园与颐和园方案.md。
      每个孔在哪儿、背面什么样没有记载，是示意；石上刻的诗没有拓片可照，不做假字。
神运峰：祖秀《华阳宫记》说广约百围、高约六仞，立在路当中，外头有石亭罩着。没说长什么样，只能照太湖石的常态做成一座大峰，形状全是示意。
桃花洞：青石堆的山洞，今人说高约三米半、宽三米、深八米，能行船。山形、石块怎么堆是示意。
坐标：x 向东、y 向北（网页里 z = −y）、z 朝上。"""
import math
import pickle
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit  # noqa: E402
import stone_lib as L  # noqa: E402
from kit import noise, st  # noqa: E402
from stone_lib import Rock  # noqa: E402
from stone_skin import wrap  # noqa: E402
from stones_taihu import weather  # noqa: E402

A = np.array
opt = kit.args()
HOME = Path(opt.get('out', 'D:/Projects/myProject/虹桥试做/石头二'))
(HOME / '大').mkdir(exist_ok=True)


# ---------- 出件 ----------
def tree_of(ob):
    return BVHTree.FromPolygons([Vector(v) for v in kit.points(ob)], [tuple(f.vertices) for f in ob.data.polygons])


def dark(p, n, tree, reach=1.4, low=.30, seed=1):
    """每个点往天上看，有多少方向被挡住。"""
    q = np.random.default_rng(seed)
    ways = q.normal(size=(30, 3))
    ways /= np.linalg.norm(ways, axis=1, keepdims=True)
    ways[:, 2] = np.abs(ways[:, 2]) * .9 - .1
    out = np.ones(len(p))
    for i, (a, b) in enumerate(zip(p, n)):
        see = ways[(ways @ b) > .08]
        if len(see):
            o = Vector(a + b * .03)
            hit = [tree.ray_cast(o, Vector(w), reach) for w in see]
            out[i] = 1 - sum(1 - h[3] / reach for h in hit if h[0] is not None) / len(see)
        else:
            out[i] = .5
    return low + (1 - low) * out ** 1.2


def dress(ob, which, across, up, scale=1., sharp=75, soil=None, reach=1.4, extra=None):
    """贴皮、算暗、拆成零件。across(点, 朝向轴) 横着走多远，up(点) 竖着多高。"""
    co = kit.points(ob)
    tri = A([tuple(f.vertices) for f in ob.data.polygons])
    g = np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]])
    n = np.zeros_like(co)
    for k in range(3):
        np.add.at(n, tri[:, k], g)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    axis = np.argmax(np.abs(n[tri].mean(1)) * (1, 1, .82), axis=1)
    u, v = across(co[tri], axis), up(co[tri], axis)
    uv = wrap(which, u, v, scale)
    if ob.data.uv_layers:
        ob.data.uv_layers.remove(ob.data.uv_layers.active)
    ob.data.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype('f4').ravel())
    kit.only(ob)
    bpy.ops.object.shade_smooth_by_angle(angle=np.radians(sharp))
    d = dark(co, n, tree_of(ob), reach)
    if extra is not None:
        d = np.clip(d * extra(co, n), .16, 1)
    kit.colour(ob, np.stack([d, d, np.where(soil(co, n), 0, d) if soil else d], 1), 'Shade')
    v, i = kit.tris(ob, 'Shade')
    snap = lambda a, k: a.min(0) + np.round((a - a.min(0)) / np.maximum(np.ptp(a, 0), 1e-6) * k) / k * np.ptp(a, 0)  # 存得粗一点好压
    out = {'position': snap(v['position'], 65535 // 12), 'normal': np.round(v['normal'] * 127 / 6) * 6 / 127, 'uv': snap(v['uv'], 65535 // 24), 'color': np.round(v['color'] * 20) / 20}
    _, first, back = np.unique(np.concatenate([np.round(a * 1e5) for a in out.values()], 1), axis=0, return_index=True, return_inverse=True)
    return {k: a[first] for k, a in out.items()}, back.ravel()[i]


def look(ob, name, eyes, at, size=(620, 760), lens=50):
    kit.colour(ob, (.42, .43, .43), 'Grey')
    kit.dress(ob, kit.paint('Grey', .9))
    for tag, e in eyes.items():
        a = math.degrees(math.atan2(e[0] - at[0], -(e[1] - at[1])))
        kit.look(HOME / '样' / f'{name}-{tag}.jpg', e, at, size, lens, 12, sun=(52, 0, a + 48), power=4.2, sky=.38)


def around(h, far, up):
    return {k: (math.sin(math.radians(a)) * far, -math.cos(math.radians(a)) * far, up) for k, a in (('前', 0), ('右', 90), ('后', 180), ('左', 270))}


# ---------- 玲峰 ----------
FACE = ((-1.15, -.8), (-1.30, .6), (-1.18, 1.5), (-1.50, 2.3), (-1.72, 3.1), (-1.95, 3.9), (-2.02, 4.7), (-1.72, 5.4), (-1.15, 5.78), (-.50, 5.72), (.10, 6.02), (.80, 6.28), (1.42, 6.02), (1.82, 5.4), (1.92, 4.7), (1.66, 4.0), (1.76, 3.2), (1.50, 2.4), (1.28, 1.5), (1.40, .6), (1.30, -.8))  # 上大下小，像一团乌云压着：中间鼓、上头小的，挖了孔就像人


def in_ring(ring, x, z):
    on = False
    for (a, b), (c, d) in zip(ring, ring[1:] + ring[:1]):
        if (b > z) != (d > z) and x < (c - a) * (z - b) / (d - b) + a:
            on = not on
    return on


def lingfeng(step=.022):
    q = np.random.default_rng(84)
    r = Rock((-2.45, -1.55, -.45), (2.50, 1.55, 6.60), step, .13, 1.1, 84)
    r.plate(FACE, ((-.5, .96, .0), (.6, .90, .03), (1.6, .84, -.05), (2.8, .90, .06), (4.2, .88, -.04), (5.4, .82, .03), (6.4, .54, .0)), edge=.60, rough=.10, seed=84)
    # 翻卷的云头：一团团从石面上拱出来，底下掏空，前后都有，高低错开
    for x, y, z, s in ((-1.30, -.52, 3.80, .62), (-.30, -.70, 4.74, .52), (.72, -.62, 5.30, .50), (1.22, -.60, 3.10, .62), (.10, -.80, 3.30, .56), (-.82, -.66, 2.30, .50), (.62, -.74, 1.90, .52), (-.30, -.80, 1.10, .50), (.84, -.60, .50, .52),
                       (-1.20, .58, 3.30, .60), (-.60, .70, 4.50, .54), (.52, .66, 4.86, .56), (1.10, .62, 3.60, .56), (.20, .78, 2.60, .58), (-.70, .72, 1.40, .52), (.80, .70, 1.10, .54)):
        r.egg((x, y, z), (s * 1.05, s * .74, s * .78), .20, power=2.4, rough=.08, seed=int(z * 100), wave=.7)
        way = 1 if y > 0 else -1
        r.tube([(x - s * .95, y + way * s * .42, z - s * .72), (x, y + way * s * .66, z - s * 1.02), (x + s * .95, y + way * s * .40, z - s * .66)], [s * .16, s * .34, s * .16], .12, True)
    # 八十四个孔：正反两面六十六个，二十多个穿透，其余是深窝；大小按多少递减，互相让开。两头侧面十八个，斜着往里钻，只钻浅窝不钻透（钻透了剩一条弯石条，像伸出来的胳膊），免得侧面是一坨坨叠起来的
    ring, spots, tries = list(FACE), [], 0
    sizes = sorted(.050 * (.25 / .050) ** (q.random(66) ** 2.2), reverse=True)
    while len(spots) < 66 and tries < 400000:
        tries += 1
        if tries % 1500 == 0:  # 这么大的放不下了，收小一点再找地方
            sizes[len(spots)] = max(.045, sizes[len(spots)] * .85)
        s = sizes[len(spots)]
        x, z = q.uniform(-1.9, 1.95), q.uniform(.35, 6.0)
        edge = (.42 if s > .1 else .20) + s * 1.15
        if not all(in_ring(ring, x + a * edge, z + b * edge) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            continue
        if any(math.hypot(x - a, (z - b) * .8) < (s + t) * 1.25 + (.10 if s > .1 else .035) for a, b, t in spots):
            continue
        if s > .11 and (z < 1.6 or abs(x) > 1.3):  # 大孔不开在下半截、不靠边：石脚要敦实，边上不留弯弯的细条，免得像腰、像胳膊
            continue
        if s > .17 and any(t > .17 and abs(z - b) < .45 for a, b, t in spots):  # 两个大洞不在一般高，免得像一双眼睛
            continue
        spots.append((x, z, s))
    for i, (x, z, s) in enumerate(spots):
        if i % 10 in (0, 3, 6) or i < 8:
            r.bore((x - q.normal(0, .2), -1.4, z + q.normal(0, .15)), (x + q.normal(0, .2), 1.4, z + q.normal(0, .2)), s, .07, 1.12, (1, 1, q.uniform(1., 1.45)), .08, 840 + i)
        else:
            way = -1 if i % 2 else 1
            r.bore((x, way * 1.3, z), (x + q.normal(0, .12), way * .40, z + s * .6), s, .05, 1.1, (1, 1, q.uniform(1., 1.5)), .05, 840 + i)
    kit.say('玲峰', len(spots), '个孔，穿透', sum(i % 10 in (0, 3, 6) or i < 8 for i in range(len(spots))), '最大', round(spots[0][2], 2), '最小', round(spots[-1][2], 3))
    assert len(spots) == 66
    for side in (-1, 1):
        for k in range(9):
            z = .55 + k * .62 + q.uniform(-.16, .16)
            xs = [x for x in np.linspace(-2.4, 2.45, 200) if in_ring(ring, x, z)]
            x, y, s = (xs[0] if side < 0 else xs[-1]), (.46, -.12, -.52, .20, -.34)[(k * 2 + (side > 0)) % 5] + q.uniform(-.10, .10), .13 * (.07 / .13) ** q.random()
            r.bore((x + side * .55, y, z), (x - side * (.02 + s * 1.3), y * .5 + q.normal(0, .12), z + q.uniform(-.1, .5)), s, .06, 1.35, (1, 1, q.uniform(1.3, 2.2)), .08, 940 + k * 2 + (side > 0))
    r.soften(.035)  # 边上剩下的薄片、细条磨掉
    r.carve(.10, .46, 3.4, 87, 1., lambda p: .25 + .75 * np.clip((np.abs(p[:, 0]) - .75) / .6, 0, 1))  # 两头几道竖沟，把一层层的横坨切开
    weather(r, q, 85, .58, .105, 1.5, 160, .040, 10)
    r.soften(.026)
    r.floor(-.42)
    return r


def strips():
    """底座：几条大条石并排，压着石脚，比水边地面高出一拃多。"""
    q, P, T = np.random.default_rng(3), [], []
    y = -1.62
    for w in (.56, .50, .58, .52, .54, .54):
        for x0, x1 in ((-2.55, -.35 + q.uniform(-.7, .7)), (None, 2.55)):
            x0 = P[-1][:, 0].max() + .014 if x0 is None else x0
            a, b, lo, hi = x0 + q.uniform(-.03, .03) * (x0 < -2), x1 + q.uniform(-.03, .03) * (x1 > 2), -.75, .24 + q.uniform(-.012, .012)
            e = .022
            ring = lambda k, z: [(a + k, y + k, z), (b - k, y + k, z), (b - k, y + w - .014 - k, z), (a + k, y + w - .014 - k, z)]
            v = A(ring(0, lo) + ring(0, hi - e) + ring(e, hi))
            at = sum(len(p) for p in P)
            f = [(j, (j + 1) % 4, (j + 1) % 4 + 4 * (k + 1), j + 4 * (k + 1)) if k == 0 else (4 + j, 4 + (j + 1) % 4, 8 + (j + 1) % 4, 8 + j) for k in (0, 1) for j in range(4)] + [(8, 9, 10, 11)]
            P.append(v)
            T += [t for g in f for t in ((g[0] + at, g[1] + at, g[2] + at), (g[0] + at, g[2] + at, g[3] + at))]
        y += w
    return np.concatenate(P), T


# ---------- 神运峰 ----------
def shenyun(step=.046):
    q = np.random.default_rng(66)
    r = Rock((-4.5, -3.9, -.35), (4.5, 3.9, 13.9), step, .30, 2.6, 66)
    # 正面看：下半截敦实，往右上一路拔起来，左边中段挑出一大块，尖顶偏右；四面都是大股大股的
    face = ((-3.3, -.8), (-3.6, 1.4), (-3.2, 3.2), (-3.35, 5.0), (-3.9, 6.5), (-3.6, 7.9), (-2.8, 8.7), (-2.3, 9.7), (-2.0, 10.8), (-1.3, 11.6), (-.5, 11.9), (.2, 12.5), (1.0, 13.3), (1.9, 13.3), (2.6, 12.3), (2.6, 11.0), (3.0, 9.7), (2.8, 8.2), (3.2, 6.7), (3.6, 5.0), (3.2, 3.4), (3.6, 1.6), (3.5, -.8))
    r.plate(face, ((-.8, 2.9, .0), (1.5, 2.7, .05), (4., 2.45, -.1), (6.5, 2.45, .1), (9., 2.1, .0), (11.5, 1.6, -.1), (13.5, .7, .0)), edge=1.5, rough=.24, seed=66)
    for pts, w in ((((-1.9, -1.9, -.8), (-2.0, -1.9, 2.6), (-1.3, -1.6, 5.6), (-1.1, -1.0, 8.4)), (1.05, .95, .80, .45)), (((2.0, -1.8, -.8), (2.2, -1.7, 2.2), (1.7, -1.6, 5.4), (1.9, -1.0, 9.0), (1.5, -.6, 11.6)), (1.0, .85, .80, .70, .35)),
                   (((-1.6, 2.0, -.8), (-1.8, 1.9, 3.0), (-.8, 1.7, 6.4), (-.2, 1.1, 9.8)), (1.1, .95, .85, .45)), (((1.9, 1.9, -.8), (2.1, 1.9, 2.4), (1.6, 1.8, 6.0)), (1.05, .95, .55))):
        r.tube(pts, w, .45, flat=(1.1, .9, 1.))
    # 题字的一面先垫厚，跟四周的石头连成一气
    r.egg((0, -2.0, 4.6), (2.2, .80, 3.1), .60, power=2.8, rough=.14, seed=12)
    holes = ((-2.35, 7.2, .34, 1.5, .4), (.55, 9.2, .40, 1.8, -.3), (2.2, 5.9, .20, 1.4, .3), (-.8, 10.3, .15, 1.4, .2), (-2.5, 2.1, .22, 1.4, -.3))
    for i, (x, z, s, long, lean) in enumerate(holes):
        r.bore((x - lean, -3.4, z - lean), (x + lean, 3.4, z + lean), s, .22, 1.45, (1, 1, long), .4, 660 + i)
    # 竖着的大沟大股，再一层层水蚀的凹面，越往后越浅
    r.scoop(1.9, .36, 67, 2.4, .85, .85, .32)
    r.pits(q, 34, .20, .62, .40, .40, .0, 0)
    r.carve(.13, .9, 3.4, 68)
    r.soften(.13)
    r.scoop(.80, .17, 69, 1.9, .75, .85, .3)
    r.pits(q, 90, .07, .22, .45, .4, .0, 8)
    r.soften(.06)
    r.scoop(.30, .035, 70, 1.5, .65, .7)
    # 题字处磨平一块（网页里 z = 2.6）：边不齐，慢慢过渡到糙的石面
    near = ((np.abs(r.X) / .98) ** 4 + (np.abs(r.Z - 4.62) / 1.98) ** 4) ** .25 + r.soft(.7, 13) * .10
    keep = np.clip((near - .95) / .30, 0, 1)
    keep = keep * keep * (3 - 2 * keep)
    face_ = -(r.Y + 2.58)
    r.d = np.where((r.Y < -1.5) & (keep < 1), r.d * keep + face_ * (1 - keep), r.d).astype('f4')
    r.floor(-.30)
    return r


# ---------- 桃花洞 ----------
HALF, ROOF = 2.3, 2.75  # 水面那么高处洞的半宽、洞顶多高（水面算 0）


def hill(x, y):
    """山有多高：主峰压在洞的西边，往东一路低下去，两肩慢慢落到平地（两边一般高就像一道门了）。前后两面陡。"""
    ridge = np.interp(x, (-10.2, -9.2, -7.6, -6.0, -4.7, -3.4, -2.0, -.6, .9, 2.4, 3.6, 4.8, 6.4, 8.0, 9.4, 10.2), (-.5, .9, 2.4, 4.4, 6.3, 7.7, 7.4, 6.5, 5.9, 5.7, 5.2, 4.3, 3.3, 2.2, .9, -.5))
    deep = np.interp(x, (-10.2, -8, -5, -2.4, 0, 2.6, 5, 8, 10.2), (1.0, 2.4, 4.3, 5.0, 4.9, 4.8, 4.4, 2.5, 1.0))
    mid = np.interp(x, (-10, -4, 0, 4, 10), (.8, .5, .0, -.4, -.9))
    k = np.abs(y - mid) / deep
    return ridge * np.clip(1.16 - k ** 3.2 * 1.16, -.6, 1) - .35 * np.clip(k - .3, 0, 1)


def cave(step=.058):
    q = np.random.default_rng(41)
    r = Rock((-10.4, -6.6, -1.55), (10.4, 6.6, 8.3), step)
    X, Y, Z = r.X, r.Y, r.Z
    top = hill(X[..., 0], Y[..., 0])
    gx, gy = np.gradient(top, step)
    d = (Z - top[..., None]) / np.sqrt(1 + np.minimum(gx * gx + gy * gy, 30))[..., None]
    # 层理：整座山朝东南斜着十来度，一层厚一层薄；每层又被竖缝切成一块块，各自进出，断口是直的
    bed = Z + .17 * X - .07 * Y + r.soft(3.2, 1) * .22
    cuts = [-4.]
    while cuts[-1] < 11:
        cuts.append(cuts[-1] + (q.uniform(.42, .85) if q.random() < .42 else q.uniform(.13, .30)))
    cuts = A(cuts)
    k = np.clip(np.searchsorted(cuts, bed) - 1, 0, len(cuts) - 2)
    turn, long, wide = q.uniform(-.35, .35, len(cuts)), q.uniform(.75, 2.1, len(cuts)), q.uniform(.7, 1.4, len(cuts))
    shift = q.uniform(0, 9, (len(cuts), 2))
    c, s = np.cos(turn[k] + .25), np.sin(turn[k] + .25)
    a, b = (X * c + Y * s) / long[k] + shift[k, 0], (Y * c - X * s) / wide[k] + shift[k, 1]
    i, j = np.floor(a).astype(np.int64), np.floor(b).astype(np.int64)
    h = (i * 374761393 + j * 668265263 + k * 1274126177) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    luck, luck2 = ((h ^ (h >> 16)) & 0xffff) / 65535., ((h >> 7) & 0xffff) / 65535.
    layer = q.uniform(-.16, .20, len(cuts))[k]  # 整层进、整层出，挑出来的像檐
    step_ = (layer + (luck - .5) * .52 + ((a - i) - .5) * (luck2 - .5) * .34 + ((b - j) - .5) * (luck - .5) * .3).astype('f4')
    seam = np.minimum(np.minimum(a - i, 1 - a + i) * long[k], np.minimum(b - j, 1 - b + j) * wide[k])
    gap = np.minimum(bed - cuts[k], cuts[k + 1] - bed)
    crack = (np.clip(1 - seam / .07, 0, 1) * .16 * (luck2 > .35) + np.clip(1 - gap / .06, 0, 1) * .15 * (luck > .25)).astype('f4')
    d = d + step_ + crack
    # 洞：不是一个直筒，南口敞、北口窄，当中略拐；顶上层层石头往里挑
    way = .30 * np.sin(Y * .55 + .6)
    half = np.interp(Z, (-1.6, .2, 1.4, 2.2, ROOF + .1, 3.5, 4.1), (2.50, 2.50, 2.45, 2.40, 2.20, 1.80, .90)) + .42 * np.clip((-Y - 2.6) / 2.6, 0, 1) + .16 * np.clip((Y - 3) / 2, 0, 1) + r.soft(1.6, 9) * .20
    tall = 3.42 - .20 * (X - way) + .45 * np.clip((-Y - 2.2) / 2.4, 0, 1) + r.soft(1.8, 12) * .34  # 洞顶是一整层斜着的石板，跟着层理走，不是圆拱
    hole = np.maximum(np.abs(X - way) - half, Z - tall)
    d = np.maximum(d, -(hole + np.clip(step_ * 1.1 + crack, -.55, .55)))
    clear = np.maximum(np.abs(X) - np.interp(Z, (-1.6, 1.7, ROOF, ROOF + .02), (HALF - .06, HALF - .10, 1.45, .0)), Z - ROOF)  # 船要过、人要走的地方谁也不许占
    d = np.maximum(d, -clear)
    r.d = d.astype('f4')
    # 洞口前后散着的几块大石头，半埋；不挡水道，也不挡看点到洞口的路
    for x, y, z, sx, sy, sz, t in ((-4.4, -5.1, .10, .85, .6, .62, .3), (-5.9, -4.3, .0, .7, .55, .45, 1.1), (4.0, -5.2, .15, .95, .62, .75, -.3), (5.5, -4.4, .0, .7, .6, .5, .8), (3.7, 5.0, .1, .9, .6, .60, .2), (-4.2, 5.3, .05, .8, .6, .5, -.5), (-8.4, -2.6, .0, .7, .5, .4, .5), (8.2, 2.2, .0, .75, .5, .4, .9)):
        c, s = math.cos(t), math.sin(t)
        r.egg((x, y, z), (sx, sy, sz), 0, power=3.2, rough=.13, seed=int(x * 10 + 90), wave=.55, turn=[[c, -s, .1], [s, c, 0], [-.1, 0, 1]])
    at, p = r.band(.12)
    r.d[at] += (noise(p, 1 / .55, 5) * .045 + noise(p, 1 / .2, 6) * .018).astype('f4')
    r.soften(.040)  # 薄得像刀片的边角磨掉
    r.d = np.maximum(r.d, -clear).astype('f4')
    r.floor(-1.5)
    return r


def peach_solid():
    """挡路的块：洞两边、洞顶、两肩。水道和洞里西边那条石路让开。"""
    out = [{'box': [s * 4.35, 0, 4.1, 9.2], 'top': 6., 'low': -1.3} for s in (1, -1)] + [{'box': [0, 0, 4.7, 9.2], 'top': 6., 'low': 2.2}]
    return out + [{'box': [-7.6, -.6, 2.5, 5.6], 'top': 1.9, 'low': -.3}, {'box': [7.6, .7, 2.5, 5.4], 'top': 1.8, 'low': -.3}]


# ---------- 西洋楼水池里的石堆 ----------
def heap_stones():
    """五块半米来大的石头：水蚀过的，有窝有棱，不是圆疙瘩。只要形状和凹处多暗，料子用西洋楼那套石料，由 west_rocks.py 放进各座水池。"""
    out = {}
    for i, (a, b, c, lumps) in enumerate(((.56, .44, .46, 4), (.62, .40, .38, 5), (.44, .46, .56, 3), (.52, .50, .36, 5), (.48, .38, .50, 4))):
        q = np.random.default_rng(300 + i)
        r = Rock((-1., -1., -.62), (1., 1., 1.15), .013, .09, .4, 300 + i)
        r.egg((0, 0, 0), (a * .86, b * .86, c * .9), 0, power=2.8, rough=.10, seed=300 + i, wave=.4)
        for k in range(lumps):
            t, z = k * 2.4 + q.uniform(-.6, .6), q.uniform(-.4, .8) * c
            r.egg((math.cos(t) * a * .62, math.sin(t) * b * .62, z), A((.44, .40, .38)) * a * q.uniform(.75, 1.2), .07, power=2.7, rough=.06, seed=310 + k, wave=.3)
        weather(r, q, 320 + i, .32, .125, 1.2, 30, .020, 9)
        r.floor(-.58)
        r.tidy()
        high = r.mesh(f'西石{i}')
        low = L.slim(r, high, 520, f'西石{i}-简', .013)
        kit.say(low.name, L.check(low, high))
        p, n = kit.points(low), kit.normals(low)
        out.update({f'co{i}': p, 'tri%d' % i: A([tuple(f.vertices) for f in low.data.polygons]), f'n{i}': n, f'dark{i}': dark(p, n, tree_of(low), .6, .34)})
        if 'look' in opt:
            low.location.x = (i - 2) * 1.5
            kit.colour(low, (.42, .43, .43), 'Grey')
            kit.dress(low, kit.paint('Grey', .9))
        high.hide_render = True
    if 'look' in opt:
        kit.look(HOME / '样' / '西石.jpg', (0, -9, 2.2), (0, 0, .1), (1300, 420), 50, 12, sun=(52, 0, 48), power=4.2, sky=.38)
    np.savez_compressed(HOME / 'cache' / '西石.npz', **out)


# ---------- 做 ----------
def main(name):
    kit.clean()
    if name == '西石':
        heap_stones()
        return
    r = {'玲峰': lingfeng, '神运峰': shenyun, '桃花洞': cave}[name]()
    kit.say(name, '去掉散块、填实气泡', r.tidy())
    high = r.mesh(name + '-细')
    kit.say('细模', len(high.data.polygons))
    near, far, rad = {'玲峰': (19000, 2200, .016), '神运峰': (17000, 2200, .030), '桃花洞': (15500, 2200, .0)}[name]
    if rad:
        low = L.slim(r, high, near, name, rad)
    else:
        low = kit.copy(high, name)
        kit.thin(low, near)
    kit.say(name, L.check(low, high))
    if 'look' in opt:
        high.hide_render = True
        if name == '玲峰':
            p, t = strips()
            base = kit.make('座', p, t)
            kit.colour(base, (.42, .43, .43), 'Grey')
            kit.dress(base, kit.paint('Grey', .9))
        eyes, at, size = {'玲峰': (around(6.2, 13.5, 2.6), (0, 0, 3.), (620, 760)), '神运峰': (around(13.5, 29, 5.), (0, 0, 6.4), (620, 760)),
                          '桃花洞': ({'南': (3, -17, 1.7), '西南': (-13, -14, 2.2), '北': (-3, 17, 1.7), '东北': (13, 14, 5), '南口': (.4, -8.5, 1.2), '俯': (9, -15, 13)}, (0, 0, 2.6), (900, 640))}[name]
        look(low, name, eyes, at, size, 50 if name != '桃花洞' else 35)
        return
    side = lambda c, axis: np.where(axis[:, None] == 0, c[..., 1] + 3.1, c[..., 0])
    lift = lambda c, axis: np.where(axis[:, None] == 2, c[..., 1], c[..., 2])
    far_ = kit.copy(low, name + '-远')
    kit.thin(far_, far)
    if rad:
        L.mend(far_, high)
    for ob in (low, far_):  # 减面会留下几个四边形
        kit.modify(ob, 'TRIANGULATE')
        assert all(len(f.vertices) == 3 for f in ob.data.polygons)
    out, solid = {}, []
    for tag, ob in (('', low), ('~far', far_)):
        if name == '桃花洞':
            beds = lambda c, axis: np.where(axis[:, None] == 2, c[..., 1], c[..., 2] + .17 * c[..., 0] - .07 * c[..., 1])
            earth = lambda p, n: (n[:, 2] > .72) & (np.abs(p[:, 0]) > 1.2) & (p[:, 2] > .5) & (p[:, 2] > hill(p[:, 0], p[:, 1]) - .42) & (noise(p, 1 / 1.3, 8) + .25 * (np.abs(p[:, 0]) > 5) > .02)
            wet = lambda p, n: 1 - .30 * st(-p[:, 2], -.45, .05) - .34 * ((np.abs(p[:, 0]) < 2.9) & (np.abs(p[:, 1]) < 3.6) & (p[:, 2] < 4.4))  # 水线以上一截湿的，洞里暗
            out[f'桃花洞{tag}|q-qing'] = dress(ob, 'qing', side, beds, 1., 32, earth, 2.2, wet)
        else:
            out[f'{name}{tag}|q-taihu'] = dress(ob, 'taihu', side, lift, 1. if name == '玲峰' else 1.7, reach=1.0 if name == '玲峰' else 2.4)
    if name == '玲峰':
        p, t = strips()
        for tag in ('', '~far'):
            ob = kit.make('座', p, t)
            v, i = dress(ob, 'taihu', side, lift, 1., 20, reach=.5)
            v['uv'] = np.full_like(v['uv'], .5)  # 普通石料按位置铺贴图，这里填什么都行
            v['color'] = v['color'] * A((.74, .72, .67, 1.), v['color'].dtype)
            out[f'玲峰{tag}|lime'] = (v, i)
        solid = [{'box': [0, 0, 3.4, 1.7], 'top': 6.2, 'low': 0}, {'box': [0, 0, 5.1, 3.25], 'top': .24, 'low': -.7}]
    if name == '桃花洞':
        solid = peach_solid()
    kit.say(name, {k: (len(i) // 3, '点', len(v['position'])) for k, (v, i) in out.items()})
    (HOME / '大' / f'{name}.pkl').write_bytes(pickle.dumps({'parts': out, 'solid': solid}))


if __name__ == '__main__':
    for one in opt['only'].split(','):
        main(one)
