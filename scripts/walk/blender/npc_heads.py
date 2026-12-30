"""市井人物。使用 e0ac2e5 的 heads.py、face.py、faces.json 及对应 face.py 输出。
Blender -b --factory-startup -t 3 -P npc_heads.py -- source=底模脚本目录 work=底模输出目录 only=f1,boy
python -B npc_heads.py work=底模输出目录 only=f1,boy 压缩网格、缩小贴图。省略 only 导出全部十四张。"""
import sys
from pathlib import Path
import numpy as np

# 底模、颊宽、下颌宽、下庭长度、肤色
CAST = {
    'f1': ('swords', .045, .07, -.034, (1., .975, .94)),
    'f2': ('lady', .073, .15, .034, (.968, .94, .91)),
    'f3': ('lady', -.025, .17, .073, (.92, .89, .855)),
    'm1': ('scholar', .066, .083, -.046, (.986, .95, .922)),
    'm2': ('porter', -.035, -.084, .061, (1., .978, .955)),
    'm3': ('elder', .048, .073, -.033, (.98, .953, .919)),
    'boy': ('girl', .11, .165, -.155, (.97, .945, .895)),
    'girl': ('girl', .084, .106, -.132, (1., .98, .957)),
    'f4': ('girl', .058, .123, -.055, (1., .963, .936)),
    'f5': ('lady', -.068, -.045, -.013, (1., .995, .973)),
    'f6': ('swords', .093, .145, .045, (.944, .894, .848)),
    'm4': ('ranger', -.026, .024, -.018, (.98, .934, .898)),
    'm5': ('noble', .054, .147, .041, (.968, .941, .911)),
    'm6': ('guard', .073, .136, -.05, (.918, .88, .836)),
}
HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'public/walk/heads'


def sculpt(obj, key):
    _, cheek, jaw, length, _ = CAST[key]
    p = h.points(obj)
    x, y, z = p.T
    face = h.st(.083-y, 0., .044)
    lower = h.st(-z, .009, .064) * h.st(z, -.133, -.094) * face
    x *= 1 + lower * (cheek + (jaw-cheek) * h.st(-z, .04, .077))
    y -= lower * cheek * .035 * h.st(abs(x), .013, .044)
    if key in ('boy', 'girl'):
        y += .005 * lower * h.st(.024-abs(x), 0., .022)
        z += .005 * h.st(z, .019, .103)
    if key == 'f3':
        z -= .006 * lower * h.st(abs(x), .021, .048)
        y += .004 * lower * np.exp(-((abs(x)-.023)/.007)**2)
    z *= 1 + length * lower
    h.place(obj, p)


# 眼裂、眉弓、鼻翼和嘴型分开雕。眼球、睫毛和眼周一起动，保持闭眼时贴合。
FEATURES = {
    # 眼距、眼尾升降、眉高、鼻宽、唇宽、嘴角
    'f4': (.0012, -.0016, .001, -.12, -.065, .0016),
    'f5': (-.0014, .0022, .0023, -.06, .09, .0009),
    'f6': (.0021, .0005, -.0014, .14, .155, .0018),
    'm4': (-.001, .0014, .002, -.08, .045, .0013),
    'm5': (.0016, -.001, -.002, .08, -.035, .0005),
    'm6': (.0022, -.0018, .001, .135, .113, .0017),
}


def detail(obj, key):
    gap, slope, brow, nose, lips, smile = FEATURES[key]
    p = h.points(obj)
    x, y, z = p.T
    r = abs(x)
    front = 1-h.st(y, .014, .047)
    eyes = front*h.st(r,.005,.016)*(1-h.st(r,.046,.063))*(1-h.st(abs(z),.012,.031))
    mouth = front*(1-h.st(abs(z+.064),.006,.021))*(1-h.st(r,.022,.04))
    bridge = front*(1-h.st(abs(z+.036),.007,.026))*(1-h.st(r,.011,.023))
    z += eyes*slope*np.clip((r-.026)/.015,-.55,1.) + mouth*smile*h.st(r,.004,.021)
    z += front*brow*h.st(z,.008,.019)*(1-h.st(z,.024,.039))*(1-h.st(r,.04,.056))
    x += np.sign(x)*gap*eyes + x*(lips*mouth+nose*bridge)
    h.place(obj,p)


