"""绮春园第一批（1814 年前后）：把 plan.json 里 qichun 的水岸和位置排成能走的园子。写 src/cities/绮春园.json 和 src/lib/timeline/walk-qichun-plan.json，顺手查相撞、画小样。
单位米，原点大水法石龛，x 往东、z 往南，和西洋楼、长春园共用。"""
import json, math, re
from shapely.geometry import LineString as L, Polygon as P, Point as D, box as B, MultiPoint
from shapely.ops import unary_union as U
import shapely
HERE = 'D:/Projects/myProject/虹桥试做/绮春园/'; REPO = 'D:/Projects/myProject/shanhe-build/'
src = json.load(open(REPO + 'docs/长春园/plan.json', encoding='utf8'))['qichun']
S, W, E, N = 0, -math.pi / 2, math.pi / 2, math.pi
r1 = lambda v: round(v, 1); r2 = lambda v: round(v, 2)
ring_ = lambda g, t=.35: [[r1(x), r1(z)] for x, z in g.simplify(t).exterior.coords[:-1]]

# ---------- 水 ----------
def smooth(p, n=2):
    p = [tuple(q) for q in p]
    if p[0] == p[-1]: p = p[:-1]
    for _ in range(n):
        q = []
        for a, b in zip(p, p[1:] + p[:1]): q += [(a[0]*.75+b[0]*.25, a[1]*.75+b[1]*.25), (a[0]*.25+b[0]*.75, a[1]*.25+b[1]*.75)]
        p = q
    return p
lakes = []
for i, w in enumerate(src['water']):
    g = P(smooth(w['outer'])).buffer(0)
    if w['holes']:
        isles = [P(smooth(h)).buffer(0) for h in w['holes']]
        isles[0] = P(smooth([(-140, 918), (-112, 918), (-111, 947), (-141, 947)], 2)); g = g.difference(U(isles))  # 东小岛描出来只有二十来米见方，往外放三米，好摆下小院
    lakes.append(g)
A = -218  # 宫门这条中轴
moon = P(smooth([(-258, 1366), (-244, 1375), (A, 1378.4), (-192, 1375), (-178, 1366), (-173, 1370), (-189, 1381), (A, 1385), (-247, 1381), (-263, 1370)], 2))  # 月牙河：只知道有，样子是示意
lakes.append(moon)
lakes = [h for g in lakes for h in getattr(g, 'geoms', [g]) if h.area > 60]
NET = [{'ring': ring_(g), 'holes': [[[r1(x), r1(z)] for x, z in P(h).simplify(.35).exterior.coords[:-1]] for h in g.interiors if P(h).area > 30]} for g in lakes]
POOL = [[r1(-496 + 12 * math.cos(i * math.pi / 20)), r1(949.4 + 6.4 * math.sin(i * math.pi / 20) + 1.1 * math.sin(i * .9))] for i in range(40)]  # 水心榭前的小池：书里说「南临水」，池子多大是示意
water = U([P(n['ring'], n['holes']) for n in NET] + [P(POOL)]); shapely.prepare(water)

# ---------- 土山 ---------- 高低、位置都是示意，只有四宜书屋南山、中和堂北山有文字依据
HILL = {'中和堂北山': (3.4, [(-238, 1272), (-218, 1270.4), (-198, 1272), (-197, 1284), (-218, 1287), (-238, 1284)]), '四宜书屋南山': (4, [(-692, 1103), (-660, 1100), (-632, 1103), (-630, 1118), (-660, 1124), (-692, 1118)]),
        '四宜书屋西山': (5, [(-714, 1010), (-700, 1008), (-698, 1050), (-700, 1090), (-714, 1092), (-722, 1050)]), '四宜书屋北山': (4, [(-692, 986), (-660, 984), (-632, 988), (-634, 1001), (-660, 1002), (-692, 1001)]),
        '承露台北山': (3, [(-290, 911), (-272, 912), (-256, 908), (-254, 918), (-270, 922.6), (-290, 921)]), '承露台西山': (3, [(-291.6, 928), (-283, 926), (-281, 942), (-284, 957), (-291.6, 958)]), '承露台南山': (2.4, [(-273, 957), (-260, 954.6), (-256, 957), (-268, 967), (-274, 966)]),
        '涵秋馆西岸山': (4, [(-338, 1008), (-327, 1006), (-321, 1030), (-318, 1060), (-324, 1084), (-338, 1080), (-339, 1040)]), '涵秋馆东岸山': (3, [(-303, 1000), (-293, 1000), (-292, 1040), (-294, 1074), (-302, 1076), (-301, 1040)]),
        '宫门西山': (4, [(-278, 1312), (-262, 1314), (-258, 1340), (-264, 1360), (-276, 1382), (-279, 1350)]), '宫门东山': (4, [(-182, 1312), (-162, 1310), (-158, 1350), (-164, 1386), (-172, 1386), (-170, 1362), (-184, 1344)]),
        '敷春堂西山': (4, [(-313, 1150), (-300, 1146), (-296, 1180), (-297, 1236), (-306, 1240), (-312, 1200)]), '东路东山': (5, [(-48, 1130), (-26, 1126), (-22, 1190), (-26, 1262), (-46, 1266), (-50, 1200)]), '东路南山': (4, [(-150, 1232), (-120, 1226), (-80, 1230), (-74, 1246), (-110, 1254), (-150, 1250)]),
        '澄心堂南山': (3, [(-482, 1234), (-462, 1231), (-450, 1238), (-456, 1250), (-480, 1250)]), '春泽斋北山': (3, [(-524, 897.6), (-500, 896), (-474, 898), (-474, 905), (-500, 906.4), (-524, 906)]),
        '北岸山西段': (4, [(-540, 744), (-490, 743), (-430, 743), (-428, 757), (-490, 766), (-540, 776)]), '北岸山东段': (4, [(-370, 743), (-320, 743), (-270, 745), (-262, 760), (-300, 762), (-370, 765)]), '东北角山': (5, [(-90, 780), (-30, 782), (-24, 860), (-34, 960), (-60, 960), (-74, 860)]),
        '正觉寺西山': (4, [(-544, 1306), (-520, 1304), (-516, 1340), (-520, 1384), (-544, 1386), (-548, 1340)]), '正觉寺东山': (3, [(-425, 1304), (-412, 1306), (-410, 1340), (-414, 1388), (-425, 1390)]),
        '西路山一': (6, [(-980, 800), (-940, 796), (-930, 880), (-942, 980), (-976, 990), (-988, 890)]), '西路山二': (5, [(-770, 800), (-700, 790), (-690, 840), (-720, 900), (-766, 890)]), '西路山三': (5, [(-930, 1000), (-900, 1020), (-906, 1100), (-930, 1140), (-946, 1080)])}
hills = {}
for n, (h, p) in HILL.items():
    g = P(smooth(p, 2)).buffer(0).difference(water.buffer(1.6)); hills[n] = (h, max(getattr(g, 'geoms', [g]), key=lambda a: a.area))

# ---------- 房子 ---------- 占地（连台基、踏步、出檐）：宽、深、正中往前偏多少
SIZE = {'殿七借': (26.2, 15.3), '殿五': (18.6, 12.8), '殿五绿': (18.6, 12.8), '殿三': (12.4, 11), '房五': (16.5, 9.4), '房五红': (16.5, 9.4), '房三': (10.5, 8.6), '房三红': (10.5, 8.6), '房三褐': (10.5, 8.6), '门三': (10.5, 8), '楼三': (13.7, 11.7), '小楼': (11.1, 9.5), '方亭': (6.6, 7.4), '六角亭': (6.4, 7),
        '堂五': (20, 11.4), '堂七': (27.2, 11.8), '堂三': (14.2, 9.6), '宫门三': (14, 11.8), '影壁': (24, 2), '御桥': (13, 5), '抱厦': (12.8, 4.6), '敞抱厦': (12.8, 4.6), '穿堂': (5.5, 6.3), '戏台': (17.8, 16.4, -3.4), '山门': (12.6, 7.2), '最上楼': (26.6, 12), '钟鼓楼': (6.8, 8), '文殊亭': (13.2, 16), '承露台': (6.9, 11, -2.1), '方重亭': (8.8, 10.6), '敞厅': (13, 9.4), '垂花门': (5.4, 6), '陈设寝': (1, 1)}
