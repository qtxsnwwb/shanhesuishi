"""头的贴图收尾：只修后脑和脖子，脸（下巴尖以上、两耳以前）一个点也不动。
原来后颈有几块深红、浅色的硬边碎块，后脑正中有一道浅色的缝：前者是皮肤底图带来的色块，后者是贴图两片接缝处画的头发没画到边。
做法：把贴图上每个点对回头上的位置；脖子照位置重新匀一遍颜色，接缝那一条照里头的颜色一路铺到边上。
用法：python scripts/walk/nape.py scholar lady …    不写名字就是全部。从原图修起，原图存在 .walk-work 或 虹桥试做/work/heads-raw，可以重复跑"""
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from mend import HOME, kit, nearest, raster

WORK = Path('D:/Projects/myProject/虹桥试做/work') if Path('D:/Projects/myProject/虹桥试做').exists() else HOME.parents[1] / '.walk-work'
RAW, HEADS = WORK / 'heads-raw', HOME / 'heads'
st = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


def blur(v, r):
    """三个方向各抹一遍。"""
    k = np.exp(-(np.arange(-r * 2, r * 2 + 1) / r) ** 2 / 2)
    for axis in range(3):
        v = np.apply_along_axis(lambda q: np.convolve(q, k / k.sum(), 'same'), axis, v)
    return v


def even(p, rgb, good):
    """按位置匀颜色：四毫米一格，只取好点，往四周抹开一厘米半。"""
    lo = p.min(0) - .03
    at = np.round((p - lo) / .004).astype(int)
    size = at.max(0) + 9
    key = np.ravel_multi_index(at.T, size)
    many = blur(np.bincount(key[good], minlength=size.prod()).astype(float).reshape(size), 4)
    out = [blur(np.bincount(key[good], rgb[good, i], minlength=size.prod()).reshape(size), 4).ravel()[key] / np.maximum(many.ravel()[key], 1e-9) for i in range(3)]
    return np.where(many.ravel()[key][:, None] > 1e-6, np.stack(out, 1), rgb)


def mend(name):
    RAW.mkdir(parents=True, exist_ok=True)
    if not (RAW / f'{name}_c.webp').exists():
        shutil.copy(HEADS / f'{name}_c.webp', RAW)
    c = np.asarray(Image.open(RAW / f'{name}_c.webp').convert('RGB')).astype(float)
    size, face = c.shape[0], kit(HEADS / f'{name}.bin')['face']
    skin = ~((face['uv'][face['index']].min(1) > .88).all(1))  # 右上角是眼珠
    on, p = raster(face['uv'], face['index'][skin], size, face['position'])
    gy, gx = np.mgrid[0:size, 0:size]
    k1 = 1024 / size
    y, x = nearest(~on)
    edge = np.where(on, np.hypot(y - gy, x - gx), 0) * k1
    behind = st(-p[..., 2], -.020, .0) * on
    ear = (np.abs(p[..., 0]) > .060) & (p[..., 1] > 1.545) & (p[..., 1] < 1.64)
    out = c.copy()
    tone = np.median(c[on & (p[..., 2] > .03) & (p[..., 1] > 1.50) & (p[..., 1] < 1.60)].sum(1))  # 这张脸平均多亮，深肤色的也认得准
    # 皮肤底图后颈上的两块深红：先照旁边的皮肤填上
    red = on & (behind > .5) & ~ear & (c[..., 0] > 1.48 * c[..., 1]) & (c.sum(2) > .33 * tone)
    if red.any():
        for _ in range(int(6 / k1) + 1):  # 边上半深不浅的也算
            red |= np.roll(red, 1, 0) | np.roll(red, -1, 0) | np.roll(red, 1, 1) | np.roll(red, -1, 1)
        y, x = nearest(on & ~red & (behind > .5) & (c.sum(2) > .8 * tone))
        out = np.where(red[..., None], out[y, x], out)
    dark = on & (out.sum(2) < .38 * tone)
    crown = on & ~ear & ((p[..., 2] < .01) | (p[..., 1] > 1.668) | (p[..., 2] < .045) & (p[..., 1] > 1.632)) & (p[..., 1] > 1.50)  # 后脑和头顶
    # 接缝：离边近的，照里头深处的颜色一路铺到边上，头发、头皮都连得上
    wide = 52 if name != 'monk' else 9
    y, x = nearest(on & (edge >= wide))
    deep = out[y, x]
    same = deep.sum(2) < .45 * tone if name != 'monk' else np.ones_like(on)
    w = (crown & same) * (1 - st(edge, wide * .7, wide))
    out = out * (1 - w[..., None]) + deep * w[..., None]
    dark |= on & (out.sum(2) < .38 * tone)
    # 脖子：照位置匀颜色，把一块深一块浅的硬边化开；挨着发根的不动
    y, x = nearest(dark) if dark.any() else (gy - 999, gx)
    away = np.hypot(y - gy, x - gx) * k1
    neck = np.maximum(1 - st(p[..., 1], 1.452, 1.482), behind * st(1.60 - p[..., 1], 0, .02)) * on * ~ear * st(away, 6, 34)
    near = on & (p[..., 1] < 1.60) & (p[..., 2] < .045) & ~ear & (away > 6)
    rgb = out[near]
    light = rgb.sum(1)
    flat = np.zeros_like(out)
    flat[near] = even(p[near], rgb, np.abs(light / np.median(light) - 1) < .2)
    k = np.where(near, neck, 0)[..., None]
    out = out * (1 - k) + flat * (.985 + .03 * np.random.default_rng(3).random((size, size, 1))) * k
    y, x = nearest(on)  # 空处照最近的铺满
    corner = np.zeros((size, size), bool)
    corner[:size // 8, -size // 8:] = corner[-size // 8:, -size // 8:] = True  # 眼珠、牙床那两角原样留着
    out = np.where((on | corner)[..., None], out, out[y, x])
    Image.fromarray(np.clip(out + .5, 0, 255).astype('u1')).save(HEADS / f'{name}_c.webp', quality=86, method=6)
    front = on & (p[..., 2] > .03) & (p[..., 1] > 1.485) & (p[..., 1] < 1.66)
    print(name, '脸上动了', int((np.abs(out - c).max(2) > .5)[front].sum()), '个点；后颈、后脑动了', int((np.abs(out - c).max(2) > .5)[on].sum()), flush=True)


if __name__ == '__main__':
    for one in sys.argv[1:] or [q.stem for q in sorted(HEADS.glob('*.bin'))]:
        mend(one)
