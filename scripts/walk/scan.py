"""把扫描来的材质（Poly Haven，CC0）调成古代中国的样子，压成网页用的贴图。
用法：python scripts/walk/scan.py 原图目录 [只做哪几样…]
每样出两张：名字_d.webp 颜色（遮蔽已经乘进去），名字_n.jpg 红绿=朝向、蓝=粗糙；fine/ 里是高画质用的大图，另加 名字_h.webp 高低。
调色的规矩：先抹平大块的深浅（铺开来才看不出一格一格），再把平均颜色挪到要的那个颜色上，斑点的深浅照旧，杂色收掉一些。"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2] / 'public/walk/scan'
(OUT / 'fine').mkdir(parents=True, exist_ok=True)
R = np.random.default_rng(11)
GREY = np.array([.3, .59, .11])


def load(name, what):
    im = Image.open(SRC / f'{name}_{what}.jpg')
    return np.asarray(im.convert('L') if what == 'Displacement' else im.convert('RGB'), np.float32)


def blur(a, r):
    """首尾相接的大范围抹匀。"""
    f = np.fft.rfft2(a, axes=(0, 1))
    y, x = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None]
    k = np.exp(-2 * (np.pi * r) ** 2 * (x * x + y * y))
    return np.fft.irfft2(f * (k[..., None] if a.ndim == 3 else k), s=a.shape[:2], axes=(0, 1)).astype(np.float32)


def grade(im, to, flat=.75, light=1., tint=.5, wide=170):
    im = im - blur(im, wide) * flat
    im = im - im.mean((0, 1))
    tone = (im @ GREY)[..., None]
    return np.array(to, np.float32) + tone * light + (im - tone) * tint


def size(a, w, h=None):
    h = h or w
    f = [np.asarray(Image.fromarray(a[..., i].astype(np.float32), 'F').resize((w, h), Image.LANCZOS)) for i in range(a.shape[2])] if a.ndim == 3 else None
    return np.stack(f, 2) if f else np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((w, h), Image.LANCZOS))


def byte(a):
    return np.clip(np.round(a), 0, 255).astype(np.uint8)


def write(name, d, n, rough, h=None, ao=None, small=(1024, 512), fine=None, quality=(68, 80), shade=.8, ratio=1):
    """d 颜色；n 朝向（0 到 255 的红绿）；rough 粗糙（0 到 255）。"""
    if ao is not None:  # 缝里压暗，压完把平均颜色找回来
        mean = d.mean((0, 1))
        d = d * (1 - shade * (1 - ao / 255))[..., None]
        d *= mean / d.mean((0, 1))
    pack = np.dstack([n[..., 0], n[..., 1], rough])
    got = []

    def one(folder, wd, wn, q):
        a, b = folder / f'{name}_d.webp', folder / f'{name}_n.jpg'
        Image.fromarray(byte(size(d, wd, wd * ratio))).save(a, quality=q, method=6)
        Image.fromarray(byte(size(pack, wn, wn * ratio))).save(b, quality=quality[1], subsampling=0, optimize=True)
        got.extend([a, b])
    one(OUT, *small, quality[0])
    if fine:
        one(OUT / 'fine', *fine[:2], fine[2] if len(fine) > 2 else quality[0] - 8)
        if h is not None:
            lo, hi = np.percentile(h, [.5, 99.5])
            c = OUT / 'fine' / f'{name}_h.webp'
            Image.fromarray(byte((size(h, 512) - lo) / (hi - lo) * 255)).convert('RGB').save(c, quality=78, method=6)
            got.append(c)
    print(name, byte(d).reshape(-1, 3).mean(0).round(), ' '.join(f'{p.relative_to(OUT)}:{p.stat().st_size // 1024}K' for p in got), flush=True)


def plain(name, src, to, shift=0, **kw):
    """直接调色就能用的。"""
    pick = {k: kw.pop(k) for k in ('flat', 'light', 'tint', 'wide') if k in kw}
    arm = load(src, 'arm')
    write(name, grade(load(src, 'Diffuse'), to, **pick), load(src, 'nor_gl'), np.clip(arm[..., 1] + shift, 0, 255), load(src, 'Displacement'), arm[..., 0], **kw)


# ---------- 地 ----------
def earth():
    """踩实的土路：细土里掺着草屑。黄土色，比原图灰。"""
    plain('earth', 'dirt_floor', (160, 140, 107), tint=.5, light=1.05, fine=(2048, 1024))


def loose():
    """没人踩的松土，带土块。"""
    plain('loose', 'brown_mud_dry', (138, 116, 88), tint=.5, light=.95, fine=(1024, 1024))


def grass():
    plain('grass', 'leafy_grass', (100, 100, 62), tint=.5, light=.95, wide=90, flat=.9, fine=(1024, 1024))


def litter():
    """落叶枯草：原图偏橘红，收成枯黄。"""
    plain('litter', 'forest_leaves_04', (124, 103, 74), tint=.42, light=1., wide=120, flat=.85)


def silt():
    """河滩上晒裂的泥。"""
    plain('silt', 'dry_ground_01', (146, 130, 106), tint=.5, light=1.05)


# ---------- 砖、石、墙 ----------
def brick():
    """青砖：灰里略偏冷，缝里是灰泥，不要青苔绿。"""
    plain('brick', 'floor_bricks_02', (124, 126, 122), tint=.32, light=.9, flat=.6, wide=120, fine=(2048, 1024))


def stone():
    plain('stone', 'stone_pavers', (146, 141, 130), tint=.45, light=1.15, flat=.7, fine=(2048, 1024))


def slab():
    """整石：从石板贴图里剪没有缝的石面，一片压一片拼成一张。各城都用，放在 public/walk 底下。"""
    d, n = grade(load('stone_pavers', 'Diffuse'), (150, 147, 140), tint=.35, light=1.1, flat=.8), load('stone_pavers', 'nor_gl')
    r = np.random.default_rng(8); N, k = 512, d.shape[0] / 1000
    spots = [(.29, .125), (.625, .125), (.45, .38), (.27, .63), (.605, .63), (.215, .88)]
    w, h = int(250 * k), int(170 * k)
    big = 1024
    out, nor, best = np.zeros((big, big, 3)), np.zeros((big, big, 3)), np.full((big, big), -1.)
    yy, xx = np.mgrid[:h, :w]
    dome = 1 - np.maximum(np.abs(xx / w * 2 - 1), np.abs(yy / h * 2 - 1))
    for i in range(130):
        cx, cy = spots[i % 6]
        x0, y0 = int(cx * 1000 * k - w / 2), int(cy * 1000 * k - h / 2)
        p, q = d[y0:y0 + h, x0:x0 + w, :3], n[y0:y0 + h, x0:x0 + w, :3]
        ay, ax = (np.arange(h) + r.integers(big)) % big, (np.arange(w) + r.integers(big)) % big
        at = np.ix_(ay, ax)
        rank = dome + blur(r.standard_normal((h, w, 1)), 9)[..., 0] * 2.2
        mine = np.clip((rank - best[at]) / .10, 0, 1) * (dome > .02)
        out[at], nor[at] = out[at] * (1 - mine[..., None]) + p * mine[..., None], nor[at] * (1 - mine[..., None]) + q * mine[..., None]
        best[at] = np.where(mine > 0, np.maximum(best[at], rank), best[at])
    up = OUT.parent
    Image.fromarray(byte(out)).resize((N, N), Image.LANCZOS).save(up / 'slab_d.webp', quality=70, method=6)
    Image.fromarray(byte(nor)).resize((N, N), Image.LANCZOS).save(up / 'slab_n.jpg', quality=74, subsampling=0, optimize=True)


def lime():
    """白灰墙：取旧墙皮的水痕、斑驳和裂纹，颜色换成发黄的旧石灰。"""
    plain('lime', 'red_plaster_weathered', (214, 206, 189), tint=.16, light=1., flat=.6, wide=220, fine=(2048, 1024))


def clay():
    """黄泥墙：抹平的泥皮上掺进细裂和麦草。"""
    base, crack = load('clay_plaster', 'Diffuse'), load('worn_cracked_plaster', 'Displacement')
    fine = load('dirt_floor', 'Diffuse')
    c = grade(base, (166, 141, 106), flat=.5, light=1.6, tint=.6) + (grade(fine, (0, 0, 0), light=.75, tint=.5))
    low = np.clip((blur(crack, 2) - blur(crack, 26)) / 255 * -6, 0, 1)
    c *= (1 - .22 * low)[..., None]
    n = (load('clay_plaster', 'nor_gl') - 128) + (load('dirt_floor', 'nor_gl') - 128) * .6 + (load('worn_cracked_plaster', 'nor_gl') - 128) * .22 + 128
    arm = load('clay_plaster', 'arm')
    write('clay', c, n, np.clip(arm[..., 1] * .5 + 120, 0, 250), None, load('dirt_floor', 'arm')[..., 0])


def rammed():
    """夯土：一层压一层的旧墙，换成黄土色。"""
    a, b = load('old_stone_wall_02', 'Diffuse'), load('excavated_soil_wall', 'Diffuse')
    c = grade(a, (168, 141, 104), flat=.55, light=1.05, tint=.5, wide=200) + grade(b, (0, 0, 0), flat=.7, light=.45, tint=.35)
    arm = load('old_stone_wall_02', 'arm')
    write('rammed', c, load('old_stone_wall_02', 'nor_gl'), np.clip(arm[..., 1], 170, 250), load('old_stone_wall_02', 'Displacement'), arm[..., 0], fine=(1536, 1024))


# ---------- 木、草顶、树皮、瓦 ----------
def wood():
    """老木头：取灰木板，把板缝和钉子抹掉，只留木纹、裂口。颜色近乎灰白，各处再染成自己的颜色。"""
    d, n, arm = (load('wood_planks_grey', k) for k in ('Diffuse', 'nor_gl', 'arm'))
    # 五块板，板缝在 409.6 的整数倍上，钉子都在缝边六十个点以内。两边各七十几个点换成挪开半块板的木纹，板缝和钉子就都没了。
    off = np.abs((np.arange(2048) / 409.6 + .5) % 1 - .5) * 409.6
    away = np.clip((92 - off) / 24, 0, 1)[None, :, None]
    side = 205
    mix = lambda a: a * (1 - away) + np.roll(a, (side, 700), (1, 0)) * away
    d, n, arm = mix(d), mix(n), mix(arm)
    c = grade(d, (184, 178, 168), flat=.7, light=2.1, tint=.5, wide=140)
    write('wood', c, (n - 128) * 1.1 + 128, np.clip(arm[..., 1], 90, 245), None, arm[..., 0], fine=(1536, 1024))


def thatch():
    plain('thatch', 'thatch_roof_angled', (132, 115, 86), tint=.5, light=1.05, flat=.6)


def bark():
    """横 0.8 米、竖 1.6 米一张，和原来的树皮一样铺。"""
    plain('bark', 'chinese_cedar_bark', (100, 90, 74), tint=.35, light=1.2, flat=.75, small=(512, 512), ratio=1)


def tile():
    """灰瓦：瓦的排法和原来的程序贴图一样（走近了换上的瓦垄要对得上），每片瓦的皮从扫描的旧瓦上各取一块。
    一张 1.2 米见方：四垄筒瓦，一片三十厘米；板瓦露在外面的一截十五厘米。"""
    N = 1024
    src, arm, high = grade(load('grey_roof_tiles', 'Diffuse'), (108, 112, 111), flat=.2, light=.85, tint=.22), load('grey_roof_tiles', 'arm'), load('grey_roof_tiles', 'Displacement')
    # 找平整的地方：高低变化小、没有压缝的影子。
    def patches(w, h, want):
        got = []
        for _ in range(2600):
            x, y = R.integers(0, 2048 - w), R.integers(0, 2048 - h)
            a = high[y:y + h, x:x + w]
            got.append((a.std() + src[y:y + h, x:x + w].mean((0, 2)).std() * .6 + src[y:y + h, x:x + w].mean((1, 2)).std() * .8, x, y))
        got.sort()
        return [(x, y) for _, x, y in got[:want]]
    yy, xx = np.mgrid[0:N, 0:N] / N
    lane = np.floor(xx * 4).astype(int)
    a = xx * 4 % 1
    bar = np.abs(a - .5) < .25
    kb, kp = 4, 8
    fb, fp = (yy * kb + (lane % 2) * .5) % 1, yy * kp % 1
    ib, ip = np.floor(yy * kb + (lane % 2) * .5).astype(int) % kb, np.floor(yy * kp).astype(int) % kp
    side = ((a + .5) % 1) - .5
    pan_lane = np.floor(xx * 4 + .5).astype(int) % 4
    col, rough = np.zeros((N, N, 3), np.float32), np.zeros((N, N), np.float32)
    tubes, pans = patches(84, 160, 40), patches(84, 96, 60)
    for on, ids, lanes, many, spots, w, h, u, v in ((bar, ib, lane, 4, tubes, 84, 160, (a - .25) * 2, fb), (~bar, ip, pan_lane, 8, pans, 84, 96, side * 2 + .5, fp)):
        for i in range(many):
            for l in range(4):
                m = on & (ids == i) & (lanes == l)
                x, y = spots[R.integers(len(spots))]
                px, py = x + np.clip(u[m] * w, 0, w - 1).astype(int), y + np.clip(v[m] * h, 0, h - 1).astype(int)
                tone = 1 + (R.random() - .5) * .34
                warm = np.array([1 + (R.random() - .5) * .03, 1, 1 + (R.random() - .6) * .04])
                col[m] = src[py, px] * tone * warm
                rough[m] = arm[py, px, 1]
    st = lambda x, p, q: np.clip((x - p) / (q - p), 0, 1) ** 2 * (3 - 2 * np.clip((x - p) / (q - p), 0, 1))
    round_ = np.sqrt(np.clip(1 - ((a - .5) / .25) ** 2, 0, 1))
    dish = (side / .25) ** 2
    ragged = blur(R.standard_normal((N, N)).astype(np.float32), 9)
    ragged /= ragged.std()
    # 瓦片大小不一，接口有出入：每片的下沿错开一点。
    h = np.where(bar, round_ * 34 + 12 - fb * 5, dish * 12 - fp * 8) + col.mean(2) * .02 + ragged * .35
    dark = np.where(bar, 1 - .22 * (1 - round_), .50 + .34 * dish) * (1 - .62 * np.where(bar, st(fb, .95, .995), st(fp, .86, .99)))
    # 板瓦沟里积的土和落叶渣，斑斑点点。
    dust = st(ragged, .35, 1.5) * np.where(bar, 0, 1 - dish) * .4
    col = col * dark[..., None] * (1 - dust[..., None]) + np.array([92, 80, 60]) * (.75 + .3 * R.random((N, N, 1))) * dust[..., None]
    dx, dy = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * .22, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .22
    long = np.sqrt(dx * dx + dy * dy + 1)
    n = np.dstack([dx / long * 127 + 128, dy / long * 127 + 128])
    write('tile', col, n, np.clip(rough, 120, 235), None, None, small=(1024, 512))


ALL = [slab, earth, loose, grass, litter, silt, brick, stone, lime, clay, rammed, wood, thatch, bark, tile]
want = sys.argv[2:]
for one in ALL:
    if not want or one.__name__ in want:
        one()
print('共', sum(p.stat().st_size for p in OUT.glob('*.*')) // 1024, 'K，高画质另加', sum(p.stat().st_size for p in (OUT / 'fine').glob('*.*')) // 1024, 'K')
