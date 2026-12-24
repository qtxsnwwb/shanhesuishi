"""六张脸：三男三女，各有各的眉眼和发式。都是凭空捏的，不照着哪个真人。
用法：blender -b --factory-startup -P heads.py -- only=scholar look=fsb
坐标以头的中心为原点，脸朝 -y。"""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from kit import *  # noqa: E402,F403

HEAD = A(0, 0, 1.585)
FACES = {
    # 男：书生（温和）、侠客（英气）、公子（清秀）
    'scholar': dict(name='书生', skin=0xdcab88, jaw=.0425, chin=.0130, brow=(.0042, .12, -.0010), eye=(.0174, .0060), nose=.0076, lip=(.0192, .42), style='knot'),
    'ranger': dict(name='侠客', skin=0xc8946d, jaw=.0445, chin=.0140, brow=(.0050, .22, -.0025), eye=(.0174, .0055), nose=.0080, lip=(.0196, .34), style='tail', stubble=.35, strong=1),
    'noble': dict(name='公子', skin=0xe6bb9a, jaw=.0410, chin=.0122, brow=(.0042, .17, -.0012), eye=(.0180, .0062), nose=.0072, lip=(.0184, .55), style='flow'),
    # 女：仕女（端庄）、侠女（利落）、少女（灵动）
    'lady': dict(name='仕女', skin=0xecc3a6, female=1, jaw=.0375, chin=.0108, brow=(.0030, .05, .0002), eye=(.0182, .0070), nose=.0066, lip=(.0168, .85), style='bun'),
    'swords': dict(name='侠女', skin=0xdfb08d, female=1, jaw=.0385, chin=.0110, brow=(.0033, .15, -.0006), eye=(.0184, .0066), nose=.0067, lip=(.0172, .75), style='sweep'),
    'girl': dict(name='少女', skin=0xf0cab0, female=1, jaw=.0380, chin=.0105, brow=(.0031, .0, .0006), eye=(.0186, .0080), nose=.0062, lip=(.0158, .72), style='twin', round=1),
}
INK = hexed(0x15100e)
EYE = (.0302, -.0597, .0010)
BALL = .0210


def slit(s, look, u, top=True, grow=0.):
    """眼缝边上的一点，u 从里眼角 -1 到外眼角 1。"""
    w, h = look['eye']
    tilt = .16 if look.get('female') or look.get('strong') else .11
    x = w * u
    v = max(0., 1 - abs(u) ** 2.3) ** .62
    z = (h + grow) * v * (1 + (.12 if top else 0) * -u) if top else -(h * .78 + grow) * v * (1 + .22 * u)
    z += x * tilt
    y = -math.sqrt(max(1e-6, (BALL + .0016) ** 2 - x * x - z * z))
    return np.array([s * (EYE[0] + x), EYE[1] + y, EYE[2] + z])


