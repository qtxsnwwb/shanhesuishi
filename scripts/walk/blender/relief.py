"""御路石上的云龙浮雕：先算一张高低图，再变成网格。只管形状，不碰 Blender，单独跑就能出一张明暗小样：
python relief.py 小样.png [长宽比]
样子照明清宫殿御路石的通例：上头几条龙在云里，下头海水江崖，四边一道边框。是示意，不是哪一块石头的描摹。"""
import math
import sys

import numpy as np

A = lambda *v: np.array(v, float)


def smooth(points, n=8):
    """过这些点的圆滑曲线。"""
    P = [A(*p) for p in points]
    P = [2 * P[0] - P[1], *P, 2 * P[-1] - P[-2]]
    out = []
    for a, b, c, d in zip(P, P[1:], P[2:], P[3:]):
        for k in range(n):
            t = k / n
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array([*out, P[-2]])


class Slab:
    """宽 1，长 L；x 从 -.5 到 .5，y 从 0（下头）到 L。h 是高，单位和宽一样。"""

    def __init__(self, L, n=112):
        self.L, self.step = L, 1 / n
        self.x, self.y = np.linspace(-.5, .5, n + 1), np.linspace(0, L, round(n * L) + 1)
        self.X, self.Y = np.meshgrid(self.x, self.y)
        self.h = np.zeros_like(self.X)
        self.busy = np.zeros(self.X.shape, bool)

    def rope(self, pts, r0, r1=None, high=.03, power=.5, scale=0., fin=0., keep=.012, bulge=None):
        """顺着一条线隆起的圆条。scale 是鳞片深浅，fin 是背鳍。"""
        pts = np.asarray(pts, float)
        r1 = r0 if r1 is None else r1
        long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
        pad = max(r0, r1) * 1.6 + fin + keep
        lo, hi = pts.min(0) - pad, pts.max(0) + pad
        i0, i1 = np.searchsorted(self.x, (lo[0], hi[0]))
        j0, j1 = np.searchsorted(self.y, (lo[1], hi[1]))
        if i1 <= i0 or j1 <= j0:
            return self
        X, Y = self.X[j0:j1, i0:i1], self.Y[j0:j1, i0:i1]
        best, side, along = np.full(X.shape, 9.), np.zeros(X.shape), np.zeros(X.shape)
        for k in range(len(pts) - 1):
            a, d = pts[k], pts[k + 1] - pts[k]
            q = max(1e-9, float(d @ d))
            t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / q, 0, 1)
            ex, ey = X - a[0] - d[0] * t, Y - a[1] - d[1] * t
            g = np.hypot(ex, ey)
            m = g < best
            best[m], along[m] = g[m], (long[k] + t * math.sqrt(q))[m]
            side[m] = np.sign(d[0] * ey - d[1] * ex)[m]
        u = along / max(long[-1], 1e-9)
        r = r0 + (r1 - r0) * u if bulge is None else r0 * np.interp(u, np.linspace(0, 1, len(bulge)), bulge)
        z = np.clip(1 - (best / np.maximum(r, 1e-6)) ** 2, 0, 1) ** power * high * (.55 + .45 * r / max(r0, r1))
        if scale:  # 鳞：斜着交叉的两道纹
            w = best * side
            p = r0 * .52
            cut = np.minimum(np.abs(np.sin((along + w) / p * math.pi)), np.abs(np.sin((along - w) / p * math.pi)))
            z = z * (1 - scale * np.clip(1 - cut * 2.2, 0, 1) * (best < r * .86))
        if fin:
            tooth = fin * (.45 + .55 * np.abs(np.sin(along / (r0 * .95) * math.pi)))
            z = np.maximum(z, np.where((side > 0) & (best < r + tooth), high * .42 * np.clip((r + tooth - best) / .01, 0, 1), 0))
        self.h[j0:j1, i0:i1] = np.maximum(self.h[j0:j1, i0:i1], z)
        self.busy[j0:j1, i0:i1] |= best < r + fin + keep
        return self

    def blob(self, c, rx, ry, turn=0., high=.04, power=.5):
        cs, sn = math.cos(turn), math.sin(turn)
        dx, dy = self.X - c[0], self.Y - c[1]
        q = ((dx * cs + dy * sn) / rx) ** 2 + ((-dx * sn + dy * cs) / ry) ** 2
        self.h = np.maximum(self.h, np.clip(1 - q, 0, 1) ** power * high)
        self.busy |= q < 1.25
        return self

    def curl(self, c, r, turn, flip=1, rope=.013, high=.026):
        """云头：一个往里卷的小圈。"""
        t = np.linspace(0, 1, 26)
        a = turn + flip * t * 8.2
        q = r * (1 - .86 * t)
        return self.rope(np.stack([c[0] + np.cos(a) * q, c[1] + np.sin(a) * q], 1), rope, rope * .75, high)

    def cloud(self, c, k, turn=0., flip=1):
        """一朵如意云：三个云头，拖一条尾巴。"""
        cs, sn = math.cos(turn), math.sin(turn)
        at = lambda x, y: (c[0] + (x * cs * flip - y * sn) * k, c[1] + (x * sn * flip + y * cs) * k)
        self.curl(at(-.052, .0), .040 * k, 0, 1, .012 * k, .024).curl(at(.052, .0), .040 * k, math.pi, -1, .012 * k, .024).curl(at(0, .052), .043 * k, -1.57, flip, .012 * k, .028)
        return self.rope(smooth([at(.0, -.03), at(.05, -.075), at(.12, -.07), at(.19, -.10)], 6), .017 * k, .004, .020)

    def dragon(self, c, k, flip=1, up=1):
        """一条龙：盘成 S 形，头在上头回过来看珠子。"""
        at = lambda x, y: (c[0] + x * flip * k, c[1] + y * up * k)
        way = smooth([at(*p) for p in ((.02, .30), (.17, .33), (.27, .22), (.19, .08), (-.02, .04), (-.22, -.01), (-.27, -.14), (-.14, -.24), (.05, -.23), (.19, -.27), (.22, -.38), (.10, -.44))], 9)
        for foot, knee, toe in (((.23, .13), (.33, .05), (.36, -.06)), ((.10, .06), (.10, -.06), (.03, -.13)), ((-.25, -.06), (-.35, .00), (-.35, .11)), ((-.06, -.24), (-.08, -.34), (-.18, -.38))):
            leg = smooth([at(*foot), at(*knee), at(*toe)], 7)
            self.rope(leg, .030 * k, .017 * k, .034, scale=.25)
            d = leg[-1] - leg[-3]
            a = math.atan2(d[1], d[0])
            for j in range(-2, 3):  # 五个爪子
                b = a + j * .62
                p = leg[-1]
                self.rope(smooth([p, p + A(math.cos(b), math.sin(b)) * .040 * k, p + A(math.cos(b - .5), math.sin(b - .5)) * .068 * k], 4), .0105 * k, .004, .026)
        self.rope(way, .052 * k, high=.055, scale=.42, fin=.026 * k, bulge=(.62, .8, .95, 1, 1.02, 1, .92, .8, .62, .42, .22))
        h = way[0]
        for a, long in ((2.5, .15), (2.05, .17), (2.95, .13), (1.6, .13)):  # 鬃毛往后飘
            b = a if flip > 0 else math.pi - a
            q = [h + A(math.cos(b + s) * long * t * k, math.sin(b + s) * up * long * t * k) for t, s in ((.2, 0), (.6, .22), (1, -.18))]
            self.rope(smooth([h, *q], 5), .013 * k, .004, .030)
        self.blob(at(-.015, .295), .058 * k, .046 * k, .4 * flip * up, .066).blob(at(-.075, .262), .046 * k, .028 * k, .5 * flip * up, .056).blob(at(-.108, .243), .020 * k, .018 * k, 0, .064)
        self.rope(smooth([at(-.01, .33), at(.05, .40), at(.13, .42)], 5), .014 * k, .006, .050).rope(smooth([at(.02, .33), at(.09, .37), at(.17, .375)], 5), .013 * k, .005, .046)
        self.rope(smooth([at(-.10, .245), at(-.18, .28), at(-.23, .24), at(-.29, .27)], 6), .008 * k, .003, .030).rope(smooth([at(-.05, .235), at(-.09, .18), at(-.16, .18)], 5), .012 * k, .004, .036)
        self.blob(at(-.035, .312), .012 * k, .012 * k, 0, .078)
        return self


