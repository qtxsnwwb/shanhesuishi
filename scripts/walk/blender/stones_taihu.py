"""太湖石一套：独乐峰、单块的立石和卧石、叠山用的大块。
独乐峰照恭王府博物馆「全景恭王府」南、西、东三个机位和说明里的照片捏（https://pano.pgm.org.cn ，独乐峰），只看不存：
  北太湖石，高约 5 米。南面粗、几乎没有大洞，只在顶上和东边有几个小窝；北、东两面是一道道竖的宽沟；
  八成高处东边是个平肩，上头的石帽从西、南两边接上来，往东北探出，底下掏空，透一个小窗；北面脚下有个拱形的凹龛。
滴翠岩用什么石头：博物馆词条写「由北太湖石和青石等叠成」（https://www.pgm.org.cn/pgm/wfjd/201402/0de26d7a36e841c9a686e413e4aebdad.shtml）。
北太湖石敦实、满是蜂窝一样的小窝，大的透洞少；江南太湖石才瘦、漏、透。两样都有。具体每块什么模样是示意。
x 向东，y 向北，z 朝上，正面朝 -y；埋进土里的一截也做出来。"""
import math

import numpy as np

from stone_lib import Rock
from stone_pile import Pile, turned

A = np.array


def dule(step=.013):
    q = np.random.default_rng(5)
    r = Rock((-1.25, -1.15, -.50), (1.25, 1.20, 5.30), step, .055, .9, 3)
    # 身子：脚下收、往上放，两米处鼓出来，三米略收，肩上最宽；顶端是圆的，不截断
    r.column([(-.55, .04, .0, .62, .54, .0), (.0, .03, .0, .58, .50, .0), (.45, .00, .0, .53, .45, .0), (1.0, -.02, .01, .53, .43, .05), (1.5, .02, .0, .62, .49, .10), (2.1, .05, -.01, .71, .56, .16), (2.7, .01, -.02, .63, .50, .16), (3.2, -.03, -.02, .67, .50, .10), (3.6, .0, -.02, .73, .52, .04), (3.86, .03, -.03, .62, .44, .0), (4.0, .04, -.04, .34, .26, .0)], power=2.5)
    r.egg((.40, .06, 3.76), (.33, .36, .32), .16, rough=.04, seed=8)  # 东边的平肩，圆着收进去
    # 西边一根石脊、南边一片石壁，接到顶上的石帽
    r.tube([(-.42, .02, 2.9), (-.48, .02, 3.7), (-.42, .0, 4.15), (-.36, -.06, 4.46)], [.24, .27, .27, .22], .16)
    r.tube([(.08, -.24, 3.3), (.20, -.26, 3.90), (.12, -.22, 4.20)], [.26, .29, .26], .20)
    # 顶上是一道斜脊：西南最高，往东北一路斜下去，边上缺一块。收成尖顶像戴帽的人，收成圆头像身子，分两个尖又像猫耳朵
    r.tube([(-.30, -.26, 4.74), (-.12, -.08, 4.62), (.10, .14, 4.34), (.30, .34, 4.02)], [.21, .28, .33, .32], .16)
    r.tube([(-.38, .10, 4.36), (-.20, .30, 4.20)], [.22, .24], .14)
    r.egg((.14, .04, 4.14), (.36, .34, .26), .20, rough=.04, seed=4)
    r.egg((.44, -.44, 4.62), (.36, .30, .40), .08, True, rough=.07, seed=41)
    # 北半边从一米一到三米七是一整块平缓的石面，顶上是个平台；石帽从南墙上斜着压下来，几乎盖到平台边（照西侧、东侧两个机位和说明里的照片）
    r.egg((-.04, .20, 2.46), (.62, .52, 1.34), .16, rough=.07, seed=31, power=4.)
    r.egg((-.03, .10, 3.98), (.46, .44, .40), .16, rough=.10, seed=32, power=3.4)
    r.egg((.44, 1.22, 5.10), (.90, .60, .74), .10, True, rough=.07, seed=33)
    r.egg((-.72, .62, 4.98), (.42, .52, .52), .08, True, rough=.05, seed=37)
    # 平台和石帽之间一道斜缝，只在西边开口，不打通：两边一透亮，侧面看就像有眼有嘴的头。北边再垫一块石肉，石帽和身子连成一气，没有「脖子」。西北边在石面上往下掏出一大片斜窝，东边也有一截
    r.egg((.04, .36, 3.74), (.58, .44, .62), .20, rough=.08, seed=38, power=3.)
    r.tube([(-.34, .44, 3.88), (-.56, .50, 3.84), (-.95, .62, 3.74)], [.03, .08, .10], .05, True)
    r.tube([(-.62, .36, 3.90), (-.66, .36, 3.50), (-.66, .38, 3.04), (-.64, .46, 2.60)], [.15, .24, .19, .05], .09, True)
    r.tube([(.84, .30, 3.86), (.84, .36, 3.50), (.78, .46, 3.10)], [.04, .11, .04], .08, True)
    # 一米一底下收进去，像檐；檐下是拱形的凹龛和一道浅的
    r.egg((.05, .98, .30), (.95, .44, .80), .06, True, rough=.05, seed=36, power=2.8)
    r.tube([(-.16, .60, -.6), (-.17, .50, .45), (-.10, .50, 1.00)], [.22, .20, .10], .05, True, flat=(1, .9, 1))
    r.tube([(.30, .56, -.5), (.32, .50, .40), (.26, .54, .82)], [.10, .09, .03], .05, True)
    # 北、东、西三面是大块的平缓石面，只有几道浅长的沟，歪着走；不要一排竖褶
    for pts, w in ((((.20, .72, 3.05), (.34, .66, 2.30), (.16, .74, 1.55)), .10), (((.80, .22, 3.25), (.72, .02, 2.60), (.82, -.16, 1.70)), .11), (((-.74, .30, 2.70), (-.78, .10, 2.00), (-.70, -.10, 1.30)), .10)):
        r.tube(pts, [w * .4, w, w * .4], .12, True)
    for c, s in (((.90, .10, 2.30), (.16, .24, .40)), ((-.90, .20, 1.80), (.16, .26, .42)), ((.98, .40, 1.50), (.28, .30, .22)), ((-.16, 1.02, 2.30), (.36, .24, .50))):
        r.egg(c, s, .14, True, rough=.03, seed=int(abs(c[0]) * 90))
    # 南面：几道深而宽的大沟，斜着错开，把面分成大小悬殊的几块鼓肉
    for pts, w in ((((-.86, -.34, 3.30), (-.36, -.62, 2.78), (.10, -.66, 2.50), (.74, -.46, 2.16)), .17), (((-.20, -.72, 3.72), (-.14, -.62, 3.20), (-.30, -.64, 2.60)), .13), (((-.76, -.36, 2.05), (-.34, -.60, 1.66), (-.12, -.58, 1.18), (.16, -.60, .80), (.44, -.52, .30)), .15), (((.70, -.44, 1.75), (.40, -.58, 1.42), (.20, -.62, 1.12)), .11), (((.44, -.60, 3.62), (.40, -.60, 3.10)), .10)):
        r.tube(pts, [w * .4] + [w] * (len(pts) - 2) + [w * .45], .13, True)
    for c, s in (((-.44, -.36, 2.72), .24), ((.44, -.36, 2.55), .22), ((.05, -.42, 3.28), .20), ((.46, -.30, 1.05), .17), ((-.44, -.28, 1.50), .17), ((-.26, -.30, .46), .27), ((.42, -.26, .10), .17), ((.02, -.40, 2.25), .18), ((-.5, .3, 1.8), .22), ((.45, .33, 2.2), .22)):
        r.egg(c, (s, s * .75, s * 1.6), .13, rough=.03, seed=int(s * 100))
    # 凹窝：大小悬殊、不圆，连成串
    for c, s, deep in (((-.46, -.36, 4.62), .085, 1), ((.38, -.46, 4.20), .06, 1), ((.70, -.22, 3.25), .14, .8), ((-.72, -.32, 3.90), .06, 1), ((-.77, -.10, 3.42), .07, 1), ((.68, -.30, 2.45), .09, .7), ((.1, .62, 1.62), .10, .7), ((.14, -.66, 3.06), .17, .8), ((-.52, -.54, 2.36), .06, 1), ((.40, -.62, 2.60), .055, 1), ((-.02, -.60, 1.86), .21, .6), ((-.05, -.54, .58), .09, .9), ((-.46, -.56, 3.62), .10, .7), ((.52, -.46, .95), .07, .8)):
        r.egg(c, (s, s * 1.2 * deep, s * 1.45), s * .55, True, rough=s * .25, seed=int(s * 1000))
    # 细沟：南面顺着石头竖着走；北半边歪着、散着，不成一排排的褶子
    plain = r.d.copy()
    r.carve(.060, .42, 2.6, 11)
    r.carve(.026, .17, 3., 14, power=.8)
    front, r.d = r.d, plain
    r.carve(.050, .46, 1.25, 11)
    r.carve(.020, .19, 1.3, 14, power=.8)
    back = np.clip((r.low[1] + np.arange(r.d.shape[1]) * step + .12) / .24, 0, 1).astype('f4')[None, :, None]
    r.d = np.ascontiguousarray(front * (1 - back) + r.d * back)
    r.pits(q, 70, .030, .120, .30, .7, .1, 7)
    r.pits(q, 90, .014, .040, .36, .55, .1, 7)
    r.grain(((.020, .24), (.011, .085), (.005, .030)), 21)
    r.floor(-.48)
    return r, 7000  # 全园只有一块，大沟大窝都留在形体上，边上圆润


