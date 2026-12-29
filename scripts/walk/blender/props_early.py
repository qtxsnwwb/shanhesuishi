"""汉到唐才用的东西：席地坐的草棚、放简册和卷轴的架子、直的凭几、门前的火把架、吊着的油灯、歇在地上的挑担。
依据：那时一般人还席地而坐，高桌长凳到宋代才普及；汉代写在竹木简上，编好卷成捆，签牌挂在外头；两晋到唐是纸卷轴。
火把照《周礼·秋官·司烜氏》「坟烛庭燎」的意思，立在门两边的地上；吊灯照长沙出土的东汉铜吊灯，盘子用三根链子吊着。
直凭几照汉墓里常见的两头带足的样子。大小都是示意。
用法：blender -b --factory-startup -P props_early.py -- [look=1] [far=1] [only=shed-low,…]"""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from props_common import *  # noqa: E402,F403
from props_suburb import B, E, H, M, MUD, OLD, POLE, ROPE, STRAW, T, TAU, WOOD, pair, snap  # noqa: E402

DARK, RED, BRONZE, IRON = 0x5a3a26, 0x7a3524, 0x5d6048, 0x2c2825
SLIP, CORD = (0xb89a5a, 0xa98a4c, 0xc4a868, 0x9a7c44), 0x4a3524


# ---------- 草棚 ----------
def low_board(t, x, y, w, d, h, fine, col=POLE):
    """矮案：一块板，四边起一道浅沿，两头各一块足。"""
    t.box(T, (x, y, h - .015), (w, d, .03), col, bevel=.004 if fine else 0)
    for s in (1, -1):
        t.box(T, (x + s * (w / 2 - .10), y, (h - .03) / 2), (.05, d * .82, h - .03), WOOD, vary=.04)
        if fine:
            t.box(T, (x, y + s * (d / 2 - .012), h + .008), (w, .024, .018), WOOD)
            t.box(T, (x + s * (w / 2 - .012), y, h + .008), (.024, d - .04, .018), WOOD)


def ear_cup(t, x, y, z, turn, col):
    """耳杯：椭圆的浅杯，两边各一只耳朵。"""
    c, s = math.cos(turn), math.sin(turn)
    n = 10
    prof = ((.022, .030, 0), (.030, .052, .018), (.038, .064, .036), (.032, .056, .034), (.018, .030, .008))
    P = [(x + math.cos(k / n * TAU) * b * c - math.sin(k / n * TAU) * a * s, y + math.cos(k / n * TAU) * b * s + math.sin(k / n * TAU) * a * c, z + h) for a, b, h in prof for k in range(n)]
    F = []
    for i in range(len(prof) - 1):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n
            F += [(a, b, b + n), (a, b + n, a + n)]
    F += [((len(prof) - 1) * n, (len(prof) - 1) * n + k, (len(prof) - 1) * n + k + 1) for k in range(1, n - 1)]
    t.raw('pot', np.array(P), F, np.array(P)[:, :2], t.tint(col), 50)
    for q in (1, -1):
        t.box('pot', (x - s * q * .043, y + c * q * .043, z + .033), (.066, .017, .006), 0x2a201c, rot('z', turn))


