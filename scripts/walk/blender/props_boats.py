"""船和车。blender -b --factory-startup -P props_boats.py -- [look=1] [set=boats|carts|punt]
船：船头朝 -y（网页 +z），吃水线在 z=0（网页 y=0）。车：车辕朝 -y，轮子单独一个零件，轮心就是零件原点，绕左右方向的轴转。"""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from props_common import *  # noqa: E402,F403

T = 'timber'
OLD, WET, DECK, ROPE, MAT = 0x7a5b3e, 0x4a382a, 0x947350, 0x9f8553, (.80, .72, .56)


class Hull:
    """方头方尾、平底的木船。half(t)、keel(t)、rail(t)：从船头 t=0 到船尾 t=1 的半宽、船底高、船舷高。"""

    def __init__(self, long, wide, deep, side, nose=.62, tail=.70, rise=(.75, .60)):
        self.long, self.wide, self.deep, self.side, self.nose, self.tail, self.rise = long, wide / 2, deep, side, nose, tail, rise

    def y(self, t):
        return (np.asarray(t) - .5) * self.long

    def half(self, t):
        t = np.asarray(t, float)
        full = 1 - (1 - self.nose) * np.clip(1 - t / .34, 0, 1) ** 2.2 - (1 - self.tail) * np.clip((t - .70) / .30, 0, 1) ** 2.
        return self.wide * full

    def rail(self, t):
        t = np.asarray(t, float)
        return self.side + self.rise[0] * np.clip(1 - t / .36, 0, 1) ** 2 + self.rise[1] * np.clip((t - .62) / .38, 0, 1) ** 2

    def keel(self, t):
        t = np.asarray(t, float)
        a, b = np.clip(1 - t / .24, 0, 1), np.clip((t - .80) / .20, 0, 1)
        return -self.deep + (self.deep + self.rail(0) * .55) * a ** 1.7 + (self.deep + self.rail(1) * .35) * b ** 1.6

    def at(self, t, v):
        """船帮上的点：v 从底 0 到舷 1。"""
        low, top = self.keel(t), self.rail(t)
        k = 1 - (1 - .74) * np.clip(1 - v / .30, 0, 1) ** 2
        return self.half(t) * k, self.y(t), low + (top - low) * v

    def build(self, th, rows=6, cols=22, wall=.055):
        ts = np.linspace(0, 1, cols + 1)
        for s in (1, -1):
            for r in range(rows):  # 一道道船板，上一道压着下一道
                v0, v1 = r / rows, (r + 1) / rows
                P, uv = [], []
                for i, t in enumerate(ts):
                    for v, out in ((v0, .018), (v1, 0.)):
                        x, y, z = self.at(t, v)
                        P.append((s * (x + out), y, z))
                        uv.append((v * 1.5 + r * .37, t * self.long + r * 1.7))
                    x, y, z = self.at(t, v0)
                    P.append((s * x, y, z))
                    uv.append((v0 * 1.5 + r * .37, t * self.long))
                F = []
                for i in range(cols):
                    a, b = i * 3, (i + 1) * 3
                    q = [(a, b, b + 1), (a, b + 1, a + 1), (a, a + 2, b + 2), (a, b + 2, b)]
                    F += q if s > 0 else [(x, z, y) for x, y, z in q]
                P = np.array(P)
                k = th.r.uniform(.88, 1.1)
                wet = st(P[:, 2], .10, .30)[:, None]
                col = (hexed(WET) * .75 * (1 - wet) + hexed(OLD) * wet) * k * (1 + .12 * noise(P, 1.3, r))[:, None]
                th.raw(T, P, F, uv, col, 35)
            # 舷内侧
            P = [(s * (self.at(t, 1)[0] - wall), self.y(t), z) for t in ts for z in (self.rail(t), self.rail(t) - .55)]
            F = [q for i in range(cols) for q in (((2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2)) if s < 0 else ((2 * i, 2 * i + 3, 2 * i + 1), (2 * i, 2 * i + 2, 2 * i + 3)))]
            F = [(a, c, b) for a, b, c in F]
            th.raw(T, P, F, [(p[2], p[1]) for p in P], hexed(OLD) * .8, 35)
            # 舷口压条
            for i in range(0, cols, 2):
                a, b = ts[i], ts[min(cols, i + 2)]
                th.beam(T, (s * (self.half(a) - wall / 2 + .01), self.y(a), self.rail(a) + .01), (s * (self.half(b) - wall / 2 + .01), self.y(b), self.rail(b) + .01), .07, wall + .075, 0x6a4c33)
        # 船底
        P = [(s * self.at(t, 0)[0], self.y(t), self.keel(t)) for t in ts for s in (-1, 1)]
        F = [q for i in range(cols) for q in ((2 * i, 2 * i + 2, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 1))]
        F = [(a, c, b) for a, b, c in F]
        th.raw(T, P, F, [(p[0], p[1]) for p in P], hexed(WET) * .6, 35)
        # 方头、方尾
        for t, s in ((0., -1), (1., 1)):
            low, top = float(self.keel(t)), float(self.rail(t))
            n = 4
            for r in range(n):
                z0, z1 = low + (top - low) * r / n, low + (top - low) * (r + 1) / n
                w0, w1 = float(self.at(t, r / n)[0]), float(self.at(t, (r + 1) / n)[0])
                y = float(self.y(t))
                q = [(-w0, y, z0), (w0, y, z0), (w1, y, z1), (-w1, y, z1)]
                th.raw(T, q, [(0, 1, 2), (0, 2, 3)] if s < 0 else [(0, 2, 1), (0, 3, 2)], [(p[2], p[0]) for p in q], th.tint(OLD), 0)
                q = [(a, b - s * wall, c) for a, b, c in q]
                th.raw(T, q, [(0, 2, 1), (0, 3, 2)] if s < 0 else [(0, 1, 2), (0, 2, 3)], [(p[2], p[0]) for p in q], hexed(OLD) * .7, 0)
            th.box(T, (0, float(self.y(t)), top + .02), (float(self.half(t)) * 2 + .22, .13, .10), 0x5e432e, bevel=.02)

    def deck(self, th, t0, t1, drop_, n=None, col=DECK):
        """甲板：一块块横铺的板。"""
        n = n or max(2, int((t1 - t0) * self.long / .42))
        for i in range(n):
            a, b = t0 + (t1 - t0) * i / n, t0 + (t1 - t0) * (i + 1) / n
            z0, z1 = float(self.rail(a)) - drop_, float(self.rail(b)) - drop_
            w0, w1 = float(self.half(a)) - .05, float(self.half(b)) - .05
            y0, y1 = float(self.y(a)) + .006, float(self.y(b)) - .006
            q = [(-w0, y0, z0), (w0, y0, z0), (w1, y1, z1), (-w1, y1, z1)]
            off = th.r.uniform(0, 3)
            th.raw(T, q, [(0, 1, 2), (0, 2, 3)], [(p[1] + off, p[0] + off) for p in q], th.tint(col, .16), 0)