def weather(r, q, seed, big=.42, deep=.13, tall=1.7, pits=90, furrow=.030, wells=40):
    """太湖石的皮：波浪长年冲出来的一个个凹面，大的里头套中的、中的里头套小的，凹面相接处留一道磨圆的棱；再加圆窝、竖沟、小窝、麻点。"""
    r.scoop(big, deep, seed, tall, .70, .85, .32)
    r.pits(q, wells, big * .12, big * .40, .46, .36, .0, 0)
    r.carve(furrow, .30, 3.2, seed + 6)
    r.soften(.024)
    r.scoop(big * .42, deep * .46, seed + 5, tall * .9, .66, .85, .3)
    r.soften(.012)
    r.scoop(big * .17, deep * .085, seed + 9, 1.4, .6, .7)
    r.pits(q, pits, .010, .040, .45, .45, .0, 9)
    r.grain(((.003, .06), (.002, .026)), seed + 11)


def drill(r, holes, seed, reach=.9, k=.06, bow=.07):
    """透洞：[(x, z, 半径, 竖着拉长多少, 斜多少)]；一块石头上大小至少差一倍，不并排、不对称。"""
    for i, (x, z, s, long, lean) in enumerate(holes):
        r.bore((x - lean, -reach, z - lean * .6), (x + lean, reach, z + lean * .5), s, k, 1.7, (1, 1, long), bow, seed + i)


def tall(step=.011):
    """太湖立甲：高两米六，上头大、往左边探出去，右边一路直着上去；脚下分成两股，中间漏空。
    规矩：不收腰、左右不对称、不顶着一个圆头——不然远看像个人。最细的地方不小于最宽处的六成，洞大小至少差一倍。"""
    q = np.random.default_rng(17)
    r = Rock((-1.35, -.95, -.32), (1.25, 1.05, 3.0), step, .07, .55, 31)
    r.plate(((-.70, -.5), (-.86, .15), (-.74, .60), (-.78, 1.05), (-.94, 1.45), (-1.10, 1.80), (-.98, 2.12), (-.62, 2.20), (-.38, 2.06), (-.14, 2.34), (.10, 2.66), (.38, 2.72), (.56, 2.40), (.54, 2.0), (.74, 1.72), (.70, 1.3), (.84, .9), (.88, .4), (.86, -.5)),
            ((-.4, .56, .0), (.4, .48, .02), (1.0, .42, -.08), (1.7, .44, .08), (2.2, .34, -.06), (2.8, .22, -.22)), edge=.30, rough=.05, seed=17)
    # 侧面从脚下另起一道矮脊，侧看是一高一矮两座峰：不然薄薄一片从侧后看，像个披斗篷的人
    r.tube([(-.40, .36, -.5), (-.46, .56, .45), (-.30, .62, 1.05), (-.12, .54, 1.58)], [.36, .32, .25, .12], .10, flat=(1.25, .9, 1))
    r.egg((.30, -.62, 1.62), (.50, .28, .36), .12, True, rough=.05, seed=10)
    drill(r, ((-.62, 1.74, .085, 1.3, .06), (.16, 1.52, .125, 1.6, -.08), (.32, 2.32, .040, 1.5, .03), (-.22, .86, .050, 1.5, .05)), 170)
    weather(r, q, 31)
    r.floor(-.30)
    return r, 3600


def flame(step=.011):
    """太湖立乙：一片往上蹿的，三个尖一个比一个矮，满身竖着的长凹槽。"""
    q = np.random.default_rng(23)
    r = Rock((-1.2, -1.05, -.32), (1.4, .92, 3.05), step, .08, .60, 53)
    r.plate(((-.70, -.5), (-.80, .30), (-.68, .90), (-.80, 1.50), (-.74, 2.00), (-.62, 2.44), (-.36, 2.80), (-.18, 2.62), (-.04, 2.34), (.12, 2.30), (.30, 2.56), (.50, 2.34), (.62, 1.92), (.78, 1.62), (.92, 1.24), (.86, .75), (.98, .20), (.94, -.5)),
            ((-.4, .54, .0), (.5, .46, -.03), (1.2, .42, .10), (1.9, .38, -.03), (2.5, .30, .04), (2.9, .16, .08)), edge=.28, rough=.055, seed=29)
    # 侧面从脚下另起一道矮脊，侧看是一高一矮两座峰：不然薄薄一片从侧后看，像个披斗篷的人。矮脊要爬到主峰肩上才停，不留一头一肩的台阶
    r.tube([(.42, -.34, -.5), (.48, -.56, .50), (.30, -.60, 1.25), (.10, -.50, 1.95), (.02, -.40, 2.34)], [.36, .32, .28, .21, .08], .10, flat=(1.25, .9, 1))
    r.egg((-.18, .62, 1.66), (.52, .28, .34), .12, True, rough=.05, seed=10)
    r.egg((.34, .34, .40), (.40, .34, 1.05), .20, rough=.07, seed=6)
    r.egg((-.46, -.30, .45), (.32, .30, .85), .20, rough=.07, seed=7)
    drill(r, ((-.30, 1.92, .065, 2.2, .03), (.26, 1.30, .11, 1.9, -.07), (-.46, .62, .045, 1.8, .05)), 230)
    weather(r, q, 53, .36, .115, 2.6, furrow=.045)
    r.floor(-.30)
    return r, 3400


