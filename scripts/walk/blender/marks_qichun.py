"""绮春园第一批（约 1814 年）要新做的件。写成 public/walk/marks/qichun.bin，由 src/lib/timeline/walk-qichun.ts 摆开。依据全在 docs/长春园/资料.md 第 11 节。
这座园子的房子多是「几座殿用穿堂、抱厦接起来」，所以做成能拼的几样：堂三、堂五、堂七、穿堂、抱厦、敞抱厦、踏步、匾，排版时一座座拼。工字殿 = 堂五 + 穿堂 + 堂五；涵秋馆 = 堂七、穿堂、堂七、穿堂、堂七。
小殿、游廊、院墙、码头用四十景那一份，石头用 public/walk/stone。
有出处的：宫门三间、敷春堂前后殿各五间和三间穿堂、涵秋馆七间双工字、澄心堂五间带抱厦、正觉寺文殊亭是八角重檐，文殊骑青狮、包金、汉白玉石台、两边狮奴和韦陀；最上楼七间；承露台是石高台、四面石栏、铜仙人托盘朝东；鉴碧亭重檐方亭。
推测的：所有宽深高低、门窗花样、彩画、佛像的样子；佛像只做穿袍的大形，不刻眉眼。
坐标同 marks_late_lib：x 东、y 上、z 南，正面朝 +z。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_changchun2 import *  # noqa: E402,F401,F403
import marks_qing_lib as Q  # noqa: E402
import marks_sijing2 as SJ2  # noqa: E402
import marks_ymy_lib as Y_  # noqa: E402
import kit  # noqa: E402
import buildings_lib  # noqa: E402
from kit import Clay  # noqa: E402
from marks_lion import curl  # noqa: E402
from marks_sijing import skirt, tent  # noqa: E402
from marks_sijing2 import CLOTH, HUA, TAN, book, censer, chair_, couch, dais, folds, hanging, longlou, shelf_, table, throne, vase  # noqa: E402

MINE = Path('D:/Projects/myProject/虹桥试做/绮春园')
if MINE.exists():
    kit.WORK = buildings_lib.WORK = MINE
    Y_.KEEP = MINE / 'clay'
    Y_.KEEP.mkdir(exist_ok=True)
Q.stamp = lambda key, fn: once(('qichun', key), fn)
# 匾上的字（照旧写繁体）；一行四条，次序不能动
Q.NAMES[:] = ['綺春園', '迎暉門', '迎暉殿', '中和堂', '敷春堂', '涵秋館', '展詩應律', '慶樂升平', '四宜書屋', '澄心堂', '正覺寺', '天王殿', '三聖殿', '最上樓', '文殊亭', '鑒碧亭', '春澤齋', '水心榭', '茂悦精舍', '生冬室', '含淳堂', '鳳麟洲', '繡漪軒', '蔚藻堂',
              '清夏齋', '天臨海鏡', '寄情咸暢', '延壽寺', '延英論道', '含暉樓', '招涼榭', '暢和堂', '天心水面', '玩鶴亭', '暢惠軒', '綠滿軒', '護松扉', '排青幌', '環翠門', '喜雨山房']  # 第二批的接在后面；最多四十条
BASEH = .72  # 三种殿的台基一样高，踏步、穿堂、抱厦才能通用
FIVE = dict(n=5, w=18.4, d=9.2, h=4.1, porch=1.6)
SEVEN = dict(n=7, w=25.6, d=9.6, h=4.3, porch=1.6)
THREE = dict(n=3, w=12.6, d=7.4, h=3.8, porch=1.4)
RUN = .34 * 4  # 踏步四级


# ---------- 能拼的殿 ----------
def hall(S, n, w, d, h, porch, look='红绿步', top='xie', rolls=1):
    """走得进去的殿：前后都有廊子，正中一间前后敞着。不带踏步，踏步另摆。rolls 是几卷：两卷就是前后两个屋顶挨着，屋里当中多一排柱子。"""
    over = h * .30
    X, m = bays(w, n, 1.12), n // 2
    plinth(S, w + 1.5, d + 2.1, BASEH, steps_=False)
    pole, wood = pole_of(look), WOODS[look[1]][2]
    q = d / 2 - porch
    with S.at(0, BASEH, 0):
        S.box('brick', w, .02, 2 * q, skip='bflrk')
        for s in (1, -1):
            with S.at(0, 0, 0, 0 if s > 0 else math.pi):
                for i, x in enumerate(X):
                    post(S, x, d / 2, h, .19, pole)
                    S.block(x, d / 2, .38, .38, h)
                    if 0 < i < n:
                        post(S, x, q - .12, h, .19, pole, foot=False)
                        S.block(x, q - .12, .38, .38, h)
                for i in range(n):
                    a, b = X[i], X[i + 1]
                    c, L = (a + b) / 2, b - a
                    if not S.far:
                        fringe(S, (a + .2, d / 2), (b - .2, d / 2), h - .42)
                    if i == m:
                        S.box('q-lacquer', L, .5, .14, (c, h - 1.0, q), skip='lr')
                        S.box('timber', L, .5, .08, (c, h - .5, q), color=wood, skip='tlr')
                        for f in (1, -1):
                            S.box('timber', .07, h - 1.0, 1.1, (c + f * (L / 2 - .16), 0, q - .62), color=wood, skip='b')
                        continue
                    kind = 'door' if abs(i - m) == 1 else 'window'
                    sash(S, a, b, 0, h - .5, q + .02, kind, look)
                    if not S.far:
                        with S.at(c, 0, q - .32, math.pi):
                            sash(S, -L / 2, L / 2, 0, h - .5, 0, kind, look)
                    S.box('timber', L, .5, .30, (c, h - .5, q - .15), color=wood, skip='tlr')
                    S.block(c, q - .15, L, .4, h)
                beams(S, X, d / 2, h, 0, .64, small=False, over=.10)
        for s in (1, -1):
            S.box('white', .5, h, 2 * q, (s * w / 2, 0, 0), color=WALLW, skip='tb')
            S.box('brick', .58, 1.0, 2 * q + .04, (s * w / 2, 0, 0), color=0xb9bab4, skip='b')
            S.block(s * w / 2, 0, .55, 2 * q, h)
        S.box('q-lacquer', w, .06, d - .1, (0, h - .06, 0), color=0x4d3a2a if not S.far else None, skip='tlrkf')
        S.box('q-paint', w, .28, d, (0, h, 0), skip='tb')
        if rolls > 1 and not S.far:
            for x in X[1:-1]:
                post(S, x, 0, h, .19, pole)
                S.block(x, 0, .38, .38, h)
        if rolls > 1:  # 两卷当中的天沟：两头山墙外各一块挡板
            for s in (1, -1):
                S.box('timber', .16, .86, 2.1, (s * (w / 2 + over - .02), h - .30, 0), color=0x5a2f24, skip='')
        for k in range(rolls):
            with S.at(0, h + .34, (k - (rolls - 1) / 2) * d / rolls):
                juan(S, w, d / rolls, top, over, gable='white', gcolor=CREAM, step=.36 if rolls == 1 else .42)


def steps_(S, wide):
    """一道踏步，四级，原点在台基边上，朝 +z 下去。"""
    stairs(S, 0, 0, wide, BASEH, RUN, cheeks=True, n=4)


SPAN = 8.4  # 穿堂：柱子到柱子多长，三间


def passage(S, wide=4.4, h=2.95):
    """穿堂：工字殿当中那一竖，顺着 z，两头敞着，两边是窗。"""
    look = '红绿步'
    L = SPAN - 2 * 1.05  # 两座殿的台基之间
    S.box('brick', wide + 1.0, BASEH - .15, L, skip='tbfk')
    S.box('lime', wide + 1.1, .14, L, (0, BASEH - .15, 0), color=BASE, skip='bfk')
    S.block(0, 0, wide + 1.1, L + .1, BASEH - .01)
    X = np.linspace(-SPAN / 2, SPAN / 2, 4)
    with S.at(0, BASEH - .01, 0):
        S.box('brick', wide - .1, .02, SPAN, skip='bflrk')
        for s in (1, -1):
            with S.at(0, 0, 0, s * math.pi / 2):
                for x in X[1:-1]:
                    post(S, x, wide / 2, h, .14, pole_of(look))
                for a, b in zip(X, X[1:]):
                    a, b = max(a, -SPAN / 2 + .25), min(b, SPAN / 2 - .25)
                    sash(S, a, b, 0, h - .3, wide / 2 - .02, 'window', look)
                    if not S.far:
                        with S.at((a + b) / 2, 0, wide / 2 - .20, math.pi):
                            sash(S, -(b - a) / 2, (b - a) / 2, 0, h - .3, 0, 'window', look)
                    S.box('timber', b - a, .3, .24, ((a + b) / 2, h - .3, wide / 2 - .11), color=WOODS['绿'][2], skip='tlr')
                S.block(0, wide / 2 - .1, SPAN - .4, .3, h)
                strip(S, -SPAN / 2 + .2, SPAN / 2 - .2, wide / 2 + .02, h, 0)
        S.box('q-lacquer', wide, .05, SPAN - .3, (0, h - .03, 0), color=0x4d3a2a, skip='tlrkf')
        with S.at(0, h + .22, 0, math.pi / 2):
            juan(S, SPAN - 1.9, wide, 'xuan', .7, run=True, step=.33)


PORCH = (3, 11.4, 4.0, 3.55)  # 抱厦：几间、宽、深、柱高


def annex(S, open_=False, size=PORCH):
    """抱厦：原点在它自己的正中，朝 +z；背后贴着大殿的廊柱。open_ 是四面敞着的，人能从里头穿过去。"""
    n, w, d, h = size
    if not open_:
        S.o = S.o + Y(S.a) @ A(0, 0, 0)
        wing(S, n, w, d, h, BASEH, '红绿步', 0)
        return
    look = '红绿步'
    X, pole = bays(w, n, 1.12), pole_of(look)
    S.box('brick', w + 1.2, BASEH - .16, d + .55, (0, 0, .2), skip='tb')
    S.box('lime', w + 1.3, .14, d + .6, (0, BASEH - .155, .2), color=BASE, skip='b')
    S.block(0, .2, w + 1.3, d + .6, BASEH - .015)
    with S.at(0, BASEH - .015, 0):
        for x in X:
            post(S, x, d / 2, h, .17, pole)
            S.block(x, d / 2, .34, .34, h)
        for i in range(n):
            a, b = X[i] + .17, X[i + 1] - .17
            fringe(S, (a, d / 2), (b, d / 2), h - .42)
            if i != n // 2:
                low_rail(S, (a, d / 2), (b, d / 2))
        beams(S, X, d / 2, h, 0, .62, small=False, over=.10)
        for s in (1, -1):
            post(S, s * w / 2, -d / 2 + .8, h, .17, pole)
            a, b = ((s * w / 2, d / 2 - .17), (s * w / 2, -d / 2 + 1.0))[::s]
            low_rail(S, a, b)
            fringe(S, a, b, h - .42)
            beams(S, np.array([-d / 2, d / 2]), w / 2, h, s * math.pi / 2, .62, small=False, over=.10)
        S.box('q-lacquer', w, .05, d, (0, h - .04, 0), color=0x4d3a2a, skip='tlrkf')
        S.box('q-paint', w, .28, d, (0, h, 0), skip='tb')
        with S.at(0, h + .34, 0):
            juan(S, w, d, 'xie', h * .30, gable='white', gcolor=CREAM)


def sign(S, words, y, z, high=.85):
    """单做的匾：摆在和房子同一个点上，挂在前檐枋子前头。"""
    plaque(S, words, y, z, high, flat=True)


HANG = {'五': (BASEH + FIVE['h'] - 1.0, FIVE['d'] / 2 + .16), '七': (BASEH + SEVEN['h'] - 1.0, SEVEN['d'] / 2 + .16), '三': (BASEH + THREE['h'] - .95, THREE['d'] / 2 + .16), '门': (.60 + 4.2 - 1.0, 7.4 / 2 + .16)}


# ---------- 屋里 ----------
def furnish(S, kind):
    """屋里的陈设，摆法是示意。都让开正中前后门当中的走道两侧。"""
    with S.at(0, BASEH + .02, 0):
        if S.far:
            S.box('timber', 2.6, .9, 1.0, (0, 0, -.6), color=HUA)
            return
        if kind == '宝座':  # 迎晖殿：正殿，宝座、屏风、香几
            dais(S, -.75, 4.0, 2.2, .18)
            folds(S, -1.55, 3.4, 2.2, .18)
            with S.at(0, .192, -.75):
                throne(S)
            S.block(0, -.75, 2.1, 1.3, 1.2)
            for s in (1, -1):
                censer(S, s * 2.5, .5)
                table(S, s * 6.2, -2.4, 2.2, .5, .86, color=TAN)
                vase(S, s * 6.2, .86, -2.4, 1.1, (0x5d7f92, 0xb9c4bd)[s > 0])
                hanging(S, s * (FIVE['w'] / 2 - .27), 1.0, 0, 3.2, 2.2, -s * math.pi / 2)
        elif kind == '寝':  # 敷春堂：明间和东梢间各一座宝座床
            couch(S, 0, -.9, 2.8)
            folds(S, -1.65, 3.2, 2.1, 0, 3)
            couch(S, 7.2, -.9, 2.4, -math.pi / 2)
            for s in (1, -1):
                table(S, s * 2.4, -1.0, .8, .5, .84, color=TAN)
                vase(S, s * 2.4, .84, -1.0, 1.05, (0x5d7f92, 0xb65b4a)[s > 0])
                for z in (-.9, .9):
                    chair_(S, s * 4.6, z, -s * math.pi / 2)
                table(S, s * 4.6, 0, .5, .5, .76)
            shelf_(S, -8.4, -.6, 1.7, 1.95, math.pi / 2, 5)
            table(S, -6.8, .4, 1.5, .6, .82)
        else:  # 书屋：两头书架，当中长案
            table(S, 0, -.7, 2.2, .7, .84, color=TAN)
            chair_(S, 0, -1.4)
            book(S, -.7, .84, -.7, 5)
            book(S, .75, .84, -.65, 3, .3, 2)
            vase(S, .3, .84, -.8, .55, 0xb9c4bd)
            for s in (1, -1):
                for z in (-1.7, .1, 1.9):
                    shelf_(S, s * (FIVE['w'] / 2 - .5), z, 1.7, 2.1, -s * math.pi / 2, int(9 + s + z * 3))
                for x in (4.6, 6.6):
                    shelf_(S, s * x, -2.35, 1.7, 2.1, 0, int(20 + s + x))
                table(S, s * 5.6, .7, 1.5, .62, .82)
                chair_(S, s * 5.6, 0)
                book(S, s * 5.3, .82, .7, 4, 0, 3)


# ---------- 戏台 ----------
def stage(S):
    """戏台：一层，三面敞开；台后五间扮戏房。朝 +z。单层、多大都是推测。"""
    H, w, d, h = 1.0, 9.6, 8.4, 4.3
    S.box('brick', w + .9, H - .16, d + .9, color=0xaeafa8, skip='tb')
    S.box('lime', w + 1.1, .16, d + 1.1, (0, H - .16, 0), color=BASE, skip='b')
    S.box('timber', w - .1, .02, d - .1, (0, H, 0), color=0x7d5a3c, skip='b')
    S.block(0, 0, w + 1.1, d + 1.1, H)
    X, Z = np.array([-w / 2, -w / 5.2, w / 5.2, w / 2]), np.array([-d / 2, 0, d / 2])
    with S.at(0, H, 0):
        for x in X:
            for z in ((d / 2, -d / 2) if abs(x) > w / 3 else (d / 2,)):
                post(S, x, z, h, .19)
                S.block(x, z, .38, .38, h)
        for s in (1, -1):
            post(S, s * w / 2, 0, h, .17)
        beams(S, X, d / 2, h, 0, .72, small=False, over=.10)
        for i in range(3):
            fringe(S, (X[i] + .19, d / 2), (X[i + 1] - .19, d / 2), h - .46)
        e = d / 2 + .36
        for a, b in (((-w / 2 - .36, e), (w / 2 + .36, e)), ((w / 2 + .36, e), (w / 2 + .36, -1.6)), ((-w / 2 - .36, -1.6), (-w / 2 - .36, e))):
            L, m = math.dist(a, b), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            t = -math.atan2(b[1] - a[1], b[0] - a[0])
            with S.at(m[0], 0, m[1], t):
                S.box('q-lacquer', L, .08, .10, (0, .52, 0))
                S.box('timber', L, .30, .04, (0, .14, 0), color=GREEN, skip='lr')
                for i in range(round(L / 1.2) + 1) if not S.far else (0, 1):
                    S.box('q-lacquer', .10, .66, .10, (-L / 2 + L * i / (round(L / 1.2) if not S.far else 1), 0, 0), skip='b')
                S.block(0, 0, L, .14, .6)
        for s in (1, -1):
            beams(S, np.array([-d / 2, 0, d / 2]), w / 2, h, s * math.pi / 2, .72, small=False, over=.10)
            fringe(S, (s * w / 2, d / 2 - .19), (s * w / 2, .17), h - .46)
            fringe(S, (s * w / 2, -.17), (s * w / 2, -d / 2 + .19), h - .46)
        # 台后的隔断：两个上下场门挂帘子，当中一块素绢屏
        z = -d / 2 + .1
        S.box('timber', w, h, .10, (0, 0, z), color=0x8c2f20, skip='tblrk')
        S.box('tint', 3.6, 2.5, .05, (0, .6, z + .05), color=SJ2.SILK, skip='k')
        S.box('q-gilt', 3.8, .08, .07, (0, 3.1, z + .05), skip='k')
        S.box('q-gilt', 3.8, .08, .07, (0, .52, z + .05), skip='k')
        for s in (1, -1):
            S.box('timber', 1.5, 2.6, .05, (s * 3.3, 0, z + .04), color=0x3d2116, skip='bk')
            for i in range(4 if not S.far else 1):
                k = 1.24 / (4 if not S.far else 1)
                S.box('tint', k - .02, 2.36, .05 + .03 * (i % 2), (s * 3.3 - .62 + k * (i + .5), .06, z + .07), color=(0x9c3b2c, 0x8c3226)[i % 2], skip='bk')
            S.box('q-gilt', 1.5, .06, .08, (s * 3.3, 2.5, z + .05), skip='k')
        S.block(0, z, w, .2, h)
        S.box('q-lacquer', w, .05, d, (0, h - .05, 0), color=0x4d3a2a if not S.far else None, skip='tlrkf')
        S.box('q-paint', w, .28, d, (0, h, 0), skip='tb')
        plaque(S, '慶樂升平', h - 1.02, d / 2 + .16, .9, flat=True)
        with S.at(0, h + .34, 0):
            juan(S, w, d, 'xie', 1.35, gable='white', gcolor=CREAM)
    for s in (1, -1):  # 台侧的小石阶
        with S.at(0, 0, -2.9, s * math.pi / 2):
            stairs(S, 0, w / 2 + .5, 1.5, H, 1.7, n=5, cheeks=True)
    with S.at(0, 0, -d / 2 - 3.6):  # 扮戏房
        lodge(S, 5, 16.4, 5.6, 3.5, top='ying', porch=.9, base=.5, look='红绿步', steps_=False)


# ---------- 正觉寺 ----------
def temple_gate(S):
    """山门：三间，砖墙，当中一个券洞，两边假窗。"""
    w, H, d, P, clear = 11.2, 3.9, 5.6, 2.7, 3.2
    S.box('lime', w + 1.4, .12, d + 1.6, color=BASE, skip='b')
    S.block(0, 0, w + 1.4, d + 1.6, .12)
    with S.at(0, .12, 0):
        archwall(S, w, H, d, P, clear, 'q-wall')
        for f in (0, math.pi):
            with S.at(0, 0, 0, f):
                for s in (1, -1):
                    S.box('lime', 1.7, 1.7, .10, (s * 3.6, 1.35, d / 2 + .01), color=BASE, skip='k')
                    S.box('timber', 1.4, 1.4, .06, (s * 3.6, 1.5, d / 2 + .08), color=0x5a2a20, skip='k')
                    for i in range(5) if not S.far else ():
                        S.box('lime', .05, 1.4, .05, (s * 3.6 + (i - 2) * .27, 1.5, d / 2 + .12), color=0xb9b4a6, skip='k')
        for s in (1, -1):  # 开着的红门
            S.box('timber', .08, 2.5, 1.2, (s * (P / 2 - .06), 0, -.9), color=RED, skip='b')
        X = bays(w, 3, 1.15)
        S.box('q-paint', w + .1, .5, d + .1, (0, H, 0), skip='tb')
        beams(S, X, d / 2 + .06, H + .52, 0, .62, small=False, over=.06)
        beams(S, X, d / 2 + .06, H + .52, math.pi, .62, small=False, over=.06)
        plaque(S, '正覺寺', H - .52, d / 2 + .10, .72, flat=True)
        with S.at(0, H + .84, 0):
            juan(S, w, d, 'xie', 1.2, gable='white', gcolor=CREAM)


def robe_folds(c, r0, r1, z0, z1, n=9, deep=.020, y=0.):
    """袍子上往下走的褶：一道道浅槽。"""
    for i in range(n):
        a = 2 * math.pi * (i + .5) / n
        c.cut(c.path([(math.sin(a) * r0, y - math.cos(a) * r0, z0), (math.sin(a + .08) * (r0 + r1) / 2 * 1.0, y - math.cos(a + .08) * (r0 + r1) / 2, (z0 + z1) / 2), (math.sin(a) * r1, y - math.cos(a) * r1, z1)], [deep * 1.5, deep, deep * .4], fine=3), .025)


# 坐像身上的斗篷，一圈一圈往上：高、半宽、往前多深、往后多深、褶子多深
MANTLE = ((.0, .72, .60, .42, .040), (.10, .80, .67, .45, .040), (.22, .77, .65, .44, .040), (.33, .62, .54, .39, .046), (.46, .47, .40, .33, .046), (.62, .415, .315, .29, .040), (.80, .425, .27, .27, .032), (.95, .43, .235, .25, .024), (1.04, .375, .20, .22, .014), (1.11, .27, .165, .185, .006), (1.17, .17, .140, .155, 0), (1.24, .135, .125, .135, 0))


# 站着的像披的长袍，也是从脖子罩到脚面
GOWN = ((.0, .40, .34, .30, .050), (.10, .385, .325, .29, .050), (.40, .33, .28, .25, .046), (.75, .285, .25, .22, .036), (1.0, .285, .27, .21, .026), (1.15, .30, .265, .21, .020), (1.32, .305, .20, .195, .012), (1.42, .25, .155, .17, .006), (1.49, .135, .115, .125, 0), (1.56, .105, .10, .105, 0))


def mantle(n, a0=0., a1=2 * math.pi, rows=(0, 99), out=1., cut=MANTLE):
    """整幅缎面斗篷：从脖子罩到膝下，有肩、有盘着的腿，褶子是一圈平缓的波纹。样子是示意。"""
    rows, seat = cut[rows[0]:rows[1]], .4 if cut is MANTLE else 0

    def wob(a, i):
        h, x, front, back, deep = rows[i]
        z = front if math.cos(a) > 0 else back
        p = 2.6 if h < seat else 2.2
        r = (abs(math.sin(a) / x) ** p + abs(math.cos(a) / z) ** p) ** (-1 / p)
        calm = min(1, abs(math.atan2(math.sin(a), math.cos(a))) / .5)  # 正前面对襟处平
        return r / x * out * (1 + deep * calm * (.7 * math.cos(15 * a + 1.1 * math.sin(2 * a + h * 2)) + .3 * math.cos(26 * a + h * 3)))
    return Part().lathe([(x, h) for h, x, *_ in rows], n, a0, a1, wob=wob)


def head_clay():
    """坐像露在斗篷外面的头颈，只做大形。"""
    c = Clay((-.26, -.28, 1.14), (.26, .28, 1.86), .0115)
    c.join(c.path([(0, .02, 1.16), (0, .0, 1.32)], [.100, .095]), .03)
    c.join(c.egg((0, -.02, 1.43), (.160, .175, .205)), .02)
    for s in (1, -1):
        c.join(c.egg((s * .160, .0, 1.39), (.026, .043, .082)), .01)
    c.join(c.egg((0, .02, 1.56), (.168, .178, .105)), .012)
    c.join(c.path([(0, .02, 1.62), (0, .02, 1.74)], [.085, .055]), .02)
    return c.mesh('坐像头', smooth=2)


def sitter(S, at, k, cloth=0xa8382a):
    """一尊披斗篷的坐像：头颈贴金，斗篷是缎子，对襟和领口镶金边。"""
    S.put('q-gilt', Y_.clay_part('坐像头', 60 if S.far else 1500, head_clay), at, scale=(k, k, k))
    S.put('tint', mantle(12 if S.far else 84), at, scale=(k, k, k), color=cloth)
    if not S.far:
        for s in (1, -1):
            S.put('q-gilt', mantle(1, min(s * .05, s * .17), max(s * .05, s * .17), out=1.015), at, scale=(k, k, k))
        S.put('q-gilt', mantle(28, rows=(9, 12), out=1.05), at, scale=(k, k, k))


def stander(S, at, k, cloth):
    """站着的像：贴金的头，长袍，对襟和领口镶金边。"""
    S.put('q-gilt', Y_.clay_part('坐像头', 60 if S.far else 1500, head_clay), (at[0], at[1] + .70 * k, at[2]), scale=(.72 * k, .72 * k, .72 * k))
    S.put('tint', mantle(10 if S.far else 72, cut=GOWN), at, scale=(k, k, k), color=cloth)
    if not S.far:
        for s in (1, -1):
            S.put('q-gilt', mantle(1, min(s * .06, s * .20), max(s * .06, s * .20), out=1.02, cut=GOWN), at, scale=(k, k, k))
        S.put('q-gilt', mantle(24, rows=(8, 10), out=1.07, cut=GOWN), at, scale=(k, k, k))


def crown_clay():
    """花冠：一圈五片冠叶。"""
    c = Clay((-.30, -.32, 1.45), (.30, .32, 1.95), .012)
    ring = [(.185 * math.sin(a), -.195 * math.cos(a), 1.545) for a in np.linspace(0, 2 * math.pi, 25)]
    c.join(c.path(ring, [.022] * 25))
    for i in range(5):
        a = (i - 2) * .62
        c.join(c.path([(.19 * math.sin(a), -.20 * math.cos(a), 1.55), (.215 * math.sin(a), -.225 * math.cos(a), 1.67), (.20 * math.sin(a), -.21 * math.cos(a), 1.80 - abs(i - 2) * .03)], [.050, .046, .010], fine=4), .010)
    return c.mesh('冠', smooth=1)


def standing_clay(up=False):
    """站着、穿长袍宽袖的像。up：两手高举过头，托着盘子。高约 1.85。"""
    c = Clay((-.66, -.46, -.02), (.66, .46, 2.26), .0145)
    c.join(c.path([(0, 0, .02), (0, 0, .42), (0, 0, .92), (0, 0, 1.22), (0, 0, 1.46)], [.37, .31, .245, .235, .20], (1.05, .85, 1), fine=5))
    robe_folds(c, .355, .235, .02, .86)
    c.join(c.path([(-.20, 0, 1.46), (0, .01, 1.51), (.20, 0, 1.46)], [.115, .12, .115], fine=3), .04)
    c.join(c.path([(.0, -.215, 1.06), (.015, -.255, .80), (.0, -.300, .40)], [.050, .046, .040], (1.2, .5, 1), fine=4), .01)  # 垂带
    belt = [(.252 * math.sin(a), -.212 * math.cos(a), 1.08) for a in np.linspace(0, 2 * math.pi, 25)]
    c.join(c.path(belt, [.030] * 25), .008)
    for s in (1, -1):
        c.join(c.path([(s * .15, -.12, 1.52), (s * .04, -.215, 1.34), (-s * .04, -.225, 1.18)], [.030, .032, .026], fine=4), .010)
        if up:
            c.join(c.path([(s * .23, 0, 1.46), (s * .40, -.04, 1.60), (s * .30, -.05, 1.98)], [.105, .095, .062], fine=5), .03)
            c.join(c.path([(s * .37, -.03, 1.62), (s * .46, .02, 1.40), (s * .47, .05, 1.14)], [.095, .120, .060], (.55, 1, 1), fine=5), .03)
            c.join(c.egg((s * .28, -.05, 2.05), (.060, .075, .055)), .02)
        else:
            c.join(c.path([(s * .23, 0, 1.45), (s * .33, -.03, 1.18), (s * .09, -.27, 1.14)], [.110, .110, .075], fine=5), .03)
            c.join(c.path([(s * .22, -.18, 1.12), (s * .25, -.18, .92), (s * .24, -.15, .70)], [.095, .110, .055], (.6, 1, 1), fine=4), .03)
    c.join(c.path([(0, 0, 1.52), (0, -.01, 1.62)], [.075, .070]), .02)
    c.join(c.egg((0, -.015, 1.73), (.110, .125, .140)), .015)
    c.join(c.egg((0, .015, 1.79), (.120, .130, .095)), .010)
    c.join(c.path([(0, .02, 1.85), (0, .02, 1.94)], [.058, .040]), .012)
    return c.mesh('立像', smooth=2)


def steed_clay():
    """站着的青狮，脸朝 -y。背高约 1.25。"""
    c = Clay((-.62, -1.55, -.02), (.62, 1.45, 1.95), .0175)
    c.join(c.path([(0, .78, .98), (0, .10, .92), (0, -.62, 1.04)], [.36, .35, .39], fine=4))
    for s in (1, -1):
        c.join(c.path([(s * .23, .80, .86), (s * .27, .92, .46), (s * .25, .78, .10)], [.22, .13, .11], fine=4), .05)
        c.join(c.path([(s * .23, -.66, .86), (s * .25, -.72, .46), (s * .25, -.70, .10)], [.21, .135, .11], fine=4), .05)
        for y in (.70, -.78):
            c.join(c.egg((s * .25, y, .085), (.145, .19, .09)), .03)
        c.join(c.egg((s * .085, -1.45, 1.325), (.105, .085, .085)), .02)  # 上唇两瓣
        c.join(c.egg((s * .30, -1.02, 1.72), (.085, .06, .12)), .02)
    c.join(c.egg((0, -1.02, 1.40), (.35, .33, .34)), .08)
    c.join(c.egg((0, -1.30, 1.30), (.205, .20, .20)), .04)
    c.join(c.egg((0, -1.40, 1.135), (.125, .10, .055)), .02)  # 下巴
    c.join(c.egg((0, -1.50, 1.425), (.085, .055, .050)), .012)
    c.join(c.path([(0, -1.26, 1.60), (0, -1.46, 1.44)], [.075, .060], fine=3), .025)  # 鼻梁
    c.cut(c.egg((0, -1.44, 1.215), (.150, .13, .026)), .01)
    for s in (1, -1):
        c.cut(c.egg((s * .13, -1.28, 1.52), (.07, .06, .05)), .012)
        c.join(c.ball((s * .13, -1.25, 1.52), .058), .004)
    mid = np.array((0, -.92, 1.40))
    for ring, (tilt, n, r) in enumerate(((.55, 9, .125), (.95, 11, .13), (1.35, 11, .13))):
        for i in range(n):
            a = 2 * math.pi * (i + ring * .5) / n
            w = np.array((math.sin(a) * math.sin(tilt + .5), math.cos(tilt + .5) * -1.0, math.cos(a) * math.sin(tilt + .5)))
            c.join(c.ball(tuple(mid + w * np.array((.42, .40, .42))), r), .012)
    c.join(c.path([(0, 1.05, 1.10), (0, 1.26, 1.34), (0, 1.22, 1.66)], [.075, .070, .06], fine=4), .03)
    for s in (1, 0, -1):
        c.join(c.path([(0, 1.22, 1.60), (s * .13, 1.24, 1.76), (s * .10, 1.18, 1.90)], [.085, .080, .02], fine=3), .02)
    c.join(c.path([(-.32, -.62, 1.02), (0, -.72, .72), (.32, -.62, 1.02)], [.045, .055, .045], fine=4), .008)  # 胸带
    return c.mesh('青狮', smooth=2)


GOLDEN_ROBE = 0xc79a3a


def lotus_seat(S, r, h, color, paint='q-gilt', at=(0, 0, 0)):
    """仰莲座。"""
    S.put(paint, Part().lathe([(r * .78, 0), (r * .66, h * .28), (r * .70, h * .40), (r, h * .86), (r * .95, h), (0, h)], 8 if S.far else 20), at, color=color)
    if S.far:
        return
    petal = Part().lathe([(0, 0), (.5, .22), (.62, .5), (.42, .82), (0, 1)], 6, sz=.28)
    for i in range(12):
        a = 2 * math.pi * i / 12
        S.put(paint, petal, (at[0] + math.sin(a) * r * .88, at[1] + h * .22, at[2] + math.cos(a) * r * .88), Y(a), scale=(r * .40, h * .72, r * .40), color=color)


def halo(S, y, z, r, color=None):
    """背光：一块圆板，金边。"""
    n = 10 if S.far else 28
    S.put('tint', Part().lathe([(0, 0), (r, 0), (r, .06), (0, .06)], n), (0, y, z), spin('x', math.pi / 2), color=0x7d3a2a)
    if not S.far:
        S.put('q-gilt', Part().lathe([(r, -.01), (r + .07, -.01), (r + .07, .09), (r, .09)], n), (0, y, z), spin('x', math.pi / 2))


def sumeru(S, w, d, h, paint='q-marble', color=MARB, at=(0, 0, 0)):
    x, y, z = at
    for k, a, b in ((.16, 0, .14), (.06, .14, .26), (-.10, .26, .72), (.06, .72, .84), (.18, .84, 1.)):
        S.box(paint, w + k * 2, h * (b - a), d + k * 2, (x, y + h * a, z), color=color, skip='b' if a == 0 else '')


def three_sages(S):
    """三圣殿里的三尊坐像：木台、莲座、背光。是哪三尊没有细查，只做穿袍的大形。"""
    with S.at(0, BASEH + .02, -.95):
        sumeru(S, 11.6, 1.9, .95, 'lime', 0xa9563c)
        S.block(0, 0, 12., 2.3, 3.4)
        for x, k in ((0, 1.02), (-3.9, .92), (3.9, .92)):
            with S.at(x, .95, 0):
                lotus_seat(S, .92 * k, .42, None)
                sitter(S, (0, .40, .05), k)
                halo(S, .40 + 1.05 * k, -.55, 1.12 * k)
        table(S, 0, 1.75, 4.2, .6, .95, color=0x8c2f20)
        if not S.far:
            for x in (-1.5, 1.5):
                vase(S, x, .95, 1.75, .8, 0x5d7f92)
            S.put('pot', once(('qc', 'lu'), lambda: Part().lathe([(.10, 0), (.20, .08), (.22, .20), (.19, .22), (0, .16)], 14)), (0, .95, 1.75), color=0x8a6a35)


def niche(S):
    """天王殿里：一座垂着黄帘的木龛，不塑像。原来供的是什么、怎么摆，没有查到。"""
    with S.at(0, BASEH + .02, -.6):
        S.box('timber', 2.6, .85, 1.3, color=TAN, skip='b')
        S.box('timber', 2.3, 2.0, .08, (0, .85, -.55), color=TAN, skip='b')
        for a in (1, -1):
            S.box('q-lacquer', .13, 2.0, .13, (a * 1.1, .85, .48), skip='tb')
            S.box('timber', .08, 2.0, 1.0, (a * 1.14, .85, -.05), color=TAN, skip='tb')
            for i in range(4 if not S.far else 1):
                k = .92 / (4 if not S.far else 1)
                S.box('tint', k, 1.86, .04 + .03 * (i % 2), (a * (.10 + k * (i + .5)), .88, .42), color=(CLOTH, 0xb88b28)[i % 2], skip='tbk')
        S.box('q-gilt', 2.5, .12, 1.3, (0, 2.85, 0), skip='b')
        S.box('q-lacquer', 2.3, .26, .08, (0, 2.6, .50), skip='tb')
        S.block(0, 0, 2.6, 1.3, 3.0)
        table(S, 0, 1.25, 2.0, .5, .9, color=0x8c2f20)


def octa(r0, y0, r1, y1, n=8):
    t = math.pi / n
    return Part().lathe([(r0, y0), (r1, y1)], n, t, t + 2 * math.pi)


def wenshu_hall(S):
    """文殊亭：八角，两重檐，外头一圈廊子；屋里一直通到上层，好放下高大的像。"""
    n, t = 8, math.pi / 8
    c, q = math.cos(t), math.sin(t)
    R, r, base, h, up, h2 = 5.7, 4.25, .8, 4.2, 1.75, 1.75  # 廊柱、墙、台基、廊柱高、腰檐高、上层露出多高
    P = R + 1.25
    S.put('brick', octa(P, 0, P, base - .13)).put('lime', octa(P + .07, base - .14, P + .07, base), color=BASE).put('lime', octa(P + .07, base, 0, base), color=BASE)
    for i in range(4):
        S.block(0, 0, 2 * P * q + .1, 2 * P * c, base, 0, i * math.pi / 4)
    for i in (0, 4):
        with S.at(0, 0, 0, i * math.pi / 4):
            stairs(S, 0, P * c, 3.2, base, 1.5, cheeks=True, n=5)
    look = '红红锦'
    top = h + up + h2
    with S.at(0, base, 0):
        for i in range(n):
            with S.at(0, 0, 0, i * math.pi / 4):
                a, off, b, z = R * q, R * c, r * q, r * c
                post(S, a, off, h, .18)
                S.block(a, off, .36, .36, h)
                beams(S, np.array([-a, a]), off, h, 0, .64, small=False, over=.10)
                fringe(S, (-a + .18, off), (a - .18, off), h - .42)
                if i % 4:
                    low_rail(S, (-a + .18, off), (a - .18, off))
                    sash(S, -b, b, 0, h - .3, z, 'door' if i % 2 == 0 else 'window', look)
                    S.block(0, z - .1, 2 * b, .4, h)
                    S.box('white', 2 * b - .1, top, .04, (0, 0, z - .16), color=0xcfc7b4, skip='tblrf')
                else:  # 前后门：抱框、门头，两扇门开着贴在里头
                    for s in (1, -1):
                        S.box('timber', .62, h - .3, .20, (s * (b - .31), 0, z - .06), color=WOODS['红'][2], skip='b')
                        S.box('timber', .08, 2.9, 1.0, (s * (b - .66), 0, z - .66), color=WOODS['红'][2], skip='b')
                        S.block(s * (b - .31), z - .06, .62, .3, h)
                    S.box('timber', 2 * b, h - 3.2, .16, (0, 2.9, z - .06), color=WOODS['红'][2], skip='tlr')
                    S.box('white', 2 * b - .1, top - 3.2, .04, (0, 3.2, z - .16), color=0xcfc7b4, skip='tblrf')
                S.box('timber', 2 * b, .4, .10, (0, h - .3, z - .03), color=WOODS['红'][2], skip='tblrk')
                with S.at(0, h + up - .15, 0):  # 上层
                    S.box('q-lacquer', 2 * b, h2, .08, (0, 0, z - .06), skip='tbk')
                    if not S.far:
                        sash(S, -b + .1, b - .1, .05, h2 - .55, z, 'window', look, board=True)
                    beams(S, np.array([-b, b]), z, h2 + .1, 0, .58, small=False, over=.08)
        S.put('timber', octa(r + .1, 0, R - .1, 0), (0, h - .12, 0), color=0x8a6a4c)  # 廊子的顶
        S.put('white', octa(0, 0, r * .55, 0), (0, top - .5, 0), color=0x7f9a86).put('white', octa(r * .55, 0, r - .2, 0), (0, top - .5, 0), color=0x7f9a86)
        S.put('brick', octa(r, 0, 0, 0), (0, .02, 0), color=0x9a968c)
        with S.at(0, h + .04, 0):
            skirt(S, 8, R, r - .05, 1.15, up)
        with S.at(0, top + .02, 0):
            tent(S, 8, r, 3.0, 1.15)


def wenshu(S):
    """文殊骑青狮：汉白玉石台，两边狮奴和韦陀。照记载是木胎包金；只做大形。"""
    with S.at(0, .82, -.35):
        with S.at(0, 0, 0):
            sumeru(S, 2.7, 4.3, 1.05)
        S.block(0, 0, 3.0, 4.6, 6.)
        with S.at(0, 1.05, 0):
            k = 1.42
            S.put('pot', Y_.clay_part('青狮', 260 if S.far else 6800, steed_clay), (0, 0, 0), scale=(k, k, k), color=0x3f7480)
            S.box('tint', 1.12, .06, 1.15, (0, 1.30 * k, 0), color=0x8c2b22, skip='b')
            for s in (1, -1):
                S.box('tint', .05, .62, 1.05, (s * .56, 1.30 * k - .58, 0), color=0x8c2b22, skip='')
                S.box('q-gilt', .06, .06, 1.07, (s * .56, 1.30 * k - .60, 0), skip='')
            lotus_seat(S, .82, .34, None, at=(0, 1.33 * k, 0))
            y = 1.33 * k + .30
            sitter(S, (0, y, .02), 1.18, 0xb8862e)
            if not S.far:
                S.put('q-gilt', Y_.clay_part('冠', 1200, crown_clay), (0, y, .02), scale=(1.18, 1.18, 1.18))
            halo(S, y + 1.35, -.52, 1.05)
        for s, col in ((-1, 0x2f5570), (1, 0xa8382a)):
            sumeru(S, .95, .95, .7, at=(s * 2.25, 0, 1.2))
            stander(S, (s * 2.25, .7, 1.2), 1.12, col)
            S.block(s * 2.25, 1.2, 1.2, 1.2, 2.8)


# ---------- 仙人承露台 ----------
def dew_stand(S):
    """石高台，四面石栏，背后上去；台上圆的石雕须弥座，铜仙人两手托盘。朝 +z（摆的时候朝东）。"""
    w, H = 6.4, 2.4
    S.box('lime', w, H - .34, w, (0, 0, 0), color=STONE, skip='tb')
    if not S.far:  # 石缝
        for y in (.45, .9, 1.35, 1.8):
            for i in range(4):
                S.box('lime', w - .1, .03, .02, Y(i * math.pi / 2) @ A(0, y, w / 2), i * math.pi / 2, 0x8d897d, skip='k')
    S.box('lime', w + .3, .34, w + .3, (0, H - .34, 0), color=BASE, skip='')
    S.box('lime', w + .3, .36, w + .3, color=0xaaa598, skip='b')
    S.block(0, 0, w + .34, w + .34, H)
    e = w / 2 - .1
    for a, b in (((-e, e), (e, e)), ((e, e), (e, -e)), ((-e, -e), (-e, e)), ((-e, -e), (-1.05, -e)), ((1.05, -e), (e, -e))):
        rail(S, a, b, H, 'lime', 1.6, 'stone', color=BASE, high=.9)
    with S.at(0, 0, 0, math.pi):
        stairs(S, 0, w / 2 + .15, 1.9, H, 4.1, cheeks=True, n=14)
    with S.at(0, H, 0):
        n = 12 if S.far else 36
        prof = [(1.12, 0), (1.12, .16), (1.02, .20), (1.06, .30), (.80, .40), (.76, .44), (.76, .82), (.80, .86), (1.04, .98), (1.06, 1.08), (.98, 1.10), (.98, 1.20), (0, 1.20)]
        S.put('q-marble', Part().lathe(prof[::2] + [prof[-1]] if S.far else prof, n), color=MARB)
        if not S.far:
            leaf = Part().lathe([(0, 0), (.5, .25), (.55, .55), (0, 1)], 6, sz=.3)
            for i in range(16):
                a = 2 * math.pi * i / 16
                S.put('q-marble', leaf, (math.sin(a) * .88, .82, math.cos(a) * .88), Y(a), scale=(.32, .26, .32), color=MARB)
                S.put('q-marble', leaf, (math.sin(a) * .90, .18, math.cos(a) * .90), Y(a), scale=(.32, .24, .32), color=MARB)
        S.block(0, 0, 1.9, 1.9, 3.8)
        k = 1.12
        S.put('q-bronze', Y_.clay_part('承露仙人', 300 if S.far else 8600, lambda: standing_clay(True), standing_clay), (0, 1.20, 0), scale=(k, k, k))
        S.put('q-bronze', Part().lathe([(.10, 0), (.16, .03), (.40, .10), (.46, .16), (.43, .17), (.36, .13), (0, .08)], 10 if S.far else 28), (0, 1.20 + 2.09 * k, .055))


def bell_drum(S):
    """钟楼、鼓楼：方的两层小楼。"""
    house2(S, 1, 4.6, 4.6, 3.3, 2.6, .5, 'xie', '红红步')


if __name__ == '__main__':
    M = Marks('qichun', '绮春园第一批', 'ming')
    M.more = {'names': Q.NAMES}
    big = lambda w, h=7: ((w * .55, h * 1.05, w * 1.25), (0, h * .42, 0))
    side = lambda w, h=7: ((w * 1.2, h * .6, w * .45), (0, h * .42, 0))
    M.add('堂五', hall, [big(20, 9), side(20, 9), ((2.6, 2.4, 11), (-2, 2, 0), 26)], **FIVE)
    M.add('堂七', hall, [big(28, 9)], **SEVEN)
    M.add('堂三', hall, [big(14, 8)], look='红红锦', **THREE)
    M.add('踏宽', steps_, ((5, 4, 9), (0, .3, 0)), wide=10.8)
    M.add('踏窄', steps_, ((3, 3, 6), (0, .3, 0)), wide=4.6)
    M.add('穿堂', passage, [((13, 6, 7), (0, 2, 0)), ((.6, 2.4, 9), (0, 2, 0), 26)])
    M.add('抱厦', annex, [big(13, 7), ((8, 5, -12), (0, 2, 0))])
    M.add('敞抱厦', annex, [big(13, 7)], open_=True)
    M.add('宫门三', gatehouse, [big(15, 8)], n=3, w=12.4, d=7.4, h=4.2)
    M.add('影壁', SJ2.screen, big(24, 6), L=23., h=4.4)
    M.add('御桥', rainbow, [((7, 3.4, 13), (0, .4, 0))], L=13.4, wide=5.0, rise=1.3)
    for tail, words, at in (('绮春园', '綺春園', '门'), ('迎晖门', '迎暉門', '门'), ('迎晖殿', '迎暉殿', '五'), ('中和堂', '中和堂', '五'), ('敷春堂', '敷春堂', '五'), ('涵秋馆', '涵秋館', '七'), ('展诗应律', '展詩應律', '五'), ('四宜书屋', '四宜書屋', '五'), ('天王殿', '天王殿', '三'), ('三圣殿', '三聖殿', '七')):
        M.add('匾' + tail, sign, ((1, 4.2, 9), (0, 3.6, 4)), words=words, y=HANG[at][0], z=HANG[at][1])
    M.add('匾澄心堂', sign, ((1, 4.2, 9), (0, 3.6, 2)), words='澄心堂', y=BASEH + PORCH[3] - .95, z=PORCH[2] / 2 + .14)
    for kind in ('宝座', '寝', '书'):
        M.add('陈设' + kind, furnish, [((3, 4, 9), (0, 1.2, 0))], kind=kind)
    M.add('戏台', stage, [big(16, 10), side(16, 10), ((-14, 6, -18), (0, 2, -5))])
    M.add('山门', temple_gate, [big(13, 8)])
    M.add('三圣像', three_sages, [((3, 3.4, 11), (0, 2.2, 0))])
    M.add('帘龛', niche, [((2, 3, 6), (0, 1.8, 0))])
    M.add('文殊亭', wenshu_hall, [big(14, 11), ((1.4, 2.6, 10), (-.6, 3.0, 0), 24)])
    M.add('文殊像', wenshu, [((4.4, 4.2, 9), (0, 3.4, 0)), ((9, 4, 2), (0, 3.2, 0))])
    M.add('最上楼', longlou, [big(27, 11)], n=7, w=24.4, d=7.6, h1=3.6, h2=3.0, look='红红步')
    M.add('钟鼓楼', bell_drum, [big(7, 9)])
    M.add('承露台', dew_stand, [((6, 6, 12), (0, 2.8, 0)), ((2.4, 5.4, 5), (0, 4.6, 0))])
    M.add('方重亭', twotier, [big(11, 8)], r=3.5, h=3.3)
    M.add('敞厅', openhall, [big(14, 7)])
    M.add('垂花门', flowergate, [big(6, 5)])
    if 'join' in args():
        M.only = None
    M.save({})
