"""清代北京（乾隆五十五年）的地标，写成 public/walk/marks/beijing-qing.bin；明代就有、样子没变的仍用 marks_beijing.py。
尺寸就是街景里的米：殿身按真人比例放大过，挤在缩小七倍的院子里，所以宽深都收窄了，间数、檐数、瓦色照实。
太和殿十一间、铜鼎十八、龟鹤各一对、日晷嘉量：《日下旧闻考》卷十一、《国朝宫史》卷十一；其余见 虹桥试做/圆明园/清代北京.md。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_qing_lib import *  # noqa: E402,F401,F403
from marks_qing_lib import _plain  # noqa: E402

M = Marks('beijing-qing', '清代北京地标', 'ming')
DECK = 8.35
BLUE, GREEN, WHITE, GREY = 0x1f3f6e, 0x25614a, 0xdcd6c7, 0x6d7273
UP = 3.3  # 三台一共多高


# ---------- 摆设 ----------
def ding():
    """铜鼎式香炉：三足双耳，重檐盖。"""
    p = Part().lathe([(.05, .42), (.30, .46), (.40, .62), (.42, .88), (.36, .98), (.44, 1.02), (.44, 1.08), (.0, 1.10)], 10)
    for i in range(3):
        a = i * 2.094
        p.beam((math.sin(a) * .34, 0, math.cos(a) * .34), (math.sin(a) * .26, .56, math.cos(a) * .26), .11, .11, skip='b')
    for s in (1, -1):
        p.box(.07, .34, .20, (s * .43, .98, 0))
    p.lathe([(.26, 1.10), (.26, 1.32), (.44, 1.36), (.20, 1.52), (.20, 1.66), (.32, 1.70), (.08, 1.86), (.10, 1.94), (0, 2.04)], 10)
    return p


def crane():
    """铜鹤，抬头张嘴，背上能开盖点香。"""
    c = Clay((-.35, -.62, 0), (.35, .62, 2.0), .026)
    for s in (1, -1):
        c.join(c.path([(s * .07, .02, .04), (s * .06, -.02, .45), (s * .07, .06, .8)], [.028, .024, .045], fine=3), .02)
        c.join(c.path([(s * .07, -.16, .03), (s * .07, .02, .05)], [.03, .03]), .02)
    c.join(c.egg((0, .08, .98), (.19, .36, .20)), .06)
    c.join(c.path([(0, -.18, 1.05), (0, -.34, 1.28), (0, -.26, 1.55), (0, -.33, 1.76)], [.11, .065, .05, .05], fine=4), .05)
    c.join(c.ball((0, -.36, 1.80), .072), .03)
    c.join(c.path([(0, -.40, 1.81), (0, -.60, 1.86)], [.03, .010]), .02)
    c.join(c.path([(0, .34, 1.0), (0, .56, .80)], [.12, .05]), .05)
    c.join(c.box((0, 0, .02), (.24, .34, .03), .01), .01)
    return part_of(thin(c.mesh('crane', 1), 900))


def turtle():
    """铜龟，昂着头。"""
    c = Clay((-.55, -.85, 0), (.55, .7, 1.0), .034)
    c.join(c.egg((0, .05, .34), (.40, .52, .27)), .05)
    for s in (1, -1):
        for y in (-.28, .38):
            c.join(c.path([(s * .25, y, .25), (s * .40, y - .06, .05)], [.12, .09]), .04)
    c.join(c.path([(0, -.38, .36), (0, -.60, .52), (0, -.68, .74)], [.13, .10, .10], fine=4), .05)
    c.join(c.egg((0, -.74, .80), (.10, .15, .10)), .04)
    c.join(c.path([(0, .5, .22), (.05, .66, .16)], [.05, .02]), .03)
    return part_of(thin(c.mesh('turtle', 1), 800))


def lion():
    """狮子：蹲坐，卷毛，前爪按球，坐在须弥座上。脸朝 -y。"""
    c = Clay((-.62, -.85, 0), (.62, .85, 1.85), .034)
    c.join(c.path([(0, .38, .34), (0, .22, .72), (0, -.06, 1.08)], [.40, .38, .34], fine=4))
    c.join(c.egg((0, -.24, 1.38), (.34, .34, .33)), .08)
    c.join(c.egg((0, -.50, 1.28), (.23, .20, .17)), .05)
    c.cut(c.path([(-.14, -.72, 1.21), (.14, -.72, 1.21)], [.035, .035]), .02)
    for s in (1, -1):
        c.join(c.path([(s * .22, -.22, .92), (s * .26, -.44, .48), (s * .26, -.50, .10)], [.17, .125, .12], fine=3), .05)
        c.join(c.egg((s * .26, -.58, .09), (.14, .18, .10)), .04)
        c.join(c.path([(s * .32, .34, .36), (s * .44, .02, .20), (s * .42, -.18, .09)], [.24, .17, .11], fine=3), .05)
        c.join(c.ball((s * .12, -.56, 1.45), .055), .02)
        c.join(c.path([(s * .26, -.18, 1.62), (s * .38, -.10, 1.60)], [.08, .05]), .03)
    rng = np.random.default_rng(9)
    for i in range(46):  # 一粒粒卷毛
        a, z = -1.2 + rng.random() * 5.5, .98 + rng.random() * .72
        r = .33 * math.sqrt(max(.05, 1 - ((z - 1.36) / .48) ** 2)) + .04
        c.join(c.ball((math.cos(a) * r, -.18 + math.sin(a) * r + .06, z), .075), .02)
    c.join(c.path([(0, .60, .3), (.04, .74, .72), (0, .62, 1.12)], [.12, .15, .05], fine=4), .05)
    c.join(c.ball((.27, -.60, .16), .17), .03)
    return part_of(thin(c.mesh('lion', 1), 2600))


def beast_pair(S, paint, x, color=None, k=1.35, seatc=MARBLE):
    for s in (1, -1):
        seat(S, 1.7, 2.1, .95, at=(s * x, 0), color=seatc, solid=False)
        S.block(s * x, 0, 1.9, 2.3, 3.)
        if S.far:
            S.box(paint, 1., 1.9, 1.3, (s * x, .95, 0), color=color, top=.6)
        else:
            S.put(paint, stamp('lion', lion), (s * x, .95, 0), scale=(-s * k, k, k), color=color)


def vat(S, x, z):
    """鎏金铜海：盛水防火。"""
    S.put('q-gilt', Part().lathe([(.30, .12), (.52, .30), (.62, .62), (.58, .92), (.66, 1.0), (.60, 1.02), (.5, .9), (0, .86)], 8 if S.far else 14), (x, 0, z))
    S.box('q-marble', .9, .14, .9, (x, 0, z), color=MARBLE)
    S.block(x, z, 1.2, 1.2, 1.05)


# ---------- 三台三殿 ----------
def terraces(S, rects, levels, high, inset, gaps):
    """几块拼成的几层白石台：叠着的地方不做栏杆。rects 是最上一层的 (x0, z0, x1, z1)；gaps 是台阶口。"""
    for q in range(levels):
        g = (levels - 1 - q) * inset
        box = [(a - g, b - g, c + g, d + g) for a, b, c, d in rects]
        y = q * high
        for i, (x0, z0, x1, z1) in enumerate(box):
            seat(S, x1 - x0 - .34, z1 - z0 - .34, high - i * .003, y, ((x0 + x1) / 2, (z0 + z1) / 2))
        shut = lambda i, x, z: any(k != i and o[0] - .1 < x < o[2] + .1 and o[1] - .1 < z < o[3] + .1 for k, o in enumerate(box)) or any(a < x < c and b < z < d for a, b, c, d in gaps)
        for i, (x0, z0, x1, z1) in enumerate(box):
            e = .10
            for a, b in (((x0 + e, z1 - e), (x1 - e, z1 - e)), ((x1 - e, z1 - e), (x1 - e, z0 + e)), ((x1 - e, z0 + e), (x0 + e, z0 + e)), ((x0 + e, z0 + e), (x0 + e, z1 - e))):
                n = max(2, int(math.dist(a, b) / .1))
                run = None
                for k in range(n + 1):
                    t = k / n
                    x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
                    off = shut(i, x, z)
                    if not off and run is None:
                        run = (x, z)
                    if run is not None and (off or k == n):
                        fence(S, run, (x, z), y + high, heads=1, gap=1.75)
                        run = None


def santai(S):
    """三台：工字形三层汉白玉台基，前头带月台。"""
    A1, A2, B, C = (-19, 2.4, 19, 16.8), (-12.5, 16., 12.5, 19.2), (-8.5, -4.2, 8.5, 3.2), (-14.5, -12.4, 14.5, -3.8)
    front, back, run = 19.2, -12.4, 5.2
    gaps = [(-2.75, 18., 2.75, 30), (-9.4, 18, -6.2, 30), (6.2, 18, 9.4, 30), (-2.3, -30, 2.3, -11), (17.5, 8., 30, 10.6), (-30, 8., -17.5, 10.6)]
    terraces(S, [A1, A2, B, C], 3, UP / 3, 1.2, gaps)
    steps(S, 0, front, 4.6, UP, run, carved_=1.9)
    for s in (1, -1):
        steps(S, s * 7.8, front, 2.4, UP, run)
        steps(S, s * 19, 9.3, 1.8, UP, run - .6, turn=s * math.pi / 2)
    steps(S, 0, back, 3.7, UP, run, turn=math.pi, carved_=1.5)
    # 十八只铜鼎，分在各层
    if not S.far:
        d = stamp('ding', ding)
        spots = [(s * x, y, z) for s in (1, -1) for x, y, z in ((4.1, UP, 18.3), (11.2, UP, 18.3), (15.6, UP, 15.9), (4.1, UP / 3 * 2, 19.95), (11.2, UP / 3 * 2, 19.95), (4.1, UP / 3, 21.1), (11.2, UP / 3, 21.1), (17.6, UP / 3 * 2, 17.5), (18.8, UP / 3, 18.6))]
        for x, y, z in spots:
            S.put('q-bronze', d, (x, y, z), scale=(.62, .72, .62))
            S.block(x, z, .6, .6, y + 1.4, y)
        for s in (1, -1):  # 龟、鹤各一对
            for part, z, k in ((crane, 17.4, 1.05), (turtle, 16.4, 1.)):
                x = s * (7.2 if part is crane else 9.6)
                S.box('q-marble', .7, .30, .9, (x, UP, z), color=MARBLE)
                S.put('q-bronze', stamp(part.__name__, part), (x, UP + .30, z), scale=(k * .8, k * .8, k * .8))
                S.block(x, z, .8, 1., UP + 1.6, UP)
        # 东日晷、西嘉量
        x, z = 14., 17.2 - 2.2
        S.put('q-marble', Part().box(1., .22, 1.).box(.34, 1.0, .34, (0, .22, 0), None, 'b', bottom=(1.4, 1.4), top=1.3), (x, UP, z), color=MARBLE)
        S.put('q-marble', Part().lathe([(.46, -.05), (.46, .05), (0, .05)], 20).lathe([(0, -.05), (.46, -.05)], 20), (x, UP + 1.62, z), spin('x', .87), color=MARBLE)
        S.put('q-bronze', Part().beam((0, -.35, 0), (0, .35, 0), .03, .03), (x, UP + 1.62, z), spin('x', .87))
        S.block(x, z, 1., 1., UP + 1.9, UP)
        S.put('q-marble', Part().box(1.1, .3, 1.1).box(.8, .5, .8, (0, .3, 0)).box(1.1, .12, 1.1, (0, .8, 0)), (-x, UP, z), color=MARBLE)
        for sx in (1, -1):
            for sz in (1, -1):
                S.box('q-marble', .14, .8, .14, (-x + sx * .42, UP + .92, z + sz * .42), color=MARBLE)
        S.put('q-bronze', Part().box(.42, .5, .42), (-x, UP + .92, z))
        with S.at(-x, UP + 1.72, z):
            redress(S, lambda T: roof(T, 1.5, 1.5, .62, 'xie', over=.3, solid=False, lite=True, ends=False, **GOLD), SWAP)
        S.block(-x, z, 1.2, 1.2, UP + 2.2, UP)
        for s in (1, -1):
            for x, z in ((17.6, 13.2), (17.6, 5.)):
                with S.at(s * x, UP, z):
                    vat(S, 0, 0)


def throne(S, w, d, h, tall, recess):
    """太和殿里头：金砖地、六根沥粉金龙柱、七层高台上的宝座和屏风、井口天花、藻井。"""
    z0 = -d / 2 + .6
    in_w, in_d = w - .8, d - recess - .7
    mid = (-recess) / 2
    S.put('q-marble', Part().quad((-in_w / 2, .015, d / 2 - recess), (in_w / 2, .015, d / 2 - recess), (in_w / 2, .015, z0), (-in_w / 2, .015, z0)), color=0x5b5852)
    v0, v1 = V('ceil')
    nx, nz = round(in_w / 1.05), round(in_d / 1.05)
    p = Part()
    for i in range(nx):
        for j in range(nz):
            x0, x1 = -in_w / 2 + in_w * i / nx, -in_w / 2 + in_w * (i + 1) / nx
            z, z1 = mid - in_d / 2 + in_d * j / nz, mid - in_d / 2 + in_d * (j + 1) / nz
            if abs((x0 + x1) / 2) < 1.7 and abs((z + z1) / 2 + .4) < 1.7:
                continue
            p.quad((x0, h - .06, z), (x1, h - .06, z), (x1, h - .06, z1), (x0, h - .06, z1), [(0, v0), (.25, v0), (.25, v1), (0, v1)])
    S.put('q-paint', p)
    with S.at(0, h - .1, -.4):  # 藻井：上圆下方，正中一条龙衔着轩辕镜
        for r0, r1, y0, y1, n in ((2.3, 1.7, 0, .5, 4), (1.7, 1.3, .5, .9, 8), (1.3, .7, .9, 1.35, 20)):
            S.put('q-gilt' if n == 8 else 'q-paint', Part().lathe([(r0, y0), (r1, y1)][::-1], n, math.pi / 4 if n == 4 else 0, math.pi / 4 + 2 * math.pi if n == 4 else 2 * math.pi) if n == 8 else cell(Part().lathe([(r0, y0), (r1, y1)][::-1], n, math.pi / 4 if n == 4 else 0, math.pi / 4 + 2 * math.pi if n == 4 else 2 * math.pi), 'green'))
        S.put('q-gilt', Part().lathe([(0, 1.30), (.72, 1.36)], 20).lathe([(0, .35), (.14, .42), (.17, .55), (.10, .68), (.06, 1.3)], 12))
    ys = [0, .28, .56, .84]
    for i in range(3):
        a = 5.4 - i * .5
        S.box('q-gilt', a, .06, 3.0 - i * .4, (0, ys[i + 1] - .06, z0 + 1.7 - i * .18))
        S.box('q-lacquer', a - .06, .24, 2.95 - i * .4, (0, ys[i], z0 + 1.7 - i * .18))
        S.block(0, z0 + 1.7 - i * .18, a, 3.0 - i * .4, ys[i + 1])
    q = z0 + 1.1
    for i in range(7):  # 屏风七扇
        a = (i - 3) * .19
        x, z = math.sin(a) * 3.0, q - .15 - (1 - math.cos(a)) * -1.6
        tall_ = 2.6 - abs(i - 3) * .22
        S.box('q-gilt', .56, tall_, .10, (x, .84, z), -a)
        S.put('q-paint', Part().quad((-.23, .2, .055), (.23, .2, .055), (.23, tall_ - .2, .055), (-.23, tall_ - .2, .055), [(.03, v0 + .02), (.22, v0 + .02), (.22, v1 - .02), (.03, v1 - .02)]), (x, .84, z), -a)
    S.block(0, q - .15, 4., .3, 3.4)
    t = Part().box(1.15, .12, .85, (0, .42, 0)).box(1.2, .1, .9, (0, .05, 0)).box(1.0, .34, .7, (0, .1, 0)).beam((-.52, .5, -.35), (-.52, 1.15, -.42), .1, .1).beam((.52, .5, -.35), (.52, 1.15, -.42), .1, .1)
    for i in range(9):  # 椅圈
        a = math.pi * i / 8
        b = math.pi * (i + 1) / 8
        if i < 8:
            t.beam((math.cos(a) * .58, .95 + math.sin(a) * .35, .3 - math.sin(a) * .75), (math.cos(b) * .58, .95 + math.sin(b) * .35, .3 - math.sin(b) * .75), .10, .10)
    t.box(.34, 1.0, .08, (0, .54, -.42)).box(.7, .1, .4, (0, 0, .75))
    S.put('q-gilt', t, (0, .84, q + .75))
    S.box('q-lacquer', 1.0, .08, .7, (0, .84 + .54, q + .75))
    S.block(0, q + .75, 1.2, .9, 2.)
    for s in (1, -1):
        for x, z in ((3.4, q + .4), (3.4, q + 2.6), (3.4, d / 2 - recess - .9)):  # 六根金柱
            S.put('q-gilt', pillar(), (s * x, 0, z), scale=(.30, h - .1, .30)).put('q-marble', foot(), (s * x, 0, z), scale=(.30, 1, .30), color=MARBLE)
            S.block(s * x, z, .55, .55, h)
        for x in (7., 10.6, 13.8):
            for z in (q + .8, d / 2 - recess - .9):
                S.put('q-lacquer', pillar(), (s * x, 0, z), scale=(.27, h - .1, .27)).put('q-marble', foot(), (s * x, 0, z), scale=(.27, 1, .27), color=MARBLE)
                S.block(s * x, z, .5, .5, h)
        S.put('q-bronze', stamp('ding', ding), (s * 1.9, 0, z0 + 4.0), scale=(.45, .55, .45))
        S.block(s * 1.9, z0 + 4., .4, .4, 1.1)
    for s in (1, -1):
        S.lamp(s * 9, 3.2, 0)


def taihe(S):
    """太和殿：面阔十一间，重檐庑殿顶。"""
    qhall(S, 33, 9.6, 4.9, 11, 5, 'hip', 2, over=2.1, front='wd', back='r', side='r', recess=1.7, rise=5.6, inn=1.8, band=.5, name='太和殿', open_=3, inside=throne, pin=.29, mid=1.45)
    if not S.far:
        for s in (1, -1):
            S.lamp(s * 6, 3.4, 5.4)


def zhonghe(S):
    """中和殿：方殿，单檐攒尖，鎏金宝顶，四面都是隔扇。"""
    qhall(S, 5., 5., 3.4, 3, 3, 'tent', 1, over=1.15, front='d', back='d', side='d', rise=3.0, dh=.55, step=.5, k=.8, pin=.19, mid=1.25)
    plaque(S, '中和殿', 2.95, 3.0, 1.0)


def baohe(S):
    """保和殿：九间，重檐歇山。"""
    qhall(S, 24.4, 5.8, 3.9, 9, 3, 'xie', 2, over=1.6, front='wd', back='wd', side='r', rise=4.0, inn=1.35, band=.4, dh=.6, step=.62, k=.86, name='保和殿', pin=.23)


def taihemen(S):
    """太和门：九间重檐歇山的门殿，当中三间能穿过去；门前一对铜狮。"""
    y = 1.2
    seat(S, 27.6, 10., y)
    for s in (1, -1):
        steps(S, 0, s * 5.15, 4.2, y, 2.2, turn=0 if s > 0 else math.pi, carved_=1.7)
        for x in (-8.4, 8.4):
            steps(S, x, s * 5.15, 2.4, y, 2.2, turn=0 if s > 0 else math.pi)
        cut = [-13.7, -9.9, None, -6.9, -2.4, None, 2.4, 6.9, None, 9.9, 13.7]
        for a, b in ((-13.7, -9.95), (-6.85, -2.5), (2.5, 6.85), (9.95, 13.7)):
            fence(S, (a, s * 4.95) if s > 0 else (b, s * 4.95), (b, s * 4.95) if s > 0 else (a, s * 4.95), y, heads=1)
        fence(S, (s * 13.7, s * 4.95), (s * 13.7, -s * 4.95), y, heads=1)
        del cut
    with S.at(0, y, 0):
        qhall(S, 24, 6.6, 4.2, 9, 3, 'xie', 2, over=1.8, front='o', back='o', side='r', rise=4.3, inn=1.45, band=.42, dh=.62, step=.62, k=.9, name='太和门', pin=.25)
        X = bays(24, 9)
        for i in range(9):  # 当中一道门墙，中间三间敞着
            a, b = X[i], X[i + 1]
            if 3 <= i <= 5:
                for s in (1, -1):
                    S.box('q-lacquer', .10, 3., (b - a) * .45, ((a + b) / 2 + s * ((b - a) / 2 - .2), 0, -(b - a) * .24))
                S.box('q-lacquer', b - a, .5, .2, ((a + b) / 2, 2.95, 0), skip='')
            else:
                S.box('q-lacquer', b - a, 3.4, .3, ((a + b) / 2, 0, 0))
                S.block((a + b) / 2, 0, b - a, .4, 3.6)
            S.block(X[i], 0, .4, .4, 4)
        S.block(0, 0, 24, 6.6, 9., 4.4)
        for x in (-6, 0, 6):
            S.lamp(x, 3.4, 2.6)
    with S.at(0, 0, 10.6):
        beast_pair(S, 'q-bronze', 7.6)


def wing(S, w, d, h, n, y=.9, floors=1, name=None, inside=False):
    """两厢的楼阁、庑房：体仁阁、弘义阁上下两层。"""
    seat(S, w + 1.6, d + 1.4, y)
    steps(S, 0, d / 2 + .85, 2.6, y, 1.6)
    with S.at(0, y, 0):
        if floors == 1:
            qhall(S, w, d, h, n, 1, 'xie', 1, over=1.2, front='wd', rise=2., dh=.4, step=.7, k=.72, pin=.17, mid=1.1, name=name, lite=True)
            return
        qhall(S, w, d, h, n, 2, 'xie', 1, over=1.2, front='wd', side='r', rise=1.1, dh=.42, step=.7, k=.72, pin=.18, mid=1.1, lite=True)
    # 上一层
    with S.at(0, y + h + .9, 0):
        S.box('q-lacquer', w - .4, .5, d - .4, (0, -.4, 0), skip='tb')
        qhall(S, w - .8, d - .7, h * .8, n, 2, 'hip', 1, over=1.35, front='w', side='r', rise=2.3, dh=.45, step=.66, k=.72, pin=.17, mid=1.1, name=name, lite=True)
        if not S.far:
            for s in (1, -1):
                fence(S, (-w / 2 - .2, s * (d / 2 + .35)), (w / 2 + .2, s * (d / 2 + .35)), .05, gap=1.6, color=0x8c2a1c, solid=False, paint='q-lacquer')


def tiren(S):
    """体仁阁、弘义阁：九间两层，黄瓦庑殿顶。"""
    wing(S, 16.4, 3.6, 2.7, 9, floors=2)


# ---------- 门 ----------
def lou9(S):
    """九间重檐歇山的城楼（天安门、端门）。立在城台顶上。"""
    with S.at(0, DECK, 0):
        qhall(S, 32, 7.4, 4.6, 9, 3, 'xie', 2, over=1.9, front='wd', back='wd', side='d', recess=1.2, rise=4.7, inn=1.6, band=.5, dh=.68, step=.7, pin=.27)
        if not S.far:
            for x in np.linspace(-12.4, 12.4, 8):
                S.put('timber', Part().lathe([(.10, -.1), (.20, 0), (.46, .24), (.46, .62), (.20, .86), (.10, .94)], 12), (x, 2.3, 4.3), color=0xb3281a)
                S.put('q-gilt', Part().lathe([(.21, -.03), (.21, .03)], 12).lathe([(.21, .83), (.21, .89)], 12).lathe([(.03, -.55), (.07, -.1)], 6), (x, 2.3, 4.3))
        for x in (-12, -4, 4, 12):
            S.lamp(x, 3., 5.)


def cap_rail(S, wide, deep=11.):
    """城台顶上一圈黄琉璃压顶的女儿墙，南面一排白石栏杆。"""
    e = deep / 2 - .1
    fence(S, (-wide / 2 + .2, e), (wide / 2 - .2, e), DECK)
    fence(S, (wide / 2 - 3.8, -e), (-wide / 2 + 3.8, -e), DECK)


def tianan(S):
    """天安门的城台：五个门洞，红墙白石座。"""
    coat_wall(S, 5, 45.4)
    cap_rail(S, 45.4)
    with S.at(0, DECK, 0):
        plaque(S, '天安门', 7.0, 4.55, 1.5)
    with S.at(0, 0, 11.5):
        beast_pair(S, 'q-marble', 14.6, MARBLE, 1.5)


def duanmen(S):
    """端门：和天安门一样的城台城楼，立在天安门和午门之间。"""
    gatebody(S, 5, 42., 'palace', 'brick', True, gold=True)
    coat_wall(S, 5, 42.)
    cap_rail(S, 42.)
    with S.at(0, DECK, 0):
        plaque(S, '端门', 7.0, 4.55, 1.5)


def daqing(S):
    """大清门：皇城最南一道门，单檐歇山，三个券门。「正中为阙三」（《国朝宫史》卷十一），尺寸是示意。"""
    P, clear, wide, deep, H = 4.4, 4.8, 25., 8., 6.4
    span = 3 * P + 2 * 2.6
    side = (wide - span) / 2
    coat_wall(S, 3, wide, deep, clear, P, H)
    for x, w in ((-span / 2 - side / 2, side), (-P / 2 - 1.3, 2.6), (P / 2 + 1.3, 2.6), (span / 2 + side / 2, side)):
        S.box('q-wall', w, clear, deep, (x, 0, 0), skip='tb')
        S.block(x, 0, w, deep, H)
    for cx in (-P - 2.6, 0, P + 2.6):
        S.block(cx, 0, P, deep, H, clear)
        half, spring, n = P / 2, clear - P / 2, 6 if S.far else 16
        v = Part()
        for k in range(n):
            (x0, y0), (x1, y1) = ((math.cos(a) * half, spring + math.sin(a) * half) for a in (math.pi * k / n, math.pi * (k + 1) / n))
            v.quad((x0, y0, -deep / 2), (x0, y0, deep / 2), (x1, y1, deep / 2), (x1, y1, -deep / 2))
        S.put('brick', v, (cx, 0, 0))
        if S.far:
            continue
        for s in (1, -1):
            S.box('q-lacquer', .12, 3.6, 1.9, (cx + s * (P / 2 - .12), .1, -1.2))
            stud = Part()
            for r in range(9):
                for c in range(5):
                    stud.add(Part().lathe([(.075, 0), (.05, .05), (0, .07)], 6), spin('z', s * math.pi / 2), (cx + s * (P / 2 - .19), .36 + r * .38, -1.2 + (c - 2) * .36))
            S.put('q-gilt', stud)
    X = bays(wide, 7)
    Z = bays(deep, 2)
    for xs, off, turn in ((X, deep / 2, 0), (Z, wide / 2, math.pi / 2), (X, deep / 2, math.pi), (Z, wide / 2, -math.pi / 2)):
        beams(S, xs, off, H + .1, turn, .9, small=False, over=.12)
        dou(S, xs, off, H + .1, turn, .7, .7)
    S.box('q-lacquer', wide - .1, .7, deep - .1, (0, H + .1, 0), skip='tb')
    with S.at(0, H + .76, 0):
        redress(S, lambda T: roof(T, wide + 3.4, deep + 3.4, 4.3, 'xie', over=1.7, **GOLD), SWAP)
    plaque(S, '大清门', H - 1.7, deep / 2 + .16, 1.2, flat=True)
    with S.at(0, 0, deep / 2 + 3.4):
        beast_pair(S, 'q-marble', 11.4, MARBLE, 1.3)


def wumen(S):
    """午门正楼：九间，重檐庑殿。"""
    coat_wall(S, 3, 31.4)
    with S.at(0, DECK, 0):
        qhall(S, 25.6, 7.4, 4.7, 9, 3, 'hip', 2, over=2., front='wd', back='wd', side='r', recess=1.2, rise=5., inn=1.6, band=.5, dh=.68, step=.7, pin=.26, name='午门')
        for s in (1, -1):
            fence(S, (s * 15.5, -s * 5.35), (s * 15.5, s * 5.35), 0)


def shenwu(S):
    """神武门城楼：五间带周围廊，重檐庑殿。"""
    coat_wall(S, 1, 17.4)
    with S.at(0, DECK, 0):
        qhall(S, 14.6, 6.6, 3.9, 7, 3, 'hip', 2, over=1.7, front='wd', back='wd', side='d', recess=1., rise=4., inn=1.4, band=.42, dh=.6, step=.62, pin=.23, k=.9, name='神武门')


# ---------- 地面 ----------
def gongdi(S):
    """紫禁城里的铺地：满铺城砖，中轴一条白石御路。原点在 (3463, 3400)。"""
    flags(S, 103.4, 133.2)
    Z = lambda y: (y - 3400) / 7
    for a, b in ((Z(3880) - 6, Z(3700) + 8.4), (Z(3700) - 8, Z(3405) + 24.8)):
        road(S, 3.4, a - b, at=(0, (a + b) / 2))
        for s in (1, -1):
            road(S, 1.2, a - b, at=(s * 7.8, (a + b) / 2), side=False)
    road(S, 2.4, Z(3257) - Z(3192) - 7, at=(0, (Z(3257) + Z(3192)) / 2 + .5))


def waidi(S):
    """午门外到端门、天安门：砖地和御路。原点在 (3463, 4180)。"""
    Z = lambda y: (y - 4180) / 7
    a, b = Z(3881) + 5.6, Z(4472) - 5.6
    flags(S, 38., b - a, at=(0, (a + b) / 2))
    for p, q in ((a, Z(4265) - 5.6), (Z(4265) + 5.6, b)):
        road(S, 3.4, q - p, at=(0, (p + q) / 2))


def qianbu(S):
    """天安门外到大清门：砖地、御路。原点在 (3463, 4917)。"""
    flags(S, 25., 62., at=(0, -1.))
    road(S, 3.6, 62., at=(0, -1.))
    for s in (1, -1):
        road(S, 1.3, 62., at=(s * 5.4, -1.), side=False)


def carved_post():
    """望柱：柱身起线，柱头是火焰纹的（二十四气头），一圈圈往上旋。"""
    p = Part().box(.21, .86, .21, skip='bt').box(.25, .07, .25, (0, .78, 0), skip='b').box(.13, .5, .225, (0, .2, 0), skip='tb')
    return p.lathe([(.085, .86), (.135, .92), (.10, .98), (.14, 1.08), (.12, 1.26), (0, 1.42)], 7)


def carved_panel():
    """栏板：扶手起圆，下面荷叶净瓶三个，面枋上两块海棠池子。宽 1，要自己拉长。"""
    p = Part().box(1, .07, .17, (0, .755, 0), skip='lr').box(1, .06, .13, (0, .695, 0), skip='lr').box(1, .42, .10, (0, .02, 0), skip='lrb')
    for x in (-.30, 0, .30):
        p.box(.06, .10, .07, (x, .44, 0), None, 'tb', bottom=(1.9, 1.1), top=(.8, 1)).box(.05, .155, .07, (x, .54, 0), None, 'tb', bottom=(.8, 1), top=(3.2, 1.25))
    for f in (1, -1):
        for a, b, w, h in ((0, .07, .84, .032), (0, .36, .84, .032), (-.41, .07, .024, .32), (.41, .07, .024, .32), (0, .17, .42, .13)):
            p.box(w, h, .035, (a, b, f * .055), skip='klr' if f > 0 else 'flr')
    return p


def bent(part, rise):
    """顺着桥面的弧抬起来。"""
    q = Part()
    q.v, q.f, q.t = [(x, y + rise(z), z) for x, y, z in part.v], part.f, part.t
    return q


def moved(part, at, turn=0., wide=1.):
    m = Y(turn)
    q = Part()
    q.v, q.f, q.t = [tuple(m @ np.array((x * wide, y, z)) + np.array(at)) for x, y, z in part.v], part.f, part.t
    return q


def jinshui(S):
    """外金水桥：天安门前并排五座，外侧太庙、社稷坛门前各一座。三孔的拱桥，这里各画一孔。桥面是大块石板，栏杆雕火焰纹望柱、荷叶净瓶（样子照今存，尺寸缩小）。"""
    half, high, run = 2.6, 1.25, 4.2
    end = half + run
    L = 25.4
    rise = lambda z: high * max(0., 1 - (abs(z) / end) ** 1.9)
    S.box('water', 2 * L, .06, 2 * half, (0, .03, 0))
    row = [(0, 4.8), (7.3, 4.0), (-7.3, 4.0), (13.9, 3.4), (-13.9, 3.4), (21.2, 3.0), (-21.2, 3.0)]
    edges = sorted((x - w / 2, x + w / 2) for x, w in row)
    for s in (1, -1):
        S.box('q-marble', 2 * L + .6, .34, .5, (0, 0, s * (half + .22)), color=0xcfcabd)
        S.box('q-marble', .5, .34, 2 * half, (s * (L + .05), 0, 0), color=0xcfcabd)
        S.block(s * L, 0, .5, 2 * half, 1.1)
        at = -L
        for a, b in [*edges, (L, None)]:
            if a - at > .5:
                fence(S, (at, s * (half + .22)), (a - .1, s * (half + .22)), .34, 1.3, color=0xdcd8cc)
            at = (b or 0) + .1
    rng = np.random.default_rng(1690)
    tones = [0xc3beb0, 0xb3ada0, 0xcfcabc, 0xa8a296]
    n = 6 if S.far else 14
    zs = np.linspace(-end, end, n + 1)
    for x, w in row:
        with S.at(x, 0, 0):
            arch = [(math.cos(t) * 1.75, .03 + math.sin(t) * .92) for t in np.linspace(0, math.pi, 5 if S.far else 13)]
            for s in (1, -1):  # 桥身两面，留出拱洞；拱圈一道凸边
                p, ring = Part(), Part()
                for (a0, b0), (a1, b1) in zip(arch, arch[1:]):
                    q = [(a0, b0), (a0, rise(a0)), (a1, rise(a1)), (a1, b1)]
                    p.face([(s * w / 2, b, a) for a, b in (q if s < 0 else q[::-1])], [(0, 0)] * 4)
                    k = 1.17
                    q = [(a0, b0), (a0 * k, .03 + (b0 - .03) * k), (a1 * k, .03 + (b1 - .03) * k), (a1, b1)]
                    ring.face([(s * (w / 2 + .05), min(b, rise(a) - .02), a) for a, b in (q if s < 0 else q[::-1])], [(0, 0)] * 4)
                for a, b in zip(zs, zs[1:]):
                    for lo, hi in ((max(a, 1.75), b), (a, min(b, -1.75))):
                        if hi - lo > .02:
                            q = [(lo, 0), (lo, rise(lo)), (hi, rise(hi)), (hi, 0)]
                            p.face([(s * w / 2, b1, a1) for a1, b1 in (q if s < 0 else q[::-1])], [(0, 0)] * 4)
                S.put('q-marble', p, color=0xd2cdc0)
                if not S.far:
                    S.put('q-marble', ring, color=0xb9b3a5)
            v = Part()
            for (a0, b0), (a1, b1) in zip(arch, arch[1:]):
                v.quad((-w / 2, b0, a0), (w / 2, b0, a0), (w / 2, b1, a1), (-w / 2, b1, a1))
            S.put('q-marble', v, color=0x9c968a)
            # 桥面：一排排大石板，当中一溜宽，两边窄，错开缝
            bags = [Part() for _ in tones]
            for i, (a, b) in enumerate(zip(zs, zs[1:])):
                cuts = [-w / 2, w / 2] if S.far else [-w / 2, -w * .21, w * .21, w / 2] if i % 2 else [-w / 2, -w * .30, w * .16, w / 2]
                for c, d in zip(cuts, cuts[1:]):
                    g = 0 if S.far else .009
                    bags[rng.integers(4)].quad((c + g, rise(b - g) + .012, b - g), (d - g, rise(b - g) + .012, b - g), (d - g, rise(a + g) + .012, a + g), (c + g, rise(a + g) + .012, a + g))
            for b, c in zip(bags, tones):
                if b.f:
                    S.put('q-marble', b, color=c)
            under = Part()
            for a, b in zip(zs, zs[1:]):
                under.quad((-w / 2, rise(b), b), (w / 2, rise(b), b), (w / 2, rise(a), a), (-w / 2, rise(a), a))
            S.put('q-marble', under, color=0x6a655a)
            for s in (1, -1):
                X = s * (w / 2 - .14)
                if S.far:
                    r = Part()
                    for a, b in zip(zs, zs[1:]):
                        r.quad((X, rise(a), a), (X, rise(b), b), (X, rise(b) + .8, b), (X, rise(a) + .8, a)).quad((X, rise(b), b), (X, rise(a), a), (X, rise(a) + .8, a), (X, rise(b) + .8, b))
                    S.put('q-marble', r, color=0xdcd8cc)
                    continue
                m = 8
                qs = np.linspace(-end + .15, end - .15, m + 1)
                for a in qs:
                    S.put('q-marble', stamp('cpost', carved_post), (X, rise(a), a), color=0xe2ded2)
                for i, (a, b) in enumerate(zip(qs, qs[1:])):
                    S.put('q-marble', stamp(f'cpanel{i}', lambda: bent(moved(carved_panel(), (0, 0, (a + b) / 2), math.pi / 2, b - a - .2), rise)), (X, 0, 0), color=0xe2ded2)
                for f in (1, -1):  # 抱鼓石
                    z0, z1 = f * (end - .05), f * (end + .55)
                    side = [(z0, 0), (z1, 0), (z1, .16), (f * (end + .38), .22), (f * (end + .22), .50), (z0, .62)]
                    drum = Part()
                    for g in (1, -1):
                        q = [(X + g * .08, b1, a1) for a1, b1 in side]
                        drum.face(q if g * f < 0 else q[::-1], [(0, 0)] * 6)
                    for (a0, b0), (a1, b1) in zip(side[1:], side[2:]):
                        q = [(X - .08, b0, a0), (X + .08, b0, a0), (X + .08, b1, a1), (X - .08, b1, a1)]
                        drum.face(q if f > 0 else q[::-1], [(0, 0)] * 4)
                    S.put('q-marble', drum, color=0xe2ded2)
            for a, b in zip(*(lambda k: (k, k[1:]))(np.linspace(-end, end, 29))):  # 走得上去：一段段平台，够细
                S.block(0, (a + b) / 2, w, b - a, rise((a + b) / 2))
            for s in (1, -1):
                S.block(s * (w / 2 - .14), 0, .2, 2 * end, high + .9)


M.add('三台', santai)
M.add('太和殿', taihe)
M.add('中和殿', zhonghe)
M.add('保和殿', baohe)
M.add('太和门', taihemen)
M.add('体仁阁', tiren)
M.add('九间楼', lou9)
M.add('天安门台', tianan)
M.add('金水桥清', jinshui)
M.add('端门台', duanmen)
M.add('大清门', daqing)
M.add('午门楼', wumen)
M.add('神武门楼', shenwu)
M.add('宫院砖地', gongdi)
M.add('端门砖地', waidi)
M.add('御街砖地', qianbu)
pack(M)
M.save()
