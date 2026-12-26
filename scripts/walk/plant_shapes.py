"""园林花木的模型：荷（一片片的叶、花苞、半开、盛开、莲蓬）、牡丹这类叶丛。只要 numpy：
python scripts/walk/plant_shapes.py [写到哪] → public/walk/plants/shapes.bin
荷按「一小片」做，一片大约两米见方，网页里一片片铺满水面。每样三级：细的、~mid、~far；同一片叶在三级里位置、随机数都一样，换级时一片换一片，看不出跳。
顶点的 color：明暗（上头的叶遮下头的）、随风动多少、随机数、哪一种（1 荷叶，.75 花瓣，.5 带镂空的叶片，.25 花蕊，0 梗和莲蓬）。z 朝上算，写出去转成 y 朝上，z=0 是水面或地面。
荷叶照资料：盾状圆叶，直径二三十到九十厘米，叶心接梗、微微凹下，脉从叶心放射、分叉；花径十到二十几厘米，花瓣二十来片，外大里小；花托倒圆锥形，就是莲蓬。"""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from tree_shapes import write  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
TAU = 2 * math.pi
A = lambda *v: np.array(v, float)
S = 2048


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


def cell(x, y, w, h, pad=3):
    """贴图上一格：左、下、右、上。"""
    return (x + pad) / S, 1 - (y + h - pad) / S, (x + w - pad) / S, 1 - (y + pad) / S


CELL = {'面': cell(0, 0, 1024, 1024, 0), '老': cell(1536, 0, 512, 512, 0), '外瓣': cell(1024, 512, 256, 512), '内瓣': cell(1280, 512, 256, 512), '蕊': cell(1024, 1536, 512, 256), '蓬顶': cell(1536, 1536, 256, 256, 0), '梗': cell(1792, 1536, 256, 256), '蓬侧': cell(1024, 1792, 256, 256), '嫩叶': cell(1280, 1792, 256, 256), '老枝': cell(1536, 1792, 256, 256), 'mudan1': cell(0, 1024, 512, 512), 'mudan2': cell(512, 1024, 512, 512)}
LEAF, PETAL, CUT, HAIR, STEM = 1., .75, .5, .25, 0.