HIGH = {'殿五': 8.8, '殿五绿': 8.8, '殿三': 8, '房五': 6.6, '房五红': 6.6, '房三': 6.2, '房三褐': 6.2, '门三': 6, '楼三': 11.5, '小楼': 9.5, '方亭': 7, '六角亭': 7, '堂五': 8.6, '堂七': 9, '堂三': 8, '宫门三': 8, '影壁': 5.6, '御桥': 3, '戏台': 9, '山门': 7.6, '最上楼': 11.5, '钟鼓楼': 9.5, '文殊亭': 13, '承露台': 6.6, '方重亭': 9, '敞厅': 6.8, '垂花门': 5.6}
marks, spots, views, still = [], [], [], {}
def put(part, x, z, turn=S, name=None, text=None, kind='殿堂', see=None, face=None, loose=False, stay=False, **more):
    m = {'part': part, 'at': [r2(x), r2(z)], 'from': 0, 'far': more.pop('far', 52)}
    if turn: m['turn'] = round(turn, 4)
    if name:
        m.update(name=name, kind=kind, text=text, reach=more.pop('reach', round(max(SIZE[part][:2]) / 2 + 3, 1)), high=more.pop('high', HIGH[part]))
        views.append((name, list(see), list(face or (x, z))));
        if stay: still[name] = {'still': True}
    m.update(more); m['_'] = loose; marks.append(m)
def spot(part, x, z, turn=S): spots.append({'part': part, 'at': [r2(x), r2(z)], 'turn': turn})
def rel(x, z, t, dx, dz): return x + dx * math.cos(t) + dz * math.sin(t), z - dx * math.sin(t) + dz * math.cos(t)
DEEP = {'堂五': 11.3 / 2, '堂七': 11.7 / 2, '堂三': 9.5 / 2}
def hall(part, x, z, turn=S, *info, front='踏宽', back='踏宽', sign=None, room=None, **more):
    """能走进去的殿：殿身，前后踏步，匾，屋里的陈设。"""
    put(part, x, z, turn, *info, **more)
    for k, t in ((front, 0), (back, math.pi)):
        if k: spot(k, *rel(x, z, turn, 0, DEEP[part] * (1 if t == 0 else -1)), turn + t)
    for k in (sign and '匾' + sign, room):
        if k: spot(k, x, z, turn)
