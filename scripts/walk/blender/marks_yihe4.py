"""颐和园第三批：后山后湖要新做的件，写成 public/walk/marks/yihe-d.bin（1790 年前后、1896—1898 年两步都用得着；只给清漪园那一步的在 marks_yihe5.py）。依据和网址全在 docs/颐和园/资料.md。
有出处的：三孔石桥、半壁桥是单孔石桥、平亭桥是高木拱桥、知鱼桥七孔低平、桥头有石坊；北宫门两层七间；香岩宗印之阁光绪时改成一层五间，通阔约 19 米、进深约 17 米；多宝琉璃塔八角七层、高约 16 米；
须弥灵境 1860 年烧掉以后只剩台基，后来把两座石经幢移到上面；四大部洲的木头屋顶烧光，砖石墙和台基大体还在。
推测的：各桥多高多宽，城关、北宫门的门窗，残墙塌成什么样、台基上长了多少草，碉台和梵塔各层多高，塔上琉璃的配色。石头、残墙都不照哪一处真的描。
坐标同 marks_late_lib：x 东、y 上、z 南，正面朝 +z。台墙这类往下垂的，y=0 是台面。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_yihe3 import *  # noqa: E402,F401,F403
from marks_yihe3 import _clip, stairs  # noqa: E402,F401
import marks_ymy_lib as Y_  # noqa: E402
from marks_changchun import CREAM, apron, twotier  # noqa: E402
from marks_changchun2 import JADE, GOLDEN, AZURE, PLUM, archwall, boathouse, gate_tower, glazed_eave, pass_, shrine  # noqa: E402
from marks_sijing import house2, landing, storey  # noqa: E402
from roof_juan import juan  # noqa: E402

BRICKS = (0x8f8c82, 0x9b978b, 0x837f75)
WASH, REDW = 0xd9d3c4, 0x9c4a3a  # 部洲：白的、红的墙面
WORN, WORNR = 0x857b69, 0x74493d  # 烧过、荒了三十多年的
GRASS = (0x6d8a3f, 0x7f9a4a, 0x5d7a38)


# ---------- 荒草、残墙 ----------
def tuft():
    """一丛草：九片细叶，从一点往外披。"""
    p = Part()
    for i in range(9):
        a, h, out = i * 2.4, .34 + .05 * (i * 7 % 5), .10 + .04 * (i * 5 % 4)
        s, c = math.sin(a), math.cos(a)
        q = [(s * .03 - c * .022, 0, c * .03 + s * .022), (s * .03 + c * .022, 0, c * .03 - s * .022), (s * out, h, c * out)]
        p.face(q, [(0, 0)] * 3).face(q[::-1], [(0, 0)] * 3)
    return p


def weeds(S, w, d, y, n, seed=1, keep=0.):
    """台面上零零落落的草。keep：正中留多宽不长。"""
    if S.far:
        return
    rng = np.random.default_rng(seed)
    one = once(('yihe', 'tuft'), tuft)
    for _ in range(n):
        x, z, k = rng.uniform(-w / 2, w / 2), rng.uniform(-d / 2, d / 2), rng.uniform(.6, 1.5)
        if abs(x) < keep:
            continue
        S.put('tint', one, (x, y, z), float(rng.uniform(0, 6)), scale=(k, k * float(rng.uniform(.7, 1.3)), k), color=int(rng.choice(GRASS)))


def stub(S, a, b, y, tall, seed=1, thick=.5, color=None, paint='brick', solid=True, low=.25):
    """一截塌得高高低低的墙，从 a 到 b（x, z）。tall 是最高的地方。"""
    a, b = np.array(a, float), np.array(b, float)
    L, turn = math.dist(a, b), -math.atan2(b[1] - a[1], b[0] - a[0])
    m = (a + b) / 2
    rng = np.random.default_rng(seed)
    n = 3 if S.far else max(3, round(L / .42))
    h = np.convolve(rng.uniform(.15, 1., n + 5), np.ones(5) / 5, 'same')[2:n + 3]
    h = low + (h - h.min()) / max(.05, np.ptp(h)) * (tall - low)
    if not S.far:
        h = np.round(h / .13) * .13  # 一皮皮砖地塌
    with S.at(m[0], y, m[1], turn):
        p, top = Part(), Part()
        X = np.linspace(-L / 2, L / 2, n + 1)
        for i in range(n):
            x0, x1, k = X[i], X[i + 1], h[i]
            p.quad((x0, 0, thick / 2), (x1, 0, thick / 2), (x1, k, thick / 2), (x0, k, thick / 2)).quad((x1, 0, -thick / 2), (x0, 0, -thick / 2), (x0, k, -thick / 2), (x1, k, -thick / 2))
            top.quad((x0, k, thick / 2), (x1, k, thick / 2), (x1, k, -thick / 2), (x0, k, -thick / 2))
            if i and h[i - 1] != k:
                lo, hi, s = min(k, h[i - 1]), max(k, h[i - 1]), 1 if h[i - 1] > k else -1
                q = [(x0, lo, s * thick / 2), (x0, lo, -s * thick / 2), (x0, hi, -s * thick / 2), (x0, hi, s * thick / 2)]
                p.quad(*q)
        for x, k, s in ((X[0], h[0], -1), (X[-1], h[-2], 1)):
            q = [(x, 0, s * thick / 2), (x, 0, -s * thick / 2), (x, k, -s * thick / 2), (x, k, s * thick / 2)]
            p.quad(*q)
        S.put(paint, p, color=color).put(paint, top, color=0x77746a)
        if solid:
            k = max(1, round(L / 3))
            for i in range(k):
                S.block(-L / 2 + L * (i + .5) / k, 0, L / k, thick, float(np.mean(h[round(n * i / k):max(round(n * i / k) + 1, round(n * (i + 1) / k))])))


def rubble(S, w, d, y, n, seed=2, keep=1.4, big=.7):
    """塌下来的石头、砖，散在台面上。"""
    rng = np.random.default_rng(seed)
    for _ in range(n if not S.far else n // 4):
        s, x, z = rng.uniform(.25, big), rng.uniform(-w / 2, w / 2), rng.uniform(-d / 2, d / 2)
        if abs(x) < keep:
            continue
        S.box('lime', s * 1.5, s * .5, s * .9, (x, y - .03, z), float(rng.uniform(0, 3)), color=int(rng.choice(RUBBLE)))


def bases(S, xs, zs, y, seed=1, miss=.2, size=.8):
    """一排排柱础，缺掉几个。"""
    rng = np.random.default_rng(seed)
    for x in xs:
        for z in zs:
            if rng.uniform() < miss:
                continue
            S.box('lime', size, .12, size, (x, y, z), float(rng.uniform(-.08, .08)), color=0xb7b2a4)
            if not S.far:
                S.put('lime', Part().lathe([(size * .40, 0), (size * .40, .09), (0, .11)], 10), (x, y + .12, z), color=0xa9a497)


def ruin(S, w, d, h, n, tall=1.6, seed=1, back=True, grass=40):
    """一座房子的残基：石头台子、柱础、两山和后墙剩下的几截砖墙、荒草。正面 +z 有踏步。"""
    S.box('lime', w, h - .14, d, color=0x6f6a5c, skip='b')
    S.box('lime', w + .2, .14, d + .2, (0, h - .14, 0), color=0x7a7565, skip='b')
    S.block(0, 0, w, d, h)
    stairs(S, 0, d / 2, 2.6, h, h * 2.1, n=max(2, round(h / .16)))
    X = np.linspace(-w / 2 + 1.2, w / 2 - 1.2, n + 1)
    a, b = -d / 2 + 1.2, d / 2 - 1.4
    bases(S, X, (b, a + (b - a) * .28) if d < 9 else (b, (a + b) / 2, a + .2), h, seed, .25, .7)
    if back:
        stub(S, (-w / 2 + 1.0, a - .5), (-w * .08, a - .5), h, tall, seed + 1, .5)
        stub(S, (w * .16, a - .5), (w / 2 - 1.0, a - .5), h, tall * .6, seed + 2, .5)
    stub(S, (-w / 2 + 1.0, a - .2), (-w / 2 + 1.0, b - 1.6), h, tall * .8, seed + 3, .5)
    stub(S, (w / 2 - 1.0, b - 2.6), (w / 2 - 1.0, a - .2), h, tall, seed + 4, .5)
    rubble(S, w - 2, d - 1.6, h, round(w * d / 14), seed + 5, 1.3)
    weeds(S, w - .4, d - .4, h, grass, seed + 6, .8)
    weeds(S, w + 1.6, .8, 0, grass // 4, seed + 7, 1.6)


def big_ruin(S):
    """须弥灵境的残基：九间六进的大台子，只剩柱础，上面有移来的两座石经幢（单放）。"""
    w, d, h = 47.6, 29.4, 1.2
    seat(S, w, d, h, color=0xb9b4a6)
    S.box('brick', w - .4, .02, d - .4, (0, h, 0), color=0x86837a, skip='blrfk')
    stairs(S, 0, d / 2 + .16, 9., h, 2.6, n=7)  # 只有朝北一面，南边紧挨着大红台
    bases(S, np.linspace(-21, 21, 10), np.linspace(-12.2, 12.2, 7), h, 3, .22, 1.15)
    rubble(S, w - 3, d - 3, h, 46, 4, 3.2, .8)
    weeds(S, w - 1, d - 1, h, 190, 5, 2.2)
    for s in (1, -1):
        stub(S, (s * 22.6, -13.4), (s * 22.6, -6.), h, .9, 7 + s, .8)
        stub(S, (s * 22.4, -13.6), (s * 13., -13.6), h, .7, 11 + s, .8)


def shop_ruin(S, seed=1):
    """苏州街一段铺面的残基：窄窄的条石台子，隔间的墙剩几截，柱础、碎砖、荒草。"""
    w, d, h = 13.7, 6.4, .2
    S.box('lime', w, h, d, color=0x736e5f, skip='b')
    S.block(0, 0, w, d, h)
    X = np.linspace(-w / 2 + .2, w / 2 - .2, 5)
    bases(S, X, (d / 2 - .8,), h, seed, .3, .5)
    rng = np.random.default_rng(seed)
    for i, x in enumerate(X):
        if (i + seed) % 3 != 1:
            stub(S, (x, -d / 2 + .3), (x, d / 2 - rng.uniform(1.6, 3.4)), h, rng.uniform(.6, 1.9), seed * 9 + i, .3)
    stub(S, (-w / 2 + .3, -d / 2 + .25), (w * (.02 if seed % 2 else -.2), -d / 2 + .25), h, 1.8, seed + 40, .34)
    stub(S, (w * (.14 if seed % 2 else 0), -d / 2 + .25), (w / 2 - .3, -d / 2 + .25), h, 1.1, seed + 41, .34)
    rubble(S, w - 1, d - 1, h, 12, seed + 5, 0, .45)
    weeds(S, w - .3, d - .3, h, 60, seed + 6)


def sutra_pillar(S):
    """石经幢：八角，须弥座、刻经的幢身、几层伞盖。经文没有刻。"""
    rows = ((1.5, 0, 1.6, .35), (1.15, .35, 1.0, .9), (1.4, .9, 1.45, 1.15), (.62, 1.15, .60, 3.3), (1.1, 3.3, 1.2, 3.55), (.95, 3.55, .5, 3.85), (.48, 3.85, .46, 4.9), (.9, 4.9, .95, 5.1), (.8, 5.1, .35, 5.4), (.34, 5.4, .32, 6.0), (.6, 6.0, .5, 6.15), (.3, 6.15, 0, 6.8))
    for i, (r0, y0, r1, y1) in enumerate(rows):
        S.put('lime', octa(r0, y0, r1, y1), color=(0xc9c4b6, 0xbdb8aa, 0xd0cbbd)[i % 3])
        if i and r0 > rows[i - 1][2]:
            S.put('lime', octa(rows[i - 1][2], y0, r0, y0), color=0x8f8b80)
        elif i:
            S.put('lime', octa(rows[i - 1][2], y0, r0, y0), color=0xc9c4b6)
    S.block(0, 0, 2.4, 2.4, 3.4)


def pailou_feet(S):
    """牌楼的残迹：四块夹杆石和石座，柱子已经没有了。"""
    for i, x in enumerate((-4.6, -1.8, 1.8, 4.6)):
        S.box('lime', 1.0, (.9, 1.35, 1.2, .5)[i], 1.0, (x, 0, 0), color=(0xb7b2a4, 0xc0bbad)[i % 2], skip='b')
        S.box('tint', .5, .02, .5, (x, (.9, 1.35, 1.2, .5)[i], 0), color=0x3a372f)
        S.block(x, 0, 1.0, 1.0, (.9, 1.35, 1.2, .5)[i])
    S.box('lime', 11.4, .14, 2.6, color=0x736e5f, skip='b')
    rubble(S, 11, 3, .1, 10, 3, 1.0, .5)
    weeds(S, 11, 3, .1, 40, 4, 1.0)


# ---------- 台墙、驳岸 ----------
def terrace_wall(S, L=4., H=8.):
    """山坡上托着台地的石墙，四米一段：台面是 y=0，墙往下垂八米，埋进坡里多少都行；上头一道矮石栏。朝 +z 是外面。"""
    ashlar(S, box4(-L / 2, L / 2, -H, -.18), z=.4, seed=5, tones=RUBBLE, rough=.35, row=.62 if not S.far else 2, long=1.2)
    S.box('lime', L, .2, 1.0, (0, -.18, 0), color=TOPSTONE, skip='blr')
    S.box('lime', L, .62, .22, (0, .0, .26), color=0xb7b2a4, skip='blr')
    S.box('lime', L, .12, .34, (0, .62, .26), color=TOPSTONE, skip='lr')
    S.block(0, .26, L, .4, .95, -H)


def temple_steps(S, h=5.):
    """后山大庙两层台地中间的大石阶：y=0 是下面那层地，上口在 z=.45 和两边台墙齐平，朝 +z（北）往下。"""
    ashlar(S, box4(-4.6, 4.6, 0, h - .16), z=.42, seed=15, tones=RUBBLE, rough=.3, row=.62 if not S.far else 2, long=1.2)
    S.box('lime', 9.2, .16, 1.4, (0, h - .16, -.25), color=TOPSTONE, skip='blr')
    S.block(0, -.25, 9.2, 1.4, h, 0)
    stairs(S, 0, .45, 8., h, 9.0, n=30)


def quay(S, L=4.):
    """驳岸：水边的条石岸，四米一段。水在 +z 那边。"""
    ashlar(S, box4(-L / 2, L / 2, -1.2, .10), z=.5, seed=9, tones=RUBBLE, rough=.2, row=.42 if not S.far else 2, long=1.1)
    S.box('lime', L, .16, 1.0, (0, .10, 0), color=0xc0bbad, skip='blr')
    S.box('lime', L, .5, .1, (0, -.24, -.46), color=0x9f9a8c, skip='blr')
    if not S.far:
        for x in (-1.2, .1, 1.3):
            S.box('lime', .02, .01, 1.0, (x, .26, 0), color=0x8f8b80, skip='b')
    S.block(0, 0, L, 1.0, .26, -1.3)


def water_stage(S, w=8.6, d=8.6):
    """伸在水里的石台，上面立亭子。"""
    for t, a, b in ((0, w, d), (math.pi / 2, d, w), (math.pi, w, d), (-math.pi / 2, d, w)):
        with S.at(0, 0, 0, t):
            ashlar(S, box4(-a / 2, a / 2, -1.3, .14), z=b / 2, seed=21, row=.44, long=1.3)
    S.box('lime', w + .1, .16, d + .1, (0, .14, 0), color=0xc9c4b6, skip='b')
    S.block(0, 0, w, d, .30, -1.3)


# ---------- 桥 ----------
def long_bridge(S):
    """后湖正中的三孔石桥：当中一孔高，两头矮，白石栏。"""
    L, wide = 35., 6.4
    deck = hump(4.6, L)
    body(S, L, wide, deck, [(-8.4, 2.6, 2.2, 'arch'), (0, 3.4, 3.75, 'arch'), (8.4, 2.6, 2.2, 'arch')])
    rails(S, L, wide, deck, 8 if S.far else 20, 16)
    tread_lines(S, L, wide, deck, L * .20, L * .47)
    if not S.far:  # 桥墙上探出来的吐水兽，只做大形
        for x in (-5.2, 5.2):
            for s in (1, -1):
                S.box('lime', .34, .34, .7, (x, deck(x) - .75, s * (wide / 2 + .3)), color=STONE_, skip='')


def half_wall_bridge(S):
    """半壁桥：单孔，青石发券，两头长长的坡道，砖的矮墙当栏杆。"""
    L, wide = 40., 6.2
    deck = hump(5.6, L)
    body(S, L, wide, deck, [(0, 3.7, 4.7, 'arch')], wall=0xa39c8c)
    for s in (1, -1):
        z, k, p = s * (wide / 2 - .2), 10 if S.far else 24, Part()
        for i in range(k):
            a, b = -L / 2 + L * i / k, -L / 2 + L * (i + 1) / k
            p.beam((a, deck(a) + .42, z), (b, deck(b) + .42, z), .36, .92)
        S.put('brick', p, color=0x9a968b)
        q = Part()
        for i in range(k):
            a, b = -L / 2 + L * i / k, -L / 2 + L * (i + 1) / k
            q.beam((a, deck(a) + .95, z), (b, deck(b) + .95, z), .46, .16)
        S.put('lime', q, color=STONE_)
        for i in range(16):
            x, half = -L / 2 + L * (i + .5) / 16, L / 32
            S.block(x, z, 2 * half + .02, .4, max(deck(x - half), deck(x + half)) + .95, min(deck(x - half), deck(x + half)) - .1)
    tread_lines(S, L, wide, deck, L * .10, L * .48)


def wood_arch(S):
    """平亭桥：高高拱起的木桥，红栏杆，桥底下两排木架子，船从当中过。"""
    L, wide, rise = 34., 3.4, 4.0
    deck = hump(rise, L)
    k = 8 if S.far else 22
    top, side = Part(), Part()
    for i in range(k):
        a, b = -L / 2 + L * i / k, -L / 2 + L * (i + 1) / k
        top.quad((a, deck(a), wide / 2), (b, deck(b), wide / 2), (b, deck(b), -wide / 2), (a, deck(a), -wide / 2))
        top.quad((b, deck(b) - .3, wide / 2), (a, deck(a) - .3, wide / 2), (a, deck(a) - .3, -wide / 2), (b, deck(b) - .3, -wide / 2))
        for s in (1, -1):
            side.beam((a, deck(a) - .22, s * wide / 2), (b, deck(b) - .22, s * wide / 2), .16, .44)
    S.put('timber', top, color=0x8a6a4a).put('q-lacquer', side)
    if not S.far:
        lines = Part()
        for i in range(84):
            x = -L / 2 + L * (i + .5) / 84
            lines.beam((x, deck(x) + .008, -wide / 2 + .1), (x, deck(x) + .008, wide / 2 - .1), .04, .03)
        S.put('timber', lines, color=0x6a4f36)
    for x in (-10.8, -4.2, 4.2, 10.8):
        for s in (1, -1):
            S.box('timber', .3, deck(x) + 1.0, .3, (x, -1.3, s * (wide / 2 - .2)), color=0x5f4a38, skip='tb')
        S.box('timber', .26, .3, wide, (x, deck(x) - .62, 0), color=0x5f4a38, skip='')
        S.put('timber', Part().beam((x, .2, -wide / 2 + .3), (x, deck(x) - .6, wide / 2 - .3), .14, .16).beam((x, .2, wide / 2 - .3), (x, deck(x) - .6, -wide / 2 + .3), .14, .16), color=0x5f4a38)
        S.block(x, 0, .5, wide, deck(x) - .5, -1.3)
    for s in (1, -1):  # 两头的石墩
        q = Part()
        a, b = L / 2 - 5.4, L / 2
        q.quad((s * a, -1.3, wide / 2 + .1), (s * b, -1.3, wide / 2 + .1), (s * b, deck(b) - .3, wide / 2 + .1), (s * a, deck(a) - .3, wide / 2 + .1)) if s > 0 else q.quad((-b, -1.3, wide / 2 + .1), (-a, -1.3, wide / 2 + .1), (-a, deck(a) - .3, wide / 2 + .1), (-b, deck(b) - .3, wide / 2 + .1))
        S.put('lime', q, color=0xaaa598)
        S.put('lime', q, turn=math.pi, color=0xaaa598)
        S.box('lime', .3, deck(a) + 1.0, wide + .2, (s * a, -1.3, 0), color=0xaaa598, skip='tb')
        S.block(s * (a + b) / 2, 0, b - a, wide, .15, -1.3)
        z = s * (wide / 2 - .12)
        p = Part()
        m = 8 if S.far else 17
        for i in range(m):
            a, b = -L / 2 + L * i / m, -L / 2 + L * (i + 1) / m
            for up, t in ((.92, .10), (.50, .07)):
                p.beam((a, deck(a) + up, z), (b, deck(b) + up, z), .09, t)
            for x in (a, b) if i == m - 1 else (a,):
                p.beam((x, deck(x) - .1, z), (x, deck(x) + 1.08, z), .13, .13)
        S.put('q-lacquer', p)
        for i in range(14):
            x, half = -L / 2 + L * (i + .5) / 14, L / 28
            S.block(x, z, 2 * half + .02, .24, max(deck(x - half), deck(x + half)) + .95, min(deck(x - half), deck(x + half)) - .1)


def gully_bridge(S):
    """寅辉城关西边沟口上的单孔石桥。"""
    L, wide = 22., 5.0
    deck = hump(2.6, L)
    body(S, L, wide, deck, [(0, 2.8, 1.95, 'arch')])
    rails(S, L, wide, deck, 6 if S.far else 14, 12)


def fish_bridge(S):
    """知鱼桥：七个方口的平桥，贴着水，石栏很矮，坐着就能看鱼。"""
    L, wide = 21., 2.4
    deck = hump(.75, L)
    body(S, L, wide, deck, [(2.45 * i, .92, deck(abs(2.45 * i) + .92) - .30, 'flat') for i in range(-3, 4)], sharp=False)
    for s in (1, -1):
        z, p, k = s * (wide / 2 - .13), Part(), 6 if S.far else 14
        for i in range(k):
            a, b = -L / 2 + L * i / k, -L / 2 + L * (i + 1) / k
            p.beam((a, deck(a) + .40, z), (b, deck(b) + .40, z), .20, .16)
            for x in (a, b) if i == k - 1 else (a,):
                p.beam((x, deck(x) - .1, z), (x, deck(x) + .56, z), .20, .20)
        S.put('lime', p, color=STONE_)
        for i in range(8):
            x, half = -L / 2 + L * (i + .5) / 8, L / 16
            S.block(x, z, 2 * half + .02, .24, deck(x) + .80, deck(x) - .3)


def fish_gate(S):
    """知鱼桥头的石坊：两柱一间，额上有字、柱上有诗，这里没有刻。"""
    for s in (1, -1):
        S.box('lime', .42, 3.5, .42, (s * 1.45, 0, 0), color=0xc9c4b6, skip='b')
        S.box('lime', .5, .8, 1.3, (s * 1.45, 0, 0), color=0xbdb8aa, skip='b')
        S.box('lime', .56, .18, .56, (s * 1.45, 3.5, 0), color=0xd0cbbd, skip='')
        S.put('lime', Part().lathe([(.20, 0), (.26, .16), (.18, .34), (0, .46)], 6 if S.far else 12), (s * 1.45, 3.68, 0), color=0xc9c4b6)
        S.block(s * 1.45, 0, .55, 1.3, 3.5)
    S.box('lime', 2.5, .34, .30, (0, 3.05, 0), color=0xd0cbbd, skip='')
    S.box('lime', 2.5, .30, .26, (0, 2.35, 0), color=0xc9c4b6, skip='')
    S.box('lime', 1.5, .44, .16, (0, 2.63, 0), color=0xdad5c8, skip='')


def sluice(S):
    """二龙闸：东堤上的石闸，两个闸口，插着木闸板，闸墩顶上两根绞关木。几个口说法不一，样子是推测。"""
    L, wide = 18., 6.4
    deck = hump(1.5, L)
    body(S, L, wide, deck, [(-2.5, 1.5, .95, 'flat'), (2.5, 1.5, .95, 'flat')])
    rails(S, L, wide, deck, 6 if S.far else 10, 10)
    for x in (-2.5, 2.5):
        S.box('timber', 3.0, 1.5, .16, (x, -1.1, wide / 2 - .5), color=0x5f4a38, skip='b')
        for i in range(3):
            S.box('timber', 3.0, .04, .18, (x, -.7 + i * .4, wide / 2 - .5), color=0x463527, skip='')
    for x in (-4.7, 0, 4.7):
        S.box('lime', .5, 1.5, .5, (x, .4, wide / 2 + .45), color=0xb7b2a4, skip='b')
        S.box('lime', .9, 1.8, .9, (x, -1.3, wide / 2 + .45), color=0xa9a497, skip='b')
    S.put('timber', Part().beam((-4.7, 1.75, wide / 2 + .45), (4.7, 1.75, wide / 2 + .45), .2, .2), color=0x6a4f36)


# ---------- 城关、宫门、香岩宗印之阁 ----------
def west_gate(S, top):
    """宿云檐城关：方方的砖石城台，东西向一个券洞过路。top 是台上立什么。"""
    H, wide, deep = 5.2, 11.4, 9.0
    archwall(S, wide, H, deep, 3.2, 3.9, color=0xc4bfb2)
    S.box('lime', 3.2, .04, deep, color=BASE, skip='b')
    S.box('brick', wide + .3, .16, deep + .3, (0, H, 0), color=0xb0aca0, skip='')
    for a, b, long, t in ((0, deep / 2 - .16, wide, 0), (0, -deep / 2 + .16, wide, 0), (wide / 2 - .16, 0, deep, math.pi / 2), (-wide / 2 + .16, 0, deep, math.pi / 2)):
        n = round(long / 1.15)
        S.box('brick', long, .45, .32, (a, H + .16, b), t, color=0xc4bfb2, skip='b')
        for i in range(n):
            with S.at(a, H + .61, b, t):
                S.box('brick', long / n * .62, .45, .32, ((i + .5 - n / 2) * long / n, 0, 0), color=0xc4bfb2, skip='b')
    with S.at(0, H + .16, 0):
        top(S)


def fragrant(S):
    """香岩宗印之阁：光绪年间在旧台上改成一层，五间，单檐歇山，黄瓦绿边。门关着，屋里没有做。"""
    court_hall(S, 17.4, 14.8, 4.6, 5, 4, .9, False, .5, wide=6.0, front='wd', kind='xie', eaves=1, over=1.6, rise=5.6, dh=.6, step=.75, k=.95, skin=YG, pin=.26)


# ---------- 部洲、碉台、梵塔 ----------
def blind(S, x, y, z, w=.8, h=1.1, turn=0.):
    """藏式的盲窗：外框上窄下宽，里头一块深红。"""
    with S.at(x, y, z, turn):
        S.put('tint', Part().quad((-w * .62, 0, .05), (w * .62, 0, .05), (w * .48, h, .05), (-w * .48, h, .05)), color=0x6a2f26)
        if S.far:
            return
        S.put('tint', Part().quad((-w * .40, h * .12, .08), (w * .40, h * .12, .08), (w * .32, h * .86, .08), (-w * .32, h * .86, .08)), color=0x2c2622)
        S.box('lime', w * 1.3, .12, .22, (0, h, .06), color=0xcfcabc, skip='k')


def peeled(S, w, h, z, lean, n, seed):
    """灰浆掉了的几块：露出里头的砖。"""
    if S.far:
        return
    rng = np.random.default_rng(seed)
    for _ in range(n):
        x, y, r = rng.uniform(-w / 2 + .9, w / 2 - .9), rng.uniform(.5, h - .7), rng.uniform(.35, .85)
        k = [(x + r * q * math.cos(t), y + r * .6 * q * math.sin(t)) for t, q in zip(np.linspace(0, 2 * math.pi, 9)[:-1], rng.uniform(.6, 1.1, 8))]
        S.put('brick', Part().face([(a, b, z - lean * b / h + .035) for a, b in k], [(a, b) for a, b in k]), color=0x8c7a6a)


def keep_block(S, w, d, h, color, rows=1, cap=True, seed=0, broken=False, door=True):
    """一座刷了灰浆的碉房：墙往里收一点，四面盲窗，上口一道深红的边。"""
    e = .30
    p = Part()
    for t, a, b in ((0, w, d), (math.pi / 2, d, w), (math.pi, w, d), (-math.pi / 2, d, w)):
        m = Y(t)
        p.quad(*[m @ np.array(v) for v in ((-a / 2, 0, b / 2), (a / 2, 0, b / 2), (a / 2 - e, h, b / 2 - e), (-a / 2 + e, h, b / 2 - e))])
    if not S.far:  # 墙角两面墙的边对不严，会透一线天光：里头再衬一层，左右各长出一点
        for t, a, b in ((0, w, d), (math.pi / 2, d, w), (math.pi, w, d), (-math.pi / 2, d, w)):
            m = Y(t)
            p.quad(*[m @ np.array(v) for v in ((-a / 2 + .01, 0, b / 2 - .05), (a / 2 - .01, 0, b / 2 - .05), (a / 2 - e - .01, h - .02, b / 2 - e - .05), (-a / 2 + e + .01, h - .02, b / 2 - e - .05))])
    S.put('white', p, color=color)
    S.box('brick', w - 2 * e, .04, d - 2 * e, (0, h - .04, 0), color=0x8f8c82, skip='b')
    S.block(0, 0, w - .3, d - .3, h)
    for t, a, b in ((0, w, d), (math.pi / 2, d, w), (math.pi, w, d), (-math.pi / 2, d, w)):
        with S.at(0, 0, 0, t):
            n = max(1, round(a / 2.1))
            for r in range(rows):
                y = h * (r + .5) / rows - .35
                for i in range(n):
                    x = (i + .5 - n / 2) * (a - 1.2) / n
                    if door and r == 0 and t in (0, math.pi) and abs(x) < 1.1:
                        continue
                    blind(S, x, y, b / 2 - e * y / h)
            if door and t in (0, math.pi):
                S.box('lime', 1.5, 2.3, .2, (0, 0, b / 2 - .06), color=0xb7b2a4, skip='bk')
                S.box('tint', 1.0, 2.0, .22, (0, 0, b / 2 - .05), color=0x2a211c, skip='bk')
            if cap and not broken:
                S.box('white', a - 2 * e + .3, .5, .34, (0, h, b / 2 - e - .05), color=0x7d3428, skip='b')
                S.box('lime', a - 2 * e + .5, .12, .5, (0, h + .5, b / 2 - e - .05), color=0xcfcabc, skip='')
            elif broken:
                stub(S, (-a / 2 + e, b / 2 - e - .16), (a / 2 - e, b / 2 - e - .16), h - .04, .75, seed + round(t * 3) + 9, .34, color, 'white', False, .05)
            if broken:
                peeled(S, a - 1, h, b / 2, e, 5, seed * 7 + round(t * 3) + 40)
    if broken:
        weeds(S, w - 1.4, d - 1.4, h - .04, 26, seed)


def watch_block(S, broken=False, seed=3):
    """八小部洲用的碉台：两层，平顶。"""
    keep_block(S, 6.4, 5.2, 5.4, WORN if broken else WASH, 2, seed=seed, broken=broken)


def island(S, kind, color, broken=False, seed=1):
    """一座大部洲：下面一层碉房照各洲的形（方、圆、月牙、梯形），上面原来有一座黄瓦小殿，这里只做石头和砖的部分；broken 是烧过以后。返回台面多高。"""
    h = 4.6
    if kind == '方':
        keep_block(S, 10., 9.4, h, color, 2, not broken, seed, broken)
        return h
    pts = {'圆': [(5.2 * math.sin(a), 5.2 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 25 if not S.far else 13)[:-1]],
           '月': [(5.6 * math.sin(a), 5.0 * math.cos(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 15 if not S.far else 8)] + [(4.2, -2.2), (0, -1.0), (-4.2, -2.2)],
           '梯': [(-5.4, 4.0), (5.4, 4.0), (3.6, -4.0), (-3.6, -4.0)]}[kind]
    pts = pts if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) < 0 else pts[::-1]  # 从上看顺一个方向，墙面朝外
    k = .94
    wall_, top = Part(), Part()
    for a, b in zip(pts, pts[1:] + pts[:1]):
        wall_.quad((a[0], 0, a[1]), (b[0], 0, b[1]), (b[0] * k, h, b[1] * k), (a[0] * k, h, a[1] * k))
        top.face([(0, h - .03, .4), (a[0] * k, h - .03, a[1] * k), (b[0] * k, h - .03, b[1] * k)], [(0, 0)] * 3)
        L, t = math.dist(a, b), math.atan2(b[1] - a[1], b[0] - a[0])
        if not broken:
            S.box('white', L * k + .2, .5, .3, ((a[0] + b[0]) / 2 * k, h, (a[1] + b[1]) / 2 * k), -t, color=0x7d3428, skip='b')
        elif not S.far:
            stub(S, (a[0] * k, a[1] * k), (b[0] * k, b[1] * k), h - .03, .7, seed + round(a[0] * 7) % 50, .3, color, 'white', False, .05)
    S.put('white', wall_, color=color).put('brick', top, color=0x8f8c82)
    S.block(0, 0, 9., 7.4, h)
    n = 6 if kind != '梯' else 0
    for y in (.95, 3.0):
        for i in range(n):
            a = (i + .5) * math.pi / n * (2 if kind == '圆' else 1) - (0 if kind == '圆' else math.pi / 2)
            R = (5.2, 5.2) if kind == '圆' else (5.6, 5.0)
            f = 1 - .06 * y / h
            blind(S, R[0] * math.sin(a) * f, y, R[1] * math.cos(a) * f, .7, 1.0, a)
        if kind == '梯':
            for x in (-3.2, 0, 3.2):
                blind(S, x, y, 4.0 * (1 - .06 * y / h))
    if broken:
        weeds(S, 7, 5, h - .03, 40, seed)
    return h


def island_ruin(S, kind, color, seed):
    """烧过的部洲：碉房还在，上面的小殿只剩半截墙。"""
    h = island(S, kind, color, True, seed)
    with S.at(0, h - .03, 0):
        for a, b, t in (((-2.8, -1.9), (2.8, -1.9), 2.3), ((-2.8, -1.9), (-2.8, 1.7), 1.7), ((2.8, -1.9), (2.8, 1.2), 1.2), ((-2.8, 1.9), (-1.0, 1.9), .9)):
            stub(S, a, b, 0, t, seed + round(t * 10), .5, WORNR, 'white', False)


def stupa(S, color, trim, seed=1):
    """四色梵塔里的一座：方碉台上一座喇嘛塔，塔身、相轮、铜顶。四座塔的样子其实各不相同，这里用同一个形、换颜色，是示意。"""
    keep_block(S, 5.2, 5.2, 3.6, WASH, 1, True, seed, False, False)
    y = 3.6
    for w, h in ((3.5, .4), (3.0, .5), (3.3, .28)):
        S.box('q-glaze', w, h, w, (0, y, 0), color=trim, skip='b')
        y += h
    n = 14 if S.far else 30
    S.put('q-glaze', Part().lathe([(1.45, 0), (1.45, .18), (1.18, .24), (1.35, .8), (1.42, 1.5), (1.30, 1.95), (.95, 2.25), (.55, 2.4), (.55, 2.7)], n), (0, y, 0), color=color)
    if not S.far:
        for i in range(4):
            with S.at(0, y, 0, i * math.pi / 2):
                S.put('q-glaze', Part().slab([(-.36, .5), (.36, .5), (.36, 1.2), (0, 1.62), (-.36, 1.2)], .12), (0, 0, 1.36), color=trim)
    y += 2.7
    rings = [q for i in range(9) for q in ((.46 - i * .03, i * .2), (.46 - i * .03, i * .2 + .12), (.36 - i * .028, i * .2 + .16))]
    S.put('q-glaze', Part().lathe([(.46, 0), (.18, 1.8)] if S.far else rings, 8 if S.far else 14), (0, y, 0), color=trim)
    S.put('q-gilt', Part().lathe([(.2, 1.75), (.62, 1.8), (.60, 1.95), (.22, 2.1), (.3, 2.35), (.12, 2.7), (0, 2.95)], 8 if S.far else 16), (0, y, 0))
    S.block(0, 0, 3.2, 3.2, 8.4, 3.6)


# ---------- 多宝琉璃塔 ----------
def treasure(S):
    """花承阁的多宝琉璃塔：八角七层，五色琉璃砖，高约 16 米；一、三、五层高些有佛龛，二、四、六、七层是密檐；下面白石须弥座。各层多高、哪层什么颜色是推测。"""
    prof = [(3.9 + e, t * 1.15) for e, t in (Q.SUMERU if not S.far else [(.14, 0), (0, .5), (.16, 1.)])]
    S.put('q-marble', Part().lathe(prof, 8, *WHOLE), color=MARBLE)
    S.put('q-marble', octa(3.9 + .16, 0, 0, 0), (0, 1.15, 0), color=0xc9c4b6)
    for i in range(4):
        S.block(0, 0, 2 * 3.9 * S8, 2 * 3.9 * C8, 1.15, 0, i * math.pi / 4)
    for i in range(8):
        with S.at(0, 0, 0, i * math.pi / 4):
            z, e = 3.9 * C8, 3.9 * S8
            if i == 4:
                continue
            fence(S, (-e, z - .06), (e, z - .06), 1.15, 1.2)
    with S.at(0, 0, 0, math.pi):
        steps(S, 0, 3.9 * C8 + .16, 1.8, 1.15, 2.0)
    y, r = 1.15, 2.35
    body_ = (GOLDEN, JADE, GOLDEN, JADE, 0x35704a, AZURE, GOLDEN)
    eave = (JADE, GOLDEN, AZURE, PLUM, JADE, GOLDEN, JADE)
    for k in range(7):
        tall = (2.55, .42, 1.95, .40, 1.65, .38, .38)[k]
        with S.at(0, y, 0):
            S.put('q-glaze', octa(r, 0, r, tall + .3), color=body_[k])
            if k in (0, 2, 4):
                for i in range(8):
                    with S.at(0, 0, 0, i * math.pi / 4):
                        z, w = r * C8, r * S8
                        if S.far:
                            S.box('q-glaze', w * .9, tall * .6, .06, (0, tall * .2, z), color=eave[k], skip='bk')
                            continue
                        shrine(S, tall * .16, z + .02, w * .95, tall * .66, 0., JADE if k != 2 else AZURE, PLUM, GOLDEN) if i % 2 == 0 else [S.box('q-glaze', w * .62, tall * .24, .05, (0, tall * (.14 + .30 * j), z), color=(JADE, AZURE)[j % 2], skip='bk') for j in range(3)]
                        S.box('q-glaze', w * 2 + .02, .14, .10, (0, tall - .05, z), color=eave[k], skip='bk')
            r2 = r - .17
            with S.at(0, tall + .22, 0):
                glazed_eave(S, 8, r, r2 - .02, .62 if k < 5 else .52, .42, eave[k], GOLDEN if eave[k] != GOLDEN else JADE)
        y += tall + .60
        r = r2
    S.put('q-glaze', octa(r, -.1, .5, .9), (0, y, 0), color=GOLDEN)
    S.put('q-gilt', Part().lathe([(.55, .8), (.6, .95), (.3, 1.1), (.42, 1.5), (.34, 1.85), (.12, 2.1), (.2, 2.3), (0, 2.75)], 8 if S.far else 18), (0, y, 0))
    S.block(0, 0, 4.4, 4.4, 16., 1.15)
    say('多宝塔高', round(y + 2.75, 1))


def red_terrace(S):
    """须弥灵境后面的大红台：十来米高的藏式墙面，两道石阶从左右两头往当中升，到顶是香岩宗印之阁前的平台。正面朝 +z，台面 y=15。"""
    H, half, w = 15., 5.0, 33.
    run, wide = 25., 2.6
    p = Part().quad((-w, 0, .0), (w, 0, .0), (w, H, -.0), (-w, H, -.0))
    S.put('white', p, color=0xa9574a)
    S.block(0, -.6, 2 * half, 1.2, H)  # 当中是上平台的口子
    for s in (1, -1):
        S.block(s * (w + half) / 2, -.6, w - half, 1.2, H + .95)
    for s in (1, -1):
        t = s * math.pi / 2
        S.box('white', .02, H, 3., (s * w, 0, -1.5), color=0xa9574a, skip='tb')
        stairs(S, s * half, wide / 2 - .13, wide - .26, H, run, 0., t, cheeks=False, n=30 if S.far else 88)
        slab_wall(S, s * half, H, s * (half + run), 0, wide)
        S.block(s * (half + run / 2), wide - .15, run, .3, H + .95)
        tri = [(half, 0), (half + run, 0), (half + run, .95), (half, H + .95)]
        q = Part().face([(x if s > 0 else -x, y, wide + .01) for x, y in (tri if s > 0 else tri[::-1])], [(0, 0)] * 4)
        S.put('white', q, color=0xd9d3c4)
    S.box('white', half * 2, H + .95, .30, (0, 0, wide - .15), color=0xd9d3c4, skip='b')
    S.box('lime', half * 2, .14, wide, (0, H - .14, wide / 2), color=0xc9c4b6, skip='b')
    S.block(0, wide / 2, half * 2, wide, H)
    S.block(0, wide - .15, half * 2, .3, H + .95)
    S.box('lime', half * 2 + .1, .12, .42, (0, H + .95, wide - .15), color=TOPSTONE, skip='')
    for x in np.arange(-w + 2.2, w - 1, 3.45):
        for y in (2.2, 6., 9.8):
            up = H * (1 - (abs(x) - half) / run) if abs(x) > half else H
            if y > up + .9:
                blind(S, float(x), y, .0, 1.1, 1.6)
    for x in (-3.4, 0, 3.4):
        for y in (2.2, 6., 9.8):
            blind(S, x, y, wide + .01, 1.1, 1.6)
    for s in (1, -1):
        S.box('lime', w - half, .3, .5, (s * (w + half) / 2, H - .1, -.2), color=0xcfcabc, skip='b')
        S.box('white', w - half, .75, .34, (s * (w + half) / 2, H + .2, -.2), color=0x7d3428, skip='b')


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
    M = Y_.Marks('yihe-d', '颐和园后山', 'ming')
    big = lambda w, h=7: ((w * .55, h * 1.05, w * 1.25), (0, h * .42, 0))
    lie = lambda L, h=5: [((L * .30, h * 1.4, L * .85), (0, h * .3, 0)), ((-L * .62, h * .9, L * .12), (0, h * .55, 0), 32)]
    M.add('三孔桥', long_bridge, lie(35, 8))
    M.add('半壁桥', half_wall_bridge, lie(40, 8))
    M.add('平亭桥', wood_arch, lie(34, 6))
    M.add('沟口桥', gully_bridge, lie(22, 5))
    M.add('知鱼桥', fish_bridge, lie(21, 4))
    M.add('知鱼坊', fish_gate, big(6, 5))
    M.add('二龙闸', sluice, lie(18, 5))
    M.add('石城关', pass_, big(10, 10))
    M.add('宿云檐亭', west_gate, big(16, 13), top=lambda S: twotier(S, r=2.9, h=2.9, base=.2))
    M.add('北宫门', gate_tower, [big(26, 11), ((-16, 6, -22), (0, 4, 0))], n=7, w=21.6, d=8.0, h1=4.3, h2=3.2, look='红红步')
    M.add('香岩殿', dull(fragrant), big(24, 12))
    M.add('船坞颐', boathouse, [((13, 6, 19), (0, 2, 0))])
    M.add('水台', water_stage, big(10, 4))
    M.add('台墙', terrace_wall, ((5, 1, 12), (0, -3, 0)))
    M.add('庙阶', temple_steps, big(13, 8))
    M.add('驳岸', quay, ((3, 2.4, 5), (0, 0, 0)))
    M.add('须弥残基', big_ruin, [((22, 14, 46), (0, 0, 0)), ((3, 3, 20), (0, 1, 0), 28)])
    M.add('残基中', ruin, big(20, 7), w=18.2, d=8.6, h=.6, n=5, tall=1.9, seed=3, grass=70)
    M.add('残基小', ruin, big(14, 6), w=11.4, d=7.0, h=.5, n=3, tall=1.5, seed=8, grass=50)
    M.add('铺残甲', shop_ruin, big(14, 6), seed=1)
    M.add('铺残乙', shop_ruin, big(14, 6), seed=2)
    M.add('石经幢', sutra_pillar, big(6, 8))
    M.add('牌楼残', pailou_feet, big(13, 5))
    M.add('碉台残', watch_block, big(12, 9), broken=True)
    M.add('部洲残方', island_ruin, big(16, 10), kind='方', color=WORN, seed=4)
    M.add('部洲残圆', island_ruin, big(16, 10), kind='圆', color=WORN, seed=5)
    M.add('部洲残月', island_ruin, big(16, 10), kind='月', color=WORNR, seed=6)
    for n, c, t in (('黑塔', 0x34383c, 0xb98a2e), ('白塔颐', 0xe6e0d0, 0x3f7a5a), ('红塔', 0x9c3f33, 0xb98a2e), ('绿塔', 0x3f7a5a, 0xb98a2e)):
        M.add(n, stupa, big(12, 13), color=c, trim=t)
    M.add('多宝塔', treasure, [big(17, 17), ((3, 4, 9), (0, 3, 0), 32), ((2, 16, 9), (0, 14, 0), 32)])
    M.add('大红台', red_terrace, [((34, 22, 62), (0, 5, 0)), ((-24, 4, 14), (0, 8, 0), 30)])
    if 'join' in args():
        M.only = None
    M.save({})
