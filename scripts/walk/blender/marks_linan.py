"""临安的地标：朝天门（三个样子）、丽正门、太庙、丰乐楼、德寿宫小西湖。
朝天门：《咸淳临安志》《皇城图》上南宋只剩左右两座门台，元末改名拱北楼；丽正门：《梦粱录》卷八；太庙：1995 年发掘，《梦粱录》卷八；
丰乐楼：《梦粱录》卷十二，夏永《丰乐楼图》；德寿宫：考古发掘，《梦粱录》卷八。勾栏：《武林旧事》卷六、《梦粱录》卷十九。木构都照南宋样子推测。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_late_lib import *  # noqa: E402,F401,F403
from marks_bianjing_parts import fence, goulan, hall_open, rock  # noqa: E402

M = Marks('linan', '临安地标', 'song')
COPPER = dict(tile='pot', color=0x7d6233, trim='pot', tcolor=0x6b5229)


def chaotian_old(S):
    """吴越的门楼：一道门洞，台上五间楼。"""
    deck = gatebody(S, 1, 19, 'city', deep=11)
    for a, b in (((-9.4, 5.4), (9.4, 5.4)), ((9.4, 5.4), (9.4, -5.4)), ((-9.4, 5.4), (-9.4, -5.4)), ((-9.4, -5.4), (6.2, -5.4))):
        rail(S, a, b, deck, 'wood', kind='wood')
    stairs(S, 7.7, -5.5, 2.4, deck, 13., turn=math.pi, paint='brick')
    with S.at(0, deck, 0):
        hall(S, 13, 5.6, 3.6, 5, 2, 'xie', over=1.9, tiers=2, band=1., front='wd', back='wd')


def chaotian_two(S):
    """南宋：拆了门，只剩左右两座门台，中间是御街。"""
    for s in (1, -1):
        with S.at(s * 12.4, 0, 0):
            podium(S, 7.6, 11, 6.4, rails='')
            for a, b in (((-3.65, 5.35), (3.65, 5.35)), ((3.65, 5.35), (3.65, -5.35)), ((-3.65, 5.35), (-3.65, -5.35)), ((-3.65, -5.35), (1.0, -5.35)) if s > 0 else ((-1.0, -5.35), (3.65, -5.35))):
                rail(S, a, b, 6.4)
            stairs(S, s * 2.3, -5.5, 2.2, 6.4, 10., turn=math.pi, paint='brick')
            if not S.far:  # 台上长了草和小树桩，只立一座小亭
                pass
            with S.at(0, 6.4, .6):
                hall_open(S, 3.2, 3.2, 2.6, 'tent', tile='tile', color=None, trim='ridge', tcolor=None)


def gongbei(S):
    """元末重建的拱北楼：高台一道券门，上头两层鼓楼。"""
    deck = gatebody(S, 1, 21, 'city', arch=True, deep=12)
    for a, b in (((-10.4, 5.9), (10.4, 5.9)), ((10.4, 5.9), (10.4, -5.9)), ((-10.4, 5.9), (-10.4, -5.9)), ((-10.4, -5.9), (7.2, -5.9))):
        rail(S, a, b, deck)
    stairs(S, 8.7, -6., 2.4, deck, 13., turn=math.pi, paint='brick')
    with S.at(0, deck, 0):
        tower(S, 15, 7, [3.6, 3.1], 7, 3, 'xie', over=1.9, shrink=.6, deck=1., between=1, lite=True)


def lizheng(S):
    """丽正门的楼：盖铜瓦，画梁雕栋；门外左右两座阙亭，拦着红杈子。"""
    with S.at(0, 8.95, 0):
        hall(S, 22, 7, 4.2, 7, 3, 'xie', over=2.3, tiers=2, band=1.2, front='wd', back='wd', between=1, **COPPER)
        for s in (1, -1):
            with S.at(s * 13.6, 0, 0):
                hall(S, 3.4, 4.6, 3., 1, 2, 'xie', over=1.1, lite=True, **COPPER)
    for s in (1, -1):
        with S.at(s * 20, 0, 13):
            base(S, 6, 6, .8)
            stairs(S, 0, 3, 2.2, .8, 1.2)
            with S.at(0, .8, 0):
                hall_open(S, 3.9, 3.9, 3.2, 'xie', **COPPER)
        fence(S, s * 11.5, 15.5, 9)


def heNing(S):
    """和宁门照着丽正门盖，只做门楼。"""
    with S.at(0, 8.95, 0):
        hall(S, 20, 6.4, 4., 7, 2, 'xie', over=2.2, front='wd', back='wd', between=1, **COPPER)


def taimiao(S):
    """太庙：七间正殿，前面有门和两庑。地方窄，缩到真人比例的一半多。"""
    with S.at(0, 0, -5.2):
        base(S, 16.6, 8.6, 1.1, rails=True, gaps=[('s', -3.6, 2.6), ('s', 3.6, 2.6)])
        for x in (-3.6, 3.6):
            stairs(S, x, 4.3, 2.2, 1.1, 1.7)
        hall(S, 13.4, 5.2, 3.5, 7, 2, 'hip', y=1.1, over=1.7, tiers=2, band=.9, front='wd', back='p', between=1)
    with S.at(0, 0, 8.4):
        gate = [-4., 4.]
        for x in gate:
            S.box('white', 5.4, 2.6, .5, (x * 1.45, 0, 0), skip='b')
            S.block(x * 1.45, 0, 5.4, .5, 2.6)
        hall_open(S, 5.6, 2.6, 3., 'xie', nx=3, tile='tile', color=None, trim='ridge', tcolor=None)
    for s in (1, -1):
        with S.at(s * 7.4, 0, 3.4, -s * math.pi / 2):
            hall(S, 5.4, 2.4, 2.5, 3, 1, 'xie', over=.9, lite=True, front='w', back='p')


def fengle(S):
    """丰乐楼：石台伸进湖里，三面临水。上岸的一面在东。正面朝湖（本件的南面转向西）。"""
    podium(S, 17, 14, 3.2, y=-2.2, paint='stone', rails='sew', gaps=())
    with S.at(0, 1., 0):
        for x in (-5, 5):
            rail(S, (x - 3.3, -6.85), (x + 3.3, -6.85), 0)
    stairs(S, 0, -7, 3., 1., 1.7, turn=math.pi)
    with S.at(0, 1., -.4):
        tower(S, 11.6, 7.2, [3.8, 3.3, 3.], 5, 3, 'xie', over=1.9, shrink=.6, deck=1.1, between=1, lite=True)
        with S.at(0, 0, 4.9):  # 临水的抱厦
            hall_open(S, 5., 2.6, 3., 'xie', nx=3, tile='tile', color=None, trim='ridge', tcolor=None)
    for x in (-7.6, 7.6):
        for z in (-4, 0, 4):
            S.box('wood', .09, 2.9, .09, (x, 1., z), skip='b')  # 灯杆，挑出一根短枋，灯挂在枋头
            s = 1 if x > 0 else -1
            S.box('wood', .62, .07, .07, (x + s * .24, 3.72, z), skip='')
            lantern(S, x + s * .46, 2.95, z, .26)
            S.lamp(x + s * .46, 3.2, z)


def deshou(S):
    """小西湖、冷泉堂。假山飞来峰是 stones_taihu.py 的 feilai 叠的，网页里拼到一起。"""
    n = 14 if S.far else 40
    rng = lambda a: 1 + .12 * math.sin(a * 2 + .6) + .06 * math.sin(a * 5)
    ring = lambda r, y: [(math.sin(a) * r * 1.35 * rng(a), y, math.cos(a) * r * .8 * rng(a) + 3.4) for a in np.linspace(0, 2 * math.pi, n + 1)]
    inner, outer = ring(4.7, .12), ring(5.25, .38)
    w, c = Part(), Part()
    for a, b in zip(inner, inner[1:]):
        w.face([a, b, (0, .12, 3.4)], [(a[0] / 6, a[2] / 6), (b[0] / 6, b[2] / 6), (0, 0)])
    for (a, b), (p, q) in zip(zip(inner, inner[1:]), zip(outer, outer[1:])):
        up = lambda v: (v[0], .38, v[2])
        c.quad(p, q, up(b), up(a)).quad((a[0], .1, a[2]), (b[0], .1, b[2]), up(b), up(a)).quad((p[0], 0, p[2]), (q[0], 0, q[2]), q, p)
    S.put('water', w).put('stone', c)
    S.block(0, 3.4, 11.4, 6.2, .9)
    for i, (seed, x, z, h, wide) in enumerate(((11, -1.2, -1.9, 5.4, 2.1), (12, 1.6, -1.5, 4.3, 1.8), (13, 4., -1.2, 2.9, 1.4), (12, -3.8, -1.4, 3.1, 1.3))):
        S.block(x, z, wide * 1.05, wide * .8, h * .8, 0, i * .8)
    with S.at(0, 0, -6.4):  # 池边的小堂
        base(S, 8.6, 4.4, .5)
        stairs(S, 0, 2.2, 2.4, .5, .9)
        hall(S, 6.4, 2.8, 2.7, 3, 1, 'xie', y=.5, over=1.2, front='wd', back='p', lite=True)


def deshou_hall(S):
    """德寿宫正殿：发掘出的主殿面阔五间，这里照五间盖。"""
    base(S, 17, 9, 1.1, rails=True, gaps=[('s', 0, 4.2), ('n', 0, 2.6)])
    stairs(S, 0, 4.5, 3.8, 1.1, 1.8)
    stairs(S, 0, -4.5, 2.4, 1.1, 1.8, turn=math.pi)
    hall(S, 13.6, 5.6, 3.7, 5, 2, 'xie', y=1.1, over=1.9, tiers=2, band=.9, front='wd', back='wd', between=1)


M.add('朝天门楼', chaotian_old, ((20, 14, 34), (0, 7, 0)))
M.add('朝天门台', chaotian_two, ((18, 13, 30), (0, 4, 0)))
M.add('拱北楼', gongbei, ((20, 14, 36), (0, 8, 0)))
M.add('丽正门', lizheng, ((26, 18, 48), (0, 8, 0)))
M.add('和宁门', heNing)
M.add('太庙', taimiao, ((14, 12, 28), (0, 3, 0)))
M.add('丰乐楼', fengle, ((18, 12, 30), (0, 7, 0)))
M.add('德寿宫殿', deshou_hall)
M.add('德寿宫园子', deshou, ((12, 11, 20), (0, 2, 0)))
M.add('勾栏', goulan, ((3.2, 2.2, 7.4), (-.5, 1.9, -5)))
M.save()
