"""定妆图上的左右眼角、眼睑采样点、鼻翼和唇缝。图像坐标单位是像素。"""
import numpy as np

# 比例、中心线、眼角、上睑、下睑、鼻翼、唇缝、色温补偿
LANDMARKS = {
    # 水手服用单人正脸，洋装取双人参考的右半张。
    'swords': (7.12,639,485,(541,346,742,929),
             [520,493,474,462,455,453,456,462,475,487],
             [523,514,515,517,518,517,514,507,498,488],
             (646,730,105,14.65), (646,899,157,20.6), (1.036,1.052,1.056)),
    'girl': (5.03,1334,361,(1257,1119,1416,1553),
             [388,364,350,341,337,336,338,343,352,366],
             [392,385,384,385,386,385,383,378,372,367],
             (1340,538,80,14.0), (1341,660,117,19.7), (1.038,1.051,1.05)),
    'noble': (4.58,1089,255,(1020,894,1160,1284),
              [272,260,250,244,239,236,235,236,239,245],
              [277,272,273,275,277,277,275,271,263,251],
              (1092,452,69,15.25), (1095,550,96,21.2), (1.078,1.094,1.115)),
    'ranger': (4.42,369,252,(302,184,438,553),
               [268,255,245,239,236,235,235,237,241,248],
               [273,269,270,272,273,273,272,269,264,254],
               (372,447,74,17.3), (374,542,109,23.55), (1.09,1.105,1.12))
}


def project(key, x, z, up, low, ramp):
    scale,cx,cy,ends,upper,lower,nose,mouth,balance = LANDMARKS[key]
    ax = abs(x)
    u, v = cx+x*scale, cy-z*scale
    # 眼球单独贴图，在内外眦柔和地接上两边眼线。
    t = (ax-up[0,0])/(up[-1,0]-up[0,0])
    a = np.where(x<0, ends[0], ends[2])
    b = np.where(x<0, ends[1], ends[3])
    over = z-np.interp(ax,up[:,0],up[:,1])
    under = np.interp(ax,low[:,0],low[:,1])-z
    steps = np.linspace(0,1,len(upper))
    h = np.where(over>under,np.interp(t,steps,upper)-np.maximum(0,over)*scale,
                 np.interp(t,steps,lower)+np.maximum(0,under)*scale)
    k = ramp(t,-.25,.05)*ramp(t,1.25,.96)*ramp(abs(z),13,5)
    u += (a+(b-a)*t-u)*k
    v += (h-v)*k
    # 给眉心留空，不把原图较高的眉峰放大。
    lift = {'girl':-.9,'swords':.34,'ranger':2.5,'noble':2.25}[key]
    v += scale*ramp(z,4,11)*ramp(z,27,19)*ramp(ax,40,12)*lift

    nx,ny,nw,nr = nose
    mx,my,mw,mr = mouth
    nz,mz = (-33.25,-58.84) if key in ('girl','swords') else (-42.3,-64.54)
    mid = ramp(z,1,-21)*ramp(ax,44,21)
    mix = ramp(z,nz-8,mz+6)
    u += mid*((nx+x*nw/nr)*(1-mix)+(mx+x*mw/mr)*mix-u)
    y = np.interp(z,[mz-19,mz,nz-5,nz,-8],[my+19*scale,my,ny+5*scale,ny,cy+8*scale])
    v += mid*ramp(z,mz-23,mz-9)*(y-v)
    gloss = ramp(abs(v-my),scale*9.6,scale*3.5)*ramp(abs(u-mx),mw,mw*.74)
    if key in ('girl','swords'):
        # 两幅画上的笑弧比网格的唇缝更高。分别配准，避免嘴角出现双线。
        rise = 1.72 if key == 'girl' else 1.97
        curve = ramp(ax,2,mr+3)
        v -= ((23 if key=='girl' else 31)-scale*rise)*curve*ramp(abs(z-mz),19,7)
        # 鼻翼下投影在鼻底终止，避免重复到人中。
        v += 6*ramp(z,-37,-44)*ramp(z,-54,-47)*ramp(ax,21,8)
    else:
        rise = {'ranger':1.86,'noble':.28}[key]
    return u,v,balance,mz+rise*ramp(ax,6,mr),gloss
