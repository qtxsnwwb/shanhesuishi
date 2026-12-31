"""捏石头的工具：细模用体素捏（每边一厘米左右），减成简模，细处烘进贴图；减完逐项查破口、飞片、翻面。
太湖石、青石两种的样子写在 stones_taihu.py、stones_qing.py。"""
import math

import bmesh
import bpy
import numpy as np
import openvdb
from mathutils.bvhtree import BVHTree

import kit
from kit import noise, smin, st


def flood(grid, seed):
    """从一个点出发，在 grid 为真的地方漫开。"""
    tag = np.zeros(grid.shape, bool)
    tag[tuple(seed)] = True
    while True:  # 顺着六个方向，每轮沿轴一扫到底
        was = tag.sum()
        for ax in range(3):
            for way in (1, -1):
                t, g = np.moveaxis(tag, ax, 0)[::way], np.moveaxis(grid, ax, 0)[::way]
                for i in range(1, len(t)):
                    t[i] |= t[i - 1] & g[i]
        if tag.sum() == was:
            return tag


class Rock:
    """一块空间。x、y、z 是揉歪了的坐标（形状自然不对称），X、Y、Z 是原来的。"""

    def __init__(self, low, high, step, bend=0., wave=1., seed=0):
        self.low, self.step = np.array(low, float), step
        n = [int(math.ceil((b - a) / step)) + 1 for a, b in zip(low, high)]
        self.X, self.Y, self.Z = np.meshgrid(*[a + np.arange(m, dtype='f4') * step for a, m in zip(low, n)], indexing='ij')
        self.d = np.full(n, 9., 'f4')
        self.bend = bend
        self.x, self.y, self.z = self.X, self.Y, self.Z
        if bend:
            self.x, self.y = self.X + self.soft(wave, seed + 1) * bend, self.Y + self.soft(wave, seed + 2) * bend
            self.z = self.Z + self.soft(wave, seed + 3) * bend * .6

    def soft(self, wave, seed, tall=1.):
        """起伏很缓的噪声：隔着算，再插满。"""
        hop = max(1, int(wave / self.step / 7))
        n = self.d.shape
        axes = [np.arange(0, m + hop, hop, dtype='f4') * self.step + a for a, m in zip(self.low, n)]
        g = np.stack(np.meshgrid(*axes, indexing='ij'), -1)
        v = noise(g.reshape(-1, 3) * (1, 1, 1 / tall), 1 / wave, seed).reshape(g.shape[:3]).astype('f4')
        for k, m in enumerate(n):
            t = np.arange(m) / hop
            i = t.astype(int)
            f = (t - i).astype('f4').reshape([-1 if j == k else 1 for j in range(3)])
            v = np.take(v, i, k) * (1 - f) + np.take(v, i + 1, k) * f
        return v

    def cut_box(self, lo, hi, more):
        lo = np.floor((np.asarray(lo, float) - more - self.bend - self.low) / self.step).astype(int)
        hi = np.ceil((np.asarray(hi, float) + more + self.bend - self.low) / self.step).astype(int) + 1
        return tuple(slice(max(0, a), max(0, b)) for a, b in zip(lo, hi))

    def mix(self, at, d, k, cut):
        if d.size:
            self.d[at] = -smin(-self.d[at], d, k) if cut else smin(self.d[at], d, k)

    def egg(self, c, r, k=0., cut=False, turn=None, power=2., rough=0., seed=0, wave=.5):
        """椭球；power 大于二就方一些；rough 是表面揉得多不匀。"""
        r = np.ones(3) * r
        at = self.cut_box(np.array(c) - r.max(), np.array(c) + r.max(), k + rough + self.step * 3)
        p = [a[at] - v for a, v in zip((self.x, self.y, self.z), c)]
        if p[0].size == 0:
            return
        if turn is not None:
            m = np.asarray(turn, 'f4')
            p = [m[0, i] * p[0] + m[1, i] * p[1] + m[2, i] * p[2] for i in range(3)]
        q = [np.abs(a / b) for a, b in zip(p, r)]
        k0 = np.maximum((q[0] ** power + q[1] ** power + q[2] ** power) ** (1 / power), 1e-4)
        d = (k0 - 1) * np.sqrt(sum(a * a for a in p)) / k0
        d = np.maximum(d, (k0 - 1) * r.min())  if power == 2 else d
        if rough:
            s = np.stack(p, -1)
            shape = s.shape[:3]
            d = d + (noise(s.reshape(-1, 3), 1 / wave, seed).reshape(shape) + .45 * noise(s.reshape(-1, 3), 2.3 / wave, seed + 3).reshape(shape)).astype('f4') * rough
        self.mix(at, d.astype('f4'), k, cut)

    def tube(self, pts, radii, k=.05, cut=False, fine=4, flat=(1, 1, 1)):
        """顺着一串点的管子，粗细随点变。"""
        pts, radii = kit.curve(pts, radii, fine) if fine else (np.asarray(pts, float), np.asarray(radii, float))
        d = np.full(self.d.shape, 9., 'f4')
        whole = self.cut_box(pts.min(0) - radii.max() * max(flat), pts.max(0) + radii.max() * max(flat), k + self.step * 3)
        for a, b, ra, rb in zip(pts[:-1], pts[1:], radii[:-1], radii[1:]):
            at = self.cut_box(np.minimum(a, b) - max(ra, rb) * max(flat), np.maximum(a, b) + max(ra, rb) * max(flat), k + self.step * 3)
            p = [q[at] - v for q, v in zip((self.x, self.y, self.z), a)]
            if p[0].size == 0:
                continue
            ab = b - a
            t = np.clip((p[0] * ab[0] + p[1] * ab[1] + p[2] * ab[2]) / max(1e-9, ab @ ab), 0, 1)
            d[at] = smin(d[at], (np.sqrt(sum(((q - v * t) / f) ** 2 for q, v, f in zip(p, ab, flat))) - (ra + (rb - ra) * t)).astype('f4'), .02)
        self.mix(whole, d[whole], k, cut)

    def column(self, rows, k=0., power=2.4):
        """一节一节的柱：每行是 高、中心 x、中心 y、半宽、半深、转多少。"""
        t = np.array(rows, float)
        z = self.z
        cx, cy, hx, hy, a = (np.interp(z, t[:, 0], t[:, i]).astype('f4') for i in range(1, 6))
        x, y = self.x - cx, self.y - cy
        c, s = np.cos(a), np.sin(a)
        x, y = x * c + y * s, y * c - x * s
        d = ((np.abs(x / hx) ** power + np.abs(y / hy) ** power) ** (1 / power) - 1) * np.minimum(hx, hy)
        d = np.maximum(d, np.maximum(z - t[-1, 0], t[0, 0] - z))
        self.d = smin(self.d, d.astype('f4'), k)

    def band(self, wide):
        """只在表面附近再加工，省时间。"""
        at = np.abs(self.d) < wide
        return at, np.stack([self.X[at], self.Y[at], self.Z[at]], -1).astype(float)

    def skin(self, rng, n, low=None):
        """表面上随便挑 n 个点和它们的朝向。"""
        at = np.argwhere(np.abs(self.d) < self.step * .7)
        at = at[(at > 1).all(1) & (at < np.array(self.d.shape) - 2).all(1)]
        if low is not None:
            at = at[at[:, 2] * self.step + self.low[2] > low]
        at = at[rng.integers(0, len(at), n)]
        i, j, k = at.T
        g = np.stack([self.d[i + 1, j, k] - self.d[i - 1, j, k], self.d[i, j + 1, k] - self.d[i, j - 1, k], self.d[i, j, k + 1] - self.d[i, j, k - 1]], -1)
        return at * self.step + self.low, g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)

    def pits(self, rng, n, small, big, deep=.55, k=.35, low=0., crowd=0, only=None):
        """小窝：大小悬殊，多数小；crowd 是聚成几堆。only(点, 朝向) 挑哪些地方要。"""
        p, w = self.skin(rng, n * 5, low)
        if crowd:
            hub = p[rng.integers(0, len(p), crowd)]
            near = np.linalg.norm(p[:, None] - hub[None], axis=2).min(1)
            keep = rng.random(len(p)) < np.exp(-(near / .28) ** 2) + .10
            p, w = p[keep], w[keep]
        if only is not None:
            keep = only(p, w)
            p, w = p[keep], w[keep]
        for c, v in zip(p[:n], w[:n]):
            r = small * (big / small) ** (rng.random() ** 2.4)
            t = kit.frame(v)
            self.egg(c + v * r * (1 - 2 * deep * rng.uniform(.6, 1.1)) * .8, (r * rng.uniform(.75, 1.1), r * rng.uniform(.9, 1.5), r), r * k, True, t)

    def carve(self, amount, wide, tall, seed, power=1., where=None):
        """竖沟：噪声沿高度拉长，取折痕那一道往里收。"""
        at, p = self.band(amount * 2.5 + self.step * 3)
        turn = noise(p, 1.1, seed + 40) * .10  # 沟不是笔直的
        q = np.stack([p[:, 0] + turn, p[:, 1] - turn, p[:, 2] / tall], -1)
        v = 1 - np.abs(noise(q, 1 / wide, seed)) * 2.2
        v = np.clip(v, 0, 1) ** (1.5 * power)
        if where is not None:
            v = v * where(p)
        self.d[at] += (v * amount).astype('f4')

    def plate(self, line, rows, k=0., edge=.22, rough=.06, seed=0):
        """一片石头：line 是正面看的轮廓 [(x, z)]，圆滑地连起来；rows 是一节节的 高、半厚、中线偏多少；厚薄另有起伏，边上收圆。"""
        q = np.array(line, float)
        n, ring = len(q), []
        for i in range(n):
            a, b, c, d = (q[(i + j) % n] for j in (-1, 0, 1, 2))
            for t in np.arange(6) / 6:
                ring.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        ring = np.array(ring)
        s = self.step
        lo, m = self.low[[0, 2]] - .3, [int((self.d.shape[i] * s + .6) / s) + 2 for i in (0, 2)]
        x, z = np.meshgrid(*(a + np.arange(v) * s for a, v in zip(lo, m)), indexing='ij')
        far, inside = np.full(x.shape, 99.), np.zeros(x.shape, bool)
        for a, b in zip(ring, np.roll(ring, -1, 0)):
            e = b - a
            t = np.clip(((x - a[0]) * e[0] + (z - a[1]) * e[1]) / max(e @ e, 1e-12), 0, 1)
            far = np.minimum(far, np.hypot(x - a[0] - e[0] * t, z - a[1] - e[1] * t))
            if a[1] != b[1]:
                inside ^= ((a[1] > z) != (b[1] > z)) & (x < e[0] * (z - a[1]) / e[1] + a[0])
        far = np.where(inside, -far, far)
        u, v = (self.x - lo[0]) / s, (self.z - lo[1]) / s
        i, j = np.clip(u.astype(int), 0, m[0] - 2), np.clip(v.astype(int), 0, m[1] - 2)
        u, v = np.clip(u - i, 0, 1), np.clip(v - j, 0, 1)
        flat = ((far[i, j] * (1 - u) + far[i + 1, j] * u) * (1 - v) + (far[i, j + 1] * (1 - u) + far[i + 1, j + 1] * u) * v).astype('f4')
        t = np.array(rows, float)
        half, mid = (np.interp(self.z, t[:, 0], t[:, c]).astype('f4') for c in (1, 2))
        half = half * (1 + self.soft(.55, seed + 21) * .34)
        mid = mid + self.soft(.8, seed + 22) * rough * 2
        fall = np.sqrt(np.clip(1 - np.clip(1 + flat / edge, 0, 1) ** 2, 0, 1))
        d = np.maximum(np.abs(self.y - mid) - half * (.16 + .84 * fall), flat) + self.soft(.3, seed + 23) * rough
        self.d = smin(self.d, d.astype('f4'), k)

    def scoop(self, size, deep, seed, tall=1.5, wide=.55, part=1., bent=.25, where=None, sharp=1.):
        """水蚀的凹面：面上挤满一个个浅碟，碟和碟之间留一道棱。size 碟多大、deep 多深；part 是多少碟真挖下去；大的一遍、小的一遍地叠。"""
        at, p = self.band(deep * 1.6 + self.step * 3)
        q = p + np.stack([noise(p, 1 / (size * 2.2), seed + 31 + i) for i in range(3)], 1) * size * bent
        q = (q / (size, size, size * tall)).astype('f4')
        out = np.empty(len(q), 'f4')
        for a in range(0, len(q), 400000):
            v = q[a:a + 400000]
            cell = np.floor(v).astype(np.int64)
            one, two, who = np.full(len(v), 9., 'f4'), np.full(len(v), 9., 'f4'), np.zeros(len(v), 'f4')
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    for dz in (-1, 0, 1):
                        c = cell + (dx, dy, dz)
                        h = (c[:, 0] * 374761393 + c[:, 1] * 668265263 + c[:, 2] * 1274126177 + seed * 69069) & 0xffffffff
                        r = []
                        for _ in range(4):
                            h = ((h ^ (h >> 13)) * 1274126177 + 12345) & 0xffffffff
                            r.append((((h ^ (h >> 16)) & 0xffff) / 65535.).astype('f4'))
                        g = np.sqrt((c[:, 0] + r[0] - v[:, 0]) ** 2 + (c[:, 1] + r[1] - v[:, 1]) ** 2 + (c[:, 2] + r[2] - v[:, 2]) ** 2).astype('f4')
                        near = g < one
                        two = np.where(near, one, np.minimum(two, g))
                        who = np.where(near, r[3], who)
                        one = np.where(near, g, one)
            u = np.clip((two - one) / wide, 0, 1)
            some = np.where(who < part, .35 + .65 * who / part, .06)  # 深浅不一
            out[a:a + 400000] = (1 - (1 - u) ** 2) ** sharp * some
        if where is not None:
            out = out * where(p)
        self.d[at] += out * deep

    def soften(self, r):
        """水磨过的样子：把尖薄的边角磨圆，大小形状不变。"""
        d, k = np.clip(self.d, -r * 6, r * 6), max(1, int(round(r / self.step)))
        for _ in range(2):
            for ax in range(3):
                v = np.moveaxis(d, ax, 0)
                c = np.cumsum(np.concatenate([np.repeat(v[:1], k + 1, 0), v, np.repeat(v[-1:], k, 0)]), 0, dtype='f8')
                d = np.moveaxis(((c[2 * k + 1:] - c[:-2 * k - 1]) / (2 * k + 1)).astype('f4'), 0, ax)
        self.d = np.ascontiguousarray(np.where(np.abs(self.d) < r * 4, d - r * .12, self.d))

    def bore(self, a, b, r, k=.05, flare=1.5, flat=(1, 1, 1), bow=0., seed=0):
        """透洞：从 a 穿到 b。一串歪歪扭扭的泡连起来，口子不圆，一头掏得大、一头小。"""
        a, b = np.array(a, float), np.array(b, float)
        w = np.random.default_rng(seed + int(abs(a[0] * 971 + a[2] * 557)))
        long = np.linalg.norm(b - a)
        n = max(4, int(long / (r * .8)))
        side, big = w.normal(size=3) * bow, w.random() < .5
        for i, t in enumerate(np.linspace(0, 1, n)):
            out = abs(t - .5) * 2
            s = r * (1 + (flare - 1) * out ** 1.5 * (1.35 if (t > .5) == big else .7)) * w.uniform(.88, 1.15)
            c = a + (b - a) * t + side * math.sin(t * 3.14) + w.normal(size=3) * r * .20
            self.egg(c, np.array(flat) * s * w.uniform(.85, 1.15, 3), k, True, rough=s * .32, seed=seed + 7, wave=s * 1.7)

    def grain(self, amounts, seed):
        """最后的粗细麻点：每对是 幅度、多大一粒。"""
        at, p = self.band(sum(a for a, _ in amounts) * 2 + self.step * 3)
        self.d[at] += sum(noise(p, 1 / w, seed + i * 7) * a for i, (a, w) in enumerate(amounts)).astype('f4')

    def floor(self, z):
        self.d = np.maximum(self.d, z - self.Z)

    def tidy(self):
        """只留最大的一块：挖洞挖断、悬空的小块去掉。"""
        grid = self.d < 0
        tag = flood(grid, np.argwhere(grid & (self.d == self.d[grid].min()))[0])
        lost = int(grid.sum() - tag.sum())
        self.d[grid & ~tag] = self.step * .6
        air = self.d >= 0  # 封死在里头的气泡填实：从外面的空气漫不到的都算
        out = flood(air, np.argwhere(air)[0])
        self.d[air & ~out] = -self.step * .6
        return lost, int((air & ~out).sum())

    def blurred(self, r):
        """抹平以后的形状：比 r 细的沟、窝填平，给简模用。"""
        d = np.clip(self.d, -r * 3, r * 3)
        k = max(1, int(round(r / self.step)))
        for _ in range(2):
            for ax in range(3):
                v = np.moveaxis(d, ax, 0)
                c = np.cumsum(np.concatenate([np.repeat(v[:1], k + 1, 0), v, np.repeat(v[-1:], k, 0)]), 0, dtype='f8')
                d = np.moveaxis(((c[2 * k + 1:] - c[:-2 * k - 1]) / (2 * k + 1)).astype('f4'), 0, ax)
        new = Rock.__new__(Rock)
        new.d, new.step, new.low, new.bend = np.ascontiguousarray(d - r * .10), self.step, self.low, 0.
        new.tidy()
        return new

    def mesh(self, name):
        for ax in range(3):  # 边上一圈封住
            e = np.moveaxis(self.d, ax, 0)
            e[0], e[-1] = np.maximum(e[0], self.step), np.maximum(e[-1], self.step)
        grid = openvdb.FloatGrid(9.)
        grid.copyFromArray(np.ascontiguousarray(np.clip(self.d, -9, 9), 'f4'))  # 换过轴的数组不连续，直接交过去会读乱
        p, _, q = grid.convertToPolygons(0, 0)
        return kit.make(name, np.asarray(p) * self.step + self.low, np.asarray(q)[:, ::-1].tolist() if False else np.asarray(q).tolist())

    def sample(self, p):
        i = np.clip(np.round((p - self.low) / self.step).astype(int), 0, np.array(self.d.shape) - 1)
        return self.d[i[:, 0], i[:, 1], i[:, 2]]


