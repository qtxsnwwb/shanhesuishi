"""树、灌木、石头、草丛。blender -b --factory-startup -P props_trees.py -- [look=1] [only=broad1,…]
不点名只做石头、草丛和芦苇，写 public/walk/props/trees.bin。
枝干是在这儿一根根长出来的（主干、大枝、小枝，越细越弯，叶子挂在小枝头）；叶子是贴了 leaf/strand/needle 图的薄片。
叶片的 color 是：深浅、多能飘、随机数（和 walk-trees.ts 一样）；树皮的 color 是染色乘暗部。"""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from props_common import *  # noqa: E402,F403


class Tree(Thing):
    def __init__(self, name, seed, heart, leaf):
        super().__init__(name, seed)
        self.heart, self.leaf, self.cards = np.array(heart, float), leaf, []

    def trunk(self, pts, radii, n=10, flare=0., rough=.05, col=(1, 1, 1)):
        """主干：根部张开几条板根，表面不圆。"""
        P0, R0 = curve(pts, radii, 3)
        k = len(P0)
        way = unit(np.gradient(P0, axis=0))
        side = unit(np.cross(way[0], (0, 1, 0)))
        ph = self.r.uniform(0, 6.28, 4)
        P, uv, run = [], [], 0.
        round_ = max(1, round(float(max(radii)) * 6.28 / .8))
        for i in range(k):
            side = unit(side - way[i] * (side @ way[i]))
            other = np.cross(way[i], side)
            run += np.linalg.norm(P0[i] - P0[i - 1]) if i else 0
            base = flare * math.exp(-max(0, P0[i][2]) / .28)
            for j in range(n + 1):
                a = j / n * 6.28318
                r = R0[i] * (1 + rough * math.sin(a * 2 + ph[0] + run * .8) + rough * .7 * math.sin(a * 3 + ph[1] - run * 1.3)) + base * (.35 + .65 * max(0, math.cos(a * 2.5 + ph[2])) ** 1.5) * R0[0]
                P.append(P0[i] + (side * math.cos(a) + other * math.sin(a)) * r)
                uv.append((j / n * round_, run / 1.6))
        T = []
        for i in range(k - 1):
            for j in range(n):
                a, b = i * (n + 1) + j, (i + 1) * (n + 1) + j
                T += [(a, a + 1, b + 1), (a, b + 1, b)]
        P[-(n + 1):] = [np.mean(P[-(n + 1):], 0) + (np.array(q) - np.mean(P[-(n + 1):], 0)) for q in P[-(n + 1):]]
        self.raw('bark', P, T, uv, np.array(col, float), 180)
        return P0, R0

    def limb(self, a, way, long, r0, bend, sides, steps=3, tip=.3, wander=.25):
        """一根枝：从 a 出发，走着走着往 bend 偏。"""
        way, p = unit(way), np.array(a, float)
        pts, rs = [p], [r0]
        for i in range(steps):
            way = unit(way + np.asarray(bend) / steps + self.r.normal(0, wander, 3) / steps)
            p = p + way * long / steps
            pts.append(p)
            rs.append(r0 * (1 - (1 - tip) * (i + 1) / steps))
        if sides:
            P0, R0 = np.array(pts), np.array(rs)
            w = unit(np.gradient(P0, axis=0))
            s = unit(np.cross(w[0], (0, 0, 1) if abs(w[0][2]) < .9 else (0, 1, 0)))
            P, uv, run = [], [], self.r.uniform(0, 1)
            off = self.r.uniform(0, 1)
            for i in range(len(P0)):
                s = unit(s - w[i] * (s @ w[i]))
                o = np.cross(w[i], s)
                run += np.linalg.norm(P0[i] - P0[i - 1]) / 1.6 if i else 0
                for j in range(sides + 1):
                    q = j / sides * 6.28318
                    P.append(P0[i] + (s * math.cos(q) + o * math.sin(q)) * R0[i])
                    uv.append((off + j / sides * max(.25, r0 * 7.8), run))
            T = []
            for i in range(len(P0) - 1):
                for j in range(sides):
                    x, y = i * (sides + 1) + j, (i + 1) * (sides + 1) + j
                    T += [(x, x + 1, y + 1), (x, y + 1, y)]
            self.raw('bark', P, T, uv, np.array([.94, .92, .90]), 180)
        return np.array(pts), way

    def card(self, at, right, up, w, h, box, tone, loose, bulge=.45, lift=.5):
        at, right, up = (np.asarray(v, float) for v in (at, right, up))
        P = np.array([at + right * (u - .5) * w + up * v * h for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))])
        n = P - self.heart
        n[:, 2] = n[:, 2] * .9 + lift
        uv = [(box[0] + (box[2] - box[0]) * u, box[1] + (box[3] - box[1]) * v) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))]
        seed = self.r.random()
        self.cards.append((P, unit(n), uv, [(tone, loose[v], seed) for v in (0, 0, 1, 1)]))

    def leaves(self, keep=1., grow=1.):
        """把叶片收成零件。keep 留几成，grow 剩下的放大多少（远处用）。"""
        out = self.cards
        if keep < 1:
            pick = list(np.random.default_rng(1).permutation(len(out))[:int(len(out) * keep)])
            if self.leaf == 'leaf':
                # 远处不画细枝，离群的叶片会孤零零飘在树顶：去掉，剩下的往树冠里收一点。
                C = np.array([c[0].mean(0) for c in out])
                for _ in range(3):
                    near = np.sort(np.linalg.norm(C[pick][:, None] - C[pick][None], axis=2), 1)[:, 3]
                    pick = [i for i, d in zip(pick, near) if d < 1.25]
                out = [(c[0] + (self.heart - c[0].mean(0)) * .1, *c[1:]) for c in out]
            out = [out[i] for i in sorted(pick)]
        P = np.concatenate([(c[0] - c[0].mean(0)) * grow + c[0].mean(0) for c in out])
        N, uv, col = (np.concatenate([np.asarray(c[i], float) for c in out]) for i in (1, 2, 3))
        T = np.concatenate([[(i * 4, i * 4 + 1, i * 4 + 2), (i * 4, i * 4 + 2, i * 4 + 3)] for i in range(len(out))])
        return (P[T.ravel()], N[T.ravel()], uv[T.ravel()], col[T.ravel()])

    def done(self):
        self.shade(.9, 20, True, .8, .38)
        near, far = Thing(self.name), Thing(self.name)
        near.bits = {'bark': self.bits['bark'], self.leaf: [self.leaves()]}
        thick = Thing(self.name)
        thick.bits = {'bark': self.bits['bark'][:self.main]}
        far.bits = {**thick.far(96, 180).bits, self.leaf: [self.leaves(.20, 2.1) if self.leaf != 'strand' else self.leaves(.20, 2.05)]}
        return near, far


