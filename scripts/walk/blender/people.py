"""做人：各朝衣冠、手脚，烘成贴图，带骨骼。头脸由 heads.py 另做。
用法：blender -b --factory-startup -P people.py -- only=man-tang look=1
服饰是按各朝常见样子做的示意，不对应哪一件出土或传世的衣服。坐标：脸朝 -y，z 朝上，人的左手在 +x。"""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from kit import *  # noqa: E402,F403
import human as H  # noqa: E402
from cloth import armness, sew  # noqa: E402

HEAD = A(0, 0, 1.585)
SKIN, HAIR, WHITE = hexed(0xc6946c), hexed(0x17120f), hexed(0xe6dcc6)
# 骨头：0 胯 1 胸 2 头 3/4 左上臂、前臂 5/6 右 7/8 左大腿、小腿 9/10 右
SHOULDER, HIP, KNEE = (.182, .005, 1.375), (.09, .0, .86), (.095, -.005, .47)
ELBOW = (.222, .02, 1.11)


def sculpt(clay, name, paint_, smooth=1):
    """捏好的形状变成细网格，paint_(点, 朝向) 返回颜色和能不能染色。"""
    ob = clay.mesh(name, smooth)
    p, n = points(ob), normals(ob)
    rgb, dye = paint_(p, n)
    full = np.ones((len(p), 4))
    full[:, :3] = rgb
    full[:, 3] = dye
    return colour(ob, full)


def plain(rgb, dye=0., vary=.12, scale=40, streak=None):
    def f(p, n):
        q = p * np.array(streak) if streak else p
        k = 1 + vary * (noise(q, scale, 3) * .6 + noise(q, scale * 2.7, 5) * .4)
        return np.outer(k, np.asarray(rgb, float)), np.full(len(p), float(dye))
    return f


def strands(rgb, way=(1, 1, .15), scale=320):
    def f(p, n):
        k = .75 + .55 * noise(p * np.array(way), scale, 7) + .25 * noise(p, 60, 2)
        return np.outer(np.clip(k, .3, 2), rgb), np.zeros(len(p))
    return f


def beard(rgb, long):
    c = Clay((-.07, -.135, -.12 - long), (.07, .0, -.02), .0017)
    c.join(c.path([(-.028, -.080, -.062), (-.012, -.0925, -.0500), (0, -.0945, -.0485), (.012, -.0925, -.0500), (.028, -.080, -.062)], [.003, .0042, .0025, .0042, .003]))
    for s in (1, -1):
        c.join(c.path([(s * .028, -.080, -.062), (s * .034, -.078, -.09)], [.003, .0018]), .003)
        if long > .06:
            c.join(c.path([(s * .058, -.028, -.055), (s * .046, -.045, -.085), (s * .02, -.066, -.108)], [.005, .007, .008]), .012)
    c.join(c.path([(0, -.081, -.084), (0, -.090, -.108), (0, -.086, -.108 - long * .55), (0, -.078, -.112 - long)], [.007, .014, .013 if long > .06 else .009, .003], (1.25, .7, 1)), .012)
    c.d = c.d - .0011 * np.sin(c.x * 900 + c.z * 25) * st(-c.z, .05, .09)
    ob = sculpt(c, 'beard', strands(rgb, (1, 1, .08), 420), 0)
    return place(ob, points(ob) + HEAD)


# ---------- 宫里人的冠帽 ----------
COURT_HATS = ('jinxian', 'cage', 'wings', 'wusha', 'sanshan', 'phoenix', 'flower', 'gugu')
GOLD, RED, JADE = A(.62, .38, .10), hexed(0x9a2a22), hexed(0x5f9a86)


def court_hat(kind):
    """百官、内侍、妃嫔头上戴的。样子照壁画、陶俑、画像里常见的，不对应哪一件。"""
    black = hexed(0x1d1918)
    wide = {'wings': .62, 'wusha': .24}.get(kind, .16)
    c = Clay((-wide, -.16, -.13), (wide, .20, .42 if kind == 'gugu' else .28), .0030 if kind == 'wings' else .0022)
    crown = c.egg((0, .012, .028), (.083, .101, .093))
    above = lambda z0, tilt=.18: c.z - z0 + (c.y + .02) * tilt
    ink = plain(black, vary=.25, scale=70)
    if kind in ('jinxian', 'cage'):  # 汉魏：里面一层介帻，外面加冠
        c.join(np.maximum(crown, -above(.034)))
        c.join(np.maximum(np.maximum(c.egg((0, .012, .028), (.0885, .1065, .12)), -above(.030)), above(.076)), .003)
        if kind == 'jinxian':  # 进贤冠：前高后低一道斜梁
            beam = np.maximum(np.abs(c.x) - .040, np.maximum(c.z - .205 + (c.y + .085) * .62, -(c.z - .090)))
            beam = np.maximum(beam, np.maximum(-(c.y + .088) - (c.z - .09) * .05, c.y - .100))
            c.join(beam, .003)
            for x in (-.022, 0, .022):
                c.join(c.path([(x, -.088, .100), (x, -.086, .203), (x, .0, .152), (x, .098, .092)], [.0042] * 4, (1, 1, 1)), .002)
        else:  # 武弁大冠：罩一层漆纱
            c.join(np.maximum(c.box((0, .020, .125), (.066, .080, .062), .016, rot('x', -.10)), .060 - c.z), .006)
            c.d = c.d + .0012 * np.sin(c.x * 420) * np.sin(c.z * 420 + c.y * 200) * (c.z > .085)
            c.join(c.ball((0, -.070, .120), .012), .002)
            ink = lambda p, n: ((lambda r: (np.where((np.hypot(p[:, 0], p[:, 2] - .120) < .013)[:, None] & (p[:, 1] < -.062)[:, None], GOLD, r[0]), r[1]))(plain(black, vary=.3, scale=60)(p, n)))
        for s in (1, -1):  # 系在下巴上的缨
            c.join(c.path([(s * .083, .0, .045), (s * .080, -.016, -.03), (s * .050, -.046, -.092), (0, -.056, -.124)], [.0024] * 4), .002)
    elif kind in ('wings', 'wusha'):
        c.join(np.maximum(crown, -above(.034)))
        if kind == 'wings':  # 宋：方顶硬幞头，两根平直的长脚
            c.join(c.box((0, .012, .078), (.074, .088, .040), .016, rot('x', -.04)), .012)
            c.join(c.box((0, .040, .132), (.066, .058, .040), .014, rot('x', -.04)), .008)
            for s in (1, -1):
                c.join(c.path([(s * .04, .098, .075), (s * .30, .100, .078), (s * .60, .100, .070)], [.010, .0085, .011], (1, .35, 1), .003, 20), .003)
        else:  # 明：前低后高的圆顶，两边宽短的帽翅
            c.join(np.maximum(np.maximum(c.egg((0, .012, .028), (.0865, .1045, .105)), -above(.028)), above(.095)), .003)
            c.join(c.egg((0, .046, .112), (.070, .060, .066)), .010)
            for s in (1, -1):
                c.join(c.path([(s * .05, .100, .060), (s * .10, .104, .062)], [.006, .006], (1, .5, 1)), .003)
                c.join(np.maximum(c.egg((s * .158, .106, .064), (.066, .02, .024)), np.abs(c.y - .106) - .0040), .003)
    elif kind == 'sanshan':  # 明：内侍的三山帽，正中高、两肩低
        c.join(np.maximum(crown, -above(.034)))
        c.join(np.maximum(np.maximum(c.egg((0, .012, .028), (.0865, .1045, .12)), -above(.028)), above(.082)), .003)
        hill = np.minimum(c.egg((0, .034, .130), (.040, .060, .082)), np.minimum(c.egg((.046, .036, .112), (.034, .056, .062)), c.egg((-.046, .036, .112), (.034, .056, .062))))
        c.join(np.maximum(hill, -.004 - c.y), .004)
        c.join(np.maximum(np.abs(c.y - .004) - .007, c.egg((0, .004, .10), (.078, .1, .098))), .003)
    elif kind in ('phoenix', 'flower'):  # 金冠、花钗：罩在发髻前面，两边垂珠串
        base = (0, .030, .108)
        shell = np.abs(c.egg(base, (.054, .046, .058))) - .0022
        c.join(np.maximum(np.maximum(shell, c.y - .030), .080 - c.z))
        for i, a in enumerate(np.linspace(-1.15, 1.15, 5 if kind == 'flower' else 7)):  # 一圈花瓣或云头
            x, z = math.sin(a) * .052, .112 + math.cos(a) * .056
            c.join(c.egg((x, .000 + abs(a) * .012, z), (.013, .005, .017), rot('y', a)), .002)
            c.join(c.ball((x * .80, -.012 + abs(a) * .014, .112 + math.cos(a) * .036), .0062), .001)
        c.join(c.ball((0, -.020, .118), .0095), .002)
        for s in (1, -1):
            c.join(c.path([(s * .046, .006, .108), (s * .080, -.004, .112), (s * .100, -.012, .098)], [.0030, .0026, .0030]), .001)
            for k in range(6 if kind == 'phoenix' else 4):
                c.join(c.ball((s * .100, -.014, .088 - k * .0125), .0040), .001)
        rnd = GOLD * 1.15

        def ink(p, n):
            k = 1 + .2 * noise(p, 90, 1)
            rgb = np.outer(k, rnd)
            string = (np.abs(p[:, 0]) > .093) & (p[:, 2] < .094)
            rgb[string] = A(.78, .72, .62)
            dots = np.sin(p[:, 0] * 210) * np.sin(p[:, 2] * 210) > .55
            rgb[dots & ~string] = JADE if kind == 'phoenix' else hexed(0xd8a7a0)
            rgb[np.linalg.norm(p - A(0, -.020, .118), axis=1) < .0115] = RED
            return rgb, np.zeros(len(p))
    else:  # 元：后妃的姑姑冠，细高一筒，顶上展开
        c.join(np.maximum(c.egg((0, .014, .034), (.087, .104, .10)), -above(.040, .30)))
        c.join(c.path([(0, .020, .10), (0, .026, .20), (0, .030, .30)], [.058, .040, .044], k=.01), .016)
        c.join(c.box((0, .032, .335), (.062, .062, .030), .012), .014)
        for s in (1, -1):
            for k in range(7):
                c.join(c.ball((s * .092, .0, .030 - k * .013), .0042), .001)
        c.join(c.ball((0, -.026, .235), .012), .003)

        def ink(p, n):
            k = 1 + .15 * noise(p, 60, 1)
            rgb = np.outer(k, hexed(0x8c2a22))
            rgb[np.abs(p[:, 2] - .108) < .010] = GOLD
            rgb[np.abs(p[:, 2] - .312) < .008] = GOLD
            curl = np.sin(np.arctan2(p[:, 0], p[:, 1] - .026) * 5 + p[:, 2] * 60) * np.sin(p[:, 2] * 120) > .72
            rgb[curl & (p[:, 2] > .12)] = GOLD
            rgb[np.linalg.norm(p - A(0, -.026, .235), axis=1) < .015] = JADE
            rgb[(np.abs(p[:, 0]) > .0868) & (p[:, 2] < .036)] = A(.78, .72, .62)
            return rgb, np.zeros(len(p))
    ob = sculpt(c, 'hat', ink, 1)
    return place(ob, points(ob) + HEAD)


