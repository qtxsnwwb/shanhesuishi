"""颐和园第二批（约 1896—1898 年）昆明湖上的件：桥、岛、石舫、东堤，写成 public/walk/marks/yihe-c.bin。前两份见 marks_yihe.py、marks_yihe2.py；依据和网址全在 docs/颐和园/资料.md。
有出处的：十七孔桥长 150 米、宽 8 米、十七个孔，望柱上蹲石狮；玉带桥单孔，净跨 11.38 米、券高约 7.5 米；廓如亭八角重檐、四十根柱子；石舫长约 36 米，石头船身，1893 年改的两层洋式木楼，刷成大理石的样子，两边有仿的轮子；荇桥三孔；涵虚堂光绪重建时改成一层；铜牛 1755 年铸；文昌阁光绪时改成两层。
照照片看的：玉带桥两头往上翘的弯，豳风桥当中方口、两边小拱，各桥亭子的样子，石舫一排半圆拱窗。
推测的：多数桥的长宽高，楼里的隔间、楼梯，桥亭在 1896 年是不是正好这个样子；治镜阁的残台；望柱上的狮子只做大形，一只只不细分。
桥面高低一律和走路用的弧线一样：rise ×（1 −（2x ÷ L）²）；玉带桥是 rise × cos²（πx ÷ L），见 walk-world.ts 的 Bridge.wave。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_yihe2 import *  # noqa: E402,F401,F403
from marks_yihe2 import _clip, stairs  # noqa: E402,F401
import marks_ymy_lib as Y_  # noqa: E402
from marks_changchun import CREAM, frieze  # noqa: E402
from marks_changchun2 import archwall  # noqa: E402
from marks_lion import lion_clay  # noqa: E402
from marks_qichun import RUN, steps_  # noqa: E402

STONE_, DARK_, ROAD = 0xd6d1c4, 0x8f8b80, 0xb7b2a5
lion = lambda faces: Y_.clay_part('颐石狮', faces, lambda: lion_clay(False).mesh('lion', 1), lion_clay)
hump = lambda rise, L: lambda x: rise * (1 - (2 * x / L) ** 2)
wave = lambda rise, L: lambda x: rise * math.cos(math.pi * x / L) ** 2 if abs(x) < L / 2 else 0.


def cub_clay():
    """望柱头上的小石狮：只有蹲着的身子、大头、两条前腿，一百多只共用一个形。脸朝 -y。"""
    c = Clay((-.55, -.75, 0), (.55, .65, 1.75), .035)
    c.join(c.path([(0, .24, .30), (0, .10, .70), (0, -.08, 1.05)], [.40, .34, .30], fine=3))
    c.join(c.egg((0, -.14, 1.32), (.34, .32, .32)), .06)
    c.join(c.egg((0, -.44, 1.24), (.18, .16, .13)), .05)
    for s in (1, -1):
        c.join(c.path([(s * .20, -.20, .85), (s * .24, -.42, .40), (s * .24, -.50, .08)], [.13, .11, .12], fine=3), .04)
        c.join(c.egg((s * .32, .14, .24), (.16, .30, .24)), .05)
        c.join(c.ball((s * .28, -.10, 1.56), .09), .03)
    return c.mesh('cub', 1)


# ---------- 桥身 ----------
def sides(p, a, b, ya, yb, deck, wide, plain, low):
    """桥洞上头的一条桥墙。上沿、下沿都压在石线底下，角点是黑的，所以中间再分两道，看得见的那一条才不会跟着发黑。"""
    ta, tb = deck(a) - .02, deck(b) - .02
    room = min(ta - ya, tb - yb)
    rows = [(ya, yb), (ta, tb)] if plain or room < low + .27 else [(ya, yb), (ya + low, yb + low), (ta - .25, tb - .25), (ta, tb)]
    for s in (1, -1):
        for (l0, l1), (h0, h1) in zip(rows, rows[1:]):
            q = [(a, l0, s * wide / 2), (b, l1, s * wide / 2), (b, h1, s * wide / 2), (a, h0, s * wide / 2)]
            p.quad(*(q if s > 0 else [q[1], q[0], q[3], q[2]]))


def body(S, L, wide, deck, holes, color=0xc6c1b3, foot=-1.3, wall=None, sharp=True):
    """桥身：桥面、两边桥墙、桥洞。holes 是 (离正中多远, 半宽, 洞顶多高, 样子)；样子 arch 半圆往上拉长，flat 平梁方口。洞脚伸到水底下。"""
    xs = np.linspace(-L / 2, L / 2, ((14 if len(holes) > 9 else 24) if S.far else 48) + 1)
    top, face, belly, ring = Part(), Part(), Part(), Part()
    for a, b in zip(xs, xs[1:]):
        top.quad((a, deck(a), wide / 2), (b, deck(b), wide / 2), (b, deck(b), -wide / 2), (a, deck(a), -wide / 2))
    S.put('lime', top, color=ROAD)

    def under(x, hole):
        c, r, hi, kind = hole
        u = min(1., abs(x - c) / r)
        return hi if kind == 'flat' else max(foot, foot + (hi - foot) * (1 - u ** 2.6) ** .5 if hi - foot > r * 1.35 else hi - r + r * math.sqrt(max(0, 1 - u * u)))
    many = len(holes) > 9
    m = (4 if many else 6) if S.far else 12 if many else 16
    cut = sorted({*[round(float(x), 4) for x in xs], *[round(c + r * math.sin(math.pi * (k / m - .5)), 4) for c, r, _, _ in holes for k in range(m + 1)]})
    of = lambda x: next((h for h in holes if abs(x - h[0]) < h[1]), None)
    for a, b in zip(cut, cut[1:]):
        h = of((a + b) / 2)
        ya, yb = (under(a, h), under(b, h)) if h else (foot, foot)
        sides(face, a, b, ya, yb, deck, wide, S.far or not h, .40 if h and h[3] == 'flat' else .24)
        if h:
            belly.quad((a, ya, -wide / 2), (b, yb, -wide / 2), (b, yb, wide / 2), (a, ya, wide / 2))
    S.put('lime', face, color=wall or color).put('lime', belly, color=DARK_)
    for c, r, hi, kind in holes:
        low = under(c + r, (c, r, hi, kind))
        if low > foot + .05:  # 洞两边直着的墙
            for x in (c - r, c + r):
                S.put('lime', Part().quad(*[(x, y, z) for y, z in ((foot, wide / 2), (foot, -wide / 2), (low, -wide / 2), (low, wide / 2))][::1 if x < c else -1]), color=DARK_)
        if kind == 'flat':
            for s in (1, -1):
                S.box('lime', 2 * r + 1., .36, .14, (c, hi, s * (wide / 2 + .04)), color=STONE_, skip='')
            continue
        pts = [(c + r * math.sin(t), under(c + r * math.sin(t), (c, r, hi, kind))) for t in np.linspace(-math.pi / 2, math.pi / 2, 7 if S.far else 15 if many else 19)]
        pts = [p for p in pts if p[1] > -.5]
        for s in (1, -1):
            for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                ring.beam((x0, y0 + .02, s * wide / 2), (x1, y1 + .02, s * wide / 2), .16, .34, skip='bf')
    if ring.f and not (S.far and many):
        S.put('lime', ring, color=STONE_)
    # 挡船的桥墩，水里还有分水尖
    edge = [-L / 2 + 1.5] + [q for c, r, _, _ in holes for q in (c - r, c + r)] + [L / 2 - 1.5]
    for i, (a, b) in enumerate(zip(edge[::2], edge[1::2])):
        x, w = (a + b) / 2, b - a
        S.block(x, 0, w, wide, max(.3, min(deck(a), deck(b)) - .9), foot)
        if not sharp or i in (0, len(holes)) or w > 4:
            continue
        for s in (1, -1):
            with S.at(x, 0, s * wide / 2, 0 if s > 0 else math.pi):
                y1, n, e = max(.35, min(1.1, deck(abs(x)) - 1.2)), Part(), min(1.1, w * .6)
                n.quad((-w / 2, foot, 0), (0, foot, e), (0, y1, e), (-w / 2, y1, 0)).quad((0, foot, e), (w / 2, foot, 0), (w / 2, y1, 0), (0, y1, e)).face([(-w / 2, y1, 0), (0, y1, e), (w / 2, y1, 0)], [(0, 0)] * 3)
                S.put('lime', n, color=0xa9a497)
    for c, r, hi, kind in holes:  # 拱圈靠墩的地方低，船身会蹭，挡一下
        if kind != 'flat' and r > 3:
            for s in (1, -1):
                S.block(c + s * (r - .25), 0, .5, wide, max(.4, under(c + r - .5, (c, r, hi, kind)) - .1), foot)


def rails(S, L, wide, deck, k, n, head='knob', skip=()):
    """顺着桥面的石栏：望柱、栏板、寻杖。head 是柱头：knob 莲子，lion 石狮。k 段，挡人的块 n 段。"""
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
                if head == 'lion':  # 一百多根，方方的就行，省面
                    q.beam((x, deck(x) - .05, z), (x, deck(x) + 1.07, z), .24, .24)
                else:
                    S.box('lime', .24, 1.12, .24, (x, deck(x) - .05, z), color=STONE_, skip='b')
                if S.far:
                    continue
                if head == 'lion':
                    S.put('lime', Y_.clay_part('颐望柱狮二', 156, cub_clay), (x, deck(x) + 1.06, z), 0 if s < 0 else math.pi, scale=(.30, .30, .30), color=0xc9c4b6)
                else:
                    S.put('lime', once(('ming', 'knob'), lambda: Part().lathe([(.08, 0), (.12, .06), (.11, .16), (0, .24)], 8)), (x, deck(x) + 1.07, z), color=STONE_)
        S.put('lime', q, color=STONE_)


def tread_lines(S, L, wide, deck, a, b, gap=.34):
    """陡的那几段铺石级：一条条压边石。a、b 是离正中多远。"""
    if S.far:
        return
    p = Part()
    for i in range(int((b - a) / gap)):
        for s in (1, -1):
            x = s * (a + (i + .5) * gap)
            p.beam((x, deck(x) + .012, -wide / 2 + .35), (x, deck(x) + .012, wide / 2 - .35), .07, .05)
    S.put('lime', p, color=0xcac5b8)


# ---------- 桥上的亭子 ----------
def shelter(S, y, kind, w, d, h=3.0, look=None, k=.5):
    """桥亭：重檐，路顺着 x 从亭子当中穿过去。kind：八角（w 是角到角的一半）、方、长方。y 是亭子地面。"""
    foot = y + h
    with S.at(0, y, 0):
        if kind == '八角':
            for i in range(8):
                with S.at(0, 0, 0, i * math.pi / 4):
                    e, z = w * S8, w * C8
                    post(S, e, z, h, .14, foot=False)
                    S.block(e, z, .28, .28, foot, y)
                    beams(S, np.array([-e, e]), z, h, 0, k, small=False, over=.07)
                    fringe(S, (-e + .14, z), (e - .14, z), h - .32)
                    if i % 4 != 2:
                        low_rail(S, (-e + .14, z), (e - .14, z), color=0x8c2f20)
                    r2 = w - 1.0
                    S.box('q-lacquer', 2 * r2 * S8, .62, .08, (0, h + 1.05, r2 * C8 - .05), skip='tbk')
                    beams(S, np.array([-r2 * S8, r2 * S8]), r2 * C8, h + 1.72, 0, k * .95, small=False, over=.05)
            with S.at(0, h + .06, 0):
                skirt(S, 8, w, w - .95, .85, 1.05)
            with S.at(0, h + 1.76, 0):
                tent(S, 8, w - 1.0, 2.1, .9)
            S.put('q-paint', cell(octa(0, 0, w - .15, 0), 'teal'), (0, h - .16, 0))
            return
        n = 3 if w > d * 1.2 else 1
        for t, a, b, m in ((0, w, d, n), (math.pi / 2, d, w, 1), (math.pi, w, d, n), (-math.pi / 2, d, w, 1)):
            X = bays(a, m, 1.3) if m > 1 else np.array([-a / 2, -a * .22, a * .22, a / 2]) if n == 1 and t in (0, math.pi) else np.array([-a / 2, a / 2])
            with S.at(0, 0, 0, t):
                for x in X[:-1]:
                    post(S, x, b / 2, h, .14, foot=False)
                    S.block(x, b / 2, .28, .28, foot, y)
                for p, q in zip(X, X[1:]):
                    fringe(S, (p + .14, b / 2), (q - .14, b / 2), h - .32)
                    if t in (0, math.pi):
                        low_rail(S, (p + .14, b / 2), (q - .14, b / 2), color=0x8c2f20)
                beams(S, X[[0, -1]] if m == 1 else X, b / 2, h, 0, k, small=False, over=.08)
        S.box('q-lacquer', w - .1, .05, d - .1, (0, h - .04, 0), skip='tlrkf')
        S.box('q-paint', w, .2, d, (0, h, 0), skip='tb')
        with S.at(0, h + .2, 0):
            apron(S, w, d, .8, 1.05, .95)
        a, b = w - 1.6, d - 1.6
        for i in range(4):
            p, q = (a, b) if i % 2 == 0 else (b, a)
            S.box('q-lacquer', p, .5, .08, Y(i * math.pi / 2) @ A(0, h + 1.1, q / 2 - .05), i * math.pi / 2, skip='tbk')
            beams(S, np.array([-p / 2, p / 2]), q / 2, h + 1.72, i * math.pi / 2, k * .95, small=False, over=.05)
        with S.at(0, h + 1.76, 0):
            if kind == '方':
                tent(S, 4, a / math.sqrt(2), 1.95, .95)
            else:
                juan(S, a, b, 'xie', .95, gable='white', gcolor=CREAM, step=.40)


def dike_bridge(S, L, wide, rise, holes, top=None, w=0, d=0, h=3.0, wall=None, sill=0.):
    """西堤上带亭子的桥。"""
    deck = hump(rise, L)
    body(S, L, wide, deck, holes, wall=wall)
    rails(S, L, wide, deck, 8 if S.far else max(10, round(L / 1.9)), 16)
    tread_lines(S, L, wide, deck, L * .30, L * .47)
    if top:
        shelter(S, deck((w if top == '八角' else w / 2)) - .02, top, w, d, h)


def bridge_17(S):
    """十七孔桥：长 150 米、宽 8 米，十七个孔当中大两头小；两头桥栏外各蹲一对石兽。"""
    L, wide, rise, N, P = 150., 8., 7.0, 17, 7.75
    deck = hump(rise, L)
    holes = []
    for i in range(N):
        c = (i - 8) * P
        r = 3.35 - .17 * abs(i - 8)
        holes.append((c, r, deck(abs(c) + r) - .62, 'arch'))
    body(S, L, wide, deck, holes, color=0xcdc8ba)
    rails(S, L, wide, deck, 16 if S.far else 63, 40, 'lion')
    if not S.far:
        for s in (1, -1):  # 桥墙上口一道突出来的石线
            q = Part()
            for i in range(40):
                a, b = -L / 2 + L * i / 40, -L / 2 + L * (i + 1) / 40
                q.beam((a, deck(a) - .24, s * (wide / 2 + .05)), (b, deck(b) - .24, s * (wide / 2 + .05)), .14, .12)
            S.put('lime', q, color=STONE_)
    for a in (1, -1):
        for s in (1, -1):
            x, z = a * (L / 2 - 1.0), s * (wide / 2 + .75)
            S.box('lime', 1.5, .7, .95, (x, 0, z), color=0xc9c4b6)
            S.put('lime', lion(80 if S.far else 1500), (x, .7, z), a * math.pi / 2, scale=(.82, .82, .82), color=0xc2bdaf)
            S.block(x, z, 1.5, 1.0, 2.2)


def jade_belt(S):
    """玉带桥：一个蛋形的高拱，桥面两头往上翘，汉白玉。绣漪桥也借它的样子。"""
    L, wide, rise = 40., 6.4, 8.3
    deck = wave(rise, L)
    n = 40 if not S.far else 20
    foot, R, top = -1.3, 5.69, 7.5
    low = lambda x: top * max(0, 1 - (abs(x) / R) ** 2.35) ** .62 if abs(x) < R else foot
    xs = sorted({*np.linspace(-L / 2, L / 2, n * 2 + 1).round(4).tolist(), *[round(R * math.sin(math.pi * (k / (12 if S.far else 30) - .5)), 4) for k in range((12 if S.far else 30) + 1)]})
    road, face, belly, ring = Part(), Part(), Part(), Part()
    for a, b in zip(xs, xs[1:]):
        road.quad((a, deck(a), wide / 2), (b, deck(b), wide / 2), (b, deck(b), -wide / 2), (a, deck(a), -wide / 2))
        hole = abs((a + b) / 2) < R
        ya, yb = (max(0, low(a)), max(0, low(b))) if hole else (foot, foot)
        if abs(a) >= R - 1e-4 and hole:
            ya = foot
        if abs(b) >= R - 1e-4 and hole:
            yb = foot
        sides(face, a, b, ya, yb, deck, wide, S.far or not hole, .30)
        if hole:
            belly.quad((a, ya, -wide / 2), (b, yb, -wide / 2), (b, yb, wide / 2), (a, ya, wide / 2))
    S.put('lime', road, color=0xcbc6b9).put('lime', face, color=0xdcd8cc).put('lime', belly, color=0xa09c90)
    pts = [(R * math.sin(t), low(R * math.sin(t) * .9999)) for t in np.linspace(-math.pi / 2, math.pi / 2, 11 if S.far else 31)]
    pts[0], pts[-1] = (-R, -.3), (R, -.3)
    for s in (1, -1):
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            ring.beam((x0, y0 + .05, s * wide / 2), (x1, y1 + .05, s * wide / 2), .16, .42, skip='bf')
    S.put('lime', ring, color=0xe6e2d8)
    if not S.far:  # 桥墙上隐约的条石缝
        for s in (1, -1):
            for y in np.arange(.7, 6., .7):
                x1 = max(x for x in np.linspace(0, L / 2, 200) if deck(x) > y + .5)
                x0 = max([x for x in np.linspace(0, R, 100) if low(x) > y - .3] or [0]) + .5
                for e in (1, -1):
                    if x1 - x0 > 1:
                        S.box('lime', x1 - x0, .03, .02, (e * (x0 + x1) / 2, y, s * (wide / 2 + .005)), color=0xb5b0a3, skip='k')
    rails(S, L, wide, deck, 10 if S.far else 26, 30)
    tread_lines(S, L, wide, deck, 2.6, L * .47, .36)
    for s in (1, -1):  # 只为挡船；都压在桥面底下，不能绊着人
        for a, b, top_ in ((R + .1, 6.4, 2.4), (6.4, 9.6, 3.2), (9.6, 13.4, 1.4), (13.4, 16.4, .4)):
            S.block(s * (a + b) / 2, 0, b - a, wide, top_, foot)


def jiehu(S):
    """界湖桥：西堤最北头，三个方口的平桥，只有石栏，没有亭子。"""
    dike_bridge(S, 36., 6.2, 2.5, [(0, 2.9, 1.62, 'flat'), (-7.4, 2.4, 1.2, 'flat'), (7.4, 2.4, 1.2, 'flat')])


def binfeng(S):
    """豳风桥：当中一个平梁方口，两边墩子外头各一个小拱，上面长方重檐亭。"""
    dike_bridge(S, 30., 6.6, 3.0, [(-6.6, 1.35, 1.35, 'arch'), (0, 2.8, 2.1, 'flat'), (6.6, 1.35, 1.35, 'arch')], '长方', 8.4, 5.0, wall=0xaaa08a)


def mirror(S):
    dike_bridge(S, 28., 7.0, 3.0, [(0, 2.7, 2.15, 'flat')], '八角', 3.35)


def silk(S):
    dike_bridge(S, 30., 6.8, 3.0, [(0, 2.8, 2.15, 'flat')], '方', 5.2, 5.2)


def willow(S):
    dike_bridge(S, 38., 6.6, 3.0, [(-7.2, 2.2, 1.5, 'flat'), (0, 2.8, 2.15, 'flat'), (7.2, 2.2, 1.5, 'flat')], '长方', 8.8, 5.0)


def xing(S):
    """荇桥：三孔，当中一孔大些能过小船，石墩的尖头上蹲石兽，桥上长方重檐亭。"""
    L, wide, rise = 34., 6.6, 3.2
    deck = hump(rise, L)
    dike_bridge(S, L, wide, rise, [(-6.8, 1.9, 1.75, 'flat'), (0, 2.7, 2.3, 'flat'), (6.8, 1.9, 1.75, 'flat')], '长方', 8.0, 5.0)
    for a in (1, -1):
        for s in (1, -1):
            S.put('lime', lion(160 if S.far else 1500), (a * 3.8, 1.0, s * (wide / 2 + .55)), 0 if s > 0 else math.pi, scale=(.44, .44, .44), color=0xc2bdaf)


def small_pailou(S):
    """三间四柱三楼的木牌楼，柱子不出头，灰瓦。荇桥两头、龙王庙前三座都用它，匾上没有写字。"""
    widths, high = [2.1, 3.0, 2.1], 4.0
    xs = np.concatenate([[0], np.cumsum(widths)]) - sum(widths) / 2
    lift = [high, high + 1.0, high]
    for j, x in enumerate(xs):
        top = max(lift[i] for i in (j - 1, j) if 0 <= i < 3)
        S.put('q-lacquer', Part().lathe([(.22, 0), (.20, top)], 6 if S.far else 12), (x, 0, 0))
        S.box('q-marble', .74, 1.15, .74, (x, 0, 0), color=0xc9c4b6, skip='b')
        S.block(x, 0, .76, .76, top)
        if not S.far:
            S.box('q-marble', .82, .12, .82, (x, 1.15, 0), color=0xc9c4b6)
            for f in (1, -1):
                S.put('q-lacquer', Part().beam((0, .3, f * 1.6), (0, high - .9, f * .12), .13, .13), (x, 0, 0))
                S.box('q-marble', .4, .34, .4, (x, 0, f * 1.65), color=0xc9c4b6)
                S.block(x, f * 1.5, .34, .7, 1.2)
    for i in range(3):
        a, b, y = xs[i] + .19, xs[i + 1] - .19, lift[i]
        w, c = b - a, (a + b) / 2
        for f in (1, -1):
            t, X = (0., [a, b]) if f > 0 else (math.pi, [-b, -a])
            for name, y0, y1, z in (('small', y - 1.45, y - 1.12, .13), ('board', y - 1.12, y - .42, .05), ('big', y - .42, y, .15)):
                v0, v1 = Q.V(name)
                S.put('q-paint', Part().quad((X[0], y0, z), (X[1], y0, z), (X[1], y1, z), (X[0], y1, z), [(0, v0), (1, v0), (1, v1), (0, v1)]), turn=t)
        S.box('q-lacquer', w, .35, .25, (c, y - 1.455, 0), skip='lrfk')
        S.box('q-lacquer', w, .44, .29, (c, y - .425, 0), skip='lrfk')
        if not S.far:
            for s, x in ((1, a), (-1, b)):
                S.put('q-paint', cell(Part().slab([(0, 0), (0, -.45), (.16, -.34), (.4, -.16), (.7, 0)], .09), 'green'), (x, y - 1.45, 0), scale=(s, 1, 1))
        for f in (0, math.pi):
            dou(S, np.array([-w / 2, w / 2]) + (c if f == 0 else -c), .13, y, f, .50, .45, .38)
        with S.at(c, y + .46, 0):
            redress(S, lambda T: Q.roof(T, w + (.75 if i == 1 else .45), 1.8, .95, 'xie', over=.5, solid=False, lite=True, ends=not S.far, gable=.5, **GREY), Q.SWAP)


# ---------- 廓如亭、铜牛、文昌阁 ----------
def kuoru(S):
    """廓如亭：八角重檐的大亭，外圈二十四根圆柱、里头十六根方柱，一共四十根。"""
    T, r, R, h = .95, 9.4, 13.4, 4.3
    S.put('lime', octa(R, 0, R, T - .16), color=0xb4b0a4).put('lime', octa(R + .12, T - .16, R + .12, T), color=0xc9c4b6)
    S.put('brick', octa(R + .1, 0, 0, 0), (0, T + .005, 0), color=0x99958a)
    for i in range(4):
        S.block(0, 0, 2 * R * S8, 2 * R * C8, T, 0, i * math.pi / 4)
    for i in (0, 2, 4, 6):
        with S.at(0, 0, 0, i * math.pi / 4):
            stairs(S, 0, (R + .1) * C8, 4.4, T, 1.9, n=6)
    LANE[0] = .42
    with S.at(0, T, 0):
        for i in range(8):
            with S.at(0, 0, 0, i * math.pi / 4):
                e, z = r * S8, r * C8
                X = bays(2 * e, 3, 1.15)
                for x in X[1:]:
                    post(S, x, z, h, .21)
                    S.block(x, z, .42, .42, h)
                beams(S, X, z, h, 0, .8, small=not S.far, over=.09)
                dou(S, X[[0, -1]], z, h, 0, .5, 1.3, .5)
                for j, (a, b) in enumerate(zip(X, X[1:])):
                    fringe(S, (a + .21, z), (b - .21, z), h - .82)
                    if not (i % 2 == 0 and j == 1):
                        low_rail(S, (a + .21, z), (b - .21, z), color=0x8c2f20)
                e2, z2 = (r - 3.0) * S8, (r - 3.0) * C8
                for x in (0, e2):  # 里圈方柱，撑着上层檐
                    S.box('q-lacquer', .36, h + 2.3, .36, (x, 0, z2), skip='tb')
                    S.block(x, z2, .4, .4, h)
                S.box('q-lacquer', 2 * e2, .9, .1, (0, h + 1.5, z2 + .28), skip='tbk')
                beams(S, np.array([-e2, e2]) * 1.05, z2 + .30, h + 2.95, 0, .72, small=False, over=.06)
                dou(S, np.array([-e2, e2]), z2 + .30, h + 2.95, 0, .45, 1.2, .45)
        with S.at(0, h + .5, 0):
            skirt(S, 8, r, r - 2.6, 1.35, 1.95)
        with S.at(0, h + 3.4, 0):
            tent(S, 8, r - 2.6, 4.2, 1.3, top=False)
        S.put('q-paint', cell(octa(0, 0, r - .2, 0), 'teal'), (0, h - .02, 0))
        prof = [(.85, -.4), (.95, .05), (.55, .25), (.50, .5), (.92, .85), (.95, 1.25), (.6, 1.6), (.2, 1.85), (0, 2.0)]
        S.put('tint', Part().lathe(prof, 8 if S.far else 20), (0, h + 7.6, 0), color=0x8f8262)
        S.box('lime', 1.5, .5, 1.5, (0, 0, 0), color=0xb9b4a6)
        S.block(0, 0, 1.5, 1.5, .5)
    LANE[0] = .33


def ox_clay():
    """卧着的牛：腿蜷在身下，脖子粗短，昂着头往前看，弯角、横着的耳朵、尾巴贴着后腿。脸朝 -y。"""
    c = Clay((-.85, -1.65, 0), (.85, 1.45, 1.85), .022)
    c.join(c.path([(0, .98, .50), (0, .45, .64), (0, -.15, .66), (0, -.55, .70)], [.42, .52, .55, .46], (1.10, 1, .96), fine=6))
    c.join(c.egg((0, -.42, 1.04), (.26, .36, .20)), .14)  # 肩上鼓起的一块
    c.join(c.egg((0, .86, .82), (.30, .26, .16)), .12)  # 胯骨
    for s in (1, -1):
        c.join(c.egg((s * .36, .74, .42), (.28, .48, .38)), .08)  # 后腿
        c.join(c.path([(s * .56, .98, .17), (s * .62, .50, .12), (s * .56, .14, .10)], [.16, .115, .10], fine=4), .05)
        c.join(c.egg((s * .62, .06, .085), (.11, .15, .085)), .02)  # 蹄子
        c.join(c.egg((s * .34, -.55, .46), (.24, .34, .40)), .08)  # 前腿
        c.join(c.path([(s * .44, -.62, .17), (s * .48, -1.02, .13), (s * .44, -.78, .08)], [.15, .12, .10], fine=4), .05)
        c.join(c.egg((s * .47, -1.10, .12), (.12, .12, .115)), .03)
    c.join(c.path([(0, -.52, .86), (0, -.76, 1.00), (0, -.92, 1.16)], [.42, .35, .27], (.82, 1, 1.12), fine=5), .12)  # 脖子
    c.join(c.path([(0, -.66, .46), (0, -.92, .62), (0, -1.02, .86)], [.16, .15, .10], (.42, 1, 1)), .08)  # 颈下的垂皮
    c.join(c.path([(0, -.94, 1.26), (0, -1.14, 1.20), (0, -1.38, 1.04)], [.245, .205, .160], (1.02, 1, .96), fine=5), .06)
    c.join(c.egg((0, -1.43, 1.00), (.175, .13, .13)), .05)  # 宽宽的口鼻
    c.cut(c.egg((0, -1.55, .945), (.15, .10, .012)), .012)
    for s in (1, -1):
        c.join(c.path([(s * .13, -.90, 1.43), (s * .33, -.90, 1.47), (s * .47, -.97, 1.58), (s * .44, -1.05, 1.76)], [.078, .068, .050, .014], fine=6), .02)
        c.join(c.path([(s * .20, -.86, 1.30), (s * .40, -.80, 1.28), (s * .54, -.80, 1.19)], [.055, .088, .022], (1, .5, 1), fine=5), .02)
        c.join(c.egg((s * .165, -1.10, 1.335), (.062, .075, .045)), .03)  # 眉骨
        c.join(c.ball((s * .188, -1.13, 1.28), .040), .008)
        c.cut(c.egg((s * .075, -1.555, 1.035), (.030, .03, .022)), .012)
    c.join(c.path([(0, 1.36, .78), (.20, 1.42, .52), (.50, 1.28, .30), (.72, .98, .24)], [.055, .045, .048, .07], fine=6), .02)
    return c.mesh('ox', 1)


def bronze_ox(S):
    """铜牛：和真牛差不多大，卧在雕着海浪的石座上，望着湖面。背上的铭文没有刻。"""
    for y, w, d, h in ((0, 2.3, 3.6, .22), (.22, 2.0, 3.3, .42), (.64, 2.15, 3.45, .16)):
        S.box('lime', w, h, d, (0, y, 0), color=(0xb9b4a6, 0xc4bfb1, 0xcac5b8)[int(y * 2)] if y < .7 else STONE_, skip='b' if not y else '')
    if not S.far:  # 石座四面一道道卷浪
        curl = once(('yihe', 'curl'), lambda: Part().lathe([(.17, 0), (.15, .035), (.11, .02), (.08, .04), (0, .05)], 14))
        for t, w, off in ((0, 2.0, 1.65), (math.pi / 2, 3.3, 1.0), (math.pi, 2.0, 1.65), (-math.pi / 2, 3.3, 1.0)):
            with S.at(0, 0, 0, t):
                n = round(w / .36)
                for i in range(n):
                    for y, sh in ((.34, 0), (.52, .5)):
                        x = -w / 2 + w * (i + .5 + sh) / n
                        if abs(x) < w / 2 - .1:
                            S.put('lime', curl, (x, y, off), spin('x', math.pi / 2), color=0xd2cdc0)
    S.put('q-bronze', Y_.clay_part('颐铜牛', 260 if S.far else 6400, ox_clay), (0, .80, .02), scale=(1.06, 1.06, 1.06))
    S.block(0, 0, 2.3, 3.6, 2.4)


def wenchang_gate(S, top=None):
    """文昌阁：城关，正中券洞过路，台上当中两层的楼，四角四座小角亭。楼不能上去。"""
    H, wide, deep = 6.4, 16.4, 11.6
    archwall(S, wide, H, deep, 4.0, 4.7, color=0xd2cdc0)
    S.box('lime', 4.0, .04, deep, color=BASE, skip='b')
    S.box('brick', wide + .3, .2, deep + .3, (0, H, 0), color=0xb0aca0, skip='')
    for a, b, long, t in ((0, deep / 2 - .18, wide, 0), (0, -deep / 2 + .18, wide, 0), (wide / 2 - .18, 0, deep, math.pi / 2), (-wide / 2 + .18, 0, deep, math.pi / 2)):
        n = round(long / (2.8 if top and S.far else 1.25))
        S.box('brick', long, .55, .36, (a, H + .2, b), t, color=0xd2cdc0, skip='b')
        for i in range(n):
            with S.at(a, H + .75, b, t):
                S.box('brick', long / n * .62, .55, .36, ((i + .5 - n / 2) * long / n, 0, 0), color=0xd2cdc0, skip='b')
    for s in (1, -1):
        for q in (1, -1):
            with S.at(s * (wide / 2 - 1.75), H + .2, q * (deep / 2 - 1.75)):
                for i in range(4):
                    with S.at(0, 0, 0, i * math.pi / 2):
                        post(S, 1.0, 1.0, 2.3, .11)
                        beams(S, np.array([-1.0, 1.0]), 1.0, 2.3, 0, .4, small=False, over=.06)
                        S.box('brick', 1.8, .8, .16, (0, 0, .95), color=0xa9a89f, skip='b')
                with S.at(0, 2.35, 0):
                    tent(S, 4, 1.42, 1.25, .6)
    with S.at(0, H + .2, 0):
        if top:  # 清漪园时的三层楼，见 marks_yihe5.py
            return top(S)
        w, d = 7.6, 6.2
        S.box('lime', w + 1.4, .35, d + 1.4, color=BASE, skip='b')
        with S.at(0, .35, 0):
            storey(S, 3, w, d, 3.1, .8, '红红步')
            plaque(S, '文昌閣', 2.0, d / 2 + .14, .8, flat=True)
            S.box('q-paint', w, .24, d, (0, 3.1, 0), skip='tb')
            with S.at(0, 3.34, 0):
                apron(S, w, d, .9, 1.05, 1.0)
            with S.at(0, 4.35, 0):
                S.box('q-lacquer', w - 1.5, .3, d - 1.5, (0, 0, 0), skip='')
                storey(S, 3, w - 1.8, d - 1.8, 2.9, .3, '红红步', up=True)
                S.box('q-paint', w - 1.8, .24, d - 1.8, (0, 2.9, 0), skip='tb')
                with S.at(0, 3.16, 0):
                    juan(S, w - 1.8, d - 1.8, 'xie', 1.0, gable='white', gcolor=CREAM, step=.40)


# ---------- 南湖岛 ----------
def hanxu(S, top=None):
    """涵虚堂：五间，朝北对着万寿山，北面伸出三间敞抱厦；底下是五米多高的石台，北边两道石阶分左右下到水边，南边一道石阶下到岛上。正面是 +z，摆的时候转过去朝北。"""
    H, w, a, b, wide, half, run = 5.4, 33., -12.2, 12.2, 2.3, 4., 11.2
    p = .95
    S.block(0, (a + b) / 2, w, b - a, H)
    for s in (1, -1):
        ashlar(S, box4(-b, -a, 0, H) if s > 0 else box4(a, b, 0, H), s * w / 2, 0, s * math.pi / 2, seed=70 + s, tones=RUBBLE, rough=.35, row=.62, long=1.3)
        ashlar(S, box4(*sorted((s * (half + run), s * w / 2)), 0, H), z=b, seed=73 + s, tones=RUBBLE, rough=.35, row=.62, long=1.3)
        ashlar(S, box4(*sorted((s * 2.3, s * w / 2)), 0, H), 0, a, math.pi, seed=76 + s, tones=RUBBLE, rough=.35, row=.62, long=1.3)
        t = s * math.pi / 2
        stairs(S, s * half, b + wide / 2 - .13, wide - .26, H, run, 0., t, cheeks=False, n=33)
        slab_wall(S, s * half, H, s * (half + run), 0, b + wide)
        S.block(s * (half + run / 2), b + wide - .15, run, .3, H + p)
        fence(S, (s * (w / 2 - .25), b - .25), (s * (half + .1), b - .25), H)
        fence(S, (s * (w / 2 - .25), b - .25), (s * (w / 2 - .25), a + .25), H)
        fence(S, (s * (w / 2 - .25), a + .25), (s * 2.3, a + .25), H)
        tri = [(half, H), (half + run, 0), (half + run, H)]  # 踏步上头露出来的那块三角墙
        ashlar(S, tri if s > 0 else [(-x, y) for x, y in tri[::-1]], z=b, seed=80 + s, tones=RUBBLE, rough=.35, row=.62, long=1.3)
    ashlar(S, [(-half - run, 0), (half + run, 0), (half, H + p), (-half, H + p)], z=b + wide, seed=79)
    slab_wall(S, -half, H, half, H, b + wide)
    S.box('lime', half * 2, .14, wide, (0, H - .14, b + wide / 2), color=0xc9c4b6, skip='b')
    S.block(0, b + wide / 2, half * 2, wide, H)
    S.block(0, b + wide - .15, half * 2, .3, H + p)
    stairs(S, 0, a, 3.6, H, 10.6, 0., math.pi, n=33)
    flags(S, w, b - a, H + .02, at=(0, (a + b) / 2))
    for z in (b - .2, a + .2):
        S.box('lime', w, .2, .5, (0, H - .16, z), color=TOPSTONE, skip='b')
    for s in (1, -1):
        S.box('lime', .5, .2, b - a, (s * (w / 2 - .2), H - .16, 0), color=TOPSTONE, skip='b')
    with S.at(0, H + .02, -2.2):
        if top:  # 清漪园时的望蟾阁，见 marks_yihe5.py
            return top(S)
        d = 10.4
        hall(S, 5, 19.6, d, 4.4, 1.5, look='红红步')
        with S.at(0, 0, d / 2 + 2.25):
            annex(S, open_=True, size=(3, 12.4, 4.0, 4.0))
        with S.at(0, 0, d / 2 + 4.72):
            steps_(S, 4.6)
        with S.at(0, 0, -d / 2 - 1.05, math.pi):
            steps_(S, 4.6)
        plaque(S, '涵虛堂', BASEH + 4.0 - .98, d / 2 + 4.25 + .16, .95, flat=True)
        if not S.far:
            with S.at(0, BASEH + .02, 0):
                for s in (1, -1):
                    couch(S, s * 6.0, -1.6, 2.2)
                    table(S, s * 3.6, -2.4, 1.5, .5, .86, color=TAN)
                    vase(S, s * 3.6, .86, -2.4, 1.0, (0x5d7f92, 0xb9c4bd)[s > 0])
                    for z in (.2, 1.8):
                        chair_(S, s * 7.4, z, -s * math.pi / 2)


def dragon_king(S):
    """龙王庙殿里：木龛里一尊穿袍的坐像，前面供桌、香炉。像的样子是示意。原点在殿正中，朝 +z。"""
    with S.at(0, BASEH + .02, -1.2):
        sumeru(S, 3.6, 2.0, 1.0, 'lime', 0xa9563c)
        S.block(0, 0, 4., 2.4, 3.2)
        with S.at(0, 1.0, 0):
            sitter(S, (0, .1, 0), 1.05, 0x8a6a1f)
            halo(S, 1.4, -.6, 1.1)
            # 冕：黑板子前后垂着珠串，和佛像分得开
            S.box('tint', .44, .22, .46, (0, 1.74, .02), color=0x23211e)
            S.box('tint', .50, .05, .92, (0, 1.95, .04), color=0x23211e, skip='')
            if not S.far:
                for z in (.48, -.40):
                    for x in np.linspace(-.20, .20, 6):
                        S.box('q-gilt', .025, .26, .025, (x, 1.70, z), skip='tb')
        for s in (1, -1):
            S.box('q-lacquer', .16, 2.6, .16, (s * 1.7, 1.0, .8), skip='b')
            S.box('tint', .5, 2.2, .06, (s * 1.35, 1.2, .82), color=0xb98524)
        S.box('q-lacquer', 3.7, .5, .3, (0, 3.5, .8), skip='')
        table(S, 0, 1.9, 2.6, .7, .95, color=0x8c2f20)
        censer(S, 0, 2.9, .8)
        for s in (1, -1):
            vase(S, s * .9, .95, 1.9, .6, 0x5d7f92)


# ---------- 清晏舫 ----------
MAR, MAR2, TRIM = 0xdedacd, 0xc9c4b5, 0x55524a
FAN = (0x9c3a30, 0x2f5f86, 0xc79a3a, 0x3f7a55, 0x2f5f86, 0x9c3a30)


def arch_bay(S, x, z, turn, L, h, sill=0., glass=True, pin=.17, solid=True):
    """石舫的一间：两边方柱，当中半圆拱；有窗的装玻璃，拱里是一格格彩色的扇面。原点在这一间底边正中，朝 +z。"""
    r, n = L / 2 - pin, 4 if S.far else 12
    spring = h - .42 - r
    if S.far:  # 远看：一块白墙，上面一块玻璃、半圆的一片彩色
        with S.at(x, 0, z, turn):
            for f in (0, math.pi):
                w = Part()
                if glass:
                    w.quad((-L / 2, 0, .1), (L / 2, 0, .1), (L / 2, h, .1), (-L / 2, h, .1))
                    S.put('tint', Part().quad((-r, sill, .12), (r, sill, .12), (r, spring, .12), (-r, spring, .12)), turn=f, color=0x4d5a5e)
                    S.put('tint', Part().quad((-r, spring, .12), (r, spring, .12), (r * .6, spring + r * .8, .12), (-r * .6, spring + r * .8, .12)), turn=f, color=0x5a5f6a)
                else:
                    w.quad((-L / 2, spring + r * .5, .1), (L / 2, spring + r * .5, .1), (L / 2, h, .1), (-L / 2, h, .1)).quad((-L / 2, 0, .1), (-r, 0, .1), (-r, h, .1), (-L / 2, h, .1)).quad((r, 0, .1), (L / 2, 0, .1), (L / 2, h, .1), (r, h, .1))
                S.put('white', w, turn=f, color=MAR)
        return
    with S.at(x, 0, z, turn):
        p, inner = Part(), Part()
        for s in (1, -1):
            p.quad(*[(a, y, .10) for a, y in (((r, sill), (L / 2, sill), (L / 2, h), (r, h)) if s > 0 else ((-L / 2, sill), (-r, sill), (-r, h), (-L / 2, h)))])
        for k in range(n):
            a0, a1 = math.pi - math.pi * k / n, math.pi - math.pi * (k + 1) / n
            q0, q1 = (math.cos(a0) * r, spring + math.sin(a0) * r), (math.cos(a1) * r, spring + math.sin(a1) * r)
            x0, x1 = q0[0], q1[0]
            p.quad((*q0, .10), (*q1, .10), (x1, h, .10), (x0, h, .10))
            inner.quad((*q0, -.10), (*q0, .10), (*q1, .10), (*q1, -.10))
        for s in (1, -1):
            q = [(s * r, sill, -.10), (s * r, sill, .10), (s * r, spring, .10), (s * r, spring, -.10)]
            inner.quad(*(q if s < 0 else q[::-1]))
        S.put('white', p, color=MAR).put('white', p, turn=math.pi, color=MAR).put('white', inner, color=MAR2)
        if sill:
            S.box('white', L, sill, .24, color=MAR, skip='blr')
            if not S.far:
                S.box('white', L * .72, sill * .56, .30, (0, sill * .2, 0), color=MAR2, skip='')
        if glass:
            for s in (1, -1):
                S.box('q-pane' if False else 'tint', r - .03, spring - sill, .05, (s * (r / 2), sill, 0), color=0x4d5a5e, skip='tblr')
            if not S.far:
                S.box('white', .07, spring - sill, .09, (0, sill, 0), color=MAR2, skip='tb')
                S.box('white', 2 * r, .08, .10, (0, spring - .04, 0), color=MAR2, skip='lr')
            m = len(FAN) if not S.far else 1
            for k in range(m):
                a0, a1 = math.pi - math.pi * k / m, math.pi - math.pi * (k + 1) / m
                for f in (0, math.pi):
                    g = Part()
                    steps__ = 1 if not S.far else 6
                    for j in range(steps__):
                        b0, b1 = a0 + (a1 - a0) * j / steps__, a0 + (a1 - a0) * (j + 1) / steps__
                        g.face([(0, spring, .02), (math.cos(b1) * r, spring + math.sin(b1) * r, .02), (math.cos(b0) * r, spring + math.sin(b0) * r, .02)], [(0, 0)] * 3)
                    S.put('tint', g, turn=f, color=FAN[k] if m > 1 else 0x3f6079)
        if not S.far:  # 柱头和拱顶石
            for s in (1, -1):
                S.box('white', .30, .12, .30, (s * L / 2, spring - .06, 0), color=MAR2, skip='')
            S.box('white', .20, .34, .28, (0, h - .56, 0), color=MAR2, skip='')
        if solid:
            if sill or glass:
                S.block(0, 0, L, .3, h)
            else:
                for s in (1, -1):
                    S.block(s * L / 2, 0, .34, .34, h)


def eave_band(S, w, z0, z1, y, out=.55):
    """每层楼板外头的一圈：深灰的花边檐板，上面挑出一溜。"""
    m, d = (z0 + z1) / 2, z1 - z0
    S.box('white', w + 2 * out, .16, d + 2 * out, (0, y + .12, m), color=MAR, skip='')
    for t, a, b in ((0, w, d), (math.pi / 2, d, w), (math.pi, w, d), (-math.pi / 2, d, w)):
        with S.at(0, y, m, t):
            L = a + 2 * out
            S.box('timber', L, .16, .06, (0, -.04, b / 2 + out), color=TRIM, skip='')
            if S.far:
                continue
            n = round(L / .34)
            p = Part()
            for i in range(n):
                x0, x1 = -L / 2 + L * i / n, -L / 2 + L * (i + 1) / n
                p.face([(x0, -.04, .03), ((x0 + x1) / 2, -.26, .03), (x1, -.04, .03)], [(0, 0)] * 3).face([(x1, -.04, -.03), ((x0 + x1) / 2, -.26, -.03), (x0, -.04, -.03)], [(0, 0)] * 3)
            S.put('timber', p, (0, 0, b / 2 + out), color=TRIM)


def white_rail(S, a, b, y, solid=True):
    a, b = np.array(a, float), np.array(b, float)
    L, turn = math.dist(a, b), -math.atan2(b[1] - a[1], b[0] - a[0])
    m = (a + b) / 2
    with S.at(m[0], y, m[1], turn):
        if S.far:
            S.box('white', L, .85, .10, (0, .06, 0), color=MAR2, skip='lrb')
            return
        S.box('white', L, .09, .16, (0, .86, 0), color=MAR)
        S.box('white', L, .10, .16, (0, .04, 0), color=MAR2)
        if S.far:
            S.box('white', L, .6, .05, (0, .2, 0), color=MAR2, skip='lr')
        else:
            n = max(2, round(L / .30))
            bal = once(('yihe', 'boat-bal'), lambda: Part().lathe([(.05, 0), (.075, .22), (.035, .46), (.055, .70)], 6))
            for i in range(n):
                S.put('white', bal, (-L / 2 + L * (i + .5) / n, .15, 0), color=MAR)
        if solid:
            S.block(0, 0, L + .1, .2, .95)


def stone_boat(S, cabin=None):
    """清晏舫：石头船身长 36 米，船头朝 +z；上面两层洋式木楼，刷成大理石的样子，两边各一只仿的轮子。船尾（-z）连着岸，有石阶上船，舱里一道木楼梯上二层。"""
    F, L, h1, h2 = 1.55, 36., 3.45, 3.1
    half = lambda z: 3.95 * min(1., max(0., (18.4 - z) / 7.4)) ** .52 if z > 11 else 3.95 if z > -14 else 3.95 - (-14 - z) * .16
    Z = [-18, -16, -14, -7, 0, 7, 11, 12.4, 13.8, 15.2, 16.4, 17.3, 18.]
    # 船身：一块块大石头砌的，往下收
    bow = lambda z: max(0., (z - 12.5) / 5.5) ** 2 * 1.25
    for lo, hi, k0, k1, c in ((-1.3, .55, .80, .92, 0xa49f92), (.55, 1.2, .92, 1.0, 0xb7b2a4), (1.2, F, 1.03, 1.03, 0xc6c1b3)):
        p = Part()
        for a, b in zip(Z, Z[1:]):
            for s in (1, -1):
                yl, yh = (lambda z: lo + bow(z) * (.0 if lo < 0 else .5)), (lambda z: hi + bow(z) * (.5 if hi < 1 else 1))
                q = [(s * half(a) * k0, yl(a), a), (s * half(a) * k1, yh(a), a), (s * half(b) * k1, yh(b), b), (s * half(b) * k0, yl(b), b)]
                p.face(q if s > 0 else q[::-1], [(0, 0)] * 4)
        for z, s in ((-18, -1),):
            p.face([(half(z) * k0, lo, z), (-half(z) * k0, lo, z), (-half(z) * k1, hi, z), (half(z) * k1, hi, z)], [(0, 0)] * 4)
        S.put('lime', p, color=c)
    deck = Part()
    for a, b in zip(Z, Z[1:]):
        deck.quad((-half(a) * 1.03, F + bow(a), a), (-half(b) * 1.03, F + bow(b), b), (half(b) * 1.03, F + bow(b), b), (half(a) * 1.03, F + bow(a), a))
    S.put('lime', deck, color=0xbdb8aa)
    if not S.far:  # 石缝
        for s in (1, -1):
            for i in range(15):
                z = -16.6 + i * 1.95
                S.box('lime', .02, 1.0, .03, (s * (half(z) * .97 + .0), .1, z), color=0x827d70, skip='tb')
            S.put('lime', Part().lathe([(.0, 0), (.55, .0), (.55, .16), (.36, .20), (.30, .12), (0, .22)], 14), (s * .95, F + 1.05, 16.9), spin('y', s * 1.15) @ spin('x', math.pi / 2), color=0xc6c1b3)  # 船头两边的石雕卷头
        S.box('lime', .5, 1.0, .5, (0, F + .9, 17.35), color=0xc6c1b3)
    S.block(0, -1.6, 7.9, 32.8, F, -1.3)
    S.block(0, 15.9, 4.4, 2.6, F, -1.3)
    for s in (1, -1):
        S.block(s * 1.7, 16.2, 2.6, 2.4, F + 1.4, -1.3, s * .5)
        white_rail(S, (s * 3.75, 11.4), (s * 3.75, 9.6), F)
        white_rail(S, (s * 3.75, 11.4), (s * 2.35, 15.2), F)
        white_rail(S, (s * 3.75, -13.2), (s * 3.55, -17.6), F)
    white_rail(S, (-2.35, 15.2), (2.35, 15.2), F)
    stairs(S, 0, -17.9, 2.6, F, 2.9, 0., math.pi, n=9)
    if cabin:  # 清漪园时的中式舱楼，见 marks_yihe5.py
        with S.at(0, F, 0):
            return cabin(S)
    # 两只仿的轮子
    for s in (1, -1):
        S.put('lime', Part().lathe([(0, 0), (2.05, 0), (2.05, .40), (0, .40)] if S.far else [(0, 0), (2.05, 0), (2.05, .34), (1.85, .42), (1.80, .30), (1.40, .30), (1.36, .42), (1.18, .42), (1.14, .30), (.62, .30), (.58, .46), (.34, .46), (.30, .34), (0, .40)], 12 if S.far else 30), (s * 3.85, .95, -1.2), spin('z', -s * math.pi / 2), color=0xc0bbad)
        S.box('lime', .5, .5, 4.6, (s * 4.0, 2.55, -1.2), color=0xc6c1b3, skip='')
        S.block(s * 4.1, -1.2, .7, 4.2, 3.0, -1.3)
    # 一层
    w1, a1, b1, n1 = 5.9, -13., 9., 11
    with S.at(0, F, 0):
        S.box('tint', w1 - .2, .03, b1 - a1 - .2, (0, 0, (a1 + b1) / 2), color=0x8a7f73, skip='b')
        e = (b1 - a1) / n1
        for i in range(n1):
            z = a1 + e * (i + .5)
            for s in (1, -1):
                open_ = i < 2
                arch_bay(S, s * w1 / 2, z, s * math.pi / 2, e, h1, 0. if open_ else .75, not open_)
                if open_:
                    white_rail(S, (s * w1 / 2, z - e / 2 + .17), (s * w1 / 2, z + e / 2 - .17), 0)
        for z, t in ((b1, 0), (a1, math.pi), (a1 + 2 * e, math.pi)):
            for x in (-1, 0, 1):
                arch_bay(S, x * w1 / 3, z, t, w1 / 3, h1, 0. if x == 0 or z == a1 else .75, x != 0 and z != a1)
        if not S.far:  # 舱里：两头各一面大镜子，几张桌椅
            for x, z, t in ((1.6, a1 + 2 * e + .22, 0), (2.62, 4., -math.pi / 2)):
                with S.at(x, 0, z, t):
                    S.box('q-lacquer', 1.5, 2.5, .10, (0, .25, 0), color=None)
                    S.box('tint', 1.26, 2.2, .04, (0, .40, .05), color=0x9fb0b4)
            for z in (6.6, 3.0, -3.4):
                table(S, 1.35, z, .9, .9, .78, color=0x6d4a30)
                for q in (.95, -.95):
                    chair_(S, 1.35, z + q, 0 if q < 0 else math.pi)
    # 楼梯：贴着一边，从船头那头上来往船尾走
    sx, st, run = -2.05, -1.0, 6.4
    with S.at(0, F, 0):
        up = h1 + .24
        n = 20
        for i in range(n):
            y = up * (i + 1) / n
            S.box('timber', 1.15, .06, run / n + .04, (sx, y - .06, st + run * (1 - (i + .5) / n)), color=0x7a5638, skip='')
        S.block(sx, st + run / 2, 1.2, run, up, 0, 0, True)
        for x in (sx + .62,):
            S.put('q-lacquer', Part().beam((x, up + .75, st), (x, .8, st + run), .07, .08))
            for i in range(0, 9 if not S.far else 2):
                t = i / 8
                S.box('q-lacquer', .05, .8, .05, (x, up * (1 - t), st + run * t), skip='tb')
            for i in range(6):
                S.block(x, st + run * (i + .5) / 6, .08, run / 6, up * (1 - i / 6) + .85, up * (1 - (i + 1) / 6) - .1)
    # 二层楼板：楼梯口留空
    y2 = F + h1
    x0, x1, z0, z1 = -w1 / 2, sx + .62, st, st + 4.4
    for bx0, bx1, bz0, bz1 in ((-w1 / 2 - .5, w1 / 2 + .5, a1 - .5, z0), (-w1 / 2 - .5, w1 / 2 + .5, z1, b1 + .5), (x1, w1 / 2 + .5, z0, z1), (-w1 / 2 - .5, x0 + .24, z0, z1)):
        S.box('white', bx1 - bx0, .22, bz1 - bz0, ((bx0 + bx1) / 2, y2 + .02, (bz0 + bz1) / 2), color=0xcfcabc, skip='')
        S.block((bx0 + bx1) / 2, (bz0 + bz1) / 2, bx1 - bx0, bz1 - bz0, y2 + .24, y2 + .02)
    for t, la, lb in ((0, 1, 1),):
        for q, a, b in ((0, w1, b1 - a1), (math.pi / 2, b1 - a1, w1), (math.pi, w1, b1 - a1), (-math.pi / 2, b1 - a1, w1)):
            with S.at(0, y2, (a1 + b1) / 2, q):
                LL = a + 1.0
                S.box('timber', LL, .2, .05, (0, -.02, b / 2 + .5), color=TRIM, skip='')
                if not S.far:
                    n, p = round(LL / .34), Part()
                    for i in range(n):
                        u0, u1 = -LL / 2 + LL * i / n, -LL / 2 + LL * (i + 1) / n
                        p.face([(u0, -.02, .03), ((u0 + u1) / 2, -.24, .03), (u1, -.02, .03)], [(0, 0)] * 3).face([(u1, -.02, -.03), ((u0 + u1) / 2, -.24, -.03), (u0, -.02, -.03)], [(0, 0)] * 3)
                    S.put('timber', p, (0, 0, b / 2 + .5), color=TRIM)
    with S.at(0, y2 + .24, 0):
        for a, b in (((-3.35, b1 + .35), (3.35, b1 + .35)), ((3.35, b1 + .35), (3.35, a1 - .35)), ((3.35, a1 - .35), (-3.35, a1 - .35)), ((-3.35, a1 - .35), (-3.35, b1 + .35))):
            white_rail(S, a, b, 0)
        white_rail(S, (x1 + .02, z0), (x1 + .02, z1), 0)
        white_rail(S, (x0 + .3, z1 + .04), (x1, z1 + .04), 0)
        # 二层：前后两间舱，当中一段敞着的拱廊
        w2, e = 5.0, 2.0
        for z_, k, closed in ((-10., 3, True), (-4., 4, False), (4., 2, True)):
            for i in range(k):
                z = z_ + e * (i + .5)
                for s in (1, -1):
                    if not closed and s < 0 and z_ + e * i + e > z0 - .1:
                        for q in (z - e / 2, z + e / 2):
                            S.box('white', .3, h2, .3, (s * w2 / 2 - .15, 0, q), color=MAR, skip='tb')
                        S.box('white', .24, .5, e, (s * w2 / 2 - .15, h2 - .5, z), color=MAR, skip='')
                        continue
                    arch_bay(S, s * w2 / 2, z, s * math.pi / 2, e, h2, .7 if closed else 0., closed)
        for z, t in ((-10., math.pi), (-4., 0), (4., math.pi), (8., 0)):
            for x in (-1, 0, 1):
                arch_bay(S, x * w2 / 3, z, t, w2 / 3, h2, 0. if x == 0 else .7, x != 0)
        S.box('white', w2, .10, 18., (0, h2 - .1, -1.), color=0xd6d1c4, skip='tlrkf')
        if not S.far:
            table(S, 1.2, -7., 1.2, 1.0, .8, color=0x6d4a30)
            table(S, 1.4, 6., 1.0, 1.0, .8, color=0x6d4a30)
            for s, z in ((1, -7.), (-1, -7.), (1, 6.), (-1, 6.)):
                chair_(S, (1.2 if z < 0 else 1.4), z + s * 1.0, 0 if s < 0 else math.pi)
    y3 = y2 + .24 + h2
    eave_band(S, w2, -10., 8., y3)
    S.block(0, -1., w2 + 1, 19., y3 + .3, y3)
    with S.at(0, y3 + .28, 0):  # 顶上：两头起脊的瓦顶，当中平的一段有矮栏
        for a, b in (((-2.8, -4.2), (-2.8, 2.6)), ((2.8, 2.6), (2.8, -4.2))):
            white_rail(S, a, b, 0, False)
        for z, d, tall in ((-7.4, 5.6, 1.35), (5.4, 4.6, .55)):
            S.box('white', 4.6, tall, d - .4, (0, 0, z), color=MAR, skip='tb')
            if not S.far:
                for s in (1, -1):
                    S.box('timber', 4.8, .10, .06, (0, tall - .12, z + s * (d / 2 - .16)), color=TRIM, skip='')
            with S.at(0, tall + .12, z, math.pi / 2 if d > 5 else 0):
                juan(S, *((d - .3, 4.5) if d > 5 else (4.5, d - .3)), 'ying' if d < 5 else 'xie', .55, gable='white', gcolor=MAR, step=.40)
    say('石舫高', round(y3 + 3.6, 1))


# ---------- 远处的几处 ----------
def zhijing(S, whole=False):
    """治镜阁的残台：湖心一座圆城，里外两道圆墙，四面有门，阁已经没有了。推测的多，远看。"""
    for r, h, y, c in ((27., 3.2, 0, 0x8f8c82), (17., 6.4, 0, 0x99958a)):
        n = 24 if S.far else 48
        door = lambda i: (i + n // 8) % (n // 4) < (1 if S.far else 2) and False
        p, q = Part(), Part()
        for i in range(n):
            a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            top = h + (.0 if r < 20 else .25 * math.sin(i * 2.1))
            P0, P1 = (math.sin(a), math.cos(a)), (math.sin(b), math.cos(b))
            k = r - 1.6
            p.quad((P0[0] * r * 1.03, 0, P0[1] * r * 1.03), (P1[0] * r * 1.03, 0, P1[1] * r * 1.03), (P1[0] * r, top, P1[1] * r), (P0[0] * r, top, P0[1] * r))
            p.quad((P1[0] * k, 0, P1[1] * k), (P0[0] * k, 0, P0[1] * k), (P0[0] * k, top, P0[1] * k), (P1[0] * k, top, P1[1] * k))
            q.quad((P0[0] * r, top, P0[1] * r), (P1[0] * r, top, P1[1] * r), (P1[0] * k, top, P1[1] * k), (P0[0] * k, top, P0[1] * k))
        S.put('brick', p, color=c).put('lime', q, color=0xa9a497)
        if whole:  # 城垛：只在船上远看，方块不倒角
            m, was = (12 if S.far else 32), S.far
            S.far = True
            for i in range(m):
                S.box('brick', 1.9 if m > 12 else 5.4, .8, .5, spin('y', i * 2 * math.pi / m) @ np.array((0, h, r - .3)), i * 2 * math.pi / m, color=c, skip='b')
            S.far = was
        for i in range(4):  # 四面的券门，只做深色的门洞和石框
            with S.at(0, 0, 0, i * math.pi / 2):
                S.box('lime', 3.4, 3.2 if r < 20 else 2.7, .3, (0, 0, r * 1.02), color=0xb7b2a4)
                S.box('tint', 2.0, 2.6 if r < 20 else 2.2, .34, (0, 0, r * 1.02 + .02), color=0x23211e)
        for i in range(12):
            a = i * math.pi / 6
            S.block(math.sin(a) * (r - .6), math.cos(a) * (r - .6), 2 * math.pi * r / 12 + .4, 2.4, h, 0, a)
    S.put('brick', Part().lathe([(15.4, 0), (15.4, 5.6), (0, 5.8)], 24), color=0x8f8c82)


def jingming(S):
    """景明楼的旧台基：楼在 1860 年烧了，1992 年才重建；这时候只有石台、柱础和乱石。"""
    w, d, h = 20., 60., .55
    S.box('lime', w, h - .14, d, color=0x9f9a8c, skip='b')
    S.box('lime', w + .2, .14, d + .2, (0, h - .14, 0), color=0xb0ab9d, skip='b')
    S.block(0, 0, w, d, h)
    for t in (0, math.pi):
        with S.at(0, 0, 0, t):
            stairs(S, 0, d / 2, 4., h, 1.3, n=4)
    rng = np.random.default_rng(5)
    for zz, nx, nz, a, b in ((0, 6, 4, 14., 9.), (-20, 4, 3, 9., 6.), (20, 4, 3, 9., 6.)):
        for x in np.linspace(-a / 2, a / 2, nx):
            for z in np.linspace(-b / 2, b / 2, nz):
                if rng.uniform() < .2:
                    continue
                S.box('lime', .75, .14, .75, (x, h, zz + z), float(rng.uniform(-.1, .1)), color=0xb7b2a4)
                if not S.far:
                    S.put('lime', Part().lathe([(.30, 0), (.30, .10), (0, .12)], 10), (x, h + .14, zz + z), color=0xa9a497)
    for i in range(14 if not S.far else 5):
        s = rng.uniform(.4, 1.0)
        x, z = rng.uniform(-8.6, 8.6), rng.uniform(-27, 27)
        if abs(x) < 2:
            continue
        S.box('lime', s * 1.5, s * .5, s * .8, (x, h, z), float(rng.uniform(0, 3)), color=int(rng.choice(RUBBLE)))
        S.block(x, z, s, s, h + s * .5)


if __name__ == '__main__':
    M = Y_.Marks('yihe-c', '颐和园昆明湖', 'ming')
    big = lambda w, h=7: ((w * .55, h * 1.05, w * 1.25), (0, h * .42, 0))
    lie = lambda L, h=5: [((L * .30, h * 1.4, L * .85), (0, h * .3, 0)), ((-L * .62, h * .9, L * .12), (0, h * .55, 0), 32)]
    M.add('十七孔桥', bridge_17, [((60, 30, 130), (0, 0, 0), 40), ((14, 3, 30), (0, 3, 0), 32), ((-84, 5, 2), (0, 5, 0), 32)])
    M.add('玉带桥', jade_belt, lie(40, 9))
    M.add('界湖桥', jiehu, lie(36, 4))
    M.add('豳风桥', binfeng, lie(30, 7))
    M.add('镜桥', mirror, lie(28, 7))
    M.add('练桥', silk, lie(30, 7))
    M.add('柳桥', willow, lie(38, 7))
    M.add('荇桥', xing, lie(34, 7))
    M.add('小牌楼', small_pailou, [big(11, 7)])
    M.add('廓如亭', kuoru, [big(30, 14), ((3, 3, 20), (-1, 3.4, 0), 26)])
    M.add('铜牛', bronze_ox, [((3.4, 2.6, 4.4), (0, 1.2, 0)), ((-5.0, 2.2, .6), (0, 1.2, 0))])
    M.add('文昌阁', wenchang_gate, [big(20, 15)])
    M.add('涵虚堂', hanxu, [((28, 18, 46), (0, 4, 4), 38), ((-20, 14, -40), (0, 4, 0), 38), ((3, 8, 24), (-1, 7.6, 0), 26)])
    M.add('龙王像', dragon_king, [((3, 3, 8), (0, 2, 0))])
    M.add('清晏舫', stone_boat, [((26, 9, 24), (0, 4, 0), 38), ((-20, 10, -28), (0, 4, 0), 38), ((.6, 3.4, 8.2), (-.6, 3.0, -6), 24), ((1.2, 7.0, 2.6), (-.6, 6.6, -8), 24)])
    M.add('治镜阁', zhijing, [((50, 30, 80), (0, 0, 0), 38)])
    M.add('景明楼台', jingming, [((30, 20, 50), (0, 0, 0), 38)])
    if 'join' in args():
        M.only = None
    M.save({})
