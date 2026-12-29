"""衣服和配件的贴合：几件东西是分开捏的，减面以后你压我、我戳你。Blender 导出、mend.py 洗过贴图以后跑一遍，可以重复跑；只挪点，不碰贴图。
收底：马褂、袄的下沿拉平，里头的袍子、裙子收在下沿里面，不戳出来。收鞋：鞋面不从袍子前头顶出来。
挂好：朝珠、念珠一颗一颗推到衣服外头刚好贴着；龙华掖进衣襟的一头贴在胸前。
理袖：宽袖垂着的一片全跟小臂走；披帛贴在袖子外头。
用法：python scripts/walk/fit.py    不写名字就是全部；写 qing/ma 只做一件，写 gear 只挂配件"""
import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np

from mend import HOME, kit

# 外头一件的下沿高低、里头一件从哪儿开始放开（米）
LAYERS = {'qing/ma': (.762, .58), 'qing/jia': (None, .58), 'qing/ao': (None, .30), 'qing/gua': (None, .16)}
SHOES = ['qing/ma', 'qing/pao', 'qing/lama', 'qing/gua', 'qing/qi', 'qing/ao']
HANG = {'chaonv': (['qing/qi'], 'bead'), 'chao': (['qing/gua'], 'bead'), 'longhua': (['qing/qi', 'qing/chang'], 'strip')}


def save(path, moved, held=None):
    """把挪过的点写回去，格子重新量；held 是改过的骨头号和分量。朝向跟点上记的相反的面翻过来，不然从外头看是衣服里子的黑。"""
    raw = gzip.decompress(Path(path).read_bytes())
    n = struct.unpack('<I', raw[:4])[0]
    head, data = json.loads(raw[4:4 + n]), bytearray(raw[4 + n:])
    for name, p in moved.items():
        grid = head['parts'][name]['at']['position']
        low, wide = p.min(0), np.ptp(p, 0)
        new = np.round((p - low) / np.where(wide > 0, wide, 1) * 65535).astype('<u2').tobytes()
        data[grid[0]:grid[0] + len(new)] = new
        grid[1], grid[2] = [round(float(q), 6) for q in low], [round(float(q), 6) for q in wide]
        q = head['parts'][name]
        face = np.frombuffer(bytes(data), 'i1', q['n'] * 4, q['at']['normal'][0]).reshape(-1, 4)[:, :3].astype(float)
        kind = '<u2' if q['n'] < 65536 else '<u4'
        tri = np.frombuffer(bytes(data), kind, q['i'], q['index']).reshape(-1, 3).copy()
        out = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
        wrong = (out * face[tri].mean(1)).sum(1) < 0
        tri[wrong] = tri[wrong][:, ::-1]
        data[q['index']:q['index'] + tri.nbytes] = tri.tobytes()
        for kind, new in zip(('bone', 'load'), (held or {}).get(name, ())):
            k = q['at'][kind][0]
            data[k:k + new.size] = new.astype('u1').tobytes()
    text = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    Path(path).write_bytes(gzip.compress(struct.pack('<I', len(text)) + text + bytes(data), 9, mtime=0))


def pieces(q):
    """连在一起的算一块：每个点是哪一块的；接缝两边同一个点的号。"""
    _, spot = np.unique(q['position'].round(5), axis=0, return_inverse=True)
    spot = spot.ravel()
    tri, tag = spot[q['index']], np.arange(spot.max() + 1)
    while True:
        low, new = tag[tri].min(1), tag.copy()
        for k in range(3):
            np.minimum.at(new, tri[:, k], low)
        new = new[new]
        if (new == tag).all():
            return tag[spot], spot
        tag = new


def reach(p, tri, turn, y, wide=.23):
    """从中轴往 turn 这个方向看出去，这件衣服在 y 这么高有多远；看不到是 nan。"""
    a, b, c = (p[tri[:, k]] for k in range(3))
    out = np.full(len(turn), np.nan)
    for i, (t, h) in enumerate(zip(turn, y)):
        near = (np.minimum(np.minimum(a[:, 1], b[:, 1]), c[:, 1]) <= h) & (np.maximum(np.maximum(a[:, 1], b[:, 1]), c[:, 1]) >= h)
        d = np.array([np.sin(t), 0, np.cos(t)])
        e, f, s = b[near] - a[near], c[near] - a[near], np.array([0, h, 0]) - a[near]
        g = np.cross(d, f)
        det = (e * g).sum(1)
        det = np.where(np.abs(det) < 1e-12, np.nan, det)
        u, r = (s * g).sum(1) / det, np.cross(s, e)
        v, far = (r @ d) / det, (f * r).sum(1) / det
        hit = (u >= -.001) & (v >= -.001) & (u + v <= 1.001) & (far > .02) & (far < wide)
        if hit.any():
            out[i] = far[hit].max()
    return out


def rim(q, own, spot, top):
    """敞着口的边：只属于一个面的棱两头的点。"""
    tri = spot[q['index'][own[q['index']].all(1)]]
    side = np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1)
    line, many = np.unique(side, axis=0, return_counts=True)
    return np.isin(spot, line[many == 1]) & own & (q['position'][:, 1] < top)


