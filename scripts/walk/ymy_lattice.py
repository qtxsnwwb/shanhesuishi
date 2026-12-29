"""园林房屋的门窗贴图：糊白纸的木格隔扇，不贴金。全是自己画的，没有用照片。
一张 1024×1024，四列两行共八扇：列是木头颜色 红、绿、素木、黑褐；上一行步步锦，下一行灯笼锦（红、绿）和冰裂纹（素木、黑褐）。
每扇从下往上：裙板占三成（起一圈线，当中一个简单的如意头）、绦环板、上头是格心。
下一行当中两格（绿的、素木的灯笼锦和冰裂纹都没有用到）合起来 512×512 画自鸣钟的钟面。
用法：python scripts/walk/ymy_lattice.py  写出 public/walk/beijing/lattice_d.webp、lattice_n.webp"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[2] / 'public' / 'walk' / 'beijing'
W, H, K = 256, 512, 3
WOOD = [(126, 44, 30), (52, 88, 68), (140, 98, 58), (74, 56, 43)]
rng = np.random.default_rng(12)


def leaf(kind):
    """画一扇，返回 木头有多高（0 是纸）。"""
    im = Image.new('L', (W * K, H * K), 0)
    d = ImageDraw.Draw(im)
    bar = lambda x0, y0, x1, y1, t=5, v=190: d.line([x0 * K, y0 * K, x1 * K, y1 * K], fill=v, width=int(t * K))
    box = lambda x0, y0, x1, y1, v=255: d.rectangle([x0 * K, y0 * K, x1 * K, y1 * K], fill=v)
    m, low = 17, int(H * .64)  # 边梃多宽、格心到哪
    l, t, r, b = m, m, W - m, low
    if kind == 'bu':  # 步步锦：横竖格子一圈圈往里收
        cx, n = W / 2, 4
        for i in range(n):
            a = i * 22 + 20
            x0, x1, y0, y1 = l + a * .92, r - a * .92, t + a * 1.15, b - a * 1.15
            d.rectangle([x0 * K, y0 * K, x1 * K, y1 * K], outline=190, width=5 * K)
            if i % 2 == 0:
                for f in (.28, .72):
                    y = t + (b - t) * f
                    bar(x0 - 20, y, x0, y), bar(x1, y, x1 + 20, y)
                bar(cx, y0 - 25, cx, y0), bar(cx, y1, cx, y1 + 25)
            else:
                for f in (.38, .62):
                    x, y = l + (r - l) * f, t + (b - t) * f
                    bar(x, y0 - 25, x, y0), bar(x, y1, x, y1 + 25)
                    bar(x0 - 20, y, x0, y), bar(x1, y, x1 + 20, y)
    elif kind == 'deng':  # 灯笼锦：当中两个大灯笼框，四边短棂撑着
        for y0, y1 in ((t + 26, (t + b) / 2 - 12), ((t + b) / 2 + 12, b - 26)):
            x0, x1 = l + 34, r - 34
            d.rounded_rectangle([x0 * K, y0 * K, x1 * K, y1 * K], radius=20 * K, outline=190, width=5 * K)
            d.rounded_rectangle([(x0 + 13) * K, (y0 + 13) * K, (x1 - 13) * K, (y1 - 13) * K], radius=12 * K, outline=170, width=3 * K)
            for f in (.25, .5, .75):
                y = y0 + (y1 - y0) * f
                bar(l, y, x0, y), bar(x1, y, r, y)
                x = x0 + (x1 - x0) * f
                bar(x, y0 - 26, x, y0), bar(x, y1, x, y1 + 26)
    else:  # 冰裂纹：一圈散点，按离哪点近分块
        pts = rng.random((34, 2)) * (r - l, b - t) + (l, t)
        yy, xx = np.mgrid[t:b, l:r]
        gap = np.sort(np.hypot(xx[..., None] - pts[:, 0], yy[..., None] - pts[:, 1]), axis=2)
        web = Image.fromarray(np.where(gap[..., 1] - gap[..., 0] < 3.6, 190, 0).astype('u1')).resize(((r - l) * K, (b - t) * K), Image.BILINEAR)
        im.paste(web, (l * K, t * K))
    for q in ((0, 0, m, H), (W - m, 0, W, H), (0, 0, W, m), (0, low, W, low + 14), (0, int(H * .70), W, int(H * .70) + 12), (0, H - 20, W, H)):
        box(*q)
    for y0, y1 in ((low + 14, int(H * .70)), (int(H * .70) + 12, H - 20)):
        box(m, y0, W - m, y1, 145)
    d.rectangle([(m + 9) * K, (H * .70 + 21) * K, (W - m - 9) * K, (H - 29) * K], outline=255, width=4 * K)
    c, y = W / 2, H * .85  # 简单的如意头：三个圆弧
    for dx, dy, q in ((-20, 6, 17), (20, 6, 17), (0, -14, 20)):
        d.ellipse([(c + dx - q) * K, (y + dy - q) * K, (c + dx + q) * K, (y + dy + q) * K], outline=255, width=5 * K)
    return np.asarray(im.resize((W, H), Image.LANCZOS), float) / 255


def grain(shape, a, b):
    n = Image.fromarray((rng.random((max(2, shape[0] // a), max(2, shape[1] // b))) * 255).astype('u1')).resize((shape[1], shape[0]), Image.BICUBIC)
    return np.asarray(n, float) / 255


def dial(n=512, k=4):
    """自鸣钟的钟面（示意）：象牙白的珐琅底，罗马数字、分刻度、三圈细线。返回颜色 0~255。圆的半径是半张图，边上 4% 压在镀金边框底下。"""
    N = n * k
    im = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(im)
    c, r = N / 2, N / 2 / 1.04 * .99
    pt = lambda a, u, v: (c + (np.sin(a) * v + np.cos(a) * u) * r, c + (-np.cos(a) * v + np.sin(a) * u) * r)
    for v, w in ((.955, .010), (.900, .010), (.560, .010)):
        d.ellipse([c - v * r, c - v * r, c + v * r, c + v * r], outline=255, width=round(w * r))
    for i in range(60):
        a, w = np.pi * i / 30, .006 if i % 5 else .016
        d.polygon([pt(a, -w, .895), pt(a, w, .895), pt(a, w, .953), pt(a, -w, .953)], fill=255)
    lo, hi = .610, .850
    wide = {'I': .062, 'V': .135, 'X': .135}
    for i, name in enumerate(['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']):  # 字头朝外，一笔一笔拼：粗笔、细笔、上下衬线
        a = np.pi * i / 6
        bar = lambda u0, u1, w: d.polygon([pt(a, u0 - w, lo), pt(a, u0 + w, lo), pt(a, u1 + w, hi), pt(a, u1 - w, hi)], fill=255)
        u = -sum(wide[q] for q in name) / 2
        for q in name:
            m, s = u + wide[q] / 2, .046
            if q == 'I':
                bar(m, m, .015)
            elif q == 'V':
                bar(m, m - s, .015); bar(m, m + s, .007)
            else:
                bar(m + s, m - s, .015); bar(m - s, m + s, .007)
            for v in (lo, hi - .014):
                g = wide[q] / 2 - .003 if q != 'V' or v > lo else .02
                d.polygon([pt(a, m - g, v), pt(a, m + g, v), pt(a, m + g, v + .014), pt(a, m - g, v + .014)], fill=255)
            u += wide[q]
    ink = np.asarray(im.resize((n, n), Image.LANCZOS), float)[..., None] / 255
    yy, xx = np.mgrid[0:n, 0:n]
    far = np.hypot(xx - n / 2, yy - n / 2)[..., None] / (n / 2)
    face = np.array((238, 232, 216)) * (.97 + .03 * grain((n, n), 64, 64)[..., None]) * (1 - .10 * np.clip((far - .86) / .14, 0, 1))
    return face * (1 - ink) + np.array((30, 28, 32)) * ink


high = np.zeros((H * 2, W * 4))
colour = np.zeros((H * 2, W * 4, 3))
for row in range(2):
    for col in range(4):
        h = leaf('bu' if row == 0 else 'deng' if col < 2 else 'bing')
        wood = np.clip(h / .55, 0, 1)[..., None]
        near = np.asarray(Image.fromarray((wood[..., 0] * 255).astype('u1')).filter(ImageFilter.GaussianBlur(7)), float)[..., None] / 255
        paper = np.array((226, 214, 186)) * (.86 + .14 * grain((H, W), 40, 40)[..., None]) * (1 - .34 * near)  # 纸靠近木格的地方暗一点
        streak = grain((H, W), 60, 3)[..., None]
        body = np.array(WOOD[col]) * (.80 + .30 * streak) * (.46 + .62 * h[..., None])
        s = np.s_[row * H:(row + 1) * H, col * W:(col + 1) * W]
        colour[s] = paper * (1 - wood) + body * wood
        high[s] = h
colour[H:, W:3 * W] = dial()
high[H:, W:3 * W] = .5
soft = np.asarray(Image.fromarray((high * 255).astype('u1')).filter(ImageFilter.GaussianBlur(1.1)), float) / 255
gy, gx = np.gradient(soft)
normal = np.stack([.5 - gx * 1.6, .5 + gy * 1.6, np.zeros_like(gx)], 2).clip(0, 1)
Image.fromarray(colour.clip(0, 255).astype('u1')).save(OUT / 'lattice_d.webp', quality=88)
Image.fromarray((normal * 255).astype('u1')).save(OUT / 'lattice_n.webp', quality=86)
print('写好', (OUT / 'lattice_d.webp').stat().st_size, (OUT / 'lattice_n.webp').stat().st_size)
