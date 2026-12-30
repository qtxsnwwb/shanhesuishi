"""大石头、大假山用的石皮：横竖都能接着铺的一张，给太大、没法单独烘一张贴图的石头用（桃花洞、神运峰、玲峰）。
python scripts/walk/stone_skins.py taihu|qing [存到哪个目录]。颜色、朝向、凹处多暗都由同一张高低图算出来，全是程序生成的，不用照片。
青石皮：一层层厚薄不一的层理，走一截就断、就错开；太湖石皮：大小套着的水蚀凹窝。两百五十六点一米。"""
import sys
from pathlib import Path

import numpy as np

CACHE = Path(sys.argv[2] if len(sys.argv) > 2 else 'D:/Projects/myProject/虹桥试做/石头二/cache')
PX = 256  # 一米多少点
SIZE = {'qing': (2048, 768), 'taihu': (2048, 1024)}


def noise(u, v, nu, nv, seed):
    """两头接得上的平滑噪声：横竖各 nu、nv 格，u、v 从 0 到 1。"""
    g = np.random.default_rng(seed).uniform(-1, 1, (nv, nu)).astype('f4')
    x, y = (u % 1) * nu, (v % 1) * nv
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    f, h = x - i, y - j
    f, h = f * f * (3 - 2 * f), h * h * (3 - 2 * h)
    at = lambda a, b: g[(j + b) % nv, (i + a) % nu]
    return (at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - h) + (at(0, 1) * (1 - f) + at(1, 1) * f) * h


def cells(u, v, nu, nv, seed, jitter=.9):
    """蜂窝：离最近、次近的芯多远（按格子算），和这一格的几个随机数。"""
    q = np.random.default_rng(seed)
    p, luck = q.uniform(.5 - jitter / 2, .5 + jitter / 2, (nv, nu, 2)), q.random((nv, nu))
    x, y = (u % 1) * nu, (v % 1) * nv
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    one, two, who = np.full(x.shape, 9.), np.full(x.shape, 9.), np.zeros(x.shape)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            at = (j + b) % nv, (i + a) % nu
            d = np.hypot(i + a + p[at][..., 0] - x, j + b + p[at][..., 1] - y)
            near = d < one
            two = np.where(near, one, np.minimum(two, d))
            who = np.where(near, luck[at], who)
            one = np.where(near, d, one)
    return one, two, who


def blur(a, r):
    for ax in (0, 1):
        k = max(1, int(r))
        w = np.concatenate([np.take(a, range(-k, 0), ax), a, np.take(a, range(0, k + 1), ax)], ax)
        c = np.cumsum(w, ax, dtype='f8')
        c = np.concatenate([np.zeros_like(np.take(c, [0], ax)), c], ax)
        n = a.shape[ax]
        a = (np.take(c, range(2 * k + 1, 2 * k + 1 + n), ax) - np.take(c, range(0, n), ax)) / (2 * k + 1)
    return a


def qing(w, h):
    q = np.random.default_rng(8)
    x, y = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)
    wide, tall = w / PX, h / PX
    z = (y + .024 * noise(x, y, 5, 2, 1) + .007 * noise(x, y, 17, 6, 2) + .0022 * noise(x, y, 70, 20, 9)) % 1 * tall  # 层理微微起伏
    cuts = [0.]
    while cuts[-1] < tall - .03:
        cuts.append(cuts[-1] + (q.uniform(.09, .21) if q.random() < .30 else q.uniform(.020, .065)))
    cuts[-1] = tall
    cuts = np.array(cuts)
    k = np.clip(np.searchsorted(cuts, z, 'right') - 1, 0, len(cuts) - 2)
    out, crack, who = np.zeros((h, w)), np.full((h, w), 9.), np.zeros((h, w))
    for i in range(len(cuts) - 1):
        at = k == i
        at_x = (x[at] * wide + .10 * noise(x[at], y[at], 24, 30, 30 + i) + .03 * noise(x[at], y[at], 90, 70, 60 + i)) % wide
        thick = cuts[i + 1] - cuts[i]
        n = max(3, int(wide / (q.uniform(.35, .75) + thick * 4)))  # 薄的断得碎，厚的长
        ends = np.sort((np.arange(n) + q.uniform(-.38, .38, n)) / n * wide)
        put, face, lean = q.uniform(-.017, .017, n) * (1 + thick * 2), q.random(n), q.normal(0, .035, n)
        j = np.searchsorted(ends, at_x, 'right') % n
        off = (at_x - ends[j]) % wide
        far = np.minimum(off, (ends[(j + 1) % n] - at_x) % wide)
        out[at] = put[j] + lean[j] * (off - .3) * .3
        who[at] = face[j]
        crack[at] = np.minimum(np.minimum(z[at] - cuts[i], cuts[i + 1] - z[at]), far + .007 * noise(x[at], y[at], 160, 60, 3))
    chip = noise(x, y, 60, 24, 4) * .5 + noise(x, y, 130, 50, 5) * .3
    one, two, luck = cells(x, y, 46, 18, 6)
    out += (luck - .5) * .008 + chip * .007 + noise(x, y, 330, 124, 7) * .0022 + noise(x, y, 700, 262, 8) * .0010
    edge = np.clip(1 - crack / .012, 0, 1)
    out -= edge ** 1.5 * .020
    base = np.array((.132, .144, .150))
    c = base * (1 + .20 * (who - .5) + .16 * noise(x, y, 9, 5, 11) + .10 * noise(x, y, 120, 46, 12))[..., None]
    rust = np.clip(noise(x, y, 14, 6, 13) + .5 * noise(x, y, 60, 60, 14) - .35, 0, 1)
    c = c * (1 + np.array((.55, .18, -.18)) * (rust * .5)[..., None])
    worn = np.clip(1 - np.abs(crack - .016) / .012, 0, 1) * np.clip(noise(x, y, 70, 30, 15) + .4, 0, 1)
    c = c + (np.array((.245, .248, .235)) - c) * (worn * .34)[..., None]
    c = c * (1 - .55 * edge)[..., None]
    return out, c, 9


