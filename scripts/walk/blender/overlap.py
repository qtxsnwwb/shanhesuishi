"""同一平面、同一朝向叠在一起的面：试拍图上成一块块纯黑（光线刚出门就撞上重叠的另一张），网页上会抢着显示、一闪一闪。
两道线脚在墙角相交、柱头压顶和檐口齐平、栏杆两段共用墩子，都会这样。这里统一处理：大的留着，小的被盖住的部分裁掉。
另有 exposed()：导出时检查，露在外面却接近全黑的面有多少。只用 numpy，别的城也能用。"""
import numpy as np


def _area(q):
    x, y = q[:, 0], q[:, 1]
    return .5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


def _split(q, a, b):
    """用 a→b 这条线把凸多边形切成两半：左边（里头）、右边（外头）。"""
    e = b - a
    e = e / max(1e-12, np.hypot(*e))
    s = e[0] * (q[:, 1] - a[1]) - e[1] * (q[:, 0] - a[0])
    l, r = [], []
    for i in range(len(q)):
        j = (i + 1) % len(q)
        if s[i] >= -1e-6:
            l.append(q[i])
        if s[i] <= 1e-6:
            r.append(q[i])
        if (s[i] > 1e-6 and s[j] < -1e-6) or (s[i] < -1e-6 and s[j] > 1e-6):
            m = q[i] + (q[j] - q[i]) * s[i] / (s[i] - s[j])
            l.append(m)
            r.append(m)
    return np.array(l), np.array(r)


def _minus(small, big):
    """凸的 small 去掉 big 盖住的部分，剩下几块；一点没盖住返回 None。"""
    rest, out = small, []
    for i in range(len(big)):
        rest, off = _split(rest, big[i], big[(i + 1) % len(big)])
        if len(off) > 2 and abs(_area(off)) > 2e-5:
            out.append(off)
        if len(rest) < 3 or abs(_area(rest)) < 4e-5:
            return None
    return out


def cover(parts, grid=lambda key: 125, least=4e-5, rank=lambda key: 0):
    """parts：{键: 零件}，零件有 v（点）、f（面，三到六个点）、t（逐角贴图坐标）。先把点收到 grid 那么细（和导出时一样），
    再逐个平面找重叠。rank 大的先留（比如木柱压着白墙，柱子小也留柱子），一样的留大的。返回 {键: 新的面表 [(点, 贴图坐标), …]} 只含改过的键，和裁掉的总面积。"""
    faces, planes = [], {}
    for key, part in parts.items():
        k, i = grid(key), 0
        v = np.round(np.array(part.v, float).reshape(-1, 3) * k) / k
        for f in part.f:
            uv = part.t[i:i + len(f)]
            i += len(f)
            q = v[list(f)]
            n = np.cross(q[1] - q[0], q[2] - q[0]) if len(f) == 3 else np.cross(q[2] - q[0], q[3] - q[1])
            a = float(np.linalg.norm(n)) / 2
            faces.append([key, q, np.array(uv, float), a, None])
            if a < least or len(f) > 6:
                continue
            n = n / (a * 2)
            d = q @ n
            if np.ptp(d) > .003:  # 不平的面不管
                continue
            faces[-1][4] = [(q, uv)]
            planes.setdefault(tuple(np.round(n, 2).tolist()), []).append((len(faces) - 1, n, float(d.mean())))
    gone, touched = 0., set()
    def layers():  # 同朝向的按远近排开，挨着不到 3 毫米的算一层：按格子分会把贴着的两张隔到两格里
        for list_ in planes.values():
            list_.sort(key=lambda one: one[2])
            at = 0
            for i in range(1, len(list_) + 1):
                if i == len(list_) or list_[i][2] - list_[i - 1][2] > .003:
                    yield [one[:2] for one in list_[at:i]]
                    at = i
    for list_ in layers():
        if len(list_) < 2:
            continue
        n = list_[0][1]
        u = np.cross(n, [0, 1, 0] if abs(n[1]) < .9 else [1, 0, 0])
        u /= np.linalg.norm(u)
        w = np.cross(n, u)
        flat = [(i, np.stack([faces[i][1] @ u, faces[i][1] @ w], 1)) for i, _ in list_]
        flat.sort(key=lambda one: (-rank(faces[one[0]][0]), -faces[one[0]][3]))
        lo, hi = np.array([q.min(0) for _, q in flat]), np.array([q.max(0) for _, q in flat])
        for s in range(1, len(flat)):
            near = np.where(np.all((lo[:s] < hi[s] - 1e-3) & (hi[:s] > lo[s] + 1e-3), 1))[0]
            if not len(near):
                continue
            i, q0 = flat[s]
            left, cut = [q0], False
            for b in near:
                big = flat[b][1]
                new = []
                for one in left:
                    got = _minus(one, big)
                    if got is None:
                        new.append(one)
                    else:
                        cut = True
                        gone += abs(_area(one)) - sum(abs(_area(p)) for p in got)
                        new += got
                left = new
                if not left:
                    break
            if not cut:
                continue
            key, q, uv, *_ = faces[i]
            M = np.linalg.lstsq(np.c_[q0, np.ones(len(q0))], np.c_[q, uv], rcond=None)[0]
            faces[i][4] = [(p[:, :3], p[:, 3:]) for p in (np.c_[one, np.ones(len(one))] @ M for one in left)]
            touched.add(key)
    out = {key: [] for key in touched}
    for key, q, uv, _, new in faces:
        if key in touched:
            out[key] += new if new is not None else [(q, uv)]
    return out, gone


def exposed(position, normal, index, light, ray, dark=.27, small=1e-4):
    """露在外面却接近全黑的面有多少平方米。light 是逐点亮度，小于 small 平方米的碎面不算，ray(起点, 方向) 说 1 米内有没有挡住。"""
    t = np.asarray(index).reshape(-1, 3)
    p = position[t]
    g = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    a = np.linalg.norm(g, axis=1) / 2
    n = normal[t].sum(1)
    n /= np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]
    bad, where = 0., []
    for k in np.where((light[t].mean(1) < dark) & (a > small))[0]:
        c = p[k].mean(0) + n[k] * .01
        if sum(ray(c, n[k] + d) for d in ((0, 0, 0), (.6, 0, 0), (-.6, 0, 0), (0, .6, 0), (0, 0, .6), (0, 0, -.6))) <= 2:
            bad += a[k]
            where.append(p[k].mean(0).round(2).tolist())
    return bad, where
