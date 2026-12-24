"""房屋、城墙、城门、塔、桥的零件，在 Blender 里做，写成 public/walk/build/*.bin。
用法：blender -b --factory-startup -t 4 -P buildings.py -- do=timber-tang,roof-tang  （do=all 全做）
      … -- show=timber:tang  只拍图；show=house:tang 用零件拼一座殿"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from buildings_lib import *  # noqa: E402,F403
import buildings_timber as T  # noqa: E402

ERAS = ('han', 'jin', 'tang', 'song', 'ming')


def makers():
    out = {f'timber-{e}': (lambda e=e: T.timber(e)) for e in ERAS}
    try:
        import buildings_roof as R
        out.update({f'roof-{e}': (lambda e=e: R.roofing(e)) for e in ERAS})
        out['house'] = R.house
    except ImportError:
        pass
    try:
        import buildings_stone as S
        out.update({'wall': S.wall, 'gate': S.gate, 'stone': S.stone, 'bridge': S.bridge, 'tower': S.tower})
    except ImportError:
        pass
    return out


def get(box, part, tail=''):
    """一个零件的各料子。"""
    return [(k.split('|')[1], o) for k, o in box.parts.items() if k.split('|')[0] == part + tail]


def hide(box):
    for o in box.parts.values():
        o.hide_render = True


def floor():
    dress(make('floor', [(-90, -90, 0), (90, -90, 0), (90, 90, 0), (-90, 90, 0)], [(0, 1, 2, 3)]), stuff('ground'))


def show_timber(era):
    box = T.timber(era)
    hide(box)
    for tail, z in (('', 0), ('~far', -5)):
        def put(part, at, scale=(1, 1, 1), turn=0.):
            for paint, o in get(box, part, tail):
                stand(o, paint, era, (at[0], at[1], at[2] + z), turn, scale).hide_render = False
        h = 3.2
        for x in (-6, -2, 2, 6):
            put('column', (x, 0, .05), (1, h, 1))
            put('footing', (x, 0, .05))
            put('dou', (x, h, .05))
        put('lintel', (0, h, 0), (12, 1, 1))
        if era in ('jin', 'tang'):
            for x in (-4, 0, 4):
                put('renzi', (x, h, 0), (1, .62 if era == 'jin' else .98, 1))
        for x, part in ((-4, 'window-grand'), (0, 'doorframe-grand'), (4, 'window')):
            put(part, (x, 0, 0), (4, h, 1))
        hole = (20 / 256, 236 / 256, 202 / 256) if era in ('song', 'ming') else (48 / 256, 208 / 256, 194 / 256)
        half = (hole[1] - hole[0]) * 2
        put('leaf-grand-l', (-half, 0, -.0), (half, h * hole[2], 1), -.0)
        put('leaf-grand-r', (half, 0, -.0), (half, h * hole[2], 1), .9)
        for i in range(6):
            put('rail', (7.2 + i, 0, 1.6))
        for x in (6.7, 9.2, 12.7):
            put('post', (x, 0, 1.6))
        for i in range(12):
            put('rafter', (-6 + i * .34, h + 1.5, 1.6))
        dress(make('back', [(-6, .02 - z, 0), (6, .02 - z, 0), (6, .02 - z, 4.4), (-6, .02 - z, 4.4)], [(0, 1, 2, 3)]), stuff('white'))
    floor()
    shoot(f'timber-{era}', (2.5, 2.4, 9.5), (.6, 1.95, 0), (1500, 800), 30)


RISE = dict(han=(.23, .12, .06), jin=(.24, .6, .22), tang=(.235, .95, .28), song=(.33, 1.35, .42), ming=(.36, .85, .46))
SET = dict(han=(1.05, 1, 0), jin=(1.05, 1, 0), tang=(1.3, 2, 0), song=(.85, 2, 2), ming=(.5, 2, 5))


def top_of(put, era, y, w, d, gold=''):
    """照引擎的 roof() 摆一个四坡顶。"""
    k0, l0, dip = RISE[era]
    h = d * k0
    ridge, lift = max(w * .04, w / 2 - d / 2 * .86), min(1.25, d * .058) * l0
    rise = lambda t, s: h * (t * (1 - dip) + t * t * dip) + lift * np.abs(s) ** 6 * (1 - t) ** 2
    half = lambda t: w / 2 + (ridge - w / 2) * t
    k = min(1, h / 3.2)
    for side in range(4):
        f, front = (1 if side < 2 else -1), side % 2 == 0
        long, end = (w, ridge) if front else (d, 0.)
        reach = lambda t: half(t) if front else d / 2 * (1 - t)
        slope = math.hypot(d / 2 if front else w / 2 - ridge, h)
        turn = (0 if f > 0 else math.pi) + (0 if front else math.pi / 2)

        def spot(x, t, up=0.):
            yy = y + rise(t, np.clip(x / np.maximum(reach(t), 1e-3), -1, 1)) + up
            return np.stack([x * f, yy, d / 2 * (1 - t) * f], 1) if front else np.stack([half(t) * f, yy, -x * f], 1)
        v, uv, nu, nt = [], [], 14, 6
        for j in range(nt + 1):
            for i in range(nu + 1):
                t = np.array([j / nt])
                x = (i / nu * 2 - 1) * reach(t)
                v.append(spot(x, t)[0])
                uv.append((x[0] / 2.4, t[0] * slope / 2.4))
        faces = [(a, a + 1, a + nu + 2, a + nu + 1) for j in range(nt) for i in range(nu) for a in [j * (nu + 1) + i]]
        faces = [q[:3] if np.allclose(v[q[2]], v[q[3]]) else q for q in faces]
        ob = make('tiles', [(p[0], -p[2], p[1]) for p in v], faces, [uv[q] for q_ in faces for q in q_])
        dress(ob, stuff('gold' if gold else 'tile', era))
        for m in range(int(-long / 2 / .3) - 1, int(long / 2 / .3) + 1):
            x0 = .15 + .3 * m
            if abs(x0) > long / 2 - .1:
                continue
            top = 1. if abs(x0) < end else (long / 2 - abs(x0)) / (long / 2 - end)
            put('lane' + gold, (0, 0, 0), warp=lambda p, x0=x0, top=top: spot(x0 + p[:, 0], p[:, 2] * top * .995, p[:, 1]))
            put('drip' + gold, spot(np.array([x0]), np.array([0.]))[0], turn=turn)
        for x0 in np.arange(-long / 2 + .4, long / 2 - .3, .34):
            e = spot(np.array([x0]), np.array([0.]))[0]
            put('rafter', (e[0], e[1] - .08, e[2]), (1, 1, 1.3), turn)
    put('ridge' + gold, (0, y + h - .1 * k, 0), (ridge * 2 + .2, k, k))
    for s in (1, -1):
        put('end' + gold, (s * ridge, y + h, 0), (s * k, k, k))
        for z in (1, -1):
            pts = [np.array([s * half(t), y + rise(t, 1.), z * d / 2 * (1 - t)]) for t in np.linspace(0, 1, 7)]
            for a, b in zip(pts, pts[1:]):
                n = np.linalg.norm(b - a)
                w_ = (b - a) / n
                sd = np.cross((0, 1, 0), w_)
                sd /= np.linalg.norm(sd)
                put('hip' + gold, (a + b) / 2, (k + .1, k + .1, n * 1.03), matrix=np.stack([sd, np.cross(w_, sd), w_], 1))
            corner = math.atan2(s * (w / 2 - ridge), z * d / 2)
            put('hipend' + gold, pts[0], turn=corner)
            if era in ('song', 'ming'):
                for q in range(6):
                    t = .02 + q * .035 if q < 5 else .24
                    p = np.array([s * half(t), y + rise(t, 1.) + .28, z * d / 2 * (1 - t)])
                    put(('hipbeast' if q == 5 else 'rider' if q == 0 and era == 'ming' else 'runner') + gold, p, turn=corner)


def show_hall(spec):
    """一座五间殿，照 hall() 的尺寸拼。spec：时代[-gold]。"""
    era, _, g = spec.partition('-')
    gold = '-gold' if g else ''
    import buildings_roof as R
    boxes = {}
    for box in (T.timber(era), R.roofing(era)):
        hide(box)
        boxes.update({k: box for k in box.info})
    pile = {}

    def put(part, at, scale=(1, 1, 1), turn=0., matrix=None, warp=None):
        for paint, o in get(boxes[part], part):
            n = stand(o, paint, era, at, turn, scale, warp, matrix)
            n.hide_render = False
            if np.prod(scale) < 0:
                n.data.flip_normals()
            pile[part] = pile.get(part, 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
    w, d, h, base, over, n = 19., 9., 4.2, .6, 1.9, 5
    size, out, between = SET[era]
    deep = (.26 + out * .36) * size
    dress(Part().box(w, h, d, (0, base, 0)).box(w - .1, deep, d - .1, (0, base + h, 0)).object('core'), stuff('redwall' if era == 'ming' else 'white', era))
    dress(Part().box(w + over * 1.3, base, d + over * 1.3).box(5, .4, .35, (0, 0, d / 2 + over * .65 + .17)).box(5, .2, .35, (0, 0, d / 2 + over * .65 + .5)).object('base'), stuff('stone', era))
    top = base + h
    late = era in ('song', 'ming')
    for side in range(4):
        long, dep = (w, d) if side % 2 == 0 else (d, w)
        m = n if side % 2 == 0 else 2
        b, turn = long / m, side * math.pi / 2
        r = spin('y', turn)
        P = lambda x, y, z: r @ np.array([x, y, dep / 2 + z])
        for i in range(m + 1):
            x = -long / 2 + i * b
            put('column', P(x, base, .05), (1, h, 1), turn)
            put('footing', P(x, base, .05), turn=turn)
            put('dou', P(x, top, .05), (size,) * 3, turn)
            if i == m:
                continue
            for q in range(between):
                put('dou', P(x + (q + 1) * b / (between + 1), top, .05), (size,) * 3, turn)
            mid = x + b / 2
            if era in ('jin', 'tang'):
                put('renzi', P(mid, top, .0), (1.2, deep, 1), turn)
            if side % 2 == 0 and i in (1, 2, 3):
                put('doorframe-grand', P(mid, base, 0), (b, h, 1), turn)
                hole = (20 / 256, 236 / 256, 202 / 256) if late else (48 / 256, 208 / 256, 194 / 256)
                hw = (hole[1] - hole[0]) * b / 2
                put('leaf-grand-l', P(mid - hw, base, .02), (hw, h * hole[2], 1), turn)
                put('leaf-grand-r', P(mid + hw, base, .02), (hw, h * hole[2], 1), turn)
            elif side % 2 == 0 or not late:
                put('window-grand', P(mid, base, 0), (b, h, 1), turn)
        put('lintel', P(0, top, 0), (long, 1, 1), turn)
    top_of(put, era, top + deep, w + over * 2, d + over * 2, gold)
    dress(Part().box((w + over * 2) * .985, .02, (d + over * 2) * .985, (0, top + deep - .06, 0)).object('soffit'), stuff('under', era))
    say('面数', sum(pile.values()), pile)
    floor()
    shoot(f'hall-{era}{gold}', (15.5, 3.6, 21), (.5, 4.6, 0), (1500, 860), 34, 16)
    if era == 'ming':
        shoot(f'eave-{era}{gold}', (15.5, 6.5, 15.5), (9.6, 7.0, 4), (1200, 900), 42, 12)


def lay(box, era='tang'):
    """摆件用的手。"""
    hide(box)

    def put(part, at, scale=(1, 1, 1), turn=0., matrix=None, paint=None):
        for p, o in get(box, part):
            n = stand(o, paint or p, era, at, turn, scale, None, matrix)
            n.hide_render = False
            if np.prod(scale) < 0:
                n.data.flip_normals()
    return put


def block(paint, w, h, d, at, era='tang'):
    dress(Part().box(w, h, d, at).object('block'), stuff(paint, era))


def show_ends(_):
    """各朝脊头和走兽排一排。"""
    import buildings_roof as R
    for i, era in enumerate(ERAS):
        box = Box('x', '')
        trim = 'gold' if era == 'ming' else 'ridge'
        box.put('end', None, **{trim: R.ending(era)}).put('ridge', None, **{trim: R.ridge(era)})
        if era == 'ming':
            box.put('rider', None, gold=R.runner('rider')).put('runner', None, gold=R.runner('sit'))
            box.put('hipbeast', None, gold=R.hipbeast())
        put = lay(box, era)
        x = -4.8 + i * 2.35
        put('ridge', (x - .7, .6, 0), (1.6, 1, 1))
        put('end', (x, .7, 0), (1, 1, 1))
        if era == 'ming':
            for k, p in enumerate(('rider', 'runner', 'runner', 'hipbeast')):
                put(p, (-3.0 + k * 1.1, .0, 2.2), (1.5,) * 3, -.9)
    floor()
    shoot('ridge-ends', (-2.2, 2.0, 9.8), (-.2, 1.05, 0), (1500, 700), 27, 24, (50, 0, -35))


def show_wall(_):
    import buildings_stone as S
    a, g = S.wall(), S.gate()
    put, gut = lay(a), lay(g)
    h = 8.6
    for s in (1, -1):  # 左边土墙、右边砖墙夹着门洞
        block('brick', 5, h, 6, (s * (2.3 + 2.5), 0, -3))
    block('brick', 4.6, h - 5.2, 6, (0, 5.2, -3))
    m = Part()
    for i in range(16):  # 券洞上角
        a0, a1 = math.pi * i / 16, math.pi * (i + 1) / 16
        q = lambda a_: (math.cos(a_) * 2.3, 2.9 + math.sin(a_) * 2.3, 0)
        p0, p1 = q(a0), q(a1)
        m.face([p1, p0, (p0[0], 5.2, 0), (p1[0], 5.2, 0)], [(0, 0), (1, 0), (1, 1), (0, 1)])
    dress(m.object('spandrel'), stuff('brick'))
    gut('arch-city', (0, 0, 0))
    gut('plaque', (0, 6.75, 0))
    gut('gateleaf-l', (-2.3, 0, -1.2), (2.29, 4.6, 1), -.75)
    gut('gateleaf-r', (2.3, 0, -1.2), (2.29, 4.6, 1), .35)
    put('course-brick', (0, h, 0), (14.6, 1, 1))
    for s in (1, -1):
        put('skirt-stone', (s * 5.1, 0, 0), (4.2, 1, 1))
    for i in range(7):
        put('merlon-brick', (-6.3 + i * 2.1, h, -.3))
    put('quoin', (7.3, 0, 0))
    for k in range(1, 6):
        put('quoin', (7.3, k * 1.2, 0))
    block('earth', 9, 6.4, 5, (-11.8, 0, -3.1))
    for i in range(3):
        put('merlon-earth', (-14.6 + i * 3.4, 6.4, -.9))
    put('course-earth', (-11.8, 6.4, -.6), (9, 1, 1))
    for i in range(9):
        put('skirt-earth', (-15.8 + i, 0, -.6))
    for x, k, t, hh in ((10.2, 'brick', 1.1, 3), (14.2, 'earth', .8, 2.4)):
        block(k, 3.4, hh, t, (x, 0, .5))
        put(f"cap-{'ward' if t > 1 else 'fence'}-{k}", (x, hh, .5), (3.4, 1, 1))
    for z in (-2, -4):
        gut('post-city', (-2.1, 0, z))
    floor()
    shoot('gate', (4.5, 2.6, 16), (-1.2, 4.4, 0), (1500, 900), 30, 20)


def show_stone(view):
    import buildings_stone as S
    put, but = lay(S.stone()), lay(S.bridge())
    for i, k in enumerate(('plain', 'tang', 'xumi')):
        x = -7 + i * 5.
        block('stone', 4.4, 1.1, 2, (x, -.02, -1.05))
        for q in range(4):
            put('plinth-' + k, (x - 1.65 + q * 1.1, 0, 0), (1.1, 1.1, 1))
        if i == 0:
            continue
        for q in range(5):
            put('baluster-lion' if i == 2 else 'baluster-lotus', (x - 2.1 + q * 1.05, 1.1, -.15))
            if q < 4:
                put('balustrade', (x - 1.575 + q * 1.05, 1.1, -.15), (.81, 1, 1))
    for i in range(6):
        put('step', (-7, i * 1.1 / 6, 0), (2.4, 1.1 / 6, (6 - i) * .31))
    for s in (1, -1):
        put('slope', (-7 + s * 1.41, 0, 0), (1, 1.1, 1.86))
    if view != 'bridge':
        floor()
        return shoot('stone', (-.5, 2.6, 10.5), (-2.0, 1.0, 0), (1500, 700), 30, 20)
    rise = lambda x: 1.5 + 1.1 * math.cos(x / 5 * math.pi / 2)
    for i in range(10):  # 木桥
        x = -4.5 + i
        a = math.atan2(rise(x + .5) - rise(x - .5), 1)
        m = np.array([[1, 0, 0], [math.tan(a), 1, 0], [0, 0, 1.]])  # 错切：竖的还是竖的，头尾接得上
        for part, z in (('deck-wood', 0), ('beam-wood', 1.5), ('rail-wood', 1.35)):
            but(part, (x, rise(x), 6 + z), (1.005, 1, 3 if part == 'deck-wood' else 1), matrix=m)
        but('rail-wood', (x, rise(x), 4.65), (1.005, 1, 1), matrix=m)
        if i % 2 == 0:
            but('post-wood', (x - .5, rise(x - .5), 7.35))
            but('post-wood', (x - .5, rise(x - .5), 4.65))
        if i in (2, 5, 8):
            for z in (4.8, 6, 7.2):
                but('pile', (x - .5, rise(x - .5) - .7, z), (1, 3, 1))
            but('pile-cap', (x - .5, rise(x - .5) - .42, 6), (1, 1, 3.2))
    floor()
    shoot('bridge', (4.5, 3.4, 17), (-.2, 1.5, 6), (1500, 760), 38, 18)


def show_tower(_):
    import buildings_stone as S
    put = lay(S.tower())
    for i, (k, x) in enumerate((('gold', -4.2), ('brick', -1.4), ('shisan', 1.2))):
        block('ridge' if i < 2 else 'white', 1.4, .5, 1.4, (x, 0, 0))
        put('spire-' + k, (x, .5, 0))
    put('canopy', (1.2, 2.5, 0))
    block('brick', 3, 1.6, 1.5, (4.4, 0, -1))
    put('corbel', (4.4, 1.6, -.25), (3.4, 1, 1))
    for k in range(3):
        put('pingzuo', (3.4 + k * 1., .02, 1.3))
    put('bell', (2.6, 1.6, 1.3), (1.6,) * 3)
    floor()
    shoot('tower', (.4, 2.0, 11), (.4, 1.75, 0), (1500, 800), 36, 20)


def show_pagoda(_):
    import buildings_stone as S
    put = lay(S.tower())
    put('dagoba', (-5, 0, 0), (1.8,) * 3)
    put('spire-shisan', (-5, 3.2, 0), (.76, .99, .76))
    put('canopy', (-5, 5.18, 0), (1., .8, 1.))
    for i, k in enumerate(('quan', 'gui')):
        x = -1.6 + i * 1.8
        block('dark', 1.2, 2, .1, (x, 0, -.45))
        for s in (1, -1):
            block('brick', .3, 2.4, .5, (x + s * .75, 0, 0))
        put(k, (x, 1.3, 0), (1.2, 1.2, .5))
        put(k + '-face', (x, 1.3, .25), (1.2, 1.2, 1))
    for x in (1.6, 3.2):
        put('pilaster', (x, 0, .25), (1, 2.6, 1))
        put('ludou', (x, 2.6, .25))
    block('brick', 2.4, 3.2, .5, (2.4, 0, 0))
    for k in range(3):
        put('glaze-dou', (1.7 + k * .7, 2.9, .27))
    put('spire-yongning', (5.2, 0, 0))
    for k in range(3):
        put('chain', (6.6 + k, .8, 0))
    floor()
    shoot('pagoda', (-.4, 3.6, 17), (-.2, 2.5, 0), (1500, 800), 40, 16)


def show_house(_):
    import buildings_roof as R
    hb, tb = R.house(), T.timber('song')
    put, tut = lay(hb, 'song'), lay(tb, 'song')
    W, D, H = 9., 6., 3.
    for q, x in enumerate((-6, 6)):
        block('white' if q else 'earth', W, .93 * H + .3, D * .92, (x, 0, 0), 'song')
        put('thatch' if q == 0 else 'house-ridge', (x, 0, 0), (W, H, D))
        put('house-rafter', (x, 0, 0), (W, H, D))
        put('house-gable', (x, 0, 0), (W, H, D))
        g = Part()
        for f in (1, -1):
            for j in range(4):
                t0, t1 = j / 4, (j + 1) / 4
                P = lambda u, t: (u * f * .565 * W, R.SLOPE(t) * H, f * .74 * (1 - t) * D)
                U = lambda u, t: (u * f * .565 * W / 2.4, t * 1.9)
                g.face([P(-1, t0), P(1, t0), P(1, t1), P(-1, t1)], [U(-1, t0), U(1, t0), U(1, t1), U(-1, t1)])
        g.v = [(a + x, b, c) for a, b, c in g.v]
        if q:
            dress(g.object('slopes'), stuff('tile', 'song'))
            lb = Box('l', '')
            lb.put('lane', None, tile=R.lane()).put('drip', None, tile=R.drip('song'))
            hide(lb)
            for f in (1, -1):
                for k in range(-17, 17):
                    x0 = .15 + .3 * k
                    if abs(x0) > .56 * W:
                        continue
                    for p, o in get(lb, 'lane'):
                        stand(o, p, 'song', warp=lambda v, x0=x0, f=f, x=x: np.stack([x + f * (x0 + v[:, 0]), R.SLOPE(v[:, 2]) * H + v[:, 1], f * .74 * (1 - v[:, 2]) * D], 1)).hide_render = False
                    for p, o in get(lb, 'drip'):
                        stand(o, p, 'song', (x + f * x0, R.SLOPE(0) * H, f * .74 * D), 0 if f > 0 else math.pi).hide_render = False
        z = D * .46
        for i, part in ((-1, 'window'), (0, 'doorframe'), (1, 'window')):
            tut(part, (x + i * 3, 0, z), (3, 3, 1))
        tut('leaf-l', (x - .9375, 0, z + .02), (.9375, 2.27, 1))
        tut('leaf-r', (x + .9375, 0, z + .02), (.9375, 2.27, 1), .0)
    floor()
    shoot('house', (7.5, 3.4, 17.5), (0, 2.2, 0), (1500, 760), 32, 16)


def main():
    o = args()
    clean()
    if o.get('show'):
        kind, _, era = o['show'].partition(':')
        globals()[f'show_{kind}'](era or 'tang')
        return
    all_ = makers()
    for name in (all_ if o.get('do', 'all') == 'all' else o['do'].split(',')):
        all_[name]().save()
        clean()


main()
