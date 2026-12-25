"""提前算好一段街景的柔光：天光照得到多少、被太阳照亮的地面和墙又反回来多少。
blender -b --factory-startup -t 3 -P bake_scene.py -- 场景.json 出.npz --box=x0,z0,x1,z1 [--cell 1] [--spp 16] [--floor 0.15] [--only sky,sun,floor]
场景.json 由 export_scene.mjs 从网页里导出来，任何一座城都行。坐标照网页的：x 往东、y 往上、z 往南。
做法：空中每隔一格放六片极小的三角（上下东西南北各一片，自己不挡光），用 Cycles 算每一片收到多少光，就知道那一点四面八方的明暗。"""
import argparse
import base64
import json
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix

ap = argparse.ArgumentParser()
ap.add_argument('scene'); ap.add_argument('out'); ap.add_argument('--box', required=True, help='写成 --box=x0,z0,x1,z1')
ap.add_argument('--cell', type=float, default=1.); ap.add_argument('--rise', type=float, default=.75)
ap.add_argument('--low', type=float, default=-2.6); ap.add_argument('--high', type=float, default=7.)
ap.add_argument('--spp', type=int, default=16); ap.add_argument('--floor', type=float, default=.15); ap.add_argument('--only', default='solid,sky,sun,floor'); ap.add_argument('--threads', type=int, default=3)
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
x0, z0, x1, z1 = map(float, a.box.split(',')); T = time.time()
SUNS = {'dawn': (168, 74, 44), 'day': (-124, 170, 96), 'dusk': (-170, 58, 40), 'night': (-70, 160, 96)}  # 和 walk-sky.ts 的 LOOKS.from 一致
# 料子反光多少（灰度）；第二个数是透光多少（叶子、布）；第三个：是不是单片（两面都看得见，不能拿背面判断在不在墙里）
KINDS = [('leaf', .16, .55, 1), ('treecard', .14, .5, 1), ('turf', .18, .7, 1), ('spray', .16, .6, 1), ('hide', .2, .2, 1), ('scan-white', .42, 0, 0), ('scan-lime', .42, 0, 0), ('scan-redwall', .2, 0, 0), ('scan-stone', .34, 0, 0), ('scan-brick', .28, 0, 0), ('scan-thatch', .25, 0, 1), ('needle', .1, .5, 1), ('strand', .2, .6, 1), ('blade', .2, .8, 1), ('water', .1, 0, 1), ('soil', .26, 0, 1), ('tile', .13, 0, 1), ('ridge', .1, 0, 0), ('lay-white', .42, 0, 0), ('lay-redwall', .2, 0, 0), ('lay-stone', .34, 0, 0), ('lay-brick', .28, 0, 0), ('lay-mat', .3, .1, 1), ('lay-thatch', .25, 0, 1), ('rammed', .28, 0, 0), ('grain', .26, 0, 0), ('cloth', .4, .25, 1), ('facade', .3, 0, 0), ('rafters', .12, 0, 1), ('track', .2, 1, 1), ('mist', .3, 1, 1), ('lamp', .5, 1, 1), ('tint', .3, 0, 1)]
soft = lambda kind: next(((r, t, s) for k, r, t, s in KINDS if k in kind), (.28, 0, 0))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene; scene.render.engine = 'CYCLES'; c = scene.cycles; c.device = 'CPU'; c.samples = a.spp; c.max_bounces = 4; c.diffuse_bounces = 3; c.transparent_max_bounces = 12; c.use_adaptive_sampling = False; c.use_denoising = False
scene.render.threads_mode = 'FIXED'; scene.render.threads = a.threads
world = bpy.data.worlds.new('天'); scene.world = world; world.use_nodes = True; heaven = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND'); heaven.inputs[0].default_value = (1, 1, 1, 1)
paints = {}


