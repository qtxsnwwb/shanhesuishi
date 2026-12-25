"""清朝人头上、身上、手里的东西：顶戴、小帽、盔、发髻、辫子、朝珠、腰刀、担子……颜色存在点上，不用贴图。
由 people_qing.py 的 only=gear 调用，写成 public/walk/qing/gear.bin。每样一份近看的、一份远看的（名字后加 ~far）。
点颜色开过平方再存（暗处细腻些），网页里平方回来。第四格：1 主色，0.25 第二种颜色，0.5 是头发（老人的发白），0 固定。
辫子是一条直的，挂在哪、怎么贴着背走，由网页照各件衣服的后背现弯。"""
import math
import pickle
import traceback

import bpy
import numpy as np

from kit import *  # noqa: F401,F403
import people as P
import people_qing as Q

NAVY, INK, GILT, PALE = Q.NAVY, Q.INK, Q.GILT, Q.PALE
RED, HAIR = hexed(0xa32a1f), hexed(0x1a1512)
FUR = hexed(0x15110f)
MID, TOP = (0, .012), 1.613  # 头顶那个蛋形的中心
WHITE = A(.74, .72, .66)


def fuzz(rgb, vary=.25, scale=140, dye=0.):
    return P.plain(rgb, dye, vary, scale)


def pick(*rules):
    """按位置上色：[(判断, 颜色, 第四格)…]，前面的先算数，最后一条是底色。"""
    def f(p, n):
        k = 1 + .10 * noise(p, 60, 1) + .06 * noise(p, 260, 2)
        rgb, dye = np.zeros((len(p), 3)), np.zeros(len(p))
        for test, col, d in reversed(rules):
            on = np.ones(len(p), bool) if test is None else test(p)
            c = col(p) if callable(col) else np.tile(col, (len(p), 1))
            rgb[on], dye[on] = (c * k[:, None])[on], d
        return rgb, dye
    return f


def radial(c, y0=.012):
    return np.sqrt((c.x / .088) ** 2 + ((c.y - y0) / .106) ** 2)


# ---------- 帽子 ----------
def nuan(fur=FUR, tall=1., flare=1.):
    """暖帽：一圈皮毛帽檐往上翻，帽顶盖满红缨，顶子是第二种颜色。"""
    c = Clay((-.16, -.17, 1.58), (.16, .20, 1.83), .0021)
    q = radial(c)
    tilt = (c.y - .012) * .13
    z = c.z + tilt  # 前高后低
    t = np.clip((z - 1.628) / .066, 0, 1)
    out = (1.0 + (.20 * flare) * t ** 1.3) * .097
    brim = np.maximum(np.abs(q * .097 - out - .003) - .0085 * (1 - .35 * t), np.maximum(z - 1.696 * 1. - .0, 1.622 - z))
    c.join(brim)
    c.d = c.d + .0016 * noise(np.stack([c.x.ravel(), c.y.ravel(), c.z.ravel()], 1), 230, 4).reshape(c.d.shape) * (c.d < .02)
    peak = 1.752 * tall + 1.752 * 0
    dome = q * .097 - (.099 - .097 * np.clip((z - 1.672) / (peak - 1.672), 0, 1.2) ** 1.55)
    dome = np.maximum(dome * .8, np.maximum(1.655 - z, z - peak))
    ang = np.arctan2(c.x, c.y - .012)
    dome = dome + .0017 * np.sin(ang * 46 + np.sin(z * 120) * .7)
    c.join(dome, .002)
    c.join(np.maximum(c.egg((0, .012, 1.60), (.0885, .107, .105)), np.maximum(1.612 - z, z - 1.66)), .002)
    base = peak + .004
    c.join(c.rod((0, .012, base - .012), (0, .012, base + .006), .012, .010), .002)
    c.join(c.ball((0, .012, base + .021), .0125), .002)
    red = lambda p: np.outer(1 + .30 * np.sin(np.arctan2(p[:, 0], p[:, 1] - .012) * 46 + 1.2) + .15 * noise(p * A(1, 1, .2), 200, 3), RED * 1.1)
    zz = lambda p: p[:, 2] + (p[:, 1] - .012) * .13
    r = lambda p: np.hypot(p[:, 0] / .088, (p[:, 1] - .012) / .106)
    ink = pick((lambda p: p[:, 2] > base + .009 - 0, WHITE * 1.1, Q.SECOND), (lambda p: p[:, 2] > base - .008, GILT * 1.2, 0),
               (lambda p: (zz(p) > 1.676) & (r(p) < 1.02 - 1.0 * np.clip((zz(p) - 1.69) / .062, 0, 1) ** 1.6 + .10), red, 0), (None, fur, 0))
    return P.sculpt(c, 'nuan', ink, 1)


