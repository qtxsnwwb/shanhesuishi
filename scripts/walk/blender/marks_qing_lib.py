"""清代官式建筑的搭法：和玺彩画的梁枋、密排的斗拱、菱花隔扇、汉白玉须弥座和栏杆。用在 marks_beijing_qing.py。
底子是 marks_late_lib.py 的屋顶、台阶；料子名以 q- 开头的在 src/lib/timeline/walk-marks-skin.ts 里画。
彩画贴图的格子见 scripts/walk/beijing_textures.py 的 ROWS。"""
from marks_late_lib import *  # noqa: F401,F403
from marks_late_lib import _cache, _plain
import marks_late_lib as L

# ---------- 同一件东西摆很多遍：只存一份样子和一串位置（网页里由 walk-marks-stamp.ts 摆开） ----------
SHAPES, STAMPS = {}, {}
_put, _finish = Site.put, L.finish


def stamp(key, fn):
    """做一件要摆很多遍的东西。"""
    p = once(key, fn)
    p.stamp = key
    SHAPES[key] = p
    return p


def put(self, paint, part, at=(0, 0, 0), turn=None, scale=(1, 1, 1), color=None):
    key = getattr(part, 'stamp', None)
    m = np.eye(3) if turn is None else (Y(turn) if np.isscalar(turn) else np.asarray(turn))
    if key is None or abs(m[1, 1] - 1) > 1e-6 or min(abs(k) for k in scale) < .02:
        return _put(self, paint, part, at, turn, scale, color)
    q = self.o + Y(self.a) @ np.array(at, float)
    way = math.atan2(m[0, 2], m[0, 0]) + self.a
    self.__dict__.setdefault('stamps', {}).setdefault((key, paint, color), []).append([round(q[0] * 200), round(q[1] * 200), round(q[2] * 200), round(math.atan2(math.sin(way), math.cos(way)) * 2000), *(round(k * 500) for k in scale)])
    return self


