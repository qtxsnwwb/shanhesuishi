"""城外郊野的东西：村舍、草棚、路亭、篱笆、水车、石碾、桔槔、稻草人、坟茔、土地庙、竹、桑、庄稼、木栈。
每件有细的和「~far」省面的两版；省面版是照同样的尺寸另搭一遍，不是硬减面。庄稼两样：「acre-*」是一直画着的一亩（12 米见方，几垄苗），
「crop-*」是走近了才长出来的真苗（6 米见方，叠在 acre 上）。样子都是示意：村舍按近代北方土坯草房、江南竹木抹泥房的通常做法，
翻车（龙骨水车）见《后汉书·张让传》和《三国志》注说马钧，桔槔见《庄子·天地》。
用法：blender -b --factory-startup -P props_suburb.py -- [look=1] [only=hut-n,…]"""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from props_common import *  # noqa: E402,F403
from props_trees import Tree  # noqa: E402

T, B, S, E, H, M = 'timber', 'bark', 'stone', 'earth', 'thatch', 'mat'
WOOD, POLE, OLD, BAMBOO, GREENPOLE = 0x7a5a3a, 0x9a7d52, 0x5e4630, 0xa98f55, 0x6f8440
MUD, STRAW, ROPE = 0xfff8ec, 0xd8c08a, 0xb39a68
TAU = math.pi * 2
FAR_STRAW, FAR_STRAW_WHITE = (.95, .92, .86), (.62, .56, .46)  # 草顶换成土墙、白墙料子时颜色乘多少


def ring(n, off=0.):
    return [(math.cos(off + i / n * TAU), math.sin(off + i / n * TAU)) for i in range(n)]


def aim(batch, to):
    """把一批三角形的正面都翻到 to 那一侧。草的料子两面都画，换成土墙、白墙料子就只画正面了。"""
    p, n, uv, c = (np.array(v, float) for v in batch)
    for i in range(0, len(p), 3):
        if np.dot(np.cross(p[i + 1] - p[i], p[i + 2] - p[i]), to) < 0:
            for v in (p, n, uv, c):
                v[[i + 1, i + 2]] = v[[i + 2, i + 1]]
    n[n @ np.asarray(to, float) < 0] *= -1
    return p, n, uv, c


def straw(t, L, D, z, rise, hip=0., thick=.26, fine=True, seed=0, sag=.10):
    """草顶：L、D 连出檐，z 是檐口高，rise 是脊比檐高多少，hip 是两头收进多少（0 是两面坡）。细的分三层铺，檐口毛毛的。"""
    q = np.random.default_rng(seed)
    first = len(t.bits.get(H, []))
    nu, nv = (10, 3) if fine else (4, 1)
    lay = 3 if fine else 1
    for f in (1, -1):
        for k in range(lay):
            a, b = k / lay, (k + 1) / lay + (.05 if k < lay - 1 else 0)
            lift = thick * (1 - .22 * k)

            def fn(u, v, f=f, a=a, b=b, lift=lift, k=k):
                w = a + (b - a) * v
                half = L / 2 - hip * w
                wob = (.035 * np.sin(u * 31 + k * 2 + seed) + .025 * np.sin(u * 67 + seed)) * (v < .01) if fine and k else 0
                return (u * 2 - 1) * half, -f * (D / 2) * (1 - w) + f * wob, z + rise * w - sag * np.sin(w * math.pi) + lift * (1 - .25 * v) - .05 * np.sin(u * math.pi)
            t.sheet(H, fn, nu, max(1, nv - 1) if fine else 1, lambda P, u, v, k=k: hexed(STRAW) * ((.80 + .28 * v + .10 * np.sin(u * 43 + k * 5 + seed)) * (.92 + .05 * k))[:, None], (L, D / 2 / lay), 0, 60)
        # 檐口的厚边和底面
        t.sheet(H, lambda u, v, f=f: ((u * 2 - 1) * L / 2, -f * (D / 2 - .05 * v), z + thick * (1 - v) * .97 - .03 * v + (.03 * np.sin(u * 53 + seed) * v if fine else 0) - .05 * np.sin(u * math.pi)), nu, 1, lambda P, u, v: hexed(STRAW) * (.62 + .14 * np.sin(u * 61))[:, None], (L, thick), 0, 0)
        t.sheet(H, lambda u, v, f=f: ((u * 2 - 1) * (L / 2 - hip * v), -f * (D / 2 - .05) * (1 - v), z - .03 + (rise - sag * np.sin(v * math.pi)) * v), 2, 1, hexed(STRAW) * .42, (L, D / 2), 0, 0)
    for s in (1, -1):
        if hip:
            t.sheet(H, lambda u, v, s=s: (s * (L / 2 - hip * v), (u * 2 - 1) * (D / 2) * (1 - v), z + rise * v - sag * np.sin(v * math.pi) + thick * (1 - .25 * v)), 6 if fine else 2, 3 if fine else 1, lambda P, u, v: hexed(STRAW) * (.80 + .2 * v + .08 * np.sin(u * 27))[:, None], (D, hip), 0, 60)
            t.sheet(H, lambda u, v, s=s: (s * (L / 2 - .05 * v), (u * 2 - 1) * D / 2, z + thick * (1 - v) * .97 - .03 * v), 6 if fine else 1, 1, hexed(STRAW) * .62, (D, thick), 0, 0)
        else:  # 山墙那头草的断面
            t.sheet(H, lambda u, v, s=s: (s * L / 2, (u * 2 - 1) * D / 2, z + rise * (1 - np.abs(u * 2 - 1)) - sag * np.sin((1 - np.abs(u * 2 - 1)) * math.pi) + thick * (1 - v) * .97 - .03), 8 if fine else 2, 1, hexed(STRAW) * .60, (D, thick), 0, 0)
    if not fine:
        want = [d for f in (1, -1) for d in ((0, 0, 1), (0, -f, 0), (0, 0, -1))] + [d for s in (1, -1) for d in (((0, 0, 1), (s, 0, 0)) if hip else ((s, 0, 0),))]
        assert len(t.bits[H]) - first == len(want)
        t.bits[H][first:] = [aim(b, d) for b, d in zip(t.bits[H][first:], want)]
    # 脊上压一道草，绑几根竹竿
    r = L / 2 - hip
    t.rod(H, [(-r - .04, 0, z + rise + thick * .62), (0, 0, z + rise + thick * .60 - .05), (r + .04, 0, z + rise + thick * .62)], .15 if fine else .13, STRAW, 8 if fine else 4)
    if fine:
        for x in np.linspace(-r + .3, r - .3, max(3, int(r * 1.6))):
            for f in (1, -1):
                t.rod(T, [(x, 0, z + rise + thick * .62 + .15), (x + q.uniform(-.05, .05), -f * .42, z + rise * (1 - .42 / (D / 2)) + thick * .82 + .05)], .017, BAMBOO, 3, False)
        for f in (1, -1):
            for w in (.30, .62):
                half = L / 2 - hip * w - .1
                t.rod(T, [(-half, -f * D / 2 * (1 - w), z + rise * w - sag * math.sin(w * math.pi) + thick * .95), (half, -f * D / 2 * (1 - w), z + rise * w - sag * math.sin(w * math.pi) + thick * .93)], .015, BAMBOO, 4, False)
            n = int(L * 6)  # 檐口垂下来的草梢
            P, tri = [], []
            for i in range(n):
                x, long = -L / 2 + L * (i + q.random()) / n, q.uniform(.06, .17)
                k = len(P)
                P += [(x - .035, -f * D / 2, z + .04), (x + .035, -f * D / 2, z + .04), (x + q.uniform(-.03, .03), -f * (D / 2 + q.uniform(.0, .05)), z + .04 - long)]
                tri.append((k, k + 1, k + 2))
            t.raw(H, P, tri, [(p[0], p[2]) for p in P], hexed(STRAW) * .74, 0)


def gable(t, x, D, z, rise, w, col, fine=True):
    """山尖：三角形的一截土墙。"""
    P = [(x - w / 2, -D / 2, z), (x - w / 2, D / 2, z), (x - w / 2, 0, z + rise), (x + w / 2, -D / 2, z), (x + w / 2, D / 2, z), (x + w / 2, 0, z + rise)]
    tri = [(0, 2, 1), (3, 4, 5), (0, 3, 5), (0, 5, 2), (1, 2, 5), (1, 5, 4)]
    t.raw(E, P, tri, [(p[1], p[2]) for p in P], col, 0)


def door(t, x, y, w, h, fine=True):
    """两扇木板门，带框和门槛。"""
    if not fine:
        t.box(T, (x, y - .02, h / 2), (w + .2, .08, h + .1), WOOD, vary=0)
        t.box(T, (x, y - .065, h / 2), (.04, .02, h), OLD, vary=0)
        return
    t.box(T, (x, y, h + .06), (w + .34, .16, .13), OLD)
    t.box(T, (x, y, .06), (w + .1, .14, .12), OLD)
    for s in (1, -1):
        t.box(T, (x + s * (w / 2 + .05), y, h / 2), (.11, .15, h), OLD)
        n = 3
        for i in range(n):
            t.box(T, (x + s * (w / 2) * (i + .5) / n, y + .02, h / 2 + .06), (w / 2 / n - .008, .04, h - .1), WOOD, vary=.16)
        for z in (.45, h - .35):
            t.box(T, (x + s * w / 4, y - .012, z), (w / 2 - .06, .03, .07), OLD)
        t.lathe(T, (x + s * .09, y - .02, h * .52), [(0, 0), (.028, 0), (.028, .015), (0, .02)], 0x2f2a26, 4)


def window(t, x, y, z, w, h, bars=7, fine=True):
    """直棂窗：一排竖木条。"""
    t.box(T, (x, y + .06, z), (w, .02, h), 0x17120e, vary=0)
    t.box(T, (x, y, z + h / 2 + .04), (w + .2, .12, .08), OLD, vary=.05)
    t.box(T, (x, y, z - h / 2 - .04), (w + .2, .14, .08), OLD, vary=.05)
    if fine:
        for s in (1, -1):
            t.box(T, (x + s * (w / 2 + .03), y, z), (.07, .11, h), OLD)
        for i in range(bars):
            t.box(T, (x - w / 2 + w * (i + .5) / bars, y, z), (.045, .045, h), WOOD, rot('z', math.pi / 4))
    else:
        for i in range(3):
            t.box(T, (x - w / 2 + w * (i + .5) / 3, y - .02, z), (.08, .03, h), WOOD, vary=0)


