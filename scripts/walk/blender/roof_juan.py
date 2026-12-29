"""卷棚屋顶，清代北方园林通用：硬山、悬山、歇山都从这里出，改一次全改好。没有正脊，瓦垄从前坡一路翻过顶到后坡；两侧垂脊到顶也顺着圆弧绕过去（罗锅脊）。

剖面（官式举架）：出檐那截三五举，檐步五举，往上六五举（或七举）、八五举；最顶上两根脊檩之间一小段是圆的，宽约两三个檩径。越到檐口越缓，所以往下微微内凹。
  檐步五举、五檩檐五脊七、七檩五举六五举八五举、顶步宽两到三个柱径、小式出檐占柱高十分之三：见「古建构造图解」悬山一篇（搜狐网）；飞椽三五举、翼角「冲三翘四」（往外冲三椽径、往上翘四椽径）是通行口诀，没有核到原书。
坐标：x 东、y 上、z 南；y=0 是檐檩（前后檐柱中线）的瓦面高，w、d 是檐柱中到中。"""
import math

import numpy as np

import marks_late_lib as late
from marks_ymy_lib import A, Part, Y

TILE = 2.4
RAFTER = .09  # 椽径


def profile(d, over, far=False):
    """从檐口（v=0）到正中（v=d/2+over）：返回两个函数 高(v)、以及取样点。y=0 在檐檩上。"""
    top = max(.46, min(.80, d * .085)) / 2  # 顶步一半宽
    run = d / 2 - top
    lifts = (.5, .70) if d < 6.6 else (.5, .65, .85)
    knots, y, v = [(0., -.35 * over), (over, 0.)], 0., over
    for k in lifts:
        v, y = v + run / len(lifts), y + k * run / len(lifts)
        knots.append((v, y))
    # 折线磨顺：每段正中的坡度就是那一举，中间匀着变
    at = [over / 2] + [over + run * (i + .5) / len(lifts) for i in range(len(lifts))]
    slope = [.35, *lifts]
    vs = np.linspace(0, over + run, 400)
    ks = np.interp(vs, [0, *at, over + run], [.32, *slope, slope[-1] + .04])
    ys = np.concatenate([[0], np.cumsum((ks[1:] + ks[:-1]) / 2 * np.diff(vs))])
    ys -= np.interp(over, vs, ys)
    m = ks[-1]
    R = top / math.sin(math.atan(m))  # 顶上那段圆弧，和坡面相切
    end, high = over + run, ys[-1]
    sag = R * (1 - math.cos(math.atan(m)))

    def f(v):
        if v <= end:
            return float(np.interp(v, vs, ys))
        t = end + top - v
        return high + sag - (R - math.sqrt(max(0, R * R - t * t)))
    n = 1 if far else 2
    cuts = [0., *([over * .5] if not far else []), over]
    for i in range(len(lifts)):
        cuts += [over + run * (i + (j + 1) / n) / len(lifts) for j in range(n)]
    cuts += [end + top * t for t in ((1,) if far else (.33, .67, 1))]
    return f, cuts, high + sag


RIB = [(-.075, -.005), (0, .078), (.075, -.005)]  # 筒瓦的断面


def lane_on(lane, points, sd):
    """一垄筒瓦，往 lane 里添：points 顺着坡往上（或翻过顶）的点，sd 是横着的方向。"""
    run = 0
    for p, q in zip(points, points[1:]):
        l = math.dist(p, q)
        p, q = np.array(p), np.array(q)
        for (a, ya), (b, yb) in zip(RIB, RIB[1:]):
            k = [p + sd * a + A(0, ya, 0), p + sd * b + A(0, yb, 0), q + sd * b + A(0, yb, 0), q + sd * a + A(0, ya, 0)]
            lane.face(k, [(.1, run / TILE), (.14, run / TILE), (.14, (run + l) / TILE), (.1, (run + l) / TILE)])
        run += l


def drip_on(lane, g, sd, half=0):
    """一块滴水。half：1 只要右半块、-1 只要左半块（一段墙帽的两头各半块，和下一段正好拼成一块）。"""
    q = [(-.10, -.01), (-.055, -.085), (0, -.125), (.055, -.085), (.10, -.01)]
    if half:
        q = [t for t in q if t[0] * half >= 0]
        q = [(0, -.01), *q] if half > 0 else [*q, (0, -.01)]
    lane.face([g + sd * a + A(0, y, 0) for a, y in q], [(.10 + .01 * r, .04) for r in range(len(q))])


