"""书生、仕女试妆。坐标用相对双眼中点的毫米，仍用原来的底模、骨骼和贴图布局。"""
import numpy as np


def profile(key, base):
    lady = key == 'lady'
    look = base.copy()
    look.update(skin=0xffddcb if lady else 0xf6cdb6, rough=.24, pores=.21, relief=.17,
                iris=6.48 if lady else 6.20, irisc=0x342021 if lady else 0x2a1e19,
                px=2048, portrait=True)
    if not lady:
        # 原底模收嘴后唇峰退到了下巴后面。把唇周一起送回，不单独挤出唇珠。
        look['sliders'] = {**base['sliders'], 'mouth/mouth-trans-backward': .65,
                           'eyes/*-eye-corner2-up': .12, 'eyebrows/eyebrows-trans-down': 0.,
                           'cheek/*-cheek-volume-decr': .12, 'mouth/mouth-angles-up': .1,
                           'mouth/mouth-lowerlip-volume-decr': .52, 'mouth/mouth-upperlip-volume-decr': .48}
    # 眉眼取自两张独立的定妆图，定位点见 court_material.coordinates。
    look['style'] = dict(base['style'],
                         # 降低外眦，内眼角略放开。下睑的低点往里移，外侧随笑肌抬起。
                         lid=[14.36,-3.05,41.3,-.64,5.72,.46,2.04,.505] if lady else
                             [14.6,-3.85,42.9,-1.86,6.25,.485,2.43,.56],
                         wide=[[-94,21],[-86,30],[-76,38],[-63,45],[-50,51],[-34,55],[-16,60],[10,65],[30,66]] if lady else
                              [[-98,23],[-90,34],[-80,44],[-68,51],[-55,56],[-40,59],[-20,63],[0,65],[30,67]],
                         bridge=1.3 if lady else 2.45, alar=-.045 if lady else -.052,
                         tip=-.03 if lady else .035, ridge=.18 if lady else .58,
                         point=0, hollow=.14 if lady else .24, neck=.185 if lady else .155)
    look['fix'] = dict(base['fix'], mouth=-.08 if lady else -.035, thin=.18 if lady else .12,
                       trough=.92, short=.102 if lady else .11)
    return look


def mouth_curve(lady, x):
    # 闭唇的弧线随唇珠略向下弯，外侧向嘴角上提。形变和唇线共用。
    ax = np.abs(x)
    return ((1.54 if lady else 2.1) * np.exp(-((ax - 18)/7.3)**2)
            + .52 * np.exp(-((ax-5.3)/3.3)**2) - .22 * np.exp(-(ax/3.6)**2))


