"""看上了颜色的石头：blender -b -P stones_look.py -- set=taihu only=独乐峰,花台石圈 out=名字 eyes=x,y,z,看x,y,z,角;…
贴图用 public/walk/stone 里拼好的总图。只是自己检查用，成品以网站里拍的为准。"""
import importlib
import json
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit  # noqa: E402

opt = kit.args()
which = opt.get('set', 'taihu')
lib = importlib.import_module(f'stones_{which}')
CACHE = Path('D:/Projects/myProject/虹桥试做/石头/cache')
plan = json.loads((CACHE / f'{which}.json').read_text(encoding='utf8'))
W, H = plan['w'], plan['h']
kit.clean()
have = {k: dict(np.load(CACHE / f'{k}.npz')) for k in plan['where']}
m = bpy.data.materials.new('stone')
m.use_nodes = True
t = m.node_tree
b = t.nodes['Principled BSDF']
b.inputs['Roughness'].default_value = .93
for tag, colour in (('d', True), ('n', False)):
    n = t.nodes.new('ShaderNodeTexImage')
    n.image = bpy.data.images.load(str(kit.OUT / 'stone' / f'{which}_{tag}.webp'))
    n.image.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    if colour:
        t.links.new(n.outputs[0], b.inputs['Base Color'])
    else:
        s, c, k = (t.nodes.new(v) for v in ('ShaderNodeSeparateColor', 'ShaderNodeCombineColor', 'ShaderNodeNormalMap'))
        c.inputs[2].default_value = 1.
        t.links.new(n.outputs[0], s.inputs[0])
        t.links.new(s.outputs[0], c.inputs[0])
        t.links.new(s.outputs[1], c.inputs[1])
        t.links.new(c.outputs[0], k.inputs['Color'])
        t.links.new(k.outputs[0], b.inputs['Normal'])
for name in opt['only'].split(','):
    name, *at = name.split('@')
    dx, dy = map(float, at[0].split('/')) if at else (0, 0)
    hill = lib.PILES[name](have) if name in lib.PILES else None
    bits = hill.out if hill else [(name, (0, 0, 0), np.eye(3), (1, 1, 1))]
    P, T, U, n = [], [], [], 0
    for kind, move, turn, size in bits:
        one = have[kind]
        x, y, s = plan['where'][kind]
        p, tri, uv = (one['co'] * np.asarray(size)) @ np.asarray(turn).T + np.asarray(move), one['tri'], one['uv']
        uv = np.stack([(x + uv[..., 0] * s) / W, 1 - (y + (1 - uv[..., 1]) * s) / H], -1)
        if hasattr(hill, 'cull'):
            keep = hill.cull(p, tri)
            tri, uv = tri[keep], uv[keep]
        P.append(p), T.append(tri + n), U.append(uv)
        n += len(p)
    ob = kit.make(name, np.concatenate(P) + (dx, dy, 0), np.concatenate(T).tolist(), np.concatenate(U).reshape(-1, 2))
    kit.only(ob)
    bpy.ops.object.shade_smooth_by_angle(angle=np.radians(28 if which == 'qing' else 75))
    ob.data.materials.append(m)
    if hasattr(hill, 'body'):
        p, tri = hill.body()
        ob = kit.make(name + '芯', p, tri.tolist())
        g = bpy.data.materials.new('soil')
        g.use_nodes = True
        g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.045, .042, .024, 1)
        g.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1.
        g.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.
        ob.data.materials.append(g)
me = kit.make('地', [(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [[0, 1, 2, 3]])
g = bpy.data.materials.new('ground')
g.use_nodes = True
g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.10, .12, .05, 1)
me.data.materials.append(g)
for i, e in enumerate(opt['eyes'].split(';')):
    a = [float(v) for v in e.split(',')]
    turn = np.degrees(np.arctan2(a[0] - a[3], -(a[1] - a[4])))
    kit.look(CACHE.parent / f"色-{opt['out']}-{i}.jpg", a[:3], a[3:6], (760, 900) if a[6] < 0 else (1100, 760), abs(a[6]), 24, sun=(52, 0, turn + 55), power=4.2, sky=.45)
