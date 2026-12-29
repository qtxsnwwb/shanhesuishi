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


def lathe(rows, n=36, wave=None, tilt=.13, round_=False):
    """一圈圈转出来的东西：rows 是 [(半径, 高)…]。帽子的半径按头围算，1 是刚好贴头；round_ 是正圆，半径用米。"""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    out = []
    for j, (r, z) in enumerate(rows):
        k = r * (wave(a, j) if wave else 1)
        x, y = -np.sin(a) * k * (1 if round_ else .097), np.cos(a) * k * (1 if round_ else .116)
        out.append(np.stack([x, .012 + y, z - y * tilt], 1))
    ob = Q.tube_(out, n, 'lathe')
    c = np.ones((len(rows) * n, 4))
    c[:, 3] = 0
    return colour(ob, c)


def snug(p, low=1.624):
    """剃了发的头比留着发的小一圈，也矮一截：小帽、便帽照原样做好以后，横着收到贴头，帽口以上压矮。"""
    x, y = p[:, 0] * .079, (p[:, 1] - .012) / .116 * .1045
    s = p[:, 2] + (p[:, 1] - .012) * .13
    s = np.where(s > low, low + (s - low) * .80, s) - .005
    return np.stack([x / .097, .012 + y, s - y * .13], 1)


def dye_(ob, rgb, dye=0., vary=.2, scale=140):
    p = points(ob)
    c = np.ones((len(p), 4))
    c[:, :3] = (rgb(p) if callable(rgb) else np.outer(1 + vary * noise(p, scale, 3) + vary * .5 * noise(p, scale * .3, 5), rgb))
    c[:, 3] = dye
    return colour(ob, c)


def knob(z, rgb, dye, size=1., foot=True):
    """帽顶上的顶子（或小帽的结子）。"""
    ball = [(.0068, 0), (.0110, .004), (.0132, .0105), (.0112, .0175), (.0062, .0215), (.0004, .0228)]
    top = dye_(lathe([(r * size, z + (.0095 if foot else 0) + h * size) for r, h in ball], 14, None, 0, True), rgb, dye, .05)
    if not foot:
        return [top]
    return [top, dye_(lathe([(.017, z - .006), (.0165, z), (.0105, z + .003), (.0095, z + .007), (.0125, z + .0095), (.0062, z + .0105)], 14, None, 0, True), GILT * 1.2, 0, .1)]


# ---------- 帽子 ----------
def nuan(fur=FUR, tall=1., flare=1., rough=1.):
    """暖帽（冬天的，现在城里不戴，见 WINTER）：一圈皮毛帽檐往上翻，帽顶盖满红缨，顶子是第二种颜色。"""
    rnd = np.random.RandomState(3)
    f = lambda r: 1.02 + (r - 1.02) * flare
    fuzz_ = lambda a, j: 1 + rough * (.010 * np.sin(a * 13 + j * 2.1) * np.sin(a * 5 + j) + rnd.uniform(-.006, .006, len(a)))
    brim = lathe([(.96, 1.618), (1.00, 1.614), (f(1.05), 1.622), (f(1.09), 1.640), (f(1.13), 1.660), (f(1.165), 1.679), (f(1.170), 1.691), (f(1.145), 1.698), (f(1.10), 1.694), (1.05, 1.678), (1.02, 1.655)], 44, fuzz_)
    dye_(brim, lambda p: np.outer(1 + rough * .45 * noise(p * A(1, 1, .35), 420, 3) + (.10 + .15 * rough) * noise(p, 60, 4), fur * 1.25))
    p = points(brim)
    c = colours(brim).copy()
    c[:, :3] *= (1 + .9 * rough * st(p[:, 2] + (p[:, 1] - .012) * .13, 1.675, 1.698))[:, None]  # 毛尖迎着光亮一点
    colour(brim, c)
    silk = lambda a, j: 1 + (.012 + .012 * (j % 2)) * np.sin(a * 26 + j * .35)
    crown = lathe([(1.03, 1.664), (1.01, 1.678), (.90, 1.697), (.74, 1.712), (.55, 1.727), (.36, 1.740), (.18, 1.750), (.08, 1.753)], 52, silk)
    dye_(crown, lambda p: np.outer(1 + .42 * np.sin(np.arctan2(p[:, 0], p[:, 1] - .012) * 26 + 1.2) + .12 * noise(p, 200, 3), RED * 1.05))
    return fuse('nuan', [brim, crown] + knob(1.757, WHITE * 1.1, Q.SECOND))