def ling():
    """花翎：从顶子底下往脑后拖下来的孔雀翎。"""
    c = Clay((-.03, .0, 1.46), (.03, .27, 1.80), .0017)
    path = [(0, .020, 1.757), (0, .060, 1.762), (0, .125, 1.728), (0, .180, 1.655), (0, .208, 1.580), (0, .216, 1.500)]
    c.join(c.path(path[:3], [.0052, .0052, .0044], k=.001, fine=5))
    c.join(c.path(path[2:], [.0045, .0110, .0170, .0130], (1, .22, 1), .001, 8), .002)
    eye = lambda p: np.hypot(p[:, 0] / .011, (p[:, 2] - 1.560) / .020)
    return P.sculpt(c, 'ling', pick((lambda p: p[:, 1] < .115, hexed(0x6f9a7a), 0), (lambda p: eye(p) < .45, hexed(0x16204a), 0), (lambda p: eye(p) < .75, hexed(0x1f6f78), 0), (lambda p: eye(p) < 1.05, hexed(0x9a7a34), 0),
                                    (None, lambda p: np.outer(1 + .5 * np.sin((p[:, 2] + np.abs(p[:, 0]) * 1.2) * 700), hexed(0x2f5a3a)), 0)), 1)


def guapi():
    """小帽（瓜皮帽）：六瓣缝成，红绒结顶。第二种颜色是帽子面。"""
    c = Clay((-.12, -.13, 1.58), (.12, .15, 1.79), .0019)
    z = c.z + (c.y - .012) * .13
    ang = np.arctan2(c.x, c.y - .012)
    dome = c.egg((0, .012, 1.628), (.0915, .1095, .108)) - .0022 * np.abs(np.cos(ang * 3)) ** .5
    c.join(np.maximum(dome, 1.634 - z))
    c.join(np.maximum(np.maximum(c.egg((0, .012, 1.628), (.0945, .1125, .115)), 1.628 - z), z - 1.652), .002)
    c.cut(np.maximum(c.egg((0, .012, 1.60), (.086, .104, .080)), z - 1.64))
    c.join(c.ball((0, .012, 1.746), .0125), .002)
    zz = lambda p: p[:, 2] + (p[:, 1] - .012) * .13
    seam = lambda p: np.abs(np.cos(np.arctan2(p[:, 0], p[:, 1] - .012) * 3)) < .09
    return P.sculpt(c, 'guapi', pick((lambda p: p[:, 2] > 1.7375, RED * 1.1, 0), (lambda p: zz(p) < 1.653, INK * 1.3, 0), (seam, INK, 0), (None, A(.8, .8, .8), Q.SECOND)), 1)


def zhan():
    """毡帽：干粗活的人戴的，短檐往上卷。"""
    c = Clay((-.13, -.14, 1.58), (.13, .16, 1.78), .0021)
    z = c.z + (c.y - .012) * .13
    c.join(np.maximum(c.egg((0, .014, 1.628), (.0915, .1095, .118)), 1.632 - z))
    c.d = c.d + .003 * noise(np.stack([c.x.ravel(), c.y.ravel(), c.z.ravel()], 1), 26, 3).reshape(c.d.shape)
    q = radial(c)
    t = np.clip((z - 1.628) / .040, 0, 1)
    c.join(np.maximum(np.abs(q * .097 - (.100 + .010 * t)) - .0052, np.maximum(1.624 - z, z - 1.670)), .006)
    c.cut(np.maximum(c.egg((0, .012, 1.60), (.086, .104, .080)), z - 1.64))
    return P.sculpt(c, 'zhan', fuzz(hexed(0x6a5842), .30, 90), 1)


def dou():
    ob = P.headgear('straw')
    return place(ob, (points(ob) - P.HEAD) * 1.06 + P.HEAD)