def flat(t, paint_, x, y, z, w, h, col):
    """贴在前墙上的一片，朝 -y。"""
    t.raw(paint_, [(x - w / 2, y, z - h / 2), (x + w / 2, y, z - h / 2), (x + w / 2, y, z + h / 2), (x - w / 2, y, z + h / 2)], [(0, 1, 2), (0, 2, 3)], [(0, 0), (w, 0), (w, h), (0, h)], hexed(col) if isinstance(col, int) else col, 0)


def face(t, paint_, x, y, z, w, h, frame_, dark, bar, bars):
    """省面的门窗：一片框、一片黑洞、几根棂条或门板。"""
    flat(t, paint_, x, y - .012, z, w + .22, h + .20, frame_)
    flat(t, paint_, x, y - .024, z, w, h, dark)
    for i in range(bars):
        flat(t, paint_, x - w / 2 + w * (i + .5) / bars, y - .036, z, w / bars * (.9 if bars < 3 else .42), h, bar)


def one_paint(t, paint_, tint):
    """省面版并成一种料子，画的时候只算一批。tint：原来的料子换过来颜色要乘多少。"""
    merged = []
    for old, v in t.bits.items():
        k = np.array(tint.get(old, (1, 1, 1)), float)
        merged += [(b[0], b[1], b[2], np.clip(b[3] * k, 0, 1)) for b in v]
    t.bits = {paint_: merged}
    return t


def hut_north_far(name, L, D, bays, seed):
    t = Thing(name, seed)
    h, w, rise = 2.35, .36, D * .40
    c = hexed(MUD)
    t.box(E, (0, 0, h / 2), (L, D, h), c, vary=0)
    t.box(E, (0, 0, .13), (L + .1, D + .1, .26), c * .80, vary=0)
    for s in (1, -1):
        gable(t, s * (L / 2 - w / 2), D, h, rise, w, c)
    face(t, E, bays[0], -D / 2, 1.0, 1.24, 1.92, 0x6a5038, 0x3a2a1c, 0xa07850, 2)
    for x in bays[1:]:
        face(t, E, x, -D / 2, 1.38, .95, .78, 0x6a5038, 0x17120e, 0xa07850, 4)
    straw(t, L + .95, D + 1.15, h - .10, rise + .10, 0, .27, False, seed)
    return one_paint(t, E, {H: FAR_STRAW})


def hut_south_far(name, L, D, seed):
    t = Thing(name, seed)
    h, base, rise = 2.55, .30, D * .46
    W = 'white'
    t.box(W, (0, -.25, base / 2), (L + .9, D + 1.5, base), 0x8d8674, vary=0)
    t.box(W, (0, 0, base + h / 2), (L, D, h), 0xf2ead8, vary=0)
    t.box(W, (0, 0, base + .62), (L + .05, D + .05, 1.25), 0xa88c58, vary=0)
    for x in np.linspace(-L / 2, L / 2, 4):
        t.rod(W, [(x, -D / 2 - .95, base), (x, -D / 2 - .95, base + h)], .09, OLD, 4, False)
    t.box(W, (0, -D / 2 - .95, base + h - .08), (L + .5, .10, .15), OLD, vary=0)
    bay = L / 3
    face(t, W, 0, -D / 2 - .03, base + 1.0, bay * .72, 1.95, OLD, 0x3a2a1c, WOOD, 2)
    for s in (1, -1):
        face(t, W, s * bay, -D / 2 - .03, base + 1.42, bay * .62, .84, OLD, 0x17120e, WOOD, 4)
    t.move((0, -.42, 0))
    straw(t, L + 1.9, D + 2.5, base + h - .10, rise + .15, L * .22, .25, False, seed)
    t.move()
    return one_paint(t, W, {H: FAR_STRAW_WHITE})


def hut_north(name, L, D, bays, seed, fine):
    """北方的土墙草顶房：夯土墙厚，窗小，朝南开门。"""
    if not fine:
        return hut_north_far(name, L, D, bays, seed)
    t = Thing(name, seed)
    h, w, rise = 2.35, .36, D * .40
    y = -D / 2 + w / 2
    c = hexed(MUD)
    dx = bays[0]
    wins = bays[1:]
    dw, dh, ww, wh, wz = 1.24, 1.92, .95, .78, 1.38
    holes = sorted([(dx - dw / 2, dx + dw / 2, 0, dh + .1)] + [(x - ww / 2, x + ww / 2, wz - wh / 2, wz + wh / 2) for x in wins])
    at = -L / 2
    for a, b, lo, hi in holes:
        t.box(E, ((at + a) / 2, y, h / 2), (a - at, w, h), c, vary=0)
        t.box(E, ((a + b) / 2, y, (h + hi) / 2), (b - a, w, h - hi), c, vary=0)
        if lo:
            t.box(E, ((a + b) / 2, y, lo / 2), (b - a, w, lo), c, vary=0)
        at = b
    t.box(E, ((at + L / 2) / 2, y, h / 2), (L / 2 - at, w, h), c, vary=0)
    t.box(E, (0, D / 2 - w / 2, h / 2), (L, w, h), c, vary=0)
    for s in (1, -1):
        t.box(E, (s * (L / 2 - w / 2), 0, h / 2), (w, D - w * 2, h), c, vary=0)
        gable(t, s * (L / 2 - w / 2), D, h, rise, w, c)
    door(t, dx, y - w * .2, dw, dh, fine)
    for x in wins:
        window(t, x, y - w * .28, wz, ww, wh, 6, fine)
    straw(t, L + .95, D + 1.15, h - .10 - .0, rise + .10, 0, .27, fine, seed)
    if fine:
        for s in (1, -1):  # 石头墙脚、檩头
            t.box(S, (0, s * (D / 2 + .02), .13), (L + .08, .1, .26), 0xb8b0a0)
            t.box(S, (s * (L / 2 + .02), 0, .13), (.1, D, .26), 0xb8b0a0)
            for k in (0, .5, .96):
                for f in ((1, -1) if k else (1,)):
                    t.rod(B, [(s * (L / 2 - .1), f * D / 2 * k, h + rise * (1 - k) - .10), (s * (L / 2 + .40), f * D / 2 * k, h + rise * (1 - k) - .10)], .062, (.8, .74, .66), 5)
        for x in np.linspace(-L / 2 + .2, L / 2 - .2, int(L * 1.5)):  # 椽头
            for f in (1, -1):
                t.rod(B, [(x, f * (D / 2 - .1), h + .02), (x, f * (D / 2 + .50), h - .17)], .034, (.78, .72, .64), 3)
        # 墙上挂的草帽、镰刀，门边一条木凳，靠墙一把锄头
        t.lathe(M, (wins[0] + .78, y - w * .56, 1.62), [(.21, 0), (.09, .03), (.08, .10), (0, .12)], 0xc9ad6c, 12)
        t.box(T, (wins[-1], y - w / 2 - .30, .42), (1.35, .26, .05), POLE, bevel=.01)
        for s in (1, -1):
            for f in (1, -1):
                t.beam(T, (wins[-1] + s * .52, y - w / 2 - .30 + f * .11, 0), (wins[-1] + s * .47, y - w / 2 - .30 + f * .07, .40), .05, .05, WOOD)
        t.rod(T, [(dx + 1.0, y - w / 2 - .30, 0), (dx + 1.12, y - w / 2 - .06, 1.62)], .017, POLE, 6)
        t.box(T, (dx + 1.01, y - w / 2 - .36, .05), (.16, .20, .025), 0x3c3833)
    else:
        t.box(S, (0, 0, .13), (L + .1, D + .1, .26), 0xb8b0a0, vary=0)
    return t


def hut_south(name, L, D, seed, fine):
    """江南的竹木房：木柱、竹篾抹泥墙，檐伸得远，前面一道檐廊，四面坡草顶。"""
    if not fine:
        return hut_south_far(name, L, D, seed)
    t = Thing(name, seed)
    h, base, rise = 2.55, .30, D * .46
    c = hexed(0xe6dcc4)
    t.box(S if fine else E, (0, -.25, base / 2), (L + .9, D + 1.5, base), 0xb8ae9a, bevel=.03 if fine else 0)
    xs = np.linspace(-L / 2, L / 2, 4)
    yb, yf, yp = D / 2, -D / 2, -D / 2 - .95
    for x in xs:
        for y in (yb, yf, yp):
            t.rod(T, [(x, y, base), (x, y, base + h)], .085, OLD, 7, False)
            if fine:
                t.lathe(S, (x, y, base), [(.16, 0), (.15, .08)], 0xb8b0a0, 7)
    for y in (yb, yf, yp):
        t.box(T, (0, y, base + h - .08), (L + .5, .10, .15), OLD, vary=.03)
    for s in (1, -1):
        t.box(T, (s * L / 2, -.47, base + h - .16), (.10, D + 1.1, .13), OLD, vary=.03)
    panel = lambda x, y, w, z0, z1, side=False, paint_=M, col=0xb79a62: t.box(paint_, (x, y, base + (z0 + z1) / 2), (.05, w, z1 - z0) if side else (w, .05, z1 - z0), col, vary=.04)
    bay = xs[1] - xs[0]
    for i in range(3):
        x = (xs[i] + xs[i + 1]) / 2
        panel(x, yb, bay - .16, .08, 1.25)
        panel(x, yb, bay - .16, 1.25, h - .16, False, 'white', 0xf2ead8)
        if i == 1:
            door(t.move((0, 0, base)), x, yf, bay * .72, 1.95, fine)
            t.move()
            panel(x, yf, bay - .16, 2.08, h - .16, False, 'white', 0xf2ead8)
            for s in (1, -1):
                panel(x + s * bay * .43, yf, bay * .12, .05, 2.08)
        else:
            panel(x, yf, bay - .16, .08, .95)
            window(t.move((0, 0, base)), x, yf - .02, 1.42, bay * .62, .84, 7, fine)
            t.move()
            for s in (1, -1):
                panel(x + s * bay * .39, yf, bay * .16, .95, h - .16, False, 'white', 0xf2ead8)
            panel(x, yf, bay * .64, 1.92, h - .16, False, 'white', 0xf2ead8)
    for s in (1, -1):
        for y0, y1 in ((yf, 0), (0, yb)):
            panel(s * L / 2, (y0 + y1) / 2, D / 2 - .1, .08, 1.25, True)
            panel(s * L / 2, (y0 + y1) / 2, D / 2 - .1, 1.25, h - .16, True, 'white', 0xf2ead8)
            if fine:
                t.box(T, (s * L / 2, y0, base + h / 2), (.09, .09, h), OLD)
                t.box(T, (s * L / 2, (y0 + y1) / 2, base + 1.25), (.075, D / 2, .08), OLD)
    t.move((0, -.42, 0))
    straw(t, L + 1.9, D + 2.5, base + h - .10, rise + .15, L * .22, .25, fine, seed)
    t.move()
    if fine:
        for x in np.linspace(-L / 2 - .6, L / 2 + .6, int(L * 1.4)):
            t.rod(T, [(x, yp + .1, base + h + .02), (x, yp - .62, base + h - .14)], .030, BAMBOO, 3)
        if name.endswith('b'):  # 小的那种廊下不摆东西
            return t
        # 廊下晾着渔网、挂着竹篓、靠着桨
        t.sheet('cloth', lambda u, v: (xs[2] + .1 + u * (bay - .3), yp + .02 * np.sin(u * 20), base + h - .22 - v * (.55 + .35 * np.sin(u * math.pi))), 10, 3, 0x8f8a76, (2, 1), .003)
        t.lathe(M, (xs[0] + .35, yf - .22, base), [(.17, 0), (.24, .18), (.20, .34), (.13, .40), (.15, .45)], 0xb09258, 12)
        t.rod(T, [(xs[1] - .2, yf - .32, base), (xs[1] - .08, yf - .08, base + 2.1)], .02, POLE, 6)
        t.box(T, (xs[1] - .215, yf - .35, base + .26), (.13, .025, .52), POLE, rot('x', -.11))
        t.box(T, (xs[0] + bay * .55, yf - .42, base + .38), (1.2, .28, .05), BAMBOO, bevel=.01)
        for s in (1, -1):
            t.box(T, (xs[0] + bay * .55 + s * .45, yf - .42, base + .18), (.05, .24, .36), BAMBOO)
    return t


