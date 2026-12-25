"""清朝（乾隆中后期）的人：八件身上衣服，和一箱帽子、发髻、辫子、手里的东西。依据见 docs/清代人物依据.md。
用法：blender -b --factory-startup -P people_qing.py -- only=gua,ma,gear    存进 public/walk/qing/
      样子到网页里看：scripts/walk/qing-show.ts
一件衣服给好几种人穿：能换颜色的地方记在第四格里，1 是主色，0.25 是第二种颜色，0.5 是手（跟着脸的肤色），0 是固定的颜色。
存成图时分开放：主色在 _n.webp 的蓝格，第二色和手在 _c.webp 的透明格（0.5 是没有，往上是第二色，往下是手），交界处才不会糊出白边。
补子、团龙、海水江崖不在这儿画，由网页按位置贴（qing_deco.py 画的那张图）。
坐标和 people.py 一样：脸朝 -y，z 朝上，人的左手在 +x；清朝衣服往右掩，开口在 -x 那边。"""
import math
import sys
import traceback
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from kit import *  # noqa: E402,F403
import people as P  # noqa: E402
from cloth import armness, sew  # noqa: E402

MAIN, SECOND, FIXED = 1., .25, 0.
S_, E_, W_ = (np.array(v) for v in P.NARROW)
FORE = (W_ - E_) / np.linalg.norm(W_ - E_)
NAVY, INK, GILT, PALE, WARM = hexed(0x20263a), hexed(0x17130f), A(.62, .38, .10), hexed(0xb9c8cf), hexed(0xb8ac92)

# 直身的袍褂：不收腰，从肩膀直落下来。每行：高、半宽、半厚、前后偏移。
UPPER = [(1.50, .052, .050, .024), (1.455, .060, .058, .022), (1.425, .098, .072, .018), (1.395, .146, .086, .010)]
MAN = UPPER + [(1.35, .168, .102, .006), (1.28, .175, .116, .0), (1.18, .173, .121, .0), (1.05, .172, .122, .002), (.93, .180, .128, .002), (.75, .197, .144, .0), (.45, .226, .172, .0), (.10, .262, .206, .0)]
wider = lambda table, k: [(z, a + k * float(st(-z, -1.44, -1.34)), b + k * float(st(-z, -1.44, -1.34)), y) for z, a, b, y in table]
LADY = UPPER + [(1.35, .168, .100, .006), (1.28, .176, .112, .0), (1.18, .172, .114, .0), (1.05, .172, .118, .002), (.93, .182, .126, .002), (.75, .196, .142, .0), (.45, .222, .168, .0), (.05, .254, .200, .0)]
SKIRT = UPPER + [(1.28, .150, .096, .0), (1.05, .146, .094, .002), (.93, .168, .116, .002), (.75, .200, .150, .0), (.45, .244, .194, .0), (.03, .296, .244, .004)]
short_arm = lambda k: tuple(tuple(v) for v in (S_, E_, E_ + (W_ - E_) * k))
CUTS = {'robe': MAN, 'coat': wider(MAN, .016), 'jacket': wider(MAN, .016), 'short': MAN, 'dress': LADY, 'skirt': SKIRT, 'tunic': wider(LADY, .012)}
SEW = {
    'robe': dict(cut='robe', hem=.13, sleeve=.040, pleats=5, deep=.045, seed=61, collar='round', sash=0),
    'coat': dict(cut='coat', hem=.36, sleeve=.066, pleats=5, deep=.030, seed=62, collar='round', sash=0),
    'jacket': dict(cut='jacket', hem=.80, sleeve=.068, pleats=5, deep=.022, seed=63, collar='round', sash=0),
    'short': dict(cut='short', hem=.70, sleeve=.046, pleats=9, deep=.040, seed=64, collar='round', sash=.028),
    'dress': dict(cut='dress', hem=.085, sleeve=.062, pleats=5, deep=.040, seed=65, collar='round', sash=0),
    'skirt': dict(step=.0125, frames=36, cut='skirt', hem=.035, sleeve=.040, pleats=20, deep=.075, seed=66, collar='round', sash=.02),
    'tunic': dict(step=.0125, frames=36, cut='tunic', hem=.52, sleeve=.090, pleats=5, deep=.030, seed=67, collar='round', sash=0),
}
ARM = {'coat': .62, 'jacket': .30, 'dress': .84, 'tunic': .74}  # 袖子到小臂的几成
LADIES = ('dress', 'skirt', 'tunic')


