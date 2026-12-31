"""圆明园四十景第三批：福海一圈十一景要新做的房子。写成 public/walk/marks/sijing-c.bin，走近福海才下载（见 walk-sijing-hai.ts）。小殿、书斋、亭子、游廊用前两批的。
依据：《钦定日下旧闻考》卷八十二；1744 年《圆明园四十景图》里这十一幅（只在网页上看过）。
方壶胜境 前楼上下各五间，见书；水里三座重檐方亭（当中黄瓦、两边青绿瓦）、伸出去的白石台、红廊子、后头两排三座楼，照画；每座楼多大、石台多宽是推测。
蓬岛瑶台 门三间、正殿七间，见书；门上的小阁照画，样子是推测。
曲院风荷 九孔石桥，桥两头各一座牌坊，见书和画；桥多高、孔多大是推测。
夹镜鸣琴 石桥上盖重檐方亭，桥下一个方口，照画。广育宫的红墙、两根旗杆照画，大小和朝向是推测。
高台亭 高石台上的重檐方亭，两峰插云、望瀛洲都用它，照画。
敞着门能走进去的殿，柱子宽深和第一批的殿七、殿五、殿三一样；屋里摆设没有查到，是示意。
坐标同 marks_late_lib：x 东、y 上、z 南，正面朝 +z。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import marks_sijing2 as SJ2  # noqa: E402
OLD_NAMES = list(SJ2.BOARDS)
import marks_changchun as CC  # noqa: E402
from marks_changchun import *  # noqa: E402,F401,F403
from marks_changchun import apron, twotier  # noqa: E402

MINE = Path('D:/Projects/myProject/虹桥试做/圆明园/三批')
if MINE.exists():  # 试拍的图、做好的件存在自己的文件夹，不和别处的混
    kit.WORK = buildings_lib.WORK = MINE
    Y_.KEEP = MINE / 'clay'
    Y_.KEEP.mkdir(exist_ok=True)
# 匾上的字接在第二批后面，前七条次序不能动：网页上两批合用一张字帖
SJ2.BOARDS[:] = OLD_NAMES + ['蓬島瑤臺', '方壺勝境', '平湖秋月', '接秀山房', '澡身浴德', '別有洞天', '四宜書屋', '廓然大公', '曲院風荷', '涵虛朗鑑', '夾鏡鳴琴', '鏡中閣', '廣育宮', '金鰲', '玉蝀', '瓊華樓', '噦鸞殿']
YEL, GRN, TEAL, BLU = 0xc08a2a, 0x3f7350, 0x2f6a68, 0x33578f
MARBLE_ = 0xd6d2c6
glaze = lambda body, edge: {'tile': ('q-glaze', body), 'ridge': ('q-glaze', edge)}


# ---------- 屋里 ----------
def room_yuan(S, w, d, h, porch, X):
    """园子里的正殿：当中屏风和坐榻，两边书架、方桌、椅子。没有查到，是示意。"""
    back = -d / 2
    folds(S, back + .75, min(4.4, w * .34), 2.1)
    couch(S, 0, back + 1.55, 2.5)
    for s in (1, -1):
        table(S, s * 2.35, back + 1.2, .8, .5, .84, color=TAN)
        vase(S, s * 2.35, .84, back + 1.2, 1.1, (0x5d7f92, 0xb9c4bd)[s > 0])
        shelf_(S, s * (w / 2 - 1.4), back + .42, 1.7, 2.0, 0, 5 + s)
        hanging(S, s * (w / 2 - .24), 1.0, -porch / 2 - .2, 1.7, 2.0, -s * math.pi / 2)
        if w > 14:
            table(S, s * (w / 2 - .8), .5, .5, .5, .76)
            for z in (-.3, 1.3):
                chair_(S, s * (w / 2 - .8), z, -s * math.pi / 2)
    if d > 9.5:
        posts_in(S, X[1:-1], back + 4.0, h)


def room_miao(S, w, d, h, porch, X):
    """小庙里：供桌、香炉、神龛。不做神像。"""
    back = -d / 2
    S.box('q-lacquer', 2.6, .9, 1.1, (0, 0, back + .9), skip='b')
    S.box('q-gilt', 2.3, 1.7, .9, (0, .9, back + .85), skip='b')
    S.box('tint', 1.8, 1.4, .04, (0, 1.0, back + 1.32), color=0x8c2b22, skip='k')
    S.block(0, back + .9, 2.6, 1.1, 2.6)
    table(S, 0, back + 2.3, 2.0, .6, .9, color=TAN)
    censer(S, 0, back + 3.1, .9)


# ---------- 石台 ----------
def stone_seat(S, x, z, w, d, top, low=-1.3):
    """水里的白石台子：石身一层层，顶上压面石挑出一点。"""
    with S.at(x, 0, z):
        S.box('lime', w - .16, top - .18 - low, d - .16, (0, low, 0), color=0xbdb8ab, skip='bt')
        if not S.far:
            for y in np.arange(.10, top - .3, .36):
                S.box('lime', w - .10, .05, d - .10, (0, y, 0), color=0xa9a497, skip='bt')
        S.box('lime', w, .18, d, (0, top - .18, 0), color=MARBLE_, skip='b')
        S.block(0, 0, w, d, top, low)


def fence_(S, pts, y, gaps=()):
    """白石栏杆，顺着点走；gaps 里的点两边留口。"""
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b)
        ux, uz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        cut = sorted((max(0, t - g / 2), min(L, t + g / 2)) for gx, gz, g in gaps for t in [(gx - a[0]) * ux + (gz - a[1]) * uz] if abs((gx - a[0]) * uz - (gz - a[1]) * ux) < .6 and -.1 < t < L + .1)
        at = 0
        for p, q in [*cut, (L, L)]:
            if p - at > .6:
                rail(S, (a[0] + ux * at, a[1] + uz * at), (a[0] + ux * p, a[1] + uz * p), y, 'lime', 2.6, 'stone', color=MARBLE_)
            at = max(at, q)


def into_water(S, x, z, turn, wide=3.4):
    """从台子边一级级下到水里。"""
    with S.at(x, 0, z, turn):
        S.put('lime', even_treads(Part(), wide, 1.5, 2.6, 8), (0, -.5, 0), color=STEP)
        for s in (1, -1):
            S.box('lime', .36, 1.4, 2.6, (s * (wide / 2 + .18), -.9, 1.3), color=0xbdb8ab, skip='b')


def fanghu_front(S):
    """方壶胜境伸进水里的石台。原点在当中那座亭子底下；岸在北边（-z）。"""
    T = 1.0
    stone_seat(S, 0, -44, 92, 20, T)
    stone_seat(S, 0, -21.5, 4.8, 25.2, T - .004)
    stone_seat(S, 0, 0, 20, 9, T)
    stone_seat(S, 0, 0, 9, 20, T - .004)
    for s in (1, -1):
        stone_seat(S, s * 32, -27, 5.0, 14.2, T - .004)
        stone_seat(S, s * 32, -14, 13, 13, T)
        into_water(S, s * 32, -7.5, 0, 3.0)
    into_water(S, 0, 10, 0)
    into_water(S, 10, 0, math.pi / 2)
    into_water(S, -10, 0, -math.pi / 2)
    g = .3
    cross = [(4.5, -10), (4.5, -4.5), (10, -4.5), (10, 4.5), (4.5, 4.5), (4.5, 10), (-4.5, 10), (-4.5, 4.5), (-10, 4.5), (-10, -4.5), (-4.5, -4.5), (-4.5, -10)]
    fence_(S, [(x - g * math.copysign(1, x), z - g * math.copysign(1, z)) for x, z in cross], T, [(0, 10 - g, 3.8), (10 - g, 0, 3.8), (-10 + g, 0, 3.8)])
    for s in (1, -1):
        fence_(S, [(s * (2.4 - g), -34), (s * (2.4 - g), -10)], T)
        fence_(S, [(s * (2.4 - g), -34.3), (s * 29.5, -34.3)], T)
        fence_(S, [(s * 34.5, -34.3), (s * 45.7, -34.3), (s * 45.7, -53.7), (s * 5, -53.7)], T, [(s * 45.7, -44, 4.0), (s * 15, -53.7, 4.0)])
        for k in (-1, 1):
            fence_(S, [(s * 32 + k * 2.2, -34), (s * 32 + k * 2.2, -20.5)], T)
        a, b = s * 32 - 6.2, s * 32 + 6.2
        fence_(S, [(s * 32 - 2.2, -20.2), (a, -20.2), (a, -7.8), (b, -7.8), (b, -20.2), (s * 32 + 2.2, -20.2)], T, [(s * 32, -7.8, 3.4)])
        with S.at(s * 46, 0, -44, s * math.pi / 2):
            stairs(S, 0, 0, 3.6, T, 2.7, n=6)
        with S.at(s * 15, 0, -54, math.pi):
            stairs(S, 0, 0, 3.6, T, 2.7, n=6)
    with S.at(0, 0, -54, math.pi):
        stairs(S, 0, 0, 7.0, T, 2.7, n=6)
    if not S.far:  # 台面的石板缝：白石板一块块
        for x in np.arange(-44, 45, 4.0):
            S.box('lime', .05, .006, 19.4, (x, T, -44), color=0xa9a497, skip='blrfk')
        for z in np.arange(-52, -34, 3.0):
            S.box('lime', 91.4, .006, .05, (0, T + .001, z), color=0xa9a497, skip='blrfk')


def fanghu_back(S):
    """方壶胜境后头的两层台地：前一排三座楼在 1.4 米上，后一排在 2.8 米上。原点在两层交界往北两米。"""
    for w, z0, z1, low, top in ((84, 2, 26, 0, 1.4), (84, -28, 2, 0, 2.8)):
        m, d = (z0 + z1) / 2, z1 - z0
        S.box('brick', w - .2, top - .2, d - .2, (0, low, m), color=0xa9a89f, skip='bt')
        S.box('lime', w, .20, d, (0, top - .2, m), color=MARBLE_, skip='b')
        S.block(0, m, w, d, top)
        if not S.far:
            S.box('brick', w - 1.6, .012, d - 1.6, (0, top, m), skip='blrfk')
    stairs(S, 0, 26, 6.4, 1.4, 3.4, n=9)
    for s in (1, -1):
        stairs(S, s * 26, 26, 3.6, 1.4, 3.4, n=9)
        with S.at(0, 1.4, 0):
            stairs(S, s * 13.5, 2, 3.6, 1.4, 3.4, n=9)
        fence_(S, [(s * 3.4, 25.7), (s * 41.7, 25.7), (s * 41.7, 2.3)], 1.4, [(s * 26, 25.7, 4.2)])
        fence_(S, [(s * .1, 1.7), (s * 41.7, 1.7), (s * 41.7, -27.7), (s * .1, -27.7)], 2.8, [(s * 13.5, 1.7, 4.2)])


# ---------- 楼、亭 ----------
def tower_(S, body, edge, words=None, room=None, skirt_=False, **k):
    """琉璃瓦的两层楼：body 是屋面，edge 是屋脊和檐口。skirt_：两层当中加一圈腰檐，成重檐。"""
    redress(S, lambda T: SJ2.longlou(T, room=room, base=.5, **k), glaze(body, edge))
    w, d, h1, h2 = k['w'], k['d'], k['h1'], k['h2']
    if skirt_:
        with S.at(0, .5 + h1 - .92, 0):
            redress(S, lambda T: apron(T, w + .3, d + .3, .1, .82, 1.25), glaze(body, edge))
    if words:
        board_(S, words, .5 + h1 + .22 + h2 - .80, d / 2 + .22, .62)


def kiosk(S, body=None, edge=None, r=3.0, h=3.1, base=.5, terrace_=0.):
    if body is None:
        return twotier(S, r=r, h=h, base=base, terrace_=terrace_)
    redress(S, lambda T: twotier(T, r=r, h=h, base=base, terrace_=terrace_), glaze(body, edge))


def mirror_gate(S):
    """蓬岛瑶台的门：三间，当中一间前后敞着；屋顶后半截上立一座小方阁，重檐，阁里就是镜中阁。"""
    lodge(S, n=3, w=10.4, d=6.0, h=3.4, top='xie', porch=1.1, base=.6, open_=True, look='红红步')
    y, w = 4.55, 3.7
    with S.at(0, y, -.4):
        S.box('q-lacquer', w + .3, 1.5, w + .3, skip='b')
        with S.at(0, 1.5, 0):
            S.box('q-lacquer', w + 1.0, .14, w + 1.0, skip='')
            storey(S, 3, w, w, 2.1, .35, '红红步', up=True)
            e = w / 2 + .40
            for i in range(4):
                with S.at(0, 0, 0, i * math.pi / 2):
                    balcony(S, (-e, e), (e, e), .14)
            S.box('q-paint', w, .2, w, (0, 2.1, 0), skip='tb')
            with S.at(0, 2.3, 0):
                redress(S, lambda T: apron(T, w, w, .55, .75, .8), glaze(YEL, GRN))
            S.box('q-lacquer', w - 1.1, .5, w - 1.1, (0, 3.0, 0), skip='tb')
            with S.at(0, 3.45, 0):
                redress(S, lambda T: tent(T, 4, (w - 1.1) / math.sqrt(2), 1.5, .8), glaze(YEL, GRN))
    board_(S, '鏡中閣', .6 + 3.4 - .72, 3.0 + .22, .55)


def boathouse(S):
    """船坞：立在水边的长棚子，南头敞着进船，两边砖墙，灰瓦卷棚。"""
    L_, w = 22., 7.4
    for s in (1, -1):
        S.box('brick', .5, 3.9, L_, (s * w / 2, -1.3, 0), skip='tb')
        S.box('lime', .62, .16, L_ + .1, (s * w / 2, 2.6, 0), color=BASE, skip='')
        S.block(s * w / 2, 0, .6, L_, 3.4, -1.3)
        for z in np.linspace(-L_ / 2 + .2, L_ / 2 - .2, 8):
            post(S, s * w / 2, z, .9, .14, y=2.76, foot=False)
    S.box('brick', w, 5.0, .4, (0, -1.3, -L_ / 2), skip='b')
    S.block(0, -L_ / 2, w, .5, 3.4, -1.3)
    S.box('q-lacquer', w, .5, .24, (0, 3.2, L_ / 2 - .1), skip='')
    for z in np.linspace(-L_ / 2 + .2, L_ / 2 - .2, 2 if S.far else 8):
        S.box('q-lacquer', w, .28, .22, (0, 3.4, z), skip='')
    with S.at(0, 3.72, 0, math.pi / 2):
        juan(S, L_, w, 'xuan', .85, gable='brick')


# ---------- 桥 ----------
def nine_arch(S, L=96., wide=5.4, rise=4.6):
    """曲院风荷的九孔石桥，中间高两头低，越往两头孔越小。桥面高低和走路用的弧线一样：rise ×（1 −（2x ÷ L）²）。"""
    deck = lambda x: rise * (1 - (2 * x / L) ** 2)
    P = 9.2
    mids = [((i - 4) * P, 3.35 - .30 * abs(i - 4)) for i in range(9)]
    xs = np.linspace(-L / 2, L / 2, (24 if S.far else 64) + 1)
    top = Part()
    for a, b in zip(xs, xs[1:]):
        top.quad((a, deck(a), wide / 2), (b, deck(b), wide / 2), (b, deck(b), -wide / 2), (a, deck(a), -wide / 2))
    S.put('lime', top, color=0xb7b2a5)
    crown = lambda c, r: deck(abs(c) + r) - .5
    face, belly, ring = Part(), Part(), Part()

    def under(x):
        c, r = min(mids, key=lambda q: abs(q[0] - x))
        return -1.3 if abs(x - c) >= r - 1e-6 else crown(c, r) - r * .92 + r * .92 * math.sqrt(max(0, 1 - ((x - c) / r) ** 2))
    m = 4 if S.far else 14
    cut = sorted({*[round(x, 4) for x in xs], *[round(c + r * math.sin(math.pi * (k / m - .5)), 4) for c, r in mids for k in range(m + 1)]})
    for a, b in zip(cut, cut[1:]):
        c, r = min(mids, key=lambda q: abs(q[0] - (a + b) / 2))
        hole, e = abs((a + b) / 2 - c) < r, 1e-5
        ya, yb = (max(-1.3, under(max(a, c - r + e))), max(-1.3, under(min(b, c + r - e)))) if hole else (-1.3, -1.3)
        for s in (1, -1):
            q = [(a, ya, s * wide / 2), (b, yb, s * wide / 2), (b, deck(b) - .02, s * wide / 2), (a, deck(a) - .02, s * wide / 2)]
            face.quad(*(q if s > 0 else [q[1], q[0], q[3], q[2]]))
        if hole:
            belly.quad((a, ya, -wide / 2), (b, yb, -wide / 2), (b, yb, wide / 2), (a, ya, wide / 2))
    S.put('lime', face, color=0xc6c1b3).put('lime', belly, color=0x8f8b80)
    for c, r in mids:
        low = crown(c, r) - r * .92
        for x in (c - r, c + r):
            if low > -1.25:
                S.put('lime', Part().quad(*[(x, y, z) for y, z in ((-1.3, wide / 2), (-1.3, -wide / 2), (low, -wide / 2), (low, wide / 2))][::1 if x < c else -1]), color=0x8f8b80)
        pts = [(c + r * math.sin(t), low + r * .92 * math.cos(t)) for t in np.linspace(-math.pi / 2, math.pi / 2, 5 if S.far else 15)]
        for s in (1, -1):
            for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                ring.beam((x0, y0 + .02, s * wide / 2), (x1, y1 + .02, s * wide / 2), .16, .30, skip='bf')
    S.put('lime', ring, color=MARBLE_)
    edge = [-L / 2 + 3] + [q for c, r in mids for q in (c - r, c + r)] + [L / 2 - 3]
    for a, b in zip(edge[::2], edge[1::2]):  # 桥墩：挡船；迎水背水各一个分水尖
        x, w = (a + b) / 2, b - a
        S.block(x, 0, w, wide, max(.3, deck(abs(x)) - 1.2), -1.3)
        if abs(x) > 42:
            continue
        for s in (1, -1):
            with S.at(x, 0, s * wide / 2, 0 if s > 0 else math.pi):
                y1, n = max(.35, min(1.0, deck(abs(x)) - 1.2)), Part()
                n.quad((-w / 2, -1.3, 0), (0, -1.3, .9), (0, y1, .9), (-w / 2, y1, 0)).quad((0, -1.3, .9), (w / 2, -1.3, 0), (w / 2, y1, 0), (0, y1, .9)).face([(-w / 2, y1, 0), (0, y1, .9), (w / 2, y1, 0)], [(0, 0)] * 3)
                S.put('lime', n, color=0xa9a497)
    balus(S, L, wide, deck, 16 if S.far else 44, 24)


def balus(S, L, wide, deck, k, n):
    """顺着桥面弧线的石栏：望柱、栏板、寻杖。"""
    for s in (1, -1):
        z = s * (wide / 2 - .16)
        for i in range(n):
            x, half = -L / 2 + L * (i + .5) / n, L / n / 2
            S.block(x, z, 2 * half + .02, .34, max(deck(x - half), deck(x + half), deck(x)) + .92, min(deck(x - half), deck(x + half)) - .1)
        q = Part()
        for i in range(k):
            a, b = -L / 2 + L * i / k, -L / 2 + L * (i + 1) / k
            for up, th, hh in ((.40, .12, .56), (.82, .17, .13)) if not S.far else ((.45, .13, .75),):
                q.beam((a, deck(a) + up, z), (b, deck(b) + up, z), th, hh)
            q.beam((a, deck(a) - .10, s * (wide / 2 + .03)), (b, deck(b) - .10, s * (wide / 2 + .03)), .16, .24)
            for x in (a, b) if i == k - 1 else (a,):
                S.box('lime', .24, 1.12, .24, (x, deck(x) - .05, z), color=MARBLE_, skip='b')
                if not S.far:
                    S.put('lime', once(('ming', 'knob'), lambda: Part().lathe([(.08, 0), (.12, .06), (.11, .16), (0, .24)], 8)), (x, deck(x) + 1.07, z), color=MARBLE_)
        S.put('lime', q, color=MARBLE_)


def mirror_bridge(S, L=24., wide=5.2, rise=2.8):
    """夹镜鸣琴：石桥当中一个方口过水，桥上一座重檐四角方亭，路从亭子当中穿过去。"""
    deck = lambda x: rise * (1 - (2 * x / L) ** 2)
    half, lid = 2.5, 1.75
    xs = sorted({*np.linspace(-L / 2, L / 2, (12 if S.far else 30) + 1).round(4).tolist(), -half, half})
    top, face = Part(), Part()
    for a, b in zip(xs, xs[1:]):
        top.quad((a, deck(a), wide / 2), (b, deck(b), wide / 2), (b, deck(b), -wide / 2), (a, deck(a), -wide / 2))
        low = lid if abs(a + b) / 2 < half else -1.3
        for s in (1, -1):
            q = [(a, low, s * wide / 2), (b, low, s * wide / 2), (b, deck(b) - .02, s * wide / 2), (a, deck(a) - .02, s * wide / 2)]
            face.quad(*(q if s > 0 else [q[1], q[0], q[3], q[2]]))
    S.put('lime', top, color=MARBLE_).put('lime', face, color=0xb9b4a6)
    S.put('lime', Part().quad((-half, lid, -wide / 2), (half, lid, -wide / 2), (half, lid, wide / 2), (-half, lid, wide / 2)), color=0x8f8b80)
    for s in (1, -1):
        q = [(s * half, -1.3, wide / 2), (s * half, -1.3, -wide / 2), (s * half, lid, -wide / 2), (s * half, lid, wide / 2)]
        S.put('lime', Part().quad(*(q if s < 0 else q[::-1])), color=0x8f8b80)
        S.block(s * (half + 3.2), 0, 6.4, wide, 1.2, -1.3)
        S.box('lime', 2 * half + 1.2, .34, .12, (0, lid, s * (wide / 2 + .04)), color=MARBLE_, skip='')  # 方口上的石过梁
    balus(S, L, wide, deck, 6 if S.far else 12, 16)
    r, h = 2.32, 3.0
    with S.at(0, deck(r) - .02, 0):
        w = 2 * r
        for i in range(4):
            through = i % 2 == 1  # 东西两面走人
            with S.at(0, 0, 0, i * math.pi / 2):
                for x in (-r,) if through else (-r, -r * .4, r * .4):
                    post(S, x, r, h, .13, foot=False)
                    S.block(x, r, .26, .26, deck(r) + h, deck(r))
                beams(S, np.array([-r, r]), r, h, 0, .5, small=False, over=.08)
                if not S.far:
                    fringe(S, (-r + .13, r), (r - .13, r), h - .34)
        S.box('q-lacquer', w - .1, .05, w - .1, (0, h - .04, 0), skip='tlrkf')
        S.box('q-paint', w, .2, w, (0, h, 0), skip='tb')
        with S.at(0, h + .2, 0):
            apron(S, w, w, .7, 1.0, 1.0)
        k = w - 1.4
        for i in range(4):
            S.box('q-lacquer', k, .5, .08, Y(i * math.pi / 2) @ A(0, h + 1.1, k / 2 - .05), i * math.pi / 2, skip='tbk')
            beams(S, np.array([-k / 2, k / 2]), k / 2, h + 1.70, i * math.pi / 2, .5, small=False, over=.05)
        with S.at(0, h + 1.74, 0):
            tent(S, 4, k / math.sqrt(2), 1.8, .95)
        board_(S, '夾鏡鳴琴', h - .72, r + .2, .5)


# ---------- 广育宫 ----------
def guangyu(S):
    """半山上的小庙：四米高的石台，一道长台阶，红墙、门、三间殿；台下两根旗杆。原点在整组当中，朝南。"""
    T, w, z0, z1 = 4.2, 24., -14., 8.
    m, d = (z0 + z1) / 2, z1 - z0
    S.box('brick', w - .2, T - .2, d - .2, (0, 0, m), color=0xa9a89f, skip='bt')
    S.box('lime', w, .2, d, (0, T - .2, m), color=BASE, skip='b')
    S.block(0, m, w, d, T)
    stairs(S, 0, z1, 4.2, T, 9.4, cheeks=True, n=25)
    with S.at(0, T, 0):
        for a, b in (((-11.6, 5.0), (-3.0, 5.0)), ((3.0, 5.0), (11.6, 5.0)), ((11.6, 5.0), (11.6, -13.6)), ((11.6, -13.6), (-11.6, -13.6)), ((-11.6, -13.6), (-11.6, 5.0))):
            L_, t = math.dist(a, b), -math.atan2(b[1] - a[1], b[0] - a[0])
            with S.at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, t):
                S.box('lime', L_, .4, .62, color=BASE, skip='b')
                S.box('q-wall', L_, 1.9, .5, (0, .4, 0), skip='tb')
                S.box('q-glaze', L_ + .1, .16, .9, (0, 2.3, 0), color=0x4b5a55, skip='')
                S.box('q-glaze', L_ + .1, .18, .36, (0, 2.46, 0), color=0x4b5a55, skip='b')
                S.block(0, 0, L_, .62, 2.6)
        with S.at(0, 0, 4.4):
            redress(S, lambda Q_: lodge(Q_, n=1, w=5.0, d=3.0, h=3.0, top='xie', porch=.6, base=.2, open_=True, look='红红步', steps_=False), {'white': ('q-wall', None), **glaze(0x9c7430, GRN)})
        with S.at(0, 0, -7.2):
            redress(S, lambda Q_: lodge(Q_, n=3, w=10.6, d=6.8, h=3.6, top='xie', porch=1.3, base=.6, look='红红步', room=room_miao), {'white': ('q-wall', None), **glaze(0x9c7430, GRN)})
            board_(S, '廣育宮', .6 + 3.6 - .74, 3.4 + .22, .58)
    for s in (1, -1):
        x, z = s * 7.4, 12.4
        S.box('lime', 1.0, .7, 1.0, (x, 0, z), color=BASE, skip='b')
        S.put('q-lacquer', Part().lathe([(.16, 0), (.09, 11.4)], 6 if S.far else 10), (x, 0, z))
        S.put('q-gilt', Part().lathe([(.10, 0), (.20, .12), (.12, .34), (0, .5)], 6 if S.far else 10), (x, 11.4, z))
        S.block(x, z, 1.0, 1.0, 11.)
        p = Part()
        n = 2 if S.far else 8
        for i in range(n):
            y0, y1 = 10.6 - 4.4 * i / n, 10.6 - 4.4 * (i + 1) / n
            f = lambda y: .10 * math.sin(y * 2.1)
            p.quad((.12, y1, f(y1)), (.86, y1, f(y1) * 1.6), (.86, y0, f(y0) * 1.6), (.12, y0, f(y0))).quad((.86, y1, f(y1) * 1.6), (.12, y1, f(y1)), (.12, y0, f(y0)), (.86, y0, f(y0) * 1.6))
        S.put('tint', p, (x, 0, z), color=0xb04a2c)


def tablet(S, words, y, z, high=.6):
    """单挂的匾：同一座殿几处合用，匾另挂。"""
    if S.far:
        S.box('tint', high * len(words) * .92, high, .06, (0, y, z), color=0x24476f, skip='k')
    else:
        board_(S, words, y, z, high)


if __name__ == '__main__':
    M = Marks('sijing-c', '圆明园四十景：福海一圈', 'ming')
    M.more = {'names': SJ2.BOARDS}
    big = lambda w, h=7: ((w * .55, h * 1.05, w * 1.25), (0, h * .42, 0))
    side = lambda w, h=7: ((w * 1.2, h * .6, w * .45), (0, h * .42, 0))
    into = lambda d, h=1.7: ((0, h, d), (0, h * .9, 0))
    M.add('敞殿七', lodge, [big(27, 8), into(5.6, 2.4)], n=7, w=24.6, d=10.4, h=4.3, porch=1.6, base=.75, look='红红步', room=room_yuan)
    M.add('敞殿五', lodge, [big(20), into(4.8, 2.2)], n=5, w=17.0, d=8.8, h=3.8, porch=1.5, base=.6, look='红绿步', room=room_yuan)
    M.add('敞殿三', lodge, [big(14), into(4.2, 2.1)], n=3, w=10.8, d=7.6, h=3.6, porch=1.4, base=.5, look='绿红步', room=room_yuan)
    M.add('镜中阁', mirror_gate, [big(15, 10), side(15, 10)])
    M.add('方壶楼', tower_, [big(24, 10), into(6., 2.1)], body=GRN, edge=YEL, words='方壺勝境', room=room_yuan, n=5, w=21.6, d=8.2, h1=3.9, h2=3.2)
    M.add('方壶黄楼', tower_, big(18, 10), body=YEL, edge=GRN, words='噦鸞殿', n=5, w=15.6, d=6.8, h1=3.6, h2=3.0)
    M.add('方壶绿楼', tower_, big(14, 10), body=GRN, edge=YEL, n=3, w=11.4, d=6.2, h1=3.4, h2=2.9)
    M.add('琼华楼', tower_, big(19, 12), body=BLU, edge=YEL, words='瓊華樓', skirt_=True, n=5, w=16.6, d=7.6, h1=4.4, h2=3.4)
    M.add('方壶中亭', kiosk, big(12, 9), body=YEL, edge=GRN, r=3.3, h=3.6, base=.5)
    M.add('方壶侧亭', kiosk, big(11, 9), body=TEAL, edge=YEL, r=2.9, h=3.3, base=.4)
    M.add('方壶台', fanghu_front, [((50, 26, 66), (0, 0, -20)), ((14, 5, 24), (0, .5, 0))])
    M.add('方壶后台', fanghu_back, [((40, 24, 70), (0, 0, 0))])
    M.add('船坞', boathouse, [big(16, 9)])
    M.add('九孔桥', nine_arch, [((40, 14, 62), (0, 0, 0)), ((14, 4, 20), (4, 1.6, 0))])
    M.add('坊楔', pailou, big(11, 6), widths=[2.6, 4.2, 2.6], high=4.2, tile=0x6b706c)
    M.add('夹镜桥', mirror_bridge, [big(18, 8), side(18, 8)])
    M.add('广育宫', guangyu, [((16, 14, 34), (0, 4, 0)), ((26, 12, 8), (0, 4, -2)), ((0, 6.2, 1.5), (0, 5.6, -9))])
    M.add('高台亭', kiosk, big(14, 9), r=2.7, terrace_=1.7)
    for part, words, y, z in (('匾蓬岛', '蓬島瑤臺', .75 + 4.3 - .82, 5.42), ('匾廓然', '廓然大公', .75 + 4.3 - .82, 5.42), ('匾洞天', '別有洞天', .6 + 3.8 - .76, 4.62), ('匾四宜', '四宜書屋', .6 + 3.8 - .76, 4.62), ('匾曲院', '曲院風荷', .6 + 3.8 - .76, 4.62), ('匾涵虚', '涵虛朗鑑', .6 + 3.8 - .76, 4.62),
                              ('匾平湖', '平湖秋月', .5 + 3.6 - .74, 4.02), ('匾接秀', '接秀山房', .5 + 3.6 - .74, 4.02), ('匾澡身', '澡身浴德', .5 + 3.6 - .74, 4.02), ('匾金鳌', '金鰲', 3.86, .21), ('匾玉蝀', '玉蝀', 3.86, .21)):
        M.add(part, tablet, [], words=words, y=y, z=z, high=.72 if z < 1 else .62)
    if 'join' in args():
        M.only = None
    M.save({})