class Clump:
    def __init__(self, seed):
        self.r, self.bits = np.random.default_rng(seed), []

    def put(self, V, N, U, F, tone, loose, key, kind):
        n = len(V); C = np.zeros((n, 4)); C[:, 0], C[:, 1], C[:, 2], C[:, 3] = np.clip(tone, 0, 1), np.clip(loose, 0, 1), key, kind; self.bits.append((np.asarray(V, float), unit(N), np.asarray(U, float), C, np.asarray(F)))

    def pack(self):
        self.bits.sort(key=lambda b: b[3][0, 3] in (np.float64(CUT), np.float64(HAIR)))  # 带镂空的排在最后，网页里分开画
        at = np.cumsum([0] + [len(b[0]) for b in self.bits]); V, N, U, C = (np.concatenate([b[k] for b in self.bits]) for k in range(4)); F = np.concatenate([b[4].reshape(-1, 3) + at[i] for i, b in enumerate(self.bits)]); turn = lambda q: np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1)
        return {'position': turn(V), 'normal': turn(N), 'uv': U, 'color': C}, F.ravel()

    def rod(self, pts, r0, r1, sides, key, loose, tone=(.45, .9), uv='梗'):
        pts = np.asarray(pts, float); n = len(pts); way = unit(np.gradient(pts, axis=0)); a = unit(np.cross(way, (.31, .95, .05))); b = np.cross(way, a); x0, y0, x1, y1 = CELL[uv]; V, N, U, T, L = [], [], [], [], []
        for i in range(n):
            t = i / (n - 1); rad = r0 + (r1 - r0) * t
            for j in range(sides + 1):
                q = j / sides * TAU; out = a[i] * math.cos(q) + b[i] * math.sin(q); V.append(pts[i] + out * rad); N.append(out); U.append((x0 + (x1 - x0) * j / sides * .3, y0 + (y1 - y0) * t)); T.append(tone[0] + (tone[1] - tone[0]) * t); L.append(loose * t)
        F = [q for i in range(n - 1) for j in range(sides) for q in ((i * (sides + 1) + j, i * (sides + 1) + j + 1, (i + 1) * (sides + 1) + j + 1), (i * (sides + 1) + j, (i + 1) * (sides + 1) + j + 1, (i + 1) * (sides + 1) + j))]
        self.put(V, N, U, F, np.array(T), np.array(L), key, STEM)

    # ---------- 荷叶 ----------
    def pad(self, one, level, shade):
        """one：叶心位置、半径、倾斜、起伏。细的四圈二十八瓣，粗的两圈十瓣，再远一张六边片。叶边就是模型的边，不靠镂空，画起来省。"""
        c, R, tilt, dip, wave, ph, droop, turn, key, loose, old = (one[k] for k in ('at', 'R', 'tilt', 'dip', 'wave', 'ph', 'droop', 'turn', 'key', 'loose', 'old')); rings, n = {0: ((.09, .34, .66, .965), 28), 1: ((.55, .975), 10), 2: ((1.0,), 6)}[level]; box = CELL['老' if old else '面']
        grow = 1.0 if level < 2 else 1.10

        def high(p, q):  # 叶心凹下、往外翘起再放平，边上起伏，有的一侧垂下去
            up = dip * (p ** 1.15 - .28 * p ** 3); ripple = wave * p ** 3.2 * (np.sin(q * 3 + ph[0]) * .55 + np.sin(q * 5 + ph[1]) * .50 + np.sin(q * 8 + ph[2]) * .28 * (level == 0)); side = -droop * p ** 2.6 * np.maximum(0, np.cos(q - ph[3])) ** 2; return up + ripple + side
        P = [(0., 0.)] + [(p, j / n * TAU + 0) for p in rings for j in range(n)]; P = np.array(P); p, q = P[:, 0].copy(), P[:, 1]
        z = high(np.minimum(p, 1), q); V = np.stack([np.cos(q) * p * R * grow, np.sin(q) * p * R * grow, z * R + (V0 := tilt[0] * np.cos(q) + tilt[1] * np.sin(q)) * p * R], 1); e = .02
        p0 = np.minimum(p, 1); low = np.maximum(p0 - e, 0); dp = (high(p0 + e, q) - high(low, q)) / (p0 + e - low); dq = (high(p, q + e) - high(p, q - e)) / (2 * e) / np.maximum(p, .1); gx, gy = tilt[0] + dp * np.cos(q) - dq * np.sin(q), tilt[1] + dp * np.sin(q) + dq * np.cos(q); gx[0], gy[0] = tilt; N = np.stack([-gx, -gy, np.ones(len(p))], 1)
        U = np.stack([box[0] + (box[2] - box[0]) * (.5 + .5 * np.cos(q + turn) * p), box[1] + (box[3] - box[1]) * (.5 + .5 * np.sin(q + turn) * p)], 1)
        if level == 2:
            F = [(1, 2, 3), (1, 3, 4), (1, 4, 5), (1, 5, 6)]
        else:
            F = [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)] + [f for i in range(len(rings) - 1) for j in range(n) for f in ((1 + i * n + j, 1 + (i + 1) * n + j, 1 + (i + 1) * n + (j + 1) % n), (1 + i * n + j, 1 + (i + 1) * n + (j + 1) % n, 1 + i * n + (j + 1) % n))]
        V = V + c; tone = shade(V) if c[2] > .1 else np.full(len(V), .80) * shade(V); self.put(V, N, U, F, tone * (1 - .12 * (np.minimum(p, 1) < .12)), loose, key, LEAF)

    # ---------- 荷花 ----------
    def petal(self, c, azimuth, lean, curl, long, wide, cup, key, loose, level, inner, tone=1., twist=0., gather=0.):
        """一瓣：从花托边上长出来，lean 是根上往外倒多少（0 竖直），curl 是越往尖上越往里收（负的往外翻），cup 是左右两边兜起来多少。瓣尖收成一个小尖。"""
        x0, y0, x1, y1 = CELL['内瓣' if inner else '外瓣']; nu, nv = {0: (9, 4), 1: (3, 2), 2: (1, 2)}[level]; out, side = A(math.cos(azimuth), math.sin(azimuth), 0), A(-math.sin(azimuth), math.cos(azimuth), 0); t = np.linspace(0, 1, nu + 1) ** (.92 if level else 1.); fine = np.linspace(0, 1, 41); ang = lean - curl * fine; px, pz = np.concatenate([[0], np.cumsum(np.sin(ang[1:]) / 40)]) * long, np.concatenate([[0], np.cumsum(np.cos(ang[1:]) / 40)]) * long; V, N, U, F, T = [], [], [], [], []
        if gather:  # 花苞：调收拢的快慢，让瓣尖正好碰到正中
            for _ in range(30):
                ang = lean - curl * fine; px = np.concatenate([[0], np.cumsum(np.sin(ang[1:]) / 40)]) * long; curl += (px[-1] + gather) / long * .9
            pz = np.concatenate([[0], np.cumsum(np.cos(ang[1:]) / 40)]) * long
        for i, k in enumerate(t):
            shape = (min(1, k / .55) ** .62 if k < .55 else 1) * (max(0, 1 - ((k - .50) / .50) ** 2.0) ** .92 if k > .50 else 1); shape = max(shape, .24 * (1 - k * 3)) if k < .33 else shape; w = wide / 2 * shape * (1.12 if level else 1); a = lean - curl * k; x, z = np.interp(k, fine, px), np.interp(k, fine, pz); mid = c + out * x + A(0, 0, z); face = -out * math.cos(a) + A(0, 0, math.sin(a))  # 朝花心那面
            for j in range(nv + 1):
                s = j / nv * 2 - 1; roll = side * math.cos(twist * k) + face * math.sin(twist * k); lift = cup * wide * shape * s * s; V.append(mid + roll * s * w + face * lift); N.append(face - roll * s * cup * 3.0 * min(1, shape * 1.4)); U.append((x0 + (x1 - x0) * (.5 + .5 * s * max(shape, .15)), y0 + (y1 - y0) * k)); T.append(tone * (.62 + .38 * min(1, k * 1.7)))
        for i in range(nu):
            for j in range(nv):
                a, b = i * (nv + 1) + j, (i + 1) * (nv + 1) + j; F += [(a, b + 1, a + 1), (a, b, b + 1)]
        self.put(V, N, U, F, np.array(T), loose, key, PETAL)

    def lathe(self, c, prof, n, uv, key, loose, kind, turn=0., tone=1., spread=1.):
        """旋出来的：prof 是（半径, 高），贴图绕一圈铺开。"""
        x0, y0, x1, y1 = CELL[uv]; V, N, U, F = [], [], [], []; prof = np.array(prof, float); d = np.gradient(prof, axis=0); m = len(prof)
        for i in range(m):
            for j in range(n + 1):
                q = j / n * TAU + turn; o = A(math.cos(q), math.sin(q), 0); V.append(c + o * prof[i, 0] + A(0, 0, prof[i, 1])); N.append(o * d[i, 1] + A(0, 0, -d[i, 0])); U.append((x0 + (x1 - x0) * j / n * spread, y0 + (y1 - y0) * i / (m - 1)))
        for i in range(m - 1):
            for j in range(n):
                a, b = i * (n + 1) + j, (i + 1) * (n + 1) + j; F += [(a, a + 1, b + 1), (a, b + 1, b)]
        self.put(V, N, U, F, tone, loose, key, kind)

    def pod(self, c, size, key, loose, level, tone=1.):
        """莲蓬：倒圆锥，顶上平的，嵌着莲子。"""
        n = (14, 7, 5)[level]; self.lathe(c, [(.10 * size, 0), (.30 * size, .20 * size), (.46 * size, .52 * size), (.50 * size, .70 * size), (.47 * size, .74 * size)] if level == 0 else [(.10 * size, 0), (.50 * size, .72 * size)], n, '蓬侧', key, loose, STEM, tone=tone)
        x0, y0, x1, y1 = CELL['蓬顶']; q = np.arange(n) / n * TAU; V = np.vstack([c + A(0, 0, .75 * size), c + np.stack([np.cos(q) * .48 * size, np.sin(q) * .48 * size, np.full(n, .735 * size)], 1)]); U = np.vstack([[(x0 + x1) / 2, (y0 + y1) / 2], np.stack([(x0 + x1) / 2 + np.cos(q) * .485 * (x1 - x0), (y0 + y1) / 2 + np.sin(q) * .485 * (y1 - y0)], 1)]); self.put(V, np.tile((0, 0, 1.), (n + 1, 1)), U, [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)], tone, loose, key, STEM)

    def flower(self, c, stage, size, key, loose, level, turn):
        """stage：苞、半、盛、蓬。size 是一片外瓣的长短。"""
        r = np.random.default_rng(int(key * 9973) + 5); c = np.asarray(c, float)
        if stage == '蓬':
            self.pod(c, size * .82, key, loose, level); return
        if stage == '苞':  # 尖尖的桃形：外头四片裹紧，里头三片露个尖
            sets = ((4, .26, .9, 1.16, .60, .34, False), (5, .40, 1.2, 1.19, .64, .32, False)) if level == 0 else ((4, .46, 1.2, 1.18, .86, .20, False),)
        elif stage == '半':  # 碗形，瓣还往里兜着
            sets = {0: ((5, .52, .80, .80, .60, .30, True), (7, .80, .95, .95, .60, .27, True), (7, 1.10, 1.02, 1.05, .58, .24, False)), 1: ((5, .62, .85, .90, .72, .2, True), (6, 1.05, 1.0, 1.05, .72, .2, False)), 2: ((5, .75, .9, 1.05, .95, .2, False),)}[level]
        else:  # 盛开：外瓣放平、有的往下翻，里头几层斜立着
            sets = {0: ((6, 1.10, .70, .80, .54, .30, True), (7, 1.30, .64, .92, .57, .27, True), (7, 1.50, .55, 1.03, .56, .24, False), (6, 1.74, .34, 1.04, .53, .20, False)), 1: ((6, 1.05, .6, .86, .70, .2, True), (7, 1.36, .5, 1.02, .68, .2, False), (5, 1.70, .3, 1.02, .64, .15, False)), 2: ((4, 1.0, .5, 1.0, 1.0, .2, False), (5, 1.45, .3, 1.05, .95, .2, False))}[level]
        base = {'苞': .10, '半': .15, '盛': .16}[stage] * size
        for ring, (count, lean, curl, long, wide, cup, inner) in enumerate(sets):
            for k in range(count):
                a = turn + (k + .5 * (ring % 2) + ring * .13) / count * TAU + r.normal(0, .07 if stage != '苞' else .02); wild = 0 if stage == '苞' else 1; self.petal(c + A(math.cos(a), math.sin(a), 0) * base * (.62 + .12 * ring) + A(0, 0, .035 * size * (len(sets) - ring)), a, lean + r.normal(0, .08) * wild, curl + r.normal(0, .09) * wild, size * long * r.uniform(.94, 1.05), size * wide * r.uniform(.93, 1.07), cup, key, loose, level, inner, twist=r.normal(0, .16) * wild, gather=0 if wild else base * (.62 + .12 * ring) + .004 * size)
        if stage != '苞' and level < 2:  # 花心：小莲蓬，外面一圈蕊
            self.pod(c + A(0, 0, .05 * size), size * (.46 if stage == '盛' else .38), key, loose, 0 if level == 0 else 2)
            for k, (r0, r1, h) in enumerate(((.08, .30, .34), (.09, .40, .25)) if level == 0 else ((.08, .36, .30),)):
                self.lathe(c + A(0, 0, .07 * size), [(r0 * size, 0), (((r0 + r1) / 2 - .02) * size, h * .55 * size), (r1 * size, h * size)], 12 if level == 0 else 6, '蕊', key, loose, HAIR, turn + k * .3, .95)