def tidy(name):
    path, moved, say = HOME / f'{name}.bin', {}, []
    for part, q in kit(path).items():
        if not part.startswith('body'):
            continue
        p = q['position'].copy()
        tag, spot = pieces(q)
        trunk = q['bone'][:, 0]
        sizes = {t: (tag == t).sum() for t in np.unique(tag[(trunk == 0) | (trunk == 1)])}
        cloth = [t for t in sizes if p[tag == t, 1].min() < .85 and np.ptp(p[tag == t, 0]) > .25]
        coat = max(cloth, key=lambda t: p[tag == t, 1].max())
        inner = [t for t in cloth if t != coat and p[tag == t, 1].max() < 1]
        own = tag == coat
        inner.sort(key=lambda t: -np.ptp(p[tag == t, 1]))
        if name in LAYERS and inner:
            hem, loose = LAYERS[name]
            edge = rim(q, own, spot, p[own, 1].min() + .06)
            hem = hem or float(np.median(p[edge, 1]))
            slit = np.abs(p[:, 1] - hem) < .045
            p[edge & slit, 1] = hem
            tri, kind = q['index'][own[q['index']].all(1)], tag == inner[0]
            turn = np.linspace(-np.pi, np.pi, 180, endpoint=False)
            rows = []
            for h in (hem + .010, max(hem + .03, p[kind, 1].max())):  # 下沿、里头一件的顶上各量一圈，当中按高低匀
                far = reach(p, tri, turn, np.full(180, h))
                good = ~np.isnan(far)
                far = np.interp(turn, turn[good], far[good], period=2 * np.pi)
                rows.append(np.minimum.reduce([np.roll(far, k) for k in range(-3, 4)]))
            to = np.where(kind & (p[:, 1] > loose))[0]
            a, r, y = np.arctan2(p[to, 0], p[to, 2]), np.hypot(p[to, 0], p[to, 2]), p[to, 1]
            most, high = (np.interp(a, turn, row, period=2 * np.pi) for row in rows)
            above = np.clip((y - hem) / max(.02, p[kind, 1].max() - hem), 0, 1)
            most = np.minimum(most, most + (high - most) * above) - .008 * np.minimum(1, above * 4)
            up = np.clip((y - loose) / (hem - .01 - loose), 0, 1)
            full = most - .010
            want = r + (np.maximum(r, full - (full - r) * .25) - r) * np.where(r > full * .5, up * up * (3 - 2 * up), 0)  # 缩进去的放宽，褶子留一点
            cap = most - .007 + np.maximum(0, hem - .035 - y) * .7
            want = np.minimum(want, cap)
            p[to, 0] *= want / r
            p[to, 2] *= want / r
            deep, left = q['index'][kind[q['index']].all(1)], 0
            for turn_ in range(24):  # 点都收进去了，面还可能从两点当中鼓出来：一圈圈查，露出来的地方再收
                shut, left = np.ones(len(p)), 0
                now = np.arctan2(p[:, 0], p[:, 2])
                for h in hem + np.array([.003, .012, .022, .034, .05]):
                    out, own_r = reach(p, tri, turn, np.full(180, h)), reach(p, deep, turn, np.full(180, h))
                    for k in np.where(own_r > np.where(np.isnan(out), rows[0], out) - .003)[0]:
                        near = kind & (np.abs(np.angle(np.exp(1j * (now - turn[k])))) < .13 + .004 * turn_) & (np.abs(p[:, 1] - h) < .06 + .004 * turn_)
                        shut[near] = np.minimum(shut[near], max(.93, ((out[k] if out[k] == out[k] else rows[0][k]) - .005) / own_r[k]))
                        left += 1
                if not left:
                    break
                p[:, 0] *= shut
                p[:, 2] *= shut
            say.append(f'{part} 下沿 {hem:.3f}，拉平 {(edge & slit).sum()} 点，里头挪了 {(np.abs(want - r) > .001).sum()} 点，还露着 {left} 处')
        p, was, left = pleats(q, p, tag, spot)
        if name == 'qing/qi':
            p, ajar, still = nape(q, p, tag, spot)
            say.append(f'{part} 领子里层露着 {ajar} → {still}')
        if name in COLLAR and part == 'body':  # 省面版点太少，一挪就起尖；十三米外也看不出
            p, moved = neckline(q, p, tag, spot, own)
            say.append(f'{part} 领口的台阶抹平，最多挪 {moved * 1000:.1f} 毫米')
            p, ajar, still = collar(q, p, tag, own)
            say.append(f'{part} 白领子戳出来 {ajar} → {still}')
        if name == 'qing/duan':
            p = sash(q, p, tag)
        say.append(f'{part} 翻出来的褶 {was} → {left}')
        if name in SHOES:
            low = min(cloth, key=lambda t: p[tag == t, 1].min())  # 最靠下的那件挡着鞋
            kind, legs = tag == low, np.isin(trunk, (7, 8, 9, 10))
            edge = rim(q, kind, spot, p[kind, 1].min() + .05)
            tri = q['index'][kind[q['index']].all(1)]
            to = np.where(legs & (p[:, 1] > p[kind, 1].min() - .002) & (p[:, 1] < .30))[0]
            a, r = np.arctan2(p[to, 0], p[to, 2]), np.hypot(p[to, 0], p[to, 2])
            level = np.median(p[edge, 1])
            hem = np.array([np.median(p[edge][np.abs(np.angle(np.exp(1j * (np.arctan2(p[edge, 0], p[edge, 2]) - t)))) < .25, 1].tolist() or [level]) for t in a])
            wall = reach(p, tri, a, np.maximum(p[to, 1], hem + .012))
            wall = np.where(np.isnan(wall), 9, wall)
            out = (r > wall - .010) & (p[to, 1] > hem - .006)
            sink = out & (hem > .028)  # 袍子没拖到地：鞋面压到下沿底下；拖到地的：鞋尖收进去
            p[to[sink], 1] = np.minimum(p[to[sink], 1], hem[sink] - .006)
            pull = out & ~sink
            p[to[pull], 0] *= (wall[pull] - .012) / r[pull]
            p[to[pull], 2] *= (wall[pull] - .012) / r[pull]
            say.append(f'{part} 鞋面收 {out.sum()} 点')
        moved[part] = p
    save(path, moved)
    print(name, '；'.join(say), flush=True)


