# 路、墙、铺地、查相撞、花木、写文件。接着 layout_yihe.py 跑。
def run(part, *pts, gates=(), **k): runs.append({'part': part, 'line': [[r2(a), r2(b)] for a, b in pts], 'gates': [[r2(a), r2(b)] for a, b in gates], **k})
# 爬山廊：从排云殿两旁顺着石台边上爬到佛香阁
for s in (1, -1):
    line = [(s * 34.6, 60, G3), (s * 34.6, 36.6, G4), (s * 34.6, 32.6, G4), (s * 34.6, -1, G5 - .6)]; TRAILS.append({'line': [list(p) for p in line], 'wide': 3.}); run('爬山廊', *[p[:2] for p in line])
# 红墙：排云门两边、众香界两翼
for s in (1, -1):
    run('红墙', (s * 10.6, 147), (s * 37.4, 147)); run('红墙', (s * 37.4, 147), (s * 37.4, 60)); run('红墙', (2 + s * 8, -32), (2 + s * 26, -36))
wall = lambda *p, g=(): run('院墙', *p, gates=g)
wall((341.6, 121), (341.6, 38), (405, 38)); wall((405, 121), (405, 38)); wall((341.6, 121), (361.8, 121)); wall((383.2, 121), (405, 121))   # 乐寿堂
wall((411, 107), (411, 146), (456.6, 146), (456.6, 107)); wall((411, 107), (423, 107)); wall((444.4, 107), (456.6, 107))                    # 宜芸馆
wall((460, 137.6), (460, 38), (513.6, 38), (513.6, 137.6)); wall((460, 137.6), (480.6, 137.6)); wall((492.2, 137.6), (513.6, 137.6))  # 德和园
wall((464, 148), (589.5, 148), (589.5, 178.4)); wall((589.5, 196.2), (589.5, 232), (464, 232), (464, 148))        # 仁寿殿
wall((652, 199.8), (652, 340)); wall((652, 174.2), (652, 40), (668, 12), (762, 0), (764, -196), (706, -222), (622, -262), (560, -262), (484, -286), (330, -326), (240, -352), (160, -374), (46, -357)); wall((21, -357), (-60, -361), (-130, -369), (-250, -346), (-346, -326), (-382, -262), (-430, -246))
for line in WALLS3: wall(*line)                                                             # 东墙
for x0, x1, g in ((41.6, 78.4, 59.6), (-81.6, -43.4, -62.6)): run('院墙', (x0, 140), (x0, 72), (x1, 72), *(((x1, 130), (64, 140)) if x0 > 0 else ((x1, 140),)), (x0, 140))      # 介寿堂、清华轩

