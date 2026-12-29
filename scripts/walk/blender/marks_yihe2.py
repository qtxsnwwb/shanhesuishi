"""颐和园第一批（约 1896—1898 年）东边宫殿区、德和园大戏楼和远处影子要新做的件，写成 public/walk/marks/yihe-b.bin；前山和长廊在 marks_yihe.py。
有出处的：东宫门、仁寿殿是灰瓦、没有正脊的卷棚顶；仁寿殿坐西朝东、四面有廊；大戏楼高约 21 米，三层，三块匾从上往下是庆演昌辰、承平豫泰、欢胪荣曜；看戏廊一边十间；东宫门外牌楼四柱七楼。
照照片看的：大戏楼底层绿柱子、红矮栏，二层三层红柱红栏，砖台石边。
推测的：东宫门照五间做；大戏楼各层多高；铜龙铜凤只做大形；桥、岛、石船、文昌阁只是远看的影子，第二批再细做。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_yihe import *  # noqa: E402,F401,F403
from marks_yihe import _clip, stairs  # noqa: E402,F401
import marks_qing_lib as Q  # noqa: E402
import marks_ymy_lib as Y_  # noqa: E402
from kit import Clay  # noqa: E402
from marks_sijing import GREEN, balcony, fringe, lodge, post, storey  # noqa: E402
from marks_sijing2 import chair_, table  # noqa: E402
from marks_qichun import FIVE, annex, hall  # noqa: E402
_KEEP = Y_.KEEP, kit.WORK, buildings_lib.WORK
from marks_qichun2 import pass_, study7  # noqa: E402

Y_.KEEP, kit.WORK, buildings_lib.WORK = _KEEP  # 上一行会把草稿目录改到绮春园去，改回来
from marks_changchun import apron, qilin  # noqa: E402
from marks_ymy_lib import part_of, thin  # noqa: E402
from roof_juan import juan  # noqa: E402

# ---------- 东宫门、仁寿门、仁寿殿 ----------
def ren_gate(S):
    """仁寿门：当中一间牌楼样式的门，两边接着砖雕影壁墙。"""
    w, h = 4.6, 4.5
    for s in (1, -1):
        S.put('q-lacquer', Part().lathe([(.27, 0), (.25, h)], 6 if S.far else 12), (s * w / 2, 0, 0))
        S.box('q-marble', .9, 1.2, .9, (s * w / 2, 0, 0), color=0xc9c4b6, skip='b')
        S.block(s * w / 2, 0, .95, .95, h)
        S.box('q-lacquer', .10, 3.2, 1.7, (s * (w / 2 - .62), .02, -.95), skip='b')  # 两扇门朝里开着
        S.block(s * (w / 2 - .62), -.95, .2, 1.7, 3.2)
        x = s * (w / 2 + 3.2)
        S.box('lime', 5.2, .7, 1.3, (x, 0, 0), color=0xb7b2a4, skip='b')
        S.box('brick', 4.8, 3.0, .9, (x, .7, 0), color=0xa9a89f, skip='tb')
        S.block(x, 0, 5.2, 1.3, 4.2)
        for f in (0, math.pi):
            with S.at(x, 0, 0, f):
                S.box('brick', 3.9, 2.2, .05, (0, 1.1, .45), color=0xb9b8ae, skip='kb')
                if not S.far:
                    for a, b, c, d in ((3.9, .1, 0, 1.05), (3.9, .1, 0, 3.25), (.1, 2.2, -1.95, 1.1), (.1, 2.2, 1.95, 1.1)):
                        S.box('brick', a, b, .12, (c, d, .47), color=0x8f8e86, skip='k')
                    for k in range(8):  # 当中一朵砖雕的团花，四角小花
                        a = k * math.pi / 4
                        S.put('brick', Part().lathe([(.20, 0), (.17, .07), (0, .10)], 7), (math.sin(a) * .42, 2.2 + math.cos(a) * .42, .49), spin('x', math.pi / 2), color=0xa3a298)
                    S.put('brick', Part().lathe([(.28, 0), (.22, .10), (0, .15)], 9), (0, 2.2, .49), spin('x', math.pi / 2), color=0xa3a298)
                    for a in (1, -1):
                        for b in (1.45, 2.95):
                            S.put('brick', Part().lathe([(.26, 0), (.2, .07), (0, .10)], 4), (a * 1.62, b, .49), spin('x', math.pi / 2), color=0xa3a298)
        with S.at(x, 3.7, 0):
            S.box('brick', 5.0, .22, 1.1, color=0x9d9c92, skip='')
            with S.at(0, .34, 0):
                juan(S, 4.8, 1.2, 'ying', .42, rafters=False, soffit=0x8d8e88)
    S.box('q-lacquer', w, .20, .24, (0, 3.25, 0))
    for f in (0, math.pi):
        with S.at(0, 0, 0, f):
            beams(S, np.array([-w / 2, w / 2]), .10, h, 0, .8, small=False, over=.08)
            dou(S, np.array([-w / 2 + .1, w / 2 - .1]), .12, h, 0, .62, .6, .5)
    plaque(S, '仁壽門', 3.45, .30, .95, flat=True)
    S.box('q-lacquer', w - .2, .62, .24, (0, h, 0), skip='tb')
    with S.at(0, h + .58, 0):
        redress(S, lambda T: Q.roof(T, w + 1.8, 3.0, 1.35, 'hip', over=.8, solid=False, lite=True, ends=not S.far, **GREY), Q.SWAP)
    S.block(0, 0, w, .5, h + 1, 3.25)


def screens_at(S, X, z, h, code, turn):
    """廊子里头的一排门窗。"""
    n = len(X) - 1
    for i, c in enumerate(code):
        if c in 'dw':
            screen(S, X[i], X[i + 1], 0, h, z, 'door' if c == 'd' else 'window', turn)


def renshou(S):
    """仁寿殿：七间，四面有廊（连廊子算九间），灰瓦卷棚歇山，单檐。前面当中一间开着，里头是宝座。"""
    w, d, h, base, por = 30.8, 19.0, 5.6, .95, 2.4
    X = np.concatenate([[-w / 2], bays(w - 2 * por, 7, 1.25), [w / 2]])
    Z = np.concatenate([[-d / 2], bays(d - 2 * por, 5, 1.1), [d / 2]])
    seat(S, w + 2.4, d + 2.4, base)
    S.box('brick', w + 2.2, .02, d + 2.2, (0, base, 0), color=0x99958a, skip='blrfk')
    stairs(S, 0, d / 2 + 1.35, 12.4, base, 2.1, n=6)
    k, pin = 1., .27
    with S.at(0, base, 0):
        ring = {(round(x, 3), round(s * d / 2, 3)) for x in X for s in (1, -1)} | {(round(s * w / 2, 3), round(z, 3)) for z in Z for s in (1, -1)}
        for x, z in ring:
            if S.far:
                S.box('q-lacquer', pin * 1.7, h, pin * 1.7, (x, 0, z), skip='tb')
            else:
                S.put('q-lacquer', pillar(), (x, 0, z), scale=(pin, h, pin)).put('q-marble', foot(), (x, 0, z), scale=(pin, 1, pin), color=MARBLE)
            S.block(x, z, pin * 2, pin * 2, h)
        for xs, off, t in ((X, d / 2, 0), (Z, w / 2, math.pi / 2), (X, d / 2, math.pi), (Z, w / 2, -math.pi / 2)):
            beams(S, xs, off, h, t, k, small=not S.far, over=.10)
            dou(S, xs[[0, -1]], off, h, t, .55, .8, .5)
            if not S.far:
                for a, b in zip(xs, xs[1:]):
                    with S.at(0, 0, 0, t):
                        fringe(S, (a + pin, off), (b - pin, off), h - 1.02)
        ix, iz, hh = X[1:-1], Z[1:-1], h - .5
        a, b = ix[3], ix[4]
        screens_at(S, ix, d / 2 - por, hh, 'wdd.ddw', 0)
        screens_at(S, ix, d / 2 - por, hh, 'wwwdwww', math.pi)
        for t in (math.pi / 2, -math.pi / 2):
            screens_at(S, iz, w / 2 - por, hh, 'wwdww', t)
        with S.at(0, 0, 0):  # 当中一间：上头横披，两扇门朝里开着
            t = .62
            S.box('q-lacquer', b - a, .13, .2, ((a + b) / 2, hh - t - .03, d / 2 - por), skip='lr')
            S.box('q-lacquer', b - a, t, .06, ((a + b) / 2, hh - t, d / 2 - por), skip='lr')
            for s in (1, -1):
                S.box('q-lacquer', .08, hh - t, (b - a) * .44, ((a + b) / 2 + s * ((b - a) / 2 - .14), 0, d / 2 - por - (b - a) * .23), skip='b')
        W, D_ = w - 2 * por, d - 2 * por
        for s in (1, -1):
            S.block(s * (W + b - a) / 4 , d / 2 - por - .1, (W - (b - a)) / 2, .5, h)
            S.block(s * W / 2, 0, .5, D_, h)
        S.block(0, -D_ / 2, W, .5, h)
        S.box('q-lacquer', w - .1, .8, d - .1, (0, h, 0), skip='tb')
        S.put('q-paint', cell(Part().quad((-w / 2 + .2, h - .1, -d / 2 + .2), (w / 2 - .2, h - .1, -d / 2 + .2), (w / 2 - .2, h - .1, d / 2 - .2), (-w / 2 + .2, h - .1, d / 2 - .2)), 'teal'))
        if not S.far:
            throne_room(S, ix[2:6], W, D_, h, (-3.4, 3.6), -4.2)
        plaque(S, '仁壽殿', h - 1.0, d / 2 + .55, 1.05, flat=True)
        with S.at(0, h + .84, 0):
            top = juan(S, w, d, 'xie', 1.7, gable='white', gcolor=0xc8bfa8, step=.38)
    say('仁寿殿高', round(base + h + .84 + (top or 0), 2))
    S.block(0, 0, w, d, base + h + 5, base + h)


# ---------- 德和园 ----------
def dressing(S):
    """大戏楼后头的扮戏楼：两层，七间，灰瓦。和戏台分两件做，摆在同一处。"""
    T = 1.2
    with S.at(0, 0, -7.6):
        S.box('brick', 22.6, T - .16, 12.2, color=0xa9a89f, skip='bt')
        S.box('lime', 22.8, .16, 12.4, (0, T - .16, 0), color=0xc9c4b6, skip='b')
        S.block(0, 0, 22.8, 12.4, T)
        with S.at(0, T, 0):
            storey(S, 7, 20.6, 10.0, 5.0, 1.1, '红绿步')
            S.box('q-lacquer', 21.2, .24, 10.6, (0, 5.0, 0), skip='b')
            S.box('q-paint', 21.22, .22, 10.62, (0, 5.01, 0), skip='tb')
            for a, b in (((10.45, 5.15), (10.45, -5.15)), ((10.45, -5.15), (-10.45, -5.15)), ((-10.45, -5.15), (-10.45, 5.15))):
                balcony(S, a, b, 5.24)
            with S.at(0, 5.24, 0):
                storey(S, 7, 20.0, 9.4, 3.9, 1.0, '红绿步', up=True)
                with S.at(0, 4.0, 0):
                    juan(S, 20.0, 9.4, 'xie', 1.25, gable='white', gcolor=0xc8bfa8, step=.42, rafters=False)
        S.block(0, 0, 21, 10.4, 11, 5.6)
        with S.at(0, 0, 0, math.pi):
            stairs(S, 0, 6.2, 3.6, T, 2.2, n=7)


def theatre(S):
    """德和园大戏楼：三层戏台，一层比一层收进去，后头接着两层的扮戏楼，连顶约 21 米。正面朝 +z，对着颐乐殿。台板上的天井、地井画成几块活板。"""
    w, T, h1, h2, h3, z0 = 14.6, 1.2, 5.6, 4.8, 4.37, 6.2
    f = w / 2
    RED = 0x8c2f20
    # 戏台
    with S.at(0, 0, z0):
        S.box('brick', w + 2.0, T - .16, w + 2.0, color=0xa9a89f, skip='bt')
        S.box('lime', w + 2.2, .16, w + 2.2, (0, T - .16, 0), color=0xc9c4b6, skip='b')
        S.block(0, 0, w + 2.2, w + 2.2, T)
        for s in (1, -1):
            with S.at(0, 0, 0, s * math.pi / 2):
                stairs(S, s * -5.0, f + 1.1, 2.0, T, 2.0, n=7)
        with S.at(0, T, 0):
            S.box('timber', w + 1.4, .03, w + 1.4, color=0x7a5a40, skip='b')
            X = bays(w, 3, 1.5)
            for i in range(4):
                if i == 2:
                    continue
                with S.at(0, 0, 0, i * math.pi / 2):
                    for x in X:
                        if i in (1, 3) and abs(x) > f - .1 and (x > 0) == (i == 3):
                            continue
                        S.put('timber', pillar(), (x, 0, f), scale=(.26, h1, .26), color=0x2f5e4c) if not S.far else S.box('timber', .42, h1, .42, (x, 0, f), color=0x2f5e4c, skip='tb')
                        S.block(x, f, .5, .5, h1)
                    beams(S, X, f, h1, 0, .95, small=True, over=.12)
                    dou(S, X[[0, -1]], f, h1, 0, .5, .8, .45)
                    if not S.far:
                        for a, b in zip(X, X[1:]):
                            fringe(S, (a + .26, f), (b - .26, f), h1 - 1.1)
                        if i == 0:  # 柱子上的对联板，只做板子，字没有写
                            for x in X:
                                S.box('timber', .34, 2.5, .05, (x, 1.35, f + .27), color=0x3a2a20, skip='k')
                                for y in (1.32, 3.80):
                                    S.box('q-gilt', .40, .06, .07, (x, y, f + .27), skip='k')
                    e, gap = f + .95, (-6.1, -3.9) if i == 1 else (3.9, 6.1)
                    for a, b in ([(-e, e)] if i == 0 else [(-e, gap[0]), (gap[1], e)]):
                        n = max(1, round((b - a) / 2.2))
                        for q in range(n + 1):
                            S.box('q-lacquer', .11, .62, .11, (a + (b - a) * q / n, 0, e), skip='b')
                        S.box('q-lacquer', b - a, .08, .13, ((a + b) / 2, .54, e), skip='lr')
                        S.box('q-lacquer', b - a, .22, .05, ((a + b) / 2, .14, e), skip='lr')
                        S.block((a + b) / 2, e, b - a, .16, .62)
            z = -f + .4
            S.box('q-lacquer', w, h1, .16, (0, 0, z), skip='tb')
            S.block(0, z - .4, w, .9, h1)
            S.box('tint', 5.2, 3.0, .05, (0, .6, z + .09), color=0xb9a56e, skip='k')
            S.box('q-gilt', 5.5, .12, .1, (0, 3.62, z + .08), skip='k')
            for s in (1, -1):
                S.box('tint', 1.7, 2.8, .06, (s * 5.0, 0, z + .09), color=(0x2f5a7a, 0x8c2b22)[s > 0], skip='k')
                S.box('q-gilt', 2.0, .3, .1, (s * 5.0, 2.85, z + .08), skip='k')
            if not S.far:
                for x, q in ((0, 1.6), (-3.6, 3.4), (3.6, 3.4), (-3.6, -.8), (3.6, -.8)):  # 地井：台板上五块盖着的活板
                    S.box('timber', 1.5, .02, 1.5, (x, .03, q), color=0x5f452f, skip='b')
                    S.box('timber', 1.3, .02, 1.3, (x, .045, q), color=0x856647, skip='b')
                table(S, 0, -3.0, 1.5, .8, .86, color=0x9c2f22)
                for s in (1, -1):
                    chair_(S, s * 1.5, -3.0, 0)
                S.put('q-paint', cell(Part().quad((-f, h1 - .12, -f), (f, h1 - .12, -f), (f, h1 - .12, f), (-f, h1 - .12, f)), 'teal'))
                for x, q in ((0, 0), (-4.2, 0), (4.2, 0)):  # 天井：顶上的方口
                    S.box('timber', 1.9, .06, 1.9, (x, h1 - .22, q), color=0x2a2722, skip='t')
                    for s in (1, -1):
                        S.box('q-gilt', 2.1, .10, .10, (x, h1 - .26, q + s * 1.0)).box('q-gilt', .10, .10, 2.1, (x + s * 1.0, h1 - .26, q))
            S.box('q-lacquer', w - .1, .5, w - .1, (0, h1, 0), skip='tb')
            S.block(0, 0, w, w, h1 + 13, h1 + .1)
            with S.at(0, h1 + .48, 0):
                apron(S, w, w, 1.0, 1.35, 1.25)
            y, v = h1 + 1.55, w - 2.2
            for lv, (hh, words) in enumerate(((h2, '承平豫泰'), (h3, '慶演昌辰'))):
                S.box('q-lacquer', v + .9, .3, v + .9, (0, y, 0), skip='')
                S.box('q-paint', v + .92, .24, v + .92, (0, y + .03, 0), skip='tb')
                e = v / 2 + .42
                for i in range(4):
                    with S.at(0, 0, 0, i * math.pi / 2):
                        balcony(S, (-e, e), (e, e), y + .3)
                with S.at(0, y + .3, 0):
                    q = hh - (1.5 if lv == 0 else .4)
                    storey(S, 3, v, v, q, 1.1, '红绿步', up=True)
                    plaque(S, words, q - .80, v / 2 + .30, .85, flat=True)
                    S.box('q-paint', v, .26, v, (0, q, 0), skip='tb')
                    if lv == 0:
                        with S.at(0, q + .24, 0):
                            apron(S, v, v, .9, 1.2, 1.15)
                        y, v = y + .3 + q + 1.15, v - 1.9
                    else:
                        y += .3 + q
                        with S.at(0, q + .26, 0):
                            peak = juan(S, v, v, 'xie', 1.35, gable='white', gcolor=0xc8bfa8, step=.4, rafters=False)
            say('大戏楼高', round(T + y + .26 + peak, 2))
        plaque(S, '驩臚榮曜', T + h1 - .98, f + .34, .9, flat=True)


def watch_corridor(S):
    """看戏廊：十间，前面敞着廊子，里头一间一间红窗白帘。王公大臣坐在这里看戏。"""
    n, w, d, h, por, base = 10, 31.0, 4.2, 3.3, 1.5, .5
    plinth(S, w + .9, d + 1.3, base, steps_=False)
    X, RED = np.linspace(-w / 2, w / 2, n + 1), 0x9c3a28
    for x in X[1:-1:4]:
        stairs(S, x + 1.55, d / 2 + .65, 2.4, base, .95, n=3)
    with S.at(0, base, 0):
        S.box('brick', w, h, .36, (0, 0, -d / 2), color=0xa9a89f, skip='tb')
        for s in (1, -1):
            S.box('brick', .36, h, d - por, (s * w / 2, 0, -por / 2), color=0xa9a89f, skip='tb')
        S.block(0, -por / 2, w, d - por, h)
        z = d / 2 - por
        for i, x in enumerate(X):
            post(S, x, d / 2, h, .13)
            S.block(x, d / 2, .28, .28, h)
        for a, b in zip(X, X[1:]):
            m, L = (a + b) / 2, b - a
            S.box('brick', L, .8, .26, (m, 0, z), color=0xa9a89f, skip='tblr')
            S.box('q-lacquer', L, h - .8, .10, (m, .8, z - .03), skip='tblr')
            for s in (1, -1):
                S.box('white', L * .40, h - 1.75, .04, (m + s * L * .225, 1.0, z + .03), color=0xd9d6ca, skip='kb')
                if not S.far:
                    S.box('q-lacquer', L * .40, .06, .06, (m + s * L * .225, 1.75, z + .05), skip='kb')
            if not S.far:
                S.box('white', L * .82, .42, .04, (m, h - .62, z + .03), color=0xd9d6ca, skip='kb')
                fringe(S, (a + .13, d / 2), (b - .13, d / 2), h - .30, color=RED)
        strip(S, -w / 2, w / 2, d / 2, h, 0)
        with S.at(0, h + .24, 0):
            juan(S, w, d, 'xuan', .85, step=.42)


# ---------- 画中游 ----------
def picture_tower(S):
    """画中游正中的楼：八角两层，下层敞着，灰瓦重檐。"""
    r, h1, h2, base = 4.7, 3.7, 3.2, .7
    S.put('brick', octa(r + 1.1, 0, r + 1.1, base - .14), color=0xa9a89f).put('lime', octa(r + 1.2, base - .14, r + 1.2, base), color=0xc9c4b6).put('lime', octa(r + 1.2, base, 0, base), color=0xb9b4a6)
    for i in range(4):
        S.block(0, 0, 2 * (r + 1.1) * S8, 2 * (r + 1.1) * C8, base, 0, i * math.pi / 4)
    for i in (0, 4):
        with S.at(0, 0, 0, i * math.pi / 4):
            stairs(S, 0, (r + 1.15) * C8, 2.4, base, 1.4, n=4)
    with S.at(0, base, 0):
        for y, R, h in ((0, r, h1), (h1 + 1.6, r - .9, h2)):
            for i in range(8):
                with S.at(0, y, 0, i * math.pi / 4):
                    e, z = R * S8, R * C8
                    post(S, e, z, h, .16)
                    beams(S, np.array([-e, e]), z, h, 0, .56, small=False, over=.07)
                    fringe(S, (-e + .16, z), (e - .16, z), h - .36)
                    if y:
                        balcony(S, (-e, z + .25), (e, z + .25), 0)
                        continue
                    S.block(e, z, .34, .34, h)
                    if i % 4:
                        low_rail(S, (-e + .16, z), (e - .16, z))
        S.put('q-lacquer', octa(r - 1.0, h1 - .1, r - 1.0, h1 + 1.62)).put('q-lacquer', octa(r - .5, h1 + 1.45, r - .5, h1 + 1.62)).put('timber', octa(r - .5, h1 + 1.62, 0, h1 + 1.62), color=0x7a5a40)
        with S.at(0, h1 + .06, 0):
            skirt(S, 8, r, r - .95, 1.0, 1.2)
        with S.at(0, h1 + 1.6 + h2 + .06, 0):
            tent(S, 8, r - .9, 2.5, 1.0)
        S.put('q-paint', cell(octa(0, 0, r - .2, 0), 'teal'), (0, h1 - .2, 0))
        if not S.far:
            table(S, 0, 0, 1.1, 1.1, .8, color=0x6d4a30)
            S.block(0, 0, 1.2, 1.2, .8)
            for t in range(4):
                a = t * math.pi / 2 + math.pi / 4
                S.put('lime', Part().lathe([(.18, 0), (.24, .1), (.25, .3), (.18, .44), (0, .45)], 10), (math.sin(a) * 1.35, 0, math.cos(a) * 1.35), color=0xb9b4a6)


# ---------- 铜器 ----------
def stand(S, w, d, h=1.0):
    sumeru(S, w, d, h, 'q-marble')
    S.block(0, 0, w + .3, d + .3, h + 1.8)


def dragon_clay():
    """站着的龙：身子长长地弓着，脖子往上弯，披鬃、长角、长须，腿短而粗、带火焰纹，尾巴卷上来。只做大形。脸朝 -y。"""
    c = Clay((-.62, -1.25, 0), (.62, 1.25, 2.0), .021)
    c.join(c.path([(.10, .78, .50), (.06, .50, .72), (-.05, .16, .66), (0, -.22, .70), (.05, -.50, 1.0), (0, -.46, 1.30), (0, -.56, 1.50)], [.13, .19, .20, .21, .19, .165, .15], fine=8))
    c.join(c.path([(.10, .78, .50), (.06, 1.02, .62), (-.04, 1.04, .98), (.02, .84, 1.22), (.10, .92, 1.44)], [.13, .11, .085, .06, .02], fine=7), .04)
    for q in (-.10, 0, .10):
        c.join(c.path([(.05, .88, 1.24), (.08 + q, 1.02, 1.42 + abs(q) * .5), (.10 + q * 1.8, 1.0, 1.62)], [.045, .035, .010], fine=4), .015)
    c.join(c.egg((0, -.66, 1.56), (.19, .22, .16)), .05)
    c.join(c.path([(0, -.78, 1.56), (0, -.98, 1.53), (0, -1.10, 1.56)], [.135, .115, .095], (1.15, 1, .8), fine=4), .03)
    c.join(c.path([(0, -.74, 1.42), (0, -.98, 1.37)], [.075, .055], (1.3, 1, .7)), .015)
    for s in (1, -1):
        c.join(c.ball((s * .065, -1.13, 1.60), .045), .012)
        c.join(c.ball((s * .125, -.80, 1.66), .052), .008)
        c.join(c.path([(s * .06, -.86, 1.70), (s * .14, -.80, 1.74), (s * .22, -.66, 1.73)], [.03, .034, .012], fine=4), .008)
        c.join(c.path([(s * .09, -.60, 1.68), (s * .15, -.42, 1.84), (s * .13, -.22, 1.92)], [.042, .032, .012], fine=4), .012)
        c.join(c.path([(s * .14, -.44, 1.82), (s * .23, -.38, 1.93)], [.024, .010]), .008)
        c.join(c.path([(s * .10, -1.10, 1.50), (s * .26, -1.12, 1.44), (s * .34, -1.0, 1.30), (s * .30, -.92, 1.20)], [.022, .018, .014, .008], fine=5), .006)
        for i in range(5):  # 鬃：从腮后往下披
            z = 1.62 - i * .13
            c.join(c.path([(s * .13, -.52 + i * .012, z), (s * .25, -.36, z - .02), (s * (.31 - i * .015), -.18 + i * .02, z + .07)], [.060, .046, .010], fine=4), .015)
        for y, k in ((-.34, 1.), (.52, 1.08)):
            c.join(c.path([(s * .13, y, .66), (s * .29, y - .05, .46), (s * .27, y + .08, .24), (s * .29, y - .03, .08)], [.155 * k, .125, .085, .085], fine=4), .05)
            for i in range(2):  # 腿后的火焰纹
                c.join(c.path([(s * .30, y + .05, .44 - i * .14), (s * .36, y + .22, .50 - i * .12), (s * .34, y + .34, .62 - i * .12)], [.05, .038, .008], fine=4), .012)
            for q in (-.09, 0, .09):
                c.join(c.path([(s * .29 + q * .8, y - .06, .10), (s * .29 + q * 1.2, y - .20, .09), (s * .29 + q * 1.3, y - .27, .02)], [.042, .036, .012], fine=3), .008)
    spine = [(.08, .66, .76), (.05, .50, .92), (.02, .34, .91), (-.03, .18, .87), (-.03, .02, .86), (-.01, -.12, .92), (.02, -.24, 1.02), (.03, -.31, 1.15), (.01, -.29, 1.30), (0, -.33, 1.45), (0, -.42, 1.60)]
    for p in spine:
        c.join(c.egg((p[0], p[1], p[2] + .03), (.024, .070, .085)), .012)
    return c.mesh('dragon', 1)


def phoenix_clay():
    """站着的凤：昂头、收着翅膀、长尾往后垂。只做大形。脸朝 -y。"""
    c = Clay((-.42, -.95, 0), (.42, 1.25, 2.1), .022)
    for s in (1, -1):
        c.join(c.path([(s * .09, .02, .04), (s * .08, -.02, .42), (s * .09, .06, .74)], [.034, .030, .06], fine=3), .02)
        for q in (-.07, 0, .07):
            c.join(c.path([(s * .09, .02, .05), (s * .09 + q, -.18, .03)], [.030, .016]), .01)
        c.join(c.path([(s * .19, -.18, 1.12), (s * .25, .20, 1.10), (s * .17, .62, .98)], [.10, .13, .04], (.5, 1, 1.4), fine=5), .03)
        for i in range(4):
            c.join(c.path([(s * .22, .1 + i * .1, 1.14 - i * .035), (s * .23, .40 + i * .1, 1.06 - i * .05)], [.035, .012]), .01)
    c.join(c.egg((0, .10, .98), (.21, .40, .24)), .05)
    c.join(c.path([(0, -.18, 1.06), (0, -.36, 1.32), (0, -.30, 1.58), (0, -.38, 1.76)], [.19, .13, .092, .080], fine=5), .05)
    c.join(c.egg((0, -.42, 1.80), (.085, .115, .085)), .02)
    c.join(c.path([(0, -.49, 1.80), (0, -.66, 1.74)], [.035, .010]), .012)
    for i in range(4):  # 冠
        c.join(c.path([(0, -.44 + i * .05, 1.86), (0, -.42 + i * .085, 1.97 - i * .012), (0, -.36 + i * .10, 2.03 - i * .035)], [.024, .024, .016]), .012)
    for i in range(3):  # 脖子后头的翎
        c.join(c.path([(0, -.30 + i * .01, 1.62 - i * .14), (0, -.16 + i * .02, 1.60 - i * .15), (0, -.08 + i * .02, 1.66 - i * .15)], [.045, .036, .012]), .015)
    for i, k in enumerate((-.24, -.12, .0, .12, .24)):  # 尾：五根宽翎，往后垂，梢上翻起来
        z = .06 * (2 - abs(i - 2))
        c.join(c.path([(k * .5, .40, 1.02), (k * 1.0, .70, 1.06 + z), (k * 1.35, .98, .86 + z), (k * 1.5, 1.14, .62 + z), (k * 1.6, 1.21, .70 + z)], [.085, .085, .085, .080, .030], (1, .6, .6), fine=6), .02)
    return c.mesh('beast', 1)


def deer_clay():
    """站着的梅花鹿，有角。脸朝 -y。"""
    c = Clay((-.4, -.95, 0), (.4, .75, 1.9), .021)
    c.join(c.path([(0, .42, .86), (0, .05, .84), (0, -.32, .90)], [.19, .19, .185], fine=4))
    c.join(c.path([(0, -.36, .98), (0, -.52, 1.20), (0, -.56, 1.38)], [.14, .10, .085], fine=4), .05)
    c.join(c.path([(0, -.56, 1.42), (0, -.76, 1.36)], [.085, .050]), .03)
    for s in (1, -1):
        for y in (-.30, .42):
            c.join(c.path([(s * .10, y, .80), (s * .12, y + (.05 if y > 0 else 0), .44), (s * .11, y, .05)], [.10 if y > 0 else .08, .045, .036], fine=4), .04)
        c.join(c.path([(s * .07, -.52, 1.46), (s * .18, -.44, 1.50)], [.035, .012]), .012)
        c.join(c.path([(s * .05, -.54, 1.48), (s * .14, -.46, 1.66), (s * .22, -.40, 1.82)], [.026, .022, .012], fine=4), .012)
        c.join(c.path([(s * .11, -.49, 1.60), (s * .10, -.62, 1.72)], [.018, .010]), .01)
    c.join(c.path([(0, .60, .92), (0, .70, .82)], [.05, .03]), .02)
    return c.mesh('beast', 1)


def crane_clay():
    c = Clay((-.35, -.70, 0), (.35, .66, 2.0), .022)
    for s in (1, -1):
        c.join(c.path([(s * .07, .02, .04), (s * .06, -.02, .45), (s * .07, .06, .8)], [.028, .024, .045], fine=3), .02)
        c.join(c.path([(s * .07, -.16, .03), (s * .07, .02, .05)], [.03, .03]), .02)
    c.join(c.egg((0, .08, .98), (.19, .36, .20)), .06)
    c.join(c.path([(0, -.18, 1.05), (0, -.34, 1.28), (0, -.26, 1.55), (0, -.33, 1.76)], [.11, .065, .05, .05], fine=4), .05)
    c.join(c.ball((0, -.36, 1.80), .072), .03)
    c.join(c.path([(0, -.40, 1.81), (0, -.60, 1.86)], [.03, .010]), .02)
    c.join(c.path([(0, .34, 1.0), (0, .56, .80)], [.12, .05]), .05)
    return c.mesh('beast', 1)


BEASTS = {'龙': (dragon_clay, 2600, 1.15, 2.3, 1.05), '凤': (phoenix_clay, 2200, 1.0, 2.2, 1.05), '鹿': (deer_clay, 1700, .95, 1.7, .55), '鹤': (crane_clay, 1500, .95, 1.1, .55)}


def beast(S, kind):
    fn, many, w, d, base = BEASTS[kind]
    stand(S, w, d, base)
    S.put('q-bronze', Y_.clay_part('颐' + kind, 200 if S.far else many, fn), (0, base, 0))


def bottle(S):
    """大铜瓶。"""
    stand(S, .9, .9, .55)
    S.put('q-bronze', Part().lathe([(.24, 0), (.27, .06), (.20, .14), (.34, .42), (.38, .70), (.30, .95), (.15, 1.12), (.13, 1.42), (.24, 1.56), (.21, 1.57), (.10, 1.40), (0, 1.40)], 9 if S.far else 22), (0, .55, 0))


# ---------- 远处的影子 ----------
def bridge17(S):
    """十七孔桥的影子：长约 146 米（公开地图上量的），桥面拱起，十七个孔当中大、两头小。第二批再细做。"""
    L, H, wide, N = 146., 6.6, 6.6, 17
    top = lambda x: .9 + (H - .9) * (1 - (2 * x / L) ** 2) ** 1.0
    X = [-L / 2]
    size = [4.6 + 3.2 * (1 - abs(i - 8) / 8) for i in range(N)]
    pier = 2.0
    k = (L * .93) / (sum(size) + pier * (N + 1))
    x = -L * .465
    n = 4 if S.far else 8
    stone, road = Part(), Part()
    holes = []
    for s in size:
        x += pier * k
        holes.append((x, x + s * k))
        x += s * k
    xs = sorted({-L / 2, L / 2, *[h[0] for h in holes], *[h[1] for h in holes], *[a + (b - a) * (1 - math.cos(math.pi * j / n)) / 2 for a, b in holes for j in range(1, n)]})

    def low(x):
        for a, b in holes:
            if a - 1e-6 <= x <= b + 1e-6:
                m, r = (a + b) / 2, (b - a) / 2
                return min(top(m) - .8, r * 1.25) * math.sqrt(max(0, 1 - ((x - m) / r) ** 2))
        return -1.
    for a, b in zip(xs, xs[1:]):
        solid = not any(p - 1e-6 <= a and b <= q + 1e-6 for p, q in holes)
        ya, yb = (-1., -1.) if solid else (low(a), low(b))
        for s in (1, -1):
            q = [(a, ya, s * wide / 2), (b, yb, s * wide / 2), (b, top(b) + .75, s * wide / 2), (a, top(a) + .75, s * wide / 2)]
            stone.face(q if s > 0 else q[::-1], [(0, 0)] * 4)
        road.quad((a, top(a), wide / 2), (b, top(b), wide / 2), (b, top(b), -wide / 2), (a, top(a), -wide / 2))
        if not solid:
            stone.quad((a, ya, -wide / 2), (b, yb, -wide / 2), (b, yb, wide / 2), (a, ya, wide / 2))
        else:
            for x_, s in ((a, -1), (b, 1)):
                q = [(x_, -1, -wide / 2), (x_, -1, wide / 2), (x_, .2, wide / 2), (x_, .2, -wide / 2)]
                stone.face(q[::s], [(0, 0)] * 4)
    S.put('lime', stone, color=0xcdc8ba).put('lime', road, color=0xb7b2a4)
    m = 12 if S.far else 62
    for i in range(m + 1):
        x = -L / 2 + L * i / m
        for s in (1, -1):
            S.box('lime', .3, 1.25, .3, (x, top(x), s * wide / 2), color=0xd6d1c4, skip='b')


def island(S):
    """南湖岛涵虚堂的影子：石台上一座大殿，灰瓦。第二批再细做。"""
    S.box('lime', 34, 7.6, 24, color=0xb7b2a4, skip='b')
    S.box('lime', 34.6, .3, 24.6, (0, 7.6, 0), color=0xc9c4b6)
    with S.at(0, 7.9, 0):
        S.box('q-lacquer', 21, 5.4, 11, skip='tb')
        for x in np.linspace(-10.8, 10.8, 8):
            for s in (1, -1):
                S.box('q-lacquer', .4, 5.4, .4, (x, 0, s * 6.4), skip='tb')
        S.box('q-paint', 22.2, .8, 13.2, (0, 5.0, 0), skip='tb')
        with S.at(0, 5.8, 0):
            juan(S, 22, 13, 'xie', 1.6, gable='white', gcolor=0xc8bfa8, step=1.2, rafters=False)


def marble_boat(S):
    """清晏舫（石舫）的影子：石头船身，上头两层洋式的木楼，1893 年改建。第二批再细做。"""
    n = 9
    p = Part()
    half = lambda t: 3.6 * min(1, 4.5 * (1 - abs(t))) ** .6
    for i in range(n):
        a, b = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
        for s in (1, -1):
            q = [(s * half(a) * .86, -1, a * 18), (s * half(a), 1.7, a * 18), (s * half(b), 1.7, b * 18), (s * half(b) * .86, -1, b * 18)]
            p.face(q if s > 0 else q[::-1], [(0, 0)] * 4)
        p.face([(half(a), 1.7, a * 18), (-half(a), 1.7, a * 18), (-half(b), 1.7, b * 18), (half(b), 1.7, b * 18)], [(0, 0)] * 4)
    S.put('lime', p, color=0xc9c4b6)
    for y, L, w in ((1.7, 25, 5.4), (4.9, 21, 4.8)):
        S.box('white', w - 1.4, 3.0, L - 1.6, (0, y, 0), color=0xb9b6a8, skip='tb')
        S.box('white', w + .5, .24, L + .5, (0, y + 3.0, 0), color=0xd2cec0)
        for z in np.linspace(-L / 2, L / 2, 9):
            for s in (1, -1):
                S.box('white', .24, 3.0, .24, (s * w / 2, y, z), color=0xd9d6ca, skip='tb')
    S.box('white', 3.4, .9, 12, (0, 8.1, 0), color=0xb9b6a8, skip='b')


def wenchang(S):
    """文昌阁的影子：城关上一座三层的楼，灰瓦。第二批再细做。"""
    for s in (1, -1):
        S.box('brick', 6.4, 7.0, 13, (s * 5.2, 0, 0), color=0x9d9c92, skip='b')
    S.box('brick', 4.2, 2.6, 13, (0, 4.4, 0), color=0x9d9c92, skip='')
    S.box('brick', 17.2, .9, 13.4, (0, 7.0, 0), color=0x8f8e86, skip='b')
    with S.at(0, 7.9, 0):
        for y, w in ((0, 9.4), (4.0, 7.4)):
            S.box('q-lacquer', w - 1.6, 3.4, w - 1.6, (0, y, 0), skip='tb')
            for i in range(4):
                with S.at(0, y, 0, i * math.pi / 2):
                    for x in np.linspace(-w / 2, w / 2, 4)[:-1]:
                        S.box('q-lacquer', .3, 3.2, .3, (x, 0, w / 2), skip='tb')
            S.box('q-paint', w, .5, w, (0, y + 2.9, 0), skip='tb')
            with S.at(0, y + 3.4, 0):
                (apron(S, w, w, 1.0, 1.1, 1.1) if y == 0 else juan(S, w, w, 'xie', 1.2, gable='white', gcolor=0xc8bfa8, step=1.0, rafters=False))


def ridge_gate(S):
    """千峰彩翠城关：借绮春园的小城台，换一块匾。"""
    pass_(S)
    plaque(S, '千峰彩翠', 3.52, 3.02, .55, flat=True)


if __name__ == '__main__':
    M = Y_.Marks('yihe-b', '颐和园宫殿区', 'ming')
    big = lambda w, h=7: ((w * .55, h * 1.05, w * 1.25), (0, h * .42, 0))
    M.add('东宫门', gate, [big(26, 10), ((1.4, 2.2, 14), (0, 2.6, 0), 28)], n=5, w=21.4, d=8.4, h=4.9, base=.45, words='頤和園', k=.95, dh=.5, rise=3.4, over=1.6, skin=GREY, roll_=True)
    M.add('仁寿门', ren_gate, [big(18, 8)])
    M.add('仁寿殿', renshou, [big(36, 13), ((3, 3, 19), (-1.4, 2.8, -4), 26)])
    M.add('大戏楼颐', theatre, [((16, 13, 42), (0, 9, 0), 36), ((-30, 14, -20), (0, 8, -2), 36), ((1.5, 3.2, 21), (0, 4.2, 4), 28)])
    M.add('敞抱厦五', annex, [((9, 5, 16), (0, 2, 0), 32)], open_=True, size=(5, 18.0, 4.0, 3.55))
    M.add('扮戏楼颐', dressing, [((-30, 14, -26), (0, 6, -7), 32)])
    M.add('看戏廊', watch_corridor, [big(30, 6), ((3, 2, 8), (-2, 1.8, 0), 30)])
    M.add('涵虚牌楼', pailou7, [big(16, 9)], widths=[3.7, 5.3, 3.7], words='涵虛', back='罨秀', high=5.8, skin=GREY)
    M.add('画中游楼', picture_tower, [big(13, 11)])
    M.add('铜龙', beast, [((2.6, 2.4, 4.2), (0, 1.6, 0)), ((-4.4, 2.0, .6), (0, 1.6, 0))], kind='龙')
    M.add('铜凤', beast, [((2.6, 2.4, 4.2), (0, 1.6, 0)), ((-4.4, 2.0, .6), (0, 1.6, 0))], kind='凤')
    M.add('铜麒麟颐', qilin, [((2.2, 2.2, 4.4), (0, 1.8, 0))])
    M.add('铜鹤颐', beast, [((2.2, 2.0, 3.6), (0, 1.2, 0))], kind='鹤')
    M.add('铜鹿', beast, [((2.6, 2.0, 3.0), (0, 1.0, 0))], kind='鹿')
    M.add('铜瓶', bottle, [((2.0, 2.0, 3.2), (0, 1.0, 0))])
    M.add('千峰关', ridge_gate, [big(10, 10)])  # 下面三件和绮春园第二批一模一样，单放一份，省得为几件房子多下载一整个文件
    M.add('堂五卷颐', hall, [big(20, 9)], rolls=2, top='xuan', **{**FIVE, 'd': 13.6})
    M.add('抱厦五颐', annex, [big(19, 7)], size=(5, 18.0, 4.0, 3.55))
    M.add('陈设斋颐', study7, [((3, 5, 10), (0, 1.2, 0))])
    M.add('十七孔桥影', bridge17, [((60, 30, 150), (0, 0, 0), 40)])
    M.add('涵虚堂影', island, [big(40, 18)])
    M.add('清晏舫影', marble_boat, [((26, 10, 26), (0, 3, 0))])
    M.add('文昌阁影', wenchang, [big(22, 18)])
    if 'join' in args():
        M.only = None
    M.save({})
