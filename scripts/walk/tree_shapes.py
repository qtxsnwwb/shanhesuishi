"""长树：枝干按「抢阳光」的办法一节节长出来（树冠里撒满光点，最近的枝朝它长，长到了就去掉），
粗细按「分叉以后细枝的截面加起来等于粗枝」算，所以分叉和粗细都像真的。小枝头挂叶片（tree_leaves.py 拍的那些）。
普通 Python 就能跑，只要 numpy：python scripts/walk/tree_shapes.py [只做哪几样] → public/walk/trees/shapes.bin
每样写两份：细的，和「~mid」省面的；远处的贴片由网页进城时拿细的现拍。
叶片的 color：深浅、多能飘、随机数。树皮的 color：染色乘暗部，第四位 0 是松柏的皮，1 是阔叶树的皮，.75 是青桐那种光滑的皮。坐标 z 朝上算，写出去时转成 y 朝上。"""
import gzip
import json
import math
import struct
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
TAU = 2 * math.pi
A = lambda *v: np.array(v, float)


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


# 叶片贴图上每一格：左、下、右、上（贴图坐标，下边是 0），宽几米、高几米。和 tree_pack.py 的拼法一致。
W, H = 3072, 2560
def cell(col, row, w=512, h=512, x0=0):
    return (x0 + col * w + 3) / W, 1 - ((row + 1) * h - 1) / H, (x0 + (col + 1) * w - 3) / W, 1 - (row * h + 3) / H
