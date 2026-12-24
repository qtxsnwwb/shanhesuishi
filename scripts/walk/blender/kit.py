"""在 Blender 里做街景零件的公用工具：用体积捏形状、简化、展开、烘焙、写成网页能读的零件库。
零件库一个文件一组：开头四个字节是目录多长，接着是目录（JSON），后面是压成整数的顶点；整个再用 gzip 压一遍。
坐标：Blender 里 z 朝上、正面朝 -y；写出去时换成网页的 y 朝上、正面朝 +z。"""
import gzip
import json
import math
import struct
import sys
import time
from pathlib import Path

import bpy
import numpy as np
import openvdb

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'public' / 'walk'
WORK = Path('D:/Projects/myProject/虹桥试做/work') if Path('D:/Projects/myProject/虹桥试做').exists() else ROOT / '.walk-work'
WORK.mkdir(exist_ok=True)
START = time.time()
A = lambda *v: np.array(v, float)


def args():
    rest = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return dict(a.split('=', 1) if '=' in a else (a, '1') for a in rest)


def say(*words):
    print(f'[{time.time() - START:5.1f}s]', *words, flush=True)


# ---------- 用体积捏形状：每个点到表面多远，里面是负数 ----------
class Clay:
    """一块空间里的形状。join 是接上去（k 是接缝多圆），cut 是挖掉。"""

    def __init__(self, low, high, step):
        self.low, self.step = np.array(low, float), step
        n = [int(math.ceil((b - a) / step)) + 1 for a, b in zip(low, high)]
        axes = [a + np.arange(m, dtype='f4') * step for a, m in zip(low, n)]
        self.x, self.y, self.z = np.meshgrid(*axes, indexing='ij', copy=False)
        self.d = np.full(n, 9., 'f4')

    def ball(self, c, r):
        return np.sqrt((self.x - c[0]) ** 2 + (self.y - c[1]) ** 2 + (self.z - c[2]) ** 2) - r

    def egg(self, c, r, turn=None):
        x, y, z = self.x - c[0], self.y - c[1], self.z - c[2]
        if turn is not None:
            m = np.asarray(turn, 'f4')
            x, y, z = (m[0, i] * x + m[1, i] * y + m[2, i] * z for i in range(3))
        k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2)
        k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)

    def rod(self, a, b, ra, rb=None, flat=(1, 1, 1)):
        """两头圆的棍子，粗细可以不一样。flat 把截面压扁。"""
        rb = ra if rb is None else rb
        a, b = np.array(a, float), np.array(b, float)
        ab = b - a
        px, py, pz = self.x - a[0], self.y - a[1], self.z - a[2]
        t = np.clip((px * ab[0] + py * ab[1] + pz * ab[2]) / max(1e-9, ab @ ab), 0, 1)
        return np.sqrt(((px - ab[0] * t) / flat[0]) ** 2 + ((py - ab[1] * t) / flat[1]) ** 2 + ((pz - ab[2] * t) / flat[2]) ** 2) - (ra + (rb - ra) * t)

    def path(self, points, radii, flat=(1, 1, 1), k=.004, fine=0):
        """一串棍子连成的线。fine 大于 0 时先按曲线插密。只算线附近的一块，快得多。"""
        if fine:
            points, radii = curve(points, radii, fine)
        pts = np.asarray(points, float)
        wide = max(radii) * max(1, *flat) + k + self.step * 3 + .012
        d = np.full(self.d.shape, 9., 'f4')
        for i in range(len(pts) - 1):
            lo = np.floor((np.minimum(pts[i], pts[i + 1]) - wide - self.low) / self.step).astype(int)
            hi = np.ceil((np.maximum(pts[i], pts[i + 1]) + wide - self.low) / self.step).astype(int) + 1
            at = tuple(slice(max(0, a), max(0, b)) for a, b in zip(lo, hi))
            part = Clay.__new__(Clay)
            part.x, part.y, part.z = self.x[at], self.y[at], self.z[at]
            if part.x.size == 0:
                continue
            d[at] = smin(d[at], part.rod(pts[i], pts[i + 1], radii[i], radii[i + 1], flat), k)
        return d

    def box(self, c, half, r=.004, turn=None):
        x, y, z = self.x - c[0], self.y - c[1], self.z - c[2]
        if turn is not None:
            m = np.asarray(turn, 'f4')
            x, y, z = (m[0, i] * x + m[1, i] * y + m[2, i] * z for i in range(3))
        q = [np.abs(v) - (h - r) for v, h in zip((x, y, z), half)]
        return np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r

    def join(self, d, k=0.):
        self.d = smin(self.d, d, k)
        return self

    def cut(self, d, k=0.):
        self.d = -smin(-self.d, d, k)
        return self

    def keep(self, d, k=0.):
        self.d = -smin(-self.d, -d, k)
        return self

    def mesh(self, name, smooth=0, at=0.):
        grid = openvdb.FloatGrid(9.)
        grid.copyFromArray(np.minimum(self.d - at, 9).astype('f4'))
        p, _, q = grid.convertToPolygons(0, 0)
        ob = make(name, np.asarray(p) * self.step + self.low, np.asarray(q).tolist())
        if smooth:
            relax(ob, smooth)
        return ob


