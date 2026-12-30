"""长春园第二批的四座叠山和青莲朵：狮子林主山、宝相寺东边的熙春洞、云林石室底下的云林山、茜园的小亭山。写成 public/walk/stone/shizilin.bin。
四座山各是一整座捏出来的石体：先定山形、洞、石级，再在台边、洞口长出一股股石头；贴图借太湖石那一套（网页里已有），不重烘，也不改 taihu.bin。青莲朵是单块石头，只存摆法。
依据：长春园狮子林用北太湖石叠山，有洞、有占峰亭（中国人民大学清史研究所《乾隆皇帝与狮子林》下篇）；「轩之下石室曰熙春洞」见《日下旧闻考》卷八十三。
山多大、多高、洞怎么拐、每股石头什么样都没有查到，是按地方大小推的示意。
坐标：x 向东、y 向北（网页里 z = −y）、z 朝上，原点就是摆放的那一点。土坡多、石头少：石壁用在正面和洞口，别处露土长草。
跑法：blender -b -P stones_shizilin.py -- [only=狮林主山] [shot] [solid]"""
import math
import pickle
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
# stones_pack.py 一导入就会重写 taihu.bin；只借它前半截的函数，也不让它改排版存档
_src = (HERE / 'stones_pack.py').read_text(encoding='utf8').split('parts, size = {}, {}')[0]
_src = '\n'.join(l for l in _src.splitlines() if not l.startswith('(CACHE /'))
exec(compile(_src, 'stones_pack.py（前半截）', 'exec'))  # noqa: S102
import openvdb  # noqa: E402
from stone_lib import Rock  # noqa: E402
from stones_taihu import Crag, turned  # noqa: E402
from stone_pile import Pile  # noqa: E402

A = np.array
MINE = Path('D:/Projects/myProject/虹桥试做/长春园')  # 做好的先存这儿，改一座不用全部重做
STEP = .16  # 山芯的格子