def slab(L=3.6, n=112):
    """长宽比 L 的一块。返回 (x, y, h)，h 里已经带上边框。"""
    s = Slab(L, n)
    sea = .40
    m = max(1, round((L - sea - .12) / .98))
    k = (L - sea - .12) / m
    for i in range(m):
        c = (0., sea + .04 + (i + .5) * k)
        s.dragon(c, min(1.12, k * 1.03), 1 if i % 2 else -1)
        f = 1 if i % 2 else -1
        q = (c[0] - .33 * f, c[1] + .27 * min(1.12, k))  # 珠子和火焰
        s.blob(q, .034, .034, 0, .058)
        for a in (.6, 1.5, 2.4, 3.6):
            p = A(*q)
            s.rope(smooth([p + A(math.cos(a), math.sin(a)) * .036, p + A(math.cos(a + .3), math.sin(a + .3)) * .062, p + A(math.cos(a), math.sin(a)) * .092], 4), .009, .003, .026)
    # 海水江崖
    for r in range(5):
        for i in range(-4, 6):
            c = ((i - .5 * (r % 2)) * .125, .055 + r * .052 - .02)
            for q in (.066, .042, .018):
                t = np.linspace(.15, math.pi - .15, 12)
                s.rope(np.stack([c[0] + np.cos(t) * q, c[1] + np.sin(t) * q], 1), .0085, .0085, .020 + .004 * (q > .06))
    for x, top, w in ((0, .40, .075), (-.15, .27, .055), (.15, .27, .055)):
        for d in (0, 1, -1):
            s.rope(smooth([(x + d * w, .03), (x + d * w * .72, top * .55), (x + d * w * .12, top - abs(d) * .06)], 6), .040, .020, .054 - .010 * abs(d))
    # 空的地方填云
    rng = np.random.default_rng(12)
    from_ = [(x, y) for y in np.arange(sea, L - .1, .035) for x in np.arange(-.40, .41, .035)]
    rng.shuffle(from_)
    for k in (1.0, .78, .56, .40):
        for x, y in from_:
            w = .11 * k
            if abs(x) + w > .47 or y + w > L - .05:
                continue
            i0, i1 = np.searchsorted(s.x, (x - w, x + w))
            j0, j1 = np.searchsorted(s.y, (y - w * .9, y + w))
            if s.busy[j0:j1, i0:i1].mean() < .05:
                s.cloud((x, y), k, rng.uniform(-.3, .3), 1 if rng.random() < .5 else -1)
                s.busy[j0:j1, i0:i1] = True
    # 边框
    e = np.minimum(np.minimum(s.X + .5, .5 - s.X), np.minimum(s.Y, L - s.Y))
    s.h = np.where(e < .062, 0, s.h)
    s.h = np.maximum(s.h, np.interp(e, [0, .008, .040, .048, .052, .058, .062, .066], [.030, .046, .046, .030, .030, .036, .030, 0]))
    return s.x, s.y, s.h