# ---------- 冠帽 ----------
def headgear(kind):
    if kind in COURT_HATS:
        return court_hat(kind)
    c = Clay((-.24, -.24, -.12), (.24, .25, .25), .0026) if kind in ('brim', 'straw') else Clay((-.15, -.15, -.13), (.15, .19, .28), .0021)
    black, brown = hexed(0x201b1a), hexed(0x3a2a20)
    crown = c.egg((0, .012, .028), (.083, .101, .093))
    above = lambda z0, tilt=.18: c.z - z0 + (c.y + .02) * tilt  # 帽沿，后面低一点
    paint_ = plain(black, vary=.25, scale=70)
    if kind == 'futou':
        d = np.maximum(crown, -above(.050))
        d = smin(d, c.egg((0, .046, .118), (.066, .052, .056)), .035)
        c.join(d)
        c.join(np.maximum(np.maximum(c.egg((0, .012, .028), (.0855, .1035, .12)), -above(.047)), above(.062)), .004)
        c.d = c.d + .0007 * np.sin(c.z * 170 + c.x * 90 + np.sin(c.y * 40) * 1.5)
        c.cut(c.rod((0, .02, .20), (0, .10, .17), .010), .02)
        for s in (1, -1):
            c.join(c.path([(s * .012, .112, .055), (s * .034, .128, .01), (s * .047, .122, -.055), (s * .050, .125, -.105)], [.009, .013, .015, .016], (1, .28, 1)), .006)
        c.join(c.ball((0, .113, .058), .014), .012)
    elif kind == 'cap':  # 汉：帻，前面一道颜题，顶上隆起
        c.join(np.maximum(crown, -above(.034)))
        band = np.maximum(np.maximum(c.egg((0, .012, .028), (.0885, .1065, .12)), -above(.030)), above(.080))
        c.join(band, .003)
        ridge = c.box((0, .020, .122), (.036, .075, .021), .012, rot('x', -.18))
        c.join(ridge, .02)
        c.d = c.d + .0011 * np.sin(c.y * 260) * (c.z > .085)
        paint_ = lambda p, n: plain(np.array(hexed(0x33231f)), vary=.3, scale=60)(p, n)
    elif kind == 'crown':  # 魏晋：小冠束髻，插簪
        c.join(c.egg((0, .035, .122), (.034, .036, .032)))
        c.join(np.maximum(c.box((0, .036, .134), (.038, .050, .033), .012, rot('x', -.25)), -c.box((0, .036, .17), (.026, .060, .018), .004, rot('x', -.25))), .004)
        c.join(c.rod((-.085, .036, .124), (.085, .036, .124), .0032, .0032), .002)
        paint_ = lambda p, n: plain(np.where(np.abs(p[:, :1]) > .042, hexed(0xb99a5b), hexed(0x2a2320)) if False else hexed(0x2f2622), vary=.25)(p, n)
    elif kind == 'scarf':  # 宋：高装巾子，外面一重短檐
        tall = c.box((0, .014, .112), (.060, .066, .080), .005, rot('x', -.05))
        c.join(np.maximum(crown, -above(.022)))
        c.join(tall, .004)
        cuff = np.maximum(np.maximum(c.box((0, .005, .078), (.087, .101, .050), .005, rot('x', -.05)), -c.box((0, .005, .10), (.081, .095, .09), .004, rot('x', -.05))), -(np.abs(c.x) + .35 * (c.y < 0) * 0 - .0) - .02)
        c.join(cuff, .006)
    elif kind == 'brim':  # 元：笠帽
        r = np.sqrt(c.x ** 2 + (c.y - .012) ** 2)
        shell = np.abs(c.z - (.108 - st(r, .07, .21) * .062 - r * .10)) - .0035
        c.join(np.maximum(shell, r - .205))
        c.join(np.maximum(c.egg((0, .012, .070), (.082, .098, .088)), .062 - c.z), .012)
        c.join(c.ball((0, .012, .166), .014), .006)
        c.join(np.maximum(np.abs(c.egg((0, .012, .075), (.086, .102, .10))) - .003, np.abs(c.z - .088) - .012), .002)
        for s in (1, -1):
            c.join(c.path([(s * .080, .0, .065), (s * .078, -.012, -.02), (s * .052, -.04, -.085), (0, -.052, -.122)], [.0022] * 4), .002)

        def paint_(p, n):
            q = np.hypot(p[:, 0], p[:, 1] - .012)
            k = 1 + .35 * np.sin(np.arctan2(p[:, 0], p[:, 1] - .012) * 90) * (q > .1) + .2 * noise(p, 80, 1)
            rgb = np.outer(k, hexed(0x7b5f3e))
            rgb[(np.abs(p[:, 2] - .088) < .013) & (q < .11)] = hexed(0x4b2018)
            rgb[p[:, 2] < .045] = hexed(0x3a2a20)
            return rgb, np.zeros(len(p))
    elif kind == 'square':  # 明：方巾，四角、上大下小
        t = c.z - .02
        half = .066 + t * .16
        q = np.maximum(np.abs(c.x + 0) - half, np.abs(c.y - .012) - half * 1.12)
        shell = np.maximum(np.maximum(q, c.z - .182), .036 - c.z)
        inner = np.maximum(q + .006, .150 - c.z)
        c.join(np.maximum(shell, -inner))
        c.d = c.d - .003
        c.join(np.maximum(crown, -above(.040)), .006)
        c.d = c.d + .0010 * np.sin(c.x * 95 + c.z * 60) * np.sin(c.z * 80)
    elif kind == 'wrap':  # 挑夫：头巾裹发，额前打结
        c.join(np.maximum(crown, -above(.034)))
        for z0, tilt in ((.050, .30), (.066, -.05), (.082, .20)):
            pts = [(math.cos(a) * .080, .012 + math.sin(a) * .100, z0 + math.sin(a) * tilt * -.07) for a in np.linspace(0, 2 * math.pi, 21)]
            c.join(c.path(pts, [.0105] * 21), .008)
        c.join(c.egg((0, .030, .125), (.040, .042, .030)), .02)
        for s in (1, -1):
            c.join(c.path([(0, -.095, .068), (s * .025, -.112, .082), (s * .042, -.108, .066)], [.009, .010, .004], (1, .6, 1)), .006)
        c.d = c.d + .0012 * np.sin(c.z * 320 + c.x * 50)
        paint_ = plain(hexed(0x6b6a60), vary=.25, scale=60)
    elif kind == 'straw':  # 农人：尖顶斗笠
        r = np.sqrt(c.x ** 2 + (c.y - .012) ** 2)
        c.join(np.maximum(np.abs(c.z - (.172 - r * .60)) - .0040, r - .222))
        c.join(np.maximum(np.abs(c.egg((0, .012, .030), (.086, .104, .10))) - .004, np.abs(c.z - .056) - .012), .003)
        for s in (1, -1):
            c.join(c.path([(s * .082, .0, .05), (s * .078, -.012, -.02), (s * .052, -.04, -.085), (0, -.052, -.122)], [.0022] * 4), .002)

        def paint_(p, n):
            q, a = np.hypot(p[:, 0], p[:, 1] - .012), np.arctan2(p[:, 0], p[:, 1] - .012)
            k = 1 + .22 * np.sin(a * 60) * (q > .03) + .16 * np.sin(q * 520) + .2 * noise(p, 80, 1)
            rgb = np.outer(k, hexed(0xb08d55))
            rgb[q > .213] = hexed(0x7a5c32)
            rgb[p[:, 2] < .030] = hexed(0x5a4a34)
            return rgb, np.zeros(len(p))
    elif kind == 'helmet':
        c.join(np.maximum(c.egg((0, .012, .030), (.090, .108, .112)), .040 - c.z))
        c.join(np.maximum(np.abs(c.egg((0, .012, .030), (.095, .113, .14))) - .004, np.abs(c.z - .048) - .010), .003)
        c.join(c.rod((0, .012, .135), (0, .012, .185), .010, .004), .012)
        neck = np.abs(c.egg((0, .012, -.02), (.112, .122, .16))) - .005
        c.join(np.maximum(np.maximum(neck, np.maximum(c.z - .045, -.105 - c.z)), -(c.y + .028)), .003)
        c.d = c.d - .0022 * np.abs(np.sin(c.z * 90)) * (c.z < .036) - .0014 * np.abs(np.sin(np.arctan2(c.x, c.y - .012) * 5)) ** 6 * (c.z > .06) * 2

        def paint_(p, n):
            k = 1 + .25 * noise(p, 60, 1) + .2 * noise(p, 200, 2)
            rgb = np.outer(k, np.array([.17, .165, .16]))
            low = p[:, 2] < .036
            cell = np.sin(p[:, 2] * 90) * .5 + .5
            rgb[low] = np.outer((.5 + .7 * cell[low]) * k[low], hexed(0x5b3a28))
            rgb[(p[:, 2] > .136)] = hexed(0x8c2a1c)
            return rgb, np.zeros(len(p))
    ob = sculpt(c, 'hat', paint_, 1)
    return place(ob, points(ob) + HEAD)


# ---------- 身上 ----------
def profile(z, table):
    """按高低插出半宽、半厚、前后偏移，再抹圆。"""
    t = np.array(sorted(table))
    s = np.linspace(t[0, 0], t[-1, 0], 400)
    out = []
    for i in range(1, t.shape[1]):
        v = np.interp(s, t[:, 0], t[:, i])
        for _ in range(3):
            v = np.convolve(np.pad(v, 9, mode='edge'), np.ones(19) / 19, 'valid')
        out.append(np.interp(z, s, v).astype('f4'))
    return out


BODY = [(1.50, .052, .050, .024), (1.455, .060, .058, .022), (1.425, .098, .072, .018), (1.395, .146, .086, .010), (1.35, .168, .100, .006), (1.28, .174, .112, .0), (1.18, .168, .114, .0), (1.08, .164, .108, .002), (1.02, .158, .104, .004)]
CUTS = {
    'long': BODY + [(.93, .182, .124, .002), (.75, .203, .148, .0), (.45, .226, .172, .0), (.14, .252, .196, .0)],
    'loose': BODY + [(.93, .198, .134, .002), (.75, .226, .160, .0), (.45, .260, .194, .0), (.08, .305, .232, .0)],
    'skirt': BODY + [(.93, .184, .130, .002), (.75, .215, .162, .0), (.45, .252, .200, .0), (.03, .300, .245, .004)],
    'high': [r for r in BODY if r[0] > 1.2] + [(1.20, .158, .106, .0), (1.12, .172, .120, .0), (.95, .196, .144, .0), (.75, .220, .168, .0), (.45, .252, .200, .0), (.03, .300, .245, .004)],
    'short': BODY + [(.93, .180, .122, .002), (.80, .196, .138, .0), (.66, .208, .148, .0)],
}


