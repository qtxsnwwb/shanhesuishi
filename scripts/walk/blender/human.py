"""真人比例的底模：人体、五官滑杆、眼睛、眉毛、睫毛。
数据来自 MakeHuman（CC0，可商用、不用署名）：人体和滑杆在 MPFB 扩展的 data 目录，皮肤、眼睛、眉毛、睫毛在 makehuman_system_assets 素材包。
只读它们的数据文件，不运行它们的程序。调出来的脸是凭空配的，不照着哪个真人。
坐标：脸朝 -y，z 朝上，单位米，脚底在 0。"""
import gzip
from functools import lru_cache
from pathlib import Path

import numpy as np

ROOT_ = Path('D:/Projects/myProject/虹桥试做')
DATA = ROOT_ / 'mh-mpfb' / 'x' / 'data'
PACK = ROOT_ / 'mh-assets' / 'x'


def obj(path):
    """读 obj：点、贴图坐标、每组的面（点号、贴图号）。"""
    v, t, groups, now = [], [], {}, 'all'
    for line in open(path, encoding='utf8'):
        w = line.split()
        if not w:
            continue
        if w[0] == 'v':
            v.append([float(x) for x in w[1:4]])
        elif w[0] == 'vt':
            t.append([float(x) for x in w[1:3]])
        elif w[0] == 'g':
            now = w[1] if len(w) > 1 else 'all'
        elif w[0] == 'f':
            c = [q.split('/') for q in w[1:]]
            groups.setdefault(now, []).append(([int(q[0]) - 1 for q in c], [int(q[1]) - 1 if len(q) > 1 and q[1] else 0 for q in c]))
    return np.array(v), np.array(t if t else [[0, 0]]), groups


@lru_cache(None)
def base():
    return obj(DATA / '3dobjs' / 'base.obj')


@lru_cache(None)
def target(name):
    """一个滑杆：哪些点、各挪多少。name 是 targets 下的路径，左右成对的写 eyes/*-eye-scale-incr。"""
    text = gzip.open(DATA / 'targets' / f'{name}.target.gz', 'rt', encoding='utf8').read()
    rows = [r.split() for r in text.splitlines() if r and r[0] != '#']
    rows = [r for r in rows if len(r) == 4]
    return np.array([int(r[0]) for r in rows], int), np.array([[float(x) for x in r[1:]] for r in rows], float).reshape(-1, 3)


def shape(sliders):
    """按滑杆调出一个人，返回所有点（MakeHuman 自己的坐标，分米，y 朝上）。"""
    v = base()[0].copy()
    for name, k in sliders.items():
        for one in ([name.replace('*', s) for s in 'lr'] if '*' in name else [name]):
            at, move = target(one)
            v[at] += move * k
    return v


def person(female, asian=.8, weight=0., muscle=0., tall=0., ideal=.6, old=0., soft=0.):
    """先定大样：几分亚洲脸，胖瘦、肌肉、高矮。"""
    sex = 'female' if female else 'male'
    s = {f'macrodetails/asian-{sex}-young': asian, f'macrodetails/caucasian-{sex}-young': 1 - asian}
    w = {'averageweight': 1 - abs(weight), 'maxweight' if weight > 0 else 'minweight': abs(weight)}
    m = {'averagemuscle': 1 - abs(muscle), 'maxmuscle' if muscle > 0 else 'minmuscle': abs(muscle)}
    for a, ka in m.items():
        for b, kb in w.items():
            if ka * kb > 1e-6:
                s[f'macrodetails/universal-{sex}-young-{a}-{b}'] = ka * kb
                if ideal:
                    s[f'macrodetails/proportions/{sex}-young-{a}-{b}-idealproportions'] = ka * kb * ideal
                if tall:
                    s[f'macrodetails/height/{sex}-young-{a}-{b}-{"max" if tall > 0 else "min"}height'] = ka * kb * abs(tall)
    if old:  # 老人：几分老相
        for k in [k for k in s if 'young' in k]:
            s[k.replace('young', 'old')] = s[k] * old
            s[k] *= 1 - old
    if soft:  # 男子的脸往柔和里混几分
        other = person(not female, asian, weight, muscle, tall, ideal, old)
        s = {k: v * (1 - soft) for k, v in s.items()} | {k: v * soft for k, v in other.items()}
    return s


