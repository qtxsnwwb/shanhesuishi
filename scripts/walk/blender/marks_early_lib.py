"""地标（汉长安、汉魏洛阳、邺城、建康）公用的搭法：夯土高台、阙、铜凤、铜驼、石碑、辟邪、船。
殿、楼、屋顶、栏杆、台阶用 marks_late_lib.py 里那一套，这里补上汉和魏晋南北朝的斗拱和坡度。坐标是网页那一套：x 向东，y 朝上，z 朝南，单位米。"""
import marks_late_lib as L
from marks_late_lib import *  # noqa: F401,F403
from marks_late_lib import _plain, _rope  # noqa: F401
import buildings_timber as T

RISE.update({'han': .27, 'jin': .26})
SET.update({'han': (1.0, .62), 'jin': (1.0, .62)})
SHOW['lamp'] = (0xff9a40, None)
for era_ in ('han', 'jin'):
    L._cache[('dou', era_)] = T.bracket(era_, True)
_dou = L.dougong
L.dougong = lambda S, w, d, y, nx, nz, between=None, *rest, **more: _dou(S, w, d, y, nx, nz, 0 if between is None else between, *rest, **more)

for ob_ in list(bpy.data.objects):  # 开场自带的方块
    bpy.data.objects.remove(ob_)

Q = math.pi / 2
BRONZE, GILT, VERD = 0x7a6636, 0xc8952f, 0x5f7a62
CYAN, WHITE, RED, BLACK = 0x7fa3a0, 0xf4eee0, 0xb8604c, 0x5a5550  # 刷在粉墙上的颜色，墙自己还有斑驳
STONE = 0xd9cfbb


# ---------- 台子 ----------
def terrace(S, w, d, h, y=0., paint='earth', bands=2, cap=.28, rails='', gaps=(), solid=True, batter=.965):
    """夯土高台：往上收一点，外头几道木筋，上沿一圈砖石。rails、gaps 同 podium。"""
    S.box(paint, w, h - cap, d, (0, y, 0), top=batter)
    S.box('stone' if paint != 'earth' else 'brick', w * batter + .2, cap, d * batter + .2, (0, y + h - cap, 0), skip='')
    if solid:
        S.block(0, 0, w, d, y + h, y)
    if not S.far and bands and paint == 'earth':
        b = Part()
        for i in range(bands):
            k = (i + 1) / (bands + 1)
            s = 1 - (1 - batter) * k
            for q, (long, off) in enumerate(((w, d / 2), (d, w / 2)) * 2):
                b.box(long * s + .14, .2, .16, Y(q * Q) @ A(0, y + (h - cap) * k, off * s), Y(q * Q), 'k')
        S.put('dark', b)
    W, D = w * batter, d * batter
    edge(S, W, D, y + h, rails, gaps)


def plat(S, w, d, h, y=0., paint='stone', solid=True):
    """殿下的矮台基：一圈压边。"""
    S.box(paint, w, h, d, (0, y, 0), skip='b' if S.far else 'bt')
    if not S.far:
        S.box('stone', w + .14, .12, d + .14, (0, y + h - .12, 0), skip='')
    if solid:
        S.block(0, 0, w + .1, d + .1, y + h, y)


def small_roof(S, w, d, h, over, k=.5, ends=False):
    """小屋顶：远处只剩一个斜面盒子。"""
    if S.far:
        S.box('tile', w, h, d, (0, 0, 0), top=(max(.05, 1 - d / w * .9), .04), skip='t')
        S.pitch(0, 0, w, d, -.15, h, 0, w / 2 - d / 2 * .86)
    else:
        roof(S, w, d, h, 'hip', over=over, k=k, lite=True, ends=ends, lanes=False)


def edge(S, W, D, y, rails, gaps=(), kind='wood', paint='wood', gap=1.8, inset=.12):
    """台子边上的木栏杆；gaps 是开口 (哪边, 中心, 宽)。"""
    for side, (long, off) in zip('senw', ((W, D / 2), (D, W / 2), (W, D / 2), (D, W / 2))):
        if side not in rails:
            continue
        t = 'senw'.index(side) * Q
        at = -long / 2 + inset
        for a, b in [*sorted((c - g / 2, c + g / 2) for s, c, g in gaps if s == side), (long / 2 - inset, None)]:
            p, q = Y(t) @ A(at, 0, off - inset), Y(t) @ A(a, 0, off - inset)
            if a - at > .4:
                rail(S, (p[0], p[2]), (q[0], q[2]), y, paint, gap, kind)
            at = b