def tiled(t, L, D, z, rise, fine, curve_=.35, lift=.28):
    """小四面坡瓦顶（攒尖）。贴图坐标 1 等于 2.4 米。"""
    n, m = (8, 4) if fine else (2, 1)
    for k in range(4):
        a, half, out = k * math.pi / 2, (L, D)[k % 2] / 2, (D, L)[k % 2] / 2
        ca, sa = math.cos(a), math.sin(a)

        def pt(u, v, under=0.):
            s = (u * 2 - 1)
            x, y = s * half * (1 - v), -out * (1 - v)
            zz = z + rise * (v * (1 - curve_) + v * v * curve_) + lift * np.abs(s) ** 4 * (1 - v) ** 2 - under
            return x * ca - y * sa, x * sa + y * ca, zz
        t.sheet('tile', pt, n, m, lambda P, u, v: np.ones((len(P), 3)) * (.92 + .1 * v)[:, None], (half * 2 / 2.4, math.hypot(out, rise) / 2.4), 0, 60)
        t.sheet(T, lambda u, v: pt(u, v * 0 + 0, .16 * v), n, 1, 0x4a3828, (half * 2, .16), 0, 0)
        t.sheet(T, lambda u, v: pt(1 - u, v * .98, .16), n, 1, hexed(0x6a5038) * .7, (half * 2, out), 0, 0)
        s = 1
        line = np.array([[float(q) for q in pt(np.array(1.), np.array(v))] for v in np.linspace(0, 1, 5 if fine else 2)])
        t.rod('ridge', line + (0, 0, .03), [.075] * (len(line) - 1) + [.06], 0xffffff if False else 0x565d5f, 6 if fine else 3, True, vary=0)
    t.lathe('ridge', (0, 0, z + rise - .02), [(.20, 0), (.22, .10), (.10, .18), (.17, .32), (.12, .46), (.03, .60), (0, .66)] if fine else [(.2, 0), (.16, .32), (0, .62)], 0x565d5f, 10 if fine else 5, vary=0)


def pavilion(fine):
    """路亭：四柱攒尖，三面有坐板，歇脚用。"""
    t = Thing('pavilion', 11)
    w, h = 3.2, 2.7
    t.box(S, (0, 0, .15), (w + 1.1, w + 1.1, .30), 0xc2baa8, bevel=.03 if fine else 0)
    for q in range(2):
        t.box(S, (0, -(w / 2 + .55 + .16 + q * .30), .10 - q * .05), (1.7, .32, .20 - q * .10), 0xc2baa8)
    for a in (1, -1):
        for b in (1, -1):
            t.rod(T, [(a * w / 2, b * w / 2, .30), (a * w / 2, b * w / 2, .3 + h)], [.13, .115], 0x8a4a36, 9 if fine else 5, False)
            if fine:
                t.lathe(S, (a * w / 2, b * w / 2, .30), [(.24, 0), (.22, .11)], 0xb8b0a0, 9)
                for k in ((1, 0), (0, 1)):
                    t.beam(T, (a * (w / 2 - k[0] * .02), b * (w / 2 - k[1] * .02), h - .28), (a * (w / 2 - k[0] * .55), b * (w / 2 - k[1] * .55), h + .12), .07, .05, 0x7a4432)
    for s in (1, -1):
        t.box(T, (0, s * w / 2, h + .16), (w + .5, .13, .22), 0x7a4432, vary=.03)
        t.box(T, (s * w / 2, 0, h + .16), (.13, w + .5, .22), 0x7a4432, vary=.03)
    for x, y, a in ((0, w / 2, 0), (w / 2, 0, 1), (-w / 2, 0, 1)):
        t.box(T, (x, y, .74), (.36, w - .2, .06) if a else (w - .2, .36, .06), POLE, vary=.04)
        if fine:
            for i in range(7):
                k = -w / 2 + .3 + i * (w - .6) / 6
                t.box(T, (x + (0 if not a else math.copysign(.15, x)), y + (.15 if not a else 0), 1.0) if False else ((x + math.copysign(.16, x), k, 1.0) if a else (k, y + .16, 1.0)), (.04, .04, .46), 0x8a4a36)
            t.box(T, (x + math.copysign(.18, x), y, 1.25) if a else (x, y + .18, 1.25), (.06, w - .1, .07) if a else (w - .1, .06, .07), 0x8a4a36)
            for k in (-.9, 0, .9):
                t.box(T, (x, k, .52) if a else (k, y, .52), (.3, .06, .40) if a else (.06, .3, .40), WOOD)
    tiled(t, w + 2.0, w + 2.0, h + .34, 1.75, fine)
    return t


def shed(fine):
    """路边的草棚：几根原木撑一片草顶，棚下板桌、长凳、灶和水缸。"""
    t = Thing('shed', 12)
    L, D = 5.2, 3.6
    for i, x in enumerate((-L / 2, 0, L / 2)):
        for y, h in ((-D / 2, 2.25), (D / 2, 2.55)):
            t.rod(B, [(x, y, 0), (x + .03 * (-1) ** i, y + .02, h * .5), (x, y, h + .1)], [.085, .078, .07], (.86, .78, .68), 8 if fine else 4, False)
    for y, h in ((-D / 2, 2.25), (D / 2, 2.55)):
        t.rod(B, [(-L / 2 - .35, y, h + .06), (L / 2 + .35, y, h + .06)], .06, (.84, .76, .66), 7 if fine else 3)
    nu, nv = (12, 3) if fine else (2, 1)
    top = lambda u, v, up=0.: ((u - .5) * (L + 1.1), -D / 2 - .7 + v * (D + 1.3), 2.17 + v * .52 + .05 * np.sin(u * 9) * (1 if fine else 0) + up)
    t.sheet(H, lambda u, v: top(u, v, .20), nu, nv, lambda P, u, v: hexed(STRAW) * (.80 + .16 * np.sin(u * 47) * np.sin(v * 23 + 1) + .1 * v)[:, None], (L, D), 0, 60)
    t.sheet(H, lambda u, v: top(1 - u, v), 1, 1, hexed(STRAW) * .45, (L, D), 0, 0)
    for f, v0 in ((1, 0.), (-1, 1.)):
        t.sheet(H, lambda u, v: top(u, v * 0 + v0, .20 * (1 - v)), nu, 1, hexed(STRAW) * .62, (L, .2), 0, 0)
    for u0 in (0., 1.):
        t.sheet(H, lambda u, v: top(u * 0 + u0, u, .20 * (1 - v)), nv, 1, hexed(STRAW) * .62, (D, .2), 0, 0)
    t.sheet(M, lambda u, v: ((u - .5) * (L - .1), D / 2 + .03, .02 + v * 2.38), 1, 1, 0xb4975e, (L, 2), .012)
    for x in (-1.35, 1.0):  # 板桌和长凳
        t.box(T, (x, -.55, .70), (1.35, .72, .05), POLE, bevel=0)
        for s in (1, -1):
            if fine:
                for f in (1, -1):
                    t.beam(T, (x + s * .58, -.55 + f * .30, 0), (x + s * .52, -.55 + f * .22, .68), .055, .055, WOOD)
            else:
                t.box(T, (x + s * .55, -.55, .34), (.06, .5, .68), WOOD, vary=0)
            t.box(T, (x, -.55 + s * .66, .42), (1.30, .22, .05), WOOD, bevel=0)
            if fine:
                for f in (1, -1):
                    t.box(T, (x + f * .5, -.55 + s * .66, .20), (.05, .18, .40), WOOD)
        if fine:
            q = np.random.default_rng(int(x * 10) + 50)
            for k in range(4):
                t.lathe('pot', (x + q.uniform(-.55, .55), -.55 + q.uniform(-.25, .25), .725), [(.022, 0), (.062, .06), (.02, .015)], (0xb7a88a, 0x8a5a3c, 0x7f8a72)[k % 3], 7)
            t.lathe('pot', (x + .1, -.45, .725), [(.05, 0), (.10, .06), (.09, .15), (.04, .20), (.05, .24)], 0x7a5a40, 7)
    # 土灶、大缸
    t.box(E, (1.95, 1.0, .38), (1.0, .95, .76), MUD, taper=(.92, .92), vary=0)
    t.lathe('pot', (1.95, 1.0, .74), [(.34, 0), (.36, .06), (.30, .06), (.16, -.02), (0, -.04)], 0x2f2c2a, 10 if fine else 6)
    t.box(T, (1.95, .515, .24), (.34, .02, .30), 0x14100d, vary=0)
    for x, r in ((-.2, .36), (.62, .30)):
        t.lathe('pot', (x, 1.25, 0), [(r * .6, 0), (r, r * .9), (r * .95, r * 1.5), (r * .72, r * 1.9), (r * .8, r * 2.0)] + ([(r * .62, r * 1.95)] if fine else []), 0x7c5238, 11 if fine else 7)
    if fine:
        t.lathe(M, (-1.7, 1.3, 0), [(.20, 0), (.27, .22), (.25, .24), (.18, .04), (0, .04)], 0xa98a50, 9)
        t.rod(B, [(2.2, .25, .06), (1.6, .05, .06)], .045, (.8, .74, .66), 6)
        t.rod(B, [(2.25, .10, .06), (1.7, .22, .13)], .04, (.8, .74, .66), 6)
    return t


