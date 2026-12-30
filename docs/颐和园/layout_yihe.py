# 颐和园排版，两步各算一遍（ERA 0 是 1790 年前后的清漪园，1 是 1896—1898 年），再合成一份：山、水、房子、长廊、路、花木，算好、查过不相撞，写出 src/cities/颐和园.json 和 src/lib/timeline/walk-yihe-plan.json。
# 坐标：原点在佛香阁正中，x 往东、z 往南，单位米，按前山中轴转正（见 trace.py）。湖边地面高度算 0。依据见 资料.md。
# 跑法：PYTHONIOENCODING=utf-8 python docs/颐和园/layout_yihe.py
import json, math, os, re, subprocess, sys, tempfile
from pathlib import Path
HERE = Path(__file__).parent; TEMP = Path(tempfile.gettempdir()) / 'yihe-layout'; TEMP.mkdir(exist_ok=True)
if 'YIHE_ERA' not in os.environ:  # 先算 1896—1898 年，再算清漪园（花木从前一份里挑，两步差得少），最后合起来
    for era in os.environ.get('YIHE_STEPS', '10'):  # 只改了一步的时候写 YIHE_STEPS=0，另一步用上回的
        print('==== 第', era, '步'); subprocess.run([sys.executable, __file__], env={**os.environ, 'YIHE_ERA': era}, check=True)
    exec((HERE / 'layout_merge.py').read_text(encoding='utf-8')); sys.exit()
ERA = int(os.environ['YIHE_ERA'])
import numpy as np, shapely
from shapely.geometry import Polygon, LineString as L, Point, MultiPoint, box as B
from shapely.ops import unary_union as U
REPO = HERE.parent.parent; sys.path.insert(0, str(HERE))
from trace import P as T
from shore import waters
D = lambda *a: Point(a[0] if len(a) == 1 else a); S, E, W, N = 0, math.pi / 2, -math.pi / 2, math.pi
r1, r2 = lambda v: round(float(v), 1), lambda v: round(float(v), 2)

# ---------- 水 ----------
LAKES = waters(); NET = []
ring_ = lambda g, tol=.5: [[r1(a), r1(b)] for a, b in g.simplify(tol).exterior.coords[:-1]]
for out, holes in LAKES: NET.append({'ring': ring_(out), 'holes': [ring_(h) for h in holes]})
lake = U([o.difference(U(h)) if h else o for o, h in LAKES]); shapely.prepare(lake)
POOLS = [[[-13, 121.5], [-3.2, 121.5], [-3.2, 128.5], [-13, 128.5]], [[3.2, 121.5], [13, 121.5], [13, 128.5], [3.2, 128.5]]]  # 排云门里的水池，当中一座石桥
water = U([lake] + [Polygon(p) for p in POOLS])

