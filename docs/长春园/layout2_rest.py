# 看点尽量站到正面去：算过站得住、前头没有墙和房子（layout2.py dry xun 会重新找一遍）
FRONT = {'纳景堂': (266, 115), '横碧轩': (283, 82), '延景楼': (368, 95), '占峰亭': (374.4, 92), '朗润斋': (-319, 721), '别有天': (-262, 719), '韵天琴': (-262, 725), '师善堂': (398.4, 640), '漱琼斋': (377, 640), '敦素堂': (279, 780), '冠霞阁': (280, 774.4), '明漪楼': (338.8, 773.4), '合翠轩': (348, 797), '清淑斋': (296, 86)}
views[:] = [(n, list(FRONT.get(n, a)), f) for n, a, f in views]
corners = mark_corner
label = lambda m: f"{m.get('name') or m['part']} {m['at']}"
heaps_ = {'狮林主山', '熙春洞', '云林山', '小亭山'}
THRU = {'门三', '佛殿五', '堂五', '堂三', '敞厅三', '敞厅五', '垂花门', '城关', '东宫门楼', '高台', '水榭', '虹桥石', '石曲桥', '水门', '方亭', '六角亭'} | heaps_
bad = set()
old_marks = [m for m in city['walk']['marks'] if m.get('at') and m['part'] not in ('海岳坛', '海岳栏', '海岳廊', '海岳坊', '海岳楼', '重檐亭')]
for m in old_marks: SIZE.setdefault(m['part'], (12, 9))
SIZE.update({'澹怀堂': (38.4, 18), '含经堂': (44.5, 18), '淳化轩': (36.4, 25.6), '大影壁': (34, 2)})
foot = [(m, P(corners(m))) for m in marks]; oldfoot = [(m, P(corners(m))) for m in old_marks]
hills0 = {h['name']: P(h['ring']) for h in plan['mounds']}
# 桥：新路过水的地方
bridges = []
def clip(p):
    g = L(p['line']).intersection(water); return [s for s in getattr(g, 'geoms', [g]) if s.length > .5]
OWN = [P(corners(m, .6)) for m in marks if m['part'] in ('虹桥石', '石曲桥', '船坞', '画舫')] + [B(219, 117, 225, 141)] 
for i, p in enumerate(paths):
    line = L(p['line'])
    for s in clip(p):
        if any(o.intersects(s) for o in OWN): continue
        a, b = s.coords[0], s.coords[-1]; gap = math.dist(a, b); x, z = (a[0]+b[0])/2, (a[1]+b[1])/2; ux, uz = (b[0]-a[0]) / gap, (b[1]-a[1]) / gap; long = gap + 9.6
        for e in (1, -1):
            q = D(x + ux * e * (long / 2 - .4), z + uz * e * (long / 2 - .4))
            if line.distance(q) > 1.1: print('!! 桥头不在路上', i, r1(q.x), r1(q.y), r1(line.distance(q)))
        bridges.append({'x': r2(x), 'z': r2(z), 'turn': round(-math.atan2(uz, ux), 4), 'length': r2(long), 'wide': 3.2, 'rise': 1.12, 'beam': True}); print('新木桥', bridges[-1])
allb = plan['bridges'] + bridges
deck = U([L([(b['x'] - math.cos(b['turn']) * b['length'] / 2, b['z'] + math.sin(b['turn']) * b['length'] / 2), (b['x'] + math.cos(b['turn']) * b['length'] / 2, b['z'] - math.sin(b['turn']) * b['length'] / 2)]).buffer(b['wide'] / 2 + 1.4) for b in allb] + OWN)
newh = {h['name']: P(h['ring']) for h in mounds}
SEA = {'石曲桥', '水榭', '虹桥石', '水门', '船坞', '画舫', '映清斋'}
for i, (m, g) in enumerate(foot):
    if m['part'] not in SEA and g.intersection(water).area > .3: bad.add(f'压水 {label(m)} {r1(g.intersection(water).area)}')
    for n, h in hills0.items():
        if g.intersection(h).area > 1.5: bad.add(f'压山 {label(m)} {n} {r1(g.intersection(h).area)}')
    for n, h in newh.items():
        if not m.get('up') and g.intersection(h).area > 1.5: bad.add(f'压新山 {label(m)} {n} {r1(g.intersection(h).area)}')
    for o, k in foot[:i] + oldfoot:
        if o['at'] == m['at'] or (o.get('up') or m.get('up')) and g.intersection(k).area > .95 * min(g.area, k.area): continue
        if g.intersection(k).area > .6: bad.add(f'相撞 {label(m)} {label(o)} {r1(g.intersection(k).area)}')
