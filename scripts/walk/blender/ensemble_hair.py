"""四人发式。控制点以双眼中点为原点，毫米，正 y 向后，正 z 向上。"""
import math

import numpy as np

from kit import A, colour, hexed, make


def _curve(points, segments):
    p = np.asarray(points, float)
    p = np.vstack((2*p[0]-p[1], p, 2*p[-1]-p[-2]))
    t = np.linspace(0, len(p)-3, segments+1)
    i = np.minimum(t.astype(int), len(p)-4)
    u = (t-i)[:, None]
    a, b, c, d = (p[i+j] for j in range(4))
    return b + .5*u*(c-a + u*(2*a-5*b+4*c-d + u*(3*(b-c)+d-a)))


def _unit(v):
    return v / np.maximum(1.e-8, np.linalg.norm(v, axis=-1, keepdims=True))


def _lock(h, path, width, side=1, normal=None, steps=21, detail=2):
    """拱形主片，边缘叠独立细发。侧发转向耳后时法线一起旋转。"""
    q = _curve(path, steps) * A(side, 1, 1)
    t = np.linspace(0, 1, len(q))
    if normal is None:
        n = q - A(0, 64, 12)
        n[:, 2] = np.clip(n[:, 2], -9, 74)
    else:
        n = np.broadcast_to(normal, q.shape)
    tangent = _unit(np.gradient(q, axis=0))
    across = _unit(np.cross(tangent, n))
    out = np.cross(across, tangent)
    w = np.interp(t, [0,.2,.44,.72,.9,1], [.32,.94,1,.74,.35,.012])*width
    h.card(q/1000, w/1000, out=None if h.rough else out,
           cell=int(width < 7), v=(.045,.94))
    if h.rough or width < 7:
        return
    for i, lane in enumerate((-.42,.38,.09)[:detail]):
        phase = h.rng.uniform(0, math.tau)
        drift = w*lane + (1+3*t)*np.sin(t*5+phase)
        strand = q + across*drift[:,None] + out*(.45 + 1.1*np.sin(math.pi*t))[:,None]
        h.card(strand/1000, w*(.00016 if i < 2 else .00009),
               out=out, cell=1 if i < 2 else 2, v=(.07,.87))