def liang(field=hexed(0xcdbb8e), rank=True):
    """凉帽：夏天的礼帽，没有檐，像扣着的锅。竹丝、藤丝编的胎，官员的外头绷一层罗或黄纱，沿口镶石青边，里子红纱；
    红缨从顶子底下往四面披下来。rank=False 是兵丁戴的：露着藤胎，缨子短，没有顶子。"""
    n = 64
    out = [(.004, 1.763), (.030, 1.747), (.060, 1.729), (.090, 1.709), (.114, 1.688), (.134, 1.665), (.146, 1.647), (.153, 1.633)]
    rows = [(r * .985, z - .0055) for r, z in out[2:]] + [(.1535, 1.6285)] + [(r, z) for r, z in out[::-1]]
    shell = lathe(rows, n, None, .13, True)
    p = points(shell)
    j = np.repeat(np.arange(len(rows)), n)
    a = np.arctan2(p[:, 0], p[:, 1] - .012)
    c = np.ones((len(p), 4))
    k = 1 + .10 * noise(p, 240, 3) + (.05 if rank else .22) * np.sign(np.sin(a * 32)) * np.where(j % 2, 1, -1)  # 编的纹路
    c[:, :3] = np.outer(k, field)
    c[j < 6, :3] = np.outer(1 + .08 * noise(p[j < 6], 90, 5), hexed(0x8a2f28) if rank else field * .55)
    c[(j >= 5) & (j < 8), :3] = hexed(0x1f2a48)
    c[:, 3] = 0
    colour(shell, c)
    # 帽圈：箍在头上的一道，从帽底下看得见
    ring = lathe([(.965, 1.640), (.985, 1.636), (.995, 1.641), (.995, 1.690)], 40)
    ring = dye_(place(ring, snug(points(ring))), hexed(0x1f2a48), 0, .06)
    rnd = np.random.RandomState(7)
    ends = rnd.uniform(-1, 1, 72) * .5 + .5 * np.sin(np.arange(72) * 2.4)
    low = .127 if rank else .100
    over = lambda r: np.interp(r, [q[0] for q in out], [q[1] for q in out])
    spans = [.010, .030, .052, .074, low - .024, low - .009, low]
    wave = lambda a, j: 1 + (.012 + .012 * (j % 2)) * np.sin(a * 24 + j * .35) * (j < 6) + (.018 * ends if j == 0 else .008 * ends if j == 1 else 0)
    tuft = lathe([(r, over(r) + (.0042 if r == low else .0056)) for r in spans[::-1]], 72, wave, .13, True)
    dye_(tuft, lambda p: np.outer(1 + .40 * np.sin(np.arctan2(p[:, 0], p[:, 1] - .012) * 24 + 1.2) + .14 * noise(p, 200, 3), RED * (1.05 if rank else .86)))
    return fuse('liang', [shell, ring, tuft] + (knob(1.762, WHITE * 1.1, Q.SECOND) if rank else knob(1.758, RED * 1.1, 0, .8, False)))


def ribbon(line, wides, ink, name='ribbon', m=6, fine=26, bow=.12):
    """一片顺着 line（在 y–z 面里）走的薄片，横着是 x；中间稍微鼓起。"""
    line = np.array(line, float)
    t = np.linspace(0, 1, fine)
    at = np.linspace(0, 1, len(line))
    y, z = (np.interp(t, at, line[:, k]) for k in (0, 1))
    for _ in range(3):
        y[1:-1], z[1:-1] = (y[:-2] + 2 * y[1:-1] + y[2:]) / 4, (z[:-2] + 2 * z[1:-1] + z[2:]) / 4
    w = np.interp(t, np.linspace(0, 1, len(wides)), wides) / 2
    dy, dz = np.gradient(y), np.gradient(z)
    q = np.hypot(dy, dz)
    s = np.linspace(-1, 1, m + 1)
    v = np.stack([np.outer(w, s), y[:, None] - (dz / q)[:, None] * np.outer(w, 1 - s ** 2) * bow * 2, z[:, None] + (dy / q)[:, None] * np.outer(w, 1 - s ** 2) * bow * 2], 2).reshape(-1, 3)
    ob = make(name, v, [(j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i) for j in range(fine - 1) for i in range(m)])
    c = np.zeros((len(v), 4))
    c[:, :3] = ink(np.repeat(t, m + 1), np.tile(s, fine), v)
    colour(ob, c)
    return modify(ob, 'SOLIDIFY', thickness=.0016, offset=0)


def ling():
    """花翎：从顶子底下往脑后拖下来的一根孔雀翎，末了一个「眼」。"""
    def ink(t, s, v):
        rgb = np.outer(1 + .45 * np.sin(t * 150 + np.abs(s) * 5), hexed(0x3a6a48))
        rgb[t < .22] = hexed(0x7fae8a)
        q = np.hypot(s / .95, (t - .84) / .115)
        for far, col in ((1., 0xa8843a), (.76, 0x2a8a92), (.46, 0x1a2a66)):
            rgb[q < far] = hexed(col) * 1.15
        return rgb
    return ribbon([(.022, 1.747), (.055, 1.741), (.100, 1.718), (.140, 1.694), (.166, 1.662), (.172, 1.604), (.168, 1.532), (.160, 1.462)], [.007, .008, .009, .012, .020, .031, .036, .024], ink, 'ling', 6, 30)


