"""牲口：驴、黄牛、马、双峰驼、狗、鸡鸭。blender -b --factory-startup -P props_animals.py -- [look=1] [only=donkey,…]
用体积捏出来，毛色画在顶点颜色上，再乘一张毛流贴图 hide.webp（料子名 hide）。头朝 -y（网页 +z），原点在四脚当中的地面，左边是 x>0。
骨头（四足一样）：0 身子 1 脖子 2 头 3 尾巴 4/5 左前腿上、下 6/7 右前 8/9 左后 10/11 右后；鸡鸭：0 身子 1 头颈 2 尾 3 左腿 4 右腿。"""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from props_common import *  # noqa: E402,F403

BLACK, HORN = hexed(0x1a1512), hexed(0x8f8168)


def away(p, pts):
    """每个点离一串线段多远，和走到哪（0 到 1）。"""
    pts = np.asarray(pts, float)
    best, at = np.full(len(p), 9.), np.zeros(len(p))
    n = len(pts) - 1
    for i in range(n):
        ab = pts[i + 1] - pts[i]
        t = np.clip((p - pts[i]) @ ab / max(1e-9, ab @ ab), 0, 1)
        d = np.linalg.norm(p - pts[i] - t[:, None] * ab, axis=1)
        on = d < best
        best[on], at[on] = d[on], (i + t[on]) / n
    return best, at


class Beast:
    """一头四足牲口的尺寸表：body 几个团块，neck、head、腿各是一串点和粗细（左边一条，右边照样）。"""

    def __init__(self, name, step, low, high, faces, seed=1):
        self.name, self.faces, self.r = name, faces, np.random.default_rng(seed)
        self.fur = 1.6
        self.c = Clay(low, high, step)

    def body(self, eggs, k):
        for c, r in eggs:
            self.c.join(self.c.egg(c, r), k)

    def neck(self, pts, radii, flat, k):
        self.necks = np.array(pts, float)
        self.c.join(self.c.path(pts, radii, flat, .02, 4), k)

    def head(self, pts, radii, flat, k=.05):
        self.heads = np.array(pts, float)
        self.c.join(self.c.path(pts, radii, flat, .01, 4), k)

    def leg(self, front, pts, radii, flat=(1, 1, 1), k=.07, hoof=(.045, .055, .05)):
        """最后一点是蹄子着地处。"""
        setattr(self, 'fore' if front else 'hind', np.array(pts, float))
        for s in (1, -1):
            q = [(s * x, y, z) for x, y, z in pts]
            a, b, h = [v * f for v, f in zip(hoof, (.88, .88, 1.))]
            foot = (q[-1][0], q[-1][1] * .55 + q[-2][1] * .45, h * .75)  # 腿一直接到蹄子里
            slim = [v if i < 3 else v * .80 for i, v in enumerate(radii)]
            self.c.join(self.c.path([*q[:-1], foot], [*slim, a * .74], flat, .012, 4), k)
            x, y, z = q[-1]
            if hoof:
                kk = 1 - (self.c.z / h) * .22
                d = np.maximum((np.sqrt(((self.c.x - x) / a) ** 2 + ((self.c.y - y - self.c.z * .35) / b) ** 2) - kk) * min(a, b), np.maximum(self.c.z - h, -self.c.z))
                self.c.join(d, .012)

    def tail(self, pts, radii, k=.03, flat=(1, 1, 1)):
        self.tails = np.array(pts, float)
        self.c.join(self.c.path(pts, radii, flat, .01, 4), k)

    def ears(self, root, way, long, wide, thick, turn=0.):
        """竖着的耳朵，朝前凹。"""
        self.ear = (np.array(root, float), unit(way) * long)
        for s in (1, -1):
            w = unit(np.array(way, float) * (s, 1, 1))
            a = np.array(root, float) * (s, 1, 1)
            m = frame(w, (0, 1, 0)) @ rot('z', turn * s)
            shape = self.c.egg(a + w * long * .5, (wide, thick, long * .55), m)
            scoop = self.c.egg(a + w * long * .56 + m[:, 1] * thick * .9 * (-1 if (m[:, 1] @ A(0, -1, 0)) < 0 else 1), (wide * .62, thick * .95, long * .42), m)
            self.c.join(np.maximum(shape, -scoop), .012)

    def finish(self, ink, eyes, bits=None, fur=0.):
        c = self.c
        if fur:
            c.d = c.d + fur * np.sin(c.x * 60 + np.sin(c.z * 30) * 1.5) * np.sin(c.z * 45 + c.y * 30)
        t = Thing(self.name, 3)
        t.solid('hide', thin(c.mesh(self.name, 2), self.faces), lambda p, n: ink(p, n) / PALE, 180)
        t.bits['hide'] = [(p, n, flow(p, n, self.belly - .02) * self.fur, c_) for p, n, _uv, c_ in t.bits['hide']]
        (ex, ey, ez), er = eyes
        for s in (1, -1):
            t.lathe('hide', (s * ex, ey, ez), [(0, -er), (er * .8, -er * .6), (er, 0), (er * .8, er * .6), (0, er)], (.012, .009, .007), 8, 180, vary=0)
            t.box('hide', (s * (ex + er * .72), ey - er * .45, ez + er * .45), (er * .3,) * 3, (.7, .7, .7), vary=0)
        if bits:
            bits(t)
        t.shade(.5, 24, True, .8, .34)
        return t

    def rig(self, p):
        """每个点跟哪些骨头。"""
        n = len(p)
        w = np.zeros((n, 12))
        s = p.copy()
        left = p[:, 0] >= 0
        s[:, 0] = np.abs(s[:, 0])
        d, at = away(p, self.necks)
        belly = self.belly
        up = (p[:, 1] < self.necks[0, 1] + .12) & (p[:, 2] > belly + .1)
        w[:, 1] = st(at, .06, .42) * up
        d2, at2 = away(p, self.heads)
        near = d2 < d + .03 * (1 + 0 * at)
        hh = st((p - self.heads[0]) @ unit(self.heads[-1] - self.heads[0]), -.06, .05)
        hh = np.maximum(hh, st(p[:, 2], self.heads[0, 2] + .02, self.heads[0, 2] + .06) * (p[:, 1] < self.heads[0, 1] + .10))
        w[:, 2] = hh * near * up
        w[:, 1] = np.maximum(0, w[:, 1] - w[:, 2])
        d3, at3 = away(p, self.tails)
        w[:, 3] = (st(p[:, 1], self.tails[0, 1] - .02, self.tails[0, 1] + .05) * (d3 < .11))
        for front, i in ((True, 4), (False, 8)):
            pts = self.fore if front else self.hind
            dl, _ = away(s, pts)
            knee = pts[self.knee]
            half = (self.fore[0, 1] + self.hind[0, 1]) / 2
            mine = (p[:, 1] < half) if front else (p[:, 1] >= half)
            top = st(-p[:, 2], -(belly + .20), -(belly - .04)) * mine * (w[:, 1] + w[:, 2] < .5) * (w[:, 3] < .5) * st(s[:, 0], .015, .06) * st(-dl, -belly * .27, -belly * .15)
            low = st(-p[:, 2], -(knee[2] + .05), -(knee[2] - .05))
            for side, j in ((left, i), (~left, i + 2)):
                w[:, j] = top * (1 - low) * side
                w[:, j + 1] = top * low * side
        w[:, 0] = np.clip(1 - w[:, 1:].sum(1), 0, 1)
        return pack4(w)

    def bones(self):
        web = lambda q: [round(float(v), 3) for v in (q[0], q[2], -q[1])]
        m = lambda q: np.array(q) * (-1, 1, 1)
        f, h, k = self.fore, self.hind, self.knee
        rows = [('身子', -1, (0, (f[0, 1] + h[0, 1]) / 2, self.belly + .2)), ('脖子', 0, self.necks[0]), ('头', 1, self.heads[0]), ('尾巴', 0, self.tails[0])]
        for nm, pts in (('前腿', f), ('后腿', h)):
            for sd, g in (('左', lambda q: q), ('右', m)):
                rows += [(f'{sd}{nm}上', 0, g(pts[0])), (f'{sd}{nm}下', len(rows), g(pts[k]))]
        return [{'name': a, 'parent': b, 'pivot': web(c)} for a, b, c in rows]