# 园墙圈：前山照第一批，湖这边是水岸往外四十来米（示意）；东堤的墙顺着这一圈一直砌到绣漪桥
NORTH = Polygon([(-560, -260), (-430, -246), (-382, -262), (-346, -326), (-250, -346), (-130, -369), (-60, -361), (21, -357), (46, -357), (160, -374), (240, -352), (330, -326), (484, -286), (560, -262), (622, -262), (706, -222), (764, -196), (762, 0), (668, 12), (655, 40), (655, 345), (560, 440), (300, 600), (-600, 600), (-640, 300), (-620, 0)])
hub = U([NORTH, B(530, 400, 604, 476), B(-820, 170, -600, 440)] + [Polygon(o.exterior).buffer(44).difference(B(-470, -500, 900, -110)) for o, _ in LAKES[:3]]).buffer(20).buffer(-20).simplify(3); HUB = [(r1(a), r1(b)) for a, b in Polygon(hub.exterior).exterior.coords[:-1]]
if not hub.contains(D(650, 338)): print('!! 圈不对')
k0, k1 = (min(range(len(HUB)), key=lambda i: math.dist(HUB[i], q)) for q in ((652, 400), (400, 1990))); ring__ = HUB[k0:k1 + 1] if k0 < k1 else HUB[k1:k0 + 1][::-1]; wall((652, 340), *([p for p in ring__ if p[0] < 651 and p[1] > 345] if ERA else [(490.8, 334)]))  # 清漪园的墙只砌到文昌阁，往南、往西都没有
# 平地上的路
path([(664, 187), (686, 187)], 5); path([(703, 187), (766, 187)], 5); path([(684, 187), (684, 170), (704, 170), (704, 187)], 3); path([(636, 187), (603, 187)], 5); path([(576, 187), (536, 187)], 5); path([(618, 172), (618, 203)], 3)
path([(536, 187), (536, 206), (514, 211.6), (480, 211.6), (472, 200), (466, 192)], 2.6); path([(536, 187), (536, 172), (512, 170), (478, 168), (466, 160)], 2.6)
path([(462, 160), (440, 158.6), (436, 154)], 2.4); path([(462, 160), (461.8, 147)], 2.); path([(441, 206), (441, 186)], 2.6); path([(436, 146), (436, 123)], 2.4)
path([(446, 218), (408, 214), (405.6, 190), (406, 150), (406, 124), (396, 122.6), (384, 124.6), (372, 126)], 2.4); path([(446, 218), (470, 224), (484, 246), (486, 300)], 3)  # 湖边
path([(394, 106), (408, 104), (412, 99), (446, 97), (456, 86.4), (532, 86.4), (560, 120), (598, 146), (604, 176)], 2.2)
path([(372, 108), (372, 92)], 2.6); path([(334, 98), (326, 101), (324, 104.6)], 2.4)
path([(372, 126), (356, 123), (338, 122), (333, 106), (330, 104.6)], 2.2)
SHORE = [(330, 104.6), (254, 105.4), (196, 106), (138, 109.6), (106, 122), (84, 142), (52, 163), (30, 171), (0, 176), (-34, 171), (-74, 163), (-122, 128.6), (-150, 123.6), (-192, 125.4), (-260, 128.4), (-318, 131)]
path(SHORE, 2.8); path([(2, -30.6), (3.7, -38)], 7.4); path([(-10, -36.4), (16.4, -36.4)], 5.4); path([(677, 187), (657, 187)], 20); path([(0, 176), (0, 158)], 4.4); path([(0, 140), (0, 133)], 4.); path([(0, 117), (0, 113.6)], 4.); path([(0, 103), (0, 92)], 4.)
path([(-318, 131), (-341, 130), (-345, 118), (-345, 66), (-330, 62)], 2.4)
path([(100, 104), (100, 111), (96, 130)], 2.2); path([(218, 92), (216, 107)], 2.2); path([(326, 34), (322, 60), (326, 101)], 2.2); path([(485, 34), (456, 34), (455, 86)], 2.2); path([(540, 34), (560, 60), (560, 120)], 2.2)
path([(-154, 104), (-158, 123.4)], 2.2); path([(-265, 98), (-265, 128)], 2.4); path([(-330, 62), (-300, 47), (-230, 47), (-226, 90), (-228, 127)], 2.)
path([(59.6, 139), (59.6, 152)], 2.); path([(-62.6, 139), (-62.6, 158)], 2.)
courts = [[103.4, 883.4, 132.4, 895.6], [104.6, 870.4, 131.4, 878.6], [-35.6, 113.4, 35.6, 145], [-37, 81, 37, 103], [-26, 21, 26, 34], [-22, -26.4, 22, -18.8], [36.4, -14, 59.6, 6], [-81, -7.6, -53, 19], [-12, -39.6, 20, -34],
          [346, 88, 396, 114], [424, 122, 445, 143.6], [427, 180, 452, 206], [508, 166.6, 588, 211], [597, 172, 640, 203], [468.4, 82, 504.4, 94], [470, 126, 502, 133.4], [664, 172, 686, 202], [-279, 66, -249, 84.4], [-20, 157, 20, 170], [50, 86, 69, 95], [51, 107, 68, 138], [-72, 88, -53, 104], [-72, 106, -53, 138], [360, 53, 384, 67]]