def lanling():
    """蓝翎：鹖鸟尾羽染的，没有「眼」，比花翎细窄；六品以下在职的、王府护卫里三等以下戴。"""
    ink = lambda t, s, v: np.outer(1 + .40 * np.sin(t * 170 + np.abs(s) * 6), hexed(0x24344c)) * np.where(t < .20, 1.7, 1.)[:, None]
    return ribbon([(.022, 1.747), (.055, 1.741), (.100, 1.720), (.142, 1.698), (.172, 1.662), (.178, 1.604), (.174, 1.540), (.168, 1.486)], [.006, .007, .009, .013, .017, .019, .017, .006], ink, 'lanling', 6, 30)


def guapi():
    """小帽（瓜皮帽）：六瓣缝成，红绒结顶。第二种颜色是帽子面。"""
    lobes = lambda a, j: 1 - (.030 if 3 < j < 10 else 0) * (1 - np.abs(np.sin(a * 3)) ** .45)
    ob = lathe([(.96, 1.630), (.99, 1.624), (1.008, 1.626), (1.012, 1.648), (1.002, 1.651), (.99, 1.672), (.94, 1.694), (.82, 1.715), (.62, 1.731), (.36, 1.741), (.10, 1.744), (.02, 1.744)], 42, lobes)
    p = points(ob)
    c = np.ones((len(p), 4))
    j = np.repeat(np.arange(12), 42)
    c[:, :3], c[:, 3] = np.outer(.8 * (1 + .08 * noise(p, 90, 1)), np.ones(3)), Q.SECOND
    rim = j < 5
    c[rim, :3] = np.outer(.62 * (1 + .06 * noise(p[rim], 120, 2)), np.ones(3))  # 帽檐是同一种纱，薄薄一道，不是皮沿
    c[~rim, :3] *= (.62 + .38 * np.abs(np.sin(np.arctan2(p[~rim, 0], p[~rim, 1] - .012) * 3)) ** .4)[:, None]
    colour(ob, c)
    place(ob, snug(p))
    return fuse('guapi', [ob] + knob(1.7115, RED * 1.15, 0, .9, False))


def finer(rows, m):
    """把一条轮廓插密，好在上头画细花纹。"""
    q = np.array(rows, float)
    t = np.concatenate([[0], np.cumsum(np.hypot(np.diff(q[:, 0]) * .1, np.diff(q[:, 1])))])
    at = np.linspace(0, t[-1], m)
    return list(zip(np.interp(at, t, q[:, 0]), np.interp(at, t, q[:, 1])))


def maotou():
    """帽头：嘉庆以后时兴的小帽，帽檐盘金线，当中嵌一颗珠子，顶上红绒结。"""
    rows = finer([(.985, 1.630), (1.005, 1.623), (1.03, 1.626), (1.035, 1.638), (1.03, 1.651), (1.005, 1.654)], 15)
    band = lathe(rows, 150)
    p = points(band)
    a = np.arctan2(p[:, 0] / .097, (.012 - p[:, 1]) / .116)
    high = (np.repeat([r[1] for r in rows], 150) - 1.6385) / .0125
    u = (a / (2 * math.pi) * 18) % 1 - .5
    curl = np.abs(np.hypot(u * 1.9, high * .9) - .52)  # 一圈一圈的盘线
    leaf = np.abs(high * .8 - .55 * np.sin((u + .5) * 2 * math.pi))
    c = np.ones((len(p), 4))
    c[:, :3] = np.outer(1 + .2 * noise(p, 200, 2), hexed(0x161d30))
    c[(curl < .15) | (leaf < .13), :3] = GILT * 1.1
    c[np.abs(np.abs(high) - .98) < .14, :3] = GILT * 1.0
    c[:, 3] = 0
    colour(band, c)
    place(band, snug(p))
    top = guapi()
    seat = tuple(snug(np.array([[0, -.1085, 1.6525]]))[0])
    base = colour(ball_(seat, .0085, (1, .4, 1)), np.append(GILT * 1.2, 0))
    pearl = colour(ball_((0, seat[1] - .0025, seat[2]), .0062, (1, .8, 1)), A(.86, .83, .76, 0))
    return fuse('maotou', [top, band, base, pearl])


def ball_(at, r, k=(1, 1, 1)):
    ob = lathe([(r * math.sin(t), -r * math.cos(t)) for t in np.linspace(.12, math.pi - .12, 9)], 14, None, 0, True)
    return place(ob, (points(ob) - A(0, .012, 0)) * A(*k) + A(*at))