PALE = .74  # 毛贴图平均有多亮，顶点颜色先除掉


def flow(p, n, low):
    """贴图坐标顺着毛走：身上往后往下，腿上往下。v 是毛的方向，单位米。"""
    q, m = p.reshape(-1, 3, 3), np.abs(n.reshape(-1, 3, 3).mean(1))
    ax = np.argmax(m, 1)
    leg = q[:, :, 2].mean(1) < low
    back = unit((0, .88, -.47))
    v = np.where(leg[:, None], (0, 0, -1.), np.where((ax == 1)[:, None], (0, 0, -1.), np.where((ax == 2)[:, None], (0, 1., 0), back)))
    face = np.eye(3)[ax]
    u = np.cross(face, v)
    u = np.where((np.linalg.norm(u, axis=1) < .1)[:, None], (1., 0, 0), u)
    return np.stack([np.einsum('fkc,fc->fk', q, u), np.einsum('fkc,fc->fk', q, v)], 2).reshape(-1, 2)


def fur():
    """自己画的短毛贴图，四边接得上：一根根细毛顺着 v，一撮一撮深浅不同。"""
    n, q = 512, np.random.default_rng(3)
    y, x = np.mgrid[0:n, 0:n] / n * 6.28318
    k = np.fft.fftfreq(n) * n
    ky, kx = np.meshgrid(k, k, indexing='ij')

    def cloud(wx, wy):  # 横着细、竖着长的随机纹
        f = np.fft.fft2(q.normal(0, 1, (n, n))) * np.exp(-(kx / wx) ** 2 - (ky / wy) ** 2)
        g = np.real(np.fft.ifft2(f))
        return g / g.std()
    hair, tuft, patch = cloud(150, 16), cloud(26, 9), cloud(5, 4)
    bend = (cloud(6, 5) * 5).astype(int)
    row, col = np.mgrid[0:n, 0:n]
    hair, tuft = hair[row, (col + bend) % n], tuft[row, (col + bend) % n]
    g = np.clip(PALE + .095 * hair + .055 * tuft + .040 * patch, .2, 1)
    s = np.where(g < .0031308, g * 12.92, 1.055 * g ** (1 / 2.4) - .055)
    im = bpy.data.images.new('hide', n, n)
    im.colorspace_settings.name = 'sRGB'
    im.pixels.foreach_set(np.stack([s, s, s, np.ones_like(s)], 2).astype('f4').ravel())
    im.file_format = 'WEBP'
    im.filepath_raw = str(PROPS / 'hide.webp')
    im.save(quality=82)
    say('hide.webp', (PROPS / 'hide.webp').stat().st_size // 1024, 'KB')


def pack4(w):
    top = np.argsort(-w, 1)[:, :4]
    load = np.take_along_axis(w, top, 1)
    load /= load.sum(1, keepdims=True)
    whole = np.round(load * 255)
    whole[:, 0] += 255 - whole.sum(1)
    return top.astype('u1'), whole.astype('u1')


def coat(base, p, seed=1, vary=.10):
    return np.outer(1 + vary * 1.5 * noise(p, 5, seed) + vary * noise(p, 24, seed + 1), base)


def blend(rgb, where, col):
    w = np.clip(np.asarray(where, float), 0, 1)[:, None]
    rgb[:] = rgb * (1 - w) + np.asarray(col, float) * w


def donkey():
    b = Beast('donkey', .0095, (-.27, -1.20, -.0), (.27, .80, 1.56), 2600)
    b.belly, b.knee = .62, 3
    b.body([((0, -.26, .84), (.175, .30, .235)), ((0, .06, .82), (.205, .34, .225)), ((0, .36, .88), (.180, .235, .225)), ((0, -.40, .88), (.125, .17, .22))], .10)
    b.neck([(0, -.46, .94), (0, -.60, 1.08), (0, -.72, 1.22)], [.150, .110, .090], (.66, 1, 1), .09)
    b.head([(0, -.74, 1.25), (0, -.84, 1.19), (0, -.98, 1.04), (0, -1.05, .955)], [.092, .094, .062, .056], (.80, 1, 1), .05)
    b.leg(True, [(.10, -.38, .82), (.105, -.36, .64), (.10, -.385, .52), (.10, -.395, .385), (.10, -.385, .22), (.10, -.385, .12), (.10, -.42, 0)], [.095, .068, .046, .044, .029, .034], hoof=(.043, .056, .062))
    b.leg(False, [(.10, .42, .84), (.115, .33, .66), (.11, .43, .50), (.105, .475, .415), (.105, .455, .25), (.105, .445, .12), (.105, .415, 0)], [.135, .095, .056, .046, .032, .036], hoof=(.043, .056, .062))
    b.tail([(0, .575, .96), (0, .63, .86), (0, .645, .70), (0, .642, .58), (0, .64, .46)], [.026, .018, .018, .034, .010])
    b.ears((.044, -.70, 1.325), (.34, .16, 1.), .27, .046, .027, .5)
    c = b.c
    mane = np.maximum(np.maximum(np.abs(c.x) - .016 - .004 * np.sin(c.z * 160 + c.y * 90), c.path([(0, -.40, 1.10), (0, -.56, 1.24), (0, -.69, 1.36)], [.07, .075, .055], (1, 1, 1), .02)), -9)
    c.join(mane, .012)

    def ink(p, n):
        rgb = coat(hexed(0x776c5c), p, 3)
        x, y, z = p.T
        blend(rgb, st(-n[:, 2], .25, .75) * st(-z, -.80, -.62) * (z > .5) * .8, hexed(0xc7bdab))
        blend(rgb, st(.026 - np.abs(x), -.006, .006) * (z > .92) * (y > -.5) * (n[:, 2] > .3) * .85, hexed(0x2f2723))
        d, _ = away(p, [(0, -.42, 1.06), (0, -.42, .72)])
        blend(rgb, st(.05 - np.abs(y + .30 + (z - .9) * .25), -.012, .012) * st(np.abs(x), .06, .10) * st(z, .80, .95) * .6, hexed(0x3a302a))
        muzzle, at = away(p, b.heads)
        on = (y < -.62) & (z > .85)
        blend(rgb, st(at, .72, .84) * on, hexed(0xc9bfae))
        blend(rgb, st(.045 - np.linalg.norm(p * (1, 1, 1) - np.stack([np.sign(x) * .070, 0 * x - .835, 0 * x + 1.205], 1), axis=1), -.012, .012), hexed(0xbdb2a0))
        blend(rgb, st(.013 - np.linalg.norm(p - np.stack([np.sign(x) * .030, 0 * x - 1.085, 0 * x + .985], 1), axis=1), -.008, .008) * .9, BLACK)
        crest = (np.abs(x) < .025) & (z > 1.27 + (y + .69) * .82 - .06) & (y > -.76) & (y < -.36) & (z > 1.10)
        blend(rgb, crest * .9, hexed(0x2f2723))
        blend(rgb, st(z, 1.36, 1.46) * (np.abs(x) > .05) * .75, hexed(0x2f2723))
        blend(rgb, st(-z, -.48, -.30) * (n[:, 2] < .9) * .25, hexed(0xa89c8c))
        blend(rgb, st(.062 - z, -.004, .004), hexed(0x2b2521))
        blend(rgb, st(-z, -.70, -.60) * (y > .60), hexed(0x2a221e))
        return rgb
    return b, b.finish(ink, ((.0665, -.838, 1.205), .0165))


def horse():
    b = Beast('horse', .0110, (-.32, -1.56, 0), (.32, 1.06, 1.92), 2900)
    b.belly, b.knee = .80, 3
    b.body([((0, -.34, 1.10), (.215, .37, .30)), ((0, .08, 1.08), (.245, .42, .28)), ((0, .47, 1.16), (.235, .29, .285)), ((0, -.54, 1.14), (.17, .20, .27))], .12)
    b.neck([(0, -.60, 1.20), (0, -.80, 1.42), (0, -.97, 1.64)], [.205, .140, .098], (.58, 1, 1), .11)
    b.head([(0, -.99, 1.67), (0, -1.10, 1.60), (0, -1.27, 1.40), (0, -1.36, 1.285)], [.098, .108, .068, .060], (.74, 1, 1), .055)
    b.leg(True, [(.13, -.50, 1.06), (.135, -.45, .84), (.125, -.48, .66), (.12, -.49, .50), (.12, -.48, .30), (.12, -.485, .16), (.12, -.53, 0)], [.130, .092, .058, .053, .034, .042], hoof=(.054, .070, .075))
    b.leg(False, [(.125, .55, 1.10), (.15, .44, .86), (.135, .57, .64), (.125, .645, .53), (.125, .615, .32), (.125, .60, .16), (.125, .56, 0)], [.185, .130, .072, .056, .038, .044], hoof=(.054, .070, .075))
    b.tail([(0, .735, 1.30), (0, .84, 1.20), (0, .88, .95), (0, .86, .60), (0, .85, .48)], [.036, .055, .066, .050, .020], flat=(.85, 1, 1))
    b.ears((.043, -.965, 1.745), (.18, -.05, 1.), .135, .028, .020, .4)
    c = b.c
    crest = c.path([(0, -.46, 1.44), (0, -.68, 1.60), (0, -.86, 1.74), (0, -.955, 1.80)], [.05, .06, .055, .035], (1, 1, 1), .02, 3)
    c.join(np.maximum(crest, np.abs(c.x) - .022 - .005 * np.sin(c.z * 90 + c.y * 70)), .012)
    for s in (1,):  # 鬃毛披在一边
        d = c.path([(.055, -.48, 1.38), (.085, -.66, 1.48), (.082, -.82, 1.60), (.066, -.93, 1.73)], [.050, .075, .070, .040], (.32, 1, 1), .02, 3)
        c.join(d + .006 * np.sin(c.y * 95 + c.z * 25), .012)
    c.join(c.path([(0, -.99, 1.78), (0, -1.09, 1.69), (0, -1.14, 1.61)], [.022, .026, .008], (1, .6, 1), .01, 3), .008)

    def ink(p, n):
        x, y, z = p.T
        rgb = coat(hexed(0x70452b), p, 5, .08)
        dark = hexed(0x1d1613)
        blend(rgb, st(-n[:, 2], .3, .8) * (z > .75) * .35, hexed(0x9a6a44))
        for pts, r_, w in ((b.tails, .10, 1.), ([(.0, -.46, 1.45), (0, -.68, 1.60), (0, -.86, 1.74), (0, -.955, 1.80)], .062, 1.), ([(0, -.99, 1.78), (0, -1.09, 1.69), (0, -1.14, 1.61)], .024, 1.)):
            d, at = away(p, pts)
            blend(rgb, st(r_ - d, -.01, .01) * w * ((y > .75) if r_ > .09 else 1), dark)
        d, _ = away(p, [(.055, -.48, 1.38), (.085, -.66, 1.48), (.082, -.82, 1.60), (.066, -.93, 1.73)])
        blend(rgb, st(.068 - d, -.01, .01) * (n[:, 0] > .2) * (x > .06), dark)
        blend(rgb, st(-z, -.62, -.46), dark * 1.2)
        blend(rgb, st(.075 - z, -.004, .004), hexed(0x3a322a))
        _, at = away(p, b.heads)
        blend(rgb, st(at, .82, .95) * (y < -1.1) * .85, hexed(0x2c211c))
        blend(rgb, st(.028 - np.hypot(x, (z - 1.60) * .6), -.008, .008) * (n[:, 1] < -.4) * (y < -1.08), hexed(0xd9cfc0))
        blend(rgb, st(.014 - np.linalg.norm(p - np.stack([np.sign(x) * .032, 0 * x - 1.40, 0 * x + 1.32], 1), axis=1), -.008, .008), BLACK)
        return rgb
    return b, b.finish(ink, ((.0745, -1.105, 1.625), .020))


def ox():
    b = Beast('ox', .0110, (-.36, -1.36, 0), (.36, 1.00, 1.66), 2800)
    b.belly, b.knee = .66, 3
    b.body([((0, -.32, .97), (.235, .36, .325)), ((0, .08, .96), (.285, .42, .305)), ((0, .47, 1.02), (.245, .29, .285)), ((0, -.40, 1.24), (.085, .20, .12))], .11)
    b.neck([(0, -.56, 1.08), (0, -.74, 1.15), (0, -.88, 1.21)], [.225, .165, .135], (.62, 1, 1), .10)
    b.head([(0, -.90, 1.25), (0, -1.00, 1.17), (0, -1.12, 1.00), (0, -1.18, .90)], [.115, .118, .084, .078], (.88, 1, 1), .05)
    b.leg(True, [(.15, -.44, .92), (.155, -.42, .70), (.145, -.45, .54), (.14, -.46, .40), (.14, -.45, .24), (.14, -.455, .13), (.14, -.49, 0)], [.140, .095, .064, .060, .042, .050], hoof=(.062, .072, .065))
    b.leg(False, [(.14, .54, .96), (.17, .45, .72), (.15, .56, .54), (.14, .615, .44), (.14, .59, .26), (.14, .58, .13), (.14, .545, 0)], [.185, .125, .074, .060, .044, .050], hoof=(.062, .072, .065))
    b.tail([(0, .745, 1.20), (0, .80, 1.08), (0, .81, .80), (0, .80, .60), (0, .80, .47)], [.030, .020, .016, .036, .012])
    c = b.c
    dewlap = np.maximum(c.path([(0, -.93, 1.06), (0, -.80, .92), (0, -.62, .78), (0, -.46, .68)], [.07, .11, .115, .07], (1, 1, 1), .03, 3), np.abs(c.x) - .020 - .008 * np.sin(c.y * 60))
    c.join(dewlap, .05)
    for s in (1, -1):
        c.join(c.path([(s * .10, -.90, 1.27), (s * .17, -.885, 1.275), (s * .235, -.88, 1.235)], [.020, .036, .010], (1, .5, 1), .01, 3), .012)
        c.join(c.path([(s * .062, -.905, 1.335), (s * .15, -.90, 1.375), (s * .205, -.94, 1.455), (s * .185, -.985, 1.545)], [.032, .029, .020, .006], (1, 1, 1), .004, 5), .012)
        c.join(c.egg((s * .050, -1.055, 1.10), (.05, .05, .05)), .03)

    def ink(p, n):
        x, y, z = p.T
        rgb = coat(hexed(0x7c5c3c), p, 7, .09)
        blend(rgb, st(-n[:, 2], .2, .8) * (z > .55) * .5, hexed(0xb29468))
        blend(rgb, st(-z, -.55, -.2) * .4, hexed(0xa5845a))
        _, at = away(p, b.heads)
        blend(rgb, st(at, .80, .90) * (y < -.95) * .9, hexed(0xd2b28a))
        blend(rgb, st(.050 - np.linalg.norm((p - (0, -1.245, .925)) * (1, 1, 1.3), axis=1), -.02, .01), hexed(0x5a4238))
        for s in (1, -1):
            d, h = away(p, [(s * .085, -.905, 1.35), (s * .15, -.90, 1.375), (s * .205, -.94, 1.455), (s * .185, -.985, 1.545)])
            blend(rgb, st(.040 - d, -.004, .004) * (np.abs(x) > .078) * (z > 1.32), hexed(0x9c8d72))
            blend(rgb, st(h, .55, .95) * (d < .04) * (z > 1.38), hexed(0x2c2621))
        blend(rgb, st(.066 - z, -.004, .004), hexed(0x3b2f26))
        blend(rgb, st(-z, -.66, -.60) * (y > .74), hexed(0x3a2a1e))
        blend(rgb, st(.013 - np.linalg.norm(p - np.stack([np.sign(x) * .042, 0 * x - 1.245, 0 * x + .945], 1), axis=1), -.008, .008), BLACK)
        return rgb
    return b, b.finish(ink, ((.092, -1.015, 1.185), .021))


def camel():
    b = Beast('camel', .0135, (-.42, -1.62, 0), (.42, 1.14, 2.22), 3000)
    b.belly, b.knee = 1.02, 3
    b.body([((0, -.36, 1.36), (.255, .38, .345)), ((0, .08, 1.36), (.295, .44, .315)), ((0, .48, 1.38), (.225, .31, .27)), ((0, -.30, 1.76), (.125, .19, .25)), ((0, .34, 1.74), (.125, .19, .25))], .15)
    b.neck([(0, -.62, 1.28), (0, -.92, 1.16), (0, -1.12, 1.34), (0, -1.18, 1.62), (0, -1.16, 1.86)], [.205, .150, .125, .105, .090], (.72, 1, 1), .10)
    b.head([(0, -1.15, 1.92), (0, -1.26, 1.93), (0, -1.42, 1.86), (0, -1.50, 1.82)], [.095, .098, .068, .058], (.78, 1, 1), .05)
    b.leg(True, [(.15, -.46, 1.24), (.155, -.42, .98), (.15, -.45, .76), (.15, -.46, .58), (.15, -.455, .34), (.15, -.455, .15), (.15, -.50, 0)], [.145, .090, .066, .068, .044, .050], hoof=(.080, .115, .060))
    b.leg(False, [(.14, .56, 1.28), (.165, .50, 1.00), (.15, .60, .76), (.15, .665, .62), (.15, .64, .36), (.15, .63, .15), (.15, .585, 0)], [.170, .110, .068, .060, .046, .050], hoof=(.080, .110, .060))
    b.tail([(0, .775, 1.42), (0, .83, 1.30), (0, .835, 1.05), (0, .83, .88)], [.030, .020, .018, .034])
    c = b.c
    for s in (1, -1):
        c.join(c.path([(s * .058, -1.12, 1.985), (s * .085, -1.09, 2.045)], [.026, .010], (1, .6, 1), .01), .012)
    beard = c.path([(0, -.74, 1.02), (0, -1.02, 1.02), (0, -1.24, 1.22), (0, -1.29, 1.50), (0, -1.27, 1.74)], [.06, .085, .085, .06, .035], (.62, 1, 1), .02, 4)
    c.join(beard + .012 * np.sin(c.x * 70 + c.y * 38 + c.z * 12), .045)
    for y, z in ((-.30, 2.0), (.34, 1.98)):
        c.join(c.egg((0, y, z), (.055, .085, .06)) + .008 * np.sin(c.y * 70 + c.x * 60), .03)

    def ink(p, n):
        x, y, z = p.T
        rgb = coat(hexed(0x94704a), p, 9, .14)
        blend(rgb, st(-z, -.95, -.5) * .35, hexed(0xc6a676))
        dark = hexed(0x3a2616)
        blend(rgb, st(z, 1.74, 1.98) * (y > -.8) * .9, dark)
        d, _ = away(p, [(0, -.74, 1.0), (0, -1.02, 1.0), (0, -1.26, 1.22), (0, -1.31, 1.50), (0, -1.28, 1.74)])
        blend(rgb, st(.125 - d, -.04, .02) * .9, dark)
        blend(rgb, st(.012 - np.abs(z - 1.835 - (np.abs(x) > 0) * (y + 1.47) * -.25), -.010, .006) * (y < -1.42) * .7, hexed(0x2f2119))
        blend(rgb, st(.012 - np.linalg.norm(p - np.stack([np.sign(x) * .024, 0 * x - 1.545, 0 * x + 1.865], 1), axis=1), -.008, .008), BLACK)
        blend(rgb, st(z, 1.96, 2.0) * (y < -1.0) * (np.abs(x) < .05) * .7, dark)
        blend(rgb, st(-z, -1.02, -.94) * (y > .78), dark)
        return rgb
    return b, b.finish(ink, ((.076, -1.265, 1.955), .020), fur=.004)


def dog():
    b = Beast('dog', .0062, (-.15, -.62, 0), (.15, .62, .74), 1700)
    b.fur = 2.6
    b.belly, b.knee = .30, 3
    b.body([((0, -.17, .42), (.088, .17, .125)), ((0, .04, .43), (.078, .20, .098)), ((0, .20, .44), (.080, .13, .100))], .06)
    b.neck([(0, -.25, .48), (0, -.31, .55), (0, -.35, .61)], [.080, .062, .056], (.85, 1, 1), .05)
    b.head([(0, -.355, .625), (0, -.40, .625), (0, -.47, .595), (0, -.525, .585)], [.056, .060, .034, .026], (.95, 1, 1), .025)
    b.leg(True, [(.055, -.21, .42), (.06, -.19, .31), (.056, -.20, .22), (.054, -.205, .16), (.054, -.20, .09), (.054, -.205, .035), (.054, -.22, 0)], [.054, .034, .024, .022, .018, .022], k=.035, hoof=(.027, .042, .034))
    b.leg(False, [(.052, .25, .43), (.066, .21, .31), (.058, .27, .21), (.055, .295, .165), (.055, .28, .09), (.055, .275, .035), (.055, .255, 0)], [.068, .046, .026, .021, .018, .022], k=.035, hoof=(.027, .042, .034))
    b.tail([(0, .315, .50), (0, .39, .575), (0, .38, .66), (0, .31, .675), (0, .275, .625)], [.026, .030, .032, .026, .010])
    b.ears((.036, -.355, .668), (.22, -.05, 1.), .075, .024, .013, .3)

    def ink(p, n):
        x, y, z = p.T
        rgb = coat(hexed(0x977348), p, 11, .10)
        blend(rgb, st(-n[:, 2], .1, .7) * .7, hexed(0xdcc7a0))
        blend(rgb, st(-z, -.20, -.10) * .5, hexed(0xd6bf97))
        _, at = away(p, b.heads)
        blend(rgb, st(at, .55, .72) * (y < -.38) * .7, hexed(0xd6bf97))
        blend(rgb, st(z, .50, .54) * st(y, -.25, .0) * (y < .3) * .3, hexed(0x5b3c22))
        blend(rgb, st(.017 - np.linalg.norm(p - (0, -.552, .598), axis=1), -.004, .006), BLACK)
        return rgb
    return b, b.finish(ink, ((.041, -.432, .640), .0095))


def fowl(kind):
    """hen 母鸡、cock 公鸡、duck 鸭。"""
    c = Clay((-.13, -.30, 0), (.13, .36 if kind == 'cock' else .27, .60 if kind == 'cock' else .42), .0048)
    duck, cock = kind == 'duck', kind == 'cock'
    z0 = .135 if duck else .20
    c.join(c.egg((0, .0, z0), (.078, .135, .078), rot('x', .10 if duck else -.12)))
    if duck:
        neck = [(0, -.09, .17), (0, -.145, .215), (0, -.15, .275), (0, -.165, .305)]
        c.join(c.path(neck, [.050, .030, .026, .031], k=.006, fine=4), .03)
        c.join(c.path([(0, -.185, .302), (0, -.235, .290)], [.017, .013], (1.15, 1, .55)), .008)
        c.join(c.path([(0, .11, .16), (0, .185, .195)], [.045, .010], (1, 1, .6), fine=3), .03)
    else:
        neck = [(0, -.085, .235), (0, -.125, .295), (0, -.140, .345 if not cock else .365)]
        c.join(c.path(neck, [.055, .036, .024], k=.006, fine=4), .03)
        h = neck[-1][2]
        c.join(c.ball((0, -.150, h + .012), .024), .012)
        c.join(c.path([(0, -.170, h + .012), (0, -.196, h + .004)], [.0085, .003]), .004)
        comb = np.maximum(np.abs(c.x) - .0045, np.hypot(c.y + .146, (c.z - h - .034) * 1.0) - (.024 if cock else .015) - .004 * np.sin(np.arctan2(c.y + .146, c.z - h - .03) * 7))
        c.join(comb, .003)
        c.join(c.path([(0, -.168, h - .010), (0, -.170, h - (.036 if cock else .024))], [.007, .008], (.7, 1, 1)), .003)
        if cock:
            for s in (-1, 0, 1):
                c.join(c.path([(s * .012, .09, .25), (s * .02, .15, .36), (s * .030, .22, .395), (s * .038, .285, .34), (s * .042, .31, .26)], [.040, .030, .024, .018, .005], (.55, 1, 1), fine=4), .012)
        else:
            c.join(c.path([(0, .09, .235), (0, .155, .315)], [.050, .022], (.55, 1, 1), fine=3), .03)
    for s in (1, -1):  # 翅膀
        c.join(c.egg((s * .066, .025, z0 + .012), (.020, .095, .050), rot('x', -.15)), .006)
    c.d = c.d + .0016 * np.sin(c.y * 210 + np.abs(c.z - z0) * 160)
    hip = (.036, .012, z0 - .055)
    for s in (1, -1):
        c.join(c.path([(s * .036, .012, z0 - .045), (s * .036, .004, z0 - .085 if not duck else .05), (s * .036, .012, .010)], [.020, .0075, .0065], fine=3), .01)
        for a in (-.5, 0, .5):
            c.join(c.path([(s * .036, .010, .009), (s * .036 + math.sin(a) * .05, .010 - math.cos(a) * .05, .006)], [.0062, .0045]), .004)
        if duck:
            c.join(np.maximum(np.maximum(np.abs(c.z - .006) - .004, np.hypot(c.x - s * .036, c.y - .008) - .045), c.y - .008 + np.abs(c.x - s * .036) * 1.3 - .01), .002)
    base = hexed({'hen': 0xa8703a, 'cock': 0xa03d1c, 'duck': 0x8d7a62}[kind])

    def ink(p, n):
        x, y, z = p.T
        rgb = coat(base, p, 13, .22)
        rgb *= (1 + .25 * np.sin(y * 210 + np.abs(z - z0) * 160))[:, None]
        if duck:
            blend(rgb, st(z, .235, .245), hexed(0x1e4a34))
            blend(rgb, st(.008 - np.abs(z - .232), -.003, .003) * (y < -.1), hexed(0xe2ddd0))
            blend(rgb, st(-y, .188, .194) * (z > .27), hexed(0xc79a35))
            blend(rgb, st(-n[:, 2], .1, .6) * (z > .06) * .7, hexed(0xcdc4b3))
            blend(rgb, st(-z, -.068, -.060), hexed(0xc77a2a))
        else:
            h = .345 if not cock else .365
            if cock:
                blend(rgb, st(z, .25, .31) * (y < -.05), hexed(0xc98a2c))
                blend(rgb, st(y, .10, .15), hexed(0x173028))
                blend(rgb, st(-n[:, 2], .0, .6) * (y > -.1) * (z > .1), hexed(0x241a16))
            else:
                blend(rgb, st(y, .11, .16) * .6, hexed(0x3a2618))
            red = ((z > h + .028) | ((y < -.160) & (z < h - .002) & (z > h - .05)))
            blend(rgb, red & (np.abs(x) < .016) & (y < -.10), hexed(0xb3201a))
            blend(rgb, st(-y, .174, .178) * (z > h - .006), hexed(0xc9a04a))
            blend(rgb, st(-z, -.122, -.112), hexed(0xc79a45))
        return rgb
    t = Thing(kind, 5)
    t.solid('hide', thin(c.mesh(kind, 1), 900 if cock else 760), lambda p, n: ink(p, n) / PALE, 180)
    t.bits['hide'] = [(p, n, flow(p, n, z0 - .06) * 3, c_) for p, n, _uv, c_ in t.bits['hide']]
    ez, ey, ex = (.312, -.178, .025) if duck else (neck[-1][2] + .018, -.158, .0205)
    for s in (1, -1):
        t.lathe('hide', (s * ex, ey, ez), [(0, -.004), (.004, 0), (0, .004)], (.012, .009, .007), 6, 180, vary=0)
    t.shade(.2, 20, True, .8, .38)
    nz = neck[1][2]

    def rig(p):
        w = np.zeros((len(p), 5))
        w[:, 1] = st(p[:, 2], neck[0][2] + .01, nz + .01) * (p[:, 1] < -.05)
        w[:, 2] = st(p[:, 1], .09, .16)
        leg = st(-p[:, 2], -(z0 - .055), -(z0 - .085))
        w[:, 3], w[:, 4] = leg * (p[:, 0] >= 0), leg * (p[:, 0] < 0)
        w[:, 0] = np.clip(1 - w[:, 1:].sum(1), 0, 1)
        return pack4(w)
    web = lambda q: [round(float(v), 3) for v in (q[0], q[2], -q[1])]
    bones = [{'name': a, 'parent': b_, 'pivot': web(q)} for a, b_, q in (('身子', -1, (0, 0, z0)), ('头颈', 0, neck[0]), ('尾', 0, (0, .09, z0 + .03)), ('左腿', 0, hip), ('右腿', 0, (-hip[0], hip[1], hip[2])))]
    return bones, rig, t


# ---------- 驮的、套的 ----------
def packs():
    ROPE = 0x9f8553
    d = Thing('donkey-pack', 20)
    under = lambda half, z, y0, y1, drop_: (lambda u, v: (np.sin((u - .5) * 3.0) * half * (1 + .0 * v), y0 + (y1 - y0) * v, z - (1 - np.cos((u - .5) * 3.0)) * drop_))
    d.sheet('cloth', under(.232, 1.068, -.26, .30, .30), 12, 4, 0x6d4a34, (.8, .56), .012)
    for y in (-.16, .20):
        for s in (1, -1):
            d.beam('timber', (s * .215, y, .93), (s * -.05, y, 1.21), .045, .035, 0x6b4c32)
    for s in (1, -1):
        d.beam('timber', (s * .17, -.24, 1.00), (s * .17, .28, 1.00), .04, .04, 0x6b4c32)
        for k in range(2):
            d.move((s * (.335 + .015 * k), .02, .70 + k * .235), rot('x', 1.5708))
            d.lathe('cloth', (0, 0, -.36), [(0, 0), (.05, 0), (.11, .05), (.145, .18), (.15, .36), (.145, .54), (.11, .67), (.05, .72), (0, .72)], d.tint(0xab9166, .1), 10, 180, .92)
            d.move()
        for y in (-.16, .20):
            d.rod('cloth', [(s * .19, y, 1.02), (s * .36, y, 1.10), (s * .505, y, .92), (s * .495, y, .66), (s * .34, y, .545), (s * .22, y, .66)], .011, ROPE, 4, False, fine=2)
    d.rod('cloth', [(math.sin(a) * .232, -.05, .835 - math.cos(a) * .258) for a in np.linspace(-2.2, 2.2, 13)], .014, 0x4a3324, 4, False)
    h = Thing('horse-saddle', 21)
    h.sheet('cloth', under(.272, 1.398, -.42, .26, .42), 14, 5, 0x5e3328, (1., .7), .012)
    h.sheet('cloth', under(.284, 1.412, -.30, .16, .30), 12, 4, 0x35261d, (.9, .46), .014)
    h.sheet('cloth', lambda u, v: ((u - .5) * .30 * (1.1 - .3 * v), -.27 + v * .40, 1.435 + .115 * (2 * v - .85) ** 2 - .055 * (2 * u - 1) ** 2), 8, 8, 0x3f2a1d, (.3, .4), .03)
    for s in (1, -1):
        h.rod('cloth', [(s * .24, -.12, 1.28), (s * .335, -.12, 1.06), (s * .335, -.12, .90)], .010, 0x35261d, 4, False)
        h.rod('pot', [(s * .335 + math.cos(a) * 0, -.12 + math.sin(a) * .058, .845 + math.cos(a) * .062) for a in np.linspace(0, 6.283, 13)], .0085, 0x6d6a60, 5, False)
        h.rod('cloth', [(s * .02, .22, 1.44), (s * .20, .50, 1.40), (s * .20, .72, 1.26), (0, .77, 1.20)], .010, 0x35261d, 4, False, fine=2)
        h.rod('cloth', [(s * .20, -.40, 1.28), (s * .20, -.62, 1.16), (0, -.745, 1.10)], .012, 0x35261d, 4, False, fine=2)
        h.rod('cloth', [(s * .070, -1.32, 1.42), (s * .085, -1.12, 1.62), (s * .080, -1.03, 1.77), (0, -1.0, 1.80)], .008, 0x35261d, 4, False)
        h.rod('cloth', [(s * .072, -1.30, 1.40), (s * .20, -.85, 1.36), (s * .12, -.42, 1.47), (0, -.33, 1.50)], .008, 0x35261d, 4, False, fine=2)
    h.rod('cloth', [(math.sin(a) * .262, -.08, 1.09 - math.cos(a) * .302) for a in np.linspace(-2.3, 2.3, 13)], .016, 0x35261d, 4, False)
    y = Thing('ox-yoke', 22)  # 牛轭
    y.rod('timber', [(-.34, -.60, 1.11), (-.17, -.60, 1.27), (0, -.60, 1.335), (.17, -.60, 1.27), (.34, -.60, 1.11)], [.030, .042, .048, .042, .030], 0x6b4c32, 7, fine=2)
    y.rod('cloth', [(-.31, -.60, 1.13), (-.20, -.66, .92), (0, -.68, .82), (.20, -.66, .92), (.31, -.60, 1.13)], .014, ROPE, 4, False, fine=2)
    for s in (1, -1):
        y.rod('cloth', [(s * .33, -.60, 1.11), (s * .40, .2, 1.04), (s * .42, 1.05, 1.02)], .013, ROPE, 4, False)
    k = Thing('camel-pack', 23)
    k.sheet('cloth', under(.33, 1.735, -.10, .16, .42), 12, 3, 0x7c3a2c, (1.1, .3), .012)
    for s in (1, -1):
        k.box('timber', (s * .335, .03, 1.44), (.05, 1.15, .06), 0x6b4c32)
        k.box('timber', (s * .35, .03, 1.12), (.05, 1.15, .06), 0x6b4c32)
        for i, col in enumerate((0x8f4a34, 0xb0925c, 0x4f6470)):  # 捆好的货和绢帛
            k.move((s * .465, -.36 + i * .39, 1.29), rot('x', 1.5708))
            k.lathe('cloth', (0, 0, -.19), [(0, 0), (.10, 0), (.165, .03), (.175, .19), (.165, .35), (.10, .38), (0, .38)], col, 12, 60, 1.35)
            k.move()
            k.rod('cloth', [(s * .465 + math.cos(a) * .185, -.36 + i * .39, 1.29 + math.sin(a) * .248) for a in np.linspace(0, 6.283, 15)], .011, ROPE, 4, False)
    k.rod('cloth', [(math.sin(a) * .315, .03, 1.38 - math.cos(a) * .345) for a in np.linspace(-1.9, 1.9, 13)], .016, 0x5a3a26, 4, False)
    out = [d, h, y, k]
    for t in out:
        t.shade(.35, 20, False)
    return out


GAIT = ('走路：设步子相位 p（每走完一个来回加 1，马驴约 1.5 米、牛 1.4、骆驼 1.9、狗 .75）。各腿错开 q：左后 0、左前 .25、右后 .5、右前 .75（骆驼同侧一起：左后 0、左前 .08、右后 .5、右前 .58）。'
        '上段绕 x 轴转 -0.36*sin(2π(p+q))（负是往前迈）；下段在抬腿时弯：前腿 +0.75*max(0,cos(2π(p+q)))²，后腿 -0.45*max(0,cos(2π(p+q)))²；脖子 0.04*sin(4πp)、头反着转一半；尾巴绕 z 轴 0.15*sin(2πp*.7)。'
        '转法：每个点先绕子骨头的轴心转，再绕父骨头的轴心转，按 load（除以 255）加权。鸡鸭：左右腿 ±0.5*sin(2πp)，头颈前后 0.12*sin(4πp)。')


def pose(t, bones, rig, p, kind):
    """照 GAIT 的说法摆一下，检查权重和轴心。"""
    pv = [np.array((b['pivot'][0], -b['pivot'][2], b['pivot'][1])) for b in bones]
    turn = [np.eye(3) for _ in bones]
    S = lambda a: math.sin(a * 6.28318)
    if len(bones) == 12:
        q = {4: .25, 6: .75, 8: 0., 10: .5} if kind != 'camel' else {4: .08, 6: .58, 8: 0., 10: .5}
        for i, o in q.items():
            turn[i] = rot('x', -.36 * S(p + o))
            turn[i + 1] = rot('x', (.75 if i < 8 else -.45) * max(0, S(p + o + .25)) ** 2)
        turn[1] = rot('x', .04 * S(p * 2))
    else:
        turn[3], turn[4] = rot('x', .5 * S(p)), rot('x', -.5 * S(p))
    for v in t.bits.values():
        for i, b in enumerate(v):
            bone, load = rig(b[0])
            out = np.zeros_like(b[0])
            for k in range(len(bones)):
                w = ((bone == k) * load).sum(1) / 255
                if w.any():
                    x, j = b[0], k
                    while j >= 0:
                        x = (x - pv[j]) @ turn[j].T + pv[j]
                        j = bones[j]['parent']
                    out += x * w[:, None]
            v[i] = (out, *b[1:])


KIND = {'donkey': donkey, 'horse': horse, 'ox': ox, 'camel': camel, 'dog': dog}


def main(opt):
    clean()
    fur()
    names = opt.get('only', 'donkey,ox,horse,camel,dog,hen,cock,duck').split(',')
    parts, info, shown, rigs = {}, {}, {}, {}
    for n in names:
        if n in KIND:
            b, t = KIND[n]()
            bones, rig = b.bones(), b.rig
        else:
            bones, rig, t = fowl(n)
        parts.update(t.parts(rig=rig))
        if n in KIND:
            parts.update(t.far(420 if n != 'dog' else 260, 180).parts(n + '~far', rig))
        info[n], rigs[n] = bones, rig
        shown[n] = t
        say(n, t.faces())
    extra = packs()
    for t in extra:
        parts.update(t.parts())
        shown[t.name] = t
        say(t.name, sum(t.faces().values()))
    if 'only' not in opt:
        group = {'animals': ('donkey', 'ox', 'dog', 'hen', 'cock', 'duck'), 'riding': ('horse', 'camel')}
        for file, keys in group.items():
            pick = {k: v for k, v in parts.items() if k.split('|')[0].split('~')[0].split('-')[0] in keys}
            write(PROPS / f'{file}.bin', pick, {'bones': {k: info[k] for k in keys}, 'gait': GAIT, 'note': '头朝 +z，原点在地面。零件名「东西|料子」；hide 用 props/hide.webp（重复铺，贴图坐标乘 2）乘顶点颜色，bone/load 各四个。-pack、-saddle、-yoke 是驮具，跟着身子（骨头 0），没有骨头属性，可不放'})
    if opt.get('look'):
        stage()
        x = 0
        for i, n in enumerate(names):
            if 'walk' in opt:
                pose(shown[n], info[n], rigs[n], float(opt['walk']) + i * .13, n)
            w = {'donkey': 1.5, 'ox': 1.7, 'horse': 1.8, 'camel': 2.1, 'dog': .8}.get(n, .42)
            shown[n].show((x + w / 2, 0, 0), -1.15)
            for t in extra:
                if opt.get('pack') and t.name.startswith(n):
                    t.show((x + w / 2, 0, 0), -1.15)
            x += w + .22
        k = max(x, 2.4)
        shoot(opt.get('name', 'animals'), (x / 2 - .3, -k * 1.30, k * .20 + .4), (x / 2 - .3, 0, min(1.05, k * .20)), (1800, 760), 40, int(opt.get('n', 20)))


if __name__ == '__main__':
    main(args())