def broad(name, seed, high=8., wide=1., forks=5, low=2.4, tone=0.):
    """槐、榆一类：主干两米多分杈，大枝斜出，树冠圆而有缺口。"""
    t = Tree(name, seed, (0, 0, high * .60), 'leaf')
    r = t.r
    lean = r.normal(0, .22, 2)
    fork = np.array([lean[0], lean[1], low])
    t.trunk([(0, 0, -.12), (lean[0] * .1 + r.normal(0, .04), lean[1] * .1, .5), (lean[0] * .6 + r.normal(0, .08), lean[1] * .5 + r.normal(0, .06), low * .62), tuple(fork)], [.34, .27, .23, .22], 11, .75, .07)
    t.main = 1
    tips = []
    for i in range(forks):
        a = i / forks * 6.283 + r.uniform(-.35, .35) + seed
        up = 1.5 if i == 0 else r.uniform(.75, 1.15)
        out = .25 if i == 0 else 1.
        way = np.array([math.cos(a) * out, math.sin(a) * out, up])
        long = (high - low) * (.52 if i == 0 else r.uniform(.44, .58)) * (wide if i else 1)
        pts, w = t.limb(fork + (0, 0, -.12), way, long, .145 if i else .16, (0, 0, .35), 7, 5, .42)
        t.main += 1
        for j in range(5):
            q = pts[1 + j % 4] * .5 + pts[min(5, 2 + j % 4)] * .5 if j < 4 else pts[-1]
            b = a + (j - 2) * 1.0 + r.uniform(-.4, .4)
            w2 = np.array([math.cos(b), math.sin(b), r.uniform(-.05, .8)])
            p2, w3 = t.limb(q, w2 if j < 4 else w, (high - low) * r.uniform(.20, .30) * wide, .055, (0, 0, .25), 4, 3, .35, .5)
            tips += [(p2[-1], w3, 1.), (p2[2], w3, .8)]
            for k in range(2):
                c = r.uniform(0, 6.283)
                p3, w4 = t.limb(p2[1 + k], (math.cos(c), math.sin(c), r.uniform(-.1, .6)), r.uniform(.5, .85), .020, (0, 0, .1), 3, 2, .3, .5)
                tips.append((p3[-1], w4, 1.))
    top = max(p[2] for p, _, _ in tips)
    heart = np.mean([p for p, _, _ in tips], 0)
    t.heart = heart
    far_ = np.array([np.linalg.norm((p - heart) * (1, 1, 1.2)) for p, _, _ in tips]).max()
    for p, w, k in tips:
        for _ in range(4 if k > .9 else 2):
            at = p + r.normal(0, .30, 3)
            face = unit(r.normal(0, 1, 3) + unit(at - heart) * .8)
            right = unit(np.cross(face, r.normal(0, 1, 3)))
            up = np.cross(right, face)
            s = r.uniform(.95, 1.45)
            q = int(r.integers(4))
            u, v = q % 2 * .5, q // 2 * .5
            d = np.linalg.norm((at - heart) * (1, 1, 1.2)) / far_
            tone_ = .40 + .62 * min(1, d) + (at[2] - heart[2]) / (top - low) * .35 + r.uniform(-.06, .06) + tone
            t.card(at - up * s / 2, right, up, s, s, (u + .01, v + .01, u + .49, v + .49), float(np.clip(tone_, .25, 1)), (.35, .75))
    return t