YB = '今人整理的样式雷图和旧档说明'; BK = '今人对绮春园的整理'
# -- 宫门到中和堂 --
put('影壁', A, 1446)
put('宫门三', A, 1396, S, '绮春园宫门', f'绮春园的正门，三间，朝南，1809年建成，当时叫「新宫门」。前面有影壁，两边朝房各五间。间数见{BK}，大小是推测。', '城门', see=(A, 1430)); spot('匾绮春园', A, 1396)
put('房五红', -241, 1420, E); put('房五红', -195, 1420, W)
put('御桥', A, 1381.4, E, loose=True); put('宫门三', A, 1356.6, S, '迎晖门', f'第二道宫门，过了月牙河上的石桥就是。有的书只写「二宫门」，有的写叫迎晖门。间数没有查到，照大宫门做三间，是推测。', '城门', see=(-206.4, 1371), face=(A, 1356)); spot('匾迎晖门', A, 1356.6)
hall('堂五', A, 1328, S, '迎晖殿', f'进宫门头一座正殿。殿北两条长廊连着中和堂。名字和次序见{BK}，几间没有查到，照五间做，是推测。', see=(A, 1344.6), sign='迎晖殿', room='陈设宝座')
hall('堂五', A, 1300, S, '中和堂', f'迎晖殿后面的一座殿，两边有长廊接着。堂北隔一座小土山，就是寝宫。次序见{BK}，间数和大小是推测。', see=(-214, 1316), sign='中和堂')
# -- 敷春堂 --
put('垂花门', A, 1262, S)
hall('堂五', A, 1236, S, '敷春堂', f'嘉庆帝的寝宫之一，1801年建成。前后殿各五间，当中三间穿堂连着，像一个「工」字。太后住进来是1823年以后的事。间数见{YB}，大小是推测。', see=(A, 1253), back=None, sign='敷春堂', room='陈设寝')
spot('穿堂', A, 1236 - 8.8); hall('堂五', A, 1236 - 17.6, front=None)
put('房五红', A - 21, 1250.6, E); put('房五红', A + 21, 1250.6, W); put('房五', A - 21, 1197, E); put('房五', A + 21, 1197, W)
hall('堂五', A, 1177, S, '敷春堂后殿', f'敷春堂后面的一座殿。只查到有「后殿」这个名目，几间、多大都是推测。', see=(-212, 1194))
put('楼三', A, 1148, S, '问月楼', f'寝宫北头的小楼，嘉庆帝写过诗的三十景之一。名字和次序见{BK}，几间、几层是推测。', '楼阁', see=(-206, 1162.6), face=(A, 1150))
put('殿五', -269, 1232, S, '鉴德书屋', '嘉庆帝写过诗的三十景之一，排在敷春堂后面。具体在哪、几间没有查到，放在西路是示意。', see=(-263, 1246.5)); put('房五', -269, 1212); put('殿三', -269, 1186, S, '翠合轩', '嘉庆帝写过诗的三十景之一。具体在哪、几间没有查到，放在西路是示意。', see=(-262.6, 1199)); put('房三', -278, 1166); put('房三', -262, 1166)
put('殿五', -90, 1180, S, '蔚藻堂', '敷春堂东边的一处，1805年已经有了。位置照今人的示意图，几间、多大是推测。这一带1821年以后改建给太妃住，1814年的样子没有查到。', see=(-82, 1196)); put('房三', -112, 1190, E); put('房三', -68, 1190, W); put('房五', -90, 1160)
# -- 涵秋馆 --
H = -308
hall('堂七', H, 965, S, '涵秋馆', f'岛上的正殿。三座七间的殿，用两段穿堂连起来，像两个「工」字叠着。另一说1810年以前只有前后三间。这里取1810年添建以后的样子，大小照遗址范围推。', see=(H, 984), back=None, sign='涵秋馆')
spot('穿堂', H, 956); hall('堂七', H, 947, front=None, back=None); spot('穿堂', H, 938); hall('堂七', H, 929, front=None)
put('承露台', -262, 945, E, '仙人承露台', f'涵秋馆东边山坳里的石高台，四面石栏，台上铜仙人两手托盘，脸朝东对着湖。样子见{BK}，高低和衣着是推测。圆石座约1925年移到了中山公园。', '铜器', see=(-253, 939.6), face=(-262, 945), stay=True)
# -- 凤麟洲 -- 坐船去
put('殿五', -175, 929, S, '凤麟洲', f'东湖里两座小岛，1814年没有查到通岸的桥，这里坐船去。西岛是正殿，东岛是一座小四合院。间数是推测。', see=(-165, 942.6), face=(-175, 930)); put('敞厅', -175, 950.4, S, '绣漪轩', f'凤麟洲正殿前面的敞厅，三间，再往南就是码头。见{BK}，大小是推测。', '亭子', see=(-188, 953), face=(-176, 950))
put('垂花门', -126.4, 941.4); put('房三褐', -126.4, 926.6)
# -- 展诗应律 --
hall('堂五', -401, 932, S, '展诗应律', f'岛上看戏的正殿，五间，1801年建成，对面就是戏台。间数见{YB}，大小是推测。', see=(-388.4, 945.4), face=(-401, 934), sign='展诗应律')
put('戏台', -401, 959.4, N, '庆乐升平戏台', f'绮春园里的戏台，朝北对着正殿，南面连着扮戏房。名字见{BK}；一层、三面敞开、扮戏房五间，都是推测。', '戏台', see=(-409, 942.6), face=(-401, 957), reach=14)
# -- 春泽斋、生冬室 --
hall('堂五', -496, 915, S, '春泽斋', f'水心榭背后的正房，1801年已有。次序见{BK}，几间、多大是推测。', see=(-486, 927), face=(-497, 916), front='踏窄', back=None)
put('敞厅', -496, 935, S, '水心榭', f'春泽斋前面临水的敞厅，三间。见{BK}。前面这片小池多大没有查到，是示意。', '亭子', see=(-483.4, 939.4), face=(-497, 936))
put('殿五绿', -464, 916, S, '茂悦精舍', f'春泽斋东边的五间书房，1810年建成。间数和年份见{BK}，大小是推测。', see=(-456, 928.6), face=(-464, 917))
hall('堂七', -523, 984, S, '生冬室', f'七间正殿，前面伸出三间抱厦，后面五间抱厦，后檐挂「含淳堂」匾。间数见{YB}，大小是推测；后抱厦这里只做了三间宽。', see=(-511, 1003), face=(-523, 988), front=None, back=None)
spot('敞抱厦', -523, 991); spot('踏窄', -523, 993.45); spot('抱厦', -523, 977, N)
# -- 四宜书屋 --
B4 = -660.6
put('门三', B4, 1083, S); put('垂花门', B4, 1062)
hall('堂五', B4, 1036, S, '四宜书屋', f'1805年建成的书屋，盛时有房20座、58间，还有垂花门、六方亭和30间游廊。院子东西62.7米、南北75米，见{YB}；各座房怎么排是示意。', see=(B4 + 2, 1053.4), face=(B4, 1038), sign='四宜书屋', room='陈设书')
put('房五', B4 - 21.6, 1048, E); put('房五', B4 + 21.6, 1048, W); put('房五', B4, 1017.4); put('房三', B4 - 20, 1017); put('房三', B4 + 20, 1017); put('房三', B4 - 20, 1077); put('房三', B4 + 20, 1077)
put('六角亭', -640.4, 1032.6, W, '六方亭', f'四宜书屋院里的六角亭，离门前的井48米，见{YB}。具体在哪个角是示意。', '亭子', see=(-645, 1024.8), face=(-640.4, 1033))
# -- 澄心堂 --
C = -490
hall('堂五', C, 1204, S, '澄心堂', f'岛上的主殿，1814年刚建成。五间，前面伸出三间抱厦。间数和布局见1850年的样式雷图说明，大小是推测。', see=(-479, 1222.6), face=(C, 1207), front=None)
spot('敞抱厦', C, 1204 + 6.8); spot('匾澄心堂', C, 1204 + 6.8); spot('踏窄', C, 1204 + 9.25)
hall('堂五', C, 1178, S, '澄心堂后殿', '澄心堂的后殿，两头山墙外各伸出一座抱厦。见1850年的样式雷图说明，大小是推测；和前殿之间的廊子是示意。', see=(C + 15, 1192.6), face=(C + 3, 1180)); spot('抱厦', C + 11.4, 1178, E); spot('抱厦', C - 11.4, 1178, W)
put('房三', C + 18.6, 1205, S, '绮旭轩', '澄心堂的东套间，六间，先往东三间，再往北折三间。见1850年的样式雷图说明；最北一间原是敞厅，这里没有做出来。', see=(C + 25, 1216)); put('房三', C + 28, 1193, W)
put('房三', C - 18.6, 1205, S, '垂虹榭', '澄心堂的西套间，和东边的绮旭轩对称，也是六间，往北折过去。见1850年的样式雷图说明，大小是推测。', see=(C - 25, 1216)); put('房三', C - 28, 1193, E)
put('房五', C - 24, 1153, E); put('房五', C + 24, 1153, W)
# -- 鉴碧亭 --
put('方重亭', -349, 1296, S, '鉴碧亭', f'湖心小岛上的方亭，两重檐，四面有廊，1811年建成。今天的亭子是重修的。通岸的桥清代有没有，没有核到，是示意。', '亭子', see=(-336.6, 1302), face=(-349, 1296))
# -- 正觉寺 -- 1773 年建
T = -470
put('山门', T, 1455, S, '正觉寺山门', '绮春园南边的喇嘛寺，1773年建成，正门朝南开在园外，后门通园里。山门的匾原有四种文字，这里只写汉字。大小照遗址推。', '寺庙', see=(T, 1475))
put('钟鼓楼', T - 22, 1434, E, '鼓楼', '和钟楼东西相对的两层小楼。寺里有钟鼓楼见今人整理的旧档，样子是推测。', '寺庙', see=(T - 12, 1444), face=(T - 22, 1434)); put('钟鼓楼', T + 22, 1434, W, '钟楼', '和鼓楼东西相对的两层小楼。寺里有钟鼓楼见今人整理的旧档，样子是推测。', '寺庙', see=(T + 12, 1444), face=(T + 22, 1434))
hall('堂三', T, 1410, S, '天王殿', '进山门头一座殿，1773年建成。占地照遗址，间数是推测。屋里只放一座垂帘的木龛，原来的塑像没有查清，没有做。', '寺庙', see=(T, 1427), sign='天王殿', room='帘龛')
hall('堂七', T, 1367, S, '三圣殿', '寺里的正殿，1773年建成，占地约28米宽、13米深，照遗址量。七间是推测。三尊坐像只做大概样子。', '寺庙', see=(T, 1385), sign='三圣殿', room='三圣像')
put('房五红', T - 28, 1388, E); put('房五红', T + 28, 1388, W)
put('文殊亭', T, 1338.4, S, '文殊亭', '八角亭，两重檐。里头文殊菩萨骑青狮，木胎包金，立在汉白玉石台上，两边是狮奴和韦陀。像的总高有二丈余、三丈两说，这里约6米多。', '寺庙', see=(T - 9, 1354.4), face=(T, 1339)); spot('文殊像', T, 1338.4)
put('最上楼', T, 1314.6, S, '最上楼', '寺里最北的后楼，七间，两边各有三间顺山殿，原来供五尊佛。间数见今人整理的旧档；两层是照名字和遗址推测。', '楼阁', see=(T + 13, 1328), face=(T + 2, 1315)); put('房三红', T - 20.6, 1312.6); put('房三红', T + 20.6, 1312.6); put('房五红', T - 28, 1334, E); put('房五红', T + 28, 1334, W)
for z in (1361, 1410): put('房三褐', T - 31.4, z, E); put('房三褐', T + 31.4, z, W)
put('门三', T, 1299, N, '正觉寺后门', '寺的后门，往北过了河就进绮春园。有后门通园里见今人整理的旧档，样子是推测。', '城门', see=(T + 9, 1291.6), face=(T, 1299))
put('门三', -398, 738.2, N, '往长春园的门', '墙外北边就是长春园。两座园子之间有路相通，门开在哪里没有查到，位置和样子都是示意。', '城门', see=(-398, 759))