def paint(kind):
    r, t, single = soft(kind)
    if (r, t, single) not in paints:
        m = bpy.data.materials.new(kind); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); link = m.node_tree.links.new
        out = n.new('ShaderNodeOutputMaterial'); body = n.new('ShaderNodeBsdfDiffuse'); body.inputs[0].default_value = (r, r, r, 1); last = body.outputs[0]
        if t:
            mix = n.new('ShaderNodeMixShader'); clear = n.new('ShaderNodeBsdfTransparent'); mix.inputs[0].default_value = t; link(last, mix.inputs[1]); link(clear.outputs[0], mix.inputs[2]); last = mix.outputs[0]
        # 背面发光的开关：查哪些格子埋在墙里时才打开
        add = n.new('ShaderNodeAddShader'); glow = n.new('ShaderNodeEmission'); back = n.new('ShaderNodeNewGeometry'); mul = n.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 0; mul.name = '背面'
        link(back.outputs['Backfacing'], mul.inputs[0]); link(mul.outputs[0], glow.inputs[1]); link(last, add.inputs[0]); link(glow.outputs[0], add.inputs[1]); link(add.outputs[0] if not single else last, out.inputs[0]); paints[(r, t, single)] = m
    return paints[(r, t, single)]


data = json.load(open(a.scene, encoding='utf8')); turn = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))); shapes = []
for g in data['geoms']:
    p = np.frombuffer(base64.b64decode(g['pos']), '<f4').reshape(-1, 3); i = np.frombuffer(base64.b64decode(g['idx']), '<u4').reshape(-1, 3)
    me = bpy.data.meshes.new('件'); me.vertices.add(len(p)); me.vertices.foreach_set('co', p.ravel()); me.loops.add(i.size); me.loops.foreach_set('vertex_index', i.ravel().astype('i4')); me.polygons.add(len(i)); me.polygons.foreach_set('loop_start', np.arange(0, i.size, 3, dtype='i4')); me.materials.append(paint(g['kind'])); me.update(); shapes.append(me)
lit = [np.array(q) for q in data.get('lamps', [])]
for g, e in data['items']:
    if data['geoms'][g]['r'] < .7 and any(np.abs(np.array(e[12:15]) - q).max() < .05 for q in lit): continue  # 灯笼自己不挡自己的光
    ob = bpy.data.objects.new('件', shapes[g]); ob.matrix_world = turn @ Matrix(np.array(e).reshape(4, 4).T.tolist()); scene.collection.objects.link(ob)
print('场景摆好', len(data['items']), '件', round(time.time() - T), '秒', flush=True)