def bianmao():
    """便帽：像暖帽而帽檐窄，石青帽顶，檐边一瓣一瓣盘着卧云，顶上红绒结，脑后垂一尺来长的红穗子。嘉庆以前士大夫家常戴它。"""
    petal = lambda a: np.abs(np.cos(a * 4)) ** .5  # 八瓣，正面正好是一瓣当中
    rows = finer([(.965, 1.618), (1.00, 1.614), (1.045, 1.621), (1.075, 1.634), (1.095, 1.650), (1.100, 1.661), (1.085, 1.666), (1.050, 1.660), (1.02, 1.646)], 20)
    n = 136
    brim = lathe(rows, n)
    p = points(brim)
    a = np.arctan2(p[:, 0] / .097, (.012 - p[:, 1]) / .116)
    high = np.clip((np.repeat([r[1] for r in rows], n) - 1.618) / .048, 0, 1)
    outer = np.repeat(np.arange(len(rows)) < 14, n)
    brim = place(brim, p + np.stack([0 * a, 0 * a, high * (petal(a) - .75) * .020], 1))
    c = np.ones((len(p), 4))
    c[:, :3] = np.outer(1 + .25 * noise(p, 300, 4), hexed(0x121726))
    c[outer & (np.abs(high - .60) < .07), :3] = hexed(0x5f7898)  # 檐边两道线，跟着一瓣瓣的云头走
    c[outer & (high > .86), :3] = GILT * 1.0
    c[:, 3] = 0
    colour(brim, c)
    crown = lathe([(1.03, 1.640), (1.02, 1.664), (.985, 1.684), (.90, 1.706), (.76, 1.724), (.56, 1.738), (.34, 1.747), (.10, 1.751), (.02, 1.751)], 48, lambda a, j: 1 - (.018 if 1 < j < 7 else 0) * (1 - np.abs(np.sin(a * 3)) ** .45))
    dye_(crown, lambda p: np.outer(1 + .18 * noise(p, 40, 3) + .10 * noise(p, 260, 5), hexed(0x18233c)))
    p = points(brim)
    place(brim, snug(p))
    place(crown, snug(points(crown)))
    line = [(0, .016, 1.7255), (0, .050, 1.7215), (0, .084, 1.706), (0, .114, 1.681), (0, .138, 1.656), (0, .147, 1.640)]
    k = Clay((-.03, -.01, 1.43), (.03, .18, 1.78), .0013)
    k.join(k.path(line, [.0030] * 6, (1, 1, 1), .001, 26))
    k.join(k.ball((0, .148, 1.636), .0062), .001)
    turn = np.arctan2(k.x, k.y - .147)
    k.join(k.path([(0, .148, 1.632), (0, .150, 1.595), (0, .149, 1.52), (.002, .146, 1.452)], [.0045, .0085, .0105, .0118], (1, .72, 1), .001, 20) + .0016 * np.sin(turn * 9 + np.sin(k.z * 40) * .6), .0005)
    ink = lambda p, n: (np.outer((.62 + .55 * np.abs(np.sin(np.arctan2(p[:, 0], p[:, 1] - .147) * 9 + p[:, 2] * 30))) * np.where(p[:, 2] < 1.63, 1, 1.1), RED * 1.2), np.zeros(len(p)))
    cord = P.sculpt(k, 'cord', ink, 1)
    return fuse('bianmao', [brim, crown, cord] + knob(1.717, RED * 1.2, 0, .9, False))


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
    tuft = lambda p: (p[:, 2] > 1.792) & (p[:, 2] < 1.897) & (np.hypot(p[:, 0], p[:, 1] - .012) > .0068)
    band = lambda p: (np.abs(cut(p) - 1.644) < .0095) & (np.hypot(p[:, 0], p[:, 1] - .012) > .09)
    rib = lambda p: (np.abs(np.cos(np.arctan2(p[:, 0], p[:, 1] - .012) * 4)) > .993) & (p[:, 2] < 1.78)
    return P.sculpt(c, 'kui', pick((tuft, lambda p: np.outer(1 + .5 * noise(p * A(1, 1, .1), 300, 1), hexed(0x1c1614)), 0), (edge, WHITE * 1.08, Q.SECOND), (low, WHITE * 1.08, 1.),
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
    round_ = .040 - .054 * st(y, .010, .036) + .034 * st(y, .042, .064) - .072 * st(y, .074, .100) - .050 * st(y, .100, .135)  # 鬓角垂一点，绕过耳朵，再往脑后落下去；网页 SCALP 里是同一条线
    return np.minimum(front, np.where(x > .050, round_, side)) - z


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


def swallow(c):
    """燕尾：脑后压下来的扁髻，晚清比从前长。"""
    c.join(c.egg((0, .082, 1.515), (.036, .017, .058), rot('x', .20)), .012)


def bianfang(at, size, rgb):
    """扁方：两把头上横插的一根扁簪。另捏一份，不跟头发连成一块，颜色就不会晕到头发上。"""
    c = Clay((-.16, at - .012, size[1] - .03), (.16, at + .012, size[1] + .03), .0022)
    c.join(c.box((0, at, size[1]), (size[0], .0036, size[2]), .002), .0005)
    return P.sculpt(c, 'bianfang', P.plain(hexed(rgb), 0, .1, 200, (1, 1, 1)), 0)


def jiazi():
    """架子头：同治到光绪前期，真头发绕在架子上，两把比从前高、比从前宽，两头往下垂。当中一朵花，右边垂一条穗子。"""
    c = Clay((-.17, -.115, 1.43), (.17, .135, 1.86), .0023)
    c.join(combed(c, (0, .02, 1.72), .003))
    x = np.abs(c.x)
    mid = 1.772 - .030 * (x / .14) ** 2
    high = .034 + .010 * st(x, .02, .11)
    lobe = np.maximum(np.sqrt(((c.z - mid) / high) ** 2 + ((c.y - .026) / .024) ** 2) - 1, -9) * .024
    lobe = np.maximum(lobe, np.sqrt(((x - .02) / .125) ** 2 + ((c.z - mid) / .075) ** 2) * .1 - .1)
    lobe = lobe + .0010 * np.sin((c.z - mid) * 420 + x * 40)
    c.join(lobe, .004)
    c.join(c.rod((0, .012, 1.695), (0, .026, 1.760), .030, .024), .012)
    swallow(c)
    f = Clay((-.17, -.115, 1.43), (.17, .06, 1.86), .0020)  # 花、穗子另捏一份：跟头发连成一块，颜色会晕开
    flower(f, (0, -.007, 1.776), .021)
    flower(f, (.052, -.003, 1.766), .013)
    flower(f, (-.052, -.003, 1.766), .013)
    tassel(f, -.118, .004, 1.738, .115)
    drops(f, 3)
    hair = strands((.35, .3, 1.), 330)
    gems = lambda p, n: trim(p, np.tile(hexed(0xb03a48), (len(p), 1)), np.zeros(len(p)), [((0, -.007, 1.776), .021), ((.052, -.003, 1.766), .013), ((-.052, -.003, 1.766), .013)], (-.118, .004, 1.738, .115))
    return fuse('jiazi', [P.sculpt(c, 'jiazi', hair, 1), bianfang(.0525, (.118, 1.754, .0085), 0x8fae8c), P.sculpt(f, 'gems', gems, 0)])


def tassel(c, x, y, z, long):
    """一条丝穗：上头一颗珠子，底下散开。"""
    c.join(c.ball((x, y, z), .0055), .0005)
    c.join(c.path([(x, y, z - .004), (x, y, z - long * .35), (x, y, z - long)], [.0028, .0062, .0072], k=.0005, fine=5) + .0008 * np.sin(np.arctan2(c.x - x, c.y - y) * 8), .0005)


def trim(p, rgb, dye, spots, tail):
    """头上的花、穗子、耳坠上色。"""
    for i, (at, size) in enumerate(spots):
        on = near(p, at, size * 1.25) & (p[:, 1] < at[1] + size * .5)
        rgb[on], dye[on] = hexed((0xb03a48, 0xc9808a, 0xc9808a, 0x3a86a0, 0x3a86a0)[i % 5]), 0
        rgb[near(p, A(*at) + A(0, -.003, 0), size * .34)] = GILT * 1.3
    x, y, z, long = tail
    on = (np.hypot(p[:, 0] - x, p[:, 1] - y) < .0095) & (p[:, 2] < z + .007) & (p[:, 2] > z - long - .01)
    rgb[on], dye[on] = hexed(0xa83a44) * (1 + .3 * np.sin(np.arctan2(p[on, 0] - x, p[on, 1] - y) * 8))[:, None], 0
    rgb[on & (p[:, 2] > z - .006)] = A(.76, .72, .64)
    ear = EAR(p) & (np.abs(p[:, 0]) > .0800) & (p[:, 1] < .022) & (p[:, 2] > 1.53)
    rgb[ear], dye[ear] = np.where((p[ear, 2] < 1.5505)[:, None], A(.78, .75, .68), GILT * 1.3), 0
    return rgb, dye


def lachi():
    """大拉翅：光绪中后期才有。铁丝架子、外头包青缎的硬壳，像一把展开的扇面，扣在头顶；头发只剩底下一圈和脑后的燕尾。"""
    c = Clay((-.20, -.115, 1.43), (.20, .135, 1.99), .0026)
    c.join(combed(c, (0, .02, 1.72), .002))
    x = np.abs(c.x)
    c.join(np.maximum(np.abs(c.z - 1.712) - .030, np.sqrt((c.x / .058) ** 2 + ((c.y - .020) / .050) ** 2) * .05 - .05), .004)  # 头座
    top = 1.930 - .012 * np.cos(np.clip(x / .165, 0, 1) * math.pi)
    low = 1.742 + .052 * st(x, .030, .075) - .040 * st(x, .085, .165)
    face = np.maximum(np.maximum(c.z - top, low - c.z), x - .168)
    face = -smin(smin(-(c.z - top), -(low - c.z), .010), -(x - .168), .050)
    back = .024 + .020 * (x / .17) ** 2  # 两头略往后弯
    c.join(np.maximum(face, np.abs(c.y - back) - .0085 - .003 * st(-c.z, -1.80, -1.75)), .004)
    swallow(c)
    spots = [((0, .006, 1.842), .036), ((.112, .012, 1.880), .017), ((-.112, .012, 1.880), .017), ((.066, .008, 1.812), .012), ((-.066, .008, 1.812), .012)]
    f = Clay((-.20, -.115, 1.43), (.20, .06, 1.95), .0022)  # 花、穗子另捏一份，颜色不晕到缎面上
    for at, size in spots:
        flower(f, at, size)
        flower(f, (at[0], at[1] - .006, at[2]), size * .62)
    tail = (-.160, .016, 1.800, .165)
    tassel(f, *tail)
    drops(f, 3)
    hair = strands()

    def ink(p, n):
        rgb, dye = hair(p, n)
        shell = p[:, 2] > 1.706 - .01 * (np.abs(p[:, 0]) > .05)
        rgb[shell], dye[shell] = np.outer(1 + .12 * noise(p[shell], 300, 2), hexed(0x17161c) * 1.25), 0
        return rgb, dye
    gems = lambda p, n: trim(p, np.tile(hexed(0xb03a48), (len(p), 1)), np.zeros(len(p)), spots, tail)
    return fuse('lachi', [P.sculpt(c, 'lachi', ink, 1), bianfang(.0500, (.128, 1.752, .0110), 0x9ab89a), P.sculpt(f, 'gems', gems, 0)])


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
    def part(name, dent, ink, extra=()):
        """额上的勒子、簪子各捏一份，跟头发连在一起捏，颜色会晕成一道道锯齿。"""
        b = Clay((-.10, -.12, 1.58), (.10, .14, 1.71), .0017)
        for add in dent(b):
            b.join(add, .0004)
        return P.sculpt(b, name, ink, 0)

    def band(b, half, out):
        z = b.z - (1.660 - .30 * (b.y + .075))
        w = half - .0045 * np.clip((b.y + .075) / .09, 0, 1)
        hoop = lambda o: b.egg((0, .003, 1.606), (.0835 + o, .1005 + o, .110 + o))
        return np.maximum(np.maximum(np.maximum(hoop(out), -hoop(-.004)), np.abs(z) - w), b.y - .055)
    flat = lambda rgb, dye=0: P.plain(rgb, dye, .06, 240, (1, 1, 1))
    return fuse('ji', [
        P.sculpt(c, 'ji', strands((1, .2, 1), 300), 1),
        part('lei', lambda b: [band(b, .0128, .0012)], flat(A(.5, .5, .5), Q.SECOND)),
        part('yu', lambda b: [b.egg((0, -.0885, 1.660), (.0085, .0050, .0085))], flat(hexed(0x7fae94))),
        part('zan', lambda b: [b.rod((-.075, .108, 1.640), (.075, .100, 1.655), .0019, .0025), b.ball((.077, .100, 1.655), .0062)], flat(hexed(0x9ab89a))),  # 换戴凉帽时，妇女都改戴玉簪（《燕京岁时记》「换季」）
    ])


def shu():
    """戴朝冠时底下梳平的头发：只有帽檐以下看得见。"""
    c = Clay((-.10, -.12, 1.44), (.10, .135, 1.68), .0020)
    c.join(combed(c, (0, .095, 1.600), .002))
    swallow(c)
    c.d = np.maximum(c.d, c.z - 1.662)
    return P.sculpt(c, 'shu', strands((1, .2, 1), 300), 1)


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


def hug(cut):
    """把一个点推到衣服外头刚好贴着：胸前背后平着推，过了胸口往上就顺着肩膀的弧面推。"""
    from mathutils import Vector
    c = Q.Cloth(cut)
    ob = c.done()
    place(ob, points(ob) * A(*P.SLIM[c.female], 1))
    tree = P.surface(ob)
    drop(ob)

    def out(p, off):
        mid = A(0, 0, min(p[2], 1.24))
        way = (p - mid) / np.linalg.norm(p - mid)
        hit = tree.ray_cast(Vector(mid + way * .6), Vector(-way))
        if hit[0] is None:
            return p
        q = A(*hit[0])
        return q + way * off if np.linalg.norm(q - p) < .07 else p
    return out


def chao(cut):
    """朝珠：一百零八颗（这里约七十颗），四颗大的「佛头」，胸前两边垂三小串「纪念」。"""
    slim = P.SLIM[cut in Q.LADIES]
    at, out = face_of(cut), hug(cut)
    front = [(0, 1.080), (.030, 1.092), (.056, 1.130), (.072, 1.190), (.079, 1.260), (.080, 1.320), (.082, 1.372), (.087, 1.408)]
    half = [A(x * slim[0], at(x * slim[0], z * slim[1]) - .010, z * slim[1]) for x, z in front]
    half += [A(x * slim[0], y, z * slim[1]) for x, y, z in ((.094, -.030, 1.452), (.092, .035, 1.462), (.068, .088, 1.470), (0, .108, 1.474))]
    fine = []
    for a, b in zip(half[:-1], half[1:]):
        fine += [a + (b - a) * t for t in np.linspace(0, 1, 20, endpoint=False)]
    fine = np.array(fine + [half[-1]])
    for _ in range(12):
        fine[1:-1] = (fine[:-2] + 2 * fine[1:-1] + fine[2:]) / 4
    fine = np.array([out(q, .0075) for q in fine])
    for _ in range(6):
        fine[1:-1] = (fine[:-2] + 2 * fine[1:-1] + fine[2:]) / 4
    fine = np.array([q if np.linalg.norm(out(q, .0065) - A(0, 0, min(q[2], 1.24))) < np.linalg.norm(q - A(0, 0, min(q[2], 1.24))) else out(q, .0065) for q in fine])
    gone = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fine, axis=0), axis=1))])
    n = 36
    line = np.stack([np.interp(np.linspace(0, gone[-1], n), gone, fine[:, k]) for k in range(3)], 1)
    c = Clay((-.13, -.24, .92), (.13, .16, 1.45), .0021)
    spots, big = [], []
    for i, q in enumerate(line):
        for s in ((1,) if i in (0, n - 1) else (1, -1)):
            (big if i in (0, 18, n - 1) else spots).append(q * A(s, 1, 1))
    for q in spots:
        c.join(c.ball(tuple(q), .0058))
    for q in big:
        c.join(c.ball(tuple(q), .0090))
    small = []
    for s, x0, z0 in ((1, .092, 1.262), (1, .084, 1.222), (-1, -.090, 1.245)):
        for k in range(6):
            x, z = (x0 + s * .004) * slim[0], z0 * slim[1] - k * .0095
            small.append((x, at(x, z) - .007, z))
            c.join(c.ball(small[-1], .0040))
    big, small = np.array(big), np.array(small)

    def ink(p, nn):
        rgb = np.tile(hexed(0x7a4a22), (len(p), 1))
        rgb[np.min(np.linalg.norm(p[:, None] - big[None], axis=2), 1) < .0105] = hexed(0xb03a2a)
        rgb[np.min(np.linalg.norm(p[:, None] - small[None], axis=2), 1) < .0050] = hexed(0x4f8f86)
        return rgb, np.zeros(len(p))
    return P.sculpt(c, 'chao', ink, 0)