def band(x, z, a, b):
    """到一条斜线（胸前的衣领）多远，和沿线走到哪。"""
    a, b = np.array(a), np.array(b)
    ab = b - a
    t = ((x - a[0]) * ab[0] + (z - a[1]) * ab[1]) / (ab @ ab)
    return np.hypot(x - a[0] - ab[0] * np.clip(t, 0, 1), z - a[1] - ab[1] * np.clip(t, 0, 1)), t


def robe(look, female=False):
    """袍、襦裙、短衣：布料模拟出来的一整件，连袖。collar：cross 交领，round 圆领，open 对襟。"""
    final = WIDE if look['sleeve'] > .1 else NARROW
    ob, rest, bones = sew(look, female, CUTS[look['cut']], profile, final)
    p, n = points(ob), normals(ob)
    x, y, z = rest.T
    hem, belt, big, collar = look['hem'], look.get('belt', 1.02), look['sleeve'], look['collar']
    trim = hexed(look['trim'])
    k = .93 + .07 * noise(p, 14, 2) + .05 * noise(p, 55, 5) + .04 * noise(p * np.array([1, 1, .2]), 420, 6)
    rgb, dye, up = np.outer(k * .80, np.ones(3)), np.ones(len(p)), np.zeros(len(p))
    arm = armness(rest, bones)

    def put(where, col, lift=0.):
        w = np.clip(np.asarray(where, float), 0, 1)
        rgb[:] = rgb * (1 - w[:, None]) + np.outer(1 + (k - .93) * 2, col) * w[:, None]
        dye[:] = dye * (1 - w)
        up[:] = np.maximum(up, w * lift)
    if look.get('skirt_c'):
        put((z < belt) & (arm < .3), hexed(look['skirt_c']))
    front = (y < .012) & (arm < .3)
    wide = look.get('band', .021)
    if collar != 'round':
        ends = [((-.060, 1.482), (.006, 1.372)), ((.060, 1.482), (-.118, belt + .02))] if collar == 'cross' else [((s * .060, 1.482), (s * .004, 1.352)) for s in (-1, 1)]
        for i, (a, b) in enumerate(ends):
            q, _ = band(x, z, a, b)
            put(st(wide - q, -.0015, .0015) * front, trim, .0035 + .002 * i)
        if collar == 'open':
            put(st(wide * .8 - np.abs(np.abs(x) - .014), -.0015, .0015) * front * (z < 1.37), trim, .003)
            up[front & (np.abs(x) < .0035) & (z < 1.36)] = -.004
        put((z > 1.436) & (np.hypot(x, y - .02) < .092), trim, .004)
    else:
        ring = np.abs(np.hypot(x, (y - .020)) - .078)
        put(st(.0125 - ring, -.0015, .0015) * (z > 1.40), trim, .004)
        q, _ = band(x, z, (-.075, 1.425), (-.158, 1.345))
        up[:] = np.maximum(up, .0028 * st(.004 - q, -.002, .002) * front)
    if look.get('hemband'):
        put(st(hem + .055 - z, -.002, .002) * (arm < .3), trim, .002)
    if big < .1:
        s, e, w = bones
        q = rest.copy()
        q[:, 0] = np.abs(q[:, 0])
        way = (w - e) / np.linalg.norm(w - e)
        t = (q - w) @ way
        put(st(t, -.034, -.031) * (arm > .5), trim, .002)
        if look.get('bracer'):
            put(st(t, -.17, -.165) * (arm > .5), hexed(0x4a3324) * (1 + 0 * t[:1]), .002)
    else:
        put(st(bones[2][1] + .034 - y, -.002, .002) * (arm > .5), trim, .002)
    if look.get('badge'):  # 明：胸前背后各一块补子
        square = st(.092 - np.abs(x), -.0015, .0015) * st(.096 - np.abs(z - 1.205), -.0015, .0015) * (arm < .3)
        curl = .5 + .5 * np.sin(x * 150 + np.sin(z * 95) * 2.2) * np.sin(z * 170 + np.sin(x * 80) * 1.6)
        put(square, hexed(0x2c3f5c), .002)
        put(square * (curl > .60), GOLD * .9, .003)
        put(square * ((np.abs(x) > .084) | (np.abs(z - 1.205) > .088)), GOLD, .003)
    if look.get('gilt'):  # 妃嫔衣上散着的团花
        cell, around = .074, np.arctan2(x, -y) * .19
        row = np.floor(z / cell)
        u, v = ((around / cell + row * .5) % 1 - .5) * cell, (z / cell - row - .5) * cell
        r, way = np.hypot(u, v), np.arctan2(v, u)
        petal = .0092 * (.72 + .28 * np.cos(way * 5 + row))
        put(st(petal - r, -.0008, .0012) * (r > .0024) * .72, GOLD * 1.05)
    dusty = st(-z, -(hem + .24), -hem) * (.55 + .45 * noise(p, 22, 8)) * (arm < .3)
    rgb *= 1 - .45 * np.clip(dusty, 0, 1)[:, None] * np.array([.55, .75, 1.])
    place(ob, p + n * up[:, None])
    full = np.concatenate([rgb, dye[:, None]], 1)
    return colour(ob, full)


def strip(name, pts, across, out, wide, ink, coat=None, folds=0., lanes=3, m=8, thick=.0028, lift=.0035, free=None, fine=60):
    """一条平整的布带：沿 pts 走，across 是宽的方向，out 朝外。coat 给了就贴在衣服面上；free(点) 为真的地方不贴。
    ink(沿途 0–1, 横着 -1–1, 几个点) 返回颜色。"""
    from mathutils import Vector
    pts, across, out = (np.asarray(v, float) for v in (pts, across, out))
    n = max(fine, len(pts))
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    g = np.linspace(0, t[-1], n)
    res = lambda v: np.stack([np.interp(g, t, v[:, i]) for i in range(3)], 1)
    p, a, o = res(pts), res(across), res(out)
    for _ in range(4):
        for v in (p, a, o):
            v[1:-1] = v[1:-1] * .5 + (v[:-2] + v[2:]) * .25
    unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
    way = unit(np.gradient(p, axis=0))
    a = unit(a - way * (a * way).sum(1, keepdims=True))
    o = unit(o - way * (o * way).sum(1, keepdims=True) - a * (o * a).sum(1, keepdims=True))
    w = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(np.atleast_1d(wide))), np.atleast_1d(wide))
    s = np.linspace(-1, 1, m + 1)
    v = p[:, None] + a[:, None] * (s[None, :, None] * w[:, None, None] / 2)
    puff = folds * np.sin((s + 1) * math.pi * lanes + .6)[None, :] + .0008 * (1 - s ** 2)[None]
    if coat is not None:
        for i in range(n):
            for k in range(m + 1):
                q, nn, _, far = coat.find_nearest(Vector(v[i, k]))
                if q is None or far > .035:
                    continue
                if free and free(v[i, k]):  # 绕颈那段自己立着，只是别让衣服戳出来
                    d = (v[i, k] - np.array(q)) @ o[i]
                    if d < lift + .002:
                        v[i, k] += o[i] * (lift + .002 - d)
                    continue
                nn = np.array(nn)
                if nn @ o[i] < 0:
                    nn = o[i]
                v[i, k] = np.array(q) + nn * lift
        for _ in range(7 if free else 2):
            v[1:-1] = v[1:-1] * .5 + (v[:-2] + v[2:]) * .25
        if free:
            v[:, 1:-1] = v[:, 1:-1] * .4 + (v[:, :-2] + v[:, 2:]) * .3
    v = v + o[:, None] * puff[..., None]
    faces = [(i * (m + 1) + k, i * (m + 1) + k + 1, (i + 1) * (m + 1) + k + 1, (i + 1) * (m + 1) + k) for i in range(n - 1) for k in range(m)]
    nn = np.cross(a[0], way[0])
    if nn @ o[0] < 0:
        faces = [f[::-1] for f in faces]
    ob = make(name, v.reshape(-1, 3), faces)
    rgb = np.ones((n * (m + 1), 4))
    rgb[:, :3] = ink(np.repeat(np.linspace(0, 1, n), m + 1), np.tile(s, n), v.reshape(-1, 3))
    rgb[:, 3] = 0
    colour(ob, rgb)
    modify(ob, 'SOLIDIFY', thickness=thick, offset=-1)
    ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons))
    return ob


def weave(rgb, edge=.72, pattern=0.):
    """布带的颜色：两边一道压线，细细的织纹；pattern 是绣的卷草有多明显。"""
    rgb = np.asarray(rgb, float)

    def f(t, s, p):
        k = 1 + .05 * noise(p, 60, 2) + .04 * noise(p, 400, 4)
        line = 1 - (1 - edge) * np.exp(-((np.abs(s) - .80) / .07) ** 2)
        curl = .5 + .5 * np.sin(p[:, 2] * 260 + np.sin(s * 5) * 2.4) * np.cos(s * 4.2)
        return np.outer(k * line * (1 + pattern * (curl - .5) * (np.abs(s) < .7)), rgb)
    return f


def surface(ob):
    from mathutils.bvhtree import BVHTree
    return BVHTree.FromPolygons([tuple(q) for q in points(ob)], [tuple(f.vertices) for f in ob.data.polygons])


def collar(look, ob, female):
    """领缘：平整的一条布边，绕过后颈搭到胸前。"""
    from mathutils import Vector
    coat, kind, belt, w = surface(ob), look['collar'], look.get('belt', 1.02), look.get('band', .021) * 2.1

    def on(x, z):
        hit = coat.ray_cast(Vector((x, -.6, z)), Vector((0, 1, 0)))
        return hit[0][1] if hit[0] else -.09
    ink = weave(hexed(look['trim']), .70, .22)
    if kind == 'round':
        a = np.linspace(-math.pi, math.pi, 49)
        pts = np.stack([np.sin(a) * .074, .018 - np.cos(a) * .075, 1.446 - np.cos(a) * .026], 1)
        out = np.stack([np.sin(a), -np.cos(a), a * 0 + .55], 1)
        up = np.stack([-np.sin(a) * .5, np.cos(a) * .5, a * 0 + 1], 1)
        ring_ = strip('collar', pts, up, out, .040, ink, coat, 0, m=6, thick=.004, free=lambda q: True, fine=90)
        line = np.array([(-.066, 1.436), (-.100, 1.402), (-.135, 1.350), (-.150, 1.30)])
        pts = np.array([(x, on(x, z), z) for x, z in line])
        piping = strip('piping', pts, np.tile(A(.6, 0, .8), (4, 1)), np.tile(A(-.3, -1, .1), (4, 1)), .007, ink, coat, m=3, fine=24)
        return fuse('collar', [ring_, piping])
    ends = {'cross': [(-.118, belt + .012), (.004, 1.366)], 'open': [(-.017, look['hem'] + .02), (.017, look['hem'] + .02)]}[kind]
    out = []
    for s, end in ((-1, ends[1]), (1, ends[0])) if kind == 'cross' else ((-1, ends[0]), (1, ends[1])):
        if kind == 'cross':
            mids = [(s * .050 + (end[0] - s * .050) * t, 1.418 + (end[1] - 1.418) * t) for t in np.linspace(.12, 1, 12)]
        else:
            mids = [(s * v, z) for v, z in ((.040, 1.40), (.026, 1.355), (.018, 1.30))] + [(s * .017, z) for z in np.linspace(1.22, look['hem'] + .02, 14)]
        out.append(neckband(s, mids, on, .067, w, ink, coat, .0030 if s < 0 else .0062))
    return fuse('collar', out)