# ---------- 路 ----------
paths = []
def path(*line, wide=2.4): paths.append({'line': [list(p) for p in line], 'wide': wide})
path((A, 1442), (A, 1335.4), wide=4.4)
path((A, 1342), (-243, 1341), (-246, 1318), (-246, 1294), (-248, 1276), (-250, 1265.4), wide=2.4); path((A, 1342), (-193, 1341), (-190, 1318), (-190, 1292), (-184, 1276), (-180, 1265.4)); path((A, 1292.8), (-232, 1291.4), (-246, 1294)); path((A, 1292.8), (-204, 1291.4), (-190, 1292))
path((A, 1258), (A, 1265.4), (-180, 1265.4)); path((A, 1265.4), (-250, 1265.4), (-290, 1263), (-303, 1258))
path((A, 1136), (A, 1096)); path((-302, 1118), (-314, 1140), (-319, 1157), (-318, 1216), (-303, 1258), (-291, 1289), (-284, 1330), (-283.6, 1392))
path((-302, 1118), (-270, 1117), (A, 1114), (-150, 1112), (-90, 1116), (-60, 1132), (-56, 1170), (-58, 1204), (-90, 1207), (-134, 1208), (-160, 1222), (-176, 1244), (-180, 1265.4))
path((-291, 1289), (-338, 1292.6), (-341, 1304))
path((-302, 1118), (-303.6, 1112), (-315, 1086), (-309, 1051), (-317, 1020), (-314, 1006), (-318, 984), (-296, 983.4), (-288, 968), (-279, 958), (-276, 945), (-272, 933), (-262, 926), (-256, 926)); path((-276, 945), (-270.6, 945), wide=1.8)
path((-318, 984), (-328.6, 974), (-329, 942), (-331, 916), (-312, 904.6), (-274, 904), (-259.4, 900), (-259.4, 862), (-262, 810), (-273, 779), (-312, 770), (-386, 782), (-418, 770), (-508, 784), (-548, 797), (-569, 820), (-574, 874), (-567.6, 892), (-552, 905), (-540, 912)); path((-398, 742), (-398, 777))
path((-329, 942), (-356, 940), (-376, 945.6), (-424, 945.6), (-432, 953.6), (-462, 941.4), (-476, 931), (-480, 926.6), (-512, 926.6), (-540, 912))
path((-540, 912), (-554, 946), (-556, 984), (-554, 1002), (-523, 1002.6), (-502, 1002)); path((-554, 1002), (-557, 1020), (-556, 1056), (-558, 1080), (-520, 1090), (-482, 1096), (-484, 1120), (C, 1136), (C, 1171))
path((-557, 1014), (-574, 1014), (-614, 1017), (-619, 1056), (-621, 1091), (B4, 1092), (-700, 1098), (-740, 1120), (-790, 1112)); path((B4, 1092), (B4, 1043)); path((-740, 1120), (-764, 1180), (-776, 1250), (-812, 1292), (-846, 1300))
path((-432, 953.6), (-445, 987), (-472, 1032), (-471, 1056), (-440, 1070), (-433, 1100), (-434, 1124), (-439, 1158), (-440, 1212), (-438, 1258), (-436, 1284), (-438, 1292.6), (-470, 1292.6), (-512, 1294), (-528, 1273), (-518, 1250), (-514, 1225), (C, 1224), (-440, 1224)); path((-471, 1056), (-482, 1096))
path((C, 1136), (-528, 1140), (-533, 1196), (-514, 1225)); path((-439, 1158), (-420, 1158.6), (-375, 1157), (-354, 1157), (-319, 1157)); path((-90, 1116), (-90, 1097)); path((-424, 945.6), (-424, 974), (-404, 975.4), wide=1.8)
path((T, 1292.6), (T, 1304)); path((A, 1440), (-232, 1440), (-262, 1470), (-400, 1478), (T, 1474), wide=3); path((T, 1478), (T, 1302.4), wide=3); paths.pop(); path((T, 1474), (T, 1417), wide=3.4)

# ---------- 墙、廊、栏 ----------
views.append(('绮春园湖面', [-312, 902], [-350, 840]))  # 不写的话「直接到」会落进水里
runs = []
def run(part, *line, gates=(), **more): runs.append({'part': part, 'line': [list(p) for p in line], **({'gates': [list(g) for g in gates]} if gates else {}), **more})
Q = '院墙'; TALL = 1.55
# 园墙：北边和长春园共用一道；东、西、南三面走哪里没有查到图，是示意
run(Q, (-1010, 738), (-403.4, 738.2), tall=TALL); run(Q, (-392.6, 738.3), (-104, 740), (-56, 765), (-10, 776), (-10, 1396), (-172, 1396), tall=TALL)
run(Q, (-264, 1396), (-272, 1414), (-300, 1420), (-400, 1420), (-432, 1412), tall=TALL); run(Q, (-508, 1396), (-745, 1396), (-752, 1464), (-838, 1464), (-846, 1420), (-1010, 1420), (-1010, 738), tall=TALL)
run(Q, (-172, 1396), (A + 7, 1396)); run(Q, (A - 7, 1396), (-264, 1396))
run(Q, (A - 7, 1356.6), (-254, 1356.6)); run(Q, (A + 7, 1356.6), (-182, 1356.6))
for s in (-1, 1): run('游廊', (A + s * 11.9, 1324), (A + s * 11.9, 1304))
# 敷春堂院墙，中路
run(Q, (A - 2.8, 1262), (-247, 1262), (-247, 1134), (-189, 1134), (-189, 1262), (A + 2.8, 1262), gates=[(A, 1134), (-247, 1224), (-189, 1224)])
run(Q, (-247, 1254), (-291, 1254), (-291, 1156), (-247, 1156), gates=[(-256, 1254)])
run('游廊', (A - 21, 1209), (A - 21, 1237)); run('游廊', (A + 21, 1209), (A + 21, 1237))
run(Q, (-124, 1204), (-124, 1150), (-56.0001, 1150)); runs.pop(); run(Q, (-122, 1200), (-122, 1150), (-61.6, 1150), (-61.6, 1200))
# 展诗应律：两边看戏的廊子
for s in (-1, 1): run('游廊', (-401 + s * 15.6, 950), (-401 + s * 15.6, 964))
run('游廊', (-483.4, 915), (-475.6, 915))
# 四宜书屋
run(Q, (B4 - 5.2, 1083), (-692, 1083), (-692, 1010), (-629.3, 1010), (-629.3, 1083), (B4 + 5.2, 1083)); run(Q, (B4 - 2.8, 1062), (-692, 1062), gates=[(-688.4, 1062)]); run(Q, (B4 + 2.8, 1062), (-629.3, 1062), gates=[(-633, 1062)])
for s in (-1, 1): run('游廊', (B4 + s * 14.4, 1056.5), (B4 + s * 14.4, 1038.5)); run('游廊', (B4 + s * 13, 1036), (B4 + s * 10.4, 1036)); runs.pop()
# 澄心堂
run('游廊', (C, 1196.4), (C, 1185.6))
for s in (-1, 1): run('游廊', (C + s * 27.4, 1163), (C + s * 27.4, 1186.4))
# 正觉寺
run(Q, (T - 5.2, 1299), (-508, 1299), (-508, 1455), (T - 5.8, 1455)); run(Q, (T + 5.8, 1455), (-432, 1455), (-432, 1299), (T + 5.2, 1299))
run(Q, (T - 7.4, 1410), (T - 26, 1410)); run(Q, (T + 7.4, 1410), (T + 26, 1410)); runs[-2]['gates'] = [[T - 12, 1410]]; runs[-1]['gates'] = [[T + 12, 1410]]
# 凤麟洲东岛
run(Q, (-129.2, 941.4), (-135.4, 941.4), (-135.4, 924), gates=[(-135.4, 936)]); run(Q, (-123.6, 941.4), (-117.4, 941.4), (-117.4, 924))
for x0, x1, z in ((-226, -221, 1246.6), (-215, -210, 1246.6), (B4 - 9, B4 - 4, 1046), (B4 + 4, B4 + 9, 1046), (-516, -510, 996.6), (C - 13, C - 8, 1217)): run('牡丹台', (x0, z), (x1, z))

# ---------- 方砖墁地 ----------
courts = [[-259, 1398, -177, 1444], [A - 34, 1358, A + 34, 1364.6], [A - 11, 1306.4, A + 11, 1321.8], [-246.4, 1134.6, -189.6, 1261.4], [-290.4, 1156.6, -247.6, 1253.4], [-121.4, 1150.6, -62.2, 1200], [-415.6, 939.6, -386.4, 952], [-691.4, 1010.6, -629.9, 1082.4], [-507.4, 1299.6, -432.6, 1454.4], [C - 26, 1146, C + 26, 1171], [C - 20, 1185, C + 20, 1197], [-184, 936.6, -166, 944.6]]
yard = [(-250, 1404, 'pine', 1.1), (-186, 1404, 'pine', 1.1), (-250, 1436, 'pine', 1.), (-186, 1436, 'pine', 1.), (-228, 1314, 'pine', 1.), (-208, 1314, 'pine', 1.), (-227, 1253, 'pine', .95), (-209, 1253, 'pine', .95), (-228, 1200, 'orchard', .9), (-208, 1200, 'orchard', .9), (-232, 1164, 'pine', 1.), (-198, 1164, 'pine', 1.), (-283, 1220, 'orchard', .8), (-258, 1174, 'orchard', .8), (-282, 1198, 'broad', .9),
        (-101, 1194, 'orchard', .9), (-79, 1194, 'orchard', .9), (B4 - 10, 1055, 'pine', 1.), (B4 + 10, 1055, 'pine', 1.), (B4 - 9, 1073, 'broad', .9), (B4 + 9, 1073, 'broad', .9), (B4 - 11, 1026, 'orchard', .8), (T - 11, 1442, 'pine', 1.2), (T + 11, 1442, 'pine', 1.2), (T - 10, 1424, 'pine', 1.1), (T + 10, 1424, 'pine', 1.1), (T - 12, 1396, 'pine', 1.2), (T + 12, 1396, 'pine', 1.2), (T - 15, 1380, 'pine', 1.1), (T + 15, 1380, 'pine', 1.1), (T - 16, 1350, 'pine', 1.), (T + 16, 1350, 'pine', 1.),
        (C - 11, 1158, 'pine', 1.), (C + 11, 1158, 'pine', 1.), (C - 14, 1191.4, 'orchard', .85), (-412, 950, 'pine', .9)]