def closest(at, p, tri):
    """面上离 at 最近的点、那一面朝哪。"""
    a, b, c = (p[tri[:, k]] for k in range(3))
    ab, ac, n = b - a, c - a, np.cross(b - a, c - a)
    area = np.linalg.norm(n, axis=1)
    ok = area > 1e-9
    a, b, c, ab, ac, n = a[ok], b[ok], c[ok], ab[ok], ac[ok], n[ok] / area[ok][:, None]
    d = at - a
    flat = at - (d * n).sum(1)[:, None] * n
    best, far, which = None, 9, 0
    v0, v1, v2 = ab, ac, flat - a
    d00, d01, d11, d20, d21 = (v0 * v0).sum(1), (v0 * v1).sum(1), (v1 * v1).sum(1), (v2 * v0).sum(1), (v2 * v1).sum(1)
    k = d00 * d11 - d01 * d01
    v, w = (d11 * d20 - d01 * d21) / k, (d00 * d21 - d01 * d20) / k
    inside = (v >= 0) & (w >= 0) & (v + w <= 1)
    for q, use in ((flat, inside), *((s + np.clip(((at - s) * e).sum(1) / (e * e).sum(1), 0, 1)[:, None] * e, np.ones(len(a), bool)) for s, e in ((a, ab), (a, ac), (b, c - b)))):
        m = np.where(use, np.linalg.norm(q - at, axis=1), 9)
        i = int(m.argmin())
        if m[i] < far:
            best, far, which = q[i], m[i], i
    return best, n[which]


def front(p, tri, x, y):
    """从正前方看，(x, y) 那一点的衣服有多靠前。"""
    a, b, c = (p[tri[:, k]] for k in range(3))
    d = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    d = np.where(np.abs(d) < 1e-12, np.nan, d)
    u = ((b[:, 0] - x) * (c[:, 1] - y) - (b[:, 1] - y) * (c[:, 0] - x)) / d
    v = ((c[:, 0] - x) * (a[:, 1] - y) - (c[:, 1] - y) * (a[:, 0] - x)) / d
    hit = (u >= 0) & (v >= 0) & (u + v <= 1)
    return (u * a[:, 2] + v * b[:, 2] + (1 - u - v) * c[:, 2])[hit].max() if hit.any() else 0.


def over(p, own, body, tri):
    """朝珠绕过肩膀那一段重新走线：胸前的不动，从胸口往上顺着肩膀绕到后颈下面，珠子照原来的次序匀开。"""
    p, mids = p.copy(), {t: (p[own == t].min(0) + p[own == t].max(0)) / 2 for t in np.unique(own)}
    size = {t: np.ptp(p[own == t], 0).max() for t in mids}
    chain = [t for t in mids if size[t] > .0095]  # 小的是垂着的纪念
    chest = max(mids[t][1] for t in chain if mids[t][2] > .06) - .06
    nape = next(mids[t] for t in chain if abs(mids[t][0]) < .004 and mids[t][2] < 0)  # 后颈正中那颗佛头
    for side in (1, -1):
        turn = lambda q: np.arctan2(q[1] - 1.22, q[2])
        mine = sorted((t for t in chain if mids[t][0] * side > .004 and mids[t][1] > chest), key=lambda t: turn(mids[t]))
        if len(mine) < 6:
            continue
        start = mids[mine[0]]
        a0, line = turn(start), []
        for k in np.linspace(0, 1, 60):
            t = a0 + (turn(nape) - a0) * k
            x = side * np.interp(k, [0, .35, .60, .80, .92, 1], [abs(start[0]), .078, .082, .070, .044, .004])
            d, o = np.array([0, np.sin(t), np.cos(t)]), np.array([x, 1.22, 0])
            e, f, s = body[tri[:, 1]] - body[tri[:, 0]], body[tri[:, 2]] - body[tri[:, 0]], o - body[tri[:, 0]]
            g = np.cross(d, f)
            det = (e * g).sum(1)
            det = np.where(np.abs(det) < 1e-12, np.nan, det)
            u, r = (s * g).sum(1) / det, np.cross(s, e)
            v, far = (r @ d) / det, (f * r).sum(1) / det
            hit = (u >= -.001) & (v >= -.001) & (u + v <= 1.001) & (far > .03) & (far < .30)
            if hit.any():
                line.append(o + d * far[hit].max())
        line = np.array(line)
        for _ in range(3):
            line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
        gone = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
        for i, t in enumerate(mine):
            to = np.array([np.interp(gone[-1] * i / (len(mine) - .5), gone, line[:, k]) for k in range(3)])
            p[own == t] += to - mids[t]
    return p