def curve(points, radii, n):
    """过这些点的光滑曲线，每段分 n 小段。"""
    p = np.concatenate([np.asarray(points, float), np.asarray(radii, float)[:, None]], 1)
    p = np.concatenate([2 * p[:1] - p[1:2], p, 2 * p[-1:] - p[-2:-1]])
    out = []
    for i in range(1, len(p) - 2):
        for t in np.arange(n) / n:
            a, b, c, d = p[i - 1:i + 3]
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out = np.array(out + [p[-2]])
    return out[:, :3], np.maximum(out[:, 3], .0004)


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(k - np.abs(a - b), 0, None) / k
    return np.minimum(a, b) - h * h * k * .25


def rot(axis, angle):
    c, s = math.cos(angle), math.sin(angle)
    return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis])


def frame(way, up=(0, 0, 1)):
    """第三轴沿 way 的一组方向，给 egg、box 的 turn 用。"""
    w = np.array(way, float) / np.linalg.norm(way)
    a = np.cross(up, w)
    a = a / np.linalg.norm(a) if np.linalg.norm(a) > 1e-4 else A(1, 0, 0)
    return np.stack([a, np.cross(w, a), w], 1)


# ---------- 网格 ----------
def make(name, points, faces, uv=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(points, float).tolist(), [], faces)
    me.validate()
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    me.shade_smooth()
    if uv is not None:
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(uv, 'f4').ravel())
    return ob


def points(ob):
    v = np.empty(len(ob.data.vertices) * 3, 'f4')
    ob.data.vertices.foreach_get('co', v)
    return v.reshape(-1, 3).astype(float)


def place(ob, v):
    ob.data.vertices.foreach_set('co', np.asarray(v, 'f4').ravel())
    ob.data.update()
    return ob


def normals(ob):
    n = np.empty(len(ob.data.vertices) * 3, 'f4')
    ob.data.vertex_normals.foreach_get('vector', n)
    return n.reshape(-1, 3).astype(float)


def only(*obs):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[-1]


def modify(ob, kind, **set_):
    m = ob.modifiers.new('m', kind)
    for k, v in set_.items():
        setattr(m, k, v)
    only(ob)
    bpy.ops.object.modifier_apply(modifier=m.name)
    return ob


def relax(ob, times=4, amount=.5):
    return modify(ob, 'SMOOTH', factor=amount, iterations=times)


def thin(ob, faces, sym=False):
    """减到大约 faces 个三角面。"""
    now = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if now > faces:
        modify(ob, 'DECIMATE', ratio=faces / now, use_symmetry=sym, symmetry_axis='X')
    return ob


def copy(ob, name=None):
    new = ob.copy()
    new.data = ob.data.copy()
    new.name = name or ob.name + '_copy'
    bpy.context.scene.collection.objects.link(new)
    return new


