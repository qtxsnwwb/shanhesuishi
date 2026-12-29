"""汴京、临安都用得着的几样：朱红杈子、敞亭、太湖石。"""
from marks_late_lib import *  # noqa: F401,F403

GLAZE, GLAZE2 = 0x35684f, 0x2a5642
SKIN = dict(tile='pot', color=GLAZE, trim='pot', tcolor=GLAZE2)


def fence(S, x, z, long, turn=0.):
    """朱红杈子：拦人马的木栅。"""
    with S.at(x, 0, z, turn):
        p = Part()
        n = max(2, round(long / .32))
        if S.far:
            p.box(long, .9, .06, (0, .1, 0), skip='blr')
        else:
            for i in range(n):
                X = (i + .5 - n / 2) * long / n
                p.beam((X - .12, .02, .22), (X + .1, 1.25, -.05), .055, .055, skip='tb')
                p.beam((X + .12, .02, -.22), (X - .1, 1.25, .05), .055, .055, skip='tb')
            p.box(long, .09, .09, (0, .66, 0))
        S.put('timber', p, color=0xa8321f)
        S.block(0, 0, long, .4, 1.1)


def hall_open(S, w, d, h, kind, y=0., nx=1, nz=1, **kw):
    """敞亭：只有柱子和顶。"""
    with S.at(0, y, 0):
        pillars(S, w, d, h, nx, nz, .8)
        for q, (long, off) in enumerate(((w, d / 2), (d, w / 2)) * 2):
            S.box('wood', long + .3, .3, .2, Y(q * math.pi / 2) @ A(0, h - .3, off), q * math.pi / 2)
        for x in (-1, 1):
            for z in (-1, 1):
                S.block(x * w / 2, z * d / 2, .4, .4, h)
        hh = dougong(S, w, d, h, nx, nz, 1, .7)
        with S.at(0, h + hh, 0):
            roof(S, w + 2.6, d + 2.6, (d + 2.6) * .42, kind, over=1.3, **{**SKIN, **kw})


def taihu(seed, h, wide, faces):
    """太湖石：瘦、皱、漏、透。"""
    rng = np.random.default_rng(seed)
    st = h / 95
    c = Clay((-wide, -wide * .75, -.1), (wide, wide * .75, h * 1.03), st)
    x = y = 0.
    pts, rad = [], []
    for i in range(6):
        t = i / 5
        pts.append((x, y, h * t * .87))
        rad.append(wide * (.62 - .22 * t + .16 * math.sin(i * 2.1 + seed)) * (.42 if i == 5 else 1))
        x += (rng.random() - .5) * wide * .38
        y += (rng.random() - .5) * wide * .22
    c.join(c.path(pts, rad, (1, .72, 1), fine=4))
    for i in range(5):  # 旁出的峰头
        a, z = rng.random() * 6.28, h * (.35 + .55 * rng.random())
        c.join(c.path([(0, 0, z - h * .15), (math.cos(a) * wide * .5, math.sin(a) * wide * .35, z), (math.cos(a) * wide * .66, math.sin(a) * wide * .42, min(h * .97, z + h * .16))], [wide * .3, wide * .24, wide * .09], fine=3), wide * .12)
    p = np.stack(np.broadcast_arrays(c.x, c.y, c.z), -1).reshape(-1, 3)
    n = noise(p, 2.6 / wide, seed).reshape(c.d.shape) * wide * .16 + noise(p, 6.5 / wide, seed + 4).reshape(c.d.shape) * wide * .06
    c.d = (c.d + n).astype('f4')
    for i in range(int(9 + h)):  # 窟窿
        z = h * (.12 + .8 * rng.random())
        a = rng.random() * 1.2 - .6
        r = wide * (.07 + .1 * rng.random())
        o = (rng.random() - .5) * wide * .8
        c.cut(c.path([(o - math.sin(a) * wide * .2, -wide, z - r), (o, 0, z), (o + math.sin(a) * wide * .2, wide, z + r)], [r * 1.15, r * .8, r * 1.15], (1, 1, 1.35)), wide * .05)
    c.keep(-c.z)
    return carved(c, f'rock{seed}', faces, 1, 1, 65)


