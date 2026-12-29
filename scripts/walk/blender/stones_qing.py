"""青石一套：几种单块（厚石、墩石、薄片、长条、立石、碎石），和拿它们叠出来的山脚、山口、石阶、驳岸、峰头。
叠法照恭王府博物馆「全景恭王府」独乐峰西侧、曲径通幽、蝠池三个机位看的（https://pano.pgm.org.cn ，只看不存）：
  石头是沉积岩，层理有厚有薄，走到一半会断开、错位；断口是硬的平面和直棱，没有圆洞；青灰里带一点褐。
  脚下用厚墩石，往上厚石、宽薄片交替，薄片往外挑出一截，上层退进去；块间留黑缝，最顶上压宽薄片。
土石相间：介绍恭王府花园的文章说园子「三面堆土叠石为山」，叠石以片状石料横向堆叠为主（检索到的介绍，见 landscape.cn/article/64404.html、qikanzj.com/tuijianlunwen/4916.html，原页没能逐字核对）。
  所以山里头是土芯，石片嵌在外面，石缝和平台上露一点土和草。山芯多大、每片石头在哪儿都是示意。
哪里用青石：西洋门里两侧的垂青樾、翠云岭是青石假山，蝠池用青石砌岸。每块什么模样是示意。
做法和太湖石不同：先拿硬面的石片切、叠、合成一块（这就是简模，棱是直的），再在它表面加层理、断口当细模去烘。"""
import heapq
import math

import bmesh
import bpy
import numpy as np
import openvdb

import kit
from kit import noise
from stone_lib import Rock, check
from stone_pile import Pile, maps, turned

A = np.array


def prism(q, sides, low, high, tilt=0.):
    """一片石头：底和顶是边数一样的多边形，侧面略斜，每条边各自进出。sides 是 (方向, 离中心多远)。"""
    def ring(off):
        out = []
        n = len(sides)
        for i in range(n):  # 相邻两条边的交点
            (t0, r0), (t1, r1) = sides[i], sides[(i + 1) % n]
            m = A([[math.cos(t0), math.sin(t0)], [math.cos(t1), math.sin(t1)]])
            out.append(np.linalg.solve(m, A([r0 + off[i], r1 + off[(i + 1) % n]])))
        return A(out)
    lean = q.uniform(-.16, .05, len(sides)) * (high - low)  # 多半往上收，头重脚轻的少
    a, b = ring(-lean), ring(lean)
    sx, sy = q.normal(0, tilt, 2)
    top = lambda p, z: np.concatenate([p, (z + p[:, 0] * sx + p[:, 1] * sy)[:, None]], 1)
    n = len(sides)
    v = np.concatenate([top(a, low), top(b, high)])
    f = [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    return v, f


def slice_off(ob, at, way):
    """拿一个平面切掉一角，断面封上。"""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    got = bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=at, plane_no=way, clear_outer=True)
    bmesh.ops.holes_fill(bm, edges=[e for e in got['geom_cut'] if isinstance(e, bmesh.types.BMEdge)], sides=0)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    return ob


def solid(a, b):
    m = a.modifiers.new('u', 'BOOLEAN')
    m.operation, m.solver, m.object = 'UNION', 'MANIFOLD', b
    kit.only(a)
    bpy.ops.object.modifier_apply(modifier=m.name)
    kit.drop(b)
    return a


def cut(name, size, seed, lifts, sides=6, jag=.12, wings=2, chops=2):
    """一块青石：lifts 是从下到上每层多厚（有厚有薄），各层转一点、挪一点、进出不齐；wings 是旁边错开长出来的几片，
    厚薄和高低都不一样，免得整块像盒子。顶上一层走到半截断掉。"""
    q = np.random.default_rng(seed)
    a, b = size
    def ring(ka, kb, n):
        turn = np.arange(n) * 2 * math.pi / n + q.uniform(-.38, .38, n) + q.uniform(0, 1)
        return [(t, q.uniform(.40, .52) / math.sqrt((math.cos(t) / (a * ka)) ** 2 + (math.sin(t) / (b * kb)) ** 2)) for t in turn]
    frame = ring(1.08, 1.08, sides)
    whole, z, tall = None, 0., sum(lifts)
    def add(v, f, tag, snap=None):
        nonlocal whole
        one = kit.make(f'{name}-{tag}', v, f)
        for at, w in snap or ():
            slice_off(one, at, w)
        whole = solid(whole, one) if whole else one
    for i, h in enumerate(lifts):
        t0 = q.uniform(-.16, .16)
        mine = [(t + t0 + q.uniform(-.08, .08), r * (1 + q.uniform(-jag, jag))) for t, r in frame]
        v, f = prism(q, mine, z - (.03 if i else 0), z + h, .022)
        v[:, :2] += q.uniform(-.07, .07, 2) * size
        snap = []
        if i == len(lifts) - 1:
            t = q.uniform(0, 6.28)
            w = A((math.cos(t), math.sin(t), q.uniform(-.1, .4)))
            snap.append((w * A((a, b, 0)) * q.uniform(.12, .28) + A((0, 0, z)), w))
        add(v, f, i, snap)
        z += h
    for i in range(wings):
        t = q.uniform(0, 6.28)
        low = 0. if i % 3 < 2 else q.uniform(.3, .5) * tall  # 多数从脚下长起来，底下不掏空
        high = low + q.uniform(.38, .78) * tall
        v, f = prism(q, ring(q.uniform(.5, .75), q.uniform(.55, .85), 5), low, min(high, tall * 1.05), .03)
        v[:, 0] += math.cos(t) * a * q.uniform(.20, .32)
        v[:, 1] += math.sin(t) * b * q.uniform(.20, .32)
        add(v, f, f'w{i}')
    for _ in range(chops):  # 整块磕掉的角，断面贯穿几层
        t, up = q.uniform(0, 6.28), q.uniform(.25, 1.1)
        w = A((math.cos(t), math.sin(t), up))
        slice_off(whole, A((math.cos(t) * a * .43, math.sin(t) * b * .43, z * .80)), w)
    kit.modify(whole, 'DECIMATE', decimate_type='DISSOLVE', angle_limit=math.radians(2.))
    kit.modify(whole, 'WELD', merge_threshold=.009)
    kit.modify(whole, 'TRIANGULATE', quad_method='BEAUTY', ngon_method='BEAUTY')
    whole.name = name
    return whole, z