def arch(th, y0, y1, w, z0, rise, nu=10, nv=6, over=.0, col=MAT, ribs=5, rope=True):
    """席篷：弯成拱的篾席，外头压着竹条。"""
    half = w / 2
    f = lambda a: (np.cos(a) * half, z0 + np.sin(a) * rise)
    th.sheet('mat', lambda u, v: (np.cos(math.pi * (1 - u)) * half, y0 + (y1 - y0) * v, z0 + np.sin(math.pi * (1 - u)) ** .85 * rise + .012 * np.sin(v * 21) * np.sin(u * 3.1)), nu, nv, lambda P, u, v: np.outer(1 + .14 * noise(P, 1.7, 2) - .12 * ((v * nv) % 2 < .2), col), (w * 1.35, y1 - y0), .022)
    for i in range(ribs):
        y = y0 + (y1 - y0) * (i + .5 * 0 + 0) / max(1, ribs - 1)
        y = min(max(y, y0 + .03), y1 - .03)
        th.rod(T, [(math.cos(q) * (half + .018), y, z0 + math.sin(q) ** .85 * (rise + .018) if math.sin(q) > 1e-6 else z0) for q in np.linspace(math.pi, 0, nu + 1)], .018, 0x8a7040, 4, False)
    for q in (.75, 1.57, 2.39):
        th.rod(T, [(math.cos(q) * (half + .035), y0, z0 + math.sin(q) ** .85 * (rise + .035)), (math.cos(q) * (half + .035), y1, z0 + math.sin(q) ** .85 * (rise + .035))], .015, 0x8a7040, 4)


def oar(th, at, way, long, blade=.17):
    """橹：长柄，下半截扁。"""
    a, w = np.array(at, float), unit(way)
    b = a + w * long
    th.rod(T, [a, a + w * long * .55], [.030, .042], 0x86663f, 6)
    m = a + w * long * .52
    side = unit(np.cross(w, (0, 0, 1)))
    th.box(T, (m + b) / 2, (blade, .035, float(np.linalg.norm(b - m))), 0x86663f, np.stack([side, np.cross(w, side), w], 1), taper=(1.25, .7))


def skiff():
    """小篷船，长 6.2 米：中间席篷，船尾一支橹。"""
    t = Thing('skiff', 2)
    h = Hull(6.2, 1.65, .24, .40, .50, .62, (.38, .32))
    h.build(t, 4, 16, .04)
    h.deck(t, .02, .97, .17)
    arch(t, -.95, 1.35, 1.46, .42, .98, 10, 5, ribs=4)
    for q in (.13, .20, .83):
        t.box(T, (0, float(h.y(q)), float(h.rail(q)) - .02), (float(h.half(q)) * 2 - .08, .20, .035), 0x7e5d3c)
    oar(t, (.28, 1.9, 1.28), (.12, 1., -.62), 3.1, .15)
    t.rod(T, [(.34, 2.55, .48), (.34, 2.55, .82)], .022, 0x5e432e, 6)
    t.rod(T, [(-.52, -2.2, .47), (-.50, 2.1, .52)], [.022, .028], 0x9a8048, 6)
    t.rod('cloth', [(math.cos(a) * .15 + .1, -2.35 + math.sin(a) * .13, .30 + a * .006) for a in np.linspace(0, 18.8, 34)], .014, ROPE, 4, False)
    return [t], h


