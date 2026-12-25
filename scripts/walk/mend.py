"""衣服贴图的收尾：摊开的一块块之间原来是黑底，贴图一缩小就渗进来，衣边、褶缝上冒出黑碎点、白点；减面后没烘着的点也是这样来的。
做法：黑底和没烘着的点，一律照最近的好点填上（颜色、凹凸、布的记号一起填）。Blender 导出衣服以后跑一遍，可以重复跑。
用法：python scripts/walk/mend.py people/man-tang qing/ma …    不写名字就是全部；加 look 只数一数，不改；加 flat 只抚平翻折的面，不碰贴图；加 wash 只洗点名的灰印（qing/ma qing/pao，重导以后要再洗）"""
import glob
import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HOME = Path(__file__).resolve().parents[2] / 'public' / 'walk'

BUTTONED = ['qing/pao', 'qing/lama']  # 浅色大襟、扣襻只露半截的两套要去小黑块；别的套上甲钉、花边、腰带本来就有小块，不能动

STAINS = {  # 看图点名的灰印：左右、高低的范围（米），只管朝前的一面
    'qing/ma': [(.080, .112, 1.240, 1.302)],  # 左胸一条细线
    'qing/pao': [(-.069, -.050, 1.345, 1.3625), (-.123, -.105, 1.222, 1.243), (.120, .188, 1.305, 1.412)],  # 两颗扣子旁陷进布里的半截扣襻；左肩的刮痕
}


def kit(path):
    """零件库里的点、贴图坐标、面。"""
    raw = gzip.decompress(Path(path).read_bytes())
    n = struct.unpack('<I', raw[:4])[0]
    head, base, out = json.loads(raw[4:4 + n]), 4 + n, {}
    for name, q in head['parts'].items():
        one = {}
        for at, s in q['at'].items():
            if len(s) > 1:
                k = len(s[1])
                one[at] = np.frombuffer(raw, '<u2', q['n'] * k, base + s[0]).reshape(-1, k) / 65535 * np.array(s[2]) + np.array(s[1])
            else:
                one[at] = np.frombuffer(raw, 'i1' if at == 'normal' else 'u1', q['n'] * 4, base + s[0]).reshape(-1, 4)
        one['index'] = np.frombuffer(raw, '<u2' if q['n'] < 65536 else '<u4', q['i'], base + q['index']).reshape(-1, 3).astype(int)
        out[name] = one
    return out


def raster(uv, tri, size, value=None):
    """贴图上哪些点有东西；给了 value（每点几个数），一并按三角形插出来。"""
    on = np.zeros((size, size), bool)
    got = np.zeros((size, size, value.shape[1])) if value is not None else None
    at = np.stack([uv[:, 0] * size, size - uv[:, 1] * size], 1)
    for t in tri:
        a, b, c = at[t]
        lo, hi = np.maximum(0, np.floor(np.minimum(np.minimum(a, b), c) - .5)).astype(int), np.minimum(size - 1, np.ceil(np.maximum(np.maximum(a, b), c) - .5)).astype(int)
        d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if (hi < lo).any() or abs(d) < 1e-9:
            continue
        x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1) + .5, np.arange(lo[1], hi[1] + 1) + .5)
        u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / d
        v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / d
        hit = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6)
        box = (slice(lo[1], hi[1] + 1), slice(lo[0], hi[0] + 1))
        on[box] |= hit
        if got is not None:
            w = np.stack([u, v, 1 - u - v], 2) @ value[t]
            got[box][hit] = w[hit]
    return on if got is None else (on, got)


def nearest(good):
    """每个点最近的好点在哪（行、列）。一步一步缩小跨度往外传，差一两格不要紧。"""
    h, w = good.shape
    y, x = np.mgrid[0:h, 0:w]
    py, px = np.where(good, y, -9999), np.where(good, x, -9999)
    step = max(h, w) // 2
    far = lambda a, b: (a - y) ** 2 + (b - x) ** 2
    while step:
        for dy in (-step, 0, step):
            for dx in (-step, 0, step):
                qy, qx = np.full_like(py, -9999), np.full_like(px, -9999)
                to = (slice(max(0, dy), h + min(0, dy)), slice(max(0, dx), w + min(0, dx)))
                of = (slice(max(0, -dy), h + min(0, -dy)), slice(max(0, -dx), w + min(0, -dx)))
                qy[to], qx[to] = py[of], px[of]
                closer = far(qy, qx) < far(py, px)
                py, px = np.where(closer, qy, py), np.where(closer, qx, px)
        step //= 2
    return py, px


