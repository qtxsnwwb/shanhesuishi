"""几座浮桥：隋洛阳的天津桥、邺城的紫陌桥、建康秦淮河上没名字的小桥。搭法和永桥、朱雀航一样（marks_early_bridge.py）。
天津桥：《元和郡县图志》卷五说大业元年用大缆维舟、铁锁钩连；紫陌桥：《水经注·浊漳水》说石虎在紫陌造浮桥。
建康：《景定建康志》卷十六说六朝秦淮河上从石头城往东二十几处渡口都是浮桥。
船数、宽窄、栏杆、拴锁的石桩都是示意。桥长照街景里河有多宽来，漳水后来的一段宽些，所以紫陌桥有两份。
blender -b --factory-startup -t 3 -P marks_pontoon.py -- [shot=1] [only=天津浮桥,…]"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_early_lib import *  # noqa: E402,F401,F403
from marks_early_bridge import floating_bridge  # noqa: E402

M = Marks('pontoon', '几座浮桥', 'tang')


def tianjin(S, long=32.9, wide=12., rise=.9):
    floating_bridge(S, long, wide, rise, 8)
    reach, off = long / 2 - 1.6, wide / 2 + 1.35
    for s in (1, -1):
        for e in (1, -1):  # 岸上拴铁锁的石桩
            S.box('stone', .5, 1.05, .5, (e * reach, -.1, s * off), skip='b')
            S.block(e * reach, s * off, .5, .5, .95)
        if S.far:
            continue
        p = Part()
        n = int(2 * reach / .2)  # 铁锁从船头上过，一环平一环立
        y = lambda x: .72 * (x / reach) ** 6 + (1 - (x / reach) ** 6) * (rise * (1 - (2 * x / long) ** 2) - .02)
        for i in range(n):
            a, b = -reach + 2 * reach * i / n, -reach + 2 * reach * (i + 1) / n
            w, h = (.13, .045) if i % 2 else (.045, .13)
            p.beam((a - .03, y(a), s * off), (b + .03, y(b), s * off), w, h)
        S.put('ridge', p)  # 灰黑色，当铁用


M.add('天津浮桥', tianjin, ((22, 9, 24), (0, 0, 0)))
M.add('紫陌浮桥', lambda S: floating_bridge(S, 28., 8., .8, 6), ((22, 9, 20), (0, 0, 0)))
M.add('紫陌浮桥长', lambda S: floating_bridge(S, 34.5, 8., .9, 7), ((24, 10, 24), (0, 0, 0)))
M.add('秦淮小航', lambda S: floating_bridge(S, 22.7, 5.5, .8, 5), ((18, 8, 18), (0, 0, 0)))
M.save()
