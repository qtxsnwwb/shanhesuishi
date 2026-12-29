"""圆明园西洋楼自己用的三种石面：汉白玉、斜铺方砖、卵石镶边。纹理和高低取自 Poly Haven 的扫描材质（CC0），颜色另校。
出 public/walk/ymy/：名字_d.webp 颜色，名字_n.jpg 法线（红绿）加高低（蓝）。用法：python scripts/walk/ymy_textures.py 材质原图文件夹"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2] / 'public/walk/ymy'
OUT.mkdir(parents=True, exist_ok=True)
A = lambda *v: np.array(v, 'f4')


def load(name, kind, size, mode='RGB'):
    return np.asarray(Image.open(SRC / f'{name}_{kind}.jpg').convert(mode).resize((size, size), Image.LANCZOS), 'f4') / 255


def blur(a, r):
    """四边接得上的模糊。"""
    k = np.exp(-.5 * (np.fft.fftfreq(a.shape[0])[:, None] ** 2 + np.fft.fftfreq(a.shape[1])[None] ** 2) * (2 * np.pi * r) ** 2)
    return np.real(np.fft.ifft2(np.fft.fft2(a) * k)).astype('f4')


def level(a, lo=2, hi=98):
    p, q = np.percentile(a, [lo, hi])
    return np.clip((a - p) / (q - p), 0, 1)


def crisp(a, r):
    """去掉大块深浅，只留细节，0 是平均。"""
    d = a - blur(a, r)
    return d / (d.std() + 1e-6)


def cloud(size, scale, seed):
    r = np.random.default_rng(seed).normal(size=(size, size)).astype('f4')
    a = blur(r, size / scale)
    return a / a.std()


def normal(high, strength):
    dx = (np.roll(high, -1, 1) - np.roll(high, 1, 1)) * strength
    dy = (np.roll(high, -1, 0) - np.roll(high, 1, 0)) * strength
    n = np.stack([-dx, dy, np.ones_like(high)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def save(name, colour, high, n, q=82):
    Image.fromarray((np.clip(colour, 0, 1) * 255 + .5).astype('u1')).save(OUT / f'{name}_d.webp', quality=q, method=6)
    pack = np.stack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, level(high, .5, 99.5)], -1)
    Image.fromarray((np.clip(pack, 0, 1) * 255 + .5).astype('u1')).save(OUT / f'{name}_n.jpg', quality=50, subsampling=0, optimize=True, progressive=True)
    print(name, *(f'{(OUT / f).stat().st_size // 1024}K' for f in (f'{name}_d.webp', f'{name}_n.jpg')))


def marble(size=1024):
    """汉白玉：暖白，青灰的石筋很淡；坑洼取自抹面和土坯地，雨水冲痕取自土墙。"""
    pit = crisp(load('dirt_floor', 'Displacement', size, 'L'), 14)
    fine = crisp(load('clay_plaster', 'Displacement', size, 'L'), 20)
    grain = crisp(load('dirt_floor', 'Diffuse', size, 'L'), 10)
    wash = level(blur(load('excavated_soil_wall', 'Diffuse', size, 'L'), 1.5))
    vein = cloud(size, 9, 1)
    vein = np.exp(-(vein / .10) ** 2) * (.5 + .5 * np.tanh(cloud(size, 5, 2))) * np.clip(.6 + .4 * cloud(size, 60, 3), 0, 1)
    pit = np.clip(pit, -3, 1.2)
    tone = .955 + .018 * grain + .022 * fine + .020 * np.minimum(pit, .5) - .10 * vein + .015 * cloud(size, 6, 4)
    c = A(.945, .925, .878) * tone[..., None]
    c = c * (1 - vein[..., None] * .12) + A(.56, .60, .62) * vein[..., None] * .12
    dirt = np.clip((.55 - wash) * 1.5, 0, 1) * .22 + np.clip(-pit - .8, 0, 2) * .16
    c = c * (1 - dirt[..., None]) + A(.50, .44, .34) * dirt[..., None]
    high = blur(fine * .5 + pit * .8 + grain * .25, 1.1)
    save('marble', c, high, normal(high, .40))


def paving(size=1024, n=4):
    """城砖方砖：四乘四块，斜着铺由着色去转。每块从扫描的土坯地里取不同的一角，边角磨圆，缝里是灰土。"""
    src = {k: load(a, b, size, 'L') for k, a, b in (('d', 'dirt_floor', 'Diffuse'), ('h', 'dirt_floor', 'Displacement'), ('g', 'clay_plaster', 'Displacement'), ('m', 'brown_mud_dry', 'Displacement'), ('w', 'excavated_soil_wall', 'Diffuse'))}
    d, h, g, w = crisp(src['d'], 24), np.clip(crisp(src['h'], 18), -3, 1.2), crisp(src['g'], 6), crisp(src['w'], 60)
    rng = np.random.default_rng(5)
    s = size // n
    yy, xx = np.mgrid[0:s, 0:s].astype('f4') / s
    col, high = np.zeros((size, size, 3), 'f4'), np.zeros((size, size), 'f4')
    for i in range(n):
        for j in range(n):
            a, b = rng.integers(0, size, 2)
            turn = int(rng.integers(4))
            cut = lambda t: np.rot90(np.roll(t, (int(a), int(b)), (0, 1))[:s, :s], turn)
            wob = lambda q, k: .004 * np.sin(q * 9 + k) + .003 * np.sin(q * 23 + k * 2)
            k0 = rng.random(4) * 9
            edge = np.minimum(np.minimum(xx - wob(yy, k0[0]), 1 - xx - wob(yy, k0[1])), np.minimum(yy - wob(xx, k0[2]), 1 - yy - wob(xx, k0[3])))
            chip = np.clip(-cut(d) - 1.2, 0, 2) * .010
            face = np.clip((edge - .005 - chip) / .014, 0, 1)
            face = face * face * (3 - 2 * face)
            base = A(.545, .540, .515) * (1 + rng.normal() * .065) + A(.012, .004, -.010) * rng.normal()
            tone = 1 + .055 * cut(d) + .035 * cut(g) + .05 * np.minimum(cut(h), .6) + .03 * cut(w)
            joint = A(.36, .32, .255) * (1 + .22 * (np.roll(src['m'], (int(b), int(a)), (0, 1))[:s, :s] - .5))[..., None]
            rub = np.clip((.07 - edge) / .07, 0, 1)
            c = base * tone[..., None] * (1 - .13 * rub[..., None])
            col[i * s:(i + 1) * s, j * s:(j + 1) * s] = joint * (1 - face[..., None]) + c * face[..., None]
            tilt = (xx - .5) * rng.normal() * .5 + (yy - .5) * rng.normal() * .5
            high[i * s:(i + 1) * s, j * s:(j + 1) * s] = face * (3.4 + rng.normal() * .35 + tilt) + face * (.28 * cut(d) + .30 * np.minimum(cut(h), .6) + .16 * cut(g))
    high = blur(high, .8)
    save('paving', col, high, normal(high, .55))


def hedge(size=512):
    """剪过的柏叶：细碎的小叶团，明暗和高低取自扫描的草叶、落叶。"""
    a, b = load('leafy_grass', 'Diffuse', size, 'L'), load('forest_leaves_04', 'Displacement', size, 'L')
    roll = lambda t, k: np.roll(np.rot90(t, k), (91 * k, 57 * k), (0, 1))
    fine = np.maximum(crisp(a, 9), roll(crisp(a, 9), 1))
    high = fine * .6 + crisp(roll(b, 2), 12) * .5 + cloud(size, 26, 7) * .8
    k = level(high, 3, 97)
    c = A(.10, .17, .085) * (1 - k[..., None]) + A(.33, .44, .20) * k[..., None]
    c = c * (1 + .10 * cloud(size, 40, 8))[..., None]
    save('hedge', c, blur(high, .7), normal(blur(high, .7), .8), 78)


if __name__ == '__main__':
    marble()
    paving()
    hedge()
