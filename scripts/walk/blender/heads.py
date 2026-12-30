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


def collar(b, lady):
    """从完整的颈圈向下延伸到领内，不把原肩部压扁后逐面裁掉。"""
    import bmesh
    # 避开底模顶点密集的高度，两种头型的交线相邻点均相隔约三度以上。
    cut = -.117 if lady else -.1156
    bmesh.ops.bisect_plane(b, geom=list(b.verts)+list(b.edges)+list(b.faces),
                           plane_co=(0, 0, cut), plane_no=(0, 0, 1), clear_inner=True)
    ring = [e for e in b.edges if e.is_boundary and all(abs(v.co.z-cut) < 1e-6 for v in e.verts)]
    if not ring or len({v for e in ring for v in e.verts}) != len(ring):
        raise ValueError('领口截线不闭合')
    # 颈侧从耳后收进来，喉头仍保留原下颌的自然折转。
    width, depth = (.031, .037) if lady else (.035, .041)
    axis = .078
    for v in b.verts:
        x, y, z = v.co
        if z > -.058 or y < .010:
            continue
        k = float(F.st(-z, .061, -cut) * F.st(y, .010, .052 - .028*F.st(-z, .087, -cut)))
        r = math.hypot(x/width, (y-axis)/depth)
        if r > .25:
            v.co.x = x * (1-k+k/r)
            v.co.y = axis + (y-axis) * (1-k+k/r)
    # 截线以下共用上圈顶点。领内略放宽，骨骼权重继续按高度平滑交给胸骨。
    uv = b.loops.layers.uv.active
    for z, flare in ((-.132,1.005),(-.149,1.04),(-.165,1.09),(-.182,1.11)):
        ext = bmesh.ops.extrude_edge_only(b, edges=ring)['geom']
        for v in (q for q in ext if isinstance(q, bmesh.types.BMVert)):
            x, y, _ = v.co
            a = math.atan2(x/width, (axis-y)/depth)
            v.co = (width*flare*math.sin(a), axis-depth*flare*math.cos(a), z)
        for face in (q for q in ext if isinstance(q, bmesh.types.BMFace)):
            face.smooth = True
            angles = [math.atan2(v.co.x, axis-v.co.y)/(2*math.pi)+.5 for v in face.verts]
            for loop, u in zip(face.loops, angles):
                if u < max(angles)-.5:
                    u += 1
                loop[uv].uv = (F.NECK[0]+.004+.08*u, F.NECK[2]+.004+.08*max(0, (loop.vert.co.z+.180)/.130))
        ring = [e for e in ext if isinstance(e, bmesh.types.BMEdge) and e.is_boundary]
    b.normal_update()


def portrait_form(points_, key):
    """两位年轻女性的面部调整。脸皮、角膜、睫毛一起调整，眼睑保持闭合。"""
    if key not in ('girl', 'swords'):
        return points_
    sweet = key == 'girl'
    x,y,z = points_.T*1000
    ax = np.abs(x)
    front = F.st(y,42,7)
    sign = np.sign(x)
    # 眼角弧度由各自的睑线控制。水手服保留笑眼，洋装的下睑更低。
    eye = F.st(ax,4,14)*F.st(ax,56,43)*F.st(abs(z+1),19,7)*front
    dx = (ax-29)*(.045 if sweet else .055)*eye
    dz = ((z+1)*(.14 if sweet else .09) - (.36 if sweet else .16)*F.st(ax,26,44))*eye
    dy = -.36*eye
    # 圆脸五官重心略低，鼻尖向上。另一位保留较长的鼻梁。
    dz -= (5.4 if sweet else 2.7)*np.exp(-((z-3)/29)**2)*F.st(ax,67,42)*front
    nose = np.exp(-(ax/14)**4-((z+33)/10)**2)*front
    dx -= ax*(.105 if sweet else .055)*nose
    dy += (.72 if sweet else -.55)*nose
    dz += (1.6 if sweet else .15)*nose
    lip = np.exp(-((z+58)/13)**2)*front
    dx += (-.066 if sweet else -.015)*np.minimum(ax,18)*F.st(ax,34,19)*lip
    dz += (1.7 if sweet else .3)*lip*F.st(ax,38,16)
    # 把笑意送到眼下。下颌差异来自脸部截面，避免叠加两次。
    cheek = np.exp(-((ax-38)/18)**2-((z+29)/17)**2)*F.st(y,62,23)
    dx += (1.92 if sweet else .62)*cheek
    dy -= (2.45 if sweet else 1.86)*cheek
    dz += (.56 if sweet else .98)*cheek
    dz -= (.72 if sweet else .22)*np.exp(-((ax-40)/14)**2-((z-23)/6)**2)*front
    return points_ + np.column_stack((sign*dx,dy,dz))*.001


