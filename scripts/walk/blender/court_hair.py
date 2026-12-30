"""书生束发和仕女半披云髻。发束的控制点以两眼正中为原点，单位毫米。"""
import math

import numpy as np

from kit import A, colour, hexed, make


def fringe(h, lady):
    """额发沿圆滑的弧线梳入鬓角。主发束用拱面，发尾拆为数缕。"""
    def sweep(path, w, s, loose=False):
        path = np.array(path, float) * A(s, 1, 1)
        path = np.vstack([2*path[0]-path[1], path, 2*path[-1]-path[-2]])
        # 三次曲线跨过每个控制点，末端不再把发片刮成直线。
        count = (17 if loose else 22, 8, 4)[h.rough]
        t = np.linspace(0, 1, count+1)
        r = t*(len(path)-3)
        i = np.minimum(r.astype(int), len(path)-4)
        f = (r-i)[:,None]
        a,b,c,d = (path[i+n] for n in range(4))
        center = b + .5*f*((c-a) + f*(2*a-5*b+4*c-d + f*(3*(b-c)+d-a)))
        tangent = np.gradient(center,axis=0)
        tangent /= np.linalg.norm(tangent,axis=1)[:,None]
        out = (center-A(0,62,9))*A(.84,1,.84)
        out[:,2] = np.clip(out[:,2],-14,80)
        out -= tangent*(out*tangent).sum(1)[:,None]
        out /= np.linalg.norm(out,axis=1)[:,None]
        across = np.cross(tangent,out)
        widths = w * np.interp(t,[0,.23,.44,.67,.86,1],[.21,.9,1,.73,.38,.008])
        if loose:
            widths *= 1 - .34 * t
        if h.rough:
            h.card(center/1000,widths/1000,cell=0,seg=count)
            return
        # 发片的法线随发束的背面转向，避免发际线处的尖角。
        offsets = [-1,0,1] if loose else [-1,-.58,0,.58,1]
        stride = len(offsets)
        at = len(h.v)
        for k in range(len(t)):
            for j,lane in enumerate(offsets):
                pt = center[k]+widths[k]*(across[k]*lane*.5 - out[k]*lane**2*.095)
                h.v.append(pt/1000)
                n = out[k]+across[k]*lane*.32
                h.n.append(n/np.linalg.norm(n))
                if j and k:
                    x = at + k*stride+j
                    h.f.append((x-stride-1,x-stride,x,x-1))
                    for col,row in ((j-1,k-1),(j,k-1),(j,k),(j-1,k)):
                        h.uv.append(((int(loose)+.06+.88*col/(stride-1))/4,.08+.83*t[row]))
        if not loose:
            for edge in (-.45,.47):
                pts = center + across*(widths*edge + t*edge*3)[:,None] + out*(.02+.9*t)[:,None]
                h.card(pts/1000,widths*.00010,out=out,cell=1,v=(.08,.86))
            if w >= 15:
                # 薄发层沿着主束的弧度走，只有靠近鬓边的几根轻微散开。
                for lane in (-.37,.29):
                    arc = np.sin(math.pi*t)
                    drift = widths*lane + (1.8+2*lane)*arc*np.sin(5*t+s)
                    strand = center + across*drift[:,None] + out*(arc*.98)[:,None]
                    h.card(strand/1000,widths*.000054,out=out,cell=2,v=(.1,.84))

    for s in (-1,1):
        # 从耳前向后收的底发，外侧叠薄层。
        for j in range(2):
            sweep([(8,37,79),(35,3,79-j*3),(58,3,57-j*6),(70,15,38-j*7),
                   (71,42,33-j*7),(66,77,42-j*8),(55,105,64-j*9)],25,s)
        sweep([(47,23,64),(62,11,40),(65,13,16),(63,17,-11),
               (61,25,-32),(55,32,-51)],16,s)
        if lady:
            # 仕女：额头露花钿，两段发卷顺着太阳穴绕至耳后。
            sweep([(-5,26,74),(9,-12,80),(38,-14,67),(58,-3,45),
                   (70,10,25),(79,37,19),(77,68,32),(63,87,63)],30,s)
            sweep([(-3,12,72),(9,-20,64),(35,-19,48),(55,-9,30),
                   (68,6,12),(72,31,4),(74,50,3)],20,s)
            sweep([(4,17,71),(26,-18,55),(47,-16,35),(57,-8,9),
                   (58,1,-24),(51,7,-52),(53,10,-74),(65,21,-99)],13,s)
            sweep([(38,8,65),(56,-6,37),(65,1,8),(65,9,-25),
                   (58,13,-58),(64,19,-94),(76,34,-137)],12,s)
            sweep([(29,7,66),(47,-11,43),(55,-15,14),(52,-12,-7),
                   (45,-6,-32),(44,-3,-49),(52,0,-63)],2.6,s,True)
            sweep([(32,7,59),(54,-5,32),(61,-3,4),(62,5,-23),
                   (54,10,-59),(56,12,-89),(68,21,-117),(75,34,-147)],4.2,s,True)
            sweep([(-1,7,68),(5,-20,60),(14,-25,44),(30,-24,34),
                   (41,-21,24),(49,-17,11)],3.7 if s>0 else 2.2,s,True)
            if s<0:
                sweep([(-4,21,63),(4,-19,62),(10,-25,46),(22,-27,36),
                       (32,-26,26),(37,-25,19)],1.65,s,True)
            sweep([(-2,7,65),(7,-19,55),(27,-25,43),(43,-21,30),
                   (51,-14,18)],2.2,s,True)
            sweep([(48,14,58),(57,-10,27),(55,-12,0),(51,-5,-32),
                   (48,7,-50),(56,12,-69)],2,s,True)
        else:
            # 书生：高束半披，发根上梳，眉骨露出，额前偏分。
            part = -19*s
            sweep([(part-5,27,80),(part+7,-10,85),(37,-13,72-6*s),
                   (59,2,56-5*s),(70,23,39),(73,51,33),(70,76,38)],26,s)
            sweep([(part-4,18,71),(part+8,-16,69),(36,-19,53-6*s),
                   (53,-11,35-4*s),(66,5,15),(68,32,0),(67,50,-14)],21,s)
            sweep([(37,17,63),(57,-5,36),(62,-3,2),(60,5,-29),
                   (56,17,-61),(58,30,-88)],9,s)
            sweep([(43,8,58),(54,-10,29),(56,-9,1),(52,0,-23),
                   (50,5,-49)],2.5,s,True)
            if s>0:
                # 书生三七偏分，主束跨过额心，发梢停在眉峰外侧。
                sweep([(-21,17,73),(-12,-24,61),(9,-30,44),(33,-26,34),
                       (50,-18,24),(59,-9,8),(62,5,-21)],16,s)
                sweep([(-18,8,74),(-14,-23,54),(-2,-32,41),(17,-32,31),
                       (31,-29,19),(38,-26,5)],4.8,s,True)
                sweep([(-20,9,74),(-17,-22,56),(-8,-32,40),(6,-34,30),
                       (16,-32,18),(18,-31,8)],2.4,s,True)
                sweep([(-18,9,71),(-12,-23,61),(7,-32,47),(29,-28,39),
                       (49,-20,26),(55,-16,10),(54,-11,-8)],3.6,s,True)
            else:
                sweep([(18,6,71),(27,-20,56),(43,-24,35),(52,-17,11),
                       (53,-11,-12)],6,s,True)
                sweep([(19,8,65),(24,-22,54),(35,-25,34),(43,-23,20),
                       (45,-19,6)],2.8,s,True)
            sweep([(45,15,63),(60,-3,31),(63,-3,6),(60,1,-28),
                   (53,10,-50),(49,17,-61),(47,26,-77)],3.6,s,True)

        # 分缝上方用一层连续的弧面覆盖发片根部。
        start = -1 if lady else -19*s
        sweep([(start-2,29,76),(start+1,7,85),(start+6,-12,82),
               (start+14,-20,72),(39,-18,59-3*s),(57,-9,43),(68,8,29),
               (71,32,25),(67,58,29)],18 if lady else 17,s)