# ---------- 山 ---------- 高度：山顶照记载约 58.6 米，佛香阁台面约 41 米照石台高 20 米往上推，别处是按房子前后次序估的（推测）
TOE = [(-352, -135), (-340, -60), (-338, 0), (-318, 34), (-300, 48), (-240, 48), (-205, 60), (-150, 96), (-100, 102), (-60, 108), (-38, 112), (38, 112), (62, 106), (100, 86), (150, 74), (200, 78), (240, 68), (300, 58), (340, 36), (400, 26), (440, 30), (520, 28), (560, -10), (590, -60), (590, -130), (560, -185), (500, -198), (430, -222), (360, -238), (300, -252), (200, -252), (140, -236), (64, -270), (-30, -285), (-140, -262), (-240, -240), (-330, -205)]
toe = Polygon(TOE).buffer(8).buffer(-8); BACK = lake.intersection(B(-400, -400, 622, -140)); toe = toe.difference(BACK.buffer(7)).difference(B(-80, -330, 128, -258)); toe = max(getattr(toe, 'geoms', [toe]), key=lambda a: a.area).buffer(-3).buffer(6).buffer(-3)
KNOWN = [(105, -48, 58.6), (74, -55, 56), (40, -52, 56.2), (3, -46, 55.6), (-30, -56, 54), (-70, -50, 50), (-120, -45, 45), (-170, -36, 38), (-225, -34, 32), (-280, -60, 24), (-320, -90, 10), (150, -72, 51), (205, -45, 40), (251, -84, 38), (300, -74, 34), (356, -78, 29), (383, -64, 28), (435, -59, 26), (483, -49, 24), (528, -79, 16), (560, -90, 9),
         (-264, 26, 17), (-265, -7, 24), (-242, -31, 29), (-144, 52, 13), (-100, 45, 20), (-90, 70, 9), (-67, 7, 34), (-60, 45, 20), (-50, 80, 7), (0, 10, 41), (30, 0, 40), (30, 30, 27), (32, 55, 9), (48, -4, 37), (60, 40, 20), (60, 75, 7), (90, 40, 19), (137, 9, 22), (170, 12, 21), (120, 45, 14), (228, 24, 12), (202, 54, 5), (285, -20, 18), (320, 0, 11), (372, -18, 11), (420, -10, 12), (483, 0, 8), (410, 10, 5),
         (41, -127, 27), (39, -176, 12), (36, -209, 7), (36, -245, 2), (52, -75, 43), (34, -91, 37), (67, -94, 35), (0, -109, 32), (100, -115, 30), (-24, -128, 24), (-28, -69, 48), (-100, -120, 32), (-90, -140, 26), (-100, -185, 13), (-95, -240, 5), (-200, -110, 27), (-185, -165, 14), (-220, -190, 9), (-37, -167, 13), (150, -130, 34), (150, -190, 16),
         (204, -108, 32), (204, -140, 25), (250, -150, 22), (250, -205, 6), (350, -150, 14), (350, -200, 5), (400, -190, 4), (400, -150, 13), (450, -130, 14), (450, -180, 5), (520, -140, 8), (110, -200, 10), (-280, -170, 8)]
GX, GZ, GC = -400, -400, 10; NX, NZ = 116, 54
def spline(pts):
    p = np.array(pts, float); xy = p[:, :2] / 100; n = len(p); k = lambda r2_: np.where(r2_ > 1e-12, r2_ * np.log(np.maximum(r2_, 1e-12)) / 2, 0)
    K = k(((xy[:, None] - xy[None]) ** 2).sum(-1)) + np.eye(n) * 4e-3; Q = np.c_[np.ones(n), xy]; A = np.block([[K, Q], [Q.T, np.zeros((3, 3))]]); w = np.linalg.solve(A, np.r_[p[:, 2], 0, 0, 0])
    return lambda x, z: float((k(((np.array([x, z]) / 100 - xy) ** 2).sum(-1)) * w[:n]).sum() + w[n] + w[n + 1] * x / 100 + w[n + 2] * z / 100)
edge = toe.exterior; rim = [edge.interpolate(q) for q in np.arange(0, edge.length, 26)]
rough = spline(KNOWN + [(p.x, p.y, 0) for p in rim])
COARSE = np.zeros((NZ, NX))
for k in range(NZ):
    for i in range(NX):
        x, z = GX + i * GC, GZ + k * GC; p = D(x, z)
        if toe.contains(p): f = min(1, edge.distance(p) / 22); COARSE[k, i] = max(.4, min(59.4, rough(x, z))) * f * f * (3 - 2 * f)
COARSE = np.round(COARSE * 10) / 10
def bend(a, b, c, d, t): return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
def base(x, z):
    u, v = (x - GX) / GC, (z - GZ) / GC; i, k = math.floor(u), math.floor(v); g = lambda a, b: COARSE[min(NZ - 1, max(0, b)), min(NX - 1, max(0, a))]
    y = bend(*[bend(*[g(i + a, k + n) for a in (-1, 0, 1, 2)], u - i) for n in (-1, 0, 1, 2)], v - k); return y if y > .08 else 0.
