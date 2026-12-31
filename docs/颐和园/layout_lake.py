# 第二批：昆明湖上的桥、岛、石舫，西堤和东堤。接着 layout_rooms.py 跑，共用 put、hall、spot；路在 lake_paths() 里，由 layout_write.py 叫。出处见 资料.md。
from heapq import heappush, heappop
from PIL import Image as Im_, ImageDraw as Dr_
SIZE.update({'小牌楼': (8.6, 4.8), '廓如亭': (27.4, 27.4), '铜牛': (2.4, 3.8), '文昌阁': (16.8, 12), '涵虚堂': (33.4, 38.2, -4.2), '清晏舫': (8.4, 39.2, -1.4), '治镜阁': (56, 56), '景明楼台': (20.4, 62.8), '方重亭': (8.8, 10.6), '排房九': (28, 9), '龙王像': (4, 4)})
HIGH.update({'小牌楼': 7, '廓如亭': 14, '铜牛': 2.6, '文昌阁': 17, '涵虚堂': 14, '清晏舫': 12, '治镜阁': 6.6, '景明楼台': 1.5, '方重亭': 8, '排房九': 6})
bridges = []; ENDS = {}
def bridge(name, a, b, long, wide, rise, part=None, text=None, high=None, wave=False, beam=False, far=90, tip=None, view=None, reach=None):
    """a、b 是水口两边的点，只取正中和方向；long 是桥身长。桥面的弧线和模型一样（walk-world.ts 的 deck）。"""
    x, z = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; t = math.atan2(b[1] - a[1], b[0] - a[0]); u = (math.cos(t), math.sin(t))
    one = {'x': r2(x), 'z': r2(z), 'turn': round(-t, 4), 'length': long, 'wide': wide, 'rise': rise}
    if not beam: one['name'] = name
    if beam: one['beam'] = True
    if wave: one['wave'] = True
    bridges.append(one); ENDS[name] = [(x - u[0] * (long / 2 + 1.2), z - u[1] * (long / 2 + 1.2)), (x + u[0] * (long / 2 + 1.2), z + u[1] * (long / 2 + 1.2))]
    for q in ENDS[name]:
        if lake.contains(D(q)): print('!! 桥头在水里', name, [r1(v) for v in q])
    if part:
        m = {'part': part, 'bridge': name, 'from': 0, 'far': far}
        if text: m.update(name=name, kind='桥', text=text, reach=reach or round(long / 2 + 4, 1), high=high or 6)
        marks.append({**m, '_': True, '_at': (x, z)})
        if view: VIEWS.append((name, (x, z), *view)); still.setdefault(name, {})['still'] = True
        if tip is not None: still.setdefault(name, {})['tip'] = tip