def neckband(s, mids, on, r, w, ink, coat, lift, sink=0.):
    """半条领子：从后颈绕到肩前，再沿 mids 往下。"""
    back = [(s * math.sin(a) * r, .026 + math.cos(a) * r * .66, 1.476 - (1 - math.cos(a)) * .006) for a in np.linspace(0, 1.75, 9)]
    chest = [(x, on(x, z) + sink, z) for x, z in mids]
    e, f = np.array(back[-1]), np.array(chest[0])
    bridge_ = [tuple(e + (f - e) * t + A(s * .004, -.004, .012) * math.sin(t * math.pi)) for t in (.25, .5, .75)]
    pts = np.array(back + bridge_ + chest)
    o = np.array([(q[0] * 9, (q[1] - .026) * 14, .35) for q in back] + [(s * .75, -.5, .55), (s * .55, -.75, .5), (s * .35, -.9, .4)] + [(x * 2, -1, .22) for x, _ in mids])
    way = np.gradient(pts, axis=0)
    up = np.cross(way, o)
    up /= np.linalg.norm(up, axis=1, keepdims=True)
    if up[0][2] < 0:
        up = -up
    for i in range(1, len(up)):
        if up[i] @ up[i - 1] < 0:
            up[i] = -up[i]
    return strip('collar', pts, up, o, [w * .85, w * .95, w, w, w, w * .95], ink, coat, m=6, lift=lift, free=lambda q: q[2] > 1.400, fine=80)


def edges(look, ob):
    """腰带和垂下的带头：平整的布，几道褶。"""
    from mathutils import Vector
    belt, sash = look.get('belt', 1.02), look.get('sash', .03)
    if not sash:
        return None
    coat, col = surface(ob), hexed(look['sash_c'])
    pa, pb, pc = (float(v[0]) for v in profile(np.array([belt]), CUTS[look['cut']]))
    a = np.linspace(-math.pi, math.pi, 65)
    pts = []
    for q in a:
        r = np.array([math.sin(q) * pa, pc - math.cos(q) * pb]) * 1.02
        best = 0
        for dz in (-sash * .7, 0, sash * .7):
            d = Vector((r[0], r[1] - pc, 0)).normalized()
            hit = coat.ray_cast(Vector((0, pc, belt + dz)), d)
            if hit[0] and hit[3] < np.hypot(r[0], r[1] - pc) * 1.12:
                best = max(best, hit[3])
        k = max(best, np.hypot(r[0], r[1] - pc) * .98) + .003
        d = r - A(0, pc)
        d /= np.linalg.norm(d)
        pts.append((d[0] * k, pc + d[1] * k, belt + .004 * math.sin(q + 1)))
    pts = np.array(pts)
    pts[-1] = pts[0]
    out = pts - A(0, pc, belt)
    out[:, 2] = 0
    parts = [strip('belt', pts, np.tile(A(0, 0, 1), (65, 1)), out, sash * 2, weave(col, .66, .10), None, .0016 if sash > .02 else 0, 2.5, m=12 if sash > .02 else 5, thick=.004, fine=96)]
    front = float(pts[32][1])
    if look.get('tails'):
        cord = col * 1.25 + .02
        for s, long in ((-1, .47), (1, .40)):
            zs = np.linspace(belt - .004, belt - long, 9)
            xs = s * np.linspace(.004, .034, 9)
            ys = []
            for x, z in zip(xs, zs):
                hit = coat.ray_cast(Vector((x, -.6, z)), Vector((0, 1, 0)))
                ys.append(min(front - .003, hit[0][1] if hit[0] else front) - .004)
            line = np.stack([xs, ys, zs], 1)
            parts.append(strip('tail', line, np.tile(A(1, 0, s * .06), (9, 1)), np.tile(A(0, -1, 0), (9, 1)), [.014, .024, .029, .031], weave(col, .60, .16), None, .0018, 2, m=8, thick=.0016, fine=40))
            loop = np.array([(s * .003, front - .008, belt), (s * .020, front - .016, belt + .012), (s * .040, front - .014, belt + .004), (s * .036, front - .010, belt - .012), (s * .004, front - .010, belt - .002)])
            parts.append(strip('loop', loop, np.tile(A(0, .35, .9), (5, 1)), np.array([(0, -1, .2), (0, -.6, 1), (s, -.4, 0), (0, -.6, -1), (0, -1, -.2)], float), [.010, .017, .019, .015, .009], weave(col, .7), None, 0, m=4, thick=.0016, fine=24))
        c = Clay((-.02, front - .035, belt - .02), (.02, front + .015, belt + .02), .0015)
        c.join(c.egg((0, front - .010, belt), (.0095, .0085, .0125)))
        parts.append(sculpt(c, 'knot', plain(cord * .85, vary=.1), 1))
    else:  # 带扣
        c = Clay((-.035, front - .03, belt - .03), (.035, front + .02, belt + .03), .0015)
        c.join(c.box((0, front - .004, belt), (.018, .0035, sash * .85), .003))
        c.d = np.maximum(c.d, -(c.box((0, front - .009, belt), (.012, .004, sash * .85 - .006), .002)))
        parts.append(sculpt(c, 'buckle', plain(A(.45, .30, .10), vary=.1), 1))
    return fuse('sash', parts)


def armor(look):
    """札甲：一排排甲片。"""
    z0, z1 = look['armor']
    c = Clay((-.31, -.26, z0 - .02), (.31, .25, z1 + .06), .0034)
    a, b, yc = profile(c.z, CUTS[look['cut']])
    th = np.arctan2(c.x / a, -(c.y - yc) / b)
    row = c.z / .036
    lane = th * 13 / math.pi + np.floor(row) * .5
    plate = .0055 * (1 - (row % 1)) + .0022 * np.abs(np.sin(lane * math.pi)) ** .4
    fat = 1.13 + .10 * st(-c.z, -1.0, -z0) + .02 * st(c.z, 1.05, 1.2)
    shell = np.abs((np.sqrt((c.x / a) ** 2 + ((c.y - yc) / b) ** 2) - fat) * np.minimum(a, b) - plate) - .006
    arms = np.minimum(c.egg((.225, .01, 1.28), (.075, .085, .115)), c.egg((-.225, .01, 1.28), (.075, .085, .115)))
    c.join(np.maximum(np.maximum(shell, np.maximum(c.z - z1, z0 - c.z)), -arms))
    for s in (1, -1):  # 披膊的肩带
        c.join(c.path([(s * .085, -.112, z1 - .02), (s * .098, -.075, 1.445), (s * .100, .02, 1.462), (s * .095, .10, 1.42), (s * .085, .118, z1 - .02)], [.022] * 5, (1, .34, .5)), .006)
    c.join(np.maximum(np.abs(shell * 0 + (np.sqrt((c.x / a) ** 2 + ((c.y - yc) / b) ** 2) - 1.17) * np.minimum(a, b)) - .009, np.abs(c.z - 1.02) - .022), .002)
    base = hexed(look['plate'])

    def ink(p, n):
        pa, pb, pc = profile(p[:, 2], CUTS[look['cut']])
        t = np.arctan2(p[:, 0] / pa, -(p[:, 1] - pc) / pb)
        row_ = p[:, 2] / .036
        k = 1 + .25 * noise(p, 40, 1) + .15 * noise(p, 200, 2)
        cell = .45 + .75 * (1 - (row_ % 1)) ** .6
        rgb = np.outer(k * cell, base)
        lace = np.abs((t * 13 / math.pi + np.floor(row_) * .5) % 1 - .5) < .05
        rgb[lace] = hexed(0x7a2a1c)
        rgb[(np.abs(p[:, 2] - 1.02) < .021)] = hexed(0x2a1a12)
        rgb[p[:, 2] < z0 + .012] = hexed(0x7a2a1c)
        return rgb, np.zeros(len(p))
    return sculpt(c, 'armor', ink, 0)


_HANDS = {}


def bare_hand(female):
    """底模的左手：手腕在原点，z 向指尖，掌心朝 +x，大拇指在 -y。颜色从皮肤图上取。"""
    if female in _HANDS:
        return _HANDS[female]
    import bpy
    v = H.shape(H.person(female))
    w = H.turn(v, H.ground(v))
    j = lambda n: H.turn(H.joint(v, n)[None], H.ground(v))[0]
    wrist, mid, first, little = j('l-hand'), j('l-finger-3-1'), j('l-finger-2-1'), j('l-finger-5-1')
    z = mid - wrist
    z /= np.linalg.norm(z)
    y = little - first
    y -= z * (y @ z)
    y /= np.linalg.norm(y)
    x = np.cross(y, z)
    q = (w - wrist) @ np.stack([x, y, z], 1)
    T, faces = H.base()[1], [(f, t) for f, t in H.base()[2]['body'] if min(q[i][2] for i in f) > -.045 and np.linalg.norm(w[f].mean(0) - wrist) < .24]
    # 手指自然弯一点：离掌骨越远弯得越多
    knuckle = float((mid - wrist) @ z)
    used = sorted({i for f, _ in faces for i in f})
    back = {i: k for k, i in enumerate(used)}
    ob = make('hand', q[used], [tuple(back[i] for i in f) for f, _ in faces])
    layer = ob.data.uv_layers.new(name='UV') if not ob.data.uv_layers else ob.data.uv_layers[0]
    layer.data.foreach_set('uv', np.array([T[i] for _, t in faces for i in t]).ravel())
    modify(ob, 'SUBSURF', levels=2, render_levels=2)
    img = bpy.data.images.load(str(H.PACK / ('skins/young_asian_female/young_lightskinned_female_diffuse3.png' if female else 'skins/young_asian_male/young_lightskinned_male_diffuse3.png')))
    n = img.size[0]
    px = np.empty(n * n * 4, 'f4')
    img.pixels.foreach_get(px)
    px = px.reshape(n, n, 4)[..., :3] ** 2.2
    uv, vert = np.empty(len(ob.data.loops) * 2, 'f4'), np.empty(len(ob.data.loops), 'i4')
    ob.data.uv_layers[0].data.foreach_get('uv', uv)
    ob.data.loops.foreach_get('vertex_index', vert)
    uv = np.clip((uv.reshape(-1, 2) * n).astype(int), 0, n - 1)
    rgb = np.zeros((len(ob.data.vertices), 3))
    rgb[vert] = px[uv[:, 1], uv[:, 0]]
    rgb = SKIN * (1.1 if female else .95) * (.45 + .55 * rgb / np.median(rgb, 0))
    ob.data.uv_layers.remove(ob.data.uv_layers[0])
    p = points(ob)
    _HANDS[female] = (p, [tuple(f.vertices) for f in ob.data.polygons], rgb, knuckle)
    drop(ob)
    return _HANDS[female]


