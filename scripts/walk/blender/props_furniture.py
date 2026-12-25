"""家具、货摊、街边摆件。blender -b --factory-startup -P props_furniture.py -- [look=1] [set=low|high|street]
low 是席地坐的时候（汉、魏晋、隋唐），high 是高桌椅的时候（宋、元、明），street 各朝通用。"""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from props_common import *  # noqa: E402,F403

DARK, RED, PINE, PALE = 0x5a3a26, 0x7a3524, 0x94703f, 0xb59a6c
T = 'timber'


# ---------- 席地坐的 ----------
def low_table(name='desk-low', w=1.4, d=.6, h=.36, col=DARK):
    """书案：翘头，两边各一排曲栅足。"""
    t = Thing(name, 2)
    t.box(T, (0, 0, h - .02), (w, d, .04), col, bevel=.006)
    for s in (1, -1):
        t.box(T, (s * (w / 2 - .02), 0, h + .015), (.045, d, .05), col, rot('y', s * .35), bevel=.006)
        t.box(T, (s * (w / 2 - .17), 0, .025), (.07, d * .94, .05), col, bevel=.008)
        if Thing.plain:  # 一排曲栅足当一块板
            t.box(T, (s * (w / 2 - .16), 0, h / 2 + .01), (.03, d * .82, h - .07), hexed(col) * .7)
        for k in range(0 if Thing.plain else 7):
            y = (k - 3) * d * .135
            x = s * (w / 2 - .17)
            t.rod(T, [(x, y, .04), (x + s * .045, y, .13), (x + s * .02, y, .24), (x - s * .02, y, h - .03)], [.012, .013, .013, .012], col, 5, False)
    return t


def armrest():
    """凭几：三足，弧形几面，坐在席上靠着用。"""
    t = Thing('armrest', 3)
    a = np.linspace(-1.25, 1.25, 9)
    t.rod(T, [(math.sin(q) * .32, -math.cos(q) * .32 + .16, .30) for q in a], [.030] * 9, RED, 8, True, flat=(.75, 1.25))
    for q in (-1.1, 0, 1.1):
        x, y = math.sin(q) * .32, -math.cos(q) * .32 + .16
        t.rod(T, [(x, y, .29), (x * 1.14, (y - .16) * 1.14 + .16, .18), (x * 1.04, (y - .16) * 1.04 + .16, .07), (x * 1.18, (y - .16) * 1.18 + .16, .0)], [.022, .020, .014, .022], RED, 6)
    return t


def couch():
    """榻：矮，四面开壶门。"""
    t = Thing('couch-low', 4)
    w, d, h = 2., 1.1, .34
    if Thing.plain:
        t.box(T, (0, 0, h - .03), (w, d, .06), DARK)
        t.box(T, (0, 0, .15), (w - .10, d - .10, .24), hexed(DARK) * .35)
        for a in (1, -1):
            for b in (1, -1):
                t.box(T, (a * (w / 2 - .05), b * (d / 2 - .05), .155), (.09, .09, .31), DARK)
            t.box(T, (0, a * (d / 2 - .045), .27), (w - .1, .06, .08), DARK)
            t.box(T, (0, a * (d / 2 - .045), .03), (w - .1, .06, .06), DARK)
        t.box(T, (0, 0, h + .004), (w - .16, d - .16, .012), 0xb3a071)
        return t
    t.box(T, (0, 0, h - .03), (w, d, .06), DARK, bevel=.01)
    for s in (1, -1):
        for ax, long, other in ((0, w, d), (1, d, w)):
            n = 3 if ax == 0 else 2
            c = lambda a, z: (a, s * (other / 2 - .04), z) if ax == 0 else (s * (other / 2 - .04), a, z)
            size = lambda a, z: (a, .05, z) if ax == 0 else (.05, a, z)
            t.box(T, c(0, .025), size(long - .06, .05), DARK, bevel=.006)
            for k in range(n + 1):
                t.box(T, c((k / n - .5) * (long - .1), .17), size(.075, .25), DARK, bevel=.006)
            for k in range(n):
                m = ((k + .5) / n - .5) * (long - .1)
                t.box(T, c(m, .285), size((long - .1) / n - .05, .035), DARK)
                for e in (1, -1):
                    q = m + e * ((long - .1) / n / 2 - .075)
                    t.box(T, c(q, .25), size(.09, .035), DARK, rot('y', e * .7) if ax == 0 else rot('x', -e * .7))
    t.sheet('mat', lambda u, v: ((u - .5) * (w - .08), (v - .5) * (d - .08), h + .008 + .0 * u), 4, 3, (.95, .92, .85), (w, d))
    for s in (1, -1):
        t.box('cloth', (0, s * (d / 2 - .055), h + .010), (w - .07, .045, .012), 0x5c3a34)
        t.box('cloth', (s * (w / 2 - .055), 0, h + .010), (.045, d - .07, .012), 0x5c3a34)
    return t


def mats():
    """坐席：一张席，四角压席镇。"""
    t = Thing('seat-mat', 5)
    w, d = 1.05, 1.
    t.sheet('mat', lambda u, v: ((u - .5) * w, (v - .5) * d, .014 + .003 * np.sin(u * 9 + v * 4)), 5, 4, (.95, .92, .85), (w, d))
    for s in (1, -1):
        t.box('cloth', (0, s * d / 2, .009), (w + .05, .05, .016), 0x3f4a55)
        t.box('cloth', (s * w / 2, 0, .009), (.05, d, .016), 0x3f4a55)
        for e in (1, -1):
            t.lathe('pot', (s * (w / 2 - .07), e * (d / 2 - .07), .015), [(.034, 0), (.036, .012), (.024, .032), (0, .040)], 0x7a6a3a, 9)
    return t


def screen(name, high):
    """屏风：汉唐是一扇横屏带两边折扇，宋以后是立在座上的插屏。画面留素绢。"""
    t = Thing(name, 6)
    silk = 0xd9c9a2
    if high:
        w, h = 1.9, 1.75
        t.box('cloth', (0, 0, h / 2 + .12), (w - .16, .012, h - .34), silk, vary=.02)
        for s in (1, -1):
            t.box(T, (s * w / 2, 0, h / 2 + .06), (.07, .07, h - .06), DARK, bevel=.012)
            t.box(T, (s * w / 2, 0, .06), (.10, .62, .12), DARK, bevel=.02)
            for e in (1, -1):
                t.box(T, (s * w / 2, e * .13, .23), (.045, .17, .30), DARK, rot('x', e * .55), bevel=.008)
        for z in (.24, .40, h):
            t.box(T, (0, 0, z), (w, .055, .06), DARK, bevel=.010)
        return t
    for k, (x, a, w) in enumerate(((0, 0, 1.9), (1.38, -.62, 1.), (-1.38, .62, 1.))):
        m = rot('z', a)
        base = np.array([x, -abs(x) * .21, 0])
        put = lambda c, size, col, p=T, b=.008: t.box(p, base + m @ np.array(c, float), size, col, m, b, vary=.05)
        put((0, 0, .72), (w - .08, .012, 1.16), silk, 'cloth', 0)
        for s in (1, -1):
            put((s * (w / 2 - .02), 0, .72), (.055, .045, 1.30), 0x43211a)
            put((s * w * .32, 0, .05), (.09, .24, .10), 0x43211a)
        for z in (.13, 1.32):
            put((0, 0, z), (w, .05, .07), 0x43211a)
    return t