def willow(name, seed, high=7.6):
    """柳：干粗而歪，枝往上再往外，长条挂下来。"""
    t = Tree(name, seed, (0, 0, high * .62), 'strand')
    r = t.r
    lean = r.normal(0, .35, 2)
    fork = np.array([lean[0], lean[1], 2.5])
    t.trunk([(0, 0, -.12), (.10 * np.sign(lean[0]), .04, .5), (lean[0] * .35, lean[1] * .7, 1.5), tuple(fork)], [.42, .35, .30, .31], 12, .6, .10)
    t.main = 1
    roots = []
    for i in range(7):
        a = i / 7 * 6.283 + r.uniform(-.3, .3)
        out = .3 if i == 0 else r.uniform(.75, 1.05)
        pts, w = t.limb(fork + (0, 0, -.15), (math.cos(a) * out, math.sin(a) * out, (3.0, 1.5, 2.3, 1.2, 2.0, 1.4, 2.6)[(i + seed) % 7]), (high - 2.5) * r.uniform(.70, .92), .13, (math.cos(a) * .5, math.sin(a) * .5, -.42 if i else 0), 6, 6, .22, .22)
        t.main += 1
        for j in range(2, 7):
            for _ in range(2):
                b = a + r.uniform(-1.2, 1.2)
                p2, _w = t.limb(pts[j], (math.cos(b), math.sin(b), r.uniform(.0, .5)), r.uniform(.5, 1.0), .022, (0, 0, -.5), 3, 2, .25, .3)
                roots += [(p2[1], b), (p2[2], b)]
            roots.append((pts[j], a))
    heart = np.mean([p for p, _ in roots], 0) - (0, 0, .4)
    t.heart = heart
    for p, a in roots:
        for _ in range(4):
            b = a + r.uniform(-1.5, 1.5)
            right = np.array([-math.sin(b), math.cos(b), 0])
            top = p + np.array([r.normal(0, .17), r.normal(0, .17), r.uniform(.05, .30)])
            long = max(.7, min(top[2] - r.uniform(.7, 2.0), r.uniform(1.3, 3.4)))
            down = unit((math.cos(b) * .12, math.sin(b) * .12, -1.))
            lane = int(r.integers(3)) * .25
            cut = .62 * long / 4
            start = r.uniform(0, .18)
            d = np.linalg.norm((p - heart)[:2])
            t.card(top + down * long, right, -down, r.uniform(.55, .85), long, (lane, 1 - start - cut - .2, lane + .5, 1 - start), float(np.clip(.50 + d * .17 + r.uniform(-.08, .16), .3, 1)), (1, .12), lift=.8)
    return t