def layers(p, tri, low, high, turns=900, rows=150):
    """从外往里看裙子一圈：每个方向、每个高低最外一层是哪个面、朝里还是朝外，底下第一层朝外的有多远。"""
    r, a = np.hypot(p[:, 0], p[:, 2]), (np.arctan2(p[:, 0], p[:, 2]) / (2 * np.pi) % 1) * turns
    h = (p[:, 1] - low) / (high - low) * rows
    top, who, back, under = np.full((rows, turns), -1.), np.full((rows, turns), -1), np.zeros((rows, turns), bool), np.full((rows, turns), -1.)
    for i, t in enumerate(tri):
        x, y, z = a[t].copy(), h[t], r[t]
        x[x < x.max() - turns / 2] += turns
        d = (x[1] - x[0]) * (y[2] - y[0]) - (y[1] - y[0]) * (x[2] - x[0])
        if abs(d) < 1e-9 or y.max() < 0 or y.min() > rows or np.ptp(x) > turns / 4:
            continue
        u, v = np.meshgrid(np.arange(int(x.min()), int(x.max()) + 1) + .5, np.arange(max(0, int(y.min())), min(rows - 1, int(y.max())) + 1) + .5)
        e = ((x[1] - u) * (y[2] - v) - (y[1] - v) * (x[2] - u)) / d
        f = ((x[2] - u) * (y[0] - v) - (y[2] - v) * (x[0] - u)) / d
        hit = (e >= 0) & (f >= 0) & (e + f <= 1)
        if not hit.any():
            continue
        far, col, row = (e * z[0] + f * z[1] + (1 - e - f) * z[2])[hit], (u[hit] - .5).astype(int) % turns, (v[hit] - .5).astype(int)
        inward = d < 0
        more = far > top[row, col]
        if not inward:
            deep = np.where(more, far, np.maximum(under[row, col], far))
            under[row, col] = deep
        top[row[more], col[more]], who[row[more], col[more]], back[row[more], col[more]] = far[more], i, inward
    return top, who, back & (who >= 0), under


def pleats(q, p, tag, spot):
    """裙褶、袍褶减面以后有的翻了出来，露着里子，看着像一道竖的黑缝：把翻出来的压到底下那层布后面。"""
    cloth = np.isin(tag, [t for t in np.unique(tag) if np.ptp(p[tag == t, 0]) > .25 and p[tag == t, 1].min() < .5]) & (weight(q, [3, 4, 5, 6]) < .3)
    tri = q['index'][cloth[q['index']].all(1) & (p[q['index']][:, :, 1].max(1) < .95)]
    out = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    wrong = (out * q['normal'][tri][:, :, :3].mean(1)).sum(1) < 0
    tri[wrong] = tri[wrong][:, ::-1]
    p, before = p.copy(), 0
    for turn in range(14):
        top, who, back, under = layers(p, tri, .03, .93)
        bad = back & (under > 0) & (top - under < .06)
        before = before or bad.sum()
        if bad.sum() < 6:
            break
        need = np.zeros(spot.max() + 1)
        for k in range(3):
            np.maximum.at(need, spot[tri[who[bad], k]], (top - under)[bad] * .6 + .0015)
        pull = np.minimum(need[spot], .015)
        r = np.maximum(np.hypot(p[:, 0], p[:, 2]), 1e-6)
        p[:, 0] *= 1 - pull / r
        p[:, 2] *= 1 - pull / r
    return p, before, bad.sum()


def nape(q, p, tag, spot):
    """旗装领子的里层从后领、肩窝戳到外面来，露着一块黑：压回去。别的衣服领子单薄，一压就塌，不用。"""
    p, before = p.copy(), 0
    for turn in range(16):
        ok = (np.abs(p[:, 0]) < .085) & (p[:, 1] > 1.36) & (p[:, 1] < 1.48) & (weight(q, [3, 4, 5, 6]) < .3)
        tri = q['index'][ok[q['index']].all(1)].copy()
        out = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
        wrong = (out * q['normal'][tri][:, :, :3].mean(1)).sum(1) < 0
        tri[wrong] = tri[wrong][:, ::-1]
        top, who, back, under = layers(p, tri, 1.38, 1.465, 360, 85)
        bad = back & (under > 0) & (top - under < .020)
        before = before or bad.sum()
        if bad.sum() < 6:
            break
        need = np.zeros(spot.max() + 1)
        for k in range(3):
            np.maximum.at(need, spot[tri[who[bad], k]], (top - under)[bad] * .6 + .0010)
        pull = np.minimum(need[spot], .010)
        r = np.maximum(np.hypot(p[:, 0], p[:, 2]), 1e-6)
        p[:, 0] *= 1 - pull / r
        p[:, 2] *= 1 - pull / r
    return p, before, bad.sum()