def soften(p, n, far=.030):
    """肩头抹圆：清朝衣服肩上没有接缝，裁片缝起来的那道棱要化开。只动肩头一小块，慢慢过渡到别处。"""
    x, z = np.abs(p[:, 0]), p[:, 2]
    w = st(x, .085, .125) * st(-x, -.245, -.205) * st(z, 1.24, 1.31)
    out = p.copy()
    for s in (1, -1):
        on = np.where((w > .01) & (p[:, 0] * s > 0))[0]
        near = np.where((x > .05) & (x < .29) & (z > 1.19) & (p[:, 0] * s > 0))[0]
        near = near[::max(1, len(near) // 5000)]
        for i in np.array_split(on, max(1, len(on) // 400)):
            d = ((p[i][:, None] - p[near][None]) ** 2).sum(2)
            k = np.exp(-d / (far * .55) ** 2) * (n[i] @ n[near].T > .2)
            mean = k @ p[near] / k.sum(1)[:, None]
            move = ((mean - p[i]) * n[i]).sum(1) + .0035  # 只沿着面往里外挪；磨平会缩进去一点，补回来
            out[i] += n[i] * (move * w[i])[:, None]
    return out


def crisp(ob, rest, cut):
    """领口、大襟那一带的面再切细两刀：镶边只有几毫米宽，面太大画出来是锯齿。"""
    if cut in ('coat', 'jacket', 'skirt'):
        return rest
    import bmesh
    far = np.full(len(rest), 9.)
    for a, b in zip(LAPEL[:-1], LAPEL[1:]):
        far = np.minimum(far, P.band(rest[:, 0], rest[:, 2], a, b)[0])
    on = (rest[:, 1] < .012) & (far < .034) | (rest[:, 2] > 1.34) & (np.abs(np.hypot(rest[:, 0], rest[:, 1] - .02) - .094) < .014)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if on[e.verts[0].index] and on[e.verts[1].index]], cuts=2, use_grid_fill=True)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    r = np.empty(len(ob.data.vertices) * 3, 'f4')
    ob.data.attributes['rest'].data.foreach_get('vector', r)
    return r.reshape(-1, 3).astype(float)


class Cloth:
    """一件衣服，和往上画花边、纽扣的工具。x、y、z 是裁剪时（胳膊张开）的位置，画起来不歪。"""

    def __init__(self, cut, dye=MAIN, rgb=None, silk=.0):
        self.cut, self.look = cut, dict(SEW[cut])
        self.female = cut in LADIES
        self.final = short_arm(ARM[cut]) if cut in ARM else P.NARROW
        self.ob, rest, self.bones = sew(self.look, self.female, CUTS[cut], P.profile, self.final)
        rest = crisp(self.ob, rest, cut)
        self.p, self.n = points(self.ob), normals(self.ob)
        self.p = soften(self.p, self.n)
        self.x, self.y, self.z = rest.T
        self.arm = armness(rest, self.bones)
        self.body, self.front = self.arm < .3, (self.y < .012) & (self.arm < .3)
        s, e, w = self.bones
        q = np.stack([np.abs(self.x), self.y, self.z], 1)
        self.fore = (q - e) @ (w - e) / ((w - e) @ (w - e))  # 沿小臂走到几成，肘是 0，袖口是 1
        self.tip = (self.fore - 1) * np.linalg.norm(w - e)
        p = self.p
        k = .93 + .07 * noise(p, 14, 2) + .05 * noise(p, 55, 5) + .04 * noise(p * np.array([1, 1, .2]), 420, 6)
        self.k = k
        self.rgb = np.outer(k * (.80 if rgb is None else 1.05), np.ones(3) if rgb is None else rgb)
        self.dye, self.up = np.full(len(p), dye if rgb is None else FIXED), np.zeros(len(p))
        self.around = np.arctan2(self.x, -self.y) * .19
        self.low = cut not in ('coat', 'jacket')  # 大襟的衣服，纽扣一路到身侧；对襟的都在正中
        if silk:  # 暗花：同色团纹，侧着光才看得出来
            cell = .092
            row = np.floor(self.z / cell)
            u, v = ((self.around / cell + row * .5) % 1 - .5) * cell, (self.z / cell - row - .5) * cell
            r, way = np.hypot(u, v), np.arctan2(v, u)
            curl = (np.abs(r - .029) < .0035) | ((r < .024) & (np.sin(way * 3 + r * 300) > .15))
            self.rgb *= (1 + silk * np.where(curl, 1, -.15) * self.body)[:, None]

    def put(self, where, rgb=None, dye=FIXED, lift=0., tone=.80):
        """rgb 不给就是能换色的浅灰，dye 是跟主色还是第二色。"""
        w = np.clip(np.asarray(where, float), 0, 1)
        col = np.outer(1 + (self.k - .93) * 2, np.ones(3) * tone if rgb is None else rgb)
        self.rgb = self.rgb * (1 - w[:, None]) + col * w[:, None]
        self.dye = np.where(w > .5, dye, self.dye)
        self.up = np.maximum(self.up, w * lift)

    def seam(self, wide, rgb=None, dye=FIXED, lift=.002, side=0., tone=.80):
        """沿大襟画一道边。side 往一边偏多少。胸前按正面量，到腋下以后顺着身子一圈的长度量，不然侧面会糊成一大块。"""
        far = np.full(len(self.x), 9.)
        for line, x, on in ((LAPEL, self.x, self.front), (SIDE, self.around, self.body)):
            for a, b in zip(line[:-1], line[1:]):
                far = np.where(on, np.minimum(far, P.band(x + side, self.z, a, b)[0]), far)
        self.put(st(wide - far, -.0020, .0020) * self.body, rgb, dye, lift, tone)

    def off(self, a, b):
        """离纽扣中心横着多远；腋下以后的纽扣 a 是离大襟边多远。"""
        return self.x - a if b > 1.24 or abs(a) < 1e-6 and not self.low else self.around - float(np.interp(-b, [-z for _, z in SIDE], [x for x, _ in SIDE])) - a

    def cuff(self, wide, rgb=None, dye=FIXED, lift=.002, at=0., tone=.80):
        t = self.tip
        self.put(st(t, -wide - at - .001, -wide - at + .001) * st(-t, at - .001, at + .001) * (self.arm > .5), rgb, dye, lift, tone)

    def dots(self, spots, r, rgb, lift=.005):
        """纽扣：鼓起来的小圆点。"""
        for a, b in spots:
            self.put(st(r - np.hypot(self.off(a, b), self.z - b), -.0012, .0012) * (self.body if self.low and b <= 1.24 else self.front), rgb, FIXED, lift)

    def loops(self, spots, long, rgb, near=.0):
        """纽襻：扣子两边的横条。"""
        for a, b in spots:
            q = np.abs(self.off(a, b))
            self.put(st(.0018 - np.abs(self.z - b), -.001, .001) * st(long - q, -.001, .001) * (self.body if self.low and b <= 1.24 else self.front) * (q > near), rgb, FIXED, .002)

    def dirt(self, hem):
        dusty = st(-self.z, -(hem + .22), -hem) * (.55 + .45 * noise(self.p, 22, 8)) * self.body
        self.rgb *= 1 - .35 * np.clip(dusty, 0, 1)[:, None] * np.array([.55, .75, 1.])

    def done(self, drop_=None):
        place(self.ob, self.p + self.n * self.up[:, None])
        colour(self.ob, np.concatenate([self.rgb, self.dye[:, None]], 1))
        if drop_ is not None:
            prune(self.ob, drop_)
        return self.ob


# 大襟：从领口正中往右斜下，过胸前到腋下，再沿身侧直下
LAPEL = [(.0, 1.436), (-.030, 1.405), (-.078, 1.376), (-.122, 1.340), (-.150, 1.290), (-.160, 1.240)]
SIDE = [(-.245, 1.240), (-.285, 1.12), (-.298, 1.02), (-.298, .05)]
KNOTS = [(-.012, 1.424), (-.092, 1.368), (-.156, 1.262), (.0, 1.10), (.0, .98)]


def tube_(rows, n, name='tube'):
    """一圈圈的点连成筒。"""
    m = len(rows)
    v = np.concatenate(rows)
    return make(name, v, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)])


