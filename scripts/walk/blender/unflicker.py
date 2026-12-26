"""不同料子贴在同一个平面上（墙、石、漆、彩画），网页里会抢着显示、一闪一闪。这里把该在外头的那层往外挪一点：
近处的零件挪 1.2 厘米，远处用的（~far）挪 4 厘米。只挪位置，不加面，不动贴图。
导出时自动做（marks_late_lib 的 Marks.save）；也能直接改已有的文件：python scripts/walk/blender/unflicker.py beijing beijing-qing …"""
import collections
import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np

# 谁该在外头：数大的盖数小的。没写的按 4。
RANK = {'water': 0, 'q-pave': 1, 'dark': 1, 'q-wall': 2, 'redwall': 2, 'brick': 2, 'earth': 2, 'q-marble': 3, 'stone': 3, 'lime': 3, 'white': 3, 'tint': 3.5,
        'timber': 4, 'q-lacquer': 4, 'pot': 4.5, 'tile': 4.5, 'q-glaze': 5, 'dou': 5, 'q-paint': 6, 'q-door': 7, 'q-gilt': 8, 'gold': 8, 'q-name': 9}


# 带花样的料子：同一种叠在一起，花样对不上照样闪。
PICTURE = {'q-paint', 'q-door', 'q-name'}


def lift(parts, step=.012, near=.004):
    """parts：[(料子, 位置 N×3, 面 M×3, 明暗 N)]。返回每份料子挪过以后的位置，和挪了多少个面。"""
    import shapely
    T = np.concatenate([p[i] for _, p, i, _ in parts]).astype(float)
    M = np.concatenate([np.full(len(i), k) for k, (_, _, i, _) in enumerate(parts)])
    L = np.concatenate([s[i].mean(1) for _, _, i, s in parts])
    home = np.concatenate([np.arange(len(i)) for _, _, i, _ in parts])
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    a = np.linalg.norm(n, axis=1) / 2
    ok = a > 2e-4
    n = n / np.maximum(1e-12, a * 2)[:, None]
    drawn = np.array([name in PICTURE for name, *_ in parts])[M]
    rank = np.array([RANK.get(name, 4) for name, *_ in parts])[M]
    d = np.einsum('ij,ij->i', T.mean(1), n)
    groups = collections.defaultdict(list)
    for t in np.flatnonzero(ok):
        groups[tuple(np.round(n[t] * 50).astype(int))].append(t)
    over = []  # (上头的面, 底下的面)
    twin = collections.defaultdict(list)
    for g in groups.values():
        if len(g) < 2:
            continue
        g = np.array(g)
        nn = n[g[0]]
        u = np.cross(nn, [0, 1, 0] if abs(nn[1]) < .9 else [1, 0, 0])
        u /= np.linalg.norm(u)
        w = np.cross(nn, u)
        P = shapely.polygons(np.stack([T[g] @ u, T[g] @ w], 2))
        p, q = shapely.STRtree(P).query(P, predicate='intersects')
        m = (p < q) & (np.abs(d[g][p] - d[g][q]) < near)
        p, q = p[m], q[m]
        if not len(p):
            continue
        s = shapely.area(shapely.intersection(P[p], P[q]))
        for x, y, c in zip(g[p], g[q], s):
            if c > 1.5e-4:
                if M[x] == M[y] and ((abs(L[x] - L[y]) <= .1 and not drawn[x]) or c < .12 * min(a[x], a[y])):  # 同一种料子，拼缝上压一丝不管
                    continue
                up = (rank[x], -a[x], x) > (rank[y], -a[y], y)
                over.append((x, y) if up else (y, x))
            elif M[x] == M[y]:
                twin[x].append(y)
                twin[y].append(x)
    level = np.zeros(len(T), int)
    for _ in range(4):
        old = level.copy()
        for x, y in over:
            level[x] = max(level[x], min(3, level[y] + 1))
        todo = [t for t in np.flatnonzero(level > 0)]  # 同一块面拆成的几个三角一起走，免得中间裂开
        while todo:
            t = todo.pop()
            for o in twin[t]:
                if level[o] < level[t]:
                    level[o] = level[t]
                    todo.append(o)
        if (old == level).all():
            break
    out = []
    for k, (_, pos, idx, _) in enumerate(parts):
        move = np.zeros((len(pos), 3))
        high = np.zeros(len(pos))
        for t in np.flatnonzero((M == k) & (level > 0)):
            for v in idx[home[t]]:
                if level[t] > high[v]:
                    high[v] = level[t]
                    move[v] = n[t] * level[t] * step
        out.append(pos + move)
    return out, int((level > 0).sum())


def shade(color, count):
    return np.ones(count) if color is None else np.asarray(color, float)[:, :3].mean(1)


def names_of(keys):
    groups = collections.defaultdict(list)
    for key in keys:
        body, _, paint = key.rpartition('|')
        groups[body].append((key, paint))
    return groups


def lift_parts(parts, log=print):
    """导出前：parts 是 {零件|料子: (各项数据, 面)}。"""
    for body, list_ in names_of(parts).items():
        if body.startswith('·'):
            continue
        rows = [(paint, np.asarray(parts[key][0]['position'], float), np.asarray(parts[key][1]).reshape(-1, 3), shade(parts[key][0].get('color'), len(parts[key][0]['position']))) for key, paint in list_]
        new, count = lift(rows, .04 if body.endswith('~far') else .012)
        for (key, _), pos in zip(list_, new):
            parts[key][0]['position'] = pos
        if count:
            log(body, '错开叠着的面', count)


def file(path):
    raw = gzip.open(path).read()
    long = struct.unpack('<I', raw[:4])[0]
    head, body = json.loads(raw[4:4 + long]), bytearray(raw[4 + long:])
    if head.get('pack'):
        raise SystemExit(f'{path} 是压紧的格式，这里不会改')
    total = 0
    for name, list_ in names_of(head['parts']).items():
        rows = []
        for key, paint in list_:
            it = head['parts'][key]
            at, lo, size = it['at']['position']
            count = it['n']
            pos = np.frombuffer(body, '<u2', count * 3, at).reshape(-1, 3) / 65535 * np.array(size) + np.array(lo)
            idx = np.frombuffer(body, '<u2' if count < 65536 else '<u4', it['i'], it['index']).reshape(-1, 3).astype(int)
            color = it['at'].get('color')
            rows.append((paint, pos, idx, shade(None if color is None else np.frombuffer(body, 'u1', count * 4, color[0]).reshape(-1, 4) / 255, count)))
        new, moved = lift(rows, .04 if name.endswith('~far') else .012)
        total += moved
        if not moved:
            continue
        print(' ', name, moved)
        for (key, _), pos, row in zip(list_, new, rows):
            if np.array_equal(pos, row[1]):
                continue
            spot = head['parts'][key]['at']['position']
            lo, size = pos.min(0), np.maximum(1e-6, np.ptp(pos, 0))
            body[spot[0]:spot[0] + len(pos) * 6] = np.round((pos - lo) / size * 65535).astype('<u2').tobytes()
            spot[1:] = [[round(float(v), 6) for v in lo], [round(float(v), 6) for v in size]]
    text = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    Path(path).write_bytes(gzip.compress(struct.pack('<I', len(text)) + text + bytes(body), 9, mtime=0))
    print(Path(path).name, '一共', total, '个面', Path(path).stat().st_size)


if __name__ == '__main__':
    for one in sys.argv[1:]:
        file(one if one.endswith('.bin') else Path(__file__).resolve().parents[3] / 'public/walk/marks' / f'{one}.bin')
