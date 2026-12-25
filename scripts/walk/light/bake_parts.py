"""给零件库里的每个零件算自己的缝隙有多暗（环境遮蔽），一个顶点一个数。
blender -b --factory-startup -t 3 -P bake_parts.py -- 出.npz build/hongqiao props/goods … [--spp 32] [--far 0.7]
名字是 public/walk/ 底下的零件库，不带 .bin。同一件东西的几种料子（'jar|pot'、'jar|cloth'）放在一起算；叶子不算。"""
import argparse
import gzip
import json
import struct
import sys
import time
from pathlib import Path

import bpy
import numpy as np

ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('kits', nargs='+'); ap.add_argument('--spp', type=int, default=12); ap.add_argument('--far', type=float, default=.7); ap.add_argument('--threads', type=int, default=3)
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:]); T = time.time(); WALK = Path(__file__).resolve().parents[3] / 'public' / 'walk'
LEAFY = {'leaf', 'needle', 'strand', 'blade', 'bark', 'track', 'lamp', 'water', 'lake'}
WHOLE = ('bridge-', 'shop-', 'house-')  # 虹桥那几样是按料子拆开存的，要拼回一整座再算
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; scene.render.engine = 'CYCLES'; c = scene.cycles; c.device = 'CPU'; c.samples = a.spp; c.use_adaptive_sampling = False; c.max_bounces = 0; scene.render.threads_mode = 'FIXED'; scene.render.threads = a.threads
world = bpy.data.worlds.new('天'); scene.world = world; world.light_settings.distance = a.far
mat = bpy.data.materials.new('灰'); groups = {}
for kit in a.kits:
    raw = gzip.decompress((WALK / f'{kit}.bin').read_bytes()); n = struct.unpack('<I', raw[:4])[0]; parts = json.loads(raw[4:4 + n])['parts']; base = 4 + n
    for full, it in parts.items():
        name, _, paint = full.partition('|'); at = it['at']
        if paint in LEAFY or 'color' not in at or name.startswith('house-远'): continue
        off, lo, size = at['position']; p = np.frombuffer(raw, '<u2', it['n'] * 3, base + off).reshape(-1, 3) / 65535 * size + lo
        i = np.frombuffer(raw, '<u2' if it['n'] < 65536 else '<u4', it['i'], base + it['index']).reshape(-1, 3).astype('i4'); nor = np.frombuffer(raw, 'i1', it['n'] * 4, base + at['normal'][0]).reshape(-1, 4)[:, :3]
        key = next((w for w in WHOLE if name.startswith(w)), name); groups.setdefault((kit, key), []).append((full, p, i, nor))
spots, verts, faces, count, x = [], [], [], 0, 0.
for (kit, key), items in groups.items():
    every = np.concatenate([p for _, p, _, _ in items]); lo, hi = every.min(0), every.max(0); shift = np.array([x - lo[0], 0, -lo[2]]); x += hi[0] - lo[0] + 3
    for full, p, i, nor in items:
        # 面的里外照法线摆正，不然算到背面去
        f = np.cross(p[i[:, 1]] - p[i[:, 0]], p[i[:, 2]] - p[i[:, 0]]); wrong = (f * nor[i].sum(1)).sum(1) < 0; i = i.copy(); i[wrong] = i[wrong][:, [0, 2, 1]]
        spots.append((kit, full, count, len(p))); verts.append(p + shift); faces.append(i + count); count += len(p)
    if key not in WHOLE and abs(lo[1]) < .06 and hi[1] > .1:  # 落地的东西，底下垫一块地
        m = .9; q = np.array([[lo[0] - m, lo[1] - .004, lo[2] - m], [lo[0] - m, lo[1] - .004, hi[2] + m], [hi[0] + m, lo[1] - .004, hi[2] + m], [hi[0] + m, lo[1] - .004, lo[2] - m]]) + shift; verts.append(q); faces.append(np.array([[0, 1, 2], [0, 2, 3]]) + count); count += 4