# ---------- 一小片荷 ----------
def over(leaves):
    """上头的叶遮掉多少光：点越低、上面盖的叶越多就越暗。"""
    L = [(one['at'], one['R'], one['key']) for one in leaves if one['at'][2] > .1]

    def shade(V):
        V = np.atleast_2d(V); out = np.ones(len(V))
        for c, R, _ in L:
            gap = c[2] - V[:, 2]; d = np.hypot(V[:, 0] - c[0], V[:, 1] - c[1]); out *= 1 - .52 * np.clip((gap - .06) / .16, 0, 1) * np.clip((R * 1.15 - d) / (R * .45), 0, 1)
        return np.clip(out * (.62 + .38 * np.clip(V[:, 2] / .55, 0, 1)), .16, 1)
    return shade


def patch(seed, stages, count=21, room=1.25, tall=1.0, low=3):
    """定好一小片里叶和花各在哪。"""
    r = np.random.default_rng(seed); leaves, flowers = [], []; tries = 0
    while len(leaves) < count and tries < 9000:
        tries += 1; floats = len(leaves) < low; a, d = r.uniform(0, TAU), room * math.sqrt(r.random()); x, y = math.cos(a) * d, math.sin(a) * d; R = r.uniform(.15, .24) if floats else r.uniform(.20, .345); z = r.uniform(.012, .03) if floats else tall * r.uniform(.34, 1.0) * (1 - .22 * (d / room) ** 2) + .10
        if any(math.hypot(x - o['at'][0], y - o['at'][1]) < (R + o['R']) * (.66 if abs(z - o['at'][2]) > .20 else .92) and abs(z - o['at'][2]) < .42 for o in leaves):
            continue
        big = R / .30; leaves.append({'at': A(x, y, z), 'R': R, 'tilt': (0, 0) if floats else tuple(r.normal(0, .17, 2) + np.array((x, y)) * .10), 'dip': .02 if floats else r.uniform(.24, .58), 'wave': .015 if floats else r.uniform(.06, .16), 'ph': r.uniform(0, TAU, 4), 'droop': 0 if floats or r.random() < .55 else r.uniform(.12, .42), 'turn': r.uniform(0, TAU), 'key': r.uniform(.02, .98), 'loose': .05 if floats else .16 + .20 * z, 'old': not floats and z < .75 * tall and r.random() < .16})
    top = lambda x, y: max([o['at'][2] + .02 for o in leaves if math.hypot(x - o['at'][0], y - o['at'][1]) < o['R'] * 1.02] + [.45])
    for i, stage in enumerate(stages):
        best = None
        for _ in range(60):  # 挑叶子空档里的地方，花才露得出来
            a, d = r.uniform(0, TAU), room * .85 * math.sqrt(r.random()); x, y = math.cos(a) * d, math.sin(a) * d; z = top(x, y); far = min([math.hypot(x - f['at'][0], y - f['at'][1]) for f in flowers] + [9]); score = z - .5 * min(far, 1)
            if best is None or score < best[0]:
                best = (score, x, y, z)
        _, x, y, z = best; flowers.append({'at': A(x, y, max(z + r.uniform(.13, .28), tall * r.uniform(.90, 1.24))), 'stage': stage, 'size': {'苞': .105, '半': .115, '盛': .125, '蓬': .115}[stage] * r.uniform(.92, 1.08), 'key': r.uniform(.02, .98), 'turn': r.uniform(0, TAU)})
    return leaves, flowers


