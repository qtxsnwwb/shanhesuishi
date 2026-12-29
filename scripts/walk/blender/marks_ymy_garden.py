"""圆明园西洋楼的其余几座：蓄水楼、远瀛观、观水法细做；方外观、谐奇趣、线法山、竹亭、养雀笼、万花阵亭、线法画只做远处收景的样子。
有依据的只有：蓄水楼南北面各十三间、顶上水池 27.36 × 5.72 米；远瀛观正面五间、门旁缠葡萄藤的石柱；观水法五扇石屏风；谐奇趣主楼面阔 25.6 米（约）。其余尺寸示意。"""
from marks_ymy_beasts import *  # noqa: F401,F403

PALE, GREYB = 0xece2cf, 0xb9b8b2
BLUES = (G_YELLOW, G_GREEN, G_BLUE)


def glazed(S, w, d, h, kind='hip', main=G_CYAN, trim=G_YELLOW, over=.9, **kw):
    roof(S, w, d, h, kind, tile='pot', color=main, trim='pot', tcolor=trim, over=over, lite=True, **kw)


def oval(S, x, y, z, r=.62, color=MARBLE, glass=GLASS, crest=True):
    """椭圆小窗：石套一圈，四角卷草。"""
    n = 8 if S.far else 14
    if S.far:
        S.put('pot', Part().face([(math.cos(a) * r, math.sin(a) * r * 1.28, .03) for a in np.linspace(0, 2 * math.pi, n + 1)[:-1]], [(0, 0)] * n), (x, y, z), color=glass)
        return
    P = Part()
    q = lambda k, a, o: (math.cos(a) * (r + o), math.sin(a) * (r * 1.28 + o), k)
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        P.quad(q(.14, a, 0), q(.14, a, .2), q(.14, b, .2), q(.14, b, 0))
        P.quad(q(.14, a, .2), q(0, a, .2), q(0, b, .2), q(.14, b, .2))
        P.quad(q(.14, b, 0), q(-.1, b, 0), q(-.1, a, 0), q(.14, a, 0))
    S.put('lime', P, (x, y, z), color=color)
    S.put('pot', Part().face([(math.cos(a) * r, math.sin(a) * r * 1.28, .02) for a in np.linspace(0, 2 * math.pi, n + 1)[:-1]], [(0, 0)] * n), (x, y, z), color=glass)
    if not S.far:
        S.box('timber', .05, r * 2.5, .05, (x, y - r * 1.25, z + .05), color=0x6d4a34)
        S.box('timber', r * 1.96, .05, .05, (x, y - .025, z + .05), color=0x6d4a34)
        if not crest:
            return
        carve(S, 'shell', 44, (x, y + r * 1.28 + .10, z + .12), .62, color=color)
        for s in (1, -1):
            carve(S, 'scroll', 30, (x + s * r * .55, y - r * 1.28 - .42, z + .12), .5, color=color, flip=s < 0)


# ---------- 蓄水楼 ----------
def cistern(S):
    """工字形的蓄水楼：中间一条台子，顶上是水池；两头两层是水车房。长边朝 ±z，东头（+x）有层层下来的石梯。"""
    L, D, H = 30.4, 9.6, 7.0  # 中段长、进深、台面高
    EW, ED, EH = 8.4, 15.0, 9.6
    S.box('white', L, H, D, color=PALE, skip='bt')
    S.block(0, 0, L, D, H)
    n = 9
    for t in (0, math.pi):
        with S.at(0, 0, 0, t):
            z = D / 2
            moulding(S, L, 0, z, FOOT, 0, MARBLE2, sides=False)
            cornice(S, L, H - .7, z, 0, .9)
            for i in range(n + 1):
                pilaster(S, -L / 2 + L * i / n, .5, z, H - 1.2, .46, .18, order='plain', drop=False)
            for i in range(n):
                x = -L / 2 + L * (i + .5) / n
                if i in (1, 4, 7):
                    window(S, x, .1, z, 1.7, 3.0, door=True, blind=True, rise=.85)
                else:
                    oval(S, x, 3.5, z, crest=i == 4 or i % 2 == 0)
    # 顶上的水池：石沿、栏杆
    ring = [(-13.68, 2.86), (13.68, 2.86), (13.68, -2.86), (-13.68, -2.86)]
    S.box('stone', L, .14, D, (0, H - .02, 0), skip='b')
    with S.at(0, H + .1, 0):
        curbing2(S, 27.36, 5.72, .62)
        S.put('tint', Part().box(27.36, .02, 5.72, skip='bfklr'), (0, .30, 0), color=0x6f8a8c)
    for s in (1, -1):
        vases(S, (-L / 2, s * (D / 2 - .2)), (L / 2, s * (D / 2 - .2)), H + .12, post=3.4, tall=.5, gap=.84)
        if not S.far:
            for i in range(5):
                urn(S, -L / 2 + L * i / 4, H + 1.0, s * (D / 2 - .2), .72, BLUES[i % 3], 'pot')
    # 两头的水车房
    for s in (1, -1):
        with S.at(s * (L / 2 + EW / 2 - .1), 0, 0):
            S.box('white', EW, EH, ED, color=PALE, skip='bt')
            S.block(0, 0, EW, ED, EH)
            for t, w, m in ((0, EW, 2), (math.pi, EW, 2), (s * math.pi / 2, ED, 3)):
                with S.at(0, 0, 0, t):
                    z = (ED if w == EW else EW) / 2
                    moulding(S, w, 0, z, FOOT, 0, MARBLE2)
                    moulding(S, w, 4.7, z, BAND, 0)
                    cornice(S, w, EH - .75, z, 0, teeth=t == 0)
                    for i in range(m + 1):
                        pilaster(S, -w / 2 + .26 + (w - .52) * i / m, .5, z, 4.2, .5, .2, order='plain', drop=False)
                        pilaster(S, -w / 2 + .26 + (w - .52) * i / m, 5.02, z, EH - 5.75, .46, .18, order='plain', drop=False)
                    for i in range(m):
                        x = -w / 2 + w * (i + .5) / m
                        window(S, x, 1.2 if m == 3 or i else .1, z, 1.3, 2.1 if m == 3 or i else 3.0, blind=True, crown=False)
                        oval(S, x, 6.9, z, .52, crest=False)
            with S.at(0, EH, 0):
                with S.at(0, 0, 0, math.pi / 2):
                    glazed(S, ED + 1.9, EW + 1.9, 2.9, 'hip', G_CYAN, G_YELLOW)
                finial(S, 2.6, .62)
    # 东头的石梯：从地面一折折上到水车房二层
    x0 = L / 2 + EW - .1
    S.box('lime', 2.2, 4.75, 5.4, (x0 + 1.1, 0, 0), color=PALE, skip='bl')
    S.box('stone', 2.3, .14, 5.5, (x0 + 1.12, 4.72, 0), skip='')
    S.block(x0 + 1.1, 0, 2.2, 5.4, 4.86)
    window(S, x0 + 1.1, .1, 2.70, 1.1, 2.4, blind=True, door=True, crown=False)
    with S.at(x0 + 2.2, 0, 0, math.pi / 2):
        window(S, 0, .3, .0, 1.9, 2.2, blind=True, rise=.7)
        vases(S, (-2.7, -.15), (2.7, -.15), 4.86, post=1.8, gap=.64)
    for s in (1, -1):
        with S.at(x0 + 1.1, 0, s * 2.7, 0 if s > 0 else math.pi):
            stairs(S, 0, 0, 1.9, 2.43, 3.6, 2.43, cheeks=False, n=14)
            S.box('lime', 1.9, 2.43, 3.6, (0, 0, 1.8), color=MARBLE2, skip='b')
            S.box('lime', 2.2, 2.43, 1.7, (0, 0, 4.4), color=MARBLE2, skip='b')
            S.block(0, 4.4, 2.2, 1.7, 2.43)
            stairs(S, 0, 5.2, 1.9, 2.43, 3.6, 0, cheeks=False, n=14)
            for e in (1, -1):
                vases(S, (e * .98, 0), (e * .98, 3.6), 4.84, 2.4, post=1.8, gap=.64)
                vases(S, (e * .98, 3.6), (e * .98, 5.2), 2.42, post=1.6, gap=.64)
                vases(S, (e * .98, 5.2), (e * .98, 8.8), 2.4, 0, post=1.8, gap=.64)
                urn(S, e * .98, .95, 8.85, .8)


