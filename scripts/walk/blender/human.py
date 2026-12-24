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