def saddle(step=.012):
    """太湖立丙：横里宽，左高右低两座峰头，当中塌下去，底下掏出一个大窗。"""
    q = np.random.default_rng(37)
    r = Rock((-1.35, -.90, -.32), (1.40, .90, 2.35), step, .09, .60, 71)
    r.plate(((-.98, -.5), (-1.04, .20), (-.86, .66), (-.98, 1.16), (-.74, 1.58), (-.66, 1.92), (-.40, 2.08), (-.18, 1.84), (-.10, 1.46), (.14, 1.32), (.36, 1.42), (.52, 1.66), (.74, 1.56), (.80, 1.24), (1.04, .96), (.96, .50), (1.12, .05), (1.08, -.5)),
            ((-.4, .50, .0), (.4, .42, .03), (1.0, .40, -.04), (1.6, .30, .04), (2.1, .16, .0)), edge=.28, rough=.055, seed=37)
    r.tube([(-.62, -.34, -.5), (-.56, -.36, .4), (-.60, -.28, 1.1)], [.28, .24, .12], .14)
    r.tube([(.70, .34, -.5), (.62, .34, .3), (.60, .24, .9)], [.26, .20, .10], .14)
    drill(r, ((.20, .76, .17, 1.25, .08), (-.48, 1.36, .10, 1.5, -.05), (-.34, .62, .060, 1.4, .05), (.70, 1.06, .055, 1.3, .03), (.62, .34, .042, 1.2, -.04)), 370, 1.)
    weather(r, q, 71, .44, .135, 1.4)
    r.floor(-.30)
    return r, 3600


def lying(step=.012):
    """太湖卧甲：长两米三、高九十厘米。一头高、一头低，上沿三起两落，底下掏空一处。"""
    q = np.random.default_rng(29)
    r = Rock((-1.55, -1.0, -.32), (1.55, 1.0, 1.25), step, .09, .60, 47)
    r.plate(((-1.16, -.5), (-1.24, .10), (-1.06, .44), (-.84, .62), (-.66, .90), (-.36, .92), (-.16, .70), (.10, .62), (.30, .74), (.54, .66), (.72, .40), (1.00, .42), (1.20, .22), (1.26, -.5)),
            ((-.4, .56, .0), (.1, .64, .05), (.5, .60, -.05), (1.0, .42, .02)), edge=.22, rough=.06, seed=41)
    r.egg((-.52, -.22, .16), (.52, .44, .46), .16, power=2.6, rough=.08, seed=3)
    r.egg((.56, .22, .06), (.56, .44, .36), .16, power=2.6, rough=.08, seed=5)
    drill(r, ((.12, .20, .13, .9, .10), (-.62, .58, .070, 1.2, .06), (.78, .22, .045, 1.1, -.05)), 290, 1.1)
    weather(r, q, 47, .40, .120, 1.1)
    r.floor(-.30)
    return r, 2400


def slab(step=.012):
    """太湖卧乙：两米，矮而扁，像一截浪头往前卷，前沿探出来。"""
    q = np.random.default_rng(43)
    r = Rock((-1.4, -1.0, -.32), (1.4, 1.0, 1.0), step, .10, .55, 83)
    r.egg((-.10, .06, .02), (1.02, .62, .40), 0, power=2.7, rough=.10, seed=83, wave=.5)
    r.egg((-.62, .10, .34), (.40, .42, .30), .16, power=2.6, rough=.07, seed=11)
    r.tube([(-.80, -.30, .46), (-.20, -.42, .50), (.40, -.40, .34), (.86, -.22, .16)], [.20, .22, .20, .13], .16)
    r.tube([(-.70, -.66, .10), (-.10, -.74, .16), (.50, -.66, .06)], [.12, .20, .12], .08, True)
    r.egg((.72, .30, .12), (.36, .38, .30), .14, rough=.06, seed=12)
    drill(r, ((-.30, .30, .085, .9, .08), (.38, .12, .050, 1.0, -.05)), 430, 1.1)
    weather(r, q, 83, .36, .105, 1.0)
    r.floor(-.30)
    return r, 2000


def comb(seed=41, size=(.62, .46, .56), step=.010, faces=1400, lumps=4, holes=((.95, .115), (.62, .052)), foot=0.):
    """墩石：几块拱在一起，一面面水蚀的凹坑，棱是钝的；一大一小两个黑洞。"""
    q = np.random.default_rng(seed)
    a, b, c = size
    r = Rock((-a * 1.6, -b * 1.7, -.18), (a * 1.6, b * 1.7, c * 2.35), step, .09, .42, seed)
    r.egg((0, 0, c * .60), (a * .92, b * .92, c * .95), 0, power=2.7, rough=.10, seed=seed, wave=.45)
    for i in range(lumps):
        t, z = i * 2.4 + q.uniform(-.5, .5), q.uniform(.2, 1.45) * c
        r.egg((math.cos(t) * a * .66, math.sin(t) * b * .66, z), A((.46, .42, .40)) * a * q.uniform(.7, 1.15), .10, power=2.5, rough=.06, seed=seed + i, wave=.3)
    if foot:  # 脚下放宽：上大下小、中间一道棱，远看就像一张脸
        r.egg((a * .08, -b * .05, -.02), (a * foot, b * foot, c * .62), .12, power=2.6, rough=.08, seed=seed + 9, wave=.35)
    t = q.uniform(0, 6.28)
    for i, (up, s) in enumerate(holes):
        w = A((math.cos(t + i * 1.7) * a, math.sin(t + i * 1.7) * b, up * c))
        r.bore(w * (1.25, 1.25, 1), w * (-.2, -.2, 1.2) + A((.0, .0, .05)), s, s * .5, 1.5, (1, 1, 1.25), .03, seed + i)
    weather(r, q, seed, a * .60, a * .17, 1.2, 60, .016, 12)
    r.floor(-.16)
    return r, faces