def taihu(w, h):
    x, y = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)
    bx, by = x + .012 * noise(x, y, 9, 5, 1) + .004 * noise(x, y, 30, 15, 2), y + .016 * noise(x, y, 8, 4, 3) + .005 * noise(x, y, 28, 14, 4)
    out = .05 * noise(x, y, 7, 3, 5)
    for nu, nv, deep, wide, seed in ((22, 7, .070, .60, 21), (52, 18, .026, .55, 22), (128, 50, .0085, .5, 23)):
        one, two, luck = cells(bx, by, nu, nv, seed)
        u = np.clip((two - one) / wide, 0, 1)
        out -= (1 - (1 - u) ** 2) * deep * (.3 + .7 * luck)
    out = blur(out, 2)
    for nu, nv, size, deep, seed in ((30, 14, .30, .045, 31), (70, 34, .26, .016, 32), (150, 74, .24, .007, 33)):  # 小窝
        one, _, luck = cells(bx + .010 * noise(x, y, 60, 30, seed + 3), by + .016 * noise(x, y, 50, 26, seed + 4), nu, nv, seed)
        r = size * np.clip(luck * 2.4 - 1.2, .0, 1) + 1e-3
        out -= np.sqrt(np.clip(1 - (one / r) ** 2, 0, 1)) * deep * np.clip((luck - .62) * 5, 0, 1)
    out += noise(x, y, 300, 150, 41) * .0016 + noise(x, y, 720, 360, 42) * .0009
    low = np.clip((blur(out, 26) - out) / .035, -1, 1)
    base = np.array((.200, .214, .216))
    c = base * (1 + .18 * noise(x, y, 13, 7, 51) + .10 * noise(x, y, 46, 22, 52) + .08 * noise(x, y, 200, 100, 53))[..., None]
    c = c * (1 - .42 * np.clip(low, 0, 1))[..., None] * (1 + .20 * np.clip(-low, 0, 1))[..., None]
    run = np.clip(noise(x, y, 90, 4, 54) + .5 * noise(x, y, 30, 6, 55) - .25, 0, 1)
    c = c * (1 - .24 * run)[..., None]
    pale = np.clip(noise(x, y, 34, 17, 56) + .4 * noise(x, y, 180, 90, 57) - .42, 0, .4) / .4
    c = c + (np.array((.330, .336, .322)) - c) * (pale * .40)[..., None]
    return out, c, 14


for which in sys.argv[1:2]:
    w, h = SIZE[which]
    high, c, r = {'qing': qing, 'taihu': taihu}[which](w, h)
    gx, gy = ((np.roll(high, -1, a) - np.roll(high, 1, a)) * PX / 2 for a in (1, 0))
    n = np.stack([-gx, gy, np.ones_like(gx)], -1)  # 图上往下是 y 小的一头
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    ao = np.ones((h, w))
    for k, deep in ((r, .020), (r * 4, .055)):
        ao -= .42 * np.clip((blur(blur(high, k), k) - high) / deep, 0, 1)
    ao = np.clip(ao, .25, 1)
    np.savez_compressed(CACHE / f'皮-{which}.npz', d=np.clip(c, .01, .9).astype('f4'), n=(n * .5 + .5).astype('f4'), ao=ao.astype('f4'))
    if '看' in sys.argv:
        from PIL import Image
        light = np.clip(n @ (np.array((-.5, .55, .67))), 0, 1)
        Image.fromarray((np.clip((c * 3.2 * (.35 + .9 * light)[..., None] * ao[..., None]) ** .45, 0, 1) * 255).astype('u1')).save(CACHE.parent / '图' / f'皮-{which}.jpg', quality=88)
