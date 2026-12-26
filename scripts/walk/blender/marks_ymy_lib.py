"""圆明园西洋楼用的石作、琉璃小件：壁柱、石瓶栏杆、花窗、卷草、贝壳、狮面、番花宝顶、修剪的圆柏。
坐标同 marks_late_lib（x 东、y 上、z 南，正面朝 +z）。雕花是用体积捏出来再减面的，凹处的暗、雨水冲出的旧痕算好写进顶点颜色。
依据：1786 年铜版画的样子、1873 年奥尔末照片、遗址石件；雕花深浅和大多数尺寸是示意。"""
import marks_late_lib as late
from marks_late_lib import *  # noqa: F401,F403
from marks_late_lib import _plain  # noqa: F401
import hashlib
import inspect
import os
import pickle
import sys
import time

import kit
import overlap
from pack import pack
import buildings_lib
from mathutils import Vector
from mathutils.bvhtree import BVHTree

MARBLE, MARBLE2, WALL, GLASS = 0xf6f1e6, 0xe6dfd0, 0xe9dfcc, 0x24343a
G_YELLOW, G_GREEN, G_BLUE, G_CYAN, G_PURPLE = 0xc8912c, 0x2f6b4a, 0x27598c, 0x2f8a94, 0x5b3a5e
COPPER = 0x6a4630
OWN = Path('D:/Projects/myProject/虹桥试做/圆明园')  # 试拍的图和捏好的形状存这里（没有这个文件夹就存到公用的地方）
if OWN.exists():
    kit.WORK = buildings_lib.WORK = OWN
KEEP = kit.WORK / 'clay'
KEEP.mkdir(exist_ok=True)
PLAIN = ('pot', 'lime', 'timber', 'tint', 'stone', 'white', 'brick')
REACH = {'now': 1.5}


# ---------- 捏好的形状存起来，下回直接用 ----------
def _load(path):
    d = np.load(path)
    p = Part()
    p.v = [tuple(v) for v in d['v'].tolist()]
    i = 0
    flat = d['f'].tolist()
    for n in d['n'].tolist():
        p.f.append(tuple(flat[i:i + n]))
        i += n
    p.t = [(0., 0.)] * i
    p.soft = d['s'] if 's' in d.files else None
    return p


def _save(path, p, **more):
    np.savez_compressed(path, **more, v=np.array(p.v, 'f4'), f=np.array([i for f in p.f for i in f], 'i4'), n=np.array([len(f) for f in p.f], 'i4'))


def rest():
    """机器大家轮着用：做满八分钟就停，捏好的和做好的都存着，回头重新排队接着做。"""
    if time.time() - kit.START > 480:
        say('未完，重新排队')
        sys.stdout.flush()
        os._exit(0)


def softly(full, low):
    """省面的模型借细模的朝向：每个点取细模上跟前一小片的平均朝向，光影圆润，不会一棱一棱像碎石头。"""
    v = np.array(full.v)
    f = np.array([(g[0], g[i], g[i + 1]) for g in full.f for i in range(1, len(g) - 1)])
    n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    mid, q = v[f].mean(1), np.array(low.v)
    tri = np.array([(g[0], g[i], g[i + 1]) for g in low.f for i in range(1, len(g) - 1)])
    own = np.zeros_like(q)
    m = np.cross(q[tri[:, 1]] - q[tri[:, 0]], q[tri[:, 2]] - q[tri[:, 0]])
    for k in range(3):
        np.add.at(own, tri[:, k], m)
    own /= np.maximum(1e-9, np.linalg.norm(own, axis=1))[:, None]
    unit = n / np.maximum(1e-12, np.linalg.norm(n, axis=1))[:, None]
    r = .45 * math.sqrt(np.linalg.norm(m, axis=1).sum() / len(tri))
    out = np.zeros_like(q)
    for i, c in enumerate(q):
        d = np.linalg.norm(mid - c, axis=1)
        w = np.exp(-(d / max(r, d.min() * 1.2)) ** 2) * (unit @ own[i] > -.1)  # 背面那层不算
        out[i] = (n * w[:, None]).sum(0) + own[i] * 1e-9
    return (out / np.maximum(1e-12, np.linalg.norm(out, axis=1))[:, None]).astype('f4')


def soften(S, p, at, turn, scale):
    """记下雕花每个点放好以后在哪、朝哪，weather 里换上。"""
    if getattr(p, 'soft', None) is None:
        return
    m = Y(S.a) @ (np.eye(3) if turn is None else Y(turn) if np.isscalar(turn) else np.asarray(turn))
    v = np.array(p.v) * A(*scale) @ m.T + S.o + Y(S.a) @ np.array(at, float)
    n = p.soft / A(*scale) @ m.T
    SOFT.append((v, n / np.linalg.norm(n, axis=1)[:, None]))


SOFT = []
_put = late.Site.put


def _put_soft(self, paint, part, at=(0, 0, 0), turn=None, scale=(1, 1, 1), color=None):
    """放零件：带着平滑朝向的，顺手记下来。"""
    soften(self, part, at, turn, scale)
    return _put(self, paint, part, at, turn, scale, color)


late.Site.put = _put_soft


def uncover(S, name):
    """出网格以前，把同平面叠在一起的面裁掉（见 overlap.py）。竹竿、雕花这些碎面自己不会叠，点都一样地收一收就行。"""
    fine = lambda key: getattr(S, 'fine', {}).get(key[0]) or (125 if key[0] in ('pot', 'lime', 'stone', 'gold', 'white', 'brick') else 64)
    for key, p in S.bag.items():  # 正好落在两格当中的点，先统一往一边收，免得同一面墙有的收上去、有的收下来，查不出重叠
        if p.f:
            g = fine(key)
            p.v = [A(*q) for q in np.round(np.array(p.v, float).reshape(-1, 3) * g + 1e-4) / g]
    new, gone = overlap.cover({k: p for k, p in S.bag.items() if p.f}, fine)
    for key, list_ in new.items():
        p = Part()
        for q, uv in list_:
            p.face(q, uv)
        S.bag[key] = p
    if gone > .001:
        say(name, f'裁掉叠着的面 {gone:.2f} 平方米')


FLAT = [False]  # 四十景的零件打开：平墙切格、按面给朝向（西洋楼有圆的白墙，不开）


def grid_walls(S, cell=.55):
    """平墙（粉墙、砖墙）的大面切成半米一格：明暗是按角点算的，一大块只有几个角，正好又有几个角压在线脚底下，就会花成一片片三角。同一面墙的格线对齐，不会裂。"""
    for (paint, color), part in list(S.bag.items()):
        if paint not in ('white', 'brick'):
            continue
        new, i = Part(), 0
        for f in part.f:
            uv, i = part.t[i:i + len(f)], i + len(f)
            q = np.array([part.v[k] for k in f], float)
            n = sum(np.cross(q[k] - q[0], q[k + 1] - q[0]) for k in range(1, len(q) - 1))
            area = np.linalg.norm(n) / 2
            if area < .2 or abs(n[1]) / (2 * area) > .05:
                new.face(q, uv)
                continue
            n /= 2 * area
            u = A(n[2], 0, -n[0]) / math.hypot(n[0], n[2])
            flat = np.stack([q @ u, q[:, 1]], 1)
            e = np.roll(flat, -1, 0) - flat
            turn = (e[:, 0] * np.roll(e, -1, 0)[:, 1] - e[:, 1] * np.roll(e, -1, 0)[:, 0]).tolist()
            if min(turn) < -1e-6 < 1e-6 < max(turn):  # 凹的不切
                new.face(q, uv)
                continue
            hold = [q]
            for along in (u, A(0, 1, 0)):
                for line in np.arange(math.ceil((q @ along).min() / cell + .05), math.floor((q @ along).max() / cell - .05) + 1) * cell:
                    cut = []
                    for g in hold:
                        d = g @ along - line
                        if d.min() > -1e-6 or d.max() < 1e-6:
                            cut.append(g)
                            continue
                        for sign in (1, -1):
                            keep = []
                            for k in range(len(g)):
                                a, b, da, db = g[k], g[(k + 1) % len(g)], d[k] * sign, d[(k + 1) % len(g)] * sign
                                if da >= -1e-9:
                                    keep.append(a)
                                if da * db < -1e-14:
                                    keep.append(a + (b - a) * da / (da - db))
                            if len(keep) > 2:
                                cut.append(np.array(keep))
                    hold = cut
            for g in hold:
                new.face(g, [(0, 0)] * len(g))
        S.bag[(paint, color)] = new


def flat_walls(parts):
    """平墙的朝向按面给：剔碎面、收坐标都可能把它带歪几度，一歪就看得出三角。"""
    for key, (attrs, _) in parts.items():
        if key.split('|')[1] in ('white', 'brick'):
            n = attrs['normal']
            k = np.abs(n).argmax(1)
            near = np.abs(n).max(1) > .9 * np.maximum(1e-6, np.linalg.norm(n, axis=1))
            snap = np.zeros_like(n)
            snap[np.arange(len(n)), k] = np.sign(n[np.arange(len(n)), k])
            n[near] = snap[near]


def smooth_out(out):
    """把记下的朝向换上去，再把因此变得一样的点并掉。"""
    if not SOFT:
        return
    v, n = (np.concatenate(q) for q in zip(*SOFT))
    SOFT.clear()
    from mathutils.kdtree import KDTree
    tree = KDTree(len(v))
    for i, q in enumerate(v):
        tree.insert(q, i)
    tree.balance()
    for key, (attrs, index) in list(out.items()):
        if key.split('|')[1] not in ('lime', 'white', 'stone', 'pot', 'gold'):
            continue
        for i, (q, was) in enumerate(zip(attrs['position'], attrs['normal'])):
            near = tree.find_range(Vector(q), 2e-4)
            if near:
                j = max(near, key=lambda one: float(n[one[1]] @ was))[1]
                if n[j] @ was > .0:
                    attrs['normal'][i] = n[j]
        table = np.concatenate([np.round(a.reshape(len(a), -1) * 4096) for a in attrs.values()], 1)
        _, first, same = np.unique(table, axis=0, return_index=True, return_inverse=True)
        out[key] = ({k: a[first] for k, a in attrs.items()}, same.ravel()[np.asarray(index)].astype(np.asarray(index).dtype))


def clay_part(name, faces, build, src=None):
    """build() 给一个捏好的物件；减到 faces 个面，变成 Part。src 是真正捏形的那个函数，改了它就重捏。"""
    def go():
        text = inspect.getsource(src or build)
        for tool in (blade, curl, leafy):  # 用到的小工具改了，也重捏
            if tool.__name__ + '(' in text:
                text += inspect.getsource(tool)
        sign = hashlib.md5(text.encode()).hexdigest()[:8]
        small = KEEP / f'{name}-{sign}-{faces}-s.npz'
        if small.exists():
            return _load(small)
        big = KEEP / f'{name}-{sign}.npz'
        if not big.exists():
            rest()
            _save(big, part_of(build()))
        p = _load(big)
        ob = thin(make(name, [(x, -z, y) for x, y, z in p.v], p.f, np.zeros((len(p.t), 2))), faces)
        q = part_of(ob)
        _save(small, q, s=softly(p, q))
        return _load(small)
    return once((name, faces), go)


# ---------- 凹处的暗、旧痕 ----------
LEVEL = [0]  # 一段接一段拼的墙：1 不上斑驳，2 再把同一高度的明暗拉平，拼起来看不出接头