def cave(step=.014):
    """叠山的洞口：两边石墩、头上过石，一块块太湖石堆的，石缝里嵌着灰浆往里收；洞高一人多。"""
    q = np.random.default_rng(61)
    r = Rock((-1.95, -.95, -.25), (1.95, .95, 3.35), step, .05, .7, 71)
    heap = [(-1.25, -.05, .28, .62, .62, .44), (-1.22, .06, .92, .52, .56, .36), (-1.42, -.10, 1.46, .42, .50, .36), (-.98, .10, 1.52, .32, .46, .32), (-1.22, .0, 2.02, .56, .58, .34),
            (1.20, .02, .30, .58, .64, .46), (1.34, -.06, .98, .46, .52, .38), (1.02, .16, 1.10, .30, .42, .34), (1.22, .02, 1.66, .55, .56, .38), (1.42, .0, 2.16, .36, .46, .30),
            (-.62, -.04, 2.34, .52, .56, .28), (.08, .04, 2.46, .54, .58, .30), (.78, -.04, 2.32, .48, .54, .30), (-.92, .08, 2.72, .40, .44, .30), (-.18, -.10, 2.88, .36, .40, .28), (.44, .10, 2.94, .42, .42, .34), (1.06, .0, 2.68, .34, .40, .26), (.30, .06, 3.10, .20, .24, .22)]
    core = None
    for i, (x, y, z, a, b, c) in enumerate(heap):
        r.egg((x, y, z), (a, b, c), .015, power=2.9, rough=.075, seed=80 + i, wave=.38, turn=None)
    core = r.d.copy()
    r.d = np.where(core < .11, np.minimum(core, core - .06 * (core > 0)), core)  # 缝里填灰浆，比石面缩进去
    for i in range(34):
        x, y, z, a, b, c = heap[q.integers(len(heap))]
        t, s = q.uniform(0, 6.28), a * q.uniform(.16, .38)
        r.egg((x + math.cos(t) * a * .9, y + math.sin(t) * b * .95, z + q.uniform(-.6, .7) * c), (s, s, s * q.uniform(.8, 1.4)), s * .45, True)
    r.carve(.030, .22, 2.4, 25)
    r.pits(q, 240, .018, .085, .55, .4, .0, 0)
    r.pits(q, 200, .012, .034, .5, .4, .0, 12)
    r.grain(((.012, .13), (.007, .05), (.003, .022)), 77)
    r.floor(-.23)
    return r, 2600


def cliff(seed=523, step=.018, faces=5200, line=None, holes=(), ledges=1):
    """大假山的一面石壁，宽约三米四、高四米六，前后都看得：一整片太湖石，上沿几座峰头高低不齐，两面各贴几股粗细不一的石筋，筋和筋之间是深沟；
    有一两道石檐往外挑，檐下发黑；大小悬殊的窝。穿透的洞眼只开在一边、一上一下，不左右成对，免得远看像一张脸。照太湖石叠山的常见样子，每股长什么样是示意。"""
    q = np.random.default_rng(seed)
    r = Rock((-2.15, -1.30, -.50), (2.15, 1.25, 5.05), step, .12, .9, seed)
    r.plate(line, ((-.6, .74, .0), (.6, .64, .0), (1.8, .56, .04), (3.2, .50, -.04), (4.6, .26, .0)), edge=.42, rough=.10, seed=seed)

    sky = np.array([(x, z) for x, z in line if z > 2.7]).T  # 上沿的高低

    def strand(x, y, low, top, fat):
        """一股石头：弯着往上长，粗细不匀，和石壁长在一起。"""
        lean, a, b = q.uniform(-.34, .34), q.uniform(0, 6.28), q.uniform(0, 6.28)
        top = min(top, float(np.interp(x + lean * .6 + .15 * math.sin(4.6 + a), *sky)) - fat * .8)  # 不冒过上沿，免得像一颗头、一只手
        t = np.linspace(0, 1, 7)
        pts = [(x + lean * (k - .4) + .15 * math.sin(k * 4.6 + a), y * (1 - .35 * k) + .09 * math.sin(k * 4.0 + b), low + (top - low) * k) for k in t]
        r.tube(pts, fat * A((.95, q.uniform(.8, 1.1), q.uniform(.7, .95), q.uniform(.8, 1.05), q.uniform(.95, 1.2), q.uniform(.8, 1.05), .45)), .16, flat=(1.1, .85, 1.05))
    for side in (-1, 1):
        for x in np.linspace(-1.25, 1.25, 4) + q.uniform(-.22, .22, 4):
            low = q.choice((-.7, -.7, .8, 1.6)) + q.uniform(0, .3)
            strand(x, side * q.uniform(.40, .56), low, min(4.1, low + q.uniform(1.4, 3.1)), q.uniform(.24, .44))
        for _ in range(ledges):  # 石檐：斜着搭过两三股，底下掏进去
            c, z, long, w = q.uniform(-.9, .9), q.uniform(1.1, 3.5), q.uniform(.36, .60), q.uniform(.20, .32)
            t = q.choice((-1, 1)) * q.uniform(.25, .8)
            r.tube([(c - long, side * .50, z - t * long), (c, side * .74, z + .04), (c + long, side * .52, z + t * long)], [w * .8, w * 1.15, w * .7], .16, flat=(1, 1., .8))
            r.egg((c, side * .92, z - w * 1.6), (long * .7, .34, .24), .12, True, rough=.07, seed=int(z * 90))
    drill(r, holes, seed, 1.3, .10, .14)
    weather(r, q, seed + 1, .66, .19, 1.8, 120, .055, 46)
    r.floor(-.48)
    return r, faces


WALL = (((-1.74, -.7), (-1.82, .6), (-1.60, 1.6), (-1.72, 2.4), (-1.52, 2.86), (-1.18, 3.02), (-.86, 2.92), (-.60, 3.30), (-.34, 3.62), (-.06, 3.56), (.16, 4.02), (.42, 4.50), (.78, 4.66), (1.08, 4.42), (1.22, 3.92), (1.46, 3.66), (1.50, 3.0), (1.74, 2.3), (1.62, 1.3), (1.84, .4), (1.78, -.7)),
        ((-1.80, -.7), (-1.70, .7), (-1.86, 1.7), (-1.62, 2.6), (-1.70, 3.4), (-1.44, 4.16), (-1.08, 4.52), (-.74, 4.36), (-.52, 3.84), (-.18, 3.66), (.16, 3.90), (.50, 3.76), (.74, 3.34), (1.10, 3.30), (1.40, 3.02), (1.52, 2.4), (1.78, 1.7), (1.66, .8), (1.82, -.7)))
ALL = {'独乐峰': dule, '石壁甲': lambda: cliff(523, line=WALL[0], holes=((1.00, 2.95, .17, 1.6, .12), (1.12, 2.16, .075, 1.4, -.10))), '石壁乙': lambda: cliff(211, line=WALL[1], holes=((-1.04, 1.62, .19, 1.5, -.12), (-1.16, 2.52, .08, 1.4, .08))), '太湖立': tall, '太湖立乙': flame, '太湖立丙': saddle, '太湖卧': lying, '太湖卧乙': slab, '太湖敦': lambda: comb(58, (.72, .50, .47), .010, 1400, 5, ((1.0, .12), (.55, .06)), 1.16), '太湖敦乙': lambda: comb(97, (.70, .52, .46), .010, 1300, 5, ((.8, .085), (1.2, .040))), '太湖墩': lambda: comb(43, (.46, .50, .44), .009, 1000, 3, ((.9, .075),))}
# 装到地上要再往下埋多少：独乐峰博物馆写「高约5米」，北京那边的摆放数据取 5.2 米，照它留出地面以上的高
SINK = {'独乐峰': .12}
SIZE = {'独乐峰': 1024, '石壁甲': 1024, '石壁乙': 1024, '太湖立': 640, '太湖立乙': 640, '太湖立丙': 640, '太湖卧': 512, '太湖卧乙': 512, '太湖敦': 384, '太湖敦乙': 384, '太湖墩': 384, '叠山洞': 896}
# 青灰，不偏白也不偏褐；风化处发浅
PLAN = {'base': (.200, .214, .216), 'warm': (.05, .02, -.03), 'pale': (.330, .336, .322), 'worn': .42, 'run': .26, 'moss': .28, 'foot': .35}