def punt():
    """人能上去划的小平船，长 4.4 米、宽 1.3 米：没有篷，船头一块坐板铺着席，船尾留一块站人摇橹的地方。橹另做一件，原点在橹支上。"""
    t = Thing('punt', 8)
    h = Hull(4.4, 1.3, .16, .30, .56, .66, (.24, .20))
    h.build(t, 4, 16, .035)
    h.deck(t, .03, .97, .15)  # 舱板抬高些，免得水面从板缝里透上来
    qs = [float(q) for q in np.linspace(.012, .988, 15)]  # 舱板底下再垫一层暗的，宽到贴着船帮，不留缝
    under = [(s * (float(h.half(q)) - .022), float(h.y(q)), float(h.rail(q)) - .168) for q in qs for s in (-1, 1)]
    t.raw(T, under, [f for i in range(14) for f in ((i * 2, i * 2 + 1, i * 2 + 3), (i * 2, i * 2 + 3, i * 2 + 2))], [(p[1], p[0]) for p in under], 0x3c2a1c, 0)
    for q, w in ((.24, .30), (.47, .26)):  # 两道坐板
        y, z = float(h.y(q)), float(h.rail(q)) - .02
        t.box(T, (0, y, z), (float(h.half(q)) * 2 - .07, w, .035), 0x8a6844, bevel=.008)
        t.box(T, (0, y + w * .38, z - .07), (float(h.half(q)) * 2 - .12, .03, .11), 0x5e432e)
    t.box('cloth', (0, float(h.y(.24)), float(h.rail(.24)) + .008), (.74, .29, .014), 0xa58a55, bevel=.004)
    for q in (.36, .60, .78):  # 船底的肋
        t.box(T, (0, float(h.y(q)), float(h.rail(q)) - .185), (float(h.half(q)) * 2 - .10, .045, .035), 0x5e432e)
    y, z = float(h.y(.965)), float(h.rail(.965))
    t.rod(T, [(.17, y, z - .05), (.17, y, z + .17)], .020, 0x5e432e, 7)  # 橹支：船尾一根短桩，橹架在上头
    t.rod('cloth', [(.17 + math.cos(a) * .028, y + math.sin(a) * .028, z + .10 + a * .0022) for a in np.linspace(0, 18.8, 30)], .008, ROPE, 4, False)
    t.rod(T, [(-.49, -1.55, .30), (-.50, 1.35, .33)], [.017, .024], 0x9a8048, 6)  # 靠边放着一根篙
    t.rod('cloth', [(math.cos(a) * .12 - .02, -1.86 + math.sin(a) * .11, .30 + a * .005) for a in np.linspace(0, 18.8, 34)], .011, ROPE, 4, False)
    o = Thing('punt-oar', 9)
    w = unit((0, 1., -.60))
    o.rod(T, [-w * 1.38, w * 1.15], [.021, .030], 0x86663f, 8)
    a, b = w * 1.0, w * 2.35
    side = np.array([1., 0, 0])
    o.box(T, (a + b) / 2, (.135, .026, float(np.linalg.norm(b - a))), 0x86663f, np.stack([side, np.cross(w, side), w], 1), taper=(1.25, .7))
    o.at0 = (.17, y, z + .15)
    return [t, o], h


def ferry():
    """渡船，长 9 米：敞着的，两边坐板，站得下车马。"""
    t = Thing('ferry', 3)
    h = Hull(9., 2.7, .30, .50, .74, .78, (.45, .40))
    h.build(t, 4, 18, .05)
    h.deck(t, .02, .98, .30)
    for s in (1, -1):
        t.box(T, (s * .98, 0, .50), (.34, 4.6, .045), 0x8a6844, bevel=.01)
        for y in (-2, -.7, .7, 2):
            t.box(T, (s * .98, y, .34), (.26, .06, .28), 0x6a4c33)
    for q in (.10, .90):
        t.box(T, (0, float(h.y(q)), float(h.rail(q)) - .06), (float(h.half(q)) * 2 - .1, .26, .05), 0x7e5d3c, bevel=.01)
        for s in (1, -1):
            t.rod(T, [(s * float(h.half(q)) * .80, float(h.y(q)), float(h.rail(q)) - .15), (s * float(h.half(q)) * .80, float(h.y(q)), float(h.rail(q)) + .22)], .055, 0x5e432e, 8)
    oar(t, (.42, 2.9, 1.52), (.1, 1., -.60), 4.0, .19)
    t.rod(T, [(.5, 3.75, .8), (.5, 3.75, 1.06)], .028, 0x5e432e, 6)
    t.rod(T, [(-1.02, -3.4, .66), (-.98, 3.0, .66)], [.026, .034], 0x9a8048, 6)
    return [t], h


def window(t, x, y, z, w, h, s):
    """舱窗：直棂，窗板往外支着。"""
    t.box('cloth', (x - s * .012, y, z), (.012, w, h), (.030, .022, .016))
    for q in (1, -1):
        t.box(T, (x, y + q * w / 2, z), (.05, .05, h + .08), 0x5e432e)
        t.box(T, (x, y, z + q * h / 2), (.05, w, .05), 0x5e432e)
    for k in range(5):
        t.box(T, (x, y + (k - 2) * w / 5.6, z), (.022, .022, h), 0x7e5d3c)


