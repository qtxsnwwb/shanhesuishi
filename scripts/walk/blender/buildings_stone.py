"""砖石土作：城墙垛口、墙帽、城门洞、台基踏步、栏板、塔、桥。形制按通行样子，都是示意。"""
from buildings_lib import *  # noqa: F401,F403
from buildings_timber import arm, dou, SIDE

GAP = {'brick': 2.1, 'earth': 3.4}


# ---------- 城墙 ----------
def merlon(kind, far=False):
    """垛口一块：宽 = 间距×.56、高 .9、厚 .6，和原来一样大；砖的有压顶和望孔，土的圆角、顶上歪一点。"""
    w = GAP[kind] * .56
    b = Part()
    if kind == 'brick':
        if far:
            return b.box(w, .9, .6, skip='b')
        s = .11  # 望孔半宽
        for x in (-(w / 2 + s) / 2, (w / 2 + s) / 2):
            b.box(w / 2 - s, .24, .54, (x, .26, 0), skip='tb')
        b.box(w, .26, .54, skip='b').box(w, .26, .54, (0, .50, 0), skip='t')
        b.box(w, .06, .62, (0, .76, 0))
        return b.box(w - .02, .08, .60, (0, .82, 0), skip='b', top=(1, .30))
    if far:
        return b.box(w, .9, .6, skip='b', top=.92)
    rng = np.random.default_rng(3)
    n = 6
    rows = []
    for i in range(n + 1):  # 夯土：一段段截面，棱角磨圆、顶上高低不平
        x = (i / n - .5) * w
        e = .06 if i in (0, n) else 0
        t = .88 - e * 1.6 + rng.uniform(-.05, .02)
        q = [(.30 - e, 0), (.29 - e, .45), (.25 - e, t - .10), (.14, t), (-.14, t), (-.25 + e, t - .10), (-.29 + e, .45), (-.30 + e, 0)]
        rows.append([(x, y, z + rng.uniform(-.012, .012)) for z, y in q])
    for a, c in zip(rows, rows[1:]):
        for k in range(len(a) - 1):
            b.quad(a[k], c[k], c[k + 1], a[k + 1])
    b.face(rows[-1], [(p[2], p[1]) for p in rows[-1]])
    return b.face(rows[0][::-1], [(p[2], p[1]) for p in rows[0][::-1]])


def course(kind='brick'):
    """拔檐：城墙顶外沿挑出的线脚，顺 x 1 米（可拉长）；y=0 对墙顶、z=0 对墙面。"""
    b = Part()
    if kind == 'brick':
        return b.sweep([(0, -.24), (.05, -.24), (.05, -.16), (.10, -.16), (.10, -.08), (.15, -.08), (.15, 0), (0, .0)], ends=True)
    return b.sweep([(0, -.16), (.07, -.13), (.09, -.03), (.03, .02), (0, .02)], ends=True)


def skirt(kind='stone'):
    """墙脚：顺 x 1 米；z=0 对墙面，往外 .18。石头的三层条石，土的一溜塌下来的土坡。"""
    if kind == 'stone':
        return Part().sweep([(.18, 0), (.18, .28), (.155, .30), (.12, .30), (.12, .58), (.095, .60), (.05, .60), (.05, .88), (.02, .90), (0, .90), (0, 0)], ends=True)
    b, n = Part(), 4
    rng = np.random.default_rng(8)
    row = lambda i: [(i / n - .5, y, z) for z, y in (((.62, -.05), (.34, .05), (.13, .14), (0, .22)) if i in (0, n) else [(.62 + rng.uniform(-.16, .16), -.05), (.34 + rng.uniform(-.09, .10), .05 + rng.uniform(-.02, .02)), (.13 + rng.uniform(-.03, .05), .14 + rng.uniform(-.04, .04)), (0, .22 + rng.uniform(-.07, .09))])]
    rows = [row(i) for i in range(n + 1)]
    for a, c in zip(rows, rows[1:]):
        for k in range(3):
            b.quad(a[k], c[k], c[k + 1], a[k + 1])
    return b


def quoin():
    """墙角：高 1.2 一组，长短相间的角石，角在原点，两面朝 +x、+z。"""
    b = Part()
    for i in range(4):
        l, s = (.62, .36) if i % 2 else (.36, .62)
        b.box(l, .28, s, (-l / 2 + .035, i * .30, -s / 2 + .035), skip='lk')
    return b


def capping(kind, thick):
    """矮墙墙帽：顺 x 1 米；y=0 对墙顶，跨在墙上。"""
    h = thick / 2
    if kind == 'brick':
        return Part().sweep([(h, -.10), (h + .06, -.10), (h + .06, -.03), (h + .12, -.03), (h + .12, .04), (h * .5, .20), (.07, .30), (-.07, .30), (-h * .5, .20), (-h - .12, .04), (-h - .12, -.03), (-h - .06, -.03), (-h - .06, -.10), (-h, -.10)])
    return Part().sweep([(h, -.02), (h + .09, -.03), (h + .08, .05), (h * .6, .19), (0, .26), (-h * .6, .19), (-h - .08, .05), (-h - .09, -.03), (-h, -.02)])


