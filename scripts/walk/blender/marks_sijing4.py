"""圆明园四十景第四批：北边一带水田、书院九景要新做的房子。写成 public/walk/marks/sijing-d.bin，走近北边才下载（见 walk-sijing-bei.ts）。小殿、书斋、亭子、院墙用前两批的。
依据：《钦定日下旧闻考》卷八十一、八十二；1744 年《圆明园四十景图》里这九幅（只在网页上看过）；澹泊宁静、文源阁两处考古报道（2022、2025 年）。
田字殿 平面「田」字，33 间，每间 4.48 米见方，廊子深 1.28 米，台基高半米多，都是挖出来的；屋顶、门窗照画，高低是推测。
文源阁 上下各六间，见书；黑瓦绿边，有出土的瓦；宽深高是推测，西头窄一间放楼梯是照天一阁推的。
清音阁 三层大戏台，见 2024 年科技日报；每层多高多宽是推测。
坐石临流 八根石柱见 2000 年中国新闻社文章（柱子今天在中山公园）；重檐、瓦色是推测。
鱼跃鸢飞 四面各五间，见书；重檐方楼照画。舍卫城的城墙、城门、门楼照画，高低是推测。
草堂、渔屋、水车、铺面、水推的风扇都是示意。
坐标同 marks_late_lib：x 东、y 上、z 南，正面朝 +z。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import marks_sijing3 as SJ3  # noqa: E402
OLD_NAMES = list(SJ3.SJ2.BOARDS)
from marks_sijing3 import *  # noqa: E402,F401,F403
from marks_changchun import apron, shops, twotier  # noqa: E402
import marks_qing_lib as Q  # noqa: E402
from marks_sijing import pole_of, bays  # noqa: E402

SJ2, Y_ = SJ3.SJ2, SJ3.Y_
MINE = Path('D:/Projects/myProject/虹桥试做/圆明园/四批')
if MINE.exists():
    SJ3.kit.WORK = SJ3.buildings_lib.WORK = MINE
    Y_.KEEP = MINE / 'clay'
    Y_.KEEP.mkdir(exist_ok=True)
# 匾上的字接在第三批后面，前 24 条次序不能动：几份零件合用一张字帖
SJ2.BOARDS[:] = OLD_NAMES + ['澹泊寧靜', '映水蘭香', '水木明瑟', '濂溪樂處', '多稼如雲', '魚躍鳶飛', '西峰秀色', '坐石臨流', '文源閣', '汲古觀瀾', '同樂園', '清音閣', '舍衛城', '多寶閣', '壽國壽民', '仁慈殿', '普福宮', '香城', '金池', '珠林', '綢緞布匹', '古玩玉器', '香茶', '酒飯']
Q.NAMES[:] = SJ2.BOARDS  # 铺面招牌也从这张字帖上取
RED = 0x8c2f20


# ---------- 一面门窗 ----------
def face(S, walls, cols, zw, gap, h, look, go=(), rail_=True, up=False, board=False):
    """一面：柱子一排立在 zw+gap，门窗在 zw。go 是哪几间敞着门。最右一根柱子归下一面。"""
    inner, n = h - .46, len(walls) - 1
    for x in cols[:-1]:
        post(S, x, zw + gap, h, .15, pole_of(look), foot=not up)
        S.block(x, zw + gap, .3, .3, h)
    cut = [walls[0]]
    for i in range(n):
        a, b = walls[i], walls[i + 1]
        if i in go:
            if S.far:
                sash(S, a, b, 0, inner, zw, 'door', look)
            else:
                doorway(S, a, b, inner, zw, look, 1.8)
            cut += [(a + b) / 2 - .9, (a + b) / 2 + .9]
        else:
            sash(S, a, b, 0, inner, zw, 'window', look, board=board)
            if not S.far and not up:  # 窗下坎墙朝里的一面
                S.box('white', b - a, (inner - min(.62, inner * .16)) * .32, .03, ((a + b) / 2, 0, zw - .22), color=WALLW, skip='tblrf')
        S.box('timber', b - a, .46, .06, ((a + b) / 2, inner, zw), color=WOODS[look[1]][2], skip='tblrk')
        if not S.far and not up:
            S.box('timber', b - a, .16, .03, ((a + b) / 2, inner - min(.62, inner * .16) - .05, zw - .06), color=WOODS[look[1]][2], skip='lrf')
    cut.append(walls[-1])
    for a, b in zip(cut[::2], cut[1::2]):
        S.block((a + b) / 2, zw, b - a, .26, h)
    if gap > .3:
        for i, (a, b) in enumerate(zip(cols, cols[1:])):
            if not S.far:
                fringe(S, (a + .15, zw + gap), (b - .15, zw + gap), h - .34)
            if rail_ and i not in go:
                low_rail(S, (a + .15, zw + gap), (b - .15, zw + gap), look=look)
    beams(S, np.array(cols), zw + gap, h, 0, .5, small=False, over=.06)


# ---------- 澹泊宁静 ----------
def tian(S):
    """田字殿的半座：南边、东边两排和当中十字的半边。转半圈再摆一次就是整座。外圈七间见方，当中一个十字，围出四个小天井；四面正中敞着门，里头走得通。"""
    U_, C, T, h, look = 4.48, 1.28, .55, 3.3, '红绿步'
    H, P = 3.5 * U_, 3.5 * U_ + C
    ins, outs = U_ / 2 + C, 2.5 * U_ - C  # 天井的边（廊柱线）
    # 台基：外面一圈、当中十字，虎皮石不细做
    lay = [(0, (P + outs) / 2, 2 * P, P - outs), ((P + outs) / 2, 0, P - outs, 2 * outs), (outs / 2, 0, outs, 2 * ins), (0, (ins + outs) / 2, 2 * ins, outs - ins)]
    for x, z, w, d in lay:
        S.box('lime', w, .012, d, (x, T - .012, z), color=0xa9a499, skip='blrfk')
        S.block(x, z, w, d, T)
    e = P + .7
    for i in range(2):
        with S.at(0, 0, 0, i * math.pi / 2):
            S.box('brick', 2 * e, T - .12, .5, (0, 0, e - .25), color=0xa39c8c, skip='tbk')
            S.box('lime', 2 * e, .13, .76, (0, T - .13, e - .38), color=BASE, skip='b')
            S.block(0, e - .35, 2 * e, .7, T)
            stairs(S, 0, e, 3.2, T, 1.0, n=3)
    for a in (1,):
        for b in (1, -1):
            m = (ins + outs) / 2
            with S.at(a * m, 0, b * m):  # 天井
                S.box('brick', outs - ins, .02, outs - ins, (0, .04, 0), color=0x8f8c84, skip='blrfk')
                for i in range(4):
                    with S.at(0, 0, 0, i * math.pi / 2):
                        S.box('lime', outs - ins, T, .2, (0, 0, -(outs - ins) / 2 - .1), color=BASE, skip='blrtk')
    with S.at(0, T, 0):
        for x, z, w, d in ((0, 3 * U_, 7 * U_, U_), (3 * U_, 0, U_, 5 * U_), (1.25 * U_, 0, 2.5 * U_, U_), (0, 1.5 * U_, U_, 2 * U_)):  # 屋里铺方砖
            S.box('brick', w, .02, d, (x, 0, z), color=0x7d7a72, skip='blrfk')
        W = [(k - 3.5) * U_ for k in range(8)]
        K = [-P, *W[1:-1], P]
        for i in range(2):
            with S.at(0, 0, 0, i * math.pi / 2):
                face(S, W, K, H, C, h, look, go=(3,))
        for a in (1,):
            for b in (1, -1):
                with S.at(a * 1.5 * U_, 0, b * 1.5 * U_):
                    for i in range(4):
                        with S.at(0, 0, 0, i * math.pi / 2):
                            # 面朝天井当中：门窗在外圈，廊柱往天井里收一步
                            face(S, [-U_, 0, U_], [-U_ + C, 0, U_ - C], -U_, C, h, look, rail_=False)
        S.block(0, P / 2, 2 * P, P, h + .3, h)
        # 天花、檐下的板
        for x, z, w, d in lay:
            S.box('q-lacquer', w, .05, d, (x, h - .06, z), skip='tlrfk')
            if not S.far:
                S.box('white', w - .2, .04, d - .2, (x, h - .11, z), color=0xd9d2c0, skip='tlrfk')
        D_, y = U_ + 2 * C, h + .16
        with S.at(0, y, 3 * U_):
            juan(S, 2 * P - .1, D_, 'xie', .85, gable='white', gcolor=0xddd8cc, step=.46, rafters=False)
        with S.at(3 * U_, y, 0, math.pi / 2):
            juan(S, 6 * U_, D_, 'run', .85, step=.56, rafters=False, run=True)
        with S.at(1.5 * U_, y, 0):
            juan(S, 3 * U_, D_, 'run', .85, step=.56, rafters=False, run=True)
        with S.at(0, y, 1.5 * U_, math.pi / 2):
            juan(S, 3 * U_, D_, 'run', .85, step=.56, rafters=False, run=True)


def tian_in(S):
    """田字殿的匾和屋里：北面正中朝南的坐榻，两边书架、桌椅；东西两面只摆桌椅。"""
    U_, T, h = 4.48, .55, 3.3
    with S.at(0, T, 0):
        S.box('q-gilt', .1, .1, .02, (0, h - .3, 3.5 * U_ + 1.40), skip='k')
        board_(S, '澹泊寧靜', h - .72, 3.5 * U_ + 1.44, .56)
        with S.at(0, 0, -3 * U_):
            folds(S, -.45, 3.0, 2.0)  # 屏风往前摆，后头留出走道通北门
            couch(S, 0, .3, 2.4)
            if S.far:
                return
            for s in (1, -1):
                vase(S, s * 1.75, 0, .05, 1.2)
                shelf_(S, s * 5.6, -1.75, 1.7, 1.9, 0, 40 + s)
                table(S, s * 8.4, -1.2, 1.4, .6, .82)
                chair_(S, s * 8.4, -.4, math.pi)
        for s in (1, -1):
            table(S, s * 3 * U_, 5.6, .8, .8, .8)
            chair_(S, s * 3 * U_, 4.6)


# ---------- 剪边 ----------
def trimmed(S, fn, body, edge, z0, x0):
    """屋面用 body，檐口一圈（离正中前后超过 z0、左右超过 x0 的瓦）和屋脊用 edge。"""
    T = Q.Site(S.era, S.far)
    T.o, T.a = S.o, S.a
    back = fn(T)
    for (paint, color), part in T.bag.items():
        if paint not in ('tile', 'ridge'):
            S.bag.setdefault((paint, color), Part()).add(part)
            continue
        two, i = {body: Part(), edge: Part()}, 0
        for f in part.f:
            pts, uv = [part.v[k] for k in f], part.t[i:i + len(f)]
            i += len(f)
            m = np.mean([(abs(p[0]), abs(p[2])) for p in pts], axis=0)
            two[edge if paint == 'ridge' or m[1] > z0 or m[0] > x0 else body].face(pts, uv)
        for c, p in two.items():
            if p.f:
                S.bag.setdefault(('q-glaze', c), Part()).add(p)
    for key, at in T.__dict__.get('stamps', {}).items():
        S.__dict__.setdefault('stamps', {}).setdefault(key, []).extend(at)
    S.solid += T.solid
    S.lamps += T.lamps
    return back


# ---------- 文源阁 ----------
def room_book(S, w, d, h, porch, X):
    """阁下：一排排书架靠后墙，架上是一匣匣书；当中书桌、匾「汲古观澜」。书架的摆法是示意。"""
    back = -d / 2
    m = (X[3] + X[4]) / 2
    for i in (1, 2, 4, 5):
        c = (X[i] + X[i + 1]) / 2
        shelf_(S, c - .95, back + .45, 1.8, 2.3, 0, 50 + i)
        shelf_(S, c + .95, back + .45, 1.8, 2.3, 0, 60 + i)
        if i in (1, 5):
            shelf_(S, c, back + 2.7, 1.8, 2.3, 0, 70 + i)
    folds(S, back + .8, 3.0, 2.0)
    with S.at(m, 0, 0):
        table(S, 0, back + 2.6, 2.2, .8, .84, color=TAN)
        chair_(S, 0, back + 1.8)
        book(S, -.5, .84, back + 2.6, 4)
        board_(S, '汲古觀瀾', h - .95, back + .34, .5)
    for k in range(9):  # 西头一间的楼梯
        S.box('timber', 1.3, .06, .34, (X[0] + 1.0, .32 * (k + 1), d / 2 - porch - 1.0 - k * .30), color=0x6b4f38, skip='')
    S.block(X[0] + 1.0, .1, 1.5, 4.2, 1.6)


def library(S):
    w, d, h1, h2 = 23.4, 9.6, 3.9, 3.3
    keep = SJ2.bays
    x0 = [-w / 2, -w / 2 + 2.4]
    six = np.array(x0 + [x0[1] + (w - 2.4) / 5 * (k + 1) for k in range(5)])
    SJ2.bays = lambda *a: six
    try:
        trimmed(S, lambda T: SJ2.longlou(T, n=6, w=w, d=d, h1=h1, h2=h2, look='绿绿步', base=.7, terrace=5., room=room_book), 0x2b2d2e, 0x3f7350, d / 2 + .30, w / 2 + .35)
    finally:
        SJ2.bays = keep
    board_(S, '文源閣', .7 + h1 + .22 + h2 - .85, d / 2 + .22, .66, x=(six[3] + six[4]) / 2)


# ---------- 同乐园 ----------
def stage(S):
    """清音阁：三层大戏台，一层比一层收进去；下层三面敞着，后墙两个门，一个上场一个下场。"""
    w, T, h1, h2, h3 = 12.4, 1.1, 5.0, 4.0, 3.3
    S.box('brick', w + 2.2, T - .16, w + 2.2, color=0xa9a89f, skip='bt')
    S.box('lime', w + 2.4, .16, w + 2.4, (0, T - .16, 0), color=BASE, skip='b')
    S.block(0, 0, w + 2.4, w + 2.4, T)
    for s in (1, -1):
        with S.at(0, 0, 0, s * math.pi / 2):
            stairs(S, 2.6, w / 2 + 1.2, 2.0, T, 1.8, n=6)
    f = w / 2
    with S.at(0, T, 0):
        S.box('timber', w + 1.6, .03, w + 1.6, color=0x7a5a40, skip='b')
        X = bays(w, 3, 1.5)
        for i in range(4):
            with S.at(0, 0, 0, i * math.pi / 2):
                for x in X[:-1]:
                    post(S, x, f, h1, .2)
                    S.block(x, f, .4, .4, h1)
                beams(S, X, f, h1, 0, .8, small=True, over=.12)
                if not S.far:
                    for a, b in zip(X, X[1:]):
                        fringe(S, (a + .2, f), (b - .2, f), h1 - 1.0)
                e = f + .85
                if i == 0:
                    balcony(S, (-e, e), (e, e), 0)
                elif i != 2:  # 两边上台的台阶口让出来
                    balcony(S, (-e, e), (1.5, e), 0)
                    balcony(S, (3.7, e), (e, e), 0)
        # 后墙：两个挂帘子的门，当中一大幅画屏
        z = -f + 2.4
        S.box('q-lacquer', w, h1 - .5, .16, (0, 0, z), skip='tb')
        S.block(0, z - 1.0, w, 2.2, h1)
        S.box('tint', 4.6, 2.9, .05, (0, .5, z + .09), color=0xb9a56e, skip='k')
        S.box('q-gilt', 4.9, .12, .1, (0, 3.42, z + .08), skip='k')
        for s in (1, -1):
            S.box('tint', 1.5, 2.6, .06, (s * 4.2, 0, z + .09), color=(0x2f5a7a, 0x8c2b22)[s > 0], skip='k')
            S.box('q-gilt', 1.8, .3, .1, (s * 4.2, 2.65, z + .08), skip='k')
        if not S.far:  # 台上一桌二椅
            table(S, 0, z + 2.2, 1.5, .8, .86, color=0x9c2f22)
            for s in (1, -1):
                chair_(S, s * 1.5, z + 2.2, 0)
        S.box('q-lacquer', w, .08, w, (0, h1 - .1, 0), skip='tlrkf')
        S.box('q-paint', w, .2, w, (0, h1, 0), skip='tb')
        S.block(0, 0, w, w, h1 + 9, h1)
        with S.at(0, h1 + .2, 0):
            apron(S, w, w, .9, 1.0, 1.1)
        y, v = h1 + 1.15, w - 1.7
        S.box('q-lacquer', v + .9, .3, v + .9, (0, y, 0), skip='')
        for i in range(4):
            e = v / 2 + .42
            with S.at(0, 0, 0, i * math.pi / 2):
                balcony(S, (-e, e), (e, e), y + .3)
        with S.at(0, y + .3, 0):
            storey(S, 3, v, v, h2 - 1.2, .8, '红绿步', up=True)
            S.box('q-paint', v, .2, v, (0, h2 - 1.2, 0), skip='tb')
            with S.at(0, h2 - 1.0, 0):
                apron(S, v, v, .9, .95, 1.05)
        y, v = y + .3 + h2 - .1, v - 1.7
        S.box('q-lacquer', v + .9, .26, v + .9, (0, y, 0), skip='')
        for i in range(4):
            e = v / 2 + .42
            with S.at(0, 0, 0, i * math.pi / 2):
                balcony(S, (-e, e), (e, e), y + .26)
        with S.at(0, y + .26, 0):
            storey(S, 3, v, v, h3 - .6, .7, '红绿步', up=True)
            S.box('q-paint', v, .24, v, (0, h3 - .6, 0), skip='tb')
            with S.at(0, h3 - .3, 0):
                juan(S, v, v, 'xie', 1.15, gable='white', gcolor=0xddd8cc, rafters=False)
    board_(S, '清音閣', T + h1 - .95, f + .3, .8)


def room_xi(S, w, d, h, porch, X):
    """看戏楼下：正中坐榻朝着戏台，两边一排排椅子和茶几。"""
    back = -d / 2
    folds(S, back + .75, 4.0, 2.1)
    couch(S, 0, back + 1.5, 2.6)
    for s in (1, -1):
        for x in (3.4, 5.0, 6.6, 8.2):
            chair_(S, s * x, back + 1.3)
            chair_(S, s * x, back + 2.9)
        table(S, s * 9.6, back + 1.3, .5, .5, .8)
        vase(S, s * 9.6, .8, back + 1.3, .9)


# ---------- 舍卫城 ----------
WALL_H, WALL_D = 5.4, 3.4


def merlons(S, L, y, z):
    """一溜垛口：矮墙上一个个垛子。"""
    S.box('brick', L, .62, .36, (0, y, z), color=0x9c9a92, skip='b')
    if S.far:
        S.box('brick', L, .30, .36, (0, y + .62, z), color=0x9c9a92, skip='b')
        return
    n = round(L / 1.5)
    for i in range(n):
        x = -L / 2 + L * (i + .5) / n
        S.box('brick', L / n * .62, .62, .36, (x, y + .62, z), color=0xa3a199, skip='b')


def wall_(S, L):
    """城墙一段：灰砖，外面（+z）垛口，里面矮墙。"""
    S.box('lime', L, .5, WALL_D + .2, color=0xb2ada0, skip='blrt')
    S.box('brick', L, WALL_H, WALL_D, color=0x9d9b93, skip='blr')
    S.block(0, 0, L, WALL_D, WALL_H + .6)
    S.box('brick', L, .14, WALL_D + .16, (0, WALL_H - .5, 0), color=0xb0ada4, skip='lr')
    merlons(S, L, WALL_H, WALL_D / 2 - .18)
    S.box('brick', L, .7, .30, (0, WALL_H, -WALL_D / 2 + .15), color=0x9c9a92, skip='b')


def corner_(S):
    w = 6.6
    S.box('lime', w + .2, .5, w + .2, color=0xb2ada0, skip='bt')
    S.box('brick', w, WALL_H + .3, w, color=0x9d9b93, skip='b')
    S.block(0, 0, w, w, WALL_H + 1.5)
    S.box('brick', w + .16, .14, w + .16, (0, WALL_H - .4, 0), color=0xb0ada4, skip='')
    for i in range(4):
        with S.at(0, 0, 0, i * math.pi / 2):
            merlons(S, w, WALL_H + .3, w / 2 - .18)


def citygate(S):
    """城门：砖台当中一个拱门洞，上头三间门楼。"""
    L, D_, hole, spring, H = 16., 6.6, 1.9, 2.3, WALL_H + .5
    n = 6 if S.far else 16
    arch = [(-hole, 0), (-hole, spring)] + [(hole * math.sin(a), spring + hole * math.cos(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, n + 1)][1:-1] + [(hole, spring), (hole, 0)]
    for s in (1, -1):
        p = Part()
        for a, b in (((-L / 2, 0), (-hole, H)), ((hole, 0), (L / 2, H))):
            q = [(a[0], 0, D_ / 2), (b[0], 0, D_ / 2), (b[0], H, D_ / 2), (a[0], H, D_ / 2)]
            p.face(q, [(c[0], c[1]) for c in q])
        for (x0, y0), (x1, y1) in zip(arch[1:-1], arch[2:-1]):
            q = [(x0, y0, D_ / 2), (x1, y1, D_ / 2), (x1, H, D_ / 2), (x0, H, D_ / 2)]
            p.face(q, [(c[0], c[1]) for c in q])
        S.put('brick', p, turn=0 if s > 0 else math.pi, color=0x9d9b93)
        ring = Part()
        for (x0, y0), (x1, y1) in zip(arch, arch[1:]):
            ring.beam((x0 * 1.06, y0, D_ / 2), (x1 * 1.06, y1, D_ / 2), .12, .34)
        S.put('lime', ring, turn=0 if s > 0 else math.pi, color=BASE)
        S.box('brick', D_, H, .04, (s * (L / 2 - .02), 0, 0), math.pi / 2 * s, color=0x9d9b93, skip='tblrk')
        S.block(s * (L / 2 + hole) / 2, 0, L / 2 - hole, D_, H + .9)
    vault = Part()
    for (x0, y0), (x1, y1) in zip(arch, arch[1:]):
        vault.quad((x0, y0, D_ / 2), (x0, y0, -D_ / 2), (x1, y1, -D_ / 2), (x1, y1, D_ / 2))
    S.put('brick', vault, color=0x7d7a72)
    S.block(0, 0, 2 * hole, D_, H + .9, spring + hole)
    S.box('lime', 2 * hole, .03, D_ + .6, color=0xa9a499, skip='b')
    S.box('lime', L + .1, .2, D_ + .2, (0, H - .2, 0), color=0xb7b2a5, skip='')
    for s in (1, -1):  # 两扇红门，开着，贴着门洞
        S.box('q-lacquer', .12, 3.2, 1.7, (s * (hole - .1), .04, -1.4), skip='b')
        S.block(s * (hole - .1), -1.4, .14, 1.7, 3.2)
    merlons(S, L, H, D_ / 2 - .18)
    for s in (1, -1):
        S.box('brick', L / 2 - 1.2, .7, .3, (s * (L / 4 + .6), H, -D_ / 2 + .15), color=0x9c9a92, skip='b')
    with S.at(0, H, -.3):
        redress(S, lambda T: lodge(T, n=3, w=9.4, d=3.9, h=2.9, top='xie', porch=.9, base=.22, look='红红步', steps_=False), {'white': ('q-wall', None)})


def room_fo(S, w, d, h, porch, X):
    """佛殿里：大佛龛挂着帘子，前面供桌、香炉、花瓶，两边经架。不做佛像。"""
    back = -d / 2
    S.box('q-lacquer', 5.4, 1.0, 1.8, (0, 0, back + 1.3), skip='b')
    for x in (-2.5, -.85, .85, 2.5):
        S.box('q-gilt', .16, 2.3, .16, (x, 1.0, back + 2.0), skip='b')
    S.box('q-gilt', 5.5, .42, 1.8, (0, 3.2, back + 1.3), skip='')
    S.box('q-lacquer', 5.2, 2.2, .1, (0, 1.0, back + .5), skip='b')
    for x, c in ((-1.68, 0xb8862c), (0, 0x9c2f22), (1.68, 0xb8862c)):  # 帘子：几道褶
        for k in range(1 if S.far else 6):
            S.box('tint', .25, 2.15, .05, (x - .62 + k * .25, 1.02, back + 1.95 + (k % 2) * .04), color=c, skip='kb')
    S.block(0, back + 1.3, 5.5, 1.9, 3.4)
    table(S, 0, back + 3.1, 3.4, .7, .95, color=0x7a2f20)
    vase(S, -1.4, .95, back + 3.1, .8, 0xb9c4bd)
    vase(S, 1.4, .95, back + 3.1, .8, 0xb9c4bd)
    censer(S, 0, back + 4.2, 1.0)
    for s in (1, -1):
        shelf_(S, s * (w / 2 - 1.5), back + .45, 1.8, 2.1, 0, 80 + s)


def temple(S):
    redress(S, lambda T: lodge(T, n=5, w=17.2, d=9., h=4.0, porch=1.5, base=.7, look='红红步', room=room_fo), {'white': ('q-wall', None)})


# ---------- 水木明瑟 ----------
def room_fan(S):
    """水从屋里穿过去，推着水轮转，轮轴带动上头的风扇。书里只说引水推扇，机关的样子是示意。"""
    d = 7.2
    for s in (1, -1):
        S.box('lime', .22, .34, d + 1.8, (s * .75, .0, 0), color=0xb7b2a5, skip='b')
        S.block(s * .75, 0, .24, d + 1.8, .36)
    S.box('tint', 1.3, .02, d + 1.8, (0, .10, 0), color=0x4a6a70, skip='b')
    S.block(0, 0, 1.3, 1.6, 1.6)
    n = 6 if S.far else 10
    for k in range(n):  # 水轮
        a = 2 * math.pi * k / n
        S.put('timber', Part().box(.9, .62, .05, (0, .12, 0)), (0, .92, 0), turn=np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]), color=(0x6a4a30, 0x7a5a3c)[k % 2])
    S.box('timber', 2.6, .12, .12, (0, .86, 0), color=0x4f3c2f)
    for s in (1, -1):
        S.box('timber', .14, 1.0, .14, (s * 1.25, 0, 0), color=0x4f3c2f)
        S.box('timber', .12, 2.2, .12, (s * 1.7, 0, -.9), color=0x4f3c2f)
    S.box('timber', 3.5, .10, .10, (0, 2.1, -.9), color=0x4f3c2f)
    for x in (-1.0, 0, 1.0):  # 风扇：一根横轴上三组绸面扇叶
        for k in range(4 if S.far else 6):
            a = 2 * math.pi * k / 6 + x
            S.put('tint', Part().box(.52, .62, .02, (0, .06, 0)), (x, 2.15, -.9), turn=np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]), color=0xcfc6a8)


def shuimu(S):
    openhall(S, n=3, w=10.6, d=7.2, h=3.5, base=.5, look='绿绿步')
    with S.at(0, .5, 0):
        room_fan(S)
        if not S.far:
            for s in (1, -1):
                couch(S, s * 3.7, -1.6, 2.0)
                chair_(S, s * 3.6, 1.4, math.pi)
    board_(S, '水木明瑟', .5 + 3.5 - .72, 3.6 + .2, .56)


# ---------- 坐石临流 ----------
def eight(S):
    """兰亭：八根石柱，重檐八角攒尖；当中一座石碑，地面石板上凿着弯弯的水槽，流杯用。"""
    r, n, h, T = 3.7, 8, 3.2, .5
    c = math.cos(math.pi / 8)
    oct_ = lambda q: [(q * math.sin(math.pi / 8 + k * math.pi / 4), q * math.cos(math.pi / 8 + k * math.pi / 4)) for k in range(8)]
    for q, y0, y1, col in ((r + 1.0, 0, T, 0xb7b2a5),):
        P = oct_(q)
        S.put('lime', Part().face([(x, y1, z) for x, z in P], [(x, z) for x, z in P]), color=col)
        side = Part()
        for (x0, z0), (x1, z1) in zip(P, P[1:] + P[:1]):
            side.quad((x0, y0, z0), (x1, y0, z1), (x1, y1, z1), (x0, y1, z0))
        S.put('lime', side, color=BASE)
    for t in (0, math.pi / 4):
        S.block(0, 0, 2 * (r + 1) * c * .92, 2 * (r + 1) * c * .92, T, 0, t)
    stairs(S, 0, (r + 1.0) * c, 2.0, T, .9, n=3)
    with S.at(0, T, 0):
        for x, z in oct_(r):  # 石柱，每根朝外的一面刻着字，远看只是一行行浅痕
            S.put('lime', Part().lathe([(.21, 0), (.20, h)], 8), (x, 0, z), color=0xcfcabc)
            S.box('lime', .56, .22, .56, (x, 0, z), color=0xb7b2a5, skip='b')
            S.block(x, z, .42, .42, h)
        for k in range(8):
            with S.at(0, 0, 0, k * math.pi / 4):
                e = r * math.sin(math.pi / 8)
                beams(S, np.array([-e, e]), r * c, h, 0, .5, small=False, over=.06)
                if not S.far:
                    fringe(S, (-e + .2, r * c), (e - .2, r * c), h - .32)
        S.put('q-lacquer', Part().face([(x, h - .06, z) for x, z in oct_(r)[::-1]], [(0, 0)] * 8))
        r2 = r - 1.0
        with S.at(0, h + .06, 0):
            redress(S, lambda Z: skirt(Z, 8, r, r2, .75, .95), glaze(BLU, YEL))
        for k in range(8):
            with S.at(0, 0, 0, k * math.pi / 4):
                e = r2 * math.sin(math.pi / 8)
                S.box('q-lacquer', 2 * e, .5, .06, (0, h + .98, r2 * c - .05), skip='tbk')
                beams(S, np.array([-e, e]), r2 * c, h + 1.56, 0, .42, small=False, over=.05)
        with S.at(0, h + 1.6, 0):
            redress(S, lambda Z: tent(Z, 8, r2, 1.7, .8), glaze(BLU, YEL))
        S.block(0, 0, 2 * r, 2 * r, h + 1.6, h)
        # 碑
        S.box('lime', 1.7, .42, .8, (0, 0, -.6), color=0xb7b2a5, skip='b')
        S.box('lime', 1.3, 1.75, .26, (0, .42, -.6), color=0xc9c4b6, skip='b')
        S.box('lime', 1.46, .22, .34, (0, 2.17, -.6), color=0xb7b2a5, skip='')
        S.block(0, -.6, 1.7, .8, 2.3)
        if not S.far:  # 流杯的水槽
            pts = [np.array((1.9 * math.sin(t * 1.55), 1.95 - .22 * t)) for t in np.linspace(0, 8.6, 60)]
            way = [b - a for a, b in zip([pts[0], *pts[:-1]], [*pts[1:], pts[-1]])]  # 每一点取前后两段的中间方向，拐弯处不裂
            side = [np.array((-w[1], w[0])) / math.hypot(*w) * .075 for w in way]
            g = Part()
            for p, q, m, n in zip(pts, pts[1:], side, side[1:]):
                a, b, c, d = p + m, p - m, q - n, q + n
                quad = [(v[0], .012, v[1]) for v in (a, b, c, d)]
                up = np.cross(np.array(quad[1]) - quad[0], np.array(quad[2]) - quad[0])[1]
                g.quad(*(quad if up > 0 else quad[::-1]))
            S.put('tint', g, color=0x3f5a5e)
    board_(S, '坐石臨流', T + h - .70, r * c + .18, .46)


# ---------- 鱼跃鸢飞 ----------
def tower4(S):
    """四方的楼：每面五间，四面正中都敞着门；中间一圈腰檐，上层收进去三间，四角攒尖。"""
    w, T, h1, h2, look, gap = 15.6, .7, 3.9, 3.1, '红红步', 1.5
    plinth(S, w + 2.2, w + 2.2, T, wide=3.4)
    for t in (math.pi / 2, -math.pi / 2):
        with S.at(0, 0, 0, t):
            stairs(S, 0, w / 2 + 1.1, 3.4, T, 1.36, n=4)
    X = bays(w, 5, 1.15)
    H = w / 2 - gap
    Wl = X * (H / (w / 2))
    with S.at(0, T, 0):
        for i in range(4):
            with S.at(0, 0, 0, i * math.pi / 2):
                face(S, Wl, X, H, gap, h1, look, go=(2,))
        S.box('brick', 2 * H, .02, 2 * H, color=0x7d7a72, skip='blrfk')
        S.box('q-lacquer', w, .06, w, (0, h1 - .1, 0), skip='tlrkf')
        if not S.far:
            S.box('white', 2 * H - .1, .04, 2 * H - .1, (0, h1 - .5, 0), color=0xd9d2c0, skip='tlrkf')
            for a in (1, -1):
                for b in (1, -1):
                    post(S, a * 3.0, b * 3.0, h1 - .5, .18)
                    S.block(a * 3.0, b * 3.0, .4, .4, h1)
            folds(S, -1.6, 3.4, 2.1)
            couch(S, 0, -.7, 2.4)
            for s in (1, -1):
                table(S, s * 4.6, -4.6, 1.2, .5, .82)
                chair_(S, s * 4.6, 4.6, math.pi)
        S.box('q-paint', w, .2, w, (0, h1, 0), skip='tb')
        S.block(0, 0, w, w, h1 + 3, h1)
        with S.at(0, h1 + .2, 0):
            apron(S, w, w, 1.7, 1.45, 1.15)
        y, v = h1 + 1.62, 11.2
        S.box('q-lacquer', v + .8, .24, v + .8, (0, y, 0), skip='')
        for i in range(4):
            e = v / 2 + .38
            with S.at(0, 0, 0, i * math.pi / 2):
                balcony(S, (-e, e), (e, e), y + .24)
        with S.at(0, y + .24, 0):
            storey(S, 3, v, v, h2, 1.0, look, up=True)
            S.box('q-paint', v, .22, v, (0, h2, 0), skip='tb')
            with S.at(0, h2 + .22, 0):
                tent(S, 4, v / math.sqrt(2), 3.3, 1.15)
    board_(S, '魚躍鳶飛', T + h1 + 1.86 + h2 - .85, 11.2 / 2 + .2, .6)


# ---------- 书屋 ----------
def room_shu(S, w, d, h, porch, X):
    """乡间的书屋：靠墙书架，当中大案，几把椅子，墙上挂画。示意。"""
    back = -d / 2
    folds(S, back + .7, 3.2, 2.0)
    table(S, 0, back + 2.0, 2.4, .9, .84, color=TAN)
    chair_(S, 0, back + 1.25)
    book(S, -.6, .84, back + 2.0, 5)
    for s in (1, -1):
        shelf_(S, s * 3.6, back + .42, 1.7, 2.0, 0, 90 + s)
        shelf_(S, s * 5.5, back + .42, 1.7, 2.0, 0, 95 + s)
        hanging(S, s * (w / 2 - .24), 1.0, -porch / 2 - .3, 1.7, 2.0, -s * math.pi / 2)
        table(S, s * (w / 2 - .9), .4, .5, .5, .76)
        chair_(S, s * (w / 2 - .9), -.5, -s * math.pi / 2)
        chair_(S, s * (w / 2 - .9), 1.3, -s * math.pi / 2)


# ---------- 草屋 ----------
def thatch_(S, w, d, rise, over=.55, ends=.45, thick=.24, seed=0):
    """草顶：两坡鼓一点，檐口厚厚一层、毛毛糙糙，脊上压一道草把。y=0 在檐檩上。"""
    W, D_ = w / 2 + ends, d / 2 + over
    m, k = (4, 3) if S.far else (18, 7)
    rng = np.random.default_rng(seed)
    f = lambda t: -over * .55 + (rise + over * .55) * (t * 1.18 - .18 * t * t)
    jit = rng.uniform(-1, 1, (m + 1, k + 1, 2))
    p, lip = Part(), Part()
    for s in (1, -1):
        at = lambda i, j, y=0.: (s * (-W + 2 * W * i / m), f(j / k) + y + (.022 * jit[i, j, 0] if not S.far else 0), s * (D_ * (1 - j / k) + (.05 * jit[i, 0, 1] if j == 0 and not S.far else 0)))
        for i in range(m):
            for j in range(k):
                q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
                p.face(q, [(c[0], c[1] + abs(c[2])) for c in q])
            a, b = at(i, 0), at(i + 1, 0)
            lip.face([(a[0], a[1] - thick, a[2] - s * .10), (b[0], b[1] - thick, b[2] - s * .10), b, a], [(a[0], 0), (b[0], 0), (b[0], .3), (a[0], .3)])
            lip.face([(a[0], a[1] - thick, a[2] - s * .10), (s * (-W + 2 * W * i / m), rise - thick - .1, 0), (s * (-W + 2 * W * (i + 1) / m), rise - thick - .1, 0), (b[0], b[1] - thick, b[2] - s * .10)], [(0, 0), (0, 2), (.3, 2), (.3, 0)])
        for e in (0, m):  # 山面的草边
            for j in range(k):
                a, b = at(e, j), at(e, j + 1)
                q = [(a[0], a[1] - thick, a[2]), (b[0], b[1] - thick, b[2]), b, a]
                lip.face(q if (e == m) else q[::-1], [(0, 0), (.4, 0), (.4, .3), (0, .3)])
    S.put('thatch', p).put('thatch', lip, color=0xb9a888)
    n = 3 if S.far else 12
    for i in range(n):
        x = -W + 2 * W * (i + .5) / n
        S.box('thatch', 2 * W / n * .94, .20, .46, (x, f(1) - .06, 0), color=(0xcbbb98, 0xbcab88)[i % 2], skip='b')
    S.pitch(0, 0, 2 * W, 2 * D_, -.4, rise, -.4, W)


def hut(S, n=3, w=8.6, d=4.8, h=2.4, seed=3):
    """草屋：黄泥墙，草顶，木门木窗，门前一溜石板。"""
    dark = 0x5a4632
    S.box('lime', w + .7, .16, d + 1.3, (0, 0, .15), color=0x9a968b, skip='b')
    S.block(0, .15, w + .7, d + 1.3, .16)
    S.block(0, 0, w + .3, d, h)
    with S.at(0, .16, 0):
        X, f = bays(w - .3, n, 1.05), d / 2
        mud = 0xd0e4dc  # 泥墙贴图本身偏橙，这里往回调成土黄
        for s in (1, -1):
            S.box('earth', .34, h, d, (s * w / 2, 0, 0), color=mud, skip='tb')
            gab = Part().face([(s * (w / 2 + .17), h, s * d / 2), (s * (w / 2 + .17), h, -s * d / 2), (s * (w / 2 + .17), h + 1.45, 0)], [(0, 0), (d, 0), (d / 2, 1.5)])
            S.put('earth', gab, color=mud)
        S.box('earth', w, h, .3, (0, 0, .15 - f), color=mud, skip='tblrf')
        S.box('brick', w + .4, .42, d + .08, (0, 0, 0), color=0x9d998e, skip='bt')
        for x in X:
            S.put('timber', Part().lathe([(.085, 0), (.08, h)], 6 if S.far else 8), (x, 0, f), color=dark)
        S.box('timber', w, .16, .16, (0, h - .16, f), color=dark, skip='lr')
        for i in range(n):
            a, b = X[i] + .09, X[i + 1] - .09
            if i == n // 2:
                c = (a + b) / 2
                plank_door(S, c, f - .06, 1.2, 1.9)
                for s in (1, -1):
                    S.box('earth', (b - a) / 2 - .72, h - .16, .1, (c + s * ((b - a) / 4 + .36), 0, f - .1), color=mud, skip='tbk')
                S.box('earth', 1.44, h - .16 - 2.02, .1, (c, 2.02, f - .1), color=mud, skip='tbk')
                continue
            S.box('earth', b - a, .95, .14, ((a + b) / 2, 0, f - .1), color=mud, skip='bk')
            S.box('earth', b - a, h - .16 - 1.95, .14, ((a + b) / 2, 1.95, f - .1), color=mud, skip='tk')
            S.box('white', b - a, 1.0, .02, ((a + b) / 2, .95, f - .16), color=0xd8ceb2, skip='tblrk')
            if not S.far:
                for t in np.linspace(a + .12, b - .12, 9):
                    S.box('timber', .035, 1.0, .05, (t, .95, f - .10), color=dark, skip='tbk')
                S.box('timber', b - a, .06, .07, ((a + b) / 2, 1.42, f - .09), color=dark, skip='lrk')
        with S.at(0, h + .12, 0):
            thatch_(S, w, d, 1.55, seed=seed)
    if not S.far:  # 门边靠着的东西：木桶、竹匾
        S.put('timber', Part().lathe([(.20, 0), (.25, .46), (.22, .46), (.18, .06), (0, .06)], 12), (w / 2 - 1.0, .16, f + .42), color=0x7a5a3a)
        S.put('mat', Part().lathe([(.0, 0), (.42, .02), (.46, .08), (.44, .09), (0, .05)], 14), (-w / 2 + 1.1, .22, f + .2), turn=np.array([[1, 0, 0], [0, .28, -.96], [0, .96, .28]]).T, color=0xb9a27a)


def fisher(S):
    """水边的渔屋：后半截在岸上，前半截立在水里的木桩上，带一个小木台，竹竿上晾着渔网。"""
    dark, f = 0x5a4632, 3.4
    S.box('timber', 7.6, .12, 7.0, (0, .32, .1), color=0x8a7050, skip='')
    S.block(0, .1, 7.6, 7.0, .44, -1.3)
    for x in (-3.5, -1.2, 1.2, 3.5):
        for z in (0, 1.8, 3.4):
            S.put('timber', Part().lathe([(.10, 0), (.09, 1.7)], 6), (x, -1.35, z), color=dark)
    with S.at(0, .28, -1.0):
        hut(S, w=6.6, d=3.8, h=2.2, seed=8)
    if S.far:
        return
    for x in (-3.4, 3.4):
        S.put('timber', Part().beam((x, .4, 1.4), (x, 2.5, 1.4), .07, .07).beam((x, .4, 3.3), (x, 2.4, 3.3), .07, .07), color=0x9a8455)
    S.put('timber', Part().beam((3.4, 2.4, 1.2), (3.4, 2.3, 3.5), .06, .06), color=0x9a8455)
    net = Part()
    top, low = (lambda t: 2.35 - .22 * math.sin(math.pi * t)), (lambda t: 1.05 - .30 * math.sin(math.pi * t) + .08 * math.sin(9 * t))
    for i in range(17):
        t = i / 16
        net.beam((3.4, low(t), 1.4 + 1.9 * t), (3.4, top(t), 1.4 + 1.9 * t), .012, .012)
    for k in range(9):
        for i in range(8):
            t0, t1, q = i / 8, (i + 1) / 8, k / 8
            net.beam((3.4, low(t0) + (top(t0) - low(t0)) * q, 1.4 + 1.9 * t0), (3.4, low(t1) + (top(t1) - low(t1)) * q, 1.4 + 1.9 * t1), .012, .012)
    S.put('timber', net, color=0x6f6a52)
    S.put('mat', Part().lathe([(.24, 0), (.30, .22), (.20, .40), (.17, .40), (.26, .22), (0, .04)], 12), (-2.6, .45, 2.4), color=0xa8916a)  # 鱼篓


# ---------- 水车 ----------
def waterwheel(S):
    """龙骨水车：长木槽一头伸进水里，槽里一串刮板；岸上架着脚踏的横轴。车头在 +z 那头水里。"""
    wood, dark = 0x7f6244, 0x5a4632
    a, b = np.array((0, -.55, 3.4)), np.array((0, 1.0, -1.2))
    side = Part()
    for s in (1, -1):
        side.beam(a + (s * .22, .14, 0), b + (s * .22, .14, 0), .04, .34)
    side.beam(a + (0, -.02, 0), b + (0, -.02, 0), .46, .04)
    S.put('timber', side, color=wood)
    n = 8 if S.far else 22
    for k in range(n):
        p = a + (b - a) * (k + .5) / n
        S.box('timber', .36, .22, .03, (p[0], p[1] + .04, p[2]), color=0x9a7c56, skip='')
        if not S.far:
            S.box('timber', .30, .03, .10, (p[0], p[1] + .46, p[2]), color=0x9a7c56, skip='')
    for s in (1, -1):
        S.put('timber', Part().beam((s * .95, 0, -1.2), (s * .95, 2.2, -1.2), .11, .11).beam((s * .95, 0, -.2), (s * .95, 2.05, -1.1), .08, .08), color=dark)
        S.block(s * .95, -1.0, .2, .5, 2.2)
    S.put('timber', Part().beam((-1.1, 1.05, -1.2), (1.1, 1.05, -1.2), .15, .15).beam((-1.05, 2.15, -1.2), (1.05, 2.15, -1.2), .09, .09), color=dark)
    for x in (-.62, -.42, .42, .62):  # 踏脚的木桩
        for k in range(4):
            t = k * math.pi / 2 + x * 3
            S.put('timber', Part().beam((x, 1.05, -1.2), (x, 1.05 + .34 * math.cos(t), -1.2 + .34 * math.sin(t)), .06, .10), color=0x9a7c56)
    S.block(0, .6, .6, 5.6, .9, -1.0)


if __name__ == '__main__':
    M = Marks('sijing-d', '圆明园四十景：北边水田和书院', 'ming')
    M.more = {'names': SJ2.BOARDS}
    big = lambda w, h=7: ((w * .55, h * 1.05, w * 1.25), (0, h * .42, 0))
    side = lambda w, h=7: ((w * 1.2, h * .6, w * .45), (0, h * .42, 0))
    into = lambda d, h=1.7: ((0, h, d), (0, h * .9, 0))
    M.add('田字殿', tian, [((20, 24, 38), (0, 0, 0)), ((6, 2.4, 25), (0, 2.0, 10)), ((-9, 9, -14), (4, 0, 4))])
    M.add('田字里', tian_in, ((3, 2.6, -8), (0, 1.4, -14)))
    M.add('文源阁', library, [big(26, 11), into(6.4, 2.5)])
    M.add('清音阁', stage, [big(20, 15), ((3, 3.2, 17), (0, 4.0, 0))])
    M.add('看戏楼', SJ2.longlou, [big(24, 10), into(6., 2.2)], n=5, w=21.6, d=8.6, h1=3.8, h2=3.2, look='红绿步', room=room_xi)
    M.add('铺面甲', shops, big(14, 6), signs=('綢緞布匹', '香茶'), seed=3)
    M.add('铺面乙', shops, big(14, 6), signs=('古玩玉器', '酒飯'), seed=8)
    M.add('城墙短', wall_, big(30, 9), L=30.)
    M.add('城墙长', wall_, big(45, 12), L=45.)
    M.add('城角', corner_, big(10, 9))
    M.add('城门', citygate, [big(18, 11), ((1, 2, 13), (0, 2.4, 0))])
    M.add('佛殿', temple, [big(20), into(5.4, 2.4)])
    M.add('水木明瑟殿', shuimu, [big(13), ((2.5, 2.4, 7.5), (0, 1.6, 0))])
    M.add('兰亭', eight, [big(12, 8), ((1.5, 3.4, 7), (0, 1.2, 0))])
    M.add('鱼跃楼', tower4, [big(20, 12), into(8.4, 2.4)])
    M.add('敞殿九', lodge, [big(34, 10), into(6., 2.4)], n=9, w=31., d=10.6, h=4.4, porch=1.6, base=.8, look='红绿步', room=room_yuan)
    M.add('书屋五', lodge, [big(20), into(4.8, 2.2)], n=5, w=17., d=8.8, h=3.7, porch=1.5, base=.5, look='绿褐步', room=room_shu)
    M.add('草堂', hut, [big(10, 6), side(10, 5)])
    M.add('渔屋', fisher, [big(10, 6), ((9, 3.2, 6), (0, 1.2, 1))])
    M.add('水车', waterwheel, ((4.4, 2.6, 5.2), (0, .5, .8)))
    M.add('佛坊', pailou, big(11, 6), widths=[2.6, 4.2, 2.6], high=4.4, tile=0x6b706c)
    HALL9, SHU, FO = .8 + 4.4 - .84, .5 + 3.7 - .74, .7 + 4.0 - .78
    for part, words, y, z in (('匾濂溪', '濂溪樂處', HALL9, 5.52), ('匾映水', '映水蘭香', SHU, 4.62), ('匾多稼', '多稼如雲', SHU, 4.62), ('匾西峰', '西峰秀色', SHU, 4.62), ('匾同乐', '同樂園', .6 + 3.8 + .22 + 3.2 - .82, 4.52),
                              ('匾舍卫', '舍衛城', WALL_H - .62, 3.34), ('匾多宝', '多寶閣', WALL_H + .5 + .22 + 2.9 - .66, 1.86), ('匾寿国', '壽國壽民', FO, 4.72), ('匾仁慈', '仁慈殿', FO, 4.72), ('匾普福', '普福宮', FO, 4.72), ('匾香城', '香城', 4.07, .21), ('匾金池', '金池', 4.07, .21), ('匾珠林', '珠林', 4.07, .21)):
        M.add(part, SJ3.tablet, [], words=words, y=y, z=z, high=.72 if z < 1 or part == '匾舍卫' else .52 if part == '匾多宝' else .62)
    if 'join' in args():
        M.only = None
    M.save({})
