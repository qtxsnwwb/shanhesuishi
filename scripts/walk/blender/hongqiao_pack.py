"""把虹桥样板（Blender 导出的 glb）压成网页的零件库 public/walk/build/hongqiao.bin。用系统自带的 Python 跑：
python hongqiao_pack.py <样板文件夹>
样板坐标：x 横跨汴河，y 顺着河，z 向上，水面 z=0，岸面 2.5 米；写出来是网页的坐标 (x, z, -y)。"""
import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np

HERE = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[3] / 'public' / 'walk' / 'build' / 'hongqiao.bin'
KIND = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def read(name):
    raw = (HERE / name).read_bytes()
    n = struct.unpack('<I', raw[12:16])[0]
    j, body = json.loads(raw[20:20 + n]), raw[28 + n:]

    def get(i):
        a = j['accessors'][i]
        v = j['bufferViews'][a['bufferView']]
        t, w = np.dtype(KIND[a['componentType']]), WIDE[a['type']]
        at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        step = v.get('byteStride', t.itemsize * w)
        q = np.frombuffer(body, 'u1', a['count'] * step - (step - t.itemsize * w), at)
        q = np.lib.stride_tricks.as_strided(q, (a['count'], t.itemsize * w), (step, 1)).copy().view(t).reshape(-1, w)
        return q / np.iinfo(t).max if a.get('normalized') else q
    out = {}
    for node in j['nodes']:
        if 'mesh' not in node:
            continue
        for p in j['meshes'][node['mesh']]['primitives']:
            at = p['attributes']
            out[node['name']] = dict(p=get(at['POSITION']).astype(float), n=get(at['NORMAL']).astype(float), uv=get(at['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in at else None, c=get(at['COLOR_0'])[:, :3].astype(float) if 'COLOR_0' in at else None, i=get(p['indices']).ravel().astype(int))
    return out


def grow(k, by):
    return np.clip(k * by, 0, 1)


parts = {}


def put(name, m, tint=(1, 1, 1), uv=(1, 1), bright=1.):
    c = m['c'] if m['c'] is not None else np.ones((len(m['p']), 3))
    c = grow(c * np.array(tint), bright)
    at = {'position': m['p'], 'normal': m['n'], 'color': np.concatenate([c, np.ones((len(c), 1))], 1)}
    at['uv'] = m['uv'] * np.array(uv) if m['uv'] is not None else m['p'][:, [0, 2]]
    parts[name] = (at, m['i'])


bridge = read('hongqiao.glb')
for k in ('拱骨', '横木', '桥板', '栏杆'):  # 贴图坐标原来按 2×4 米算成一格，换回米
    put(f'bridge-{k}|timber', bridge[k], (1.0, .86, .74) if k != '桥板' else (1.05, .96, .86), (2, 4), 1.25)
def corner(m, span=18.5, wide=7.8):
    """桥台转角：正面和侧面的条石本来各伸一段叠在一起，齐平的地方会闪。侧面的收到正面石头背后，正面的两头缩进 4 厘米。"""
    p, tri = m['p'].copy(), m['i'].reshape(-1, 3)
    _, same = np.unique(np.round(p, 4), axis=0, return_inverse=True)
    root = np.arange(same.max() + 1)
    while True:  # 连在一起的是一块石头
        t = root[same.ravel()[tri]]
        low = root.copy()
        np.minimum.at(low, t.ravel(), np.repeat(t.min(1), 3))
        low = low[low]
        if (low[root] == root).all():
            break
        root = low[root]
    who = root[same.ravel()]
    for k in np.unique(who):
        at = who == k
        q = p[at]
        s = np.sign(q[:, 0].mean())
        x = q[:, 0] * s
        if x.min() < span / 2 + .049 and np.ptp(x) < .6 and x.max() < span / 2 + .61:  # 正面的
            q[:, 2] = np.clip(q[:, 2], -(wide / 2 + .21), wide / 2 + .21)
        else:
            q[:, 0] = np.maximum(x, span / 2 + .60) * s
        p[at] = q
    a, b, c = (p[tri[:, i]] for i in range(3))
    keep = np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-7
    used, back = np.unique(tri[keep], return_inverse=True)
    return {k: (v[used] if k != 'i' and v is not None else v) for k, v in {**m, 'p': p}.items()} | {'i': back.reshape(-1)}


put('bridge-桥台|stone', corner(bridge['桥台']), bright=1.2)
bank = read('model/bank.glb')
put('piles|timber', bank['桩'], (.82, .72, .62))
put('steps|stone', bank['石阶'], bright=1.2)
shop = read('model/shop.glb')
PAINT = {'墙': 'white', '席': 'mat', '木': 'timber', '板': 'timber', '瓦': 'tile', '石': 'stone', '陶': 'pot', '旗': 'cloth', '远瓦': 'tile'}
for k, m in shop.items():
    put(f'shop-{k}|{PAINT[k]}', m, (.95, .80, .68) if k in '木板' else (1, 1, 1), (1 / 2.4, 1 / 2.4) if k in '瓦' else (1, 1), 1.15)
house = read('model/house.glb')
for k, m in house.items():
    put(f'house-{k}|{PAINT[k]}', m, (.92, .80, .70) if k in '木板' else (1, 1, 1), (1 / 2.4, 1 / 2.4) if '瓦' in k else (1, 1), 1.15)

# ---- 写 ----
body, at = [], 0


def push(a):
    global at
    raw = a.tobytes()
    raw += b'\0' * (-len(raw) % 4)
    body.append(raw)
    here = at
    at += len(raw)
    return here


place = json.loads((HERE / 'model/place.json').read_text('utf8'))
soil = np.frombuffer((HERE / 'model/height.bin').read_bytes(), '<i2')
head = {'parts': {}, 'soil': {'w': 301, 'h': 241, 'x': -75, 'y': -45, 'step': .5}, 'place': {'house': place['house'], 'shop': place['shop'], 'tree': place['tree'], 'reed': place['reed'], 'tuft': [q for q in place['tuft'] if q[2] > .3][::2]}}
parts['soil'] = ({'position': np.stack([np.arange(len(soil)) * 0., soil / 100, soil * 0.], 1)}, np.zeros(3, int))
for name, (attrs, index) in parts.items():
    item = {'n': len(attrs['position']), 'i': len(index), 'at': {}}
    for key, v in attrs.items():
        if key in ('position', 'uv'):
            lo, size = v.min(0), np.maximum(v.max(0) - v.min(0), 1e-6)
            item['at'][key] = [push(np.round((v - lo) / size * 65535).astype('<u2')), [round(float(x), 6) for x in lo], [round(float(x), 6) for x in size]]
        elif key == 'normal':
            item['at'][key] = [push(np.concatenate([np.round(np.clip(v, -1, 1) * 127), np.zeros((len(v), 1))], 1).astype('i1'))]
        else:
            item['at'][key] = [push(np.round(np.clip(v, 0, 1) * 255).astype('u1'))]
    item['index'] = push(index.astype('<u2' if item['n'] < 65536 else '<u4'))
    head['parts'][name] = item
text = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
OUT.write_bytes(gzip.compress(struct.pack('<I', len(text)) + text + b''.join(body), 9, mtime=0))
print(OUT.name, OUT.stat().st_size // 1024, 'KB', {k: v['i'] // 3 for k, v in head['parts'].items()})
for k, m in {**shop, **{'h' + a: b for a, b in house.items()}}.items():
    print(k, m['p'].min(0).round(2), m['p'].max(0).round(2), None if m['uv'] is None else np.ptp(m['uv'], 0).round(2))