def curbing2(S, w, d, h):
    """长方水池的石沿。"""
    for z, l, t in ((d / 2, w, 0), (d / 2, w, math.pi)):
        with S.at(0, 0, 0, t):
            S.box('lime', w + .9, h, .45, (0, 0, z + .22), color=MARBLE2, skip='b')
    for t in (math.pi / 2, -math.pi / 2):
        with S.at(0, 0, 0, t):
            S.box('lime', d, h, .45, (0, 0, w / 2 + .22), color=MARBLE2, skip='b')
    S.block(0, 0, w + .9, d + .9, h)


# ---------- 远瀛观 ----------
YY = (38., 17., 3.6)  # 台子宽、深、高


def yuanying_base(S):
    """远瀛观的高台、栏杆和正面台阶。原点同远瀛观。"""
    BW, BD, B = YY
    S.box('brick', BW, B, BD, color=0xffffff, skip='b')
    S.block(0, 0, BW, BD, B)
    for t, w, d in ((0, BW, BD), (math.pi, BW, BD), (math.pi / 2, BD, BW), (-math.pi / 2, BD, BW)):
        with S.at(0, 0, 0, t):
            moulding(S, w, 0, d / 2, FOOT, 0, MARBLE2)
            moulding(S, w, B - .42, d / 2, [(.02, 0), (.14, .10), (.16, .24), (.24, .30), (.24, .44)], 0)
            if t == 0:
                for i in range(6):
                    for s in (1, -1):
                        x = s * (5.6 + i * 2.55)
                        if i < 5:
                            tilework(S, x + s * 1.2, .95, d / 2, 1.5, 1.7, (G_YELLOW, G_GREEN, G_BLUE)) if i % 2 else carve(S, 'garland', 260, (x + s * 1.2, .95, d / 2), (1.7, 1.2, 1.1))
                        S.box('lime', .44, B - 1.0, .12, (x, .56, d / 2 + .04), color=MARBLE, skip='kb')
    with S.at(0, B, 0):
        vases(S, (-BW / 2 + .3, BD / 2 - .25), (-4.4, BD / 2 - .25), 0, post=2.6)
        vases(S, (4.4, BD / 2 - .25), (BW / 2 - .3, BD / 2 - .25), 0, post=2.6)
        for s in (1, -1):
            vases(S, (s * (BW / 2 - .25), BD / 2 - .3), (s * (BW / 2 - .25), -BD / 2 + .3), 0, post=3.2)
            urn(S, s * 4.4, .98, BD / 2 - .25, 1.0)
            urn(S, s * (BW / 2 - .3), .98, BD / 2 - .25, 1.0)
    # 正面台阶：先在中间出一个平台，左右各一段往两边下
    S.box('lime', 7.4, B - .14, 3.0, (0, 0, BD / 2 + 1.5), color=PALE, skip='bk')
    S.box('stone', 7.6, .15, 3.1, (0, B - .15, BD / 2 + 1.52), skip='')
    S.block(0, BD / 2 + 1.5, 7.4, 3.0, B)
    vases(S, (-3.7, BD / 2 + 2.85), (3.7, BD / 2 + 2.85), B, post=1.85)
    zf = BD / 2 + 3.0
    window(S, 0, .1, zf, 2.0, 2.0, blind=True, rise=.7, crown=False)
    carve(S, 'lion', 700, (0, 2.95, zf + .05), .85)
    for s in (1, -1):
        with S.at(s * 3.7, 0, BD / 2 + 1.5, s * math.pi / 2):
            stairs(S, 0, 0, 2.6, B, 6.3, 0, cheeks=False)
            for e in (1, -1):
                if e * s > 0:
                    vases(S, (e * 1.36, 0), (e * 1.36, 6.3), B - .02, 0, post=2.1)
                    urn(S, e * 1.36, .95, 6.35, .9)


def yuanying(S):
    """远瀛观：高台上的主殿，灰砖墙嵌白石，正面五间，中间重檐庑殿。正面朝 +z，原点在台子正中。"""
    BW, BD, B = YY
    with S.at(0, B, 0):
        W, D, H = 17.6, 9.4, 6.3
        z0 = -1.6
        with S.at(0, 0, z0):  # 中间五间
            S.box('brick', W, H, D, color=0xffffff, skip='bt')
            S.block(0, 0, W, D, H + 1.6)
            f = D / 2
            moulding(S, W, 0, f, FOOT, D, MARBLE2)
            cornice(S, W, H - .75, f, D)
            for x in (-W / 2 + .35, -4.9, 4.9, W / 2 - .35):
                pilaster(S, x, .5, f, H - 1.2, .56, .22)
            for s in (1, -1):
                window(S, s * 6.75, 1.25, f, 1.45, 2.6, rise=.5)
                tilework(S, s * 6.75, .42 + .2, f, 1.7, .5)
                window(S, s * 3.55, 1.25, f, 1.25, 2.6, rise=.45)
            # 正门：缠葡萄藤的石柱、圆花窗山花
            window(S, 0, .02, f, 2.1, 3.1, door=True, rise=.95)
            for s in (1, -1):
                column(S, s * 1.95, 0, f + .85, H - .5, .33, vine=True, faces=3000)
                column(S, s * 2.85, 0, f + .45, H - .5, .30, vine=True, faces=1500)
                S.block(s * 2.0, f + .85, .9, .9, H)
                S.block(s * 2.85, f + .45, .9, .9, H)
            S.box('lime', 7.0, .30, 1.5, (0, H - .52, f + .62), color=MARBLE, skip='')
            cornice(S, 7.0, H - .28, f + 1.25, 1.5, .85)
            pediment(S, 0, H + .42, f + .9, 7.4, 3.1, clock=.82)
            for s in (1, -1):
                urn(S, s * 3.3, H + .45, f + .9, 1.15)
            urn(S, 0, H + 3.5, f + .9, .9, G_YELLOW, 'pot')
            for t, w in ((math.pi, W), (math.pi / 2, D), (-math.pi / 2, D)):
                with S.at(0, 0, 0, t):
                    k = 5 if w == W else 2
                    for i in range(k):
                        window(S, -w / 2 + w * (i + .5) / k, 1.25, (D if w == W else W) / 2, 1.3, 2.5, crown=False)
            with S.at(0, H, 0):
                skirt(S, W + 2.0, D + 2.0, 2.0, 1.15, tile='pot', color=G_CYAN, trim='pot', tcolor=G_YELLOW, over=1.0, lite=True)
                S.box('white', W - 2.0, 2.3, D - 2.0, (0, 0, 0), color=PALE, skip='bt')
                cornice(S, W - 2.0, 1.75, D / 2 - 1.0, D - 2.0, .7)
                for i in range(5):
                    oval(S, (i - 2) * 3.0, 1.45, D / 2 - 1.0, .26)
                with S.at(0, 2.3, 0):
                    glazed(S, W - .2, D - .2, 3.2, 'hip', G_CYAN, G_YELLOW)
                    finial(S, 2.95, .8)