def face(look):
    f, jaw, chin = look.get('female'), look['jaw'], look['chin']
    w = .945 if f else .985
    c = Clay((-.09, -.122, -.2), (.09, .122, .13), .0014)
    c.join(c.egg((0, .013, .030), (.0715 * w, .090, .083)))
    c.join(c.egg((0, -.020, -.0345), (.0520 * w, .0575, .0565)), .045)
    c.join(c.egg((0, -.052, .040), (.050 * w, .0335, .040)), .04)  # 额头饱满
    for s in (1, -1):
        c.join(c.rod((s * jaw, .006, -.044), (0, -.056, -.0800), .0125 if f else .0145, chin * .92), .036)
        c.join(c.ball((s * .040 * w, -.0545, -.0185), .0165 if not look.get('round') else .0190), .045)
        if look.get('round'):
            c.join(c.ball((s * .034, -.051, -.042), .0175), .04)
        elif look.get('strong'):
            c.cut(c.egg((s * .060, -.050, -.048), (.009, .018, .015)), .032)
    c.join(c.ball((0, -.0635, -.0835), chin), .024)
    ridge = .0065 if f else .0086 if look.get('strong') else .0078
    c.join(c.path([(-.042, -.066, .019), (-.018, -.0755, .0205), (0, -.0750, .018), (.018, -.0755, .0205), (.042, -.066, .019)], [ridge] * 5), .022)
    for s in (1, -1):
        c.cut(c.egg((s * .0315, -.0925, .0015), (.0200, .0115, .0120)), .018)
    n = look['nose']
    c.join(c.path([(0, -.0800, .0165), (0, -.0900, -.003), (0, -.1010, -.0225)], [n * .46, n * .48, n * .72]), .0120)
    c.join(c.ball((0, -.1016, -.0232), n * .64), .0065)
    for s in (1, -1):
        c.join(c.ball((s * n * 1.02, -.0888, -.0262), n * .55), .0068)
        c.cut(c.egg((s * n * .58, -.0945, -.0322), (.0024, .0040, .0018)), .003)
    lw = look['lip'][0]
    c.join(c.egg((0, -0.0709, -0.0540), (.024, .0140, .018)), .026)
    full = 1.12 if f else 1.
    c.join(c.path([(-lw, -0.0752, -.0520), (-lw * .55, -0.0830, -0.0517), (-.0032, -0.0862, -0.0496), (0, -0.0858, -0.0505), (.0032, -0.0862, -0.0496), (lw * .55, -0.0830, -0.0517), (lw, -0.0752, -.0520)], [.0014, .0032 * full, .0037 * full, .0034, .0037 * full, .0032 * full, .0014]), .0036)
    c.join(c.path([(-lw * .82, -0.0759, -0.0575), (-lw * .38, -0.0836, -0.0607), (lw * .38, -0.0836, -0.0607), (lw * .82, -0.0759, -0.0575)], [.0018, .0046 * full, .0046 * full, .0018]), .0040)
    c.cut(c.egg((0, -.0925, -0.0395), (.0028, .0045, .0075)), .005)
    for s in (1, -1):
        ball = np.sqrt((c.x - s * EYE[0]) ** 2 + (c.y - EYE[1]) ** 2 + (c.z - EYE[2]) ** 2)
        ew, eh = look['eye']
        tilt = .16 if f or look.get('strong') else .11
        u = (c.x * s - EYE[0]) / ew
        v = np.maximum(0, 1 - np.abs(u) ** 2.3) ** .62
        zc = c.z - EYE[2] - (c.x * s - EYE[0]) * tilt
        hole = np.maximum(zc - eh * v * (1 - .12 * u), -zc - eh * .78 * v * (1 + .22 * u))
        hole = np.maximum(hole, (np.abs(u) - 1) * .01)
        opening = np.maximum(np.maximum(hole, c.y + .060), ball - .03)
        c.join(ball - (BALL + .0010), .012)
        c.cut(opening, .0012)
        ear = c.egg((s * .0745 * w, .015, -.008), (.0055, .0150, .027), rot('z', s * -.32) @ rot('x', -.15))
        ear = np.maximum(ear, -c.egg((s * .0805 * w, .011, -.005), (.0050, .0088, .0175), rot('z', s * -.32)))
        c.join(ear, .007)
    c.join(c.rod((0, .024, -.050), (0, .032, -.19), .0340 if f else .0425, .0375 if f else .0490), .03)
    if not f:
        c.join(c.ball((0, -.015, -.132), .0080), .018)
    for s in (1, -1):
        c.join(c.rod((s * .037, .024, -.055), (s * .009, -.004, -.178), .007, .007), .024)
    tone = hexed(look['skin'])
    red = np.array([.56, .105, .095]) if f else np.array([.46, .17, .135])

    def ink(p, n):
        x, y, z = p.T
        ax, front = np.abs(x), st(-y, .03, .06)
        k = 1 + .025 * noise(p, 90, 1) + .02 * noise(p, 260, 2) + .03 * noise(p, 28, 4)
        rgb = np.outer(k, tone)
        warm = np.exp(-(((ax - .041) / .017) ** 2 + ((z + .022) / .015) ** 2)) * front * (.85 if f else .30) + np.exp(-((x / .010) ** 2 + ((z + .026) / .010) ** 2)) * front * .28 + st(ax, .066, .075) * .3
        rgb *= 1 + warm[:, None] * np.array([.05, -.22, -.17])
        up = z + .0547 + (ax / lw) ** 2 * -.0024
        edge = np.where(up > 0, .0052 * (1 - (ax / lw) ** 1.8) + .0006 - .0010 * np.exp(-(ax / .0022) ** 2), .0098 * np.sqrt(np.clip(1 - (ax / (lw * .92)) ** 2, 0, 1)))
        lip = st(edge - np.abs(up), -.0006, .0010) * (ax < lw * 1.02) * (y < -.070)
        rgb += (red * (1 + .12 * noise(p * np.array([3, 1, .5]), 500, 3))[:, None] - rgb) * (lip * (.35 + look['lip'][1] * .55))[:, None]
        gap = np.exp(-((z + .0555 - (ax / lw) ** 2 * .0026) / .0009) ** 2) * (ax < lw) * (y < -.066)
        rgb *= (1 - .62 * gap)[:, None]
        # 眉
        bw, slope, lift = look['brow']
        t = np.clip((ax - .0125) / .0375, 0, 1)
        line = .0190 + lift + slope * .040 * np.minimum(t, .72) / .72 * .5 + (.0020 if f else .0012) * np.sin(np.minimum(t / .72, 1) * math.pi * .5) - np.maximum(0, t - .72) * .020
        thick = bw * np.minimum(1, .50 + t * 1.8) * (1 - np.maximum(0, t - .55) / .45 * .82)
        brow = st(thick - np.abs(z - line), -.0011, .0009) * st(ax, .0112, .0165) * st(-ax, -.0510, -.0475) * front
        brow *= (.45 + .55 * st(t, .0, .30)) * (.92 + .12 * noise(p * np.array([1, 1, .5]), 500, 9))
        grey = look.get('hair', INK)
        rgb += (grey * 1.6 - rgb) * np.clip(brow * (.72 if f else .88), 0, 1)[:, None]
        # 眼周
        ex, ez = ax - EYE[0], z - EYE[2] - (ax - EYE[0]) * .13
        crease = np.exp(-((ez - look['eye'][1] * np.sqrt(np.clip(1 - (ex / .0185) ** 2, 0, 1)) - .0030) / .00075) ** 2) * (np.abs(ex + .001) < .0150) * (y < -.060) * front
        rgb *= 1 - crease[:, None] * np.array([.30, .38, .38])
        rim = np.sqrt((ex / (look['eye'][0] + .001)) ** 2 + (ez / (look['eye'][1] + .0005)) ** 2)
        near = (y < -.060) * front
        rgb *= (1 - .55 * np.exp(-((rim - 1.05) / .16) ** 2) * near * np.where(ez > 0, 1, .35))[:, None]
        bag = np.exp(-((ez + look['eye'][1] * .8 + .0034) / .0015) ** 2) * (np.abs(ex) < .0125) * near
        rgb *= 1 + bag[:, None] * np.array([.10, .07, .06])
        under = np.exp(-((ez + look['eye'][1] * .8 + .0066) / .0012) ** 2) * (np.abs(ex) < .0120) * near
        rgb *= 1 - under[:, None] * np.array([.05, .10, .10])
        lid = np.exp(-(((ex - .002) / .016) ** 2 + ((ez - .0085) / .0042) ** 2)) * near
        rgb *= 1 - lid[:, None] * (np.array([.04, .30, .26]) if f else np.array([.10, .15, .15]))
        if f:
            wing = np.exp(-(((ex - .0150) / .0060) ** 2 + ((ez - .0035) / .0042) ** 2)) * near
            rgb += (np.array([.52, .16, .12]) - rgb) * (wing * .38)[:, None]
        else:
            beard_ = st(-z, .048, .078) * st(-y, -.02, .03) * (z > -.12) * (1 - lip) + np.exp(-(((ax - .009) / .013) ** 2 + ((z + .0430) / .0042) ** 2)) * front
            rgb *= 1 - np.clip(beard_, 0, 1)[:, None] * np.array([.14, .10, .05]) * (.35 + look.get('stubble', 0) * (1.6 + 1.2 * noise(p, 1100, 5)))[:, None] if look.get('stubble') else 1 - np.clip(beard_, 0, 1)[:, None] * np.array([.05, .035, .015])
        if look.get('mark'):  # 花钿
            r, a = np.hypot(x, z - .0375), np.arctan2(x, z - .0375)
            rgb[(r < .0048 * (.62 + .38 * np.abs(np.cos(a * 2)))) & (y < -.06)] = (.50, .05, .035)
        # 发际线往里渐渐变密
        rim_ = st(opening_field(p), .0042, -.001) * .8 * st(z, .000, .030) * st(-ax, -.0695, -.064)
        if look.get('bald'):
            scalp_ = st(-opening_field(p), -.004, .008) * st(z, -.05, .01) * st(-ax, -.071, -.066)
            rgb *= 1 - .38 * scalp_[:, None] * np.array([1, .9, .8])
        else:
            rgb += (grey - rgb) * np.clip(rim_, 0, 1)[:, None]
        if look.get('old'):
            crease_ = np.clip(np.sin(z * 760 + np.sin(x * 55) * 1.1), 0, 1) ** 3 * st(z, .030, .036) * st(-z, -.058, -.050) * front * .8 + np.exp(-((ax - .029 + (z + .034) * .55) / .0016) ** 2) * (z < -.026) * (z > -.062) * front * .9 + np.exp(-((ez + .0125 + np.abs(ex) * .12) / .0013) ** 2) * (np.abs(ex) < .012) * front * .8
            rgb *= 1 - .24 * np.clip(crease_, 0, 1.2)[:, None]
        return rgb, np.zeros(len(p))
    out = [paint_points(c.mesh('face', 2), ink)]
    for s in (1, -1):
        e = Clay((s * EYE[0] - .0188, -.084, -.0095), (s * EYE[0] + .0188, -.060, .0125), .0009)
        e.join(e.ball((s * EYE[0], EYE[1], EYE[2]), BALL - .0004))
        out.append(paint_points(e.mesh('eye', 1), lambda p, n, s=s: iris(p, s, look)))
        # 睫毛和眼线：上眼皮一道，外角略挑
        l = Clay((s * EYE[0] - .021, -.092, -.010), (s * EYE[0] + .021, -.056, .014), .00065)
        pts = [slit(s, look, u_, True, .0002) + A(0, -.0006, 0) for u_ in np.linspace(-.93, 1., 13)]
        if f:
            pts.append(pts[-1] + A(s * .0030, .0014, .0021))
        l.join(l.path([tuple(q) for q in pts], [.00055 + (.00085 if f else .00050) * math.sin(min(1, i / 9) * math.pi * .5) * (1 if i < 13 else .4) for i in range(len(pts))], k=.0008))
        out.append(paint_points(l.mesh('lash', 0), lambda p, n: (np.tile(INK * .6, (len(p), 1)), np.zeros(len(p)))))
    return fuse('face', out)