def awning(fine):
    """草市上的小摊：两高两矮四根竹竿撑一张席子，地上铺席摆筐。"""
    t = Thing('awning', 13)
    for x in (-1.25, 1.25):
        t.rod(T, [(x, -.95, 0), (x, -.95, 1.98)], .032, BAMBOO, 6 if fine else 3, False)
        t.rod(T, [(x, .85, 0), (x, .85, 1.55)], .032, BAMBOO, 6 if fine else 3, False)
    t.sheet(M, lambda u, v: ((u - .5) * 3.0, -1.25 + v * 2.3, 2.03 - v * .50 - .07 * np.sin(u * math.pi * 2) ** 2 - .05 * np.sin(v * math.pi)), 8 if fine else 2, 4 if fine else 1, 0xb99a60, (3, 2.3), .014)
    t.sheet(M, lambda u, v: ((u - .5) * 2.5, -.8 + v * 1.5, .02 + 0 * u), 1, 1, 0x9a8050, (2.5, 1.5), .01)
    q = np.random.default_rng(5)
    for i, (x, y) in enumerate(((-.85, -.35), (-.25, -.4), (.35, -.35), (.9, -.42), (-.55, .2), (.2, .25), (.8, .2))):
        r = q.uniform(.19, .25)
        t.lathe(M, (x, y, .02), [(r * .75, 0), (r, r * .8), (r * .92, r * .8), (r * .7, r * .5), (0, r * .55)], 0xa98a50, 9 if fine else 5)
        col = (0xb5642e, 0x6f8440, 0xcaa24a, 0x8c3a2c, 0xd8c8a0)[i % 5]
        if fine:
            for k in range(6):
                a, d = q.uniform(0, TAU), r * .62 * math.sqrt(q.random())
                t.lathe('pot', (x + math.cos(a) * d, y + math.sin(a) * d, .02 + r * .52), [(0, 0), (.05, .04), (0, .09)], col, 5)
        else:
            t.lathe('pot', (x, y, .02 + r * .5), [(r * .8, 0), (r * .5, r * .45), (0, r * .55)], col, 5)
    return t


def fence(fine):
    """北方的树枝篱笆，一段 3 米。"""
    t = Thing('fence', 14)
    q = np.random.default_rng(14)
    n = 26 if fine else 9
    for i in range(n):
        x = -1.5 + 3 * (i + .5) / n
        h = q.uniform(.85, 1.25)
        t.rod(B, [(x, q.uniform(-.03, .03), 0), (x + q.uniform(-.08, .08), q.uniform(-.05, .05), h)], [.020, .010] if fine else [.045, .03], (.86, .78, .66), 4 if fine else 3, False)
    for x in (-1.45, 0, 1.45):
        t.rod(B, [(x, 0, 0), (x, 0, 1.22)], .045, (.76, .68, .58), 6 if fine else 3)
    for z in (.35, .85):
        t.rod(B, [(-1.52, -.04, z), (0, -.05, z + .03), (1.52, -.04, z)], .022, (.80, .72, .60), 5 if fine else 3)
        if fine:
            t.rod(B, [(-1.52, .04, z + .02), (0, .05, z - .02), (1.52, .04, z + .02)], .020, (.80, .72, .60), 5)
    return t


def fence_bamboo(fine):
    """江南的竹篱，一段 3 米：竹片斜着编。"""
    t = Thing('fence-bamboo', 15)
    n = 12 if fine else 5
    for s in (1, -1):
        for i in range(-4, n):
            a = -1.5 + 3 * i / n
            x0, x1 = a, a + .95
            z0, z1 = .02, 1.12
            lo, hi = max(-1.5, min(x0, x1)), min(1.5, max(x0, x1))
            if hi - lo < .1:
                continue
            k0, k1 = (lo - x0) / (x1 - x0), (hi - x0) / (x1 - x0)
            t.box(T, *(lambda p, q_: ((p + q_) / 2, (float(np.linalg.norm(q_ - p)), .012, .035 if fine else .07)))(np.array((s * lo, s * .012, z0 + (z1 - z0) * k0)), np.array((s * hi, s * .012, z0 + (z1 - z0) * k1))), BAMBOO, rot('y', -s * math.atan2(z1 - z0, x1 - x0)))
    for x in (-1.46, 0, 1.46):
        t.rod(T, [(x, 0, 0), (x, 0, 1.24)], .035, 0x8f8a4a, 6 if fine else 3)
    for z in (.12, 1.08):
        t.rod(T, [(-1.52, -.03, z), (1.52, -.03, z)], .022, BAMBOO, 5 if fine else 3)
    return t


def wicket(fine):
    """篱门：两根木柱架横木，草盖小顶，竹编门扇半开。"""
    t = Thing('wicket', 16)
    for s in (1, -1):
        t.rod(B, [(s * 1.75, 0, 0), (s * 1.75, 0, 3.25)], [.13, .11], (.82, .74, .64), 9 if fine else 5)
    for z in (2.75, 3.12):
        t.rod(B, [(-2.15, 0, z), (2.15, 0, z)], .075, (.80, .72, .62), 7 if fine else 4)
    straw(t, 4.9, 1.5, 3.12, .55, 0, .18, fine, 16, .03)
    for s in (1, -1):
        c, k = math.cos(.95), math.sin(.95)
        turn = rot('z', s * -.95)
        t.move((s * 1.62, 0, 0), turn)
        w = 1.5
        for x in (0, -s * w):
            t.rod(T, [(x, 0, .12), (x, 0, 2.1)], .035, BAMBOO, 6 if fine else 3)
        for z in (.2, 1.1, 2.0):
            t.rod(T, [(0, 0, z), (-s * w, 0, z)], .03, BAMBOO, 5 if fine else 3)
        n = 13 if fine else 6
        for i in range(n):
            t.box(T, (-s * w * (i + .5) / n, 0, 1.08), (w / n * .72, .014, 1.86), 0xb59c60, vary=.14)
        t.move()
    return t


def pump(fine):
    """翻车（龙骨水车）：一条长木槽斜伸进水里，人在架子上踩，木板一节节把水刮上来。水在 -y 那头。"""
    t = Thing('pump', 17)
    a, b = np.array((0, -3.0, -.12)), np.array((0, 1.0, 1.05))
    way = (b - a) / np.linalg.norm(b - a)
    up = np.array((0, -way[2], way[1]))
    for s in (1, -1):
        t.beam(T, a + (s * .17, 0, 0) + up * .10, b + (s * .17, 0, 0) + up * .10, .03, .26, POLE, (1, 0, 0))
    t.beam(T, a, b, .34, .03, WOOD, (0, 0, 1))
    n = 13 if fine else 7
    for i in range(n):
        p = a + (b - a) * (i + .5) / n
        t.box(T, p + up * .13, (.28, .025, .18), WOOD, frame(up, (1, 0, 0)) @ np.eye(3) if False else rot('x', math.atan2(way[2], way[1])))
        t.box(T, p + up * .34, (.28, .025, .16), WOOD, rot('x', math.atan2(way[2], way[1])))
    t.beam(T, a + up * .27, b + up * .27, .05, .04, OLD, (0, 0, 1))
    t.rod(T, [(-1.15, 1.05, 1.18), (1.15, 1.05, 1.18)], .075, WOOD, 8 if fine else 4)  # 大轴和脚踏
    for x in (-.85, -.5, .5, .85):
        for k in range(4 if fine else 2):
            q = k * math.pi / (2 if fine else 1) + x
            t.rod(T, [(x, 1.05, 1.18), (x, 1.05 + math.cos(q) * .30, 1.18 + math.sin(q) * .30)], .028, POLE, 5 if fine else 3)
            if fine:
                t.lathe(T, (x, 1.05 + math.cos(q) * .30, 1.14 + math.sin(q) * .30), [(0, 0), (.06, .04), (0, .08)], POLE, 5)
    for s in (1, -1):
        for y in (.75, 1.35):
            t.rod(B, [(s * 1.2, y, 0), (s * 1.2, 1.05, 1.18), (s * 1.2, 1.05 + (y - 1.05) * .4, 2.05)], .05, (.82, .74, .64), 6 if fine else 3)
    t.rod(B, [(-1.4, .98, 2.05), (1.4, .98, 2.05)], .045, (.82, .74, .64), 6 if fine else 3)
    t.box(T, (0, 1.75, .35), (2.0, .35, .06), POLE)
    for s in (1, -1):
        t.box(T, (s * .85, 1.75, .17), (.08, .3, .34), WOOD)
    return t


def roller(fine):
    """石碾：圆石盘上立一个石磙，中间一根轴，推着转。"""
    t = Thing('roller', 18)
    n = 20 if fine else 10
    t.lathe(S, (0, 0, 0), [(1.12, 0), (1.10, .42), (1.18, .44), (1.18, .60), (1.13, .63), (0, .63)], 0xc4bcaa, n, 30)
    t.move((.60, 0, .95), rot('y', math.pi / 2))
    t.lathe(S, (0, 0, -.36), [(0, 0), (.31, 0), (.33, .03), (.33, .69), (.31, .72), (0, .72)], 0xb9b1a0, 18 if fine else 8, 30)
    t.move()
    t.rod(T, [(0, 0, .55), (0, 0, 1.45)], .06, WOOD, 8 if fine else 4)
    for s in (1, -1):
        t.beam(T, (-.12, s * .42, .95), (1.95, s * .42, .95), .08, .08, POLE)
    for x in (-.08, 1.12):
        t.beam(T, (x, -.46, .95), (x, .46, .95), .08, .08, POLE)
    t.rod(T, [(.1, 0, .95), (1.1, 0, .95)], .035, 0x4a443c, 6 if fine else 3)
    if fine:
        q = np.random.default_rng(3)
        for _ in range(26):
            a, r = q.uniform(0, TAU), q.uniform(.25, 1.0)
            t.box(H, (math.cos(a) * r, math.sin(a) * r, .64), (.16, .05, .012), 0xd8b45c, rot('z', q.uniform(0, 3)))
    return t