def pine(name, seed, high=8.4, flat=True):
    """松（flat：老松，枝平伸成云片）、柏（圆锥形，枝上扬）。"""
    t = Tree(name, seed, (0, 0, high * .55), 'needle')
    r = t.r
    bow = r.normal(0, .38 if flat else .08, 2)
    line = lambda z: np.array([bow[0] * math.sin(z / high * 3.1), bow[1] * math.sin(z / high * 2.4), z])
    t.trunk([tuple(line(z)) for z in (-.12, .5, high * .3, high * .55, high * .8, high)], [.27, .23, .19, .14, .08, .02], 10, .6, .05, (1, .86, .76) if flat else (.92, .90, .88))
    t.main = 1
    tiers = 11 if flat else 17
    for i in range(tiers):
        k = i / (tiers - 1)
        for j in range(2 if flat else 5):
            z = high * ((.36 + .60 * k + r.uniform(-.03, .03)) if flat else (.10 + .82 * k))
            a = j / (2 if flat else 5) * 6.283 + i * (2.4 if flat else 1.1) + r.uniform(-.5, .5)
            wide = (2.9 * math.sqrt(max(.05, 1 - k * .85)) if flat else 1.35 * (1 - k) ** .7 + .25)
            long = wide * r.uniform(.55 if flat else .8, 1.08)
            way = np.array([math.cos(a), math.sin(a), r.uniform(-.05, .4) if flat else 1.])
            pts, w = t.limb(line(z), way, long, .075 * (1 - k * .55) + .012, (0, 0, r.uniform(-.2, .25) if flat else .3), 4 if flat else 3, 4 if flat else 2, .25, .45 if flat else .2)
            m = 11 if flat else 5
            for q in range(m):
                s = (.40 + .62 * (q + .5) / m) if flat else (.15 + .85 * (q + 1) / m)
                x = min(s, 1.) * (len(pts) - 1)
                x0 = min(len(pts) - 2, int(x))
                p = pts[x0] * (1 - x + x0) + pts[x0 + 1] * (x - x0)
                b = a + (-1 if q % 2 else 1) * r.uniform(.2, 1.5) * (1.2 - s * .5)
                w2 = unit((math.cos(b), math.sin(b), r.uniform(.12, .5) if flat else r.uniform(1.0, 1.9)))
                p = p + r.normal(0, .07, 3)
                side = unit(np.cross(w2, (0, 0, 1)))
                right = unit(side + np.cross(side, w2) * r.uniform(-.5, .5) if flat else r.normal(0, 1, 3) * .7 + side)
                right = unit(right - w2 * (right @ w2))
                size = r.uniform(.95, 1.30) if flat else r.uniform(.80, 1.05)
                half = .5 * int(r.integers(2))
                t.card(p - w2 * .12, right, w2, size * .95, size, (half, 0, half + .5, 1), float(np.clip(.48 + .20 * min(s, 1) + .25 * k + r.uniform(-.06, .08), .3, 1)), (.05, .3), lift=.9)
    for j in range(5):
        a = j * 1.257
        t.card(line(high - .7), (math.cos(a), math.sin(a), 0), unit((math.sin(a) * .25, -math.cos(a) * .25, 1)), .8, 1.15, (0, 0, .5, 1), .95, (.05, .3), lift=1.)
    return t