def slimmed(ob, female=False):
    """照没收窄的身子摆的，跟着衣服一起收窄。"""
    return place(ob, points(ob) * A(*P.SLIM[female], 1))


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
    return slimmed(P.sculpt(c, 'dao', ink, 1))


def pan():
    """小贩胸前托的浅木盘，布带挂在脖子上，盘里码着糕饼果子。"""
    face = face_of('short')
    c = Clay((-.23, -.46, .93), (.23, .14, 1.52), .0032)
    mid, z0 = (0, -.300), 1.02
    c.join(np.maximum(c.box((*mid, z0), (.185, .115, .026), .010), -c.box((*mid, z0 + .020), (.175, .105, .028), .006)))
    at = lambda x, z: face(x * .91, z * .95)
    for s in (1, -1):
        line = [(s * .165, -.395, z0 + .015), (s * .120, -.245, 1.200), (s * .090, min(at(s * .09, 1.34), -.09) - .010, 1.350), (s * .094, -.025, 1.458), (s * .070, .084, 1.474), (0, .106, 1.476)]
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
    return slimmed(P.sculpt(c, 'pan', pick((inside, cakes, 0), (strap, hexed(0x3a4658), 0), (None, hexed(0x7a5230), 0)), 1))


def beads():
    """喇嘛手里、和尚颈上的一挂念珠：挂在颈上。"""
    face = face_of('robe')
    at = lambda x, z: face(x * .91, z * .95)
    c = Clay((-.13, -.24, 1.10), (.13, .13, 1.50), .0022)
    for a in np.linspace(0, 2 * math.pi, 54, endpoint=False):
        x, z = math.sin(a) * .088, 1.31 - math.cos(a) * .165
        k = float(st(-math.cos(a), .10, .8))
        y = min(at(x, min(z, 1.40)), at(x * .9, min(z, 1.38))) - .034 * (z < 1.36)
        c.join(c.ball((x, y - .006 + (.092 - y) * k, z), .0082))
    return slimmed(P.sculpt(c, 'beads', fuzz(hexed(0x5a3018), .3), 0))