def kui():
    """八旗兵的盔：铁钵，顶上细管垂黑缨，两边和后头是跟旗色走的护耳护颈。"""
    c = Clay((-.16, -.16, 1.44), (.16, .19, 2.02), .0026)
    z = c.z + (c.y - .012) * .10
    ang = np.arctan2(c.x, c.y - .012)
    bowl = np.maximum(c.egg((0, .012, 1.636), (.096, .114, .128)), 1.634 - z) - .0016 * np.abs(np.cos(ang * 4)) ** 9
    c.join(bowl)
    c.join(np.maximum(np.abs(radial(c) * .097 - .108) - .007, np.abs(z - 1.644) - .008), .002)
    c.join(np.maximum(c.box((0, -.112, 1.634), (.062, .024, .004), .003, rot('x', .35)), -9), .003)  # 遮眉
    c.join(c.rod((0, .012, 1.75), (0, .012, 1.79), .024, .007), .004)
    c.join(c.rod((0, .012, 1.78), (0, .012, 1.985), .0052, .0036), .002)
    c.join(c.ball((0, .012, 1.90), .0095), .002)
    fall = c.path([(0, .012, 1.895), (0, .012, 1.865), (0, .012, 1.80)], [.007, .024, .037], k=.002, fine=6)
    c.join(fall + .0022 * np.sin(ang * 14), .002)
    flap = np.abs(c.egg((0, .014, 1.60), (.104, .122, .165))) - .0052
    flap = np.maximum(flap, np.maximum(z - 1.642, 1.478 - z - np.where(c.y > .05, .0, .030)))
    c.join(np.maximum(flap, -(c.y + .040) - (1.64 - c.z) * .10), .002)
    cut = lambda p: p[:, 2] + (p[:, 1] - .012) * .10
    low = lambda p: (cut(p) < 1.632) & (p[:, 1] > -.095)
    edge = lambda p: low(p) & ((cut(p) < 1.496 + np.where(p[:, 1] > .05, 0, .030)) | (p[:, 1] < -.022 - (1.64 - p[:, 2]) * .10))
    dots = lambda p: low(p) & (np.hypot((np.arctan2(p[:, 0], p[:, 1]) * .12) % .036 - .018, p[:, 2] % .036 - .018) < .0056)
    tuft = lambda p: (p[:, 2] > 1.792) & (p[:, 2] < 1.897) & (np.hypot(p[:, 0], p[:, 1] - .012) > .0068)
    band = lambda p: (np.abs(cut(p) - 1.644) < .0095) & (np.hypot(p[:, 0], p[:, 1] - .012) > .09)
    rib = lambda p: (np.abs(np.cos(np.arctan2(p[:, 0], p[:, 1] - .012) * 4)) > .993) & (p[:, 2] < 1.78)
    return P.sculpt(c, 'kui', pick((tuft, lambda p: np.outer(1 + .5 * noise(p * A(1, 1, .1), 300, 1), hexed(0x1c1614)), 0), (edge, WHITE * 1.08, Q.SECOND), (dots, GILT * 1.1, 0), (low, WHITE * 1.08, 1.),
                                   (band, GILT, 0), (rib, GILT * .9, 0), (lambda p: p[:, 2] > 1.75, GILT * .9, 0), (None, A(.20, .20, .205), 0)), 1)


def lamahat():
    """黄帽：格鲁派法会上戴的，帽顶一道高高的黄绒冠子。"""
    c = Clay((-.11, -.17, 1.58), (.11, .20, 1.90), .0023)
    z = c.z + (c.y - .012) * .10
    c.join(np.maximum(c.egg((0, .012, 1.622), (.0925, .1105, .104)), 1.632 - z))
    t = (c.y + .115) / .26
    top = 1.735 + .105 * np.sin(np.clip(t, 0, 1) * math.pi * .78) ** .8
    comb = np.maximum(np.abs(c.x) - .020 - .016 * np.clip((c.z - 1.72) / .1, 0, 1), np.maximum(c.z - top, 1.69 - c.z))
    comb = np.maximum(comb, np.maximum(-(c.y + .118) - (c.z - 1.70) * .10, c.y - .125))
    c.join(comb, .010)
    c.d = c.d + .0024 * np.sin(c.y * 240 + np.sin(c.z * 60)) * (c.z > 1.72)
    return P.sculpt(c, 'lamahat', pick((None, lambda p: np.outer(1 + .22 * np.sin(p[:, 1] * 480 + p[:, 2] * 30) * (p[:, 2] > 1.72), hexed(0xd19a2c)), 0)), 1)


# ---------- 头发 ----------
def strands(way=(1, .25, .25), scale=330):
    f = P.strands(HAIR * 1.25, way, scale)
    return lambda p, n: (f(p, n)[0], np.full(len(p), .5))


def line_of(c):
    """女子发际线：线以下是正数。和 heads.py 里的发际线一个走法。"""
    x, y, z = np.abs(c.x), c.y + .063, c.z - 1.592
    front = .071 - .006 * st(x, .014, .030) - .044 * st(x, .030, .064)
    side = np.where(y > .045, -.052 - .050 * st(y, .07, .12), .9)
    temple = np.where((x > .054) & (y > .022), -.002 - .020 * st(y, .030, .045), .9)
    ear = np.where((y > .040) & (y < .088) & (x > .060), .020, -.9)
    return np.maximum(np.minimum(np.minimum(front, side), temple), ear) - z