HILLPATH = [L(c['line']) for c in climbs]
for i, p in enumerate(paths):
    g = L(p['line']).buffer(p['wide'] / 2 - .1); w = g.intersection(water).difference(deck)
    if w.area > .4: c = w.centroid; bad.add(f'新路{i} 下水 {r1(c.x)},{r1(c.y)} {r1(w.area)}')
    for m, k in foot + oldfoot:
        if m['part'] not in THRU and m['part'] in SIZE and m['part'] != '长春桥' and g.intersection(k).area > .8: c = g.intersection(k).centroid; bad.add(f'新路{i} 压房 {label(m)} {r1(c.x)},{r1(c.y)}')
    for n, h in {**hills0, **newh}.items():
        if L(p['line']).intersection(h.buffer(-1)).length > .5: c = L(p['line']).intersection(h).centroid; bad.add(f'新路{i} 上山 {n} {r1(c.x)},{r1(c.y)}')
    for r in runs + plan['runs']:
        x = L(p['line']).buffer(.8).intersection(L(r['line']))
        if r['part'] == '藤架' or x.is_empty or any(x.distance(D(q)) < 1.6 for q in r.get('gates', [])): continue
        c = x.centroid; bad.add(f"新路{i} 撞 {r['part']} {r['line'][0]} 在 {r1(c.x)},{r1(c.y)}")
for i, p in enumerate(plan['paths']):  # 老路和新房
    g = L(p['line']).buffer(p['wide'] / 2 - .1)
    for m, k in foot:
        if m['part'] not in THRU and g.intersection(k).area > .8: c = g.intersection(k).centroid; bad.add(f'老路{i} 压房 {label(m)} {r1(c.x)},{r1(c.y)}')
    for r in runs:
        x = L(p['line']).buffer(.8).intersection(L(r['line']))
        if not x.is_empty and not any(x.distance(D(q)) < 1.6 for q in r.get('gates', [])): c = x.centroid; bad.add(f"老路{i} 撞 {r['part']} {r['line'][0]} 在 {r1(c.x)},{r1(c.y)}")
    for n, h in newh.items():
        if g.intersection(h).area > 1: bad.add(f'老路{i} 上新山 {n}')
    if g.intersection(U([P(r) for r in [n['ring'] for n in plan['net'][len(lake0):]]])).area > 1 : bad.add(f'老路{i} 下新水')
for r in runs:
    g = L(r['line']).buffer({'游廊': 1.5, '藤架': 1.6}.get(r['part'], .3))
    if g.intersection(water).area > .3: c = g.intersection(water).centroid; bad.add(f"{r['part']} {r['line'][0]} 下水 {r1(c.x)},{r1(c.y)}")
    for m, k in foot:
        if m['part'] not in ('垂花门', '门三', '城关', '水门') and g.intersection(k).area > .9: c = g.intersection(k).centroid; bad.add(f"{r['part']} {r['line'][0]} 压房 {label(m)} {r1(c.x)},{r1(c.y)}")
    for n, h in {**hills0, **newh}.items():
        if g.intersection(h).area > .8: c = g.intersection(h).centroid; bad.add(f"{r['part']} {r['line'][0]} 上山 {n} {r1(c.x)},{r1(c.y)}")
for x, z, k, s in yard:
    for m, g in foot:
        if g.distance(D(x, z)) < (1.4 if s >= .9 else .8): bad.add(f'院树 {x},{z} 挨房 {label(m)}')
    if water.distance(D(x, z)) < .6: bad.add(f'院树 {x},{z} 挨水')
    for p in paths:
        if L(p['line']).distance(D(x, z)) < p['wide'] / 2 + .4: bad.add(f'院树 {x},{z} 挨路')