def bush(name, seed, wide=.75, high=1.1):
    t = Tree(name, seed, (0, 0, high * .35), 'leaf')
    r = t.r
    for i in range(7):
        a = i * .9 + r.uniform(-.3, .3)
        pts, w = t.limb((math.cos(a) * .06, math.sin(a) * .06, -.03), (math.cos(a) * .7, math.sin(a) * .7, 1), high * r.uniform(.6, .9), .018, (0, 0, .2), 3, 3, .3, .4)
        for p in pts[1:]:
            for _ in range(3):
                at = p + r.normal(0, .11, 3)
                right, up = unit(np.cross(r.normal(0, 1, 3), (0, 0, 1))), None
                face = unit(r.normal(0, 1, 3) + (0, 0, .4))
                right = unit(np.cross(face, r.normal(0, 1, 3)))
                up = np.cross(right, face)
                s = r.uniform(.42, .68)
                q = int(r.integers(4))
                u, v = q % 2 * .5, q // 2 * .5
                at[2] = max(at[2], s * .30)
                t.card(at - up * s / 2, right, up, s, s, (u + .01, v + .01, u + .49, v + .49), float(np.clip(.42 + .5 * at[2] / high + r.uniform(-.08, .1), .3, 1)), (.2, .5))
    t.main = 4
    return t


def stony(t, ob, base, seed, sharp=32, wet=.30):
    """石头的颜色：缝里深、棱上浅，脚下发暗，朝天的面带一点苔。"""
    def ink(p, n):
        grain = .80 + .20 * noise(p, 7, seed) + .10 * noise(p, 23, seed + 3)
        moss = (st(n[:, 2:], .55, .95) * st(noise(p, 2.2, seed + 7)[:, None], .05, .6))
        return np.clip(np.outer(grain * (1 - wet + wet * st(p[:, 2], .02, .30)), np.array(base)) * (1 - moss * np.array([.30, .16, .42])), 0, 1)
    t.solid('stone', ob, ink, sharp)


def boulder(c, q, at, size, turn=0., cuts=9, layer=.0):
    """一块有棱有角的石头：先是一个扁球，再用平面一刀刀劈出面来；layer 是一层层的石纹有多深。"""
    m = np.array([[math.cos(turn), -math.sin(turn), 0], [math.sin(turn), math.cos(turn), 0], [0, 0, 1.]])
    d = c.egg(at, size, m)
    dip = unit(q.normal(0, 1, 3) * (.35, .35, 0) + (0, 0, 1))
    for _ in range(cuts):
        w = unit(q.normal(0, 1, 3) * (1, 1, .75))
        reach_ = np.linalg.norm((w @ m) * size)
        d = np.maximum(d, (c.x - at[0]) * w[0] + (c.y - at[1]) * w[1] + (c.z - at[2]) * w[2] - q.uniform(.44, .76) * reach_)
    if layer:  # 石层：斜着一道道凹进去，疏密不匀
        run = (c.x * dip[0] + c.y * dip[1] + c.z * dip[2]) / layer
        run = run + .35 * np.sin(run * 1.7 + 1.)
        d = d + layer * .22 * np.maximum(0, np.abs((run % 1) * 2 - 1) - .62) / .38
    return d


