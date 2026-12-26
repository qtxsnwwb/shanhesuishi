"""园林花木的贴图：荷叶、荷瓣、花蕊、莲蓬在这里一笔笔画；牡丹、紫藤、萱草、玉簪的叶子用 blender/plant_leaves.py 拍好的。
python scripts/walk/plant_sheet.py 小图文件夹 树的小图文件夹 → public/walk/plants/plants.webp（2048×2048）
荷叶、花瓣这几格，透明度六成以上当「满」，再往上的四成记叶脉的高低，网页里拿它算凹凸。"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
from tree_pack import bleed, paste  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'public/walk/plants'
TAU = 2 * math.pi
R = np.random.default_rng(11)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055)
rgb = lambda h: np.array([(h >> 16 & 255), (h >> 8 & 255), h & 255]) / 255
mix = lambda a, b, t: a + (b - a) * t
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def cloud(n, cells, seed, octaves=4):
    """平滑的云纹，大约 0 到 1。"""
    r = np.random.default_rng(seed); out = np.zeros((n, n)); amp = total = 0; a = 1.
    for k in range(octaves):
        c = cells * 2 ** k; small = Image.fromarray((r.random((c + 3, c + 3)) * 255).astype('u1')); big = np.asarray(small.resize((n + 2 * n // c, n + 2 * n // c), Image.BICUBIC), float)[n // c:n // c + n, n // c:n // c + n] / 255; out += big * a; total += a; a *= .5
    return np.clip((out / total - .5) * 1.9 + .5, 0, 1)


def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(r)), float) / 255


# ---------- 荷叶的脉：从叶心放射二十来根，走到半路一分为二，靠边再分一回；只有朝叶尖的那根不分 ----------
def veins(n=2048):
    main, fine = Image.new('L', (n, n)), Image.new('L', (n, n)); pm, pf = ImageDraw.Draw(main), ImageDraw.Draw(fine); mid = n / 2; r = np.random.default_rng(4); ends = []

    def run(pen, a, p0, p1, w0, w1, drift, tone):
        pts = []; k = max(4, int((p1 - p0) * 40)); w = r.uniform(-1, 1)
        for i in range(k + 1):
            t = i / k; p = p0 + (p1 - p0) * t; q = a + drift * t ** 1.25 + .006 * w * math.sin(t * 9 + w * 5); pts.append((mid + math.cos(q) * p * mid, mid + math.sin(q) * p * mid, w0 + (w1 - w0) * t))
        for (x0, y0, a0), (x1, y1, a1) in zip(pts, pts[1:]):
            pen.line((x0, y0, x1, y1), fill=tone, width=max(1, round((a0 + a1) / 2))); s = a1 / 2; pen.ellipse((x1 - s, y1 - s, x1 + s, y1 + s), fill=tone)
        return a + drift
    count = 21
    for i in range(count):
        a = i / count * TAU + r.normal(0, .035)
        if i == 0:
            run(pm, a, .03, .975, 11, 4, 0, 255); continue
        f1 = r.uniform(.42, .60); a1 = run(pm, a, .03, f1, 11, 7.5, r.normal(0, .02), 255); gap = TAU / count
        for s in (-1, 1):
            f2 = r.uniform(.72, .84); a2 = run(pm, a1, f1, f2, 7, 5, s * gap * r.uniform(.19, .27), 235)
            for q in (-1, 1):
                ends.append(run(pm, a2, f2, r.uniform(.955, .98), 4.6, 2.6, q * gap * r.uniform(.09, .15), 205))
    for i in range(count * 22):  # 主脉之间的横脉：弯着搭过去，连成网
        a = r.uniform(0, TAU); p = math.sqrt(r.uniform(.02, .92)); wide = min(.6, .10 / max(p, .12)) * r.uniform(.5, 1.1); bow = r.uniform(-.018, .03); pts = [(a + wide * (t - .5), p + bow * math.sin(math.pi * t) + r.normal(0, .003)) for t in np.linspace(0, 1, 9)]; pf.line([(mid + math.cos(b) * q * mid, mid + math.sin(b) * q * mid) for b, q in pts], fill=int(r.uniform(90, 190)), width=2, joint='curve')
    for i in range(count * 46):  # 顺着脉走的细丝
        a = r.uniform(0, TAU); p = r.uniform(.2, .9); long = r.uniform(.05, .16); run(pf, a, p, min(.97, p + long), 2, 1, r.normal(0, .02), int(r.uniform(70, 150)))
    return np.asarray(main, float) / 255, np.asarray(fine, float) / 255


def disc(n):
    g = (np.arange(n) + .5) / n * 2 - 1; x, y = np.meshgrid(g, g); return x, y, np.hypot(x, y), np.arctan2(y, x)


def small(a, k):
    return a.reshape(a.shape[0] // k, k, a.shape[1] // k, k, -1).mean((1, 3))


def lotus(main, fine, side):
    """side：面 / 背 / 老。面是蓝绿带粉，背浅、脉鼓起来，老的边上发黄起褐斑。"""
    n = 2048; x, y, p, a = disc(n); soft = blur(main, 5); wide = blur(main, 16); net = blur(fine, 1.2); fog = cloud(n, 5, 3 if side != '老' else 9); grit = cloud(n, 60, 7, 3)
    if side == '背':
        base = mix(rgb(0x86a27c), rgb(0x9cb492), fog[..., None]); base = mix(base, rgb(0xa58a78), (.20 * step(.55, 1, p) * fog)[..., None]); c = base * (1 - .16 * np.clip(wide - soft * .5, 0, 1))[..., None]; c = mix(c, rgb(0xc3cda2), np.clip(main * .62 + soft * .16, 0, 1)[..., None]); c = c * (1 - .10 * net[..., None]); high = np.clip(soft * .9 + net * .15, 0, 1)
    else:
        base = mix(rgb(0x33644a), rgb(0x4f7f60), fog[..., None]); base = mix(base, rgb(0x6f9a80), (.38 * step(.45, .9, cloud(n, 3, 21)))[..., None])  # 粉霜
        base = mix(base, rgb(0x6d9458), (.42 * step(.84, 1.0, p))[..., None]); base = mix(base, rgb(0xa7bd7e), (.8 * (1 - step(.0, .16, p)))[..., None]); base = mix(base, rgb(0xd3d9a6), (1 - step(.022, .040, p))[..., None])
        c = base * (1 - .17 * np.clip(wide * 1.5 - soft, 0, 1))[..., None] * (1 + .10 * (grit - .5))[..., None]; c = mix(c, rgb(0x9dbb92), np.clip(main * .44 + soft * .10, 0, 1)[..., None] * (1 - .35 * step(.7, 1, p))[..., None]); c = mix(c, rgb(0x7fa684), .42 * net[..., None]); high = np.clip(.75 - soft * .75 + (1 - net) * .12, 0, 1)  # 正面的脉是陷下去的
        if side == '老':
            edge = step(.62, 1.02, p + .30 * (cloud(n, 7, 31) - .5) + .10 * np.sin(a * 2 + 1)); c = mix(c, rgb(0xb7a24e), .75 * edge[..., None]); c = mix(c, rgb(0x8a6236), .8 * step(.86, 1.02, p + .22 * (cloud(n, 12, 33) - .5))[..., None]); spot = step(.86, .95, cloud(n, 44, 35, 2)) * step(.3, .8, p); c = mix(c, rgb(0x7a5a34), .6 * spot[..., None])
    rim = .985 - .012 * (.5 + .5 * np.sin(a * 21)) - .010 * cloud(n, 9, 41 if side != '老' else 43) - (.10 * step(.70, .80, cloud(n, 8, 45, 2)) * step(.0, .3, np.sin(a * 3 + 2)) if side == '老' else 0); inside = np.clip((rim - p) * n / 2 / 1.5 + .5, 0, 1)
    high = high * (1 - step(.93, .972, p)); k = 2 if side == '面' else 4; lin = np.where(c <= .04045, c / 12.92, ((np.clip(c, 0, 1) + .055) / 1.055) ** 2.4); out = small(np.concatenate([lin, (inside * (.62 + .38 * high))[..., None]], 2), k); return np.concatenate([srgb(out[..., :3]), out[..., 3:]], 2)


def petal(white, inner, seed):
    """花瓣一格：下边是瓣根，上边是瓣尖。颜色从尖往下褪，脉顺着瓣走，到尖上收拢。"""
    w, h = 512, 1024; g = np.linspace(-1, 1, w)[None].repeat(h, 0); t = 1 - (np.arange(h) + .5)[:, None].repeat(w, 1) / h; r = np.random.default_rng(seed); line = np.zeros((h, w))
    for k in range(15):  # 一根根顺着瓣形弯的脉
        u = (k - 7) / 7.5 + r.normal(0, .02); at = u * (1 - .18 * t ** 3) + .02 * np.sin(t * 5 + k); line = np.maximum(line, np.exp(-((g - at) / .014) ** 2) * (.55 + .45 * r.random()) * step(.0, .15, t))
    for k in range(60):
        u = r.uniform(-1, 1); t0 = r.uniform(.1, .8); at = u + r.normal(0, .06) * (t - t0); line = np.maximum(line, .45 * np.exp(-((g - at) / .008) ** 2) * step(t0, t0 + .08, t) * (1 - step(t0 + .15, t0 + .35, t)))
    fog = np.asarray(Image.fromarray((cloud(512, 6, seed + 50) * 255).astype('u1')).resize((w, h)), float) / 255; edge = np.abs(g)
    if white:
        c = mix(rgb(0xf4f1e4), rgb(0xfbf9f2), step(.1, .7, t)[..., None]); c = mix(c, rgb(0xe9ecc4), (.75 * (1 - step(0, .30, t)))[..., None]); c = mix(c, rgb(0xf3d9dc), (.35 * step(.88, 1, t))[..., None]); c = mix(c, rgb(0xd8dcc0), .30 * line[..., None])
    else:
        deep = np.clip(step(.18, 1.0, t + .16 * edge ** 2 + .045 * (fog - .5)) * (1.0 if not inner else .82), 0, 1); c = mix(rgb(0xf7ebe2), rgb(0xf0b6c4), step(0, .62, deep)[..., None]); c = mix(c, rgb(0xe2789a), step(.55, 1.0, deep)[..., None]); c = mix(c, rgb(0xeae6b8), (.7 * (1 - step(0, .20, t)))[..., None]); c = mix(c, rgb(0xd4648a), (.34 * line * step(.12, .6, t))[..., None])
    c = c * (1 - .05 * (fog - .5))[..., None]; high = .5 + .5 * np.clip(line, 0, 1); return small(np.concatenate([c, (.6 + .4 * high)[..., None]], 2), 2)


def stamens(w=512, h=256):
    """一圈花蕊展开成一条：白丝、黄药，头上一点白。左右接得上。"""
    k = 4; im = Image.new('RGBA', (w * k, h * k), (236, 214, 130, 0)); pen = ImageDraw.Draw(im); r = np.random.default_rng(8); W, H = w * k, h * k
    for i in range(150):
        x = (i + r.uniform(-.6, .6)) / 150 * W; top = H * r.uniform(.04, .46); lean = r.normal(0, W * .012); knee = top + H * r.uniform(.22, .32); far = i / 150
        for off in (-W, 0, W):
            at = lambda y: x + off + lean * (1 - y / H)
            pen.line((at(H), H, at(knee), knee), fill=tuple(int(q * (.82 + .18 * far)) for q in (244, 236, 205)) + (255,), width=7); tone = r.uniform(.84, 1.08); pen.line((at(knee), knee, at(top + H * .05), top + H * .05), fill=tuple(int(min(255, q * tone)) for q in (238, 186, 52)) + (255,), width=15); pen.ellipse((at(top) - 8, top, at(top) + 8, top + H * .055), fill=(250, 244, 222, 255))
    return np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255


def podtop(n=256):
    """莲蓬顶上：嵌着二十来颗莲子的孔。"""
    m = n * 4; x, y, p, a = disc(m); fog = cloud(m, 8, 61); c = mix(rgb(0xa9b463), rgb(0xc3c67c), fog[..., None]); c = mix(c, rgb(0x8d9a4c), (.6 * step(.84, 1, p))[..., None]); high = np.full((m, m), .6); r = np.random.default_rng(6)
    for ring, (count, far) in enumerate(((1, 0), (7, .36), (13, .70))):
        for i in range(count):
            q = i / count * TAU + ring * .4 + r.normal(0, .04); d = np.hypot(x - math.cos(q) * far, y - math.sin(q) * far); c = mix(c, rgb(0xd2d592), (step(.150, .128, d) * .6)[..., None]); c = mix(c, rgb(0x3f4a22), step(.118, .100, d)[..., None]); c = mix(c, rgb(0x8fa552) * (1.15 - .5 * d / .09)[..., None], step(.086, .074, d)[..., None]); c = mix(c, rgb(0x4e4a2a), step(.020, .012, d)[..., None])
    return small(np.concatenate([c, high[..., None] * 0 + 1], 2), 4)


def stalk(n=256):
    """荷梗：青绿，带一点点小刺疙瘩。"""
    fog = cloud(n * 2, 10, 71); g = np.linspace(-1, 1, n * 2)[None].repeat(n * 2, 0); c = mix(rgb(0x7d9455), rgb(0x9aab6b), fog[..., None]) * (1 - .10 * np.abs(np.sin(g * 14)))[..., None]; r = np.random.default_rng(9); im = Image.new('L', (n * 2, n * 2)); pen = ImageDraw.Draw(im)
    for _ in range(420):
        x, y = r.uniform(0, n * 2, 2); pen.ellipse((x - 2, y - 2, x + 2, y + 2), fill=200)
    c = mix(c, rgb(0x5d5a35), .6 * (np.asarray(im, float) / 255)[..., None]); return small(np.concatenate([c, np.ones((n * 2, n * 2, 1))], 2), 2)


def podside(n=256):
    """莲蓬的侧面：一道道竖棱，下头收得窄。"""
    g = np.linspace(0, TAU, n * 2)[None].repeat(n * 2, 0); t = 1 - np.linspace(0, 1, n * 2)[:, None].repeat(n * 2, 1); fog = cloud(n * 2, 8, 81); c = mix(rgb(0x8fa153), rgb(0xb4be74), (.5 * fog + .5 * t)[..., None]) * (.90 + .10 * np.sin(g * 11))[..., None]; c = mix(c, rgb(0xd0cf90), step(.90, .98, t)[..., None]); return small(np.concatenate([c, np.ones((n * 2, n * 2, 1))], 2), 2)


def wood(n=256):
    """老枝：灰褐，皮上一道道竖裂。"""
    fog = cloud(n * 2, 9, 95); g = np.linspace(-1, 1, n * 2)[None].repeat(n * 2, 0); wob = cloud(n * 2, 5, 96) - .5; c = mix(rgb(0x5b4a3a), rgb(0x8a7863), fog[..., None]) * (1 - .30 * (np.abs(np.sin((g + wob * .25) * 17)) ** 6))[..., None]; return small(np.concatenate([c, np.ones((n * 2, n * 2, 1))], 2), 2)


def greens(n=256):
    """青菜叶：中间一道白绿的帮子，越往上越细，侧脉斜着出去，叶面黄绿。"""
    k = n * 2; g = np.linspace(-1, 1, k)[None].repeat(k, 0); t = 1 - np.linspace(0, 1, k)[:, None].repeat(k, 1); fog = cloud(k, 7, 91)
    c = mix(rgb(0x4c7a30), rgb(0x77a045), fog[..., None]); side = np.abs(np.sin((t * 1.0 - np.abs(g) * .42) * 26)) ** 14 * np.clip(1.1 - np.abs(g), 0, 1); c = mix(c, rgb(0xa9c47c), (.55 * side)[..., None])
    rib = np.clip(1 - np.abs(g) / (.03 + .30 * (1 - t) ** 1.6), 0, 1) ** .6; c = mix(c, rgb(0xd9e2bd), (np.clip(rib * 1.3, 0, 1) * .72)[..., None]); return small(np.concatenate([c, (.6 + .4 * np.clip(.35 + .5 * rib + .4 * side, 0, 1))[..., None]], 2), 2)


def main(cells):
    OUT.mkdir(parents=True, exist_ok=True); sheet = np.zeros((2048, 2048, 4)); m, f = veins()

    def lay(a, x, y):
        h, w = a.shape[:2]; a = a.copy(); lin = np.where(a[..., :3] <= .04045, a[..., :3] / 12.92, ((a[..., :3] + .055) / 1.055) ** 2.4); full = np.concatenate([lin, a[..., 3:]], 2); hold = full[..., 3:].copy(); full[..., 3:] = np.minimum(1, hold / .6); full = bleed(full); sheet[y:y + h, x:x + w] = np.concatenate([srgb(np.clip(full[..., :3], 0, 1)), hold], 2)
    lay(lotus(m, f, '面'), 0, 0); lay(lotus(m, f, '背'), 1024, 0); lay(lotus(m, f, '老'), 1536, 0)
    for i, (white, inner) in enumerate(((0, 0), (0, 1), (1, 0), (1, 1))):
        lay(petal(white, inner, 100 + i), 1024 + i * 256, 512)
    for i, name in enumerate(('mudan1', 'mudan2', 'teng1', 'teng2', 'xuan', 'zan')):
        path = Path(cells) / f'{name}.png'
        if path.exists():
            paste(sheet, path, i % 4 * 512, 1024 + i // 4 * 512, 512, 512)
    lay(stamens(), 1024, 1536); lay(podtop(), 1536, 1536); lay(stalk(), 1792, 1536); lay(podside(), 1024, 1792); lay(greens(), 1280, 1792); lay(wood(), 1536, 1792)
    if len(sys.argv) > 2:  # 黄杨一类的小叶枝，用做树时拍好的那张
        paste(sheet, Path(sys.argv[2]) / 'guan1.png', 1792, 1792, 256, 256)
    Image.fromarray(np.round(np.clip(sheet, 0, 1) * 255).astype('u1'), 'RGBA').save(OUT / 'plants.webp', quality=82, alpha_quality=100, exact=True, method=6); print('plants.webp', (OUT / 'plants.webp').stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main(sys.argv[1])
