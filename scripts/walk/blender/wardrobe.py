"""侠女水手服、蓝绸洋装的独立骨骼衣装。控制点按毫米，x 向左手，y 向前，z 向上。
blender -b --factory-startup -P scripts/walk/blender/wardrobe.py
python scripts/walk/blender/pack.py public/walk/people/sailor.bin public/walk/people/lolita.bin
"""
import sys
from pathlib import Path
from math import cos, sin, pi, sqrt

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from kit import A, OUT, make, colour, points, thin, clean, hexed, st, write, tris
from people import hand

IVORY, PEARL, GOLD = 0xfff8ec, 0xfffdf7, 0xeaba67
BLUE, INK, MIST, SKY = 0x3d6399, 0x203564, 0x99bfeb, 0xb7d9fa
WINE, ROSE, NAVY = 0xa81d42, 0xe34461, 0x233663


class Dress:
    def __init__(self, lace):
        self.lace = lace
        self.v, self.f, self.colors, self.parts = [], [], [], []

    def panel(self, grid, tint, part='dress', closed=True):
        """每行一圈或一条开边。装饰和底布共享权重函数。"""
        n = len(grid[0])
        for j, row in enumerate(grid):
            start = len(self.v)
            for i, p in enumerate(row):
                self.v.append(p)
                self.parts.append(part)
                self.colors.append(tint(j,i) if callable(tint) else hexed(tint))
                if j and (closed or i+1<n):
                    a, b = start+i, start+(i+1)%n
                    self.f.append((a-n,b-n,b,a))

    def ring(self, rows, color, part='dress', count=40, folds=0):
        def point(a,z,w,d,cy=0,cx=0,ripple=0):
            r = ripple*cos(a*folds + z*.013)
            return (cx+(w+r)*sin(a), cy+(d+r)*cos(a), z)
        self.panel([[point(2*pi*i/count,*row) for i in range(count)] for row in rows],color,part)

    def gem(self, x, y, z, rx, ry, rz, color, part='dress', count=12):
        self.ring([(z+rz*sin(a),rx*cos(a),ry*cos(a),y,x)
                   for a in np.linspace(-1.54,1.54,7)],color,part,count)

    def bow(self, x, y, z, size, dark, light, part='dress', direction=1):
        # 两层缎带向外鼓起，中间褶皱回折；垂带沿衣面走。
        for sign in [-1,1]:
            def surface(t, v):
                k = sin(pi*t)
                u = t*(1-.08*v*v)
                return (x+sign*size*u, y+direction*size*(.14*k+.055*cos(5*v)+.08*u),
                        z+size*(.19*u+(.10+.34*u)*v+.06*k))
            def sheen(j,i):
                return hexed(light)*(.61+.24*cos(i*1.12)+.12*sin(j*.42))
            grid = [[surface(t,v) for v in np.linspace(-1,1,11)] for t in np.linspace(0,1,10)]
            self.panel(grid,sheen,part,False)
            self.panel([[(xx,yy-direction*size*.13,zz-size*.036) for xx,yy,zz in row]
                        for row in grid],dark,part,False)
            def tail(t,v):
                return (x+sign*size*(.42*t+.18*v+.12*sin(pi*t)),
                        y+direction*size*(.062*cos(v*3)+.16*t+.08*sin(5*t)),
                        z-size*(1.17+.09*sign-.14*abs(v))*t)
            self.panel([[tail(t,v) for v in np.linspace(-1,1,7)] for t in np.linspace(0,1,9)],
                       lambda j,i:hexed(dark)*(.93+.24*cos(i)),part,False)
        self.gem(x,y+direction*size*.18,z,size*.195,size*.158,size*.19,light,part)
        self.gem(x,y+direction*size*.32,z,size*.115,size*.05,size*.135,GOLD,part)
        self.gem(x,y+direction*size*.36,z,size*.082,size*.04,size*.096,PEARL,part)

    def bodice(self):
        # 前后围分开定形。水手领沿肩线接到后方方领，内层白色胸挡。
        profiles = np.array([
            (990,128,93,-3),(1032,119,88,-2),(1070,118,85,-2),(1100,124,87,1),
            (1140,132,98,6),(1170,139,111,11),(1200,145,121,16),(1225,146,126,19),
            (1248,147,122,18),(1270,148,114,14),(1300,150,103,8),(1330,155,92,0),
            (1360,163,82,-5),(1380,153,74,-8),(1396,121,63,-11),
            (1410,82,53,-14),(1422,46,45,-15),(1424,25,28,-15)])
        def radius(z):
            return tuple(np.interp(z,profiles[:,0],profiles[:,i]) for i in [1,2,3])
        def front(x,z,extra=0):
            w,d,cy = radius(z)
            return cy+d*sqrt(max(.02,1-(x/w)**2))+extra
        def shell(z,dz=0):
            w,d,cy = radius(z)
            return (z,w+dz,d+dz,cy,0,1.1+2.1*max(0,1-abs(z-1090)/105))
        def satin(j,i):
            z=profiles[j,0]
            angle=i*pi/32
            edge=.11*(1-abs(cos(angle)))
            crease=.025*cos(angle*12+z*.013)
            shadow=.11*np.exp(-((z-1112)/75)**2)+.18*np.exp(-((z-1405)/47)**2)
            return hexed(MIST if self.lace else 0xf3f6ff)*(1-edge-shadow+crease)
        self.ring([shell(z) for z in profiles[:,0]],satin,count=64,folds=12)
        if self.lace:
            # 公主线滚边，胸前叠白色百褶衬片。
            for s in [-1,1]:
                for side in [52,92]:
                    rows=[]
                    for z in np.linspace(1072,1365,20):
                        x0 = s*side*radius(z)[0]/148
                        rows.append([(x,front(x,z,5),z) for x in [x0-2,x0+2]])
                    self.panel(rows,BLUE if side==52 else IVORY,closed=False)
            def bib(z,u):
                x = (43+18*st(z,1245,1360))*u
                return x,front(x,z,7+2*cos(u*21)),z+11*u*u
            self.panel([[bib(z,u) for u in np.linspace(-1,1,45)]
                        for z in np.linspace(1225,1396,20)],IVORY,closed=False)
            for z in [1130,1170,1208,1244,1275,1306]:
                self.gem(0,front(0,z,10),z,6,5,6,GOLD)
                self.gem(0,front(0,z,14),z,4,3,4,PEARL)
            self.ring([(1403,59,49,-12),(1420,46,46,-15),(1433,43,45,-15),
                       (1440,49,49,-15,0,3)],IVORY,count=80,folds=18)
            self.ring([(1415,54,53,-15),(1426,48,49,-15)],BLUE)
            self.bow(0,99,1360,58,INK,BLUE)
        else:
            self.ring([(1405,86,61,-13),(1423,52,50,-15),(1434,44,45,-15),
                       (1435,33,38,-15)],NAVY)
            self.ring([(1424,53,51,-15),(1427,51,50,-15)],PEARL)
            for s in [-1,1]:
                def lapel(t,u):
                    x=s*(t*47+(24+72*t)*u)
                    z=1256+170*t+(32-66*t)*u
                    return (x,front(x,z,13),z)
                for lo,hi,col in [(0,1,NAVY),(.70,.755,PEARL),(.831,.886,PEARL)]:
                    grid = [[lapel(t,u) for u in np.linspace(lo,hi,15)] for t in np.linspace(0,1,23)]
                    if lo:
                        grid = [[(x,y+3,z) for x,y,z in row] for row in grid]
                    self.panel(grid,col,closed=False)
                    def shoulder(t,u):
                        x,y,z=lapel(1,u)
                        return (x,y*(1-t)-92*t,z*(1-t)+1388*t+8*sin(pi*t)+(3 if lo else 0))
                    self.panel([[shoulder(t,u) for u in np.linspace(lo,hi,15)]
                                for t in np.linspace(0,1,9)],col,closed=False)
            for z,h,c in [(1268,121,NAVY),(1278,4,PEARL),(1289,4,PEARL)]:
                self.panel([[(143*u,-115+10*u*u+14*t*t-(3 if c==PEARL else 0),z+h*t)
                             for u in np.linspace(-1,1,20)]
                             for t in np.linspace(0,1,9)],c,closed=False)
            self.bow(0,143,1292,75,WINE,ROSE)
        belt = BLUE if self.lace else NAVY
        self.ring([shell(z,12) for z in [1032,1040,1074,1081]],belt,count=72,folds=12)
        for z in [1037,1075]:
            self.ring([shell(z,14),shell(z+3,14)],GOLD if self.lace else 0x6b82ad,count=72,folds=12)
        if self.lace:
            self.bow(0,-131,1057,113,INK,BLUE,direction=-1)
            self.bow(0,115,1053,74,BLUE,SKY)
        else:
            self.gem(0,106,1057,8,5,8,GOLD)

    def skirt(self):
        # 轮廓由腰至裙撑连续放宽，百褶的一侧折得更深。
        if self.lace:
            table = [(365,335,310),(410,331,300),(500,324,293),(610,312,276),
                     (720,294,252),(820,264,223),(895,235,200),(970,195,164),
                     (1014,152,126),(1042,127,94)]
        else:
            table = [(438,237,194),(510,223,181),(680,197,157),(795,178,140),
                     (876,166,133),(955,151,121),(1020,129,101),(1042,125,96)]
        low = table[0][0]
        grid = np.array(table)
        def band(bottom,top,color,lift=0,flounce=0,scallop=0,swag=0):
            count = 240 if self.lace else 144
            def section(t):
                z = bottom+(top-bottom)*t
                w,d = [np.interp(z,grid[:,0],grid[:,j]) for j in (1,2)]
                row=[]
                for i in range(count):
                    a = 2*pi*i/count
                    phi = a*(16 if self.lace else 24)
                    if self.lace:
                        fold = 8*cos(phi+.001*z)+3*sin(2*phi)
                        fold += flounce*(1-t)*(.8+.52*cos(60*a+.003*z))
                    else:
                        fold = [-10,7,9,9,8,6][i%6]
                    r = lift+fold*min(1,(1043-z)/272+.18)
                    lace = scallop*(cos(60*a)-1)*.5*(1-t)
                    arc = swag*(1-cos(6*a))*.5*(1-t if top > 900 else 1)
                    if swag:
                        w,d = [np.interp(z+arc,grid[:,0],grid[:,j]) for j in (1,2)]
                    row.append(((w+r)*sin(a),(d+r)*cos(a)-8,z+lace+arc))
                return row
            ts = np.linspace(0,1,max(2,int((top-bottom)/29)+2))
            def shade(j,i):
                f = .88+.09*cos(2*pi*i/15+.85) if self.lace else [.52,.92,1,.99,.91,.74][i%6]
                return hexed(color)*(f+.08*ts[j])
            self.panel([section(t) for t in ts],shade,'skirt')
        band(low,1042,BLUE if self.lace else NAVY)
        if not self.lace:
            for z,col in [(454,PEARL),(467,PEARL),(483,0x7385a5)]:
                band(z,z+5,col,2.6)
            return
        # 白色衬裙、三层荷叶边、上裙的六瓣弧边。
        band(352,450,IVORY,10,18,12)
        for z in (396,507,618):
            band(z,z+146,SKY,13,19,7)
            band(z-3,z+24,PEARL,31,9,9)
            band(z+33,z+39,BLUE,31)
        band(716,1038,MIST,13,8,0,53)
        band(685,746,PEARL,24,9,12,52)
        band(717,724,BLUE,30,6,0,52)
        # 滚边沿起伏的六瓣裙片走，每隔一瓣缀一枚蝴蝶结。
        for i in range(6):
            a=(i+.5)*pi/3
            x,y=306*sin(a),287*cos(a)-9
            for j in range(5):
                angle = a+j*.034
                self.gem(284*sin(angle),254*cos(angle)-8,786-3*j,5,5,5,PEARL,'skirt',8)
            if abs(x)<160:
                self.bow(x,y+22*np.sign(y),772,45,INK,BLUE,'skirt',np.sign(y))

    def sleeves(self,s):
        part = 'left' if s==1 else 'right'
        def sleeve(rows,c,ripple=0):
            r=[]
            for z,w in rows:
                x=np.interp(z,[893,1108,1368,1400],[245,215,164,152])
                y=np.interp(z,[893,1108,1368],[86,-20,-5])
                r.append((z,w,.98*w,y,s*x,ripple))
            self.ring(r,c,part,32,8)
        sleeve([(884,34),(921,38),(950,49),(982,52),(1030,48),(1066,44),
                (1100,47),(1130,54),(1190,52),(1240,55),(1300,58),(1346,62),
                (1367,57),(1385,38),(1394,6)],IVORY if self.lace else 0xf3f6ff,3)
        if self.lace:
            sleeve([(1196,61),(1207,72),(1240,79),(1298,82),(1349,73),
                    (1380,58),(1395,39),(1401,4)],MIST,5)
            sleeve([(1165,76),(1185,63),(1208,60)],PEARL,6)
            sleeve([(1191,70),(1203,79),(1212,82)],BLUE)
            sleeve([(860,53),(882,36),(907,31)],IVORY,4)
        sleeve([(877,39),(886,42),(918,44),(929,47)],BLUE if self.lace else NAVY)
        for z in [888,901]:
            sleeve([(z,45),(z+4,45)],PEARL)
        self.gem(s*246,131,905,5,3,5,GOLD,part)
        # 手沿用 people.py 的手掌及手指关节。
        ob=hand((.245,-.086,.884),A(.035,-.39,-1),.48,True)
        thin(ob,1100)
        p=points(ob)*A(1000*s,-1000,1000)
        start=len(self.v)
        self.v.extend(p)
        self.parts.extend([part]*len(p))
        self.colors.extend(hexed(0xffdccb if not self.lace else 0xffded2)*(.94+.05*sin(z*.16)) for x,y,z in p)
        self.f.extend(tuple(start+i for i in tuple(poly.vertices)[::s]) for poly in ob.data.polygons)

    def legs(self,s):
        part='legL' if s==1 else 'legR'
        # 从鞋内的脚背过渡到细踝，膝点仍对准行走骨架，内外侧弧度略有区别。
        rows=[(36,37,79,22,96),(55,37,76,20,96),(68,34,64,12,96),
              (78,32,52,5,96),(92,28,37,-6,96),(108,25,31,-10,96),
              (130,24,29,-10,96),(158,25,30,-10,95),(205,29,35,-10,94),
              (256,35,42,-11,93),(310,42,48,-10,92),(344,43,49,-8,91),
              (372,41,46,-4,89),(408,37,40,2,87),(439,36,39,7,86),
              (463,37,42,8,86),(481,39,44,7,86),(502,41,46,6,86),
              (530,45,51,5,86),(550,48,55,4,87),(580,53,62,2,88),
              (626,60,69,1,89),(690,64,72,0,87),(738,59,65,-3,81),
              (792,48,57,-5,75),(834,36,46,-5,69)]
        sock = 0xfffcfa if self.lace else 0x282530
        def knit(j,i):
            z = rows[j][0]
            a = i*pi/18
            f = .96-.16*abs(sin(a))**2-.12*st(z,450,570)
            if not self.lace:
                f += .42*max(0,cos(a-.36*s))**12
            return hexed(sock)*f
        def shape(seq):
            return [(z,w,d,y,s*x) for z,w,d,y,x in seq]
        cut = len(rows) if self.lace else 20
        self.ring(shape(rows[:cut]),knit,part,36)
        if not self.lace:
            self.ring(shape(rows[cut-1:]),0xffd9c8,part,36)
            self.ring(shape([(528,46,52,5,86),(548,49,56,4,87),(553,50,57,4,87),
                             (554,48,55,4,87)]),0x181720,part,36)
            self.ring(shape([(532,47,54,5,86),(534,48,55,5,86)]),0x413d48,part,36)
        self.shoe(s,part)

    def shoe(self,s,part):
        # 圆头鞋楦、独立后跟和外底。鞋口从脚背向两侧降低，到后跟再升高。
        cx=96*s
        leather = 0x315a99 if self.lace else 0x1b1921
        edge = 0x84b4ec if self.lace else 0x494652
        sole = 0x24395c if self.lace else 0x110f16
        def layer(rows,c):
            self.ring([(z,w,d,y,cx) for z,w,d,y in rows],c,part,40)
        layer([(3,1,1,-25),(3,32,36,-25),(8,34,37,-25),(26,36,41,-23)],sole)
        layer([(3,2,3,92),(3,40,56,92),(8,46,64,92),(18,48,69,89)],sole)
        layer([(16,44,108,47),(20,48,113,46),(29,48,112,46)],sole)
        layer([(26,49,113,46),(29,49,113,46)],GOLD if self.lace else 0x403745)
        def upper(t,a):
            f=cos(a)
            k=sin(pi*t)
            w=47-9*t+4*k+4*f
            y=46-34*t+(111-50*t+9*k)*f
            z=28+t*(30+24*f*f-6*f)+7*k
            return (cx+w*sin(a),y,z)
        angles=np.linspace(0,2*pi,56,endpoint=False)
        def polish(j,i):
            a=angles[i]
            light=max(0,cos(a+.54))**20
            return hexed(leather)*(.9+(.8 if self.lace else 2.6)*light*sin(pi*j/10)**3)
        self.panel([[upper(t,a) for a in angles] for t in np.linspace(0,1,11)],polish,part)
        rim=[upper(1,a) for a in angles]
        self.panel([rim,[(x,y,z+2) for x,y,z in rim]],edge,part)
        self.panel([rim,[(cx+(x-cx)*.77,12+(y-12)*.79,z-9) for x,y,z in rim]],leather,part)
        # 横带拱过脚背，外侧有圆扣；蓝鞋再加踝带和绸结。
        def strap(a,u):
            return (cx+40*sin(a),31+u*10,49+52*cos(a)-u*7)
        def strip(v1,v2,c):
            self.panel([[strap(a,u) for u in [v1,v2]] for a in np.linspace(-1.52,1.52,29)],
                       c,part,False)
        strip(-1,1,BLUE if self.lace else 0x151320)
        strip(-1.15,-1,edge)
        strip(1,1.15,edge)
        self.gem(cx+s*40,29,64,5,11,10,GOLD,part)
        self.gem(cx+s*44,29,64,3,7,6,PEARL if self.lace else leather,part)
        if self.lace:
            layer([(96,30,39,-7),(108,28,34,-10)],BLUE)
            layer([(108,29,35,-10),(111,29,35,-10)],GOLD)
            self.ring([(111,28,34,-10,cx),(120,34,39,-10,cx,3)],PEARL,part,64,16)
            self.bow(cx,93,78,34,INK,SKY,part)
            self.gem(cx,107,78,5,4,5,PEARL,part)

    def export(self):
        self.bodice()
        self.skirt()
        for s in [-1,1]:
            self.sleeves(s)
            self.legs(s)
        name='lolita' if self.lace else 'sailor'
        # 两位的肩宽要与头围匹配，袖子到腕部逐渐恢复活动余量。
        verts = np.array(self.v)*A(.001,-.001,.001)
        # 以腰带为定点，裙身、滚边和蝴蝶结同步提摆。下摆略收，给手留出空间。
        parts = np.array(self.parts)
        skirt = parts=='skirt'
        waist = 1.042
        hem, target = (.340,.535) if self.lace else (.438,.604)
        verts[skirt,:2] *= (1-(.091 if self.lace else .035)*st(-verts[skirt,2],-1.01,-.59))[:,None]
        verts[skirt,2] = waist+(verts[skirt,2]-waist)*(waist-target)/(waist-hem)
        verts[:,0] *= 1-.115*st(verts[:,2],.94,1.26)
        # 肩峰和袖山一起托起，缩小下巴与肩线的垂直距离。
        shoulder = st(verts[:,2],1.265,1.405)
        slope = st(abs(verts[:,0]),.045,.183)
        # 低领内缘随下巴一起下移，袖山抬高。缩短侧面可见的颈部，点头仍有余量。
        verts[:,2] += shoulder*((-.002 if self.lace else .000)+.016*slope)
        ob = colour(make(name,verts,self.f),self.colors)
        x,y,z=points(ob).T
        bones=np.zeros((len(x),4),dtype='u1')
        load=np.zeros_like(bones,dtype=float)
        up=st(z,.978,1.122)
        down=st(-z,-.945,-.54)*np.where(self.lace,.51,.76)
        side=st(x,-.135,.135)
        bones[:]=[0,1,7,9]
        load[:]=np.stack([1-up-down,up,down*side,down*(1-side)],1)
        for i,(arm,leg) in enumerate([('left','legL'),('right','legR')]):
            a=parts==arm
            b=parts==leg
            root=st(z[a],1.28,1.40)*st(-abs(x[a]),-.22,-.115)
            fore=st(-z[a],-1.162,-1.057)
            bones[a]=[3+2*i,4+2*i,1,0]
            load[a]=np.stack([1-root-fore,fore,root,0*root],1)
            knee=st(-z[b],-.535,-.404)
            bones[b]=[7+2*i,8+2*i,0,0]
            load[b,:2]=np.stack([1-knee,knee],1)
            load[b,2:]=0
        assert np.min(load)>-1e-6 and np.allclose(load.sum(1),1)
        weights=np.rint(load*255).astype(int)
        weights[np.arange(len(x)),load.argmax(1)] += 255-weights.sum(1)
        mesh=tris(ob,'Col',(bones,weights.astype('u1')))
        assert all(np.isfinite(q).all() for q in mesh[0].values())
        # 颈骨下移距离（米）与头部缩放按领高匹配。只给这套衣服使用。
        pose = {'drop':.051 if self.lace else .053, 'scale':1.070 if self.lace else 1.060}
        write(OUT/'people'/(name+'.bin'),{'body':mesh},
              {'arm':'narrow','slim':[1,1],'wardrobe':name,'neckPose':pose})


if __name__=='__main__':
    clean()
    for lace in [False,True]:
        Dress(lace).export()