def rough(c, seed, big, small, step):
    """整块再揉一遍粗细两层凹凸。"""
    p = np.stack(np.broadcast_arrays(c.x, c.y, c.z), -1).reshape(-1, 3)
    c.d = (c.d + noise(p, 3.2 / step, seed).reshape(c.d.shape) * big + noise(p, 9. / step, seed + 5).reshape(c.d.shape) * small).astype('f4')


def hollow(seed, h, wide, deep, holes, low=.0):
    """太湖石：瘦、皱、漏、透。几股石筋拧着往上，中间掏出大大小小的窟窿，石面满是弹子窝，头重脚轻。"""
    q = np.random.default_rng(seed)
    c = Clay((-wide * .85, -deep * .9, -.14), (wide * .85, deep * .9, h * 1.16), h / 104)
    lean = q.normal(0, .10, 2) * h
    for k in range(4):  # 石筋
        a = k * 1.571 + q.uniform(-.4, .4)
        pts, rad = [], []
        for i in range(6):
            f = i / 5
            a += q.uniform(.15, .55)
            out = (.26 + .16 * math.sin(f * 3.1 + k)) * (1 if f < .9 else .5)
            pts.append((math.cos(a) * wide * out + lean[0] * f * f, math.sin(a) * deep * out + lean[1] * f * f, h * f * (.97 - .11 * k * (.5 + .5 * f)) - .06 * (i == 0)))
            rad.append(wide * (.19 + .09 * math.sin(f * 4.2 + k * 1.9)) * (.34 + .2 * (k == 0) if i == 5 else 1) + (.05 * wide if low and i < 2 else 0))
        c.join(c.path(pts, rad, (1, .85, 1.1), fine=4), wide * .07)
    for i in range(6):  # 旁出的峰头、悬着的檐
        a, z = q.uniform(0, 6.28), h * q.uniform(.40, .88)
        c.join(c.path([(math.cos(a) * wide * .12, math.sin(a) * deep * .12, z - h * .10), (math.cos(a) * wide * .46, math.sin(a) * deep * .46, z), (math.cos(a) * wide * .60, math.sin(a) * deep * .60, min(h * .98, z + h * q.uniform(.03, .16)))], [wide * .18, wide * .16, wide * .10], fine=3), wide * .09)
    for i in range(holes):  # 透的窟窿
        z, a, r = h * (.16 + .74 * (i + q.random()) / holes), q.uniform(-.8, .8) + (1.57 if i % 3 == 2 else 0), wide * q.uniform(.07, .15)
        o = np.array((q.uniform(-.24, .24) * wide, q.uniform(-.1, .1) * deep, z)); w = np.array((math.sin(a), math.cos(a), q.uniform(-.25, .25)))
        c.cut(c.path([o - w * wide, o, o + w * wide], [r * 1.35, r * .8, r * 1.35], (1, 1, 1.4)), wide * .035)
    for i in range(64):  # 弹子窝：石面上浅浅的坑
        a, z, r = q.uniform(0, 6.28), h * q.uniform(.05, .97), wide * q.uniform(.04, .12) * q.uniform(.6, 1)
        c.cut(c.ball((math.cos(a) * wide * q.uniform(.30, .56) + lean[0] * (z / h) ** 2, math.sin(a) * deep * q.uniform(.30, .56) + lean[1] * (z / h) ** 2, z), r), wide * .025)
    p = np.stack(np.broadcast_arrays(c.x, c.y, c.z), -1).reshape(-1, 3) * (1, 1, .38)  # 皱：竖着的一道道细沟
    c.d = (c.d + np.abs(noise(p, 7.5 / wide, seed + 9)).reshape(c.d.shape) * wide * .075 - wide * .02).astype('f4')
    rough(c, seed, wide * .04, wide * .016, wide)
    return c


