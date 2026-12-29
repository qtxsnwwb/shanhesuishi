"""把压好的零件拆成整数再合上：删几个三角形、添几个，剩下的点一个数都不变。graft.py 换整件，这里改一件里的一部分。"""
import numpy as np


def read(item, bits):
    """返回 {名字: 整数数组 (n, k)} 和三角形。"""
    n, out = item['n'], {}
    for name, spot in item['at'].items():
        b = np.frombuffer(bits[name], 'u1')
        if len(spot) > 1:
            k = len(spot[1])
            z = b.reshape(2, k, n).astype('i4')
            z = z[0] | z[1] << 8
            out[name] = (np.cumsum((z >> 1) ^ -(z & 1), axis=1) & 65535).T
        else:
            out[name] = (np.cumsum(b.reshape(4, n).astype('i4'), axis=1) & 255).T
    e = np.frombuffer(bits['index'], 'u1').reshape(3, item['i']).astype('i8')
    e = e[0] | e[1] << 8 | e[2] << 16
    tri, top = np.empty(len(e), 'i8'), 0
    for j, v in enumerate(e.tolist()):
        tri[j] = top - v
        top += v == 0
    return out, tri.reshape(-1, 3)


def write(item, at, tri):
    """点按用到的先后重排，写回原来的格式。返回原始字节；item 的 n、i 一并改掉。"""
    ids = tri.ravel()
    used, first = np.unique(ids, return_index=True)
    order = used[np.argsort(first)]
    back = np.zeros(int(ids.max()) + 1, 'i8')
    back[order] = np.arange(len(order))
    ids, bits = back[ids], {}
    for name, v in at.items():
        v = v[order]
        if len(item['at'][name]) > 1:
            d = np.diff(v.astype('<u2'), axis=0, prepend=np.zeros((1, v.shape[1]), '<u2')).astype('<i2').astype('i4')
            z = (((d << 1) ^ (d >> 15)) & 65535).T
            bits[name] = (z & 255).astype('u1').tobytes() + (z >> 8).astype('u1').tobytes()
        else:
            bits[name] = np.diff(v.astype('u1'), axis=0, prepend=np.zeros((1, 4), 'u1')).astype('u1').T.tobytes()
    item['n'], item['i'] = len(order), len(ids)
    top = np.maximum.accumulate(np.concatenate([[-1], ids[:-1]])) + 1
    e = top - ids
    bits['index'] = b''.join((e >> s & 255).astype('u1').tobytes() for s in (0, 8, 16))
    return bits


def real(item, at, name):
    lo, size = item['at'][name][1:]
    return at[name] / 65535 * np.array(size) + np.array(lo)


def pieces(co, tri):
    """位置相同的点算连着，分成一块块。返回每个三角形属于哪一块。"""
    _, same = np.unique(np.round(co * 2000).astype('i8'), axis=0, return_inverse=True)
    t = same.ravel()[tri]
    root = np.arange(same.max() + 1)
    while True:
        low = root[t].min(1)
        was = root.copy()
        for k in range(3):
            np.minimum.at(root, t[:, k], low)
        root = root[root]
        if (root == was).all():
            return root[t[:, 0]]