def ring(rgb, dye=FIXED, high=.030, r=(.066, .069), low=1.432, tilt=.30, thick=.004):
    """一圈领子：前低后高的矮筒。"""
    n, m = 72, 6
    a = np.linspace(-math.pi, math.pi, n, endpoint=False)
    rows = []
    for t in np.linspace(0, 1, m + 1):
        k = 1.20 - .22 * t ** .6
        x, y = np.sin(a) * r[0] * k, -np.cos(a) * r[1] * k
        rows.append(np.stack([x, .012 + y, low - .016 * (1 - t) + (y + r[1]) * tilt * t ** .5 + t * high], 1))
    ob = tube_(rows, n, 'ring')
    p = points(ob)
    c = np.ones((len(p), 4))
    line = np.repeat(np.linspace(0, 1, m + 1), n)
    c[:, :3] = np.outer((1 - .25 * (line > .86)) * (1 + .05 * noise(p, 200, 1)), rgb)
    c[:, 3] = dye
    colour(ob, c)
    return modify(ob, 'SOLIDIFY', thickness=thick, offset=1)


def yoke(c, rgb=None, dye=MAIN, r=(.066, .069), low=1.432, high=.030, tilt=.30):
    """领圈和衣服之间的垫布：从领圈腰里斜着接到衣服底下，后领那儿就不会露出缝来。"""
    from mathutils import Vector
    tree, n, m = P.surface(c.ob), 40, 7
    a = np.linspace(-math.pi, math.pi, n, endpoint=False)
    x, y = np.sin(a), -np.cos(a)
    start = low - .011 + (y + 1) * r[1] * tilt * .55 + .3 * high
    away = np.linspace(0, .075, m)
    zs, gone = np.full((m, n), np.nan), np.tile(away[:, None], n)
    zs[0] = start
    for j in range(1, m):
        for i in range(n):
            hit = tree.ray_cast(Vector((x[i] * (r[0] * 1.07 + away[j]), .012 + y[i] * (r[1] * 1.07 + away[j]), 1.62)), Vector((0, 0, -1)))
            if hit[0] and hit[0][2] > 1.385:
                zs[j, i] = hit[0][2] - .012
    for i in range(n):
        ok = ~np.isnan(zs[:, i])
        last = np.where(ok)[0][:4][-1]  # 塞进衣服底下三四厘米就够；再往外出了身子，会从前胸后背支出来
        gone[last:, i] = away[last]
        zs[:, i] = np.interp(gone[:, i], away[ok], zs[ok, i])
    ob = tube_([np.stack([x * (r[0] * 1.07 + gone[j]), .012 + y * (r[1] * 1.07 + gone[j]), zs[j]], 1) for j in range(m)], n, 'yoke')
    k = np.ones((n * m, 4))
    k[:, :3] = np.outer(.92 + .06 * noise(points(ob), 60, 2), np.ones(3) * .8 if rgb is None else rgb)
    k[:, 3] = dye if rgb is None else FIXED
    return colour(ob, k)


def across():
    """小臂的两根横轴：头一根朝外，是手背那边。"""
    x = np.cross((0, 1, 0), FORE)
    x /= np.linalg.norm(x)
    return x, np.cross(FORE, x)


def hoof(rgb, edge):
    """马蹄袖：袖口接出一个半圆，盖在手背上。"""
    n, m = 40, 8
    x, y = across()
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    out = np.maximum(0, np.cos(a)) ** .8
    long = .010 + .066 * out
    rows = []
    for t in np.linspace(0, 1, m + 1):
        r = .0465 + .010 * t + .004 * out * t
        rows.append(W_ + FORE * (-.028 + t * (long + .028))[:, None] + (np.outer(np.cos(a) * .86, x) + np.outer(np.sin(a), y)) * r[:, None])
    ob = tube_(rows, n, 'hoof')
    p, t = points(ob), np.repeat(np.linspace(0, 1, m + 1), n)
    c = np.zeros((len(p), 4))
    c[:, :3] = np.where((t > .84)[:, None], edge, rgb) * (1 + .08 * noise(p, 160, 1))[:, None]
    colour(ob, c)
    return modify(ob, 'SOLIDIFY', thickness=.003, offset=0)


def sleeve_in(start, r, rgb=(.72, .70, .64)):
    """外袖口里露出的里袖。"""
    n = 28
    x, y = across()
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    a0, a1 = E_ + (W_ - E_) * (start - .12), W_ + FORE * .004
    ob = tube_([a0 + (a1 - a0) * t + (np.outer(np.cos(a), x) + np.outer(np.sin(a), y)) * r * (1 - .18 * t) for t in (0, .5, 1)], n, 'lining')
    c = np.zeros((3 * n, 4))
    c[:, :3] = rgb
    colour(ob, c)
    return modify(ob, 'SOLIDIFY', thickness=.003, offset=-1)


