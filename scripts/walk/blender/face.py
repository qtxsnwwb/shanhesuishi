"""给六个主角和几种行人画脸：先用 human.py 调出五官，再把肤色、眉毛、眼线、唇色画到贴图上。
用普通的 Python 跑（要 Pillow）：python face.py scholar lady …
脸的正面摊成一张画布来画妆，再按每个贴图点在脸上的位置取色。结果放在试做文件夹的 work/face-*.npz、png，heads.py 接着做头发、打包。"""
import json
import math
import sys
from pathlib import Path

import numpy as np
try:
    from PIL import Image, ImageDraw, ImageFilter
except ImportError:  # Blender 自带的 Python 没有 Pillow；heads.py 只借用几个数
    Image = None

sys.path.insert(0, str(Path(__file__).parent))
import human as H  # noqa: E402

WORK = H.ROOT_ / 'work'
SIZE = 2048
BOX = (.632, .998, .135, .832)  # 头在原来那张皮肤图上占的地方
MM = 10  # 画布一毫米几个点
WIDE, UP, DOWN = 90, 125, 115  # 画布：左右各多宽，眼睛往上、往下多高（毫米）
EYE = (.905, .995, .905, .995)  # 眼珠画在贴图的这个角上
NECK = (.905, .995, .005, .095)  # 脖子摊在这个角上
UPPER = [12, 14, 11, 10, 9, 1, 0, 2, 3, 4, 5, 6, 7]
LOWER = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]


