"""颐和园第一批（约 1896—1898 年）前山中路和长廊要新做的件，写成 public/walk/marks/yihe.bin；宫殿区的在 marks_yihe2.py。摆在哪由 docs/颐和园/layout_yihe.py 排，依据全在 docs/颐和园/资料.md。
有出处的：佛香阁八面、三层、四重檐，高约 41 米；石台高约 20 米，前面石阶分左右上、再折回正中；排云殿重檐歇山、七间五进；智慧海、众香界是琉璃砖砌的，没有木梁；铜亭高 7.55 米、重檐歇山；昆明湖碑高 9.87 米；长廊一间约 2.67 米（728 米、273 间）。
照照片看的：黄瓦带绿边、暗红柱子和隔扇、台顶一圈带白格窗的回廊、八角亭重檐、长廊绿柱子红栏杆。
推测的：各层多高、柱子多粗、屋里的摆设；佛像、经架、彩画只做大概样子，不冒充原物；碑上的字不刻。
坐标同 marks_late_lib：x 东、y 上、z 南，正面朝 +z。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_qichun import *  # noqa: E402,F401,F403
import marks_qing_lib as Q  # noqa: E402
import marks_ymy_lib as Y_  # noqa: E402
import kit  # noqa: E402
import buildings_lib  # noqa: E402
from buildings_lib import carved  # noqa: E402
from kit import Clay  # noqa: E402
from marks_lion import lion_clay  # noqa: E402
from marks_qing_lib import *  # noqa: E402,F401,F403
from marks_sijing import fringe, low_rail, plinth, post, skirt, stairs, strip, tent, wall_cap  # noqa: E402
from marks_sijing2 import TAN, censer, chair_, couch, dais, folds, shelf_, table, throne, vase  # noqa: E402
from marks_sijing3 import tower_  # noqa: E402
from marks_changchun import twotier  # noqa: E402
from marks_changchun2 import archwall  # noqa: E402
from marks_qichun import HANG, halo, lotus_seat, octa, sign, sitter, sumeru  # noqa: E402
from roof_juan import juan  # noqa: E402

MINE = Path('D:/Projects/myProject/虹桥试做/颐和园')
if MINE.exists():
    kit.WORK = buildings_lib.WORK = MINE
    Y_.KEEP = MINE / 'clay'
    Y_.KEEP.mkdir(exist_ok=True)
Q.stamp = stamp = lambda key, fn: once(('qichun', key), fn)
# 匾上的字（照旧写繁体），两批共用；一行四条，次序不能动，最多四十条
Q.NAMES[:] = ['雲輝玉宇', '星拱瑤樞', '排雲門', '排雲殿', '德暉殿', '雲外天香', '氣象昭回', '式揚風教', '眾香界', '祇樹林', '智慧海', '吉祥雲', '頤和園', '仁壽門', '仁壽殿', '壽協仁符', '玉瀾堂', '宜芸館', '樂壽堂', '水木自親', '頤樂殿', '慶演昌辰', '承平豫泰', '驩臚榮曜',
              '聽鸝館', '景福閣', '邀月門', '留佳', '寄瀾', '秋水', '清遙', '涵虛', '罨秀', '寶雲閣', '轉輪藏', '德和園', '千峰彩翠', '涵虛堂', '文昌閣', '清晏舫']
YEL, GRN = 0xc58a26, 0x2f6b58  # 黄瓦、蓝绿剪边
YY = dict(tile='q-glaze', color=YEL, trim='q-glaze', tcolor=YEL)
YG = dict(tile='q-glaze', color=YEL, trim='q-glaze', tcolor=GRN)
GY = dict(tile='q-glaze', color=GRN, trim='q-glaze', tcolor=YEL)
GREY = dict(tile='tile', trim='ridge')
STONES = (0xc3beb0, 0xb7b2a4, 0xccc7b9, 0xb0ab9d, 0xbeb6a4)
RUBBLE = (0xa39c8c, 0x948e80, 0xb0a998, 0x8a8577, 0x9d9484)
T8 = math.pi / 8
C8, S8 = math.cos(T8), math.sin(T8)
WHOLE = (T8, T8 + 2 * math.pi)


# ---------- 剪边 ----------
def cut_out(part, planes):
    """按几个竖直的面把瓦面裁成两份：外圈（檐口一道）、里头。"""
    out, inn, i = Part(), Part(), 0
    put = lambda P, L: P.face([tuple(q[:3]) for q in L], [tuple(q[3:]) for q in L])
    for f in part.f:
        uv, i = part.t[i:i + len(f)], i + len(f)
        poly = [np.array([*part.v[k], *t], float) for k, t in zip(f, uv)]
        for n, c in planes:
            d = [float(q[:3] @ n) - c for q in poly]
            if max(d) <= 1e-5:
                continue
            if min(d) >= -1e-5:
                put(out, poly)
                poly = None
                break
            a, b = [], []
            for j, (p, u) in enumerate(zip(poly, d)):
                q, v = poly[(j + 1) % len(poly)], d[(j + 1) % len(poly)]
                (a if u > 0 else b).append(p)
                if u * v < 0:
                    m = p + (q - p) * (u / (u - v))
                    a.append(m)
                    b.append(m)
            if len(a) > 2:
                put(out, a)
            poly = b if len(b) > 2 else None
            if poly is None:
                break
        if poly is not None:
            put(inn, poly)
    return out, inn


def hemmed(S, fn, planes, swap, body, edge):
    """搭一片屋顶，换料子，檐口那一道换成 edge 的颜色。planes 是 (nx, nz, 离中心多远)；body 是要裁的那种 (料子, 颜色)。"""
    T = Site(S.era, S.far)
    T.o, T.a = S.o, S.a
    back = fn(T)
    M = Y(S.a)
    P = [(M @ A(x, 0, z), c + float((M @ A(x, 0, z)) @ S.o)) for x, z, c in planes]
    for (paint, color), part in T.bag.items():
        now = swap.get(paint, (paint, color))
        if (paint, color) == body:
            out, inn = cut_out(part, P)
            S.bag.setdefault(('q-glaze', edge), Part()).add(out)
            S.bag.setdefault(now, Part()).add(inn)
        else:
            S.bag.setdefault(now, Part()).add(part)
    S.solid += T.solid
    S.lamps += T.lamps
    return back


HEM = [0.]
rect = lambda w, d, k: [(1, 0, w / 2 - k), (-1, 0, w / 2 - k), (0, 1, d / 2 - k), (0, -1, d / 2 - k)]
ring8 = lambda off: [(math.sin(i * math.pi / 4), math.cos(i * math.pi / 4), off) for i in range(8)]


def _with_hem(fn):
    def go(S, w, d, *a, **k):
        if not HEM[0] or k.get('tcolor') is None or k.get('color') == k.get('tcolor'):
            return fn(S, w, d, *a, **k)
        return hemmed(S, lambda T: fn(T, w, d, *a, **k), rect(w, d, HEM[0]), {}, ('q-glaze', k['color']), k['tcolor'])
    return go


LANE = [.33]  # 八角顶上瓦垄隔多远：大楼阁离得远，放稀一点省面
SJ1 = sys.modules['marks_sijing']
if not hasattr(Q, 'hem'):
    _cone = SJ1.cone_tiles
    SJ1.cone_tiles = lambda *a, **k: _cone(*a, **{'step': LANE[0], **k})
    Q.hem = True
    Q.roof, Q.skirt = _with_hem(Q.roof), _with_hem(Q.skirt)
    _bay = Q.bay
    Q.bay = lambda code, i, n: code[i] if len(code) == n > 2 else _bay(code, i, n)


def eave8(S, r, r2, over, h, hem=.62, body=YEL, edge=GRN):
    """八角的一圈琉璃瓦腰檐。"""
    hemmed(S, lambda T: skirt(T, 8, r, r2, over, h), ring8(r * C8 + over - hem), {'tile': ('q-glaze', body), 'ridge': ('q-glaze', edge)}, ('tile', None), edge)


def tent8(S, r, h, over, hem=.62, body=YEL, edge=GRN):
    hemmed(S, lambda T: tent(T, 8, r, h, over, top=False), ring8(r * C8 + over - hem), {'tile': ('q-glaze', body), 'ridge': ('q-glaze', edge)}, ('tile', None), edge)


def roll(S, L, d, kind='xuan', over=.7, hem=.4, body=YEL, edge=GRN, **k):
    """琉璃瓦的卷棚。"""
    end = L / 2 + over - hem if kind == 'xie' else 1e3
    return hemmed(S, lambda T: juan(T, L, d, kind, over, **k), [(0, 1, d / 2 + over - hem), (0, -1, d / 2 + over - hem), (1, 0, end), (-1, 0, end)], {'tile': ('q-glaze', body), 'ridge': ('q-glaze', edge)}, ('tile', None), edge)


# ---------- 石头砌的墙面 ----------
def _clip(poly, n, c):
    out = []
    for p, q in zip(poly, poly[1:] + poly[:1]):
        u, v = p[0] * n[0] + p[1] * n[1] - c, q[0] * n[0] + q[1] * n[1] - c
        if u <= 1e-9:
            out.append(p)
        if u * v < -1e-12:
            t = u / (u - v)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


def ashlar(S, poly, x=0., z=0., turn=0., row=.55, long=2.0, seed=1, tones=STONES, y=0., rough=0.):
    """一面条石墙：poly 是墙面的凸多边形（横、竖），从外面看逆时针。一块块石头，缝里深一点。rough 大于 0 是毛石：高低、长短、出进都乱一些。"""
    with S.at(x, y, z, turn):
        face = lambda pts, k: Part().face([(a, b, k) for a, b in pts], [(0, 0)] * len(pts))
        if S.far:
            S.put('lime', face(poly, 0), color=tones[0])
            return
        S.put('lime', face(poly, -.035), color=0x827d70)
        rng = np.random.default_rng(seed)
        v, hi = min(p[1] for p in poly), max(p[1] for p in poly)
        bags = [Part() for _ in tones]
        while v < hi - .02:
            h = row * (1 + rough * rng.uniform(-.8, .8))
            band = _clip(_clip(poly, (0, -1), -(v + .014)), (0, 1), v + h - .014)
            if len(band) > 2:
                a, b = min(p[0] for p in band), max(p[0] for p in band)
                u = a - rng.uniform(0, .8) * long
                while u < b:
                    w = long * rng.uniform(.65, 1.35)
                    one = _clip(_clip(band, (-1, 0), -(u + .014)), (1, 0), u + w - .014)
                    if len(one) > 2:
                        bags[rng.integers(len(tones))].add(face(one, rng.uniform(-.015, .015) * (1 + rough * 5)))
                    u += w
            v += h
        for b, c in zip(bags, tones):
            if b.f:
                S.put('lime', b, color=c)


box4 = lambda a, b, c, d: [(a, c), (b, c), (b, d), (a, d)]
mirror = lambda poly: [(-a, b) for a, b in poly[::-1]]
TOPSTONE = 0xd2cdbf


def slab_wall(S, x0, y0, x1, y1, z, high=.95, thick=.30):
    """石阶边上的矮石墙朝里（-z）的一面和压顶石。外面那一面由 ashlar 砌。x0 < x1。"""
    if x0 > x1:
        x0, y0, x1, y1 = x1, y1, x0, y0
    zi = z - thick
    S.put('lime', Part().face([(x1, y1, zi), (x0, y0, zi), (x0, y0 + high, zi), (x1, y1 + high, zi)], [(0, 0)] * 4), color=0xb9b4a6)
    # 压顶石分成几段：两头的角点埋在墙里，烘出来是黑的，只有两头有角点的话整条都跟着黑，远看像一道黑缝
    long = math.hypot(x1 - x0, y1 - y0); k = min(.3, .5 / long); at = lambda t: (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + high + .05, z + .02 - (thick + .08) / 2)  # 朝外只挑出两厘米：挑多了，从底下往上看是一道黑
    for q, r in (((0, 1),) if S.far or long < 1.2 else ((0, k), (k, .5), (.5, 1 - k), (1 - k, 1))):
        S.put('lime', Part().beam(at(q), at(r), thick + .08, .13), color=TOPSTONE)


_steps_of = stairs


def stairs(S, x, z, wide, high, run, low=0., turn=0., cheeks=True, **k):  # noqa: F811
    """同各园的踏步，再在上头往里垫一截平的：坡和台基之间有十来厘米的缝，高台上人会掉进去。"""
    _steps_of(S, x, z, wide, high, run, low, turn, cheeks, **k)
    if cheeks:
        with S.at(x, low, z, turn):
            S.block(0, -.2, wide, .5, high)


_wide_steps = steps


def steps(S, x, z, wide, high, run, low=0., turn=0., **k):  # noqa: F811
    """白石踏跺，上头同样往里垫一截平的。"""
    _wide_steps(S, x, z, wide, high, run, low, turn, **k)
    with S.at(x, low, z, turn):
        S.block(0, -.2, wide, .5, high)


def diamond(S, z0, half, run, H, wide, land, seed=1, tones=STONES):
    """「◇」形的两道石阶，贴着 z=z0 的墙：外面一臂从正中往两边升到一半，转角平台，里面一臂再折回正中。每臂平着走 run 米。"""
    h, xe, p = H / 2, half + run, .95  # 踏步比栏板朝里的一面还多伸进去四厘米：差一点就露一道黑缝
    n = round(h / .162)
    for s in (1, -1):
        t = s * math.pi / 2
        stairs(S, s * half, z0 + wide / 2 - .13, wide - .26, h, run, h, t, cheeks=False, n=n)  # 里面一臂
        S.block(s * (half + run / 2), z0 + wide / 2, run, wide, h)
        stairs(S, s * xe, z0 + wide * 1.5 - .13, wide - .26, h, run, 0., -t, cheeks=False, n=n)  # 外面一臂
        S.box('lime', land, .12, wide * 2, (s * (xe + land / 2), h - .12, z0 + wide), color=0xc9c4b6, skip='b')
        S.block(s * (xe + land / 2), z0 + wide, land, wide * 2, h)
        side = [(half, 0), (xe + land, 0), (xe + land, h + p), (xe, h + p), (half, p)]
        ashlar(S, side if s > 0 else mirror(side), z=z0 + wide * 2, seed=seed + s, tones=tones)
        ashlar(S, box4(-wide, wide, 0, h + p), s * (xe + land), z0 + wide, t, seed=seed + 4 + s, tones=tones)
        slab_wall(S, s * half, 0, s * xe, h, z0 + wide * 2)
        slab_wall(S, s * xe, h, s * (xe + land), h, z0 + wide * 2)
        slab_wall(S, s * half, H, s * xe, h, z0 + wide)
        with S.at(s * (xe + land), 0, z0 + wide, t):
            slab_wall(S, -wide, h, wide, h, 0)
        S.block(s * (half + run / 2), z0 + wide * 2 - .15, run, .3, h + p)
        S.block(s * (xe + land / 2), z0 + wide * 2 - .15, land, .3, h + p)
        S.block(s * (xe + land - .15), z0 + wide, .3, wide * 2, h + p)
        S.block(s * (half + run / 2), z0 + wide - .15, run, .3, H + p)
        tri = [(half, H), (xe, h), (xe, H)]  # 墙面露在里面一臂上头的那一块
        ashlar(S, tri if s > 0 else mirror(tri), z=z0, seed=seed + 8 + s, tones=tones)
    ashlar(S, [(-xe, 0), (xe, 0), (xe, h + p), (half, H + p), (-half, H + p), (-xe, h + p)], z=z0 + wide, seed=seed, tones=tones)
    S.box('lime', half * 2, .12, wide, (0, H - .12, z0 + wide / 2), color=0xc9c4b6, skip='b')
    slab_wall(S, -half, H, half, H, z0 + wide)
    S.block(0, z0 + wide / 2, half * 2, wide, H)
    S.block(0, z0 + wide - .15, half * 2, .3, H + p)


def foxiang_base(S):
    """托着佛香阁的石台：底是德晖殿后面的平地，台面高 20 米。"""
    H, w, a, b = 20., 41.4, -18.5, 20.
    S.block(0, (a + b) / 2, w, b - a, H)
    for s in (1, -1):
        ashlar(S, box4(-b, -a, 0, H) if s > 0 else box4(a, b, 0, H), s * w / 2, 0, s * math.pi / 2, seed=30 + s)
        ashlar(S, box4(*sorted((s * 20.2, s * w / 2)), 0, H), z=b, seed=40 + s)
        S.box('lime', .5, .2, b - a, (s * (w / 2 - .2), H - .16, (a + b) / 2), color=TOPSTONE, skip='b')
    diamond(S, b, 1.2, 19., H, 2.95, 3.0, seed=11)
    flags(S, w, b - a, H + .02, at=(0, (a + b) / 2))
    for z in (b - .2, a + .2):
        S.box('lime', w, .2, .5, (0, H - .16, z), color=TOPSTONE, skip='b')


def dehui_base(S):
    """德晖殿的台子：排云殿后头，两道石阶曲折上去，升 13.8 米。两边是毛石挡墙。"""
    H, w, a, b = 13.8, 25.2, -12., 5.
    S.block(0, (a + b) / 2, w, b - a, H)
    for s in (1, -1):
        ashlar(S, box4(*sorted((s * 13.99, s * 26.)), 0, H - .6), z=b - .02, seed=60 + s, tones=RUBBLE, rough=.4, row=.6, long=1.0)
        S.block(s * 19.3, b - 1.2, 13.4, 2.4, H - .5)
        S.box('lime', 13.4, .16, 2.4, (s * 19.3, H - .6, b - 1.2), color=0xaaa496, skip='b')
        ashlar(S, box4(-b, -a, 0, H) if s > 0 else box4(a, b, 0, H), s * w / 2, 0, s * math.pi / 2, seed=64 + s)
        fence(S, (s * (w / 2 - .2), b - .25), (s * .95, b - .25), H)
        fence(S, (s * (w / 2 - .2), b - .25), (s * (w / 2 - .2), a + 8.), H)
    diamond(S, b, .9, 13.1, H, 2.8, 3.0, seed=21)
    flags(S, w, b - a, H + .02, at=(0, (a + b) / 2))
    S.box('lime', w, .2, .5, (0, H - .16, b - .2), color=TOPSTONE, skip='b')


def ring_corridor(S):
    """石台顶上一圈回廊：朝外一面砖墙上开白格窗，朝里敞着。南面正中、东北角各有一个口。"""
    w, h, d, B = 38.2, 3.1, 2.5, .22
    zs, zn = 18.4, -16.9
    RED = 0x8c2f20

    def run(L, gaps, out):
        """一条廊子，顺 x，外面朝 +z。L 是两头拐角正中的距离；out：外墙伸到拐角外沿，不然只到里沿。"""
        far = L + d if out else L - d
        S.box('lime', far + (.3 if out else -.3), B, d + .3, color=0xbdb8aa, skip='b')
        S.block(0, 0, far, d + .3, B)
        P = np.linspace(-(L - d) / 2, (L - d) / 2, round((L - d) / 2.75) + 1)
        X = np.linspace(-(L + d) / 2, (L + d) / 2, round((L + d) / 2.75) + 1)
        with S.at(0, B, 0):
            for x in P if out else P[1:-1]:
                post(S, x, -d / 2, h, .11)
                S.block(x, -d / 2, .24, .24, h)
            if not S.far:
                for a, b in zip(P, P[1:]):
                    fringe(S, (a + .11, -d / 2), (b - .11, -d / 2), h - .22, color=RED)
                for x in X:
                    S.box('q-lacquer', .2, h, .2, (x, 0, d / 2 - .06), skip='tb')
            for a, b in zip(X, X[1:]):
                m, long = (a + b) / 2, b - a
                if any(p < m < q for p, q in gaps):
                    if not S.far:
                        fringe(S, (a + .11, d / 2 - .06), (b - .11, d / 2 - .06), h - .22, color=RED)
                    if abs(m) > 1 and abs(m) < 5:  # 正中一间是石阶口，两边两间敞着，有栏杆
                        low_rail(S, (a + .11, d / 2 - .06), (b - .11, d / 2 - .06), color=RED)
                        S.block(m, d / 2, long, .3, .9)
                    continue
                S.box('brick', long, .95, .30, (m, 0, d / 2), color=0xa9a89f, skip='tb')
                S.box('q-lacquer', long, .1, .36, (m, .95, d / 2), skip='')
                c = 3 if not S.far else 1
                k = long / c
                for f in (0, math.pi):
                    q = Part()
                    for j in range(c):
                        q.quad((-long / 2 + k * j, 1.05, .05), (-long / 2 + k * (j + 1), 1.05, .05), (-long / 2 + k * (j + 1), h - .3, .05), (-long / 2 + k * j, h - .3, .05), [(.004, .68), (.246, .68), (.246, .996), (.004, .996)])
                    S.put('q-lattice', q, (m, 0, d / 2), f)
                S.block(m, d / 2, long, .3, h)
            for t in (0, math.pi):
                strip(S, X[0], X[-1], d / 2 - .04, h, t)

    with S.at(0, 0, zs):
        run(w, [(-2.9, 2.9)], True)
    with S.at(0, 0, zn, math.pi):
        run(w, [(-18.0, -14.6)], True)
    L = zs - zn
    for s in (1, -1):
        with S.at(s * w / 2, 0, (zs + zn) / 2, s * math.pi / 2):
            run(L, [], False)
    with S.at(0, B + h + .24, 0):
        for z in (zs, zn):
            with S.at(0, 0, z):
                roll(S, w + d, d, 'xie', .72, step=1.0)
        for s in (1, -1):
            with S.at(s * w / 2, -.02, (zs + zn) / 2, math.pi / 2):
                roll(S, L - .6, d, 'xuan', .72, run=True, step=1.0)


# ---------- 佛香阁 ----------
def storey8(S, y, r, rin, h, k, base=False, words=None, dh=.6, opened=(), pin=.2):
    """八面楼的一层：外圈廊柱（一面三间）、梁枋、斗拱，里圈隔扇。返回斗拱顶多高。"""
    off, half = r * C8, r * S8
    with S.at(0, y, 0):
        for i in range(8):
            with S.at(0, 0, 0, i * math.pi / 4):
                X = bays(2 * half, 3, 1.25)
                for x in X[1:]:
                    if S.far:
                        S.box('q-lacquer', pin * 1.7, h, pin * 1.7, (x, 0, off), skip='tb')
                    else:
                        S.put('q-lacquer', pillar(), (x, 0, off), scale=(pin, h, pin))
                        if base:
                            S.put('q-marble', foot(), (x, 0, off), scale=(pin, 1, pin), color=MARBLE)
                    if base:
                        S.block(x, off, pin * 2, pin * 2, h)
                beams(S, X if not S.far else X[[0, -1]], off, h, 0, k, small=not S.far, over=.10)
                dou(S, X[[0, -1]], off, h, 0, dh, 1.05 if base else 1.9, .5)
                if not S.far:
                    for a, b in zip(X, X[1:]):
                        fringe(S, (a + pin, off), (b - pin, off), h - 1.02 * k)
                        if not base or i % 2:
                            low_rail(S, (a + pin, off), (b - pin, off), color=0x8c2f20, seat=False)
                e, z = rin * S8, rin * C8
                W = bays(2 * e, 3, 1.25)
                for j, (a, b) in enumerate(zip(W, W[1:])):
                    if (i, j) in opened:
                        S.box('q-lacquer', b - a, h - 3.6, .16, ((a + b) / 2, 3.6, z), skip='lr')
                        for s in (1, -1):
                            S.box('q-lacquer', .10, 3.6, (b - a) * .46, ((a + b) / 2 + s * ((b - a) / 2 - .10), 0, z - (b - a) * .24), skip='b')
                        continue
                    screen(S, a, b, 0, h - .1, z, 'door' if j == 1 else 'window')
                    if base:
                        S.block((a + b) / 2, z - .1, b - a + .1, .4, h)
        S.put('q-lacquer', octa(r - .08, h, r - .08, h + dh))
        S.put('timber', octa(rin - .1, 0, r - .05, 0), (0, h - .15, 0), color=0x3a6a63)  # 廊子的顶
        if words:
            plaque(S, words, h - .92, off + .30, .82, flat=True)
    return y + h + dh


def drum8(S, y, r, h, board):
    """两层当中：一圈彩画枋子、斗拱，外面挂一圈檐板，顶上是楼面。"""
    with S.at(0, y, 0):
        S.put('q-lacquer', octa(r - .1, -.3, r - .1, h))
        X = np.array([-r * S8, r * S8])
        for i in range(8):
            with S.at(0, 0, 0, i * math.pi / 4):
                beams(S, X, r * C8 - .06, h * .62, 0, h * .8, small=False, over=.05)
                if not S.far:
                    dou(S, X, r * C8 - .06, h * .62, 0, h * .38, 1.0, .34)
        S.put('timber', Part().lathe([(r, h - .02), (board, h - .02), (board, h + .62), (r - .8, h + .62)], 8, *WHOLE), color=0x54332a)
        if not S.far:
            for a in (.02, .52):
                S.put('q-gilt', octa(board + .012, h + a, board + .012, h + a + .04))
    return y + h + .62


def tower(S):
    """佛香阁下半截：台基、头一层、头一重檐和平座。八面，三层，四重檐，黄瓦绿边，连台基、宝顶一共约 41 米；面数多，分两件做，摆在同一处。"""
    LANE[0] = .42
    B, P = 1.3, 11.7
    prof = [(P + e, t * B) for e, t in (Q.SUMERU if not S.far else [(.14, 0), (0, .5), (.16, 1.)])]
    S.put('q-marble', Part().lathe(prof, 8, *WHOLE), color=MARBLE)
    S.put('brick', octa(P + .1, 0, 0, 0), (0, B + .015, 0), color=0x8f8c83)
    for i in range(4):
        S.block(0, 0, 2 * P * S8 + .1, 2 * P * C8, B, 0, i * math.pi / 4)
    for i in range(8):
        with S.at(0, 0, 0, i * math.pi / 4):
            z, e = P * C8, P * S8
            if i % 2 == 0:
                steps(S, 0, z + .16, 4.2, B, 2.3)
                fence(S, (-e, z - .05), (-2.4, z - .05), B)
                fence(S, (2.4, z - .05), (e, z - .05), B)
            else:
                fence(S, (-e, z - .05), (e, z - .05), B)
    y = storey8(S, B, 10.4, 7.9, 6.0, 1., base=True, words='雲外天香', dh=.62, opened=((0, 1), (4, 1), (2, 1), (6, 1)), pin=.27)
    with S.at(0, y - .04, 0):
        eave8(S, 10.4, 8.75, 1.95, 2.0)
    drum8(S, y + 1.95, 8.75, 1.25, 9.55)
    LANE[0] = .33
    S.pitch(0, 0, 22, 22, B + 7, y + 4, B + 7, .1, True)
    if S.far:
        return
    # 屋里：八根大柱、天花、当中一尊披斗篷的坐像（示意）
    with S.at(0, B, 0):
        for i in range(8):
            a = T8 + i * math.pi / 4
            x, z = math.sin(a) * 5.2, math.cos(a) * 5.2
            S.put('q-lacquer', pillar(), (x, 0, z), scale=(.36, 6., .36)).put('q-marble', foot(), (x, 0, z), scale=(.36, 1, .36), color=MARBLE)
            S.block(x, z, .7, .7, 6)
        S.put('q-paint', cell(octa(0, 0, 7.9, 0), 'teal'), (0, 5.75, 0))
        S.put('q-paint', cell(octa(0, 0, 4.2, 0), 'navy'), (0, 5.70, 0))
        sumeru(S, 3.6, 2.6, 1.15, at=(0, 0, -.8))
        S.block(0, -.8, 4.0, 3.0, 4.2)
        with S.at(0, 1.15, -.8):
            lotus_seat(S, 1.25, .5, None)
            sitter(S, (0, .48, .05), 1.55, 0xa8752a)
            halo(S, 2.1, -.62, 1.55)
        table(S, 0, 1.4, 2.6, .7, 1.0, color=0x8c2f20)
        for s in (1, -1):
            vase(S, s * 1.0, 1.0, 1.4, .7, 0x5d7f92)


def tower_top(S):
    """佛香阁上半截：二层、三层、顶子和宝顶。"""
    LANE[0] = .48
    y = 1.3 + 6.0 + .62 + 1.95 + 1.25 + .62
    y = storey8(S, y, 9.15, 7.2, 4.6, .92, words='氣象昭回', dh=.56, pin=.24)
    with S.at(0, y - .04, 0):
        eave8(S, 9.15, 7.6, 1.8, 1.85)
    y = drum8(S, y + 1.8, 7.6, 1.15, 8.35)
    y = storey8(S, y, 7.95, 6.2, 4.3, .88, words='式揚風教', dh=.54, pin=.22)
    with S.at(0, y - .04, 0):
        eave8(S, 7.95, 6.75, 1.7, 1.5)
    y += 1.44
    with S.at(0, y, 0):
        S.put('q-lacquer', octa(6.6, -.3, 6.6, 1.3))
        X = np.array([-6.65 * S8, 6.65 * S8])
        for i in range(8):
            with S.at(0, 0, 0, i * math.pi / 4):
                beams(S, X, 6.65 * C8, .82, 0, .85, small=False, over=.06)
                dou(S, X, 6.65 * C8, .82, 0, .5, .6, .5)
    y += 1.30
    peak = 41. - 3.5
    say('佛香阁', '顶层檐口', round(y, 2), '屋面升', round(peak - y, 2))
    with S.at(0, y, 0):
        tent8(S, 6.65, peak - y, 1.8, .7)
    prof = [(1.0, -.5), (1.05, .05), (.62, .30), (.55, .62), (.95, .92), (1.0, 1.35), (.70, 1.62), (.42, 1.85), (.55, 2.10), (.52, 2.45), (.26, 2.75), (.12, 3.1), (0, 3.5)]
    n = 8 if S.far else 20
    S.put('q-glaze', Part().lathe(prof[:6], n), (0, peak, 0), color=GRN).put('q-gilt', Part().lathe(prof[5:], n), (0, peak, 0))
    S.pitch(0, 0, 20, 20, 16, 41, 16, .1, True)
    LANE[0] = .33


# ---------- 官式殿 ----------
def leafs(S, a, b, z, hh):
    """后檐正中开着的两扇门，贴着门框站住。"""
    t = min(.62, hh * .16)
    S.box('q-lacquer', b - a, .13, .2, ((a + b) / 2, hh - t - .03, z), skip='lr')
    S.box('q-lacquer', b - a, t, .06, ((a + b) / 2, hh - t, z), skip='lr')
    for s in (1, -1):
        S.box('q-lacquer', .08, hh - t, (b - a) * .44, ((a + b) / 2 + s * ((b - a) / 2 - .14), 0, z - (b - a) * .23), skip='b')


def lid(S, w, d, y, front=0.):
    """屋里的天花。"""
    a, b, c, e = -w / 2 + .3, w / 2 - .3, -d / 2 + .3, d / 2 - front - .3
    S.put('q-paint', cell(Part().quad((a, y, c), (b, y, c), (b, y, e), (a, y, e)), 'teal'))


def court_hall(S, w, d, h, nx, nz, base, thru=True, hem=0., wide=None, words=None, rest=None, front='wd', side='r', back=None, **k):
    """带台基的官式殿。thru：前后正中都开着门，能穿过去；不然门关着，屋里没有做。"""
    X, m = bays(w, nx, k.get('mid', 1.3)), nx // 2
    if base > .5:
        seat(S, w + 2.2, d + 2.2, base)
    else:
        plinth(S, w + 2.3, d + 2.3, base, steps_=False)
    S.box('brick', w + 2, .02, d + 2, (0, base, 0), color=0x99958a, skip='blrfk')
    wide = wide or X[m + 1] - X[m] + .6
    for s in (1, -1) if thru else (1,):
        with S.at(0, 0, 0, 0 if s > 0 else math.pi):
            stairs(S, 0, d / 2 + 1.25, wide, base, max(.7, base * 1.95), n=max(2, round(base / .16)))
    HEM[0] = hem

    def room(T, w_, d_, h_, tall, rec):
        with T.at(0, 0, 0, math.pi):
            leafs(T, X[m], X[m + 1], d / 2 - .05, h - tall)
        lid(T, w, d, h - .12, rec)
        if rest:
            rest(T, w, d, h)
    one = k.get('eaves', 1) == 1
    with S.at(0, base, 0):
        top = qhall(S, w, d, h, nx, nz, front=front, back=''.join('o' if i == m else 'w' for i in range(nx)) if thru else back or 'r', side=side, open_=1 if thru else 0, inside=room if thru else None, **k)
        if words:
            plaque(S, words, h - .90 if one else h + k['dh'] + (k['over'] + k['inn']) * .42, d / 2 + (.75 if one else .55), 1.0, flat=True)
    HEM[0] = 0.
    say('殿高', round(base + top, 2))
    return base + top


def inner_posts(S, xs, zs, h, pin=.26):
    for x in xs:
        for z in zs:
            S.put('q-lacquer', pillar(), (x, 0, z), scale=(pin, h, pin)).put('q-marble', foot(), (x, 0, z), scale=(pin, 1, pin), color=MARBLE)
            S.block(x, z, pin * 2, pin * 2, h)


def throne_room(S, X, w, d, h, zs, back=-3.0):
    """正殿里：地平台上宝座、屏风、香几，两边椅子、书架。摆法是示意。"""
    inner_posts(S, X, zs, h, .28)
    with S.at(0, 0, back):
        dais(S, 0, 6.6, 3.6, .36)
        folds(S, -1.3, 5.2, 2.9, .36)
        with S.at(0, .37, -.1):
            throne(S)
        S.block(0, -.6, 6.6, 2.4, 2.4)
        for s in (1, -1):
            censer(S, s * 2.5, 1.2)
            table(S, s * 7.0, -.9, 1.6, .5, .86, color=TAN)
            vase(S, s * 7.0, .86, -.9, 1.1, (0x5d7f92, 0xb9c4bd)[s > 0])
    for s in (1, -1):
        for z in (-1.4, 1.2):
            chair_(S, s * 9.4, z, -s * math.pi / 2)
        table(S, s * 9.4, -.1, .5, .5, .76)
        shelf_(S, s * 8.4, -d / 2 + 1.1, 2.0, 2.2, 0, 6 + s)


def paiyun(S):
    """排云殿：重檐歇山黄瓦，七间五进，前面有廊，前后正中都通。"""
    X = bays(23.4, 7, 1.3)
    court_hall(S, 23.4, 16.2, 5.2, 7, 5, .62, words='排雲殿', rest=lambda T, w, d, h: throne_room(T, X[2:6], w, d, h, (-3.6, 3.4)), wide=6.0, kind='xie', eaves=2, over=1.8, inn=1.9, recess=2.0, rise=5.4, band=.5, dh=.68, step=.72, skin=YY, pin=.28)


def dehui_room(S, w, d, h):
    for s in (1, -1):
        couch(S, s * 4.4, -1.7, 1.9)
        table(S, s * 6.2, -2.2, 1.0, .5, .86, color=TAN)
        vase(S, s * 6.2, .86, -2.2, 1.0, 0x5d7f92)
        for z in (-.6, 1.0):
            chair_(S, s * 7.6, z, -s * math.pi / 2)


def dehui(S):
    court_hall(S, 18.4, 8.6, 4.2, 5, 3, .42, hem=.55, words='德暉殿', rest=dehui_room, kind='xie', eaves=1, over=1.4, recess=1.5, rise=3.6, dh=.5, step=.7, k=.86, skin=YG, pin=.22)


def studs():
    """门钉：一扇门上七路五排。"""
    p, one = Part(), Part().lathe([(.05, 0), (.035, .03), (0, .045)], 5)
    for i in range(5):
        for j in range(7):
            p.add(one, spin('x', math.pi / 2), A((i - 2) * .32, .3 + j * .357, 0))
    return p


def gate(S, n, w, d, h, base, words, k, dh, rise, over=1.4, skin=YY, roll_=False):
    """宫门：前后敞着，当中一排柱子间装门，正中两扇大门开着。"""
    plinth(S, w + 1.8, d + 1.9, base, steps_=False)
    S.box('brick', w + 1.6, .02, d + 1.7, (0, base, 0), color=0x99958a, skip='blrfk')
    X, m, top = bays(w, n, 1.3), n // 2, 3.3
    for s in (1, -1):
        with S.at(0, 0, 0, 0 if s > 0 else math.pi):
            stairs(S, 0, d / 2 + .95, X[m + 2] - X[m - 1] - .3 if n > 3 else X[2] - X[1] + .6, base, base * 2, n=max(2, round(base / .16)))
    with S.at(0, base, 0):
        body = lambda: qhall(S, w, d, h, n, 2, 'xie', 1, over=over, front='o', back='o', side='r', rise=rise, k=k, dh=dh, step=.68, skin=skin, pin=.22)
        with_juan(body) if roll_ else body()
        for s in (1, -1):
            S.block(s * w / 2, 0, .6, d, h)
        lid(S, w, d, h - .12)
        for i in range(n):
            a, b = X[i], X[i + 1]
            c, L = (a + b) / 2, b - a
            if i:
                S.put('q-lacquer', pillar(), (a, 0, 0), scale=(.22, h, .22))
                S.block(a, 0, .5, .5, h)
            S.box('q-lacquer', L, h - top, .14, (c, top, 0), skip='tlr')
            if i == m:
                for s in (1, -1):
                    S.box('q-lacquer', .10, top - .05, L * .46, (c + s * (L / 2 - .30), .03, -L * .24), skip='b')
                    S.block(c + s * (L / 2 - .30), -L * .24, .2, L * .46, h)
                    if not S.far:
                        S.put('q-gilt', stamp('studs', studs), (c + s * (L / 2 - .36), .1, -L * .24), -s * math.pi / 2, scale=(L * .26, 1, 1))
                continue
            if n > 3 and abs(i - m) == 1:
                S.box('q-lacquer', L - .2, top, .10, (c, 0, 0), skip='b')
                if not S.far:
                    for f in (0, math.pi):
                        with S.at(c, .1, 0, f):
                            for s in (1, -1):
                                S.put('q-gilt', stamp('studs', studs), (s * L * .235, 0, .055), scale=(L * .25, 1, 1))
            else:
                S.box('q-wall', L, top, .3, (c, 0, 0), skip='tlr')
            S.block(c, 0, L, .4, h)
        if words:
            plaque(S, words, h - .95, d / 2 + .55, .95, flat=True)


def with_juan(fn):
    """官式殿换成没有正脊的卷棚顶（灰瓦）：仁寿殿、东宫门都是这样。"""
    was = Q.roof

    def go(T, w, d, r, kind='xie', tile='tile', color=None, trim='ridge', tcolor=None, over=2., **_):
        with T.at(0, .30, 0):
            juan(T, w - 2 * over, d - 2 * over, 'xie', over, tile, color, trim, tcolor, gable='white', gcolor=0xc8bfa8)
    Q.roof = go
    try:
        fn()
    finally:
        Q.roof = was


def wing(S):
    """排云门、二宫门里的配殿：五间，前面有廊，黄瓦。屋里没有做，门关着。"""
    court_hall(S, 17.2, 7.4, 4.0, 5, 2, .42, False, wide=3.6, kind='xie', eaves=1, over=1.3, recess=1.4, rise=3.2, dh=.46, step=.7, k=.82, skin=YY, pin=.2)


def ear(S):
    court_hall(S, 10.4, 6.0, 3.8, 3, 2, .30, False, wide=3.4, kind='xie', eaves=1, over=1.2, recess=1.3, rise=2.7, dh=.42, step=.7, k=.78, skin=YY, pin=.19)


def small_hall(S):
    """宝云阁四面的小殿：三间，绿瓦黄边。"""
    court_hall(S, 7.4, 4.0, 3.2, 3, 1, .34, False, .4, wide=2.6, kind='xie', eaves=1, over=1.0, rise=2.1, dh=.34, step=.7, k=.66, skin=GY, pin=.16)


# ---------- 台子 ----------
def stone_deck(S, x0, x1, z0, z1, H, seed, faces='sew'):
    """白石台子一块：条石墙身、压面石、方砖面。"""
    cx, cz, w, d = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    S.block(cx, cz, w, d, H)
    light = (0xd6d1c3, 0xcbc6b8, 0xdcd8cb, 0xc4bfb1)
    for f, (x, z, t, L) in dict(s=(cx, z1, 0, w), n=(cx, z0, math.pi, w), e=(x1, cz, math.pi / 2, d), w=(x0, cz, -math.pi / 2, d)).items():
        if f in faces:
            ashlar(S, box4(-L / 2, L / 2, 0, H - .2), x, z, t, row=.5, long=1.6, seed=seed, tones=light)
    S.box('lime', w + .16, .2, d + .16, (cx, H - .2, cz), color=0xd9d5c8, skip='b')
    flags(S, w - .8, d - .8, H + .015, at=(cx, cz))


def paiyun_deck(S):
    """排云殿的台子，前面三道石阶。原点在 z=73。"""
    H = 3.6
    stone_deck(S, -16, 16, -13, 12, H, 5)
    for s in (1, -1):
        stone_deck(S, *sorted((s * 16, s * 30)), -13, 3, H - .004, 7 + s)
        steps(S, s * 9.4, 12.1, 2.8, H, 7.0)
        for a, b in (((11.2, 11.8), (15.8, 11.8)), ((7.6, 11.8), (3.9, 11.8)), ((15.8, 11.8), (15.8, 3.)), ((15.8, 2.8), (29.8, 2.8)), ((29.8, 2.8), (29.8, -12.8))):
            fence(S, (s * a[0], a[1]), (s * b[0], b[1]), H)
    steps(S, 0, 12.1, 6.4, H, 7.0, carved_=2.2)


def gate_deck(S):
    """二宫门的台子：横贯两边，正中前面一道石阶。原点在 z=106.5。"""
    H = 3.6
    stone_deck(S, -39, 39, -3.5, 3.5, H, 9)
    steps(S, 0, 3.6, 6.0, H, 7.0, carved_=2.0)
    for s in (1, -1):
        fence(S, (s * 3.3, 3.2), (s * 38.8, 3.2), H, gap=1.9)


def pool_bridge(S):
    """二宫门前两方水池当中的石桥和池边栏杆。"""
    S.box('q-marble', 6.0, .16, 8.6, color=0xd6d1c3, skip='b')
    S.block(0, 0, 6.0, 8.6, .16)
    for s in (1, -1):
        fence(S, (s * 2.85, -4.2), (s * 2.85, 4.2), .16)
        for z in (3.75, -3.75):
            S.box('lime', 10.4, .16, .5, (s * 8.2, 0, z), color=0xcbc6b8, skip='b')
            fence(S, (s * 3.3, z), (s * 13.3, z), .16)
        S.box('lime', .5, .16, 8.0, (s * 13.3, 0, 0), color=0xcbc6b8, skip='b')
        fence(S, (s * 13.3, -3.75), (s * 13.3, 3.75), .16)


# ---------- 牌楼 ----------
def pailou7(S, widths, words, back, high, skin):
    """四柱七楼的木牌楼：柱子不出头，三间正楼，当中和两头夹着小楼。"""
    xs = np.concatenate([[0], np.cumsum(widths)]) - sum(widths) / 2
    lift = [high, high + 1.35, high]
    for j, x in enumerate(xs):
        top = max(lift[i] for i in (j - 1, j) if 0 <= i < 3)
        S.put('q-lacquer', Part().lathe([(.30, 0), (.28, top)], 6 if S.far else 12), (x, 0, 0))
        S.box('q-marble', .98, 1.5, .98, (x, 0, 0), color=0xc9c4b6, skip='b')
        S.block(x, 0, 1.0, 1.0, top)
        if not S.far:
            S.box('q-marble', 1.08, .14, 1.08, (x, 1.5, 0), color=0xc9c4b6)
            for f in (1, -1):
                S.put('q-lacquer', Part().beam((0, .3, f * 2.0), (0, high - .8, f * .15), .18, .18), (x, 0, 0))
                S.box('q-marble', .5, .4, .5, (x, 0, f * 2.05), color=0xc9c4b6)
                S.block(x, f * 1.8, .4, .9, 1.4)
    for i in range(3):
        a, b, y = xs[i] + .26, xs[i + 1] - .26, lift[i]
        w, c = b - a, (a + b) / 2
        for f in (1, -1):
            t, X = (0., [a, b]) if f > 0 else (math.pi, [-b, -a])
            for name, y0, y1, z in (('small', y - 2.0, y - 1.55, .17), ('board', y - 1.55, y - .55, .07), ('big', y - .55, y, .19)):
                v0, v1 = V(name)
                S.put('q-paint', Part().quad((X[0], y0, z), (X[1], y0, z), (X[1], y1, z), (X[0], y1, z), [(0, v0), (1, v0), (1, v1), (0, v1)]), turn=t)
        S.box('q-lacquer', w, .46, .33, (c, y - 2.0, 0), skip='lrfk')
        S.box('q-lacquer', w, .56, .37, (c, y - .555, 0), skip='lrfk')
        if not S.far:
            for s, x in ((1, a), (-1, b)):
                S.put('q-paint', cell(Part().slab([(0, 0), (0, -.6), (.22, -.45), (.55, -.22), (1.0, 0)], .12), 'green'), (x, y - 2.0, 0), scale=(s, 1, 1))
        L = w - (1.6 if i == 1 else .95)
        for f in (0, math.pi):
            dou(S, np.array([-L / 2, L / 2]) + (c if f == 0 else -c), .16, y, f, .62, .5, .46)
        with S.at(c, y + .56, 0):
            redress(S, lambda T: Q.roof(T, L + 1.0, 2.2, 1.15, 'xie', over=.6, solid=False, lite=True, ends=not S.far, gable=.5, **skin), Q.SWAP)
    for j, x in enumerate(xs):  # 夹楼、边楼
        inner = j in (1, 2)
        y, q = high + (.55 if inner else 0), x + (0 if inner else math.copysign(.35, x))
        for f in (0, math.pi):
            dou(S, np.array([-.55, .55]) + (q if f == 0 else -q), .16, y, f, .42, .5, .34)
        with S.at(q, y + .36, 0):
            redress(S, lambda T: Q.roof(T, 1.75, 1.7, .75, 'xie', over=.45, solid=False, lite=True, ends=not S.far, gable=.5, **skin), Q.SWAP)
    for f, text in ((0, words), (math.pi, back)) if words else ():
        with S.at(0, 0, 0, f):
            plaque(S, text, lift[1] - 1.52, .10, .92, flat=True)


# ---------- 转轮藏、碑、铜亭 ----------
def wheel(S):
    """转轮藏两边的亭子：八角，上下两层，绿瓦黄边；里头一座八面的木经架。经架样子是示意。"""
    r, h, T = 3.0, 3.1, .5
    S.put('brick', octa(r + 1.0, 0, r + 1.0, T - .12), color=0xa9a89f).put('lime', octa(r + 1.08, T - .13, r + 1.08, T), color=0xc9c4b6).put('lime', octa(r + 1.08, T, 0, T), color=0xc9c4b6)
    for i in range(4):
        S.block(0, 0, 2 * (r + 1) * S8, 2 * (r + 1) * C8, T, 0, i * math.pi / 4)
    for i in (0, 4):
        with S.at(0, 0, 0, i * math.pi / 4):
            stairs(S, 0, (r + 1.05) * C8, 2.0, T, .9, n=3)
    with S.at(0, T, 0):
        for y, R, hh in ((0, r, h), (h + 1.35, r - .85, 2.2)):
            for i in range(8):
                with S.at(0, y, 0, i * math.pi / 4):
                    e, z = R * S8, R * C8
                    post(S, e, z, hh, .13)
                    beams(S, np.array([-e, e]), z, hh, 0, .5, small=False, over=.06)
                    if y:
                        low_rail(S, (-e + .1, z), (e - .1, z), color=0x8c2f20, seat=False)
                        continue
                    S.block(e, z, .3, .3, hh)
                    if i % 4:
                        low_rail(S, (-e + .13, z), (e - .13, z), color=0x8c2f20)
                    if not S.far:
                        fringe(S, (-e + .13, z), (e - .13, z), hh - .32)
        with S.at(0, h + .04, 0):
            eave8(S, r, r - .9, .85, 1.05, .4, GRN, YEL)
        S.put('q-lacquer', octa(r - .95, h - .1, r - .95, h + 1.35))
        with S.at(0, h + 3.59, 0):
            tent8(S, r - .85, 1.9, .85, .4, GRN, YEL)
            S.put('q-glaze', Part().lathe([(.22, 1.75), (.28, 1.95), (.14, 2.1), (.24, 2.35), (0, 2.75)], 6 if S.far else 12), color=YEL)
        S.put('q-lacquer', octa(1.35, 0, 1.35, .5)).put('q-gilt', octa(1.42, .5, 1.42, .62)).put('q-lacquer', octa(1.2, .62, 1.2, 4.9))
        if not S.far:
            for i in range(8):
                with S.at(0, 0, 0, i * math.pi / 4):
                    for k, y in enumerate(np.arange(.85, 4.6, .52)):
                        S.box('tint', .74, .40, .05, (0, y, 1.2 * C8), color=(0x3a5a4c, 0x7a5a30)[k % 2], skip='kb')
                    S.box('q-gilt', .05, 4.2, .05, (1.2 * S8, .62, 1.2 * C8), skip='tb')
        S.block(0, 0, 2.6, 2.6, 5)


def stele(S):
    """万寿山昆明湖碑：连座高 9.87 米。碑上的字没有刻，只留一块磨平的面。"""
    sumeru(S, 4.6, 3.6, 1.5, 'lime', 0xc4bfb1)
    sumeru(S, 3.6, 2.6, .9, 'lime', 0xcfcabc, at=(0, 1.5, 0))
    S.box('lime', 2.5, 5.1, 1.5, (0, 2.4, 0), color=0xcac5b7, skip='b')
    S.box('lime', 1.9, 4.5, 1.56, (0, 2.7, 0), color=0xd8d4c8, skip='tb')
    for y, w, d, h in ((7.5, 3.1, 2.1, .26), (7.76, 2.8, 1.8, .22), (7.98, 3.3, 2.3, .18)):
        S.box('lime', w, h, d, (0, y, 0), color=0xbdb8aa, skip='')
    q = math.pi / 4
    S.put('lime', Part().lathe([(2.45, 0), (2.5, .10), (1.6, .42), (.8, .85), (.42, .95)], 4, q, q + 2 * math.pi, sz=.72), (0, 8.16, 0), color=0xb7b2a4)
    S.put('lime', Part().lathe([(.42, .9), (.5, 1.05), (.36, 1.25), (.40, 1.42), (.2, 1.6), (0, 1.71)], 8 if S.far else 14), (0, 8.16, 0), color=0xc9c4b6)
    S.block(0, 0, 4.9, 3.9, 9.8)


def bronze(S):
    """宝云阁铜亭：重檐歇山，柱、枋、窗、瓦都是铜的。门窗关着，里头没有做。"""
    base = 1.35
    seat(S, 7.6, 7.0, base)
    steps(S, 0, 3.66, 2.4, base, 2.4)
    flags(S, 7.2, 6.6, base + .01)
    for a, b in (((-3.7, 3.4), (-1.5, 3.4)), ((1.5, 3.4), (3.7, 3.4)), ((3.7, 3.4), (3.7, -3.4)), ((3.7, -3.4), (-3.7, -3.4)), ((-3.7, -3.4), (-3.7, 3.4))):
        fence(S, a, b, base)
    T = Site(S.era, S.far)
    T.o, T.a = S.o + A(0, base, 0), S.a
    w, d, h = 4.6, 4.0, 2.55
    top = qhall(T, w, d, h, 3, 3, 'xie', 2, over=.78, front='d', back='d', side='w', rise=1.30, dh=.24, step=.5, k=.46, inn=.62, band=.16, pin=.12, mid=1.2, skin=GREY)
    say('铜亭高', round(base + top, 2))
    if not S.far:
        for t, L, z in ((0, w, d / 2), (math.pi, w, d / 2), (math.pi / 2, d, w / 2), (-math.pi / 2, d, w / 2)):
            with T.at(0, 0, 0, t):
                for x in np.arange(-L / 2 + .2, L / 2 - .1, .2):
                    T.box('q-bronze', .03, 1.3, .03, (x, .72, z - .02), skip='tbk')
                for y in np.arange(.72, 2.05, .2):
                    T.box('q-bronze', L - .2, .03, .03, (0, y, z - .018), skip='lrk')
    for part in T.bag.values():
        S.bag.setdefault(('q-bronze', None), Part()).add(part)
    S.solid += T.solid


# ---------- 琉璃砖房 ----------
def niche_frame():
    pts = [(-.27, 0), (.27, 0), (.27, .36), (.18, .54), (0, .62), (-.18, .54), (-.27, .36)]
    return Part().face([(x, y, .02) for x, y in pts], [(0, 0)] * 7)


def niches(S, x0, x1, y0, y1, z, turn=0., gap=.70, skip=()):
    """墙上一排排小佛龛：绿框、黄底，里头一尊穿袍的小坐像，只有大形。"""
    if S.far:
        return
    nx, ny = max(1, round((x1 - x0) / gap)), max(1, round((y1 - y0) / (gap * 1.05)))
    a, b = (x1 - x0) / nx, (y1 - y0) / ny
    figure = lambda: Part().lathe([(.18, .03), (.16, .12), (.085, .21), (.085, .30), (.058, .40), (0, .48)], 4, math.pi / 4, math.pi * 2.25, sz=.62)
    with S.at(0, 0, 0, turn):
        for i in range(nx):
            x = x0 + a * (i + .5)
            for j in range(ny):
                y = y0 + b * j + .05
                if any(p < x < q and y < t for p, q, t in skip):
                    continue
                S.put('q-glaze', stamp('niche', niche_frame), (x, y, z), scale=(a / gap, b / (gap * 1.05), 1), color=GRN if (i + j) % 2 else 0x3a6f7c)
                S.put('q-glaze', stamp('niche-fig', figure), (x, y, z + .06), color=0xd6a03c)


BRICK_Y = 0xc9952f
TILED = dict(Q.SWAP, dou=('q-glaze', GRN), dark=('q-glaze', 0x2b5a4b))


def zhihui(S):
    """智慧海：两层，砖石发券，没有一根木梁；墙面贴满琉璃小佛龛，黄瓦绿边歇山顶。正中的门开着，里头一座坐像（示意）。"""
    B, w, d, H1, H2, thick = .75, 25.0, 10.6, 5.7, 3.5, 1.5
    L, SIDES = w / 3, ((0, 0), (math.pi, 0), (math.pi / 2, 1), (-math.pi / 2, 1))
    seat(S, w + 1.6, d + 1.6, B)
    with S.at(0, B, 0):
        S.box('brick', w, .02, d, color=0x99958a, skip='blrfk')
        for t, side in SIDES:
            with S.at(0, 0, 0, t):
                W, z = (d, w / 2) if side else (w, d / 2)
                S.box('q-glaze', W + .12, .32, .16, (0, H1 - .55, z), color=GRN, skip='k')
                S.box('q-glaze', W + .16, .24, .24, (0, H1 - .24, z), color=YEL, skip='k')
                if side:
                    S.box('q-glaze', W, H1, thick, (0, 0, z - thick / 2), color=BRICK_Y, skip='tblr')
                    S.box('q-marble', W + .1, .8, .12, (0, 0, z), color=0xc9c4b6, skip='bk')
                    S.block(0, z - thick / 2, W, thick, H1)
                    niches(S, -W / 2 + .4, W / 2 - .4, .95, H1 - .65, z + .02)
                    continue
                with S.at(0, -B, 0):
                    stairs(S, 0, z + .95, 4.2, B, 1.5, n=5)
                for i in (-1, 0, 1):
                    with S.at(i * L, 0, z - thick / 2):
                        archwall(S, L, H1, thick, 2.5, 3.8, 'q-glaze', BRICK_Y)
                        if i:  # 两边的门关着
                            S.box('q-lacquer', 2.5, 3.8, .12, (0, 0, .15), skip='b')
                            S.block(0, 0, 2.5, .6, 4)
                niches(S, -w / 2 + .4, w / 2 - .4, .95, H1 - .65, z + .02, skip=[(i * L - 1.85, i * L + 1.85, 5.2 if i == 0 else 4.15) for i in (-1, 0, 1)])
                plaque(S, '智慧海' if t == 0 else '吉祥雲', 4.25, z + .10, .74, flat=True)
        half, spring = (d - 2 * thick) / 2, 3.95  # 屋里：长长一道券顶
        if not S.far:
            p, q = Part(), lambda a, x: (x, spring + math.sin(a) * 1.6, math.cos(a) * half)
            for k in range(12):
                a0, a1 = math.pi * k / 12, math.pi * (k + 1) / 12
                p.quad(q(a0, w / 2 - thick), q(a0, -w / 2 + thick), q(a1, -w / 2 + thick), q(a1, w / 2 - thick))
            S.put('white', p, color=0xc7bda4)
            sumeru(S, 3.4, 2.0, 1.0, 'q-marble', at=(0, 0, -1.2))
            S.block(0, -1.2, 3.8, 2.2, 4)
            with S.at(0, 1.0, -1.2):
                lotus_seat(S, .95, .4, None)
                sitter(S, (0, .38, .03), 1.02, 0x9c6a2c)
                halo(S, 1.42, -.5, 1.1)
            for s in (1, -1):
                table(S, s * 4.2, -2.2, 2.2, .6, .95, color=0x8c2f20)
        S.block(0, 0, w, d, H1 + 6, H1 - .3)
        HEM[0] = .5
        with S.at(0, H1, 0):
            redress(S, lambda T: Q.skirt(T, w + 2.0, d + 2.0, 1.9, 1.15, over=1.0, solid=False, lite=True, **YG), TILED)
        w2, d2, y = w - 1.8, d - 1.8, H1 + 1.25
        S.box('q-glaze', w2, H2 + .8, d2, (0, H1 + .3, 0), color=BRICK_Y, skip='tb')
        for t, side in SIDES:
            W, z = (d2, w2 / 2) if side else (w2, d2 / 2)
            niches(S, -W / 2 + .3, W / 2 - .3, y, y + 2.0, z + .02, t)
            with S.at(0, 0, 0, t):
                S.box('q-glaze', W + .1, .36, .16, (0, H1 + H2 + .3, z), color=GRN, skip='k')
                S.box('q-glaze', W + .16, .26, .26, (0, H1 + H2 + .70, z), color=YEL, skip='k')
        with S.at(0, H1 + H2 + .95, 0):
            redress(S, lambda T: Q.roof(T, w2 + 2.4, d2 + 2.4, 3.3, 'xie', over=1.2, solid=False, lite=True, **YG), TILED)
            n = 6 if S.far else 12
            for x, k in ((0, 1.), (-4.6, .75), (4.6, .75)):  # 脊上三座小喇嘛塔
                S.put('q-glaze', Part().lathe([(.52, -.3), (.52, .1), (.36, .2), (.56, .52), (.50, .82), (.20, .98)], n), (x, 3.45, 0), scale=(k, k, k), color=GRN if x else YEL)
                S.put('q-glaze', Part().lathe([(.20, .95), (.10, 1.6), (.22, 1.66), (.05, 1.78), (0, 2.0)], n), (x, 3.45, 0), scale=(k, k, k), color=YEL if x else GRN)
        HEM[0] = 0.


def zhongxiang(S):
    """众香界：三个券门的琉璃牌坊。红墙，白石券口，绿琉璃花板，三座黄瓦绿边的顶。"""
    P, clear, wide, deep, H = 2.6, 3.7, 15.0, 1.6, 5.4
    L, z = wide / 3, deep / 2 + .04
    for i in (-1, 0, 1):
        with S.at(i * L, 0, 0):
            archwall(S, L, H, deep, P, clear, 'q-wall')
    for f in (0, math.pi):
        with S.at(0, 0, 0, f):
            for x in (-wide / 2 + .2, -wide / 6, wide / 6, wide / 2 - .2):
                S.box('q-glaze', .34, H - .9, .14, (x, .85, z), color=GRN, skip='kb')
            S.box('q-glaze', wide + .1, .22, .16, (0, 4.55, z), color=GRN, skip='k')
            if not S.far:
                for i in (-1, 0, 1):
                    for x in (-1.75, 1.75):  # 券口两边的花板
                        S.put('q-glaze', once(('yihe', 'boss'), lambda: Part().lathe([(.30, 0), (.27, .06), (.14, .09), (0, .13)], 8)), (i * L + x, 4.12, z), spin('x', math.pi / 2), color=YEL)
                for k, x in enumerate(np.linspace(-wide / 2 + .9, wide / 2 - .9, 12)):
                    S.box('q-glaze', .95, .46, .10, (x, 4.84, z), color=YEL if k % 2 else 0x3a6f7c, skip='k')
            plaque(S, '眾香界' if f == 0 else '祇樹林', 4.70, z + .10, .74, flat=True)
    S.box('q-glaze', wide + .1, .6, deep + .1, (0, H, 0), color=GRN, skip='b')
    HEM[0] = .4
    for x, w, y in ((0, 5.4, H + 1.5), (-5., 4.2, H + .75), (5., 4.2, H + .75)):
        S.box('q-glaze', w - .8, y - H - .1, deep, (x, H + .1, 0), color=BRICK_Y, skip='tb')
        S.box('q-glaze', w - .7, .24, deep + .12, (x, y - .3, 0), color=GRN, skip='tb')
        with S.at(x, y, 0):
            redress(S, lambda T: Q.roof(T, w, deep + 1.7, 1.25, 'xie', over=.75, lite=True, solid=False, **YG), TILED)
    HEM[0] = 0.


def square_pavilion(S):
    """佛香阁两边的方亭：重檐四角，黄瓦绿脊。"""
    redress(S, lambda T: twotier(T, 2.55, 3.1, .5), {'tile': ('q-glaze', YEL), 'ridge': ('q-glaze', GRN)})


def red_wall(S):
    """红墙一段四米：石脚、红墙身、黄瓦墙帽。"""
    h = 3.2
    S.box('lime', 4., .5, .62, color=0xb7b2a4, skip='blr')
    S.box('q-wall', 4., h - .5, .5, (0, .5, 0), skip='tblr')
    redress(S, lambda T: wall_cap(T, 4., h), {'tile': ('q-glaze', YEL), 'ridge': ('q-glaze', YEL)})
    S.block(0, 0, 4., .62, h + .6)


def climb(S):
    """爬山廊一段四米：红栏杆，黄瓦绿边。网页里顺着坡斜过来。"""
    L, w, h, RED = 4., 2.3, 2.75, 0x8c2f20
    S.box('brick', L, .16, w + .5, skip='btlr')
    S.box('lime', L, .12, w + .6, (0, .16, 0), color=0xc9c4b6, skip='blr')
    S.block(0, 0, L, w + .6, .28)
    with S.at(0, .28, 0):
        for s in (1, -1):
            for x in (-L / 2, ) if S.far else (-L / 2, 0):
                post(S, x, s * w / 2, h, .10)
            for a in (-L / 2, 0):
                low_rail(S, (a + .1, s * w / 2), (a + L / 2 - .1, s * w / 2), color=RED)
                fringe(S, (a + .1, s * w / 2), (a + L / 2 - .1, s * w / 2), h - .24, color=RED)
            strip(S, -L / 2, L / 2, w / 2, h, 0 if s > 0 else math.pi)
        with S.at(0, h + .24, 0):
            roll(S, L, w, 'xuan', .62, .32, run=True, step=L / 10)


# ---------- 长廊 ----------
INKS = (0x6f8f8a, 0x8fa88c, 0xb08a5c, 0x5d7a94, 0xa9674f)


def bafu(S, w, h, seed):
    """枋子正中半圆的包袱画：米色地、金边，里头几笔远山、水、树、小亭子。只做大概样子，不是哪一幅原画。"""
    n, flat = 7, lambda pts, z: Part().face([(x, y, z) for x, y in pts], [(0, 0)] * len(pts))
    rim = [(-w / 2 * math.cos(math.pi * k / n), -h * math.sin(math.pi * k / n)) for k in range(n + 1)]
    S.put('q-paint', cell(Part().face([(x * 1.1, y * 1.12, 0) for x, y in rim], [(x, y) for x, y in rim]), 'gold'))
    S.put('tint', flat(rim, .006), color=(0xd8cfb4, 0xcfd2c2, 0xdccaa8)[seed % 3])
    rng = np.random.default_rng(seed)
    for i in range(3):
        x, r, y = rng.uniform(-.24, .24) * w, rng.uniform(.10, .18) * w, -h * rng.uniform(.50, .68)
        S.put('tint', flat([(x - r, y), (x + r, y), (x + r * rng.uniform(-.2, .4), y + h * rng.uniform(.3, .45))], .010 + i * .003), color=INKS[(seed + i) % 5])
    x = rng.uniform(-.2, .2) * w
    S.put('tint', flat([(x - .025, -h * .78), (x + .025, -h * .78), (x + .015, -h * .3), (x - .015, -h * .3)], .020), color=0x5a4632)
    S.put('tint', flat([(x - .12, -h * .42), (x + .12, -h * .42), (x, -h * .14)], .023), color=INKS[(seed + 1) % 5])


def gallery(S, sit=True):
    """长廊一段两间（5.34 米）：绿柱子，红坐凳、红楣子，枋子上里外都有半圆的包袱画，灰瓦卷棚。"""
    L, w, h = 5.34, 2.28, 2.52
    one, G, RED = L / 2, 0x2f5e4c, 0x9c3a28
    S.box('brick', L, .16, w + .7, skip='btlr')
    S.box('lime', L, .12, w + .8, (0, .16, 0), color=0xc9c4b6, skip='blr')
    S.block(0, 0, L, w + .8, .28)
    with S.at(0, .28, 0):
        if not S.far:
            S.box('brick', L, .012, w + .5, color=0x97938a, skip='blrfk')
        for s in (1, -1):
            t = 0 if s > 0 else math.pi
            for x in (-one, 0):
                S.box('timber', .21, h, .21, (x, 0, s * w / 2), color=G, skip='tb')
                if sit:
                    S.block(x, s * w / 2, .24, .24, h)
                if not S.far:
                    S.box('lime', .32, .08, .32, (x, 0, s * w / 2), color=0xc9c4b6, skip='b')
            for a in (-one, 0):
                if sit:
                    low_rail(S, (a + .11, s * w / 2), (a + one - .11, s * w / 2), color=RED)
                fringe(S, (a + .11, s * w / 2), (a + one - .11, s * w / 2), h - .06, color=RED)
            strip(S, -one, one, w / 2, h + .30, t, k=.50)
            if not S.far:
                for j, a in enumerate((-one / 2, one / 2)):
                    with S.at(a, h + .27, s * (w / 2 + .115), t):
                        bafu(S, 1.15, .30, 3 + j * 2 + s)
                    with S.at(a, h + .27, s * (w / 2 - .095), t + math.pi):
                        bafu(S, 1.15, .30, 11 + j * 2 + s)
        if not S.far:
            for x in (-one, 0):  # 横梁：正面当中一方小画
                S.box('timber', .16, .30, w, (x, h + .02, 0), color=G, skip='fk')
                for f in (1, -1):
                    with S.at(x + f * .085, h + .29, 0, f * math.pi / 2):
                        bafu(S, 1.0, .22, 21 + f + (x < 0))
        with S.at(0, h + .54, 0):
            juan(S, L, w, 'xuan', .62, run=True, step=L / 14)


def gallery_pavilion(S):
    """长廊当中的亭子：八角，重檐攒尖，灰瓦；东西接廊子，南北各有一个口。"""
    r, h, RED = 4.35, 3.35, 0x9c3a28
    S.put('brick', octa(r + .55, 0, r + .55, .16), color=0xa9a89f).put('lime', octa(r + .6, .16, r + .6, .28), color=0xc9c4b6).put('lime', octa(r + .6, .28, 0, .28), color=0xb9b4a6)
    for i in range(4):
        S.block(0, 0, 2 * (r + .6) * S8, 2 * (r + .6) * C8, .28, 0, i * math.pi / 4)
    for i in (0, 4):
        with S.at(0, 0, 0, i * math.pi / 4):
            S.box('lime', 2.0, .14, .36, (0, 0, (r + .6) * C8 + .17), color=0xc9c4b6, skip='b')
            S.block(0, (r + .6) * C8 + .17, 2.0, .36, .14)
    R = r - 1.2
    with S.at(0, .28, 0):
        for i in range(8):
            with S.at(0, 0, 0, i * math.pi / 4):
                e, z = r * S8, r * C8
                post(S, e, z, h, .16)
                S.block(e, z, .34, .34, h)
                beams(S, np.array([-e, e]), z, h, 0, .56, small=False, over=.07)
                fringe(S, (-e + .16, z), (e - .16, z), h - .36, color=RED)
                if i % 2:
                    low_rail(S, (-e + .16, z), (e - .16, z), color=RED)
                beams(S, np.array([-R * S8, R * S8]), R * C8, h + 2.0, 0, .56, small=False, over=.06)
                if not S.far:
                    with S.at(0, h - .02, z + .125):
                        bafu(S, 1.3, .28, 31 + i)
                    with S.at(0, h - .02, z - .10, math.pi):
                        bafu(S, 1.3, .28, 41 + i)
        S.put('q-lacquer', octa(R - .05, h - .2, R - .05, h + 2.05))
        with S.at(0, h + .06, 0):
            skirt(S, 8, r, r - 1.25, .95, 1.25)
        with S.at(0, h + 2.05, 0):
            tent(S, 8, R, 2.1, .95)
        if not S.far:
            S.put('q-paint', cell(octa(0, 0, r - .2, 0), 'teal'), (0, h - .22, 0))
            for i in range(8):
                with S.at(0, 0, 0, i * math.pi / 4 + T8):
                    S.box('q-lacquer', .10, .16, r - .9, (0, h - .40, (r - .9) / 2 + .4), skip='t')


# ---------- 铜器 ----------
def ding_part():
    p = Part().lathe([(.05, .42), (.30, .46), (.40, .62), (.42, .88), (.36, .98), (.44, 1.02), (.44, 1.08), (0, 1.10)], 14)
    for i in range(3):
        a = i * 2.094
        p.beam((math.sin(a) * .34, 0, math.cos(a) * .34), (math.sin(a) * .26, .56, math.cos(a) * .26), .11, .11, skip='b')
    for s in (1, -1):
        p.box(.07, .34, .20, (s * .43, .98, 0))
    return p.lathe([(.26, 1.10), (.26, 1.32), (.44, 1.36), (.20, 1.52), (.20, 1.66), (.32, 1.70), (.08, 1.86), (.10, 1.94), (0, 2.04)], 14)


def ding(S):
    sumeru(S, 1.0, 1.0, .7, 'q-marble')
    S.put('q-bronze', ding_part(), (0, .7, 0))
    S.block(0, 0, 1.3, 1.3, 2.7)


def vat(S):
    """大铜缸，两边有环。"""
    S.box('lime', 1.5, .3, 1.5, color=0xc4bfb1, skip='b')
    S.put('q-bronze', Part().lathe([(.45, 0), (.62, .12), (.80, .55), (.82, .85), (.74, 1.05), (.82, 1.10), (.82, 1.16), (.68, 1.16), (.68, .9), (0, .8)], 10 if S.far else 24), (0, .3, 0))
    if not S.far:
        for s in (1, -1):
            S.put('q-bronze', Part().lathe([(.10, -.03), (.13, 0), (.10, .03), (.07, 0), (.10, -.03)], 10), (s * .84, .95, 0), spin('z', math.pi / 2))
    S.block(0, 0, 1.7, 1.7, 1.5)


def lion_(S):
    """铜狮一只，蹲在石座上。"""
    sumeru(S, 1.5, 2.1, 1.15, 'q-marble')
    p = once(('yihe-lion', S.far), lambda: part_of(carved(lion_clay(False), 'lion', 700 if S.far else 5600, 1, 1, 45)))
    S.put('q-bronze', p, (0, 1.15, 0), scale=(1.15, 1.15, 1.15))
    S.block(0, 0, 1.8, 2.4, 3.2)


if __name__ == '__main__':
    M = Y_.Marks('yihe', '颐和园前山', 'ming')
    M.more = {'names': Q.NAMES}
    big = lambda w, h=7: ((w * .55, h * 1.05, w * 1.25), (0, h * .42, 0))
    side = lambda w, h=7: ((w * 1.2, h * .6, w * .45), (0, h * .42, 0))
    M.add('佛香台', foxiang_base, [((34, 26, 74), (0, 9, 10), 36), ((9, 4, 38), (0, 8, 22), 30)])
    M.add('德晖台', dehui_base, [((22, 18, 40), (0, 6, 5), 36)])
    M.add('排云台', paiyun_deck, [((26, 18, 42), (0, 1, 2), 36)])
    M.add('二门台', gate_deck, [((24, 14, 34), (0, 1, 2), 36)])
    M.add('佛香廊', ring_corridor, [((26, 22, 44), (0, 0, 2), 38), ((4, 2, 12), (0, 2, 18), 30)])
    M.add('佛香阁', tower, [((14, 9, 26), (0, 6, 0), 38), ((2, 3.6, 8.6), (-.4, 4.2, -2), 26)])
    M.add('佛香阁上', tower_top, [((24, 24, 52), (0, 26, 0), 40)])
    M.add('德晖殿', dehui, [big(21, 9), ((2, 2.4, 8.6), (-1, 2, -2), 26)])
    M.add('排云殿', paiyun, [big(28, 14), ((3, 3, 16), (-1.4, 2.8, -3), 26)])
    M.add('耳殿颐', ear, [big(13, 8)])
    M.add('排云配殿', wing, [big(20, 9)])
    M.add('二宫门颐', gate, [big(12, 8)], n=3, w=9.6, d=5.2, h=3.9, base=.22, words=None, k=.8, dh=.42, rise=2.7, over=1.2)
    M.add('排云门', gate, [big(22, 10), ((1.4, 2.2, 12), (0, 2.6, 0), 28)], n=5, w=18.0, d=8.2, h=4.6, base=.6, words='排雲門', k=.9, dh=.5, rise=3.8)
    M.add('金水桥颐', pool_bridge, [((14, 9, 18), (0, 0, 0), 38)])
    M.add('云辉玉宇', pailou7, [big(14, 9), ((-9, 5, -14), (0, 4.4, 0))], widths=[3.4, 4.8, 3.4], words='雲輝玉宇', back='星拱瑤樞', high=5.4, skin=YY)
    M.add('琉璃方亭', square_pavilion, [big(8, 8)])
    M.add('转轮藏', tower_, [big(13, 11)], body=GRN, edge=YEL, skirt_=True, n=3, w=9.4, d=6.0, h1=3.7, h2=3.0)
    M.add('转轮亭', wheel, [big(9, 9)])
    M.add('昆明湖碑', stele, [big(8, 10)])
    M.add('铜亭', bronze, [big(10, 8)])
    M.add('五方殿', small_hall, [big(10, 6)])
    M.add('众香界', zhongxiang, [big(17, 8)])
    M.add('智慧海', zhihui, [big(28, 14), ((1.6, 2.5, 12), (0, 2.6, -2), 28), ((8, 5, 15), (5, 4.4, 5), 34)])
    M.add('红墙', red_wall, [big(6, 4)])
    M.add('爬山廊', climb, [big(6, 4)])
    M.add('长廊', gallery, [big(7, 4), ((2.5, 1.9, 0), (-3, 2.0, 0), 24)])
    M.add('长廊口', gallery, [big(7, 4)], sit=False)
    M.add('长廊亭', gallery_pavilion, [big(10, 8), ((.4, 1.9, 3.2), (0, 3.0, 0), 22)])
    M.add('铜狮颐', lion_, [((3, 2.6, 4.6), (0, 1.8, 0))])
    M.add('铜鼎颐', ding, [((2.4, 2.2, 4), (0, 1.4, 0))])
    M.add('铜缸颐', vat, [((2.4, 2.2, 4), (0, .8, 0))])
    for tail, words, at in (('听鹂馆', '聽鸝館', '五'), ('乐寿堂', '樂壽堂', '七'), ('水木自亲', '水木自親', '五'), ('宜芸馆', '宜芸館', '五'), ('玉澜堂', '玉瀾堂', '五'), ('颐乐殿', '頤樂殿', '七')):
        M.add('颐匾' + tail, sign, ((1, 4.2, 9), (0, 3.6, 4)), words=words, y=HANG[at][0], z=HANG[at][1])
    M.add('颐匾邀月门', sign, ((1, 4.2, 6), (0, 3.6, 0)), words='邀月門', y=2.75, z=1.05, high=.62)
    if 'join' in args():
        M.only = None
    M.save({})