def _fringe(h, key):
    girl = key == 'girl'
    noble = key == 'noble'
    if key == 'swords':
        # 水手服搭配侧分高马尾。前额弧线露出一侧眉毛，鬓发顺颧骨收拢。
        for side in (-1,1):
            start=-side*16
            for j in range(5):
                x=start+(j-2)*3
                z=j*4
                _lock(h,[(x,38,85),(x+7,3,89-z*.33),
                         (26-side*11,-18,68-z),(55,-5,49-z),
                         (73,16,31-z),(76,46,19-z),(68,78,9-z)],
                      20,side,detail=1)
            for j in range(3):
                _lock(h,[(35,7,68),(56,-6,36),(62+j*3,-1,14),
                         (62+j*4,5,-6),(57+j*4,4,-27),(56+j*3,7,-43),
                         (66+j*3,11,-61-j*8),(63+j*4,20,-82-j*8)],
                      12-j*3,side,steps=26)
            _lock(h,[(42,12,60),(55,-12,31),(55,-7,4),(50,-2,-23),
                     (54,6,-41),(60,6,-56)],3,side)
        for j in range(7):
            _lock(h,[(-16,37,83),(-17+j,8,87-j*2),
                     (-12+j,-16,73-j*3),(7+j,-26,57-j*3),
                     (31+j,-21,45-j*3),(53+j,-9,33-j*3),
                     (68,9,15-j*3),(71,30,-3-j*2)],24-j*2,steps=28,detail=2)
        for j in range(3):
            _lock(h,[(-16,15,76),(-15,-14,61),(-4,-24,44-j*3),
                     (10+j*5,-26,33-j*3),(33+j*6,-19,24-j*3),
                     (49+j*5,-10,13-j*4)],5-j,steps=22)
        return
    # 公子中央分缝，左右留两道对称的弧。
    part = dict(girl=-4, noble=0, ranger=-25)[key]
    for s in (-1, 1):
        x = part*s
        for j in range(3):
            _lock(h, [(x,38,83),(x+7,3,89-j*4),(37,-9,75-j*5),
                      (62,5,58-j*6),(74,26,42-j*7),(77,58,40-j*6),
                      (64,90,52-j*5),(36,116,76-j*4)], 25, s, detail=1)
        _lock(h, [(43,19,67),(60,6,45),(66,10,16),(65,14,-6),
                  (62,19,-23),(59,32,-43)], 17, s)
        if girl:
            _lock(h,[(24,22,78),(48,-3,57),(61,-7,27),(62,0,4),
                     (60,-2,-22),(55,-3,-43),(62,2,-66),(67,10,-89),
                     (56,16,-106)],16,s,steps=27)
            _lock(h,[(38,11,65),(54,-11,32),(56,-8,7),(53,-5,-16),
                     (51,-4,-28),(55,-1,-46),(64,5,-57)],4,s)
        elif noble:
            _lock(h, [(0,29,79),(7,-10,84),(28,-21,69),(49,-13,51),
                      (65,3,38),(76,30,30),(74,65,45),(53,96,76)], 28, s, detail=3)
            _lock(h, [(1,15,77),(8,-20,62),(28,-22,46),(50,-12,31),
                      (66,3,16),(73,26,9),(72,52,20)], 18, s)
            _lock(h, [(32,11,69),(52,-9,40),(60,-3,9),(58,4,-29),
                      (54,13,-70),(58,32,-116),(68,55,-173)], 13, s, steps=27)
            _lock(h, [(6,9,69),(23,-25,48),(45,-19,28),(54,-11,3),
                      (50,-5,-25),(51,6,-47)], 3, s)
        else:
            _lock(h, [(x,24,77),(x+8,-13,77),(38,-17,56),(56,-8,39),
                      (68,9,18),(74,38,14),(76,68,24)], 23, s, detail=3)
            _lock(h, [(38,10,65),(55,-7,39),(62,-4,10),(60,1,-17),
                      (54,8,-45),(61,17,-71),(76,33,-78)], 11, s)
            for i in range(4):
                _lock(h, [(44,12,59),(55+i,-10+i*4,28),(56+i*3,-7+i*5,2),
                          (52+i*4,1+i*5,-24+i*3),(54+i*6,9+i*7,-47+i*6),
                          (61+i*9,17+i*9,-69+i*11-5*s)], 2.7+i*.55, s)
            if x < 0:
                _lock(h, [(x,12,74),(x+9,-21,66),(12,-30,44),(34,-24,32),
                          (51,-15,16),(57,-6,-3),(55,0,-23)], 13, s)
                for i in range(4):
                    _lock(h, [(x,12,71),(x+6,-21,59),(i*4-7,-32,41),
                              (7+i*9,-31,27+i*2),(13+i*11,-29,13+i*3),
                              (12+i*13,-25,4+i*2)], [2.5,4,7,3][i], s)
            else:
                _lock(h, [(x,11,72),(x+5,-20,56),(43,-21,34),(52,-14,9),
                          (51,-7,-17),(46,2,-33)], 8, s)
                _lock(h, [(x,9,70),(x+4,-24,50),(37,-26,30),(44,-22,14)], 3, s)


def _waves(h):
    # 沿后脑半椭圆排布。后发过肩后才开始明显起伏，发尾各自错开。
    for i, a in enumerate(np.linspace(-1.68, 1.68, 33)):
        u, v = math.sin(a), math.cos(a)
        end = -528 + 78*abs(u)**3 + h.rng.uniform(-38, 38)
        phase = 3*a + h.rng.uniform(-.7,.7)
        path = [(31*u,95,91),(64*u,74+75*v,65),(78*u,78+102*v,15),
                (77*u,77+103*v,-48)]
        for j, z in enumerate(np.linspace(-95,end,12)):
            t = j/11
            wave = math.sin(phase+4*t)
            x = u*(74-17*t)
            x += 6*wave
            y = 180-94*(1-v)*max(0,1-2*t)+16*t
            y += 4*math.cos(phase+13*t)
            path.append((x,y,z))
        _lock(h, path, 36 if i%2 else 32, normal=A(u,v,.05), steps=34,
              detail=1 if i%3 else 2)