def hand(wrist, way, curl=.5, female=False, turn=0.):
    """左手，自然半握。way 是手指大致朝向。"""
    p, faces, rgb, knuckle = bare_hand(bool(female))
    p, knuckle = p * .88, knuckle * .88  # 头是按七头身摆的，手也跟着收一点
    fingers = p[:, 1] > -.040
    t = np.clip(p[:, 2] - knuckle * .92, 0, None) * fingers  # 过了掌骨的部分
    a = np.clip(t / .031, 0, 2.2) * curl * .85
    x0, z0 = p[:, 0].copy(), p[:, 2].copy()
    bend = t > 0
    r = np.where(a > 1e-4, t / np.maximum(a, 1e-4), 0)
    p[bend, 2] = (z0 - t + r * np.sin(a) - x0 * np.sin(a))[bend]
    p[bend, 0] = (x0 * np.cos(a) + r * (1 - np.cos(a)))[bend]
    ob = make('hand', p, faces)
    full = np.ones((len(p), 4)) * .5
    full[:, :3] = rgb
    colour(ob, full)
    m = frame(way, (0, 1, 0)) @ rot('z', turn)
    return place(ob, p @ m.T + np.array(wrist))


def leg(look, female=False):
    """左腿：裤子和鞋靴。boots 高筒靴，shoes 布鞋，bare 挽起裤腿露出小腿、草鞋。"""
    foot = look['feet']
    h, k, a = np.array(HIP), np.array(KNEE), np.array((.098, .018, .085))
    c = Clay((-.0, -.21, -.004), (.20, .13, .90), .0034)
    cloth_ = smin(c.rod(h, k, .074, .056), c.rod(k, a + A(0, 0, .02), .056, .046), .04)
    along = c.z
    cloth_ += .0042 * np.sin(along * 88 + np.sin(np.arctan2(c.x - .095, c.y) * 2) * 2) * (.35 + np.exp(-((along - .47) / .09) ** 2) + np.exp(-((along - .14) / .07) ** 2))
    if foot == 'bare':
        cloth_ = np.maximum(cloth_, .44 - c.z)
        cloth_ = smin(cloth_, np.maximum(c.rod(k, a, .076, .070), np.abs(c.z - .452) - .018), .006)
        c.join(c.path([k, (.097, .014, .33), (.098, .016, .20), tuple(a)], [.050, .054, .042, .034]))
    c.join(cloth_, .003)
    sole = c.box((.100, -.055, .012), (.043, .125, .012), .010)
    upper = smin(c.egg((.100, -.095, .036), (.041, .085, .034)), c.egg((.098, .020, .050), (.037, .052, .050)), .04)
    upper = np.maximum(upper, .006 - c.z)
    if foot == 'boots':
        tube = c.path([(.098, .016, .05), (.098, .014, .16), (.096, .004, .32)], [.044, .049, .060])
        tube += .0032 * np.sin(c.z * 120 + c.y * 40) * np.exp(-((c.z - .11) / .06) ** 2)
        c.join(np.maximum(tube, c.z - .325), .004)
        c.join(upper, .03)
    elif foot == 'bare':
        c.join(upper + .004, .02)
        for y in (-.10, -.05, .0):
            c.join(np.maximum(np.abs(upper + .002) - .004, np.abs(c.y - y + (c.z - .03) * .4) - .006))
    else:
        c.join(np.maximum(upper, c.z - .070 - st(c.y, -.05, .03) * .015), .006)
        if look.get('uptoe'):
            c.join(c.path([(.1, -.165, .03), (.1, -.187, .05), (.1, -.180, .068)], [.022, .015, .010], (1.4, 1, 1)), .02)
        c.join(c.rod((.098, .018, .06), tuple(a + A(0, 0, .04)), .037, .046), .01)
    c.join(sole, .004)
    if look['cut'] != 'short':
        c.d = np.maximum(c.d, c.z - max(.16, look['hem'] + .20))
    trouser = hexed(look.get('trouser', 0xcfc4ab))
    shoe = hexed(look.get('shoe', 0x221c19))

    def ink(p, n):
        kk = 1 + .10 * noise(p, 30, 1) + .08 * noise(p, 160, 2)
        rgb = np.outer(kk, trouser)
        top = {'boots': .325, 'bare': .44}.get(foot, .085)
        if foot == 'bare':
            rgb[p[:, 2] < .436] = np.outer(kk[p[:, 2] < .436], SKIN * .85)
            strap = (p[:, 2] < .08) & (np.abs(np.sin((p[:, 1] - (p[:, 2] - .03) * -.4) * math.pi / .05)) < .35)
            rgb[strap] = hexed(0xa58a55)
        elif foot == 'boots':
            on = p[:, 2] < top
            rgb[on] = np.outer(kk[on], shoe)
        else:
            on = (p[:, 2] < .072 + st(p[:, 1], -.05, .03) * .015)
            rgb[on] = np.outer(kk[on], shoe)
        rgb[p[:, 2] < .022] = hexed(0xcfc3a5 if foot != 'bare' else 0x9a8050) * .8
        rgb *= 1 - .35 * st(-p[:, 2], -.16, -.0)[:, None] * np.array([.4, .6, .85])
        return rgb, np.zeros(len(p))
    return sculpt(c, 'leg', ink, 1)


def mirror(ob):
    new = copy(ob)
    p = points(new)
    p[:, 0] *= -1
    place(new, p)
    new.data.flip_normals()
    return new


# ---------- 谁穿什么 ----------
NARROW = ((.166, .005, 1.368), (.206, .02, 1.108), (.222, -.075, .885))
WIDE = ((.166, .005, 1.368), (.214, .010, 1.118), (.190, -.215, 1.045))
MEN = {
    'han': dict(cut='loose', hem=.10, collar='cross', trim=0x2f2420, sash_c=0x2d2420, sleeve=.30, tails=1, feet='shoes', uptoe=1, hat='cap', seed=1),
    'jin': dict(cut='loose', hem=.07, collar='cross', trim=0x5d6b62, sash_c=0x55625a, sleeve=.42, tails=1, feet='shoes', uptoe=1, hat='crown', seed=2, deep=0.111, band=.025),
    'tang': dict(cut='long', hem=.24, collar='round', trim=0x8d7f66, sash_c=0x2a1d17, sleeve=.040, sash=.017, belt=.985, feet='boots', hat='futou', seed=3, slit=1, deep=0.068),
    'song': dict(cut='long', hem=.16, collar='cross', trim=0xd9ccb0, sash_c=0x3a2c22, sleeve=.24, tails=1, feet='shoes', hat='scarf', seed=4),
    'yuan': dict(cut='long', hem=.20, collar='cross', trim=0x4a2f1c, sash_c=0x5a2a1c, sleeve=.040, sash=.052, feet='boots', hat='brim', seed=5, pleats=17, deep=0.085, band=.016),
    'ming': dict(cut='loose', hem=.12, collar='cross', trim=0xe6dcc8, sash_c=0x2b2a33, sleeve=.34, sash=.012, feet='shoes', hat='square', seed=6, deep=0.076, band=.024),
}
WOMEN = {
    'han': dict(cut='skirt', hem=.03, collar='cross', trim=0x3a2620, sash_c=0x3a2620, sleeve=.30, sash=.045, tails=1, hemband=1, feet='shoes', seed=11, deep=0.076),
    'jin': dict(cut='skirt', hem=.03, collar='cross', trim=0xcdbb94, sash_c=0x8b4a3a, skirt_c=0xb9a988, sleeve=.36, sash=.04, tails=1, feet='shoes', seed=12, deep=0.119, pleats=15),
    'tang': dict(cut='high', hem=.03, collar='cross', trim=0xd8c79c, sash_c=0xc8a860, skirt_c=0x9a4a34, sleeve=.045, sash=.016, belt=1.19, tails=1, feet='shoes', seed=13, deep=0.128, pleats=16, shawl=0xc9b27a),
    'song': dict(cut='skirt', hem=.03, collar='open', trim=0xd9c79f, sash_c=0xcdbf9f, skirt_c=0xc9bda2, sleeve=.20, sash=0, feet='shoes', seed=14, deep=0.085, pleats=14, coat=1),
    'yuan': dict(cut='skirt', hem=.03, collar='cross', trim=0x6a4a34, sash_c=0x6a4a34, skirt_c=0x8a7a5c, sleeve=.20, sash=.02, feet='shoes', seed=15, deep=0.093, pleats=14),
    'ming': dict(cut='skirt', hem=.03, collar='cross', trim=0xe6dcc8, sash_c=0xcdbf9f, skirt_c=0xc2b48f, sleeve=.24, sash=.012, belt=.96, feet='shoes', seed=16, deep=0.128, pleats=18, hemband=0),
}
OTHERS = {
    'porter': dict(cut='short', hem=.70, collar='cross', trim=0x8a7b5e, sash_c=0x5a4a36, sleeve=.043, sash=.028, tails=1, feet='bare', hat='wrap', trouser=0x8d8266, seed=21, yoke=1, deep=0.051, who=dict(thin=1, skin=SKIN * np.array([.78, .72, .68]))),
    'farmer': dict(cut='short', hem=.70, collar='cross', trim=0x77684c, sash_c=0x5a4a36, sleeve=.043, sash=.028, tails=1, feet='bare', hat='straw', trouser=0x8a7c60, seed=21, hoe=1, deep=0.051),
    'monk': dict(cut='loose', hem=.13, collar='cross', trim=0x5f4526, sash_c=0x5f4526, sleeve=.32, sash=.014, feet='shoes', hat=None, seed=22, who=dict(bald=1), beads=1, kasaya=1),
    'elder': dict(cut='loose', hem=.10, collar='cross', trim=0x4b443a, sash_c=0x4b443a, sleeve=.28, tails=1, feet='shoes', hat='scarf', seed=23, who=dict(old=1, hair=hexed(0xb8b2a6)), staff=1),
    'guard-han': dict(cut='short', hem=.62, collar='cross', trim=0x7a2f22, sash_c=0x2a1d17, sleeve=.043, bracer=1, sash=.024, feet='boots', hat='helmet', trouser=0x6d5a45, seed=31, armor=(.80, 1.40), plate=0x3a3632, spear=1),
    'guard-tang': dict(cut='short', hem=.55, collar='round', trim=0x7a2f22, sash_c=0x2a1d17, sleeve=.043, bracer=1, sash=.024, feet='boots', hat='helmet', trouser=0x6d5a45, seed=32, armor=(.66, 1.40), plate=0x57412f, spear=1),
    'guard-ming': dict(cut='short', hem=.50, collar='round', trim=0x7a2f22, sash_c=0x2a1d17, sleeve=.043, bracer=1, sash=.030, feet='boots', hat='helmet', trouser=0x57463a, seed=33, armor=(.60, 1.41), plate=0x4d4b4a, spear=1),
}


