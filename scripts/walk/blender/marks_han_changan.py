"""汉长安的地标：未央宫前殿、宫门外的北阙和东阙、武库、建章宫神明台和凤阙、明堂辟雍、王莽九庙。
前殿：《三辅黄图》因龙首山、左墄右平，考古测得台基南北约 400、东西约 200 米，分三层台面；武库：考古发掘七座库房，隔墙东四西三；
神明台、凤阙：《史记·封禅书》《三辅黄图》；辟雍、九庙：考古发掘，《汉书·王莽传》。
blender -b --factory-startup -t 3 -P marks_han_changan.py -- [shot=1] [only=前殿,…]"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_early_lib import *  # noqa: E402,F401,F403
from marks_early_lib import L, _plain, _rope  # noqa: E402,F401

M = Marks('han-changan', '汉长安的地标', 'han')


def steps(S, x, z, wide, high, run, low=0.):
    """高台前的台阶，两边木栏杆。"""
    stairs(S, x, z, wide, high, run, low)


def front_hall(S):
    """三层台面从南往北一层比一层高，每层一座殿。南边正中：东边（左）台阶给人走，西边（右）坡道过车。"""
    H = (1.5, 4.2, 8.4)
    for (z0, z1), h, w in zip(((25.2, 9.5), (9.5, -8.5), (-8.5, -28.3)), H, (26.4, 26.4, 25.6)):
        gaps = [('s', s * 10.9, 2.9) for s in (1, -1)] if h > 2 else [('s', 3.4, 3.8), ('s', -3.4, 3.8)]
        with S.at(0, 0, (z0 + z1) / 2):
            terrace(S, w, z0 - z1, h, 0, 'earth', 1 if h < 5 else 3, rails='sew', gaps=gaps, batter=.985)
    steps(S, 3.4, 25.2, 3.4, H[0], 3.)
    ramp(S, -3.4, 25.2, 3.6, H[0], 3.2, paint='earth', rails=False)
    for s in (1, -1):
        steps(S, s * 10.9, 9.4, 2.4, H[1] - H[0], 4.8, H[0])
        steps(S, s * 10.9, -8.6, 2.4, H[2] - H[1], 7.4, H[1])
    for z, y, w, d, h, n, two in ((17.6, H[0], 15.2, 6.2, 3.4, 5, 1), (1.4, H[1], 15.6, 8.2, 3.7, 7, 2), (-19.4, H[2], 17.6, 7.8, 3.5, 7, 1)):
        with S.at(0, y, z):
            plat(S, w + 2.4, d + 2.2, .55)
            stairs(S, 0, d / 2 + 1.1, 3., .55, .9)
            hall(S, w, d, h, n, 3 if d > 7 else 2, 'hip', over=1.7, y=.55, tiers=two, front='wd', back='wd', between=0)


def palace_que(S):
    """宫门外一对三出阙：一座大的，往外挨着两座小的。宫门在 z=0。"""
    for s in (1, -1):
        with S.at(s * 14.6, 0, 10.5):
            que(S, 5., 5., 10.4, ((s * 3.9, -.3, 3.2, 4.2, 8.), (s * 6.6, -.6, 2.6, 3.4, 6.)), nx=3, top_h=2., over=1.2, paint='white')


def storehouse(S, w, d, h, doors, rooms=1, racks=True):
    """库房：厚夯土墙，只开门，里头一排排兵器架。门开着，走得进去。正面朝 +z。"""
    T_ = .9
    p = Part()
    cuts = sorted(doors)
    at = -w / 2
    for a, b in [*((c - 1.3, c + 1.3) for c in cuts), (w / 2, None)]:
        S.box('white', a - at, h, T_, ((at + a) / 2, 0, d / 2 - T_ / 2), skip='tb')
        S.block((at + a) / 2, d / 2 - T_ / 2, a - at, T_, h)
        if b:
            S.box('white', 2.6, h - 2.9, T_, ((a + b) / 2, 2.9, d / 2 - T_ / 2), skip='t')
        if b and not S.far:
            p.box(3., .3, 1.1, ((a + b) / 2, 2.8, d / 2 - T_ / 2)).box(.24, 2.8, 1., (a + .1, 0, d / 2 - T_ / 2)).box(.24, 2.8, 1., (b - .1, 0, d / 2 - T_ / 2))
            for s, e in ((1, a), (-1, b)):  # 门扇朝里敞着
                S.box('timber', .1, 2.7, 1.15, (e + s * .3, .02, d / 2 - T_ - .6), color=0x7c4a36)
        elif b:
            S.box('dark', 2.6, 2.9, .1, ((a + b) / 2, 0, d / 2 - T_), skip='bktlr')
        at = b
    S.box('white', w, h, T_, (0, 0, -d / 2 + T_ / 2), skip='tb')
    S.block(0, -d / 2 + T_ / 2, w, T_, h)
    for s in (1, -1):
        S.box('white', T_, h, d - 2 * T_, (s * (w / 2 - T_ / 2), 0, 0), skip='tb')
        S.block(s * (w / 2 - T_ / 2), 0, T_, d, h)
    for i in range(1, rooms):
        x = -w / 2 + w * i / rooms
        S.box('white', .7, h, d - 2 * T_, (x, 0, 0), skip='tb')
        S.block(x, 0, .7, d - 2 * T_, h)
    S.put('wood', p)
    S.box('earth', w - .2, .06, d - .2, skip='b')
    room = w / rooms
    if racks:
        for i in range(rooms):
            c = -w / 2 + room * (i + .5)
            near_ = min(cuts, key=lambda q: abs(q - c))
            for j in range(max(1, int((room - 2) / 3.4))):
                k = max(1, int((room - 2) / 3.4))
                x = c + (j - (k - 1) / 2) * 3.1
                rack(S, x, -d / 2 + 1.5, 0, 8)
                if abs(x - near_) > 2.7 and d > 6.5:
                    rack(S, x, .7, 0, 8)
            S.lamp(c, 2.4, 0)
    if not S.far:
        c = once('pillar', lambda: Part().lathe([(.23, 0), (.195, 1)], 8))
        n = max(2, round(w / 4))
        for i in range(1, n):
            x = -w / 2 + w * i / n
            if min(abs(x - q) for q in cuts) > 1.5:
                S.box('wood', .34, h, .12, (x, 0, d / 2 + .04), skip='bk')
    S.box('wood', w + .2, .34, d + .2, (0, h, 0), skip='')
    with S.at(0, h + .34, 0):
        small_roof(S, w + 2.4, d + 2.4, (d + 2.4) * .25, 1.2, .7, True)


def arsenal(S):
    """武库：中间一道墙隔成东西两院，东院四座、西院三座。大院墙是原来就有的。"""
    X = -9.
    for a, b in ((-20.6, -3.), (3., 20.6)):
        S.box('earth', 1.4, 4., b - a, (X, 0, (a + b) / 2), top=(.86, 1))
        S.block(X, (a + b) / 2, 1.4, b - a, 4.6)
        S.box('tile', 2., .2, b - a, (X, 4., (a + b) / 2), top=(.3, 1), skip='b')
    for z, s in ((-3.2, 1), (3.2, -1)):
        S.box('wood', .4, 4.2, .4, (X, 0, z))
    S.box('wood', .5, .4, 7., (X, 4., 0), skip='')
    # 西院：最大的一座在南边
    with S.at(-28.5, 0, 12.5, math.pi):
        storehouse(S, 33, 8.2, 4., (-12.4, -4.1, 4.1, 12.4), 4)
    with S.at(-20.5, 0, -13.):
        storehouse(S, 17, 6.6, 3.7, (0,), 1)
    with S.at(-41.5, 0, -10.5, Q):
        storehouse(S, 15, 6.6, 3.7, (0,), 1)
    # 东院
    with S.at(9., 0, -14.5):
        storehouse(S, 21, 6.6, 3.7, (-5, 5), 2)
    with S.at(35., 0, -14.5):
        storehouse(S, 21, 6.6, 3.7, (-5, 5), 2)
    with S.at(42.5, 0, 9., -Q):
        storehouse(S, 15, 6.6, 3.7, (0,), 1)
    with S.at(18.5, 0, 14., math.pi):
        storehouse(S, 24, 6.6, 3.7, (-6, 6), 2)
    for x, z, t in ((-4.5, 6., Q), (4.6, -8.6, 0), (27., 2.5, 0), (-32., 1.5, 0)):  # 院里晾着的
        rack(S, x, z, t, 10)


def dew_terrace(S):
    """神明台：高台上立铜柱，柱顶铜仙人两手举着承露盘。"""
    h = 7.4
    terrace(S, 17, 17, h, 0, 'earth', 2, rails='senw', gaps=(('e', 5.4, 2.4),))
    stairs(S, 9.75, -.0 - 6.6 + 1.2, 2.2, h, 12.6)  # 东边顺着台壁上
    S.box('brick', 3., h, 2.9, (9.75, 0, -6.85))
    S.block(9.75, -6.85, 3., 2.9, h)
    with S.at(0, h, 0):
        plat(S, 6.4, 6.4, .5)
        for q in range(4):
            stairs(S, *(Y(q * Q) @ A(0, 0, 3.2))[[0, 2]], 1.8, .5, .8, turn=q * Q)
        prof = [(1.25, 0), (1.25, .5), (.95, .8), (.80, 1.1), (.80, 3.2), (.90, 3.3), (.90, 3.5), (.80, 3.6), (.78, 6.), (.88, 6.1), (.88, 6.3), (.78, 6.4), (.76, 8.6), (1.25, 9.1), (1.25, 9.4)]
        S.put('pot', Part().lathe(prof[::3] if S.far else prof, 8 if S.far else 20, cap=True), (0, .5, 0), color=BRONZE)
        S.block(0, 0, 2.4, 2.4, 13.)
        man = clay_part('immortal', 260 if S.far else 2600, immortal_clay)
        S.put('pot', man, (0, 9.9, 0), Q, (1.45,) * 3, BRONZE)
        y = 9.9 + 2.92 * 1.45
        bowl = [(.18, 0), (.5, .05), (1.5, .34), (1.78, .6), (1.86, .62), (1.8, .5), (1.4, .28), (0, .12)]
        S.put('pot', Part().lathe(bowl[1:5] if S.far else bowl, 10 if S.far else 28), (0, y, 0), color=GILT)
        S.put('tint', Part().lathe([(.16, 0), (.26, .28), (.22, .3), (.12, .05)], 8), (0, y + .14, 0), color=0xcfe0d4)  # 玉杯
        for sx in (1, -1):  # 台角四座小亭
            for sz in (1, -1):
                with S.at(sx * 6., 0, sz * 6. if not (sx > 0 and sz < 0) else -2.6):
                    pillars(S, 2.2, 2.2, 2.3, 1, 1, .7)
                    S.box('wood', 2.6, .26, 2.6, (0, 2.3, 0), skip='')
                    for i in (1, -1):
                        for j in (1, -1):
                            S.block(i * 1.1, j * 1.1, .3, .3, 2.4)
                    with S.at(0, 2.56, 0):
                        roof(S, 3.8, 3.8, 1.2, 'tent', over=.7, k=.5, finial=False, lite=True)


def phoenix_que(S):
    """凤阙：圆阙一对，顶上各一只铜凤。朝 +z。"""
    for s in (1, -1):
        with S.at(s * 9., 0, 0):
            r, h = 2.6, 13.
            n = 12 if S.far else 32
            S.put('stone', Part().lathe([(r + .5, 0), (r + .5, .5), (r + .25, .5), (r + .25, .9), (r, .9)], n))
            S.put('white', Part().lathe([(r, .9), (r * .84, h)], n))
            ring_block(S, r + .1, h + 6., 0, 4)
            at_ = lambda y: r * (1 - .16 * (y - .9) / (h - .9))
            if not S.far:
                b = Part()
                for i in range(12):
                    a = math.pi * i / 6
                    b.beam(Y(a) @ A(0, .9, r + .02), Y(a) @ A(0, h, r * .84 + .02), .26, .14, skip='tb', up=Y(a) @ A(0, 0, 1))
                for y in (3.2, 5.4, 9.6, 11.4):
                    b.lathe([(at_(y) + .11, 0), (at_(y) + .11, .24), (at_(y) - .1, .24)], 32, at=(0, y, 0))
                S.put('wood', b)
            with S.at(0, 7.2, 0):  # 腰檐
                S.put('wood', Part().lathe([(at_(7.2) + .1, -.5), (at_(7.2) + .75, -.05), (0, -.05)], n))
                round_roof(S, at_(7.2) + 1.25, at_(7.2) - .05, .75, 'tile', None, 'ridge', over=1.1, solid=False)
            R = r * .84
            for i in range(1 if S.far else 3):
                S.put('wood', Part().lathe([(R + .1 + i * .3, 0), (R + .3 + i * .3, .1), (R + .3 + i * .3, .3), (0, .3)], 12 if S.far else 32), (0, h + i * .28, 0))
            y = h + (.3 if S.far else .86)
            ring_walls(S, 2.55, 8, 2.1, 'w', (), .6, y)
            hh = ring_dou(S, 2.4, y + 2.1, 8, .8)
            with S.at(0, y + 2.1 + hh, 0):
                top = round_roof(S, 3.8, 0, 1.6, 'tile', None, 'ridge', over=1.3, solid=False)
                S.put('ridge', Part().lathe([(.7, 0), (.7, .3), (.4, .5), (0, .5)], 8), (0, top - .28, 0))
            bronze_bird(S, 0, y + 2.1 + hh + top + .16, 0, 1.5)


def court_wall(S, half, h, gate, corner=5.):
    """方院：四面夯土墙，每面正中一座门屋，四角里头曲尺形的配房。"""
    for q in range(4):
        with S.at(0, 0, 0, q * Q):
            for s in (1, -1):
                long = half - gate / 2 - (.9 if s < 0 else 0)
                x = s * (gate / 2 + long / 2)
                S.box('white', long, h - .3, .9, (x, 0, half - .45), skip='b')
                S.block(x, half - .45, long, .9, h + .3)
                c = Part()
                for f in (1, -1):
                    e = [(-long / 2, 0, .8), (long / 2, 0, .8), (long / 2, .5, 0), (-long / 2, .5, 0)]
                    c.add(Part().face(e, [(0, 0), (long / TILE, 0), (long / TILE, .3), (0, .3)]), Y(0 if f > 0 else math.pi))
                S.put('tile', c, (x, h - .3, half - .45))
                _rope(S, 'ridge', [(x - long / 2, h + .18, half - .45), (x + long / 2, h + .18, half - .45)], .1)
            # 门屋：中间一间敞着能走
            g = gate
            for s in (1, -1):
                S.box('white', g * .3, 3., 3., (s * g * .36, 0, half - .5), skip='tb')
                S.block(s * g * .36, half - .5, g * .3, 3., 3.4)
                S.box('wood', .3, 3., .3, (s * g * .2, 0, half + .9), skip='tb').box('wood', .3, 3., .3, (s * g * .2, 0, half - 1.9), skip='tb')
            S.box('wood', g + .2, .34, 3.2, (0, 3., half - .5), skip='')
            with S.at(0, 3.34, half - .5):
                small_roof(S, g + 2., 4.8, 1.3, .9, .55, True)
            if corner:
                a = half - 1. - corner / 2
                with S.at(a, 0, half - 2.3):
                    S.box('white', corner, 2.6, 2.4, skip='tb')
                    S.block(0, 0, corner, 2.4, 3.)
                    if not S.far:
                        for i in range(3):
                            S.box('dark', .8, 1.7, .08, ((i - 1) * corner / 3, .3, -1.22), math.pi, skip='bk')
                    with S.at(0, 2.6, 0):
                        small_roof(S, corner + 1.2, 3.6, .9, .6, .4)


def cross_hall(S, core, arm_, h1, h2, base_h, round_top, storey=3.):
    """亚字形台榭：方芯子高起来，四面各贴一组屋子，每面墙按方位刷颜色。"""
    colors = (RED, CYAN, BLACK, WHITE)
    plat(S, core + arm_ * 2 + 2.4, core + arm_ * 2 + 2.4, base_h, 0, 'stone')
    for q in range(4):
        stairs(S, *(Y(q * Q) @ A(0, 0, core / 2 + arm_ + 1.2))[[0, 2]], 2.4, base_h, 1.4, turn=q * Q)
    with S.at(0, base_h, 0):
        for q in range(4):
            wide = core * .78
            with S.at(*(Y(q * Q) @ A(0, 0, core / 2 + arm_ / 2)), q * Q):
                S.box('white', wide, h1, arm_ - .6, (0, 0, -.3), color=colors[q], skip='tb')
                S.block(0, -.3, wide, arm_ - .6, h1 + .4)
                pillars(S, wide + 1., arm_, h1, 5, 1, .7, foot=False)
                S.box('wood', wide + 1.2, .28, arm_ + .2, (0, h1 - .28, 0), skip='')
                if not S.far:
                    for i in range(5):
                        S.box('dark', .95 if i == 2 else .7, h1 * (.78 if i == 2 else .4), .1, ((i - 2) * wide / 5, 0 if i == 2 else h1 * .34, arm_ / 2 - .58), skip='bk')
                with S.at(0, h1, 0):
                    small_roof(S, wide + 3., arm_ + 2.2, 1.3, 1.1)
        S.box('white', core, h1 + 1.6, core, skip='tb')
        S.block(0, 0, core, core, h1 + 1.6)
        S.box('wood', core + 1.2, .3, core + 1.2, (0, h1 + 1.5, 0), skip='')
        y = h1 + 1.8
        a = core / 2 + .5
        for p, r in (((-a, a), (a, a)), ((a, a), (a, -a)), ((a, -a), (-a, -a)), ((-a, -a), (-a, a))):
            rail(S, p, r, y, 'wood', 1.6, 'wood', solid=False)
        with S.at(0, y, 0):
            if round_top:
                ring_walls(S, core * .43, 8, h2, 'w', (0, 2, 4, 6), .8)
                hh = ring_dou(S, core * .42, h2, 8, .9)
                S.block(0, 0, core * .8, core * .8, h2 + 2)
                with S.at(0, h2 + hh, 0):
                    r = core * .43 + 1.7
                    top = round_roof(S, r, 0, r * .5, 'tile', None, 'ridge', over=1.5, solid=False)
                    S.put('ridge', Part().lathe([(.6, 0), (.6, .3), (.3, .5), (.45, .8), (0, 1.2)], 10), (0, top - .3, 0))
            else:
                hall(S, core * .8, core * .8, h2, 3, 3, 'hip', over=1.5, front='wd', back='wd', side='w', between=0)


def biyong(S):
    """明堂辟雍：外头一圈圆水沟，四面有桥；里头方院，正中圆台上一座亚字形的台榭，上圆下方。"""
    R0, R1 = 23., 25.
    n = 24 if S.far else 96
    ring = lambda r, y: [(math.sin(a) * r, y, math.cos(a) * r) for a in np.linspace(0, 2 * math.pi, n + 1)]
    w = Part()
    for a, b, c, d in zip(ring(R0, .16), ring(R1, .16), ring(R1, .16)[1:], ring(R0, .16)[1:]):
        w.quad(a, b, c, d)
    S.put('water', w)
    for r in (R0, R1):
        k = Part().lathe([(r + .22, 0), (r + .22, .5), (r - .22, .5), (r - .22, 0)], n)
        S.put('stone', k)
    m = 40
    half = 2.1  # 四座桥，半宽
    for i in range(m):
        a = 2 * math.pi * (i + .5) / m
        for r in (R0, R1):
            x, z = math.sin(a) * r, math.cos(a) * r
            if min(abs(x), abs(z)) > half + 1.5:
                S.block(x, z, 2 * math.pi * r / m + .1, .5, .55, 0, a)
    for q in range(4):
        with S.at(0, 0, 0, q * Q):
            for s in (1, -1):  # 桥两边到 40 块挡板之间补上
                for r in (R0, R1):
                    S.block(s * (half + 1.5), math.sqrt(r * r - (half + 1.5) ** 2), 3.2, .6, .55)
            S.box('stone', half * 2, .2, 1.8, (0, .42, 24.), skip='b')
            S.block(0, 24., half * 2, 2.4, .62)
            for f in (1, -1):
                p = Part().quad(*((-half, 0, f * 2.3), (half, 0, f * 2.3), (half, .62, f * .9), (-half, .62, f * .9))[::1 if f > 0 else -1])
                S.put('stone', p, (0, 0, 24.))
                S.block(0, 24. + f * 1.75, half * 2, 1.2, .62, 0, 0 if f > 0 else math.pi, True)
            for s in (1, -1):
                rail(S, *( ((s * half, 22.), (s * half, 26.))), .62 * .55, 'stone', 1.4, 'stone', high=.9)
    court_wall(S, 16.6, 3., 5.4)
    drum(S, 'earth', 10.6, .9, 0, 48)
    for q in range(4):
        stairs(S, *(Y(q * Q) @ A(0, 0, 10.45))[[0, 2]], 2.8, .9, 1.7, turn=q * Q)
    with S.at(0, .9, 0):
        cross_hall(S, 6.6, 2.9, 3., 2.9, .3, True)


def shrine(S):
    """九庙里的一座：方院，四面开门，正中方台上盖重屋。"""
    court_wall(S, 14.2, 2.9, 5., 4.2)
    cross_hall(S, 6.4, 2.8, 3., 2.7, .9, False)


def great_shrine(S):
    """最南边单独的一座，比别的大一倍（太初祖庙）。"""
    court_wall(S, 21., 3.4, 6., 6.)
    with S.at(0, 0, 0):
        plat(S, 24, 24, .9, 0, 'earth')
        for q in range(4):
            stairs(S, *(Y(q * Q) @ A(0, 0, 12.))[[0, 2]], 3.2, .9, 1.5, turn=q * Q)
        with S.at(0, .9, 0):
            cross_hall(S, 10.5, 4., 3.8, 3.6, 1.1, False)


M.add('前殿', front_hall, ((40, 30, 52), (0, 5, 0)))
M.add('宫阙', palace_que, ((10, 12, 40), (4, 6, 8)))
M.add('武库', arsenal, ((40, 46, 66), (0, 0, 0)))
M.add('神明台', dew_terrace, ((28, 18, 26), (0, 11, 0)))
M.add('凤阙', phoenix_que, ((8, 10, 38), (0, 9, 0)))
M.add('明堂辟雍', biyong, ((34, 30, 44), (0, 2, 0)))
M.add('九庙', shrine, ((24, 18, 30), (0, 3, 0)))
M.add('大庙', great_shrine)
M.save()