def shed_low(fine):
    """汉到唐的路边草棚：几根原木撑一片草顶，地上铺席，摆矮案，人席地坐。"""
    t = Thing('shed-low', 12)
    L, D = 5.2, 3.6
    for i, x in enumerate((-L / 2, 0, L / 2)):
        for y, h in ((-D / 2, 2.25), (D / 2, 2.55)):
            t.rod(B, [(x, y, 0), (x + .03 * (-1) ** i, y + .02, h * .5), (x, y, h + .1)], [.085, .078, .07], (.86, .78, .68), 8 if fine else 4, False)
    for y, h in ((-D / 2, 2.25), (D / 2, 2.55)):
        t.rod(B, [(-L / 2 - .35, y, h + .06), (L / 2 + .35, y, h + .06)], .06, (.84, .76, .66), 7 if fine else 3)
    nu, nv = (12, 3) if fine else (2, 1)

    def top(u, v, up=0.):
        return (u - .5) * (L + 1.1), -D / 2 - .7 + v * (D + 1.3), 2.17 + v * .52 + .05 * np.sin(u * 9) * (1 if fine else 0) + up
    t.sheet(H, lambda u, v: top(u, v, .20), nu, nv, lambda P, u, v: hexed(STRAW) * (.80 + .16 * np.sin(u * 47) * np.sin(v * 23 + 1) + .1 * v)[:, None], (L, D), 0, 60)
    t.sheet(H, lambda u, v: top(1 - u, v), 1, 1, hexed(STRAW) * .45, (L, D), 0, 0)
    for f, v0 in ((1, 0.), (-1, 1.)):
        t.sheet(H, lambda u, v, v0=v0: top(u, v * 0 + v0, .20 * (1 - v)), nu, 1, hexed(STRAW) * .62, (L, .2), 0, 0)
    for u0 in (0., 1.):
        t.sheet(H, lambda u, v, u0=u0: top(u * 0 + u0, u, .20 * (1 - v)), nv, 1, hexed(STRAW) * .62, (D, .2), 0, 0)
    t.sheet(M, lambda u, v: ((u - .5) * (L - .1), D / 2 + .03, .02 + v * 2.38), 1, 1, 0xe2cc94, (L, 2), .012)
    q = np.random.default_rng(50)
    for x, seed in ((-1.35, 1), (1.0, 2)):
        # 一大张席，案子摆在当中；案前案后再各铺一张小的
        t.sheet(M, lambda u, v, x=x: (x + (u - .5) * 2.1, -.55 + (v - .5) * 2.0, .022 + .004 * np.sin(u * 11 + v * 5 + seed)), 4 if fine else 1, 4 if fine else 1, 0xfff2cc, (2.1, 2.0), .012 if fine else 0)
        low_board(t, x, -.55, 1.25, .56, .27, fine)
        for f in (1, -1):
            t.box('cloth', (x + .06 * f, -.55 + f * .66, .044), (.92, .52, .026), (0x7d6a48, 0x6c5a44, 0x5a6250, 0x7a5f45)[seed + (f > 0)], rot('z', .05 * f), vary=.05)
        if fine:
            for k in range(3):
                ear_cup(t, x + (-.42, .05, .44)[k], -.55 + (.10, -.14, .08)[k], .272, q.uniform(0, 3), (0x7a2f22, 0x3a2620, 0x7a2f22)[k])
            # 陶壶和一碟吃的
            t.lathe('pot', (x - .12, -.44, .272), [(.045, 0), (.052, .012), (.095, .07), (.088, .13), (.036, .175), (.034, .215), (.052, .235), (.040, .232)], (0x6f665a, 0x84603f)[seed - 1], 12)
            t.lathe('pot', (x + .24, -.60, .272), [(.05, 0), (.095, .022), (.10, .028), (.085, .024), (0, .014)], 0x8a7a62, 11)
            for k in range(5):
                a = k * 1.25
                t.lathe('pot', (x + .24 + math.cos(a) * .042, -.60 + math.sin(a) * .042, .288), [(0, 0), (.020, .014), (0, .026)], 0xb98a4a, 5)
        else:
            t.lathe('pot', (x - .1, -.46, .27), [(.08, 0), (.10, .08), (.04, .22)], 0x6f665a, 5)
    # 土灶、大缸
    t.box(E, (1.95, 1.0, .30), (1.0, .95, .60), MUD, taper=(.92, .92), vary=0)
    t.lathe('pot', (1.95, 1.0, .58), [(.34, 0), (.36, .06), (.30, .06), (.16, -.02), (0, -.04)], 0x2f2c2a, 10 if fine else 6)
    t.box(T, (1.95, .515, .20), (.34, .02, .28), 0x14100d, vary=0)
    for x, r in ((-.2, .36), (.62, .30)):
        t.lathe('pot', (x, 1.25, 0), [(r * .5, 0), (r, r * .85), (r * .97, r * 1.25), (r * .62, r * 1.7), (r * .70, r * 1.82)] + ([(r * .52, r * 1.76)] if fine else []), 0x6e675c, 12 if fine else 7)
    if fine:
        t.lathe(M, (-1.7, 1.3, 0), [(.20, 0), (.27, .22), (.25, .24), (.18, .04), (0, .04)], 0xe6cf98, 9)
        t.rod(B, [(2.2, .25, .06), (1.6, .05, .06)], .045, (.8, .74, .66), 6)
        t.rod(B, [(2.25, .10, .06), (1.7, .22, .13)], .04, (.8, .74, .66), 6)
    return t


