"""狮子林三处近黑的小面：水门券洞顶上、石屋石缝里算得过暗的点提亮一些；假山里法线朝里、怎么照都发黑的面把法线摆正。
只改这几件零件的颜色、法线，位置和别的零件一个数不动。python lift_dark.py [山] （重做长春园零件以后跑一遍；只重做了假山就写「山」）"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from graft import join, same, split  # noqa: E402
from mesh_bits import read, real, write  # noqa: E402

WALK = Path(__file__).resolve().parents[3] / 'public/walk'
KEEP = Path('D:/Projects/myProject/虹桥试做/石头二/cache')


def edit(file, names, fn):
    old = KEEP / ('旧-' + file.name)
    old.write_bytes(file.read_bytes())
    head, bits = split(file)
    for name in names:
        item = head['parts'][name]
        at, tri = read(item, bits[name])
        if fn(name, item, at, tri):
            bits[name] = write(item, at, tri)
    join(file, head, bits)
    bad = same(old, file, names)
    print(file.name, old.stat().st_size, '→', file.stat().st_size, '别的零件', '一字不差' if not bad else f'!!{bad}')


def lighter(name, item, at, tri):
    c, co, n = at['color'], real(item, at, 'position'), at['normal'].astype('u1').astype('i1')[:, :3] / 127.
    v = c[:, :3].mean(1)
    if name.startswith('水门'):  # 券洞里朝下、朝里的面
        want = np.where((n[:, 1] < -.2) | ((np.abs(co[:, 0]) < 2.7) & (np.abs(n[:, 0]) > .5)), np.maximum(v, 62 - (62 - v) * .3), v)
    else:
        want = np.maximum(v, 24)
    k = want / np.maximum(v, 1)
    print(name, '提亮', int((k > 1.01).sum()), '个点，最暗', round(float(v.min())), '→', round(float(want.min())))
    c[:, :3] = np.clip(np.round(c[:, :3] * k[:, None]), 0, 255)
    return True


def upright(name, item, at, tri):
    co = real(item, at, 'position')
    n = at['normal'].astype('u1').astype('i1')[:, :3] / 127.
    g = np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]])
    f = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-12)
    was = int(((f * n[tri].mean(1)).sum(1) < 0).sum())
    for _ in range(8):  # 点的法线和挨着的面背着的，往那个面的方向掰过来
        for k in range(3):
            d = (f * n[tri[:, k]]).sum(1)
            hit = d < .15
            np.add.at(n, tri[hit, k], f[hit] * (.35 - d[hit])[:, None])
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    print(name, '背着光的面', was, '→', int(((f * n[tri].mean(1)).sum(1) < 0).sum()))
    new = np.round(n * 127).astype('i4') & 255
    old = at['normal'][:, :3]
    move = np.abs((new.astype('u1').astype('i1').astype(int) - old.astype('u1').astype('i1'))).max(1) > 3
    old[move] = new[move]
    return True


if __name__ == '__main__':
    if '山' not in sys.argv:  # 水门、石屋提亮只能做一遍，再做会越来越亮
        edit(WALK / 'marks/changchun-b.bin', ['水门|lime', '水门~far|lime', '石屋|lime', '石屋~far|lime'], lighter)
    edit(WALK / 'stone/shizilin.bin', [f'{k}{t}|q-taihu' for k in ('狮林主山', '熙春洞', '云林山', '小亭山') for t in ('', '~far')], upright)
