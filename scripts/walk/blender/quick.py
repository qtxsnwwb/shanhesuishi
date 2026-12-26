"""不开 Blender 也能拼地标：方木、台基、屋顶这些本来就是一块块算出来的面，用 numpy 收尾就够。
要靠 Blender 捏的（吻兽、铜鹤、狮子……）先跑一次「Blender -b -P quick.py -- 脚本名 clay」存进 work/clay，之后这里直接取。
用法：python scripts/walk/blender/quick.py marks_beijing_qing [only=名字] [stat]"""
import pickle
import runpy
import traceback
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
real = '--' in sys.argv
words = sys.argv[sys.argv.index('--') + 1:] if real else sys.argv[1:]
if not real:
    from unittest.mock import MagicMock
    for name in ('bpy', 'openvdb', 'bmesh', 'mathutils'):
        sys.modules[name] = MagicMock()
    sys.modules['bpy'].data.objects = type('Bin', (list,), {'remove': lambda self, ob: None})()
    sys.argv = [sys.argv[0], '--', *words[1:]]
    sys.stdout.reconfigure(encoding='utf8')
import numpy as np  # noqa: E402

import marks_late_lib as L  # noqa: E402

STORE = L.WORK / 'clay'
STORE.mkdir(exist_ok=True)
slot = lambda key: STORE / ('-'.join(map(str, key if isinstance(key, tuple) else (key,))) + '.pkl')
miss = []


def tris(part, angle):
    """并掉重合的点、按夹角分出棱，得到每个角的朝向；再合并一样的角。"""
    v = np.round(np.array(part.v) * 1e5).astype(np.int64)
    _, first, same = np.unique(v, axis=0, return_index=True, return_inverse=True)
    same = same.ravel()
    co = np.array(part.v)
    face, corner, tri = [], [], []
    k = 0
    for i, f in enumerate(part.f):
        n = len(f)
        face += [i] * n
        corner += f
        tri += [(k, k + j, k + j + 1) for j in range(1, n - 1)]
        k += n
    face, corner, tri = np.array(face), same[np.array(corner)], np.array(tri)
    pos = co[first][corner]
    a, b, c = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]
    cross = np.cross(b - a, c - a)
    fn = np.zeros((len(part.f), 3))
    np.add.at(fn, face[tri[:, 0]], cross)
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    # 每个角按张角加权；同一个点上夹角小的面算在一起
    nxt = np.arange(len(corner)) + 1
    prv = np.arange(len(corner)) - 1
    start = np.flatnonzero(np.r_[True, face[1:] != face[:-1]])
    end = np.r_[start[1:], len(face)] - 1
    nxt[end], prv[start] = start, end
    e1, e2 = pos[nxt] - pos, pos[prv] - pos
    w = np.arccos(np.clip((e1 * e2).sum(1) / np.maximum(np.linalg.norm(e1, axis=1) * np.linalg.norm(e2, axis=1), 1e-12), -1, 1))
    out = fn[face].copy()
    order = np.argsort(corner, kind='stable')
    cut = np.flatnonzero(np.r_[True, np.diff(corner[order]) != 0, True])
    lim = np.cos(np.radians(angle))
    for s, e in zip(cut, cut[1:]):
        if e - s < 2 or e - s > 40:
            continue
        ids = order[s:e]
        q = fn[face[ids]]
        near = (q @ q.T) > lim
        for _ in range(3):
            near = (near.astype(int) @ near.astype(int)) > 0
        m = (near * w[ids][None, :]) @ q
        out[ids] = m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12)
    uv = np.array(part.t)
    key = np.concatenate([corner[:, None], np.round(out * 127).astype(np.int64), np.round(uv * 65536).astype(np.int64)], 1)
    _, first, same = np.unique(key, axis=0, return_index=True, return_inverse=True)
    index = same.ravel()[tri].ravel()
    index = index[np.repeat((np.linalg.norm(cross, axis=1) > 1e-9), 3)]
    return {'position': pos[first].astype(float), 'normal': out[first].astype(float), 'uv': uv[first].astype(float)}, index


class Fake:
    def __init__(self, part):
        self.part = part


def once(key, fn):
    L.same_maker(key, fn)
    if key in L._cache:
        return L._cache[key]
    file = slot(key)
    if file.exists():
        part = L.Part()
        part.v, part.f, part.t = pickle.loads(file.read_bytes())
    elif real:
        before = shape.count
        try:
            part = fn()
        except Exception:  # 一件坏了别拖累别的
            traceback.print_exc()
            L.say('！捏坏了', file.name)
            part = L.Part().box(.5, .8, .5)
            before = shape.count
        if shape.count > before:
            file.write_bytes(pickle.dumps((part.v, part.f, part.t)))
            L.say('存', file.name, len(part.f))
    else:
        try:
            hits = len(miss)
            part = fn()
            if len(miss) > hits:
                raise TypeError
        except Exception:
            L.say('！没有', file.name, '先用方块顶着')
            part = L.Part().box(.5, .8, .5)
    L._cache[key] = part
    return part


def shape(ob):
    shape.count += 1
    if not real:
        miss.append(1)
        raise TypeError
    if not ob.data.uv_layers.active:  # 捏出来的没有贴图坐标，补一份空的
        ob.data.uv_layers.new()
    return solid(ob)


shape.count = 0
solid = L.part_of
L.part_of = shape
L.once = once
if not real:
    L.Part.object = lambda self, name, angle=38: Fake(self)
    L.tris = lambda ob: tris(ob.part, 38)
import marks_qing_lib as Q  # noqa: E402
Q.once, Q.part_of = once, shape
if real:  # 只捏泥巴：细的一遍跑过去就行
    L.finish = lambda S, name: ({}, [])
    sys.argv = [sys.argv[0], '--', 'only=' + next((w[5:] for w in words if w.startswith('only=')), '全部')]
    keep = L.Marks.add
    if words[1:] == ['clay']:
        old = L.Marks.__init__

        def init(self, *a):
            old(self, *a)
            self.only = None
        L.Marks.__init__ = init
        L.Marks.save = lambda self: None
runpy.run_path(str(HERE / f'{words[0]}.py'), run_name='__main__')