# 宫里、衙门里的人。衣服垂得好的几件，布料和前面共用。
COURT = {
    'official-han': dict(MEN['jin'], trim=0x1f1a18, sash_c=0x241d1a, band=.021, hat='jinxian', tablet=1),
    'official-tang': dict(cut='long', hem=.14, collar='round', trim=0xb9a888, sash_c=0x1f1713, sleeve=.20, sash=.017, belt=.985, feet='boots', hat='futou', seed=41, deep=.076, tablet=1),
    'official-song': dict(cut='loose', hem=.10, collar='round', trim=0xe6dcc8, sash_c=0x1f1713, sleeve=.36, sash=.018, belt=.985, feet='boots', hat='wings', seed=42, deep=.085, tablet=1),
    'official-ming': dict(cut='loose', hem=.10, collar='round', trim=0xe6dcc8, sash_c=0x26201c, sleeve=.32, sash=.020, belt=.96, feet='boots', hat='wusha', seed=43, deep=.085, badge=1),
    'eunuch-han': dict(MEN['song'], trim=0x2a221e, sash_c=0x2a221e, hat='cage'),
    'eunuch-tang': dict(cut='long', hem=.14, collar='round', trim=0x7d6f55, sash_c=0x2a1d17, sleeve=.20, sash=.017, belt=.985, feet='boots', hat='futou', seed=41, deep=.076, whisk=1),
    'eunuch-ming': dict(cut='long', hem=.16, collar='round', trim=0xe6dcc8, sash_c=0x2a2320, sleeve=.18, sash=.020, belt=1.0, feet='boots', hat='sanshan', seed=44, pleats=17, deep=.085, whisk=1),
    'maid-han': dict(WOMEN['han'], trim=0x5a3a2c, sash_c=0x5a3a2c, tray=0x5a1f18),
    'maid-tang': dict(WOMEN['tang'], sleeve=.13, trim=0xe2d3ac, skirt_c=0xb8683f, shawl=None, seed=45, tray=0x7a2a1c),
    'maid-song': dict(WOMEN['song'], trim=0xe6dcc8, skirt_c=0xd9cfb8, tray=0x4a2418),
    'maid-ming': dict(WOMEN['ming'], trim=0xe6dcc8, skirt_c=0xcfc6b4, tray=0x5a1f18),
    'consort-han': dict(WOMEN['jin'], trim=0x9a2f26, sash_c=0xb08a3c, skirt_c=0x7a2a26, hemband=1, gilt=1, hat='flower', shawl=0xd9c08a),
    'consort-tang': dict(WOMEN['tang'], sleeve=.36, trim=0xd9b25c, sash_c=0xd9b25c, skirt_c=0xa8322a, seed=46, gilt=1, hat='flower', shawl=0xe0c98c),
    'consort-song': dict(WOMEN['song'], sleeve=.32, trim=0xd9b25c, skirt_c=0xe2d4b4, seed=47, gilt=1, hat='phoenix', shawl=0xc9836a),
    'consort-yuan': dict(WOMEN['yuan'], sleeve=.36, trim=0xc9a04a, sash_c=0xc9a04a, skirt_c=None, seed=48, gilt=1, hat='gugu'),
    'consort-ming': dict(WOMEN['ming'], sleeve=.34, trim=0xd9b25c, skirt_c=0x9a3a30, seed=49, gilt=1, hat='phoenix', shawl=0x2f5a55),
}
OTHERS.update(COURT)
LADIES = ('woman', 'maid', 'consort')


def ribbon(name, pts, wide, face_, folds=5, deep=.010, n=10):
    """一条布带：沿曲线走，横向带几道褶。face_ 是每个点上带子朝外的方向。"""
    line, w = curve(pts, wide, n)
    out = np.stack([np.interp(np.linspace(0, 1, len(line)), np.linspace(0, 1, len(face_)), np.array(face_, float)[:, i]) for i in range(3)], 1)
    way = np.gradient(line, axis=0)
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    side = np.cross(way, out)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    out = np.cross(side, way)
    m = 25
    u = np.linspace(-1, 1, m)
    t = np.linspace(0, 1, len(line))[:, None]
    lift = np.sin(u * folds * 2.2 + np.sin(t * 9) * .8) * deep * (.6 + .4 * np.sin(t * 13 + u * 2))
    v = line[:, None] + side[:, None] * (w[:, None] * u * 1.)[:, :, None] + out[:, None] * lift[:, :, None]
    faces = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(len(line) - 1) for j in range(m - 1)]
    return make(name, v.reshape(-1, 3), faces)


def shawl(rgb):
    """唐：搭在两臂上的披帛。"""
    half = [(.0, .160, 1.215), (.10, .152, 1.230), (.195, .100, 1.225), (.262, .040, 1.12), (.285, -.045, 1.02), (.272, -.120, .955), (.275, -.135, .84), (.282, -.130, .62), (.276, -.122, .42), (.270, -.128, .28)]
    out = [(0, 1, .1), (.3, 1, .1), (.8, .7, .1), (1, .3, .1), (1, -.2, .2), (.6, -.8, .2), (.5, -.9, 0), (.4, -.9, 0), (.4, -.9, 0), (.4, -.9, 0)]
    wide = [.105, .100, .080, .062, .052, .050, .052, .058, .062, .064]
    pts = [(-x, y, z) for x, y, z in half[:0:-1]] + half
    face_ = [(-x, y, z) for x, y, z in out[:0:-1]] + out
    ob = ribbon('shawl', pts, wide[:0:-1] + wide, face_, 6, .011)
    p = points(ob)
    k = 1 + .10 * noise(p, 30, 1) + .05 * noise(p, 300, 2)
    c = np.ones((len(p), 4))
    c[:, :3] = np.outer(k, rgb)
    c[:, 3] = 0
    return colour(ob, c)


def shift(ob):
    return place(ob, points(ob) + HEAD)