def shed(S, x, z, turn, wide, depth, h, n, wall=None, y=0., tile='tile'):
    """贴着高台的一排披屋：里头靠台壁，外头一排柱子，一面坡。(x, z) 是台壁正中，朝 turn。"""
    with S.at(x, y, z, turn):
        rise = depth * .42
        up = lambda t: h + rise * (1 - t)
        o = depth + .7
        p = Part()
        sl = math.hypot(o, rise * o / depth)
        z1, y1 = o, up(o / depth)
        p.quad((-wide / 2 - .3, y1, z1), (wide / 2 + .3, y1, z1), (wide / 2 + .3, up(0), 0), (-wide / 2 - .3, up(0), 0), [(0, 0), ((wide + .6) / TILE, 0), ((wide + .6) / TILE, sl / TILE), (0, sl / TILE)])
        S.put(tile, p)
        S.put('dark', Part().quad((-wide / 2 - .3, up(0) - .14, 0), (wide / 2 + .3, up(0) - .14, 0), (wide / 2 + .3, y1 - .14, z1), (-wide / 2 - .3, y1 - .14, z1)))
        S.put('ridge', _flat(Part().quad((-wide / 2 - .3, y1 - .14, z1), (wide / 2 + .3, y1 - .14, z1), (wide / 2 + .3, y1, z1), (-wide / 2 - .3, y1, z1))))
        for s in (1, -1):
            tri = [(s * (wide / 2 + .3), y1 - .14, z1), (s * (wide / 2 + .3), up(0) - .14, 0), (s * (wide / 2 + .3), up(0), 0), (s * (wide / 2 + .3), y1, z1)]
            S.put('dark', Part().face(tri if s > 0 else tri[::-1], [(0, 0)] * 4))
        if not S.far:
            r = Part()
            k = int((wide + .6) / .3)
            for i in range(k):
                c = -wide / 2 - .3 + (i + .5) * (wide + .6) / k
                P = lambda dx, t, a: (c + dx, up(t * o / depth) + a, t * o)
                r.quad(P(-.07, 1, -.01), P(0, 1, .07), P(0, 0, .07), P(-.07, 0, -.01)).quad(P(0, 1, .07), P(.07, 1, -.01), P(.07, 0, -.01), P(0, 0, .07))
            S.put(tile, r)
        c = once('pillar', lambda: Part().lathe([(.23, 0), (.195, 1)], 8))
        for i in range(n + 1):
            px = -wide / 2 + wide * i / n
            if S.far:
                S.box('wood', .3, h - .1, .3, (px, 0, depth), skip='tb')
            else:
                S.put('wood', c, (px, 0, depth), scale=(.8, h - .1, .8))
            S.block(px, depth, .3, .3, h)
        S.box('wood', wide + .3, .26, .2, (0, h - .32, depth))
        if wall is not None:  # 里头那面墙刷的颜色
            S.box('white', wide, h, .06, (0, 0, .05), color=wall, skip='bk')
            if not S.far:
                for i in range(n):
                    S.box('dark', wide / n * .42, h * .72, .08, (-wide / 2 + wide * (i + .5) / n, 0, .08), skip='bk')


def _flat(p):
    p.t = [(.1, .1)] * len(p.t)
    return p