def wall():
    box = Box('wall', '城墙院墙')
    st_ = {'stretch': 'x'}
    for k in ('brick', 'earth'):
        for tail, far in (('', False), ('~far', True)):
            box.put(f'merlon-{k}{tail}', {'repeat': GAP[k], 'note': '垛口，底 y=0 放墙顶，厚沿 z'}, **{k: merlon(k, far)})
        box.put(f'course-{k}', {**st_, 'note': '墙顶拔檐，y=0 墙顶、z=0 墙面'}, angle=30, **{k: course(k)})
    box.put('skirt-stone', {**st_, 'note': '砖墙石脚，高 .9、出 .18'}, angle=30, stone=skirt())
    box.put('skirt-earth', {**st_, 'repeat': 1, 'note': '土墙墙脚塌下来的浮土，高约 .22、出约 .62，下沿埋进地里；和地面一个料子'}, angle=80, ground=skirt('earth'))
    box.put('quoin', {'repeat': 1.2, 'note': '墙角石，角在原点，朝 +x、+z；转 90 度换角'}, stone=quoin())
    for name, t in (('ward', 1.1), ('fence', .8)):
        box.put(f'cap-{name}-earth', {**st_, 'note': f'{t} 米厚的土墙墙帽'}, angle=50, earth=capping('earth', t))
        box.put(f'cap-{name}-brick', {**st_, 'note': f'{t} 米厚的砖墙墙帽'}, angle=30, brick=capping('brick', t))
    return box


# ---------- 城门 ----------
def archring(r, spring, far=False):
    """券脸：门洞外沿两层砖券，中心在门洞正中，y=0 是地面；凸出墙面 .17，不进门洞。"""
    b = Part()
    n = 10 if far else 25
    for inner, outer, face in (((r, r + .62, .06),) if far else ((r, r + .34, .17), (r + .37, r + .66, .10))):
        m = n if inner < r + .1 else n + 6
        for i in range(m):
            g = 0 if far else .012
            z = face - (0 if far else .022 * (i % 2))
            a0, a1 = math.pi * (i + g * 2) / m, math.pi * (i + 1 - g * 2) / m
            p = lambda rr, a, zz: (math.cos(a) * rr, spring + math.sin(a) * rr, zz)
            b.quad(p(inner, a0, z), p(outer, a0, z), p(outer, a1, z), p(inner, a1, z))
            b.quad(p(outer, a0, z), p(outer, a0, 0), p(outer, a1, 0), p(outer, a1, z))
            b.quad(p(inner, a0, 0), p(inner, a0, z), p(inner, a1, z), p(inner, a1, 0))
            if not far:
                b.quad(p(outer, a0, 0), p(outer, a0, z), p(inner, a0, z), p(inner, a0, 0))
                b.quad(p(inner, a1, 0), p(inner, a1, z), p(outer, a1, z), p(outer, a1, 0))
        for s in (1, -1):
            b.box(outer - inner, spring, face, (s * (inner + outer) / 2, 0, face / 2), skip='kb')
    return b


def plaque(w=2.6, h=1.0):
    """门额：石匾一块，不写字。中心在原点，贴墙朝 +z。"""
    b = Part().box(w, h, .06, (0, -h / 2, .03), skip='k')
    for y in (-h / 2 - .06, h / 2 - .06):
        b.box(w + .24, .12, .14, (0, y, .07), skip='k')
    for s in (1, -1):
        b.box(.12, h - .12, .14, (s * (w / 2 + .06), -h / 2 + .06, .07), skip='ktb')
    return b


def paicha(clear, far=False):
    """排叉柱：高到过梁底；下面一段石地栿。原点在柱脚，左边那根，朝门洞的一面是 +x。"""
    w = Part().box(.28, clear - .30, .32, (0, .30, 0), skip='tb', cut=0 if far else .04)
    return dict(dark=w, stone=Part().box(.40, .30, .62, (0, 0, 0), skip='b', top=.94))


def guoliang(half):
    """过梁：洞顶一根横梁（两头加斜撑），宽 half×2。y=0 是梁底。"""
    b = Part().box(half * 2, .34, .32, skip='lr')
    for s in (1, -1):
        b.beam((s * (half - .02), -.72, 0), (s * (half - .78), .02, 0), .16, .18, skip='tb')
        b.box(.55, .15, .24, (s * (half - .28), -.15, 0), skip='t')
    return b