lake_paths(); back_paths()
if ERA == 0: old_paths()
# 路穿过长廊、院墙的地方自动开口
for r in runs:
    if r['part'] not in ('长廊', '院墙', '红墙'): continue
    got = []
    for p in paths + climbs:
        q = L(p['line']).intersection(L(r['line']))
        for c in getattr(q, 'geoms', [q]):
            if not c.is_empty: got.append([r2(c.centroid.x), r2(c.centroid.y)])
    r['gates'] = got + [g for g in r['gates'] if all(math.dist(g, c) > 12 for c in got)]
    if r['part'] == '长廊':  # 急拐弯的地方两边都不设坐凳栏杆，不然拐不过去
        for a, b, c in zip(r['line'], r['line'][1:], r['line'][2:]):
            u, v = math.atan2(b[1] - a[1], b[0] - a[0]), math.atan2(c[1] - b[1], c[0] - b[0])
            if abs((v - u + math.pi) % (2 * math.pi) - math.pi) > .6:
                corner = [[r2(b[0] + (q[0] - b[0]) * 2.7 / math.dist(q, b)), r2(b[1] + (q[1] - b[1]) * 2.7 / math.dist(q, b))] for q in (a, c)]
                r['gates'] = [g for g in r['gates'] if all(math.dist(g, e) > 5.4 for e in corner)] + corner
# ---------- 查相撞 ----------
P = Polygon; real = [m for m in marks if not m['_'] and 'at' in m] + [s for s in spots if s['part'] in ('抱厦', '抱厦五颐', '敞抱厦五')]; foot = [(m, P(corners(m))) for m in real]; label = lambda m: f"{m.get('name') or m['part']} {m['at']}"
THRU = {'石城关', '宿云檐亭', '宿云檐阁', '北宫门', '牌楼残', '牌楼旧', '香岩殿', '香岩阁', '大红台', '庙阶', '知鱼坊', '天王殿', '大雄宝殿', '多宝殿', '佛香阁方', '文昌阁旧', '东宫门旧', '景明楼旧', '景明旁', '罗汉堂', '文昌阁', '小牌楼', '景明楼台', '方重亭', '排云门', '二宫门颐', '排云殿', '德晖殿', '众香界', '东宫门', '仁寿门', '长廊亭', '垂花门', '门三', '堂五', '堂三', '堂七', '敞厅', '堂五卷颐', '千峰关', '抱厦五颐', '抱厦', '涵虚牌楼', '云辉玉宇', '佛香阁', '智慧海', '仁寿殿'}; JOIN = {'敞抱厦五', '抱厦', '抱厦五颐'}
bad = set(); near_ = lambda m: m.get('up', 0)
for i, (m, g) in enumerate(foot):
    if g.intersection(water).area > .5 and m['part'] not in ('敞厅', '方亭', '船坞颐', '二龙闸'): bad.add(f'压水 {label(m)} {r1(g.intersection(water).area)}')
    for q, h in foot[:i]:
        if g.intersection(h).area > .4 and not (JOIN & {m['part'], q['part']}): bad.add(f'相撞 {label(m)} × {label(q)} {r1(g.intersection(h).area)}')
    for r in runs:
        if r['part'] in ('长廊',) and m['part'] == '长廊亭': continue
        if L(r['line']).buffer({'长廊': 1.7, '爬山廊': 1.7}.get(r['part'], .5)).intersection(g.buffer(-.4)).area > .6: bad.add(f"压{r['part']} {label(m)}")
    for p in paths + climbs:
        if m['part'] not in THRU and L(p['line']).buffer(p['wide'] / 2 - .3).intersection(g).area > .8: bad.add(f"路穿 {label(m)} {p['line'][0]}→{p['line'][-1]}")
for r in runs:
    if L(r['line']).buffer(.5).intersection(water).area > .8: bad.add(f"{r['part']}压水 {r['line'][0]}")
    for p in paths + climbs:
        for q in [L(p['line']).intersection(L(r['line']))]:
            for c in getattr(q, 'geoms', [q]):
                if c.is_empty: continue
                c = c.centroid
                if not any(math.dist((c.x, c.y), g) < 1.9 for g in r['gates']) and not any(g.buffer(1).contains(c) and m['part'] in THRU for m, g in foot): bad.add(f"路过{r['part']} {r1(c.x)},{r1(c.y)}")
for p in paths + climbs:
    if L(p['line']).buffer(p['wide'] / 2).intersection(lake).area > 1.5: bad.add(f"路下水 {p['line'][0]}→{p['line'][-1]} {r1(L(p['line']).buffer(p['wide'] / 2).intersection(lake).area)}")