def even_walls(ao, p, nn, index):
    """平墙的明暗：压在线脚、墙裙、博风板底下看不见的角点本来是黑的，会把黑往看得见的墙面上带，改成跟着旁边看得见的角点；再给个下限，平墙上不会有黑块。"""
    wall = np.abs(nn[:, 1]) < .3
    tri = np.asarray(index).reshape(-1, 3)
    for _ in range(3):
        good = ao > .45
        total, many = np.zeros(len(ao)), np.zeros(len(ao))
        for i, j in ((0, 1), (1, 2), (2, 0)):
            for a, b in ((i, j), (j, i)):
                np.add.at(total, tri[:, a], np.where(good[tri[:, b]], ao[tri[:, b]], 0))
                np.add.at(many, tri[:, a], good[tri[:, b]])
        fix = wall & ~good & (many > 0)
        ao = np.where(fix, total / np.maximum(1, many) * .92, ao)
    ao = np.where(wall, np.maximum(ao, .58), ao)
    if LEVEL[0] > 1:
        row = np.round(p[:, 1] * 50).astype(int) * 2 + (nn[:, 2] > 0)
        for r in np.unique(row[wall]):
            ids = wall & (row == r)
            ao[ids] = np.median(ao[ids])
    return ao


def weather(out, far):
    """每个点往外看有多少被挡住：缝里、檐下、雕花的底子暗；朝上的面落灰，竖面有一道道水痕。"""
    smooth_out(out)
    P, F, n = [], [], 0
    for attrs, index in out.values():
        P.append(attrs['position'])
        F.append(np.asarray(index).reshape(-1, 3) + n)
        n += len(attrs['position'])
    P, F = np.concatenate(P), np.concatenate(F)
    mid, many = np.zeros_like(P, 'f8'), np.zeros(len(P))  # 每个点周围那几个面的正中：角点常藏在隔壁料子里头，往里挪一点再量
    for c in range(3):
        np.add.at(mid, F[:, c], P[F].mean(1))
        np.add.at(many, F[:, c], 1)
    mid /= np.maximum(1, many)[:, None]
    tree = BVHTree.FromPolygons(P.tolist(), F.tolist())
    rng = np.random.default_rng(4)
    m = 6 if far else 14
    z = 1 - (np.arange(m) + .5) / m * .92
    a = np.arange(m) * 2.39996
    fan = np.stack([np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z], 1)
    reach = REACH['now']
    start = 0
    for key, (attrs, index) in out.items():
        paint = key.split('|')[1]
        p, nn = attrs['position'], attrs['normal'] / np.maximum(1e-6, np.linalg.norm(attrs['normal'], axis=1))[:, None]
        t = np.cross(nn, np.where(np.abs(nn[:, 1:2]) < .9, [[0., 1, 0]], [[1., 0, 0]]))
        t /= np.linalg.norm(t, axis=1)[:, None]
        b = np.cross(nn, t)
        pull = mid[start:start + len(p)] - p
        start += len(p)
        pull -= nn * (pull * nn).sum(1)[:, None]
        long = np.linalg.norm(pull, axis=1)
        pull /= np.maximum(1e-6, long)[:, None]

        def open_(ids, far_in):
            """这些点往面里挪 far_in 米以后，四周敞开几成。"""
            shut = np.zeros(len(ids))
            for x, y, w in fan:
                d = t[ids] * x + b[ids] * y + nn[ids] * w
                o = p[ids] + pull[ids] * far_in[:, None] + nn[ids] * .012 + d * .004
                for i in range(len(ids)):
                    hit = tree.ray_cast(Vector(o[i]), Vector(d[i]), reach)[3]
                    if hit is not None:
                        shut[i] += 1 - (hit / reach) ** 1.4
            return 1 - shut / m
        ao = open_(np.arange(len(p)), np.minimum(.05, long * .3))
        # 大块的平面只有几个角点，角点常常正好藏在柱脚、线脚底下：往里再量两处，取敞亮的两个平均，免得一整块跟着发黑
        big = np.where(long > .5)[0]
        if len(big):
            more_ = np.sort(np.stack([ao[big], open_(big, np.minimum(.26, long[big] * .35)), open_(big, np.minimum(.75, long[big] * .5))]), 0)
            ao[big] = np.maximum(more_[1:].mean(0), .8 * open_(big, long[big]))  # 整块的正中是敞亮的，四角就不许压得太黑
        if FLAT[0] and paint in ('white', 'brick'):
            ao = even_walls(ao, p, nn, index)
        col = attrs.get('color')
        if col is None:
            col = np.ones((len(p), 4), 'f4')
        col = col.astype('f4')
        k = np.clip((ao - .12) / .80, 0, 1)
        if paint in ('stone', 'lime', 'white', 'brick', 'tint'):
            q = p.astype('f4')
            streak = noise(q * A(5.2, .42, 5.2), 1., 5).ravel()
            blot = noise(q, .8, 2).ravel()
            if LEVEL[0]:
                streak, blot = streak * 0, blot * 0
            side = 1 - np.abs(nn[:, 1])
            stain = np.clip(.10 + .34 * (1 - k) + .16 * np.clip(streak, 0, 1) * side + .07 * blot + .10 * np.clip(nn[:, 1], 0, 1), 0, .75)[:, None]
            grime = hexed(0x7d7260)
            col[:, :3] = (col[:, :3] * (1 - stain) + col[:, :3] * grime * stain) * (.46 + .54 * k)[:, None] * 1.06
        elif paint == 'pot' and np.allclose(col[:, :3], hexed(COPPER), atol=.02):  # 旧铜：高处磨亮，凹处发绿发黑
            green = hexed(0x46604f)
            w = np.clip((1 - k) * 1.1 + .18 * noise(p.astype('f4'), 9., 3).ravel(), 0, .8)[:, None]
            col[:, :3] = (col[:, :3] * 1.25 * (1 - w) + green * w) * (.5 + .5 * k)[:, None]
        else:
            col[:, :3] *= (.42 + .58 * k)[:, None]
        col[:, :3] = np.round(np.clip(col[:, :3], 0, 1) * 85) / 85
        attrs['color'] = col
        if not far and paint in ('lime', 'white', 'stone', 'brick'):
            bad, where = overlap.exposed(p, nn, index, k, lambda o, d: tree.ray_cast(Vector(o), Vector(d).normalized(), 1.)[3] is not None, .12, .004)
            if bad > .05:
                say(key, f'!!! 露在外面却接近全黑 {bad:.3f} 平方米', where[:4])
        if paint in PLAIN and 'uv' in attrs:
            attrs['uv'] = attrs['uv'] * 0
    return out


def _preview(out):
    """试拍用：把写好颜色的网格摆进场景。"""
    obs = []
    for key, (attrs, index) in out.items():
        paint = key.split('|')[1]
        p = attrs['position']
        ob = make('show-' + key, np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1), np.asarray(index).reshape(-1, 3).tolist())
        n = attrs['normal'] / np.maximum(1e-6, np.linalg.norm(attrs['normal'], axis=1))[:, None]
        try:
            ob.data.normals_split_custom_set_from_vertices(np.stack([n[:, 0], -n[:, 2], n[:, 1]], 1).tolist())
        except Exception:
            pass
        if len(ob.data.vertices) == len(p):
            colour(ob, attrs['color'][:, :3])
        if 'uv' in attrs:
            ids = np.asarray(index).ravel()
            ob.data.uv_layers.new(name='uv').data.foreach_set('uv', attrs['uv'][ids].astype('f4').ravel())
        m = bpy.data.materials.get('vc-' + paint)
        if not m:
            m = bpy.data.materials.new('vc-' + paint)
            m.use_nodes = True
            t, b = m.node_tree, m.node_tree.nodes['Principled BSDF']
            c = t.nodes.new('ShaderNodeVertexColor')
            c.layer_name = 'Col'
            pic = {'q-paint': 'paint', 'q-door': 'door', 'q-lattice': 'lattice', 'q-fence': 'fence'}.get(paint)
            flat = {'q-gilt': 0xe0a93f, 'thatch': 0x8f7a4e, 'mat': 0x9a855a, 'earth': 0x6b5540, 'tile': 0x74777a, 'ridge': 0x7c7f82, 'brick': 0x9a9a95, 'dark': 0x3a2c22, 'q-wall': 0x8a3324, 'q-marble': 0xcfcbbf, 'q-lacquer': 0x8c2a1c}.get(paint)
            mix = t.nodes.new('ShaderNodeMix')  # 顶点颜色乘上网页里真用的贴图（或大致的底色）
            mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
            mix.inputs[0].default_value = 1
            t.links.new(c.outputs[0], mix.inputs[6])
            mix.inputs[7].default_value = (*(hexed(flat) if flat else (1, 1, 1)), 1)
            if pic:
                im = t.nodes.new('ShaderNodeTexImage')
                im.image = bpy.data.images.load(str(late.OUT / 'beijing' / f'{pic}_d.webp'), check_existing=True)
                t.links.new(im.outputs[0], mix.inputs[7])
                if pic == 'fence':  # 镂空的
                    t.links.new(im.outputs[1], b.inputs['Alpha'])
            t.links.new(mix.outputs[2], b.inputs['Base Color'])
            b.inputs['Roughness'].default_value = {'pot': .28}.get(paint, .8)
        dress(ob, m)
        obs.append(ob)
    return obs