def expression(v, human, lady):
    # 提唇角，嘴缝和唇周一起动，避免上下唇分开。
    x, y, z = (v - human.joint(v, 'l-eye') * np.array([0, 1, 1])).T * 100
    seam = (human._seam(v) - human.joint(v, 'l-eye')[1]) * 100
    front = np.clip((z + 8) / 14, 0, 1)
    smile = (.85 if lady else .27) * mouth_curve(lady, x) * np.exp(-((y - seam)/10)**2)
    v[:, 1] += smile * front / 100
    # 轻提颊部，让唇角的弧度接到眼下，避开鼻翼和睑缘。
    cheek = np.exp(-((np.abs(x)-32)/14)**2 - ((y+23)/12)**2) * front
    v[:, 1] += (.85 if lady else .36) * cheek / 100
    v[:, 2] += (.58 if lady else .72) * cheek / 100
    # 下颏向两侧、颏唇沟平滑过渡。仕女收上唇，书生保留唇峰和下唇间的弧线。
    chin = (1.6 if lady else 3.4) * np.exp(-(x/24)**2 - ((y + (77 if lady else 86))/15)**2)
    upper = np.exp(-(x/13)**2 - ((y - seam - (3.35 if lady else .4))/4.55)**2)
    lower = np.exp(-(x/14)**2 - ((y - seam + 4.65)/4.5)**2)
    v[:, 2] -= (chin + (2.8 * upper - 1.47 * lower if lady else -.95 * upper - .72 * lower)) * front / 100
    # 鼻翼根部的拱形在正面会露出整段鼻孔。压低翼缘、收起鼻小柱，鼻尖留圆。
    ax = np.abs(x)
    base = -36 if lady else -40
    ala = np.exp(-((ax-5.8)/5.5)**2 - ((y-base)/6.4)**2) * np.clip((z-11)/10, 0, 1)
    v[:, 1] += ((base-y) * .16 - .23) * ala / 100
    v[:, 1] -= .44 * np.exp(-(x/5.8)**2 - ((y-base+2)/5)**2) * front / 100
    v[:, 2] -= (2.2 if lady else 1.45) * np.exp(-(x/9)**2 - ((y-base-5)/9)**2) * front / 100
    # 鼻尖取圆，软化两翼突起；只处理鼻尖表层，保留鼻孔轮廓。
    tip = np.exp(-(x/10)**2 - ((y-base-6)/9)**2) * np.clip((z-18)/12, 0, 1)
    smooth = human._calm(v, tip > .01, 4)
    v += (smooth - v) * (.77 * tip)[:, None]
    v[:, 2] += (1.1 * np.exp(-(x/4.5)**2 - ((y-base-6)/4.6)**2) * front - 1.06 * ala) / 100
    # 沿下颌缘柔化原低面数模型的折角，避开嘴角、脖子和鬓角。
    jaw = np.clip((-y-26)/32, 0, 1) * np.clip((z+51)/26, 0, 1) * np.clip((y+114)/20, 0, 1)
    jaw *= np.maximum(np.clip((ax-22)/17, 0, 1), np.clip((seam-y-13)/11, 0, 1))
    smooth = human._calm(v, jaw > 0, 4)
    v += (smooth - v) * (jaw * (.79 if lady else .65))[:, None]
    # 固定额头、发际和脖根，以眼线为零点匹配鼻底、嘴缝、颏底高度。
    drop = np.interp(-y, [8, 30, 39, 53, 63, 85, 99, 145],
                     [0, 4.5, 5.3, 6, 6, 7.2, 7, 0] if lady else [0, 4.9, 4.4, 3.45, 3.45, 6.3, 6, 0])
    v[:, 1] -= drop * np.clip((z+65)/39, 0, 1) / 100
    v[:, 0] *= 1 + .11 * np.exp(-(x/23)**2 - ((y+(78 if lady else 90))/12)**2) * front
    # 脸和颈部相接处收圆，颏底略向颈后上提，避免侧面形成一条水平的硬边。
    v[:, 1] += np.clip((-y-68)/21,0,1) * np.clip((y+132)/25,0,1) * np.clip((8-z)/35,0,1) * .038
    # 颈侧靠近衣领的地方预先收一圈，让颌下逐渐过渡到领口。
    neck = np.clip((-y-52)/43,0,1) * np.clip((y+163)/36,0,1) * np.clip((3-z)/35,0,1)
    v[:,0] *= 1 - (.19 if lady else .17) * neck
    # 用已调整的眼线下高度限定颏底，向下唇和颈前平滑淡出。
    depth = (human.joint(v, 'l-eye')[1] - v[:, 1]) * 100
    bottom = np.clip((depth - (73 if lady else 80)) / (18 if lady else 22), 0, 1)
    forward = np.clip((z + 35) / 26, 0, 1)
    weight = bottom**2 * (3 - 2*bottom) * forward**2 * (3 - 2*forward)
    # 中央上提、两侧略展。书生保留更宽的方圆底，仕女沿鹅蛋弧线收拢。
    lateral = v[:, 0] * 100
    v[:, 1] += (3.6 if lady else 4.7) * weight * np.exp(-(lateral/24)**2) / 100
    v[:, 0] *= 1 + (.18 if lady else .29) * weight * np.exp(-(lateral/26)**2)
    return v