def hollows(rock, ob):
    """每个点有多凹：往外走一小段、一大段，看离石头还有多远。0 是平的，1 是深窝，负的是棱。"""
    p, n = kit.points(ob), kit.normals(ob)
    out = []
    for far in (.03, .12):
        out.append(np.clip(1 - rock.sample(p + n * far) / far, -1, 1))
    return p, n, out[0], out[1]


def check(ob, high=None, slit=0.):
    """破口、飞片、翻面、薄尖片、自己穿自己，各有几处。slit：硬面石头本来就有又长又窄的台阶面，只把窄过这么多米的算尖片。"""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    bm.normal_update()
    holes = sum(1 for e in bm.edges if len(e.link_faces) != 2)
    twist = sum(1 for e in bm.edges if len(e.link_faces) == 2 and not e.is_contiguous)
    left, pieces = set(bm.verts), 0
    while left:
        todo = [left.pop()]
        pieces += 1
        while todo:
            for e in todo.pop().link_edges:
                for v in e.verts:
                    if v in left:
                        left.discard(v)
                        todo.append(v)
    thin = sum(1 for f in bm.faces if 2 * f.calc_area() / max(e.calc_length() for e in f.edges) < slit) if slit else sum(1 for f in bm.faces if f.calc_area() < 1e-7 or 4 * 3 ** .5 * f.calc_area() / max(1e-12, sum(e.calc_length() ** 2 for e in f.edges)) < .03)
    fold = sum(1 for e in bm.edges if len(e.link_faces) == 2 and e.link_faces[0].normal.dot(e.link_faces[1].normal) < -.92)
    flip = 0
    if high is not None:
        tree = BVHTree.FromObject(high, bpy.context.evaluated_depsgraph_get())
        for f in bm.faces:
            hit = tree.find_nearest(f.calc_center_median())
            flip += hit[0] is not None and hit[1].dot(f.normal) < -.35
    own = BVHTree.FromBMesh(bm)
    cross = 0
    for a, b in own.overlap(own):
        if a < b and not set(bm.faces[a].verts) & set(bm.faces[b].verts):
            cross += 1
    volume = bm.calc_volume(signed=True)
    n = len(bm.faces)
    bm.free()
    return {'面': n, '破口': holes, '拧面': twist, '块数': pieces, '尖片': thin, '对折': fold, '翻面': flip, '穿插': cross, '体积': round(volume, 3)}


