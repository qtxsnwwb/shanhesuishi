"""六张脸：真人比例的底模（human.py）、画好的妆面（face.py），再加眼珠、睫毛、一片片的头发，打包成网页的零件。
用法：先 python hairs.py、python face.py，再 blender -b --factory-startup -P heads.py -- only=lady
坐标以两眼中间为原点，脸朝 -y；写出去时摆到身子上（EYE_AT）。"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from kit import *  # noqa: E402,F403
import face as F  # noqa: E402

E0, E1, E2, E3 = F.EYE
EYE_AT = A(0, -.063, 1.592)  # 两眼中间在身子上的位置
SIZE_ = {True: 1.0, False: 1.02}  # 头身比：七头身多一点


def head(key):
    """脸皮：点以两眼中间为原点。"""
    d = np.load(WORK / f'face-{key}.npz')
    v = d['v'] - d['eye'] * A(0, 1, 1)
    ob = make(f'face-{key}', v, [tuple(dict.fromkeys(f)) for f in d['faces']])
    lay(ob, d['uv'])
    import bmesh  # 脖子根往肩膀张开的那圈会伸到衣领外头，裁掉
    b = bmesh.new()
    b.from_mesh(ob.data)
    slim = json.loads((Path(__file__).parent / 'faces.json').read_text('utf8'))[key].get('style', {}).get('neck', 0)
    edge = .062 if not slim else .056 * (1 - slim) + .002
    wide = lambda f: (lambda c: (c.z < -.105 and abs(c.x) > edge) or (c.z < -.135 and c.y > .080 and abs(c.x) > .030) or (c.z < -.150 and c.y > .080))(f.calc_center_median())
    bmesh.ops.delete(b, geom=[f for f in b.faces if wide(f)], context='FACES')
    b.to_mesh(ob.data)
    b.free()
    return ob, d


def lay(ob, uv):
    me = ob.data
    layer = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UV')
    layer.data.foreach_set('uv', np.asarray(uv, float).ravel())
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return ob


def eyes(d):
    """眼珠：露在外头的那一面，贴图用脸上那张的一角。"""
    x, y, z, r = d['ball']
    y, z = y - d['eye'][1], z - d['eye'][2]
    rows, cols = 9, 20
    v, f, uv = [], [], []
    for s in (1, -1):
        at = len(v)
        for i in range(rows + 1):
            a = i / rows * min(math.radians(78), math.asin(min(1, .0185 / r)))
            for k in range(cols):
                b = k / cols * 2 * math.pi
                px, pz = math.sin(a) * math.cos(b), math.sin(a) * math.sin(b)
                bulge = 1 + (.030 if r < .0195 else .018) * float(F.st(math.sin(a) * r * 1000, 7.0, 3.0))
                v.append((s * x + px * r, y - math.cos(a) * r * bulge, z + pz * r))
        for i in range(rows):
            for k in range(cols):
                q = [i * cols + k, i * cols + (k + 1) % cols, (i + 1) * cols + (k + 1) % cols, (i + 1) * cols + k][::-1]  # 朝外；网页里只画朝外的面
                f.append([at + j for j in q])
    v = np.array(v)
    for face_ in f:
        for i in face_:
            s = 1 if v[i][0] > 0 else -1
            # 看向略靠里，眼神才聚得住
            u = ((v[i][0] - s * x) * 1000 + s * .35 + 13) / 26
            t = ((v[i][2] - z) * 1000 - .9 + 13) / 26  # 黑眼珠抬一点，让上眼皮盖住一线，不瞪眼
            uv.append((E0 + np.clip(u, .02, .98) * (E1 - E0), E2 + np.clip(t, .02, .98) * (E3 - E2)))
    if 'plug' in d.files:
        p, at, n = d['plug'], len(v), len(d['plug'])
        v = np.concatenate([v, p + A(0, 0, .0022), p - A(0, 0, .0022)])
        for i in range(n - 1):
            f.append([at + i, at + n + i, at + n + i + 1, at + i + 1])
            uv += [(.30, .50)] * 4  # 头皮那一片：深色、不反光
    return lay(make('eyes', v, f), uv)


def material(name, path, alpha=False, rough=.5, sss=0., wet=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree
    b = n.nodes['Principled BSDF']
    t = n.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(str(path))
    n.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if alpha:
        n.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = rough
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Scale'].default_value = .005
    return m


# ---------- 头发 ----------
class Hair:
    """在头皮上铺发片。每片是一条带子：中线、每处多宽、朝外的方向。"""
    def __init__(self, ob, seed=1, rough=0):
        self.rough, self.count = rough, 0  # 0 主角，1 近处行人，2 远处
        from mathutils.bvhtree import BVHTree
        self.p = points(ob)
        self.tree = BVHTree.FromPolygons([tuple(q) for q in self.p], [tuple(f.vertices) for f in ob.data.polygons])
        top = self.p[self.p[:, 2] > -.02]
        self.c = A(0, (top[:, 1].min() + top[:, 1].max()) / 2, .012)
        self.top = self.p[:, 2].max()
        self.back = self.p[:, 1].max()
        self.rng = np.random.default_rng(seed)
        self.v, self.f, self.uv, self.n = [], [], [], []

    def on(self, way, lift=.004):
        """从头中心往 way 看出去，头皮上的那一点，抬高 lift。"""
        from mathutils import Vector
        d = np.asarray(way, float)
        d = d / np.linalg.norm(d)
        hit = self.tree.ray_cast(Vector(self.c + d * .4), Vector(-d))
        r = np.linalg.norm(np.array(hit[0]) - self.c) if hit[0] else .09
        return self.c + d * (r + lift)

    def near(self, p, lift):
        """把点推到头皮外面至少 lift 高。"""
        d = np.asarray(p, float) - self.c
        r = np.linalg.norm(d)
        q = self.on(d, lift)
        return q if np.linalg.norm(q - self.c) > r else np.asarray(p, float)

    def card(self, pts, wide, out=None, cell=0, v=(0., 1.), bow=.12, seg=None, flip=None):
        """铺一片。wide 沿途的宽，out 朝外的方向（不给就从头中心往外）。横着三个点，中间拱一点。"""
        self.count += 1
        if self.rough:
            if self.count % (2 if self.rough == 1 else 5):
                return
            wide, seg = np.atleast_1d(np.asarray(wide, float)) * (1.55 if self.rough == 1 else 2.9), (6 if self.rough == 1 else 3)
        q = np.asarray(pts, float)
        if seg:
            t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
            s = np.linspace(0, t[-1], seg + 1)
            from numpy import interp
            fine = np.stack([interp(np.linspace(0, t[-1], 60), t, q[:, i]) for i in range(3)], 1)
            for _ in range(6):
                fine[1:-1] = fine[1:-1] * .5 + (fine[:-2] + fine[2:]) * .25
            q = np.stack([interp(s, np.linspace(0, t[-1], 60), fine[:, i]) for i in range(3)], 1)
        n = len(q)
        w = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(np.atleast_1d(wide))), np.atleast_1d(wide)) / 2
        way = np.gradient(q, axis=0)
        way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-9)
        up = q - self.c if out is None else np.broadcast_to(np.asarray(out, float), q.shape).copy()
        up = up - way * (up * way).sum(1, keepdims=True)
        up /= np.maximum(np.linalg.norm(up, axis=1, keepdims=True), 1e-9)
        side = np.cross(way, up)
        at = len(self.v)
        mirror_ = self.rng.random() < .5 if flip is None else flip
        for i in range(n):
            for k, s in enumerate((-1, 0, 1)):
                self.v.append(q[i] + side[i] * s * w[i] - up[i] * (abs(s) * bow * w[i] * 2))
                m = up[i] + side[i] * s * .55
                self.n.append(m / np.linalg.norm(m))
        for i in range(n - 1):
            for k in (0, 1):
                a = at + i * 3 + k
                self.f.append((a, a + 1, a + 4, a + 3))
                t0, t1 = (v[0] + (v[1] - v[0]) * j / (n - 1) for j in (i, i + 1))
                u0, u1 = ((k, k + 1) if not mirror_ else (2 - k, 1 - k))
                u0, u1 = (cell + .015 + u0 / 2 * .97) / 4, (cell + .015 + u1 / 2 * .97) / 4
                self.uv += [(u0, t0), (u1, t0), (u1, t1), (u0, t1)]

    def sweep(self, start, end, lift=(.002, .006), n=9, via=None, dip=0.):
        """从头皮上一点贴着头皮梳到另一点（都是从头中心看出去的方向）。"""
        a, b = (np.asarray(q, float) / np.linalg.norm(q) for q in (start, end))
        out = []
        for t in np.linspace(0, 1, n):
            if via is None:
                w = math.acos(np.clip(a @ b, -1, 1))
                d = (a * math.sin((1 - t) * w) + b * math.sin(t * w)) / max(math.sin(w), 1e-6)
            else:
                m = np.asarray(via, float) / np.linalg.norm(via)
                d = a * (1 - t) ** 2 + m * 2 * t * (1 - t) + b * t * t
            out.append(self.on(d, lift[0] + (lift[1] - lift[0]) * math.sin(min(t * 1.3, 1) * math.pi / 2)))
        return out

    def ribbon_ball(self, centre, r, turns=14, wide=.018, tilt=0., squash=(1, 1, 1), lift=1.):
        """发髻：一片片绕着球面卷。"""
        c = np.asarray(centre, float)
        for i in range(turns):
            a = i / turns * math.pi * 2 + self.rng.uniform(-.1, .1)
            pts = []
            for t in np.linspace(0, 1, 8):
                th = -1.15 + t * 2.5
                ph = a + t * 1.5
                pts.append(c + rot('x', tilt) @ (A(math.cos(th) * math.cos(ph), math.cos(th) * math.sin(ph), math.sin(th)) * A(*squash) * r * (1 + .05 * self.rng.random())))
            keep, self.c = self.c, c
            self.card(pts, [wide * .8, wide * 1.25, wide * 1.2, wide * .6], cell=0, v=(.05, .95), bow=.10)
            self.c = keep

    def build(self, name='hair'):
        ob = make(name, np.array(self.v), self.f)
        lay(ob, self.uv)
        ob.data.normals_split_custom_set_from_vertices([tuple(q) for q in self.n])
        return ob


def scalp_cap(ob, h, line, lift=.0022):
    """贴着头皮的一层底发：头皮上发际线以内的面，往外抬一点，贴密的那格。"""
    p, n = points(ob), normals(ob)
    d = (p - h.c) / np.linalg.norm(p - h.c, axis=1, keepdims=True)
    inside = line(d, p) > .017
    faces = [tuple(f.vertices) for f in ob.data.polygons if all(inside[i] for i in f.vertices)]
    used = sorted({i for f in faces for i in f})
    back = {i: k for k, i in enumerate(used)}
    cap = make('cap', p[used] + n[used] * lift, [tuple(back[i] for i in f) for f in faces])
    uv = []
    for f in faces:
        for i in f:
            uv.append(((.25 + .5 * ((math.atan2(d[i][0], d[i][1]) * 1.3) % 1)) / 4 * 1.0, .30 + .4 * (d[i][2] * .5 + .5)))
    return lay(cap, uv)


def hairline(female, low=0.):
    """发际线里面是正数。d 是从头中心看出去的方向，p 是位置（眼睛高度是 0）。"""
    def f(d, p):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
        front = (.070 if female else .073) - .006 * F.st(x, .014, .030) - .042 * F.st(x, .030, .064) + low
        side = np.where(y > .045 + .0, -.045 - .055 * F.st(y, .07, .12), .9)  # 耳朵后面往下到后颈
        temple = np.where((x > .058) & (y > .022), -.004 - .020 * F.st(y, .030, .045), .9)
        ear = np.where((y > .045) & (y < .085) & (x > .062), .018, -.9)
        return z - np.maximum(np.minimum(np.minimum(front, side), temple), ear)
    return f


def edge_points(female, n, seed, low=0.):
    """沿发际线从左耳前到右耳前，再到后颈，匀着取方向。返回额前一圈的方向。"""
    out = []
    for t in np.linspace(-1, 1, n):
        x = t * .072
        ax = abs(x)
        z = (.066 if female else .069) - .003 * F.st(ax, 0, .014) - .003 * F.st(ax, .014, .030) - .041 * F.st(ax, .030, .066) + low
        out.append((x, z))
    return out


def tube(h, pts, radii, sides=10, turns=1., flat=(1., 1.), cell=0, seg=14):
    """一股梳紧的头发：圆管，贴密的那格。发髻、发环、辫子用。"""
    if h.rough:
        sides, seg = (7, 8) if h.rough == 1 else (4, 4)
    q = np.asarray(pts, float)
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
    g = np.linspace(0, t[-1], 80)
    fine = np.stack([np.interp(g, t, q[:, i]) for i in range(3)], 1)
    for _ in range(10):
        fine[1:-1] = fine[1:-1] * .5 + (fine[:-2] + fine[2:]) * .25
    s = np.linspace(0, t[-1], seg + 1)
    c = np.stack([np.interp(s, g, fine[:, i]) for i in range(3)], 1)
    r = np.interp(np.linspace(0, 1, seg + 1), np.linspace(0, 1, len(radii)), radii)
    way = np.gradient(c, axis=0)
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    up = np.cross(way[0], A(.3, .2, .9))
    up /= np.linalg.norm(up)
    at = len(h.v)
    for i in range(seg + 1):
        up = up - way[i] * (up @ way[i])
        up /= np.linalg.norm(up)
        side = np.cross(way[i], up)
        for k in range(sides):
            a = k / sides * 2 * math.pi
            m = up * math.cos(a) * flat[0] + side * math.sin(a) * flat[1]
            h.v.append(c[i] + m * r[i])
            h.n.append(m / np.linalg.norm(m))
    long = t[-1]
    for i in range(seg):
        for k in range(sides):
            a, b = at + i * sides + k, at + i * sides + (k + 1) % sides
            h.f.append((a, b, b + sides, a + sides))
            twist = lambda i_, k_: (cell + .22 + .56 * abs(((k_ / sides + i_ / seg * turns) * 2) % 2 - 1)) / 4
            y = lambda i_: .18 + (i_ / seg) * min(.76, long * 3)
            h.uv += [(twist(i, k), y(i)), (twist(i, k + 1), y(i)), (twist(i + 1, k + 1), y(i + 1)), (twist(i + 1, k), y(i + 1))]


def rim(ob, x, z):
    """脸正前方看过去，(x, z) 处的皮肤。"""
    from mathutils import Vector
    hit = ob.tree.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))
    return np.array(hit[0]) if hit[0] else A(x, .05, z)


def comb(h, female, knot, front=40, low=0., puff=.008, wide=.019, sides=True, under=True, bangs=False):
    """额前、两鬓、后颈的头发都梳到 knot 那边去。"""
    way = knot - h.c
    for layer, (n, lift, w) in enumerate(((front, .0035, wide), (front - 8, puff, wide * 1.15))):
        for x, z in edge_points(female, n, layer, low):
            x += h.rng.normal(0, .0012)
            p = rim(h, x, z - layer * .0 + h.rng.normal(0, .0016) + layer * .010) - h.c
            k = abs(x) / .072
            end = way + A(np.sign(x) * .012 * k, h.rng.normal(0, .006), h.rng.normal(0, .006))
            h.card(h.sweep(p, end, (.0012 if not layer else .003, lift + (.006 * (1 - k) if layer else puff * .5)), 9), [w * .85, w * 1.3, w * 1.15, w * .5], v=(.0, .85))
    if sides:  # 耳朵上方、耳后、后颈
        for s in (1, -1):
            for y, z in [(.008, .030), (.016, .022), (.024, .014), (.032, .008), (.042, .012), (.050, .022), (.060, .026), (.070, .024), (.080, .012), (.088, -.006), (.094, -.024), (.100, -.042)]:
                d = A(s * .078, y - h.c[1], z - h.c[2] + 0)
                h.card(h.sweep(d, way + A(s * .010, h.rng.normal(0, .006), 0), (.001, puff * .7), 9), [wide * .8, wide * 1.2, wide * 1.1, wide * .5], v=(.0, .85))
        if under:
            for x, zz in [(x, zz) for zz in (-.092, -.070) for x in np.linspace(-.060, .060, 13)]:
                d = A(x, .085 - abs(x) * .3, zz + abs(x) * .35)
                h.card(h.sweep(d, way + A(x * .15, 0, 0), (.001, puff * .7), 9), [wide * .8, wide * 1.25, wide * 1.1, wide * .5], v=(.02, .8))


def fall(h, n, z1, top=.03, wide=.034, spread_=.070, out=.0, layers=2, seed_z=.02):
    """披在背后的长发。z1 是垂到多低（离眼睛），衣服背面大约在 y=.18。"""
    for layer in range(layers):
        for i in range(n):
            k = (i + .5) / n * 2 - 1
            x = k * spread_
            d = A(x * 1.05, .10 * math.sqrt(max(.05, 1 - (k * .92) ** 2)), top - .02 * layer - .02 * abs(k))
            a = h.on(d, .008 + layer * .006)
            b = h.on(A(x * 1.1, .10 * math.sqrt(max(.04, 1 - (k * .95) ** 2)), -.035), .012 + layer * .006)
            low = z1 + h.rng.uniform(-.03, .05) + abs(k) * .05
            xe = x * (1.05 - .12 * layer) + h.rng.normal(0, .004)
            yb = .176 - .040 * abs(k) ** 2 + .008 * layer + out
            pts = [a, b, A(x * 1.12, max(b[1], .135 - .05 * abs(k)), -.10), A(x * 1.12, yb - .012, -.19), A(xe * 1.08, yb + .010, -.30), A(xe, yb + .006, (low - .30) / 2 - .02), A(xe * .92, yb - .006, low)]
            h.card(pts, [wide * .8, wide, wide * 1.1, wide * 1.05, wide * .8], out=A(x * 6, 1, .05), cell=0 if layer == 0 else 1, v=(.0, 1.), seg=9)


def drape(h, s, z1, n=5, wide=.026, wave=.004, ears=True):
    """鬓发从额角往后绕过耳朵、搭在肩后，把脸收窄。"""
    for i in range(n):
        t = i / max(1, n - 1)
        a = rim(h, s * (.050 + .012 * t), .054 - .030 * t)
        b = h.near(A(s * (.082 - .002 * t), .018 + .020 * t, .010 - .018 * t), .004)
        c = A(s * (.086 - .004 * t), .044 + .028 * t, -.045 - .02 * t)
        e = A(s * (.080 - .012 * t), .098 + .030 * t, -.150)
        low = z1 + h.rng.uniform(-.03, .03)
        h.card([a, b, c, e, A(s * (.082 - .014 * t), .150 + .020 * t, -.25), A(s * (.080 - .014 * t + wave), .160 + .015 * t, low)], [wide * .6, wide, wide * 1.1, wide * 1.05, wide * .9], out=A(s, -.25 + .5 * t, .15), cell=0 if i % 2 == 0 else 1, v=(.0, 1.), seg=11)


def curtain(h, s, z1, n=3, wide=.015, x0=.006, lift=.013):
    """龙须刘海：从中分处拱起，绕过额角，贴着颧骨垂下来。"""
    for i in range(n):
        a = rim(h, s * (x0 + .008 * i), .070 + .004 * i) + A(0, .008, .008)
        b = rim(h, s * (.026 + .006 * i), .062 - .002 * i) + A(0, -lift, .004)
        c = rim(h, s * (.054 + .004 * i), .030 - .004 * i) + A(s * .006, -lift * .75, 0)
        e = rim(h, s * (.066 - .001 * i), -.012 - .006 * i) + A(s * .010, -.006, 0)
        low = z1 + .018 * i + h.rng.uniform(-.006, .006)
        g = rim(h, s * .058, max(low, -.075)) + A(s * .008, -.004, 0)
        h.card([a, b, c, e, (e + g) / 2 + A(s * .003, 0, 0), A(g[0], g[1], low)], [wide * .7, wide, wide * 1.05, wide, wide * .8, wide * .6], out=A(s * .7, -1, .15), cell=1 if i < n - 1 else 2, v=(.0, 1.), seg=11)


def wisp(h, s, x, z, z1, wide=.012, cell=2, front=.012, curl=.008, y=None):
    """鬓边垂下的一缕。"""
    a = rim(h, s * x, z) if y is None else h.on(A(s * x, y - h.c[1], z - h.c[2]), .003)
    n = (z - z1)
    pts = [a + A(0, -.001, .012), a + A(s * .003, -front * .5, -n * .15), a + A(s * (.006 + curl), -front, -n * .42), a + A(s * (.004 + curl * .3), -front * .8, -n * .72), a + A(s * .006, -front * .5, -n)]
    h.card(pts, [wide * .5, wide, wide * 1.05, wide * .7], out=A(s * .8, -1, 0), cell=cell, v=(.05, 1.), seg=9)


def tail(h, root, up, z1, n=16, r=.020, wide=.030, back=.055, sway=.0):
    """马尾：从扎的地方拱起来再垂下去。"""
    for i in range(n):
        a = i / n * 2 * math.pi
        ring_ = A(math.cos(a), math.sin(a) * .8, 0) * r * (1 if i % 3 else .4)
        low = z1 + h.rng.uniform(-.02, .06)
        pts = [root + ring_ * .5, root + up * .35 + ring_ * .9 + A(0, back * .25, 0), root + up * .5 + ring_ * 1.25 + A(sway * .2, back * .75, -.004), root + ring_ * 1.45 + A(sway * .5, back * 1.15, -.055), A(0, 0, 0) + root + ring_ * 1.5 + A(sway, back * 1.25, -.16), A(ring_[0] * 1.6 + sway, root[1] + back * 1.15 + ring_[1], (low + root[2] - .16) / 2), A(ring_[0] * 1.1 + sway, root[1] + back * 1.0 + ring_[1], low)]
        h.card(pts, [wide * .5, wide * .9, wide * 1.1, wide * 1.05, wide * .7], out=A(math.cos(a), math.sin(a) + .5, .1), cell=(0, 1, 1)[i % 3], v=(.0, 1.), seg=12)


def lock(h, path, wide=.014, n=3, jit=.0030, cells=(1, 1, 2), seg=10, face=None):
    """一缕刘海或鬓发：n 片叠在一起，梢上散开。path 是正面看过去的（x，高，离皮肤多远）。"""
    for i in range(n):
        dx, dl = h.rng.normal(0, jit), .0016 * i
        pts = []
        for k, (x, z, out) in enumerate(path):
            t = k / (len(path) - 1)
            x_ = x + dx * (.4 + 1.6 * t)
            edge = float(np.clip(x_, -.0655, .0655))
            p = rim(h, edge, max(z, -.080))
            pts.append(A(x_ + (x_ - edge) * .2, p[1] - out - dl, z + (h.rng.uniform(-.006, .007) if k == len(path) - 1 else 0)))
        side = np.sign(path[-1][0] - path[0][0]) or 1
        h.card(pts, np.array([.75, 1.05, 1.1, 1., .8, .55]) * wide * h.rng.uniform(.85, 1.15), out=face if face is not None else A(path[-1][0] * 11, -1, .12), cell=cells[i % len(cells)], v=(.0, 1.), seg=seg)


def both(h, path, **k):
    for s in (1, -1):
        lock(h, [(s * x, z, o) for x, z, o in path], **k)


def side(h, z1, wide=.013):
    """耳朵前面那一小片鬓角，免得太阳穴光着一块。"""
    for s in (1, -1):
        for i in range(6):
            y = -.004 + .0062 * i
            a = h.on(A(s * .078, y - .010 - h.c[1], .040 - h.c[2]), .006)
            b = h.on(A(s * .080, y - h.c[1], .012 - h.c[2]), .004)
            c = h.on(A(s * .080, y + .002 - h.c[1], -.012 - h.c[2]), .003)
            low = z1 + abs(i - 3) * .005 + h.rng.uniform(-.004, .004)
            e = h.on(A(s * .078, y + .003 - h.c[1], low - h.c[2]), .002)
            h.card([a, b, c, e], [wide * .9, wide * 1.2, wide, wide * .4], out=A(s, -.35, 0), cell=1, v=(.0, 1.), seg=7)


LOW = {'scholar': -.009, 'ranger': -.010, 'noble': -.009, 'lady': -.009, 'swords': -.008, 'girl': -.008}  # 六个主角的发际线放低一点（米）


WOMEN = ('lady', 'swords', 'girl')
KNOTS = {'ranger': A(0, .055, .080), 'noble': A(0, .060, .070), 'lady': A(0, .070, .062), 'swords': A(0, .052, .082), 'girl': A(0, .060, .060)}


def whiskers(h):
    """老人的胡子：唇上两撇，下巴一把。"""
    for s in (1, -1):
        for i in range(5):
            a = rim(h, s * (.004 + .004 * i), -.056 - .0006 * i) + A(0, -.0015, 0)
            h.card([a, a + A(s * .010, -.003, -.004), a + A(s * .020, .001, -.018), a + A(s * .022, .003, -.040 - .004 * i)], [.004, .008, .009, .004], out=A(s * .3, -1, 0), cell=1, seg=6)
    for x in np.linspace(-.020, .020, 13):
        a = rim(h, x, -.090 + abs(x) * .5) + A(0, .001, 0)
        h.card([a, a + A(x * .1, -.007, -.022), a + A(-x * .2, -.004, -.075), a + A(-x * .6, .006, -.125 + abs(x) * 1.2)], [.010, .016, .016, .006], out=A(x * 8, -1, 0), cell=1, seg=7)


def dress_hair(key, ob, rough=0):
    """按各人的发式铺头发。返回（底发, 发片）。"""
    f = key in WOMEN
    if key == 'monk':
        return None, None
    h = Hair(ob, sum(map(ord, key)), rough)
    low = LOW.get(key, 0.)
    if key in ('porter', 'guard', 'elder'):  # 戴着帽子、头巾的，只要鬓角和后颈
        comb(h, f, h.on(A(0, .055, .080), .004), puff=.004)
        if key == 'elder':
            whiskers(h)
    elif key == 'scholar':  # 束髻，额前中分两小缕；要戴得下帽子，头顶不能太蓬
        knot = h.on(A(0, .055, .080), .006)
        comb(h, f, knot, puff=.009, low=low)
        h.ribbon_ball(knot + A(0, .004, .020), .023, 12, .017, -.3, (1, 1, 1.15))
        lock(h, [(-.006, .062, .001), (-.014, .058, .002), (-.029, .042, .003), (-.043, .014, .007), (-.052, -.022, .009), (-.050, -.058, .008)], wide=.010, n=3, cells=(1, 1, 2), seg=11)  # 两边长短不一的龙须
        lock(h, [(.004, .062, .001), (.012, .058, .002), (.030, .043, .003), (.046, .020, .006), (.055, -.006, .007)], wide=.009, n=2, cells=(1, 2), seg=9)
        both(h, [(.040, .050, .002), (.054, .036, .003), (.065, .012, .006), (.069, -.018, .005)], wide=.012, n=2)
        side(h, -.022)
    elif key == 'ranger':  # 高马尾，碎刘海往一边扫
        knot = h.on(A(0, .055, .080), .008)
        comb(h, f, knot, puff=.021, low=low, wide=.021)
        h.ribbon_ball(knot + A(0, .008, .016), .023, 12, .017, -.3, (1, 1.05, 1.1))
        tail(h, knot + A(0, .004, .008), A(0, .012, .050), -.44, n=22, r=.022, wide=.033, back=.060)
        for x1, z1, r in ((.012, .016, .004), (.026, .010, .006), (.040, .000, .010), (.052, -.016, .014), (.061, -.040, .018)):
            lock(h, [(-.014 + r, .066, .005), (-.002 + r, .064, .014), (x1 * .55, .050, .014), (x1 * .88, (z1 + .050) / 2, .010), (x1, z1, .005)], wide=.016, n=3, jit=.0036)
        for x1, z1, r in ((-.030, .014, 0), (-.046, .000, .003), (-.058, -.022, .006), (-.065, -.052, .009)):
            lock(h, [(-.014 - r, .066, .005), (-.024 - r, .062, .013), (x1 * .92, .044, .011), (x1 * 1.02, (z1 + .044) / 2, .008), (x1, z1, .005)], wide=.015, n=3, jit=.0032)
        side(h, -.030)
    elif key == 'noble':  # 半披发，中分长刘海
        knot = h.on(A(0, .060, .070), .008)
        comb(h, f, knot, puff=.019, under=False, low=low, wide=.021)
        h.ribbon_ball(knot + A(0, .004, .016), .020, 11, .015, -.3, (1, 1, 1.1))
        fall(h, 13, -.50, top=.030, wide=.030, spread_=.066)
        for s in (1, -1):
            drape(h, s, -.46, wide=.028)
        both(h, [(.002, .066, .005), (.016, .066, .016), (.040, .050, .016), (.060, .018, .012), (.069, -.020, .010), (.066, -.062, .009), (.062, -.100, .012)], wide=.017, n=4, seg=13)
        both(h, [(.008, .066, .005), (.028, .060, .016), (.054, .034, .013), (.068, .002, .011), (.073, -.036, .009), (.070, -.074, .010)], wide=.017, n=3, seg=11)
        both(h, [(.004, .064, .003), (.014, .056, .008), (.026, .036, .008), (.036, .012, .005)], wide=.008, n=2, cells=(2, 2), seg=7)
    elif key == 'lady':
        knot = h.on(A(0, .070, .062), .012)
        comb(h, f, knot, puff=.024, under=False, wide=.022, low=low)
        fall(h, 13, -.52, top=.022, wide=.030, spread_=.064)
        c = knot + A(0, -.004, .018)
        for s in (1, -1):  # 云髻：两边各一个高环，中间一团
            drape(h, s, -.48)
            tube(h, [c + A(s * .006, .006, -.010), c + A(s * .030, .004, .022), c + A(s * .034, .002, .052), c + A(s * .014, .0, .066), c + A(s * .002, .004, .040), c + A(s * .004, .010, .0)], [.012, .0125, .012, .011, .010, .009], flat=(1, 1.35), turns=.6, seg=20)
            tube(h, [c + A(s * .010, .0, -.012), c + A(s * .046, .004, -.006), c + A(s * .056, .010, -.022), c + A(s * .034, .020, -.030), c + A(s * .006, .020, -.020)], [.010, .012, .012, .010, .007], flat=(1, 1.3), turns=.6)
        h.ribbon_ball(c + A(0, .010, .004), .024, 12, .018, -.2)
        both(h, [(.002, .064, .005), (.014, .064, .015), (.034, .050, .016), (.053, .022, .012), (.064, -.010, .010), (.062, -.040, .008), (.054, -.062, .008)], wide=.016, n=4, seg=12)  # 八字刘海
        both(h, [(.006, .066, .005), (.026, .061, .016), (.050, .038, .014), (.066, .008, .011), (.072, -.030, .009), (.069, -.074, .009)], wide=.017, n=3)
        both(h, [(.003, .062, .003), (.010, .054, .007), (.020, .036, .007), (.031, .018, .005)], wide=.007, n=2, cells=(2, 2), seg=7)
    elif key == 'swords':  # 高马尾，三七分
        knot = h.on(A(0, .052, .082), .010)
        comb(h, f, knot, puff=.021, low=low, wide=.021)
        h.ribbon_ball(knot + A(0, .006, .018), .022, 12, .016, -.3, (1, 1.05, 1.15))
        tail(h, knot + A(0, .004, .010), A(0, .008, .054), -.52, n=24, r=.021, wide=.032, back=.064)
        part = .016
        for d, x1, z1 in ((0, -.040, .018), (.004, -.054, -.006), (.008, -.063, -.036), (.012, -.068, -.078)):  # 大的一边，盖过额头
            lock(h, [(part - d, .066, .005), (part - .014 - d, .066, .015), (x1 * .55, .052, .016), (x1 * .90, .028 - d, .012), (x1 * 1.02, (z1 + .02) / 2, .009), (x1 * .96, z1, .007)], wide=.017, n=3, seg=12)
        for d, x1, z1 in ((0, .050, .006), (.004, .062, -.024), (.008, .067, -.070)):
            lock(h, [(part + d, .066, .005), (part + .014 + d, .062, .013), (x1 * .92, .040, .012), (x1 * 1.03, (z1 + .03) / 2, .009), (x1 * .97, z1, .007)], wide=.015, n=3, seg=11)
        side(h, -.040)
    elif key == 'girl':
        for s in (1, -1):
            drape(h, s, -.36)
        knots = [h.on(A(s * .052, .030, .070), .012) for s in (1, -1)]
        comb(h, f, h.on(A(0, .060, .060), .012), puff=.021, under=False, wide=.022, low=low)
        fall(h, 13, -.40, top=.030, wide=.030, spread_=.066)
        for s, k in zip((1, -1), knots):  # 双髻：盘成一圈的小髻
            for q in range(2):
                ring_ = [k + rot('y', s * .55) @ (A(math.cos(a), math.sin(a), 0) * (.023 - .010 * q)) + A(s * .004, 0, .006 + q * .011) for a in np.linspace(0, 6.6, 12)]
                tube(h, ring_, [.0120 - .001 * q] * 3, sides=9, turns=1.6, seg=18)
            for j, (dx, l) in enumerate(((.0, -.36), (.010, -.32), (-.008, -.30))):  # 髻下垂的两束
                a = k + A(s * .020, .010 + dx, -.004)
                h.card([a, a + A(s * .016, .004, -.02), a + A(s * .024, -.004, -.10), A(s * .098, a[1] - .020, -.20), A(s * .094, a[1] - .035, l)], [.012, .022, .026, .018], out=A(s * .35, -1, 0), cell=1, seg=9)
        for i, x in enumerate(np.linspace(-.047, .047, 19)):  # 空气刘海：里一层密，外一层疏，正好到眉毛
            end = .021 - abs(x) * .10 + h.rng.uniform(-.003, .003)
            lock(h, [(x * .55, .072, .006), (x * .80, .066, .016), (x * 1.0, .048, .015), (x * 1.08, .033, .011), (x * 1.10, end, .008)], wide=.013, n=2, jit=.0018, cells=(1, 2), seg=8, face=A(x * 6, -1, .2))
        both(h, [(.040, .066, .006), (.056, .048, .012), (.065, .018, .011), (.068, -.016, .010), (.062, -.046, .009), (.054, -.066, .009)], wide=.017, n=4, seg=11)  # 公主切似的鬓发，把脸修小
    cap = scalp_cap(ob, h, hairline(f, low), .0022 if rough < 2 else .006)
    if rough == 2:
        thin(cap, 160)
    return cap, h.build()


def lashes(d):
    """睫毛：沿眼皮边的一条，往外翘。"""
    v, f, uv = [], [], []
    ob_up, fy = d['up'] / 1000, d['ball']
    c = A(fy[0], fy[1] - d['eye'][1], fy[2] - d['eye'][2])
    r = fy[3]
    line = ob_up[np.linspace(3, len(ob_up) - 1, 12).astype(int)]
    skin = d['v'] - d['eye'] * A(0, 1, 1)
    skin = skin[(skin[:, 0] > 0) & (skin[:, 1] < .02)]
    for s in (1, -1):
        at = len(v)
        for i, (x, z) in enumerate(line):
            t = i / (len(line) - 1)
            near = np.exp(-(((skin[:, 0] - x) ** 2 + (skin[:, 2] - z) ** 2) / .0022 ** 2))
            y = float((skin[:, 1] * near).sum() / max(near.sum(), 1e-12)) - .0012
            long = .0062 * (.55 + .6 * t ** .7)
            way = A((x - c[0]) / r * .9 + .22 * t, -.80, .52)
            way /= np.linalg.norm(way)
            a = A(x, y, z + .0002)
            v += [a * A(s, 1, 1), (a + way * long * .6) * A(s, 1, 1), (a + way * long + A(0, 0, long * .22)) * A(s, 1, 1)]
            if i:
                u0, u1 = .755 + .24 * (i - 1) / 11, .755 + .24 * i / 11
                for k, (t0, t1) in enumerate(((.752, .87), (.87, .995))):
                    p = at + (i - 1) * 3 + k
                    f.append((p, p + 3, p + 4, p + 1) if s > 0 else (p, p + 1, p + 4, p + 3))
                    uv += [(u0, t0), (u1, t0), (u1, t1), (u0, t1)] if s > 0 else [(u0, t0), (u0, t1), (u1, t1), (u1, t0)]
    return lay(make('lash', np.array(v), f), uv)


def gear(key, ob):
    """不戴帽子时头上的东西：小冠、发带、花钗。颜色存在点上。"""
    h = Hair(ob, 1)
    gold, silver, red, jade, pink = A(.62, .38, .10), A(.52, .52, .52), hexed(0x9a2a22), hexed(0x9cc0a4), hexed(0xf0c9c4)
    if key not in KNOTS and key != 'scholar':
        return None
    k = h.on(KNOTS.get(key, A(0, .055, .080)), .008)
    c = Clay(tuple(k - A(.13, .09, .09)), tuple(k + A(.13, .12, .12)), .0014)
    ink = lambda p: np.tile(gold, (len(p), 1))
    if key in ('scholar', 'noble'):
        top = k + A(0, .002, .017)
        tilt = rot('x', -.30)
        shell = np.maximum(np.abs(c.egg(tuple(top), (.0265, .0275, .030), tilt)) - .0016, -(c.z - k[2] - .002))
        c.join(np.maximum(shell, c.z - top[2] - .017 + np.abs(c.x) * -.35))
        c.join(c.rod(tuple(top + A(-.055, 0, .0)), tuple(top + A(.055, 0, .002)), .0019, .0023), .001)
        c.join(c.egg(tuple(top + A(.057, 0, .002)), (.0062, .0045, .0050)), .002)
        ink = lambda p: np.where(np.abs(p[:, :1] - k[0]) > .031, jade, silver if key == 'scholar' else gold)
    elif key in ('ranger', 'swords'):
        a = np.linspace(0, 2 * math.pi, 25)
        for lift in (.010, .018):
            c.join(c.path([tuple(k + A(math.cos(q) * .0225, .004 + math.sin(q) * .0215, lift + .004 * math.sin(q))) for q in a], [.0052] * 25, k=.001, fine=2))
        for s in (1, -1):
            c.join(c.path([tuple(k + A(s * .012, .024, .012)), tuple(k + A(s * .034, .050, .016)), tuple(k + A(s * .046, .070, -.040)), tuple(k + A(s * .050, .076, -.080))], [.0040, .0080, .0072, .0050], (1, .28, 1), .003, 10), .001)
        ink = lambda p: np.tile(red if key == 'ranger' else hexed(0x3f6f86), (len(p), 1))
    elif key == 'lady':
        for x, y, z, size in ((.052, -.006, .004, .0105), (.040, -.016, .020, .0085), (.060, .008, -.008, .0080)):
            for q in np.linspace(0, 2 * math.pi, 6)[:-1]:
                c.join(c.egg(tuple(k + A(x + math.cos(q) * size * .55, y - .012 + math.cos(q) * size * .4, z + .012 + math.sin(q) * size * .75)), (size * .5, size * .28, size * .5)), .0008)
            c.join(c.ball(tuple(k + A(x + .002, y - .015, z + .012)), size * .24))
        c.join(c.rod(tuple(k + A(.040, -.006, .030)), tuple(k + A(-.078, -.014, .016)), .0014, .0019), .001)
        c.join(c.egg(tuple(k + A(-.080, -.014, .016)), (.0070, .0035, .0065)), .001)
        for m in (-1, 0, 1):
            c.join(c.rod(tuple(k + A(-.080 + m * .004, -.015, .012)), tuple(k + A(-.082 + m * .005, -.018, -.034 + abs(m) * .008)), .0009, .0009))
            c.join(c.ball(tuple(k + A(-.082 + m * .005, -.018, -.035 + abs(m) * .008)), .0021), .0005)
        c.join(np.maximum(np.abs(c.egg(tuple(k + A(0, -.012, .018)), (.030, .014, .016))) - .0014, -(c.z - k[2] - .012)))
        ink = lambda p: np.where((p[:, :1] - k[0]) > .030, pink, gold)
    else:
        knots = [h.on(A(s * .052, .030, .070), .010) for s in (1, -1)]
        c = Clay((-.135, -.10, .02), (.135, .10, .15), .0014)
        for s, q0 in zip((1, -1), knots):
            a = np.linspace(0, 2 * math.pi, 25)
            c.join(c.path([tuple(q0 + rot('y', s * .55) @ A(math.cos(q) * .0285, math.sin(q) * .0285, .001)) for q in a], [.0036] * 25, k=.001, fine=2))
            for m in (-1, 1):  # 蝴蝶结
                b = q0 + A(s * .012, -.030, -.004)
                c.join(c.path([tuple(b), tuple(b + A(m * .010, -.006, .008)), tuple(b + A(m * .020, -.002, .004)), tuple(b + A(m * .010, -.003, -.002)), tuple(b)], [.0022, .0040, .0046, .0036, .0022], (1, .6, 1), .002, 6), .001)
                c.join(c.path([tuple(b), tuple(b + A(m * .006, -.004, -.014)), tuple(b + A(m * .010, -.002, -.034))], [.0022, .0042, .0036], (1, .4, 1), .002, 6), .001)
        ink = lambda p: np.tile(red, (len(p), 1))
    ob_ = c.mesh('gear', 1)
    p = points(ob_)
    rgb = np.ones((len(p), 4))
    rgb[:, :3] = ink(p) * (1 + .12 * noise(p, 120, 1))[:, None]
    return colour(ob_, rgb)


def shade_of(obs):
    """每个点有多暗：耳后、下巴底、头发缝里。"""
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = 24
    if not s.world:
        s.world = bpy.data.worlds.new('w')
    s.world.light_settings.distance = .16
    s.render.bake.target = 'VERTEX_COLORS'
    out = []
    plain_ = bpy.data.materials.new('plain')
    for ob in obs:
        ob.data.color_attributes.new('Shade', 'FLOAT_COLOR', 'POINT')
        ob.data.color_attributes.active_color = ob.data.color_attributes['Shade']
        ob.data.color_attributes.render_color_index = ob.data.color_attributes.active_color_index
        if not ob.data.materials:
            ob.data.materials.append(plain_)
    for ob in obs:
        only(ob)
        bpy.ops.object.bake(type='AO')
        out.append(np.clip(colours(ob, 'Shade')[:, 0], 0, 1))
        ob.data.color_attributes.remove(ob.data.color_attributes['Shade'])
    return out


def weights(p, mane=False):
    """头跟着脖子转；脖根、披发的下半截跟着胸背。p 以两眼中间为原点。"""
    k = st(-p[:, 2], .10, .26) if mane else st(-p[:, 2], .105, .165)
    if mane:  # 贴着脸的碎发一直跟着头
        k = k * st(p[:, 1], .02, .08)
    b, w = np.zeros((len(p), 4)), np.zeros((len(p), 4))
    b[:, 0], b[:, 1] = 2, 1
    w[:, 1] = np.round(k * 255)
    w[:, 0] = 255 - w[:, 1]
    return b.astype('u1'), w.astype('u1')


def export(key):
    ob, d = head(key)
    f = key in WOMEN
    ball, lash = eyes(d), lashes(d)
    cap, cards = dress_hair(key, ob)
    more = gear(key, ob)
    made = {}
    to_body = lambda ob_: place(ob_, points(ob_) * SIZE_[f] + EYE_AT)

    def put(name, obs, mane=False, faces=None, dark=None, col=None):
        obs = [q for q in obs if q]
        if dark is None and not col:
            dark = shade_of(obs)
        for q, k in zip(obs, dark or []):
            at = q.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT') if 'Col' not in q.data.color_attributes else q.data.color_attributes['Col']
            at.data.foreach_set('color', np.repeat(np.clip(k, 0, 1), 4).astype('f4'))
        one = fuse(name, [copy(q) for q in obs]) if len(obs) > 1 else copy(obs[0], name)
        if faces:
            thin(one, faces)
        p = points(one)
        w = weights(p, mane)
        to_body(one)
        made[name] = tris(one, 'Col', w)
        drop(one)
    skin_dark = shade_of([q for q in (ob, cap, cards) if q])[0]
    skin_dark = .42 + .58 * skin_dark ** .8
    eye_dark = np.ones(len(ball.data.vertices))
    put('face', [ob, ball], dark=[skin_dark, eye_dark])
    put('face~mid', [ob, ball], faces=2100, dark=[skin_dark, eye_dark])
    put('face~far', [ob, ball], faces=460, dark=[skin_dark, eye_dark])
    if cap:
        dark = [np.ones(len(lash.data.vertices))] + [.30 + .70 * k for k in shade_of([cap, cards])]
        put('mane', [lash, cap, cards], True, dark=dark)
        for name, rough in (('mane~mid', 1), ('mane~far', 2)):
            a, b = dress_hair(key, ob, rough)
            put(name, ([lash] if rough == 1 else []) + [a, b], True, dark=([np.ones(len(lash.data.vertices))] if rough == 1 else []) + [.30 + .70 * k for k in shade_of([a, b])])
    else:
        put('mane', [lash], True, dark=[np.ones(len(lash.data.vertices))])
    if more:
        put('gear', [more], faces=900, col=True)
        put('gear~mid', [more], faces=260, col=True)
    write(OUT / 'heads' / f'{key}.bin', made, {})


def stage(key, at, hair=True, gear_=True):
    """摆好一个头给自己看。"""
    ob, d = head(key)
    f = key in WOMEN
    out = [ob, eyes(d), lashes(d)]
    if hair:
        out += [q for q in dress_hair(key, ob) if q]
    more = gear(key, ob) if hair and gear_ else None
    if more:
        dress(more, paint('Col', .35))
        place(more, points(more) + at)
        extra = [more]
    else:
        extra = []
    modify(ob, 'SUBSURF', levels=1, render_levels=1)
    skin, eye = material('skin', WORK / f'face-{key}_c.png', rough=.48, sss=.10), material('eye', WORK / f'face-{key}_c.png', rough=.12)
    mane = material('mane', WORK / 'hair.png', True, .38)
    n = mane.node_tree
    mix = n.nodes.new('ShaderNodeMix')
    mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
    mix.inputs[0].default_value = 1
    mix.inputs[7].default_value = (.13, .098, .083, 1)
    tex = [q for q in n.nodes if q.type == 'TEX_IMAGE'][0]
    n.links.new(tex.outputs['Color'], mix.inputs[6])
    n.links.new(mix.outputs[2], n.nodes['Principled BSDF'].inputs['Base Color'])
    n.nodes['Principled BSDF'].inputs['Anisotropic'].default_value = .5
    for q, m in zip(out, (skin, eye, mane, mane, mane)):
        q.data.materials.append(m)
        place(q, points(q) + at)
    return out + extra


if __name__ == '__main__':
    o = args()
    (OUT / 'heads').mkdir(parents=True, exist_ok=True)
    for one in o['only'].split(','):
        clean()
        say('——', one)
        export(one)
