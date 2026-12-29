"""叠山：石头一块一块往下落。拿高低图算：每块底下离着别的石头多远，落到压实了为止；附近挪一挪、转一转，挑托得最稳的地方放。
叠完逐块查：都要挨着别的石头或者地面，一路能传到地上，底边都在地面以下一截、又不能埋得太深。太湖石、青石两套都用。"""
import math

import numpy as np

CELL = .04
SUNK = -.24  # 地面以下多深才算石头的脚：地面高低不平也露不出缝


def turned(a, tilt=0., roll=0.):
    c, s = math.cos(a), math.sin(a)
    ct, st, cr, sr = math.cos(tilt), math.sin(tilt), math.cos(roll), math.sin(roll)
    return np.array(((c, -s, 0), (s, c, 0), (0, 0, 1))) @ np.array(((1, 0, 0), (0, ct, -st), (0, st, ct))) @ np.array(((cr, 0, sr), (0, 1, 0), (-sr, 0, cr)))


def maps(p, tri):
    """一块石头的底面、顶面高低图。返回 左下角格子号、底、顶。"""
    lo = np.floor(p[:, :2].min(0) / CELL).astype(int)
    n = np.ceil(p[:, :2].max(0) / CELL).astype(int) - lo + 1
    low, top = np.full(n, np.inf), np.full(n, -np.inf)
    q = p[tri]
    A, B, C = q[:, 0], q[:, 1], q[:, 2]
    area = (B[:, 0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (B[:, 1] - A[:, 1]) * (C[:, 0] - A[:, 0])
    i0, i1 = np.ceil(q[..., :2].min(1) / CELL).astype(int), np.floor(q[..., :2].max(1) / CELL).astype(int)
    wide = (i1 - i0).max(1) + 1
    good = (np.abs(area) > 1e-9) & (i1 >= i0).all(1)
    for k in (2, 4, 8, 16, 32, 64, 128, 256):  # 差不多大的面一起算
        is_ = np.nonzero(good & (wide <= k) & (wide > (k // 2 if k > 2 else 0)))[0]
        if not len(is_):
            continue
        gx, gy = (v.ravel()[None] for v in np.meshgrid(np.arange(k), np.arange(k), indexing='ij'))
        x, y = i0[is_, :1] + gx, i0[is_, 1:] + gy
        X, Y, a, b, c, w = x * CELL, y * CELL, A[is_, :, None], B[is_, :, None], C[is_, :, None], area[is_, None]
        u = ((X - a[:, 0]) * (c[:, 1] - a[:, 1]) - (Y - a[:, 1]) * (c[:, 0] - a[:, 0])) / w
        v = ((b[:, 0] - a[:, 0]) * (Y - a[:, 1]) - (b[:, 1] - a[:, 1]) * (X - a[:, 0])) / w
        ok = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (x <= i1[is_, :1]) & (y <= i1[is_, 1:])
        z = (a[:, 2] + u * (b[:, 2] - a[:, 2]) + v * (c[:, 2] - a[:, 2]))[ok]
        at = (x[ok] - lo[0], y[ok] - lo[1])
        np.minimum.at(low, at, z)
        np.maximum.at(top, at, z)
    return lo, low, top


class Pile:
    def __init__(self, have, seed, half=(6., 4.)):
        self.have, self.q = have, np.random.default_rng(seed)
        self.off = np.array([int(h / CELL) for h in half])
        self.H = np.full(self.off * 2 + 1, SUNK)
        self.out, self.note = [], []

    def points(self, kind, turn, size):
        return (self.have[kind]['co'] * np.asarray(size)) @ turn.T

    def lay(self, kind, move, turn, size, p=None):
        p = self.points(kind, turn, size) if p is None else p
        lo, low, top = maps(p, self.have[kind]['tri'])
        i = np.round(np.asarray(move[:2]) / CELL).astype(int) + lo + self.off
        at = np.s_[i[0]:i[0] + low.shape[0], i[1]:i[1] + low.shape[1]]
        self.H[at] = np.maximum(self.H[at], np.where(np.isfinite(top), top + move[2], -np.inf))
        self.out.append((kind, tuple(float(v) for v in move), turn, tuple(size)))

    def drop(self, kind, x, y, turn=None, size=1., tilt=.03, room=.14, sway=.25, least=.0, deep=.15, most=9.):
        """落一块。room 是能挪多远，sway 是能转多少，least 是至少托住多大一片，most 是顶不许高过多少。"""
        q, best = self.q, None
        base = q.uniform(0, 6.28) if turn is None else turn
        s = np.ones(3) * size * (1, q.uniform(.93, 1.08), q.uniform(.93, 1.08))
        for _ in range(5):
            m = turned(base + q.uniform(-sway, sway), q.normal(0, tilt), q.normal(0, tilt))
            p = self.points(kind, m, s)
            lo, low, top = maps(p, self.have[kind]['tri'])
            is_ = np.isfinite(low)
            for _ in range(9):
                mv = np.round((np.array((x, y)) + q.uniform(-room, room, 2)) / CELL).astype(int)
                i = mv + lo + self.off
                h = self.H[i[0]:i[0] + low.shape[0], i[1]:i[1] + low.shape[1]]
                if h.shape != low.shape:
                    continue
                gap = (h - low)[is_]
                z = max(np.percentile(gap, 72), gap.max() - deep)
                held = float((gap > z - .07).mean())
                if held < least or z + p[:, 2].max() > most:
                    continue
                # 压着东西的地方得把重心围住
                on = np.argwhere(is_)[gap > z - .07] + mv + lo
                mid = np.argwhere(is_).mean(0) + mv + lo
                lean = np.linalg.norm(on.mean(0) - mid) * CELL
                far = np.hypot(*(mv * CELL - (x, y)))
                good = held - lean * 1.2 - far * .35
                if best is None or good > best[0]:
                    best = (good, held, (mv[0] * CELL, mv[1] * CELL, z), m, p)
        if best is None:
            self.note.append(f'没地方放 {kind} {x:.2f},{y:.2f}')
            return None
        self.lay(kind, best[2], best[3], s, best[4])
        return best[2]

    def stuff(self, kinds, box, n, small, big, tries=160):
        """拿小石头填缝：只往比四周低的坑里放。"""
        put = 0
        for _ in range(tries):
            if put >= n:
                break
            x, y = self.q.uniform(box[0], box[1]), self.q.uniform(box[2], box[3])
            i = np.round(np.array((x, y)) / CELL).astype(int) + self.off
            k = int(.30 / CELL)
            around = self.H[i[0] - k:i[0] + k + 1, i[1] - k:i[1] + k + 1]
            here = np.median(self.H[i[0] - 3:i[0] + 4, i[1] - 3:i[1] + 4])
            if (around > here + .14).mean() < .30 or (around > here - .1).mean() < .6:
                continue
            if self.drop(self.q.choice(kinds), x, y, size=self.q.uniform(small, big), room=.08, least=.28, tilt=.10):
                put += 1
        return put


def buried(bits, have):
    """每块石头哪些面整个埋在别的石头里：三个角和中心都在同一块里头才算。返回每块的 True/False（True 是看不见）。"""
    P = [(have[k]['co'] * np.asarray(s)) @ np.asarray(t).T + np.asarray(m) for k, m, t, s in bits]
    M = [maps(p, have[b[0]]['tri']) for p, b in zip(P, bits)]
    out = []
    for i, (p, b) in enumerate(zip(P, bits)):
        q = p[have[b[0]]['tri']]
        q = np.concatenate([q, q.mean(1, keepdims=True)], 1)
        gone = np.zeros(len(q), bool)
        for j, (lo, low, top) in enumerate(M):
            if i == j or (P[j].max(0) < p.min(0)).any() or (P[j].min(0) > p.max(0)).any():
                continue
            at = np.round(q[..., :2] / CELL).astype(int) - lo
            ok = ((at >= 0) & (at < low.shape)).all(-1)
            at = np.clip(at, 0, np.array(low.shape) - 1)
            gone |= (ok & (q[..., 2] > low[at[..., 0], at[..., 1]] + .015) & (q[..., 2] < top[at[..., 0], at[..., 1]] - .015)).all(1)
        out.append(gone)
    return out


def under(bits, have, core=None):
    """每块石头的底面有多大一片被别的石头或山芯接住。"""
    M = [maps((have[k]['co'] * np.asarray(s)) @ np.asarray(t).T + np.asarray(m), have[k]['tri']) for k, m, t, s in bits]
    out = []
    for i, (lo, low, _) in enumerate(M):
        is_ = np.isfinite(low)
        x, y = (np.argwhere(np.ones(low.shape, bool)).reshape(*low.shape, 2) + lo).transpose(2, 0, 1) * CELL
        held = low < -.10
        if core is not None:
            held |= core(x, y) > low - .06
        for j, (lo2, low2, top2) in enumerate(M):
            if i == j:
                continue
            a, b = np.maximum(lo, lo2), np.minimum(np.array(low.shape) + lo, np.array(low2.shape) + lo2)
            if (b <= a).any():
                continue
            me, you = np.s_[a[0] - lo[0]:b[0] - lo[0], a[1] - lo[1]:b[1] - lo[1]], np.s_[a[0] - lo2[0]:b[0] - lo2[0], a[1] - lo2[1]:b[1] - lo2[1]]
            held[me] |= (top2[you] > low[me] - .06) & (low2[you] < low[me])
        out.append(float(held[is_].mean()))
    return out


def outline(P, T, n=8):
    """转一圈看剪影，每个角度地面以上断成几块。"""
    out = []
    for k in range(n):
        a = k * math.pi * 2 / n
        q = np.stack([P[:, 0] * math.cos(a) + P[:, 1] * math.sin(a), P[:, 2], P[:, 2] * 0], 1)
        lo, low, _ = maps(q, T)
        full = np.isfinite(low)[:, max(0, 2 - lo[1]):]
        count, left = 0, full.copy()
        while left.any():
            tag = np.zeros(full.shape, bool)
            tag[tuple(np.argwhere(left)[0])] = True
            while True:
                more = tag.copy()
                for ax in (0, 1):
                    for way in (1, -1):
                        t, g = np.moveaxis(more, ax, 0)[::way], np.moveaxis(full, ax, 0)[::way]
                        for i in range(1, len(t)):
                            t[i] |= t[i - 1] & g[i]
                if (more == tag).all():
                    break
                tag = more
            left &= ~tag
            count += tag.sum() > 6 and np.nonzero(tag.any(0))[0].max() * CELL > .45  # 碎点、山脚散着的半埋石头不算
        out.append(int(count))
    return out


def sound(bits, have, tree_of, core=None):
    """逐块查：挨着谁、能不能一路传到地上；底边高了、埋深了的都报出来。"""
    P = [(have[k]['co'] * np.asarray(s)) @ np.asarray(t).T + np.asarray(m) for k, m, t, s in bits]
    T = [tree_of(p, have[b[0]]['tri']) for p, b in zip(P, bits)]
    box = [(p.min(0) - .02, p.max(0) + .02) for p in P]
    near = [set() for _ in bits]
    for i in range(len(bits)):
        for j in range(i):
            if (box[i][0] < box[j][1]).all() and (box[j][0] < box[i][1]).all() and T[i].overlap(T[j]):
                near[i].add(j)
                near[j].add(i)
    ok = {i for i, p in enumerate(P) if p[:, 2].min() < -.12 or core is not None and (core(p[:, 0], p[:, 1]) > p[:, 2] + .02).any()}
    todo = list(ok)
    while todo:
        for j in near[todo.pop()] - ok:
            ok.add(j)
            todo.append(j)
    foot = [i for i, p in enumerate(P) if p[:, 2].min() < .10]
    return {'石头': len(bits), '悬空': [f'{bits[i][0]}@{np.round(bits[i][1], 2).tolist()}' for i in range(len(bits)) if i not in ok],
            '脚没进土': [str(bits[i][0]) for i in foot if P[i][:, 2].min() > -.12 and not near[i] and core is None], '埋太深': [f'{bits[i][0]} {P[i][:, 2].min():.2f}' for i in range(len(bits)) if P[i][:, 2].min() < -.55]}
