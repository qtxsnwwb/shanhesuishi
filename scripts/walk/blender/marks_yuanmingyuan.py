"""圆明园西洋楼（乾隆四十八年前后）：海晏堂、生肖池、蓄水楼、大水法、喷水塔、远瀛观、观水法，和远处收景的方外观、谐奇趣、线法山等。
每座正面朝 +z，摆到网页里再转。有依据的尺寸：
  生肖石台长约 10.4 米、和正面夹角约 47°、里端离中轴约 2.3 米，池从石蚌到池尖约 19.8 米、最宽约 21.4 米（今人照卫星图量，约数）；石蚌高约两米（报道）；
  蓄水楼顶水池 27.36 × 5.72 米（文献转引），土台残高 6.3 米（ISPRS XL-5/W7，2015）；海晏堂正面十一间、蓄水楼南北面各十三间；
  大水法水池 23.5 × 10 米、两塔圆池直径约 17.5 米（约数），塔十三层，鹿一、狗十；远瀛观正面五间。
其余的高、宽和雕花是照 1786 年铜版画、1873 年奥尔末照片估的，示意。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_ymy_beasts import *  # noqa: E402,F401,F403
from marks_ymy_garden import more  # noqa: E402

late.once(('dou', 'ming'), lambda: late.cluster_lite('ming'))
PALE, GREY = 0xece2cf, 0xc9c6bd


def glazed(S, w, d, h, kind='hip', main=G_CYAN, trim=G_YELLOW, over=.9, **kw):
    """中式琉璃瓦顶。main 是瓦色，trim 是脊和瓦当边的颜色。"""
    roof(S, w, d, h, kind, tile='pot', color=main, trim='pot', tcolor=trim, over=over, lite=True, **kw)


def body_wall(S, w, d, h, y, z=0., color=PALE, x=0., paint='white'):
    """一段实墙：w 宽、d 进深，前面在 z + d/2。"""
    S.box(paint, w, h, d, (x, y, z), color=color, skip='bt')


def bays(S, w, n, z, y, h, win=(1.2, 2.1), turn=0., pil=.46, skip=(), door=(), blind=False, drop=True, crown=True, sill=1.0, tiles=False, ends=True):
    """一面墙上的壁柱和窗：n 间。turn 是哪一面。"""
    with S.at(0, 0, 0, turn):
        for i in range(n + 1):
            if (i in (0, n) and not ends) or ('p', i) in skip:
                continue
            pilaster(S, -w / 2 + w * i / n, y, z, h, pil, .18, drop=drop)
        for i in range(n):
            if i in skip:
                continue
            x = -w / 2 + w * (i + .5) / n
            dr = i in door
            window(S, x, y + (0 if dr else sill), z, win[0] * (1.12 if dr else 1), win[1] + (sill * .72 if dr else 0), door=dr, blind=blind and not dr, crown=crown)
            if tiles and not dr:
                tilework(S, x, y + .16, z, win[0] * 1.15, sill - .42)


# ---------- 海晏堂 ----------
HY = dict(W=36., D=11., H1=4.6, H2=5.0, MW=10.4, MD=2.2)


def flight_side(S, x0, x1, z0, z1, y0, y1, k):
    """顺着墙往下走的一段石阶：x0 高 y0，x1 低 y1。k 是哪边。"""
    n = 3 if S.far else max(3, round((y0 - y1) / .165))  # 一级高 16 厘米上下、踏面 35 厘米上下（示意）
    if S.far:
        p = Part()
        for i in range(n):
            a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
            h = y0 + (y1 - y0) * i / n
            p.quad((min(a, b), h, z1), (max(a, b), h, z1), (max(a, b), h, z0), (min(a, b), h, z0))
        S.put('stone', p)
    else:
        S.put('stone', treads(Part(), z1 - z0, y0 - y1, abs(x1 - x0), n), (x0, y1, (z0 + z1) / 2), math.pi / 2 * k)
    for z, s in ((z1, 1), (z0, -1)):
        tri = [(x0, 0, z), (x1, 0, z), (x1, y1, z), (x0, y0, z)]
        S.put('lime', Part().face(tri if (s > 0) == (k > 0) else tri[::-1], [(0, 0)] * 4), color=MARBLE2)
    if not S.far:
        w, e = abs(x1 - x0), .34
        L = lambda t: y0 + (y1 - y0) * t - .62
        P = Part()
        for t0, t1 in ((.05, .46), (.54, .95)):  # 两块斜顶的石板框
            q = [(x0 + (x1 - x0) * t0, .42), (x0 + (x1 - x0) * t1, .42), (x0 + (x1 - x0) * t1, L(t1)), (x0 + (x1 - x0) * t0, L(t0))]
            for (ax, ay), (bx, by) in zip(q, q[1:] + q[:1]):
                P.beam((ax, ay, z1 + .03), (bx, by, z1 + .03), .15, .10, skip='b')
        S.put('lime', P, color=MARBLE)
        S.box('lime', w, .30, .12, (mid0 := (x0 + x1) / 2, 0, z1 + .05), color=MARBLE2, skip='bk')
        for t, t1, name, half, tall in ((.255, .46, 'relief-a' if k > 0 else 'relief-c', 1.0 if k > 0 else .75, 2.1 if k > 0 else 2.0), (.745, .95, 'relief-b', 1.0, 1.4)):
            high = L(t1) - .60  # 框里能放多高
            carve(S, name, 900 if t < .5 else 620, (x0 + (x1 - x0) * t, .50, z1 + .012), (min(w * .185 / half, 1.25 * high / tall), high / tall, 1), color=MARBLE2, flip=k < 0)
    mid, long = (x0 + x1) / 2, abs(x1 - x0)
    S.block(mid, (z0 + z1) / 2, z1 - z0, long, y0, y1, math.pi / 2 * (1 if k > 0 else -1), True)


def spouts(S, a, b, ya, yb, n, turn):
    """栏杆上一路小水口：石头小盘托着铜嘴。"""
    if S.far:
        return
    for i in range(n):
        t = (i + .5) / n
        x, z, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ya + (yb - ya) * t
        S.put('lime', Part().lathe([(.08, 0), (.17, .14), (.04, .12)], 6), (x, y, z), color=MARBLE)
        S.put('pot', Part().lathe([(.03, .10), (.022, .26)], 4), (x, y, z), color=COPPER)


def arch_band(S, x, y, z, w, h, rise):
    """龛口的石套和拱心石，中间空着。"""
    n, d = 3 if S.far else 10, .22
    out, inn = arch(w + .5, h + .04, n, rise + .24), arch(w, h, n, rise)
    p, k = Part(), len(inn)
    for i in range(1, k):
        a, b, c, e = inn[i], inn[(i + 1) % k], out[(i + 1) % k], out[i]
        p.quad((*e, d), (*c, d), (*b, d), (*a, d)).quad((*a, d), (*b, d), (*b, 0), (*a, 0)).quad((*c, d), (*e, d), (*e, 0), (*c, 0))
    S.put('lime', p, (x, y, z), color=MARBLE)
    S.box('lime', .34, .62, .16, (x, y + h + rise - .12, z + d), color=MARBLE, bottom=(.7, 1), skip='k')


def haiyan(S):
    """海晏堂正楼：两层，正面十一间，中间三间凸出；左右石阶从二层门前折两折下到池边。原点在正面墙脚正中，楼往 -z。"""
    W, D, H1, H2, MW, MD = (HY[k] for k in ('W', 'D', 'H1', 'H2', 'MW', 'MD'))
    top = H1 + H2
    with S.at(0, 0, -D / 2):
        body_wall(S, W, D, top, 0)
        S.block(0, 0, W, D, top + .9)
        n = 11
        f = D / 2
        moulding(S, W, 0, f, FOOT, D, MARBLE2)
        moulding(S, W, H1 - .32, f, BAND, D)
        cornice(S, W, top - .75, f, D)
        mid = (4, 5, 6)
        for y, h, w in ((.0, H1 - .32, (1.15, 1.75)), (H1, H2 - .75, (1.2, 2.05))):
            up = y > 0
            bays(S, W, n, f, y + (0 if up else .5), h - (0 if up else .5), w, skip=(*mid, ('p', 5), ('p', 6)), drop=up, sill=.95 if up else .75, tiles=up, crown=True)
        for s in (1, -1):  # 两头和背面
            bays(S, D, 3, W / 2, .5, H1 - .82, (1.15, 1.75), s * math.pi / 2, drop=False, sill=.75, crown=False)
            bays(S, D, 3, W / 2, H1, H2 - .75, (1.2, 2.05), s * math.pi / 2, drop=False, sill=.95, crown=False)
    # 中间三间
    with S.at(0, 0, MD / 2):
        body_wall(S, MW, MD, top + .5, 0)
        S.block(0, 0, MW, MD, H1 - .02)
        S.block(0, -.2, MW, MD - .4, top + 2.4, H1 + .2)
        f = MD / 2
        moulding(S, MW, H1 - .32, f, BAND, MD)
        cornice(S, MW, top - .25, f, MD, 1.1)
        window(S, 0, H1 + .02, f, 1.75, 2.85, door=True, rise=.6)
        for s in (1, -1):
            window(S, s * 3.55, H1 + .95, f, 1.15, 2.1)
            tilework(S, s * 3.55, H1 + .16, f, 1.35, .55)
            pilaster(S, s * (MW / 2 - .35), H1, f, H2 - .25, .5, .2)
            for x in (1.62, 2.32):
                column(S, s * x, H1, f + .42, H2 - .25, .215)
        moulding(S, 5.6, top - .25, f + .55, [(.02, 0), (.05, .3), (.22, .45), (.30, .62)], .6)


def haiyan_top(S):
    """海晏堂的顶：女儿墙、琉璃瓶、三处琉璃瓦顶、中间的钟形山花。原点同海晏堂。"""
    W, D, H1, H2, MW, MD = (HY[k] for k in ('W', 'D', 'H1', 'H2', 'MW', 'MD'))
    top = H1 + H2
    with S.at(0, 0, -D / 2):
        f = D / 2
        # 女儿墙：石瓶栏杆、琉璃瓶
        y = top + .05
        for a, b, k in ((-W / 2 + 5.2, -MW / 2 - .3, 4), (MW / 2 + .3, W / 2 - 5.2, 4)):
            vases(S, (a, f + .1), (b, f + .1), y, post=(b - a) / k, solid=False, tall=.44)
            for i in range(k + 1):
                urn(S, a + (b - a) * i / k, y + .84, f + .1, .85, (G_YELLOW, G_GREEN, G_BLUE)[i % 3], 'pot')
        # 两头方亭式的顶
        for s in (1, -1):
            with S.at(s * (W / 2 - 2.6), top, 0):
                S.box('white', 5.2, .9, D - .4, (0, 0, 0), color=PALE, skip='b')
                with S.at(0, .9, 0):
                    glazed(S, 6.6, D + 1.3, 3.0, 'hip', G_CYAN, G_YELLOW)
                    finial(S, 2.7, .72)
        with S.at(0, top, -.6):  # 中间一条顶
            S.box('white', W - 10.4, .5, D - 2.4, color=PALE, skip='b')
            with S.at(0, .5, 0):
                glazed(S, W - 9.4, D - 1.0, 2.3, 'hip', G_CYAN, G_YELLOW, solid=False)
    with S.at(0, 0, MD / 2):
        f = MD / 2
        pediment(S, 0, top + .55, f + .12, 7.6, 2.5)
        tilework(S, 0, top + .05 - .95, f + .02, 2.6, .5)
        for s in (1, -1):
            urn(S, s * (MW / 2 - .4), top + .62, f - .1, 1.15, G_YELLOW, 'pot', None if S.far else G_GREEN)
            urn(S, s * 2.6, top + 1.75, f + .05, .8, G_GREEN, 'pot')
        carve(S, 'flower', 260, (0, top + 3.15, f + .14), 1.0, paint='pot', color=G_YELLOW)
        finial(S, top + 2.95, .55, z=f + .1)


def haiyan_front(S):
    """海晏堂二层门前的平台和左右两道折下来的石阶。原点同海晏堂。"""
    H1, MD = HY['H1'], HY['MD']
    # 二层门前的平台和两道石阶
    LZ, LW = 3.6, 5.2
    z0 = MD
    for s in (1, -1):
        S.box('lime', LW - 1.3, H1 - .12, LZ, (s * (LW + 1.3) / 2, 0, z0 + LZ / 2), color=PALE, skip='bk')
    niche(S, 0, 0, z0 + LZ, 2.6, 2.0, 1.0, H1 - .12)
    rocks(S, [(-.6, 0, z0 + LZ - .55, .5), (.15, 0, z0 + LZ - .7, .62), (.72, 0, z0 + LZ - .5, .42)], 7)
    S.box('stone', LW * 2 + .3, .16, LZ + .2, (0, H1 - .15, z0 + LZ / 2 + .02), skip='')
    S.block(0, z0 + LZ / 2, LW * 2 + .06, LZ, H1)
    # 平台下的石洞：一眼壁龛、乱石、垂花
    zf = z0 + LZ
    arch_band(S, 0, 0, zf, 2.6, 2.0, 1.0)
    carve(S, 'shell', 520, (0, 2.7, zf + .1), 1.7)
    for s in (1, -1):
        pilaster(S, s * 2.15, 0, zf, H1 - .3, .5, .2)
        pilaster(S, s * (LW - .35), 0, zf, H1 - .3, .5, .2)
        carve(S, 'relief-c' if s > 0 else 'relief-a', 1000, (s * 3.5, .75, zf + .012), (1.25, 1.55, 1.15) if s > 0 else (.94, 1.48, 1.15), color=MARBLE2)
    moulding(S, LW * 2, H1 - .45, zf, [(.02, 0), (.12, .1), (.14, .28)], 0)
    vases(S, (-LW, zf - .12), (LW, zf - .12), H1, post=1.75)
    spouts(S, (-LW, zf - .12), (LW, zf - .12), H1 + .95, H1 + .95, 6, 0)
    yM, xM = 2.3, 10.2
    for k in (1, -1):
        sx = lambda v: k * v
        za, zb = z0 + .55, z0 + LZ - .1
        flight_side(S, sx(LW), sx(xM), za, zb, H1, yM, k)
        vases(S, (sx(LW), zb), (sx(xM), zb), H1 - .02, yM - .02, post=1.7)
        spouts(S, (sx(LW), zb), (sx(xM), zb), H1 + .92, yM + .92, 5, 0)
        # 折角平台
        pw = 3.2
        S.box('lime', pw, yM - .1, zb - za + .3, (sx(xM + pw / 2), 0, (za + zb) / 2), color=PALE, skip='b')
        S.box('stone', pw + .16, .14, zb - za + .44, (sx(xM + pw / 2), yM - .13, (za + zb) / 2), skip='')
        S.block(sx(xM + pw / 2), (za + zb) / 2, pw + .06, zb - za + .3, yM)  # 和台阶搭上一点，免得正踩在缝上漏下去
        vases(S, (sx(xM + pw - .1), za), (sx(xM + pw - .1), zb), yM, post=1.6)
        vases(S, (sx(xM), za), (sx(xM + pw - .1), za), yM, post=1.6)
        for s in (1,):
            urn(S, sx(xM + pw - .1), yM + 1.0, za, .9)
        carve(S, 'lion', 420, (sx(xM + .05), 1.3, zb + .16), .8)
        # 往前弯着下到地面的一段，拆成三小节
        steps_ = [(xM + pw * .53, zb + .1, 0.), (xM + pw * .60, zb + 2.0, .16 * k), (xM + pw * .74, zb + 3.8, .30 * k)]
        hs = [yM, yM * 2 / 3, yM / 3, 0]
        for (x, z, t), h0, h1 in zip(steps_, hs, hs[1:]):
            if S.far:
                stairs(S, sx(x), z, 2.5, h0 - h1, 1.95, h1, t, cheeks=False, paint='stone')
            else:
                S.put('stone', treads(Part(), 2.5, h0 - h1, 1.95, 5), (sx(x), h1, z), t)
                c = A(sx(x), 0, z) + Y(t) @ A(0, 0, .975)
                S.block(c[0], c[2], 2.5, 1.95, h0, h1, t, True)
            if h1 > .05:
                S.box('lime', 2.5, h1, 1.95, Y(t) @ A(0, 0, .97) + A(sx(x), 0, z), t, MARBLE2, skip='bt')
            for e in (1, -1):
                a, b = A(sx(x), 0, z) + Y(t) @ A(e * 1.32, 0, -.02), A(sx(x), 0, z) + Y(t) @ A(e * 1.32, 0, 1.97)
                vases(S, (a[0], a[2]), (b[0], b[2]), h0 - .05, h1 - .05, post=2.0)
                spouts(S, (a[0], a[2]), (b[0], b[2]), h0 + .9, h1 + .9, 2, 0)
                if h1 < .05:
                    urn(S, b[0], .95, b[2], .85)
                S.put('lime', Part().quad((b[0], 0, b[2]), (a[0], 0, a[2]), (a[0], h0, a[2]), (b[0], h1, b[2])) if e * 1 < 0 else Part().quad((a[0], 0, a[2]), (b[0], 0, b[2]), (b[0], h1, b[2]), (a[0], h0, a[2])), color=MARBLE2)


# ---------- 十二生肖水池 ----------
NORTH = ['牛', '兔', '蛇', '羊', '鸡', '猪']
SOUTH = ['鼠', '虎', '龙', '马', '猴', '狗']
BENCH = 1.4
TIP = 19.8


def pool_edge():
    """池沿的轮廓（逆时针，x、z）：靠楼一头窄，两排石台往外张，前面弧形收成一个尖。"""
    a = math.radians(47)
    arm = [(2.3 + math.cos(a) * t, .4 + math.sin(a) * t) for t in (0, 10.4)]
    right = [(1.9, -.6), arm[0], arm[1], (10.7, 9.2), (10.0, 10.8), (8.2, 12.0), (7.4, 13.4), (7.0, 14.8), (5.6, 15.8), (4.2, 16.4), (3.2, 17.6), (1.8, 19.0), (0, TIP)]
    # 前面的花瓣边削一遍角，圆一些；同 walk-ymy.ts 的 poolEdge
    lobe = right[3:]
    soft = [lobe[0]] + [q for a_, b_ in zip(lobe, lobe[1:]) for q in ((a_[0] * .75 + b_[0] * .25, a_[1] * .75 + b_[1] * .25), (a_[0] * .25 + b_[0] * .75, a_[1] * .25 + b_[1] * .75))] + [lobe[-1]]
    right = right[:3] + soft
    return right + [(-x, z) for x, z in right[:-1][::-1]]


def rocks(S, spots, seed=2, color=0xb9b2a2):
    """堆着的太湖石样的乱石。"""
    rng = np.random.default_rng(seed)
    for x, y, z, r in spots:
        n, m = (5, 3) if S.far else (9, 6)
        ph = rng.random(6) * 6
        f = lambda a, j: 1 + .24 * math.sin(a * 2 + ph[0] + j) + .16 * math.sin(a * 3 + ph[1] - j * 1.7) + .10 * math.sin(a * 5 + ph[2] + j * 2.3)
        prof = [(max(.02, math.sin(math.pi * (.12 + .88 * j / m)) * r), -math.cos(math.pi * (.12 + .88 * j / m)) * r * .85) for j in range(m + 1)]
        S.put('lime', Part().lathe(prof, n, wob=f), (x, y + r * .55, z), rng.random() * 6, (1, .8 + rng.random() * .7, 1), color)


def clam_clay():
    """石蚌：两扇壳张开，棱一道道，里头一个水口。朝 -y，宽约 3、高约 2。"""
    c = Clay((-1.7, -1.35, -.15), (1.7, 1.0, 2.15), .042)
    for lid, (tilt, y0) in enumerate(((-1.0, .15), (.42, .30))):
        for i in range(15):
            a = math.radians(-80 + i * 11.4)
            s, u = math.sin(a), math.cos(a)
            P = []
            for t in (0, .3, .6, .85, 1.0):
                r = t * (1.58 if lid else 1.42)
                lift = math.sin(t * math.pi * .55) * .34
                h, back = u * r * math.cos(tilt) + lift * math.sin(-tilt), u * r * math.sin(tilt) * (1 if lid else 1.0) + (lift * .5 if lid else -lift * .1)
                P.append((s * r, y0 + back, .22 + max(-.1, h if lid else h * .28 + .05)))
            c.join(c.path(P, [.07, .10, .125, .125, .085], (1, .8, .9), fine=2), .05)
    c.join(c.egg((0, .1, .16), (.9, .55, .22)), .08)
    for k in (1, -1):
        curl(c, (k * .62, .16), .24, 1.4, k, .07, -.42, math.pi / 2, .05)
    c.join(c.rod((0, -.2, .3), (0, -.28, .72), .13, .07), .05)
    return carved(c, 'clam', 14000, 1, 1, 50)


def bowl(S, x, y, z, r, h, color=MARBLE, n=28):
    """高脚石盆。"""
    n = 8 if S.far else n
    p = [(r * .52, 0), (r * .52, h * .10), (r * .36, h * .16), (r * .22, h * .30), (r * .26, h * .46), (r * .20, h * .60), (r * .55, h * .72), (r * .95, h * .88), (r, h * .96), (r, h), (r * .92, h), (r * .80, h * .90), (r * .3, h * .82), (0, h * .80)]
    S.put('lime', Part().lathe(p[::2] + [p[-1]] if S.far else p, n, wob=None if S.far else (lambda a, i: 1 + (.025 * math.cos(a * 14) if 5 <= i <= 9 else 0))), (x, y, z), color=color)


def water(S, ring, y, color=0x9fb4ae):
    """水面：网页那边另换成真的水，这里只当占位（粗的一档用）。"""
    if S.far:
        S.put('tint', Part().face([(x, y, z) for x, z in ring], [(0, 0)] * len(ring)), color=color)


def curbing(S, ring, h, wide, close=True, color=MARBLE2, block=True):
    """池沿石：一圈压边的石条，带线脚。"""
    n = len(ring)
    P = Part()
    pts = [np.array(q, float) for q in ring]
    nor = []
    for i in range(n):
        a, b, c = pts[i - 1], pts[i], pts[(i + 1) % n]
        d0, d1 = (b - a) / max(1e-6, np.linalg.norm(b - a)), (c - b) / max(1e-6, np.linalg.norm(c - b))
        m = A(d0[1] + d1[1], -(d0[0] + d1[0]))
        m = m / max(.3, np.linalg.norm(m))
        nor.append(m / max(.55, float(np.dot(m, A(d0[1], -d0[0])))))
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[i][1] * pts[(i + 1) % n][0] for i in range(n))
    s = 1 if area > 0 else -1  # 往外
    prof = [(wide / 2, 0), (wide / 2, h * .22), (wide * .36, h * .34), (wide * .36, h * .74), (wide / 2 + .04, h * .86), (wide / 2 + .04, h), (-wide / 2, h), (-wide / 2, -.5)]
    if S.far:
        prof = [prof[0], prof[5], prof[6], prof[7]]
    for i in range(n if close else n - 1):
        j = (i + 1) % n
        for (o0, y0), (o1, y1) in zip(prof, prof[1:]):
            q = lambda k, o, y: (pts[k][0] + nor[k][0] * o * s, y, pts[k][1] + nor[k][1] * o * s)
            f = [q(i, o0, y0), q(j, o0, y0), q(j, o1, y1), q(i, o1, y1)]
            P.quad(*(f if s < 0 else f[::-1]))
        if block:
            mid, d = (pts[i] + pts[j]) / 2, pts[j] - pts[i]
            S.block(mid[0], mid[1], np.linalg.norm(d) + .1, wide, h, 0, -math.atan2(d[1], d[0]))
    S.put('lime', P, color=color)


def benches():
    """两边石台：在哪、朝哪、坐着谁。摆出去是朝西（转 -90 度），+x 那边是南。u 顺着石台往外。"""
    a = math.radians(47)
    for k, names in ((1, SOUTH), (-1, NORTH)):
        u, v = A(k * math.cos(a), 0, math.sin(a)), A(k * math.sin(a), 0, -math.cos(a))
        turn = math.atan2(-v[0], -v[2])
        yield A(k * 2.3, 0, .4) + u * 5.2 + v * .72, turn, (1 if (Y(-turn) @ u)[0] > 0 else -1), names


def zodiac_row(S):
    """石台上的十二尊像，原点同生肖池。"""
    for mid, turn, side, names in benches():
        with S.at(*mid, turn):
            for i, name in enumerate(names):
                zodiac(S, name, side * (i - 2.5) * 1.7, BENCH, -.02, 0, (1500, 1300))


def zodiac_pool(S):
    """生肖池：原点在石蚌正中，池子往 +z 张开。"""
    ring = pool_edge()
    curbing(S, ring, .52, .62)
    water(S, ring, .30)
    S.put('stone', Part().face([(x, -.42, z) for x, z in ring][::-1], [(0, 0)] * len(ring)), color=0x8c948a)
    for mid, turn, side, names in benches():
        with S.at(*mid, turn):
            L, d = 10.6, 1.5
            S.box('lime', L, BENCH - .2, d, (0, 0, 0), color=PALE, skip='bt')
            S.block(0, 0, L, d, BENCH)
            for (o, y, h) in ((.16, 0, .22), (.10, .20, .10), (.09, BENCH - .30, .10), (.20, BENCH - .18, .18)):
                S.box('lime', L + o * 2, h, d + o * 2, (0, y, 0), color=MARBLE2, skip='b')
            for i in range(6):
                x = (i - 2.5) * 1.7
                for f in (0, math.pi):
                    with S.at(0, 0, 0, f):
                        S.box('lime', 1.30, .62, .05, (x, .38, d / 2), color=MARBLE, skip='kb')
                        carve(S, 'flower', 90, (x, .69, d / 2 + .05), .50)
                        for q in (1, -1):
                            carve(S, 'scroll', 64, (x + q * .43, .52, d / 2 + .05), .38, flip=q < 0)
                        if f == 0 and i < 5:
                            S.box('lime', .22, BENCH - .60, .12, (x + .85, .30, d / 2 + .02), color=MARBLE, skip='kb')
    # 石蚌和乱石
    rocks(S, [(-1.5, -.1, .2, .62), (1.5, -.1, .2, .58), (0, -.1, .75, .55), (-.9, -.15, .9, .48), (.95, -.15, .85, .5), (-2.1, -.2, -.3, .5), (2.1, -.2, -.3, .5), (0, .1, -.4, .8)])
    S.put('lime', clay_part('clam', 90 if S.far else 3400, clam_clay), (0, .55, 0), color=MARBLE)
    S.block(0, 0, 3.4, 1.9, 2.4)
    # 圆石座喷水盆
    S.put('lime', Part().lathe([(1.5, 0), (1.5, .30), (1.32, .36), (1.32, .62), (1.44, .70), (1.44, .80), (0, .80)], 8 if S.far else 26), (0, -.42, 13.4), color=MARBLE2)
    bowl(S, 0, .36, 13.4, 1.5, 1.55)
    S.block(0, 13.4, 2.4, 2.4, 1.9)
    if not S.far:
        for q in range(4):
            carve(S, 'dolphin', 420, A(0, .36, 13.4) + Y(q * math.pi / 2 + .78) @ A(0, 0, .72), .52, q * math.pi / 2 + .78)
    # 池沿弧尖的卷草、鱼龙
    for k in (1, -1):
        carve(S, 'dolphin', 1100, (k * 9.6, .5, 11.4), 1.0, k * -2.2)
        carve(S, 'dolphin', 900, (k * 5.9, .5, 15.9), .85, k * -2.6)
        S.block(k * 9.6, 11.4, .8, .8, 1.8)
        S.block(k * 5.9, 15.9, .7, .7, 1.6)
        carve(S, 'scroll', 420, (k * 2.6, .5, 18.5), 1.0, k * .75, flip=k < 0)
        seatower(S, k * 13.6, 10.6)
    carve(S, 'shell', 420, (0, .5, TIP + .1), 1.3)


def seatower(S, x, z):
    """池子两侧的喷水塔：八角圆池，中间海兽托着三层石盆，顶上一个番花。"""
    with S.at(x, 0, z):
        ring = [(math.sin(a) * 2.0, math.cos(a) * 2.0) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]
        curbing(S, ring, .5, .42)
        water(S, ring, .3)
        S.put('lime', Part().lathe([(.95, -.4), (.95, .30), (.72, .42), (.60, 1.05), (.78, 1.18), (.78, 1.30), (0, 1.3)], 8 if S.far else 20), color=PALE)
        for q in range(4):
            carve(S, 'dolphin', 700, Y(q * math.pi / 2) @ A(0, .30, .92), .82, q * math.pi / 2)
        bowl(S, 0, 1.25, 0, 1.15, 1.2)
        bowl(S, 0, 2.25, 0, .78, 1.05, n=20)
        bowl(S, 0, 3.10, 0, .48, .85, n=16)
        S.put('lime', Part().lathe([(.10, 3.7), (.24, 3.95), (.26, 4.15), (.10, 4.36), (0, 4.6)], 6 if S.far else 12), color=MARBLE)
        for q in range(4):
            carve(S, 'flower', 110, Y(q * math.pi / 2) @ A(0, 4.06, .22), .40, q * math.pi / 2)
        S.block(0, 0, 1.9, 1.9, 4.4)


# ---------- 大水法 ----------
def shrine(S):
    """大水法的石龛：中间高券、两旁小券，像三间牌坊；涡卷满布，两侧高方柱，外边一对大扶壁。原点在正面脚下，前头是水池。"""
    B = .9  # 石座高
    S.box('lime', 15.4, B, 4.2, (0, 0, -.6), color=PALE, skip='bt')
    moulding(S, 15.4, 0, 1.5, [(.22, 0), (.22, .24), (.12, .34), (.08, .62), (.18, .74), (.18, B)], 4.2, MARBLE2)
    S.block(0, -.6, 15.4, 4.2, B)
    H = 5.2
    with S.at(0, B, 0):
        # 中龛：一个半圆深龛，后墙是贝壳顶
        n = 6 if S.far else 14
        w = 3.7
        inn, out = arch(w, 3.9, n, w / 2), arch(6.4, 0, 3, 0)
        P = Part()
        # 正面墙：拱以外的石面
        k = len(inn)
        path_ = inn[2:]  # 从右拱脚到左拱脚
        for a, b in zip(path_, path_[1:]):
            ya, yb = 7.0, 7.0
            P.quad((a[0], a[1], .5), (a[0], ya, .5), (b[0], yb, .5), (b[0], b[1], .5))
            P.quad((*a, .5), (*b, .5), (*b, -1.0), (*a, -1.0))
        for s in (1, -1):
            q = [(s * w / 2, 0, .5), (s * 3.2, 0, .5), (s * 3.2, 7.0, .5), (s * w / 2, 7.0, .5)]
            P.quad(*(q if s > 0 else q[::-1]))
            q = [(s * w / 2, 0, -1.0), (s * w / 2, 0, .5), (s * w / 2, 3.9, .5), (s * w / 2, 3.9, -1.0)]
            P.quad(*(q if s < 0 else q[::-1]))
            q = [(s * 3.2, 0, -1.6), (s * 3.2, 0, .5), (s * 3.2, 7.0, .5), (s * 3.2, 7.0, -1.6)]
            P.quad(*(q if s < 0 else q[::-1]))
        P.quad((-3.2, 7.0, .5), (3.2, 7.0, .5), (3.2, 7.0, -1.6), (-3.2, 7.0, -1.6))
        P.quad((3.2, 0, -1.6), (-3.2, 0, -1.6), (-3.2, 7.0, -1.6), (3.2, 7.0, -1.6))
        S.put('lime', P, color=PALE)
        S.put('lime', Part().face([(x, y, -1.0) for x, y in inn], [(0, 0)] * k), color=MARBLE2)
        rib = Part()  # 拱边一圈线脚
        for r, h_, z in ((0, .30, .56), (.34, .16, .64))[:1 if S.far else 2]:
            pts = [(math.cos(a) * (w / 2 + .15 + r), 3.9 + math.sin(a) * (w / 2 + .15 + r)) for a in np.linspace(0, math.pi, n + 1)]
            pts = [(pts[0][0], 0)] + pts + [(pts[-1][0], 0)]
            for a, b in zip(pts, pts[1:]):
                rib.beam((*a, z), (*b, z), .16, h_)
        S.put('lime', rib, color=MARBLE)
        carve(S, 'shell', 700, (0, 4.05, -.95), (3.0, 2.0, 2.0))
        carve(S, 'lion', 2300, (0, 3.72, -.62), 1.15)
        # 七级落水的石坎，越往下越宽、越往前
        for i in range(7):
            y, z, ww = 2.75 - i * .42, -.72 + i * .20, 1.5 + i * .30
            pr = [(0, -.30), (.34, -.22), (.52, -.05), (.56, .02), (.50, .06), (.40, .02), (-.3, .0)]
            pr = pr[::3] if S.far else pr
            q = Part()
            m = 3 if S.far else 12
            f = lambda t, o: (math.sin(t) * (ww * .62 + o), math.cos(t) * (.30 + o * .9))
            for t0, t1 in zip(np.linspace(-1.5, 1.5, m + 1), np.linspace(-1.5, 1.5, m + 1)[1:]):
                for (o0, y0), (o1, y1) in zip(pr, pr[1:]):
                    a, b, c_, d_ = f(t0, o0), f(t1, o0), f(t1, o1), f(t0, o1)
                    q.quad((a[0], y0, a[1]), (b[0], y0, b[1]), (c_[0], y1, c_[1]), (d_[0], y1, d_[1]))
            S.put('lime', q, (0, y, z), color=MARBLE)
        S.block(0, -.9, 6.4, 1.6, 7.0)
        S.block(0, .3, 4.0, 1.4, 1.2)
        # 两旁小券
        for s in (1, -1):
            with S.at(s * 4.65, 0, -.1):
                S.box('lime', 2.9, H - .4, 1.7, (0, 0, -.45), color=PALE, skip='b')
                S.block(0, -.45, 2.9, 1.7, H)
                window(S, 0, .25, .42, 1.35, 2.3, blind=True, rise=.68, sash=None)
                bowl(S, 0, .35, .75, .62, .95, n=16)
                carve(S, 'lion', 700, (0, 2.15, .40), .62)
                cornice(S, 2.9, H - .6, .4, 1.7, .72)
                for q in (1, -1):
                    carve(S, 'garland', 420, (q * 1.10, 1.4, .42), (.9, 1.2, .9))
                urn(S, 0, H + .02, 0, 1.0)
                carve(S, 'scroll', 700, (-s * .55, H - .02, .1), 1.7, flip=s > 0)
            for x in (2.45, 3.15):  # 双柱夹着中龛
                column(S, s * x, 0, 1.15, H, .235)
            S.box('lime', 1.75, .55, 1.2, (s * 2.8, H, .95), color=MARBLE)
            moulding_box(S, s * 2.8, H + .5, .95, 1.75, 1.2)
            carve(S, 'scroll', 700, (s * 2.75, H + .82, 1.35), 1.7, flip=s > 0)
            urn(S, s * 3.35, H + .85, 1.1, .85)
            S.block(s * 2.8, 1.1, 1.5, .9, H)
            # 高方柱
            with S.at(s * 7.0, 0, -.2):
                S.box('lime', 1.35, 6.9, 1.35, color=PALE, skip='bt')
                S.block(0, 0, 1.35, 1.35, 7.2)
                moulding(S, 1.35, 0, .675, [(.16, 0), (.16, .3), (.06, .42)], 1.35)
                for q in range(4):
                    with S.at(0, 0, 0, q * math.pi / 2):
                        S.box('lime', .86, 4.4, .06, (0, .9, .675), color=MARBLE, skip='kb')
                        if q == 0:  # 上下两块瓶花浮雕，跟石板连成一体；两侧紧贴小券和扶壁，看不见，不雕
                            carve(S, 'relief-c', 640, (0, 3.10, .742), (.54, 1.0, .85))
                            carve(S, 'relief-c', 640, (0, .98, .742), (.54, 1.0, .85), flip=True)
                        if q != 2:
                            carve(S, 'shell', 110, (0, 5.5, .69), .95)
                cornice(S, 1.35, 6.4, .675, 1.35, .95, teeth=False)
                cornice_back(S, 1.35, 6.4, .95)
                urn(S, 0, 7.18, 0, 1.45, flower=None if S.far else MARBLE2)
            # 大扶壁：一层层往外卷下去
            with S.at(s * 7.62, 0, -.3):
                m = 4 if S.far else 12
                prof = [(0, 0), (3.0, 0), (3.0, .5)] + [(3.0 - 2.9 * math.sin(t) ** .8, .5 + 4.6 * (1 - math.cos(t))) for t in np.linspace(0, math.pi / 2, m)][1:] + [(0, 5.1)]
                S.put('lime', Part().slab([(x, y) for x, y in prof], 1.0), turn=0 if s > 0 else math.pi, color=PALE)
                e = Part()
                for a, b in zip(prof[2:-1], prof[3:]):
                    e.beam((s * a[0], a[1], 0), (s * b[0], b[1], 0), 1.25, .20)
                S.put('lime', e, color=MARBLE)
                carve(S, 'scroll', 900, (s * 1.25, .35, .5), 1.9, flip=s < 0)
                carve(S, 'scroll', 600, (s * .55, 2.5, .5), 1.2, m=np.eye(3), flip=s < 0)
                carve(S, 'scroll', 500, (s * 2.75, .15, .5), 1.0, flip=s < 0)
                urn(S, s * 2.75, .55, 0, 1.0)
                S.block(s * 1.4, 0, 2.8, 1.0, 1.4)
                S.block(s * .5, 0, 1.0, 1.0, 4.0)
        # 顶上：断开的弧形山花，中间一面贝壳匾
        cornice(S, 6.4, 6.35, .5, 2.1, 1.0)
        n2 = 4 if S.far else 9
        top = [(3.2 * math.cos(a), 1.75 * math.sin(a)) for a in np.linspace(0, math.pi, n2 * 2)]
        S.put('lime', Part().slab(top, 1.1), (0, 7.1, -.35), color=PALE)
        e = Part()
        for a, b in zip(top, top[1:]):
            e.beam((*a, 0), (*b, 0), 1.45, .26)
        S.put('lime', e, (0, 7.1, -.35), color=MARBLE)
        carve(S, 'shell', 560, (0, 7.25, .2), (2.1, 1.7, 1.6))
        for s in (1, -1):
            carve(S, 'scroll', 700, (s * 1.75, 7.0, .2), 1.55, flip=s > 0)
            urn(S, s * 2.9, 7.75, -.2, 1.0)
        carve(S, 'flower', 420, (0, 8.55, .22), 1.1)
        urn(S, 0, 8.8, -.35, 1.35, flower=None if S.far else MARBLE2)


def moulding_box(S, x, y, z, w, d):
    """柱头上的一方压顶石。"""
    for o, h, dy in ((.06, .10, 0), (.16, .12, .10), (.24, .10, .22)):
        S.box('lime', w + o * 2, h, d + o * 2, (x, y + dy, z), color=MARBLE, skip='')


def cornice_back(S, w, y, k):
    with S.at(0, 0, 0, math.pi):
        moulding(S, w, y, w / 2, [(a * k, b * k) for a, b in CORNICE], 0, MARBLE, sides=False)


def dashui_pool(S):
    """大水法的椭圆水池：23.5 × 10 米水面，海棠形的边；一只鹿、十只狗。原点在池子正中，北边（-z）贴着石龛。"""
    a_, b_ = 11.75, 5.0
    n = 16 if S.far else 48
    ring = [(math.cos(t) * a_ * (1 + .045 * math.cos(6 * t)), -math.sin(t) * b_ * (1 + .06 * math.cos(6 * t))) for t in np.linspace(0, 2 * math.pi, n + 1)[:-1]]
    curbing(S, ring, .55, .66, block=False)
    for i in range(0, n, 2):
        p, q = np.array(ring[i]), np.array(ring[(i + 2) % n])
        d = q - p
        S.block(*((p + q) / 2), np.linalg.norm(d) + .1, .7, .55, 0, -math.atan2(d[1], d[0]))
    water(S, ring, .32)
    S.put('stone', Part().face([(x, -.42, z) for x, z in ring], [(0, 0)] * n), color=0x8c948a)
    # 石座上的鹿和狗
    rocks(S, [(-.4, -.5, .2, .55), (.45, -.5, -.1, .55), (0, -.5, .6, .45)], 5)
    beast_at(S, 'stag', 0, .12, .4, 0, 3600, .98)
    S.block(0, .4, 1.0, 1.6, 2.0)
    for s in (1, -1):
        for i in range(5):
            x = s * (3.0 + i * 1.62)
            z = (-.9, 1.6, -1.9, 1.2, -.5)[i] * (1 - i * .06)
            to = math.atan2(0 - x, .4 - z)
            rocks(S, [(x, -.55, z, .42)], 11 + i * 2 + (s > 0))
            beast_at(S, 'hound', x, .10, z, to, 1450, 1.02, (i + (s > 0)) % 3)
            S.block(x, z, .7, .7, 1.2)
    # 石鱼一对，在龛前两侧喷水
    for s in (1, -1):
        carve(S, 'dolphin', 1200, (s * 5.2, .5, -4.6), 1.15, -s * .5)
    # 池沿的石盆花座
    for t in np.linspace(.25, math.pi - .25, 7):
        x, z = math.cos(t) * (a_ + 1.0), math.sin(t) * (b_ + 1.0)
        S.put('lime', Part().box(.72, .34, .72, skip='b').box(.84, .08, .84, (0, .34, 0), skip=''), (x, 0, z), color=MARBLE2)
        S.block(x, z, .8, .8, .42)


def jet_tower(S):
    """方形喷水塔：十三层，越往上越收，每层四角一只小兽头；立在花瓣形圆池里，四周两圈铜喷管（大 8、小 80）。"""
    n = 24 if S.far else 64
    R = 8.75
    ring = [(math.cos(t) * R * (.895 + .105 * abs(math.sin(4 * t)) ** .62), -math.sin(t) * R * (.895 + .105 * abs(math.sin(4 * t)) ** .62)) for t in np.linspace(0, 2 * math.pi, n + 1)[:-1]]
    curbing(S, ring, .5, .56, block=False)
    for i in range(0, n, 4):
        p, q = np.array(ring[i]), np.array(ring[(i + 4) % n])
        d = q - p
        S.block(*((p + q) / 2), np.linalg.norm(d) + .1, .7, .5, 0, -math.atan2(d[1], d[0]))
    water(S, ring, .30)
    S.put('stone', Part().face([(x, -.42, z) for x, z in ring], [(0, 0)] * n), color=0x8c948a)
    y, w = -.4, 3.1
    S.box('lime', w + .5, .95, w + .5, (0, y, 0), color=PALE, skip='b')
    S.box('lime', w + .8, .16, w + .8, (0, y + .92, 0), color=MARBLE2, skip='')
    y += 1.06
    if not S.far:
        for q in range(4):
            for e in (1, -1):
                carve(S, 'scroll', 170, Y(q * math.pi / 2) @ A(e * .85, .02, (w + .5) / 2), .62, q * math.pi / 2, flip=e < 0)
            carve(S, 'dolphin', 420, Y(q * math.pi / 2 + .785) @ A(0, .55, 2.35), .62, q * math.pi / 2 + .785)
    for i in range(13):
        h = .66 * (.965 ** i)
        w0 = w * (1 - .062 * i)
        S.box('lime', w0, h * .70, w0, (0, y, 0), color=PALE, skip='bt')
        S.box('lime', w0 + .30, h * .14, w0 + .30, (0, y + h * .68, 0), color=MARBLE, skip='', bottom=.9)
        S.box('lime', w0 + .42, h * .10, w0 + .42, (0, y + h * .82, 0), color=MARBLE2, skip='')
        if not S.far:
            for q in range(4):
                carve(S, 'flower' if i % 2 else 'shell', 60 if i > 5 else 90, Y(q * math.pi / 2) @ A(0, 0, w0 / 2) + A(0, y + (h * .34 if i % 2 else h * .12), 0), h * .72, q * math.pi / 2)
                for e in (1, -1):
                    S.box('lime', w0 * .14, h * .68, .05, Y(q * math.pi / 2) @ A(e * w0 * .42, 0, w0 / 2) + A(0, y, 0), q * math.pi / 2, MARBLE, skip='kbt')
        y += h * .92
    S.put('lime', Part().lathe([(.36, 0), (.40, .14), (.20, .30), (.42, .62), (.46, .86), (.26, 1.12), (.10, 1.3), (0, 1.5)], 6 if S.far else 14), (0, y, 0), color=MARBLE)
    if not S.far:
        pipe = lambda r, h: Part().lathe([(r * 1.7, 0), (r, .06), (r, h), (r * 1.25, h + .02), (r * .7, h + .05)], 5)
        big, small = pipe(.075, .95), pipe(.032, .78)
        for i in range(8):
            a = 2 * math.pi * (i + .5) / 8
            S.put('pot', big, (math.sin(a) * 4.4, -.35, math.cos(a) * 4.4), color=COPPER)
        for i in range(80):
            a = 2 * math.pi * i / 80
            S.put('pot', small, (math.sin(a) * 6.4, -.35, math.cos(a) * 6.4), 0, (1, 1 + .22 * math.sin(i * 1.9), 1), COPPER)
    S.block(0, 0, 3.6, 3.6, 8.)


if __name__ == '__main__':
    M = Marks('yuanmingyuan', '圆明园西洋楼', 'ming')
    M.add('海晏堂', haiyan, ((15, 9, 34), (0, 4.5, 2)))
    M.add('海晏堂顶', haiyan_top, ((9, 15, 26), (0, 10, 0)))
    M.add('海晏堂前', haiyan_front, ((13, 7, 26), (0, 2.6, 5)))
    M.add('生肖池', zodiac_pool, ((9, 7.5, 30), (0, .8, 6)))
    M.add('生肖像', zodiac_row, [((3, 3.4, 18), (-5, 2.2, 6), 45), ((-1.2, 3.0, 9), (-5.4, 2.3, 4.6), 40)])
    M.add('大水法', shrine, ((7, 5.5, 22), (0, 4.6, 0)))
    M.add('大水法池', dashui_pool, ((9, 6, 17), (0, .4, 0)))
    M.add('喷水塔', jet_tower, ((12, 9, 20), (0, 3.8, 0)))
    more(M)
    if 'join' in args():  # 只拼其中几件也要写文件
        M.only = None
    # 分三份：1747 年就有的和花木、园墙；1756 年起的；1781 年起的远瀛观。
    M.save({'-b': '海晏堂 海晏堂顶 海晏堂前 生肖池 生肖像 蓄水楼 大水法 大水法池 喷水塔 观水法 方外观 竹亭 养雀笼 线法山亭 线法山门 线法画'.split(), '-c': '远瀛观 远瀛观翼 远瀛观台'.split()})
