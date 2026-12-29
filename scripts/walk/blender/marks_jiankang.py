"""建康的地标：朱雀航（浮桥）、朱雀门、石头城烽火楼、大司马门外的石阙、国门、神道石刻。
朱雀航、朱雀门、烽火楼：《景定建康志》卷十六、二十、二十二；石阙、国门：《梁书·武帝纪》；国门 2023 年发掘出三个门洞；石刻照萧景墓（量得的尺寸）。
blender -b --factory-startup -t 3 -P marks_jiankang.py -- [shot=1] [only=朱雀航,…]"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_early_lib import *  # noqa: E402,F401,F403
from marks_early_lib import L, _plain, _rope  # noqa: E402,F401
from marks_early_bridge import floating_bridge  # noqa: E402

M = Marks('jiankang', '建康的地标', 'jin')


def zhuque_bridge(S):
    floating_bridge(S, 22.7, 8., .8, 5)


def zhuque_gate(S):
    """朱雀门：三个门洞，城台上两层楼，楼上两只铜雀，门楣上一龙一虎相对。"""
    y = gatebody(S, 3, 25.4, 'palace', 'brick', False, None, True)
    with S.at(0, y, 0):
        a, b = 12.5, 5.3
        for p, q in (((-a, b), (a, b)), ((a, b), (a, -b)), ((a, -b), (-a, -b)), ((-a, -b), (-a, b))):
            rail(S, p, q, 0, 'wood', 1.8, 'wood')
        plat(S, 19.6, 7.6, .35)
        top = tower(S, 17.6, 5.6, [3.2, 2.7], 7, 2, 'xie', .35, over=1.7, shrink=.6, deck=.8, dou=.8, first='wd', upper='wd')
        for s in (1, -1):
            bronze_bird(S, s * 4.6, top - .15, 0, 1.15, s * .3)
    for s in (1, -1):
        r = clay_part(('relief', s > 0), 90 if S.far else 1300, lambda s=s: relief_clay(s > 0))
        S.put('timber', r, (s * 1.7, 6.35, 5.62), None, (-1.5 if s > 0 else 1.5, 1.5, 1.2), 0x7d4a30)


def beacon(S):
    """烽火楼：夯土高台上的木楼，楼顶平台架着火盆。"""
    h = 4.6
    terrace(S, 9.6, 9.6, h, 0, 'earth', 1, rails='senw', gaps=(('e', 3.35, 2.),))
    stairs(S, 5.95, -2.2, 1.9, h, 7.)
    S.box('brick', 2.7, h, 2.6, (5.95, 0, -3.5))
    S.block(5.95, -3.5, 2.7, 2.6, h)
    with S.at(0, h, 0):
        y = 0.
        w = 5.2
        for i, k in enumerate((2.8, 2.5)):
            with S.at(0, y, 0):
                walls(S, w, w, k, 3, 3, 'wd' if not i else 'w', 'w', 'w', r=.8)
                S.block(0, 0, w + .2, w + .2, k + .6)
                hh = L.dougong(S, w, w, k, 3, 3, 0, .7)
                with S.at(0, k + hh, 0):
                    skirt(S, w + 2.2, w + 2.2, 1.55, .75, over=1.1)
                y += k + hh + .75
                w -= .9
                S.box('wood', w + 1.1, .4, w + 1.1, (0, k + hh + .65, 0), skip='tb')
                S.box('dark', w + 1.7, .15, w + 1.7, (0, k + hh + 1.05, 0), skip='')
                e = w / 2 + .75
                for p, q in (((-e, e), (e, e)), ((e, e), (e, -e)), ((e, -e), (-e, -e)), ((-e, -e), (-e, e))):
                    rail(S, p, q, k + hh + 1.2, 'wood', 1.4, 'wood')
                y += .45
        with S.at(0, y, 0):  # 顶上：石台、铁火盆、柴、火
            S.box('stone', 2., .7, 2., skip='b')
            S.put('pot', Part().lathe([(.3, 0), (.55, .25), (.95, .7), (1., .75), (.9, .7), (.5, .35), (0, .3)], 8 if S.far else 16), (0, .7, 0), color=0x4a4038)
            f = Part()
            for i in range(4 if S.far else 13):
                a = i * 2.4
                f.beam((math.sin(a) * .7, 1.2, math.cos(a) * .7), (math.sin(a + 2.7) * .25, 2.1 + .1 * (i % 3), math.cos(a + 2.7) * .25), .12, .12)
            S.put('bark' if False else 'dark', f)
            S.put('lamp', Part().lathe([(.42, 1.3), (.5, 1.6), (.3, 2.2), (.1, 2.7), (0, 3.1)], 5, wob=lambda a, i: 1 + .25 * math.sin(a * 3 + i * 2)))
            S.lamp(0, 2.3, 0)


def stone_que(S):
    """大司马门外一对石阙：石头阙身，上头浮雕神兽，盖石头屋檐。门在 z=0。"""
    for s in (1, -1):
        with S.at(s * 14.5, 0, 15.):
            for x, w, d, h in ((0, 3.6, 2., 6.6), (s * 2.7, 2., 1.6, 4.6)):
                S.box('stone', w + .7, .5, d + .7, (x, 0, 0))
                S.box('stone', w + .3, .35, d + .3, (x, .5, 0))
                S.box('stone', w, h - .85, d, (x, .85, 0), top=.95)
                S.block(x, 0, w + .7, d + .7, h + 2.)
                for i in range(3):
                    S.box('stone', w * .95 + .16 + i * .34, .26, d * .95 + .16 + i * .34, (x, h + i * .24, 0), skip='')
                with S.at(x, h + .74, 0):
                    W, D = w + 2., d + 1.9
                    p = Part()
                    p.box(W, .16, D, skip='')
                    r = .72
                    hx = W / 2 - D / 2 * .8
                    c = [(-W / 2, .16, D / 2), (W / 2, .16, D / 2), (W / 2, .16, -D / 2), (-W / 2, .16, -D / 2)]
                    a, b = (-hx, .16 + r, 0), (hx, .16 + r, 0)
                    p.quad(c[0], c[1], b, a).quad(c[2], c[3], a, b).face([c[1], c[2], b], [(0, 0), (1, 0), (.5, 1)]).face([c[3], c[0], a], [(0, 0), (1, 0), (.5, 1)])
                    if not S.far:
                        n = int(W / .34)
                        for i in range(n):  # 石头上刻出的瓦垄
                            px = (i + .5 - n / 2) * W / n
                            k = min(1., (W / 2 - abs(px)) / (W / 2 - hx))
                            for f in (1, -1):
                                p.beam((px, .19, f * D / 2), (px, .19 + r * k, f * D / 2 * (1 - k)), .12, .1, skip='b')
                        p.beam((-hx - .3, .2 + r, 0), (hx + .3, .2 + r, 0), .26, .34)
                    S.put('stone', p)
                if w > 3:
                    for f in (1, -1):
                        rel = clay_part(('relief', s > 0), 90 if S.far else 1300, lambda s=s: relief_clay(s > 0))
                        S.put('stone', rel, (x, 4.35, f * (d / 2 * .965 + .03)), 0 if f > 0 else math.pi, (1.45, 1.45, 1.5))
                        if not S.far:
                            for yy in (2.95, 5.7):
                                S.box('stone', w * .97, .16, .1, (x, yy, f * (d / 2 * .975 + .04)), 0 if f > 0 else math.pi, skip='bk')
                            t = Part()  # 下半截铭文，竖道示意
                            for i in range(15):
                                t.quad(((i - 7) * .2 - .02, 1.2, 0), ((i - 7) * .2 + .02, 1.2, 0), ((i - 7) * .2 + .02, 2.75, -.02), ((i - 7) * .2 - .02, 2.75, -.02))
                            S.put('tint', t, (x, 0, f * (d / 2 + .02)), 0 if f > 0 else math.pi, color=0x8f8672)


def state_gate(S):
    """国门：三个门洞，城台上一座两层楼。"""
    y = gatebody(S, 3, 23., 'palace', 'brick', False, None, True, deep=9.4)
    with S.at(0, y, 0):
        a, b = 11.3, 4.5
        for p, q in (((-a, b), (a, b)), ((a, b), (a, -b)), ((a, -b), (-a, -b)), ((-a, -b), (-a, b))):
            rail(S, p, q, 0, 'wood', 1.8, 'wood')
        plat(S, 17.4, 6.6, .35)
        tower(S, 15.6, 4.8, [3.2, 2.7], 5, 2, 'hip', .35, over=1.6, shrink=.5, deck=.75, dou=.8, first='wd', upper='w')


def spirit_way(S):
    """神道石刻：一对石辟邪、一对石柱。柱身一道道竖棱，上头方版刻字，柱顶莲花盖上蹲一只小兽。"""
    big = clay_part('bixie', 420 if S.far else 6500, bixie_clay)
    for s in (1, -1):
        with S.at(s * 5.4, 0, 5.5):
            S.box('stone', 2.3, .4, 4.4, skip='b')
            S.put('stone', big, (0, .4, 0), None, (s, 1, 1))
            S.block(0, 0, 2.3, 4.4, 3.6)
        with S.at(s * 5.4, 0, -4.5):
            S.box('stone', 1.7, .45, 1.7, skip='b')
            S.put('stone', Part().lathe([(.80, 0), (.86, .16), (.66, .40), (.52, .52)], 8 if S.far else 20), (0, .45, 0))
            n = 24
            S.put('stone', Part().lathe([(.44, 0), (.40, 4.2)], 8 if S.far else n * 2, wob=None if S.far else (lambda a, i: 1 + .05 * math.cos(a * n))), (0, .97, 0))
            S.box('stone', 1.2, .72, .22, (0, 3.75, .42))
            t = Part()
            if not S.far:
                for i in range(6):
                    t.quad(((i - 2.5) * .17 - .03, .08, 0), ((i - 2.5) * .17 + .03, .08, 0), ((i - 2.5) * .17 + .03, .64, 0), ((i - 2.5) * .17 - .03, .64, 0))
                S.put('tint', t, (0, 3.75, .535), color=0x8f8672)
                S.put('stone', Part().lathe([(.46, 0), (.49, .08), (.46, .16)], 20), (0, 3.45, 0)).put('stone', Part().lathe([(.45, 0), (.48, .07), (.45, .14)], 20), (0, 4.62, 0))
            S.put('stone', Part().lathe([(.42, 0), (.72, .10), (.80, .26), (.62, .36), (0, .40)], 8 if S.far else 32, wob=None if S.far else (lambda a, i: 1 + (.07 * abs(math.cos(a * 8)) if 0 < i < 4 else 0))), (0, 5.17, 0))
            S.put('stone', clay_part('bixie', 420 if S.far else 1500, bixie_clay), (0, 5.52, 0), None, (.25,) * 3)
            S.block(0, 0, 1.7, 1.7, 6.)


M.add('朱雀航', zhuque_bridge, ((22, 9, 20), (0, 0, 0)))
M.add('朱雀门', zhuque_gate, ((16, 14, 44), (0, 8, 0)))
M.add('烽火楼', beacon, ((20, 16, 20), (0, 7, 0)))
M.add('石阙', stone_que, ((8, 6, 36), (10, 4, 15)))
M.add('国门', state_gate, ((16, 14, 40), (0, 7, 0)))
M.add('神道石刻', spirit_way, ((3, 4, 17), (0, 2.4, 0)))
M.save()