def longhua():
    """龙华：旗装没有立领，脖子上围一条窄白绸，一头掖进大襟。"""
    ring_ = Q.ring(WHITE, high=.026, r=(.058, .061), low=1.436)
    face = face_of('dress')
    at = lambda x, z: face(x * .80, z * .90)
    line = [(.004, 1.446), (-.004, 1.415), (-.022, 1.385), (-.040, 1.362)]
    pts = np.array([(x, min(at(x, z), -.050) - .003, z) for x, z in line])
    end = P.strip('tuck', pts, np.tile(A(1, 0, .3), (4, 1)), np.tile(A(0, -1, .2), (4, 1)), [.026, .026, .022, .014], P.weave(WHITE, .85), None, .0010, 2, m=5, thick=.0016, fine=14)
    return slimmed(fuse('longhua', [ring_, end]), True)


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
    'liang': (liang, 2, 2700, 250), 'teng': (lambda: liang(hexed(0xa8884e), False), 2, 1900, 210), 'guanxia': (lambda: nuan(hexed(0x161c2a), 1., 1.2, .12), 2, 1800, 220),
    'nuan': (nuan, 2, 2000, 220), 'guan': (lambda: nuan(hexed(0x3a2318), 1., 1.35), 2, 2000, 220), 'ling': (ling, 2, 260, 40), 'lanling': (lanling, 2, 260, 40), 'guapi': (guapi, 2, 900, 130), 'maotou': (maotou, 2, 4600, 170), 'bianmao': (bianmao, 2, 6600, 260), 'zhan': (zhan, 2, 800, 130), 'dou': (dou, 2, 900, 140),
    'kui': (kui, 2, 2200, 300), 'lamahat': (lamahat, 2, 1100, 160), 'erba': (erba, 2, 2400, 320), 'hua': (lambda: hua(False), 2, 520, 50), 'zhu': (lambda: hua(True), 2, 1500, 130), 'jiazi': (jiazi, 2, 2600, 340), 'lachi': (lachi, 2, 2600, 340), 'ji': (ji, 2, 2200, 280), 'shu': (shu, 2, 1000, 150), 'zhuaji': (zhuaji, 2, 1800, 240),
    'bian': (bian, 1, 1300, 110), 'chao': (lambda: chao('coat'), 1, 1700, 170), 'chaonv': (lambda: chao('dress'), 1, 1700, 170), 'dao': (dao, 0, 420, 70), 'pan': (pan, 1, 1500, 220), 'beads': (beads, 1, 900, 110), 'longhua': (longhua, 1, 420, 60),
    'tiao': (lambda: carried('yoke'), 1, 1700, 380), 'zhang': (zhang, 4, 200, 60), 'mao': (mao, 4, 460, 90),
}