VIEWS = []
YD = '照今天的样子做，大小照公开地图推。'
bridge('十七孔桥', (155.9, 919.1), (274.6, 979.5), 150, 8, 7., '十七孔桥', '从东堤通到南湖岛的大石桥，长约150米、宽约8米，十七个桥洞当中最大。望柱上蹲着五百多只石狮，桥两头各有一对石兽。乾隆年间建。', high=8, far=170, view=((.35, -1), 118), reach=40)
bridge('界湖桥', (-517, -202.6), (-516.9, -175.4), 36, 6.2, 2.5, '界湖桥', '西堤六座桥里最北的一座，三个桥洞，没有亭子。过了桥往南就是西堤。' + YD, high=4, view=((1, .8), 42))
bridge('豳风桥', (-572, 229), (-571.8, 237.7), 30, 6.6, 3., '豳风桥', '西堤的桥。原名桑苎桥，为避咸丰皇帝的名字改叫豳风桥，桥上有长方形的重檐亭子。' + YD, high=9, view=((-1, -.3), 36))
bridge('玉带桥', (-632.4, 564.9), (-652, 594.6), 40, 6.4, 8.3, '玉带桥', '西堤六桥里只有它是高高的单孔石拱，桥洞宽约11.4米，高约7.5米。太后和皇帝坐船去玉泉山从桥下过。始建一说1750年，一说1751年以后。', high=10, wave=True, far=120, view=((1, .5), 50), tip=2)
bridge('镜桥', (-465.7, 825.5), (-457.2, 834.5), 28, 7., 3., '镜桥', '西堤的桥，桥上有八角重檐的亭子。名字说是出自李白的诗句。乾隆年间始建，光绪年间重建。' + YD, high=9, view=((.2, -1), 38))
bridge('练桥', (-296.7, 1097.4), (-292.7, 1116.4), 30, 6.8, 3., '练桥', '西堤的桥，桥上有四方重檐的亭子。名字说是出自谢朓「澄江静如练」。乾隆年间始建，光绪年间重建。' + YD, high=9, view=((.4, -1), 40))
bridge('柳桥', (-175.4, 1652.2), (-178.7, 1679.1), 38, 6.6, 3., '柳桥', '西堤最南的一座桥，三个桥洞，桥上有长方重檐的亭子。名字说是出自杜甫的诗。' + YD, high=9, view=((.4, -1), 44))
bridge('绣漪桥', (341.5, 1991.5), (309.8, 1999.4), 40, 6.4, 8.3, '玉带桥', '昆明湖最南头的高拱石桥，俗称罗锅桥，高约9米。坐船从城里来，过了这座桥就进昆明湖。样子和玉带桥差不多，这里借用同一座模型。', high=10, wave=True, far=120, view=((0, -1), 46), tip=2)
bridge('荇桥', (-406.7, 52.5), (-378.7, 51.8), 34, 6.6, 3.2, '荇桥', '石舫北边的桥，三个桥洞，当中一孔能过小船，石墩尖上蹲着石兽，桥两头各有一座牌楼。乾隆年间始建，1892年重修。' + YD, high=9, view=((0, 1), 30))
bridge('小有天桥', (-418.7, -76.8), (-394.8, -83.5), 32, 3.2, 1.12, beam=True)
bridge('知春桥', (444.7, 303.3), (480.1, 298.6), 44, 3.2, 1.12, beam=True)
bridge('知春西桥', (411.9, 306.7), (422.6, 306.6), 19, 3.2, 1.12, beam=True)
for b in bridges[:-3]: b['wide'] = r2(b['wide'])