def yuanying_wings(S):
    """远瀛观两翼：往前伸成凹字形，前头各一座钟形顶的方亭。原点同远瀛观。"""
    with S.at(0, YY[2], 0):
        # 两翼往前伸：凹字形，前头各一座钟形顶的方亭
        for s in (1, -1):
            with S.at(s * 12.2, 0, .9):
                w, d, h = 6.8, 11.4, 5.4
                S.box('brick', w, h, d, color=0xffffff, skip='bt')
                S.block(0, 0, w, d, h)
                moulding(S, w, 0, d / 2, FOOT, d, MARBLE2)
                cornice(S, w, h - .7, d / 2, d, .9)
                for x in (-w / 2 + .3, w / 2 - .3):
                    pilaster(S, x, .5, d / 2, h - 1.15, .5, .2)
                window(S, 0, 1.1, d / 2, 1.7, 2.3, rise=.6)
                for t in (math.pi / 2, -math.pi / 2):
                    with S.at(0, 0, 0, t):
                        for i in range(3):
                            window(S, -d / 2 + d * (i + .5) / 3, 1.1, w / 2, 1.25, 2.2, crown=False)
                            pilaster(S, -d / 2 + d * (i + 1) / 3, .5, w / 2, h - 1.15, .42, .16, drop=False) if i < 2 else None
                with S.at(0, h, d / 2 - 3.2):
                    S.box('white', 5.6, .9, 5.6, color=PALE, skip='b')
                    n = 8 if S.far else 28
                    bell = [(3.75, .82), (3.55, 1.05), (3.05, 1.5), (2.75, 2.2), (2.55, 3.0), (2.0, 3.8), (1.05, 4.35), (.45, 4.6)]
                    S.put('pot', Part().lathe(bell[::2] + [bell[-1]] if S.far else bell, n), color=G_CYAN)
                    if not S.far:
                        for i in range(16):
                            a = 2 * math.pi * i / 16
                            rib = Part()
                            for (r0, y0), (r1, y1) in zip(bell, bell[1:]):
                                rib.beam((0, y0 + .02, r0), (0, y1 + .02, r1), .12, .10, skip='bf')
                            S.put('pot', rib, turn=a, color=G_YELLOW)
                    S.put('pot', Part().lathe([(3.86, .70), (3.92, .80), (3.80, .92)], n), color=G_YELLOW)
                    finial(S, 4.45, .72)
                    S.pitch(0, 0, 7.4, 7.4, .7, 4.6, 0, .4, True)
                with S.at(0, h, -d / 2 + 3.1):
                    glazed(S, 7.6, 7.2, 2.2, 'hip', G_CYAN, G_YELLOW)


# ---------- 观水法 ----------
def panel_clay(k):
    """石屏风上的浮雕：盔甲、军旗、刀剑、枪、炮、号角堆成一簇。宽 1.5、高 2.3，朝 -y。"""
    c = Clay((-.80, -.24, -.05), (.80, .05, 2.40), .020)
    for i, a in enumerate((-46, -28, -12, 12, 28, 46)):
        s, u = math.sin(math.radians(a)), math.cos(math.radians(a))
        tip = (s * 1.25, -.03, .80 + u * 1.30)
        c.join(c.rod((-s * .55, -.03, .80 - u * .6), tip, .022, .018), .008)
        if (i + k) % 3 == 0:  # 旗
            for j in range(5):
                q = (s * (1.15 - j * .12), -.05 - .02 * (j % 2), .80 + u * (1.2 - j * .12))
                c.join(c.path([q, (q[0] + .16 * (1 if a > 0 else -1), -.09, q[2] - .10), (q[0] + .30 * (1 if a > 0 else -1), -.05, q[2] - .22)], [.05, .06, .03], (1, .5, 1), fine=2), .02)
        elif (i + k) % 3 == 1:  # 戟、矛头
            c.join(c.path([tip, (s * 1.36, -.03, .80 + u * 1.42)], [.05, .008], (1, .5, 1)), .01)
            c.join(c.path([(tip[0] - u * .12, -.04, tip[2] + s * .12), (tip[0], -.05, tip[2]), (tip[0] + u * .12, -.04, tip[2] - s * .12)], [.012, .035, .012], (1, .6, 1)), .01)
        else:
            c.join(c.egg((tip[0], -.05, tip[2]), (.05, .04, .08)), .02)
    if k % 2 == 0:  # 胸甲和盔
        c.join(c.egg((0, -.03, 1.00), (.27, .15, .34)), .03)
        for s in (1, -1):
            c.join(c.egg((s * .27, -.03, 1.20), (.13, .10, .11)), .03)
            c.join(c.path([(s * .05, -.17, 1.25), (s * .13, -.17, 1.02), (s * .04, -.14, .80)], [.014, .022, .012], fine=3), .01)
        for i in range(5):
            c.join(c.path([((i - 2) * .11, -.08, .74), ((i - 2) * .13, -.07, .54)], [.055, .045], (1, .6, 1)), .012)
        c.join(c.egg((0, -.05, 1.56), (.15, .13, .17)), .02)
        c.join(c.path([(-.16, -.09, 1.50), (0, -.19, 1.48), (.16, -.09, 1.50)], [.02, .03, .02], fine=3), .01)
        c.join(c.path([(0, -.08, 1.72), (.10, -.09, 1.90), (.26, -.07, 1.84), (.32, -.05, 1.66)], [.05, .08, .07, .02], (1, .6, 1), fine=4), .02)
    else:  # 盾、炮管、炮弹
        c.join(c.egg((0, -.02, 1.12), (.34, .11, .44)), .02)
        c.join(c.path([(math.sin(a) * .30, -.09, 1.12 + math.cos(a) * .39) for a in np.linspace(0, 2 * math.pi, 17)], [.026] * 17), .01)
        c.join(c.egg((0, -.14, 1.14), (.12, .08, .15)), .03)
        for s in (1, -1):
            c.join(c.rod((s * .62, -.05, .34), (s * .10, -.09, .60), .10, .075), .02)
            c.join(c.rod((s * .66, -.05, .32), (s * .60, -.05, .35), .125, .125), .01)
    for i in range(7):
        c.join(c.ball(((i - 3) * .15, -.05, .13 + .08 * (i % 2)), .075), .01)
    for s in (1, -1):
        leafy(c, (s * .20, .20), (s * .66, .58), .20, -.02, 2)
        c.join(c.path([(s * .18, -.06, .40), (s * .46, -.10, .52), (s * .62, -.08, .82), (s * .50, -.05, 1.02)], [.03, .045, .035, .02], fine=4), .012)
    return carved(c, 'armour', 16000, 1, 1, 50)


def crane_clay():
    """铜鹤，单脚立着，高约 1.7。"""
    c = Clay((-.35, -.62, -.02), (.35, .62, 1.85), .02)
    c.join(c.path([(0, .34, .92), (0, .02, .98), (0, -.20, 1.10)], [.10, .17, .12], (.85, 1, 1), fine=3), .04)
    c.join(c.path([(0, -.22, 1.14), (0, -.36, 1.32), (0, -.28, 1.52), (0, -.32, 1.68)], [.09, .05, .042, .055], fine=4), .03)
    c.join(c.rod((0, -.34, 1.69), (0, -.60, 1.66), .028, .008), .015)
    c.join(c.path([(0, .30, .95), (0, .50, .84), (0, .58, .66)], [.09, .08, .03], (1, .7, 1), fine=3), .03)
    for s in (1, -1):
        c.join(c.path([(s * .13, -.10, 1.04), (s * .17, .16, .96), (s * .10, .44, .80)], [.07, .085, .02], (.5, 1, 1), fine=3), .02)
    c.join(c.path([(.05, .02, .86), (.05, .04, .44), (.05, .0, .04)], [.045, .024, .024], fine=2), .02)
    c.join(c.path([(-.05, .0, .86), (-.05, -.10, .60), (-.05, .06, .40)], [.045, .024, .020], fine=2), .02)
    for a in (-.5, 0, .5):
        c.join(c.rod((.05, .0, .03), (.05 + math.sin(a) * .16, -math.cos(a) * .16, .02), .018, .010), .008)
    c.join(c.rod((0, .0, .0), (0, .0, .02), .24, .24), .01)
    return carved(c, 'crane', 9000, 1, 1, 50)


CARVE.update({'crane': crane_clay, **{f'armour{k}': (lambda k=k: panel_clay(k)) for k in range(5)}})