COLLAR = ['qing/pao', 'qing/duan', 'qing/gua', 'qing/ma', 'qing/jia']


def neckline(q, p, tag, spot, coat):
    """袍子的领口是顺着布的格子剪出来的，一级一级像台阶：把边上的点挪到一条平滑的曲线上，三厘米以内的布和里子跟着匀过去。"""
    p, size = p.copy(), spot.max() + 1
    side = np.sort(np.concatenate([spot[q['index']][:, k] for k in ([0, 1], [1, 2], [2, 0])]), 1)
    line, many = np.unique(side, axis=0, return_counts=True)
    where, own = np.zeros((size, 3)), np.zeros(size, bool)
    where[spot], own[spot] = p, coat
    rim = np.unique(line[many == 1])
    rim = rim[own[rim] & (where[rim, 1] > 1.435) & (np.abs(where[rim, 0]) < .1)]
    if len(rim) < 12:
        return p, 0.
    at = where[rim]
    a = np.arctan2(at[:, 0], -at[:, 2])
    o = np.argsort(a)
    grid = np.linspace(-np.pi, np.pi, 361)[:-1]
    bell = np.exp(-.5 * (np.angle(np.exp(1j * grid)) / .20) ** 2)
    bell = np.fft.fft(np.fft.ifftshift(bell / bell.sum()))
    even = lambda v: np.interp(a, grid, np.fft.ifft(np.fft.fft(np.interp(grid, a[o], v[o], period=2 * np.pi)) * bell).real, period=2 * np.pi)
    r = np.hypot(at[:, 0], at[:, 2])
    to = np.stack([np.sin(a) * even(r), even(at[:, 1]), -np.cos(a) * even(r)], 1)
    move = to - at
    band = [t for t in np.unique(tag) if 1.405 < p[tag == t, 1].min() < 1.43 and p[tag == t, 1].max() < 1.53]
    for i in np.where((p[:, 1] > 1.38) & ~np.isin(tag, band))[0]:
        d = np.linalg.norm(at - p[i], axis=1)
        w = np.exp(-.5 * (d / .006) ** 2) + 1e-12
        ease = np.clip(1 - d.min() / .03, 0, 1)
        p[i] += (move * w[:, None]).sum(0) / w.sum() * ease * ease * (3 - 2 * ease) if d.min() > 1e-6 else move[d.argmin()]
    return p, float(np.linalg.norm(move, axis=1).max())


def collar(q, p, tag, coat):
    """立领的下半截从后领口戳到衣服外头，背后露出一块方的白领子：后半圈收到衣服里头，露在领口上面的一截跟着靠，越往上动得越少。"""
    p = p.copy()
    band = [t for t in np.unique(tag) if 1.405 < p[tag == t, 1].min() < 1.43 and p[tag == t, 1].max() < 1.53 and np.ptp(p[tag == t, 0]) > .08 and p[tag == t, 2].min() < -.06]
    if not band:
        return p, 0, 0
    band = tag == max(band, key=lambda t: (tag == t).sum())
    turn, rows = np.radians(np.arange(80, 281, 3)), np.arange(1.417, 1.476, .004)
    wall = lambda own: np.stack([reach(p, q['index'][own[q['index']].all(1)], turn, np.full(len(turn), h)) for h in rows])
    robe = wall(coat)
    ajar = lambda: np.nan_to_num(wall(band) - robe, nan=-1.)
    over = first = ajar()
    lining = np.isin(tag, [t for t in np.unique(tag) if 1.35 < p[tag == t, 1].min() < 1.405 and p[tag == t, 1].max() < 1.47])  # 贴着衣服的一层里子，也往里让四毫米
    lining |= band & ((p[:, 0] * q['normal'][:, 0] + p[:, 2] * q['normal'][:, 2]) < 0)  # 领子自己的里层
    far = np.maximum(np.hypot(p[:, 0], p[:, 2]), 1e-6)
    sink = .004 * lining * np.clip(-p[:, 2] / .03, 0, 1)
    p[:, 0] *= 1 - sink / far
    p[:, 2] *= 1 - sink / far
    neck = np.array([rows[~np.isnan(c)].max() if (~np.isnan(c)).any() else 1.44 for c in robe.T])
    a, side = np.arctan2(p[:, 0], p[:, 2]) % (2 * np.pi), None
    side = np.clip((np.abs(np.angle(np.exp(1j * a))) - np.radians(85)) / np.radians(25), 0, 1)
    for _ in range(4):
        need = np.clip(over.max(0) + .004, 0, .02)
        need = np.maximum.reduce([np.roll(need, k) for k in (-1, 0, 1)])
        pull = np.interp(a, turn, need) * side * (1 - .8 * np.clip((p[:, 1] - np.interp(a, turn, neck)) / .035, 0, 1)) * band
        r = np.maximum(np.hypot(p[:, 0], p[:, 2]), 1e-6)
        p[:, 0] *= 1 - pull / r
        p[:, 2] *= 1 - pull / r
        over = ajar()
        if (over[:, 8:-8] < -.001).all():
            break
    return p, int((first > 0).sum()), int((over[:, 8:-8] > 0).sum())


