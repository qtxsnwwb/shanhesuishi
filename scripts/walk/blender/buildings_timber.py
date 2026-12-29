"""木作：柱、柱础、斗拱、人字拱、额枋、椽子、门窗、栏杆。五个时代各一套，都是按通行样子做的示意。"""
from buildings_lib import *  # noqa: F401,F403


# ---------- 斗、拱 ----------
def dou(b, x, y, z, w=.24, h=.16, d=None, far=False):
    """斗：上半直、下半往里收。底面在 y。"""
    d = d or w
    if far:
        return b.box(w, h, d, (x, y, z), bottom=.72, skip='tb')
    b.box(w, h * .42, d, (x, y, z), bottom=.70, skip='t')
    return b.box(w, h * .58, d, (x, y + h * .42, z), skip='b')


def arm(b, wide, h, thick, at, turn=None, n=3, curl=.0, far=False):
    """拱：两头底下分几瓣卷上去。at 是底面正中，顺 x。"""
    w = wide / 2
    e, rise = min(.30 * wide, .26), h * .72
    tip = [(w - e * (1 - math.sin(a)), h - rise * 0 - (h - (h - rise)) * 1 + rise * (1 - math.cos(a)) + (h - rise) * 0) for a in np.linspace(0, math.pi / 2, (n if not far else 1) + 1)]
    poly = [(-x, y) for x, y in reversed(tip)] + tip + [(w, h), (-w, h)]
    out = []
    for q in poly:
        if not out or math.dist(q, out[-1]) > 1e-4:
            out.append((q[0], q[1] + curl * (abs(q[0]) / w) ** 2))
    return b.slab(out, thick, at, turn)


SIDE = spin('y', math.pi / 2)


def ang(b, z0, y0, z1, y1, h, w, tip='tang'):
    """昂：斜着往下探出来的长木头，头上削尖。从里头 (z0,y0) 到尖 (z1,y1)。"""
    way = np.array([z1 - z0, y1 - y0])
    long = np.linalg.norm(way)
    a = math.atan2(-(y1 - y0), z1 - z0)
    if tip == 'ming':  # 昂嘴往上翘
        poly = [(0, 0), (long - .16, 0), (long - .02, .025), (long + .05, .085), (long - .05, .085), (long - .15, h), (0, h)]
    else:
        poly = [(0, 0), (long - .02, 0), (long, .03), (long - .22, h * .72), (long - .30, h), (0, h)]
    # 侧影在 x-y 里画，转到 z-y：x→z
    m = np.array([[0, 0, -1.], [0, 1, 0], [1, 0, 0]]) @ np.array([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1.]])
    return b.slab(poly, w, (0, y0, z0), m)