def iris(p, s, look):
    cx = s * EYE[0] - s * .0004
    x, z = p[:, 0] - cx, p[:, 2] - EYE[2] - .0004
    r, a = np.hypot(x, z), np.arctan2(z, x)
    R = .0080 if look.get('female') else .0073
    white = np.array([.70, .66, .62]) * (1 - .22 * st(np.abs(x), .010, .0170)[:, None]) * (1 - .38 * st(z, .001, .0065)[:, None])
    brown = np.outer(.75 + .35 * np.sin(a * 23) * np.sin(a * 9 + 1) + .9 * st(-z, -.001, .005), np.array([.075, .034, .016]))
    rgb = white + (brown - white) * st(R - r, -.0004, .0004)[:, None]
    rgb *= 1 - .75 * (np.exp(-((r - R) / .0009) ** 2))[:, None]
    rgb = np.where((r < R * .44)[:, None], .006, rgb)
    rgb[(np.hypot(x + .0021, z - .0024) < .00155)] = 1.0
    rgb[(np.hypot(x - .0020, z + .0022) < .0007)] = .55
    rgb[p[:, 1] > -.062] = .5
    return rgb, np.zeros(len(p))


def paint_points(ob, ink):
    p, n = points(ob), normals(ob)
    rgb, dye = ink(p, n)
    return colour(ob, np.concatenate([np.clip(rgb, 0, 1), np.reshape(dye, (-1, 1))], 1))