def head(key):
    """脸皮：点以两眼中间为原点。"""
    d = np.load(WORK / f'face-{key}.npz')
    v = d['v'] - d['eye'] * A(0, 1, 1)
    v = portrait_form(v, key)
    ob = make(f'face-{key}', v, [tuple(dict.fromkeys(f)) for f in d['faces']])
    lay(ob, d['uv'])
    import bmesh  # 脖子根往肩膀张开的那圈会伸到衣领外头，裁掉
    b = bmesh.new()
    b.from_mesh(ob.data)
    slim = json.loads((Path(__file__).parent / 'faces.json').read_text('utf8'))[key].get('style', {}).get('neck', 0)
    edge = .062 if not slim else .056 * (1 - slim) + .002
    wide = lambda f: (lambda c: (c.z < -.105 and abs(c.x) > edge) or (c.z < -.135 and c.y > .080 and abs(c.x) > .030) or (c.z < -.150 and c.y > .080))(f.calc_center_median())
    if key in LOW:
        collar(b, key in WOMEN)
    else:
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


def eyes(d, key=None):
    """眼珠：露在外头的那一面，贴图用脸上那张的一角。"""
    x, y, z, r = d['ball']
    y, z = y - d['eye'][1], z - d['eye'][2]
    ornate = key in LOW
    rows, cols = (13, 32) if ornate else (9, 20)
    focus = (.68 if key in WOMEN else .48) if ornate else .35
    raised = (.54 if key in WOMEN else .06) if ornate else .9
    if key in ('girl','swords'):
        focus = .84 if key == 'girl' else .91
        raised = .14 if key == 'girl' else .26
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
            u = ((v[i][0] - s * x) * 1000 + s * focus + 13) / 26
            t = ((v[i][2] - z) * 1000 - raised + 13) / 26  # 黑眼珠抬一点，让上眼皮盖住一线，不瞪眼
            if key in ('girl', 'swords'):
                # 抵消眼裂纵向放大，虹膜仍是圆形。
                u, t = .5+(u-.5)*.98, .5+(t-.5)*(1.064 if key == 'girl' else 1.015)
            uv.append((E0 + np.clip(u, .02, .98) * (E1 - E0), E2 + np.clip(t, .02, .98) * (E3 - E2)))
    if 'plug' in d.files:
        p, at, n = d['plug'], len(v), len(d['plug'])
        v = np.concatenate([v, p + A(0, 0, .0022), p - A(0, 0, .0022)])
        for i in range(n - 1):
            f.append([at + i, at + n + i, at + n + i + 1, at + i + 1])
            uv += [(.30, .50)] * 4  # 头皮那一片：深色、不反光
    return lay(make('eyes', portrait_form(v, key), f), uv)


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