def marks(bump):
    """布的记号换个记法。Blender 里皮肤记一半，正好落在「能染的布」（1）和「别的布」（.22）当中，两种布的交界就分不清，染不上色，衣边上一溜白点。
    换成：硬东西 0，皮肤 .12，别的布 .30，能染的布 1；.30 往上都是两种布按比例混着。换过的不再换。"""
    b = bump[..., 2] / 255
    cloth = b[(b > .15) & (b < .36)]
    if len(cloth) and np.median(cloth) > .26:
        return bump
    half = (np.abs(b - .5) < .09).astype(float)
    near = half.copy()  # 皮肤是成片的；交界上只有窄窄一条是一半
    for axis in (0, 1):
        near = sum(np.roll(near, k, axis) for k in range(-3, 4)) / 7
    skin = (near > .62) | ((near > .34) & (half > 0) & (np.minimum.reduce([np.roll(b, k, a) for a in (0, 1) for k in (-3, 3)]) < .62) & (np.maximum.reduce([np.roll(b, k, a) for a in (0, 1) for k in (-3, 3)]) < .70))
    grown = skin.copy()
    for axis in (0, 1):  # 皮肤那一片的边也归皮肤
        grown |= np.logical_or.reduce([np.roll(grown, k, axis) for k in range(-3, 4)])
    skin |= grown & (b > .32) & (b < .72)
    new = np.where(b < .22, b * .30 / .22, 1 - (1 - b) * .70 / .78)
    out = bump.copy()
    out[..., 2] = np.round(np.clip(np.where(skin, .12, new), 0, 1) * 255)
    return out


def folded(p, tri, normal):
    """减面时翻折过去的面：面朝的方向和点上记的方向相反。从外头看进去是衣服里头的黑，像一道黑印。"""
    f = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    size = np.linalg.norm(f, axis=1)
    return ((f / (size[:, None] + 1e-12) * normal[tri].mean(1)).sum(1) < -.05) & (size > 3e-6)


def iron(path):
    """把翻折的面抚平：只动这些面上的点，往周围点的当中挪；越抚越多就不动。直接改文件里记的位置。"""
    raw = bytearray(gzip.decompress(Path(path).read_bytes()))
    n = struct.unpack('<I', raw[:4])[0]
    head, base, told = json.loads(raw[4:4 + n]), 4 + n, []
    for name, q in kit(path).items():
        if name != 'body':
            continue
        grid = head['parts'][name]['at']['position']
        low, wide = np.array(grid[1]), np.array(grid[2])
        _, spot = np.unique(np.round(q['position'], 5), axis=0, return_inverse=True)  # 贴图接缝两边是同一个点，要一起动
        spot = spot.ravel()
        m = spot.max() + 1
        p = np.zeros((m, 3))
        p[spot] = q['position']
        normal = np.zeros((m, 3))
        np.add.at(normal, spot, q['normal'][:, :3].astype(float))
        normal /= np.linalg.norm(normal, axis=1)[:, None] + 1e-9
        tri = spot[q['index']]
        side = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
        side = np.concatenate([side, side[:, ::-1]])
        bad = folded(p, tri, normal)
        first, best, start = bad.sum(), (bad.sum(), p.copy()), p.copy()
        for _ in range(40):
            if not bad.any():
                break
            mean, many = np.zeros((m, 3)), np.zeros(m)
            np.add.at(mean, side[:, 0], p[side[:, 1]])
            np.add.at(many, side[:, 0], 1)
            to = np.unique(tri[bad])
            p[to] += (mean[to] / many[to, None] - p[to]) * .35
            far = p - start
            p = start + far * np.minimum(1, .010 / (np.linalg.norm(far, axis=1) + 1e-12))[:, None]  # 最多挪一厘米，衣服的样子不能变
            bad = folded(p, tri, normal)
            if bad.sum() < best[0]:
                best = (bad.sum(), p.copy())
        if best[0] < first:
            new = np.round(np.clip((best[1][spot] - low) / np.where(wide > 0, wide, 1), 0, 1) * 65535).astype('<u2').tobytes()
            raw[base + grid[0]:base + grid[0] + len(new)] = new
        moved = np.linalg.norm(best[1][spot] - q['position'], axis=1).max() if best[0] < first else 0
        told.append(f'{name} 翻折 {first} → {best[0]}（最多挪 {moved * 1000:.0f} 毫米）')
    Path(path).write_bytes(gzip.compress(bytes(raw), 9, mtime=0))
    print(Path(path).stem, '；'.join(told), flush=True)