def props(look):
    out = []
    if look.get('yoke'):  # 一根扁担、两个筐
        c = Clay((-.16, -1.24, .22), (.44, 1.24, 1.52), .0078)
        ys = np.linspace(-1.02, 1.02, 13)
        c.join(c.path([(.135, y, 1.462 - .055 * (y / 1.02) ** 2) for y in ys], [.020 + .008 * (1 - abs(y)) for y in ys], (1.3, 1, .7)))
        for m in (1, -1):
            y0 = m * .94
            r = np.sqrt((c.x - .135) ** 2 + (c.y - y0) ** 2)
            wide = .165 + (c.z - .26) * .26
            wall = np.abs(r - wide) - .012
            c.join(np.maximum(np.maximum(wall, c.z - .56), .27 - c.z))
            c.join(np.maximum(r - wide, np.abs(c.z - .28) - .012))
            c.join(np.sqrt((r - .243) ** 2 + (c.z - .56) ** 2) - .016, .008)
            for a in range(4):
                d = a * math.pi / 2 + .78
                c.join(c.rod((.135 + math.cos(d) * .235, y0 + math.sin(d) * .235, .56), (.135, y0, 1.405), .0085))
            rnd = np.random.RandomState(5 + m)
            for _ in range(16):
                a, q = rnd.uniform(0, 6.28), rnd.uniform(0, .15)
                c.join(c.egg((.135 + math.cos(a) * q, y0 + math.sin(a) * q, .55 + rnd.uniform(-.02, .045)), (.052, .052, .044)), .004)

        def ink(p, n):
            k = 1 + .2 * noise(p, 40, 1) + .15 * noise(p, 130, 2)
            rgb = np.outer(k, hexed(0x6b4d2e))
            low = p[:, 2] < .585
            y = np.where(p[:, 1] > 0, .94, -.94)
            r = np.hypot(p[:, 0] - .135, p[:, 1] - y)
            weave = np.sin(p[:, 2] * 330) * np.sin(np.arctan2(p[:, 0] - .135, p[:, 1] - y) * 46)
            rgb[low] = np.outer(k[low] * (.8 + .35 * weave[low]), hexed(0xa07d47))
            fruit = (p[:, 2] > .50) & (p[:, 2] < .66) & (r < .20)
            rgb[fruit] = np.where((p[fruit, 1] > 0)[:, None], hexed(0x6f8a45), hexed(0xc9792c)) * k[fruit][:, None]
            rope = (p[:, 2] > .66) & (p[:, 2] < 1.385)
            rgb[rope] = hexed(0x8a734c)
            return rgb, np.zeros(len(p))
        out.append((sculpt(c, 'yoke', ink, 1), 1, 1100))
    if look.get('beads'):
        c = Clay((-.15, -.22, 1.05), (.15, .14, 1.52), .0022)
        for a in np.linspace(0, 2 * math.pi, 45)[:-1]:
            x, z = math.sin(a) * .092, 1.31 - math.cos(a) * .175
            y = -.128 + .10 * float(st(z, 1.33, 1.49)) ** 1.2 * 1.35
            c.join(c.ball((x, y, z), .0098))
        out.append((sculpt(c, 'beads', plain(hexed(0x3f2517), vary=.3), 0), 1, 500))
    if look.get('staff'):
        c = Clay((.17, -.29, 0), (.31, -.17, 1.34), .0034)
        c.join(c.path([(.232, -.235, .0), (.238, -.232, .4), (.228, -.236, .8), (.236, -.234, 1.20), (.246, -.236, 1.31)], [.0125, .013, .0135, .015, .020], k=.01))
        c.d = c.d + .0018 * np.sin(c.z * 45)
        out.append((sculpt(c, 'staff', plain(hexed(0x6b4d2e), vary=.3, streak=(1, 1, .08), scale=120), 1), 4, 160))
    if look.get('hoe'):  # 锄头：竖着扶在手里，锄板朝前
        HX, HY = .188, -.152
        c = Clay((.13, -.44, 0), (.26, -.10, 1.72), .0036)
        c.join(c.rod((HX, HY, .01), (HX, HY, 1.62), .0140, .0125))
        c.join(c.path([(HX, HY + .006, 1.60), (HX, HY - .060, 1.615), (HX, HY - .120, 1.585)], [.017, .010, .009], (1.2, 1, 1), .004, 8), .004)
        c.join(np.maximum(np.abs((c.y - HY + .175) * .42 + (c.z - 1.545) * -.91 + .000) - .0045, np.maximum(np.abs(c.x - HX) - .050, np.maximum(HY - .255 - c.y, c.y - HY + .110))), .003)

        def ink(p, n):
            k = 1 + .3 * noise(p * np.array([1, 1, .06]), 130, 2)
            rgb = np.outer(k, hexed(0x7a5a36))
            iron = p[:, 1] < HY - .020
            rgb[iron] = np.outer(k[iron], np.array([.20, .19, .18]))
            rgb[p[:, 1] < HY - .238] = np.array([.42, .42, .42])
            return rgb, np.zeros(len(p))
        out.append((sculpt(c, 'hoe', ink, 0), 4, 220))
    if look.get('tablet'):  # 笏板：竖着握在左手里
        c = Clay((.08, -.38, .94), (.24, -.22, 1.46), .0022)
        turn = c.path([(.158, -.292, .975), (.156, -.300, 1.18), (.152, -.318, 1.41)], [.017, .019, .022], (1, .18, 1), .003, 16)
        c.join(turn)
        out.append((sculpt(c, 'tablet', plain(hexed(0xe2d6b8), vary=.08), 1), 4, 60))
    if look.get('tray'):  # 食盒：双手捧着
        c = Clay((-.21, -.44, .98), (.21, -.17, 1.22), .0026)
        c.join(c.box((0, -.302, 1.075), (.150, .098, .052), .010))
        c.d = np.minimum(np.maximum(c.d, -(np.abs(c.z - 1.085) - .0022)), c.box((0, -.302, 1.08), (.146, .094, .05), .008))
        c.join(c.box((0, -.302, 1.134), (.142, .090, .012), .010), .004)
        c.join(c.ball((0, -.302, 1.152), .011), .003)
        lacquer = hexed(look['tray'])

        def coat_(p, n):
            k = 1 + .12 * noise(p, 40, 1)
            rgb = np.outer(k, lacquer)
            rgb[(np.abs(p[:, 2] - 1.112) < .004) | (np.abs(p[:, 2] - 1.032) < .004)] = GOLD
            top = (p[:, 2] > 1.138) & (np.sin(p[:, 0] * 130) * np.sin(p[:, 1] * 130) > .5)
            rgb[top] = GOLD * .8
            return rgb, np.zeros(len(p))
        out.append((sculpt(c, 'tray', coat_, 1), 1, 260))
    if look.get('whisk'):  # 拂尘：柄握在手里，白尾搭在左臂上
        c = Clay((-.22, -.36, .74), (.36, -.06, 1.34), .0030)
        c.join(c.path([(-.185, -.285, .985), (-.02, -.285, 1.10), (.165, -.232, 1.235)], [.0085, .0085, .0095]))
        c.join(c.path([(.165, -.232, 1.235), (.232, -.200, 1.235), (.272, -.175, 1.12), (.282, -.172, .96), (.280, -.170, .80)], [.016, .026, .030, .027, .012], (1, .75, 1), .006, 14), .006)

        def hair_(p, n):
            k = 1 + .22 * noise(p * np.array([1, 1, .08]), 260, 2)
            rgb = np.outer(k, A(.74, .70, .62))
            stick = (p[:, 0] < .158)
            rgb[stick] = np.outer(k[stick], hexed(0x4a2a1c))
            rgb[(np.abs(p[:, 0] - .160) < .009)] = GOLD
            return rgb, np.zeros(len(p))
        out.append((sculpt(c, 'whisk', hair_, 1), 1, 260))
    if look.get('spear'):
        c = Clay((.21, -.13, 0), (.31, -.03, 2.55), .0040)
        c.join(c.rod((.262, -.080, .01), (.262, -.080, 2.22), .0145, .013))
        c.join(np.maximum(c.box((.262, -.080, 2.34), (.026, .0075, .16), .003, rot('y', 0)), (np.abs(c.x - .262) - (2.50 - c.z) * .16)), .004)
        c.join(c.rod((.262, -.080, 2.14), (.262, -.080, 2.24), .018, .015), .004)
        c.join(c.path([(.262, -.080, 2.16), (.262, -.080, 2.02)], [.020, .036], k=.01) + .003 * np.sin(np.arctan2(c.x - .262, c.y + .08) * 9), .004)

        def ink(p, n):
            k = 1 + .3 * noise(p * np.array([1, 1, .06]), 130, 2)
            rgb = np.outer(k, hexed(0x5b3b28))
            rgb[p[:, 2] > 2.17] = np.outer(k[p[:, 2] > 2.17], np.array([.42, .42, .43]))
            tassel = (p[:, 2] > 1.99) & (p[:, 2] < 2.165) & (np.hypot(p[:, 0] - .262, p[:, 1] + .08) > .0165)
            rgb[tassel] = hexed(0x8a2618)
            return rgb, np.zeros(len(p))
        out.append((sculpt(c, 'spear', ink, 0), 4, 200))
    return out


def kasaya():
    """袈裟：斜披左肩，绕过右腋下。"""
    c = Clay((-.31, -.27, .30), (.31, .27, 1.47), .0042)
    a, b, yc = profile(c.z, CUTS['loose'])
    y = c.y - yc
    th = np.arctan2(c.x / a, -y / b)
    shell = np.abs((np.sqrt((c.x / a) ** 2 + (y / b) ** 2) - 1.13 - .025 * np.sin(th * 7 + c.z * 14 + np.sin(c.z * 9))) * np.minimum(a, b)) - .0055
    edge = c.z - (1.27 + c.x * 1.25)
    low = (.42 + .10 * np.sin(th + .6)) - c.z
    c.join(np.maximum(np.maximum(shell, edge), low), .004)

    def ink(p, n):
        th = np.arctan2(p[:, 0], -p[:, 1])
        k = 1 + .14 * noise(p, 25, 1) + .06 * noise(p, 240, 2)
        rgb = np.outer(k, hexed(0x7a3320))
        seam = (np.abs(((p[:, 2] - p[:, 0] * .15) / .17) % 1 - .5) > .46) | (np.abs((th / .52) % 1 - .5) > .45)
        rgb[seam] *= np.array([.55, .52, .5])
        rgb[(p[:, 2] - (1.27 + p[:, 0] * 1.25)) > -.03] = np.outer(k[(p[:, 2] - (1.27 + p[:, 0] * 1.25)) > -.03], hexed(0xa87a36))
        return rgb, np.zeros(len(p))
    return sculpt(c, 'kasaya', ink, 1)


# 几种行人各用哪张脸（heads.py）
FACE_OF = {'porter': 'porter', 'farmer': 'porter', 'monk': 'monk', 'elder': 'elder', 'guard-han': 'guard', 'guard-tang': 'guard', 'guard-ming': 'guard'}


SLIM = {True: (.80, .90), False: (.91, .95)}
HAT = 1.0  # 帽子照新的头大小放


def shrink(ob, female=False):
    return place(ob, (points(ob) - HEAD) * HAT + HEAD + A(0, .004, .006))


def build(name):
    """返回一组零件：(细网格, 主要跟哪根骨头, 减到多少面, 哪一份)。身子和头分开，头由 heads.py 另做。"""
    kind, _, dress = name.partition('-')
    look = dict({'man': MEN, 'woman': WOMEN}[kind][dress] if kind in ('man', 'woman') else OTHERS[name])
    f = kind in LADIES
    parts = []
    if look.get('hat'):
        hat = shrink(headgear(look['hat']))
        if kind in ('official', 'eunuch'):  # 照后来放大的头做
            place(hat, (points(hat) - HEAD) * 1.06 + HEAD)
        parts.append((hat, 2, 900 if name in COURT else 620, 'hat'))
    say('头、帽子')
    coat = robe(look, f)
    p_ = points(coat)  # 领口上头那一圈毛边剪掉，由领子盖住
    if look['collar'] != 'round':
        prune(coat, (p_[:, 2] > 1.432) & (np.hypot(p_[:, 0], p_[:, 1] - .02) < .088))
    elif name in COURT:  # 圆领也一样，沿着领圈剪齐
        prune(coat, (p_[:, 2] > 1.448 + (p_[:, 1] - .018) * .35) & (np.hypot(p_[:, 0], p_[:, 1] - .02) < .092))
    parts.append((coat, 'robe', 2700))
    parts.append((edges(look, coat), 0 if look.get('belt', 1.02) < 1.1 else 1, 700))
    parts.append((collar(look, coat, f), 1 if look['collar'] != 'open' else 'robe', 620))
    if look.get('armor'):
        parts.append((armor(look), 'robe', 900))
    parts = [q for q in parts if q[0]]
    if look['collar'] != 'round':  # 领口里露出的中衣
        c = Clay((-.12, -.12, 1.30), (.12, .13, 1.50), .003)
        a, b, yc = profile(c.z, CUTS[look['cut']])
        c.join(np.maximum(np.maximum((np.sqrt((c.x / a) ** 2 + ((c.y - yc) / b) ** 2) - .93) * np.minimum(a, b), c.z - 1.468), 1.31 - c.z))
        inner = sculpt(c, 'inner', plain(WHITE, vary=.1), 1)
        from mathutils import Vector
        skin_ = surface(inner)

        def on_in(x, z):
            hit = skin_.ray_cast(Vector((x, -.6, z)), Vector((0, 1, 0)))
            return hit[0][1] if hit[0] else -.07
        for s in (-1, 1):  # 中衣的领子，露出窄窄一道白边
            mids = [(s * .046 + (-s * .012 - s * .046) * t, 1.420 + (1.352 - 1.420) * t) for t in np.linspace(.15, 1, 8)]
            parts.append((neckband(s, mids, on_in, .060, .026, weave(WHITE * 1.08, .80), skin_, .0025 if s < 0 else .0045), 1, 160))
        parts.append((inner, 1, 120))
    say('衣服')
    bones = WIDE if look['sleeve'] > .1 else NARROW
    w, e = np.array(bones[2]), np.array(bones[1])
    way = (w - e) / np.linalg.norm(w - e)
    at = w + way * .008 + (A(0, 0, .004) if look['sleeve'] > .1 else 0)
    # 手里竖着握东西的：手指朝前，攥起来；拂尘的柄在右手里
    left = hand(at, A(-.06, -1, -.22), 1.5, f) if look.get('hoe') or look.get('tablet') else hand(at, way + A(-.10, 0, -.1), .75 if look.get('spear') or look.get('staff') else .5, f)
    twin = hand(at, way + A(-.10, 0, -.1), 1.35 if look.get('whisk') else .5, f)
    right = mirror(twin)
    drop(twin)
    parts += [(left, 4, 420), (right, 6, 420)]
    g = leg(look, f)
    if look['hem'] < .06:  # 裙子拖到地的，脚收小一点，别从裙摆里戳出来
        p = points(g)
        k = .74 + .26 * st(p[:, 2], .10, .24)
        p[:, 0] = .092 + (p[:, 0] - .098) * k
        p[:, 1] = .012 + (p[:, 1] - .018) * k
        place(g, p)
    parts += [(g, 'legL', 330), (mirror(g), 'legR', 330)]
    if look.get('shawl'):
        parts.append((shawl(hexed(look['shawl'])), 1, 320))
    if look.get('kasaya'):
        parts.append((kasaya(), 'robe', 420))
    parts += props(look)
    for item in parts:  # 肩身收窄些，和真人的头配得上；胳膊、手跟着往里
        if item[1] != 2:
            place(item[0], points(item[0]) * A(*SLIM[f], 1))
    say('手脚、配件')
    return look, parts