def coiffure(a, key, center):
    if key == 'f4':
        # 两侧盘髻、薄碎刘海。
        for side in (-1,1):
            c = h.A(.077*side,.053,.068)
            a.ribbon_ball(c, .032, 16, .023, -.4, (1.,1.,1.04))
            ring = [c+h.A(.029*np.cos(t),.024*np.sin(t),.013*np.sin(t)) for t in np.linspace(0,6.5,14)]
            h.tube(a, ring, [.006]*3, sides=7, seg=15)
        for x in np.linspace(-.054,.054,13):
            h.lock(a,[(x*.48,.074,.003),(x*.68,.055,.013),(x*.93,.037,.011),
                      (x+.006,.021-.009*(x/.054)**2+.003*np.cos(212*x),.005)],wide=.012,n=2)
        h.side(a,-.05)
    if key == 'f5':
        # 高髻上绕一对向内的发环，颊边留长鬓。
        for side in (-1,1):
            knots = [center+h.A(side*x,.009*y,z) for x,y,z in
                     ((.01,0,-.018),(.042,.5,.006),(.042,1,.032),(.022,0,.054),(.006,-.5,.029),(.01,0,-.006))]
            h.tube(a,knots,[.014,.013,.012,.011,.012],sides=9,turns=.65,seg=18)
        h.both(a,[(.003,.067,.006),(.032,.052,.016),(.056,.023,.01),(.065,-.026,.01),(.056,-.077,.01)],wide=.016,n=5,seg=11)
        h.side(a,-.037)
    if key == 'f6':
        for j in range(5):
            h.lock(a,[(.031,.071,.004),(.018,.057,.014),(-.018,.037+.005*j,.012),
                      (-.051,.015+.004*j,.009),(-.068,-.019+.004*j,.005)],wide=.016,n=3)
        h.side(a,-.03)
    if key in ('m4','m5','m6'):
        h.side(a,-.049 if key=='m6' else -.026)
    if key == 'm5':
        # 短髭，与长髯老人区分。
        for side in (-1,1):
            for i in range(6):
                root=h.rim(a,side*(.003+.003*i),-.055-.0004*i)+h.A(0,-.002,0)
                a.card([root,root+h.A(side*.007,-.003,-.002),root+h.A(side*.013,-.001,-.007),
                        root+h.A(side*.014,.002,-.011-.001*i)],[.003,.007,.006,.001],
                       out=h.A(side*.2,-1,0),cell=1,seg=6)


def hair(obj, key, rough):
    female = key.startswith('f') or key == 'girl'
    a = h.Hair(obj, 391 + list(CAST).index(key), rough)
    low = {'boy': -.011, 'girl': -.009, 'f3': .004}.get(key, -.003)
    sweep, lift, radius, tilt = {
        'f1': (.096, .074, .035, -.65), 'f2': (.11, .018, .038, -.9),
        'f3': (.104, -.026, .032, -1.2), 'girl': (.058, .097, .026, -.32),
        'm1': (.044, .11, .022, -.13), 'm2': (.061, .1, .021, -.25),
        'f4': (.071,.076,.018,-.48), 'f5': (.039,.116,.033,-.21),
        'f6': (.112,.001,.042,-1.05), 'm4': (.053,.104,.021,-.19),
        'm5': (.048,.093,.024,-.32), 'm6': (.063,.071,.019,-.27),
        'm3': (.077, .085, .023, -.32), 'boy': (.025, .1, .018, -.05)
    }[key]
    knot = a.on(h.A(0, sweep, lift), .005)
    h.comb(a, female, knot, front=34, low=low, puff=.012 if female else .006)
    center = knot + h.A(0, -np.sin(tilt), np.cos(tilt)) * radius * .49
    a.ribbon_ball(center, radius, 18, radius*.73, tilt, (1.18 if female else 1., 1, .93))
    if female:
        for layer in range(2):
            ring = [center + h.rot('x', tilt) @ h.A(1.18*np.cos(t), np.sin(t), layer*.43-.28) * radius
                    for t in np.linspace(0, 6.48, 13)]
            h.tube(a, ring, [.007]*3, sides=7, turns=1.5, seg=14)
    if key in ('f1', 'girl', 'm1'):
        h.both(a, [(.004,.064,.004),(.029,.051,.01),(.053,.036,.007),(.064,.009,.006),(.065,-.021,.007)], wide=.014, n=4)
        h.side(a, -.041)
    if key == 'm3':
        h.whiskers(a)
    coiffure(a, key, center)
    cap = h.scalp_cap(obj, a, h.hairline(female, low), .0025 if rough == 1 else .006)
    h.thin(cap, 480 if rough == 1 else 160)
    return cap, a.build()