def gateleaf(s, far=False):
    """城门、宫门一扇：门轴 x=0，宽 1 高 1，厚 .14 米。参考 2.4×4.6 米。钉九路七排。"""
    W, H = 2.4, 4.6
    wood, metal = Part(), Part()
    n = 1 if far else 6
    for k in range(n):
        wood.box(W / n - (.014 if n > 1 else 0), H, .12 - .014 * (k % 2), ((k + .5) * W / n - W / 2, 0, -.005))
    if not far:
        for y in (.06, .30, .54, .78, .94):
            wood.box(W * .97, .17, .07, (0, y * H - .08, -.085), skip='f')
        for r in range(9):
            for c in range(7):
                g = Part().lathe([(.056, 0), (.050, .022), (.032, .038), (0, .046)], 14)
                metal.add(g, spin('x', math.pi / 2), ((c + .5) * W / 7 - W / 2, H * (.10 + r * .10), .055))
        for y in (.015, .965):
            metal.box(W * .99, .10, .03, (0, y * H, .065), skip='k')
        x = W * .40 * (1 if s < 0 else -1)
        metal.add(Part().lathe([(.16, 0), (.15, .04), (.07, .10), (0, .12)], 12), spin('x', math.pi / 2), (x, 1.35, .055))
        for i in range(12):
            a0, a1 = i / 12 * 2 * math.pi, (i + 1) / 12 * 2 * math.pi
            p = lambda a: (x + math.sin(a) * .13, 1.22 + math.cos(a) * .13, .16)
            metal.beam(p(a0), p(a1), .03, .03, skip='tb', up=(0, 0, 1))
    shift = .5 if s < 0 else -.5
    out = {}
    for k, p in (('wood', wood), ('gold', metal)):
        if p.f:
            p.v = [(x / W + shift, y / H, z) for x, y, z in p.v]
            out[k] = p
    return out


def gate():
    box = Box('gate', '城门')
    for name, r, sp in (('city', 2.3, 2.9), ('palace', 2.2, 2.6)):
        for tail, far in (('', False), ('~far', True)):
            box.put(f'arch-{name}{tail}', {'radius': r, 'spring': sp, 'note': '砖券门脸，每个门洞前后各一个'}, brick=archring(r, sp, far))
        half, clear = r, sp + r
        box.put(f'post-{name}', {'note': '排叉柱，每道一对，右边那根左右镜像'}, **paicha(clear))
        box.put(f'post-{name}~far', None, **paicha(clear, True))
        box.put(f'beam-{name}', {'note': '过梁带斜撑，y=0 是洞顶梁底'}, dark=guoliang(half))
    for s, n in ((-1, 'l'), (1, 'r')):
        for tail, far in (('', False), ('~far', True)):
            box.put(f'gateleaf-{n}{tail}', {'unit': True, 'note': '城门门扇，门轴 x=0，宽 1 高 1，厚按米；l 对 s=-1、r 对 s=1'}, angle=75, **gateleaf(s, far))
    box.put('plaque', {'note': '门额石匾，不写字；中心放券顶上方'}, stone=plaque())
    return box


# ---------- 台基、踏步、石栏杆 ----------
def plinth(era, far=False):
    """台基边：顺 x 1 米，高 1（按台基高拉伸），z=0 是台基外沿，线脚只往外挑一点。"""
    b = Part()
    if far:
        return b.sweep([(0, 0), (0, .86), (.05, .86), (.05, 1), (-.3, 1)], ends=False)
    if era == 'plain':  # 砖石砌的，压一圈阶条石
        return b.sweep([(.05, 0), (.05, .16), (.0, .18), (.0, .80), (.06, .80), (.06, .985), (.045, 1), (-.45, 1), (-.45, 0)], ends=True)
    if era == 'tang':  # 隔身版柱
        b.sweep([(.08, 0), (.08, .18), (.02, .20), (.02, .74), (.09, .76), (.09, .98), (.07, 1), (-.45, 1), (-.45, 0)], ends=True)
        return b.box(.16, .56, .05, (0, .19, .035), skip='ktb')
    return b.sweep([(.12, 0), (.12, .12), (.10, .15), (.10, .24), (.05, .31), (.0, .34), (.0, .62), (.05, .65), (.10, .73), (.10, .81), (.13, .84), (.13, .98), (.115, 1), (-.45, 1), (-.45, 0)], ends=True)


def step(far=False):
    """踏步一级：宽 1（可拉长），高 1、深 1（按级缩放），前沿磨圆一点。y=0 底、z 从 0 到 1 往外。"""
    if far:
        return Part().box(1, 1, 1, (0, 0, .5), skip='kb')
    return Part().sweep([(.94, 0), (.94, .60), (1.0, .66), (1.0, .93), (.97, 1), (0, 1)], ends=True)


def slope():
    """垂带石：踏步两边的斜石条。高 1、深 1（按总高总深拉伸），宽 .42 米。z=0 靠台基，z=1 落地。"""
    b = Part()
    p = [(0, 0), (1.06, 0), (1.06, .05), (0, 1.03)]
    return b.sweep([(z, y) for z, y in p], -.21, .21, closed=True)


def balustrade(far=False):
    """石栏板一段，顺 x 1 米（望柱之间按实际长度拉），高 .92。"""
    b = Part()
    if far:
        return b.box(1, .92, .12, skip='blr')
    b.box(1, .10, .22, skip='blr')
    b.box(1, .40, .12, (0, .10, 0), skip='tblr').box(.80, .28, .15, (0, .16, 0), skip='')
    b.box(1, .06, .16, (0, .50, 0), skip='lr')
    for x in (-.5 + .09, 0, .5 - .09):  # 荷叶净瓶
        w = .18
        b.box(w * .55, .10, .10, (x, .56, 0), skip='tb', top=.7).box(w * .45, .09, .10, (x, .66, 0), skip='tb', top=2., bottom=.9)
    return b.sweep([(.07, .75), (.09, .78), (.09, .86), (.05, .92), (-.05, .92), (-.09, .86), (-.09, .78), (-.07, .75)], closed=True, ends=False)