def bend(a, m, b, n=4):
    """过三点的弯梗。"""
    return [a * (1 - t) ** 2 + (2 * m - (a + b) / 2) * 2 * t * (1 - t) + b * t * t for t in np.linspace(0, 1, n + 1)]


def lotus(plan, level):
    leaves, flowers = plan; t = Clump(9); shade = over(leaves); t.r = np.random.default_rng(3)
    for one in leaves:
        c, R = one['at'], one['R']; r = np.random.default_rng(int(one['key'] * 99991))
        if level == 2 and c[2] < .30 and one['key'] > .4:
            continue  # 远了，底下的小叶子看不见
        t.pad(one, level, shade)
        if c[2] > .1 and level < 2:
            foot = c + A(r.normal(0, .07), r.normal(0, .07), -c[2] - .10); knee = (foot + c) / 2 + A(r.normal(0, .025), r.normal(0, .025), 0); root = float(shade(foot[None] + A(0, 0, .2))[0])
            t.rod(bend(foot, knee, c - A(0, 0, .004)) if level == 0 else [foot, c], .0085, .0062, 5 if level == 0 else 3, one['key'], one['loose'], (.30, .62 + .38 * root))
    for one in flowers:
        c = one['at']; r = np.random.default_rng(int(one['key'] * 99991)); loose = .22 + .20 * c[2]
        t.flower(c, one['stage'], one['size'], one['key'], loose, level, one['turn'])
        if level < 2:
            foot = c + A(r.normal(0, .08), r.normal(0, .08), -c[2] - .10); t.rod(bend(foot, (foot + c) / 2 + A(r.normal(0, .03), r.normal(0, .03), 0), c + A(0, 0, .012)) if level == 0 else [foot, c], .0075, .0058, 5 if level == 0 else 3, one['key'], loose, (.25, .95))
    return t.pack()