def sweep(fine):
    """桔槔：井边立一根杈木，架一根长杆，一头坠石头，一头吊水桶。"""
    t = Thing('sweep', 19)
    n = 14 if fine else 7
    t.lathe(S, (0, 0, 0), [(.68, 0), (.66, .46), (.60, .50), (.44, .50), (.42, .1), (0, .1)], 0xb8b0a0, n, 35)
    t.lathe(T, (0, 0, .11), [(.42, 0), (0, .01)], 0x0f1416, n)
    t.rod(B, [(0, 2.0, 0), (.02, 2.0, 1.6), (0, 2.0, 2.5)], [.12, .10, .09], (.84, .76, .66), 9 if fine else 4)
    for s in (1, -1):
        t.rod(B, [(0, 2.0, 2.4), (s * .16, 2.0, 2.85)], .055, (.84, .76, .66), 6 if fine else 3)
    p, q = np.array((0, -.02, 3.55)), np.array((0, 3.7, 1.75))
    t.rod(B, [tuple(p), (0, 2.0, 2.60), tuple(q)], [.035, .06, .075], (.88, .80, .68), 7 if fine else 4)
    t.rod(T, [tuple(p), (0, 0, 1.2)], .012 if fine else .02, ROPE, 4 if fine else 3, False)
    t.lathe(T, (0, 0, .86), [(.13, 0), (.17, .30), (.155, .30), (.12, .03), (0, .03)], POLE, 12 if fine else 6)
    t.lathe(S, tuple(q - (0, 0, .42)), [(0, 0), (.20, .06), (.24, .22), (.16, .38), (0, .42)], 0xa39b8c, 8 if fine else 5)
    if fine:
        t.rod(T, [(-.16, 0, 1.16), (0, 0, 1.36), (.16, 0, 1.16)], .012, OLD, 5)
        for k in (0, .2):
            t.rod(T, [(-.1, 3.7, 1.55 + k), (.1, 3.7, 1.55 + k)], .022, ROPE, 4)
    return t


def scarecrow(fine):
    """稻草人：十字木架披件破衣，戴顶草帽。"""
    t = Thing('scarecrow', 20)
    t.rod(T, [(0, 0, 0), (0, 0, 1.75)], .028, POLE, 5 if fine else 3)
    t.rod(T, [(-.72, 0, 1.32), (.72, 0, 1.32)], .024, POLE, 5 if fine else 3)
    n, m = (18, 6) if fine else (6, 1)
    t.sheet('cloth', lambda u, v: (np.cos(u * TAU) * (.13 + .17 * v + .03 * np.sin(u * 25) * v), np.sin(u * TAU) * (.09 + .13 * v + .02 * np.sin(u * 25) * v), 1.40 - .85 * v - .06 * v * np.sin(u * 19)), n, m, 0x6f6a58, (1.6, .9), .003)
    for s in (1, -1):
        t.sheet('cloth', lambda u, v: (s * (.10 + .50 * v), np.cos(u * TAU) * (.07 + .04 * v), 1.33 + np.sin(u * TAU) * (.07 + .04 * v) - .05 * v), 8 if fine else 4, 2 if fine else 1, 0x77705c, (.5, .5), .003)
        if fine:
            q = np.random.default_rng(8)
            for _ in range(10):
                t.rod(H, [(s * .60, 0, 1.28), (s * .78, q.uniform(-.08, .08), 1.28 + q.uniform(-.10, .10))], [.008, .003], STRAW, 3, False)
    t.lathe(H, (0, 0, 1.44), [(.05, 0), (.12, .07), (.13, .17), (.07, .26), (0, .28)], STRAW, 9 if fine else 5)
    t.lathe(M, (0, 0, 1.60), [(.30, 0), (.13, .06), (.09, .17), (0, .20)], 0xc0a060, 14 if fine else 6)
    return t


def mound(name, r, h, fine, stone_=False):
    """坟茔：一座土堆，长着草。年头久了，顶上圆了，坡脚摊开和地面接上，坡上有雨水冲的浅沟。"""
    t = Thing(name, 21)
    n, m = (36, 11) if fine else (14, 5)
    wob = np.random.default_rng(21).uniform(0, 6, 4)

    def fn(u, v):
        a, s = u * TAU, 1 - v
        out = r * 1.14 * s * (1 + .06 * np.sin(a * 2 + wob[0]) + .035 * np.sin(a * 5 + wob[1]) * s)
        lump = .05 * np.sin(a * 3 + wob[2] + s * 4) * np.sin(s * math.pi) + .03 * np.sin(a * 9 + wob[3] + s * 3) * np.sin(s * math.pi) ** 2
        z = h * (np.cos(s * math.pi / 2) ** 1.25 + lump * (1 if fine else .6)) - .05 * s
        return np.cos(a) * out, np.sin(a) * out, z
    t.sheet('hill', fn, n, m, (1, 1, 1), (1, 1), 0, 180)
    return t


def stele(fine):
    """墓碑：石座上立一块圆头碑。字迹看不清了，不写字。"""
    t = Thing('stele', 22)
    t.box(S, (0, 0, .14), (.95, .52, .28), 0xb9b1a2, bevel=.03 if fine else 0)
    w, d, h = .62, .17, 1.15
    n = 10 if fine else 4
    prof = [(-w / 2, .28), (w / 2, .28), (w / 2, .28 + h)] + [(math.cos(a) * w / 2, .28 + h + math.sin(a) * w * .34) for a in np.linspace(0, math.pi, n + 1)[1:-1]] + [(-w / 2, .28 + h)]
    k = len(prof)
    P = [(x, -d / 2, z) for x, z in prof] + [(x, d / 2, z) for x, z in prof]
    tri = [(0, i, i + 1) for i in range(1, k - 1)] + [(k, k + i + 1, k + i) for i in range(1, k - 1)]
    for i in range(k):
        j = (i + 1) % k
        tri += [(i, k + i, k + j), (i, k + j, j)]
    t.raw(S, P, tri, [(p[0], p[2]) for p in P], hexed(0xaaa294), 30)
    if fine:
        t.box(S, (0, -d / 2 - .002, .28 + h * .52), (w * .72, .012, h * .82), 0x9a9284, vary=0)
        t.box(S, (0, -.62, .10), (.7, .34, .20), 0xb3ab9c, bevel=.03)
        t.lathe('pot', (0, -.62, .20), [(.07, 0), (.09, .05), (.08, .11), (.065, .11), (.05, .04), (0, .04)], 0x6f6a60, 10)
    return t


def stele_big(fine):
    """大墓前的碑：龟座、螭首（只做出大样）。"""
    t = Thing('stele-big', 23)
    n = 16 if fine else 8
    t.box(S, (0, 0, .12), (1.7, 2.5, .24), 0xb9b1a2, bevel=.03 if fine else 0)
    dome = lambda u, v: (np.cos(u * TAU) * .72 * (1 - v) ** .5, .05 + np.sin(u * TAU) * .98 * (1 - v) ** .5, .30 + .46 * np.sin(v * math.pi / 2))
    t.sheet('tint', dome, n, 4 if fine else 2, 0xaea697, (3, 1), 0, 45)
    t.rod('tint', [(0, -.85, .42), (0, -1.15, .58), (0, -1.38, .62)], [.20, .17, .13], 0xaea697, 6 if fine else 5)
    for a in (1, -1):
        for b in (1, -1):
            t.rod('tint', [(a * .48, b * .62, .36), (a * .80, b * .80, .28)], [.15, .11], 0xaea697, 5 if fine else 4)
    t.box('tint', (0, .05, 1.75), (.95, .28, 2.1), 0xa8a092, bevel=.02 if fine else 0)
    t.box('tint', (0, .05, 3.05), (1.06, .36, .55), 0xa39b8d, bevel=.10 if fine else 0)
    if fine:
        t.box('tint', (0, -.10, 1.75), (.74, .012, 1.8), 0x989082, vary=0)
        for s in (1, -1):
            t.rod('tint', [(s * .50, .05, 2.82), (s * .56, .05, 3.15), (s * .30, .05, 3.40), (0, .05, 3.36)], [.07, .10, .09, .07], 0xa39b8d, 7, fine=3)
    return t


def shrine(fine):
    """土地庙：路口的一间小庙，半人多高，砖墙瓦顶，前面一块石供台。"""
    t = Thing('shrine', 24)
    w, d, h = 1.35, 1.15, 1.35
    t.box(S, (0, 0, .15), (w + .6, d + .7, .30), 0xbab2a2, bevel=.03 if fine else 0)
    t.box('white', (0, d / 2 - .08, .3 + h / 2), (w, .16, h), 0xe8dcc4, vary=0)
    for s in (1, -1):
        t.box('white', (s * (w / 2 - .08), 0, .3 + h / 2), (.16, d, h), 0xe8dcc4, vary=0)
        t.box('white', (s * (w / 2 - .20), -d / 2 + .08, .3 + h / 2), (.24, .16, h), 0xe8dcc4, vary=0)
    t.box(T, (0, -d / 2 + .08, .3 + h - .12), (w - .3, .17, .24), 0x7a3528, vary=0)
    t.box(T, (0, d / 2 - .20, .3 + h * .42), (w - .32, .04, h * .8), 0x3a2018, vary=0)
    if fine:
        t.box(S, (0, d / 2 - .38, .45), (.8, .32, .30), 0xb0a898, bevel=.02)
        for s in (1, -1):  # 土地公、土地婆，只是两个坐像的大样
            t.lathe('pot', (s * .18, d / 2 - .38, .60), [(.12, 0), (.13, .10), (.09, .22), (.05, .26)], (0xa8442e, 0x4f6f8a)[s > 0], 7)
            t.lathe('pot', (s * .18, d / 2 - .38, .85), [(0, 0), (.05, .02), (.055, .06), (.04, .11), (0, .13)], 0xd8b48c, 6)
        t.lathe('pot', (0, -d / 2 - .20, .30), [(.10, 0), (.13, .08), (.12, .14), (.10, .14), (.08, .06), (0, .06)], 0x6f6a60, 8)
        for x in (-.02, .02, .05):
            t.rod(T, [(x, -d / 2 - .20, .36), (x * 1.6, -d / 2 - .20, .62)], .005, 0x8c2f22, 4)
        t.box('cloth', (0, -d / 2 - .02, .3 + h + .02), (.62, .02, .22), 0xa8382c, vary=0)
    z, rise, L, D = .3 + h, .55, w + .5, d + .6
    for f in (1, -1):
        t.sheet('tile', lambda u, v: ((u - .5) * f * L, -f * D / 2 * (1 - v), z + rise * (v * .7 + v * v * .3) + .05), 6 if fine else 1, 3 if fine else 1, (1, 1, 1), (L / 2.4, D / 4.8), 0, 60)
        t.sheet(T, lambda u, v: ((u - .5) * -f * L, -f * D / 2 * (1 - v), z + rise * v - .03), 1, 1, 0x3c2c20, (L, D / 2), 0, 0)
        t.box('ridge', (0, -f * D / 2, z + .01), (L, .05, .09), 0x565d5f, vary=0)
        P = [(f * (w / 2), -d / 2, z), (f * (w / 2), d / 2, z), (f * (w / 2), 0, z + rise * .9)]
        t.raw('white', P, [(0, 1, 2)] if f > 0 else [(0, 2, 1)], [(p[1], p[2]) for p in P], hexed(0xe8dcc4), 0)
    t.rod('ridge', [(-L / 2 - .05, 0, z + rise + .16), (-L / 4, 0, z + rise + .08), (L / 4, 0, z + rise + .08), (L / 2 + .05, 0, z + rise + .16)], .07, 0x565d5f, 7 if fine else 4, vary=0)
    return t