def baluster(kind, far=False):
    """石望柱，高 1.30。lotus 莲花头，lion 蹲狮（只是个样子）。"""
    b = Part().box(.24, .98, .24, skip='b')
    if far:
        return b.box(.22, .30, .22, (0, .98, 0), skip='b', top=.6)
    for s, t in (('f', 0), ('r', math.pi / 2), ('k', math.pi), ('l', -math.pi / 2)):
        m = spin('y', t)
        b.box(.15, .60, .02, m @ np.array([0, .24, .13]), m, skip='k')
    b.box(.19, .05, .19, (0, .98, 0), skip='b')
    if kind == 'lotus':
        petal = lambda a, i: 1 + .10 * abs(math.cos(a * 3)) * (i in (1, 2))
        return b.lathe([(.08, 1.03), (.135, 1.10), (.125, 1.19), (.085, 1.25), (.05, 1.30), (0, 1.31)], 12, wob=petal)
    return b


def lion():
    c = Clay((-.13, -.18, .98), (.13, .15, 1.40), .011)
    c.join(c.path([(0, .07, 1.05), (0, .03, 1.13), (0, -.03, 1.22)], [.075, .08, .070], fine=3))
    c.join(c.egg((0, -.055, 1.295), (.066, .068, .062)), .015)
    c.join(c.egg((0, -.115, 1.275), (.038, .036, .028)), .01)
    for s in (1, -1):
        c.join(c.rod((s * .045, -.05, 1.2), (s * .05, -.09, 1.03), .028, .028), .02)
        c.join(c.egg((s * .06, .045, 1.06), (.035, .07, .05)), .015)
        c.join(c.ball((s * .055, -.02, 1.335), .022), .01)
    c.join(c.box((0, 0, 1.035), (.095, .13, .014), .005), .01)
    return carved(c, 'lion', 320, 1, 1, 65)


def stone():
    box = Box('stone', '石作')
    for k in ('plain', 'tang', 'xumi'):
        for tail, far in (('', False), ('~far', True)):
            box.put(f'plinth-{k}{tail}', {'stretch': 'xy', 'note': {'plain': '砖石台基', 'tang': '隔身版柱台基，约 1 米一段', 'xumi': '须弥座'}[k]}, angle=30, stone=plinth(k, far))
    for tail, far in (('', False), ('~far', True)):
        box.put('step' + tail, {'stretch': 'xyz', 'note': '踏步一级，z=1 是前沿'}, angle=30, stone=step(far))
        box.put('balustrade' + tail, {'stretch': 'x', 'note': '石栏板，高 .92'}, angle=30, stone=balustrade(far))
        box.put('baluster-lotus' + tail, {'note': '莲花头望柱，高 1.3'}, angle=45, stone=baluster('lotus', far))
    box.put('slope', {'stretch': 'yz', 'note': '垂带石，左右各一'}, stone=slope())
    cloud = baluster('lion')  # 云纹柱头：圆柱头上三圈鼓起来的卷云，宫里的殿台用；蹲狮是桥上用的
    cloud.lathe([(.075, .98), (.088, 1.0), (.088, 1.03), (.072, 1.05), (.082, 1.09), (.088, 1.13), (.074, 1.165), (.084, 1.205), (.087, 1.245), (.070, 1.28), (.076, 1.31), (.070, 1.345), (.045, 1.37), (0, 1.38)], 12)
    box.put('baluster-cloud', {'note': '云纹望柱，高约 1.38，云纹是示意'}, angle=50, stone=cloud)
    from relief import mesh  # 御道当中的云龙石：平放，宽 1 长 1，龙头朝 -z
    box.put('dragon-slab', {'stretch': 'xz', 'note': '御路石云龙浮雕，示意'}, stone=mesh('dragon-slab', 4.2, 7000))
    pole = baluster('lion').object('pole')
    box.put('baluster-lion', {'note': '蹲狮望柱，高约 1.36，示意'}, stone=fuse('lion-post', [pole, lion()]))
    return box


