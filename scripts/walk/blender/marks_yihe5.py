"""清漪园（1790 年前后）那一步才有的件，写成 public/walk/marks/yihe-e.bin；两步都用的在前几份里。依据和网址全在 docs/颐和园/资料.md。
这些房子 1860 年烧掉以后没有照原样重建，留下的只有文字和几张老照片，所以**整份都是推测的大形**，只有几处要紧的特点有出处：
望蟾阁、文昌阁三层；香岩宗印之阁三层，当中一个大顶、四角四个小顶；须弥灵境九间、重檐歇山、约 47.7 米宽；宝华楼、法藏楼两层五间；石舫原来是中式舱楼；昙花阁平面像六角的星；治镜阁两重圆城、上面有楼；会波楼顶上有铜凤；罗汉堂平面像「田」字。
佛香阁这里做成四面、三重檐，是近年有文章看 1860 年以前的照片提出的一说；通行的说法是八面，光绪时照旧样重建。两说都写在说明里。
坐标同 marks_late_lib：x 东、y 上、z 南，正面朝 +z。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_yihe4 import *  # noqa: E402,F401,F403
from marks_yihe4 import _clip, stairs  # noqa: E402,F401
import marks_ymy_lib as Y_  # noqa: E402
from marks_changchun import shops  # noqa: E402
from marks_qichun import three_sages  # noqa: E402
from marks_sijing import WALLW, WOODS, sash  # noqa: E402
from marks_sijing3 import glaze  # noqa: E402

ROUND = ((0, 1), (math.pi / 2, 0), (math.pi, 1), (-math.pi / 2, 0))


def tall_house(S, floors, look='红红步', top='tent', rise=3.4, over=1.2, eave=1.2, rail=True, solid=True, open_=False):
    """一层比一层小的楼。floors：[(几间, 宽, 深, 高, 隔扇退进多少)]；每两层当中一圈腰檐、一圈平座栏杆。y=0 是底层地面，返回顶层檐口多高。"""
    y = 0.
    for k, (n, w, d, h, wall_) in enumerate(floors):
        with S.at(0, y, 0):
            storey(S, n, w, d, h, wall_, look, up=k > 0)
            if k and rail:
                for t, a, b in ((0, w, d), (math.pi / 2, d, w), (math.pi, w, d), (-math.pi / 2, d, w)):
                    with S.at(0, 0, 0, t):
                        balcony(S, (-a / 2 - .15, b / 2 + .15), (a / 2 + .15, b / 2 + .15), 0)
            S.box('q-lacquer', w - .2, .05, d - .2, (0, h - .05, 0), skip='tlrkf')
            S.box('q-paint', w, .22, d, (0, h, 0), skip='tb')
            if k + 1 < len(floors):
                nw, nd = floors[k + 1][1:3]
                inn = (min(w - nw, d - nd)) / 2 - .5
                e = eave * (1 - .1 * k)
                with S.at(0, h + .22, 0):
                    apron(S, w, d, inn, (inn + e) * .46, e)
                up = (inn + e) * .46 + .04
                S.box('q-lacquer', w - 2 * inn + .1, .22, d - 2 * inn + .1, (0, h + up, 0), skip='b')
                y += h + up + .22
            else:
                with S.at(0, h + .24, 0):
                    if top == 'tent':
                        tent(S, 4, w / math.sqrt(2), rise, over)
                    elif top == 'xie':
                        juan(S, w, d, 'xie', over, gable='white', gcolor=CREAM, step=.40)
                y += h
    if solid:
        S.block(0, 0, floors[0][1] - 2 * floors[0][4], floors[0][2] - 2 * floors[0][4], y + 2)
    return y


def yellow(fn):
    """换成黄琉璃瓦绿剪边（剪边只做在脊上）。"""
    return lambda S: redress(S, fn, glaze(YEL, GRN))


# ---------- 佛香阁（四面、三重檐一说） ----------
def tower4(S):
    B, w = 1.3, 19.
    seat(S, w, w, B)
    S.box('brick', w - .2, .02, w - .2, (0, B, 0), color=0x8f8c83, skip='blrfk')
    for t, _ in ROUND:
        with S.at(0, 0, 0, t):
            steps(S, 0, w / 2 + .16, 4.2, B, 2.3)
            fence(S, (-w / 2, w / 2 - .05), (-2.4, w / 2 - .05), B)
            fence(S, (2.4, w / 2 - .05), (w / 2, w / 2 - .05), B)
    with S.at(0, B, 0):
        y = []
        redress(S, lambda T: y.append(tall_house(T, [(5, 15.6, 15.6, 6.2, 1.9), (3, 11.8, 11.8, 5.6, 1.5), (3, 9.0, 9.0, 5.0, 1.2)], top='', eave=1.7)), glaze(YEL, GRN))
        top = y[0] + .24
        with S.at(0, top, 0):  # 四条脊的尖顶
            redress(S, lambda T: tent(T, 4, 9.0 / math.sqrt(2), 7.2, 1.7, top=False), glaze(YEL, GRN))
        S.put('q-gilt', Part().lathe([(.7, -.4), (.8, .2), (.45, .5), (.7, .9), (.72, 1.3), (.35, 1.8), (.42, 2.2), (.12, 2.8), (0, 3.2)], 8 if S.far else 20), (0, top + 7.2, 0))
        say('四面佛香阁高', round(B + top + 7.2 + 3.2, 1))


# ---------- 望蟾阁、文昌阁、石舫、昙花阁 ----------
def wangchan(S):
    """望蟾阁：和涵虚堂同一座石台，台上三层楼。"""
    S.box('lime', 19.4, .5, 13.4, color=BASE, skip='b')
    S.block(0, 0, 19.4, 13.4, .5)
    for t in (0, math.pi):
        with S.at(0, 0, 0, t):
            stairs(S, 0, 6.7, 4.4, .5, 1.05, n=3)
    with S.at(0, .5, 0):
        y = tall_house(S, [(5, 16.6, 10.8, 4.2, 1.4), (5, 13.6, 7.9, 3.6, 1.1), (3, 9.6, 5.4, 3.3, .9)], top='xie', over=1.1)
    say('望蟾阁檐口', round(y, 1))


def wenchang(S):
    """文昌阁城台上的三层楼，顶层攒尖。"""
    S.box('lime', 9.2, .35, 8.6, color=BASE, skip='b')
    with S.at(0, .35, 0):
        tall_house(S, [(3, 7.8, 7.2, 3.2, .8), (3, 5.9, 5.3, 2.8, .5), (1, 4.0, 4.0, 2.6, .3)], rise=2.5, over=1.0, eave=1.0, solid=False)


def chinese_cabin(S):
    """石舫上的中式舱楼：前舱敞轩、中舱一层、后舱两层，灰瓦卷棚，红柱绿窗。样子没有查到，照园林里画舫的常见样子做，是推测。"""
    pole = pole_of('红绿步')
    # 中舱
    for z0, z1, n, w, h in ((-1.6, 6.4, 4, 5.6, 2.9), (-12.4, -2.2, 3, 5.8, 3.0)):
        c, L = (z0 + z1) / 2, z1 - z0
        with S.at(0, 0, c, math.pi / 2):
            storey(S, n, L, w, h, 0., '红绿步')
            S.box('q-paint', L, .22, w, (0, h, 0), skip='tb')
            if z0 > -5:
                with S.at(0, h + .24, 0):
                    juan(S, L, w, 'xuan', .7, gable='white', gcolor=CREAM, step=.40)
            else:
                with S.at(0, h + .22, 0):
                    apron(S, L, w, .5, .62, .85)
                with S.at(0, h + .84, 0):
                    S.box('q-lacquer', L - .9, .2, w - .9, skip='b')
                    for t, a, b in ((0, L - 1.1, w - 1.1), (math.pi / 2, w - 1.1, L - 1.1), (math.pi, L - 1.1, w - 1.1), (-math.pi / 2, w - 1.1, L - 1.1)):
                        with S.at(0, 0, 0, t):
                            balcony(S, (-a / 2, b / 2), (a / 2, b / 2), .2)
                    with S.at(0, .2, 0):
                        storey(S, 3, L - 1.6, w - 1.6, 2.6, .5, '红绿步', up=True)
                        S.box('q-paint', L - 1.6, .2, w - 1.6, (0, 2.6, 0), skip='tb')
                        with S.at(0, 2.82, 0):
                            juan(S, L - 1.6, w - 1.6, 'xie', .9, gable='white', gcolor=CREAM, step=.40)
    # 前舱：四面敞着的轩
    with S.at(0, 0, 9.2):
        for x in (-2.2, 2.2):
            for z in (-1.9, 1.9):
                post(S, x, z, 2.7, .14, pole)
                S.block(x, z, .3, .3, 2.7)
        for t, _ in ROUND:
            with S.at(0, 0, 0, t):
                a, b = (2.2, 1.9) if t in (0, math.pi) else (1.9, 2.2)
                beams(S, np.array([-a, a]), b, 2.7, 0, .5, small=False, over=.08)
                fringe(S, (-a + .14, b), (a - .14, b), 2.36)
        with S.at(0, 2.94, 0):
            juan(S, 4.4, 3.8, 'xie', .85, gable='white', gcolor=CREAM, step=.40)


def star(S, r, y, k=.62):
    """六角星的十二个角，从正南的尖角起。"""
    return [((r if i % 2 == 0 else r * k) * math.sin(i * math.pi / 6), y, (r if i % 2 == 0 else r * k) * math.cos(i * math.pi / 6)) for i in range(12)]


def star_house(S):
    """昙花阁：平面像六角的星，三层。墙面、檐子都顺着星的十二条边折；比托 1860 年拍过它，可照片到底拍的是哪座还有争论，各层大小是推测。"""
    S.put('lime', Part().lathe([(11.4, 0), (11.4, .86)], 6), color=0xb7b2a4)
    S.put('lime', Part().lathe([(11.6, .86), (11.6, 1.0), (0, 1.0)], 6), color=BASE)
    S.block(0, 0, 19.4, 17.6, 1.0)
    for i in range(0, 6):
        with S.at(0, 0, 0, i * math.pi / 3):
            if i in (0, 3):
                stairs(S, 0, 11.4 * math.cos(math.pi / 6), 3.4, 1.0, 1.9, n=6)
    y = 1.0
    rows = ((8.6, 4.4), (6.7, 3.7), (4.9, 3.3))
    for j, (r, h) in enumerate(rows):
        P, inner = star(S, r, 0), star(S, r - 1.0, 0)
        for i in range(12):
            a, b = np.array(P[i]), np.array(P[(i + 1) % 12])
            L, t = math.dist(a, b), -math.atan2(b[2] - a[2], b[0] - a[0])
            t += math.pi  # 从正南往东绕，行进方向的左手是外面
            m = (a + b) / 2
            c, e = np.array(inner[i]), np.array(inner[(i + 1) % 12])
            with S.at(0, y, 0):
                post(S, a[0], a[2], h, .15, foot=j == 0)
                if j == 0:
                    S.block(a[0], a[2], .36, .36, h)
                with S.at(m[0], 0, m[2], t):
                    beams(S, np.array([-L / 2, L / 2]), 0, h, 0, .6, small=False, over=.08)
                    if not S.far:
                        fringe(S, (-L / 2 + .15, 0), (L / 2 - .15, 0), h - .42)
                    balcony(S, (-L / 2, .12), (L / 2, .12), 0) if j else None
                L2, m2 = math.dist(c, e), (c + e) / 2
                with S.at(m2[0], 0, m2[2], t):
                    sash(S, -L2 / 2, L2 / 2, 0, h - .1, 0, 'door' if i in (0, 5, 6, 11) and j == 0 else 'window', '红红步', board=j > 0)
        S.block(0, 0, 2 * r * .72, 2 * r * .72, y + h, y)
        # 一圈折着的檐子
        out = star(S, r + 1.5, y + h - .15)
        nxt = rows[j + 1][0] + .35 if j < 2 else .3
        back = star(S, nxt, y + h + (1.35 if j < 2 else 4.6), .62 if j < 2 else 1.)
        p, u, lanes_ = Part(), Part(), Part()
        for i in range(12):
            a, b, c, e = (np.array(q) for q in (out[i], out[(i + 1) % 12], back[(i + 1) % 12], back[i]))
            mid = lambda t, s: (a + (b - a) * s) * (1 - t) + (e + (c - e) * s) * t - np.array((0, math.sin(math.pi * t) * (.16 if j < 2 else .55), 0))
            ts = (0, 1) if S.far else (0, .35, .7, 1)
            for t0, t1 in zip(ts, ts[1:]):
                p.quad(mid(t0, 0), mid(t0, 1), mid(t1, 1), mid(t1, 0), [(s * math.dist(a, b) / 2.4, t * 1.2) for t, s in ((t0, 0), (t0, 1), (t1, 1), (t1, 0))])
            w0, w1 = np.array(P[i]) + (0, y + h, 0), np.array(P[(i + 1) % 12]) + (0, y + h, 0)
            u.quad(w0, w1, b - (0, .10, 0), a - (0, .10, 0))
            u.quad(a - (0, .14, 0), b - (0, .14, 0), b, a)
            if not S.far:
                n = max(2, round(math.dist(a, b) / .42))
                for q in range(n):
                    s = (q + .5) / n
                    for t0, t1 in zip(ts, ts[1:]):
                        v0, v1 = mid(t0, s), mid(t1, s)
                        lanes_.beam(tuple(v0 + (0, .03, 0)), tuple(v1 + (0, .03, 0)), .12, .09, skip='bfk')
            ridge_ = [mid(t, 0) + (0, .10, 0) for t in ts]
            if i % 2 == 0:
                for v0, v1 in zip(ridge_, ridge_[1:]):
                    lanes_.beam(tuple(v0), tuple(v1), .22, .26)
        S.put('tile', p).put('timber', u, color=GREEN)
        if lanes_.f:
            S.put('ridge', lanes_)
        S.put('timber', Part().face([tuple(np.array(q) * (1, 0, 1) + (0, y + h - .1, 0)) for q in star(S, r, 0)][::-1], [(0, 0)] * 12), color=0x3a6a63)
        y += h + (1.35 if j < 2 else 4.6)
    S.put('tint', Part().lathe([(.45, -.3), (.55, .1), (.3, .3), (.5, .7), (.45, 1.0), (.15, 1.3), (0, 1.8)], 8 if S.far else 16), (0, y, 0), color=0x9c8a5e)
    say('昙花阁高', round(y + 1.8, 1))


# ---------- 大报恩延寿寺 ----------
def hero_hall(S):
    """大雄宝殿：在后来排云殿的地方，七间，重檐，黄瓦。"""
    court_hall(S, 23.4, 14.6, 5.2, 7, 5, .62, wide=6.0, rest=lambda T, w, d, h: three_sages(T), kind='xie', eaves=2, over=1.8, inn=1.9, recess=1.8, rise=5.0, band=.5, dh=.66, step=.74, skin=YY, pin=.27)


def king_hall(S):
    """天王殿：寺的头一进，五间，前后穿过去。"""
    court_hall(S, 18.4, 9.0, 4.4, 5, 2, .5, wide=4.4, kind='xie', eaves=1, over=1.4, rise=3.8, dh=.5, step=.7, k=.88, skin=YY, pin=.22)


def treasure_hall(S):
    """多宝殿：重檐歇山，五间，在后来德晖殿的地方。"""
    court_hall(S, 18.0, 8.6, 4.0, 5, 3, .42, kind='xie', eaves=2, over=1.3, inn=1.4, recess=1.4, rise=3.0, band=.4, dh=.46, step=.72, k=.84, skin=YY, pin=.22)


def lohan(S):
    """罗汉堂：平面像「田」字，外圈四道、当中十字两道长房子，灰瓦。"""
    A_, w, h = 28., 5.0, 3.5
    S.box('lime', A_ + w + 1.2, .4, A_ + w + 1.2, color=BASE, skip='b')
    S.block(0, 0, A_ + w + 1.2, A_ + w + 1.2, .4)
    for t in (0, math.pi):
        with S.at(0, 0, 0, t):
            stairs(S, 0, (A_ + w + 1.2) / 2, 3., .4, .8, n=3)
    with S.at(0, .4, 0):
        for x, z, t, L in ((0, A_ / 2, 0, A_ + w), (0, -A_ / 2, math.pi, A_ + w), (A_ / 2, 0, math.pi / 2, A_ - w), (-A_ / 2, 0, -math.pi / 2, A_ - w), (0, 0, 0, A_ - w), (0, 0, math.pi / 2, A_ - w)):
            with S.at(x, 0, z, t):
                n = round(L / 3.2)
                X = np.linspace(-L / 2, L / 2, n + 1)
                for f in (0, math.pi):
                    with S.at(0, 0, 0, f):
                        for i, (a, b) in enumerate(zip(X, X[1:])):
                            if (f and abs(x) + abs(z) > 0) or abs((a + b) / 2) < w / 2 and abs(x) + abs(z) == 0:
                                continue
                            sash(S, a, b, 0, h - .1, w / 2, 'door' if i == n // 2 else 'window', '红绿步')
                            if not S.far:
                                S.box('timber', .2, h, .2, (a, 0, w / 2 + .04), color=0x7d2d22, skip='tb')
                        beams(S, X if not S.far else X[[0, -1]], w / 2, h, 0, .5, small=False, over=.08)
                        if f and abs(x) + abs(z) > 0:
                            S.box('brick', L, h, .3, (0, 0, w / 2 - .1), color=0xa9aaa4, skip='tb')
                S.block(0, 0, L, w, h)
                with S.at(0, h + .24, 0):
                    juan(S, L, w, 'xuan', .8, gable='white', gcolor=CREAM, step=.85)


# ---------- 后山大庙 ----------
def sumeru_hall(S):
    """须弥灵境：九间六进，重檐歇山，台基约 47.7 乘 29.4 米；瓦色照汉式正殿的常例用黄瓦，是推测。"""
    court_hall(S, 42.6, 24.4, 6.4, 9, 6, 1.2, wide=9., kind='xie', eaves=2, over=2.2, inn=2.4, rise=8.2, band=.7, dh=.85, step=1.1, k=1.15, skin=YG, pin=.36, lite=True, rest=lambda T, w, d, h: big_buddhas(T))


def big_buddhas(S):
    with S.at(0, 0, -4.):
        sumeru(S, 26., 3.4, 1.4, 'lime', 0xa9563c)
        S.block(0, 0, 26.4, 3.8, 4.6)
        for x in (-8.6, 0, 8.6):
            with S.at(x, 1.4, 0):
                lotus_seat(S, 1.35, .5, None)
                sitter(S, (0, .48, .05), 1.6, 0xa8752a)
                halo(S, 2.1, -.7, 1.6)
        table(S, 0, 3.0, 5.0, .8, 1.1, color=0x8c2f20)


def fragrant3(S):
    """香岩宗印之阁：三层，顶上当中一个大顶、四角四个小顶，像承德普宁寺的大乘之阁。"""
    seat(S, 21., 18.8, .9)
    for t in (0, math.pi):
        with S.at(0, 0, 0, t):
            stairs(S, 0, 9.55, 6., .9, 1.8, n=6)
    y = []
    with S.at(0, .9, 0):
        def whole(T):
            y.append(tall_house(T, [(5, 18.0, 15.6, 5.0, 1.5), (3, 15.6, 13.2, 4.2, 1.1), (3, 13.4, 11.0, 3.8, .9)], top='', eave=1.3, rail=not T.far))
            h = y[0] + .22
            with T.at(0, h, 0):
                apron(T, 13.4, 11.0, 2.9, 2.0, 1.3)
                for sx in (1, -1):
                    for sz in (1, -1):
                        with T.at(sx * 5.0, 1.0, sz * 3.9):
                            T.box('q-lacquer', 2.2, 1.5, 2.2, skip='tb')
                            with T.at(0, 1.5, 0):
                                if T.far:
                                    with T.at(0, 0, 0, math.pi / 4):
                                        T.put('tile', Part().lathe([(2.05, 0), (.05, 1.7)], 4))
                                else:
                                    T.far = True  # 四个小顶离地二十多米，瓦垄用贴图就够
                                    tent(T, 4, 2.2 / math.sqrt(2), 1.7, .7)
                                    T.far = False
                T.box('q-lacquer', 7.6, 2.0, 5.4, (0, 1.6, 0), skip='tb')
                T.box('q-paint', 7.7, .5, 5.5, (0, 3.2, 0), skip='tb')
                with T.at(0, 3.7, 0):
                    tent(T, 4, 6.4 / math.sqrt(2), 4.0, 1.2)
        redress(S, whole, glaze(YEL, GRN))
    say('香岩阁高', round(.9 + y[0] + 8.6, 1))


def island_whole(S, kind, color, seed=1):
    """完整的部洲：碉房上一座三间黄瓦庑殿顶的小殿。"""
    h = island(S, kind, color, False, seed)
    with S.at(0, h, 0):
        with_low = dict(kind='hip', eaves=1, over=.95, rise=1.9, dh=.32, step=.7, k=.6, skin=YY, pin=.15, solid=True, lite=True)
        qhall(S, 6.2, 3.9, 2.8, 3, 1, front='wd', back='r', side='r', **with_low)


def sun_moon(S):
    """日殿、月殿：石头台基、一层碉台，上面一座黄瓦庑殿顶的小殿。"""
    keep_block(S, 6.2, 5.6, 2.6, WASH, 1, True, 3, False, False)
    with S.at(0, 2.6, 0):
        qhall(S, 3.8, 3.0, 2.4, 1, 1, front='d', back='r', side='r', kind='hip', eaves=1, over=.8, rise=1.5, dh=.28, step=.6, k=.55, skin=YY, pin=.14, lite=True)


def side_tower(S):
    """宝华楼、法藏楼一类的配楼：两层五间，单檐歇山。"""
    redress(S, lambda T: house2(T, 5, 15.8, 6.6, 3.8, 3.2, .5, 'xie', '红红步'), glaze(YEL, GRN))


# ---------- 湖里 ----------
def jingming_whole(S):
    """景明楼：石台、当中一座两层楼、两头的廊子；两边小些的楼另做一件（jingming_side），分开摆，一件才不会太重。"""
    w, d, h = 20., 60., .75
    S.box('lime', w, h - .14, d, color=0xb7b2a4, skip='b')
    S.box('lime', w + .2, .14, d + .2, (0, h - .14, 0), color=BASE, skip='b')
    S.block(0, 0, w, d, h)
    for t in (0, math.pi):
        with S.at(0, 0, 0, t):
            stairs(S, 0, d / 2, 4., h, 1.6, n=5)
    with S.at(0, h - .3, 0, -math.pi / 2):
        house2(S, 5, 14.6, 8.0, 3.8, 3.2, .5)
        for s in (1, -1):
            for z in (-1.1, 1.1):  # 当中连着的廊子
                for x in (9.6, 12.4, 15.0):
                    post(S, s * x, z, 2.9, .13)
            with S.at(s * 12.3, 2.95, 0):
                S.box('q-paint', 6.4, .2, 2.3, skip='tb')
                with S.at(0, .22, 0):
                    juan(S, 6.4, 2.3, 'xuan', .6, gable='white', gcolor=CREAM, step=.5)


def jingming_side(S):
    """景明楼两边的小楼，立在 jingming_whole 的石台上。"""
    with S.at(0, .45, 0, -math.pi / 2):
        house2(S, 3, 9.4, 6.4, 3.4, 2.9, .5)


def mirror_city(S):
    """治镜阁：湖心两重圆城，上面三层楼，四面四座小亭。"""
    zhijing(S, True)
    with S.at(0, 5.8, 0):
        S.box('lime', 15., .5, 15., color=BASE, skip='b')
        with S.at(0, .5, 0):
            tall_house(S, [(3, 11.6, 11.6, 4.0, 1.3), (3, 9.0, 9.0, 3.5, 1.), (1, 6.6, 6.6, 3.2, .8)], rise=3.6, rail=False)
        S.block(0, 0, 15., 15., 6.)
    for i in range(4):
        with S.at(0, 6.4, 0, i * math.pi / 2):
            with S.at(0, 0, 15.6):
                S.box('q-lacquer', 3.2, 2.6, 2.2, skip='tb')
                with S.at(0, 2.6, 0):
                    if S.far:
                        with S.at(0, 0, 0, math.pi / 4):
                            S.put('tile', Part().lathe([(2.6, 0), (.05, 1.4)], 4))
                    else:
                        S.far = True
                        juan(S, 3.6, 2.4, 'xuan', .7, gable='white', gcolor=CREAM, step=.9)
                        S.far = False


def phoenix_tower(S):
    """凤凰墩上的会波楼：两层小楼，顶上一只镀金的铜凤（只做大形，说是会随风转）。"""
    house2(S, 3, 9.0, 7.0, 3.5, 3.0, .5)
    y = .5 + 3.5 + .22 + 3.0 + .34 + 2.5
    S.put('q-gilt', Part().lathe([(.30, -.4), (.34, .1), (.08, .3), (.06, 1.1), (0, 1.15)], 10), (0, y, 0))
    b = Part().beam((-.5, 1.35, 0), (.35, 1.30, 0), .24, .30).beam((.30, 1.35, 0), (.62, 1.85, 0), .10, .12).beam((.58, 1.85, 0), (.82, 1.80, 0), .08, .08)
    for z in (.0, .12, -.12):
        b.beam((-.45, 1.40, z), (-1.35, 1.9 + abs(z), z * 2.4), .07, .10)
    for s in (1, -1):
        b.beam((0, 1.45, s * .1), (-.25, 1.95, s * .85), .34, .05)
    S.put('q-gilt', b, (0, y, 0))


def pole(S):
    """庙门前的旗杆：夹杆石、刷红的长木杆，顶上一颗铜球。"""
    S.box('lime', .9, 1.3, .7, color=0xc0bbad, skip='b')
    S.put('q-lacquer', Part().lathe([(.18, 0), (.09, 13.)], 6 if S.far else 10))
    S.put('q-gilt', Part().lathe([(0, 0), (.2, .12), (.2, .3), (0, .48)], 6 if S.far else 10), (0, 12.9, 0))
    S.block(0, 0, 1.0, .8, 6.)


def dull(fn):
    """远处的粗样换成不反光的瓦色：黄琉璃大平面背着太阳看会整片发白，像落了雪。"""
    def run(S, **k):
        back = fn(S, **k)
        if S.far:
            for key in [q for q in S.bag if q[0] == 'q-glaze']:
                S.bag.setdefault(('tint', key[1]), Part()).add(S.bag.pop(key))
        return back
    return run


if __name__ == '__main__':
    M = Y_.Marks('yihe-e', '清漪园', 'ming')
    big = lambda w, h=7: ((w * .55, h * 1.05, w * 1.25), (0, h * .42, 0))
    M.add('佛香阁方', dull(tower4), [((24, 16, 50), (0, 17, 0), 38), ((6, 4, 26), (0, 6, 0), 38)])
    M.add('望蟾阁', lambda S: hanxu(S, wangchan), [((28, 18, 46), (0, 9, 4), 38), ((-20, 14, -40), (0, 9, 0), 38)])
    M.add('文昌阁旧', lambda S: wenchang_gate(S, wenchang), big(24, 20))
    M.add('石舫旧', lambda S: stone_boat(S, chinese_cabin), [((26, 9, 24), (0, 4, 0), 38), ((-20, 10, -28), (0, 4, 0), 38)])
    M.add('昙花阁', star_house, [big(28, 18), ((3, 4, 24), (0, 6, 0), 34)])
    M.add('大雄宝殿', dull(hero_hall), big(34, 15))
    M.add('天王殿', dull(king_hall), big(24, 10))
    M.add('多宝殿', dull(treasure_hall), big(24, 12))
    M.add('罗汉堂', lohan, [((30, 24, 46), (0, 0, 0))])
    M.add('须弥灵境', dull(sumeru_hall), [((36, 18, 66), (0, 6, 0)), ((3, 4, 30), (0, 5, 0), 28)])
    M.add('香岩阁', dull(fragrant3), [((20, 12, 42), (0, 11, 0)), ((30, 34, 30), (0, 14, 0), 34)])
    M.add('部洲方', dull(island_whole), big(16, 11), kind='方', color=WASH, seed=4)
    M.add('部洲圆', dull(island_whole), big(16, 11), kind='圆', color=WASH, seed=5)
    M.add('部洲月', dull(island_whole), big(16, 11), kind='月', color=REDW, seed=6)
    M.add('部洲梯', dull(island_whole), big(16, 11), kind='梯', color=REDW, seed=7)
    M.add('碉台', watch_block, big(12, 9))
    M.add('日月殿', dull(sun_moon), big(12, 9))
    M.add('配楼', dull(side_tower), big(22, 11))
    M.add('铺面颐甲', shops, big(14, 6), signs=(), seed=0)
    M.add('铺面颐乙', shops, big(14, 6), signs=(), seed=4)
    M.add('景明旁', jingming_side, big(20, 12))
    M.add('景明楼旧', jingming_whole, [((40, 18, 60), (0, 3, 0))])
    M.add('治镜阁旧', mirror_city, [((50, 30, 80), (0, 6, 0), 38)])
    M.add('会波楼', phoenix_tower, big(15, 11))
    M.add('旗杆颐', pole, big(12, 13))
    M.add('宿云檐阁', west_gate, big(16, 15), top=lambda S: house2(S, 3, 6.4, 5.0, 2.8, 2.4, .2))
    M.add('东宫门旧', gate, [big(26, 10)], n=5, w=21.4, d=8.4, h=4.9, base=.45, words=None, k=.95, dh=.5, rise=3.4, over=1.6, skin=GREY, roll_=True)
    M.add('牌楼旧', pailou7, [big(14, 9)], widths=[3.4, 4.8, 3.4], words=None, back=None, high=5.4, skin=GREY)
    if 'join' in args():
        M.only = None
    M.save({})