def pieces(mask, most):
    """连成一片、又不超过 most 个点的那些小块。"""
    h, w = mask.shape
    tag = np.where(mask, np.arange(1, h * w + 1).reshape(h, w), 0)
    for _ in range(most):  # 一片里都传成最大的号；超过这么长的一定不是小块
        big = np.pad(tag, 1)
        new = np.where(mask, np.maximum.reduce([big[1 + a:h + 1 + a, 1 + b:w + 1 + b] for a in (-1, 0, 1) for b in (-1, 0, 1)]), 0)
        if (new == tag).all():
            break
        tag = new
    _, back, many = np.unique(tag, return_inverse=True, return_counts=True)
    return mask & (many[back.reshape(h, w)] <= most)


def specks(paint, bump, on, most=160):
    """染色的布面上孤零零的小黑块：扣襻另一头陷在布里、只露出一小截，或者褶缝里烘到了别的面。"""
    light, cloth = paint[..., :3].astype(float).mean(2), on & (bump[..., 2] > 150)
    total, many = np.where(cloth, light, 0), cloth.astype(float)
    for axis in (0, 1):  # 周围一圈布的平均明暗
        total, many = (sum(np.roll(q, k, axis) for k in range(-12, 13)) for q in (total, many))
    around = total / np.maximum(many, 1)
    dark = on & (many > 120) & (light < around * .82) & (paint[..., 0] < paint[..., 2].astype(int) * 1.35 + 12)  # 金色的扣子留着
    small = pieces(dark, most)
    for axis in (0, 1):  # 边上半明半暗的一圈也算
        small = np.logical_or.reduce([np.roll(small, k, axis) for k in (-2, -1, 0, 1, 2)])
    return small & on


def upright(path, boxes):
    """点名的范围里，朝向歪得离谱的点（减面留下的）扶正，跟旁边的点一致；位置不动。返回扶正了哪些点。"""
    raw = bytearray(gzip.decompress(Path(path).read_bytes()))
    n = struct.unpack('<I', raw[:4])[0]
    q, one = json.loads(raw[4:4 + n])['parts']['body'], kit(path)['body']
    p, turn = one['position'], one['normal'][:, :3] / 127.
    bent = np.zeros(len(p), bool)
    for x0, x1, y0, y1 in boxes:
        for k in np.where((p[:, 0] > x0) & (p[:, 0] < x1) & (p[:, 1] > y0) & (p[:, 1] < y1) & (p[:, 2] > 0))[0]:
            by = np.median(turn[np.linalg.norm(p - p[k], axis=1) < .03], 0)
            bent[k] = turn[k] @ by < .82 * np.linalg.norm(by) * np.linalg.norm(turn[k])
    grid = np.frombuffer(raw, 'i1', q['n'] * 4, 4 + n + q['at']['normal'][0]).reshape(-1, 4).copy()
    for k in np.where(bent)[0]:
        far = np.linalg.norm(p - p[k], axis=1)
        by = (turn * (np.exp(-(far / .015) ** 2) * (~bent & (far < .04)))[:, None]).sum(0)
        grid[k, :3] = np.round(by / np.linalg.norm(by) * 127)
    at = 4 + n + q['at']['normal'][0]
    raw[at:at + grid.size] = grid.tobytes()
    Path(path).write_bytes(gzip.compress(bytes(raw), 9, mtime=0))
    return bent