def viewing(S):
    """观水法：弧形排开的五扇石屏风、宝座台、铜鹤、伞盖，两头小方石塔，再外是两座西洋门。正面朝 +z。"""
    S.box('lime', 13.0, .5, 5.2, (0, 0, 1.2), color=PALE, skip='b')
    S.box('stone', 13.2, .12, 5.4, (0, .48, 1.2), skip='')
    S.block(0, 1.2, 13.0, 5.2, .60)
    stairs(S, 0, 3.8, 5.0, .6, .9, 0, n=4)
    for i in range(5):
        a = (i - 2) * .27
        x, z = math.sin(a) * 8.4, (1 - math.cos(a)) * 8.4 - 1.2
        with S.at(x, .6, z, -a):
            S.box('lime', 2.0, 3.35, .42, (0, 0, 0), color=PALE, skip='b')
            S.block(0, 0, 2.0, .42, 3.4)
            S.box('lime', 2.16, .34, .60, (0, 0, 0), color=MARBLE2, skip='b')
            for s in (1, -1):
                S.box('lime', .17, 2.6, .10, (s * .86, .34, .24), color=MARBLE, skip='kb')
            S.box('lime', 1.9, .12, .10, (0, 2.86, .24), color=MARBLE, skip='k')
            carve(S, f'armour{i}', 1900, (0, .42, .20), (1.0, 1.02, 1.15))
            if S.far:
                S.box('lime', 2.3, .40, .70, (0, 3.02, 0), color=MARBLE, skip='')
            else:
                moulding(S, 2.0, 3.0, .21, [(.02, 0), (.10, .10), (.12, .24), (.20, .32), (.20, .42)], .42)
            if not S.far:
                with S.at(0, 0, 0, math.pi):
                    moulding(S, 2.0, 3.0, .21, [(.02, 0), (.10, .10), (.12, .24), (.20, .32), (.20, .42)], .42)
            if not S.far:
                carve(S, 'shell', 340, (0, 3.42, .16), (1.0, .85, .8))
            for s in (() if S.far else (1, -1)):
                carve(S, 'scroll', 240, (s * .62, 3.36, .16), .72, flip=s > 0)
            if not S.far:
                urn(S, 0, 4.0, 0, .55)
    for s in (1, -1):
        with S.at(s * 5.55, .6, 1.15):  # 小方石塔
            S.box('lime', 1.0, .5, 1.0, color=MARBLE2, skip='b')
            y = .5
            for i, (w, h) in enumerate(((.82, 1.5), (.64, .8), (.46, .6))):
                S.box('lime', w, h, w, (0, y, 0), color=PALE, skip='b')
                if not S.far:
                    for q in range(4):
                        carve(S, 'garland' if i == 0 else 'flower', 130, Y(q * math.pi / 2) @ A(0, 0, w / 2) + A(0, y + (.12 if i == 0 else h / 2), 0), (.8, .85, .7) if i == 0 else w * .6, q * math.pi / 2)
                y += h
                S.box('lime', w + .30, .12, w + .30, (0, y, 0), color=MARBLE, skip='')
                y += .12
            S.put('lime', Part().lathe([(.16, 0), (.24, .2), (.10, .42), (.15, .55), (0, .85)], 6 if S.far else 10), (0, y, 0), color=MARBLE)
            S.block(0, 0, 1.0, 1.0, 4.0)
        with S.at(s * 10.2, 0, .6):  # 西洋门
            westgate(S)
        carve(S, 'crane', 1100, (s * 2.3, .6, 2.7), 1.0, 0, 'pot', COPPER)
        S.block(s * 2.3, 2.7, .6, .6, 2.2)
    # 宝座和伞盖
    S.box('timber', 3.4, .32, 2.3, (0, .6, 1.5), color=0x7d3a22)
    S.block(0, 1.5, 3.4, 2.3, .92)
    seat = Part()
    seat.box(1.55, .10, 1.05, (0, .52, 0), skip='')
    for a in (1, -1):
        for b in (1, -1):
            seat.box(.13, .52, .13, (a * .68, 0, b * .43), skip='tb')
        seat.box(.10, .50, .95, (a * .73, .62, -.02), skip='b')
    seat.box(1.55, .16, .10, (0, .30, .46), skip='')
    seat.box(1.55, .95, .10, (0, .62, -.48), skip='b', top=(.62, 1))
    S.put('timber', seat, (0, .92, 1.45), color=0x8a5a22)
    S.box('pot', 1.36, .10, .86, (0, 1.54, 1.47), color=0xc7982f, skip='b')
    S.put('timber', Part().beam((0, .9, .62), (0, 4.3, .62), .07, .07), color=0x7d3a22)
    n = 8 if S.far else 24
    S.put('tint', Part().lathe([(1.12, 0), (1.12, .46)], n, wob=lambda a, j: 1 + .02 * math.sin(a * 12)), (0, 3.75, .62), color=0xc79a34)
    S.put('tint', Part().lathe([(1.12, .46), (.60, .66), (.06, .80), (0, .92)], n), (0, 3.75, .62), color=0xc79a34)


def westgate(S, w=3.6, h=5.0):
    """花园里的西洋门：石券、卷草扶壁、三角山花。能穿过去。"""
    for s in (1, -1):
        S.box('lime', .95, h, .95, (s * (w / 2 - .47), 0, 0), color=PALE, skip='b')
        S.block(s * (w / 2 - .47), 0, .95, .95, h)
        for t in (0,) if S.far else (0, math.pi):
            with S.at(0, 0, 0, t):
                pilaster(S, s * (w / 2 - .47), 0, .475, h - .1, .5, .14)
        if S.far:
            continue
        S.put('lime', Part().slab([(0, 0), (1.25, 0), (1.15, .5), (.7, .9), (.35, 1.8), (0, 3.0)], .5), (s * w / 2, 0, 0), 0 if s > 0 else math.pi, color=PALE)
        carve(S, 'scroll', 200, (s * (w / 2 + .5), .15, .25), 1.0, flip=s < 0)
    n = 3 if S.far else 10
    r = w / 2 - .95
    a = arch(r * 2, h - 1.25 - r, n)
    P = Part()
    for p, q in zip(a[2:], a[3:]):
        for z in (.40, -.40):
            f = [(p[0], p[1], z), (p[0], h, z), (q[0], h, z), (q[0], q[1], z)]
            P.quad(*(f if z > 0 else f[::-1]))
        P.quad((*p, .40), (*q, .40), (*q, -.40), (*p, -.40))
    S.put('lime', P, color=PALE)
    if S.far:
        S.box('lime', w + .5, .40, 1.4, (0, h - .1, 0), color=MARBLE, skip='')
        S.box('lime', w * .8, 1.1, .5, (0, h + .3, 0), color=PALE, skip='b', top=(.45, 1))
        S.block(0, 0, w, .9, h + .3, h - 1.2)
        return
    for t in (0, math.pi):
        with S.at(0, 0, 0, t):
            cornice(S, w, h - .1, .475, .95, .62, teeth=False)
            carve(S, 'shell', 200, (0, h - 1.25, .40), .7)
    pediment(S, 0, h + .38, 0, w * .92, 1.25)
    S.block(0, 0, w, .9, h + .3, h - 1.2)


# ---------- 远处收景的 ----------
def simple_front(S, w, n, y, z, h, door=None, win=(1.2, 2.0), sill=.8, crown=False, drop=False):
    for i in range(n + 1):
        pilaster(S, -w / 2 + .25 + (w - .5) * i / n, y, z, h, .42, .16, order='leaf' if drop or crown else 'plain', drop=drop)
    for i in range(n):
        x = -w / 2 + w * (i + .5) / n
        d = i == door
        window(S, x, y + (0 if d else sill), z, win[0], win[1] + (sill if d else 0), crown=crown, door=d)


