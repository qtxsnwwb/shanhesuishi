"""把 bake_scene.py、bake_parts.py 算出来的东西压成网页读的一个文件。用系统自带的 Python：
python pack_light.py 场景.npz 零件.npz ../../../public/walk/light/名字.bin
场景分几次算的，几个 .npz 用逗号连起来；没有零件那一份就写 -。边上往外渐渐变回「空旷」，走出算过的范围看不出接缝。"""
import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np

scene, parts, out = {k: v for f in sys.argv[1].split(',') for k, v in np.load(f).items()}, sys.argv[2], Path(sys.argv[3])
xs, ys, zs = scene['xs'], scene['ys'], scene['zs']
SUN_TOP, LAMP_TOP = .22, None


def fill(v, bad, turns=6):
    """埋在墙里、地下的格子没有意义，用旁边露在外头的格子补上，免得黑气漏出来。"""
    v, bad = v.copy(), bad.copy()
    for _ in range(turns):
        total, n = np.zeros_like(v), np.zeros(bad.shape)
        for axis in range(3):
            for d in (1, -1):
                w, ok = np.roll(v, d, axis), ~np.roll(bad, d, axis); edge = [slice(None)] * 3; edge[axis] = 0 if d > 0 else -1; ok[tuple(edge)] = False
                total += np.where(ok[..., None], w, 0); n += ok
        new = bad & (n > 0); v[new] = (total[new] / n[new][:, None]); bad &= ~new
    return v