def _twins(h, tube):
    """耳后扎低双束，发根轻轻鼓起。两束松卷内扣，外层错开收尾。"""
    for s in (-1,1):
        core = [(49,94,1),(68,101,-7),(88,103,-13),(108,106,-27),
                (116,114,-57),(113,125,-91),(101,154,-128),
                (106,182,-169),(120,200,-204),(108,204,-238),(83,205,-262)]
        tube(h,np.array(core)*A(s,1,1)/1000,
             [.011,.015,.014,.023,.028,.024,.021,.018,.013,.007,.001],seg=38)
        for j in range(26):
            a = math.tau*j/26
            u,v = math.cos(a),math.sin(a)
            r = h.rng.uniform(23,32)
            phase = .57*u + h.rng.uniform(-.54,.54) + .17*s
            end = h.rng.uniform(-334,-263)+21*v
            path = [(52,96+8*v,7+9*u),(71,99+12*v,-6+14*u),
                    (87+3*u,101+14*v,-10+15*u),(106+13*u,107+23*v,-23+21*u),
                    (116+r*u,114+r*v,-55),(113+r*u,126+r*v,-90)]
            for k in range(15):
                t=k/14
                curl=phase+t*8.1
                width=r*(1-.62*t)
                path.append((104+width*u+(10+8*t)*math.sin(curl-1)-17*t,
                             159+width*v+47*math.sin(t*1.6)+(9+10*t)*math.cos(curl),
                             -122+(end+122)*t))
            tilt=np.interp(np.linspace(0,len(path)-1,43),[0,1,2,3,4],[1.39,1.18,1.25,.74,0])
            normal=np.column_stack((s*u*np.cos(tilt),np.full_like(tilt,v),u*np.sin(tilt)))
            _lock(h,path,29 if j%3 else 16,s,normal,steps=42,detail=1)
        # 侧脸一小束落在颊边，避开眼尾，末端折回到下颌。
        for j in range(3):
            _lock(h,[(38,22,65),(59,2,48),(68,8,26),(71,15,1),
                     (73+j*2,21,-23),(68+j*3,21,-49),(61+j*4,19,-71),
                     (59+j*3,24,-88),(66+j*3,32,-103+7*j)],10+j*2,s,steps=30)
        for j in range(4):
            _lock(h,[(34,103,57),(65,119,36),(71,124,6),
                     (64,120,-24),(57+3*j,127,-48),(64+j*5,130,-67-j*6)],4+j,s)


def _bangs(h):
    """从发顶到眉毛分薄厚两层，发尖微弯，留出透光的细缝。"""
    for i, x in enumerate([-54,-46,-37,-26,-17,-7,3,15,27,36,46,54]):
        a=abs(x)/55
        # 分缝偏左，中央发束向两侧散开；前端留在眉峰上方。
        sweep=6*math.tanh((x+11)/14)+5
        end=19+3*math.sin(i*2.24)-18*a**5
        root=.43*x-6
        path=[(root,42,92),(.5*x-5,14,88-11*a*a),
              (.68*x-5,-6+9*a*a,76-12*a*a),
              (.78*x-4,-19+16*a*a,60-12*a*a),
              (x-sweep,-25+20*a*a,42-10*a*a),
              (x-.58*sweep,-25+21*a*a,31-13*a**4),
              (x,-21+21*a*a,end),(x+.58*sweep,-18+20*a*a,end-6)]
        w=[18,18,17,15,12,11,12,13,15,15,17,18][i]
        _lock(h,path,w,normal=A(x/86,-1,.31),steps=22,detail=1)
        if i in (1,3,5,7,8,9,10):
            _lock(h,[(u+4.8,v-1.3,z+1) for u,v,z in path],4.2,steps=20,detail=1)


