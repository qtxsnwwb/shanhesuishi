"""隋唐长安的地标：含元殿、麟德殿、圜丘、勤政务本楼、花萼相辉楼。
含元殿、麟德殿、圜丘、勤政务本楼都有考古发掘的尺寸（中国社会科学院考古研究所历年简报），上面的木构是照同时代建筑推测；
花萼相辉楼只见于文献，样子是示意。含元殿约 .55、麟德殿约 .45，圜丘照原大。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_late_lib import *  # noqa: E402,F401,F403

M = Marks('tang-changan', '隋唐长安地标', 'tang')
UP, HI = 5.2, 7.8  # 大台多高、殿基面多高


def hanyuan(S):
    """殿和三层大台、龙尾道。z 向南，殿身在原点偏北。"""
    podium(S, 58, 34, UP, rails='', paint='brick')
    e = 16.85
    for a, b in ((-28.8, -11.2), (-6.8, 6.8), (11.2, 28.8)):
        rail(S, (a, e), (b, e), UP)
    # 龙尾道：正南两条，三段坡夹两段平台
    for s in (1, -1):
        x, z, y = s * 9, 17., UP
        for h, run in ((1.9, 8.), (1.7, 7.4), (1.6, 7.)):
            ramp(S, x, z, 4.2, h, run, y - h)
            z, y = z + run, y - h
            if y > .1:
                S.box('brick', 4.2, y - .02, 2.4, (x, 0, z + 1.2))
                S.box('stone', 4.2, .06, 2.4, (x, y - .04, z + 1.2), skip='b')
                S.block(x, z + 1.2, 4.2, 2.4, y)
                for q in (1, -1):
                    rail(S, (x + q * 1.96, z), (x + q * 1.96, z + 2.4), y, gap=2.4)
                z += 2.4
            # 坡底下垫实
            if y > .1:
                S.box('brick', 4.2, y, run + .02, (x, 0, z - 2.4 - run / 2), skip='bt')
                S.block(x, z - 2.4 - run / 2, 4.2, run, y)
    with S.at(0, UP, -2.5):
        base(S, 47, 25.5, 1.3, rails=True, gaps=[('s', -9, 4.4), ('s', 9, 4.4), ('s', 0, 4.4), ('n', 0, 4.4)])
        base(S, 43, 21.5, 1.3, y=1.3, rails=True, gaps=[('s', -9, 4.4), ('s', 9, 4.4), ('s', 0, 4.4), ('n', 0, 4.4)])
        for x in (-9, 0, 9):
            stairs(S, x, 12.75, 3.6, 1.3, 1.9)
            stairs(S, x, 10.75, 3.6, 1.3, 1.95, low=1.3)
        stairs(S, 0, -10.75, 3.6, 1.3, 1.95, low=1.3, turn=math.pi)
        stairs(S, 0, -12.75, 3.6, 1.3, 1.7, turn=math.pi)
        hall(S, 32, 9.6, 5.4, 11, 4, 'hip', y=2.6, porch=2.6, porch_h=4.1, over=2.7, front='wd', back='wd', lanes=True)


def hanyuan_lang(S, s):
    """一边的飞廊：从大台伸出去，再折向南，接到阁下。"""
    y = 7.2
    with S.at(s * 34.5, 0, -2.5):
        podium(S, 11.2, 5., y, rails='n')
    gallery(S, (s * 22.2, -2.5), (s * 41.5, -2.5), y + .02, 3., 2.6)
    with S.at(s * 41, 0, 4.4):
        podium(S, 5., 18.8, y, rails='e' if s > 0 else 'w')
    gallery(S, (s * 41, -.4), (s * 41, 13.4), y + .02, 3., 2.6, rails=False)


def hanyuan_ge(S):
    """翔鸾阁：一母两子的高台，朝东、朝南各跌落两级；西边的栖凤阁转 90 度就是。"""
    que(S, 0, 0, 7.8, 1, 10.6, 10.6)


def linde(S):
    base(S, 35, 58, 1.1)
    base(S, 31, 54, 1.1, y=1.1, rails=True, gap=2.7, gaps=[('s', -6, 4), ('s', 6, 4), ('n', 0, 4), ('e', 0, 4), ('w', 0, 4)])
    for x in (-6, 6):
        stairs(S, x, 29, 3.2, 1.1, 1.8)
        stairs(S, x, 27, 3.2, 1.1, 1.95, low=1.1)
    stairs(S, 0, -29, 3.2, 1.1, 1.8, turn=math.pi)
    stairs(S, 0, -27, 3.2, 1.1, 1.95, low=1.1, turn=math.pi)
    for s in (1, -1):
        stairs(S, s * 17.5, 0, 3.2, 1.1, 1.8, turn=s * math.pi / 2)
        stairs(S, s * 15.5, 0, 3.2, 1.1, 1.95, low=1.1, turn=s * math.pi / 2)
    y = 2.2
    with S.at(0, y, 0):
        # 前殿、中殿（两层的阁）、后殿紧挨着
        with S.at(0, 0, 14.4):
            hall(S, 22, 7.4, 4.4, 9, 2, 'hip', over=2.1, front='wd', back='p', lite=True)
        with S.at(0, 0, 1.4):
            tower(S, 22, 11.4, [4.4, 3.6], 9, 4, 'xie', over=2.2, shrink=.8, deck=1.2, lite=True)
        with S.at(0, 0, -12.6):
            hall(S, 22, 9., 4.4, 9, 2, 'hip', over=2.1, front='p', back='wd', lite=True)
        for s in (1, -1):  # 郁仪、结邻两楼，东西两亭
            with S.at(s * 13., 0, -14):
                podium(S, 4.6, 4.8, 3.6)
                with S.at(0, 3.6, 0):
                    hall(S, 3.4, 3.4, 2.8, 3, 3, 'xie', over=1.2, dou=.7, lite=True)
            with S.at(s * 13., 0, 14):
                podium(S, 4.2, 4.2, 2.8)
                with S.at(0, 2.8, 0):
                    hall(S, 3., 3., 2.6, 1, 1, 'tent', over=1.2, dou=.7, lite=True)


def huanqiu(S):
    """四层圆坛，十二条踏道。发掘出来外面抹黄泥再刷白灰。"""
    y = 0.
    tiers = ((26.6, 1.9), (20.2, 1.9), (14.5, 2.0), (10., 2.2))
    for i, (r, h) in enumerate(tiers):
        n = 20 if S.far else 72
        S.put('white', Part().lathe([(r, 0), (r - .12, h)], n), (0, y, 0))
        disc(S, 'white', r - .12, y + h, 72)
        ring_block(S, r, y + h, y, 12)
        for k in range(12):
            a = 2 * math.pi * k / 12
            with S.at(0, y, 0, a):
                wide = 2.9 if k == 0 else 1.7
                stairs(S, 0, r - .14, wide, h, h * 1.35, cheeks=not S.far, paint='white')
        y += h


def qinzheng(S):
    """勤政务本楼：城台一样的高座，正中一个门道，上头五间三进的楼。"""
    deck = gatebody(S, 1, 19, 'palace', deep=13)
    rail(S, (-9.4, 6.4), (9.4, 6.4), deck, 'wood', kind='wood')
    rail(S, (9.4, 6.4), (9.4, -6.4), deck, 'wood', kind='wood')
    rail(S, (-9.4, 6.4), (-9.4, -6.4), deck, 'wood', kind='wood')
    rail(S, (-9.4, -6.4), (6.2, -6.4), deck, 'wood', kind='wood')
    stairs(S, 7.6, -6.5, 2.6, deck, 13., turn=math.pi)  # 楼梯从北面上，不挡门道
    with S.at(0, deck, 0):
        tower(S, 13.4, 7.6, [3.6, 3.2], 5, 3, 'xie', over=1.9, shrink=.6, deck=1.)


def huae(S):
    """花萼相辉楼：朝西临街的长楼，三层。"""
    base(S, 30, 13, 1.2, rails=True, gaps=[('s', 0, 5), ('n', 0, 5)])
    stairs(S, 0, 6.5, 4.4, 1.2, 2.)
    stairs(S, 0, -6.5, 4.4, 1.2, 2., turn=math.pi)
    tower(S, 23, 8.4, [4., 3.4, 3.1], 9, 3, 'xie', y=1.2, over=2., shrink=.7, deck=1.1)


M.add('含元殿', hanyuan, ((34, 26, 74), (0, 7, 8)))
M.add('含元殿东廊', lambda S: hanyuan_lang(S, 1))
M.add('含元殿西廊', lambda S: hanyuan_lang(S, -1))
M.add('翔鸾阁', hanyuan_ge)
M.add('麟德殿', linde, ((46, 30, 52), (0, 6, 0)))
M.add('圜丘', huanqiu, ((30, 24, 50), (0, 2, 0)))
M.add('勤政务本楼', qinzheng, ((20, 16, -32), (0, 8, 0)))
M.add('花萼相辉楼', huae, ((22, 14, 34), (0, 8, 0)))
M.save()