class Hill(Crag):
    """一座土石山。hump：[(中心x, y, 半径x, y, 高, 四面坡多宽(东, 北, 西, 南), 方圆)]；caves：[(折线, 半宽, 顶高)]；ramps：[((低头x, y), (高头x, y), 宽, 高)]；flat：强行修平的 (x0, y0, x1, y1, 高)。"""

    def __init__(self, have, seed, box, hump, caves=(), ramps=(), flat=(), faces=(2600, 700)):
        super().__init__(have, seed)
        self.box, self.hump, self.caves, self.ramps, self.flat, self.faces = box, hump, caves, ramps, flat, faces
        self.HIGH = max(h[4] for h in hump)
        self.meshes = {}

    def heap(self, x, y):
        out = np.full(np.broadcast(x, y).shape, -.6)
        for cx, cy, rx, ry, high, (e, n, w, s), p in self.hump:
            u, v = (x - cx) / rx, (y - cy) / ry
            t = np.arctan2(v, u)
            wave = 1 + .035 * np.sin(t * 5 + cx) + .025 * np.sin(t * 9 + 2.1) + .012 * np.sin(t * 17)  # 山脚一鼓一凹
            k = (np.abs(u) ** p + np.abs(v) ** p) ** (1 / p) / wave
            far = (1 - k) * np.hypot(rx * np.cos(t), ry * np.sin(t))  # 离山脚多远，近似
            a, b = np.maximum(np.cos(t), 0) ** 2 * e + np.maximum(-np.cos(t), 0) ** 2 * w, np.maximum(np.sin(t), 0) ** 2 * n + np.maximum(-np.sin(t), 0) ** 2 * s
            run = np.maximum(a + b, .3)
            f = np.clip(far / run, 0, 1)
            f = np.where(run > 1.2, f * f * (3 - 2 * f) * .5 + f * .5, f)
            out = np.maximum(out, np.where(far > 0, high * f, -.6))
        return out

    def slope(self, x, y):
        """石级底下的坡：返回 (在不在这条坡上, 多高)。"""
        on, high = np.zeros(np.broadcast(x, y).shape, bool), np.zeros(np.broadcast(x, y).shape)
        for (x0, y0), (x1, y1), wide, top in self.ramps:
            way = A((x1 - x0, y1 - y0), float)
            long = np.hypot(*way)
            way /= long
            s, t = (x - x0) * way[0] + (y - y0) * way[1], -(x - x0) * way[1] + (y - y0) * way[0]
            here = (s > -.1) & (s < long + .1) & (np.abs(t) < wide / 2 + .15)
            on |= here
            high = np.where(here, top * np.clip(s / long, 0, 1) - .14, high)
        return on, high

    def core(self, x, y):
        x, y = np.asarray(x, float), np.asarray(y, float)
        z = self.heap(x, y)
        for x0, y0, x1, y1, h in self.flat:
            z = np.where((x > x0) & (x < x1) & (y > y0) & (y < y1), h, z)
        on, high = self.slope(x, y)
        z = np.where(on, high, z)
        for line, half, roof in self.caves:  # 洞顶太薄的地方敞开，成一道窄巷
            z = np.where((self.off(line, x, y) < half + .1) & (z < roof + .5), -.6, z)
        return z

    @staticmethod
    def off(line, x, y):
        out = np.full(np.broadcast(x, y).shape, 99.)
        for (x0, y0), (x1, y1) in zip(line, line[1:]):
            dx, dy = x1 - x0, y1 - y0
            t = np.clip(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy), 0, 1)
            out = np.minimum(out, np.hypot(x - x0 - t * dx, y - y0 - t * dy))
        return out

    def hollow(self, x, y, z, by=0.):
        gone = np.zeros(np.broadcast(x, y, z).shape, bool)
        for line, half, roof in self.caves:
            o = self.off(line, x, y)
            gone |= (o < half + by) & (z < roof + by - .5 * np.clip(o / half, 0, 1) ** 3)  # 顶是拱的
        return gone

    def inside(self, p, by=.05):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        return (self.core(x, y) > z + by) & ~self.hollow(x, y, z, by)

    def body(self, cell=.22):
        far = cell > .4
        if far in self.meshes:
            return self.meshes[far]
        x0, x1, y0, y1 = self.box
        lo = A((x0 - .8, y0 - .8, -.8))
        n = np.ceil((A((x1 + .8, y1 + .8, self.HIGH + .8)) - lo) / STEP).astype(int)
        xs, ys, zs = (lo[i] + np.arange(n[i]) * STEP for i in range(3))
        x, y = np.meshgrid(xs, ys, indexing='ij')
        top = self.core(x, y)
        d = np.clip((top[..., None] - zs) / STEP + .5, 0, 1)
        d[self.hollow(x[..., None], y[..., None], zs)] = 0
        d = d.astype('f4')
        for ax in (0, 1):
            d = np.apply_along_axis(lambda r: np.convolve(r, (.25, .5, .25), 'same'), ax, d).astype('f4')
        d[:, :, 0] = 0  # 底下封上，才算得出里外
        g = openvdb.FloatGrid(1.)
        g.copyFromArray(np.ascontiguousarray(.5 - d, 'f4'))
        p, tri, quad = g.convertToPolygons(0., 0.)
        ob = kit.make('芯', np.asarray(p) * STEP + lo, np.asarray(quad).tolist() + np.asarray(tri).tolist())
        kit.only(ob)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        for kind, ratio in (('TRIANGULATE', 0), ('DECIMATE', 1)):
            mod = ob.modifiers.new('d', kind)
            if ratio:
                mod.ratio = min(1, self.faces[far] / len(ob.data.polygons))
            bpy.ops.object.modifier_apply(modifier=mod.name)
        co, t = kit.points(ob), A([tuple(f.vertices) for f in ob.data.polygons])
        kit.drop(ob)
        self.closed = (co, t)
        t = t[(co[t][..., 2] > -.30).any(1)]
        self.meshes[far] = (co, t)
        return co, t

    def edge(self, high, gap=1.25, skip=()):
        """沿着高 high 的台子边走一圈，每隔 gap 米给一个放矮石的点。skip：[(x, y, 半径)] 这些地方空着。"""
        x0, x1, y0, y1 = self.box
        xs, ys = np.arange(x0, x1, .1), np.arange(y0, y1, .1)
        x, y = np.meshgrid(xs, ys, indexing='ij')
        on = self.core(x, y) > high - .12
        side = on & ~(np.roll(on, 3, 0) & np.roll(on, -3, 0) & np.roll(on, 3, 1) & np.roll(on, -3, 1))
        pts = np.stack([x[side], y[side]], 1)
        ramp, _ = self.slope(pts[:, 0], pts[:, 1])
        keep = ~ramp
        for sx, sy, r in skip:
            keep &= np.hypot(pts[:, 0] - sx, pts[:, 1] - sy) > r
        pts, out = pts[keep], []
        while len(pts):
            p = pts[0]
            near = np.hypot(*(pts - p).T)
            mates = pts[near < 1.0]
            u = np.linalg.svd(mates - mates.mean(0))[2][0] if len(mates) > 2 else A((1, 0))
            out.append((float(p[0]), float(p[1]), math.atan2(u[1], u[0]), high))
            pts = pts[near > gap * self.q.uniform(.85, 1.25)]
        return out

    # ---------- 整座捏出来 ----------
    def outward(self, x, y):
        """这一点往外是哪边，离开台边一米二掉下去多少。"""
        g = A([sum(float(self.core(A(x + r * math.cos(t)), A(y + r * math.sin(t)))) * -math.cos(t) for r in (.7, 1.2) for t in np.arange(0, 6.28, .2618)), sum(float(self.core(A(x + r * math.cos(t)), A(y + r * math.sin(t)))) * -math.sin(t) for r in (.7, 1.2) for t in np.arange(0, 6.28, .2618))])
        n = g / max(1e-6, np.linalg.norm(g))
        return n, float(self.core(A(x), A(y)) - self.core(A(x + n[0] * 1.25), A(y + n[1] * 1.25)))

    def sculpt(self, faces, step=.085):
        """太湖石叠山的常见样子：一股股石头挨着往上长，有粗有细，都从地上长起来，顶上高高低低；股与股之间是深沟。不悬石头、不挑石檐：底下一发黑就像人脸。缓坡不动，露土长草。"""
        q = self.q
        x0, x1, y0, y1 = self.box
        peak = max([self.HIGH] + [p[3] for p in self.peaks])
        r = Rock((x0 - 1., y0 - 1., -.7), (x1 + 1., y1 + 1., peak + .7), step, .13, 1.4, 5)
        self.body(.22)
        co, t = self.closed
        g = openvdb.FloatGrid.createLevelSetFromPolygons(((co - r.low) / step).astype('f4'), triangles=t.astype('u4'), halfWidth=7.)
        d = np.full(r.d.shape, 7., 'f4')
        g.copyToArray(d)
        r.d = d * step
        # 台边一股股的石头：里层粗、挨着；外层细些，起脚高低不一
        steep = []
        for high in sorted({h[4] for h in self.hump}, reverse=True):
            for gap, layer in ((.78, 0), (1.25, 1)):
                for x, y, _, _ in self.edge(high, gap):
                    n, drop = self.outward(x, y)
                    if drop < .5 * high or float(self.core(A(x), A(y))) > high + .2:
                        continue
                    if layer == 0:
                        steep.append((x, y, n, high))
                    side = A((-n[1], n[0]))
                    fat = q.uniform(.40, .66) if layer == 0 else q.uniform(.26, .44)
                    out = q.uniform(.05, .32) if layer == 0 else q.uniform(.42, .72)
                    low = -.9
                    top = high * q.uniform(.80, 1.0) + (q.uniform(.15, .6) if q.random() < .4 and all(float(self.off(line, A(x), A(y))) > half + 1.2 for line, half, _ in self.caves) else -.1) if layer == 0 else high * q.uniform(.22, .88)
                    lean, a, b = q.uniform(-.26, .26), q.uniform(0, 6.28), q.uniform(0, 6.28)
                    k = np.linspace(0, 1, 6)
                    pts = [(x + n[0] * (out + .22 * (1 - v) + .10 * math.sin(v * 4 + b)) + side[0] * (lean * (v - .4) + .12 * math.sin(v * 4.6 + a)), y + n[1] * (out + .22 * (1 - v) + .10 * math.sin(v * 4 + b)) + side[1] * (lean * (v - .4) + .12 * math.sin(v * 4.6 + a)), low + (top - low) * v) for v in k]
                    r.tube(pts, fat * A((1.12, q.uniform(.98, 1.08), q.uniform(.88, .98), q.uniform(.80, .92), q.uniform(.70, .86), q.uniform(.42, .62))), .05, fine=2)
        for (ax, ay), (bx, by), wide, high in self.ramps:  # 石级两边的土墙也包上石头，不高过踏面
            long = math.hypot(bx - ax, by - ay)
            way = A((bx - ax, by - ay)) / long
            side = A((-way[1], way[0]))
            for s in (-1, 1):
                v = .5
                while v < long:
                    p = A((ax, ay)) + way * v + side * s * (wide / 2 + q.uniform(.10, .28))
                    top = high * v / long
                    if float(self.core(A(p[0] + side[0] * s * .8), A(p[1] + side[1] * s * .8))) < top - .3:
                        r.tube([(p[0] + side[0] * s * .18, p[1] + side[1] * s * .18, -.8), (p[0] + side[0] * s * .1, p[1] + side[1] * s * .1, top * .5), (p[0], p[1], top - q.uniform(-.05, .2))], q.uniform(.34, .5) * A((1.1, .95, .7)), .05, fine=2)
                    v += q.uniform(.5, .75)
        # 峰头：两三股缠着上去，当中透一个洞；三个峰一高两低
        for x, y, foot, top, fat in self.peaks:
            lean = q.uniform(-.2, .2, 2)
            for j in range(3):
                a = j * 2.1 + q.uniform(-.4, .4)
                o = A((math.cos(a), math.sin(a))) * fat * .62
                h = foot + (top - foot) * (1., .72, .50)[j]
                r.tube([(x + o[0] * 1.3, y + o[1] * 1.3, foot - .8), (x + o[0] * .9 + lean[0] * .3, y + o[1] * .9 + lean[1] * .3, foot + (h - foot) * .35), (x + o[0] * .75 + lean[0], y + o[1] * .75 + lean[1], foot + (h - foot) * .72), (x + o[0] * .4 + lean[0] * 1.4, y + o[1] * .4 + lean[1] * 1.4, h)], fat * A((1.15, .88, .70, .28)), .07, fine=3)
            for j, z in enumerate((.42, .66)):
                a = q.uniform(0, 3.14)
                c = A((x + lean[0] * z, y + lean[1] * z, foot + (top - foot) * z))
                w = A((math.cos(a), math.sin(a), .1)) * 1.4
                r.tube([c - w, c, c + w], fat * A((.34, .20, .34)) * (1, .6)[j], .05, True, flat=(1, 1, 1.5))
        # 土坡上半埋着的石头
        for x, y, w in self.loose:
            z = float(self.core(A(x), A(y)))
            r.egg((x, y, max(z, 0) + .05 * w), (w, w * q.uniform(.65, .9), w * q.uniform(.5, .8)), .03, rough=.10 * w, seed=int(w * 999), power=2.6, wave=.4)
        # 洞口上头的过石
        for line, half, roof in self.caves:
            for (ax, ay), (bx, by) in ((line[0], line[1]), (line[-1], line[-2])):
                way = A((bx - ax, by - ay), float) / math.hypot(bx - ax, by - ay)
                for v in np.arange(0, math.hypot(bx - ax, by - ay), .1):
                    p = A((ax, ay)) + way * v
                    if float(self.core(A(p[0]), A(p[1]))) > roof + .3:
                        break
                side = A((-way[1], way[0]))
                for u, z, w in ((-.95, .42, .85), (.25, .55, 1.0), (1.15, .38, .75)):
                    c = p + side * u * half - way * .12
                    r.egg((c[0], c[1], roof + z), (.62 * w, .62 * w, .42 * w), .03, rough=.08, seed=int(z * 999), power=2.6, wave=.4)
                for s in (-1, 1):  # 两边的门墩
                    c = p + side * s * (half + .55) - way * .05
                    r.tube([(c[0], c[1], -.8), (c[0] - way[0] * .1, c[1] - way[1] * .1, 1.1), (c[0], c[1], roof + .5)], A((.62, .48, .60)), .04, fine=2)
        # 窝和洞眼，大小悬殊
        for x, y, n, high in steep:
            if q.random() < .55:
                w = .06 + .17 * q.random() ** 2.6
                r.egg((x + n[0] * .75, y + n[1] * .75, q.uniform(.3, .95) * high), (w, w, w * q.uniform(1.1, 1.8)), w * .4, True, rough=w * .3, seed=int(w * 9999))
        X, Y, Z = r.X, r.Y, r.Z
        top = self.core(X[..., 0], Y[..., 0]).astype('f4')
        on, _ = self.slope(X[..., 0], Y[..., 0])
        keep = top > .3  # 台面往里半米多：修平，好走路、放房子
        for m in range(1, 8):
            keep &= (np.abs(np.roll(top, m, 0) - top) < .25) & (np.abs(np.roll(top, -m, 0) - top) < .25) & (np.abs(np.roll(top, m, 1) - top) < .25) & (np.abs(np.roll(top, -m, 1) - top) < .25)
        for x, y, *_ in self.peaks:
            keep &= np.hypot(X[..., 0] - x, Y[..., 0] - y) > 1.3
        for x, y, w in self.loose:
            keep &= np.hypot(X[..., 0] - x, Y[..., 0] - y) > w + .1
        flat = keep | on
        r.d[flat] = np.maximum(r.d[flat], Z[flat] - top[flat][:, None])
        for line, half, roof in self.caves:
            o = self.off(line, X[..., 0], Y[..., 0]).astype('f4')
            near = o < half + 1.6
            rough = r.soft(.9, 71)[near] * .16 + r.soft(.35, 72)[near] * .07
            wall = o[near][:, None] - (half + .16) + rough
            lid = Z[near] - (roof + .12) + .55 * np.clip(o[near][:, None] / half, 0, 1.2) ** 3 + rough
            k = np.maximum(wall, lid)
            r.d[near] = np.maximum(r.d[near], -k)
        r.carve(.15, .58, 2.6, 15)
        r.carve(.06, .27, 1.8, 16, power=.8)
        r.carve(.05, .42, .8, 17)
        r.pits(q, 160, .06, .20, .40, .55, .15, 0)
        r.grain(((.03, .30), (.016, .12)), 21)
        up = Z - top[..., None]
        level = flat[..., None] & (np.abs(up) < .42)
        for line, half, roof in self.caves:
            level &= ~((self.off(line, X[..., 0], Y[..., 0]) < half + 1.2)[..., None] & (Z < roof + .35))
        r.d[level] = up[level]
        r.floor(-.45)
        r.tidy()
        self.rock = r
        self.lean = []  # 石体自己的朝向：细一点的给明暗，粗一点的定贴图从哪面贴
        for blur in (.07, .30):
            soft = r.blurred(blur)
            self.lean.append([np.gradient(soft.d, step, axis=k).astype('f4') for k in range(3)])
        whole = r.mesh('山')
        out = []
        for most, blur in ((faces[0], 0), (faces[1], .10)):
            ob = r.blurred(blur).mesh('山') if blur else kit.copy(whole)
            kit.only(ob)
            for kind in ('TRIANGULATE', 'DECIMATE'):
                mod = ob.modifiers.new('d', kind)
                if kind == 'DECIMATE':
                    mod.ratio = min(1, most / len(ob.data.polygons))
                bpy.ops.object.modifier_apply(modifier=mod.name)
            out.append(self.skin(ob))
            kit.drop(ob)
        kit.drop(whole)
        return out

    def skin(self, ob):
        """贴图坐标、明暗、哪儿是土。返回写零件要的一份。"""
        co, t = kit.points(ob), A([tuple(f.vertices) for f in ob.data.polygons])
        t = t[(co[t][..., 2] > -.30).any(1)]
        g = np.cross(co[t[:, 1]] - co[t[:, 0]], co[t[:, 2]] - co[t[:, 0]])
        n = np.zeros_like(co)
        for k in range(3):
            np.add.at(n, t[:, k], g)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        if (co[t[:, 0]] * g).sum() < 0:  # 面朝里了，翻过来
            t, n, g = t[:, ::-1], -n, -g
        at = tuple(np.clip(np.round((co - self.rock.low) / self.rock.step).astype(int), 0, A(self.rock.d.shape) - 1).T)
        fine, wide = (np.stack([g[at] for g in one], -1) for one in self.lean)
        fine, wide = (v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-6) for v in (fine, wide))
        good = (fine * n).sum(1) > .3
        n[good] = n[good] * .3 + fine[good] * .7
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        dark = dim(co, n, grove(co, t), .26)
        top = self.core(co[:, 0], co[:, 1])
        cave = np.zeros(len(co), bool)
        for line, half, roof in self.caves:
            cave |= (self.off(line, co[:, 0], co[:, 1]) < half + .6) & (co[:, 2] < roof + .5)
        soil = (np.abs(co[:, 2] - top) < .15) & (n[:, 2] > .5) & ~cave
        soil |= self.slope(co[:, 0], co[:, 1])[0] & (np.abs(co[:, 2] - top) < .25)
        flat = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
        a = np.abs(wide[t].mean(1) * .75 + flat * .25)
        axis = np.where(a[:, 2] > .80, 2, np.where(a[:, 0] > a[:, 1], 0, 1))
        # 独乐峰那张皮上四条没有空白的石皮：一米三宽、两米半高一格，每格挑一条，来回翻着贴。独乐峰一重烘，裁片就挪了地方，这四个框要照新的 taihu_d.webp 重新挑
        skins = A([(58, 440, 128, 510), (506, 520, 104, 435), (282, 365, 86, 365), (500, 665, 126, 245)], float)
        uv = np.zeros((len(t), 3, 2))
        for k, (i, j) in enumerate(((1, 2), (0, 2), (0, 1))):
            at = axis == k
            w = co[t][at][..., [i, j]] / (1.3, 2.5) + (k * 3.3, .6)
            base = np.floor(w.mean(1, keepdims=True))
            v = np.where(base % 2 == 1, 1 - (w - base), w - base)
            one = skins[(np.abs(base[:, 0, 0] * 7 + base[:, 0, 1] * 13 + k * 5).astype(int) * 2654435761 >> 7) % 4][:, None]
            uv[at, :, 0] = one[..., 0] + np.clip(v[..., 0], 0, 1) * one[..., 2]
            uv[at, :, 1] = one[..., 1] + np.clip(1 - v[..., 1], 0, 1) * 236 + (one[..., 3] - 240) * ((base[..., 0] * 3 + base[..., 1]) % 4 / 3)
        uv[..., 0], uv[..., 1] = uv[..., 0] / W, 1 - uv[..., 1] / H
        c = np.stack([dark, dark, np.where(soil, 0, dark), np.ones(len(co))], 1)
        say = lambda v: v[t].reshape(-1, v.shape[-1])
        key = np.concatenate([np.round(say(co), 4), np.round(uv.reshape(-1, 2), 5)], 1)
        _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
        return {'position': (say(co) @ TURN.T)[first], 'normal': (say(n) @ TURN.T)[first], 'uv': uv.reshape(-1, 2)[first], 'color': say(c)[first]}, back.ravel()

    def solid(self, cell=.5, guard=.75):
        """挡路和落脚的块：按格子取高，一样高的并成长方形；台边那圈加高当栏；洞里底下空着；石级用坡块。网页里 z = −y。"""
        x0, x1, y0, y1 = self.box
        xs, ys = np.arange(x0, x1 - 1e-6, cell) + cell / 2, np.arange(y0, y1 - 1e-6, cell) + cell / 2
        x, y = np.meshgrid(xs, ys, indexing='ij')
        z = self.core(x, y)
        levels = sorted({h[4] for h in self.hump} | {f[4] for f in self.flat})
        q = np.where(z < .25, 0, np.ceil(z / .6 - .3) * .6)
        for h in levels:
            q = np.where(np.abs(z - h) < .16, h, q)
        ramp, _ = self.slope(x, y)
        gate = np.zeros_like(ramp)
        for (ax, ay), (bx, by), wide, top in self.ramps:
            gate |= (np.abs(x - bx) < wide * .5 + .7) & (np.abs(y - by) < wide * .5 + .7)
        flat = np.isin(np.round(q, 3), np.round(levels, 3))
        pad = np.pad(q, 1)
        low = np.min([pad[1 + a:pad.shape[0] - 1 + a, 1 + b:pad.shape[1] - 1 + b] for a in (-1, 0, 1) for b in (-1, 0, 1)], 0)
        q = np.where(flat & (low < q - .5) & ~gate, q + guard, q)
        q = np.where(ramp, 0, q)
        cave = np.zeros_like(ramp)
        roof = 0
        for line, half, r in self.caves:
            cave |= self.off(line, x, y) < half + .05
            roof = r
        key = np.round(q, 2) * 10 + cave * .5
        left, out = q > 0, []
        while left.any():
            i, j = np.argwhere(left)[0]
            k, a, b = key[i, j], i + 1, j + 1
            while b < q.shape[1] and left[i, b] and key[i, b] == k:
                b += 1
            while a < q.shape[0] and (left[a, j:b] & (key[a, j:b] == k)).all():
                a += 1
            left[i:a, j:b] = False
            one = {'box': [round(float(v), 2) for v in ((xs[i] + xs[a - 1]) / 2, -(ys[j] + ys[b - 1]) / 2, (a - i) * cell, (b - j) * cell)], 'top': round(float(q[i, j]), 2)}
            if cave[i, j]:
                one['low'] = round(roof - .1, 2)
            out.append(one)
        for (ax, ay), (bx, by), wide, top in self.ramps:  # 坡块比石级两边各宽三十厘米，和旁边的格子搭上，免得从缝里掉进山肚子
            long = math.hypot(bx - ax, by - ay)
            out.append({'box': [round((ax + bx) / 2, 2), round(-(ay + by) / 2, 2), wide + .6, round(long, 2)], 'top': top, 'turn': round(math.atan2(ax - bx, -(ay - by)), 4), 'ramp': True})
            u, v = bx + (bx - ax) / long * .24, by + (by - ay) / long * .24  # 坡顶和台面当中垫一条窄台，不留缝
            out.append({'box': [round(u, 2), round(-v, 2), wide + .6, .56], 'top': top, 'turn': round(math.atan2(ax - bx, -(ay - by)), 4)})
        return out