def st(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def hexed(v):
    c = np.array([(v >> 16) & 255, (v >> 8) & 255, v & 255]) / 255
    return c


def blur(a, r):
    if a.ndim == 3:
        return np.stack([blur(a[..., i], r) for i in range(a.shape[2])], -1)
    lo, hi = float(a.min()), float(a.max())
    k = max(1, int(r / 3))  # 大半径先缩小再糊，快得多
    im = Image.fromarray(((a - lo) / max(hi - lo, 1e-9)).astype('f4'))
    small = im.resize((max(1, im.width // k), max(1, im.height // k)), Image.BOX)
    out = np.asarray(small)
    n = max(1, int(round(r / k)))
    for axis in (0, 1):
        g = np.exp(-.5 * (np.arange(-3 * n, 3 * n + 1) / n) ** 2)
        g /= g.sum()
        pad = [(3 * n, 3 * n) if i == axis else (0, 0) for i in (0, 1)]
        out = np.apply_along_axis(lambda v: np.convolve(v, g, 'valid'), axis, np.pad(out, pad, mode='edge'))
    out = np.asarray(Image.fromarray(out.astype('f4')).resize(im.size, Image.BICUBIC))
    return out * (hi - lo) + lo


def spread(points, n=80):
    """几个点抹成一条顺滑的线。"""
    p = np.asarray(points, float)
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
    s = np.linspace(0, d[-1], n)
    q = np.stack([np.interp(s, d, p[:, i]) for i in (0, 1)], 1)
    for _ in range(3):
        q[1:-1] = q[1:-1] * .5 + (q[:-2] + q[2:]) * .25
    return q


class Canvas:
    """脸的正面。坐标用毫米：x 是离鼻梁多远，z 是比眼珠中心高多少。"""
    def __init__(self):
        self.w, self.h = 2 * WIDE * MM, (UP + DOWN) * MM
        self.x = (np.arange(self.w) + .5) / MM - WIDE
        self.z = UP - (np.arange(self.h) + .5) / MM
        self.X, self.Z = np.meshgrid(self.x, self.z)

    def at(self, p):
        p = np.asarray(p, float)
        return [((x + WIDE) * MM, (UP - z) * MM) for x, z in p]

    def line(self, pts, widths, soft=.3):
        im = Image.new('L', (self.w, self.h))
        d = ImageDraw.Draw(im)
        q = self.at(pts)
        widths = np.interp(np.linspace(0, 1, len(q)), np.linspace(0, 1, len(widths)), widths) * MM
        for (a, b), r in zip(zip(q[:-1], q[1:]), widths):
            d.line([a, b], 255, max(1, int(r)))
            d.ellipse([b[0] - r / 2, b[1] - r / 2, b[0] + r / 2, b[1] + r / 2], 255)
        return np.asarray(im.filter(ImageFilter.GaussianBlur(soft * MM)), 'f4') / 255

    def dot(self, x, z, rx, rz):
        return np.exp(-(((self.X - x) / rx) ** 2 + ((self.Z - z) / rz) ** 2))


def brows(c, look, seed=1):
    """一根根画眉毛。brow：里端 x、里端高、峰 x、峰高、尾 x、尾高、粗。"""
    rng = np.random.default_rng(seed)
    x0, z0, x1, z1, x2, z2, fat = look['brow']
    mid = spread([(x0, z0), ((x0 + x1) / 2, (z0 + z1) / 2 + .35), (x1, z1), ((x1 + x2) / 2, (z1 + z2) / 2 + .7), (x2, z2)], 60)
    k = 3
    im = Image.new('L', (c.w, c.h))
    d = ImageDraw.Draw(im)
    for _ in range(int(look.get('hairs', 520))):
        t = rng.random() ** .85
        i = t * 58
        a, b = mid[int(i)], mid[int(i) + 1]
        way = (b - a) / np.hypot(*(b - a))
        side = np.array([-way[1], way[0]])
        thick = fat * (.72 + .28 * st(t, 0, .25)) * (1 - st(t, .42, 1.) * .80)
        s = rng.uniform(-.5, .5)
        p = a + (b - a) * (i % 1) + side * s * thick
        rise = np.radians(62 - 58 * st(t, 0, .45) + rng.normal(0, 7) - 26 * s * st(t, .1, .5))
        out = way * np.cos(rise) + side * np.sin(rise)
        long = rng.uniform(2.6, 4.6) * (1 - .35 * t) * (.55 + .45 * (fat / 5))
        curl = p + out * long * .55
        tip = curl + (out * .7 + way * .5) * long * .5
        q = c.at(np.array([p, curl, tip]))
        if rng.random() > .35 + .65 * st(t, 0, .22):  # 眉头疏一些
            continue
        d.line(q[:2], int(rng.uniform(120, 235)), k - 1)
        d.line(q[1:], int(rng.uniform(80, 170)), 1)
    hair = np.asarray(im.filter(ImageFilter.GaussianBlur(.9)), 'f4') / 255
    under = c.line(mid[4:], [fat * .62, fat * .8, fat * .55, .3], .7) * st(c.X, x0 - 1, x0 + 12)
    return np.clip(hair * 1.0 + under * look.get('fill', .38), 0, 1)


def beard(c, zc, seed=5):
    """短须：唇上一抹、下巴一撮，一根根画。"""
    rng = np.random.default_rng(seed)
    im = Image.new('L', (c.w, c.h))
    d = ImageDraw.Draw(im)

    def hair(x, z, a, n):
        q = c.at(np.array([[x, z], [x + math.cos(a) * n * .55, z + math.sin(a) * n * .55 + .15], [x + math.cos(a) * n, z + math.sin(a) * n]]))
        ink = rng.uniform(130, 245)
        d.line(q[:2], int(ink), 4)
        d.line(q[1:], int(ink * .85), 2)
    for _ in range(420):  # 唇上：从人中往两边撇，梢子略垂
        t = rng.random() ** .85
        hair(2.4 + t * 19, zc + 9.6 - 3. * t ** 1.5 - rng.random() * (4. - 2.6 * t), math.radians(-62 + 44 * t + rng.normal(0, 7)), (2.6 + 2.4 * t) * rng.uniform(.7, 1.15))
    for _ in range(360):  # 下巴一撮
        x = abs(rng.normal(0, 5.))
        hair(x, zc - 15.5 - rng.random() * 15 - x * .15, math.radians(-88 - x * 2.2 + rng.normal(0, 8)), rng.uniform(3., 5.4))
    return np.clip(np.asarray(im.filter(ImageFilter.GaussianBlur(.8)), 'f4') / 255 * 1.15, 0, 1)


def skin(look, atlas, pos, nor, flags):
    """atlas 是原来的皮肤图（已切出头这块），pos 是每个贴图点在脸上的位置（毫米）。"""
    lin = atlas ** 2.2
    lum = lin @ np.array([.3, .59, .11])
    soft = blur(lin, 26)
    fine = np.clip(lum / np.maximum(blur(lum, 9), 1e-3), .72, 1.25)  # 毛孔、细纹
    tone = hexed(look['skin']) ** 2.2
    ratio = soft / np.median(soft[flags['face']], 0)
    ratio = np.clip(ratio, .5, 1.5)
    k = look.get('rough', .45)
    out = tone * (1 + (ratio - 1) * k) * (1 + (fine[..., None] - 1) * look.get('pores', .45))
    return out, lin


def paint(key, look, v, g):
    c = Canvas()
    w = H.turn(v, g) * 1000
    eye = (H.turn(H.joint(v, 'l-eye')[None], g)[0]) * 1000
    q = w - np.array([0, eye[1], eye[2]])
    G = H.base()[2]
    pick = lambda name, order: q[[sorted({i for f, _ in G[name] for i in f})[k] for k in order]][:, [0, 2]]
    up, low = spread(pick('helper-l-eyelashes-2', UPPER)), spread(pick('helper-l-eyelashes-1', LOWER))
    f = look['female']
    # ---- 摊开：每个贴图点在脸上的哪里 ----
    faces, T = head_faces(w, eye), H.base()[1]
    n = smooth(w, G['body'])
    pos, nor, hit = unroll(faces, T, q, n)
    src = Image.open(H.PACK / ('skins/young_asian_female/young_lightskinned_female_diffuse3.png' if f else 'skins/young_asian_male/young_lightskinned_male_diffuse3.png')).convert('RGB')
    s = src.size[0]
    atlas = np.asarray(src.crop((int(BOX[0] * s), int((1 - BOX[3]) * s), int(BOX[1] * s), int((1 - BOX[2]) * s))).resize((SIZE, SIZE), Image.BICUBIC), 'f4') / 255
    X, Y, Z = pos[..., 0], pos[..., 1], pos[..., 2]
    ax = np.abs(X)
    front = st(-nor[..., 1], -.05, .25) * st(-Y, -45, -20)
    face = hit & (Y < 25) & (Z < 40) & (Z > -90)
    rgb, lin = skin(look, atlas, pos, nor, {'face': face & (ax < 55)})
    if look.get('portrait'):
        from court_material import bake_portrait
        wet = bake_portrait(look, rgb, pos, hit, up, low)
        return finish(key, look, v, g, w, eye, up, low, hit, Z, faces, T, rgb, lin, wet)
    red = lin[..., 0] / np.maximum(lin[..., 1], 1e-3)
    mouth = q[sorted({i for fs, _ in lips() for i in fs})]
    zc = float((np.percentile(mouth[:, 2], 20) + np.percentile(mouth[:, 2], 80)) / 2)
    base = np.median(red[face & (ax < 40) & (Z < zc + 30)])
    lip = st(blur(red, 5) / base, 1.10, 1.34) * st(ax, look.get('lipw', 25), look.get('lipw', 25) - 5) * st(np.abs(Z - zc), 17, 12) * front

    def lay(mask, col, k):
        a = np.clip(mask * k, 0, 1)[..., None]
        rgb[:] = rgb * (1 - a) + (hexed(col) ** 2.2) * a

    def tint(mask, col, k):  # 像水彩一样叠上去
        a = np.clip(mask * k, 0, 1)[..., None]
        rgb[:] = rgb * (1 - a + a * np.array(col))

    rim_ = st(-Y, 4, 9) * st(ax, 8, 12)  # 眼皮的边是朝下的，不看朝向也要画上

    def take(sheet, edge=False):  # 从画布取
        u, t = (ax + WIDE) * MM, (UP - Z) * MM
        i, j = np.clip(t.astype(int), 0, c.h - 1), np.clip(u.astype(int), 0, c.w - 1)
        return sheet[i, j] * (np.maximum(front, rim_) if edge else front) * hit
    spot = lambda x, z, rx, rz: np.exp(-(((ax - x) / rx) ** 2 + ((Z - z) / rz) ** 2)) * front
    # ---- 明暗：眼窝、鼻侧、颧下淡淡收一点，鼻梁和苹果肌提一点 ----
    warm = (.80, .62, .54)
    tint(spot(17, 6, 7, 9), warm, .34 if not f else .22)
    tint(spot(11.5, -14, 4.5, 15), warm, .22 if not f else .10)
    tint(spot(52, -48, 13, 20), warm, .34 if not f else .26)
    tint(spot(0, zc - 13, 13, 3.2), warm, .30)
    tint(spot(0, zc + 9.5, 3, 4), warm, .12)
    rgb *= 1 + (spot(0, -8, 3.2, 26) * .10 + spot(32, -21, 13, 8) * .07 + spot(0, zc - 25, 8, 7) * .05)[..., None]
    if look.get('style'):  # 厚涂：每个面按朝向上色，暗部偏冷、亮部偏暖，边界带一点笔触
        bone = look.get('bone', .8 if not f else .5)
        rng_ = np.random.default_rng(11)
        dab = blur(np.repeat(np.repeat(rng_.random((SIZE // 16, SIZE // 5 + 1)), 16, 0), 5, 1)[:SIZE, :SIZE].astype('f4'), 3)
        dab = (dab - dab.mean()) / max(dab.std(), 1e-6)
        facing = nor[..., 1] * -.62 + nor[..., 2] * .66 + dab * .045
        dab = dab * min(1, .35 + bone) * st(Z, -72, -48) * (.35 + .65 * st(Z, 8, 30))  # 脖子上的贴图拉得开，笔触会成一道道横纹
        steps = st(facing, -.10, .16) * .40 + st(facing, .30, .46) * .34 + st(facing, .66, .84) * .26  # 三个台阶，不是一片糊过去
        dark = (1 - steps) * hit * st(Z, 75, 55) * (Y < 60) * (1 - .75 * np.exp(-(ax / 26) ** 2 - ((Z - zc) / 15) ** 2)) * (1 - .6 * np.exp(-(ax / 20) ** 2 - ((Z - zc + 26) / 12) ** 2))
        dark = blur(dark.astype('f4'), 9)
        tint(dark, (.60, .47, .50), .16 + .42 * bone)
        cool, hot = (.60, .46, .48), (1.03, .90, .84)
        tint(np.exp(-((ax - 10.5 - .10 * np.abs(np.minimum(Z, 0))) / 3.6) ** 2) * st(Z, -36, -24) * st(Z, 15, 6) * front, cool, .24 + .36 * bone)  # 鼻侧
        tint(spot(17, 7.5, 8, 5.5), cool, .12 + .46 * bone)  # 眉骨底下
        run = (ax - 36) * .62 - 50  # 颧骨底下那道斜面：从耳前往嘴角收
        tint(np.exp(-((Z - run - 1) / 8.5) ** 2) * st(ax, 27, 40) * st(ax, 74, 62) * hit, cool, .06 + .56 * bone)
        tint(spot(0, zc - 12.5, 11, 3.4), cool, .22 + .3 * bone)  # 下唇底下
        tint(st(ax, 50, 64) * st(Z, 4, 20) * st(Z, 62, 44) * hit, cool, .06 + .28 * bone)  # 太阳穴
        neck_ = st(-nor[..., 2], .15, .55) * st(-Z, 60, 84) + st(-Z, 104, 122) * .55
        tint(np.clip(neck_, 0, 1) * hit * (Y < 70), (.62, .48, .48), .62)  # 下巴底下和脖子
        rgb *= 1 + (spot(0, -6, 2.6, 24) * .13 + spot(43, -20, 12, 6) * .10 + spot(0, zc - 24, 7, 6) * .06 + spot(0, 36, 22, 14) * .06)[..., None]
        tint(spot(0, -31, 8, 6) + spot(36, -30, 16, 9) * .8, hot, .55)
        rgb *= 1 + (dab * .018 * hit)[..., None] * np.array([1.2, .9, .8])
    if f and look.get('style'):
        rgb *= 1 + (np.exp(-(((ax - 25) / 13) ** 2 + ((Z + 12.5) / 4.5) ** 2)) * front * .10)[..., None]  # 眼下那道沟提亮
    corner = float(np.percentile(np.abs(mouth[:, 0]), 97))  # 嘴角收一点影子，不发亮
    tint(spot(corner + .2, zc + .5, 2.6, 2.2), (.72, .54, .50), .28 if look.get('style') else .75)
    if f:
        tint(spot(39, -27, 17, 12), (1.0, .60, .58), look.get('blush', .42))
        tint(spot(0, -36, 9, 6), (1.0, .72, .68), .22)
    else:
        tint(spot(38, -28, 17, 13), (.98, .74, .68), .20)
        hair_ = st(Z, zc + 16, zc + 8) * st(Z, -112, -88) * st(ax, 62, 48) * (1 - st(np.abs(Z - zc), 12, 6) * st(ax, 26, 20)) * front
        tint(hair_, (.74, .78, .80), look.get('stubble', .22))
    # ---- 眼：眼影、双眼皮、眼线 ----
    lift = lambda p, dz, dx=0.: np.stack([p[:, 0] + dx, p[:, 1] + dz], 1)
    shadow = c.line(lift(up, 2.6), [4, 7, 8, 7], 2.2)
    tint(take(shadow), look.get('shadow', (.80, .52, .46) if f else (.72, .56, .48)), .42 if f else .30)
    crease = lift(up[6:72], look.get('fold', 3.1 if f else 2.3))
    crease[:, 1] += np.linspace(-1.1, .2, len(crease))
    tint(take(c.line(crease, [.15, .5, .6, .5, .05], .24)), (.42, .24, .18), .80 if f else .66)
    tail = up[-1] + np.array([[0, 0], [2.0, .9], [4.4, 2.5]]) * look.get('wing', 1. if f else .3)
    liner = np.concatenate([up[2:], tail[1:]])
    lay(take(c.line(lift(liner, .35), [.7, 1.5, 2.1, 2.5, 2.5, .2] if f else [.6, 1.3, 1.7, 2.0, 1.9, .3], .16), True), 0x160c0a, .97 if f else .93)
    lay(take(c.line(lift(low[3:72], -.30), [.1, .4, .8, .5], .35), True), 0x4a2a20, .70 if f else .42)
    tint(take(c.line(lift(low, -3.4), [2.5, 3.4, 2.4], 1.2)), (1., .78, .72), .22 if f else .10)  # 卧蚕
    rgb *= 1 + take(c.line(lift(low, -2.1), [.8, 1.4, .8], .7))[..., None] * .07
    # ---- 唇 ----
    rose = hexed(look['lip']) ** 2.2
    k = lip * look.get('lipk', .85 if f else .42)
    relief = np.clip(lum_of(lin) / np.maximum(blur(lum_of(lin), 14), 1e-3), .7, 1.3)
    inner = np.exp(-((Z - zc - 1.0) / 3.4) ** 2)
    rgb[:] = rgb * (1 - k[..., None]) + rose * (relief * (1.10 - .42 * inner))[..., None] * k[..., None]
    seam = np.exp(-((Z - look.get('seam', zc)) / .7) ** 2) * 0
    rgb *= 1 - seam[..., None]
    # 两唇之间朝里翻的那一圈，不涂就是一条白线
    inside = st(ax, corner + .5, corner - 3) * st(np.abs(Z - zc), 9, 5) * st(-nor[..., 1], .45, .10) * hit
    lay(inside, 0x8a403c if f else 0x7a463c, .90)
    if look.get('style'):  # 两唇之间一条细细的深线
        slit = (H._seam(v) - g) * 100 - eye[2]
        tint(np.exp(-((Z - slit) / .85) ** 2) * st(ax, corner + 1.5, corner - 2) * st(-Y, 5, 12) * hit, (.40, .24, .24), .85)
    # ---- 眉 ----
    lay(take(brows(c, look)), look.get('browc', 0x231813), look.get('browk', .92))
    if look.get('beard'):
        root = (st(Z, zc + 3, zc + 5) * st(Z, zc + 12, zc + 9) * st(ax, 23, 17) + st(Z, zc - 34, zc - 26) * st(Z, zc - 13, zc - 17) * st(ax, 13, 7)) * front
        tint(np.clip(root, 0, 1), (.62, .60, .60), .55)
        lay(take(beard(c, zc)), 0x1d1512, .92)
    # ---- 头皮：发际线往里渐渐染成发色，再画些短短的发根，头发缝里不露白 ----
    top = (66 if f else 69) - 3 * st(ax, 0, 14) + 4 * st(ax, 14, 34) - 46 * st(ax, 40, 72) + look.get('hairline', 0)
    grid = blur(np.random.default_rng(3).random((SIZE, SIZE)).astype('f4'), 1.3)
    grid = (grid - grid.mean()) / grid.std()
    inn = st(Z - top + grid * 2.2, -1, 12) * (Y < 60) + st(Y, 55, 75) * st(Z, -62, -40) * (1 - st(Y, 40, 60) * 0)
    ear = st(ax, 70, 74) * (Y < 98) * (Z < 27) * (Z > -60)
    if not look.get('bald'):
        lay(np.clip(inn, 0, 1) * (1 - ear) * hit, look.get('hairc', 0x1d1512), .93)
    # ---- 眼珠 ----
    alb = np.clip(rgb, 0, 1)
    wet = np.zeros((SIZE, SIZE))
    wet[:] = lip * (.6 if f else .2) * (1 - inside)
    return finish(key, look, v, g, w, eye, up, low, hit, Z, faces, T, alb, lin, wet)


def finish(key, look, v, g, w, eye, up, low, hit, Z, faces, T, alb, lin, wet):
    a, b, e0, e1 = (int(round(k * SIZE)) for k in EYE)
    n_ = b - a
    gy, gx = np.mgrid[0:n_, 0:n_]
    ex, ez = (gx + .5) / n_ * 26 - 13, 13 - (gy + .5) / n_ * 26
    alb[SIZE - e1:SIZE - e1 + n_, a:b] = iris(ex, ez, look)
    wet[SIZE - e1:SIZE - e1 + n_, a:b] = .67 if look.get('portrait') else 1
    hit[SIZE - e1 - 6:SIZE - e1 + n_ + 6, a - 6:b + 6] = True
    tone = hexed(look['skin']) ** 2.2
    edge = blur(hit.astype('f4'), 26)  # 脸皮这片的边上收成底色，和脖子接得上
    k = st(edge, .93, .62)[..., None] * hit[..., None]
    if look.get('portrait'):
        # UV 在眼裂和口缝也会断开，那里必须保留眼线和唇色。
        k *= (1 - st(Z,-86,-80)*st(Z,12,5))[...,None]
    dim = np.array([.80, .70, .68]) if look.get('style') else np.ones(3)  # 脖子在下巴的影子里，比脸深一点
    if look.get('portrait'):
        # 颌下的两块 UV 用相同的底色和高度渐变，阴影由真实曲面和顶点遮蔽承担。
        dim = np.array([.94, .91, .89])
    alb = alb * (1 - k) + tone * (1 - (1 - dim) * st(-Z, 62, 92)[..., None]) * k
    n0, n1, n2, n3 = (int(round(k * SIZE)) for k in NECK)
    down = np.linspace(0, 1, n3 - n2)[:, None, None]  # 上头挨着下巴，暗一点
    alb[SIZE - n3:SIZE - n2, n0:n1] = tone * dim ** (1 - .55 * st(down, .25, 1.)) * ((.86 + .14 * st(down, 0, .5)) if not look.get('style') else 1)
    hit[SIZE - n3 - 6:SIZE, n0 - 6:] = True
    alb = bleed(alb, hit)
    out = np.round(alb ** (1 / 2.2) * 255).astype('u1')
    Image.fromarray(out).save(WORK / f'face-{key}_c.png')
    fine = lum_of(lin)
    height = (blur(fine, 1.2) - blur(fine, 7)) * look.get('relief', 1.)
    gy_, gx_ = np.gradient(height)
    nm = np.stack([np.clip(.5 - gx_ * 5, 0, 1), np.clip(.5 + gy_ * 5, 0, 1), wet], -1)
    nm[SIZE - e1:SIZE - e1 + n_, a:b, :2] = .5
    nm[SIZE - n3 - 12:, n0 - 12:] = (.5, .5, 0)  # 脖子那格留平，不然原图的杂纹会变成一道道横棱
    Image.fromarray(np.round(nm * 255).astype('u1')).save(WORK / f'face-{key}_n.png')
    shop = Path(__file__).resolve().parents[3] / 'public' / 'walk' / 'heads'
    shop.mkdir(parents=True, exist_ok=True)
    for kind, a_, q in (('c', out, 95 if look.get('portrait') else 86), ('n', np.round(nm * 255).astype('u1'), 82)):
        px = look.get('px', 1024) // (1 if kind == 'c' else 2)
        Image.fromarray(a_).resize((px, px), Image.LANCZOS).save(shop / f'{key}_{kind}.webp', quality=q, method=6)
    # ---- 形状 ----
    neck = neck_faces(w, eye, look.get('portrait', False))
    used = sorted({i for fc, _ in faces for i in fc} | {i for fc in neck for i in fc})
    back = {i: k for k, i in enumerate(used)}
    uv = remap(np.array([T[i] for _, t in faces for i in t]))
    ang = lambda p: np.arctan2(p[0], -(p[1] - eye[1] - 85)) / (2 * np.pi) + .5
    more = []
    for fc in neck:
        u = np.array([ang(w[i]) for i in fc])
        u = np.where(u < u.max() - .5, u + 1, u) if u.max() - u.min() > .5 else u
        more += [(NECK[0] + .004 + np.clip(a_, 0, 1) * .08, NECK[2] + .004 + np.clip((w[i][2] - eye[2] + 180) / 130, 0, 1) * .08) for a_, i in zip(u, fc)]
    uv = np.concatenate([uv, np.array(more)])
    faces = faces + [(fc, None) for fc in neck]
    ball = eyeball(v, g, look.get('style', {}).get('lid'))
    lip_ = (w - np.array([0, eye[1], eye[2]]))[sorted({i for fs in H._lip_faces() for i in fs})]  # 嘴里垫一小片深色，嘴角的细缝不漏底
    half, seam_ = np.abs(lip_[:, 0]).max(), (H._seam(v) - g) * 100 - eye[2]
    plug = []
    for x in np.linspace(-.84, .84, 13) * half:
        near = lip_[(np.abs(lip_[:, 0] - x) < 2.5) & (np.abs(lip_[:, 2] - seam_) < 6)]
        plug.append((x, (near[:, 1].min() if len(near) else 0) + 8.5, seam_))
    np.savez(WORK / f'face-{key}.npz', v=w[used] / 1000, eye=eye / 1000, faces=np.array([[back[i] for i in (fc if len(fc) == 4 else fc + fc[-1:])] for fc, _ in faces]), uv=uv, up=up, low=low, ball=ball, plug=np.array(plug) / 1000, index=np.array(used))
    print(key, len(faces), '面', '高', round(w[:13380, 2].max()), '眼', eye.round(1), '嘴', round(seam_, 1))


def lum_of(a):
    return a @ np.array([.3, .59, .11])


def lips():
    import gzip
    t = json.load(gzip.open(H.DATA / 'uv_layers' / 'lips_solid.json.gz'))
    body = H.base()[2]['body']
    return [body[int(k)] for k in t if int(k) < len(body)]


def iris(x, z, look):
    """眼珠正面：眼白、虹膜、瞳孔、一点高光。"""
    r = np.hypot(x, z)
    ang = np.arctan2(z, x)
    R = look.get('iris', 6.5)
    rng = np.random.default_rng(4)
    rays = sum(np.sin(ang * k + rng.uniform(0, 6)) * rng.uniform(.3, 1) for k in (17, 29, 41, 53, 67)) / 3
    white = np.array([.80, .77, .74]) * (1 - .32 * st(r, 7, 13))[..., None]
    white = white * (1 - .10 * st(np.abs(x), 8, 12)[..., None] * np.array([0, 1, 1]))
    dark = hexed(look.get('irisc', 0x3a2015)) ** 2.2
    big = R / 6.5
    glow = np.exp(-(((x) / (4.2 * big)) ** 2 + ((z + 3.2 * big) / (2.6 * big)) ** 2))  # 下半圈亮一点，眼神才活
    col = dark * (.75 + .30 * rays[..., None] * st(r, 2.2, 5)[..., None] + glow[..., None] * np.array([2.6, 2.4, 2.1]))
    col = col * (1 - .80 * st(r, R - 1.3, R - .1))[..., None]
    col = col * (1 - .93 * st(r, 2.7 * big, 2.2 * big))[..., None]
    k = st(r, R + .35, R - .25)[..., None]
    out = white * (1 - k) + np.clip(col, 0, 1) * k
    out = out * (1 - .42 * st(z, 3.0, 8.0))[..., None]  # 上眼皮压下来的影子
    lights = ((-2.3, 2.5, 1.05 * big ** 2, 1.), (2.3, -2.6, .62 * big, .55))
    if look.get('portrait'):
        # 眼白外缘透出血色，眼睑在眼球曲面上留一小片软阴影。
        edge = st(abs(x), 3.5, 12.5)
        out *= 1 - (1-k) * ((.19 + edge*.25 + st(abs(z),1.6,5)*.16)[...,None]
                               * np.array([.83,1.02,1.06]))
        # 上眼皮的投影和虹膜下缘的暖色弧光
        out *= (1 - .56 * st(z, -1.3, 4.1) - .32 * st(r, R, 13))[..., None]
        # 虹膜下半圈留一线透光，偏上方映入柔光，暗瞳和眼睑阴影仍然分开。
        arc = np.exp(-((r - R * .61)/1.26)**2) * st(-z + .27*x, -.6, 3.6)
        out += (arc * (1+.27*rays))[..., None] * np.array([.092, .052, .023])
        window = np.exp(-((x+1.9)/2.9)**2 - ((z-1.18)/1.25)**2) * k[...,0]
        out += window[...,None] * np.array([.042,.049,.063])
        lights = ((-1.95, 1.14, .81 * big, 1.), (-.59, 1.28, .32 * big, .7), (2.62, -2.16, .45 * big, .51))
    if look.get('portrait') in ('swords','girl'):
        # 窗光靠近瞳孔上缘，下半圈的透光保留虹膜自身颜色。
        out *= (1-.24*st(r,3.65,2.35))[...,None]
        lights = ((-2.1, 1.12, 1.0 * big, 1.),(-.63,1.16,.36,.72),(2.35,-2.02,.49,.78))
    for a, b, s, w in lights:
        h = st(np.hypot(x - a, z - b), s + .3, s - .3)[..., None] * w
        out = out * (1 - h) + h * .97
    return out


def head_faces(w, eye):
    """头和脖子的面，只留皮肤那一片。"""
    T = H.base()[1]
    return [(f, t) for f, t in H.base()[2]['body'] if min(T[i][0] for i in t) > BOX[0] and min(w[i][2] for i in f) > eye[2] - 185 and max(abs(w[i][0]) for i in f) < 105]


def smooth(w, faces):
    n = np.zeros_like(w)
    f = np.array([fc if len(fc) == 4 else fc + fc[-1:] for fc, _ in faces])
    c = np.cross(w[f[:, 2]] - w[f[:, 0]], w[f[:, 3]] - w[f[:, 1]])
    for i in range(4):
        np.add.at(n, f[:, i], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def remap(uv):
    return np.stack([(uv[:, 0] - BOX[0]) / (BOX[1] - BOX[0]), (uv[:, 1] - BOX[2]) / (BOX[3] - BOX[2])], 1)


def unroll(faces, T, q, n):
    """把每个面画到贴图上，记下每个贴图点的位置和朝向。"""
    pos, nor = np.zeros((SIZE, SIZE, 3), 'f4'), np.zeros((SIZE, SIZE, 3), 'f4')
    hit = np.zeros((SIZE, SIZE), bool)
    for f, t in faces:
        uv = remap(T[t]) * SIZE
        uv[:, 1] = SIZE - uv[:, 1]
        for tri in ((0, 1, 2), (0, 2, 3)) if len(f) == 4 else ((0, 1, 2),):
            a, b, c = uv[list(tri)]
            x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)) - 1, 0).astype(int)
            x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)) + 1, SIZE).astype(int)
            if x1 <= x0 or y1 <= y0:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
            area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(area) < 1e-9:
                continue
            k1 = ((gx - a[0]) * (c[1] - a[1]) - (gy - a[1]) * (c[0] - a[0])) / area
            k2 = ((b[0] - a[0]) * (gy - a[1]) - (b[1] - a[1]) * (gx - a[0])) / area
            k0 = 1 - k1 - k2
            on = (k0 > -.02) & (k1 > -.02) & (k2 > -.02)
            ids = [f[i] for i in tri]
            K = np.stack([k0, k1, k2], -1)[on]
            pos[y0:y1, x0:x1][on] = K @ q[ids]
            nor[y0:y1, x0:x1][on] = K @ n[ids]
            hit[y0:y1, x0:x1][on] = True
    return pos, nor, hit


def bleed(a, hit, times=24):
    """没画到的地方拿旁边的颜色填上，缩小看时边上才不透出杂色。"""
    a, hit = a.copy(), hit.copy()
    for step in (1, 2, 4, 8, 16, 32, 64, 128):
        for _ in range(2):
            for dy, dx in ((step, 0), (-step, 0), (0, step), (0, -step)):
                src, on = np.roll(a, (dy, dx), (0, 1)), np.roll(hit, (dy, dx), (0, 1))
                new = on & ~hit
                a[new], hit[new] = src[new], True
    return a


def eyeball(v, g, lid=None):
    """左眼珠的中心和半径（米）。"""
    if lid:
        c = H.turn(H.joint(v, 'l-eye')[None], g)[0]
        up = H.turn(v[H._lid(H.UPPER, 'helper-l-eyelashes-2')], g)
        x = (lid[0] + lid[2]) / 2000
        k = up[np.argmin(np.abs(up[:, 0] - x))]
        r = H.BALL / 1000
        return np.array([x, k[1] + .0009 + math.sqrt(r * r - (k[2] - c[2]) ** 2), c[2], r])
    q = H.turn(v, g)[sorted({i for f, _ in H.base()[2]['helper-l-eye'] for i in f})]
    c = H.turn(H.joint(v, 'l-eye')[None], g)[0]
    return np.array([*c, (q[:, 0].max() - q[:, 0].min()) / 2])


def neck_faces(w, eye, portrait=False):
    """脖子：原来的贴图把它画在身子那片上，这里另摊到贴图的空角里。"""
    T = H.base()[1]
    # 调整过下颏后，耳下第一圈颈部四边形会跨过旧的高度截线。
    top, bottom, front = (43, 186, -3) if portrait else (60, 172, 5)
    return [f for f, t in H.base()[2]['body']
            if min(T[i][0] for i in t) <= BOX[0]
            and eye[2] - bottom < min(w[i][2] for i in f)
            and np.mean([w[i][2] for i in f]) < eye[2] - top
            and max(abs(w[i][0]) for i in f) < 85
            and np.mean([w[i][1] for i in f]) > eye[1] + front]


def main(keys):
    looks = json.load(open(Path(__file__).with_name('faces.json'), encoding='utf8'))
    for key in keys or looks:
        look = looks[key]
        if key in ('scholar', 'lady'):
            from portrait_style import profile, expression
            look = profile(key, look)
        elif key in ('girl', 'swords', 'noble', 'ranger'):
            from ensemble_faces import character, features
            from portrait_style import expression
            look = character(key, looks)
        s = H.person(look['female'], **look.get('person', {}))
        s.update(look['sliders'])
        v = H.stylize(H.refine(H.shape(s), **look.get('fix', {})), **look.get('style', {}))
        if look.get('style'):
            v = H.shut(v)
        if look.get('portrait'):
            v = expression(v, H, look['female'])
            if look['portrait'] == key:
                v = features(v, H, key)
        paint(key, look, v, H.ground(v))


if __name__ == '__main__':
    main(sys.argv[1:])
