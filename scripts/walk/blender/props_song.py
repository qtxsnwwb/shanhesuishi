"""汴京街上的东西，样子参考《清明上河图》：彩楼欢门、大伞、灯箱、招牌架、杈子、轿子。
《东京梦华录》卷二只说酒店门首「缚彩楼欢门」，没写形状；这里照画里的木架彩楼做，是示意。
用法：blender -b --factory-startup -P props_song.py -- [look=1]"""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import props_furniture as F  # noqa: E402
from props_common import *  # noqa: E402,F403

T = 'timber'
WOOD, POLE = 0x7a5532, 0x96784a
RED, GREEN, GOLD, BLUE, PINK = 0xa8382c, 0x4f7a52, 0xc79a3c, 0x42688a, 0xc98a86


def blossom(t, c, r, col, q):
    """一团绢花：几圈瓣。"""
    c = np.array(c, float)
    if Thing.plain:  # 远看就是一团颜色：一个五角
        k = np.arange(5) * 1.2566 + .3
        P = np.concatenate([[c + (0, -r * .5, 0)], np.stack([c[0] + np.cos(k) * r * .85, np.full(5, c[1]), c[2] + np.sin(k) * r * .85], 1)])
        t.raw('cloth', P, [(0, 1 + i, 1 + (i + 1) % 5) for i in range(5)], P[:, [0, 2]], hexed(col) * .95, 0)
        return
    for ring, (n, k, up) in enumerate(((7, 1., .15), (5, .62, .5))):
        for i in range(n):
            a = i / n * 2 * math.pi + ring * .4 + q.uniform(-.1, .1)
            way = np.array((math.cos(a), -up - .25, math.sin(a)))
            way /= np.linalg.norm(way)
            side = unit(np.cross(way, (0, 1, 0)))
            tip = c + way * r * k
            P = [c, c + way * r * k * .55 + side * r * .3, tip, c + way * r * k * .55 - side * r * .3]
            tri = [(0, 1, 2), (0, 2, 3)]
            t.raw('cloth', P, tri, [(0, 0), (.1, .1), (0, .2), (-.1, .1)], hexed(col) * (1.05 - ring * .12), 0)
    t.lathe('cloth', c + (0, -r * .2, -r * .12), [(0, 0), (r * .2, r * .05), (r * .2, r * .2), (0, r * .26)], GOLD, 6)


def swag(t, a, b, drop, wide, col, seed):
    """两点之间挂的一幅绸子，中间垂下来。"""
    a, b = np.array(a, float), np.array(b, float)
    long = float(np.linalg.norm(b - a))
    fn = lambda u, v: tuple((a + (b - a) * u[:, None])[:, i] + (0, -.02 - .035 * np.sin(u * 22 + v * 5 + seed), 0)[i] * np.ones_like(u) - (0, 0, 1)[i] * (np.sin(u * math.pi) * drop + v * wide * (.45 + .55 * np.sin(u * math.pi))) for i in range(3))
    ink = lambda P, u, v: hexed(col) * (.86 + .2 * np.sin(u * 22 + v * 5 + seed))[:, None]
    t.sheet('cloth', fn, 10, 1 if Thing.plain else 2, ink, (long, wide), .003)


def ribbon(t, a, long, wide, col, seed):
    a = np.array(a, float)
    fn = lambda u, v: (a[0] + (u - .5) * wide + .03 * np.sin(v * 5 + seed), a[1] - .02 + .04 * np.sin(v * 7 + seed), a[2] - v * long)
    t.sheet('cloth', fn, 1, 8, col, (wide, long), .003)