def combed(c, knot, puff=0.):
    """紧贴着头、往 knot 那边梳的头发。"""
    cap = c.egg((0, .004, 1.602), (.0775 + puff, .0955 + puff * .5, .0985 + puff))
    d = np.stack([c.x - knot[0], c.y - knot[1], c.z - knot[2]])
    a = np.arctan2(d[0], -d[1])
    cap = cap + .0009 * np.sin(a * 34) * st(np.sqrt((d ** 2).sum(0)), .02, .07)
    return -smin(-cap, -line_of(c) * .75, .006)


def erba():
    """小两把头：头发拢到头顶，分两把绕在一根扁方上，低低地垂在两边，脑后压一个燕尾。"""
    c = Clay((-.14, -.115, 1.45), (.14, .135, 1.79), .0021)
    c.join(combed(c, (0, .02, 1.72), .003))
    for s in (1, -1):
        lobe = c.egg((s * .056, .026, 1.716), (.060, .030, .027), rot('y', s * .30))
        lobe = lobe + .0010 * np.sin((c.z - 1.70) * 520 + np.abs(c.x) * 60)
        lobe = -smin(-lobe, c.egg((s * .060, -.010, 1.716), (.030, .012, .007), rot('y', s * .30)), .006)
        c.join(lobe, .007)
    c.join(c.rod((0, .010, 1.700), (0, .032, 1.722), .024, .021), .010)
    c.join(c.egg((0, .078, 1.520), (.034, .020, .046), rot('x', .22)), .012)
    c.join(c.box((0, .026, 1.744), (.108, .011, .0036), .002), .001)
    bar = lambda p: (np.abs(p[:, 2] - 1.7445) < .0052) & (np.abs(p[:, 1] - .026) < .0125) & ((np.abs(p[:, 0]) > .080) | (p[:, 2] > 1.7455))
    hair = strands()

    def ink(p, n):
        rgb, dye = hair(p, n)
        on = bar(p)
        rgb[on], dye[on] = hexed(0x8fae8c), 0
        tie = (np.abs(p[:, 0]) < .009) & (p[:, 2] > 1.712) & ~on
        rgb[tie], dye[tie] = RED * .9, 0
        return rgb, dye
    return P.sculpt(c, 'erba', ink, 1)


def flower(c, at, size, face=(0, -1, .2)):
    m = frame(face)
    for k in range(6):
        a = k / 6 * 2 * math.pi
        c.join(c.egg(tuple(A(*at) + m @ A(math.cos(a) * size * .62, math.sin(a) * size * .62, 0)), (size * .46, size * .46, size * .24), m), .0006)
    c.join(c.ball(tuple(A(*at) + m @ A(0, 0, size * .16)), size * .26), .0004)


def drops(c, n):
    """一耳三钳：每边耳朵上三个小坠子。"""
    for s in (1, -1):
        for i in range(n):
            y = -.004 + .009 * i
            c.join(c.rod((s * .0835, y, 1.560 + .003 * i), (s * .0845, y, 1.545 + .003 * i), .0013))
            c.join(c.ball((s * .0850, y, 1.541 + .003 * i), .0042))


EAR = lambda p: p[:, 2] < 1.57
near = lambda p, at, r: np.linalg.norm(p - A(*at), axis=1) < r


def hua(rich):
    """头上的花：宫女一朵绒花；讲究的满头珠翠，一耳三坠。"""
    c = Clay((-.13, -.09, 1.52), (.13, .06, 1.80), .0014)
    spots = [((.052, -.012, 1.735), .019)] if not rich else [((.0, -.030, 1.735), .021), ((.058, -.016, 1.733), .017), ((-.058, -.016, 1.733), .017), ((.090, -.004, 1.722), .012), ((-.090, -.004, 1.722), .012)]
    for at, size in spots:
        flower(c, at, size)
    if rich:
        for s in (1, -1):  # 两头垂的短流苏
            for k in range(5):
                c.join(c.ball((s * .110, .018, 1.735 - k * .0095), .0032), .0005)
    drops(c, 3 if rich else 1)

    def ink(p, n):
        rgb, dye = np.tile(hexed(0xb4382c) if not rich else A(.55, .30, .10) * 1.2, (len(p), 1)), np.zeros(len(p))
        if rich:
            blue = (np.sin(p[:, 0] * 500) * np.sin(p[:, 2] * 500) > -.1) & ~EAR(p)
            rgb[blue] = hexed(0x2f7f9f)  # 点翠
            for (at, size) in spots:
                rgb[near(p, A(*at) + A(0, -.003, 0), size * .36)] = hexed(0xd8b0a4)
            rgb[np.abs(p[:, 0]) > .1055] = A(.76, .72, .64)
        else:
            rgb[near(p, A(*spots[0][0]) + A(0, -.003, 0), .0065)] = GILT * 1.2
        rgb[EAR(p)] = np.where((p[EAR(p), 2] < 1.5475)[:, None], A(.78, .75, .68), GILT * 1.3)
        return rgb, dye
    return P.sculpt(c, 'hua', ink, 0)