# ---------- 桥 ----------
def bridge():
    box = Box('bridge', '桥')
    st_ = {'stretch': 'x', 'axis': 'x 顺桥长，z 横桥宽；桥面拱起时用错切（y 加 x·坡度），不要转，竖件还是竖的、头尾也接得上'}
    b = Part()
    rng = np.random.default_rng(2)
    for i in range(4):  # 桥面板横铺，一米四块，缝和高低都有
        b.box(.238, .08, 1, (-.375 + i * .25, -.08 + rng.uniform(-.008, .004), 0), spin('x', 0), skip='b')
    box.put('deck-wood', {**st_, 'stretch': 'xz', 'repeat': 1, 'note': '木桥面 1×1 米，y=0 是桥面；z 按桥宽拉'}, dark=b)
    box.put('deck-wood~far', st_, dark=Part().box(1, .08, 1, (0, -.08, 0), skip='blr'))
    box.put('beam-wood', {**st_, 'note': '桥边大梁，顺桥 1 米；y=0 是桥面，z=0 桥外沿，梁身往里'}, dark=Part().box(1, .34, .26, (0, -.46, -.13), skip='lr').box(1, .10, .34, (0, -.10, -.13), skip='lr'))
    r = Part().box(1, .12, .14, (0, .89, 0), skip='lr').box(1, .08, .08, (0, .50, 0), skip='lr').box(1, .08, .10, (0, .10, 0), skip='lr')
    for x in np.arange(-.4, .41, .2):
        r.box(.045, .34, .045, (x, .17, 0), skip='tb')
    r.box(.07, .32, .07, (0, .58, 0), skip='tb')
    box.put('rail-wood', {**st_, 'note': '木桥栏杆 1 米，高 1.01，扶手对原来的 .95'}, dark=r)
    box.put('rail-wood~far', st_, dark=Part().box(1, .12, .14, (0, .89, 0), skip='lr').box(1, .08, .08, (0, .50, 0), skip='lr'))
    p = Part().box(.16, 1.06, .16, (0, 0, 0), skip='b').lathe([(.06, 1.06), (.10, 1.11), (.09, 1.18), (0, 1.24)], 8)
    box.put('post-wood', {'note': '木桥望柱'}, dark=p)
    box.put('post-wood~far', None, dark=Part().box(.16, 1.2, .16, skip='b'))
    pile = Part().lathe([(.17, -1), (.15, 0)], 8)
    box.put('pile', {'stretch': 'y', 'note': '桥桩，高 1，顶在 y=0'}, dark=pile)
    box.put('pile-cap', {'stretch': 'z', 'note': '桩顶横木，长 1 顺桥宽，顶在 y=0'}, dark=Part().box(.34, .32, 1, (0, -.32, 0)))
    s = Part()
    for i in range(2):
        s.box(.492, .12, 1, (-.25 + i * .5, -.12, 0), skip='b')
    box.put('deck-stone', {**st_, 'stretch': 'xz', 'note': '石桥面 1×1 米'}, stone=s)
    box.put('edge-stone', {**st_, 'note': '仰天石：桥边挑出的石条，y=0 桥面、z=0 桥外沿'}, angle=30, stone=Part().sweep([(0, -.40), (.05, -.38), (.05, -.24), (.14, -.20), (.14, -.02), (.12, 0), (-.40, 0)], ends=True))
    n = 11
    v = Part()
    for i in range(n):
        a0, a1 = math.pi * (i + .02) / n, math.pi * (i + .98) / n
        q = lambda rr, a, z: (math.cos(a) * rr, math.sin(a) * rr, z)
        v.quad(q(1, a0, .06), q(1.16, a0, .06), q(1.16, a1, .06), q(1, a1, .06)).quad(q(1.16, a0, .06), q(1.16, a0, 0), q(1.16, a1, 0), q(1.16, a1, .06)).quad(q(1, a0, 0), q(1, a0, .06), q(1, a1, .06), q(1, a1, 0))
    box.put('arch-stone', {'stretch': 'xy', 'note': '石桥拱券脸，半径 1 按拱大小缩放，y=0 是起拱线，贴桥身侧面朝 +z'}, angle=30, stone=v)
    c = Part()
    base = [(-.55, .0), (.55, .0), (.55, .9), (0, 1.75), (-.55, .9)]
    for i, (y0, y1, k) in enumerate(((-1, -.12, 1.), (-.12, 0, 1.08))):
        ring = [(x * k, z * k) for x, z in base]
        for (x0, z0), (x1, z1) in list(zip(ring, ring[1:] + ring[:1]))[1:]:
            c.quad((x1, y0, z1), (x0, y0, z0), (x0, y1, z0), (x1, y1, z1))
        if i:
            c.face([(x, y1, z) for x, z in ring[::-1]], [(x, z) for x, z in ring[::-1]])
    box.put('cutwater', {'stretch': 'y', 'note': '分水尖：桥墩迎水一头，高 1，顶在 y=0，尖朝 +z'}, stone=c)
    return box