class Marks(late.Marks):
    """同 marks_late_lib 的 Marks，多两样：颜色里带上凹处的暗和旧痕；试拍的图看得到这些颜色。"""

    def add(self, name, fn, view=None, far=None, **kw):
        kept = KEEP.parent / 'pieces' / f'{name}.pkl'
        if 'join' in args():  # join：不重做，把各件上回存下的拼成一个文件
            if (self.only and name not in self.only.split(',')) or not kept.exists():
                return  # 还没做的先空着，网页上照样能走
            got = pickle.loads(kept.read_bytes())
            for attrs, _ in got['parts'].values():  # 明暗分三十二档就够，再细眼睛看不出，文件却大一成
                if 'color' in attrs:
                    attrs['color'] = np.round(attrs['color'] * 32) / 32
            self.parts.update(got['parts'])
            self.solid[name] = got['solid']
            if got['lamps']:
                self.lamps[name] = got['lamps']
            return
        if self.only and name not in self.only.split(','):
            return
        if 'since' in args() and kept.exists() and kept.stat().st_mtime > float(args()['since']):
            return  # 这一轮已经做好的
        rest()
        mine = {}
        views = view if isinstance(view, list) else [view]
        for rough in (False, True):
            S = Site(self.era, rough)
            tally = {}
            if 'stat' in args():
                import sys as _s
                raw = S.put

                def put(paint, part, *a, **k):
                    f = _s._getframe(1)
                    while f.f_code.co_name in ('box', 'put', 'carve'):
                        f = f.f_back
                    key = f'{f.f_code.co_name}/{paint}'
                    tally[key] = tally.get(key, 0) + sum(len(q) - 2 for q in part.f)
                    return raw(paint, part, *a, **k)
                S.put = put
            (far if rough and far else fn)(S, **kw)
            if tally:
                say(name, sorted(((v, k) for k, v in tally.items()), reverse=True)[:14])
            if 'fast' in args():
                continue
            uncover(S, name)
            if FLAT[0] and not rough:
                grid_walls(S)
            parts, shows = finish(S, name + ('~far' if rough else ''))
            for ob, *_ in shows:
                bpy.data.objects.remove(ob)
            if FLAT[0]:
                flat_walls(parts)
            count = sum(len(i) for _, i in parts.values()) // 3
            say(name, '粗' if rough else '细', count, '面', '!!! 面数超了' if count > (2900 if rough else 41500) else '')
            if 'stat' in args():
                say(sorted(((len(v[1]) // 3, k.split('|')[1]) for k, v in parts.items()), reverse=True))
            LEVEL[0] = getattr(S, 'level', 0)
            weather(parts, rough)
            self.parts.update(parts)
            mine.update(parts)
            if not rough:
                solid, lamps = S.solid, S.lamps
                self.solid[name] = S.solid
                if S.lamps:
                    self.lamps[name] = S.lamps
            if 'shot' in args() and rough == (args()['shot'] == 'far'):
                obs = _preview(parts)
                for i, (eye, at, *lens) in enumerate(views):
                    shoot(f'{name}{i or ""}' + ('-far' if rough else ''), eye, at, (1040, 650), lens[0] if lens else 38, 6, (54, 0, -28))
                for ob in obs:
                    bpy.data.objects.remove(ob)
        if mine:
            kept.parent.mkdir(exist_ok=True)
            kept.write_bytes(pickle.dumps({'parts': mine, 'solid': solid, 'lamps': lamps}))

    def save(self, later=None):
        """later：{文件名尾巴: 那一年代才有的几件}，各写一份，走到那一步才下载；其余的写进头一份。"""
        if self.only:
            return super().save()
        everything = (self.parts, self.solid, self.lamps)
        file, taken = self.file, set()
        of = lambda full: full.split('|')[0].split('~')[0]
        for tail, names in (later or {}).items():
            taken |= set(names)
            self.parts, self.solid, self.lamps = ({k: v for k, v in d.items() if of(k) in names} for d in everything)
            self.file = file + tail
            if self.parts:
                super().save()
                pack(late.OUT / 'marks' / f'{self.file}.bin')
        self.parts, self.solid, self.lamps = ({k: v for k, v in d.items() if of(k) not in taken} for d in everything)
        self.file = file
        super().save()
        pack(late.OUT / 'marks' / f'{self.file}.bin')


# ---------- 雕花 ----------
def blade(c, P, W, k=.02, fine=4, thin=.40, vein=True):
    """扁的石雕叶带：贴着墙，由粗到细，中间起一道脊，两边各压一道浅沟。P 是走向，W 是半宽。"""
    P, W = curve(P, W, fine) if fine else (np.array(P, float), np.array(W, float))
    c.join(c.path(P, W, (1, thin, 1), .012), k)
    if vein and max(W) > c.step * 1.6:
        d = np.gradient(np.asarray(P, float), axis=0)
        d /= np.maximum(1e-6, np.linalg.norm(d, axis=1))[:, None]
        s = np.stack([-d[:, 2], 0 * d[:, 0], d[:, 0]], 1)
        up = np.zeros((len(P), 3))
        up[:, 1] = -W * thin
        for q in (1, -1):
            c.cut(c.path(P + s * (W * .46)[:, None] * q + up * 1.05, W * .17, k=.004), .008)
        c.join(c.path(P + up * .92, W * .20, k=.004), .008)


def curl(c, at, r, turns=1.6, way=1, thick=.05, y=0., start=0., out=.0):
    """一个涡卷：扁叶带从外往里绕，越绕越细，当中一粒圆心。"""
    n = 26
    P, R = [], []
    for i in range(n):
        t = i / (n - 1)
        a = start + way * t * turns * 2 * math.pi
        rr = r * (1 - t) ** .85 + .012
        P.append((at[0] + math.cos(a) * rr, y - out * .5 * t, at[1] + math.sin(a) * rr))
        R.append(thick * 1.25 * (1 - .72 * t))
    blade(c, P, R, thick * .3, 0)
    c.join(c.egg((at[0], y - out * .5 - thick * .2, at[1]), (thick * .85, thick * .6, thick * .85)), thick * .15)
    return P[0]


def leafy(c, root, tip, wide, y=0., ribs=3, curl_=.10):
    """一片毛茛叶：扁叶身、几对尖裂片、中脊和侧脉，叶尖收薄、略往外翻。"""
    a, b = np.array(root, float), np.array(tip, float)
    d = b - a
    long = np.linalg.norm(d)
    d /= long
    s = A(-d[1], d[0])
    q = lambda u, v, o: (a[0] + d[0] * u * long + s[0] * v, y - o, a[1] + d[1] * u * long + s[1] * v)
    for i in range(ribs):
        u = .10 + .60 * i / max(1, ribs - 1)
        w = wide * (.66 + .34 * math.sin(math.pi * (u + .15)))
        for k in (1, -1):
            blade(c, [q(u, 0, .0), q(u + .11, k * w * .30, .012), q(u + .24, k * w * .56, .004)], [.10 * wide + .008, .15 * wide + .006, .02 * wide + .003], .012, 2, vein=wide > .3)
    blade(c, [q(0, 0, .0), q(.45, 0, .02), q(.82, 0, curl_ * long * .5 + .015), q(1, 0, curl_ * long + .02)], [.13 * wide + .010, .19 * wide + .006, .12 * wide + .005, .015 * wide + .003], .012, 3)


def scroll_clay(step=.017):
    """一对大 C 形卷草：山花两边、扶壁上用。扁叶带由粗到细，叶子从弯处分出来。宽 1.6、高 1，朝 -y。"""
    c = Clay((-.98, -.20, -.12), (.98, .07, 1.15), step)
    blade(c, [(-.62, 0, .14), (-.2, 0, .02), (.28, 0, .16), (.58, 0, .52), (.53, 0, .86)], [.075, .135, .15, .115, .065], .02, 6)
    curl(c, (-.62, .36), .22, 1.5, -1, .075, 0, -math.pi / 2, .05)
    curl(c, (.36, .86), .17, 1.4, 1, .062, 0, 0, .05)
    leafy(c, (-.10, .08), (.26, .74), .42, .0, 4)
    leafy(c, (.50, .36), (.92, .58), .30, .0, 3)
    leafy(c, (-.36, .10), (-.92, -.02), .26, .0, 3)
    leafy(c, (.56, .62), (.86, .96), .22, .0, 2)
    return carved(c, 'scroll', 12000, 1, 1, 50)


def shell_clay():
    """贝壳形的雕饰：十一道棱扇开，根上一对小卷。宽 1、高 .8，朝 -y。"""
    c = Clay((-.62, -.34, -.12), (.62, .05, .82), .018)
    c.join(c.egg((0, .02, .30), (.44, .12, .42)), .03)
    for i in range(11):
        a = math.radians(-78 + i * 15.6)
        tip = (math.sin(a) * .52, -.06, .10 + math.cos(a) * .62)
        c.join(c.path([(math.sin(a) * .06, -.05, .06), (math.sin(a) * .30, -.17, .08 + math.cos(a) * .36), tip], [.022, .046, .052], fine=3), .018)
    for k in (1, -1):
        curl(c, (k * .20, .0), .11, 1.3, k, .035, -.06, math.pi / 2, .05)
    c.join(c.ball((0, -.13, .04), .07), .03)
    return carved(c, 'shell', 6000, 1, 1, 50)


def lionet_clay():
    return lion_clay(True)


def lion_clay(small=False):
    """狮子头：鼻梁短宽，口鼻往前凸成狮吻，两只圆耳，嘴张着留出水口，鬃毛两圈、一缕缕分开往后披。脸朝 -y，头宽约 1.2。"""
    c = Clay((-.70, -.92, -.70), (.70, .1, .74), .0165)
    for ring, (r, n, ln, w, y0) in enumerate(((.44, 12, .20, .088, -.03), (.33, 11, .17, .080, -.15)) if not small else ((.37, 11, .15, .118, -.06),)):  # 先外圈后里圈，缕和缕之间留沟
        for i in range(n):
            a = 2 * math.pi * (i + ring * .5) / n
            s, u = math.sin(a), math.cos(a)
            b = .055  # 都往一边打卷
            p = [(s * (r - .12), y0 - .03, u * (r - .10)), (s * r + b * u * .6, y0 - .06, u * r - b * s * .6), (s * (r + ln * .6) + b * u, y0 - .03, u * (r + ln * .6) - b * s), (s * (r + ln) - b * u * .2, y0 + .01, u * (r + ln) + b * s * .2)]
            c.join(c.path(p, [w * .85, w, w * .85, .034], (1, .8, 1), fine=3), .004)
    c.join(c.egg((0, -.16, .05), (.32, .28, .31)), .012)
    c.join(c.egg((0, -.46, -.03), (.215, .27, .145)), .05)  # 口鼻一整块往前凸
    c.join(c.egg((0, -.44, .115), (.130, .25, .095)), .04)  # 鼻梁短而宽、平
    c.join(c.egg((0, -.735, .060), (.118, .055, .052)), .014)  # 鼻头宽，像倒三角
    c.join(c.egg((0, -.745, .015), (.055, .045, .045)), .014)
    for k in (1, -1):
        c.join(c.egg((k * .108, -.660, -.075), (.122, .115, .082)), .012)  # 上唇两瓣鼓起
        c.cut(c.egg((k * .185, -.43, .155), (.070, .09, .046)), .02)  # 眼窝
        c.join(c.egg((k * .180, -.385, .150), (.050, .045, .038)), .006)
        c.join(c.path([(k * .070, -.50, .195), (k * .18, -.475, .235), (k * .31, -.33, .200)], [.046, .056, .030], fine=3), .016)  # 眉骨低平
        c.join(c.egg((k * .270, -.30, -.02), (.085, .12, .100)), .03)  # 颧骨
        c.join(c.egg((k * .315, -.26, .375), (.118, .062, .118)), .010)  # 圆耳
        c.cut(c.egg((k * .315, -.335, .370), (.066, .045, .068)), .012)
        c.cut(c.egg((k * .055, -.790, .050), (.026, .03, .017)), .004)  # 鼻孔
        for q in (0, 1):  # 下颌两旁的鬃毛，往后往外披，不挂在嘴下面
            c.join(c.path([(k * (.15 + q * .09), -.34 + q * .06, -.27), (k * (.21 + q * .12), -.29 + q * .06, -.40 + q * .05), (k * (.20 + q * .17), -.17, -.52 + q * .08)], [.070, .072, .028], (1, .8, 1), fine=3), .006)
    c.cut(c.rod((0, -.84, -.01), (0, -.80, -.13), .013), .008)  # 人中
    c.join(c.egg((0, -.52, -.265), (.150, .185, .062)), .025)  # 下颌，比上唇缩进一点
    c.join(c.path([(0, -.36, -.30), (0, -.32, -.42), (0, -.20, -.53)], [.080, .075, .030], (1, .8, 1), fine=3), .008)
    c.cut(c.egg((0, -.68, -.190), (.135, .27, .056)), .012)  # 张开的嘴
    for k in (1, -1):
        c.join(c.rod((k * .095, -.690, -.135), (k * .088, -.690, -.205), .020), .004)  # 两颗犬齿
    c.cut(c.rod((0, -.8, -.185), (0, -.2, -.16), .050), .006)  # 出水口
    return carved(c, 'lionface', 9000 if small else 14000, 1, 1, 50)


def flower_clay():
    """番花：一层层翻开的花瓣，琉璃顶花、墙上团花都用它。朝 -y，直径约 1。"""
    c = Clay((-.56, -.26, -.56), (.56, .04, .56), .018)
    for ring, (r, n, y, w) in enumerate(((.44, 8, -.02, .13), (.28, 8, -.08, .10), (.14, 6, -.13, .07))):
        for i in range(n):
            a = 2 * math.pi * (i + ring * .5) / n
            s, u = math.sin(a), math.cos(a)
            c.join(c.path([(s * r * .3, y, u * r * .3), (s * r * .8, y - .06, u * r * .8), (s * r * 1.12, y - .01, u * r * 1.12)], [w * .5, w, w * .5], (1, .45, 1), fine=2), .012)
    c.join(c.ball((0, -.16, 0), .07), .02)
    return carved(c, 'flower', 5000, 1, 1, 50)


def garland_clay():
    """垂下来的花果串：圆果子一颗颗分得开，叶子从两边伸出来，顶上系着丝带。宽约 .5、高 1.5，朝 -y。"""
    c = Clay((-.36, -.24, -.05), (.36, .05, 1.58), .0165)
    for i in range(8):
        z, k = 1.32 - i * .155, 1 if i % 2 else -1
        for q in (k, -k):
            leafy(c, (q * .04, z), (q * (.29 - .012 * i), z - .13 - .03 * (i % 3)), .20, -.005, 2)
    rng = np.random.default_rng(3)
    for i in range(13):
        t = i / 12
        z, w = 1.36 - t * 1.28, .10 * math.sin(math.pi * min(1, t * 1.1 + .12))
        for x in ((-w, w) if i % 2 else (0,)):
            r = (.070 if i % 3 else .082) * (1 - .35 * t)
            c.join(c.ball((x + rng.uniform(-.01, .01), -.055, z), r), .003)
    for k in (1, -1):
        blade(c, [(0, -.04, 1.47), (k * .17, -.06, 1.53), (k * .28, -.03, 1.43), (k * .17, -.03, 1.33)], [.025, .055, .045, .015], .006, 3)
    c.join(c.ball((0, -.07, 1.47), .05), .004)
    return carved(c, 'garland', 11000, 1, 1, 50)


def drop_part():
    """壁柱上的小花果串，几十处都用，所以是省面的：五颗果、四对折叶。宽约 .5、高 1.5。"""
    p = Part()
    for i, (y, r) in enumerate(((1.36, .10), (1.10, .13), (.80, .125), (.52, .105), (.28, .08))):
        knob(p, (i % 2 - .5) * .05, y, r * .95, .035, 7)
        if i < 4:
            for s in (1, -1):
                a, b, m = (s * .05, y - .02, .03), (s * .27, y - .22, .05), (s * .19, y - .06, .085)
                n = (s * .10, y - .22, .03)
                p.face([a, b, m] if s > 0 else [a, m, b], [(0, 0)] * 3)
                p.face([a, n, b] if s > 0 else [a, b, n], [(0, 0)] * 3)
    return crease(p, 75)


def crease(p, angle=62, part=None):
    """直接起面做的雕花：相邻面夹角不大的地方朝向连起来，看着是圆的；棱角还留着。朝向逐角记在 p.soft。"""
    v = np.array(p.v)
    norm = []
    for f in p.f:
        q = v[list(f)]
        n = np.cross(q[1] - q[0], q[2] - q[0]) + (np.cross(q[2] - q[0], q[3] - q[0]) if len(f) > 3 else 0)
        norm.append(n)
    unit = [n / max(1e-12, np.linalg.norm(n)) for n in norm]
    spot = {}
    for k, f in enumerate(p.f):
        for c in f:
            spot.setdefault(tuple(np.round(v[c], 4)), []).append(k)
    soft = np.zeros_like(v)
    lim = math.cos(math.radians(angle))
    for k, f in enumerate(p.f):
        for c in f:
            n = sum(norm[q] for q in spot[tuple(np.round(v[c], 4))] if unit[q] @ unit[k] > lim)
            soft[c] = n / max(1e-12, np.linalg.norm(n))
    p.soft = soft.astype('f4')
    return p


def facing(p, pts):
    """浮雕上的面都朝外（+z）。"""
    a, b, c = (np.array(q, float) for q in pts[:3])
    p.face(pts if np.cross(b - a, c - a)[2] >= 0 else pts[::-1], [(0, 0)] * len(pts))


def fold(p, root, tip, wide, y, lift, bend=0., teeth=0):
    """一片折叶：中脊高，两边低，叶尖收薄贴墙。bend 往一边弯，teeth 给叶边留缺口（莨苕叶）。"""
    (x0, z0), (x1, z1) = root, tip
    L = math.hypot(x1 - x0, z1 - z0)
    ux, uz = (x1 - x0) / L, (z1 - z0) / L
    def at(t, w, d):
        w = w + bend * L * math.sin(math.pi * t)
        return (x0 + ux * L * t - uz * w, z0 + uz * L * t + ux * w, y + d)
    if teeth:
        teeth += 2
        ts = [i / teeth for i in range(teeth + 1)]
        ridge = [at(t, 0, lift * (.55 + .45 * math.sin(math.pi * min(1, t * 1.15)) if t < 1 else 0)) for t in ts]
        w = lambda t: wide * .74 * math.sin(math.pi * min(1, t * .74 + .20)) ** .7
        for s in (1, -1):
            for i in range(teeth):
                a, b = ts[i], ts[i + 1]
                low = at(a, s * w(a) * .62, lift * .16)
                out = at(a + (b - a) * .86, s * w((a + b) / 2) * 1.12, 0) if i < teeth - 1 else at(1, 0, 0)
                nxt = at(b, s * w(b) * .62, lift * .16) if i < teeth - 1 else at(1, 0, 0)
                if i < teeth - 1:
                    facing(p, [ridge[i], ridge[i + 1], nxt, low])
                    facing(p, [low, nxt, out])
                else:
                    facing(p, [ridge[i], at(1, 0, 0), low])
        return
    ridge = [at(0, 0, lift * .5), at(.38, 0, lift), at(.72, 0, lift * .7), at(1, 0, 0)]
    for s in (1, -1):
        rim = [at(0, s * .02, 0), at(.36, s * wide * .62, 0), at(.70, s * wide * .50, .004), at(1, 0, 0)]
        for i in range(3):
            facing(p, [ridge[i], ridge[i + 1], rim[i + 1], rim[i]] if i < 2 else [ridge[i], ridge[3], rim[i]])


def strip(p, path, wide, lift, y=0., vein=True):
    """贴墙的一条石带：两边斜下去，中间一道浅槽。path 是 (横, 竖)，wide、lift 是一头到一头的宽窄高低。"""
    q = np.array(path, float)
    n = len(q)
    d = np.gradient(q, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    side = np.stack([-d[:, 1], d[:, 0]], 1)
    t = np.linspace(0, 1, n)
    w, h = np.interp(t, np.linspace(0, 1, len(wide)), wide) / 2, np.interp(t, np.linspace(0, 1, len(lift)), lift)
    cut = [(-1, -.02), (-.55, 1), (0, .55), (.55, 1), (1, -.02)] if vein else [(-1, -.02), (-.4, 1), (.4, 1), (1, -.02)]
    rows = [[(q[i, 0] + side[i, 0] * w[i] * a, q[i, 1] + side[i, 1] * w[i] * a, y + h[i] * b) for a, b in cut] for i in range(n)]
    for a, b in zip(rows, rows[1:]):
        for k in range(len(cut) - 1):
            facing(p, [a[k], a[k + 1], b[k + 1], b[k]])


def spiral(at, r, a0, turns, way=1, n=12, r1=.16):
    """卷草头：从外往里收的螺线，起点在 a0 方向（弧度，0 朝右，逆时针为正）。"""
    return [(at[0] + math.cos(a0 + way * 2 * math.pi * turns * t) * r * (1 - (1 - r1) * t ** .85), at[1] + math.sin(a0 + way * 2 * math.pi * turns * t) * r * (1 - (1 - r1) * t ** .85)) for t in np.linspace(0, 1, n)]


def bend_(a, b, c, d, n=8):
    """一段弯：两头加两个拉手。"""
    t = np.linspace(0, 1, n)[:, None]
    a, b, c, d = (np.array(q, float) for q in (a, b, c, d))
    return [tuple(q) for q in a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + d * t ** 3]


def knob(p, x, y, r, z=0., n=8, tall=1.):
    """半个圆果，嵌在墙上。"""
    ring = [[(x + math.cos(a) * r * k, y + math.sin(a) * r * k, z + r * h * tall) for a in np.arange(n) * 2 * math.pi / n] for k, h in ((.95, -.30), (1, .05), (.82, .60), (.44, .90))][0 if n > 8 else 1:]
    for lo, hi in zip(ring, ring[1:]):
        for i in range(n):
            facing(p, [lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]])
    facing(p, ring[-1])


def bloom(p, x, y, r, z=0., n=6):
    """一朵六瓣花：花瓣圆头，瓣间有缝，当中一颗蕊。"""
    for i in range(n):
        a = 2 * math.pi * (i + .5) / n
        P = lambda q, k, h: (x + math.cos(a + q) * r * k, y + math.sin(a + q) * r * k, z + r * h)
        g = math.pi / n
        mid = [P(0, .20, .18), P(0, .66, .42), P(0, 1.0, .10)]
        for s in (1, -1):
            rim = [P(s * g, .22, .06), P(s * g * .94, .62, .14), P(s * g * .62, .93, .06)]
            facing(p, [mid[0], mid[1], rim[1], rim[0]])
            facing(p, [mid[1], mid[2], rim[2], rim[1]])
            facing(p, [rim[1], rim[2], P(s * g, .40, -.02)])
    knob(p, x, y, r * .27, z + r * .14, 6)


def shell_part(n=9, w=.52, h=.66, lift=.17):
    """贝壳：一道道棱扇开，沟分明，根上一对小卷。宽 1、高 .8。"""
    p = Part()
    a0 = math.radians(80)
    P = lambda a, k, d: (math.sin(a) * w * k, .08 + math.cos(a) * h * k, d)
    for i in range(n):
        a, g = a0 * (2 * (i + .5) / n - 1), a0 / n
        mid = [P(a, .10, lift * .45), P(a, .58, lift), P(a, .92, lift * .72), P(a, 1.06, 0)]
        for s in (1, -1):
            rim = [P(a + s * g, .10, lift * .35), P(a + s * g, .58, lift * .50), P(a + s * g, .90, lift * .20), P(a + s * g * .7, 1.0, 0)]
            for k in range(3):
                facing(p, [mid[k], mid[k + 1], rim[k + 1], rim[k]])
    if n > 5:
        for s in (1, -1):
            strip(p, [(s * abs(x), y) for x, y in spiral((.17, .05), .11, math.pi, 1.05, -1, 8)], [.07, .05], [.10, .08], vein=False)
        knob(p, 0, .06, .085, .02, 6)
    return crease(p)


def scroll_part(rich=True):
    """C 形卷草，直接起面。样子、大小和 scroll_clay 一样，小处用。"""
    p = Part()
    k = 1 if rich else .54
    n = lambda v: max(4, round(v * k))
    strip(p, spiral((-.60, .36), .25, -math.pi / 2, 1.15, -1, n(12))[::-1] + bend_((-.52, .10), (-.15, -.06), (.34, .02), (.56, .46), n(9)) + spiral((.36, .66), .23, -.35, 1.05, 1, n(11)), [.05, .11, .17, .15, .10, .05], [.07, .11, .13, .12, .08], vein=rich)
    fold(p, (-.08, .10), (.10, .66), .30, .0, .10, -.10, 4 if rich else 0)
    fold(p, (.52, .34), (.94, .50), .22, .0, .08, .08, 3 if rich else 0)
    fold(p, (-.40, .10), (-.94, -.02), .20, .0, .08, .06, 3 if rich else 0)
    if rich:
        fold(p, (.16, .14), (.66, -.02), .18, .0, .07, -.08, 3)
        knob(p, -.60, .36, .07, .03, 6)
        knob(p, .36, .66, .065, .03, 6)
    return crease(p)


def _slab(p, half, high):
    """浮雕的底板：四周一道边，里头略低一点，花从板上长出来。"""
    b, d = .05, .035
    o, i = [(-half, 0), (half, 0), (half, high), (-half, high)], [(-half + b, b), (half - b, b), (half - b, high - b), (-half + b, high - b)]
    m = [(-half + b * 1.7, b * 1.7), (half - b * 1.7, b * 1.7), (half - b * 1.7, high - b * 1.7), (-half + b * 1.7, high - b * 1.7)]
    for k in range(4):
        q = (k + 1) % 4
        facing(p, [(*o[k], d), (*o[q], d), (*i[q], d), (*i[k], d)])
        facing(p, [(*i[k], d), (*i[q], d), (*m[q], 0), (*m[k], 0)])
    p.face([(*q, 0) for q in m], [(0, 0)] * 4)


def _shell_at(p, x, y, k, tilt=0.):
    q = shell_part(9)
    c, s = math.cos(tilt), math.sin(tilt)
    n = len(p.v)
    p.v += [(x + (a * c - b * s) * k, y + (a * s + b * c) * k, d * k) for a, b, d in q.v]
    p.f += [tuple(i + n for i in f) for f in q.f]
    p.t += q.t


def relief_a_part():
    """栏板花样一：上头一面贝壳，下面垂一串果子，两边一对大涡卷带叶。宽 2、高 1.6。"""
    p = Part()
    _slab(p, 1.0, 1.6)
    for s in (1, -1):
        m = lambda pts: [(s * x, y) for x, y in pts]
        strip(p, m(bend_((.10, .92), (.34, .74), (.66, .82), (.78, 1.10), 7) + spiral((.62, 1.20), .19, -.55, 1.1, 1, 11)), [.09, .15, .13, .09, .05], [.08, .12, .11, .07])
        strip(p, m(bend_((.14, .86), (.36, .62), (.80, .72), (.82, .44), 7) + spiral((.64, .36), .18, .35, 1.1, -1, 11)), [.08, .14, .12, .09, .05], [.07, .11, .10, .07])
        for a, b, w, e in (((.42, .78), (.92, .92), .20, .06), ((.50, .68), (.36, .24), .22, -.10), ((.44, .84), (.30, 1.20), .18, .06), ((.80, .62), (.93, .20), .16, .04)):
            fold(p, (s * a[0], a[1]), (s * b[0], b[1]), w, 0, .085, s * e, 3)
        knob(p, s * .62, 1.20, .055, .02, 6)
        knob(p, s * .64, .36, .055, .02, 6)
    _shell_at(p, 0, .92, .80)
    for i in range(5):
        for s in (1, -1):
            if i < 4:
                fold(p, (s * .03, .84 - i * .16), (s * (.20 - .02 * i), .72 - i * .16), .11, 0, .06)
        knob(p, (.03 if i % 2 else -.03), .82 - i * .155, .080 - .008 * i, .03, 6)
    return crease(p)


def relief_b_part():
    """栏板花样二：一枝缠枝花从左往右翻卷，三朵花落在卷心里，空处填叶子。宽 2、高 1.4。"""
    p = Part()
    _slab(p, 1.0, 1.4)
    stem = [(-.90 + 1.80 * t, .70 + .30 * math.sin(2 * math.pi * (t * 1.5 + .02))) for t in np.linspace(0, 1, 20)]
    strip(p, stem, [.06, .12, .12, .11, .05], [.07, .10, .10, .07])
    for x, y, r, a0, way, root in ((-.60, .52, .20, 2.4, 1, 0), (.02, .88, .21, -2.6, -1, 0), (.60, .52, .20, 2.4, 1, 0)):
        strip(p, spiral((x, y), r * 1.28, a0, .82, way, 10, .66), [.05, .10, .08, .04], [.06, .09, .06])
        bloom(p, x, y, r * .82, .01)
    for a, b, w, e in (((-.34, .88), (-.52, 1.24), .22, .08), ((-.30, .84), (-.12, 1.24), .18, -.06), ((-.28, .62), (-.24, .16), .22, .08), ((-.20, .52), (.10, .22), .20, .08), ((.30, .52), (.30, .14), .20, -.06), ((.34, .66), (.40, 1.24), .22, -.08), ((.42, .84), (.80, 1.20), .20, .06), ((-.86, .82), (-.84, 1.22), .16, .05), ((.84, .56), (.88, .16), .15, .05), ((-.80, .22), (-.42, .14), .14, .05)):
        fold(p, a, b, w, 0, .085, e, 3)
    return crease(p)


def relief_c_part():
    """栏板花样三：一只双耳瓶插满花，花叶铺开。宽 1.5、高 1.7。"""
    p = Part()
    _slab(p, .75, 1.7)
    prof = [(.17, .12), (.19, .17), (.07, .23), (.20, .38), (.25, .54), (.18, .68), (.10, .74), (.16, .81)]
    n = 6
    for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
        for i in range(n):
            a, b = (math.pi * (q / n - .5) for q in (i, i + 1))
            facing(p, [(math.sin(a) * r0, y0, math.cos(a) * r0 * .62), (math.sin(b) * r0, y0, math.cos(b) * r0 * .62), (math.sin(b) * r1, y1, math.cos(b) * r1 * .62), (math.sin(a) * r1, y1, math.cos(a) * r1 * .62)])
    for s in (1, -1):
        strip(p, [(s * x, y) for x, y in bend_((.12, .77), (.34, .84), (.40, .62), (.24, .52), 6)], [.05, .06, .04], [.07, .08, .05], vein=False)
        for a, b, w, e in (((.10, .86), (.62, .78), .22, -.10), ((.12, .92), (.66, 1.12), .22, .06), ((.10, 1.0), (.58, 1.46), .20, .06), ((.06, 1.10), (.22, 1.60), .18, -.05), ((.16, .20), (.62, .16), .20, .08), ((.30, .28), (.60, .52), .18, -.08)):
            fold(p, (s * a[0], a[1]), (s * b[0], b[1]), w, 0, .08, s * e, 3)
        bloom(p, s * .28, .98, .145, .06)
        bloom(p, s * .38, 1.28, .12, .03)
        knob(p, s * .50, .96, .05, .02, 6)
    bloom(p, 0, 1.14, .18, .08)
    bloom(p, 0, 1.45, .12, .03)
    return crease(p)


def swag_part():
    """垂下来的花果串：圆果一颗颗分得开，折叶从两边伸出来。宽约 .6、高 1.5。"""
    p = Part()
    for i in range(6):
        z = 1.36 - i * .20
        for s in (1, -1):
            fold(p, (s * .03, z), (s * (.31 - .018 * i), z - .15 - .05 * ((i + (s > 0)) % 2)), .17, .004, .075)
    for i in range(7):
        t = i / 6
        r = .102 * (1 - .32 * t)
        knob(p, (.055 if i % 2 else -.055) * (1 - t * .6), 1.36 - t * 1.20, r, .060, 11)
    knob(p, .10, 1.18, .055, .05, 8)
    knob(p, -.10, .98, .055, .05, 8)
    return crease(p, 75)


def merge(p, q, at):
    """把一块 Part 挪个地方并进来。"""
    n = len(p.v)
    p.v += [(x + at[0], y + at[1], z + at[2]) for x, y, z in q.v]
    p.f += [tuple(i + n for i in f) for f in q.f]
    p.t += list(q.t)


def _panel(half, high, step=.026):
    """浮雕的底：一块薄石板，前面齐着墙面，花从里头长出来。"""
    c = Clay((-half - .06, -.26, -.06), (half + .06, .10, high + .06), step)
    c.join(c.box((0, .05, high / 2), (half, .05, high / 2), .004))
    return c


def relief_a_clay():
    """栏板甲：当中一枚贝壳，两边对卷，底下一串果。宽 2、高 2.1。"""
    c = _panel(1.0, 2.1)
    for i in range(9):
        a = math.radians(-72 + i * 18)
        c.join(c.path([(0, -.03, 1.30), (math.sin(a) * .20, -.09, 1.30 + math.cos(a) * .20), (math.sin(a) * .40, -.06, 1.30 + math.cos(a) * .40)], [.03, .055, .05], (1, .9, 1), fine=2), .03)
    for k in (1, -1):
        blade(c, [(k * .10, -.01, 1.18), (k * .42, -.02, .98), (k * .74, -.02, 1.12), (k * .84, -.01, 1.46)], [.075, .12, .10, .05], .03, 4)
        curl(c, (k * .66, 1.56), .19, 1.4, k, .055, -.012, 0 if k > 0 else math.pi, .05)
        curl(c, (k * .44, .74), .17, 1.4, -k, .05, -.012, math.pi / 2, .05)
        leafy(c, (k * .5, 1.0), (k * .88, .74), .24, .0, 3)
        leafy(c, (k * .2, 1.1), (k * .30, .52), .20, .0, 3)
    rng = np.random.default_rng(8)
    for i in range(20):
        t = i / 19
        w = .13 * math.sin(math.pi * min(1, t + .12)) + .02
        c.join(c.ball((rng.uniform(-w, w), -.05 - rng.random() * .05, 1.12 - t * .92), .05 + rng.random() * .03), .025)
    return carved(c, 'relief-a', 12000, 1, 1, 50)


def relief_b_clay():
    """栏板乙：一枝卷草从左下绕到右上，一路分叉，开两朵花。宽 2、高 1.4。"""
    c = _panel(1.0, 1.4)
    stem = [(-.86, -.03, .16), (-.62, -.06, .52), (-.28, -.07, .62), (.02, -.06, .42), (.34, -.06, .44), (.60, -.07, .78), (.84, -.04, 1.20)]
    blade(c, [(x, y * .3, z) for x, y, z in stem], [.11, .115, .10, .095, .085, .065, .02], .03, 5)
    curl(c, (-.46, .96), .24, 1.6, 1, .055, -.012, -math.pi / 2, .05)
    curl(c, (.14, .86), .21, 1.5, -1, .05, -.012, -math.pi / 2, .05)
    curl(c, (.66, .32), .19, 1.5, 1, .05, -.012, math.pi / 2, .05)
    for a, b, w in (((-.62, .5), (-.90, .92), .22), ((-.3, .6), (-.16, 1.16), .22), ((0, .42), (-.20, .10), .20), ((.36, .46), (.40, .10), .2), ((.56, .74), (.36, 1.22), .2), ((.70, .95), (.92, .74), .18)):
        leafy(c, a, b, w, .0, 3)
    for x, z in ((-.46, .96), (.14, .86)):
        for i in range(6):
            a = i * math.pi / 3
            c.join(c.egg((x + math.cos(a) * .085, -.09, z + math.sin(a) * .085), (.055, .04, .055)), .02)
        c.join(c.ball((x, -.12, z), .045), .015)
    return carved(c, 'relief-b', 12000, 1, 1, 50)


def relief_c_clay():
    """栏板丙：瓶里插花，花叶往上散开。宽 1.5、高 2。"""
    c = _panel(.75, 2.0)
    c.join(c.rod((0, -.02, .16), (0, -.02, .28), .20, .10, (1, .5, 1)), .02)
    c.join(c.egg((0, -.03, .52), (.23, .12, .26)), .03)
    c.join(c.rod((0, -.03, .74), (0, -.03, .90), .09, .16, (1, .6, 1)), .02)
    for k, tip, bow in ((1, (.50, 1.36), .30), (-1, (-.52, 1.24), -.32), (1, (.20, 1.82), .02), (-1, (-.24, 1.74), -.04)):
        c.join(c.path([(0, -.03, .86), (bow, -.07, 1.10), (tip[0], -.05, tip[1])], [.035, .04, .03], fine=4), .02)
        for i in range(6):
            a = i * math.pi / 3 + bow
            c.join(c.egg((tip[0] + math.cos(a) * .10, -.07, tip[1] + math.sin(a) * .10), (.065, .045, .065)), .02)
        c.join(c.ball((*(tip[0], -.11), tip[1]), .05), .015)
    for a, b, w in (((.1, .95), (.62, .92), .20), ((-.1, .95), (-.62, .86), .20), ((0, 1.0), (.04, 1.48), .22), ((.14, .3), (.58, .30), .2), ((-.14, .3), (-.58, .30), .2)):
        leafy(c, a, b, w, .0, 3)
    return carved(c, 'relief-c', 12000, 1, 1, 50)


def vine_clay(r=.30, h=3.4):
    """缠着葡萄藤的石柱身：藤一圈圈往上绕，叶子、葡萄串垂着。"""
    c = Clay((-.52, -.52, -.02), (.52, .52, h + .02), .026)
    c.join(c.rod((0, 0, 0), (0, 0, h), r, r * .93))
    c.keep(np.maximum(c.z - h, -c.z))
    n = 40
    q = lambda t, o=0., da=0., dz=0.: (math.cos(t * 5.2 * math.pi + da) * (r + o), math.sin(t * 5.2 * math.pi + da) * (r + o), .12 + t * (h - .3) + dz)
    c.join(c.path([q(i / n, .01) for i in range(n + 1)], [.035] * (n + 1)), .015)
    for i in range(22):
        t = (i + .5) / 22
        k = 1 if i % 2 else -1
        c.join(c.path([q(t), q(t, .07, .22 * k, .10 * k), q(t, .06, .42 * k, .14 * k), q(t, .02, .56 * k, .12 * k)], [.02, .07, .075, .02], (1, 1, .9), fine=2), .015)
        if i % 3 == 0:
            for j in range(7):
                c.join(c.ball(q(t, .045 + .02 * (j % 2), -.18 * k + .07 * ((j % 3) - 1), -.06 - .045 * j), .036), .006)
    return carved(c, 'vine', 14000, 1, 1, 50)


def dolphin_clay():
    """池边的鱼龙：大头、鼓腮、尾巴高高卷起来，嘴朝外喷水。朝 -y，高约 1.5。"""
    c = Clay((-.5, -.85, -.05), (.5, .62, 1.65), .024)
    c.join(c.path([(0, -.36, .30), (0, .02, .30), (0, .30, .52), (0, .30, .90), (0, .06, 1.12), (0, -.10, 1.32)], [.25, .30, .24, .17, .11, .07], fine=4), .04)
    c.join(c.egg((0, -.40, .34), (.25, .30, .25)), .06)
    c.join(c.path([(0, -.56, .40), (0, -.76, .46)], [.13, .09]), .05)
    c.join(c.path([(0, -.52, .20), (0, -.70, .18)], [.11, .06]), .04)
    c.cut(c.rod((0, -.9, .31), (0, -.45, .30), .065), .02)
    for k in (1, -1):
        c.join(c.ball((k * .17, -.50, .52), .07), .02)
        c.join(c.path([(k * .10, -.56, .60), (k * .22, -.46, .64), (k * .27, -.32, .58)], [.04, .05, .02], fine=2), .02)
        for j in range(2):  # 腮后两片鳍，贴着身子往后收
            c.join(c.path([(k * .20, -.24 + j * .10, .44 - j * .20), (k * .33, -.02 + j * .08, .52 - j * .20), (k * .33, .20, .50 - j * .18)], [.075, .085, .035], (.55, 1, 1), fine=3), .03)
        c.join(c.path([(0, -.10, 1.30), (k * .20, -.18, 1.46), (k * .40, -.12, 1.58)], [.07, .08, .02], (1, .5, 1), fine=3), .02)
    for j in range(9):  # 背鳍、鳞
        t = j / 8
        c.join(c.ball((0, .30 + .16 * math.sin(math.pi * t) - .1 * (t > .8), .30 + t * .85), .055), .02)
    return carved(c, 'dolphin', 9000, 1, 1, 50)


CARVE = {'relief-a': relief_a_clay, 'relief-b': relief_b_clay, 'relief-c': relief_c_clay, 'scroll': scroll_clay, 'shell': shell_clay, 'lion': lion_clay, 'lionet': lionet_clay, 'flower': flower_clay, 'garland': garland_clay, 'vine': vine_clay, 'dolphin': dolphin_clay}


def carve(S, name, faces, at, size=1., turn=0., paint='lime', color=MARBLE, flip=False, m=None):
    if S.far and (faces < 440 or name in ('garland', 'flower') or name[:6] == 'relief' or (name == 'scroll' and faces < 900)):  # 远处看不见的小雕花省掉
        return
    made = None  # 小的、薄的都直接起面做；减面会碎成片
    if name == 'flower' and faces < 260:
        made = once('rose', lambda: crease(Part().lathe([(.50, 0), (.40, .13), (.20, .06), (.15, .16), (0, .20)], 24, wob=lambda a, i: .74 + .26 * abs(math.sin(3 * a)) ** .55 if i < 2 else 1)))
        m = (Y(turn) if m is None else m) @ spin('x', math.pi / 2)
    elif name == 'garland':
        made = once('drop', drop_part) if faces < 200 else once('swag', swag_part)
    elif name[:6] == 'relief':
        made = once(name, {'a': relief_a_part, 'b': relief_b_part, 'c': relief_c_part}[name[-1]])
    elif name == 'shell' and faces < 600:
        made = once('shell0', lambda: shell_part(4)) if S.far else once('shell5', lambda: shell_part(5)) if faces < 80 else once('shell9', shell_part)
    elif name == 'scroll' and faces < (900 if not S.far else 1):
        made = once('scroll+', scroll_part) if faces >= 240 else once('scroll-', lambda: scroll_part(False))
    if made is not None:
        k = (size,) * 3 if np.isscalar(size) else size
        k = (-k[0] if flip else k[0], k[1], k[2])
        S.put(paint, made, at, turn if m is None else m, k, color)
        return
    if name == 'lion' and faces < 1200:
        name = 'lionet'
    p = clay_part(name, max(16, faces // 22) if S.far else faces, CARVE[name], lion_clay if name == 'lionet' else None)
    sx, sy, sz = (size,) * 3 if np.isscalar(size) else size
    S.put(paint, p, at, turn if m is None else m, (-sx if flip else sx, sy, sz), color)


# ---------- 石作 ----------
def niche(S, x, y, z, w, h, rise, top, deep=1.1, color=WALL):
    """墙上真的凹进去的石龛：券口上面补墙，里面有侧壁、拱顶和后壁。top 是券上这片墙有多高（从 y 算）。"""
    n = 3 if S.far else 10
    inn = arch(w, h, n, rise)
    p = Part()
    k = len(inn)
    for i in range(1, k):
        a, b = inn[i], inn[(i + 1) % k]
        p.quad((*b, 0), (*b, -deep), (*a, -deep), (*a, 0))
    p.face([(*q, -deep) for q in inn], [(0, 0)] * k)
    for a, b in zip(inn[2:], inn[3:]):
        p.quad((*b, 0), (*a, 0), (a[0], top, 0), (b[0], top, 0))
    S.put('lime', p, (x, y, z), color=color)


def treads(p, wide, rise, run, n):
    """踏步的面：边上磨圆，中间踩凹一点。从 (0, rise) 往 +z 下到 0。
    凹角里另留窄窄一条：积灰的暗只落在这一条里，踏面和立面都是平的，不会糊成一根根圆筒。"""
    m, r, t = 6, rise / n, run / n
    dip = lambda i: .016 * math.exp(-((i / m - .5) / .24) ** 2)
    X = [-wide / 2 + wide * i / m for i in range(m + 1)]
    for k in range(n):
        y, z = rise - r * k, t * k
        for i in range(m):
            a, b, da, db = X[i], X[i + 1], dip(i), dip(i + 1)
            e = .030 + .010 * math.sin(k * 2.3 + i * 1.7)
            rows = [[(a, y, z), (b, y, z)], [(a, y - da * .6, z + .045), (b, y - db * .6, z + .045)],
                    [(a, y - da, z + t - e), (b, y - db, z + t - e)], [(a, y - da - .025, z + t), (b, y - db - .025, z + t)],
                    [(a, y - r + .035, z + t), (b, y - r + .035, z + t)], [(a, y - r, z + t), (b, y - r, z + t)]]
            for (l0, r0), (l1, r1) in zip(rows, rows[1:]):
                p.quad(l1, r1, r0, l0)
    return p


_stairs = stairs


def stairs(S, x, z, wide, high, run, low=0., turn=0., cheeks=True, paint='stone', color=None, n=None, cut=None):  # noqa: F811
    """直踏步，用法同各城的 stairs；近处换成带磨边的石级，两边是斜的垂带石。"""
    if S.far:
        return _stairs(S, x, z, wide, high, run, low, turn, cheeks, paint, color, n)
    n = n or max(2, min(46, round(high / .165)))
    with S.at(x, low, z, turn):
        S.put(paint, (cut or treads)(Part(), wide, high, run, n), color=color)
        for s in (1, -1):
            i, o = s * (wide / 2 - .02), s * (wide / 2 + (.40 if cheeks else 0))
            P = Part()
            for e, k in ((o, s), (i, -s)) if cheeks else ((o, s),):
                f = [(e, 0, run + .16), (e, 0, 0), (e, high + .08, 0), (e, high + .08, .10)]
                P.face(f if k > 0 else f[::-1], [(0, 0)] * 4)
            if cheeks:
                l, r = min(i, o), max(i, o)
                P.quad((l, 0, run + .16), (r, 0, run + .16), (r, high + .08, .10), (l, high + .08, .10))
                P.quad((l, high + .08, .10), (r, high + .08, .10), (r, high + .08, 0), (l, high + .08, 0))
            S.put('lime', P, color=MARBLE2)
        S.block(0, run / 2, wide + (.8 if cheeks else 0), run, high, 0, 0, True)


def baluster(kind=0):
    """石瓶。高 .62，上下各多出一点，插进扶手和底石里，不留缝。"""
    prof = [(.085, -.01), (.05, .08), (.108, .22), (.045, .47), (.085, .64)]
    return crease(Part().lathe(prof, 7), 70)


def vases(S, a, b, y0, y1=None, color=MARBLE, gap=.34, post=2.6, solid=True, tall=.62, cap=True, ends=True, paint='lime', caps=True):
    """石瓶栏杆，两头可以不一样高（台阶边上）。a、b 是 (x, z)。"""
    y1 = y0 if y1 is None else y1
    a, b = A(a[0], y0, a[1]), A(b[0], y1, b[1])
    way = b - a
    long = math.hypot(way[0], way[2])
    if long < .3:
        return
    turn = -math.atan2(way[2], way[0])
    if solid:
        n = max(1, round(abs(y1 - y0) / .5))
        for i in range(n):
            p, q = a + way * i / n, a + way * (i + 1) / n
            mid, lo = (p + q) / 2, min(p[1], q[1])
            S.block(mid[0], mid[2], long / n + .02, .22, max(p[1], q[1]) + 1.0, max(0, lo - .2), turn)
    rail_ = Part()
    up = A(0, 1, 0)
    for w, h, y in ((.30, .12, .06), (.28, .12, .12 + tall + .06)):
        rail_.beam(a + up * y, b + up * y, w, h, skip='' if ends else 'bt')
    S.put(paint, rail_, color=color)
    if S.far:
        S.put(paint, Part().beam(a + up * (.12 + tall / 2), b + up * (.12 + tall / 2), .10, tall), color=color)
        return
    n = max(1, round(long / post))
    v = once('vase', baluster)
    for i in range(n):
        m = max(1, int((long / n - .34) / gap))
        for j in range(m):
            t = (i + (j + .5) / m * (1 - .3 / (long / n)) + .15 / (long / n)) / n
            S.put(paint, v, a + way * t + up * .12, 0, (1, tall / .62, 1), color)
    if caps:
        pier = once('pier', lambda: Part().box(.34, .93, .34, skip='bt').box(.42, .09, .42, (0, .93, 0), skip='b'))
        for i in range(n + 1):
            S.put(paint, pier, a + way * i / n - up * .02, turn, color=color)


def urn(S, x, y, z, k=1., color=MARBLE, paint='lime', flower=None):
    """石瓶、琉璃瓶：檐口女儿墙上一排。"""
    prof = [(.19, 0), (.18, .08), (.07, .17), (.15, .30), (.25, .50), (.27, .66), (.19, .80), (.09, .90), (.16, 1.0), (.08, 1.04), (.07, 1.14), (0, 1.26)]  # 细脚、圆肩、收颈、撇口，口上一个花苞
    p = once(('urn', S.far), lambda: crease(Part().lathe([prof[i] for i in (0, 2, 5, 7, 11)] if S.far else prof, 4 if S.far else 16), 66))
    S.put(paint, p, (x, y, z), 0, (k,) * 3, color)
    if flower:
        for q in (0, math.pi / 2, math.pi, -math.pi / 2) if not S.far else ():
            carve(S, 'flower', 44, A(x, y + .56 * k, z) + Y(q) @ A(0, 0, .25 * k), .30 * k, q, 'pot', flower)


def finial(S, y, k=1., colors=(G_YELLOW, G_GREEN), x=0., z=0.):
    """屋顶正中的琉璃番花宝顶：座、莲瓣、宝瓶、花头。"""
    n = 6 if S.far else 12
    S.put('pot', Part().lathe([(.52, 0), (.56, .16), (.34, .30), (.30, .44)], n), (x, y, z), 0, (k,) * 3, colors[1])
    S.put('pot', Part().lathe([(.30, .44), (.52, .70), (.56, .96), (.38, 1.24), (.16, 1.40), (.24, 1.50), (.10, 1.66)], n), (x, y, z), 0, (k,) * 3, colors[0])
    for q in range(4):
        carve(S, 'flower', 56, A(x, y + .94 * k, z) + Y(q * math.pi / 2) @ A(0, 0, .52 * k), .5 * k, q * math.pi / 2, 'pot', colors[1])
        carve(S, 'scroll', 64, A(x, y + 1.42 * k, z) + Y(q * math.pi / 2) @ A(0, 0, .02), .42 * k, q * math.pi / 2, 'pot', colors[0])
    S.put('pot', Part().lathe([(.10, 1.60), (.20, 1.76), (.12, 1.96), (0, 2.24)], n), (x, y, z), 0, (k,) * 3, colors[0])


CAP = [(.0, 0), (.06, 0), (.06, .08), (.02, .12), (.10, .20), (.10, .26)]


def moulding(S, w, y, z, prof, d=0., color=MARBLE, paint='lime', sides=True):
    """一道线脚：prof 是 (往外多少, 高)。w 是墙宽；d 大于 0 时两边也包过去（房子进深）。"""
    P = Part()
    if S.far and len(prof) > 3:  # 远处只留最凸的那一道
        prof = [prof[0], max(prof[1:-1]), prof[-1]]
    top = prof[-1][1]
    ring = lambda o: [(-w / 2 - o, z - d), (-w / 2 - o, z + o), (w / 2 + o, z + o), (w / 2 + o, z - d)]
    for (o0, y0), (o1, y1) in zip(prof, prof[1:]):
        a, b = ring(o0), ring(o1)
        for i in range(3) if d or sides else (1,):
            P.quad((a[i][0], y0, a[i][1]), (a[i + 1][0], y0, a[i + 1][1]), (b[i + 1][0], y1, b[i + 1][1]), (b[i][0], y1, b[i][1]))
    o = prof[-1][0]
    P.quad((-w / 2 - o, top, z + o), (w / 2 + o, top, z + o), (w / 2 + o, top, z - d), (-w / 2 - o, top, z - d))
    P.quad((-w / 2 - prof[0][0], prof[0][1], z - d), (w / 2 + prof[0][0], prof[0][1], z - d), (w / 2 + prof[0][0], prof[0][1], z + prof[0][0]), (-w / 2 - prof[0][0], prof[0][1], z + prof[0][0]))
    S.put(paint, P, (0, y, 0), color=color)


CORNICE = [(.03, 0), (.03, .16), (.08, .20), (.08, .34), (.20, .44), (.24, .50), (.42, .54), (.42, .64), (.50, .74), (.50, .80)]
BAND = [(.02, 0), (.10, .05), (.10, .16), (.16, .22), (.16, .28), (.04, .32)]
FOOT = [(.22, 0), (.22, .30), (.16, .38), (.10, .42), (.10, .52), (.0, .60)]


def cornice(S, w, y, z, d=0., k=1., color=MARBLE, teeth=True):
    moulding(S, w, y, z, [(a * k, b * k) for a, b in CORNICE], d, color)
    if teeth and not S.far:
        n = int(w / (.34 * k))
        t = Part()
        for i in range(n):
            t.box(.16 * k, .10 * k, .12 * k, ((i + .5 - n / 2) * w / n, .345 * k, z + .14 * k), skip='kt')
        S.put('lime', t, (0, y, 0), color=color)


def pilaster(S, x, y, z, h, w=.52, d=.20, color=MARBLE, order='leaf', drop=True):
    """方壁柱：柱础线脚、凹进去的柱身、垂花、带卷的柱头。"""
    if S.far:
        S.box('lime', w, h, d, (x, y, z + d / 2), color=color, skip='kbt')
        return

    def one():
        p = Part()
        p.box(w * 1.36, .16, d * 1.6, (0, 0, d * .30), skip='kb')
        p.box(w * 1.22, .10, d * 1.35, (0, .16, d * .18), skip='kb', top=(.94, .9))
        p.box(w * 1.08, .08, d * 1.12, (0, .26, d * .06), skip='kb')
        s, t = .34, h - .62  # 柱身：边框凸、芯子凹
        e, i = w * .15, .045
        o = lambda x0, y0, x1, y1, z0: p.quad((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0))
        f = d / 2
        o(-w / 2, s, -w / 2 + e, t, f), o(w / 2 - e, s, w / 2, t, f), o(-w / 2 + e, s, w / 2 - e, s + e, f), o(-w / 2 + e, t - e, w / 2 - e, t, f)
        o(-w / 2 + e, s + e, w / 2 - e, t - e, f - i)
        for q in (1, -1):
            u = q * (w / 2 - e)
            pts = [(u, s + e, f), (u, s + e, f - i), (u, t - e, f - i), (u, t - e, f)]
            p.quad(*(pts if q < 0 else pts[::-1]))
            v = q * w / 2
            pts = [(v, s, f), (v, s, -f), (v, t, -f), (v, t, f)]
            p.quad(*(pts if q > 0 else pts[::-1]))
        p.quad((-w / 2 + e, t - e, f - i), (w / 2 - e, t - e, f - i), (w / 2 - e, t - e, f), (-w / 2 + e, t - e, f))
        p.quad((-w / 2 + e, s + e, f), (w / 2 - e, s + e, f), (w / 2 - e, s + e, f - i), (-w / 2 + e, s + e, f - i))
        p.box(w * 1.06, .06, d * 1.2, (0, t, .02), skip='k')  # 颈
        p.box(w * .98, .44, d, (0, t + .06, 0), skip='kt')
        p.box(w * 1.42, .12, d * 1.9, (0, h - .12, d * .28), skip='k', bottom=(.88, .86))
        return p
    S.put('lime', once(('pil', round(h, 2), w, d), one), (x, y, z + d / 2), color=color)
    if order == 'plain':
        return
    c = A(x, y + h - .50, z + d)
    for q in (1, -1):
        carve(S, 'scroll', 32, c + A(q * w * .26, .02, .0), w * .62, 0, color=color, flip=q < 0)
    carve(S, 'shell', 40, c + A(0, -.02, .02), w * .62, color=color)
    if drop:
        carve(S, 'garland', 90, (x, y + h - .62 - w * 2.4, z + d - .02), (w * .95, w * 1.45, w * .9), color=color)


def column(S, x, y, z, h, r=.28, color=MARBLE, order='leaf', vine=False, faces=0, bands=True):
    """圆柱：方座、柱础、柱身（中间一道箍）、花柱头。vine 是缠葡萄藤的。"""
    n = 7 if S.far else 14
    S.box('lime', r * 3.0, .34, r * 3.0, (x, y, z), color=color)
    S.put('lime', Part().lathe([(r * 1.42, .34), (r * 1.46, .44), (r * 1.20, .50), (r * 1.26, .58), (r * 1.02, .64)] if not S.far else [(r * 1.4, .34), (r, .64)], n), (x, y, z), color=color)
    t = h - r * 2.5
    if vine and not S.far:
        S.put('lime', clay_part('vine', faces or 2600, vine_clay), (x, y + .62, z), x * 1.7, (r / .30, (t - .60) / 3.4, r / .30), color)
    else:
        prof = [(r, .62), (r * .9, t)]
        if bands and not S.far:  # 海晏堂遗址的柱子是四段石头拼成的：只留三道细缝，柱身往上略收
            prof = [(r, .62)]
            for q in (1, 2, 3):
                y_, r_ = .62 + (t - .62) * q / 4, r * (1 - .10 * (q / 4) ** 1.6)
                prof += [(r_, y_ - .012), (r_ - .012, y_), (r_, y_ + .012)]
            prof += [(r * .9, t)]
        S.put('lime', Part().lathe(prof, n), (x, y, z), color=color)
    S.put('lime', Part().lathe([(r * 1.04, 0), (r * 1.04, .06), (r * .92, .08), (r * 1.02, r * 1.2), (r * 1.34, r * 2.0)], n), (x, y + t, z), color=color)
    S.box('lime', r * 3.1, r * .42, r * 3.1, (x, y + h - r * .46, z), color=color, skip='', bottom=.88)
    if not S.far:
        for q in range(4):
            a = q * math.pi / 2 + math.pi / 4
            carve(S, 'scroll', 40, A(x, y + t + r * .9, z) + Y(a) @ A(0, 0, r * 1.02), r * 1.15, a, color=color, flip=q % 2 == 1)
            a = q * math.pi / 2
            carve(S, 'shell', 34, A(x, y + t + r * .55, z) + Y(a) @ A(0, 0, r * .92), r * 1.3, a, color=color)


def arch(w, h, n=8, r=None):
    """上圆下方的轮廓，逆时针。h 是起拱高，拱高 r。"""
    r = w / 2 if r is None else r
    return [(-w / 2, 0), (w / 2, 0)] + [(math.cos(a) * w / 2, h + math.sin(a) * r) for a in np.linspace(0, math.pi, n + 1)]


def window(S, x, y, z, w=1.2, h=2.1, color=MARBLE, blind=False, crown=True, rise=.32, door=False, sash=0x6d4a34, lit=True):
    """石券窗：石套、拱心石、贝壳和卷草的窗头、方格玻璃。blind 是砖砌的假窗。"""
    n = 2 if S.far else 7
    sill = 0 if door else .0
    out, inn = arch(w + .44, h + .06, n, rise + .20), arch(w, h, n, rise)
    d = .24
    P = Part()
    k = len(inn)
    for i in range(1, k):  # 石套正面和里外侧
        j = (i + 1) % k
        a, b, c, e = inn[i], inn[j], out[j], out[i]
        P.quad((*e, d), (*c, d), (*b, d), (*a, d))
        P.quad((*a, d), (*b, d), (*b, 0), (*a, 0))
        P.quad((*c, d), (*e, d), (*e, 0), (*c, 0))
    if S.far:
        S.put('pot' if not blind else 'white', Part().slab(inn, .04, back=False, rim=False), (x, y, z + .03), color=GLASS if not blind else 0xb9ae9c)
        return
    S.put('lime', P, (x, y + sill, z), color=color)
    S.put('pot' if not blind else 'white', Part().face([(*q, .015) for q in inn], [(0, 0)] * k), (x, y + sill, z), color=GLASS if not blind else 0xb9ae9c)
    if not S.far:
        bars = Part()
        nx, ny = max(2, round(w / .40)), max(3, round((h + rise) / .52))
        for i in range(1, nx):
            u = -w / 2 + w * i / nx
            t = h + rise * math.sqrt(max(0, 1 - (2 * u / w) ** 2))
            bars.box(.07 if i * 2 == nx else .035, t, .05, (u, 0, .035), skip='kbt')
        for i in range(1, ny):
            u = (h + rise * .6) * i / ny
            bars.box(w, .035, .045, (0, u, .035), skip='kblr')
        bars.box(w, .10, .07, (0, 0, .04), skip='kblr')
        if sash is not None:
            S.put('timber', bars, (x, y + sill, z), color=sash)
        if not door:
            S.box('lime', w + .62, .14, .30, (x, y - .14, z + .13), color=color, skip='k')
        S.box('lime', .26, rise + .34, .12, (x, y + h + rise - .20, z + d + .02), color=color, bottom=(.7, 1), skip='k')
        if crown:
            carve(S, 'shell', 90, (x, y + h + rise + .20, z + d), .74, color=color)
            for q in (1, -1):
                carve(S, 'scroll', 74, (x + q * w * .40, y + h + rise * .55 + .12, z + d - .02), .56, color=color, flip=q < 0)


def pediment(S, x, y, z, w, h=1.5, color=MARBLE, face=WALL, clock=0.):
    """曲线山花：中间高、两边卷下来，正中一朵贝壳（或一面圆花窗）。"""
    n = 4 if S.far else 10
    top = [(math.cos(a) * w * .30, h * .52 + math.sin(a) * h * .48) for a in np.linspace(.12, math.pi - .12, n + 1)]
    poly = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .14), (w * .40, h * .22), (w * .34, h * .42)] + top + [(-w * .34, h * .42), (-w * .40, h * .22), (-w / 2, h * .14)]
    S.put('white', Part().slab(poly, .40), (x, y, z), color=face)
    edge = Part()
    for a, b in zip(poly[2:], poly[3:]):
        edge.beam((*a, 0), (*b, 0), .62, .20)
    S.put('lime', edge, (x, y, z), color=color)
    if S.far:
        return
    if clock:
        S.put('lime', Part().lathe([(clock, 0), (clock * 1.32, .04), (clock * 1.32, .16), (clock, .18), (clock * .96, .02)], 20), (x, y + h * .46, z + .20), spin('x', math.pi / 2), color=color)
        S.put('pot', Part().lathe([(clock, 0), (0, .01)], 16), (x, y + h * .46, z + .22), spin('x', math.pi / 2), color=GLASS)
        for i in range(8):
            a = i * math.pi / 4
            S.put('lime', Part().beam((math.sin(a) * clock * .2, math.cos(a) * clock * .2, 0), (math.sin(a) * clock, math.cos(a) * clock, 0), .05, .06), (x, y + h * .46, z + .25), color=color)
        carve(S, 'flower', 200, (x, y + h * .46, z + .24), clock * .7, color=color)
    else:
        carve(S, 'shell', 420, (x, y + h * .30, z + .20), h * .62, color=color)
    for q in (1, -1):
        carve(S, 'scroll', 420, (x + q * w * .27, y + h * .06, z + .20), h * .62, color=color, flip=q < 0)
        carve(S, 'scroll', 300, (x + q * w * .44, y + h * .20, z), h * .46, color=color, flip=q > 0)


def tilework(S, x, y, z, w, h, colors=(G_YELLOW, G_GREEN, G_BLUE), turn=0.):
    """墙上嵌的琉璃花板：边框、团花、卷草。"""
    m = Y(turn)
    q = lambda a, b, c: A(x, y, z) + m @ A(a, b, c)
    S.put('pot', Part().box(w, h, .05, skip='kb'), q(0, 0, .03), turn, color=colors[2])
    if S.far:
        return
    f = Part()
    for a, b, ww, hh in ((0, 0, w, .07), (0, h - .07, w, .07), (-w / 2 + .035, 0, .07, h), (w / 2 - .035, 0, .07, h)):
        f.box(ww, hh, .11, (a, b, .04), skip='kb')
    S.put('pot', f, q(0, 0, 0), turn, color=colors[0])
    carve(S, 'flower', 80, q(0, h / 2, .05), min(w, h) * .62, turn, 'pot', colors[0])
    if w > h * 1.5:
        for k in (1, -1):
            carve(S, 'scroll', 60, q(k * w * .30, h * .14, .05), h * .62, turn, 'pot', colors[1], flip=k < 0)


def quoins(S, x, z, y, h, sx=1, sz=1, color=MARBLE):
    """墙角一长一短咬着的石块。"""
    n = max(2, round(h / .5))
    p = Part()
    for i in range(n):
        a = .62 if i % 2 else .40
        p.box(a, h / n - .04, 1.02 - a, (-sx * (a / 2 - .05), i * h / n, -sz * ((1.02 - a) / 2 - .05)), skip='b')
    S.put('lime', p, (x, y, z), color=color)


def urnrow(S, w, y, z, n, k=.9, colors=(G_YELLOW, G_GREEN), base=True):
    """檐上的女儿墙：石瓶栏杆，墩子上立琉璃瓶。"""
    vases(S, (-w / 2, z), (w / 2, z), y, post=w / n, solid=False, tall=.44)
    for i in range(n + 1):
        urn(S, -w / 2 + w * i / n, y + .84, z, k, colors[i % len(colors)], 'pot')


def cedar(S, tiers=3, h=3.6, r=1.0, pot=False, seed=1):
    """剪成几层的圆柏：一层一个厚实的圆饼，边上鼓、略有高低，越往上越小，顶上收成桃形。叶尖的毛边由网页那边加（walk-ymy.ts 的 leafy）。"""
    y0 = 0.
    if pot:
        S.put('lime', Part().lathe([(.30, 0), (.34, .06), (.26, .12), (.42, .46), (.48, .52), (.48, .60), (.40, .60), (.38, .50)], 6 if S.far else 14), color=MARBLE2)
        S.put('earth', Part().lathe([(.40, .53), (0, .55)], 8))
        y0 = .5
    S.put('bark', Part().lathe([(.10 * r + .04, y0), (.07 * r + .02, h * .9)], 5 if S.far else 8), (0, 0, 0))
    rng = np.random.default_rng(seed)
    n = 9 if S.far else 20
    for i in range(tiers):
        t = i / max(1, tiers - 1) if tiers > 1 else 0
        R = r * (1 - .66 * t ** .9) if tiers > 1 else r
        gap = (h - y0) / (tiers + .35)
        y = y0 + gap * (i + .28)
        last = i == tiers - 1
        thick = gap * (.90 if not last else 1.18)
        prof = [(.10, thick * .16), (R * .66, thick * .03), (R * .94, thick * .14), (R * 1.02, thick * .38), (R * .95, thick * .64), (R * .70, thick * .88), (.05, thick * 1.02)] if not last else [(.08, 0), (R * .9, thick * .10), (R * 1.05, thick * .34), (R * .8, thick * .62), (R * .32, thick * .88), (0, thick * 1.06)]
        S.put('tint', Part().lathe(prof, n, wob=lambda a, j, s=rng.random() * 9: 1 + (.035 * math.sin(a * 2 + s) + .030 * math.sin(a * 5 + s * 3 + j * 1.3)) * (0 if S.far else 1)), (0, y, 0), color=[0x35502f, 0x3d5933, 0x2f482c][(i + seed) % 3])


def bowl(S, x, y, z, r, h, color=MARBLE, n=28):
    """高脚石盆。"""
    n = 8 if S.far else n
    p = [(r * .52, 0), (r * .52, h * .10), (r * .36, h * .16), (r * .22, h * .30), (r * .26, h * .46), (r * .20, h * .60), (r * .55, h * .72), (r * .95, h * .88), (r, h * .96), (r, h), (r * .92, h), (r * .80, h * .90), (r * .3, h * .82), (0, h * .80)]
    S.put('lime', Part().lathe(p[::2] + [p[-1]] if S.far else p, n, wob=None if S.far else (lambda a, i: 1 + (.025 * math.cos(a * 14) if 5 <= i <= 9 else 0))), (x, y, z), color=color)


def water(S, ring, y, color=0x9fb4ae):
    """水面：网页那边另换成真的水，这里只当占位（粗的一档用）。"""
    if S.far:
        S.put('tint', Part().face([(x, y, z) for x, z in ring], [(0, 0)] * len(ring)), color=color)


def curbing(S, ring, h, wide, close=True, color=MARBLE2, block=True):
    """池沿石：一圈压边的石条，带线脚。"""
    n = len(ring)
    P = Part()
    pts = [np.array(q, float) for q in ring]
    nor = []
    for i in range(n):
        a, b, c = pts[i - 1], pts[i], pts[(i + 1) % n]
        d0, d1 = (b - a) / max(1e-6, np.linalg.norm(b - a)), (c - b) / max(1e-6, np.linalg.norm(c - b))
        m = A(d0[1] + d1[1], -(d0[0] + d1[0]))
        m = m / max(.3, np.linalg.norm(m))
        nor.append(m / max(.55, float(np.dot(m, A(d0[1], -d0[0])))))
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[i][1] * pts[(i + 1) % n][0] for i in range(n))
    s = 1 if area > 0 else -1  # 往外
    prof = [(wide / 2, 0), (wide / 2, h * .22), (wide * .36, h * .34), (wide * .36, h * .74), (wide / 2 + .04, h * .86), (wide / 2 + .04, h), (-wide / 2, h), (-wide / 2, -.5)]
    if S.far:
        prof = [prof[0], prof[5], prof[6], prof[7]]
    for i in range(n if close else n - 1):
        j = (i + 1) % n
        for (o0, y0), (o1, y1) in zip(prof, prof[1:]):
            q = lambda k, o, y: (pts[k][0] + nor[k][0] * o * s, y, pts[k][1] + nor[k][1] * o * s)
            f = [q(i, o0, y0), q(j, o0, y0), q(j, o1, y1), q(i, o1, y1)]
            P.quad(*(f if s < 0 else f[::-1]))
        if block:
            mid, d = (pts[i] + pts[j]) / 2, pts[j] - pts[i]
            S.block(mid[0], mid[1], np.linalg.norm(d) + .1, wide, h, 0, -math.atan2(d[1], d[0]))
    S.put('lime', P, color=color)