# ---------- 牡丹丛 ----------
def spray(t, at, way, face, name, size, key, loose, tone, level, sag=.35):
    """一片带镂空的叶：顺长两三折往下弯，左右沿中线折起一点。"""
    x0, y0, x1, y1 = CELL[name]; way = unit(way); side = unit(np.cross(way, face)); up = np.cross(side, way); nu = 3 if level == 0 else 1; cols = (-1, 0, 1) if level == 0 else (-1, 1); V, U, N, T = [], [], [], []; p = np.asarray(at, float) - way * size * .02; w = way
    for i in range(nu + 1):
        k = i / nu
        for s in cols:
            V.append(p + side * s * size / 2 + up * abs(s) * size * .10); N.append(up - side * s * .25); U.append(((x0 + x1) / 2 + s * (x1 - x0) / 2, y0 + (y1 - y0) * k)); T.append(tone * (.78 + .22 * k))
        w = unit(w - A(0, 0, sag / nu)); up = unit(np.cross(side, w)); p = p + w * size / nu
    m = len(cols); F = [f for i in range(nu) for j in range(m - 1) for f in ((i * m + j, i * m + j + 1, (i + 1) * m + j + 1), (i * m + j, (i + 1) * m + j + 1, (i + 1) * m + j))]; t.put(V, N, U, F, np.array(T), loose, key, CUT)