def _pony(h, swords, tube):
    sign = -1 if swords else 1
    # 颅顶抬起后向后折，内芯托住根部，外层细发顺着马尾走向散开。
    tube(h, np.array([(0,91,88),(0,108,119),(0,125,143),(6,163,141),
                      (7,193,97),(4,201,12),(10,202,-97)])/1000,
         [.021,.018,.024,.028,.023,.017,.005],seg=28)
    for i in range(36):
        a = math.tau*i/36
        u, v = math.cos(a), math.sin(a)
        r = h.rng.uniform(19,34)
        end = (-474 if swords else -369) + h.rng.uniform(-64,58)
        path = [(13*u,95+13*v,90),(15*u,109+15*v,121),
                (r*u,136+13*v,149+v*22),(r*u+8,172+14*v,134+v*21),
                (r*u+20,202+v*r,71),(r*u+21,211+v*r,3)]
        for j in range(8):
            t = j/7
            path.append((u*(r+14*t)+26+32*t+19*math.sin(6*t+u*.6),
                         212+v*r+12*math.sin(a+t*6),-58+t*(end+58)))
        # 绕过发束顶端时让发片法线随弧度转动，避免从正面看到发片截边。
        angle = np.interp(np.linspace(0,len(path)-1,47),[0,1,2,3,4],[2.62,2.4,1.63,.73,0])
        normal = np.column_stack((np.full_like(angle, sign*u),v*np.cos(angle),v*np.sin(angle)))
        _lock(h,path,32 if i%3 else 23,sign,normal,steps=46,detail=1)
    for s in (-1,1):
        for i in range(4):
            _lock(h,[(48,82,42),(70,101,13),(61,127,-16),
                     (46+i*4,147,-41),(43+i*8,153,-63-i*6)],5+i,s)


def coiffure(h, key, low, comb, drape, tube):
    pony = key in ('swords','ranger')
    girl = key == 'girl'
    if girl:
        comb(h,True,A(0,.100,-.006),front=40,low=low,puff=.017,wide=.023,under=True,split=.071)
        _twins(h,tube)
        _bangs(h)
    else:
        knot = A(0,.105,.111) if pony else A(0,.098,.092)
        comb(h,key=='swords',knot,front=38,low=low,puff=.014,wide=.022,under=pony)
        if pony:
            _pony(h,key=='swords',tube)
        else:
            _waves(h)
            h.ribbon_ball(A(0,.102,.119),.032,20,.022,-.28,(1.27,.96,.88))
            for s in (-1,1):
                tube(h,np.array([(0,99,101),(34*s,86,105),(39*s,86,128),
                     (15*s,98,145),(-14*s,99,128),(-22*s,101,105)])/1000,
                     [.009,.013,.012,.011,.006],seg=18)
    _fringe(h,key)



