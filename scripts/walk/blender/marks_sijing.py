"""圆明园四十景第一批：后湖一圈九个岛上的房子、亭子、廊子、桥头小件。写成 public/walk/marks/sijing.bin，由 src/lib/timeline/walk-sijing.ts 摆开。
间数照《钦定日下旧闻考》卷八十、卷八十一；样子参考 1744 年《圆明园四十景图咏》；一间多宽、多深、多高书里都没写，是推测。
清代园林里的房子和宫里不一样：灰瓦、卷棚顶（没有正脊，顶上是圆的），不做斗拱。

屋顶（逐座对 1744 年的画）：九景里没有一座带正脊。歇山卷棚：九州清晏三座正殿、镂月开云、五福堂、光风霁月堂、上下天光楼、天然图画的楼；硬山卷棚：碧桐书院、慈云普护前殿、平安院、杏花春馆、素心堂、茹古涵今前后殿和各处书斋；重檐四角攒尖：韶景轩；六角攒尖：钟楼、上下天光的水亭。屋面都从 roof_juan.py 出。
门窗、柱子（也照画；九景里没看到金色菱花，正殿用不用菱花也没有查到文字，所以一律用糊纸的木格窗，不贴金）：
  第一档 步步锦：九州清晏殿、圆明园殿、五福堂、天地一家春 红柱绿棂；奉三无私 黑褐柱黑褐棂；镂月开云 素木柱素木棂；光风霁月堂 绿柱红棂；乐安和、天然图画各楼、慈云普护楼、钟楼 红柱红棂（乐安和是推测）；上下天光楼 绿柱绿棂。
  第二档 灯笼锦：韶景轩、素心堂、欢喜佛场、龙王殿、道士庐 红柱红棂；碧桐书院、平安院、茹古涵今和各处书斋 绿柱红棂。冰裂纹：杏花春馆的春雨轩、镜水斋 黑褐柱黑褐棂。画上只看得清柱子颜色和糊纸，花样是哪一种是示意。
镂月开云殿：书上说屋顶用两种颜色的瓦，没说是哪两种；画上屋脊和檐口是蓝的，坡面橙黄夹灰绿，所以做黄瓦蓝脊。坐凳、楣子画上看不清，用木本色，是示意。
井亭（杏花春馆，放大看）：四根直柱立在白石台上，另有四根长红戗杆从柱头斜撑到台外的地上，井前一条石水槽折着通到菜地，都照画做。
示意的小件（画上看不清）：石栏的莲瓣柱头、栏板浅框，钟面的数字和指针，竹篱的编法，井圈的绳印和水桶。坐标同 marks_late_lib：x 东、y 上、z 南，正面朝 +z。"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import marks_late_lib as late  # noqa: E402
from marks_ymy_lib import *  # noqa: E402,F401,F403
from marks_ymy_garden import cane, peony  # noqa: E402
from marks_qing_lib import V, bays, beams, cell  # noqa: E402
from roof_juan import Shrunk, cone_tiles, juan, profile, ridge  # noqa: E402

GREEN, WALLW, SLATE, BASE, STRAW, SOIL = 0x3c5a48, 0xe9e4d8, 0x8f8d86, 0xc9c4b6, 0xa08a5a, 0x7a5c42


# ---------- 屋顶 ----------
def tent(S, n, r, h, over=.9, tile='tile', color=None, top=True):
    """n 边的攒尖顶，角到中心 r（柱子），檐口再挑出去；尖上一颗宝顶。0 号边朝南。"""
    R = r + over / math.cos(math.pi / n)
    half, off = R * math.sin(math.pi / n), R * math.cos(math.pi / n)
    up = lambda t: h * (t * .62 + t * t * .38)
    lift = lambda t, s: .30 * abs(s) ** 4 * (1 - t) ** 2
    cols = [-1, 0, 1] if S.far else [-1, -.8, -.45, 0, .45, .8, 1]
    rows = [0, .5, 1] if S.far else [0, .2, .45, .72, 1]
    at = lambda s, t, y=0.: (s * half * (1 - t * .985), up(t) + lift(t, s) + y, off * (1 - t * .985))
    p, e, u, l, raf = Part(), Part(), Part(), Part(), Part()
    slope = math.hypot(off, h)
    for k in range(n):
        f, q, g, m, w = Part(), Part(), Part(), Part(), Part()
        for t0, t1 in zip(rows, rows[1:]):
            for a, b in zip(cols, cols[1:]):
                f.quad(at(a, t0), at(b, t0), at(b, t1), at(a, t1), [(s * half * (1 - t) / 2.4, t * slope / 2.4) for s, t in ((a, t0), (b, t0), (b, t1), (a, t1))])
        for a, b in zip(cols, cols[1:]):
            q.quad(at(a, 0, -.15), at(b, 0, -.15), at(b, 0), at(a, 0))
            i = lambda s: (s * r * math.sin(math.pi / n), .05, r * math.cos(math.pi / n))
            g.quad(i(a), i(b), at(b, 0, -.14), at(a, 0, -.14))
        if not S.far:
            spot = lambda x, t: (x, up(t) + lift(t, min(1, abs(x) / (half * (1 - t * .985)))), off * (1 - t * .985))
            cone_tiles(m, w, half, half * .015, spot, rows, over)
        T = Y(2 * math.pi * k / n)
        p.add(f, T); e.add(q, T); u.add(g, T); l.add(m, T); raf.add(w, T)
        ridge(S, 'ridge', [T @ (np.array(at(1, t)) + A(0, .05, 0)) for t in (rows if not S.far else (0, 1))], .11, plug=(1, 0))
    S.put(tile, p, color=color).put('timber', e, color=0x3a4a40).put('timber', u, color=GREEN)
    if not S.far:
        S.put(tile, l, color=color).put('timber', raf, color=0x4a6350)
    if top:
        S.put('tint', Part().lathe([(.20, 0), (.24, .08), (.12, .16), (.22, .30), (.24, .44), (.12, .58), (0, .72)], 6 if S.far else 12), (0, h - .10, 0), color=0x9c8a5e)
    S.pitch(0, 0, 2 * R, 2 * R, -.15, h, 0, .1, True)


# ---------- 柱子、台基、栏杆 ----------
def post(S, x, z, h, r=.15, color=None, y=0., foot=True):
    paint = 'q-lacquer' if color is None else 'timber'
    if S.far:
        S.box(paint, r * 1.8, h, r * 1.8, (x, y, z), color=color, skip='tb')
        return
    S.put(paint, once(('garden', 'post'), lambda: Part().lathe([(1, 0), (.93, 1)], 10)), (x, y, z), scale=(r, h, r), color=color)
    if foot:
        S.put('lime', once(('garden', 'foot'), lambda: Part().lathe([(1.5, 0), (1.5, .08), (1.15, .14)], 10)), (x, y, z), scale=(r, 1, r), color=BASE)


def plinth(S, w, d, h, back=True, steps_=True, wide=2.6):
    """青石台基：四边压石条，前后各几级踏步。"""
    S.box('brick', w - .12, h - .12, d - .12, skip='bt')
    S.box('lime', w, .14, d, (0, h - .14, 0), color=BASE, skip='b')
    S.block(0, 0, w, d, h)
    if not steps_:
        return
    for s in (1, -1) if back else (1,):
        with S.at(0, 0, 0, 0 if s > 0 else math.pi):
            stairs(S, 0, d / 2, wide, h, .34 * max(2, round(h / .16)), cheeks=True, n=max(2, round(h / .16)))


def low_rail(S, a, b, y=0., color=None, seat=True, look=None):
    """坐凳栏杆：一块凳板，底下是步步锦的格子。look 同 sash：凳板、格子的颜色跟着柱子走，见 BENCH；不写就是红凳板、绿格子。"""
    plank, color = BENCH[look[0]] if look else (None, color)
    a, b = np.array(a, float), np.array(b, float)
    L, turn = math.dist(a, b), -math.atan2(b[1] - a[1], b[0] - a[0])
    m = (a + b) / 2
    c = GREEN if color is None else color
    with S.at(m[0], y, m[1], turn):
        S.box('timber' if plank else 'q-lacquer', L, .07, .34 if seat else .12, (0, .44, 0), color=plank)
        if S.far:
            S.box('timber', L, .3, .04, (0, .1, 0), color=c, skip='tblr')
        else:
            for h in (.08, .25):
                S.box('timber', L, .04, .04, (0, h, 0), color=c, skip='lr')
            n = max(2, round(L / .38))
            for i in range(n + 1):
                S.box('timber', .04, .36, .04, (-L / 2 + L * i / n, .08, 0), color=c, skip='tb')
        S.block(0, 0, L, .34, .5)


def fringe(S, a, b, y, color=None):
    """倒挂楣子：柱头之间挂的一溜格子。"""
    c = color or GREEN
    a, b = np.array(a, float), np.array(b, float)
    L, turn = math.dist(a, b), -math.atan2(b[1] - a[1], b[0] - a[0])
    m = (a + b) / 2
    with S.at(m[0], y, m[1], turn):
        if S.far:
            S.box('timber', L, .3, .05, (0, -.3, 0), color=c, skip='lr')
            return
        for h in (-.05, -.34):
            S.box('timber', L, .04, .04, (0, h, 0), color=c, skip='lr')
        n = max(2, round(L / .30))
        for i in range(n + 1):
            S.box('timber', .035, .32, .035, (-L / 2 + L * i / n, -.36, 0), color=c, skip='tb')
        S.box('timber', L, .035, .035, (0, -.20, 0), color=color or 0x8c2a1c, skip='lr')


# ---------- 门窗、柱子的颜色 ----------
# 照 1744 年四十景图一座一座对的：九景里没有一处金色菱花，都是糊白纸的木格窗，窗下灰砖坎墙。四种木头颜色，格子两种一换。
# 正殿该不该用菱花，没有查到文字，画上也没有，所以这一批一律不用。
WOODS = {'红': (0, None, 0x8c2f20), '绿': (1, GREEN, 0x3a6249), '素': (2, 0x9a6a3c, 0x8f6539), '褐': (3, 0x4f3c2f, 0x4f3c2f)}  # 贴图第几列、柱子颜色（没写就是大红漆）、抱框颜色
BENCH = {'红': (None, GREEN), '绿': (GREEN, GREEN), '素': (0x8a5f36, 0x8f6539), '褐': (0x4f3c2f, 0x4f3c2f)}  # 坐凳：凳板、格子。跟着柱子走。镂月开云：画上窗子下半截有两块绿，外面一道红线，分不清是坎墙还是坐凳，坐凳一律用木本色


FLAT[0] = True  # 平墙切格、按面给朝向，见 marks_ymy_lib 的 grid_walls
STEP = 0xbfbaac  # 踏步：青白石，比台基压面石略深一点。公用的踏步默认是西洋楼那种汉白玉，放在这里比旁边的石料白一大截
_steps = stairs


def stairs(S, *a, **k):  # noqa: F811
    """踏步，用法同 marks_ymy_lib 的 stairs，石色跟这里的台基走。"""
    return _steps(S, *a, **{'paint': 'lime', 'color': STEP, 'cut': even_treads, **k})


def even_treads(p, wide, rise, run, n):
    """一级一整条石头：踏面平、边上倒一点圆。公用的 treads 中间踩凹、横着分六格，用在这么短的台阶上像几块颜色不一的石板拼的。"""
    r, t, x = rise / n, run / n, wide / 2
    for k in range(n):
        y, z = rise - r * k, t * k
        rows = [(y, z), (y, z + t - .016), (y - .016, z + t), (y - r, z + t)]  # 棱上只倒一个小斜角，倒圆了整级像一根圆筒
        for (y0, z0), (y1, z1) in zip(rows, rows[1:]):
            p.quad((-x, y1, z1), (x, y1, z1), (x, y0, z0), (-x, y0, z0))
    return p


def pole_of(look):
    return WOODS[look[0]][1]


def sash(S, a, b, y, h, z, kind, look='红绿步', turn=0., board=False):
    """一间门窗。look 三个字：柱子颜色、窗棂颜色、花样（步 步步锦，锦 灯笼锦或冰裂纹）。door 是落地隔扇，window 是灰砖坎墙上头开窗，顶上一溜横披。board 是楼上：窗下用木板，不砌砖。"""
    col, _, frame = WOODS[look[1]]
    row = 0 if look[2] == '步' else 1
    w = b - a
    top = min(.62, h * .16)
    tall = h - top
    n = max(2, round(w / .78)) if not S.far else 2
    p = Part()
    e = .004
    at = lambda i, y0, y1, v0, v1, m: p.quad((a + w * i / m, y0, z), (a + w * (i + 1) / m, y0, z), (a + w * (i + 1) / m, y1, z), (a + w * i / m, y1, z), [(col / 4 + e, (1 - row) / 2 + v0 / 2 + e), ((col + 1) / 4 - e, (1 - row) / 2 + v0 / 2 + e), ((col + 1) / 4 - e, (1 - row) / 2 + v1 / 2 - e), (col / 4 + e, (1 - row) / 2 + v1 / 2 - e)])
    if kind == 'door':
        for i in range(n):
            at(i, y, y + tall, 0, 1, n)
    else:
        sill = tall * .32
        S.box('timber' if board else 'brick', w, sill, .10 if board else .30, Y(turn) @ A((a + b) / 2, y, z if board else z - .1), turn, color=frame if board else 0xb9bab4, skip='tbk')
        S.box('timber' if board else 'lime', w, .08, .20 if board else .40, Y(turn) @ A((a + b) / 2, y + sill - .05, z if board else z - .1), turn, color=frame if board else SLATE, skip='k')
        for i in range(n):
            at(i, y + sill + .03, y + tall, .345, 1, n)
    m = max(1, n // 2)
    for i in range(m):  # 横披：横着的一格
        at(i, y + tall + .08, y + h, .52, .80, m)
    S.put('q-lattice', p, turn=turn)
    if not S.far:
        S.box('timber', w, .12, .14, Y(turn) @ A((a + b) / 2, y + tall - .03, z), turn, color=frame, skip='lrk')
        for x in (a, b):
            S.box('timber', .13, h, .13, Y(turn) @ A(x, y, z), turn, color=frame, skip='tbk')


# ---------- 能走进去的屋子 ----------
GAPE = 2.0  # 敞着的两扇隔扇一共多宽


def doorway(S, a, b, h, z, look='红绿步', gape=GAPE):
    """正中一间：当中两扇隔扇往里开，贴着门框站住；两边各留一两扇关着，顶上照旧一溜横披。"""
    col, _, frame = WOODS[look[1]]
    row, w, m, e = 0 if look[2] == '步' else 1, b - a, (a + b) / 2, .004
    top = min(.62, h * .16)
    tall, half = h - top, gape / 2
    uv = lambda v0, v1: [(col / 4 + e, (1 - row) / 2 + v0 / 2 + e), ((col + 1) / 4 - e, (1 - row) / 2 + v0 / 2 + e), ((col + 1) / 4 - e, (1 - row) / 2 + v1 / 2 - e), (col / 4 + e, (1 - row) / 2 + v1 / 2 - e)]
    p = Part()
    for s, x0, x1 in ((-1, a, m - half), (1, m + half, b)):
        k = max(1, round((x1 - x0) / .78))
        for i in range(k):
            u, v = x0 + (x1 - x0) * i / k, x0 + (x1 - x0) * (i + 1) / k
            p.quad((u, 0, z), (v, 0, z), (v, tall, z), (u, tall, z), uv(0, 1))
        x = m + s * (half - .05)
        p.quad((x, .06, z - .06), (x, .06, z - .06 - half * .92), (x, tall - .04, z - .06 - half * .92), (x, tall - .04, z - .06), uv(0, 1))
        S.block(x, z - half / 2, .08, half, tall)
        S.box('timber', .12, tall, .13, (m + s * half, 0, z), color=frame, skip='tb')
    k = max(1, round(w / 1.56))
    for i in range(k):
        u, v = a + w * i / k, a + w * (i + 1) / k
        p.quad((u, tall + .08, z), (v, tall + .08, z), (v, h, z), (u, h, z), uv(.52, .80))
    S.put('q-lattice', p)
    S.box('timber', w, .12, .14, (m, tall - .03, z), color=frame, skip='lr')
    for x in (a, b):
        S.box('timber', .13, h, .13, (x, 0, z), color=frame, skip='tb')


def shell(S, X, n, w, d, h, porch, inner, doors=None, back=True, panel=None, rear=None, wood=WOODS['红'][2]):
    """屋子的壳：四面墙各挡各的路，只留门口；里头铺方砖，糊纸的顶棚，窗下的坎墙朝里也有一面。doors：哪几间敞着门；panel、rear：前后檐哪几间是落地隔扇（底下没有坎墙）。"""
    doors = [n // 2] if doors is None else doors
    z = d / 2 - porch
    for s in (1, -1):
        S.block(s * w / 2, -porch / 2, .44, d - porch, h)
    if back:
        S.block(0, -d / 2, w, .34, h)
    cuts = [-w / 2] + [v for i in doors for v in ((X[i] + X[i + 1]) / 2 - GAPE / 2, (X[i] + X[i + 1]) / 2 + GAPE / 2)] + [w / 2]
    for a, b in zip(cuts[::2], cuts[1::2]):
        S.block((a + b) / 2, z, b - a, .3, h)
    S.block(0, -porch / 2, w + .4, d - porch, h + .3, h)
    if S.far:
        return
    S.box('brick', w - .4, .03, d - porch - .1, (0, 0, -porch / 2), color=0x7d7a72, skip='bflrk')
    S.box('white', w - .42, .05, d - porch - .1, (0, inner - .02, -porch / 2), color=0xd9d2c0, skip='tlrfk')
    sill = (inner - min(.62, inner * .16)) * .32
    high = inner - min(.62, inner * .16) - .05  # 门窗和横披当中那根横木朝里的一面，不补上会漏一道光
    for i in range(n):
        a, b = X[i], X[i + 1]
        if i not in doors:
            S.box('timber', b - a, .16, .03, ((a + b) / 2, high, z - .06), color=wood, skip='lrf')
        S.box('timber', b - a, .16, .03, ((a + b) / 2, high, -d / 2 + .10), color=wood, skip='lrk')
        if i not in ({n // 2} | ({n // 2 - 1, n // 2 + 1} if n > 5 else set()) if panel is None else panel):
            S.box('white', b - a, sill, .03, ((a + b) / 2, 0, z - .22), color=WALLW, skip='tblrf')
        if i not in ({n // 2} if rear is None else rear):
            S.box('white', b - a, sill, .03, ((a + b) / 2, 0, -d / 2 + .22), color=WALLW, skip='tblrk')


# ---------- 房子 ----------
def lodge(S, n, w, d, h, top='xie', porch=1.3, base=.48, front='wd', back='w', tile='tile', color=None, tcolor=None, wood=None, open_=False, steps_=True, over=None, look='红绿步', room=None):
    """园子里的一座房：n 间，w、d 是柱子的宽深，h 柱高。前檐一溜廊子，隔扇退在里头；top：xie 歇山、ying 硬山。返回屋檐多高。
    room：能走进去的，给一个摆屋里东西的函数 room(S, w, d, h, porch, X)，正中一间敞着两扇隔扇。"""
    over = over or h * .30  # 小式出檐占柱高十分之三
    pole = pole_of(look)
    X = bays(w, n, 1.12)
    ends = .5 if top == 'ying' else .75
    if base:
        plinth(S, w + 2 * ends, d + 1.7, base, wide=(X[n // 2 + 1] - X[n // 2]) + .2, steps_=steps_)
    with S.at(0, base, 0):
        f, r = d / 2, .16 if h < 4 else .19
        for x in X:
            post(S, x, f, h, r, wood or pole)
            S.block(x, f, r * 2, r * 2, h)
        z = f - porch
        inner = h - .52
        for i in range(n):
            a, b = X[i], X[i + 1]
            mid = i == n // 2
            kind = (front[-1] if mid or (n > 5 and abs(i - n // 2) == 1) else front[0])
            if open_ and mid:
                S.box('timber' if pole else 'q-lacquer', b - a, .16, .16, ((a + b) / 2, inner - .16, z), color=pole)
            elif room and mid and not S.far:
                doorway(S, a, b, inner, z + .03, look)
            else:
                sash(S, a, b, 0, inner, z + .03, 'door' if kind == 'd' else 'window', look)  # 往前三厘米，别和山墙的端面齐平
            if back == 'w' and not (open_ and mid):
                sash(S, -b, -a, 0, inner, d / 2 + .03, 'door' if mid else 'window', look, math.pi)
            if not S.far and porch > .8:
                fringe(S, (a + r, f), (b - r, f), inner + .1, 0x8f6539 if look[0] == '素' else None)
                if not mid and base and top == 'xie':
                    low_rail(S, (a + r, f), (b - r, f), look=look)
        for x in X[1:-1] if S.far else X:  # 后檐柱、里头一排柱头
            post(S, x, -f, h, r, wood or pole)
        # 山墙
        side = 'brick' if top == 'ying' else 'white'  # 画上歇山的山墙都是粉墙，下脚灰砖
        for s in (1, -1):
            S.box(side, .40, h, d - porch, (s * w / 2, 0, -porch / 2), color=WALLW if side == 'white' else None, skip='tb')
            if side == 'white':
                S.box('brick', .48, .9, d - porch + .04, (s * w / 2, 0, -porch / 2), color=0xb9bab4, skip='b')
            elif porch > .5:
                S.box(side, .40, h, porch * .3, (s * w / 2, 0, f - porch * .15), skip='tb')
        if room:
            shell(S, X, n, w, d, h, porch, inner, wood=WOODS[look[1]][2])
            if not S.far:
                room(S, w, d, h, porch, X)
        elif not open_:
            S.block(0, -porch / 2, w + .4, d - porch, h)
        else:
            for s in (1, -1):
                e = (w / 2 + X[n // 2 + 1]) / 2
                S.block(s * e, -porch / 2, w / 2 - X[n // 2 + 1], d - porch, h)
        # 梁枋彩画：前后檐都有
        if wood is None:
            beams(S, X, f, h, 0, .62, small=False, over=.10)
            beams(S, X, d / 2, h, math.pi, .62, small=False, over=.10)
        else:
            for t in (0, math.pi):
                S.box('timber', w, .34, .2, Y(t) @ A(0, h - .34, f), t, wood, skip='')
        S.box('q-lacquer' if wood is None else 'timber', w - .2, .06, d - .1, (0, h - .1, 0), color=wood, skip='tlrkf')
        S.box('q-paint' if wood is None else 'timber', w, .28, d, (0, h, 0), color=wood, skip='tb')
        with S.at(0, h + .34, 0):
            juan(S, w, d, {'xie': 'xie', 'ying': 'ying', 'xuan': 'xuan'}[top], over, tile, color, 'ridge' if tcolor is None else 'pot', tcolor, gable='brick' if top == 'ying' else 'white' if wood is None else 'timber', gcolor=(None if top == 'ying' else 0xddd8cc) if wood is None else 0x9a6a3c)
    return base + h


def skirt(S, n, r, r2, over, h):
    """一圈腰檐（重檐的下檐）：从里头半径 r2 的墙边斜下来，檐口挑出柱子 over。r、r2 都是量到角。"""
    c, q = math.cos(math.pi / n), math.sin(math.pi / n)
    R = r + over / c
    f = lambda t: h * (t * .72 + t * t * .28)
    rows = [0, 1] if S.far else [0, .35, .7, 1]
    cols = [-1, 0, 1] if S.far else [-1, -.85, -.55, 0, .55, .85, 1]
    at = lambda s, t, y=0.: (s * (R + (r2 - R) * t) * q, f(t) + .30 * abs(s) ** 5 * (1 - t) ** 2 + y, (R + (r2 - R) * t) * c)
    p, u, lane, e, raf = Part(), Part(), Part(), Part(), Part()
    for i in range(n):
        T, g, k, m, d = Y(i * 2 * math.pi / n), Part(), Part(), Part(), Part()
        w = Part()
        for t0, t1 in zip(rows, rows[1:]):
            for a, b in zip(cols, cols[1:]):
                g.quad(at(a, t0), at(b, t0), at(b, t1), at(a, t1), [(at(s_, t)[0] / 2.4, t * (R - r2) / 2.4) for s_, t in ((a, t0), (b, t0), (b, t1), (a, t1))])
        for a, b in zip(cols, cols[1:]):
            d.quad(at(a, 0, -.14), at(b, 0, -.14), at(b, 0), at(a, 0))
            k.quad((a * r * q, .06, r * c), (b * r * q, .06, r * c), at(b, 0, -.13), at(a, 0, -.13))
        if not S.far:
            spot = lambda x, t: (x, at(min(1, abs(x) / max(.05, (R + (r2 - R) * t) * q)), t)[1], (R + (r2 - R) * t) * c)
            cone_tiles(m, w, R * q, r2 * q, spot, rows, over)
        p.add(g, T); u.add(k, T); lane.add(m, T); e.add(d, T); raf.add(w, T)
        ridge(S, 'ridge', [T @ (np.array(at(1, t)) + A(0, .05, 0)) for t in rows], .11, plug=(1, 0))
    S.put('tile', p).put('timber', u, color=GREEN).put('timber', e, color=0x3a4a40)
    if not S.far:
        S.put('tile', lane).put('timber', raf, color=0x4a6350)


def square_hall(S, w=16.4, n=5, h=4.0, look='红红锦'):
    """韶景轩：方的，四面各五间；1744 年的画上是重檐四角攒尖顶，尖上一颗宝顶。上层收进去三间。"""
    plinth(S, w + 1.8, w + 1.8, .55, wide=3.8)
    for t in (math.pi / 2, -math.pi / 2):
        with S.at(0, 0, 0, t):
            stairs(S, 0, w / 2 + .9, 3.8, .55, 1.0, n=3)
    X = bays(w, n, 1.1)
    up, h2 = 10.0, 2.5  # 上层多宽、露出多高
    with S.at(0, .55, 0):
        for q in range(4):
            with S.at(0, 0, 0, q * math.pi / 2):
                for i, x in enumerate(X[:-1]):
                    post(S, x, w / 2, h, .18)
                    S.block(x, w / 2, .4, .4, h)
                Z = bays(w - 3.0, n, 1.1)
                for i in range(n):
                    sash(S, Z[i], Z[i + 1], 0, h - .5, w / 2 - 1.5, 'door' if i == n // 2 else 'window', look)
                    S.box('timber', Z[i + 1] - Z[i], .5, .08, ((Z[i] + Z[i + 1]) / 2, h - .5, w / 2 - 1.5), color=WOODS[look[1]][2], skip='tblrk')
                    if not S.far:
                        fringe(S, (X[i] + .2, w / 2), (X[i + 1] - .2, w / 2), h - .42)
                    if i != n // 2:
                        low_rail(S, (X[i] + .2, w / 2), (X[i + 1] - .2, w / 2))
                beams(S, X, w / 2, h, 0, .62, small=False, over=.10)
                with S.at(0, h + 1.72, 0):
                    U = bays(up, 3, 1.1)
                    for i in range(3):
                        post(S, U[i], up / 2, h2 - 1.4, .15, foot=False)
                        sash(S, U[i] + (.13 if i == 0 else 0), U[i + 1] - (.13 if i == 2 else 0), 0, h2 - 1.40, up / 2 - .06, 'window', look)  # 两头让开角柱，免得和侧面的叠在一起
                    beams(S, U, up / 2, h2 - 1.4, 0, .5, small=False, over=.08)
        S.block(0, 0, w - 3, w - 3, h)
        S.box('q-lacquer', w, .06, w, (0, h - .1, 0), skip='tlrkf')
        S.box('q-paint', w, .16, w, (0, h, 0), skip='tb')
        k = math.sqrt(2)
        with S.at(0, h + .10, 0):
            skirt(S, 4, w / k, up / k - .1, 1.2, 1.78)
        S.block(0, 0, up, up, h + h2 + .3, h + 1)
        with S.at(0, h + 1.72 + h2 - 1.4 + .06, 0):
            tent(S, 4, up / k, 3.9, 1.1)
        S.pitch(0, 0, w + 2.4, w + 2.4, h - .3, h + 1.8, h, up / 2, True)


def storey(S, n, w, d, h, wall, look='红红步', up=False):
    """楼的一层：四面柱子，隔扇退进去 wall 那么深。up 是楼上：柱子从楼板里穿上来，没有石柱础。"""
    pole = pole_of(look)
    X, Z = bays(w, n, 1.1), bays(d, max(1, round(d / (w / n))), 1.)
    for xs, off, turn, m in ((X, d / 2, 0, n), (Z, w / 2, math.pi / 2, len(Z) - 1), (X, d / 2, math.pi, n), (Z, w / 2, -math.pi / 2, len(Z) - 1)):
        with S.at(0, 0, 0, turn):
            for x in xs[:-1]:
                post(S, x, off, h, .16, pole, foot=not up)
            k = 1 - 2 * wall / (xs[-1] * 2)
            for i in range(m):
                a, b = xs[i] * k, xs[i + 1] * k
                sash(S, a, b, 0, h - .45, off - wall, 'door' if i == m // 2 else 'window', look, board=up)
                S.box('timber', b - a, .45, .08, ((a + b) / 2, h - .45, off - wall), color=WOODS[look[1]][2], skip='tblrk')  # 窗顶到楼板：走马板，不留缝
                if wall and not S.far:
                    fringe(S, (xs[i] + .18, off), (xs[i + 1] - .18, off), h - .36)
            beams(S, xs, off, h, 0, .56, small=False, over=.09)
    S.block(0, 0, w - 2 * wall, d - 2 * wall, h)


def house2(S, n, w, d, h1=3.6, h2=3.0, base=.5, top='xie', look='红红步'):
    """两层的临水楼：上下都有廊子，上层一圈栏杆。"""
    plinth(S, w + 2.0, d + 2.0, base, wide=3.4)
    with S.at(0, base, 0):
        storey(S, n, w, d, h1, 1.25, look)
        with S.at(0, h1, 0):  # 楼板，外头一溜窄瓦檐
            S.box('q-lacquer', w + .5, .22, d + .5, skip='b')
            S.box('q-paint', w + .52, .20, d + .52, (0, .01, 0), skip='tb')
            for a, b in (((-w / 2, d / 2), (w / 2, d / 2)), ((w / 2, d / 2), (w / 2, -d / 2)), ((w / 2, -d / 2), (-w / 2, -d / 2)), ((-w / 2, -d / 2), (-w / 2, d / 2))):
                balcony(S, a, b, .22)
            with S.at(0, .22, 0):
                storey(S, n, w - .3, d - .3, h2, 1.1, look, up=True)
                S.block(0, 0, w + .5, d + .5, 0, -.22)
                with S.at(0, h2, 0):
                    S.box('q-lacquer', w - .4, .06, d - .4, (0, -.08, 0), skip='tlrkf')
                    S.box('q-paint', w - .3, .30, d - .3, skip='tb')
                    with S.at(0, .34, 0):
                        juan(S, w - .3, d - .3, top, h1 * .30, **({'gable': 'white', 'gcolor': 0xddd8cc} if top == 'xie' else {}))


def balcony(S, a, b, y):
    """楼上的栏杆：寻杖栏板，红漆。"""
    a, b = np.array(a, float), np.array(b, float)
    L, turn = math.dist(a, b), -math.atan2(b[1] - a[1], b[0] - a[0])
    m = (a + b) / 2
    with S.at(m[0], y, m[1], turn):
        S.box('q-lacquer', L, .07, .09, (0, .92, 0))
        S.box('timber', L, .42, .04, (0, .14, 0), color=GREEN, skip='lr')
        if S.far:
            return
        S.box('q-lacquer', L, .05, .07, (0, .60, 0), skip='lr')
        n = max(2, round(L / 1.2))
        for i in range(n + 1):
            S.box('q-lacquer', .09, 1.02, .09, (-L / 2 + L * i / n, 0, 0), skip='b')


BLUED = 0x1d2430  # 指针：烧蓝的钢


def clock_face(S, y, z, r):
    """自鸣钟的钟面，朝 +z，圆心在 (0, y, z)，半径 r。
    1744 年的画上看得清：第二层正面一块浅色方板，当中一圈深色的字，底下是红裙板。看不清的是示意：罗马数字（那时的西洋钟多用它，1809 年徐朝俊的《自鸣钟表图说》还专门教人把它换算成时辰）、分刻度、镀金边框、板角的卷草、雕花指针。
    数字、刻度、圆圈是一张贴图（门窗图集里空着的两格，见 ymy_lattice.py 的 dial），贴在平的圆面上；坐标收整会把几毫米宽的线条收没了，别再用立体的。"""
    pt = lambda a, k, dz: A(math.sin(a) * k, y + math.cos(a) * k, z + dz)
    n = 24 if S.far else 96
    def ring(part, k0, k1, z0, z1):
        for i in range(n):
            a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            if k0:
                part.quad(pt(a, k0, z0), pt(b, k0, z0), pt(b, k1, z1), pt(a, k1, z1))
            else:
                part.face([pt(a, 0, z0), pt(b, k1, z1), pt(a, k1, z1)], [(0, 0)] * 3)
        return part
    m = 24
    turn = [2 * math.pi * i / m for i in range(m)]  # 圆面本身被边框压着，24 边够了
    S.put('q-lattice', Part().face([pt(-a, r * 1.04, .05) for a in turn], [(.5 - math.sin(a) * .25 * .99, .25 + math.cos(a) * .25 * .99) for a in turn]))
    rim = ring(Part(), r, r * 1.03, .05, .10)
    if not S.far:
        ring(rim, r * 1.03, r * 1.07, .10, .125)
    ring(rim, r * (1.03 if S.far else 1.07), r * 1.12, .125, .11)
    ring(rim, r * 1.12, r * 1.17, .11, 0)
    S.put('q-gilt', rim)
    hands = Part()
    def leaf(a, dz, pts):
        """指针的一片：pts 是（离圆心多远、半宽），左右对称。"""
        side, up = A(math.cos(a), -math.sin(a), 0), A(math.sin(a), math.cos(a), 0)
        at = lambda u, v: A(0, y, z + dz) + side * u * r + up * v * r
        for (v0, w0), (v1, w1) in zip(pts, pts[1:]):
            hands.face([at(-w0, v0), at(w0, v0), at(w1, v1), at(-w1, v1)] if w1 else [at(-w0, v0), at(w0, v0), at(0, v1)], [(0, 0)] * (4 if w1 else 3))
    def loop(a, dz, v, k, w):
        """镂空的圆环，雕花指针上的卷花。"""
        c, m = pt(a, v * r, dz), 20
        for i in range(m):
            p, q = 2 * math.pi * i / m, 2 * math.pi * (i + 1) / m
            d = lambda t, h: c + A(math.sin(t), math.cos(t), 0) * h * r
            hands.quad(d(p, k - w), d(q, k - w), d(q, k), d(p, k))
    hour, minute = 2 * math.pi * (10 + 9 / 60) / 12, 2 * math.pi * 9 / 60
    if S.far:
        leaf(hour, .09, [(-.1, .03), (.58, .05), (.62, 0)]); leaf(minute, .11, [(-.14, .025), (.86, .03), (.9, 0)])
    else:
        leaf(hour, .085, [(-.10, .034), (.18, .022), (.24, .022)]); loop(hour, .085, .31, .080, .026); loop(hour, .089, .385, .045, .020)
        for t in (-1, 1):
            loop(hour + t * .30, .089, .30, .042, .018)
        leaf(hour, .085, [(.40, .016), (.45, .052), (.50, .020), (.60, 0)])
        leaf(minute, .11, [(-.16, .036), (-.10, .015), (.30, .016)]); loop(minute, .11, .355, .060, .022)
        for t in (-1, 1):
            loop(minute + t * .17, .114, .36, .034, .015)
        leaf(minute, .11, [(.41, .015), (.48, .032), (.56, .014), (.88, 0)])
    S.put('pot', hands, color=BLUED)
    S.put('q-gilt', ring(ring(Part(), 0, r * .035, .135, .135), r * .035, r * .06, .135, .085))


def corner_scroll(S, x, y, z, sx, sy, r):
    """方板一角的镀金卷草：两道卷，一片叶。sx、sy 指向板心。"""
    p = Part()
    def curl(cx, cy, k, turn, way):
        m = 13
        for i in range(m):
            t0, t1 = i / m, (i + 1) / m
            d = lambda t, w: A(x + sx * (cx + math.cos(turn + way * t * 4.6) * (k * (1 - .62 * t) + w)), y + sy * (cy + math.sin(turn + way * t * 4.6) * (k * (1 - .62 * t) + w)), z)
            q = [d(t0, -.016 * (1.2 - t0)), d(t0, .016 * (1.2 - t0)), d(t1, .016 * (1.2 - t1)), d(t1, -.016 * (1.2 - t1))]
            u, v = q[1] - q[0], q[2] - q[0]
            p.face(q if u[0] * v[1] - u[1] * v[0] > 0 else q[::-1], [(0, 0)] * 4)
    curl(.23 * r, .10 * r, .085 * r, math.pi, 1)
    curl(.10 * r, .23 * r, .085 * r, -math.pi / 2, -1)
    q = [A(x + sx * a * r, y + sy * b * r, z) for a, b in ((.03, .03), (.13, .07), (.20, .20), (.07, .13))]
    p.face(q if sx * sy > 0 else q[::-1], [(0, 0)] * 4)
    S.put('q-gilt', p)


def bell_tower(S, r=3.3):
    """慈云普护的三层楼：六角，乾隆的词里说楼里摆着报时的钟表。逐层收小（量画上的正面，三层宽约 1：0.82：0.64）、楼上窗下的红裙板、二层的浅色钟面、顶上一只鸟，都照 1744 年的画；尺寸是推测，钟面细处见 clock_face。"""
    S.fine = {'q-gilt': 500, 'pot': 500, 'q-lattice': 250}  # 细边、指针：坐标收整别收得太粗
    S.put('brick', Part().lathe([(r + 1.3, 0), (r + 1.3, .46)], 6, math.pi / 6, math.pi / 6 + 2 * math.pi), (0, 0, 0))
    S.put('lime', Part().lathe([(r + 1.36, .44), (r + 1.36, .58), (0, .58)], 6, math.pi / 6, math.pi / 6 + 2 * math.pi), color=BASE)
    S.block(0, 0, (r + 1.2) * 1.86, (r + 1.2) * 1.72, .58)
    stairs(S, 0, (r + 1.3) * math.cos(math.pi / 6), 2.2, .58, 1.2, n=4)
    y, wide = .58, (r, r * .82, r * .64)
    for k, (R, h, over) in enumerate(zip(wide, (3.7, 3.05, 2.6), (1.10, .95, 1.0))):
        half, off = R * math.sin(math.pi / 6), R * math.cos(math.pi / 6)
        with S.at(0, y, 0):
            for i in range(6):
                with S.at(0, 0, 0, i * math.pi / 3):
                    post(S, half, off, h, .16 - .015 * k, foot=k == 0)
                    if k == 1 and i == 0:
                        sill, w = .72, 2 * half - .30
                        S.box('timber', 2 * half, h - .28, .06, (0, 0, off - .09), color=0x8c2f20, skip='btk')
                        S.box('timber', w, sill - .06, .10, (0, 0, off - .02), color=0x8c2f20, skip='bk')
                        S.box('timber', w + .06, .07, .18, (0, sill - .07, off - .01), color=0x8c2f20, skip='k')
                        tall = h - .33 - sill  # 顶到梁底，不留缝
                        c = sill + tall / 2
                        S.box('tint', w, tall, .06, (0, sill, off - .03), color=0xe2d6b8, skip='k')
                        for g in (-1, 1):  # 方板四边的镀金线
                            S.box('q-gilt', .05, tall, .05, (g * (w / 2 - .025), sill, off + .01), skip='k')
                            S.box('q-gilt', w - .1, .05, .05, (0, c + g * (tall / 2 - .025) - .025, off + .01), skip='k')
                        clock_face(S, c, off, min(w, tall) / 2 / 1.17 - .07)
                        if not S.far:
                            for g in (-1, 1):
                                for e in (-1, 1):
                                    corner_scroll(S, g * (w / 2 - .07), c + e * (tall / 2 - .07), off + .03, -g, -e, .9)
                    else:
                        sash(S, -half, half, 0, h - .28, off - .02, 'door' if i == 0 and k == 0 else 'window', '红红步', board=k > 0)
                    beams(S, np.array([-half, half]), off, h, 0, .5, small=False, over=.08)
            with S.at(0, h, 0):
                if k < 2:
                    skirt(S, 6, R, wide[k + 1] - .05, over, .84)
                else:
                    tent(S, 6, R, 2.2, over)
                    for x, y0, L, z in ((0, 2.72, .42, 0), (.18, 3.00, .30, 0)):  # 画上尖顶立着一只铜鸟，看不清是什么鸟
                        S.put('tint', Part().beam((x - L, y0, z), (x + .1, y0 + .16, z), .13, .15, top=.5), color=0x9c8a5e)
                    S.put('tint', Part().quad((-.3, 2.8, 0), (.1, 2.85, 0), (-.05, 3.35, .32), (-.4, 3.22, .30)).quad((.1, 2.85, 0), (-.3, 2.8, 0), (-.4, 3.22, -.30), (-.05, 3.35, -.32)), color=0x9c8a5e)
        S.block(0, 0, R * 1.8, R * 1.7, y + h, y)
        y += h + (.74 if k < 2 else 0)


def pavilion(S, n=6, r=2.4, h=3.0, base=.5, deck=0.):
    """亭子：n 根柱子，坐凳栏杆，攒尖顶。deck 大于 0 是立在水里的：石台从水底起。"""
    turn = math.pi / n
    if deck:
        S.put('lime', Part().lathe([(r + 1.5, -1.2), (r + 1.5, deck - .14)], n, turn, turn + 2 * math.pi), color=SLATE)
        S.put('lime', Part().lathe([(r + 1.6, deck - .14), (r + 1.6, deck), (0, deck)], n, turn, turn + 2 * math.pi), color=BASE)
        S.block(0, 0, (r + 1.45) * 1.8, (r + 1.45) * 1.72, deck, -1.2)
        base = deck
    else:
        S.put('brick', Part().lathe([(r + .8, 0), (r + .8, base - .12)], n, turn, turn + 2 * math.pi))
        S.put('lime', Part().lathe([(r + .86, base - .13), (r + .86, base), (0, base)], n, turn, turn + 2 * math.pi), color=BASE)
        S.block(0, 0, (r + .8) * 1.75, (r + .8) * 1.7, base)
        stairs(S, 0, (r + .8) * math.cos(turn), 1.8, base, .34 * 3, n=3)
    half, off = r * math.sin(turn), r * math.cos(turn)
    with S.at(0, base, 0):
        for i in range(n):
            with S.at(0, 0, 0, i * 2 * turn):
                post(S, half, off, h, .13)
                S.block(half, off, .3, .3, h)
                beams(S, np.array([-half, half]), off, h, 0, .5, small=False, over=.08)
                fringe(S, (-half + .14, off), (half - .14, off), h - .30)
                if (i % 3 != 1) if deck else i:
                    low_rail(S, (-half + .14, off), (half - .14, off))
        with S.at(0, h + .02, 0):
            tent(S, n, r, 1.9 if r < 3 else 2.3)


def strip(S, a, b, off, h, turn=0., k=.42):
    """一条彩画枋，两头平齐、不出梁头：游廊一段接一段，梁头伸出去就悬空了。"""
    p, c, top = Part(), Part(), h
    for name, tall, deep in (('flat', .15 * k, .10), ('big', .46 * k, .05)):
        v0, v1 = V(name)
        p.quad((a, top - tall, off + deep), (b, top - tall, off + deep), (b, top, off + deep), (a, top, off + deep), [(0, v0), (1, v0), (1, v1), (0, v1)])
        p.quad((b, top - tall, off - .08), (a, top - tall, off - .08), (a, top, off - .08), (b, top, off - .08), [(1, v0), (0, v0), (0, v1), (1, v1)])
        c.quad((a, top - tall, off - .08), (b, top - tall, off - .08), (b, top - tall, off + deep), (a, top - tall, off + deep))
        top -= tall
    S.put('q-paint', p, turn=turn).put('q-paint', cell(c, 'teal'), turn=turn)


def corridor(S, L=4., w=2.3, h=2.75):
    """游廊一段四米，顺着 x；两边坐凳栏杆，顶上是卷棚。柱子在 -2 米和 0 米处，尽头那一对在「廊头」里。"""
    S.box('brick', L, .16, w + .5, skip='btlr')
    S.box('lime', L, .12, w + .6, (0, .16, 0), color=BASE, skip='blr')
    S.block(0, 0, L, w + .6, .28)
    with S.at(0, .28, 0):
        for s in (1, -1):
            for x in (-L / 2, ) if S.far else (-L / 2, 0):
                post(S, x, s * w / 2, h, .10)
            for a in (-L / 2, 0):
                low_rail(S, (a + .1, s * w / 2), (a + L / 2 - .1, s * w / 2))
                fringe(S, (a + .1, s * w / 2), (a + L / 2 - .1, s * w / 2), h - .24)
            strip(S, -L / 2, L / 2, w / 2, h, 0 if s > 0 else math.pi)
        with S.at(0, h + .24, 0):
            juan(S, L, w, 'xuan', .62, run=True, step=L / 12)


def corridor_end(S, w=2.3, h=2.75):
    """廊子尽头的收口，原点在最后一段的末端，朝 +x 出去：一对柱子、横梁、悬山山面、台基头和一级踏步。"""
    S.box('brick', .62, .16, w + .5, (.31, 0, 0), skip='btl')
    S.box('lime', .67, .12, w + .6, (.335, .16, 0), color=BASE, skip='bl')
    S.block(.33, 0, .67, w + .6, .28)
    S.box('lime', .34, .14, 1.7, (.84, 0, 0), color=BASE, skip='bl')
    S.block(.84, 0, .34, 1.7, .14)
    with S.at(0, .28, 0):
        for s in (1, -1):
            post(S, 0, s * w / 2, h, .10)
            S.block(0, s * w / 2, .25, .25, h)
            strip(S, 0, .30, w / 2, h, 0) if s > 0 else strip(S, -.30, 0, w / 2, h, math.pi)
            S.put('q-paint', cell(Part().box(.05, .19, .17), 'blue'), (.32, h - .26, s * w / 2))  # 檩枋的头，贴在枋子上
        strip(S, -w / 2 + .08, w / 2 - .08, .02, h, math.pi / 2)
        fringe(S, (0, w / 2 - .1), (0, -w / 2 + .1), h - .24)
        with S.at(.36, h + .24, 0):
            juan(S, .10, w, 'xuan', .62, ends=.31, sides=(1,), gable='white', gcolor=0xddd8cc)


# ---------- 村舍 ----------
def cottage(S, n=3, w=8.4, d=4.6, h=2.5, shed=False):
    """杏花春馆的矮屋，照 1744 年的画：灰瓦、黑褐柱、糊纸的木窗、板门，山墙抹灰、下脚砌砖。shed 是门前搭了凉棚的，画上四五座里有三四座。"""
    dark = 0x4f3c2f
    S.fine = {'timber': 250}  # 门环细，坐标别收得太粗
    S.box('lime', w + .8, .18, d + 1.2, color=SLATE, skip='b')
    S.block(0, 0, w + .8, d + 1.2, .18)
    S.block(0, 0, w + .4, d, h)
    with S.at(0, .18, 0):
        X = bays(w - .3, n, 1.)
        f = d / 2
        for s in (1, -1):  # 山墙
            S.box('white', .40, h, d, (s * w / 2, 0, 0), color=0xd9d3c4, skip='tb')
            S.box('brick', .48, .80, d + .04, (s * w / 2, 0, 0), color=0xb9bab4, skip='b')
        S.box('white', w - .3, h + .1, .3, (0, 0, .15 - f), color=0xd9d3c4, skip='tblrf')
        S.box('brick', w - .3, .80, .36, (0, 0, .15 - f), color=0xb9bab4, skip='blrf')
        for x in X:
            S.box('timber', .15, h, .15, (x, 0, f - .02), color=dark, skip='tb')
        S.box('timber', w, .20, .16, (0, h - .20, f), color=dark, skip='lr')
        for i in range(n):
            if i != n // 2:
                sash(S, X[i], X[i + 1], 0, h - .20, f - .06, 'window', '褐褐步', board=True)
                continue
            a, b, k = X[i] + .10, X[i + 1] - .10, 1.30  # 当中一间：两扇板门，两边窄窗
            c = (a + b) / 2
            for s, (p, q) in ((-1, (a, c - k / 2 - .06)), (1, (c + k / 2 + .06, b))):
                sash(S, p, q, 0, h - .20, f - .06, 'window', '褐褐步', board=True)
            plank_door(S, c, f - .03, k, 1.98)
            S.box('timber', k + .2, h - .2 - 2.08, .05, (c, 2.08, f - .05), color=dark, skip='kb')
        with S.at(0, h + .32, 0):
            juan(S, w, d, 'ying', .60, gable='white', gcolor=0xd9d3c4, soffit=dark)
    if shed:
        mat_shed(S, w * .78, d / 2 + .02, 2.34, 1.62)


def plank_door(S, x, z, w, h):
    """两扇板门：门框、一块块木板当中留缝、上下两道横带、一对铁门钹带门环、石门槛。"""
    frame = 0x3f2f25
    for s in (1, -1):
        S.box('timber', .10, h + .10, .14, (x + s * (w / 2 + .05), 0, z), color=frame, skip='b')
    S.box('timber', w + .2, .10, .14, (x, h, z), color=frame, skip='lr')
    S.box('lime', w + .2, .10, .26, (x, 0, z + .04), color=SLATE, skip='bk')
    S.box('timber', w, h, .03, (x, 0, z - .05), color=0x1f1712, skip='kb')  # 板缝里的黑
    if S.far:
        S.box('timber', w - .02, h - .02, .05, (x, .01, z - .02), color=0x80502e, skip='kb')
        return
    n = 8
    for i in range(n):
        t = w / n
        S.box('timber', t - (.016 if i != n // 2 - 1 else .026), h - .12, .05, (x - w / 2 + (i + .5) * t, .10, z - .02), color=(0x80502e, 0x744829, 0x8a5834, 0x7a4c2b)[i * 5 % 4], skip='kb')
    for y in (.34, 1.52):
        for s in (1, -1):
            S.box('timber', w / 2 - .07, .09, .035, (x + s * w / 4, y, z + .02), color=0x633e24, skip='k')
    for s in (1, -1):
        c = x + s * .105  # 门钹带环：和北京城里民居的门同一个样子、同一个大小（buildings_timber.py 的铺首衔环）
        S.put('timber', Part().lathe([(.075, 0), (.06, .03), (0, .05)], 12), (c, 1.12, z + .005), np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]).T, color=0x2e2b2a)
        ring = [(c + math.sin(a) * .062, 1.05 + math.cos(a) * .062) for a in np.linspace(0, 2 * math.pi, 15)]
        for p, q in zip(ring, ring[1:]):
            S.put('timber', Part().beam((*p, z + .042), (*q, z + .042), .013, .013, skip='tb', up=(0, 0, 1)), color=0x2e2b2a)


def mat_shed(S, w, z, y, out):
    """门前的席棚：竹竿搭架，铺两排苇席，边上不齐、中间塌一点。竿子立在台基外的石块上。"""
    y1, z1 = y - .22, z + out
    n = 3 if S.far else 6
    at = lambda u, t, dy=0.: (-w / 2 + w * u, y + (y1 - y) * t - .05 * math.sin(math.pi * u) * t - .025 * math.sin(u * math.pi * n) ** 2 * (0 if S.far else 1) + dy, z + out * t)
    for r, (t0, t1, lift) in enumerate(((.46, 1.06, 0), (0, .56, .03))):
        for i in range(n):
            u0, u1 = i / n - (.012 if i else .02), (i + 1) / n + .012
            m = 1 if S.far else 3
            p, e = Part(), .02 * math.sin(i * 2.7 + r * 1.9)
            for j in range(m):
                a, b = u0 + (u1 - u0) * j / m, u0 + (u1 - u0) * (j + 1) / m
                k = lift + .008 * (i % 2)
                q = [at(a, t1 + e, k), at(b, t1 + e, k), at(b, t0, k), at(a, t0, k)]
                uv = [(c[0], c[2]) for c in q]
                p.quad(*q, uv)
                p.quad(*[(c[0], c[1] - .02, c[2]) for c in (q[1], q[0], q[3], q[2])], [uv[1], uv[0], uv[3], uv[2]])
                if r == 0:
                    p.quad((q[0][0], q[0][1] - .02, q[0][2]), (q[1][0], q[1][1] - .02, q[1][2]), q[1], q[0])
            S.put('mat', p, color=(0xb9a27a, 0xa8916a, 0xc4ae86, 0x9c8762)[(i * 3 + r) % 4])
    pole = 0x7a6540
    bar = lambda a, b, r: S.put('timber', Part().beam(a, b, r, r), color=pole)
    for t in (.04, .52, .97):  # 横竿
        a, b = at(0, t), at(1, t)
        bar((a[0] - .10, a[1] - .06, a[2]), (b[0] + .10, b[1] - .06, b[2]), .055)
    for i in range(0 if S.far else 5):  # 顺坡的竿
        a, b = at((i + .02) / 4.04, 0), at((i + .02) / 4.04, 1)
        bar((a[0], a[1] - .10, a[2]), (b[0], b[1] - .10, b[2] + .08), .045)
    for u in (.02, .33, .67, .98):  # 四根柱，当中让开门口
        a = at(u, .97)
        S.put('timber', Part().beam((a[0], .06, a[2] + .03), (a[0], a[1] - .02, a[2]), .075, .075), color=pole)
        S.box('lime', .24, .10, .24, (a[0], -.02, a[2] + .03), color=SLATE, skip='b')
        S.block(a[0], a[2], .14, .14, 2.1)


def wellhouse(S):
    """井亭，照 1744 年的画放大看：四根红柱笔直立在白石台上，另有四根长长的红戗杆从柱头斜着撑到台外的地上；灰瓦歇山卷棚小顶，当中一口井，井前一条石水槽（见 trough）通到菜地。井圈上的绳子印、水桶是示意。"""
    S.fine = {'tile': 250, 'ridge': 250, 'timber': 125}
    S.box('lime', 3.5, .20, 3.0, color=BASE, skip='b')
    S.box('lime', 3.3, .02, 2.8, (0, .20, 0), color=0xb7b2a4, skip='b')
    S.block(0, 0, 3.5, 3.0, .22)
    n = 12 if S.far else 36
    with S.at(0, .22, 0):
        for a in (1, -1):
            for b in (1, -1):
                post(S, a * 1.18, b * .90, 2.42, .075)
                S.block(a * 1.18, b * .90, .2, .2, 2.4)
                foot = A(a * 2.42, -.16, b * 1.98)
                S.put('q-lacquer', Part().beam(foot, (a * 1.20, 2.20, b * .92), .10, .10))
                S.box('lime', .26, .10, .26, (foot[0], -.24, foot[2]), color=SLATE, skip='b')
                S.block(foot[0], foot[2], .2, .2, .9, -.22)
        for s in (1, -1):
            S.box('timber', 2.6, .16, .11, (0, 2.24, s * .90), color=GREEN)
            S.box('timber', .11, .16, 1.9, (s * 1.18, 2.24, 0), color=GREEN)
        with S.at(0, 2.62, 0):
            juan(Shrunk(S, .56), 2.36 / .56, 1.80 / .56, 'xie', .62 / .56, gable='white', gcolor=0xddd8cc)
        # 井圈：外棱倒圆，井口被绳子磨出几道沟
        cut = [(.4, .05), (.9, .03), (1.35, .045), (2.6, .035), (3.9, .05), (4.5, .03), (5.6, .04)]
        ring = [2 * math.pi * i / n for i in range(n)]
        wear = lambda t: 0 if S.far else sum(k * max(0, 1 - abs(math.remainder(t - c, 2 * math.pi)) / .10) for c, k in cut)
        prof = [(.68, 0, 0), (.68, .10, 0), (.63, .14, 0), (.63, .46, 0), (.61, .52, 0), (.575, .545, .15), (.49, .545, .75), (.455, .52, 1), (.44, .44, .7), (.43, -.3, 0)]
        P = lambda t, r, y, k: (math.sin(t) * (r + wear(t) * k * .55), y - wear(t) * k * .8, math.cos(t) * (r + wear(t) * k * .55))
        for color, rows in ((SLATE, prof[:3]), (0xa8a59b, prof[2:])):
            c = Part()
            for (r0, y0, k0), (r1, y1, k1) in zip(rows, rows[1:]):
                for t0, t1 in zip(ring, ring[1:] + [2 * math.pi]):
                    c.quad(P(t0, r0, y0, k0), P(t1, r0, y0, k0), P(t1, r1, y1, k1), P(t0, r1, y1, k1))
            S.put('lime', c, color=color)
        S.put('tint', Part().face([(math.sin(-t) * -.44, -.28, math.cos(t) * .44) for t in ring], [(0, 0)] * n), color=0x1b2a2a)
        S.block(0, 0, 1.3, 1.3, .55)
        if not S.far:  # 木桶
            S.put('timber', Part().lathe([(.13, 0), (.165, .28), (.145, .28), (.12, .06), (0, .06)], 12), (1.0, 0, .35), color=0x7a5a3a)
            for y in (.05, .20):
                S.put('timber', Part().lathe([(.140 + y * .125, y), (.150 + y * .125, y + .03)], 12), (1.0, 0, .35), color=0x3c332b)
            for a, b in (((-.155, .26), (-.155, .46)), ((-.155, .46), (.155, .46)), ((.155, .46), (.155, .26))):
                S.put('timber', Part().beam((1.0 + a[0], a[1], .35), (1.0 + b[0], b[1], .35), .025, .025), color=0x5a4030)


def trough(S, L=4.):
    """井水通到菜地的石水槽一段四米：两道石边夹一条浅沟。1744 年的画上是两道平行的白线，从井亭前头折着通到菜地，深浅是示意。"""
    for s in (1, -1):
        S.box('lime', L, .16, .11, (0, -.04, s * .16), color=BASE, skip='blr')
    S.box('lime', L, .05, .24, (0, -.03, 0), color=0x7d8480, skip='blrfk')
    if not S.far:  # 一米多一条，接缝处一道细槽
        for i in range(3):
            for s in (1, -1):
                S.box('lime', .012, .012, .115, (-L / 2 + L * (i + .5) / 3, .115, s * .16), color=0x5f5c55, skip='b')


def hedge_fence(S, L=4., h=1.0):
    """竹篱笆一段四米：竹桩、三道对夹的横竿，当中两层竹片斜着编。远处换成一片镂空的贴图（ymy_fence.py，编法一样）。画上杏花春馆没看见竹篱，只有乾隆的诗里写「疏篱」，样子是示意。"""
    S.block(0, 0, L, .2, h + .1)
    if S.far:
        p = Part()
        for i in range(4):
            x = -L / 2 + i
            p.quad((x, .04, 0), (x + 1, .04, 0), (x + 1, 1.04, 0), (x, 1.04, 0), [(0, 0), (1, 0), (1, 1), (0, 1)])
        S.put('q-fence', p)
    else:
        tone = (0x8e7a46, 0x9c8750, 0x7f6c3e, 0x94804c)
        for way in (1, -1):
            for i in range(-4, int(L / .25) + 1):
                x0 = -L / 2 + i * .25 + (0 if way > 0 else .125) + (0 if way > 0 else 1.)
                a, b = [x0, .04], [x0 + way, 1.04]
                lo, hi = sorted((a[0], b[0]))
                if hi <= -L / 2 or lo >= L / 2:
                    continue
                f = lambda x: a[1] + (x - a[0]) / (b[0] - a[0]) * (b[1] - a[1])
                xa, xb = max(lo, -L / 2), min(hi, L / 2)
                if xb - xa < .03:
                    continue
                u = np.array((1, way, 0)) / math.sqrt(2)
                v = np.array((-u[1], u[0], 0)) * .026
                p, q, z = A(xa, f(xa), way * .012), A(xb, f(xb), way * .012), A(0, 0, .006)
                S.put('timber', Part().quad(p - v + z, q - v + z, q + v + z, p + v + z).quad(q - v - z, p - v - z, p + v - z, q + v - z), color=tone[i % 4])
        for y in (.14, .56, .97):
            for s in (1, -1):
                S.box('timber', L, .055, .035, (0, y - .0275, s * .042), color=tone[int(y * 10) % 4], skip='lr')
    for i in range(4):
        x = -L / 2 + .5 + i
        S.put('timber', Part().lathe([(.046, 0), (.046, h + .16), (0, h + .175)], 5 if S.far else 8), (x, 0, 0), color=0x86713f)
        if not S.far:
            for y in (.30, .72):  # 竹节
                S.put('timber', Part().lathe([(.046, y - .012), (.054, y), (.046, y + .012)], 8), (x, 0, 0), color=0x6d5b32)
            for y in (.14, .56, .97):  # 绑绳
                S.box('timber', .07, .05, .135, (x, y - .025, 0), color=0x5a4a2e, skip='tb')


def plotbed(S, L=6., w=4., hue=0):
    """菜畦一块：几条垄，长着绿叶菜。"""
    S.box('timber', L, .07, w, color=0x5d4836, skip='b')
    rows = 5
    for r in range(rows):
        z = (r + .5 - rows / 2) * w / rows
        S.box('timber', L - .3, .07, .46, (0, .07, z), color=0x6a5340, skip='b', top=(1, .6))
        if S.far:
            S.box('timber', L - .5, .20, .3, (0, .13, z), color=0x55743a, skip='b', top=(1, .5))
            continue
        rng = np.random.default_rng(r + 7)
        for i in range(int(L / .42)):
            x = -L / 2 + .3 + i * .42
            for q in range(4):
                a = q * 1.57 + rng.random()
                c, s, l = math.cos(a), math.sin(a), .17 + rng.random() * .06
                p = Part().face([(x, .13, z), (x + c * l - s * .06, .25, z + s * l + c * .06), (x + c * l * 1.3, .22, z + s * l * 1.3), (x + c * l + s * .06, .25, z + s * l - c * .06)], [(0, 0)] * 4)
                p.face([p.v[k] for k in (3, 2, 1, 0)], [(0, 0)] * 4)
                S.put('timber', p, color=(0x5d8a3e, 0x6b9446, 0x4c7836)[(q + r) % 3])


# ---------- 院子、水边的小件 ----------
def wall_cap(S, L, h):
    """墙帽：三道砖檐一层层挑出来，上头是和殿顶同一套筒瓦、勾头滴水，顶上一道小脊。"""
    for y, w in ((0, .46), (.07, .58), (.14, .70)):
        S.box('brick', L, .07, w, (0, h + y, 0), color=0xb4b5af, skip='lr' if y else 'lr')
    with S.at(0, h + .34, 0):
        top = juan(S, L, .66, 'xuan', .18, run=True, step=L / 12, soffit=0x8d8e88, rafters=False)
        if S.far:
            S.box('ridge', L, .14, .13, (0, top - .03, 0), skip='blr')
        else:
            S.put('ridge', Part().sweep([(.11, top - .03), (.11, top + .02), (.065, top + .04), (.065, top + .10), (.085, top + .12), (.05, top + .17), (-.05, top + .17), (-.085, top + .12), (-.065, top + .10), (-.065, top + .04), (-.11, top + .02), (-.11, top - .03)], -L / 2, L / 2, ends=False))
        for s in (1, -1):  # 一段的两头封上，墙断在哪里都不露空
            f, x = profile(.66, .18)[0], s * (L / 2 - .004)
            line = [(.50 * k, f(.51 - .50 * abs(k)) - .035) for k in (-1, -.8, -.6, -.4, -.2, 0, .2, .4, .6, .8, 1)]  # 跟着瓦面的弧线走，免得戳出瓦面
            for (z0, y0), (z1, y1) in zip(line, line[1:]):
                q = [(x, -.16, z1), (x, -.16, z0), (x, y0, z0), (x, y1, z1)]
                S.put('brick', Part().face(q if s > 0 else q[::-1], [(0, 0)] * 4), color=0x9d9e98)


def yardwall(S, L=4., h=2.6, moon=False):
    """白粉院墙一段四米，灰砖下脚，墙帽见 wall_cap；moon 是当中开一个月亮门。"""
    t, foot = .36, .60
    S.level = 1 if moon else 2  # 一段段拼起来看不出接头
    if not moon:
        ys, xs = [foot, foot + .05, 1.1, 1.8, h - .30, h], np.linspace(-L / 2, L / 2, 2 if S.far else 3)
        p = Part()
        for s in (1, -1):
            for y0, y1 in zip(ys, ys[1:]):
                for a, b in zip(xs, xs[1:]):
                    q = [(a, y0, s * t / 2), (b, y0, s * t / 2), (b, y1, s * t / 2), (a, y1, s * t / 2)]
                    p.quad(*(q if s > 0 else [q[1], q[0], q[3], q[2]]))
        S.put('white', p, color=WALLW)
        for s in (1, -1):  # 墙断面
            q = [(s * L / 2, foot, t / 2), (s * L / 2, foot, -t / 2), (s * L / 2, h, -t / 2), (s * L / 2, h, t / 2)]
            S.put('white', Part().face(q if s > 0 else q[::-1], [(0, 0)] * 4), color=WALLW)
        S.box('brick', L, foot, t + .08, color=0xb9bab4, skip='b')
        S.block(0, 0, L, t, h + .3)
    else:
        r, cy, sill = 1.15, 1.05, .14
        end = math.pi - math.asin(math.sqrt(r * r - (cy - sill) ** 2) / r)  # 圈脚落在门槛石上
        go = np.linspace(-end, end, 15 if S.far else 49)
        R, thick = r + .14, t / 2 + .04  # 墙面、墙裙都伸进石圈底下几厘米
        side = lambda y, R=R: math.sqrt(max(0, R * R - (y - cy) ** 2))
        ways = [0, 1] if S.far else [0, .10, .32, .64, 1]
        f, low = Part(), Part()
        def strips(part, ys, z, R=R):
            """圈外的墙面：一行一行，从石圈边上铺到墙头。"""
            for s in (1, -1):
                for y0, y1 in zip(ys, ys[1:]):
                    for g in (1, -1):
                        x = lambda y, k: g * (side(y, R) + (L / 2 - side(y, R)) * k)
                        for k0, k1 in zip(ways, ways[1:]):
                            q = [(x(y0, k0), y0, s * z), (x(y0, k1), y0, s * z), (x(y1, k1), y1, s * z), (x(y1, k0), y1, s * z)]
                            q = [q[i] for i in range(4) if math.dist(q[i], q[i - 1]) > 1e-6]
                            part.face(q if s * g > 0 else q[::-1], [(0, 0)] * len(q))
        n = 5 if S.far else 16
        a0 = math.asin((foot - cy) / R)
        ys = [cy + R * math.sin(a0 + (math.pi / 2 - a0) * i / n) for i in range(n + 1)]
        ys = ys if S.far else [foot, foot + .05, *[y for y in ys if foot + .12 < y < cy + R - .012], cy + R]
        strips(f, ys, t / 2)
        for s in (1, -1):  # 圈顶以上一条
            for y0, y1 in ((cy + R, h),) if S.far else ((cy + R, cy + R + .1), (cy + R + .1, h)):
                xs = [-L / 2 + L / 2 * k for k in (ways if S.far else [0, .36, .68, .90, 1])]
                xs += [-x for x in xs[::-1][1:]]
                for x0, x1 in zip(xs, xs[1:]):
                    q = [(x0, y0, s * t / 2), (x1, y0, s * t / 2), (x1, y1, s * t / 2), (x0, y1, s * t / 2)]
                    f.face(q if s > 0 else q[::-1], [(0, 0)] * 4)
        rows = np.linspace(0, foot, 3 if S.far else 7)
        in_ = r + .11
        strips(low, rows, thick, in_)
        for g in (1, -1):
            for s in (1, -1):
                q = [(g * side(foot, in_), foot, s * thick), (g * L / 2, foot, s * thick), (g * L / 2, foot, s * t / 2), (g * side(foot, in_), foot, s * t / 2)]
                low.face(q if s * g > 0 else q[::-1], [(0, 0)] * 4)
                for y0, y1 in zip(rows, rows[1:]):  # 顺着圆弧收的边
                    q = [(g * side(y0, in_), y0, s * t / 2), (g * side(y0, in_), y0, s * thick), (g * side(y1, in_), y1, s * thick), (g * side(y1, in_), y1, s * t / 2)]
                    low.face(q if s * g > 0 else q[::-1], [(0, 0)] * 4)
            for part, y0, y1, z in ((low, 0, foot, thick), (f, foot, h, t / 2)):  # 墙断面
                q = [(g * L / 2, y0, z), (g * L / 2, y0, -z), (g * L / 2, y1, -z), (g * L / 2, y1, z)]
                part.face(q if g > 0 else q[::-1], [(0, 0)] * 4)
        S.put('white', f, color=WALLW).put('brick', low, color=0xb9bab4)
        # 青石门圈：里口一道圆棱，往外一条平面，再退一步是线脚
        prof = [(r, -t / 2 - .05), (r, t / 2 + .05)] if S.far else [(r, 0), (r, t / 2 + .045), (r + .02, t / 2 + .066), (r + .10, t / 2 + .066), (r + .115, t / 2 + .05), (r + .15, t / 2 + .05), (r + .165, t / 2)]
        rim = Part()
        for s in (1, -1):
            pp = [(r, 0), (r, t / 2 + .05), (r + .15, t / 2 + .05), (r + .15, t / 2)] if S.far else prof
            pt = lambda a, q: (math.sin(a) * q[0], cy + math.cos(a) * q[0], s * q[1])
            for a, b in zip(go, go[1:]):
                for u, v in zip(pp, pp[1:]):
                    q = [pt(a, u), pt(b, u), pt(b, v), pt(a, v)]
                    rim.quad(*(q if s > 0 else [q[1], q[0], q[3], q[2]]))
        S.put('lime', rim, color=0x9b988f)
        S.box('lime', 2.0, sill, t + .34, color=SLATE, skip='b')
        S.block(0, 0, 2.0, t + .34, sill)
        for s in (1, -1):
            S.block(s * (L / 2 + .74) / 2, 0, L / 2 - .74, t, h + .3)
    wall_cap(S, L, h)


def lotus_head(S, x, y, z):
    """望柱头：荷叶盘上两层莲瓣托一颗莲蓬（示意，画上只看得见一根根细柱子）。"""
    if S.far:
        S.put('lime', Part().lathe([(.09, 0), (.12, .10), (.07, .22), (0, .26)], 6), (x, y, z), color=BASE)
        return
    S.put('lime', Part().lathe([(.085, 0), (.085, .03), (.115, .05), (.115, .07), (.07, .085)], 12), (x, y, z), color=BASE)
    S.put('lime', Part().lathe([(.07, .08), (.095, .15), (.075, .23), (.06, .245), (0, .25)], 10), (x, y, z), color=BASE)
    p = Part()
    for row, (n, r0, r1, y0, y1, w) in enumerate(((8, .075, .125, .075, .165, .046), (8, .085, .112, .12, .235, .042))):
        for i in range(n):
            a = 2 * math.pi * (i + row * .5) / n
            q = lambda r, h, g: (math.sin(a) * r + math.cos(a) * g, h, math.cos(a) * r - math.sin(a) * g)
            m = (y0 + y1) / 2
            p.face([q(r0, y0, -w * .7), q(r0, y0, w * .7), q(r1 - .006, m, w), q(r1 + .012, m, 0), q(r1 - .006, m, -w)], [(0, 0)] * 5)
            p.face([q(r1 - .006, m, -w), q(r1 + .012, m, 0), q(r1 + .006, y1, 0)], [(0, 0)] * 3).face([q(r1 + .012, m, 0), q(r1 - .006, m, w), q(r1 + .006, y1, 0)], [(0, 0)] * 3)
    S.put('lime', p, (x, y, z), color=0xd3cebf)


def stone_rail(S, L=4.):
    """鱼池边的青石栏一段四米：地袱、两根望柱、两块栏板。栏板嵌在地袱上，两面起框；寻杖底下三个云头。画上只看得出一根根细望柱，雕饰是示意。"""
    S.box('lime', L, .22, .42, (0, -.02, 0), color=SLATE, skip='blr')
    S.box('lime', L, .04, .34, (0, .20, 0), color=SLATE, skip='blr')
    for x in (-L / 2, 0):
        c, a, b = x, x + .1, x + L / 2 - .1  # 柱子中心、栏板从哪到哪（两头再往柱子里插三厘米）
        S.box('lime', .20, .98, .20, (c, .22, 0), color=BASE, skip='b' if S.far else 'bfk')
        if not S.far:  # 方柱，前后两面凹下去一块长条，成一个浅框
            f = Part()
            out, inn = [(-.10, 0), (.10, 0), (.10, .98), (-.10, .98)], [(-.062, .16), (.062, .16), (.062, .90), (-.062, .90)]
            for s in (1, -1):
                for z0, z1, r0, r1 in ((.10, .10, out, inn), (.10, .086, inn, [(u * .88, .53 + (v - .53) * .98) for u, v in inn])):
                    for k in range(4):
                        q = [(*r0[k], z0), (*r0[(k + 1) % 4], z0), (*r1[(k + 1) % 4], z1), (*r1[k], z1)]
                        q = [(u, v, s * w) for u, v, w in q]
                        f.face(q if s > 0 else q[::-1], [(0, 0)] * 4)
                q = [(u * .88, .53 + (v - .53) * .98, s * .086) for u, v in inn]
                f.face(q if s > 0 else q[::-1], [(0, 0)] * 4)
            S.put('lime', f, (c, .22, 0), color=BASE)
        lotus_head(S, c, 1.20, 0)
        w, m = b - a + .06, (a + b) / 2
        S.box('lime', w, .46, .09, (m, .23, 0), color=0xb4b0a3, skip='blr')
        if S.far:
            S.box('lime', w, .10, .14, (m, .84, 0), color=BASE, skip='lr')
        else:
            for y in (.24, .62):  # 框
                S.box('lime', w, .065, .135, (m, y, 0), color=BASE, skip='lr')
            for e in (a + .04, b - .04, m):
                S.box('lime', .08 if e != m else .06, .33, .125, (e, .295, 0), color=BASE, skip='tb')
            S.put('lime', Part().sweep([(.045, .83), (.075, .86), (.075, .91), (.045, .945), (-.045, .945), (-.075, .91), (-.075, .86), (-.045, .83)], a - .05, b + .05, ends=False, closed=True), color=BASE)
            for k in (-1, 0, 1):  # 云头：下收腰、上托寻杖
                S.put('lime', Part().slab([(-.05, 0), (.05, 0), (.035, .04), (.06, .075), (.115, .085), (.125, .125), (.08, .155), (-.08, .155), (-.125, .125), (-.115, .085), (-.06, .075), (-.035, .04)], .085), (m + k * w * .32, .68, 0), color=BASE)
    S.block(0, 0, L, .3, 1.15)


def landing(S, w=5.):
    """临水的石阶码头：从岸上一级级下到水里，两边挡墙一块块条石砌，上头压面石。"""
    S.box('lime', w + .8, .12, 1.4, (0, .02, -.7), color=BASE, skip='b')
    S.put('lime', even_treads(Part(), w, 1.0, 2.0, 6), (0, -.86, 0), color=STEP)
    for s in (1, -1):
        x = s * (w / 2 + .2)
        if S.far:
            S.box('lime', .42, 1.0, 2.0, (x, -.86, 1.0), color=SLATE, skip='b')
            continue
        S.box('lime', .36, .9, 1.96, (x, -.86, 1.0), color=0x4c4a45, skip='b')  # 缝里的暗
        for r in range(3):
            cut = [0, .62, 1.30, 2.0] if r % 2 else [0, .95, 1.62, 2.0]
            for i, (a, b) in enumerate(zip(cut, cut[1:])):
                S.box('lime', .42, .27, b - a - .014, (x, -.86 + r * .285, (a + b) / 2), color=(0x8f8d86, 0x86847d, 0x989690)[(i + r) % 3], skip='b')
        S.box('lime', .50, .14, 2.06, (x, 0, 1.01), color=BASE, skip='')


BRIDGES = [one['line'] for one in json.loads((Path(__file__).resolve().parents[3] / 'src/lib/timeline/walk-sijing-plan.json').read_text(encoding='utf-8'))['runs'] if one['part'] == '曲桥']


def zigzag(S, k=0, w=2.2, y=.55):
    """水上的曲桥，整条一起做，原点在头一个点：石桩、木板面，两边红栏杆。转角处两边的栏杆收在同一根柱子上；靠岸那头有石墩和两级踏步，另一头接亭子。乾隆的诗说上下天光有百尺长桥，样子是示意。"""
    line = [np.array(p, float) - np.array(BRIDGES[k][0], float) for p in BRIDGES[k]]
    n = len(line)
    way = [(b - a) / np.linalg.norm(b - a) for a, b in zip(line, line[1:])]
    side = lambda u: np.array((u[1], -u[0]))  # 走的方向的左手边
    def off(i, s):
        """第 i 个点往两边让开半个桥宽；转角处取两条边的交点。"""
        if i in (0, n - 1):
            return line[i] + side(way[0 if i == 0 else -1]) * s * w / 2
        m = side(way[i - 1]) + side(way[i])
        m = m / np.linalg.norm(m)
        return line[i] + m * s * w / 2 / (m @ side(way[i]))
    edge = {s: [off(i, s) for i in range(n)] for s in (1, -1)}
    P = lambda p, h: (float(p[0]), h, float(p[1]))
    shore = 0 if k % 2 == 0 else n - 1  # 哪一头靠岸
    lerp = lambda a, b, t: a + (b - a) * t
    for i in range(n - 1):
        L = float(np.linalg.norm(line[i + 1] - line[i]))
        (a, b), (c, d) = (edge[1][i], edge[1][i + 1]), (edge[-1][i], edge[-1][i + 1])
        turn, mid = -math.atan2(way[i][1], way[i][0]), (line[i] + line[i + 1]) / 2
        m = 1 if S.far else max(6, round(L / .25))
        g = 0 if S.far else .006 / L
        for j in range(m):  # 木板：转角处自然斜过去
            t0, t1 = j / m + g, (j + 1) / m - g
            q = [lerp(a, b, t0), lerp(c, d, t0), lerp(c, d, t1), lerp(a, b, t1)]
            p = Part().quad(*[P(v, y) for v in q])
            for u, v in zip(q, q[1:] + q[:1]):
                p.quad(P(v, y), P(u, y), P(u, y - .07), P(v, y - .07))
            S.put('timber', p, color=(0x8a7354, 0x7e684b, 0x947c5c)[(j * 2 + i) % 3])
        for s in (.78, -.78):  # 顺桥的木梁
            S.put('timber', Part().beam(P(line[i] + side(way[i]) * s, y - .16), P(line[i + 1] + side(way[i]) * s, y - .16), .16, .18), color=0x6a563c)
        piers = max(1, round(L / 3.2))
        for j in range(piers + (i == n - 2)):  # 石桩两根，上头一条横石
            c0 = lerp(line[i], line[i + 1], j / piers)
            if (i == 0 and j == 0) or (i == n - 2 and j == piers):
                c0 = c0 + way[i] * (.25 if j == 0 else -.25)
            with S.at(float(c0[0]), 0, float(c0[1]), turn):
                S.box('lime', .26, .14, w - .1, (0, y - .39, 0), color=SLATE, skip='')
                for s in (.75, -.75):
                    S.box('lime', .22, 1.4, .22, (0, -1.24, s), color=SLATE, skip='tb')
        with S.at(float(mid[0]), 0, float(mid[1]), turn):
            S.block(0, 0, L + .5, w, y, y - .3)
        for s in (1, -1):
            u, v = edge[s][i], edge[s][i + 1]
            R = float(np.linalg.norm(v - u))
            m = max(1, round(R / 1.25))
            for h, r, paint, c in ((.82, .075, 'q-lacquer', None), (.55, .05, 'timber', GREEN), (.20, .05, 'timber', GREEN)):
                S.put(paint, Part().beam(P(u, y + h), P(v, y + h), r, r, skip='bf'), color=c)
            for j in range(m + (i == n - 2)):
                q = lerp(u, v, j / m)
                corner = (j == 0) or j == m
                with S.at(float(q[0]), y, float(q[1]), turn):
                    S.box('q-lacquer', .13 if corner else .10, 1.04 if corner else .92, .13 if corner else .10, (0, -.05, 0), skip='b')
                    if corner:
                        S.box('q-lacquer', .10, .10, .10, (0, .99, 0), skip='b', top=(.3, .3))
            if not S.far:  # 两道绿枋当中的短棂
                for j in range(m):
                    for f in (.25, .5, .75):
                        q = lerp(u, v, (j + f) / m)
                        S.box('timber', .04, .32, .04, (float(q[0]), y + .22, float(q[1])), turn, color=GREEN, skip='tb')
            t2, m2 = -math.atan2((v - u)[1], (v - u)[0]), (u + v) / 2
            with S.at(float(m2[0]), 0, float(m2[1]), t2):
                S.block(0, 0, R, .12, y + .9, y)
    out = -way[0] if shore == 0 else way[-1]
    e = line[shore]
    with S.at(float(e[0]), 0, float(e[1]), -math.atan2(out[1], out[0])):  # 靠岸的石墩和踏步
        S.box('lime', .50, y + .8, w + .5, (.22, -.86, 0), color=SLATE, skip='b')
        S.box('lime', .56, .10, w + .6, (.22, y - .10, 0), color=BASE, skip='b')
        S.block(.22, 0, .56, w + .5, y, -.8)
        for j, h in enumerate((.37, .19)):
            S.box('lime', .38, h + .3, w + .1, (.67 + j * .36, -.30, 0), color=BASE, skip='b')
            S.block(.67 + j * .36, 0, .38, w + .1, h, -.3)


def trellis(S, L=4.):
    """藤花架一段：木架子上爬着紫藤（乾隆的词里写慈云普护有藤花垂架）。全园是盛夏，紫藤只有叶子。"""
    for x in (-L / 2 + .1, ) if S.far else (-L / 2 + .1, 0):
        for z in (1.1, -1.1):
            post(S, x, z, 2.5, .08, GREEN)
            S.block(x, z, .2, .2, 2.5)
        S.box('timber', .10, .12, 2.9, (x, 2.5, 0), color=GREEN)
    for z in (-1.1, 0, 1.1):
        S.box('timber', L, .08, .08, (0, 2.62, z), color=GREEN, skip='lr')
    rng = np.random.default_rng(3)
    leaf = [Part(), Part()]
    for i in range(40 if S.far else 230):
        x, z = (rng.random() - .5) * L, (rng.random() - .5) * 2.9
        y, a, s = 2.62 + rng.random() * .32, rng.random() * 6.3, (.55 if S.far else .24) + rng.random() * .10
        c, d = math.cos(a) * s, math.sin(a) * s
        q = [(x - c, y, z - d), (x + d * .5, y + .06, z - c * .5), (x + c, y - .04, z + d), (x - d * .5, y + .05, z + c * .5)]
        leaf[i % 2].face(q, [(0, 0)] * 4).face(q[::-1], [(0, 0)] * 4)
    for k in (0, 1):  # 占位的叶子，等做树那一路给叶丛的做法再换
        S.put('timber', leaf[k], color=(0x557a3a, 0x466a32)[k])


def flowerbed(S, L=4.):
    """牡丹花台一段：条石砌边，两层错缝，上头压面石，里头种两排牡丹。盛夏，牡丹只有叶子；叶丛先占位。"""
    for s in (1, -1):
        if S.far:
            S.box('lime', L, .50, .22, (0, 0, s * .80), color=BASE, skip='blr')
            continue
        S.box('lime', L, .40, .16, (0, 0, s * .80), color=0x55524b, skip='blr')
        for r, cut in enumerate(([-2, -.9, .3, 1.3, 2], [-2, -1.5, -.3, .8, 2])):
            for i, (a, b) in enumerate(zip(cut, cut[1:])):
                S.box('lime', b - a - .012, .185, .22, ((a + b) / 2, r * .197, s * .80), color=(0xb9b5a8, 0xaeaa9d, 0xc2beb1)[(i + r) % 3], skip='b')
        for a, b in ((-2, -.65), (-.65, .7), (.7, 2)):
            S.box('lime', b - a - .010, .10, .30, ((a + b) / 2, .40, s * .80), color=BASE, skip='')
    for s in (1, -1):  # 每段两头半条石，两段拼起来是一道隔石，尽头也不露土
        S.box('lime', .11, .40, 1.40, (s * (L / 2 - .055), 0, 0), color=0xaeaa9d, skip='bfk')
        S.box('lime', .13, .10, 1.32, (s * (L / 2 - .065), .40, 0), color=BASE, skip='bfk')
    S.box('timber', L, .42, 1.4, color=0x5a4636, skip='bfklr')
    S.block(0, 0, L, 1.8, .5)
    for i in range(6):
        with S.at(-L / 2 + (i + .5) * L / 6, .40, .34 if i % 2 else -.32, i * 1.7):
            peony(S, 0, 0, i + 1, bloom=None)


def lotus(S, r=3.2):
    """一片荷叶，夹着几朵荷花。"""
    rng = np.random.default_rng(5)
    n = 9 if S.far else 26
    pads = [Part(), Part()]
    for i in range(n):
        a, q = i * 2.4, r * math.sqrt((i + .5) / n)
        x, z, y, s = math.cos(a) * q, math.sin(a) * q, (.05 if i % 3 else .32 + rng.random() * .3), (.62 if S.far else .36) + rng.random() * .16
        k = 6 if S.far else 10
        ring = [(x + math.cos(t) * s, y + (.07 * (1 + math.sin(t * 3 + i)) if i % 3 == 0 else 0), z + math.sin(t) * s) for t in np.linspace(.12, 2 * math.pi - .12, k)]
        for u, v in zip(ring, ring[1:]):
            pads[i % 2].face([(x, y - .03, z), v, u], [(0, 0)] * 3).face([(x, y - .035, z), u, v], [(0, 0)] * 3)
        if i % 3 == 0 and not S.far:
            S.put('timber', Part().beam((x, -.4, z), (x, y, z), .025, .025), color=0x5d7a45)
    for k in (0, 1):
        S.put('timber', pads[k], color=(0x4d7d4a, 0x3f6d42)[k])
    for i in range(3 if S.far else 7):
        a, q = i * 2.1 + .6, r * (.3 + .09 * i)
        x, z, y = math.cos(a) * q, math.sin(a) * q, .55 + .25 * rng.random()
        S.put('timber', Part().lathe([(.03, 0), (.14, .05), (.17, .14), (.10, .24)], 5 if S.far else 8, wob=lambda t, j: 1 + .14 * math.sin(t * 4)), (x, y, z), color=(0xe9a3b8, 0xf2d3da)[i % 2])
        if not S.far:
            S.put('timber', Part().beam((x, -.4, z), (x, y, z), .025, .025), color=0x5d7a45)


if __name__ == '__main__':
    M = Marks('sijing', '圆明园四十景·后湖', 'ming')
    big = lambda w, h=7: ((w * .45, h, w * 1.35), (0, h * .42, 0))
    side = lambda w, h=7: ((w * 1.55, h * .80, .4), (0, h * .46, 0))  # 正对山面，看山花封没封
    halls = {'殿七': (big(27, 8), side(27, 8), dict(n=7, w=24.6, d=10.4, h=4.3, porch=1.6, base=.75), {'殿七': '红绿步', '殿七褐': '褐褐步'}),
             '殿五': (big(20), side(20), dict(n=5, w=17.0, d=8.8, h=3.8, porch=1.5, base=.6), {'殿五': '红绿步', '殿五绿': '绿红步'}),
             '殿三': (big(14), side(16), dict(n=3, w=10.8, d=7.6, h=3.6, porch=1.4, base=.5), {'殿三': '红红步'}),
             '房五': (big(18, 6), side(16, 6), dict(n=5, w=15.4, d=6.2, h=3.2, top='ying', porch=1.1, base=.4), {'房五': '绿红锦', '房五红': '红红锦', '房五褐': '褐褐锦'}),
             '房三': (big(12, 6), side(12, 6), dict(n=3, w=9.4, d=5.6, h=3.1, top='ying', porch=1.0, base=.36), {'房三': '绿红锦', '房三红': '红红锦', '房三褐': '褐褐锦'})}
    for view, gable, size, looks in halls.values():
        for name, look in looks.items():
            M.add(name, lodge, [view, gable], look=look, **size)
    M.add('楠木殿', lodge, [big(15), side(15)], n=3, w=11.8, d=8.6, h=3.9, porch=1.5, base=.8, wood=0x8a5f36, tile='pot', color=0xb98524, tcolor=G_BLUE, look='素素步')
    M.add('门三', lodge, big(12, 6), n=3, w=9.4, d=5.0, h=3.1, top='ying', porch=.9, base=.30, open_=True, back='w', look='绿红锦')
    M.add('方轩', square_hall, big(20, 9))
    M.add('楼三', house2, big(15, 10), n=3, w=11.6, d=7.6, look='绿绿步')
    M.add('楼三红', house2, big(15, 10), n=3, w=11.6, d=7.6, look='红红步')
    M.add('方楼', house2, big(12, 10), n=3, w=8.6, d=8.6, h1=3.7, h2=3.2)
    M.add('小楼', house2, big(11, 9), n=3, w=9.0, d=5.4, h1=3.3, h2=2.8, top='ying')
    M.add('钟楼', bell_tower, [big(12, 13), ((1.2, 7.6, 7.5), (0, 6.2, 0))])
    M.add('水亭', pavilion, big(9, 5), n=6, r=2.7, deck=.55)
    M.add('六角亭', pavilion, big(8, 5), n=6, r=2.3)
    M.add('方亭', pavilion, [big(8, 5), ((1.6, 2.4, 6.2), (0, .3, 2.6))], n=4, r=2.5)
    M.add('游廊', corridor, ((3, 3.4, 7), (0, 1.8, 0)))
    M.add('廊头', corridor_end, [((4.5, 3.2, 4), (.2, 1.7, 0)), ((6, 2.4, .3), (0, 1.8, 0))])
    M.add('矮屋', cottage, big(10, 5))
    M.add('矮屋棚', cottage, [big(11, 5), side(12, 5), ((0, 2.2, 15), (0, 1.8, 0))], shed=True)
    M.add('井亭', wellhouse, [big(5, 4), ((5.6, 3.9, .8), (0, 2.9, 0))])
    M.add('竹篱', hedge_fence, ((1.4, 1.8, 4.6), (0, .5, 0)))
    M.add('菜畦', plotbed, ((3, 3.4, 5.5), (0, .1, 0)))
    M.add('院墙', yardwall, ((2, 2.6, 6), (0, 1.4, 0)))
    M.add('月门', yardwall, ((2, 2.6, 6), (0, 1.4, 0)), moon=True)
    M.add('水槽', trough, ((2, 2., 4), (0, 0, 0)))
    M.add('石栏', stone_rail, ((1.6, 1.9, 4.6), (0, .6, 0)))
    M.add('码头', landing, ((3, 3.0, 6.5), (0, 0, 0)))
    for k in range(len(BRIDGES)):
        (x0, z0), (x1, z1) = BRIDGES[k][0], BRIDGES[k][-1]
        M.add(f'曲桥{k + 1}', zigzag, (((x1 - x0) / 2 + 3, 7, (z1 - z0) / 2 + 15), ((x1 - x0) / 2, .4, (z1 - z0) / 2)), k=k)
    M.add('藤架', trellis, ((3, 3.0, 6.5), (0, 1.7, 0)))
    M.add('牡丹台', flowerbed, ((2, 2.2, 4.4), (0, .5, 0)))
    M.add('荷花', lotus, ((3, 3.2, 6.5), (0, .1, 0)))
    if 'join' in args():
        M.only = None
    M.save({})