def corner(q, p, tag, spot):
    """侍卫的甲片从肩头的袖子底下顶出几个小角来：照最近的袖子面，压到底下五毫米。"""
    p, coat = p.copy(), None
    wide = [t for t in np.unique(tag) if np.ptp(p[tag == t, 0]) > .25 and (tag == t).sum() > 60 and p[tag == t, 1].max() > 1.3]
    arm = weight(q, [3, 4, 5, 6])
    coat = max(wide, key=lambda t: (arm[tag == t] > .5).sum())
    tri = q['index'][(tag == coat)[q['index']].all(1)]
    body = (p, tri)
    to = (tag != coat) & (np.abs(p[:, 0]) > .140) & (p[:, 1] > 1.32) & (p[:, 1] < 1.44) & (np.abs(p[:, 2]) < .055)
    n = 0
    for s in np.unique(spot[to]):
        mine = np.where((spot == s) & to)[0]
        at, face = closest(p[mine[0]], p, tri)
        away = (p[mine[0]] - at) @ face
        if away > -.005:
            p[mine] = at - face * .005
            n += 1
    return p, n


def sash(q, p, tag):
    """短袍的腰带：减面以后上下沿缺一块翘一块，里外两层互相戳。照衣服的腰身重新围一圈，沿口拉平；飘带垂到下摆那一段放到衣服外头，末端剪齐。"""
    p = p.copy()
    band = [t for t in np.unique(tag) if (tag == t).sum() > 40 and p[tag == t, 1].min() > .95 and p[tag == t, 1].max() < 1.08 and np.ptp(p[tag == t, 0]) > .25]
    if not band:
        return p
    own, coat = tag == band[0], tag == max(np.unique(tag), key=lambda t: (tag == t).sum())
    r, a = np.hypot(p[:, 0], p[:, 2]), np.arctan2(p[:, 0], p[:, 2])
    low, high = np.percentile(p[own, 1], [12, 88])
    turn = np.linspace(-np.pi, np.pi, 72, endpoint=False)
    apart = lambda t: np.abs(np.angle(np.exp(1j * (a - t))))
    out = (q['normal'][:, 0] * p[:, 0] + q['normal'][:, 2] * p[:, 2]) > 0
    waist = own & out  # 腰带底下的衣服导出时剪掉了，照腰带自己外面一层的大样子
    size = np.array([np.percentile(r[waist & (apart(t) < .2)], 70) if (waist & (apart(t) < .2)).any() else np.nan for t in turn])
    size = np.interp(turn, turn[~np.isnan(size)], size[~np.isnan(size)], period=2 * np.pi)
    for _ in range(3):
        size = (np.roll(size, 1) + size * 2 + np.roll(size, -1)) / 4
    want = np.interp(a, turn, size, period=2 * np.pi)
    new = np.where(out, want + .001, want - .011)
    tall = (p[:, 1] - low) / (high - low)
    p[own, 1] = np.where(tall < .35, low - .002, np.where(tall > .65, high + .002, p[:, 1]))[own]
    p[own, 0] *= (new / r)[own]
    p[own, 2] *= (new / r)[own]
    seam = own & (p[:, 2] < 0) & (np.abs(p[:, 0]) < .022)  # 后腰的接头搭上
    p[seam, 2] -= np.where(p[seam, 0] > 0, .0015, 0)
    p[seam, 0] = np.where(p[seam, 0] > 0, -.006, .006)
    tri, hem = q['index'][coat[q['index']].all(1)], p[coat, 1].min()
    for t in np.unique(tag):
        tail = tag == t
        if t == band[0] or p[tail, 1].max() > 1.06 or p[tail, 1].min() < .4 or p[tail, 2].min() < .10 or np.abs(p[tail, 0]).max() > .08:
            continue
        for h in np.unique(p[tail, 1].round(2)):
            row = tail & (np.abs(p[:, 1] - h) <= .006)
            wall = max(front(p, tri, x, y) for x in np.linspace(p[row, 0].min() - .004, p[row, 0].max() + .004, 5) for y in ((h, h - .02, h + .02) if h > hem + .03 else (hem + .006, hem + .02, hem + .04)))
            lift = max(wall + .003 - p[row, 2].min(), 0)
            p[row, 2] += lift
        end = p[tail, 1].min()
        if np.ptp(p[tail, 1]) > .2:
            p[tail & (p[:, 1] < end + .014), 1] = end + .007
    return p


def weight(q, bones):
    load = q['load'] / np.maximum(q['load'].sum(1, keepdims=True), 1)
    return np.where(np.isin(q['bone'], bones), load, 0).sum(1)


