"""街景用的贴图：泥地、草地、夯土、砖、石、瓦、木、灰墙、树皮、茅草、树叶、水波。
全部用随机数算出来，不用任何现成图片；四边都接得上。
每样两张：_d 是颜色；_n 的红绿两格是凹凸，蓝格是高低（低处存灰、积水）。
用法：python scripts/walk/textures.py [名字 ...]，不写名字就全做；要 numpy 和 Pillow。"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[2] / 'public' / 'walk'
N = 1024
R = np.random.default_rng(5)
FX = np.fft.fftfreq(N)[:, None] * N
FY = np.fft.fftfreq(N)[None, :] * N
YY, XX = np.mgrid[:N, :N] / N


def spec(lo, hi, slope, down=1, across=1):
    """频率在 lo 到 hi 之间的随机起伏，均值 0、方差 1。down 大就是横纹，across 大就是竖纹。"""
    f = np.hypot(FX * across, FY * down)
    k = np.where((f >= lo) & (f <= hi), np.maximum(f, 1) ** -slope, 0)
    h = np.fft.ifft2(np.fft.fft2(R.standard_normal((N, N))) * k).real
    return (h - h.mean()) / h.std()


def u(h, a=-1.6, b=1.6):
    return np.clip((h - a) / (b - a), 0, 1)


def st(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blur(h, r):
    return np.fft.ifft2(np.fft.fft2(h) * np.exp(-(FX ** 2 + FY ** 2) * (2 * math.pi * r / N) ** 2 / 2)).real


def lerp(a, b, t):
    t = np.asarray(t)[..., None]
    return a * (1 - t) + b * t


def rgb(*c):
    return np.array(c, float) / 255


def stamps(count, small, large, flat=.6):
    """撒石子：高度，和每颗自己的编号（用来给每颗一个颜色）。"""
    h, ids = np.zeros((N, N)), np.zeros((N, N))
    for _ in range(count):
        r = small + (large - small) * R.random() ** 3
        cx, cy = R.integers(0, N, 2)
        q, e, m = R.random() * math.pi, .6 + .4 * R.random(), int(r * 1.8) + 2
        yy, xx = np.mgrid[-m:m + 1, -m:m + 1]
        a = (xx * math.cos(q) + yy * math.sin(q)) / r
        b = (-xx * math.sin(q) + yy * math.cos(q)) / (r * e)
        d = 1 - np.hypot(a, b) * (1 + .16 * np.sin(np.arctan2(b, a) * 3 + q * 9))
        z = np.where(d > 0, np.clip(d * 2.2, 0, 1) ** .5 * r * flat, 0)
        at = np.ix_((np.arange(-m, m + 1) + cy) % N, (np.arange(-m, m + 1) + cx) % N)
        keep = z > h[at]
        s, t = h[at], ids[at]
        s[keep], t[keep] = z[keep], R.random() * .9 + .1
        h[at], ids[at] = s, t
    return h, ids


def strokes(count, short, long, width, bend=.4, way=None, spread=.3):
    """草茎、碎草。画在大一圈的画布上再叠回去，保证接得上。way 是大致朝哪边。"""
    im = Image.new('L', (N * 2, N * 2), 0)
    d = ImageDraw.Draw(im)
    for _ in range(count):
        x, y = R.random(2) * N
        q = R.random() * 6.283 if way is None else way + R.standard_normal() * spread
        length = short + (long - short) * R.random()
        p = [(x + N / 2, y + N / 2)]
        for _ in range(4):
            q += (R.random() - .5) * bend
            p.append((p[-1][0] + math.cos(q) * length / 4, p[-1][1] + math.sin(q) * length / 4))
        d.line(p, fill=int(90 + 165 * R.random()), width=width)
    a = np.roll(np.asarray(im, float) / 255, (-N // 2, -N // 2), (0, 1))
    return np.maximum.reduce([a[:N, :N], a[N:, :N], a[:N, N:], a[N:, N:]])


def save(name, col, h, strength, ao=6, size=512, quality=80):
    occ = np.clip(1 + (h - blur(h, ao)) * .06, .45, 1.15)
    col = np.clip(col * occ[..., None], 0, 1)
    gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    long = np.sqrt(gx ** 2 + gy ** 2 + 1)
    lo, hi = np.percentile(h, [1, 99])
    n = np.stack([gx / long * .5 + .5, gy / long * .5 + .5, np.clip((h - lo) / (hi - lo), 0, 1)], -1)
    picture = lambda a, side: Image.fromarray((a * 255).astype('uint8')).resize((side, side), Image.LANCZOS)
    picture(col, size).save(OUT / f'{name}_d.webp', quality=quality, method=6)
    picture(n, 512).save(OUT / f'{name}_n.jpg', quality=74, subsampling=0, optimize=True)


# ---------- 地面 ----------
def earth():
    """踩实的黄土地，一块 3 米。"""
    big, mid, fine = spec(2, 12, 1.2), spec(8, 80, 1.3), spec(60, 420, .9)
    peb, ids = stamps(1300, 1.4, 8)
    grit, _ = stamps(5200, .7, 2.2)
    straw = strokes(260, 16, 60, 2)
    h = big * 3 + mid * 2.2 + fine * .55
    dent = st(spec(6, 26, 1), .9, 1.9)
    h -= dent * 5
    base = h - blur(h, 9)
    h = np.maximum(h, blur(h, 9) + peb * .9 - 1.5) + np.minimum(grit, 2) * .6 + straw * 1.1
    col = lerp(rgb(138, 112, 79), rgb(182, 154, 114), u(big * .6 + mid * .7))
    col = lerp(col, rgb(112, 89, 61), dent * .55) * (.87 + .26 * u(fine))[..., None]
    col = np.where((((peb * .9 - 1.5) > base) & (peb > 1.6))[..., None], lerp(rgb(118, 107, 92), rgb(178, 166, 145), ids), col)
    save('earth', lerp(col, rgb(192, 167, 118), straw * .7), h, .42, size=768)


def grass():
    """草根地：枯草、草茎、土混在一起，一块 2.5 米。"""
    h1, h2 = spec(3, 20, 1.1), spec(20, 300, 1)
    s1, s2, s3 = strokes(2600, 22, 74, 2, 1), strokes(2600, 18, 60, 2, 1), strokes(1500, 14, 48, 3, 1)
    col = lerp(lerp(rgb(80, 64, 42), rgb(118, 96, 64), u(h1 + h2 * .5)), rgb(158, 140, 88), s1 * .8)
    k = s2 * st(h1, -1.3, .3)
    col = np.where((k > .1)[..., None], lerp(col, lerp(rgb(78, 88, 36), rgb(128, 134, 58), u(h2)), np.minimum(1, k + .25)), col)
    save('grass', lerp(col, rgb(102, 118, 46), s3 * st(h1, -.6, .8) * .85), h1 * 3 + h2 * 1.2 + s1 * 3 + s2 * 3.4 + s3 * 4.4, .36, 8, size=768)


# ---------- 墙 ----------
def rammed():
    """夯土墙，一块 4.2 米：四十二层平直的夯层，每层八到十二厘米；层间细缝时断时续，夯窝压得缝口微微起伏，局部顺着夯层剥落。
    纴木洞、雨水冲痕、大片的深浅不匀放在着色里按位置算，不画进贴图，免得看出重复。"""
    rows = 42
    big, mid, fine = spec(1, 8, 1.2), spec(10, 110, 1.2), spec(70, 420, .85)
    cuts = np.cumsum(R.uniform(.8, 1.2, rows)); cuts = cuts / cuts[-1]
    # 缝口：半厘米以内的小起伏，没有大弯。
    y = (YY + spec(12, 70, 1.0, across=.6, down=1) * .00042) % 1
    layer = np.searchsorted(cuts, y).clip(0, rows - 1)
    low = np.concatenate([[0], cuts])[layer]; t = (y - low) / (cuts[layer] - low)
    near = np.minimum(t, 1 - t) * (cuts[layer] - low) * N

    def along(lo, hi, slope):
        """每层各走各的一条横向起伏。"""
        f = np.abs(np.fft.fftfreq(N) * N); k = np.where((f >= lo) & (f <= hi), np.maximum(f, 1) ** -slope, 0)
        q = np.fft.ifft(np.fft.fft(R.standard_normal((rows, N)), axis=1) * k, axis=1).real; q = (q - q.mean()) / q.std()
        return q[layer, np.arange(N)[None, :]]

    open_ = st(along(2, 14, .6) + mid * .4, -.5, 1.3)  # 缝开得大不大
    seam = np.exp(-(near / 1.9) ** 2) * (.18 + .82 * open_)
    tone = R.random(rows)[layer]
    chip = st(along(2, 12, .6) * .8 + mid * .75 + big * .5, 1.2, 1.9) * st(near, .5, 3.5)  # 顺着夯层掉了一块皮
    crumb = st(spec(24, 200, .9), 1.2, 2.3)
    pits, ids = stamps(1300, 1.2, 5)
    straw = strokes(260, 6, 20, 1)
    h = big * 1.1 + mid * 1.3 + fine * .55 + (tone - .5) * 1.7 + along(1, 9, .8) * .6 - seam * 3.6 - chip * 3.6 - crumb * 1.4 + pits * .35
    col = lerp(rgb(150, 119, 82), rgb(186, 153, 111), np.clip(.12 + tone * .3 + u(mid) * .34 + u(big) * .2, 0, 1))
    col *= (.9 + .2 * u(fine))[..., None]
    col = lerp(col, rgb(170, 138, 98), chip * .5)
    col = lerp(col, rgb(104, 80, 54), np.clip(seam * .55 + crumb * .22, 0, 1))
    col = lerp(col, rgb(176, 162, 138), np.clip(ids * st(pits, .4, 1.5), 0, 1) * .45)
    col = lerp(col, rgb(196, 172, 126), straw * .3)
    save('rammed', col, h, .34, 9, size=768)


def courses(cols, rows, joint, jitter, wander=1.):
    """错缝砌的砖石：每块一个编号，和离砖缝多远（0 是缝）。"""
    yy = YY * rows + spec(2, 14, 1.4) * .02 * wander
    row = np.floor(yy).astype(int) % rows
    xx = XX * cols + (row % 2) * .5 + spec(2, 14, 1.4) * .012 * wander
    col = np.floor(xx).astype(int) % cols
    fx, fy = xx % 1, yy % 1
    wobble = spec(20, 200, 1.1) * jitter
    edge = np.minimum(np.minimum(fx, 1 - fx) / cols, np.minimum(fy, 1 - fy) / rows) * N + wobble
    ids = R.random((rows, cols, 4))[row, col]
    return ids, st(edge, joint * .4, joint * 1.5), fx, fy


def brick():
    """青砖墙，一块 2.4 米：砖长四十厘米、厚十厘米，错缝。"""
    ids, face, _, _ = courses(6, 24, 4.2, 1.1)
    mid, fine = spec(6, 90, 1.2), spec(60, 420, .8)
    chip = st(spec(16, 160, 1.1), 1.35, 2)
    tilt = (ids[..., 1] - .5) * 2.2
    h = face * (8 + tilt) + fine * .5 + mid * .6 - chip * 3 * face
    col = lerp(rgb(98, 99, 97), rgb(146, 146, 140), np.clip(ids[..., 0] * .75 + u(mid) * .3, 0, 1))
    col = np.where((ids[..., 2] > .88)[..., None], col * rgb(262, 246, 226), col)
    col = lerp(col, rgb(166, 163, 152), chip * .6)
    col = lerp(rgb(150, 143, 126) * (.8 + .3 * u(fine))[..., None], col, face)
    lime = st(spec(2, 70, 1.25, across=1, down=.35), .7, 2.1)
    save('brick', lerp(col, rgb(184, 180, 168), lime * .4) * (.9 + .2 * u(fine))[..., None], h, .34, 5, size=768)


def stone():
    """条石、石板，一块 2.4 米：錾过的面，边角磕碰。"""
    ids, face, _, _ = courses(3, 4, 1.7, .5, .2)
    big, mid, fine = spec(2, 18, 1.2), spec(12, 120, 1.15), spec(80, 440, .7)
    pick = strokes(5200, 10, 26, 1, .1, .9, .25)
    crack = st(-np.abs(spec(3, 30, 1.5)), -.018, 0) * st(spec(2, 8, 1), .5, 1.2)
    h = face * (12 + (ids[..., 1] - .5) * 3) + mid * 1.1 + fine * .4 - pick * 1.3 * face - crack * 4
    col = lerp(rgb(142, 137, 126), rgb(184, 178, 164), np.clip(ids[..., 0] * .6 + u(mid + big * .6) * .45, 0, 1)) * (.88 + .24 * u(fine))[..., None]
    col = lerp(col, rgb(112, 104, 90), crack * .7)
    save('stone', lerp(rgb(122, 114, 99), col, .25 + .75 * face), h, .32, 7, size=768)


def plaster():
    """灰墙的面子，一块 3 米。只有深浅，颜色由料子定。白格是完好的灰皮，低处是剥落。"""
    a, b, c = spec(1, 14, 1.35), spec(20, 400, .9), spec(4, 120, 1.25)
    off = st(a * .7 + c * .5, 1.42, 1.5)
    stain = u(spec(1, 60, 1.3, across=1, down=.24))
    crack = st(-np.abs(spec(3, 40, 1.5)), -.02, 0) * st(spec(2, 8, 1), .2, 1.1)
    straw = strokes(1200, 10, 34, 1)
    tone = .84 + .13 * u(c + b * .35) - .2 * stain ** 2.2 - .28 * crack
    col = np.repeat(tone[..., None], 3, 2)
    col = lerp(col, lerp(rgb(150, 122, 86), rgb(182, 152, 110), u(b + c)) * (1 + .15 * straw)[..., None], off)
    save('plaster', col, (1 - off) * 7 + b * .5 + c * .8 - crack * 4 + straw * off * 1.5, .3)


# ---------- 屋面 ----------
def tile():
    """灰瓦屋面，一块 1.2 米宽、1.2 米长：四垄筒瓦，板瓦一片压一片。"""
    n = 4
    a = XX * n % 1
    lane = np.floor(XX * n).astype(int)
    bar = np.abs(a - .5) < .25
    side = ((a + .5) % 1) - .5
    # 筒瓦长三十厘米，板瓦露在外面的一截十五厘米。
    kb, kp = 4, 8
    fb, fp = (YY * kb + (lane % 2) * .5) % 1, YY * kp % 1
    ib, ip = np.floor(YY * kb + (lane % 2) * .5).astype(int) % kb, np.floor(YY * kp).astype(int) % kp
    round_ = np.sqrt(np.clip(1 - ((a - .5) / .25) ** 2, 0, 1))
    dish = (side / .25) ** 2
    h = np.where(bar, round_ * 34 + 12 - fb * 5, dish * 12 - fp * 8)
    shades = R.random((8, 8, 2))
    tone = np.where(bar, shades[ib, lane, 0], shades[ip, lane, 1])
    mid, fine = spec(4, 60, 1.2), spec(40, 420, .8)
    col = lerp(rgb(72, 77, 80), rgb(128, 131, 129), np.clip(tone * .62 + u(mid + fine * .5) * .42, 0, 1))
    col *= np.where(bar, 1, .5 + .28 * dish)[..., None]
    col *= (1 - .6 * np.where(bar, st(fb, .93, .99), st(fp, .86, .99)))[..., None]
    moss = st(spec(3, 50, 1.1), .9, 1.9)
    col = lerp(col, rgb(104, 108, 78), moss * .42)
    save('tile', col, h + fine * .7 + moss * 1.5, .17, 12, size=768)


def thatch():
    """茅草顶，一块 1.5 米，草顺着坡往下。"""
    s1, s2, s3 = (strokes(5200, 60, 190, 2, .12, math.pi / 2, .07) for _ in range(3))
    row = (YY * 5 + spec(2, 20, 1.2) * .06) % 1
    h = s1 * 3 + s2 * 3 + s3 * 2 + row * 9
    col = lerp(rgb(74, 60, 40), rgb(150, 128, 88), np.clip(s1 * .5 + s2 * .35 + u(spec(2, 30, 1.2)) * .3, 0, 1))
    save('thatch', col * (1 - .5 * st(1 - row, .85, 1))[..., None], h, .3, 8)


# ---------- 木、树皮 ----------
def wood():
    """老木头，横向 1 米、纵向 2 米，木纹顺着长。只有深浅，颜色由料子定。"""
    ring = spec(2, 40, 1.05, across=1, down=.045)
    line = spec(30, 420, .65, across=1, down=.03)
    knots = np.zeros((N, N))
    for _ in range(2):
        cx, cy, r = R.random(), R.random(), .012 + .016 * R.random()
        dx, dy = (XX - cx + .5) % 1 - .5, ((YY - cy + .5) % 1 - .5) * .55
        knots = np.maximum(knots, np.exp(-(np.hypot(dx, dy) / r) ** 2))
    split = st(spec(20, 260, .8, across=1, down=.02), 1.9, 2.7)
    h = ring * 1.6 + line * 1.7 - split * 9 - knots * 3
    tone = .58 + .2 * u(ring) + .22 * u(line) - .42 * split - .3 * knots
    tone *= .9 + .18 * u(spec(1, 12, 1.2))
    save('wood', np.repeat(tone[..., None], 3, 2) * rgb(255, 248, 240), h, .3, 4)


def bark():
    """老树皮，横向 0.8 米、纵向 1.6 米。"""
    ridge, second = np.abs(spec(5, 60, 1.15, across=1, down=.30)), np.abs(spec(14, 160, 1.1, across=1, down=.35))
    h = np.minimum(ridge, 1.2) * 9 + np.minimum(second, 1) * 4 + spec(60, 400, .8)
    k = st(ridge, 0, .7) * (.6 + .4 * st(second, 0, .6))
    save('bark', lerp(lerp(rgb(42, 34, 26), rgb(126, 112, 91), k), rgb(98, 104, 68), st(spec(2, 20, 1.2), .7, 1.8) * .5 * k), h, .38, 8)


def mat():
    """竹席，一块 1 米，一横一竖编起来。"""
    g = 32
    a, b = XX * g, YY * g
    over = (np.floor(a) + np.floor(b)) % 2 < 1
    pa, pb = (a % 1) - .5, (b % 1) - .5
    w, along = np.where(over, np.abs(pb), np.abs(pa)), np.where(over, np.abs(pa), np.abs(pb))
    h = (1 - (w * 2) ** 4) * 3 + (1 - (along * 2) ** 2) * 2.4
    shades = R.random((g, g))
    tone = shades[np.floor(b).astype(int) % g, np.where(over, 0, np.floor(a)).astype(int) % g]
    col = lerp(rgb(128, 102, 62), rgb(192, 164, 110), np.clip(tone * .7 + u(spec(20, 300, 1)) * .3, 0, 1))
    save('mat', lerp(col, rgb(88, 72, 49), st(spec(1, 12, 1.2), .3, 1.8) * .55), h + spec(60, 400, .8) * .3, .3)


def wave():
    """水波的凹凸：几层风纹叠在一起。"""
    h = spec(3, 14, 1.1, down=1, across=.8) * 5 + spec(10, 60, 1.5, down=1, across=.7) * 2.4 + spec(40, 200, 1.6) * .8
    save('wave', np.zeros((N, N, 3)), h, .32)
    (OUT / 'wave_d.webp').unlink()


# ---------- 叶子（透明底） ----------
def bleed(im, base):
    """透明的地方填上附近叶子的颜色，免得叶边发白。"""
    a = np.asarray(im, float).copy()
    solid = a[..., 3:4] / 255
    col, w = a[..., :3] * solid, solid.copy()
    for r in (2, 6, 18):
        soft = np.asarray(Image.fromarray(np.clip(col, 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), float)
        cover = np.asarray(Image.fromarray((np.repeat(np.minimum(w, 1), 3, 2) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), float) / 255
        gap = w < .5
        col = np.where(gap, soft / np.maximum(cover, .02) * (cover > .02), col)
        w = np.where(gap, np.maximum(w, (cover[..., :1] > .02) * 1.), w)
    a[..., :3] = np.where(col.sum(-1, keepdims=True) > 30, np.clip(col, 0, 255), np.array(base))
    return Image.fromarray(a.astype('uint8'))


def blade(d, x, y, q, long, wide, color, vein):
    dx, dy = math.cos(q), math.sin(q)
    shape = ((0, .1), (.25, .85), (.5, 1), (.78, .6), (1, 0), (.78, -.6), (.5, -1), (.25, -.85), (0, -.1))
    d.polygon([(x + dx * long * f - dy * wide * g, y + dy * long * f + dx * wide * g) for f, g in shape], fill=color + (255,))
    d.line([(x, y), (x + dx * long * .92, y + dy * long * .92)], fill=vein + (255,), width=2)


def tint(low, high, shade):
    t = R.random()
    return tuple(int(min(255, (a + (b - a) * t) * shade)) for a, b in zip(low, high))


def leaf():
    """槐榆一类阔叶树的一簇小枝，一张里四簇不同的，每簇铺满一个圆。"""
    s, cell = 2, 512
    sheet = Image.new('RGBA', (1024, 1024), (90, 112, 48, 0))
    for k in range(4):
        im = Image.new('RGBA', (cell * s, cell * s), (90, 112, 48, 0))
        d = ImageDraw.Draw(im)
        mid, r = cell * s * .5, cell * s * .46
        twigs = []
        for i in range(34):
            a, f = i * 2.4 + R.random(), math.sqrt((i + .5) / 34)
            x, y = mid + math.cos(a) * r * f * .62, mid + math.sin(a) * r * f * .62
            q = math.atan2(y - mid, x - mid) + R.standard_normal() * .7
            p = [(x, y)]
            for _ in range(6):
                q += R.standard_normal() * .12
                p.append((p[-1][0] + math.cos(q) * r * .065, p[-1][1] + math.sin(q) * r * .065))
            twigs.append(p)
        for n in range(5):
            a = n * 1.26 + R.random()
            d.line([(mid, mid), (mid + math.cos(a) * r * .75, mid + math.sin(a) * r * .75)], fill=(84, 68, 44, 255), width=6)
        for depth, n in enumerate(R.permutation(len(twigs))):
            p = twigs[n]
            d.line(p, fill=(92, 78, 48, 255), width=4)
            for j in range(7):
                x, y = p[j]
                way = math.atan2(p[min(j + 1, 6)][1] - p[max(j - 1, 0)][1], p[min(j + 1, 6)][0] - p[max(j - 1, 0)][0])
                for side in (1, -1):
                    shade = (.5 + .52 * depth / len(twigs)) * (.86 + .28 * R.random())
                    blade(d, x, y, way + side * (.7 + .5 * R.random()), (26 + 14 * R.random()) * s, (8 + 3 * R.random()) * s, tint((74, 98, 38), (132, 148, 62), shade), tint((60, 80, 32), (96, 112, 48), shade))
        sheet.paste(im.resize((cell, cell), Image.LANCZOS), ((k % 2) * cell, (k // 2) * cell))
    bleed(sheet, (90, 112, 48)).save(OUT / 'leaf.webp', quality=78, method=6, alpha_quality=80, exact=True)


def needle():
    """松柏的一簇：一团团短针，左右两种。"""
    s = 2
    im = Image.new('RGBA', (1024 * s, 512 * s), (52, 74, 44, 0))
    d = ImageDraw.Draw(im)
    for k in range(2):
        ox = (k + .5) * 512 * s
        stems = [(ox, 500 * s, -math.pi / 2, 440 * s)] + [(ox, (430 - i * 38) * s, -math.pi / 2 + (1 if i % 2 else -1) * (.95 - i * .03), (215 - i * 13) * s) for i in range(10)]
        for x, y, q, long in stems:
            n = int(long / (6 * s))
            d.line([(x, y), (x + math.cos(q) * long, y + math.sin(q) * long)], fill=(76, 60, 40, 255), width=4 * s)
            for i in range(n):
                f = i / n
                px, py = x + math.cos(q) * long * f, y + math.sin(q) * long * f
                for side in (1, -1):
                    for _ in range(3):
                        a = q + side * (.35 + .75 * R.random())
                        size = (24 + 16 * R.random()) * s * (1 - .35 * f)
                        d.line([(px, py), (px + math.cos(a) * size, py + math.sin(a) * size)], fill=tint((42, 66, 38), (88, 112, 62), .75 + .4 * R.random()) + (255,), width=3 * s // 2)
    bleed(im.resize((1024, 512), Image.LANCZOS), (52, 74, 44)).save(OUT / 'needle.webp', quality=78, method=6, alpha_quality=80, exact=True)


def strand():
    """柳条：四根并排，细茎上一对对的窄叶。"""
    s, w, h = 2, 1024, 2048
    im = Image.new('RGBA', (w, h), (112, 128, 48, 0))
    d = ImageDraw.Draw(im)
    for lane in range(4):
        cx, ph = (lane + .5) * w / 4, R.random() * 6
        at = lambda y: cx + math.sin(y / h * 5 + ph) * 13 * s + math.sin(y / h * 13 + ph * 2) * 4 * s
        end = h * (.9 + .09 * R.random())
        d.line([(at(y), y) for y in range(0, int(end), 12)], fill=(96, 84, 40, 255), width=3 * s)
        y, side = 6 * s, 1
        while y < end - 20 * s:
            for way in ((side,) if R.random() < .6 else (1, -1)):
                long = (34 + 26 * R.random()) * s * (.7 + .3 * min(1, (end - y) / (h * .2)))
                shade = .75 + .4 * R.random()
                blade(d, at(y), y, math.pi / 2 - way * (.32 + .5 * R.random()), long, (3.6 + 1.9 * R.random()) * s, tint((104, 126, 42), (150, 156, 62), shade), tint((90, 108, 38), (120, 128, 50), shade))
            y += (8 + 9 * R.random()) * s
            side = -side
    bleed(im.resize((512, 1024), Image.LANCZOS), (112, 128, 48)).save(OUT / 'strand.webp', quality=78, method=6, alpha_quality=80, exact=True)


ALL = [earth, grass, rammed, brick, stone, plaster, tile, thatch, wood, bark, mat, wave, leaf, needle, strand]
if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for make in ALL:
        if len(sys.argv) > 1 and make.__name__ not in sys.argv[1:]:
            continue
        R = np.random.default_rng(sum(map(ord, make.__name__)))
        make()
        print(make.__name__, sum(p.stat().st_size for p in OUT.glob(f'{make.__name__}*')) // 1024, 'KB', flush=True)