def barge():
    """漕船：长 17 米、宽 3.7 米。前舱堆货、中后是板壁舱房、舱顶可走人、船尾有平台和大平衡舵。桅杆另做一件，能放倒。"""
    t = Thing('barge', 4)
    h = Hull(17., 3.7, .55, .95, .60, .72, (1.05, .95))
    h.build(t, 6, 20, .07)
    h.deck(t, .015, .28, .26)
    h.deck(t, .80, .985, .20)
    t.box(T, (0, -.1, .70), (3.4, 9.2, .03), hexed(DECK) * .8)
    # 前舱：舱口堆粮袋，盖着半张席
    y0, y1 = float(h.y(.255)), float(h.y(.40))
    for s in (1, -1):
        t.box(T, (s * 1.42, (y0 + y1) / 2, .95), (.08, y1 - y0, .52), OLD, bevel=.01)
    for y in (y0, y1):
        t.box(T, (0, y, .95), (2.9, .08, .52), OLD, bevel=.01)
    for i in range(3):
        for k in range(4):
            x, y = (k - 1.5) * .66, y0 + .36 + i * .76
            t.move((x, y, 1.02 + (.14 if 0 < k < 3 else 0)), rot('z', t.r.uniform(-.12, .12)) @ rot('y', 1.5708))
            t.lathe('cloth', (0, 0, -.33), [(0, 0), (.05, 0), (.15, .05), (.19, .18), (.20, .33), (.19, .48), (.15, .61), (.05, .66), (0, .66)], t.tint(0xa99064, .12), 7, 180, .8)
            t.move()
    # 舱房
    a, b = float(h.y(.42)), float(h.y(.79))
    hw, z0, z1 = 1.50, .66, 2.35
    for s in (1, -1):
        n = 5
        for k in range(n + 1):
            y = a + (b - a) * k / n
            t.box(T, (s * hw, y, (z0 + z1) / 2), (.11, .11, z1 - z0), 0x5e432e, bevel=.012)
        for k in range(n):
            y, w = a + (b - a) * (k + .5) / n, (b - a) / n
            t.box(T, (s * (hw - .02), y, z0 + .38), (.04, w, .76), OLD)
            t.box(T, (s * (hw - .02), y, z1 - .14), (.04, w, .28), OLD)
            if k in (1, 3):
                window(t, s * (hw + .005), y, 1.72, w - .22, .56, s)
                t.box(T, (s * (hw + .20), y, 1.93), (.030, w - .24, .56), 0x86663f, rot('y', s * -.95))  # 支起的窗板
            else:
                t.box(T, (s * (hw - .02), y, 1.72), (.035, w, .64), 0x86663f)
        for z in (z0 + .06, z0 + .78, z1):
            t.box(T, (s * hw, (a + b) / 2, z), (.075, b - a, .085), 0x5e432e)
    for y, s in ((a, -1), (b, 1)):
        for x in (-1.1, 1.1):
            t.box(T, (x, y, (z0 + z1) / 2), (.80, .045, z1 - z0), OLD)
        t.box(T, (0, y + s * -.10, (z0 + z1) / 2), (1.4, .02, z1 - z0), (.030, .022, .016))
        t.box(T, (.42, y - s * .02, (z0 + z1) / 2 - .1), (.52, .03, z1 - z0 - .2), 0x86663f)
        t.box(T, (0, y, z1), (hw * 2 + .1, .09, .10), 0x5e432e)
    # 舱顶：微拱的板顶，外压席子
    f = lambda u: z1 + .06 + .30 * (1 - (2 * u - 1) ** 2)
    t.sheet('mat', lambda u, v: ((u - .5) * 3.62, a - .28 + (b - a + .56) * v, f(u)), 10, 9, lambda P, u, v: np.outer(1 + .16 * noise(P, 1.1, 2), MAT), (3.7, b - a + .5), .05)
    for k in range(7):
        y = a - .25 + (b - a + .50) * k / 6
        t.rod(T, [((u - .5) * 3.64, y, f(u) + .018) for u in np.linspace(0, 1, 8)], .020, 0x8a7040, 4, False)
    for x in (-1.25, 1.25):
        t.box(T, (x, (a + b) / 2, f(x / 3.62 + .5) + .035), (.10, b - a + .5, .03), 0x7e5d3c)
    # 船尾：平台、栏杆、舵
    ty = float(h.y(1.))
    tz = float(h.rail(1.))
    t.box(T, (0, ty + .32, tz + .05), (2.9, .86, .06), DECK, bevel=.01)
    for s in (1, -1):
        for y in (-1.5, -.4, .68):
            t.box(T, (s * 1.40, ty + y, tz + .30 - (.16 if y < -1 else 0)), (.055, .055, .62), 0x5e432e)
        t.beam(T, (s * 1.40, ty - 1.55, tz + .44), (s * 1.40, ty + .72, tz + .60), .055, .05, 0x5e432e)
    t.box(T, (0, ty + .70, tz + .60), (2.86, .05, .055), 0x5e432e)
    t.box(T, (0, ty + .70, tz + .33), (2.86, .035, .04), 0x5e432e)
    r = Thing('barge-rudder', 5)  # 舵：原点在舵杆上，绕上下方向的轴转
    r.rod(T, [(0, 0, -1.25), (0, 0, 1.75)], [.075, .062], 0x5e432e, 8)
    for k in range(5):
        r.box(T, (0, -.55 + .10 + k * .36, -.62), (.065, .35, 1.15 - (.12 if k in (0, 4) else 0)), hexed(WET) * 1.1, bevel=.008)
    for z in (-1.0, -.30):
        r.box(T, (0, .27, z), (.10, 1.78, .08), 0x3d2e22)
    r.beam(T, (0, .1, 1.58), (0, -1.9, 1.80), .07, .06, 0x86663f)
    r.at0 = (0, ty + .38, tz - .20)
    # 船头：绞盘、锚石、缆
    y = float(h.y(.12))
    z = float(h.rail(.12)) - .26
    for s in (1, -1):
        t.box(T, (s * .62, y, z + .34), (.12, .20, .70), 0x5e432e, bevel=.02)
    t.rod(T, [(-.80, y, z + .50), (.80, y, z + .50)], .085, 0x7e5d3c, 10)
    for q in (0, 1.57):
        for s in (1, -1):
            d = np.array([0, math.cos(q), math.sin(q)]) * .42
            t.beam(T, np.array([s * .76, y, z + .50]) - d, np.array([s * .76, y, z + .50]) + d, .04, .04, 0x86663f)
    t.rod('cloth', [(-.28 + k * .0135, y + math.cos(k * 1.257) * .105, z + .50 + math.sin(k * 1.257) * .105) for k in range(42)], .019, ROPE, 3, False)
    y2 = float(h.y(.20))
    t.rod('cloth', [(-.75 + math.cos(a_) * (.30 - a_ * .004), y2 + math.sin(a_) * (.30 - a_ * .004), float(h.rail(.2)) - .22 + a_ * .0068) for a_ in np.arange(0, 25, .8)], .026, ROPE, 3, False)
    for q in (.055, .30, .72, .94):  # 系缆的木桩
        for s in (1, -1):
            t.rod(T, [(s * (float(h.half(q)) - .16), float(h.y(q)), float(h.rail(q)) - .2), (s * (float(h.half(q)) - .16), float(h.y(q)), float(h.rail(q)) + .24)], .06, 0x5e432e, 7)
    # 舱顶搁着的橹和篙
    for k in range(3):
        t.rod(T, [(1.45 - k * .10, a - .6, z1 + .30 - .03 * 0 + k * .01), (1.42 - k * .10, b + .3, z1 + .30)], [.030, .04], 0x9a8048, 5)
    # 桅座：两块夹板
    my = float(h.y(.41)) - .02
    for s in (1, -1):
        t.box(T, (s * .19, my, 1.83), (.12, .30, 2.46), 0x5e432e, bevel=.015)
    t.rod(T, [(-.34, my, 2.92), (.34, my, 2.92)], .035, 0x3d2e22, 6)
    m = Thing('barge-mast', 6)  # 人字桅顶、缆绳；原点在转轴
    m.rod(T, [(0, 0, -2.10), (0, 0, 2.2), (0, 0, 6.8)], [.13, .12, .075], 0x86663f, 10)
    for zz in (1.0, 2.5, 4.0, 5.5):
        m.rod('cloth', [(math.cos(a_) * .128, math.sin(a_) * .128, zz + a_ * .008) for a_ in np.linspace(0, 12.6, 12)], .013, ROPE, 4, False)
    m.box(T, (0, 0, 6.76), (.10, .34, .16), 0x5e432e, bevel=.02)
    m.rod(T, [(-.09, -.12, 6.76), (.09, -.12, 6.76)], .055, 0x3d2e22, 8)
    s_ = Thing('barge-stays', 7)  # 立着时的缆绳，放倒桅杆时不显示。坐标和船身一致
    top = np.array([0, my, 2.92 + 6.65])
    for q, x in ((.05, .5), (.05, -.5), (.95, 1.1), (.95, -1.1), (.62, 1.5), (.62, -1.5)):
        e = np.array([x, float(h.y(q)), float(h.rail(q)) + .1])
        s_.rod('cloth', [top + (e - top) * k_ - (0, 0, math.sin(k_ * math.pi) * .16) for k_ in np.linspace(0, 1, 6)], .014, ROPE, 4, False)
    m.at0 = (0, my, 2.92)
    return [t, r, m, s_], h