def sleeves(q, spot):
    """宽袖垂着的一片里，有些点让身子牵住了：手一放下，袖子就扯出一条。顺着布面从袖子往里找，改成跟小臂走。"""
    p, tri, bone, many = q['position'], spot[q['index']], q['bone'].copy(), 0
    r = np.maximum(np.hypot(p[:, 0], p[:, 2]), 1e-6)
    faces_out = (q['normal'][:, 0] * p[:, 0] + q['normal'][:, 2] * p[:, 2]) / 127 / r > .4
    for side, upper, fore in ((1, 3, 4), (-1, 5, 6)):
        out = p[:, 0] * side
        free = (out > .09) & (p[:, 1] < 1.06) & (p[:, 1] > .5) & (p[:, 2] > .05) | (out > .095) & (p[:, 1] < 1.17) & (p[:, 1] > 1) & (p[:, 2] > .125)
        on, ok = np.zeros(spot.max() + 1, bool), np.zeros(spot.max() + 1, bool)
        on[spot[free & (weight(q, [fore]) > .98)]] = ok[spot[free]] = True
        while True:
            new = on.copy()
            new[tri[on[tri].any(1)].ravel()] = True
            new &= ok
            if (new == on).all():
                break
            on = new
        arm = weight(q, [upper, fore])
        mine = on[spot] & free & (arm < .98) & ~(faces_out & (arm < .02))
        whole = np.zeros(spot.max() + 1)
        whole[spot] = np.where(mine, 1, arm)
        round_, n = np.zeros(len(whole)), np.zeros(len(whole))
        for a, b in ((0, 1), (1, 2), (2, 0), (1, 0), (2, 1), (0, 2)):
            np.add.at(round_, tri[:, a], whole[tri[:, b]])
            np.add.at(n, tri[:, a], 1)
        mine |= on[spot] & free & (arm < .98) & ((round_ / np.maximum(n, 1))[spot] > .55)  # 四周都是袖子，单它一个不是
        bone[mine] = np.where(np.isin(bone[mine], (upper, fore)), bone[mine], fore)
        many += mine.sum()
    return bone, many


def shawl(q, tag, spot):
    """披帛：搭在胳膊上的一段贴着袖子外头、跟着袖子动，垂下来的两头跟着小臂。返回新的点、骨头、分量。"""
    p, bone, load = q['position'].copy(), q['bone'].copy(), q['load'].copy()
    strip = [t for t in np.unique(tag) if np.ptp(p[tag == t, 0]) > .5 and .2 < p[tag == t, 1].min() < .4 and p[tag == t, 1].max() < 1.36]
    if not strip:
        return None
    mine = tag == strip[0]
    if weight(q, [4, 6])[mine & (p[:, 1] < .6)].mean() > .5:  # 已经理过了
        return None
    coat = max((t for t in np.unique(tag) if t != strip[0]), key=lambda t: (tag == t).sum())
    cloth = np.isin(tag, [coat] + [t for t in np.unique(tag) if .10 < np.abs(p[tag == t, 0]).min() and p[tag == t, 1].min() < .8])
    tri = q['index'][cloth[q['index']].all(1)]
    normal = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    turned = (normal * q['normal'][tri][:, :, :3].mean(1)).sum(1) < 0
    tri, normal = np.where(turned[:, None], tri[:, ::-1], tri), np.where(turned[:, None], -normal, normal)
    mid = p[tri].mean(1) * [1, 0, 1] - [0, 0, .02]
    away = (normal * mid).sum(1) / np.maximum(np.linalg.norm(normal, axis=1) * np.linalg.norm(mid, axis=1), 1e-9)
    outer = tri[(away > .1) & (p[tri][:, :, 1].max(1) > .55)]
    ids = np.unique(spot[mine])
    first = np.array([np.where(spot == i)[0][0] for i in ids])
    at, start = p[first].copy(), p[first].copy()
    edges = np.searchsorted(ids, spot[q['index'][mine[q['index']].all(1)]])
    pair = np.concatenate([edges[:, [0, 1]], edges[:, [1, 2]], edges[:, [2, 0]]])
    pair = np.concatenate([pair, pair[:, ::-1]])
    for turn in range(10):
        gone = at - start
        if turn:
            total, n = np.zeros_like(gone), np.zeros(len(gone))
            np.add.at(total, pair[:, 0], gone[pair[:, 1]])
            np.add.at(n, pair[:, 0], 1)
            at = start + (gone * .5 + total / np.maximum(n, 1)[:, None] * .5)
        for i, one in enumerate(at):
            if one[1] < .60:
                continue
            best, n = closest(one, p, outer)
            deep = (one - best) @ n
            if deep < .020 and np.linalg.norm(one - best) < .09:
                at[i] = best + n * .020
    where = np.searchsorted(ids, spot[mine])
    p[mine] = at[where]
    near = np.where(cloth)[0]
    whole = np.zeros((len(near), 11))
    for k in range(4):
        np.add.at(whole, (np.arange(len(near)), q['bone'][near, k]), q['load'][near, k] / np.maximum(q['load'][near].sum(1), 1))
    new = np.zeros((len(ids), 11))
    for i, one in enumerate(at):
        far = np.linalg.norm(p[near] - one, axis=1)
        by = np.argsort(far)[:8]
        new[i] = (whole[by] / (far[by, None] + .004)).sum(0)
        hang = np.clip((1.0 - one[1]) / .08, 0, 1)
        tail = np.zeros(11)
        tail[4 if one[0] > 0 else 6] = new[i].sum()
        new[i] = new[i] * (1 - hang) + tail * hang
    new /= new.sum(1, keepdims=True)
    for _ in range(3):
        total, n = np.zeros_like(new), np.zeros(len(new))
        np.add.at(total, pair[:, 0], new[pair[:, 1]])
        np.add.at(n, pair[:, 0], 1)
        new = new * .5 + total / np.maximum(n, 1)[:, None] * .5
    four = np.argsort(-new, 1)[:, :4]
    part = np.take_along_axis(new, four, 1)
    part = np.round(part / part.sum(1, keepdims=True) * 255)
    part[:, 0] += 255 - part.sum(1)
    bone[mine], load[mine] = four[where], part[where]
    return p, bone, load, np.linalg.norm(at - start, axis=1).max()


