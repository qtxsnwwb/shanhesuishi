"""各朝女装的外层，复用原衣的骨架和布料。先 node scripts/walk/blender/npc_forms.cjs 临时目录，
再 blender -b --factory-startup -t 3 -P scripts/walk/blender/npc_drape.py -- forms=临时目录。
坐标按米。额外布片的 u 整数部分从 2 起标记衣料，分数部分及 v 是布面坐标。
"""
from pathlib import Path
import sys
import json
import math
import numpy as np
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).parent))
import kit as k
import pack

PI = math.pi
sin, cos = math.sin, math.cos
COAT, PLEAT, BELT, LINING, METAL, TRIM, SILK = range(2, 9)
HEIGHTS = [.03, .36, .60, .75, .9, 1.02, 1.1, 1.2, 1.275, 1.35, 1.39, 1.44]
WIDTH = [.218, .19, .174, .164, .152, .141, .145, .161, .173, .194, .183, .084]
DEPTH = [.205, .174, .161, .143, .122, .122, .116, .121, .122, .106, .099, .076]


def fit(data, width=WIDTH, depth=DEPTH):
    # 用衣身而非手臂、披帛量胸腰围。按水平截面求最外层，平滑掉底衣的小褶。
    p = np.array(data['position']).reshape(-1, 3)
    ids = np.array(data['index']).reshape(-1, 3)
    b = np.array(data['bone']).reshape(-1, 4)
    a = np.array(data['load']).reshape(-1, 4)
    arm = np.sum(a*((b >= 3) & (b <= 6)), axis=1)
    tree = BVHTree.FromPolygons(p.tolist(), ids[arm[ids].mean(axis=1) < 75].tolist(), all_triangles=True)
    radii = np.zeros((150, 80))
    for j in range(len(radii)):
        h = j*.01
        rx = np.interp(h, HEIGHTS, width)
        rz = np.interp(h, HEIGHTS, depth)
        for i in range(80):
            phi = i*PI/40
            x, z = sin(phi), cos(phi)
            ref = 1/math.hypot(x/rx,z/rz)
            pt = tree.ray_cast((x*(ref+.019),h,z*(ref+.019)),(-x,0,-z),.065)[0]
            radii[j,i] = max(ref-.009, math.hypot(pt.x,pt.z)) if pt else ref
    for axis in (0,1):
        radii = .52*radii+.24*np.roll(radii,1,axis)+.24*np.roll(radii,-1,axis)
    return radii