# 冬天的帽子：暖帽、薰貂冠、毡帽。城里、园子里都是夏天的树，全城戴夏帽；这几样另存一箱，网页不下载
WINTER = ('nuan', 'guan', 'zhan')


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


def export(names=None, turn=''):
    """每样单独存一份在 work 里，改了哪样只重做哪样，最后拼成一箱。"""
    shelf = WORK / 'qing-gear'
    shelf.mkdir(parents=True, exist_ok=True)
    for name in names or THINGS:
        _, how, near_, far = THINGS[name]
        stamp = shelf / f'{name}.ok'
        if turn and stamp.exists() and stamp.read_text() == turn:
            continue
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
        stamp.write_text(turn)
        say(name, len(made[name][0]['position']), '点')
    box = {}
    for name in THINGS:
        if (shelf / f'{name}.pkl').exists():
            box.update(pickle.loads((shelf / f'{name}.pkl').read_bytes()))
        else:
            say('缺', name)
    where = OUT / 'qing'
    where.mkdir(parents=True, exist_ok=True)
    winter = lambda name: name.split('~')[0] in WINTER
    write(where / 'gear.bin', {k: v for k, v in box.items() if not winter(k)}, {'long': LONG})
    write(where / 'gear-winter.bin', {k: v for k, v in box.items() if winter(k)}, {})


def flat(ob, bone):
    n = len(ob.data.vertices)
    b, w = np.zeros((n, 4), 'u1'), np.zeros((n, 4), 'u1')
    b[:, :2], w[:, 0] = bone, 255
    return b, w
