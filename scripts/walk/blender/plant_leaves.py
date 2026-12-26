"""园林花木的叶子底片：牡丹的复叶、紫藤垂下的叶、萱草、玉簪。拍法和 tree_leaves.py 一样，只是另一批样子。
blender -b --factory-startup -t 3 -P plant_leaves.py -- out=文件夹 [only=mudan1,…] [size=512] [samples=48]
拍好的由 scripts/walk/plant_sheet.py 和手画的荷叶、荷瓣拼成 public/walk/plants/plants.webp。颜色是线性的反光率，照盛夏的老叶。"""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import tree_leaves as base  # noqa: E402
from kit import args  # noqa: E402
from tree_leaves import TAU, Sprig, along, egg, lance, unit  # noqa: E402

blade = lambda t: math.sin(math.pi * min(1, t ** .72 * .985 + .015)) ** .85  # 牡丹小叶：中间宽，叶尖渐收


def leaflet(s, at, way, face, long, wide, col, lobes):
    """牡丹的一片小叶：顶上那片裂成三瓣，旁边的裂两瓣或不裂。几瓣连成一整片，算出外轮廓再铺开。"""
    way = unit(way); side = unit(np.cross(way, face)); up = np.cross(side, way); r = s.r; col = np.asarray(col) * (1 + r.normal(0, .08)); curl = r.uniform(.10, .35)
    parts = [(0., 0., 1., 1.)] + [(f * r.uniform(.38, .48), .20, r.uniform(.56, .64), .46) for f in lobes]; mid = .38; n, m = 60, 6  # 每瓣：偏多少、从哪长起、多长、多宽

    def inside(x, y):
        for a, y0, l, w in parts:
            u, v = (y - y0) * math.cos(a) + x * math.sin(a), x * math.cos(a) - (y - y0) * math.sin(a)
            if 0 < u < l and abs(v) < blade(u / l) * w * wide / long / 2:
                return True
        return False
    P, C, V = [], [], []
    for j in range(n):
        q = j / n * TAU; d = (math.sin(q), math.cos(q)); far = 0
        for t in np.linspace(.01, .75, 75):
            if inside(d[0] * t, mid + d[1] * t):
                far = t
        V.append((d, far))
    for i in range(m + 1):
        for d, far in V:
            x, y = d[0] * far * i / m, mid + d[1] * far * i / m; vein = 0
            for a, y0, l, w in parts:
                vein = max(vein, math.exp(-((x * math.cos(a) - (y - y0) * math.sin(a)) / .012) ** 2) * (y > y0))
            P.append(np.asarray(at) + (way * y + side * x) * long + up * long * (.10 * abs(x) - curl * .55 * y * y - .10 * abs(math.sin(x * 14)) * max(0, y - .35))); C.append(col * (1 + .30 * vein + .14 * (y - .4) - .10 * (i / m) ** 3))
    s.add(np.array(P), [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m) for j in range(n)], np.array(C))


def mudan(seed):
    """牡丹的一片复叶：叶柄分三枝，每枝三片小叶（二回三出）。"""
    s = Sprig(seed); r = s.r; red = (.16, .085, .045); col = (.066, .102, .056)
    stem = s.line((0, 0, .0), (r.normal(0, .06), 0, 1), .085, (0, 0, 0), 6, .15); s.twig(stem, .0028, .0019, red, 5); top = stem[-1]
    for a, long, size in ((0, .15, 1.0), (-.98, .135, .88), (.98, .135, .88)):
        a += r.normal(0, .07); arm = s.line(top, (math.sin(a), r.uniform(-.25, .1), math.cos(a)), long, (0, 0, -.1), 5, .12); s.twig(arm, .0018, .0011, red, 4); p, w = arm[-1], unit(arm[-1] - arm[-2])
        for b, k, lobes in ((0, 1.0, (-1, 1)), (-1.05, .80, (-1, 1) if r.random() < .45 else (-1,) if r.random() < .7 else ()), (1.05, .80, (-1, 1) if r.random() < .45 else (1,) if r.random() < .7 else ())):
            c = a + b + r.normal(0, .08); way = np.array([math.sin(c), r.uniform(-.30, .12), math.cos(c)]); q = p - w * (0 if b == 0 else .040); L = .162 * size * k * r.uniform(.92, 1.08)
            foot = q + unit(way) * (.022 if b == 0 else .010); s.twig(np.array([q, (q + foot) / 2 + (0, .001, 0), foot + unit(way) * .004]), .0012, .0009, red, 4)
            leaflet(s, foot, way, unit((r.normal(0, .22), -1, r.normal(.12, .22))), L, L * r.uniform(.42, .48), np.array(col) * r.uniform(.86, 1.16) , lobes)
    return s