def mesh(name, L, faces, high=1.6, n=72):
    """做成网格：平放、面朝上，宽 1、长 1（自己按长宽比拉长），上头的龙朝 -z，海水朝 +z。high 是起伏按米放大多少。"""
    from kit import make, thin
    x, y, h = slab(L, n)
    w, m = len(x), len(y)
    X, Y = np.meshgrid(x, y)
    P = np.stack([X, Y, h], 2).reshape(-1, 3)
    F = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(m - 1) for i in range(w - 1)]
    ob = thin(make(name, [tuple(p) for p in P], F), faces)
    for v in ob.data.vertices:
        v.co = (v.co.x, v.co.y / L - .5, v.co.z * high)
    uv = ob.data.uv_layers.active or ob.data.uv_layers.new()
    for loop in ob.data.loops:
        q = ob.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (q.x * 1.7, q.y * L * 1.7)
    return ob


def show(path, L):
    from PIL import Image
    x, y, h = slab(L, 160)
    gy, gx = np.gradient(h, y[1] - y[0], x[1] - x[0])
    n = np.stack([-gx, -gy, np.ones_like(h)], 2)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    lit = np.clip(n @ (A(-.55, .5, .62) / np.linalg.norm(A(-.55, .5, .62))), 0, 1)
    im = Image.fromarray((np.clip(.18 + .8 * lit, 0, 1) * 255).astype('u1')[::-1])
    im.resize((im.width * 3, im.height * 3), Image.LANCZOS).rotate(90, expand=True).save(path)


if __name__ == '__main__':
    show(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 3.6)