def refine(v, jaw=0., chin=0., eye=0., long=0., lips=0., mouth=0., thin=0., short=0., nose=0., tilt=0., brow=0., corner=1., trough=.0, **_):
    """滑杆够不着的地方再修一道，都是比例：jaw 下半张脸收窄，chin 下巴尖再收，eye 眼睛放大（眼珠一起），long 眼睛再拉长，
    lips 上唇不噘，mouth 嘴变窄，thin 嘴唇变薄，short 眼睛到下巴变短，nose 鼻子变窄，tilt 外眼角往上挑（毫米），corner、trough 抹平嘴角的窝和眼下的沟，brow 额头收窄。"""
    v = v.copy()
    c = joint(v, 'l-eye')
    st = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    x, y, z = v[:, 0] * 100, (v[:, 1] - c[1]) * 100, (v[:, 2] - c[2]) * 100  # 毫米：y 朝上，z 朝前
    head = st(y, -150, -118)
    near = head * st(z, -95, -55)
    from_top = st(-y, 8, 78)
    v[:, 0] *= 1 - near * (jaw * from_top + chin * st(-y, 62, 98) * st(z, -40, -5)) - near * brow * st(y, 25, 62)
    if nose:
        v[:, 0] *= 1 - nose * np.exp(-(((y + 28) / 22) ** 2)) * st(np.abs(x), 26, 14) * st(z, -8, 6)
    # 嘴：先缩小，再把噘着的上唇收回去、两唇之间那道沟填浅
    seam = _seam(v)
    lip = v[np.array(sorted({i for q in _lip_faces() for i in q}))]
    mid = np.array([0, seam, np.median(lip[:, 2])])
    d = (v - mid) * 100
    soft = st(np.hypot(d[:, 0] * .9, d[:, 1] * 1.5), 44, 20) * st(d[:, 2], -26, -10)
    v[:, 0] -= v[:, 0] * mouth * soft
    v[:, 1] -= (v[:, 1] - seam) * thin * soft
    d = (v - mid) * 100
    over = st(np.abs(d[:, 0]), 32, 12) * st(d[:, 2], -14, -4)
    tall = 1 - thin
    v[:, 2] -= lips / 100 * over * (3.6 * np.exp(-((d[:, 1] - 7.5 * tall) / (8 * tall)) ** 2) - 2.6 * np.exp(-((d[:, 1] + .5) / 2.4) ** 2))
    for s in (1, -1):  # 嘴角那个窝、眼头下面那道沟抹平：往周围的平均靠
        for spot_, r, k in ((np.array([s * np.abs(lip[:, 0]).max() * (1 - mouth), seam, mid[2] - .06]), 14, corner), (np.array([s * .125, c[1] - .13, c[2] + .10]), 13, trough)):
            if k:
                d = np.linalg.norm((v - spot_) * 100, axis=1)
                w_ = st(d, r, r * .25) * k
                v += (_calm(v, d < r * 2.2, 14) - v) * w_[:, None]
    if short:  # 眼睛到下巴短一点，显年轻；脖子根不动
        h = (v[:, 1] - c[1]) * 100
        v[:, 1] += short / 100 * np.clip(-h, 0, 110) * st(h, -165, -118)
    for s in (1, -1):
        o = c * np.array([s, 1, 1])
        d = (v - o) * 100
        r = np.linalg.norm(d * np.array([.85, 1.05, .8]), axis=1)
        k = st(r, 36, 15)[:, None]
        v += (v - o) * k * np.array([eye + long, eye, eye])
        v[:, 1] += tilt / 100 * k[:, 0] * np.clip(d[:, 0] * s / 15, -.5, 1.2)
    return v


UPPER = [12, 14, 11, 10, 9, 1, 0, 2, 3, 4, 5, 6, 7]  # 上下眼皮边上的点，从眼头排到眼尾
LOWER = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]


def _lid(order, name):
    ids = sorted({i for f, _ in base()[2][name] for i in f})
    return [ids[k] for k in order]


def lid_curve(t, spec, up):
    """眼皮的线：t 从眼头到眼尾。spec 是（眼头 x、高，眼尾 x、高，上眼皮多高、最高处在哪，下眼皮多深、最深处在哪），毫米。"""
    xi, zi, xo, zo, h, th, d, td = spec
    peak, tall = (th, h) if up else (td, -d)
    s = np.clip(t, 0, 1) ** (np.log(.5) / np.log(peak))
    return xi + (xo - xi) * t, zi + (zo - zi) * t + tall * np.sin(np.pi * s) ** (.82 if up else .95)


