"""地标（隋唐以后五城）公用的搭法：台基、踏步、栏杆、殿身、几种屋顶，拼好了写成 public/walk/marks/<拼音>.bin。
坐标是网页那一套：x 向东，y 朝上，z 朝南，单位米（街景里的米）。同一套搭法跑两遍：细的一遍，远处用的粗的一遍（Site.far）。
一座地标是一个函数 fn(S)，用 S.put / hall / base 这些往里添，挡路和能踩的用 S.block。"""
from contextlib import contextmanager

import overlap

from buildings_lib import *  # noqa: F401,F403
from buildings_timber import bracket, column, footing, window, doorframe  # noqa: F401
from buildings_roof import ending, hipbeast, hipline, ridge, runner  # noqa: F401
from buildings_stone import baluster, plinth  # noqa: F401

Y = lambda a: spin('y', a)
LOOK = {'han': (.12, .06), 'jin': (.6, .22), 'tang': (.95, .28), 'song': (1.35, .42), 'ming': (.85, .46)}  # 檐角翘多少、屋面凹多少
RISE = {'tang': .235, 'song': .33, 'ming': .36}
SET = {'tang': (1.0, .98), 'song': (.80, .80), 'ming': (.55, .54)}  # 斗拱放大多少、一共多高
GREEN, BLUE, YELLOW, INK = 0x2f7a55, 0x23508a, 0xd8a02c, 0x3c4448
_cache = {}


def cluster(era):
    """一朵省面的斗拱：坐斗、两三层横拱、往外挑的华拱（唐宋加一根昂）。原点在柱头外皮正中，高 1（再按时代缩放）。"""
    p = Part()
    p.box(.44, .22, .40, (0, 0, .10), None, 'tkb', bottom=(.7, .7))
    n = 2 if era == 'tang' else 3
    for i in range(n):
        y = .22 + i * .27
        out = .30 + i * .28
        p.box(.95 + (.35 if i % 2 else 0) - (.2 if i == 2 else 0), .17, .15, (0, y, out - .22), None, 'tk', bottom=(.72, 1))
        p.box(.16, .19, out + .2, (0, y + .02, (out + .2) / 2 - .05), None, 'tkb', bottom=(1, .86))
        if i < n - 1:
            for s in (1, -1):
                p.box(.20, .10, .20, (s * (.40 + (.16 if i % 2 else 0)), y + .17, out - .22), None, 'tkb', bottom=(.75, .75))
    if era != 'ming':
        p.beam((0, .92, -.1), (0, .60, 1.05), .13, .16, skip='bf')
    p.box(1.25, .13, .16, (0, .86, .62 if era == 'tang' else .72), None, 'tk')
    return p


_maker = {}


def _recipe(code, scope):
    """这段做法用到的指令、数和别的函数，两处写得一模一样就算同一件。"""
    deep = tuple(_recipe(c, scope) if hasattr(c, 'co_code') else repr(c) for c in code.co_consts)
    return code.co_code, deep, tuple((n, id(scope[n])) if n in scope else n for n in code.co_names)


def same_maker(key, fn):
    """同一个名字只许做同一件：游廊柱曾和正殿柱重名，一个按根算、一个按米算，粗了四倍多。重名就停下。"""
    if isinstance(key, tuple) and key[0] == 'dou' or not hasattr(fn, '__code__'):
        return  # 斗拱是有意先放一件省面的顶上
    plain = lambda v: repr(round(v, 2)) if isinstance(v, float) else repr(v) if isinstance(v, (int, float, str, bool, tuple, type(None))) else type(v).__name__
    held = tuple(plain(c.cell_contents) for c in fn.__closure__ or ())
    now = (_recipe(fn.__code__, fn.__globals__), held, repr(fn.__defaults__))
    where = f'{fn.__code__.co_filename}:{fn.__code__.co_firstlineno}'
    old = _maker.setdefault(key, (now, where))
    if old[0] != now:
        raise ValueError(f'零件重名：{key!r} 在 {old[1]} 和 {where} 做的不是同一件，换个名字')


def once(key, fn):
    same_maker(key, fn)
    if key not in _cache:
        _cache[key] = fn()
    return _cache[key]


def part_of(ob):
    """网格变回 Part，好跟别的一起攒。"""
    p, me = Part(), ob.data
    co = points(ob)
    p.v = [(x, z, -y) for x, y, z in co]
    uv = (me.uv_layers.active or me.uv_layers.new()).data  # 泥塑出来的（鹤、龟）没有贴图坐标，补一层空的
    for f in me.polygons:
        p.f.append(tuple(f.vertices))
        p.t += [tuple(uv[i].uv) for i in f.loop_indices]
    bpy.data.objects.remove(ob)
    return p


class Site:
    def __init__(self, era, far=False):
        self.era, self.far = era, far
        self.bag, self.solid, self.lamps = {}, [], []
        self.o, self.a = A(0, 0, 0), 0.

    @contextmanager
    def at(self, x=0, y=0, z=0, turn=0.):
        o, a = self.o, self.a
        self.o, self.a = o + Y(a) @ A(x, y, z), a + turn
        yield self
        self.o, self.a = o, a

    def put(self, paint, part, at=(0, 0, 0), turn=None, scale=(1, 1, 1), color=None):
        m = Y(self.a) @ (np.eye(3) if turn is None else (Y(turn) if np.isscalar(turn) else np.asarray(turn)))
        self.bag.setdefault((paint, color), Part()).add(part, m, self.o + Y(self.a) @ np.array(at, float), scale)
        return self

    def box(self, paint, w, h, d, at=(0, 0, 0), turn=None, color=None, skip='b', **kw):
        return self.put(paint, Part().box(w, h, d, (0, 0, 0), None, skip, **kw), at, turn, color=color)

    def block(self, x, z, w, d, top, low=0., turn=0., ramp=False):
        p = self.o + Y(self.a) @ A(x, 0, z)
        self.solid.append({'box': [round(float(v), 3) for v in (p[0], p[2], w, d)], 'top': round(float(top + self.o[1]), 3), **({'low': round(float(low + self.o[1]), 3)} if low + self.o[1] else {}), **({'turn': round(float(self.a + turn), 4)} if self.a + turn else {}), **({'ramp': True} if ramp else {})})

    def pitch(self, x, z, w, d, low, top, eave, half=0., round_=False, turn=0.):
        p = self.o + Y(self.a) @ A(x, 0, z)
        y = self.o[1]
        self.solid.append({'roof': [round(float(v), 3) for v in (p[0], p[2], w, d)], 'top': round(float(top + y), 3), 'low': round(float(low + y), 3), 'eave': round(float(eave + y), 3), 'half': round(float(half), 3), **({'turn': round(float(self.a + turn), 4)} if self.a + turn else {}), **({'round': True} if round_ else {})})

    def lamp(self, x, y, z):
        p = self.o + Y(self.a) @ A(x, y, z)
        self.lamps.append([round(float(v), 2) for v in p])


# ---------- 屋顶 ----------
def _sheet(p, cols, rows, fn, flip=False):
    """fn(i, j) 给位置和贴图坐标。"""
    g = [[fn(i, j) for i in cols] for j in rows]
    for a, b in zip(g, g[1:]):
        for k in range(len(cols) - 1):
            q = [a[k], a[k + 1], b[k + 1], b[k]]
            if math.dist(q[2][0], q[3][0]) < 1e-5:
                q = q[:3]
            if flip:
                q = q[::-1]
            p.face([v[0] for v in q], [v[1] for v in q])


def _ends(n):
    u = np.linspace(-1, 1, n + 1)
    return np.sign(u) * (1 - (1 - np.abs(u)) ** 1.7)