def folk(name):
    """清以前的人：宽袖、披帛。"""
    path, moved, held, say = HOME / f'{name}.bin', {}, {}, []
    raw = gzip.decompress(path.read_bytes())
    wide = json.loads(raw[4:4 + struct.unpack('<I', raw[:4])[0]]).get('arm') == 'wide'
    for part, q in kit(path).items():
        if not part.startswith('body'):
            continue
        q = {k: np.array(v) for k, v in q.items()}
        tag, spot = pieces(q)
        if wide:
            q['bone'], many = sleeves(q, spot)
            say.append(f'{part} 袖子改 {many} 点')
        if 'consort' in name and (got := shawl(q, tag, spot)):
            q['position'], q['bone'], q['load'], most = got
            say.append(f'披帛最多挪 {most * 1000:.0f} 毫米')
        q['position'], was, left = pleats(q, q['position'], tag, spot)
        say.append(f'翻出来的褶 {was} → {left}')
        if 'guard' in name:
            q['position'], n = corner(q, q['position'], tag, spot)
            say.append(f'甲片角压进袖子 {n} 点')
        moved[part], held[part] = q['position'], (q['bone'], q['load'])
    if moved:
        save(path, moved, held)
        print(name, '；'.join(say), flush=True)


def outside(q):
    """衣服上身的那几块：点、朝外的面。"""
    p, (tag, _) = q['position'], pieces(q)
    whole = [t for t in np.unique(tag) if p[tag == t, 1].max() > 1.40 and (tag == t).sum() > 150]
    tri = q['index'][np.isin(tag[q['index'][:, 0]], whole)]
    turned = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    return p, np.where(((turned * q['normal'][tri][:, :, :3].mean(1)).sum(1) < 0)[:, None], tri[:, ::-1], tri)


def hang():
    path, moved = HOME / 'qing' / 'gear.bin', {}
    have = kit(path)
    for thing, (bodies, how) in HANG.items():
        worn = [outside(kit(HOME / f'{body}.bin')['body']) for body in bodies]
        for part in (thing, f'{thing}~far'):
            g = have[part]
            p, (own, spot) = g['position'].copy(), pieces(g)
            if how == 'bead':
                p = over(p, own, *worn[0])
                old = p.copy()
                for t in np.unique(own):
                    mid, size = (old[own == t].min(0) + old[own == t].max(0)) / 2, np.ptp(old[own == t], 0).max() / 2
                    at, n = closest(mid, *worn[0])
                    p[own == t] += at + n * min(size, .009) * .85 - mid
            else:
                ends = [t for t in np.unique(own) if np.ptp(p[own == t, 0]) < .07 and p[own == t, 2].min() > .02]
                tail = np.isin(own, ends)  # 掖进衣襟的那一头：整条平着往后靠，厚薄不变
                if not tail.any():
                    continue
                rows = np.linspace(p[tail, 1].min(), p[tail, 1].max(), 9)
                away = []
                for h in rows:
                    near = tail & (np.abs(p[:, 1] - h) <= max(.010, np.abs(p[tail, 1] - h).min() + .001))
                    x, z = p[near, 0].mean(), p[near, 2].min()
                    away.append(max(front(*one, x + dx, h) for one in worn for dx in (-.008, 0, .008)) + .0025 - z)
                p[tail, 2] += np.interp(p[tail, 1], rows, away)
            moved[part] = p
            print(part, f'最多挪 {np.linalg.norm(p - g["position"], axis=1).max() * 1000:.0f} 毫米', flush=True)
    save(path, moved)


if __name__ == '__main__':
    names = sys.argv[1:]
    for one in names or [*sorted({*LAYERS, *SHOES, 'qing/duan', 'qing/chang'}), *(f'people/{f.stem}' for f in sorted((HOME / 'people').glob('*.bin')))]:
        if one.startswith('people/'):
            folk(one)
        elif one != 'gear':
            tidy(one)
    if not names or 'gear' in names:
        hang()