def bracket(era, far=False):
    """一朵斗拱，底面 y=0，朝 +z 挑出。总高和原来的一样：汉、魏晋 .62，唐、宋、明 .98。"""
    b = Part()
    if era == 'han':  # 一斗二升：曲拱托两个小斗，中间一根小短柱
        dou(b, 0, 0, 0, .42, .22, far=far)
        arm(b, 1.12, .24, .20, (0, .20, 0), n=4, curl=.0, far=far)
        for s in (1, -1):
            dou(b, s * .45, .44, 0, .27, .18, far=far)
        if not far:
            b.box(.16, .18, .18, (0, .44, 0), skip='tb')
        b.box(.18, .20, .44, (0, .22, .10), skip='tk')
        return b
    if era == 'jin':  # 一斗三升
        dou(b, 0, 0, 0, .42, .24, far=far)
        arm(b, 1.16, .22, .20, (0, .22, 0), far=far)
        for s in (1, 0, -1):
            dou(b, s * .46, .44, 0, .26, .18, far=far)
        arm(b, .78, .20, .18, (0, .22, .10), SIDE, far=far)
        return b
    if era == 'tang':  # 双抄：两跳华拱
        dou(b, 0, 0, 0, .42, .26, far=far)
        arm(b, 1.10, .20, .20, (0, .24, 0), far=far)
        arm(b, .98, .21, .19, (0, .24, 0), SIDE, far=far)
        for s in (1, -1):
            dou(b, s * .44, .44, 0, .24, .15, far=far)
        dou(b, 0, .45, .38, .24, .15, far=far)
        arm(b, 1.36, .20, .19, (0, .59, 0), far=far)
        arm(b, 1.60, .20, .19, (0, .60, .04), SIDE, far=far)
        arm(b, 1.04, .19, .18, (0, .60, .38), far=far)
        for s in (1, 0, -1):
            if s or not far:
                dou(b, s * .42, .79, .38, .23, .15, far=far)
            if s:
                dou(b, s * .56, .79, 0, .23, .15, far=far)
        dou(b, 0, .80, .74, .24, .15, far=far)
        return b
    if era == 'song':  # 单抄单下昂，上面令拱、耍头
        dou(b, 0, 0, 0, .42, .24, far=far)
        arm(b, 1.06, .19, .18, (0, .22, 0), far=far)
        arm(b, .94, .20, .18, (0, .22, 0), SIDE, far=far)
        for s in (1, -1):
            dou(b, s * .43, .41, 0, .23, .14, far=far)
        dou(b, 0, .42, .36, .23, .14, far=far)
        arm(b, 1.36, .19, .18, (0, .55, 0), far=far)
        ang(b, -.30, .78, .86, .36, .20, .17)
        dou(b, 0, .56, .62, .22, .13, far=far)
        arm(b, 1.00, .17, .17, (0, .66, .60), far=far)
        if not far:
            b.slab([(0, 0), (.46, 0), (.52, .06), (.44, .17), (0, .17)], .15, (0, .67, .50), SIDE @ spin('y', math.pi))
        for s in (1, 0, -1):
            if s or not far:
                dou(b, s * .41, .84, .60, .22, .14, far=far)
            if s:
                dou(b, s * .56, .82, 0, .22, .16, far=far)
        return b
    # 明清：重昂，攒当密，做得省
    dou(b, 0, 0, 0, .46, .24, far=far)
    if far:
        b.box(1.24, .24, .20, (0, .26, 0), skip='k').box(1.4, .22, .20, (0, .60, .34), skip='k')
        b.box(.18, .60, .80, (0, .24, .30), skip='kt')
        return b
    arm(b, 1.02, .18, .19, (0, .22, 0), n=2)
    arm(b, 1.40, .18, .19, (0, .54, 0), n=2)
    ang(b, -.10, .40, .62, .22, .19, .17, 'ming')
    ang(b, -.10, .66, .92, .46, .19, .17, 'ming')
    arm(b, 1.02, .17, .17, (0, .58, .36), n=2)
    arm(b, 1.16, .16, .17, (0, .76, .62), n=2)
    for s in (1, -1):
        b.box(.20, .13, .22, (s * .41, .40, 0), bottom=.75, skip='k').box(.20, .13, .22, (s * .41, .75, .36), bottom=.75, skip='k')
        b.box(.20, .09, .22, (s * .48, .91, .62), bottom=.75, skip='k')
    b.slab([(0, 0), (.30, 0), (.36, .08), (.26, .20), (0, .20)], .15, (0, .76, .62), SIDE @ spin('y', math.pi))
    return b


# ---------- 柱 ----------
def column(era, far=False):
    """高 1（按墙高拉伸），下径 .23、上径 .2，和原来的圆柱一样粗。唐宋柱头收圆（卷杀）。"""
    prof = {'han': [(.225, 0), (.225, .5), (.205, 1)], 'jin': [(.215, 0), (.230, .33), (.222, .7), (.190, 1)], 'tang': [(.225, 0), (.230, .34), (.226, .72), (.212, .92), (.176, 1)],
            'song': [(.222, 0), (.230, .34), (.222, .75), (.205, .93), (.168, 1)], 'ming': [(.230, 0), (.205, 1)]}[era]
    if far:
        prof = [prof[0], prof[-1]]
    n = 6 if far else 8 if era == 'han' else 12
    return Part().lathe(prof, n)


def footing(era, far=False):
    """柱础，高 .12 上下。唐以前多莲瓣或素覆盆，明清鼓镜。"""
    b = Part()
    if far:
        return b.box(.78, .10, .78, skip='b', top=.8)
    if era == 'han':
        return b.box(.74, .09, .74, skip='b').lathe([(.33, .09), (.28, .14)], 10, cap=True)
    b.box(.86, .05, .86, skip='b')
    if era in ('jin', 'tang'):  # 覆莲
        petal = lambda a, i: 1 + (.10 * abs(math.cos(a * 4)) ** .6 - .05) * (1 if i < 2 else .3)
        return b.lathe([(.41, .05), (.40, .09), (.33, .14), (.27, .155)], 24, wob=petal, cap=True)
    if era == 'song':
        return b.lathe([(.40, .05), (.385, .10), (.31, .15), (.27, .165)], 16, cap=True)
    return b.lathe([(.36, .05), (.33, .06), (.285, .10), (.27, .15)], 16, cap=True)