pits = [[x, z, 2.4 if s >= 1 else 2.0] for x, z, _, s in yard]
pots = [[x, z] for x, z in ((A - 7, 1337.6), (A + 7, 1337.6), (A - 6.6, 1244.6), (A + 6.6, 1244.6), (H - 7.4, 973.6), (H + 7.4, 973.6), (B4 - 6.6, 1044), (B4 + 6.6, 1044))]
def pier(x, z, turn):
    """码头前沿伸进水里约两米（水边有一条泥滩）：从大概的位置顺着朝向挪到岸边。"""
    way = (math.sin(turn), math.cos(turn)); at = lambda d: (x + way[0] * d, z + way[1] * d)
    d = next(d / 10 for d in range(-80, 140) if all(water.contains(D(at(d / 10 - .2)[0] + way[1] * w, at(d / 10 - .2)[1] - way[0] * w)) for w in (-2, 0, 2)))
    print('码头', [round(v, 1) for v in at(d)], '挪', d); spot('码头', *(round(v, 2) for v in at(d)), turn)
for a in ((A, 1092, N), (-253.4, 926, E), (-177.6, 961.4, S), (-90, 1093, N), (-401, 978.4, S)): pier(*a)
# 太湖石：单块摆，都是示意
rocks = []
def rock(kind, x, z, turn=0, size=1.): rocks.append([kind, r2(x), r2(z), r2(turn), r2(size)])
for x, z, k, t, s in ((-236, 1270, '太湖立', .4, .9), (-233, 1269.6, '太湖卧', 1.2, .8), (-202, 1269.6, '太湖敦', 2., .9), (-286, 1218, '太湖立', .5, .8), (-684, 1070, '石壁甲', .4, .8), (-638, 1071, '独乐峰', 1.4, .8), (-274, 953, '太湖卧', .8, .8), (-508.6, 948, '太湖立', 1.1, .8), (-483, 952, '太湖卧', .2, .8), (-520, 1214, '独乐峰', .3, .8), (-512, 1218, '太湖卧', 1.3, .8), (-458, 1216, '太湖立', 2.2, .8), (-192, 940, '太湖立', .9, .8), (-160, 934, '太湖卧', 1.9, .8), (-428, 952, '太湖敦', 1.9, .8)): rock(k, x, z, t, s)

# ---------- 桥 ----------
bridges = []; OWN = [P([rel(A, 1381.4, E, a, b) for a, b in ((-7, -3), (7, -3), (7, 3), (-7, 3))])]
for i, p in enumerate(paths):
    line = L(p['line']); g = line.intersection(water)
    for s in getattr(g, 'geoms', [g]):
        if s.length <= .5 or any(o.intersects(s) for o in OWN): continue
        a, b = s.coords[0], s.coords[-1]; x, z = (a[0]+b[0])/2, (a[1]+b[1])/2; gap = math.dist(a, b)
        if any(math.dist((x, z), (o['x'], o['z'])) < 6 for o in bridges): continue
        ux, uz = (b[0]-a[0]) / gap, (b[1]-a[1]) / gap; long = gap + 9.6
        for e in (1, -1):
            q = D(x + ux * e * (long / 2 - .4), z + uz * e * (long / 2 - .4))
            if line.distance(q) > 1.1: print('!! 桥头不在路上', i, r1(q.x), r1(q.y), r1(line.distance(q)))
        bridges.append({'x': r2(x), 'z': r2(z), 'turn': round(-math.atan2(uz, ux), 4), 'length': r2(long), 'wide': 3.2, 'rise': 1.12, 'beam': True})
        if gap > 30: print('!! 桥太长', i, r1(x), r1(z), r1(gap))
bridges.append({'x': -143.6, 'z': 936, 'turn': 0, 'length': 17, 'wide': 2.2, 'rise': .9, 'beam': True}); path((-166, 936), (-131, 936), wide=1.6)  # 凤麟洲两座小岛之间，示意
print('桥', len(bridges), [(b['x'], b['z'], b['length']) for b in bridges])

# ---------- 查相撞 ----------
def corners(m, pad=0):
    w, d, *o = SIZE.get(m['part'], (1, 1)); o = o[0] if o else 0; w, d = w + pad * 2, d + pad * 2; t = m.get('turn', 0)
    return [rel(*m['at'], t, lx, lz + o) for lx, lz in ((-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2))]
real = [m for m in marks if not m['_']] + [s for s in spots if s['part'] in ('抱厦', '敞抱厦', '穿堂')]; foot = [(m, P(corners(m))) for m in real]; label = lambda m: f"{m.get('name') or m['part']} {m['at']}"
THRU = {'宫门三', '山门', '垂花门', '门三', '堂五', '堂三', '堂七', '敞厅', '敞抱厦', '穿堂', '文殊亭'}
hill_all = {n: g for n, (h, g) in hills.items()}; bad = set()
JOIN = {'穿堂', '抱厦', '敞抱厦'}
for i, (m, g) in enumerate(foot):
    if g.intersection(water).area > .3: bad.add(f'压水 {label(m)} {r1(g.intersection(water).area)}')
    for n, h in hill_all.items():
        if g.intersection(h).area > 1.5: bad.add(f'压山 {label(m)} {n} {r1(g.intersection(h).area)}')
    for o, k in foot[:i]:
        if g.intersection(k).area > (16 if {m['part'], o['part']} & JOIN else .6): bad.add(f'相撞 {label(m)} {label(o)} {r1(g.intersection(k).area)}')
span = lambda b, k=0: L([(b['x'] - math.cos(b['turn']) * b['length'] / 2, b['z'] + math.sin(b['turn']) * b['length'] / 2), (b['x'] + math.cos(b['turn']) * b['length'] / 2, b['z'] - math.sin(b['turn']) * b['length'] / 2)]).buffer(b['wide'] / 2 + k)
deck = U([span(b, 1.4) for b in bridges] + OWN)
for i, p in enumerate(paths):
    line = L(p['line']); g = line.buffer(p['wide'] / 2 - .1); w = g.intersection(water).difference(deck)
    if w.area > .4: c = w.centroid; bad.add(f'路{i} 下水 {r1(c.x)},{r1(c.y)} {r1(w.area)}')
    for m, k in foot:
        if m['part'] not in THRU and g.intersection(k).area > .8: c = g.intersection(k).centroid; bad.add(f'路{i} 压房 {label(m)} {r1(c.x)},{r1(c.y)}')
    for n, h in hill_all.items():
        if line.intersection(h.buffer(-1)).length > .5: c = line.intersection(h).centroid; bad.add(f'路{i} 上山 {n} {r1(c.x)},{r1(c.y)}')
    for r in runs:
        x = line.buffer(.8).intersection(L(r['line']))
        if not x.is_empty and not any(x.distance(D(q)) < 1.6 for q in r.get('gates', [])): c = x.centroid; bad.add(f"路{i} 撞 {r['part']} {r['line'][0]} 在 {r1(c.x)},{r1(c.y)}")
for r in runs:
    g = L(r['line']).buffer({'游廊': 1.5, '牡丹台': .9}.get(r['part'], .3))
    if g.intersection(water).area > .3: c = g.intersection(water).centroid; bad.add(f"{r['part']} {r['line'][0]} 下水 {r1(c.x)},{r1(c.y)}")
    for m, k in foot:
        if g.intersection(k).area > .9: c = g.intersection(k).centroid; bad.add(f"{r['part']} {r['line'][0]} 压房 {label(m)} {r1(c.x)},{r1(c.y)} {r1(g.intersection(k).area)}")
    for n, h in hill_all.items():
        if g.intersection(h).area > .8: c = g.intersection(h).centroid; bad.add(f"{r['part']} {r['line'][0]} 上山 {n} {r1(c.x)},{r1(c.y)}")
