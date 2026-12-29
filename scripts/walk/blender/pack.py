"""把 write() 写出的 .bin 再排一遍，压得更小：三角形挨着排、顶点按用到的先后排，坐标、朝向、颜色、编号都只记和前一个差多少。
形状不变；颜色收到 64 级。读的那头见 src/lib/timeline/walk-kit.ts（文件头里 pack 是 1）。
也能单独用：python pack.py 文件.bin …"""
import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np


def along(tri, n):
    """三角形一个接一个沿着边走，走不动了从最近剩下的接着走。"""
    at = np.argsort(tri.ravel(), kind='stable') // 3
    start = np.concatenate([[0], np.cumsum(np.bincount(tri.ravel(), minlength=n))]).tolist()
    at, T = at.tolist(), tri.tolist()
    done, order, trail, seek = [False] * len(T), [], [], 0
    seen = [-1] * n
    now = 0
    while len(order) < len(T):
        done[now] = True
        order.append(now)
        for v in T[now]:
            seen[v] = len(order)
        trail.append(now)
        best, score = -1, -1
        while trail and best < 0:
            for v in T[trail[-1]]:
                for t in at[start[v]:start[v + 1]]:
                    if not done[t]:
                        k = sum(3 + (seen[q] > len(order) - 12) for q in T[t] if seen[q] >= 0)
                        if k > score:
                            best, score = t, k
            if best < 0:
                trail.pop()
        if best < 0:
            while seek < len(T) and done[seek]:
                seek += 1
            if seek == len(T):
                break
            best = seek
        now = best
    return tri[order]


def pack(path):
    path = Path(path)
    raw = gzip.decompress(path.read_bytes())
    long = struct.unpack('<I', raw[:4])[0]
    head, b = json.loads(raw[4:4 + long]), raw[4 + long:]
    if head.get('pack'):
        return
    body, size = [], 0

    def push(x):
        nonlocal size
        body.append(x)
        size += len(x)
        return size - len(x)

    for item in head['parts'].values():
        n = item['n']
        tri = np.frombuffer(b, '<u2' if n < 65536 else '<u4', item['i'], item['index']).astype('i8').reshape(-1, 3)
        tri = along(tri, n)
        ids = tri.ravel()
        used, first = np.unique(ids, return_index=True)
        order = used[np.argsort(first)]
        back = np.zeros(n, 'i8')
        back[order] = np.arange(len(order))
        ids = back[ids]
        for name, spot in item['at'].items():
            if len(spot) > 1:
                k = len(spot[1])
                v = np.frombuffer(b, '<u2', n * k, spot[0]).reshape(n, k)[order]
                d = np.diff(v, axis=0, prepend=np.zeros((1, k), '<u2')).astype('<i2').astype('i4')
                z = (((d << 1) ^ (d >> 15)) & 65535).T
                spot[0] = push((z & 255).astype('u1').tobytes() + (z >> 8).astype('u1').tobytes())
            else:
                v = np.frombuffer(b, 'u1', n * 4, spot[0]).reshape(n, 4)[order]
                if name == 'color':
                    v = np.minimum(255, np.round(v / 4) * 4).astype('u1')
                spot[0] = push(np.diff(v, axis=0, prepend=np.zeros((1, 4), 'u1')).astype('u1').T.tobytes())
        item['n'] = len(order)
        top = np.maximum.accumulate(np.concatenate([[-1], ids[:-1]])) + 1
        e = top - ids
        item['index'] = push(b''.join((e >> s & 255).astype('u1').tobytes() for s in (0, 8, 16)))
    head['pack'] = 1
    text = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode()
    was = path.stat().st_size
    path.write_bytes(gzip.compress(struct.pack('<I', len(text)) + text + b''.join(body), 9, mtime=0))
    print('重排', path.name, was // 1024, '→', path.stat().st_size // 1024, 'KB', flush=True)


def unpack(path):
    """把压好的 .bin 读回来：头，和 名字 → (点, 朝向, 三角形)，次序和网页里读到的一样。"""
    raw = gzip.decompress(Path(path).read_bytes())
    long = struct.unpack('<I', raw[:4])[0]
    head, b, out = json.loads(raw[4:4 + long]), np.frombuffer(raw, 'u1', offset=4 + long), {}
    for name, item in head['parts'].items():
        n, i = item['n'], item['i']
        at, lo, size = item['at']['position']
        z = b[at:at + n * 6].reshape(2, 3, n).astype('i4')
        z = z[0] | z[1] << 8
        co = (np.cumsum((z >> 1) ^ -(z & 1), axis=1) & 65535).T / 65535 * size + lo
        at = item['at']['normal'][0]
        nor = (np.cumsum(b[at:at + n * 4].reshape(4, n).astype('i4'), axis=1) & 255).T[:, :3].astype('u1').astype('i1') / 127
        e = b[item['index']:item['index'] + i * 3].reshape(3, i).astype('i8')
        e = e[0] | e[1] << 8 | e[2] << 16
        tri, top = np.empty(i, 'i8'), 0
        for j in range(i):
            tri[j] = top - e[j]
            top += e[j] == 0
        out[name] = co, nor, tri.reshape(-1, 3)
    return head, out


def add(path, extra):
    """往压好的 .bin 头里添东西（摆法之类），零件不动。"""
    raw = gzip.decompress(Path(path).read_bytes())
    long = struct.unpack('<I', raw[:4])[0]
    text = json.dumps({**json.loads(raw[4:4 + long]), **extra}, ensure_ascii=False, separators=(',', ':')).encode()
    Path(path).write_bytes(gzip.compress(struct.pack('<I', len(text)) + text + raw[4 + long:], 9, mtime=0))


if __name__ == '__main__':
    for one in sys.argv[1:]:
        pack(one)