def lattice(t, x0, x1, z0, z1, y, n):
    """两根横木之间斜着绑的细竿。"""
    s = (x1 - x0) / n
    if Thing.plain:  # 细竿隔一根留一根
        n, s = max(1, n // 2), s * n / max(1, n // 2)
    for i in range(n):
        a = x0 + i * s
        if Thing.plain:
            for p, q in ((a, a + s), (a + s, a)):
                t.raw('cloth', [(p - .02, y, z0), (p + .02, y, z0), (q + .02, y - .03, z1), (q - .02, y - .03, z1)], [(0, 1, 2), (0, 2, 3)], [(0, 0), (.04, 0), (.04, 1), (0, 1)], hexed(POLE) * .8, 0)
            continue
        t.rod(T, [(a, y, z0), (a + s, y - .03, z1)], .019, POLE, 5)
        t.rod(T, [(a + s, y, z0), (a, y - .05, z1)], .019, POLE, 5)


def bower(name, w, gap, tiers, peaks, seed):
    """彩楼欢门：木架一层层扎上去，缠绸子、插绢花。原点在门口地面正中，正面朝 -y。w 总宽，gap 门洞宽。"""
    t, q = Thing(name, seed), np.random.default_rng(seed)
    d, top = .95, tiers[-1]
    xs = [-w / 2, -gap / 2, gap / 2, w / 2]
    for x in xs:
        inner = abs(x) < w / 2 - .01
        for y in (-d / 2, d / 2):
            t.rod(T, [(x, y, 0), (x + q.uniform(-.02, .02), y, top + (.35 if inner else -.2))], [.062, .045], WOOD, 8)
        t.box('stone', (x, 0, .07), (.34, d + .36, .14), 0x9a958a, bevel=.02)
    for k, z in enumerate(tiers):
        out = .12 if k else .05
        for y in (-d / 2 - out, d / 2):
            t.rod(T, [(-w / 2 - .28, y, z), (w / 2 + .28, y, z)], .042, WOOD, 7)
        for x in xs:
            t.rod(T, [(x, -d / 2 - out - .14, z), (x, d / 2 + .12, z)], .032, WOOD, 6)
        if k:
            lattice(t, -w / 2, w / 2, tiers[k - 1], z, -d / 2 - .08, round(w / .62))
    # 两侧的矮栏
    for s in (1, -1):
        x0, x1 = s * gap / 2, s * w / 2
        for z in (.5, .95):
            t.rod(T, [(x0, -d / 2, z), (x1, -d / 2, z)], .032, WOOD, 6)
        lattice(t, min(x0, x1), max(x0, x1), .5, .95, -d / 2, 2)
    # 顶上几个尖
    for i, (px, ph, pw) in enumerate(peaks):
        y = -d / 2 - .06
        for s in (1, -1):
            t.rod(T, [(px + s * pw / 2, y, top), (px, y, top + ph)], .034, WOOD, 6)
            t.rod(T, [(px + s * pw / 2, d / 2, top), (px, 0, top + ph)], .028, WOOD, 6)
        t.rod(T, [(px, y, top - .1), (px, y, top + ph + .42)], .032, WOOD, 6)
        for z in (.38, .66):
            t.rod(T, [(px - pw / 2 * (1 - z), y - .02, top + ph * z), (px + pw / 2 * (1 - z), y - .02, top + ph * z)], .022, POLE, 5)
        blossom(t, (px, y - .1, top + ph + .42), .27, (RED, GOLD, PINK)[i % 3], q)
        for s in (1, -1):
            swag(t, (px + s * pw / 2, y - .05, top + .06), (px, y - .05, top + ph * .92), .10, .2, (GREEN, BLUE, RED)[(i + (s > 0)) % 3], i)
    # 每层横木上垂绸子，节点插花
    cols = [RED, GREEN, GOLD, BLUE]
    for k, z in enumerate(tiers):
        n = round(w / 1.15)
        y = -d / 2 - .20
        for i in range(n):
            a, b = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
            swag(t, (a, y, z), (b, y, z), .15, .24, cols[(i + k) % 4], i + k)
        for i in range(n + 1):
            blossom(t, (-w / 2 + w * i / n, y - .06, z), .17, (PINK, RED, GOLD)[(i + k) % 3], q)
    for x in (*xs[:1], *xs[-1:]):
        for s in (1, -1):
            ribbon(t, (x + s * .1, -d / 2 - .24, tiers[0] - .1), 1.5, .13, cols[(s > 0) * 2], x)
    return t


def umbrella():
    """大伞：路边摊子撑的，伞下一张板桌，桌面高 .757，摆 wares-* 用。"""
    t = Thing('umbrella', 61)
    t.rod(T, [(0, .30, 0), (0, .30, 2.72)], [.034, .024], POLE, 7)
    n, r = 16, 1.45
    prof = lambda v: 2.62 - .62 * v ** 1.35
    ink = lambda P, u, v: hexed(0xa79468) * (1 + .07 * np.cos(u * n * 2 * math.pi) - .10 * v)[:, None]
    t.sheet('cloth', lambda u, v: (np.cos(u * 2 * math.pi) * r * v * (1 - .03 * np.cos(u * n * 2 * math.pi)), .30 + np.sin(u * 2 * math.pi) * r * v * (1 - .03 * np.cos(u * n * 2 * math.pi)), prof(v) - .045 * v * np.abs(np.sin(u * n * math.pi))), n * 3, 5, lambda P, u, v: ink(P, u, v), (9, 1.6), .008)
    for i in range(n):
        a = i / n * 2 * math.pi
        t.rod(T, [(0, .30, 2.56), (math.cos(a) * r * .98, .30 + math.sin(a) * r * .98, prof(.98) - .03)], .009, POLE, 4)
        if i % 2 == 0:
            t.rod(T, [(0, .30, 1.98), (math.cos(a) * r * .55, .30 + math.sin(a) * r * .55, prof(.55) - .03)], .008, POLE, 4)
    t.lathe(T, (0, .30, 2.58), [(.05, 0), (.06, .05), (.02, .12), (0, .14)], WOOD, 8)
    t.box(T, (0, -.10, .74), (2.0, .66, .035), 0x9a7a4a, bevel=.005)
    for a in (1, -1):
        for b in (1, -1):
            t.beam(T, (a * .78, -.10 + b * .28, 0), (a * .78, -.10 + b * .13, .72), .045, .04, WOOD)
        t.beam(T, (a * .78, -.40, .70), (a * .78, .20, .70), .05, .045, WOOD)
    t.box('stone', (0, .30, .08), (.42, .42, .16), 0x9a958a, bevel=.03)
    return t


def lightbox():
    """立在店门口的灯箱：木架糊纸，里面点灯。四面宽 .46，字面高 .30 到 1.42。"""
    t = Thing('lightbox', 62)
    w = .25
    for a in (1, -1):
        for b in (1, -1):
            t.box(T, (a * w, b * w, .80), (.045, .045, 1.44), WOOD, bevel=.006)
        t.box(T, (a * w, 0, .06), (.09, .78, .09), WOOD, bevel=.012)
    for z in (.27, 1.45):
        for s in (1, -1):
            t.box(T, (0, s * w, z), (.5, .04, .05), WOOD, bevel=.005)
            t.box(T, (s * w, 0, z), (.04, .5, .05), WOOD, bevel=.005)
    t.box('cloth', (0, 0, .86), (.45, .45, 1.14), 0xe6dabd, vary=0)
    t.lathe(T, (0, 0, 1.50), [(.33, 0), (.30, .05), (.10, .15), (0, .17)], WOOD, 4, 10)
    return t


def signpost():
    """招牌架：一根柱子伸出横杆，下面吊一块竖牌。牌心在 (.62, 0)，宽 .46，高 1.42 到 2.96。"""
    t = Thing('signpost', 63)
    t.box(T, (0, 0, 1.75), (.11, .11, 3.5), WOOD, bevel=.012)
    t.box('stone', (0, 0, .09), (.36, .36, .18), 0x9a958a, bevel=.03)
    t.beam(T, (-.16, 0, 3.22), (1.0, 0, 3.22), .075, .06, WOOD, bevel=.008)
    t.beam(T, (.03, 0, 2.86), (.36, 0, 3.19), .045, .045, WOOD)
    for x in (.46, .78):
        t.rod(T, [(x, 0, 3.2), (x, 0, 2.95)], .009, 0x3a352e, 5)
    t.box(T, (.62, 0, 2.19), (.54, .045, 1.62), 0x4a3424, bevel=.008)
    for s in (1, -1):
        t.box('cloth', (.62, s * .026, 2.19), (.46, .006 if not Thing.plain else .013, 1.54), 0xe2d3b0, vary=0)
    return t


def barrier():
    """杈子：拦车马的木架，一根横木上交叉插着木棍。"""
    t = Thing('barrier', 64)
    t.rod(T, [(-1.0, 0, .62), (1.0, 0, .62)], .055, WOOD, 8)
    for i in range(6):
        x = -.85 + i * .34
        for s in (1, -1):
            t.rod(T, [(x, s * .42, 0), (x + .03, -s * .28, 1.06)], [.028, .02], WOOD, 6)
    return t


def sedan():
    """轿子：两根长竿抬一间小木屋，前面挂帘。人坐里面，前后各一人抬。"""
    t = Thing('sedan', 65)
    w, d, h = .92, .98, 1.32
    for a in (1, -1):
        for b in (1, -1):
            t.box(T, (a * w / 2, b * d / 2, .12 + h / 2), (.055, .055, h), 0x4a3020, bevel=.006)
        t.rod(T, [(a * (w / 2 + .06), -1.9, .72), (a * (w / 2 + .06), 0, .70), (a * (w / 2 + .06), 1.9, .72)], .034, WOOD, 7)
        t.box('mat', (a * w / 2, 0, .82), (.018, d - .06, .98), 0xa98d58, vary=0)
        t.box(T, (a * w / 2, 0, .34), (.03, d, .06), 0x4a3020)
        t.box(T, (a * w / 2, 0, 1.40), (.04, d + .06, .07), 0x4a3020)
    t.box('mat', (0, d / 2, .82), (w - .06, .018, .98), 0xa98d58, vary=0)
    for b in (1, -1):
        t.box(T, (0, b * d / 2, 1.40), (w + .06, .04, .07), 0x4a3020)
        t.box(T, (0, b * d / 2, .30), (w, .04, .08), 0x4a3020)
    t.box(T, (0, 0, .30), (w, d, .03), 0x6a4a30)
    t.sheet('cloth', lambda u, v: ((u - .5) * (w - .05), -d / 2 - .01 + .022 * np.sin(u * 30), 1.38 - v * 1.02), 24, 2, 0x5a6f6a, (w, 1), .003)
    roof = lambda s: (lambda u, v: ((u - .5) * 2 * (.05 + (w / 2 + .12) * v), s * (.05 + (d / 2 + .13) * v), 1.80 - .36 * v ** .7 + .05 * np.abs(u - .5) * 2 * v))
    side = lambda s: (lambda u, v: (s * (.05 + (w / 2 + .12) * v), (u - .5) * 2 * (.05 + (d / 2 + .13) * v), 1.80 - .36 * v ** .7 + .05 * np.abs(u - .5) * 2 * v))
    for s in (1, -1):
        t.sheet('mat', roof(s), 8, 4, 0x7a6038, (1, .7), .012)
        t.sheet('mat', side(s), 8, 4, 0x7a6038, (1, .7), .012)
    t.lathe(T, (0, 0, 1.78), [(.07, 0), (.05, .05), (.06, .09), (0, .15)], 0x4a3020, 8)
    return t


F.SETS['song'] = lambda: [bower('bower', 6.4, 2.5, (2.75, 3.55, 4.35), ((0, 1.25, 2.6), (-2.25, .8, 1.7), (2.25, .8, 1.7)), 66), bower('bower-low', 4.4, 2.1, (2.6, 3.25), ((0, 1.0, 2.2), (-1.6, .6, 1.1), (1.6, .6, 1.1)), 67), umbrella(), lightbox(), signpost(), barrier(), sedan()]
F.FAR.update({'bower': 'cloth', 'bower-low': 'cloth', 'umbrella': 'cloth', 'lightbox': 'cloth', 'signpost': 'cloth', 'barrier': T, 'sedan': 'cloth'})  # 省面版只留哪种料子
F.LAY['song'] = 4

if __name__ == '__main__':
    F.main({'set': 'song', **args()})