def peony(seed, level, stems=11, tall=.86, wide=.52):
    """一丛牡丹，盛夏只有叶：十来根老枝从根上散开，叶子一片片往外斜着铺，外头密、里头空。"""
    r = np.random.default_rng(seed); t = Clump(seed); heart = A(0, 0, tall * .42)
    for i in range(stems):
        a = i / stems * TAU * 1.618 * 2 + r.normal(0, .2); lean = math.sqrt((i + .5) / stems); out = A(math.cos(a), math.sin(a), 0); high = tall * (1.0 - .34 * lean ** 2) * r.uniform(.84, 1.04); pts = np.array([out * .05 * r.uniform(.3, 1), out * wide * lean * .45 + A(0, 0, high * .42), out * wide * lean * .72 + A(0, 0, high * .70)]); key = r.uniform(.02, .98)
        if level < 2:
            t.rod(pts, .0095, .0055, 5 if level == 0 else 3, key, .16, (.42, .85), '老枝')
        n = (10, 7, 4)[level] if i else 9; rr = np.random.default_rng(seed * 100 + i)
        for k in range(n):
            f = (k + .5) / n; f = .30 + .70 * f; q = f * 2; j = min(1, int(q)); p = pts[j] + (pts[j + 1] - pts[j]) * (q - j); b = a + k * 2.4 + rr.normal(0, .3); o = unit(A(math.cos(b), math.sin(b), 0) + out * .75 * lean); rise = .25 + .75 * f ** 2 + rr.normal(0, .12); way = unit(o + A(0, 0, rise)); face = unit(A(0, 0, 1) - way * way[2] + rr.normal(0, .15, 3)); size = rr.uniform(.34, .43) * (1, 1.16, 1.45)[level] * (.86 if k == n - 1 else 1)
            tip = p + way * size * .6; deep = np.clip(np.linalg.norm((tip - heart) / A(wide + .12, wide + .12, tall * .62)), 0, 1) ** 1.6; spray(t, p, way, face, 'mudan1' if rr.random() < .5 else 'mudan2', size, rr.uniform(.02, .98), .22 + .20 * f, .30 + .70 * deep * (.65 + .35 * min(1, tip[2] / (tall * .7))), level, rr.uniform(.35, .75))
    return t.pack()


# 名字 → 三级。荷一到四：花苞、半开、盛开、莲蓬搭着来；荷五只有叶。
PLANS = {'荷一': patch(4, ('盛', '苞', '半')), '荷二': patch(15, ('半', '蓬')), '荷三': patch(26, ('盛', '苞'), tall=1.12), '荷四': patch(37, ('苞', '蓬'), 22), '荷五': patch(48, (), 23, tall=.92)}
KINDS = {**{name: (lambda level, plan=plan: lotus(plan, level)) for name, plan in PLANS.items()}, '牡丹一': lambda level: peony(3, level), '牡丹二': lambda level: peony(8, level, 9, .74, .46)}


def main(out=None):
    parts, size = {}, {}
    for name, make in KINDS.items():
        faces = []
        for level, tail in enumerate(('', '~mid', '~far')):
            a, i = make(level); parts[name + tail] = (a, i); faces.append(len(i) // 3); size.setdefault(name, round(float(np.hypot(a['position'][:, 0], a['position'][:, 2]).max()), 2))
        print(name, '半径', size[name], '高', round(float(parts[name][0]['position'][:, 1].max()), 2), '面', faces)
    write(Path(out) if out else ROOT / 'public/walk/plants/shapes.bin', parts, {'size': size})


if __name__ == '__main__':
    main(*sys.argv[1:2])