# ---- 一格格的 ----
bad = scene['solid'].mean(-1) > .3; print('埋着的格子', f'{bad.mean():.1%}')
sky = fill(scene['sky'], bad); ref = np.array([.0, 0, 1, 0, 0, 0])
# 空旷平地上六个方向各多亮（地面反光 0.25）：拿它当 1
side, below = .5 + .5 * .25, .25; norm = np.array([side, side, 1, below, side, side]); r = np.clip(sky / norm, 0, 1.6)
# 朝下的面本来就只靠地面反光，数很小、容易飘，收一收
r[..., 3] = np.minimum(r[..., 3], 1.3); a = r.mean(-1); b = np.stack([r[..., 0] - r[..., 1], r[..., 2] - r[..., 3], r[..., 4] - r[..., 5]], -1) / 2
X, Z = np.meshgrid(xs, zs); edge = np.minimum(np.minimum(X - xs[0], xs[-1] - X), np.minimum(Z - zs[0], zs[-1] - Z)) / 9; edge = np.clip(edge, 0, 1); edge = (edge * edge * (3 - 2 * edge))[None, ..., None]
sky4 = np.concatenate([a[..., None], b], -1) * edge + np.array([1., 0, 0, 0]) * (1 - edge)
warm = []
for name in ('dawn', 'day', 'dusk'):
    s = fill(scene[f'sun_{name}'], bad).mean(-1); far = np.median(s[len(ys) // 3, :, :][edge[0, ..., 0] > .5]); open_ = float(np.percentile(s, 60)); extra = np.clip(s - open_ * np.clip(a, 0, 1), 0, None); warm.append(extra); print(name, '空旷处', round(open_, 4), '背阴处另加', extra.max().round(3), extra.mean().round(4))
lamp = fill(scene['lamp'], bad).mean(-1) if 'lamp' in scene else np.zeros_like(a); floor_lamp = scene['floor_lamp'] if 'floor_lamp' in scene else np.zeros_like(scene['floor']); LAMP_TOP = max(float(np.percentile(floor_lamp, 99.7)), 1e-6); print('灯最亮', LAMP_TOP)
warm4 = np.stack([np.clip(w / SUN_TOP, 0, 1) for w in warm] + [np.sqrt(np.clip(lamp / LAMP_TOP, 0, 1))], -1) * edge
byte = lambda v: np.round(np.clip(v, 0, 1) * 255).astype('u1')
SKY = np.concatenate([byte(sky4[..., :1] * .75), byte(sky4[..., 1:] * .5 + .5)], -1); WARM = byte(warm4)

# ---- 走路那一层的细图 ----
f, high = scene['floor'], scene['floor_y']; h, w = f.shape; fx0, fz0, step = scene['floor_box'] if 'floor_box' in scene else (-75., -58., .15); low, top = -2.6, 3.6
def shut(v, r):  # 填掉两边都亮、自己又窄的黑条：探头被高出几厘米的踏板盖住了，不是真的暗
    big = lambda q, n, f: f(np.stack([np.roll(np.roll(q, i, 0), j, 1) for i in range(-n, n + 1) for j in range(-n, n + 1)]), axis=0)
    return big(big(v, r, np.max), r, np.min)
tilt = np.maximum(np.abs(np.gradient(high, axis=0)), np.abs(np.gradient(high, axis=1))); tilt = (tilt > .02) & (tilt < .2); n = round(2.4 / float(step))
for _ in range(n): tilt = tilt | np.roll(tilt, 1, 1) | np.roll(tilt, -1, 1)  # 桥顶是平的，左右连起来
f = np.where(tilt, np.maximum(f, shut(f, max(2, round(.6 / float(step))))), f)  # 只管桥面、坡道，平地上摊子脚下的暗影留着
fx, fz = np.meshgrid(fx0 + np.arange(w) * step, fz0 + np.arange(h) * step); e = np.clip(np.minimum(np.minimum(fx - fx[0, 0], fx[0, -1] - fx), np.minimum(fz - fz[0, 0], fz[-1, 0] - fz)) / 9, 0, 1); e = e * e * (3 - 2 * e)


def calm(v, turns=1):  # 去掉算图的麻点：和邻居差得不多才抹匀，墙脚的边还是利的
    for _ in range(turns):
        total, n = v.copy(), np.ones_like(v)
        for axis, d in ((0, 1), (0, -1), (1, 1), (1, -1)): q = np.roll(v, d, axis); k = np.exp(-((q - v) / .12) ** 2) * (np.abs(np.roll(high, d, axis) - high) < .12); total += q * k; n += k
        v = total / n
    return v


FLOOR = np.stack([byte((calm(f, 3) * e + 1 - e) * .75), byte((high - low) / (top - low)), byte(np.sqrt(np.clip(calm(floor_lamp / LAMP_TOP, 2), 0, 1)) * e)], -1)
FLOOR[..., 0] &= 0xFE; FLOOR[..., 2] &= 0xFE  # 末一位只是麻点，抹掉压得更小


def rows(v):  # 每行、每样各存「和前一个差多少」
    v = v.reshape(-1, v.shape[-2], v.shape[-1]).transpose(0, 2, 1); d = v.copy(); d[..., 1:] = v[..., 1:] - v[..., :-1]; return d.tobytes()


body, at, size = b'', {}, {}
for name, raw in (('sky', rows(SKY)), ('warm', rows(WARM)), ('floor', rows(FLOOR))): at[name] = len(body); body += raw; size[name] = len(gzip.compress(raw, 9))
head = {'grid': [len(xs), len(ys), len(zs)], 'low': [float(xs[0]), float(ys[0]), float(zs[0])], 'step': [round(float(q[1] - q[0]), 5) for q in (xs, ys, zs)], 'floor': {'w': w, 'h': h, 'x': float(fx0), 'z': float(fz0), 'step': round(float(step), 5), 'low': low, 'high': top}, 'at': at}
if parts != '-':
    q = np.load(parts); spots, ao = json.loads(str(q['spots'])), q['ao']; head['parts'] = {}; begin = len(body); lot = byte(.22 + .78 * np.clip(ao, 0, 1) ** .9)  # 缝里也有一点光漏进来
    lot = (np.round(lot / 5) * 5).clip(0, 255).astype('u1'); lot[lot > 246] = 255; raw = b''
    for kit, full, first, n in spots: head['parts'].setdefault(kit, {})[full] = [begin + len(raw), n]; raw += lot[first:first + n].tobytes()
    body += raw; size['parts'] = len(gzip.compress(raw, 9))
text = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
out.parent.mkdir(parents=True, exist_ok=True); out.write_bytes(gzip.compress(struct.pack('<I', len(text)) + text + body, 9, mtime=0)); print(out.name, out.stat().st_size // 1024, 'KB', {k: f'{v // 1024} KB' for k, v in size.items()}, '显存', (SKY.size + WARM.size + w * h * 4) // 1024, 'KB')