def mouth(c, rgb=None, dye=FIXED, wide=.016, out=.0025):
    """袖口外头包一圈边：布料减过面以后袖口会起毛刺，拿这圈盖住，也显得厚实。只做左边。"""
    n = 24
    x, y = across()
    on = (c.arm > .5) & (c.p[:, 0] > 0)
    q = c.p[on] - E_
    u, side = q @ FORE, np.hypot(q @ x, q @ y)
    side = side < c.look['sleeve'] + .075
    q, u = q[side], u[side]  # 身侧的布也沾着一点胳膊的份，离小臂远的不算
    end = np.quantile(u, .995)
    near = u > end - .022
    q, u = q[near], u[near]
    flat = np.stack([q @ x, q @ y], 1)
    mid = np.median(flat, 0)
    for _ in range(4):
        r = np.linalg.norm(flat - mid, axis=1)
        keep = r < np.median(r) * 1.5
        mid = (np.quantile(flat[keep], .97, 0) + np.quantile(flat[keep], .03, 0)) / 2
    flat = flat[np.linalg.norm(flat - mid, axis=1) < np.median(r) * 1.5]
    a, r = np.arctan2(*(flat - mid).T[::-1]), np.linalg.norm(flat - mid, axis=1)
    way = np.linspace(-math.pi, math.pi, n, endpoint=False)
    gap = np.abs((a[None] - way[:, None] + math.pi) % (2 * math.pi) - math.pi)
    size = np.array([np.quantile(r[g < .30], .8) if (g < .30).any() else np.median(r) for g in gap])
    size = (np.roll(size, 1) + size * 2 + np.roll(size, -1)) / 4
    rows = []
    for at, k in ((end - wide, out * .4), (end - wide * .5, out), (end + .0015, out), (end + .003, -.001), (end - .012, -.005)):
        rows.append(E_ + FORE * at + np.outer(mid[0] + np.cos(way) * (size + k), x) + np.outer(mid[1] + np.sin(way) * (size + k), y))
    ob = tube_(rows, n, 'mouth')
    k = np.ones((n * 5, 4))
    k[:, :3] = np.outer(1 + .06 * noise(points(ob), 120, 1), np.ones(3) * .8 if rgb is None else rgb)
    k[n * 4:, :3] *= .5
    k[:, 3] = dye
    return colour(ob, k)


def feet(kind, hem, female=False, trouser=0x3a3f4a, second=False, shoe=0x16130f, cut='long'):
    """裤子、鞋。second：裤子能换第二种颜色。"""
    ob = P.leg(dict(feet=kind, hem=hem, cut=cut, trouser=trouser, shoe=shoe), female)
    p, c = points(ob), colours(ob).copy()
    c[:, 3] = 0
    if second:
        on = p[:, 2] > {'boots': .33, 'shoes': .088, 'bare': .44}[kind]
        c[on, :3] = c[on, :3] / np.maximum(hexed(trouser), 1e-3) * .80
        c[on, 3] = SECOND
    colour(ob, c)
    if kind != 'bare':  # 鞋底收窄、两头收圆，不然像踩着一块木板
        t = (p[:, 1] + .055) / .125
        w = st(-p[:, 2], -.040, -.026)
        p[:, 0] += (p[:, 0] - .100) * (np.sqrt(np.clip(1 - np.abs(t) ** 3 * .62, .1, 1)) * .88 - 1) * w
        p[:, 1] += (p[:, 1] + .055) * -.10 * w
        place(ob, p)
    return ob


def hands(female=False, grip=.55, grip_l=None):
    """两只手垂在身侧，手指自然弯着。"""
    at, way = W_ + FORE * .008, FORE + A(-.10, 0, -.12)
    left = P.hand(at, way, grip if grip_l is None else grip_l, female)
    twin = P.hand(at, way, grip, female)
    right = P.mirror(twin)
    drop(twin)
    return [(left, 4, 380), (right, 6, 380)]


def two(ob, how_l, how_r, faces):
    return [(ob, how_l, faces), (P.mirror(ob), how_r, faces)]


# ---------- 八件衣服 ----------
def robe(under=False):
    """长袍。under：外头还要罩褂子，纽扣、大襟都看不见，就不画。"""
    c = Cloth('robe', silk=.0 if under else .07)
    if not under:
        c.seam(.0035, NAVY * .8, lift=.0025)
        c.dots(KNOTS, .0062, GILT * .8)
        c.loops([(x + .014, z) for x, z in KNOTS[1:]], .020, NAVY, .006)
    c.put(st(.0030 - np.abs(c.around - .298), -.001, .001) * (c.z < .52) * c.body, INK)  # 开衩
    c.put(st(SEW['robe']['hem'] + .006 - c.z, -.001, .001) * c.body, NAVY * .7)
    c.dirt(SEW['robe']['hem'])
    return c


def peep(c, over, fore):
    """罩在里头的那件：只留外衣下摆底下、袖口外头露出来的；挨着外衣下摆那一截往里收，褶子才不会戳出来。"""
    k = 1 - (.19 if over == 'jacket' else .11) * st(c.z, SEW[over]['hem'] - (.13 if over == 'jacket' else .07), SEW[over]['hem'] - .01) * c.body
    c.p = c.p * np.stack([k, k, np.ones(len(k))], 1)
    return ~((c.z < SEW[over]['hem'] + .035) & c.body | (c.arm > .5) & (c.fore > fore))


def gua():
    """官员：石青补褂，里头是蟒袍，露出下摆和马蹄袖。"""
    inner = robe(True)
    low = inner.done(peep(inner, 'coat', .46))
    c = Cloth('coat', rgb=NAVY)
    spots = [(.0, z) for z in (1.412, 1.322, 1.052, .962, .872)]
    c.put(st(.0022 - np.abs(c.x), -.001, .001) * c.front * (c.z < 1.44), INK * .6)
    c.loops(spots, .024, INK, .007)
    c.dots(spots, .0068, GILT)
    c.cuff(.004, INK)
    c.put(st(SEW['coat']['hem'] + .005 - c.z, -.001, .001) * c.body, INK)
    parts = [(c.done(), 'robe', 2800), (low, 'robe', 1000)]
    parts += [(ring(PALE, high=.034), 1, 240), (yoke(c, NAVY), 1, 200)]
    parts += two(mouth(c, NAVY * .8), 4, 6, 200)
    return parts + two(hoof(NAVY * .9, GILT * .8), 4, 6, 150) + hands() + two(feet('boots', .13), 'legL', 'legR', 300)