# ---------- 书架 ----------
def shelves(name, fill, fine, tall=1.75, w=1.5, d=.40):
    """架子的木头和原来那座一样大，换着放东西。"""
    t = Thing(name, 7)
    r = np.random.default_rng(11)
    for a in (1, -1):
        for b in (1, -1):
            t.box(T, (a * w / 2, b * (d / 2 - .025), tall / 2), (.05, .05, tall), DARK, bevel=.006 if b < 0 and fine else 0)
    for z in (.12, .55, .98, 1.40, tall - .03):
        t.box(T, (0, 0, z), (w + .02, d, .032), DARK)
    for z in (.12, .55, .98, 1.40):
        x = -w / 2 + .05
        while x < w / 2 - .20:
            if r.random() < .10:
                x += .14
                continue
            x += fill(t, r, x, z + .016, fine, w / 2 - .035 - x)
    return t


def slip_roll(t, x, y, z, R, col, fine, long=.235):
    """一捆简册：一根根竹简编成的帘子卷起来，两道编绳，端头看得见一圈圈的卷。"""
    n = 9
    P, F, C = [], [], []

    def ring(R0, R1, y0, y1, tone):
        for k in range(n):
            a0, a1 = k / n * TAU, (k + 1) / n * TAU
            i = len(P)
            P.extend([(x + math.cos(a0) * R0, y0, z + math.sin(a0) * R0), (x + math.cos(a1) * R0, y0, z + math.sin(a1) * R0), (x + math.cos(a1) * R1, y1, z + math.sin(a1) * R1), (x + math.cos(a0) * R1, y1, z + math.sin(a0) * R1)])
            F.extend([(i, i + 2, i + 1), (i, i + 3, i + 2)])  # 网页里只画正面，绕的方向要朝外
            C.extend([hexed(col) * (tone[k % len(tone)])] * 4)
    e = y - long / 2
    ring(R, R, e, y + long / 2, (.86, 1.06, .94, 1.14, .80))  # 一根根简，颜色错开
    ring(R * .74, R, e, e, (1.1, .98))  # 端头的卷：一圈亮一圈暗
    ring(R * .60, R * .74, e + .003, e + .003, (.34,))
    ring(R * .34, R * .60, e, e, (1.0, .9))
    ring(0, R * .34, e + .003, e + .003, (.30,))
    P, C = np.array(P), np.array(C)
    t.raw('timber', P, F, np.stack([P[:, 0] + P[:, 2], P[:, 1]], 1), C, 20)
    for yy in (-long * .24,):
        t.rod('cloth', [(x, y + yy - .007, z), (x, y + yy + .007, z)], R * 1.05, CORD, n, False, vary=.04)


def slips(t, r, x, z, fine, room):
    R = r.uniform(.044, .056)
    n = min(3, int(room / (2 * R)))
    if n < 1:
        return .2
    row = [(x + R + k * 2.02 * R, z + R) for k in range(n)]
    if n > 1 and r.random() < .75:
        row += [(x + 2 * R + k * 2.02 * R, z + R * 2.74) for k in range(n - 1)]
        if n > 2 and r.random() < .5:
            row.append((x + R * 3.02, z + R * 4.48))
    if not fine:
        t.box('cloth', (x + n * R, -.03, z + R * (1.75 if len(row) > n else .95)), (n * 2 * R, .235, R * (3.5 if len(row) > n else 1.9)), SLIP[0], taper=(.72, 1))
        return n * 2.02 * R + .035
    tones = [SLIP[int(r.integers(4))] for _ in row]
    push = [r.uniform(-.03, .02) for _ in row]
    tag = r.random() < .8
    for (cx, cz), col, y in zip(row, tones, push):
        slip_roll(t, cx, y - .03, cz, R, col, fine)
    if tag and fine:  # 签牌：一块小木片，头上涂黑，用绳吊在架子边上
        cx = row[0][0] + R
        t.box('timber', (cx, -.185, z + .062), (.030, .004, .075), 0xc9ad72)
        t.box('timber', (cx, -.186, z + .094), (.031, .004, .014), 0x2a201a)
    return n * 2.02 * R + .035


