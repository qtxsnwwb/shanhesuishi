"""汴京的地标：宣德门、白矾楼、州桥石壁、艮岳神运峰。
宣德门：《东京梦华录》卷一「列五门」「曲尺朵楼、朱栏彩槛，下列两阙亭」，赵佶《瑞鹤图》和辽宁博物馆藏铜钟上的样子；
白矾楼：《东京梦华录》卷二「三层相高，五楼相向，各有飞桥栏槛」；州桥石壁：2018—2022 年发掘；神运峰：祖秀《华阳宫记》；勾栏：《东京梦华录》卷二、卷五。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_late_lib import *  # noqa: E402,F401,F403
from marks_late_lib import _plain  # noqa: E402
from marks_bianjing_parts import SKIN, fence, goulan, hall_open, rock  # noqa: E402

M = Marks('bianjing', '汴京地标', 'song')
SLAB = 0xb3aa97
DECK = 8.35


def xuande(S):
    with S.at(0, DECK, 0):
        hall(S, 27, 5.8, 4.3, 7, 2, 'hip', over=2.3, front='wd', back='wd', between=1, rise=4., **SKIN)
        for s in (1, -1):  # 两头挟屋
            with S.at(s * 18, 0, 0):
                hall(S, 6.4, 4.4, 3.2, 3, 2, 'xie', over=1.4, lite=True, **SKIN)
    for s in (1, -1):
        fence(S, s * 14.2, 16, 9)


def xuande_wing(S, s):
    """一边的朵楼、斜廊、阙楼：曲尺一样折向南。"""
    x = s * 28.6
    with S.at(x, 0, 3.6):
        podium(S, 12, 12.4, DECK, rails='')
        with S.at(0, DECK, 0):
            hall(S, 7.2, 7.2, 3.6, 3, 3, 'xie', over=1.8, between=1, **SKIN)
    with S.at(x, 0, 18.6):
        podium(S, 6.4, 17.6, DECK - 1.2, rails='ew', rkind='wood', rpaint='wood')
    gallery(S, (x, 10.4), (x, 24.8), DECK - 1.18, 3.2, 2.7, bay=2.9, rails=False, **SKIN)
    with S.at(x, 0, 31.4):
        podium(S, 10, 9.4, DECK - .6, rails='')
        with S.at(0, DECK - .6, 0):
            hall(S, 5.6, 5.6, 3.2, 3, 3, 'xie', over=1.6, tiers=2, band=.9, lite=True, **SKIN)
    with S.at(s * 17.4, 0, 27, 0):  # 阙亭
        base(S, 5.4, 5.4, .8)
        stairs(S, 0, 2.7, 2., .8, 1.2)
        hall_open(S, 3.6, 3.6, 3., 'tent', y=.8)


# ---------- 白矾楼 ----------
def bridge_arc(S, a, b, y, wide=1.7):
    """楼和楼之间的飞桥：微微拱起，两边朱栏。"""
    a, b = np.array(a, float), np.array(b, float)
    long = math.dist(a, b)
    turn = -math.atan2(b[1] - a[1], b[0] - a[0])
    mid = (a + b) / 2
    with S.at(mid[0], y, mid[1], turn):
        n = 2 if S.far else 8
        up = lambda t: .55 * (1 - (2 * t - 1) ** 2)
        p, r = Part(), Part()
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            x0, x1 = (t0 - .5) * long, (t1 - .5) * long
            p.quad((x0, up(t0), wide / 2), (x1, up(t1), wide / 2), (x1, up(t1), -wide / 2), (x0, up(t0), -wide / 2))
            p.quad((x1, up(t1) - .22, wide / 2), (x0, up(t0) - .22, wide / 2), (x0, up(t0) - .22, -wide / 2), (x1, up(t1) - .22, -wide / 2))
            for s in (1, -1):
                z = s * (wide / 2 - .06)
                q = [(x0, up(t0) - .3, s * wide / 2), (x1, up(t1) - .3, s * wide / 2), (x1, up(t1) + .03, s * wide / 2), (x0, up(t0) + .03, s * wide / 2)]
                r.face(q if s > 0 else q[::-1], [(0, 0), (1, 0), (1, .3), (0, .3)])
                for u in (.36, .95):
                    r.beam((x0, up(t0) + u, z), (x1, up(t1) + u, z), .08, .09, skip='tb')
                r.box(.10, 1.05, .10, (x0, up(t0), z), skip='b')
            S.block((x0 + x1) / 2, 0, long / n + .02, wide, max(up(t0), up(t1)), -.3)
        for s in (1, -1):
            S.block(0, s * (wide / 2 - .06), long, .12, 1.5, 0)
        S.put('dark', p).put('wood', r)


def lattice_gate(S, w, h):
    """彩楼欢门：木杆扎的门楼，缠彩绸、挂绣球。"""
    p = Part()
    for s in (1, -1):
        p.box(.22, h, .22, (s * w / 2, 0, 0)).box(.18, h * .82, .18, (s * (w / 2 + 1.5), 0, 0))
        S.block(s * w / 2, 0, .3, .3, h)
        S.block(s * (w / 2 + 1.5), 0, .3, .3, h * .8)
        for y in (h * .5, h * .66, h * .8):
            p.box(1.5, .1, .1, (s * (w / 2 + .75), y, 0), skip='lr')
    for y in (h * .62, h * .76, h * .9):
        p.box(w, .12, .12, (0, y, 0), skip='lr')
    if not S.far:
        for i in range(int(w / .5)):
            x = -w / 2 + (i + .5) * .5
            p.beam((x - .25, h * .62, 0), (x + .25, h * .76, 0), .05, .05, skip='tb').beam((x + .25, h * .62, 0), (x - .25, h * .76, 0), .05, .05, skip='tb')
        for i in range(3):  # 山尖
            x = (i - 1) * w / 3
            p.beam((x - w / 6, h * .9, 0), (x, h * (1.12 + (.1 if i == 1 else 0)), 0), .09, .09, skip='tb').beam((x + w / 6, h * .9, 0), (x, h * (1.12 + (.1 if i == 1 else 0)), 0), .09, .09, skip='tb')
    S.put('timber', p, color=0x7a4a2c)
    c = [0xb8362a, 0x2f6f8f, 0xd29b32, 0x3f7f4f]
    for i in range(9 if not S.far else 3):  # 彩绸垂花
        n = 9 if not S.far else 3
        x0, x1 = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
        q = Part()
        pts = [(x0 + (x1 - x0) * t, h * .62 - .5 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 5)]
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            q.quad((ax, ay, .1), (bx, by, .1), (bx, h * .63, .06), (ax, h * .63, .06))
        S.put('tint', q, color=c[i % 4])
    if not S.far:
        b = Part().lathe([(0, -.26), (.2, -.16), (.27, 0), (.2, .16), (0, .26)], 8)
        for i, x in enumerate((-w / 2, -w / 4, 0, w / 4, w / 2)):
            S.put('tint', b, (x, h * .9, .12), color=c[i % 2 * 2])
            S.put('tint', Part().box(.05, .6, .02, (x, h * .9 - .85, .12)), color=c[i % 2 * 2])


def lantern(S, x, y, z, r=.24):
    S.put('tint', Part().lathe([(.1, 0), (r, .14), (r, .42), (.1, .56)], 4 if S.far else 8), (x, y, z), color=0xe05a35)
    S.lamp(x, y + .3, z)


ST = [3.3, 2.9, 2.7]
LOU = dict(shrink=.45, deck=.95, over=1.5, dou=.62, lite=True, between=0)


def fanlou_side(S):
    """四面的楼都一样，摆四次。"""
    tower(S, 11.6, 6.4, ST, 5, 3, 'xie', y=.22, **LOU)


def fanlou(S):
    """五座三层楼：四面各一座，当中一座最高，二层之间架飞桥。"""
    S.box('stone', 36, .22, 36, (0, 0, 0), skip='b')
    S.block(0, 0, 36, 36, .22)
    # 每座二层平坐多高：3.3 墙 + 斗拱 + 腰檐 + 楼板
    floor = .22 + 3.3 + SET['song'][1] * .62 + (1.5 * .85 + .45) * .45 + .56
    with S.at(0, .22, 0):
        tower(S, 8.2, 8.2, [3.3, 3.1, 3.1], 3, 3, 'xie', **LOU)
    e = 8.2 / 2 - .45 + .95 - .1
    f = 12.6 - (6.4 / 2 - .45 + .95) + .1
    for a, b in (((0, e), (0, f)), ((0, -e), (0, -f)), ((e, 0), (f, 0)), ((-e, 0), (-f, 0))):
        bridge_arc(S, a, b, floor)
    # 院角到二层的楼梯，搭在南楼东头
    x = 11.6 / 2 - .45 + .95
    for s in (1,):
        stairs(S, s * (x - .08), 12.6, 1.7, floor - .22, 6.4, low=.22, turn=s * math.pi / 2, cheeks=False, paint='dark')
    with S.at(0, .22, 17.3):
        lattice_gate(S, 7., 5.6)
    for x in (-4.4, -2.2, 0, 2.2, 4.4):
        lantern(S, x, 3.0, 16.6)
    for x, z in ((16.6, 0), (-16.6, 0)):
        for k in (-3, 0, 3):
            lantern(S, x, 3.0, z + k)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        lantern(S, math.sin(a) * 6.4, 7.6, math.cos(a) * 6.4)


# ---------- 州桥石壁 ----------
def relief():
    """一组：一匹海马两只鹤，祥云满底。长 7.5 米、高 3.3 米，浮雕朝 +z（Blender 的 -y）。"""
    st = .045
    c = Clay((-3.75, -.42, 0), (3.75, .25, 3.3), st)
    c.join(c.box((0, .1, 1.65), (3.75, .2, 1.65), .01))
    F = -.13
    rod = lambda pts, r, k=.02, flat=(1, .8, 1): c.join(c.path([(x, F, z) for x, z in pts], r, flat, fine=4), k)
    # 云：一卷一卷
    rng = np.random.default_rng(3)
    for row in range(5):
        for i in range(9):
            x, z = -3.5 + i * .87 + (row % 2) * .4, .3 + row * .68
            if abs(x) < 1.55 and .5 < z < 2.7:
                continue
            r = .2 + rng.random() * .1
            rod([(x + math.cos(t) * r * (1 - t / 9), z + math.sin(t) * r * (1 - t / 9)) for t in np.linspace(0, 6.6, 7)], [.05] * 7, .01)
            rod([(x + r, z), (x + r + .35, z - .1), (x + r + .6, z + .02)], [.05, .05, .02], .01)
    # 海马：带角、肩上有翅，四蹄踏浪往左跑
    rod([(.95, 1.55), (.3, 1.62), (-.35, 1.65)], [.36, .33, .37], .05)
    rod([(-.45, 1.8), (-.85, 2.2), (-1.0, 2.5)], [.27, .2, .15], .05)
    rod([(-1.0, 2.52), (-1.32, 2.38), (-1.5, 2.22)], [.17, .13, .09], .04)
    rod([(-1.0, 2.62), (-.95, 2.85), (-.8, 2.98)], [.06, .05, .02], .02)
    for pts in ([(-.5, 1.45), (-1.0, 1.15), (-1.35, 1.25), (-1.5, 1.05)], [(-.3, 1.35), (-.6, .95), (-.95, .75), (-1.1, .6)], [(1.05, 1.4), (1.3, 1.0), (1.05, .72), (1.2, .5)], [(1.1, 1.5), (1.6, 1.2), (1.75, .85), (1.95, .72)]):
        rod(pts, [.17, .12, .08, .09], .04)
    rod([(1.25, 1.75), (1.6, 1.95), (1.95, 1.8), (2.15, 1.95)], [.1, .13, .1, .03], .03)
    for k in range(4):
        rod([(-.2, 1.85), (.25 + k * .1, 2.25 - k * .1), (.75 + k * .12, 2.55 - k * .24)], [.1, .1, .03], .02)
        rod([(-.55 + .1 * k, 2.35 - k * .16), (-.4 + .1 * k, 2.5 - k * .16)], [.07, .03], .02)
    # 两只鹤
    for x0, z0, s in ((-2.7, 2.35, 1), (2.85, 2.55, -1)):
        q = lambda x, z: (x0 + s * x, z0 + z)
        rod([q(.3, 0), q(0, 0), q(-.3, .05)], [.05, .14, .1], .03)
        rod([q(-.3, .08), q(-.5, .3), q(-.62, .32), q(-.8, .24)], [.06, .05, .06, .015], .02)
        for k in range(4):
            rod([q(.05, .05), q(.15 + k * .12, .42 - k * .05), q(.3 + k * .2, .72 - k * .16)], [.07, .06, .02], .02)
            rod([q(0, -.03), q(.1 + k * .1, -.32 + k * .04), q(.3 + k * .16, -.52 + k * .1)], [.06, .05, .02], .02)
        rod([q(.3, 0), q(.62, .02), q(.85, -.04)], [.04, .03, .02], .01)
    # 底下的海浪
    for i in range(10):
        x = -3.4 + i * .75
        rod([(x - .36, .1), (x - .15, .3), (x + .05, .42), (x + .2, .28), (x + .12, .2)], [.05, .07, .06, .05, .03], .02)
    return carved(c, 'relief', 8000, 1, 0, 45)


def stonewall(S):
    """岸边立着的一段石壁：压顶、须弥座，前后都能看见浮雕。两组相接，长 15 米。"""
    for x in (-3.75, 3.75):
        if S.far:
            S.box('stone', 7.5, 3.3, .4, (x, .35, 0), color=SLAB, skip='b')
        else:
            S.put('tint', once('relief', lambda: part_of(relief())), (x, .35, 0), None, (1 if x < 0 else -1, 1, 1), SLAB)
    S.box('stone', 15.6, .35, 1.1, (0, 0, 0), skip='b')
    S.box('stone', 15.4, .28, .8, (0, 3.65, 0), skip='')
    for x in (-7.62, 0, 7.62):
        S.box('stone', .34, 4.1, .8, (x, 0, 0), skip='b')
    S.block(0, 0, 15.6, 1., 3.9)


# ---------- 艮岳 ----------
# 「神運峰」三个字的笔画（示意）
WORDS = (
    [(-.34, .48, -.24, .38), (-.46, .24, -.1, .24), (-.1, .24, -.46, -.1), (-.28, .06, -.28, -.42), (-.24, .02, -.08, -.1), (.2, .45, .2, -.42), (.02, .25, .4, .25), (.02, -.05, .4, -.05), (.02, .25, .02, -.05), (.4, .25, .4, -.05), (.02, .1, .4, .1)],
    [(-.35, .3, -.25, .18), (-.38, 0, -.25, 0), (-.25, 0, -.3, -.3), (-.4, -.38, .42, -.38), (-.08, .32, .38, .32), (-.08, .14, .38, .14), (-.08, -.04, .38, -.04), (-.08, .14, -.08, -.04), (.38, .14, .38, -.04), (.15, .42, .15, -.28)],
    [(-.35, .3, -.35, -.15), (-.2, .42, -.2, -.15), (-.35, -.15, -.05, -.15), (-.05, .3, -.05, -.15), (.1, .4, .4, .4), (.12, .36, .4, .1), (.4, .36, .1, .1), (.08, 0, .42, 0), (.08, -.15, .42, -.15), (.25, .08, .25, -.42), (.06, -.3, .44, -.3)],
)


def shenyun(S):
    """神运峰：道路正中一块大石，外头石柱亭子罩着，东南角立碑。"""
    S.box('stone', 20, .06, 20, (0, 0, 0))  # 四周铺一圈石地，铺子盖不过来，四面台阶口才走得通
    S.block(0, 0, 20, 20, .06)
    base(S, 14, 14, .7, rails=True, gaps=[(q, 0, 4) for q in 'senw'])
    for q in range(4):
        with S.at(0, 0, 0, q * math.pi / 2):
            stairs(S, 0, 7, 3.2, .7, 1.1)
    H = 15.2
    rock(S, 1, 13.6, 3.6, 7000, (0, .7, 0), 0, 0x8f9086)
    # 填金的题字：一块凹进去的平面，两行金字
    S.box('tint', 1.5, 3.4, .5, (0, 3.6, 2.35), color=0x8f9086, skip='bk')
    if not S.far:
        for k, word in enumerate(WORDS):
            g, y = Part(), 5.95 - k * 1.02
            for x0, y0, x1, y1 in word:
                g.beam((x0, y + y0, 2.62), (x1, y + y1, 2.62), .07, .05, skip='tb')
            S.put('gold', _plain(g))
    # 石亭
    for x in (-1, 1):
        for z in (-1, 1):
            S.box('stone', .8, H - .7, .8, (x * 5., .7, z * 5.), skip='b')
            S.block(x * 5., z * 5., .8, .8, H, .7)
    for q in range(4):
        S.box('stone', 10.8, .8, .6, Y(q * math.pi / 2) @ A(0, H - 1.1, 5.), q * math.pi / 2)
        S.box('stone', 10.8, .5, .4, Y(q * math.pi / 2) @ A(0, H - 2.4, 5.), q * math.pi / 2)
    with S.at(0, H - .3, 0):
        roof(S, 13.6, 13.6, 4.6, 'tent', over=1.8, **SKIN)
    # 三丈碑（东南角），龟趺座
    with S.at(9.8, 0, 9.8):
        S.box('stone', 2.8, .5, 3.6, (0, 0, 0), skip='b')
        S.box('stone', 1.7, 1.1, 3., (0, .5, 0), skip='b', top=.75)
        S.box('stone', 1.9, 6.2, .6, (0, 1.5, 0), skip='b')
        S.box('stone', 2.1, 1.6, .8, (0, 7.7, 0), skip='', top=.8)
        S.block(0, 0, 2.8, 3.6, 9.3)


def rocks(S):
    """道旁一列湖石，高高低低，只题名不填金。"""
    S.box('stone', 22.4, .06, 7., (0, 0, 0))  # 石地，挨着的铺子伸不过来
    S.block(0, 0, 22.4, 7., .06)
    for i, (seed, x, z) in enumerate(((2, -9, .4), (3, -4.8, -.5), (4, -.2, .5), (2, 4.6, -.3), (3, 9, .4))):
        h, w = {2: (5.2, 1.5), 3: (3.8, 1.35), 4: (6.4, 1.6)}[seed]
        S.box('stone', w * 2.1, .4, w * 1.8, (x, 0, z), skip='b')
        rock(S, seed, h, w, 2200, (x, .38, z), i * 1.3, 0x95958a)


M.add('宣德门', xuande, ((26, 18, 54), (0, 8, 0)))
M.add('宣德门东阙', lambda S: xuande_wing(S, 1), ((4, 20, 66), (28, 7, 16)))
M.add('宣德门西阙', lambda S: xuande_wing(S, -1))
M.add('白矾楼侧楼', fanlou_side)
M.add('白矾楼', fanlou, ((26, 22, 44), (0, 6, 0)))
M.add('州桥石壁', stonewall, ((-4, 4, 14), (0, 2, 0)))
M.add('神运峰', shenyun, ((14, 9, 30), (0, 7, 0)))
M.add('艮岳湖石', rocks, ((4, 5, 20), (0, 2.5, 0)))
M.add('勾栏', goulan, ((9, 7, 20), (0, 2, 0)))
M.save()