ease = lambda t: (lambda k: k * k * (3 - 2 * k))(max(0, min(1, t))); CELL = 1.5; SOFT = 4.2
FLATS = []   # x, z, 半宽, 半深, 多高, 四面几米接回去；后写的压先写的
TRAILS = []  # {'line': [(x, z, y)], 'wide'}
def flat(x, z, hw, hd, top, soft=4.): FLATS.append([r1(x), r1(z), r1(hw), r1(hd), r2(top), soft])
NEAR = {}; COUNT = [0, 0]
def around(x, z):
    """这一点附近的几段路、几块平地：二十米一格先归好，不用每次从头翻。"""
    if COUNT != [len(TRAILS), len(FLATS)]:
        NEAR.clear(); COUNT[:] = [len(TRAILS), len(FLATS)]; cell = lambda v: math.floor(v / 20)
        def drop_in(x0, z0, x1, z1, kind, one):
            for i in range(cell(x0), cell(x1) + 1):
                for k in range(cell(z0), cell(z1) + 1): NEAR.setdefault((i, k), ([], []))[kind].append(one)
        for t in TRAILS:
            for a, b in zip(t['line'], t['line'][1:]): drop_in(min(a[0], b[0]) - 9, min(a[1], b[1]) - 9, max(a[0], b[0]) + 9, max(a[1], b[1]) + 9, 0, (a, b, t['wide'] / 2 + CELL * .75))
        for f in FLATS: r = f[5] + 2; drop_in(f[0] - f[2] - r, f[1] - f[3] - r, f[0] + f[2] + r, f[1] + f[3] + r, 1, f)
    return NEAR.get((math.floor(x / 20), math.floor(z / 20)), ((), ()))
def high(x, z):
    y = base(x, z); near, level = 1e9, 0; roads, tables = around(x, z)
    for a, b, half in roads:
        dx, dz = b[0] - a[0], b[1] - a[1]; q = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz or 1))); g = max(0, math.hypot(x - a[0] - dx * q, z - a[1] - dz * q) - half)
        if g < near: near, level = g, a[2] + (b[2] - a[2]) * q
    if near < SOFT: y = level + (y - level) * ease(near / SOFT)
    for px, pz, hw, hd, top, soft in tables:
        out = math.hypot(max(0, abs(x - px) - hw - CELL * .7), max(0, abs(z - pz) - hd - CELL * .7))
        if out < soft: y = top + (y - top) * ease(out / soft)
    return y

# 前山中路的几层台地。石台自己是模型，底下的坡只要藏在台子里头，不露出来。
G2, G3, G4, G5 = 3.6, 7.2, 21., 41.  # 二宫门院、排云殿、德晖殿、佛香阁
flat(0, 116, 40, 22, 0, 3); flat(0, 92, 40, 16.6, G2, .6); flat(0, 60.6, 31, 11.6, G3, .6); flat(0, 33.6, 27, 10.6, G4, 1.5); flat(0, 4, 17, 13, 34, 2.4); flat(0, -22.4, 24, 4.7, G5, 2.5)
for s in (1, -1): flat(s * 26.4, -6.5, 4.6, 4.6, G5, 2.5)
flat(-60, 60, 5, 5, 14.6, 5)  # 点地图落到这里，原来正对着陡坡，修出一小块平地
flat(3.7, -44, 17.5, 11.5, 55.4, 4); flat(2, -32, 15, 1.6, 53.4, 2.5)          # 智慧海、众香界
flat(48, -4.5, 12.5, 10.5, 37, 4); flat(-67, 5, 15.5, 14.5, 34, 4)              # 转轮藏、五方阁
flat(50, 98, 11, 38, 0, 5); flat(80, 96, 18, 30, 0, 5); flat(-52, 102, 13, 34, 0, 5); flat(-80, 100, 18, 36, 0, 5)  # 介寿堂、清华轩两座院子
flat(-264.3, 26, 8, 6, 17, 4); flat(-265.4, -5, 11, 7, 24, 4); flat(-285, 14, 7, 6, 20, 4); flat(-244, 12.4, 7, 6, 20, 4); flat(-265, 74, 34, 32, 0, 5)  # 画中游、听鹂馆
flat(-143.8, 52.5, 14, 9, 13, 4); flat(150, 11, 40, 8, 22, 5); flat(167.6, 31.9, 7, 6, 16, 4); flat(228.5, 26, 12, 8, 12, 4); flat(204, 56, 17, 11, 5, 4); flat(205.3, -43.2, 7, 7, 40, 4)
flat(483.4, -48.8, 19.5, 18, 24, 5); flat(528, -76, 15, 14, 16, 5); flat(421.8, 58, 14, 14, 0, 5); flat(372, 60, 40, 26, 0, 5); flat(486, 80, 34, 48, 0, 5)

