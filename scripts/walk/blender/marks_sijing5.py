"""圆明园四十景第五批（最后一批）：西北角五景要新做的房子。写成 public/walk/marks/sijing-e.bin，走近西北角才下载（见 walk-sijing-hai.ts）。小屋、亭子、院墙用前两批的。
依据：《钦定日下旧闻考》卷八十一；1744 年《圆明园四十景图》里这五幅（只在网页上看过）；华表、丹陛石、断桥残雪石坊的介绍见北京大学校史馆等网页（资料.md 第五批一节）。
安佑宫 九间、重檐、黄琉璃瓦、前有月台，见书和画；宽 35 米、深 14 米是推测。殿里只摆案、帷帐，不挂像。
安佑门 五间，见书；琉璃坊三个门洞、木牌坊三座、碑亭八角重檐，照画；都多大是推测。华表高约八米，照今天北京大学那一对的介绍。
月地云居 山门三间中拱门、两边拱窗，方形重檐前殿，都照画。日天琳宇 前后楼各七间、当中三间穿堂、斜的天桥、八角重檐灯亭、转角楼，见书和画。
汇芳书院 眉月轩弯屋平顶带栏杆，照画。断桥残雪石坊 今天只剩几块构件，整座的样子是推测。
桃花洞 书里只说有石洞，今人说高约三米半、宽三米、深八米、能行船；这里做宽到四米六，一边留一条石路好走人，是推测。
坐标同 marks_late_lib：x 东、y 上、z 南，正面朝 +z。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import marks_sijing4 as SJ4  # noqa: E402
from marks_sijing4 import *  # noqa: E402,F401,F403
from marks_changchun import arc_corridor, liulifang, openhall, YL, CREAM  # noqa: E402
from marks_changchun2 import archwall  # noqa: E402
from marks_sijing import skirt, tent, juan, balcony, corridor, storey, house2, wellhouse, wall_cap, strip, bays, pole_of  # noqa: E402
import marks_qing_lib as Q  # noqa: E402

SJ2, SJ3, Y_ = SJ4.SJ2, SJ4.SJ3, SJ4.Y_
MINE = Path('D:/Projects/myProject/虹桥试做/圆明园/五批')
if MINE.exists():
    SJ3.kit.WORK = SJ3.buildings_lib.WORK = MINE
    Y_.KEEP = MINE / 'clay'
    Y_.KEEP.mkdir(exist_ok=True)
# 这一份单用一张字帖：前几批那张四十八格已经写满。只用前四十格，最后两行网页里要画满文
SJ2.BOARDS[:] = ['安佑宮', '安佑門', '鴻慈永祜', '燕翼長詒', '羹牆愾慕', '雲日瞻依', '勳華式煥', '謨烈重光', '德配清寧', '功隆作述', '清淨地', '妙證無聲', '蓮花法藏', '極樂世界', '一天喜色', '瑞應宮', '仁應殿', '和感殿', '晏安殿', '抒藻軒', '涵遠齋', '桃花塢', '問津', '斷橋殘雪', '眉月軒', '翠照樓', '竹深荷淨', '楞嚴壇']
Q.NAMES[:] = SJ2.BOARDS
GOLDY = 0xc08528  # 黄琉璃
REDW = {'white': ('q-wall', None)}
YELLOW = {**REDW, **glaze(GOLDY, GOLDY)}
CURTAIN = (0xb8862c, 0xa87a24)


def shrine(S, z, w=3.4, d=1.2, h=2.7, top=None):
    """神龛、供案：红漆座、金柱、垂着黄帘，前面一张供桌一只香炉。不做像，不写假字。"""
    S.box('q-lacquer', w, .8, d, (0, 0, z), skip='b')
    k = max(3, round(w / 1.2))
    for i in range(k + 1):
        S.box('q-gilt', .12, h - 1.2, .12, (-w / 2 + .1 + (w - .2) * i / k, .8, z + d / 2 - .1), skip='b')
    S.box('q-gilt', w + .1, .36, d, (0, h - .4, z), skip='')
    S.box('q-lacquer', w - .1, h - 1.2, .08, (0, .8, z - d / 2 + .1), skip='b')
    n = 1 if S.far else 11
    for i in range(k):
        x0, x1 = -w / 2 + .16 + (w - .2) * i / k, -w / 2 + .04 + (w - .2) * (i + 1) / k
        for j in range(n):
            S.box('tint', (x1 - x0) / n, h - 1.24, .05, (x0 + (x1 - x0) * (j + .5) / n, .82, z + d / 2 - .18 + .05 * math.sin(j * 1.9)), color=CURTAIN[j % 2], skip='kb')
    S.block(0, z, w + .1, d, h)


# ---------- 鸿慈永祜 ----------
T = 1.5  # 大殿石台多高


def room_anyou(S, w, d, h, tall, recess):
    """安佑宫里：后半截一排三座黄帷帐，前头供案、香炉，两行柱子。书里说供着圣祖、世宗的画像，这里只垂帷帐，不做像。"""
    back = -d / 2
    S.box('brick', w - .5, .03, d - recess - .4, (0, 0, -recess / 2), color=0x6f6c64, skip='bflrk')
    for x in (-9., 0, 9.):
        with S.at(x, 0, 0):
            shrine(S, back + 2.0, 5.0, 1.6, 3.7)
            table(S, 0, back + 3.9, 3.2, .8, 1.0, color=0x7a2f20)
            for s in (1, -1):
                vase(S, s * 1.2, 1.0, back + 3.9, .8, 0xb8862c)
            censer(S, 0, back + 5.1, 1.1)
    X = bays(w, 9, 1.35)
    posts_in(S, X[1:-1], 1.2, h, .24)


def anyou(S):
    Q.seat(S, 41, 21.4, T)
    S.box('q-marble', 40.6, .02, 21., (0, T, 0), color=0xb9b4a6, skip='bflrk')
    w, d = 20.3, 10.5
    for a, b in (((-w, d), (-13.2, d)), ((13.2, d), (w, d)), ((w, d), (w, -d)), ((w, -d), (-w, -d)), ((-w, -d), (-w, d))):
        Q.fence(S, a, b, T, 1.9)
    with S.at(0, T, 0):
        Q.qhall(S, 34.6, 14.0, 4.9, 9, 4, 'xie', 2, over=1.9, front='wd', back='r', side='r', recess=1.9, rise=4.5, inn=1.55, band=.5, dh=.62, step=.95, k=.92, pin=.27, mid=1.35, open_=3, inside=room_anyou)
        board_(S, '安佑宮', 7.05, 14.0 / 2 - 1.55 + .95, 1.0)  # 挂在两重檐当中


def moon(S):
    """安佑宫前的月台：接着殿台，正面三道台阶的地方做一道，当中嵌雕龙的石板。"""
    w, d, z = 26., 12., -3.3
    Q.seat(S, w, d, T, at=(0, z))
    S.box('q-marble', w - .4, .02, d - .3, (0, T, z), color=0xb9b4a6, skip='bflrk')
    f = z + d / 2
    for a, b in (((-w / 2 + .2, f - .2), (-3.2, f - .2)), ((3.2, f - .2), (w / 2 - .2, f - .2)), ((-w / 2 + .2, z - d / 2 + .1), (-w / 2 + .2, f - .2)), ((w / 2 - .2, f - .2), (w / 2 - .2, z - d / 2 + .1))):
        Q.fence(S, a, b, T, 1.9)
    Q.steps(S, 0, f + .1, 5.6, T, 3.3, carved_=1.5)
    for s in (1, -1):  # 铜香炉：炉身、双层小顶
        for x in (5.4, 9.6):
            with S.at(s * x, T, z + 2.6):
                S.box('q-marble', .9, .5, .9, color=0xc9c4b6, skip='b')
                n = 8 if S.far else 16
                S.put('q-bronze', Part().lathe([(.20, 0), (.34, .12), (.42, .35), (.40, .62), (.34, .70), (.40, .76), (0, .78)], n), (0, .72, 0))
                for k in range(3):
                    a = k * 2.094
                    S.put('q-bronze', Part().beam((math.sin(a) * .24, .48, math.cos(a) * .24), (math.sin(a) * .26, .86, math.cos(a) * .26), .10, .10))
                S.put('q-bronze', Part().lathe([(.22, 0), (.22, .34), (.44, .36), (.30, .52), (.18, .56), (.18, .74), (.30, .76), (.10, .96), (0, 1.02)], n), (0, 1.50, 0))
                S.block(0, 0, .9, .9, 2.4)


def gate_yellow(S):
    redress(S, lambda T_: SJ2.gatehouse(T_, n=5, w=22.6, d=8.6, h=4.3, base=.75, look='红红步'), YELLOW)
    board_(S, '安佑門', .75 + 4.3 - .95, 4.3 + .22, .74)


def glazed_arch(S):
    """琉璃牌坊：三个券洞，两头补一小截红墙接上宫墙。"""
    liulifang(S)
    for s in (1, -1):
        S.box('q-wall', .86, 4.2, .9, (s * 7.6, 0, 0), skip='tb')
        S.box('q-glaze', .9, .3, 1.2, (s * 7.6, 4.2, 0), color=GOLDY, skip='b')
        S.block(s * 7.6, 0, .9, .9, 4.4)
    for words, t in (('鴻慈永祜', 0), ('燕翼長詒', math.pi)):
        with S.at(0, 0, 0, t):
            board_(S, words, 5.52, .80, .66)


def pailou_(S):
    Q.pailou(S, [3.2, 4.8, 3.2], None, 4.7, tile=GOLDY)


def both_sides(S, front, back, y, z, high):
    """一座牌坊前后两块匾。"""
    if S.far:
        for s in (1, -1):
            S.box('tint', high * 3.6, high, .06, (0, y, s * z), color=0x24476f, skip='k' if s > 0 else 'f')
        return
    for words, t in ((front, 0), (back, math.pi)):
        with S.at(0, 0, 0, t):
            board_(S, words, y, z, high)


def tube(P, R, n=6):
    """顺着一串点的圆管，每一点多粗由 R 给。"""
    out, rings = Part(), []
    for i, p in enumerate(P):
        d = np.asarray(P[min(i + 1, len(P) - 1)]) - np.asarray(P[max(i - 1, 0)])
        d = d / np.linalg.norm(d)
        u = np.cross(d, A(p[0], 0, p[2]))
        u = u / np.linalg.norm(u)
        v = np.cross(d, u)
        rings.append([p + (u * math.cos(a) + v * math.sin(a)) * R[i] for a in np.linspace(0, 2 * math.pi, n, endpoint=False)])
    for a, b in zip(rings, rings[1:]):
        for k in range(n):
            out.quad(a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])
    return out


def huabiao(S):
    """华表：八方须弥座高一米二四，柱身盘龙，柱头横一片云板，顶上圆盘里蹲一只兽，通高八米。座、柱、云板的尺寸照介绍，龙和兽是示意。"""
    M_, n = 0xdad6ca, 8 if S.far else 16
    put = lambda p, at=(0, 0, 0): S.put('q-marble', p, at, color=M_)
    put(Part().lathe([(1.18, 0), (1.18, .16), (1.06, .2), (1.12, .34), (.90, .42), (.90, .82), (1.10, .9), (1.12, 1.06), (1.02, 1.1), (1.02, 1.24), (0, 1.24)], 8, math.pi / 8, math.pi / 8 + 2 * math.pi))
    put(Part().lathe([(.52, 1.2), (.52, 1.34), (.44, 1.42), (.40, 6.5), (.50, 6.62), (.50, 6.78), (.70, 6.88), (.76, 7.02), (.68, 7.12), (0, 7.12)], n))
    wing_ = Part().slab([(-.85, 5.62), (-.4, 5.5), (.5, 5.46), (1.15, 5.5), (1.5, 5.66), (1.62, 5.9), (1.5, 6.12), (1.3, 6.06), (1.16, 6.24), (.9, 6.28), (.72, 6.12), (.45, 6.2), (-.4, 6.18), (-.75, 6.26), (-.98, 6.06), (-1.02, 5.8)], .22)
    put(wing_)
    put(Part().lathe([(.26, 0), (.32, .16), (.24, .42), (.16, .56), (.20, .70), (.12, .86), (0, .90)], 6 if S.far else 10), (0, 7.1, 0))  # 蹲兽，远看一团
    if not S.far:
        m = 72
        wrap = lambda t: A(math.sin(t * .30) * (.425 - t * .0002), 1.62 + t * .063, math.cos(t * .30) * (.425 - t * .0002))
        fat = lambda t: .035 + .075 * min(1, t / 16, (m - t) / 7)
        d = tube([wrap(t) for t in range(m)], [fat(t) for t in range(m)], 7)  # 盘龙：一道鼓起的身子，绕柱三圈半
        for i in range(8, m - 3, 9):  # 爪
            o = A(wrap(i)[0], 0, wrap(i)[2]) / .425
            for u, v in ((-.20, .9), (.17, -.7)):
                t = i + v
                k = wrap(t)
                d.beam(k + o * .04, wrap(t + v * 1.6) + A(0, u, 0) + o * .04, .07, .06, top=.5)
        d.sphere(wrap(m - 1) + o * .06, .15, 5, 8) if hasattr(d, 'sphere') else d.box(.24, .22, .22, tuple(wrap(m - 1) + o * .04 - A(0, .11, 0)))
        put(d)
        c, rng = Part(), np.random.default_rng(3)
        for _ in range(26):  # 云纹
            a, y, g = rng.random() * 6.28, 1.7 + rng.random() * 4.4, 1 if rng.random() < .5 else -1
            q = [A(math.sin(a + t * g) * .415, y + dy, math.cos(a + t * g) * .415) for t, dy in ((0, 0), (.22, .07), (.42, .02), (.66, .05))]
            for u, v in zip(q, q[1:]):
                c.beam(u, v, .07, .05, skip='bf')
        put(c)
    S.block(0, 0, 2.0, 2.0, 7.)


def octa(S, r=3.5, h=3.2, base=.5, body=None, edge=None, stone=False, rail_=True, words=None):
    """八角重檐亭：红柱，四面留口。body 有颜色就是琉璃瓦，没有就是灰瓦。stone：当中立一座石碑。"""
    c = math.cos(math.pi / 8)
    ring_ = lambda q: [(q * math.sin(math.pi / 8 + k * math.pi / 4), q * math.cos(math.pi / 8 + k * math.pi / 4)) for k in range(8)]
    P, side = ring_(r + .9), Part()
    S.put('lime', Part().face([(x, base, z) for x, z in P], [(x, z) for x, z in P]), color=0xb7b2a5)
    for (x0, z0), (x1, z1) in zip(P, P[1:] + P[:1]):
        side.quad((x0, 0, z0), (x1, 0, z1), (x1, base, z1), (x0, base, z0))
    S.put('lime', side, color=BASE)
    for t in (0, math.pi / 4):
        S.block(0, 0, 2 * (r + .9) * c * .92, 2 * (r + .9) * c * .92, base, 0, t)
    for k in range(4):
        with S.at(0, 0, 0, k * math.pi / 2):
            stairs(S, 0, (r + .9) * c, 1.9, base, .9, n=3)
    paint = (lambda f: redress(S, f, glaze(body, edge or body))) if body else (lambda f: f(S))
    e, r2 = r * math.sin(math.pi / 8), r - 1.0
    e2 = r2 * math.sin(math.pi / 8)
    with S.at(0, base, 0):
        for x, z in ring_(r):
            post(S, x, z, h, .15)
            S.block(x, z, .3, .3, h)
        for k in range(8):
            with S.at(0, 0, 0, k * math.pi / 4):
                beams(S, np.array([-e, e]), r * c, h, 0, .5, small=False, over=.06)
                fringe(S, (-e + .16, r * c), (e - .16, r * c), h - .32)
                if k % 2 and rail_:
                    low_rail(S, (-e + .16, r * c), (e - .16, r * c), look='红红步')
                S.box('q-lacquer', 2 * e2, .5, .06, (0, h + .98, r2 * c - .05), skip='tbk')
                beams(S, np.array([-e2, e2]), r2 * c, h + 1.56, 0, .42, small=False, over=.05)
        S.put('q-lacquer', Part().face([(x, h - .06, z) for x, z in ring_(r)[::-1]], [(0, 0)] * 8))
        with S.at(0, h + .06, 0):
            paint(lambda Z: skirt(Z, 8, r, r2, .8, .95))
        with S.at(0, h + 1.6, 0):
            paint(lambda Z: tent(Z, 8, r2, 1.8, .85))
        S.block(0, 0, 2 * r, 2 * r, h + 1.6, h)
        if stone:
            S.box('q-marble', 2.0, .7, 1.1, color=0xc9c4b6, skip='b')
            S.box('q-marble', 1.5, 2.0, .36, (0, .7, 0), color=0xd2cdc0, skip='b')
            S.box('q-marble', 1.6, .5, .42, (0, 2.6, 0), color=0xc9c4b6, skip='')
            if not S.far:
                for s in (1, -1):
                    for x in (.66, -.66):
                        S.box('q-marble', .06, 1.7, .03, (x, .85, s * .19), color=0xb7b2a5, skip='')
            S.block(0, 0, 2.0, 1.1, 2.9)
    if words:
        board_(S, words, base + h - .72, r * c + .2, .44)


def burner(S):
    """燎亭：烧祭文、纸帛的琉璃小炉，正面一个券口。"""
    S.box('q-marble', 2.4, .5, 2.2, color=0xc9c4b6, skip='b')
    S.block(0, 0, 2.4, 2.2, .5)
    with S.at(0, .5, 0):
        S.box('q-glaze', 1.9, 2.0, 1.7, color=GOLDY, skip='tb')
        S.box('q-glaze', 2.0, .22, 1.8, color=GRN, skip='b')
        S.box('q-glaze', 2.0, .22, 1.8, (0, 1.78, 0), color=GRN, skip='')
        for s in (1, -1):
            for f in (1, -1):
                S.box('q-glaze', .18, 1.6, .06, (s * .87, .2, f * .87), color=GRN, skip='')
        S.box('timber', .7, .95, .03, (0, .30, .845), color=0x1c1a18, skip='k')
        S.put('q-glaze', Part().lathe([(.46, 0), (.46, .06), (.34, .06)], 6 if S.far else 12, -math.pi / 2, math.pi / 2), (0, 1.2, .90), spin('x', -math.pi / 2), color=GRN)
        S.block(0, 0, 1.9, 1.7, 3.)
        with S.at(0, 2.05, 0):
            redress(S, lambda Z: juan(Z, 1.9, 1.7, 'xie', .62, step=.2, rafters=False), glaze(GOLDY, GOLDY))


def side_yellow(S):
    def room(S, w, d, h, porch, X):
        back = -d / 2
        shrine(S, back + 1.4, 3.6, 1.2, 2.8)
        table(S, 0, back + 2.9, 2.4, .7, .95, color=0x7a2f20)
        censer(S, 0, back + 3.9, .9)
        for s in (1, -1):
            table(S, s * (w / 2 - 2.2), back + 1.1, 2.0, .6, .9, color=TAN)
    redress(S, lambda Z: lodge(Z, n=5, w=17.2, d=8.4, h=3.9, porch=1.5, base=.6, look='红红步', room=room), YELLOW)


def redwall(S, L=8., h=3.0, tile=None):
    """红墙一段：青石脚、红灰墙身、砖檐、瓦帽。tile 有颜色就是琉璃瓦帽。"""
    S.level = 2
    S.box('lime', L, .55, .78, color=0xb0aa9c, skip='blr')
    S.box('q-wall', L, h - .55, .62, (0, .55, 0), skip='tblr')
    for s in (1, -1):
        S.box('q-wall', .02, h - .55, .62, (s * (L / 2 - .01), .55, 0), skip='tbfk')
    S.block(0, 0, L, .7, h + .4)
    if tile:
        S.box('q-glaze', L, .20, .74, (0, h - .2, 0), color=GRN, skip='lr')
        redress(S, lambda Z: wall_cap(Z, L, h), glaze(tile, tile))
    else:
        wall_cap(S, L, h)


def sidegate(S):
    """红墙上的小门：四米一段，当中一个券门洞，灰瓦小顶。"""
    archwall(S, 4., 3.6, .9, 2.0, 2.7, 'q-wall')
    with S.at(0, 3.62, 0):
        S.box('brick', 4.1, .16, 1.2, color=0xb4b5af, skip='')
        with S.at(0, .16, 0):
            juan(S, 3.8, .9, 'xuan', .42, rafters=False)


# ---------- 月地云居 ----------
def temple_gate(S):
    """佛寺山门：三间，红墙，当中券门，两边圆券窗，灰瓦歇山。"""
    w, d, H = 11.6, 5.0, 3.9
    S.box('lime', w + 1.4, .16, d + 2.0, color=BASE, skip='b')
    S.block(0, 0, w + 1.4, d + 2.0, .16)
    with S.at(0, .16, 0):
        archwall(S, w, H, d, 2.5, 3.0, 'q-wall')
        n = 6 if S.far else 14
        for f in (0, math.pi):
            for s in (1, -1):
                with S.at(0, 0, 0, f):  # 圆券假窗：石边、木格
                    x = s * 3.55
                    arc = [(math.cos(t) * .72, math.sin(t) * .72) for t in np.linspace(0, math.pi, n + 1)]
                    p = Part().face([(x - .72, 1.2, d / 2 + .02), (x + .72, 1.2, d / 2 + .02), *[(x + a, 2.0 + b, d / 2 + .02) for a, b in arc]], [(0, 0)] * (n + 3))
                    S.put('timber', p, color=0x5a2a1e)
                    rim = Part()
                    for (a0, b0), (a1, b1) in zip(arc, arc[1:]):
                        rim.beam((x + a0 * 1.08, 2.0 + b0 * 1.08, d / 2 + .03), (x + a1 * 1.08, 2.0 + b1 * 1.08, d / 2 + .03), .12, .18, skip='bf')
                    for e in (1, -1):
                        rim.box(.16, .86, .12, (x + e * .78, 1.14, d / 2 + .03))
                    rim.box(1.8, .16, .2, (x, 1.04, d / 2 + .04))
                    S.put('lime', rim, color=BASE)
                    if not S.far:
                        for j in range(-3, 4):
                            hh = .8 + math.sqrt(max(0, .72 ** 2 - (j * .2) ** 2))
                            S.box('timber', .045, hh, .04, (x + j * .2, 1.2, d / 2 + .04), color=0x7d3325, skip='tb')
                        for j in range(1, 6):
                            S.box('timber', 1.3 if j < 5 else 1.0, .045, .035, (x, 1.2 + j * .25, d / 2 + .04), color=0x7d3325, skip='lr')
        for s in (1, -1):  # 门扇开着贴在洞里
            S.box('q-lacquer', .10, 2.5, 1.2, (s * 1.18, .02, -1.0), skip='b')
            S.block(s * (w / 2 + 1.15), 0, 2.1, .7, 3.4)
            S.box('q-wall', 2.2, 2.45, .62, (s * (w / 2 + 1.1), .39, 0), skip='tblr')
            S.box('lime', 2.2, .39, .78, (s * (w / 2 + 1.1), 0, 0), color=0xb0aa9c, skip='blr')
            with S.at(s * (w / 2 + 1.1), 0, 0):
                wall_cap(S, 2.2, 2.84)
        S.box('q-paint', w + .1, .3, d + .1, (0, H, 0), skip='tb')
        beams(S, np.array([-w / 2, -1.9, 1.9, w / 2]), d / 2, H + .02, 0, .6, small=False, over=.10)
        beams(S, np.array([-w / 2, -1.9, 1.9, w / 2]), d / 2, H + .02, math.pi, .6, small=False, over=.10)
        with S.at(0, H + .34, 0):
            redress(S, lambda Z: juan(Z, w, d, 'xie', 1.25, gable='white', gcolor=CREAM), REDW)
        board_(S, '清淨地', 3.16, d / 2 + .16, .52)


def bell(S):
    """山门两边的两层小角楼：红柱红窗，方的，攒尖灰瓦。"""
    r, h1, h2 = 2.3, 3.4, 2.9
    plinth(S, 2 * r + 1.8, 2 * r + 1.8, .5, wide=2.2)
    with S.at(0, .5, 0):
        storey(S, 1, 2 * r, 2 * r, h1, .5, '红红步')
        with S.at(0, h1, 0):
            S.box('q-lacquer', 2 * r + .5, .22, 2 * r + .5, skip='b')
            for i in range(4):
                with S.at(0, 0, 0, i * math.pi / 2):
                    balcony(S, (-r - .15, r + .15), (r + .15, r + .15), .22)
            with S.at(0, .22, 0):
                storey(S, 1, 2 * r - .3, 2 * r - .3, h2, .5, '红红步', up=True)
                S.box('q-paint', 2 * r - .3, .2, 2 * r - .3, (0, h2, 0), skip='tb')
                with S.at(0, h2 + .2, 0):
                    tent(S, 4, (r - .15) * math.sqrt(2), 2.1, .95)


def square(S):
    """方佛殿：四面各五间，前后敞门，红墙在两边；中间一圈腰檐，上层收进三间，四角攒尖灰瓦。"""
    w, Tz, h, look, gap = 14.6, .7, 4.1, '红红步', 1.4
    plinth(S, w + 2.0, w + 2.0, Tz, wide=3.6)
    X, H = bays(w, 5, 1.15), w / 2 - gap
    Wl = X * (H / (w / 2))
    with S.at(0, Tz, 0):
        for i in range(4):
            with S.at(0, 0, 0, i * math.pi / 2):
                face(S, Wl, X, H, gap, h, look, go=(2,) if i % 2 == 0 else ())
                if i % 2:  # 两边的墙：红墙把窗全挡上
                    S.box('q-wall', 2 * H + .3, h - .5, .4, (0, 0, H + .12), skip='tb')
                    S.box('lime', 2 * H + .36, .6, .52, (0, 0, H + .12), color=0xb0aa9c, skip='b')
        S.box('brick', 2 * H, .02, 2 * H, color=0x7d7a72, skip='blrfk')
        S.box('q-lacquer', w, .06, w, (0, h - .1, 0), skip='tlrkf')
        if not S.far:
            S.box('white', 2 * H - .1, .04, 2 * H - .1, (0, h - .5, 0), color=0xd9d2c0, skip='tlrkf')
            for a in (1, -1):
                for b in (1, -1):
                    post(S, a * 3.2, b * 3.2, h - .5, .2)
                    S.block(a * 3.2, b * 3.2, .4, .4, h)
            shrine(S, -1.5, 4.2, 1.4, 3.0)
            table(S, 0, .3, 2.8, .7, .95, color=0x7a2f20)
            for s in (1, -1):
                vase(S, s * 1.1, .95, .3, .8, 0xb9c4bd)
            censer(S, 0, 1.6, 1.1)
            for s in (1, -1):
                shelf_(S, s * 4.9, -4.0, 1.5, 2.1, -s * math.pi / 2, 70 + s)
        S.box('q-paint', w, .2, w, (0, h, 0), skip='tb')
        S.block(0, 0, w, w, h + 3, h)
        with S.at(0, h + .2, 0):
            apron(S, w, w, 2.0, 1.7, 1.25)
        v, y = w - 4.0, h + 1.8
        U = bays(v, 3, 1.1)
        for i in range(4):
            with S.at(0, y, 0, i * math.pi / 2):
                for a, b in zip(U, U[1:]):
                    sash(S, a, b, 0, 1.3, v / 2 - .06, 'window', look, board=True)
                beams(S, U, v / 2, 1.72, 0, .5, small=False, over=.06)
                S.box('q-lacquer', v, .5, .06, (0, 1.24, v / 2 - .1), skip='tbk')
        with S.at(0, y + 1.76, 0):
            tent(S, 4, v / math.sqrt(2), 3.6, 1.2)
    board_(S, '妙證無聲', Tz + h - .84, w / 2 + .2, .66)


# ---------- 长楼 ----------
LOU = dict(n=7, w=22., d=8., h1=3.7, h2=3.2, base=.6, porch=1.4)


def loft_rail(S, bridge=False, w=22., d=8., h1=3.7, base=.6):
    """佛楼二层前檐的栏杆，单做一件，和佛楼七摆在一起。bridge：在东边第二间留一个口接天桥。"""
    y = base + h1 + .22
    for a, b in ([(-w / 2, GAPX - 1.25), (GAPX + 1.25, w / 2)] if bridge else [(-w / 2, w / 2)]):
        balcony(S, (a, d / 2), (b, d / 2), y)
        S.block((a + b) / 2, d / 2, b - a, .12, y + 1.08, y)


def foulou(S, front=False, n=7, w=22., d=8., h1=3.7, h2=3.2, base=.6, porch=1.4, look='红红步', red=True, room=None):
    """上下各七间的两层楼：前檐上下都有廊子，红墙；楼下前后门对着，走得穿。front：连楼上前檐的栏杆一起做；佛楼的栏杆另做（loft_rail），有的要留口子接天桥。"""
    def go(S):
        X, m = bays(w, n, 1.1), n // 2
        plinth(S, w + 1.6, d + 1.9, base, wide=X[m + 1] - X[m] + .3)
        f, inner = d / 2, h1 - .42
        with S.at(0, base, 0):
            y = 0
            for up, h in ((False, h1), (True, h2)):
                with S.at(0, y, 0):
                    for x in X:
                        post(S, x, f, h, .16, pole_of(look), foot=not up)
                        if not up:
                            S.block(x, f, .35, .35, h)
                    for x in X[1:-1]:
                        post(S, x, -f, h, .16, pole_of(look), foot=not up)
                    for i in range(n):
                        a, b = X[i], X[i + 1]
                        mid = i == m and not up and not S.far
                        if mid:
                            doorway(S, a, b, h - .42, f - porch, look)
                            with S.at(0, 0, 0, math.pi):
                                doorway(S, -b, -a, h - .42, f - .03, look)
                        else:
                            sash(S, a, b, 0, h - .42, f - porch, 'door' if i == m or abs(i - m) == 2 else 'window', look, board=up)
                            sash(S, -b, -a, 0, h - .42, f - .03, 'door' if i == m and not up else 'window', look, math.pi, board=up)
                        S.box('timber', b - a, .42, .08, ((a + b) / 2, h - .42, f - porch), color=WOODS[look[1]][2], skip='tblrk')
                        if not S.far:
                            fringe(S, (a + .18, f), (b - .18, f), h - .34)
                    beams(S, X, f, h, 0, .58, small=False, over=.09)
                    beams(S, X, f, h, math.pi, .58, small=False, over=.09)
                    for s in (1, -1):
                        S.box('white', .40, h + (.22 if not up else 0), d - porch, (s * w / 2, 0, -porch / 2), color=WALLW, skip='tb')
                        if not up:
                            S.box('brick', .48, .9, d - porch + .04, (s * w / 2, 0, -porch / 2), color=0xb9bab4, skip='b')
                    if up:
                        S.block(0, -porch / 2, w + .4, d - porch, h)
                    else:
                        z = f - porch  # 自己留前后门，不用 shell 的整面后墙
                        for s in (1, -1):
                            S.block(s * w / 2, -porch / 2, .44, d - porch, h)
                            q = (w / 2 + .95) / 2
                            S.block(s * q, z, w / 2 - .95, .3, h)
                            S.block(s * q, -f, w / 2 - .95, .34, h)
                        S.block(0, -porch / 2, w + .4, d - porch, h + .3, h)
                        if not S.far:
                            S.box('brick', w - .4, .03, d - porch - .1, (0, 0, -porch / 2), color=0x7d7a72, skip='bflrk')
                            S.box('white', w - .42, .05, d - porch - .1, (0, inner - .02, -porch / 2), color=0xd9d2c0, skip='tlrfk')
                            sill, high = (inner - min(.62, inner * .16)) * .32, inner - min(.62, inner * .16) - .05
                            for i in range(n):
                                if i == m:
                                    continue
                                a, b = X[i], X[i + 1]
                                S.box('timber', b - a, .16, .03, ((a + b) / 2, high, z - .06), color=WOODS[look[1]][2], skip='lrf')
                                S.box('timber', b - a, .16, .03, ((a + b) / 2, high, -f + .10), color=WOODS[look[1]][2], skip='lrk')
                                if abs(i - m) != 2:
                                    S.box('white', b - a, sill, .03, ((a + b) / 2, 0, z - .22), color=WALLW, skip='tblrf')
                                S.box('white', b - a, sill, .03, ((a + b) / 2, 0, -f + .22), color=WALLW, skip='tblrk')
                            room(S, w, d, h, porch, X)
                        S.box('q-lacquer', w + .2, .22, d + .3, (0, h, 0), skip='')
                        if front:
                            balcony(S, (-w / 2, f), (w / 2, f), h + .22)
                            S.block(0, f, w, .12, h + 1.3, h + .22)
                        for s in (1, -1):
                            balcony(S, (s * w / 2, f), (s * w / 2, f - porch), h + .22)
                            S.block(s * w / 2, f - porch / 2, .12, porch, h + 1.3, h + .22)
                        S.block(0, 0, w + .3, d + .4, h + .22, h)
                y += h + .22 * (not up)
            with S.at(0, y, 0):
                S.box('q-lacquer', w - .2, .06, d - .2, (0, -.08, 0), skip='tlrkf')
                S.box('q-paint', w, .28, d, skip='tb')
                with S.at(0, .34, 0):
                    juan(S, w, d, 'xie', 1.15, gable='white', gcolor=CREAM, step=.36, rafters=False)
    room = room or room_lou_fo
    if red:
        redress(S, go, REDW)
    else:
        go(S)


GAPX = 6.3  # 天桥接在楼的哪一间


def room_lou_fo(S, w, d, h, porch, X):
    """佛楼楼下：当中一座挂帘子的神龛，前后都走得过去；两边经架、供桌。不做像。"""
    shrine(S, -1.3, 3.0, 1.1, 2.7)
    table(S, 0, .1, 2.0, .6, .9, color=0x7a2f20)
    censer(S, 0, 1.2, .8)
    for s in (1, -1):
        for x in (5.2, 8.4):
            shelf_(S, s * x, -d / 2 + .5, 1.9, 2.1, 0, 60 + s * 3 + round(x))
        table(S, s * 6.8, .4, 1.8, .6, .85, color=TAN)
        vase(S, s * 6.8, .85, .4, .8, 0xb9c4bd)


def through(S):
    """前后楼当中的穿堂：三间，顺着 z，两头敞着，两边是窗。"""
    L, w, h, base, look = 14.6, 5.4, 2.75, .59, '红红步'
    S.box('brick', w + 1.2, base - .12, L, skip='bt')
    S.box('lime', w + 1.3, .12, L, (0, base - .12, 0), color=BASE, skip='b')
    S.block(0, 0, w + 1.3, L, base)
    with S.at(0, base, 0):
        S.box('brick', w - .2, .02, L, color=0x7d7a72, skip='blrfk')
        Z = bays(L, 3, 1.05)
        for s in (1, -1):
            with S.at(0, 0, 0, s * math.pi / 2):
                for z in Z:
                    post(S, z * .985, w / 2, h, .14)
                for a, b in zip(Z, Z[1:]):
                    sash(S, a + .1, b - .1, 0, h - .3, w / 2 - .04, 'window', look)
                    if not S.far:
                        with S.at(0, 0, 0, 0):
                            S.box('white', b - a - .2, .72, .03, ((a + b) / 2, 0, w / 2 - .22), color=WALLW, skip='tblrf')
                    S.box('timber', b - a, .3, .06, ((a + b) / 2, h - .3, w / 2 - .04), color=WOODS['红'][2], skip='tblr')
                strip(S, -L / 2, L / 2, w / 2, h, 0)
                S.block(0, w / 2, L, .3, h)
        S.block(0, 0, w, L, h + .3, h)
        S.box('white', w - .2, .04, L - .1, (0, h - .1, 0), color=0xd9d2c0, skip='tlrkf')
        with S.at(0, h + .12, 0, math.pi / 2):
            juan(S, L - .1, w, 'xuan', .85, run=True, step=.4, rafters=False)


def skybridge(S):
    """天桥：从楼上的廊子斜着往南落到地上，木架子，两边红栏杆。原点在桥长当中，楼在北（-z）。"""
    top, z0, z1, flat, w = .6 + 3.7 + .22, -12.1, 10.3, 1.6, 2.4
    y = lambda z: top if z < z0 + flat else top * (z1 - z) / (z1 - z0 - flat)
    a = z0 + flat
    S.put('timber', Part().beam((0, top - .08, z0), (0, top - .08, a), w, .16), color=0x7a4a36)
    S.put('timber', Part().beam((0, top - .08, a), (0, -.08, z1), w, .16), color=0x7a4a36)
    S.block(0, (z0 + a) / 2, w + .1, flat, top, top - .3)
    S.block(0, (a + z1) / 2, w + .1, z1 - a, top, 0, 0, True)
    if not S.far:
        for i in range(44):  # 防滑的木条
            z = a + (z1 - a) * (i + .5) / 44
            S.box('timber', w - .3, .05, .07, (0, y(z), z), color=0x5e3a2a, skip='b')
    n = 9
    for s in (1, -1):
        e = s * (w / 2 - .06)
        for hh, t in ((.98, .10), (.58, .06), (.20, .08)):
            S.put('q-lacquer', Part().beam((e, top + hh, z0), (e, top + hh, a), .09, t).beam((e, top + hh, a), (e, hh, z1), .09, t))
        S.block(e, (z0 + a) / 2, .14, flat, top + 1.05, top)
        for i in range(n + 1):
            z = z0 + .1 + (z1 - z0 - .2) * i / n
            S.box('q-lacquer', .13, 1.16, .13, (e, y(z) - .05, z), skip='b')
            if y(z) > .9:
                S.box('q-lacquer', .22, y(z) - .1, .22, (e - s * .1, 0, z), skip='tb')
                S.box('lime', .42, .16, .42, (e - s * .1, 0, z), color=BASE, skip='b')
            if i < n:
                m = z + (z1 - z0 - .2) / n / 2
                S.block(e, m, .14, (z1 - z0) / n, y(m) + 1., max(0, y(m) - .5))
        if not S.far:
            for i in range(n * 4):
                z = z0 + .1 + (z1 - z0 - .2) * (i + .5) / (n * 4)
                S.box('timber', .04, .36, .04, (e, y(z) + .22, z), color=GREEN, skip='tb')
    for i in range(1, n):
        z = z0 + .1 + (z1 - z0 - .2) * i / n
        if y(z) > .9:
            S.box('q-lacquer', w - .3, .2, .16, (0, y(z) - .38, z), skip='lr')
    for s in (1, -1):
        S.box('lime', w + .4, .12, .5, (0, 0, z1 + .1), color=BASE, skip='b')


def corner_house(S):
    """转角楼：拐一个直角的两层小楼，两翼一样长；拐角在西北（-x、-z），两翼往东、往南伸。"""
    for t, dx, dz, k in ((0, 0, -3.1, 0), (math.pi / 2, -3.1, 0, .035)):
        with S.at(dx, -k, dz, t):
            house2(S, 3, 9.2 - k, 3.0 - k, h1=3.3, h2=2.8, base=.45, look='红红步')


# ---------- 瑞应宫 ----------
def stone_gate(S):
    """石拱门：白石砌的门墙，一个券洞，上头灰瓦小顶。"""
    archwall(S, 8., 4.3, 1.5, 2.6, 3.2, 'lime', 0xcfcabc)
    S.box('lime', 8.2, .2, 1.8, (0, 4.3, 0), color=BASE, skip='')
    for s in (1, -1):
        S.box('q-lacquer', .10, 2.7, 1.15, (s * 1.24, .02, -.7), skip='b')
    with S.at(0, 4.52, 0):
        juan(S, 7.4, 1.5, 'xie', .7, gable='white', gcolor=CREAM, rafters=False)
    board_(S, '瑞應宮', 3.52, .86, .54)


def pole_banner(S):
    """庙门前的幡杆：石座、红杆、金顶，挂一条黑白相间的长幡，照画。"""
    S.box('lime', 1.1, .8, 1.1, color=BASE, skip='b')
    S.put('q-lacquer', Part().lathe([(.15, 0), (.08, 11.4)], 6 if S.far else 10))
    S.put('q-gilt', Part().lathe([(.10, 0), (.20, .12), (.12, .34), (0, .5)], 6 if S.far else 10), (0, 11.4, 0))
    S.block(0, 0, 1.1, 1.1, 11.)
    n = 6 if S.far else 12
    f = lambda y: .10 * math.sin(y * 1.7)
    for i in range(n):
        y0, y1 = 10.8 - 6.4 * i / n, 10.8 - 6.4 * (i + 1) / n
        p = Part().quad((.12, y1, f(y1)), (.80, y1, f(y1) * 1.7), (.80, y0, f(y0) * 1.7), (.12, y0, f(y0))).quad((.80, y1, f(y1) * 1.7), (.12, y1, f(y1)), (.12, y0, f(y0)), (.80, y0, f(y0) * 1.7))
        S.put('tint', p, color=(0x2a2a2c, 0xd9d4c4)[i // (n // 6) % 2])


# ---------- 汇芳书院 ----------
def crescent(S):
    """眉月轩：一弯平顶屋，凹的一面朝西（-z 那一侧），灰砖平台顶，红栏杆，白墙格窗；两头弯廊往回接，北头一座小方亭。原点是那道弧的圆心，正面朝 +z。"""
    R0, R1, n, A1, h, base = 13.4, 17.6, 9, math.radians(58), 3.3, .3  # 台基三十厘米，一抬脚就上去
    mid, look = (R0 + R1) / 2, '红绿步'
    arc = lambda r, a, y: (math.sin(a) * r, y, math.cos(a) * r)
    cut = np.linspace(-A1, A1, n + 1)
    top, side, wallp, roof_ = Part(), Part(), Part(), Part()
    e0, e1 = R0 - .7, R1 + .7
    for a, b in zip(cut, cut[1:]):
        top.quad(arc(e1, a, base), arc(e1, b, base), arc(e0, b, base), arc(e0, a, base))
        side.quad(arc(e1, a, 0), arc(e1, b, 0), arc(e1, b, base), arc(e1, a, base)).quad(arc(e0, b, 0), arc(e0, a, 0), arc(e0, a, base), arc(e0, b, base))
    S.put('lime', top, color=0xb7b2a5).put('lime', side, color=BASE)
    y = base + h
    for i, (a, b) in enumerate(zip(cut, cut[1:])):
        t, half = (a + b) / 2, (b - a) / 2
        w0, w1 = R0 * math.sin(half), R1 * math.sin(half)
        S.block(math.sin(t) * mid, math.cos(t) * mid, 2 * w1 + .3, R1 - R0 + 1.4, base, 0, t)
        with S.at(0, base, 0, t):
            z1, z0 = R1 * math.cos(half), R0 * math.cos(half)
            S.block(0, (z0 + z1) / 2, 2 * w1, z1 - z0, h + .7, h)
            # 外面（凸的一面）：白墙，一间一扇窗；当中一间敞门
            open_ = i == n // 2
            if open_ and not S.far:
                doorway(S, -w1, w1, h - .34, z1, look)
            else:
                sash(S, -w1, w1, 0, h - .34, z1, 'window', look)
            if not open_:
                S.block(0, z1, 2 * w1, .3, h)
            else:
                for s in (1, -1):
                    S.block(s * (w1 + .9) / 2, z1, w1 - .9, .3, h)
            S.box('timber', 2 * w1, .34, .1, (0, h - .34, z1), color=WOODS['绿'][2], skip='tblr')
            post(S, -w1, z1 + .04, h, .13)
            if open_ and not S.far:
                with S.at(0, 0, 0, math.pi):
                    doorway(S, -w0, w0, h - .34, -z0, look)
            else:
                with S.at(0, 0, 0, math.pi):
                    sash(S, -w0, w0, 0, h - .34, -z0, 'door' if abs(i - n // 2) == 2 else 'window', look)
            if not open_:
                S.block(0, z0, 2 * w0, .3, h)
            else:
                for s in (1, -1):
                    S.block(s * (w0 + .9) / 2, z0, w0 - .9, .3, h)
            S.box('timber', 2 * w0, .34, .1, (0, h - .34, z0), color=WOODS['绿'][2], skip='tblr')
            post(S, -w0, z0 - .04, h, .13)
            if not S.far:
                strip(S, -w1, w1, z1 + .06, h, 0)
                strip(S, -w0, w0, -z0 + .06, h, math.pi)
                S.box('white', 2 * w0 + .4, .04, z1 - z0 - .1, (0, h - .36, (z0 + z1) / 2), color=0xd9d2c0, skip='tlrkf')
                S.box('brick', 2 * w0 + .5, .02, z1 - z0 - .1, (0, 0, (z0 + z1) / 2), color=0x7d7a72, skip='blrfk')
            if i == n - 1:
                post(S, w1, z1 + .04, h, .13)
                post(S, w0, z0 - .04, h, .13)
        # 平屋顶：砖檐挑出一点，灰砖面
        r0, r1 = R0 - .5, R1 + .5
        roof_.quad(arc(r1, a, y + .34), arc(r1, b, y + .34), arc(r0, b, y + .34), arc(r0, a, y + .34))
        roof_.quad(arc(r1, a, y), arc(r1, b, y), arc(r1, b, y + .34), arc(r1, a, y + .34)).quad(arc(r0, b, y), arc(r0, a, y), arc(r0, a, y + .34), arc(r0, b, y + .34))
        roof_.quad(arc(r1, b, y), arc(r1, a, y), arc(r0, a, y), arc(r0, b, y))
        for r in (R1 + .2, R0 - .2):
            p, q = arc(r, a, 0), arc(r, b, 0)
            balcony(S, (p[0], p[2]), (q[0], q[2]), y + .34)
    for s in (1, -1):  # 两头的山墙：当中留门通弯廊
        with S.at(0, base, 0, s * A1):
            for z in (R0 + .55, R1 - .55):
                S.box('white', .34, h, 1.1, (-s * .1, 0, z), color=WALLW, skip='tb')
                S.block(-s * .1, z, .34, 1.1, h)
            S.box('white', .34, h - 2.5, 2.1, (-s * .1, 2.5, mid), color=WALLW, skip='')
            q = Part().quad((0, h, R0 - .5), (0, h, R1 + .5), (0, h + .34, R1 + .5), (0, h + .34, R0 - .5)) if s < 0 else Part().quad((0, h, R1 + .5), (0, h, R0 - .5), (0, h + .34, R0 - .5), (0, h + .34, R1 + .5))
            S.put('brick', q, color=0xb4b5af)
            balcony(S, (0, R0 - .2), (0, R1 + .2), h + .34)
    S.put('brick', roof_, color=0x9d9e98)
    arc_corridor(S, r=mid, a0=A1 + .012, a1=math.radians(122), n=4, tall=base)
    # 北头的小方亭，立在弯廊拐弯的外侧
    a = math.radians(92)
    with S.at(math.sin(a) * (mid + 4.3), 0, math.cos(a) * (mid + 4.3)):
        S.box('lime', 4.2, .36, 4.2, color=BASE, skip='b')
        S.block(0, 0, 4.2, 4.2, .36)
        with S.at(0, .36, 0):
            for i in range(4):
                with S.at(0, 0, 0, i * math.pi / 2):
                    post(S, 1.5, 1.5, 2.8, .11)
                    S.block(1.5, 1.5, .24, .24, 2.8)
                    beams(S, np.array([-1.5, 1.5]), 1.5, 2.8, 0, .42, small=False, over=.06)
                    fringe(S, (-1.38, 1.5), (1.38, 1.5), 2.52)
            with S.at(0, 2.84, 0):
                tent(S, 4, 1.5 * math.sqrt(2), 1.5, .75)
    with S.at(0, 0, 0, math.pi):
        board_(S, '眉月軒', base + h - .82, -R0 * math.cos(A1 / n) + .28, .46)


def ferry_hall(S):
    """问津：虎皮石砌的高台上一座三间敞厅，正面朝着水；台阶在背后。"""
    H, w, d = 1.35, 11.4, 9.6
    S.box('brick', w, H - .16, d, color=0x9a9284, skip='bt')
    if not S.far:  # 虎皮石墙面：一块块大小不一的石头贴出来
        rng = np.random.default_rng(11)
        for t, L, off in ((0, w, d / 2), (math.pi / 2, d, w / 2), (math.pi, w, d / 2), (-math.pi / 2, d, w / 2)):
            with S.at(0, 0, 0, t):
                y = .02
                while y < H - .3:
                    x, hh = -L / 2 + .04, .26 + .06 * rng.random()
                    while x < L / 2 - .2:
                        k = min(.34 + .34 * rng.random(), L / 2 - .04 - x)
                        S.box('lime', k - .045, hh - .045, .05, (x + k / 2, y, off + .02), color=(0xa79a80, 0x958c7c, 0xb0a68e, 0x8a867c, 0xa08d70)[int(rng.random() * 5)], skip='kb', top=(.86, .5), )
                        x += k
                    y += hh
    S.box('lime', w + .24, .16, d + .24, (0, H - .16, 0), color=BASE, skip='b')
    S.block(0, 0, w, d, H)
    with S.at(0, 0, 0, math.pi):
        stairs(S, 0, d / 2, 2.6, H, 2.4, cheeks=True, n=8)
    k, j = w / 2 - .25, d / 2 - .25
    for a, b in (((-k, j), (k, j)), ((k, j), (k, -j)), ((-k, -j), (-k, j)), ((-k, -j), (-1.6, -j)), ((1.6, -j), (k, -j))):
        rail(S, a, b, H, 'lime', 1.9, 'stone', color=BASE)
    with S.at(0, H, .5):
        openhall(S, 3, 8.6, 4.8, 3.2, base=.16, look='红绿步')
        board_(S, '問津', .16 + 3.2 - .74, 2.4 + .2, .52)


def snow_arch(S):
    """断桥残雪石坊：四柱三间，不起楼，横梁上刻字，柱头立着石兽座；柱上的对联只留两道浅槽，不写字。出土的只有几块构件，整座的样子是推测。"""
    C, xs = 0xc4c0b4, (-3.3, -1.5, 1.5, 3.3)
    for i, x in enumerate(xs):
        high = 5.2 if 0 < i < 3 else 4.2
        S.box('lime', .42, high, .42, (x, 0, 0), color=C, skip='b')
        S.box('lime', .52, .10, .52, (x, high, 0), color=BASE, skip='')
        S.put('lime', Part().lathe([(.16, 0), (.24, .10), (.22, .32), (.12, .44), (0, .48)], 6 if S.far else 12), (x, high + .10, 0), color=C)
        for f in (1, -1):  # 抱鼓石
            S.box('lime', .30, .95, .55, (x, 0, f * .46), color=BASE, skip='b', top=(1, .5))
            if not S.far and 0 < i < 3:
                S.box('lime', .26, 2.0, .03, (x, 1.3, f * .215), color=0xb3aea0, skip='k' if f > 0 else 'f')
        S.block(x, 0, .46, 1.5, 1.0)
        S.block(x, 0, .46, .46, high)
    for a, b, y in ((-3.3, -1.5, 3.0), (1.5, 3.3, 3.0), (-1.5, 1.5, 3.55)):
        w, m = b - a - .4, (a + b) / 2
        S.box('lime', w, .34, .30, (m, y, 0), color=C, skip='lr')
        S.box('lime', w, .52, .18, (m, y + .34, 0), color=0xd0ccc0, skip='tblr')
        S.box('lime', w, .30, .32, (m, y + .86, 0), color=C, skip='lr')
        S.block(m, 0, w, .3, y + 1.2, y)
    board_(S, '斷橋殘雪', 3.905, .10, .42) if not S.far else None


def cave():
    """桃花洞：一座石头山，南北一个直洞，水从里头过。捏的时候整座抬高一米三，做好再放下去，洞底就在水面以下。返回零件和挡路块。"""
    import stones_shizilin as SS
    UP = 1.3
    h = SS.Hill(None, 41, (-6.6, 6.6, -5.6, 5.6), [(0, 0, 6.4, 4.7, 4.7 + UP, (2.4, 1.0, 2.4, 1.0), 2.8), (-3.5, .7, 2.9, 3.4, 6.6 + UP, (2.7, 2.6, 2.2, 2.3), 2.1), (3.3, -.9, 2.7, 2.9, 5.8 + UP, (2.1, 2.2, 2.5, 2.2), 2.1)],
                caves=[([(0, -7.5), (0, 7.5)], 2.3, 2.6 + UP), ([(.2, -7.5), (.2, 7.5)], 1.35, 3.6 + UP)], faces=(9000, 700))  # 两层套着挖，顶上收成拱
    h.HIGH = 7.6 + UP
    h.peaks = [(-3.9, .6, 5.4 + UP, 7.2 + UP, .62), (3.6, -.9, 4.8 + UP, 6.3 + UP, .54)]
    h.loose = [(-5.6, 3.7, .8), (5.5, 3.4, .7), (5.7, -3.6, .9), (-5.4, -3.9, .7)]
    near, far = h.sculpt((17000, 1900))
    out = {}
    for key, part in (('桃花洞|q-taihu', near), ('桃花洞~far|q-taihu', far)):
        v, i = SS.coarse(part)
        v['position'] = v['position'] - np.array((0, UP, 0))
        out[key] = (v, i)
    y = -1.3
    solid = [{'box': [s * 4.35, 0, 4.1, 9.2], 'top': 5.4, 'low': y} for s in (1, -1)]
    solid += [{'box': [0, 0, 4.7, 9.2], 'top': 5.4, 'low': 2.2}]
    return out, solid


def ledge(S):
    """洞里靠西的一条石路：几块大石板搭在水边，比水面高一拃多。"""
    n = 5 if S.far else 11
    rng = np.random.default_rng(6)
    L, z = 15., -7.5
    for i in range(n):
        k = L / n
        S.box('lime', 1.26 + .10 * rng.random(), 1.5, k - .05, (-1.72, -1.24 + .02 * rng.random(), z + k * (i + .5)), color=(0x9b968a, 0x8f8b80, 0xa5a093)[i % 3], skip='b')
    S.block(-1.76, 0, 1.36, L, .28, -1.3)


if __name__ == '__main__':
    M = Marks('sijing-e', '圆明园四十景：西北角五景', 'ming')
    M.more = {'names': SJ2.BOARDS}
    big = lambda w, h=7: ((w * .55, h * 1.05, w * 1.25), (0, h * .42, 0))
    side = lambda w, h=7: ((w * 1.2, h * .6, w * .45), (0, h * .42, 0))
    into = lambda d, h=1.7: ((0, h, d), (0, h * .9, 0))
    M.add('安佑宫殿', anyou, [big(42, 15), into(9., 3.4), ((9, 5, 17), (0, 5, 0))])
    M.add('安佑月台', moon, big(28, 9))
    M.add('安佑门', gate_yellow, [big(24, 9), into(9, 2.4)])
    M.add('琉璃坊', glazed_arch, big(16, 8))
    M.add('木坊', pailou_, big(13, 7))
    M.add('华表', huabiao, big(6, 8))
    M.add('碑亭', octa, big(11, 9), body=GOLDY, stone=True, rail_=False)
    M.add('重檐八角亭', octa, big(11, 9))
    M.add('黄井亭', lambda S: redress(S, wellhouse, glaze(GOLDY, GOLDY)), big(6, 4))
    M.add('燎亭', burner, big(4, 4))
    M.add('黄配殿', side_yellow, [big(20, 8), into(5., 2.2)])
    for tag, tile in (('黄墙', GOLDY), ('灰墙', None)):
        for n, L in (('八', 8.), ('四', 4.)):
            M.add(tag + n, redwall, big(L, 4), L=L, h=3.3 if tile else 2.9, tile=tile)
    M.add('角门', sidegate, big(5, 5))
    M.add('山门', temple_gate, [big(16, 7), into(9, 1.9)])
    M.add('寺角楼', bell, big(8, 10))
    M.add('方佛殿', square, [big(18, 11), into(7., 2.4)])
    M.add('佛殿五', SJ4.temple, [big(20), into(5.4, 2.4)])
    M.add('佛楼七', foulou, [big(25, 10), into(5., 2.2), side(25, 10)])
    M.add('楼栏', loft_rail, [])
    M.add('楼栏桥', loft_rail, [], bridge=True)
    M.add('穿堂', through, [((13, 5, 11), (0, 1.5, 0)), ((0, 2, 7), (0, 1.6, 0))])
    M.add('天桥', skybridge, [((14, 6, 16), (0, 2, 0))])
    M.add('转角楼', corner_house, [((13, 9, 15), (0, 3, 0))])
    M.add('石拱门', stone_gate, big(9, 6))
    M.add('幡杆', pole_banner, big(9, 11))
    M.add('敞轩五', openhall, [big(19), into(6, 2)], n=5, w=16.6, d=7.6, h=3.6, base=.55, look='红绿步')
    M.add('书楼五', foulou, [big(20, 9), into(5, 2)], front=True, n=5, w=16.8, d=7.4, h1=3.5, h2=3.0, base=.5, look='绿绿步', red=False, room=room_shu)
    M.add('书堂五', lodge, [big(20), into(4.8, 2.2)], n=5, w=17., d=8.8, h=3.7, porch=1.5, base=.5, look='褐褐步', room=room_shu)
    M.add('眉月轩', crescent, [((24, 14, 34), (0, 1, 8)), ((0, 3, 2), (0, 2, 13)), ((-3, 24, -26), (0, 0, 6))])
    M.add('问津台', ferry_hall, [big(14, 7), ((-9, 5, -12), (0, 2, 0))])
    M.add('雪坊', snow_arch, big(9, 5))
    M.add('洞中石路', ledge, big(8, 4))
    for part, front, back in (('匾羹墙', '羹牆愾慕', '雲日瞻依'), ('匾勋华', '勳華式煥', '謨烈重光'), ('匾德配', '德配清寧', '功隆作述')):
        M.add(part, both_sides, [], front=front, back=back, y=4.7 + 1.0 - 1.30, z=.20, high=.72)
    FO, LOU2, SHU = .7 + 4.0 - .78, .6 + 3.7 + .22 + 3.2 - .82, .5 + 3.7 - .74
    for part, words, y, z in (('匾莲花', '蓮花法藏', LOU2, 4.22), ('匾极乐', '極樂世界', LOU2, 4.22), ('匾一天', '一天喜色', LOU2, 4.22), ('匾仁应', '仁應殿', FO, 4.72), ('匾和感', '和感殿', FO, 4.72), ('匾晏安', '晏安殿', FO, 4.72),
                              ('匾抒藻', '抒藻軒', SHU, 4.62), ('匾涵远', '涵遠齋', SHU, 4.62), ('匾桃花坞', '桃花塢', SHU, 4.62), ('匾翠照', '翠照樓', .5 + 3.5 + .22 + 3.0 - .80, 3.92), ('匾竹深', '竹深荷淨', .5 + 3.5 + .22 + 3.0 - .80, 3.92), ('匾楞严', '楞嚴壇', .5 + 3.2 - .72, 3.5 * math.cos(math.pi / 8) + .2)):
        M.add(part, SJ3.tablet, [], words=words, y=y, z=z, high=.46 if part == '匾楞严' else .6)
    if 'join' not in args() and (not M.only or '桃花洞' in M.only.split(',')):
        import pickle
        kept = Y_.KEEP.parent / 'pieces' / '桃花洞.pkl'
        if not ('since' in args() and kept.exists() and kept.stat().st_mtime > float(args()['since'])):
            parts, solid = cave()
            print('[桃花洞]', {k: len(i) // 3 for k, (_, i) in parts.items()}, flush=True)
            kept.write_bytes(pickle.dumps({'parts': parts, 'solid': solid, 'lamps': []}))
            if 'shot' in args():
                import stones_shizilin as SS
                SS.kit.WORK = MINE
                v, i = parts['桃花洞|q-taihu']
                SS.show('桃花洞', (v, i))
                for k, e in enumerate(((0, -13, 1.7, 0, 0, 2.2, 26), (13, -15, 5, 0, 0, 2.4, 30))):
                    SS.kit.look(MINE / f'build-桃花洞{k or ""}.jpg', e[:3], e[3:6], (1000, 640), e[6], 16, sun=(48, 0, 30), power=4.2, sky=.6)
    elif 'join' in args():
        M.add('桃花洞', None)
    if 'join' in args():
        M.only = None
    M.save({})