def ma():
    """长袍外头罩马褂：第二种颜色是马褂。"""
    inner = robe(True)
    inner.cuff(.004, INK)
    low = inner.done(peep(inner, 'jacket', .14))
    c = Cloth('jacket', SECOND, silk=.08)
    spots = [(.0, z) for z in (1.412, 1.302, 1.192, 1.082, .972)]
    c.put(st(.0022 - np.abs(c.x), -.001, .001) * c.front * (c.z < 1.44), INK)
    c.loops(spots, .026, INK, .007)
    c.dots(spots, .0066, GILT * .9)
    c.cuff(.005, INK)
    c.put(st(SEW['jacket']['hem'] + .006 - c.z, -.001, .001) * c.body, INK)
    parts = [(c.done(), 'robe', 1500), (low, 'robe', 1800), (ring(PALE, high=.028), 1, 220), (yoke(c, None, SECOND), 1, 200)]
    parts += two(mouth(c, INK), 4, 6, 200) + two(mouth(inner, NAVY), 4, 6, 200)
    return parts + hands() + two(feet('boots', .13), 'legL', 'legR', 300)


def pao():
    """一件长袍，不罩褂子：太监、读书人。"""
    c = robe()
    c.cuff(.004, NAVY)
    return [(c.done(), 'robe', 3500), (ring(PALE, high=.024), 1, 220), (yoke(c), 1, 200)] + two(mouth(c, NAVY), 4, 6, 200) + hands() + two(feet('shoes', .13), 'legL', 'legR', 300)


def duan():
    """短打：短袄系布腰带，裤脚扎起来。第二种颜色是裤子。"""
    c = Cloth('short')
    c.seam(.0035, NAVY, lift=.0025)
    c.dots(KNOTS, .0062, NAVY)
    c.cuff(.030, WARM)
    c.put(st(.706 - c.z, -.001, .001) * c.body, NAVY)
    c.dirt(.70)
    coat = c.done()
    keep, P.CUTS['short'] = P.CUTS['short'], CUTS['short']
    sash = P.edges(dict(SEW['short'], sash=.024, sash_c=0x4a4338, tails=1, belt=1.02), coat)
    P.CUTS['short'] = keep
    parts = [(coat, 'robe', 2300), (sash, 0, 420), (ring(WARM * .8, high=.018), 1, 200), (yoke(c), 1, 200)] + two(mouth(c, WARM), 4, 6, 200)
    leg = feet('shoes', .70, trouser=0xffffff, second=True, cut='short')
    p, k = points(leg), colours(leg).copy()
    tie = (p[:, 2] > .115) & (p[:, 2] < .175)  # 扎腿带
    k[tie, :3], k[tie, 3] = NAVY * 1.2, 0
    white = (p[:, 2] < .115) & (p[:, 2] > .088)
    k[white, :3], k[white, 3] = A(.62, .60, .54), 0
    colour(leg, k)
    return parts + hands(grip=.75) + two(leg, 'legL', 'legR', 420)


def studs(c, z0, z1):
    """一排排铜钉：离最近一颗多远，和钉在哪一段。"""
    row = np.floor(c.z / .043)
    return np.hypot((c.around + .023 * (row % 2)) % .046 - .023, c.z % .043 - .0215), (c.z > z0) & (c.z < z1)


