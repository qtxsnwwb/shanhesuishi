"""衣服：先按裁剪捏出一件宽松的壳，再用 Blender 的布料模拟让它垂在身上，胳膊从张开放到身侧，褶子是布自己堆出来的。"""
import math
from pathlib import Path

import bpy
import numpy as np

from kit import *  # noqa: F401,F403

VERSION = 'v3'  # 改了裁剪或模拟就加一，存好的布料作废
OPEN = math.radians(34)  # 裁剪时胳膊张开多少


def spread(v, sign=1.):
    """把放下的胳膊上的点，绕肩膀转到张开（或反过来）。只管左边 x>0。"""
    v = np.atleast_2d(np.asarray(v, float)).copy()
    c, s = math.cos(OPEN * sign), math.sin(OPEN * sign)
    x, z = v[:, 0] - .165, v[:, 2] - 1.375
    v[:, 0], v[:, 2] = .165 + x * c - z * s, 1.375 + x * s + z * c
    return v


def armness(p, bones):
    """张开时每个点多大程度属于胳膊。"""
    s, e = np.array(bones[0]), np.array(bones[1])
    way = (e - s) / np.linalg.norm(e - s)
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    # 腰以下的裙摆也在肩膀外侧，别当成胳膊
    edge = .150 + np.maximum(0, 1.30 - q[:, 2]) * .55
    return st((q - s) @ way, -.035, .085) * st(q[:, 0], .125, .19) * st(q[:, 0] - edge, -.035, .03)


def lower(p, bones):
    """胳膊放下以后各点在哪。"""
    k = armness(p, bones) * -OPEN
    side = np.sign(p[:, 0])
    x, z = np.abs(p[:, 0]) - .165, p[:, 2] - 1.375
    out = p.copy()
    out[:, 0] = side * (.165 + x * np.cos(k) - z * np.sin(k))
    out[:, 2] = 1.375 + x * np.sin(k) + z * np.cos(k)
    return out


def unridge(v, rest, bones, belt, seed):
    """两条胳膊一齐放下，布往中间挤，胸口、后背正中会顶出一道笔直的棱，像拼接的缝。按整片的弧度抹平，另添几道不对称的浅褶。"""
    v, torso = v.copy(), armness(rest, bones) < .3
    top, dice = 1.40, np.random.default_rng(seed)
    for side in (-1, 1):
        ids = np.flatnonzero(torso & (v[:, 1] * side > .02) & (np.abs(v[:, 0]) < .125) & (v[:, 2] > belt - .02) & (v[:, 2] < top + .03))
        if len(ids) < 200:
            continue
        x, y, z = v[ids].T
        rows = np.arange(belt - .01, top + .03, .012)
        fit = []
        for q in rows:
            m = np.abs(z - q) < .018
            fit.append(np.polyfit(x[m], y[m], 4) if m.sum() > 24 else np.full(5, np.nan))
        fit = np.array(fit)
        good = np.isfinite(fit[:, 0])
        fit = np.stack([np.interp(rows, rows[good], fit[good, i]) for i in range(5)], 1)
        for _ in range(8):
            fit[1:-1] = fit[1:-1] * .5 + (fit[:-2] + fit[2:]) * .25
        c = np.stack([np.interp(z, rows, fit[:, i]) for i in range(5)], 1)
        flat = (c * x[:, None] ** np.arange(4, -1, -1)).sum(1)
        where = st(z, belt + .012, belt + .05) * (1 - st(z, top - .03, top + .02))
        k = np.exp(-(x / .088) ** 4) * where
        y = y + (flat - y) * k * .92
        for at, lean, deep in ((.054, .16, .0019), (-.026, -.10, .0013), (-.078, .12, .0017)):
            mid = at + dice.uniform(-.010, .010) + (z - 1.20) * lean
            y = y + side * deep * where * np.exp(-((x - mid) / .021) ** 2) * (.55 + .45 * np.sin(z * 17 + seed + at * 60))
        v[ids, 1] = y
    return v