def opening_field(p):
    """离脸的边界多远：里面是负。脸是上圆下尖的一圈。"""
    x, y, z = p.T
    d = np.sqrt((x / .0655) ** 2 + ((y + .100) / .092) ** 2 + ((z + .030) / .1010) ** 2)
    return -(d - 1) * .075


# ---------- 头发：一缕缕朝发髻梳过去 ----------
KNOT = A(0, .052, .108)


def combed(c, p=None):
    """梳向发髻的纹路。"""
    n = (KNOT - A(0, .013, .02))
    n = n / np.linalg.norm(n)
    e2 = np.cross(n, A(1, 0, 0))
    X, Y, Z = (c.x, c.y, c.z) if p is None else p.T
    vx, vy, vz = X - KNOT[0], Y - KNOT[1], Z - KNOT[2]
    a = np.arctan2(vx, vx * 0 + vy * e2[1] + vz * e2[2])
    return a


def scalp(c):
    grow = .0085
    d = c.egg((0, .013, .030), (.0700 + grow, .090 + grow, .083 + grow))
    d = smin(d, c.egg((0, .046, -.030), (.052 + grow, .048 + grow, .048)), .03)
    d = smin(d, c.egg((0, -.052, .040), (.050 + grow * .5, .0335 + grow * .5, .040 + grow * .5)), .04)
    opening = (np.sqrt((c.x / .0655) ** 2 + ((c.y + .100) / .092) ** 2 + ((c.z + .030) / .1010) ** 2) - 1) * .075
    d = -smin(-d, opening, .008)
    for s in (1, -1):
        d = -smin(-d, c.egg((s * .076, .013, -.012), (.014, .0175, .029)), .005)
        d = smin(d, c.path([(s * .0690, -.0130, .022), (s * .0695, -.0125, -.004), (s * .0670, -.0135, -.020)], [.0060, .0032, .0010]), .008)
    a = combed(c)
    lock = np.sin(a * 21 + np.sin(a * 5) * 2) * .5 + np.sin(a * 47 + 1) * .3 + np.sin(a * 96) * .2
    return d - .0011 * lock


