"""屋顶：瓦垄、瓦当滴水、正脊垂脊、鸱尾吻兽、走兽，和民房、草屋顶。
瓦贴图一垄 .3 米，瓦垄中心在 .15、.45……（贴图坐标 u=x/2.4），零件照这个对齐。"""
from buildings_lib import *  # noqa: F401,F403

LANE = .3


def lane(far=False, n=5):
    """一垄筒瓦：x 是米，y 是高出屋面几米，z 是 0（檐口）到 1（脊），贴着屋面弯。"""
    b = Part()
    u = lambda x: (x + LANE / 2) / TILE
    ring = [(-.072, -.01), (0, .062), (.072, -.01)] if far else [(-.072, -.01), (-.040, .055), (.040, .055), (.072, -.01)]
    n = 2 if far else n
    for i in range(n):
        a, c = i / n, (i + 1) / n
        for (x0, y0), (x1, y1) in zip(ring, ring[1:]):
            b.quad((x0, y0, a), (x1, y1, a), (x1, y1, c), (x0, y0, c), [(u(x0), a), (u(x1), a), (u(x1), c), (u(x0), c)])
    b.v = [(-x, y, z) for x, y, z in b.v]  # z 朝里走，左右要换过来面才朝外
    return b


def drip(era, far=False, near=False):
    """檐口一垄：瓦当（圆头）加滴水。原点在檐口线屋面上，瓦当朝 +z。间距 .3 米。"""
    b = Part()
    u = lambda x: (x + LANE / 2) / TILE
    if far:
        return b.box(.14, .13, .05, (0, -.07, .01), skip='kb')
    r, cy, z = .078, -.005, .035
    n = 8
    ring = [(math.sin(2 * math.pi * (k + .5) / n) * r, cy + math.cos(2 * math.pi * (k + .5) / n) * r) for k in range(n)]
    if not near:
        b.face([(*p, z) for p in ring[::-1]], [(.0625 + .1 * p[0], .05 + .1 * p[1]) for p in ring[::-1]])
    for k in range(n):
        p, q = ring[k], ring[(k + 1) % n]
        inn = lambda w: (w[0] * .72, cy + (w[1] - cy) * .72)
        i, j = inn(p), inn(q)
        if near:
            b.quad((*q, z), (*p, z), (*i, z - .014), (*j, z - .014), [(.0625 + .02 * c[0], .02) for c in (q, p, i, j)])
            b.face([(*j, z - .014), (*i, z - .014), (0, cy, z + .012)], [(.0625, .02), (.0625, .021), (.063, .02)])
        if max(p[1], q[1]) > cy + .01:
            b.quad((*p, z), (*q, z), (q[0] * .95, q[1], z - .16), (p[0] * .95, p[1], z - .16), [(u(p[0]), .02), (u(q[0]), .02), (u(q[0]), .08), (u(p[0]), .08)])
    if era in ('song', 'ming'):  # 如意头滴水
        poly = [(-.082, .0), (-.075, -.045), (-.030, -.075), (0, -.115), (.030, -.075), (.075, -.045), (.082, .0)]
    elif era in ('jin', 'tang'):  # 重唇板瓦
        poly = [(-.082, .0), (-.082, -.045), (-.04, -.060), (.04, -.060), (.082, -.045), (.082, .0)]
    else:
        poly = [(-.082, .0), (-.082, -.030), (.082, -.030), (.082, .0)]
    return b.face([(x + LANE / 2, y - .012, z - .03 + y * -.15) for x, y in poly], [((x + .3) / TILE, .02 + y / TILE) for x, y in poly])