def rolls(t, r, x, z, fine, room):
    """纸卷轴：几卷一叠，有的裹着帙（包卷轴的绸布），轴头挂着签。"""
    wide = min(room, .058 * 3)
    if wide < .11:
        return .2
    hue_ = (0x4d5b6c, 0x6c4a3a, 0x7a5a3a, 0x5a6048)[int(r.integers(4))]
    wrapped = r.random() < .35
    many = int(r.integers(3, 6))
    if not fine:
        t.box('cloth', (x + .093, 0, z + .046), (.17, .31, .10), hue_ if wrapped else 0xb3a481, taper=(.6, 1))
        return .21
    if wrapped:  # 五卷裹成一包，两头露出轴
        t.rod('cloth', [(x + .088, -.125, z + .066), (x + .088, .125, z + .066)], .078, hue_, 12, False, flat=(1.12, .84))
        t.rod('cloth', [(x + .088, -.008, z + .066), (x + .088, .008, z + .066)], .080, 0xb08a4a, 12, False, flat=(1.12, .84))
    for q in range(5 if wrapped else many):
        cx, cz = x + .032 + (q % 3) * .056 + (.028 if q > 2 else 0), z + .028 + (.048 if q > 2 else 0)
        t.rod('cloth', [(cx, -.15, cz), (cx, .15, cz)], .026, (0xcdbd98, 0xc2ad80, 0xd6c9a8)[q % 3], 7)
        for s in (1, -1) if q > 2 else (-1,):
            t.rod(T, [(cx, s * .15, cz), (cx, s * .178, cz)], [.011, .010], (0x4a2a1a, 0x7a2f22, 0x2a2018)[q % 3], 5, True)
    if r.random() < .7:
        t.box('cloth', (x + .032, -.182, z + .004), (.020, .003, .058), (0xa3392c, 0x3f6a5a, 0xd9c9a3)[int(r.integers(3))])
    return .215


# ---------- 小件 ----------
def armrest_han(fine):
    """直凭几：窄长一块板，两头各一排直足，踩在横木上。"""
    t = Thing('armrest-han', 3)
    w, h = .66, .30
    n = 7 if fine else 1
    t.sheet(T, lambda u, v: ((u - .5) * w, (v - .5) * .15, h - .018 * np.sin(u * math.pi)), 8 if fine else 1, 1, RED, (w, .15), .028)
    for s in (1, -1):
        t.box(T, (s * (w / 2 - .075), 0, .018), (.045, .19, .036), RED, bevel=.006 if fine else 0)
        for k in range(4 if fine else 1):
            t.box(T, (s * (w / 2 - .075), (k - 1.5) * .040 if fine else 0, .150), (.022, .018 if fine else .12, .25), RED)
    return t


def torch(fine):
    """门前的火把架：石座上立一根木杆，铁箍夹着一捆芦苇。"""
    t = Thing('torch', 8)
    t.box('stone', (0, 0, .09), (.40, .40, .18), 0xb8b0a0, bevel=.02 if fine else 0, taper=(.82, .82))
    t.rod(T, [(0, 0, .12), (.004, 0, 1.0), (0, 0, 1.72)], [.040, .036, .034], WOOD, 8)
    q = np.random.default_rng(3)
    t.lathe(H, (0, 0, 1.52), [(.038, 0), (.068, .10), (.074, .30), (.090, .52), (.050, .56), (0, .54)], lambda p: np.outer(np.interp(p[:, 2], [.0, .34, .50, .56], [1., .85, .22, .12]) * (.9 + .2 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 9)), hexed(0xc6a866)), 14 if fine else 6, 60)
    for z in (1.60, 1.78):
        t.lathe('pot', (0, 0, z), [(.074, -.013), (.080, -.013), (.080, .013), (.074, .013)], IRON, 12)
    if fine:
        for k in range(16):  # 顶上散出来的苇梢，烧焦了
            a, l = q.uniform(0, TAU), q.uniform(.05, .13)
            t.rod(H, [(math.cos(a) * .06, math.sin(a) * .06, 2.0), (math.cos(a) * (.085 + l * .3), math.sin(a) * (.085 + l * .3), 2.03 + l)], [.007, .003], hexed(0xc6a866) * q.uniform(.15, .5), 3, False)
        for s in (1, -1):
            t.beam('pot', (s * .078, 0, 1.60), (s * .036, 0, 1.40), .018, .008, IRON)
    return t


