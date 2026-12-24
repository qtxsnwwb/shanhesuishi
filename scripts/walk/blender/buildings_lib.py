"""做房子零件的小工具。坐标直接用网页那一套：x 向右，y 朝上，z 朝外（正面）。写成 Blender 网格时才换轴。
贴图坐标：木头 v 顺着长边、1 单位 1 米；瓦 1 单位 2.4 米；其余 1 单位 1 米。"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from kit import *  # noqa: E402,F401,F403

TILE = 2.4


def spin(axis, a):
    """网页坐标里的转动。"""
    return rot(axis, a)


class Part:
    """一种料子的一块：攒面，最后变成网格。"""

    def __init__(self):
        self.v, self.f, self.t = [], [], []

    def face(self, pts, uv):
        n = len(self.v)
        self.v += [tuple(map(float, p)) for p in pts]
        self.f.append(tuple(range(n, n + len(pts))))
        self.t += [tuple(map(float, q)) for q in uv]
        return self

    def quad(self, a, b, c, d, uv=None, unit=1.):
        a, b, c, d = (np.array(q, float) for q in (a, b, c, d))
        if uv is None:
            w, h = np.linalg.norm(b - a) / unit, np.linalg.norm(d - a) / unit
            uv = [(0, 0), (w, 0), (w, h), (0, h)]
        return self.face([a, b, c, d], uv)

    def box(self, w, h, d, at=(0, 0, 0), turn=None, skip='', top=1., bottom=1., cut=0.):
        """盒子，at 是底面正中。skip 里写不要哪几面：l r b(底) t(顶) k(背) f(前)。top、bottom 是上下口缩放，cut 是把前面竖棱削掉多少。"""
        m = np.eye(3) if turn is None else np.asarray(turn)
        at = np.array(at, float)
        p = lambda x, y, z: m @ np.array([x, y, z], float) + at
        X = lambda s: (w / 2 * s)
        kt = top if isinstance(top, tuple) else (top, top)
        kb = bottom if isinstance(bottom, tuple) else (bottom, bottom)
        c = lambda sx, y, sz: p(sx * w / 2 * (kt if y else kb)[0], y * h, sz * d / 2 * (kt if y else kb)[1])
        long = int(np.argmax([w, h, d]))

        def put(pts, a, b, la, lb):
            """a、b 两条边各顺着哪根轴；长边放在 v。"""
            uv = [(0, 0), (la, 0), (la, lb), (0, lb)]
            if a == long and b != long:
                uv = [(y, x) for x, y in uv]
            self.face(pts, uv)
        if 'f' not in skip:
            if cut:
                k = cut / (w / 2)
                e = cut
                q = lambda sx, y: p(sx * (w / 2 - e), y * h, d / 2)
                r = lambda sx, y: p(sx * w / 2, y * h, d / 2 - e)
                put([q(-1, 0), q(1, 0), q(1, 1), q(-1, 1)], 0, 1, w, h)
                put([q(1, 0), r(1, 0), r(1, 1), q(1, 1)], 2, 1, e * 1.4, h)
                put([r(-1, 0), q(-1, 0), q(-1, 1), r(-1, 1)], 2, 1, e * 1.4, h)
            else:
                put([c(-1, 0, 1), c(1, 0, 1), c(1, 1, 1), c(-1, 1, 1)], 0, 1, w, h)
        if 'k' not in skip:
            put([c(1, 0, -1), c(-1, 0, -1), c(-1, 1, -1), c(1, 1, -1)], 0, 1, w, h)
        z1 = lambda y: 1 if not cut else (d / 2 - cut) / (d / 2)
        if 'r' not in skip:
            put([c(1, 0, z1(0)), c(1, 0, -1), c(1, 1, -1), c(1, 1, z1(1))], 2, 1, d, h)
        if 'l' not in skip:
            put([c(-1, 0, -1), c(-1, 0, z1(0)), c(-1, 1, z1(1)), c(-1, 1, -1)], 2, 1, d, h)
        if 't' not in skip:
            put([c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)], 0, 2, w, d)
        if 'b' not in skip:
            put([c(-1, 0, -1), c(1, 0, -1), c(1, 0, 1), c(-1, 0, 1)], 0, 2, w, d)
        return self

    def beam(self, a, b, w, h, skip='', top=1., up=(0, 1, 0)):
        """从 a 到 b 一根方木，w 横宽、h 高。"""
        a, b = np.array(a, float), np.array(b, float)
        way = b - a
        long = np.linalg.norm(way)
        way = way / long
        side = np.cross(way, up)
        side = side / np.linalg.norm(side) if np.linalg.norm(side) > 1e-5 else A(1, 0, 0)
        lift = np.cross(side, way)
        # 盒子自己的 y 顺着 way
        return self.box(w, long, h, a, np.stack([side, way, lift], 1), skip, top)

    def lathe(self, prof, n, a0=0., a1=2 * math.pi, at=(0, 0, 0), cap=False, wob=None, sx=1., sz=1.):
        """绕竖轴转一圈。prof 是 (半径, 高)，从下往上。"""
        ring = []
        run = 0
        for i, (r, y) in enumerate(prof):
            if i:
                run += math.hypot(r - prof[i - 1][0], y - prof[i - 1][1])
            row = []
            for k in range(n + 1):
                a = a0 + (a1 - a0) * k / n
                rr = r * (wob(a, i) if wob else 1)
                row.append(((at[0] + math.sin(a) * rr * sx, at[1] + y, at[2] + math.cos(a) * rr * sz), (a * max(q[0] for q in prof), run)))
            ring.append(row)
        for lo, hi in zip(ring, ring[1:]):
            for k in range(n):
                q = [lo[k], lo[k + 1], hi[k + 1], hi[k]]
                if math.dist(q[2][0], q[3][0]) < 1e-6:
                    q = q[:3]
                elif math.dist(q[0][0], q[1][0]) < 1e-6:
                    q = [q[0], q[2], q[3]]
                self.face([x[0] for x in q], [x[1] for x in q])
        if cap and prof[-1][0] > 1e-4:
            self.face([x[0] for x in ring[-1][:-1]], [(x[0][0], x[0][2]) for x in ring[-1][:-1]])
        return self

    def slab(self, poly, depth, at=(0, 0, 0), turn=None, back=True, rim=True, long='x', skip=()):
        """侧影拉厚：poly 是逆时针的 (x, y)，沿 z 拉 depth，居中。long 是木纹顺哪边。skip 是不要边上的哪几段。"""
        m = np.eye(3) if turn is None else np.asarray(turn)
        at = np.array(at, float)
        p = lambda x, y, z: m @ np.array([x, y, z], float) + at
        h = depth / 2
        tex = (lambda x, y: (y, x)) if long == 'x' else (lambda x, y: (x, y))
        self.face([p(x, y, h) for x, y in poly], [tex(x, y) for x, y in poly])
        if back:
            self.face([p(x, y, -h) for x, y in reversed(poly)], [tex(x, y) for x, y in reversed(poly)])
        if rim:
            run = 0
            for i, (a, b) in enumerate(zip(poly, poly[1:] + poly[:1])):
                l = math.dist(a, b)
                if i not in skip and l > 1e-6:
                    self.face([p(*a, h), p(*a, -h), p(*b, -h), p(*b, h)], [(0, run), (depth, run), (depth, run + l), (0, run + l)])
                run += l
        return self

    def sweep(self, prof, x0=-.5, x1=.5, ends=True, closed=False, unit=1., along='x'):
        """截面 prof（(z, y)，从正面底下往上再到背后）顺着 x 拉长。v 顺长。"""
        pts = list(prof)
        pairs = list(zip(pts, pts[1:] + (pts[:1] if closed else [])))
        if not closed:
            pairs = pairs[:len(pts) - 1]
        run = 0
        q = (lambda x, z, y: (x, y, z)) if along == 'x' else (lambda x, z, y: (-z, y, x))
        for a, b in pairs:
            l = math.dist(a, b)
            self.face([q(x0, *a), q(x1, *a), q(x1, *b), q(x0, *b)], [(run / unit, x0 / unit), (run / unit, x1 / unit), ((run + l) / unit, x1 / unit), ((run + l) / unit, x0 / unit)])
            run += l
        if ends:
            self.face([q(x1, *a) for a in pts], [(a[0] / unit, a[1] / unit) for a in pts])
            self.face([q(x0, *a) for a in reversed(pts)], [(a[0] / unit, a[1] / unit) for a in reversed(pts)])
        return self

    def add(self, other, turn=None, at=(0, 0, 0), scale=(1, 1, 1)):
        m = (np.eye(3) if turn is None else np.asarray(turn)) @ np.diag(scale)
        n = len(self.v)
        self.v += [tuple(m @ np.array(p) + np.array(at, float)) for p in other.v]
        flip = np.linalg.det(m) < 0
        i = 0
        for f in other.f:
            t = other.t[i:i + len(f)]
            i += len(f)
            f = tuple(q + n for q in f)
            self.f.append(f[::-1] if flip else f)
            self.t += t[::-1] if flip else t
        return self

    def squash(self, w, h, d=1.):
        """按参考尺寸做好的，缩成 1 单位大。"""
        self.v = [(x / w, y / h, z / d) for x, y, z in self.v]
        return self

    def warp(self, fn):
        self.v = [tuple(fn(*p)) for p in self.v]
        return self

    def tris(self):
        return sum(len(f) - 2 for f in self.f)

    def object(self, name, angle=38):
        ob = make(name, [(x, -z, y) for x, y, z in self.v], self.f)
        if len(ob.data.loops) != len(self.t):
            raise SystemExit(f'{name} 有坏面')
        ob.data.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(self.t, 'f4').ravel())
        only(ob)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.remove_doubles(threshold=1e-5)
        bpy.ops.object.mode_set(mode='OBJECT')
        ob.data.set_sharp_from_angle(angle=math.radians(angle))
        return ob


def carved(clay, name, faces, unit=1., smooth=1, angle=70):
    """捏出来的东西：减面，按朝向给一套贴图坐标。clay 用 Blender 坐标。"""
    ob = thin(clay.mesh(name, smooth), faces)
    me = ob.data
    layer = me.uv_layers.new(name='UVMap').data
    co = points(ob)
    for p in me.polygons:
        n = np.abs(np.array(p.normal))
        a, b = [(1, 2), (0, 2), (0, 1)][int(np.argmax(n))]
        for l in p.loop_indices:
            q = co[me.loops[l].vertex_index]
            layer[l].uv = (q[a] / unit, q[b] / unit)
    me.set_sharp_from_angle(angle=math.radians(angle))
    return ob


def plainly(ob):
    """金色料子带瓦垄贴图：脊、兽、塔刹、门钉不该有条纹，贴图坐标全收到一块筒瓦背的正中去。"""
    layer = ob.data.uv_layers.active.data
    uv = np.empty(len(layer) * 2, 'f4')
    layer.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    uv = np.stack([.0625 + .007 * np.sin(uv[:, 0] * 9), .062 + .035 * np.sin(uv[:, 1] * 9)], 1)
    layer.foreach_set('uv', uv.astype('f4').ravel())


class Box:
    """一个零件库文件。"""

    def __init__(self, name, title):
        self.name, self.title, self.parts, self.info = name, title, {}, {}

    def put(self, part, info=None, angle=38, **paints):
        """part 零件名；paints 料子=Part 或网格。"""
        size = None
        for paint, b in paints.items():
            key = f'{part}|{paint}'
            ob = b.object(key, angle) if isinstance(b, Part) else b
            if paint == 'gold' and not part.startswith(('lane', 'drip')):
                plainly(ob)
            self.parts[key] = ob
            q = points(ob)
            lo, hi = q.min(0), q.max(0)
            lo, hi = np.array([lo[0], lo[2], -hi[1]]), np.array([hi[0], hi[2], -lo[1]])
            size = (lo, hi) if size is None else (np.minimum(size[0], lo), np.maximum(size[1], hi))
        note = {'low': [round(float(v), 3) for v in size[0]], 'high': [round(float(v), 3) for v in size[1]]}
        note.update(info or {})
        self.info[part] = note
        return self

    def save(self):
        folder = OUT / 'build'
        folder.mkdir(parents=True, exist_ok=True)
        write(folder / f'{self.name}.bin', {k: tris(o) for k, o in self.parts.items()}, {'title': self.title, 'info': self.info})


# ---------- 看样子用的料子 ----------
SHOW = {'wood': (0x8d4331, 'wood'), 'dark': (0x6f5341, 'wood'), 'dou': (0x8d4331, 'wood'), 'tile': (0xffffff, 'tile'), 'gold': (0xd99a2c, 'tile'), 'ridge': (0x565d5f, None), 'stone': (0xf0e6d2, 'stone'), 'brick': (0xf2f0ea, 'brick'), 'earth': (0xf2e6d4, 'rammed'), 'white': (0xe9dfc9, 'plaster'), 'redwall': (0xa8463a, 'plaster'), 'thatch': (0xffffff, 'thatch'), 'under': (0x6b4a36, None), 'glaze': (0x7b4a2a, None), 'ground': (0xffffff, 'earth')}
UNIT = {'stone': 2.4, 'brick': 2.4, 'rammed': 3, 'plaster': 3, 'thatch': 1.5, 'earth': 3}


def stuff(paint, era='tang'):
    name = f'show-{paint}-{era}'
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    bs = t.nodes['Principled BSDF']
    rgb, tex = SHOW[paint]
    if paint == 'dou' and era == 'ming':
        rgb = 0x3f7480
    if paint == 'wood' and era in ('song', 'ming', 'han'):
        rgb = {'song': 0x7d4030, 'ming': 0x96362a, 'han': 0x7c4a36}[era]
    c = hexed(rgb)
    bs.inputs['Roughness'].default_value = .85
    if not tex:
        bs.inputs['Base Color'].default_value = (*c, 1)
        return m
    im = t.nodes.new('ShaderNodeTexImage')
    im.image = bpy.data.images.load(str(OUT / f'{tex}_d.webp'), check_existing=True)
    co, mp = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeMapping')
    if tex in UNIT:
        im.projection = 'BOX'
        im.projection_blend = .1
        mp.inputs['Scale'].default_value = (1 / UNIT[tex],) * 3
        geo = t.nodes.new('ShaderNodeNewGeometry')
        t.links.new(geo.outputs['Position'], mp.inputs['Vector'])
    else:
        mp.inputs['Scale'].default_value = (1, .5, 1) if tex == 'wood' else (2, 2, 1)
        t.links.new(co.outputs['UV'], mp.inputs['Vector'])
    t.links.new(mp.outputs[0], im.inputs[0])
    mix = t.nodes.new('ShaderNodeMix')
    mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1
    sock = [s for s in mix.inputs if s.type == 'RGBA']
    t.links.new(im.outputs[0], sock[0])
    sock[1].default_value = (*(c * (1.35 if tex == 'wood' else 1.)), 1)
    t.links.new([s for s in mix.outputs if s.type == 'RGBA'][0], bs.inputs['Base Color'])
    return m


def stand(ob, paint, era='tang', at=(0, 0, 0), turn=0., scale=(1, 1, 1), warp=None, matrix=None):
    """照网页的摆法摆一件（只为看图）。"""
    new = copy(ob)
    dress(new, stuff(paint, era))
    p = points(new)
    p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1) * np.array(scale)
    if warp:
        p = warp(p)
    if matrix is not None:
        p = p @ np.asarray(matrix).T
    p = p @ spin('y', turn).T + np.array(at)
    return place(new, np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1))


def shoot(name, eye, at, size=(1200, 760), lens=42, samples=20, sun=(52, 0, 32)):
    e, a = (eye[0], -eye[2], eye[1]), (at[0], -at[2], at[1])
    look(WORK / f'build-{name}.jpg', e, a, size, lens, samples, sun)
    say('图', name)