def coiffure(h, lady, low, comb, drape, tube):
    knot = A(0,.080,.111) if lady else A(0,.084,.114)
    comb(h,lady,knot,front=36,low=low,puff=.018 if lady else .013,
         wide=.022,under=False)
    # 主发束顺后脑弧度收拢，齐耳处没有朝上的自由端。
    for i in range(19):
        t = i/9 - 1
        x, d = (69 if lady else 65)*t, 48*t*t
        r = h.rng.uniform(-3, 3)
        back = 0 if lady else 19
        tip = (-535 if lady else -452)+abs(t)*70+r*7
        h.card(np.array([(x*.36,103,91),(x*.71,149+back*.74-d*.58,66),
            (x,170+back-d,28),(x*1.08,168+back-d,-26),(x*1.12,164+back*.6-d*.8,-92),
            (x*1.1,169+back*.38-d*.36,-154),(x*1.08,181+back*.22-d*.23,-219),
            (x+4,193+r,-283),(x*.98+6,194+r,tip*.80),(x*.87,182+r,tip)])/1000,
            [.011,.031,.032,.034,.032,.030,.009],out=A(.6*t,1,.05),
            cell=0 if i%3 else 1,v=(.06,.98),seg=24)
    if lady:
        for s in (-1,1):
            drape(h,s,-.46,n=5,wide=.022)
            # 让侧发从脑后连接到披发，留出耳前垂饰的位置
            for i in range(7):
                h.card(np.array([(58*s,71,75),(74*s,90+i*4,29),
                       (76*s,93+i*6,-23),(70*s,103+i*7,-98),
                       (76*s,140+i*5,-180),(72*s,164+i*3,-284),
                       (63*s,176+i*2,-430+i*8)])/1000,
                       [.014,.026,.028,.03,.022,.001],out=A(s,.15,.12),
                       cell=i%2,seg=16)
            tube(h,np.array([(5*s,91,98),(50*s,74,97),(72*s,74,74),
                 (70*s,95,50),(46*s,112,66),(0,110,100)])/1000,
                 [.011,.016,.015,.014,.010],seg=18)
        # 偏髻叠在发枕上，卷发从左下朝右上绕过髻心。
        h.ribbon_ball(A(-.018,.084,.116),.034,19,.023,-.41,(1.05,1,.92))
        h.ribbon_ball(A(.021,.092,.124),.035,20,.022,.45,(.99,.89,1.1))
        # 云髻的两股在正面交叠，不留水平的筒状切口。
        tube(h,np.array([(-44,93,91),(-56,77,115),(-45,57,135),
             (-24,50,138),(5,49,124),(33,54,111),(47,78,113),
             (42,102,121),(16,110,107)])/1000,
             [.011,.015,.017,.012,.010,.009],turns=.32,seg=29)
        tube(h,np.array([(-36,105,109),(-42,66,106),(-19,50,115),
             (4,46,138),(24,58,150),(43,77,147),(45,98,130),
             (38,119,105),(23,121,96)])/1000,
             [.008,.012,.015,.014,.012,.013],turns=-.3,seg=28)
    else:
        for s in (-1,1):
            # 沿耳背下垂，窄于仕女披发，发尾拢向脊背。
            for j in range(7):
                h.card(np.array([(48*s,76,72),(70*s,91+j*5,24),
                    (71*s,98+j*6,-18),(69*s,94+j*6,-77),
                    (61*s,117+j*5,-144),(64*s,151+j*3,-225),
                    (53*s,169+j*3,-334),(41*s,172+j*2,-401+9*j)])/1000,
                    [.009,.021,.025,.023,.018,.003],out=A(s,-.22+.08*j,.12),
                    cell=int(j%3==0),seg=19)
        h.ribbon_ball(knot+A(0,.005,.011),.029,17,.018,-.22,(.9,1,1.22))
        for s in (-1,1):
            tube(h,np.array([(0,89,105),(19*s,87,126),(13*s,91,149),
                  (0,94,151),(-12*s,96,132),(0,95,105)])/1000,
                 [.012,.009,.011,.010,.008],seg=15)
    fringe(h,lady)