def rack(name, tall=1.75, w=1.5, goods='books'):
    """架子：四层，放卷轴、书函或者瓶罐。"""
    t = Thing(name, 7)
    r = np.random.default_rng(7)  # 只管哪格放什么，细的和省面的一个样
    d = .40
    far = Thing.plain
    for a in (1, -1):
        for b in (1, -1):
            t.box(T, (a * w / 2, b * (d / 2 - .025), tall / 2), (.05, .05, tall), DARK, bevel=.006 if b < 0 else 0)
    levels = [.12, .55, .98, 1.40][:4]
    for z in levels + [tall - .03]:
        t.box(T, (0, 0, z), (w + .02, d, .032), DARK)
    for z in levels[:3 if tall < 1.6 else 4]:
        x = -w / 2 + .09
        while x < w / 2 - .12:
            if r.random() < .12:
                x += .16
                continue
            if goods == 'books':
                if r.random() < .5:  # 一摞书函
                    n, bw = int(r.integers(1, 4)), .17
                    hue_ = [[0x4d5b6c, 0x6c4a3a, 0xa89a78][int(r.integers(3))] for _ in range(n)]
                    if far:
                        t.box('cloth', (x + bw / 2, 0, z + .016 + n * .033), (bw, .26, n * .066), hue_[-1])
                        x += bw + .04
                        continue
                    for q in range(n):
                        t.box('cloth', (x + bw / 2, t.r.uniform(-.02, .02), z + .016 + .035 + q * .066), (bw, .26, .06), hue_[q])
                        t.box('cloth', (x + bw / 2 + .003, -.02, z + .016 + .035 + q * .066), (bw, .235, .046), 0xd8ccb0)
                    x += bw + .04
                elif far:
                    t.box('cloth', (x + .093, 0, z + .062), (.17, .31, .10), 0xb3a481, taper=(.6, 1))
                    x += .21
                else:  # 一堆卷轴
                    for q in range(5):
                        cx, cz = x + .035 + (q % 3) * .058 + (.029 if q > 2 else 0), z + .045 + (.05 if q > 2 else 0)
                        t.rod('cloth', [(cx, -.16, cz), (cx, .15, cz)], .026, 0xcdbd98, 5)
                        t.rod(T, [(cx, -.16, cz), (cx, -.19, cz)], [.011, .002], 0x4a2a1a, 4, False)
                    x += .21
            else:
                s = r.uniform(.075, .11)
                jar_at(t, (x + s, 0, z + .016), s, r.uniform(1.6, 2.7), [0x8c5a3a, 0x5f6b52, 0xb9b59c, 0x5a4535, 0x7a8a78][int(r.integers(5))], int(r.integers(4)), 6)
                x += s * 2 + .03
    return t


# ---------- 高桌椅 ----------
def high_table(name, w, d, h, col=DARK, apron=True):
    t = Thing(name, 8)
    t.box(T, (0, 0, h - .018), (w, d, .036), col, bevel=.007)
    for a in (1, -1):
        for b in (1, -1):
            t.box(T, (a * (w / 2 - .06), b * (d / 2 - .055), (h - .03) / 2), (.05, .05, h - .03), col, bevel=.007)
            t.box(T, (a * (w / 2 - .13), b * (d / 2 - .055), h - .085), (.13, .022, .05), col, rot('y', a * .5))
    for b in (1, -1):
        t.box(T, (0, b * (d / 2 - .055), h - .062), (w - .14, .024, .055), col, bevel=.004)
        t.box(T, (b * (w / 2 - .06), 0, h - .062), (.024, d - .13, .055), col, bevel=.004)
        t.box(T, (b * (w / 2 - .06), 0, .20), (.028, d - .13, .032), col)
    return t


def bench():
    t = Thing('bench', 9)
    w, h = 1.2, .46
    t.box(T, (0, 0, h - .02), (w, .20, .04), PINE, bevel=.008)
    for a in (1, -1):
        for b in (1, -1):
            t.beam(T, (a * (w / 2 - .06), b * .13, 0), (a * (w / 2 - .14), b * .06, h - .03), .045, .038, PINE, bevel=.006)
        t.beam(T, (a * (w / 2 - .09), -.10, .17), (a * (w / 2 - .09), .10, .17), .03, .024, PINE)
    return t


def stool():
    t = Thing('stool', 10)
    h = .45
    t.box(T, (0, 0, h - .017), (.36, .36, .034), DARK, bevel=.008)
    for a in (1, -1):
        for b in (1, -1):
            t.beam(T, (a * .165, b * .165, 0), (a * .14, b * .14, h - .03), .036, .036, DARK, bevel=.006)
        t.box(T, (0, a * .155, .15), (.29, .02, .028), DARK)
        t.box(T, (a * .155, 0, .19), (.02, .29, .028), DARK)
    return t


def chair():
    """灯挂椅：直搭脑两头出一点，独板靠背。坐的人朝 -y。"""
    t = Thing('chair', 11)
    h = .47
    t.box(T, (0, 0, h - .018), (.50, .43, .036), DARK, bevel=.008)
    t.box('mat', (0, 0, h + .002), (.42, .35, .006), (.9, .86, .78), vary=0)
    for a in (1, -1):
        t.rod(T, [(a * .222, .185, 0), (a * .216, .18, h), (a * .205, .215, .80), (a * .20, .235, 1.06)], [.018, .018, .016, .015], DARK, 7)
        t.rod(T, [(a * .222, -.185, 0), (a * .216, -.18, h - .02)], .018, DARK, 7)
        t.box(T, (a * .22, 0, .17), (.022, .36, .028), DARK)
    t.box(T, (0, -.185, .09), (.42, .024, .032), DARK)
    t.rod(T, [(-.275, .235, 1.045), (-.13, .24, 1.07), (.13, .24, 1.07), (.275, .235, 1.045)], [.014, .018, .018, .014], DARK, 7)
    t.sheet(T, lambda u, v: ((u - .5) * .15, .195 + .045 * v + .022 * np.sin(v * 6.0), h + v * .585), 1, 6, 0x6a4530, (.15, .6), .016)
    return t


def bed():
    """架子床：四根柱子，后面和两头有围栏，挂帐。"""
    t = Thing('bed', 12)
    w, d, h = 2.05, 1.3, .48
    t.box(T, (0, 0, h - .05), (w, d, .10), DARK, bevel=.012)
    t.box('mat', (0, 0, h + .008), (w - .12, d - .1, .016), (.95, .92, .85), vary=0)
    for a in (1, -1):
        for b in (1, -1):
            t.box(T, (a * (w / 2 - .035), b * (d / 2 - .035), 1.0), (.06, .06, 2.0), DARK, bevel=.010)
        t.box(T, (a * (w / 2 - .035), 0, 1.98), (.045, d, .06), DARK)
        t.box(T, (a * (w / 2 - .035), 0, h + .38), (.03, d - .08, .04), DARK)
        for k in range(6):
            t.box(T, (a * (w / 2 - .035), (k - 2.5) * .19, h + .19), (.016, .02, .36), DARK)
    for b in (1, -1):
        t.box(T, (0, b * (d / 2 - .035), 1.98), (w, .045, .06), DARK)
    t.box(T, (0, d / 2 - .035, h + .38), (w - .08, .03, .04), DARK)
    for k in range(10):
        t.box(T, ((k - 4.5) * .19, d / 2 - .035, h + .19), (.02, .016, .36), DARK)
    fold = lambda s: (lambda u, v: (s * (w / 2 - .06 - .30 * u * (1 - .35 * np.sin(np.minimum(v * 1.5, 1) * math.pi) ** 2 * 1.2)), -d / 2 + .02 + .022 * np.sin(u * 26), 1.95 - v * 1.42))
    for s in (1, -1):
        t.sheet('cloth', fold(s), 14, 6, 0xb9ab8c, (.4, 1.4), .004)
    q = lambda u, v: ((u - .5) * 1.5 + .16, (v - .5) * 1.05, h + .055 + .035 * np.sin(u * 3.1) * np.sin(v * 3.1) + .012 * np.sin(u * 17 + v * 5) * np.sin(v * 9))
    t.sheet('cloth', q, 10, 7, 0x7a4a42, (1.5, 1.05))
    t.rod('cloth', [(-w / 2 + .24, -.24, h + .09), (-w / 2 + .24, .24, h + .09)], [.075, .075], 0xa89468, 9)
    return t