for n, a, f, eye in views:
    back = D(a).buffer(1.1)
    if water.contains(D(a)): bad.add(f'看点在水里 {n}')
    for m, g in foot:
        if g.intersection(back).area > .2 and abs(near_(m) - (eye or high(*a))) < 6 and m['part'] != '佛香廊': bad.add(f'看点贴房 {n} {label(m)}')
    if eye is None and abs(high(*a) - next((m.get('up', 0) for m in marks if m.get('name') == n), 0)) > 7: print('看点高低', n, r1(high(*a)))
for b_ in sorted(bad): print('!!', b_)

# ---------- 码头、桥 ----------
def pier(x, z, turn):
    way = (math.sin(turn), math.cos(turn)); at = lambda d: (x + way[0] * d, z + way[1] * d)
    d = next(d / 10 for d in range(-250, 300) if all(lake.contains(D(at(d / 10 - .2)[0] + way[1] * w, at(d / 10 - .2)[1] - way[0] * w)) for w in (-2, 0, 2))); print('码头', [r1(v) for v in at(d)], '挪', d); spot('码头', *at(d), turn); return at(d)
DOCKS = [pier(0, 178, S), pier(372.5, 129, S), pier(100, 916, S), pier(-346, 126, S), pier(436, 326, S), pier(344, 988, N), pier(-606, 636, E), pier(-130, 1400, E), pier(334, 1950, W), pier(-300, -262, N), pier(8, -290, N), pier(330, -262, N), pier(546, -182, N)]

# ---------- 荷塘 ---------- 只在前山湖岸两头浅水里种几片（示意）
def rnd(*k): v = math.sin(sum(a * b for a, b in zip(k, (12.9898, 78.233, 37.719)))) * 43758.5453; return v - math.floor(v)
cells = []; shore = lake.boundary; shapely.prepare(shore); room = lake.buffer(-1.4).difference(U([D(*q).buffer(16) for q in DOCKS] + [L(e).buffer(16) for e in ENDS.values()] + [B(-392, 60, -356, 130)]))
for x0, z0, x1, z1 in ((-560, 100, -400, 260), (-330, 128, -215, 160), (110, 108, 250, 150), (400, 130, 520, 420), (-640, 640, -540, 780), (-600, 60, -575, 200), (-560, 760, -470, 850), (-360, 1130, -270, 1250), (-200, 1290, -120, 1390), (30, 900, 100, 940)):
    for k in range(int((z1 - z0) / 4.9)):
        for i in range(int((x1 - x0) / 5.6)):
            x, z = x0 + 5.6 * (i + .5 * (k % 2)), z0 + 4.9 * k
            if room.contains(D(x, z)) and shore.distance(D(x, z)) < 3 + 9 * max(0, math.sin(x * .05) + math.sin(z * .06 + x * .02) - .3): cells.append((x, z))
g = MultiPoint(cells).buffer(4.8).buffer(2).buffer(-2.4).intersection(room).buffer(-.6).buffer(.6); ponds = [ring_(a) for a in getattr(g, 'geoms', [g]) if a.area > 60]; print('荷塘', len(ponds), round(sum(P(p).area for p in ponds)))

# ---------- 北岸的土山 ---------- 后湖和北墙当中，挖湖的土堆成的；走向照文字，形状是示意
strip = hub.buffer(-5).intersection(B(-380, -380, 700, -200)).difference(U([lake.buffer(5), Polygon([(-400, -160), (-388, -205), (-300, -262), (40, -286), (380, -262), (520, -205), (640, -190), (640, -140), (-400, -140)])] + [L(p['line']).buffer(p['wide'] / 2 + 2.2) for p in paths + climbs] + [P(corners(m, 2.4)) for m in marks if 'at' in m] + [D(q).buffer(8) for q in DOCKS]))
MOUNDS = []
for g in getattr(strip.buffer(-3).buffer(3), 'geoms', [strip]):
    if g.area < 160 or g.centroid.y > -205: continue
    deep = next(d for d in range(1, 60) if g.buffer(-d).is_empty); g = max(getattr(g.simplify(1.2), 'geoms', [g.simplify(1.2)]), key=lambda a: a.area); MOUNDS.append({'name': '北岸土山', 'ring': [[r1(a), r1(b)] for a, b in g.exterior.coords[:-1]], 'high': r1(min(7.5, deep * .42))})