def mend(ob, high):
    """减面留下的尖片、对折、翻面：能安全合的边就合（两头共有的邻居正好两个，合了不会撕口），不能合的把那几个点往邻居中间抹。从不删面。"""
    tree = BVHTree.FromObject(high, bpy.context.evaluated_depsgraph_get())
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    safe = lambda e: len(e.link_faces) == 2 and len({x.other_vert(e.verts[0]) for x in e.verts[0].link_edges} & {x.other_vert(e.verts[1]) for x in e.verts[1].link_edges}) == 2
    for turn in range(40):
        bm.normal_update()
        bad = set()
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.link_faces[0].normal.dot(e.link_faces[1].normal) < -.80:
                bad.update(e.link_faces)
        for f in bm.faces:
            if 4 * 3 ** .5 * f.calc_area() / max(1e-12, sum(e.calc_length() ** 2 for e in f.edges)) < .06:
                bad.add(f)
            else:
                hit = tree.find_nearest(f.calc_center_median())
                if hit[0] is not None and hit[1].dot(f.normal) < -.15:
                    bad.add(f)
        if not bad:
            break
        used, soft = set(), set()
        for f in list(bad):
            if not f.is_valid or used & set(f.verts):
                continue
            e = min(f.edges, key=lambda x: x.calc_length())
            ring = {v for w in e.verts for x in w.link_edges for v in x.verts}
            if turn % 2 == 0 and safe(e) and not used & ring:
                used |= ring
                bmesh.ops.pointmerge(bm, verts=list(e.verts), merge_co=(e.verts[0].co + e.verts[1].co) / 2)
                used = {v for v in used if v.is_valid}
            else:
                soft.update(f.verts)
        for v in [v for v in soft if v.is_valid]:
            near = [e.other_vert(v).co for e in v.link_edges]
            v.co = v.co * .4 + sum(near, v.co * 0) / len(near) * .6
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    ob.data.shade_smooth()
    return ob


