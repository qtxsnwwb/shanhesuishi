"""绮春园第二批（约 1814 年）要新做的件。写成 public/walk/marks/qichun-b.bin，和第一批的 qichun.bin 一起用。依据全在 docs/长春园/资料.md 第 12 节。
有出处的：含晖楼上下各七间、前面有月台；畅和堂五间两卷；凤麟洲正殿七间两卷；澄心堂五间两卷；天临海镜是重檐十字亭；清夏斋池边有四方的流杯亭；袭矩亭是方胜形（两个方块斜着叠）；天心水面、招凉榭是五间敞厅；南园的南门是一座城关，北匾「排青幌」、南匾「护松扉」；生冬室、春泽斋后抱厦五间；天王殿里弥勒居中，四天王金盔戎装。
推测的：所有宽深高低、门窗花样、彩画、陈设、塑像的样子。塑像一律披袍穿甲，只做大形，不刻眉眼。
坐标同 marks_late_lib：x 东、y 上、z 南，正面朝 +z。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from marks_qichun import *  # noqa: E402,F401,F403
from marks_changchun import apron, openhall  # noqa: E402
from marks_changchun2 import pass_  # noqa: E402
from marks_sijing2 import seat_of_state  # noqa: E402

HERE2 = Path('D:/Projects/myProject/虹桥试做/绮春园/二批')
if HERE2.exists():
    kit.WORK = buildings_lib.WORK = HERE2
    Y_.KEEP = HERE2 / 'clay'
    Y_.KEEP.mkdir(exist_ok=True)
PORCH5 = (5, 18.0, 4.0, 3.55)  # 五间的后抱厦
LOU = dict(n=7, w=25.2, d=8.8, h1=3.9, h2=3.2)


# ---------- 含晖楼 ----------
def lou_room(S, w, d, h, porch, X):
    """楼下：当中一座宝座，两边弓架、箭插。这里是皇子练骑射的地方，摆法是示意。"""
    seat_of_state(S, -1.2, .3, 4.0, 2.2)
    for s in (1, -1):
        bows(S, s * 6.6, -d / 2 + .75, 7 + s)
        table(S, s * 6.6, .5, 1.9, .6, .84)
        for z in (-.9, .9):
            chair_(S, s * 9.6, z, -s * math.pi / 2)


def bows(S, x, z, seed=1):
    """弓架：两根立柱，横着几张弓；旁边一只箭插。"""
    with S.at(x, 0, z):
        for a in (1, -1):
            S.box('timber', .08, 1.9, .08, (a * 1.0, 0, 0), color=HUA, skip='b')
            S.box('timber', .10, .08, .6, (a * 1.0, 0, 0), color=HUA, skip='b')
        for y in (.55, 1.05, 1.55):
            S.box('timber', 2.1, .05, .06, (0, y, 0), color=HUA, skip='')
            p = Part()
            pts = [(-.86 + 1.72 * i / 10, y + .10 + .20 * math.sin(math.pi * i / 10), .08) for i in range(11)]
            for a, b in zip(pts, pts[1:]):
                p.beam(a, b, .035, .035)
            S.put('timber', p, color=0x5a2f1c)
            S.box('timber', 1.74, .010, .010, (0, y + .10, .08), color=0xcfc3a4, skip='')
        S.block(0, 0, 2.2, .5, 1.9)
        with S.at(1.5, 0, 0):
            S.put('timber', once(('qc2', 'quiver'), lambda: Part().lathe([(.12, 0), (.14, .75), (.11, .75), (.10, .3), (0, .3)], 12)), color=0x6d2f22)
            for i in range(6):
                a = i * 1.05
                S.box('timber', .014, .95, .014, (.05 * math.cos(a), .3, .05 * math.sin(a)), color=0xb79a68, skip='b')
                S.box('tint', .035, .16, .012, (.05 * math.cos(a), 1.08, .05 * math.sin(a)), a, color=0xe2dccb)
            S.block(0, 0, .3, .3, .8)


def target(S):
    """箭靶：木架绷一块布，当中一个红心。样子是示意。"""
    for a in (1, -1):
        S.box('timber', .10, 2.3, .10, (a * .85, 0, 0), color=TAN, skip='b')
        S.box('timber', .10, .10, 1.0, (a * .85, 0, 0), color=TAN, skip='b')
        S.put('timber', Part().beam((a * .85, .1, -.45), (a * .85, 1.5, 0), .06, .06), color=TAN)
    for y in (.35, 2.15):
        S.box('timber', 1.8, .08, .08, (0, y, 0), color=TAN, skip='')
    S.box('tint', 1.56, 1.72, .03, (0, .43, 0), color=0xd9cfb8, skip='')
    disc = lambda r: Part().lathe([(0, 0), (r, 0), (r, .012), (0, .012)], 8 if S.far else 24)
    for r, z, c in ((.52, .03, 0x3a3f4a), (.36, .055, 0xd9cfb8), (.17, .08, 0xa8382a)):
        S.put('tint', disc(r), (0, 1.29, z), spin('x', math.pi / 2), color=c)
    S.block(0, 0, 1.9, .5, 2.3)


# ---------- 亭子 ----------
def cross(S, two=True, a=4.4, r=5.0, h=3.3, base=.5):
    """十字亭：四面各伸出一小间，像一个「十」字，四面都能走。two 是两重檐：当中再升起一个方顶。"""
    k = a / 2
    for i in range(2):
        with S.at(0, -.012 * i, 0, i * math.pi / 2):
            plinth(S, a + 1.4, 2 * r + 1.4, base, wide=2.6)
    with S.at(0, base, 0):
        for i in range(4):
            with S.at(0, 0, 0, i * math.pi / 2):
                for x in (-k, k):
                    post(S, x, r, h, .16)
                    S.block(x, r, .32, .32, h)
                post(S, k, k, h, .18)
                S.block(k, k, .36, .36, h)
                beams(S, np.array([-k, k]), r, h, 0, .55, small=False, over=.09)
                fringe(S, (-k + .16, r), (k - .16, r), h - .36)
                for s in (1, -1):
                    beams(S, np.array([k, r]) if s > 0 else np.array([-r, -k]), k, h, s * math.pi / 2, .55, small=False, over=.09)
                    p, q = (s * k, r - .16), (s * k, k + .18)
                    fringe(S, *((p, q) if s > 0 else (q, p)), h - .36)
                    low_rail(S, *((p, q) if s > 0 else (q, p)))
        for i in range(2):
            with S.at(0, 0, 0, i * math.pi / 2):
                S.box('q-lacquer', a - .1, .05, 2 * r - .1, (0, h - .05 - .004 * i, 0), skip='tlrkf')
                S.box('q-paint', a, .24, 2 * r, (0, h, 0), skip='tb')
                with S.at(0, h + .30, 0, math.pi / 2):
                    juan(S, 2 * r, a, 'xie', .95, gable='white', gcolor=CREAM, step=.40)
        if two:
            q = a - .5
            for i in range(4):
                S.box('q-lacquer', q, 1.5, .08, Y(i * math.pi / 2) @ A(0, h + .9, q / 2 - .05), i * math.pi / 2, skip='tbk')
                beams(S, np.array([-q / 2, q / 2]), q / 2, h + 2.62, i * math.pi / 2, .5, small=False, over=.06)
            with S.at(0, h + 2.66, 0):
                tent(S, 4, q / math.sqrt(2), 1.9, 1.0)
        else:
            S.block(0, 0, a, a, h + 1.6, h + .2)


def flow(S, r=2.9, h=3.2, base=.5):
    """流杯亭：四方亭，当中铺一块大石，凿出一道弯来弯去的浅水沟。水沟的花样是示意。"""
    w = 2 * r
    plinth(S, w + 1.5, w + 1.5, base, wide=2.0)
    with S.at(0, base, 0):
        for i in range(4):
            with S.at(0, 0, 0, i * math.pi / 2):
                for x in (-r, -r * .40, r * .40):
                    post(S, x, r, h, .14)
                    S.block(x, r, .28, .28, h)
                beams(S, np.array([-r, r]), r, h, 0, .52, small=False, over=.08)
                fringe(S, (-r * .40 + .14, r), (r * .40 - .14, r), h - .34)
                for s in (1, -1):
                    low_rail(S, (min(s * r, s * r * .40) + .14, r), (max(s * r, s * r * .40) - .14, r))
        S.box('q-lacquer', w - .1, .05, w - .1, (0, h - .04, 0), skip='tlrkf')
        S.box('q-paint', w, .22, w, (0, h, 0), skip='tb')
        with S.at(0, h + .22, 0):
            tent(S, 4, r * math.sqrt(2), 2.4, .95)
        S.box('lime', 3.9, .10, 3.9, color=0xb7b3a6, skip='b')
        if S.far:
            return
        pts = [(1.95, -1.35), (.9, -1.35), (.55, -1.0), (.9, -.6), (1.35, -.25), (1.1, .25), (.45, .2), (.1, -.4), (-.3, -1.2), (-.95, -1.35), (-1.4, -.8), (-1.0, -.2), (-.45, .15), (-.6, .75), (-1.25, .8), (-1.45, 1.25), (-.9, 1.5), (0, 1.1), (.7, .95), (1.3, 1.35), (1.95, 1.35)]
        for _ in range(2):
            q = [pts[0]]
            for a, b in zip(pts, pts[1:]):
                q += [(a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75)]
            pts = q + [pts[-1]]
        side = lambda f: [(p[0] - (b[1] - a[1]) / (math.dist(a, b) or 1) * f, p[1] + (b[0] - a[0]) / (math.dist(a, b) or 1) * f) for p, a, b in zip(pts, [pts[0]] + pts[:-1], pts[1:] + [pts[-1]])]
        for wide, y, paint, col in ((.17, .102, 'lime', 0x8b877b), (.115, .106, 'tint', 0x47605c)):
            p, L, R = Part(), side(-wide), side(wide)
            for i in range(len(pts) - 1):
                f = [(L[i][0], y, L[i][1]), (L[i + 1][0], y, L[i + 1][1]), (R[i + 1][0], y, R[i + 1][1]), (R[i][0], y, R[i][1])]
                n = np.cross(np.subtract(f[1], f[0]), np.subtract(f[2], f[0]))[1]
                p.quad(*(f if n > 0 else f[::-1]))
            S.put(paint, p, color=col)


def twin(S, R=3.3, c=2.0, h=3.1, base=.5):
    """方胜亭：两个斜放的方亭叠在一起，当中不隔。R 是一个方亭中心到角，c 是它的中心离正中多远。"""
    half, t = R / math.sqrt(2), math.pi / 4
    for s in (1, -1):
        with S.at(s * c, -.01 * (s > 0), 0, t):
            plinth(S, 2 * half + 1.4, 2 * half + 1.4, base, steps_=False)
    for f in (0, math.pi):
        with S.at(0, 0, 0, f):
            S.box('lime', 3.0, base, 1.9, (0, 0, R - c + .75), color=BASE, skip='bk')
            S.block(0, R - c + .75, 3.0, 1.9, base)
            stairs(S, 0, R - c + 1.7, 3.0, base, .9, n=3)
    part = 2 * half * c / R  # 靠里的两边只有这么长，再往里就进了另一座
    with S.at(0, base, 0):
        for s in (1, -1):
            with S.at(s * c, 0, 0, t + (0 if s > 0 else math.pi)):
                # 转过四十五度以后，外头的两面是 +z、+x，靠里的两面是 -z、-x
                for i, (a, b) in enumerate(((-half, half), (-half, half), (-half, -half + part), (half - part, half))):
                    with S.at(0, 0, 0, i * math.pi / 2):
                        post(S, a, half, h, .15)
                        S.block(a, half, .3, .3, h)
                        beams(S, np.array([a, b]), half, h, 0, .52, small=False, over=.08)
                        fringe(S, (a + .15, half), (b - .15, half), h - .34)
                        if i < 2:
                            low_rail(S, (a + .15, half), (b - .15, half))
                S.box('q-lacquer', 2 * half - .1, .05, 2 * half - .1, (0, h - .04 - .004 * (s > 0), 0), skip='tlrkf')
                S.box('q-paint', 2 * half, .22, 2 * half, (0, h, 0), skip='tb')
                with S.at(0, h + .22 + .02 * (s > 0), 0):
                    tent(S, 4, R, 2.0, .85)


# ---------- 城关 ----------
def castle(S):
    """南园南门的城关：小城台，一个券洞，台上三间小楼；朝南「护松扉」，朝北「排青幌」。"""
    pass_(S)
    plaque(S, '護松扉', 3.52, 3.02, .55, flat=True)
    with S.at(0, 0, 0, math.pi):
        plaque(S, '排青幌', 3.52, 3.02, .55, flat=True)


def hung(S, words, y, z, high=.8):
    """亭子、抱厦的匾从里头看得见背面，背后要有一块板。"""
    sign(S, words, y, z, high)
    S.box('timber', high * len(words) * .92 + .24, high + .24, .05, (0, y - .12, z - .02), color=0x4a2c20, skip='f')


# ---------- 屋里 ----------
def study7(S):
    """清夏斋前殿：1814 年还是读书的地方，两头书架，当中长案，东西梢间坐榻。摆法是示意。"""
    with S.at(0, BASEH + .02, 0):
        W = SEVEN['w']
        table(S, 0, -.9, 2.4, .7, .84, color=TAN)
        if S.far:
            return
        chair_(S, 0, -1.6)
        book(S, -.8, .84, -.9, 5)
        book(S, .8, .84, -.85, 3, .3, 2)
        vase(S, .3, .84, -1.0, .55, 0xb9c4bd)
        for s in (1, -1):
            for z in (-1.8, 0, 1.8):
                shelf_(S, s * (W / 2 - .5), z, 1.7, 2.1, -s * math.pi / 2, int(9 + s + z * 3))
            for x in (4.6, 6.6):
                shelf_(S, s * x, -2.5, 1.7, 2.1, 0, int(20 + s + x))
            couch(S, s * 9.6, -1.9, 2.4)
            table(S, s * 5.6, .7, 1.5, .62, .82)
            chair_(S, s * 5.6, 0)
            book(S, s * 5.3, .82, .7, 4, 0, 3)


def seats5(S):
    """畅和堂、澄心堂这种两卷的殿：后一卷正中坐榻、屏风，两边桌椅、书架。摆法是示意。"""
    with S.at(0, BASEH + .02, 0):
        W = FIVE['w']
        if S.far:
            S.box('timber', 2.6, .9, 1.0, (0, 0, -3.4), color=HUA)
            return
        folds(S, -3.3, 3.2, 2.2, 0, 3)
        couch(S, 0, -2.4, 2.8)
        for s in (1, -1):
            censer(S, s * 2.1, -2.2)
            for z in (-3.2, -1.4):
                shelf_(S, s * (W / 2 - .5), z, 1.7, 2.1, -s * math.pi / 2, int(30 + s + z * 3))
            table(S, s * 5.6, -4.3, 2.2, .5, .86, color=TAN)
            vase(S, s * 5.6, .86, -4.3, 1.1, (0x5d7f92, 0xb65b4a)[s > 0])
            for z in (1.7, 3.5):
                chair_(S, s * (W / 2 - 1.0), z, -s * math.pi / 2)
            table(S, s * (W / 2 - 1.0), 2.6, .5, .5, .76)


# ---------- 天王殿 ----------
def armoured(S, at, k, robe, mail, turn):
    """一尊天王：长袍、甲裙、胸甲、护肩、护颈的头盔，外头披一条宽帛。手里拿什么没有查到，手都拢在披帛里。"""
    with S.at(at[0], at[1], at[2], turn):
        n = 10 if S.far else 60
        q = (k, k, k)
        S.put('q-gilt', Y_.clay_part('坐像头', 60 if S.far else 1100, head_clay), (0, .70 * k, 0), scale=(.72 * k,) * 3)
        S.put('tint', mantle(n, cut=GOWN), scale=q, color=robe)
        if S.far:
            return
        S.put('tint', mantle(n, rows=(2, 6), out=1.07, cut=GOWN), scale=q, color=mail)  # 甲裙
        S.put('tint', mantle(n, rows=(5, 9), out=1.07, cut=GOWN), scale=q, color=mail)  # 胸甲
        for rows, out in (((4, 6), 1.12), ((2, 4), 1.085)):  # 腰带、甲裙的金边
            y0, y1 = GOWN[rows[0]][0], GOWN[rows[1] - 1][0]
            S.put('q-gilt', mantle(n, rows=rows, out=out, cut=GOWN), (0, (y0 + (y1 - y0) * .42) * k, 0), scale=(k, k * .16, k), color=None) if rows == (4, 6) else None
        for s in (1, -1):  # 护肩：三层往外翻的甲片
            for i in range(3):
                S.put('q-gilt' if i == 0 else 'tint', once(('qc2', 'pauldron'), lambda: Part().lathe([(.02, .10), (.10, .075), (.155, 0), (.16, -.03), (.13, -.02)], 14)), (s * (.255 + .035 * i) * k, (1.36 - .10 * i) * k, 0), spin('z', -s * (.35 + .22 * i)), scale=(k * .92, k * 1.1, k * 1.25), color=None if i == 0 else mail)
        p = Part()  # 披帛：从肩后搭到身前，两头垂下来
        for s in (1, -1):
            pts = [(s * .10, 1.50, -.20), (s * .30, 1.44, -.02), (s * .33, 1.24, .20), (s * .20, 1.00, .31), (s * .16, .70, .345), (s * .20, .34, .39)]
            for _ in range(2):
                pts = [pts[0]] + [tuple(u * w + v * (1 - w) for u, v in zip(a, b)) for a, b in zip(pts, pts[1:]) for w in (.75, .25)] + [pts[-1]]
            way = np.gradient(np.array(pts, float), axis=0)
            rings = []
            for i, (c, w) in enumerate(zip(np.array(pts, float), way)):  # 一条带子：正面一直朝外，宽窄慢慢变，不分节
                out = np.array([c[0], max(0, c[1] - 1.2), c[2]])
                side = np.cross(w, out)
                side = side / np.linalg.norm(side)
                out = np.cross(side, w)
                out = out / np.linalg.norm(out) * .014
                side = side * (.05 + .02 * i / len(pts))
                rings.append([(c + a * side + b * out) * k for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))])
            for a, b in zip(rings, rings[1:]):
                for j in range(4):
                    p.quad(*(tuple(v) for v in (a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j])))
            p.quad(*(tuple(v) for v in rings[-1]))
        S.put('tint', p, color=0x9c6f28)
        S.put('q-gilt', once(('qc2', 'helm'), lambda: Part().lathe([(.152, 0), (.160, .015), (.150, .035), (.142, .09), (.105, .165), (.045, .205), (.030, .23), (.045, .26), (.012, .33), (0, .34)], 20)), (0, 1.735 * k, 0), scale=q)
        S.put('tint', once(('qc2', 'nape'), lambda: Part().lathe([(.150, .02), (.175, -.10), (.215, -.20)], 16, math.pi * .55, math.pi * 1.45)), (0, 1.735 * k, -.01 * k), scale=q, color=mail)
        S.put('q-gilt', once(('qc2', 'boss'), lambda: Part().lathe([(.075, 0), (.06, .025), (0, .035)], 14)), (0, 1.27 * k, .275 * k), spin('x', math.pi / 2), scale=q)


def heavenly(S):
    """天王殿里：正中弥勒坐像，东西两边各两尊天王，都站在石座上。谁站哪一边照通行的次序，是示意。"""
    with S.at(0, BASEH + .02, 0):
        with S.at(0, 0, -.7):
            sumeru(S, 2.3, 1.5, .8, 'lime', 0xa9563c)
            S.block(0, 0, 2.6, 1.8, 2.9)
            lotus_seat(S, .82, .32, None, at=(0, .8, 0))
            sitter(S, (0, 1.10, 0), .92, 0xa8382a)
            halo(S, 1.95, -.56, .95)
            table(S, 0, 1.5, 1.9, .5, .9, color=0x8c2f20)
            if not S.far:
                censer_ = once(('qc', 'lu'), lambda: Part().lathe([(.10, 0), (.20, .08), (.22, .20), (.19, .22), (0, .16)], 14))
                S.put('pot', censer_, (0, .9, 1.5), color=0x8a6a35)
        for s, z, robe, mail in ((1, 1.05, 0xb7b2a4, 0x4d5c6e), (1, -1.05, 0x2f5570, 0x6d5a34), (-1, 1.05, 0x3c6249, 0x5a4a3a), (-1, -1.05, 0x8c3226, 0x454f5a)):
            with S.at(s * 5.0, 0, z):
                sumeru(S, .95, 1.25, .55, 'lime', 0xb7b3a6)
                S.block(0, 0, 1.25, 1.55, 3.0)
            armoured(S, (s * 5.0, .55, z), 1.24, robe, mail, -s * math.pi / 2)


if __name__ == '__main__':
    M = Marks('qichun-b', '绮春园第二批', 'ming')
    M.more = {'names': Q.NAMES}
    big = lambda w, h=7: ((w * .55, h * 1.05, w * 1.25), (0, h * .42, 0))
    M.add('含晖楼', longlou, [big(28, 12), ((1.6, 2.4, 11), (0, 1.8, 0), 26)], look='红红步', terrace=5.6, room=lou_room, **LOU)
    M.add('堂五卷', hall, [big(20, 9), ((22, 6, 9), (0, 3, 0))], rolls=2, top='xuan', **{**FIVE, 'd': 13.6})
    M.add('堂七卷', hall, [big(28, 9)], rolls=2, top='xuan', **{**SEVEN, 'd': 13.6})
    M.add('抱厦五', annex, [big(19, 7)], size=PORCH5)
    M.add('敞厅五', openhall, [big(19, 7)], n=5, w=17.2, d=7.2, h=3.7, base=BASEH)
    M.add('重檐十字亭', cross, [big(12, 10), ((14, 12, 14), (0, 4, 0))])
    M.add('十字亭', cross, [big(12, 8)], two=False)
    M.add('流杯亭', flow, [big(8, 7), ((1, 3.4, 5.4), (0, .4, 0))])
    M.add('方胜亭', twin, [big(12, 7), ((3, 14, 12), (0, 2, 0))])
    M.add('城关', castle, [big(10, 10)])
    M.add('箭靶', target, [((2, 2, 5), (0, 1.2, 0))])
    M.add('陈设斋', study7, [((3, 5, 10), (0, 1.2, 0))])
    M.add('陈设榻', seats5, [((3, 5, 10), (0, 1.2, 0))])
    M.add('天王像', heavenly, [((2, 3.4, 9), (0, 1.8, 0)), ((1.2, 2.6, 0), (5, 2.0, .2)), ((-1.0, 3.0, 3.2), (-5, 2.0, 0))])
    A5, P0 = (BASEH + PORCH[3] - .95, PORCH[2] / 2 + .14), ((1, 4.2, 9), (0, 3.6, 3))
    for tail, words, y, z in (('清夏斋', '清夏齋', *HANG['七']), ('畅和堂', '暢和堂', BASEH + 4.1 - 1.0, 6.8 + .16), ('含晖楼', '含暉樓', .6 + LOU['h1'] - .95, LOU['d'] / 2 + .14), ('天临海镜', '天臨海鏡', .5 + 3.3 - .92, 5.14), ('寄情咸畅', '寄情咸暢', .5 + 3.2 - .9, 3.02),
                              ('延寿寺', '延壽寺', *HANG['三']), ('延英论道', '延英論道', .5 + 3.5 - .92, 3.14), ('招凉榭', '招涼榭', *A5), ('天心水面', '天心水面', *A5), ('玩鹤亭', '玩鶴亭', *A5), ('畅惠轩', '暢惠軒', *HANG['五']), ('含淳堂', '含淳堂', *A5), ('春泽斋', '春澤齋', *A5), ('凤麟洲', '鳳麟洲', *A5), ('蔚藻堂', '蔚藻堂', *HANG['五']), ('茂悦精舍', '茂悦精舍', *HANG['五']), ('生冬室', '生冬室', *A5), ('水心榭', '水心榭', .5 + 3.5 - .92, 3.14), ('鉴碧亭', '鑒碧亭', .5 + 3.3 - .8, 3.62), ('四宜门', '四宜書屋', .30 + 3.1 - .86, 2.64), ('环翠门', '環翠門', .30 + 3.1 - .86, 2.64)):
        M.add('匾' + tail, hung, P0, words=words, y=y, z=z, high=.62 if tail in ('寄情咸畅', '鉴碧亭', '四宜门', '环翠门') else .8)
    if 'join' in args():
        M.only = None
    M.save({})