# ---------- 路 ---------- 山上的路：给出要经过的点和钉死的高度，中间按原来的坡走，再收到走得动的陡度
paths, climbs = [], []
def trail(points, wide=1.8, most=.26, steps=None):
    """points：(x, z) 或 (x, z, 高)。most 是最陡多少。陡过两成的铺石级。"""
    line = []
    for a, b in zip(points, points[1:]):
        n = max(1, round(math.dist(a[:2], b[:2]) / 5)); line += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, a[2] if i == 0 and len(a) > 2 else None) for i in range(n)]
    line.append((*points[-1][:2], points[-1][2] if len(points[-1]) > 2 else None)); run = [0]
    for a, b in zip(line, line[1:]): run.append(run[-1] + math.dist(a[:2], b[:2]))
    pin = {i: p[2] for i, p in enumerate(line) if p[2] is not None}; y = [pin.get(i, base(*p[:2])) for i, p in enumerate(line)]
    lo = [max([v - most * abs(run[i] - run[j]) for j, v in pin.items()] or [-99]) for i in range(len(y))]; hi = [min([v + most * abs(run[i] - run[j]) for j, v in pin.items()] or [999]) for i in range(len(y))]
    for i, (a, b) in enumerate(zip(lo, hi)):
        if a > b + .01: print('!! 路太陡', points[0], points[-1], round(a - b, 1)); break
    for _ in range(400):
        for i in range(len(y)):
            if i in pin: continue
            t = y[i]
            if 0 < i < len(y) - 1: t = .5 * y[i] + .25 * (y[i - 1] + y[i + 1])
            y[i] = min(hi[i], max(lo[i], t)) if _ % 8 == 0 else min(hi[i], max(lo[i], y[i]))
        for i in range(1, len(y)):
            m = most * (run[i] - run[i - 1])
            if i not in pin: y[i] = max(y[i - 1] - m, min(y[i - 1] + m, y[i]))
        for i in range(len(y) - 2, -1, -1):
            m = most * (run[i + 1] - run[i])
            if i not in pin: y[i] = max(y[i + 1] - m, min(y[i + 1] + m, y[i]))
    line = [[r1(p[0]), r1(p[1]), r2(max(0, v))] for p, v in zip(line, y)]; TRAILS.append({'line': line, 'wide': wide})
    steep = max(abs(b[2] - a[2]) / max(.1, math.dist(a[:2], b[:2])) for a, b in zip(line, line[1:]))
    (climbs if (steps if steps is not None else steep > .22) else paths).append({'line': [p[:2] for p in line], 'wide': wide}); return line