def lamp_hang(fine):
    """吊着的油灯：浅盘，三根链子，原点在灯火正中。"""
    t = Thing('lamp-hang', 9)
    t.lathe('pot', (0, 0, -.12), [(0, 0), (.05, .0), (.115, .028), (.125, .055), (.116, .056), (.095, .034), (0, .022)], BRONZE, 16 if fine else 7)
    t.lathe('pot', (0, 0, -.10), [(.011, 0), (.014, .03), (0, .05)], 0x2a241c, 6)
    for k in range(3):
        a = k / 3 * TAU + .5
        t.rod('pot', [(math.cos(a) * .118, math.sin(a) * .118, -.068), (math.cos(a) * .05, math.sin(a) * .05, .20), (0, 0, .34)], [.0075] * 3, IRON, 4, False)
    t.rod('pot', [(0, 0, .33), (0, 0, .45)], .0085, IRON, 5)
    return t


def carry(fine):
    """歇在地上的挑担：两只筐，扁担横在筐口上。"""
    t = Thing('carry-pole', 10)
    q = np.random.default_rng(4)
    for s in (1, -1):
        x = s * .56
        t.lathe(M, (x, 0, 0), [(.19, 0), (.25, .10), (.27, .30), (.285, .33), (.262, .335), (.235, .20), (0, .19)], lambda p: np.outer(.86 + .16 * np.sin(p[:, 2] * 160) * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 14), hexed(0xf2dca6)), 18 if fine else 8, 60)
        col = 0xc9ae6a if s > 0 else 0x6d8443
        t.lathe('cloth', (x, 0, .22), [(.245, 0), (.18, .085), (.08, .135), (0, .15)], lambda p, col=col: np.outer(1 + .12 * noise(p, 60, 1), hexed(col)), 14 if fine else 6, 80)
        if fine and s < 0:  # 一筐青菜
            for k in range(26):
                a, r = q.uniform(0, TAU), .20 * math.sqrt(q.random())
                c = np.array((x + math.cos(a) * r, math.sin(a) * r, .33 + .06 * (1 - r / .2)))
                e = np.array((math.cos(a) * .07, math.sin(a) * .07, q.uniform(.06, .12)))
                t.beam('cloth', c, c + e, .055, .004, (0x6d8443, 0x587a3c, 0x86a052)[k % 3], up=(math.cos(a), math.sin(a), .3))
        for k in range(3 if fine else 0):
            a = k / 3 * TAU + .4
            t.rod('cloth', [(x + math.cos(a) * .275, math.sin(a) * .275, .32), (x + math.cos(a) * .15, math.sin(a) * .15 - .02, .40), (x + s * .02, -.03, .44)], .006, ROPE, 4, False)
    t.rod(T, [(-.80, -.04, .425), (-.4, -.035, .462), (0, -.03, .475), (.4, -.035, .462), (.80, -.04, .425)], [.020, .026, .030, .026, .020], 0xa98f55, 8, True, flat=(1.3, .7))
    return t


def everything():
    for make in (shed_low, lambda f: shelves('rack-slips', slips, f), lambda f: shelves('rack-scrolls', rolls, f), armrest_han, torch, lamp_hang, carry):
        yield pair(make)


if __name__ == '__main__':
    opt = args()
    only = set(opt['only'].split(',')) if 'only' in opt else None
    clean()
    show, parts, sizes = [], {}, {}
    for near, far_ in everything():
        if only and near.name not in only:
            continue
        if near.name.startswith('rack'):  # 靠墙，省面版不要背面
            far_.cut(lambda n: n[:, 1] < .6)
        show.append(far_ if opt.get('far') else near)
        for thing, tail in ((near, ''), (far_, '~far')):
            parts.update(thing.parts(near.name + tail))
            say(near.name + tail, thing.faces(), sum(thing.faces().values()))
        p = np.concatenate([b[0] for v in near.bits.values() for b in v])
        lo, hi = p.min(0), p.max(0)
        sizes[near.name] = [round(float(q), 3) for q in (lo[0], lo[2], -hi[1], hi[0], hi[2], -lo[1])]
    if not only:
        snap(parts)
        write(PROPS / 'early.bin', parts, {'box': sizes, 'note': '汉到唐用的；名字是「东西|料子」；原点在底面正中（吊灯在灯火正中），正面朝 +z'})
    if opt.get('look'):
        stage()
        x = 0.
        for t in show:
            b = sizes[t.name]
            t.show((x - b[0], 0, .7 if t.name == 'lamp-hang' else 0))
            x += b[3] - b[0] + .35
        shoot('early', (x * .5, -x * (1.15 if len(show) > 1 else 1.5), x * .42 if len(show) > 1 else x * .75), (x * .5, 0, .55), (1700, 700 if len(show) > 1 else 1100), 45)
