"""物件一路的公用部分：一件东西按料子分成几块，每块有点、朝向、贴图坐标（单位米）和颜色（已乘上暗部）。
零件名是「<东西>|<料子>」，料子就是 walk-skin.ts 里的名字；颜色是要染的颜色，料子要打开顶点颜色。
坐标：Blender 里正面朝 -y、z 朝上；写出去时换成网页的正面朝 +z、y 朝上。原点在地面正中。"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).parent))
from kit import *  # noqa: E402,F403

PROPS = OUT / 'props'
PROPS.mkdir(parents=True, exist_ok=True)
UPRIGHT = np.eye(3)


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def spare(line, gap):
    """一条折线，去掉离直线不到 gap 的点。"""
    if len(line) < 3:
        return line
    a, b = line[0], line[-1]
    d = b - a
    k = np.clip(((line - a) @ d) / max(1e-9, d @ d), 0, 1)
    off = np.linalg.norm(line - a - k[:, None] * d, axis=1)
    i = int(off.argmax())
    if off[i] < gap:
        return np.array([a, b])
    return np.concatenate([spare(line[:i + 1], gap)[:-1], spare(line[i:], gap)])


def soften(P, T, angle):
    """每个三角形角的朝向：夹角小于 angle 的相邻面抹圆，其余留棱。"""
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    cr = np.cross(b - a, c - a)
    fn = unit(cr)
    if angle <= 0:
        return np.repeat(fn, 3, 0)
    key = np.unique(np.round(P * 5000).astype('i8'), axis=0, return_inverse=True)[1].ravel()
    who = key[T].ravel()
    face = np.repeat(np.arange(len(T)), 3)
    order = np.argsort(who)
    out = np.empty((len(who), 3))
    cut = math.cos(math.radians(angle))
    for part in np.split(order, np.flatnonzero(np.diff(who[order])) + 1):
        f = face[part]
        ok = (fn[f] @ fn[f].T) > cut
        out[part] = unit(ok @ cr[f] + fn[f] * 1e-9)
    return out


TWO = ('cloth', 'mat', 'lamp')  # 网页里这几种料子两面都画，薄片只要做一面


class Thing:
    """一件东西。各种料子各攒一堆三角形。
    plain 打开时，同一个搭法搭出来的是省面版：不倒棱，圆的少分几段，太小的零碎不要。only 是省面版只用哪一种料子（画的批次少）。"""
    plain, only = False, None

    def __init__(self, name, seed=1):
        self.name, self.r, self.bits = name, np.random.default_rng(seed), {}
        self.m, self.at = np.eye(3), np.zeros(3)

    def move(self, at=(0, 0, 0), turn=None):
        """后面加的都搬到这儿。"""
        self.at, self.m = np.array(at, float), np.eye(3) if turn is None else np.array(turn, float)
        return self

    def raw(self, paint_, P, T, uv, col, angle=0, nrm=None):
        """P 点，T 三角形，uv 每个角或每个点，col 一个颜色、每点或每角。"""
        P, T = np.asarray(P, float), np.asarray(T, int)
        n = soften(P, T, angle) if nrm is None else np.asarray(nrm, float)[T.ravel()] if len(nrm) == len(P) else np.asarray(nrm, float)
        uv = np.asarray(uv, float)
        uv = uv[T.ravel()] if len(uv) == len(P) and len(uv) != T.size else uv
        col = np.asarray(hexed(col) if isinstance(col, int) else col, float)
        col = np.tile(col, (T.size, 1)) if col.ndim == 1 else col[T.ravel()] if len(col) == len(P) and len(col) != T.size else col
        p = P[T.ravel()] @ self.m.T + self.at
        if Thing.plain and Thing.only and paint_ != Thing.only:
            col = col * (.8 if paint_ == 'timber' else mean(paint_))  # 换了料子，把原来贴图的颜色补上
            paint_ = Thing.only
        self.bits.setdefault(paint_, []).append((p, n @ self.m.T, uv, col))
        return self

    def tint(self, col, vary=.10):
        """每块木头深浅略有不同。"""
        c = hexed(col) if isinstance(col, int) else np.asarray(col, float)
        return c * (1 + self.r.uniform(-vary, vary))

    def box(self, paint_, c, size, col, turn=None, bevel=0., taper=(1, 1), vary=.10):
        """木料：c 是中心，size 是长宽高；bevel 倒棱；taper 顶面缩小。木纹顺着最长的一边。"""
        h = np.array(size, float) / 2
        c = np.array(c, float)
        long = int(np.argmax(h))
        if Thing.plain:
            bevel, col = 0, self.tint(col, vary)
            vary = 0
            if np.sort(h)[1] < .012 or h.max() < .03:
                return self
        P, T = [], []
        if bevel > 0:
            b = min(bevel, h.min() * .8)
            for ax in range(3):
                for s in (1, -1):
                    o = [i for i in range(3) if i != ax]
                    base = len(P)
                    for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                        q = np.zeros(3)
                        q[ax], q[o[0]], q[o[1]] = s * h[ax], u * (h[o[0]] - b), v * (h[o[1]] - b)
                        P.append(q)
                    flip = (s > 0) == (ax != 1)
                    T += [(base, base + 1, base + 2), (base, base + 2, base + 3)] if flip else [(base, base + 2, base + 1), (base, base + 3, base + 2)]
            P = np.array(P)
            idx = {tuple(np.round(q, 6)): i for i, q in enumerate(P)}
            get = lambda q: idx[tuple(np.round(q, 6))]
            for ax in range(3):  # 棱
                o = [i for i in range(3) if i != ax]
                for u in (1, -1):
                    for v in (1, -1):
                        q = []
                        for e in (1, -1):
                            for big in (0, 1):
                                w = np.zeros(3)
                                w[ax] = e * (h[ax] - b)
                                w[o[big]] = (u, v)[big] * h[o[big]]
                                w[o[1 - big]] = (u, v)[1 - big] * (h[o[1 - big]] - b)
                                q.append(get(w))
                        a0, b0, a1, b1 = q
                        tri = [(a0, b0, b1), (a0, b1, a1)]
                        n = np.cross(P[b0] - P[a0], P[b1] - P[a0])
                        out = P[a0] + P[b1]
                        out[ax] = 0
                        T += tri if n @ out > 0 else [(x, z, y) for x, y, z in tri]
            for sx in (1, -1):
                for sy in (1, -1):
                    for sz in (1, -1):
                        s = np.array([sx, sy, sz])
                        t = [get(np.where(np.arange(3) == a, h, h - b) * s) for a in range(3)]
                        n = np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]])
                        T.append(tuple(t) if n @ s > 0 else (t[0], t[2], t[1]))
        else:
            for ax in range(3):
                for s in (1, -1):
                    o = [i for i in range(3) if i != ax]
                    base = len(P)
                    for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                        q = np.zeros(3)
                        q[ax], q[o[0]], q[o[1]] = s * h[ax], u * h[o[0]], v * h[o[1]]
                        P.append(q)
                    flip = (s > 0) == (ax != 1)
                    T += [(base, base + 1, base + 2), (base, base + 2, base + 3)] if flip else [(base, base + 2, base + 1), (base, base + 3, base + 2)]
            P = np.array(P)
        T = np.array(T)
        fn = unit(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]))
        main = np.argmax(np.abs(fn), 1)
        if Thing.plain and h[long] > 6 * np.sort(h)[1]:  # 细长的料，两头不要
            T, fn, main = T[main != long], fn[main != long], main[main != long]
        q = P[T]
        uv = np.empty((len(T), 3, 2))
        for ax in range(3):
            o = [i for i in range(3) if i != ax]
            if long in o:
                o = [i for i in o if i != long] + [long]
            on = main == ax
            uv[on] = q[on][:, :, o]
        uv += self.r.uniform(0, 3, 2)
        k = (P[:, 2] / h[2] + 1) / 2
        P = P * np.stack([1 + (taper[0] - 1) * k, 1 + (taper[1] - 1) * k, np.ones(len(P))], 1)
        if turn is not None:
            P = P @ np.asarray(turn).T
        return self.raw(paint_, P + c, T, uv.reshape(-1, 2), self.tint(col, vary), 0)

    def beam(self, paint_, a, b, w, t, col, up=(0, 0, 1), bevel=0., vary=.10):
        """从 a 到 b 的一根方料。"""
        a, b = np.array(a, float), np.array(b, float)
        return self.box(paint_, (a + b) / 2, (w, t, float(np.linalg.norm(b - a))), col, frame(b - a, up), bevel, (1, 1), vary)

    def rod(self, paint_, pts, radii, col, n=8, caps=True, angle=50, vary=.10, flat=(1, 1), fine=0):
        """圆料、绳子：一串点连成的管子。"""
        if np.isscalar(radii):
            radii = [radii] * len(pts)
        if fine:
            pts, radii = curve(pts, radii, fine)
        pts, radii = np.asarray(pts, float), np.asarray(radii, float)
        if Thing.plain:
            if radii.max() < .007 or (len(pts) > 4 and np.linalg.norm(pts[0] - pts[-1]) < .02):  # 太细的、绕成圈的绳
                return self
            keep_ = np.unique(np.round(np.linspace(0, len(pts) - 1, min(len(pts), 3))).astype(int))
            pts, radii, caps = pts[keep_], radii[keep_], caps and radii.max() > .06
            n, angle = (3 if radii.max() < .04 else 4 if radii.max() < .07 else 6), 180
        m = len(pts)
        way = unit(np.concatenate([pts[1:2] - pts[:1], pts[2:] - pts[:-2], pts[-1:] - pts[-2:-1]]) if m > 2 else np.repeat(pts[1:] - pts[:1], 2, 0))
        side = unit(np.cross(way[0], (0, 0, 1) if abs(way[0][2]) < .9 else (0, 1, 0)))
        P, uv, run = [], [], 0.
        off = self.r.uniform(0, 3, 2)
        rm = float(radii.max())
        for i in range(m):
            side = unit(side - way[i] * (side @ way[i]))
            other = np.cross(way[i], side)
            if i:
                run += np.linalg.norm(pts[i] - pts[i - 1])
            for k in range(n + 1):
                a = k / n * 2 * math.pi
                P.append(pts[i] + (side * math.cos(a) * flat[0] + other * math.sin(a) * flat[1]) * radii[i])
                uv.append((a * rm + off[0], run + off[1]))
        T = []
        for i in range(m - 1):
            for k in range(n):
                a, b = i * (n + 1) + k, (i + 1) * (n + 1) + k
                T += [(a, a + 1, b + 1), (a, b + 1, b)]
        if caps:
            for i, s in ((0, -1), (m - 1, 1)):
                if radii[i] < .004:
                    continue
                c = len(P)
                P.append(pts[i])
                uv.append(off)
                ring = [i * (n + 1) + k for k in range(n + 1)]
                for k in range(n):
                    T.append((c, ring[k], ring[k + 1]) if s > 0 else (c, ring[k + 1], ring[k]))
        return self.raw(paint_, P, T, uv, self.tint(col, vary), angle)

    def lathe(self, paint_, c, prof, col, n=16, angle=45, squash=1., vary=.10, inside=False):
        """车出来的东西：prof 是（半径，高）从下到上。"""
        prof = np.array(prof, float)
        if Thing.plain:
            wide = prof[:, 0].max()
            if wide < .025 and np.ptp(prof[:, 1]) < .2:
                return self
            if wide < .06 and np.ptp(prof[:, 1]) < .2:  # 饼、线团、梳子这么大的，一个小尖顶就够
                n, angle, prof = 4, 180, np.array([(wide, prof[:, 1].min()), (0, prof[:, 1].max())])
            else:
                prof = spare(prof, max(.006, wide * .10))
                n = min(n, 10 if wide > .6 else 8 if wide > .16 else 6 if wide > .07 else 5)
        P, uv, T = [], [], []
        run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(prof, axis=0).T))])
        big = prof[:, 0].max()
        off = self.r.uniform(0, 3, 2)
        for i, (r, z) in enumerate(prof):
            for k in range(n + 1):
                a = k / n * 2 * math.pi
                P.append((math.cos(a) * r, math.sin(a) * r * squash, z))
                uv.append((a * big + off[0], run[i] + off[1]))
        for i in range(len(prof) - 1):
            for k in range(n):
                a, b = i * (n + 1) + k, (i + 1) * (n + 1) + k
                if prof[i, 0] > 1e-5:
                    T.append((a, a + 1, b + 1) if prof[i + 1, 0] > 1e-5 else (a, a + 1, b))
                if prof[i + 1, 0] > 1e-5:
                    T.append((a, b + 1, b))
        c_ = col(np.array(P)) if callable(col) else self.tint(col, vary)
        return self.raw(paint_, np.array(P) + c, T, uv, c_, angle)

    def sheet(self, paint_, fn, nu, nv, col, size=(1, 1), thick=0., angle=80, both=False):
        """一张面：fn(u, v) 给位置（u、v 都是数组）。size 是展开多少米。"""
        if Thing.plain:
            nu, nv = min(nu, 3 if nu < 20 else 10), min(nv, 2 if nu < 20 or nv < 4 else 4)  # 绕成一圈的多留几段
        if paint_ in TWO and thick <= .006:
            thick, both = 0., False
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij')
        P = np.stack(np.broadcast_arrays(*fn(u.ravel(), v.ravel())), 1).astype(float)
        uv = np.stack([u.ravel() * size[0], v.ravel() * size[1]], 1)
        T = []
        for i in range(nu):
            for j in range(nv):
                a, b = i * (nv + 1) + j, (i + 1) * (nv + 1) + j
                T += [(a, b, b + 1), (a, b + 1, a + 1)]
        T = np.array(T)
        c_ = col(P, u.ravel(), v.ravel()) if callable(col) else hexed(col) if isinstance(col, int) else col
        self.raw(paint_, P, T, uv, c_, angle)
        if thick or both:
            n = np.zeros_like(P)
            cr = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
            for k in range(3):
                np.add.at(n, T[:, k], cr)
            self.raw(paint_, P - unit(n) * max(thick, .001), T[:, ::-1], uv, c_, angle)
        return self

    def solid(self, paint_, ob, ink=None, angle=180, unit_=1., col=None):
        """把一个 Blender 网格收进来，贴图坐标按朝向铺。"""
        me = ob.data
        me.calc_loop_triangles()
        T = np.array([t.vertices[:] for t in me.loop_triangles])
        P, N = points(ob), normals(ob)
        c_ = ink(P, N) if ink else hexed(col) if isinstance(col, int) else col
        fn = np.abs(unit(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])))
        ax = np.argmax(fn, 1)
        q = P[T]
        uv = np.stack([np.where(ax[:, None] == 0, q[:, :, 1], q[:, :, 0]), np.where(ax[:, None] == 2, q[:, :, 1], q[:, :, 2])], 2).reshape(-1, 2)
        self.raw(paint_, P, T, uv / unit_, c_, angle)
        drop(ob)
        return self

    def join(self, other, at=(0, 0, 0), turn=None, size=1.):
        """把另一件东西整个放进来。"""
        m = np.eye(3) if turn is None else np.asarray(turn, float)
        for k, v in other.bits.items():
            for p, n, uv, c in v:
                self.bits.setdefault(k, []).append((p * size @ m.T + at, n @ m.T, uv * size, c))
        return self

    def faces(self):
        return {k: sum(len(b[0]) for b in v) // 3 for k, v in self.bits.items()}

    def shade(self, reach=.6, rays=28, ground=True, power=.85, least=.28, skip=()):
        """暗部：从每个角往外打一把射线，看多少被挡住。"""
        for v in self.bits.values():  # 压扁的小三角没有朝向，当它朝上
            for b in v:
                b[1][np.linalg.norm(b[1], axis=1) < .01] = (0, 0, 1)
        P = np.concatenate([b[0] for v in self.bits.values() for b in v])
        if ground:
            g = np.array([(-9, -9, -.002), (9, -9, -.002), (9, 9, -.002), (-9, -9, -.002), (9, 9, -.002), (-9, 9, -.002)], float)
            P = np.concatenate([P, g])
        tree = BVHTree.FromPolygons(P.tolist(), [(i, i + 1, i + 2) for i in range(0, len(P), 3)])
        k = np.arange(rays) + .5
        z = np.sqrt(1 - k / rays * .97)
        a = k * 2.399963
        hemi = np.stack([np.cos(a) * np.sqrt(1 - z * z), np.sin(a) * np.sqrt(1 - z * z), z], 1)
        for paint_, v in self.bits.items():
            if paint_ in skip:
                continue
            for j, (p, n, uv, c) in enumerate(v):
                _, first, same = np.unique(np.round(np.concatenate([p, n * .3], 1) * 400).astype('i8'), axis=0, return_index=True, return_inverse=True)
                lit = np.empty(len(first))
                for q, i in enumerate(first):
                    d = hemi @ frame(n[i]).T
                    o = Vector(p[i] + n[i] * .006)
                    hit = 0.
                    for way in d:
                        h = tree.ray_cast(o, Vector(way), reach)[3]
                        if h is not None:
                            hit += 1 - h / reach * .6
                    lit[q] = 1 - hit / rays
                v[j] = (p, n, uv, c * (least + (1 - least) * np.clip(lit, 0, 1) ** power)[same.ravel()][:, None])
        return self

    def cut(self, fits):
        """只留朝向合适的三角形。"""
        for key, v in self.bits.items():
            for i, b in enumerate(v):
                q = b[0].reshape(-1, 3, 3)
                at = np.repeat(fits(unit(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]))), 3)
                v[i] = tuple(np.asarray(x)[at] for x in b)
        return self

    def bare(self, ground=True, rays=56):
        """把从外面怎么看都看不见的三角形去掉：贴地的底、叠在一起的里面。ground 是放在地上或台面上的。"""
        bits = [(k, i) for k, v in self.bits.items() for i in range(len(v))]
        P = np.concatenate([self.bits[k][i][0] for k, i in bits])
        tree = BVHTree.FromPolygons(P.tolist(), [(i, i + 1, i + 2) for i in range(0, len(P), 3)])
        k = np.arange(rays) + .5
        z = 1 - k / rays * .985
        a = k * 2.399963
        hemi = np.stack([np.cos(a) * np.sqrt(1 - z * z), np.sin(a) * np.sqrt(1 - z * z), z], 1)
        for key, i in bits:
            b = self.bits[key][i]
            q = b[0].reshape(-1, 3, 3)
            fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
            big = np.linalg.norm(fn, axis=1)
            keep_ = np.zeros(len(q), bool)
            for f in np.flatnonzero(big > 1e-10):
                n, mid = fn[f] / big[f], q[f].mean(0)
                spots = [mid, *(q[f] * .86 + mid * .14)]
                for side in ((1, -1) if key in TWO else (1,)):
                    way = hemi @ frame(n * side).T
                    for s in spots:
                        o = s + n * side * .0015
                        for w in way:
                            if ground and w[2] < -.02 and o[2] / -w[2] < .10:
                                continue
                            if tree.ray_cast(Vector(o), Vector(w))[3] is None:
                                keep_[f] = True
                                break
                        if keep_[f]:
                            break
                    if keep_[f]:
                        break
            at = np.repeat(keep_, 3)
            self.bits[key][i] = tuple(np.asarray(x)[at] for x in b)
        self.bits = {k: w for k, v in self.bits.items() if (w := [b for b in v if len(b[0])])}
        return self

    def parts(self, name=None, rig=None):
        """写进零件库的样子。rig(点) 返回骨头和权重。"""
        out = {}
        for paint_, v in self.bits.items():
            p, n, uv, c = (np.concatenate([b[i] for b in v]) for i in range(4))
            key = np.concatenate([np.round(p * 20000), np.round(n * 100), np.round(uv * 4000), np.round(c * 255)], 1).astype('i8')
            _, first, same = np.unique(key, axis=0, return_index=True, return_inverse=True)
            index = same.ravel()
            order = np.unique(index, return_index=True)
            rank = order[0][np.argsort(order[1])]
            back = np.empty(len(first), 'i4')
            back[rank] = np.arange(len(rank))
            f = first[rank]
            turn = lambda q: np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1)
            a = {'position': turn(p[f]), 'normal': turn(n[f]), 'uv': uv[f], 'color': np.concatenate([np.clip(c[f], 0, 1), np.ones((len(f), 1))], 1)}
            if rig:
                a['bone'], a['load'] = rig(p[f])
            out[f'{name or self.name}|{paint_}'] = (a, back[index])
        return out

    def far(self, faces, angle=40, keep=()):
        """省面版：各料子按原来占的比例减到一共大约 faces 面。keep 里的料子不减。"""
        out = Thing(self.name)
        have = self.faces()
        rate = faces / max(1, sum(v for k, v in have.items() if k not in keep))
        for paint_, v in self.bits.items():
            if paint_ in keep:
                out.bits[paint_] = list(v)
                continue
            p, n, uv, c = (np.concatenate([b[i] for b in v]) for i in range(4))
            P, back = np.unique(np.round(p * 4000).astype('i8'), axis=0, return_inverse=True)
            T = back.ravel().reshape(-1, 3)
            good = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])
            T, uv, c = T[good], uv.reshape(-1, 3, 2)[good].reshape(-1, 2), c.reshape(-1, 3, 3)[good].reshape(-1, 3)
            me = bpy.data.meshes.new('far')
            me.from_pydata((P / 4000).tolist(), [], T.tolist())
            me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype('f4').ravel())
            me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).astype('f4').ravel())
            ob = bpy.data.objects.new('far', me)
            bpy.context.scene.collection.objects.link(ob)
            modify(ob, 'DECIMATE', ratio=min(1., max(8, len(T) * rate) / len(T)))
            me = ob.data
            me.calc_loop_triangles()
            L = np.array([t.loops[:] for t in me.loop_triangles]).ravel()
            V = np.array([t.vertices[:] for t in me.loop_triangles])
            u2, c2 = np.empty(len(me.loops) * 2, 'f4'), np.empty(len(me.loops) * 4, 'f4')
            me.uv_layers[0].data.foreach_get('uv', u2)
            me.color_attributes['Col'].data.foreach_get('color', c2)
            out.raw(paint_, points(ob), V, u2.reshape(-1, 2)[L], c2.reshape(-1, 4)[L, :3], angle)
            drop(ob)
        return out

    def show(self, at=(0, 0, 0), turn=0.):
        """摆进场景里拍照。"""
        m = rot('z', turn)
        for paint_, v in self.bits.items():
            p, n, uv, c = (np.concatenate([b[i] for b in v]) for i in range(4))
            me = bpy.data.meshes.new(self.name)
            me.vertices.add(len(p))
            me.vertices.foreach_set('co', (p @ m.T + at).astype('f4').ravel())
            me.loops.add(len(p))
            me.loops.foreach_set('vertex_index', np.arange(len(p)))
            me.polygons.add(len(p) // 3)
            me.polygons.foreach_set('loop_start', np.arange(0, len(p), 3))
            me.update(calc_edges=True)
            me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype('f4').ravel())
            me.shade_smooth()
            me.normals_split_custom_set((unit(n) @ m.T).tolist())
            ob = bpy.data.objects.new(self.name, me)
            bpy.context.scene.collection.objects.link(ob)
            colour(ob, c)
            dress(ob, stuff(paint_))


TEX = {'hide': ('props/hide', 2, 2), 'timber': ('wood_d', 1, .5), 'bark': ('bark_d', 1, 1), 'mat': ('mat_d', 1, 1), 'thatch': ('thatch_d', 1 / 1.5, 1 / 1.5), 'stone': ('stone_d', 1 / 2.4, 1 / 2.4), 'leaf': ('leaf', 1, 1), 'strand': ('strand', 1, 1), 'needle': ('needle', 1, 1)}


def mean(paint_, kept={}):
    """一种料子的贴图平均是什么颜色。"""
    if paint_ not in TEX:
        return 1.
    if paint_ not in kept:
        im = bpy.data.images.load(str(ROOT / 'public' / 'walk' / f'{TEX[paint_][0]}.webp'), check_existing=True)
        px = np.empty(len(im.pixels), 'f4')
        im.pixels.foreach_get(px)
        c = px.reshape(-1, 4)[::7, :3]
        kept[paint_] = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).mean(0)
        say('贴图平均色', paint_, kept[paint_].round(3))
    return kept[paint_]


def stuff(paint_):
    """拍照用的料子，尽量像网页里的。"""
    name = f'look-{paint_}'
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    out, bs, at, mul = (t.nodes.new(k) for k in ('ShaderNodeOutputMaterial', 'ShaderNodeBsdfPrincipled', 'ShaderNodeVertexColor', 'ShaderNodeMix'))
    at.layer_name = 'Col'
    mul.data_type, mul.blend_type = 'RGBA', 'MULTIPLY'
    mul.inputs[0].default_value = 1
    bs.inputs['Roughness'].default_value = .5 if paint_ == 'pot' else .85
    ins = [s for s in mul.inputs if s.type == 'RGBA']
    t.links.new(at.outputs['Color'], ins[0])
    ins[1].default_value = (1, 1, 1, 1)
    if paint_ in TEX:
        file, su, sv = TEX[paint_]
        im = t.nodes.new('ShaderNodeTexImage')
        im.image = bpy.data.images.load(str(ROOT / 'public' / 'walk' / f'{file}.webp'), check_existing=True)
        uv, mp = t.nodes.new('ShaderNodeUVMap'), t.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (su, sv, 1)
        t.links.new(uv.outputs[0], mp.inputs[0])
        t.links.new(mp.outputs[0], im.inputs[0])
        if paint_ == 'timber':
            ramp = t.nodes.new('ShaderNodeMapRange')
            for k_, v_ in zip(('From Min', 'From Max', 'To Min', 'To Max'), (.12, .72, .42, 1.28)):
                ramp.inputs[k_].default_value = v_
            t.links.new(im.outputs[0], ramp.inputs[0])
            t.links.new(ramp.outputs[0], ins[1])
        else:
            t.links.new(im.outputs[0], ins[1])
        if paint_ in ('leaf', 'strand', 'needle'):
            sep, val = t.nodes.new('ShaderNodeSeparateColor'), t.nodes.new('ShaderNodeCombineColor')
            t.links.new(at.outputs['Color'], sep.inputs[0])
            for i in range(3):
                t.links.new(sep.outputs[0], val.inputs[i])
            t.links.new(val.outputs[0], ins[0])
            g = t.nodes.new('ShaderNodeMath')
            g.operation = 'GREATER_THAN'
            g.inputs[1].default_value = .4
            t.links.new(im.outputs[1], g.inputs[0])
            t.links.new(g.outputs[0], bs.inputs['Alpha'])
    if paint_ == 'blade':  # 草叶的 color 不是颜色，预览里换成草绿乘深浅
        sep, val = t.nodes.new('ShaderNodeSeparateColor'), t.nodes.new('ShaderNodeCombineColor')
        t.links.new(at.outputs['Color'], sep.inputs[0])
        for i in range(3):
            t.links.new(sep.outputs[0], val.inputs[i])
        t.links.new(val.outputs[0], ins[0])
        ins[1].default_value = (.20, .27, .07, 1)
    tint = [s for s in mul.outputs if s.type == 'RGBA'][0]
    t.links.new(tint, bs.inputs['Base Color'])
    if paint_ in ('leaf', 'strand', 'needle'):  # 薄叶两面都亮
        bs.inputs['Transmission Weight'].default_value = 0
        thin_, both = t.nodes.new('ShaderNodeBsdfTranslucent'), t.nodes.new('ShaderNodeAddShader')
        clear, pick = t.nodes.new('ShaderNodeBsdfTransparent'), t.nodes.new('ShaderNodeMixShader')
        t.links.new(tint, thin_.inputs[0])
        dif = t.nodes.new('ShaderNodeBsdfDiffuse')
        t.links.new(tint, dif.inputs[0])
        t.links.new(dif.outputs[0], both.inputs[0])
        t.links.new(thin_.outputs[0], both.inputs[1])
        t.links.new(g.outputs[0], pick.inputs[0])
        t.links.new(clear.outputs[0], pick.inputs[1])
        t.links.new(both.outputs[0], pick.inputs[2])
        t.links.new(pick.outputs[0], out.inputs[0])
        return m
    t.links.new(bs.outputs[0], out.inputs[0])
    return m


def stage(col=(.30, .235, .17), size=60):
    clean()
    plane = make('floor', [(-size, -size, 0), (size, -size, 0), (size, size, 0), (-size, size, 0)], [(0, 1, 2, 3)])
    dress(colour(plane, col), paint('Col'))


def shoot(name, eye, at, size=(1500, 900), lens=45, samples=16, sun=(50, 0, 35)):
    look(WORK / f'props-{name}.jpg', eye, at, size, lens, samples, sun)
    say('图', name)