# -- 南湖岛 --
put('涵虚堂', 106, 831, N, '涵虚堂', '南湖岛北边高石台上的大殿，朝北对着万寿山。原来是三层的望蟾阁，光绪年间重修时改成一层。从前在这里看湖上练水师。石台高低是推测。', '殿堂', far=120, stay=True, reach=17, high=14, see=(93.4, 820.2), face=(107, 828), up=0, eye=5.42)
put('铜缸颐', 120.2, 828.6, N, '涵虚堂前看万寿山', '站在涵虚堂前的石台上往北看，湖那边正对着万寿山：山脚是长廊，当中是排云殿，高处是佛香阁和智慧海。', '远望', up=5.42, see=(108.4, 817.7), face=(4, 60), eye=5.42, tip=3, loose=True, stay=True, reach=9); put('铜缸颐', 91.8, 828.6, N, up=5.42, loose=True)
hall('堂五', 118, 865.4, S, '龙王庙', '正名叫广润灵雨祠，供着龙王，皇帝来这里求雨。大小照公开地图上的房址，殿里的像只是示意。', '寺庙', see=(123.6, 873.6), face=(118, 866), front='踏窄', back=None, room='龙王像', reach=11)
put('门三', 120.2, 881, S); put('小牌楼', 120.2, 897.4, S, '庙前的牌楼', '龙王庙门前的小广场，南、东、西三面各立一座牌楼。样子和大小是推测，牌楼上的字没有查到，没有刻。', '牌楼', see=(123.6, 909.4), face=(120, 893), reach=8)
put('小牌楼', 129.4, 889.4, E); put('小牌楼', 106.4, 889.4, E)
hall('堂五', 82.4, 886.4, S, '鉴远堂', '南湖岛西南临水的一座堂，名字照公开地图。间数是推测，屋里没有做。', see=(74, 899.6), face=(82, 887), front='踏窄', back=None)
hall('堂五', 74, 862, S, front='踏窄', back=None); put('房五', 77.6, 910.4, S); put('房五', 143.4, 868, W); put('房三', 143.4, 890, N)
# -- 廓如亭、铜牛、文昌阁、知春亭 --
put('廓如亭', 311.7, 1008, S, '廓如亭', '又叫八方亭，八角重檐，四十根柱子，外圈二十四根圆的，里头十六根方的（一说四十二根）。1752年建，在中国的亭子里算特别大的。', '亭子', far=140, stay=True, see=(331, 984), face=(311, 1008), reach=17, tip=6)
put('铜牛', 372, 972, W + .5, '铜牛', '1755年铸的铜牛，和真牛差不多大，卧在雕着海浪的石座上，望着湖水。背上有八十个篆字的《金牛铭》，这里没有刻。身上原先镀金。', '铜器', see=(367.4, 977.4), face=(372, 972), reach=6, loose=True)
put('房三', 438.6, 889, W); put('房三', 432.4, 906, W)
put('文昌阁', 482, 333, S, '文昌阁', '东堤北头的城关，路从城门洞里穿过去，台上有楼，四角有小亭。乾隆年间建，1860年烧毁，光绪年间重建时三层改成两层。', '城门', far=120, stay=True, see=(486.6, 305), face=(482, 333), tip=8, reach=12)
put('方重亭', 434.1, 308.1, E, '知春亭', '湖东边小岛上的亭子，四角重檐，前后各一座小桥连到岸上。从这里看，前山、佛香阁和西堤都在眼前。大小照公开地图。', '亭子', see=(426.4, 317.6), face=(300, 200), stay=True, reach=9)
put('房三', 561, 420.8, E); put('房三', 576, 434, S, '耶律楚材祠', '元朝大臣耶律楚材的祠和墓在东堤边上，乾隆挖湖时留了下来。房子的样子、间数是推测。', '寺庙', see=(570, 446), face=(576, 434), reach=9)
# -- 石舫、小西泠 --
put('清晏舫', -375.1, 88.4, S, '清晏舫', '石舫，长约36米，船身是石头，湖水来了它也不动。原来的中式船楼1860年烧毁，1893年改成两层洋式木楼，刷成大理石的样子，两边加了假的轮子。', '石舫', far=130, loose=True, stay=True, see=(-346.4, 108), face=(-374, 88), reach=20, tip=3)
put('房三', -360.6, 73.8, S, '寄澜堂', '石舫东边的房子，和石舫、荇桥、浮清榭围成一处水院。大小照公开地图，间数是推测。', see=(-346.6, 82), face=(-360, 74), reach=10)
put('小牌楼', -414.4, 52.7, E); put('小牌楼', -371.4, 51.6, E); put('小楼', -442.2, 36, S, '迎旭楼', '小西泠岛上临水的两层小楼。大小照公开地图上的房址，样子是推测。', '楼阁', see=(-431.6, 45), face=(-443, 37), reach=9)
put('房三', -440.4, 74, N, '五圣祠', '小西泠岛南头的小祠。名字和位置照公开地图，间数和样子是推测。', '寺庙', see=(-434, 61.6), face=(-440, 74), reach=8)
# -- 湖里别的地方，远看 --
put('治镜阁', -899, 758.4, S, far=300); put('景明楼台', -146, 1419.6, S, '景明楼旧址', '西堤上原来有一组临湖的楼，1860年烧了，这时候只剩石台和柱础，1992年才重建。石台大小照公开地图，残样是推测。', '遗址', far=120, see=(-141, 1384), face=(-146, 1420), reach=26, loose=True)
put('堂七', -382, 1415.9, S, far=160); put('房五', -382, 1444, N, far=160); put('房五', -412, 1430, E, far=160); put('堂五', -453.4, 1422.2, S, far=160)
for z in (196, 218, 240): put('排房九', -782, z, S, *(('水操学堂', '1886年以后在西堤西边原来的耕织图一带办起的水师学堂，教满族子弟学驾船。房子排几排、什么样子都是推测。', '房屋') if z == 240 else ()), **({'see': (-766, 252), 'face': (-782, 240), 'reach': 15} if z == 240 else {}))