def altar(fine):
    """里社：村口祭土神的小土坛，坛上立一块石（唐以前还没有土地庙这种小屋）。"""
    t = Thing('altar', 25)
    t.box(E, (0, 0, .22), (2.7, 2.7, .5), MUD, taper=(.9, .9), vary=0)
    t.box(E, (0, 0, .60), (1.6, 1.6, .36), MUD, taper=(.88, .88), vary=0)
    t.box(S, (0, 0, 1.18), (.42, .34, .95), 0xb0a898, bevel=.05 if fine else 0, taper=(.8, .8))
    if fine:
        for s in (1, -1):
            t.lathe('pot', (s * .40, -.45, .78), [(.05, 0), (.11, .06), (.12, .12), (.10, .12), (.07, .05), (0, .05)], 0x7a6a56, 10)
        t.box(E, (0, -1.45, .10), (1.0, .4, .22), MUD, vary=0)
    return t


def milepost(fine):
    """里堠：路边记里程的土墩，上面立一块牌。"""
    t = Thing('milepost', 26)
    t.box(E, (0, 0, 1.05), (3.0, 3.0, 2.2), MUD, taper=(.56, .56), vary=0)
    t.box(S, (0, 0, .10), (3.3, 3.3, .22), 0xb8b0a0, bevel=.03 if fine else 0)
    t.box(S, (0, 0, 2.95), (.78, .22, 1.7), 0xb4ac9d, bevel=.03 if fine else 0)
    if fine:
        t.box(S, (0, -.112, 3.0), (.58, .012, 1.4), 0x9c9486, vary=0)
        t.box(S, (0, 0, 2.18), (1.1, .55, .18), 0xb8b0a0, bevel=.02)
    return t


def jetty(fine):
    """渡口木栈：木桩上铺板，伸到水上。岸在 +y，水在 -y。"""
    t = Thing('jetty', 27)
    L, w = 8.4, 2.2
    n = 22 if fine else 6
    q = np.random.default_rng(27)
    for i in range(n):
        y = 1.2 - L * (i + .5) / n
        t.box(T, (q.uniform(-.04, .04) if fine else 0, y, .42 + (q.uniform(-.008, .008) if fine else 0)), (w + (q.uniform(-.06, .1) if fine else 0), L / n * (.93 if fine else 1.), .06), 0x8a7355, vary=.14)
    for s in (1, -1):
        t.beam(T, (s * (w / 2 - .18), 1.2, .33), (s * (w / 2 - .18), 1.2 - L, .33), .14, .12, OLD)
        for y in (-.6, -2.6, -4.6, -6.8):
            tall = 1.25 if y == -6.8 or y == -2.6 else .42
            t.rod(B, [(s * (w / 2 + .02), y, -.9), (s * (w / 2 + .02), y, tall)], .10, (.72, .64, .56), 8 if fine else 4)
            if fine and tall > 1:
                t.rod(T, [(s * (w / 2 + .02) + math.cos(a) * .115, y + math.sin(a) * .115, .98 + a * .012) for a in np.linspace(0, 12, 12)], .016, ROPE, 3)
    t.box(T, (0, 1.35, .20), (w - .2, .5, .10), 0x8a7355)
    return t


def net(fine):
    """河边晾渔网：两根杈木架一根竹竿，网搭在上面。"""
    t = Thing('net', 28)
    for s in (1, -1):
        for f in (1, -1):
            t.rod(T, [(s * 1.6, f * .55, 0), (s * 1.6, -f * .10, 1.95)], .035, POLE, 6 if fine else 3)
    t.rod(T, [(-2.0, 0, 1.75), (2.0, 0, 1.75)], .035, BAMBOO, 6 if fine else 3)
    n, m = (18, 7) if fine else (4, 2)
    P, tri, uv = [], [], []
    fn = lambda i, j: (-1.7 + 3.4 * i / n, (.05 + .30 * abs(j / m * 2 - 1)) * (1 if j > m / 2 else -1), 1.78 - 1.35 * abs(j / m * 2 - 1) - .12 * math.sin(i / n * math.pi) * abs(j / m * 2 - 1))
    if fine:  # 一条条细网线
        for i in range(n):
            for j in range(m):
                a, b, c = np.array(fn(i, j)), np.array(fn(i + 1, j + 1)), np.array(fn(i + 1, j))
                d = np.array(fn(i, j + 1))
                for p, q_ in ((a, b), (c, d)):
                    k = len(P)
                    side = np.array((0, 0, .012))
                    P += [p - side, q_ - side, q_ + side, p + side]
                    uv += [(0, 0), (1, 0), (1, .02), (0, .02)]
                    tri += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
        t.raw('cloth', P, tri, uv, hexed(0x8a7f62), 0)
    else:
        for s in (1, -1):
            t.sheet('cloth', lambda u, v: ((u - .5) * 3.2, s * (.05 + .28 * v), 1.76 - v * .5), 2, 1, hexed(0x8a7f62) * .8, (3, .5))
    return t


def hitch(fine):
    """拴牲口的横木，下面一只石槽。"""
    t = Thing('hitch', 29)
    for x in (-1.5, 1.5):
        t.rod(B, [(x, 0, 0), (x, 0, 1.15)], .075, (.80, .72, .62), 8 if fine else 4)
    t.rod(B, [(-1.7, 0, 1.02), (1.7, 0, 1.02)], .055, (.84, .76, .66), 7 if fine else 4)
    w, d, h = 1.9, .52, .46
    for s in (1, -1):
        t.box(S, (0, .55 + s * (d / 2 - .05), h / 2), (w, .10, h), 0xb2aa9a, vary=.02)
        t.box(S, (s * (w / 2 - .05), .55, h / 2), (.10, d - .2, h), 0xb2aa9a, vary=.02)
    t.box(H, (0, .55, h * .62), (w - .2, d - .2, .08), 0xcdb070, vary=0)
    if fine:
        for x in (-.8, .5):
            t.rod(T, [(x + math.cos(a) * .07, math.sin(a) * .07, 1.02 + a * .01) for a in np.linspace(-6, 6, 16)], .012, ROPE, 4)
            t.rod(T, [(x, -.07, 1.0), (x + .05, -.08, .5)], .011, ROPE, 4)
    return t


# ---------- 会长的 ----------
def bamboo(name, seed, culms, high):
    """一丛竹：竿子成簇，上半截挂着一层层竹叶。"""
    t = Tree(name, seed, (0, 0, high * .62), 'strand')
    r = t.r
    rough = Thing(name)
    for i in range(culms):
        a, d = r.uniform(0, TAU), .95 * math.sqrt(r.random())
        x, y = math.cos(a) * d, math.sin(a) * d
        h = high * r.uniform(.72, 1.05)
        out = r.uniform(.10, .34) * h * .5
        pts = [(x, y, -.05), (x * 1.15, y * 1.15, h * .4), (x + math.cos(a) * out * .45, y + math.sin(a) * out * .45, h * .78), (x + math.cos(a) * out * 1.1, y + math.sin(a) * out * 1.1, h)]
        col = hexed((0x7c8f46, 0x8a9a50, 0x9a9a56)[i % 3])
        t.rod(T, pts, [.036, .032, .020, .006], col, 5, False)
        if i % 2 == 0:
            rough.rod(T, [pts[0], pts[2], pts[3]], [.045, .03, .01], col, 3, False)
        P = np.array(pts)
        for k in range(8):
            v = .34 + .66 * (k + r.random()) / 8
            q = P[1] + (P[2] - P[1]) * min(1, (v - .34) / .44) if v < .78 else P[2] + (P[3] - P[2]) * (v - .78) / .22
            b = r.uniform(0, TAU)
            way = np.array((math.cos(b), math.sin(b), 0))
            long = r.uniform(.8, 1.35)
            down = unit(way * r.uniform(.5, 1.1) + (0, 0, -r.uniform(.25, .8)))
            right = unit(np.cross(down, (0, 0, 1)) + r.normal(0, .3, 3))
            lane, s0 = int(r.integers(3)) * .25, r.uniform(.0, .55)
            t.card(q + down * long, right, -down, .62, long, (lane, s0, lane + .5, s0 + .36), float(np.clip(.52 + v * .42 + r.uniform(-.1, .1), .3, 1)), (.5, .1), lift=.8)
    t.shade(.6, 12, True, .8, .4)
    near, far_ = Thing(name), Thing(name)
    near.bits = {T: t.bits[T], 'strand': [t.leaves()]}
    far_.bits = {T: rough.bits[T], 'strand': [t.leaves(.34, 1.65)]}
    return near, far_


def mulberry(name, seed):
    """桑：每年剪枝，矮矮的一截粗干，顶上攥成拳头，发一蓬直枝。"""
    t = Tree(name, seed, (0, 0, 1.75), 'leaf')
    r = t.r
    t.trunk([(0, 0, -.1), (.05, .03, .5), (.02, .06, .95)], [.15, .13, .14], 8, .5, .10)
    t.main = 1
    for i in range(4):
        a = i / 4 * TAU + r.uniform(-.3, .3)
        pts, w = t.limb((.02, .06, .90), (math.cos(a), math.sin(a), 1.0), .65, .075, (0, 0, .4), 5, 3, .8)
        t.main += 1
        for j in range(5):
            b = a + r.uniform(-1, 1)
            p2, w2 = t.limb(pts[-1], (math.cos(b) * .5, math.sin(b) * .5, 1), r.uniform(.8, 1.35), .018, (0, 0, .2), 3, 2, .4)
            for q in (.45, .8, 1.05):
                at = pts[-1] + (p2[-1] - pts[-1]) * q
                face = unit(r.normal(0, 1, 3) + (0, 0, .5))
                right = unit(np.cross(face, r.normal(0, 1, 3)))
                up = np.cross(right, face)
                s = r.uniform(.55, .85)
                k = int(r.integers(4))
                u, v = k % 2 * .5, k // 2 * .5
                t.card(at - up * s / 2, right, up, s, s, (u + .01, v + .01, u + .49, v + .49), float(np.clip(.55 + q * .35 + r.uniform(-.08, .08), .3, 1)), (.25, .5))
    t.shade(.6, 14, True, .8, .4)
    near, far_ = Thing(name), Thing(name)
    near.bits = {B: t.bits[B], 'leaf': [t.leaves()]}
    thick = Thing(name)
    thick.rod(B, [(0, 0, -.1), (.02, .06, .95)], [.16, .13], (.8, .74, .66), 5, False)
    for i in range(3):
        a = i / 3 * TAU + .4
        thick.rod(B, [(.02, .06, .85), (math.cos(a) * .5, math.sin(a) * .5, 1.75)], [.085, .035], (.76, .70, .62), 3, False)
    far_.bits = {B: thick.bits[B], 'leaf': [t.leaves(.5, 1.42)]}
    return near, far_