def fangwai(S):
    """方外观：两层三间小楼，重檐庑殿顶，左右弧形外梯上二层。正面朝 +z。"""
    W, D = 12.4, 9.0
    S.box('white', W, 9.2, D, color=PALE, skip='bt')
    S.block(0, 0, W, D, 9.6)
    for t, w in ((0, W), (math.pi, W), (math.pi / 2, D), (-math.pi / 2, D)):
        with S.at(0, 0, 0, t):
            z = (D if w == W else W) / 2
            moulding(S, w, 0, z, FOOT, 0, MARBLE2)
            moulding(S, w, 4.3, z, BAND, 0)
            cornice(S, w, 8.45, z, 0)
            simple_front(S, w, 3, .5, z, 3.8, 1 if t == 0 else None, crown=t == 0)
            simple_front(S, w, 3, 4.62, z, 3.85, 1 if t == 0 else None, crown=t == 0)
    with S.at(0, 9.25, 0):
        skirt(S, W + 2.2, D + 2.2, 2.1, 1.2, tile='pot', color=G_CYAN, trim='pot', tcolor=G_YELLOW, over=1.1, lite=True)
        S.box('white', W - 2.0, 1.9, D - 2.0, color=PALE, skip='bt')
        with S.at(0, 1.9, 0):
            glazed(S, W + .2, D + .2, 3.0, 'hip', G_CYAN, G_YELLOW)
            finial(S, 2.8, .7)
    # 门前平台和两道弧形梯
    S.box('lime', 5.0, 4.45, 2.2, (0, 0, D / 2 + 1.1), color=PALE, skip='b')
    S.block(0, D / 2 + 1.1, 5.0, 2.2, 4.6)
    S.box('stone', 5.2, .15, 2.3, (0, 4.45, D / 2 + 1.12), skip='')
    vases(S, (-2.5, D / 2 + 2.1), (2.5, D / 2 + 2.1), 4.6, post=1.7)
    window(S, 0, .1, D / 2 + 2.2, 1.7, 2.2, blind=True, rise=.7, crown=False)
    for s in (1, -1):
        for i in range(4):
            a0 = i * .24
            r = 7.0
            x, z = s * (2.5 + math.sin(a0) * r), D / 2 + 1.1 + (1 - math.cos(a0)) * r
            h0, h1 = 4.6 * (1 - i / 4), 4.6 * (1 - (i + 1) / 4)
            t = s * (math.pi / 2 - a0 - .12)
            stairs(S, x, z, 2.0, h0 - h1, 1.70, h1, t, cheeks=False, n=6)
            if h1 > .1:
                S.box('lime', 2.0, h1, 1.70, A(x, 0, z) + Y(t) @ A(0, 0, .85), t, PALE, skip='bt')
            for e in (1, -1):
                p, q = A(x, 0, z) + Y(t) @ A(e * 1.02, 0, 0), A(x, 0, z) + Y(t) @ A(e * 1.02, 0, 1.72)
                vases(S, (p[0], p[2]), (q[0], q[2]), h0 - .04, h1 - .04, post=2.0, caps=i in (0, 3))


def pumphouse(S):
    """谐奇趣西北的蓄水楼：两层，上层是水池间（里面长 16.3、宽 10.1 米），楼的样子照铜版画示意。门朝 +z。"""
    W, D, H = 11.6, 17.8, 8.4
    S.box('white', W, H, D, color=PALE, skip='bt')
    S.block(0, 0, W, D, H)
    for t, w, n in ((0, W, 3), (math.pi, W, 3), (math.pi / 2, D, 4), (-math.pi / 2, D, 4)):
        with S.at(0, 0, 0, t):
            z = (D if w == W else W) / 2
            moulding(S, w, 0, z, FOOT, 0, MARBLE2)
            moulding(S, w, 4.1, z, BAND, 0)
            cornice(S, w, H - .75, z, 0)
            simple_front(S, w, n, .5, z, 3.6, 1 if t == 0 else None)
            for i in range(n):
                oval(S, -w / 2 + w * (i + .5) / n, 6.0, z, .55)
    with S.at(0, H, 0, math.pi / 2):
        glazed(S, D + 1.8, W + 1.8, 3.2, 'hip', G_CYAN, G_YELLOW)
        finial(S, 3.0, .66)


