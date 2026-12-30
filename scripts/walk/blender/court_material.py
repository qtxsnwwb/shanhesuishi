"""从原创定妆材质烘焙书生和仕女的脸。输入点为头部 UV 对应的三维位置，单位毫米。
眼裂内部由独立眼球负责。耳朵、下颌背面、颈部沿用底模材质，额头外圈接底发。
"""
from pathlib import Path

import numpy as np
from PIL import Image

# 书生正面原图的鼻翼与唇缝按网格中线独立定位。
SCHOLAR_LIP = -64.54
SCHOLAR_NOSE = -42.3


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def sample(atlas, u, v):
    x, y = u.astype(int), v.astype(int)
    dx, dy = (u-x)[:, None], (v-y)[:, None]
    a = atlas[y, x]*(1-dx) + atlas[y, x+1]*dx
    b = atlas[y+1, x]*(1-dx) + atlas[y+1, x+1]*dx
    return a*(1-dy) + b*dy


def coordinates(lady, x, z, up, low):
    # 每只眼单独定位。贴图上的上下睑边缘对应网格实际的上下睑弧线。
    ax = np.abs(x)
    scale, cx, cy = (3.51, 1174, 472) if lady else (6.62, 632, 443)
    if lady:
        inner = np.where(x < 0, 1124., 1225.)
        outer = np.where(x < 0, 1026., 1321.)
        upper = [485, 473, 462, 456, 454, 455, 458, 463, 470, 474]
        lower = [488, 488, 487, 487, 487, 487, 486, 484, 480, 476]
    else:
        inner = np.where(x < 0, 532., 735.)
        outer = np.where(x < 0, 352., 912.)
        upper = [467, 446, 430, 421, 417, 416, 418, 425, 435, 448]
        lower = [474, 469, 469, 470, 472, 473, 473, 470, 464, 454]

    dx = (ax - up[0,0]) / (up[-1,0] - up[0,0])
    lid_x = inner + (outer-inner) * dx
    above = z - np.interp(ax, up[:,0], up[:,1])
    below = np.interp(ax, low[:,0], low[:,1]) - z
    t = np.linspace(0., 1., len(upper))
    lid_y = np.where(above > below,
                     np.interp(dx, t, upper) - np.maximum(above, 0)*scale,
                     np.interp(dx, t, lower) + np.maximum(below, 0)*scale)
    # 眼角以外连续过渡到眉弓及苹果肌。左右留少量天然的不对称。
    eye_mix = ramp(dx, -.23, .05) * ramp(dx, 1.24, .97) * ramp(abs(z), 14, 5)
    u = cx + x*scale
    v = cy - z*scale
    u += (lid_x-u)*eye_mix
    v += (lid_y-v)*eye_mix
    # 睑缘配准之后再提眉头，避免眼线把眉头重新往下拉。
    brow = ramp(z, 4.5, 12) * ramp(z, 31, 21) * ramp(ax, 2, 11) * ramp(ax, 54, 43)
    inner_brow = ramp(ax, 36, 14)
    lift = (1.45 if lady else .85) * inner_brow - (.43 if lady else .6)*ramp(ax,26,41)
    v += scale * brow * lift
    u -= np.sign(x) * scale * brow * inner_brow * (.46 if lady else .35)

    # 鼻和唇以中心线独立定位，避免对称网格把唇珠、鼻尖偏到一侧。
    nose_z, nose_w, mouth_z, mouth_w = (-32.5,14.5,-58.84,20.5) if lady else (SCHOLAR_NOSE,16.1,SCHOLAR_LIP,21.9)
    nose_y, lip_y = (589,677) if lady else (728,885)
    centre = ramp(z, 1, -20) * ramp(ax, 43, 20)
    mouth = ramp(z, nose_z-7, mouth_z+6)
    nose_scale = (51 if lady else 110) / nose_w
    lip_scale = (74 if lady else 144) / mouth_w
    u += centre * (cx + 4 + x*(nose_scale*(1-mouth) + lip_scale*mouth) - u)
    mid = np.interp(z, [mouth_z-22, mouth_z, nose_z-6, nose_z, -9],
                    [lip_y+22*scale, lip_y, nose_y+(21 if lady else 37), nose_y, cy+9*scale])
    v += (mid-v)*centre*ramp(z, mouth_z-24, mouth_z-10)
    return u, v