def mound(S, w, d, h, seed=1, slope=.22, cell=.9, paint='earth', solid=True, bumps=.35, way=None):
    """塌了的夯土台：四边冲得高低不平，顶上大致平。"""
    n, m = (max(4, int(w / (cell * (2.6 if S.far else 1)))), max(4, int((d + (6 if way else 0)) / (cell * (2.6 if S.far else 1)))))
    W, D = w + 2 * h * slope + .8, d + 2 * h * slope + .8
    D2 = max(0., -way[1] - D / 2 + .8) if way else 0.  # 坡伸出去多少
    g = np.array([[(-W / 2 + W * i / n, -D / 2 - D2 + (D + D2) * j / m) for i in range(n + 1)] for j in range(m + 1)])
    flat = np.concatenate([g.reshape(-1, 2), np.zeros((g.shape[0] * g.shape[1], 1))], 1)
    wob = noise(flat, .55, seed).reshape(m + 1, n + 1) * .6 + noise(flat, 1.3, seed + 3).reshape(m + 1, n + 1) * .3
    gap = np.minimum(W / 2 - np.abs(g[:, :, 0]), D / 2 - np.abs(g[:, :, 1])) / (h * slope + .4)
    y = h * st(gap + wob * .35, 0, 1) + wob * bumps * st(gap, .7, 1.4)
    if S.far is False:  # 雨水冲出来的沟
        rill = np.abs(noise(flat * A(1, 1, 1), .8, seed + 7)).reshape(m + 1, n + 1)
        y = y - h * .16 * st(.22 - rill, 0, .2) * st(gap, .1, .6) * (1 - st(gap, 1.3, 2.2))
    if way:  # 一道土坡：(z0, z1, 半宽)，z0 在顶、z1 在地
        z0, z1, half = way
        run = np.clip((g[:, :, 1] - z1) / (z0 - z1), 0, 1)
        fall = np.maximum(0, np.abs(g[:, :, 0]) - half) * 1.15
        y = np.where(g[:, :, 1] < z0 + .5, np.maximum(y * (np.abs(g[:, :, 0]) > half + .3), h * run - fall + wob * .08), y)
    y[0], y[-1], y[:, 0], y[:, -1] = -.05, -.05, -.05, -.05
    p = Part()
    q = lambda j, i: (g[j, i, 0], max(-.05, y[j, i]), g[j, i, 1])
    for j in range(m):
        for i in range(n):
            four = [q(j + 1, i), q(j + 1, i + 1), q(j, i + 1), q(j, i)]
            if S.far:
                p.quad(*four)
                continue
            # 一片片断面，棱留着：抹圆了，网页里夯层会顺着弧面拉成一圈圈的水波纹。错开一丁点，免得又被焊到一起
            for k, tri in enumerate(((0, 1, 2), (0, 2, 3)) if (i + j) % 2 else ((0, 1, 3), (1, 2, 3))):
                e = 4e-5 * (1 + (i * 2 + j * 6 + k) % 12)
                p.face([tuple(np.array(four[c]) + e) for c in tri], [(0, 0), (1, 0), (0, 1)])
    S.put(paint, p)
    if solid:
        S.block(0, 0, w, d, h)
    return h


# ---------- 阙 ----------
def que(S, w, d, h, kids=(), paint='white', nx=2, over=1.1, top_h=1.7, bird=None, roof_h=None):
    """一座阙：往上收的阙身，上头一层挑出来的木楼，再盖顶。kids 是子阙 (中心x, 中心z, 宽, 深, 高)。"""
    def one(w, d, h, nx, top_h, bird):
        S.box('brick' if paint != 'stone' else 'stone', w + .3, .5, d + .3, (0, 0, 0))
        S.box(paint, w, h - .5, d, (0, .5, 0), top=.9)
        S.block(0, 0, w + .2, d + .2, h + top_h + .7)
        W, D = w * .9, d * .9
        if not S.far:
            b = Part()
            for q, (long, off) in enumerate(((w, d / 2), (d, w / 2)) * 2):
                for k in (.36, .68):  # 壁带
                    s = 1 - .1 * k
                    b.box(long * s + .12, .2, .14, Y(q * Q) @ A(0, .5 + (h - .5) * k, off * s), Y(q * Q), 'k')
                for sx in (1, -1):  # 边角的壁柱
                    b.beam(Y(q * Q) @ A(sx * (long / 2 - .12), .5, off + .01), Y(q * Q) @ A(sx * (long / 2 * .9 - .1), h, off * .9 + .01), .22, .1, skip='tb', up=Y(q * Q) @ A(0, 0, 1))
            S.put('wood', b)
        for i in range(3 if not S.far else 1):  # 一层层挑出来的枋子
            e = .25 + i * .28 if not S.far else .7
            S.box('wood', W + e, .22, D + e, (0, h + i * .22 - .02, 0), skip='' if S.far else 'b')
        y = h + .62
        W2, D2 = W + .35, D + .35
        with S.at(0, y, 0):
            L.walls(S, W2, D2, top_h, nx, max(1, round(nx * D2 / W2)), 'w', 'w', 'w', r=.55)
            hh = L.dougong(S, W2, D2, top_h, nx, max(1, round(nx * D2 / W2)), 0, .7)
            with S.at(0, top_h + hh, 0):
                r = roof_h or (D2 + 2 * over) * .24
                roof(S, W2 + 2 * over, D2 + 2 * over, r, 'hip', over=over, k=.6, solid=False)
        if bird:
            S.put(*bird[0], (0, y + top_h + hh + r - .05, 0), bird[1])
        return y + top_h + hh + r
    top = one(w, d, h, nx, top_h, bird)
    for x, z, a, b, c in kids:
        with S.at(x, 0, z):
            one(a, b, c, max(1, nx - 1), top_h * .8, None)
    return top


