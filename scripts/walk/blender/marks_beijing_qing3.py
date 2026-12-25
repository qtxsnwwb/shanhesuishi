"""清代北京的第三份：前门大街两边的铺面、幌子、行业招牌。写成 public/walk/marks/beijing-qing-c.bin。
只存几种样子，由 src/lib/timeline/walk-qianmen.ts 沿街一间挨一间拼起来。
门面的做法（冲天牌楼、挂檐板、栏杆拍子、排子窗、柜台）照现存和老照片里的老北京铺面，幌子照清末的样子，都是示意；1790 年的某一家长什么样没有查到。
每种样子：门面在 z=0，朝 +z，身子往后，原点在门面正中的地上。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_qing_lib import *  # noqa: E402,F401,F403

M = Marks('beijing-qing-c', '清代北京铺面', 'ming')
RED, DARK, GREEN, BLUE = 0x7a2e20, 0x4a3022, 0x2f5a47, 0x2c4a6e
GOODS = {'布': (0x2f4f7a, 0x8c2f2a, 0xc9a24a, 0x3d6b52, 0xd8cdb4, 0x6a3a63), '药': (0x6a4630, 0x7a5238, 0x5a3b28, 0xe0d8c4), '茶': (0x8a9a62, 0x9c3b2a, 0x4d6b4a, 0xb0905a), '酒': (0x3a2c22, 0x5a3a28, 0x8c2f2a), '靴': (0x1f1c1c, 0x2b2626, 0xe6dfcc), '帽': (0x1f1c1c, 0x9c2b22, 0x3a2c22), '钱': (0x4a3022, 0x6a4630, 0xb08a3a), '饭': (0xc9c2ae, 0x7a5238, 0x9c3b2a)}


def gable(S, w, d, h, y, z=0., over=.35, ridge=True):
    """硬山的两坡瓦顶，y 是檐口。"""
    a, b = d / 2 + over, w / 2 + .06
    s = math.hypot(a, h)
    p = Part()
    n = 1 if S.far else 4
    f = lambda t: (a * (1 - t), h * (t * .8 + t * t * .2))
    for k in range(n):
        (z0, y0), (z1, y1) = f(k / n), f((k + 1) / n)
        u, v0, v1 = 2 * b / 2.4, k / n * s / 2.4, (k + 1) / n * s / 2.4
        p.quad((-b, y0, z0), (b, y0, z0), (b, y1, z1), (-b, y1, z1), [(0, v0), (u, v0), (u, v1), (0, v1)])
        p.quad((b, y0, -z0), (-b, y0, -z0), (-b, y1, -z1), (b, y1, -z1), [(0, v0), (u, v0), (u, v1), (0, v1)])
    S.put('tile', p, (0, y, z))
    g = Part()
    prof = [f(k / n) for k in range(n + 1)]
    cut = [(d / 2, h * .04)] + [(z1, y1) for z1, y1 in prof[1:-1] if z1 < d / 2]
    for f1 in (1, -1):  # 山墙尖，顺着瓦面收
        q = [(d / 2, 0), *cut, (0, h - .02), *[(-a1, b1) for a1, b1 in cut[::-1]], (-d / 2, 0)]
        q = [(f1 * w / 2, b1, a1) for a1, b1 in q]
        g.face(q if f1 < 0 else q[::-1], [(c[2] / 2.4, c[1] / 2.4) for c in (q if f1 < 0 else q[::-1])])
        for g1 in (1, -1):  # 博风：封住瓦边
            for (z0, y0), (z1, y1) in zip(prof, prof[1:]):
                e = [(f1 * b, y0 - .22, g1 * z0), (f1 * b, y0 + .02, g1 * z0), (f1 * b, y1 + .02, g1 * z1), (f1 * b, y1 - .22, g1 * z1)]
                g.face(e if f1 * g1 > 0 else e[::-1], [(0, 0)] * 4)
                e = [(f1 * w / 2, y0 - .22, g1 * z0), (f1 * b, y0 - .22, g1 * z0), (f1 * b, y1 - .22, g1 * z1), (f1 * w / 2, y1 - .22, g1 * z1)]
                g.face(e if f1 * g1 > 0 else e[::-1], [(0, 0)] * 4)
    S.put('brick', g, (0, y, z))
    if S.far:
        return
    q = Part().quad((-b, -.12, a), (b, -.12, a), (b, 0, a), (-b, 0, a)).quad((-b, -.12, a - .5), (b, -.12, a - .5), (b, -.12, a), (-b, -.12, a))
    S.put('timber', q, (0, y, z), color=DARK)
    if ridge:
        S.box('ridge', 2 * b, .3, .22, (0, y + h - .06, z), skip='b')
        for x in (-b, b):
            S.box('ridge', .2, .55, .26, (x * .985, y + h - .04, z), skip='b', top=(.5, .8))


def shell(S, W, h, D=6., deep=2.5):
    """砖山墙、后墙、台子、里头的板壁和货架。"""
    S.box('brick', W, .16, D, (0, 0, -D / 2), skip='b')
    for s in (1, -1):
        S.box('brick', .34, h, D, (s * (W / 2 - .17), .1, -D / 2), skip='tb')
    S.box('brick', W, h, .3, (0, .1, -D + .15), skip='tb')
    S.box('timber', W - .6, h, .1, (0, .1, -deep), color=0x3a281e, skip='tbk')
    S.block(0, -D / 2, W, D, h + 1.2)


def shelves(S, W, h, kind, deep=2.5, seed=1):
    if S.far:
        return
    rng = np.random.default_rng(seed)
    bags = {}
    for k, y in enumerate(np.linspace(.95, h - .75, 3)):
        S.box('timber', W - .8, .05, .42, (0, y, -deep + .26), color=0x6a4630, skip='')
        x = -W / 2 + .6
        while x < W / 2 - .7:
            c = GOODS[kind][rng.integers(len(GOODS[kind]))]
            w = rng.uniform(.18, .34)
            if kind in '酒饭':
                bags.setdefault(c, Part()).lathe([(.09, 0), (.15, .10), (.14, .26), (.06, .34)], 6, at=(x + w / 2, y + .05, -deep + .26))
            elif kind == '布':
                bags.setdefault(c, Part()).box(w, rng.uniform(.16, .5), .32, (x + w / 2, y + .05, -deep + .26), None, 'bk')
            else:
                bags.setdefault(c, Part()).box(w * .8, rng.uniform(.18, .34), .26, (x + w / 2, y + .05, -deep + .26), None, 'bk')
            x += w + rng.uniform(.03, .14)
    for c, p in bags.items():
        S.put('timber', p, color=c)


def counter(S, a, b, z=-.55, color=0x5a3426):
    S.box('timber', b - a, .92, .55, ((a + b) / 2, .12, z), color=color, skip='b')
    if not S.far:
        S.box('timber', b - a + .1, .06, .66, ((a + b) / 2, 1.04, z), color=0x2f1f18, skip='')
        for x in np.arange(a + .35, b - .2, .62):
            S.box('timber', .46, .52, .03, (x, .32, z + .285), color=0x74452f, skip='k')


def posts(S, xs, h, z=0., color=RED, r=.12):
    for x in xs:
        if S.far:
            S.box('timber', r * 2, h, r * 2, (x, .1, z), color=color, skip='tb')
        else:
            S.put('q-lacquer', pillar(), (x, .1, z), scale=(r, h, r)).box('stone', .36, .16, .36, (x, .04, z), skip='b')


def band(S, W, y, z, high=.5, row='board', n=None):
    """挂檐板：彩画一条，下边一溜如意头。"""
    lo, hi = V(row)
    u = max(1, round(W / 3)) if n is None else n
    S.put('q-paint', Part().quad((-W / 2, y, z), (W / 2, y, z), (W / 2, y + high, z), (-W / 2, y + high, z), [(0, lo), (u, lo), (u, hi), (0, hi)]))
    if S.far:
        return
    S.box('timber', W, .07, .12, (0, y + high, z - .02), color=GREEN, skip=''), S.box('timber', W, .05, .08, (0, y - .03, z), color=0xb08a3a, skip='')
    drop = Part()
    m = round(W / .3)
    for i in range(m):
        drop.box(W / m * .82, .13, .04, (-W / 2 + (i + .5) * W / m, y - .16, z), None, 'tk', bottom=(.3, 1))
    S.put('timber', drop, color=RED)


def lattice(S, a, b, y0, y1, z, rows=(0, 1)):
    n = max(1, round((b - a) / (y1 - y0) * 1.6))
    S.put('q-door', Part().quad((a, y0, z), (b, y0, z), (b, y1, z), (a, y1, z), [(0, rows[0]), (n, rows[0]), (n, rows[1]), (0, rows[1])]))


def chong(S, kind, seed):
    """冲天牌楼式的门面：四根柱子冲出檐子，柱间一层层花板、小瓦檐。大买卖家的样子。"""
    W, h = 7.6, 3.3
    shell(S, W, h), shelves(S, W, h, kind, seed=seed)
    xs = [-3.55, -1.35, 1.35, 3.55]
    top = [5.6, 7.2, 7.2, 5.6]
    for x, t in zip(xs, top):
        posts(S, [x], t, .1, r=.13)
        S.put('q-bronze' if not S.far else 'timber', Part().lathe([(.17, 0), (.2, .12), (.12, .3), (.17, .42), (0, .6)], 4 if S.far else 8), (x, t + .1, .1), color=BLUE if S.far else None)
    for (a, b), y, roof_ in (((xs[0], xs[1]), 3.0, 4.75), ((xs[1], xs[2]), 3.3, 5.75), ((xs[2], xs[3]), 3.0, 4.75)):
        with S.at((a + b) / 2, 0, .12):
            w = b - a - .24
            band(S, w, y, .02, .55, 'board', 1)
            lattice(S, -w / 2, w / 2, y + .62, y + 1.12, .0, (.62, .98))
            band(S, w, y + 1.2, .02, .42, 'small', 1)
            if roof_ > 5:
                S.box('timber', w, .75, .06, (0, y + 1.66, 0), color=0x1d1613, skip='b')
                across(S, KINDS[kind], w * .92, .62, y + 1.72, .04)
            with S.at(0, roof_, 0):
                gable(S, w + .1, .9, .5, .05, 0, .12, ridge=not S.far)
    S.box('timber', W - .3, .12, 2.4, (0, h, -1.2), color=DARK, skip='')
    counter(S, -3.3, -1.4), counter(S, 1.4, 3.3)
    gable(S, W, 3.7, 1.5, h + .1, -4.15)


def across(S, name, w, h, y, z):
    """横着写的行当，从右往左。"""
    i, n, k = NAMES.index(name), len(name), 1 / 12
    u, v, one, p = i % 4 / 4, 1 - i // 4 * k, min(h, w / n), Part()
    for j in range(n):
        a, b = u + j / 16, u + (j + 1) / 16
        x1 = one * (n / 2 - j)
        p.quad((x1 - one, y, z), (x1, y, z), (x1, y + h, z), (x1 - one, y + h, z), [(a, v - k), (b, v - k), (b, v), (a, v)])
    S.put('q-name', p)


def erceng(S, kind, seed):
    """两层楼：楼上一排菱花窗，外头挑出一条栏杆走廊。"""
    W, h, up = 8.4, 3.2, 2.7
    H = h + up
    shell(S, W, H), shelves(S, W, h, kind, seed=seed)
    xs = [-3.95, -1.4, 1.4, 3.95]
    posts(S, xs, H, .0), posts(S, xs, H, .95, r=.09)
    S.box('timber', W, .16, 1.3, (0, h, .4), color=0x5a3b28, skip='')
    band(S, W - .1, h - .28, 1.06, .46, 'board')
    lattice(S, -3.9, 3.9, h + .2, H - .35, -.05)
    if S.far:
        S.box('timber', W, .7, .05, (0, h + .16, 1.), color=RED, skip='b')
    else:
        r = Part().box(W - .1, .07, .09, (0, h + .92, 1.), skip='').box(W - .1, .05, .06, (0, h + .3, 1.), skip='').box(W - .1, .05, .06, (0, h + .66, 1.), skip='')
        for x in np.arange(-W / 2 + .2, W / 2, .24):
            r.box(.045, .62, .045, (x, h + .3, 1.), None, 'tb')
        S.put('timber', r, color=RED)
        counter(S, -3.7, -1.5), counter(S, 1.5, 3.7)
    band(S, W - .1, H - .3, 1.04, .42, 'small')
    gable(S, W, 6.4, 2., H + .12, -2.35, .55)


def pingding(S, kind, seed):
    """平顶拍子：前头一间平顶，檐口一圈挂檐板，上头砖花女儿墙，后头接瓦房。"""
    W, h = 6.4, 3.25
    shell(S, W, h), shelves(S, W, h, kind, seed=seed)
    posts(S, [-2.95, -1.05, 1.05, 2.95], h, .05)
    S.box('timber', W + .2, .2, 3., (0, h, -.95), color=DARK, skip='')
    band(S, W + .2, h - .32, .56, .62, 'board')
    S.box('brick', W + .2, .75, .22, (0, h + .3, .4), skip='b')
    if not S.far:
        S.box('stone', W + .3, .08, .32, (0, h + 1.05, .4), skip='')
        for x in np.arange(-2.7, 2.8, .9):
            S.box('timber', .6, .42, .03, (x, h + .47, .53), color=0x8f8a7c, skip='k'), S.box('timber', .3, .22, .04, (x, h + .57, .54), color=0x55514a, skip='k')
        # 半边排子窗，半边敞着
        lattice(S, -2.85, -1.1, 1.15, h - .4, .0, (.3, 1)), S.box('brick', 1.8, 1.1, .2, (-1.98, .1, 0), skip='b')
    counter(S, 1.1, 2.8)
    gable(S, W, 3.8, 1.5, h + .15, -4.1)


def xiao(S, kind, seed):
    """小铺：一间半门脸，瓦檐直接下来，前头支一张布棚。"""
    W, h = 4.6, 2.9
    shell(S, W, h), shelves(S, W, h, kind, seed=seed)
    posts(S, [-2.1, .5, 2.1], h, .05, color=DARK, r=.1)
    S.box('timber', W - .2, .3, .16, (0, h - .25, .05), color=GREEN, skip='')
    counter(S, -1.9, .35)
    gable(S, W, 6.1, 1.9, h + .1, -3., .5)
    c = [0x5a6f86, 0xb3a583, 0x8f5a3c, 0x7c8a6a][seed % 4]
    n = 1 if S.far else 5
    p = Part()
    for k in range(n):
        t0, t1 = k / n, (k + 1) / n
        f = lambda t: (.3 + 1.75 * t, 2.62 - .5 * t - .16 * math.sin(t * math.pi))
        (z0, y0), (z1, y1) = f(t0), f(t1)
        p.quad((-W / 2 + .1, y1, z1), (W / 2 - .1, y1, z1), (W / 2 - .1, y0, z0), (-W / 2 + .1, y0, z0)).quad((W / 2 - .1, y1, z1), (-W / 2 + .1, y1, z1), (-W / 2 + .1, y0, z0), (W / 2 - .1, y0, z0))
    S.put('cloth', p, color=c)
    if not S.far:
        for x in (-W / 2 + .15, W / 2 - .15):
            S.put('timber', Part().beam((x, 0, 2.05), (x, 2.12, 2.05), .05, .05), color=0x7a5a3a)


# ---------- 幌子：挂在一根挑杆上，杆子从 z=0 伸到 1.4，离地 2.3 米以上 ----------
def arm(S, y=4.):
    S.put('timber', Part().beam((0, y, 0), (0, y + .12, 1.45), .035, .035), color=DARK)


def hang(S, y, to):
    S.put('timber', Part().beam((0, y, 1.25), (0, to, 1.25), .024, .024), color=0x2a2220)


def tassel(S, y, c=0xa52a22):
    S.put('cloth', Part().lathe([(.03, .42), (.05, .34), (.075, 0), (0, 0)], 6), (0, y, 1.25), color=c)


def h_yao(S):  # 药铺：一串方块膏药，底下两条鱼
    arm(S), hang(S, 4.05, 2.5)
    for i in range(3):
        y = 3.55 - i * .46
        S.put('timber', Part().box(.40, .40, .05, (0, -.20, 0), None, ''), (0, y, 1.25), Z45, color=0xe6dfcc)
        S.put('timber', Part().lathe([(.0, -.035), (.10, -.035), (.10, .035), (.0, .035)], 10), (0, y + .0, 1.25), spin('x', math.pi / 2), color=0x1d1613)
    for s in (1, -1):
        S.box('timber', .11, .36, .04, (s * .09, 2.3, 1.25), color=0xc9a24a, skip='', bottom=(.4, 1), top=(.5, 1))


def h_jiu(S):  # 酒铺：朱漆大葫芦
    arm(S), hang(S, 4.05, 3.8), tassel(S, 2.42)
    S.put('q-lacquer', Part().lathe([(0, 0), (.20, .05), (.26, .22), (.20, .40), (.10, .50), (.155, .64), (.14, .76), (.05, .86), (.035, .98), (0, 1.)], 12), (0, 2.82, 1.25))


def h_fan(S):  # 饭铺：罗圈底下垂一圈彩纸条
    arm(S), hang(S, 4.05, 3.5)
    S.put('timber', Part().lathe([(.27, 0), (.30, 0), (.30, .16), (.27, .16), (.27, 0)], 14), (0, 3.4, 1.25), color=0xc23a26)
    for c, k in ((0xc23a26, 0), (0xd9b04a, 1), (0xe6dfcc, 2)):
        p = Part()
        for i in range(k, 18, 3):
            a = i / 18 * 2 * math.pi
            p.add(Part().box(.085, .85, .012, (0, 0, .28), None, 'tb'), Y(a))
        S.put('cloth', p, (0, 2.55, 1.25), color=c)


def h_xue(S):  # 靴铺：木板锯的大靴子
    arm(S), hang(S, 4.05, 3.6)
    S.box('timber', .07, .75, .34, (0, 2.95, 1.12), color=0x1f1c1c, skip=''), S.box('timber', .07, .3, .66, (0, 2.68, 1.28), color=0x1f1c1c, skip='', top=(1, .8)), S.box('timber', .08, .09, .70, (0, 2.6, 1.28), color=0xe6dfcc, skip='')


def h_mao(S):  # 帽铺：一顶大红缨帽
    arm(S), hang(S, 4.05, 3.7), tassel(S, 2.83)
    S.put('timber', Part().lathe([(.36, 0), (.40, .05), (.22, .28), (.05, .42), (0, .43)], 14), (0, 3.28, 1.25), color=0x1f1c1c).put('cloth', Part().lathe([(.27, .20), (.21, .34), (.05, .46), (0, .47)], 12), (0, 3.29, 1.25), color=0xb02a20)
    S.put('q-gilt', Part().lathe([(0, 0), (.05, .04), (.05, .09), (0, .13)], 8), (0, 3.73, 1.25))


def h_qian(S):  # 钱铺：木头做的一串大钱
    arm(S), hang(S, 4.05, 2.5), tassel(S, 2.2)
    for i in range(4):
        S.put('q-gilt', Part().lathe([(.05, -.03), (.21, -.03), (.21, .03), (.05, .03), (.05, -.03)], 14), (0, 3.6 - i * .33, 1.25), spin('x', math.pi / 2) if i % 2 else spin('z', math.pi / 2))


def h_cha(S):  # 茶叶铺、绸缎庄：长条布幌。靛蓝、香色、月白；别用绿白红这类排法，像外国国旗
    arm(S)
    for z, c in ((.45, 0x2c3f5c), (.85, 0xa98648), (1.25, 0xa9bcc2)):
        S.put('cloth', Part().quad((.0, 0, -.16), (.0, 0, .16), (0, 1.35, .16), (0, 1.35, -.16)).quad((-.01, 0, .16), (-.01, 0, -.16), (-.01, 1.35, -.16), (-.01, 1.35, .16)), (0, 2.62, z), color=c)


def board(words):
    """立着挂的招牌：黑漆金字，两面都写，侧着伸到街上，顺街走过来看得见。"""
    def make(S):
        i, n, k = NAMES.index(words), len(words), 1 / 12
        u, v = i % 4 / 4, 1 - i // 4 * k
        w, h = .56, max(1.3, .5 * n + .1)
        y, z = 2.55, .85
        S.box('timber', .07, h + .16, w + .14, (0, y - .08, z), color=0x8a6a2f, skip='')
        S.put('timber', Part().beam((0, y + h + .1, 0), (0, y + h + .1, 1.2), .04, .04), color=DARK)
        p = Part()
        for f in (1, -1):
            for j in range(n):
                a, b = u + j / 16, u + (j + 1) / 16
                t, c = y + h - h * j / n, y + h - h * (j + 1) / n
                X = f * .045
                p.quad((X, c, z + f * w / 2), (X, c, z - f * w / 2), (X, t, z - f * w / 2), (X, t, z + f * w / 2), [(a, v - k), (b, v - k), (b, v), (a, v)])
        S.put('q-name', p)
    return make


Z45 = spin('z', math.pi / 4)
KINDS = {'布': '绸缎布匹', '药': '参茸药材', '茶': '香茶', '酒': '老酒', '靴': '京靴', '帽': '官帽', '钱': '兑换银钱', '饭': '南酒海味'}
for name, fn, kind in (('冲天甲', chong, '布'), ('冲天乙', chong, '药'), ('两层甲', erceng, '茶'), ('两层乙', erceng, '饭'), ('平顶甲', pingding, '靴'), ('平顶乙', pingding, '钱'), ('小铺甲', xiao, '酒'), ('小铺乙', xiao, '帽')):
    M.add('铺' + name, fn, kind=kind, seed=len(M.parts) + ord(name[-1]))
for name, fn in (('药', h_yao), ('酒', h_jiu), ('饭', h_fan), ('靴', h_xue), ('帽', h_mao), ('钱', h_qian), ('茶', h_cha), ('布', h_cha)):
    M.add('幌' + name, fn, None, lambda S: None)
for kind, words in KINDS.items():
    M.add('招' + kind, board(words), None, lambda S: None)
pack(M)
M.save()