def xieqiqu(S):
    """谐奇趣：主楼三层（顶层三间），面阔约 25.6 米；两边弧形廊子接八角亭。正面朝 +z，半圆形的门前台阶。"""
    W, D = 25.6, 11.0
    B = 1.5
    S.box('lime', W + 4, B, D + 6, (0, 0, 1.4), color=PALE, skip='b')
    S.block(0, 1.4, W + 4, D + 6, B)
    with S.at(0, B, 0):
        S.box('white', W, 8.6, D, color=PALE, skip='bt')
        S.block(0, 0, W, D, 9.0)
        for t, w, n in ((0, W, 7), (math.pi, W, 7), (math.pi / 2, D, 3), (-math.pi / 2, D, 3)):
            with S.at(0, 0, 0, t):
                z = (D if w == W else W) / 2
                moulding(S, w, 4.0, z, BAND, 0)
                cornice(S, w, 7.9, z, 0, teeth=t == 0)
                simple_front(S, w, n, 0, z, 4.0, n // 2 if w == W else None, sill=.9)
                simple_front(S, w, n, 4.32, z, 3.55, n // 2 if t == 0 else None, sill=.7, win=(1.2, 1.9))
        vases(S, (-W / 2, D / 2), (W / 2, D / 2), 8.7, post=3.6, solid=False, tall=.45, gap=.80)
        vases(S, (-W / 2, -D / 2), (W / 2, -D / 2), 8.7, post=3.6, solid=False, tall=.45, gap=.80)
        with S.at(0, 8.7, 0):
            S.box('white', 11.2, 3.6, 7.6, color=PALE, skip='b')
            for t in (0, math.pi):
                with S.at(0, 0, 0, t):
                    simple_front(S, 11.2, 3, 0, 3.8, 3.3, 1, sill=.6, win=(1.2, 1.7))
                    cornice(S, 11.2, 3.05, 3.8, 0, .75, teeth=t == 0)
            with S.at(0, 3.65, 0):
                glazed(S, 13.4, 9.6, 3.3, 'hip', G_CYAN, G_YELLOW)
                finial(S, 3.0, .8)
        for s in (1, -1):
            for i in range(5):  # 弧廊
                a0, a1 = i * .22, (i + 1) * .22
                r = 15.0
                P = lambda a: A(s * (W / 2 + math.sin(a) * r), 0, 2.0 + (1 - math.cos(a)) * r)
                p, q = P(a0), P(a1)
                m, d = (p + q) / 2, q - p
                t = -math.atan2(d[2], d[0])
                with S.at(m[0], 0, m[2], t):
                    l = np.linalg.norm(d)
                    S.box('lime', l + .1, B, 3.4, (0, -B, 0), color=PALE, skip='b')
                    S.block(0, 0, l + .1, 3.4, 0.02)
                    S.box('lime', l + .1, .5, 3.4, (0, 3.6, 0), color=MARBLE, skip='')
                    for z in (1.45, -1.45):
                        for x in (-l / 2, 0):
                            if S.far:
                                S.box('lime', .34, 3.6, .34, (x, 0, z), color=MARBLE, skip='tb')
                                continue
                            S.put('lime', Part().lathe([(.26, 0), (.26, .2), (.18, .3), (.17, 3.2), (.28, 3.6)], 9), (x, 0, z), color=MARBLE)
                        if S.far:
                            continue
                        vases(S, (-l / 2, z), (l / 2, z), 0, post=3.4, caps=False, gap=.90)
                        vases(S, (-l / 2, z), (l / 2, z), 4.05, post=3.4, tall=.40, solid=False, caps=False, gap=.90)
            e = P(1.36)
            with S.at(e[0] + s * .9, -B, e[2] + 1.2):  # 八角亭
                octagon(S, 3.9, (4.6, 3.9), B, tiles=3)
        stairs(S, 0, D / 2 + 4.4, 9.0, B, 2.7, -B)


def octagon(S, r, storeys=(4.2,), base_=.5, main=G_CYAN, trim=G_YELLOW, double=False, tiles=4):
    """八角亭：石台、每面一个券窗、攒尖琉璃顶。"""
    n = 8
    ang = math.pi / 8
    S.put('lime', Part().lathe([(r + .9, 0), (r + .9, base_), (0, base_)], 8), turn=ang, color=PALE)
    ring_block(S, r + .7, base_, 0, 4)
    y = base_
    for k, h in enumerate(storeys):
        S.put('white', Part().lathe([(r, 0), (r, h)], 8), (0, y, 0), ang, color=PALE)
        for i in range(8):
            a = i * math.pi / 4
            off = r * math.cos(ang)
            with S.at(0, y, 0, a):
                if S.far:
                    if i % 2 == 0:
                        window(S, 0, .7, off, 1.2, h * .45)
                else:
                    window(S, 0, .1 if i == 0 and k == 0 else .8, off, 1.2, h * .46 + (.7 if i == 0 and k == 0 else 0), door=i == 0 and k == 0, crown=False)
            q = Y(a + ang) @ A(0, 0, r - .05)
            if not S.far:
                pilaster_post(S, q[0], y, q[2], h, a + ang)
        S.put('lime', Part().lathe([(r + .04, h - .5), (r + .16, h - .4), (r + .2, h - .2), (r + .42, h - .1), (r + .42, h)], 8), (0, y, 0), ang, color=MARBLE)
        ring_block(S, r, y + h, y, 4)
        y += h
    n = 8
    R = r + 1.0
    if double:
        S.put('pot', Part().lathe([(R, 0), (R * .82, .35), (R * .58, .95)], 8), (0, y, 0), ang, color=main)
        S.put('white', Part().lathe([(R * .58, .8), (R * .58, 1.9)], 8), (0, y, 0), ang, color=PALE)
        y += 1.85
        R *= .80
    prof = [(R, -.12), (R, 0), (R * .80, .42), (R * .52, 1.15), (R * .24, 2.15), (.12, 3.0)]
    S.put('pot', Part().lathe(prof, 8), (0, y, 0), ang, color=main)
    if not S.far:
        for i in range(8):
            rib = Part()
            for (r0, y0), (r1, y1) in zip(prof[1:], prof[2:]):
                rib.beam((0, y0 + .05, r0), (0, y1 + .05, r1), .24, .20, skip='')
            S.put('pot', rib, (0, y, 0), i * math.pi / 4 + ang, color=trim)
        low = [(r0 / .80, y0 - 1.85) for r0, y0 in ((R, 0), (R * .82, .35), (R * .58, .95))]
        for q in (prof[1:], low) if double else (prof[1:],):
            wide = q[0][0] * math.sin(ang)
            rows = Part()  # 一面的瓦垄：从檐口往上，碰到戗脊为止
            line = [(r0 * math.cos(ang), y0, r0 * math.sin(ang)) for r0, y0 in q]
            for k in range(-tiles, tiles + 1):
                u = k * wide / (tiles + .6)
                for (z0, y0, e0), (z1, y1, e1) in zip(line, line[1:]):
                    if abs(u) >= e0 - .02:
                        break
                    if abs(u) > e1:
                        t = (e0 - abs(u)) / (e0 - e1)
                        z1, y1 = z0 + (z1 - z0) * t, y0 + (y1 - y0) * t
                    rows.beam((u, y0 + .02, z0), (u, y1 + .02, z1), .13, .09, skip='')
            for i in range(8):
                S.put('pot', rows, (0, y, 0), i * math.pi / 4, color=main)
    finial(S, y + 2.8, .55)
    S.pitch(0, 0, 2 * R, 2 * R, y, y + 3.0, 0, .2, True)


def pilaster_post(S, x, y, z, h, t):
    S.box('lime', .42, h, .30, (x, y, z), t, MARBLE, skip='tb')


def hillpavilion(S):
    """线法山顶的双檐八角亭。"""
    with S.at(0, 8.0, 0):  # 山顶高八米，和 walk-ymy.ts 里的土山一致
        octagon(S, 2.6, (3.4,), .6, double=True)


def hillgate(S):
    """线法山的门：一座带三个券洞的西洋门楼。"""
    for x, w, h in ((0, 4.4, 6.2), (-4.4, 3.3, 4.7), (4.4, 3.3, 4.7)):
        with S.at(x, 0, 0):
            westgate(S, w, h)


def bamboo(S):
    """竹亭：几座小竹亭用游廊连着。中间一座高，两头各一座；重檐绿瓦。正面朝 +z。"""
    for x, r in ((0, 3.2), (-9.5, 2.4), (9.5, 2.4)):
        with S.at(x, 0, 0):
            S.box('lime', r * 2 + 1, .5, r * 2 + 1, color=PALE, skip='b')
            S.block(0, 0, r * 2 + 1, r * 2 + 1, .5)
            for a in (1, -1):
                for b in (1, -1):
                    S.put('timber', Part().lathe([(.15, 0), (.14, 3.4)], 5 if S.far else 8), (a * r * .82, .5, b * r * .82), color=0x9a7a3c)
                    S.block(a * r * .82, b * r * .82, .3, .3, 3.8)
            for t in range(4):
                with S.at(0, .5, 0, t * math.pi / 2):
                    S.box('timber', r * 1.64, .36, .14, (0, 3.05, r * .82), color=0x8a6a30, skip='')
                    if t % 2:
                        S.box('timber', r * 1.64, .10, .10, (0, .75, r * .82), color=0x8a6a30, skip='')
            with S.at(0, 3.95, 0):
                k = r * 2 + 1.4
                skirt(S, k, k, 1.5, .85, tile='pot', color=G_GREEN, trim='pot', tcolor=G_YELLOW, over=1.0, lite=True)
                S.box('timber', k - 3.0, 1.2, k - 3.0, (0, 0, 0), color=0x9a7a3c, skip='b')
                with S.at(0, 1.2, 0):
                    glazed(S, k - 1.4, k - 1.4, 1.9, 'tent', G_GREEN, G_YELLOW)
    for s in (1, -1):
        gallery(S, (s * 3.4, 0), (s * 7.0, 0), .5, 2.2, 2.6, tile='pot', color=G_GREEN, trim='pot', tcolor=G_YELLOW, bay=1.8)
    for key in [k for k in S.bag if k[0] == 'wood']:  # 游廊的柱子也是竹子的颜色，不刷红
        S.put('timber', S.bag.pop(key), color=0x9a7a3c)


def birdgate(S):
    """养雀笼：中间一座西洋门，两边是关孔雀和鸟的铁丝笼屋（示意）。"""
    westgate(S, 4.6, 6.0)
    for s in (1, -1):
        with S.at(s * 6.4, 0, 0):
            S.box('lime', 7.6, .6, 4.2, color=PALE, skip='b')
            S.block(0, 0, 7.6, 4.2, 4.6)
            S.box('dark', 7.0, 3.4, 3.4, (0, .6, 0), skip='tb')
            for t in (0, math.pi):
                with S.at(0, .6, 0, t):
                    for i in range(5):
                        S.put('lime', Part().lathe([(.2, 0), (.15, .2), (.14, 3.0), (.22, 3.4)], 5 if S.far else 8), (-3.6 + i * 1.8, 0, 1.9), color=MARBLE)
                    if not S.far:
                        g = Part()
                        for i in range(28):
                            g.box(.03, 3.4, .03, (-3.6 + 7.2 * i / 27, 0, 1.86), skip='tbk')
                        for i in range(6):
                            g.box(7.2, .03, .03, (0, .3 + i * .55, 1.86), skip='lrk')
                        S.put('pot', g, color=0x8a7a4a)
            S.box('lime', 7.8, .45, 4.4, (0, 4.0, 0), color=MARBLE, skip='')
            with S.at(0, 4.45, 0):
                glazed(S, 8.6, 5.2, 1.7, 'hip', G_GREEN, G_YELLOW)


def mazepavilion(S):
    """万花阵当中高台上的八角亭。"""
    S.put('lime', Part().lathe([(4.6, 0), (4.6, 1.3), (0, 1.3)], 8), turn=math.pi / 8, color=PALE)
    ring_block(S, 4.4, 1.3, 0, 4)
    stairs(S, 0, 4.1, 2.4, 1.3, 2.2)
    with S.at(0, 1.3, 0):
        octagon(S, 2.6, (3.6,), .15)


def painted(S):
    """线法画：几层立墙，墙上挂着画，画的是西洋街景，近大远小，一层层往里收，中间留一条路。正面朝 +z（朝西摆）。
    墙宽照记载里的一丈一尺，画的内容没有查到，是示意；颜色照旧油画压暗。"""
    rng = np.random.default_rng(7)
    walls = [0xb39c74, 0xa58b66, 0x9a8470, 0xad9f82, 0x9f8a62, 0xa89078]
    roofs = [0x6e4a38, 0x5a5650, 0x74533c]

    def mix(a, b, t):
        return a + (b - a) * t

    for row in range(5):
        z, wide, n = -row * 7.0, 3.5 - row * .25, 3 if row < 4 else 2
        inner, tall = 7.0 - row * 1.1, 7.0 - row * .5
        for s in (1, -1):
            for k in range(n):
                x0, x1, h = inner + k * (wide + .06), inner + k * (wide + .06) + wide, tall
                cx = s * (x0 + x1) / 2
                S.box('lime', wide, h, 1.1, (cx, 0, z), color=PALE, skip='b')
                S.block(cx, z, wide, 1.1, h)
                S.box('lime', wide + .04, .45, 1.24, (cx, 0, z), color=MARBLE2, skip='b')
                S.box('lime', wide + .04, .24, 1.34, (cx, h, z), color=MARBLE2, skip='')
                front = z + .55
                lo, hi, l, r = .62, h - .22, .16, wide - .16
                for w_, h_, a, b in () if S.far else ((wide - .2, .1, 0, lo - .08), (wide - .2, .1, 0, hi - .02), (.1, hi - lo + .1, -wide / 2 + .13, lo - .04), (.1, hi - lo + .1, wide / 2 - .13, lo - .04)):
                    S.box('dark', w_, h_, .1, (cx + a, b, front + .04), skip='k')
                room = hi - lo

                def poly(pts, color, up):  # pts：四个点，横着从里往外量（米），竖着从画底量，都按画幅算
                    q = [(s * (x0 + a), lo + b, front + .012 + up * .02) for a, b in pts]
                    S.put('tint', Part().quad(*(q if s > 0 else q[::-1])), color=color)

                far0, far1 = (x0 - inner) / (n * wide), (x1 - inner) / (n * wide)
                at = lambda a: mix(far0, far1, a / wide)
                eave = lambda a: room * mix(.52, .86, at(a))      # 檐口：越靠外（近处）越高
                foot = lambda a: room * mix(.20, .06, at(a))
                for t0, t1, c in ((0, .42, 0xd0c6a8), (.42, .74, 0xb2bbb2), (.74, 1, 0x98adb3)):
                    poly([(l, room * t0), (r, room * t0), (r, room * t1), (l, room * t1)], c, 0)
                poly([(l, 0), (r, 0), (r, foot(r)), (l, foot(l))], 0x8f8168, 1)
                tone = walls[int(rng.integers(6))]
                Y = lambda a, v: mix(foot(a), eave(a), v)
                band = lambda a0, a1, v0, v1, c, up: poly([(a0, Y(a0, v0)), (a1, Y(a1, v0)), (a1, Y(a1, v1)), (a0, Y(a0, v1))], c, up)
                band(l, r, 0, 1, tone, 2)
                poly([(l, eave(l)), (r, eave(r)), (r, eave(r) * 1.10), (l, eave(l) * 1.13)], roofs[int(rng.integers(3))], 2)
                band(l, r, .96, 1.02, 0xc9bb98, 4)
                band(l, r, .37, .41, 0xc2b38f, 4)
                bays = 3
                for i in range(bays):
                    a, b = mix(l, r, (i + .24) / bays), mix(l, r, (i + .76) / bays)
                    band(a, b, .02, .24, 0x3f352b, 5)
                    m = (b - a) * .22
                    poly([(a, Y(a, .24)), (b, Y(b, .24)), (b - m, Y(b, .32)), (a + m, Y(a, .32))], 0x3f352b, 5)
                    for v0, v1 in ((.47, .66), (.74, .89)):
                        if not S.far:
                            band(a - .04, b + .04, v0 - .02, v1 + .025, 0xc4b591, 5)
                        band(a + .05, b - .05, v0, v1, 0x47494a, 6)
                        if not S.far:
                            band((a + b) / 2 - .015, (a + b) / 2 + .015, v0, v1, 0x9c8f73, 7)
                            band(a - .10, b + .10, v1 + .025, v1 + .05, 0x7a6a50, 6)
                    if not S.far:  # 壁柱和它的影子
                        c = mix(l, r, i / bays)
                        band(c + .02, c + .16, 0, .96, 0xc0b08b, 4)
                        band(c + .16, c + .23, 0, .96, 0x7f6d50, 4)
    # 尽头一面墙：远山、钟楼
    z = -35.0
    S.box('lime', 9.5, 5.4, 1.1, (0, 0, z), color=PALE, skip='b')
    S.block(0, z, 9.5, 1.1, 5.4)
    S.box('lime', 9.6, .22, 1.3, (0, 5.4, z), color=MARBLE2, skip='')
    f = z + .56

    def flat(pts, color, up):
        S.put('tint', Part().quad(*[(a, b, f + .01 + up * .02) for a, b in pts]), color=color)
    for y0, y1, c in ((.5, 2.0, 0xd0c6a8), (2.0, 3.4, 0xb2bbb2), (3.4, 5.1, 0x98adb3)):
        flat([(-4.5, y0), (4.5, y0), (4.5, y1), (-4.5, y1)], c, 0)
    flat([(-4.5, .5), (4.5, .5), (4.5, 1.5), (-4.5, 1.7)], 0x7f8468, 1)
    flat([(-4.5, 1.7), (0, 1.5), (-1.4, 2.3), (-3.2, 2.5)], 0x7d8a86, 1)
    flat([(.2, 1.5), (4.5, 1.5), (3.4, 2.4), (1.8, 2.2)], 0x7d8a86, 1)
    flat([(-1.3, .5), (1.3, .5), (.35, 1.55), (-.35, 1.55)], 0x9c8f73, 2)
    flat([(-.45, 1.5), (.45, 1.5), (.45, 3.2), (-.45, 3.2)], 0xa8946e, 3)
    flat([(-.55, 3.2), (.55, 3.2), (.06, 4.2), (-.06, 4.2)], 0x5f5a54, 3)
    flat([(-.17, 1.5), (.17, 1.5), (.17, 2.1), (-.17, 2.1)], 0x3f352b, 4)
    flat([(-.14, 2.5), (.14, 2.5), (.14, 2.95), (-.14, 2.95)], 0x47494a, 4)


def cedars(S, tiers=3, h=3.6, r=1.0, pot=False):
    cedar(S, tiers, h, r, pot, tiers)


def gardenwall(S):
    """园墙一段，六米长、五米高：条石墙脚、青砖下肩、粉白墙身、砖檐、灰筒瓦墙帽。
    铜版画上看得到高围墙；用什么料、多高、墙顶什么样没有查到，照清代官式院墙的常见做法，是示意。"""
    S.box('lime', 6, .34, .84, color=MARBLE2, skip='blr')
    S.box('brick', 6, .92, .74, (0, .34, 0), skip='blr')
    S.box('brick', 6, .09, .80, (0, 1.26, 0), skip='lr')
    S.box('white', 6, 2.80, .62, (0, 1.35, 0), color=0xf4efe4, skip='btlr')
    for y, h, d in ((4.10, .09, .72), (4.19, .08, .84), (4.27, .10, .96)):  # 三层砖檐，一层比一层出
        S.box('brick', 6, h, d, (0, y, 0), skip='lr')
    y = 4.37
    S.put('pot', Part().sweep([(.62, 0), (.60, .06), (.10, .40), (-.10, .40), (-.60, .06), (-.62, 0)], -3, 3, ends=False), (0, y, 0), color=0x5f6461)
    if S.far:
        S.box('pot', 6, .18, .22, (0, y + .38, 0), color=0x4e5351, skip='blr')
        return
    for i in range(20):
        for k in (1, -1):
            x = -2.85 + i * .30
            S.put('pot', Part().beam((x, .075, .60 * k), (x, .42, .10 * k), .13, .075, 'b'), (0, y, 0), color=(0x6b706c, 0x616663, 0x747873)[(i * 7 + (k > 0)) % 3])
    S.put('pot', Part().sweep([(.13, .38), (.13, .52), (.08, .60), (-.08, .60), (-.13, .52), (-.13, .38)], -3, 3, ends=False), (0, y, 0), color=0x4e5351)


def wallpost(S):
    """园墙转角的砖垛：比墙略厚、略高，盖住两段墙的接头。示意。"""
    S.box('lime', 1.16, .36, 1.16, color=MARBLE2, skip='b')
    S.box('brick', 1.02, 4.0, 1.02, (0, .36, 0), skip='bt')
    for y, h, d in ((4.36, .10, 1.16), (4.46, .10, 1.34)):
        S.box('brick', d, h, d, (0, y, 0), skip='')
    S.box('pot', 1.44, .09, 1.44, (0, 4.56, 0), color=0x5f6461, skip='')
    S.box('pot', 1.40, .62, 1.40, (0, 4.65, 0), color=0x666b68, skip='b', top=(.12, .12))
    S.put('pot', Part().lathe([(.13, 0), (.16, .10), (.10, .22), (0, .34)], 5 if S.far else 10), (0, 5.24, 0), color=0x4e5351)


def bedrim(S):
    """花坛边一段，两米长：立砌的石条，外面一道矮柏篱。正面朝 +z。"""
    S.box('lime', 2, .30, .22, (0, 0, .10), color=MARBLE2, skip='blr')
    S.box('lime', 2, .07, .30, (0, .30, .10), color=MARBLE, skip='lr')
    if not S.far:
        rng = np.random.default_rng(2)
        n = 9
        for i in range(n):
            r = .21 + rng.random() * .035
            S.put('tint', Part().lathe([(r * .8, 0), (r, .16), (r * .96, .34), (r * .6, .48), (0, .52)], 7), (-1 + (i + .5) * 2 / n, .06, -.22 + (rng.random() - .5) * .03), rng.random() * 6, color=[0x38532f, 0x40603a, 0x304a2c][i % 3])
    else:
        S.box('tint', 2, .54, .40, (0, .05, -.22), color=0x38532f, skip='b')


def peony(S, c1, c2, seed):
    """一丛牡丹：一团叶子，上面几朵重瓣花。"""
    rng = np.random.default_rng(seed)
    n = 9 if S.far else 26
    for i in range(n):
        a, r, y = i * 2.4, .10 + .30 * math.sqrt((i + .5) / n), .20 + .34 * (1 - (i + .5) / n) + rng.random() * .08
        w, l = .10, .24
        c, s = math.cos(a), math.sin(a)
        q = lambda u, v, h: (c * (r + u) - s * v, y + h, s * (r + u) + c * v)
        p = Part()
        p.v = [q(-.10, 0, -.05), q(.02, w, .04), q(l * .75, 0, -.03), q(.02, -w, .04)]
        p.f = [(0, 1, 2), (0, 2, 3), (2, 1, 0), (3, 2, 0)]
        p.t = [(0., 0.)] * 12
        S.put('timber', p, (0, 0, 0), color=[0x3f6a35, 0x4d7a3c, 0x345a30][i % 3])
    for i in range(3 if S.far else 6):
        a, r = i * 2.1 + seed, .06 + .26 * ((i * .37 + .2) % 1)
        R = .085 + .03 * rng.random()
        at = (math.cos(a) * r, .56 + .06 * rng.random(), math.sin(a) * r)
        S.put('timber', Part().lathe([(.02, 0), (R * .8, .02), (R, .07), (R * .72, .10), (R * .5, .075)], 5 if S.far else 7, wob=lambda t, j: 1 + .12 * math.sin(t * 5 + j * 2)), at, color=c1)
        if not S.far:
            S.put('timber', Part().lathe([(R * .55, .05), (R * .5, .12), (0, .135)], 6), at, color=c2)


def mazewall(S):
    """万花阵的矮墙一段，两米长、一米二高：青砖墙，墙面嵌着万字花纹，石头压顶。"""
    S.box('brick', 2, .22, .62, skip='blr')
    S.box('brick', 2, .82, .50, (0, .22, 0), skip='btlr')
    S.box('lime', 2, .16, .66, (0, 1.04, 0), color=MARBLE2, skip='lr')
    if not S.far:
        for k in (1, -1):
            for x in (-.5, .5):
                with S.at(x, .62, k * .25, 0 if k > 0 else math.pi):
                    for w, h, a, b in ((.52, .06, 0, -.03), (.06, .52, 0, -.26), (.26, .06, -.13, .20), (.26, .06, .13, -.26), (.06, .26, -.23, -.26), (.06, .26, .23, 0)):
                        S.box('lime', w, h, .05, (a, b, .012), color=MARBLE2, skip='')


def lantern(S):
    """石座宫灯（示意）：汉白玉小柱托着一盏六角灯。"""
    S.put('lime', Part().lathe([(.27, 0), (.27, .16), (.15, .24), (.12, .60), (.15, 1.30), (.24, 1.40), (.24, 1.50), (0, 1.50)], 6 if S.far else 12), color=MARBLE)
    S.put('timber', Part().lathe([(.20, 0), (.24, .05), (.24, .09), (.19, .10)], 6), (0, 1.50, 0), color=0x5a2018)
    S.put('timber', Part().lathe([(.18, .10), (.21, .52)], 6), (0, 1.50, 0), color=0xf0d9a4)
    S.put('pot', Part().lathe([(.32, .50), (.29, .56), (.12, .72), (.05, .76), (.06, .84), (0, .90)], 6), (0, 1.50, 0), color=G_YELLOW)
    if not S.far:
        for i in range(6):
            a = i * math.pi / 3
            S.put('timber', Part().beam((math.cos(a) * .185, .08, math.sin(a) * .185), (math.cos(a) * .215, .53, math.sin(a) * .215), .028, .028), (0, 1.50, 0), color=0x5a2018)


def more(M):
    M.add('蓄水楼', cistern, [((30, 9, 26), (4, 3.6, 0)), ((34, 7, 4), (18, 3.6, 0))])
    M.add('远瀛观', yuanying, [((13, 9.5, 36), (0, 7, 0)), ((4, 5.4, 15), (0, 6.6, 3), 34)])
    M.add('远瀛观翼', yuanying_wings, ((16, 9, 30), (6, 6, 0)))
    M.add('远瀛观台', yuanying_base, ((14, 6, 30), (0, 2, 6)))
    M.add('观水法', viewing, [((5, 4, 17), (0, 2.2, 0)), ((1.6, 2.4, 7.6), (0, 2.3, 0), 40)])
    M.add('方外观', fangwai, ((14, 7, 24), (0, 5.6, 0)))
    M.add('谐奇趣', xieqiqu, ((18, 9, 40), (0, 6, 0)))
    M.add('蓄水小楼', pumphouse, ((13, 7, 24), (0, 5, 0)))
    M.add('线法山亭', hillpavilion, ((7, 13, 14), (0, 11.6, 0)))
    M.add('线法山门', hillgate, ((6, 4, 16), (0, 3, 0)))
    M.add('竹亭', bamboo, ((9, 5, 20), (0, 3, 0)))
    M.add('养雀笼', birdgate, ((7, 4, 20), (0, 3, 0)))
    M.add('万花阵亭', mazepavilion, ((8, 5, 16), (0, 3.4, 0)))
    M.add('线法画', painted, ((0, 3, 24), (0, 4, 0)))
    M.add('圆柏三层', cedars, ((0, 2.6, 7), (0, 1.8, 0)), tiers=3, h=3.2, r=.95)
    M.add('圆柏五层', cedars, ((0, 3.4, 9), (0, 2.4, 0)), tiers=5, h=4.8, r=1.15)
    M.add('圆柏九层', cedars, ((0, 4.4, 13), (0, 3.4, 0)), tiers=9, h=7.0, r=1.35)
    M.add('盆柏', cedars, ((0, 1.6, 4.4), (0, .9, 0)), tiers=2, h=1.75, r=.46, pot=True)
    M.add('园墙', gardenwall, ((3, 3, 11), (0, 2.4, 0)))
    M.add('墙垛', wallpost, ((3, 4, 11), (0, 2.8, 0)))
    M.add('花坛边', bedrim, ((1, 1.4, 3), (0, .3, 0)))
    for k, (name, a, b) in enumerate((('牡丹红', 0xb0203a, 0xd8506a), ('牡丹粉', 0xe08aa4, 0xf3c2cf), ('牡丹白', 0xf3ead8, 0xf0d98a))):
        M.add(name, peony, ((.5, 1.1, 1.8), (0, .4, 0)), c1=a, c2=b, seed=k + 1)
    M.add('迷墙', mazewall, ((1.4, 1.8, 3.6), (0, .6, 0)))
    M.add('宫灯', lantern, ((.8, 1.8, 4), (0, 1.2, 0)))