def tress(c, pts, radii, flat=(1, 1, 1), lanes=9, k=.012, wave=.0022):
    """一把头发，表面有顺着走的发丝。"""
    d = c.path(pts, radii, flat, .004, 5)
    a = np.arctan2(c.x - np.interp(c.z, *track(pts, 0)), c.y - np.interp(c.z, *track(pts, 1)))
    d = d - wave * (np.sin(a * lanes + c.z * 7) * .55 + np.sin(a * lanes * 2.3 + 1 + c.z * 11) * .3 + np.sin(a * lanes * 4.7) * .15)
    c.join(d, k)


def track(pts, axis):
    order = sorted(pts, key=lambda q: q[2])
    return [q[2] for q in order], [q[axis] for q in order]


def ring(c, centre, r, tube, turn, k=.004, squash=.9):
    pts = [tuple(np.asarray(turn) @ np.array([math.cos(a) * r, math.sin(a) * r * squash, 0]) + centre) for a in np.linspace(0, 2 * math.pi, 21)]
    c.join(c.path(pts, [tube] * 21, k=.001), k)


def lock(c, pts, radii, n=7, spread=1., flat=(1, 1, 1), k=.0022, fine=5, seed=1, ends=.10):
    """一绺头发：好几股细的并在一起，各有各的起伏，发梢散开。"""
    pts, radii = curve(pts, radii, fine)
    rnd = np.random.RandomState(seed)
    way = np.gradient(pts, axis=0)
    way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-6)
    out = pts - A(0, .015, .02)
    side = np.cross(way, out)
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
    deep = np.cross(side, way)
    t = np.linspace(0, 1, len(pts))[:, None]
    for i in range(n):
        u = (i + .5) / n * 2 - 1
        v = rnd.uniform(-.35, .35)
        wob = np.sin(t * rnd.uniform(3, 7) + rnd.uniform(0, 6)) * .14
        q = pts + (side * flat[0] * (u * .92 + wob) + deep * flat[1] * (v + (1 - u * u) * .35)) * radii[:, None] * spread
        cut = max(4, int(len(q) * (1 - rnd.uniform(0, ends))))
        thick = np.maximum(radii * 1.55 / n ** .72, STEP[0] * .95) * rnd.uniform(.85, 1.15)
        thick *= np.clip((1.02 - t[:, 0] * len(q) / cut) * 5, .55, 1)
        c.join(c.path([tuple(z) for z in q[:cut]], list(thick[:cut]), k=k * .5), k)