# ---------- 塔 ----------
def spire(kind, far=False):
    """塔刹，底 y=0，总高 3.2（和原来一样）。gold 覆钵、相轮、宝珠；brick 砖塔用小的；shi 十三天（喇嘛塔）。"""
    b = Part()
    n = 8 if far else 16
    if kind == 'gold':
        b.box(.95, .22, .95, skip='b').box(.72, .10, .72, (0, .22, 0), skip='b')
        b.lathe([(.44, .32), (.46, .42), (.40, .58), (.22, .70)], n)
        b.lathe([(.22, .70), (.36, .78), (.13, .80)], n)
        if far:
            return b.lathe([(.36, .84), (.18, 2.35), (.03, 2.4), (.03, 2.8), (.10, 2.95), (0, 3.2)], n)
        b.lathe([(.055, .78), (.045, 2.95)], 8)
        for i in range(9):
            r, y = .36 - i * .022, .90 + i * .155
            b.lathe([(r * .82, y), (r, y - .012), (r + .012, y + .025), (r, y + .062), (r * .82, y + .05), (r * .82, y)], n)
            for k in range(4):
                m = spin('y', k * math.pi / 2)
                b.box(.025, .03, r * .85, m @ np.array([0, y + .01, r * .42]), m, skip='tkf')
        for k in range(4):  # 水烟
            m = spin('y', k * math.pi / 2)
            b.slab([(0, 0), (.20, .03), (.28, .14), (.20, .22), (.22, .34), (.10, .30), (.06, .48), (0, .50)], .02, (0, 2.26, 0), m)
        for y, r in ((2.84, .085), (3.04, .105)):
            b.lathe([(.03, y - r), (r * .8, y - r * .6), (r, y), (r * .75, y + r * .6), (.02, y + r * 1.3)], 12)
        return b.lathe([(.05, 3.12), (0, 3.2)], 8)
    if kind == 'brick':
        prof = [(.55, 0), (.55, .16), (.42, .22), (.62, .36), (.66, .48), (.40, .56), (.44, .66), (.50, .92), (.40, 1.22), (.20, 1.38), (.30, 1.46), (.14, 1.52), (.24, 1.66), (.27, 1.84), (.16, 2.06), (.06, 2.2), (0, 2.45)]
        return b.lathe(prof[::3] + prof[-1:] if far else prof, n)
    prof = [(.62, 0)]
    for i in range(13):  # 十三天
        r = .62 - i * .030
        prof += [(r, .02 + i * .15), (r + .015, .06 + i * .15), (r, .12 + i * .15), (r - .05, .135 + i * .15)]
    prof += [(.10, 2.0)]
    return b.lathe([(.62, 0), (.20, 2.0)] if far else prof, n)


def canopy():
    """喇嘛塔的华盖和宝珠，接在十三天上面，底 y=0。"""
    b = Part().lathe([(.10, 0), (.72, .04), (.76, .10), (.70, .16), (.20, .24), (.12, .30), (.20, .42), (.24, .56), (.16, .74), (.05, .92), (0, 1.1)], 18)
    for k in range(12):
        a = k / 12 * 2 * math.pi
        b.box(.10, .20, .02, (math.sin(a) * .74, -.15, math.cos(a) * .74), spin('y', a), skip='tk')
    return b


def corbel(glaze=False):
    """砖塔叠涩檐一段：顺 x 1 米（可拉长、两头斜接由外面切），y=0 是墙顶、z=0 是墙面。三层每层 .22，中间夹菱角牙子。"""
    b = Part()
    out = [.30, .62, .94] if not glaze else [.20, .52, .84]
    prof = [(0, 0)]
    for i, o in enumerate(out):
        y = i * .22
        prof += [(o - .16, y), (o - .16, y + .11), (o, y + .11), (o, y + .22)]
    b.sweep(prof + [(-.2, .66)], ends=False)
    for i in range(2):
        for k in range(5):  # 菱角牙子：斜放的砖角
            z = out[i] - .16
            b.box(.13, .10, .13, (-.4 + k * .2, i * .22 + .005 + (.0 if i == 0 else 0), z), spin('y', math.pi / 4), skip='kltb')
    return b


def pingzuo():
    """平坐斗拱一朵：小的一斗三升挑一跳，高 .62，朝 +z。"""
    b = Part()
    dou(b, 0, 0, 0, .30, .18)
    arm(b, .82, .16, .15, (0, .16, 0), n=2)
    arm(b, .84, .17, .15, (0, .17, .06), SIDE, n=2)
    for s in (1, 0, -1):
        dou(b, s * .33, .32, 0, .19, .13)
    dou(b, 0, .34, .36, .19, .13)
    return b.box(.84, .15, .14, (0, .47, .36), skip='k')