def plain(name, h):
    """船的省面版：零碎太多，硬减面会烂，另搭一个只有大块的。"""
    t = Thing(name, 4)
    h.build(t, 2 if name == 'barge' else 1, 8 if name == 'barge' else 6, .07)
    dark = (.030, .022, .016)
    if name == 'skiff':
        h.deck(t, .02, .97, .17, 2)
        arch(t, -.95, 1.35, 1.46, .42, .98, 5, 1, ribs=0)
    elif name == 'punt':
        h.deck(t, .03, .97, .20, 2)
        t.box(T, (0, float(h.y(.24)), float(h.rail(.24))), (.95, .28, .05), 0x8a6844)
    elif name == 'ferry':
        h.deck(t, .02, .98, .30, 3)
        for s in (1, -1):
            t.box(T, (s * .98, 0, .42), (.34, 4.6, .20), 0x8a6844)
    else:
        h.deck(t, .015, .28, .26, 2)
        h.deck(t, .80, .985, .20, 2)
        t.box(T, (0, -.1, .70), (3.4, 9.2, .03), hexed(DECK) * .8)
        y0, y1 = float(h.y(.255)), float(h.y(.40))
        t.box(T, (0, (y0 + y1) / 2, .92), (2.9, y1 - y0, .52), OLD)
        t.box('cloth', (0, (y0 + y1) / 2, 1.08), (2.5, y1 - y0 - .3, .34), hexed(0xa99064) * .85)
        a, b = float(h.y(.42)), float(h.y(.79))
        z1 = 2.35
        t.box(T, (0, (a + b) / 2, (.66 + z1) / 2), (3.0, b - a, z1 - .66), OLD)
        for y in (a - .01, b + .01):
            t.box(T, (0, y, 1.45), (1.3, .02, 1.6), dark)
        for s in (1, -1):
            for k in (1, 3):
                y, w = a + (b - a) * (k + .5) / 5, (b - a) / 5
                t.box(T, (s * 1.51, y, 1.72), (.02, w - .22, .56), dark)
                t.box(T, (s * 1.70, y, 1.93), (.030, w - .24, .56), 0x86663f, rot('y', s * -.95))
            t.beam(T, (s * 1.40, float(h.y(1.)) - 1.55, float(h.rail(1.)) + .44), (s * 1.40, float(h.y(1.)) + .72, float(h.rail(1.)) + .60), .06, .06, 0x5e432e)
            t.box(T, (s * .19, float(h.y(.41)) - .02, 1.83), (.12, .30, 2.46), 0x5e432e)
        t.sheet('mat', lambda u, v: ((u - .5) * 3.62, a - .28 + (b - a + .56) * v, z1 + .06 + .30 * (1 - (2 * u - 1) ** 2)), 6, 1, MAT, (3.7, b - a + .5), .05)
        t.box(T, (0, float(h.y(1.)) + .32, float(h.rail(1.)) + .05), (2.9, .86, .06), DECK)
        for x in (1.40, -1.40):
            t.box(T, (x, float(h.y(1.)) + .68, float(h.rail(1.)) + .30), (.055, .055, .62), 0x5e432e)
        t.box(T, (0, float(h.y(1.)) + .70, float(h.rail(1.)) + .60), (2.86, .05, .055), 0x5e432e)
    return t