def stylize(v, lid=None, wide=None, bridge=0., alar=0., tip=0., ridge=0., apple=0., point=0., neck=0., hollow=0., **_):
    """往国风游戏脸上再走一步，都是直接定尺寸：lid 眼皮的线（见 lid_curve），wide 正面看各高度半张脸多宽 [(高, 宽)…]，
    bridge 鼻梁垫高几毫米，alar 鼻翼收窄几成，tip 鼻头缩小几成，ridge 眉骨抬高，apple 苹果肌，point 下巴尖往前，neck 脖子收细几成，hollow 颧骨下收进去。"""
    v = v.copy()
    c = joint(v, 'l-eye')
    st = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    skin = np.array(sorted({i for f, _ in base()[2]['body'] for i in f}))
    mm = lambda: (v - c * np.array([0, 1, 1])) * 100
    if wide:
        p = mm()
        q = p[skin]
        q = q[(q[:, 2] > -46) & (q[:, 1] > -112) & (np.abs(q[:, 0]) < 85)]
        want = np.array(sorted(wide), float)
        at = np.arange(want[0, 0], want[-1, 0] + 1, 3.)
        now = np.array([np.abs(q[np.abs(q[:, 1] - z) < 5, 0]).max() for z in at])
        now = np.convolve(np.pad(now, 2, mode='edge'), np.ones(5) / 5, 'valid')
        k = np.interp(at, want[:, 0], want[:, 1]) / now
        k = np.convolve(np.pad(k, 3, mode='edge'), np.ones(7) / 7, 'valid')
        scale = np.interp(p[:, 1], at, k)
        inner = np.maximum(st(np.abs(p[:, 0]), 14, 40), st(-p[:, 1], 66, 84))
        v[:, 0] *= 1 + (scale - 1) * inner * st(p[:, 2], -92, -48) * st(p[:, 1], want[0, 0] - 26, want[0, 0]) * st(-p[:, 1], -70, -40)
    p = mm()
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    face = st(z, -30, -5)
    push = bridge * np.exp(-(x / 8.5) ** 2) * st(y, -30, -14) * st(-y, -16, -4)
    push = push + ridge * np.exp(-((x - 22) / 18) ** 2 - ((y - 16) / 7) ** 2) + apple * np.exp(-((x - 34) / 13) ** 2 - ((y + 24) / 11) ** 2)
    push = push + point * np.exp(-(x / 15) ** 2) * st(-y, 74, 86) * st(-y, 112, 100) - hollow * np.exp(-((x - 42) / 13) ** 2 - ((y + 50) / 14) ** 2)
    v[:, 2] += push * face / 100
    v[:, 0] *= 1 - alar * np.exp(-((y + 33) / 9) ** 2) * st(x, 25, 14) * face - tip * np.exp(-((y + 29) / 8) ** 2) * st(x, 13, 7) * face
    if neck:  # 脖子收细：以脖子中间那根轴往里收，下巴底下慢慢过渡
        low = st(-y, 88, 122) * st(-y, 215, 165)
        v[:, 0] *= 1 - neck * low * st(x, 95, 70)
        v[:, 2] = np.where(low > 0, v[:, 2] - (z + 62) * neck * .55 * low * st(x, 95, 70) / 100, v[:, 2])
    if lid:
        cx = (lid[0] + lid[2]) / 2
        front, r = float((mm()[_lid([5], 'helper-l-eyelashes-2')][0, 2])) + .2, BALL
        src, dst = [], []
        p = mm()
        for order, name, up in ((UPPER, 'helper-l-eyelashes-2', True), (LOWER, 'helper-l-eyelashes-1', False)):
            a = p[_lid(order, name)]
            t = (a[:, 0] - a[0, 0]) / (a[-1, 0] - a[0, 0])
            tx, ty = lid_curve(np.maximum.accumulate(t), lid, up)
            tz = front - r + np.sqrt(np.maximum(r * r - (tx - cx) ** 2 - ty ** 2, 1.)) + .7
            keep = st(np.abs(tx - cx), (lid[2] - lid[0]) * .30, (lid[2] - lid[0]) * .5)
            tz = np.where(tz > a[:, 2], tz, tz * (1 - keep * .85) + a[:, 2] * keep * .85)
            src += list(a)
            dst += list(np.stack([tx, ty, tz], 1))
        body_ = p[skin]
        body_ = body_[(body_[:, 2] > -25) & (body_[:, 0] > 2)]
        for a in np.linspace(0, 2 * np.pi, 21)[:-1]:  # 一圈不动的点
            o = np.array([cx + np.cos(a) * 30, 1 + np.sin(a) * 19])
            src.append(body_[np.argmin(((body_[:, :2] - o) ** 2).sum(1))])
            dst.append(src[-1])
        keep = []  # 挨得太近的控制点只留一个，不然眼角会被扯歪
        for i in range(len(src)):
            if all(np.linalg.norm(src[i] - src[j]) > 2.6 for j in keep):
                keep.append(i)
        src, dst = np.array(src)[keep], np.array(dst)[keep]
        phi = lambda d: np.sqrt((d ** 2).sum(-1) + 9.)
        k = np.linalg.solve(phi(src[:, None] - src[None]) - np.eye(len(src)) * .25, dst - src)
        ball = np.array(sorted({i for s in 'lr' for g in (f'helper-{s}-eye', f'joint-{s}-eye') for f, _ in base()[2][g] for i in f}))
        for s in (1, -1):
            q = p * np.array([s, 1, 1])
            near = np.hypot((q[:, 0] - cx) / 31, (q[:, 1] - 1) / 21)
            on = np.flatnonzero((near < 1.25) & (q[:, 2] > -22) & (q[:, 0] > 0))
            on = np.setdiff1d(on, ball)
            move = phi(q[on][:, None] - src[None]) @ k * st(near[on], 1.22, .92)[:, None]
            v[on] += move * np.array([s, 1, 1]) / 100
    return v