def comb(h, female, knot, front=40, low=0., puff=.008, wide=.019, sides=True, under=True, bangs=False, split=0.):
    """沿头皮梳到发结。双马尾按中线分区，split 是单侧发结距中线的距离。"""
    way = knot - h.c
    for layer, (n, lift, w) in enumerate(((front, .0035, wide), (front - 8, puff, wide * 1.15))):
        for x, z in edge_points(female, n, layer, low):
            x += h.rng.normal(0, .0012)
            p = rim(h, x, z - layer * .0 + h.rng.normal(0, .0016) + layer * .010) - h.c
            k = abs(x) / .072
            end = way + A(np.sign(x) * (split + .012 * k), h.rng.normal(0, .006), h.rng.normal(0, .006))
            h.card(h.sweep(p, end, (.0012 if not layer else .003, lift + (.006 * (1 - k) if layer else puff * .5)), 9), [w * .85, w * 1.3, w * 1.15, w * .5], v=(.0, .85))
    if sides:  # 耳朵上方、耳后、后颈
        for s in (1, -1):
            for y, z in [(.008, .030), (.016, .022), (.024, .014), (.032, .008), (.042, .012), (.050, .022), (.060, .026), (.070, .024), (.080, .012), (.088, -.006), (.094, -.024), (.100, -.042)]:
                d = A(s * .078, y - h.c[1], z - h.c[2] + 0)
                h.card(h.sweep(d, way + A(s * (split + .010), h.rng.normal(0, .006), 0), (.001, puff * .7), 9), [wide * .8, wide * 1.2, wide * 1.1, wide * .5], v=(.0, .85))
        if under:
            for x, zz in [(x, zz) for zz in (-.092, -.070) for x in np.linspace(-.060, .060, 13)]:
                d = A(x, .085 - abs(x) * .3, zz + abs(x) * .35)
                h.card(h.sweep(d, way + A(x * .15 + np.sign(x)*split, 0, 0), (.001, puff * .7), 9), [wide * .8, wide * 1.25, wide * 1.1, wide * .5], v=(.02, .8))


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
    elif key in ('scholar', 'lady'):
        from court_hair import coiffure
        coiffure(h, f, low, comb, drape, tube)
    elif key in LOW:
        from ensemble_hair import coiffure
        coiffure(h, key, low, comb, drape, tube)
    edge = hairline(f, low)
    if key in LOW:
        # 有了耳后披发，底发不要越过耳垂，在侧脸留下一块深色方斑。
        def edge(d, p):
            return np.minimum(hairline(f, low)(d, p), np.maximum(p[:, 1] - .071, p[:, 2] + .015))
    cap = scalp_cap(ob, h, edge, .0022 if rough < 2 else .006)
    if rough == 2:
        thin(cap, 160)
    return cap, h.build()


def lashes(d, key=None):
    """睫毛：沿眼皮边的一条，往外翘。"""
    v, f, uv = [], [], []
    ob_up, fy = d['up'] / 1000, d['ball']
    c = A(fy[0], fy[1] - d['eye'][1], fy[2] - d['eye'][2])
    r = fy[3]
    shaped = key in LOW
    steps = 24 if shaped else 11
    line = ob_up[np.linspace(3, len(ob_up) - 1, steps + 1).astype(int)]
    skin = d['v'] - d['eye'] * A(0, 1, 1)
    skin = skin[(skin[:, 0] > 0) & (skin[:, 1] < .02)]
    for s in (1, -1):
        at = len(v)
        for i, (x, z) in enumerate(line):
            t = i / (len(line) - 1)
            near = np.exp(-(((skin[:, 0] - x) ** 2 + (skin[:, 2] - z) ** 2) / .0022 ** 2))
            y = float((skin[:, 1] * near).sum() / max(near.sum(), 1e-12)) - .0012
            long = .0062 * (.55 + .6 * t ** .7)
            if shaped:
                # 睫根压住上眼睑，内眼角的毛短，外侧顺着眼尾挑起。
                ball_y = c[1] - math.sqrt(max(0, r*r - (x-c[0])**2 - (z-c[2])**2))
                y = min(y + .00058, ball_y - .00035)
                long = (.0064 if key in WOMEN else .0041) * (.40 + .84*t) * (1-.17*t*t)
            way = A((x - c[0]) / r * .9 + .22 * t, -.80, .52)
            if shaped:
                way = A(.24 + .63*t, -.86, .36 + .05*t)
            way /= np.linalg.norm(way)
            a = A(x, y, z - .00021 if shaped else z + .0002)
            v += [a * A(s, 1, 1), (a + way * long * .6) * A(s, 1, 1), (a + way * long + A(0, 0, long * .22)) * A(s, 1, 1)]
            if i:
                u0, u1 = .755 + .24 * (i - 1) / steps, .755 + .24 * i / steps
                for k, (t0, t1) in enumerate(((.752, .87), (.87, .995))):
                    p = at + (i - 1) * 3 + k
                    f.append((p, p + 3, p + 4, p + 1) if s > 0 else (p, p + 1, p + 4, p + 3))
                    uv += [(u0, t0), (u1, t0), (u1, t1), (u0, t1)] if s > 0 else [(u0, t0), (u0, t1), (u1, t1), (u1, t0)]
    return lay(make('lash', portrait_form(np.array(v), key), f), uv)