# ---------- 车 ----------
def wheel(name, r, spokes, thick=.075, hub=.13, tyre=True):
    """木轮：轮心在原点，轴沿左右方向（网页 x）。"""
    t = Thing(name, 8)
    turn = rot('y', 1.5708)
    n = 10 if Thing.plain else 24
    a = np.arange(n) / n * 6.28318
    ring = [(r, -thick / 2), (r, thick / 2), (r - .085 * r / .6, thick / 2), (r - .085 * r / .6, -thick / 2)]
    P = [(z, math.cos(q) * rr, math.sin(q) * rr) for rr, z in ring for q in a]
    F, uv = [], []
    for k in range(4):
        for i in range(n):
            j = (i + 1) % n
            A_, B_, C_, D_ = k * n + i, k * n + j, ((k + 1) % 4) * n + j, ((k + 1) % 4) * n + i
            F += [(A_, B_, C_), (A_, C_, D_)]
            u = i / n * 6.28 * r
            w = (0, .1)
            uv += [(w[0], u), (w[0], u + .22 * r), (w[1], u + .22 * r), (w[0], u), (w[1], u + .22 * r), (w[1], u)]
    col = np.array([hexed(0x7a5b3c) * (1.12 if (i * spokes // n) % 2 else .88) for _k in range(4) for i in range(n) for _q in range(6)])
    t.raw(T, P, F, uv, col, 30)
    if tyre and not Thing.plain:
        for q in a[::2]:  # 铁钉
            t.box('pot', (0, math.cos(q) * r, math.sin(q) * r), (.022, .022, .022), 0x2b2826, rot('x', q))
    if Thing.plain:
        spokes //= 3
    for i in range(spokes):
        q = i / spokes * 6.28318
        d = np.array([0, math.cos(q), math.sin(q)])
        t.beam(T, d * hub * .8, d * (r - .05 * r / .6), .032, .05, 0x86663f, (1, 0, 0))
    t.rod(T, [(-.15, 0, 0), (-.09, 0, 0), (.09, 0, 0), (.15, 0, 0)], [hub * .62, hub, hub, hub * .62], 0x5e432e, 12)
    t.rod('pot', [(-.19, 0, 0), (.19, 0, 0)], .032, 0x2b2826, 7)
    return t


def wagon():
    """太平车：两轮大车，两边有栏板，前面两根长辕，牲口在前头拉。"""
    t = Thing('wagon', 9)
    r = .78
    L, W, z = 2.7, 1.12, 1.02
    for s in (1, -1):
        t.beam(T, (s * .50, 1.45, z - .06), (s * .46, -3.5, z + .06), .10, .085, 0x6b4c32, bevel=.012)
        for k in range(0, 8, 3 if Thing.plain else 1):
            y = -1.25 + k * .37
            t.box(T, (s * (W / 2 + .02), y, z + .27), (.045, .055, .56), 0x6b4c32)
        for q in (.10, .27, .44):
            t.box(T, (s * (W / 2 - .01), .05, z + q), (.028, L, .13), OLD)
        t.box(T, (s * (W / 2 + .02), .05, z + .56), (.075, L + .1, .055), 0x5e432e, bevel=.008)
    if Thing.plain:
        t.box(T, (0, .05, z + .01), (W, L, .035), DECK)
    for k in range(0 if Thing.plain else 9):
        t.box(T, (0, -1.24 + k * .322, z + .01), (W, .305, .035), DECK, vary=.16)
    for y in (-1.27, 1.37):
        t.box(T, (0, y, z + .20), (W, .035, .36), OLD)
    t.box(T, (0, .12, r + .06), (.16, .20, .20), 0x5e432e)
    t.box(T, (0, .12, r), (1.36, .10, .10), 0x5e432e, bevel=.012)
    for s in (1, -1):
        t.box(T, (s * .48, .12, r + .10), (.10, .34, .16), 0x5e432e)
    t.box(T, (0, -3.42, z + .07), (1.05, .09, .08), 0x5e432e, bevel=.015)
    t.rod('cloth', [(.36, -3.42, z + .07), (.30, -3.42, z + .30), (0, -3.42, z + .40), (-.30, -3.42, z + .30), (-.36, -3.42, z + .07)], .025, 0x5a4028, 6, False, fine=2)
    t.rod(T, [(.48, -2.9, z + .02), (.50, -3.0, .02)], .028, 0x6b4c32, 6)
    g = Thing('wagon-load', 10)  # 货：粮袋，盖席
    if Thing.plain:  # 远看：下面一垛鼓鼓的袋子，上面一张席
        for s in (1, -1):
            for i in range(3):
                g.box('cloth', (s * .27, .05 + (i - 1) * .80, z + .29), (.50, .74, .50), 0xa99064, taper=(.86, .9))
        g.sheet('mat', lambda u, v: ((u - .5) * 1.14, -1.08 + v * 1.8, z + .55 + .22 * np.sin(np.clip(u, 0, 1) * 3.1416)), 3, 1, MAT, (1.25, 1.8), .012)
        w = wheel('wagon-wheel', r, 16)
        w.at0 = [(.66, .12, r), (-.66, .12, r)]
        return [t, g, w]
    for i in range(3):
        for k in range(2):
            for lv in range(2):
                g.move((-.26 + k * .52 + lv * .03, -.75 + i * .80, z + .17 + lv * .24), rot('z', 1.5708 + g.r.uniform(-.1, .1)) @ rot('y', 1.5708))
                g.lathe('cloth', (0, 0, -.38), [(0, 0), (.05, 0), (.13, .05), (.17, .2), (.175, .38), (.17, .56), (.13, .71), (.05, .76), (0, .76)], g.tint(0xa99064, .12), 9, 180, 1.35)
    g.move()
    top = lambda u, v: z + .54 + .22 * np.maximum(0, np.sin(np.clip(u, 0, 1) * 3.1416)) ** .55 - .025 * np.sin(v * 9) ** 2
    g.sheet('mat', lambda u, v: ((u - .5) * 1.10, -1.08 + v * 1.8, top(u, v)), 12, 8, MAT, (1.25, 1.8), .012)
    for v in (.16, .50, .84):  # 压席的绳，贴着席面，两头拴在栏杆上
        y = -1.08 + v * 1.8
        g.rod('cloth', [(-.60, y, z + .52), *[((u - .5) * 1.10, y, float(top(u, v)) + .014) for u in np.linspace(.02, .98, 11)], (.60, y, z + .52)], .012, ROPE, 4, False)
    w = wheel('wagon-wheel', r, 16)
    w.at0 = [(.66, .12, r), (-.66, .12, r)]
    return [t, g, w]


def barrow():
    """独轮车：大轮在当中，货分放两边，后头两根把手，人在后面推。"""
    t = Thing('barrow', 11)
    r = .46
    for s in (1, -1):
        t.beam(T, (s * .17, -1.05, .60), (s * .33, 1.12, .72), .055, .06, 0x6b4c32, bevel=.010)
        t.rod(T, [(s * .33, 1.08, .72), (s * .345, 1.34, .74)], .024, 0x5e432e, 7)
        t.beam(T, (s * .30, .58, .68), (s * .36, .66, .0), .045, .045, 0x6b4c32)
        t.box(T, (s * .13, -.12, .50), (.045, .12, .22), 0x5e432e)
        t.box(T, (s * .44, -.10, .655), (.36, 1.25, .03), DECK)
        t.box(T, (s * .62, -.10, .69), (.035, 1.30, .06), 0x6b4c32)
        for y in (-.62, .42):
            t.box(T, (s * .33, y, .625), (.62, .06, .05), 0x6b4c32)
    # 护轮的拱架
    for s in (1, -1):
        t.rod(T, [(s * .115, -.12 + math.cos(a) * (r + .06), r + math.sin(a) * (r + .06)) for a in np.linspace(.38, 2.76, 10)], .020, 0x6b4c32, 6, False)
    for a in (.8, 1.57, 2.34):
        t.rod(T, [(-.115, -.12 + math.cos(a) * (r + .06), r + math.sin(a) * (r + .06)), (.115, -.12 + math.cos(a) * (r + .06), r + math.sin(a) * (r + .06))], .015, 0x6b4c32, 5)
    t.box(T, (0, .72, .69), (.62, .06, .045), 0x6b4c32)
    t.rod('cloth', [(-.34, 1.20, .76), (-.27, 1.21, .56), (0, 1.22, .44), (.27, 1.21, .56), (.34, 1.20, .76)], .016, 0x7a6038, 4, False, fine=2)
    g = Thing('barrow-load', 12)
    for s in (1, -1):
        for y in (-.42, .22):
            g.move((s * .43, y, .67))
            if Thing.plain:
                g.lathe('cloth', (0, 0, 0), [(.19, 0), (.24, .2), (.09, .42), (0, .5)], 0xa99064, 7, 180)
                g.move()
                continue
            g.lathe('cloth', (0, 0, 0), [(.0, .0), (.15, 0), (.205, .05), (.215, .17), (.195, .30), (.13, .39), (.045, .43), (.036, .45), (.070, .50), (.055, .515), (0, .48)], g.tint(0xa99064, .14), 12, 180, 1.25)
            g.rod('cloth', [(math.cos(a) * .046, math.sin(a) * .046, .44) for a in np.linspace(0, 6.283, 8)], .011, ROPE, 4, False)
            g.move()
    w = wheel('barrow-wheel', r, 12, .06, .09)
    w.at0 = [(0, -.12, r)]
    return [t, g, w]


FAR = ('wagon', 'wagon-load', 'wagon-wheel', 'barrow', 'barrow-load', 'barrow-wheel')  # 省面版另搭一个粗的
web = lambda p: [round(float(v), 3) for v in (p[0], p[2], -p[1])]


def main(opt):
    for key in opt.get('set', 'boats,carts').split(','):
        clean()
        groups = [skiff(), barge(), ferry()] if key == 'boats' else [punt()] if key == 'punt' else [(wagon(), None), (barrow(), None)]
        parts, info = {}, {}
        Thing.plain = True
        rough = {t.name: t for q in (wagon(), barrow()) for t in q} if key == 'carts' else {}
        Thing.plain = False
        for things, h in groups:
            for t in things:
                t.shade(.5 if key == 'carts' else .8, 22, key == 'carts' and 'wheel' not in t.name)
                t.bare(False)
                parts.update(t.parts())
                if t.name == 'barge-mast':
                    m = Thing(t.name, 6)
                    m.rod(T, [(0, 0, -2.10), (0, 0, 6.8)], [.13, .075], 0x86663f, 5)
                    parts.update(m.parts(t.name + '~far'))
                elif h and t is things[0]:
                    Thing.plain = t.name != 'barge'
                    small = plain(t.name, h)
                    Thing.plain = False
                    small.shade(.8, 22, False)
                    say(t.name, '省面版', sum(small.faces().values()))
                    parts.update(small.parts(t.name + '~far'))
                if t.name in FAR:
                    small = rough[t.name].shade(.5, 22, 'wheel' not in t.name).bare('wheel' not in t.name)
                    say(t.name, '省面版', sum(small.faces().values()))
                    parts.update(small.parts(t.name + '~far'))
                p = np.concatenate([b[0] for v in t.bits.values() for b in v])
                lo, hi = p.min(0), p.max(0)
                info[t.name] = {'box': [round(float(q), 3) for q in (lo[0], lo[2], -hi[1], hi[0], hi[2], -lo[1])]}
                at = getattr(t, 'at0', None)
                if at is not None:
                    info[t.name]['at'] = [web(q) for q in at] if isinstance(at, list) else web(at)
                say(t.name, sum(t.faces().values()), info[t.name])
        note = {'punt': '船头朝 +z，吃水线 y=0。punt-oar 是橹，装在 at（船尾的橹支），绕 y 轴左右摆、绕自己转就是摇橹',
                'boats': '船头朝 +z，吃水线 y=0。barge-mast 装在 at，绕 x 轴转 -1.52 弧度就往船尾放倒（rotation.x），放倒时把 barge-stays 藏起来；barge-rudder 装在 at，绕 y 轴小幅转',
                'carts': '车辕朝 +z（独轮车是车头朝 +z，人在 -z 推），原点在地面。wheel 装在 at 列出的位置，绕 x 轴转，走 s 米转 s/半径 弧度；半径就是 at 的高。load 是货，可不放'}[key]
        write(PROPS / f'{key}.bin', parts, {'info': info, 'note': note + '。零件名「东西|料子」，color 是染色乘暗部'})
        if opt.get('look'):
            stage((.075, .085, .055) if key != 'carts' else (.30, .235, .17))
            put = lambda t, base, turn=0.: [t.show(np.array(base) + rot('z', turn) @ np.array(q, float), turn) for q in (t.at0 if isinstance(getattr(t, 'at0', None), list) else [getattr(t, 'at0', (0, 0, 0))])]
            if key == 'punt':
                for t in groups[0][0]:
                    put(t, (0, 0, 0), -.9)
                shoot('punt', (1.2, -6.4, 2.5), (.1, 0, .15), (1300, 760), 40, 20)
            elif key == 'boats':
                for (things, h), at in zip(groups, ((-6.4, -5, 0), (0, 0, 0), (7.2, -2.5, 0))):
                    for t in things:
                        if opt.get('down') and t.name == 'barge-stays':
                            continue
                        if opt.get('down') and t.name == 'barge-mast':
                            m = rot('x', -1.52)
                            for v in t.bits.values():
                                for i, b in enumerate(v):
                                    v[i] = (b[0] @ m.T, b[1] @ m.T, *b[2:])
                        put(t, at, -.9)
                if opt.get('down'):
                    shoot('boats-down', (8., -15., 6.5), (.2, 0, 1.6), (1100, 600), 36, 12)
                else:
                    shoot('boats', (4., -28., 8.6), (.4, 0, 2.9), (1700, 950), 38, 20)
            else:
                for t in groups[0][0][:]:
                    put(t, (-1., 0, 0), -.9)
                for t in groups[1][0]:
                    put(t, (2.9, -.4, 0), -.7)
                shoot('carts', (.2, -10.2, 3.0), (-.1, 0, .72), (1700, 800), 44, 20)


if __name__ == '__main__':
    main(args())