def hair(style, female, step=.0019, tint=(.0135, .0095, .0080)):
    low = -.46 if style in ('flow', 'tail', 'sweep', 'twin', 'bun') else -.16
    c = Clay((-.125, -.108, low), (.125, .185, .235), step)
    c.join(scalp(c))
    tilt = rot('x', -.45)
    # 中分，两边蓬起来往后拢
    swoop = {'knot': .9, 'flow': 1.1, 'tail': .9, 'sweep': 1., 'bun': 1.15, 'twin': .9}.get(style, 0)
    if swoop:
        for s in (1, -1):
            for j, (h0, back) in enumerate(((.0, 0.), (.012, .022), (.020, .046))):
                pts = [(s * .004, -.076 + back, .0985 + h0 * .7), (s * .030, -.0815 + back, .0930 + h0 * .6), (s * .058, -.064 + back, .064 + h0), (s * .0735, -.034 + back, .030 + h0), (s * .0745, .012 + back * .6, .018 + h0), (s * .056, .060, .050 + h0)]
                lock(c, pts, [.007 * swoop, .0125 * swoop, .0140 * swoop, .0125, .011, .008], 7, 1, (1.05, .42), seed=11 + j + (s > 0) * 5, ends=.0)
    front = lambda s, long, out, seed, fat=1.: lock(c, [(s * .010, -.076, .1010), (s * .040, -.0935, .078), (s * .0640, -.0830, .040), (s * (.0725 + out), -.0660, -.004), (s * (.0700 + out), -.0600, -.045), (s * (.0640 + out), -.0620, -long)], [.0045, .0085 * fat, .0085 * fat, .0070 * fat, .0050 * fat, .0018], 5, 1, (1, .5), seed=seed, ends=.25)
    if style in ('knot', 'flow'):
        c.join(c.egg(tuple(KNOT + A(0, .006, .020)), (.028, .029, .031), tilt), .010)
        ring(c, KNOT + A(0, .0, -.002), .025, .0080, tilt)
    if style == 'knot':
        lock(c, [(.006, -.078, .098), (.034, -.094, .076), (.057, -.086, .046), (.066, -.072, .012)], [.003, .0055, .0050, .0015], 4, 1, (1, .5), seed=3, ends=.3)
        lock(c, [(-.006, -.078, .098), (-.036, -.094, .074), (-.060, -.084, .040)], [.003, .0050, .0015], 3, 1, (1, .5), seed=4, ends=.3)
    if style == 'flow':
        for x, w, s0 in ((0, .034, 21), (.036, .026, 22), (-.036, .026, 23)):
            lock(c, [(x, .080, .035), (x * 1.15, .096, -.05), (x * 1.2, .108, -.16), (x * 1.1, .116, -.28), (x * .8, .112, -.42)], [w * .8, w, w, w * .9, w * .35], 9, 1, (1, .45), .003, 5, s0, .16)
        front(1, .150, .004, 31)
        front(-1, .135, .004, 32)
    if style in ('tail', 'sweep'):
        base = KNOT + A(0, .012, .008)
        ring(c, base, .0180, .0075, rot('x', -.9))
        for i, x in enumerate((-.012, .012, 0)):
            lock(c, [tuple(base), tuple(base + A(x, .038, .030)), tuple(base + A(x * 1.4, .068, -.004)), (x * 2., .136, -.05), (x * 2.2, .142, -.17), (x * 1.8, .132, -.29), (x + .006, .120, -.40)], [.013, .017, .021, .024, .023, .018, .005], 8, 1, (1, .75), .003, 6, 41 + i, .18)
        if style == 'tail':  # 侧分，一边的刘海搭到眉上
            lock(c, [(-.016, -.074, .103), (.010, -.096, .088), (.038, -.0985, .058), (.0560, -.0885, .026), (.0660, -.0720, -.006)], [.005, .0100, .0100, .0070, .0018], 7, 1, (1, .45), seed=51, ends=.35)
            front(-1, .050, .002, 52, .8)
        else:
            front(1, .105, .003, 53)
            front(-1, .115, .003, 54)
            for i, x in enumerate((-.024, -.009, .010, .026)):  # 空气刘海
                lock(c, [(x * .4, -.076, .098), (x * .8, -.0965, .078), (x * 1.15, -.0990, .050), (x * 1.35, -.0945, .027)], [.0025, .0040, .0034, .0012], 3, 1, (1, .4), seed=60 + i, ends=.3)
    if style == 'bun':  # 低低的云髻，留两绺
        c.join(c.egg((0, .078, .070), (.046, .040, .044)), .018)
        for i, (r0, t0, z0) in enumerate(((.034, .020, .0), (.024, .017, .020), (.012, .014, .034))):
            m = rot('x', -.95 - i * .1)
            pts = [tuple(m @ np.array([math.cos(a + i) * r0, math.sin(a + i) * r0 * .92, 0]) + A(0, .092 + z0 * .7, .082 + z0 * .6)) for a in np.linspace(0, 2 * math.pi, 15)]
            lock(c, pts, [t0 * .85] * 15, 6, 1, (1, .8), .003, 2, 71 + i, 0)
        lock(c, [(0, .098, .040), (.012, .108, -.04), (.020, .110, -.15), (.012, .106, -.27)], [.022, .024, .020, .005], 8, 1, (1, .5), .003, 5, 75, .2)
        front(1, .165, .004, 76)
        front(-1, .150, .004, 77)
    if style == 'twin':
        for s in (1, -1):
            c.join(c.egg((s * .056, .036, .104), (.024, .025, .024)), .008)
            for i, (r0, tilt_) in enumerate(((.0225, .55), (.0150, .55))):
                m = rot('y', s * tilt_)
                pts = [tuple(m @ np.array([math.cos(a) * r0, math.sin(a) * r0, i * .013]) + A(s * .057, .036, .106)) for a in np.linspace(0, 2 * math.pi, 13)]
                lock(c, pts, [.0115] * 13, 5, 1, (1, .8), .003, 2, 81 + i, 0)
            braid = curve([(s * .068, .038, .080), (s * .084, .034, .02), (s * .086, .016, -.07), (s * .080, -.012, -.17), (s * .072, -.030, -.27)], [.009, .0115, .0115, .0100, .0060], 14)
            for m in range(3):  # 三股辫
                ph = np.arange(len(braid[0])) * .62 + m * 2 * math.pi / 3
                q = braid[0] + np.stack([np.sin(ph) * .0075, np.sin(ph * 2) * .0045, ph * 0], 1) * (braid[1] / .0115)[:, None]
                c.join(c.path([tuple(z) for z in q], list(braid[1] * .72), k=.001), .0012)
            front(s, .070, .001, 85 + (s > 0), .7)
        for i, x in enumerate(np.linspace(-.040, .040, 9)):
            lock(c, [(x * .55, -.074, .099), (x * .85, -.0950 + abs(x) * .22, .079), (x * 1.05, -.0985 + abs(x) * .42, .050), (x * 1.10, -.0945 + abs(x) * .42, .0235 + abs(x) * .05)], [.0040, .0060, .0052, .0022], 4, 1, (1, .4), seed=90 + i, ends=.2)

    def ink(p, n):
        a = combed(None, p)
        down = p[:, 2] < -.02
        strand = np.where(down, np.sin(p[:, 0] * 1500 + noise(p, 30, 2) * 6), np.sin(a * 190 + noise(p, 40, 3) * 4))
        k = 1.15 + .35 * strand + .35 * noise(p, 26, 1)
        return np.outer(np.clip(k, .4, 2.2), tint), np.zeros(len(p))
    return paint_points(c.mesh('hair', 1), ink)