def _rope(S, paint, pts, r=.16, color=None):
    """顺着一串点拉一条脊。"""
    b = Part()
    prof = [(1, -.4), (0, 1.7), (-1, -.4)] if S.far else [(1, -.4), (.7, 1.5), (-.7, 1.5), (-1, -.4)]
    m = len(prof)
    if S.far:
        pts = [pts[0], pts[-1]] if len(pts) < 3 else [pts[0], pts[len(pts) // 2], pts[-1]]
    run = 0
    rows = []
    for i, q in enumerate(pts):
        way = np.array(pts[min(i + 1, len(pts) - 1)]) - np.array(pts[max(i - 1, 0)])
        side = np.cross(way, (0, 1, 0))
        side = side / (np.linalg.norm(side) or 1)
        rows.append([np.array(q) + side * a * r + A(0, c * r, 0) for a, c in prof])
    for a, c in zip(rows, rows[1:]):
        l = np.linalg.norm(c[0] - a[0])
        for k in range(m - 1):
            b.quad(a[k + 1], a[k], c[k], c[k + 1], [(k * .1 + .1, run), (k * .1, run), (k * .1, run + l), (k * .1 + .1, run + l)])
        run += l
    b.face([rows[0][k] for k in range(m)], [(.1 * k, 0) for k in range(m)])
    if paint == 'gold':
        b.t = [(.0625 + .007 * math.sin(u * 9), .062 + .035 * math.sin(v * 9)) for u, v in b.t]
    S.put(paint, b, color=color)


def beast(S, kind, faces):
    def build():
        ob = {'hip': lambda: hipbeast(), 'sit': lambda: runner('sit')}[kind]() if kind != 'end' else ending(S.era)
        return part_of(thin(ob, faces))
    return once((kind, S.era, faces), build)


def _plain(part):
    p = Part()
    p.v, p.f = part.v, part.f
    p.t = [(.0625 + .007 * math.sin(u * 9), .062 + .035 * math.sin(v * 9)) for u, v in part.t]
    return p


def roof(S, w, d, h, kind='hip', tile='tile', color=None, trim='ridge', tcolor=None, over=2., gable=.44, lanes=None, ends=True, solid=True, k=None, finial=True, lite=False):
    """屋顶：w、d 连出檐，y=0 是檐口。kind：hip 庑殿，xie 歇山，tent 攒尖。over 是出檐（画檐底、椽子用）。"""
    lift, dip = LOOK[S.era]
    L = min(1.25, min(w, d) * .058) * lift
    far = S.far
    k = k or min(1., max(.45, h / 3.2))
    t1 = {'xie': gable}.get(kind, 1.)
    R = {'hip': max(w * .04, w / 2 - d / 2 * .86), 'xie': w / 2 - d / 2 * gable, 'tent': .03}[kind]
    half = lambda t: w / 2 + (R - w / 2) * min(1., t / t1)
    up = lambda t: h * (t * (1 - dip) + t * t * dip)
    y = lambda t, s: up(t) + L * abs(s) ** 6 * max(0., 1 - t / t1) ** 2
    front = lambda s, t, a=0.: (s * half(t), y(t, s) + a, d / 2 * (1 - t))
    side = lambda s, t, a=0.: (half(t), y(t, s) + a, -s * d / 2 * (1 - t))
    slope = math.hypot(d / 2, h)
    T = Part()
    cols = _ends(4 if far else 10)
    rows = sorted({*np.linspace(0, 1, 3 if far else 5), t1})
    srows = [t for t in rows if t <= t1 + 1e-6]
    for f in (0., math.pi):
        p = Part()
        _sheet(p, cols, rows, lambda s, t: (front(s, t), (s * half(t) / TILE, t * slope / TILE)))
        _sheet(p, _ends(4 if far else 8), srows, lambda s, t: (side(s, t), (-s * d / 2 * (1 - t) / TILE, t * slope / TILE)))
        T.add(p, Y(f))
    S.put(tile, T, color=color)
    # 檐口：木连檐退在瓦头里面，瓦当和滴水才挂得到最外头
    E = Part()
    back = 0. if far else .09
    for f in (0., math.pi):
        p = Part()
        for fn, n, out in ((front, cols, A(0, 0, back)), (side, _ends(4 if far else 8), A(back, 0, 0))):
            tuck = lambda s, a: tuple(np.array(fn(s, 0, a)) - out)
            for a, b in zip(n, n[1:]):
                p.quad(tuck(a, -.16), tuck(b, -.16), tuck(b, -.004), tuck(a, -.004))
        E.add(p, Y(f))
    S.put(trim if far else 'dark', _plain(E) if far and trim == 'gold' else E, color=tcolor if far else None)
    # 檐底
    U = Part()
    for f in (0., math.pi):
        p = Part()
        for fn, n, (hw, hd), out in ((front, cols, (w / 2 - over, d / 2 - over), A(0, 0, back)), (side, _ends(4 if far else 8), (w / 2 - over, d / 2 - over), A(back, 0, 0))):
            tuck = lambda s, a: tuple(np.array(fn(s, 0, a)) - out)
            inn = (lambda s: (s * hw, .02, hd)) if fn is front else (lambda s: (hw, .02, -s * hd))
            for a, b in zip(n, n[1:]):
                p.quad(inn(a), inn(b), tuck(b, -.15), tuck(a, -.15))
        U.add(p, Y(f))
    S.put('dark', U)
    if not far:
        lane = Part()
        rib = [(-.07, -.01), (0, .07), (.07, -.01)]
        lanes = True if lanes is None else lanes
        step = .4 if lite else .3
        for f in (0., math.pi):
            for fn, long, tops in ((front, w, 1.), (side, d, t1)):
                q = Part()
                n = int(long / step)
                for i in range(n):
                    x = (i + .5 - n / 2) * step
                    # 这一垄能到多高
                    if fn is front:
                        most = 1. if abs(x) <= R else t1 * (w / 2 - abs(x)) / max(1e-6, w / 2 - R)
                        P = lambda dx, t, a: (x + dx, y(t, min(1, abs(x) / half(t))) + a, d / 2 * (1 - t))
                    else:
                        most = min(t1, 1 - abs(x) / (d / 2))
                        P = lambda dx, t, a: (half(t), y(t, min(1, abs(x) / max(1e-6, d / 2 * (1 - t)))) + a, -(x + dx))
                    most = min(most, 1)
                    if most < .03:
                        continue
                    if lanes:
                        m = 1 if most * slope < 2.6 else 2 if slope < 9 else 3
                        for j in range(m):
                            a, b = most * j / m, most * (j + 1) / m
                            for (x0, y0), (x1, y1) in zip(rib, rib[1:]):
                                q.quad(P(x0, a, y0), P(x1, a, y1), P(x1, b, y1), P(x0, b, y0), [((x + dx + step / 2) / TILE, t * slope / TILE) for dx, t in ((x0, a), (x1, a), (x1, b), (x0, b))])
                    c = np.array(P(0, 0, -.022))
                    n0 = A(0, 0, 1) if fn is front else A(1, 0, 0)
                    sd = A(1, 0, 0) if fn is front else A(0, 0, -1)
                    ring = [c + sd * math.sin(z) * .078 + A(0, math.cos(z) * .078, 0) + n0 * .04 for z in np.linspace(0, -2 * math.pi, 6)[:-1]]
                    q.face(ring, [(.0625 + .01 * r, .06) for r in range(5)])
                    g = c + sd * step / 2
                    q.face([g - sd * .08 + A(0, -.02, 0), g + A(0, -.13, 0) - n0 * .0, g + sd * .08 + A(0, -.02, 0)], [(.10, .02), (.12, .06), (.14, .02)])
                lane.add(q, Y(f))
        S.put(tile, lane, color=color)
        raf = Part()
        for f in () if lite else (0., math.pi):
            for fn, long, wall in ((front, w, w / 2 - over), (side, d, d / 2 - over)):
                n = int(long / .56)
                for i in range(n):
                    x = (i + .5 - n / 2) * long / n
                    s = x / (long / 2)
                    out = np.array(fn(s, 0, -.17))
                    n0 = A(0, 0, 1) if fn is front else A(1, 0, 0)
                    q = out - n0 * .10
                    # 靠近檐角的，里头那端收到角柱边上
                    back = min(over - .1, (long / 2 - abs(x)) + .3)
                    e = q - n0 * back + A(0, -(out[1] + .17) * back / over + .06, 0)
                    raf.beam(e, q, .11, .11, skip='bf')
        S.put('wood' if S.era != 'ming' else 'dou', raf)
    # 脊
    K = lambda a: (a[0], a[1] + .06, a[2])
    n = 3 if far else 5
    for sx in (1, -1):
        for sz in (1, -1):
            G = lambda q: (sx * q[0], q[1] + .05, sz * q[2])
            pts = [G(front(1, t)) for t in np.linspace(0.0 if kind != 'none' else 0, t1 if kind == 'xie' else .985, n)]
            _rope(S, trim, pts, .15 * k + .02, tcolor)
            if kind == 'xie':
                _rope(S, trim, [G((R - .05, up(t), d / 2 * (1 - t))) for t in np.linspace(t1 * .92, 1, 4)], .15 * k + .02, tcolor)
            if not far and ends and not (lite and S.era == 'song') and S.era in ('song', 'ming'):
                a, b = np.array(pts[0]), np.array(pts[1])
                way = math.atan2(sx, sz)
                S.put(trim, _plain(beast(S, 'hip', 70)) if trim == 'gold' else beast(S, 'hip', 70), a + (b - a) * (1.35 if S.era == 'ming' else .25) + A(0, .12 * k, 0), way, (k, k, k), tcolor)
                if S.era == 'ming':
                    for i in range(3):
                        S.put(trim, _plain(beast(S, 'sit', 40)) if trim == 'gold' else beast(S, 'sit', 40), a + (b - a) * (.12 + i * .36) + A(0, .16 * k, 0), way, (.9 * k,) * 3, tcolor)
    if kind == 'xie':
        gx = R - .32
        yb = up(t1) - .05
        zb = d / 2 * (1 - t1)
        ts = np.linspace(t1, 1, 3 if far else 5)
        ring = [(-d / 2 * (1 - t), up(t) - .10) for t in ts] + [(d / 2 * (1 - t), up(t) - .10) for t in ts[::-1][1:]]
        for s in (1, -1):
            g = Part()
            g.face([(gx, b, -a) for a, b in ring[::-1]], [(a, b) for a, b in ring[::-1]])
            S.put('redwall' if S.era == 'ming' else 'white', g, turn=0 if s > 0 else math.pi)
            if not far:
                bo = Part()
                for f in (1, -1):
                    for a, b in zip(ts, ts[1:]):
                        bo.beam((R - .02, up(a) - .22, f * d / 2 * (1 - a)), (R - .02, up(b) - .22, f * d / 2 * (1 - b)), .08, .36, skip='tb')
                bo.box(.08, .9 * k, .42 * k, (R - .02, h - 1.25 * k, 0), bottom=(1, .3))
                S.put('wood', bo, turn=0 if s > 0 else math.pi)
            _rope(S, trim, [(s * (R - .1), yb + .1, zb), (s * (R - .1), yb + .1, -zb)], .12 * k + .02, tcolor)
    if kind != 'tent':
        r = ridge(S.era, far)
        S.put(trim, _plain(r) if trim == 'gold' else r, (0, h - .1 * k, 0), None, (2 * R + .1, 1.05 * k, k), tcolor)
        if ends:
            b = once('hornfar', lambda: Part().slab([(-.45, 0), (.4, 0), (.42, .9), (.05, 1.5), (-.1, .8)], .3)) if far else beast(S, 'end', 260 if k > .9 else 120)
            for s in (1, -1):
                S.put(trim, _plain(b) if trim == 'gold' else b, (s * (R - .1), h, 0), None, (s * k, k, k), tcolor)
    elif finial:
        prof = [(.42, 0), (.46, .10), (.22, .24), (.18, .42), (.44, .62), (.50, .86), (.36, 1.10), (.12, 1.28), (0, 1.5)]
        S.put('gold', _plain(Part().lathe(prof[::2] if far else prof, 6 if far else 14)), (0, h - .12, 0), None, (1.2 * k,) * 3)
    if solid:
        S.pitch(0, 0, w, d, -.15, h, 0, R if kind != 'xie' else w / 2 - d / 2 * .7)
    return h


def skirt(S, w, d, inn, h, tile='tile', color=None, trim='ridge', tcolor=None, over=1.6, solid=True, lite=False):
    """下檐：绕着墙一圈的坡，里口贴墙（inn 是里口往里收多少），y=0 是檐口。"""
    lift, dip = LOOK[S.era]
    L = min(1.1, min(w, d) * .05) * lift
    far = S.far
    y = lambda t, s: h * (t * (1 - dip * .6) + t * t * dip * .6) + L * abs(s) ** 6 * (1 - t) ** 2
    G = {0: (w, d), 1: (d, w), 2: (w, d), 3: (d, w)}
    T, E, U, lane, raf = Part(), Part(), Part(), Part(), Part()
    slope = math.hypot(inn, h)
    for q in range(4):
        a, b = G[q]
        P = lambda s, t, up=0.: (s * (a / 2 - inn * t), y(t, s) + up, b / 2 - inn * t)
        cols = _ends(4 if far else 8)
        p, e, u, r, l = Part(), Part(), Part(), Part(), Part()
        _sheet(p, cols, (0, 1) if far else (0, .5, 1), lambda s, t: (P(s, t), (s * (a / 2 - inn * t) / TILE, t * slope / TILE)))
        wi = lambda s: (s * (a / 2 - over), .02, b / 2 - over)
        for i, j in zip(cols, cols[1:]):
            tuck = lambda s, up: tuple(np.array(P(s, 0, up)) - A(0, 0, 0 if far else .09))
            e.quad(tuck(i, -.14), tuck(j, -.14), tuck(j, -.004), tuck(i, -.004))
            u.quad(wi(i), wi(j), tuck(j, -.13), tuck(i, -.13))
        if not far:
            g = .4 if lite else .3
            n = int(a / g)
            for i in range(n):
                x = (i + .5 - n / 2) * g
                most = min(1, (a / 2 - abs(x)) / inn)
                if most < .08:
                    continue
                X = lambda dx, t, up: (x + dx, y(t, min(1, abs(x) / (a / 2 - inn * t))) + up, b / 2 - inn * t)
                rib = [(-.07, -.01), (0, .07), (.07, -.01)]
                for m0, m1 in ((0, most),) if slope < 4 else ((0, most / 2), (most / 2, most)):
                    for (x0, y0), (x1, y1) in zip(rib, rib[1:]):
                        l.quad(X(x0, m0, y0), X(x1, m0, y1), X(x1, m1, y1), X(x0, m1, y0), [((x + dx + .15) / TILE, t * slope / TILE) for dx, t in ((x0, m0), (x1, m0), (x1, m1), (x0, m1))])
                c = np.array(X(0, 0, -.022)) + A(0, 0, .04)
                l.face([c + A(math.sin(z) * .078, math.cos(z) * .078, 0) for z in np.linspace(0, -2 * math.pi, 6)[:-1]], [(.0625 + .01 * k, .06) for k in range(5)])
            n = int(a / .56)
            for i in range(0 if lite else n):
                x = (i + .5 - n / 2) * a / n
                out = np.array(P(x / (a / 2), 0, -.16)) - A(0, 0, .1)
                back = min(over - .1, a / 2 - abs(x) + .3)
                r.beam(out - A(0, 0, back) + A(0, -(out[1] + .16) * back / over + .06, 0), out, .11, .11, skip='bf')
        for whole, one in ((T, p), (E, e), (U, u), (lane, l), (raf, r)):
            whole.add(one, Y(q * math.pi / 2))
    S.put(tile, T, color=color).put(trim if far else 'dark', _plain(E) if far and trim == 'gold' else E, color=tcolor if far else None).put('dark', U)
    if not far:
        S.put(tile, lane, color=color).put('wood' if S.era != 'ming' else 'dou', raf)
    for sx in (1, -1):
        for sz in (1, -1):
            _rope(S, trim, [(sx * (w / 2 - inn * t), y(t, 1) + .04, sz * (d / 2 - inn * t)) for t in np.linspace(0, 1, 2 if far else 4)], .14, tcolor)
    for f in (0, 1, 2, 3):  # 贴墙一圈围脊
        a, b = G[f]
        S.box(trim, a - 2 * inn + .3, .32, .24, Y(f * math.pi / 2) @ A(0, h - .05, b / 2 - inn), f * math.pi / 2, tcolor)
    if solid:
        S.pitch(0, 0, w, d, -.15, h, 0, w / 2 - inn)
    return h


# ---------- 殿身 ----------
UV = {'window': 0, 'door': 1, 'open': 2, 'plain': 3}


def leaves(kind, era):
    """贴在墙前面的窗、门框，直墙和圆墙共用一份。"""
    return once((kind, era), lambda: window(era, True, True) if kind == 'window' else doorframe(era, True))


def walls(S, w, d, h, nx, nz, front='wdw', back='w', side='p', columns=True, frames=True, r=1., lintels=True):
    """四面墙：nx、nz 是几间。front 写成一串：中间一间 d 门、其余 w 窗；字母 w d p o。"""
    kinds = {'w': 'window', 'd': 'door', 'p': 'plain', 'o': 'open'}
    skin, frame = Part(), Part()
    F = {k: leaves(k, S.era) for k in ('window', 'door')}
    for q, (long, off, n, code) in enumerate(((w, d / 2, nx, front), (d, w / 2, nz, side), (w, d / 2, nx, back), (d, w / 2, nz, side))):
        p = Part()
        for i in range(n):
            mid = (n - 1) / 2
            far = abs(i - mid)
            code1 = code if len(code) == 1 else code[1] if far < (1.5 if n > 7 else .75) else code[0]
            kind = kinds[code1]
            x0, x1 = -long / 2 + long * i / n, -long / 2 + long * (i + 1) / n
            u = UV[kind] / 4
            p.quad((x0, 0, off), (x1, 0, off), (x1, h, off), (x0, h, off), [(u + .001, 0), (u + .249, 0), (u + .249, 1), (u + .001, 1)])
            if frames and not S.far and kind in F:
                frame.add(F[kind], Y(q * math.pi / 2), Y(q * math.pi / 2) @ A((x0 + x1) / 2, 0, off), (long / n, h, 1))
        skin.add(p, Y(q * math.pi / 2))
    S.put('red', skin)
    if not S.far:
        S.put('wood', frame)
        if columns:
            pillars(S, w, d, h, nx, nz, r)
        if lintels:
            for q, (long, off) in enumerate(((w, d / 2), (d, w / 2)) * 2):
                S.box('timber' if vivid(S) else 'dou' if S.era == 'ming' else 'wood', long + .3, .30, .24, Y(q * math.pi / 2) @ A(0, h - .3, off + .04), q * math.pi / 2, *([0x4a7488] if vivid(S) else []))


def pillars(S, w, d, h, nx, nz, r=1., foot=True):
    c = once('pillar', lambda: Part().lathe([(.23, 0), (.195, 1)], 8))
    for i in range(nx + 1):
        for j in range(nz + 1):
            if i in (0, nx) or j in (0, nz):
                at = (-w / 2 + w * i / nx, 0, -d / 2 + d * j / nz)
                if S.far:
                    S.box('wood', .4 * r, h, .4 * r, at, skip='tb')
                    continue
                S.put('wood', c, at, scale=(r, h, r))
                if foot:
                    S.box('stone', .8 * r, .1, .8 * r, at)


def vivid(S):
    """这座是不是画了彩画：宋代宫阙的青绿彩画（《营造法式》卷十四彩画作有碾玉装、青绿叠晕棱间装）。"""
    return S.era == 'song' and getattr(S, 'painted', False)


def lantern(S, x, y, z, r=.24):
    """纱灯笼：圆鼓鼓的，一道道竹骨，上下黑漆口，底下一把穗子。y 是灯底。"""
    n = 8 if S.far else 20
    ribs = lambda a, i: 1 if S.far else 1 - .035 * (1 - abs(math.cos(a * 5)))
    S.put('lamp', Part().lathe([(.42 * r, .05), (.80 * r, .10), (r, .21), (r, .35), (.80 * r, .46), (.42 * r, .51)], n, wob=ribs), (x, y, z), color=0xc9582c)
    if not S.far:
        cap = Part().lathe([(.46 * r, .50), (.46 * r, .56), (0, .57)], 10).lathe([(0, 0), (.46 * r, .01), (.46 * r, .06)], 10).box(.012, .3, .012, (0, .56, 0), skip='tb').box(.05, .22, .05, (0, -.22, 0), skip='t', top=.5)
        S.put('dark', cap, (x, y, z))


def cluster_lite(era):
    p = Part()
    p.box(.42, .20, .36, (0, 0, .08), None, 'tkb', bottom=(.7, .7))
    p.box(1.0, .18, .16, (0, .24, .12), None, 'tk', bottom=(.7, 1))
    p.box(.17, .5, .8, (0, .28, .3), None, 'tk', bottom=(1, .45))
    p.box(1.25, .15, .16, (0, .82, .6), None, 'tk')
    return p


def dougong(S, w, d, y, nx, nz, between=None, size=None, lite=False):
    """檐下一圈斗拱，返回一共多高。"""
    k, high = SET[S.era]
    k, high = (k * size, high * size) if size else (k, high)
    S.box('white' if vivid(S) else 'dou' if S.era == 'ming' else 'wood', w - .1, high, d - .1, (0, y, 0), skip='tb')
    if S.far:
        return high
    b = once('doulite', lambda: cluster_lite(S.era)) if lite else once(('dou', S.era), lambda: cluster(S.era))
    between = {'tang': 0, 'song': 1, 'ming': 2}[S.era] if between is None else between
    for q, (long, off, n) in enumerate(((w, d / 2, nx), (d, w / 2, nz)) * 2):
        m = n * (between + 1)
        for i in range(m + 1):
            x = -long / 2 + long * i / m
            S.put('timber' if vivid(S) else 'dou', b, Y(q * math.pi / 2) @ A(x, y, off), q * math.pi / 2, (k, k, k), *([(0x5b8f72, 0x4f7f9a)[i % 2]] if vivid(S) else []))
    return high


def hall(S, w, d, h, nx, nz, kind='hip', rise=None, over=2., tiers=1, porch=0., porch_h=None, y=0., front='wd', back='w', side='p', tile='tile', color=None, trim='ridge', tcolor=None, lanes=None, dou=None, between=None, shell=True, band=1.3, gable=.44, columns=True, ends=True, lower=None, lite=False):
    """一座殿：墙、柱、斗拱、屋顶。porch 是外面一圈廊子（副阶）多宽。tiers=2 是重檐。返回屋脊多高。lower 是下檐用的料子 (tile, color)。"""
    low_tile, low_color = lower or (tile, color)
    with S.at(0, y, 0):
        skin = dict(tile=tile, color=color, trim=trim, tcolor=tcolor, lite=lite)
        skin_low = dict(tile=low_tile, color=low_color, trim=trim, tcolor=tcolor, lite=lite)
        walls(S, w, d, h, nx, nz, front, back, side, columns)
        top = h
        S.block(0, 0, w + .3, d + .3, h + .5)
        if porch:
            ph = porch_h or h * .78
            pillars(S, w + porch * 2, d + porch * 2, ph, nx + 2, nz + 2)
            for q, (long, off) in enumerate(((w + porch * 2, d / 2 + porch), (d + porch * 2, w / 2 + porch)) * 2):
                S.box('wood', long + .3, .30, .22, Y(q * math.pi / 2) @ A(0, ph - .3, off), q * math.pi / 2)
            with S.at(0, 0, 0):
                hh = dougong(S, w + porch * 2, d + porch * 2, ph, nx + 2, nz + 2, between, dou or .8, lite)
            o = over * .85
            with S.at(0, ph + hh, 0):
                skirt(S, w + 2 * (porch + o), d + 2 * (porch + o), porch + o, (porch + o) * .5, over=o, **skin_low)
            base_h = ph + hh + (porch + o) * .5
            S.box('dou' if S.era == 'ming' else 'white', w, max(.1, base_h + band - h), d, (0, h, 0), skip='tb')
            top = max(h, base_h + band * .55)
        elif tiers == 2:
            hh = dougong(S, w, d, h, nx, nz, between, dou, lite)
            o = over
            with S.at(0, h + hh, 0):
                skirt(S, w + 2 * o, d + 2 * o, o + .9, (o + .9) * .52, over=o, **skin_low)
            w, d = w - 1.8, d - 1.8
            b0 = h + hh + (o + .9) * .52
            S.box('wood', w, band, d, (0, b0 - .1, 0), skip='tb')
            top = b0 + band * .8
        hh = dougong(S, w, d, top, nx, nz, between, dou, lite)
        W, D = w + 2 * over, d + 2 * over
        r = rise or D * RISE[S.era]
        S.block(0, 0, w, d, top + hh, h)
        with S.at(0, top + hh, 0):
            roof(S, W, D, r, kind, over=over, lanes=lanes, gable=gable, ends=ends, **skin)
    return y + top + hh + r


# ---------- 台基、踏步、栏杆 ----------
def rail(S, a, b, y, paint='stone', gap=1.9, kind='stone', color=None, solid=True, high=1.):
    """一道栏杆，从 a 到 b（x, z）。kind：stone 石栏板，wood 木勾栏。"""
    a, b = np.array(a, float), np.array(b, float)
    long = math.dist(a, b)
    if long < .3:
        return
    way = -math.atan2(b[1] - a[1], b[0] - a[0])
    mid = (a + b) / 2
    if solid:
        S.block(mid[0], mid[1], long, .16, y + 1.05, y, way)
    if S.far:
        S.box(paint, long, .85, .12, (mid[0], y, mid[1]), way, color, skip='blr')
        return
    n = max(1, round(long / gap))
    if kind == 'stone':
        post = once('post', lambda: Part().box(.20, .95, .20, skip='bt').box(.23, .26, .23, (0, .97, 0), skip='', top=.6))
        panel = once('panel', lambda: Part().box(1, .48, .12, (0, .06, 0), skip='blr').box(1, .12, .16, (0, .76, 0), skip='lr').box(.12, .22, .09, (0, .54, 0), skip='tblr'))
    else:
        post = once('wpost', lambda: Part().box(.12, 1.06, .12, skip='b'))
        panel = once('wpanel', lambda: Part().box(1, .09, .10, (0, .90, 0), skip='lr').box(1, .06, .07, (0, .56, 0), skip='lrb').box(1, .40, .04, (0, .08, 0), skip='lrb'))
    for i in range(n + 1):
        q = a + (b - a) * i / n
        S.put(paint, post, (q[0], y, q[1]), way, (1, high, 1), color)
    for i in range(n):
        q = a + (b - a) * (i + .5) / n
        S.put(paint, panel, (q[0], y, q[1]), way, (long / n - .12, high, 1), color)


def stairs(S, x, z, wide, high, run, low=0., turn=0., cheeks=True, paint='stone', color=None, n=None):
    """踏步：上头接在 (x, z)，朝 turn（0 朝南）往外下，能走。"""
    n = 2 if S.far else n or max(2, min(46, round(high / .19)))
    p = Part()
    if S.far:
        p.face([(-wide / 2, 0, run), (wide / 2, 0, run), (wide / 2, high, 0), (-wide / 2, high, 0)], [(0, 0), (wide, 0), (wide, run), (0, run)])
    else:
        for i in range(n):
            h = high * (n - i) / n
            z0, z1 = run * i / n, run * (i + 1) / n
            p.quad((-wide / 2, h, z1), (wide / 2, h, z1), (wide / 2, h, z0), (-wide / 2, h, z0))
            p.quad((-wide / 2, h - high / n, z1), (wide / 2, h - high / n, z1), (wide / 2, h, z1), (-wide / 2, h, z1))
    for s in (1, -1):
        e = s * (wide / 2 + .2)
        q = [(e - .22, 0, run + .2), (e + .22, 0, run + .2), (e + .22, high + .08, 0), (e - .22, high + .08, 0)] if cheeks else None
        if q:
            p.face(q, [(0, 0), (.4, 0), (.4, run), (0, run)])
        o = s * (wide / 2 + (.42 if cheeks else 0))
        tri = [(o, 0, run + .2), (o, 0, 0), (o, high + .08, 0)]
        p.face(tri if s > 0 else tri[::-1], [(0, 0), (run, 0), (run, high)])
        if cheeks and not S.far:
            i = s * (wide / 2 - .02)
            tri = [(i, 0, run + .2), (i, 0, 0), (i, high + .08, 0)]
            p.face(tri[::-1] if s > 0 else tri, [(0, 0), (run, 0), (run, high)])
    S.put(paint, p, (x, low, z), turn, color=color)
    c = A(x, 0, z) + Y(turn) @ A(0, 0, run / 2)
    S.block(c[0], c[2], wide + (.8 if cheeks else 0), run, low + high, low, turn, True)


def base(S, w, d, h, y=0., style=None, rails=False, gaps=(), paint='stone', solid=True, inset=.25, gap=1.9, rcolor=None, color=None, rkind='stone', rpaint=None):
    """台基：四边石作；gaps 是栏杆开口 (哪边 s/n/e/w, 中心, 宽)。"""
    style = style or {'tang': 'tang', 'song': 'xumi', 'ming': 'xumi'}.get(S.era, 'plain')
    S.box(paint, w - .02, h, d - .02, (0, y, 0), color=color)
    if not S.far and paint == 'stone':
        e = once(('plinth', style), lambda: plinth(style, True) if style == 'tang' else plinth(style))
        for q, (long, off) in enumerate(((w, d / 2), (d, w / 2)) * 2):
            S.put('stone', e, Y(q * math.pi / 2) @ A(0, y, off), q * math.pi / 2, (long, h, 1), color)
            S.box('stone', .22, h - .02, .22, Y(q * math.pi / 2) @ A(long / 2 - .08, y, off - .08), color=color)
            if style == 'tang':
                n = max(1, round(long / 2.4))
                for i in range(n):
                    S.box('stone', .18, h * .62, .06, Y(q * math.pi / 2) @ A(-long / 2 + (i + .5) * long / n, y + h * .18, off + .03), q * math.pi / 2, color, skip='tbk')
    S.box(paint, w + .16, .07, d + .16, (0, y + h - .066, 0), color=color, skip='')
    if solid:
        S.block(0, 0, w + .1, d + .1, y + h, y)
    if rails:
        for side, (long, off) in zip('senw', ((w, d / 2), (d, w / 2), (w, d / 2), (d, w / 2))):
            t = 'senw'.index(side) * math.pi / 2
            cuts = sorted((c - g / 2, c + g / 2) for s, c, g in gaps if s == side)
            at = -long / 2 + inset
            for a, b in [*cuts, (long / 2 - inset, None)]:
                p, q = Y(t) @ A(at, 0, off - inset), Y(t) @ A(a, 0, off - inset)
                if a - at > .5:
                    rail(S, (p[0], p[2]), (q[0], q[2]), y + h, rpaint or 'stone', gap, rkind, rcolor)
                at = b


def tower(S, w, d, storeys, nx, nz, kind='xie', y=0., over=1.8, tile='tile', color=None, trim='ridge', tcolor=None, shrink=.6, deck=1.1, first='wd', upper='w', rkind='wood', rise=None, tiers_top=1, gable=.44, lanes=None, dou=.7, lite=False, frames=True, between=None, flank='p'):
    """几层的木楼：每层墙、斗拱、腰檐、平坐栏杆，顶上一个屋顶。storeys 是每层墙高。"""
    skin = dict(tile=tile, color=color, trim=trim, tcolor=tcolor, lite=lite)
    with S.at(0, y, 0):
        z = 0.
        for i, h in enumerate(storeys):
            last = i == len(storeys) - 1
            with S.at(0, z, 0):
                walls(S, w, d, h, nx, nz, first if i == 0 else upper, first if i == 0 else upper, 'w' if i else flank, r=.85, frames=frames)
                S.block(0, 0, w + .2, d + .2, h + .6)
                hh = dougong(S, w, d, h, nx, nz, between, dou, lite)
                if last:
                    with S.at(0, h + hh, 0):
                        D = d + 2 * over
                        r = rise or D * RISE[S.era]
                        roof(S, w + 2 * over, D, r, kind, over=over, gable=gable, lanes=lanes, **skin)
                    z += h + hh + r
                    break
                o = over * .85
                with S.at(0, h + hh, 0):
                    skirt(S, w + 2 * o, d + 2 * o, o + shrink - .1, (o + shrink) * .45, over=o, **skin)
                top = h + hh + (o + shrink) * .45
                w, d = w - 2 * shrink, d - 2 * shrink
                # 平坐：挑出一圈楼板，外面朱栏
                S.box('wood', w + deck * 1.2, .5, d + deck * 1.2, (0, top - .1, 0), skip='tb')
                S.box('dark', w + deck * 2, .16, d + deck * 2, (0, top + .4, 0), skip='')
                S.block(0, 0, w + deck * 2, d + deck * 2, top + .56, top - .1)
                a, b = w / 2 + deck - .12, d / 2 + deck - .12
                for p, q in (((-a, b), (a, b)), ((a, b), (a, -b)), ((a, -b), (-a, -b)), ((-a, -b), (-a, b))):
                    rail(S, p, q, top + .56, 'wood', 2.3 if lite else 1.6, rkind)
                z += top + .56
    return y + z


# ---------- 圆的、多边的 ----------
def ring_walls(S, r, n, h, code='w', doors=(0,), r_col=.9, y=0., cols=0.):
    """n 边的一圈墙。r 是角到中心。0 号边朝南。"""
    half, off = r * math.sin(math.pi / n), r * math.cos(math.pi / n)
    skin, frame = Part(), Part()
    W = leaves('window', S.era)
    kinds = {'w': 'window', 'd': 'door', 'p': 'plain'}
    for i in range(n):
        kind = 'door' if i in doors else kinds[code]
        u = UV[kind] / 4
        p = Part().quad((-half, 0, off), (half, 0, off), (half, h, off), (-half, h, off), [(u + .001, 0), (u + .249, 0), (u + .249, 1), (u + .001, 1)])
        a = 2 * math.pi * i / n
        skin.add(p, Y(a), (0, y, 0))
        if not S.far and kind == 'window':
            frame.add(W, Y(a), Y(a) @ A(0, y, off), (half * 2, h, 1))
        if not S.far:
            c = once('pillar', lambda: Part().lathe([(.23, 0), (.195, 1)], 8))
            if cols is not None:
                S.put('wood', c, Y(a + math.pi / n) @ A(0, y, r), scale=(r_col, cols or h, r_col))
            S.box('dou' if S.era == 'ming' else 'wood', half * 2 + .1, .3, .22, Y(a) @ A(0, y + h - .3, off + .04), a)
    S.put('red', skin)
    if not S.far:
        S.put('wood', frame)


def ring_block(S, r, top, low=0., n=8):
    """圆台能踩的范围：几块转着叠的长方形凑成 2n 边形。"""
    k = n * 2
    for i in range(n):
        S.block(0, 0, 2 * r * math.cos(math.pi / k), 2 * r * math.sin(math.pi / k), top, low, math.pi * i / n)


def ring_dou(S, r, y, n, size=None, between=0):
    k, high = SET[S.era]
    k, high = (k * size, high * size) if size else (k, high)
    S.put('dou' if S.era == 'ming' else 'wood', Part().lathe([(r - .05, 0), (r - .05, high)], 12 if S.far else max(n, 24)), (0, y, 0))
    if S.far:
        return high
    b = once(('dou', S.era), lambda: cluster(S.era))
    m = n * (between + 1)
    for i in range(m):
        a = 2 * math.pi * (i + .5) / m
        S.put('dou', b, Y(a) @ A(0, y, r), a, (k, k, k))
    return high


def round_roof(S, r, r_in, h, tile='pot', color=None, trim='pot', tcolor=None, over=1.6, seg=48, raft=.62, ribs=None, bend=None, solid=True):
    """圆屋面：檐口半径 r，里口半径 r_in（0 是攒尖），y=0 是檐口。"""
    dip = bend if bend is not None else LOOK[S.era][1]
    seg = 20 if S.far else seg
    up = lambda t: h * (t * (1 - dip) + t * t * dip)
    ts = np.linspace(0, 1, 3 if S.far else 6)
    S.put(tile, Part().lathe([(r + (r_in - r) * t, up(t)) for t in ts], seg), color=color)
    S.put(trim, Part().lathe([(r, -.18), (r, 0)], seg), color=tcolor)
    S.put('dark', _down(r - over, r, seg))
    if not S.far:
        n = ribs or int(2 * math.pi * r / .42)
        L = Part()
        for i in range(n):
            a = 2 * math.pi * i / n
            m = Y(a)
            q = Part()
            most = 1. if i % 2 == 0 or r_in / r > .55 else .55
            tt = np.linspace(0, most, 4 if most == 1 else 3)
            if r_in < 1.2 and i % 4 == 2:
                tt = np.linspace(0, .8, 4)
            for a0, a1 in zip(tt, tt[1:]):
                P = lambda dx, t, y: (dx * (1 - .45 * t), up(t) + y, r + (r_in - r) * t)
                q.quad(P(-.08, a0, 0), P(0, a0, .085), P(0, a1, .085), P(-.08, a1, 0)).quad(P(0, a0, .085), P(.08, a0, 0), P(.08, a1, 0), P(0, a1, .085))
            q.face([(math.sin(z) * .09, math.cos(z) * .09, r + .03) for z in np.linspace(0, -2 * math.pi, 7)[:-1]], [(0, 0)] * 6)
            L.add(q, m)
        S.put(tile, L, color=color)
        R = Part()
        k = int(2 * math.pi * r / raft)
        for i in range(k):
            R.add(Part().beam((0, -.06, r - over), (0, -.24, r - .1), .11, .11, skip='bf'), Y(2 * math.pi * i / k))
        S.put('wood' if S.era != 'ming' else 'dou', R)
    if solid:
        S.pitch(0, 0, 2 * r, 2 * r, -.15, h, 0, max(.1, r_in), True)
    return h


def _down(a, b, seg):
    p = Part()
    for i in range(seg):
        t0, t1 = 2 * math.pi * i / seg, 2 * math.pi * (i + 1) / seg
        q = lambda r, t, y: (math.sin(t) * r, y, math.cos(t) * r)
        p.quad(q(a, t0, .02), q(a, t1, .02), q(b, t1, -.16), q(b, t0, -.16))
    return p


def disc(S, paint, r, y, seg=48, color=None):
    S.put(paint, Part().face([(math.sin(a) * r, y, math.cos(a) * r) for a in np.linspace(0, 2 * math.pi, (20 if S.far else seg) + 1)[:-1]], [(0, 0)] * (20 if S.far else seg)), color=color)


def drum(S, paint, r, h, y=0., seg=48, color=None, solid=8, lip=True):
    """圆台一层：壁、台面、压边。"""
    n = 20 if S.far else seg
    prof = [(r, 0), (r, h)] if S.far or not lip else [(r + .10, 0), (r + .10, h * .16), (r, h * .24), (r, h * .74), (r + .10, h * .84), (r + .10, h)]
    S.put(paint, Part().lathe(prof, n), (0, y, 0), color=color)
    disc(S, paint, prof[-1][0], y + h, seg, color)
    if solid:
        ring_block(S, r, y + h, y, solid)


def ring_rail(S, r, y, gaps=(), n=24, color=None, paint='stone', gap=2.0, kind='stone', solid=True):
    """圆台边上一圈栏杆；gaps 是 (方向, 半宽)：台阶口。"""
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        cut = [(a0, a1)]
        for g, w in gaps:
            e = math.asin(min(1, w / r))
            new = []
            for p, q in cut:
                spans = [(p, q)]
                for l, h in [(g + z - e, g + z + e) for z in (0, 2 * math.pi, -2 * math.pi)]:
                    spans = [x for u, v in spans for x in (((u, min(v, l)), (max(u, h), v)) if h > u and l < v else ((u, v),)) if x[1] - x[0] > .25 / r]
                new += spans
            cut = new
        for p, q in cut:
            rail(S, (math.sin(p) * r, math.cos(p) * r), (math.sin(q) * r, math.cos(q) * r), y, paint, gap, kind, color, solid)


# ---------- 城台、廊子 ----------
def podium(S, w, d, h, y=0., paint='brick', color=None, cap=.3, batter=.985, solid=True, rails='', rkind='stone', rpaint='stone', gap=1.9, rcolor=None, gaps=()):
    """砖包的高台，上头一圈石边。rails 写哪几边有栏杆（s e n w）。"""
    S.box(paint, w, h - cap, d, (0, y, 0), color=color, top=batter)
    S.box('stone', w + .16, cap, d + .16, (0, y + h - cap, 0), skip='')
    if solid:
        S.block(0, 0, w, d, y + h, y)
    for side, (long, off) in zip('senw', ((w, d / 2), (d, w / 2), (w, d / 2), (d, w / 2))):
        if side not in rails:
            continue
        t = 'senw'.index(side) * math.pi / 2
        cuts = sorted((c - g / 2, c + g / 2) for s, c, g in gaps if s == side)
        at = -long / 2 + .15
        for a, b in [*cuts, (long / 2 - .15, None)]:
            p, q = Y(t) @ A(at, 0, off - .15), Y(t) @ A(a, 0, off - .15)
            if a - at > .5:
                rail(S, (p[0], p[2]), (q[0], q[2]), y + h, rpaint, gap, rkind, rcolor)
            at = b


def gallery(S, a, b, y, wide=3.2, h=2.7, y2=None, tile='tile', color=None, trim='ridge', tcolor=None, bay=3., wall=False, rails=True):
    """廊子：两排柱子一条两面坡的顶，从 a 到 b（x, z）；y2 是那一头多高（斜廊）。"""
    y2 = y if y2 is None else y2
    a, b = np.array(a, float), np.array(b, float)
    long = math.dist(a, b)
    n = max(1, round(long / bay))
    turn = -math.atan2(b[1] - a[1], b[0] - a[0])
    mid = (a + b) / 2
    with S.at(mid[0], 0, mid[1], turn):
        lean = lambda x: y + (y2 - y) * (x / long + .5)
        p, w, t, e = Part(), Part(), Part(), Part()
        c = once('pillar', lambda: Part().lathe([(.23, 0), (.195, 1)], 8))
        H, over, hr = h, .8, (wide / 2 + .8) * .55
        for i in range(n + 1):
            x = -long / 2 + long * i / n
            for s in (1, -1):
                if S.far:
                    w.box(.3, H, .3, (x, lean(x), s * wide / 2), skip='tb')
                else:
                    w.add(c, None, (x, lean(x), s * wide / 2), (.65, H, .65))
        x0, x1 = -long / 2 - .3, long / 2 + .3
        for s in (1, -1):
            Q = lambda x, u, up=0.: (x, lean(x) + H + .25 + hr * u + up, s * (wide / 2 + over) * (1 - u))
            q = [Q(x0, 0), Q(x1, 0), Q(x1, 1), Q(x0, 1)]
            sl = math.hypot(wide / 2 + over, hr)
            uv = [(x0 / TILE, 0), (x1 / TILE, 0), (x1 / TILE, sl / TILE), (x0 / TILE, sl / TILE)]
            t.face(q if s > 0 else q[::-1], uv if s > 0 else uv[::-1])
            q = [Q(x0, 0, -.14), Q(x1, 0, -.14), Q(x1, 0), Q(x0, 0)]
            e.face(q if s > 0 else q[::-1], [(0, 0), (1, 0), (1, .1), (0, .1)])
            q = [Q(x0, 0, -.14), Q(x0, .9, -.1), Q(x1, .9, -.1), Q(x1, 0, -.14)]
            p.face(q if s > 0 else q[::-1], [(0, 0), (1, 0), (1, 1), (0, 1)])
            w.beam((x0, lean(x0) + H, s * wide / 2), (x1, lean(x1) + H, s * wide / 2), .2, .3)
        if not S.far:
            step = .4
            k = int((x1 - x0) / step)
            L = Part()
            for i in range(k):
                x = x0 + (i + .5) * (x1 - x0) / k
                for s in (1, -1):
                    Q = lambda dx, u, up: (x + dx * s, lean(x) + H + .25 + hr * u + up, s * (wide / 2 + over) * (1 - u))
                    L.quad(Q(-.07, 0, -.01), Q(0, 0, .07), Q(0, 1, .07), Q(-.07, 1, -.01)).quad(Q(0, 0, .07), Q(.07, 0, -.01), Q(.07, 1, -.01), Q(0, 1, .07))
            S.put(tile, L, color=color)
        S.put(tile, t, color=color).put(trim, _plain(e) if trim == 'gold' else e, color=tcolor).put('dark', p).put('wood', w)
        _rope(S, trim, [(x0, lean(x0) + H + .25 + hr, 0), (x1, lean(x1) + H + .25 + hr, 0)], .16, tcolor)
        if wall:
            for s in (1, -1):
                S.box('white', long, H, .16, (0, y, s * wide / 2), skip='tb')
        for s in (1, -1):
            if rails and abs(y2 - y) < .1:
                rail(S, (-long / 2, s * wide / 2), (long / 2, s * wide / 2), y, 'wood', 1.6, 'wood')


def ramp(S, x, z, wide, high, run, low=0., turn=0., paint='brick', rails=True, rkind='stone'):
    """坡道：上头接在 (x, z)，朝 turn 往外下；两边有栏杆。"""
    with S.at(x, low, z, turn):
        p, q = Part(), Part()
        w = wide / 2
        q.face([(-w, .02, run), (w, .02, run), (w, high, 0), (-w, high, 0)], [(0, 0), (wide, 0), (wide, run), (0, run)])
        for s in (1, -1):
            tri = [(s * w, 0, run), (s * w, 0, 0), (s * w, high, 0)]
            p.face(tri if s > 0 else tri[::-1], [(0, 0), (run, 0), (run, high)])
        S.put(paint, p).put('stone', q)
        S.block(0, run / 2, wide, run, high, 0, 0, True)
        if not S.far:  # 横着一道道防滑的砖棱
            b = Part()
            for i in range(int(run / .8)):
                k = (i + .5) / int(run / .8)
                b.box(wide - .5, .05, .16, (0, high * (1 - k), run * k))
            S.put('stone', b)
        for s in (1, -1):
            e = s * (w - .14)
            if rails:
                r = Part()
                L = lambda k, up: (e, high * (1 - k) + up, run * k)
                n = 1 if S.far else max(2, round(run / 2.2))
                r.beam(L(0, .84), L(1, .84), .16, .14)
                r.beam(L(0, .36), L(1, .36), .10, .5)
                if not S.far:
                    for i in range(n + 1):
                        k = i / n
                        r.box(.22, 1.2, .22, L(k, -.1), skip='b', top=.85)
                S.put('stone', r)
                k = max(1, round(run / 1.5))  # 栏杆一截一截登记，别当成能走的坡
                for i in range(k):
                    t = (i + .5) / k
                    S.block(e, run * t, .16, run / k, high * (1 - t) + 1., max(0., high * (1 - t) - .6))


def gatebody(S, passes, wide, kind='palace', paint='brick', arch=False, color=None, gold=True, rails=True, leaf_color=0x842d21, deep=None):
    """城台：几个能穿过去的门洞，尺寸和通用的宫门（walk-parts.ts 的 gateHouse）一样，马道接得上。返回台面多高。"""
    city = kind == 'city'
    high, D, clear, P = (8.6, 14., 5.2, 4.6) if city else (8., 11., 4.8, 4.4)
    D = deep or D
    span = passes * P + (passes - 1) * 2.6
    side = (wide - span) / 2
    deck = high + .35

    def pier(x, w):
        S.box(paint, w, clear, D, (x, 0, 0), color=color, skip='tb')
        S.block(x, 0, w, D, high)
        if not S.far:
            for f in (1, -1):
                S.box('stone', w + .02, .9, .14, (x, 0, f * (D / 2 + .05)), 0 if f > 0 else math.pi, skip='bk')
    for s in (1, -1):
        pier(s * (span / 2 + side / 2), side)
    for i in range(passes):
        cx = -span / 2 + P / 2 + i * (P + 2.6)
        if i < passes - 1:
            pier(cx + P / 2 + 1.3, 2.6)
        if arch:
            half, spring = P / 2, clear - P / 2
            n = 6 if S.far else 14
            v = Part()
            for k in range(n):
                a0, a1 = math.pi * k / n, math.pi * (k + 1) / n
                p0, p1 = (math.cos(a0) * half, spring + math.sin(a0) * half), (math.cos(a1) * half, spring + math.sin(a1) * half)
                v.quad((p0[0], p0[1], -D / 2), (p0[0], p0[1], D / 2), (p1[0], p1[1], D / 2), (p1[0], p1[1], -D / 2))
                for f in (1, -1):
                    q = [(p0[0], p0[1], f * D / 2), (p0[0], clear, f * D / 2), (p1[0], clear, f * D / 2), (p1[0], p1[1], f * D / 2)]
                    v.face(q if f > 0 else q[::-1], [(a, b) for a, b, _ in (q if f > 0 else q[::-1])])
                    if not S.far:  # 券脸石
                        e = lambda p, r: (p[0] * r, spring + (p[1] - spring) * r, f * (D / 2 + .08))
                        q = [e(p0, 1.), e(p0, 1.18), e(p1, 1.18), e(p1, 1.)]
                        S.put('stone', Part().face(q if f > 0 else q[::-1], [(0, 0)] * 4), (cx, 0, 0))
            S.put(paint, v, (cx, 0, 0), color=color)
        elif S.far:
            S.box('dark', P, .4, D, (cx, clear - .35, 0), skip='')
        else:  # 排叉柱、过梁
            w = Part()
            for k in range(7):
                z = -D / 2 + .3 + k * (D - .6) / 6
                for s in (1, -1):
                    w.box(.28, clear, .32, (s * (P / 2 - .14), 0, z), skip='tb')
                    w.beam((s * (P / 2 - .2), clear - 1.1, z), (s * (P / 2 - 1.), clear - .3, z), .18, .2, skip='tb')
                w.box(P, .34, .32, (0, clear - .34, z), skip='lr')
            w.box(P, .06, D, (0, clear - .03, 0), skip='')
            for f in (1, -1):
                w.box(P + .7, .5, .3, (0, clear - .12, f * (D / 2 + .1)))
            S.put('dark', w, (cx, 0, 0))
        # 门扇敞着，贴在两边
        if not S.far:
            for s in (1, -1):
                x = cx + s * (P / 2 - .42)
                S.put('timber', Part().box(.12, clear - (1.9 if arch else .5), P / 2 - .4), (x, .02, -D * .12), color=leaf_color)
                if gold:
                    stud = Part()
                    for r in range(7):
                        for c in range(5):
                            stud.add(Part().lathe([(.08, 0), (.068, .04), (.036, .068), (0, .076)], 14), spin('z', s * math.pi / 2), (0, .5 + r * (clear - 2.6) / 6.5, (c - 2) * .36))
                    S.put('gold', _plain(stud), (x - s * .06, 0, -D * .12))
        for f in (1, -1):
            S.lamp(cx, clear - .9, f * (D / 2 - 1))
    S.box(paint, wide, high - clear, D, (0, clear, 0), color=color, skip='')
    S.box('stone', wide + .3, .35, D + .3, (0, high, 0), skip='')
    S.block(0, 0, wide, D, deck, clear - .3)
    return deck


def deckrail(S, wide, D, y, north_gap=3.6, gap=1.9, kind='stone', paint='stone', sides='', color=None):
    """城台上的栏杆：南面一整道，北面两头留出马道口。sides 里写了的那头也封上。"""
    h, e = wide / 2 - .12, D / 2 - .12
    rail(S, (-h, e), (h, e), y, paint, gap, kind, color)
    rail(S, (-h + north_gap, -e), (h - north_gap, -e), y, paint, gap, kind, color)
    for s, x in (('e', h), ('w', -h)):
        if s in sides:
            rail(S, (x, -e + 2.4), (x, e), y, paint, gap, kind, color)


def que(S, x, z, top, s, w=11., d=11., size=1., skin=None, steps=2, south=True, paint='brick', rkind='stone', rpaint='stone'):
    """三出阙：一座母阙，朝外、朝南各跌落两级小阙。s 是朝哪边（1 东 -1 西）。"""
    skin = skin or {}
    with S.at(x, 0, z):
        podium(S, w, d, top, rails='', paint=paint)
        rail(S, (-s * (w / 2 - .15), d / 2 - .15), (-s * (w / 2 - .15), -d / 2 + (4.4 if d > 9 else 1)), top, rpaint, 1.9, rkind)
        with S.at(0, top, 0):
            hall(S, w * .56, d * .56, 3.1, 3, 3, 'xie', over=1.5, tiers=2, band=.9, **skin)
        for q, (dx, dz, turn) in enumerate(((s, 0, s * math.pi / 2), (0, 1, 0)) if south else ((s, 0, s * math.pi / 2),)):
            at, W, H = (w if dx else d) / 2, (d if dx else w), top
            for k in range(steps):
                W, H, L = W - 2.2, H - 1.1, 3.6 - k * .5
                with S.at(dx * (at + L / 2), 0, dz * (at + L / 2), turn):
                    podium(S, W, L, H, rails='', paint=paint)
                    with S.at(0, H, 0, 0):
                        hall(S, W * .52, L * .56, 2.4 - k * .3, 3 if k == 0 else 1, 1, 'xie', over=1.0, dou=.6, front='w', lite=True, **skin)
                at += L


def dragon_head(c, at, way, k):
    """龙头：额、长吻、张着的嘴、眉、双角、颌下的须。way 是朝哪（Blender 平面角），k 放大。"""
    f = A(math.cos(way), math.sin(way), 0)
    l = A(-f[1], f[0], 0)
    q = lambda x, y, z: np.array(at) + (f * x + l * y + A(0, 0, z)) * k
    c.join(c.path([q(0, 0, 0), q(.35, 0, .28), q(.62, 0, .34)], [.34 * k, .36 * k, .33 * k], fine=3), .08 * k)
    c.join(c.path([q(.62, 0, .40), q(1.05, 0, .40), q(1.4, 0, .46)], [.27 * k, .20 * k, .19 * k], fine=3), .05 * k)
    c.join(c.path([q(.6, 0, .14), q(1.0, 0, .0), q(1.26, 0, .04)], [.18 * k, .13 * k, .10 * k], fine=3), .03 * k)
    for s in (1, -1):
        c.join(c.ball(q(.72, s * .20, .60), .12 * k), .03 * k)
        c.join(c.path([q(.5, s * .16, .6), q(.1, s * .32, .95), q(-.35, s * .36, 1.15)], [.10 * k, .07 * k, .03 * k], fine=3), .03 * k)
        c.join(c.path([q(.12, s * .27, .92), q(.12, s * .46, 1.2)], [.05 * k, .02 * k]), .02 * k)
        c.join(c.path([q(.35, s * .3, .2), q(-.05, s * .52, .1), q(-.3, s * .6, .25)], [.12 * k, .09 * k, .03 * k], fine=3), .03 * k)
        c.join(c.path([q(1.4, s * .12, .42), q(1.6, s * .34, .25), q(1.5, s * .5, .02)], [.05 * k, .035 * k, .015 * k], fine=3), .02 * k)
    c.join(c.path([q(.9, 0, -.06), q(.85, 0, -.35), q(1.0, 0, -.55)], [.07 * k, .05 * k, .02 * k], fine=3), .03 * k)


# ---------- 出图、写文件 ----------
SHOW.update({'mat': (0xd8c08a, None), 'red': (0xb98a70, None), 'dou': (0x8d4331, 'wood'), 'pot': (0xffffff, None), 'lime': (0xffffff, None), 'tint': (0xffffff, None), 'timber': (0xd8cfc4, 'wood'), 'water': (0x5d8288, None)})


def tidy(part):
    """剔掉缩成一条线的面、收掉重合的角。"""
    p, i = Part(), 0
    for f in part.f:
        uv = part.t[i:i + len(f)]
        i += len(f)
        pts, tex = [], []
        for k, t in zip(f, uv):
            if not pts or all(math.dist(part.v[k], q) > 1e-5 for q in pts):
                pts.append(part.v[k])
                tex.append(t)
        if len(pts) > 2:
            p.face(pts, tex)
    return p


# 齐平叠着时谁露在外面：木头压着墙，瓦、斗栱压着木头，石头压着砖
FRONT = {'dou': 3, 'tile': 3, 'ridge': 3, 'dark': 2, 'wood': 2, 'timber': 2, 'stone': 1}


def uncover(S, name):
    """出网格以前，把同平面叠在一起的面裁掉（见 overlap.py），网页上才不会抢着显示、一闪一闪。"""
    fine = lambda key: 125 if key[0] in ('pot', 'lime', 'stone', 'gold', 'white', 'brick') else 64
    new, gone = overlap.cover({k: p for k, p in S.bag.items() if p.f}, fine, rank=lambda key: FRONT.get(key[0], 0))
    for key, list_ in new.items():
        p = Part()
        for q, uv in list_:
            p.face(q, uv)
        S.bag[key] = p
    if gone > .02:
        say(name, f'裁掉叠着的面 {gone:.2f} 平方米')


def finish(S, name):
    """一座地标的各种料子 → 网格属性。同一种料子里不同颜色的写进顶点颜色。"""
    uncover(S, name)
    groups, shows = {}, []
    for (paint, color), part in S.bag.items():
        if not part.f:
            continue
        ob = tidy(part).object(f'{name}-{paint}-{color}', 38)
        attrs, index = tris(ob)
        shows.append((ob, paint, color))
        groups.setdefault(paint, []).append((attrs, index, color))
    out = {}
    for paint, list_ in groups.items():
        hued = any(c is not None for *_, c in list_)
        n, whole, ids = 0, {}, []
        for attrs, index, color in list_:
            m = len(attrs['position'])
            # 尺寸、朝向、贴图坐标收得粗一点，文件压得小
            fine = getattr(S, 'fine', {}).get(paint) or (125 if paint in ('pot', 'lime', 'stone', 'gold', 'white', 'brick') else 64)
            attrs['position'] = np.round(attrs['position'] * fine) / fine
            attrs['normal'] = np.round(attrs['normal'] * 10) / 10
            if 'uv' in attrs:
                grid = 1024 if paint in ('q-paint', 'q-door', 'q-name', 'q-lattice') else 128 if paint in ('red', 'gold', 'tile', 'q-glaze') else 32
                attrs['uv'] = np.round(attrs['uv'] * grid) / grid
            if hued:
                attrs['color'] = np.tile([*(hexed(color) if color is not None else (1, 1, 1)), 1], (m, 1))
                if paint == 'tint':  # 石头不能一片死白：大块的深浅、凹处和朝下的地方暗一点
                    p, up = attrs['position'], attrs['normal'][:, 1]
                    k = 1. if color is None or max(hexed(color)[:3]) > .55 else 2.4  # 灰石头比白石头斑驳
                    tone = (noise(p.astype('f4'), .9, 3).ravel() * .10 + noise(p.astype('f4'), 3.1, 8).ravel() * .07) * k
                    attrs['color'][:, :3] = np.round(np.clip(attrs['color'][:, :3] * (.93 + tone + .07 * k * up)[:, None], 0, 1) * 85) / 85
            for k, v in attrs.items():
                whole.setdefault(k, []).append(v)
            ids.append(index + n)
            n += m
        # 顶点按先后用到的次序重排：形状不变，文件小很多
        ids = np.concatenate(ids)
        used, first = np.unique(ids, return_index=True)
        order = used[np.argsort(first)]
        back = np.zeros(n, int)
        back[order] = np.arange(len(order))
        whole = {k: np.concatenate(v)[order] for k, v in whole.items()}
        if (paint in ('pot', 'lime', 'tint', 'q-wall', 'q-pave', 'q-marble', 'q-lacquer', 'q-gilt', 'q-bronze') or (paint == 'timber' and name.endswith('~far'))) and 'uv' in whole:  # 这几样不用贴图
            whole['uv'] = whole['uv'] * 0
        out[f'{name}|{paint}'] = (whole, back[ids])
    return out, shows


class Marks:
    def __init__(self, file, title, era):
        self.file, self.title, self.era = file, title, era
        self.parts, self.solid, self.lamps, self.only = {}, {}, {}, args().get('only')
        self.view = {}
        for ob in list(bpy.data.objects):  # 出厂场景里的方块
            if ob.type == 'MESH':
                bpy.data.objects.remove(ob)

    def add(self, name, fn, view=None, far=None, era=None, **kw):
        if self.only and name not in self.only.split(','):
            return
        for rough in (False, True):
            S = Site(era or self.era, rough)
            (far if rough and far else fn)(S, **kw)
            parts, shows = finish(S, name + ('~far' if rough else ''))
            count = sum(len(i) for _, i in parts.values()) // 3
            say(name, '粗' if rough else '细', count, '面')
            if 'stat' in args():
                say(sorted(((sum(len(i) for i in [v[1]]) // 3, k.split('|')[1]) for k, v in parts.items()), reverse=True))
            if count > (2600 if rough else 40000):
                say('!!! 面数超了')
            self.parts.update(parts)
            if not rough:
                self.solid[name] = S.solid
                if S.lamps:
                    self.lamps[name] = S.lamps
            if view and ('shot' in args()) and (not rough or args()['shot'] == 'far'):
                for ob, paint, color in shows:
                    m = stuff(paint, S.era)
                    if color is not None:
                        key = f'show-{paint}-{color}'
                        m2 = bpy.data.materials.get(key)
                        if not m2:
                            m2 = bpy.data.materials.new(key)
                            m2.use_nodes = True
                            m2.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*hexed(color), 1)
                            m2.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .5
                        m = m2
                    dress(ob, m)
                eye, at = view
                shoot(f'mark-{self.file}-{name}' + ('-far' if rough else ''), eye, at, size=(960, 608), samples=5)
            for ob, *_ in shows:
                bpy.data.objects.remove(ob)

    def save(self):
        if self.only:
            say('只试做，不写文件')
            return
        folder = OUT / 'marks'
        folder.mkdir(parents=True, exist_ok=True)
        write(folder / f'{self.file}.bin', self.parts, {'title': self.title, 'solid': self.solid, 'lamps': self.lamps, **getattr(self, 'more', {})})
        # 贴在同一平面上的面错开，免得一闪一闪。要用 shapely，Blender 自带的 Python 里没有，叫外面的来做
        import os
        import subprocess
        env = {k: v for k, v in os.environ.items() if not k.startswith('PYTHON')} | {'PYTHONIOENCODING': 'utf-8'}
        subprocess.run(['python', str(Path(__file__).with_name('unflicker.py')), str(folder / f'{self.file}.bin')], check=True, env=env)