print('土山', len(MOUNDS), [m['high'] for m in MOUNDS]); heap_ = U([P(m['ring']) for m in MOUNDS]).buffer(1) if MOUNDS else P()
# ---------- 花木 ---------- 都是示意
sight = U([L([a, (a[0] + (f[0] - a[0]) * min(1, 70 / max(1, math.dist(a, f))), a[1] + (f[1] - a[1]) * min(1, 70 / max(1, math.dist(a, f))))]).buffer(2.6) for _, a, f, _e in views] + [D(a).buffer(5) for _, a, *_ in views]); shapely.prepare(sight)
print('湖出园', round(lake.difference(hub).area)); land = hub.difference(lake.buffer(.3))  # 湖里的岛也是陆地，也种树
full = U([P(corners(m, 1.6)) for m in marks if 'at' in m and m['part'] not in ('佛香廊',)] + [L(e).buffer(6) for e in ENDS.values()] + [L(r['line']).buffer(2.4 if '廊' in r['part'] else 1.3) for r in runs] + [L(p['line']).buffer(p['wide'] / 2 + .9) for p in paths + climbs] + [B(*c).buffer(.6) for c in courts] + [D(q).buffer(7) for q in DOCKS])
VIEWCUT = P([(-24, 20), (24, 20), (40, 150), (40, 180), (-40, 180), (-40, 150)])  # 中轴线上不长树
yard = [(-22, 134, 'pine', 1.), (22, 134, 'pine', 1.), (-22, 117, 'pine', 1.), (22, 117, 'pine', 1.), (-14, 88, 'pine', .8), (14, 88, 'pine', .8), (357, 104, 'broad', .9), (387, 104, 'broad', .9), (427, 128, 'orchard', .9), (442, 138, 'orchard', .9), (430, 198, 'pine', .9), (450, 186, 'orchard', .9), (520, 173, 'pine', 1.1), (545, 172, 'pine', 1.2), (572, 172, 'pine', 1.1), (520, 206, 'pine', 1.1), (545, 205, 'pine', 1.2), (572, 205, 'pine', 1.1), (610, 178, 'pine', 1.), (610, 197, 'pine', 1.), (675, 176, 'broad', 1.), (675, 198, 'broad', 1.), (59.6, 124, 'broad', .9), (-62.6, 124, 'broad', .9), (-272, 78, 'broad', .8)]
YARD1 = {(r1(t[0]), r1(t[1])) for t in yard}
if ERA == 0: yard = [t for t in yard if not any(P(corners(m, 1)).contains(D(t[:2])) for m in marks if 'at' in m)]
pits = [[x, z, 2.2] for x, z, *_ in yard]; pots = [[x, z] for x, z in ((362, 92), (382, 92), (430, 185), (443, 185), (513, 180), (513, 200))]
taken = {}
def near(x, z, r): return any(math.dist((x, z), q[:2]) < r + q[2] for i in (-1, 0, 1) for k in (-1, 0, 1) for q in taken.get((int(x // 9) + i, int(z // 9) + k), ()))
def take(x, z, r): taken.setdefault((int(x // 9), int(z // 9)), []).append((x, z, r))
SHORELINE = lake.boundary; shapely.prepare(SHORELINE); trees = [list(t) for t in yard]; shrubs, willows, rocks = [], [], []
open_ = land.difference(U([full, sight, VIEWCUT, heap_])).buffer(-.2); shapely.prepare(open_)
def rock(kind, x, z, turn=0, size=1.): rocks.append([kind, r2(x), r2(z), r2(turn), r2(size)])
hill = toe.buffer(-3); shapely.prepare(hill); x0, z0, x1, z1 = -420, -380, 764, 345
for i in range(11400):  # 山上和殿堂之间
    x, z = x0 + rnd(i, 3.3, 1) * (x1 - x0), z0 + rnd(i, 8.1, 2) * (z1 - z0); luck = rnd(x, z, 4); p = D(x, z)
    if not open_.contains(p): continue
    up = hill.contains(p); front = up and z > -40 and -110 < x < 110
    if luck < .30:
        if near(x, z, 2.4): continue
        take(x, z, 1.); shrubs.append([r1(x), r1(z), r2(.7 + rnd(x, z) * .5)]); continue
    if not open_.contains(p.buffer(1.8)) or near(x, z, 5.6 if up else 6.6) or (not up and rnd(x, z, 9) < .45): continue
    take(x, z, 1.8); mix = rnd(x, z, 6); trees.append([r1(x), r1(z), ('pine' if mix < .7 else 'broad' if mix < .95 else 'orchard') if up else ('pine' if mix < .4 else 'broad' if mix < .85 else 'orchard')])
for i in range(16000):  # 前山成片的松柏：一丛丛密些，丛和丛之间留空；中轴线两边的矮一点，不遮楼阁
    x, z = -350 + rnd(i, 6.7, 11) * 960, -110 + rnd(i, 4.9, 12) * 215; p = D(x, z)
    if not hill.contains(p) or not open_.contains(p.buffer(1.5)): continue
    if math.sin(x * .061 + 1.3) + math.sin(z * .083 + x * .027) + math.sin((x - z) * .043) < -.35 or near(x, z, 2.5): continue
    take(x, z, 1.6); trees.append([r1(x), r1(z), 'pine' if rnd(x, z, 6) < .9 else 'broad', r2((.62 if -60 < x < 60 else .74) + .3 * rnd(x, z))])
bank = []
for part in NET:
    for line in [part['ring'], *part['holes']]:
        g = L(line + [line[0]]); q = 3 * rnd(g.length, 1)
        while q < g.length:
            a, b = g.interpolate(max(0, q - .8)), g.interpolate(min(g.length, q + .8)); w = math.atan2(b.y - a.y, b.x - a.x); n = (-math.sin(w), math.cos(w)); k = 1 if lake.contains(D(a.x + n[0], a.y + n[1])) else -1
            bank.append((a.x, a.y, math.atan2(n[1] * k, n[0] * k))); q += 4.2
for x, z, way in bank:
    p = (x - math.cos(way) * (1.7 + rnd(x, z)), z - math.sin(way) * (1.7 + rnd(x, z)))
    if rnd(x, z, 21) < (.5 if z < 300 else .42) and open_.contains(D(p).buffer(.4)) and not near(*p, 7 + 6 * rnd(*p)) and len(willows) < 1400: willows.append([r1(p[0]), r1(p[1]), r2(math.atan2(math.cos(way), math.sin(way)))]); take(*p, 2)
for i in range(28000):  # 堤上、岛上、湖四周的空地：杂树一丛一丛，堤上夹几棵桃花；最后两千次只撒南湖岛
    x, z = (-1230 + rnd(i, 2.9, 21) * 1880, -330 + rnd(i, 7.7, 22) * 2390) if i < 26000 else (30 + rnd(i, 2.9, 21) * 136, 800 + rnd(i, 7.7, 22) * 130); p = D(x, z)
    if (x > -345 and z < 345) or not open_.contains(p.buffer(1.8)): continue
    isle = 30 < x < 166 and 800 < z < 930  # 南湖岛上树多，房子藏在树里；北边石台前头留空，好望万寿山
    if isle and 84 < x < 128 and z < 822: continue
    if (not isle and math.sin(x * .031) + math.sin(z * .027 + x * .011) < -.5) or near(x, z, 6.2 if isle else 8.5) or SHORELINE.distance(p) > 62: continue
    take(x, z, 2); mix = rnd(x, z, 6); trees.append([r1(x), r1(z), 'broad' if mix < .5 else 'pine' if mix < .72 else 'orchard'])
# 石头：佛香阁后面到众香界是一片乱石坡；前山台地边上垒一溜；都是示意
for row, (z, n) in enumerate(((-20.4 - 6.4, 9), (-20.4 - 8.2, 8))):
    for i in range(n):
        x = (i - (n - 1) / 2) * 4.3 + row * 1.6
        if x > 19: continue
        rock(('石壁甲', '石壁乙')[(i + row) % 2], x + rnd(i, row) - .5, z + rnd(row, i, 3) * .8, (rnd(i, row, 5) - .5) * .5 + (math.pi if (i * 7 + row) % 3 == 0 else 0), .84 + .22 * rnd(i, row, 7))
for i in range(12):  # 排云门前十二块湖石
    s = 1 if i % 2 else -1; k = i // 2; rock(('太湖立', '独乐峰', '太湖敦')[(i * 5 + k) % 3], s * (13 + (k % 3) * 3.4), 154.2 + (k // 3) * 5.4, rnd(i, 2) * 6, (.7, .42, .95)[(i * 5 + k) % 3])
rock('石壁甲', 370.5, 100.6, .05, .80); rock('石壁乙', 373.4, 100.7, -.06, .76); rock('太湖卧', 376.1, 100.5, .1, 1.35); rock('太湖卧', 367.9, 100.7, 3.0, 1.2)  # 青芝岫：乐寿堂前的大石，说长八米、高四米，拿几块拼出大形
rock('独乐峰', -323, 116.4, .6, .5); rock('独乐峰', 548, 189, 1.4, .62)
for i in range(2600):  # 山坡上露头的石头
    x, z = -340 + rnd(i, 5.1, 3) * 900, -200 + rnd(i, 2.2, 7) * 300
    if len(rocks) > 210 or not hill.contains(D(x, z)) or not open_.contains(D(x, z).buffer(.8)) or near(x, z, 1.2): continue
    steep = abs(high(x, z + 2) - high(x, z - 2)) / 4
    if steep < .3: continue
    take(x, z, 1); rock(('太湖卧', '太湖墩', '太湖敦')[int(rnd(x, z, 6) * 2.99)], x, z, rnd(x, z, 8) * 6, .7 + .7 * rnd(x, z, 7))
if ERA == 0:  # 清漪园的花木从 1896 年那一份里挑，挡了路和房子的去掉
    last = json.loads((TEMP / 'plan-1.json').read_text(encoding='utf-8')); ok = lambda q, r: open_.contains(D(q[:2]).buffer(r)); fixed = {(r1(t[0]), r1(t[1])) for t in yard}
    trees = [list(t) for t in yard] + [t for t in last['trees'] if tuple(t[:2]) not in fixed and tuple(t[:2]) not in YARD1 and ok(t, 1.2)]; shrubs = [t for t in last['shrubs'] if ok(t, .1)]; willows = [t for t in last['willows'] if ok(t, .2)]; rocks = [t for t in last['rocks'] if ok(t[1:3], .3) or t[2] < -20 and abs(t[1]) < 26 or 340 < t[1] < 400 and 98 < t[2] < 102] + OLDROCKS
print('树', len(trees), '灌木', len(shrubs), '柳', len(willows), '石', len(rocks))
quays = []
for px, pz in DOCKS:
    for x, z, way in sorted((q for q in bank if 6.5 < math.dist(q[:2], (px, pz)) < 26), key=lambda q: math.dist(q[:2], (px, pz)))[:14]:
        w = (math.cos(way), math.sin(way)); c_ = (x + 2 * w[0], z + 2 * w[1]); quays.append({'line': [[r2(c_[0]), r2(c_[1])], [r2(c_[0] + w[1]), r2(c_[1] - w[0])]], 'half': 2})
r_ = lambda line: [[r1(a), r1(b)] for a, b in line]
plan = {'net': NET, 'pools': POOLS, 'paths': [{**p, 'line': r_(p['line'])} for p in paths], 'runs': runs, 'courts': [[r1(v) for v in c] for c in courts], 'pits': pits, 'pots': pots, 'spots': [{**s, 'turn': round(s['turn'], 4)} for s in spots], 'rocks': rocks, 'shrubs': shrubs, 'trees': [[r1(t[0]), r1(t[1]), *t[2:]] for t in trees], 'willows': willows, 'sights': [[[r1(v) for v in a], [r1(v) for v in f]] for _, a, f, _e in views], 'ponds': ponds, 'groves': [], 'quays': quays, 'mounds': MOUNDS, 'bridges': bridges, 'climbs': climbs,
        'relief': {'x0': GX, 'z0': GZ, 'cell': GC, 'nx': NX, 'nz': NZ, 'high': [int(round(v * 10)) for v in COARSE.ravel()], 'flats': FLATS, 'trails': TRAILS}, 'hub': [list(p) for p in HUB], 'sparse': 1.9, 'inside': [-1230, -375, 764, 2060], 'box': [-1260, -400, 800, 2110]}
exec((HERE / 'layout_city.py').read_text(encoding='utf-8'))

# ---------- 小样 ----------
from PIL import Image, ImageDraw
def draw(name, x0, z0, x1, z1, K):
    X = lambda p: ((p[0] - x0) * K, (p[1] - z0) * K); im = Image.new('RGB', (int((x1 - x0) * K), int((z1 - z0) * K)), (150, 170, 110)); d = ImageDraw.Draw(im)
    if K >= 1:
        px = im.load()
        for a in range(0, im.width, 4):
            for b in range(0, im.height, 4):
                y = high(x0 + a / K, z0 + b / K)
                if y > .05:
                    c = (150 + int(y * 1.5), 170 - int(y * .6), 110 - int(y)) if int(y / 4) % 2 else (135 + int(y * 1.5), 158 - int(y * .6), 100 - int(y))
                    for i in range(4):
                        for j in range(4):
                            if a + i < im.width and b + j < im.height: px[a + i, b + j] = c
    for n in NET:
        d.polygon([X(p) for p in n['ring']], fill=(110, 150, 180))
        for h in n['holes']: d.polygon([X(p) for p in h], fill=(150, 170, 110))
    for p in POOLS: d.polygon([X(q) for q in p], fill=(110, 150, 180))
    for p in ponds: d.polygon([X(q) for q in p], fill=(70, 130, 80))
    for c in courts: d.rectangle([X(c[:2]), X(c[2:])], fill=(190, 185, 175))
    for p in paths + climbs: d.line([X(q) for q in p['line']], fill=(225, 210, 165) if p in paths else (240, 150, 90), width=max(2, int(p['wide'] * K)), joint='curve')
    for r in runs: d.line([X(q) for q in r['line']], fill={'院墙': (255, 255, 255), '红墙': (230, 60, 50)}.get(r['part'], (150, 40, 30)), width=max(2, int((2.9 if '廊' in r['part'] else .8) * K)))
    for b in bridges:
        q = [rel(b['x'], b['z'], b['turn'], a * b['length'] / 2, c * b['wide'] / 2) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; d.polygon([X(p) for p in q], fill=(235, 235, 225), outline=(20, 20, 20))
    for m in marks: 'at' in m and d.polygon([X(p) for p in corners(m)], outline=(20, 20, 20), fill=None if m.get('_') or SIZE.get(m['part'], (1,))[0] > 40 else (80, 80, 90))
    for q in trees: x, y = X(q[:2]); d.ellipse([x - K, y - K, x + K, y + K], fill=(30, 90, 40))
    for q in willows: x, y = X(q[:2]); d.ellipse([x - K, y - K, x + K, y + K], fill=(90, 160, 60))
    for q in rocks: x, y = X(q[1:3]); d.ellipse([x - K, y - K, x + K, y + K], fill=(60, 80, 90))
    for _, a, b, _e in views: d.line([X(a), X(b)], fill=(255, 0, 0), width=1)
    im.save(f'D:/Projects/myProject/虹桥试做/颐和园/三批/shots/{ERA}-' + name)
if 'NODRAW' not in os.environ: draw('平面全.png', -1260, -400, 800, 2110, .55); draw('平面岛.png', 20, 780, 480, 1080, 3); draw('平面舫.png', -640, -260, -320, 320, 2.4); draw('平面堤.png', -860, 180, -420, 880, 2); draw('平面堤南.png', -480, 1040, -60, 1720, 1.6); draw('平面西.png', -400, -240, 130, 190, 2.6); draw('平面东.png', 90, -240, 780, 350, 2.2); draw('后湖西.png', -470, -390, 60, -40, 3); draw('后湖中.png', -80, -390, 330, -30, 4); draw('后湖东.png', 300, -300, 780, 20, 3.4); draw('谐趣园.png', 590, -200, 775, 20, 8)