# ---------- 叠 ----------
def sample_hill(have):
    """小样：一段太湖石山。当中偏右是山洞，左边叠高、立一块峰头，右边低下去，脚下几块卧着的。"""
    h = Pile(have, 31)
    h.lay('叠山洞', (.55, .15, .0), turned(.06), (1, 1, .96))
    for k, x, y, a, s in (('太湖敦', -2.15, .10, .3, 1.55), ('太湖敦', -1.65, .95, 2.0, 1.5), ('太湖墩', -1.55, -.75, 1.0, 1.35), ('太湖敦', 2.95, .20, 2.4, 1.4), ('太湖墩', 2.65, -.70, .2, 1.1), ('太湖敦', 2.55, 1.05, 4.0, 1.25), ('太湖墩', -2.95, -.45, 3.0, 1.15), ('太湖卧', -3.35, .55, .5, .72)):
        h.drop(k, x, y, a, s, room=.08)
    for k, x, y, a, s in (('太湖敦', -1.95, .30, 1.2, 1.35), ('太湖墩', -1.30, .15, 2.6, 1.40), ('太湖敦', 2.45, .30, .9, 1.05), ('太湖敦', -1.35, .55, .4, 1.25), ('太湖墩', -2.35, .05, 5.0, 1.0)):
        h.drop(k, x, y, a, s, least=.35, room=.18, deep=.16)
    for k, x, y, a, s in (('太湖敦', -1.70, .25, 3.3, 1.10), ('太湖墩', -.95, .20, 1.7, 1.1), ('太湖墩', 1.75, .25, 1.0, .95)):
        h.drop(k, x, y, a, s, least=.35, room=.2, deep=.16)
    h.drop('太湖立', -1.45, .25, .4, .62, least=.40, room=.2, deep=.2, tilt=.04)
    h.stuff(('太湖墩', '太湖敦'), (-3.0, 3.0, -.9, 1.2), 9, .45, .75)
    for x, y, s in ((-2.3, -1.35, .55), (3.6, -.3, .7), (1.95, -1.2, .45)):
        h.drop('太湖墩', x, y, None, s, room=.1)
    return h


# 下面几处叠山的大小是照头一版单块石头（长、厚、高多少米）配的；换了样子，按这张表折回同样大小
BEFORE = {'太湖立': (1.45, .68, 2.59), '太湖卧': (2.55, 1.49, .86), '太湖敦': (1.31, 1.12, .99), '太湖墩': (1.00, 1.17, .76), '石壁甲': (3.80, 1.57, 4.51), '石壁乙': (3.63, 1.75, 4.60)}
LOW = ('太湖卧', '太湖卧乙')  # 躺着的
SORTS = {'太湖立': ('太湖立', '太湖立乙', '太湖立丙'), '太湖卧': ('太湖卧', '太湖卧乙'), '太湖敦': ('太湖敦', '太湖敦乙')}