# ---------- 四座山 ----------
def lion():
    """狮子林主山：正中高台 4.6 米，上头是占峰亭；东南、西北各一级矮台；洞从西边进、东南出；石级在东边。北坡、东坡缓，露土长草。"""
    h = Hill(None, 83, (-11.5, 12, -10.5, 10.5), [(-1, 0, 9, 8.4, 4.6, (1.7, 3.4, .7, .7), 2.7), (7, -3, 4.4, 5.2, 2.6, (.7, 1.4, 1, .8), 2.4), (-6, 6.6, 5., 3.8, 3.2, (2, 2.4, .8, 2), 2.2)],
             caves=[([(-12, 0), (-2, 0), (2, -4), (2, -11)], 1.05, 2.45)], ramps=[((12., 5.05), (4.2, 5.05), 1.7, 4.6)], flat=[(1.6, 4.1, 4.3, 6.0, 4.6)], faces=(9000, 700))
    h.peaks = [(-7.0, -4.4, 4.5, 7.3, .85), (-5.4, -5.6, 4.5, 6.1, .60), (-7.7, 2.7, 4.5, 6.4, .70), (4.6, -5.4, 4.4, 6.3, .70), (9.0, -5.6, 2.5, 4.4, .60), (-8.8, 6.8, 3.0, 4.9, .65)]
    h.loose = [(-1.5, 8.2, 1.0), (.4, 7.7, .6), (3.4, 7.6, 1.2), (6.4, 6.9, .8), (8.9, 3.0, .9), (10.6, 1.6, .55), (-4.4, 9.7, .8), (9.4, 6.9, .6), (1.0, 5.9, .5), (-2.6, 6.6, .7)]
    return h