def slim(rock, high, faces, name, r=.015):
    """减面：只抹平一两厘米的细纹，大沟、大凹窝留在形体上；细纹靠烘。"""
    low = rock.blurred(r).mesh(name)
    kit.relax(low, 1, .4)
    kit.thin(low, faces)
    return mend(low, high)


# ---------- 上色、展开、烘焙 ----------
def tone(rock, ob, plan, seed):
    """细模每个点的颜色：窝里积土发暗、棱上磨得浅，竖着的雨痕，背阴处一点苔。plan 给底色和几样多少。"""
    p, n, near, wide = hollows(rock, ob)
    big = noise(p, 1 / .55, seed + 1) * .6 + noise(p, 1 / .17, seed + 2) * .4
    fine = noise(p, 1 / .035, seed + 3)
    c = np.array(plan['base'])[None] * (1 + .17 * big + .09 * fine)[:, None]
    c = c * (1 + np.array(plan['warm'])[None] * np.clip(big + .15, 0, 1)[:, None] * 1.1)
    pit = st(near, .25, .95) * .55 + st(wide, .30, .95) * .45
    c = c * (1 - .52 * pit)[:, None] * (1 + np.array((.10, .02, -.10))[None] * pit[:, None])
    c = c * (1 + .20 * st(-near, .02, .40))[:, None]
    run = noise(np.stack([p[:, 0], p[:, 1], p[:, 2] * .05], -1), 1 / .09, seed + 4) + .5 * noise(p * (1, 1, .12), 1 / .30, seed + 5)
    side = 1 - np.abs(n[:, 2])
    c = c * (1 - plan['run'] * st(run, .25, .95) * side)[:, None]
    pale = st(noise(p, 1 / .24, seed + 6) + .3 * fine, .42, .80)  # 风化发白的斑
    c = c + (np.array(plan['pale'])[None] - c) * (pale * plan['worn'])[:, None]
    moss = st(noise(p, 1 / .35, seed + 7) + .5 * noise(p, 1 / .06, seed + 8), .30, .80) * st(n[:, 2] * .5 + pit * .6 + .1 * (p[:, 2] < .5), .15, .75)
    c = c + (np.array((.075, .095, .040))[None] - c) * (moss * plan['moss'])[:, None]
    foot = st(p[:, 2], .34 + .12 * noise(p, 1 / .3, seed + 9), -.02) if False else 1 - st(p[:, 2] - .10 * noise(p, 1 / .3, seed + 9), .0, .34)
    c = c + (np.array((.150, .118, .080))[None] - c) * (foot * plan.get('foot', .45))[:, None]  # 脚下溅的土
    kit.colour(ob, np.concatenate([np.clip(c, .012, .9), (1 - .5 * pit)[:, None]], 1), 'Col')


def spread(ob, name='UVMap'):
    kit.unfold(ob, 62, .008)
    return ob


def baked(high, low, size, reach):
    got = kit.bake([high], low, size, reach, 20, low.name, ('color', 'normal', 'ao'))
    return got['color'], got['normal'], got['ao'][..., 0]


def raw(ob):
    """存成数组，回头拼图、写零件时再用。"""
    me = ob.data
    at = np.empty(len(me.loops), 'i4')
    me.loops.foreach_get('vertex_index', at)
    uv = np.empty(len(me.loops) * 2, 'f4')
    me.uv_layers.active.data.foreach_get('uv', uv)
    return {'co': kit.points(ob).astype('f4'), 'tri': at.reshape(-1, 3), 'uv': uv.reshape(-1, 3, 2)}