def firm(ob):
    """底有多大一片：贴地的面积占整个轮廓多少，太小就是头重脚轻、底下掏空。"""
    p = kit.points(ob)
    tri = A([list(f.vertices) for f in ob.data.polygons])
    _, low, _ = maps(p, tri)
    is_ = np.isfinite(low)
    return float((low[is_] < p[:, 2].min() + .22 * np.ptp(p[:, 2])).mean())


def pits(ob, px=.012, least=.018):
    """四面围住的小坑：几片石头拼到一起时，面上会留个窝，同一种石头摆几回就看得出重样。往里灌水，存得住的就是。返回坑里的点。"""
    p, tri = kit.points(ob), A([list(f.vertices) for f in ob.data.polygons])
    bad = set()
    ways = [(math.cos(a), math.sin(a), u) for a in np.arange(0, 6.28, math.pi / 4) for u in (0, .7)] + [(0, 0, 1.)]
    for d in ways:
        d = A(d) / np.linalg.norm(d)
        a = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (0, 1, 0))
        a /= np.linalg.norm(a)
        m = np.stack([a, np.cross(d, a), d], 1)
        q = p @ m
        lo = q[:, :2].min(0) - .05
        w, h = (np.ptp(q[:, :2], axis=0) / px + 10).astype(int)
        z = np.full((w, h), -9.)
        for t in q[tri]:
            g = (t[:, :2] - lo) / px
            e, f = g[1] - g[0], g[2] - g[0]
            s = e[0] * f[1] - e[1] * f[0]
            if abs(s) < 1e-6:
                continue
            x, y = np.meshgrid(*(np.arange(max(0, int(g[:, i].min())), min((w, h)[i], int(g[:, i].max()) + 2)) for i in (0, 1)), indexing='ij')
            u, v = ((x - g[0, 0]) * f[1] - (y - g[0, 1]) * f[0]) / s, (e[0] * (y - g[0, 1]) - e[1] * (x - g[0, 0])) / s
            ok = (u >= -1e-3) & (v >= -1e-3) & (u + v <= 1.001)
            np.maximum.at(z, (x[ok], y[ok]), (t[0, 2] + u * (t[1, 2] - t[0, 2]) + v * (t[2, 2] - t[0, 2]))[ok])
        full, seen, heap = np.full((w, h), 9.), np.zeros((w, h), bool), []
        for x in range(w):
            for y in range(h):
                if x in (0, w - 1) or y in (0, h - 1):
                    heapq.heappush(heap, (z[x, y], x, y))
                    seen[x, y] = True
        while heap:
            v, x, y = heapq.heappop(heap)
            full[x, y] = v
            for x, y in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= x < w and 0 <= y < h and not seen[x, y]:
                    seen[x, y] = True
                    heapq.heappush(heap, (max(v, z[x, y]), x, y))
        gap = full - z
        done = np.zeros((w, h), bool)
        for x, y in np.argwhere(gap > least):  # 一个坑一个坑收
            if done[x, y]:
                continue
            pool, todo = [], [(x, y)]
            done[x, y] = True
            while todo:
                x, y = todo.pop()
                pool.append((x, y))
                for x, y in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if gap[x, y] > .003 and not done[x, y]:
                        done[x, y] = True
                        todo.append((x, y))
            if len(pool) < 9:
                continue
            hole = np.zeros((w, h), bool)
            hole[tuple(A(pool).T)] = True
            c = p @ m
            i = np.round((c[:, :2] - lo) / px).astype(int)
            bad |= set(np.nonzero(hole[i[:, 0], i[:, 1]] & (gap[i[:, 0], i[:, 1]] > .006) & (np.abs(z[i[:, 0], i[:, 1]] - c[:, 2]) < .02))[0].tolist())
    return bad


def plug(ob):
    """把坑补平：坑里的点去掉，口子封上，别处不动。"""
    for _ in range(4):
        bad = pits(ob)
        if not bad:
            break
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.verts[i] for i in bad], context='VERTS')
        new = bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)['faces']
        bmesh.ops.triangulate(bm, faces=new, quad_method='BEAUTY', ngon_method='BEAUTY')
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(ob.data)
        bm.free()
        ob.data.update()
    got = check(ob, slit=.005)
    kit.say(ob.name, '补坑以后', got, '还剩', len(pits(ob)))
    return ob


