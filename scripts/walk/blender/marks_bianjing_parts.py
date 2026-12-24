"""汴京、临安都用得着的几样：朱红杈子、敞亭、太湖石。"""
from marks_late_lib import *  # noqa: F401,F403

GLAZE, GLAZE2 = 0x35684f, 0x2a5642
SKIN = dict(tile='pot', color=GLAZE, trim='pot', tcolor=GLAZE2)


def fence(S, x, z, long, turn=0.):
    """朱红杈子：拦人马的木栅。"""
    with S.at(x, 0, z, turn):
        p = Part()
        n = max(2, round(long / .32))
        if S.far:
            p.box(long, .9, .06, (0, .1, 0), skip='blr')
        else:
            for i in range(n):
                X = (i + .5 - n / 2) * long / n
                p.beam((X - .12, .02, .22), (X + .1, 1.25, -.05), .055, .055, skip='tb')
                p.beam((X + .12, .02, -.22), (X - .1, 1.25, .05), .055, .055, skip='tb')
            p.box(long, .09, .09, (0, .66, 0))
        S.put('timber', p, color=0xa8321f)
        S.block(0, 0, long, .4, 1.1)


def hall_open(S, w, d, h, kind, y=0., nx=1, nz=1, **kw):
    """敞亭：只有柱子和顶。"""
    with S.at(0, y, 0):
        pillars(S, w, d, h, nx, nz, .8)
        for q, (long, off) in enumerate(((w, d / 2), (d, w / 2)) * 2):
            S.box('wood', long + .3, .3, .2, Y(q * math.pi / 2) @ A(0, h - .3, off), q * math.pi / 2)
        for x in (-1, 1):
            for z in (-1, 1):
                S.block(x * w / 2, z * d / 2, .4, .4, h)
        hh = dougong(S, w, d, h, nx, nz, 1, .7)
        with S.at(0, h + hh, 0):
            roof(S, w + 2.6, d + 2.6, (d + 2.6) * .42, kind, over=1.3, **{**SKIN, **kw})


def taihu(seed, h, wide, faces):
    """太湖石：瘦、皱、漏、透。"""
    rng = np.random.default_rng(seed)
    st = h / 95
    c = Clay((-wide, -wide * .75, -.1), (wide, wide * .75, h * 1.03), st)
    x = y = 0.
    pts, rad = [], []
    for i in range(6):
        t = i / 5
        pts.append((x, y, h * t * .87))
        rad.append(wide * (.62 - .22 * t + .16 * math.sin(i * 2.1 + seed)) * (.42 if i == 5 else 1))
        x += (rng.random() - .5) * wide * .38
        y += (rng.random() - .5) * wide * .22
    c.join(c.path(pts, rad, (1, .72, 1), fine=4))
    for i in range(5):  # 旁出的峰头
        a, z = rng.random() * 6.28, h * (.35 + .55 * rng.random())
        c.join(c.path([(0, 0, z - h * .15), (math.cos(a) * wide * .5, math.sin(a) * wide * .35, z), (math.cos(a) * wide * .66, math.sin(a) * wide * .42, min(h * .97, z + h * .16))], [wide * .3, wide * .24, wide * .09], fine=3), wide * .12)
    p = np.stack(np.broadcast_arrays(c.x, c.y, c.z), -1).reshape(-1, 3)
    n = noise(p, 2.6 / wide, seed).reshape(c.d.shape) * wide * .16 + noise(p, 6.5 / wide, seed + 4).reshape(c.d.shape) * wide * .06
    c.d = (c.d + n).astype('f4')
    for i in range(int(9 + h)):  # 窟窿
        z = h * (.12 + .8 * rng.random())
        a = rng.random() * 1.2 - .6
        r = wide * (.07 + .1 * rng.random())
        o = (rng.random() - .5) * wide * .8
        c.cut(c.path([(o - math.sin(a) * wide * .2, -wide, z - r), (o, 0, z), (o + math.sin(a) * wide * .2, wide, z + r)], [r * 1.15, r * .8, r * 1.15], (1, 1, 1.35)), wide * .05)
    c.keep(-c.z)
    return carved(c, f'rock{seed}', faces, 1, 1, 65)


def rock(S, seed, h, wide, faces, at, turn=0., color=0x9aa3a0):
    if S.far:
        S.put('tint', once(('rockfar', seed), lambda: part_of(taihu(seed, h, wide, 120))), at, turn, color=color)
    else:
        S.put('tint', once(('rock', seed), lambda: part_of(taihu(seed, h, wide, faces))), at, turn, color=color)
    S.block(at[0], at[2], wide * 1.05, wide * .8, h * .8, 0, turn)