def dagoba():
    """覆钵式白塔的身子，以覆钵半径 1 为准：折角须弥座两层、覆莲一圈、金刚圈三道、宽肩的覆钵，顶在 y=1.70。样子照元代传下来的北京妙应寺白塔。"""
    b = Part()
    # 亚字形（四角各折两折）的一圈，h 是半宽
    def ring(h):
        a, c = h * .80, h * .90
        q = [(a, h), (a, c), (c, c), (c, a), (h, a)]
        out = []
        for k in range(4):
            m = spin('y', k * math.pi / 2)
            for x, z in q:
                v = m @ np.array([x, 0, z])
                out.append((float(v[0]), float(v[2])))
        return out
    def band(prof):
        run = 0
        for (h0, y0), (h1, y1) in zip(prof, prof[1:]):
            lo, hi = ring(h0), ring(h1)
            l = math.hypot(h1 - h0, y1 - y0)
            for i in range(len(lo)):
                j = (i + 1) % len(lo)
                w = math.dist(lo[i], lo[j])
                b.face([(lo[i][0], y0, lo[i][1]), (lo[j][0], y0, lo[j][1]), (hi[j][0], y1, hi[j][1]), (hi[i][0], y1, hi[i][1])], [(0, run), (w, run), (w, run + l), (0, run + l)])
            run += l
        h, y = prof[-1]
        b.face([(x, y, z) for x, z in ring(h)], [(x, z) for x, z in ring(h)])
    for y, h in ((0, 1.26), (.30, 1.10)):  # 下枋、束腰、上枋
        band([(h, y), (h, y + .06), (h * .94, y + .085), (h * .90, y + .10), (h * .90, y + .19), (h * .94, y + .215), (h, y + .24), (h, y + .30)])
    b.lathe([(1.0, .60), (.98, .63), (.80, .66)], 32)
    for k in range(24):  # 覆莲瓣
        m = spin('y', k / 24 * 2 * math.pi)
        b.add(Part().lathe([(.12, 0), (.125, .04), (.09, .09), (0, .115)], 7, -math.pi / 2, math.pi / 2, sz=1.5), m, m @ np.array([0, .605, .84]))
    for i in range(3):
        r, y = .86 - i * .035, .70 + i * .042
        b.lathe([(r - .05, y), (r, y + .008), (r + .012, y + .021), (r, y + .034), (r - .05, y + .042)], 32)
    b.lathe([(.74, .82), (.80, .92), (.865, 1.08), (.90, 1.24), (.895, 1.36), (.84, 1.47), (.72, 1.56), (.55, 1.62), (.36, 1.655)], 32)
    h = .34
    band2 = [(h, 1.64), (h, 1.67), (h * .86, 1.685), (h * .86, 1.735), (h, 1.75), (h, 1.78)]  # 塔脖子上的小须弥座
    band(band2)
    return b


def niches():
    """砖塔的门窗：quan 圆券、gui 尖券（叠涩收成圭形）。宽 1、高 .62，厚 1（z 从 -.5 到 .5），填在方洞上半截；另带一道突出的券脸。"""
    out = {}
    for kind in ('quan', 'gui'):
        b = Part()
        if kind == 'quan':
            n = 10
            line = [(-math.cos(math.pi * i / n) * .5, math.sin(math.pi * i / n) * .5) for i in range(n + 1)]
        else:  # 一层层往里收的叠涩尖券
            line, steps = [(-.5, 0)], 5
            for i in range(steps):
                x, y = .5 - .42 * (i + 1) / steps, .56 * (i + .35) / steps
                line += [(-(.5 - .42 * i / steps), y), (-x, y)]
            line += [(-.08, .56)]
            line += [(-x, y) for x, y in reversed(line)]
        for (x0, y0), (x1, y1) in zip(line, line[1:]):
            if abs(x1 - x0) > 1e-6:
                for f in (1, -1):
                    q = [(x0, y0, f / 2), (x1, y1, f / 2), (x1, .62, f / 2), (x0, .62, f / 2)]
                    q = q if f > 0 else q[::-1]
                    b.face(q, [(a, c) for a, c, _ in q])
            l = math.hypot(x1 - x0, y1 - y0)
            b.face([(x0, y0, -.5), (x1, y1, -.5), (x1, y1, .5), (x0, y0, .5)], [(0, 0), (l, 0), (l, 1), (0, 1)])
        r = Part()  # 券脸：宽 .13、出 .05（厚按米，不跟着缩放）
        k = 1.26
        for (x0, y0), (x1, y1) in zip(line, line[1:]):
            a, c = (x0, y0), (x1, y1)
            A_, C_ = (x0 * k, y0 * 1.2 + (.0)), (x1 * k, y1 * 1.2)
            if kind == 'gui':
                A_, C_ = (x0 + (-.12 if x0 < 0 else .12), y0 + .1 * (y0 > 0)), (x1 + (-.12 if x1 < 0 else .12), y1 + .1 * (y1 > 0))
            r.quad((*a, .05), (*c, .05), (*C_, .05), (*A_, .05))
            r.quad((*A_, .05), (*C_, .05), (*C_, 0), (*A_, 0))
            r.quad((*a, 0), (*c, 0), (*c, .05), (*a, .05))
        out[kind] = (b, r)
    return out


def pilaster():
    """砖塔上隐出来的木构：倚柱（高 1，可拉高）和柱头栌斗。"""
    post = Part().box(.34, 1, .11, (0, 0, .045), skip='ktb', cut=.03)
    cap = Part().box(.40, .10, .20, (0, 0, .05), skip='kb', top=(1.3, 1.25)).box(.52, .12, .25, (0, .10, .05), skip='k')
    return post, cap


def glaze_dou():
    """琉璃斗拱一朵，顶在 y=.34，朝 +z：一斗三升，出一跳。"""
    b = Part().box(.20, .10, .22, (0, 0, .08), skip='kb', bottom=(.75, .8)).box(.62, .09, .10, (0, .10, .06), skip='k', bottom=(.7, 1)).box(.10, .09, .36, (0, .10, .16), skip='k', bottom=(1, .8))
    for x, z in ((-.25, .06), (.25, .06), (0, .29)):
        b.box(.15, .09, .15, (x, .19, z), skip='b', bottom=(.75, .75))
    return b.box(.66, .06, .12, (0, .28, .06), skip='k')