def ornaments(style, female):
    c = Clay((-.135, -.11, .02), (.135, .16, .225), .0013)
    gold, silver, red, jade = np.array([.62, .38, .10]), np.array([.50, .50, .50]), hexed(0x9a2a22), hexed(0x9cc0a4)
    tilt = rot('x', -.45)
    kind = gold
    if style in ('knot', 'flow'):  # 小冠、玉簪
        top = KNOT + A(0, .008, .022)
        shell = np.maximum(np.abs(c.egg(tuple(top), (.0335, .0345, .037), tilt)) - .0018, -(c.z - KNOT[2] + (c.y - KNOT[1]) * .45 - .006))
        c.join(np.maximum(shell, c.z - top[2] - .024 + np.abs(c.x) * -.35))
        c.join(c.rod(tuple(top + A(-.062, 0, .0)), tuple(top + A(.062, 0, .002)), .0022, .0026), .001)
        c.join(c.egg(tuple(top + A(.064, 0, .002)), (.0070, .0050, .0055)), .002)
        kind = silver if style == 'knot' else gold
    if style in ('tail', 'sweep'):
        ring(c, KNOT + A(0, .014, .009), .0200, .0062, rot('x', -.9), .001)
        for s in (1, -1):
            c.join(c.path([tuple(KNOT + A(s * .012, .024, .004)), tuple(KNOT + A(s * .036, .058, .010)), tuple(KNOT + A(s * .046, .076, -.045))], [.0050, .0085, .0060], (1, .30, 1), .004, 12), .001)
        kind = red
    if style == 'bun':  # 一侧几朵小花、一支流苏钗
        for cx, cy, cz, size in ((.052, .062, .112, .0095), (.066, .050, .094, .0080), (.040, .072, .128, .0070)):
            for q in np.linspace(0, 2 * math.pi, 6)[:-1]:
                c.join(c.egg((cx + math.cos(q) * size * .5, cy + math.sin(q) * size * .5 - .002, cz + math.sin(q) * size * .75), (size * .52, size * .30, size * .55)), .0008)
            c.join(c.ball((cx + size * .25, cy - size * .5, cz), size * .24))
        c.join(c.rod((.030, .070, .118), (-.078, .040, .104), .0015, .0019), .001)
        c.join(c.egg((-.080, .040, .104), (.0065, .0040, .0060)), .001)
        for m in (-1, 0, 1):
            c.join(c.rod((-.080 + m * .004, .039, .100), (-.082 + m * .005, .036, .058 - abs(m) * -.008), .0009, .0009))
            c.join(c.ball((-.082 + m * .005, .036, .057 + abs(m) * .008), .0021), .0005)
    if style == 'twin':
        for s in (1, -1):
            ring(c, A(s * .058, .034, .086), .0240, .0042, rot('y', s * .55), .001)
            for m in (-1, 1):
                c.join(c.path([(s * .074, .012, .084), (s * .084 + m * .010, .002, .072), (s * .086 + m * .013, .0, .040)], [.0030, .0062, .0045], (1, .32, 1), .004, 10), .001)
        kind = red

    def ink(p, n):
        k = 1 + .15 * noise(p, 120, 1)
        rgb = np.outer(k, kind)
        if style in ('knot', 'flow'):
            rgb[np.abs(p[:, 0]) > .037] = jade
        if style == 'bun':
            on = (p[:, 0] > .034)
            rgb[on] = np.outer(k[on], hexed(0xf0d6cf))
        return rgb, np.zeros(len(p))
    return paint_points(c.mesh('ornament', 1), ink)