def clean(name, seed, **how):
    """一个种子一个种子试：没有破口、尖片、对折、穿插，底下坐得实，才用。"""
    best, why = None, {}
    for k in range(700):
        ob, _ = cut(name, seed=seed + k * 101, **how)
        got = check(ob, slit=.005)
        bad = {v: got[v] for v in ('破口', '拧面', '尖片', '对折', '穿插') if got[v]}
        if got['块数'] > 1:
            bad['块数'] = got['块数'] * 5
        if firm(ob) < .66:
            bad['底虚'] = 1
        for v in bad:
            why[v] = why.get(v, 0) + 1
        if best is None or sum(bad.values()) < best[0]:
            if best:
                kit.drop(best[1])
            best = (sum(bad.values()), ob, k, got)
        else:
            kit.drop(ob)
        if not bad:
            break
    kit.say(name, '第', best[2], '个种子', best[3], '底 %.2f' % firm(best[1]), '其余的毛病', why, '' if best[0] == 0 else '!!没有全干净的')
    return best[1]


def fine(low, seed, step=.0055):
    """细模：简模的形状，侧面加层理（有厚有薄、横着走一截就断）、断口的小平面，棱上零星崩口。"""
    q = np.random.default_rng(seed + 500)
    p = kit.points(low)
    r = Rock(p.min(0) - .04, p.max(0) + .04, step)
    tri = A([list(f.vertices) for f in low.data.polygons], 'u4')
    grid = openvdb.FloatGrid.createLevelSetFromPolygons(((p - r.low) / step).astype('f4'), triangles=tri, transform=openvdb.createLinearTransform(1.), halfWidth=6.)
    box = np.full(r.d.shape, 6., 'f4')
    grid.copyToArray(box, ijk=(0, 0, 0))
    r.d = box * step
    at, x = r.band(.03)
    g = np.gradient(r.d, step)
    n = np.stack([v[at] for v in g], -1)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
    side = np.clip(1.25 - np.abs(n[:, 2]) * 1.5, 0, 1)
    z = x[:, 2] + noise(x, 1 / .6, seed + 1) * .010 + (x[:, :2] @ q.normal(0, .012, 2))
    more = np.zeros(len(x))
    top = float(x[:, 2].max())
    cuts = [x[:, 2].min()]
    while cuts[-1] < top:
        cuts.append(cuts[-1] + (q.uniform(.045, .11) if q.random() < .28 else q.uniform(.007, .026)))
    cuts = A(cuts)
    k = np.clip(np.searchsorted(cuts, z), 1, len(cuts) - 1)
    spot = noise(x * (1, 1, .001) + k[:, None] * A((3.7, 9.1, 0)), 1 / .22, seed + 2)  # 同一层里，隔二三十厘米进出就不一样
    more += np.round(np.clip(spot * 1.6, -1, 1) * 1.5) / 1.5 * .0065 * side
    gap = np.minimum(z - cuts[k - 1], cuts[k] - z)
    open_ = noise(x * (1, 1, .001) + k[:, None] * A((5.3, 1.9, 0)), 1 / .30, seed + 3) > -.15  # 缝也是走一截就合上
    more += np.clip(.0045 - gap, 0, 1) * 2.4 * open_ * side
    flat = np.abs(noise(x, 1 / .12, seed + 4)) * .006 + noise(x, 1 / .045, seed + 5) * .0022 + noise(x, 1 / .016, seed + 6) * .0012
    r.d[at] += (more + flat).astype('f4')
    c, w = r.skin(q, 900)  # 棱上的崩口：小斜面；只挑往两边都落下去的地方，平面上磕出圆坑不像
    side1 = np.cross(w, q.normal(size=w.shape))
    side1 /= np.maximum(np.linalg.norm(side1, axis=1, keepdims=True), 1e-6)
    both = np.maximum(*(r.sample(c + v * .035) + r.sample(c - v * .035) for v in (side1, np.cross(w, side1))))
    for i in np.nonzero((both > .022) & (np.linalg.norm(w, axis=1) > .5))[0][:26]:
        s = q.uniform(.02, .055)
        r.egg(c[i] + w[i] * s * .62, (s * q.uniform(.7, 1.6), s, s * .8), 0, True, kit.frame(w[i]), power=1.6)
    return r


KINDS = {
    '青基': dict(size=(2.05, 1.25), seed=5, lifts=(.36, .08, .22, .10), sides=7, jag=.09, wings=3, chops=3),
    '青墩': dict(size=(1.15, .85), seed=12, lifts=(.24, .06, .15), jag=.10, wings=2, chops=3),
    '青厚': dict(size=(1.50, .86), seed=3, lifts=(.14, .05, .09), jag=.10, wings=2),
    '青片': dict(size=(1.75, .98), seed=16, lifts=(.10, .04, .08), sides=7, jag=.12, wings=2, chops=1),
    '青长': dict(size=(2.25, .72), seed=22, lifts=(.16, .05, .09), sides=6, jag=.07, wings=2),
    '青碎': dict(size=(.62, .42), seed=33, lifts=(.09, .05), sides=5, jag=.08, wings=1, chops=1),
}