def spring():
    """熙春洞：一座矮石台，南北一个直洞，上头是翠交轩；石级在东边。"""
    h = Hill(None, 29, (-9.5, 14, -7, 7), [(0, 0, 9.3, 6.8, 2.9, (1.5, .8, 1.7, .6), 4.)], caves=[([(0, -8), (0, 8)], 1.25, 2.3)], ramps=[((14., 1.), (9., 1.), 1.7, 2.9)], flat=[(6.8, .05, 9.1, 1.95, 2.9)], faces=(6000, 520))
    h.peaks = [(-7.6, -5.0, 2.7, 4.7, .65), (7.3, -5.2, 2.7, 4.2, .55), (-7.8, 4.8, 2.7, 4.1, .55)]
    h.loose = [(10.2, -1.2, .8), (11.8, 2.9, .6), (-8.9, -2.0, .8), (10.0, 3.6, .9)]
    return h


def cloud():
    """云林山：两米高的土石矮台，托着云林石室；石级在南边。"""
    h = Hill(None, 47, (-8.5, 8.5, -9, 6.5), [(0, 0, 8.5, 6.2, 2.0, (1.4, 1.6, 1.4, .8), 3.4)], ramps=[((0., -9.), (0., -5.5), 2.4, 2.0)], flat=[(-1.35, -5.6, 1.35, -3, 2.0)], faces=(5000, 420))
    h.peaks = [(-6.6, -3.4, 1.8, 4.2, .60), (6.7, -3.5, 1.8, 3.5, .55)]
    h.loose = [(-7.2, 2.4, .9), (-7.7, .4, .6), (7.4, 1.0, .9), (7.0, 3.2, .7), (3.0, 5.6, .8), (-3.4, 5.4, .9), (-1.9, -6.6, .6), (2.2, -7.2, .5)]
    return h