for k, x, z, t, s in rocks:
    if water.distance(D(x, z)) < .2: bad.add(f'石头下水 {k} {x},{z}')
    for p in paths:
        if L(p['line']).distance(D(x, z)) < p['wide'] / 2 + .8 * s: bad.add(f'石头挡路 {k} {x},{z}')
    for m, g in foot:
        if m['part'] not in heaps_ and not m.get('up') and g.distance(D(x, z)) < .3: bad.add(f'石头压房 {k} {x},{z} {label(m)}')
# 看点：站处在不在地上、视线撞不撞
ground = U([water.difference(deck)] + [g for m, g in foot + oldfoot if m['part'] not in ('高台',)] + [L(r['line']).buffer(.6 if r['part'] == '院墙' else 1.6) for r in runs + plan['runs']])
import sys as _s
if 'xun' in _s.argv:  # 找更正的看点：离正面偏多少度、多远，站得住、前头没东西
    stones = [D(q[1], q[2]).buffer(.9 * q[4]) for q in rocks]; tre = [D(t[0], t[1]).buffer(1.2) for t in yard]
    for n in ('纳景堂', '横碧轩', '延景楼', '朗润斋', '菱香沜', '别有天', '韵天琴', '委宛藏', '漱琼斋', '师善堂', '敦素堂', '冠霞阁', '明漪楼', '挹泉榭', '合翠轩', '映清斋', '鉴园', '狮子林水门', '清淑斋'):
        m, g = next((m, k) for m, k in foot if m.get('name') == n); f = m['at']; got = []
        for far in (10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 22):
            for off in range(-40, 41, 5):
                t = m.get('turn', 0) + math.radians(off); a = (f[0] + math.sin(t) * far, f[1] + math.cos(t) * far); see = L([a, f]).difference(g)
                if ground.buffer(.7).contains(D(a)) or any(see.intersects(q) or q.distance(D(a)) < .5 for q in stones + tre): continue
                if any(k is not g and m2['part'] not in heaps_ | {'高台'} and see.buffer(1).intersects(k) for m2, k in foot + oldfoot) or any(see.intersects(L(r['line'])) for r in runs + plan['runs']): continue
                got.append((abs(off) + abs(far - (17 if g.area > 150 else 14)) * 3, off, far, round(a[0], 1), round(a[1], 1)))
        print('寻', n, m['part'], sorted(got)[:3])
for n, a, f in views:
    if ground.contains(D(a)): bad.add(f'看点站不住 {n} {a}')
    aim = next((k for m, k in foot if m.get('name') == n), D(f))
    for m, k in foot + oldfoot:
        if m.get('name') == n or m['part'] in heaps_ | {'高台', '画舫', '虹桥石', '石曲桥'} and k.distance(D(f)) < 3 or D(f).within(k.buffer(1)) : continue
        x = L([a, f]).difference(aim).intersection(k)
        if x.length > .4: bad.add(f'看 {n} 被挡 {label(m)}')
    for r in runs + plan['runs']:
        x = L([a, f]).difference(aim.buffer(.8) if hasattr(aim, 'exterior') else aim).intersection(L(r['line']))
        if r['part'] != '藤架' and not x.is_empty and not any(x.distance(D(q)) < 1.7 for q in r.get('gates', [])): bad.add(f"看 {n} 隔 {r['part']} {r['line'][0]}")
for b in sorted(bad): print('!!', b)

# ---------- 合到一起 ----------
old_b = json.load(open(HERE + '二/base-plan.json', encoding='utf8'))['bridges']  # 第一批自己的桥不再让一遍，免得削掉旁边的旧荷塘、旧树
newdeck = U([L([(b['x'] - math.cos(b['turn']) * b['length'] / 2, b['z'] + math.sin(b['turn']) * b['length'] / 2), (b['x'] + math.cos(b['turn']) * b['length'] / 2, b['z'] - math.sin(b['turn']) * b['length'] / 2)]).buffer(b['wide'] / 2 + 1.4) for b in allb if b not in old_b] + OWN)
taken = U([P(corners(m, 1.6)) for m in marks] + [L(r['line']).buffer({'游廊': 2.4, '藤架': 2.4}.get(r['part'], 1.6)) for r in runs] + [L(p['line']).buffer(p['wide'] / 2 + .9) for p in paths + [P1[-1]]] + [L(c['line']).buffer(1.6) for c in climbs] + [B(*c).buffer(.8) for c in courts] + [D(q[1], q[2]).buffer(1.7) for q in rocks] + [D(q[0], q[1]).buffer(2.4) for q in yard] + [D(296, 688).buffer(6), newdeck.buffer(1.5)] + [P(g).buffer(.5) for g in groves] + [h.buffer(.5) for h in newh.values()] + [B(441, 396, 486, 468), L([(438, 420), (438, 444)]).buffer(4)])
wetnew = water.difference(wet0.buffer(.2)).buffer(.8)
def crown(v):
    d = math.dist(v[1], v[2]); g = L([v[1], v[2]]); return g.buffer(2.6).union(D(v[1]).buffer(4))