def path(points, wide=2.): paths.append({'line': [[r1(a), r1(b)] for a, b in points], 'wide': wide})
RIDGE = [(75, -56, 56), (118, -62), (151, -72), (209, -79), (251, -84), (298, -74), (319, -73), (356, -78), (383, -64), (435, -59), (462, -52, 24)]
trail([(17.4, -21.6, 41), (22.6, -20.8, 41), (28, -21.5, 41.4), (40, -26), (59, -35), (67, -44), (75, -56, 56)], 2.4); trail([(75, -56, 56), (50, -55), (24, -53, 55.4)], 2.4); trail(RIDGE, 2.4)
trail([(-15, -48, 55.4), (-43, -44), (-89, -46), (-161, -31), (-234, -36), (-252, -12, 24)], 1.8); trail([(-161, -31), (-171, 8), (-158, 39, 13.2), (-156, 91), (-154, 104, 0)], 1.8); trail([(-158, 39, 13.2), (-120, 44), (-90, 34), (-84, 14, 34)], 1.8, .3)
trail([(-250, -10, 24), (-234, 4), (-228, 24), (-240, 40), (-260, 41), (-275, 40), (-300, 30), (-322, 40), (-330, 62, 0)], 1.8, .28)
trail([(196, -40, 40), (189, -25), (197, -4), (190, 12, 22)], 1.8, .36); trail([(209, -79), (196, -60), (196, -46, 40)], 1.8, .3)
trail([(108, 12, 22), (84, 30), (78, 44), (80, 60), (92, 84), (100, 104, 0)], 1.8, .3); trail([(190, 12, 22), (200, 26), (214, 30, 12), (222, 44), (224, 60, 5), (222, 80), (218, 92, 0)], 1.8, .34)
trail([(62, -10, 37), (72, 4), (90, 10), (108, 12, 22)], 1.8, .34); trail([(319, -73), (300, -40), (285, -20), (268, 0), (241, 22, 12)], 1.8)
trail([(319, -73), (350, -40), (372, -18), (379, 8), (350, 24), (326, 34, 0)], 1.8); trail([(483, -29, 24), (484, -10), (483, 14), (485, 34, 0)], 2.2, .4); trail([(503, -52, 24), (516, -58), (528, -61, 16)], 1.8, .34); trail([(528, -61, 16), (540, -40), (545, 0), (540, 34, 0)], 1.8)

# ---------- 房子 ---------- 占地（连台基、踏步、出檐）：宽、深、正中往前偏多少
SIZE = {'堂五': (20, 11.4), '堂七': (27.2, 11.8), '堂三': (14.2, 9.6), '影壁': (24, 2), '抱厦五颐': (19.4, 4.6), '敞抱厦五': (19.4, 4.6), '抱厦': (12.8, 4.6), '堂七卷': (27.2, 15.8), '堂五卷颐': (20, 15.8), '戏台': (17.8, 16.4, -3.4), '敞厅': (13, 9.4), '敞厅五': (18.8, 10.8), '垂花门': (5.4, 6), '千峰关': (9.4, 6.4), '方重亭': (8.8, 10.6),
        '房五': (16.5, 9.4), '房五红': (16.5, 9.4), '房三': (10.5, 8.6), '房三红': (10.5, 8.6), '楼三红': (13.7, 11.7), '小楼': (11.1, 9.5), '方亭': (6.6, 7.4), '门三': (10.5, 8), '排房九': (28, 9),
        '云辉玉宇': (12.4, 4.6), '排云门': (20.4, 13.4), '二宫门颐': (10.4, 7), '排云配殿': (19.6, 11), '排云殿': (26, 19), '耳殿颐': (12.6, 9.2), '德晖殿': (21, 11.6), '佛香阁': (23, 23), '佛香阁上': (20, 20), '琉璃方亭': (6.8, 6.8), '转轮藏': (17.4, 8.4), '转轮亭': (6.8, 6.8), '昆明湖碑': (5, 5), '铜亭': (8, 8), '五方殿': (12, 7.6), '众香界': (16, 4), '智慧海': (28.6, 14),
        '排云台': (60, 30), '二门台': (78, 7), '德晖台': (54, 21), '佛香台': (48, 45), '佛香廊': (41, 38), '金水桥颐': (5, 9),
        '东宫门': (25, 13), '仁寿门': (17, 5), '仁寿殿': (36, 25), '大戏楼颐': (24, 30), '扮戏楼颐': (24, 30), '看戏廊': (32, 5.6), '涵虚牌楼': (15, 4.6), '长廊亭': (8.6, 8.6), '画中游楼': (12.6, 12.6), '铜狮颐': (2.4, 3.2), '铜龙': (1.6, 2.6), '铜凤': (1.6, 2.6), '铜鼎颐': (1.6, 1.6), '铜缸颐': (2.2, 2.2), '铜麒麟颐': (2.4, 3.2), '铜鹤颐': (1.4, 1.4), '铜鹿': (1.4, 2.2), '铜瓶': (1.4, 1.4), '清晏舫影': (9, 38), '十七孔桥影': (150, 9), '涵虚堂影': (24, 24), '文昌阁影': (18, 18)}