def counter():
    """柜台：前脸镶板。正面朝 -y。"""
    t = Thing('counter', 13)
    w, d, h = 1.8, .55, .95
    t.box(T, (0, 0, h - .025), (w + .08, d + .06, .05), 0x6b4a34, bevel=.010)
    for a in (-1, -1 / 3, 1 / 3, 1):
        t.box(T, (a * (w / 2 - .03), -d / 2 + .03, (h - .05) / 2), (.06, .06, h - .05), 0x6b4a34, bevel=.006)
    for k in range(3):
        t.box(T, ((k - 1) * w / 3, -d / 2 + .045, .46), (w / 3 - .01, .018, .72), 0x7a5a3e)
    for z in (.05, .855):
        t.box(T, (0, -d / 2 + .032, z), (w, .055, .07), 0x6b4a34, bevel=.006)
    for a in (1, -1):
        t.box(T, (a * (w / 2 - .02), .02, .45), (.022, d - .08, .86), 0x7a5a3e)
    return t


# ---------- 坛罐碗碟 ----------
JARS = [
    [(.0, .0), (.62, 0), (.70, .04), (1., .75), (.96, 1.15), (.62, 1.55), (.52, 1.62), (.60, 1.72), (.58, 1.76), (.44, 1.74), (.42, 1.5)],
    [(0, 0), (.55, 0), (.60, .03), (.80, .5), (1., 1.15), (.92, 1.5), (.55, 1.78), (.34, 1.86), (.36, 2.02), (.42, 2.06), (.28, 2.05), (.26, 1.8)],
    [(0, 0), (.72, 0), (.90, .25), (1., .7), (.88, 1.05), (.80, 1.14), (.90, 1.24), (.88, 1.28), (.72, 1.26), (.70, 1.0)],
    [(0, 0), (.50, 0), (.52, .04), (.86, .7), (1., 1.05), (.85, 1.38), (.30, 1.62), (.20, 1.95), (.24, 2.35), (.34, 2.45), (.20, 2.42), (.14, 2.1)],
]


def jar_at(t, c, r, tall, col, kind=0, n=14, lid=False):
    if Thing.plain and r < .15:
        z = r * tall
        t.lathe('pot', c, np.array([(.62, 0), (1.04, .5), (.42, 1.)] + ([(0, .98)] if r < .075 else [])) * [r, z], t.tint(hexed(col) * [.95, .92, .88], .05), 4, 180) if r >= .06 else None
        return
    prof = np.array(JARS[kind])[[1, 4, 5, -4, -3, -1] if n < 7 else [1, 3, 4, 5, -4, -3, -2, -1] if n < 10 else slice(None)] * [r, r * tall / JARS[kind][-3][1]]
    base = hexed(col)

    def ink(p):
        k = st(p[:, 2], prof[:, 1].max() * .18, prof[:, 1].max() * .34)
        raw = np.array([.36, .25, .17])
        rgb = raw + (base * 1.15 - raw) * k[:, None]
        r_ = np.hypot(p[:, 0], p[:, 1])
        rgb[(p[:, 2] < prof[-3, 1] - .001) & (r_ <= prof[-1, 0] * 1.01) & (p[:, 2] > prof[-1, 1] - 1e-4)] = .01
        return rgb
    t.lathe('pot', c, prof, ink, n)
    top = prof[:, 1].max()
    if lid:  # 泥封、布盖
        t.lathe('cloth', np.array(c) + (0, 0, top - .012), [(prof[-3, 0] * 1.25, -.035), (prof[-3, 0] * 1.18, .0), (prof[-3, 0] * .8, .030), (0, .036)], 0x9a3a2a, n)
        t.rod('cloth', [(math.cos(a) * prof[-3, 0] * 1.24 + c[0], math.sin(a) * prof[-3, 0] * 1.24 + c[1], c[2] + top - .03) for a in np.linspace(0, 2 * math.pi, n + 1)], .006, 0xb59a6c, 4, False)
    else:
        t.lathe('pot', np.array(c) + (0, 0, prof[-1, 1]), [(prof[-1, 0], 0), (0, .001)], (.010, .009, .008), n)


def crocks():
    a = Thing('jar', 20)
    jar_at(a, (0, 0, 0), .17, 2.6, 0x7a4e30, 1, 16, True)
    b = Thing('pot', 21)
    jar_at(b, (0, 0, 0), .20, 1.6, 0x5f6b52, 0, 16)
    c = Thing('bottle', 22)
    jar_at(c, (0, 0, 0), .10, 3., 0xb8bca6, 3, 14)
    v = Thing('vat', 23)  # 大水缸，满着水
    prof = [(0, 0), (.30, 0), (.33, .03), (.43, .40), (.455, .66), (.47, .70), (.455, .725), (.425, .715), (.415, .62)]
    v.lathe('pot', (0, 0, 0), prof, lambda p: np.outer(1 + .12 * noise(p, 9, 2), hexed(0x5c4638)) * (1 + .25 * np.exp(-((p[:, 2:] - .52) / .02) ** 2)), 22)
    v.lathe('pot', (0, 0, .62), [(.415, 0), (0, .0)], (.022, .030, .026), 22)
    s = Thing('dishes', 24)  # 一摞碗、一把壶、两只盏
    bowl = lambda at, r, col, n=12: s.lathe('pot', at, [(0, 0), (r * .42, 0), (r * .45, r * .10), (r * .85, r * .42), (r, r * .68), (r * .95, r * .69), (r * .75, r * .42), (0, r * .16)], col, n)
    for k in range(4):
        bowl((-.14, .03, k * .022), .075, 0xb9c4b0)
    bowl((.10, -.09, 0), .058, 0x9fb09a)
    bowl((.0, -.12, 0), .058, 0x9fb09a)
    s.lathe('pot', (.12, .07, 0), [(0, 0), (.040, 0), (.062, .05), (.066, .09), (.045, .135), (.020, .155), (.018, .20), (.026, .215), (0, .217)], 0x93a894, 13)
    s.rod('pot', [(.18, .07, .09), (.215, .07, .14), (.228, .07, .185)], [.012, .008, .006], 0x93a894, 6, fine=2)
    s.rod('pot', [(.10, .07, .198), (.05, .07, .185), (.045, .07, .12), (.062, .07, .075)], .006, 0x93a894, 5, fine=2)
    s.lathe('timber', (0, .01, -.004), [(.24, 0), (.255, .004), (.262, .018), (.25, .018), (.24, .010), (0, .010)], 0x7a2f22, 18)
    for k in s.bits.keys() & {'pot'}:
        s.bits[k] = [(p + (0, 0, .007), n, u, c_) for p, n, u, c_ in s.bits[k]]
    return [a, b, c, v, s]