def spire_yongning():
    """永宁寺塔的刹，高 5.2：《洛阳伽蓝记》说刹上有金宝瓶，瓶下承露金盘十一重，四周垂金铎，刹高是塔身的九分之一。"""
    b = Part()
    n = 16
    b.box(1.3, .26, 1.3, skip='b').box(1.0, .12, 1.0, (0, .26, 0), skip='b').lathe([(.58, .38), (.60, .50), (.52, .70), (.28, .86), (.44, .95), (.16, .98)], n)
    b.lathe([(.07, .9), (.055, 4.3)], 8)
    for i in range(11):
        r, y = .60 - i * .034, 1.12 + i * .262
        b.lathe([(r * .3, y - .03), (r * .85, y), (r, y + .05), (r + .015, y + .075), (r * .85, y + .055), (.05, y + .03)], n)
        for k in range(8):  # 盘沿垂的小金铎
            m = spin('y', k * math.pi / 4 + i * .2)
            b.lathe([(.032, -.10), (.026, -.04), (0, 0)], 5, at=tuple(m @ np.array([0, y + .04, r])))
    b.lathe([(.05, 4.0), (.20, 4.05), (.30, 4.22), (.32, 4.40), (.24, 4.58), (.11, 4.68), (.10, 4.78), (.17, 4.84), (.10, 4.92), (.06, 5.05), (0, 5.2)], n)
    return b


def chain():
    """铁链一米，顺 x，一环平一环立。"""
    b = Part()
    for i in range(6):
        x = -.5 + (i + .5) / 6
        m = spin('x', (i % 2) * math.pi / 2)
        for s in (1, -1):
            b.box(.19, .022, .022, tuple(m @ np.array([0, -.011, s * .038]) + np.array([x, 0, 0])), m, skip='lr')
            b.box(.022, .022, .098, tuple(m @ np.array([s * .085, -.011, 0]) + np.array([x, 0, 0])), m, skip='fk')
    return b


def bell():
    """檐角风铎，挂点在原点，长 .42。"""
    b = Part().lathe([(.10, -.34), (.075, -.24), (.065, -.13), (.03, -.10), (0, -.09)], 8)
    b.box(.012, .11, .012, (0, -.10, 0), skip='tb').box(.012, .16, .012, (0, -.36, 0), skip='tb')
    return b.box(.07, .07, .008, (0, -.43, 0))


def tower():
    box = Box('tower', '塔')
    for tail, far in (('', False), ('~far', True)):
        box.put('spire-gold' + tail, {'note': '木塔塔刹，底 y=0、高 3.2，放在塔顶尖上'}, angle=45, gold=spire('gold', far))
        box.put('spire-brick' + tail, {'note': '砖塔塔刹，高 2.45'}, angle=45, ridge=spire('brick', far))
        box.put('spire-shisan' + tail, {'note': '喇嘛塔十三天，高 2.0；上面接 canopy'}, angle=45, white=spire('shi', far))
    box.put('canopy', {'note': '喇嘛塔华盖宝珠，高 1.1'}, angle=45, gold=canopy())
    box.put('corbel', {'stretch': 'x', 'note': '叠涩檐 1 米；n 边塔每边一段，x = 原x·(边长 + 2·z·tan(π/n))，转角就正好对上'}, angle=30, brick=corbel())
    box.put('corbel-glaze', {'stretch': 'x', 'note': '琉璃塔叠涩檐'}, angle=30, brick=corbel(True))
    box.put('pingzuo', {'repeat': 1.4, 'note': '平坐斗拱，y=0 放平座底下 .62 处'}, dou=pingzuo())
    box.put('dagoba', {'note': '覆钵式白塔的身子，覆钵半径 1，高 1.78；上面接 spire-shisan'}, angle=45, white=dagoba())
    for kind, (fill, face_) in niches().items():
        box.put(kind, {'stretch': 'xy', 'note': '方洞上头的券：宽 1、高 .62、厚 1；底放在起券的地方'}, angle=30, brick=fill)
        box.put(kind + '-face', {'stretch': 'xy', 'note': '券脸，同上，z=0 是墙面'}, angle=30, brick=face_)
    post, cap = pilaster()
    box.put('pilaster', {'stretch': 'y', 'note': '砖塔倚柱，高 1，z=0 是墙面'}, angle=30, brick=post)
    box.put('ludou', {'note': '倚柱柱头的栌斗，高 .22'}, angle=30, brick=cap)
    box.put('glaze-dou', {'repeat': .7, 'note': '琉璃斗拱，高 .34，顶上接叠涩檐'}, angle=30, brick=glaze_dou())
    box.put('spire-yongning', {'note': '永宁寺塔的刹：承露金盘十一重，上面金宝瓶，高 5.2'}, angle=45, gold=spire_yongning())
    box.put('chain', {'stretch': 'x', 'repeat': 1, 'note': '铁链一米，顺 x'}, angle=30, ridge=chain())
    box.put('bell', {'note': '风铎，挂在檐角'}, angle=45, gold=bell())
    return box
