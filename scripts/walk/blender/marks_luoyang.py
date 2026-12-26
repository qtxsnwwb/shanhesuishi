"""隋唐洛阳的地标：应天门、明堂、天堂、天枢、天津桥四楼。
应天门：考古发掘一门三道、东西各有双向三出阙；明堂：《旧唐书·礼仪志》高二百九十四尺、方三百尺、三层；天堂：遗址台基南北 77.7 米、东西 69.15 米；
天枢：《资治通鉴》卷二〇五高一百五尺、径十二尺、八面、铁山周一百七十尺；天津桥四楼：《元和郡县图志》卷五。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_late_lib import *  # noqa: E402,F401,F403
from marks_late_lib import _plain  # noqa: E402

M = Marks('tang-luoyang', '隋唐洛阳地标', 'tang')
BRONZE, LACQUER = 0x7a6236, 0x23211f


def yingtian(S):
    # 城台用街景里通用的（三个门洞、马道都接好了），这里只盖台上的城楼
    with S.at(0, 8.35, 0):
        hall(S, 21.5, 4.6, 3.6, 9, 2, 'hip', porch=1.7, over=1.9, front='wd', back='wd')


DECK = 8.35


def duolou(S):
    """门楼一边的朵楼和往南的飞廊，左右对称，两边摆同一件。原点在朵楼正中的地上。"""
    podium(S, 12.6, 12.6, DECK)
    with S.at(0, DECK, 0):
        hall(S, 6.8, 6.8, 3.2, 3, 3, 'xie', over=1.6, tiers=2, band=.9, lite=True)
    with S.at(0, 0, 14.):
        podium(S, 5.2, 15.6, DECK, rails='ew')
    gallery(S, (0, 7.2), (0, 21.2), DECK, 3.0, 2.6, rails=False)


def yingque(S):
    """三出阙：朝东、朝南各跌落两级。西边那座就是它转 90 度。"""
    que(S, 0, 0, DECK, 1)


def dragon_climb():
    """趴在圆顶上、头朝上托着的龙，长约 5 米。Blender 坐标：身子顺 -y（外）往 +y（里）爬。"""
    c = Clay((-1.1, -3.0, -.3), (1.1, 2.7, 3.0), .05)
    pts = [(.0, -2.7, .25), (.5, -1.9, .35), (.0, -1.1, .5), (-.45, -.3, .7), (.0, .5, 1.0), (.2, 1.1, 1.5), (0, 1.35, 1.95)]
    c.join(c.path(pts, [.05, .17, .25, .28, .27, .22, .2], fine=5))
    dragon_head(c, A(0, 1.3, 1.85), math.pi / 2, .62)
    for s in (1, -1):
        c.join(c.path([(s * .2, .4, .95), (s * .7, .7, .85), (s * .8, 1.1, 1.1)], [.12, .09, .06], fine=3), .05)
        c.join(c.path([(s * .1, -1.0, .5), (s * .7, -.8, .35), (s * .85, -.4, .3)], [.12, .09, .06], fine=3), .05)
    for k in np.linspace(0, 1, 9):
        i = min(5, int(k * 6))
        p = np.array(pts[i]) + (np.array(pts[i + 1]) - np.array(pts[i])) * (k * 6 - i)
        c.join(c.rod(p + A(0, 0, .22), p + A(0, -.08, .46), .06, .02), .03)
    return carved(c, 'dragon', 620, 1, 1, 60)


def phoenix():
    """铁凤：展翅站着，高 2.6 米。"""
    c = Clay((-2.2, -1.2, -.1), (2.2, 2.2, 2.9), .045)
    c.join(c.path([(0, .5, 1.05), (0, 0, 1.15), (0, -.45, 1.45), (0, -.55, 2.0), (0, -.62, 2.35)], [.25, .36, .26, .13, .13], fine=4))
    c.join(c.path([(0, -.62, 2.38), (0, -.95, 2.32)], [.13, .02]), .03)
    c.join(c.path([(0, -.55, 2.48), (0, -.3, 2.75), (0, -.05, 2.72)], [.05, .06, .02], fine=3), .03)
    for s in (1, -1):
        for k in range(5):
            t = k / 4
            c.join(c.path([(s * .25, .0 + t * .2, 1.35), (s * (1.0 - t * .1), .15 + t * .35, 2.0 - t * .5), (s * (1.95 - t * .5), .3 + t * .5, 2.5 - t * .95)], [.16, .13, .05], (1, 1, 1), fine=4), .05)
        c.join(c.path([(s * .16, .05, .95), (s * .17, .0, .0)], [.09, .06]), .04)
    for k in (-1, 0, 1):
        c.join(c.path([(k * .1, .5, 1.05), (k * .35, 1.2, 1.35), (k * .6, 1.9, 2.1 - abs(k) * .3)], [.15, .12, .05], fine=4), .05)
    c.join(c.box((0, 0, .03), (.45, .45, .06), .02))
    return carved(c, 'phoenix', 1500, 1, 1, 60)


def flame(S, r, y, color=0xe8a63a):
    """火珠：一颗珠子外面一圈火焰。"""
    b = Part().lathe([(0, -r), (r * .7, -r * .7), (r, 0), (r * .7, r * .7), (0, r)], 8 if S.far else 18)
    S.put('gold', _plain(b), (0, y, 0))
    for k in range(4 if S.far else 8):
        a = 2 * math.pi * k / (4 if S.far else 8)
        f = Part().slab([(-r * .35, 0), (r * .35, 0), (r * .22, r * .8), (r * .32, r * 1.3), (0, r * 1.9), (-r * .12, r * 1.1), (-r * .30, r * .7)], .06)
        S.put('gold', _plain(f), Y(a) @ A(0, y - r * .2, r * .95), a)


DIR = [0x9a3324, 0x2f6a63, 0x5e6165, 0xd9d2c2]  # 南赤 东青 北黑 西白；黑的提亮一些，纯黑看不出木纹，像没画完


def mingtang(S):
    skin = dict(tile='pot', color=LACQUER, trim='pot', tcolor=0x2c2926)
    base(S, 41, 41, 1.6, rails=True, gaps=[(q, 0, 6.4) for q in 'senw'])
    for q in range(4):
        with S.at(0, 0, 0, q * math.pi / 2):
            stairs(S, 0, 20.5, 5.6, 1.6, 2.7)
            # 铁渠：象辟雍的一圈水，四面有桥
    n = 24 if S.far else 48
    mid = 30.6  # 台基四角离中心 29 米，水渠整圈都在外面
    for i in range(60):  # 渠边跨不过去，要从四面的桥上过
        t = 2 * math.pi * (i + .5) / 60
        if min(abs(math.sin(t)), abs(math.cos(t))) * mid > 4:
            S.block(math.sin(t) * mid, math.cos(t) * mid, 3.3, 2., .5, 0, t)
    for r in (mid - .9, mid + .9):
        S.put('tint', Part().lathe([(r + .14, 0), (r + .14, .3), (r - .14, .3), (r - .14, 0)], n), color=0x4b4a46)
    S.put('water', _ringplate(mid - .8, mid + .8, .24, n))
    for q in range(4):
        with S.at(0, 0, 0, q * math.pi / 2):
            S.box('stone', 5.6, .56, 2.6, (0, 0, mid))
            S.block(0, mid, 5.6, 2.6, .56)
            for z, turn in ((mid + 1.3, 0), (mid - 1.3, math.pi)):  # 桥两头的踏步
                stairs(S, 0, z, 5.2, .56, .8, turn=turn, cheeks=False)
    with S.at(0, 1.6, 0):
        # 下层：方的，四面各按方位上色
        w, h = 31., 5.2
        walls(S, w, w, h, 11, 11, 'wd', 'wd', 'wd')
        S.block(0, 0, w + .3, w + .3, h + 1)
        for q in range(4):
            c = DIR[q]
            S.box('timber', w + .4, .42, .16, Y(q * math.pi / 2) @ A(0, h - .75, w / 2 + .12), q * math.pi / 2, c)
            if not S.far:
                for i in range(12):
                    S.box('timber', .5, 1.5, .14, Y(q * math.pi / 2) @ A(-w / 2 + w * i / 11, .1, w / 2 + .24), q * math.pi / 2, c)
        hh = dougong(S, w, w, h, 11, 11)
        with S.at(0, h + hh, 0):
            skirt(S, w + 5, w + 5, 5.6, 3.6, over=2.5, **skin)
        y = h + hh + 3.6
        # 平坐
        S.box('wood', 25.4, .9, 25.4, (0, y - .5, 0), skip='tb')
        S.box('dark', 27.2, .2, 27.2, (0, y + .4, 0), skip='')
        S.block(0, 0, 27.2, 27.2, y + .6, y - .6)
        for a, b in (((-13.4, 13.4), (13.4, 13.4)), ((13.4, 13.4), (13.4, -13.4)), ((13.4, -13.4), (-13.4, -13.4)), ((-13.4, -13.4), (-13.4, 13.4))):
            rail(S, a, b, y + .6, 'wood', 2.2, 'wood')
        # 中层：十二边，法十二辰，圆盖
        with S.at(0, y + .6, 0):
            r, h = 10.6, 4.4
            ring_walls(S, r, 12, h, doors=(0, 3, 6, 9))
            ring_block(S, r, h, 0, 6)
            hh = ring_dou(S, r - .1, h, 12, between=1)
            with S.at(0, h + hh, 0):
                round_roof(S, r + 2.6, 6.6, 3.0, color=LACQUER, tcolor=0x2c2926, over=2.5)
                d = once('dragon', lambda: part_of(dragon_climb()))
                if not S.far:
                    for k in range(9):  # 九龙捧着上层
                        a = 2 * math.pi * k / 9
                        S.put('gold', _plain(d), Y(a) @ A(0, 1.25, 8.9), a + 0, (1., .95, 1.))
            y2 = h + hh + 2.7
            with S.at(0, y2, 0):
                S.put('wood', Part().lathe([(6.6, 0), (7.6, .5), (7.6, .75), (0, .75)], 24))
                ring_rail(S, 7.4, .75, n=12, paint='wood', kind='wood', solid=False)
                r, h = 5.6, 3.8
                ring_walls(S, r, 24, h, doors=(0, 6, 12, 18), r_col=.6, y=.75)
                hh = ring_dou(S, r - .1, h + .75, 24, .8)
                with S.at(0, h + .75 + hh, 0):
                    round_roof(S, r + 2.4, .5, 4.4, color=LACQUER, tcolor=0x2c2926, over=2.3)
                    S.put('gold', _plain(Part().lathe([(.9, -.5), (.95, .1), (.5, .4), (.35, .9), (.7, 1.1), (0, 1.12)], 8 if S.far else 16)), (0, 4.3, 0))


def _ringplate(a, b, y, n):
    p = Part()
    for i in range(n):
        t0, t1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        q = lambda r, t: (math.sin(t) * r, y, math.cos(t) * r)
        p.quad(q(b, t0), q(b, t1), q(a, t1), q(a, t0), [(0, 0), (.2, 0), (.2, .1), (0, .1)])
    return p


TOP = 1.6 + 5.2 + .98 + 3.6 + .6 + 4.4 + .98 + 2.7 + .75 + 3.8 + .784 + 4.3 + 1.1


def top_phoenix(S):
    S.put('gold', _plain(once('phoenix', lambda: part_of(phoenix()))), (0, TOP, 0))


def top_pearl(S):
    flame(S, 1.05, TOP + .9)


def tiantang(S):
    skin = dict(color=0x2f3a34, tcolor=0x2b302c)
    base(S, 31, 33, 1.4, rails=True, gaps=[('s', 0, 5), ('n', 0, 5)])
    stairs(S, 0, 16.5, 4.4, 1.4, 2.4)
    stairs(S, 0, -16.5, 4.4, 1.4, 2.4, turn=math.pi)
    y = 1.4
    n = 16
    for i, (r, h) in enumerate(((11.6, 8.2), (10.4, 7.6), (9.2, 7.2), (7.9, 6.4), (6.6, 5.6))):
        with S.at(0, y, 0):
            half = h / 2
            ring_walls(S, r, n, half, 'w' if i == 0 else 'p', doors=(0, 8) if i == 0 else (), r_col=1.1, cols=h)
            ring_walls(S, r - .1, n, half, y=half, cols=None)
            ring_block(S, r, h, 0, 8)
            hh = ring_dou(S, r - .1, h, n, 1.1)
            last = i == 4
            with S.at(0, h + hh, 0):
                rise = 7.4 if last else 2.0
                round_roof(S, r + 2.5, .5 if last else r - 1.1, rise, tile='pot', over=2.4, seg=32, raft=.95, ribs=None if last else int(2 * math.pi * r / .55), **skin)
                if last:
                    S.put('gold', _plain(Part().lathe([(1., -.6), (1.05, .1), (.5, .5), (.4, 1.2), (.9, 1.6), (1.0, 2.1), (.6, 2.7), (0, 3.6)], 8 if S.far else 16)), (0, rise, 0))
            t = h + hh + 2.0
            if not last:
                S.put('wood', Part().lathe([(r - 1.1, -.2), (r + .3, .3), (r + .3, .5), (0, .5)], 12 if S.far else 32), (0, t, 0))
                ring_rail(S, r + .1, t + .5, n=16, paint='wood', kind='wood', gap=4.5, solid=False)
                y += t + .5


def tianshu(S):
    def hillock():
        """铁山：一道道竖着的山棱，坡脚收进地里。"""
        c = Clay((-8.8, -8.8, -.4), (8.8, 8.8, 5.6), .14)
        r = np.hypot(c.x, c.y)
        a = np.arctan2(c.y, c.x)
        edge = 7.9 + .4 * np.sin(a * 5 + 1) + .22 * np.sin(a * 11)
        t = np.clip(1 - r / edge, 0, 1)
        crag = np.abs(np.sin(a * 7 + 1.6 * np.sin(r * 1.1))) * .9 + np.abs(np.sin(a * 13 + r * 1.7)) * .4
        top = 4.7 * t ** .85 + crag * np.minimum(1, t * 3) * (.4 + .6 * t) - .15
        c.d = np.maximum((c.z - top) * .5, r - edge).astype('f4')
        return carved(c, 'hillock', 3600, 1, 0, 40)

    def coil():
        """盘在山上的铜龙：身子绕半圈，背上有鳍，四只爪，头探出来。"""
        c = Clay((-7.6, -7.6, .1), (7.6, 7.6, 6.2), .09)
        n = 13
        P = [((6.7 - i * .30) * math.cos(i * .30), (6.7 - i * .30) * math.sin(i * .30), 1.35 + i * .235 + .22 * math.sin(i * 1.5)) for i in range(n)]
        R = [.06, .2, .3, .38, .43, .45, .45, .44, .42, .38, .33, .30, .30]
        c.join(c.path(P, R, fine=5))
        for i in np.linspace(.6, n - 1.6, 30):  # 背鳍
            k = int(i)
            q = np.array(P[k]) + (np.array(P[k + 1]) - np.array(P[k])) * (i - k)
            w = np.array(P[k + 1]) - np.array(P[k])
            w = w / np.linalg.norm(w)
            h = R[k]
            c.join(c.rod(q + A(0, 0, h * .8), q - w * .16 + A(0, 0, h + .24), .10, .02), .03)
        for i in (4, 9):  # 前后爪
            q = np.array(P[i])
            o = q / np.linalg.norm(q * A(1, 1, 0)) * A(1, 1, 0)
            c.join(c.path([q, q + o * .7 + A(0, 0, .1), q + o * 1.0 + A(0, 0, -.55)], [.26, .2, .15], fine=3), .08)
            side = A(-o[1], o[0], 0)
            for u in (-1, 0, 1):
                e = q + o * 1.0 + A(0, 0, -.55)
                c.join(c.rod(e, e + o * .38 + side * u * .26 + A(0, 0, -.2), .08, .03), .03)
        dragon_head(c, np.array(P[-1]), math.atan2(P[-1][1] - P[-2][1], P[-1][0] - P[-2][0]) - .9, 1.)
        return carved(c, 'coil', 2600, 1, 1, 60)
    if S.far:
        S.put('pot', Part().lathe([(8., 0), (6., 1.6), (3.4, 3.4), (1.9, 5.2)], 12), color=0x3f3a33)
    else:
        S.put('pot', once('hillock', lambda: part_of(hillock())), color=0x3f3a33)
        d = once('coil', lambda: part_of(coil()))
        for k in range(2):
            S.put('pot', d, turn=k * math.pi, color=0x8c6d38)
    ring_block(S, 7.4, 1.4, 0, 4)
    ring_block(S, 5., 3.2, 1.2, 4)
    r = 1.87 / math.cos(math.pi / 8)
    top = 32.6
    S.put('pot', Part().lathe([(r, 3.4), (r, top)], 8, math.pi / 8, math.pi / 8 + 2 * math.pi).lathe([(r + .22, 4.6), (r + .22, 5.2), (r, 5.4)], 8, math.pi / 8, math.pi / 8 + 2 * math.pi), color=BRONZE)
    S.block(0, 0, 3.8, 3.8, top)
    if not S.far:  # 八面刻满名字：一行行竖着的字痕
        t = Part()
        for q in range(8):
            for c in range(8):
                x = (c - 3.5) * .175
                for j in range(40):
                    k = (j * 7 + c * 5 + q * 3) % 13
                    if k == 0:
                        continue
                    t.box(.07 + .012 * (k % 4), .26 + .07 * (k % 5), .01, Y(q * math.pi / 4) @ A(x, 6.6 + j * .59, 1.876), Y(q * math.pi / 4), skip='blrtk')
        S.put('pot', t, color=0x3f3420)
        for z in (6.2, 30.6):
            S.put('pot', Part().lathe([(r + .02, z), (r + .16, z + .06), (r + .16, z + .22), (r + .02, z + .28)], 8, math.pi / 8, math.pi / 8 + 2 * math.pi), color=0x94753a)
    # 腾云承露盘，径三丈
    seg = 12 if S.far else 40
    wob = None if S.far else (lambda a, i: 1 + (.05 * math.sin(a * 10) if 1 <= i <= 3 else 0))
    S.put('pot', Part().lathe([(r, top - 1.2), (2.6, top - .7), (4.0, top - .1), (4.7, top + .5), (4.65, top + .8), (4.2, top + .75), (3.9, top + .45), (0, top + .4)], seg, wob=wob), color=BRONZE)
    if S.far:
        for k in range(4):
            S.box('pot', .5, 3.6, .5, Y(math.pi / 4 + k * math.pi / 2) @ A(0, top + .4, 2.2), color=BRONZE)
    else:
        d = once('dragonup', lambda: part_of(standing_dragon()))
        for k in range(4):
            a = math.pi / 4 + k * math.pi / 2
            S.put('pot', d, Y(a) @ A(0, top + .45, 2.5), a, color=BRONZE)
    flame(S, 1.25, top + 5.0)


def standing_dragon():
    """人立的龙，高约 3.7 米（一丈二尺），两只前爪往里举着。正面朝里（+y）。"""
    c = Clay((-1.2, -1.4, -.1), (1.2, 2.6, 4.5), .055)
    c.join(c.path([(.3, -1.1, .25), (-.2, -.7, .35), (0, -.1, .7), (0, -.25, 1.6), (0, 0, 2.5), (0, .15, 3.2), (0, .3, 3.5)], [.08, .2, .34, .38, .32, .24, .22], fine=5))
    dragon_head(c, A(0, .15, 3.35), math.pi / 2, .72)
    for s in (1, -1):
        c.join(c.path([(s * .2, .0, 2.6), (s * .6, .7, 2.9), (s * .45, 1.5, 3.7)], [.17, .13, .1], fine=4), .06)
        c.join(c.path([(s * .22, -.1, .9), (s * .6, .35, .6), (s * .55, .3, .05)], [.22, .17, .15], fine=4), .06)
    for k in range(8):
        z = .9 + k * .33
        c.join(c.rod((0, -.35 + max(0, z - 2) * .22, z), (0, -.75 + max(0, z - 2) * .22, z + .15), .08, .02), .03)
    return carved(c, 'standing', 1500, 1, 1, 60)


def bridge_tower(S):
    """天津桥头路边的一座楼，踏道朝西。"""
    podium(S, 6.8, 6.8, 2.2)
    stairs(S, -3.4, 0, 2., 2.2, 3.4, turn=-math.pi / 2)
    with S.at(0, 2.2, 0):
        tower(S, 4.8, 4.8, [3.0, 2.6], 3, 3, 'xie', over=1.5, shrink=.4, deck=.8)


M.add('应天门', yingtian, ((20, 16, 44), (0, 7, 0)))
M.add('应天门朵楼', duolou)
M.add('应天门阙', yingque)
M.add('明堂', mingtang, ((34, 24, 62), (0, 16, 0)))
M.add('明堂凤', top_phoenix)
M.add('明堂珠', top_pearl)
M.add('天堂', tiantang, ((44, 30, 80), (0, 30, 0)))
M.add('天枢', tianshu, ((12, 9, 24), (0, 5, 0)))
M.add('天津桥楼', bridge_tower, ((-14, 9, 20), (0, 5, 0)))
M.save()