HIGH = {'堂五': 8.6, '堂七': 9, '堂三': 8, '堂七卷': 8.2, '堂五卷颐': 8, '敞厅': 6.8, '敞厅五': 7.4, '千峰关': 9.5, '戏台': 9, '房五': 6.6, '房三': 6.2, '云辉玉宇': 10, '排云门': 10, '排云殿': 17, '德晖殿': 11, '佛香阁': 42, '转轮藏': 13, '铜亭': 8, '众香界': 9, '智慧海': 15, '东宫门': 10, '仁寿门': 8, '仁寿殿': 13, '大戏楼颐': 22, '涵虚牌楼': 11, '长廊亭': 8, '画中游楼': 13, '二宫门颐': 8, '佛香台': 21}
marks, spots, views, still = [], [], [], {}
def put(part, x, z, turn=S, name=None, text=None, kind='殿堂', see=None, face=None, loose=False, stay=False, eye=None, tip=None, **more):
    m = {'part': part, 'at': [r2(x), r2(z)], 'from': 0, 'far': more.pop('far', 60)}
    if turn: m['turn'] = round(turn, 4)
    up = more.pop('up', None); up = r2(high(x, z)) if up is None else up
    if up > .02: m['up'] = up
    if name:
        m.update(name=name, kind=kind, text=text, reach=more.pop('reach', round(max(SIZE[part][:2]) / 2 + 3, 1)), high=more.pop('high', HIGH.get(part, 7))); views.append((name, list(see), list(face or (x, z)), eye))
        if tip is not None: still.setdefault(name, {})['tip'] = tip
        if stay: still.setdefault(name, {})['still'] = True
    m.update(more); m['_'] = loose; marks.append(m); return m
def spot(part, x, z, turn=S, up=None): spots.append({'part': part, 'at': [r2(x), r2(z)], 'turn': turn, **({} if up is None else {'up': r2(up)})})
def rel(x, z, t, dx, dz): return x + dx * math.cos(t) + dz * math.sin(t), z - dx * math.sin(t) + dz * math.cos(t)
DEEP = {'堂五': 11.3 / 2, '堂七': 11.7 / 2, '堂三': 9.5 / 2, '堂五卷颐': 15.7 / 2, '堂七卷': 15.7 / 2}
def hall(part, x, z, turn=S, *info, front='踏宽', back='踏宽', sign=None, room=None, **more):
    m = put(part, x, z, turn, *info, **more); up = m.get('up', 0)
    for k, t in ((front, 0), (back, math.pi)):
        if k: spot(k, *rel(x, z, turn, 0, DEEP[part] * (1 if t == 0 else -1)), turn + t, up)
    for k in (sign and '颐匾' + sign, room):
        if k: spot(k, x, z, turn, up)
exec((HERE / 'layout_rooms.py').read_text(encoding='utf-8'))
exec((HERE / 'layout_lake.py').read_text(encoding='utf-8'))
exec((HERE / 'layout_back.py').read_text(encoding='utf-8'))
if ERA == 0: exec((HERE / 'layout_old.py').read_text(encoding='utf-8'))
exec((HERE / 'layout_write.py').read_text(encoding='utf-8'))