def ornaments(key):
    """小绢花与穿髻的簪子。用顶点色，跟随同一根头骨。"""
    vertices, faces, colors = [], [], []

    def bead(point, scale, ink, angle=0.):
        start = len(vertices)
        for i in range(5):
            a = np.pi*(.5-i/4)
            for j in range(8):
                t = j*np.pi/4
                delta = h.A(np.cos(a)*np.cos(t), np.cos(a)*np.sin(t), np.sin(a))*scale
                vertices.append(point + h.rot('y',angle) @ delta)
                colors.append([*h.hexed(ink), 1.])
                if i:
                    v = start + i*8 + j
                    w = start + i*8 + (j+1)%8
                    faces.append((v,w,w-8,v-8))

    def bloom(point, ink, r):
        for t in np.linspace(0,2*np.pi,5,endpoint=False):
            bead(point+h.A(np.sin(t),0,np.cos(t))*r, h.A(.62,.46,.94)*r, ink, t)
        bead(point+h.A(0,-.004,0),[.0048]*3,0xf8cd70)

    if key == 'f4':
        for side in (-1,1):
            bloom(h.A(side*.078,.023,.064),0xd84a3b,.009)
    elif key == 'f5':
        bead(h.A(0,.064,.116),[.094,.0026,.0026],0xdcb572,-.15)
        bloom(h.A(.074,.057,.127),0xe7d2b6,.009)
        for i in range(5):
            bead(h.A(.083,.054,.118-.008*i),[.0024,.0024,.0045],0xe6bb60)
        bead(h.A(.083,.054,.077),[.005,.005,.009],0x70b299)
    elif key == 'f6':
        bloom(h.A(-.067,.007,.037),0xe1a767,.010)
    else:
        return
    return h.colour(h.make('ornament',np.array(vertices),faces),np.array(colors))




def export(key):
    h.clean()
    base = CAST[key][0]
    obj, d = h.head(base)
    sculpt(obj, key)
    eye, lash = h.eyes(d), h.lashes(d)
    if key in FEATURES:
        for part in (obj, eye, lash):
            detail(part, key)
    print(key, d['ball'], d['eye'], flush=True)
    scale = h.SIZE_[base in h.WOMEN]
    parts = {}

    def put(name, obs, shade, limit=None):
        for ob, dark in zip(obs, shade):
            colors = ob.data.color_attributes
            layer = colors.get('Col') or colors.new('Col', 'FLOAT_COLOR', 'POINT')
            layer.data.foreach_set('color', np.repeat(dark, 4).astype('f4'))
        mesh = h.fuse(name, [h.copy(q) for q in obs])
        if limit:
            h.thin(mesh, limit)
        p = h.points(mesh)
        weights = h.weights(p, name.startswith('mane'))
        h.place(mesh, p * scale + h.EYE_AT)
        parts[name] = h.tris(mesh, 'Col', weights)

    for i, suffix in enumerate(('~mid','~far'), 1):
        cap, cards = hair(obj, key, i)
        if i == 1:
            skin = .47 + .53*h.shade_of([obj, cap, cards])[0]**.8
            shade = [skin, np.ones(len(eye.data.vertices))]
        put('face'+suffix, [obj,eye], shade, 2580 if i == 1 else 460)
        lights = [.32+.68*k for k in h.shade_of([cap,cards])]
        if i == 1:
            put('mane'+suffix, [lash, cap, cards], [np.ones(len(lash.data.vertices)), *lights])
        else:
            put('mane'+suffix, [cap, cards], lights)
    pins = ornaments(key)
    if pins:
        p = h.points(pins)
        weights = h.weights(p, False)
        h.place(pins, p * scale + h.EYE_AT)
        parts['gear~mid'] = h.tris(pins, 'Col', weights)
    h.write(OUT / f'npc-{key}.bin', parts, {})
    if 'preview' in options:
        np.savez(Path(options['preview']) / key, **{name+k:v for name,(attrs,ids) in parts.items()
                 for k,v in dict(attrs, ids=ids).items()})