def rock(S, seed, h, wide, faces, at, turn=0., color=0x9aa3a0):
    if S.far:
        S.put('tint', once(('rockfar', seed, h, wide), lambda: part_of(taihu(seed, h, wide, 120))), at, turn, color=color)
    else:
        S.put('tint', once(('rock', seed, h, wide, faces), lambda: part_of(taihu(seed, h, wide, faces))), at, turn, color=color)
    S.block(at[0], at[2], wide * 1.05, wide * .8, h * .8, 0, turn)


def goulan(S):
    """勾栏：瓦子里的戏场。木板围一圈，上头搭席棚，里面一座戏台、两边高起来的看席，正面（+z）是门。
    《东京梦华录》卷二说大的能坐几千人，卷五说「不以风雨寒暑，诸棚看人，日日如是」。大小和样子是示意，比书上说的小得多。"""
    W, D, EAVE, TOP = 14.4, 16., 3.7, 6.1
    hw, hd = W / 2, D / 2
    rng = np.random.default_rng(7)
    POLE, PLANK, RED = 0x6d5136, [0x8a6b48, 0x7c5f40, 0x967650, 0x856645], 0x9c3423
    # 围板：两边和后面整道，正面留 3.4 米的门
    for x, z, long, turn in ((0, -hd, W, math.pi), (hw, 0, D, math.pi / 2), (-hw, 0, D, -math.pi / 2), (-hw / 2 - .85, hd, hw - 1.7, 0), (hw / 2 + .85, hd, hw - 1.7, 0)):
        S.block(x, z, long, .24, 2.6, 0, turn)
        with S.at(x, 0, z, turn):
            if S.far:
                S.box('timber', long, 2.4, .12, color=PLANK[0])
                continue
            bags = [Part() for _ in PLANK]
            n = round(long / .42)
            for i in range(n):
                bags[rng.integers(4)].box(long / n - .025, 2.25 + rng.uniform(-.05, .05), .05, ((i + .5 - n / 2) * long / n, .06, rng.uniform(-.012, .012)), skip='b')
            for b, c in zip(bags, PLANK):
                S.put('timber', b, color=c)
            for y in (.55, 1.75):
                S.box('timber', long, .1, .08, (0, y, -.07), color=POLE, skip='lr')
    # 柱子和棚顶：一垄一垄席子压着，上头用竹竿绑住
    frame = Part()
    nz = 4
    for i in range(nz + 1):
        z = -hd + D * i / nz
        for s in (1, -1):
            frame.box(.2, EAVE, .2, (s * hw, 0, z), skip='tb')
            frame.beam((s * hw, EAVE - .1, z), (0, TOP - .1, z), .14, .16)
        if i in (0, nz):
            frame.box(.2, TOP - .1, .2, (0, 0 if i == 0 else EAVE, z), skip='b')
        frame.box(W, .16, .14, (0, EAVE - .2, z), skip='')
    for s in (1, -1):
        frame.box(.16, .18, D, (s * hw, EAVE - .16, 0))
    frame.box(.18, .2, D, (0, TOP - .24, 0))
    S.put('timber', frame, color=POLE)
    MATS = [0xb49a66, 0xa88d5a, 0xc0a672, 0x9c8250]
    bags = [Part() for _ in MATS]
    slope = lambda s, u, z, up=0.: (s * (hw + .75) * (1 - u), EAVE - .28 + (TOP - EAVE + .32) * u + up, z)
    cols, rows = (1, 1) if S.far else (9, 4)
    for s in (1, -1):
        for i in range(cols):
            for j in range(rows):
                a, b = -hd - .7 + (D + 1.4) * i / cols - .05, -hd - .7 + (D + 1.4) * (i + 1) / cols + .05
                u0, u1 = max(0, j / rows - .02), (j + 1) / rows
                k = rng.uniform(0, .05)
                q = [slope(s, u0, b, .05 + k), slope(s, u0, a, .05 + k), slope(s, u1, a, k), slope(s, u1, b, k)]
                W_, H_ = (D + 1.4) / cols, (hw + .75) / rows
                t = [(W_, 0), (0, 0), (0, H_), (W_, H_)]
                bags[rng.integers(4)].face(q[::-1] if s > 0 else q, t[::-1] if s > 0 else t)
    for b, c in zip(bags, MATS):
        if b.f:
            S.put('tint' if S.far else 'mat', b, color=c)
    if not S.far:
        p = Part()
        for s in (1, -1):
            for u in (.04, .36, .68, .97):
                a, b = slope(s, u, -hd - .8, .13), slope(s, u, hd + .8, .13)
                p.beam(a, b, .07, .07)
            for i in range(6):
                z = -hd - .5 + (D + 1.) * i / 5
                p.beam(slope(s, 0, z, .17), slope(s, 1, z, .17), .06, .06)
        S.put('timber', p, color=0xa9944f)
        for f in (1, -1):  # 山花也用席子挡上
            tri = [(-hw, EAVE, f * hd), (hw, EAVE, f * hd), (0, TOP - .1, f * hd)]
            t = [(0, 0), (W, 0), (hw, TOP - EAVE)]
            S.put('mat', Part().face(tri if f > 0 else tri[::-1], t if f > 0 else t[::-1]), color=MATS[1])
    # 戏台：高一米，后头挂幕，幕后是戏房
    sw, sz0, sz1, sh = 8.4, -hd + 2.1, -hd + 6.6, 1.
    mid = (sz0 + sz1) / 2
    S.box('timber', sw, sh, sz1 - sz0, (0, 0, mid), color=0x7a4a2c)
    S.block(0, mid, sw, sz1 - sz0, sh)
    stairs(S, 3.1, sz1 - .04, 1.5, sh, 1.64, paint='timber', color=0x8a6b48, cheeks=False)
    if not S.far:
        for i in range(12):
            S.box('timber', sw - .04, .03, (sz1 - sz0) / 12 - .03, (0, sh, sz0 + (i + .5) * (sz1 - sz0) / 12), color=PLANK[i % 4])
        rail(S, (-sw / 2 + .1, sz1 - .1), (2.2, sz1 - .1), sh, 'timber', 1.3, 'wood', RED, high=.62)
        for s in (1, -1):
            rail(S, (s * (sw / 2 - .1), sz0 + .3), (s * (sw / 2 - .1), sz1 - .1), sh, 'timber', 1.4, 'wood', RED, high=.62)
    for s in (1, -1):
        S.box('timber', .22, 3.5, .22, (s * (sw / 2 - .15), sh, sz1 - .2), color=RED, skip='tb')
        S.box('timber', .22, 3.5, .22, (s * (sw / 2 - .15), sh, sz0 + .1), color=RED, skip='tb')
        S.block(s * (sw / 2 - .15), sz1 - .2, .3, .3, 4.5)

    def drape(long, high, at, color, folds, paint='tint'):
        """一幅垂下来的布，带褶子。"""
        q = Part()
        n = 2 if S.far else folds * 2
        X = lambda i: (-long / 2 + long * i / n, (.07 if i % 2 else -.07) if not S.far else 0)
        for i in range(n):
            (x0, z0), (x1, z1) = X(i), X(i + 1)
            q.quad((x0, 0, z0), (x1, 0, z1), (x1, high, z1 * .4), (x0, high, z0 * .4))
        S.put(paint, q, at, color=color)
    drape(sw - 3.6, 2.75, (0, sh + .02, sz0 + .16), 0x34566b, 14)  # 后幕
    for s in (1, -1):
        drape(1.5, 2.3, (s * (sw / 2 - 1.05), sh + .02, sz0 + .14), 0xa8772c, 5)  # 上场门、下场门的门帘
    S.block(0, sz0 + .12, sw, .2, sh + 2.8, sh)
    S.box('timber', sw, .16, .16, (0, sh + 2.76, sz0 + .12), color=RED)
    drape(sw - .3, .62, (0, sh + 2.86, sz1 - .22), 0xa33a26, 16)  # 台口的帐额
    S.box('timber', sw, .16, .18, (0, sh + 3.44, sz1 - .22), color=RED)
    if not S.far:
        drape(sw - .3, .16, (0, sh + 2.72, sz1 - .21), 0xc79a3c, 16)
        # 乐床和一面大鼓
        S.box('timber', 2.2, .1, .55, (-2.5, sh + .42, sz0 + .75), color=0x6a3d25, skip='')
        for x in (-3.4, -1.6):
            S.box('timber', .1, .42, .5, (x, sh, sz0 + .75), color=0x6a3d25)
        S.put('timber', Part().lathe([(.34, 0), (.43, .28), (.34, .56)], 14), (2.3, sh + .5, sz0 + .9), color=RED)
        S.put('tint', Part().lathe([(.34, 0), (0, .01)], 14), (2.3, sh + 1.06, sz0 + .9), color=0xd8c7a0)
        for a in range(3):
            t = a * 2 * math.pi / 3
            S.put('timber', Part().beam((math.sin(t) * .42, 0, math.cos(t) * .42), (math.sin(t) * .2, .52, math.cos(t) * .2), .05, .05), (2.3, sh, sz0 + .9), color=POLE)
    # 看席：当中几排长凳，留出走道；两边是一级级高起来的木坡
    front = sz1 + 2.6
    n = 5
    for i in range(n):
        z = front + i * 1.28
        for s in (1, -1):
            S.box('timber', 2.7, .07, .3, (s * 2.75, .4, z), color=PLANK[(i + s) % 4], skip='')
            S.block(s * 2.75, z, 2.7, .3, .47)
            if not S.far:
                for x in (-1.1, 1.1):
                    S.box('timber', .07, .4, .24, (s * 2.75 + x, 0, z), color=POLE)
    long = hd - 1.2 - (sz1 + .6)
    for s in (1, -1):
        for x, h in ((5.55, .4), (6.55, .8)):
            S.box('timber', 1., h, long, (s * x, 0, sz1 + .6 + long / 2), color=PLANK[1 if h < .5 else 2])
            S.block(s * x, sz1 + .6 + long / 2, 1., long, h)
            if not S.far:
                for i in range(8):
                    S.box('timber', .98, .02, long / 8 - .04, (s * x, h, sz1 + .6 + (i + .5) * long / 8), color=PLANK[i % 4])
    # 门口：彩门、招子、旗牌
    for s in (1, -1):
        S.box('timber', .26, 4.3, .26, (s * 1.85, 0, hd + .35), color=RED, skip='b')
        S.block(s * 1.85, hd + .35, .3, .3, 4.3)
    S.box('timber', 4.5, .22, .2, (0, 3.9, hd + .35), color=RED, skip='')
    S.box('timber', 4.1, .16, .16, (0, 2.95, hd + .35), color=RED, skip='')
    drape(3.4, .74, (0, 3.13, hd + .36), 0x2f6a58, 9)
    for s in (1, -1):
        for i, (x, c) in enumerate(((2.75, 0xb79c66), (3.85, 0xa8895a), (4.95, 0xbfa673))):  # 围板上贴的、挂的招子
            S.box('tint', .72, 1.35, .05, (s * x, .72, hd + .12), color=c, skip='bk')
            if not S.far:
                S.box('timber', .8, .07, .08, (s * x, 2.05, hd + .13), color=POLE)
                for k in range(3):  # 三列墨迹，看着像字，不真写
                    n = (i + k) % 3 + 4
                    for j in range(n):
                        S.box('tint', .1 - .02 * ((j + k) % 2), .1, .02, (s * x - .2 + k * .2, 1.86 - j * .17, hd + .15), color=0x1c1712, skip='bk')
                S.box('tint', .11, .11, .02, (s * x + .24, .84, hd + .15), color=0x9c2f22, skip='bk')
        for x, z, c in ((2.9, hd + 1., 0xb5432e), (5.9, hd + 1., 0xc79a3c)):  # 旗
            S.box('timber', .1, 6.2, .1, (s * x, 0, z), color=POLE, skip='b')
            S.block(s * x, z, .2, .2, 6)
            S.box('timber', .75, .05, .05, (s * (x + .34), 5.95, z), color=POLE, skip='')
            with S.at(s * (x + .37), 0, z):
                drape(.6, 2.7, (0, 3.2, 0), c, 2, 'tint')
        S.put('tint', Part().lathe([(.1, 0), (.24, .14), (.24, .42), (.1, .56)] if S.far else [(.09, 0), (.17, .05), (.23, .14), (.25, .28), (.23, .42), (.17, .51), (.09, .56)], 4 if S.far else 16), (s * 1.2, 2.36, hd + .35), color=0xe05a35)
        S.lamp(s * 1.2, 2.6, hd + .35)
        S.lamp(s * 2.6, 3.4, sz1 - .4)