def eave_on(lane, raf, p, out, sd, step, over, half=0, drip=True):
    """一垄瓦在檐口的收头：勾头、滴水添进 lane，飞椽头添进 raf。out 朝外。"""
    p = np.array(p)
    c0 = p + A(0, -.006, 0) + out * .035
    lane.face([c0 + sd * math.sin(t) * .080 + A(0, math.cos(t) * .080, 0) for t in np.linspace(0, -2 * math.pi, 7)[:-1]], [(.0625 + .01 * r, .06) for r in range(6)])
    g = p + sd * step / 2 + out * .02
    if drip:
        drip_on(lane, g, sd, half)
    r0 = p - out * .07 + A(0, -.19, 0)
    raf.beam(r0 - out * min(over - .1, .8) + A(0, .02, 0), r0, .075, .075, skip='bf')


def cone_tiles(lane, raf, half, tip, spot, rows, over, step=.33):
    """攒尖顶、腰檐的一面：和卷棚同一套瓦。half 是檐口半宽，tip 是收到顶上的半宽；spot(x, t) 给出横着 x、往上走到 t（0 檐口、1 顶上）那一点的瓦面。"""
    n = int(2 * half / step)
    for i in range(n):
        x = (i + .5 - n / 2) * step
        most = min(1., (half - abs(x)) / max(1e-6, half - tip)) - .05
        if most > .06:
            lane_on(lane, [spot(x, t) for t in [r for r in rows if r < most - .03] + [most]], A(1, 0, 0))
        eave_on(lane, raf, spot(x, 0), A(0, 0, 1), A(1, 0, 0), step, over)


class Shrunk:
    """小亭子的屋顶：瓦垄、脊、椽子跟着整个屋顶一起按比例缩小。juan(Shrunk(S, .6), 宽 / .6, …)。"""

    def __init__(self, S, k):
        self.S, self.k, self.far = S, k, S.far

    def put(self, paint, part, at=(0, 0, 0), turn=None, scale=(1, 1, 1), color=None):
        self.S.put(paint, part, A(*at) * self.k, turn, A(*scale) * self.k, color)
        return self

    def pitch(self, x, z, w, d, low, top, eave, half=0., round_=False, turn=0.):
        k = self.k
        self.S.pitch(x * k, z * k, w * k, d * k, low * k, top * k, eave * k, half * k, round_, turn)