def bake_portrait(look, rgb, pos, hit, up, low):
    lady = look['female']
    wet = np.zeros(hit.shape, 'f4')
    filename, size = ('portrait-source.png', (1536,1024)) if lady else ('scholar-source.png', (1254,1254))
    key = look['portrait']
    soft = key in ('swords','girl')
    if key is not True:
        from ensemble_uv import project
        filename, size = {
            'swords': ('sailor-source.png', (1254,1254)),
            'girl': ('duo-source.png', (1774,887)),
        }.get(key, ('ensemble-source.png', (2172,724)))
    with Image.open(Path(__file__).with_name(filename)) as source:
        if source.size != size:
            raise ValueError('定妆素材尺寸与面部定位点不符')
        atlas = np.asarray(source.convert('RGB'), 'f4') / 255
    # 只给朝前的头部区域分配投影坐标。颌下和太阳穴渐变到底色。
    mask = hit & (pos[:,:,1] < 29) & (pos[:,:,2] > -104) & (pos[:,:,2] < 58)
    x,y,z = pos[mask].T
    ax = abs(x)
    if key is True:
        u,v = coordinates(lady,x,z,up,low)
        balance = [1.062,1.080,1.086] if lady else [1.074,1.101,1.142]
        seam = (-58.84 if lady else SCHOLAR_LIP) + (1.42 if lady else .42)*ramp(ax,5,20)
        if lady:
            lip = ramp(abs(v-678),32,13) * ramp(abs(u-1178),72,52)
        else:
            lip = ramp(abs(v-885),58,24) * ramp(abs(u-636),143,102)
    else:
        u,v,balance,seam,lip = project(key,x,z,up,low,ramp)
    value = sample(atlas,np.clip(u,0,atlas.shape[1]-2),np.clip(v,0,atlas.shape[0]-2))
    # 原画带柔光，抬起中间色，保留眉睫、唇纹和眼周冷暖层次。
    value = np.clip(value * balance, 0, 1) ** 2.05
    # 浓眉在背光处容易成一块黑色，淡化眉头并保留毛流。
    brow = ramp(z,5,10)*ramp(z,24,18)*ramp(ax,4,11)*ramp(ax,46,28)
    value += brow[:,None] * (1-value) * (.021 if lady else .011)
    limit = np.interp(z, [-104,-84,-66,-41,-20,0,18,35,55],
                      [4,26,40,53,59,57,55,49,38] if lady else
                      [10,33,45,53,59,59,55,48,38])
    if key in ('noble','ranger'):
        # 三联图的发际较低，额头要在采到发根前淡出。
        limit = np.minimum(limit, np.interp(z,[0,18,29,39,52],[56,52,48,40,24]))
    if soft:
        # 眼尾和颊上的标记需要完整覆盖。靠近耳根、额角与底色融合。
        limit = np.minimum(limit,np.interp(z,[0,17,32,51],[59,56,50,38]))
    k = ramp(y,27,5) * ramp(ax-limit,2,-6) * ramp(z,54,40) * ramp(z,-102,-84)
    # 闭唇处的遮蔽只留在唇缝，消除口内衬露白。
    crease = np.exp(-((z-seam)/.86)**2) * ramp(ax,22,18)
    value *= 1 - crease[:,None] * np.array([.35,.53,.50])
    base = rgb[mask]
    rgb[mask] = base + (value-base)*k[:,None]
    wet[mask] = k * (.035 + lip*(.29 if lady else .17))
    # 在贴图与头发交界处保留原有的底发覆盖。
    x,y,z = pos[hit].T
    ax = abs(x)
    # 把耳下、颌后渐变到颈部的底色，避免正面定妆的光影带到颈侧。
    throat = ramp(y, 8, 27) * ramp(-z + .64*ax, 57, 83)
    tone = (np.array([(look['skin'] >> s) & 255 for s in (16,8,0)]) / 255)**2.2
    rgb[hit] += (tone * [.94, .91, .89] - rgb[hit]) * throat[:,None]
    edge = (54 if lady else 57) - 3*ramp(ax,0,14) + 4*ramp(ax,14,34) - 46*ramp(ax,40,72)
    root = ramp(z-edge,0,11) * (y<60) + ramp(y,55,75)*ramp(z,-62,-40)
    ear = ramp(ax,70,74) * (y<98) * (z<27) * (z>-60)
    fade = (.93*np.clip(root,0,1)*(1-ear))[:,None]
    hair = [.032,.011,.007] if key == 'girl' else [.006,.004,.010]
    rgb[hit] = rgb[hit]*(1-fade) + np.array(hair)*fade
    np.clip(rgb,0,1,out=rgb)
    return wet