def corners(m, pad=0):
    w, d, *o = SIZE.get(m['part'], (1, 1)); o = o[0] if o else 0; k = m.get('scale', 1); w, d = w * k + pad * 2, d * k + pad * 2; t = m.get('turn', 0)
    return [rel(*m['at'], t, lx, lz + o) for lx, lz in ((-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2))]
# -- 找路 -- 给两头，在陆地上顺着堤当中走，自己绕开水和房子
CX, CZ, CC = -1240, -400, 2.; CW, CH = 990, 1260
def raster():
    im = Im_.new('L', (CW, CH), 1); d = Dr_.Draw(im); X = lambda p: [((a - CX) / CC, (b - CZ) / CC) for a, b in p]
    for o, h in LAKES:
        d.polygon(X(o.exterior.coords), fill=0)
        for q in h: d.polygon(X(q.exterior.coords), fill=1)
    for p in POOLS: d.polygon(X(p), fill=0)
    dry = np.array(im) > 0; gap = np.zeros(dry.shape, int); cur = dry.copy()
    for k in range(6):
        gap += cur; n = cur.copy(); n[1:] &= cur[:-1]; n[:-1] &= cur[1:]; n[:, 1:] &= cur[:, :-1]; n[:, :-1] &= cur[:, 1:]; cur = n
    im = Im_.new('L', (CW, CH), 0); d = Dr_.Draw(im)
    for m in marks:
        if 'at' in m and m['part'] not in ('景明楼台', '佛香廊', '小牌楼', '文昌阁', '景明楼旧', '景明旁', '文昌阁旧', '宿云檐亭', '宿云檐阁'): d.polygon(X(corners(m, 1.8)), fill=1)
    for r in runs: d.line(X(r['line']), fill=1, width=2)
    return dry, gap, np.array(im) > 0
def way(*pts, wide=2.6, straight=()):
    """一段段找；pts 之间自己找路。"""
    out = []
    cost = np.where(GAP == 0, 1e9, 1 + np.array([99, 14, 4, 1.4, .3, 0, .8])[GAP]); cost = np.where(FULL, cost + 60, cost)
    for a, b in zip(pts, pts[1:]):
        s, g = [(int((p[0] - CX) / CC), int((p[1] - CZ) / CC)) for p in (a, b)]; best = {s: 0.}; came = {}; q = [(0, s)]
        while q:
            f, c = heappop(q)
            if c == g: break
            if f > best[c] + math.dist(c, g) + 1e-6: continue
            for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                n = (c[0] + dx, c[1] + dz)
                if not (0 <= n[0] < CW and 0 <= n[1] < CH): continue
                v = best[c] + math.hypot(dx, dz) * cost[n[1], n[0]]
                if v < best.get(n, 1e12): best[n] = v; came[n] = c; heappush(q, (v + math.dist(n, g), n))
        if best.get(g, 1e12) > 1e8: print('!! 没路', a, b)
        line = [g]
        while line[-1] in came: line.append(came[line[-1]])
        mid = [(CX + (i + .5) * CC, CZ + (k + .5) * CC) for i, k in line[::-1]][2:-2]; out += [a, *mid]
    out.append(pts[-1]); g = L(out); xy = np.array([g.interpolate(q).coords[0] for q in np.arange(0, g.length, 2.)] + [out[-1]])
    for _ in range(6): xy[1:-1] = (xy[:-2] + 2 * xy[1:-1] + xy[2:]) / 4
    return path(list(L(xy).simplify(.45).coords), wide)