class Green(Thing):
    """草叶一类：color 是（深浅、飘多少、嫩还是黄），见 walk-trees.ts 的 blade。"""

    def blades(self, spots, high, lean, wide, tone, seg=2, base=.42):
        P, N, uv, C = [], [], [], []
        for x, y, z in spots:
            a = self.r.uniform(0, TAU)
            c, s = math.cos(a), math.sin(a)
            h = high * self.r.uniform(.75, 1.15)
            k = h * lean * self.r.uniform(.5, 1.4)
            b = float(np.clip(tone + self.r.uniform(-.10, .10), 0, 1))
            w = wide * self.r.uniform(.8, 1.25)
            pts = [(x + c * k * q * q, y + s * k * q * q, z + h * q * (1 - .18 * q * lean * 2), w * (1 - q ** 2.2), q) for q in np.linspace(0, 1, seg + 1)]
            for i in range(seg):
                (x0, y0, z0, w0, q0), (x1, y1, z1, w1, q1) = pts[i], pts[i + 1]
                quad = [(x0 - s * w0, y0 + c * w0, z0), (x0 + s * w0, y0 - c * w0, z0), (x1 + s * w1, y1 - c * w1, z1), (x1 - s * w1, y1 + c * w1, z1)]
                for ids in ((0, 1, 2), (0, 2, 3)) if i < seg - 1 else ((0, 1, 2),):
                    for j in ids:
                        P.append(quad[j])
                        N.append((c * .3, s * .3, 1))
                        uv.append((0, 0))
                        C.append((base + .62 * (q0 if j < 2 else q1), (q0 if j < 2 else q1) * .6, b))
        self.bits.setdefault('blade', []).append((np.array(P, float), unit(N), np.array(uv, float), np.array(C, float)))

    def row(self, x0, x1, y, z, high, tone, bright, wide=.62, tall=.34):
        """一垄苗的立面：把柳条那张图倒过来，就是一排直立的秆叶。"""
        n = (x1 - x0) / wide
        off = self.r.uniform(0, 1)
        P = [(x0, y, z), (x1, y, z), (x1, y, z + high), (x0, y, z + high)]
        uv = [(off, .9), (off + n, .9), (off + n, .9 - tall), (off, .9 - tall)]
        C = [(bright * .55, 0, tone), (bright * .55, 0, tone), (bright, .16, tone), (bright, .16, tone)]
        for ids in ((0, 1, 2), (0, 2, 3)):
            self.bits.setdefault('strand', []).append((np.array([P[i] for i in ids], float), np.tile((0, -.35, .94), (3, 1)), np.array([uv[i] for i in ids], float), np.array([C[i] for i in ids], float)))

    def side(self, y0, y1, x, z, high, tone, bright, wide=.62, tall=.34):
        n = (y1 - y0) / wide
        P = [(x, y0, z), (x, y1, z), (x, y1, z + high), (x, y0, z + high)]
        uv = [(0, .9), (n, .9), (n, .9 - tall), (0, .9 - tall)]
        C = [(bright * .55, 0, tone), (bright * .55, 0, tone), (bright, .16, tone), (bright, .16, tone)]
        for ids in ((0, 1, 2), (0, 2, 3)):
            self.bits.setdefault('strand', []).append((np.array([P[i] for i in ids], float), np.tile((0, -.35, .94), (3, 1)), np.array([uv[i] for i in ids], float), np.array([C[i] for i in ids], float)))

    def hump(self, y, w, h, tone, bright, half=6., n=3, paint_='blade', soil=(.80, .76, .72)):
        """一垄：矮矮的一条脊，天上看就是一道道的绿。"""
        for i in range(n):
            a, b = -half + half * 2 * i / n, -half + half * 2 * (i + 1) / n
            ha, hb = (h * (1 + .22 * math.sin(k * 2.1 + y * 3)) if 0 < k < n else h for k in (i, i + 1))
            for s in (1, -1):
                P = [(a, y - s * w / 2, 0), (b, y - s * w / 2, 0), (b, y, hb), (a, y, ha)]
                if s < 0:
                    P = [P[1], P[0], P[3], P[2]]
                col = [(bright * .5, 0, tone), (bright * .5, 0, tone), (bright, 0, tone), (bright, 0, tone)] if paint_ == 'blade' else [np.array(soil) * k for k in (.66, .66, 1., 1.)]
                for ids in ((0, 1, 2), (0, 2, 3)):
                    self.bits.setdefault(paint_, []).append((np.array([P[i] for i in ids], float), np.tile(unit(np.array((0, -s * .6, 1.))), (3, 1)), np.zeros((3, 2)), np.array([col[i] for i in ids], float)))


def rows(n=8, half=6.):
    return [-half + half * 2 * (i + .5) / n for i in range(n)]


def acre(name, seed, h, tone, bright, cards=True, w=1.36, side=0):
    """一亩庄稼的省面样子，12 米见方，八垄。"""
    t = Green(name, seed)
    for i, y in enumerate(rows()):
        if cards:  # 垄是土的，苗长在垄上；垄沟露一条黑一些的湿土
            k = 1 + .07 * math.sin(i * 2.7 + seed)
            t.hump(y, w, .13, 0, 0, n=3, paint_='ground', soil=(.60 * k, .55 * k, .47 * k))
        else:
            t.hump(y, w, h * .62, tone, bright * .82 * (1 + .08 * (i % 3)), n=2)
        if cards:
            for k in (-.24, .20):
                t.row(-6, 6, y + k, .02, h * (1.12 + k * .5), tone, bright * (1 + k * .4), .36)
    for i in range(side if cards else 0):
        t.side(-6, 6, -5 + i * 5, .02, h * 1.02, tone, bright * .92)
    return t


def beds():
    """菜畦：矮矮的土垄，垄上两行菜。"""
    t = Green('acre-veg', 44)
    for i, y in enumerate(rows()):
        t.hump(y, 1.05, .12, 0, 0, n=1, paint_='ground')
        for k in (-.20, .18):
            t.row(-6, 6, y + k, .06, .27, (.12, .35, .22)[i % 3], 1.0 + k * .4, .42)
    return t


def fallow():
    """翻过的地：一垄垄土。"""
    t = Green('acre-fallow', 40)
    for y in rows():
        t.hump(y, 1.25, .15, 0, 0, n=2, paint_='ground')
    return t


def crop(name, seed, high, tone, count, lean=.45, wide=.012):
    """走近了才长出来的苗，6 米见方，四垄，和 acre 的垄对齐。"""
    t = Green(name, seed)
    for y in rows(4, 3.):
        spots = []
        for i in range(count):
            x = -3 + 6 * (i + t.r.random()) / count
            for _ in range(3):
                spots.append((x + t.r.normal(0, .05), y + t.r.normal(0, .13), .02))
        t.blades(spots, high, lean, wide, tone, 2)
    return t


def ears(t, high, count):
    """穗子。"""
    for y in rows(4, 3.):
        for i in range(count):
            x = -3 + 6 * (i + t.r.random()) / count
            a, k = t.r.uniform(0, TAU), high * t.r.uniform(.88, 1.12)
            y1 = y + t.r.normal(0, .16)
            p, lean = np.array((x, y1, k)), np.array((math.cos(a), math.sin(a), 0)) * .035
            for q in (0, 1.57):
                s = np.array((math.cos(q + a), math.sin(q + a), 0)) * .013
                pts = [p, p + s + lean * .4 + (0, 0, .045), p + lean + (0, 0, .13), p - s + lean * .4 + (0, 0, .045)]
                for ids in ((0, 1, 2), (0, 2, 3)):
                    t.bits.setdefault('blade', []).append((np.array([pts[m] for m in ids]), np.tile((0, 0, 1.), (3, 1)), np.zeros((3, 2)), np.tile((1., .35, 1.), (3, 1))))
    return t


def veg():
    """菜地：一棵棵矮菜。"""
    t = Green('crop-veg', 45)
    for y in rows(4, 3.):
        for i in range(13):
            x = -3 + 6 * (i + .5) / 13 + t.r.normal(0, .04)
            y1 = y + t.r.normal(0, .05)
            tone = t.r.choice((.05, .3, .5))
            for k in range(6):
                a = k / 6 * TAU + t.r.uniform(-.3, .3)
                c, s = math.cos(a), math.sin(a)
                long, w = t.r.uniform(.20, .32), .085
                P = np.array([(x, y1, .09), (x + c * long * .55 - s * w, y1 + s * long * .55 + c * w, .25), (x + c * long, y1 + s * long, .27), (x + c * long * .55 + s * w, y1 + s * long * .55 - c * w, .25)])
                for ids in ((0, 1, 2), (0, 2, 3)):
                    t.bits.setdefault('blade', []).append((P[list(ids)], np.tile(unit(np.array((c * .4, s * .4, 1.))), (3, 1)), np.zeros((3, 2)), np.array([(.55 + .7 * (j > 0), .05 * j, tone) for j in ids])))
    return t


def rice(name, seed, half, step_, per):
    """秧田：一撮一撮插成行。"""
    t = Green(name, seed)
    n = int(half * 2 / step_)
    spots = []
    for i in range(n):
        for j in range(n):
            x, y = -half + (i + .5) * step_ + t.r.normal(0, .02), -half + (j + .5) * step_ + t.r.normal(0, .02)
            spots += [(x + t.r.normal(0, .018), y + t.r.normal(0, .018), 0.) for _ in range(per)]
    t.blades(spots, .34, .5, .014, .35, 2, .62)
    return t