# ---------- 捏出来的 ----------
def clay_part(key, faces, build, S=None):
    return once((key, faces), lambda: part_of(thin(build(), faces)))


def phoenix_clay():
    """站着的铜凤：昂头、张翅、长尾往上翘。朝 -y（网页里朝南），脚在 0，头顶高约 1.9。"""
    c = Clay((-1.35, -1.0, -.05), (1.35, 1.9, 2.15), .03)
    c.join(c.path([(0, .38, .82), (0, 0, .86), (0, -.32, 1.02), (0, -.50, 1.32), (0, -.52, 1.60)], [.20, .33, .25, .14, .10], (.82, 1, 1), .02, 4))
    c.join(c.egg((0, -.58, 1.70), (.105, .16, .12)), .05)
    c.join(c.rod((0, -.70, 1.70), (0, -.90, 1.62), .055, .012), .03)
    for k, (y, z) in enumerate(((-.50, 2.02), (-.36, 1.98), (-.24, 1.88))):  # 冠羽
        c.join(c.path([(0, -.55, 1.76), (0, (y - .55) / 2, z - .08), (0, y, z)], [.04, .03, .045], fine=3), .02)
    for s in (1, -1):
        for i in range(6):  # 翅：一根根翎子扇开
            a = math.radians(8 + i * 14)
            r = 1.12 - .05 * i
            root = (s * (.24 + .02 * i), .02 + .05 * i, 1.02 + .02 * i)
            tip = (s * (.30 + math.cos(a) * r * .86), .12 + .1 * i + .1, 1.05 + math.sin(a) * r * .92)
            mid = tuple((p + q) / 2 + (0, -.05, .05)[j] for j, (p, q) in enumerate(zip(root, tip)))
            c.join(c.path([root, mid, tip], [.12, .11, .05], (1, .42, 1), .02, 3), .03)
        for a, b in (((s * .13, -.02, .62), (s * .14, .06, .32)), ((s * .14, .06, .32), (s * .14, -.02, .06))):
            c.join(c.rod(a, b, .07, .045), .04)
        for t in (-.10, 0, .10):
            c.join(c.rod((s * .14, -.02, .05), (s * .14 + t, -.22, .03), .035, .02), .01)
        c.join(c.path([(s * .06, .45, .86), (s * .2, .95, 1.0), (s * .36, 1.38, 1.35), (s * .42, 1.52, 1.72)], [.13, .11, .10, .06], (1, .6, 1), .02, 4), .04)
    c.join(c.path([(0, .45, .88), (0, 1.0, 1.12), (0, 1.40, 1.55), (0, 1.42, 1.98)], [.14, .12, .11, .07], (1, .6, 1), .02, 4), .04)
    return carved(c, 'phoenix', 6000, 1, 1, 50)


def phoenix(S, faces=1500):
    return clay_part('phoenix', 160 if S.far else faces, phoenix_clay)


def bronze_bird(S, x, y, z, size=1., turn=0., gilt=True, faces=1500):
    p = phoenix(S, faces)
    if gilt:
        S.put('gold', _plain(p), (x, y, z), turn, (size,) * 3)
    else:
        S.put('pot', p, (x, y, z), turn, (size,) * 3, BRONZE)


