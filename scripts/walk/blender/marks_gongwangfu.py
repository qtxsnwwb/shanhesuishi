"""恭王府：府邸三路、后罩楼和花园。写成 public/walk/marks/gongwangfu.bin，由 src/lib/timeline/walk-gongwangfu.ts 按真实大小摆开。
查得到的：府邸和花园的占地；后罩楼东西约 156 米、两层、后墙上下各 44 个窗；一宫门三间；银安殿五间绿琉璃歇山、两边有抄手台阶，配殿五间灰瓦；
嘉乐堂五间硬山前出廊；多福轩五间、东西耳房各一间；锡晋斋七间前后廊、后出五间抱厦；安善堂五间前后抱厦；蝠厅正厅五间、前后抱厦三间；大戏楼三卷勾连搭、685 平方米。
每座房子的开间、进深、高矮没有查到实测，都是照清代官式比例定的，是示意。
不用开 Blender：python scripts/walk/blender/quick.py marks_gongwangfu"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_qing_lib import *  # noqa: E402,F401,F403
from marks_late_lib import _rope  # noqa: E402
from marks_lion import lion_clay  # noqa: E402

import overlap  # noqa: E402
_done = L.finish


def _tidy(S, name):
    """出零件以前，把同一平面上叠在一起的面裁掉（见 overlap.py），免得网页里一闪一闪。"""
    new, gone = overlap.cover({k: p for k, p in S.bag.items() if p.f})
    for key, faces in new.items():
        q = Part()
        for pts, uv in faces:
            q.face([tuple(v) for v in pts], [tuple(v) for v in uv])
        S.bag[key] = q
    if gone > .05 and not S.far:
        say(name, '裁掉重叠', round(gone, 1), '平方米')
    return _done(S, name)


L.finish = _tidy
M = Marks('gongwangfu', '恭王府', 'ming')
GREENS, GREY_, DARK = 0x2f6b4a, None, 0x4a3022
STONE = 0xcfc9ba


def ground(S, w, d, h, y=0., stair=None, back=False, wide=3.2):
    """台基：阶条石一圈，当中方砖；正中一道石阶。"""
    S.box('stone', w, h, d, (0, y, 0), skip='b')
    if not S.far:
        S.box('q-pave', w - .9, .03, d - .9, (0, y + h, 0), skip='b')
    S.block(0, 0, w, d, y + h, y)
    for f in ((1, -1) if back else (1,)):
        plain_steps(S, 0, f * d / 2, stair or wide, h, y, 0. if f > 0 else math.pi)


def plain_steps(S, x, z, wide, high, low=0., turn=0.):
    """没有栏杆的石阶，两边垂带。"""
    n = max(2, round(high / .15))
    run = n * .32
    with S.at(x, low, z, turn):
        p = Part()
        if S.far:
            p.quad((-wide / 2, 0, run), (wide / 2, 0, run), (wide / 2, high, 0), (-wide / 2, high, 0))
        for i in range(0 if S.far else n):
            h, z0, z1 = high * (n - i) / (n + 1), run * i / n, run * (i + 1) / n
            p.quad((-wide / 2, h, z1), (wide / 2, h, z1), (wide / 2, h, z0), (-wide / 2, h, z0)).quad((-wide / 2, 0, z1), (wide / 2, 0, z1), (wide / 2, h, z1), (-wide / 2, h, z1))
        for s in (1, -1):
            e = s * (wide / 2 + .17)
            p.quad((e - .17, .02, run + .1), (e + .17, .02, run + .1), (e + .17, high + .03, 0), (e - .17, high + .03, 0))
            o = s * (wide / 2 + .34)
            t = [(o, 0, run + .1), (o, 0, 0), (o, high + .03, 0)]
            p.face(t if s > 0 else t[::-1], [(0, 0)] * 3)
        S.put('stone', p)
        S.block(0, run / 2, wide + .6, run, high, 0, 0, True)
    return run


def yroof(S, w, d, h, y, z=0., over=.9, color=None, tcolor=None, roll=False, paint=None, solid=True, wall=True, horns=True):
    """硬山的两坡瓦顶：瓦垄、滴水、椽子、山墙尖、博风和脊。w 是两山外皮，d 是前后檐柱，y 是檐口。roll 是没有正脊的卷棚。"""
    tile, trim = paint or ('q-glaze' if color else 'tile'), 'q-glaze' if tcolor or color else 'ridge'
    tc = tcolor or color
    a, b = d / 2 + over, w / 2 + .05
    f0 = lambda t: h * (t * .74 + t * t * .26)
    if roll:  # 顶上磨圆
        prof = [(a * (1 - t), f0(t)) for t in ((0, .5, .86) if S.far else (0, .22, .44, .66, .84))]
        z1, y1 = prof[-1]
        prof += [] if S.far else [(z1 * .5, y1 + (h - y1) * .72)]
        prof += [(0, h * .97)]
    else:
        prof = [(a * (1 - t), f0(t)) for t in ((0, .5, 1) if S.far else (0, .25, .5, .75, 1))]
    run = [0]
    for (z0, y0), (z1, y1) in zip(prof, prof[1:]):
        run.append(run[-1] + math.hypot(z1 - z0, y1 - y0))
    T, R, G, O = Part(), Part(), Part(), Part()
    for f in (1, -1):
        X = lambda x: f * x
        for ((z0, y0), (z1, y1)), (s0, s1) in zip(zip(prof, prof[1:]), zip(run, run[1:])):
            T.quad((X(-b), y0, f * z0), (X(b), y0, f * z0), (X(b), y1, f * z1), (X(-b), y1, f * z1), [(-b / TILE, s0 / TILE), (b / TILE, s0 / TILE), (b / TILE, s1 / TILE), (-b / TILE, s1 / TILE)])
        O.quad((X(-b), -.14, f * a), (X(b), -.14, f * a), (X(b), 0, f * a), (X(-b), 0, f * a))
        O.quad((X(-b), .02, f * d / 2), (X(b), .02, f * d / 2), (X(b), -.14, f * a), (X(-b), -.14, f * a))
        if S.far:
            continue
        n = int(2 * b / .3)
        for i in range(n):
            x = (i + .5 - n / 2) * .3
            for ((z0, y0), (z1, y1)), (s0, s1) in zip(zip(prof, prof[1:]), zip(run, run[1:])):
                for (x0, u0), (x1, u1) in (((-.07, -.01), (0, .07)), ((0, .07), (.07, -.01))):
                    R.quad((X(x + x0), y0 + u0, f * z0), (X(x + x1), y0 + u1, f * z0), (X(x + x1), y1 + u1, f * z1), (X(x + x0), y1 + u0, f * z1), [((x + x0 + .15) / TILE, s0 / TILE), ((x + x1 + .15) / TILE, s0 / TILE), ((x + x1 + .15) / TILE, s1 / TILE), ((x + x0 + .15) / TILE, s1 / TILE)])
            c = [(X(x + .08 * math.sin(q)), -.02 + .08 * math.cos(q), f * (a + .04)) for q in np.linspace(0, -2 * math.pi, 6)[:-1]]
            R.face(c, [(.07, .06)] * 5).face([(X(x + .07), -.02, f * (a + .02)), (X(x + .15), -.13, f * (a + .02)), (X(x + .23), -.02, f * (a + .02))], [(.1, .02), (.12, .06), (.14, .02)])
        m = int(w / .5)
        for i in range(m):
            x = (i + .5 - m / 2) * w / m
            G.beam((x, .02, f * (d / 2 - .1)), (x, -.10, f * (a - .1)), .1, .1, skip='bf')
    with S.at(0, y, z):
        S.put(tile, T, color=color).put('q-lacquer', O, color=0x3f5a4a)
        if not S.far:
            S.put(tile, R, color=color).put('q-lacquer', G, color=0x3f6a58)
        g, e = Part(), Part()
        ring = [(z0, y0 - .06) for z0, y0 in prof if z0 < d / 2]
        cut = [(d / 2, 0), *ring, *[(-z0, y0) for z0, y0 in ring[::-1] if z0 > 1e-6], (-d / 2, 0)]
        for s in (1, -1):
            if wall:
                q = [(s * w / 2, y0, z0) for z0, y0 in cut]
                g.face(q if s < 0 else q[::-1], [(v[2] / 2.4, v[1] / 2.4) for v in (q if s < 0 else q[::-1])])
            for f in (1, -1):
                for (z0, y0), (z1, y1) in zip(prof, prof[1:]):
                    e.beam((s * b, y0 - .16, f * z0), (s * b, y1 - .16, f * z1), .1, .42, skip='')
            _rope(S, trim, [(s * (b - .28), y0 + .06, f * z0) for f in (1, -1) for z0, y0 in (prof if f > 0 else prof[::-1])], .12, tc)
        if wall:
            S.put('brick', g)
        S.put('brick', e, color=None)
        if not roll:
            k = min(1., max(.5, h / 3.4))
            S.box(trim, 2 * b, .55 * k, .26, (0, h - .1, 0), color=tc, skip='b')
            if not S.far:
                S.box(trim, 2 * b + .05, .12, .38, (0, h - .1 + .55 * k, 0), color=tc, skip='')
                if horns:
                    for s in (1, -1):
                        S.put(trim, beast(S, 'end', 120), (s * (b - .2), h - .05, 0), None, (s * k * .8, k * .8, k * .8), tc)
        if solid:
            S.pitch(0, 0, w + .1, 2 * a, -.15, h, 0, w / 2)
    return y + h



def sash(S, a, b, y, h, z, turn=0.):
    """住人的屋子：下头砖槛墙，上头支摘窗。"""
    sill = .95
    w = b - a
    S.box('brick', w, sill, .36, Y(turn) @ A((a + b) / 2, y, z - .1), turn, skip='tb')
    S.box('stone', w, .08, .44, Y(turn) @ A((a + b) / 2, y + sill, z - .1), turn, skip='')
    n = max(2, round(w / 1.5))
    S.put('q-door', Part().quad((a, y + sill + .08, z), (b, y + sill + .08, z), (b, y + h, z), (a, y + h, z), [(0, 1 - 735 / 1024), (n, 1 - 735 / 1024), (n, 1), (0, 1)]), turn=turn, color=0xb9d0bd)
    if not S.far:
        for x in [a + w * i / n for i in range(n + 1)]:
            S.box('q-lacquer', .11, h - sill, .13, Y(turn) @ A(x, y + sill, z), turn, skip='tbk')
        S.box('q-lacquer', w, .1, .13, Y(turn) @ A((a + b) / 2, y + sill + (h - sill) * .56, z), turn, skip='lrk')


def house(S, w, d, h, n, y=.6, porch=0., back='wall', color=None, tcolor=None, roll=False, rise=None, k=.72, mid=1.2, stair=3.2, gable_=True, front='sash', open_=False, horns=True, both=False, over=.95, inside=None, painted=True, foot_=.9):
    """硬山房：两山和后墙砌砖，前脸门窗，porch 是前廊多深。返回檐口高。front：sash 支摘窗，full 全是隔扇。"""
    ground(S, w + foot_ + .2, d + 2 * foot_, y, 0., stair, both)
    X = bays(w - .9, n, mid)
    pin = .15 + h * .018
    with S.at(0, y, 0):
        rows = [d / 2] + ([d / 2 - porch] if porch else []) + ([-d / 2] if back != 'wall' else [])
        for r in rows:
            for x in X:
                S.box('q-lacquer', pin * 1.7, h, pin * 1.7, (x, 0, r), skip='tb') if S.far else S.put('q-lacquer', pillar(), (x, 0, r), scale=(pin, h, pin)).put('stone', foot(), (x, 0, r), scale=(pin, 1, pin))
                if porch and r == d / 2:
                    S.block(x, r, pin * 2, pin * 2, h)
        t = beams(S, X, d / 2, h, 0, k, small=False) if painted else .5
        if back != 'wall':
            beams(S, X, d / 2, h, math.pi, k, small=False)
        for f, zz in ((0., d / 2 - porch), *(((math.pi, d / 2),) if back != 'wall' else ())):
            hh = h - t * (.3 if porch and f == 0 else 1)
            for i in range(n):
                c = abs(i - (n - 1) / 2) < .6
                if c and open_:
                    S.box('q-lacquer', X[i + 1] - X[i], .5, .12, Y(f) @ A((X[i] + X[i + 1]) / 2, hh - .5, zz), f)
                    for s in (1, -1):
                        S.put('q-door', Part().quad((0, 0, 0), (0, 0, -1.25), (0, hh - .5, -1.25), (0, hh - .5, 0), [(0, 0), (1, 0), (1, 1), (0, 1)]), Y(f) @ A((X[i] + X[i + 1]) / 2 + s * ((X[i + 1] - X[i]) / 2 - .2), 0, zz - .06), f)
                elif c or front == 'full':
                    screen(S, X[i], X[i + 1], 0, hh, zz - .03, 'door', f)
                else:
                    sash(S, X[i], X[i + 1], 0, hh, zz - .03, f)
        # 山墙、后墙：下碱石脚、上身青砖
        for s in (1, -1):
            S.box('brick', .5, h, d + .1, (s * (w / 2 - .25), 0, 0), skip='tb').box('stone', .56, .3, d + .14, (s * (w / 2 - .25), 0, 0), skip='b')
        if back == 'wall':
            S.box('brick', w, h, .5, (0, 0, -d / 2 + .2), skip='tb').box('stone', w, .3, .56, (0, 0, -d / 2 + .2), skip='b')
        if porch and not S.far:
            S.box('q-lacquer', w - .9, .06, porch, (0, h - .06, d / 2 - porch / 2), color=0x3f5a4a, skip='')
        if open_:
            for s in (1, -1):
                S.block(s * (w / 2 - .25), 0, .5, d, h)
                run = (X[(n + 1) // 2] - .15, w / 2)
                for q in ((d / 2 - porch,) + ((-d / 2,) if back != 'wall' else ())):
                    S.block(s * sum(run) / 2, q, run[1] - run[0], .4, h)
            if back == 'wall':
                S.block(0, -d / 2 + .2, w, .5, h)
            S.box('dark', w - 1, .06, d - porch - .4, (0, h + .02, -porch / 2), skip='')
            if inside:
                inside(S, w, d, h, porch)
        else:
            S.block(0, -porch / 2, w, d - porch, h + .5)
    e = y + h + .12
    yroof(S, w, d, rise or (d + 2 * over) * .33, e, 0, over, color, tcolor, roll, wall=gable_, horns=horns)
    return e


def studs(S, a, b, h, z, turn=0.):
    """一对钉门钉的红门，一扇横七竖九。"""
    for s in (1, -1):
        w = (b - a) / 2
        x = (a + b) / 2 + s * w / 2
        S.box('q-lacquer', w - .03, h, .12, Y(turn) @ A(x, 0, z), turn, skip='b')
        if not S.far:
            p = Part()
            for i in range(7):
                for j in range(9):
                    p.box(.085, .085, .06, (x - w / 2 + .16 + (w - .32) * i / 6, .35 + (h - .6) * j / 8, z + .08), None, 'k')
            S.put('q-gilt', p, turn=turn)


def gatehouse(S, w, d, h, n, y=.7, opened=1, color=GREENS, lions=False):
    """宫门：前后敞开，中柱一排装门，当中开着。"""
    X = bays(w - 1., n, 1.25)
    pin = .24
    ground(S, w + 1., d + 1.6, y, 0., X[n // 2 + 1] - X[n // 2] + (2.6 if n > 3 else 1.6), True)
    with S.at(0, y, 0):
        for r in (d / 2, 0, -d / 2):
            for x in X:
                S.box('q-lacquer', pin * 1.7, h, pin * 1.7, (x, 0, r), skip='tb') if S.far else S.put('q-lacquer', pillar(), (x, 0, r), scale=(pin, h, pin)).put('stone', foot(), (x, 0, r), scale=(pin, 1, pin))
                S.block(x, r, pin * 2, pin * 2, h)
        t = max(beams(S, X, d / 2, h, q, .85) for q in (0, math.pi))
        for i in range(n):
            a, b = X[i], X[i + 1]
            far = abs(i - (n - 1) / 2)
            if far < opened / 2:
                S.box('q-lacquer', b - a, h - 3.3, .16, ((a + b) / 2, 3.3, 0), skip='')
                for s in (1, -1):  # 门扇开着，贴着柱子
                    with S.at((a + b) / 2 + s * ((b - a) / 2 - .32), 0, -.1, s * math.pi / 2):
                        S.box('q-lacquer', 1.4, 3.25, .12, (s * .75, 0, 0), skip='b')
            else:
                S.box('q-lacquer', b - a, h - 3.3, .16, ((a + b) / 2, 3.3, 0), skip='')
                studs(S, a + .2, b - .2, 3.3, 0) if n == 3 or far < 1.5 else S.box('q-wall', b - a, h, .5, ((a + b) / 2, 0, 0), skip='tb')
                S.block((a + b) / 2, 0, b - a, .4, h)
        for s in (1, -1):
            S.box('brick', .5, h, d + .1, (s * (w / 2 - .25), 0, 0), skip='tb').box('stone', .56, .4, d + .14, (s * (w / 2 - .25), 0, 0), skip='b')
            S.block(s * (w / 2 - .25), 0, .5, d, h)
        S.box('dark', w - 1, .06, d, (0, h + .02, 0), skip='')
    yroof(S, w, d, (d + 2.2) * .34, y + h + .12, 0, 1.1, color, color)
    if lions:
        for s in (1, -1):
            seat(S, 1.3, 1.8, 1.05, at=(s * (w / 2 + 1.8), d / 2 + 3.2), color=STONE)
            S.put('q-marble', stamp(('lion-cub' if s < 0 else 'lion-ball') + ('~' if S.far else ''), lambda c=s < 0: part_of(carved(lion_clay(c), 'lion', 700 if S.far else 5600, 1, 1, 45))), (s * (w / 2 + 1.8), 1.03, d / 2 + 3.2), scale=(-s * .95, .95, .95), color=0xc9c3b3)


# ---------- 府邸 ----------
def gate1(S):
    """一宫门：三间，门外一对石狮。"""
    gatehouse(S, 12.4, 7.6, 4.5, 3, .55, 1, lions=True)


def gate2(S):
    """二宫门。间数没查到，照五间画。"""
    gatehouse(S, 18.6, 7.6, 4.7, 5, .7, 1)


def yinan(S):
    """银安殿：五间，绿琉璃瓦歇山顶，前头月台，台基东西两头有对称的抄手台阶。"""
    y = 1.35
    w, d = 22., 11.4
    S.box('stone', w + 2.6, y, d + 2.6, (0, 0, 0), skip='b').box('q-pave', w + 1.8, .03, d + 1.8, (0, y, 0), skip='b')
    S.block(0, 0, w + 2.6, d + 2.6, y)
    S.box('stone', w - 2, y - .15, 7, (0, 0, d / 2 + 4.8), skip='b').box('q-pave', w - 2.8, .03, 6.4, (0, y - .15, d / 2 + 4.8), skip='b')
    S.block(0, d / 2 + 4.8, w - 2, 7, y - .15)
    plain_steps(S, 0, d / 2 + 8.3, 4.4, y - .15)
    for s in (1, -1):
        plain_steps(S, s * (w / 2 - 1), d / 2 + 5.6, 2.4, y - .15, 0, s * math.pi / 2)
        plain_steps(S, s * (w / 2 + 1.3), 2.5, 2.2, y, 0, s * math.pi / 2)
    with S.at(0, y, 0):
        qhall(S, w, d, 5.2, 5, 3, 'xie', 1, over=1.7, front='dd', back='rd', side='r', recess=1.9, rise=5.2, dh=.6, step=.75, k=.95, skin=dict(tile='q-glaze', color=GREENS, trim='q-glaze', tcolor=GREENS), pin=.27, open_=1, inside=seat_)


def seat_(S, w, d, h, tall, recess):
    """殿里：地平台、宝座、屏风。摆设没有查到，是示意。"""
    S.box('q-pave', w - .8, .04, d - .8, (0, .01, 0), skip='b')
    S.box('q-lacquer', 5.6, .45, 3.2, (0, 0, -d / 2 + 2.6), skip='b')
    S.block(0, -d / 2 + 2.6, 5.6, 3.2, .45)
    S.box('q-lacquer', 4.2, 2.5, .16, (0, .45, -d / 2 + 1.4), skip='b').box('q-gilt', 3.8, 2.1, .04, (0, .65, -d / 2 + 1.5), skip='')
    S.box('q-lacquer', 1.7, .5, 1., (0, .45, -d / 2 + 2.4), color=0x5a2418, skip='b').box('q-lacquer', 1.7, 1., .12, (0, .95, -d / 2 + 1.96), color=0x5a2418, skip='b')
    for s in (1, -1):
        S.box('q-lacquer', .12, .45, .9, (s * .8, .95, -d / 2 + 2.4), color=0x5a2418, skip='b')


def side5(S):
    """东西配殿：五间，灰筒瓦。"""
    house(S, 18.4, 6.8, 3.9, 5, .8, 1.5, front='full', stair=3.4)


def jiale(S):
    """嘉乐堂：五间，硬山，前出廊，绿琉璃瓦。"""
    house(S, 21., 9.4, 4.7, 5, .95, 1.8, color=GREENS, front='full', open_=True, k=.85, stair=4.2, inside=parlor)


def parlor(S, w, d, h, porch):
    """堂屋：条案、方桌、两把椅子，示意。"""
    z = -d / 2 + 1.5
    S.box('timber', 3.4, .08, .5, (0, 1.05, z - .55), color=0x3a2018, skip='')
    for s in (1, -1):
        S.box('timber', .1, 1.05, .44, (s * 1.5, 0, z - .55), color=0x3a2018, skip='b')
    S.box('timber', 1.1, .07, 1.1, (0, .82, z + .35), color=0x4a281c, skip='')
    for s in (1, -1):
        for f in (.45, -.45):
            S.box('timber', .08, .82, .08, (s * .45, 0, z + .35 + f), color=0x4a281c, skip='b')
        S.box('timber', .62, .07, .56, (s * 1.15, .48, z + .3), color=0x4a281c, skip='').box('timber', .62, .66, .06, (s * 1.15, .55, z + .05), color=0x4a281c, skip='b')
        for a in (.26, -.26):
            for f in (.22, -.22):
                S.box('timber', .06, .48, .06, (s * 1.15 + a, 0, z + .3 + f), color=0x4a281c, skip='b')
    S.block(0, z, 3.4, 1.8, 1.)
    S.box('q-pave', w - .9, .04, d - porch - .3, (0, 0, -porch / 2), skip='b')


def duofu(S):
    """多福轩：五间，灰筒瓦，前出廊；东西耳房各一间。"""
    house(S, 19., 8.8, 4.2, 5, .8, 1.7, front='full', open_=True, inside=parlor)
    for s in (1, -1):
        with S.at(s * 11.9, 0, -1.1):
            house(S, 4.6, 5.8, 3.1, 1, .45, 0, stair=1.8, horns=False)


def main5(S):
    """正房五间：乐道堂、葆光室。间数以外都是示意。"""
    house(S, 19., 8.6, 4.1, 5, .7, 1.6, open_=True, inside=parlor)


def side3(S):
    """厢房三间。"""
    house(S, 11.4, 6., 3.4, 3, .45, 1.2, roll=True)


def row7(S):
    """倒座、下房七间。"""
    house(S, 24., 5.6, 3.1, 7, .3, 0, roll=True, stair=2.)


def xijin(S):
    """锡晋斋：七间，前后出廊，后头接五间歇山抱厦，整个是「凸」字形。"""
    house(S, 25., 9.6, 4.5, 7, .8, 1.7, front='full', open_=True, k=.8, inside=xianlou)
    with S.at(0, 0, -7.6):
        S.box('stone', 18., .8, 6.6, skip='b').block(0, 0, 18, 6.6, .8)
        with S.at(0, .8, 0):
            qhall(S, 17., 5.4, 4., 5, 2, 'xie', 1, over=1.1, front='r', back='w', side='w', rise=2.5, dh=.3, step=.8, k=.7, skin=dict(tile='tile', trim='ridge'), pin=.2, lite=True)


def xianlou(S, w, d, h, porch):
    """里头：当中三间敞厅，东西两边是两层的木隔断「仙楼」。"""
    S.box('q-pave', w - .9, .04, d - porch - .3, (0, 0, -porch / 2), color=0xa88f86, skip='b')
    WOOD = 0x7a5232
    for s in (1, -1):
        x = s * 5.6
        z0, z1 = -d / 2 + .5, d / 2 - porch - .4
        S.box('timber', .16, .26, z1 - z0, (x, 2.2, (z0 + z1) / 2), color=WOOD, skip='')
        for y0, y1 in ((0, 2.2), (3.1, h)):
            n = 5
            for i in range(n + 1):
                S.box('timber', .16, y1 - y0, .12, (x, y0, z0 + (z1 - z0) * i / n), color=WOOD, skip='')
            q = Part().quad((0, y0, z0), (0, y0, z1), (0, y1, z1), (0, y1, z0), [(0, .28), (n, .28), (n, 1), (0, 1)])
            q.quad((0, y0, z1), (0, y0, z0), (0, y1, z0), (0, y1, z1), [(0, .28), (n, .28), (n, 1), (0, 1)])
            S.put('q-door', q, (x, 0, 0), color=0xd9b98f)
        for z in np.arange(z0, z1, .42):
            S.box('timber', .06, .62, .06, (x - s * .02, 2.46, z), color=WOOD, skip='')
        S.box('timber', .1, .07, z1 - z0, (x - s * .02, 3.05, (z0 + z1) / 2), color=WOOD, skip='')
        S.block(x, (z0 + z1) / 2, .3, z1 - z0, h)
    parlor(S, w, d, h, porch)


# ---------- 后罩楼 ----------
WINS = ('方', '圆', '六', '八', '扇', '桃', '瓶')


def odd_window(kind):
    """后墙上的什锦窗，一间一个样子：灰砖雕的边、红窗心。"""
    a = np.linspace(0, 2 * math.pi, 25)[:-1]
    ring = {'方': [(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)], '圆': [(.56 * math.cos(t), .56 * math.sin(t)) for t in a], '六': [(.6 * math.cos(t), .6 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 7)[:-1]],
            '八': [(.58 * math.cos(t), .58 * math.sin(t)) for t in np.linspace(.3927, .3927 + 2 * math.pi, 9)[:-1]], '扇': [(.75 * math.cos(t), -.75 + 1.25 * math.sin(t)) for t in np.linspace(.75, math.pi - .75, 9)] + [(.32 * math.cos(t), -.55 + .5 * math.sin(t)) for t in np.linspace(math.pi - .75, .75, 5)],
            '桃': [(.55 * math.sin(t) * (1 - .1 * math.cos(t)), -.1 - .5 * math.cos(t) + (.22 if abs(t - math.pi) < .2 else 0)) for t in -a], '瓶': [(-.3, -.6), (.3, -.6), (.42, -.2), (.3, .15), (.16, .3), (.16, .45), (.26, .6), (-.26, .6), (-.16, .45), (-.16, .3), (-.3, .15), (-.42, -.2)]}[kind]
    rim, mid = Part(), Part()
    big = [(x * 1.26, y * 1.26) for x, y in ring]
    n = len(ring)
    for i in range(n):
        j = (i + 1) % n
        rim.quad((*big[i], .1), (*big[j], .1), (*ring[j], .1), (*ring[i], .1)).quad((*ring[i], .1), (*ring[j], .1), (*ring[j], .0), (*ring[i], .0)).quad((*big[j], .1), (*big[i], .1), (*big[i], -.05), (*big[j], -.05))
    c = (sum(x for x, _ in ring) / n, sum(y for _, y in ring) / n)
    for i in range(n):
        j = (i + 1) % n
        mid.face([(*c, .03), (*ring[i], .03), (*ring[j], .03)], [((x + .7) * .72, .5 + y * .33) for x, y in (c, ring[i], ring[j])])
    return rim, mid


def longlou(S, bays_=17, seed=0, way=False):
    """后罩楼的一段：两层，前脸带廊子和栏杆；后墙是灰砖，上下两排窗，一个一样。way 是当中一间做成过道，通到后头的花园。"""
    b = 3.06
    w, d, h1, h2, y = bays_ * b, 8.4, 3.7, 3.3, .6
    porch = 1.7
    S.box('stone', w, y, d + 1.8, (0, 0, .4), skip='b')
    S.block(0, .4, w, d + 1.8, y)
    for x in (-w / 3, 0, w / 3):
        plain_steps(S, x, d / 2 + 1.3, 2.4, y)
    if way:
        plain_steps(S, 0, -d / 2 - .5, 2.4, y, 0, math.pi)
    X = np.linspace(-w / 2, w / 2, bays_ + 1)
    with S.at(0, y, 0):
        q = b / 2 if way else 0
        for f in ((1, -1) if way else (0,)):  # 后墙：有过道的分成两半，过道上头再补一块
            wide, x = ((w / 2 - q), f * (w / 2 + q) / 2) if way else (w, 0)
            S.box('brick', wide, h1 + h2 + .5, .55, (x, 0, -d / 2 + .25), skip='tb').box('stone', wide, .4, .62, (x, 0, -d / 2 + .25), skip='b')
            S.block(x, -porch / 2, wide, d - porch, h1 + h2 + .8)
            if way:
                S.box('brick', .3, h1, d - porch, (f * (q + .15), 0, -porch / 2), skip='tb')
        if way:
            S.box('brick', 2 * q, h1 + h2 + .5 - 3., .55, (0, 3., -d / 2 + .25), skip='t').box('q-lacquer', 2 * q, .08, d - porch, (0, h1 - .1, -porch / 2), color=0x5a2c20, skip='t')
            S.block(0, -porch / 2, 2 * q, d - porch, h1 + h2 + .8, 3.)
        for r, lift in ((d / 2, 0), (d / 2, h1 + .35)):
            tall = h1 if not lift else h2
            for x in X:
                S.box('q-lacquer', .36, tall, .36, (x, lift, r), skip='tb') if S.far else S.put('q-lacquer', pillar(), (x, lift, r), scale=(.19, tall, .19))
                if not lift:
                    S.block(x, r, .4, .4, h1)
            with S.at(0, lift, 0):
                beams(S, X, d / 2, tall, 0, .62, small=False)
                for i in range(bays_):
                    if way and not lift and i == bays_ // 2:
                        S.box('q-lacquer', b, .5, .12, (0, tall - .75, d / 2 - porch), skip='')
                    elif (i + (1 if lift else 0)) % 3 == 1:
                        screen(S, X[i], X[i + 1], 0, tall - .25, d / 2 - porch, 'door')
                    else:
                        sash(S, X[i], X[i + 1], 0, tall - .25, d / 2 - porch)
        S.box('q-lacquer', w, .35, porch + .3, (0, h1, d / 2 - porch / 2 + .1), color=0x5a2c20, skip='')
        if S.far:
            S.box('q-lacquer', w, .85, .08, (0, h1 + .35, d / 2), color=0x2f6a4c, skip='b')
        else:
            rail(S, (-w / 2, d / 2), (w / 2, d / 2), h1 + .35, 'q-lacquer', 1.53, 'wood', color=0x2f6a4c, solid=False)
            for i in range(bays_):  # 后墙的窗：上下各一个，全楼上下各 44 个
                for j, up in enumerate((1.9, h1 + 2.)):
                    if (i + seed) % 52 in (0, 7, 14, 25, 32, 39, 46) or way and i == bays_ // 2 and j == 0:
                        continue
                    kind = '方' if j == 0 else WINS[(i + seed) % 7]
                    rim, mid = (stamp(f'win{q}{kind}', lambda q=q: odd_window(kind)[q]) for q in (0, 1))
                    x = (X[i] + X[i + 1]) / 2
                    S.put('stone', rim, (x, up, -d / 2 - .06), math.pi, color=0x8f8f88).put('q-door', mid, (x, up, -d / 2 - .06), math.pi)
    yroof(S, w, d, 3.3, y + h1 + h2 + .5, 0, .95, wall=True, horns=False)


# ---------- 花园 ----------
def west_gate(S):
    """西洋门：汉白玉的拱门。细部照照片里的大样子画，是示意。"""
    M_ = 0xe2ddd0
    H, W, deep = 5.6, 7.2, 1.5
    r, side = 1.35, 2.5
    P = Part()
    pts = [(r * math.cos(t), side + r * math.sin(t)) for t in np.linspace(0, math.pi, 5 if S.far else 17)]
    for f in (1, -1):
        z = f * deep / 2
        g = lambda q: q if f > 0 else q[::-1]
        for s in (1, -1):
            P.face(g([(x, y, z) for x, y in ([(r, 0), (W / 2, 0), (W / 2, H - 1.1), (r, H - 1.1)] if s > 0 else [(-W / 2, 0), (-r, 0), (-r, H - 1.1), (-W / 2, H - 1.1)])]), [(0, 0)] * 4)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            P.face(g([(x1, y1, z), (x0, y0, z), (x0, H - 1.1, z), (x1, H - 1.1, z)]), [(0, 0)] * 4)
    loop = [(r, 0), *pts, (-r, 0)]
    for (x0, y0), (x1, y1) in zip(loop, loop[1:]):
        P.quad((x0, y0, -deep / 2), (x0, y0, deep / 2), (x1, y1, deep / 2), (x1, y1, -deep / 2))
    S.put('q-marble', P, color=M_)
    for s in (1, -1):
        S.box('q-marble', .02, H - 1.1, deep, (s * W / 2, 0, 0), color=M_, skip='tb')
        for f in (1, -1):
            for x in (1.75, 3.2):  # 壁柱
                S.box('q-marble', .42, H - 1.5, .22, (s * x, .25, f * (deep / 2 + .1)), color=M_, skip='b').box('q-marble', .58, .28, .34, (s * x, 0, f * (deep / 2 + .1)), color=M_, skip='b').box('q-marble', .42, .26, .22, (s * x, H - 1.47, f * (deep / 2 + .1)), color=M_, skip='b', top=(1.43, 1.64))
        S.block(s * (r + W / 2) / 2, 0, W / 2 - r, deep + .3, H)
    if not S.far:
        for f in (1, -1):  # 券口线、字额
            q = Part()
            for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                q.beam((x0 * 1.07, y0 + (y0 - side) * .07, f * (deep / 2 + .04)), (x1 * 1.07, y1 + (y1 - side) * .07, f * (deep / 2 + .04)), .18, .14)
            S.put('q-marble', q, color=0xf0ebdf)
            S.box('q-marble', 2.3, .5, .1, (0, H - 1.62, f * (deep / 2 + .06)), color=0xbdb6a4, skip='')
    for k, (o, t) in enumerate(((.25, .22), (.45, .2), (.3, .16))):
        S.box('q-marble', W + o * 2, t, deep + o * 2, (0, H - 1.1 + sum((.22, .2, .16)[:k]), 0), color=M_, skip='')
    top = H - .52
    S.box('q-marble', W * .55, .7, deep * .8, (0, top, 0), color=M_, skip='b', top=(.7, 1)).box('q-marble', W * .28, .45, deep * .7, (0, top + .7, 0), color=M_, skip='b', top=(.4, 1))
    if not S.far:
        for s in (1, -1):
            S.put('q-marble', Part().lathe([(.2, 0), (.24, .1), (.12, .22), (.3, .5), (.26, .8), (.08, 1.0), (0, 1.15)], 10), (s * (W / 2 - .3), top, 0), color=M_)


def hua_gate(S):
    """垂花门：一间，前檐两根不落地的垂莲柱。"""
    y, w, d, h = .45, 4.2, 3.4, 3.5
    ground(S, w + 1., d + 1., y, 0., 2.4, True)
    with S.at(0, y, 0):
        for s in (1, -1):
            for z in (.2, -d / 2):
                S.box('q-lacquer', .3, h, .3, (s * w / 2, 0, z), skip='tb').block(s * w / 2, z, .34, .34, h)
            S.box('q-lacquer', .16, .28, 1.9, (s * w / 2, h - .55, 1.), color=0x2f6a4c, skip='')
            if not S.far:
                S.put('q-lacquer', Part().lathe([(0, -.42), (.10, -.36), (.19, -.2), (.17, -.02), (.11, .02), (.11, 1.)], 10), (s * w / 2, h - 1., 1.75), color=0x2f7a58)
        for z, a in ((1.75, 0), (d / 2, math.pi)):
            beams(S, np.array([-w / 2, w / 2]), z, h, a, .7, small=False)
        for s in (1, -1):
            S.box('q-lacquer', 1.25, 2.6, .1, (s * (w / 2 - .12), 0, -.45), math.pi / 2, color=0x2f6a4c, skip='b')
        S.box('q-lacquer', w, h - 2.7, .1, (0, 2.7, .2), color=0x2f6a4c, skip='')
    yroof(S, w + .9, d + .4, 1.5, y + h + .1, 0, .7, roll=True, wall=False)


def bao(S, w, d, y, h, n, rise):
    """前后出的抱厦：敞着的歇山小厅。"""
    S.box('stone', w + .8, y, d + 1., skip='b').block(0, 0, w + .8, d + 1., y)
    plain_steps(S, 0, d / 2 + .5, 3., y)
    with S.at(0, y, 0):
        qhall(S, w, d, h, n, 1, 'xie', 1, over=.92, front='o', back='o', side='o', rise=rise, dh=.22, step=.8, k=.62, skin=dict(tile='tile', trim='ridge'), pin=.165, lite=True)


def anshan(S):
    """安善堂：五间，前后带抱厦。"""
    house(S, 18., 7.6, 3.9, 5, .8, 0, back='open', roll=True, front='full', over=.9, stair=.1)
    for f in (0, math.pi):
        with S.at(0, 0, 0, f), S.at(0, 0, 5.9):
            bao(S, 10.8, 3.2, .8, 3.4, 3, 1.9)


def side3g(S):
    """明道堂、棣华轩：三间，带前廊。"""
    house(S, 11., 5.8, 3.3, 3, .45, 1.3, roll=True, front='full')


def fu_hall(S):
    """蝠厅：正厅五间，前后各出三间抱厦，两边耳房往前折，屋顶连起来像一只蝙蝠。"""
    house(S, 17.6, 7., 3.8, 5, .6, 0, back='open', roll=True, front='full', stair=.1)
    for f in (0, math.pi):
        with S.at(0, 0, 0, f), S.at(0, 0, 5.5):
            bao(S, 9.8, 2.9, .6, 3.3, 3, 1.7)
    for s in (1, -1):
        with S.at(s * 12., 0, 1.3, -s * .42):
            house(S, 7., 5., 3.1, 2, .45, 0, roll=True, front='full', stair=1.8)
        with S.at(s * 17., 0, 5., -s * .8):
            house(S, 5., 4.4, 2.8, 1, .4, 0, roll=True, front='full', stair=1.6)


def theatre(S):
    """大戏楼：三卷勾连搭，三条硬山大棚前后连着，四面封闭。南卷是后台，中卷是戏台和池座，北卷是正厅。宽 18 米、深 38 米是按 685 平方米凑的。"""
    w, y = 18., .5
    S.box('stone', w + 1.6, y, 39.4, (0, 0, 0), skip='b').block(0, 0, w + 1.6, 39.4, y)
    for f in (0, math.pi):
        plain_steps(S, 0, 19.7 * (1 if f == 0 else -1), 3., y, 0, f)
        plain_steps(S, 9.8 * (1 if f == 0 else -1), 0, 2.8, y, 0, math.pi / 2 + f)
    rolls = [(14.2, 9.4, 4.6, 3.5), (0, 18.4, 5.6, 4.7), (-14.2, 9.4, 4.6, 3.5)]  # 中心 z、进深、檐高、起坡
    for z, d, h, r in rolls:
        yroof(S, w, d - (0 if d < 12 else .4), r, y + h, z, .5 if d > 12 else .35, roll=True)
        with S.at(0, y, z):
            for s in (1, -1):
                q = 1.3
                x = s * (w / 2 - .27)
                if d < 12:
                    S.box('brick', .55, h, d, (x, 0, 0), skip='tb').box('stone', .62, .35, d, (x, 0, 0), skip='b').block(x, 0, .55, d, h)
                    continue
                for a in (1, -1):  # 东西两面正中各一道门
                    S.box('brick', .55, h, d / 2 - q, (x, 0, a * (d / 2 + q) / 2), skip='tb').box('stone', .62, .35, d / 2 - q, (x, 0, a * (d / 2 + q) / 2), skip='b').block(x, a * (d / 2 + q) / 2, .55, d / 2 - q, h)
                S.box('q-lacquer', .3, h - 2.7, 2 * q, (x, 2.7, 0), skip='')
                if not S.far:  # 门上的撒头
                    t = Part().quad((w / 2 + 1.7, 3., 2.2), (w / 2 + 1.7, 3., -2.2), (w / 2, 3.9, -2.2), (w / 2, 3.9, 2.2), [(0, 0), (1.8, 0), (1.8, .8), (0, .8)])
                    S.put('tile', t, turn=0 if s > 0 else math.pi)
                    for a in (1.9, -1.9):
                        S.box('q-lacquer', .16, 3., .16, (s * (w / 2 + 1.4), 0, a), color=0x2f6a4c, skip='tb')
    with S.at(0, y, 0):
        X = bays(w - .9, 5, 1.2)
        for f in (0, math.pi):  # 南北两面：正中开门，两边槛窗
            t = beams(S, X, 18.7, 4.6, f, .7, small=False)
            with S.at(0, 0, 0, f):
                for i in range(5):
                    if i == 2:
                        S.box('q-lacquer', X[3] - X[2], .9, .14, (0, 4.6 - t - .9, 18.6), skip='')
                        continue
                    if i in (1, 3):
                        sash(S, X[i], X[i + 1], 0, 4.6 - t, 18.6)
                    else:
                        S.box('brick', X[i + 1] - X[i], 4.6, .5, ((X[i] + X[i + 1]) / 2, 0, 18.5), skip='tb')
                    S.block((X[i] + X[i + 1]) / 2, 18.55, X[i + 1] - X[i], .5, 4.6)
        S.box('q-pave', w - 1., .04, 37, (0, 0, 0), skip='b')
        if S.far:
            return
        P = 0x3e6b4c  # 柱子、四壁、顶棚都画藤萝：绿叶紫花
        for z in (9.2, 4.6, 0, -4.6, -9.2):
            for s in (1, -1):
                S.put('q-lacquer', pillar(), (s * 6.2, 0, z), scale=(.2, 5.7, .2), color=P).block(s * 6.2, z, .42, .42, 5.7)
            S.box('q-lacquer', 12.6, .3, .26, (0, 5.4, z), color=P, skip='')
        for s in (1, -1):
            S.box('q-lacquer', .22, .28, 18.4, (s * 6.2, 5.4, 0), color=P, skip='')
        # 戏台：在中卷南头，朝北
        S.box('timber', 9.6, .8, 7.2, (0, 0, 5.4), color=0x5e3a26, skip='b').block(0, 5.4, 9.6, 7.2, .8)
        S.box('q-lacquer', 9.6, 3.4, .14, (0, .8, 8.9), color=0x7e2a1e, skip='b').block(0, 8.9, 9.6, .3, 4.4)
        for s in (1, -1):
            S.put('q-lacquer', pillar(), (s * 4.7, .8, 1.9), scale=(.17, 4.6, .17), color=P).block(s * 4.7, 1.9, .36, .36, 5.4)
            S.box('timber', 1.3, 2.3, .06, (s * 3.4, .8, 8.8), color=0xb58a3a, skip='b')
        S.box('q-lacquer', 9.7, .55, .2, (0, 5.1, 1.9), color=P, skip='')
        rng = np.random.default_rng(4)
        leaf, bloom = Part(), Part()
        for _ in range(420):  # 四壁的藤萝花叶
            s = rng.choice((1, -1))
            yy, z = rng.uniform(1.6, 5.2), rng.uniform(-9, 9)
            if abs(z) < 1.6 and yy < 3:
                continue
            (leaf if rng.random() < .6 else bloom).box(.03, .3, .2, (s * (w / 2 - .56), yy, z))
        S.put('q-lacquer', leaf, color=0x3f7a4a).put('q-lacquer', bloom, color=0x7d6aa8)
        for x in (-4, -1.4, 1.4, 4):  # 池座：方桌条凳
            for z in (-2., -5.4, -8.4):
                S.box('timber', .95, .06, .95, (x, .8, z), color=0x4a281c, skip='').box('timber', .5, .78, .5, (x, 0, z), color=0x3a2018, skip='tb')
                for s in (1, -1):
                    S.box('timber', .3, .05, 1., (x + s * .8, .46, z), color=0x4a281c, skip='').box('timber', .2, .44, .8, (x + s * .8, 0, z), color=0x3a2018, skip='tb')
                S.block(x, z, 1.9, 1., .8)
                if z > -6:
                    lantern(S, x, 4.6, z - 1.7)


def pool_hall(S):
    """湖心亭：方池正中，三间敞轩，水里立着石台。旁边的桥是后来添的，这里不画。"""
    S.box('stone', 13., 2.4, 9.4, (0, -1.6, 0), skip='b').block(0, 0, 13, 9.4, .8, -1.6)
    S.box('q-pave', 12.4, .03, 8.8, (0, .8, 0), skip='b')
    with S.at(0, .8, 0):
        qhall(S, 9.6, 5.2, 3.3, 3, 1, 'xie', 1, over=1.05, front='o', back='o', side='o', rise=2.6, dh=.24, step=.8, k=.62, skin=dict(tile='tile', trim='ridge'), pin=.17)
        for a, b in (((-6.3, 4.5), (6.3, 4.5)), ((6.3, -4.5), (-6.3, -4.5)), ((6.3, 4.5), (6.3, -4.5)), ((-6.3, -4.5), (-6.3, 4.5))):
            rail(S, a, b, 0, 'stone', 1.6, 'stone')


def chenghuai(S):
    """澄怀撷秀：五间正房，两边耳房。"""
    house(S, 17., 7., 3.7, 5, .6, 1.5, roll=True, front='full')
    for s in (1, -1):
        with S.at(s * 11.2, 0, -.7):
            house(S, 5., 5.2, 3., 1, .4, 0, roll=True, stair=1.8, front='full')


def octagon(S):
    """沁秋亭：八角亭，亭里地上刻着弯弯曲曲的水槽，流杯用。"""
    n, r, y, h = 8, 2.9, .5, 3.2
    turn = lambda i, q: (q * math.sin(math.pi / 8 + i * math.pi / 4), q * math.cos(math.pi / 8 + i * math.pi / 4))
    ring = [turn(i, r + .8) for i in range(n)]
    p = Part().face([(x, y, z) for x, z in ring], [(x / 3, z / 3) for x, z in ring])
    for (x0, z0), (x1, z1) in zip(ring, ring[1:] + ring[:1]):
        p.quad((x0, 0, z0), (x1, 0, z1), (x1, y, z1), (x0, y, z0))
    S.put('stone', p).block(0, 0, 2 * r, 2 * r, y)
    plain_steps(S, 0, r + .4, 1.8, y)
    with S.at(0, y, 0):
        for i in range(n):
            x, z = turn(i, r)
            S.box('q-lacquer', .3, h, .3, (x, 0, z), skip='tb') if S.far else S.put('q-lacquer', pillar(), (x, 0, z), scale=(.15, h, .15), color=0x2f6a4c)
            S.block(x, z, .32, .32, h)
        if not S.far:
            e, m = r * math.cos(math.pi / 8), r * math.sin(math.pi / 8)
            for i in range(n):
                with S.at(0, 0, 0, i * math.pi / 4):
                    beams(S, np.array([-m, m]), e, h, 0, .55, small=False)
                    if i:
                        S.box('q-lacquer', 2.1, .08, .36, (0, .45, e), color=0x2f6a4c, skip='').block(0, e, 2.1, .36, .5)
            q = Part()  # 流杯渠
            pts = [(1.7 * math.cos(t) * (1 + .28 * math.sin(3 * t)), 1.5 * math.sin(t) * (1 + .22 * math.cos(4 * t))) for t in np.linspace(0, 2 * math.pi, 33)]
            for a, b in zip(pts, pts[1:]):
                q.beam((a[0], .012, a[1]), (b[0], .012, b[1]), .16, .02)
            S.put('dark', q)
        rr = r + .95
        T = Part()
        lev = [(rr, h + .1), (rr * .66, h + .85), (rr * .33, h + 1.75), (.06, h + 2.9)]
        for i in range(n):
            for (r0, y0), (r1, y1) in zip(lev, lev[1:]):
                a, b, c, e = turn(i, r0), turn(i + 1, r0), turn(i + 1, r1), turn(i, r1)
                T.quad((a[0], y0, a[1]), (b[0], y0, b[1]), (c[0], y1, c[1]), (e[0], y1, e[1]), [(0, y0 / 2.4), (r0 * .76 / 2.4, y0 / 2.4), (r1 * .76 / 2.4, y1 / 2.4), (0, y1 / 2.4)])
            _rope(S, 'ridge', [(turn(i, q)[0], v + .06, turn(i, q)[1]) for q, v in lev], .1)
        S.put('tile', T)
        S.put('ridge', Part().lathe([(.3, 0), (.34, .1), (.16, .25), (.3, .5), (.2, .8), (0, 1.05)], 8), (0, h + 2.7, 0))
        S.pitch(0, 0, 2 * rr, 2 * rr, h, h + 2.9, h, 0, True)


def miaoxiang(S):
    """妙香亭：上下两层的木亭，平顶。"""
    w, y, h = 5.2, .4, 3.
    ground(S, w + 1.4, w + 1.4, y, 0., 2.)
    for lift, k in ((y, 1.), (y + h + .4, .82)):
        a = w * k / 2
        with S.at(0, lift, 0):
            for x in (-a, -a / 3, a / 3, a):
                for z in (-a, a):
                    S.box('q-lacquer', .22, h, .22, (x, 0, z), color=0x2f6a4c, skip='tb').box('q-lacquer', .22, h, .22, (z, 0, x), color=0x2f6a4c, skip='tb')
                    if lift < 1:
                        S.block(x, z, .3, .3, h), S.block(z, x, .3, .3, h)
            for q in range(4):
                beams(S, np.linspace(-a, a, 4), a, h, q * math.pi / 2, .55, small=False)
            S.box('q-lacquer', 2 * a + 1.5, .22, 2 * a + 1.5, (0, h, 0), color=0x4a6a55, skip='').box('stone', 2 * a + 1.3, .05, 2 * a + 1.3, (0, h + .22, 0), skip='b')
            e = a + .55
            for p, q in (((-e, e), (e, e)), ((e, -e), (-e, -e)), ((e, e), (e, -e)), ((-e, -e), (-e, e))):
                rail(S, p, q, h + .25, 'q-lacquer', 1.4, 'wood', color=0x7e2a1e, solid=False)


def yuguan(S):
    """榆关：园子西南的一小段城墙，带垛口，当中一个门洞，学山海关的样子。"""
    L_, H, T_ = 46., 3.6, 1.6
    for s in (1, -1):
        a = 1.5
        S.box('brick', L_ / 2 - a, H, T_, (s * (L_ / 2 + a) / 2, 0, 0), skip='b').block(s * (L_ / 2 + a) / 2, 0, L_ / 2 - a, T_, H)
    pts = [(1.5 * math.cos(t), 1.5 + .95 * math.sin(t)) for t in np.linspace(0, math.pi, 4 if S.far else 11)]
    p = Part()
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        p.quad((x1, y1, T_ / 2), (x0, y0, T_ / 2), (x0, H, T_ / 2), (x1, H, T_ / 2)).quad((x0, y0, -T_ / 2), (x1, y1, -T_ / 2), (x1, H, -T_ / 2), (x0, H, -T_ / 2)).quad((x0, y0, -T_ / 2), (x0, y0, T_ / 2), (x1, y1, T_ / 2), (x1, y1, -T_ / 2))
    S.put('brick', p).box('brick', 3, .02, T_, (0, H - .01, 0), skip='b')
    S.box('stone', 1.9, .5, .08, (0, H - .78, T_ / 2 + .05), skip='')
    for f, h in ((1, .95), (-1, .5)):
        n = int(L_ / 1.5) if h > .6 else 1
        for i in range(n):
            S.box('brick', L_ / n * (.62 if n > 1 else 1), h, .3, (-L_ / 2 + (i + .5) * L_ / n, H, f * (T_ / 2 - .15)), skip='b')


def shrine(S):
    """龙王庙：山脚下一间小庙。"""
    house(S, 3.2, 2.6, 2.3, 1, .3, 0, stair=1.4, horns=False, front='full', painted=False, foot_=.4, over=.5)


def arbor(S):
    """多福轩院里的藤萝架。"""
    for x in np.linspace(-6, 6, 5):
        for z in (-1.7, 1.7):
            S.box('timber', .18, 2.8, .18, (x, 0, z), color=0x6a4a34, skip='b').block(x, z, .24, .24, 2.8)
    for z in (-1.7, 1.7):
        S.box('timber', 13., .16, .14, (0, 2.8, z), color=0x6a4a34, skip='')
    for x in np.linspace(-6.4, 6.4, 5 if S.far else 17):
        S.box('timber', .09, .12, 4.4, (x, 2.96, 0), color=0x6a4a34, skip='')
    for x, f in ((-4.4, 1), (2.6, -1)):  # 两根盘上去的老藤，叶子在网页里长（walk-gongwangfu.ts）
        n = 5 if S.far else 16
        at = [(x + .26 * math.cos(q * 5.2), 2.95 * q, f * (1.35 + .26 * math.sin(q * 5.2))) for q in np.linspace(0, 1, n + 1)]
        p = Part()
        for a, b, q in zip(at, at[1:], np.linspace(0, 1, n)):
            p.beam(a, b, .2 - .09 * q, .17 - .08 * q)
        S.put('timber', p, color=0x5b4c3e).block(x, f * 1.35, .5, .5, 2.4)


# ---------- 山石 ----------
def boulder(i):
    """一块太湖石：揉皱、掏窝的石头，约一米大。"""
    rng = np.random.default_rng(40 + i)
    n, m = 9, 6
    wave = [(rng.normal(size=3) * rng.uniform(1.5, 5), rng.uniform(0, 6)) for _ in range(9)]
    grid = []
    for b in range(m + 1):
        t = math.pi * b / m
        row = []
        for a in range(n):
            u = 2 * math.pi * a / n + (b % 2) * math.pi / n
            v = A(math.sin(t) * math.cos(u), math.cos(t), math.sin(t) * math.sin(u))
            k = 1 + .07 * sum(math.sin(v @ q + c) for q, c in wave)
            k *= .74 if (a * 3 + b * 5 + i) % 7 == 0 and 0 < b < m else 1
            row.append(v * k * A(.5, .62, .46))
        grid.append(row)
    p = Part()
    for b in range(m):
        for a in range(n):
            q = [grid[b + 1][a], grid[b][a], grid[b][(a + 1) % n], grid[b + 1][(a + 1) % n]]
            q = [q[0], q[1], q[3]] if b == 0 else [q[0], q[1], q[2]] if b == m - 1 else q
            p.face([tuple(v) for v in q], [(v[0] + v[2], v[1]) for v in q])
    return p


TONES = (0x8d8b82, 0x7c7b74, 0x9b978b, 0x86857f)


def pile(S, spots, seed=1):
    """堆石头：spots 是 (x, y, z, 大小, 高矮)。"""
    rng = np.random.default_rng(seed)
    for x, y, z, k, tall in spots:
        i = int(rng.integers(6))
        S.put('stone', stamp(f'rock{i}', lambda: boulder(i)), (x, y, z), rng.uniform(0, 6.28), (k * rng.uniform(.85, 1.2), k * tall, k * rng.uniform(.85, 1.2)), color=TONES[rng.integers(4)])


def dule(S):
    """独乐峰：园门里迎面一块太湖石，高约五米。"""
    rng = np.random.default_rng(9)
    pile(S, [(0, 1.5, 0, 2.6, 1.5), (.35, 2.9, .1, 2., 1.5), (-.3, 4., -.05, 1.5, 1.35), (.1, 4.75, 0, .95, 1.2), (-.7, 1., .3, 1.6, 1.2), (.8, 1., -.2, 1.6, 1.1)] + [(1.7 * math.cos(t), .25, 1.4 * math.sin(t), rng.uniform(.7, 1.2), .8) for t in np.linspace(0, 6.28, 11)[:-1]], 9)
    S.block(0, 0, 2.4, 2., 5.2)


def ridge_hill(S, L_=30., high=3.2, seed=3):
    """园门两边的青石假山：一溜土坡，外头叠石。"""
    rng = np.random.default_rng(seed)
    n = 8 if S.far else 22
    p = Part()
    top = [high * (.62 + .38 * math.sin(i * 1.7 + seed) * math.cos(i * .6)) * min(1, 3.2 * min(i, n - i) / n + .12) for i in range(n + 1)]
    for i in range(n):
        x0, x1 = -L_ / 2 + L_ * i / n, -L_ / 2 + L_ * (i + 1) / n
        for f in (1, -1):
            for (a, b), (c, e) in (((2.9, 0), (1.6, .62)), ((1.6, .62), (0, 1))):
                q = [(x0, top[i] * b, f * a), (x1, top[i + 1] * b, f * a), (x1, top[i + 1] * e, f * c), (x0, top[i] * e, f * c)]
                q = q if f > 0 else q[::-1]
                p.face(q, [(v[0] / 3, v[2] / 3) for v in q])
        S.block((x0 + x1) / 2, 0, x1 - x0, 4.4, max(top[i], top[i + 1]) * .9)
    S.put('hill', p)
    spots = []
    for i in range(24 if S.far else 150):
        x, f, t = rng.uniform(-L_ / 2, L_ / 2), rng.choice((1, -1)), rng.random()
        h = np.interp(x, np.linspace(-L_ / 2, L_ / 2, n + 1), top)
        spots.append((x, h * t * .95 + .1, f * (2.75 * (1 - t) + .15), rng.uniform(.7, 1.5) * (1.5 if S.far else 1), rng.uniform(.7, 1.3)))
    pile(S, spots, seed)


def dicui(S):
    """滴翠岩：太湖石大假山，肚子里是秘云洞，山前一汪小水。山上三间敞厅叫绿天小隐，厅前平台叫邀月台。两边斜廊上去。"""
    W, D, H = 24., 13., 4.6
    c = 1.15  # 洞的半宽
    for s in (1, -1):
        S.box('stone', W / 2 - c, H, D - 1.4, (s * (W / 2 + c) / 2, 0, 0), color=0x7a786f, skip='b').block(s * (W / 2 + c) / 2, 0, W / 2 - c, D - 1.4, H)
    S.box('stone', 2 * c + .1, H - 2.5, D - 1.4, (0, 2.5, 0), color=0x7a786f, skip='').block(0, 0, 2 * c, D - 1.4, H, 2.5)
    S.box('q-pave', W - 2.4, .04, D - 2.4, (0, H, 0), skip='b')
    rng = np.random.default_rng(12)
    spots = []
    for i in range(40 if S.far else 230):
        side_, up = rng.random(), rng.uniform(0, H + .25)
        if side_ < .74:
            x, z = rng.uniform(-W / 2, W / 2), (1 if side_ < .5 else -1) * (D / 2 - .75 + rng.uniform(-.1, .55) * (1.4 - up / H))
            if abs(x) < c + .85 and up < 3.1:
                continue
        else:
            x, z = rng.choice((1, -1)) * (W / 2 + rng.uniform(-.2, .5)), rng.uniform(-D / 2, D / 2)
            if abs(z - 1.) < 2.2:
                continue
        spots.append((x, up, z, rng.uniform(1.1, 2.1), rng.uniform(.8, 1.35)))
    for s in (1, -1):  # 洞口两边、洞顶
        spots += [(s * (c + .75), .8, D / 2 - .5, 1.6, 1.3), (s * (c + .7), 2.1, D / 2 - .5, 1.4, 1.1)]
    spots += [(0, 3.25, D / 2 - .5, 2.2, .8)]
    if not S.far:  # 台边矮石当栏杆
        spots += [(x, H + .3, D / 2 - .9, .9, .8) for x in np.arange(-W / 2 + .8, W / 2, .9)]
    if S.far:  # 远处只留分得最开的十七块，放大些补上空当
        keep = [max(range(len(spots)), key=lambda i: spots[i][1])]
        while len(keep) < 17:
            keep.append(max((i for i in range(len(spots)) if i not in keep), key=lambda i: min(math.dist(spots[i][:3], spots[j][:3]) for j in keep)))
        spots = [(*spots[i][:3], spots[i][3] * 1.35, spots[i][4]) for i in sorted(keep)]
    pile(S, spots, 12)
    S.block(0, D / 2 - .8, W, .5, H + .8, H)
    with S.at(0, H, -2.6):
        S.box('stone', 11.6, .3, 5.8, (0, 0, 0), skip='b').block(0, 0, 11.6, 5.8, .3)
        with S.at(0, .3, 0):
            qhall(S, 10.2, 4.4, 3.1, 3, 1, 'xie', 1, over=.95, front='o', back='w', side='w', rise=2.2, dh=.22, step=.8, k=.6, skin=dict(tile='tile', trim='ridge'), pin=.16, lite=True)
    for s in (1, -1):  # 两边的斜廊：从平地走上台
        run, n = 13., 30
        with S.at(s * (W / 2 + run / 2), 0, 1., 0 if s > 0 else math.pi):
            if S.far:
                S.put('stone', Part().quad((-run / 2, H, 1.2), (run / 2, 0, 1.2), (run / 2, 0, -1.2), (-run / 2, H, -1.2)))
            else:
                for i in range(n):
                    S.box('stone', run / n + .01, H * (n - i) / (n + 1), 2.4, (-run / 2 + run * (i + .5) / n, 0, 0), skip='b')
            S.block(0, 0, 2.4, run, H, 0, math.pi / 2, True)
            gallery(S, (-run / 2, 0), (run / 2, 0), H, 2.2, 2.5, 0., bay=2.6)
            dress(S, run, 2.2, H, 0., 2.5, 5)


def earth(S):
    """东、西、南三面的土山，加中路后头一道：位置见 walk-gongwangfu-stones.ts 的 EARTH，两边的数要一样。"""
    for x0, z0, x1, z1, w, h in EARTH:
        long, n = math.hypot(x1 - x0, z1 - z0), 4 if S.far else 14
        with S.at((x0 + x1) / 2, 0, (z0 + z1) / 2, -math.atan2(z1 - z0, x1 - x0)):
            m = 3 if S.far else 8
            up = lambda i, k: (0 if i in (0, n) or k in (0, m) else h * math.sin(math.pi * k / m) ** .8 * min(1, 2.6 * min(i, n - i) / n + .15) * (.86 + .14 * math.sin(i * 1.9 + k + x0)))
            at = lambda i, k: (-long / 2 + long * i / n, up(i, k), w / 2 - w * k / m + .3 * math.sin(i * 1.3 + z0) * (0 < k < m))
            p = Part()
            for i in range(n):
                for k in range(m):
                    q = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)]
                    p.face(q, [(v[0] / 3, v[2] / 3) for v in q])
            S.put('grass', p)
            for i in range(6):
                S.block(-long / 2 + long * (i + .5) / 6, 0, long / 6, w * .8, h * (.55 if i in (0, 5) else .95))


EARTH = [(35.5, -14.5, 49, -14.5, 5.4, 2.4), (57, -14.5, 76, -14.5, 5.4, 2.6), (-75, -14.8, -62, -14.8, 5.4, 2.6), (-49, -14.8, -40, -14.8, 5, 2.2),
         (74.6, -64, 74.6, -150, 5.4, 2.8), (-74.7, -36, -74.7, -150, 5.2, 2.6), (-24, -150, 24, -150, 7, 3)]


# ---------- 墙、地面 ----------
def wall(S, a, b, h=3.2, thick=.5):
    """青砖墙，上头瓦顶。"""
    (x0, z0), (x1, z1) = a, b
    long = math.hypot(x1 - x0, z1 - z0)
    if long < .1:
        return
    with S.at((x0 + x1) / 2, 0, (z0 + z1) / 2, -math.atan2(z1 - z0, x1 - x0)):
        S.box('brick', long + thick, h, thick, skip='tb').block(0, 0, long + thick, thick, h + .5)
        if S.far:
            S.box('tile', long + thick, .4, thick + .3, (0, h, 0), skip='b')
            return
        S.box('stone', long + thick, .35, thick + .08, skip='b')
        t, m = Part(), (long + thick) / 2
        for f in (1, -1):
            t.quad((-f * m, h, f * (thick / 2 + .24)), (f * m, h, f * (thick / 2 + .24)), (f * m, h + .42, 0), (-f * m, h + .42, 0), [(0, 0), (long / TILE, 0), (long / TILE, .22), (0, .22)])
        S.put('tile', t).box('dark', long + thick, .05, thick + .4, (0, h - .05, 0), skip='').box('ridge', long + thick, .14, .16, (0, h + .4, 0), skip='b')


def gap_wall(S, a, b, holes, h=3.2):
    """一道直墙，holes 是 (离起点多远, 口子多宽)：宽 1.6 到 3 的口子做成月洞门，别的留空给门楼。"""
    a, b = np.array(a, float), np.array(b, float)
    long = np.linalg.norm(b - a)
    way = (b - a) / long
    at = 0.
    for m, wide in sorted(holes):
        wall(S, a + way * at, a + way * (m - wide / 2), h)
        at = m + wide / 2
        if not 1.6 <= wide <= 3:
            continue
        c, r = a + way * m, wide / 2
        with S.at(c[0], 0, c[1], -math.atan2(way[1], way[0])):
            S.box('tile', wide + .1, .4, .8, (0, h, 0), skip='b').block(0, 0, wide, .5, h + .5, 2 * r * .88)
            if S.far:
                S.box('brick', wide, h - 2.1, .5, (0, 2.1, 0), skip='t')
                continue
            p, y0 = Part(), r * .8
            ring = [(r * math.cos(t), y0 + r * math.sin(t)) for t in np.linspace(-.93, math.pi + .93, 25)]
            for f in (1, -1):
                for (xa, ya), (xb, yb) in zip(ring, ring[1:]):
                    e = math.copysign(r, xa)
                    q = [(xa, ya), (xa, h), (xb, h), (xb, yb)] if min(ya, yb) >= y0 - 1e-6 else [(xa, ya), (e, ya), (e, yb), (xb, yb)]
                    q = [(x, y, f * .25) for x, y in q]
                    if np.cross(np.array(q[1]) - q[0], np.array(q[2]) - q[0])[2] * f < 0:
                        q = q[::-1]
                    p.face(q, [(v[0] / 2.4, v[1] / 2.4) for v in q])
            for (xa, ya), (xb, yb) in zip(ring, ring[1:]):
                p.quad((xa, ya, -.25), (xa, ya, .25), (xb, yb, .25), (xb, yb, -.25))
            S.put('brick', p)
    wall(S, a + way * at, b, h)


def screen_wall(S):
    """影壁：青砖，当中一块砖雕。"""
    S.box('stone', 13., .7, 1.3, skip='b').box('brick', 12.4, 3.6, .9, (0, .7, 0), skip='tb').block(0, 0, 13, 1.3, 5)
    for f in (1, -1):
        S.box('white', 9.6, 2.5, .04, (0, 1.2, f * .47), color=0x9b9890, skip='').box('stone', 1.9, 1.9, .1, (0, 1.5, f * .5), color=0x8a887f, skip='')
    yroof(S, 12.8, .9, .95, 4.3, 0, .55, horns=False)


def dress(S, long, wide, y0, y1, h, n, skip=()):
    """游廊的细木活：梁枋上彩画，枋下挂倒挂楣子和花牙子，柱间坐凳和坐凳楣子。y0、y1 是两头廊地多高，skip 是哪几间不设坐凳、留着过人。样子照清代游廊的通行做法，是示意。"""
    lean = lambda x: y0 + (y1 - y0) * (x / long + .5)
    P = lambda x, y, z: (x, lean(x) + y, z)
    rail, bars, seat, gold, art = Part(), Part(), Part(), Part(), Part()
    v0, v1 = V('small')
    for s in (1, -1):
        z = s * wide / 2
        for i in range(n):
            a, b = -long / 2 + long * i / n, -long / 2 + long * (i + 1) / n
            for f in (1, -1):  # 枋子里外两面都画
                q = [P(a, h - .06, z + f * .125), P(b, h - .06, z + f * .125), P(b, h + .36, z + f * .125), P(a, h + .36, z + f * .125)]
                uv = [(0, v0), (1, v0), (1, v1), (0, v1)]
                art.face(q if f > 0 else q[::-1], uv if f > 0 else uv[::-1])
            a, b = a + .13, b - .13
            top, low = h - .08, h - .46
            open_ = i in skip
            if S.far:
                for y in (top, low):
                    rail.beam(P(a, y, z), P(b, y, z), .05, .05, skip='bf')
                if not open_:
                    seat.beam(P(a, .46, z), P(b, .46, z), .34, .07, skip='bf')
                continue
            for y in (top, low):
                rail.beam(P(a, y, z), P(b, y, z), .055, .055, skip='bf')
            m = 7  # 步步锦：竖棂隔着短横，上下错开
            for k in range(1, m):
                x = a + (b - a) * k / m
                bars.beam(P(x, low, z), P(x, top, z), .03, .03, skip='bf')
            for k in range(m):
                x, w, y = a + (b - a) * k / m, (b - a) / m, low + (top - low) * (.36 if k % 2 else .64)
                bars.beam(P(x, y, z), P(x + w, y, z), .03, .03, skip='bf')
            for x, f in ((a, 1), (b, -1)):  # 花牙子
                gold.face([P(x, low - .02, z + .02), P(x, low - .34, z + .02), P(x + f * .12, low - .2, z + .02), P(x + f * .42, low - .02, z + .02)][::-f], [(0, 0)] * 4)
                gold.face([P(x, low - .02, z - .02), P(x, low - .34, z - .02), P(x + f * .12, low - .2, z - .02), P(x + f * .42, low - .02, z - .02)][::f], [(0, 0)] * 4)
            if open_:
                continue
            seat.beam(P(a, .46, z), P(b, .46, z), .34, .07, skip='bf')
            rail.beam(P(a, .4, z), P(b, .4, z), .05, .05, skip='bf').beam(P(a, .08, z), P(b, .08, z), .05, .05, skip='bf')
            for k in range(1, 10):
                x = a + (b - a) * k / 10
                bars.beam(P(x, .08, z), P(x, .4, z), .03, .03, skip='bf')
    S.put('q-paint', art).put('q-lacquer', rail).put('q-lacquer', bars, color=GREENS).put('q-lacquer', seat, color=0x8a3a2a)
    if gold.f:
        S.put('q-lacquer', gold, color=0x3f7a5a)
    for s in (1, -1):
        for i in range(n):
            if i not in skip and abs(y1 - y0) < .1:
                S.block(-long / 2 + long * (i + .5) / n, s * wide / 2, long / n, .36, y0 + .5)


def corridor(long, wide=2.3):
    def build(S):
        S.box('stone', long, .3, wide + .8, skip='b').block(0, 0, long, wide + .8, .3)
        gallery(S, (-long / 2, 0), (long / 2, 0), .3, wide, 2.6, bay=3., rails=False)
        n = max(1, round(long / 3.))
        dress(S, long, wide, .3, .3, 2.6, n, skip=(0, n // 2))
        if not S.far:
            S.box('q-pave', long - .7, .03, wide + .1, (0, .3, 0), skip='b')
        for i in range(n + 1):
            for s in (1, -1):
                S.block(-long / 2 + long * i / n, s * wide / 2, .3, .3, 2.9)
    return build


# 府邸和花园的围墙、铺地。坐标是整座王府的：x 向东、z 向南，原点在后罩楼正中。
def walls_fu(S):
    gap_wall(S, (-78, 176), (78, 176), [(78, 12.4)], 4.2)          # 南墙，当中一宫门
    gap_wall(S, (78, 176), (78, -156), [(37, 4.2)], 4.2)           # 东墙，走车马的边门
    wall(S, (-78, 176), (-78, -156), 4.2)
    gap_wall(S, (-78, 136), (78, 136), [(27, 2.6), (78, 18.6), (129, 2.6)], 3.6)  # 二门这一线
    for s in (1, -1):                                              # 中路两边的墙；嘉乐堂前的隔墙；东西路前后院之间
        gap_wall(S, (s * 38, 136), (s * 38, 176), [(20, 2.2)], 3.4)  # 宫门里的前院收窄，两边隔成当差的小院，示意
        gap_wall(S, (s * 25, 136), (s * 25, 8.), [(8, 2.2), (76, 2.2), (118, 2.2)], 3.4)
        wall(S, (s * 25, 72.), (s * 6, 72.), 3.2)
        for z in (72, 112):
            gap_wall(S, (s * 25, z), (s * 78, z), [(26.5, 4.4)], 3.2)


def walls_yuan(S):
    gap_wall(S, (-78, -10), (78, -10), [(41, 3.2), (78, 7.2), (130, 3.2)], 3.4)
    wall(S, (-78, -156), (78, -156), 4.2)
    for s in (1, -1):
        gap_wall(S, (s * 31, -30), (s * 31, -140), [(18, 2.6), (70, 2.6)], 2.9)


def paving(S):
    flags(S, 75, 39, .03, at=(0, 156))
    road(S, 3.2, 34, .07, (0, 154))
    flags(S, 48.6, 62.5, .03, at=(0, 104))
    road(S, 3.2, 28, .07, (0, 121))
    flags(S, 48.6, 57, .03, at=(0, 43.4))
    for s in (1, -1):
        for z, d in ((124, 23), (92, 39.4), (43.4, 56)):
            flags(S, 52, d, .03, at=(s * 51.5, z))
    flags(S, 156, 7, .025, at=(0, 188))


BAT = [(0, -31.5), (3, -30), (8, -29.5), (12.5, -32), (11.5, -35.5), (7.5, -37), (5, -40.5), (0, -42.5), (-5, -40.5), (-7.5, -37), (-11.5, -35.5), (-12.5, -32), (-8, -29.5), (-3, -30)]
POND = [(-71, -82), (-43, -82), (-43, -45), (-71, -45)]


def rim(S, ring, wide, smooth, high=.07):
    """池沿：贴着水边铺一圈石板，免得露着泥岸。青石驳岸等新石头来了再换。"""
    pts = [A(*p) for p in ring]
    if smooth:  # 和网页里一样，过每个点的圆滑曲线（city-model.ts 的 smoothRing）
        n, out = len(pts), []
        for i in range(n):
            p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
            for t in np.arange(0, 1, .5 if S.far else .125):
                out.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
        pts = out
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    way = -1 if area > 0 else 1
    side = []
    for i in range(n):
        u = pts[(i + 1) % n] - pts[i - 1]
        a, b = pts[i] - pts[i - 1], pts[(i + 1) % n] - pts[i]
        k = 1.414 if abs(a @ b) < .3 * np.linalg.norm(a) * np.linalg.norm(b) else 1.
        side.append(A(-u[1], u[0]) / np.linalg.norm(u) * way * k)
    p, run = Part(), 0.
    for i in range(n):
        j = (i + 1) % n
        long = np.linalg.norm(pts[j] - pts[i])
        ia, ib = pts[i] - side[i] * .12, pts[j] - side[j] * .12
        oa, ob = pts[i] + side[i] * wide, pts[j] + side[j] * wide
        q = [(ia[0], high, ia[1]), (ib[0], high, ib[1]), (ob[0], high, ob[1]), (oa[0], high, oa[1])]
        uv = [(run / 1.2, 0), ((run + long) / 1.2, 0), ((run + long) / 1.2, wide / 1.2), (run / 1.2, wide / 1.2)]
        flip = np.cross(np.array(q[1]) - q[0], np.array(q[2]) - q[0])[1] < 0
        p.face(q[::-1] if flip else q, uv[::-1] if flip else uv)
        for (a, b), f in (((ia, ib), 1), ((oa, ob), -1)):  # 朝水、朝外的立边
            q = [(a[0], -.3, a[1]), (b[0], -.3, b[1]), (b[0], high, b[1]), (a[0], high, a[1])]
            m = np.cross(np.array(q[1]) - q[0], np.array(q[2]) - q[0])
            good = (m[0] * side[i][0] + m[2] * side[i][1]) * f < 0
            p.face(q if good else q[::-1], [(run, 0), (run + long, 0), (run + long, .37), (run, .37)] if good else [(run, .37), (run + long, .37), (run + long, 0), (run, 0)])
        run += long
    S.put('stone', p)


def paths(S):
    """花园里的方砖路、房前屋后的方砖地、池沿。位置和 walk-gongwangfu.ts 的 PATHS 是同一份数。"""
    for x, z, w, d in PATHS:
        flags(S, w, d, .03, at=(x, z))
    rim(S, BAT, 1.3, True), rim(S, POND, 1.1, False)


PATHS = ((0, -18, 3, 14), (0, -47, 34, 6), (0, -73, 22, 8), (0, -112, 30, 10), (54, -26, 3, 28), (54, -42, 22, 3), (-55, -28, 3, 16), (-55, -99, 26, 5),
         (15.6, -25.5, 28.2, 1.8), (-15.6, -25.5, 28.2, 1.8), (17.8, -46, 3, 14), (-17.8, -46, 3, 14), (66.6, -54, 3, 14), (54, -70, 24, 3), (-40, -30.5, 14, 2))


def small_yard(S):
    """城里那一座是缩小的：一圈院墙，南边当中留门。按街景的大小做，不再缩放。"""
    x, z = 12.8, 23.5
    gap_wall(S, (-x, z), (x, z), [(x, 7.6)], 3.)
    for a, b in (((x, z), (x, -z)), ((-x, z), (-x, -z)), ((-x, -z), (x, -z))):
        wall(S, a, b, 3.)
    flags(S, 24.6, 20, .03, at=(0, 12.5))


for name, fn in {'王府小院': small_yard, '一宫门': gate1, '二宫门': gate2, '银安殿': yinan, '五间配殿': side5, '嘉乐堂': jiale, '多福轩': duofu, '正房五间': main5, '厢房三间': side3, '下房七间': row7, '锡晋斋': xijin,
                 '西洋门': west_gate, '垂花门': hua_gate, '安善堂': anshan, '明道堂': side3g, '蝠厅': fu_hall, '大戏楼': theatre, '湖心亭': pool_hall, '澄怀撷秀': chenghuai, '沁秋亭': octagon, '妙香亭': miaoxiang,
                 '榆关': yuguan, '龙王庙': shrine, '藤萝架': arbor, '独乐峰': dule, '青石山': ridge_hill, '滴翠岩': dicui, '土山': earth, '影壁': screen_wall, '廊十二': corridor(12.), '廊二十': corridor(20.),
                 '府墙': walls_fu, '园墙': walls_yuan, '府地': paving, '园路': paths}.items():
    M.add(name, fn)
for k, name in enumerate(('后罩楼西', '后罩楼中', '后罩楼东')):
    M.add(name, longlou, seed=k * 17, way=k == 1)
pack(M)
M.save()