def soften(p, n, far=.030):
    """肩头抹圆：旧时衣服肩上没有接缝，胳膊放下来布在肩头顶出的那道棱要化开。只动肩头一小块，慢慢过渡到别处。"""
    x, z = np.abs(p[:, 0]), p[:, 2]
    w = st(x, .085, .125) * st(-x, -.245, -.205) * st(z, 1.24, 1.31)
    out = p.copy()
    for s in (1, -1):
        on = np.where((w > .01) & (p[:, 0] * s > 0))[0]
        near = np.where((x > .05) & (x < .29) & (z > 1.19) & (p[:, 0] * s > 0))[0]
        near = near[::max(1, len(near) // 5000)]
        for i in np.array_split(on, max(1, len(on) // 400)):
            d = ((p[i][:, None] - p[near][None]) ** 2).sum(2)
            k = np.exp(-d / (far * .55) ** 2) * (n[i] @ n[near].T > .2)
            mean = k @ p[near] / k.sum(1)[:, None]
            move = ((mean - p[i]) * n[i]).sum(1) + .0035  # 只沿着面往里外挪；磨平会缩进去一点，补回来
            out[i] += n[i] * (move * w[i])[:, None]
    return out


def sew(look, female, table, profile, final):
    """算过一次就存下来，改脸改颜色不用重算布。"""
    import hashlib
    keys = {k: look.get(k) for k in ('cut', 'hem', 'belt', 'sleeve', 'pleats', 'deep', 'seed', 'collar', 'sash', 'step', 'shrink', 'bend', 'stiff', 'frames')}
    code = VERSION
    sign = hashlib.md5(repr((keys, female, table, final, code)).encode()).hexdigest()[:12]
    kept = WORK / f'cloth-{sign}.npz'
    if kept.exists():
        d = np.load(kept, allow_pickle=True)
        v, rest, faces, bones = d['v'], d['rest'], [tuple(int(i) for i in f if i >= 0) for f in d['faces']], d['bones']
        say('布料：用存好的')
    else:
        v, rest, faces, bones = simulate(look, female, table, profile, final)
        np.savez_compressed(kept, v=v, rest=rest, bones=bones, faces=np.array([list(f) + [-1] * (4 - len(f)) for f in faces]))
    if not female and look['collar'] != 'open':
        v = unridge(v, rest, bones, look.get('belt', 1.02), look.get('seed', 1))
    out = make('robe', v, faces)
    at = out.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
    at.data.foreach_set('vector', rest.astype('f4').ravel())
    relax(out, 1, .4)
    modify(out, 'SUBSURF', levels=2, render_levels=2)
    r = np.empty(len(out.data.vertices) * 3, 'f4')
    out.data.attributes['rest'].data.foreach_get('vector', r)
    return out, r.reshape(-1, 3).astype(float), bones


def simulate(look, female, table, profile, final):
    """裁一件宽松的壳，胳膊放下来，让布垂好。"""
    bones = spread(np.array(final))
    hem, belt, big = look['hem'], look.get('belt', 1.02), look['sleeve']
    step = look.get('step', .0102)
    reach = .80 if big < .1 else .66
    c = Clay((-reach, -.42, hem - .06), (reach, .36, 1.56), step)
    a, b, yc = profile(c.z, table)
    if female:
        slim = 1 - .08 * st(c.z, .9, 1.05)
        a, b = a * slim, b * slim
    y = c.y - yc
    th = np.arctan2(c.x / a, -y / b)
    seed = look.get('seed', 1)
    fall = st(-c.z, -(belt - .02), -(belt - .40))
    n = look.get('pleats', 11)
    r = 1.0 + fall * look.get('deep', .055) * (np.sin(th * n + seed + np.sin(c.z * 6) * .4) * .6 + np.sin(th * n * 1.6 + seed * 2.1) * .4) + .05 * st(c.z, belt + .02, belt + .09)
    d = (np.sqrt((c.x / a) ** 2 + (y / b) ** 2) - r) * np.minimum(a, b)
    if female:
        for s in (1, -1):
            d = smin(d, c.egg((s * .066, -.066, 1.255), (.058, .052, .058)), .05)
    s, e, w = bones
    fore = (w - e) / np.linalg.norm(w - e)
    for m in (1, -1):
        f = np.array([m, 1, 1])
        d = smin(d, c.rod((m * .04, .012, 1.40), (m * .150, .006, 1.372), .050, .052), .05)
        if big < .1:
            arm = smin(c.rod(s * f, e * f, .058, .054), c.rod(e * f, w * f, .054, big + .004), .03)
        else:  # 大袖：从小臂往下挂一片
            arm = smin(c.rod(s * f, e * f, .066, .064), c.rod(e * f, w * f, .058, .050), .03)
            y0, y1 = e[1] + .05, w[1] - .03
            t = np.clip((y0 - c.y) / (y0 - y1), 0, 1)
            top = e[2] + (w[2] - e[2]) * t + .02
            low = top - .10 - t ** .7 * (big - .10)
            mid = m * (e[0] + (w[0] - e[0]) * t + (top - c.z) * .25)
            sheet = np.maximum(np.maximum(np.abs(c.x - mid) - .024, np.maximum(c.z - top, low - c.z)), np.maximum(c.y - y0, y1 - c.y))
            arm = smin(arm, sheet, .05)
        d = smin(d, arm, .045)
    c.join(d)
    ob = c.mesh('garment', 5)
    p = points(ob)
    neck = np.hypot(p[:, 0], p[:, 1] - .020)
    way = [fore * np.array([m, 1, 1]) for m in (1, -1)]
    ends = [np.where(np.sign(p[:, 0]) == m, (p - w * np.array([m, 1, 1])) @ way[i], -9) for i, m in enumerate((1, -1))]
    far = armness(p, bones) > .5
    tip = np.maximum(ends[0], ends[1]) if big < .1 else (w[1] - .012) - p[:, 1]
    bad = (p[:, 2] < hem) | ((neck < .066) & (p[:, 2] > 1.42)) | (p[:, 2] > 1.475) | ((tip > -.002) & far)
    if look['collar'] in ('cross', 'open'):  # 领口裁成尖的
        bad |= (np.abs(p[:, 0]) < (p[:, 2] - 1.362) * .50) & (p[:, 1] < .01) & (p[:, 2] > 1.35)
    prune(ob, bad)
    loose_bits(ob)
    p = points(ob)
    rest = p.copy()
    body = mannequin(bones, table, profile, female, hem)
    for o in (ob, body):
        q = points(o)
        o.shape_key_add(name='open')
        key = o.shape_key_add(name='down')
        key.data.foreach_set('co', lower(q, bones).astype('f4').ravel())
        key.value = 0
        key.keyframe_insert('value', frame=2)
        key.value = 1
        key.keyframe_insert('value', frame=22)
    body.modifiers.new('hit', 'COLLISION')
    body.collision.thickness_outer, body.collision.cloth_friction = .004, 9
    # 固定：腰带、领口、（窄袖）袖口。
    neck = np.hypot(p[:, 0], p[:, 1] - .020)
    pin = np.zeros(len(p))
    if look.get('sash', .03) or look['cut'] == 'high':
        pin = np.maximum(pin, st(.022 - np.abs(p[:, 2] - belt), -.004, .004) * (np.abs(p[:, 0]) < .24))
    pin = np.maximum(pin, st(p[:, 2], 1.432, 1.446) * (neck < .13))
    if look['collar'] != 'round':
        v = np.abs(np.abs(p[:, 0]) - (p[:, 2] - 1.362) * .50)
        pin = np.maximum(pin, ((v < .016) & (p[:, 1] < .01) & (p[:, 2] > 1.355)) * 1.)
    if big < .1:
        q = p.copy()
        q[:, 0] = np.abs(q[:, 0])
        pin = np.maximum(pin, st((q - w) @ fore, -.030, -.018) * (armness(p, bones) > .5))
    group = ob.vertex_groups.new(name='pin')
    for v in np.flatnonzero(pin > .01):
        group.add([int(v)], float(pin[v]), 'REPLACE')
    m = ob.modifiers.new('cloth', 'CLOTH')
    k, h = m.settings, m.collision_settings
    k.quality, k.mass, k.time_scale = 5, .22, 1.
    k.tension_stiffness = k.compression_stiffness = look.get('stiff', 14)
    k.shear_stiffness, k.bending_stiffness, k.air_damping = 4, look.get('bend', .35), 1.4
    k.tension_damping = k.compression_damping = 6
    k.vertex_group_mass, k.pin_stiffness, k.shrink_min = 'pin', 1, look.get('shrink', -.05)
    h.use_collision, h.distance_min, h.collision_quality, h.use_self_collision = True, .003, 3, False
    m.point_cache.frame_start, m.point_cache.frame_end = 1, 70
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = 1, 70
    for f in range(1, look.get('frames', 46) + 1):
        scene.frame_set(f)
    got = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    v = np.empty(len(got.vertices) * 3, 'f4')
    got.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3).astype(float)
    say('布料', len(v), '点')
    faces = [tuple(f.vertices) for f in ob.data.polygons]
    drop(body, ob)
    return v, rest, faces, bones


def loose_bits(ob):
    """只留最大的一块。"""
    n = len(ob.data.vertices)
    e = np.empty(len(ob.data.edges) * 2, 'i4')
    ob.data.edges.foreach_get('vertices', e)
    e = e.reshape(-1, 2)
    root = np.arange(n)
    for _ in range(4000):
        low = np.minimum(root[e[:, 0]], root[e[:, 1]])
        new = root.copy()
        np.minimum.at(new, e[:, 0], low)
        np.minimum.at(new, e[:, 1], low)
        new = new[new]
        if (new == root).all():
            break
        root = new
    ids, count = np.unique(root, return_counts=True)
    if len(ids) > 1:
        prune(ob, root != ids[np.argmax(count)])


def mannequin(bones, table, profile, female, hem):
    """挡布用的身子，比衣服瘦一圈。"""
    c = Clay((-.80, -.45, -.01), (.80, .24, 1.52), .013)
    a, b, yc = profile(c.z, [r for r in table if r[0] > .9] + [(.80, .165, .112, .0), (.70, .15, .10, .0)])
    c.join(np.maximum((np.sqrt((c.x / a) ** 2 + ((c.y - yc) / b) ** 2) - .90) * np.minimum(a, b), .78 - c.z))
    s, e, w = bones
    for m in (1, -1):
        f = np.array([m, 1, 1])
        c.join(c.rod((m * .04, .012, 1.395), (m * .150, .006, 1.37), .042, .043), .04)
        c.join(c.rod(s * f, e * f, .046, .038), .03)
        c.join(c.rod(e * f, w * f + (w - e) * f * .15, .038, .026), .02)
        c.join(c.rod((m * .085, 0, .84), (m * .095, -.005, .47), .078, .060), .03)
        c.join(c.rod((m * .095, -.005, .47), (m * .098, .015, .06), .056, .046), .03)
        if female:
            c.join(c.egg((m * .066, -.060, 1.255), (.050, .046, .050)), .04)
    if hem < .5:  # 衬裙，把下摆撑开
        a, b, yc = profile(c.z, table)
        cone = (np.sqrt((c.x / a) ** 2 + ((c.y - yc) / b) ** 2) - (.80 if female else .74)) * np.minimum(a, b)
        c.join(np.maximum(np.maximum(cone, c.z - .96), hem - .03 - c.z), .02)
    return c.mesh('body', 2)