def camel_clay():
    """铜驼：身子像马，脚像牛，背上两个峰，中间像马鞍；尾长。朝 -y，高约 2.2 米。"""
    c = Clay((-.55, -1.75, -.02), (.55, 1.35, 2.35), .03)
    c.join(c.path([(0, -.62, 1.28), (0, -.2, 1.26), (0, .3, 1.28), (0, .72, 1.34)], [.36, .38, .36, .33], (.82, 1, 1), .03, 3))
    for y in (-.32, .42):
        c.join(c.egg((0, y, 1.72), (.17, .24, .32)), .16)
    c.join(c.path([(0, -.80, 1.32), (0, -1.10, 1.28), (0, -1.28, 1.55), (0, -1.30, 1.90), (0, -1.28, 2.06)], [.26, .19, .16, .13, .12], (.78, 1, 1), .03, 4), .12)
    c.join(c.path([(0, -1.26, 2.08), (0, -1.46, 2.08), (0, -1.68, 1.98)], [.14, .125, .085], (.8, 1, 1), .02, 3), .05)
    for s in (1, -1):
        c.join(c.path([(s * .08, -1.22, 2.16), (s * .13, -1.18, 2.27)], [.035, .015]), .02)
        c.join(c.path([(s * .2, -.62, 1.15), (s * .21, -.58, .78), (s * .20, -.62, .42), (s * .20, -.62, .1)], [.18, .11, .085, .08], k=.03), .06)
        c.join(c.path([(s * .2, .70, 1.2), (s * .23, .62, .82), (s * .21, .80, .50), (s * .21, .76, .1)], [.24, .14, .085, .08], k=.03), .06)
        for y in (-.66, .72):
            c.join(c.rod((s * .205, y + .02, .06), (s * .205, y - .06, .05), .115, .10, (1, 1, .7)), .03)
    c.join(c.path([(0, .98, 1.42), (0, 1.14, 1.28), (0, 1.16, .92), (0, 1.12, .62)], [.06, .05, .05, .09], fine=3), .04)
    c.join(c.path([(0, -.95, 1.10), (0, -1.28, 1.24), (0, -1.40, 1.55), (0, -1.38, 1.85)], [.05, .07, .07, .04], fine=3), .04)
    return carved(c, 'camel', 5000, 1, 1, 60)


def camels(S, gap=6.5, size=1.0, base=.7):
    """一对铜驼，隔着路脸对脸。"""
    p = clay_part('camel', 260 if S.far else 3200, camel_clay)
    for s in (1, -1):
        with S.at(s * gap, 0, 0, -s * Q):
            S.box('stone', 1.7, base * .4, 3.5, (0, 0, -.2))
            S.box('stone', 1.35, base * .6, 3.1, (0, base * .4, -.2))
            S.put('pot', p, (0, base, 0), None, (size,) * 3, BRONZE)
            S.block(0, -.2, 1.7, 3.5, base + 2.2 * size)


def immortal_clay():
    """铜仙人：站着，两手高举托盘。朝 -y，掌心高约 3.0。"""
    c = Clay((-.85, -.65, -.05), (.85, .65, 3.15), .032)
    c.join(c.path([(0, 0, .08), (0, .02, .6), (0, .03, 1.15), (0, 0, 1.7), (0, -.01, 2.02)], [.40, .33, .25, .29, .17], (1.05, .78, 1), .03, 4))
    c.join(c.egg((0, -.03, 2.34), (.15, .17, .20)), .05)
    c.join(c.rod((0, .02, 2.50), (0, .04, 2.66), .08, .06), .03)
    for s in (1, -1):
        c.join(c.path([(s * .24, 0, 1.90), (s * .48, -.05, 2.12), (s * .50, -.02, 2.50), (s * .34, 0, 2.94)], [.13, .11, .09, .07], fine=4), .05)
        c.join(c.path([(s * .47, 0, 2.18), (s * .56, .05, 1.85), (s * .52, .08, 1.45)], [.09, .10, .05], (.55, 1.3, 1), fine=3), .05)
        c.join(c.path([(s * .08, .22, 1.9), (s * .30, .42, 1.75), (s * .42, .50, 1.35)], [.06, .07, .03], (1, .5, 1), fine=3), .04)
        c.join(c.rod((s * .15, -.20, .04), (s * .16, -.40, .04), .10, .08), .04)
    for k in range(9):  # 衣褶
        a = -math.pi + k * math.pi / 8
        c.cut(c.path([(math.cos(a) * .47, math.sin(a) * .36, .02), (math.cos(a) * .37, math.sin(a) * .28, .62), (math.cos(a) * .29, math.sin(a) * .22, 1.1)], [.030, .026, .012]), .03)
    return carved(c, 'immortal', 5000, 1, 1, 60)