# ---------- 额枋、人字拱、椽 ----------
def lintel(era, far=False):
    """额枋：顺 x 1 米（可拉长），y=0 是柱顶，往下挂；z=0 是墙面。"""
    b, trim = Part(), Part()
    if era == 'ming':  # 大额枋、垫板、小额枋
        b.box(1, .40, .20, (0, -.42, .06), skip='lrk')
        if not far:
            b.box(1, .10, .12, (0, -.54, .03), skip='lrkt').box(1, .26, .18, (0, -.80, .05), skip='lrkt')
            trim.box(1, .035, .012, (0, -.075, .163), skip='lrk').box(1, .035, .012, (0, -.395, .163), skip='lrk').box(1, .03, .012, (0, -.585, .143), skip='lrk').box(1, .03, .012, (0, -.79, .143), skip='lrk')
            return dict(dou=b, gold=trim)
        return dict(dou=b)
    if era == 'han':
        b.box(1, .32, .24, (0, -.34, .04), skip='lrk')
    else:
        b.box(1, .27, .20, (0, -.29, .04), skip='lrk')
        if not far:
            b.box(1, .09, .30, (0, -.01, .05), skip='lrk')  # 普拍枋
            if era in ('jin', 'tang'):
                b.box(1, .16, .16, (0, -.68, .03), skip='lrk')  # 重楣
    return dict(wood=b)


def renzi(era, far=False):
    """人字拱：两柱之间一朵，高 1（按斗拱高拉伸）、宽约 1.1。南北朝直脚，唐代曲脚。"""
    b = Part()
    if far:
        for s in (1, -1):
            b.beam((s * .55, 0, .06), (s * .02, .72, .06), .14, .16, skip='tb')
        return b
    if era == 'jin':
        poly = [(-.60, 0), (-.40, 0), (0, .56), (.40, 0), (.60, 0), (.10, .74), (-.10, .74)]
    else:
        outer = [(.09 + .55 * t, .74 * (1 - t) ** 2.1 + .02 * t) for t in np.linspace(0, 1, 6)]
        inner = [(.02 + .44 * t, .56 * (1 - t) ** 2.1) for t in np.linspace(1, 0, 6)]
        poly = [*outer[::-1], *[(-x, y) for x, y in outer], *[(-x, y) for x, y in inner], *inner[::-1][1:]]
    b.slab(poly, .16, (0, 0, .06), long='y')
    dou(b, 0, .74, .06, .26, .26)
    return b


def rafter(era, far=False):
    """檐椽：一个间距 .34 米。原点在檐口线，往里（-z）伸 1.3 米（可拉长），椽背贴着檐底。唐以后上面再加一截方的飞椽。"""
    b = Part()
    fly = era != 'han'
    if far:
        return b.box(.12, .12, 1.3, (0, -.16, -.65), skip='kt')
    z0 = -.52 if fly else -.06
    r = .062
    ring = [(math.cos(a) * r, math.sin(a) * r) for a in np.radians([180, 225, 270, 315, 360])]
    y = -.165 if fly else -.09
    for (ax, ay), (bx, by) in zip(ring, ring[1:]):
        b.quad((ax, y + ay, z0), (ax, y + ay, -1.3), (bx, y + by, -1.3), (bx, y + by, z0), [(0, 0), (0, 1.3), (.05, 1.3), (.05, 0)])
    b.face([(x, y + q, z0) for x, q in ring] + [(ring[-1][0], y + r, z0), (ring[0][0], y + r, z0)], [(x, q) for x, q in ring] + [(r, r), (-r, r)])
    if fly:
        b.box(.095, .095, .62, (0, -.10, -.33), skip='kt', bottom=.92)
    return b


def fascia(era):
    """连檐瓦口：顺 x 1 米，压在椽头上的一条木头。"""
    return Part().box(1, .07, .07, (0, -.02, -.02), skip='lrk')