sight = U([crown(v) for v in views]); gone = U([taken, wetnew, sight]); shapely.prepare(gone); clear = U([taken, wetnew]); shapely.prepare(clear)
oy = {(x, z) for x, z, _ in plan['pits']}
n0 = {k: len(plan[k]) for k in ('trees', 'shrubs', 'willows', 'rocks')}
# 园里墙内的旧野树要疏一些：第一批是当荒地种的
inner = U([P(bx(-251, 58, -122, 122)), P(bx(249, 50, 393, 121)), P(bx(-354, 706, -222, 737)), P([(218, 751), (424, 751), (424, 822), (300, 814), (218, 805)])]); shapely.prepare(inner)
plan['trees'] = [t for t in plan['trees'] if (t[0], t[1]) in oy or not (gone.contains(D(t[:2]).buffer(1.)) or gone.distance(D(t[:2])) < 1. or inner.contains(D(t[:2])) and rnd(t[0], t[1], 6) < .45)]
plan['shrubs'] = [t for t in plan['shrubs'] if not gone.contains(D(t[:2]))]
plan['willows'] = [t for t in plan['willows'] if gone.distance(D(t[:2])) > .8]
plan['rocks'] = [t for t in plan['rocks'] if clear.distance(D(t[1:3])) > .1]
# 新地方自己的灌木、岸石
free = P([(-441, 57), (438, 49), (438, 828), (-441, 738)]).difference(U([gone, water.buffer(.3)] + [P(k[1].buffer(1).exterior) for k in oldfoot] + [L(p['line']).buffer(2) for p in P1])); shapely.prepare(free)
for r_, seed in ((POND_L, 1), (POND_X, 2), (P(POND_R.exterior), 3), (ISLE_R, 4)):
    e = r_.exterior; q = 1.2
    while q < e.length:
        a = e.interpolate(q); c = r_.centroid; d = math.dist((a.x, a.y), (c.x, c.y)) or 1; o = (-.5 if seed == 4 else .55); x, z = a.x + (a.x - c.x) / d * o, a.y + (a.y - c.y) / d * o; lucky = rnd(x, z, seed)
        if lucky < .55 and not water.contains(D(x, z)) and U([U([L(p['line']).buffer(p['wide'] / 2 + .6) for p in paths]), U([g for m, g in foot if m['part'] not in heaps_])]).distance(D(x, z)) > .3: rock(('太湖卧', '太湖墩', '太湖敦')[int(lucky / .55 * 2.99)], x, z, math.atan2(-(a.y - c.y), a.x - c.x) + 1.57, .45 + .35 * rnd(z, x))
        q += 1.5 + 1.6 * rnd(q, seed)
shrubs = []
for i in range(1500):
    zone_ = (bx(-251, 58, -122, 122), bx(-112, 58, 130, 122), bx(130, 60, 249, 122), bx(249, 50, 393, 121), bx(-354, 706, -222, 737), bx(218, 751, 424, 814), bx(226, 586, 330, 632), bx(384, 628, 420, 705))[i % 8]
    (x0, z0), _, (x1, z1), _ = zone_; x, z = x0 + rnd(i, 3.1, 1) * (x1 - x0), z0 + rnd(i, 7.7, 2) * (z1 - z0)
    if rnd(x, z, 3) < .5 and free.contains(D(x, z).buffer(.6)): shrubs.append([r1(x), r1(z), r2(.55 + rnd(x, z) * .5)])
