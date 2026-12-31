"""长春园第二批：法慧寺琉璃塔、东宫门、城关、狮子林的楼和桥、映清斋、鉴园的船坞这些要新做的件。写成 public/walk/marks/changchun-b.bin，由 src/lib/timeline/walk-changchun.ts 摆开。
现成的小殿、廊子、亭子借四十景和第一批的；假山在 stones_shizilin.py。依据全在 docs/长春园/资料.md。
有数的：琉璃塔各段的高（须弥座 .99、方 6.91、八角 5.69、圆 6.97、顶 3.07 米）和七层檐的颜色，见今人整理的旧资料；青莲朵的石座 2.225×1.40×.815 米；东宫门上下各七间、清閟阁两层五间上层退一廊、映清斋九间、鉴园敞厅五间。
照老照片量的：塔身和塔檐的宽。推测的：别的房子的宽、深、高，门窗花样、彩画；城关、水门、虹桥、船坞、画舫的样子和大小。
坐标同 marks_late_lib：x 东、y 上、z 南，正面朝 +z。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_changchun import *  # noqa: E402,F401,F403
import marks_sijing as SJ  # noqa: E402
import marks_ymy_lib as Y_  # noqa: E402
from marks_late_lib import rail  # noqa: E402
from marks_sijing import WALLW, SLATE, BASE, WOODS, balcony, bays, beams, fringe, house2, lodge, low_rail, plinth, pole_of, post, sash  # noqa: E402
from marks_sijing2 import RED  # noqa: E402
from marks_ymy_lib import Marks  # noqa: E402
from roof_juan import lane_on, eave_on, cone_tiles, juan, ridge  # noqa: E402

stairs = SJ.stairs
# 琉璃：绿、黄、青、紫、蓝；塔檐七层照旧资料：下面翡翠、黄，中间青、紫，上面绿、黄、青
JADE, GOLDEN, AZURE, PLUM, WHITE = 0x2c7a56, 0xcf9426, 0x2b6f8e, 0x5d3a66, 0xe6dfcd
EAVES = (JADE, GOLDEN, AZURE, PLUM, 0x35704a, GOLDEN, AZURE)
STONE = 0xb9b4a6


# ---------- 琉璃塔 ----------
def glazed_eave(S, n, r, r2, over, h, color, trim):
    """一圈琉璃塔檐：n 边（圆的用 24 边），r 是墙角到中心，r2 是上头收到哪。y=0 在檐檩上。"""
    c, q = math.cos(math.pi / n), math.sin(math.pi / n)
    R = r + over / c
    lift = .16 if n < 12 else 0
    f = lambda t: h * (t * .62 + t * t * .38)
    rows = [0, 1] if S.far else [0, .4, 1]
    cols = [-1, 1] if n >= 12 else [-1, 0, 1] if S.far else [-1, -.8, -.4, 0, .4, .8, 1]
    at = lambda s, t, y=0.: (s * (R + (r2 - R) * t) * q, f(t) + lift * abs(s) ** 5 * (1 - t) ** 2 + y, (R + (r2 - R) * t) * c)
    p, u, e, lane, dots = Part(), Part(), Part(), Part(), Part()
    for i in range(n):
        T, g, k, d, m = Y(i * 2 * math.pi / n), Part(), Part(), Part(), Part()
        for t0, t1 in zip(rows, rows[1:]):
            for a, b in zip(cols, cols[1:]):
                g.quad(at(a, t0), at(b, t0), at(b, t1), at(a, t1))
        for a, b in zip(cols, cols[1:]):
            d.quad(at(a, 0, -.10), at(b, 0, -.10), at(b, 0), at(a, 0))
            k.quad((a * r * q, -.12, r * c), (b * r * q, -.12, r * c), at(b, 0, -.10), at(a, 0, -.10))
        if not S.far:
            half = R * q
            count = max(1, int(2 * half / .27))
            for j in range(count):
                x = (j + .5 - count / 2) * (2 * half / count)
                most = min(1., (half - abs(x)) / max(1e-6, half - r2 * q)) if n < 12 else 1.
                if most > .1:
                    pts = [at(min(1, abs(x) / ((R + (r2 - R) * t) * q)), t) for t in (0, most)]
                    lane_on(m, [(x if n < 12 else x * (1 + (r2 / R - 1) * t), y, z) for (_, y, z), t in zip(pts, (0, most))], A(1, 0, 0))
                _, y, z = at(min(1, abs(x) / half), 0)
                dots.add(Part().box(.11, .11, .05, (0, -.075, .02), skip='bk'), T, T @ A(x, y, z))
        p.add(g, T); u.add(k, T); e.add(d, T); lane.add(m, T)
        if n < 12:
            ridge(S, 'pot', [T @ (np.array(at(1, t)) + A(0, .04, 0)) for t in (0, .4, 1)], .085, trim, plug=(1, 0))
    S.put('pot', p, color=color).put('pot', e, color=trim).put('pot', u, color=JADE)
    if not S.far:
        S.put('pot', lane, color=color).put('pot', dots, color=trim)


def brackets(S, n, r, h, wide, color, trim):
    """檐下一圈琉璃斗拱：简化成两层往外挑的小方块。"""
    if S.far:
        return
    c, q = math.cos(math.pi / n), math.sin(math.pi / n)
    band = Part().lathe([((r + .05), 0), ((r + .05), .16)], n, math.pi / n, math.pi / n + 2 * math.pi)
    S.put('pot', band, (0, -h, 0), color=trim)
    lo, hi = Part(), Part()
    for i in range(n):
        T = Y(i * 2 * math.pi / n)
        m = max(1, round(2 * r * q / .55))
        for j in range(m):
            x = (j + .5 - m / 2) * 2 * r * q / m
            lo.add(Part().box(.16, .13, .20, (0, 0, .06), skip='k'), T, T @ A(x, -h + .17, r * c))
            hi.add(Part().box(.32, .12, .34, (0, 0, .12), skip='k'), T, T @ A(x, -h + .30, r * c))
    S.put('pot', lo, color=color).put('pot', hi, color=trim)


def shrine(S, y, z, w, h, turn, frame, ground, lotus):
    """塔身上的佛龛：券形的框，深色底，里头一尊坐像只做大形，不刻眉眼。"""
    with S.at(0, y, 0, turn):
        n = 4 if S.far else 12
        half, spring = w / 2, h - w / 2
        pts = [(-half, 0), *[(-half * math.cos(math.pi * k / n), spring + half * math.sin(math.pi * k / n)) for k in range(n + 1)], (half, 0)]
        S.put('pot', Part().face([(x, v, z + .03) for x, v in pts[::-1]], [(0, 0)] * len(pts)), color=ground)
        ring = Part()
        k = 1.22
        out = [(x * k, v if i in (0, len(pts) - 1) else spring + (v - spring) * k if v > spring else v) for i, (x, v) in enumerate(pts)]
        for i in range(len(pts) - 1):
            ring.quad((*pts[i], z + .12), (*pts[i + 1], z + .12), (*out[i + 1], z + .12), (*out[i], z + .12))
            if S.far:
                continue
            ring.quad((*out[i], z), (*out[i], z + .12), (*out[i + 1], z + .12), (*out[i + 1], z))
            ring.quad((*pts[i], z + .12), (*pts[i], z), (*pts[i + 1], z), (*pts[i + 1], z + .12))
        S.put('pot', ring, color=frame)
        S.box('pot', w * k + .1, .12, .20, (0, -.12, z + .08), color=lotus, skip='k')
        if S.far:
            return
        u = h * .74  # 坐像连莲座多高
        S.put('pot', Part().lathe([(.20, 0), (.30, .05), (.24, .12), (.32, .20), (0, .20)], 12, sz=.5), (0, 0, z + .10), scale=(u, u, u), color=lotus)
        S.put('pot', Part().lathe([(.32, .20), (.31, .28), (.20, .36), (.19, .50), (.15, .62), (.06, .68), (.055, .71), (.10, .76), (.105, .84), (.07, .92), (.045, .99), (0, 1.0)], 12, sz=.55), (0, 0, z + .10), scale=(u, u, u), color=GOLDEN)


def pagoda(S):
    """法慧寺多色琉璃塔：下层方、中层八角、上层圆；三层七檐。每段多高照旧资料，多宽照老照片量。"""
    # 须弥座和汉白玉栏杆
    w0 = 7.6
    for w, y0, y1 in ((w0 + .3, 0, .20), (w0, .20, .36), (w0 - .5, .36, .66), (w0, .66, .82), (w0 + .3, .82, .99)):
        S.box('q-marble', w, y1 - y0, w, (0, y0, 0), color=MARB, skip='' if not S.far else 'b')
    S.block(0, 0, w0 + .3, w0 + .3, .99)
    e = w0 / 2
    for i in range(4):
        with S.at(0, 0, 0, i * math.pi / 2):
            gap = 1.1 if i == 0 else 0
            for a, b in (((-e, e), (-gap, e)), ((gap, e), (e, e))) if gap else (((-e, e), (e, e)),):
                Q.fence(S, a, b, .99, 1.25, MARB)
    with S.at(0, 0, 0):
        stairs(S, 0, w0 / 2 + .15, 1.8, .99, 1.75, n=6, paint='q-marble', color=MARB)
    k2 = math.sqrt(2)
    y, w = .99, 4.6
    # 下层：方，两层檐，共 6.91
    S.box('q-marble', w + .5, .34, w + .5, (0, y, 0), color=MARB, skip='b')
    S.block(0, 0, w + .1, w + .1, 24, .9)
    for tall, wid, eave, rise, col, trim in ((3.55, w, .62, .70, EAVES[0], GOLDEN), (2.05, w - .34, .60, .61, EAVES[1], JADE)):
        S.box('pot', wid, tall, wid, (0, y, 0), color=JADE if col == JADE else GOLDEN, skip='tb')
        for i in range(4):
            with S.at(0, y, 0, i * math.pi / 2):
                z = wid / 2
                low = .42 if col == JADE else .24
                for s in (1, -1):  # 角柱和两侧竖条花格
                    S.box('pot', .22, tall - .1, .10, (s * (wid / 2 - .13), 0, z + .03), color=GOLDEN if col == JADE else JADE, skip='tbk')
                    for j in range(2):
                        x = s * (wid / 2 - .52 - j * .46)
                        S.box('pot', .36, tall - low - .85, .05, (x, low, z + .02), color=(AZURE, PLUM)[j], skip='k')
                        m = int((tall - low - .85) / .30)
                        for v in range(m) if not S.far else ():
                            S.put('pot', Part().box(.17, .17, .05, skip='k'), (x, low + .06 + v * .30, z + .06), spin('z', math.pi / 4) @ np.eye(3), color=WHITE if v % 2 else GOLDEN)
                shrine(S, low, z, 1.30 if tall > 3 else .92, tall - low - .95, 0, WHITE, 0x1f4a3c, AZURE)
        with S.at(0, y + tall, 0):
            brackets(S, 4, wid / k2, .52, wid, AZURE, GOLDEN)
            glazed_eave(S, 4, wid / k2, (wid - .5) / k2 if col == JADE else (wid - 1.0) / k2, eave, rise, col, trim)
        y += tall + rise
    # 中层：八角，两层檐，共 5.69；脚下一圈小平座栏杆
    y = .99 + 6.91
    c8 = math.cos(math.pi / 8)
    def deckrail_(n, r, y, colr):
        S.put('pot', Part().lathe([(r - .3, -.45), (r, -.12), (r, .06), (0, .06)], n, math.pi / n, math.pi / n + 2 * math.pi), (0, y, 0), color=colr)
        m = n if n < 12 else 8 if S.far else 12
        if S.far and n > 12:
            n = 12
        for i in range(m):
            with S.at(0, y, 0, i * 2 * math.pi / m):
                L_, off = 2 * r * math.sin(math.pi / m), r * math.cos(math.pi / m) - .06
                S.box('pot', L_, .07, .07, (0, .44, off), color=GOLDEN, skip='blr' if S.far else '')
                S.box('pot', L_, .22, .04, (0, .12, off), color=WHITE, skip='b')
                if not S.far:
                    S.box('pot', .09, .56, .09, (L_ / 2, .04, off), color=JADE, skip='b')
    deckrail_(8, 2.42, y, PLUM)
    for tall, d, eave, rise, col, trim, ground in ((3.05, 3.6, .52, .55, EAVES[2], GOLDEN, WHITE), (1.62, 3.3, .50, .47, EAVES[3], GOLDEN, AZURE)):
        r = d / 2 / c8
        S.put('pot', Part().lathe([(r, 0), (r, tall)], 8, math.pi / 8, math.pi / 8 + 2 * math.pi), (0, y, 0), color=JADE if ground == WHITE else GOLDEN)
        for i in range(8):
            with S.at(0, y, 0, i * math.pi / 4):
                side = 2 * r * math.sin(math.pi / 8)
                S.box('pot', .15, tall, .10, (side / 2, 0, d / 2 - .02), color=GOLDEN if ground == WHITE else PLUM, skip='tbk')
                if i % 2 == 0:
                    shrine(S, .50 if tall > 2 else .14, d / 2, .72 if tall > 2 else .56, (tall - .5 if tall > 2 else tall) - .62, 0, WHITE if ground != WHITE else GOLDEN, 0x1f4a3c, AZURE)
                elif not S.far:
                    for v in range(int((tall - .7) / .34)):
                        for s in (-1, 1):
                            S.box('pot', .30, .25, .05, (s * .22, .45 * (tall > 2) + .12 + v * .34 * (1 if tall > 2 else .9), d / 2 + .02), color=(AZURE, GOLDEN, WHITE)[(v + (s > 0)) % 3], skip='k')
        with S.at(0, y + tall, 0):
            brackets(S, 8, r, .46, d, AZURE, GOLDEN)
            glazed_eave(S, 8, r, r - .28 if tall > 2 else r - .5, eave, rise, col, trim)
        y += tall + rise
    # 上层：圆，三层檐，共 6.97
    y = .99 + 6.91 + 5.69
    deckrail_(24, 1.92, y, JADE)
    n = 24
    for j, (tall, d, eave, rise, col, trim) in enumerate(((2.55, 2.9, .42, .48, EAVES[4], GOLDEN), (1.45, 2.4, .36, .40, EAVES[5], JADE), (1.35, 1.8, .30, .74, EAVES[6], GOLDEN))):
        r = d / 2 / math.cos(math.pi / n)
        S.put('pot', Part().lathe([(r, 0), (r, tall)], n if not S.far else 12), (0, y, 0), color=(GOLDEN, JADE, PLUM)[j])
        for i in range(4):
            shrine(S, y + (.48 if j == 0 else .12), d / 2 - .02, (.70, .50, .42)[j], (1.42, .80, .72)[j], i * math.pi / 2, WHITE, 0x1f4a3c, AZURE)
            with S.at(0, y, 0, math.pi / 4 + i * math.pi / 2):
                for v in range(int((tall - .6) / .34)) if not S.far else ():
                    S.box('pot', .34, .25, .07, (0, .42 * (j == 0) + .14 + v * .34, d / 2 - .02), color=(WHITE, AZURE, GOLDEN)[(v + j) % 3], skip='k')
        with S.at(0, y + tall, 0):
            brackets(S, 12, r / math.cos(math.pi / 12) * .99, .38, d, AZURE, GOLDEN)
            glazed_eave(S, n if not S.far else 12, r, (r - .24, r - .32, .42)[j], eave, rise, col, trim)
        y += tall + rise
    # 顶：铜包金的覆钟、宝瓶
    y = .99 + 6.91 + 5.69 + 6.97
    prof = [(.60, -.1), (.62, .08), (.40, .20), (.36, .34), (.58, .52), (.66, .86), (.52, 1.16), (.24, 1.34), (.20, 1.48), (.38, 1.66), (.40, 1.88), (.22, 2.10), (.12, 2.24), (.20, 2.40), (.16, 2.62), (.05, 2.80), (0, 3.07)]
    S.put('q-gilt', Part().lathe(prof[::2] if S.far else prof, 6 if S.far else 20), (0, y, 0))


# ---------- 带券洞的墙：城关、水门 ----------
def archwall(S, wide, H, deep, P, clear, paint='brick', color=None, low=0.):
    """一堵厚墙，正中一个券洞，前后通。P 是洞宽，clear 是洞顶多高，low 是墙脚从哪起。"""
    side = (wide - P) / 2
    for s in (1, -1):
        S.box(paint, side, H - low, deep, (s * (P + side) / 2, low, 0), color=color, skip='tb')
        S.box('lime', side + .08, .8 if low == 0 else .8 - low, deep + .16, (s * ((P + side) / 2 + .04), low, 0), color=0xaaa598, skip='b')
        S.block(s * (P + side) / 2, 0, side, deep, H, low)
    n = 6 if S.far else 16
    half, spring = P / 2, clear - P / 2
    for f in (1, -1):
        p, arc = Part(), Part()
        for k in range(n):
            a0, a1 = math.pi - math.pi * k / n, math.pi - math.pi * (k + 1) / n
            q0, q1 = (math.cos(a0) * half, spring + math.sin(a0) * half), (math.cos(a1) * half, spring + math.sin(a1) * half)
            p.quad((*q0, deep / 2), (*q1, deep / 2), (q1[0], H, deep / 2), (q0[0], H, deep / 2))
            e = lambda q, r: (q[0] * r, spring + (q[1] - spring) * r, deep / 2 + .06)
            arc.quad(e(q0, 1.), e(q1, 1.), e(q1, 1.22), e(q0, 1.22))
        for s in (1, -1):
            x0, x1 = sorted((s * half, s * half * 1.22))
            arc.quad((x0, low, deep / 2 + .061 + (low == 0) * .03), (x1, low, deep / 2 + .061 + (low == 0) * .03), (x1, spring, deep / 2 + .06), (x0, spring, deep / 2 + .06))
        S.put(paint, p, turn=0 if f > 0 else math.pi, color=color)
        S.put('lime', arc, turn=0 if f > 0 else math.pi, color=BASE)
    v = Part()
    for k in range(n):
        (x0, y0), (x1, y1) = ((math.cos(a) * half, spring + math.sin(a) * half) for a in (math.pi * k / n, math.pi * (k + 1) / n))
        v.quad((x0, y0, -deep / 2), (x0, y0, deep / 2), (x1, y1, deep / 2), (x1, y1, -deep / 2))
    S.put(paint, v, color=0x8d8e88)
    S.block(0, 0, P, deep, H, clear)


def pass_(S):
    """城关：一座小城台，正中一个券洞，台上三间小楼。朝 +z。"""
    H, wide, deep = 4.4, 9.0, 6.0
    archwall(S, wide, H, deep, 2.6, 3.2)
    S.box('lime', 2.6, .04, deep, color=BASE, skip='b')
    S.box('brick', wide + .2, .14, deep + .2, (0, H, 0), color=0xa9a89f, skip='')
    for a, b, long, t in ((0, deep / 2 - .15, wide, 0), (0, -deep / 2 + .15, wide, 0), (wide / 2 - .15, 0, deep, math.pi / 2), (-wide / 2 + .15, 0, deep, math.pi / 2)):
        n = round(long / 1.1)
        S.box('brick', long, .42, .30, (a, H + .14, b), t, skip='b')
        for i in range(n):  # 垛口
            with S.at(a, H + .56, b, t):
                S.box('brick', long / n * .62, .42, .30, ((i + .5 - n / 2) * long / n, 0, 0), skip='b')
    with S.at(0, H + .14, 0):
        lodge(S, 3, 5.4, 2.9, 2.5, top='xie', porch=.8, base=.16, look='红绿步', steps_=False, over=.75)


def water_gate(S):
    """水门：界墙跨过溪水的一段，底下一个石券洞，小船能进出。"""
    wide, H = 10.2, 3.5
    archwall(S, wide, H, 1.1, 4.4, 2.7, 'lime', STONE, low=-1.3)
    if not S.far:  # 石缝
        for y in (.75, 1.45, 2.15, 2.85):
            for s in (1, -1):
                for f in (1, -1):
                    S.box('lime', 2.0, .03, .02, (s * 4.05, y, f * .56), color=0x8d897d, skip='k')
    SJ.wall_cap(S, wide, H)


# ---------- 桥 ----------
def rainbow(S, L=15., wide=2.9, rise=2.05):
    """单孔石拱桥，两头是石级，两边矮石栏。顺着 x 走。"""
    deck = lambda x: rise * math.cos(math.pi * x / L) ** 1.25 if abs(x) < L / 2 else 0.
    R, spring = 2.7, -.55
    under = lambda x: spring + math.sqrt(max(0, 1 - (x / R) ** 2)) * (rise - .42 - spring) if abs(x) < R else -1.3
    n = 12 if S.far else 40
    step = L / n
    tread, face, belly, ring = Part(), Part(), Part(), Part()
    for i in range(n):  # 石级一条条
        a, b = -L / 2 + i * step, -L / 2 + (i + 1) * step
        y = deck((a + b) / 2)
        tread.box(step + .03, .22, wide, ((a + b) / 2, y - .20, 0), skip='b')
    cut = sorted({*np.round(np.linspace(-L / 2, L / 2, n + 1), 4), *np.round(R * np.sin(np.linspace(-math.pi / 2, math.pi / 2, 7 if S.far else 19)), 4)})
    e = 1e-4
    for a, b in zip(cut, cut[1:]):
        hole = abs((a + b) / 2) < R
        ya, yb = (under(max(a, -R + e)), under(min(b, R - e))) if hole else (-1.3, -1.3)
        for s in (1, -1):
            q = [(a, ya, s * wide / 2), (b, yb, s * wide / 2), (b, max(yb, deck(b) - .05), s * wide / 2), (a, max(ya, deck(a) - .05), s * wide / 2)]
            face.quad(*(q if s > 0 else [q[1], q[0], q[3], q[2]]))
        if hole:
            belly.quad((a, ya, -wide / 2), (b, yb, -wide / 2), (b, yb, wide / 2), (a, ya, wide / 2))
    pts = [(R * math.sin(t), under(R * math.sin(t) * .99999)) for t in np.linspace(-math.pi / 2, math.pi / 2, 7 if S.far else 19)]
    for s in (1, -1):
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            ring.beam((x0, y0 + .10, s * wide / 2), (x1, y1 + .10, s * wide / 2), .14, .26, skip='bf')
        S.put('lime', Part().quad(*[(s * R, y, z) for y, z in ((-1.3, wide / 2), (-1.3, -wide / 2), (spring + .1, -wide / 2), (spring + .1, wide / 2))][::1 if s < 0 else -1]), color=0x8f8b80)
    S.put('lime', tread, color=0xb7b2a5).put('lime', face, color=STONE).put('lime', belly, color=0x8f8b80).put('lime', ring, color=BASE)
    k = 6 if S.far else 8
    for s in (1, -1):
        z = s * (wide / 2 - .12)
        for i in range(k):
            a, b = -L / 2 + .5 + (L - 1) * i / k, -L / 2 + .5 + (L - 1) * (i + 1) / k
            q = Part().beam((a, deck(a) + .30, z), (b, deck(b) + .30, z), .10, .42).beam((a, deck(a) + .62, z), (b, deck(b) + .62, z), .15, .12)
            S.put('lime', q, color=BASE)
        for i in range(k + 1) if not S.far else ():
            x = -L / 2 + .5 + (L - 1) * i / k
            S.box('lime', .20, .92, .20, (x, deck(x) - .05, z), color=BASE, skip='b')
            S.box('lime', .24, .10, .24, (x, deck(x) + .85, z), color=BASE, skip='')
    m = 14
    for i in range(m):  # 走路用的坡
        a, b = -L / 2 + L * i / m, -L / 2 + L * (i + 1) / m
        lo, hi = sorted((deck(a), deck(b)))
        mid = (a + b) / 2
        S.block(mid, 0, wide, L / m + .02, hi, lo - (.9 if abs(mid) < R else 0) if False else lo, math.pi / 2 if mid > 0 else -math.pi / 2, True)
        for s in (1, -1):
            S.block(mid, s * (wide / 2 - .12), L / m + .02, .24, hi + .85, lo)


def slabs(S, w=1.7, y=.34):
    """贴着水面的曲折石桥：一块块石板搭在石墩上，没有栏杆。顺着 z，原点在正中。"""
    pts = [np.array(p, float) for p in ((0, -10.3), (0, -6.6), (1.9, -2.8), (-1.6, 2.4), (0, 6.2), (0, 10.3))]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        way = b - a
        long, turn = np.linalg.norm(way), math.atan2(way[0], way[1])
        more = [.35 if i else 0, .35 if i < len(pts) - 2 else 0]
        c = (a + b) / 2 + way / long * (more[1] - more[0]) / 2
        full = long + sum(more)
        k = max(1, round(full / 2.1))
        with S.at(c[0], 0, c[1], turn):
            for j in range(k):
                z = (j + .5 - k / 2) * full / k
                for s in (1, -1):
                    S.box('lime', w / 2 - .015, .17, full / k - .02, (s * w / 4, y - .17 + (.004 if i % 2 else 0), z), color=(0xb7b2a5, 0xaeaa9c, 0xbdb8ab)[(i + j + (s > 0)) % 3], skip='')
            for j in range(k + 1):
                S.box('lime', w * .8, 1.3, .34, (0, y - 1.46, (j - k / 2) * full / k * .94), color=0x8f8b80, skip='b')
            S.block(0, 0, w, full, y, y - .3)


# ---------- 房子 ----------
def terrace(S, w=26., d=18., h=1.6):
    """大殿底下的高台：石须弥座收边，前后各一道石级，四面石栏。"""
    S.box('brick', w - .1, h - .16, d - .1, color=0xa3a49e, skip='bt')
    S.box('lime', w + .1, .34, d + .1, color=0xaaa598, skip='b')
    S.box('lime', w + .2, .16, d + .2, (0, h - .16, 0), color=BASE, skip='b')
    S.box('brick', w - 1.2, .02, d - 1.2, (0, h, 0), color=0xb4b5af, skip='b')
    S.block(0, 0, w, d + .24, h)  # 和石级的坡块接严
    a, b, gap = w / 2 - .15, d / 2 - .15, 2.7
    for t in (0, math.pi):
        with S.at(0, 0, 0, t):
            stairs(S, 0, d / 2 + .1, 5.0, h, 3.0, n=10)
            for x0, x1 in ((-a, -gap), (gap, a)):
                rail(S, (x0, b), (x1, b), h, 'lime', 1.9, 'stone', color=BASE, high=.9)
    for s in (1, -1):
        rail(S, (s * a, -b), (s * a, b), h, 'lime', 1.9, 'stone', color=BASE, high=.9)


def gate_tower(S, n=7, w=21.6, d=6.6, h1=4.0, h2=3.1, base=.5, look='红红步'):
    """东宫门：上下两层各七间。底下正中一间是过道，两扇红门开着；两旁是隔扇和墙。"""
    X = bays(w, n, 1.25)
    m = n // 2
    plinth(S, w + 1.6, d + 1.8, base, wide=X[m + 2] - X[m - 1])
    a0, b0 = X[m], X[m + 1]
    front = d / 2
    with S.at(0, base, 0):
        y = 0
        for up, h in ((False, h1), (True, h2)):
            with S.at(0, y, 0):
                for t in (0, math.pi):
                    with S.at(0, 0, 0, t):
                        for x in X[:-1]:
                            post(S, x, front, h, .18 if not up else .15, pole_of(look), foot=not up)
                            if not up:
                                S.block(x, front, .36, .36, h)
                        for i in range(n):
                            a, b = X[i], X[i + 1]
                            z = front - 1.15
                            S.box('timber', b - a, .45, .08, ((a + b) / 2, h - .45, z), color=WOODS[look[1]][2], skip='tblrk')
                            if not S.far:
                                fringe(S, (a + .18, front), (b - .18, front), h - .36)
                            if up or i != m:
                                sash(S, a, b, 0, h - .45, z, 'door' if abs(i - m) == 1 and not up else 'window', look, board=up)
                        beams(S, X, front, h, 0, .6, small=False, over=.09)
                for s in (1, -1):
                    S.box('white', .42, h, d - 2.3, (s * w / 2, 0, 0), color=WALLW, skip='tb')
                    if not up:
                        S.box('brick', .50, 1.0, d - 2.26, (s * w / 2, 0, 0), color=0xb9bab4, skip='b')
                if not up:
                    for s, x in ((1, a0), (-1, b0)):  # 过道两边的墙、开着的门
                        S.box('white', .26, h, d - 2.3, (x - s * .0, 0, 0), color=WALLW, skip='tb')
                        S.box('timber', .08, 3.0, 1.35, (x + s * .20, .02, .35), color=RED, skip='b')
                    S.box('q-lacquer', b0 - a0, h - 3.05, .14, ((a0 + b0) / 2, 3.05, 1.05), skip='lr')
                    S.box('q-lacquer', b0 - a0, .05, d - .2, ((a0 + b0) / 2, h - .06, 0), color=0x4d3a2a, skip='tlrkf')
                    e = w / 2 + .2
                    for s in (1, -1):
                        S.block(s * (e + b0) / 2, 0, e - b0 + .13, d - 2.3, h)
                    S.box('q-lacquer', w + .3, .22, d + .4, (0, h, 0), skip='')
                    for t in (0, math.pi):
                        with S.at(0, 0, 0, t):
                            balcony(S, (-w / 2, front), (w / 2, front), h + .22)
                    for s in (1, -1):
                        balcony(S, (s * w / 2, front), (s * w / 2, -front), h + .22)
                    S.block(0, 0, w + .3, d + .4, h + .22 + h2, h)
            y += h + .22 * (not up)
        with S.at(0, y, 0):
            S.box('q-lacquer', w - .2, .06, d - .2, (0, -.08, 0), skip='tlrkf')
            S.box('q-paint', w, .28, d, skip='tb')
            with S.at(0, .34, 0):
                juan(S, w, d, 'xie', 1.1, gable='white', gcolor=CREAM, step=.36)


def half_eave(S, w, run, h):
    """前檐一溜腰檐：从上层窗下斜到前廊柱外头。y=0 在上头那条线，z=0 贴着上层的墙。"""
    p, u, lane, raf = Part(), Part(), Part(), Part()
    at = lambda x, t: (x, -h * (t * .75 + t * t * .25) + (h * .5 * t * t * .3), run * t)
    ts = [0, 1] if S.far else [0, .33, .67, 1]
    for t0, t1 in zip(ts, ts[1:]):
        p.quad(at(-w / 2, t1), at(w / 2, t1), at(w / 2, t0), at(-w / 2, t0), [(x / 2.4, t * run / 2.4) for x, t in ((-w / 2, t1), (w / 2, t1), (w / 2, t0), (-w / 2, t0))])
        lo = lambda x, t: (at(x, t)[0], at(x, t)[1] - .14, at(x, t)[2])
        u.quad(lo(-w / 2, t0), lo(w / 2, t0), lo(w / 2, t1), lo(-w / 2, t1))
        for s in (1, -1):
            q = [at(s * w / 2, t1), at(s * w / 2, t0), lo(s * w / 2, t0), lo(s * w / 2, t1)]
            u.quad(*(q if s < 0 else q[::-1]))
    a, b = at(-w / 2, 1), at(w / 2, 1)
    u.quad((a[0], a[1] - .14, a[2]), (b[0], b[1] - .14, b[2]), b, a)
    S.put('tile', p).put('timber', u, color=GREEN)
    if S.far:
        return
    n = round(w / .33)
    for i in range(n):
        x = (i + .5 - n / 2) * w / n
        lane_on(lane, [at(x, t) for t in ts[::-1]], A(1, 0, 0))
        eave_on(lane, raf, at(x, 1), A(0, 0, 1), A(1, 0, 0), w / n, 1.)
    S.put('tile', lane).put('timber', raf, color=0x4a6350)


def qingbi(S, n=5, w=17.0, d=7.8, h1=3.7, h2=3.0, base=.6, look='绿绿步'):
    """清閟阁：两层五间，硬山；上层往后退一条廊，廊顶是一溜腰檐，像文津阁那样。底下正中一间前后敞着，能穿过去。"""
    X = bays(w, n, 1.12)
    m = n // 2
    porch = 1.6
    front, back = d / 2, d / 2
    plinth(S, w + 1.2, d + 1.9, base, wide=X[m + 1] - X[m] + .4)
    pole = pole_of(look)
    with S.at(0, base, 0):
        for x in X:
            post(S, x, front, h1 - .5, .16, pole)
            S.block(x, front, .34, .34, h1)
        beams(S, X, front, h1 - .5, 0, .58, small=False, over=.09)
        z = front - porch
        for i in range(n):
            a, b = X[i], X[i + 1]
            if i != m:
                sash(S, a, b, 0, h1 - .45, z + .03, 'door' if abs(i - m) < 2 else 'window', look)
                sash(S, -b, -a, 0, h1 - .45, back + .03, 'window', look, math.pi)
            S.box('timber', b - a, .45, .08, ((a + b) / 2, h1 - .45, z), color=WOODS[look[1]][2], skip='tblrk')
            sash(S, a, b, h1 + .75, h2 - .75, z + .03, 'window', look, board=True)
            S.box('timber', b - a, .80, .10, ((a + b) / 2, h1, z), color=WOODS[look[1]][2], skip='tblrk')
            sash(S, -b, -a, h1 + .10, h2 - .10, back + .03, 'window', look, math.pi, board=True)
            if not S.far:
                fringe(S, (a + .18, front), (b - .18, front), h1 - .84)
        for s in (1, -1):
            S.box('brick', .44, h1 + h2, d - porch, (s * w / 2, 0, -porch / 2), skip='tb')
            S.box('brick', .44, h1 - .5, porch * .4, (s * w / 2, 0, front - porch * .2), skip='b')
        with S.at(0, h1 + .72, z + .04):
            half_eave(S, w + .5, porch + .95, 1.0)
        a0, b0 = X[m], X[m + 1]
        for s, x in ((1, a0), (-1, b0)):  # 过道两边的隔断、往里开着的门
            S.box('white', .12, h1, d - porch - .1, (x, 0, -porch / 2), color=WALLW, skip='tb')
            S.box('timber', .08, h1 - .6, 1.0, (x + s * .12, .02, z - .62), color=WOODS[look[1]][2], skip='b')
            S.block(s * (w / 2 + .2 + b0) / 2, -porch / 2, w / 2 + .2 - b0 + .1, d - porch, h1)
        S.box('q-lacquer', w - .3, .06, d - porch, (0, h1 - .06, -porch / 2), skip='tlrk')
        S.block(0, -porch / 2, w + .4, d - porch, h1 + h2, h1)
        beams(S, X, z, h1 + h2, 0, .58, small=False, over=.09)
        beams(S, X, back, h1 + h2, math.pi, .58, small=False, over=.09)
        with S.at(0, h1 + h2, -porch / 2):
            S.box('q-lacquer', w - .2, .06, d - porch - .1, (0, -.08, 0), skip='tlrkf')
            S.box('q-paint', w, .26, d - porch, skip='tb')
            with S.at(0, .32, 0):
                juan(S, w, d - porch, 'ying', .95, gable='brick')


def lakeside(S):
    """映清斋：九间，前檐三面临水，底下是从湖里砌起来的石基；正中一间前后敞着，能穿过去。"""
    S.box('lime', 31.4, 1.42, 10.4, (0, -1.40, .4), color=SLATE, skip='b')
    S.block(0, .4, 31.4, 10.4, .05, -1.4)
    lodge(S, 9, 29.2, 6.8, 3.6, top='xie', porch=1.4, base=.54, look='绿红锦', open_=True)


def stone_house(S, w=9.4, d=5.2, h=3.0):
    """云林石室：三间小石屋，墙是一块块青石砌的，石窗框，灰瓦硬山顶。"""
    plinth(S, w + .9, d + .9, .26, back=False, wide=2.4)
    with S.at(0, .26, 0):
        cols = (0x9c988c, 0x8d897e, 0xa7a296, 0x949084)
        for t, long, off in ((0, w, d / 2), (math.pi, w, d / 2), (math.pi / 2, d - .5, w / 2), (-math.pi / 2, d - .5, w / 2)):
            with S.at(0, 0, 0, t):
                holes = [] if t else [(-.65, .65, 0, 2.25), (-3.7, -2.1, .95, 2.15), (2.1, 3.7, .95, 2.15)]
                rows = 1 if S.far else 8
                for r in range(rows):
                    y0, y1 = h * r / rows, h * (r + 1) / rows
                    cut = {-long / 2, long / 2}
                    if not S.far:
                        cut |= {x for k in range(1, 8) for x in [(-long / 2 + (k + .5 * (r % 2) + .13 * math.sin(k * 3 + r)) * 1.25)] if abs(x) < long / 2 - .3}
                    for a, b, lo, hi in holes:
                        if S.far or y1 > lo + .02 and y0 < hi - .02:
                            cut = {x for x in cut if not a - .25 < x < b + .25} | {a, b}
                    cut = sorted(cut)
                    for i, (a, b) in enumerate(zip(cut, cut[1:])):
                        if not S.far and any(abs((a + b) / 2 - (p + q) / 2) < .1 and y1 > lo + .02 and y0 < hi - .02 for p, q, lo, hi in holes):
                            continue
                        S.box('lime', b - a - (.02 if not S.far else 0), y1 - y0 - (.02 if not S.far else 0), .42 + .03 * ((i + r) % 3 == 0), ((a + b) / 2, y0, off - .21), color=cols[(i * 3 + r * 2) % 4], skip='bk' if S.far else 'k')
                S.box('lime', long, h, .30, (0, 0, off - .27), color=0x5d5a52, skip='tbk') if t and not S.far else None
                for a, b, lo, hi in holes:
                    mid, wide = (a + b) / 2, b - a
                    for x in (a - .06, b + .06):
                        S.box('lime', .16, hi - lo + .1, .50, (x, lo - .05, off - .2), color=BASE, skip='k')
                    S.box('lime', wide + .5, .20, .54, (mid, hi, off - .2), color=BASE, skip='k')
                    if lo:
                        S.box('lime', wide + .4, .14, .56, (mid, lo - .14, off - .2), color=BASE, skip='k')
                        sash(S, a, b, lo - .62, hi - lo + .62, off - .28, 'window', '绿绿步')
                    else:
                        S.box('timber', wide, hi, .08, (mid, 0, off - .30), color=0x3a6249, skip='k')
                        S.box('timber', .03, hi, .10, (mid, 0, off - .29), color=0x274432, skip='k')
        S.block(0, 0, w, d, h)
        with S.at(0, h + .06, 0):
            S.box('lime', w, .14, d, (0, -.08, 0), color=0x9c988c, skip='')
            juan(S, w, d, 'ying', .55, gable='brick')


def pier_hall(S):
    """丛芳榭：湖里一座石台，台上三间敞厅，背后一道三孔石平桥接到岸。"""
    w, d, y = 15., 10.6, .34
    S.box('lime', w - .3, 1.5, d - .3, (0, y - 1.62, 0), color=SLATE, skip='tb')
    S.box('lime', w, .16, d, (0, y - .16, 0), color=BASE, skip='')
    S.block(0, 0, w, d, y, -1.3)
    a, b = w / 2 - .14, d / 2 - .14
    for p, q in (((-a, b), (a, b)), ((a, b), (a, -b)), ((-a, -b), (-a, b)), ((-a, -b), (-1.2, -b)), ((1.2, -b), (a, -b))):
        rail(S, p, q, y, 'lime', 1.8, 'stone', color=BASE, high=.8)
    with S.at(0, y, 0):
        openhall(S, base=.34)
    z0, z1 = -d / 2, -15.6
    for i in range(3):
        a, b = z0 + (z1 - z0) * i / 3, z0 + (z1 - z0) * (i + 1) / 3
        for s in (1, -1):
            S.box('lime', 1.18, .20, abs(b - a) - .02, (s * .60, y - .20, (a + b) / 2), color=(0xb7b2a5, 0xaeaa9c)[(i + (s > 0)) % 2], skip='')
        S.box('lime', 2.1, 1.4, .5, (0, y - 1.6, b), color=0x8f8b80, skip='b')
    S.block(0, (z0 + z1) / 2, 2.4, z0 - z1, y, y - .3)
    for s in (1, -1):
        S.box('lime', .16, .24, z0 - z1, (s * 1.12, y, (z0 + z1) / 2), color=BASE, skip='b')


# ---------- 船坞、船 ----------
def boathouse(S):
    """船坞：两条石岸夹着一道水，上头一座长屋顶，南头敞着进船。东边的石岸宽些，接到岸上。"""
    long, y = 16., .34
    for x, w in ((-3.55, 1.5), (4.55, 3.5)):
        S.box('lime', w, 1.7, long, (x, y - 1.70, 0), color=SLATE, skip='tb')
        S.box('lime', w + .1, .14, long + .1, (x, y - .14, 0), color=BASE, skip='')
        S.block(x, 0, w, long, y, -1.3)
    S.box('lime', 5.7, 1.5, .6, (0, y - 1.5, -long / 2 + .3), color=SLATE, skip='b')
    S.block(0, -long / 2 + .3, 5.7, .6, y, -1.3)
    n, h, pole = 5, 3.4, WOODS['褐'][1]
    Z = np.linspace(-7.3, 7.3, n + 1)
    with S.at(0, y, 0, math.pi / 2):
        for s in (1, -1):
            with S.at(0, 0, 0, 0 if s > 0 else math.pi):
                for x in Z:
                    post(S, x, 3.4, h, .15, pole)
                    S.block(x, 3.4, .32, .32, h)
                for a, b in zip(Z, Z[1:]):
                    if not S.far:
                        fringe(S, (a + .16, 3.4), (b - .16, 3.4), h - .36)
                beams(S, Z, 3.4, h, 0, .56, small=False, over=.09)
        S.box('timber', 14.6, .05, 6.7, (0, h - .05, 0), color=0x5b4630, skip='tlrkf')
        S.box('q-paint', 14.6, .24, 6.8, (0, h, 0), skip='tb')
        with S.at(0, h + .30, 0):
            juan(S, 14.6, 6.8, 'xuan', .95, gable='timber', gcolor=0x8c2f20)


def barge(S):
    """画舫：平底木船，中舱有隔扇窗，前后敞棚，灰瓦卷棚顶。船头朝 +z。样子是示意。"""
    L, B_, deck = 12.4, 3.0, .52
    m = 6 if S.far else 18
    wide = lambda t: B_ / 2 * (1 - max(0, abs(t) - .55) ** 2 * 2.2)
    lift = lambda t: max(0, abs(t) - .5) ** 2 * 1.5
    hull, top, band = Part(), Part(), Part()
    ts = np.linspace(-1, 1, m + 1)
    for a, b in zip(ts, ts[1:]):
        for s in (1, -1):
            f = lambda t, k, y: (s * wide(t) * k, y + lift(t), t * L / 2 * (1 if k > .9 else .94))
            q = [f(a, .82, -.55), f(b, .82, -.55), f(b, 1, deck), f(a, 1, deck)]
            hull.quad(*(q if s < 0 else q[::-1]))
            q = [f(a, 1.02, deck - .14), f(b, 1.02, deck - .14), f(b, 1.02, deck + .10), f(a, 1.02, deck + .10)]
            band.quad(*(q if s < 0 else q[::-1]))
            q = [f(a, .96, deck + .10), f(b, .96, deck + .10), f(b, .96, deck - .04), f(a, .96, deck - .04)]
            band.quad(*(q if s < 0 else q[::-1]))
            q = [f(a, 1.02, deck + .10), f(b, 1.02, deck + .10), f(b, .96, deck + .10), f(a, .96, deck + .10)]
            band.quad(*(q if s < 0 else q[::-1]))
        g = lambda t, s: (s * wide(t), deck + lift(t) - .02, t * L / 2)
        top.quad(g(a, -1), g(b, -1), g(b, 1), g(a, 1), [(0, a * 3), (0, b * 3), (1, b * 3), (1, a * 3)])
    for t in (-1, 1):
        q = [(-wide(t) * .82, -.55 + lift(t), t * L / 2 * .94), (wide(t) * .82, -.55 + lift(t), t * L / 2 * .94), (wide(t), deck + lift(t) + .1, t * L / 2), (-wide(t), deck + lift(t) + .1, t * L / 2)]
        hull.quad(*(q if t > 0 else q[::-1]))
    S.put('timber', hull, color=0x5a4130).put('timber', top, color=0x8a6a45).put('timber', band, color=RED)
    S.block(0, 0, 2.9, 11.4, 3.2, -.6)
    with S.at(0, deck, 0):
        h = 2.15
        for z0, z1 in ((-2.6, 2.4),):  # 中舱
            for s in (1, -1):
                n = 4
                with S.at(0, 0, (z0 + z1) / 2, s * math.pi / 2):
                    for i in range(n):
                        a, b = -(z1 - z0) / 2 + (z1 - z0) * i / n, -(z1 - z0) / 2 + (z1 - z0) * (i + 1) / n
                        sash(S, a, b, 0, h, 1.12, 'window', '红绿步', board=True)
            for z, t in ((z0, math.pi), (z1, 0)):
                with S.at(0, 0, z, t):
                    sash(S, -1.12, 1.12, 0, h, 0, 'door', '红绿步')
        for z in (-4.5, 4.3):
            for s in (1, -1):
                S.box('q-lacquer', .11, h, .11, (s * 1.08, 0, z), skip='tb')
        for z0, z1 in ((-4.5, -2.6), (2.4, 4.3)):
            for s in (1, -1):
                fringe(S, (s * 1.08, z0 + .1), (s * 1.08, z1 - .1), h)
                low_rail(S, (s * 1.08, z0 + .1), (s * 1.08, z1 - .1), 0, seat=False)
        for t in (0, math.pi / 2, math.pi, -math.pi / 2):
            side = t in (math.pi / 2, -math.pi / 2)
            beams(S, np.array([-4.45, 4.35]) if side else np.array([-1.12, 1.12]), 1.14 if side else 4.38 if t == 0 else 4.52, h + .20, t, .40, small=False, over=.04)
        with S.at(0, h + .30, -.08, math.pi / 2):
            S.box('timber', 8.8, .05, 2.2, (0, -.12, 0), color=0x5b4630, skip='tlrkf')
            juan(Shrunk(S, .62), 8.9 / .62, 2.25 / .62, 'xuan', .72, gable='timber', gcolor=RED)


# ---------- 小件 ----------
PETAL = [(-.07, 0), (.07, 0), (.135, .05), (.15, .11), (.12, .17), (.05, .215), (0, .235), (-.05, .215), (-.12, .17), (-.15, .11), (-.135, .05)]  # 莲瓣


def lotus_stand(S):
    """青莲朵底下的海棠形石座：长 2.225、宽 1.40、高 .815 米。石头本身在 stones_shizilin.py。"""
    n = 16 if S.far else 48
    lobe = lambda a: 1 + .07 * math.cos(4 * a) - .02
    ring = lambda k, y: [(math.sin(t) * 1.1125 * k * lobe(t), y, math.cos(t) * .70 * k * lobe(t)) for t in np.linspace(0, 2 * math.pi, n + 1)]
    prof = [(1., -.1), (1., .12), (.93, .17), (.86, .24), (.84, .55), (.90, .62), (.98, .67), (.98, .815), (.80, .815), (.78, .74)]
    p = Part()
    for (a, ya), (b, yb) in zip(prof, prof[1:]):
        lo, hi = ring(a, ya), ring(b, yb)
        for k in range(n):
            p.quad(lo[k], lo[k + 1], hi[k + 1], hi[k])
    p.face(ring(.78, .74)[:-1], [(0, 0)] * n)
    S.put('lime', p, color=0xa9ada6)
    if not S.far:
        for i in range(16):
            t = i * math.pi / 8
            S.put('lime', Part().slab(PETAL, .05), (math.sin(t) * 1.1125 * .85 * lobe(t), .28, math.cos(t) * .70 * .85 * lobe(t)), math.atan2(math.sin(t) / 1.1125, math.cos(t) / .70), color=0xb5b9b1)
    S.block(0, 0, 2.3, 1.5, 2.2)


def plum_stele(S):
    """梅石碑：莲花座、碑身、庑殿顶的碑首。碑面刻的梅花和石头没有做。"""
    n = 8 if S.far else 24
    S.put('lime', Part().lathe([(.86, 0), (.86, .14), (.72, .22), (.60, .30), (.66, .42), (.80, .52), (.78, .60), (0, .60)], n, sz=.55), color=BASE)
    if not S.far:
        for i in range(14):
            t = i * math.pi / 7
            S.put('lime', Part().slab(PETAL, .05), (math.sin(t) * .70, .33, math.cos(t) * .70 * .55), math.atan2(math.sin(t) * .55, math.cos(t)), color=0xd2cdbf)
    S.box('lime', 1.12, 1.95, .30, (0, .58, 0), color=0x8f938d, skip='b')
    for f in (1, -1):
        for x, y, w, h in ((0, .66, .98, .05), (0, 2.38, .98, .05), (-.49, .66, .05, 1.77), (.49, .66, .05, 1.77)):
            S.box('lime', w, h, .03, (x, y, f * .16), color=0xa7aba4, skip='')
    with S.at(0, 2.53, 0):
        S.box('lime', 1.24, .14, .40, color=BASE, skip='')
        p = Part()
        a, b, r, h = .82, .40, .46, .46
        for f in (1, -1):
            q = [(-a, .14, f * b), (a, .14, f * b), (r, .14 + h, 0), (-r, .14 + h, 0)]
            p.quad(*(q if f > 0 else q[::-1]))
            q = [(f * a, .14, b), (f * a, .14, -b), (f * r, .14 + h, 0)]
            p.face(q if f > 0 else q[::-1], [(0, 0)] * 3)
        S.put('lime', p, color=0xb5b1a4)
        S.box('lime', 1.64, .09, .80, (0, .07, 0), color=0xb5b1a4, skip='')
        S.box('lime', .98, .10, .12, (0, .14 + h - .04, 0), color=BASE, skip='')
    S.block(0, 0, 1.7, 1.0, 3.1)


def hill_steps(S, x0, y0, x1, y1, wide, high):
    """叠山上的石级：一级一块毛石条，大小、出进都差一点。坐标照 stones_shizilin.py 的坡（y 向北）；能走的坡块、挡路块也在那边。"""
    long, turn = math.hypot(x1 - x0, y1 - y0), math.atan2(x0 - x1, -(y0 - y1))
    with S.at((x0 + x1) / 2, 0, -(y0 + y1) / 2, turn):
        n = max(3, round(high / (.17 if not S.far else .6)))
        for i in range(n):
            y, z = high * (i + 1) / n, long / 2 - long * (i + .5) / n
            w = wide * (.94 + .08 * math.sin(i * 2.7))
            S.box('lime', w, .34, long / n + .12, (.05 * math.sin(i * 1.9), y - .34, z), .04 * math.sin(i * 3.1), color=(0x9a968b, 0x8d897e, 0xa6a196)[i % 3], skip='bk')


STEPS = {'狮林主山': (12., 5.05, 4.2, 5.05, 1.7, 4.6), '熙春洞': (14., 1., 9., 1., 1.7, 2.9), '云林山': (0., -9., 0., -5.5, 2.4, 2.0), '小亭山': (0., -10.2, 0., -5.4, 1.8, 2.4)}


if __name__ == '__main__':
    M = Marks('changchun-b', '长春园第二批', 'ming')
    big = lambda w, h=7: ((w * .55, h * 1.05, w * 1.25), (0, h * .42, 0))
    side = lambda w, h=7: ((w * 1.2, h * .6, w * .45), (0, h * .42, 0))
    M.add('琉璃塔', pagoda, [((13, 9, 30), (0, 11.4, 0), 40), ((5, 5, 13), (0, 5.4, 0), 40), ((4, 17, 12), (0, 16.4, 0), 40)])
    temple = dict(n=5, w=17.0, d=8.8, h=4.0, base=.72, porch=1.5)
    M.add('佛殿五', great, [big(20, 9), ((2.4, 2.4, 11), (-1, 2, 0), 26)], look='红红步', **temple)
    M.add('堂五', great, [big(20, 9), side(20, 9)], look='绿绿步', **temple)
    M.add('堂三', great, [big(15, 8)], n=3, w=11.2, d=7.6, h=3.6, base=.5, porch=1.4, look='绿红锦')
    M.add('高台', terrace, big(28, 4))
    M.add('城关', pass_, [big(11, 10), side(11, 10)])
    M.add('东宫门楼', gate_tower, [big(24, 11), ((-9, 6, -22), (0, 4, 0))])
    M.add('清閟阁', qingbi, [big(19, 10), side(19, 10)])
    M.add('小香幢', house2, big(9, 9), n=1, w=5.4, d=5.4, h1=3.3, h2=2.8, look='红绿步')
    M.add('映清斋', lakeside, [big(32, 8)])
    M.add('敞厅五', openhall, [big(18, 7)], n=5, w=15.6, d=6.)
    M.add('水榭', pier_hall, [big(18, 8), ((9, 5, -24), (0, 1, -6))])
    M.add('虹桥石', rainbow, [((7, 3.4, 13), (0, .8, 0)), ((13, 5, 7), (0, .8, 0))])
    M.add('石曲桥', slabs, ((8, 6, 17), (0, 0, 0)))
    M.add('水门', water_gate, big(12, 6))
    M.add('石屋', stone_house, [big(11, 6)])
    M.add('船坞', boathouse, [((13, 6, 19), (0, 2, 0)), ((20, 5, 3), (0, 2, 0))])
    M.add('画舫', barge, [((9, 4, 12), (0, 1.4, 0)), ((13, 3.4, 1), (0, 1.4, 0))])
    M.add('青莲朵', lotus_stand, ((2.4, 2.2, 4), (0, .5, 0)))
    M.add('梅石碑', plum_stele, ((2.4, 2.6, 5), (0, 1.5, 0)))
    for name, line in STEPS.items():
        M.add(name, hill_steps, ((9, 6, 14), (0, 1, 0)), x0=line[0], y0=line[1], x1=line[2], y1=line[3], wide=line[4], high=line[5])
    if 'join' in args():
        M.only = None
    M.save({})