# ---------- 门窗：一间一片，按 256 格画，做成宽 1 高 1 ----------
class Bay:
    """w、h 是参考的一间多大（米），坐标用原来贴图的格子（左上角是 0,0，一间 256×256）。"""

    def __init__(self, w, h):
        self.w, self.h, self.b = w, h, Part()

    def bar(self, x, y, a, c, z0, z1, skip='kb'):
        """左上角 x,y、宽 a、高 c（格子），从墙面外 z0 到 z1 米。"""
        k, m = self.w / 256, self.h / 256
        self.b.box(a * k, c * m, z1 - z0, ((x + a / 2 - 128) * k, (256 - y - c) * m, (z0 + z1) / 2), skip=skip)

    def cross(self, x0, y0, x1, y1, w, z0, z1):
        k, m = self.w / 256, self.h / 256
        p = lambda x, y: ((x - 128) * k, (256 - y) * m, (z0 + z1) / 2)
        self.b.beam(p(x0, y0), p(x1, y1), z1 - z0, w, skip='tb', up=(0, 0, 1))

    def leaf(self, x, y, a, c, kind, panel, z=.03):
        """一扇格子：外框、格心，下面裙板。"""
        s = 5
        self.bar(x, y, s, c, 0, z + .03, 'k')
        self.bar(x + a - s, y, s, c, 0, z + .03, 'k')
        self.bar(x + s, y, a - 2 * s, s, 0, z + .028, 'klr')
        self.bar(x + s, y + c - s, a - 2 * s, s, 0, z + .028, 'klr')
        heart = c * (1 - panel) - s * (2 if panel < .1 else 1)
        l, r, t, d = x + s, x + a - s, y + s, y + s + heart - (0 if panel < .1 else 2)
        if panel > .1:
            self.bar(x + s, d, a - 2 * s, 5, 0, z + .028, 'klr')
            self.bar(x + s, d + 12, a - 2 * s, 4, 0, z + .028, 'klr')
            self.bar(x + s + 4, d + 20, a - 2 * s - 8, y + c - s - d - 24, 0, z + .014, 'k')
        if kind == 'square':
            for q in np.arange(l + 8, r - 3, 8.6):
                self.bar(q, t, 1.9, d - t, .0, z + .008, 'ktb')
            for q in np.arange(t + 13, d - 5, 13.6):
                self.bar(l, q, r - l, 1.9, .0, z + .012, 'klr')
        elif kind == 'slant':  # 三交六椀一类：斜格
            step = 18.
            for lean in (1, -1):
                for q in np.arange(-(d - t), (r - l), step):
                    a0, a1 = max(0, q), min(r - l, q + (d - t))
                    if a1 - a0 < 3:
                        continue
                    y0, y1 = t + (a0 - q), t + (a1 - q)
                    x0, x1 = (l + a0, l + a1) if lean > 0 else (r - a0, r - a1)
                    self.cross(x0, y0, x1, y1, .034, .0, z + (.008 if lean > 0 else .012))

    def done(self):
        return self.b.squash(self.w, self.h)


def window(era, grand, far=False):
    """窗：凸出来的框和棂条，贴在原来那面墙前面。宽 1 高 1，厚是米。"""
    b = Bay(4.2, 4.2) if grand else Bay(3., 3.)
    if era in ('song', 'ming'):
        if grand:
            b.bar(14, 181, 228, 8, 0, .13)
            if far:
                return b.done()
            for k in range(4):
                b.leaf(20 + k * 54, 54, 53, 128, 'slant' if era == 'ming' else 'square', .0)
        else:
            b.bar(50, 78, 156, 8, 0, .10)
            b.bar(48, 166, 160, 8, 0, .13)
            b.bar(56, 86, 7, 80, 0, .09)
            b.bar(193, 86, 7, 80, 0, .09)
            if not far:
                for k in range(2):
                    b.leaf(64 + k * 65, 86, 63, 80, 'square', .0)
        return b.done()
    x, y, a, c = (70, 68, 116, 44) if era == 'han' else (50, 78, 156, 96)
    b.bar(x - 8, y - 8, a + 16, 9, 0, .12)
    b.bar(x - 10, y + c - 1, a + 20, 9, 0, .14)
    b.bar(x - 8, y + 1, 9, c - 2, 0, .11, 'ktb')
    b.bar(x + a - 1, y + 1, 9, c - 2, 0, .11, 'ktb')
    if era != 'han':
        b.bar(16, 196, 224, 9, 0, .10, 'k')
    if far:
        return b.done()
    k, m = b.w / 256, b.h / 256
    for q in np.arange(x + 7, x + a - 8, 13):  # 破子棂：三角棂条，尖朝外
        cx, w = (q + 3.7 - 128) * k, 3.9 * k
        lo, hi = (256 - y - c + 1) * m, (256 - y - 1) * m
        for s in (-1, 1):
            p = [(cx + (-w if s < 0 else 0), .0 if s < 0 else .065), (cx + (0 if s < 0 else w), .065 if s < 0 else .0)]
            b.b.quad((p[0][0], lo, p[0][1]), (p[1][0], lo, p[1][1]), (p[1][0], hi, p[1][1]), (p[0][0], hi, p[0][1]))
    return b.done()