print('去掉', {k: n0[k] - len(plan[k]) for k in n0}, '新灌木', len(shrubs), '新石', len(rocks))
plan['trees'] = [[x, z, k, s] for x, z, k, s in yard] + plan['trees']; plan['shrubs'] += shrubs; plan['rocks'] += rocks
plan['pits'] += []
pond_no = U([wetnew.buffer(1), newdeck.buffer(3), D(-296, 686).buffer(9)] + [D(v[1]).buffer(3) for v in views] + [P(corners(m, 3)) for m in marks if m['part'] in SEA])
new_ponds = []
for ring in plan['ponds']:
    g = P(ring).buffer(0)
    if g.intersection(pond_no).area < .5: new_ponds.append(ring); continue
    g = g.difference(pond_no).buffer(-.4).buffer(.4); new_ponds += [ring_(a, .4) for a in getattr(g, 'geoms', [g]) if a.area > 30]
plan['ponds'] = new_ponds + [ring_(P(bx(324, 92, 332, 103)).buffer(-1).buffer(1)), ring_(P(bx(-316, 713, -309, 718)).buffer(-1).buffer(1)), ring_(P(smooth([(290, 772), (302, 769), (304, 776), (292, 782)], 1))), ring_(P(smooth([(324, 773), (336, 773), (337, 782), (327, 780)], 1)))]
plan['paths'] = P1 + paths; plan['runs'] += runs; plan['courts'] += courts; plan['spots'] += spots; plan['mounds'] += [{'name': h['name'], 'ring': [[r1(a), r1(b)] for a, b in h['ring']], 'high': h['high']} for h in mounds]
plan['pads'] = pads; plan['climbs'] = climbs; plan['bridges'] = allb; plan['sights'] += [[a, f] for _, a, f in views]
plan['groves'] += [{'kind': 'bamboo', 'ring': [list(map(r1, q)) for q in g], 'room': 8} for g in groves]
plan['hub'] = [q for q in plan['hub']]; k = plan['hub'].index([438, 49]); plan['hub'][k + 1:k + 1] = [[438, 398], [482, 398], [482, 466], [438, 466]]
shore = water.boundary
for px, pz in [(-296, 688)]:
    for q in (i * 1.7 for i in range(int(shore.length / 1.7))):
        a, b = shore.interpolate(q), shore.interpolate(q + .8)
        if not 6.5 < math.dist((a.x, a.y), (px, pz)) < 20: continue
        w_ = math.atan2(b.y - a.y, b.x - a.x); n = (-math.sin(w_), math.cos(w_)); s = 1 if water.contains(D(a.x + n[0], a.y + n[1])) else -1; c = (a.x + 2 * n[0] * s, a.y + 2 * n[1] * s); plan['quays'].append({'line': [[r2(c[0]), r2(c[1])], [r2(c[0] + n[1]), r2(c[1] - n[0])]], 'half': 2})

# ---------- 城市数据 ----------
def zone(kind, name, text, poly=None, label=None, **more):
    z = {'kind': kind, 'name': name, 'from': 0, 'text': text, 'poly': poly, 'rough': True}
    if label: z['label'] = label
    z.update(more); return z
Z = city['zones']; at0 = next(i for i, z in enumerate(Z) if z['name'] == '法慧寺和宝相寺'); Z = [z for z in Z if z['name'] not in ('法慧寺和宝相寺', '泽兰堂', '狮子林', '茜园', '如园', '映清斋', '鉴园')]
Z[at0:at0] = [
    zone('garden', '法慧寺和宝相寺', f'北岸西头的两座佛寺。法慧寺门朝西，西院有一座多色琉璃塔；宝相寺在东边，大殿立在高台上。次序见{K83}，尺寸是推测。', bx(-251, 62, -122, 122), [-190, 98]),
    zone('garden', '泽兰堂一带', f'过了城关往东：翠交轩、爱山楼、泽兰堂、平畴交远风、转湘帆一路排开，都朝南看湖。次序见{K83}，位置多是示意。', bx(-113, 66, 140, 116), [-4, 90]),
    zone('garden', '丛芳榭和琴清斋', f'狮子林西边临湖的一处：水里一座榭，岸上一座书斋。次序见{K83}，样子是推测。', bx(206, 88, 246, 141), [222, 110]),
    zone('garden', '狮子林', f'仿苏州狮子林做的一处，1772年建成，以假山出名。十六景的名字都见{K83}；虹桥的位置有据，别处的摆法是示意。', bx(249, 50, 393, 121), [320, 92]),
    zone('garden', '茜园', f'思永斋南岸的小园，1752年建成，有杭州运来的石头「青莲朵」。前半园的次序见{K83}，后半园的位置是示意。', bx(-354, 706, -222, 737), [-290, 720]),
    zone('garden', '如园', f'东南角的园中园，1767年仿南京瞻园建成，1811年大修过。1790年的样子没有图，名字有据，摆法多是示意。', [[218, 751], [424, 751], [424, 821], [300, 813], [218, 804]], [320, 780]),
    zone('garden', '映清斋', f'东湖南岸的一处，1766年建成，三面土山围着，东边临水。名字见{K83}，九间书斋的位置照今人研究，别处是示意。', bx(226, 576, 337, 636), [296, 608]),
    zone('garden', '鉴园', f'东墙边临湖的小园，1767年建成，仿扬州趣园。敞厅五间朝西，见{K83}；后头有全园唯一的船坞。', bx(372, 628, 420, 708), [396, 664])]