STEP = [.0019]


def head(key):
    look = FACES[key]
    parts = [(face(look), 3000), (hair(look['style'], look.get('female'), STEP[0]), 2300), (ornaments(look['style'], look.get('female')), 420)]
    size = .945 if not look.get('female') else .925
    for ob, _ in parts:  # 头小一点，身形才修长；绕脖子根缩
        place(ob, (points(ob) - A(0, .03, -.13)) * size + A(0, .03, -.13))
    return look, parts


SHINE = {}


def main(key, opt):
    clean()
    STEP[0] = .0026 if opt.get('look') else .0019
    look_, parts = head(key)
    say('捏好')
    if opt.get('look'):
        for i, (ob, _) in enumerate(parts):
            dress(ob, paint('Col', .55))
        shots = {'f': ((.0, -1.15, .02), (0, 0, -.015)), 's': ((.62, -.95, .04), (0, 0, -.015)), 'b': ((-.95, .75, .10), (0, .02, -.06))}
        for q in opt['look']:
            eye, at = shots[q]
            look(WORK / f'head-{key}-{q}.jpg', eye, at, (620, 735), 105 if q != 'b' else 75, 16, (48, 0, 22))
        say('图')
        return
    import people
    people.pack(key, 'heads', [(parts[0][0], 2, 3000), (parts[1][0], 'mane', 2300), (parts[2][0], 2, 420, 'gear')], look_, 1024)


if __name__ == '__main__':
    o = args()
    for one in (FACES if o.get('only', 'all') == 'all' else o['only'].split(',')):
        say('——', one)
        main(one, o)
