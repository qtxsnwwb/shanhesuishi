"""浮桥：永桥、朱雀航用同一套搭法。"""
from marks_early_lib import *  # noqa: F401,F403


def floating_bridge(S, long, wide=8., rise=.3, m=7):
    """一条条船横着排开，上头铺木板。x 顺着桥。"""
    deck = lambda x: rise * (1 - (2 * x / long) ** 2)
    p, e = Part(), Part()
    n = 4 if S.far else int(long / .42)
    for i in range(n):
        a, b = -long / 2 + long * i / n, -long / 2 + long * (i + 1) / n
        y = deck((a + b) / 2)
        p.box((b - a) - (0 if S.far else .03), .12, wide - (0 if S.far else .1 * (i * 7 % 3)), ((a + b) / 2, y - .12, 0), skip='' if not S.far else 'b')
    S.put('timber', p)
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