def house_drip():
    """民房的檐口：板瓦薄薄一道弧边，压在上面的一垄只露个半圆的瓦口。没有瓦当，那是宫殿、庙宇用的。原点同 drip。"""
    b = Part()
    u = lambda x: (x + LANE / 2) / TILE
    ring = [(-.072, -.01), (-.040, .055), (.040, .055), (.072, -.01)]
    b.face([(x, y, .012) for x, y in reversed(ring)], [(u(x), .03 + y / TILE) for x, y in reversed(ring)])
    n = 4  # 仰瓦：两垄之间往下凹，厚两厘米
    arc = [(.066 + .168 * i / n, -.004 - .03 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for (x0, y0), (x1, y1) in zip(arc, arc[1:]):
        b.quad((x0, y0 - .02, .03), (x1, y1 - .02, .03), (x1, y1, .034), (x0, y0, .034), [(u(x0), .02), (u(x1), .02), (u(x1), .03), (u(x0), .03)])
        b.quad((x0, y0, .034), (x1, y1, .034), (x1, y1, -.12), (x0, y0, -.12), [(u(x0), .03), (u(x1), .03), (u(x1), .10), (u(x0), .10)])
    return b


def ridge(era, far=False):
    """正脊：顺 x 1 米（可拉长），底 y=0 放在脊高 h-.1，高 .5、宽 .42 以内；矮屋顶上下左右一起缩。"""
    b = Part()
    if far:
        return b.sweep([(.17, 0), (.15, .42), (0, .52), (-.15, .42), (-.17, 0)], ends=False)
    if era == 'han':
        half = [(.20, 0), (.20, .16), (.16, .18), (.16, .34), (.13, .36), (.10, .44), (0, .49)]
    elif era in ('jin', 'tang'):  # 瓦条一层层垒
        half = [(.21, 0)]
        for i in range(3):
            y = .02 + i * .115
            half += [(.18, y), (.18, y + .07), (.205, y + .078), (.205, y + .108)]
        half += [(.13, .375), (.115, .45), (.06, .50), (0, .515)]
    elif era == 'song':
        half = [(.21, 0), (.21, .05), (.17, .065), (.17, .125), (.20, .135), (.20, .165), (.155, .18), (.155, .33), (.195, .345), (.195, .38), (.12, .40), (.10, .47), (0, .52)]
    else:
        half = [(.21, 0), (.21, .06), (.15, .085), (.20, .125), (.20, .15), (.13, .165), (.13, .33), (.20, .345), (.20, .375), (.14, .41), (.11, .47), (.05, .515), (0, .525)]
    return b.sweep(half + [(-z, y) for z, y in reversed(half[:-1])], ends=False)


def hipline(era, far=False):
    """垂脊、戗脊：顺 z 1 米（z=-.5 到 .5，可拉长），底 y=0 贴瓦面。"""
    b = Part()
    if far:
        return b.sweep([(.14, 0), (.10, .26), (-.10, .26), (-.14, 0)], ends=False, along='z')
    half = [(.15, -.03), (.15, .06), (.12, .075), (.12, .16), (.14, .17), (.14, .20), (.085, .215), (.07, .27), (0, .31)]
    if era == 'han':
        half = [(.15, -.03), (.15, .12), (.09, .15), (.07, .22), (0, .26)]
    return b.sweep(half + [(-z, y) for z, y in reversed(half[:-1])], along='z')


def hipend(era):
    """垂脊、戗脊的下端收头：一块脊头瓦加两只瓦当，朝 +z，原点在檐角瓦面上。"""
    b = Part()
    b.box(.30, .34, .08, (0, -.03, .02), top=.72)
    for x, y, r in ((-.075, .06, .072), (.075, .06, .072), (0, .20, .072)):
        b.add(Part().lathe([(r, 0), (r, .05), (r * .7, .05), (r * .7, .035), (0, .05)], 10), spin('x', math.pi / 2), (x, y, .055))
    return b


def scales(c, amount, size, where):
    x, z = c.x / size, c.z / size
    q = (x + (np.floor(z) % 2) * .5) % 1 - .5
    return -amount * np.clip(1 - np.hypot(q * 1.6, (z % 1) - .2), 0, 1) * where


def ending(era, far=False):
    """正脊右头（+x 那头）的鸱尾、吻兽；左头用它左右镜像。原点在脊头，y=0 是脊顶高度 h；厚沿 z。"""
    faces = 90 if far else {'han': 160, 'jin': 900, 'tang': 1000, 'song': 1300, 'ming': 1500}[era]
    c = Clay((-1.25, -.36, -.45), (.75, .36, 1.75), .03 if far else .018)
    flat = (1, .42, 1)
    if era == 'han':  # 翘起的脊头，三个瓦当叠成品字
        c.join(c.box((-.10, 0, .10), (.30, .19, .34), .03))
        for z, y in ((.02, .10), (.02, -.10), (.20, 0)):
            c.join(c.rod((.12, y, z), (.26, y, z), .095))
        c.join(c.path([(-.40, 0, .28), (-.05, 0, .40), (.20, 0, .58)], [.10, .11, .10], fine=4), .05)
    elif era in ('jin', 'tang'):  # 鸱尾：鳍翅朝里卷，外缘一道道
        c.join(c.path([(-.10, 0, -.20), (-.02, 0, .20), (-.02, 0, .62), (-.14, 0, 1.00), (-.42, 0, 1.28), (-.74, 0, 1.24)], [.52, .55, .50, .40, .25, .07], (1, .34, 1), .02, 5))
        c.join(c.box((-.34, 0, .02), (.38, .16, .24), .05), .08)
        r = np.hypot(c.x + .72, c.z - .30)
        a = np.arctan2(c.z - .30, c.x + .72)
        c.d = c.d + st(r, .90, .95) * (.012 + .040 * st(np.sin(a * 24), -.2, .5)) + .03 * np.exp(-((r - .90) / .022) ** 2)
        if era == 'tang':
            for y in (.185, -.185):
                for q in range(5):
                    t = .12 + q * .24
                    c.join(c.ball((-.72 + math.cos(t) * .80, y, .30 + math.sin(t) * .80), .058), .006)
    else:  # 吻兽：上唇压在正脊上、下颌兜着脊身，像一口咬住；尾巴往外甩（宋）或往里卷（明）
        c.join(c.path([(.06, 0, -.12), (.10, 0, .32), (.10, 0, .78), (.02, 0, 1.14)], [.37, .42, .38, .27], (1, .60, 1), .02, 5))
        if not far:
            c.d = c.d + scales(c, .030, .17, st(c.x, -.10, .02) * st(c.z, .0, .1))
        if era == 'song':
            c.join(c.path([(.02, 0, 1.06), (.04, 0, 1.36), (.26, 0, 1.54), (.50, 0, 1.40)], [.22, .17, .11, .03], (1, .60, 1), .02, 5), .04)
        else:
            c.join(c.path([(.04, 0, 1.08), (.09, 0, 1.36), (-.10, 0, 1.53), (-.31, 0, 1.42), (-.25, 0, 1.24), (-.13, 0, 1.30)], [.22, .17, .135, .12, .10, .05], (1, .75, 1), .012, 5), .03)
            c.join(c.box((.27, 0, 1.46), (.055, .045, .22), .02, rot('y', .25)), .02)  # 剑把
            c.join(c.path([(.40, 0, .74), (.57, 0, .82), (.62, 0, .97)], [.10, .08, .04], (1, .7, 1), .01, 3), .03)  # 背兽
        c.join(c.path([(-.05, 0, .74), (-.40, 0, .66), (-.66, 0, .72), (-.76, 0, .90)], [.27, .20, .14, .05], (1, .95, 1), .015, 5), .03)
        c.join(c.path([(-.10, 0, .02), (-.46, 0, -.02), (-.66, 0, .06)], [.17, .13, .08], (1, 1.75, 1), .015, 4), .03)
        for y in (1, -1):
            c.join(c.path([(-.56, y * .14, .62), (-.60, y * .20, .46), (-.54, y * .22, .30)], [.045, .038, .010], k=.006, fine=3), .012)
            c.join(c.rod((-.34, y * .19, .52), (-.35, y * .21, .36), .036, .012), .01)
            c.join(c.ball((-.27, y * .20, .86), .088), .008)
            c.join(c.path([(-.44, y * .17, .92), (-.28, y * .25, 1.00), (-.08, y * .24, .93)], [.03, .055, .035], k=.01, fine=4), .012)
            c.join(c.path([(-.10, y * .22, .80), (.12, y * .30, .84), (.30, y * .28, 1.06)], [.07, .075, .02], (1, .7, 1), .01, 4), .015)
            c.join(c.path([(-.06, y * .22, .58), (.14, y * .28, .54), (.34, y * .26, .66)], [.06, .06, .02], (1, .7, 1), .01, 4), .015)
            c.join(c.ball((-.70, y * .07, .84), .045), .012)
    return carved(c, 'ending', faces, TILE, 1, 60)


def hipbeast(far=False):
    """垂兽、戗兽：蹲在垂脊下段的兽头，朝 +z。原点在脊背上。"""
    c = Clay((-.22, -.42, -.05), (.22, .30, .62), .028 if far else .016)
    c.join(c.path([(0, .14, .05), (0, .02, .16), (0, -.06, .30)], [.15, .15, .13], (.8, 1, 1), .01, 3))
    c.join(c.path([(0, -.08, .32), (0, -.24, .30), (0, -.33, .36)], [.12, .085, .05], (.95, 1, 1), .01, 3), .03)
    c.join(c.path([(0, -.06, .19), (0, -.24, .17)], [.07, .045]), .03)
    for s in (1, -1):
        c.join(c.ball((s * .075, -.17, .38), .034), .008)
        c.join(c.path([(s * .05, -.04, .42), (s * .09, .08, .54), (s * .07, .20, .52)], [.035, .030, .008], k=.006, fine=3), .012)
    c.join(c.path([(0, .10, .30), (0, .20, .40)], [.07, .02]), .03)
    return carved(c, 'hipbeast', 60 if far else 420, TILE, 1, 60)


def runner(kind):
    """檐角走兽，高约 .42，朝 +z。sit 蹲兽，rider 骑凤的仙人（排在最前）。"""
    c = Clay((-.14, -.26, -.02), (.14, .22, .50), .012)
    if kind == 'sit':
        c.join(c.path([(0, .10, .06), (0, .04, .15), (0, -.05, .25)], [.075, .080, .065], fine=3))
        c.join(c.egg((0, -.09, .33), (.058, .072, .060)), .02)
        c.join(c.egg((0, -.155, .315), (.034, .036, .028)), .012)
        for s in (1, -1):
            c.join(c.rod((s * .045, -.06, .22), (s * .048, -.10, .0), .028, .026), .02)
            c.join(c.egg((s * .062, .05, .055), (.034, .075, .055)), .02)
            c.join(c.rod((s * .038, -.05, .37), (s * .050, -.03, .415), .016, .006), .006)
        c.join(c.path([(0, .14, .08), (0, .19, .20), (0, .13, .30)], [.026, .032, .012], fine=3), .015)
    else:
        c.join(c.path([(0, .16, .10), (0, .0, .10), (0, -.12, .12)], [.050, .075, .055], fine=3))
        c.join(c.path([(0, -.12, .12), (0, -.19, .22), (0, -.22, .25)], [.038, .024, .008], fine=2), .015)
        c.join(c.path([(0, .14, .10), (0, .20, .24), (0, .17, .34)], [.040, .040, .010], (1.5, .7, 1), fine=3), .02)
        c.join(c.path([(0, .0, .16), (0, .0, .30)], [.058, .045]), .02)
        c.join(c.ball((0, -.01, .375), .042), .01)
        c.join(c.ball((0, .0, .43), .020), .01)
        for s in (1, -1):
            c.join(c.path([(s * .045, -.01, .28), (s * .055, -.07, .23), (s * .012, -.09, .24)], [.020, .020, .014], fine=2), .01)
    c.join(c.box((0, 0, .008), (.075, .16, .014), .004), .01)
    return carved(c, 'runner', 260, TILE, 1, 60)


WARP = '贴屋面弯：x 横向米、y 高出瓦面米、z 从檐口 0 到脊 1；位置 = [x0+x, rise(z·top, s)+y, f·d·(1−z·top)/2]，top 是这一垄能到多高（遇戗脊就截短）；x0 取 .15+.3k，和贴图对齐；贴图 v 乘 top·坡长/2.4'


def roofing(era):
    box = Box(f'roof-{era}', '屋顶')
    ends = ending(era), ending(era, True)
    for g in ('', '-gold'):
        if g and era == 'han':
            continue
        cover, trim = ('gold', 'gold') if g else ('tile', 'ridge')
        for i, tail in enumerate(('', '~far')):
            far = bool(i)
            box.put(f'lane{g}{tail}', {'repeat': LANE, 'warp': WARP}, angle=70, **{cover: lane(far)})
            box.put(f'drip{g}{tail}', {'repeat': LANE, 'note': '檐口线上每垄一个，跟着檐角翘'}, angle=50, **{cover: drip(era, far)})
            box.put(f'ridge{g}{tail}', {'stretch': 'x', 'note': '正脊 1 米，y=0 放 h-.1k；y、z 乘 k'}, angle=30, **{trim: ridge(era, far)})
            box.put(f'hip{g}{tail}', {'stretch': 'z', 'note': '垂脊、戗脊 1 米，沿脊线一段段接，底贴瓦面'}, angle=30, **{trim: hipline(era, far)})
            if not far:
                box.put(f'drip{g}~near', {'repeat': LANE, 'note': '檐口低、走到跟前时用，瓦当有边轮'}, angle=50, **{cover: drip(era, near=True)})
                box.put(f'hipend{g}', {'note': '垂脊、戗脊下端收头，朝檐角外'}, angle=30, **{trim: hipend(era)})
            box.put(f'end{g}{tail}', {'note': '右边脊头，左边镜像（x 乘 -1）；原点在 (±ridge, h)，乘 k'}, **{trim: copy(ends[i])})
    if era in ('song', 'ming'):
        b, f, s = hipbeast(), hipbeast(True), runner('sit')
        r = runner('rider') if era == 'ming' else None
        for g, trim in (('', 'ridge'), ('-gold', 'gold')):
            box.put(f'hipbeast{g}', {'note': '戗兽，放在戗脊约 .3 处，朝檐角'}, **{trim: copy(b)}).put(f'hipbeast{g}~far', {'note': '戗兽远景'}, **{trim: copy(f)})
            box.put(f'runner{g}', {'note': '走兽，檐角起每隔 .35 米一个，单数；示意，不分种类'}, **{trim: copy(s)})
            if r:
                box.put(f'rider{g}', {'note': '仙人骑凤，排在最前'}, **{trim: copy(r)})
    return box


# ---------- 民房（长宽高都是 1 的那种）和草屋顶 ----------
SLOPE = lambda t: .93 + .66 * (t * .7 + t * t * .3)


def thatch_roof(far=False):
    """草顶：宽深高都是 1，和民房瓦顶一样大；檐口厚、毛糙。参考 9×6×3 米。"""
    b = Part()
    W, D, H = 9., 6., 3.
    rng = np.random.default_rng(5)
    r = (lambda a, c: 0) if far else rng.uniform
    nx, nz = (4, 3) if far else (18, 7)
    for f in (1, -1):
        grid = []
        for j in range(nz + 1):
            t = j / nz
            row = []
            for i in range(nx + 1):
                x = (i / nx - .5) * 1.15 * W + (r(-.03, .03) if i in (0, nx) else 0)
                y = SLOPE(t) * H + .05 + r(-.035, .035) + .06 * math.sin(math.pi * min(1, t * 1.2)) + (.06 if j == nz else 0) - (.02 + r(0, .05) if j == 0 else 0)
                row.append((x * f, y, f * (.76 * (1 - t) * D + (r(-.03, .06) if j == 0 else 0))))
            grid.append(row)
        for j in range(nz):
            for i in range(nx):
                q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
                b.face(q, [(q[0][0], j), (q[1][0], j), (q[2][0], j + 1), (q[3][0], j + 1)])
        for i in range(nx):  # 檐口的厚边，参差
            p, q = grid[0][i], grid[0][i + 1]
            lo = lambda p, k: (p[0], p[1] - .26 - .05 * math.sin(k * 2.7), p[2] - f * .10)
            b.face([lo(p, i), lo(q, i + 1), q, p], [(p[0], 0), (q[0], 0), (q[0], .28), (p[0], .28)])
        for i in (0, nx):
            for j in range(nz):
                p, q = grid[j][i], grid[j + 1][i]
                lo = lambda p: (p[0] * .985, p[1] - .24, p[2])
                ring = [lo(p), lo(q), q, p]
                b.face(ring if i else ring[::-1], [(0, 0), (.4, 0), (.4, .24), (0, .24)])
    if not far:  # 压脊的竹竿
        for x in np.linspace(-.52, .52, 9):
            for s in (1, -1):
                b.beam((x * W, SLOPE(1) * H + .20, 0), (x * W + .1, SLOPE(.80) * H + .12, s * .76 * .2 * D), .05, .05, skip='t')
    return b.squash(W, H, D)


def gable(kind):
    """民房山面的搏风板、屋脊、檐下椽头，参考 9×6×3 米。"""
    W, D, H = 9., 6., 3.
    b = Part()
    if kind == 'board':
        for s in (1, -1):
            for f in (1, -1):
                for i in range(3):
                    p, q = [(s * (.565 * W - .02), SLOPE(t) * H - .20, f * .74 * (1 - t) * D) for t in (i / 3, (i + 1) / 3)]
                    b.beam(p, q, .05, .24, skip='tb')
            b.box(.06, .42, .20, (s * .565 * W, SLOPE(1) * H - .62, 0), skip='t', bottom=.55)
    elif kind == 'ridge':
        half = [(.16, -.06), (.16, .05), (.12, .065), (.12, .14), (.14, .15), (.14, .18), (.08, .20), (.06, .26), (0, .29)]
        b.sweep([(z, y + SLOPE(1) * H) for z, y in half] + [(-z, y + SLOPE(1) * H) for z, y in reversed(half[:-1])], -.555 * W, .555 * W)
        for s in (1, -1):  # 脊头翘一点
            for i in range(3):
                b.box(.17, .06, .26 - i * .04, (s * (.548 * W - i * .02), SLOPE(1) * H + .24 + i * .055, 0), spin('z', s * (.10 + i * .1)), skip='b')
            b.box(.10, .30, .34, (s * .562 * W, SLOPE(1) * H - .06, 0))
    else:
        t = lambda z: 1 - z / (.74 * D)
        for f in (1, -1):  # 檐下一排椽头
            for x in np.arange(-.55 * W, .551 * W, .30):
                b.beam((x, SLOPE(t(.735 * D)) * H - .17, f * .735 * D), (x, SLOPE(t(.5 * D)) * H - .15, f * .5 * D), .08, .09, skip='tk')
    return b.squash(W, H, D)


def house():
    box = Box('house', '民房配件')
    u = {'unit': True}
    for tail, far in (('', False), ('~far', True)):
        box.put('thatch' + tail, {**u, 'note': '草屋顶，宽深高都是 1，代替 houseShapes 的 roof；贴图走世界坐标'}, angle=75, thatch=thatch_roof(far))
    box.put('house-ridge', {**u, 'note': '民房屋脊和脊头'}, angle=30, ridge=gable('ridge'))
    box.put('house-gable', {**u, 'note': '山面搏风板、悬鱼'}, dark=gable('board'))
    box.put('house-rafter', {**u, 'note': '檐下椽头'}, dark=gable('rafter'))
    box.put('house-drip', {'repeat': LANE, 'note': '民房檐口，薄板瓦'}, angle=50, tile=house_drip())
    box.put('house-lane', {'repeat': LANE, 'note': '民房用的瓦垄，只分三段；弯法同 roof 里的 lane'}, angle=70, tile=lane(n=3))
    return box
