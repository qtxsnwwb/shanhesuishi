"""宫门前蹲坐的狮子：阔口、鼓眼、满头螺旋鬃毛、颈下挂铃。东边的踩球，西边的抚小狮。脸朝 -y，高约 1.9。
单看样子：Blender -b -P marks_lion.py -- 看"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import A, Clay  # noqa: E402
import numpy as np  # noqa: E402

MID = np.array((0, -.16, 1.42))  # 头的正中


def curl(c, p, n, r, ring=True):
    """一个螺髻：鼓起的一团，朝外一面刻一圈旋纹，当中留个小尖。"""
    n = n / np.linalg.norm(n)
    u = np.cross(n, (0, 0, 1.) if abs(n[2]) < .9 else (1., 0, 0))
    u /= np.linalg.norm(u)
    v = np.cross(n, u)
    c.join(c.ball(p, r), .006)
    if not ring:
        return
    line = [p + n * r * (.62 + .34 * t) + (u * math.cos(t * 8.4) + v * math.sin(t * 8.4)) * r * (.90 - .66 * t) for t in np.linspace(0, 1, 15)]
    c.cut(c.path(line, [r * .20] * 15), .003)


def paw(c, x, y, z, k=1.):
    c.join(c.egg((x, y, z), (.125 * k, .16 * k, .085 * k)), .03)
    for i in range(4):
        a = (i - 1.5) * .066 * k
        c.join(c.egg((x + a, y - .135 * k + abs(i - 1.5) * .016, z - .012), (.036 * k, .06 * k, .052 * k)), .006)
        c.join(c.path([(x + a, y - .185 * k, z - .01), (x + a, y - .215 * k, z - .045)], [.013, .006]), .003)


def cubbie(c, x, y, z):
    c.join(c.egg((x, y, z), (.09, .17, .08)), .02)
    c.join(c.ball((x + .01, y - .17, z + .05), .075), .02)
    c.join(c.egg((x + .01, y - .24, z + .035), (.045, .04, .035)), .01)
    for s in (1, -1):
        c.join(c.ball((x + s * .055, y - .15, z + .11), .026), .008)
        c.join(c.path([(x + s * .06, y - .06, z), (x + s * .09, y - .12, z - .07)], [.034, .026]), .012)


def lion_clay(cub=False):
    c = Clay((-.66, -.98, 0), (.66, .86, 2.02), .0125)
    # 身子：后臀坐实，胸脯挺起
    c.join(c.path([(0, .34, .36), (0, .20, .72), (0, -.04, 1.05)], [.33, .285, .285], fine=4))
    c.join(c.egg((0, -.24, .84), (.27, .20, .30)), .07)
    c.join(c.egg((0, -.18, 1.08), (.27, .25, .24)), .05)  # 脖子，免得下巴底下空着
    for s in (1, -1):
        c.join(c.egg((s * .31, .24, .36), (.19, .33, .31)), .035)  # 大腿
        c.join(c.path([(s * .38, .10, .15), (s * .41, -.12, .10)], [.11, .09]), .03)
        paw(c, s * .41, -.20, .085, .92)
        up = s > 0  # 一只前爪抬着
        end = (s * .29, -.56, .36) if up else (s * .25, -.50, .13)
        c.join(c.path([(s * .23, -.14, .96), (s * .28, -.34, .62), end], [.165, .125, .100], fine=4), .03)
        paw(c, end[0], end[1] - .05, end[2] - (.015 if up else .045))
        for i in range(3):  # 肘后的卷毛
            c.join(c.path([(s * .27, -.24 - i * .03, .80 - i * .11), (s * .285, -.14 - i * .03, .74 - i * .11), (s * .27, -.08 - i * .03, .77 - i * .11)], [.050, .046, .022], fine=3), .02)
    if cub:
        cubbie(c, .30, -.44, .12)
    else:
        c.join(c.ball((.29, -.62, .165), .165), .008)
        for a in range(3):  # 绣球上的带子
            t = a * 1.047
            ring = [(.29 + .163 * math.cos(q) * math.cos(t), -.62 + .163 * math.cos(q) * math.sin(t), .165 + .163 * math.sin(q)) for q in np.linspace(0, 6.284, 19)]
            c.join(c.path(ring, [.012] * 19), .003)
    # 头：阔脸，口鼻往前凸，嘴张着
    c.join(c.egg(tuple(MID), (.33, .30, .31)), .05)
    c.join(c.egg((0, -.42, 1.36), (.27, .22, .20)), .05)
    c.join(c.egg((0, -.56, 1.40), (.150, .17, .095)), .035)  # 鼻梁短宽
    for s in (1, -1):
        c.join(c.egg((s * .110, -.62, 1.325), (.130, .125, .080)), .014)  # 上唇两瓣
        c.join(c.egg((s * .245, -.40, 1.30), (.085, .12, .10)), .03)  # 腮
    c.join(c.egg((0, -.725, 1.415), (.105, .052, .055)), .014)  # 鼻头
    for s in (1, -1):
        c.join(c.egg((s * .080, -.705, 1.40), (.050, .045, .042)), .010)
        c.cut(c.egg((s * .050, -.770, 1.395), (.022, .030, .016)), .004)
    c.cut(c.egg((0, -.66, 1.222), (.190, .26, .058)), .010)  # 张开的嘴
    c.join(c.egg((0, -.50, 1.135), (.185, .215, .060)), .02)  # 下颌
    c.join(c.path([(0, -.40, 1.18), (0, -.56, 1.200), (0, -.66, 1.185)], [.070, .062, .040], (1, 1, .4), fine=3), .006)  # 舌头
    for s in (1, -1):
        c.join(c.path([(s * .115, -.655, 1.27), (s * .112, -.665, 1.200)], [.024, .009]), .003)  # 犬齿
        c.join(c.path([(s * .135, -.625, 1.15), (s * .130, -.640, 1.215)], [.020, .008]), .003)
        for i in range(3):
            c.join(c.box((s * (.020 + i * .030), -.700 + i * .006, 1.262), (.012, .012, .016), .003), .002)
        # 眼：眼窝先挖下去，眼珠鼓出来，外面一圈眼皮
        c.cut(c.egg((s * .150, -.575, 1.500), (.080, .075, .058)), .015)
        c.join(c.ball((s * .150, -.530, 1.500), .066), .004)
        c.cut(c.ball((s * .152, -.602, 1.496), .024), .003)
        lid = [(s * .148 + .078 * math.cos(q), -.548 - .016 * math.cos(q * 2), 1.500 + .062 * math.sin(q)) for q in np.linspace(0, 6.284, 15)]
        c.join(c.path(lid, [.019] * 15), .005)
        # 眉：粗重，外梢往上卷
        c.join(c.path([(s * .055, -.545, 1.590), (s * .150, -.545, 1.632), (s * .262, -.470, 1.605), (s * .305, -.425, 1.660), (s * .245, -.440, 1.690)], [.034, .044, .036, .026, .013], fine=4), .008)
        # 耳：叶子样，往两边耷拉
        c.join(c.path([(s * .290, -.330, 1.585), (s * .400, -.360, 1.600), (s * .480, -.380, 1.530)], [.060, .068, .020], (1, .7, 1), fine=3), .010)
        c.cut(c.path([(s * .340, -.400, 1.590), (s * .430, -.415, 1.565)], [.022, .014]), .006)
        for i in range(4):  # 腮下的胡须，一缕缕往后卷
            c.join(c.path([(s * (.17 + i * .035), -.46 + i * .055, 1.17 + i * .012), (s * (.21 + i * .045), -.45 + i * .06, 1.07 + i * .02), (s * (.255 + i * .04), -.41 + i * .06, 1.085 + i * .02)], [.034, .032, .012], fine=3), .005)
    for x in (-.075, 0, .075):  # 颏下三缕
        c.join(c.path([(x, -.55, 1.10), (x * 1.25, -.58, 1.01), (x * 1.6, -.55, .965)], [.036, .032, .010], fine=3), .005)
    # 满头螺髻：从脸周围一圈圈往后排
    for row, (deg, n, r) in enumerate(((60, 11, .082), (84, 13, .092), (109, 12, .096), (133, 10, .094), (157, 6, .092), (180, 1, .092))):
        t = math.radians(deg)
        for i in range(n):
            a = 2 * math.pi * (i + (row % 2) * .5) / n  # 0 在头顶
            if row < 2 and math.cos(a) < -.62:
                continue  # 正下方是下巴和铃铛
            d = np.array((math.sin(t) * math.sin(a), -math.cos(t), math.sin(t) * math.cos(a)))
            curl(c, MID + d * A(.355, .345, .345), d, r)
    # 后颈一排排接到背上：贴着身子的面摆，越往下越小
    for z, n, r0 in ((1.20, 8, .086), (1.10, 7, .088), (.985, 6, .082), (.875, 5, .074), (.775, 4, .064), (.685, 3, .052)):
        t = (z - .36) / .69  # 身子这一截的正中和粗细
        mid, wide = .27 - .30 * max(0, t) ** 1.25, .292
        for i in range(n):
            q = (i - (n - 1) / 2) * (r0 * 1.62 / wide)
            d = np.array((math.sin(q), math.cos(q), .25))
            curl(c, np.array((0, mid, z)) + d * A(wide, wide, 0), d, r0, False)
    # 颈带、铜铃、缨子
    band = [(.30 * math.sin(q), -.17 - .275 * math.cos(q), 1.02 - .10 * math.cos(q)) for q in np.linspace(-2., 2., 21)]
    c.join(c.path(band, [.030] * 21, (1, 1, 1.25)), .004)
    c.join(c.ball((0, -.475, .835), .075), .004)
    c.cut(c.box((0, -.55, .795), (.060, .05, .009), .002), .002)
    for s in (1, -1):
        c.join(c.ball((s * .175, -.415, .885), .042), .004)
        c.join(c.path([(s * .175, -.42, .85), (s * .185, -.425, .74)], [.022, .036]), .004)
    # 尾巴贴着背往上，一朵火焰
    c.join(c.path([(0, .58, .28), (0, .67, .55), (0, .60, .86), (0, .54, 1.02)], [.075, .085, .075, .022], fine=4), .03)
    for s in (1, -1):
        for z, w in ((.50, .17), (.70, .15)):
            c.join(c.path([(0, .62, z - .08), (s * w * .7, .62, z), (s * w, .60, z + .11), (s * w * .72, .60, z + .13)], [.055, .050, .034, .014], fine=3), .010)
    return c


if __name__ == '__main__':
    import bpy  # noqa: E402
    import kit  # noqa: E402
    import buildings_lib as B  # noqa: E402
    for ob in list(bpy.data.objects):
        if ob.type == 'MESH':
            bpy.data.objects.remove(ob)
    for i, cub in enumerate((False, True)):
        ob = B.carved(lion_clay(cub), 'lion', 9000, 1, 1, 45)
        ob.location.x = i * 1.7 - .85
        m = bpy.data.materials.get('bronze') or bpy.data.materials.new('bronze')
        m.use_nodes = True
        p = m.node_tree.nodes['Principled BSDF'].inputs
        p['Base Color'].default_value, p['Metallic'].default_value, p['Roughness'].default_value = (.32, .19, .08, 1), .6, .42
        kit.dress(ob, m)
    B.shoot('lion-a', (1.2, 1.5, 6.2), (0, .92, 0), (1200, 760), 50, 12)
    B.shoot('lion-b', (-5.6, 1.9, .4), (0, .92, 0), (900, 760), 50, 12)
    B.shoot('lion-c', (-2.2, 2.0, -5.8), (0, .92, 0), (1200, 760), 50, 12, sun=(52, 0, 212))