def doorframe(era, grand):
    """门框：上槛、边框、门簪。门洞大小照原来的，不占门洞。"""
    b = Bay(4.2, 4.2) if grand else Bay(3., 3.)
    wide = (era in ('song', 'ming')) and grand
    l, r, t = (20, 236, 54) if wide else (48, 208, 62)
    b.bar(l - 7, t - 8, r - l + 14, 8, 0, .14)
    b.bar(l - 7, t, 7, 256 - t, 0, .12, 'ktb')
    b.bar(r, t, 7, 256 - t, 0, .12, 'ktb')
    if not wide and era != 'han':
        for q in ((92, 160) if era != 'ming' else (76, 108, 148, 180)):
            b.bar(q - 5, t - 9, 10, 10, .14, .24, 'k')
    return b.done()


def leaves(era, grand, s, far=False):
    """一扇门：门轴在 x=0，s=-1 左扇往 +x 伸，s=1 右扇往 -x 伸；宽 1 高 1，厚按米，里外两面。"""
    wide = (era in ('song', 'ming')) and grand
    W, H = (1.77, 3.31) if wide else ((1.31, 3.18) if grand else (.94, 2.27))
    wood, metal = Part(), Part()
    if wide:
        for k in range(2):  # 一边两扇隔扇
            x0 = -W / 2 + k * W / 2
            for f in (1, -1):
                p = Bay(4.2, 4.2)
                p.bar(0, 0, 53.9, 201.6, 0, .03, 'klrtb') if far else p.leaf(0, 0, 53.9, 201.6, 'slant' if era == 'ming' else 'square', .34, .005)
                g = p.b
                # 挪到这一扇：左上角 (0,0) → x0, H
                dx, dy = 128 * 4.2 / 256, 4.2
                g.v = [(x + dx + x0, y - dy + H, z) for x, y, z in g.v]
                wood.add(g, None if f > 0 else spin('y', math.pi))
        wood.box(W * .98, H * .30, .02, (0, .06, 0), skip='lrtb')
    else:
        n = 1 if far else 4
        for k in range(n):
            wood.box(W / n - (.012 if n > 1 else 0), H, .088 - .010 * (k % 2), (-W / 2 + (k + .5) * W / n, 0, 0), skip='b')  # 要比原来那扇平板厚，不然底下的红漆会从缝里顶出来
        if not far:
            for y in (.18, .50, .84):
                wood.box(W * .96, .10, .05, (0, y * H, -.055), skip='f')
            if grand and era != 'han':
                for r_ in range(5):
                    for c_ in range(4):
                        g = Part().lathe([(.040, 0), (0, .036)], 6)
                        metal.add(g, spin('x', math.pi / 2), ((c_ + .5) * W / 4 - W / 2, H * (.12 + r_ * .19), .044))
            # 铺首衔环
            g = Part().lathe([(.075, 0), (.06, .03), (.0, .05)], 8)
            x = W * .36 * (1 if s < 0 else -1)
            metal.add(g, spin('x', math.pi / 2), (x, 1.12, .044))
            for i in range(8):
                a0, a1 = i / 8 * 2 * math.pi, (i + 1) / 8 * 2 * math.pi
                metal.beam((x + math.sin(a0) * .062, 1.05 + math.cos(a0) * .062, .085), (x + math.sin(a1) * .062, 1.05 + math.cos(a1) * .062, .085), .014, .014, skip='tb', up=(0, 0, 1))
    shift = .5 if s < 0 else -.5
    for p in (wood, metal):
        p.v = [(x / W + shift, y / H, z) for x, y, z in p.v]
    out = {'wood' if grand else 'dark': wood}
    if metal.f and grand:
        out['gold' if era != 'han' else 'ridge'] = metal
    elif metal.f:  # 民房是熟铁的，和旧木门一样发黑
        wood.add(metal)
    return out