def knoll():
    """茜园标胜亭底下的小山：土山戴石，石级在南边。"""
    h = Hill(None, 61, (-6.8, 6.8, -10.2, 6.8), [(0, 0, 6.6, 6.5, 2.4, (2.2, 2.4, 1.6, 1.0), 2.4)], ramps=[((0., -10.2), (0., -5.4), 1.8, 2.4)], flat=[(-1.05, -5.5, 1.05, -3, 2.4)], faces=(4000, 380))
    h.peaks = [(-3.9, -3.4, 2.1, 4.3, .60), (4.0, -3.2, 2.1, 3.5, .50)]
    h.loose = [(-5.2, -.4, .9), (-5.6, 1.4, .6), (5.0, .4, .8), (3.8, 3.8, .9), (-3.0, 4.7, .8), (-1.8, -6.4, .6), (1.9, -6.9, .55), (1.0, 5.4, .55)]
    return h


def lotus(have):
    """青莲朵：一整块横着的太湖石，长 2.28、宽 1.23、高 1.45 米，搁在海棠形石座上（座在 marks_changchun2.py）。今天在中国园林博物馆；这里的沟窝是示意，不是照原石刻的。"""
    h = Pile(have, 3)
    co = have['太湖卧']['co']
    size = A((2.28, 1.23, 1.50)) / (co.max(0) - co.min(0))
    h.out.append(('太湖卧', (0., 0., .76 - co[:, 2].min() * size[2]), turned(math.pi, .03, .02), tuple(float(v) for v in size)))
    return h