def make(name):
    low = plug(clean(name + '-简', **KINDS[name]))
    return low, fine(low, KINDS[name]['seed'])


ALL = {k: make for k in KINDS}
SIZE = {'青基': 768, '青墩': 512, '青厚': 640, '青片': 640, '青长': 640, '青碎': 256}
# 青灰里带一点褐
PLAN = {'base': (.132, .144, .150), 'warm': (.20, .07, -.08), 'pale': (.225, .228, .215), 'worn': .26, 'run': .12, 'moss': .22, 'foot': 0}


# ---------- 叠 ----------
DIP = math.radians(7.5)  # 整座山的层理朝一个方向斜


class Ridge:
    """一道青石山：里头是连成整体的土芯，脚宽顶窄；石片一皮一皮嵌在外面，全顺着同一个倾角横排，上下错开，挑出去不超过三分之一。"""

    def __init__(self, have, seed, ridge, foot, crest=.26, line=None, ends=(0, -1)):
        """ridge 是 [(x, 多高)]，foot 是 [(x, 山脚半宽)]；crest 是顶上平的那一截占半宽多少；
        line 是山脊在平面上怎么走 [(x, y)]；ends 是哪两头要收（0 是左头，-1 是右头），做成路口石墩的那头不收。"""
        self.have, self.q, self.out, self.note = have, np.random.default_rng(seed), [], []
        self.ridge, self.foot, self.crest = A(ridge, float), A(foot, float), crest
        self.dip = kit.rot('y', -DIP) if hasattr(kit, 'rot') else np.eye(3)
        self.turn, self.ends = seed * 1.3, ends
        self.line = A(line, float) if line else None
        self.coin = np.random.default_rng(seed + 90)  # 翻不翻面单独掷，不搅乱别的

    def mid(self, x):  # 山脊不是一条直线
        bend = .20 * np.sin(x * 1.15 + self.turn) + .08 * np.sin(x * 2.9 + self.turn * 2)
        return bend if self.line is None else bend + np.interp(x, *self.line.T)

    def core(self, x, y):
        r, f = np.interp(x, *self.ridge.T), np.interp(x, *self.foot.T)
        f = f * (1 + .09 * np.sin(x * 3.1 + self.turn + np.sign(y) * 1.3))
        u = np.abs(y - self.mid(x)) / f
        return np.where(u < 1.25, r * np.clip((1 - u) / (1 - self.crest), -.35, 1), -.35 * np.maximum(r, .6))

    def edge(self, x, z, side):
        """这个高度上，山芯的边在哪儿。"""
        r, f = np.interp(x, *self.ridge.T), np.interp(x, *self.foot.T)
        if r <= z:
            return None
        f *= 1 + .09 * math.sin(x * 3.1 + self.turn + side * 1.3)
        return float(self.mid(x) + side * f * (1 - max(z, 0) / r * (1 - self.crest)))

    def put(self, kind, x, y, z, turn, size, deep=0., flip=None):
        s = np.ones(3) * size
        turn = self.dip @ kit.rot('z', turn) @ kit.rot('x', self.q.normal(0, .018))
        if flip is None and self.coin.random() < .45 or flip:  # 翻个面摆，同一种石头看不出重样
            turn, z = turn @ kit.rot('x', math.pi), z + float(self.have[kind]['co'][:, 2].max()) * s[2]
        self.out.append((kind, (float(x), float(y), float(z - deep)), turn, tuple(s)))

    def patch(self, n, least=.10, q=None, big=(.62, .9)):
        """石片盖住了多少山芯：从外面朝坡面看，哪儿还露着就在哪儿嵌一片。"""
        q, spots = q or self.q, []
        for x in np.arange(self.ridge[0, 0] + .15, self.ridge[-1, 0] - .1, .09):
            for side in (-1, 1):
                for u in np.arange(.04, .97, .045):
                    z = u * float(np.interp(x, *self.ridge.T))
                    y = self.edge(x, z, side)
                    if y is not None:
                        spots.append((x, y, z, side))
        spots = A(spots)
        open_ = np.ones(len(spots), bool)
        def cover(bits):
            for k, m, r, s in bits:
                hit = np.nonzero(np.abs(spots[:, 0] - m[0]) < 3)[0]
                p = (spots[hit, :3] + np.stack([spots[hit, 0] * 0, spots[hit, 3] * .05, spots[hit, 0] * 0 + .02], 1) - m) @ r / s
                lo, hi = self.have[k]['co'].min(0), self.have[k]['co'].max(0)
                pad = (hi - lo) * (.10, .10, 0)
                open_[hit] &= ~((p > lo + pad) & (p < hi - pad)).all(1)
        cover(self.out)
        for _ in range(n):
            if open_.mean() < least:
                break
            at = spots[open_]
            if len(spots) > 4000:  # 长山：分格子数，哪格露得多先补哪格
                _, cell, many = np.unique(np.floor(at[:, [0, 2, 3]] / (.7, .24, 1)).astype(int), axis=0, return_inverse=True, return_counts=True)
                x, y, z, side = np.median(at[cell.ravel() == int(np.argmax(many))], axis=0)
            else:
                crowd = (np.linalg.norm((at[:, None, :3] - at[None, :, :3]) / (.45, .45, .16), axis=2) < 1).sum(1)
                x, y, z, side = at[int(np.argmax(crowd))]
            kind, s = q.choice(('青厚', '青片', '青墩'), p=(.45, .35, .2)), q.uniform(*big)
            self.put(kind, x, y - side * KINDS[kind]['size'][1] * s * .24, z - .11, q.normal(0, .12) + math.atan2(float(self.mid(x + .3) - self.mid(x - .3)), .6), (s, s, q.uniform(.9, 1.35)))
            cover(self.out[-1:])
        self.note.append(f'山芯还露 {open_.mean():.0%}')

    @staticmethod
    def dipped(x):
        """层理斜着走，每七米错断一次，长山的一头才不会斜到地底下去。"""
        return x - math.floor(x / 7 + .5) * 7

    def course(self, z, kinds, big=1., bare=.1, thick=1.):
        """一皮：沿着山芯这一圈摆，前后两面从左往右，两头各收一块。"""
        q, slope = self.q, math.tan(DIP)
        for side in (-1, 1):
            x = self.ridge[0, 0] + q.uniform(.0, .9)
            while x < self.ridge[-1, 0]:
                kind = q.choice(kinds)
                s = big * q.uniform(.70, 1.30)
                long, wide = KINDS[kind]['size'][0] * s, KINDS[kind]['size'][1] * s
                c = x + long * .5
                at = z + self.dipped(c) * slope
                y, y2 = self.edge(c, at, side), self.edge(c + .25, at + .25 * slope, side)
                if y is None or q.random() < bare:
                    x += .35 if y is None else long * .55
                    continue
                out = q.uniform(.10, .30)  # 挑出去多少
                a = math.atan2((y2 if y2 is not None else y) - y, .25) + q.normal(0, .07)
                self.put(kind, c, y - side * wide * (.5 - out), at + q.uniform(-.05, .05), a + (math.pi if q.random() < .5 else 0), (s, s, q.uniform(.75, 1.45) * thick))
                x += long * q.uniform(.74, .92)
        for end in self.ends:  # 两头
            way = 1 if end == 0 else -1
            xs = np.linspace(self.ridge[end, 0], self.ridge[:, 0].mean(), 160)
            hit = next((x for x in xs if np.interp(x, *self.ridge.T) > z + self.dipped(x) * slope), None)
            if hit is not None and q.random() > bare:
                kind = q.choice(kinds)
                s = big * q.uniform(.7, .95)
                self.put(kind, hit + way * KINDS[kind]['size'][1] * s * .22, self.mid(hit) + q.uniform(-.1, .1), z + self.dipped(hit) * slope, math.pi / 2 + q.normal(0, .3), (s, s, 1.))

    def cull(self, p, t, low=-.30):
        """埋在山芯里、地底下的面不要。"""
        q = p[t]
        deep = (self.core(q[..., 0], q[..., 1]) > q[..., 2] + .05).all(1) | (q[..., 2] < low).all(1)
        return ~deep

    def body(self, cell=.22):
        """山芯的网格。"""
        x0, x1 = self.ridge[0, 0] - .3, self.ridge[-1, 0] + .3
        w = self.foot[:, 1].max() * 1.2 + .3
        xs, ys = np.linspace(x0, x1, int((x1 - x0) / cell)), np.linspace(-w, w, int(2 * w / cell * 1.4))
        x, y = np.meshgrid(xs, ys, indexing='ij')
        y = y + self.mid(x)
        z = self.core(x, y) - .03
        n = len(ys)
        i = (np.arange(len(xs) - 1)[:, None] * n + np.arange(n - 1)).ravel()
        t = np.concatenate([np.stack([i, i + n, i + n + 1], 1), np.stack([i, i + n + 1, i + 1], 1)])
        p = np.stack([x, y, z], -1).reshape(-1, 3)
        return p, t[(p[t][..., 2] > -.30).any(1)]


