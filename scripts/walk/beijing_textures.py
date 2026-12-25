"""清代北京地标自带的贴图：褪色红墙、铺地砖、汉白玉、和玺彩画、菱花隔扇。写到 public/walk/beijing/。
红墙、砖、石的纹理取自扫描材质（Poly Haven，CC0，2026-12-25 用户同意下载），颜色按清代官式建筑重新校过；彩画、门窗是自己画的，照太和殿的做法，细部是示意。
每样两张：_d 颜色；_n 红绿两格是凹凸，蓝格：墙、砖、石是粗糙程度，彩画、门窗是哪里贴金。
用法：python scripts/walk/beijing_textures.py [wall pave marble paint door]；要 numpy 和 Pillow。"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = Path('D:/Projects/myProject/虹桥试做/材质原图')
OUT = Path(__file__).resolve().parents[2] / 'public' / 'walk' / 'beijing'
OUT.mkdir(parents=True, exist_ok=True)
R = np.random.default_rng(1790)


def scan(name, kind, size):
    im = Image.open(SRC / f'{name}_{kind}.jpg')
    im = im.convert('L') if im.mode in ('I', 'I;16', 'L') else im.convert('RGB')
    return np.asarray(im.resize((size, size), Image.LANCZOS), float) / 255


def st(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grey(c):
    return c @ np.array([.3, .59, .11])


def soft(n, lo, hi, slope=1.2, tall=1., wide=1.):
    """四边接得上的随机起伏，大致在 -1 到 1。"""
    fy, fx = np.fft.fftfreq(n)[:, None] * n, np.fft.fftfreq(n)[None, :] * n
    f = np.hypot(fx * wide, fy * tall)
    k = np.where((f >= lo) & (f <= hi), np.maximum(f, 1) ** -slope, 0)
    h = np.fft.ifft2(np.fft.fft2(R.standard_normal((n, n))) * k).real
    return h / h.std() / 2


def slope(h, k):
    """高低换成凹凸：红右绿上。"""
    dx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    z = 1 / np.sqrt(dx ** 2 + dy ** 2 + 1)
    return dx * z * .5 + .5, dy * z * .5 + .5


def save(name, colour, nx, ny, b, q=(72, 62), size=None):
    for tail, a, quality in (('d', colour, q[0]), ('n', np.stack([nx, ny, b], -1), q[1])):
        im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1'))
        if size and tail == 'n':
            im = im.resize((size, size), Image.LANCZOS)
        path = OUT / f'{name}_{tail}.webp'
        im.save(path, quality=quality, method=6)
        print(path.name, im.size, path.stat().st_size // 1024, 'KB', flush=True)


def wall():
    """宫墙：刷红土子的灰墙，日晒雨淋褪得深浅不匀。"""
    n = 1024
    c, nor, arm = scan('red_plaster_weathered', 'Diffuse', n), scan('red_plaster_weathered', 'nor_gl', n), scan('red_plaster_weathered', 'arm', n)
    g = grey(c)
    g = (g - g.mean()) / g.std()
    streak = soft(n, 1, 90, .9, tall=7)
    old = st(g * .55 + streak * .55 + soft(n, 3, 24) * .3, -.9, 1.5)[..., None]
    deep, pale = np.array([.405, .150, .112]), np.array([.545, .285, .222])
    out = deep + (pale - deep) * old * .7
    out *= (1 + g * .055)[..., None]
    out *= (.80 + .20 * arm[..., 0])[..., None]
    save('wall', out, nor[..., 0], nor[..., 1], arm[..., 1], size=768)


def pave():
    """院子里的城砖铺地：一块约 48×24 厘米，错缝平铺；每块砖取一片扫描的旧石面。一张 3.84 米见方。"""
    n, cols, rows = 1024, 8, 16
    c, nor, arm = scan('stone_pavers', 'Diffuse', 2048), scan('stone_pavers', 'nor_gl', 2048), scan('stone_pavers', 'arm', 2048)
    w, h = n // cols, n // rows
    out, nx, ny, rough = np.zeros((n, n, 3)), np.full((n, n), .5), np.full((n, n), .5), np.full((n, n), .95)
    lift = np.zeros((n, n))
    spots = [(470, 1130), (520, 660), (1150, 660), (1150, 1200), (560, 1700)]  # 原图里没有缝的几块（行、列）
    big = grey(c).mean()
    for r in range(rows):
        for k in range(cols):
            cy, cx = spots[R.integers(len(spots))]
            y0, x0 = cy + R.integers(-60, 60), cx + R.integers(-90, 90)
            cut = np.s_[y0:y0 + h * 2:2, x0:x0 + w * 2:2]
            a, b = grey(c[cut]) / big, nor[cut]
            m = arm[cut]
            if R.random() < .5:
                a, b, m = a[:, ::-1], b[:, ::-1] * [-1, 1, 1] + [1, 0, 0], m[:, ::-1]
            yy, xx = np.mgrid[:h, :w]
            edge = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)) + soft(128, 4, 40)[:h, :w] * .9
            seam = st(edge, .3, 2.6)
            tone = np.array([.475, .455, .415]) * (1 + R.normal(0, .075)) * (1 + np.array([.012, 0, -.012]) * R.normal(0, 1))
            brick = tone * (.35 + .65 * a[..., None]) * (.9 + .1 * m[..., :1])
            chip = st(-soft(128, 2, 24)[:h, :w] - .72 + (edge < 9) * .25, 0, .4)  # 踩掉的边角
            brick *= (1 - .22 * chip)[..., None]
            piece = brick * seam[..., None] + np.array([.225, .205, .17]) * (1 - seam[..., None])
            y, x = np.arange(r * h, r * h + h), (np.arange(w) + k * w + (r % 2) * w // 2) % n
            at = np.ix_(y, x)
            out[at] = piece
            nx[at], ny[at] = b[..., 0], b[..., 1]
            rough[at] = m[..., 1] * .5 + .42
            lift[at] = seam * (1 + R.normal(0, .16)) - .5 * chip
    ax, ay = slope(lift, 1.5)
    save('pave', out, nx * .8 + .1 + ax - .5, ny * .8 + .1 + ay - .5, rough, size=1024)


def marble():
    """汉白玉：发青的白石，有雨痕、灰垢，面上细细的凿痕。"""
    n = 1024
    c, nor, arm = scan('stone_block_wall', 'Diffuse', n), scan('worn_plaster_wall', 'nor_gl', n), scan('worn_plaster_wall', 'arm', n)
    fine = grey(scan('granite_tile_03', 'Diffuse', n))
    fine = (fine - fine.mean()) / fine.std()
    del c, arm
    cloud, vein = soft(n, 1, 12, 1.1), 1 - np.abs(soft(n, 2, 30, 1.5))
    streak = soft(n, 1, 60, 1.1, tall=14)
    dirt = st(streak * .55 + cloud * .8, -.1, 2.1)
    out = np.array([.80, .785, .74]) * (1 + cloud * .045 + fine * .012)[..., None]
    out = out * (1 - st(vein, .86, 1)[..., None] * np.array([.028, .025, .018]))
    out = out * (1 - dirt[..., None] * np.array([.21, .22, .25]))
    ax, ay = slope(fine * .25 + soft(n, 20, 160, .6) * .5, 1.1)
    del nor
    save('marble', out, ax, ay, np.clip(.62 + dirt * .3 + cloud * .06, 0, 1), q=(72, 45), size=512)


# ---------- 自己画的 ----------
K = 3  # 画大三倍再缩小
GOLD, DARK = (214, 160, 58), (92, 56, 14)
BLUE, GREEN, RED = (30, 66, 122), (30, 98, 78), (142, 38, 26)


class Sheet:
    def __init__(self, w, h, back):
        self.w, self.h = w, h
        self.im = Image.new('RGB', (w * K, h * K), back)
        self.gd = Image.new('L', (w * K, h * K), 0)
        self.p, self.g = ImageDraw.Draw(self.im), ImageDraw.Draw(self.gd)

    def rect(self, x0, y0, x1, y1, c, gold=False):
        box = [round(v * K) for v in (x0, y0, x1, y1)]
        box[2], box[3] = max(box[0], box[2] - 1), max(box[1], box[3] - 1)
        self.p.rectangle(box, fill=c)
        self.g.rectangle(box, fill=255 if gold else 0)

    def poly(self, pts, c, gold=False):
        q = [(x * K, y * K) for x, y in pts]
        self.p.polygon(q, fill=c)
        self.g.polygon(q, fill=255 if gold else 0)

    def line(self, pts, w, c=GOLD, gold=True):
        q = [(x * K, y * K) for x, y in pts]
        self.p.line(q, fill=c, width=max(1, round(w * K)), joint='curve')
        self.g.line(q, fill=255 if gold else 0, width=max(1, round(w * K)), joint='curve')

    def dot(self, x, y, r, c=GOLD, gold=True):
        b = [(x - r) * K, (y - r) * K, (x + r) * K, (y + r) * K]
        self.p.ellipse(b, fill=c)
        self.g.ellipse(b, fill=255 if gold else 0)

    def done(self):
        s = (self.w, self.h)
        return np.asarray(self.im.resize(s, Image.LANCZOS), float) / 255, np.asarray(self.gd.resize(s, Image.LANCZOS), float) / 255


def cloud(S, x, y, s, flip=1):
    """一朵小卷云。"""
    pts = [(x + flip * s * (t * 1.2 - .6 + .28 * math.sin(t * 9)), y - s * .32 * math.sin(t * math.pi) - s * .14 * math.cos(t * 9)) for t in np.linspace(0, 1, 18)]
    S.line(pts, max(.8, s * .13))


def dragon(S, x0, y0, x1, y1, flip=1, thick=1.):
    """行龙：身子一起一伏，头朝宝珠。x0 到 x1 是横长，flip=-1 朝左。"""
    w, h = x1 - x0, y1 - y0
    X = lambda t: x0 + w * t if flip > 0 else x1 - w * t
    cy = (y0 + y1) / 2
    path = [(t, cy + math.sin(t * math.pi * 3.1 + .5) * h * (.17 + .13 * t)) for t in np.linspace(.03, .84, 60)]
    body = h * .105 * thick
    wide = lambda t: body * (.25 + 1.0 * math.sin(min(1, t * 1.35) * math.pi / 2)) * (1 - .15 * t)
    for i, (t, y) in enumerate(path[:-1]):  # 背鳍
        if i % 2 == 0 and i > 6:
            (t2, y2) = path[i + 1]
            a = (X(t), y)
            d = np.array([X(t2) - a[0], y2 - y])
            d = d / (np.linalg.norm(d) or 1)
            o = np.array([d[1], -d[0]]) * flip
            r = wide(t)
            q = np.array(a) + o * r * 1.0
            S.poly([tuple(q - d * r * .7), tuple(q + d * r * .5), tuple(q + o * r * .9 - d * r * .5)], GOLD, True)
    for (ta, ya), (tb, yb) in zip(path, path[1:]):
        S.line([(X(ta), ya), (X(tb), yb)], wide(ta) * 2 + 1.6, DARK, False)
    for (ta, ya), (tb, yb) in zip(path, path[1:]):
        S.line([(X(ta), ya), (X(tb), yb)], wide(ta) * 2)
    for t, y in path[4:-2:2]:
        S.line([(X(t) - body * .5 * flip, y - wide(t) * .7), (X(t) + body * .15 * flip, y), (X(t) - body * .5 * flip, y + wide(t) * .7)], max(.7, body * .16), DARK, False)
    for t, up in ((.22, 1), (.36, -1), (.60, 1), (.74, -1)):  # 四条腿，爪子张开
        y = np.interp(t, [p[0] for p in path], [p[1] for p in path])
        k = (X(t) + flip * h * .10, y + up * h * .20)
        f = (k[0] + flip * h * .16, k[1] + up * h * .06)
        S.line([(X(t), y), k, f], body * .75)
        for a in (-.9, -.35, .2, .75):
            S.line([f, (f[0] + flip * h * .11 * math.cos(a), f[1] + h * .11 * math.sin(a))], max(.8, body * .26))
    hx, hy = X(.89), path[-1][1] - h * .02  # 头
    S.poly([(hx - flip * h * .13, hy - h * .10), (hx + flip * h * .02, hy - h * .13), (hx + flip * h * .10, hy - h * .05), (hx + flip * h * .20, hy - h * .05), (hx + flip * h * .19, hy + h * .015), (hx + flip * h * .07, hy + h * .03), (hx + flip * h * .16, hy + h * .09), (hx, hy + h * .11), (hx - flip * h * .12, hy + h * .07)], GOLD, True)
    S.dot(hx + flip * h * .03, hy - h * .045, max(.9, h * .022), DARK, False)
    for a in (-.10, -.02):
        S.line([(hx - flip * h * .04, hy + h * a - h * .03), (hx - flip * h * .20, hy + h * a - h * .15)], max(.9, body * .3))
    for a in (-.05, .03, .10):
        S.line([(hx - flip * h * .10, hy + h * a), (hx - flip * h * .24, hy + h * a * 1.6 + h * .02)], max(.8, body * .25))
    tx, ty = X(.03), path[0][1]
    for a in (-.5, 0, .5):
        S.line([(tx, ty), (tx - flip * h * .14 * math.cos(a), ty + h * .14 * math.sin(a))], max(.8, body * .3))


def coil(S, cx, cy, r):
    """坐龙团：身子盘成一圈半，头在正中朝外看，四只爪子张向四角。"""
    T = np.linspace(0, 1, 90)
    P = [(cx + math.cos(-1.2 + t * 8.3) * r * (.93 - .50 * t), cy + math.sin(-1.2 + t * 8.3) * r * (.93 - .50 * t)) for t in T]
    W = [r * (.03 + .085 * math.sin(min(1, t * 1.5) * math.pi / 2)) for t in T]
    for i in range(3, 88, 3):  # 背鳍
        a, o = np.array(P[i]), np.array([P[i][0] - cx, P[i][1] - cy])
        o = o / np.linalg.norm(o)
        d = np.array([-o[1], o[0]])
        S.poly([tuple(a + d * W[i] * .8), tuple(a - d * W[i] * .8), tuple(a + o * (W[i] + r * .055))], GOLD, True)
    for a, b, w in zip(P, P[1:], W):
        S.line([a, b], w * 2 + max(1, r * .02), DARK, False)
    for a, b, w in zip(P, P[1:], W):
        S.line([a, b], w * 2)
    for i in range(6, 86, 2):
        a, b = np.array(P[i]), np.array(P[i + 1])
        o = np.array([P[i][0] - cx, P[i][1] - cy])
        o = o / np.linalg.norm(o) * W[i] * .75
        S.line([tuple(a - o), tuple(b + (b - a)), tuple(a + o)], max(.6, r * .014), DARK, False)
    for q in range(4):  # 爪
        t = q * math.pi / 2 + .78
        k, f = (cx + math.cos(t) * r * .55, cy + math.sin(t) * r * .55), (cx + math.cos(t + .18) * r * .86, cy + math.sin(t + .18) * r * .86)
        S.line([k, f], r * .09 + 1, DARK, False), S.line([k, f], r * .09)
        for e in (-1.1, -.4, .3, 1.):
            S.line([f, (f[0] + math.cos(t + e) * r * .16, f[1] + math.sin(t + e) * r * .16)], max(.8, r * .035))
    h = r * .30  # 正脸
    for s in (1, -1):
        S.line([(cx + s * h * .4, cy - h * .5), (cx + s * h * .9, cy - h * 1.25), (cx + s * h * 1.3, cy - h * 1.1)], h * .17)
        for a in (-.2, .25, .7):
            S.line([(cx + s * h * .7, cy + h * a), (cx + s * h * 1.5, cy + h * (a * 1.4 + .1))], h * .14)
    S.poly([(cx - h * .75, cy - h * .6), (cx + h * .75, cy - h * .6), (cx + h * .8, cy + h * .1), (cx + h * .45, cy + h * .9), (cx - h * .45, cy + h * .9), (cx - h * .8, cy + h * .1)], GOLD, True)
    for s in (1, -1):
        S.dot(cx + s * h * .36, cy - h * .12, h * .16, DARK, False), S.dot(cx + s * h * .16, cy + h * .42, h * .08, DARK, False)
    S.line([(cx - h * .38, cy + h * .66), (cx, cy + h * .58), (cx + h * .38, cy + h * .66)], h * .09, DARK, False)


def pearl(S, x, y, r):
    for a in np.linspace(0, 2 * math.pi, 9)[:-1]:
        S.line([(x + math.cos(a) * r, y + math.sin(a) * r), (x + math.cos(a + .5) * r * 1.9, y + math.sin(a + .5) * r * 1.9)], r * .35)
    S.dot(x, y, r)
    S.dot(x, y, r * .55, (236, 214, 160), True)


def beam(S, y0, y1, first, second, W=1024):
    """大额枋上的金龙和玺：两头箍头盒子，中间枋心，之间是「∑」形的线。first 是枋心底色。"""
    h = y1 - y0
    S.rect(0, y0, W, y1, second)
    lip = h * .055
    for s in (1, -1):
        X = lambda x: x if s > 0 else W - x
        def r(a, b, c, gold=False):
            S.rect(min(X(a), X(b)), y0, max(X(a), X(b)), y1, c, gold)
        r(0, h * .30, first)
        r(h * .30, h * .36, GOLD, True)
        r(h * .36, h * 1.30, second)  # 盒子
        cx = X(h * .83)
        S.dot(cx, (y0 + y1) / 2, h * .37)
        S.dot(cx, (y0 + y1) / 2, h * .335, first, False)
        coil(S, cx, (y0 + y1) / 2, h * .32)
        for u in (1, -1):
            for q in (1, -1):
                cloud(S, cx + q * h * .36, (y0 + y1) / 2 + u * h * .36, h * .15, q)
        r(h * 1.30, h * 1.36, GOLD, True)
        r(h * 1.36, h * 1.62, first)
        r(h * 1.62, h * 1.68, GOLD, True)
        # 藻头：折线
        a = h * 1.68
        for off, c, gold in ((1.02, GOLD, True), (.95, (222, 226, 214), False), (.88, first, False), (.72, GOLD, True), (.66, second, False)):
            S.poly([(X(a), y0), (X(a + h * off), y0), (X(a + h * (off + .42)), (y0 + y1) / 2), (X(a + h * off), y1), (X(a), y1)], c, gold)
        dragon(S, min(X(a), X(a + h * .85)), y0 + h * .08, max(X(a), X(a + h * .85)), y1 - h * .08, s, 1.1)
    # 枋心
    a = h * 2.95
    S.poly([(a, (y0 + y1) / 2), (a + h * .42, y0 + lip), (W - a - h * .42, y0 + lip), (W - a, (y0 + y1) / 2), (W - a - h * .42, y1 - lip), (a + h * .42, y1 - lip)], GOLD, True)
    b = a + h * .07
    S.poly([(b, (y0 + y1) / 2), (b + h * .40, y0 + lip * 1.9), (W - b - h * .40, y0 + lip * 1.9), (W - b, (y0 + y1) / 2), (W - b - h * .40, y1 - lip * 1.9), (b + h * .40, y1 - lip * 1.9)], first)
    m = W / 2
    dragon(S, b + h * .35, y0 + h * .10, m - h * .28, y1 - h * .10, 1)
    dragon(S, m + h * .28, y0 + h * .10, W - b - h * .35, y1 - h * .10, -1)
    pearl(S, m, (y0 + y1) / 2, h * .10)
    S.rect(0, y0, W, y0 + h * .035, GOLD, True)
    S.rect(0, y1 - h * .035, W, y1, GOLD, True)


ROWS = {'big': (0, 120), 'big2': (120, 240), 'board': (240, 300), 'small': (300, 420), 'flat': (420, 472), 'dou': (472, 616), 'eave': (616, 672), 'ceil': (768, 1024)}


def paint():
    """和玺彩画一张图：从上到下是大额枋两种底色、垫板、小额枋、平板枋、斗拱背后的垫拱板、椽头、天花。竖向位置见 ROWS，横向一张是一间。"""
    S = Sheet(1024, 1024, RED)
    beam(S, *ROWS['big'], BLUE, GREEN)
    beam(S, *ROWS['big2'], GREEN, BLUE)
    y0, y1 = ROWS['board']  # 由额垫板：红地金龙（公主带、轱辘草）
    S.rect(0, y0, 1024, y1, (150, 40, 26))
    for i in range(8):
        x = 64 + i * 128
        dragon(S, x - 56, y0 + 5, x + 56, y1 - 5, 1 if i < 4 else -1, 1.1)
    S.rect(0, y0, 1024, y0 + 2.4, GOLD, True)
    beam(S, *ROWS['small'], GREEN, BLUE)
    y0, y1 = ROWS['flat']  # 平板枋：青地行龙
    S.rect(0, y0, 1024, y1, BLUE)
    for i in range(6):
        x = 85 + i * 170.7
        dragon(S, x - 74, y0 + 3, x + 74, y1 - 3, 1 if i < 3 else -1, 1.15)
    S.rect(0, y0, 1024, y0 + 2, GOLD, True)
    S.rect(0, y1 - 2, 1024, y1, GOLD, True)
    y0, y1 = ROWS['dou']  # 垫拱板：红地火焰宝珠，一攒一格
    S.rect(0, y0, 1024, y1, (128, 34, 24))
    for i in range(8):
        x = 64 + i * 128
        S.line([(x - 50, y1 - 6), (x - 34, y0 + 40), (x, y0 + 14), (x + 34, y0 + 40), (x + 50, y1 - 6)], 3.2)
        pearl(S, x, y0 + 62, 9)
        for s in (1, -1):
            pearl(S, x + s * 20, y0 + 100, 6)
        S.poly([(x + 52, y0), (x + 76, y0), (x + 70, y1), (x + 58, y1)], BLUE if i % 2 else GREEN)
    y0, y1 = ROWS['eave']  # 椽头：上一排飞椽头（万字），下一排檐椽头（宝珠）
    S.rect(0, y0, 1024, y1, (60, 22, 16))
    for i in range(16):
        x = 32 + i * 64
        S.rect(x - 22, y0 + 6, x + 22, y1 - 6, GOLD, True)
        S.rect(x - 19, y0 + 9, x + 19, y1 - 9, GREEN)
        c = (y0 + y1) / 2
        for q in range(4):
            a, b = [(1, 0), (0, 1), (-1, 0), (0, -1)][q], [(0, -1), (1, 0), (0, 1), (-1, 0)][q]  # 卍，右边那一笔朝上折
            S.line([(x, c), (x + a[0] * 11, c + a[1] * 11), (x + a[0] * 11 + b[0] * 11, c + a[1] * 11 + b[1] * 11)], 3.4)
    y0, y1 = 672, 768  # 小格子：斗拱、椽子每一面贴一格，沥粉贴金的边线就有了
    for i, c in enumerate(((34, 72, 132), (36, 108, 84), (146, 42, 28), (20, 40, 78), GOLD, (216, 214, 200), (30, 88, 70), (70, 24, 18))):
        x = i * 96
        S.rect(x, y0, x + 96, y1, c, i == 4)
        if i < 2:
            S.rect(x, y0, x + 96, y0 + 7, GOLD, True), S.rect(x, y1 - 7, x + 96, y1, GOLD, True), S.rect(x, y0, x + 7, y1, GOLD, True), S.rect(x + 89, y0, x + 96, y1, GOLD, True)
            S.rect(x + 7, y0 + 7, x + 89, y0 + 11, (206, 214, 206)), S.rect(x + 7, y1 - 11, x + 89, y1 - 7, (206, 214, 206))
    y0, y1 = ROWS['ceil']  # 井口天花：绿地坐龙团，四格
    for i in range(4):
        x0 = i * 256
        S.rect(x0, y0, x0 + 256, y1, (36, 92, 66))
        S.rect(x0, y0, x0 + 256, y0 + 14, (44, 108, 74)), S.rect(x0, y1 - 14, x0 + 256, y1, (44, 108, 74))
        S.rect(x0, y0, x0 + 14, y1, (44, 108, 74)), S.rect(x0 + 242, y0, x0 + 256, y1, (44, 108, 74))
        for a, b, c, d in ((14, 14, 242, 17), (14, y1 - y0 - 17, 242, y1 - y0 - 14), (14, 14, 17, y1 - y0 - 14), (239, 14, 242, y1 - y0 - 14)):
            S.rect(x0 + a, y0 + b, x0 + c, y0 + d, GOLD, True)
        cx, cy = x0 + 128, (y0 + y1) / 2
        S.dot(cx, cy, 88)
        S.dot(cx, cy, 84, BLUE, False)
        coil(S, cx, cy, 78)
        for sx in (1, -1):
            for sy in (1, -1):
                cloud(S, cx + sx * 88, cy + sy * 84, 26, sx)
    c, g = S.done()
    age = 1 + soft(1024, 2, 40, 1.) * .07
    c = c * age[..., None]
    c = c * .94 + grey(c)[..., None] * .06
    ax, ay = slope(np.asarray(Image.fromarray((g * 255).astype('u1')).filter(ImageFilter.GaussianBlur(.7)), float) / 255, .7)
    save('paint', c, ax, ay, g, q=(80, 66))


def door():
    """三交六椀菱花隔扇：一张图是两扇，朱红边框，贴金菱花，裙板上一条盘龙。"""
    W, H = 512, 1024
    S = Sheet(W, H, (128, 36, 24))
    lift = Sheet(W, H, (0, 0, 0))
    for i in range(2):
        x0 = i * 256
        S.rect(x0, 0, x0 + 256, H, (134, 38, 25))
        S.rect(x0, 0, x0 + 3, H, (58, 16, 10)), S.rect(x0 + 253, 0, x0 + 256, H, (58, 16, 10))
        a, b, top, low = x0 + 30, x0 + 226, 104, 640
        S.rect(a, top, b, low, (34, 18, 12))
        # 菱花：三个方向的棂子，交点上一朵花
        g = 39.2
        rise = g * math.sqrt(3) / 2
        rows = int((low - top) / rise) + 2
        for r in range(rows):
            for k in range(-1, 7):
                x, y = a + (k + (r % 2) / 2) * g, top + r * rise
                for t in (0, math.pi / 3, 2 * math.pi / 3):
                    dx, dy = math.cos(t) * g, math.sin(t) * g
                    seg = [(x + dx * q + math.sin(q * math.pi) * 0, y + dy * q) for q in np.linspace(0, 1, 5)]
                    if all(a - 2 <= u <= b + 2 and top - 2 <= v <= low + 2 for u, v in seg):
                        S.line(seg, 6.2, (142, 52, 26), False)
                        S.line(seg, 2.4)
        for r in range(rows):
            for k in range(-1, 7):
                x, y = a + (k + (r % 2) / 2) * g, top + r * rise
                if a <= x <= b and top <= y <= low:
                    for t in range(6):
                        S.dot(x + math.cos(t * math.pi / 3) * 6, y + math.sin(t * math.pi / 3) * 6, 4.2)
                    S.dot(x, y, 3, (240, 204, 120), True)
        for (p, q, u, v) in ((a - 8, top - 8, b + 8, top), (a - 8, low, b + 8, low + 8), (a - 8, top - 8, a, low + 8), (b, top - 8, b + 8, low + 8)):
            S.rect(p, q, u, v, GOLD, True)
        for y0, y1 in ((22, 74), (672, 730), (960, 1006)):  # 绦环板
            S.rect(a - 6, y0, b + 6, y1, GOLD, True)
            S.rect(a, y0 + 6, b, y1 - 6, (124, 32, 22))
            dragon(S, a + 8, y0 + 9, b - 8, y1 - 9, 1 if i else -1, 1.3)
        y0, y1 = 756, 934  # 裙板
        S.rect(a - 6, y0, b + 6, y1, GOLD, True)
        S.rect(a, y0 + 6, b, y1 - 6, (124, 32, 22))
        cx, cy = (a + b) / 2, (y0 + y1) / 2
        coil(S, cx, cy, 72)
        for sx in (1, -1):
            for sy in (1, -1):
                cloud(S, cx + sx * 74, cy + sy * 62, 26, sx)
        # 面页：包角的铜件
        for y in (88, 656, 742, 948):
            for x in (x0 + 4, x0 + 224):
                S.rect(x, y - 7, x + 28, y + 7, GOLD, True)
    del lift
    c, g = S.done()
    lum = grey(c)
    h = np.where(lum < .10, 0, .55) + g * .45
    h = np.asarray(Image.fromarray((h * 255).astype('u1')).filter(ImageFilter.GaussianBlur(1.)), float) / 255
    ax, ay = slope(h, 2.2)
    c = c * (1 + soft(1024, 2, 60, 1.)[:, :512] * .08)[..., None]
    save('door', c, ax, ay, g, q=(78, 64))


if __name__ == '__main__':
    for name in sys.argv[1:] or ('wall', 'pave', 'marble', 'paint', 'door'):
        globals()[name]()