def weather(key, rgb):
    """在展开的皮肤上按毫米画眼袋、鱼尾纹和法令纹，不污染眼球和脖子的两个角。"""
    import face
    base = CAST[key][0]
    d = np.load(work / f'face-{base}.npz')
    points = (d['v'] - d['eye']*[0.,1.,1.])*1000
    start = 0
    faces = []
    for row in d['faces']:
        ids = list(dict.fromkeys(row))
        if np.min(points[ids,1]) < 42:
            faces.append((ids, slice(start,start+len(ids))))
        start += len(ids)
    assert start == len(d['uv'])
    face.SIZE = len(rgb)
    box = face.BOX
    tex = d['uv']*[box[1]-box[0], box[3]-box[2]] + [box[0],box[2]]
    p, _, hit = face.unroll(faces, tex, points, points)
    x, y, z = np.moveaxis(p,-1,0)
    x = abs(x)
    fall = lambda delta, width: np.exp(-(delta/width)**2)
    dark = .115*fall(z+10-.018*(x-29)**2,2)*fall(x-29,12)
    dark += .145*fall(x-21+(z+44)*.45,1.9)*fall(z+46,14)
    dark += .085*fall(x-26,2.4)*fall(z+65,8)
    for slope in (-.45, -.16, .19):
        dark += .12*fall(z-slope*(x-41), .95)*fall(x-48,6)
    for height in (28,36,43):
        dark += .065*fall(z-height+np.cos(x*.16),1.1)*fall(x,34)
    strength = {'f2':.47, 'f3':1.25, 'm2':.66, 'm3':1., 'm5':.49, 'm6':.72, 'f6':.34}[key]
    return rgb * (1-(dark*hit*(y<30)*strength)[...,None]*[.85,1.,1.04])


def finish(key):
    from PIL import Image, ImageEnhance
    from pack import pack
    pack(OUT / f'npc-{key}.bin')
    for suffix in ('c', 'n'):
        image = Image.open(work / f'face-{CAST[key][0]}_{suffix}.png').convert('RGB')
        image = image.resize((768,768) if suffix == 'c' else (384,384), Image.Resampling.LANCZOS)
        if suffix == 'c':
            image = ImageEnhance.Color(image).enhance(.65 if key == 'f3' else .86)
            rgb = np.asarray(image)*CAST[key][-1]
            if key in ('f2', 'f3', 'm2', 'm3', 'm5', 'm6', 'f6'):
                rgb = weather(key, rgb)
            image = Image.fromarray(np.clip(rgb,0,255).astype('uint8'))
        image.save(OUT / f'npc-{key}_{suffix}.webp', quality=87)


if __name__ == '__main__':
    options = dict(arg.split('=',1) for arg in sys.argv if '=' in arg)
    keys = options['only'].split(',') if 'only' in options else CAST
    work = Path(options['work'])
    if '--' in sys.argv:
        sys.path[:0] = [options['source'], str(HERE)]
        import heads as h
        h.WORK = work
        for key in keys:
            export(key)
    else:
        for key in keys:
            finish(key)
