"""邺城的地标：铜雀台、金虎台、冰井台和台间的阁道，凤阳门楼，中阳门外的铜驼，朱明门双阙。
blender -b --factory-startup -t 3 -P marks_ye.py -- [shot=1] [only=铜雀台,…]"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_early_lib import *  # noqa: E402,F401,F403
from marks_early_lib import L, _plain, _rope  # noqa: E402,F401

M = Marks('ye', '邺城的地标', 'jin')


def climb(S, w, d, h, wide=2.2):
    """东边顺着台壁的一道长台阶，北头到顶，往南下到地。返回栏杆该留的口子。"""
    run = d - 2.6
    z0 = -d / 2 + 2.6
    x = w / 2 + wide / 2 + .1
    stairs(S, x, z0, wide, h, run - .2)
    S.box('brick', wide + .8, h, 2.4, (x, 0, z0 - 1.2))
    S.block(x, z0 - 1.2, wide + .8, 2.4, h)
    for p, q in (((x + wide / 2 + .3, z0 - 2.3), (x + wide / 2 + .3, z0 - .1)), ((x - wide / 2, z0 - 2.3), (x + wide / 2 + .3, z0 - 2.3))):
        rail(S, p, q, h, 'wood', 1.6, 'wood')
    return ('e', -(z0 - 1.2), 2.2)


def side_hall(S, x, z, w, d, y, turn=0.):
    with S.at(x, y, z, turn):
        hall(S, w, d, 2.5, 3, 1, 'xie', over=.8, dou=.6, between=0)


def terrace_big(S, paint, storeys, bird, ways):
    w, d, h = 11.4, 20., 10.5
    gap = climb(S, w, d, h)
    terrace(S, w, d, h, 0, paint, 3, rails='senw', gaps=(gap, *([('s', 0, 2.6), ('n', 0, 2.6)] if ways else [])))
    with S.at(0, h, 0, Q):  # 正面朝东（城里）
        plat(S, 9.4, 6.6, .4)
        top = tower(S, 7.6, 4.9, storeys, 3, 2, 'xie', .4, over=1.15, shrink=.32, deck=.6, dou=.5, first='wd', upper='wd')
    for z in (7.4, -7.0):
        if not ways:
            side_hall(S, -.6 if z < 0 else 0, z, 5.4, 2.6, h)
    if bird:
        bronze_bird(S, 0, h + top - .1, 0, 1.35, Q)
    if ways:
        flyway(S, 10., 10.5, 18.14, 8.8)
        flyway(S, -10., 10.5, -19.71, 8.8)


def flyway(S, z0, y0, z1, y1):
    """台和台之间架空的阁道：木桥面，两边栏杆，上头盖顶。"""
    n = 1 if S.far else max(2, round(abs(z1 - z0) / 2.4))
    s = 1 if z1 > z0 else -1
    gallery(S, (0, z0), (0, z1), y0 + .02, 2.2, 2.3, y1 + .02, rails=False)
    b, r = Part(), Part()
    b.beam((0, y0 - .14, z0 - s * .3), (0, y1 - .14, z1 + s * .3), 2.6, .28, up=(0, 1, 0))
    for e in (1, -1):
        b.beam((e * 1.1, y0 - .45, z0), (e * 1.1, y1 - .45, z1), .3, .42)
        for u in (.42, .92):
            r.beam((e * 1.12, y0 + u, z0), (e * 1.12, y1 + u, z1), .09, .09)
        for i in range(n * 2 + 1):
            k = i / (n * 2)
            r.box(.1, 1., .1, (e * 1.12, y0 + (y1 - y0) * k, z0 + (z1 - z0) * k))
    for i in range(1, n):  # 斜撑
        k = i / n
        y, z = y0 + (y1 - y0) * k, z0 + (z1 - z0) * k
        for e in (1, -1):
            b.beam((e * 1.1, y - .5, z), (e * 1.1, y - 1.5, z - (z - (z0 if k < .5 else z1)) * .9), .2, .2)
    S.put('dark', b).put('wood', r)
    long = abs(z1 - z0)
    with S.at(0, 0, (z0 + z1) / 2, 0 if s > 0 else math.pi):
        S.block(0, 0, 2.6, long + .1, y0, y1, 0, True)
        # 坡的底面跟着抬起来，桥下能过人
        S.solid[-1]['low'] = y1
        for e in (1, -1):
            S.block(e * 1.12, 0, .12, long, y0 + 1., y1)


def tiger(S, paint):
    w, d, h = 10., 17.4, 8.8
    gap = climb(S, w, d, h)
    terrace(S, w, d, h, 0, paint, 2, rails='senw', gaps=(gap, *([('n', 0, 2.6)] if paint == 'brick' else [])))
    with S.at(0, h, 1.2, Q):
        plat(S, 9.2, 5.8, .4)
        tower(S, 7.6, 4.4, [2.8, 2.4], 3, 2, 'xie', .4, over=1.2, shrink=.35, deck=.7, dou=.6, first='wd', upper='w')


TIGER_TOP = 0.


def gold_phoenix(S):
    """后赵改名金凤台：台顶楼上放一只金凤。和金虎台立在同一处。"""
    s = L.Site('jin', True)
    top = tower(s, 7.6, 4.4, [2.8, 2.4], 3, 2, 'xie', .4, over=1.2, shrink=.35, deck=.7, dou=.6)
    bronze_bird(S, 0, 8.8 + top - .1, 1.2, 1.25, Q)


def ice(S, paint):
    w, d, h = 10., 17.4, 8.8
    gap = climb(S, w, d, h)
    terrace(S, w, d, h, 0, paint, 2, rails='senw', gaps=(gap, *([('s', 0, 2.6)] if paint == 'brick' else [])))
    # 冰室：四面敞开的长屋子，看得见一排井口
    with S.at(-.3, h, 1.4, Q):
        plat(S, 9.4, 6.0, .3)
        with S.at(0, .3, 0):
            pillars(S, 8.4, 5., 3., 3, 2, .9)
            for q, (long, off) in enumerate(((8.4, 2.5), (5., 4.2)) * 2):
                S.box('wood', long + .3, .3, .22, Y(q * Q) @ A(0, 2.7, off), q * Q)
            for i in range(4):
                for j in range(3):
                    if i in (0, 3) or j in (0, 2):
                        S.block(-4.2 + 8.4 * i / 3, -2.5 + 2.5 * j, .4, .4, 3.)
            hh = L.dougong(S, 8.4, 5., 3., 3, 2, 0, .8)
            with S.at(0, 3. + hh, 0):
                roof(S, 8.4 + 2.6, 5. + 2.6, 1.9, 'xie', over=1.3)
            for i in range(3):
                with S.at(-2.7 + i * 2.7, 0, 0):
                    S.put('stone', Part().lathe([(.74, 0), (.74, .62), (.56, .62), (.56, .08)], 8 if S.far else 8, a0=math.pi / 8, a1=math.pi / 8 + 2 * math.pi))
                    S.put('dark', Part().face([(math.sin(a) * .56, .1, math.cos(a) * .56) for a in np.linspace(0, 2 * math.pi, 9)[:-1]], [(0, 0)] * 8))
                    S.block(0, 0, 1.4, 1.4, 1.7)
                    if not S.far:  # 井架、辘轳、绳和桶
                        b = Part()
                        for s in (1, -1):
                            b.beam((s * .85, 0, .3), (s * .8, 1.7, 0), .1, .1).beam((s * .85, 0, -.3), (s * .8, 1.7, 0), .1, .1)
                        S.put('dark', b.beam((-.95, 1.66, 0), (.95, 1.66, 0), .12, .12))
                        S.put('timber', Part().lathe([(.16, -.3), (.16, .3)], 10), (0, 1.66, 0), spin('z', Q))
                        S.box('timber', .03, 1.0, .03, (.0, .66, .16))
                        S.put('timber', Part().lathe([(.15, 0), (.19, .32), (.16, .32), (.13, .05)], 10), (0, .62, .16))
    if not S.far:  # 堆着的冰和石墨（煤）
        for i, (x, z, c) in enumerate(((2.9, 6.6, 0xc9dce0), (2.2, 6.9, 0xc9dce0), (2.6, 6.75, 0xd6e6e8), (-3., 7.1, 0x2c2b2b), (-3.6, 6.8, 0x34322f))):
            y = h + (.5 if i == 2 else 0)
            S.box('tint', .75, .5, .6, (x, y, z), i * .4, c, '', top=.9)
        S.block(2.6, 6.75, 1.5, 1., h + 1., h)
        S.block(-3.3, 6.95, 1.4, .9, h + .5, h)


def phoenix_gate(S):
    """凤阳门：城台上再起五层楼，楼顶两只铜凤。y=8.95 是城台顶。"""
    w, d = 11.5, 6.4
    with S.at(0, 8.95, 0):
        plat(S, w + 1.6, d + 1.4, .35)
        top = tower(S, w, d, [2.5, 2.2, 2.1, 2.0, 2.0], 5, 3, 'hip', .35, over=1.3, shrink=.4, deck=.65, dou=.55, first='wd', upper='wd')
        for s in (1, -1):
            bronze_bird(S, s * 2.6, top - .35, 0, 1.35, s * .35)


def camel_pair(S):
    camels(S)


def zhuming(S):
    """朱明门外双阙：门墩两头各伸出一道墙，接到前面的方阙上。门宽 25.1。"""
    for s in (1, -1):
        x = s * 16.4
        S.box('earth', 2.4, 5.6, 9.5, (x, 0, 10.5), top=(.9, 1))
        S.block(x, 10.5, 2.4, 9.5, 6.6)
        S.box('brick', 2.5, .25, 9.5, (x, 5.6, 10.5), skip='')
        gz = Part()
        for f in (1, -1):
            gz.quad((-4.75, 5.8, 1.5), (4.75, 5.8, 1.5), (4.75, 6.6, 0), (-4.75, 6.6, 0), [(0, 0), (4, 0), (4, .7), (0, .7)]) if f > 0 else gz.quad((4.75, 5.8, -1.5), (-4.75, 5.8, -1.5), (-4.75, 6.6, 0), (4.75, 6.6, 0), [(0, 0), (4, 0), (4, .7), (0, .7)])
        S.put('tile', gz, (x, 0, 10.5), Q)
        _rope(S, 'ridge', [(x, 6.6, 5.8), (x, 6.6, 15.2)], .14)
        with S.at(x, 0, 17.5):
            que(S, 5.6, 5.6, 9.2, nx=3, top_h=2.1, over=1.3)


V = ((30, 22, 30), (0, 9, 0))
M.add('铜雀台', lambda S: terrace_big(S, 'earth', [2.8, 2.4], False, False), V)
M.add('铜雀台高楼', lambda S: terrace_big(S, 'brick', [2.3, 2.0, 2.0, 1.9, 1.9], True, True), ((40, 26, 40), (0, 13, 0)))
M.add('金虎台', lambda S: tiger(S, 'earth'))
M.add('金凤台', lambda S: tiger(S, 'brick'), V)
M.add('金凤', gold_phoenix, ((8, 18, 9), (0, 17, 1)))
M.add('冰井台', lambda S: ice(S, 'earth'))
M.add('冰井台砖', lambda S: ice(S, 'brick'), V)
M.add('凤阳门', phoenix_gate, ((22, 22, 36), (0, 17, 0)))
M.add('铜驼', camel_pair, ((3, 2.2, 7), (0, 1.4, 0)))
M.add('朱明门双阙', zhuming, ((18, 9, 44), (0, 6, 12)))
M.save()