def gear(key, ob, distant=False):
    if key in ('scholar', 'lady'):
        from court_hair import ornaments
        return ornaments(key == 'lady', distant)
    if key in LOW:
        from ensemble_hair import ornaments
        return ornaments(key, distant)
    return None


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
    ball, lash = eyes(d, key), lashes(d, key)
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
        if name == 'face' and key in LOW:
            # 只细分近景的脸皮。独立的角膜和口内衬保持原位，远景仍用原始网格。
            smooth_skin = copy(obs[0])
            modify(smooth_skin, 'SUBSURF', levels=1, render_levels=1, uv_smooth='PRESERVE_BOUNDARIES')
            thin(smooth_skin, 15500)
            one = fuse(name, [smooth_skin, copy(obs[1])])
        else:
            one = fuse(name, [copy(q) for q in obs]) if len(obs) > 1 else copy(obs[0], name)
        if faces:
            thin(one, faces)
        p = points(one)
        w = weights(p, mane)
        to_body(one)
        if key in LOW and name == 'face':
            # 低面数鼻翼下方有几处尖锐的折面，仅柔和这片的光照法线。
            n = normals(one)
            sel = np.where((abs(p[:,0]) < .021) & (p[:,1] < -.011) & (abs(p[:,2]+.037) < .014))[0]
            near = p[sel]
            weight = np.exp(-np.sum((near[:,None]-near[None,:])**2,axis=2)/.005**2)
            mean = weight @ n[sel]
            mean /= np.maximum(np.linalg.norm(mean,axis=1,keepdims=True),1e-6)
            mean += A(0,-.28,.14)
            k = np.exp(-((near[:,0]/.016)**2+((near[:,2]+(.041 if f else .045))/.009)**2))
            n[sel] += .84*k[:,None]*(mean-n[sel])
            n /= np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6)
            one.data.normals_split_custom_set_from_vertices(n.tolist())
        made[name] = tris(one, 'Col', w)
        drop(one)
    skin_dark = shade_of([q for q in (ob, cap, cards) if q])[0]
    skin_dark = .42 + .58 * skin_dark ** .8
    if key in LOW:
        # 鼻翼下缘本来就画了暗部，避免和顶点遮蔽相乘后出现两个黑点。
        x, y, z = points(ob).T
        bounce = np.exp(-((x/.014)**2 + ((z + (.041 if f else .045))/.008)**2))
        cheek = np.exp(-((x/.066)**4 + ((z+.026)/.065)**4)) * F.st(-y, -.008, .008)
        skin_dark += (1 - skin_dark) * (.64 * bounce * F.st(-y, .010, .020) + .29 * cheek)
    if key in ('girl', 'swords'):
        # 眉骨和眼下的补光，减轻刘海叠加烘焙阴影后出现的黑眼圈。
        fill = F.st(-y,-.020,.002)*F.st(abs(x),.064,.044)*F.st(abs(z),.063,.021)
        skin_dark += .66*(1-skin_dark)*fill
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
        put('gear', [more], faces=3800 if key in LOW else 900, col=True)
        more = gear(key, ob, distant=True)
        put('gear~mid', [more], faces=260, col=True)
    write(OUT / 'heads' / f'{key}.bin', made, {})


def stage(key, at, hair=True, gear_=True):
    """摆好一个头给自己看。"""
    ob, d = head(key)
    f = key in WOMEN
    out = [ob, eyes(d, key), lashes(d, key)]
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
