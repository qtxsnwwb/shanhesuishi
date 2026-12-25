"""补子、团龙、团花、海水江崖：画成一张带透明的图，网页按位置贴到清朝人的衣服上。普通 Python 跑：python scripts/walk/qing_deco.py
一格 256 点。上排：文官仙鹤、锦鸡，武官狮、虎；下排：团龙、团花、海水江崖（占两格）。都是示意，不照哪一件文物描。"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

K, C = 4, 256
S = K * C
GOLD, GOLD2, NAVY = (206, 158, 72), (158, 112, 44), (30, 40, 66)
BLUES = [(38, 66, 112), (66, 104, 150), (122, 158, 186), (206, 220, 222)]


def cell(w=1):
    im = Image.new('RGBA', (S * w, S), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def P(x, y):
    return x * S, y * S


def stroke(d, pts, wide, col, n=60):
    """一笔：过这些点的曲线，粗细跟着变。"""
    pts, wide = np.array(pts, float), np.atleast_1d(np.array(wide, float))
    p = np.concatenate([2 * pts[:1] - pts[1:2], pts, 2 * pts[-1:] - pts[-2:-1]])
    line = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c, e = p[i - 1:i + 3]
            line.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3))
    line = np.array(line + [p[-2]])
    w = np.interp(np.linspace(0, 1, len(line)), np.linspace(0, 1, len(wide)), wide)
    for (x, y), r in zip(line, w):
        r = r * S / 2
        d.ellipse([x * S - r, y * S - r, x * S + r, y * S + r], fill=col)
    return line


def dot(d, x, y, r, col, line=None, q=1.):
    d.ellipse([(x - r) * S, (y - r * q) * S, (x + r) * S, (y + r * q) * S], fill=col, outline=line, width=K if line else 0)


def cloud(d, x, y, s, col, rim=GOLD):
    for a, (dx, dy, r) in enumerate([(-.055, .012, .030), (0, -.012, .040), (.055, .010, .030), (.0, .022, .034)]):
        dot(d, x + dx * s, y + dy * s, (r + .008) * s, rim)
    for dx, dy, r in [(-.055, .012, .030), (0, -.012, .040), (.055, .010, .030), (.0, .022, .034)]:
        dot(d, x + dx * s, y + dy * s, r * s, col)
    for dx, dy, r in [(-.055, .012, .015), (0, -.012, .020), (.055, .010, .015)]:
        dot(d, x + dx * s, y + dy * s, r * s, rim)
        dot(d, x + dx * s, y + dy * s, (r - .007) * s, col)
    stroke(d, [(x + .07 * s, y + .035 * s), (x + .12 * s, y + .045 * s), (x + .16 * s, y + .030 * s)], [.022 * s, .012 * s, .004 * s], col)


def waves(d, y0, w=1., rock=True, x0=0., foot=(*BLUES, GOLD)):
    """海水江崖：下面斜的水脚，上面一排排浪，中间几块山石。"""
    for x in np.arange(-.3, w + .3, .030):
        i = int(round(x / .030)) % 5
        d.line([P(x0 + x, 1.), P(x0 + x + .10, y0 + .13)], fill=foot[i], width=int(.020 * S))
    for r, (yy, h) in enumerate(((y0 + .035, 0), (y0 + .075, .5), (y0 + .115, 0))):
        for x in np.arange(-.12, w + .12, .120):
            cx = x0 + x + h * .120
            for k, rr in enumerate((.062, .049, .036, .022)):
                box = [(cx - rr) * S, (yy + .03 - rr) * S, (cx + rr) * S, (yy + .03 + rr) * S]
                d.pieslice(box, 180, 360, fill=(GOLD, *BLUES[1:])[k])
    if rock:
        for cx, h in [(x0 + .5 * k + .25 * (w > 1), .16) for k in range(int(w / .5) + 1)] if w > 1 else [(.5, .16)]:
            for k, (g, col) in enumerate(((0, GOLD), (.012, (44, 104, 96)), (.030, (96, 150, 126)), (.050, (176, 200, 160)))):
                for dx, hh in ((-.055, .75), (.055, .75), (0, 1.)):
                    d.polygon([P(cx + dx - .042 + g * .75, 1.), P(cx + dx - .030 + g * .7, y0 + .16 - h * hh * .55 + g), P(cx + dx, y0 + .13 - h * hh + g * 1.6), P(cx + dx + .030 - g * .7, y0 + .16 - h * hh * .55 + g), P(cx + dx + .042 - g * .75, 1.)], fill=col)


def square():
    im, d = cell()
    d.rectangle([0, 0, S, S], fill=GOLD)
    d.rectangle([.018 * S, .018 * S, .982 * S, .982 * S], fill=NAVY)
    d.rectangle([.036 * S, .036 * S, .964 * S, .964 * S], outline=GOLD2, width=K * 2)
    dot(d, .82, .17, .066, GOLD)
    dot(d, .82, .17, .055, (190, 52, 38))
    for x, y, s, c in ((.18, .16, 1., BLUES[2]), (.50, .11, .8, (190, 120, 110)), (.12, .40, .8, (120, 160, 130)), (.88, .40, .8, BLUES[2]), (.86, .62, .7, (190, 120, 110)), (.14, .63, .7, BLUES[1])):
        cloud(d, x, y, s, c)
    waves(d, .76)
    return im, d


def edge(im):
    """收个边：外框再压一遍，别让浪花画出去。"""
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, S - 1, S - 1], outline=GOLD, width=int(.018 * S))
    return im


def wing(d, root, way, long, n, col, tip, wide=.034, fan=1.0):
    for i in range(n):
        a = way + (i / (n - 1) - .5) * fan
        q = long * (.72 + .28 * math.sin(math.pi * (i + 1) / (n + 1)))
        end = (root[0] + math.cos(a) * q, root[1] + math.sin(a) * q)
        mid = (root[0] + math.cos(a) * q * .55, root[1] + math.sin(a) * q * .55 - .012)
        stroke(d, [root, mid, end], [wide * .8, wide * 1.2, wide * .45], GOLD, 24)
        stroke(d, [root, mid, end], [wide * .6, wide * .95, wide * .22], col, 24)
        stroke(d, [mid, end], [wide * .3, wide * .3], tip, 24)


def crane():
    im, d = square()
    white, black = (238, 236, 226), (34, 34, 40)
    wing(d, (.46, .50), math.radians(205), .33, 8, white, black, fan=1.0)
    wing(d, (.56, .48), math.radians(-32), .33, 8, white, black, fan=1.0)
    for a in (28, 44, 60):  # 尾
        stroke(d, [(.60, .58), (.60 + .13 * math.cos(math.radians(a)), .58 + .13 * math.sin(math.radians(a)))], [.040, .014], black, 24)
    stroke(d, [(.53, .62), (.52, .72), (.515, .80)], [.014, .011, .012], (60, 66, 60), 24)
    stroke(d, [(.57, .62), (.61, .69), (.575, .73)], [.014, .011, .010], (60, 66, 60), 24)
    stroke(d, [(.62, .60), (.54, .57), (.46, .49)], [.050, .150, .090], GOLD, 40)
    stroke(d, [(.62, .60), (.54, .57), (.46, .49)], [.040, .135, .076], white, 40)
    stroke(d, [(.46, .50), (.40, .42), (.43, .33), (.40, .26)], [.070, .046, .036, .040], GOLD, 40)
    stroke(d, [(.46, .50), (.40, .42), (.43, .33), (.40, .26)], [.058, .035, .026, .030], white, 40)
    stroke(d, [(.415, .37), (.43, .33), (.408, .28)], [.024, .026, .022], black, 24)
    dot(d, .397, .255, .023, white)
    stroke(d, [(.385, .262), (.31, .285)], [.020, .004], (120, 130, 110), 24)
    dot(d, .402, .238, .013, (196, 40, 32))
    dot(d, .390, .255, .005, black)
    return edge(im)


def pheasant():
    im, d = square()
    gold, red = (222, 170, 60), (188, 56, 40)
    for k, c in enumerate(((60, 110, 100), red, gold, (70, 110, 150))):  # 长尾
        stroke(d, [(.56, .50), (.70, .36 + .03 * k), (.86, .30 + .055 * k)], [.040, .032, .012], GOLD, 40)
        stroke(d, [(.56, .50), (.70, .36 + .03 * k), (.86, .30 + .055 * k)], [.030, .022, .006], c, 40)
    wing(d, (.50, .50), math.radians(-70), .25, 7, (70, 120, 160), (150, 190, 190), .036, 1.1)
    stroke(d, [(.52, .62), (.51, .72), (.50, .80)], [.015, .012, .013], (120, 90, 50), 24)
    stroke(d, [(.60, .54), (.51, .57), (.42, .48)], [.050, .150, .080], GOLD, 40)
    stroke(d, [(.60, .54), (.51, .57), (.42, .48)], [.038, .134, .068], red, 40)
    wing(d, (.46, .52), math.radians(20), .19, 6, gold, (70, 120, 110), .032, .8)
    stroke(d, [(.42, .49), (.37, .42), (.37, .35)], [.076, .060, .048], GOLD, 40)
    stroke(d, [(.42, .49), (.37, .42), (.37, .35)], [.064, .048, .036], (60, 120, 110), 40)
    dot(d, .365, .335, .030, gold)
    for a in (-20, -45, -70):
        stroke(d, [(.375, .32), (.375 + .06 * math.cos(math.radians(a)), .32 + .06 * math.sin(math.radians(a)))], [.012, .005], gold, 16)
    stroke(d, [(.345, .340), (.295, .355)], [.020, .004], (90, 80, 60), 16)
    dot(d, .357, .331, .006, (20, 20, 24))
    return edge(im)


def beast(body_, mane, stripes):
    im, d = square()
    dark = (34, 30, 30)
    for x, y, bx in ((.36, .60, .33), (.45, .63, .46), (.62, .62, .61), (.70, .58, .73)):  # 腿
        stroke(d, [(x, y), (bx, .71), (bx - .012, .80)], [.090, .060, .050], GOLD, 30)
        stroke(d, [(x, y), (bx, .71), (bx - .012, .80)], [.076, .046, .036], body_, 30)
        stroke(d, [(bx - .035, .805), (bx + .015, .805)], [.034, .034], body_, 10)
    stroke(d, [(.72, .52), (.84, .46), (.82, .34), (.88, .28)], [.040, .038, .036, .030], GOLD, 40)
    stroke(d, [(.72, .52), (.84, .46), (.82, .34), (.88, .28)], [.028, .026, .024, .016], body_, 40)
    stroke(d, [(.34, .50), (.50, .56), (.70, .53)], [.17, .165, .185], GOLD, 50)
    stroke(d, [(.34, .50), (.50, .56), (.70, .53)], [.155, .15, .17], body_, 50)
    if stripes:
        for x in np.linspace(.42, .76, 8):
            stroke(d, [(x, .46), (x + .014, .52), (x - .006, .57)], [.006, .014, .004], dark, 20)
        for y in (.44, .40, .36):
            stroke(d, [(.815, y), (.85, y - .008)], [.008, .008], dark, 8)
    if mane:
        for a in np.linspace(0, 2 * math.pi, 13, endpoint=False):
            x, y = .325 + .108 * math.cos(a), .43 + .108 * math.sin(a)
            dot(d, x, y, .042, GOLD)
            dot(d, x, y, .034, mane)
            dot(d, x, y, .016, GOLD)
            dot(d, x, y, .009, mane)
        for x, y in ((.90, .26), (.87, .23), (.92, .31)):
            dot(d, x, y, .036, GOLD)
            dot(d, x, y, .027, mane)
    dot(d, .325, .43, .104, GOLD)
    dot(d, .325, .43, .094, body_)
    for s in (-1, 1):
        dot(d, .325 + s * .078, .355, .030, GOLD)
        dot(d, .325 + s * .078, .355, .021, body_)
        dot(d, .325 + s * .038, .415, .021, (240, 236, 220))
        dot(d, .325 + s * .036, .418, .011, dark)
        stroke(d, [(.325 + s * .012, .392), (.325 + s * .055, .378)], [.012, .006], dark, 12)
    dot(d, .325, .462, .026, (196, 110, 90), q=.7)
    stroke(d, [(.270, .488), (.325, .502), (.380, .488)], [.008, .016, .008], (150, 40, 34), 20)
    if stripes:
        for k in range(3):
            stroke(d, [(.300, .352 + k * .013), (.350, .352 + k * .013)], [.007, .007], dark, 8)
    return edge(im)


def dragon():
    im, d = cell()
    dot(d, .5, .5, .49, GOLD)
    dot(d, .5, .5, .472, (30, 44, 78))
    for x, y, s, c in ((.24, .30, .8, BLUES[2]), (.78, .30, .8, (188, 112, 104)), (.18, .58, .7, (120, 164, 132)), (.83, .60, .7, BLUES[2])):
        cloud(d, x, y, s, c)
    way = [(.50, .36), (.68, .30), (.80, .48), (.66, .68), (.42, .74), (.24, .62), (.30, .46), (.44, .54), (.56, .60)]
    wide = [.075, .085, .090, .088, .080, .070, .058, .044, .018]
    stroke(d, way, np.array(wide) + .020, GOLD2, 60)
    line = stroke(d, way, wide, GOLD, 60)
    for i in range(6, len(line) - 6, 9):  # 鳞
        x, y = line[i]
        w = np.interp(i / len(line), np.linspace(0, 1, len(wide)), wide) * .5
        tx, ty = line[i + 5] - line[i - 5]
        q = math.hypot(tx, ty) + 1e-6
        nx, ny = -ty / q, tx / q
        for s in (-.5, .1, .7):
            dot(d, x + nx * w * s, y + ny * w * s, .0085, (238, 206, 128), GOLD2)
    for x, y, a in ((.80, .42, -10), (.74, .66, 60), (.30, .72, 130), (.24, .52, 200)):  # 爪
        for k in (-34, -12, 10, 32, 54):
            r = math.radians(a + k)
            stroke(d, [(x, y), (x + .085 * math.cos(r), y + .085 * math.sin(r))], [.022, .005], GOLD, 16)
    dot(d, .5, .34, .092, GOLD2)
    dot(d, .5, .34, .080, GOLD)
    for s in (-1, 1):
        stroke(d, [(.5 + s * .04, .28), (.5 + s * .08, .20), (.5 + s * .13, .17)], [.024, .018, .006], (226, 190, 110), 24)
        stroke(d, [(.5 + s * .06, .37), (.5 + s * .14, .36), (.5 + s * .17, .42)], [.012, .010, .004], (226, 190, 110), 24)
        dot(d, .5 + s * .036, .322, .020, (244, 240, 226))
        dot(d, .5 + s * .034, .326, .010, (24, 22, 24))
        dot(d, .5 + s * .016, .374, .012, GOLD2)
    stroke(d, [(.455, .402), (.5, .412), (.545, .402)], [.010, .020, .010], (178, 48, 38), 16)
    dot(d, .5, .50, .034, (222, 88, 52))
    dot(d, .5, .50, .018, (246, 206, 130))
    return im


def flowers():
    im, d = cell()
    for a in np.linspace(0, 2 * math.pi, 8, endpoint=False):
        x, y = .5 + .33 * math.cos(a), .5 + .33 * math.sin(a)
        stroke(d, [(.5 + .16 * math.cos(a + .5), .5 + .16 * math.sin(a + .5)), (x, y)], [.018, .010], (92, 138, 104), 20)
        for q in (-.35, .35):
            stroke(d, [(x, y), (.5 + .44 * math.cos(a + q), .5 + .44 * math.sin(a + q))], [.050, .008], (112, 156, 118), 20)
        for b in np.linspace(0, 2 * math.pi, 6)[:-1]:
            dot(d, x + .036 * math.cos(b), y + .036 * math.sin(b), .032, (222, 172, 160) if int(a * 4) % 2 else (232, 214, 170))
        dot(d, x, y, .018, GOLD)
    for r, n, c in ((.150, 12, (196, 92, 88)), (.105, 9, (220, 138, 128)), (.060, 6, (240, 196, 182))):
        for a in np.linspace(0, 2 * math.pi, n, endpoint=False):
            dot(d, .5 + r * .72 * math.cos(a), .5 + r * .72 * math.sin(a), r * .50, c, (150, 60, 60))
    dot(d, .5, .5, .035, GOLD)
    return im


def sea():
    im, d = cell(2)
    waves(d, .30, 2., foot=((34, 58, 102), (52, 84, 130), (34, 58, 102), (84, 120, 154), (150, 118, 66)))
    return im


def main():
    out = Image.new('RGBA', (C * 4, C * 2))
    for i, im in enumerate((crane(), pheasant(), beast((92, 130, 160), (70, 128, 104), False), beast((212, 150, 70), None, True), dragon(), flowers(), sea())):
        small = im.resize((im.width // K, C), Image.LANCZOS)
        out.paste(small, ((i % 4) * C, (i // 4) * C))
    where = Path(__file__).resolve().parents[2] / 'public' / 'walk' / 'qing'
    where.mkdir(parents=True, exist_ok=True)
    out.save(where / 'deco.webp', quality=86, method=6)
    if len(sys.argv) > 1:
        out.convert('RGB').resize((C * 8, C * 4)).save(sys.argv[1])
    print('补子画好了', (where / 'deco.webp').stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