def ji():
    """汉人女子：头发往后梳，脑后挽个髻，额上勒一条遮眉勒（第二种颜色）。"""
    c = Clay((-.10, -.12, 1.46), (.10, .165, 1.76), .0020)
    c.join(combed(c, (0, .095, 1.640), .005))
    knot = c.egg((0, .104, 1.624), (.043, .038, .046), rot('x', -.35))
    th = np.arctan2(c.x, c.z - 1.624)
    c.join(knot + .0016 * np.sin(np.hypot(c.x, c.z - 1.624) * 330 + th * 2), .006)
    c.join(c.egg((0, .030, 1.698), (.044, .052, .024)), .016)
    c.join(c.rod((-.075, .108, 1.640), (.075, .100, 1.655), .0019, .0025), .0005)
    c.join(c.ball((.077, .100, 1.655), .0062), .0005)
    y, z = c.y, c.z - (1.660 - .30 * (c.y + .075))
    wide = .0135 - .0045 * np.clip((y + .075) / .09, 0, 1)
    band = np.maximum(np.maximum(c.egg((0, .003, 1.606), (.0835, .1005, .110)), np.abs(z) - wide), y - .055)
    c.join(band, .001)
    c.join(c.egg((0, -.0855, 1.660), (.0085, .0050, .0085)), .001)
    hair = strands((1, .2, 1), 300)

    def ink(p, n):
        rgb, dye = hair(p, n)
        zz = p[:, 2] - (1.660 - .30 * (p[:, 1] + .075))
        w = .0155 - .0045 * np.clip((p[:, 1] + .075) / .09, 0, 1)
        on = (np.abs(zz) < w) & (p[:, 1] < .056) & (np.hypot(p[:, 0] / .0835, (p[:, 1] - .003) / .1005) > .80)
        rgb[on], dye[on] = A(.5, .5, .5), Q.SECOND
        rgb[on & (np.abs(zz) > w - .0036)], dye[on & (np.abs(zz) > w - .0036)] = GILT, 0
        gem = near(p, (0, -.090, 1.660), .0095)
        rgb[gem], dye[gem] = hexed(0x7fae94), 0
        pin = (np.abs(p[:, 0]) > .048) & (p[:, 1] > .085)
        rgb[pin], dye[pin] = GILT * 1.2, 0
        return rgb, dye
    return P.sculpt(c, 'ji', ink, 1)


def zhuaji():
    """小姑娘头上的两个小抓髻，扎红绳。"""
    c = Clay((-.11, -.115, 1.46), (.11, .11, 1.77), .0020)
    c.join(combed(c, (0, .02, 1.72), .001))
    for s in (1, -1):
        c.join(c.egg((s * .055, .012, 1.704), (.026, .026, .027)) + .0010 * np.sin(c.z * 420 + c.y * 200), .004)
        a = np.linspace(0, 2 * math.pi, 17)
        m = rot('y', s * .75)
        c.join(c.path([tuple(A(s * .047, .012, 1.690) + m @ A(math.cos(q) * .021, math.sin(q) * .021, 0)) for q in a], [.0042] * 17, k=.001, fine=2), .001)
    hair = strands()

    def ink(p, n):
        rgb, dye = hair(p, n)
        for s in (1, -1):
            q = (p - A(s * .047, .012, 1.690)) @ rot('y', s * .75)
            on = (np.abs(np.hypot(q[:, 0], q[:, 1]) - .021) < .0062) & (np.abs(q[:, 2]) < .0052)
            rgb[on], dye[on] = RED * 1.1, 0
        return rgb, dye
    return P.sculpt(c, 'zhuaji', ink, 1)


LONG = .78


def bian():
    """辫子：乾隆时的细辫，三股编成，梢上接黑丝辫穗。直的，从 z=0 往下。"""
    c = Clay((-.022, -.020, -LONG - .01), (.022, .020, .012), .0013)
    t = np.linspace(0, 1, 260)
    z = -t * (LONG - .15)
    size = 1 - .38 * t
    turn = 2 * math.pi * t * 21
    for k in range(3):
        a = turn + k * 2 * math.pi / 3
        c.join(c.path(np.stack([np.sin(a) * .0068 * size, np.sin(2 * a) * .0034 * size, z], 1), .0064 * size, (1, .85, 1), .0006), .0006)
    end = -(LONG - .15)
    c.join(c.rod((0, 0, end + .004), (0, 0, end - .014), .0062, .0062), .001)
    for k in range(5):
        a = k / 5 * 2 * math.pi
        c.join(c.path([(math.cos(a) * .002, math.sin(a) * .002, end - .012), (math.cos(a) * .0055, math.sin(a) * .0045, end - .07), (math.cos(a) * .0045, math.sin(a) * .004, -LONG + .006 + .012 * (k % 2))], [.0024, .0030, .0020], k=.0005, fine=5), .0004)
    hair = strands((1, 1, .4), 500)

    def ink(p, n):
        rgb, dye = hair(p, n)
        tail = p[:, 2] < end + .003
        rgb[tail], dye[tail] = hexed(0x14100f) * (1 + .4 * noise(p[tail] * A(1, 1, .1), 700, 1))[:, None], 0
        return rgb, dye
    return P.sculpt(c, 'bian', ink, 0)