def teng(seed):
    """紫藤盛夏的叶：一根细条横过来，羽状复叶一片片往下垂。画面上边是藤架。"""
    s = Sprig(seed); r = s.r
    stem = s.line((-.27, .01, .60), (1, 0, -.06), .54, (0, 0, -.1), 8, .3); s.twig(stem, .0036, .0024, (.11, .085, .055))
    for i in range(13):
        p, w = along(stem, (i + .5) / 13); f = 1 if i % 2 else -1; way = np.array([f * r.uniform(.12, .75) - (p[0]) * .9, r.uniform(-.55, .35), -1.0])
        base.plume(s, p, way, unit((r.normal(0, .5), -1, .35 + r.normal(0, .25))), r.uniform(.22, .33), int(r.integers(5, 8)), r.uniform(.052, .066), np.array((.070, .125, .030)) * r.uniform(.85, 1.15))
    for i in range(3):  # 又探出来的嫩条
        p, _ = along(stem, r.uniform(.1, .9)); pts = s.line(p, (r.normal(0, .5), -.1, -1), r.uniform(.28, .5), (0, 0, -.3), 8, .5); s.twig(pts, .0014, .0006, (.12, .13, .05), 4)
        for k in range(3):
            q, w = along(pts, .35 + .3 * k); base.plume(s, q, w + np.array([(-1) ** k * .8, -.2, .1]), unit((r.normal(0, .3), -1, .4)), .12, 4, .034, (.095, .150, .040))
    return s


def petal6(s, at, way, long, wide, col, open_):
    """萱草、玉簪的花：六片，喇叭一样张开。"""
    way = unit(way); a = unit(np.cross(way, (.2, 1, .1))); b = np.cross(way, a)
    for k in range(6):
        t = k / 6 * TAU; out = a * math.cos(t) + b * math.sin(t); s.leaf(at, way + out * open_, way * .6 - out, long, wide, lance, np.asarray(col) * (1.0 if k % 2 else .92), .1, .55, 7, .10)


def xuan(seed):
    """萱草：细长的叶从根上发出来，往两边弯；几根花葶顶着橘黄的花。"""
    s = Sprig(seed); r = s.r
    for i in range(64):
        x = r.normal(0, .10); a = r.normal(0, .42) + x * 2.2; h = r.uniform(.30, .58); s.leaf((x, r.uniform(-.08, .08), -.01), (math.sin(a), r.uniform(-.4, .35), math.cos(a)), unit((r.normal(0, .5), -1, .3)), h, r.uniform(.016, .024), lambda t: (1 - t ** 3) * (.7 + .3 * min(1, t * 4)), np.array((.070, .125, .030)) * r.uniform(.7, 1.25) if r.random() > .07 else (.24, .19, .07), .5, r.uniform(.35, 1.3), 10, .10)
    for i in range(4):
        x = r.uniform(-.14, .14); pts = s.line((x, -.05, 0), (r.normal(0, .22), 0, 1), r.uniform(.44, .56), (r.normal(0, .3), 0, 0), 8, .1); s.twig(pts, .0028, .0016, (.11, .16, .05), 4)
        for k in range(3):
            way = np.array([r.uniform(-1, 1), -.7, r.uniform(.2, .9)]); p = pts[-1] - (0, 0, k * .012)
            petal6(s, p, way, r.uniform(.055, .07), .020, (.72, .23, .018), .55) if k < 2 else s.leaf(p, way, (0, -1, 0), .05, .012, lance, (.55, .26, .03), .1, .1, 4)
    return s


def zan(seed):
    """玉簪：心形大叶贴着地一圈圈铺开，叶脉弯弯的一道道；中间抽一根白花。"""
    s = Sprig(seed); r = s.r; heart = lambda t: (min(1, t / .10) ** .5) * (1 - max(0, (t - .22) / .78) ** 1.7) ** .85
    for i in range(30):
        t = i / 29; f = r.uniform(-1, 1); p = np.array([f * .05, r.uniform(-.06, .06), 0]); a = f * 1.15; stalk = r.uniform(.08, .24) * (1 - .3 * abs(f)); q = p + np.array([math.sin(a), r.uniform(-.4, .2), math.cos(a)]) * stalk; s.twig(np.array([p, (p + q) / 2, q]), .003, .0022, (.12, .18, .06), 4)
        L = r.uniform(.12, .17); s.leaf(q, (math.sin(a * 1.25), -.55, .35), unit((f * .3, -1, .75)), L, L * .74, heart, np.array((.070, .130, .038)) * r.uniform(.72, 1.18), .16, .75, 9, .12)
    pts = s.line((.03, -.04, 0), (.06, 0, 1), .52, (.1, 0, 0), 9, .1); s.twig(pts, .003, .0016, (.14, .19, .07), 4)
    for k in range(9):
        p, w = along(pts, .66 + .34 * k / 9); f = 1 if k % 2 else -1; petal6(s, p, (f, -.5, .0 - .25 * (k < 5)), .055 if k < 7 else .03, .013, (.72, .72, .66), .30 if k < 6 else .05)
    return s


base.CELLS = {'mudan1': (lambda: mudan(3), .46, .46), 'mudan2': (lambda: mudan(11), .46, .46), 'teng1': (lambda: teng(5), .62, .62), 'teng2': (lambda: teng(17), .62, .62), 'xuan': (lambda: xuan(23), .62, .62), 'zan': (lambda: zan(29), .62, .62)}
if __name__ == '__main__':
    base.main(args())
