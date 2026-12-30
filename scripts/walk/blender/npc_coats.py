"""街市男装，米制绑姿。先在根目录执行 node scripts/walk/blender/npc_forms.cjs 临时目录 men
再 blender -b --factory-startup -t 3 -P scripts/walk/blender/npc_coats.py -- forms=临时目录
从底衣量取各截面。近远档只改分段，袖子和拳掌保留底衣的绑定。
"""
import json
import sys
from pathlib import Path
from math import sin, cos, pi
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import kit as k
import pack
from npc_drape import fit

OUTER, DARK, BELT, PALE, BRASS, LINING, SILK, KNOT = range(2, 10)
QING = ('pao', 'ma', 'duan')
WIDTH = [.226,.205,.193,.181,.171,.156,.157,.162,.177,.195,.176,.084]
DEPTH = [.19,.164,.15,.137,.121,.119,.112,.113,.114,.103,.094,.077]


def tailor(era, cut, far, form):
    xyz, uv, faces = [], [], []

    def point(t, y, ease):
        a, b = t*40/pi % 80, y*100
        i, j = int(a), int(b)
        u, v = a-i, b-j
        r = (1-v)*((1-u)*form[j,i]+u*form[j,(i+1)%80])+v*((1-u)*form[j+1,i]+u*form[j+1,(i+1)%80])
        # 让出袖窿，肩线由领口滑向上臂。袍侧比前后贴身。
        side = abs(sin(t))
        shoulder = min(1, max(0,(y-1.10)/.28))
        radius = r + .010 + ease
        x = radius*sin(t)*(1-.206*side**2*shoulder-.053*side**4)
        return x, -radius*cos(t), y

    def panel(material, n, m, pattern):
        if far:
            n, m = max(2,n//2), max(1,m//2)
        for j in range(m+1):
            for i in range(n+1):
                u, v = i/n, j/m
                t, y, e = pattern(u,v)
                xyz.append(point(t,y,e))
                uv.append((material+.04+.92*u,v))
                if i and j:
                    a = len(xyz)-1
                    f = (a-n-2,a-n-1,a,a-1)
                    faces.append(f if t>=pattern(u-.0001,v)[0] else f[::-1])

    def band(y, w, mat=BELT, lift=.012, slope=0):
        panel(mat,40,4,lambda u,v: ((u-.5)*2*pi,y+(v-.5)*w+slope*sin((u-.5)*2*pi),lift+.002*sin(v*pi)))

    def clasp(y, side=0, w=.37, h=.038, mat=BRASS, lift=.023):
        panel(mat,6,3,lambda u,v: (side+(u-.5)*w,y+h*(v-.5),lift+.002*sin(pi*u)))

    def tails(y, side, length, mat, width=.16):
        for sign in (-1,1):
            panel(mat,4,12,lambda u,v: (side+(u-.5)*width+sign*(.02+.19*(1-v))+.08*sin(pi*v),
                  y-(length+.044*sign)*(1-v)+.016*(u-.5),.026+.006*sin(v*pi*2)))
        clasp(y,side,.24,.033,KNOT,.032)

    def jacket(bottom, mat, gap, spread, vents, to=1.445):
        # 左右衣片从前门襟绕到后中。下摆在两腋开衩，背中缝合。
        for sign in (1,-1):
            def half(u,v):
                start = gap+spread*(1-v)**2
                t = start+(pi-start)*u
                h = bottom+vents*sin(t)**6+.009*sin(8*t)
                top = to-.032*sin(t)**4-.008*cos(t)
                y = h+v*(top-h)
                fold = (1-v)*(.006+.005*cos(t*13+.6*v))
                return sign*t,y,fold+.003-.011*v**9
            panel(mat,22,18,half)

    def collar(mat, wide, depth, offset=0):
        # 翻领与领巾在前胸收尖，后颈窄。
        def shape(u,v):
            t = (u-.5)*2*pi
            down = (1-v)*(.063+depth*max(0,cos(t-offset))**4+wide*sin(t)**2)
            return t,1.443-.036*sin(t)**4-down,.012-.020*v**4
        panel(mat,48,7,shape)

    def buttons(top, spacing, count, side=0):
        for n in range(count):
            y = top-spacing*n
            clasp(y,side,.39,.011,KNOT,.021)
            clasp(y,side+.055,.079,.014,BRASS,.026)

    def skirt(top, low, mat, fold, vents):
        def flap(u,v):
            t=(u-.5)*2*pi
            h=low+vents*sin(t)**6+.006*sin(6*t)
            return t,h+v*(top-h),.005+fold*(1-v*.55)*(.5+.5*cos(t*22))
        panel(mat,66,9,flap)

    if era == 'han':
        if cut == 0:
            # 延用原交领，系宽绶带。
            band(1.02,.077)
            tails(1.025,-.54,.39,LINING)
        elif cut == 1:
            # 曲线衣缘绕过下身，侧边折回后摆。
            panel(OUTER,52,13,lambda u,v: ((u-.5)*2*pi,1.046-(1-v)*(.47+.202*sin((u-.5)*2*pi)),.005))
            band(.579,.061,DARK,.017,-.202)
            band(1.025,.052,LINING)
            clasp(1.025)
        else:
            # 短衣保留内襟的交领，布缘随短裳走。
            skirt(1.024,.56,DARK,.004,.165)
            band(1.019,.074)
            tails(1.02,.68,.235,BELT)
    elif era == 'jin':
        if cut == 0:
            band(1.012,.043,PALE)
            tails(1.01,.32,.616,PALE,.205)
        elif cut == 1:
            jacket(.218,PALE,.20,.75,.194)
            band(1.012,.041,DARK,.004)
            tails(1.01,.02,.52,LINING)
        else:
            jacket(.638,LINING,.38,.35,.105)
            collar(PALE,.035,.20,.27)
            band(1.024,.054,DARK)
    elif era == 'tang':
        if cut == 0:
            band(.987,.051,DARK)
            for i in range(-4,5):
                clasp(.987,.325*i,.26 if i==0 else .118,.031)
        elif cut == 1:
            # 左右翻领分开，领尖在胸前两侧，颈窝处让出底衣的圆领。
            for sign in (-1,1):
                def fold(u,v):
                    t = .035+u*1.58
                    top = 1.385+.043*sin(2.2*u)-.068*u**3
                    point = 1.32-.114*(1-abs(2*u-1))+.009*u
                    return sign*t,point+v*(top-point),.009-.012*v**4
                panel(LINING,14,6,fold)
            clasp(1.316,0,.138,.021,BRASS,.013)
            band(.99,.056)
            clasp(.99,-.22)
            tails(.99,.76,.308,DARK)
        else:
            jacket(.67,SILK,.029,.056,.04)
            buttons(1.334,.096,3)
            band(1.009,.068,DARK)
            clasp(1.01)
    elif era == 'song':
        if cut == 0:
            band(1.012,.031,DARK)
            tails(1.009,-.06,.345,DARK,.125)
        elif cut == 1:
            jacket(.273,DARK,.20,.29,.18)
            buttons(1.28,.072,2)
        else:
            jacket(.681,OUTER,.095,.16,.09)
            band(1.021,.069,LINING)
            tails(1.017,-.66,.22,LINING)
    elif era == 'yuan':
        if cut == 0:
            skirt(1.015,.253,OUTER,.012,.035)
            band(1.036,.135,SILK,.019)
        elif cut == 1:
            jacket(.52,DARK,.045,.08,.13)
            collar(PALE,.038,.108)
            band(1.005,.078,BELT,.02)
            clasp(1.006,.18,.44,.045,BRASS,.028)
        else:
            skirt(1.033,.476,LINING,.011,.19)
            band(1.027,.102,SILK,.018)
            tails(1.03,-.53,.275,DARK)
    elif era == 'ming':
        if cut == 0:
            # 直接沿原道袍的白领滚边，避免另加衣片在胸前交叉。
            band(.98,.046,DARK)
            tails(.978,.4,.49,DARK)
        elif cut == 1:
            jacket(.174,LINING,.172,.30,.175)
            clasp(1.28,0,.53,.015,KNOT)
            clasp(1.28,0,.12,.022)
        else:
            skirt(1.032,.395,OUTER,.014,.182)
            band(1.02,.072,DARK,.019)
            clasp(1.02)
            tails(1.018,-.64,.263,BELT)
    elif era == 'pao':
        if cut == 0:
            for i in range(5):
                clasp(1.382-.047*i,.16+.22*i,.28,.011,KNOT,.009)
        else:
            jacket(.855,DARK,.025,.04,.015)
            buttons(1.334,.105,5)
    elif era == 'ma':
        if cut == 0:
            buttons(1.342,.118,5)
        else:
            jacket(.64,SILK,.038,.08,.06)
            buttons(1.344,.085,7)
    elif era == 'duan':
        if cut == 0:
            band(.984,.073,DARK)
            tails(.983,.74,.197,DARK)
        else:
            jacket(.75,LINING,.119,.118,.04)
            buttons(1.306,.107,4)

    obj = k.make('coat',xyz,faces)
    p = np.asarray(xyz)
    weights = np.zeros((len(p),4))
    legs = k.st(-p[:,2],-.96,-.58)
    side = k.st(p[:,0],-.11,.11)
    weights[:,1],weights[:,2] = legs*side,legs*(1-side)
    weights[:,3] = k.st(p[:,2],.98,1.12)
    weights[:,0] = 1-weights.sum(1)
    load = np.round(255*weights)
    # 左右腿各占一半时，两个 127.5 会同时舍入到 128。取整余差由最大权重承担，防止负数转无符号溢出。
    load[np.arange(len(load)), np.argmax(load, axis=1)] += 255-load.sum(1)
    assert np.min(load)>=0 and np.max(load)<=255 and np.all(load.sum(1)==255)
    bones = np.tile([0,7,9,1],(len(p),1))
    obj.data.uv_layers.new(name='UVMap').data.foreach_set('uv',np.array([uv[i] for f in faces for i in f],dtype='f4').ravel())
    result = k.tris(obj,None,(bones.astype('u1'),load.astype('u1')))
    k.drop(obj)
    return result


if __name__ == '__main__':
    k.clean()
    opts = k.args()
    folder = Path(opts['forms'])

    def measure(name):
        data=json.loads((folder/f'man-{name}.json').read_text())
        return fit(data['body'],WIDTH,DEPTH)

    common = measure('short')
    for era in opts.get('eras','han,jin,tang,song,yuan,ming,pao,ma,duan').split(','):
        body = measure(era)
        pieces = {}
        for cut in range(2 if era in QING else 3):
            for far in ('','~far'):
                pieces[str(cut)+far] = tailor(era,cut,far,common if cut==2 else body)
        dest = k.OUT/'people'/f'man-npc-coat-{era}.bin'
        k.write(dest,pieces)
        pack.pack(dest)
