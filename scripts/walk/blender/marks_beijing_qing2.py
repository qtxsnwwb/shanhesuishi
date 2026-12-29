"""清代北京（乾隆五十五年）的第二份地标：景山五亭、白塔、天坛、钟楼、雍和宫、辟雍、南堂、箭楼、牌楼、戏园、栅栏。写成 public/walk/marks/beijing-qing-b.bin。
尺寸依据见 虹桥试做/圆明园/清代北京.md；南堂的正面、戏园里面、栅栏的式样是示意。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_qing_lib import *  # noqa: E402,F401,F403
from marks_qing_lib import _plain  # noqa: E402

M = Marks('beijing-qing-b', '清代北京地标（二）', 'ming')
CROSS = (0., math.pi / 2, math.pi, -math.pi / 2)
WHITES_ = [0xd9d5c9, 0xcac6b9, 0xe2dfd4, 0xbdb9ac]
YL = dict(tile='q-glaze', color=YELLOWS, trim='q-glaze', tcolor=YELLOWS)
GN = dict(tile='q-glaze', color=GREENS, trim='q-glaze', tcolor=YELLOWS)


# ---------- 景山五亭 ----------
def footing_(S, r, n, deep=4.5):
    """山坡上的亭子：台座往土里多埋一截。"""
    S.put('brick', Part().lathe([(r + .5, -deep), (r + .25, 0)], n, math.pi / n if n < 9 else 0, math.pi / n + 2 * math.pi if n < 9 else 2 * math.pi))


def wanchun(S):
    """万春亭：方亭，三重檐攒尖，黄瓦绿边。"""
    S.box('brick', 13, 4.5, 13, (0, -4.5, 0), skip='tb', top=.96)
    seat(S, 12., 12., .8)
    for a in CROSS:
        side = abs(math.sin(a)) > .5  # 东西两面不开台阶：旁边那座亭子离得近
        if not side:
            steps(S, math.sin(a) * 6.1, math.cos(a) * 6.1, 2.4, .8, 1.3, turn=a)
        with S.at(0, 0, 0, a):
            if side:
                fence(S, (-5.85, 5.85), (5.85, 5.85), .8)
            for s in () if side else (1, -1):
                fence(S, (1.5, 5.85) if s > 0 else (-5.85, 5.85), (5.85, 5.85) if s > 0 else (-1.5, 5.85), .8)
    with S.at(0, .8, 0):
        qhall(S, 8.6, 8.6, 3.6, 5, 5, 'tent', 3, over=1.35, front='o', back='o', side='o', rise=3.4, inn=1.35, band=.32, dh=.5, step=.62, k=.8, pin=.2, skin=GN, name=None)
        S.box('q-lacquer', 5.6, 3.4, 5.6, (0, 0, 0), skip='tbfklr')
        for a in CROSS:
            with S.at(0, 0, 0, a):
                for s in (1, -1):
                    screen(S, -2.8 if s < 0 else .8, -.8 if s < 0 else 2.8, 0, 3.2, 2.8, 'window')
        S.block(0, 0, 1.6, 1.6, 3.)
        S.put('q-gilt', Part().box(1.7, .7, 1.7).lathe([(.75, .7), (.9, 1.0), (.55, 1.2), (.62, 1.6), (.42, 2.1), (.26, 2.25), (.24, 2.6), (0, 2.85)], 8 if S.far else 16))
    plaque(S, '万春亭', 3.5, 5.6, .9)


def ting(S, n, r, tile, trim, name=None):
    footing_(S, r + 1.5, 8 if n == 8 else 24)
    seg = 8 if n == 8 else (16 if S.far else 40)
    first = math.pi / 8 if n == 8 else 0.
    S.put('q-marble', Part().lathe([(r + 1.5 + e, t * .6) for e, t in SUMERU], seg, first, first + 2 * math.pi), color=MARBLE)
    S.put('q-marble', Part().face([(math.sin(a) * (r + 1.65), .6, math.cos(a) * (r + 1.65)) for a in first + np.arange(seg) * 2 * math.pi / seg], [(0, 0)] * seg), color=MARBLE)
    ring_block(S, r + 1.5, .6, 0, 4)
    for a in (0., math.pi):
        steps(S, 0, math.cos(a) * (r + 1.35), 2., .6, 1.2, turn=a)
    y = .6 + qring(S, r, 8, 3.1, .6, 'o', k=.7, dh=.4, step=.62, pin=.17)
    S.block(0, 0, 2 * r, 2 * r, y + .4, y - .3)
    for k in range(8):
        a = math.pi / 8 + k * math.pi / 4
        S.block(math.sin(a) * r, math.cos(a) * r, .4, .4, y)
    # 屋面：八角的也按圆的搭，边数少就成八角
    def shade(ro, ri, h, at):
        with S.at(0, at, 0, first):
            if n == 8:
                T = Part()
                rows = np.linspace(0, 1, 3 if S.far else 5)
                f = lambda q: h * (q * .54 + q * q * .46)
                for i in range(8):
                    a0, a1 = i * math.pi / 4, (i + 1) * math.pi / 4
                    P = lambda a, q, up=0.: (math.sin(a) * (ro + (ri - ro) * q), f(q) + up, math.cos(a) * (ro + (ri - ro) * q))
                    for q0, q1 in zip(rows, rows[1:]):
                        w = .765 * ro
                        T.quad(P(a0, q0), P(a1, q0), P(a1, q1), P(a0, q1), [(-w * (1 - q0) / 4.8, q0 * ro / 2.4), (w * (1 - q0) / 4.8, q0 * ro / 2.4), (w * (1 - q1) / 4.8, q1 * ro / 2.4), (-w * (1 - q1) / 4.8, q1 * ro / 2.4)])
                    if not S.far:
                        L = Part()
                        c = (a0 + a1) / 2
                        half = ro * math.sin(math.pi / 8)
                        off = ro * math.cos(math.pi / 8)
                        m = int(half * 2 / .3)
                        for j in range(m):
                            x = (j + .5 - m / 2) * .3
                            most = min(1. if ri > .3 else .97, (1 - abs(x) / half) / max(1e-6, 1 - ri / ro))
                            if most < .08:
                                continue
                            for q0, q1 in ((0, most / 2), (most / 2, most)):
                                R = lambda dx, q, up: (x + dx, f(q) + up, off * (1 + (ri / ro - 1) * q))
                                L.quad(R(-.07, q0, 0), R(0, q0, .08), R(0, q1, .08), R(-.07, q1, 0)).quad(R(0, q0, .08), R(.07, q0, 0), R(.07, q1, 0), R(0, q1, .08))
                        S.put('q-glaze', L, turn=c, color=tile)
                    S.put('q-glaze', Part().beam(P(a0, 0, .05), P(a0, 1, .05), .2, .24, skip='b'), color=trim)
                S.put('q-glaze', T, color=tile)
                S.put('q-paint', cell(Part().lathe([(max(ri, ro - 1.3), .02), (ro, -.14), (ro, 0)], 8), 'green'))
                S.pitch(0, 0, 2 * ro, 2 * ro, -.15, h, 0, max(.1, ri), True)
            else:
                qround(S, ro, ri, h, tile, 40, int(2 * math.pi * ro / .34), 1.2)
    shade(r + 1.4, r - .75, .95, y)
    y += .9
    S.put('q-lacquer', Part().lathe([(r - .8, -.2), (r - .8, .9)], 8 if n == 8 else 24, first, first + 2 * math.pi), (0, y, 0))
    y += qring(S, r - .75, 8, .85, y, 'o', k=.62, small=False, dh=.38, step=.6, pin=.14)
    shade(r + .55, .12, 2.5, y)
    knob(S, y + 2.35, .45)
    S.put('q-gilt', Part().box(1.4, .6, 1.4).lathe([(.6, .6), (.72, .85), (.45, 1.0), (.5, 1.35), (.34, 1.75), (.2, 1.9), (.2, 2.15), (0, 2.35)], 8 if S.far else 14), (0, .6, 0))
    S.block(0, 0, 1.5, 1.5, 3.)


# ---------- 白塔 ----------
def dagoba(S):
    """北海白塔：砖石座、折角须弥座、鼓肚子的塔身、十三圈相轮、两层铜华盖。"""
    S.box('brick', 13., 5., 13., (0, -5, 0), skip='tb')
    seat(S, 12., 12., 1.5, color=0xd8d3c6)
    steps(S, 0, 6.1, 2.6, 1.5, 2.4)
    for a in CROSS:
        with S.at(0, 0, 0, a):
            if a == 0:
                fence(S, (1.6, 5.85), (5.85, 5.85), 1.5), fence(S, (-5.85, 5.85), (-1.6, 5.85), 1.5)
            else:
                fence(S, (-5.85, 5.85), (5.85, 5.85), 1.5)
    W = 0xfbf8f0
    y = 1.5
    for w, h in ((8.6, .5), (7.8, 1.5), (8.4, .4)):  # 折角的座子
        for k, d in ((1., .72), (.72, 1.), (.88, .88)):
            S.box('q-marble', w * k, h, w * d, (0, y, 0), color=W, skip='b')
        S.block(0, 0, w * .9, w * .9, y + h, y)
        y += h
    n = 16 if S.far else 48
    body = [(3.75, 0), (3.75, .3), (3.5, .35), (3.5, .65), (3.25, .7), (3.25, 1.0), (2.75, 1.05), (3.05, 2.2), (3.28, 3.4), (3.30, 4.2), (3.05, 4.9), (2.35, 5.4), (1.5, 5.6)]
    S.put('q-marble', Part().lathe(body, n), (0, y, 0), color=W)
    S.block(0, 0, 6., 6., y + 5.6, y)
    with S.at(0, y, 0):  # 眼光门：红底金字的龛
        P = lambda x, h, o=.10: (x, h, math.sqrt(max(.1, (2.75 + .53 * min(1, (h - 1.05) / 2.3)) ** 2 - x * x)) + o)
        for s, o, paint, c in ((1.16, .06, 'q-gilt', None), (1., .10, 'q-lacquer', None)):
            rows = [(-.75, 1.35), (.75, 1.35), (.95, 2.4), (.70, 3.2), (0, 3.75), (-.70, 3.2), (-.95, 2.4)]
            S.put(paint, Part().face([P(x * s, 2.45 + (h - 2.45) * s, o) for x, h in rows], [(0, 0)] * 7), color=c)
        S.put('q-gilt', Part().box(.5, 1.1, .1, (0, 1.95, 3.12)))
    y += 5.6
    for k, d in ((1., .72), (.72, 1.)):
        S.box('q-marble', 2.9 * k, .7, 2.9 * d, (0, y, 0), color=W, skip='b')
    y += .7
    rings = []
    for i in range(13):  # 十三天
        r = 1.18 - i * .055
        rings += [(r * .86, i * .30), (r, i * .30 + .07), (r, i * .30 + .21), (r * .86, i * .30 + .28)]
    S.put('q-marble', Part().lathe(rings if not S.far else [(1.15, 0), (.5, 3.9)], 10 if S.far else 24), (0, y, 0), color=W)
    y += 3.9
    S.put('q-bronze', Part().lathe([(.3, 0), (1.45, .05), (1.5, .30), (.9, .42), (.85, .62), (1.05, .68), (1.05, .88), (.3, 1.0)], 12 if S.far else 28), (0, y, 0))
    if not S.far:
        bell = Part()
        for i in range(14):
            a = i * 2 * math.pi / 14
            bell.lathe([(.09, -.42), (.06, -.2), (0, -.1)], 6, at=(math.sin(a) * 1.4, .06, math.cos(a) * 1.4))
        S.put('q-bronze', bell, (0, y, 0))
    S.put('q-gilt', Part().lathe([(.3, 1.0), (.42, 1.15), (.2, 1.4), (.36, 1.7), (.30, 2.0), (.08, 2.3), (0, 2.6)], 8 if S.far else 16), (0, y, 0))
    with S.at(0, 1.5, 5.):  # 善因殿：琉璃小殿
        S.box('q-glaze', 2.2, 1.9, 1.7, (0, 0, -.4), color=0x3f7a5a, skip='b')
        S.box('q-lacquer', .9, 1.5, .1, (0, 0, .42))
        S.block(0, -.4, 2.2, 1.7, 3.)
        with S.at(0, 1.9, -.4):
            redress(S, lambda T: roof(T, 3., 2.5, .9, 'tent', over=.4, lite=True, ends=False, solid=False, **YL), SWAP)


# ---------- 天坛 ----------
def yuanqiu(S):
    """圜丘：1749 年扩建，三层白石栏杆，艾叶青石面，上层石板九圈。"""
    y = 0.
    for r, h, inn, rings in ((22., 1.9, 17.4, 4), (16.6, 1.9, 11.4, 4), (10.8, 2.1, 0, 9)):
        terrace(S, r, h, y, 60, tones=[0xa9aca6, 0x9b9f9a, 0xb6b8b1, 0x8f938f], r_in=inn, rings=rings)
        ringfence(S, r - .2, y + h, [(a, 1.75) for a in CROSS], 24, 2.6 if r > 12 else 1.9)
        for a in CROSS:
            steps(S, math.sin(a) * (r - .1), math.cos(a) * (r - .1), 3., h, 2.9, low=y, turn=a)
        y += h
    S.put('q-marble', Part().lathe([(.75, 0), (.75, .05), (0, .05)], 12 if S.far else 28), (0, y, 0), color=0xc6c8c1)
    R, n = 28.5, 16 if S.far else 48
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        mid = (a0 + a1) / 2
        if min(abs(math.atan2(math.sin(mid - c), math.cos(mid - c))) for c in CROSS) * R < 3.4:
            continue
        long, off = 2 * R * math.sin(math.pi / n) + .06, R * math.cos(math.pi / n)
        S.box('q-wall', long, 1.5, .6, Y(mid) @ A(0, 0, off), mid)
        S.put('q-glaze', Part().slab([(-.55, 0), (.55, 0), (0, .42)], long), Y(mid) @ A(0, 1.5, off), mid + math.pi / 2, color=BLUES_)
        S.block(math.sin(mid) * off, math.cos(mid) * off, long, .6, 1.8, 0, mid)
    for a in CROSS:  # 棂星门
        for k in (-1, 0, 1):
            with S.at(math.sin(a) * R, 0, math.cos(a) * R, a):
                w, h = (3.0, 3.8) if k == 0 else (2.4, 3.3)
                for s in (1, -1):
                    S.box('q-marble', .34, h + .7, .34, (k * 3. + s * w / 2, 0, 0), color=MARBLE)
                    S.block(k * 3. + s * w / 2, 0, .4, .4, h)
                S.box('q-marble', w + .5, .34, .28, (k * 3., h - .55, 0), color=MARBLE, skip='')
                S.box('q-marble', w + .9, .16, .2, (k * 3., h - .02, 0), color=MARBLE, skip='')


def base3(S, rs, h, gaps):
    y = 0.
    for i, r in enumerate(rs):
        inn = rs[i + 1] - .3 if i + 1 < len(rs) else 11.
        terrace(S, r, h, y, 44, tones=WHITES_, r_in=inn, rings=2)
        ringfence(S, r - .2, y + h, [(0, gaps), (math.pi, gaps)], 16, 4.6)
        for a in (0., math.pi):
            steps(S, 0, math.cos(a) * (r - .1), gaps * 2 - .3, h, 3.1, low=y, turn=a, carved_=1.7 if a == 0 else None)  # 背面的御路石省掉雕花，面太多
        y += h
    return y


def qinian(S):
    """祈年殿：三重檐圆殿，全覆青琉璃，鎏金宝顶，坐在三层白石坛上。"""
    y = base3(S, (25., 21.4, 17.8), 1.9, 2.6)
    disc(S, 'q-marble', 11.4, y + .02, 40, 0x8b877c)
    with S.at(0, y, 0):
        t = qring(S, 12., 12, 6.2, 0, 'd', k=1.15, dh=.85, step=1.3, pin=.34)
        ring_block(S, 12., t, 0, 8)
        for k, (r, inn, rise, wall) in enumerate(((14.8, 9.7, 2.9, 9.7), (12.5, 7.2, 2.9, 7.2), (10., .6, 6.6, 0))):
            with S.at(0, t, 0):
                qround(S, r, inn, rise, BLUES_, 48, int(2 * math.pi * r / 1.1), 2.5, raft=1.4, bend=.3)
            t += rise - .12
            if wall:
                S.put('q-lacquer', Part().lathe([(wall - .25, -.3), (wall - .25, 1.7)], 24), (0, t, 0))
                t += qring(S, wall, 12, 1.5, t, 'o', k=1., small=False, dh=.75, step=1.25, pin=.26)
        knob(S, t - .1, 1.05)
        plaque(S, '祈年殿', 6.2 + .85 + 1.55, 12.35, 1.9)


def huangqiong(S):
    """皇穹宇：1752 年改成单檐，蓝瓦鎏金顶。"""
    terrace(S, 8., 2.2, 0, 48, tones=WHITES_, r_in=4., rings=3)
    ringfence(S, 7.8, 2.2, [(0, 1.8)], 24, 1.9)
    steps(S, 0, 7.9, 3.2, 2.2, 3., carved_=1.3)
    with S.at(0, 2.2, 0):
        disc(S, 'q-marble', 5.6, .02, 32, 0x8b877c)
        t = qring(S, 5.6, 8, 4.3, 0, 'd', k=1., dh=.7, step=.6, pin=.25)
        ring_block(S, 5.6, t, 0, 8)
        with S.at(0, t, 0):
            qround(S, 7.7, .4, 5., BLUES_, 48, 74, 1.9, raft=.9, bend=.3)
        knob(S, t + 4.9, .7)
        plaque(S, '皇穹宇', 4.1, 6.4, 1.3)


# ---------- 钟楼 ----------
def zhonglou(S):
    """钟楼：1745 年动工重建，从上到下全是砖石，黑瓦绿边，不怕火。"""
    w, h = 12.6, 7.4
    for s in (1, -1):  # 台子当中十字穿通
        for f in (1, -1):
            S.box('brick', 4.4, h, 4.4, (s * 4.1, 0, f * 4.1), skip='b')
            S.block(s * 4.1, f * 4.1, 4.4, 4.4, h)
    n = 6 if S.far else 14
    P, spring = 3.8, 3.1
    for a in CROSS:
        with S.at(0, 0, 0, a):
            p, v, arc = Part(), Part(), Part()
            for k in range(n):
                a0, a1 = math.pi - math.pi * k / n, math.pi - math.pi * (k + 1) / n
                (x0, y0), (x1, y1) = ((math.cos(q) * P / 2, spring + math.sin(q) * P / 2) for q in (a0, a1))
                p.quad((x0, y0, w / 2), (x1, y1, w / 2), (x1, h, w / 2), (x0, h, w / 2))
                v.quad((x1, y1, 1.9), (x1, y1, w / 2), (x0, y0, w / 2), (x0, y0, 1.9))
                if not S.far:
                    arc.quad((x0, y0, w / 2 + .06), (x1, y1, w / 2 + .06), (x1 * 1.18, spring + (y1 - spring) * 1.18, w / 2 + .06), (x0 * 1.18, spring + (y0 - spring) * 1.18, w / 2 + .06))
            S.put('brick', p).put('brick', v)
            S.put('q-marble', arc, color=MARBLE)
            S.block(0, 4.1, P, 4.4, h, spring + P / 2)
    S.block(0, 0, w, w, h, 5.)
    S.box('brick', w, .1, w, (0, h - .1, 0), skip='')
    S.box('brick', 4., .2, 4., (0, 5., 0), skip='t')
    S.box('q-marble', w + .3, .3, w + .3, (0, h, 0), color=0xc9c4b6)
    for a in CROSS:
        with S.at(0, 0, 0, a):
            fence(S, (-w / 2 + .1, w / 2 - .1), (w / 2 - .1, w / 2 - .1), h + .3, color=0xc9c4b6)
    with S.at(0, h + .3, 0):
        b, hh = 8., 5.
        for a in CROSS:
            with S.at(0, 0, 0, a):
                for s in (1, -1):
                    S.box('brick', 2.7, hh, .7, (s * 2.65, 0, b / 2 - .35), skip='b')
                q, arc = Part(), Part()
                for k in range(n):
                    a0, a1 = math.pi - math.pi * k / n, math.pi - math.pi * (k + 1) / n
                    (x0, y0), (x1, y1) = ((math.cos(z) * 1.3, 1.9 + math.sin(z) * 1.3) for z in (a0, a1))
                    q.quad((x0, y0, b / 2), (x1, y1, b / 2), (x1, hh, b / 2), (x0, hh, b / 2))
                    if not S.far:
                        arc.quad((x0, y0, b / 2 + .06), (x1, y1, b / 2 + .06), (x1 * 1.25, 1.9 + (y1 - 1.9) * 1.25, b / 2 + .06), (x0 * 1.25, 1.9 + (y0 - 1.9) * 1.25, b / 2 + .06))
                S.put('brick', q).put('q-marble', arc, color=MARBLE)
        S.block(0, 0, b, b, hh)
        S.put('q-bronze', Part().lathe([(1.25, .7), (1.1, 1.2), (1.0, 2.6), (.75, 3.1), (0, 3.2)], 10 if S.far else 24))  # 大铜钟
        S.box('timber', 7., .35, .35, (0, 3.35, 0), color=0x5a4632)
        S.box('q-marble', b + .5, .35, b + .5, (0, hh, 0), color=0xc9c4b6)
        X = bays(b, 3)
        for a in CROSS:
            dou(S, X, b / 2, hh + .35, a, .5, .6)
        S.box('q-lacquer', b - .1, .5, b - .1, (0, hh + .35, 0), skip='tb')
        G = dict(tile='q-glaze', color=0x3b4442, trim='q-glaze', tcolor=GREENS)
        with S.at(0, hh + .8, 0):
            redress(S, lambda T: skirt(T, b + 3., b + 3., 2.6, 1.3, over=1.5, **G), SWAP)
        S.box('brick', b - 2.1, 1.7, b - 2.1, (0, hh + 1.7, 0), skip='tb')
        for a in CROSS:
            dou(S, bays(b - 2.1, 3), (b - 2.1) / 2, hh + 3.1, a, .45, .6)
        with S.at(0, hh + 3.5, 0):
            redress(S, lambda T: roof(T, b + .6, b + .6, 3.2, 'xie', over=1.35, **G), SWAP)


# ---------- 雍和宫、国子监 ----------
def sidian(S, words='雍和宫', five=False):
    """五间大殿，黄瓦歇山，前头带月台。"""
    y = .9
    seat(S, 14.4, 8.6, y)
    steps(S, 0, 4.4, 3.2, y, 1.7, carved_=1.1)
    steps(S, 0, -4.4, 2.4, y, 1.5, turn=math.pi)
    with S.at(0, y, 0):
        r = qhall(S, 12.6, 6.4, 3.7, 5, 3, 'xie', 1, over=1.6, front='wd', back='rd', side='r', rise=3.2, dh=.6, step=.62, k=.86, pin=.22, skin=YL, name=words)
        if five:  # 殿顶五座小阁，阁里透光
            for x, z, h in ((0, 0, r - .4), (4., 1.7, r - 2.), (-4., 1.7, r - 2.), (4., -1.7, r - 2.), (-4., -1.7, r - 2.)):
                k = 1.5 if x == 0 else 1.
                S.box('q-lacquer', 1.5 * k, 1.5 * k, 1.2 * k, (x, h, z), skip='tb')
                for f in (0, math.pi):
                    S.put('q-door', Part().quad((-.6 * k, 0, 0), (.6 * k, 0, 0), (.6 * k, 1.3 * k, 0), (-.6 * k, 1.3 * k, 0), [(0, .3), (1, .3), (1, 1), (0, 1)]), Y(f) @ A(0, 0, .62 * k) + A(x, h + .1, z), f)
                with S.at(x, h + 1.45 * k, z):
                    redress(S, lambda T: roof(T, 2.5 * k, 2.2 * k, .95 * k, 'xie', over=.4, lite=True, solid=False, ends=False, **YL), SWAP)
                S.put('q-gilt', Part().lathe([(.2, 0), (.28, .2), (.14, .45), (.2, .65), (0, 1.)], 8), (x, h + 2.3 * k, z))


def wanfu_far(S):
    seat(S, 22.4, 8.4, .8)
    for x, w, d, tops in ((0, 9.4, 6., ((0, 3.6, 0), (4.6, 3.2, 1.), (8.6, 2.9, 2.))), (8.9, 3.6, 4.2, ((0, 3.2, 0), (4.2, 2.5, .5))), (-8.9, 3.6, 4.2, ((0, 3.2, 0), (4.2, 2.5, .5)))):
        for y, h, k in tops:
            S.box('q-door', w - k, h, d - k * .8, (x, .8 + y, 0), skip='tb')
            with S.at(x, .8 + y + h, 0):
                redress(S, lambda T: roof(T, w - k + 2.4, d - k * .8 + 2.4, 1.1 if (y, h, k) != tops[-1] else 2.4, 'xie', over=1.2, solid=False, ends=False, **YL), SWAP)
    S.box('q-lacquer', 14.4, 1.2, 1.9, (0, 5.1, 0))


def wanfu(S):
    """万福阁：三层高阁，两边各有一座两层小阁，中间用飞廊连着。"""
    seat(S, 22.4, 8.4, .8)
    steps(S, 0, 4.3, 3.2, .8, 1.6)
    with S.at(0, .8, 0):
        qhall(S, 9.4, 6., 3.1, 5, 3, 'xie', 1, over=1.3, front='wd', rise=.95, dh=.42, step=1.5, k=.72, pin=.19, skin=YL, lite=True, name='万福阁')
        for f, (w, d, y0, h) in enumerate(((8.4, 5.2, 4.3, 2.6), (7.4, 4.4, 8.1, 2.4))):
            with S.at(0, y0, 0):
                S.box('q-lacquer', w - .3, .6, d - .3, (0, -.55, 0), skip='tb')
                qhall(S, w, d, h, 5, 2, 'xie', 1, over=1.25, front='w', side='w', back='r', rise=.95 if f == 0 else 2.6, dh=.4, step=1.7, k=.68, pin=.16, skin=YL, lite=True)
                for s in (1, -1):
                    fence(S, (-w / 2 - .25, s * (d / 2 + .3)), (w / 2 + .25, s * (d / 2 + .3)), .03, gap=2.5, solid=False, paint='q-lacquer', color=None)
        for s in (1, -1):
            with S.at(s * 8.9, 0, 0):
                qhall(S, 3.6, 4.2, 2.8, 3, 2, 'xie', 1, over=1., front='wd', rise=.8, dh=.38, step=1.5, k=.66, pin=.15, skin=YL, lite=True)
                with S.at(0, 3.95, 0):
                    qhall(S, 3.1, 3.6, 2.2, 3, 2, 'xie', 1, over=1., front='w', side='r', back='r', rise=1.6, dh=.36, step=1.5, k=.62, pin=.14, skin=YL, lite=True)
            with S.at(s * 5.8, 4.3, 0):  # 飞廊
                S.box('q-lacquer', 2.6, .25, 1.9, (0, 0, 0), skip='lr')
                for f in (1, -1):
                    S.box('q-lacquer', 2.6, .8, .08, (0, .25, f * .9), skip='lr')
                    for x in (-1.2, 0, 1.2):
                        S.box('q-lacquer', .14, 2., .14, (x, .2, f * .9), skip='tb')
                with S.at(0, 2.2, 0):
                    redress(S, lambda T: roof(T, 2.7, 2.7, .8, 'xie', over=.4, lite=True, ends=False, solid=False, **YL), SWAP)


def biyong(S):
    """辟雍：圆水池当中一座方殿，四面有桥；重檐攒尖，黄瓦。"""
    n = 24 if S.far else 64
    P = lambda a, r, y: (math.sin(a) * r, y, math.cos(a) * r)
    w = Part()
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        w.quad(P(a0, 11.6, .06), P(a1, 11.6, .06), P(a1, 5., .06), P(a0, 5., .06), [(math.sin(a) * r / 3, math.cos(a) * r / 3) for a, r in ((a0, 11.6), (a1, 11.6), (a1, 5.), (a0, 5.))])
    S.put('water', w)
    S.put('q-marble', Part().lathe([(12.1, 0), (12.1, .3), (11.6, .3), (11.6, .05)], n), color=MARBLE)
    ringfence(S, 11.85, .3, [(a, 1.4) for a in CROSS], 24, 1.9)
    seat(S, 11.6, 11.6, .7)
    for a in CROSS:
        with S.at(0, 0, 0, a):  # 石桥
            S.box('q-marble', 2.8, .4, 6.6, (0, .3, 9.), color=MARBLE)
            S.block(0, 9., 2.8, 6.6, .7)
            for s in (1, -1):
                fence(S, (s * 1.35, 5.9), (s * 1.35, 12.2), .7)
                fence(S, (1.5, 5.65) if s > 0 else (-5.65, 5.65), (5.65, 5.65) if s > 0 else (-1.5, 5.65), .7)
            steps(S, 0, 12.3, 2.6, .7, 1.2, rails=False)
    with S.at(0, .7, 0):
        qhall(S, 9.4, 9.4, 3.5, 5, 5, 'tent', 2, over=1.4, front='o', back='o', side='o', rise=4., inn=1.35, band=.4, dh=.55, step=.62, k=.84, pin=.2, skin=YL, name='辟雍')
        for a in CROSS:
            with S.at(0, 0, 0, a):
                X = np.linspace(-3.4, 3.4, 4)
                for i in range(3):
                    if i != 1:
                        screen(S, X[i], X[i + 1], 0, 3.3, 3.4, 'door')
        for s in (1, -1):
            for f in (1, -1):
                S.block(s * 2.3, f * 3.4, 2.3, .3, 3.4), S.block(s * 3.4, f * 2.3, .3, 2.3, 3.4)
        S.box('q-gilt', 1.9, 2.4, .12, (0, .5, -1.6))
        S.box('q-lacquer', 3., .5, 2.4, (0, 0, -.9)), S.box('q-gilt', 1., .9, .7, (0, .5, -.9))
        S.block(0, -.9, 3., 2.4, 1.6)
        S.lamp(0, 2.8, 1.)


def liulifang(S):
    """国子监的琉璃牌坊：三个券门，红墙身，黄绿琉璃镶边。"""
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
    for t, words in ((0, '圜桥教泽'), (math.pi, '学海节观')):
        with S.at(0, 0, 0, t):
            plaque(S, words, H + .35, deep / 2 - .02, .8, flat=True)


# ---------- 南堂 ----------
def nantang(S):
    """宣武门天主堂：1776 年重建的样子没有可靠的图，正面照当时耶稣会教堂的一般式样推测。"""
    G, D = 0xb9b4a8, 0x8f8b81
    W, L, H = 11., 17., 7.2
    S.box('brick', W, H, L, (0, 0, -1.), skip='tb')
    S.block(0, -1., W, L, H + 2.)
    with S.at(0, H - .1, -1., math.pi / 2):
        redress(S, lambda T: roof(T, L + 1.2, W + 1.6, 3.2, 'xie', over=.6, gable=.02, lite=True, ends=False), SWAP)
    z = L / 2 - 1.
    F = lambda poly, y, d=.9, c=G: S.put('q-marble', Part().slab(poly, d), (0, y, z + d / 2 - .05), color=c)
    S.box('q-marble', W + 1.4, H + .2, 1., (0, 0, z + .45), color=G, skip='b')
    F([(-W / 2 - .7, 0), (W / 2 + .7, 0), (W / 2 + .7, .5), (-W / 2 - .7, .5)], H + .1, 1.4, D)
    F([(-3.4, 0), (3.4, 0), (3.4, 3.6), (-3.4, 3.6)], H + .6)
    F([(-3.8, 0), (3.8, 0), (3.8, .4), (-3.8, .4)], H + 4.1, 1.3, D)
    F([(-3.8, 0), (3.8, 0), (2.2, .75), (0, 1.9), (-2.2, .75)], H + 4.5)
    for s in (1, -1):  # 两边的大涡卷
        F([(s * 3.4, 0), (s * 6., 0), (s * 6., .5), (s * 5.2, .8), (s * 4.5, 1.5), (s * 4., 2.6), (s * 3.4, 3.2)][::s], H + .6, .7)
        S.put('q-marble', Part().lathe([(.5, -.45), (.5, .45), (0, .45)], 6 if S.far else 16).lathe([(0, -.45), (.5, -.45)], 6 if S.far else 16), (s * 5.5, H + 1.05, z + .4), spin('x', math.pi / 2), color=D)
        S.put('q-marble', Part().lathe([(.32, 0), (.32, .3), (.2, .4), (.36, .8), (.2, 1.2), (.06, 1.5), (0, 2.)], 6 if S.far else 12), (s * 5.8, H + 1.1 - .5, z + .4), color=D)
    if not S.far:
        c = stamp('ionic', lambda: Part().lathe([(1.35, 0), (1.35, .05), (1., .09), (.86, .90), (1.25, .93), (1.25, 1)], 14))
        for x in (-5.7, -3.4, -1.9, 1.9, 3.4, 5.7):
            S.put('q-marble', c, (x, .5, z + 1.1), scale=(.30, H - .6, .30), color=MARBLE)
            S.box('q-marble', .85, .5, .85, (x, 0, z + 1.1), color=D)
        for x in (-2.9, -1.4, 1.4, 2.9):
            S.put('q-marble', c, (x, H + .65, z + 1.), scale=(.21, 3.4, .21), color=MARBLE)
    n = 6 if S.far else 14
    for x, w, h, y in ((0, 1.9, 4.2, .3), (-4.5, 1.2, 3.2, .3), (4.5, 1.2, 3.2, .3), (0, 1.5, 2.6, H + 1.1), (-4.5, 1., 1.7, 4.6), (4.5, 1., 1.7, 4.6)):  # 券门、券窗
        door = [(-w / 2, 0), (w / 2, 0)] + [(math.cos(a) * w / 2, h - w / 2 + math.sin(a) * w / 2) for a in np.linspace(0, math.pi, n)]
        S.put('timber' if y < 1 else 'q-glaze', Part().face([(q[0], q[1], 0) for q in door], [(q[0], q[1]) for q in door]), (x, y, z + 1.0), color=0x5b3a26 if y < 1 else 0x2d4152)
        rim = [(math.cos(a) * w / 2, h - w / 2 + math.sin(a) * w / 2) for a in np.linspace(0, math.pi, n)]
        r = Part()
        for (x0, y0), (x1, y1) in zip([(w / 2, 0)] + rim, rim + [(-w / 2, 0)]):
            r.beam((x0, y0, 0), (x1, y1, 0), .22, .22, up=(0, 0, 1))
        S.put('q-marble', r, (x, y, z + 1.0), color=MARBLE)
    S.put('q-gilt', Part().box(.16, 1.7, .16).box(.95, .16, .16, (0, 1.05, 0), skip=''), (0, H + 6.3, z + .4))
    steps(S, 0, z + .9, 4., .3, .8, rails=False)
    S.block(0, z + .7, W + 1.4, 1.2, H)


# ---------- 正阳门外 ----------
def jianlou(S):
    """正阳门箭楼：城台上四层箭窗，灰筒瓦绿边。"""
    gatebody(S, 1, 26., 'city', 'brick', True, gold=False, rails=False)
    y, w, d, h = 8.95, 21., 7.6, 7.6
    with S.at(0, y, 0):
        S.box('brick', w, h, d, skip='tb', top=.985)
        S.block(0, 0, w, d, h + 3)
        for f, m, off, long in ((0, 13, d / 2, w), (math.pi / 2, 4, w / 2, d), (-math.pi / 2, 4, w / 2, d)):
            for r in range(4):
                p, q = Part(), Part()
                for i in range(m):
                    x = (i + .5 - m / 2) * (long - 1.) / m
                    if S.far:
                        continue
                    k = off * (1 - .015 * (r * 1.7 + 1) / h) + .02
                    p.quad((x - .3, .9 + r * 1.65, k), (x + .3, .9 + r * 1.65, k), (x + .3, 1.75 + r * 1.65, k), (x - .3, 1.75 + r * 1.65, k))
                    q.box(.78, .12, .14, (x, 1.78 + r * 1.65, k))
                S.put('dark', p, turn=f), S.put('q-marble', q, turn=f, color=0xc9c4b6)
        G = dict(tile='q-glaze', color=0x565d5e, trim='q-glaze', tcolor=GREENS)
        X, Z = bays(w, 7), bays(d, 3)
        F = lambda X, Z, a, b: ((X, b, 0), (Z, a, math.pi / 2), (X, b, math.pi), (Z, a, -math.pi / 2))
        for xs, off, t in F(X, Z, w / 2, d / 2):
            beams(S, xs, off - .05, h + .4, t, .8, False, .1), dou(S, xs, off - .05, h + .4, t, .6, .8)
        S.box('q-lacquer', w - .15, .9, d - .15, (0, h - .1, 0), skip='tb')
        with S.at(0, h + .95, 0):
            redress(S, lambda T: skirt(T, w + 3.2, d + 3.2, 2.8, 1.4, over=1.6, **G), SWAP)
        w, d = w - 2.4, d - 2.4
        S.box('q-lacquer', w - .1, 1.9, d - .1, (0, h + 1.9, 0), skip='tb')
        for xs, off, t in F(bays(w, 7), bays(d, 3), w / 2, d / 2):
            beams(S, xs, off, h + 3.1, t, .8, False, .1), dou(S, xs, off, h + 3.1, t, .6, .8)
        with S.at(0, h + 3.65, 0):
            redress(S, lambda T: roof(T, w + 3.4, d + 3.4, 3.4, 'xie', over=1.7, **G), SWAP)


def zhengyangqiao(S):
    pailou(S, [3., 3.3, 4.4, 3.3, 3.], '正阳桥', 5.4)


def pai3(S):
    pailou(S, [3.1, 4.1, 3.1], None, 4.7)


def bian(words):
    """只有匾，挂在三间牌楼正中，前后各一块。"""
    def fn(S):
        for t in (0, math.pi):
            with S.at(0, 0, 0, t):
                plaque(S, words, 5.7 - 1.33, .12, .8, flat=True)
    return fn


def chengxian(S):
    pailou(S, [5.], '成贤街', 4.2, 0x5a6263)


# ---------- 戏园、栅栏 ----------
def xiyuan(S):
    """戏园子：前头门脸，进去是一座大厅，三面看座围着一座戏台，散座摆条桌长凳。"""
    w, d, h = 15., 17., 5.4
    WD, GR = 0x7d2f22, 0x2f5a47
    S.put('q-pave', Part().quad((-w / 2, 0, d / 2), (w / 2, 0, d / 2), (w / 2, 0, -d / 2), (-w / 2, 0, -d / 2)), (0, .10, 0))
    S.box('brick', w + .3, .1, d + .3, skip='b'), S.block(0, 0, w + .3, d + .3, .1)
    for x, z, a, b in ((0, -d / 2, w, .45), (w / 2, 0, .45, d), (-w / 2, 0, .45, d), (-w / 2 + 2.6, d / 2, 5.2, .45), (w / 2 - 2.6, d / 2, 5.2, .45)):
        S.box('brick', a, h, b, (x, .1, z), skip='tb'), S.block(x, z, a, b, h)
    S.box('timber', 4.8, 1.6, .3, (0, h - 1.5, d / 2), color=GR), S.block(0, d / 2, 4.8, .4, h, h - 1.6)
    for x in (-5.2, -2.4, 2.4, 5.2):
        S.box('timber', .3, h, .3, (x, .1, d / 2 + .25), color=WD, skip='tb')
    with S.at(0, h + .05, 0):
        redress(S, lambda T: roof(T, w + 2., d + 2., 3.6, 'xie', over=1., lite=True), SWAP)
    # 戏台
    z = -d / 2 + 3.6
    S.box('timber', 5.4, 1., 5.4, (0, .1, z), color=0x6b4a33), S.block(0, z, 5.4, 5.4, 1.1)
    for x in (-2.5, 2.5):
        for f in (-2.5, 2.5):
            S.put('q-lacquer', pillar(), (x, 1.1, z + f), scale=(.17, 3.5, .17)), S.block(x, z + f, .35, .35, h)
    for t, off in ((0, 2.5), (math.pi / 2, 2.5), (-math.pi / 2, 2.5)):
        with S.at(0, 0, z, t):
            beams(S, [-2.5, 2.5], off, 4.6, 0, .8)
            if t:
                S.box('q-lacquer', 5., .55, .08, (0, 1.1, off))
    S.put('q-door', Part().quad((-2.5, 1.1, 0), (2.5, 1.1, 0), (2.5, 4.4, 0), (-2.5, 4.4, 0), [(0, 0), (3, 0), (3, 1), (0, 1)]), (0, 0, z - 2.4))
    if not S.far:
        for s in (1, -1):  # 出将、入相的门帘
            S.box('timber', 1., 2.3, .06, (s * 1.7, 1.1, z - 2.33), color=0xb23a2a)
        S.box('timber', 1.4, .8, .8, (0, 1.1, z - .9), color=0x8c2a1c)
        for s in (1, -1):
            S.box('timber', .5, .5, .5, (s * 1.3, 1.1, z - .9), color=0x8c2a1c)
        for x in (-4.6, -1.6, 1.6, 4.6):  # 条桌长凳
            for f in (1.6, 4.2, 6.6):
                S.box('timber', .7, .08, 2., (x, .85, f - .4), color=0x6a4630)
                for q in (-.8, .8):
                    S.box('timber', .5, .75, .08, (x, .1, f - .4 + q), color=0x5a3b28)
                for s in (1, -1):
                    S.box('timber', .26, .07, 2., (x + s * .7, .5, f - .4), color=0x6a4630), S.box('timber', .2, .4, 1.6, (x + s * .7, .1, f - .4), color=0x5a3b28, skip='tb')
                S.block(x, f - .4, 1.7, 2., .9)
                S.put('white', Part().lathe([(.05, 0), (.08, .08)], 6).lathe([(.10, 0), (.13, .12), (.05, .2)], 6, at=(0, 0, .4)), (x, .93, f - .5))
        for s in (1, -1):  # 楼座
            S.box('timber', 1.9, .16, d - 1.2, (s * (w / 2 - 1.15), 3.1, 0), color=0x6b4a33, skip='')
            S.box('q-lacquer', .08, .75, d - 1.2, (s * (w / 2 - 2.1), 3.25, 0))
            S.block(s * (w / 2 - 1.15), 0, 1.9, d - 1.2, 3.26, 3.1)
            for f in np.linspace(-6.5, 6.8, 5):
                S.box('timber', .2, 3.1, .2, (s * (w / 2 - 2.1), .1, f), color=WD, skip='tb'), S.block(s * (w / 2 - 2.1), f, .22, .22, 3.1)
    for x in (-2., 2.):
        S.lamp(x, 3.4, z + 3.2)
    S.lamp(0, 3.4, 4.5)
    with S.at(0, 0, 0):
        plaque(S, '查楼', h - 1.25, d / 2 + .2, 1.1, flat=True)


def zhalan(S):
    """街口的木栅栏：两根立柱、一道横梁，两扇木栅门白天敞着；边上一间堆拨，步军值夜。"""
    W = 0x5d3a28
    for x in (-3.4, 3.4):
        S.box('timber', .34, 4.3, .34, (x, 0, 0), color=W), S.box('q-marble', .7, .8, .7, (x, 0, 0), color=0xb5b0a2)
        S.block(x, 0, .75, .75, 4.3)
    S.box('timber', 7.4, .34, .26, (0, 3.7, 0), color=W, skip=''), S.box('timber', 7., .16, .16, (0, 3.2, 0), color=W, skip='')
    S.box('timber', 7.8, .1, .9, (0, 4.3, 0), color=0x3d3a36, skip='', top=(1, .3))
    for s in (1, -1):
        with S.at(s * 3.2, 0, 0, s * -1.25 if s > 0 else 1.25):
            q = Part()
            m = 4 if S.far else 13
            for i in range(m):
                q.box(.09, 3., .07, (-s * (i + .5) * 2.9 / m, .15, 0), skip='tb')
            for y in (.35, 1.6, 2.9):
                q.box(2.9, .13, .11, (-s * 1.45, y, 0), skip='')
            S.put('timber', q, color=W)
            S.block(-s * 1.45, 0, 2.9, .16, 3.1)
    with S.at(5.4, 0, -.6):  # 堆拨
        S.box('brick', 3., 2.5, 2.6, skip='tb'), S.block(0, 0, 3., 2.6, 2.6)
        S.box('timber', 1., 2., .08, (.6, 0, 1.31), color=W), S.box('timber', .9, .8, .06, (-.7, .9, 1.31), color=0xcabf9f)
        with S.at(0, 2.45, 0):
            redress(S, lambda T: roof(T, 3.8, 3.4, 1.2, 'xie', over=.4, lite=True, ends=False), SWAP)
        S.box('timber', 1.6, .08, .1, (-.1, 1.3, 2.), color=W, skip='')
        for x in (-.7, -.2, .3):
            S.put('timber', Part().beam((x, 0, 2.1), (x, 2.7, 1.9), .05, .05), color=0x8a6a45), S.put('q-bronze', Part().lathe([(.05, 0), (.02, .3), (0, .34)], 5), (x, 2.68, 1.9))


M.add('万春亭', wanchun)
M.add('八角亭', ting, n=8, r=3.6, tile=GREENS, trim=YELLOWS)
M.add('圆亭', ting, n=24, r=3.2, tile=BLUES_, trim=YELLOWS)
M.add('白塔', dagoba)
M.add('圜丘坛', yuanqiu)
M.add('祈年殿', qinian)
M.add('皇穹宇清', huangqiong)
M.add('砖钟楼', zhonglou)
M.add('寺大殿', sidian)
M.add('永佑殿', sidian, words='永佑殿')
M.add('法轮殿', sidian, words='法轮殿', five=True)
M.add('万福阁', wanfu, None, wanfu_far)
M.add('辟雍', biyong)
M.add('琉璃坊', liulifang)
M.add('天主堂', nantang)
M.add('箭楼', jianlou)
M.add('正阳桥牌楼', zhengyangqiao)
M.add('三间牌楼', pai3)
M.add('匾履仁', bian('履仁'))
M.add('匾行义', bian('行义'))
M.add('匾大市街', bian('大市街'))
M.add('匾就日', bian('就日'))
M.add('匾瞻云', bian('瞻云'))
M.add('成贤街牌楼', chengxian)
M.add('戏园', xiyuan)
M.add('栅栏', zhalan)
pack(M)
M.save()