def probe(at, ways, size=.012):
    """每个点朝 ways 的每个方向放一片小三角，返回一个物件。"""
    pts, dirs = np.repeat(at, len(ways), 0), np.tile(np.array(ways, float), (len(at), 1)); up = np.where(np.abs(dirs[:, 1:2]) > .5, [[1., 0, 0]], [[0, 1., 0]]); u = np.cross(up, dirs); v = np.cross(dirs, u); p = np.stack([pts + size * (u * np.cos(q) + v * np.sin(q)) for q in (0, 2.0944, 4.18879)], 1).reshape(-1, 3)
    me = bpy.data.meshes.new('探头'); me.vertices.add(len(p)); me.vertices.foreach_set('co', np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).astype('f4').ravel()); me.loops.add(len(p)); me.loops.foreach_set('vertex_index', np.arange(len(p), dtype='i4')); me.polygons.add(len(p) // 3); me.polygons.foreach_set('loop_start', np.arange(0, len(p), 3, dtype='i4'))
    me.color_attributes.new('光', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color_index = 0; m = bpy.data.materials.new('探头'); m.use_nodes = True; m.node_tree.nodes.clear(); o = m.node_tree.nodes.new('ShaderNodeOutputMaterial'); d = m.node_tree.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1); m.node_tree.links.new(d.outputs[0], o.inputs[0]); me.materials.append(m); me.update()
    ob = bpy.data.objects.new('探头', me); scene.collection.objects.link(ob); ob.visible_diffuse = ob.visible_glossy = ob.visible_transmission = ob.visible_shadow = ob.visible_volume_scatter = False; return ob


def lamps_on(on):
    for o in [o for o in scene.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    if not on: return
    bulb = bpy.data.lights.new('灯', 'POINT'); bulb.energy = 100; bulb.shadow_soft_size = .16
    for x, y, z in data.get('lamps', []):
        if x0 - 15 < x < x1 + 15 and z0 - 15 < z < z1 + 15: ob = bpy.data.objects.new('灯', bulb); ob.location = (x, -z, y); scene.collection.objects.link(ob)


def shine(ob, k, direct=True):
    t = time.time(); bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'} if direct else {'INDIRECT'}, target='VERTEX_COLORS'); v = np.empty(len(ob.data.loops) * 4, 'f4'); ob.data.color_attributes[0].data.foreach_get('color', v); v = v.reshape(-1, 3, 4)[..., 0].mean(1).reshape(-1, k); print('算完一遍', v.shape, round(time.time() - t, 1), '秒', flush=True); return v


def sun_on(way):
    for o in [o for o in scene.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    if not way: return
    light = bpy.data.lights.new('日', 'SUN'); light.energy = 1; light.angle = .02; ob = bpy.data.objects.new('日', light); w = np.array(way, float); w /= np.linalg.norm(w); from_ = Matrix.Identity(4); from mathutils import Vector
    ob.rotation_euler = Vector((w[0], -w[2], w[1])).to_track_quat('Z', 'Y').to_euler(); scene.collection.objects.link(ob)


todo = a.only.split(','); keep = {}
xs, ys, zs = np.arange(x0, x1 + 1e-6, a.cell), np.arange(a.low, a.high + 1e-6, a.rise), np.arange(z0, z1 + 1e-6, a.cell); grid = np.stack(np.meshgrid(ys, zs, xs, indexing='ij'), -1)[..., [2, 0, 1]].reshape(-1, 3); shape = (len(ys), len(zs), len(xs)); keep.update(xs=xs, ys=ys, zs=zs); print('格子', shape, grid.shape[0], flush=True)
SIX = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
if {'solid', 'sky', 'sun'} & set(todo):
    ob = probe(grid, SIX)
    if 'solid' in todo:
        heaven.inputs[1].default_value = 0; c.samples = 4; c.max_bounces = c.diffuse_bounces = 1
        for m in paints.values():
            if m.node_tree.nodes.get('背面'): m.node_tree.nodes['背面'].inputs[1].default_value = 1
        keep['solid'] = shine(ob, 6).reshape(*shape, 6)
        for m in paints.values():
            if m.node_tree.nodes.get('背面'): m.node_tree.nodes['背面'].inputs[1].default_value = 0
        c.samples = a.spp; c.max_bounces = 4; c.diffuse_bounces = 3
    if 'sky' in todo:
        heaven.inputs[1].default_value = 1; keep['sky'] = shine(ob, 6).reshape(*shape, 6)
    if 'sun' in todo:
        heaven.inputs[1].default_value = 0
        for name, way in list(SUNS.items())[:3]: sun_on(way); keep[f'sun_{name}'] = shine(ob, 6, False).reshape(*shape, 6)
        sun_on(None); lamps_on(True); keep['lamp'] = shine(ob, 6).reshape(*shape, 6); lamps_on(False)
    bpy.data.objects.remove(ob); np.savez_compressed(a.out, **keep)
if 'floor' in todo:
    f = data['floor']; high = np.frombuffer(base64.b64decode(f['y']), '<f4').reshape(f['h'], f['w']); i0, i1, k0, k1 = (int(np.clip(round(v), 0, m)) for v, m in (((x0 - f['x']) / f['step'], f['w']), ((x1 - f['x']) / f['step'] + 1, f['w']), ((z0 - f['z']) / f['step'], f['h']), ((z1 - f['z']) / f['step'] + 1, f['h']))); high = high[k0:k1, i0:i1]; f.update(x=f['x'] + i0 * f['step'], z=f['z'] + k0 * f['step'], w=i1 - i0, h=k1 - k0);  # 只算框里的
    fx, fz = np.meshgrid(f['x'] + np.arange(f['w']) * f['step'], f['z'] + np.arange(f['h']) * f['step']); heaven.inputs[1].default_value = 1
    ob = probe(np.stack([fx, high + .035, fz], -1).reshape(-1, 3), [(0, 1, 0)]); keep['floor'] = shine(ob, 1).reshape(f['h'], f['w']); keep['floor_y'] = high; keep['floor_box'] = np.array([f['x'], f['z'], f['step']]); heaven.inputs[1].default_value = 0; lamps_on(True); keep['floor_lamp'] = shine(ob, 1).reshape(f['h'], f['w'])
np.savez_compressed(a.out, **keep); print('全部完成', round(time.time() - T), '秒')
