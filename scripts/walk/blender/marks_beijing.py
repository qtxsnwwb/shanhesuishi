"""北京的地标：天坛（圜丘、皇穹宇、大享殿、丹陛桥）、钟鼓楼、角楼、午门、承天门、金水桥、华表。
圜丘：《大明会典》，1530 年三层青琉璃坛；大享殿：1545 年，三重檐瓦色上青中黄下绿（1752 年才改成全青）；
鼓楼、角楼、午门：今存建筑的尺寸，按街景缩小；钟楼明代木楼已毁，样子是示意。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_late_lib import *  # noqa: E402,F401,F403
from marks_late_lib import _plain  # noqa: E402

M = Marks('beijing', '北京地标', 'ming')
BLUE, YELLOW, GREEN, WHITE = 0x274a70, 0xa87a2e, 0x2b5b41, 0xdcd6c7
GOLD = dict(tile='gold', trim='gold')
GREY = dict(tile='tile', trim='pot', tcolor=GREEN)
DECK = 8.35
once(('dou', 'ming'), lambda: cluster_lite('ming'))  # 明代斗拱小而密，又都在高处，用简的那种省面
CROSS = [(q * math.pi / 2) for q in range(4)]


# ---------- 天坛 ----------
BLUES = [0x274a70, 0x2d5480, 0x21405f, 0x305c80, 0x25506b]
WHITES = [0xdcd6c7, 0xd2cbba, 0xe4dfd2, 0xcac3b2, 0xd9d1bf]


def paved(S, paint, r, h, y, tones, r_in, n, nine=False):
    """圆台一层：一块块铺出来的坛面和坛壁，每块颜色略有深浅。r_in 是上一层压住的地方；n 是一圈几块。"""
    ring_block(S, r, y + h, y, 8)
    if S.far:
        S.put(paint, Part().lathe([(r, 0), (r, h), (max(.01, r_in - .2), h)], 24), (0, y, 0), color=tones[0])
        return
    rng = np.random.default_rng(int(r * 10))
    bags = [Part() for _ in tones]
    q3 = lambda rr, yy, t: (math.sin(t) * rr, y + yy, math.cos(t) * rr)
    rows = max(1, round((r + .1 - r_in) / 1.2))
    for k in range(rows):  # 坛面，从外往里
        a, b = r + .1 + (r_in - r - .1) * k / rows, r + .1 + (r_in - r - .1) * (k + 1) / rows
        m = max(9, round(n * a / r / 9) * 9) if nine else max(8, round(n * a / r))
        for i in range(m):
            t0, t1 = 2 * math.pi * i / m, 2 * math.pi * (i + 1) / m
            p = bags[rng.integers(len(tones))]
            if b < .05:
                p.face([q3(a, h, t0), q3(a, h, t1), (0, y + h, 0)], [(0, 0)] * 3)
            else:
                p.quad(q3(a, h, t0), q3(a, h, t1), q3(b, h, t1), q3(b, h, t0))
    prof = [(r + .10, 0), (r + .10, h * .16), (r, h * .24), (r, h * .74), (r + .10, h * .84), (r + .10, h)]
    m = n
    for j, ((r0, y0), (r1, y1)) in enumerate(zip(prof, prof[1:])):  # 坛壁
        for i in range(m):
            t0, t1 = 2 * math.pi * (i + j % 2 / 2) / m, 2 * math.pi * (i + 1 + j % 2 / 2) / m
            bags[rng.integers(len(tones))].quad(q3(r0, y0, t0), q3(r0, y0, t1), q3(r1, y1, t1), q3(r1, y1, t0))
    for p, tone in zip(bags, tones):
        S.put(paint, p, color=tone)


def lingxing(S, wide=2.6, high=3.4):
    """棂星门：两根石柱、一道横枋，柱头插云板。"""
    for s in (1, -1):
        S.put('tint', Part().lathe([(.2, 0), (.18, high), (.26, high + .1), (.26, high + .22), (0, high + .5)], 4 if S.far else 8), (s * wide / 2, 0, 0), color=WHITE)
        if not S.far:
            S.box('tint', .7, 1.0, .5, (s * wide / 2, 0, 0), color=WHITE)
        S.block(s * wide / 2, 0, .7, .5, high)
        if not S.far:
            S.put('tint', Part().slab([(0, 0), (.62, .05), (.72, .3), (.45, .36), (.35, .52), (0, .5)], .1), (s * wide / 2, high - .7, 0), 0 if s > 0 else math.pi, color=WHITE)
    S.box('tint', wide, .34, .26, (0, high - 1.0, 0), color=WHITE, skip='')
    if not S.far:
        S.box('tint', wide * .5, .3, .2, (0, high - .62, 0), color=WHITE, skip='')


def yuanqiu(S):
    """三层圆坛，青琉璃的坛面和栏板，四面各有九级白石台阶。外面一圈矮墙，四面开门。"""
    y = 0.
    for r, h, inn in ((19.2, 2.59, 14.3), (14.4, 2.59, 9.3), (9.45, 2.88, 0)):
        paved(S, 'pot', r, h, y, BLUES, inn, 54, True)
        S.put('tint', Part().lathe([(r + .14, 0), (r + .14, .3), (r + .02, .34)], 20 if S.far else 64), (0, y, 0), color=WHITE)
        if not S.far or r > 19:
            ring_rail(S, r - .25, y + h, [(a, 1.75) for a in CROSS], 24, BLUE, 'pot', 3.)
        for a in CROSS:
            with S.at(0, 0, 0, a):
                stairs(S, 0, r - .05, 3., h, 2.9, low=y, color=WHITE, paint='tint', n=9)
        y += h
    S.put('tint', Part().lathe([(.9, 0), (.9, .03), (0, .03)], 12 if S.far else 24), (0, y, 0), color=WHITE)
    R, n = 27., 16 if S.far else 48
    for i in range(n):  # 圆壝墙
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        mid = (a0 + a1) / 2
        if min(abs(math.atan2(math.sin(mid - c), math.cos(mid - c))) for c in CROSS) * R < 3.4:
            continue
        long = 2 * R * math.sin(math.pi / n) + .06
        off = R * math.cos(math.pi / n)
        S.box('redwall', long, 1.7, .6, Y(mid) @ A(0, 0, off), mid)
        S.put('pot', Part().slab([(-.55, 0), (.55, 0), (0, .42)], long), Y(mid) @ A(0, 1.7, off), mid + math.pi / 2, color=BLUE)
        S.block(math.sin(mid) * off, math.cos(mid) * off, long, .6, 2., 0, mid)
    for a in CROSS:
        with S.at(math.sin(a) * R, 0, math.cos(a) * R, a):
            for k in (-1, 0, 1):
                with S.at(k * 3.0, 0, 0):
                    lingxing(S, 2.4 if k else 3.0, 3.3 if k else 3.8)


def glazed(S):
    """青琉璃砖和白石：换成上釉的砖面和汉白玉，砖缝照实际大小排（一块约 30 厘米），不再像刷了漆的木板。"""
    for key in [k for k in S.bag if k[0] in ('pot', 'tint')]:
        old, blue = S.bag.pop(key), key[0] == 'pot'
        new = S.bag.setdefault(('q-glaze' if blue else 'q-marble', *key[1:]), Part())
        for f in old.f:
            q = np.array([old.v[i] for i in f], float)
            n = np.cross(q[1] - q[0], q[-1] - q[0])
            n /= max(1e-9, np.linalg.norm(n))
            if abs(n[1]) > .7:
                uv = q[:, [0, 2]]
            else:
                t = np.array([n[2], 0, -n[0]]) / max(1e-9, math.hypot(n[0], n[2]))
                a, r = math.atan2(n[0], n[2]), float(np.mean(np.hypot(q[:, 0], q[:, 2])))
                uv = np.c_[(q - q.mean(0)) @ t + a * r, q[:, 1]]
            new.face([tuple(v) for v in q], [tuple(v) for v in uv / 2.4])


def yuanqiu_glazed(S):
    yuanqiu(S)
    glazed(S)


def round_hall(S, r, h, n, doors, y):
    ring_walls(S, r, n, h, doors=doors, r_col=1.25, y=y)
    ring_block(S, r, y + h, y, 8)


def daxiang(S):
    """大享殿：三层白石圆台上的三重檐圆殿，瓦从上到下是青、黄、绿。"""
    y = 0.
    for r, h, inn in ((25., 1.9, 21.3), (21.4, 1.9, 17.7), (17.8, 1.9, 11.4)):
        paved(S, 'tint', r, h, y, WHITES, inn, 40)
        ring_rail(S, r - .25, y + h, [(0, 2.6), (math.pi, 2.6)], 24, WHITE, 'tint', 3.6)
        for a in (0., math.pi):
            with S.at(0, 0, 0, a):
                stairs(S, 0, r - .05, 4.8, h, 3.1, low=y, color=WHITE, paint='tint')
        y += h
    n = 12
    with S.at(0, y, 0):
        round_hall(S, 12., 6.2, n, (0, 1, 11), 0)
        t = 6.2 + ring_dou(S, 11.8, 6.2, n, 1.1, 1)
        for k, (r, inn, rise, color, wall) in enumerate(((14.6, 9.9, 2.9, GREEN, 9.8), (12.4, 7.4, 2.9, YELLOW, 7.3), (10., .6, 6.6, BLUE, 0))):
            with S.at(0, t, 0):
                round_roof(S, r, inn, rise, 'pot', color, 'pot', color, over=2.6, seg=60, ribs=int(2 * math.pi * r / .9), raft=1.2, bend=.3)
            t += rise - .15
            if wall:  # 两重檐之间露出的一圈窗和斗拱
                ring_walls(S, wall, n, 1.7, 'w', (), 1., y=t)
                t += 1.7
                t += ring_dou(S, wall - .1, t, n, 1., 1)
        S.put('gold', _plain(Part().lathe([(.95, -.3), (1., .15), (.55, .5), (.45, 1.1), (.85, 1.5), (.95, 2.0), (.55, 2.6), (.2, 3.1), (0, 3.3)], 8 if S.far else 18)), (0, t, 0))


def huangqiong(S):
    """皇穹宇：1530 年初建时是两重檐的圆殿，供神牌。"""
    paved(S, 'tint', 8., 2.2, 0, WHITES, 5., 32)
    ring_rail(S, 7.8, 2.2, [(0, 1.8)], 24, WHITE, 'tint', 2.4)
    stairs(S, 0, 7.95, 3.2, 2.2, 3., color=WHITE, paint='tint')
    with S.at(0, 2.2, 0):
        round_hall(S, 5.4, 4.2, 8, (0,), 0)
        t = 4.2 + ring_dou(S, 5.3, 4.2, 8, .8, 2)
        with S.at(0, t, 0):
            round_roof(S, 7.2, 4.2, 1.9, 'pot', BLUE, 'pot', BLUE, over=1.8, seg=40, bend=.3, ribs=44, raft=1.)
        t += 1.8
        ring_walls(S, 4.1, 8, 1.2, 'w', (), .8, y=t)
        t += 1.2 + ring_dou(S, 4., t + 1.2, 8, .7, 2)
        with S.at(0, t, 0):
            round_roof(S, 5.9, .4, 3.8, 'pot', BLUE, 'pot', BLUE, over=1.7, seg=40, bend=.3, ribs=36, raft=1.)
            S.put('gold', _plain(Part().lathe([(.6, -.2), (.6, .1), (.35, .4), (.55, .8), (.6, 1.1), (0, 1.9)], 8 if S.far else 14)), (0, 3.75, 0))


def danbi(S):
    """丹陛桥：抬高的砖石大路，把两处祭坛连起来。"""
    long, wide, high = 44., 7.2, 1.1
    S.box('brick', wide, high - .12, long, (0, 0, 0), skip='tb')
    S.box('stone', wide + .1, .12, long, (0, high - .12, 0), skip='b')
    S.block(0, 0, wide, long, high)
    S.box('tint', 1.8, .03, long, (0, high, 0), color=WHITE)
    stairs(S, 0, long / 2, 5., high, 1.8)
    stairs(S, 0, -long / 2, 5., high, 1.8, turn=math.pi)


# ---------- 钟鼓楼 ----------
def gulou(S):
    """鼓楼：砖台上一层红墙，再上面是重檐歇山的木楼；灰筒瓦，绿琉璃剪边。"""
    deck = gatebody(S, 3, 25, 'palace', 'redwall', True, deep=12, gold=False)
    for a, b in (((-12.3, 5.85), (12.3, 5.85)), ((12.3, 5.85), (12.3, -5.85)), ((-12.3, 5.85), (-12.3, -5.85)), ((-12.3, -5.85), (8.6, -5.85))):
        rail(S, a, b, deck, 'tint', color=WHITE)
    for q, (long, off) in enumerate(((25., 6.), (12., 12.5)) * 2):  # 城台中腰一圈绿檐
        S.put('pot', Part().slab([(0, 0), (.75, -.28), (.75, -.4), (0, -.2)], long + 1.2), Y(q * math.pi / 2) @ A(0, 7.0, off), q * math.pi / 2 - math.pi / 2, color=GREEN)
    stairs(S, 10.4, -6., 2.6, deck, 13., turn=math.pi, paint='brick')
    with S.at(0, deck, 0):
        hall(S, 16.4, 5.6, 4.6, 5, 3, 'xie', porch=1.6, over=2.1, tiers=2, band=1.2, front='wd', back='wd', between=1, **GREY)


def bell(S, k):
    """大铜钟：直壁、撇口，肩上有蒲牢钮。"""
    seg = 10 if S.far else 28
    S.put('pot', Part().lathe([(1.0, .02), (1.04, 0), (.92, .5), (.84, 1.2), (.80, 2.1), (.74, 2.45), (.45, 2.7), (0, 2.76)], seg), (0, 0, 0), scale=(k, k, k), color=0x6d5a34)
    if not S.far:
        for y, r in ((.55, .925), (1.2, .855), (2.05, .815)):
            S.put('pot', Part().lathe([(r, -.03), (r + .03, 0), (r, .03)], seg), (0, y * k, 0), scale=(k, k, k), color=0x8a7444)
        S.put('pot', Part().lathe([(1.0, .02), (.75, 1.2), (.7, 2.3)][::-1], seg), (0, 0, 0), scale=(k, k, k), color=0x3a301e)
        S.box('pot', .22 * k, .5 * k, .5 * k, (0, 2.7 * k, 0), color=0x6d5a34)


def zhonglou(S):
    """钟楼：砖台四面开券门，上面是敞着的重檐木楼，挂一口大铜钟。明代木楼早已烧毁，样子是示意。"""
    deck = gatebody(S, 1, 15, 'palace', 'brick', True, deep=13, gold=False)
    for a, b in (((-7.3, 6.35), (7.3, 6.35)), ((7.3, 6.35), (7.3, -6.35)), ((-7.3, 6.35), (-7.3, -6.35)), ((-7.3, -6.35), (4., -6.35))):
        rail(S, a, b, deck, 'tint', color=WHITE)
    stairs(S, 5.6, -6.5, 2.4, deck, 13., turn=math.pi, paint='brick')
    with S.at(0, deck, 0):
        w, h = 7.4, 4.8
        pillars(S, w, w, h, 3, 3, 1.1)
        for q in range(4):
            S.box('dou', w + .4, .4, .24, Y(q * math.pi / 2) @ A(0, h - .4, w / 2), q * math.pi / 2)
        for x in (-1.5, -.5, .5, 1.5):
            for z in (-1.5, -.5, .5, 1.5):
                if abs(x) == 1.5 or abs(z) == 1.5:
                    S.block(x * w / 3, z * w / 3, .5, .5, h)
        bell(S, 1.25)
        S.box('dark', w, .4, .4, (0, h - .3, 0))
        S.block(0, 0, 2.2, 2.2, 3.4)
        hh = dougong(S, w, w, h, 3, 3, 1)
        with S.at(0, h + hh, 0):
            skirt(S, w + 4, w + 4, 2.2, 1.5, over=1.8, **GREY)
        t = h + hh + 1.4
        with S.at(0, t, 0):
            walls(S, 6.6, 6.6, 1.3, 3, 3, 'w', 'w', 'w')
            hh = dougong(S, 6.6, 6.6, 1.3, 3, 3, 1)
            with S.at(0, 1.3 + hh, 0):
                roof(S, 10.4, 10.4, 4.6, 'xie', over=1.7, **GREY)


# ---------- 紫禁城 ----------
def jiaolou(S):
    """角楼：立在城墙转角上。当中方楼，四面出抱厦，三层檐，顶上十字脊加宝顶。"""
    y = 6.2
    S.box('tint', 7.1, .5, 7.1, (0, y - .05, 0), color=WHITE, skip='b')
    with S.at(0, y + .45, 0):
        for q in range(4):
            with S.at(0, 0, 0, q * math.pi / 2):
                rail(S, (-3.4, 3.4), (3.4, 3.4), 0, 'tint', 1.7, color=WHITE)
        w, h = 4.2, 2.5
        walls(S, w, w, h, 3, 3, 'wdw', 'wdw', 'wdw')
        S.block(0, 0, w + .2, w + .2, 5.)
        for q in range(4):  # 抱厦
            with S.at(0, 0, 0, q * math.pi / 2):
                with S.at(0, 0, 2.55):
                    walls(S, 2.7, .95, h, 3, 1, 'wdw', 'p', 'p')
                    S.block(0, 0, 2.8, 1., 4.)
                    hh = dougong(S, 2.7, .95, h, 3, 1, 0, .55, lite=True)
                    with S.at(0, h + hh, -.5):
                        roof(S, 4.5, 3.5, 1.9, 'xie', over=.8, solid=False, lite=True, **GOLD)
        hh = dougong(S, w, w, h, 3, 3, 0, .55, lite=True)
        with S.at(0, h + hh, 0):
            skirt(S, 6.4, 6.4, 1.35, .95, over=.9, solid=False, lite=True, **GOLD)
        t = h + hh + .9
        with S.at(0, t, 0):  # 二重
            walls(S, 3.7, 3.7, .9, 3, 3, 'w', 'w', 'w', columns=False)
            hh = dougong(S, 3.7, 3.7, .9, 3, 3, 0, .5, lite=True)
            with S.at(0, .9 + hh, 0):
                skirt(S, 5.9, 5.9, 1.3, .9, over=.9, solid=False, lite=True, **GOLD)
        t += .9 + hh + .85
        with S.at(0, t, 0):  # 三重：十字脊
            walls(S, 3.3, 3.3, .7, 3, 3, 'w', 'w', 'w', columns=False)
            hh = dougong(S, 3.3, 3.3, .7, 3, 3, 0, .5, lite=True)
            with S.at(0, .7 + hh, 0):
                for q in (0, 1):
                    with S.at(0, 0, 0, q * math.pi / 2):
                        roof(S, 5.5, 5.5 if q == 0 else 5.48, 2.5, 'xie', over=.9, solid=False, lite=True, gable=.5, **GOLD)
                S.put('gold', _plain(Part().lathe([(.42, 0), (.42, .15), (.22, .35), (.4, .7), (.42, .95), (.16, 1.25), (.1, 1.5), (0, 1.8)], 8 if S.far else 14)), (0, 2.4, 0))


def red_coat(S, passes, wide, deep=11., clear=4.8, P=4.4, high=8.):
    """通用的城台是灰砖，外面包一层红墙，门洞留出来。"""
    span = passes * P + (passes - 1) * 2.6
    n = 6 if S.far else 14
    p = Part()
    for f in (1, -1):
        z = f * (deep / 2 + .07)
        add = lambda q: p.face([(a, b, z) for a, b in (q if f > 0 else q[::-1])], [(0, 0)] * len(q))
        edges = [-wide / 2 - .07]
        for i in range(passes):
            cx = -span / 2 + P / 2 + i * (P + 2.6)
            edges += [cx - P / 2, cx + P / 2]
            half, spring = P / 2, clear - P / 2
            for k in range(n):
                a0, a1 = math.pi - math.pi * k / n, math.pi - math.pi * (k + 1) / n
                q0, q1 = (cx + math.cos(a0) * half, spring + math.sin(a0) * half), (cx + math.cos(a1) * half, spring + math.sin(a1) * half)
                add([q0, q1, (q1[0], high), (q0[0], high)])
        edges.append(wide / 2 + .07)
        for a, b in zip(edges[::2], edges[1::2]):
            add([(a, .9), (b, .9), (b, high), (a, high)])
    S.put('redwall', p)
    for s in (1, -1):
        S.put('redwall', Part().quad((0, .9, deep / 2 + .07), (0, .9, -deep / 2 - .07), (0, high, -deep / 2 - .07), (0, high, deep / 2 + .07)), (s * (wide / 2 + .07), 0, 0), 0 if s > 0 else math.pi)


def wumen(S):
    """午门正楼：面阔九间，重檐庑殿顶。"""
    red_coat(S, 3, 31.4)
    with S.at(0, DECK, 0):
        hall(S, 25, 5.4, 4.6, 9, 2, 'hip', porch=1.3, over=2.1, tiers=2, band=1.2, front='wd', back='wd', between=1, **GOLD)


def wumen_ting(S):
    """午门两翼头尾的方亭，重檐攒尖顶，鎏金宝顶。"""
    podium(S, 12, 12, DECK, rails='', paint='redwall')
    with S.at(0, DECK, 0):
        hall(S, 6.6, 6.6, 3.7, 3, 3, 'tent', over=1.8, tiers=2, band=.9, front='wdw', back='wdw', between=1, lite=True, **GOLD)
        for s in (1, -1):
            rail(S, (s * 5.85, -5.85), (s * 5.85, 5.85), 0, 'tint', color=WHITE)


def wumen_yi(S):
    """两翼的长庑，俗称雁翅楼，一边十三间。"""
    podium(S, 8.4, 24, DECK, rails='ew', paint='redwall', rpaint='tint', rcolor=WHITE)
    with S.at(0, DECK, 0, math.pi / 2):
        hall(S, 23.4, 3.6, 3.1, 13, 1, 'xie', over=1.3, front='wd', back='wd', lite=True, **GOLD)


def chengtian(S):
    """承天门城楼：重檐歇山，黄琉璃瓦，前头一排白石栏杆。"""
    with S.at(0, DECK, 0):
        hall(S, 31, 5.4, 4.4, 9, 2, 'xie', porch=1.4, over=2.2, tiers=2, band=1.2, front='wd', back='wd', between=1, **GOLD)
        for x in (-12, -4, 4, 12):
            S.lamp(x, 3., 5.)


def daming(S):
    """大明门（清代改叫大清门）：皇城最南面的门，单层砖石门，正中三个门洞，单檐歇山黄琉璃顶。
    《国朝宫史》卷十一：「正中为阙三，皇城之第一门也」。尺寸没查到，是示意。"""
    P, clear, wide, deep, H = 4.4, 4.8, 25., 8., 6.4
    span = 3 * P + 2 * 2.6
    side = (wide - span) / 2
    S.box('stone', wide + 2.4, .045, deep + 3., (0, 0, 0))  # 铺地都贴着地面，不登记挡块，行人才肯走
    red_coat(S, 3, wide, deep, clear, P, H)
    for x, w in ((-span / 2 - side / 2, side), (-P / 2 - 1.3, 2.6), (P / 2 + 1.3, 2.6), (span / 2 + side / 2, side)):
        S.box('redwall', w, clear, deep, (x, 0, 0), skip='tb')
        S.block(x, 0, w, deep, H)
        for f in (1, -1):
            S.box('stone', w + .16, .95, .16, (x, 0, f * (deep / 2 + .06)), 0 if f > 0 else math.pi, skip='bk')
    for s in (1, -1):
        S.box('stone', deep + .3, .95, .16, (s * (wide / 2 + .06), 0, 0), s * math.pi / 2, skip='bk')
    for cx in (-P - 2.6, 0, P + 2.6):
        S.block(cx, 0, P, deep, H, clear)
        half, spring, n = P / 2, clear - P / 2, 6 if S.far else 14
        v, face = Part(), Part()
        for k in range(n):
            (x0, y0), (x1, y1) = ((math.cos(a) * half, spring + math.sin(a) * half) for a in (math.pi * k / n, math.pi * (k + 1) / n))
            v.quad((x0, y0, -deep / 2), (x0, y0, deep / 2), (x1, y1, deep / 2), (x1, y1, -deep / 2))
            for f in (1, -1):  # 券脸石
                e = lambda x, y, r: (x * r, spring + (y - spring) * r, f * (deep / 2 + .1))
                q = [e(x0, y0, 1.), e(x0, y0, 1.17), e(x1, y1, 1.17), e(x1, y1, 1.)]
                face.face(q if f > 0 else q[::-1], [(0, 0)] * 4)
        S.put('brick', v, (cx, 0, 0))
        S.put('tint', face, (cx, 0, 0), color=WHITE)
        if S.far:
            continue
        for s in (1, -1):  # 门扇敞着，贴在两边
            S.box('timber', .12, 3.6, 1.9, (cx + s * (P / 2 - .12), .1, -1.2), color=0x842d21)
            stud = Part()
            for r in range(7):
                for c in range(5):
                    stud.box(.05, .09, .09, (cx + s * (P / 2 - .2), .45 + r * .46, -1.2 + (c - 2) * .34))
            S.put('gold', _plain(stud))
    for f in (1, -1):  # 额枋和石匾
        S.box('dou', wide + .3, .5, .2, (0, H - .5, f * (deep / 2 + .12)), 0 if f > 0 else math.pi, skip='bk')
    S.box('gold', 3., 1., .16, (0, H - 1.42, deep / 2 + .16), skip='k')
    S.box('tint', 2.7, .74, .1, (0, H - 1.29, deep / 2 + .24), color=BLUE, skip='k')
    hh = dougong(S, wide, deep, H, 7, 2, 2, None, True)
    S.box('wood', wide - .2, hh + .2, deep - .2, (0, H - .05, 0), skip='tb')
    with S.at(0, H + hh, 0):
        roof(S, wide + 3.4, deep + 3.4, (deep + 3.4) * .36, 'xie', over=1.7, **GOLD)
    for x in (-3.5, 3.5):
        S.lamp(x, 3.6, deep / 2 + .5)


def slabs(S, wide, long):
    """石板路：一块块铺，颜色略有深浅。"""
    if S.far:
        S.box('tint', wide, .05, long, color=0xa9a294)
        return
    rng = np.random.default_rng(5)
    TONES = [0xa9a294, 0x9f988a, 0xb2ab9c, 0x969082]
    bags = [Part() for _ in TONES]
    rows = round(long / 1.5)
    for i in range(rows):
        cuts = [-wide / 2, -1.3, 1.3, wide / 2] if i % 2 else [-wide / 2, -2.4, -1.3, 1.3, 2.4, wide / 2]
        for a, b in zip(cuts, cuts[1:]):
            bags[rng.integers(4)].box(b - a - .03, .05, long / rows - .03, ((a + b) / 2, 0, (i + .5 - rows / 2) * long / rows), skip='b')
    for b, c in zip(bags, TONES):
        S.put('tint', b, color=c)


def yudao(S):
    """大明门里的御道，铺石板。"""
    slabs(S, 7., 56.)


def qipan(S):
    """大明门和正阳门之间的一段石板路。"""
    slabs(S, 7., 15.)


def langfang(S, units):
    """千步廊：连檐通脊的一长列朝房，前头带廊子，黄琉璃顶。三间一组，正面 +z。"""
    bay = 2.8
    long = units * 3 * bay
    S.box('stone', long + .5, .3, 6.1, (0, 0, .1))
    S.block(0, .1, long + .5, 6.1, .3)
    gallery(S, (-long / 2, 0), (long / 2, 0), .3, 5.2, 3., bay=bay, rails=False, **GOLD)
    S.block(0, -.75, long, 3.5, 5.6)
    for i in range(units):
        with S.at((i + .5 - units / 2) * 3 * bay, .3, -.75):
            if S.far:
                S.box('red', 3 * bay, 3., 3.5, skip='tb')
            else:
                walls(S, 3 * bay, 3.5, 3., 3, 1, 'wd', 'p', 'p', columns=False, lintels=False)
    hr = (2.6 + .8) * .55
    for s in (1, -1):  # 山墙
        q = [(0, 0, 2.6), (0, 0, -2.6), (0, 3.3, -2.6), (0, 3.2 + hr, 0), (0, 3.3, 2.6)]
        q = [q[1], q[0], q[4], q[3], q[2]] if s < 0 else q
        S.put('redwall', Part().face(q, [(z, y) for _, y, z in q]), (s * (long / 2 - .02), .3, 0))


def jinshui(S):
    """外金水河和七座石桥，当中的御路桥最宽。"""
    half, high = 2.6, 1.15
    L = 25.4
    S.box('water', 2 * L, .06, 2 * half, (0, .03, 0))
    row = [(0, 4.8), (7.3, 4.0), (-7.3, 4.0), (13.9, 3.4), (-13.9, 3.4), (21.2, 3.0), (-21.2, 3.0)]
    edges = sorted((x - w / 2, x + w / 2) for x, w in row)
    for s in (1, -1):
        S.box('tint', 2 * L + .6, .34, .5, (0, 0, s * (half + .22)), color=WHITE)
        S.box('tint', .5, .34, 2 * half, (s * (L + .05), 0, 0), color=WHITE)
        S.block(s * L, 0, .5, 2 * half, 1.1)
        at = -L
        for a, b in [*edges, (L, None)]:
            if a - at > .5:
                rail(S, (at, s * (half + .22)), (a - .1, s * (half + .22)), .34, 'tint', color=WHITE)
            at = (b or 0) + .1
    for x, w in row:
        with S.at(x, 0, 0):
            n = 5 if S.far else 10
            arch = [(math.cos(t) * 1.75, .03 + math.sin(t) * .86) for t in np.linspace(0, math.pi, n)]
            face = [(half, 0), (half, high - .16), (-half, high - .16), (-half, 0), *[(-a, b) for a, b in arch]]
            for s in (1, -1):  # 桥身两面，留出拱洞
                p = Part()
                for (a0, b0), (a1, b1) in zip(arch, arch[1:]):
                    q = [(a0, b0), (a0, high), (a1, high), (a1, b1)]
                    p.face([(s * w / 2, b, a) for a, b in (q if s < 0 else q[::-1])], [(0, 0)] * 4)
                for u in (1, -1):
                    q = [(u * half, 0), (u * half, high), (u * 1.75, high), (u * 1.75, 0)]
                    p.face([(s * w / 2, b, a) for a, b in (q if s * u < 0 else q[::-1])], [(0, 0)] * 4)
                S.put('tint', p, color=WHITE)
            v = Part()
            for (a0, b0), (a1, b1) in zip(arch, arch[1:]):
                v.quad((-w / 2, b0, a0), (w / 2, b0, a0), (w / 2, b1, a1), (-w / 2, b1, a1))
            S.put('tint', v, color=0xb9b3a4)
            S.box('stone', w, .1, 2 * half + .04, (0, high - .1, 0), skip='b')
            S.block(0, 0, w, 2 * half, high)
            for s in (1, -1):
                rail(S, (s * (w / 2 - .16), -half), (s * (w / 2 - .16), half), high, 'tint', 1.5, color=WHITE)
            ramp(S, 0, half, w, high, 4.4, paint='stone')
            ramp(S, 0, -half, w, high, 4.4, turn=math.pi, paint='stone')


def hou():
    """蹲在华表顶上的石兽，脸朝 -y。"""
    c = Clay((-.55, -.75, -.05), (.55, .75, 1.35), .03)
    c.join(c.path([(0, .3, .22), (0, .1, .5), (0, -.12, .85)], [.3, .27, .2], fine=4))
    c.join(c.ball((0, -.24, 1.02), .24), .05)
    c.join(c.path([(0, -.35, 1.0), (0, -.56, .96)], [.15, .12]), .04)
    for s in (1, -1):
        c.join(c.path([(s * .15, -.1, .7), (s * .18, -.32, .35), (s * .18, -.36, .04)], [.12, .09, .09], fine=3), .04)
        c.join(c.path([(s * .22, .28, .28), (s * .3, .05, .1), (s * .28, -.1, .05)], [.17, .12, .08], fine=3), .04)
        c.join(c.path([(s * .14, -.16, 1.2), (s * .24, -.06, 1.3)], [.07, .03]), .03)
    c.join(c.path([(0, .5, .2), (.05, .62, .5), (0, .5, .85)], [.1, .12, .04], fine=3), .04)
    return carved(c, 'hou', 520, 1, 1, 60)


def spiral():
    """盘在柱身上的龙。"""
    c = Clay((-1., -1., 1.3), (1., 1., 7.3), .042)
    n = 26
    P = [(math.cos(i * .56) * .52, math.sin(i * .56) * .52, 1.6 + i * .2) for i in range(n)]
    c.join(c.path(P, [.05 + .13 * min(1, i / 6) for i in range(n)], fine=4))
    for i in range(2, n - 1):
        q = np.array(P[i])
        o = q * A(1, 1, 0) / .52
        c.join(c.rod(q + A(0, 0, .12), q + o * .1 + A(0, 0, .28), .07, .02), .03)
        if i in (6, 12, 18):
            c.join(c.path([q, q + o * .16 + A(0, 0, -.25), q + o * .1 + A(0, 0, -.5)], [.11, .08, .05], fine=3), .03)
    dragon_head(c, np.array(P[-1]), (n - 1) * .56 + 1.2, .42)
    rng = np.random.default_rng(5)
    for i in range(20):  # 云纹：一朵卷头带一条尾巴
        a, z, g = rng.random() * 6.28, 1.7 + rng.random() * 5.1, 1 if i % 2 else -1
        w = lambda da, dz: (math.cos(a + da * g) * .475, math.sin(a + da * g) * .475, z + dz)
        c.join(c.path([w(0, 0), w(.16, .10), w(.30, .03), w(.22, -.07), w(-.2, -.08), w(-.62, -.02)], [.035, .055, .055, .05, .045, .015], fine=3), .02)
    return carved(c, 'spiral', 3800, 1, 1, 50)


def huabiao(S):
    """华表：八角石座，雕龙石柱，柱头横插云板，顶上承露盘里蹲着石兽。"""
    def put(p, at=(0, 0, 0), turn=None):
        S.put('tint', p, at, turn, color=WHITE)
    k = 8
    put(Part().box(2.5, .5, 2.5))
    put(Part().lathe([(1.0, .5), (1.05, .62), (.86, .74), (.86, 1.0), (1.02, 1.1), (1.02, 1.26), (.6, 1.32), (.55, 1.4)], k))
    put(Part().lathe([(.5, 1.3), (.46, 7.3), (.56, 7.4), (.56, 7.6), (.78, 7.72), (.86, 7.9), (.78, 8.04), (0, 8.04)], k if S.far else 16))
    put(Part().slab([(-.9, 6.35), (-.4, 6.25), (.5, 6.2), (1.35, 6.24), (1.75, 6.36), (2.02, 6.58), (2.1, 6.84), (1.98, 7.04), (1.78, 7.06), (1.66, 6.92), (1.5, 7.0), (1.36, 7.16), (1.12, 7.2), (.96, 7.06), (.75, 7.1), (.5, 7.14), (-.5, 7.05), (-.8, 7.08), (-1.0, 6.9), (-1.05, 6.6)], .2), (0, 0, 0))
    S.block(0, 0, 2.5, 2.5, .5)
    S.block(0, 0, 1.5, 1.5, 7.)
    if S.far:
        put(Part().box(.5, 1.1, .7, (0, 8.04, 0)))
        return
    put(once('hou', lambda: part_of(hou())), (0, 8.04, 0))
    put(once('spiral', lambda: part_of(spiral())))
    for q in range(4):
        rail(S, *[tuple((Y(q * math.pi / 2) @ A(s * 1.9, 0, 1.9))[i] for i in (0, 2)) for s in (-1, 1)], 0, 'tint', 1.9, color=WHITE)


M.add('圜丘', yuanqiu_glazed, ((22, 18, 40), (0, 2, 0)))
M.add('大享殿', daxiang, ((26, 20, 52), (0, 13, 0)))
M.add('皇穹宇', huangqiong)
M.add('丹陛桥', danbi)
M.add('鼓楼', gulou, ((20, 15, 38), (0, 9, 0)))
M.add('钟楼', zhonglou, ((14, 13, 28), (0, 9, 0)))
M.add('角楼', jiaolou, ((9, 12, 15), (0, 9.5, 0)))
M.add('午门', wumen)
M.add('午门方亭', wumen_ting)
M.add('午门长庑', wumen_yi)
M.add('承天门', chengtian, ((18, 14, 34), (0, 12, 0)))
M.add('金水桥', jinshui, ((14, 9, 22), (0, 0, 0)))
M.add('华表', huabiao, ((4, 6, 9), (0, 5, 0)))
M.add('大明门', daming, ((14, 7, 26), (0, 4, 0)))
M.add('御道', yudao)
M.add('棋盘街', qipan)
M.add('千步廊', langfang, ((14, 7, 18), (0, 2, 0)), units=5)
M.add('千步廊折', langfang, units=3)
M.save()