def ornaments(lady, distant=False):
    """几何首饰直接用顶点色，簪杆、玉石、珠串不另占贴图。"""
    verts, faces, colors = [], [], []
    gold, amber, jade, pearl = 0xf8d18a, 0xbc733a, 0x95d5c6, 0xfff4dc

    def gem(center, radii, color, angle=0., n=7, steps=4):
        # 椭球沿经纬线切面，底部压色
        if distant:
            n, steps = 4, 2
        start = len(verts)
        c, s = math.cos(angle), math.sin(angle)
        for i in range(steps+1):
            u = math.pi*(i/steps-.5)
            ring = len(verts)
            for j in range(1 if i in (0, steps) else n):
                t = math.tau*j/n
                x,y,z = np.asarray(radii)*A(math.cos(t)*math.cos(u),math.sin(t)*math.cos(u),math.sin(u))
                verts.append((np.array(center)+A(x*c-z*s,y,x*s+z*c))/1000)
                colors.append(hexed(color)*(.78+.21*math.sin(u)))
            for j in range(n):
                k = (j+1) % n
                if i == 1:
                    faces.append((start, ring+k, ring+j))
                elif i == steps:
                    faces.append((ring-n+j, ring-n+k, ring))
                elif i > 1:
                    faces.append((ring-n+j, ring-n+k, ring+k, ring+j))

    def pin(a,b,r,color):
        d = np.subtract(b,a)
        u = np.cross(d,[0,1,0])
        u = u / np.linalg.norm(u)
        v = np.cross(d,u)/np.linalg.norm(d)
        start = len(verts)
        for p in (a,b):
            for j in range(6):
                t = j*math.pi/3
                verts.append((p+r*(math.cos(t)*u+math.sin(t)*v))/1000)
                colors.append(hexed(color))
        for j in range(6):
            i,k = start+j,start+(j+1)%6
            faces.append((i,k,k+6,i+6))

    def twig(points, width=.85, color=gold):
        for a, b in zip(points, points[1:]):
            pin(a, b, width, color)

    if lady:
        # 斜插花簪，发侧留两条长短不一的步摇。
        pin((-87,63,90),(100,45,117),1.4,gold)
        blooms = [(53,29,90,16),(71,35,78,11),(38,29,103,9),(-61,36,90,9)]
        for x,y,z,r in blooms:
            if distant:
                gem((x,y,z),r,pearl)
                continue
            pin((x,y,z),(x*.81,76,z),1.4,amber)
            for j in range(5):
                t = j*math.tau/5+.2
                for d,l,c in ((.61,.58,0xffc4b3),(.41,.38,0xffefe0)):
                    gem((x+r*d*math.cos(t),y+r*(d*1.4-.92),z+r*d*math.sin(t)),
                        (r*l,r*.20,r*l*.64),c,t,6,3)
            gem((x,y-r*.50,z),r*.22,gold,n=6,steps=3)
        if not distant:
            for a,b,c in [((56,31,92),(72,32,100),(81,37,121)),
                          ((44,31,96),(40,28,111),(48,33,127)),
                          ((70,36,84),(83,41,89),(94,45,101)),
                          ((-60,39,86),(-76,45,88),(-86,52,100)),
                          ((-57,39,91),(-51,37,107),(-35,40,114))]:
                twig([a,b,c])
                gem(c,2.4,pearl,n=5,steps=3)
                for sign in (-1,1):
                    x,y,z = b
                    gem((x+sign*4,y,z+4),(7,1.8,2.65),gold if sign<0 else jade,
                        sign*.95,n=5,steps=3)
            for x, y, z in [(83,46,114),(92,46,116),(100,45,117),(-87,63,90)]:
                gem((x,y,z),3.5,pearl,n=6,steps=3)
        for x,y,z,stop in [(100,45,117,30),(92,46,116,49),(84,47,114,63),(-87,63,90,57)]:
            if distant and abs(x)<95:
                continue
            pin((x,y,z),(x,y,stop),.74,gold)
            if not distant:
                for a in range(stop,z-4,19):
                    gem((x,y,a),1.98,pearl,n=5,steps=3)
            gem((x,y,stop-6),(2.85,2.85,7.4),jade)
        for side in (-1,1):
            x = side*76
            pin((side*68,63,-35),(x,31,-39),1.2,gold)
            gem((x,31,-39),3.7,pearl)
            pin((x,31,-37),(x,31,-69),.85,gold)
            gem((x,31,-58),2.4,gold)
            gem((x,31,-70),(3.8,3.8,8),jade)
    else:
        # 青白玉冠，镶细金边，正面金丝交成如意纹。
        pin((-57,85,123),(59,85,135),1.85,gold)
        gem((59,85,135),(9,3,3.1),0xc3e8d9,.10)
        if distant:
            gem((0,86,123),(34,38,18),jade)
        else:
            def ring(a,z):
                k = 1+.00064*(z-121)**2
                return A(30*k*math.sin(a), 86-35*k*math.cos(a), z)
            for i in range(24):
                a = i*math.tau/24
                b = (i+1)*math.tau/24
                for z in (111,132):
                    pin(ring(a,z),ring(b,z),1.1,gold)
                at = len(verts)
                for z,col in ((111,0x66a298),(125,0xc6ebe1),(132,0x96cabc)):
                    for t in (a,b):
                        verts.append(ring(t,z)/1000)
                        colors.append(hexed(col))
                faces.extend([(at,at+1,at+3,at+2),(at+2,at+3,at+5,at+4)])
            for d in (-1,1):
                twig([(0,46,144),(13*d,47,130),(9*d,47,120),(0,46,115)],1.45)
                twig([(9*d,47,120),(23*d,54,132),(20*d,54,120),(12*d,51,115)],1.2)
                gem((18*d,52,123),(3.1,2,8.4),0xecfff0,-d*.56)
            gem((0,47,129),(8.4,3.4,13),gold)
            gem((0,44,129),(6.4,3,10),0x417976)
            gem((0,41,131),(2.9,1.5,5.1),0xbdeedd)
    return colour(make('gear-far' if distant else 'gear', verts, faces), np.array(colors))