for x, z, k, s in yard:
    for m, g in foot:
        if g.distance(D(x, z)) < 1.2: bad.add(f'院树 {x},{z} 挨房 {label(m)}')
walls_ = U([L(r['line']) for r in runs])
for name, a, f in views:  # 人站的地方前后有没有东西挡
    v = math.atan2(f[0] - a[0], f[1] - a[1]); back = L([a, (a[0] - 4.6 * math.sin(v), a[1] - 4.6 * math.cos(v))]).buffer(.7)
    if water.contains(D(a)) and not any(D(a).within(span(b)) for b in bridges): bad.add(f'看点在水里 {name}')
    for m, k in foot:
        if back.intersection(k).area > .2: bad.add(f'看点贴房 {name} {label(m)}')
        if m.get('name') != name and m['part'] not in JOIN and not D(f).within(k.buffer(1)) and L([a, f]).intersection(k).length > 1: bad.add(f'看点被挡 {name} {label(m)}')
    for n, h in hill_all.items():
        if L([a, f]).buffer(.8).union(back).intersection(h).area > 2: bad.add(f'看点碰山 {name} {n}')
    if back.intersects(walls_): bad.add(f'看点贴墙 {name}')
    if L([a, f]).intersects(walls_): c = L([a, f]).intersection(walls_).centroid; bad.add(f'看点隔墙 {name} {r1(c.x)},{r1(c.y)}')
    for q in rocks:
        if back.buffer(.8).contains(D(q[1:3])): bad.add(f'看点贴石 {name}')
    for x, z, *_ in yard:
        if back.buffer(.8).contains(D(x, z)) or L([a, f]).distance(D(x, z)) < 1.4: bad.add(f'看点挨树 {name} {x},{z}')
for b in sorted(bad): print('!!', b)

# ---------- 荷塘 ----------
boatways = [[(-240, 1070), (-240, 1000), (-238, 960), (-236, 925), (-225, 900), (-180, 890)], [(A, 1088), (-216, 1040), (-200, 985), (-178, 972)], [(-248, 926), (-228, 926)], [(-216, 1040), (-140, 1060), (-60, 1091)], [(-236, 925), (-250, 881), (-300, 860), (-420, 840), (-540, 850)], [(-236, 925), (-238, 960)], [(-401, 988), (-400, 1010)], [(-340, 1240), (-312, 1290), (-340, 1350)]]
land_spots = [D(s['at']).buffer(9) for s in spots if s['part'] == '码头']
room = water.buffer(-1.4).difference(U([L(w).buffer(6) for w in boatways] + land_spots + [deck.buffer(2.5), moon.buffer(2)]))
cells = []; x0, z0, x1, z1 = water.bounds; shore = water.boundary; shapely.prepare(shore); shapely.prepare(room)
for k in range(int((z1 - z0) / 4.9)):
    for i in range(int((x1 - x0) / 5.6)):
        x, z = x0 + 5.6 * (i + .5 * (k % 2)), z0 + 4.9 * k
        if not room.contains(D(x, z)): continue
        off = shore.distance(D(x, z)); lush = math.sin(x * .049 + 1.7 * math.sin(z * .033)) + math.sin(z * .058 + .6 + 1.3 * math.sin(x * .035))
        if off < 3 + 6 * max(0, lush) and lush > 1.05 and x > -640: cells.append((x, z))
g = MultiPoint(cells).buffer(4.8).buffer(2).buffer(-2.4).intersection(room).buffer(-.6).buffer(.6)
ponds = [ring_(a, .5) for a in getattr(g, 'geoms', [g]) if a.area > 45]; ponds.append(ring_(P(POOL).buffer(-1.6).difference(B(-500, 940, -492, 947)).buffer(0), .3))
print('荷塘', len(ponds), round(sum(P(p).area for p in ponds)), '水面', round(water.area))

# ---------- 花木 ---------- 都是示意
def rnd(*k): v = math.sin(sum(a * b for a, b in zip(k, (12.9898, 78.233, 37.719)))) * 43758.5453; return v - math.floor(v)
sight = U([L([a, f]).buffer(2.4) for _, a, f in views] + [D(a).buffer(5) for _, a, f in views]); shapely.prepare(sight)
GARDEN = [(-1010, 738), (-104, 739), (-56, 765), (-10, 776), (-10, 1396), (-264, 1396), (-272, 1414), (-300, 1420), (-400, 1420), (-432, 1412), (-432, 1299), (-508, 1299), (-508, 1396), (-745, 1396), (-752, 1464), (-838, 1464), (-846, 1420), (-1010, 1420)]
HUB = [(-1010, 738), (-104, 739), (-56, 765), (-10, 776), (-10, 1396), (-172, 1396), (-172, 1482), (-512, 1482), (-512, 1396), (-745, 1396), (-752, 1464), (-838, 1464), (-846, 1420), (-1010, 1420)]
land = P(GARDEN)
full = U([P(corners(m, 1.6)) for m in real] + [L(r['line']).buffer({'游廊': 2.4}.get(r['part'], 1.6)) for r in runs] + [L(p['line']).buffer(p['wide'] / 2 + .9) for p in paths] + [B(*c).buffer(.8) for c in courts] + [D(s['at']).buffer(6) for s in spots if s['part'] == '码头'] + [deck.buffer(1.5)] + [D(q[1], q[2]).buffer(2) for q in rocks])
hillu = U(list(hill_all.values())); dry = land.difference(U([full, water.buffer(.3)])); open_ = dry.difference(U([hillu.buffer(.5), sight])); shapely.prepare(open_); dry1 = dry.buffer(1); shapely.prepare(dry1)
bank = []
for part in NET:
    for line in [part['ring'], *part['holes']]:
        g = L(line + [line[0]]); q = 3 * rnd(g.length, 1)
        while q < g.length:
            a, b = g.interpolate(max(0, q - .8)), g.interpolate(min(g.length, q + .8)); w = math.atan2(b.y - a.y, b.x - a.x); n = (-math.sin(w), math.cos(w)); k = 1 if water.contains(D(a.x + n[0], a.y + n[1])) else -1
            bank.append((a.x, a.y, math.atan2(n[1] * k, n[0] * k))); q += 3.4