@lru_cache(None)
def _jaws():
    """嘴周围的点归上唇还是下唇：沿着网格走，离哪边近算哪边。"""
    import heapq
    v = shape(person(True)) * 100
    seam = _seam(v / 100) * 100
    skin = {i for f, _ in base()[2]['body'] for i in f}
    lip = np.array(sorted({i for q in _lip_faces() for i in q}))
    front = v[lip, 2].max()
    near = {i for i in skin if abs(v[i, 0]) < 45 and abs(v[i, 1] - seam) < 30 and v[i, 2] > front - 45}
    links = {}
    for a, b in _edges():
        if a in near and b in near:
            links.setdefault(a, []).append(b)
            links.setdefault(b, []).append(a)
    mid = [i for i in near if abs(v[i, 0]) < .5 and v[i, 2] > front - 12]
    seeds = (min(mid, key=lambda i: abs(v[i, 1] - seam - 12)), min(mid, key=lambda i: abs(v[i, 1] - seam + 15)))
    far = []
    for one in seeds:
        d, heap = {one: 0.}, [(0., one)]
        while heap:
            r, i = heapq.heappop(heap)
            if r > d[i]:
                continue
            for j in links.get(i, ()):
                q = r + float(np.linalg.norm(v[i] - v[j]))
                if q < d.get(j, 1e9):
                    d[j] = q
                    heapq.heappush(heap, (q, j))
        far.append(d)
    ids = np.array(sorted(near))
    return ids, np.array([far[0].get(i, 1e9) <= far[1].get(i, 1e9) for i in ids])


def shut(v, times=3):
    """把嘴合上：从正面看两唇之间漏出的缝有多宽，配成左右对称的一条平滑曲线，上唇往下、下唇往上各挪一半。"""
    v = v.copy()
    near, above = _jaws()
    lip = np.array(sorted({i for q in _lip_faces() for i in q}))
    st = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    half, front = np.abs(v[lip, 0]).max() * 100, v[lip, 2].max() * 100
    on = set(near.tolist())
    label = dict(zip(near.tolist(), above.tolist()))
    tris = [(t, sum(label[i] for i in t) >= 2) for f, _ in base()[2]['body'] if all(i in on for i in f) for t in ((f[0], f[1], f[2]), (f[0], f[2], f[-1])) if len(set(t)) == 3]
    step = .25
    for _ in range(times):
        q = v * 100
        mid = _seam(v) * 100
        xs, ys = np.arange(-half, half + step, step), np.arange(mid - 12, mid + 12, step)
        X, Y = np.meshgrid(xs, ys)
        depth = [np.full(X.shape, -1e3), np.full(X.shape, -1e3)]
        for t, up in tris:
            a, b, c = q[list(t)]
            area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if area < 1e-6:  # 只算朝前的面，网页里看不见背面
                continue
            k1 = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / area
            k2 = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / area
            inside = (k1 >= -.001) & (k2 >= -.001) & (k1 + k2 <= 1.001)
            d = depth[0 if up else 1]
            d[inside] = np.maximum(d[inside], (a[2] + (b[2] - a[2]) * k1 + (c[2] - a[2]) * k2)[inside])
        top, low = [], []
        for k in range(len(xs)):  # 每一列：上唇的下沿、下唇的上沿（只算靠前的那一层）
            u, l = depth[0][:, k], depth[1][:, k]
            gu, gl = u > u.max() - 7, l > l.max() - 7
            top.append(ys[gu].min() if u.max() > -900 else np.nan)
            low.append(ys[gl].max() if l.max() > -900 else np.nan)
        top, low = np.array(top), np.array(low)
        t = xs / half
        good = np.isfinite(top) & np.isfinite(low) & (np.abs(t) < .97)
        if not good.any():
            break
        even = lambda a: (lambda f: (f + f[::-1]) / 2)(np.interp(t, t[good], a[good]))  # 左右对称，再抹平
        w = np.exp(-(np.arange(-24, 25) / 12.) ** 2)
        calm = lambda a: np.convolve(np.pad(even(a), 24, mode='edge'), w / w.sum(), 'valid')
        gap, line = np.maximum(calm(np.maximum(top - low, 0)), 0), calm(.45 * top + .55 * low)
        if gap.max() < .3:
            break
        tq = q[near, 0] / half
        g = np.clip(np.interp(tq, t, gap) + .2, 0, 8) * st(np.abs(tq), 1.15, .95)
        d = q[near, 1] - np.interp(tq, t, line)
        fade = st(q[near, 2], front - 34, front - 18)
        v[near, 1] += np.where(above, -.55 * g * st(d, 14, 3), .45 * g * st(-d, 16, 3)) * fade / 100
    return v