p = np.concatenate(verts); i = np.concatenate(faces); me = bpy.data.meshes.new('件'); me.vertices.add(len(p)); me.vertices.foreach_set('co', np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).astype('f4').ravel()); me.loops.add(i.size); me.loops.foreach_set('vertex_index', i.ravel().astype('i4')); me.polygons.add(len(i)); me.polygons.foreach_set('loop_start', np.arange(0, i.size, 3, dtype='i4')); me.materials.append(mat); me.update()
ob = bpy.data.objects.new('件', me); scene.collection.objects.link(ob); print(len(spots), '件', len(p), '点', len(i), '面', flush=True)
# 不直接算顶点：柱脚、梁头埋在别的东西里，顶点会算成全黑，一整根都跟着黑。
# 改成在每个面里头撒几个点来算，再反过来求每个顶点取多少，画出来才和撒的点最接近。
rng = np.random.default_rng(7); tri = p[i]; n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); area = np.linalg.norm(n, axis=1); n = n / np.maximum(area, 1e-12)[:, None]; good = area > 1e-9
K = 4; which = np.repeat(np.nonzero(good)[0], K); base = np.tile(np.array([[.6, .2, .2], [.2, .6, .2], [.2, .2, .6], [1 / 3] * 3]), (good.sum(), 1)); bary = base * .8 + .2 * rng.dirichlet((1, 1, 1), len(which)); at = (tri[which] * bary[..., None]).sum(1) + n[which] * .003
m = n[which]; up = np.where(np.abs(m[:, 1:2]) > .5, [[1., 0, 0]], [[0, 1., 0]]); u = np.cross(up, m); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(m, u); q = np.stack([at + .0015 * (u * np.cos(t) + w * np.sin(t)) for t in (0, 2.0944, 4.18879)], 1).reshape(-1, 3)
pm = bpy.data.meshes.new('探头'); pm.vertices.add(len(q)); pm.vertices.foreach_set('co', np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1).astype('f4').ravel()); pm.loops.add(len(q)); pm.loops.foreach_set('vertex_index', np.arange(len(q), dtype='i4')); pm.polygons.add(len(q) // 3); pm.polygons.foreach_set('loop_start', np.arange(0, len(q), 3, dtype='i4')); pm.materials.append(mat); pm.color_attributes.new('光', 'FLOAT_COLOR', 'CORNER'); pm.color_attributes.active_color_index = 0; pm.update()
po = bpy.data.objects.new('探头', pm); scene.collection.objects.link(po); po.visible_diffuse = po.visible_shadow = po.visible_glossy = po.visible_transmission = False; po.select_set(True); bpy.context.view_layer.objects.active = po
bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); v = np.empty(len(q) * 4, 'f4'); pm.color_attributes[0].data.foreach_get('color', v); v = v.reshape(-1, 3, 4)[..., 0].mean(1).astype(float); print('撒了', len(v), '个点', round(time.time() - T), '秒；最暗', v.min().round(3), flush=True)
corner = i[which]; heavy = np.repeat(area[good], K) / K; mass = np.bincount(corner.ravel(), (bary * heavy[:, None]).ravel(), len(p)); mean = np.where(mass > 0, np.bincount(corner.ravel(), (bary * (heavy * v)[:, None]).ravel(), len(p)) / np.maximum(mass, 1e-15), 1.)
LAM = .06; f = lambda x: np.bincount(corner.ravel(), (bary * (heavy * (x[corner] * bary).sum(1))[:, None]).ravel(), len(p)) + LAM * mass * x + 1e-12 * x; rhs = np.bincount(corner.ravel(), (bary * (heavy * v)[:, None]).ravel(), len(p)) + LAM * mass * mean + 1e-12 * mean
x = mean.copy(); r = rhs - f(x); pre = 1 / np.maximum(mass, 1e-12); z = r * pre; d = z.copy(); rz = r @ z
for _ in range(60):
    if rz < 1e-14: break
    g = f(d); k = rz / (d @ g); x += k * d; r -= k * g; z = r * pre; new = r @ z; d = z + new / rz * d; rz = new
ao = np.clip(x, 0, 1); err = np.sqrt(np.average(((x[corner] * bary).sum(1) - v) ** 2, weights=heavy))
np.savez_compressed(a.out, spots=np.array(json.dumps(spots, ensure_ascii=False)), ao=ao.astype('f4')); print('完成', round(time.time() - T), '秒；平均', ao.mean().round(3), '误差', err.round(3))