def jia():
    """八旗兵的甲：布面，钉一排排铜钉，按旗换色。第二种颜色是镶边。"""
    hem = SEW['jacket']['hem']
    c = Cloth('robe')
    side = np.minimum(np.abs(c.around - .298), np.abs(c.around + .298))
    gap = np.minimum(side, np.where(c.front, np.abs(c.x), 9.))  # 甲裳左右两幅，前头正中分开
    c.put(st(.018 - gap, -.001, .001) * c.body, dye=SECOND, lift=.003)
    c.put(st(.0028 - gap, -.001, .001) * c.body, INK * .5)
    c.put(st(.172 - c.z, -.001, .001) * c.body, dye=SECOND, lift=.003)
    r, on = studs(c, .19, .84)
    c.put(st(.0058 - r, -.0012, .0012) * on * (gap > .024) * c.body, GILT * 1.1, lift=.004)
    c.dirt(.13)
    sleeve = c.arm > .5
    c.cuff(.022, dye=SECOND, lift=.003)
    c.put(st(.0055 - np.hypot((c.tip % .043) - .0215, c.y % .046 - .023), -.001, .001) * sleeve * (c.fore < .85), GILT * 1.1, lift=.003)
    low = c.done(peep(c, 'jacket', .14))
    ends = two(mouth(c, None, SECOND, .022, .004), 4, 6, 200)
    c = Cloth('jacket')
    c.put(st(.020 - np.abs(c.x), -.001, .001) * c.front * (c.z < 1.45), dye=SECOND, lift=.003)
    c.put(st(.0022 - np.abs(c.x), -.001, .001) * c.front * (c.z < 1.44), INK * .5)
    c.put(st(hem + .036 - c.z, -.001, .001) * c.body, dye=SECOND, lift=.003)
    r, on = studs(c, hem + .044, 1.39)
    c.put(st(.0058 - r, -.0012, .0012) * on * c.body * (~c.front | (np.abs(c.x) > .027)), GILT * 1.1, lift=.004)
    c.cuff(.020, dye=SECOND, lift=.003)
    c.dots([(.0, z) for z in (1.40, 1.28, 1.16, 1.04, .92)], .0062, GILT)
    parts = [(c.done(), 'robe', 1500), (low, 'robe', 1700)] + ends + two(mouth(c, None, SECOND, .020, .004), 4, 6, 200)
    k = Clay((.06, -.14, 1.14), (.34, .15, 1.48), .0030)  # 护肩：两片搭在肩头
    shell = np.abs(k.egg((.186, .004, 1.300), (.094, .104, .140))) - .0045
    k.join(np.maximum(np.maximum(shell, 1.205 - k.z - (k.x - .18) * .15), .108 - k.x))

    def ink(p, n):
        rgb, dye = np.outer((1 + .06 * noise(p, 60, 1)) * .8, np.ones(3)), np.ones(len(p))
        edge = (p[:, 2] < 1.234 + (p[:, 0] - .18) * .15) | (p[:, 0] < .124)
        dye[edge] = SECOND
        a = np.arctan2(p[:, 1], p[:, 0] - .186) * .1
        dot = (np.hypot(a % .040 - .020, p[:, 2] % .040 - .020) < .0056) & ~edge
        rgb[dot], dye[dot] = GILT * 1.1, 0
        return rgb, dye
    parts += two(P.sculpt(k, 'pad', ink, 1), 'padL', 'padR', 260)
    parts.append((ring(np.ones(3) * .8, SECOND, high=.030, r=(.070, .074)), 1, 200))
    k = Clay((-.24, -.20, .96), (.24, .20, 1.07), .0032)
    a, b, yc = P.profile(k.z, CUTS['jacket'])
    k.join(np.maximum(np.abs((np.sqrt((k.x / a) ** 2 + ((k.y - yc) / b) ** 2) - 1.07) * np.minimum(a, b)) - .006, np.abs(k.z - 1.015) - .017))
    for x in (-.05, .05):
        k.join(k.box((x, -.146, 1.015), (.014, .012, .014), .003), .002)
    plate = lambda p, n: (np.where(((p[:, 1] < -.139) & (np.abs(np.abs(p[:, 0]) - .05) < .016))[:, None], GILT, hexed(0x2a1a12)), np.zeros(len(p)))
    parts.append((P.sculpt(k, 'belt', plate, 1), 0, 260))
    return parts + hands(grip=.7, grip_l=1.0) + two(feet('boots', .13), 'legL', 'legR', 300)


def lama():
    """喇嘛：长袍，斜披红氆氇，从左肩搭下来。"""
    c = robe()
    parts = [(c.done(), 'robe', 2800), (ring(np.ones(3) * .8, SECOND, high=.022), 1, 160), (yoke(c), 1, 200)] + two(mouth(c, None, MAIN), 4, 6, 200)
    k = Clay((-.32, -.28, .26), (.32, .28, 1.49), .0044)
    a, b, yc = P.profile(k.z, CUTS['robe'])
    y = k.y - yc
    th = np.arctan2(k.x / a, -y / b)
    fold = .030 * np.sin(th * 5 + k.z * 11 + np.sin(k.z * 7)) + .016 * np.sin(th * 13 - k.z * 19)
    shell = np.abs((np.sqrt((k.x / a) ** 2 + (y / b) ** 2) - 1.17 - fold) * np.minimum(a, b)) - .0058
    low = (.40 + .12 * np.sin(th + .6)) - k.z
    k.join(np.maximum(np.maximum(shell, k.z - (1.255 + k.x * 1.30)), low), .004)
    k.join(k.path([(.075, -.120, 1.35), (.115, -.075, 1.440), (.128, .015, 1.462), (.118, .095, 1.425), (.095, .128, 1.34)], [.030, .036, .038, .036, .030], (1.2, .45, .5), .01, 6), .02)

    def ink(p, n):
        g = 1 + .10 * noise(p, 25, 1) + .06 * noise(p, 240, 2)
        rgb = np.outer(g, hexed(0x8a2a1e))
        hem = (p[:, 2] - (1.255 + p[:, 0] * 1.30)) > -.022
        rgb[hem] = np.outer(g[hem], hexed(0x641a14))
        return rgb, np.zeros(len(p))
    parts.append((P.sculpt(k, 'wrap', ink, 1), 'robe', 900))
    return parts + hands() + two(feet('boots', .13, shoe=0x5a2418), 'legL', 'legR', 300)


def shrink_foot(ob, wide, x0, y0):
    """脚往裙子里收一点，别从下摆戳出来。"""
    p = points(ob)
    k = wide + (1 - wide) * st(p[:, 2], .10, .24)
    p[:, 0], p[:, 1] = x0 + (p[:, 0] - .098) * k, y0 + (p[:, 1] - .018) * k
    return place(ob, p)


def qi():
    """旗装：一件到脚的直身长袍，不收腰；领口、大襟、袖口镶边是第二种颜色。"""
    c = Cloth('dress', silk=.09)
    hem, neck = SEW['dress']['hem'], np.hypot(c.x, c.y - .02)
    c.seam(.0115, dye=SECOND, lift=.0030, side=-.010)
    c.seam(.0022, GILT * .8, lift=.0036, side=-.0245)
    c.seam(.0018, INK, lift=.001)
    c.put(st(.094 - neck, -.0015, .0015) * (c.z > 1.36), dye=SECOND, lift=.0032)
    c.put(st(.0022 - np.abs(neck - .0975), -.001, .001) * (c.z > 1.36), GILT * .8, lift=.0036)
    c.cuff(.030, dye=SECOND, lift=.003)
    c.cuff(.0045, GILT * .8, lift=.0036, at=.036)
    c.put(st(hem + .030 - c.z, -.001, .001) * c.body, dye=SECOND, lift=.003)
    c.put(st(.0026 - np.abs(c.z - hem - .037), -.001, .001) * c.body, GILT * .8, lift=.0036)
    c.dots(KNOTS, .0062, GILT)
    c.dirt(hem)
    parts = [(c.done(), 'robe', 3500), (ring(np.ones(3) * .8, SECOND, high=.012, r=(.064, .067)), 1, 140), (yoke(c, None, SECOND), 1, 200)]
    parts += two(mouth(c, None, SECOND), 4, 6, 200) + two(sleeve_in(.80, .043), 4, 6, 90) + hands(True, .45)
    return parts + two(shrink_foot(feet('shoes', hem, True, trouser=0xcfc8ba, shoe=0x8c3a34), .80, .092, .006), 'legL', 'legR', 260)


