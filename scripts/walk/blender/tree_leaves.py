"""叶片贴图的底片：真做一根根小枝条，叶子一片片长在上头，从正面拍下来，背景透明。
blender -b --factory-startup -t 3 -P tree_leaves.py -- out=文件夹 [only=huai1,…] [size=512] [samples=48]
拍好的一格格由 scripts/walk/tree_pack.py 拼成 public/walk/trees/leaf.webp。
每样多大（米）写在 CELLS 里，tree_shapes.py 挂叶片时要用同一套数。颜色是线性的反光率：槐榆照新叶初长成的春夏之交。"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from kit import args, clean, say  # noqa: E402

TAU = 2 * math.pi
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-9)


class Sprig:
    """画面是 xz 面，镜头从 -y 看过来。叶子、细枝都攒成一张网。"""

    def __init__(self, seed):
        self.r, self.P, self.F, self.C, self.n = np.random.default_rng(seed), [], [], [], 0

    def add(self, P, F, C):
        self.P.append(P); self.F.append(np.asarray(F) + self.n); self.C.append(C); self.n += len(P)

    def leaf(self, at, way, face, long, wide, shape, col, fold=.25, curl=.15, nu=6, vein=.12, notch=0.):
        """一片叶：shape(t) 是半宽的轮廓；fold 沿中脉对折，curl 叶尖往下弯。"""
        way = unit(way)
        side = unit(np.cross(way, face))
        up = np.cross(side, way)
        col = np.asarray(col) * (1 + self.r.normal(0, .10)) * (1 + self.r.normal(0, .05, 3))
        P, C = [], []
        for i in range(nu + 1):
            t = i / nu
            w = shape(t) * wide / 2
            for s in (-1, -.5, 0, .5, 1):
                tip = t * long * (1 - notch * (abs(s) < .2) * (t > .8))
                P.append(np.asarray(at) + way * (tip - curl * long * t ** 3 * .3) + side * s * w + up * (fold * abs(s) * w - curl * long * t * t))
                C.append(col * (1 + (vein if s == 0 else -.03 * abs(s)) + .10 * (t - .5)))
        F = [(a, a + 1, a + 6, a + 5) for i in range(nu) for a in range(i * 5, i * 5 + 4)]
        self.add(np.array(P), F, np.array(C))

    def fan(self, at, way, face, long, col):
        """银杏叶：从叶柄头上扇形展开，外缘有波，正中一道浅口。"""
        way = unit(way); side = unit(np.cross(way, face)); up = np.cross(side, way); col = np.asarray(col) * (1 + self.r.normal(0, .10)); open_ = self.r.uniform(.95, 1.2); ph = self.r.uniform(0, 6); fold = self.r.uniform(.05, .22); n = 14; P, C = [np.asarray(at, float)], [col * .9]
        for i in (1, 2, 3):
            for j in range(n + 1):
                q = j / n * 2 - 1; a = q * open_; rr = long * i / 3 * (1 - .10 * q * q)
                if i == 3:
                    rr *= 1 + .035 * math.sin(q * 17 + ph) - .24 * max(0, 1 - abs(q) * 7)
                P.append(np.asarray(at) + (way * math.cos(a) + side * math.sin(a)) * rr + up * (fold * abs(q) * rr - .10 * long * (i / 3) ** 2 + .03 * long * math.sin(q * 9 + ph) * i / 3)); C.append(col * (1.04 - .06 * (j % 2) + .08 * (i - 2)))
        F = [(0, 2 + j, 1 + j) for j in range(n)]
        for i in range(2):
            F += [(1 + i * (n + 1) + j, 2 + i * (n + 1) + j, 2 + (i + 1) * (n + 1) + j, 1 + (i + 1) * (n + 1) + j) for j in range(n)]
        self.tri(P, F, C)

    def palm(self, at, way, face, long, lobes, col):
        """梧桐叶：叶柄接在心形的凹口上，掌状三到五裂，裂到一半深，每裂两肩鼓、头上收成一个尖。lobes 是（偏多少弧度, 多长）。long 是从凹口到顶尖。"""
        way = unit(way); side = unit(np.cross(way, face)); up = np.cross(side, way); r = self.r; col = np.asarray(col) * (1 + r.normal(0, .10)) * (1 + r.normal(0, .04, 3)); n = 60; droop = r.uniform(.10, .30); cup = r.uniform(.02, .14); ph = r.uniform(0, 6)
        q = (np.arange(n + 1) / n * 2 - 1) * math.pi; edge = np.zeros(n + 1); rib = np.zeros(n + 1)
        for a, k in lobes:
            d = np.abs(q - a); edge = np.maximum(edge, k * (1 - .17 * np.clip(d / .13, 0, 1) ** .8 - .36 * np.clip((d - .10) / .40, 0, None) ** 1.7)); rib = np.maximum(rib, np.clip(1 - d / .07, 0, 1))
        back = np.clip((math.pi - np.abs(q)) / .75, 0, 1); edge = np.maximum(edge, .43 * (1 - .35 * np.clip((np.abs(q) - 2.2) / .9, 0, 1))) * (.16 + .84 * back ** .55); P, C = [np.asarray(at, float)], [col * 1.25]; rows = (.30, .62, .86, 1.)
        for f in rows:
            for j in range(n + 1):
                g = edge[j] * f * long; P.append(np.asarray(at) + (way * math.cos(q[j]) + side * math.sin(q[j])) * g + up * (cup * g * abs(math.sin(q[j])) - droop * g * g / long + .016 * long * f * f * math.sin(q[j] * 7 + ph) - .035 * long * rib[j] * f)); C.append(col * (1 + .62 * rib[j] * (1.1 - f) - .05 * f))
        F = [(0, 2 + j, 1 + j) for j in range(n)] + [(1 + i * (n + 1) + j, 2 + i * (n + 1) + j, 2 + (i + 1) * (n + 1) + j, 1 + (i + 1) * (n + 1) + j) for i in range(len(rows) - 1) for j in range(n)]; self.tri(P, F, C)

    def tri(self, P, F, C):
        self.add(np.array(P), np.array([f if len(f) == 4 else (*f, f[-1]) for f in F]), np.array(C))

    def twig(self, pts, r0, r1, col, sides=5):
        pts = np.asarray(pts, float)
        P, C = [], []
        for i, p in enumerate(pts):
            w = unit(pts[min(i + 1, len(pts) - 1)] - pts[max(0, i - 1)])
            s = unit(np.cross(w, (.1, 1, .2)))
            o = np.cross(w, s)
            rr = r0 + (r1 - r0) * i / (len(pts) - 1)
            for j in range(sides):
                a = j / sides * TAU
                P.append(p + (s * math.cos(a) + o * math.sin(a)) * rr); C.append(np.asarray(col) * (1 + .15 * math.sin(i * 2.1 + j)))
        F = [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(len(pts) - 1) for j in range(sides)]
        self.add(np.array(P), F, np.array(C))

    def line(self, a, way, long, bend=(0, 0, 0), steps=8, wander=.12):
        """一条弯弯的线，返回点。"""
        p, w, out = np.asarray(a, float), unit(way), [np.asarray(a, float)]
        for _ in range(steps):
            w = unit(w + np.asarray(bend, float) / steps + self.r.normal(0, wander, 3) / steps)
            p = p + w * long / steps
            out.append(p)
        return np.array(out)

    def mesh(self, wide, high):
        P, F, C = np.concatenate(self.P), np.concatenate(self.F), np.concatenate(self.C)
        k = min(1, wide * .485 / np.abs(P[:, 0]).max()); P = P * ((k, 1, 1) if wide != high else min(k, high * .985 / P[:, 2].max()))  # 出了画面就缩一点，不切掉
        me = bpy.data.meshes.new('s'); me.from_pydata(P.tolist(), [], [f[:3] if f[2] == f[3] else f for f in F.tolist()]); me.update(); me.shade_smooth()
        me.attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([np.clip(C, 0, 1), np.ones((len(C), 1))], 1).astype('f4').ravel())
        ob = bpy.data.objects.new('s', me); bpy.context.scene.collection.objects.link(ob); ob.data.materials.append(stuff()); return ob


def along(pts, t):
    x = min(max(t, 0), .9999) * (len(pts) - 1); i = int(x)
    return pts[i] + (pts[i + 1] - pts[i]) * (x - i), unit(pts[i + 1] - pts[i])


def stuff():
    m = bpy.data.materials.get('leaf')
    if m:
        return m
    m = bpy.data.materials.new('leaf'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = lambda k: t.nodes.new(k)
    a, g, hsv, mix, d, tr, ad, o = N('ShaderNodeAttribute'), N('ShaderNodeNewGeometry'), N('ShaderNodeHueSaturation'), N('ShaderNodeMix'), N('ShaderNodeBsdfDiffuse'), N('ShaderNodeBsdfTranslucent'), N('ShaderNodeMixShader'), N('ShaderNodeOutputMaterial')
    a.attribute_name = 'Col'; mix.data_type = 'RGBA'; hsv.inputs['Saturation'].default_value = .72; hsv.inputs['Value'].default_value = 1.34; ad.inputs[0].default_value = .22
    L = t.links.new
    L(a.outputs['Color'], hsv.inputs['Color']); L(g.outputs['Backfacing'], mix.inputs[0]); L(a.outputs['Color'], mix.inputs[6]); L(hsv.outputs[0], mix.inputs[7])
    L(mix.outputs[2], d.inputs[0]); L(mix.outputs[2], tr.inputs[0]); L(d.outputs[0], ad.inputs[1]); L(tr.outputs[0], ad.inputs[2]); L(ad.outputs[0], o.inputs[0]); return m


# ---------- 叶形 ----------
oval = lambda t: math.sin(math.pi * min(1, t ** .80 * .985 + .015)) ** .75
egg = lambda t: math.sin(math.pi * min(1, t ** .62 * .98 + .02)) ** .8
lance = lambda t: (min(1, t / .16) ** .7) * (1 - max(0, (t - .16) / .84) ** 1.6) ** .9
WOOD, GREEN = (.085, .062, .042), (.085, .105, .040)


def plume(s, at, way, face, long, pairs, size, col):
    """槐的一片复叶：一根叶轴，两边对着长小叶，顶上一片。"""
    pts = s.line(at, way, long, (0, 0, -.55), 7, .10)
    s.twig(pts, .0016, .0007, (.10, .14, .045), 3)
    side = unit(np.cross(unit(way), face))
    for k in range(pairs):
        p, w = along(pts, .22 + .74 * k / pairs)
        grow = size * (.80 + .35 * math.sin(math.pi * (k + 1) / (pairs + 1)))
        for f in (1, -1):
            s.leaf(p, side * f * 1.0 + w * .42 + s.r.normal(0, .13, 3), face + s.r.normal(0, .30, 3), grow * s.r.uniform(.9, 1.1), grow * .47, oval, col, .22, .10, 5)
    s.leaf(pts[-1], unit(pts[-1] - pts[-2]) + s.r.normal(0, .1, 3), face + s.r.normal(0, .2, 3), size, size * .48, oval, col, .2, .1, 5)


def huai(seed, leaves=12):
    s = Sprig(seed); r = s.r
    stem = s.line((0, 0, .005), (r.normal(0, .1), 0, 1), .40, (r.normal(0, .3), 0, 0), 8, .25); s.twig(stem, .0042, .0018, (.075, .085, .035))
    for i in range(leaves):
        t = .10 + .90 * i / (leaves - 1); p, w = along(stem, t); f = 1 if i % 2 else -1
        spread = 1.25 * (1 - t) + .12
        way = np.array([f * spread, r.uniform(-.55, .25), .62 + .5 * t]) if i < leaves - 1 else w
        plume(s, p, way, unit((r.normal(0, .35), -1, .45 + r.normal(0, .25))), r.uniform(.18, .24), int(r.integers(7, 10)), r.uniform(.034, .041), (.066, .118, .024))
    return s


def simple(seed, long, wide, shape, col, twigs, gap, stalk=.004, main=.44, droop=.2, spread=.9, wood=WOOD, fold=.28, curl=.16, fruit=0, reach=.20, notch=0., flat=.45):
    """单叶互生的枝条：主枝上分几根小枝，叶子左右错开长。"""
    s = Sprig(seed); r = s.r
    stem = s.line((0, 0, .005), (r.normal(0, .12), 0, 1), main, (r.normal(0, .4), 0, 0), 9, .35); s.twig(stem, .0045, .0014, wood); lines = [(stem, .12)]
    for i in range(twigs):
        t = .12 + .70 * i / max(1, twigs - 1); p, w = along(stem, t); f = 1 if i % 2 else -1
        pts = s.line(p, (f * spread, r.uniform(-.5, .35), .75 + r.uniform(-.2, .2)), reach * (1.25 - .7 * t) * r.uniform(.85, 1.15), (0, 0, -droop), 6, .35); s.twig(pts, .0024, .0009, wood, 4); lines.append((pts, .10))
    for pts, t0 in lines:
        total = np.linalg.norm(np.diff(pts, axis=0), axis=1).sum(); n = max(3, int(total / gap))
        for k in range(n + 1):
            t = t0 + (1 - t0) * k / n; p, w = along(pts, t); f = 1 if k % 2 else -1
            across = unit(np.cross(w, (0, -1, 0)))
            way = across * f * (1.0 if k < n else .1) + w * r.uniform(.45, .9) + r.normal(0, .22, 3) + (0, 0, -droop)
            face = unit((r.normal(0, flat), -1, r.normal(.35, flat))); L = long * r.uniform(.72, 1.12) * (1 - .25 * (k == 0))
            q = p + unit(way) * stalk * r.uniform(.7, 1.2)
            if stalk > .01:
                s.twig(np.array([p, (p + q) / 2 + (0, 0, .002), q]), .0008, .0006, GREEN, 3)
            s.leaf(q, way, face, L, wide * L / long * r.uniform(.9, 1.1), shape, col, fold, curl * r.uniform(.4, 1.6), 6, .14, notch)
    for i in range(fruit):
        pts, _ = lines[1 + i % (len(lines) - 1)]; p, _w = along(pts, r.uniform(.2, .8)); c = p + (r.normal(0, .008), -.03, -.022); R = r.uniform(.013, .017)
        P, F = [], []
        for a in range(7):
            for b in range(10):
                u, v = math.pi * a / 6, TAU * b / 10; P.append(c + R * np.array([math.sin(u) * math.cos(v), math.sin(u) * math.sin(v), math.cos(u)]))
        F = [(a * 10 + b, a * 10 + (b + 1) % 10, a * 10 + 10 + (b + 1) % 10, a * 10 + 10 + b) for a in range(6) for b in range(10)]
        s.add(np.array(P), F, np.tile(np.array((.42, .22, .045)) * r.uniform(.8, 1.1), (len(P), 1)))
    return s


def ginkgo(seed):
    s = Sprig(seed); r = s.r
    stem = s.line((0, 0, .005), (r.normal(0, .15), 0, 1), .42, (r.normal(0, .3), 0, 0), 9, .3); s.twig(stem, .0052, .002, (.13, .11, .085))
    lines = [stem]
    for i in range(5):
        t = .15 + .6 * i / 4; p, _ = along(stem, t); f = 1 if i % 2 else -1; pts = s.line(p, (f, r.uniform(-.4, .3), .7), .17 * (1.2 - .5 * t), (0, 0, .2), 6, .3); s.twig(pts, .003, .0016, (.13, .11, .085), 4); lines.append(pts)
    for pts in lines:
        n = max(2, int(np.linalg.norm(np.diff(pts, axis=0), axis=1).sum() / .045))
        for k in range(1, n + 1):  # 短枝头上一簇，三五片
            p, w = along(pts, k / n)
            for q in range(int(r.integers(3, 6))):
                a = r.uniform(0, TAU); way = unit(np.array([math.cos(a), r.uniform(-.7, .1), math.sin(a) * .8 + .15])); stalk = r.uniform(.025, .05); tip = p + way * stalk + (0, 0, -.004)
                s.twig(np.array([p, (p + tip) / 2 + (0, 0, .003), tip]), .0009, .0007, (.13, .17, .05), 3)
                s.fan(tip, way + r.normal(0, .25, 3) + (0, 0, -.25), unit((r.normal(0, .45), -1, r.normal(.3, .4))), r.uniform(.034, .046), (.092, .150, .030))
    return s


def wutong(seed, leaves=14):
    """青桐的枝头：绿皮的粗枝，叶子轮着长、往枝头挤，叶柄和叶片差不多长，大叶子平摊开、尖头略垂。"""
    s = Sprig(seed); r = s.r; bark = (.085, .125, .055); stem = s.line((0, 0, .005), (r.normal(0, .1), 0, 1), .60, (r.normal(0, .3), 0, 0), 8, .2); s.twig(stem, .0095, .0060, bark, 6)
    for i in range(leaves):
        t = .22 + .78 * (i / (leaves - 1)) ** .75; p, w = along(stem, t); a = i * 2.39996 + r.uniform(-.3, .3); f = math.cos(a); way = unit(np.array([f * 1.15, math.sin(a) * .55 - .15, .35 + .75 * t ** 2 + r.normal(0, .15)])); stalk = r.uniform(.15, .24) * (1.05 - .45 * t); tip = p + way * stalk; long = r.uniform(.19, .27) * (1.08 - .30 * t)
        s.twig(np.array([p, (p + tip) / 2 + (0, 0, .012), tip]), .0024, .0017, (.13, .17, .06), 4)
        five = r.random() < .68; lobes = ((0, 1.), (-.86, .88), (.86, .88), (-1.72, .60), (1.72, .60)) if five else ((0, 1.), (-.92, .84), (.92, .84)); s.palm(tip, way + (r.normal(0, .15), 0, -.35), unit((r.normal(0, .28), -1, r.normal(.30, .28))), long, lobes, (.056, .112, .030))
    return s


def pine(seed):
    """油松的枝头：两针一束，一束束朝前斜着长。几根小枝叉开，枝和枝之间要漏天光——画满了远看就成一片鱼鳞。"""
    s = Sprig(seed); r = s.r
    stem = s.line((0, 0, .005), (r.normal(0, .15), 0, 1), .31, (r.normal(0, .3), 0, .1), 8, .3); s.twig(stem, .0060, .0034, (.12, .075, .045)); lines = [(stem, .62)]
    for i in range(7):
        t = .16 + .66 * i / 6; p, _ = along(stem, t); f = 1 if i % 2 else -1; pts = s.line(p, (f * r.uniform(1.0, 1.7), r.uniform(-.7, .5), .62), r.uniform(.11, .19) * (1.1 - .45 * t), (0, 0, .55), 6, .25); s.twig(pts, .0045, .003, (.13, .085, .05), 4); lines.append((pts, .42))
    for pts, t0 in lines:
        total = np.linalg.norm(np.diff(pts, axis=0), axis=1).sum(); n = int(total * (1 - t0) * 720)
        for k in range(n):
            t = t0 + (1 - t0) * (k + r.random()) / n; p, w = along(pts, t); a = r.uniform(0, TAU); s1 = unit(np.cross(w, (.3, 1, .1))); o = np.cross(w, s1); out = s1 * math.cos(a) + o * math.sin(a)
            open_ = r.uniform(.45, 1.05) * (1.15 - .55 * t); way = unit(w + out * open_); L = r.uniform(.058, .092) * (1 - .25 * (t > .95)); old = r.random() < .06
            col = np.array((.20, .15, .05) if old else (.040, .078, .026)) * r.uniform(.75, 1.35); bend = np.array((0, 0, -.10)) * L
            for q in (-1, 1):
                e = p + (way + s1 * q * .035) * L + bend; side = unit(np.cross(way, (r.normal(0, .3), -1, r.normal(0, .3)))) * .00120
                m = (p + e) / 2 - bend * .3
                s.add(np.array([p - side, p + side, m + side, m - side, e]), [(0, 1, 2, 3), (3, 2, 4, 4)], np.array([col * .8, col * .8, col, col, col * 1.25]))
    return s


def cypress(seed):
    """柏的一片枝叶：压扁的鳞枝，一分再分，像一把立着、指头张开的扇子；指头之间留空，远看才不是一片鱼鳞。"""
    s = Sprig(seed); r = s.r

    def grow(p, a, long, wide, depth, y):
        n = max(3, int(long / .011)); q = np.array(p, float); ang = a
        for i in range(n):
            nxt = q + np.array([math.sin(ang), 0, math.cos(ang)]) * long / n; w0 = wide * (1 - .55 * i / n); col = np.array((.050, .092, .032)) * r.uniform(.8, 1.25) * (1 + .5 * (depth == 0) * i / n); side = np.array([math.cos(ang), 0, -math.sin(ang)])
            c = np.array([[*(q - side * w0)], [*(q + side * w0 * .2)], [*(nxt + side * w0 * .1)], [*(nxt - side * w0 * .9)], [*(q + side * w0)], [*(nxt + side * w0 * .9)]]); c[1, 1] -= w0 * .6; c[2, 1] -= w0 * .6
            s.add(c, [(0, 1, 2, 3), (1, 4, 5, 2)], np.tile(col, (6, 1)))
            if depth and i:
                f = 1 if i % 2 else -1; k = (1 - i / n) ** .55
                grow(nxt + (0, r.normal(0, .003), 0), ang + f * r.uniform(.50, .75), long * (.34 if depth == 2 else .42) * (.35 + .75 * k) * r.uniform(.8, 1.15), wide * .82, depth - 1, y)
            q = nxt; ang += r.normal(0, .07) - ang * .03
    for k, (x, a) in enumerate(((0, .02), (-.01, -.46), (.012, .50), (0, -.98), (0, 1.02))):
        grow((x, k * .012 - .03, .004), a + r.normal(0, .06), (.37, .31, .29, .23, .21)[k], .0036, 2, 0)
    return s


def bamboo(seed):
    """竹枝：细枝斜着垂下，枝头三五片长叶排开，像「个」字。"""
    s = Sprig(seed); r = s.r
    stem = s.line((0, 0, .56), (r.normal(0, .15), 0, -1), .40, (r.normal(0, .4), 0, 0), 8, .3); s.twig(stem, .0022, .0010, (.12, .14, .05)); ends = [(stem[-1], stem[-1] - stem[-2])]
    for i in range(11):
        t = .03 + .9 * i / 10; p, _ = along(stem, t); f = 1 if i % 2 else -1; pts = s.line(p, (f * r.uniform(.8, 1.3), r.uniform(-.6, .5), r.uniform(-.55, .25)), r.uniform(.07, .16), (0, 0, -.7), 6, .2); s.twig(pts, .0012, .0007, (.12, .15, .05), 3); ends += [(pts[-1], pts[-1] - pts[-2]), (pts[3], pts[4] - pts[3])]
    for p, w in ends:
        n = int(r.integers(3, 6))
        for k in range(n):
            a = (k - (n - 1) / 2) * .46 + r.normal(0, .1); w1 = unit(w); across = unit(np.cross(w1, (0, -1, 0))); way = w1 * math.cos(a) + across * math.sin(a) + (0, r.normal(0, .25), -.40); L = r.uniform(.085, .145)
            s.leaf(p, way, unit((r.normal(0, .5), -1, r.normal(.2, .4))), L, L * .135, lance, (.075, .128, .030) if r.random() > .05 else (.24, .20, .07), .30, .16, 7, .15)
    return s


def willow(seed):
    """柳条：三条一挂，叶子细长，贴着枝条往下垂。高 3.4 米，宽 .285 米。"""
    s = Sprig(seed); r = s.r
    for k in range(4):
        x = (-.075, .07, .0, -.03)[k]; long = (3.32, 2.95, 2.5, 1.5)[k] * r.uniform(.94, 1.0); top = 3.38 if k < 3 else 2.6
        z = np.linspace(0, 1, 34); ph = r.uniform(0, 6, 2); pts = np.stack([x + .022 * np.sin(z * 5 + ph[0]) + .010 * np.sin(z * 13 + ph[1]), .02 * np.sin(z * 7 + ph[1]) + k * .012, top - z * long], 1); s.twig(pts, .0020, .0007, (.17, .155, .045), 4)
        rows = [(pts, long)]
        for q in range(5 if k < 3 else 2):  # 旁边又分出的短条
            p, _ = along(pts, r.uniform(.05, .72)); f = r.choice((-1, 1)); l2 = r.uniform(.28, .75); z2 = np.linspace(0, 1, 10); side = np.stack([p[0] + f * .055 * np.sqrt(z2) * r.uniform(.5, 1.), p[1] - .02 * z2, p[2] - z2 * l2], 1); s.twig(side, .0012, .0006, (.17, .165, .05), 3); rows.append((side, l2))
        for line, l in rows:
            n = int(l / .0225)
            for i in range(n):
                t = (i + .4) / n; p, w = along(line, t); f = 1 if i % 2 else -1; a = r.uniform(.28, .85); way = np.array([f * math.sin(a), r.uniform(-.45, .3), -math.cos(a)]); L = r.uniform(.065, .108) * (.55 + .45 * min(1, (1 - t) * 9)) * (.75 + .25 * min(1, t * 8))
                s.leaf(p, way, unit((r.normal(0, .6), -1, r.normal(.1, .3))), L, L * .155, lance, (.098, .150, .036), .2, .10, 4, .16)
    return s


def grass(seed, n, high, wide, col, width=.0032, lean=.5, dry=.12, seedy=0, broad=0):
    """一丛草：叶从根上发出来，往两边弯。"""
    s = Sprig(seed); r = s.r
    for i in range(n):
        x = r.normal(0, .26) * wide; x = max(-wide * .40, min(wide * .40, x)); h = high * r.uniform(.42, 1.0) * (1 - .5 * (abs(x) / wide) ** 1.2); a = r.normal(0, lean) + x / wide * .7; c = np.array((.25, .20, .085) if r.random() < dry else col) * r.uniform(.72, 1.28)
        way = np.array([math.sin(a), r.uniform(-.35, .3), math.cos(a)]); s.leaf((x, r.uniform(-.05, .05), -.01), way, unit((r.normal(0, .8), -1, .3)), h * 1.05, width * r.uniform(.8, 1.4) * 2, lambda t: (1 - t ** 2.4) * (.6 + .4 * min(1, t * 4)), c, .25, r.uniform(.05, .45), 8, .08)
    for i in range(seedy):  # 狗尾草的穗
        x = r.uniform(-.36, .36) * wide; pts = s.line((x, -.03, 0), (r.normal(0, .18), 0, 1), high * r.uniform(.72, .98), (r.choice((-.5, .5)), 0, -.3), 8, .1); s.twig(pts, .0011, .0008, (.14, .17, .06), 3)
        for k in range(90):
            p, w = along(pts, r.uniform(.80, 1)); q = r.normal(0, 1, 3); s.leaf(p, unit(w + unit(q) * .9), (0, -1, 0), .016, .0016, lance, (.24, .23, .10), 0, 0, 2)
    for i in range(broad):  # 宽叶的杂草：贴地一圈，中间抽一根
        x = r.uniform(-.34, .34) * wide; top = high * r.uniform(.35, .95); pts = s.line((x, -.04, 0), (r.normal(0, .2), 0, 1), top, (0, 0, 0), 6, .2); s.twig(pts, .0018, .001, (.11, .13, .05), 3)
        for k in range(int(6 + top * 26)):
            t = r.random() ** 1.3; p, w = along(pts, t); b = r.uniform(0, TAU); L = r.uniform(.05, .085) * (1.15 - .7 * t); s.leaf(p, (math.cos(b), math.sin(b) * .7 - .3, .55), unit((r.normal(0, .4), -1, .7)), L, L * .42, egg, np.array((.072, .120, .030)) * r.uniform(.8, 1.2), .2, .3, 5)
    return s


def reed(seed):
    """芦苇：高的两米多，叶子一片片从秆上斜伸出来；几根顶着去年的旧穗。"""
    s = Sprig(seed); r = s.r
    for i in range(24):
        x = r.uniform(-.44, .44); h = r.uniform(1.25, 2.25) * (1 - .35 * abs(x)); pts = s.line((x, r.uniform(-.1, .1), -.01), (r.normal(0, .07), 0, 1), h, (r.normal(0, .25), 0, 0), 10, .06); s.twig(pts, .0045, .0018, (.17, .18, .065), 4); n = int(h / .115)
        for k in range(2, n):
            t = k / n; p, w = along(pts, t); f = 1 if k % 2 else -1; L = r.uniform(.24, .40) * (1.05 - .4 * t); way = np.array([f * r.uniform(.45, .95), r.uniform(-.5, .4), 1.0]); s.leaf(p, way, unit((r.normal(0, .5), -1, .4)), L, .021, lance, np.array((.078, .125, .036) if r.random() > .08 else (.25, .20, .09)) * r.uniform(.8, 1.2), .15, r.uniform(.25, .85), 9, .1)
        if i % 6 == 0:
            for k in range(150):
                p, w = along(pts, r.uniform(.90, 1)); q = unit(r.normal(0, 1, 3)); s.leaf(p, unit(w * 1.2 + q * .55 + (.35, 0, 0)), (0, -1, 0), r.uniform(.03, .07), .003, lance, (.30, .235, .15), 0, .2, 2)
    return s


# 名字 → (怎么做, 宽几米, 高几米)。画面左右居中，底边是 z=0。
CELLS = {
    'huai1': (lambda: huai(3), .62, .62), 'huai2': (lambda: huai(8, 11), .62, .62),
    'yu1': (lambda: simple(5, .054, .027, egg, (.060, .108, .024), 7, .021, main=.42, reach=.19), .50, .50), 'yu2': (lambda: simple(11, .050, .026, egg, (.060, .108, .024), 6, .021, main=.42, reach=.21, spread=1.1), .50, .50),
    'xing1': (lambda: ginkgo(7), .52, .52), 'xing2': (lambda: ginkgo(19), .52, .52),
    'guo1': (lambda: simple(23, .070, .044, egg, (.070, .116, .026), 6, .030, .016, .42, .3, fruit=7, wood=(.12, .06, .04)), .52, .52), 'guo2': (lambda: simple(29, .125, .092, egg, (.078, .130, .026), 5, .050, .028, .42, .35, wood=(.13, .105, .07), flat=.35), .60, .60),
    'song1': (lambda: pine(31), .44, .44), 'song2': (lambda: pine(37), .44, .44),
    'bai1': (lambda: cypress(41), .42, .42), 'bai2': (lambda: cypress(47), .42, .42),
    'zhu1': (lambda: bamboo(43), .58, .58), 'zhu2': (lambda: bamboo(53), .58, .58),
    'guan1': (lambda: simple(59, .030, .017, egg, (.056, .098, .024), 9, .0125, .002, .36, .1, spread=1.0, reach=.17), .42, .42), 'guan2': (lambda: simple(61, .042, .020, oval, (.075, .120, .032), 8, .017, .003, .36, .15, spread=1.0, reach=.17), .42, .42),
    'wu1': (lambda: wutong(103), .95, .95), 'wu2': (lambda: wutong(109, 10), .95, .95),
    'liu1': (lambda: willow(67), .285, 3.4), 'liu2': (lambda: willow(71), .285, 3.4), 'liu3': (lambda: willow(73), .285, 3.4),
    'cao1': (lambda: grass(79, 150, .34, .72, (.085, .125, .030)), .72, .36), 'cao2': (lambda: grass(83, 120, .30, .72, (.080, .118, .030), .0026, .75, .2), .72, .36),
    'cao3': (lambda: grass(89, 90, .34, .72, (.090, .125, .034), .004, .45, .1, seedy=9), .72, .36), 'cao4': (lambda: grass(97, 60, .24, .72, (.080, .118, .030), .003, .6, .1, broad=15), .72, .36),
    'wei': (lambda: reed(101), 1.2, 2.4),
}


def main(opt):
    clean(); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = int(opt.get('samples', 48)); s.cycles.use_denoising = False; s.cycles.max_bounces = 4; s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '8'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .62
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.collection.objects.link(sun); sun.data.energy = 1.75; sun.data.angle = .6; sun.rotation_euler = (math.radians(62), 0, math.radians(-14))
    cam = bpy.data.objects.new('eye', bpy.data.cameras.new('eye')); s.collection.objects.link(cam); s.camera = cam; cam.data.type = 'ORTHO'; cam.rotation_euler = (math.pi / 2, 0, 0)
    size = int(opt.get('size', 512)); out = Path(opt['out']); names = opt['only'].split(',') if 'only' in opt else list(CELLS)
    for name in names:
        make_, wide, high = CELLS[name]; ob = make_().mesh(wide, high); px = size / max(wide, high) if name not in ('wei',) and not name.startswith('liu') else size * 4 / 3.4 if name.startswith('liu') else size * 2 / high
        s.render.resolution_x, s.render.resolution_y = round(px * wide), round(px * high); s.render.resolution_percentage = 100; cam.data.ortho_scale = max(wide, high); cam.location = (0, -6, high / 2)
        s.render.filepath = str(out / f'{name}.png'); bpy.ops.render.render(write_still=True); say(name, len(ob.data.polygons), s.render.resolution_x, s.render.resolution_y); me = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)


if __name__ == '__main__':
    main(args())