trees = [[x, z, k, s] for x, z, k, s in yard]; shrubs = []; cell = {}
def near(x, z, r): return any(math.dist((x, z), q[:2]) < r + q[2] for i in (-1, 0, 1) for k in (-1, 0, 1) for q in cell.get((int(x // 9) + i, int(z // 9) + k), ()))
def take(x, z, r): cell.setdefault((int(x // 9), int(z // 9)), []).append((x, z, r))
for x, z, *_ in trees: take(x, z, 1.2)
x0, z0, x1, z1 = land.bounds
for i in range(int((x1 - x0) * (z1 - z0) / 60)):
    x, z = x0 + rnd(i, 3.3, 1) * (x1 - x0), z0 + rnd(i, 8.1, 2) * (z1 - z0); luck = rnd(x, z, 4)
    if x < -700 and rnd(i, 5.5) < .45: continue  # 第二批那一片稀一点
    grove = math.sin(x * .023 + 1.2 * math.sin(z * .019)) + math.sin(z * .025 + .7 + math.sin(x * .016))
    if luck < .34:
        if grove < -.9 or not open_.contains(D(x, z).buffer(1.2)) or near(x, z, 3): continue
        take(x, z, 1.2); shrubs.append([r1(x), r1(z), r2(.75 + rnd(x, z) * .4)])
        for j in range(1 + int(rnd(x, z, 8) * 2.6)):
            a, f = j * 1.9 + luck * 9, 1.1 + rnd(j, x) * 1.1; p = (x + math.cos(a) * f, z + math.sin(a) * f)
            if open_.contains(D(p)): shrubs.append([r1(p[0]), r1(p[1]), r2(.5 + rnd(*p) * .4)])
    else:
        if (grove < -.3 and rnd(x, z, 9) < .82) or not open_.contains(D(x, z).buffer(1.9)) or near(x, z, 3.6 if grove > .4 else 5): continue
        take(x, z, 1.9); mix = (luck - .34) / .66; trees.append([r1(x), r1(z), 'pine' if mix < .3 else 'broad' if mix < .72 else 'orchard'])
shy = U([L([a, f]).buffer(5.4) for _, a, f in views]); trees = trees[:len(yard)] + [t for t in trees[len(yard):] if not shy.contains(D(t[:2]))]  # 站在看点上，正面不许有树挡着
willows = []
for x, z, way in bank:
    p = (x - math.cos(way) * (1.5 + rnd(x, z)), z - math.sin(way) * (1.5 + rnd(x, z)))
    if rnd(x, z, 21) < .36 and open_.contains(D(p).buffer(.6)) and all(math.dist(p, q[:2]) > 8 + 9 * rnd(*p) for q in willows) and not near(*p, 3.4): willows.append([r1(p[0]), r1(p[1]), r2(math.atan2(math.cos(way), math.sin(way)))]); take(*p, 2)
    dens = .5 + .5 * math.sin(x * .07 + 1.1 * math.sin(z * .05)) * math.cos(z * .06 - .4); p = (x - math.cos(way) * .5, z - math.sin(way) * .5)
    if rnd(x, z, 5) < (.02 + .15 * dens) * (1 if x > -640 else .4) and dry1.contains(D(p)) and not sight.contains(D(p)) and all(math.dist(p, q[1:3]) > 8 for q in rocks):
        k = ('太湖卧', '太湖墩', '太湖敦')[int(rnd(x, z, 6) * 2.99)]; rock(k, *p, way + 1.57, .42 + .3 * rnd(x, z, 7)); q = (p[0] - math.sin(way) * 1.5, p[1] + math.cos(way) * 1.5)
        if rnd(x, z, 8) < .5 and dry1.contains(D(q)): rock('太湖墩', *q, way, .26 + .16 * rnd(x, z, 9))
print('树', len(trees), '灌木', len(shrubs), '柳', len(willows), '石', len(rocks), '土山', len(hills))
groves = [{'kind': 'bamboo', 'ring': g, 'room': 8} for g in ([[-690, 1064], [-684, 1064], [-684, 1068], [-690, 1068]], [[-548, 930], [-520, 932], [-520, 944], [-546, 944]], [[-288, 1160], [-284, 1160], [-284, 1180], [-288, 1180]], [[-546, 1150], [-538, 1150], [-538, 1190], [-546, 1190]])]
# 停船：每个码头旁边几个备选的岸边点
quays = []
for px, pz in [s['at'] for s in spots if s['part'] == '码头']:
    for x, z, way in sorted((q for q in bank if 6.5 < math.dist(q[:2], (px, pz)) < 24), key=lambda q: math.dist(q[:2], (px, pz)))[:14]:
        w = (math.cos(way), math.sin(way)); c = (x + 2 * w[0], z + 2 * w[1]); quays.append({'line': [[r2(c[0]), r2(c[1])], [r2(c[0] + w[1]), r2(c[1] - w[0])]], 'half': 2})
print('停船备选', len(quays))
r_ = lambda line: [[r1(a), r1(b)] for a, b in line]
plan = {'net': NET, 'pools': [POOL], 'paths': [{**p, 'line': r_(p['line'])} for p in paths], 'runs': [{**r, 'line': [[r2(a), r2(b)] for a, b in r['line']]} for r in runs], 'courts': [[r1(v) for v in c] for c in courts], 'pits': [[r1(a), r1(b), c] for a, b, c in pits], 'pots': [[r1(a), r1(b)] for a, b in pots], 'spots': [{**s, 'turn': round(s['turn'], 4)} for s in spots], 'rocks': rocks, 'shrubs': shrubs, 'trees': [[r1(t[0]), r1(t[1]), *t[2:]] for t in trees], 'willows': willows, 'sights': [[a, f] for _, a, f in views], 'ponds': ponds, 'groves': groves, 'quays': quays,
        'mounds': [{'name': n, 'ring': ring_(g), 'high': h} for n, (h, g) in hills.items()], 'bridges': bridges, 'hub': [list(p) for p in HUB], 'inside': [-1010, 738, -10, 1484], 'box': [-1080, 700, 60, 1540]}

# ---------- 城市数据 ----------
def zone(kind, name, text, poly=None, label=None, **more):
    z = {'kind': kind, 'name': name, 'from': 0, 'text': text, 'poly': poly, 'rough': True}
    if label: z['label'] = label
    z.update(more); return z
bx = lambda a, b, c, d: [[a, b], [c, b], [c, d], [a, d]]; isle = lambda i: ring_(isles[i], .8)
notyet = lambda name, text, poly, label=None: zone('garden', name, text, poly, label, build='trees', quiet=True, mute=True)
zones = [
    zone('garden', '宫门到中和堂', '绮春园的南大门，1809年建成。进门过月牙河，再过二宫门，是迎晖殿和中和堂。次序有据，房屋大小是推测。', bx(-259, 1290, -177, 1450), [A, 1375]),
    zone('garden', '敷春堂', '嘉庆帝的寝宫之一，正殿是前后五间、当中穿堂的工字殿。院子大小照今人整理的旧档，两边小院怎么排是示意。', bx(-291, 1134, -56, 1262), [A, 1210]),
    zone('garden', '涵秋馆和承露台', '东湖西岸，三座七间殿用穿堂连成双工字，东边山坳里是铜仙人承露台。范围照遗址。', bx(-332, 900, -250, 992), [-290, 996]),
    zone('garden', '展诗应律', '专门听戏的小岛，约100米长、60米宽。北面是正殿，南面是戏台和扮戏房。1801年建成。', bx(-432, 922, -356, 980), [-398, 926]),
    zone('garden', '凤麟洲', '东湖里两座小岛，西岛有正殿、敞厅和码头，东岛是小四合院，原是太监值房和膳房。坐船去。', isle(1), [-175, 940]),
    zone('garden', '春泽斋和生冬室', '春泽斋、水心榭、茂悦精舍挨在一起，南边是生冬室。次序有据，准确位置照遗址示意图。', bx(-540, 906, -452, 1002), [-510, 968]),
    zone('garden', '四宜书屋', '1805年建成的一座院子，盛时有房20座58间。院子大小有数，各座房怎么排是示意。', bx(-692, 1010, -629, 1084), [B4, 1050]),
    zone('garden', '澄心堂', '湖中一座大岛，约125米宽、150米长。1814年刚建成，前后殿、东西套间、东西配殿照1850年的图说。', isle(6), [C, 1200]),
    zone('temple', '正觉寺', '1773年建的喇嘛寺，在绮春园南墙外，有后门通园。当时住着达喇嘛2人、小喇嘛40人。占地照遗址。', bx(-508, 1299, -432, 1455), [T, 1390]),
    notyet('清夏斋（约）', '西路的一处，1804年前后。位置只有大概。下一批再做，现在先种着树。', bx(-872, 1068, -828, 1112)), notyet('畅和堂（约）', '西路的一处，1813年前后，临着水。位置只有大概。下一批再做，现在先种着树。', bx(-876, 1250, -844, 1276)),
    notyet('含晖楼（约）', '西南角的一处，园里演武看射箭的地方。位置只有大概。下一批再做，现在先种着树。', bx(-896, 1360, -864, 1380)), notyet('天心水面', '湖中小岛上的五间水榭，前后各有抱厦。建成年代没有查到，留到下一批，现在先种着树。', isle(5), [-392, 1172]),
    zone('water', '绮春园湖面', '几十座小湖、小岛串在一起，和福海那样的大湖不同。岸线照公开地图简化，今天的水岸和1814年未必一样。', [[-540, 815], [-300, 800], [-300, 892], [-540, 892]], [-420, 840], build='trees', bare=True),
    zone('water', '月牙河', '宫门里一道弯弯的小河，上面一座石桥。只查到有「月牙形御河」，弯成什么样、多宽是示意。', ring_(moon, .6), None, quiet=True, bare=True), zone('water', '水心榭前的小池', '水心榭说是南面临水，这里照着留一片小池。大小和形状都是示意。', POOL, None, quiet=True, bare=True)]
zones += [zone('hill', '土山', '挖湖的土堆成的小山。中和堂北、四宜书屋南的土山有记载，别处的位置和所有土山的高低都是示意。', p['ring'], None, quiet=True, mute=True, height=.4) for p in plan['mounds']]
for m in marks: m.pop('_')
city = {
    'name': '绮春园', 'order': 13, 'short': '绮春园', 'title': '绮春园：小岛小园串起来的园子', 'dynasties': ['清'], 'places': ['北京'],
    'lead': '圆明园东南边的园子，由许多小园子合并而成，水面零碎，小岛一座连一座。这里是约1814年的样子，比前面的四十景、长春园晚二三十年。先做了东半边，西边还没有做。',
    'box': [-1040, 700, 1070, 810], 'zones': zones, 'waters': [{'ring': n['ring'], 'holes': n['holes']} for n in NET], 'grids': [], 'rivers': [], 'gates': [], 'walls': [],
    'steps': [{'time': '1814 年前后', 'title': '绮春园', 'text': '绮春园原是怡亲王的赐园，叫交辉园，1770年前后改名归了圆明园，嘉庆年间大修，1809年建成新宫门，算是全盛。这里画约1814年，比四十景（约1783）和长春园（约1790）晚二三十年。1817年的河神庙、道光以后的庄严法界，那时还没有，都不画。'}],
    'walk': {'real': True, 'season': 'summer', 'show': 0, 'start': [A, 1430], 'look': 180, 'steps': ['绮春园'], 'streets': 'walled', 'shops': 0, 'dress': 'qing', 'outer': 'brick', 'palace': 'brick', 'court': 'brick', 'night': ['isle'],
             'skyline': [{'name': '西山', 'from': 225, 'to': 318, 'high': 1.5}, {'name': '军都山', 'from': 322, 'to': 392, 'high': 1}],
             'bridges': [], 'notes': {'街上': '园里的石子路。来往的是太监、宫女、侍卫和干活的匠役，正觉寺里是喇嘛，没有老百姓。路怎么走、小桥架在哪多照今天的遗址路网，清代是不是这样没有核到。', '城外': '水把园子分成一座座小岛，土山和树又把一处处院子隔开。水岸照公开地图简化；树、小路和多数土山是示意。'},
             'marks': marks, 'views': [{'name': n, 'from': 0, 'at': [r1(v) for v in a], 'face': [r1(v) for v in f], **still.get(n, {})} for n, a, f in views]},
    'compare': {'outline': [list(p) for p in HUB], 'palace': [-247, 1134, 58, 128], 'size': '约 0.7 平方公里', 'step': 0},
    'sizes': [
        {'what': '全园', 'value': '约70公顷，照北边长春园的南墙和自定的东、西、南墙圈出来的，园墙走向没有查到图', 'basis': '示意'},
        {'what': '敷春堂中路、西路', 'value': '南北190米，东西140米；东路南北200米、东西130米', 'basis': '文献'},
        {'what': '四宜书屋院子', 'value': '大门到北墙75.04米，东西62.72米', 'basis': '文献'},
        {'what': '正觉寺', 'value': '墙内约12660平方米，三圣殿约28×13米，文殊亭约13米见方，最上楼约30×11米', 'basis': '遗址'},
        {'what': '展诗应律岛、涵秋馆岛', 'value': '约100×60米；约200×60米', 'basis': '文献'},
        {'what': '别的房屋的宽、深，所有房屋的高', 'value': '多数只查到几间，照同类的园林房屋估', 'basis': '推测'},
        {'what': '小路、小桥、土山高低、花木', 'value': '照今天的路网和地形摆，清代的样子没有查到', 'basis': '示意'}],
    'roof': 'grey',
    'note': '这里按真实大小做，没有缩小。有出处的：宫门三间、月牙河、迎晖殿、中和堂、敷春堂的次序，敷春堂的工字殿，涵秋馆的双工字，展诗应律的岛和戏台，四宜书屋院子的大小，澄心堂前后殿和套间，正觉寺各殿的位置和占地。推测的：房屋的宽深高低、门窗、彩画、屋里的摆设、佛像和铜仙人的样子。示意的：东、西、南三面园墙，小路和小桥，名字查到但不知道在哪的小斋，花木和太湖石。惠济祠、河神庙（1817年）和庄严法界（道光以后）没有画。园子1860年被英法联军烧毁，正觉寺大体留了下来，后来又残损。',
    'source': '今人整理的绮春园各景说明和样式雷图、旧档转述（逐条网址见代码仓库 docs/长春园/资料.md 第十一节）；嘉庆帝《绮春园记》、绮春园三十景诗的次序；湖和岛的位置按开放街道地图（© 开放街道地图贡献者）的网页简化重画',
}
flat = lambda m: re.sub(r'\s+', '', m[0]).replace(',', ', ')
for z in zones:
    if not 15 <= len(z['text']) <= 80: print('字数', z['name'], len(z['text']))
for m in marks:
    if m.get('text') and len(m['text']) > 90: print('长', m['name'], len(m['text']))
print('说明', len(city['steps'][0]['text']), '房子', len(marks), '成批', len(spots), '名胜', len(views))
open(REPO + 'src/cities/绮春园.json', 'w', encoding='utf-8', newline='\n').write(re.sub(r'\[[\s\d.,\-\[\]]*\]', flat, json.dumps(city, ensure_ascii=False, indent=1)))
json.dump(plan, open(REPO + 'src/lib/timeline/walk-qichun-plan.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))

# ---------- 小样 ----------
from PIL import Image, ImageDraw
K = 3; O = (-1030, 720); X = lambda p: ((p[0]-O[0])*K, (p[1]-O[1])*K); im = Image.new('RGB', (1040*K, 770*K), (150, 170, 110)); d = ImageDraw.Draw(im)
for n in NET:
    d.polygon([X(p) for p in n['ring']], fill=(110, 150, 180))
    for h in n['holes']: d.polygon([X(p) for p in h], fill=(150, 170, 110))
d.polygon([X(p) for p in POOL], fill=(110, 150, 180))
for p in ponds: d.polygon([X(q) for q in p], fill=(70, 130, 80))
for c in courts: d.rectangle([X(c[:2]), X(c[2:])], fill=(190, 185, 175))
for h in plan['mounds']: d.polygon([X(p) for p in h['ring']], fill=(100, 130, 70))
for p in paths: d.line([X(q) for q in p['line']], fill=(225, 210, 165), width=max(2, int(p['wide']*K)), joint='curve')
for b in bridges: c, s = math.cos(b['turn']), math.sin(b['turn']); h = b['length']/2; d.line([X((b['x']-c*h, b['z']+s*h)), X((b['x']+c*h, b['z']-s*h))], fill=(200, 40, 30), width=int(b['wide']*K))
for r in runs: d.line([X(q) for q in r['line']], fill={'院墙': (255, 255, 255), '游廊': (150, 40, 30)}.get(r['part'], (230, 90, 140)), width=int({'游廊': 2.9}.get(r['part'], .8)*K))
for m, _ in foot: d.polygon([X(p) for p in corners(m)], outline=(20, 20, 20), fill=(80, 80, 90))
for s in spots:
    if s['part'] == '码头': x, y = X(s['at']); d.ellipse([x-7, y-7, x+7, y+7], fill=(200, 120, 40))
for q in trees: x, y = X(q[:2]); d.ellipse([x-5, y-5, x+5, y+5], fill=(30, 90, 40))
for q in willows: x, y = X(q[:2]); d.ellipse([x-5, y-5, x+5, y+5], fill=(90, 160, 60))
for q in rocks: x, y = X(q[1:3]); d.ellipse([x-3, y-3, x+3, y+3], fill=(60, 80, 90))
for _, a, b in views: d.line([X(a), X(b)], fill=(255, 0, 0), width=2)
im.save(HERE + 'shots/平面.png'); im.resize((1040*2, 770*2), Image.LANCZOS).save(HERE + 'shots/平面小.png')
