"""汉魏洛阳的地标：灵台（完整的、塌了的、塌了又在上头造砖塔的），太学石经，宫门外的铜驼，阊阖门双阙，永桥。
灵台：《水经注·谷水》高六丈方二十步，1974—1975 年发掘有两层平台、四面披屋；石经：《水经注·谷水》《洛阳伽蓝记》卷三；铜驼：《水经注·谷水》引陆机说高九尺；
阊阖门：2001—2002 年发掘，双阙一母二子、曲尺形；永桥：《洛阳伽蓝记》卷三。
blender -b --factory-startup -t 3 -P marks_wei_luoyang.py -- [shot=1] [only=灵台,…]"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_early_lib import *  # noqa: E402,F401,F403
from marks_early_lib import L, _plain, _rope  # noqa: E402,F401
from marks_early_bridge import floating_bridge  # noqa: E402

M = Marks('wei-luoyang', '汉魏洛阳的地标', 'jin')


def lingtai(S):
    """两层夯土台：北面正中一道坡上第一层；第二层的墙按方位刷四种颜色，台顶放浑仪。"""
    H1, H2 = 4.0, 8.4
    with S.at(0, 0, 3.2):
        terrace(S, 26, 19.5, H1, 0, 'earth', 1, rails='senw', gaps=(('n', 0, 4.4),))
        ramp(S, 0, -9.6, 4., H1, 7.6, turn=math.pi, paint='earth', rails=False)
        for side, (x, z, t, w, n) in enumerate(((0, 9.75, 0, 24, 8), (13, 0, Q, 17, 6), (-13, 0, -Q, 17, 6))):  # 下层回廊
            shed(S, x * .985, z * .985, t, w, 2.1, 2.7, n)
    with S.at(0, H1, 4.4):
        w, d = 16., 10.4
        S.box('earth', w, H2 - H1 - .25, d, top=.98)
        S.box('brick', w + .1, .25, d + .1, (0, H2 - H1 - .25, 0), skip='')
        S.block(0, 0, w, d, H2 - H1, 0)
        for (x, z, t, wide, c) in ((w / 2, 0, Q, d, CYAN), (-w / 2, 0, -Q, d, WHITE), (0, d / 2, 0, w, RED)):
            shed(S, x, z, t, wide - .8, 2., 2.5, 5, c)
        S.box('white', w - .8, 2.5, .08, (0, 0, -d / 2 - .02), math.pi, BLACK, skip='bk')
        stairs(S, w / 2 - 9.4, -d / 2 - 1.1, 1.7, H2 - H1, 7.2, turn=-Q)  # 贴着北墙往西下
        S.box('stone', 2.2, H2 - H1, 2.1, (w / 2 - 8.35, 0, -d / 2 - 1.1))
        S.block(w / 2 - 8.35, -d / 2 - 1.1, 2.2, 2.1, H2 - H1)
        edge(S, w, d, H2 - H1, 'senw', (('n', w / 2 - 8.35 + 0., 2.0),))
        with S.at(0, H2 - H1, 0):
            sphere(S, 0, 0, .4, 1.5)
            S.box('stone', 3.4, .35, .6, (-5.2, 0, 1.6))  # 圭表
            S.box('pot', .14, 2.4, .3, (-6.7, .35, 1.6), color=BRONZE)
            S.block(-5.2, 1.6, 3.4, .6, 1.6)
            S.put('pot', Part().lathe([(.55, 0), (.62, .5), (.5, .9), (.62, 1.1), (.5, 1.1), (.4, .5)], 8 if S.far else 16), (5.4, .3, 1.2), color=VERD)  # 漏壶示意
            S.box('stone', 1.6, .3, 1.6, (5.4, 0, 1.2))
            S.block(5.4, 1.2, 1.6, 1.6, 1.4)


def ruin(S, pagoda=False):
    """塌了的灵台：只剩一个土台子，北边还有坡能上。"""
    h = 6.2
    with S.at(0, 0, 2.6):
        mound(S, 19, 17, h, 5, .34, .75, bumps=.5, way=(-8.3, -16.8, 1.9))
        S.block(0, -12.55, 3.6, 8.5, h, 0, math.pi, True)
        if not S.far:  # 散落的砖和柱础
            for i in range(26):
                a = i * 2.399
                r = 8.5 + (i % 5) * .8
                x, z = math.sin(a) * (r + 3.4), math.cos(a) * (r + 2.4)
                if abs(x) < 3 and z < 0:
                    continue
                S.box('brick' if i % 3 else 'stone', .5 + .1 * (i % 4), .16 + .05 * (i % 3), .34 + .06 * (i % 3), (x, 0, z), a, skip='b')
        if pagoda:
            with S.at(0, h, .8):
                brick_pagoda(S)


def brick_pagoda(S):
    """北魏汝南王在旧台上造的砖塔：层数、样子没有记下来，做成三层方塔（示意）。"""
    S.box('brick', 6.2, .7, 6.2, skip='b')
    S.block(0, 0, 6.2, 6.2, .7)
    stairs(S, 0, 3.1, 2.2, .7, 1.2)
    y, w = .7, 4.6
    for i, h in enumerate((3.0, 2.2, 1.9)):
        S.box('brick', w, h, w, (0, y, 0), skip='tb')
        S.block(0, 0, w, w, y + h + .8, y)
        for q in range(4):
            m = lambda x, yy, z: Y(q * Q) @ A(x, yy, z)
            dw, dh = w * .22, h * .56
            arc = [(math.cos(a) * dw, dh + math.sin(a) * dw) for a in np.linspace(0, math.pi, 4 if S.far else 9)]
            S.put('dark', Part().slab([(-dw, 0), (dw, 0), *arc], .06, back=False), m(0, y + .12, w / 2 + .02), q * Q)
            if not S.far:
                arc2 = [(math.cos(a) * dw * 1.28, dh + math.sin(a) * dw * 1.28) for a in np.linspace(0, math.pi, 9)]
                b = Part()
                for (a0, b0), (a1, b1) in zip(zip(arc, arc2), zip(arc[1:], arc2[1:])):
                    b.quad((*a0, .06), (*b0, .06), (*b1, .06), (*a1, .06))
                S.put('stone', b, m(0, y + .12, w / 2 + .03), q * Q)
                for s in (1, -1):
                    S.box('brick', .34, h, .14, m(s * (w / 2 - .17), y, w / 2 + .05), q * Q, skip='tbk')
        y += h
        for k in range(3 if S.far else 7):  # 叠涩檐：一层层挑出来再收回去
            n = 1 if S.far else 3
            e = (k if k <= n else (2 * n + 1 - k)) * (.17 if not S.far else .4)
            S.box('brick', w + e * 2, .12 if not S.far else .28, w + e * 2, (0, y, 0), skip='')
            y += .12 if not S.far else .28
        w -= .75
    S.put('brick', Part().box(w, .9, w, top=.35), (0, y, 0))
    prof = [(.3, 0), (.42, .15), (.16, .3), (.16, .5)] + [q for i in range(5) for q in ((.40 - i * .05, .55 + i * .22), (.14, .66 + i * .22))] + [(.1, 1.7), (.2, 1.9), (0, 2.3)]
    S.put('gold', _plain(Part().lathe(prof[::3] + prof[-1:] if S.far else prof, 6 if S.far else 12)), (0, y + .85, 0))


def lecture(S, z, w=22., d=7.):
    with S.at(0, 0, z):
        plat(S, w + 3, d + 3, .75)
        for x in (-5, 5):
            stairs(S, x, d / 2 + 1.5, 2.2, .75, 1.3)
        hall(S, w, d, 3.6, 7, 2, 'xie', over=1.7, y=.75, front='wd', between=0)


def shelter(S, x, z, long, turn, n):
    """给石碑遮雨的长棚：两排柱、两面坡，外头半截栏杆。"""
    with S.at(x, 0, z, turn):
        gallery(S, (-long / 2, 0), (long / 2, 0), 0, 2.2, 2.75, bay=long / n, rails=False)
        rail(S, (-long / 2, 1.15), (long / 2, 1.15), 0, 'wood', 1.5, 'wood')


def stone_classics(S):
    """讲堂前三面立碑，上头盖瓦，四面栏杆，南边开门。共 46 块，排法照《洛阳记》西、南、东三行。"""
    lecture(S, -9.2)
    for i in range(16):
        stele(S, -10.6, -3.6 + i * 1.02, Q, 1. if i % 7 else .98, 2.35, .22)
    for i in range(15):
        stele(S, 10.6, -3.1 + i * 1.02, -Q, .98, 2.35, .22)
    for s, m in ((-1, 8), (1, 7)):
        for i in range(m):
            stele(S, s * (2.7 + i * 1.02), 13.1, 0 if False else math.pi, .98, 2.35, .22)
    S.block(-10.6, 4.05, .6, 16.6, 2.6)
    S.block(10.6, 4.05, .6, 15.8, 2.6)
    S.block(-6.3, 13.1, 8.4, .6, 2.6)
    S.block(5.8, 13.1, 7.4, .6, 2.6)
    shelter(S, -10.6, 4.1, 17.2, -Q, 6)
    shelter(S, 10.6, 4.1, 17.2, Q, 6)
    shelter(S, -6.7, 13.1, 9.4, 0, 3)
    shelter(S, 6.7, 13.1, 9.4, 0, 3)


def broken_classics(S):
    """北魏时：讲堂前还立着十八块，别的断了、倒了。"""
    lecture(S, -9.2)
    good = 0
    for i in range(25):
        s = -1 if i < 13 else 1
        k = i if i < 13 else i - 13
        x, z, t = s * 8.4, -3.2 + k * 1.3, -s * Q
        if i in (4, 9, 12, 15, 19, 20, 23):
            if i in (4, 15, 20):  # 倒在地上的
                with S.at(x - s * 1.3, 0, z, t):
                    S.put('stone', Part().box(.98, 1.7, .22), (0, .12, -.8), spin('x', Q * .97) @ spin('z', .1 * (i % 3 - 1)))
                S.block(x - s * 1.3, z, 1.9, 1., .4)
            stele(S, x, z, t, .98, 2.0, .22, .0, .22 + .05 * (i % 3), 0)
        else:
            good += 1
            stele(S, x, z, t, .98, 2.0, .22, (.03, -.04, 0, .02)[i % 4])
    assert good == 18
    S.block(-8.4, 4.6, .6, 16.6, 2.2)
    S.block(8.4, 4., .6, 15.4, 2.2)
    if not S.far:
        for i in range(14):
            a = i * 2.399
            S.box('stone', .3 + .07 * (i % 3), .14, .24, (math.sin(a) * (2 + i * .5), 0, 4 + math.cos(a) * (2 + i * .5)), a, skip='b')


def gate_que(S):
    """阊阖门外双阙：一座大的带两座小的，拐成曲尺形。正门在 z=0、宽 31.4。"""
    for s in (1, -1):
        with S.at(s * 21.5, 0, 12.5):
            que(S, 6.2, 6.2, 10.6, ((s * 5.0, 0, 4.4, 4.8, 8.4), (0, -5.0, 4.8, 4.4, 8.4)), nx=3, top_h=2.2, over=1.4)


def camel_pair(S):
    camels(S)


LONG = 31.3


def yongqiao(S):
    floating_bridge(S, LONG, rise=.9)
    for sx in (1, -1):
        for sz in (1, -1):
            with S.at(sx * (LONG / 2 + 2.6), 0, sz * 6.4):
                S.box('stone', 2.2, .5, 2.2, skip='b')
                S.box('stone', 1.6, .5, 1.6, (0, .5, 0), skip='b')
                S.put('stone', Part().lathe([(.62, 0), (.55, 5), (.45, 10.4), (.62, 10.7), (.85, 10.9), (.85, 11.15), (.5, 11.3), (0, 11.3)], 8), (0, 1., 0))
                S.box('stone', 3., .5, .3, (.3, 9.6, 0), turn=Q, skip='')  # 顶上横插的云板
                bronze_bird(S, 0, 12.25, 0, 1.25, -sx * Q)
                S.block(0, 0, 2.2, 2.2, 12.)


M.add('灵台', lingtai, ((26, 20, -28), (0, 4, 2)))
M.add('灵台残基', ruin, ((22, 14, -28), (0, 3, 2)))
M.add('灵台砖塔', lambda S: ruin(S, True), ((22, 14, -30), (0, 7, 2)))
M.add('太学石经', stone_classics, ((18, 16, 34), (0, 1, 0)))
M.add('太学残碑', broken_classics, ((8, 5, 18), (-2, 1, 0)))
M.add('阊阖门双阙', gate_que, ((14, 14, 46), (4, 6, 8)))
M.add('铜驼', camel_pair, ((3, 2.2, 7), (0, 1.4, 0)))
M.add('永桥', yongqiao, ((30, 12, 30), (0, 3, 0)))
M.save()
