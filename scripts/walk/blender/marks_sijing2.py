"""圆明园四十景第二批：大宫门到西南角六景要新做的房子。写成 public/walk/marks/sijing-b.bin。小殿、书斋、游廊、院墙用第一批的（marks_sijing.py）。
间数照《钦定日下旧闻考》卷八十到八十二；样子照 1744 年《圆明园四十景图》里这六幅；宽、深、高书里没写，是推测。
正大光明殿 七间，灰瓦歇山卷棚，红柱红棂，低台基。
大宫门、出入贤良门 各五间。画上大宫门只露一角，样子照出入贤良门做，是推测。
月牙河的红栏杆 照画。
万方安和 立在水里，平面是「卍」字；今天水里还看得出基址，东西约六十米、南北约五十米（开放街道地图上量，约数）。分成当中的十字和四条拐出去的长屋，各间多宽是推测。
十字亭 在万方安和水池南岸，两层，尖顶上一只金凤，照画；书里没写。
山高水长楼 九间、朝西、两层，楼前一块石板月台，照画。
鸣玉溪桥 长春仙馆北面的石拱桥，桥上有亭，照画。
坐标同 marks_late_lib：x 东、y 上、z 南，正面朝 +z。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_sijing import *  # noqa: E402,F401,F403

RED = 0x9a3324


def gatehouse(S, n=5, w=19., d=8.4, h=4.3, base=.60, look='红红步'):
    """宫门：前后檐各一排柱子，当中一排安门；中间三间是红漆板门，正中一间开着，两头两间是隔扇和墙。"""
    X = bays(w, n, 1.2)
    plinth(S, w + 1.5, d + 1.7, base, wide=X[n // 2 + 2] - X[n // 2 - 1])
    m = n // 2
    with S.at(0, base, 0):
        for x in X:
            for z in (d / 2, -d / 2):
                post(S, x, z, h, .19)
                S.block(x, z, .4, .4, h)
        for i in range(n):
            a, b = X[i], X[i + 1]
            mid = (a + b) / 2
            if abs(i - m) <= 1:  # 门：抱框、门头板、两扇红门
                wide, tall = min(b - a - .5, 2.7), 3.0
                S.box('q-lacquer', b - a, h - tall - .1, .12, (mid, tall + .1, 0), skip='lr')
                for s in (1, -1):
                    S.box('q-lacquer', (b - a - wide) / 2, tall + .1, .16, (mid + s * (wide / 2 + (b - a - wide) / 4), 0, 0), skip='tb')
                    if i == m:  # 正中开着：门扇转进去贴在两边
                        S.box('timber', .08, tall, wide / 2, (mid + s * (wide / 2 - .05), .08, -wide / 4), color=RED, skip='b')
                    else:
                        S.box('timber', wide / 2 - .01, tall, .08, (mid + s * wide / 4, .08, 0), color=RED, skip='b')
                    if not S.far:
                        for r in range(5):  # 门钉：五路，每路四颗（示意）
                            for c in range(4):
                                u, y = (c + .5) / 4 * wide / 2, .45 + r * .58
                                if i == m:
                                    S.put('gold', once(('gate', 'nail'), lambda: Part().lathe([(.05, 0), (.035, .035), (0, .05)], 6)), (mid + s * (wide / 2 - .10), y, -u), spin('z', s * math.pi / 2))
                                else:
                                    S.put('gold', once(('gate', 'nail'), lambda: Part().lathe([(.05, 0), (.035, .035), (0, .05)], 6)), (mid + s * u, y, .04), spin('x', math.pi / 2))
                    if i == m:
                        S.block(mid + s * (wide / 2 - .04), -wide / 4, .12, wide / 2, h)
                S.box('lime', wide, .08, .26, (mid, 0, 0), color=SLATE, skip='b')
                if i != m:
                    S.block(mid, 0, b - a, .3, h)
            else:  # 两头：前后檐安窗，里头是值房
                sash(S, a, b, 0, h - .5, d / 2 - .03, 'window', look)
                sash(S, -b, -a, 0, h - .5, d / 2 - .03, 'window', look, math.pi)
                S.block(mid, 0, b - a, d, h)
        for x in (X[m - 1], X[m + 2]):
            S.box('white', .24, h, d - .3, (x, 0, 0), color=WALLW, skip='tb')
        for s in (1, -1):
            S.box('white', .40, h, d - .2, (s * w / 2, 0, 0), color=WALLW, skip='tb')
            S.box('brick', .48, .9, d - .1, (s * w / 2, 0, 0), color=0xb9bab4, skip='b')
        beams(S, X, d / 2, h, 0, .66, small=False, over=.10)
        beams(S, X, d / 2, h, math.pi, .66, small=False, over=.10)
        S.box('q-lacquer', w - .2, .06, d - .1, (0, h - .1, 0), skip='tlrkf')
        S.box('q-paint', w, .28, d, (0, h, 0), skip='tb')
        with S.at(0, h + .34, 0):
            juan(S, w, d, 'xie', h * .30, gable='white', gcolor=0xddd8cc)


def screen(S, L=17., h=4.2):
    """大宫门外的影壁：石座、灰砖边框、白粉心，灰瓦顶。画上没画到，是推测。"""
    S.box('lime', L + .8, .55, 1.7, color=BASE, skip='b')
    S.box('lime', L + 1.0, .14, 1.9, (0, .55, 0), color=SLATE, skip='')
    with S.at(0, .69, 0):
        S.box('brick', L, h, .95, color=0xb9bab4, skip='tb')
        for s in (1, -1):
            S.box('white', L - 2.0, h - 1.3, .06, (0, .65, s * .49), 0 if s > 0 else math.pi, WALLW, skip='k')
            if not S.far:
                for y in (.55, h - .65):
                    S.box('brick', L - 1.8, .10, .10, (0, y, s * .50), color=0x9d9e98, skip='')
                for x in (1, -1):
                    S.box('brick', .10, h - 1.1, .10, (x * (L / 2 - .95), .55, s * .50), color=0x9d9e98, skip='tb')
        for y, k in ((0, .14), (.10, .30), (.20, .46)):
            S.box('brick', L + k, .10, .95 + k, (0, h + y, 0), color=0xb4b5af, skip='')
        with S.at(0, h + .52, 0):
            juan(S, L, 1.2, 'ying', .42, rafters=False, soffit=0x8d8e88)
    S.block(0, 0, L + 1, 1.9, h + 1.2)


def redrail(S, L=4.):
    """月牙河岸上的红木栏杆，一段四米；末端的柱子由下一段接。"""
    for i in range(1 if S.far else 2):
        x = -L / 2 + i * L / 2
        S.box('timber', .15, 1.05, .15, (x, 0, 0), color=RED, skip='b')
        if not S.far:
            S.box('timber', .20, .07, .20, (x, 1.05, 0), color=RED, skip='b')
    for y, t in ((.88, .09), (.52, .06), (.14, .07)):
        S.box('timber', L, t, .07, (0, y, 0), color=RED, skip='lr')
    if not S.far:
        for i in range(10):
            S.box('timber', .04, .38, .04, (-L / 2 + L * (i + .5) / 10, .20, 0), color=RED, skip='tb')
    S.block(0, 0, L, .2, 1.1)


def longlou(S, n=9, w=32., d=8.4, h1=3.5, h2=3.1, look='红红步', base=.6, terrace=0.):
    """一长条的两层楼：前檐上下都有廊子，后檐安窗，山墙实砌。terrace 是楼前石板月台伸出多远。"""
    X = bays(w, n, 1.1)
    plinth(S, w + 1.6, d + 1.9, base, wide=X[n // 2 + 1] - X[n // 2] + .3, steps_=not terrace)
    if terrace:
        z = (d + 1.9) / 2 + terrace / 2
        S.box('lime', w * .62, base - .16, terrace, (0, 0, z), color=BASE, skip='bk')
        S.block(0, z, w * .62, terrace, base - .16)
        stairs(S, 0, z + terrace / 2, 5.0, base - .16, .9, n=3)
    porch, front, back = 1.4, d / 2, -d / 2
    with S.at(0, base, 0):
        y = 0
        for up, h in ((False, h1), (True, h2)):
            with S.at(0, y, 0):
                for x in X:
                    post(S, x, front, h, .16, pole_of(look), foot=not up)
                    if not up:
                        S.block(x, front, .35, .35, h)
                for x in X[1:-1]:
                    post(S, x, back, h, .16, pole_of(look), foot=not up)
                for i in range(n):
                    a, b = X[i], X[i + 1]
                    sash(S, a, b, 0, h - .42, front - porch, 'door' if i == n // 2 or (n > 5 and abs(i - n // 2) == 2) else 'window', look, board=up)
                    S.box('timber', b - a, .42, .08, ((a + b) / 2, h - .42, front - porch), color=WOODS[look[1]][2], skip='tblrk')
                    sash(S, -b, -a, 0, h - .42, d / 2 - .03, 'window', look, math.pi, board=up)
                    if not S.far:
                        fringe(S, (a + .18, front), (b - .18, front), h - .34)
                beams(S, X, front, h, 0, .58, small=False, over=.09)
                beams(S, X, d / 2, h, math.pi, .58, small=False, over=.09)
                for s in (1, -1):
                    S.box('white', .40, h + (.22 if not up else 0), d - porch, (s * w / 2, 0, -porch / 2), color=WALLW, skip='tb')
                    if not up:
                        S.box('brick', .48, .9, d - porch + .04, (s * w / 2, 0, -porch / 2), color=0xb9bab4, skip='b')
                S.block(0, -porch / 2, w + .4, d - porch, h)
                if not up:
                    S.box('q-lacquer', w + .2, .22, d + .3, (0, h, 0), skip='')
                    balcony(S, (-w / 2, front), (w / 2, front), h + .22)
                    for s in (1, -1):
                        balcony(S, (s * w / 2, front), (s * w / 2, front - porch), h + .22)
                    S.block(0, 0, w + .3, d + .4, h + .22, h)
            y += h + .22 * (not up)
        with S.at(0, y, 0):
            S.box('q-lacquer', w - .2, .06, d - .2, (0, -.08, 0), skip='tlrkf')
            S.box('q-paint', w, .28, d, skip='tb')
            with S.at(0, .34, 0):
                juan(S, w, d, 'xie', 1.05, gable='white', gcolor=0xddd8cc, step=.36, rafters=w < 26)


def bridge_pavilion(S, L=17., wide=4.6, rise=2.6):
    """鸣玉溪桥：一孔石拱桥，桥面当中一座三间的方亭，两边石栏板。桥面高低和走路用的弧线一样：rise ×（1 −（2x ÷ L）²）。"""
    deck = lambda x: rise * (1 - (2 * x / L) ** 2)
    n = 10 if S.far else 28
    xs = np.linspace(-L / 2, L / 2, n + 1)
    r, face, top, belly = 2.7, Part(), Part(), Part()
    arch_ = lambda x: math.sqrt(max(0, r * r - x * x)) * .78 - .5 if abs(x) < r else -1.2
    for a, b in zip(xs, xs[1:]):
        top.quad((a, deck(a), wide / 2), (b, deck(b), wide / 2), (b, deck(b), -wide / 2), (a, deck(a), -wide / 2))
    m = 8 if S.far else 20
    cut = sorted({*[round(x, 4) for x in xs], *[round(r * math.sin(math.pi * (k / m - .5)), 4) for k in range(m + 1)]})
    for a, b in zip(cut, cut[1:]):
        for s in (1, -1):
            q = [(a, arch_(a), s * wide / 2), (b, arch_(b), s * wide / 2), (b, deck(b) - .02, s * wide / 2), (a, deck(a) - .02, s * wide / 2)]
            face.quad(*(q if s > 0 else [q[1], q[0], q[3], q[2]]))
        if abs(a + b) / 2 < r:
            belly.quad((a, arch_(a), -wide / 2), (b, arch_(b), -wide / 2), (b, arch_(b), wide / 2), (a, arch_(a), wide / 2))
    S.put('lime', top, color=BASE).put('lime', face, color=0xb9b4a6).put('lime', belly, color=0x9a968a)
    for s in (1, -1):  # 券脸石一圈，桥栏
        ring = Part()
        pts = [(r * math.sin(t), r * math.cos(t) * .78 - .5) for t in np.linspace(-math.pi / 2, math.pi / 2, 7 if S.far else 17)]
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            ring.beam((x0 * 1.06, y0 * 1.06, s * wide / 2), (x1 * 1.06, y1 * 1.06, s * wide / 2), .12, .30, skip='bf')
        S.put('lime', ring, color=BASE)
        k = 4 if S.far else 10
        for i in range(k):
            a, b = -L / 2 + L * i / k, -L / 2 + L * (i + 1) / k
            z = s * (wide / 2 - .12)
            S.put('lime', Part().beam((a, deck(a) + .36, z), (b, deck(b) + .36, z), .12, .62), color=BASE)
            for x in (a, b) if i == k - 1 else (a,):
                S.box('lime', .22, 1.05, .22, (x, deck(x) - .05, z), color=BASE, skip='b')
                if not S.far:
                    S.put('lime', once(('ming', 'knob'), lambda: Part().lathe([(.08, 0), (.12, .06), (.11, .16), (0, .24)], 8)), (x, deck(x) + 1.0, z), color=BASE)
    w, d, h, y = 5.4, 3.3, 2.9, deck(2.7) - .02
    with S.at(0, y, 0):
        X = bays(w, 3, 1.3)
        for t in (0, math.pi):
            with S.at(0, 0, 0, t):
                for x in X:
                    post(S, x, d / 2, h, .13, foot=False)
                    S.block(x, d / 2, .26, .26, y + h, y)
                beams(S, X, d / 2, h, 0, .5, small=False, over=.08)
                if not S.far:
                    for a, b in zip(X, X[1:]):
                        fringe(S, (a + .13, d / 2), (b - .13, d / 2), h - .30)
        for s in (1, -1):
            beams(S, np.array([-d / 2, d / 2]), w / 2, h, s * math.pi / 2, .5, small=False, over=.08)
        S.box('q-paint', w - .1, .18, d - .1, (0, h, 0), skip='tb')
        with S.at(0, h + .22, 0):
            juan(S, w, d, 'xie', .8, gable='white', gcolor=0xddd8cc)


def gold_bird(S, y, k=1.):
    """尖顶上的金凤：身子、长颈、一对翅膀、翘起的尾羽。画上只看得出轮廓。"""
    B = lambda *a, w=.12, h=.12, top=1.: S.put('q-gilt', Part().beam(A(*a[0]) * k + A(0, y, 0), A(*a[1]) * k + A(0, y, 0), w * k, h * k, top=top))
    B((0, 0, 0), (0, .5, 0), w=.06, h=.06)
    B((-.30, .55, 0), (.28, .66, 0), w=.24, h=.26, top=.6)
    B((.22, .66, 0), (.42, 1.10, 0), w=.12, h=.13, top=.6)
    B((.40, 1.08, 0), (.62, 1.05, 0), w=.12, h=.12, top=.2)
    for s in (1, -1):
        q = [(-.15, .68, s * .08), (.20, .72, s * .08), (.02, 1.10, s * .62), (-.35, 1.20, s * .70)]
        for f in (q, q[::-1]):
            S.put('q-gilt', Part().face([A(*p) * k + A(0, y, 0) for p in f], [(0, 0)] * 4))
        for t in (0, .13):
            B((-.28, .58, s * t), (-.85, 1.15 - t, s * (t * 2.4)), w=.05, h=.12, top=.3)


def cross_pavilion(S):
    """十字亭：当中一座方亭高出一层、四角攒尖；四面各伸出一间歇山小抱厦。"""
    a, r, out, h = 2.5, 2.5, 2.3, 3.1
    S.box('brick', 2 * a + 1.6, .62, 2 * a + 1.6, skip='bt')
    S.box('lime', 2 * a + 1.7, .14, 2 * a + 1.7, (0, .62, 0), color=BASE, skip='b')
    S.block(0, 0, 2 * a + 1.7, 2 * a + 1.7, .76)
    for q in range(4):
        with S.at(0, 0, 0, q * math.pi / 2):
            z = a + out / 2 + .4
            S.box('brick', 4.4, .62, out + .8, (0, 0, z), skip='btk')
            S.box('lime', 4.5, .14, out + .85, (0, .62, z), color=BASE, skip='bk')
            S.block(0, z, 4.5, out + .85, .76)
            stairs(S, 0, a + out + .82, 1.7, .76, 1.2, n=4)
            with S.at(0, .76, 0):
                for x in (1.7, -1.7):
                    post(S, x, a + out, h - .35, .13)
                    S.block(x, a + out, .28, .28, h)
                    low_rail(S, (x, a + .1), (x, a + out - .15), look='红红步')
                sash(S, -1.6, 1.6, 0, h - .5, a, 'door', '红红步')
                beams(S, np.array([-1.7, 1.7]), a + out, h - .35, 0, .5, small=False, over=.08)
                for s in (1, -1):
                    strip(S, min(-s * a, -s * (a + out)), max(-s * a, -s * (a + out)), 1.7, h - .35, s * math.pi / 2)
                post(S, a, a, h + 2.3, .16)
                with S.at(0, h - .12, a + out / 2 - .35):
                    juan(S, 3.4, out + .7, 'xie', .75, gable='white', gcolor=0xddd8cc, sides=(1, -1))
                with S.at(0, h + .55, 0):
                    sash(S, -a, a, 0, 1.35, a - .05, 'window', '红红步', board=True)
                    S.box('timber', 2 * a, .9, .08, (0, -.9, a - .05), color=RED, skip='lrk')
                beams(S, np.array([-a, a]), a, h + 2.3, 0, .5, small=False, over=.08)
    S.block(0, 0, 2 * a, 2 * a, h + 3)
    with S.at(0, .76 + h + 2.36, 0):
        S.box('q-lacquer', 2 * a, .06, 2 * a, (0, -.14, 0), skip='tlrkf')
        tent(S, 4, a * math.sqrt(2), 2.6, 1.0, top=False)
        S.put('q-gilt', Part().lathe([(.26, 0), (.32, .10), (.16, .20), (.28, .36), (.24, .52), (.08, .62)], 6 if S.far else 12), (0, 2.50, 0))
        gold_bird(S, 3.05)


# ---------- 万方安和 ---------- 三米半一格，水里的石台。卍：上头往左拐，左头往下拐，下头往右拐，右头往上拐。
U, HWAN, INNER = 3.5, 3.1, 1.15
WAN = {(i, k) for i in (-1, 0) for k in range(-7, 7)} | {(i, k) for k in (-1, 0) for i in range(-8, 8)} \
    | {(i, k) for k in (-7, -6) for i in range(-8, 1)} | {(i, k) for i in (-8, -7) for k in range(-1, 7)} \
    | {(i, k) for k in (5, 6) for i in range(-1, 8)} | {(i, k) for i in (6, 7) for k in range(-7, 1)}
SOUTH = {(i, k) for i, k in WAN if k in (5, 6) and i >= -1}
WEST = {(i, k) for i, k in WAN if i in (-8, -7) and k >= -1}
NORTH = {(-1 - i, -1 - k) for i, k in SOUTH}
EAST = {(-1 - i, -1 - k) for i, k in WEST}
SIDES = {'s': (0, 1, 0), 'e': (1, 0, math.pi / 2), 'n': (0, -1, math.pi), 'w': (-1, 0, -math.pi / 2)}


def wan_part(S, cells, roofs, steps_=()):
    """「卍」字房的一块：cells 是占的格子。靠水的每一格一间：柱子、坐凳栏杆、楣子，隔扇退进去；石台高出水面，伸到水下。"""
    look, base = '红绿步', .75
    for i, k in sorted(cells):
        x, z = (i + .5) * U, (k + .5) * U
        with S.at(x, 0, z):
            S.box('lime', U, .12, U, (0, base - .12, 0), color=BASE, skip='bflrk')
            S.block(0, 0, U, U, base)
            for name, (dx, dz, turn) in SIDES.items():
                if (i + dx, k + dz) in WAN:
                    continue
                left, right = ((i - dz, k + dx), (i + dz, k - dx))  # 顺着这一面往两头的邻格
                open_l, open_r = left not in WAN, right not in WAN
                in_l, in_r = (left[0] + dx, left[1] + dz) in WAN, (right[0] + dx, right[1] + dz) in WAN
                go = (i, k, name) in steps_
                with S.at(0, 0, 0, turn):
                    e = .9
                    a, b = -U / 2 - (e if open_l else -e if in_l else 0), U / 2 + (e if open_r else -e if in_r else 0)
                    S.box('lime', b - a, 1.75, .3, ((a + b) / 2, -1.2, U / 2 + e - .15), color=SLATE, skip='tbklr')
                    S.box('lime', b - a + .1, .14, e + .05, ((a + b) / 2, base - .14, U / 2 + e / 2 + .02), color=BASE, skip='bk')
                    S.block((a + b) / 2, U / 2 + e / 2, b - a, e, base, -1.2)
                    if go:
                        stairs(S, 0, U / 2 + e, 2.4, base + .35, 1.3, -.35, n=6)
                    with S.at(0, base, 0):
                        post(S, -U / 2, U / 2, HWAN, .13)  # 只立左边一根，右边那根归下一面
                        S.block(-U / 2, U / 2, .26, .26, HWAN)
                        if not go:
                            low_rail(S, (-U / 2 + .13, U / 2), (U / 2 - .13, U / 2), color=GREEN)
                        if not S.far:
                            fringe(S, (-U / 2 + .13, U / 2), (U / 2 - .13, U / 2), HWAN - .28)
                        strip(S, -U / 2, U / 2, U / 2 - .02, HWAN)
                        p, q = -U / 2 + (INNER if open_l else 0), U / 2 - (INNER if open_r else 0)
                        p, q = p - (INNER if in_l else 0), q + (INNER if in_r else 0)
                        sash(S, p, q, 0, HWAN - .42, U / 2 - INNER, 'door' if go or (i + k) % 3 == 0 else 'window', look)
                        S.box('timber', q - p, .42, .06, ((p + q) / 2, HWAN - .42, U / 2 - INNER), color=WOODS['绿'][2], skip='tblrk')
            S.box('q-lacquer', U, .05, U, (0, base + HWAN - .06, 0), skip='tlrkf')
            S.block(0, 0, U - 2 * INNER, U - 2 * INNER, base + HWAN)
    for x, z, w, turn, kind in roofs:
        with S.at(x * U, base + HWAN + .16, z * U, turn):
            juan(S, w * U - (.1 if kind == 'xie' else 0), 2 * U, kind, .85, gable='white', gcolor=0xddd8cc, step=.40, rafters=False, **({} if kind == 'xie' else {'run': True}))


def wan_mid(S):
    wan_part(S, WAN - SOUTH - WEST - NORTH - EAST, [(0, 0, 12, math.pi / 2, 'run'), (0, 0, 14, 0, 'run')])


def wan_long(S):
    """南面往东拐的一条（九格），转半圈就是北面往西拐的一条。"""
    wan_part(S, SOUTH, [(3.5, 6, 9, 0, 'xie')], {(3, 6, 's'), (-1, 6, 's')})


def wan_short(S):
    """西面往南拐的一条（八格），转半圈就是东面往北拐的一条。"""
    wan_part(S, WEST, [(-7, 3, 8, math.pi / 2, 'xie')], {(-8, 3, 'w')})


def stele(S):
    """山高水长楼旁的石碣：刻着乾隆皇帝 1752 年和 1778 年的上谕。样子是示意，不刻假字。"""
    S.box('lime', 2.6, .5, 1.0, color=BASE, skip='b')
    S.box('lime', 2.2, .12, .8, (0, .5, 0), color=SLATE, skip='b')
    S.box('lime', 1.9, 1.15, .34, (0, .62, 0), color=0xb9b4a6, skip='b')
    if not S.far:
        for s in (1, -1):
            for y in (.70, 1.62):
                S.box('lime', 1.7, .05, .03, (0, y, s * .18), color=BASE, skip='')
            for x in (-.85, .85):
                S.box('lime', .05, .92, .03, (x, .72, s * .18), color=BASE, skip='')
    S.box('lime', 2.1, .16, .5, (0, 1.77, 0), color=BASE, skip='')
    S.block(0, 0, 2.6, 1.0, 1.9)


if __name__ == '__main__':
    M = Marks('sijing-b', '圆明园四十景：大宫门到西南角', 'ming')
    big = lambda w, h=6: ((w * .62, h * .85, w * 1.15), (0, h * .42, 0))
    side = lambda w, h=6: ((w * 1.2, h * .6, w * .5), (0, h * .42, 0))
    M.add('正大光明殿', lodge, [big(34, 10), ((8, 2.6, 17), (3, 3, 0))], n=7, w=31., d=13., h=5.0, porch=1.9, base=.80, look='红红步')
    M.add('宫门', gatehouse, [big(22, 8), ((3, 2.2, 13), (0, 2.2, 0))])
    M.add('影壁', screen, big(18, 5))
    M.add('红栏', redrail, ((1.6, 1.8, 5), (0, .5, 0)))
    M.add('山高水长楼', longlou, [big(36, 10), ((8, 3, 18), (3, 4, 0))], terrace=9.)
    M.add('富春楼', longlou, big(26, 9), n=7, w=23., d=7.6, h1=3.3, h2=2.9, look='绿红步')
    M.add('排房九', lodge, big(28, 6), n=9, w=27., d=5.6, h=3.0, top='ying', porch=.9, base=.36, look='褐褐锦')
    M.add('亭桥', bridge_pavilion, [big(17, 8), side(17, 8)])
    M.add('十字亭', cross_pavilion, [big(13, 9), ((9, 10, 9), (0, 5, 0))])
    M.add('卍字中', wan_mid, ((30, 26, 42), (0, 1, 0)))
    M.add('卍字长臂', wan_long, ((30, 9, 48), (12, 2, 21)))
    M.add('卍字短臂', wan_short, ((-60, 10, 30), (-24, 2, 10)))
    M.add('石碣', stele, ((2, 2, 4.5), (0, .9, 0)))
    if 'join' in args():
        M.only = None
    M.save({})