def sample_hill(have):
    """小样：一段青石山，长六米八、高两米七，不带洞。脚下大石连成一片，往上石片一皮皮错开，山顶几片长的横着收住。"""
    h = Ridge(have, 7, ((-3.4, .0), (-2.9, .7), (-2.1, 1.55), (-1.2, 2.40), (-.5, 2.45), (.3, 1.95), (1.0, 1.72), (1.8, 1.78), (2.5, 1.15), (3.1, .5), (3.4, .0)),
              ((-3.4, .75), (-2, 1.35), (-.6, 1.55), (1, 1.40), (2.4, 1.25), (3.4, .75)))
    q = h.q
    # 山脚：前后各三四块大的，头尾相接，埋进土里两三成
    for side, xs in ((-1, (-2.35, -.75, .95, 2.45)), (1, (-2.0, -.25, 1.55))):
        for x in xs:
            s = q.uniform(.88, 1.12)
            y = h.edge(x, .1, side)
            h.out.append(('青基', (x, y - side * .34 * s, -.33 + q.uniform(-.06, .03)), kit.rot('z', q.normal(0, .12) + (math.pi if q.random() < .5 else 0)) @ kit.rot('y', -DIP * .5), (s, s, q.uniform(.85, 1.1))))
    for x, y, s in ((-3.15, .05, 1.0), (3.15, .1, 1.05), (.15, -1.62, .8), (2.75, 1.0, .9)):
        h.out.append(('青墩', (x, y, -.28), kit.rot('z', q.uniform(0, 6.28)), (s, s, 1.)))
    # 往上：厚的、长的、薄的一皮皮换着来
    z = .42
    for i in range(9):
        kinds = (('青厚', '青长'), ('青片', '青长'), ('青厚', '青厚', '青墩'), ('青片', '青厚'))[i % 4]
        h.course(z, kinds, 1.05 - .035 * i, .03 + .008 * i)
        z += q.uniform(.21, .30)
    # 半山腰嵌几块大的，打断一皮一皮的匀劲
    for x, side, s, up in ((-1.45, -1, .74, .95), (.75, -1, .70, .72), (-.35, 1, .76, .85), (1.9, 1, .66, .50), (-.55, -1, .56, 1.55)):
        y = h.edge(x, up, side)
        h.put('青基', x, y - side * .36 * s, up, q.normal(0, .10) + (math.pi if q.random() < .5 else 0), (s, s, s * q.uniform(.75, 1.0)))
    # 两头
    for x, y, up, s in ((-2.75, -.1, .18, .72), (2.62, .28, .20, .74), (2.80, -.42, .10, .66), (2.30, .55, .52, .55)):
        h.put('青基', x, y, up - .16, math.pi / 2 + q.normal(0, .35), (s, s, s))
    h.patch(26)
    # 收顶：三片长的顺着山脊，压着两边的石片
    for kind, x, s, a in (('青长', -.95, .98, .06), ('青片', .05, .92, -.08), ('青厚', 1.35, .95, .05), ('青厚', -.62, .78, .2)):
        top = float(np.interp(x, *h.ridge.T))
        h.put(kind, x, h.mid(x), top - .20 + (.22 if s < .8 else 0), a, (s, s * 1.1, 1.))
    h.patch(45, .025, h.coin)  # 剩下的缝再嵌一遍，山芯只在深缝里露一点
    # 山脚散着的扁石片，半埋
    for x, y in ((-2.7, -1.75), (1.75, -1.85), (3.75, -.45), (-1.0, 2.05), (-.6, -2.25), (3.1, -1.35), (-3.7, .7), (2.2, 1.95)):
        s = q.uniform(.8, 1.25)
        h.out.append(('青碎', (x, y, -.15), kit.rot('z', q.uniform(0, 6)) @ kit.rot('x', .06), (s, s, 1.7)))
    return h


