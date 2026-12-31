"""省面的树（~mid）叶片抽掉一半以后，有几片孤零零悬在半空，把它们去掉：只改这几片的面，别的一个字节不动。
python scripts/walk/tree_mend.py ；重跑 tree_shapes.py 以后再跑一遍。再跑一次不会多改。"""
import gzip
import json
import struct
from pathlib import Path

import numpy as np

FILE = Path(__file__).resolve().parents[2] / 'public/walk/trees/shapes.bin'
GAP = {'liu2': .4}  # 柳条本来就一根根挂着，离得很远的才算


def main():
    raw = bytearray(gzip.decompress(FILE.read_bytes())); size = struct.unpack('<I', raw[:4])[0]; head = json.loads(raw[4:4 + size]); base = 4 + size
    s = np.array([(i / 4, j / 4) for i in range(5) for j in range(5)]); mix = np.stack([(1 - s[:, 0]) * (1 - s[:, 1]), s[:, 0] * (1 - s[:, 1]), (1 - s[:, 0]) * s[:, 1], s[:, 0] * s[:, 1]], 1)

    def points(part):
        at, low, wide = part['at']['position']; return np.frombuffer(raw, '<u2', part['n'] * 3, base + at).reshape(-1, 3) / 65535 * np.array(wide) + np.array(low)
    for name in ('huai3', 'yu2', 'liu2'):
        part = head['parts'][f'{name}~mid|leaf']; bark = points(head['parts'][f'{name}~mid|bark']); leaf = np.einsum('sk,nkd->nsd', mix, points(part).reshape(-1, 4, 3)); heart = leaf[:, 12]; gap = GAP.get(name, .2); n = len(leaf)
        near = lambda i, j: ((leaf[i][:, None] - leaf[j][None]) ** 2).sum(2).min() < gap ** 2
        # 从树干出发，一片连一片；连不上的就是悬着的。
        held = {i for i in range(n) if ((bark - heart[i]) ** 2).sum(1).min() < .25 or ((bark[:, None] - leaf[i][[2, 7]]) ** 2).sum(2).min() < .1225}; todo = list(held)
        while todo:
            i = todo.pop()
            for j in np.nonzero(((heart - heart[i]) ** 2).sum(1) < (12 if name == 'liu2' else 6.25))[0]:
                if int(j) not in held and near(i, j):
                    held.add(int(j)); todo.append(int(j))
        lost = [i for i in range(n) if i not in held]; wide = 2 if part['n'] < 65536 else 4; index = np.frombuffer(raw, f'<u{wide}', part['i'], base + part['index']).reshape(-1, 3).copy()
        assert len(lost) < 6, (name, len(lost))
        for i in lost:
            index[(index // 4 == i).any(1)] = i * 4
        raw[base + part['index']:base + part['index'] + index.nbytes] = index.tobytes(); print(name, '去掉', len(lost), '片', heart[lost].round(1).tolist())
    FILE.write_bytes(gzip.compress(bytes(raw), 9, mtime=0))


main()