CELLS = {}
for i, (name, size) in enumerate((('huai1', .62), ('huai2', .62), ('yu1', .50), ('yu2', .50), ('xing1', .52), ('xing2', .52), ('guo1', .52), ('guo2', .60), ('song1', .44), ('song2', .44), ('bai1', .42), ('bai2', .42), ('zhu1', .58), ('zhu2', .58), ('guan1', .42), ('guan2', .42), ('wu1', .95), ('wu2', .95))):
    CELLS[name] = (*cell(i % 4, i // 4), size, size)
for i in range(3):
    CELLS[f'liu{i + 1}'] = (*cell(i, 0, 170, 2048, 2048), .285, 3.4)
for i in range(4):
    CELLS[f'cao{i + 1}'] = (*cell(0, i, 512, 256, 2560), .72, .36)
CELLS['wei'] = (*cell(0, 1, 512, 1024, 2560), 1.2, 2.4)


class Tree:
    def __init__(self, name, seed, pine=False):
        self.name, self.r, self.pine = name, np.random.default_rng(seed), pine
        self.bark, self.cards, self.heart, self.reach = [], [], A(0, 0, 4), A(3, 3, 3); self.skin = 0. if pine else 1.

    # ---------- 枝干 ----------
    def grow(self, trunk, light, step=.24, see=1.9, kill=.50, lift=.10, times=140, droop=0.):
        """trunk 是先长好的主干（点）；light 是光点。返回节点、每节的上一节。"""
        P, up = [np.asarray(trunk[0], float)], [-1]
        for q in trunk[1:]:
            n = max(1, round(float(np.linalg.norm(np.asarray(q) - P[-1])) / step)); a = P[-1]
            for k in range(1, n + 1):
                up.append(len(P) - 1); P.append(a + (np.asarray(q, float) - a) * k / n)
        way = [unit(P[max(1, i)] - P[max(1, i) - 1]) for i in range(len(P))]; light = np.array(light, float); first = len(P); bare = max(1, int(len(P) * .72))
        for _ in range(times):
            if not len(light):
                break
            Q = np.array(P); d2 = ((light[:, None] - Q[None, bare:]) ** 2).sum(2); near = d2.argmin(1); far = np.sqrt(d2[np.arange(len(light)), near]); near = near + bare
            hit = far < see * (1 if _ < 60 else 1.4)
            if not hit.any():
                see *= 1.3
                if see > 8:
                    break
                continue
            pull = np.zeros((len(P), 3)); np.add.at(pull, near[hit], unit(light[hit] - Q[near[hit]])); new = 0
            for i in np.unique(near[hit]):
                w = unit(unit(pull[i]) + way[i] * .55 + self.r.normal(0, .16, 3) + A(0, 0, lift - droop * max(0, np.linalg.norm(Q[i][:2]) - 1)))
                p = Q[i] + w * step
                if ((np.array(P) - p) ** 2).sum(1).min() < (step * .45) ** 2:
                    continue
                P.append(p); up.append(int(i)); way.append(w); new += 1
            Q = np.array(P); light = light[np.sqrt(((light[:, None] - Q[None]) ** 2).sum(2)).min(1) > kill]
            if not new:
                break
        return np.array(P), np.array(up), first

    def radii(self, up, tip=.006, base=.3, power=2.35, first=0):
        n = len(up); kids = [[] for _ in range(n)]
        for i in range(1, n):
            kids[up[i]].append(i)
        r = np.zeros(n)
        for i in range(n - 1, -1, -1):  # 后长的一定在后头
            r[i] = max(tip, sum(r[k] ** power for k in kids[i]) ** (1 / power)) + .0006
        k = math.log(base / tip) / math.log(r[0] / tip)
        return tip * (r / tip) ** k, kids

    def limbs(self, P, up, R, kids, col, least=.0, sides=(10, 7, 5, 4, 3), flare=.7, bump=.05, drop=.02):
        """顺着最粗的一路连成一根根管子。least 以下的细枝不画。"""
        chains, todo = [], [(0, -1)]
        while todo:
            i, mum = todo.pop(); line = [mum] if mum >= 0 else []
            while True:
                line.append(i); ks = sorted(kids[i], key=lambda k: -R[k]); todo += [(k, i) for k in ks[1:] if R[k] >= least]
                if not ks or R[ks[0]] < least:
                    break
                i = ks[0]
            if len(line) > 1:
                chains.append(line)
        for line in chains:
            pts = P[line]; rad = R[line].copy()
            if line[0] != 0:
                rad[0] = min(rad[0] * .8, rad[1] * 1.12)
            keep = [0]  # 直的地方少留几节
            for k in range(1, len(line) - 1):
                a, b = pts[k] - pts[keep[-1]], pts[k + 1] - pts[k]
                if np.linalg.norm(np.cross(unit(a), unit(b))) * np.linalg.norm(a) > .10 + drop * 2 or abs(rad[k] - rad[keep[-1]]) > .22 * rad[keep[-1]] or np.linalg.norm(a) > 1.1:
                    keep.append(k)
            keep.append(len(line) - 1); big = rad[min(1, len(rad) - 1)]; n = sides[0] if big > .15 else sides[1] if big > .07 else sides[2] if big > .032 else sides[3] if big > .014 else sides[4]
            self.tube(pts[keep], rad[keep], n, col, flare if line[0] == 0 else 0, bump if big > .07 else 0)

    def tube(self, pts, rad, n, col, flare=0., bump=0., soft=True):
        pts, rad = np.asarray(pts, float), np.asarray(rad, float)
        if flare:  # 主干用曲线细分一遍，根部张开
            t = np.linspace(0, len(pts) - 1, len(pts) * 2 - 1); pts = np.stack([np.interp(t, np.arange(len(rad)), pts[:, k]) for k in range(3)], 1); rad = np.interp(t, np.arange(len(rad)), rad)
            low = [i for i in range(len(pts)) if pts[i][2] < 1.0]
            extra = [z for z in (.12, .30, .55) if all(abs(pts[i][2] - z) > .07 for i in low)]
            for z in extra:
                k = int(np.searchsorted(pts[:, 2], z)); k = min(max(k, 1), len(pts) - 1); f = (z - pts[k - 1][2]) / max(1e-6, pts[k][2] - pts[k - 1][2]); pts = np.insert(pts, k, pts[k - 1] * (1 - f) + pts[k] * f, 0); rad = np.insert(rad, k, rad[k - 1] * (1 - f) + rad[k] * f)
        way = unit(np.gradient(pts, axis=0)); s = unit(np.cross(way[0], (0, 0, 1) if abs(way[0][2]) < .9 else (0, 1, 0))); V, N, U, C, F = [], [], [], [], []
        run, wrap, off, ph = self.r.random() * 3, max(1, round(float(rad[0]) * TAU / .55)) if rad[0] > .06 else max(.12, float(rad[0]) * TAU / .55), self.r.random(), self.r.uniform(0, 6, 4)
        for i in range(len(pts)):
            s = unit(s - way[i] * (s @ way[i])); o = np.cross(way[i], s)
            if i:
                run += np.linalg.norm(pts[i] - pts[i - 1]) / .9
            low = flare * math.exp(-max(0, pts[i][2]) / .24)
            for j in range(n + 1):
                a = j / n * TAU; d = s * math.cos(a) + o * math.sin(a); k = 1 + bump * (math.sin(a * 2 + ph[0] + run) + .7 * math.sin(a * 3 + ph[1] - run * 1.7)) + low * (.25 + .75 * max(0, math.cos(a * 2.5 + ph[2])) ** 1.4)
                V.append(pts[i] + d * rad[i] * k); N.append(d); U.append((off + j / n * wrap, run)); z = pts[i][2]
                C.append((*(np.asarray(col(z) if callable(col) else col) * (.62 + .38 * min(1, max(0, z) / .5)) * self.dim(pts[i])), self.skin))
        for i in range(len(pts) - 1):
            for j in range(n):
                a, b = i * (n + 1) + j, (i + 1) * (n + 1) + j; F += [(a, a + 1, b + 1), (a, b + 1, b)]
        self.bark.append(tuple(np.array(x, float) for x in (V, N, U, C)) + (np.array(F),))

    def dim(self, p):
        """树冠里头暗一些。"""
        d = np.linalg.norm((p - self.heart) / self.reach); return .55 + .45 * min(1, max(0, d))

    # ---------- 叶片 ----------
    def sprig(self, at, way, face, name, size=1., tone=1., loose=(.15, .6), dip=0., mix=.40, wide=1., lift=.35):
        """一片：根在 at，朝 way 长，正面朝 face。dip 是叶尖往下坠。中间折一道，免得侧看是一条线。"""
        x0, y0, x1, y1, w, h = CELLS[name]; way = unit(way); right = unit(np.cross(way, face)); up = np.cross(right, way); w, h = w * size * wide, h * size
        if self.r.random() < .5:
            x0, x1 = x1, x0
        at = np.asarray(at, float); rnd = self.r.random(); V, U, C = [], [], []
        for q, t in enumerate((0, 1)):
            for u in (0, 1):
                V.append(at - way * h * .04 + right * (u - .5) * w + way * t * h + A(0, 0, -dip * t * h)); U.append((x0 + (x1 - x0) * u, y0 + (y1 - y0) * t)); C.append((tone * (.80 + .20 * t), loose[q], rnd, 1.))
        self.put(np.array(V), up, U, C, [(0, 1, 3), (0, 3, 2)], mix, lift)

    def put(self, V, face, U, C, F, mix, lift):
        """朝向：大半按树冠的球面，小半按这片自己的，整棵有体积，近看又有明暗碎片。"""
        round_ = unit((V - self.heart) / self.reach + A(0, 0, lift)); own = face if (face @ round_.mean(0)) > 0 else -face
        self.cards.append((V, unit(round_ * (1 - mix) + own * mix), np.array(U, float), np.clip(np.array(C, float), 0, 1), np.array(F), V.mean(0)))

    def strand(self, at, out, long, name, wide=1., tone=1., segs=3, spread=.22):
        """一挂柳条：先朝外弹一点，再直直垂下来；叶尖在贴图底下，短的就从半截截起。"""
        x0, y0, x1, y1, w, h = CELLS[name]; out = unit(np.asarray(out, float) * (1, 1, 0)); side = A(-out[1], out[0], 0); turn = self.r.uniform(-.9, .9); side = unit(side * math.cos(turn) + out * math.sin(turn)); w = w * wide; rnd = self.r.random()
        if self.r.random() < .5:
            x0, x1 = x1, x0
        V, U, C, F = [], [], [], []
        if long > h:  # 比贴图还长的，上面先接一截
            p0 = np.asarray(at, float) + out * spread; rest = long - h * .97; a0 = 1 - rest / h
            for z, v in ((0, 1), (rest, a0)):
                for u in (0, 1):
                    V.append(p0 * (1, 1, 0) + (np.asarray(at, float) + out * spread * (z > 0) - p0) * (1, 1, 0) + A(0, 0, at[2] - z) + side * (u - .5) * w); U.append((x0 + (x1 - x0) * u, y0 + (y1 - y0) * v)); C.append((tone * .85, .06 + .3 * z / long, rnd, 1.))
            F += [(0, 2, 3), (0, 3, 1)]; self.put(np.array(V), np.cross(side, A(0, 0, -1)), U, C, F, .30, .15); at = p0 * (1, 1, 0) + A(0, 0, at[2] - rest); long = h * .97; spread = 0; V, U, C, F = [], [], [], []
        for i in range(segs + 1):
            t = i / segs; p = np.asarray(at, float) + out * spread * (1 - (1 - t) ** 2.2) * min(1, long / 2) + A(0, 0, -t * long + (.08 + .22 * spread) * math.sin(t * math.pi) * (i > 0)); slim = .30 + .70 * min(1, t / .4)  # 根上细，往下才散开，冠顶不起一排齐头的带子
            for u in (0, 1):
                V.append(p + side * (u - .5) * w * slim); U.append((x0 + (x1 - x0) * u, y0 + (y1 - y0) * min(1, long / h) * (1 - t))); C.append((tone * (.80 + .22 * t), .06 + .94 * t ** 1.3, rnd, 1.))
            if i:
                a = i * 2; F += [(a - 2, a, a + 1), (a - 2, a + 1, a - 1)]
        self.put(np.array(V), np.cross(side, A(0, 0, -1)), U, C, F, .14, .15)

    def tone(self, p, deep=.42, vary=.07):
        q = (np.asarray(p) - self.heart) / self.reach; d = min(1, float(np.linalg.norm(q))); return float(np.clip(deep + (1 - deep) * d ** 1.4 + .10 * q[2] + self.r.normal(0, vary), .22, 1))

    def size_up(self, P):
        lo, hi = np.percentile(P, 3, 0), np.percentile(P, 97, 0); self.heart = (lo + hi) / 2; self.reach = np.maximum((hi - lo) / 2, .3)

    # ---------- 收 ----------
    def pack(self, thin=None):
        """thin = (留几成, 放大几倍)：省面的。"""
        out = {}; cards = self.cards
        if thin:
            keep, grow = thin; rng = np.random.default_rng(5); C = np.array([c[5] for c in cards]); n = max(6, int(len(cards) * keep)); pick = [int(rng.integers(len(cards)))]; d = ((C - C[pick[0]]) ** 2).sum(1)
            for _ in range(n - 1):  # 一片片挑离已有的最远的，稀了也匀；外头的优先
                k = int((d * (1 + rng.random(len(d)) * .8)).argmax()); pick.append(k); d = np.minimum(d, ((C - C[k]) ** 2).sum(1))
            made = []
            for i in pick:
                V, N, U, K, F, mid = cards[i]; g = np.array([grow, grow, grow]) if len(V) == 4 else np.array([grow, grow, 1.]); made.append((mid + (V - mid) * g + (self.heart - mid) * .05 * (len(V) == 4), N, U, K, F, mid))
            cards = made
        for name, bits in (('bark', self.bark), ('leaf', cards)):
            V, N, U, C = (np.concatenate([b[k] for b in bits]) for k in range(4)); at = np.cumsum([0] + [len(b[0]) for b in bits]); F = np.concatenate([b[4] + at[i] for i, b in enumerate(bits)])
            turn = lambda q: np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1); out[name] = ({'position': turn(V), 'normal': turn(N), 'uv': U, 'color': C}, F.ravel())
        return out


def inside(r, n, lobes):
    """在几团椭球里撒光点，靠外皮的多。lobes: 每团（中心, 半径三个数）。"""
    size = np.array([np.prod(q[1]) for q in lobes]); out = []
    for k in r.choice(len(lobes), n, p=size / size.sum()):
        c, q = lobes[k]; v = unit(r.normal(0, 1, 3)) * r.random() ** .42; out.append(np.asarray(c) + v * np.asarray(q))
    return np.array(out)


def leafy(t, P, up, R, kids, names, size, count, thinner, face_up=.35, hang=0., dip=.06, loose=(.12, .55), out=.9, deep=.42, spread=1.):
    """细枝上挂小枝叶：枝头必挂，细枝上隔一节挂一片。"""
    r = t.r; spots = []
    for i in range(1, len(P)):
        if R[i] < thinner:
            w = unit(P[i] - P[up[i]]); spots.append((i, w, 1. if not kids[i] else .55))
    t.size_up(np.array([P[i] for i, _, _ in spots])); weight = np.array([k for *_, k in spots]); ids = [i for i, (*_, k) in enumerate(spots) if k == 1.]; rest = count - len(ids)
    ids = (ids if rest >= 0 else list(r.choice(ids, count, False))) + (list(r.choice(len(spots), rest, True, weight / weight.sum())) if rest > 0 else [])
    for q in ids:
        i, w, _ = spots[q]; p = P[i] - (P[i] - P[up[i]]) * r.random() * .8; o = unit((p - t.heart) / t.reach)
        way = unit(w * .55 + o * out * .55 + r.normal(0, .55 * spread, 3) + A(0, 0, -hang)); face = unit(r.normal(0, .75, 3) + o * .45 + A(0, 0, face_up)); s = size * r.uniform(.78, 1.22)
        t.sprig(p, way, face, names[int(r.integers(len(names)))], s, t.tone(p + way * .2, deep), loose, dip)


# ---------- 各种树 ----------
def broad(name, seed, high, wide, fork, lobes, base, names, col, count=820, size=1.0, squash=.8, rise=.0, lean=.25, lift=.12, hang=.12, thinner=.013, dots=900, deep=.42, core=True, step=.24):
    """阔叶树：主干分杈，几团树冠之间留着空当。"""
    t = Tree(name, seed); r = t.r; off = np.clip(r.normal(0, lean, 2), -.24, .24); top = A(off[0], off[1], fork); mid = (high + fork) / 2; half = (high - fork) / 2; blobs = []
    for i in range(lobes):  # 高低错开着绕一圈，每团大小不一
        a = i * 2.39996 + r.uniform(-.35, .35) + seed; k = (i + .5) / lobes; z = mid - half * .58 + half * 1.33 * k * r.uniform(.85, 1.1) + rise * half * .2; d = wide * (.70 - .52 * k ** 1.7) * r.uniform(.82, 1.12); q = wide * r.uniform(.34, .48); blobs.append((A(math.cos(a) * d + off[0], math.sin(a) * d + off[1], z), A(q, q, q * squash)))
    if core:
        blobs.append((A(off[0], off[1], high - half * .45), A(wide * .42, wide * .42, half * .42)))
    trunk = [(0, 0, -.12), (off[0] * .1 + r.normal(0, .03), off[1] * .15, fork * .35), (off[0] * .6 + r.normal(0, .06), off[1] * .5 + r.normal(0, .05), fork * .7), top]
    P, up, first = t.grow(trunk, inside(r, dots, blobs), step, wide * .75, .42, lift); R, kids = t.radii(up, .0055, base); t.size_up(P[first:]); t.limbs(P, up, R, kids, col); leafy(t, P, up, R, kids, names, size, count, thinner, hang=hang, deep=deep); return t, (P, up, R, kids, col)


def wutong(name, seed, high, wide, bare, leaders=1, count=640):
    """梧桐（青桐）：主干笔直、皮青绿光滑，枝一轮一轮地分，叶大，一层层摊开，层间漏天光。leaders 大于一是矮些、分成几股往上的那种。"""
    t = Tree(name, seed); t.skin = .75; r = t.r; tilt = r.normal(0, .05, 2); line = lambda z: A(tilt[0] * z * .3 + .04 * math.sin(z * .9), tilt[1] * z * .3 + .04 * math.sin(z * .7 + 1), z); blobs = []; tiers = 5 if leaders == 1 else 4
    for i in range(tiers):  # 一轮四五枝
        k = i / (tiers - 1); z = bare + .5 + (high - bare - 1.3) * k; n = 5 if i < tiers - 1 else 3; d = wide * (.78 - .50 * k ** 1.5) * (.86 if i == 0 and leaders == 1 else 1)
        for j in range(n):
            a = j / n * TAU + i * .7 + r.uniform(-.25, .25); e = d * r.uniform(.80, 1.12); q = wide * r.uniform(.32, .42); blobs.append((line(z) * (1, 1, 0) + A(math.cos(a) * e, math.sin(a) * e, z + .28 * e + r.uniform(-.15, .15)), A(q, q, q * .62)))
    blobs.append((line(high - .6), A(wide * .34, wide * .34, .5))); trunk = [A(0, 0, -.12)] + [line(z) for z in ((.6, high * .22, high * .42, high * .62, high * .80) if leaders == 1 else (.6, bare * .55, bare))]; col = lambda z: A(.60, .64, .40) + A(-.10, .02, -.08) * min(1, max(0, z) / high)
    P, up, first = t.grow(trunk, inside(r, 620, blobs), .26, wide * .8, .50, .20); R, kids = t.radii(up, .0085, .185 if leaders == 1 else .20, 2.3); t.size_up(P[first:]); t.limbs(P, up, R, kids, col, flare=.32, bump=.018); leafy(t, P, up, R, kids, ('wu1', 'wu2'), 1.0, count, .020, .75, .02, .05, (.10, .42), 1.0, .42); return t, (P, up, R, kids, col)


def willow(name, seed, high=7.4, wide=3.3, lean=(.2, .1), water=False):
    """柳：干粗、有些歪，枝往上再往外弯，长条直垂。water 是斜在水边的那种，靠水一侧的条子垂过岸沿。"""
    t = Tree(name, seed); r = t.r; fork = 2.3; off = A(*lean); top = A(off[0], off[1], fork); blobs = []
    for i in range(9):
        a = i * 2.39996 + r.uniform(-.3, .3); k = i / 8; d = wide * (.74 - .60 * k) * r.uniform(.85, 1.1); q = wide * r.uniform(.28, .38); blobs.append((A(math.cos(a) * d + off[0] * 1.6, math.sin(a) * d + off[1] * 1.6, high * (.66 + .24 * k) + r.uniform(-.2, .2)), A(q, q, q * .62)))
    trunk = [(0, 0, -.15), (off[0] * .18 + .05, off[1] * .1, .55), (off[0] * .55 - .05, off[1] * .7, 1.45), top]
    col = A(.80, .74, .66); P, up, first = t.grow(trunk, inside(r, 520, blobs), .26, 2.4, .55, .22); R, kids = t.radii(up, .007, .32, 2.3); t.size_up(P[first:]); t.heart = t.heart - A(0, 0, 1.1); t.reach = t.reach + A(.3, .3, 1.3); t.limbs(P, up, R, kids, col, .0075, bump=.08)
    ids = [i for i in range(first, len(P)) if R[i] < .034]; tips = [i for i in ids if not kids[i]]; pick = tips + list(r.choice(ids, max(0, 230 - len(tips)), True)); pick = pick[:230]; ph = r.uniform(0, 6, 2)
    for i in pick:
        p = P[i] + r.normal(0, .06, 3); o = p - t.heart; o[2] = 0; o = unit(o + r.normal(0, .5, 3) * (1, 1, 0)); side = float(np.linalg.norm((p - top)[:2])) / wide
        floor = r.uniform(.5, 2.4) if r.random() < .5 else r.uniform(2., 4.2)
        if water and p[0] > .5:
            floor = r.uniform(-1.9, -.3) if r.random() < .36 else r.uniform(-.2, 3.4)
        turn = math.atan2(o[1], o[0]); floor += .75 * math.sin(turn * 3 + ph[0]) + .45 * math.sin(turn * 8 + ph[1])  # 一绺长一绺短，绺间露出主枝
        if math.sin(turn * 5 + ph[1]) > .62 and p[2] < high * .86 and r.random() < .75:
            continue
        long = float(np.clip(p[2] - floor, .7, 6.4 if water and p[0] > .5 else 3.35 if r.random() < .8 else 2.2) * (.70 + .30 * min(1, side + .3)))
        t.strand(p + (0, 0, .04), o, long, f'liu{1 + int(r.integers(3))}', r.uniform(.85, 1.35), t.tone(p + (0, 0, -.6), .50, .05), 4, r.uniform(.35, .95) if p[2] > high * .70 else r.uniform(.15, .50))  # 冠顶的先朝外拱出去再垂
    for i in r.choice(ids, 70, True):  # 冠顶上短短的枝叶，免得露出光秃的枝
        p = P[i]; o = unit((p - t.heart) / t.reach); t.strand(p + (0, 0, .22), o + r.normal(0, .6, 3), r.uniform(.6, 1.1), f'liu{1 + int(r.integers(3))}', 1.3, t.tone(p, .55), 3, .75)
    return t, (P, up, R, kids, col)


def pine(name, seed, high=8.2, wide=2.9, old=.5):
    """油松：干弯，枝平着伸出去、梢头往上翘；一团团针叶高低错开，有厚有薄，顶上平缓。"""
    t = Tree(name, seed, True); r = t.r; bow = r.normal(0, .30 + .25 * old, 2); line = lambda z: A(bow[0] * math.sin(z / high * 3.0) + .05 * math.sin(z * 2.1), bow[1] * math.sin(z / high * 2.3 + .3) - bow[1] * math.sin(.3), z); blobs = []; low = .30 + .10 * old; n = 13
    for i in range(n):
        k = i / (n - 1); z = high * (low + (.90 - low) * k ** .92) + r.uniform(-.22, .22); a = i * 2.39996 + r.uniform(-.5, .5); d = wide * (.88 - .58 * k ** 1.5) * r.uniform(.62, 1.08); q = wide * r.uniform(.24, .37) * (1.08 - .22 * k); blobs.append((line(z) * (1, 1, 0) + A(math.cos(a) * d, math.sin(a) * d, z + .12 * d), A(q * 1.15, q * 1.15, q * r.uniform(.42, .62))))
        if i % 2:
            b = a + r.uniform(-.6, .6); blobs.append((line(z) * (1, 1, 0) + A(math.cos(b) * d * .5, math.sin(b) * d * .5, z + r.uniform(.1, .35)), A(q * .8, q * .8, q * .42)))
    blobs.append((line(high * .95), A(wide * .30, wide * .30, high * .06))); trunk = [line(z) if z > 0 else A(0, 0, -.12) for z in (-.1, .5, high * .2, high * .38, high * .55, high * .72, high * .88)]
    light = inside(r, 760, blobs); P, up, first = t.grow(trunk, light, .23, 1.9, .40, .02); R, kids = t.radii(up, .0075, .22, 2.2); t.size_up(P[first:]); col = lambda z: A(.95, .80, .70) * (1 - min(1, max(0, z / high - .25) * 1.8)) + A(1.25, .78, .52) * min(1, max(0, z / high - .25) * 1.8); t.limbs(P, up, R, kids, col, flare=.55)
    ids = [i for i in range(first, len(P)) if R[i] < .020]; tips = [i for i in ids if not kids[i]]; pick = (tips + list(r.choice(ids, max(0, 1500 - len(tips)), True)))[:1500]
    for i in pick:
        p = P[i] - (P[i] - P[up[i]]) * r.random() * .9; w = unit(P[i] - P[up[i]]); c = min(blobs, key=lambda q: float((((p - q[0]) / q[1]) ** 2).sum())); o = unit((p - c[0]) / c[1] * (1, 1, .6)); way = unit(w * .4 + o * .45 + r.normal(0, .38, 3) + A(0, 0, .62)); face = unit(r.normal(0, 1, 3) + o * .4)
        high_ = float((p - c[0])[2] / c[1][2]); tone = float(np.clip(.60 + .24 * high_ + .14 * min(1, np.linalg.norm((p - t.heart) / t.reach)) + r.normal(0, .06), .26, 1)); heart, reach = t.heart, t.reach; t.heart, t.reach = heart * .45 + c[0] * .55, reach * .3 + c[1] * .9
        t.sprig(p, way, face, f'song{1 + int(r.integers(2))}', r.uniform(.74, 1.12), tone, (.05, .22), 0, .32, 1.05, .45); t.heart, t.reach = heart, reach
    return t, (P, up, R, kids, col)


def cypress(name, seed, high=8.8, wide=1.45, bare=1.2, rough=.2):
    """柏：枝紧贴着干往上长，一片片像火苗。rough 越大越老，树冠缺一块、歪一点。"""
    t = Tree(name, seed, True); r = t.r; bow = r.normal(0, .10 + .35 * rough, 2); line = lambda z: A(bow[0] * math.sin(z / high * 2.8), bow[1] * math.sin(z / high * 2.1), z); blobs = []; n = 15
    for i in range(n):
        k = i / (n - 1); z = bare + .5 + (high - bare - .9) * k; a = i * 2.39996 + r.uniform(-.4, .4); shape = math.sin(math.pi * min(1, (.20 + .80 * k) ** .75)) ** .7 if rough > .5 else (1 - k) ** .62 * .9 + .12; d = wide * shape * .62 * r.uniform(1 - rough * .6, 1 + rough * .5); q = wide * (.26 + .22 * shape) * r.uniform(.85, 1.15); blobs.append((line(z) * (1, 1, 0) + A(math.cos(a) * d, math.sin(a) * d, z), A(q, q, q * 1.75)))
    trunk = [line(z) if z > 0 else A(0, 0, -.12) for z in (-.1, .5, high * .25, high * .5, high * .72, high * .9)]
    P, up, first = t.grow(trunk, inside(r, 620, blobs), .24, 1.3, .36, .55); R, kids = t.radii(up, .007, .25, 2.2); t.size_up(P[first:]); col = A(.92, .86, .80); t.limbs(P, up, R, kids, col, flare=.8, bump=.09)
    ids = [i for i in range(first, len(P)) if R[i] < .02]; tips = [i for i in ids if not kids[i]]; pick = (tips + list(r.choice(ids, max(0, 1050 - len(tips)), True)))[:1050]
    for i in pick:
        p = P[i] - (P[i] - P[up[i]]) * r.random(); axis = line(p[2]); o = unit((p - axis) * (1, 1, 0) + r.normal(0, .1, 3)); way = unit(A(0, 0, 1.0) + o * r.uniform(.12, .75) + r.normal(0, .20, 3)); face = unit(o * .5 + r.normal(0, .9, 3)); d = min(1, float(np.linalg.norm((p - axis)[:2])) / (wide * .8)); c = t.heart.copy(); reach = t.reach; t.heart = axis + (0, 0, -.6); t.reach = A(wide, wide, 1.6)
        t.sprig(p - way * .1, way, face, f'bai{1 + int(r.integers(2))}', r.uniform(.84, 1.28), float(np.clip(.42 + .46 * d + .10 * p[2] / high + r.normal(0, .07), .24, 1)), (.03, .20), 0, .35, .95, .25); t.heart, t.reach = c, reach
    for k in range(7):
        a = k * .9; t.sprig(line(high * .88) + A(math.cos(a), math.sin(a), 0) * .06, (math.cos(a) * .25, math.sin(a) * .25, 1), (math.sin(a), -math.cos(a), .2), 'bai1', 1.25, .95, (.05, .25))
    return t, (P, up, R, kids, col)


def bamboo(name, seed, culms, high):
    t = Tree(name, seed); r = t.r; spots = []; t.heart, t.reach = A(0, 0, high * .60), A(1.5, 1.5, high * .5); t.poles = []
    for i in range(culms):
        a, d = r.uniform(0, TAU), 1.0 * math.sqrt(r.random()); foot = A(math.cos(a) * d, math.sin(a) * d, -.06); h = high * r.uniform(.70, 1.06); b = a + r.uniform(-.9, .9); bend = r.uniform(.10, .30) * h * .55; z = np.linspace(0, 1, 7); pts = np.stack([foot[0] * (1 + .15 * z) + math.cos(b) * bend * z ** 2.6, foot[1] * (1 + .15 * z) + math.sin(b) * bend * z ** 2.6, foot[2] + h * (z - .10 * z ** 4)], 1); col = (A(.38, .50, .16), A(.46, .56, .20), A(.58, .56, .26))[int(r.integers(3))] * r.uniform(.85, 1.1); t.poles.append((pts, col)); t.tube(pts, np.linspace(.030, .005, 7), 5, col)
        for k in range(17):
            v = .30 + .70 * (k + r.random()) / 17; x = v * 6; j = min(5, int(x)); p = pts[j] + (pts[j + 1] - pts[j]) * (x - j); c = r.uniform(0, TAU); o = A(math.cos(c), math.sin(c), 0); way = unit(o * r.uniform(.6, 1.2) + A(0, 0, r.uniform(-.5, .5))); spots.append((p + way * r.uniform(0, .25) * (1.15 - v), way, o, v))
    for p, way, o, v in spots:
        # 竹叶的贴图是从上往下垂的：根在上边，所以朝下摆
        t.sprig(p + way * .25 + (0, 0, .10), unit(-way * .62 + A(0, 0, .78)), unit(o + r.normal(0, .5, 3)), f'zhu{1 + int(r.integers(2))}', r.uniform(.95, 1.4), t.tone(p, .48), (.55, .22), 0, .35)
    return t, None


def bush(name, seed, high, wide, names, size, count=95, stems=7):
    t = Tree(name, seed); r = t.r; t.heart, t.reach = A(0, 0, high * .35), A(wide, wide, high * .65)
    for i in range(stems):
        a = i * TAU / stems + r.uniform(-.4, .4); o = A(math.cos(a), math.sin(a), 0); h = high * r.uniform(.62, 1.); z = np.linspace(0, 1, 4)[:, None]; pts = o * .05 + o * wide * r.uniform(.35, .8) * z ** 1.3 + A(0, 0, 1) * (h * z ** .85 - .03) + r.normal(0, .02, (4, 3)); t.tube(pts, [.013, .010, .007, .004], 3, A(.62, .52, .44))
        for k in range(count // stems):
            v = r.uniform(.15, 1.0); x = v * 3; j = min(2, int(x)); p = pts[j] + (pts[j + 1] - pts[j]) * (x - j) + r.normal(0, .06, 3); way = unit(o * r.uniform(-.2, 1.) + r.normal(0, .5, 3) + A(0, 0, .55)); p[2] = max(p[2], .02); t.sprig(p, way, unit(r.normal(0, .8, 3) + o * .3 + A(0, 0, .4)), names[int(r.integers(len(names)))], size * r.uniform(.8, 1.25), float(np.clip(.40 + .55 * p[2] / high + r.normal(0, .07), .25, 1)), (.10, .35))
    return t, None


def mulberry(name, seed):
    """桑：年年剪枝，矮矮一截粗干，顶上攥成拳头，发一蓬直枝。"""
    t = Tree(name, seed); r = t.r; t.heart, t.reach = A(0, 0, 1.55), A(1.2, 1.2, 1.1); col = A(.86, .78, .66); t.tube([(0, 0, -.1), (.04, .02, .4), (.02, .06, .95)], [.15, .125, .15], 8, col, .5, .08)
    for i in range(5):
        a = i / 5 * TAU + r.uniform(-.3, .3); end = A(math.cos(a) * .45, math.sin(a) * .45, 1.42 + r.uniform(-.1, .12)); t.tube([(.02, .06, .85), (math.cos(a) * .22, math.sin(a) * .22, 1.2), end], [.085, .062, .070], 5, col, 0, .1)
        for j in range(5):
            b = a + r.uniform(-1.1, 1.1); long = r.uniform(.75, 1.30); d = unit(A(math.cos(b) * .55, math.sin(b) * .55, 1)); pts = np.array([end + d * long * z + A(math.cos(b), math.sin(b), 0) * .16 * z * z for z in np.linspace(0, 1, 4)]); t.tube(pts, [.016, .012, .009, .005], 3, A(.80, .66, .50))
            for k in range(7):
                v = .12 + .88 * k / 6; x = v * 3; q = min(2, int(x)); p = pts[q] + (pts[q + 1] - pts[q]) * (x - q); c = r.uniform(0, TAU); t.sprig(p, unit(A(math.cos(c), math.sin(c), .55 if k < 6 else 2)), unit(r.normal(0, .5, 3) + A(0, 0, 1)), 'guo2', r.uniform(.62, .88), t.tone(p, .45), (.18, .5), .08)
    return t, None


GREY, DUSK, PALE, RED = A(.74, .68, .60), A(.62, .55, .48), A(.92, .88, .80), A(.60, .44, .36)
HUAI, YU, XING, GUO = ('huai1', 'huai2'), ('yu1', 'yu2'), ('xing1', 'xing2'), ('guo1',)
KINDS = {
    'huai1': lambda n: broad(n, 3, 7.7, 4.0, 2.1, 11, .25, HUAI, GREY, 900, 1.16), 'huai2': lambda n: broad(n, 14, 7.1, 4.2, 1.9, 10, .27, HUAI, DUSK, 900, 1.16, lean=.28), 'huai3': lambda n: broad(n, 27, 8.6, 3.7, 2.4, 12, .25, HUAI, GREY, 900, 1.16, squash=.9),
    'yu1': lambda n: broad(n, 5, 8.3, 3.5, 2.1, 11, .245, YU, DUSK, 940, 1.15, .95, .3, lift=.28, hang=.22), 'yu2': lambda n: broad(n, 18, 7.6, 3.8, 1.9, 10, .25, YU, GREY, 940, 1.15, .85, .2, .35, .22, .22), 'yu3': lambda n: broad(n, 33, 9.0, 3.3, 2.4, 12, .25, YU, DUSK, 940, 1.15, 1.05, .3, .2, .3, .2),
    'xing1': lambda n: broad(n, 7, 9.6, 2.5, 2.0, 14, .24, XING, PALE, 900, 1.05, 1.0, 0, .08, .30, .05), 'xing2': lambda n: broad(n, 21, 8.6, 2.8, 1.8, 12, .25, XING, PALE, 900, 1.05, .9, 0, .12, .28, .05), 'xing3': lambda n: broad(n, 40, 10.4, 2.6, 2.3, 15, .26, XING, PALE, 900, 1.05, 1.0, 0, .1, .30, .05),
    'wu1': lambda n: wutong(n, 9, 10.6, 2.9, 3.3), 'wu2': lambda n: wutong(n, 26, 8.4, 3.5, 2.5, 3, 660),
    'liu1': lambda n: willow(n, 5), 'liu2': lambda n: willow(n, 23, 6.8, 3.1, (-.45, .25)), 'liu3': lambda n: willow(n, 37, 7.1, 3.5, (1.05, .10), True),
    'song1': lambda n: pine(n, 7), 'song2': lambda n: pine(n, 29, 7.2, 3.3, .9), 'song3': lambda n: pine(n, 41, 9.2, 2.6, .2),
    'bai1': lambda n: cypress(n, 8), 'bai2': lambda n: cypress(n, 19, 8.0, 1.9, 2.0, .8), 'bai3': lambda n: cypress(n, 31, 9.4, 1.6, 1.6, .5),
    'guo1': lambda n: broad(n, 11, 3.7, 1.75, .95, 7, .12, GUO, RED, 330, .92, .8, 0, .15, .2, .1, .011, 420, step=.17), 'guo2': lambda n: broad(n, 24, 3.2, 1.9, .75, 6, .13, GUO, RED, 330, .92, .8, 0, .2, .2, .1, .011, 420, step=.17), 'guo3': lambda n: broad(n, 39, 4.2, 1.6, 1.15, 7, .12, GUO, RED, 330, .92, .9, 0, .15, .22, .1, .011, 420, step=.17),
    'sang1': lambda n: mulberry(n, 33), 'sang2': lambda n: mulberry(n, 34), 'sang3': lambda n: mulberry(n, 57),
    'zhu1': lambda n: bamboo(n, 31, 17, 6.2), 'zhu2': lambda n: bamboo(n, 32, 13, 5.0), 'zhu3': lambda n: bamboo(n, 45, 20, 6.9),
    'guan1': lambda n: bush(n, 31, 1.15, .62, ('guan1',), .95), 'guan2': lambda n: bush(n, 37, .80, .75, ('guan1', 'guan2'), .9), 'guan3': lambda n: bush(n, 43, 1.45, .70, ('guan2',), 1.05, 110),
}


def middle(name, t, grown):
    """省面的那份：粗枝重做一遍（边少、节少、细枝不要），叶片少而大。"""
    far = Tree(name, 1, t.pine); far.heart, far.reach, far.cards, far.skin = t.heart, t.reach, t.cards, t.skin
    if grown:
        P, up, R, kids, col = grown; far.limbs(P, up, R, kids, col, .020 if R[0] > .2 else .012, (6, 4, 3, 3, 3), .5, 0, .09)
    elif hasattr(t, 'poles'):
        for pts, col in t.poles:
            far.tube(pts[[0, 3, 6]], [.034, .024, .008], 3, col)
    else:
        far.bark = t.bark if name.startswith('guan') else t.bark[:6]
    kind = name[:-1]; thin = {'liu': (.74, .98), 'song': (.46, 1.42), 'bai': (.56, 1.24), 'zhu': (.42, 1.45), 'guan': (.40, 1.5), 'guo': (.42, 1.5), 'sang': (.5, 1.38), 'wu': (.55, 1.28)}.get(kind, (.50, 1.34))
    return far.pack(thin)


def snap(v, lo, size, step):
    return np.round((v - lo) / size * 65535 / step) * step


def write(path, parts, extra):
    """和 blender/kit.py 的 write 同一种格式。低位抹成零，压得更小。"""
    head, body, at = {'parts': {}, **extra}, [], 0

    def push(a):
        nonlocal at
        raw = a.tobytes(); raw += b'\0' * (-len(raw) % 4); body.append(raw); here = at; at += len(raw); return here
    for name, (a, index) in parts.items():
        item = {'n': len(a['position']), 'i': len(index), 'at': {}}
        for key in ('position', 'uv'):
            v = a[key]; lo, size = v.min(0), np.maximum(np.ptp(v, axis=0), 1e-6); q = np.clip(snap(v, lo, size, 16 if key == 'position' else 8), 0, 65535); item['at'][key] = [push(q.astype('<u2')), [round(float(x), 6) for x in lo], [round(float(x), 6) for x in size]]
        n = np.round(np.clip(unit(a['normal']), -1, 1) * 31) * 4; item['at']['normal'] = [push(np.concatenate([n, np.zeros((len(n), 1))], 1).clip(-127, 127).astype('i1'))]; item['at']['color'] = [push((np.round(np.clip(a['color'], 0, 1) * 63) * 4.047).clip(0, 255).astype('u1'))]; item['index'] = push(np.asarray(index).astype('<u2' if item['n'] < 65536 else '<u4')); head['parts'][name] = item
    text = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4); raw = struct.pack('<I', len(text)) + text + b''.join(body); path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(gzip.compress(raw, 9, mtime=0)); print('写出', path.name, len(raw) // 1024, 'KB 压成', path.stat().st_size // 1024, 'KB')


def main(only):
    parts, size = {}, {}
    for name, make in KINDS.items():
        if only and not name.startswith(only):
            continue
        t, grown = make(name); fine = t.pack(); mid = middle(name, t, grown); V = fine['leaf'][0]['position']; flat = np.hypot(V[:, 0], V[:, 2]); size[name] = {'high': round(float(V[:, 1].max()), 2), 'low': round(min(0., float(V[:, 1].min())), 2), 'wide': round(float(flat.max()), 2)}
        for paint, (a, i) in fine.items():
            parts[f'{name}|{paint}'] = (a, i)
        for paint, (a, i) in mid.items():
            parts[f'{name}~mid|{paint}'] = (a, i)
        print(name, size[name], {k: len(i) // 3 for k, (_, i) in fine.items()}, {k: len(i) // 3 for k, (_, i) in mid.items()}, flush=True)
    write(Path(sys.argv[2]) if only and len(sys.argv) > 2 else ROOT / 'public/walk/trees/shapes.bin', parts, {'size': size, 'cells': {k: [round(x, 5) for x in v] for k, v in CELLS.items()}})


if __name__ == '__main__':
    main(tuple(sys.argv[1].split(',')) if len(sys.argv) > 1 else ())