# ---------- 恭王府 ----------
# 位置和尺寸照 walk-gongwangfu-stones.ts 的 RIDGES、BAT_BANK（43fbc99）：那边 z 向南，这里 y 向北，y 就是 -z。
EAST = ((2.6, 15.6, 2.7), (7, 16, 3.2), (15, 16.8, 2.8), (24, 16.6, 2.2), (33, 16, 1))
WEST = ((-2.6, 15.6, 2.7), (-7, 16.2, 3), (-14, 16.6, 3.2), (-23, 16.8, 2.4), (-33, 16, 1))
BAT = ((0, -31.5), (3, -30), (8, -29.5), (12.5, -32), (11.5, -35.5), (7.5, -37), (5, -40.5), (0, -42.5), (-5, -40.5), (-7.5, -37), (-11.5, -35.5), (-12.5, -32), (-8, -29.5), (-3, -30))
GATE = 1.55  # 路口石墩的脸离路中心多远：数据里山头从 2.6 米起，横石 5.4 米长；石墩一皮皮往路上挑，横石两头才各有一米多压得住


def long_hill(have, seed, line, way):
    """一道长山：照山脊的点走，点和点之间略有起落；way 是往东还是往西。路口那头直着收成石墩。"""
    p = sorted(line)
    x = A([v[0] for v in p], float)
    h = A([v[2] for v in p], float) - .26  # 收顶的石片还要高出二十几厘米
    gate = GATE + .42
    q = np.random.default_rng(seed + 5)
    xs, hs = [], []
    for i in range(len(p) - 1):  # 每两三米一起一伏，给定的几个点上高低不变
        n = max(1, int((x[i + 1] - x[i]) / 1.6))
        for k in range(n):
            t = k / n
            xs.append(x[i] + (x[i + 1] - x[i]) * t)
            hs.append(h[i] + (h[i + 1] - h[i]) * t - (0 if k == 0 else q.uniform(.0, .55) * min(1, h[i] / 2.2)))
    xs.append(x[-1]), hs.append(h[-1])
    inner = [(way * gate, .0), (way * (gate + .03), p[0 if way > 0 else -1][2] - .30)]
    ridge = inner + list(zip(xs, hs)) if way > 0 else list(zip(xs, hs)) + inner[::-1]
    far = way * 33
    ridge = ridge + [(far + .9, .0)] if way > 0 else [(far - .9, .0)] + ridge
    rx, rh = A(ridge).T
    foot = [(a, 1.15 + .33 * max(b, .3)) for a, b in ((v, float(np.interp(v, rx, rh))) for v in np.linspace(rx[0], rx[-1], 40))]
    foot = [(a, 1.75 if abs(a) < gate + 1.2 else b) for a, b in foot]
    r = Ridge(have, seed, ridge, foot, line=[(v[0], v[1]) for v in p], ends=(-1,) if way > 0 else (0,))
    q = r.q
    lo, hi = min(rx), max(rx)
    for side in (-1, 1):  # 山脚大石，头尾相接
        c = lo + q.uniform(.6, 1.0)
        while c < hi - .5:
            if r.edge(c, .1, side) is not None and abs(c) > gate + .8:
                s = q.uniform(.90, 1.2)
                y = r.edge(c, .1, side)
                a = math.atan2(float(r.mid(c + .3) - r.mid(c - .3)), .6)
                r.out.append(('青基', (c, y - side * .34 * s, -.33 + q.uniform(-.06, .03)), kit.rot('z', a + q.normal(0, .12) + (math.pi if q.random() < .5 else 0)) @ kit.rot('y', -DIP * .5), (s, s, q.uniform(.85, 1.15))))
            c += q.uniform(1.5, 2.0)
    z, i = .42, 0
    while z < rh.max():
        r.course(z, (('青厚', '青长'), ('青片', '青长'), ('青厚', '青厚', '青墩'), ('青片', '青厚'))[i % 4], 1.30 - .025 * i, .02 + .005 * i, 1.22)
        z += q.uniform(.31, .41)
        i += 1
    for c in np.arange(lo + 2, hi - 1.2, 1.35):  # 半山腰嵌几块大的，打断一皮一皮的匀劲
        side, top = q.choice((-1, 1)), float(np.interp(c, rx, rh))
        up, s = q.uniform(.25, .68) * top, q.uniform(.55, .8)
        y = r.edge(c, up, side)
        if y is not None and abs(c) > gate + 1:
            r.put('青基', c, y - side * .36 * s, up, q.normal(0, .12) + (math.pi if q.random() < .5 else 0), (s, s, s * q.uniform(.75, 1.)))
    # 路口的石墩：长边顺着路，一皮皮上去，越往上越往路上挑一点，全高直着
    top, z, mid = 2.70, -.30, float(r.mid(way * gate))
    while z < top - .05:
        first = z < 0
        thick = q.uniform(.44, .52) if first else min(top - z, q.uniform(.24, .36))
        if top - z - thick < .14:
            thick = top - z
        half = 1.75 * (1 - max(z, 0) / top * .42)
        y = -half
        while y < half - .25:
            kind = '青基' if first else q.choice(('青厚', '青墩', '青片', '青长'))
            long, wide = KINDS[kind]['size']
            s = q.uniform(.72, .98) * (.8 if kind == '青长' else 1)
            high = float(have[kind]['co'][:, 2].max())
            face = GATE - .05 + q.uniform(-.05, .10) - .12 * max(z, 0) / top
            r.out.append((kind, (way * (face + wide * s * .5), mid + y + long * s * .5, z), kit.rot('z', math.pi / 2 + q.normal(0, .07) + (math.pi if q.random() < .5 else 0)), (s, s, thick * 1.12 / high)))
            y += long * s * .88
        z += thick
    r.patch(190, .035, r.coin, (1.0, 1.45))
    c, tip = lo + 1.2, []
    while c < hi - .8:  # 收顶：长片顺着山脊，头尾搭着
        if abs(c) > 2.9:
            kind, s = q.choice(('青长', '青片', '青厚'), p=(.4, .3, .3)), q.uniform(.80, 1.02)
            r.put(kind, c, r.mid(c), float(np.interp(c, rx, rh)) - .16 + q.uniform(-.02, .05), math.atan2(float(r.mid(c + .4) - r.mid(c - .4)), .8) + q.normal(0, .10), (s, s * 1.12, 1.))
        c += q.uniform(.95, 1.7)
    for _ in range(24):  # 山脚散着的扁石片，半埋
        c, side, s = q.uniform(lo + 1.8 if way < 0 else gate + 2.2, hi - 1.8 if way > 0 else -gate - 2.2), q.choice((-1, 1)), q.uniform(.7, 1.35)
        y = r.edge(c, .02, side)
        if y is not None:
            r.out.append(('青碎', (c, y + side * q.uniform(.55, 1.15), -.15), kit.rot('z', q.uniform(0, 6)) @ kit.rot('x', .06), (s, s, 1.7)))
    return r