def fuse(name, obs):
    obs = [o for o in obs if o]
    only(*obs)
    if len(obs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    ob.data.name = name
    return ob


def drop(*obs):
    for o in obs:
        me = o.data
        bpy.data.objects.remove(o)
        if me and me.users == 0:
            bpy.data.meshes.remove(me)


def prune(ob, bad):
    """删掉 bad 为真的点。"""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.flatnonzero(bad)], context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    return ob


def colour(ob, rgb, name='Col'):
    """每个点一个颜色（线性），rgb 是一个颜色或每点一个。第四格随便用（比如能不能染色）。"""
    n = len(ob.data.vertices)
    c = np.ones((n, 4), 'f4')
    rgb = np.asarray(rgb, float)
    c[:, :rgb.shape[-1]] = rgb
    at = ob.data.color_attributes.get(name) or ob.data.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', c.ravel())
    return ob


def colours(ob, name='Col'):
    c = np.empty(len(ob.data.vertices) * 4, 'f4')
    ob.data.color_attributes[name].data.foreach_get('color', c)
    return c.reshape(-1, 4)


def hexed(value):
    """0xRRGGBB 换成线性颜色。"""
    c = np.array([value >> 16, value >> 8 & 255, value & 255]) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def st(x, a, b):
    t = np.clip((np.asarray(x) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(p, scale, seed=0):
    """立体的平滑噪声，-1 到 1。"""
    q = np.asarray(p, float) * scale + seed * 17.31
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = ((i[:, 0] + dx) * 374761393 + (i[:, 1] + dy) * 668265263 + (i[:, 2] + dz) * 1274126177 + seed * 69069) & 0xffffffff
                h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out = out + w * (((h ^ (h >> 16)) & 0xffff) / 32767.5 - 1)
    return out


def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    return s


# ---------- 展开、烘焙 ----------
def unfold(ob, angle=66, gap=.006, grow=None):
    """展开成平面再排紧。grow(中心点数组, 面) 返回每个面放大几倍，脸上要细一些。"""
    only(ob)
    if not ob.data.uv_layers:
        ob.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=gap, area_weight=.3)
    bpy.ops.object.mode_set(mode='OBJECT')
    if grow is not None:
        me = ob.data
        n = len(me.loops)
        uv = np.empty(n * 2, 'f4')
        layer = me.uv_layers.active.data
        layer.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        count = np.empty(len(me.polygons), 'i4')
        me.polygons.foreach_get('loop_total', count)
        who = np.repeat(np.arange(len(me.polygons)), count)
        mid = np.empty(len(me.polygons) * 3, 'f4')
        me.polygons.foreach_get('center', mid)
        k = np.asarray(grow(mid.reshape(-1, 3)), float)
        # 连在一起的一片用同一个倍数，不然会撕开。
        owner = islands(me, uv, who)
        total = np.zeros(owner.max() + 1)
        size = np.zeros(owner.max() + 1)
        np.add.at(total, owner, k)
        np.add.at(size, owner, 1)
        uv *= (total / size)[owner][who][:, None]
        layer.foreach_set('uv', uv.ravel())
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(margin=gap, scale=True, rotate=True)
        bpy.ops.object.mode_set(mode='OBJECT')
    return ob


def islands(me, uv, who):
    """每个面属于展开图上的哪一片。"""
    verts = np.empty(len(me.loops), 'i4')
    me.loops.foreach_get('vertex_index', verts)
    key = np.concatenate([verts[:, None], np.round(uv * 4096).astype('i8')], 1)
    _, same = np.unique(key, axis=0, return_inverse=True)
    same = same.ravel()
    root = np.arange(len(me.polygons))
    first = np.full(same.max() + 1, 1 << 40)
    for _ in range(200):
        first[:] = 1 << 40
        np.minimum.at(first, same, root[who])
        new = root.copy()
        np.minimum.at(new, who, first[same])
        if (new == root).all():
            break
        root = new
    return np.unique(root, return_inverse=True)[1].ravel()


def paint(name='Col', rough=.9):
    """直接显示顶点颜色的料子。"""
    m = bpy.data.materials.get(f'paint-{name}') or bpy.data.materials.new(f'paint-{name}')
    m.use_nodes = True
    n = m.node_tree
    n.nodes.clear()
    out, bs, at = (n.nodes.new(k) for k in ('ShaderNodeOutputMaterial', 'ShaderNodeBsdfPrincipled', 'ShaderNodeVertexColor'))
    at.layer_name = name
    bs.inputs['Roughness'].default_value = rough
    n.links.new(at.outputs['Color'], bs.inputs['Base Color'])
    n.links.new(bs.outputs['BSDF'], out.inputs['Surface'])
    return m


def dress(ob, material):
    ob.data.materials.clear()
    ob.data.materials.append(material)
    return ob


def bake(high, low, size, reach=.02, samples=24, name='x', passes=('color', 'mask', 'normal', 'ao')):
    """把细模型的颜色、凹凸、暗部烘到粗模型的贴图上。返回一组 0 到 1 的数组，第一行在最上面。"""
    scene = bpy.context.scene
    scene.cycles.samples = 1
    m = bpy.data.materials.new('target')
    m.use_nodes = True
    node = m.node_tree.nodes.new('ShaderNodeTexImage')
    m.node_tree.nodes.active = node
    dress(low, m)
    b = scene.render.bake
    b.use_selected_to_active, b.cage_extrusion, b.max_ray_distance, b.margin = True, reach, reach * 2.5, 8
    emit = bpy.data.materials.new('emit')
    emit.use_nodes = True
    t = emit.node_tree
    t.nodes.clear()
    out, em, at = (t.nodes.new(k) for k in ('ShaderNodeOutputMaterial', 'ShaderNodeEmission', 'ShaderNodeVertexColor'))
    at.layer_name = 'Col'
    t.links.new(em.outputs[0], out.inputs[0])
    for o in high:
        dress(o, emit)
    done = {}
    for what in passes:
        im = bpy.data.images.new(f'{name}-{what}', size, size, float_buffer=True, alpha=False)
        im.colorspace_settings.name = 'Non-Color'
        node.image = im
        only(*high, low)
        for link in list(em.inputs['Color'].links):
            t.links.remove(link)
        t.links.new(at.outputs['Alpha' if what == 'mask' else 'Color'], em.inputs['Color'])
        scene.cycles.samples = samples if what == 'ao' else 1
        bpy.ops.object.bake(type={'color': 'EMIT', 'mask': 'EMIT', 'normal': 'NORMAL', 'ao': 'AO'}[what])
        a = np.empty(size * size * 4, 'f4')
        im.pixels.foreach_get(a)
        done[what] = a.reshape(size, size, 4)[::-1, :, :3].copy()
        bpy.data.images.remove(im)
    return done


def picture(array, path, linear=True, quality=82):
    """存图。Blender 自带的 Python 没有 Pillow，用 Blender 自己来存。"""
    h, w = array.shape[:2]
    a = np.clip(array, 0, 1)
    if linear:
        a = np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
    full = np.ones((h, w, 4), 'f4')
    full[..., :array.shape[2]] = a
    im = bpy.data.images.new('save', w, h, float_buffer=False, alpha=array.shape[2] == 4)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(full[::-1].ravel())
    im.filepath_raw = str(path)
    im.file_format = {'webp': 'WEBP', 'jpg': 'JPEG', 'png': 'PNG'}[str(path).rsplit('.', 1)[1]]
    im.save(quality=quality)
    bpy.data.images.remove(im)


# ---------- 写零件库 ----------
def tris(ob, colour_name=None, bones=None):
    """拆成网页要的样子：点、朝向、贴图坐标、颜色。朝向或贴图坐标不同的点分开存。"""
    me = ob.data
    me.calc_loop_triangles()
    n = len(me.loops)
    vert = np.empty(n, 'i4')
    me.loops.foreach_get('vertex_index', vert)
    nor = np.empty(n * 3, 'f4')
    me.corner_normals.foreach_get('vector', nor)
    cols = [np.round(nor.reshape(-1, 3) * 127).astype('i8')]
    uv = None
    if me.uv_layers:
        uv = np.empty(n * 2, 'f4')
        me.uv_layers.active.data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        cols.append(np.round(uv * 65536).astype('i8'))
    _, first, same = np.unique(np.concatenate([vert[:, None], *cols], 1), axis=0, return_index=True, return_inverse=True)
    tri = np.empty(len(me.loop_triangles) * 3, 'i4')
    me.loop_triangles.foreach_get('loops', tri)
    index = same.ravel()[tri]
    co = points(ob)[vert[first]]
    nn = nor.reshape(-1, 3)[first]
    turn = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    out = {'position': turn(co), 'normal': turn(nn)}
    if uv is not None:
        out['uv'] = uv[first]
    if colour_name:
        out['color'] = colours(ob, colour_name)[vert[first]]
    if bones is not None:
        out['bone'], out['load'] = bones[0][vert[first]], bones[1][vert[first]]
    # 按用到的先后重排，显卡读得顺。
    order = np.unique(index, return_index=True)
    rank = order[0][np.argsort(order[1])]
    back = np.empty(len(first), 'i4')
    back[rank] = np.arange(len(rank))
    return {k: v[rank] for k, v in out.items()}, back[index]


def write(path, parts, extra=None):
    """parts：名字 → (属性, 序号)。"""
    head, body, at = {'parts': {}, **(extra or {})}, [], 0

    def push(a):
        nonlocal at
        raw = a.tobytes()
        raw += b'\0' * (-len(raw) % 4)
        body.append(raw)
        here = at
        at += len(raw)
        return here
    for name, (attrs, index) in parts.items():
        item = {'n': int(len(attrs['position'])), 'i': int(len(index)), 'at': {}}
        for key, v in attrs.items():
            v = np.asarray(v)
            if key in ('position', 'uv'):
                lo, hi = v.min(0), v.max(0)
                size = np.maximum(hi - lo, 1e-6)
                item['at'][key] = [push(np.round((v - lo) / size * 65535).astype('<u2')), [round(float(x), 6) for x in lo], [round(float(x), 6) for x in size]]
            elif key == 'normal':
                item['at'][key] = [push(np.concatenate([np.round(np.clip(v, -1, 1) * 127), np.zeros((len(v), 1))], 1).astype('i1'))]
            elif key == 'color':
                item['at'][key] = [push(np.round(np.clip(v, 0, 1) * 255).astype('u1'))]
            else:
                item['at'][key] = [push(np.asarray(v).astype('u1'))]
        item['index'] = push(np.asarray(index).astype('<u2' if item['n'] < 65536 else '<u4'))
        head['parts'][name] = item
    text = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    raw = struct.pack('<I', len(text)) + text + b''.join(body)
    Path(path).write_bytes(gzip.compress(raw, 9, mtime=0))
    say('写出', Path(path).name, len(raw) // 1024, 'KB 压成', Path(path).stat().st_size // 1024, 'KB', {k: v['i'] // 3 for k, v in head['parts'].items()})


# ---------- 看样子 ----------
def look(path, eye, at, size=(900, 900), lens=50, samples=24, sun=(-40, 0, -35), view='AgX', power=3.2, sky=.75, clear=False):
    """拍一张，自己检查用。"""
    from mathutils import Vector
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples, s.cycles.use_denoising = samples, True
    cam = bpy.data.objects.get('eye') or bpy.data.objects.new('eye', bpy.data.cameras.new('eye'))
    if cam.name not in s.collection.objects:
        s.collection.objects.link(cam)
    cam.data.lens = lens
    cam.location = eye
    cam.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    s.camera = cam
    lamp = bpy.data.objects.get('sun') or bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    if lamp.name not in s.collection.objects:
        s.collection.objects.link(lamp)
    lamp.data.energy, lamp.data.angle = power, .03
    lamp.rotation_euler = [math.radians(v) for v in sun]
    if not s.world:
        s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (.62, .72, .86, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = sky
    s.render.resolution_x, s.render.resolution_y = size
    s.render.film_transparent = clear
    s.render.image_settings.file_format = 'PNG' if clear else 'JPEG'
    s.render.image_settings.color_mode = 'RGBA' if clear else 'RGB'
    lamp.data.angle = .5 if clear else .03  # 半身像用软一点的光
    s.view_settings.view_transform = view
    s.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