BALL = 21.  # 眼珠前面那一片的弧度（毫米），比真人平，眼睛才撑得开


@lru_cache(None)
def _edges():
    f = np.array([q if len(q) == 4 else q + q[-1:] for q, _ in base()[2]['body']])
    e = np.unique(np.sort(np.concatenate([f[:, [i, (i + 1) % 4]] for i in range(4)]), axis=1), axis=0)
    return e[e[:, 0] != e[:, 1]]


def _calm(v, on, times):
    """on 圈里的点往邻居的平均靠几遍。"""
    e = _edges()
    e = e[on[e[:, 0]] | on[e[:, 1]]]
    out, n = v.copy(), np.zeros(len(v))
    np.add.at(n, e.ravel(), 1)
    for _ in range(times):
        total = np.zeros_like(v)
        np.add.at(total, e[:, 0], out[e[:, 1]])
        np.add.at(total, e[:, 1], out[e[:, 0]])
        k = on & (n > 0)
        out[k] = out[k] * .5 + total[k] / n[k, None] * .5
    return out


@lru_cache(None)
def _lip_faces():
    import json
    t = json.load(gzip.open(DATA / 'uv_layers' / 'lips_solid.json.gz'))
    body = base()[2]['body']
    return [tuple(body[int(k)][0]) for k in t if int(k) < len(body)]


def _seam(v):
    """上下唇之间那条缝在多高：正中间最凹的那一点。"""
    ring = np.array(sorted({i for q in _lip_faces() for i in q}))
    p = v[ring[np.abs(v[ring, 0]) < .012]]
    p = p[np.argsort(p[:, 1])]
    front = p[p[:, 2] > p[:, 2].max() - .085]
    k = int(np.argmin(np.abs(np.diff(front[:, 1]))[2:-2])) + 2
    return float(front[k, 1])


def turn(v, ground):
    """换成我们的坐标。"""
    v = np.asarray(v)
    return np.stack([v[:, 0], -v[:, 2], v[:, 1] - ground], 1) * .1


def ground(v):
    body = {i for f, _ in base()[2]['body'] for i in f}
    return v[sorted(body), 1].min()


def wear(folder, name, v, file=None):
    """把眉毛、睫毛、眼珠这类贴在人身上的东西照着脸型摆好。返回点（MakeHuman 坐标）、贴图坐标、面。"""
    path = PACK / folder / name
    lines = open(path / f'{file or name}.mhclo', encoding='utf8').read().splitlines()
    size, rows, on = np.ones(3), [], False
    for line in lines:
        w = line.split()
        if not w:
            continue
        if w[0] in ('x_scale', 'y_scale', 'z_scale'):
            i = 'xyz'.index(w[0][0])
            size[i] = abs(v[int(w[1])][i] - v[int(w[2])][i]) / float(w[3])
        elif w[0] == 'verts':
            on = True
        elif on and w[0].lstrip('-').isdigit():
            rows.append([float(x) for x in w])
        elif on:
            break
    out = np.empty((len(rows), 3))
    for i, r in enumerate(rows):
        if len(r) == 1:
            out[i] = v[int(r[0])]
        else:
            out[i] = v[[int(q) for q in r[:3]]].T @ np.array(r[3:6]) + np.array(r[6:9]) * size
    _, t, groups = obj(path / f'{file or name}.obj')
    return out, t, [f for g in groups.values() for f in g]


def joint(v, name):
    """关节在哪：那个小方块的中心。"""
    return v[sorted({i for f, _ in base()[2][f'joint-{name}'] for i in f})].mean(0)