class Both:
    """东西两道山，连当中横搭的石头，一起摆、一起查。"""

    def __init__(self, a, b, more):
        self.a, self.b, self.out, self.note = a, b, a.out + b.out + more, a.note + b.note

    def core(self, x, y):
        return np.maximum(self.a.core(x, y), self.b.core(x, y))

    def cull(self, p, t, low=-.30):
        q = p[t]
        return ~((self.core(q[..., 0], q[..., 1]) > q[..., 2] + .05).all(1) | (q[..., 2] < low).all(1))

    def body(self, cell=.22):
        cell *= 1.7
        (p, t), (u, v) = self.a.body(cell), self.b.body(cell)
        return np.concatenate([p, u]), np.concatenate([t, v + len(p)])


def gate_hills(have):
    """垂青樾（东）、翠云岭（西），中间横搭过石。原点是后罩楼正中，和恭王府那套坐标一样。"""
    a, b = long_hill(have, 11, EAST, 1), long_hill(have, 23, WEST, -1)
    y = float(a.mid(GATE) + b.mid(-GATE)) / 2
    top = lambda k: float(have[k]['co'][:, 2].max())
    # 横石五米四：两条并排，底面离地二米七；上头再压两片，两边石墩顶上各垫一块齐平
    more = [('青长', (.05, y - .42, 2.68), kit.rot('z', .02), (2.40, 1.25, .42 / top('青长'))), ('青长', (-.08, y + .44, 2.68), kit.rot('z', math.pi - .03), (2.36, 1.20, .38 / top('青长'))),
            ('青片', (.62, y - .05, 3.02), kit.rot('z', .12), (1.25, 1.1, 1.)), ('青厚', (-.95, y + .08, 3.00), kit.rot('z', 3.0), (1.15, 1.2, 1.))]
    return Both(a, b, more)