# ---------- 筐、布、粮 ----------
def weave(t, c, prof, n=15, col=0xa07d47, rim=.016, bottom=True, full=False):
    """编的筐：一圈圈鼓起来，深浅交错。full 是装满的，里面不用做。"""
    prof = np.array(prof, float)
    if Thing.plain:
        t.lathe('cloth', c, [prof[0], prof[-1] + (rim, 0)], hexed(col) * .80, 8, 180)
        return None if full else t.lathe('cloth', np.array(c) + (0, 0, prof[-1, 1]), [(prof[-1, 0] + rim, 0), (prof[-1, 0] * .5, -.6 * np.ptp(prof[:, 1])), (0, -.6 * np.ptp(prof[:, 1]))], hexed(col) * .42, 8, 180)
    m = max(4, int((prof[-1, 1] - prof[0, 1]) / .048))
    z = np.linspace(prof[0, 1], prof[-1, 1], m * 2 + 1)
    r = np.interp(z, prof[:, 1], prof[:, 0]) + np.where(np.arange(len(z)) % 2, .007, -.003)
    base = hexed(col)

    def ink(p):
        ring = np.round((p[:, 2] - z[0]) / (z[1] - z[0]))
        a = np.arctan2(p[:, 1], p[:, 0]) / (2 * math.pi) * n
        k = np.where(ring % 2 > 0, 1.12, .55) * (1 + .16 * np.where((np.round(a) + ring // 2) % 2 > 0, 1, -1))
        return np.outer(k, base)
    t.lathe('cloth', c, np.stack([r, z], 1), ink, n, 180)
    top = np.array(c) + (0, 0, z[-1])
    t.rod('cloth', [top + (math.cos(a) * r[-1], math.sin(a) * r[-1], 0) for a in np.linspace(0, 2 * math.pi, n + 1)], rim, col, 5, False)
    if full:
        return
    if bottom:
        t.lathe('cloth', np.array(c) + (0, 0, z[0] + .02), [(r[0], 0), (0, .001)], base * .3, n)
    t.lathe('cloth', c, np.stack([r - .012, z], 1)[::-2], base * .35, n, 180)


def heap(t, c, r, col, n=26, size=.045, dome=.09, seed=3, stem=None):
    """堆尖的果子、菜。"""
    q = np.random.default_rng(seed)
    if Thing.plain:
        t.lathe('pot', c, [(r, -.02), (r * .62, dome * .75), (0, dome + size * .6)], lambda p: np.outer(1 + .22 * np.sin(np.arange(len(p)) * 2.4), hexed(col)) * .85, 7, 60)
        return
    t.lathe('cloth', c, [(r, -.02), (r * .7, dome * .55), (0, dome)], hexed(col) * .4, 10, 180)
    for i in range(n):
        a, k = i * 2.4, math.sqrt((i + .5) / n)
        at = np.array(c) + (math.cos(a) * r * k * .88, math.sin(a) * r * k * .88, dome * (1 - k * k) + size * .25)
        s = size * q.uniform(.82, 1.15)
        t.lathe('pot', at, [(s * .8, -s * .45), (s, .05 * s), (s * .72, s * .55), (0, s * .72)], t.tint(col, .16), 6, 180)


def baskets():
    a = Thing('basket', 30)
    weave(a, (0, 0, 0), [(.22, .0), (.27, .10), (.31, .34)])
    b = Thing('basket-fruit', 31)
    weave(b, (0, 0, 0), [(.22, 0), (.27, .10), (.31, .28)], full=True)
    heap(b, (0, 0, .24), .285, 0xb5572a, 24, .050)
    c = Thing('basket-greens', 32)
    weave(c, (0, 0, 0), [(.22, 0), (.27, .10), (.31, .28)], full=True)
    q = np.random.default_rng(8)
    c.lathe('cloth', (0, 0, .26), [(.28, 0), (.2, .06), (0, .08)], hexed(0x3a4a22) * .7, 12, 180)
    if Thing.plain:
        c.lathe('cloth', (0, 0, .27), [(.29, -.02), (.25, .10), (.10, .17), (0, .15)], lambda p: np.outer(1 + .35 * np.sin(np.arange(len(p)) * 2.4), hexed(0x5f7a38)), 8, 0)
    for i in range(0 if Thing.plain else 9):  # 一棵棵白菜
        ang, k = i * 2.4, math.sqrt((i + .4) / 9) * .2
        way = unit((math.cos(ang) * .8, math.sin(ang) * .8, 1.1))
        at = np.array([math.cos(ang) * k, math.sin(ang) * k, .27 + .05 * (1 - k * 4)])
        c.rod('cloth', [at, at + way * .06, at + way * .12], [.030, .038, .030], 0xbcc48c, 6, False, vary=.1)
        for j in range(5):
            b2 = j * 1.257 + ang
            side = unit(np.cross(way, (math.cos(b2), math.sin(b2), .3)))
            c.sheet('cloth', lambda u, v, at=at, way=way, side=side: tuple((at + way * .08)[i_] + way[i_] * v * .13 + side[i_] * (v * .035 + .015) + np.cross(way, side)[i_] * (u - .5) * .10 * (.6 + v) for i_ in range(3)), 2, 2, c.tint(0x5a7a34, .25), (.1, .13), both=True)
    d = Thing('tray', 33)  # 簸箕、扁筐：晒干货
    weave(d, (0, 0, .0), [(.33, 0), (.38, .075)], 20, 0xb08d55, .013, full=True)
    d.sheet('cloth', lambda u, v: (np.cos(u * 6.2832) * v * .35, np.sin(u * 6.2832) * v * .35, .045 + .035 * (1 - v ** 2) + .006 * np.sin(u * 40 + v * 23)), 18, 4, lambda P, u, v: np.outer(1 + .35 * noise(P, 60, 2), hexed(0xb98a42)), (1, .4))
    return [a, b, c, d]


def textiles():
    a = Thing('cloth-rolls', 34)  # 一摞布匹
    cols = [0x8a3f34, 0x45616c, 0xa78548, 0x68744c, 0xbfb294, 0x60485a]
    k = 0
    for row, n in ((0, 3), (1, 2), (2, 1)):
        for i in range(n):
            x, z = (i - (n - 1) / 2) * .165, .080 + row * .142
            col = cols[k % 6]
            k += 1
            a.rod('cloth', [(x, -.33, z), (x, .33, z)], .078, col, 12, vary=.05)
            for e in () if Thing.plain else (1, -1):  # 卷起来的截面
                a.lathe('cloth', (x, e * .331, z), [(0, 0)] * 2, col, 3) if False else None
                a.rod('timber', [(x, e * .33, z), (x, e * .36, z)], .016, 0x8a6a42, 6)
            None if Thing.plain else a.sheet('cloth', lambda u, v, x=x, z=z: (x - .078 - .004 + 0 * u, (u - .5) * .64, z + .01 - v * .075), 1, 1, hexed(col) * 1.1, (.6, .1), both=True)
    b = Thing('cloth-bolts', 35)  # 叠成方的绢帛
    for i in range(5):
        b.box('cloth', (((i * 7) % 3 - 1) * .012, ((i * 5) % 3 - 1) * .012, .035 + i * .068), (.44, .30, .062), cols[(i * 2 + 1) % 6], bevel=.022, vary=.05)
    c = Thing('cloth-hung', 36)  # 架子上搭着的布，摊前挂的
    c.rod('timber', [(-.95, 0, 1.75), (.95, 0, 1.75)], .022, 0x7a5a36, 7)
    for s in (1, -1):
        c.rod('timber', [(s * .88, -.26, 0), (s * .88, 0, 1.78)], .022, 0x7a5a36, 6)
        c.rod('timber', [(s * .88, .26, 0), (s * .88, 0, 1.78)], .022, 0x7a5a36, 6)
    for i, x in enumerate((-.62, -.20, .22, .62)):
        long = (1.15, .95, 1.25, 1.05)[i]
        c.sheet('cloth', lambda u, v, x=x, long=long, i=i: (x + (u - .5) * .36 * (1 - .10 * np.sin(np.clip(v, 0, 1) * 3.1)), np.where(v < .5, -1, 1) * (.028 + .030 * np.abs(v - .5) * 2) + .016 * np.sin(u * 14 + i) * np.abs(v - .5) * 2, 1.775 - np.abs(v - .5) * 2 * long * np.where(v < .5, 1, .8)), 8, 10, hexed(cols[i]), (.36, 2 * long), .003)
    return [a, b, c]


def sacks():
    r = Thing('sack', 37)
    c = Clay((-.40, -.30, -.02), (.40, .30, .36), .014)
    c.join(c.box((0, 0, .13), (.30, .19, .12), .10))
    c.d = c.d + .010 * np.sin(c.x * 24 + np.sin(c.y * 11) * 1.2) * st(np.abs(c.x), .1, .32) + .006 * np.sin(c.y * 31 + c.x * 9)
    for s in (1, -1):
        c.join(c.rod((s * .30, 0, .13), (s * .37, 0, .14), .055, .075, (.6, 1.3, .55)), .05)
    c.cut(c.box((0, 0, -.1), (1, 1, .1), 0))
    body = thin(c.mesh('s', 1), 40 if Thing.plain else 330)
    r.solid('cloth', body, lambda p, n: np.outer(1 + .10 * noise(p, 14, 1) + .06 * noise(p, 60, 2), hexed(0xb39a6c)))
    r.rod('cloth', [(-.335, -.09, .13), (-.335, 0, .175), (-.335, .09, .13), (-.335, 0, .095), (-.335, -.09, .13)], .010, 0x7a6038, 4, False)
    pile = Thing('sack-pile', 38)
    for i, (x, y, z, a) in enumerate(((-.42, 0, 0, .05), (.32, .03, 0, -.06), (-.40, .42, 0, .03), (.34, .45, 0, .08), (-.08, .16, .235, .04), (-.02, .42, .235, -.1))):
        pile.join(r, (x, y, z), rot('z', a + (math.pi if i % 2 else 0)))
    o = Thing('sack-open', 39)  # 敞口的米袋
    prof = [(.20, 0), (.24, .06), (.25, .22), (.225, .36), (.245, .40), (.255, .37), (.245, .345)]
    o.lathe('cloth', (0, 0, 0), prof, lambda p: np.outer(1 + .14 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 8), hexed(0xb39a6c)), 16, 180)
    o.lathe('cloth', (0, 0, .33), [(.225, 0), (.13, .055), (0, .085)], lambda p: np.outer(1 + .12 * noise(p, 90, 1), hexed(0xd9cba4)), 14, 180)
    return [r, pile, o]


# ---------- 灯、旗、棚、井 ----------
def lanterns():
    a = Thing('lantern', 40)  # 挂着的纱灯，原点在灯正中
    prof = [(.085, -.20), (.155, -.15), (.195, -.05), (.20, .04), (.165, .14), (.085, .20)]
    a.lathe('lamp', (0, 0, 0), prof, lambda p: np.outer(1 - .35 * st(np.abs(p[:, 2]), .1, .2), np.array([.86, .40, .16])), 16, 180)
    for k in range(0 if Thing.plain else 8):
        q = k / 8 * 2 * math.pi
        a.rod(T, [(math.cos(q) * r * 1.012, math.sin(q) * r * 1.012, z) for r, z in prof], .0045, 0x3a2418, 3, False)
    for z, h in () if Thing.plain else ((-.215, .03), (.215, .03)):  # 省面版只留纱罩：灯料子夜里会亮，盖子、穗子不能用它
        a.lathe(T, (0, 0, z), [(0, -h / 2), (.095, -h / 2), (.098, h / 2), (0, h / 2)], 0x4a2418, 12)
    a.rod(T, [(0, 0, .22), (0, 0, .45)], .006, 0x3a2a1c, 4)
    None if Thing.plain else a.rod('cloth', [(0, 0, -.23), (0, 0, -.30), (0, 0, -.44)], [.010, .020, .028], 0x9a2a1e, 7)
    b = Thing('lamp-stand', 41)  # 铁灯架、油盏
    b.lathe('pot', (0, 0, 0), [(.0, 0), (.13, 0), (.12, .025), (.03, .05), (.017, .09), (.015, .55), (.028, .58), (.015, .61), (.014, 1.16), (.03, 1.19), (0, 1.19)], 0x2a2724, 10)
    b.lathe('pot', (0, 0, 1.185), [(0, 0), (.035, .0), (.075, .035), (.08, .042), (.07, .038), (0, .018)], 0x6d6a48, 12)
    return [a, b]


def flags():
    a = Thing('wine-flag', 42)  # 酒旗，原点在旗杆根部；旗面朝 -y
    a.rod(T, [(0, 0, 0), (0, 0, 2.6), (.012, 0, 5.2)], [.048, .042, .028], 0x6b4a30, 8)
    a.rod(T, [(-.06, -.02, 5.0), (.98, -.02, 5.04)], [.022, .015], 0x6b4a30, 6)
    a.rod('cloth', [(.03, -.02, 4.55), (.55, -.02, 5.01)], .007, 0x8a7348, 4, False)
    stripes = [0x35606e, 0xcfc1a0, 0x35606e, 0xcfc1a0, 0x35606e]

    def ink(P, u, v):
        return np.array([hexed(stripes[min(4, int(q * 5 * .9999))]) for q in u])
    for i in range(5):  # 青白布幅拼成，下边剪成燕尾
        lo, hi = i / 5, (i + 1) / 5
        a.sheet('cloth', lambda u, v, lo=lo, hi=hi: (.14 + (lo + (hi - lo) * u) * .78, -.02 + .045 * np.sin(v * 5 + (lo + (hi - lo) * u) * 4) * v, 4.99 - v * (2.0 + .35 * np.abs((lo + (hi - lo) * u) - .5) * 2)), 2, 10, hexed(stripes[i]) * 1.05, (.16, 2.2), .003)
    b = Thing('sign-post', 43)
    b.rod(T, [(0, 0, 0), (0, 0, 2.3)], [.055, .05], 0x6b4a30, 8)
    b.box(T, (.32, 0, 2.05), (.75, .06, .07), 0x6b4a30, bevel=.01)
    b.box(T, (.38, 0, 1.55), (.36, .045, .82), 0x4a2a1c, bevel=.01)
    b.box(T, (.38, -.012, 1.55), (.27, .045, .72), 0xb59a62, vary=.03)
    for s in (1, -1):
        b.rod('cloth', [(.38 + s * .12, 0, 1.95), (.38 + s * .12, 0, 2.03)], .007, 0x3a2a1c, 4)
    return [a, b]


def booth():
    """摊棚：四根竹竿撑布顶，前高后低。正面朝 -y。"""
    t = Thing('booth', 44)
    w, d = 2.7, 1.9
    for a in (1, -1):
        for b, h in ((-1, 2.42), (1, 2.05)):
            t.rod(T, [(a * (w / 2 - .08), b * (d / 2 - .1), 0), (a * (w / 2 - .10), b * (d / 2 - .1), h)], [.034, .028], 0x9a8048, 7)
        if not Thing.plain:
            t.rod(T, [(a * (w / 2 - .10), -d / 2 - .12, 2.44), (a * (w / 2 - .10), d / 2 + .05, 2.0)], .024, 0x9a8048, 6)
    for y, z in () if Thing.plain else ((-d / 2 + .1, 2.42), (d / 2 - .1, 2.07)):  # 省面版不要棚下的横竿：远看只剩一串碎亮点
        t.rod(T, [(-w / 2 - .06, y, z), (w / 2 + .06, y, z)], .024, 0x9a8048, 6)
    sag = lambda u, v: .05 * np.sin(u * math.pi * 2) ** 2 * np.sin(v * math.pi) + .08 * np.sin(u * math.pi) * np.sin(v * math.pi)
    t.sheet('cloth', lambda u, v: ((u - .5) * (w + .24), (v - .5) * (d + .34), 2.545 - v * .45 - sag(u, v)), 12, 7, 0xb7a27a, (w, d), .008)  # 棚顶要两层：单层的底下会有影子的花纹；隔得太开又会和竹竿搅在一起
    t.sheet('cloth', lambda u, v: ((u - .5) * (w + .24), -(d + .34) / 2 - .012 + .012 * np.sin(u * 30) * v, 2.54 - v * (.22 + .025 * np.cos(u * 18 * math.pi))), 36, 2, 0xa88f64, (w, .25), .003)
    t.box(T, (0, -.38, .74), (2.1, .72, .035), 0x9a7a4a, bevel=.005)  # 摊板架在两条马凳上
    for a in (1, -1):
        for b in (1, -1):
            t.beam(T, (a * .80, -.38 + b * .30, 0), (a * .80, -.38 + b * .14, .72), .045, .04, 0x7a5a36)
        t.beam(T, (a * .80, -.70, .70), (a * .80, -.06, .70), .05, .045, 0x7a5a36)
        t.beam(T, (a * .80, -.58, .25), (a * .80, -.18, .25), .035, .03, 0x7a5a36)
    return t


def stalls():
    """摊板上的货：放在摊棚（板面高 .757）上或者矮几上。原点在板面。"""
    out = []
    q = np.random.default_rng(5)
    a = Thing('wares-pottery', 45)
    for i in range(13):
        x, y = -.88 + (i % 7) * .29 + q.uniform(-.03, .03), -.18 + (i // 7) * .32 + q.uniform(-.03, .03)
        jar_at(a, (x, y, 0), q.uniform(.06, .10), q.uniform(1.7, 2.8), [0x8c5a3a, 0x6b7a60, 0xb9bca4, 0x5a4535][int(q.integers(4))], int(q.integers(4)), 9)
    b = Thing('wares-food', 46)  # 笼屉、饼、果子
    for i, n in enumerate((3, 2)):
        for k in range(n):
            x = -.72 + i * .44
            b.lathe(T, (x, .06, k * .105), [(.19, 0), (.19, .095), (.175, .10), (0, .10)], 0xb59660, 14)
        if i:
            for m in range(7):
                an = m * 1.047
                rr = .11 if m else 0
                b.lathe('cloth', (x + math.cos(an) * rr, .06 + math.sin(an) * rr, n * .105 - .006), [(.047, 0), (.050, .018), (.030, .045), (0, .055)], 0xe2d6bb, 8, 180)
        else:
            b.lathe('cloth', (x, .06, n * .105), [(.185, 0), (.15, .05), (.03, .085), (.02, .11), (0, .112)], 0xa88a54, 12)
    for m in range(14):
        b.lathe('cloth', (.12 + (m % 4) * .115 + (m // 4 % 2) * .05, -.10 + (m // 4) * .095, (m // 12) * .018), [(.050, 0), (.053, .010), (.045, .020), (0, .022)], q.uniform(.85, 1.1) * hexed(0xb98a4a), 8, 180)
    weave(b, (.80, .04, 0), [(.15, 0), (.18, .13)], 13, 0xa07d47, .011, full=True)
    heap(b, (.80, .04, .11), .165, 0xa83a26, 15, .034, .05)
    c = Thing('wares-sundry', 47)  # 梳篦、扇子、草鞋、线团
    for i in range(6):
        c.box(T, (-.85 + i * .11, -.18, .008), (.085, .055, .012), 0x7a4a2c, rot('z', q.uniform(-.3, .3)))
    for i in range(3):  # 团扇
        x = -.72 + i * .24
        c.lathe('cloth', (x, .12, .012), [(.095, 0), (.095, .006), (0, .007)], [0xd8c9a2, 0xb98a62, 0xc9bfa0][i], 14, 30)
        c.rod(T, [(x, .03, .013), (x + .02, -.10, .008)], .006, 0x5a3420, 5)
    for i in range(8):
        c.lathe('cloth', (.12 + (i % 4) * .085, -.17 + (i // 4) * .085, 0), [(.0, 0), (.028, .008), (.034, .028), (.026, .048), (0, .055)], [0x9a3a2e, 0x3f6674, 0xb98f46, 0xcabb95][i % 4], 8, 180)
    for i in range(4):
        x = .60 + (i % 2) * .15 + (i // 2) * .02
        y = -.10 + (i // 2) * .28
        c.sheet('mat', lambda u, v, x=x, y=y: (x + (u - .5) * .085 * (1 - .3 * (2 * v - 1) ** 4), y + (v - .5) * .25, .010 + .022 * (2 * v - 1) ** 2), 3, 5, (.95, .85, .62), (.3, .8), .008)
    for x in (.12, .24, .36, .46):
        c.box('cloth', (x, .16, .03), (.09, .14, .055), [0x4d5b6c, 0x8a4a3a, 0xb8a474, 0x6d7d4a][int(x * 10) % 4], bevel=.008)
    return [a, b, c]


def well():
    """井：石井圈，架子上横一根辘轳，挂着桶。"""
    t = Thing('well', 48)
    t.lathe('stone', (0, 0, 0), [(.95, 0), (.95, .10), (.90, .13), (.62, .13)], (.95, .94, .9), 12, 30)
    t.lathe('stone', (0, 0, .12), [(.60, 0), (.57, .42), (.55, .46), (.46, .46), (.44, .42), (.44, .02)], (.92, .90, .86), 14, 30)
    t.lathe('pot', (0, 0, .15), [(.44, 0), (0, 0)], (.006, .007, .007), 14)
    for s in (1, -1):
        for b in (1, -1):
            t.beam(T, (s * .86, b * .42, .08), (s * .80, b * .03, 1.42), .075, .065, 0x6b5138, bevel=.008)
        t.beam(T, (s * .84, -.30, .52), (s * .84, .30, .52), .05, .04, 0x6b5138)
    t.rod(T, [(-1.02, 0, 1.40), (1.02, 0, 1.40)], .032, 0x5a4230, 8)
    t.rod(T, [(-.34, 0, 1.40), (.34, 0, 1.40)], .115, 0x7a5c3c, 12, angle=40)
    for k in range(9):
        x = -.10 + k * .024
        t.rod('cloth', [(x, math.cos(a) * .125, 1.40 + math.sin(a) * .125) for a in np.linspace(0, 6.283, 11)], .012, 0xa88c58, 4, False)
    t.rod('cloth', [(.02, -.125, 1.40), (.02, -.125, .98)], .011, 0xa88c58, 5, False)
    t.rod(T, [(1.0, 0, 1.40), (1.02, -.12, 1.62), (1.05, -.13, 1.63), (1.24, -.13, 1.63)], [.020, .020, .020, .019], 0x5a4230, 6)
    pail(t, (.02, -.125, .60))
    b = Thing('pail', 49)
    pail(b, (0, 0, 0))
    return [t, b]


def pail(t, c):
    c = np.array(c, float)
    t.lathe(T, c, [(0, 0), (.115, 0), (.145, .26), (.130, .26), (.118, .20)], 0x8a6a44, 13, 40)
    t.lathe('pot', c + (0, 0, .20), [(.120, 0), (0, 0)], (.022, .028, .024), 13)
    for z in (.05, .19):
        t.lathe(T, c + (0, 0, z), [(.117 + z * .115, 0), (.126 + z * .115, .004), (.126 + z * .115, .022), (.117 + z * .115, .026)], 0x4a3826, 13)
    t.rod('cloth', [c + (-.14, 0, .25), c + (-.09, 0, .36), c + (0, 0, .39), c + (.09, 0, .36), c + (.14, 0, .25)], .009, 0x9a7f4e, 4, False)


def firewood():
    t = Thing('firewood', 50)
    q = t.r
    for row in range(5 if Thing.plain else 0):
        wide, z = (8 - row) * .115, .055 + row * .10
        t.box('bark', (0, 0, z), (wide - .03, .80, .10), (.8, .8, .8))
        for i in range(8 - row):
            x, y, r = (i - (7 - row) / 2) * .115, q.uniform(.38, .47), .056
            for e in (1, -1):
                t.raw(T, [(x - r, e * y, z), (x, e * y, z - r), (x + r, e * y, z), (x, e * y, z + r)], [(0, 1, 2), (0, 2, 3)] if e < 0 else [(0, 2, 1), (0, 3, 2)], [(0, 0), (.05, 0), (.05, .05), (0, .05)], t.tint(0xb8935f, .15), 0)
    for row in range(0 if Thing.plain else 5):
        for i in range(8 - row):
            x, z = (i - (7 - row) / 2) * .115, .055 + row * .10
            r = q.uniform(.042, .060)
            y = q.uniform(-.06, .06)
            t.rod('bark', [(x, -.42 + y, z), (x + q.uniform(-.01, .01), .42 + y, z)], r, q.uniform(.7, 1.15) * np.array([1, 1, 1.]), 7, False)
            for e in (1, -1):
                t.lathe(T, (0, 0, 0), [(r, 0), (0, 0)], 0xc9a878, 7) if False else t.raw(T, [(x, e * .42 + y, z)] + [(x + math.cos(a) * r, e * .42 + y, z + math.sin(a) * r) for a in np.arange(7) / 7 * 6.283], [(0, 1 + k, 1 + (k + 1) % 7) if e < 0 else (0, 1 + (k + 1) % 7, 1 + k) for k in range(7)], [(.1 * math.cos(a), .1 * math.sin(a)) for a in np.arange(8)], t.tint(0xb8935f, .15), 0)
    for s in (1, -1):
        t.rod(T, [(s * .53, -.2, 0), (s * .53, -.2, .62)], .022, 0x6b5138, 6)
        t.rod(T, [(s * .53, .2, 0), (s * .53, .2, .62)], .022, 0x6b5138, 6)
    h = Thing('haystack', 51)  # 草垛，直径约 2.6 米：下圆上尖，草一绺一绺往下披，尖上压一顶草帽、勒两道草绳，脚下撒着散草
    r_ = np.random.default_rng(77)
    N, M = 48, 36
    streak, ridge = r_.uniform(.86, 1.10, N + 1), r_.uniform(-.030, .026, N + 1)  # 竖着深浅、高低不同
    hem = r_.uniform(.55, .74, M + 1)  # 草帽下沿长短不齐
    for one in (streak, ridge, hem):
        one[-1] = one[0]
    lane = lambda u, a: np.interp(u, np.linspace(0, 1, len(a)), a)
    lump = lambda u, v: 1 + .03 * np.sin(u * 12.566 + v * 3) + .012 * np.sin(u * 31.416 + 1.3 + v * 5)
    side = lambda v: np.interp(v, [0, .1, .3, .48, .6, .72, .86, 1], [1.26, 1.22, 1.2, 1.17, 1.04, .78, .40, .04])
    body = lambda u, v: side(v) * lump(u, v) * (1 + lane(u, ridge))
    turn = lambda u: u * 6.2832
    gold = np.array([1.32, 1.14, .80])
    def strips(fn, n, m, col, wide, tall):
        """一绺一条，各条的草纹上下错开：草梢参差，不会连成一道横圈。"""
        if Thing.plain:
            n, m = 14, 4
        for i in range(n):
            u, v = np.repeat([i / n, (i + 1) / n], m + 1), np.tile(np.linspace(0, 1, m + 1), 2)
            Q = np.stack(fn(u, v), 1)
            up_ = r_.uniform(0, 2)
            h.raw('thatch', Q, [f for j in range(m) for f in ((j, m + 1 + j, m + 2 + j), (j, m + 2 + j, j + 1))], np.stack([u * wide + r_.uniform(0, .4), v * tall + up_], 1), col(Q, u, v), 50)

    strips(lambda u, v: (np.cos(turn(u)) * body(u, v), np.sin(turn(u)) * body(u, v), v * 2.6), N, 8,
           lambda P, u, v: np.outer((.62 + .3 * np.clip(v * 2.2, 0, 1) + .2 * noise(P, 2.6, 1)) * lane(u, streak), gold), 21, 4.8)  # 扫描的茅草一根有三厘米粗，照原大铺在垛上像树皮，收细一半多
    up = lambda u, v: lane(u, hem) + (1.03 - lane(u, hem)) * v
    hat = lambda u, v: side(up(u, v)) * lump(u, up(u, v)) + .12 * (1 - v) ** 2 + .035
    strips(lambda u, v: (np.cos(turn(u)) * hat(u, v), np.sin(turn(u)) * hat(u, v), up(u, v) * 2.6 + .06), M, 4,
           lambda P, u, v: np.outer((.86 + .2 * v + .15 * noise(P, 3, 2)) * (.90 + (lane(u, hem) - .55) * .9), gold * [1.05, 1.05, .95]), 16, 2.4)
    if not Thing.plain:
        for f in (.77, .9):  # 勒顶的草绳
            q = [(math.cos(a) * (side(f) * lump(a / 6.2832, f) + .075), math.sin(a) * (side(f) * lump(a / 6.2832, f) + .075), f * 2.6 + .06 + .03 * math.sin(a * 3)) for a in np.linspace(0, 6.2832, 17)]
            h.rod('thatch', q, .026, 0x8a6f3e, 4, False)
    # 一绺绺支棱出来的草：根扎在垛上，梢往外往下翘；最后一批散在脚下
    P, F, C = [], [], []
    for i in range(60 if Thing.plain else 520):
        a, v, long, half = r_.uniform(0, 6.2832), r_.uniform(.08, .97), r_.uniform(.20, .52), r_.uniform(.018, .05) if Thing.plain else r_.uniform(.006, .017)
        c, s = math.cos(a), math.sin(a)
        if i % 5:
            r0, z0, out, skew = float(side(v) * lump(a / 6.2832, v)) + .05, v * 2.6, r_.uniform(.05, .17), r_.uniform(-.16, .16)
            p, q, w = (c * r0, s * r0, z0), (c * (r0 + out) - s * skew, s * (r0 + out) + c * skew, max(.03, z0 - long)), (-s * half, c * half, 0)
            if side(max(0, (z0 - long) / 2.6)) > r0 + out - .02:  # 垛肚子往外鼓的地方，梢也跟着出去
                k = float(side(max(0, (z0 - long) / 2.6))) + .06
                q = (c * k - s * skew, s * k + c * skew, max(.03, z0 - long))
        else:
            r0, b = r_.uniform(1.2, 1.8), r_.uniform(0, 6.2832)
            p, q, w = (c * r0, s * r0, .05), (c * r0 + math.cos(b) * long, s * r0 + math.sin(b) * long, .04), (-math.sin(b) * half, math.cos(b) * half, 0)
        n = len(P)
        P += [tuple(np.add(p, w)), tuple(np.subtract(p, w)), q]
        F += [(n, n + 1, n + 2)]
        C += [gold * r_.uniform(.7, 1.2) * (1 if i % 5 else 1.7)] * 3
    h.raw('thatch', P, F, [(.1, 0), (.16, 0), (.13, .4)] * (len(P) // 3), np.array(C), 0)
    h.rod(T, [(0, 0, 2.5), (.02, 0, 2.95)], [.03, .022], 0x6b5138, 6)
    return [t, h]


SETS = {
    'low': lambda: [low_table(), low_table('table-low', .95, .55, .30, RED), armrest(), couch(), mats(), screen('screen-low', False), rack('rack-books'), rack('rack-pots', 1.75, 1.5, 'pots')],
    'high': lambda: [high_table('desk', 1.5, .65, .80), high_table('table', .95, .95, .80, PINE), bench(), stool(), chair(), bed(), counter(), screen('screen', True), rack('rack-books'), rack('rack-pots', 1.75, 1.5, 'pots')],
    'goods': lambda: [*crocks(), *baskets(), *textiles(), *sacks(), *stalls()],
    'street': lambda: [*lanterns(), *flags(), booth(), *well(), *firewood()],
}
# 省面版：照原样另搭一个粗的（props_common 里的 Thing.plain）。能只用一种料子的只用一种，画的批次少一半。值是留哪种料子，None 是照旧。
FAR = {
    'desk-low': None, 'table-low': None, 'armrest': None, 'seat-mat': 'cloth', 'bench': None, 'stool': None, 'couch-low': 'cloth', 'screen-low': 'cloth', 'desk': None, 'table': None, 'chair': T, 'bed': 'cloth', 'counter': None, 'screen': 'cloth', 'rack-books': 'cloth', 'rack-pots': T,
    'jar': 'pot', 'pot': 'pot', 'vat': 'pot', 'dishes': 'pot', 'basket': 'cloth', 'basket-fruit': 'cloth', 'basket-greens': 'cloth', 'tray': 'cloth', 'cloth-rolls': 'cloth', 'cloth-bolts': 'cloth', 'cloth-hung': 'cloth', 'sack': 'cloth', 'sack-pile': 'cloth', 'sack-open': 'cloth', 'wares-pottery': 'pot', 'wares-food': 'cloth', 'wares-sundry': 'cloth',
    'lantern': 'lamp', 'lamp-stand': 'pot', 'wine-flag': 'cloth', 'sign-post': T, 'booth': 'cloth', 'well': 'cloth', 'firewood': 'cloth', 'haystack': 'thatch',
}
HANG = ('lantern',)  # 不落地的
LAY = {'low': 4, 'high': 5, 'goods': 7, 'street': 5}


def main(opt):
    for key in opt.get('set', ','.join(SETS)).split(','):
        clean()
        things = SETS[key]()
        for t in things:
            t.shade(.5, 24, t.name not in HANG)
        say(key, {t.name: sum(t.faces().values()) for t in things})
        parts, sizes, small = {}, {}, {}
        Thing.plain = True
        for name in [t.name for t in things if t.name in FAR]:
            Thing.only = FAR[name]
            small[name] = next(t for t in SETS[key]() if t.name == name)
        Thing.plain, Thing.only = False, None
        for t in things:
            t.bare(t.name not in HANG)
            parts.update(t.parts())
            if t.name in small:
                small[t.name].shade(.5, 24, t.name not in HANG).bare(t.name not in HANG)
                if t.name.startswith('rack'):  # 架子靠墙，省面版不要背面
                    small[t.name].cut(lambda n: n[:, 1] < .6)
                parts.update(small[t.name].parts(t.name + '~far'))
            p = np.concatenate([b[0] for v in t.bits.values() for b in v])
            lo, hi = p.min(0), p.max(0)
            sizes[t.name] = [round(float(q), 3) for q in (lo[0], lo[2], -hi[1], hi[0], hi[2], -lo[1])]
        say(key, '去掉看不见的面以后', {t.name: (sum(t.faces().values()), sum(small[t.name].faces().values()) if t.name in small else 0) for t in things})
        write(PROPS / f'furniture-{key}.bin' if key in ('low', 'high') else PROPS / f'{key}.bin', parts, {'box': sizes, 'note': '名字是「东西|料子」；color 是染色乘暗部；uv 单位米，timber 的 v 顺木纹；原点在底面正中，正面朝 +z'})
        if opt.get('far'):  # 看省面版
            things = [small.get(t.name, t) for t in things]
        if opt.get('look'):
            stage()
            n = LAY[key]
            x = y = 0.
            deep = 0.
            wide = 0.
            for i, t in enumerate(things):
                b = sizes[t.name]
                w, d = b[3] - b[0], b[5] - b[2]
                if i % n == 0 and i:
                    x, y, deep = 0., y + deep + (.45 if key != 'street' else .8), 0.
                t.show((x - b[0], y + b[5], 0 if t.name != 'lantern' else .6))
                x += w + .35
                wide = max(wide, x)
                deep = max(deep, d)
            total = y + deep
            shoot(key, (wide * .5 - .2, -max(wide, 3) * {'street': 1.5, 'goods': .92}.get(key, 1.02), max(wide, 3) * .56), (wide * .5 - .2, total * .62, .5 if key != 'street' else 1.9), (1600, 950), 42)


if __name__ == '__main__':
    main(args())