def melon():
    """瓜地：瓜蔓贴着地爬，叶子底下结着甜瓜。"""
    t, lf = Tree('crop-melon', 46, (0, 0, -1.), 'leaf'), None
    r = t.r
    for _ in range(74):
        x, y = r.uniform(-2.8, 2.8), r.uniform(-2.8, 2.8)
        a = r.uniform(0, TAU)
        k = int(r.integers(4))
        u, v = k % 2 * .5, k // 2 * .5
        s = r.uniform(.75, 1.1)
        right = np.array((math.cos(a), math.sin(a), r.uniform(-.12, .12)))
        up = np.array((-math.sin(a), math.cos(a), r.uniform(-.12, .12)))
        t.card(np.array((x, y, r.uniform(.07, .17))) - up * s / 2, right, up, s, s, (u + .01, v + .01, u + .49, v + .49), r.uniform(.72, .98), (.02, .02))
    out = Thing('crop-melon', 47)
    for _ in range(14):
        x, y, s = r.uniform(-2.7, 2.7), r.uniform(-2.7, 2.7), r.uniform(.10, .15)
        out.lathe('pot', (x, y, .0), [(0, 0), (s, s * .8), (s * .75, s * 1.7), (0, s * 2)], (0xd8c65a, 0xb9c06a, 0xe0d9a0)[int(r.integers(3))], 7)
    out.bits['leaf'] = [t.leaves()]
    rough = Thing('acre-melon', 48)
    P = []
    big = Tree('acre-melon', 49, (0, 0, -1.), 'leaf')
    for i in range(6):
        for j in range(6):
            k = int(big.r.integers(4))
            u, v = k % 2 * .5, k // 2 * .5
            a = big.r.uniform(0, TAU)
            right, up = np.array((math.cos(a), math.sin(a), 0)), np.array((-math.sin(a), math.cos(a), 0))
            s = big.r.uniform(1.9, 2.5)
            big.card(np.array((-5 + i * 2 + big.r.normal(0, .3), -5 + j * 2 + big.r.normal(0, .3), .05 + .01 * ((i * 7 + j) % 5))) - up * s / 2, right, up, s, s, (u + .01, v + .01, u + .49, v + .49), big.r.uniform(.62, .85), (0, 0))
    rough.bits['leaf'] = [big.leaves()]
    return out, rough


def lotus(fine):
    """荷：几片圆叶，有的贴水，有的立着，开几朵花。4 米见方。"""
    t = Green('lotus', 50)
    q = np.random.default_rng(50)
    n = 9 if fine else 5
    for i in range(22 if fine else 12):
        x, y = q.uniform(-1.9, 1.9), q.uniform(-1.9, 1.9)
        z = q.choice((.08, .10, .45, .62, .78))
        r = q.uniform(.24, .40) * (1 if fine else 1.35)
        tilt = q.uniform(-.25, .25, 2) if z > .2 else (0, 0)
        dip = .10 if z > .2 else .0
        ringp = [np.array((x + c * r, y + s * r, z + (c * tilt[0] + s * tilt[1]) * r + (.03 * math.sin(k * 2.3) if z > .2 else 0))) for k, (c, s) in enumerate(ring(n, q.uniform(0, 1)))]
        mid = np.array((x, y, z - dip))
        b = q.uniform(.0, .45)
        for k in range(n):
            tri = [mid, ringp[k], ringp[(k + 1) % n]]
            t.bits.setdefault('blade', []).append((np.array(tri), np.tile((0, 0, 1.), (3, 1)), np.zeros((3, 2)), np.array([(1.0, .0, b), (1.35, .04, b), (1.35, .04, b)])))
        if fine and z > .2:
            t.rod(T, [(x, y, -.05), (x, y, z - dip)], .009, 0x6f7a40, 3, False)
    for i in range(4 if fine else 2):
        x, y, z = q.uniform(-1.5, 1.5), q.uniform(-1.5, 1.5), q.uniform(.7, .95)
        if fine:
            t.rod(T, [(x, y, 0), (x, y, z)], .009, 0x6f7a40, 3, False)
            for ring_, (m, up, long) in enumerate(((7, .5, .17), (5, 1.4, .14))):
                for k in range(m):
                    a = k / m * TAU + ring_ * .4
                    way = unit(np.array((math.cos(a), math.sin(a), up)))
                    side = np.array((-math.sin(a), math.cos(a), 0)) * .055
                    c = np.array((x, y, z))
                    t.raw('cloth', [c, c + way * long * .6 + side, c + way * long, c + way * long * .6 - side], [(0, 1, 2), (0, 2, 3)], [(0, 0)] * 4, hexed(0xe8b4bc) * (1.05 - ring_ * .05), 0)
            t.lathe('cloth', (x, y, z), [(.02, 0), (.045, .05), (0, .055)], 0xd8b84c, 7)
        else:
            t.lathe('cloth', (x, y, z), [(.03, 0), (.14, .10), (0, .12)], 0xe8b4bc, 5)
    return t


def reeds(name, seed, fine):
    """芦苇荡：一片直立的苇子，3 米长。"""
    t = Green(name, seed)
    r = t.r
    for i in range(9 if fine else 4):
        a = r.uniform(-.5, .5)
        x, y, w, h = r.uniform(-1.1, 1.1), r.uniform(-.5, .5), r.uniform(1.2, 1.9), r.uniform(1.6, 2.4)
        c, s = math.cos(a) * w / 2, math.sin(a) * w / 2
        lane, tone, b = int(r.integers(3)) * .25, r.uniform(.45, .95), r.uniform(.72, .95)
        P = [(x - c, y - s, -.1), (x + c, y + s, -.1), (x + c + r.normal(0, .1), y + s, h), (x - c, y - s, h)]
        uv = [(lane, .95), (lane + 1.5, .95), (lane + 1.5, .30), (lane, .30)]
        C = [(b * .45, 0, tone), (b * .45, 0, tone), (b, .30, tone), (b, .30, tone)]
        for ids in ((0, 1, 2), (0, 2, 3)):
            t.bits.setdefault('strand', []).append((np.array([P[k] for k in ids], float), np.tile((0, -.3, .95), (3, 1)), np.array([uv[k] for k in ids], float), np.array([C[k] for k in ids], float)))
    if fine:
        for _ in range(14):  # 苇花
            x, y, h = r.uniform(-1.5, 1.5), r.uniform(-.6, .6), r.uniform(1.9, 2.5)
            d = r.normal(0, .08, 2)
            t.rod(T, [(x, y, 0), (x + d[0], y + d[1], h)], .006, 0xa39a62, 3, False)
            t.raw(H, [(x + d[0] - .03, y + d[1], h - .05), (x + d[0] + .03, y + d[1], h - .05), (x + d[0] * 2.2, y + d[1] * 2.2, h + .28)], [(0, 1, 2), (2, 1, 0)], [(0, 0)] * 3, hexed(0xc9b48c), 0)
    return t


def pair(make, *a, reach=.6, rays=20):
    near, far_ = make(*a, True), make(*a, False)
    near.shade(reach, rays)
    far_.shade(reach, rays)
    return near, far_


def snap(parts):
    """位置、贴图坐标、颜色都落到粗一点的格子上（位置最多差两三毫米），看不出差别，文件小一截。
    write 存成 0 到 65535：格子取 32（四米以内的小件取 64，贴图坐标取 128）的倍数，低位全是零，才压得动。末尾补一个不连面的点，把总长撑到正好对上。"""
    for a, _ in parts.values():
        for key, unit_ in (('position', 32), ('uv', 128)):
            v = np.asarray(a[key], float)
            lo = v.min(0)
            unit_ *= 2 if key == 'position' and np.ptp(v, axis=0).max() < 4.2 else 1
            step = np.maximum(v.max(0) - lo, 1e-6) / (65536 // unit_ - 1)
            a[key] = np.concatenate([lo + np.round((v - lo) / step) * step, [lo + step * 65535 / unit_]])
        for key, n in (('color', 34), ('normal', 10)):
            v = np.round(np.asarray(a[key], float) * n) / n
            a[key] = np.concatenate([v, v[-1:]])


def everything():
    bays = (0., -2.65, 2.65)
    yield pair(lambda f: hut_north('hut-n', 8.4, 4.8, bays, 1, f))
    yield pair(lambda f: hut_north('hut-nb', 5.6, 4.0, (-1.3, 1.15), 2, f))
    yield pair(lambda f: hut_south('hut-s', 7.4, 4.0, 3, f))
    yield pair(lambda f: hut_south('hut-sb', 5.4, 3.4, 4, f))
    for make in (pavilion, shed, awning, fence, fence_bamboo, wicket, pump, roller, sweep, scarecrow, stele, stele_big, shrine, altar, milepost, jetty, net, hitch):
        yield pair(make)
    yield pair(lambda f: mound('mound', 2.0, 1.5, f))
    yield bamboo('bamboo1', 31, 15, 6.2)
    yield bamboo('bamboo2', 32, 11, 5.0)
    yield mulberry('mulberry1', 33)
    yield mulberry('mulberry2', 34)
    yield lotus(True), lotus(False)
    yield reeds('reeds', 35, True), reeds('reeds', 36, False)
    for one in (acre('acre-green', 41, .62, .42, 1.0), acre('acre-gold', 42, .80, 1., 1.0), acre('acre-rice', 43, .22, .25, 1.15, False, .8), beds(), fallow()):
        yield None, one
    yield ears(crop('crop-gold', 52, .74, 1.1, 23, .30, .021), .72, 21), None
    yield crop('crop-green', 51, .58, .35, 25, .5, .028), None
    yield veg(), None
    yield rice('crop-rice', 53, 3., .46, 2), None
    near, far_ = melon()
    yield near, None
    yield None, far_


if __name__ == '__main__':
    opt = args()
    only = set(opt['only'].split(',')) if 'only' in opt else None
    clean()
    done, parts, sizes = [], {}, {}
    for near, far_ in everything():
        name = (near or far_).name
        if only and name not in only:
            continue
        done.append(near or far_)
        for thing, tail in ((near, ''), (far_, '~far' if near else '')):
            if thing is None:
                continue
            parts.update(thing.parts(name + tail))
            say(name + tail, thing.faces())
        p = np.concatenate([b[0] for v in done[-1].bits.values() for b in v])
        lo, hi = p.min(0), p.max(0)
        sizes[name] = [round(float(q), 3) for q in (lo[0], lo[2], -hi[1], hi[0], hi[2], -lo[1])]
    if not only:
        snap(parts)
        write(PROPS / 'suburb.bin', parts, {'box': sizes, 'note': '名字是「东西|料子」；原点在底面正中，正面朝 +z'})
    if opt.get('look'):
        stage()
        x = y = deep = wide = 0.
        for i, t in enumerate(done):
            b = sizes[t.name]
            w, d = b[3] - b[0], b[5] - b[2]
            if x > 34:
                x, y, deep = 0., y + deep + 1.6, 0.
            t.show((x - b[0], y + b[5], 0))
            x += w + .9
            wide, deep = max(wide, x), max(deep, d)
        shoot('suburb', (wide * .5, -wide * .62, wide * .50), (wide * .5, (y + deep) * .52, .5), (1800, 1200), 42)