def weigh(ob, how, look):
    """每个点跟哪两根骨头、各占多少。"""
    p = points(ob)
    n = len(p)
    bone, load = np.zeros((n, 4)), np.zeros((n, 4))

    def two(a, b, k):
        bone[:, 0], bone[:, 1], load[:, 0], load[:, 1] = a, b, 1 - k, k
    if how == 'mane':  # 长发：下半截跟着背走
        two(2, 1, st(-p[:, 2], .10, .26))
    elif isinstance(how, int):
        two(how, how, np.zeros(n))
        if how == 2:
            z = p[:, 2] if p[:, 2].max() > 1 else p[:, 2] + HEAD[2]
            k = st(-z, -1.475, -1.42)
            two(2, 1, k)
    elif how in ('legL', 'legR'):
        i = 7 if how == 'legL' else 9
        two(i, i + 1, st(-p[:, 2], -.54, -.40))
    else:
        belt = min(look.get('belt', 1.02), 1.0)
        down = st(-p[:, 2], -(belt - .04), -(belt - .42))
        side = st(p[:, 0], -.10, .10)
        up = st(p[:, 2], .98, 1.12)
        bone[:] = [0, 7, 9, 1]
        load[:, 1], load[:, 2] = down * side, down * (1 - side)
        load[:, 3] = up
        load[:, 0] = np.clip(1 - down - up, 0, 1)
        if how == 'robe':
            s, e, w = (np.array(v) for v in (WIDE if look['sleeve'] > .1 else NARROW))
            q = p.copy()
            q[:, 0] = np.abs(q[:, 0])
            t = (q - s) @ (e - s) / ((e - s) @ (e - s))
            inner = s[0] + (e[0] - s[0]) * np.clip(t, 0, 1) - .066
            arm = st(t, -.12, .30) * st(q[:, 0], inner - .012, inner + .012)
            if look['sleeve'] > .1:
                arm = np.maximum(arm, st(-q[:, 1], .165, .20) * (q[:, 2] > e[2] - look['sleeve'] - .1) * st(q[:, 0], .10, .13))
                fore = st(-q[:, 1], .0, .07) * st(-q[:, 2], -1.22, -1.14)
            else:
                fore = st((q - e) @ (w - e) / ((w - e) @ (w - e)), -.12, .16)
            for side_, i in ((1, 3), (-1, 5)):
                on = (arm > .5) & (np.sign(p[:, 0]) == side_)
                bone[on] = [i, i + 1, 1, 1]
                load[on] = np.stack([(1 - fore) * arm, fore * arm, 1 - arm, arm * 0], 1)[on]
    load /= load.sum(1, keepdims=True)
    whole = np.round(load * 255)
    whole[:, 0] += 255 - whole.sum(1)
    return bone.astype('u1'), whole.astype('u1')


def pose_down(parts):
    """给渲染图用：什么都不动。"""


def main(name, opt):
    clean()
    if opt.get('cloth'):
        kind, _, d = name.partition('-')
        look = {'man': MEN, 'woman': WOMEN}[kind][d] if kind in ('man', 'woman') else OTHERS[name]
        sew(look, kind in LADIES, CUTS[look['cut']], profile, WIDE if look['sleeve'] > .1 else NARROW)
        return
    if not opt.get('look'):
        look, parts = build(name)
        pack(name, 'people', parts, look, 1024)
        return
    look, parts = build(name)
    who = opt.get('head', FACE_OF.get(name, 'scholar' if name.startswith(('man', 'official')) else 'noble' if name.startswith('eunuch') else 'girl' if name.startswith('maid') else 'lady'))
    import heads
    if opt.get('hat') == '0':
        for q in [q for q in parts if q[-1] == 'hat']:
            drop(q[0])
            parts.remove(q)
    f = who in heads.WOMEN
    hatted = any(q[-1] == 'hat' for q in parts)
    for ob in heads.stage(who, A(0, 0, 0), gear_=not hatted):
        place(ob, points(ob) * heads.SIZE_[f] + heads.EYE_AT)
    for q in parts:  # 主角的头后来放大了一点，帽子跟着放；网页里 walk-people.ts 载入时也这么放
        if q[-1] == 'hat' and name.startswith('man'):
            place(q[0], (points(q[0]) - HEAD) * 1.06 + HEAD)
    dyed = hexed(int(opt.get('dye', '6f7f70'), 16)) * 1.25
    for q in parts:
        ob = q[0]
        c = colours(ob).copy()
        c[:, :3] *= 1 - st(c[:, 3:], .68, .92) * (1 - dyed)
        colour(ob, np.concatenate([c[:, :3], np.ones((len(c), 1))], 1), 'Show')
        dress(ob, paint('Show', .82))
    plane = make('floor', [(-4, -4, 0), (4, -4, 0), (4, 4, 0), (-4, 4, 0)], [(0, 1, 2, 3)])
    dress(colour(plane, (.34, .27, .20)), paint('Col', .82))
    shots = {'a': ((1.25, -4.4, 1.35), (0, 0, .87), (620, 980), 76), 'f': ((.16, -1.6, 1.55), (0, 0, 1.42), (800, 900), 70), 'b': ((-2.2, 4.0, 1.5), (0, 0, .87), (620, 980), 76), 'p': ((.40, -2.0, 1.585), (0, 0, 1.53), (600, 800), 128), 't': ((.45, -1.55, 1.25), (0, 0, 1.10), (800, 1000), 48)}
    for key in opt['look']:
        eye, at, size, lens = shots[key]
        globals()['look'](WORK / (f'hero-{who}.png' if key == 'p' else f'{name}-{key}.jpg'), eye, at, size, lens, 40 if key == 'p' else 20, (52, 0, 26), 'Standard', 2.3, .55, clear=key == 'p')
        say('图', f'{name}-{key}.jpg')


def pack(name, folder, parts, look, size):
    """算暗部、减面、展开、烘贴图、写零件库。parts 第四项是哪一份：body、hat、gear。"""
    import bpy
    scene = bpy.context.scene
    highs = [p[0] for p in parts]
    for ob in highs:
        ob.data.color_attributes.new('Shade', 'FLOAT_COLOR', 'POINT')
        ob.data.color_attributes.active_color = ob.data.color_attributes['Shade']
        ob.data.color_attributes.render_color_index = ob.data.color_attributes.active_color_index
        dress(ob, paint('Col'))
    scene.cycles.samples = 16
    if not scene.world:
        scene.world = bpy.data.worlds.new('w')
    scene.world.light_settings.distance = .35
    scene.render.bake.target = 'VERTEX_COLORS'
    scene.render.bake.use_selected_to_active = False
    for ob in highs:
        only(ob)
        bpy.ops.object.bake(type='AO')
    scene.render.bake.target = 'IMAGE_TEXTURES'
    say('暗部')
    lows, weights, groups = [], [], []
    for i, q in enumerate(parts):
        ob, how, faces = q[:3]
        shade = colours(ob, 'Shade')[:, :1]
        c = colours(ob).copy()
        c[:, :3] *= .32 + .68 * np.clip(shade, 0, 1) ** .9
        colour(ob, c)
        low = copy(ob, f'low{i}')
        if 'rest' in low.data.attributes:
            low.data.attributes.remove(low.data.attributes['rest'])
        for at in [x.name for x in low.data.color_attributes]:
            low.data.color_attributes.remove(low.data.color_attributes[at])
        thin(low, faces)
        lows.append(low)
        weights.append(weigh(low, how, look))
        groups.append(q[3] if len(q) > 3 else 'body')
    for i, ob in enumerate(highs):  # 烘焙时各件挪开，免得烘到别的件上
        place(ob, points(ob) + A(i * 3., 0, 0))
        place(lows[i], points(lows[i]) + A(i * 3., 0, 0))
    counts = [len(o.data.vertices) for o in lows]
    first = np.cumsum([0] + counts)
    for ob, at, n in zip(lows, first, counts):  # 合到一起时点的先后会变，先编上号
        ob.data.attributes.new('tag', 'INT', 'POINT').data.foreach_set('value', np.arange(at, at + n, dtype='i4'))
    low = fuse('low', lows)
    tag = np.empty(len(low.data.vertices), 'i4')
    low.data.attributes['tag'].data.foreach_get('value', tag)
    assert sorted(tag) == list(range(sum(counts)))
    which = np.repeat(np.arange(len(counts)), counts)[tag]
    bone, load = np.concatenate([w[0] for w in weights])[tag], np.concatenate([w[1] for w in weights])[tag]
    x = lambda mid: mid[:, 0] - np.round(mid[:, 0] / 3.) * 3.
    unfold(low, 60, .004)
    say('展开', sum(len(p.vertices) - 2 for p in low.data.polygons), '面')
    out = bake(highs, low, size, .012, 1, 'x', ('color', 'mask', 'normal'))
    say('烘焙')
    p = points(low)
    p[:, 0] -= which * 3.
    place(low, p)
    where = OUT / folder
    where.mkdir(parents=True, exist_ok=True)
    picture(out['color'], where / f'{name}_c.webp', True, 80)
    n = out['normal'].copy()
    n[..., 2] = out['mask'][..., 0]
    picture(n, where / f'{name}_n.webp', False, 82)
    made = {}
    for g in dict.fromkeys(groups):
        mine = np.isin(which, [i for i, k in enumerate(groups) if k == g])
        one = copy(low, g)
        prune(one, ~mine)
        made[g] = tris(one, None, (bone[mine], load[mine]))
        far = thin(copy(one, g + '~far'), {'body': 1300 if folder == 'people' else 700, 'hat': 260 if name in COURT else 180}.get(g, 90))
        a, q = p[mine], points(far)
        pick = np.array([np.argmin(((a - v) ** 2).sum(1)) for v in q])
        made[g + '~far'] = tris(far, None, (bone[mine][pick], load[mine][pick]))
    write(where / f'{name}.bin', made, {'arm': 'wide' if look.get('sleeve', 0) > .1 else 'narrow', 'slim': list(SLIM[name.split('-')[0] in LADIES])})


if __name__ == '__main__':
    opt = args()
    everyone = [f'man-{d}' for d in MEN] + [f'woman-{d}' for d in WOMEN] + list(OTHERS)
    names = everyone if opt.get('only', 'all') == 'all' else opt['only'].split(',')
    for one in names:
        say('——', one)
        main(one, opt)