Z += [zone('hill', '土山', '挖湖的土堆成的小山，把一处处院子隔开。含经堂四面的几座照样式雷图描，别处是示意；高低都是推测。', [[r1(a), r1(b)] for a, b in h['ring']], None, quiet=True, mute=True, height=.4) for h in mounds]
Z += [zone('hill', '太湖石假山', '用太湖石堆的假山。狮子林的假山有据，石头怎么摆、多高是示意。', [[r1(a), r1(b)] for a, b in corners(m)], None, quiet=True, mute=True, height=.4) for m in marks if m['part'] in heaps_]
city['zones'] = Z
for m in marks: m.pop('_')
old.pop('_keep')
WK = city['walk']; tail = [m for m in WK['marks'] if m['part'] == '长春桥']; WK['marks'] = [m for m in WK['marks'] if m['part'] != '长春桥'] + marks + tail
STILL = {'狮子林假山', '占峰亭', '观云榭', '琉璃塔', '大圆镜殿'}
WK['views'] += [{'name': n, 'from': 0, 'at': [r1(a[0]), r1(a[1])], 'face': [r1(f[0]), r1(f[1])], **({'still': True} if n in STILL else {})} for n, a, f in views]
city['lead'] = '圆明园东边的园子，西洋楼就在它北头。湖水当中几座大岛，正中是含经堂；北岸有佛寺、琉璃塔和狮子林的大假山，南边有茜园和如园。'
city['steps'][0]['text'] = city['steps'][0]['text']
def swap(what, **more): next(s for s in city['sizes'] if s['what'] == what).update(more)
k = next(i for i, s in enumerate(city['sizes']) if s['what'] == '长春桥')
city['sizes'][k:k] = [{'what': '法慧寺琉璃塔', 'value': '总高约23.6米；下层方、中层八角、上层圆，七层檐', 'basis': '文献'}, {'what': '狮子林', 'value': '占地约1.5公顷，1828年记房83间、廊69间、亭5座；这里没有做全', 'basis': '文献'}, {'what': '青莲朵', 'value': '长2.28米，高1.45米，厚1.23米', 'basis': '实测'}, {'what': '如园', 'value': '1790年的摆法没有图；今天看得见的遗址多是1811年大修后的', 'basis': '推测'}]
swap('土山多高', value='2到6米，狮子林假山4.6米，都没有查到实测')
city['note'] = city['note'].replace('示意的：', '法慧寺琉璃塔的高低照旧资料、宽窄照老照片量，别的寺庙、狮子林、茜园、如园这些只有房子的名字、先后和少数间数有据，尺寸和准确位置是推测或示意。示意的：')
city['source'] = city['source'].replace('；湖和岛的位置', '；御制诗注和人大清史所刊《乾隆皇帝与狮子林》；查尔德等人拍的琉璃塔老照片；今人对如园、映清斋、茜园遗址的研究；湖和岛的位置')
flat = lambda m: re.sub(r'\s+', '', m[0]).replace(',', ', ')
for z in Z:
    if not 15 <= len(z['text']) <= 80: print('字数', z['name'], len(z['text']))
for m in WK['marks']:
    if m.get('text') and len(m['text']) > 90: print('长', m['name'], len(m['text']))