def vary(have, out, start=0):
    """同一种石头轮着用几个样子，大小折成原来配好的；start 之前的已经换过。"""
    for i in range(start, len(out)):
        kind, move, m, size = out[i]
        sorts = [k for k in SORTS.get(kind, (kind,)) if k in have]
        name = sorts[(i * 2 + i // 3) % len(sorts)]
        co = have[name]['co']
        now = A((np.ptp(co[:, 0]), np.ptp(co[:, 1]), co[:, 2].max()))
        out[i] = (name, move, m, tuple(float(v) for v in A(size) * A(BEFORE[kind]) / now * (1, 1.12, 1)))
    return len(out)


def flower_bed(have):
    """独乐峰脚下那圈花台：蜂窝状的北太湖石低低地横放，大小差两三倍，朝向不一，下半截埋在土里；有的挨着，有的留缝长草，不往上摞。
    今天的全景恭王府看得到这一圈蜂窝石和里头的花草；清代当年有没有、多大一圈都没有查到，整圈算示意（半径约两米多是按人像比出来的）。"""
    h = Pile(have, 12)
    q, t = h.q, .2
    while t < 6.28 + .1:
        s = q.choice((.50, .72, 1.0, 1.28), p=(.28, .27, .25, .20)) * q.uniform(.9, 1.1)
        kind = q.choice([k for k in ('太湖敦', '太湖墩', '太湖卧', '太湖敦乙', '太湖卧乙') if k in have])
        if kind in LOW:
            s *= .55
        a, b = (1.4, .85) if kind in LOW else (.75, .55)
        r = 2.15 + q.uniform(-.22, .22)
        t += a * s / r
        flat = q.uniform(.55, .85) if kind not in LOW else q.uniform(.9, 1.2)
        tall = (.5 if kind in LOW else .75) * s * flat  # 埋进去三四成
        h.lay(kind, (math.cos(t) * r * 1.1, math.sin(t) * r * .92, -tall * q.uniform(.42, .66)), turned(t + math.pi / 2 + q.normal(0, .45), q.normal(0, .10), q.normal(0, .10)), (s * q.uniform(1., 1.25), s, s * flat))
        t += a * s / r + (q.uniform(.22, .75) if q.random() < .42 else q.uniform(-.16, -.04))  # 三两块挨成一堆，堆与堆之间断开
    return h


# ---------- 恭王府滴翠岩 ----------
def rot(ax, a):
    c, s = math.cos(a), math.sin(a)
    return A({'x': ((1, 0, 0), (0, c, -s), (0, s, c)), 'y': ((c, 0, s), (0, 1, 0), (-s, 0, c))}[ax])


class Crag:
    """滴翠岩：原点在山正中，x 向东、y 向北。里头是整块土芯（留出山洞），外面一块块嵌太湖石：先贴一根根竖石当筋骨，再大石、中石、小石补满。
    土芯有进有出，凸的地方石头挑出来，凹的地方留黑影，不是一层一层码的。
    尺寸照 walk-gongwangfu-stones.ts 的 DICUI：平台高 4.6 米，洞宽 2.3、高 2.75，九个峰头；鼓凹、每块石头在哪儿是示意。"""
    WIDE, DEEP, HIGH, CAVE, ROOF = 11.95, 5.75, 4.55, 1.28, 2.78
    RAMP = (12., 25.)  # 两边斜廊的石级：从山顶平台外沿下到平地，在 marks_gongwangfu.py 里

    def __init__(self, have, seed):
        self.have, self.q, self.out, self.note = have, np.random.default_rng(seed), [], []

    def inset(self, x, y):
        """离山脚外沿多远，里头是正的；外沿一鼓一凹。"""
        dx, dy = np.abs(x) - (self.WIDE - 1.2), np.abs(y) - (self.DEEP - 1.2)
        d = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - 1.2
        t = np.where(np.abs(y) > self.DEEP - 2.2, x * 1.0 + np.sign(y) * 2.1, y * 1.0 + np.sign(x) * 4.)
        bay = .22 * np.sin(t * 1.9) + .14 * np.sin(t * 4.3 + 1.) + .10 * np.sin(t * 7.7)
        near = np.clip((np.abs(x) - 1.) / 1.6, 0, 1)  # 洞口两边不往里凹
        return -d - np.maximum(0, bay) * near

    def mesa(self, x, y):
        top = self.HIGH + 0 * x
        return np.where(self.inset(x, y) > 0, top * np.clip(self.inset(x, y) / .62 + .25, 0, 1), -.6)

    def ramp(self, x, y):
        a, b = self.RAMP
        k = np.clip((b - np.abs(x)) / (b - a), 0, 1)
        return np.where((np.abs(x) > a - .1) & (np.abs(x) < b) & (np.abs(y + 1) < 1.16), self.HIGH * k - .12, -.6)

    def core(self, x, y):
        x, y = np.asarray(x, float), np.asarray(y, float)
        return np.maximum(self.mesa(x, y), self.ramp(x, y))

    def inside(self, p, by=.05):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        cave = (np.abs(x) < self.CAVE + by) & (z < self.ROOF + by)
        return (self.core(x, y) > z + by) & ~cave

    def cull(self, p, t, low=-.32):
        q = p[t]
        q = np.concatenate([q, q.mean(1, keepdims=True)], 1)
        return ~(self.inside(q).all(1) | (q[..., 2] < low).all(1))

    def body(self, cell=.22):
        w, d, c = self.WIDE, self.DEEP, self.CAVE
        xs = np.unique(np.concatenate([np.linspace(-w - .1, -c, max(4, int(w / cell / 1.2))), np.linspace(-c, c, 6), np.linspace(c, w + .1, max(4, int(w / cell / 1.2)))]))
        ys = np.unique(np.concatenate([np.linspace(-d - .05, -d + 1.1, 6), np.linspace(-d + 1.1, d - 1.1, 8), np.linspace(d - 1.1, d + .05, 6)]))
        x, y = np.meshgrid(xs, ys, indexing='ij')
        z = self.mesa(x, y) - .03
        z = np.maximum(z, -.35)
        hole = np.abs(x) < c - 1e-6
        z = np.where(hole, np.maximum(z, self.ROOF), z)
        n = len(ys)
        i = (np.arange(len(xs) - 1)[:, None] * n + np.arange(n - 1)).ravel()
        t = np.concatenate([np.stack([i, i + n, i + n + 1], 1), np.stack([i, i + n + 1, i + 1], 1)])
        p = np.stack([x, y, z], -1).reshape(-1, 3)
        P, T = [p], [t[(p[t][..., 2] > -.30).any(1)]]
        at = len(p)
        ys = np.linspace(-d + .12, d - .12, 14)
        for s in (-1, 1):  # 洞壁、洞顶
            zs = np.linspace(-.3, self.ROOF, 4)
            g = np.stack([np.full((14, 4), s * c), np.repeat(ys[:, None], 4, 1), np.repeat(zs[None], 14, 0)], -1).reshape(-1, 3)
            i = (np.arange(13)[:, None] * 4 + np.arange(3)).ravel()
            f = np.concatenate([np.stack([i, i + 4, i + 5], 1), np.stack([i, i + 5, i + 1], 1)])
            P.append(g), T.append((f if s < 0 else f[:, ::-1]) + at)
            at += len(g)
        g = np.stack([np.repeat(np.linspace(-c, c, 4)[None], 14, 0), np.repeat(ys[:, None], 4, 1), np.full((14, 4), self.ROOF)], -1).reshape(-1, 3)
        i = (np.arange(13)[:, None] * 4 + np.arange(3)).ravel()
        P.append(g), T.append(np.concatenate([np.stack([i, i + 4, i + 5], 1), np.stack([i, i + 5, i + 1], 1)]) + at)
        return np.concatenate(P), np.concatenate(T)

    def spots(self, gap=.20):
        """山面上要盖住的点和朝外的方向。"""
        P, N = [], []
        w, d, c = self.WIDE, self.DEEP, self.CAVE

        def wall(x0, y0, way, keep):
            for z in np.arange(.08, self.HIGH, gap):
                k = max(0, (z / self.HIGH - .25)) * .62  # 山面在这个高度往里收多少
                for s in np.linspace(0, .9, 10):  # 顺着往里找到山面
                    x, y = x0 - way[0] * (k + s * .9), y0 - way[1] * (k + s * .9)
                    if self.mesa(A(x), A(y)) >= z:
                        break
                if keep(x, y, z):
                    P.append((x, y, z)), N.append((*way, .12))
        for x in np.arange(-w + .1, w, gap):
            for s in (-1, 1):
                wall(x, s * d, (0, s), lambda x, y, z: abs(x) > c + .02 or z > self.ROOF + .05)
        for y in np.arange(-d + .3, d - .2, gap):
            for s in (-1, 1):
                wall(s * w, y, (s, 0), lambda x, y, z: abs(y + 1) > 1.3)
        for y in np.arange(-d + .3, d - .2, gap * 1.3):  # 洞里
            for s in (-1, 1):
                for z in np.arange(.1, self.ROOF, gap * 1.3):
                    P.append((s * c, y, z)), N.append((-s, 0, 0))
        a, b = self.RAMP
        for x in np.arange(a + .2, a + 1.5, gap):  # 斜廊两侧：只在挨着山的地方堆几块，往外是廊子自己的石墙
            for s in (-1, 1):
                for z in np.arange(.08, self.HIGH * (1 - (x - a) / 1.7), gap):
                    for side in (-1, 1):
                        P.append((side * x, -1 + s * 1.2, z)), N.append((0, s, .05))
        return A(P), A(N)

    def add(self, kind, at, way, size, out=.62, tilt=.16, yaw=None, sink=0.):
        """在山面上嵌一块：way 是朝外的方向，out 是露在外面多少（占这块石头厚度的一半）。"""
        q, co = self.q, self.have[kind]['co']
        face = math.atan2(way[1], way[0]) + math.pi / 2
        yaw = face + (q.normal(0, .35) if kind in (*LOW, '太湖立') else q.uniform(0, 6.28)) + (math.pi if q.random() < .5 else 0) if yaw is None else yaw
        m = turned(yaw, q.normal(0, tilt), q.normal(0, tilt))
        p = (co * size) @ m.T
        lo, hi = p.min(0), p.max(0)
        mid = (lo + hi) / 2
        n = A(way[:2]) / np.linalg.norm(way[:2])
        half = float(np.abs((p[:, :2] - mid[:2]) @ n).max())
        c = A(at[:2]) + n * half * (out - 1 + .36)
        z = at[2] - mid[2] if at[2] > .45 else -.34 - lo[2] * .6 - .12 * size[2]
        self.out.append((kind, (float(c[0] - mid[0]), float(c[1] - mid[1]), float(z - sink)), m, tuple(float(v) for v in size)))

    def lay_top(self, kind, at, k, along=None):
        """平台边上压一块；along 是台边的走向：顺着边躺平，大半埋在台面里，免得像一串珠子。"""
        q = self.q
        if along is None:
            size, yaw = k * A((q.uniform(.95, 1.25), q.uniform(.85, 1.05), q.uniform(.75, 1.15))), q.uniform(0, 6.28)
        else:
            size, yaw = k * A((q.uniform(1.25, 1.75), q.uniform(.95, 1.2), q.uniform(.42, .85))), along + q.normal(0, .22) + (math.pi if q.random() < .5 else 0)
        self.out.append((kind, (float(at[0]), float(at[1]), self.HIGH - .30 - .04 * k), turned(yaw, q.normal(0, .1), q.normal(0, .1)), tuple(size)))

    def clad(self, steps):
        """哪儿露着土芯就在哪儿嵌；steps 是一轮轮 (大小, 最多几块, 露到多少就停, 用哪几种)。"""
        q = self.q
        P, N = self.spots()
        self.open = np.ones(len(P), bool)

        def cover(bits):
            for k, m, r, s in bits:
                hit = np.nonzero((np.abs(P - A(m)) < 3.6).all(1) & self.open)[0]
                p = ((P[hit] + N[hit] * .10 - A(m)) @ r) / A(s)
                lo, hi = self.have[k]['co'].min(0), self.have[k]['co'].max(0)
                u = (p - (lo + hi) / 2) / ((hi - lo) / 2)
                self.open[hit[(np.abs(u) ** 2.6).sum(1) < .92]] = False
        cover(self.out)
        for (small, big), most, least, kinds in steps:
            for _ in range(most):
                if self.open.mean() < least:
                    break
                at = np.nonzero(self.open)[0]
                cell = np.unique(np.floor(np.concatenate([P[at] + q.uniform(0, .9, 3), np.sign(N[at]) * 9], 1) / .9).astype(int), axis=0, return_inverse=True, return_counts=True)
                k = q.choice(np.argsort(-cell[2])[:5])
                mine = at[cell[1].ravel() == k]
                x, n = np.median(P[mine], axis=0), N[mine[0]]
                i = mine[np.argmin(np.linalg.norm(P[mine] - x, axis=1))]
                room = abs(P[i][0]) < self.CAVE + .01  # 洞里的石头贴着壁，不挡路
                kind = '太湖卧' if room and small > .8 else q.choice(kinds)
                s = q.uniform(small, big) * (.72 if kind in LOW else 1)
                size = s * A((q.uniform(.9, 1.25), .55 if room and kind in LOW else q.uniform(.85, 1.1), q.uniform(.85, 1.2) if kind in LOW else q.uniform(1.25, 1.9)))  # 圆石头拉长了嵌，像竖着的石筋
                self.add(kind, P[i], n, size, q.uniform(.08, .26) if room else q.uniform(.15, .62), .20)
                was = self.open.sum()
                cover(self.out[-1:])
                if self.open.sum() == was:
                    self.open[i] = False
            self.note.append(f'大小 {small}-{big} 之后 {len(self.out)} 块，土芯还露 {self.open.mean():.0%}')


def dicui(have):
    h = Crag(have, 77)
    q, d, w = h.q, h.DEEP, h.WIDE
    # 石壁：两种大块，正着用、转个角度、压矮拉宽，一面挨一面半嵌在山身里；接缝处拿瘦石、大石压住
    for i, (x, y, way) in enumerate(((-11.0, -d, (-.45, -1)), (-8.1, -d, (.06, -1)), (-5.0, -d, (-.08, -1)), (4.6, -d, (.10, -1)), (7.8, -d, (-.06, -1)), (10.9, -d, (.45, -1)),
                                     (10.9, d, (.45, 1)), (7.6, d, (-.06, 1)), (4.4, d, (.10, 1)), (-4.7, d, (-.08, 1)), (-7.9, d, (.08, 1)), (-11.0, d, (-.45, 1)), (-w, 2.9, (-1, 0)), (w, 2.9, (1, .05)), (-w, -3.7, (-1, -.1)), (w, -3.7, (1, 0)))):
        n = A(way) / math.hypot(*way)
        size = A((q.uniform(.88, 1.08) * (-1 if i % 4 in (1, 2) else 1), q.uniform(.95, 1.2), q.uniform(.90, 1.02)))  # 左右翻个面，两种当四种用；东西两头各两块，不能是同一种正反对着（两个洞像一双眼睛）
        back = q.uniform(.02, .34)  # 有前有后，墙面不是平的
        a = math.atan2(n[1], n[0]) + math.pi / 2 + q.normal(0, .07)
        h.out.append((('石壁甲', '石壁乙')[(i + i // 6 + (i >= 14)) % 2], (float(x - n[0] * back), float(y - n[1] * back), q.uniform(-.10, 0)), turned(a, 0, q.normal(0, .025)), tuple(float(v) for v in size)))
    for x, s, up, tall_ in ((-9.6, -1, -.35, 1.35), (-6.5, -1, 1.4, 1.10), (-3.3, -1, -.35, 1.25), (3.0, -1, .9, 1.2), (6.2, -1, -.35, 1.35), (9.3, -1, 1.2, 1.15), (-9.4, 1, 1.2, 1.15), (-6.3, 1, -.35, 1.3), (6.0, 1, -.35, 1.35), (9.2, 1, 1.1, 1.2)):
        h.add('太湖立', (x, s * (d - .10), 1.), (0, s), tall_ * A((q.uniform(.85, 1.1), 1.35, 1.)), .72, .07)
        kind, move, m, z = h.out.pop()
        h.out.append((kind, (move[0], move[1], up), m, z))
    # 洞口：两边的墩子上架三块过石，正中一块探出来
    for s in (-1, 1):
        for x, up, k in ((-1.0, 2.92, .80), (.25, 3.02, .92), (1.15, 2.90, .74)):
            h.add('太湖卧', (x, s * (d - .12), up + .45), (0, s), k * A((1., 1.1, 1.05)), .75, .08)
        for x in (-1, 1):  # 门墩也是整块的石壁，收窄压矮
            way = A((-.18 * x, s))
            h.out.append((('石壁甲', '石壁乙')[(x * s) > 0], (x * 2.12, s * (d - .02), -.06), turned(math.atan2(way[1], way[0]) + math.pi / 2, 0, .03 * x), (.47 * x * s, 1.0, .665)))
    for s in (-1, 1):  # 洞口两边的墙角各贴一块瘦长的，盖住里头的土色
        for x in (-1, 1):
            h.out.append(('太湖立', (x * (h.CAVE + .46), s * (d + .02), -.10), turned((.25 if s < 0 else 3.3) * x, 0, .02 * x), (.60 * x * s, .95, 1.16)))
    vary(have, h.out)
    h.clad((((1.05, 1.4), 80, .10, ('太湖卧', '太湖卧乙', '太湖敦', '太湖敦乙', '太湖墩')), ((.8, 1.1), 90, .035, ('太湖敦', '太湖敦乙', '太湖墩'))))
    done = vary(have, h.out, len(h.out))
    # 台边压顶的矮石，高高低低当栏杆；斜廊上来的地方空着
    for ax, s, lo, hi in ((0, -1, -11.2, 11.2), (0, 1, -11.2, 11.2), (1, -1, -4.6, 4.8), (1, 1, -4.6, 4.8)):
        c = lo
        while c < hi:
            k = q.uniform(.62, 1.15)
            if ax or abs(c) > .2:
                at = (c, s * (d - .28)) if ax == 0 else (s * (w - .3), c)
                if not (ax and abs(c + 1) < 1.9):
                    kind = q.choice(('太湖敦', '太湖墩', '太湖卧'), p=(.38, .34, .28))
                    h.lay_top(kind, at, k * (.62 if kind == '太湖卧' else 1), math.pi / 2 if ax else 0.)
            c += 1.35 * k * q.uniform(.8, 1.2)
    # 峰头九个（DICUI.peaks；往里收半米，好压在山身上）
    for x, z, top in ((0, -81.9, 5.6), (-10.6, -82.4, 7.1), (-8.9, -81.9, 6.3), (-6.4, -82.1, 5.9), (11.2, -82.2, 6.7), (9.6, -81.8, 6), (11.6, -93.4, 7), (-11.7, -92.9, 6.6), (-10, -93.8, 6)):
        y = float(np.clip(-(z + 88), -d + .42, d - .42))
        x = float(np.clip(x, -w + .55, w - .55))
        foot = 3.75
        k = (top - foot) / 2.59
        h.out.append(('太湖立', (x, y, foot + .3 * k), turned(q.uniform(-.5, .5) + (math.pi if q.random() < .5 else 0), q.normal(0, .05), q.normal(0, .06)), (k * q.uniform(1., 1.25), k * 1.5, k)))
        for _ in range(2):
            t = q.uniform(0, 6.28)
            h.lay_top('太湖墩', (float(np.clip(x + math.cos(t) * .5, -w + .4, w - .4)), float(np.clip(y + math.sin(t) * .3, -d + .3, d - .3))), q.uniform(.7, 1.))
    # 山前小池：一圈矮石，水当中三组（DICUI.pond）
    ring = A(((-9, -11.4), (9, -11.4), (8.4, -8.4), (-8.4, -8.4)))
    for a, b in zip(ring, np.roll(ring, -1, 0)):
        long = np.linalg.norm(b - a)
        s = 0.
        while s < long:
            k = q.choice((.55, .8, 1.1), p=(.4, .35, .25)) * q.uniform(.9, 1.1)
            kind = q.choice(('太湖敦', '太湖墩', '太湖卧'), p=(.4, .35, .25))
            k *= .6 if kind == '太湖卧' else 1
            at = a + (b - a) * s / long + q.uniform(-.16, .16, 2)
            tall_ = BEFORE[kind][2] * k * .8
            h.out.append((kind, (float(at[0]), float(at[1]), float(q.uniform(.16, .42) - tall_)), turned(math.atan2(*(b - a)[::-1]) + q.normal(0, .5), q.normal(0, .1), q.normal(0, .1)), (k * 1.1, k, k * .8)))
            s += (1.9 if kind == '太湖卧' else 1.05) * k * (q.uniform(.75, .95) if q.random() < .75 else q.uniform(1.2, 1.7))
    for x, z, top in ((-5.4, -78.1, 1), (0, -78.3, 1.4), (5.4, -78.1, 1.1)):
        y = -(z + 88)
        k = (top + .30) / 2.59 * 1.12
        spin = q.uniform(-.4, .4)
        if x == 0:  # 正中用矮墩石：立石不管转到哪边，都像人的上身
            k = (top + .1) / BEFORE['太湖敦'][2]
            h.out.append(('太湖敦', (x, y, -.4), turned(spin + .6, .04, .05), (k * 1.25, k * .95, k)))
        else:
            h.out.append(('太湖立', (x, y, -.34 + .3 * k), turned(spin, .04, .05), (k * 1.35, k * 2., k)))
        for dx, dy, s in ((-.62, .12, .85), (.58, -.10, .68), (.15, -.42, .55)):
            h.out.append(('太湖敦' if s > .6 else '太湖墩', (x + dx, y + dy, -.42), turned(q.uniform(0, 6.28), .06, .06), (s, s, s * .95)))
    vary(have, h.out, done)
    return h


# ---------- 别的城 ----------
def genyue(have):
    """汴京艮岳御道旁的一列湖石：五块立峰站在石座上。位置、高矮照 marks_bianjing.py 的 rocks。石头样子是示意。"""
    h = Pile(have, 5, (12., 4.))
    for x, z, high, turn, flip in ((-9, .4, 5.2, .2, 1), (-4.8, -.5, 3.8, 2.9, 1), (-.2, .5, 6.4, 3.4, -1), (4.6, -.3, 5.0, -.3, -1), (9, .4, 3.9, 1.2, 1)):
        k = high / 2.59
        h.out.append(('太湖立', (x, -z, .33 + .02 * k), turned(turn), (k * flip, k * 1.2, k)))
    vary(have, h.out)
    return h


def feilai(have):
    """临安德寿宫小西湖的假山「飞来峰」：四座峰头，脚下连着卧石和墩石。位置照 marks_linan.py 的 deshou。石头样子是示意。"""
    h = Pile(have, 6, (8., 5.))
    for x, z, high, turn, flip in ((-1.2, -1.9, 5.3, .1, 1), (1.6, -1.6, 4.2, 3.0, 1), (3.9, -1.3, 2.9, .5, -1), (-3.6, -1.5, 3.2, -.3, -1), (.3, -2.3, 3.5, 1.4, 1)):
        k = high / 2.59
        h.out.append(('太湖立', (x, -z, .02 * k - .05), turned(turn), (k * flip * 1.1, k * 1.4, k)))
    for kind, x, z, k, turn in (('太湖卧', -2.4, -1.3, 1.0, .2), ('太湖卧', 2.9, -1.0, .95, 3.0), ('太湖敦', .3, -1.1, 1.5, 1.), ('太湖墩', -.5, -.8, 1.1, 2.), ('太湖敦', -4.6, -1.3, 1.2, 4.), ('太湖墩', 4.9, -1.1, 1.3, .4), ('太湖敦', 1.2, -2.6, 1.7, 2.2), ('太湖敦', -2.6, -2.4, 1.6, 5.)):
        h.out.append((kind, (x, -z, -.12), turned(turn, .05, -.04), (k, k * 1.1, k * 1.15)))
    vary(have, h.out)
    return h


PILES = {'艮岳湖石': genyue, '德寿宫园子': feilai, '花台石圈': flower_bed, '滴翠岩': dicui}
FAR = {'艮岳湖石': 700, '德寿宫园子': 450, '花台石圈': 260, '滴翠岩': 1500}  # 远处简化版多少面
ALONE = {'dicui': ('滴翠岩',), 'genyue': ('艮岳湖石',), 'feilai': ('德寿宫园子',)}
SOLID = {'独乐峰': lambda _: [{'box': [0, 0, 1.7, 1.5], 'top': 5.}], '花台石圈': lambda _: [{'box': [0, 0, 4.8, 4.2], 'top': .5}]}
