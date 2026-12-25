"""头发丝和睫毛的贴图，所有人共用一张（带透明）。普通 Python 跑：python hairs.py
横着分四格：0 密的发片（盖住头皮）、1 发梢散开的、2 几缕碎发、3 上半睫毛、下半留空。竖着从发根（下）到发梢（上）。"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
import human as H  # noqa: E402

W, K = 1024, 2


def sheet(n, wide, tips, fade, seed, body=0., roots=(0., .0)):
    """一格发片：n 根头发，wide 是占多宽，tips 是到哪里开始收尖。"""
    rng = np.random.default_rng(seed)
    w, h = 256 * K, W * K
    im, val = Image.new('L', (w, h), int(255 * body)), Image.new('L', (w, h), 105)
    a, v = ImageDraw.Draw(im), ImageDraw.Draw(val)
    order = rng.permutation(n)
    for i in order:
        x0 = w * (.5 + (((i + rng.random()) / n) - .5) * wide)
        end = h * (1 - rng.uniform(*tips))
        drift, bend, ph = rng.normal(0, w * .018), rng.normal(0, w * .010), rng.uniform(0, 6)
        t = np.linspace(0, 1, 40)
        y0 = h * (1 - rng.uniform(*roots))
        y = y0 - t * (y0 - end)
        x = x0 + drift * t ** 2 + bend * np.sin(t * 5 + ph) + (w * .5 - x0) * fade * t ** 2.4
        lane = i / n * 9 + drift / w * 3  # 一缕一缕有深有浅
        tone = int(np.clip(rng.normal(118, 30) + 24 * np.sin(lane * 4.1 + 2.6 * np.sin(lane * 1.37)), 16, 250))
        thick = rng.uniform(1.6, 4.4)
        for k in range(39):
            r = thick * (1 - F(t[k], .72, 1.) * .8)
            seg = [(x[k], y[k]), (x[k + 1], y[k + 1])]
            a.line(seg, 255, max(1, int(round(r))))
            v.line(seg, tone, max(1, int(round(r))))
    return im, val


def F(x, a, b):
    t = min(max((x - a) / (b - a), 0), 1)
    return t * t * (3 - 2 * t)


def main():
    alpha, tone = Image.new('L', (W * K, W * K)), Image.new('L', (W * K, W * K), 110)
    for col, (im, val) in enumerate((sheet(620, 1.04, (.90, 1.0), .0, 1, .0, (-.01, .16)), sheet(300, .98, (.55, 1.0), .35, 2, .0, (-.01, .05)), sheet(46, .62, (.45, 1.), .5, 3))):
        if col == 0:  # 密的那格：中间全实，只有两边和根梢透
            a = np.asarray(im, 'f4') / 255
            x = np.linspace(0, 1, a.shape[1])
            solid = np.array([F(q, .03, .20) * F(1 - q, .03, .20) for q in x])[None] * np.array([F(1 - q, .12, .30) for q in np.linspace(0, 1, a.shape[0])])[:, None]
            im = Image.fromarray((np.maximum(a, solid) * 255).astype('u1'))
        alpha.paste(im, (col * 256 * K, 0))
        tone.paste(val, (col * 256 * K, 0))
    # 睫毛：一根根往外翘，下边是根
    rng = np.random.default_rng(9)
    im = Image.new('L', (256 * K, 256 * K))
    d = ImageDraw.Draw(im)
    for i in range(46):
        q = (i + rng.uniform(.2, .8)) / 46
        x, long = q * 256 * K, 256 * K * (.45 + .5 * q ** .6 * (1 - .55 * F(q, .86, 1.))) * rng.uniform(.78, 1.)
        lean = (q - .32) * 120 * K
        pts = [(x + lean * t ** 1.6 + rng.normal(0, 1.0), 256 * K - long * t) for t in np.linspace(0, 1, 9)]
        for k in range(8):
            d.line(pts[k:k + 2], 255, max(1, int(round((5.2 - k * .58) * K / 2))))
    alpha.paste(im, (768 * K, 0))
    a = alpha.resize((W, W), Image.LANCZOS)
    t = tone.filter(ImageFilter.GaussianBlur(.6)).resize((W, W), Image.LANCZOS)
    t = np.asarray(t, 'f4') / 255
    g = np.clip(t * 1.0, 0, 1)
    out = np.dstack([g, g, g, np.asarray(a, 'f4') / 255])
    out[:256, 768:, :3] = .05
    Image.fromarray(np.round(out * 255).astype('u1'), 'RGBA').save(H.ROOT_ / 'work' / 'hair.png')
    Image.fromarray(np.round(out * 255).astype('u1'), 'RGBA').resize((1024, 1024), Image.LANCZOS).save(Path(__file__).resolve().parents[3] / 'public' / 'walk' / 'heads' / 'hair.webp', quality=60, alpha_quality=60, method=6, exact=True)
    print('头发贴图好了')


if __name__ == '__main__':
    main()
