"""做石头：blender -b -P stones.py -- set=taihu only=独乐峰,太湖立 [look] 。先看样子（look）再烘。"""
import importlib
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit  # noqa: E402
import stone_lib as L  # noqa: E402

opt = kit.args()
lib = importlib.import_module(f"stones_{opt.get('set', 'taihu')}")
SHOW = Path('D:/Projects/myProject/虹桥试做/石头')
CACHE = SHOW / 'cache'
CACHE.mkdir(exist_ok=True)
names = opt['only'].split(',') if 'only' in opt else list(lib.ALL)


def views(ob, name, tag, way):
    p = kit.points(ob)
    h, w = p[:, 2].max(), np.abs(p[:, :2]).max()
    far = max(h * 1.62, w * 2 * 1.75)
    for k, a in way.items():
        a = np.radians(a)
        kit.look(SHOW / f'{name}-{tag}-{k}.jpg', (np.sin(a) * far, -np.cos(a) * far, h * .55), (0, 0, h * .47), (560, 760) if h > w * 2 else (760, 600), 50, 12, sun=(52, 0, np.degrees(a) + 48), power=4.2, sky=.38)


for name in names:
    kit.clean()
    hard = hasattr(lib, 'KINDS')  # 青石：先有硬面简模，细模从它来
    low, rock = ((lib.clean(name, **lib.KINDS[name]), None) if 'shape' in opt else lib.ALL[name](name)) if hard else (None, None)
    if 'shape' in opt:  # 只要硬面形状，试叠用
        L.spread(low)
        np.savez_compressed(CACHE / f'{name}-形.npz', **L.raw(low))
        continue
    rock, faces = (rock, len(low.data.polygons)) if hard else lib.ALL[name]()
    lost = rock.tidy()
    high = rock.mesh(name)
    kit.say(name, '细模', len(high.data.polygons), '去掉散块、填实气泡', lost)
    if hard:
        low.data.shade_smooth()
        kit.only(low)
        bpy.ops.object.shade_smooth_by_angle(angle=np.radians(28))
    else:
        low = L.slim(rock, high, faces, name + '-简')
    kit.say(name, L.check(low, high, .005 if hard else 0.))
    if len(low.data.polygons) > faces * 1.3 + 20:
        raise SystemExit(f'{name} 没减下来：{len(low.data.polygons)}')
    if 'bake' in opt:
        size = lib.SIZE.get(name, 512)
        L.tone(rock, high, lib.PLAN, sum(map(ord, name)))
        L.spread(low)
        d, n, ao = L.baked(high, low, size, .05)
        far = kit.thin(kit.copy(low, name + '-远'), max(60, faces // (3 if hard else 6)))
        far = kit.modify(far, 'TRIANGULATE') if hard else L.mend(far, high)
        kit.say('远处', L.check(far, None, .005 if hard else 0.))
        np.savez_compressed(CACHE / f'{name}.npz', d=d, n=n, ao=ao, **L.raw(low), **{'far_' + k: v for k, v in L.raw(far).items()})
        kit.say('烘好', name, size)
        continue
    grey = kit.paint('Grey', .9)
    for ob in (high, low):
        kit.colour(ob, (.42, .43, .43), 'Grey')
        kit.dress(ob, grey)
        ob.hide_render = True
    high.hide_render = False
    views(high, name, '细', {'南': 0, '东北': 135, '西北': 225} if name == '独乐峰' else {'前': 0, '后': 160})
    high.hide_render, low.hide_render = True, False
    views(low, name, '简', {'南': 0} if name == '独乐峰' else {'前': 0})