# ---------- 身上、手里 ----------
def face_of(cut):
    """这件衣服正面、背面的 y：挂在外头的东西照着贴。已经按收窄的身子算。"""
    from mathutils import Vector
    c = Q.Cloth(cut)
    ob = c.done()
    place(ob, points(ob) * A(*P.SLIM[c.female], 1))
    tree = P.surface(ob)
    drop(ob)

    def at(x, z, way=1):
        hit = tree.ray_cast(Vector((x, -.6 * way, z)), Vector((0, way, 0)))
        return hit[0][1] if hit[0] else -.10 * way
    return at


def chao(cut):
    """朝珠：一百零八颗，四颗大的「佛头」，胸前两边垂三小串「纪念」。"""
    at = face_of(cut)
    c = Clay((-.13, -.20, 1.00), (.13, .16, 1.51), .0021)
    n, top = 72, 1.452
    spots = []
    for a in np.linspace(0, 2 * math.pi, n, endpoint=False):
        front = math.cos(a) > -.35
        x = math.sin(a) * (.066 + .016 * max(0, math.cos(a)))
        z = 1.265 - math.cos(a) * .185
        if math.cos(a) < -.15:  # 绕过后颈
            k = float(st(-math.cos(a), .15, .8))
            y0 = at(x, min(z, 1.40)) - .007
            y = y0 + (.092 - y0) * k
            z = z + (top - z) * k * .8
        else:
            y = at(x, z) - .007
        big = min(abs(((a / (2 * math.pi)) * 4) % 1), 1 - ((a / (2 * math.pi)) * 4) % 1) < .012
        spots.append((x, y, z, .0088 if big else .0060, big))
    for x, y, z, r, _ in spots:
        c.join(c.ball((x, y, z), r))
    strings = []
    for s, x0, z0 in ((1, .076, 1.240), (1, .070, 1.200), (-1, -.076, 1.225)):
        for k in range(6):
            q = (x0 + s * .010, at(x0 + s * .010, z0 - k * .0095) - .006, z0 - k * .0095)
            strings.append(q)
            c.join(c.ball(q, .0040))
    big = np.array([q[:3] for q in spots if q[4]])
    small = np.array(strings)

    def ink(p, nn):
        rgb = np.tile(hexed(0x7a4a22), (len(p), 1))
        rgb[np.min(np.linalg.norm(p[:, None] - big[None], axis=2), 1) < .0105] = hexed(0xb03a2a)
        rgb[np.min(np.linalg.norm(p[:, None] - small[None], axis=2), 1) < .0050] = hexed(0x4f8f86)
        return rgb, np.zeros(len(p))
    return P.sculpt(c, 'chao', ink, 0)


def dao():
    """腰刀：挂在左胯，刀柄在上、鞘尖往后。"""
    c = Clay((.13, -.02, .34), (.27, .36, 1.16), .0028)
    way = [(.196, .075, 1.105), (.196, .105, 1.00), (.200, .175, .72), (.204, .275, .40)]
    c.join(c.path(way[1:], [.0165, .0165, .0135], (.55, 1.1, 1), .002, 8))
    c.join(c.path([(.196, .062, 1.140), (.196, .080, 1.075), (.196, .103, 1.008)], [.0105, .0100, .0110], k=.002, fine=5), .001)
    c.join(c.egg((.196, .103, 1.006), (.024, .030, .0055), rot('x', -.25)), .001)
    dist = lambda p, z, r: np.abs(p[:, 2] - z) < r
    grip = lambda p: p[:, 2] > 1.016
    fit = lambda p: dist(p, 1.006, .010) | dist(p, .955, .012) | dist(p, .78, .010) | (p[:, 2] < .455) | (p[:, 2] > 1.130)
    ink = pick((fit, GILT, 0), (grip, lambda p: np.outer(1 + .4 * np.sin(p[:, 2] * 520), hexed(0x3a5a78)), 0), (None, hexed(0x2f3a30), 0))
    return P.sculpt(c, 'dao', ink, 1)