names = [m['name'] for m in marks if m.get('name')]; have = [v[0] for v in views]; print('缺看点', set(names) - set(have), '多看点', set(have) - set(names), '房子', len(marks), '看点', len(have), '重名', [n for n in have if n in {v['name'] for v in WK['views'][:-len(have)]}])
if 'dry' not in sys.argv:
    open(REPO + 'src/cities/长春园.json', 'w', encoding='utf-8', newline='\n').write(re.sub(r'\[[\s\d.,\-\[\]]*\]', flat, json.dumps(city, ensure_ascii=False, indent=1)))
    json.dump(plan, open(REPO + 'src/lib/timeline/walk-changchun-plan.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))

# ---------- 小样 ----------
from PIL import Image, ImageDraw, ImageFont
font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 22)
def draw(name, x0, z0, x1, z1, K=8):
    X = lambda p: ((p[0]-x0)*K, (p[1]-z0)*K); im = Image.new('RGB', (int((x1-x0)*K), int((z1-z0)*K)), (150, 170, 110)); d = ImageDraw.Draw(im)
    for n in plan['net']:
        d.polygon([X(p) for p in n['ring']], fill=(110, 150, 180))
        for h in n['holes']: d.polygon([X(p) for p in h], fill=(150, 170, 110))
    for p in plan['ponds']: d.polygon([X(q) for q in p], fill=(70, 130, 80))
    for c in plan['courts']: d.rectangle([X(c[:2]), X(c[2:])], fill=(190, 185, 175))
    for h in plan['mounds']: d.polygon([X(p) for p in h['ring']], fill=(100, 130, 70))
    for g in plan['groves']: d.polygon([X(p) for p in g['ring']], fill=(60, 150, 90))
    for p in plan['paths']: d.line([X(q) for q in p['line']], fill=(225, 210, 165), width=max(2, int(p['wide']*K)), joint='curve')
    for c in plan['climbs']: d.line([X(q) for q in c['line']], fill=(240, 160, 60), width=int(c['wide']*K))
    for b in plan['bridges']:
        c, s = math.cos(b['turn']), math.sin(b['turn']); h = b['length']/2; d.line([X((b['x']-c*h, b['z']+s*h)), X((b['x']+c*h, b['z']-s*h))], fill=(200, 40, 30), width=int(b['wide']*K))
    for r in plan['runs']: d.line([X(q) for q in r['line']], fill={'院墙': (255, 255, 255), '游廊': (150, 40, 30)}.get(r['part'], (230, 90, 140)), width=int({'游廊': 2.9, '藤架': 3}.get(r['part'], .6)*K))
    for m in WK['marks']:
        if m.get('at') and m['part'] in SIZE: q = corners(m); d.polygon([X(p) for p in q], outline=(20, 20, 20), fill=(120, 125, 120) if m['part'] in heaps_ | {'高台'} else (80, 80, 90)); f_ = X((m['at'][0] + math.sin(m.get('turn', 0)) * 3, m['at'][1] + math.cos(m.get('turn', 0)) * 3)); d.line([X(m['at']), f_], fill=(255, 220, 0), width=3)
    for q in plan['trees']: x, y = X(q[:2]); d.ellipse([x-9, y-9, x+9, y+9], fill=(30, 90, 40))
    for q in plan['willows']: x, y = X(q[:2]); d.ellipse([x-9, y-9, x+9, y+9], fill=(90, 160, 60))
    for q in plan['rocks']: x, y = X(q[1:3]); d.ellipse([x-6, y-6, x+6, y+6], fill=(60, 80, 90))
    for _, a, b in views: d.line([X(a), X(b)], fill=(255, 0, 0), width=2); d.ellipse([X(a)[0]-5, X(a)[1]-5, X(a)[0]+5, X(a)[1]+5], fill=(255, 0, 0))
    for m in marks:
        if m.get('name'): d.text(X((m['at'][0] - 3, m['at'][1] - 1)), m['name'], font=font, fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0))
    im.save(HERE + f'二/{name}.png')
draw('p1', -255, 50, -100, 150); draw('p2', -120, 55, 145, 145, 6); draw('p3', 200, 45, 410, 145, 7); draw('p4', -404, 680, -212, 742, 7); draw('p5', 210, 740, 430, 830, 7); draw('p6', 220, 570, 440, 715, 6); draw('p7', 400, 390, 500, 475, 7)