def ornaments(key, distant=False):
    """用椭圆截面扫出丝带褶皱、簪杆和玉石，直接写顶点色。"""
    verts, faces, colors = [], [], []

    def sweep(path, width, color, depth=1., axis=(0,1,0), steps=12):
        seg = max(2,steps//3) if distant else steps
        count = 4 if distant else 10
        q = _curve(path,seg)
        tangent = _unit(np.gradient(q,axis=0))
        w = np.atleast_1d(width)
        radius = np.interp(np.linspace(0,1,seg+1),np.linspace(0,1,len(w)),w)
        base = hexed(color)
        up = np.array(axis,float)
        for k, (center, direction, r) in enumerate(zip(q,tangent,radius)):
            up = _unit(up-direction*np.dot(up,direction))
            across = np.cross(up,direction)
            start = len(verts)
            for j in range(count):
                a = math.tau*j/count
                delta = math.cos(a)*across + math.sin(a)*up*depth
                verts.append((center+r*delta)/1000)
                light = .83+.13*math.sin(2*a)+.14*math.sin(k*math.pi/seg)
                colors.append(base*light)
                if k:
                    m, n = start+j, start+(j+1)%count
                    faces.append((m-count,n-count,n,m))
            if k in (0,seg):
                ring = tuple(range(start,start+count))
                faces.append(ring if k else ring[::-1])

    def bead(x,y,z,r,color,stretch=1.):
        sweep([(x,y,z-r*stretch),(x,y,z+r*stretch)],
              np.maximum(.025,np.sin(np.linspace(0,math.pi,7))**.65)*r,
              color,steps=6)

    gold, silver, jade = 0xe6bd7b, 0xe0f2fa, 0x9adccf
    if key == 'girl':
        # 蓝缎系在两侧，头顶的小褶边和裙上的荷叶边呼应。
        arc = np.linspace(-1.32,1.32,45)
        def band(r, depth):
            return [(84*r*math.sin(a),depth-7*math.cos(a),9+96*r*math.cos(a)-8*math.cos(a)**4) for a in arc]
        sweep(band(1,48),[5,11,12,11,5],0x426596,.26,axis=(1,0,0),steps=44)
        if not distant:
            for d in (36,61):
                edge = [(x*(1+.044*math.cos(i*math.pi)),y,z+4.5*math.cos(i*math.pi))
                        for i,(x,y,z) in enumerate(band(1.017,d))]
                sweep(edge,3.8,0xfff9ed,.68,steps=94)
            for i,(x,y,z) in enumerate(band(1.046,45)):
                if i%2==0:
                    bead(x,y-3,z,2.3,0xfff3db)
        # 低扎的浅蓝丝绸结，珍珠朝向侧前方。
        for s in (-1,1):
            def ribbon(path,width,c):
                sweep(np.array(path)*A(s,1,1),width,c,.32,steps=16)
            sweep([(s*74,95,-7),(s*82,99,-9),(s*91,100,-12)],
                  [18,18,17],0x6487bf,steps=6)
            ribbon([(83,63,-4),(84,62,13),(94,65,24),(103,69,19),
                    (100,69,6),(85,64,-6)],[5,10,11,12,6],0xabcff5)
            ribbon([(84,64,-5),(101,60,2),(117,64,0),(118,67,-10),
                    (105,64,-15),(88,63,-8)],[5,9,13,13,5],0x80afe8)
            ribbon([(87,63,-7),(101,61,-27),(98,64,-43),(99,67,-56),
                    (109,71,-69)],[5,10,8,6,1],0x93c2f1)
            ribbon([(88,62,-6),(115,67,-21),(124,73,-37),
                    (123,77,-49)],[4,9,7,2],0x739edb)
            bead(s*86,59,-5,7,gold)
            bead(s*86,55,-5,6,0xfff8e9)
            if not distant:
                ribbon([(87,56,-3),(90,52,10),(99,57,22)],[.7,1.5,.4],0xfff8e9)
                ribbon([(89,55,-6),(101,52,0),(116,56,-2)],[.7,1.5,.4],0xfdf5e5)
    elif key == 'noble':
        sweep([(-76,100,110),(0,95,121),(73,90,132)],
              [.85,2.8,3,3.8],0xdaf7e5)
        sweep([(48,92,128),(68,90,131),(89,89,135)],
              [2,4,7,5,.4],jade,.55)
        bead(52,92,129,4.3,gold)
        for s in (-1,1):
            sweep([(0,63,106),(20*s,65,110),(40*s,77,118),(40*s,98,120),
                   (31*s,123,113),(0,136,107)], [2,3,3,2],gold)
            sweep([(0,59,112),(12*s,60,122),(27*s,66,129),(34*s,73,139)],
                  [.9,4,5,.2],0xc5ebd7,.55)
            if not distant:
                sweep([(0,60,112),(13*s,61,111),(27*s,67,117),(38*s,73,128)],
                      [1,3,3.5,.25],jade,.5)
        bead(0,59,117,7,gold,1.48)
        bead(0,56,117,6,0x479489,1.44)
    else:
        swords = key == 'swords'
        trim, fabric = (silver,0x253963) if swords else (gold,0x961c2b)
        # 束带的轴线沿马尾根部，边缘留两道细滚边。
        for z,r,c,height in [(115,24,fabric,22),(106,25,trim,2),(125,25,trim,2)]:
            if distant and c == trim:
                continue
            sweep([(0,104+(z-115)*.54,z-height/2),(0,104+(z-115)*.54+height*.55,z+height/2)],
                  [r,r*.94,r],c,axis=(1,0,0),steps=4)
        if swords:
            # 留一枚窄绸结和贴耳珍珠，不让长缎带从侧面伸进脸的轮廓。
            for s in (-1,1):
                sweep([(0,78,110),(s*19,75,114),(s*33,83,113),
                       (s*26,89,105),(0,89,107)],
                      [4,8,9,6,4],0x882641,.24,steps=16)
                bead(s*69,46,-37,4,0xfff3df)
            bead(0,75,110,5,0xffead3)
        else:
            for s in (-1,1):
                sweep([(s*14,100,118),(s*34,111,121),(s*58,128,89),
                       (s*76,149,32),(s*72,161,-26),(s*87,171,-89+s*26),
                       (s*84,187,-178+s*47)], [5,9,8,7,6,4,2],fabric,.15,steps=24)
            sweep([(-17,84,112),(0,79,116),(16,85,119)],2.5,0xbf3940)
            bead(0,77,117,5.5,gold)
            bead(0,73,117,3.8,0x7c1623)
    return colour(make('gear-far' if distant else 'gear',verts,faces),np.array(colors))