def cut(era, variant, far, r):
    verts, faces, uv = [], [], []

    def at(t,h,ease):
        a = t*40/PI % 80
        i,j = int(a), int(h*100)
        u,v = a-i,h*100-j
        radius = (1-v)*((1-u)*r[j,i]+u*r[j,(i+1)%80])+v*((1-u)*r[j+1,i]+u*r[j+1,(i+1)%80])
        rad = radius + .011 + ease
        return rad*sin(t), -rad*cos(t), h

    def sheet(tone,n,m,fn):
        if far:
            n,m = max(2,n//2),max(2,m//2)
        for j in range(m+1):
            for i in range(n+1):
                u,v = i/n,j/m
                t,h,e = fn(u,v)
                verts.append(at(t,h,e))
                uv.append((tone+.05+.9*u,v))
                if i and j:
                    b = len(verts)-1
                    f = (b-n-2,b-n-1,b,b-1)
                    if t < fn(max(0,u-.001),v)[0]:
                        f = f[::-1]
                    faces.append(f)

    def wrap(y,width,tone=BELT,slope=0.,ease=.009):
        sheet(tone,44,4,lambda u,v: (2*PI*u,y+(v-.5)*width+slope*sin(2*PI*u),ease+.002*sin(v*PI)))

    def ribbons(top,drop,tone=BELT,offset=.0):
        for side in (-1,1):
            sheet(tone,4,14,lambda u,v: (offset+side*(.025+(1-v)*.28+.052*sin(6*v))+(u-.5)*.22,
                  top-(1-v)*(drop+.041*side)+.014*side*(u-.5)*(1-v),.029+.011*(1-v)*sin(v*9)))
        sheet(METAL,6,5,lambda u,v:(offset+.20*(u-.5),top+.029*(v-.5),.039))

    def open_coat(bottom,tone,split=.17,flare=.3,curve=.0):
        # 左右两幅，肩头收进衣领，腋下开衩。v 为纵向，u 从前襟绕到后背。
        for s in (-1,1):
            def panel(u,v):
                t = split+flare*(1-v)**2
                t += (PI-t)*u
                side = sin(t)**4
                top = 1.442-.055*side-.022*max(0,cos(t))
                low = bottom + curve*sin(t)**2 + .012*sin(7*t)
                h = low+(top-low)*v
                return s*t,h,.002+.009*(1-v)*cos(t*14+v)+.009*(1-v)**2-.009*v**8
            sheet(tone,24,17,panel)

    if era == 'han':
        if variant == 0:
            wrap(1.028,.068,TRIM)
            ribbons(1.03,.39,BELT,-.49)
        elif variant == 1:
            # 斜绕的衣缘从腰际绕到左侧下摆。
            sheet(COAT,56,16,lambda u,v: ((u-.5)*2*PI,1.047-(1-v)*(.44+.23*sin(2*PI*u-PI)),.006+.005*cos(12*PI*u)))
            wrap(.606,.062,TRIM,-.23,.019)
            wrap(1.032,.06,BELT)
        else:
            open_coat(.61,TRIM,.28,.75,.135)
            wrap(1.022,.048,SILK)
    elif era == 'jin':
        if variant == 0:
            wrap(1.048,.046,SILK)
            ribbons(1.044,.61,SILK,-.22)
        elif variant == 1:
            open_coat(.31,LINING,.17,.82,.20)
            ribbons(1.045,.57,TRIM)
        else:
            for i in range(8):
                sheet(SILK,8,10,lambda u,v: ((i+u)*PI/4+.04*sin(v*5),1.035-(1-v)*(.205+.24*(1-abs(u*2-1))),.013+.008*sin(u*PI)))
            wrap(1.042,.058,TRIM)
            ribbons(1.03,.64,BELT,.38)
    elif era == 'tang':
        high = [1.19,1.205,1.157][variant]
        wrap(high,.060 if variant!=2 else .092,BELT,0,.022)
        if variant == 1:
            open_coat(1.205,TRIM,.28,.09,.007)
        if variant != 2:
            ribbons(high,.49 if variant else .35,SILK,.12)
        else:
            # 胸前绦结与弧垂带
            sheet(LINING,28,3,lambda u,v: ((u-.5)*2.7,high-.142*sin(PI*u)+.018*v,.041))
    elif era == 'song':
        if variant == 0:
            wrap(1.002,.036,BELT)
        else:
            open_coat(.38 if variant==1 else .72, COAT if variant==1 else LINING,.22,.16 if variant==1 else .5,.07)
            if variant == 2:
                ribbons(1.118,.235,TRIM)
    elif era == 'yuan':
        if variant == 0:
            wrap(1.021,.067,TRIM)
            ribbons(1.025,.30,SILK,.58)
        elif variant == 1:
            open_coat(.52,TRIM,.13,.11,.085)
            wrap(1.031,.085,BELT)
        else:
            sheet(SILK,60,10,lambda u,v: (2*PI*u,1.424-(1-v)*(.193+.054*cos(8*PI*u))-.03*v*sin(2*PI*u)**2,.006-.011*v**6))
            wrap(.998,.049,TRIM)
    elif era == 'ming':
        if variant:
            open_coat(.59 if variant==1 else .817,TRIM if variant==1 else COAT,.13 if variant==1 else .018,.12 if variant==1 else .015,.023)
            for y in [1.298,1.205,1.112]:
                sheet(METAL,7,2,lambda u,v: ((u-.5)*.49,y+.008*v,.024))
        else:
            wrap(.964,.053,BELT)
        for s in (0,PI):
            sheet(PLEAT,13,18,lambda u,v: (s+(u-.5)*1.06,.052+v*([.885,.525,.748][variant]),.012+.002*cos(5*PI*u)))
    elif era == 'ao':
        if variant == 0:
            wrap(.68,.042,TRIM)
        elif variant == 1:
            open_coat(.91,TRIM,.085,.045,.044)
            for y in [1.29,1.188,1.084,.98]:
                sheet(METAL,8,3,lambda u,v: ((u-.5)*.43,y+.011*v,.026))
        else:
            # 如意肩，四片垂云，上部收在原领下。
            sheet(LINING,72,10,lambda u,v: (2*PI*u,1.43-(1-v)*(.134+.089*cos(8*PI*u)+.018*cos(24*PI*u))-.037*v*sin(2*PI*u)**2,.008-.013*v**6))
            wrap(.682,.018,BELT)
            wrap(.719,.023,TRIM)
    elif era == 'qi':
        if variant == 0:
            # 大襟盘扣，不给旗装加腰带。
            for i in range(4):
                sheet(BELT,7,3,lambda u,v: (.18+i*.22+(u-.5)*.30,1.382-i*.044+.009*v-(u-.5)*.008,.009))
        else:
            open_coat(.44 if variant==1 else .818, TRIM if variant==1 else SILK,
                      .115 if variant==1 else .033,.13 if variant==1 else .048,.084 if variant==1 else .017)
            for y in [1.31,1.201,1.092,.983,.874]:
                sheet(METAL,8,3,lambda u,v: ((u-.5)*.47,y+.013*v,.030))
    obj = k.make('garment',verts,faces)
    weights = np.zeros((len(verts),4))
    p = np.asarray(verts)
    d = k.st(-p[:,2],-.96,-.58)
    side = k.st(p[:,0],-.1,.1)
    weights[:,1],weights[:,2] = d*side,d*(1-side)
    weights[:,3] = k.st(p[:,2],.98,1.12)
    weights[:,0] = 1-weights.sum(1)
    load = np.round(255*weights)
    load[:,0] += 255-load.sum(1)
    # 沿用原来的舍入结果。仅当两腿同时进位、根骨会下溢时，改从较重的一腿扣除余差。
    rows = np.flatnonzero(load[:,0] < 0)
    legs = 1 + np.argmax(load[rows,1:3], axis=1)
    load[rows,legs] += load[rows,0]
    load[rows,0] = 0
    assert np.min(load)>=0 and np.max(load)<=255 and np.all(load.sum(1)==255)
    bones = np.tile([0,7,9,1],(len(p),1))
    obj.data.uv_layers.new(name='UVMap').data.foreach_set('uv',np.array([uv[i] for face in faces for i in face],dtype='f4').ravel())
    result = k.tris(obj,None,(bones.astype('u1'),load.astype('u1')))
    k.drop(obj)
    return result


if __name__ == '__main__':
    k.clean()
    work = Path(k.args()['forms'])
    for era in k.args().get('eras','han,jin,tang,song,yuan,ming,ao,qi').split(','):
        form = json.loads((work/(era+'.json')).read_text())
        size = fit(form['body'])
        pieces = {}
        for n in range(3):
            for far in ('','~far'):
                pieces[str(n)+far] = cut(era,n,far,size)
        dest = k.OUT/'people'/f'woman-npc-{era}.bin'
        k.write(dest,pieces)
        pack.pack(dest)