def stand(at, toward, far):
    """在岸上找个看桥、看岛的站位：朝 toward 那边、离得差不多 far 米、挨着水。"""
    ks, is_ = np.nonzero((GAP >= 2) & (GAP <= 3) & ~FULL); x, z = CX + (is_ + .5) * CC, CZ + (ks + .5) * CC; dx, dz = x - at[0], z - at[1]; d = np.hypot(dx, dz) + 1e-6; n = math.hypot(*toward)
    cos = (dx * toward[0] + dz * toward[1]) / d / n; score = np.abs(d - far) / far * 3 + (1 - cos) * .8 + ((d < far * .7) * 4); best = None
    for i in np.argsort(score)[:400]:
        sea = L([(x[i], z[i]), at]); wet = sea.intersection(lake).length / sea.length
        s = score[i] + (1 - wet) * 2
        if best is None or s < best[0]: best = (s, x[i], z[i])
    return float(best[1]), float(best[2])
def lake_paths():
    global GAP, FULL; _, GAP, FULL = raster(); E_ = ENDS
    for name, at, toward, far in VIEWS: a = stand(at, toward, far); views.append((name, list(a), list(at), None))
    a = (-431, 82); views.append(('石舫和小西泠', list(a), [-376, 82], None)); still['石舫和小西泠'] = {'still': True}  # 从小西泠隔水看石舫，后头是万寿山
    k = next(i for i, v in enumerate(views) if v[0] == '知春亭'); views[k] = ('知春亭', list(stand((434.1, 308.1), (1, .8), 34)), [434.1, 308.1], None)
    # 西堤：从石丈亭绕过山脚，出宿云檐，过半壁桥、界湖桥，一路往南到绣漪桥
    way((-341, 124), (-378, -98)); way(E_['半壁桥'][0], E_['界湖桥'][0]); way(E_['界湖桥'][1], E_['豳风桥'][0]); way(E_['豳风桥'][1], E_['玉带桥'][0]); way(E_['玉带桥'][1], E_['镜桥'][0]); way(E_['镜桥'][1], E_['练桥'][0])
    way(E_['练桥'][1], (-146, 1386)); path([(-146, 1386), (-146, 1453)], 3.4); way((-146, 1453), E_['柳桥'][0]); way(E_['柳桥'][1], E_['绣漪桥'][1])
    # 东堤：文昌阁往南，过铜牛、廓如亭到绣漪桥
    path([(486, 300), (482, 312), (482, 356)], 3.4); way((482, 356), (380, 984), (340, 992), wide=3.4); way((340, 992), (334, 1040), E_['绣漪桥'][0], wide=3); way((340, 992), E_['十七孔桥'][1], wide=4)
    # 南湖岛
    way(E_['十七孔桥'][0], (120.2, 906), wide=3.); path([(120.2, 910), (120.2, 886)], 2.6); path([(98, 889.4), (134.6, 889.4)], 2.4); path([(120.2, 906), (107, 909), (100, 911.6)], 2.6)
    path([(98, 889.4), (96, 860), (88, 850), (84.6, 838), (84.6, 820), (88, 817.6)], 2.); path([(88, 850), (92, 856), (106, 856.4)], 2.); path([(98, 889.4), (96, 902), (101, 909)], 2.); path([(97, 899), (74, 899.4)], 1.8)
    path([(106, 856.4), (133, 854), (134.4, 870), (134.6, 889.4)], 1.8); path([(124, 817.6), (126.6, 822), (127, 846), (133, 854)], 1.8)
    # 知春亭、石舫、小西泠
    path([(486, 296.8), E_['知春桥'][1]], 2.4); way(E_['知春桥'][0], (440.4, 308)); way((428, 308), E_['知春西桥'][1], wide=2.)
    path([(-345, 66), (-362, 60), (-368, 51.6), E_['荇桥'][1]], 2.4); path([(-362, 60), (-375.1, 64.6), (-375.1, 67.6)], 2.4);
    way(E_['荇桥'][0], (-418, 52.6)); way((-418, 52.6), (-431, 46), E_['小有天桥'][0], wide=2.); path([(-418, 52.6), (-430, 62)], 1.8); way(E_['小有天桥'][1], (-378, -110), wide=2.)
    way(E_['豳风桥'][1], (-730, 260), (-762, 252), wide=2.4); way((503, 386), (548, 434), (570, 446), wide=2.2)
