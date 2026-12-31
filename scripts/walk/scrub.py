"""衣服贴图点名修整：烘的时候蹭上去的别的颜色、断断续续的镶边、压在底下时烘黑的一段。mend.py 跑完再跑；衣服重导以后要再跑。
每件衣服一张单子，看图定的范围（米，人站直时的左右 x、高低 y、前后 z）。
  匀：范围里跟周围不一样的颜色，换成旁边同一块布上最常见的
  边：按位置重画一条齐整的横边
  袖：袖口一圈擦净，重画一道细边
  提：被外头一件压着时烘黑的一段，提到跟上头一样亮
用法：python scripts/walk/scrub.py qing/qi …    不写名字就是全部"""
import sys

import numpy as np
from PIL import Image

from fit import pieces
from mend import HOME, kit, nearest, raster

PALE, GOLD = (206, 197, 176), (176, 132, 62)
JOBS = {}


def job(*names):
    return lambda f: JOBS.update({n: f for n in names}) or f


class Sheet:
    """一件衣服的贴图，每个点知道自己在身上哪儿、是哪一块。"""

    def __init__(self, name):
        self.file, q = HOME / name, kit(HOME / f'{name}.bin')['body']
        self.paint, self.bump = (np.asarray(Image.open(f'{self.file}_{k}.webp').convert('RGBA' if k == 'c' else 'RGB')).astype(float) for k in 'cn')
        self.alpha = Image.open(f'{self.file}_c.webp').mode == 'RGBA'
        size, self.done = self.paint.shape[0], []
        tag, _ = pieces(q)
        bone = q['bone'][:, 0].astype(float)
        self.on, got = raster(q['uv'], q['index'], size, np.concatenate([q['position'], q['normal'][:, :3] / 127., tag[:, None], bone[:, None]], 1))
        self.got, back = got, raster(q['uv'], q['index'][::-1], size, np.concatenate([q['position'], q['normal'][:, :3] / 127., tag[:, None], bone[:, None]], 1))[1]
        self.others = np.zeros_like(self.on)  # 帽子、省面版也用这张贴图，它们占的地方不能动
        for part, one in kit(HOME / f'{name}.bin').items():
            if part != 'body' and isinstance(one, dict) and 'uv' in one:
                self.others |= raster(one['uv'], one['index'], size, one['position'])[0] | raster(one['uv'], one['index'][::-1], size, one['position'])[0]
        self.back = back  # 有几处贴图叠在一起，一个点管着身上两个地方：倒着铺一遍就是另一处
        self.turn(got)
        many = {t: (tag == t).sum() for t in np.unique(tag)}
        top = lambda t: q['position'][tag == t, 1].max()
        wide = [t for t in many if np.ptp(q['position'][tag == t, 0]) > .25 and many[t] > 100]
        self.main = max(wide, key=lambda t: many[t] * (top(t) > 1.3))
        under = [t for t in wide if top(t) < 1 and many[t] > 200]
        self.wide, self.lower = wide, under[0] if under else self.main
        self.turn(got)
        self.q, self.piece = q, tag
        self.cloth = self.on & (self.bump[..., 2] > 150)

    def turn(self, got):
        self.p, self.n, self.tag, self.bone = got[..., :3], got[..., 3:6], np.round(got[..., 6]), np.round(got[..., 7])
        self.piece_of = np.where(self.on, self.tag, -1)
        self.x, self.y, self.z = np.moveaxis(self.p, 2, 0)
        self.x = np.where(self.on, self.x, 9.)
        if hasattr(self, 'main'):
            self.coat, self.under = self.tag == self.main, self.tag == self.lower

    def twice(self, do):
        """叠着的两处都擦到。"""
        do()
        self.turn(self.back)
        do()
        self.turn(self.got)

    def light(self):
        return self.paint[..., :3] @ [.30, .59, .11]

    def fill(self, bad, good, say, many=60, second=None):
        """bad 的点照身上离得近、朝向也一样的 good 点填。"""
        bad, good = bad & self.on, good & ~bad & self.on
        if not bad.any() or good.sum() < many:
            print('  没得填', say, bad.sum(), good.sum())
            return
        key = np.concatenate([self.p, self.n * .02], 2)
        at, to = np.argwhere(good), np.argwhere(bad)
        if len(at) > 30000:
            at = at[np.random.RandomState(1).permutation(len(at))[:30000]]
        near, cloth, relief = key[at[:, 0], at[:, 1]], self.paint[at[:, 0], at[:, 1]], self.bump[at[:, 0], at[:, 1]]
        if len(at) > 7000:
            at_ = np.random.RandomState(2).permutation(len(at))[:7000]
            near, cloth, relief = near[at_], cloth[at_], relief[at_]
            many = 24
        for k in range(0, len(to), 400):
            some = to[k:k + 400]
            far = ((key[some[:, 0], some[:, 1]][:, None] - near[None]) ** 2).sum(2)
            by = np.argpartition(far, many, 1)[:, :many]
            self.paint[some[:, 0], some[:, 1]] = np.median(cloth[by], 1)
            self.bump[some[:, 0], some[:, 1], 2] = np.median(relief[by][..., 2], 1)
        self.done.append(f'{say} {bad.sum()}')

    def soft(self, zone, say):
        """这一片的凹凸抹平（蹭上去的东西连凹凸也烘进去了）。"""
        self.bump[zone & self.on, :2] = 128

    def even(self, zone, say, off=.13, dye=None, both=True):
        """匀：跟这一片的中间值差得多的点换掉。dye 指定这一片该是主色 0 还是副色 1。"""
        zone = zone & self.on
        if not zone.any():
            print('  空的', say)
            return
        light = self.light()
        if dye is not None:
            second = self.paint[..., 3] / 255 * 2 - 1 if self.alpha else np.zeros(self.on.shape)
            right = zone & ((second > .85) if dye else (second < .06) & (self.bump[..., 2] > 150))
        else:
            right = zone
        mid = np.median(light[right])
        warm = lambda q: q[..., 0] - q[..., 2]
        tone = np.median(warm(self.paint)[right])
        bad = zone & ~(right & (light > mid * (1 - off)) & ((light < mid * (1 + off)) | (not both)) & (np.abs(warm(self.paint) - tone) < 26))
        for axis in (0, 1):
            bad = bad | np.roll(bad, 1, axis) | np.roll(bad, -1, axis)
        bad &= zone
        self.soft(bad, say)
        self.fill(bad, right & ~bad, say)

    def spots(self, zone, by, say, most=1500):
        """孤零零的杂点：zone 里连成一小片（不超过 most 点）、四周大半是 by 的，照 by 填。衣服里子也暗，但里子连成大片，不会动到。"""
        zone, by, seen, bad = zone & self.on, by & self.on & ~zone, np.zeros_like(self.on), np.zeros_like(self.on)
        for start in map(tuple, np.argwhere(zone)):
            if seen[start]:
                continue
            seen[start], some, clean, edge = True, [start], 0, 0
            for r, c in some:
                for at in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                    if not (0 <= at[0] < zone.shape[0] and 0 <= at[1] < zone.shape[1]):
                        continue
                    if zone[at]:
                        if not seen[at]:
                            seen[at] = True
                            some.append(at)
                    else:
                        edge, clean = edge + 1, clean + by[at]
            if len(some) <= most and clean > edge * .6:
                bad[tuple(np.array(some).T)] = True
        for _ in range(2):
            bad |= (np.roll(bad, 1, 0) | np.roll(bad, -1, 0) | np.roll(bad, 1, 1) | np.roll(bad, -1, 1)) & self.on & (zone | by)
        self.soft(bad, say)
        self.fill(bad, by & ~bad, say)

    def dyed(self):
        return (self.paint[..., 3] / 255 * 2 - 1 > .5) & self.on if self.alpha else np.zeros_like(self.on)  # 副色布在凹凸图里记的是「别的布」

    def ink(self, how, rgb, dye=0, mark=77):
        """how 0..1 盖上去；rgb 固定颜色（mark .30 别的布），dye=1 副色布。"""
        how = np.where(self.on, np.clip(how, 0, 1), 0)[..., None]
        self.paint[..., :3] = self.paint[..., :3] * (1 - how) + np.array(rgb, float) * how
        if self.alpha:
            self.paint[..., 3:] = self.paint[..., 3:] * (1 - how) + (255 if dye else 128) * how
        self.bump[..., 2:] = self.bump[..., 2:] * (1 - how) + mark * how

    def band(self, zone, value, low, high, rgb, dye=0, soft=.0007):
        s = lambda a: np.clip(a / soft / 2 + .5, 0, 1)
        self.ink(s(value - low) * s(high - value) * zone, rgb, dye)

    def seam(self, robe, line, say, knots=(), ink=(44, 41, 44), wide=.0023):
        """缝线：沿 line（身上一串点）擦净一条，重画一根粗细一样的线；knots 是扣子，留着不动。"""
        line, d = np.array(line, float), np.full(self.on.shape, 9.)
        for a, b in zip(line[:-1], line[1:]):
            t = np.clip(((self.p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
            off = self.p - a - t[..., None] * (b - a)
            sink = (off * self.n).sum(2) / np.maximum((self.n ** 2).sum(2), 1e-6)  # 线是按几个点连的直线，会陷进布里：只量沿着布面的远近
            d = np.minimum(d, np.where(np.abs(sink) < .02, np.linalg.norm(off - sink[..., None] * self.n, axis=2), 9))
        keep = robe & ~self.dyed() & (self.y > line[:, 1].min() - .002)
        for k in knots:
            keep &= np.linalg.norm(self.p - np.array(k), axis=2) > .0115
        near = keep & (d < .0125)
        self.soft(near, say)
        self.fill(near, keep & self.cloth & (d > .014) & (d < .04), say)
        self.ink(np.clip((wide - d) / .0018 + .5, 0, 1) * near, ink)

    def lift(self, zone, by, say, most=1.9):
        """提：zone 里每一点乘到跟 by（同一块布没压黑的一段）一样亮；只提高，不压低。"""
        light, zone, by = self.light(), zone & self.cloth, by & self.cloth
        want, rows = np.median(light[by]), np.linspace(self.y[zone].min(), self.y[zone].max(), 44)
        half = (rows[1] - rows[0])
        have = [np.median(light[zone & (np.abs(self.y - h) < half)]) for h in rows]
        times = np.clip(want / np.interp(self.y, rows, have), 1, most)
        times = np.minimum(times, np.maximum(1, want * 1.04 / np.maximum(light, 1)))  # 本来就没压黑的零星几处不跟着提
        self.paint[..., :3] = np.where(zone[..., None], np.clip(self.paint[..., :3] * times[..., None], 0, 255), self.paint[..., :3])
        self.done.append(f'{say} 提亮 {want / min(have):.2f} 倍')

    def wrist(self, side):
        """袖口那一圈：是哪一块、圆心、顺着小臂往上的方向。"""
        at = self.q['position']
        rings = [t for t in np.unique(self.piece) if (self.piece == t).sum() > 60 and (at[self.piece == t, 0] * side).min() > .13 and .84 < at[self.piece == t, 1].min() < .95 and np.ptp(at[self.piece == t, 1]) < .09]
        ring = max(rings, key=lambda t: (self.piece == t).sum())
        p = at[self.piece == ring]
        mid = p.mean(0)
        axis = np.linalg.svd(p - mid)[2][2]
        return ring, mid, axis if axis[1] > 0 else -axis

    def crumbs(self, spot, by, say):
        """针尖大的面，在贴图上占不满一格，平常数不到它，颜色就从隔壁漏过来，成一个个白点。spot(点, 是不是衣服那一块) 圈范围，都填成 by 的颜色。"""
        q, size = self.q, self.on.shape[0]
        tri = q['index'][spot(q['position'], self.piece == self.main)[q['index']].all(1)]
        w = np.random.RandomState(1).dirichlet((.6, .6, .6), 80)
        uv = np.einsum('kj,tjc->tkc', w, q['uv'][tri])
        r, c = np.clip(((1 - uv[..., 1]) * size).astype(int), 0, size - 1), np.clip((uv[..., 0] * size).astype(int), 0, size - 1)
        lone = np.zeros_like(self.on)
        lone[r, c] = True
        for _ in range(3):  # 存成 webp 会跟隔壁几格混色，周围空着的也一起填上
            lone |= np.roll(lone, 1, 0) | np.roll(lone, -1, 0) | np.roll(lone, 1, 1) | np.roll(lone, -1, 1)
        lone &= ~self.on & ~self.others
        for a in (self.paint, self.bump):
            a[lone] = np.median(a[by & self.on], 0)
        self.others |= lone  # 存的时候当成有主的
        self.done.append(f'{say} {lone.sum()}')

    def bracer(self, say):
        """护腕上沿和袖子交界的毛边：按位置重画一条齐的。"""
        for side in (1, -1):
            _, mid, axis = self.wrist(side)
            up = (self.p - mid) @ axis
            arm = self.coat & (self.x * side > .14) & (np.linalg.norm(self.p - mid - up[..., None] * axis, axis=2) < .11)
            sleeve = lambda a, b: arm & (up > a) & (up < b)
            steps = np.arange(.03, .20, .003)
            blue = [np.median(self.bump[sleeve(h - .002, h + .002)][:, 2]) if sleeve(h - .002, h + .002).any() else 0 for h in steps]
            edge = steps[next(i for i, b in enumerate(blue) if b > 165)]
            self.fill(sleeve(edge - .001, edge + .011), sleeve(edge + .013, edge + .035), say)
            self.fill(sleeve(edge - .012, edge - .001), sleeve(edge - .034, edge - .014), say)
            # 交界按位置重画：颜色和「能不能染」两样一起从护腕慢慢过到袖子，过渡一样宽，就没有白边黑边，也没有锯齿
            how = (np.clip((edge - up) / .0060 + .5, 0, 1) * (arm & (np.abs(up - edge) < .010)))[..., None]
            zone = (arm & (np.abs(up - edge) < .010))[..., None]
            cloth, hide = (np.concatenate([np.median(a[sleeve(edge + lo, edge + hi)], 0) for a in (self.paint[..., :3], self.bump)]) for lo, hi in ((.013, .035), (-.034, -.014)))
            self.paint[..., :3] = np.where(zone, cloth[:3] * (1 - how) + hide[:3] * how, self.paint[..., :3])
            self.bump = np.where(zone, cloth[3:] * (1 - how) + hide[3:] * how, self.bump)

    def cuffs(self, lines, clean, say):
        """袖口：从袖口那一圈量起往上 clean 米擦成主色，再画 lines（起、止、颜色、是不是副色）。"""
        for side, bone in ((1, 4), (-1, 6)):
            rings = [t for t in np.unique(self.piece) if (self.q['bone'][self.piece == t, 0] == bone).all() and self.q['position'][self.piece == t, 1].min() > .86 and (self.piece == t).sum() > 60]
            p = self.q['position'][self.piece == max(rings, key=lambda t: (self.piece == t).sum())]
            mid = p.mean(0)
            axis = np.linalg.svd(p - mid)[2][2]
            axis = axis if axis[1] > 0 else -axis  # 往肩膀那头
            wide = np.abs((p - mid) @ axis).max()
            up = (self.p - mid) @ axis - wide
            away = np.linalg.norm(self.p - mid - ((self.p - mid) @ axis)[..., None] * axis, axis=2)
            arm = self.coat & (away < .072) & (np.abs(up) < .16) & ~((self.x * side < .152) & (self.n[..., 0] * side > .2))  # 挨着的袍子侧面不算
            ring = arm & (up < clean)
            good = arm & (up > clean + .004) & (up < clean + .05) & ~self.dyed() & self.cloth
            light = np.median(self.light()[good])
            good &= np.abs(self.light() - light) < light * .1
            self.soft(ring, say)
            self.fill(ring, good, f'{say}{side}')
            navy = np.median(self.paint[(self.piece_of == max(rings, key=lambda t: (self.piece == t).sum())) & self.dyed()][:, :3], 0)
            self.ink(arm * np.clip((.003 - up) / .0014 + .5, 0, 1), navy, 1)  # 压在袖口那一圈里头的跟圈一个颜色，磨到一起也看不出
            for low, high, rgb, dye in lines:
                self.band(arm, up, low, high, rgb, dye)

    def save(self):
        y, x = nearest(self.on | self.others)
        paint, bump = (np.clip(np.round(q[y, x]), 0, 255).astype('u1') for q in (self.paint, self.bump))
        Image.fromarray(paint if self.alpha else paint[..., :3]).save(f'{self.file}_c.webp', quality=86, method=6, exact=True)
        Image.fromarray(bump).save(f'{self.file}_n.webp', quality=88, method=6)
        print(self.file.name, '；'.join(self.done), flush=True)


@job('qing/qi')
def qi(s):
    main = s.coat & ~s.dyed()
    neck = s.dyed() & (s.y > 1.34) & (np.abs(s.x) < .10)
    s.soft(neck & (s.z < .02), '领后')
    s.ink(neck * np.clip((.035 - s.z) / .02, 0, 1), (221, 221, 221), 1)  # 领后烘进去的一大块暗印子
    s.even(s.coat & (s.x > .105) & (s.x < .3) & (s.y > .985) & (s.y < 1.34) & (s.z < .045), '左袖背后蹭的副色', .08, 0)  # 袖子里侧和背后有一小块贴图叠在一起，两处一起擦
    s.cuffs([(.004, .010, PALE, 0), (.014, .0165, GOLD, 0)], .030, '袖口')
    s.even(main & (s.y > .052) & (s.y < .14) & (s.z > .06) & (np.abs(s.x) < .16), '鞋尖蹭黑', .10, 0)
    dark = np.percentile(s.paint[s.dyed() & (s.y > .2) & (s.y < .9)][:, :3], 60, 0)
    low = s.coat & (s.y < .062)
    s.fill(low & (s.y > .034) & ~(s.dyed() & (s.y > .05)), main & (s.y > .07) & (s.y < .12), '下摆断边')
    s.ink(low * np.clip((.040 - s.y) / .0014 + .5, 0, 1), dark, 1)
    s.band(low, s.y, .0410, .0468, PALE)


@job('qing/ao')
def ao(s):
    # 裙门（正面那幅）下头绣的金花糊成一团，远看像几个字：换成同一幅上头的素料；两道镶边留着
    door = s.on & (np.abs(s.x) < .075) & (s.z > .14)
    line = door & (s.light() < 100)
    for _ in range(3):
        line |= np.roll(line, 1, 0) | np.roll(line, -1, 0) | np.roll(line, 1, 1) | np.roll(line, -1, 1)
    gold = door & (s.y > .010) & (s.y < .128) & ~line
    s.soft(gold, '裙门')
    s.fill(gold, door & (s.y > .13) & (s.y < .24) & ~line, '裙门上糊成一团的金花')
    s.lift(s.coat & (s.y < .625) & ~s.dyed(), s.coat & (s.y > .62) & (s.y < .74) & ~s.dyed(), '袄的下截')


CHEST = [(0, 1.445, .054), (-.0200, 1.41, .064), (-.0560, 1.38, .070), (-.0890, 1.35, .070), (-.1130, 1.32, .065), (-.1262, 1.29, .059), (-.1335, 1.26, .052), (-.1400, 1.23, .046), (-.1478, 1.20, .030), (-.1520, 1.11, .013)]
KNOTS = [(-.0690, 1.372, .071), (-.1390, 1.235, .047)]
RIGHT = [(-.1620, .85, -.003), (-.1610, .78, -.005), (-.1640, .69, -.007), (-.1670, .60, -.006), (-.1680, .51, -.005), (-.1730, .33, -.007), (-.1760, .24, -.010), (-.1800, .15, -.014), (-.1850, .04, -.019)]
LEFT = [(.1780, .45, -.015), (.1781, .42, -.015), (.1812, .33, -.016), (.1852, .24, -.018), (.1882, .15, -.019), (.1912, .04, -.022)]


def collar(s, low=1.385):
    """白领子原来戳在外头，它底下的一块布烘成了黑的；领子收进去以后（fit.py）露出来，照旁边的布填平。"""
    back = s.coat & (s.z < -.02) & (s.y > low) & (np.abs(s.x) < .16)
    want = np.median(s.light()[back & (np.abs(s.x) > .06) & (s.y < 1.43)])
    dark = back & (s.y > 1.398) & (s.light() < want * .93)
    for _ in range(3):
        dark |= (np.roll(dark, 1, 0) | np.roll(dark, -1, 0) | np.roll(dark, 1, 1) | np.roll(dark, -1, 1)) & back
    s.soft(dark, '领后')
    s.fill(dark, back & ~dark, '领后压黑的一块')


def slit(s, robe, sides=(LEFT,), knots=()):
    for line in sides:
        s.seam(robe, line, '开衩线', knots)
    main = robe & ~s.dyed()
    s.even(main & (s.y > .035) & (s.y < .13) & (s.z > .05) & (np.abs(s.x) < .17), '鞋面蹭黑', .10)
    s.even(main & (s.y > .035) & (s.y < .52) & (s.z < -.05) & (np.abs(s.x) < .10), '后衩两边', .16)


@job('qing/pao')
def pao(s):
    collar(s)
    s.seam(s.coat, CHEST, '大襟线', KNOTS)
    slit(s, s.coat, (LEFT, [(-.1553, .928, -.0052), (-.1576, .870, -.0050)] + RIGHT), [(-.1557, .938, -.0046)])  # 右边的线接到腰上的扣子


@job('qing/duan')
def duan(s):
    collar(s)
    s.seam(s.coat, CHEST[:-1] + [(-.1485, 1.13, .010)], '大襟线', KNOTS)
    sash = s.on & ~s.coat & (s.y > .5) & (s.y < 1.05) & (np.abs(s.x) < .17) & ~np.isin(s.bone, (3, 4, 5, 6, 7, 8, 9, 10))
    s.even(sash, '腰带、飘带上的死黑', .14)
    rings = [s.wrist(side)[0] for side in (1, -1)]
    s.twice(lambda: s.even(np.isin(s.piece_of, rings), '袖口白边的疙瘩', .07))
    s.even(np.isin(s.bone, (7, 8, 9, 10)) & ~s.coat & (s.y > .22), '裤缝里的白线', .30)


@job('qing/ma', 'qing/gua')
def ma(s):
    collar(s)
    slit(s, s.under)
    s.even(s.coat & (s.y < (.80 if 'ma' == s.file.name else .32)) & (np.abs(s.x) > .012), '下沿碎黑', .16)


@job('qing/jia')
def jia(s):
    collar(s, 1.393)


@job('qing/lama')
def lama(s):
    s.seam(s.coat, CHEST, '大襟线', KNOTS)
    slit(s, s.under, (LEFT, RIGHT))


def shoulders(s):
    s.twice(lambda: s.even(s.coat & (np.abs(s.x) > .125) & (s.y > 1.24) & (s.y < 1.43) & (np.abs(s.z) < .06), '肩头蹭的甲片色', .10, 0))
    arm = s.coat & np.isin(s.bone, (3, 4, 5, 6)) & (s.bump[..., 2] > 170)
    clean = arm & (s.light() > np.median(s.light()[arm]) * .84)
    s.spots(arm & ~clean, clean, '袖子上的暗块')
    pit = s.coat & (np.abs(s.x) > .138) & (np.abs(s.x) < .185) & (s.y > 1.29) & (s.y < 1.37) & (np.abs(s.z) > .040)
    s.twice(lambda: s.even(pit, '肩窝蹭的黑', .14, 0, False))
    top = (np.abs(s.x) > .150) & (s.y > 1.33) & (s.y < 1.43) & (np.abs(s.z) < .04)
    s.fill(top & ~s.coat, top & s.coat, '甲片从肩头顶出来的角')  # 染成袖子的颜色
    s.bump[top & s.on] = np.median(s.bump[clean], 0)
    s.paint[top & s.on & ~s.coat, :3] = 208  # 这几个小角的染色格存盘后会淡掉一些，底色压暗，免得发白
    s.crumbs(lambda p, own: (p[:, 1] > 1.27) & (p[:, 1] < 1.44) & np.where(own, (np.abs(p[:, 0]) > .13) & (np.abs(p[:, 2]) < .075), (np.abs(p[:, 0]) > .149) & (p[:, 1] > 1.33) & (np.abs(p[:, 2]) < .042)), clean, '肩上的白点')
    s.bracer('护腕上沿')
    if s.file.name == 'guard-ming':
        plate = ~s.coat & (s.z > .05) & (np.abs(s.y - 1.3015) < .0065)
        spot = plate & (np.abs(s.x + .002) < .026) & (s.light() < np.median(s.light()[plate & s.on]) * .85)
        s.fill(spot, plate & ~spot & (np.abs(s.x) < .06) & (s.y > 1.302), '胸甲上两点黑渍', 20)


@job('people/official-ming')
def buzi(s):
    s.twice(lambda: s.even(s.coat & np.isin(s.bone, (3, 4, 5, 6)) & (np.abs(s.x) > .105) & (s.y > .98) & (s.y < 1.36) & (s.z < .09), '袖子上的暗斑', .10))
    for face, x0, half, low, high in ((1, 0, .0735, 1.096, 1.2795), (-1, -.001, .0680, 1.0975, 1.2820)):
        side = s.coat & (s.z * face > .03) & (np.abs(s.x) < .13)
        d = np.maximum(np.abs(s.x - x0) - half, np.maximum(low - s.y, s.y - high))
        s.fill(side & (d > .008) & (d < .0165), side & (d > .018) & (d < .04), '补子外圈毛边')
        s.band(side, d, 0, .0095, (187, 160, 108), soft=.0012)
    line = np.zeros_like(s.on)
    line[823:836, 1015:1019] = True  # 乌纱帽正面有一条细三角，贴图取到了这块没人用的浅灰上，漏出一道白
    line &= ~s.on
    s.paint[line, :3], s.bump[line], s.others = (29, 24, 24), (127, 128, 1), s.others | line


for name in ('guard-han', 'guard-tang', 'guard-ming'):
    JOBS[f'people/{name}'] = shoulders


def skirt(s):
    """以前各朝的裙袍：袖子外头漏出来的里子色小块，裙褶里蹭的黄点黑点。"""
    main, light = s.bump[..., 2] > 200, s.light()
    arm = np.isin(s.bone, (3, 4, 5, 6)) & s.on
    mid = np.median(light[arm & main])
    clean = arm & main & (light > mid * .84)
    s.spots(arm & ~clean, clean, '袖子上的暗块')
    low = s.on & (s.y < .93) & ~arm
    for cloth, name in ((low & main, '袍摆上的杂点'), (low & ~main & (s.y > .12), '裙上的杂点')):
        if cloth.sum() < 20000:
            continue
        tone = np.median(s.paint[cloth][:, :3], 0)
        shade = light / np.median(light[cloth])
        plain = cloth & (np.abs(s.paint[..., :3] / np.maximum(light, 1)[..., None] - tone / (tone @ [.30, .59, .11])).max(2) < .07) & (shade > .70) & (shade < 1.3)
        s.spots(low & ~plain, plain, name, 900)
        # 褶缝里剩下的一条条硬边死黑：提到柔和的暗度，深浅留给真的光
        tags, many = np.unique(s.tag[cloth], return_counts=True)
        piece, shade = cloth & (s.tag == tags[many.argmax()]), s.light() / np.median(light[cloth])
        deep = piece & (shade < .84)
        s.paint[deep, :3] = tone * (.84 - .12 * np.clip((.84 - shade[deep]) / .5, 0, 1))[:, None]
        s.done.append(f'褶缝里的死黑 {deep.sum()}')


def scarf(s):
    """妃嫔的披帛：烘的时候袖子戳在上头，留下一块块黑印。裙上绣的花是原来就有的，不动。"""
    at = lambda t: s.q['position'][s.piece == t]
    strip = [t for t in np.unique(s.piece) if np.ptp(at(t)[:, 0]) > .5 and .2 < at(t)[:, 1].min() < .4 and at(t)[:, 1].max() < 1.36]
    s.even(np.isin(s.piece_of, strip), '披帛上的黑印', .13, both=False)


for name in ('man', 'woman', 'maid', 'official'):
    for dress in ('han', 'tang', 'song', 'jin', 'yuan', 'ming'):
        if f'{name}-{dress}' != 'official-ming' and (HOME / f'people/{name}-{dress}_c.webp').exists():
            JOBS[f'people/{name}-{dress}'] = skirt


for name in ('consort-han', 'consort-tang', 'consort-song', 'consort-ming'):
    JOBS[f'people/{name}'] = scarf


if __name__ == '__main__':
    for one in sys.argv[1:] or JOBS:
        sheet = Sheet(one)
        JOBS[one](sheet)
        sheet.save()