def pan():
    """小贩胸前托的浅木盘，布带挂在脖子上，盘里码着糕饼果子。"""
    c = Clay((-.23, -.46, .93), (.23, .14, 1.48), .0032)
    mid, z0 = (0, -.300), 1.02
    c.join(np.maximum(c.box((*mid, z0), (.185, .115, .026), .010), -c.box((*mid, z0 + .020), (.175, .105, .028), .006)))
    at = face_of('short')
    for s in (1, -1):
        line = [(s * .165, -.395, z0 + .015), (s * .120, -.245, 1.200), (s * .090, min(at(s * .09, 1.34), -.09) - .010, 1.350), (s * .080, -.030, 1.452), (s * .045, .078, 1.470), (0, .092, 1.468)]
        c.join(c.path(line, [.007, .008, .009, .009, .009, .009], (1, .5, 1), .002, 8), .001)
    goods, rnd = [], np.random.RandomState(4)
    for i in range(6):
        for j in range(4):
            q = (-.140 + i * .056, -.375 + j * .050, z0 + .022)
            goods.append(q)
            c.join(c.egg(q, (.0225, .0215, .016 if i < 3 else .021)), .001)
            if i < 2:
                c.join(c.egg((q[0], q[1], q[2] + .022), (.0215, .0205, .014)), .001)
    cakes = lambda p: np.where((p[:, :1] < -.055), hexed(0xe2d2ae), np.where(p[:, :1] < .028, hexed(0xc98a3e), hexed(0xb8321f)))
    inside = lambda p: (np.abs(p[:, 0]) < .172) & (np.abs(p[:, 1] - mid[1]) < .102) & (p[:, 2] > z0 - .004) & (p[:, 2] < z0 + .075)
    strap = lambda p: (p[:, 2] > z0 + .030)
    return P.sculpt(c, 'pan', pick((inside, cakes, 0), (strap, hexed(0x3a4658), 0), (None, hexed(0x7a5230), 0)), 1)


def beads():
    """喇嘛手里、和尚颈上的一挂念珠：挂在颈上。"""
    at = face_of('robe')
    c = Clay((-.13, -.24, 1.10), (.13, .13, 1.50), .0022)
    for a in np.linspace(0, 2 * math.pi, 54, endpoint=False):
        x, z = math.sin(a) * .078, 1.30 - math.cos(a) * .160
        k = float(st(-math.cos(a), .10, .8))
        y = min(at(x, min(z, 1.40)), at(x * .9, min(z, 1.38))) - .034 * (z < 1.36)
        c.join(c.ball((x, y - .006 + (.092 - y) * k, z), .0082))
    return P.sculpt(c, 'beads', fuzz(hexed(0x5a3018), .3), 0)


def longhua():
    """龙华：旗装没有立领，脖子上围一条窄白绸，一头掖进大襟。"""
    ring_ = Q.ring(WHITE, high=.026, r=(.058, .061), low=1.436)
    at = face_of('dress')
    line = [(.004, 1.446), (-.004, 1.415), (-.022, 1.385), (-.040, 1.362)]
    pts = np.array([(x, min(at(x, z), -.050) - .003, z) for x, z in line])
    end = P.strip('tuck', pts, np.tile(A(1, 0, .3), (4, 1)), np.tile(A(0, -1, .2), (4, 1)), [.026, .026, .022, .014], P.weave(WHITE, .85), None, .0010, 2, m=5, thick=.0016, fine=14)
    return fuse('longhua', [ring_, end])


def zhang():
    """拐杖：拄在左手里，杖头弯一点。"""
    c = Clay((.17, -.18, -.02), (.29, -.03, 1.14), .0030)
    c.join(c.path([(.236, -.112, .0), (.232, -.108, .40), (.226, -.104, .80), (.228, -.106, 1.03), (.232, -.092, 1.085), (.236, -.070, 1.075)], [.0115, .0120, .0130, .0145, .0165, .0125], k=.006))
    c.d = c.d + .0016 * np.sin(c.z * 48 + np.sin(c.z * 13) * 2)
    ob = P.sculpt(c, 'zhang', P.plain(hexed(0x5a3a20), 0, .3, 120, (1, 1, .08)), 1)
    return place(ob, points(ob) * A(*P.SLIM[False], 1))


def mao():
    """长枪：竖着拄在左手边，枪头下一圈红缨。"""
    c = Clay((.17, -.17, -.02), (.28, -.04, 2.62), .0034)
    x, y = .226, -.104
    c.join(c.rod((x, y, 0), (x, y, 2.32), .0135, .0115))
    c.join(c.path([(x, y, 2.30), (x, y, 2.38), (x, y, 2.45), (x, y, 2.59)], [.013, .012, .024, .003], (1, .32, 1), .002, 10), .002)
    a = np.arctan2(c.x - x, c.y - y)
    c.join(c.path([(x, y, 2.325), (x, y, 2.28), (x, y, 2.18)], [.014, .034, .028], k=.002, fine=6) + .0028 * np.sin(a * 11 + c.z * 30), .002)
    far = lambda p: np.hypot(p[:, 0] - x, p[:, 1] - y)
    ink = pick((lambda p: p[:, 2] > 2.335, A(.34, .35, .36), 0), (lambda p: (p[:, 2] > 2.165) & (far(p) > .0128), RED, 0), (None, hexed(0x4a2418), 0))
    ob = P.sculpt(c, 'mao', ink, 1)
    return place(ob, points(ob) * A(*P.SLIM[False], 1))