def bixie_clay():
    """石辟邪：昂首挺胸，张口吐舌，肩上生翼，一条腿往前迈。朝 -y，长约 3.6、高约 3.3。"""
    c = Clay((-1.05, -2.1, -.02), (1.05, 2.0, 3.5), .045)
    c.join(c.path([(0, 1.05, 1.52), (0, .35, 1.42), (0, -.35, 1.55), (0, -.80, 1.95)], [.60, .56, .66, .64], (.88, 1, 1), .05, 4))
    c.join(c.path([(0, -.80, 2.05), (0, -.95, 2.50), (0, -1.10, 2.80)], [.62, .54, .46], (.92, 1, 1), .04, 3), .15)
    c.join(c.egg((0, -1.22, 2.92), (.42, .50, .42)), .10)
    c.join(c.path([(0, -1.35, 3.02), (0, -1.72, 2.98)], [.27, .20], (1.1, 1, .8)), .08)   # 上颌
    c.join(c.path([(0, -1.25, 2.66), (0, -1.62, 2.58)], [.22, .15], (1.1, 1, .7)), .08)   # 下颌
    c.join(c.path([(0, -1.55, 2.72), (0, -1.78, 2.62), (0, -1.80, 2.30), (0, -1.62, 1.95), (0, -1.50, 1.62)], [.10, .11, .12, .13, .10], (1.3, .5, 1), fine=4), .02)  # 长舌
    for s in (1, -1):
        c.join(c.ball((s * .21, -1.50, 3.18), .085), .04)
        c.join(c.path([(s * .30, -1.05, 3.12), (s * .42, -.90, 3.34)], [.11, .05]), .04)
        for k in range(4):  # 鬃
            c.join(c.path([(s * (.36 - k * .03), -.72 + .05 * k, 3.02 - k * .22), (s * (.48 - .02 * k), -.42 + .05 * k, 2.92 - k * .24), (s * (.44 - .02 * k), -.26 + .06 * k, 3.02 - k * .24)], [.10, .08, .05], fine=3), .04)
        for k in range(4):  # 翼
            c.join(c.path([(s * .55, -.62 + k * .05, 1.98 - k * .17), (s * .70, -.15 + k * .08, 2.02 - k * .19), (s * .66, .42 - k * .02, 2.24 - k * .25)], [.13, .12, .05], (.6, 1, 1), fine=4), .03)
    for s, y0, y1 in ((1, -.75, -1.05), (-1, -.60, -.45)):
        c.join(c.path([(s * .40, y0, 1.65), (s * .46, y0 + .08, 1.10), (s * .44, y1, .62), (s * .44, y1 - .02, .16)], [.36, .27, .21, .20], k=.05), .10)
        c.join(c.egg((s * .44, y1 - .16, .15), (.25, .36, .17)), .06)
    for s, y0, y1 in ((1, 1.05, 1.02), (-1, 1.05, 1.42)):
        c.join(c.path([(s * .36, y0, 1.50), (s * .48, y0 - .12, 1.02), (s * .44, y1 + .14, .58), (s * .44, y1, .16)], [.46, .32, .20, .19], k=.05), .10)
        c.join(c.egg((s * .44, y1 - .16, .15), (.25, .36, .17)), .06)
    c.join(c.path([(0, 1.55, 1.72), (0, 1.82, 1.40), (0, 1.80, .80), (0, 1.62, .22)], [.16, .15, .15, .18], fine=4), .06)
    c.join(c.box((0, 0, .02), (.80, 1.90, .10), .02), .02)
    return carved(c, 'bixie', 7000, 1, 1, 60)


