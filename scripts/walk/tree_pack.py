"""把 tree_leaves.py 拍好的一格格小枝条拼成一张大图，再把扫描的树皮缩成小图。
python scripts/walk/tree_pack.py 小图文件夹 树皮原图文件夹 → public/walk/trees/{leaf,bark_a,bark_b}.webp、bark_an.jpg、bark_bn.jpg
透明的地方也填上叶子的颜色（往外晕开），远看缩小时边上才不发白、不发黑。树皮扫描来自 Poly Haven（CC0）：bark_willow、chinese_cedar_bark。"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / 'public/walk/trees'
W, H = 3072, 2560
ROWS = (('huai1', 'huai2', 'yu1', 'yu2'), ('xing1', 'xing2', 'guo1', 'guo2'), ('song1', 'song2', 'bai1', 'bai2'), ('zhu1', 'zhu2', 'guan1', 'guan2'), ('wu1', 'wu2'))


def bleed(a):
    """一层层缩小、再放大填回去：没有叶子的地方用附近叶子的颜色。"""
    rgb, al = a[..., :3] * a[..., 3:], a[..., 3:]
    levels = [(rgb, al)]
    while min(levels[-1][0].shape[:2]) > 1:
        c, k = levels[-1]; h, w = c.shape[0] // 2 * 2, c.shape[1] // 2 * 2; f = lambda q: (q[:h:2, :w:2] + q[1:h:2, :w:2] + q[:h:2, 1:w:2] + q[1:h:2, 1:w:2]) / 4; levels.append((f(c), f(k)))
    fill = levels[-1][0] / np.maximum(levels[-1][1], 1e-6)
    for c, k in reversed(levels[:-1]):
        big = fill.repeat(2, 0).repeat(2, 1); big = np.pad(big, ((0, max(0, c.shape[0] - big.shape[0])), (0, max(0, c.shape[1] - big.shape[1])), (0, 0)), 'edge')[:c.shape[0], :c.shape[1]]; own = c / np.maximum(k, 1e-6); s = np.clip(k * 6, 0, 1); fill = own * s + big * (1 - s)
    return np.concatenate([fill, al], 2)


def paste(sheet, path, x, y, w, h):
    im = np.asarray(Image.open(path).convert('RGBA').resize((w, h), Image.LANCZOS), float) / 255; im = im.copy(); im[..., :3] = np.where(im[..., :3] <= .04045, im[..., :3] / 12.92, ((im[..., :3] + .055) / 1.055) ** 2.4)
    im = bleed(im); im[..., :3] = np.where(im[..., :3] <= .0031308, im[..., :3] * 12.92, 1.055 * np.clip(im[..., :3], 0, 1) ** (1 / 2.4) - .055); sheet[y:y + h, x:x + w] = im


def barks(bark):
    """扫描的树皮偏暗，提到老树皮在日光下的颜色。"""
    OUT.mkdir(parents=True, exist_ok=True); n = 512
    for name, src, want in (('bark_a', 'bark_willow', (.42, .39, .35)), ('bark_b', 'chinese_cedar_bark', (.43, .35, .29))):
        load = lambda kind: np.asarray(Image.open(Path(bark) / f'{src}_{kind}.jpg').convert('RGB').resize((n, n), Image.LANCZOS), float) / 255
        d, nor = load('Diffuse') * (.55 + .45 * load('arm')[..., :1]), load('nor_gl') * 2 - 1
        grey = d.mean(2, keepdims=True); d = grey + (d - grey) * .8
        for _ in range(4):  # 提亮用伽马，暗缝还留着
            d = np.clip(d, 1e-4, 1) ** (np.log(np.array(want)) / np.log(d.mean((0, 1))))
        nor /= np.linalg.norm(nor, axis=2, keepdims=True); print(src, '平均颜色', d.mean((0, 1)).round(3))
        Image.fromarray(np.round(np.clip(d, 0, 1) * 255).astype('u1')).save(OUT / f'{name}.webp', quality=78, method=6); Image.fromarray(np.round((nor * .5 + .5) * 255).astype('u1')).save(OUT / f'{name}n.jpg', quality=80)


def main(cells, bark=None):
    OUT.mkdir(parents=True, exist_ok=True); sheet = np.zeros((H, W, 4)); cells = Path(cells)
    for j, row in enumerate(ROWS):
        for i, name in enumerate(row):
            paste(sheet, cells / f'{name}.png', i * 512, j * 512, 512, 512)
    for i in range(3):
        paste(sheet, cells / f'liu{i + 1}.png', 2048 + i * 170, 0, 170, 2048)
    for i in range(4):
        paste(sheet, cells / f'cao{i + 1}.png', 2560, i * 256, 512, 256)
    paste(sheet, cells / 'wei.png', 2560, 1024, 512, 1024)
    im = Image.fromarray(np.round(np.clip(sheet, 0, 1) * 255).astype('u1'), 'RGBA'); im.save(OUT / 'leaf.webp', quality=72, alpha_quality=80, exact=True, method=6); print('leaf.webp', (OUT / 'leaf.webp').stat().st_size // 1024, 'KB')
    if bark:
        barks(bark)
    print({p.name: p.stat().st_size // 1024 for p in OUT.iterdir()})


if __name__ == '__main__':
    main(*sys.argv[1:3])