def ao():
    """汉人女子：长袄到膝，下头百褶裙，前头一幅马面。第二种颜色是裙子。"""
    c = Cloth('skirt', SECOND)
    panel = c.front * (c.z < .9)
    c.put(st(.078 - np.abs(c.x), -.001, .001) * panel, dye=SECOND, lift=.004, tone=.86)
    c.put(st(.0028 - np.abs(np.abs(c.x) - .072), -.001, .001) * panel, NAVY, lift=.005)
    vine = np.sin(c.x * 190 + np.sin(c.z * 170) * 2) * np.sin(c.z * 200) > -.1
    c.put(st(.040 - np.abs(c.z - .115), -.001, .001) * st(.060 - np.abs(c.x), -.001, .001) * panel * vine, GILT * .75, lift=.005)
    c.put(st(SEW['skirt']['hem'] + .012 - c.z, -.001, .001) * c.body, NAVY)
    c.dirt(.035)
    low = c.done(~((c.z < SEW['tunic']['hem'] + .08) & c.body))
    c = Cloth('tunic', silk=.08)
    trim, hem, neck = hexed(0x222a3a), SEW['tunic']['hem'], np.hypot(c.x, c.y - .02)
    c.seam(.0100, trim, lift=.0030, side=-.009)
    c.seam(.0020, A(.62, .60, .52), lift=.0034, side=-.0225)
    c.put(st(.092 - neck, -.0015, .0015) * (c.z > 1.36), trim, lift=.0032)
    c.cuff(.044, A(.66, .63, .54), lift=.003)
    c.cuff(.008, trim, lift=.0036)
    c.cuff(.005, trim, lift=.0036, at=.044)
    c.put(st(hem + .022 - c.z, -.001, .001) * c.body, trim, lift=.003)
    for q in (1, -1):  # 两边开衩，衩口镶边
        c.put(st(.016 - np.abs(c.around - q * .298), -.001, .001) * (c.z < .84) * c.body, trim, lift=.003)
    c.dots(KNOTS, .0060, GILT)
    parts = [(c.done(), 'robe', 2800), (low, 'robe', 1300), (ring(A(.62, .60, .54), high=.034, r=(.056, .060), low=1.430), 1, 200), (yoke(c, trim, r=(.056, .060)), 1, 200)]
    parts += two(mouth(c, trim), 4, 6, 200) + two(sleeve_in(.72, .046), 4, 6, 90) + hands(True, .45)
    return parts + two(shrink_foot(feet('shoes', .035, True, trouser=0xcfc8ba, shoe=0x7a2f34), .62, .080, -.010), 'legL', 'legR', 160)


BODIES = {'gua': (gua, False), 'ma': (ma, False), 'pao': (pao, False), 'duan': (duan, False), 'jia': (jia, False), 'lama': (lama, False), 'qi': (qi, True), 'ao': (ao, True)}
LOOK = {'hem': .13, 'cut': 'long', 'sleeve': .04, 'belt': 1.0}


def body(name):
    make_, f = BODIES[name]
    parts = [q for q in make_() if q[0]]
    for q in parts:
        place(q[0], points(q[0]) * A(*P.SLIM[f], 1))
    return parts, f


def weigh(ob, how, look, _own=P.weigh):
    """护肩一半跟上臂、一半跟胸口；别的照 people.py。"""
    if how in ('padL', 'padR'):
        p = points(ob)
        b, w = np.zeros((len(p), 4)), np.zeros((len(p), 4))
        k = np.round(st(-p[:, 2], -1.40, -1.26) * 200)
        b[:, 0], b[:, 1], w[:, 0], w[:, 1] = 1, 3 if how == 'padL' else 5, 255 - k, k
        return b.astype('u1'), w.astype('u1')
    return _own(ob, how, look)


