"""四位主角的头部参数。沿用已校准的男女底模，头围和颈圈与服装共用。"""
import numpy as np

from portrait_style import profile

# 皮肤、虹膜、瞳色、睑线、各高度半脸宽度（毫米）、鼻梁、面颊凹陷
SHAPES = {
    'girl': (0xffe1da, 6.91, 0x70422e, [15.2,-3.32,43.3,-1.98,7.32,.49,2.83,.5],
             [25,34,42.5,50.6,56.2,60.5,63,65,66], .58, .01),
    'swords': (0xffded2, 6.43, 0x352024, [13.2,-3.55,42.4,-.21,6.34,.46,2.48,.47],
               [22.5,31,39.5,46.5,52,57.5,61,65,66], 1.51, .05),
    'ranger': (0xe2b08b, 6.01, 0x281b17, [15.15,-3.4,43.4,-.97,5.43,.47,2.23,.55],
               [27,38,49,55,59,62,64,66,68], 3.25, .42),
    'noble': (0xf7d4c2, 6.29, 0x422519, [14.28,-3.69,43.72,.24,5.48,.47,2.13,.54],
              [24,34,43,49,54,58,62,65,67], 2.8, .22),
}


def character(key, looks):
    template = 'lady' if looks[key]['female'] else 'scholar'
    look = profile(template, looks[template])
    skin, iris, irisc, lid, widths, bridge, hollow = SHAPES[key]
    look.update(skin=skin, iris=iris, irisc=irisc, portrait=key)
    style = look['style']
    style.update(lid=lid, bridge=bridge, hollow=hollow,
                 wide=[(z,w) for (z,_),w in zip(style['wide'],widths)])
    if key == 'ranger':
        style.update(alar=.015, tip=.065, ridge=1.0)
    elif key == 'noble':
        style.update(alar=-.085, tip=-.035, ridge=.77)
    elif key == 'girl':
        style.update(alar=-.025, tip=.01, ridge=.09)
    elif key == 'swords':
        style.update(alar=-.035, tip=.02, ridge=.17)
    if key in ('girl','swords'):
        look.update(relief=.095, pores=.12)
    return look


def features(v, human, key):
    x, y, z = (v - human.joint(v, 'l-eye') * np.array([0,1,1])).T * 100
    seam = (human._seam(v) - human.joint(v, 'l-eye')[1])*100
    ax = np.abs(x)
    front = np.clip((z+11)/15,0,1)
    # 颧弓、鼻尖、嘴角、唇宽和下颏各自调整，发际和颈根不随表情变化。
    cheek, tip, smile, breadth, roundness = {
        'ranger': (1.4,1.14,1.35,.09,.72), 'noble': (.18,.86,-.28,-.02,.25),
        'swords': (1.05,-.14,.55,-.012,.6), 'girl': (1.2,-.58,.28,-.04,1.15)
    }[key]
    v[:,2] += front * (cheek*np.exp(-((ax-35)/16)**2-((y+26)/18)**2)
                         + tip*np.exp(-(x/9)**2-((y+32)/10)**2))/100
    lip = front * np.exp(-((y-seam)/11)**2)
    v[:,1] += smile*lip*np.exp(-((ax-19)/8)**2)/100
    v[:,0] *= 1 + breadth*lip*np.exp(-((ax-16)/15)**2)
    v[:,1] += roundness*front*np.exp(-(x/22)**2-((y-seam+33)/11)**2)/100
    if key in ('girl','swords'):
        # 柔化鼻柱下缘与人中的落差，保留鼻翼、唇峰和嘴缝。
        philtrum = np.exp(-(x/10)**2-((y+46.7)/4.4)**2) * np.clip((z-14)/4,0,1)
        v[:,2] += .009 * philtrum
    return v
