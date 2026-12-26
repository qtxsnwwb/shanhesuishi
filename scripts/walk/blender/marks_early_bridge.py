"""浮桥：永桥、朱雀航用同一套搭法。"""
from marks_early_lib import *  # noqa: F401,F403


# 桥板的几种旧木色：靠边的、边和当中之间的、当中踩亮的、浸过水的。料子本身偏白，这里压下来
WORN = (0x5c4a38, 0x705b45, 0x8a7053, 0x4e4133)


def floating_bridge(S, long, wide=8., rise=.3, m=7):
    """一条条船横着排开，上头铺木板。x 顺着桥。"""
    deck = lambda x: rise * (1 - (2 * x / long) ** 2)
    e = Part()
    n = 4 if S.far else int(long / .42)
    rng = np.random.default_rng(int(long * 10 + wide))
    for i in range(n):
        a, b = -long / 2 + long * i / n, -long / 2 + long * (i + 1) / n
        y, half = deck((a + b) / 2), wide / 2 - (0 if S.far else .05 * (i * 7 % 3))
        if S.far:
            cuts, tones = [-half, -half * .45, half * .45, half], [WORN[1], WORN[2], WORN[1]]
        else:  # 一排板拼几段：当中人踩车碾磨得浅，两边深，靠边的常溅水，留着水渍
            tread, rim = half * rng.uniform(.34, .60, 2), half * rng.uniform(.74, .93, 2)
            cuts = [-half, -rim[0], -tread[0], tread[1], rim[1], half]
            damp = rng.random(5) < (.45, .20, .06, .20, .45)
            tones = [WORN[3 if d else k] for d, k in zip(damp, (0, 1, 2, 1, 0))]
            if rng.random() < .16:  # 整排换过的，或者格外旧的
                tones = [WORN[int(rng.integers(1, 3))]] * 5
        for z0, z1, tone in zip(cuts, cuts[1:], tones):
            S.box('timber', (b - a) - (0 if S.far else .03), .12, z1 - z0, ((a + b) / 2, y - .12, (z0 + z1) / 2), color=tone, skip='b' if S.far else 'f' * int(z1 < half) + 'k' * int(z0 > -half))
    k = 6 if S.far else 14
    for s in (1, -1):
        for i in range(k):
            a, b = -long / 2 + long * i / k, -long / 2 + long * (i + 1) / k
            for u, t in ((.5, .08), (.98, .1)):
                e.beam((a, deck(a) + u, s * (wide / 2 - .12)), (b, deck(b) + u, s * (wide / 2 - .12)), t, t, skip='tb')
            e.box(.13, 1.1, .13, (a, deck(a), s * (wide / 2 - .12)))
        S.block(0, s * (wide / 2 - .12), long, .2, 1.2)
    S.put('wood', e)
    for i in range(m):
        x = (i - (m - 1) / 2) * (long - 7.5) / m
        boat(S, x, 0, wide + 4.2, 1.9, .75, 0, min(-.12, deck(x) - .9))
    if not S.far:  # 拴船的大缆
        for s in (1, -1):
            r = Part()
            for i in range(24):
                a, b = -long / 2 + long * i / 24, -long / 2 + long * (i + 1) / 24
                f = lambda x: deck(x) - .3 - .10 * math.sin((x + long / 2) / long * math.pi * m) ** 2
                r.beam((a, f(a), s * (wide / 2 + .5)), (b, f(b), s * (wide / 2 + .5)), .1, .1, skip='tb')
            S.put('dark', r)