def ridge(S, paint, pts, r, color=None, plug=(1, 1)):
    """一条脊。脚往瓦面里埋深一截：瓦面在翼角是翘着弯的，脊是直的几段，脚浅了两边就露黑缝。两头都封口，plug 是哪一头加堵头（粗一圈的一小截，像勾头那样收住）。"""
    pts = [np.array(q, float) for q in pts]
    if S.far and len(pts) > 2:
        pts = [pts[0], pts[len(pts) // 2], pts[-1]]
    prof = [(1, -1.7), (0, 1.7), (-1, -1.7)] if S.far else [(1, -1.7), (1, -.1), (.7, 1.5), (-.7, 1.5), (-1, -.1), (-1, -1.7)]
    m, b, run, rows = len(prof), Part(), 0, []
    for i, q in enumerate(pts):
        way = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
        side = np.cross(way, (0, 1, 0))
        side = side / (np.linalg.norm(side) or 1)
        rows.append([q + side * a * r + A(0, c * r, 0) for a, c in prof])
    for a, c in zip(rows, rows[1:]):
        l = np.linalg.norm(c[0] - a[0])
        for k in range(m - 1):
            b.quad(a[k + 1], a[k], c[k], c[k + 1], [(k * .1 + .1, run), (k * .1, run), (k * .1, run + l), (k * .1 + .1, run + l)])
        run += l
    head = prof if S.far else [(1, -.5), (1, -.1), (.7, 1.5), (-.7, 1.5), (-1, -.1), (-1, -.5)]  # 堵头不往下埋，免得从檐口底下露出来
    for end, near, on in ((pts[0], pts[1], plug[0]), (pts[-1], pts[-2], plug[1])):
        way = end - near
        way = way / (np.linalg.norm(way) or 1)
        side = np.cross(way, (0, 1, 0))
        side = side / (np.linalg.norm(side) or 1)
        big, out = (1.16, .6 * r) if on and not S.far else (1, 0)
        use = head if out else prof
        at = lambda k, s: end + way * s + side * use[k][0] * r * big + A(0, ((use[k][1] - .5) * big + .5) * r, 0)
        b.face([at(k, out) for k in range(m)][::-1], [(.1 * k, 0) for k in range(m)])
        if out:
            b.face([at(k, -.3 * r) for k in range(m)], [(.1 * k, 0) for k in range(m)])
            for k in range(m):
                q = (k + 1) % m
                b.quad(at(q, -.3 * r), at(k, -.3 * r), at(k, out), at(q, out), [(0, 0), (.1, 0), (.1, .1), (0, .1)])
    S.put(paint, b, color=color)


def juan(S, w, d, kind='xie', over=1.1, tile='tile', color=None, trim='ridge', tcolor=None, gable='brick', gcolor=None, ends=None, soffit=0x3c5a48, step=.33, run=False, sides=(1, -1), rafters=True):
    """kind：xie 歇山、ying 硬山、xuan 悬山。over 是出檐。gable 是山花（或硬山山尖）的料子。run：游廊那样一段接一段的，两头不收。sides 是哪几头做垂脊和山花（廊子尽头只做一头）。rafters=False 不出椽头（墙帽）。返回顶高。"""
    far, xie = S.far, kind == 'xie'
    f, cuts, peak = profile(d, over, far)
    if ends is None:
        ends = 0 if run else {'xie': over, 'ying': .28, 'xuan': over}[kind]
    W, D = w / 2 + ends, d / 2 + over
    G = w / 2 - .30 if xie else W  # 山花板的位置：檐檩中往里一个檩径
    S1 = W - G  # 撒头多深
    LC, RF = over + 1.5, over + .9  # 翼角从哪里开始翘、往里多深消掉
    c = lambda u: max(0., 1 - u / LC) ** 2
    e = lambda v: max(0., 1 - v / RF)

    def P(x, z, y=0., side=False):
        """平面上一点的瓦面。side 是山面那一坡。"""
        u, v = W - abs(x), D - abs(z)
        h = f(u if side else v)
        if xie:
            a, b = c(u) * e(v), c(v) * e(u)
            h += 4 * RAFTER * max(a, b)
            x += math.copysign(3 * RAFTER * b, x)
            z += math.copysign(3 * RAFTER * a, z)
        return (x, h + y, z)

    def row(s, x, y=0.):
        """x 这一条从前檐（s=1）到正中的点。"""
        most = D if abs(x) <= G + 1e-6 else W - abs(x)
        vs = [v for v in cuts if v < most - 1e-3] + [most]
        return [(P(x, s * (D - v), y), v) for v in vs]

    # ---- 瓦面 ----
    sheet = Part()
    n = 1 if far else max(2, round(2 * G / 3))
    xs = np.linspace(-G, G, n + 1)
    for s in (1, -1):
        for a, b in zip(xs, xs[1:]):
            for (p, v0), (q, v1), (p1, _), (q1, _) in zip(row(s, a), row(s, a)[1:], row(s, b), row(s, b)[1:]):
                k = [p, p1, q1, q]
                uv = [(t[0] / TILE, v / TILE) for t, v in zip(k, (v0, v0, v1, v1))]
                sheet.face(k if s > 0 else k[::-1], uv if s > 0 else uv[::-1])
    if xie:
        m = 3 if far else 7
        us = np.linspace(0, S1, m + 1)  # 离山面檐口多远
        for s in (1, -1):
            for r in (1, -1):
                for u0, u1 in zip(us, us[1:]):  # 前后坡伸到转角那一块：45 度斜切
                    tri = [v for v in cuts if v < u0] + [u0]
                    A0, A1 = s * (W - u0), s * (W - u1)
                    lo = [(P(A0, r * (D - u0 * t)), u0 * t) for t in (0, .5, 1)]
                    hi = [(P(A1, r * (D - u1 * t)), u1 * t) for t in (0, .5, 1)]
                    for i in range(2):
                        k = [lo[i], hi[i], hi[i + 1], lo[i + 1]]
                        q, uv = [t[0] for t in k], [(t[0][0] / TILE, t[1] / TILE) for t in k]
                        flip = s * r > 0
                        sheet.face(q[::-1] if flip else q, uv[::-1] if flip else uv)
            zs = np.linspace(-1, 1, 3 if far else 9)
            for u0, u1 in zip(us, us[1:]):  # 撒头
                for z0, z1 in zip(zs, zs[1:]):
                    k = [P(s * (W - u), z * (D - u), 0, True) for u, z in ((u0, z0), (u0, z1), (u1, z1), (u1, z0))]
                    uv = [(t[2] / TILE, u / TILE) for t, u in zip(k, (u0, u0, u1, u1))]
                    sheet.face(k[::-1] if s > 0 else k, uv[::-1] if s > 0 else uv)
    S.put(tile, sheet, color=color)

    # ---- 檐口、檐底 ----
    edge, under = Part(), Part()
    ex = sorted({-W, W, -G, G, *([] if far or not xie else [s * (W - LC * t) for s in (1, -1) for t in (.2, .45, .7, 1)])})
    ez = sorted({-D, D, *([] if far or not xie else [s * (D - LC * t) for s in (1, -1) for t in (.2, .45, .7, 1) if LC * t < D])})
    inn = lambda x, z: (max(-w / 2, min(w / 2, x)) if xie else x, -.30, max(-d / 2, min(d / 2, z)))
    for s in (1, -1):
        for a, b in zip(ex, ex[1:]):
            p, q = P(a, s * D), P(b, s * D)
            k = [(p[0], p[1] - .13, p[2]), (q[0], q[1] - .13, q[2]), q, p]
            edge.face(k if s > 0 else k[::-1], [(0, 0)] * 4)
            k = [inn(a, s * D), inn(b, s * D), k[1], k[0]]
            under.face(k if s > 0 else k[::-1], [(0, 0)] * 4)
        if xie:
            for a, b in zip(ez, ez[1:]):
                p, q = P(s * W, a, 0, True), P(s * W, b, 0, True)
                k = [(p[0], p[1] - .13, p[2]), (q[0], q[1] - .13, q[2]), q, p]
                edge.face(k[::-1] if s > 0 else k, [(0, 0)] * 4)
                k = [inn(s * W, a), inn(s * W, b), k[1], k[0]]
                under.face(k[::-1] if s > 0 else k, [(0, 0)] * 4)
    S.put('timber', edge, color=0x3a4a40).put('timber', under, color=soffit)

    # ---- 筒瓦、勾头滴水、椽头 ----
    if not far:
        lane, raf = Part(), Part()
        one = lambda points, out, sd: lane_on(lane, points, sd)
        eave = lambda p, out, sd: eave_on(lane, raf, p, out, sd, step, over)

        n = int(2 * W / step)
        for i in range(n):
            x = (i + .5 - n / 2) * step
            sd = A(1, 0, 0)
            if abs(x) <= G - (0 if run else .10):  # 从前檐一条翻到后檐
                go = [p for p, _ in row(1, x)] + [p for p, _ in row(-1, x)][::-1][1:]
                one(go, A(0, 0, 1), sd)
            elif xie and abs(x) > G + .10:
                for s in (1, -1):
                    pts = [p for p, _ in row(s, x)]
                    one(pts, A(0, 0, s), sd * s)
            for s in (1, -1):
                if xie or run or abs(x) <= G - .06:
                    last = i == (n - 1 if s > 0 else 0)
                    eave_on(lane, raf, P(x, s * D), A(0, 0, s), sd * s, step, over, -1 if run and last else 0, xie or run or abs(x + s * step / 2) < G - .10)  # 滴水别戳到博风板外头
                    if run and i == (0 if s > 0 else n - 1):
                        drip_on(lane, np.array(P(x, s * D)) - sd * s * step / 2 + A(0, 0, s) * .02, sd * s, 1)
        if xie:
            n = int(2 * D / step)
            for i in range(n):
                z = (i + .5 - n / 2) * step
                most = min(S1, D - abs(z))
                for s in (1, -1):
                    if most > .15:
                        one([P(s * (W - u), z, 0, True) for u in np.linspace(0, most, 3)], A(s, 0, 0), A(0, 0, -s))
                    eave(P(s * W, z, 0, True), A(s, 0, 0), A(0, 0, -s))
        S.put(tile, lane, color=color)
        if rafters:
            S.put('timber', raf, color=0x4a6350)

    if run:
        S.pitch(0, 0, 2 * W, 2 * D, -.35 * over - .13, peak, -.35 * over, w / 2)
        return peak
    # ---- 垂脊（罗锅）、戗脊、博脊 ----
    vs = [v for v in cuts if v >= (S1 if xie else 0) - 1e-6]
    if xie:
        vs = [S1 - .25, *[v for v in vs if v > S1]]
    gx = G - .02 if xie else W - .16
    fat = .13 if d > 6.6 else .105
    for s in sides:
        up = [np.array(P(s * gx, D - v, .05)) for v in vs]
        down = [np.array(P(s * gx, v - D, .05)) for v in vs]
        ridge(S, trim, up + down[::-1][1:] if not far else [up[0], up[-1], down[0]], fat, tcolor, (0, 0) if xie else (1, 1))
        if xie:
            for r in (1, -1):
                hip = [np.array(P(s * (W - u), r * (D - u), .06)) for u in (S1 * 1.02, S1 * .66, S1 * .33, .06)]
                ridge(S, trim, hip, fat * .85, tcolor, (0, 1))
            k = D - S1 + .05
            ridge(S, trim, [A(s * (G + .10), f(S1) + .04, -k), A(s * (G + .10), f(S1) + .04, k)], fat * .8, tcolor, (0, 0))

    # ---- 山花、山尖、博缝 ----
    face, band = Part(), Part()
    wall = G - .06 if xie else w / 2 + .20 if kind == 'ying' else w / 2 + .02
    low = f(S1) - .12 if xie else -.34
    first = S1 if xie else over
    vv = [first, *[v for v in cuts if v > first + 1e-3]]
    ring = [(D - v, f(v) - .05) for v in vv]
    ring += [(-z, y) for z, y in ring[::-1][1:]]
    back = W - .04 if kind == 'xuan' else wall  # 悬山的博风板只有一寸多厚，里外两面都看得见
    for s in sides:
        for (z0, y0), (z1, y1) in zip(ring, ring[1:]):
            if max(y0, y1) - low < (.27 if xie else .01):  # 这一截全被博风板挡着
                continue
            k = [(s * wall, low, z0), (s * wall, low, z1), (s * wall, max(low, y1), z1), (s * wall, max(low, y0), z0)]
            uv = [(t[2] / TILE, t[1] / TILE) for t in k]
            face.face(k if s > 0 else k[::-1], uv if s > 0 else uv[::-1])
        rim = [(D - v, f(v) + .02) for v in ([S1, *[v for v in cuts if v > S1]] if xie else cuts)]
        rim += [(-z, y) for z, y in rim[::-1][1:]]
        bx, thick = (G + .03, .34) if xie else (W + .025, .36)
        for (z0, y0), (z1, y1) in zip(rim, rim[1:]):  # 博缝：贴着坡面的一条板
            a = lambda y: max(y - thick, low) if xie else y - thick
            k = [(s * bx, a(y0), z0), (s * bx, a(y1), z1), (s * bx, y1, z1), (s * bx, y0, z0)]
            band.face(k if s > 0 else k[::-1], [(t[2] / TILE, t[1] / TILE) for t in (k if s > 0 else k[::-1])])
            k = [(s * back, a(y0), z0), (s * back, a(y1), z1), (s * bx, a(y1), z1), (s * bx, a(y0), z0)]
            band.face(k if s < 0 else k[::-1], [(0, 0)] * 4)
            if kind == 'xuan':
                k = [(s * back, a(y0), z0), (s * back, a(y1), z1), (s * back, y1, z1), (s * back, y0, z0)]
                band.face(k if s < 0 else k[::-1], [(0, 0)] * 4)
        if not xie:  # 博风板的两头
            for (z, y), e in ((rim[0], 1), (rim[-1], -1)):
                k = [(s * back, y - thick, z), (s * bx, y - thick, z), (s * bx, y, z), (s * back, y, z)]
                band.face(k if s * e > 0 else k[::-1], [(0, 0)] * 4)
    S.put(gable, face, color=gcolor)
    if kind == 'xuan' or (xie and gable != 'brick'):
        S.put('timber', band, color=0x6e3a26)
    else:
        S.put('brick', band, color=0xb4b4ae)
    S.pitch(0, 0, 2 * W, 2 * D, -.35 * over - .13, peak, -.35 * over, w / 2)
    return peak