# ---------- 栏杆 ----------
def rail(era, high=.95, far=False):
    """木栏杆一段：顺 x 1 米（可拉长），高 high，z=0 是中线。"""
    b = Part()
    b.box(1, .10, .13, (0, high - .10, 0), skip='lr')
    if far:
        return b.box(1, .06, .07, (0, high * .5, 0), skip='lr')
    b.box(1, .07, .08, (0, high * .52, 0), skip='lr').box(1, .08, .10, (0, .05, 0), skip='lrb')
    if era in ('jin', 'tang'):  # 斗子蜀柱、卧棂或勾片
        lo, hi = .13, high * .52
        for x0 in (-.5, 0.):
            for a, c in (((0, lo), (.25, hi)), ((.25, hi), (.5, lo)), ((.0, hi), (.125, (lo + hi) / 2)), ((.375, (lo + hi) / 2), (.5, hi))):
                b.beam((x0 + a[0], a[1], 0), (x0 + c[0], c[1], 0), .035, .040, skip='tb', up=(0, 0, 1))
        b.box(.07, high * .30, .07, (0, high * .57, 0), skip='tb', top=.8)
    elif era == 'han':
        for x in (-.25, .25):
            b.box(.06, high * .8, .06, (x, .1, 0), skip='tb')
        b.box(1, .05, .05, (0, high * .30, 0), skip='lr')
    else:
        for x in np.arange(-.4375, .45, .125):
            b.box(.032, high * .42, .035, (x, .12, 0), skip='tb')
        b.box(.05, high * .32, .06, (0, high * .57, 0), skip='tb')
        if era == 'ming':
            b.box(.30, .05, .05, (.0, high * .72, 0), skip='tb')
    return b


def post(era, high=1.1, far=False):
    """望柱，间距自定（原来是 2.6 米）。"""
    b = Part().box(.15, high, .15, skip='b')
    if not far:
        b.lathe([(.05, high), (.085, high + .05), (.075, high + .12), (0, high + .17)], 8)
    return b


STRETCH_Y = {'stretch': 'y', 'uv': 'v 乘高度'}


def timber(era):
    box = Box(f'timber-{era}', '木作')
    dark = 'dark'
    for tail, far in (('', False), ('~far', True)):
        box.put('dou' + tail, {'note': '一朵斗拱，底 y=0，朝 +z；直接替换 bracketShape，仍按 size 缩放'}, dou=bracket(era, far))
        box.put('column' + tail, {**STRETCH_Y, 'note': '高 1，按墙高拉伸；粗细同原来'}, angle=60, wood=column(era, far))
        box.put('footing' + tail, {'note': '柱础，放在柱脚地面上'}, angle=50, stone=footing(era, far))
        box.put('lintel' + tail, {'stretch': 'x', 'uv': 'v 乘长度', 'note': '额枋，顺 x 1 米；y=0 对柱顶，z=0 对墙面'}, **lintel(era, far))
        box.put('rafter' + tail, {'repeat': .34, 'stretch': 'z', 'uv': 'v 乘长度', 'note': '檐椽一根；原点在檐口线、檐底高度，往里 1.3 米'}, wood=rafter(era, far))
        for grand in (True, False):
            g = '-grand' if grand else ''
            wood = 'wood' if grand else dark
            box.put(f'window{g}{tail}', {'unit': True, 'note': '宽 1 高 1 的一间，底边正中为原点，z 是米；贴在 facade 窗那一格前面'}, **{wood: window(era, grand, far)})
            for s, name in ((-1, 'l'), (1, 'r')):
                box.put(f'leaf{g}-{name}{tail}', {'unit': True, 'note': '一扇门，门轴 x=0，宽 1 高 1，z 是米；l 对 s=-1，r 对 s=1'}, angle=30, **leaves(era, grand, s, far))
        box.put('rail' + tail, {'stretch': 'x', 'uv': 'v 乘长度', 'note': '栏杆 1 米，高 .95；城台上的抬高 .35 放'}, wood=rail(era, .95, far))
        box.put('post' + tail, {'note': '望柱，高 1.1'}, wood=post(era, 1.1, far))
        if era in ('jin', 'tang'):
            box.put('renzi' + tail, {'stretch': 'y', 'note': '人字拱，两柱正中一朵；高 1，乘斗拱总高'}, dou=renzi(era, far))
    for grand in (True, False):
        box.put('doorframe' + ('-grand' if grand else ''), {'unit': True, 'note': '门框，同 window 的摆法'}, **{'wood' if grand else dark: doorframe(era, grand)})
    box.put('fascia', {'stretch': 'x', 'uv': 'v 乘长度', 'note': '连檐，顺檐口'}, wood=fascia(era))
    return box