def rocks():
    """rock1—3 是野石头（山坡上露头的、墙边的）；taihu1—2 是太湖石；heap1—2 是黄石叠的一组。每样另有一份省面的。"""
    out = []
    for i, size in enumerate(((.55, .42, .34), (.34, .30, .20), (.95, .60, .75))):
        m = max(size) * 1.25
        for far in (False, True):
            t = Thing(f'rock{i + 1}' + ('~far' if far else ''), 60 + i)
            c = Clay((-m, -m, -.12), (m, m, m * 1.1), m / 34)
            q = np.random.default_rng(40 + i)
            c.join(boulder(c, q, (0, 0, size[2] * .35), size, .3 * i, 9, max(size) * .30))
            if i == 2:  # 大的那块旁边再靠一块、脚下滚一块
                c.join(boulder(c, q, (-.52, .20, .16), (.46, .40, .42), .9, 8, .2), .02)
                c.join(boulder(c, q, (.66, -.30, .05), (.30, .25, .22), 2.1, 7, .14), .01)
            rough(c, 70 + i, max(size) * .030, max(size) * .012, max(size))
            c.cut(c.box((0, 0, -.5), (2, 2, .44), 0))
            stony(t, thin(c.mesh('r', 1), (240, 150, 600)[i] if not far else (70, 50, 150)[i]), (.90, .87, .80), 5 + i)
            t.shade(.4, 20)
            out.append(t)
    for k, (h, wide, deep, holes, n) in enumerate(((2.5, 1.15, .85, 7, 1900), (1.45, 1.75, 1.05, 6, 1700))):
        made = hollow(311 + k * 17, h, wide, deep, holes, k)
        made.cut(made.box((0, 0, -.6), (4, 4, .50), 0))
        for far in (False, True):
            t = Thing(f'taihu{k + 1}' + ('~far' if far else ''), 80 + k)
            stony(t, thin(made.mesh('t', 1), n if not far else 230), (.88, .90, .89), 21 + k, 58)
            t.shade(.5, 24)
            out.append(t)
    for k, bits in enumerate((
        ((0, 0, .42, .72, .50, .62, .2), (-.86, .12, .26, .55, .44, .42, 1.1), (.80, -.08, .22, .58, .42, .36, 2.3), (.18, .10, 1.02, .52, .40, .34, .9), (-.34, -.46, .12, .42, .30, .24, 2.9), (.55, .50, .10, .34, .30, .22, .4)),
        ((0, 0, .26, .74, .52, .40, .5), (.74, .16, .16, .44, .36, .28, 1.7), (-.70, -.14, .14, .48, .34, .26, 2.6), (-.06, .04, .62, .40, .32, .22, 1.2)),
    )):
        for far in (False, True):
            t = Thing(f'heap{k + 1}' + ('~far' if far else ''), 90 + k)
            q = np.random.default_rng(500 + k)
            for i, (x, y, z, a, b, c_, turn) in enumerate(bits):  # 一块块分开捏，缝才清楚
                m = max(a, b, c_) * 1.2
                c = Clay((x - m, y - m, max(-.12, z - m)), (x + m, y + m, z + m), m / 26)
                c.join(boulder(c, q, (x, y, z), (a, b, c_), turn, 10, max(a, b) * .34))
                rough(c, 90 + i, a * .028, a * .012, a)
                c.cut(c.box((0, 0, -.55), (4, 4, .47), 0))
                stony(t, thin(c.mesh('h', 1), (220 if a > .5 else 130) if not far else 46), np.array((.93, .84, .70)) * q.uniform(.90, 1.04), 31 + i, 28)
            t.shade(.5, 24)
            out.append(t)
    return out


