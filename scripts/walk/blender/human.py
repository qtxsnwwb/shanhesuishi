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