def shade(low, size=512):
    """暗部直接烘在减过面的那份上：比给细模型每个点算快得多。"""
    import bpy
    scene = bpy.context.scene
    m = bpy.data.materials.new('dark')
    m.use_nodes = True
    node = m.node_tree.nodes.new('ShaderNodeTexImage')
    m.node_tree.nodes.active = node
    node.image = im = bpy.data.images.new('dark', size, size, float_buffer=True, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    dress(low, m)
    only(low)
    scene.world = scene.world or bpy.data.worlds.new('w')
    scene.world.light_settings.distance = .35
    scene.cycles.samples = 48
    b = scene.render.bake
    b.use_selected_to_active, b.margin, b.target = False, 6, 'IMAGE_TEXTURES'
    bpy.ops.object.bake(type='AO')
    a = np.empty(size * size * 4, 'f4')
    im.pixels.foreach_get(a)
    a = a.reshape(size, size, 4)[::-1, :, 0]
    big = np.pad(np.repeat(np.repeat(a, 2, 0), 2, 1), 1, 'edge')
    return (big[1:-1, 1:-1] * 2 + big[:-2, 1:-1] + big[2:, 1:-1] + big[1:-1, :-2] + big[1:-1, 2:]) / 6


def export(name):
    """一件衣服分几道工序，每道做完就存在 work/qing-stage 里：机器忙的时候半路停了，下回接着做。"""
    import bpy
    import json
    room = WORK / 'qing-stage' / name
    room.mkdir(parents=True, exist_ok=True)
    save = lambda f: (bpy.ops.wm.save_as_mainfile(filepath=str(room / 'half.blend'), copy=True), (room / 'half.blend').replace(room / f))
    if not (room / 'done.blend').exists():
        if not (room / 'high.blend').exists():
            parts, f = body(name)
            low, how = [], []
            for i, (ob, way, faces) in enumerate(parts):
                for at in [x.name for x in ob.data.color_attributes if x.name != 'Col']:
                    ob.data.color_attributes.remove(ob.data.color_attributes[at])
                ob.name = f'high{i}'
                how.append([way, faces])
            (room / 'how.json').write_text(json.dumps([how, f]))
            save('high.blend')
            say('细模型')
        else:
            bpy.ops.wm.open_mainfile(filepath=str(room / 'high.blend'))
        how, f = json.loads((room / 'how.json').read_text())
        highs, lows, w = [bpy.data.objects[f'high{i}'] for i in range(len(how))], [], []
        for i, (ob, (way, faces)) in enumerate(zip(highs, how)):
            one = copy(ob, f'low{i}')
            for at in [x.name for x in one.data.attributes if x.name in ('rest', 'Col')]:
                one.data.attributes.remove(one.data.attributes[at])
            thin(one, faces)
            b, k = weigh(one, way, LOOK)
            w.append((b, k, np.full(len(b), i)))
            place(one, points(one) + A(i * 3., 0, 0))  # 烘焙时各件挪开，免得烘到别的件上
            place(ob, points(ob) + A(i * 3., 0, 0))
            lows.append(one)
        first = 0
        for one in lows:  # 合到一起时点的先后会变，先编上号
            n = len(one.data.vertices)
            one.data.attributes.new('tag', 'INT', 'POINT').data.foreach_set('value', np.arange(first, first + n, dtype='i4'))
            first += n
        low = fuse('low', lows)
        tag = np.empty(len(low.data.vertices), 'i4')
        low.data.attributes['tag'].data.foreach_get('value', tag)
        bone, load, which = (np.concatenate([q[k] for q in w])[tag] for k in range(3))
        np.savez(room / 'bones.npz', bone=bone, load=load, which=which)
        unfold(low, 60, .004)
        save('done.blend')
        say('展开', sum(len(q.vertices) - 2 for q in low.data.polygons), '面')
    bpy.ops.wm.open_mainfile(filepath=str(room / 'done.blend'))
    how, f = json.loads((room / 'how.json').read_text())
    with np.load(room / 'bones.npz') as d:
        bone, load, which = d['bone'], d['load'], d['which']
    low = bpy.data.objects['low']
    highs = [bpy.data.objects[f'high{i}'] for i in range(len(how))]
    for what in ('color', 'normal', 'mark'):
        if not (room / f'{what}.npy').exists():
            if what == 'mark':  # 三种能换颜色的地方各占一格：主色、第二色、手
                for ob in highs:
                    d = colours(ob)[:, 3]
                    colour(ob, np.stack([d > .75, np.abs(d - .25) < .1, np.abs(d - .5) < .1, d * 0 + 1], 1).astype(float))
            how_ = 'color' if what == 'mark' else what
            # 离得近的先烘；减过面的地方差得远，没打中的再放远一点补（一上来就放远，袖子会烘上身侧的花边）
            got, more = (bake(highs, low, 1024, q, 1, f'{what}{q}', (how_,))[how_] for q in (.009, .024))
            if what == 'color':
                np.save(room / 'miss.npy', got.sum(2) < 1e-6)
            got[np.load(room / 'miss.npy')] = more[np.load(room / 'miss.npy')]
            np.save(room / f'half-{what}.npy', got)
            (room / f'half-{what}.npy').replace(room / f'{what}.npy')
            say('烘', what)
    for ob in highs:
        drop(ob)
    p = points(low)
    p[:, 0] -= which * 3.
    place(low, p)
    colour_, n = np.load(room / 'color.npy'), np.load(room / 'normal.npy').copy()
    colour_ = colour_ * (.32 + .68 * np.clip(shade(low), 0, 1) ** .9)[..., None]
    mark = np.clip(np.load(room / 'mark.npy'), 0, 1)
    n[..., 2] = mark[..., 0]
    clear = .5 + .5 * mark[..., 1] - .4 * mark[..., 2]
    clear = np.where(clear <= .04045, clear / 12.92, ((clear + .055) / 1.055) ** 2.4)  # picture 会一起转一次，先转回去
    colour_ = np.concatenate([colour_, clear[..., None]], 2)
    where = OUT / 'qing'
    where.mkdir(parents=True, exist_ok=True)
    picture(colour_, where / f'{name}_c.webp', True, 80)
    picture(n, where / f'{name}_n.webp', False, 82)
    made = {'body': tris(low, None, (bone, load))}
    far = thin(copy(low, 'far'), 700)
    pick = np.argmin(((points(far)[:, None] - p[None]) ** 2).sum(2), 1)
    made['body~far'] = tris(far, None, (bone[pick], load[pick]))
    write(where / f'{name}.bin', made, {'arm': 'narrow', 'slim': list(P.SLIM[f])})
    for old in room.iterdir():
        old.unlink()
    say('全部好了', name)


if __name__ == '__main__':
    opt = args()
    turn, stamps, left = opt.get('turn', ''), WORK / 'qing-stage', 0
    stamps.mkdir(parents=True, exist_ok=True)
    for one in [q for q in (opt.get('only') or '').split(',') if q]:
        stamp = stamps / f'{one}.ok'  # 同一批里做过的不再做：机器忙，到点停了，下回接着来
        if turn and stamp.exists() and stamp.read_text() == turn:
            continue
        clean()
        say('——', one)
        try:
            if one in SEW:  # 只算布，存起来给后头用
                Cloth(one)
            elif one == 'gear':
                import qing_gear as G
                G.export([q for q in (opt.get('gear') or '').split(',') if q], turn)
            else:
                export(one)
            stamp.write_text(turn)
        except Exception:  # 一件做坏了，别的接着做
            traceback.print_exc()
            left += 1
    say('整批做完', '' if not left else f'坏了 {left} 件')