def carried(look):
    """people.py 里现成的担子。"""
    ob = P.props({look: 1})[0][0]
    return place(ob, points(ob) * A(*P.SLIM[False], 1))


# 名字：(做法, 跟哪根骨头, 近看多少面, 远看多少面)
THINGS = {
    'nuan': (nuan, 2, 2000, 220), 'guan': (lambda: nuan(hexed(0x3a2318), 1., 1.35), 2, 2000, 220), 'ling': (ling, 2, 260, 40), 'guapi': (guapi, 2, 900, 130), 'zhan': (zhan, 2, 800, 130), 'dou': (dou, 2, 900, 140),
    'kui': (kui, 2, 2200, 300), 'lamahat': (lamahat, 2, 1100, 160), 'erba': (erba, 2, 2400, 320), 'hua': (lambda: hua(False), 2, 520, 50), 'zhu': (lambda: hua(True), 2, 1500, 130), 'ji': (ji, 2, 2200, 280), 'zhuaji': (zhuaji, 2, 1800, 240),
    'bian': (bian, 1, 1300, 110), 'chao': (lambda: chao('coat'), 1, 1700, 170), 'chaonv': (lambda: chao('dress'), 1, 1700, 170), 'dao': (dao, 0, 420, 70), 'pan': (pan, 1, 1500, 220), 'beads': (beads, 1, 900, 110), 'longhua': (longhua, 1, 420, 60),
    'tiao': (lambda: carried('yoke'), 1, 1700, 380), 'zhang': (zhang, 4, 200, 60), 'mao': (mao, 4, 460, 90),
}


def shade(ob):
    """每个点有多暗。"""
    s = bpy.context.scene
    s.cycles.samples = 16
    if not s.world:
        s.world = bpy.data.worlds.new('w')
    s.world.light_settings.distance = .12
    s.render.bake.target = 'VERTEX_COLORS'
    ob.data.color_attributes.new('Shade', 'FLOAT_COLOR', 'POINT')
    ob.data.color_attributes.active_color = ob.data.color_attributes['Shade']
    ob.data.color_attributes.render_color_index = ob.data.color_attributes.active_color_index
    dress(ob, paint('Col'))
    only(ob)
    bpy.ops.object.bake(type='AO')
    k = np.clip(colours(ob, 'Shade')[:, 0], 0, 1)
    ob.data.color_attributes.remove(ob.data.color_attributes['Shade'])
    return .35 + .65 * k ** .9


def make_one(name, faces):
    ob = THINGS[name][0]()
    k = shade(ob)
    c = colours(ob).copy()
    c[:, :3] = np.sqrt(np.clip(c[:, :3] * k[:, None], 0, 1))
    colour(ob, c)
    return thin(ob, faces)


def export(names=None):
    """每样单独存一份在 work 里，改了哪样只重做哪样，最后拼成一箱。"""
    shelf = WORK / 'qing-gear'
    shelf.mkdir(parents=True, exist_ok=True)
    for name in names or THINGS:
        _, how, near_, far = THINGS[name]
        try:
            ob = make_one(name, near_)
        except Exception:
            traceback.print_exc()
            continue
        made = {}
        for tag, faces in (('', near_), ('~far', far)):
            one = thin(copy(ob, name + tag), faces)
            made[name + tag] = tris(one, 'Col', P.weigh(one, how, Q.LOOK) if how != 1 else flat(one, 1))
            drop(one)
        drop(ob)
        (shelf / f'{name}.pkl').write_bytes(pickle.dumps(made))
        say(name, len(made[name][0]['position']), '点')
    box = {}
    for name in THINGS:
        if (shelf / f'{name}.pkl').exists():
            box.update(pickle.loads((shelf / f'{name}.pkl').read_bytes()))
        else:
            say('缺', name)
    where = OUT / 'qing'
    where.mkdir(parents=True, exist_ok=True)
    write(where / 'gear.bin', box, {'long': LONG})


def flat(ob, bone):
    n = len(ob.data.vertices)
    b, w = np.zeros((n, 4), 'u1'), np.zeros((n, 4), 'u1')
    b[:, :2], w[:, 0] = bone, 255
    return b, w