def relief_clay(tiger):
    """石阙上浮起来的神兽，画在 x-z 面上，朝 -y 凸。一单位宽。"""
    c = Clay((-1.05, -.16, -.72), (1.05, .10, .72), .022)
    flat = (1, .32, 1)
    if tiger:
        c.join(c.path([(-.55, 0, .05), (-.2, 0, -.02), (.2, 0, .05), (.5, 0, .12)], [.19, .17, .18, .20], flat, .02, 4))
        c.join(c.path([(.5, 0, .15), (.72, 0, .34)], [.16, .15], flat), .05)
        c.join(c.path([(.76, 0, .36), (.92, 0, .30)], [.11, .06], flat), .03)
        c.join(c.path([(-.62, 0, .08), (-.85, 0, .0), (-.90, 0, .28), (-.72, 0, .48)], [.07, .06, .05, .04], flat, fine=4), .03)
        legs = (((.45, .0), (.72, -.22), (.88, -.42)), ((.35, -.02), (.42, -.30), (.24, -.52)), ((-.5, 0), (-.36, -.28), (-.18, -.50)), ((-.58, 0), (-.72, -.26), (-.92, -.48)))
    else:
        c.join(c.path([(-.95, 0, .30), (-.80, 0, -.02), (-.50, 0, .0), (-.22, 0, .18), (.08, 0, .06), (.30, 0, -.06), (.50, 0, .14), (.62, 0, .38)], [.03, .07, .12, .13, .14, .14, .12, .09], flat, .02, 5))
        c.join(c.path([(.62, 0, .40), (.78, 0, .44), (.95, 0, .36)], [.11, .09, .05], flat), .03)
        for a in ((.52, .66), (.38, .60)):
            c.join(c.path([(.62, 0, .46), (a[0], 0, a[1])], [.05, .02], flat), .02)
        legs = (((.32, -.05), (.56, -.24), (.72, -.42)), ((.18, 0), (.22, -.30), (.04, -.50)), ((-.38, .05), (-.22, -.24), (-.36, -.48)), ((-.5, 0), (-.66, -.24), (-.86, -.40)))
    for leg in legs:
        c.join(c.path([(x, 0, z) for x, z in leg], [.09, .06, .05], flat, fine=3), .03)
    return carved(c, 'relief', 2600, 1, 1, 60)


def stele(S, x, z, turn, w=.95, h=1.9, d=.2, lean=0., cut=1., lines=9, seat=True):
    """一块石碑：方座，两面刻字（一行行竖道示意）。cut 小于 1 是断了的。"""
    m = Y(turn) @ spin('z', lean)
    if seat:
        S.box('stone', w + .22, .22, d + .34, (x, 0, z), turn)
    H = h * cut
    b = Part()
    if cut < 1:
        poly = [(-w / 2, 0), (w / 2, 0), (w / 2, H * .86), (w * .18, H), (-w * .12, H * .80), (-w / 2, H * .92)]
        b.slab(poly, d)
    else:
        b.box(w, H, d, skip='b')
    S.put('stone', b, (x, .20 if seat else .0, z), m)
    if not S.far and lines:
        t = Part()
        for f in (0, math.pi):
            for i in range(lines):
                t.add(Part().quad((-.018, .12, d / 2 + .004), (.018, .12, d / 2 + .004), (.018, H * .78, d / 2 + .004), (-.018, H * .78, d / 2 + .004)), Y(f), Y(f) @ A((i + .5 - lines / 2) * (w - .1) / lines, 0, 0))
        S.put('tint', t, (x, .20 if seat else .0, z), m, color=0x8f8672)


def boat(S, x, z, long, wide, high, turn=0., y=0.):
    """平底木船，船头船尾翘。长顺着 z。"""
    n = 4 if S.far else 8
    rows = []
    for i in range(n + 1):
        t = -1 + 2 * i / n
        w = wide / 2 * (1 - .55 * abs(t) ** 3)
        lift = high * .55 * abs(t) ** 3
        rows.append([(-w * .72, lift, t * long / 2), (w * .72, lift, t * long / 2), (w, high + lift * .7, t * long / 2), (-w, high + lift * .7, t * long / 2)])
    p = Part()
    for a, b in zip(rows, rows[1:]):
        p.quad(b[0], b[1], a[1], a[0]).quad(b[1], b[2], a[2], a[1])
        p.quad(a[3], a[0], b[0], b[3]) if False else p.quad(a[0], b[0], b[3], a[3])
        inn = lambda r: [(r[0][0] * .9, r[0][1] + .1, r[0][2]), (r[1][0] * .9, r[1][1] + .1, r[1][2]), (r[2][0] * .9, r[2][1], r[2][2]), (r[3][0] * .9, r[3][1], r[3][2])]
        i, j = inn(a), inn(b)
        p.quad(i[0], i[1], j[1], j[0]).quad(i[1], i[2], j[2], j[1]).quad(i[3], i[0], j[0], j[3])
        p.quad(j[2], b[2], a[2], i[2]) if False else p.quad(a[2], b[2], j[2], i[2]).quad(i[3], j[3], b[3], a[3])
    r = rows[0]
    p.quad(r[1], r[0], r[3], r[2])
    r = rows[-1]
    p.quad(r[0], r[1], r[2], r[3])
    S.put('dark', p, (x, y, z), turn)
    if not S.far:
        for t in (-.5, 0, .5):
            S.box('dark', wide * .92, .1, .22, (x, y + high - .2, z + t * long * .6) if not turn else tuple(A(x, y + high - .2, z) + Y(turn) @ A(0, 0, t * long * .6)), turn)