def wash(name):
    """把点名的灰印洗掉：先把歪的点扶正，它们周围的凹凸原是替歪点找补的，一并抹平；发暗的颜色换成紧挨着的好布。衣服重导以后才用再跑。"""
    file = HOME / name
    bent, q = upright(f'{file}.bin', STAINS[name]), kit(f'{file}.bin')['body']
    paint, bump = (np.asarray(Image.open(f'{file}_{k}.webp')).copy() for k in 'cn')
    size = paint.shape[0]
    on, spot = raster(q['uv'], q['index'], size, np.concatenate([q['position'], bent[:, None]], 1))
    grow = lambda mask, k: np.logical_or.reduce([np.roll(mask, (a, b), (0, 1)) for a in range(-k, k + 1) for b in range(-k, k + 1)])
    flat = on & (spot[..., 3] > 1e-6)
    thin = np.zeros_like(on)  # 接缝上有的面细成一条线，在贴图上没有面积，取色取到了空隙里
    dark, done = np.zeros_like(on), 0
    fill = paint.copy()
    for x0, x1, y0, y1 in STAINS[name]:
        for t in q['index']:
            m, (a, b, c) = q['position'][t].mean(0), q['uv'][t] * size
            if x0 < m[0] < x1 and y0 < m[1] < y1 and m[2] > 0 and abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 12:
                for e, g in ((a, b), (b, c), (c, a)):
                    for k in np.linspace(0, 1, 60):
                        u, v = e + (g - e) * k
                        thin[min(size - 1, int(size - v)), min(size - 1, int(u))] = True
        box = on & (spot[..., 0] > x0) & (spot[..., 0] < x1) & (spot[..., 1] > y0) & (spot[..., 1] < y1) & (spot[..., 2] > 0)
        light = paint[..., :3].astype(float).mean(2)
        good = box & (light > np.percentile(light[box], 60) * .97)
        spots, cloth = spot[good][:, :3], paint[good]
        bad = (grow(box & ~good, 2) | grow(thin, 1)) & box
        for y, x in zip(*np.where(bad)):
            by = np.argsort(((spots - spot[y, x, :3]) ** 2).sum(1))[:40]
            fill[y, x] = np.median(cloth[by], 0)
        gap = grow(thin, 1) & ~on & ~dark
        fill[gap], bump[gap] = np.median(cloth, 0), np.median(bump[good], 0)
        bump[bad, 2] = np.median(bump[good][:, 2])  # 布的记号也补上，不然不跟着染色，成了白点
        dark |= bad | gap
        done += (bad | gap).sum()
    paint[dark] = fill[dark]
    bump[flat | (grow(thin, 1) & dark & on), :2] = 128
    rim = grow(flat | dark, 3) & ~on & ~dark  # 接缝外沿跟着补，不然缝上还是一条线
    y, x = nearest(on)
    paint[rim], bump[rim] = paint[y, x][rim], bump[y, x][rim]
    Image.fromarray(paint).save(f'{file}_c.webp', quality=90, method=6, exact=True)
    Image.fromarray(bump).save(f'{file}_n.webp', quality=90, method=6)
    print(f'{name}：扶正 {bent.sum()} 点，洗掉 {done} 处颜色，抹平 {flat.sum()} 处凹凸', flush=True)


def mend(name, look=False):
    file = HOME / name
    parts = kit(f'{file}.bin')
    paint, bump = (np.asarray(Image.open(f'{file}_{k}.webp').convert('RGBA' if k == 'c' and Image.open(f'{file}_{k}.webp').mode == 'RGBA' else 'RGB')) for k in 'cn')
    size = paint.shape[0]
    on = np.zeros((size, size), bool)
    for part, q in parts.items():
        if '~' not in part and part != 'gear':
            on |= raster(q['uv'], q['index'], size)
    tilt = np.hypot(*np.moveaxis(bump[..., :2] / 127.5 - 1, 2, 0))
    lost, bent = on & (paint[..., :3].astype(int).sum(2) <= 9), on & (tilt > .95)  # 没烘着的；凹凸歪到贴边的，是烘到了别的面上
    say = f'{name}：没烘着 {lost.sum()}，凹凸烘歪 {bent.sum()}，空处黑底 {((paint[..., :3].astype(int).sum(2) <= 9) & ~on).mean():.0%}'
    if not look:
        y, x = nearest(on & ~lost)
        paint = paint[y, x]
        y, x = nearest(on & ~lost & ~bent)
        bump = marks(bump[y, x]) if name.startswith('people') else bump[y, x]
        if name in BUTTONED:
            dirt = specks(paint, bump, on)
            y, x = nearest(on & ~dirt)
            paint, bump, say = paint[y, x], bump[y, x], f'{say}，小黑块 {dirt.sum()}'
        Image.fromarray(paint).save(f'{file}_c.webp', quality=84, method=6, exact=True)
        Image.fromarray(bump).save(f'{file}_n.webp', quality=86, method=6)
    print(say, flush=True)
    if not look:
        iron(f'{file}.bin')


if __name__ == '__main__':
    names = [q for q in sys.argv[1:] if q not in ('look', 'flat', 'wash')]
    every = [Path(q).relative_to(HOME).with_suffix('').as_posix() for d in ('people', 'qing') for q in sorted(glob.glob(str(HOME / d / '*.bin'))) if not q.endswith('gear.bin')]
    for one in names or every:
        if 'wash' in sys.argv[1:]:
            wash(one)
            continue
        iron(HOME / f'{one}.bin') if 'flat' in sys.argv[1:] else mend(one, 'look' in sys.argv[1:])