def finish(S, name):
    out = _finish(S, name)
    rows = [[key, paint, None if color is None else [int(round(float(c) * 255)) for c in hexed(color)], [v for one in sorted(at) for v in one]] for (key, paint, color), at in S.__dict__.get('stamps', {}).items()]
    if rows:
        STAMPS[name] = rows
        say(name, '另摆', sum(SHAPES[k].tris() * len(at) // 7 for k, _, _, at in rows), '面')
    return out


def pack(M):
    """写文件前调一次：把样子也放进去。"""
    used = {row[0] for rows in STAMPS.values() for row in rows}
    for key in used:
        T = Site('ming')
        T.bag[('·', None)] = SHAPES[key]
        fine = _finish(T, '·' + key)[0]
        M.parts.update(fine)
    M.more = {'names': NAMES, 'stamps': STAMPS}


Site.put, L.finish = put, finish

ROWS = {'big': (0, 120), 'big2': (120, 240), 'board': (240, 300), 'small': (300, 420), 'flat': (420, 472), 'dou': (472, 616), 'eave': (616, 672), 'ceil': (768, 1024)}
CELL = {n: i for i, n in enumerate(('blue', 'green', 'red', 'navy', 'gold', 'white', 'teal', 'brown'))}
V = lambda name: (1 - ROWS[name][1] / 1024 + .001, 1 - ROWS[name][0] / 1024 - .001)
GOLD = dict(tile='gold', trim='gold')
MARBLE = 0xf4f1e8
# 匾额上的字，网页里现写；几份文件共用一张，次序不能动
NAMES = ['太和殿', '中和殿', '保和殿', '太和门', '天安门', '端门', '大清门', '午门', '神武门', '万春亭', '祈年殿', '皇穹宇', '雍和宫', '万福阁', '辟雍', '寿皇殿', '正阳桥', '履仁', '行义', '大市街', '就日', '瞻云', '成贤街', '圜桥教泽', '学海节观', '钟楼', '查楼', '法轮殿', '永佑殿',
         # 前门大街铺子的行业招牌：只写做什么买卖，不写字号
         '绸缎布匹', '参茸药材', '香茶', '老酒', '京靴', '官帽', '兑换银钱', '南酒海味']


def cell(part, name):
    """每一面都贴满彩画贴图里的一个小格子。"""
    u0, v0 = CELL[name] * 96 / 1024 + .002, 1 - 768 / 1024 + .002
    k, i, out = 92 / 1024, 0, []
    for f in part.f:
        uv = np.array(part.t[i:i + len(f)], float)
        i += len(f)
        lo, size = uv.min(0), np.maximum(np.ptp(uv, axis=0), 1e-6)
        out += [(u0 + (a - lo[0]) / size[0] * k, v0 + (b - lo[1]) / size[1] * k) for a, b in uv]
    q = Part()
    q.v, q.f, q.t = part.v, part.f, out
    return q


def redress(S, fn, swap):
    """照旧的办法搭一块，再把料子换掉：swap 是 旧料子 → (新料子, 小格子或颜色)。"""
    T = Site(S.era, S.far)
    T.o, T.a = S.o, S.a
    back = fn(T)
    for (paint, color), part in T.bag.items():
        new = swap.get(paint)
        if new is None:
            S.bag.setdefault((paint, color), Part()).add(part)
        elif new[0] == 'q-paint':
            S.bag.setdefault(('q-paint', None), Part()).add(cell(part, new[1]))
        else:
            S.bag.setdefault((new[0], new[1]), Part()).add(part)
    for (key, paint, color), at in T.__dict__.get('stamps', {}).items():
        new = swap.get(paint)
        if new and new[0] == 'q-paint':
            stamp(f'{key}-{new[1]}', lambda: cell(SHAPES[key], new[1]))
            key = f'{key}-{new[1]}'
        mine = (key, new[0] if new else paint, None if new and new[0] == 'q-paint' else new[1] if new else color)
        S.__dict__.setdefault('stamps', {}).setdefault(mine, []).extend(at)
    S.solid += T.solid
    S.lamps += T.lamps
    return back


SWAP = {'dou': ('q-paint', 'green'), 'dark': ('q-lacquer', None), 'wood': ('q-lacquer', None), 'redwall': ('q-wall', None), 'red': ('q-lacquer', None)}
SKIN = dict(over=2.)


def bays(w, n, mid=1.3):
    """各间的边线：当中一间宽一些，两头最窄。"""
    k = np.array([mid if abs(i - (n - 1) / 2) < .75 else 1. if 0 < i < n - 1 or n < 4 else .78 for i in range(n)])
    return np.concatenate([[0], np.cumsum(k / k.sum())]) * w - w / 2


def pillar():
    return stamp('pillar', lambda: Part().lathe([(1, 0), (.93, 1)], 12))


def foot():
    return stamp('foot', lambda: Part().box(2.9, .05, 2.9, skip='b').lathe([(1.36, .05), (1.30, .16), (1.05, .22)], 12))


def beams(S, xs, off, y, turn, k=1., small=True, over=.17):
    """一面的梁枋：小额枋、垫板、大额枋、平板枋，一间一幅彩画。y 是平板枋顶面，返回一共多高。"""
    rows = [('flat', .15, over + .10), ('big', .46, over)] + ([('board', .16, over - .06), ('small', .34, over - .01)] if small else [])
    n = len(xs) - 1
    top = y
    for name, tall, deep in rows:
        tall *= k
        p = Part()
        for i in range(n):
            a, b = xs[i], xs[i + 1]
            v0, v1 = V('big2' if name == 'big' and i % 2 else name)
            p.quad((a, top - tall, off + deep), (b, top - tall, off + deep), (b, top, off + deep), (a, top, off + deep), [(0, v0), (1, v0), (1, v1), (0, v1)])
        S.put('q-paint', p, turn=turn)
        if not S.far:
            c = Part().quad((xs[0], top - tall, off - .1), (xs[-1], top - tall, off - .1), (xs[-1], top - tall, off + deep), (xs[0], top - tall, off + deep))
            c.quad((xs[0], top, off + deep), (xs[-1], top, off + deep), (xs[-1], top, off - .1), (xs[0], top, off - .1))
            S.put('q-paint', cell(c, 'teal'), turn=turn)
            if name in ('big', 'small'):  # 出头的霸王拳
                for s, x in ((-1, xs[0]), (1, xs[-1])):
                    S.put('q-paint', cell(Part().box(.34 * k, tall * .9, .26), 'blue' if name == 'big' else 'green'), Y(turn) @ A(x + s * .26, top - tall, off), turn)
        top -= tall
    if not S.far and small:  # 雀替
        w = once('q-que', lambda: Part().slab([(0, 0), (0, -.42), (.10, -.44), (.22, -.30), (.42, -.26), (.60, -.12), (.86, -.08), (.86, 0)], .09))
        q = Part()
        for i in range(n):
            q.add(w, None, (xs[i] + .2, top, off + .02), (k, k, 1)).add(w, None, (xs[i + 1] - .2, top, off + .02), (-k, k, 1))
        S.put('q-paint', cell(q, 'green'), turn=turn)
    return y - top


def bracket_q():
    """一攒斗拱（往外两跳，重昂），高 1、挑出约 1：蓝绿相间，每面都有金边。"""
    a, b = Part(), Part()
    a.box(.46, .22, .40, (0, 0, .05), None, 'tkb', bottom=(.7, .7))
    b.box(.98, .17, .16, (0, .22, .10), None, 'tk', bottom=(.72, 1))
    a.box(1.24, .17, .16, (0, .42, .40), None, 'tk', bottom=(.78, 1))
    b.box(1.02, .16, .14, (0, .64, .74), None, 'tklr', bottom=(.75, 1))
    a.beam((0, .42, .1), (0, .20, .84), .16, .20, skip='bfk')
    b.beam((0, .70, .1), (0, .46, 1.18), .16, .20, skip='bfk')
    a.box(1.36, .17, .18, (0, .84, .84), None, 'tklr')
    return a, b


def dou(S, xs, off, y, turn, high=.75, step=.72, reach=.62):
    """一面檐下的斗拱：背后是画火焰宝珠的垫拱板。"""
    a, b = xs[0], xs[-1]
    m = max(2, round((b - a) / step))
    v0, v1 = V('dou')
    S.put('q-paint', Part().quad((a, y, off), (b, y, off), (b, y + high, off), (a, y + high, off), [(.0625, v0), (.0625 + m / 8, v0), (.0625 + m / 8, v1), (.0625, v1)]), turn=turn)
    if S.far:
        return high
    two = once('q-dou', bracket_q)
    c = [[stamp(f'dou{i}{hue}', lambda: cell(two[i], hue)) for hue in ('blue', 'green')] for i in (0, 1)]
    k = (b - a) / m
    for i in range(m + 1):
        at, size = Y(turn) @ A(a + k * i, y, off), (k / 1.36, high, reach)
        S.put('q-paint', c[0][i % 2], at, turn, size).put('q-paint', c[1][1 - i % 2], at, turn, size)
    return high


def screen(S, a, b, y, h, z, kind, turn=0.):
    """一间门窗：door 四扇隔扇，窗下是槛墙。门窗上头有横披。"""
    w = b - a
    p = Part()
    top = min(.62, h * .16)
    leaf = h - top
    n = max(1, round(w / 1.45))
    f = lambda y0, y1, v0, v1, u1=n: p.quad((a, y0, z), (b, y0, z), (b, y1, z), (a, y1, z), [(0, v0), (u1, v0), (u1, v1), (0, v1)])
    if kind == 'door':
        f(y, y + leaf, 0, 1)
    else:
        sill = leaf * .30
        S.box('q-wall', w, sill, .34, Y(turn) @ A((a + b) / 2, y, z - .1), turn, skip='tbk')
        S.box('q-marble', w, .09, .44, Y(turn) @ A((a + b) / 2, y + sill - .05, z - .1), turn, skip='k')
        f(y + sill + .04, y + leaf, 1 - 735 / 1024, 1)
    f(y + leaf + .08, y + h, 1 - 420 / 1024, 1 - 250 / 1024)
    S.put('q-door', p, turn=turn)
    if not S.far:
        S.box('q-lacquer', w, .13, .16, Y(turn) @ A((a + b) / 2, y + leaf - .03, z), turn, skip='lrk')
        for x in (a, b):
            S.box('q-lacquer', .14, h, .14, Y(turn) @ A(x, y, z), turn, skip='tbk')


MANCHU = {'太和殿': 0, '中和殿': 1, '保和殿': 2, '太和门': 3, '午门': 4, '天安门': 5, '端门': 6, '神武门': 6}


def plaque(S, words, y, z, high=1.3, flat=False):
    """匾：蓝地金字，金边。flat 是横的，字从右往左。
    宫里从太和殿到天安门的匾，1913 年以前是满汉两种字并排：对着看汉文在左、满文在右（《紫禁城》杂志谈太和殿三次换匾；城门匾见《燕京风土录》）。
    满文只写查得到的六块，端门、神武门没查实，那一格是认不出的淡痕。字由网页里的 nameSheet 现写，一共十二行：上十行汉字，下两行满文。"""
    i, n, k = NAMES.index(words), len(words), 1 / 12
    two = not flat and words in MANCHU
    one = high * 1.18 / n * 1.35
    w, h = (high * n * .92, high) if flat else (one * (1.8 if two else 1), high)
    S.box('q-gilt', w + .24, h + .24, .12, (0, y - .12, z), skip='k')
    u, v = i % 4 / 4, 1 - i // 4 * k
    p, f = Part(), z + .125
    if flat:  # 从右往左
        for j in range(n):
            a, b = u + j / 16, u + (j + 1) / 16
            x1 = w / 2 - w * j / n
            x0 = x1 - w / n
            p.quad((x0, y, f), (x1, y, f), (x1, y + h, f), (x0, y + h, f), [(a, v - k), (b, v - k), (b, v), (a, v)])
    else:  # 竖匾：字从上往下，各贴一格
        x1 = 0 if two else w / 2
        for j in range(n):
            a, b = u + j / 16, u + (j + 1) / 16
            t, c = y + h - h * j / n, y + h - h * (j + 1) / n
            p.quad((-w / 2, c, f), (x1, c, f), (x1, t, f), (-w / 2, t, f), [(a, v - k), (b, v - k), (b, v), (a, v)])
        if two:
            m = MANCHU[words]
            u0, u1, vt = m % 4 / 4, m % 4 / 4 + .25, 1 - (10 + m // 4) * k
            p.quad((0, y, f), (w / 2, y, f), (w / 2, y + h, f), (0, y + h, f), [(u1, vt - k), (u1, vt), (u0, vt), (u0, vt - k)])
    S.put('q-name', p)


def qhall(S, w, d, h, nx, nz, kind='hip', eaves=2, over=2., front='wd', back='r', side='r', recess=0., rise=None, k=1., inn=1.9, band=.55, gable=.44, skin=None, mid=1.3, dh=.75, step=.72, name=None, open_=0, inside=None, solid=True, low=None, lite=False, pin=.26, finial=True, side_recess=0.):
    """清代官式殿：w、d 是外圈柱子的宽深，h 是柱高。front、back、side 每面的做法：
    两个字母前一个是两边、后一个是当中（d 隔扇、w 槛窗、r 红墙、o 敞着）；recess 是前檐廊子多深。open_ 是当中几间门开着，inside(S) 往里摆东西。返回屋脊多高。"""
    skin = skin or GOLD
    low = low or skin
    X, Z = bays(w, nx, mid), bays(d, nz, 1.15)
    faces = [(X, d / 2, 0, front, recess), (Z, w / 2, math.pi / 2, side, side_recess), (X, d / 2, math.pi, back, 0), (Z, w / 2, -math.pi / 2, side, side_recess)]
    # 柱子
    spots = {(round(x, 3), round(s * d / 2, 3)) for x in X for s in (1, -1)} | {(round(s * w / 2, 3), round(z, 3)) for z in Z for s in (1, -1)}
    for x, z in spots:
        if S.far:
            S.box('q-lacquer', pin * 1.7, h, pin * 1.7, (x, 0, z), skip='tb')
        else:
            S.put('q-lacquer', pillar(), (x, 0, z), scale=(pin, h, pin)).put('q-marble', foot(), (x, 0, z), scale=(pin, 1, pin), color=MARBLE)
        if solid and (recess or 'o' in front + back + side):
            S.block(x, z, pin * 1.9, pin * 1.9, h)
    tall = 0
    for xs, off, turn, code, rec in faces:
        tall = beams(S, xs, off, h, turn, k)
    # 墙和门窗，做在柱子里头一点
    for xs, off, turn, code, rec in faces:
        n, z = len(xs) - 1, off - rec
        run = []
        for i in range(n):
            far = abs(i - (n - 1) / 2)
            c = code[0] if len(code) == 1 else code[1] if far < (n - 1) / 2 - (1.2 if n > 7 else .6 if n > 3 else -.1) else code[0]
            a, b = xs[i], xs[i + 1]
            hh = h - tall - (0 if not rec else -tall * .75)
            opened = code is front and turn == 0 and open_ and far < open_ / 2
            if c == 'r':
                S.box('q-wall', b - a + .02, hh, .5, Y(turn) @ A((a + b) / 2, 0, z - .18), turn, skip='tblr' if 0 < i < n - 1 else 'tb')
                S.box('q-marble', b - a + .02, .62, .62, Y(turn) @ A((a + b) / 2, 0, z - .18), turn, 0xbab6aa, skip='b')
            elif c in 'dw' and not opened:
                screen(S, a, b, 0, hh, z - (.02 if rec else .05), 'door' if c == 'd' else 'window', turn)
            elif opened:
                t = min(.62, hh * .16)
                q = Part().quad((a, hh - t + .08, z - .02), (b, hh - t + .08, z - .02), (b, hh, z - .02), (a, hh, z - .02), [(0, 1 - 420 / 1024), (2, 1 - 420 / 1024), (2, 1 - 250 / 1024), (0, 1 - 250 / 1024)])
                S.put('q-door', q, turn=turn)
                S.box('q-lacquer', b - a, .13, .2, Y(turn) @ A((a + b) / 2, hh - t - .03, z), turn, skip='lr')
                for s in (1, -1):  # 门扇朝里开着
                    q = Part().quad((0, 0, 0), (0, 0, -(b - a) * .46), (0, hh - t, -(b - a) * .46), (0, hh - t, 0), [(0, 0), (1, 0), (1, 1), (0, 1)])
                    S.put('q-door', q, Y(turn) @ A((a + b) / 2 + s * ((b - a) / 2 - .16), 0, z - .05), turn)
            if c in 'rdw' and not opened:
                if run and abs(run[-1][1] - a) < 1e-6:
                    run[-1][1] = b
                else:
                    run.append([a, b])
        if solid and open_:
            for a, b in run:
                q = Y(turn) @ A((a + b) / 2, 0, z - .18)
                S.block(q[0], q[2], b - a + .3, .5, h, 0, turn)
    if solid and not open_:
        q = 'o' in front + back + side
        if not q:
            S.block(0, -recess / 2, w - side_recess * 2, d - recess, h + .4)
    if recess and not S.far:  # 廊子里的顶
        S.put('q-paint', cell(Part().box(w, .05, recess + .2, (0, h - tall * .18, d / 2 - recess / 2)), 'teal'))
    if inside and not S.far:
        inside(S, w, d, h, tall, recess)
    y = h
    swap = dict(SWAP)
    for n in range(eaves):
        last = n == eaves - 1
        if n:  # 上层檐：矮墙、梁枋
            w, d = w - 2 * inn, d - 2 * inn
            X, Z = bays(w, nx, mid), bays(d, nz, 1.15)
            S.box('q-lacquer', w, band + .9 * k, d, (0, y - .3, 0), skip='tb')
            y += band + .62 * k
            for xs, off, turn in ((X, d / 2, 0), (Z, w / 2, math.pi / 2), (X, d / 2, math.pi), (Z, w / 2, -math.pi / 2)):
                beams(S, xs, off, y, turn, k, small=False, over=.10)
        for xs, off, turn in ((X, d / 2, 0), (Z, w / 2, math.pi / 2), (X, d / 2, math.pi), (Z, w / 2, -math.pi / 2)):
            dou(S, xs, off, y, turn, dh, step)
        S.box('q-lacquer', w - .1, dh, d - .1, (0, y, 0), skip='tb')
        y += dh
        o = over if last else over * .92
        with S.at(0, y - .04, 0):
            if last:
                r = rise or (d + 2 * o) * .40
                redress(S, lambda T: roof(T, w + 2 * o, d + 2 * o, r, kind, over=o, gable=gable, solid=solid, lite=lite, finial=finial, **skin), swap)
                y += r
            else:
                r = (o + inn) * .50
                redress(S, lambda T: skirt(T, w + 2 * o, d + 2 * o, o + inn, r, over=o, solid=solid, lite=lite, **low), swap)
                y += r - .05
        if solid and not last:
            S.block(0, 0, w - 2 * inn, d - 2 * inn, y + band + dh, h + .2)
    if name:
        S_y = h - .25
        plaque(S, name, S_y if eaves == 1 else h + dh + (over + inn) * .5 + .02, (d / 2 + .72 if eaves > 1 else d / 2 + .95), 1.35)
    return y


# ---------- 汉白玉 ----------
SUMERU = [(.16, 0), (.16, .10), (.12, .13), (.14, .22), (.14, .30), (.03, .37), (.0, .40), (.0, .62), (.03, .65), (.13, .72), (.14, .84), (.17, .87), (.17, 1.)]


def seat(S, w, d, h, y=0., at=(0, 0), color=MARBLE, solid=True, top=True, paint='q-marble'):
    """须弥座：圭角、下枋、束腰、上枋，四面一圈。"""
    prof = SUMERU if not S.far else [(.14, 0), (.0, .5), (.16, 1.)]
    p = Part()
    for (e0, y0), (e1, y1) in zip(prof, prof[1:]):
        for q in range(4):
            a, b = (w, d) if q % 2 == 0 else (d, w)
            m = Y(q * math.pi / 2)
            c = [(-a / 2 - e0, y0 * h, b / 2 + e0), (a / 2 + e0, y0 * h, b / 2 + e0), (a / 2 + e1, y1 * h, b / 2 + e1), (-a / 2 - e1, y1 * h, b / 2 + e1)]
            p.quad(*[m @ np.array(v) for v in c])
    e = prof[-1][0]
    if top:
        p.quad((-w / 2 - e, h, d / 2 + e), (w / 2 + e, h, d / 2 + e), (w / 2 + e, h, -d / 2 - e), (-w / 2 - e, h, -d / 2 - e))
    S.put(paint, p, (at[0], y, at[1]), color=color)
    if solid:
        S.block(at[0], at[1], w + .3, d + .3, y + h, y)


def baluster_q():
    """望柱：方身，云龙柱头。"""
    return Part().box(.21, .86, .21, skip='bt').lathe([(.09, .86), (.125, .97), (.125, 1.30), (0, 1.42)], 6)


def panel_q():
    """栏板：扶手、净瓶、下面的面枋。宽 1，要自己拉长。"""
    p = Part().box(1, .13, .15, (0, .70, 0), skip='lr').box(1, .40, .10, (0, .04, 0), skip='lrb')
    for x in (-.24, .24):
        p.box(.13, .27, .08, (x, .44, 0), None, 'tb', bottom=(.55, 1), top=(1.3, 1))
    return p


def fence(S, a, b, y, gap=1.5, color=MARBLE, solid=True, heads=0, ends=True, paint='q-marble'):
    """汉白玉栏杆，从 a 到 b（x, z）。heads：望柱底下探出去的螭首朝哪边（1 是行进方向的右手，-1 左手，0 没有）。"""
    a, b = np.array(a, float), np.array(b, float)
    long = math.dist(a, b)
    if long < .35:
        return
    way, mid = -math.atan2(b[1] - a[1], b[0] - a[0]), (a + b) / 2
    if solid:
        S.block(mid[0], mid[1], long, .18, y + 1.1, y, way)
    if S.far:
        S.box(paint, long, .80, .13, (mid[0], y, mid[1]), way, color, skip='blr')
        return
    n = max(1, round(long / gap))
    post, panel, spout = stamp('post', baluster_q), stamp('panel', panel_q), stamp('chi', chi)
    for i in range(n + 1):
        if not ends and i in (0, n):
            continue
        q = a + (b - a) * i / n
        S.put(paint, post, (q[0], y, q[1]), way, color=color)
        if heads:
            S.put(paint, spout, (q[0], y - .16, q[1]), way + (0 if heads > 0 else math.pi), color=color)
    for i in range(n):
        q = a + (b - a) * (i + .5) / n
        S.put(paint, panel, (q[0], y, q[1]), way, (long / n - .2, 1, 1), color)


def chi():
    """螭首：探出台边的排水兽头，朝 +z。"""
    p = Part()
    p.box(.20, .20, .46, (0, -.06, .30), None, 'k', top=(.8, 1))
    p.box(.23, .20, .16, (0, -.02, .56), None, 'k', top=(.6, .5))
    return p


def steps(S, x, z, wide, high, run, low=0., turn=0., carved_=None, color=MARBLE, rails=True):
    """白石踏跺：当中可以有一块雕龙的御路石，两边栏杆顺坡下来。"""
    n = 2 if S.far else max(3, round(high / .17))
    p = Part()
    lanes = [(-wide / 2, wide / 2)] if not carved_ else [(-wide / 2, -carved_ / 2), (carved_ / 2, wide / 2)]
    with S.at(x, low, z, turn):
        for a, b in lanes:
            if S.far:
                p.quad((a, 0, run), (b, 0, run), (b, high, 0), (a, high, 0))
                continue
            for i in range(n):
                h = high * (n - i) / n
                z0, z1 = run * i / n, run * (i + 1) / n
                p.quad((a, h, z1), (b, h, z1), (b, h, z0), (a, h, z0)).quad((a, h - high / n, z1), (b, h - high / n, z1), (b, h, z1), (a, h, z1))
        if carved_:
            m = carved_ / 2
            p.quad((-m, .06, run + .1), (m, .06, run + .1), (m, high + .06, 0), (-m, high + .06, 0))
        for s in (1, -1):  # 垂带
            e = s * (wide / 2 + .16)
            p.quad((e - .17, .02, run + .15), (e + .17, .02, run + .15), (e + .17, high + .08, 0), (e - .17, high + .08, 0))
            o = s * (wide / 2 + .33)
            t = [(o, 0, run + .15), (o, 0, 0), (o, high + .08, 0)]
            p.face(t if s > 0 else t[::-1], [(0, 0)] * 3)
        S.put('q-marble', p, color=color)
        if carved_ and not S.far:
            r = once('q-yulu', yulu)
            lean = math.atan2(high, run)
            long = math.hypot(high, run)
            S.put('q-marble', r, (0, high / 2 + .06, run / 2 + .05), spin('x', lean), (carved_ * .92, 1, long * .96), color=color)
        S.block(0, run / 2, wide + .6, run, high, 0, 0, True)
        if rails:
            k = max(1, round(run / 1.3))
            for s in (1, -1):
                e = s * (wide / 2 + .16)
                if S.far:
                    q = Part().beam((e, .45, run), (e, high + .45, 0), .12, .7)
                    S.put('q-marble', q, color=color)
                    continue
                P = Part()
                L = lambda t, up: (e, high * (1 - t) + up, run * t)
                P.beam(L(0, .82), L(1, .82), .15, .13).beam(L(0, .32), L(1, .32), .10, .42)
                for i in range(k + 1):
                    S.put('q-marble', stamp('post', baluster_q), L(i / k, .02), color=color)
                S.put('q-marble', P, color=color)
                for i in range(k):
                    t = (i + .5) / k
                    S.block(e, run * t, .18, run / k, high * (1 - t) + 1., max(0., high * (1 - t) - .6))


def yulu():
    """御路石上的浮雕：云里两条龙戏珠，下头海水江崖。平放，1 米见方、面朝上，要自己拉长。"""
    c = Clay((-.52, -.52, -.03), (.52, .52, .10), .011)
    c.join(c.box((0, 0, -.01), (.5, .5, .016), .004))
    for s in (1, -1):
        P = [(s * (.16 + .16 * math.sin(i * .85)), -.30 + i * .072, .018) for i in range(10)]
        c.join(c.path(P, [.018 + .024 * math.sin(min(1, i / 5) * 1.57) for i in range(10)], fine=4), .006)
        h = P[-1]
        c.join(c.egg((h[0] - s * .05, h[1] + .03, .025), (.055, .045, .032)), .01)
        for i in (3, 6):
            q = P[i]
            c.join(c.path([q, (q[0] + s * .08, q[1] + .03, .02), (q[0] + s * .10, q[1] - .02, .02)], [.018, .013, .008], fine=3), .005)
    c.join(c.ball((0, .36, .01), .042), .006)
    rng = np.random.default_rng(4)
    for i in range(26):
        x, y = rng.random() * .9 - .45, rng.random() * .72 - .24
        c.join(c.path([(x - .04, y, .012), (x, y + .018, .016), (x + .045, y + .002, .012)], [.010, .018, .009], fine=3), .005)
    for i in range(7):  # 海水江崖
        c.join(c.path([(-.45 + i * .15 - .06, -.47, .01), (-.45 + i * .15, -.38 - .02 * (i % 2), .02), (-.45 + i * .15 + .06, -.47, .01)], [.018, .026, .018], fine=3), .004)
    c.join(c.box((0, .492, .012), (.5, .012, .016), .003)).join(c.box((0, -.492, .012), (.5, .012, .016), .003)).join(c.box((.488, 0, .012), (.012, .5, .016), .003)).join(c.box((-.488, 0, .012), (.012, .5, .016), .003))
    ob = thin(c.mesh('yulu', 1), 2400)
    p = part_of(ob)
    p.v = [(x, y * .55, z) for x, y, z in p.v]
    keep = Part()  # 底下看不见的面不要
    i = 0
    for f in p.f:
        t = p.t[i:i + len(f)] if p.t else [(0, 0)] * len(f)
        i += len(f)
        if max(p.v[k][1] for k in f) > -.008:
            keep.face([p.v[k] for k in f], t)
    return keep


def flags(S, w, d, y=.03, color=None, paint='q-pave', at=(0, 0)):
    """一片铺地。网页里按位置贴图，所以一整片就够。"""
    n, m = (1, 1) if S.far else (max(1, round(w / 14)), max(1, round(d / 14)))
    p = Part()
    for i in range(n):
        for j in range(m):
            x0, x1, z0, z1 = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n, -d / 2 + d * j / m, -d / 2 + d * (j + 1) / m
            p.quad((x0, 0, z1), (x1, 0, z1), (x1, 0, z0), (x0, 0, z0))
    S.put(paint, p, (at[0], y, at[1]), color=color)


def road(S, w, long, y=.05, at=(0, 0), side=True):
    """御路：当中一溜大白石板，两边砖牙子。"""
    if S.far:
        S.put('q-marble', Part().quad((-w / 2, 0, long / 2), (w / 2, 0, long / 2), (w / 2, 0, -long / 2), (-w / 2, 0, -long / 2)), (at[0], y, at[1]), color=0xb9b4a6)
        return
    rng = np.random.default_rng(int(long * 7))
    tones = [0xc6c1b3, 0xb5b0a2, 0xd0cbbd, 0xa9a598]
    bags = [Part() for _ in tones]
    n = max(1, round(long / 1.5))
    for i in range(n):
        z0, z1 = -long / 2 + long * i / n, -long / 2 + long * (i + 1) / n
        cuts = [-w / 2, -w * .17, w * .17, w / 2] if w > 2.4 else [-w / 2, w / 2] if i % 2 else [-w / 2, w * .1, w / 2]
        for a, b in zip(cuts, cuts[1:]):
            g = .012
            bags[rng.integers(4)].box(b - a - 2 * g, .05, z1 - z0 - 2 * g, ((a + b) / 2, 0, (z0 + z1) / 2), None, 'b')
    for b, c in zip(bags, tones):
        S.put('q-marble', b, (at[0], y - .045, at[1]), color=c)
    if side:
        for s in (1, -1):
            S.box('q-pave', .34, .07, long, (at[0] + s * (w / 2 + .17), y - .05, at[1]), skip='b')


def coat_wall(S, passes, wide, deep=11., clear=4.8, P=4.4, high=8.):
    """宫门城台外面刷的红墙（门洞留出来），墙脚是白石须弥座。"""
    span = passes * P + (passes - 1) * 2.6
    n = 6 if S.far else 16
    p = Part()
    for f in (1, -1):
        z = f * (deep / 2 + .07)
        add = lambda q: p.face([(a, b, z) for a, b in (q if f > 0 else q[::-1])], [(0, 0)] * len(q))
        edges = [-wide / 2 - .07]
        for i in range(passes):
            cx = -span / 2 + P / 2 + i * (P + 2.6)
            edges += [cx - P / 2, cx + P / 2]
            half, spring = P / 2, clear - P / 2
            arc = Part()
            for k in range(n):
                a0, a1 = math.pi - math.pi * k / n, math.pi - math.pi * (k + 1) / n
                q0, q1 = (cx + math.cos(a0) * half, spring + math.sin(a0) * half), (cx + math.cos(a1) * half, spring + math.sin(a1) * half)
                add([q0, q1, (q1[0], high), (q0[0], high)])
                e = lambda q, r: (cx + (q[0] - cx) * r, spring + (q[1] - spring) * r, z + f * .06)
                c = [e(q0, 1.), e(q1, 1.), e(q1, 1.16), e(q0, 1.16)]
                arc.face(c if f > 0 else c[::-1], [(0, 0)] * 4)
            if not S.far:
                S.put('q-marble', arc, color=MARBLE)
        edges.append(wide / 2 + .07)
        for a, b in zip(edges[::2], edges[1::2]):
            add([(a, .9), (b, .9), (b, high), (a, high)])
            for (e0, y0), (e1, y1) in zip(SUMERU, SUMERU[1:]):
                c = [(a, y0 * .95, z + f * e0), (b, y0 * .95, z + f * e0), (b, y1 * .95, z + f * e1), (a, y1 * .95, z + f * e1)]
                S.put('q-marble', Part().face(c if f > 0 else c[::-1], [(0, 0)] * 4), color=MARBLE)
    S.put('q-wall', p)
    for s in (1, -1):
        S.put('q-wall', Part().quad((0, .0, deep / 2 + .07), (0, .0, -deep / 2 - .07), (0, high, -deep / 2 - .07), (0, high, deep / 2 + .07)), (s * (wide / 2 + .07), 0, 0), 0 if s > 0 else math.pi)


# ---------- 圆殿、八角亭 ----------
GREENS, BLUES_, YELLOWS = 0x2c6a4a, 0x24466f, 0xc08528


def qring(S, r, n, h, y=0., code='d', opened=(), k=.8, small=True, dh=.55, step=.55, dou_=True, pin=.2, first=0.):
    """一圈 n 间：柱子、门窗、梁枋、斗拱。code：d 隔扇、w 槛窗、o 敞着。返回到斗拱顶有多高。"""
    half, off = r * math.sin(math.pi / n), r * math.cos(math.pi / n)
    tall = 0
    for i in range(n):
        a = first + 2 * math.pi * i / n
        with S.at(0, y, 0, a):
            tall = beams(S, [-half, half], off, h, 0, k, small, .10)
            if code != 'o' and i not in opened:
                screen(S, -half, half, 0, h - tall, off - .06, 'door' if code == 'd' else 'window')
            if dou_:
                dou(S, [-half, half], off, h, 0, dh, step, .5)
            if S.far:
                S.box('q-lacquer', pin * 1.7, h, pin * 1.7, (half, 0, off), skip='tb')
            else:
                S.put('q-lacquer', pillar(), (half, 0, off), scale=(pin, h, pin)).put('q-marble', foot(), (half, 0, off), scale=(pin, 1, pin), color=MARBLE)
    if dou_:
        S.put('q-lacquer', Part().lathe([(off - .1, h), (off - .1, h + dh)], n, first - math.pi / n, first - math.pi / n + 2 * math.pi), (0, y, 0))
    return h + (dh if dou_ else 0)


def qround(S, r, r_in, h, color, seg=48, ribs=None, over=1.2, solid=True, **kw):
    redress(S, lambda T: round_roof(T, r, r_in, h, 'q-glaze', color, 'q-glaze', color, over=over, seg=seg, ribs=ribs, solid=solid, **kw), SWAP)


def knob(S, y, k=1.):
    S.put('q-gilt', Part().lathe([(.95, -.3), (1., .15), (.55, .5), (.45, 1.1), (.85, 1.5), (.95, 2.0), (.55, 2.6), (.2, 3.1), (0, 3.3)], 8 if S.far else 18), (0, y, 0), scale=(k, k, k))


def ringfence(S, r, y, gaps=(), n=24, gap=1.7, color=MARBLE):
    """圆台边上的白石栏杆；gaps 是 (方向, 半宽)。"""
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        spans = [(a0, a1)]
        for g, w in gaps:
            e = math.asin(min(1, w / r))
            for z in (0, 2 * math.pi, -2 * math.pi):
                lo, hi = g + z - e, g + z + e
                spans = [x for u, v in spans for x in (((u, min(v, lo)), (max(u, hi), v)) if hi > u and lo < v else ((u, v),)) if x[1] - x[0] > .3 / r]
        for p, q in spans:
            fence(S, (math.sin(p) * r, math.cos(p) * r), (math.sin(q) * r, math.cos(q) * r), y, gap, color, heads=0)


def terrace(S, r, h, y=0., n=48, color=MARBLE, tones=None, r_in=0., rings=9, solid=8):
    """圆台一层：须弥座的壁，扇面石板的台面。"""
    seg = 20 if S.far else n
    prof = [(r + e, t * h) for e, t in (SUMERU if not S.far else [(.14, 0), (0, .5), (.16, 1.)])]
    S.put('q-marble', Part().lathe(prof, seg), (0, y, 0), color=color)
    if S.far or not tones:
        S.put('q-marble', Part().face([(math.sin(a) * (r + .17), 0, math.cos(a) * (r + .17)) for a in np.linspace(0, 2 * math.pi, seg + 1)[:-1]], [(0, 0)] * seg), (0, y + h, 0), color=color)
    else:
        rng = np.random.default_rng(int(r * 10))
        bags = [Part() for _ in tones]
        R = np.linspace(r_in, r + .17, rings + 1)
        for i in range(rings):
            m = 9 * (i + 1) if r_in == 0 else max(24, round(2 * math.pi * R[i] / 1.5))
            for q in range(m):
                a0, a1 = 2 * math.pi * (q + .02) / m, 2 * math.pi * (q + .98) / m
                r0, r1 = R[i] + (.012 if i else 0), R[i + 1] - .012
                P = lambda a, rr: (math.sin(a) * rr, 0, math.cos(a) * rr)
                b = bags[rng.integers(len(bags))]
                if r0 < .05:
                    b.face([P(a0, r1), P(a1, r1), (0, 0, 0)], [(0, 0)] * 3)
                else:
                    b.quad(P(a0, r1), P(a1, r1), P(a1, r0), P(a0, r0))
        S.put('q-marble', Part().face([(math.sin(a) * (r + .1), -.012, math.cos(a) * (r + .1)) for a in np.linspace(0, 2 * math.pi, seg + 1)[:-1]], [(0, 0)] * seg), (0, y + h, 0), color=0x6f6b61)
        for b, c in zip(bags, tones):
            S.put('q-marble', b, (0, y + h, 0), color=c)
    if solid:
        ring_block(S, r, y + h, y, solid)


# ---------- 牌楼 ----------
def pailou(S, widths, words=None, high=5.2, tile=GREENS, deep=.42, solid=True, both=True):
    """冲天柱的木牌楼：柱子穿出屋顶，每间两道额枋夹着花板，上面斗拱托一座小屋顶；柱脚是夹杆石，前后有斜撑。"""
    xs = np.concatenate([[0], np.cumsum(widths)]) - sum(widths) / 2
    n = len(widths)
    mid = (n - 1) / 2
    lift = lambda i: high + (1.0 if abs(i - mid) < .6 else .45 if abs(i - mid) < 1.6 and n > 3 else 0)
    for j, x in enumerate(xs):
        top = max(lift(i) for i in (j - 1, j) if 0 <= i < n) + 2.9
        S.put('q-lacquer', Part().lathe([(.25, 0), (.23, top)], 6 if S.far else 12), (x, 0, 0))
        S.box('q-marble', .92, 1.35, .92, (x, 0, 0), color=0xc9c4b6, skip='b')
        S.block(x, 0, .95, .95, top)
        S.put('q-glaze', Part().lathe([(.25, top - .05), (.36, top + .1), (.30, top + .5), (.36, top + .75), (0, top + .95)], 6 if S.far else 10), (x, 0, 0), color=0x2b3f3a)
        if not S.far:
            S.box('q-marble', 1.02, .14, 1.02, (x, 1.35, 0), color=0xc9c4b6)
            for f in (1, -1):
                S.put('q-lacquer', Part().beam((0, .3, f * 2.1), (0, high - .6, f * .15), .17, .17), (x, 0, 0))
                S.box('q-marble', .5, .4, .5, (x, 0, f * 2.15), color=0xc9c4b6)
                S.block(x, f * 1.9, .4, .9, 1.4)
    for i in range(n):
        a, b = xs[i] + .2, xs[i + 1] - .2
        w, y = b - a, lift(i)
        for f in (1, -1):
            t = 0. if f > 0 else math.pi
            X = [a, b] if f > 0 else [-b, -a]
            v = {k: V(k) for k in ('big', 'big2', 'small', 'board')}
            put = lambda name, y0, y1, z: S.put('q-paint', Part().quad((X[0], y0, z), (X[1], y0, z), (X[1], y1, z), (X[0], y1, z), [(0, v[name][0]), (1, v[name][0]), (1, v[name][1]), (0, v[name][1])]), turn=t)
            put('small', y - 1.75, y - 1.35, .15)
            put('board', y - 1.35, y - .5, .06)
            put('big', y - .5, y, .17)
            dou(S, X, .16, y, t, .55, .5, .42)
        if not S.far:
            S.box('q-lacquer', w, .42, .29, ((a + b) / 2, y - 1.76, 0), skip='lrfk')
            S.box('q-lacquer', w, .5, .32, ((a + b) / 2, y - .505, 0), skip='lrfk')
            for s, x in ((1, a), (-1, b)):
                S.put('q-paint', cell(Part().slab([(0, 0), (0, -.55), (.2, -.42), (.5, -.2), (.9, 0)], .10), 'green'), (x, y - 1.75, 0), scale=(s, 1, 1))
        with S.at((a + b) / 2, y + .5, 0):
            redress(S, lambda T: roof(T, w + .1, 1.9, .95, 'xie', 'q-glaze', tile, 'q-glaze', tile, over=.55, solid=False, lite=True, ends=not S.far, gable=.5), SWAP)
    if words:
        with S.at(0, 0, 0):
            plaque(S, words, lift(mid) - 1.33, .12, .8, flat=True)
        if both:
            with S.at(0, 0, 0, math.pi):
                plaque(S, words, lift(mid) - 1.33, .12, .8, flat=True)


_beast = L.beast


def beast(S, kind, faces):
    p = _beast(S, kind, faces)
    key = f'beast-{kind}-{faces}'
    p.stamp = key
    SHAPES[key] = p
    return p


L.beast = beast
_plains = {}


def plain_(part):
    key = getattr(part, 'stamp', None)
    if key is None:
        return _plain(part)
    q = _plains.get(key) or _plains.setdefault(key, _plain(part))
    q.stamp = key + '-gold'
    SHAPES[q.stamp] = q
    return q


L._plain = plain_