HILLS = {'狮林主山': (lion, (31000, 2800)), '熙春洞': (spring, (15000, 1700)), '云林山': (cloud, (8500, 1200)), '小亭山': (knoll, (6800, 1000)), '青莲朵': (lotus, 160)}


def shoot(name, tag, eyes):
    """自己检查用：把写零件的那一份再拼成网格，上贴图拍几张。"""
    b = bpy.data.objects[name].data.materials
    for i, e in enumerate(eyes):
        turn = np.degrees(np.arctan2(e[0] - e[3], -(e[1] - e[4])))
        kit.look(Path('D:/Projects/myProject/虹桥试做/长春园/二') / f'山-{tag}-{i}.jpg', e[:3], e[3:6], (1000, 640), e[6], 16, sun=(48, 0, turn + 50), power=4.2, sky=.6)


def coarse(part):
    """存得粗一点好压：点位四五毫米，贴图半个点，朝向三四度，明暗十六分之一。"""
    v, i = part
    snap = lambda a, n: a.min(0) + np.round((a - a.min(0)) / np.maximum(np.ptp(a, 0), 1e-6) * n) / n * np.ptp(a, 0)
    out = {'position': snap(v['position'], 65535 // 15), 'normal': np.round(v['normal'] * 127 / 8) * 8 / 127, 'uv': snap(v['uv'], 65535 // 51), 'color': np.round(v['color'] * 17) / 17}
    _, first, back = np.unique(np.concatenate([np.round(a * 1e5) for a in out.values()], 1), axis=0, return_index=True, return_inverse=True)
    return {k: a[first] for k, a in out.items()}, back.ravel()[i]


def show(name, part):
    v, i = part
    co = v['position'] @ TURN
    ob = kit.make(name, co, i.reshape(-1, 3).tolist(), v['uv'][i])
    ob.data.shade_smooth()
    m = bpy.data.materials.new('石')
    m.use_nodes = True
    t = m.node_tree
    p = t.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = .95
    im, c, mix, sep, gt = (t.nodes.new(k) for k in ('ShaderNodeTexImage', 'ShaderNodeVertexColor', 'ShaderNodeMix', 'ShaderNodeSeparateColor', 'ShaderNodeMath'))
    im.image = bpy.data.images.load(str(OUT / 'taihu_d.webp'))
    kit.colour(ob, v['color'][:, :3], 'Shade')
    c.layer_name = 'Shade'
    mix.data_type = 'RGBA'
    gt.operation = 'LESS_THAN'
    gt.inputs[1].default_value = .1
    mix.inputs[7].default_value = (.06, .075, .025, 1)
    t.links.new(c.outputs[0], sep.inputs[0]); t.links.new(sep.outputs[2], gt.inputs[0]); t.links.new(gt.outputs[0], mix.inputs[0])
    t.links.new(im.outputs[0], mix.inputs[6]); t.links.new(mix.outputs[2], p.inputs['Base Color'])
    ob.data.materials.append(m)
    return ob


EYES = {'狮林主山': ('main', [(-17, -16, 3, 0, 0, 2.6, 30), (-21, 0, 1.7, -6, 0, 2.4, 30), (4, -20, 1.7, 1, -6, 2.4, 30), (22, 6, 5, 3, 2, 3, 32), (-14, 22, 8, 0, 0, 2, 32), (-7.5, 0, 1.6, -2, 0, 1.3, 24)]), '熙春洞': ('spring', [(-3, -18, 1.7, 0, -4, 1.8, 30), (22, -8, 4, 2, 0, 1, 32)]), '云林山': ('cloud', [(4, -19, 1.7, 0, 0, 1.5, 30)]), '小亭山': ('knoll', [(6, -19, 1.7, 0, 0, 1.5, 30)])}

if __name__ == '__main__':
    only = opt['only'].split(',') if opt.get('only') else list(HILLS)
    stock = unpack(OUT / 'taihu.bin')[1]
    kept = MINE / 'pieces2'
    kept.mkdir(exist_ok=True)
    for name in only:
        fn, most = HILLS[name]
        parts, piles, solid = {}, {}, {}
        if 'solid' in opt and name != '青莲朵':  # 只重算挡路块
            parts, piles, _ = pickle.loads((kept / f'{name}.pkl').read_bytes())
            (kept / f'{name}.pkl').write_bytes(pickle.dumps((parts, piles, {name: fn().solid()})))
            continue
        if name == '青莲朵':
            hill = fn(have)
            parts[f'{name}~shell|q-taihu'] = shell(name, hill, most)
            piles[name] = lay(name, hill, stock)
        else:
            hill = fn()
            near, far = hill.sculpt(most)
            parts[f'{name}|q-taihu'], parts[f'{name}~far|q-taihu'] = near, far
            solid[name] = hill.solid()
            kit.say(name, '细', len(near[1]) // 3, '点', len(near[0]['position']), '粗', len(far[1]) // 3, '挡路块', len(solid[name]), '最高', round(float(near[0]['position'][:, 1].max()), 2))
            if 'shot' in opt:
                ob, ground = show(name, near), kit.make('地', [(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [[0, 1, 2, 3]])
                g = bpy.data.materials.new('地')
                g.use_nodes = True
                g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.10, .12, .05, 1)
                ground.data.materials.append(g)
                shoot(name, *EYES[name])
                kit.drop(ob, ground)
        (kept / f'{name}.pkl').write_bytes(pickle.dumps((parts, piles, solid)))
    got = [pickle.loads((kept / f'{k}.pkl').read_bytes()) for k in HILLS if (kept / f'{k}.pkl').exists()]
    if len(got) == len(HILLS):
        parts, piles, solid = ({k: v for one in got for k, v in one[i].items()} for i in range(3))
        kit.write(OUT / 'shizilin.bin', {k: v if '~shell' in k else coarse(v) for k, v in parts.items()})
        pack(OUT / 'shizilin.bin')
        add(OUT / 'shizilin.bin', {'piles': piles, 'solid': solid})
        kit.say('写出 shizilin.bin', (OUT / 'shizilin.bin').stat().st_size // 1024, 'KB')