def torus(S, paint, R, r, at, m=None, color=None, n=40, k=6):
    n, k = (14, 4) if S.far else (n, k)
    p = Part()
    q = lambda i, j: (math.cos(2 * math.pi * i / n) * (R + r * math.cos(2 * math.pi * j / k)), math.sin(2 * math.pi * i / n) * (R + r * math.cos(2 * math.pi * j / k)), r * math.sin(2 * math.pi * j / k))
    for i in range(n):
        for j in range(k):
            p.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1))
    S.put(paint, p, at, m, color=color)


def sphere(S, x, y, z, R=1.2):
    """浑仪：三重圈套着，四根柱子托着，中间一根望筒。"""
    c = (x, y + 1.0 + R, z)
    torus(S, 'pot', R, .055, c, None, BRONZE)
    torus(S, 'pot', R, .06, c, spin('x', Q), BRONZE)
    torus(S, 'pot', R * .97, .045, c, spin('y', Q), BRONZE)
    torus(S, 'pot', R * .84, .04, c, spin('x', math.radians(56)), GILT)
    torus(S, 'pot', R * .82, .04, c, spin('x', math.radians(56)) @ spin('y', math.radians(24)), BRONZE)
    b = Part().beam((0, -R * .7, R * .4), (0, R * .7, -R * .4), .09, .09).beam((0, -R * .56, -R * .8), (0, R * .56, R * .8), .05, .05)
    for i in range(4):
        a = math.pi / 4 + i * Q
        p, q = Y(a) @ A(0, -R - .95, R * 1.15), Y(a) @ A(0, 0, R * 1.02)
        b.beam(p, (p + q) / 2 + Y(a) @ A(0, 0, .16), .13, .13).beam((p + q) / 2 + Y(a) @ A(0, 0, .16), q, .11, .11)
    b.box(R * 2.3, .12, .16, (0, -R - .95, 0)).box(.16, .12, R * 2.3, (0, -R - .95, 0))
    S.put('pot', b, c, color=BRONZE)
    S.box('stone', R * 2.9, .25, R * 2.9, (x, y - .02, z))
    S.block(x, z, R * 2.6, R * 2.6, y + 2 * R + 1., y)


def rack(S, x, z, turn, n=9, y=0.):
    """放兵器的木架（兰锜）：架子上插一排戟、矛，边上挂盾。"""
    with S.at(x, y, z, turn):
        w = n * .24 + .2
        S.block(0, 0, w, .7, 1.6)
        if S.far:
            return
        b = Part()
        for s in (1, -1):
            b.box(.12, 1.5, .12, (s * w / 2, 0, 0)).box(.12, .12, .7, (s * w / 2, 0, 0))
        b.box(w, .1, .14, (0, .45, 0)).box(w, .1, .14, (0, 1.35, 0))
        S.put('dark', b)
        for _ in (0,):
            for i in range(n):
                px = (i - (n - 1) / 2) * .24
                S.box('timber', .045, 2.35, .045, (px, .08, .08), skip='bt')
                S.put('pot', Part().box(.07, .36, .02, (0, 0, 0), top=.15).box(.22 if i % 2 else .1, .05, .02, (.08 if i % 2 else 0, .02, 0)), (px, 2.4, .08), color=0x6d7468)
