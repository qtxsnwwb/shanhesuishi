"""长春园第一批：宫门、澹怀堂、长春桥、含经堂一组、玉玲珑馆、思永斋、海岳开襟要新做的房子。写成 public/walk/marks/changchun.bin，由 src/lib/timeline/walk-changchun.ts 摆开。
小殿、书斋、游廊、院墙用四十景那一份（marks_sijing.py）；石头用 public/walk/stone。依据全在 docs/长春园/资料.md。
照图量的（乾隆样式雷《长春园淳化轩》图，套到遗址上）：含经堂七间重檐歇山、淳化轩七间、蕴真斋七间前后抱厦、买卖街四十间铺面、三座琉璃牌楼。玉玲珑馆的正谊明道用样式雷写的丈尺：面宽 27.2、进深 18.2 米。
书里有数的：海岳开襟下层圆坛 78 米、上层 70 米，正楼三层、下层每面五间共 15.5 米，四座牌坊、四座重檐方亭、四段弧廊各九间；长春桥十孔，约 40 米；澹怀堂九间；大宫门五间。
推测的：柱高、出檐、屋顶高低、门窗花样、彩画；淳化轩屋顶两种说法，取卷棚歇山；海岳开襟正楼的顶子做四角攒尖；长春桥的宽和拱的高低；铜麒麟的样子照今天颐和园仁寿殿前那种独角蹲坐的写意做。
坐标同 marks_late_lib：x 东、y 上、z 南，正面朝 +z。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import marks_qing_lib as Q  # noqa: E402
import marks_ymy_lib as Y_  # noqa: E402
from marks_sijing2 import *  # noqa: E402,F401,F403
import marks_sijing as SJ  # noqa: E402
import marks_sijing2 as SJ2  # noqa: E402
from marks_qing_lib import SWAP, GREENS, YELLOWS, MARBLE, pailou, plaque, redress, roof  # noqa: E402
from roof_juan import cone_tiles, juan, ridge  # noqa: E402
from kit import Clay  # noqa: E402
import kit  # noqa: E402
import buildings_lib  # noqa: E402

MINE = Path('D:/Projects/myProject/虹桥试做/长春园')
if MINE.exists():  # 试拍的图、做好的件都存在自己的文件夹，不和四十景的混
    kit.WORK = buildings_lib.WORK = MINE
    Y_.KEEP = MINE / 'clay'
    Y_.KEEP.mkdir(exist_ok=True)
Q.stamp = lambda key, fn: once(('changchun', key), fn)  # 栏杆直接做进模型，不走「另摆」那一套
YL = dict(tile='q-glaze', color=YELLOWS, trim='q-glaze', tcolor=YELLOWS)
# 匾上的字；一行四条，次序不能动
Q.NAMES[:] = ['长春园', '澹怀堂', '含经堂', '淳化轩', '蕴真斋', '海岳开襟', '思永斋', '玉玲珑馆', '正谊明道', '林光澹碧', '绸缎布匹', '香茶', '兑换银钱', '南酒海味']
MARB = Q.MARBLE
CREAM = 0xddd8cc


# ---------- 腰檐、大殿 ----------
def apron(S, w, d, inn, h, over, tile='tile', color=None, trim='ridge', tcolor=None):
    """方的一圈腰檐：檐口挑出柱子 over，里口往里收 inn。瓦和卷棚顶同一套。y=0 在檐檩上。"""
    f = lambda t: h * (t * .72 + t * t * .28)
    rows = [0, 1] if S.far else [0, .35, .7, 1]
    cols = [-1, 0, 1] if S.far else [-1, -.92, -.78, 0, .78, .92, 1]
    p, u, lane, e, raf = Part(), Part(), Part(), Part(), Part()
    for i in range(4):
        a, b = (w, d) if i % 2 == 0 else (d, w)
        X0, X1, Z0, Z1 = a / 2 + over, a / 2 - inn, b / 2 + over, b / 2 - inn
        at = lambda s, t, y=0.: (s * (X0 + (X1 - X0) * t), f(t) + .30 * abs(s) ** (5 * a / 8) * (1 - t) ** 2 + y, Z0 + (Z1 - Z0) * t)
        T, g, k, m, q, r = Y(i * math.pi / 2), Part(), Part(), Part(), Part(), Part()
        for t0, t1 in zip(rows, rows[1:]):
            for c0, c1 in zip(cols, cols[1:]):
                g.quad(at(c0, t0), at(c1, t0), at(c1, t1), at(c0, t1), [(at(s_, t)[0] / 2.4, t * (over + inn) / 2.4) for s_, t in ((c0, t0), (c1, t0), (c1, t1), (c0, t1))])
        for c0, c1 in zip(cols, cols[1:]):
            q.quad(at(c0, 0, -.14), at(c1, 0, -.14), at(c1, 0), at(c0, 0))
            k.quad((c0 * a / 2, .0, b / 2), (c1 * a / 2, .0, b / 2), at(c1, 0, -.13), at(c0, 0, -.13))
        if not S.far:
            spot = lambda x, t: (x, at(min(1, abs(x) / (X0 + (X1 - X0) * t)), t)[1], Z0 + (Z1 - Z0) * t)
            cone_tiles(m, r, X0, X1, spot, rows, over)
        p.add(g, T); u.add(k, T); lane.add(m, T); e.add(q, T); raf.add(r, T)
        ridge(S, trim, [T @ (np.array(at(1, t)) + A(0, .05, 0)) for t in rows], .12, tcolor, plug=(1, 0))
        ridge(S, trim, [T @ np.array((s * X1, f(1) + .06, Z1 + .05)) for s in (-1, 1)], .11, tcolor, plug=(0, 0))
    S.put(tile, p, color=color).put('timber', u, color=GREEN).put('timber', e, color=0x3a4a40)
    if not S.far:
        S.put(tile, lane, color=color).put('timber', raf, color=0x4a6350)


def frieze(S, w, d, h, n):
    """两层檐当中露出的一截：额枋彩画，底下一圈短窗。"""
    X, Z = bays(w, n, 1.12), bays(d, max(2, round(d / (w / n))), 1.)
    for xs, off, t in ((X, d / 2, 0), (Z, w / 2, math.pi / 2), (X, d / 2, math.pi), (Z, w / 2, -math.pi / 2)):
        S.box('q-lacquer', xs[-1] * 2, h, .10, Y(t) @ A(0, 0, off - .06), t, skip='tbk')
        beams(S, xs, off, h, t, .62, small=False, over=.06)
    S.box('q-paint', w, .26, d, (0, h, 0), skip='tb')


def great(S, n, w, d, h, base=.9, porch=1.8, look='红绿步', tiers=1, over=None, words=None, yard=None):
    """走得进去的大殿：前后檐都有廊子，当中一间前后敞着门；里头有柱子、天花，不摆东西。tiers=2 是重檐。"""
    over = over or h * .30
    X = bays(w, n, 1.12)
    m = n // 2
    plinth(S, w + 1.5, d + 2.1, base, wide=X[m + 2] - X[m - 1])
    pole = pole_of(look)
    q = d / 2 - porch
    with S.at(0, base, 0):
        S.box('brick', w, .02, 2 * q, skip='bflrk')
        for s in (1, -1):
            with S.at(0, 0, 0, 0 if s > 0 else math.pi):
                for i, x in enumerate(X):
                    post(S, x, d / 2, h, .20, pole)
                    S.block(x, d / 2, .4, .4, h)
                    if 0 < i < n:
                        post(S, x, q - .12, h, .20, pole)
                        S.block(x, q - .12, .4, .4, h)
                for i in range(n):
                    a, b = X[i], X[i + 1]
                    if not S.far:
                        fringe(S, (a + .2, d / 2), (b - .2, d / 2), h - .42)
                    if i == m:  # 门开着：两扇隔扇贴在两边，顶上一溜横披
                        S.box('q-lacquer', b - a, .5, .14, ((a + b) / 2, h - 1.0, q), skip='lr')
                        S.box('timber', b - a, .5, .08, ((a + b) / 2, h - .5, q), color=WOODS[look[1]][2], skip='tlr')
                        for f in (1, -1):
                            S.box('timber', .07, h - 1.0, 1.1, ((a + b) / 2 + f * ((b - a) / 2 - .16), 0, q - .62), color=WOODS[look[1]][2], skip='b')
                        continue
                    kind = 'door' if abs(i - m) == 1 else 'window'
                    sash(S, a, b, 0, h - .5, q + .02, kind, look)
                    if not S.far:
                        with S.at((a + b) / 2, 0, q - .32, math.pi):
                            sash(S, -(b - a) / 2, (b - a) / 2, 0, h - .5, 0, kind, look)
                    S.box('timber', b - a, .5, .30, ((a + b) / 2, h - .5, q - .15), color=WOODS[look[1]][2], skip='tlr')
                    S.block((a + b) / 2, q - .15, b - a, .4, h)
                beams(S, X, d / 2, h, 0, .66, small=False, over=.10)
        for s in (1, -1):  # 山墙
            S.box('white', .5, h, 2 * q, (s * w / 2, 0, 0), color=WALLW, skip='tb')
            S.box('brick', .58, 1.0, 2 * q + .04, (s * w / 2, 0, 0), color=0xb9bab4, skip='b')
            S.block(s * w / 2, 0, .55, 2 * q, h)
        inner = [] if q < 3.6 else [-q / 3, q / 3] if q < 7.5 else [-q / 2.2, q / 2.2]
        if not S.far:
            for z in inner:
                for i, x in enumerate(X[1:-1]):
                    post(S, x, z, h, .22)
                    S.block(x, z, .44, .44, h)
        S.box('q-lacquer', w, .06, d - .1, (0, h - .06, 0), color=0x4d3a2a if not S.far else None, skip='tlrkf')
        S.box('q-paint', w, .28, d, (0, h, 0), skip='tb')
        if words:
            plaque(S, words, h - 1.0, d / 2 + .16, .95, flat=True)
        if tiers == 1:
            with S.at(0, h + .34, 0):
                juan(S, w, d, 'xie', over, gable='white', gcolor=CREAM, step=.33 if d < 15 else .40)
            return
        inn, rise, band = 1.35, 1.75, 3.35
        with S.at(0, h + .30, 0):
            apron(S, w, d, inn, rise, over)
        S.block(0, 0, w + over * 2 - .6, d + over * 2 - .6, h + rise, h + .1)
        with S.at(0, h + rise + .1, 0):
            frieze(S, w - 2 * inn, d - 2 * inn, band - rise, n)
        with S.at(0, h + band + .44, 0):
            juan(S, w - 2 * inn, d - 2 * inn, 'xie', over * 1.02, gable='white', gcolor=CREAM)


def wing(S, n, w, d, h, base, look, z, words=None, over=None):
    """抱厦：贴在正房前头（后头）的一小座，顶子横着，三面隔扇。z 是柱子正中离正房正中多远。"""
    over = over or h * .30
    X = bays(w, n, 1.12)
    with S.at(0, 0, z):
        plinth(S, w + 1.4, d + 1.5, base - .015, back=False, wide=X[n // 2 + 1] - X[n // 2] + .4)
        with S.at(0, base - .015, 0):
            pole = pole_of(look)
            for x in X:
                post(S, x, d / 2, h, .17, pole)
                S.block(x, d / 2, .34, .34, h)
            for i in range(n):
                a, b = X[i], X[i + 1]
                sash(S, a, b, 0, h - .5, d / 2 - .9, 'door' if abs(i - n // 2) <= (n > 3) else 'window', look)
                S.box('timber', b - a, .5, .08, ((a + b) / 2, h - .5, d / 2 - .9), color=WOODS[look[1]][2], skip='tblrk')
                if not S.far:
                    fringe(S, (a + .17, d / 2), (b - .17, d / 2), h - .42)
            for s in (1, -1):
                S.box('white', .36, h, d - .9, (s * w / 2, 0, -.45), color=WALLW, skip='tb')
                S.box('brick', .44, .9, d - .86, (s * w / 2, 0, -.45), color=0xb9bab4, skip='b')
            S.block(0, -.45, w + .4, d - .9, h)
            beams(S, X, d / 2, h, 0, .62, small=False, over=.10)
            for s in (1, -1):
                beams(S, np.array([-d / 2, d / 2]), w / 2, h, s * math.pi / 2, .62, small=False, over=.10)
            S.box('q-paint', w, .28, d, (0, h, 0), skip='tb')
            if words:
                plaque(S, words, h - .95, d / 2 + .14, .85, flat=True)
            with S.at(0, h + .34, 0):
                juan(S, w, d, 'xie', over, gable='white', gcolor=CREAM)


def baoxia(S, n, w, d, h, front, back=None, look='红绿步', base=.7, words=None):
    """带抱厦的房子：front、back 是（几间，宽，深）。"""
    lodge(S, n, w, d, h, porch=1.4, base=base, look=look, steps_=False)
    for s, one in ((1, front), (-1, back)):
        if one:
            k, a, b = one
            with S.at(0, 0, 0, 0 if s > 0 else math.pi):
                wing(S, k, a, b, h - .25, base, look, d / 2 + b / 2 + .2, words if s > 0 else None)


def named(S, words=None, z=0., y=0., high=.85, **k):
    """四十景那种房子，多挂一块匾。"""
    lodge(S, **k)
    if words:
        plaque(S, words, k.get('base', .48) + k['h'] - (.95 if not y else y), k['d'] / 2 + .14, high, flat=True)


def openhall(S, n=3, w=11.6, d=6., h=3.5, base=.5, look='红绿步', back=True):
    """敞厅：四面没有墙和窗，一圈柱子、坐凳栏杆，前后当中一间能走。"""
    X, Z = bays(w, n, 1.15), bays(d, 2, 1.)
    plinth(S, w + 1.4, d + 1.5, base, back=back, wide=X[n // 2 + 1] - X[n // 2])
    pole = pole_of(look)
    with S.at(0, base, 0):
        for xs, off, t in ((X, d / 2, 0), (Z, w / 2, math.pi / 2), (X, d / 2, math.pi), (Z, w / 2, -math.pi / 2)):
            with S.at(0, 0, 0, t):
                for x in xs[:-1]:
                    post(S, x, off, h, .16, pole)
                    S.block(x, off, .32, .32, h)
                for i, (a, b) in enumerate(zip(xs, xs[1:])):
                    fringe(S, (a + .16, off), (b - .16, off), h - .40)
                    if not (len(xs) - 1 == n and i == n // 2 and (t == 0 or back)):
                        low_rail(S, (a + .16, off), (b - .16, off))
                beams(S, xs, off, h, 0, .58, small=False, over=.09)
        S.box('q-lacquer', w - .1, .05, d - .1, (0, h - .05, 0), skip='tlrkf')
        S.box('q-paint', w, .26, d, (0, h, 0), skip='tb')
        with S.at(0, h + .32, 0):
            juan(S, w, d, 'xie', h * .30, gable='white', gcolor=CREAM)


def twotier(S, r=3.0, h=3.1, base=.5, terrace_=0.):
    """重檐四方亭。r 是柱子一面多宽的一半；terrace_ 大于 0 是立在高石台上，前面一道石阶上去。"""
    w = 2 * r
    y = 0.
    if terrace_:
        T = w + 5.
        S.box('brick', T, terrace_ - .16, T, color=0xa9a89f, skip='bt')
        S.box('lime', T + .24, .16, T + .24, (0, terrace_ - .16, 0), color=BASE, skip='b')
        S.block(0, 0, T, T, terrace_)
        stairs(S, 0, T / 2, 2.6, terrace_, terrace_ * 1.9, cheeks=True, n=round(terrace_ / .17))
        k = T / 2 - .25
        for a, b in (((-k, k), (-1.6, k)), ((1.6, k), (k, k)), ((k, k), (k, -k)), ((k, -k), (-k, -k)), ((-k, -k), (-k, k))):
            rail(S, a, b, terrace_, 'lime', 1.9, 'stone', color=BASE)
        y = terrace_
    with S.at(0, y, 0):
        plinth(S, w + 1.5, w + 1.5, base, back=not terrace_, wide=1.8)
        with S.at(0, base, 0):
            for i in range(4):
                with S.at(0, 0, 0, i * math.pi / 2):
                    for x in (-r, -r * .42, r * .42):
                        post(S, x, r, h, .13)
                        S.block(x, r, .26, .26, h)
                    beams(S, np.array([-r, r]), r, h, 0, .5, small=False, over=.08)
                    if not S.far:
                        fringe(S, (-r * .42 + .12, r), (r * .42 - .12, r), h - .34)
                    for s in (1, -1):
                        low_rail(S, (min(s * r, s * r * .42) + .12, r), (max(s * r, s * r * .42) - .12, r))
            S.box('q-lacquer', w - .1, .05, w - .1, (0, h - .04, 0), skip='tlrkf')
            S.box('q-paint', w, .2, w, (0, h, 0), skip='tb')
            with S.at(0, h + .20, 0):
                apron(S, w, w, .75, 1.05, .95)
            k = w - 1.5
            for i in range(4):
                S.box('q-lacquer', k, .55, .08, Y(i * math.pi / 2) @ A(0, h + 1.15, k / 2 - .05), i * math.pi / 2, skip='tbk')
                beams(S, np.array([-k / 2, k / 2]), k / 2, h + 1.78, i * math.pi / 2, .5, small=False, over=.05)
            with S.at(0, h + 1.82, 0):
                tent(S, 4, k / math.sqrt(2), 1.9, .95)
            S.block(0, 0, w + 1, w + 1, h + 1.9, h + .1)


def flowergate(S):
    """垂花门：一间，前头两根不落地的垂莲柱，绿漆门扇开着。"""
    w, d, h, base = 3.4, 3.0, 3.2, .36
    plinth(S, w + 1.2, d + 1.6, base, wide=2.4)
    with S.at(0, base, 0):
        for s in (1, -1):
            for z in (-.2, -d / 2):
                post(S, s * w / 2, z, h, .15)
                S.block(s * w / 2, z, .3, .3, h)
            S.box('timber', .14, .24, 1.8, (s * w / 2, h - .5, .8), color=GREEN, skip='')
            if not S.far:
                S.put('timber', Part().lathe([(0, -.42), (.09, -.36), (.17, -.2), (.15, -.02), (.10, .02), (.10, .95)], 10), (s * w / 2, h - .95, d / 2 - .1), color=0x2f7a58)
            S.box('timber', .08, 2.5, 1.1, (s * (w / 2 - .2), 0, -.8), color=GREEN, skip='b')
        for z, a in ((d / 2 - .1, 0), (d / 2, math.pi)):
            beams(S, np.array([-w / 2, w / 2]), z, h, a, .6, small=False)
        S.box('timber', w, h - 2.6, .1, (0, 2.6, -.2), color=GREEN, skip='')
        S.box('q-paint', w, .2, d, (0, h, 0), skip='tb')
        with S.at(0, h + .24, 0):
            juan(S, w, d, 'xuan', .8, gable='white', gcolor=CREAM)


def liulifang(S):
    """三个券门的琉璃牌楼：照 marks_beijing_qing2.py 国子监那一座抄来的，不写匾（匾上是什么字没有查到）。那个文件一导入就会重新导出整份零件，所以不能直接引用。"""
    P, clear, wide, deep, H = 2.7, 3.7, 14.4, 1.5, 5.2
    span = 3 * P + 2 * 1.5
    side = (wide - span) / 2
    for x, w in ((-span / 2 - side / 2, side), (-P / 2 - .75, 1.5), (P / 2 + .75, 1.5), (span / 2 + side / 2, side)):
        S.box('q-wall', w, H, deep, (x, 0, 0), skip='tb')
        S.box('q-marble', w + .06, 1., deep + .2, (x, 0, 0), color=MARBLE, skip='b')
        S.block(x, 0, w, deep, H)
        for f in (1, -1):
            for s in (1, -1):
                S.box('q-glaze', .24, H - 1., .12, (x + s * (w / 2 - .14), 1., f * (deep / 2 + .03)), color=GREENS)
    n = 6 if S.far else 14
    for i in range(3):
        cx = -span / 2 + P / 2 + i * (P + 1.5)
        half, spring = P / 2, clear - P / 2
        for f in (1, -1):
            p, arc = Part(), Part()
            for k in range(n):
                a0, a1 = math.pi - math.pi * k / n, math.pi - math.pi * (k + 1) / n
                q0, q1 = (math.cos(a0) * half, spring + math.sin(a0) * half), (math.cos(a1) * half, spring + math.sin(a1) * half)
                p.quad((*q0, deep / 2), (*q1, deep / 2), (q1[0], H, deep / 2), (q0[0], H, deep / 2))
                e = lambda q, r: (q[0] * r, spring + (q[1] - spring) * r, deep / 2 + .05)
                arc.quad(e(q0, 1.), e(q1, 1.), e(q1, 1.2), e(q0, 1.2))
            S.put('q-wall', p, (cx, 0, 0), 0 if f > 0 else math.pi)
            S.put('q-marble', arc, (cx, 0, 0), 0 if f > 0 else math.pi, color=MARBLE)
        v = Part()
        for k in range(n):
            (x0, y0), (x1, y1) = ((math.cos(a) * half, spring + math.sin(a) * half) for a in (math.pi * k / n, math.pi * (k + 1) / n))
            v.quad((x0, y0, -deep / 2), (x0, y0, deep / 2), (x1, y1, deep / 2), (x1, y1, -deep / 2))
        S.put('brick', v, (cx, 0, 0))
        S.block(cx, 0, P, deep, H, clear)
    for f in (1, -1):
        for x in np.linspace(-6., 6., 7 if not S.far else 0):
            S.box('q-glaze', 1.2, .42, .1, (x, H - .75, f * (deep / 2 + .04)), color=YELLOWS if round(x) % 4 else GREENS)
    S.box('q-glaze', wide + .1, .7, deep + .1, (0, H, 0), color=GREENS, skip='b')
    for x, w, y in ((0, 5.2, H + 1.3), (-4.9, 4., H + .7), (4.9, 4., H + .7)):
        S.box('q-glaze', w - .7, y - H - .1, deep, (x, H + .1, 0), color=YELLOWS, skip='tb')
        with S.at(x, y, 0):
            redress(S, lambda T: roof(T, w, deep + 1.5, 1.05, 'xie', over=.7, lite=True, solid=False, **YL), SWAP)


# ---------- 买卖街 ----------
def shops(S, signs=('绸缎布匹', '香茶'), seed=0):
    """买卖街的铺面，四间一段：排门板卸下几块，里头一道柜台、几层货架；檐下挂横匾，只写做什么买卖，不写字号（示意）。"""
    n, w, d, h, base = 4, 13.7, 5.0, 3.0, .19
    X = np.linspace(-w / 2, w / 2, n + 1)
    S.box('lime', w, base, d + 1.5, (0, 0, .1), color=BASE, skip='blr')
    S.block(0, .1, w, d + 1.5, base)
    f = d / 2
    with S.at(0, base, 0):
        for x in X[:-1] if not S.far else X[::2]:
            post(S, x, f, h, .13, 0x4f3c2f)
            S.block(x, f, .3, .3, h)
        z = f - .9
        S.box('brick', w, h, .3, (0, 0, -d / 2 + .15), skip='tblr')
        S.block(0, -.95, w, d - 2.6, h)
        for i in range(n):
            a, b = X[i], X[i + 1]
            mid, L = (a + b) / 2, b - a
            S.box('brick', .24, h, d - .9, (b, 0, -.45), color=0xaeada5, skip='tb')
            S.box('timber', L, h - 2.35, .08, (mid, 2.35, z), color=0x5d4634, skip='tblr')
            shut = [j for j in range(8) if (j * 7 + i * 3 + seed) % 8 > (4 if i % 2 else 5)]
            for j in shut if not S.far else ():  # 还没卸的排门板
                S.box('timber', L / 8 - .02, 2.35, .05, (a + L * (j + .5) / 8, 0, z), color=(0x6b4f38, 0x745740, 0x624833)[j % 3], skip='tb')
            S.box('timber', L * .86, .92, .55, (mid, 0, z - .75), color=0x6a4a30, skip='b')  # 柜台
            S.box('timber', L * .9, .05, .66, (mid, .92, z - .75), color=0x84603f, skip='')
            S.box('white', L, h, .06, (mid, 0, z - 2.1), color=0xc9c0ac, skip='tblrk')
            if not S.far:
                rng = np.random.default_rng(seed * 10 + i)
                for y in (.9, 1.45, 2.0):  # 货架和货
                    S.box('timber', L * .88, .05, .34, (mid, y, z - 1.9), color=0x5d4634, skip='')
                    x = a + .3
                    while x < b - .45:
                        k = .18 + rng.random() * .22
                        S.box('timber', k, .16 + rng.random() * .24, .24, (x + k / 2, y + .05, z - 1.9), color=[(0x8b3a2c, 0x3b5d7a, 0xc7a14d, 0x6d8a5a), (0x7b5a38, 0x4e4a40, 0x9a7b4a, 0x35564a)][i % 2][rng.integers(4)], skip='b')
                        x += k + .05
            S.box('q-lacquer', L - .26, .08, .7, (mid, h - .1, f - .45), color=0x4f3c2f, skip='t')
        beams(S, X, f, h, 0, .5, small=False, over=0)
        for i, words in zip((0, 2), signs) if not S.far else ():
            with S.at((X[i] + X[i + 1]) / 2, 0, 0):
                plaque(S, words, h - .92, f + .02, .62, flat=True)
        with S.at(0, h + .24, 0):
            juan(S, w, d, 'ying', .85, gable='brick', ends=0)


# ---------- 海岳开襟 ----------
R1, R2, H1, H2 = 39., 35., 1.5, 1.35  # 下层、上层圆坛的半径和高


def haiyue_base(S):
    """两层圆坛，四面各一道石阶，一直下到水边的码头。"""
    n = 40 if S.far else 96
    for r, y0, y1 in ((R1, -1.3, H1), (R2, H1, H1 + H2)):
        prof = [(r - .02, y0), (r - .02, y1 - .5), (r + .10, y1 - .42), (r + .10, y1 - .18), (r + .22, y1 - .14), (r + .22, y1)] if not S.far else [(r, y0), (r + .2, y1)]
        S.put('q-marble', Part().lathe(prof, n), color=MARB)
        ring_block(S, r, y1, y0, 10)
    P = lambda a, q: (math.sin(a) * q, 0, math.cos(a) * q)
    for y, edges in ((H1, [R2 - .1, R1 + .22]), (H1 + H2, [0, 5, 10, 15, 20, 25, 30, R2 + .22] if not S.far else [0, R2 + .22])):
        bags = [Part(), Part()]
        for i, (r0, r1) in enumerate(zip(edges, edges[1:])):
            for k in range(n):
                a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
                g = bags[(k + i) % 2]
                g.quad(P(a0, r1), P(a1, r1), P(a1, r0), P(a0, r0)) if r0 else g.face([P(a0, r1), P(a1, r1), (0, 0, 0)], [(0, 0)] * 3)
        for g, c in zip(bags, (0xd6d1c4, 0xc9c4b6)):
            S.put('lime', g, (0, y, 0), color=c)
    for i in range(4):
        with S.at(0, 0, 0, i * math.pi / 2):
            stairs(S, 0, R2 - .1, 7.0, H1 + H2, 2.6, low=H1, n=8, cheeks=True)
            stairs(S, 0, R1 - .1, 8.0, H1 + .5, 3.6, low=-.5, n=11, cheeks=True)
            S.box('lime', 10., .9, 3.4, (0, -.7, R1 + 4.9), color=BASE, skip='b')  # 码头
            S.block(0, R1 + 4.9, 10., 3.4, .2, -.7)


def haiyue_rail(S):
    """四分之一圈的汉白玉栏杆，上下两层；正当中（45 度）朝外，两头是石阶口。"""
    for r, y, gap in ((R1 - .15, H1, 4.4), (R2 - .15, H1 + H2, 3.9)):
        e = math.asin(gap / r)
        m = 12
        A0 = np.linspace(e, math.pi / 2 - e, m + 1)
        for a, b in zip(A0, A0[1:]):
            Q.fence(S, (math.sin(a) * r, math.cos(a) * r), (math.sin(b) * r, math.cos(b) * r), y, 2.2, MARB, ends=True)


def arc_corridor(S, r=28., a0=.135, a1=.60, n=4, both=True, w=2.3, h=2.75, rails=(), tall=.19):
    """顺着圆弧的一段廊子：一间一折。两头朝 +z，顺着圆往两边去。a0 到 a1 是从正中量起的角度。rails 里的那几间不装坐凳，好走人。"""
    for s in ((1, -1) if both else (1,)):
        for i in range(n):
            t0, t1 = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
            t = s * (t0 + t1) / 2
            L = 2 * r * math.sin((t1 - t0) / 2)
            wide = L * (1 + w / 2 / r) + .02
            with S.at(math.sin(t) * r, 0, math.cos(t) * r, t):
                S.box('brick', wide + .12, tall - .12, w + .5, skip='btlr')
                S.box('lime', wide + .16, .12, w + .6, (0, tall - .12, 0), color=BASE, skip='blr')
                S.block(0, 0, wide, w + .6, tall)
                with S.at(0, tall, 0):
                    for k in (1, -1):
                        z = k * w / 2
                        half = (L / 2) * (1 + k * w / 2 / r)
                        for x in (-half * s,):
                            post(S, x, z, h, .10)
                            S.block(x, z, .22, .22, h)
                        if i == n - 1:
                            post(S, half * s, z, h, .10)
                        if (i, k) not in rails:
                            low_rail(S, (-half + .1, z), (half - .1, z))
                        fringe(S, (-half + .1, z), (half - .1, z), h - .24)
                        strip(S, -half, half, w / 2, h, 0 if k > 0 else math.pi)
                    with S.at(0, h + .24, 0):
                        juan(S, wide + .18, w, 'xuan', .62, run=True, step=(wide + .18) / 10)


strip = SJ.strip


def haiyue_tower(S):
    """正楼三层：下层每面五间，中、上层每面三间，一层层收进去，四角攒尖顶（顶子是推测）。每面当中开门，正面朝西那一面由摆放的方向定。"""
    look = '红绿步'
    w1, h1 = 15.5, 4.4
    S.box('lime', w1 + 3., .60, w1 + 3., color=BASE, skip='b')
    S.block(0, 0, w1 + 3., w1 + 3., .60)
    for i in range(4):
        with S.at(0, 0, 0, i * math.pi / 2):
            stairs(S, 0, w1 / 2 + 1.5, 4.2, .60, 1.1, n=4)
    y = .60
    for k, (n, w, h, wall) in enumerate(((5, w1, h1, 1.6), (3, 11.4, 3.3, 1.2), (3, 8.6, 3.0, 1.0))):
        with S.at(0, y, 0):
            storey(S, n, w, w, h, wall, look, up=k > 0)
            if k:
                e = w / 2 + .15
                for i in range(4):
                    with S.at(0, 0, 0, i * math.pi / 2):
                        balcony(S, (-e, e), (e, e), 0)
            S.box('q-lacquer', w - .2, .05, w - .2, (0, h - .05, 0), skip='tlrkf')
            S.box('q-paint', w, .22, w, (0, h, 0), skip='tb')
            if k == 0:
                plaque(S, '海岳开襟', h - 1.1, w / 2 + .16, .95, flat=True)
            nxt = (11.4, 8.6, 0)[k]
            if nxt:
                inn = (w - nxt) / 2 - .5
                with S.at(0, h + .22, 0):
                    apron(S, w, w, inn, 1.5 if k == 0 else 1.05, 1.25)
                rise = 1.55 if k == 0 else 1.10
                S.box('q-lacquer', nxt + 1.1, .22, nxt + 1.1, (0, h + rise, 0), skip='b')
                y += h + rise + .22
            else:
                with S.at(0, h + .24, 0):
                    tent(S, 4, w / math.sqrt(2), 3.7, 1.2)
    S.block(0, 0, 12., 12., 14., 4.)


# ---------- 桥 ----------
def ten_arch(S, L=50., wide=8.6, rise=2.7):
    """长春桥：十孔石桥，中间高两头低，两边石栏。桥面高低和走路用的弧线一样：rise ×（1 −（2x ÷ L）²）。孔的大小、桥宽是推测。"""
    deck = lambda x: rise * (1 - (2 * x / L) ** 2)
    P, r = 4.0, 1.5
    xs = np.linspace(-L / 2, L / 2, (20 if S.far else 50) + 1)
    top = Part()
    for a, b in zip(xs, xs[1:]):
        top.quad((a, deck(a), wide / 2), (b, deck(b), wide / 2), (b, deck(b), -wide / 2), (a, deck(a), -wide / 2))
    S.put('lime', top, color=0xb7b2a5)
    face, belly, ring = Part(), Part(), Part()
    mids = [(i - 4.5) * P for i in range(10)]
    m = 4 if S.far else 12
    crown = lambda c: deck(abs(c) + r) - .42
    def under(x):
        c = min(mids, key=lambda q: abs(q - x))
        if abs(x - c) >= r - 1e-6:
            return -1.3
        k = crown(c)
        return k - r * .9 + r * .9 * math.sqrt(max(0, 1 - ((x - c) / r) ** 2))
    cut = sorted({*[round(x, 4) for x in xs], *[round(c + r * math.sin(math.pi * (k / m - .5)), 4) for c in mids for k in range(m + 1)]})
    for a, b in zip(cut, cut[1:]):
        c = min(mids, key=lambda q: abs(q - (a + b) / 2))
        hole = abs((a + b) / 2 - c) < r
        e = 1e-5
        ya, yb = (under(max(a, c - r + e)), under(min(b, c + r - e))) if hole else (-1.3, -1.3)
        for s in (1, -1):
            q = [(a, ya, s * wide / 2), (b, yb, s * wide / 2), (b, deck(b) - .02, s * wide / 2), (a, deck(a) - .02, s * wide / 2)]
            face.quad(*(q if s > 0 else [q[1], q[0], q[3], q[2]]))
        if hole:
            belly.quad((a, ya, -wide / 2), (b, yb, -wide / 2), (b, yb, wide / 2), (a, ya, wide / 2))
    S.put('lime', face, color=0xb9b4a6).put('lime', belly, color=0x8f8b80)
    for i, c in enumerate(mids):  # 桥墩往下、券脸一圈、分水尖
        for s in (1, -1):
            low = crown(c) - r * .9
            for x in (c - r, c + r):
                S.put('lime', Part().quad(*[(x, y, z) for y, z in ((-1.3, wide / 2), (-1.3, -wide / 2), (low, -wide / 2), (low, wide / 2))][::1 if x < c else -1]), color=0x8f8b80) if s > 0 else None
            pts = [(c + r * math.sin(t), low + r * .9 * math.cos(t)) for t in np.linspace(-math.pi / 2, math.pi / 2, 5 if S.far else 13)]
            for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                ring.beam((x0, y0 + .02, s * wide / 2), (x1, y1 + .02, s * wide / 2), .16, .22, skip='bf')
    for i in range(11):
        x = (i - 5) * P
        w = P - 2 * r
        for s in (1, -1):
            n = Part()
            z0, z1, y1 = s * wide / 2, s * (wide / 2 + .7), max(.30, min(.75, deck(abs(x)) - .9))
            a, b, c = (x - w / 2, z0), (x + w / 2, z0), (x, z1)
            if s > 0:
                tri = (a, b, c)
                n.quad((a[0], -1.3, z0), (c[0], -1.3, z1), (c[0], y1, z1), (a[0], y1, z0)).quad((c[0], -1.3, z1), (b[0], -1.3, z0), (b[0], y1, z0), (c[0], y1, z1)).face([(a[0], y1, z0), (c[0], y1, z1), (b[0], y1, z0)], [(0, 0)] * 3)
            else:
                n.quad((c[0], -1.3, z1), (a[0], -1.3, z0), (a[0], y1, z0), (c[0], y1, z1)).quad((b[0], -1.3, z0), (c[0], -1.3, z1), (c[0], y1, z1), (b[0], y1, z0)).face([(a[0], y1, z0), (b[0], y1, z0), (c[0], y1, z1)], [(0, 0)] * 3)
            S.put('lime', n, color=0xa9a497)
    S.put('lime', ring, color=BASE)
    for i in range(11):  # 桥墩挡船，桥栏挡人
        x = (i - 5) * P
        S.block(x, 0, P - 2 * r, wide, max(.3, deck(abs(x)) - 1.0), -1.3)
    for i in range(20):
        x, half = -L / 2 + L * (i + .5) / 20, L / 40
        for s in (1, -1):
            S.block(x, s * (wide / 2 - .16), 2 * half + .02, .34, max(deck(x - half), deck(x + half), deck(x)) + .92, min(deck(x - half), deck(x + half)) - .1)
    k = 8 if S.far else 24
    for s in (1, -1):
        z = s * (wide / 2 - .16)
        for i in range(k):
            a, b = -L / 2 + L * i / k, -L / 2 + L * (i + 1) / k
            q = Part()
            for up, th, hh in ((.40, .12, .56), (.82, .17, .13)) if not S.far else ((.45, .13, .75),):
                q.beam((a, deck(a) + up, z), (b, deck(b) + up, z), th, hh)
            q.beam((a, deck(a) - .10, s * (wide / 2 + .03)), (b, deck(b) - .10, s * (wide / 2 + .03)), .16, .24)  # 仰天石
            S.put('lime', q, color=BASE)
            for x in (a, b) if i == k - 1 else (a,):
                S.box('lime', .24, 1.12, .24, (x, deck(x) - .05, z), color=BASE, skip='b')
                if not S.far:
                    lotus_head(S, x, deck(x) + 1.07, z)
    # 桥两头的抱鼓石
    for s in (1, -1):
        for e in (1, -1):
            S.box('lime', .9, .62, .22, (e * (L / 2 + .45), 0, s * (wide / 2 - .16)), color=BASE, skip='b')


TURN = [[0, 0], [0, 3], [3, 6.4], [-3, 13.6], [0, 17], [0, 20]]  # 两头直，好接路；当中拐弯


def turnbridge(S):
    """玉玲珑馆门前的九孔转弯板桥，全岛只有这一座桥；转几折、多宽是推测。原点在北头。"""
    SJ.BRIDGES.append(TURN)
    zigzag(S, k=len(SJ.BRIDGES) - 1, w=2.6, y=.55)  # 踏步窄，身子会先碰到第二级：第二级离地别超过 .38
    with S.at(0, 0, 20, math.pi):  # zigzag 只给北头做石墩、踏步，南头补上
        S.box('lime', 3.1, 1.41, .5, (0, -.86, -.22), color=SLATE, skip='b')
        S.block(0, -.22, 3.0, .56, .55, -.8)
        for j, h in enumerate((.37, .19)):
            S.box('lime', 2.7, h + .3, .38, (0, -.30, -.67 - j * .36), color=BASE, skip='b')
            S.block(0, -.67 - j * .36, 2.7, .38, h, -.3)


# ---------- 小件 ----------
def fishpool(S, r=9.):
    """思永斋后的圆鱼池：石砌池沿，一圈石栏，南北各留一个口。"""
    n = 24
    S.put('lime', Part().lathe([(r - .05, -.9), (r - .05, .10), (r + .55, .10), (r + .55, -.1)], 32 if S.far else 64), color=BASE)
    for i in range(n):
        a, b = 2 * math.pi * (i + .5) / n, 2 * math.pi * (i + 1.5) / n
        if i in (n - 1, n // 2 - 1):
            continue
        rail(S, (math.sin(a) * (r + .25), math.cos(a) * (r + .25)), (math.sin(b) * (r + .25), math.cos(b) * (r + .25)), .10, 'lime', 2.6, 'stone', color=BASE, high=.82)


def halfmoon(S, r=13., h=.60):
    """含经堂宫门前的半圆月台，正南和两边有踏步。有说高 1.6 米的，这里压低到和宫门台基一样平。"""
    n = 12 if S.far else 36
    a = [math.pi / 2 - math.pi * i / n for i in range(n + 1)]
    P = [(math.sin(q) * r, math.cos(q) * r * .62) for q in a]
    top, side = Part(), Part()
    for (x0, z0), (x1, z1) in zip(P, P[1:]):
        top.face([(0, h, 0), (x1, h, z1), (x0, h, z0)], [(0, 0)] * 3)
        side.quad((x1, 0, z1), (x0, 0, z0), (x0, h, z0), (x1, h, z1))
    S.put('lime', top, color=0xc4bfb1).put('brick', side, color=0xb0afa7)
    for i in range(8):
        z0, z1 = r * .62 * i / 8, r * .62 * (i + 1) / 8
        S.block(0, (z0 + z1) / 2, 2 * r * math.sqrt(max(.02, 1 - ((i + .8) / 8) ** 2)), z1 - z0, h)
    stairs(S, 0, r * .62 - .1, 5.2, h, 1.3, n=4)


def qilin_clay():
    """蹲坐的麒麟：龙头、鹿角、身上披鳞、火焰一样的鬃毛、蹄子、一条卷尾。脸朝 -y，高约 1.95（不算角）。"""
    c = Clay((-.62, -.95, 0), (.62, .95, 2.45), .0135)
    c.join(c.path([(0, .36, .36), (0, .22, .72), (0, -.04, 1.06)], [.30, .265, .245], fine=4))
    c.join(c.egg((0, -.20, .86), (.235, .18, .30)), .07)
    c.join(c.path([(0, -.08, 1.05), (0, -.16, 1.30), (0, -.22, 1.52)], [.225, .185, .165], fine=4), .05)  # 脖子
    for s in (1, -1):
        c.join(c.egg((s * .28, .26, .36), (.165, .32, .30)), .035)
        c.join(c.path([(s * .34, .10, .16), (s * .36, -.14, .10)], [.095, .070]), .03)
        c.join(c.path([(s * .36, -.14, .10), (s * .36, -.24, .07)], [.075, .085]), .01)  # 后蹄
        c.join(c.path([(s * .20, -.14, .96), (s * .235, -.34, .60), (s * .22, -.44, .22)], [.135, .092, .066], fine=4), .03)
        c.join(c.path([(s * .22, -.44, .24), (s * .22, -.50, .05)], [.066, .100], fine=3), .012)  # 前蹄
        c.cut(c.box((s * .22, -.60, .05), (.010, .06, .07), .002), .002)
        for i in range(3):  # 肩上、胯上的火焰纹
            c.join(c.path([(s * .225, -.12 + i * .05, .98 - i * .16), (s * .30, .02 + i * .05, 1.04 - i * .16), (s * .27, .16 + i * .05, 1.16 - i * .16)], [.050, .042, .010], fine=4), .012)
    # 鳞：背和胸侧一排排半圆的小鼓包
    for row in range(9):
        z = .50 + row * .085
        t = (z - .36) / .70
        mid, wide = .30 - .30 * max(0, min(1, t)) ** 1.2, .285 - .03 * t
        for i in range(11):
            q = (i - 5 + (row % 2) * .5) * .30
            d = np.array((math.sin(q), math.cos(q), 0))
            c.join(c.egg(tuple(np.array((0, mid, z)) + d * wide), (.050, .050, .050)), .006)
    # 头：长吻，鼻子上翘
    c.join(c.egg((0, -.30, 1.66), (.215, .25, .20)), .05)
    c.join(c.path([(0, -.40, 1.66), (0, -.60, 1.62), (0, -.74, 1.63)], [.165, .130, .115], (1.05, 1, .8), fine=4), .03)
    for s in (1, -1):
        c.join(c.egg((s * .070, -.80, 1.68), (.052, .050, .046)), .012)
        c.join(c.path([(s * .10, -.72, 1.60), (s * .15, -.58, 1.585), (s * .19, -.42, 1.57)], [.045, .048, .05], fine=3), .015)
        c.cut(c.egg((s * .12, -.52, 1.755), (.062, .062, .046)), .012)
        c.join(c.ball((s * .118, -.49, 1.750), .052), .004)
        c.join(c.path([(s * .05, -.56, 1.80), (s * .13, -.52, 1.83), (s * .23, -.40, 1.82)], [.030, .038, .020], fine=4), .008)
        c.join(c.path([(s * .20, -.22, 1.74), (s * .33, -.16, 1.76), (s * .42, -.10, 1.70)], [.050, .052, .014], (1, .6, 1), fine=3), .01)  # 耳
        # 角：往后弯，分一个叉
        c.join(c.path([(s * .09, -.30, 1.82), (s * .13, -.20, 2.00), (s * .17, -.02, 2.14), (s * .15, .10, 2.30)], [.044, .038, .032, .014], fine=5), .012)
        c.join(c.path([(s * .15, -.10, 2.07), (s * .22, -.12, 2.19), (s * .23, -.10, 2.28)], [.030, .024, .010], fine=4), .008)
        for i in range(5):  # 鬃毛，一缕缕往后飘
            z = 1.72 - i * .135
            c.join(c.path([(s * (.15 + .012 * i), -.16 + .015 * i, z), (s * (.21 + .012 * i), .04 + .02 * i, z + .03), (s * (.17 + .012 * i), .20 + .02 * i, z + .13)], [.062, .050, .012], fine=4), .012)
        c.join(c.path([(s * .12, -.66, 1.56), (s * .20, -.60, 1.47), (s * .24, -.52, 1.50)], [.024, .020, .008], fine=4), .006)  # 须
    for i in range(6):
        c.join(c.path([(0, -.10 + i * .035, 1.80 - i * .15), (0, .10 + i * .035, 1.82 - i * .15), (0, .22 + i * .035, 1.92 - i * .15)], [.060, .050, .012], fine=4), .012)
    c.cut(c.egg((0, -.70, 1.535), (.130, .22, .036)), .010)  # 嘴
    c.join(c.path([(0, -.42, 1.50), (0, -.60, 1.47), (0, -.72, 1.475)], [.105, .085, .055], (1.1, 1, .6), fine=4), .015)
    for x in (-.05, .05, 0):
        c.join(c.path([(x, -.66, 1.44), (x * 1.3, -.66, 1.33), (x * 1.8, -.60, 1.26)], [.030, .026, .008], fine=3), .005)
    for s in (1, 0, -1):  # 尾巴：三股火焰
        c.join(c.path([(0, .58, .28), (s * .10, .74, .52), (s * .16, .70, .84), (s * .10, .62, 1.06 - abs(s) * .1)], [.075, .080, .060, .014], fine=5), .025)
    return c.mesh('麒麟', smooth=1)


def qilin(S):
    """铜麒麟一只，蹲在石座上。"""
    S.box('lime', 1.35, .22, 1.9, color=BASE, skip='b')
    S.box('lime', 1.10, .62, 1.62, (0, .22, 0), color=0xb9b4a6, skip='tb')
    S.box('lime', 1.35, .20, 1.9, (0, .84, 0), color=BASE, skip='b')
    S.block(0, 0, 1.4, 1.9, 3.)
    p = Y_.clay_part('麒麟', 260 if S.far else 7600, qilin_clay)
    S.put('q-bronze', p, (0, 1.04, .05), color=None)


if __name__ == '__main__':
    M = Marks('changchun', '长春园第一批', 'ming')
    M.more = {'names': Q.NAMES}
    big = lambda w, h=7: ((w * .55, h * 1.05, w * 1.25), (0, h * .42, 0))
    side = lambda w, h=7: ((w * 1.2, h * .6, w * .45), (0, h * .42, 0))
    inn = lambda d, h=2.4: ((3, h, d * .32), (-6, 1.6, -d * .3), 24)
    M.add('大宫门', gatehouse, [big(22, 8)], n=5, w=17.4, d=7.6)
    M.add('大影壁', SJ2.screen, big(34, 6), L=33., h=4.6)
    M.add('小影壁', SJ2.screen, big(9, 4), L=6.4, h=3.0)
    M.add('红栅', SJ2.redrail, ((1.6, 1.8, 5), (0, .5, 0)))
    M.add('牌楼门', pailou, big(11, 6), widths=[2.3, 3.4, 2.3], high=4.0, tile=0x6b706c)
    M.add('铜麒麟', qilin, [((2.2, 2.2, 4.4), (0, 1.8, 0)), ((-4.6, 2.2, 1.0), (0, 1.8, 0))])
    M.add('澹怀堂', named, [big(38, 9), side(38, 9)], words='澹怀堂', n=9, w=34.4, d=12.2, h=4.6, porch=1.8, base=.85)
    M.add('长春桥', ten_arch, [((26, 9, 34), (0, 0, 0)), ((10, 3.2, 16), (3, .8, 0))])
    M.add('琉璃牌楼', liulifang, big(16, 8))
    M.add('含经堂', great, [big(44, 13), side(40, 12), inn(12)], n=7, w=40.4, d=11.4, h=4.7, base=1.0, porch=1.7, tiers=2, words='含经堂')
    M.add('淳化轩', great, [big(40, 13), side(38, 12), inn(20)], n=7, w=32.4, d=19.6, h=4.9, base=.9, porch=2.0, words='淳化轩')
    M.add('蕴真斋', baoxia, [big(34, 9), side(34, 9)], n=7, w=29.6, d=7.4, h=4.0, front=(3, 12.6, 4.0), back=(3, 12.6, 3.2), words='蕴真斋')
    M.add('正谊明道', baoxia, [big(32, 9), side(32, 9)], n=7, w=25.7, d=8.6, h=4.2, front=(5, 17.6, 5.4), look='绿红步', words='正谊明道')
    M.add('林光澹碧', named, big(36, 7), words='林光澹碧', n=9, w=31.6, d=7.8, h=3.7, porch=1.4, base=.5, look='绿红锦')
    M.add('长楼九', longlou, [big(34, 10)], n=9, w=31.4, d=6.6, h1=3.5, h2=3.0, look='绿红步')
    M.add('楼五', longlou, [big(20, 10)], n=5, w=17.6, d=6.4, h1=3.4, h2=2.9, look='红绿步')
    M.add('敞厅三', openhall, [big(14, 7)])
    M.add('垂花门', flowergate, [big(6, 5), side(8, 5)])
    M.add('半圆月台', halfmoon, big(22, 5))
    M.add('铺面甲', shops, [big(14, 6), ((-3, 2.0, 7), (-4, 1.6, 0))], signs=('绸缎布匹', '香茶'), seed=1)
    M.add('铺面乙', shops, [big(14, 6)], signs=('兑换银钱', '南酒海味'), seed=4)
    M.add('重檐亭', twotier, [big(10, 8)], r=2.8)
    M.add('高台亭', twotier, [big(14, 9)], r=2.7, terrace_=1.7)
    M.add('海岳坛', haiyue_base, [((50, 30, 90), (0, 0, 0)), ((10, 5, 62), (0, 1.5, 36))])
    M.add('海岳栏', haiyue_rail, [((42, 8, 42), (24, 2, 24))])
    M.add('海岳楼', haiyue_tower, [big(26, 19), side(26, 18)])
    M.add('海岳坊', pailou, big(12, 7), widths=[2.5, 3.3, 2.5], high=4.4)
    M.add('海岳廊', arc_corridor, [((0, 6, 48), (0, 1, 26))])
    M.add('圆廊', arc_corridor, [((0, 5, 28), (0, 1, 12))], r=13.5, a0=.0, a1=math.pi / 4, n=3, rails=((0, 1), (0, -1)))
    M.add('圆鱼池', fishpool, big(18, 4))
    M.add('转板桥', turnbridge, ((20, 10, 28), (0, 0, 10)))
    if 'join' in args():
        M.only = None
    M.save({})