def tufts():
    """草丛：每片叶三个面，弯着；料子 blade，颜色是深浅、多能飘、随机数。"""
    out = []
    for name, seed, n, high, wide in (('tuft', 7, 16, .30, .34), ('reed', 9, 13, 1.25, .45)):
        t = Thing(name, seed)
        r = t.r
        P, N, C, T = [], [], [], []
        for i in range(n):
            a, b = r.uniform(0, 6.283, 2)
            root = math.sqrt(r.random()) * wide * .45
            h = high * r.uniform(.5, 1.1)
            lean = h * r.uniform(.15, .75 if name == 'tuft' else .35)
            w = r.uniform(.006, .011) * (1 if name == 'tuft' else 1.6)
            seed_ = r.random()
            o = len(P)
            for k, wk in ((0, 1.), (.5, .9), (1., 0)):
                p = np.array([math.cos(b) * root + math.cos(a) * lean * k * k, math.sin(b) * root + math.sin(a) * lean * k * k, h * k * (1 - .2 * k * lean / h)])
                for e in ((1, -1) if wk else (0,)):
                    P.append(p + np.array([-math.sin(a), math.cos(a), 0]) * w * wk * e)
                    N.append(unit((math.cos(a) * .3, math.sin(a) * .3, 1)))
                    C.append((.5 + .5 * k, k, seed_))
            T += [(o, o + 1, o + 2), (o + 1, o + 3, o + 2), (o + 2, o + 3, o + 4)]
        T = np.array(T)
        t.bits['blade'] = [(np.array(P)[T.ravel()], np.array(N)[T.ravel()], np.zeros((T.size, 2)), np.array(C)[T.ravel()])]
        out.append(t)
    return out


KINDS = {
    'broad1': lambda: broad('broad1', 3), 'broad2': lambda: broad('broad2', 14, 7., 1.18, 6, 2.0), 'broad3': lambda: broad('broad3', 25, 9.4, .82, 5, 3.0),
    'willow1': lambda: willow('willow1', 5), 'willow2': lambda: willow('willow2', 18, 6.8),
    'pine1': lambda: pine('pine1', 7), 'pine2': lambda: pine('pine2', 29, 7.2), 'cypress1': lambda: pine('cypress1', 8, 8.8, False),
    'bush1': lambda: bush('bush1', 31), 'bush2': lambda: bush('bush2', 37, .9, .7),
}


def main(opt):
    clean()
    names = opt['only'].split(',') if 'only' in opt else []  # 这里的树已经不进网页，点名才长
    parts, near, info = {}, [], {}
    for n in names:
        t = KINDS[n]()
        a, b = t.done()
        parts.update(a.parts())
        parts.update(b.parts(n + '~far'))
        near.append((a, b))
        p = np.concatenate([q[0] for v in a.bits.values() for q in v])
        info[n] = {'high': round(float(p[:, 2].max()), 2), 'wide': round(float(np.percentile(np.hypot(p[:, 0], p[:, 1]), 97)), 2)}
        say(n, a.faces(), b.faces(), info[n])
    stones = rocks()
    small = [*stones, *tufts()]
    for t in stones:
        say(t.name, t.faces())
    for t in small:
        parts.update(t.parts())
    if 'only' not in opt:
        # 树改由 scripts/walk/tree_shapes.py 长、tree_leaves.py 拍叶子，写到 public/walk/trees/；这里只留石头和草丛
        write(PROPS / 'trees.bin', {k: v for k, v in parts.items() if k.startswith(('rock', 'taihu', 'heap', 'tuft', 'reed'))}, {'note': '名字是「东西|料子」。这里只有石头、草丛和芦苇；树在 public/walk/trees/'})
    if opt.get('look'):
        stage((.20, .19, .10))
        x = 0
        for a, b in near:
            w = info[a.name]['wide']
            a.show((x + w, 0, 0))
            if 'far' in opt:
                b.show((x + w, 9, 0))
            x += w * 2 + .5
        if 'only' not in opt:
            for i, t in enumerate(stones):
                t.show(((0, 1.4, 3.2, 5.7, 8.2, 11.2, 13.8)[i // 2], 4.2 * (i % 2), 0))
            return shoot('stones', (8.4, -11, 2.6), (8.4, 1, .9), (2000, 860), 34, 16)
        shoot('trees', (x / 2, -x * 1.12, 2.6), (x / 2, 0, 3.6), (1900, 620), 38, 20)


if __name__ == '__main__':
    main(args())