def bat_bank(have):
    """蝠池的岸：两皮青石沿池边一圈，上头一皮往水里挑一点，隔几步立一块竖的。水面和地面差不多平，石头高出二十八厘米、伸下去半米。"""
    h = Pile(have, 31, (17., 46.))
    q, n = h.q, len(BAT)
    ring = []
    for i in range(n):  # 和 city-model.ts 的 smoothRing 一个算法
        a, b, c, d = (A(BAT[(i + k) % n], float) for k in (-1, 0, 1, 2))
        for k in range(12):
            t = k / 12
            ring.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    ring = A(ring) * (1, -1)
    step = np.linalg.norm(np.roll(ring, -1, 0) - ring, axis=1)
    run, whole = np.concatenate([[0], np.cumsum(step)]), step.sum()
    shut = np.concatenate([ring, ring[:1]])
    at = lambda s: A([np.interp(s % whole, run, shut[:, i]) for i in (0, 1)])
    mid = ring.mean(0)
    turn_way = np.sign(np.sum(ring[:, 0] * np.roll(ring[:, 1], -1) - np.roll(ring[:, 0], -1) * ring[:, 1]))
    top = lambda k: float(have[k]['co'][:, 2].max())
    for low, high, kinds, inset in ((-.50, -.05, ('青厚', '青墩'), -.05), (-.11, .28, ('青厚', '青片', '青长', '青墩'), .06)):
        s = q.uniform(0, 1)
        end = s + whole
        while s < end - .3:
            kind = q.choice(kinds)
            size = (.95 if low < -.3 else 1.) * (q.uniform(.48, .92) if kind != '青长' else q.uniform(.50, .74))
            long, wide = KINDS[kind]['size'][0] * size, KINDS[kind]['size'][1] * size
            a, b = at(s), at(s + long * .9)
            d = (b - a) / max(np.linalg.norm(b - a), 1e-6)
            inward = A((-d[1], d[0])) * turn_way
            deep = min(1., .60 / wide) if low < -.3 else 1.
            m = (a + b) / 2 + inward * (inset + q.uniform(-.05, .07))
            rise = high + (q.uniform(-.17, .02) if low > -.3 else q.uniform(-.06, .06))
            h.lay(kind, (m[0], m[1], low), turned(math.atan2(d[1], d[0]) + q.normal(0, .11) + (math.pi if q.random() < .5 else 0), q.normal(0, .035), q.normal(0, .03)), (size, size * deep, (rise - low) / top(kind)))
            s += long * (q.uniform(.68, .82) if low < -.3 or q.random() > .12 else q.uniform(1.05, 1.25))  # 上头一皮偶尔断开一点，长草
    for s in np.arange(1.5, whole, 6.3):  # 竖石：隔六七步一块，比岸高一截
        a, b = at(s), at(s + .4)
        d = (b - a) / np.linalg.norm(b - a)
        inward = A((-d[1], d[0])) * turn_way
        m, size = a - inward * q.uniform(.10, .22), q.uniform(.55, .8)
        h.lay('青厚', (m[0], m[1], -.47 + .75 * size), kit.rot('z', math.atan2(d[1], d[0]) + q.normal(0, .3)) @ kit.rot('y', -math.pi / 2 + q.normal(0, .08)) @ np.diag((1, 1, 1.)), (size, size * .8, 1.3))
    return h


def hill_blocks(both):
    """两道山挡路的块：每一米半一块，跟着山脊拐；路口让出三米宽。"""
    out = []
    for r, way in ((both.a, 1), (both.b, -1)):
        for c in np.arange(GATE + .05, 33.2, 1.5):
            x = way * (c + .75)
            high, half = float(np.interp(x, *r.ridge.T)), float(np.interp(x, *r.foot.T))
            out.append({'box': [round(x, 2), round(-float(r.mid(x)), 2), 1.5, round(half * 1.9, 2)], 'top': round(max(high, .5), 2)})
    return out


PILES = {'两山': gate_hills, '蝠池岸': bat_bank}  # sample_hill 是定叠法用的小样，不进零件库
FAR = {'两山': 3000, '蝠池岸': 900}  # 远处简化版多少面
SOLID = {'两山': hill_blocks}
