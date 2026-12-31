/** 河湖的水面：顺着流向走的大小波纹、一片片光滑一片片起皱的水、浑浊的泥水、近岸透出的河床、倒影、船和桥墩边的水痕与尾迹。
 *  倒影分两档：好显卡每帧把岸上再画一遍（walk-water.ts 里的 makeMirror）；普通机器用这里的 makeGlance，从水底往上看，四面各存一张小图，
 *  人走动了才一面一面地补画，画的时候按存下来的远近把位置对准，所以平时几乎不花工夫。省力模式只映天。
 *  水的颜色深浅、波纹大小是示意。 */
import * as THREE from 'three';
import { BAKE } from './walk-bake';
import { AIR, asScreen, coat, drawRaw, type Skins } from './walk-skin';
import { REHEARSAL } from './walk-warm';

/** 算过光的地方才写进去的几句：桥洞里、船边上的水面映不到整片天，也照不到整片天光。 */
const lit = (words: string) => (BAKE.on ? words : '');

const plain = (r: number, g: number, b: number) => { const one = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); one.needsUpdate = true; return one; };
export const NOTHING = plain(0, 0, 0);
/** 全城的水面共用的一份。uSilt 是 1 的河引的是黄河水。 */
export const WATER = {
  uSilt: { value: 0 }, /** 0 只映天，1 每帧重画的倒影，2 存下来的倒影。 */ uMirrorOn: { value: 0 }, uMirror: { value: NOTHING as THREE.Texture }, uMirrorAt: { value: new THREE.Matrix4() },
  uPano: { value: NOTHING as THREE.Texture }, uPanoDeep: { value: NOTHING as THREE.Texture }, uPanoAt: { value: [0, 1, 2, 3].map(() => new THREE.Matrix4()) }, uPanoBack: { value: [0, 1, 2, 3].map(() => new THREE.Matrix4()) }, uPanoEye: { value: new THREE.Vector3() },
  /** 船和桥墩边的水痕：红绿是水面往哪边斜，蓝是白沫，另一格是贴着船身的暗边。 */ uTrace: { value: NOTHING as THREE.Texture }, uTraceBox: { value: new THREE.Vector4(1e6, 1e6, 1, 1) },
};
/** 水波的贴图：四十八道朝各个方向的波叠起来，四边接得上，没有固定的纹路。红绿是往哪边斜，蓝是高低，中间值 .5。 */
let waves: THREE.DataTexture | null = null;
export const ripples = (): THREE.DataTexture => {
  if (waves) return waves; const size = 128; let seed = 20; const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; const field = new Float32Array(size * size * 3);
  for (let n = 0; n < 48; n += 1) { const a = random() * Math.PI * 2; const long = 2 + 11 * (n / 47) ** 1.4; const [u, v] = [Math.round(Math.cos(a) * long), Math.round(Math.sin(a) * long)]; const k = Math.hypot(u, v) || 1; const [tall, phase] = [k ** -1.35, random() * Math.PI * 2]; for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) { const t = ((u * x + v * y) / size) * Math.PI * 2 + phase; const i = (y * size + x) * 3; const c = Math.cos(t) * tall * k; field[i] += c * u / k; field[i + 1] += c * v / k; field[i + 2] += Math.sin(t) * tall * 3; } }
  const wide = [0, 1, 2].map((c) => { let sum = 0; for (let i = c; i < field.length; i += 3) sum += field[i] ** 2; return Math.sqrt(sum / (size * size)); }); const data = new Uint8Array(size * size * 4); for (let i = 0; i < size * size; i += 1) data.set([0, 1, 2, 3].map((c) => (c > 2 ? 255 : Math.max(0, Math.min(255, 127.5 + (field[i * 3 + c] / wide[c]) * 42)))), i * 4);
  waves = new THREE.DataTexture(data, size, size); waves.wrapS = waves.wrapT = THREE.RepeatWrapping; waves.magFilter = THREE.LinearFilter; waves.minFilter = THREE.LinearMipmapLinearFilter; waves.generateMipmaps = true; waves.anisotropy = 4; waves.needsUpdate = true; return waves;
};
/** 每秒流多快，米。 */
export const FLOW = .55;

/** 影子落在水上：水里的泥会把光散开，影子淡；边缘跟着波纹弯，两处各取一半，不留一条硬线。 */
const WET_SHADE = THREE.ShaderChunk.lights_fragment_begin.replace(/getShadow\(([^;]*?directionalLightShadow\.shadowRadius), vDirectionalShadowCoord\[ i \] \)/, (_, most: string) => { const at = (move: string) => `getShadow(${most}, vDirectionalShadowCoord[ i ] + vec4(${move}, 0.0, 0.0))`; return `mix(.42, 1.0, lit = away < 18.0 ? (${at('k * .012')} + ${at('fine * -.007 - big * .004')}) * .5 : ${at('k * .012')})`; });

const PIXEL = (lake: boolean) => `varying vec4 vMirror, vFlow; uniform sampler2D uWave, uMirror, uPano, uPanoDeep, uTrace, uBedD; uniform samplerCube uSky; uniform float uMirrorOn, uSilt; uniform mat4 uPanoAt[4], uPanoBack[4]; uniform vec3 uPanoEye; uniform vec4 uTraceBox;
  float lit = 1.0; /* 这一点晒着多少太阳 */
  vec3 skyAt(vec3 way) { return min(textureCube(uSky, way).rgb, vec3(mix(.07, 60.0, smoothstep(.7, 1.9, dot(uSunTint, vec3(.33)))))); } /* 夜里压住星星：一颗星会在水上拖出一长条白点 */
  vec3 skyFrom(vec3 way) { return skyAt(way)${lit(' * min(1.0, bakeOpen(way)) + bakeW * .3')}; }
  float seenFar = 0.0, seenSure = 1.0; vec3 seenSky;
  vec3 seenEdge(vec3 p, vec3 way) { /* 朝 p 看见的是天，可旁边就是亮着的铺子：把图里的过渡补上，不然灯影边上是一格一格的小方块 */
    vec3 d = p - uPanoEye; int f = abs(d.z) > abs(d.x) ? (d.z > 0.0 ? 0 : 2) : (d.x > 0.0 ? 1 : 3); vec4 q = uPanoAt[f] * vec4(p, 1.0); vec2 at = q.xy / q.w; if (q.w <= 0.0 || at.y > .8) return vec3(1.0); float lo = float(f) * .25 + .001;
    vec3 more = min(texture2D(uPano, clamp(vec2((float(f) + at.x * .5 + .5) * .25, at.y * .5 + .5), vec2(lo, .003), vec2(lo + .248, .997))).rgb, vec3(2.0)); float sunny = smoothstep(.7, 1.9, dot(uSunTint, vec3(.33))); more /= max(skyAt(way), vec3(.002)); if (sunny > .5) return vec3(clamp(max(more.r, max(more.g, more.b)), .35, 1.0)); /* 白天只往暗里过渡，不然树影边上多一圈浅蓝 */ return mix(vec3(1.0), more, smoothstep(.0, .4, more.r - more.b)); }
  vec4 seenHit(vec3 p) { /* 存下来的图里，朝 p 那个方向看见的东西在哪儿；w 是 0 就是天 */
    vec3 d = p - uPanoEye; int f = abs(d.z) > abs(d.x) ? (d.z > 0.0 ? 0 : 2) : (d.x > 0.0 ? 1 : 3); vec4 q = uPanoAt[f] * vec4(p, 1.0); vec2 at = q.xy / q.w; if (q.w <= 0.0 || at.y > .995) return vec4(0.0);
    float lo = float(f) * .25 + .001; float z = textureLod(uPanoDeep, clamp(vec2((float(f) + at.x * .5 + .5) * .25, at.y * .5 + .5), vec2(lo, .003), vec2(lo + .248, .997)), 0.0).r; if (z >= .99999) return vec4(0.0); vec4 b = uPanoBack[f] * vec4(clamp(at, -1.0, 1.0), z * 2.0 - 1.0, 1.0); return vec4(b.xyz / b.w, 1.0); }
  vec3 seenAgain(vec3 from, vec3 way);
  /** 先当它就在跟前（桥墩、船帮），对不上再当它在远处。 */
  vec3 seenAt(vec3 from, vec3 way, float away) {
    seenSure = 1.0; seenSky = skyFrom(way); if (uMirrorOn < 1.5 || way.y > .92) return seenSky; seenFar = 400.0;
    if (away < 25.0) { vec4 h = seenHit(from + way * 1.5); float t = dot(h.xyz - from, way); float off = distance(from + way * t, h.xyz) / (.15 + .10 * t); if (h.w > .5 && t > .02 && t < 8.0 && off < 1.0) { seenFar = t; seenSure = 1.0 - smoothstep(.45, 1.0, off); } }
    if (seenFar > 399.0) { vec4 h = seenHit(from + way * 9.0); if (h.w > .5 && dot(h.xyz - from, way) > 110.0) { seenFar = 390.0; return seenAgain(from, way); } /* 一百多米外的山和楼：存图里远近量不准，对来对去满水碎点，方向对了就行 */ if (h.w > .5) { float t = clamp(dot(h.xyz - from, way), .15, 120.0); if (distance(from + way * t, h.xyz) > .35 + .10 * t) { h = seenHit(from + way * t); t = dot(h.xyz - from, way); } /* 按量出来的远近再对一次；对不上就是凑巧碰到的栏杆，当成天，不然水上会爬出几道红线 */ float off = distance(from + way * t, h.xyz) / (.35 + .10 * t); if (h.w > .5 && t > .1 && off < 1.0) { seenFar = min(t, 390.0); seenSure = 1.0 - smoothstep(.35, 1.0, off); } } else return seenSky * seenEdge(from + way * 9.0, way); } return seenAgain(from, way); }
  vec3 seenAgain(vec3 from, vec3 way) { vec3 got = seenSky; if (uMirrorOn > 1.5 && seenFar > 0.0 && seenFar < 399.0) { vec3 p = from + way * seenFar, d = p - uPanoEye; int f = abs(d.z) > abs(d.x) ? (d.z > 0.0 ? 0 : 2) : (d.x > 0.0 ? 1 : 3); vec4 q = uPanoAt[f] * vec4(p, 1.0); if (q.w > 0.0) { vec2 at = q.xy / q.w; float lo = float(f) * .25 + .001; got = mix(texture2D(uPano, clamp(vec2((float(f) + at.x * .5 + .5) * .25, at.y * .5 + .5), vec2(lo, .003), vec2(lo + .248, .997))).rgb, seenSky, max(1.0 - seenSure, smoothstep(.80, .99, at.y))); } } else got = skyFrom(way); return got; }
  ${lake ? '#define LAKE' : ''}`;

/** lake 是土岸的湖塘：没有流向，水清一些，岸边按浪头和土包弯弯曲曲地收进去。 */
export const riverPaint = (skins: Skins, lake = false) => coat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), lake ? 'water-lake' : 'water', {
  /* aFlow：沿河走了几米、偏河心几米、往哪边流（长度是 2；没给的水面读出来长度是 1，当成不流的）。 */
  head: 'attribute vec4 aFlow; varying vec4 vMirror, vFlow; uniform mat4 uMirrorAt;', vertex: [['#include <project_vertex>', '#include <project_vertex>\n{ vec4 on = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\non = instanceMatrix * on;\n#endif\nvMirror = uMirrorAt * modelMatrix * on; vFlow = aFlow; }']],
  uniforms: { ...WATER, uWave: { value: ripples() }, uBedD: { value: skins.earth.d } }, pixel: PIXEL(lake),
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      float moonlit = 1.0 - smoothstep(.7, 1.9, dot(uSunTint, vec3(.33))); vec2 gp = vWp.xz; float away = length(vViewPosition); vec3 land = landAt(gp); float wind = uTime * .5;
      #ifdef LAKE
        if (land.b > .01 && land.b < .55 + texture2D(uWave, gp / 23.0).x * .1 + texture2D(uWave, gp / 5.0).y * .03 + (texture2D(uWave, gp / 1.1).z - .5) * .05 + sin(uTime * .7 + gp.x * .4) * .003) discard; float silt = uSilt * .25; /* 清 */
      #else
        float silt = uSilt;
      #endif
      float runs = step(2.0, dot(vFlow.zw, vFlow.zw)); vec2 T = runs > .5 ? normalize(vFlow.zw) : vec2(1.0, 0.0), B = vec2(-T.y, T.x); vec2 fp = runs > .5 ? vFlow.xy : gp; float go = runs * uTime * ${FLOW.toFixed(2)};
      vec2 big = texture2D(uWave, (fp - vec2(go, 0.0)) / vec2(17.0, 11.0) + wind * vec2(.004, .006)).xy - .5, mid1 = texture2D(uWave, (fp - vec2(go * 1.15, 0.0)) / vec2(6.1, 4.3) + wind * vec2(.012, -.010)).xy - .5;
      vec2 drift = gp - T * go * .8; vec2 f1 = texture2D(uWave, mat2(.82, .57, -.57, .82) * (drift + vec2(.21, .33) * wind) / 2.7).xy - .5, f2 = texture2D(uWave, mat2(-.59, .81, -.81, -.59) * (drift + vec2(-.27, .2) * wind) / .95).xy - .5; /* 两层各转一个角，免得看出一块块重复 */
      vec2 fine = vec2(.82 * f1.x + .57 * f1.y, .82 * f1.y - .57 * f1.x) * 1.5 + vec2(.81 * f2.y - .59 * f2.x, -.81 * f2.x - .59 * f2.y) * 1.5;
      float slick = texture2D(uWave, (fp - vec2(go * .9, 0.0)) / vec2(61.0, 13.0) + big * .06).x; slick = smoothstep(.36, .66, slick + mid1.x * .25); /* 一片光滑一片起皱 */
      vec2 kf = big * .75 + mid1 * mix(.35, .95, slick); vec2 k = (runs > .5 ? T * kf.x + B * kf.y : kf) + fine * mix(.10, .52, slick) / (1.0 + away * .035);
      vec4 mark = texture2D(uTrace, (gp - uTraceBox.xy) / uTraceBox.zw); { vec2 e = abs((gp - uTraceBox.xy) / uTraceBox.zw - .5); mark *= step(max(e.x, e.y), .495); } k += mark.rg;
      float deep = land.b > .01 ? smoothstep(.52, 1.0, land.b + (big.x + mid1.y) * .06) * 1.5 : 1.5; float clear1 = exp(-deep * mix(2.4, 26.0, silt)); /* 看得见多深 */
      float murk = texture2D(uWave, (fp - vec2(go * .8, 0.0)) / vec2(47.0, 9.0) + kf * .02).y; vec3 c = mix(vec3(.040, .052, .034), vec3(.092, .078, .041), silt) * mix(.70 + .60 * murk, .93 + .14 * murk, silt); /* 浑水比岸土深，褐里带绿 */
      vec3 bed = texture2D(uBedD, (gp + k * .12) / 2.6).rgb * mix(vec3(.50, .50, .42), vec3(.22, .19, .13), silt); c = mix(c, bed, clear1 * mix(.85, .35, silt)); { vec2 side = normalize(uSun.xz + vec2(1e-4)); c *= 1.0 + silt * clamp(dot(fine * .9 + kf * .22, side), -.40, .50) / (1.0 + away * .05); /* 俯看时细波纹一面亮一面暗 */ if (land.b > .01) c *= 1.0 - .45 * silt * smoothstep(.68, .53, land.b); /* 贴岸一圈深的 */ } float froth = clamp(mark.b * (.5 + fine.x + .5), 0.0, .8);
      { float lap = land.b > .01 ? smoothstep(.030, .0, abs(land.b - .545 - .010 * sin(uTime * .9 + gp.x * .7 + gp.y * .5) - fine.x * .02)) : 0.0; froth = max(froth, lap * .16 * smoothstep(-.1, .35, fine.y)); } c *= 1.0 - .62 * clamp(mark.a, 0.0, 1.0); diffuseColor.rgb = mix(c, vec3(.50, .49, .44), froth);`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.17, .34, slick) + .24 * moonlit + min(.25, away * .004);'],
    ['#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(k.x, 0.0, k.y, 0.0)).xyz * (.42 / (1.0 + away * .012)));'],
    ['#include <lights_fragment_maps>', `\n${lit('bakeLook();')}\n#if defined( RE_IndirectDiffuse )\niblIrradiance += PI * skyLight(vec3(0.0, 1.0, 0.0))${lit(' * bakeOpen(vec3(0.0, 1.0, 0.0)) + PI * bakeW')};\n#endif`],
    ['#include <opaque_fragment>', `{ vec3 shine = reflectedLight.directSpecular * mix(.45, .08, moonlit); outgoingLight += shine / (1.0 + 1.6 * max(shine.r, max(shine.g, shine.b))) - reflectedLight.directSpecular; /* 太阳照着的地方亮而不白，月光底下更柔 */ vec3 eye = normalize(vViewPosition); float graze = max(dot(normal, eye), 0.0); float fr = min(mix(.045, .085, silt) + .955 * pow(1.0 - graze, mix(4.0, 3.6, silt)), mix(.86, .74, silt)) * (1.0 - froth * .8);
      vec3 out1 = normalize(cameraPosition - vWp); vec3 up = normalize(vec3(k.x * .22, 1.0, k.y * .22)); vec3 back = reflect(-out1, up); back.y = abs(back.y) + .012; back = normalize(back); vec3 seen;
      if (uMirrorOn > .5 && uMirrorOn < 1.5) { vec2 at = vMirror.xy / vMirror.w + k * vec2(.045, .12) / (1.0 + away * .03); seen = min(texture2D(uMirror, clamp(at, .003, .997)).rgb, vec3(mix(60.0, .35, moonlit))); }
      else { seen = seenAt(vWp, back, away); if (away < 40.0 && seenFar < 399.0) { vec3 up2 = normalize(vec3(k.x * .10, 1.0, k.y * .10)); vec3 b2 = reflect(-out1, up2); b2.y = abs(b2.y) + .012; seen = mix(seen, seenAgain(vWp, normalize(b2)), .45); } seen *= min(1.0, mix(60.0, .35, moonlit) / max(max(seen.r, seen.g), max(seen.b, .001))); /* 整个压暗，不改颜色 */ }
      if (uMirrorOn < .5) { /* 手机上、倒影还没画好时只映得出天，黄水会变成蓝灰的；少映一些，添一点两岸的土色 */ seen *= mix(vec3(1.0), vec3(.98, .84, .62), silt); fr *= 1.0 - .42 * silt; }
      seen = mix(seen, seen * vec3(1.0, .90, .70), silt) + seenSky * silt * .30 * smoothstep(.10, .42, dot(fine, vec2(.7, -.7))) / (1.0 + away * .06) * (1.0 - .8 * clamp(mark.a, 0.0, 1.0)); outgoingLight = outgoingLight * (1.0 - fr) + seen * fr;
      vec3 tiny = normalize(vec3((k.x + fine.x * .5) * .30, 1.0, (k.y + fine.y * .5) * .30)); float hit = max(dot(reflect(-out1, tiny), uSun), 0.0); outgoingLight += uSunTint * mix(pow(hit, 900.0) * 2.4, pow(hit, 70.0) * .045, moonlit) * slick * smoothstep(90.0, 20.0, away) * smoothstep(.15, .8, lit); }
      #ifdef TONE_MAPPING
        skyish = .85;
      #endif
      #include <opaque_fragment>`],
    ['#include <lights_fragment_begin>', WET_SHADE],
  ],
});

/** 存下来的倒影：眼睛翻到水面底下，朝四面各看一眼，一次只补画一面。 */
export function makeGlance(renderer: THREE.WebGLRenderer, scene: THREE.Scene, level: number, size = 384, /** 补画前后各叫一次：先把远处的收起来，画完再放出来。 */ around: (start: boolean) => void = () => {}) {
  const tall = Math.round(size * .8); const target = asScreen(new THREE.WebGLRenderTarget(size * 4, tall, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(size * 4, tall, THREE.FloatType) })); target.scissorTest = true;
  const eye = new THREE.PerspectiveCamera(); const [plane, clip, corner, UP, ahead, seat] = [new THREE.Plane(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3()];
  const whole = new THREE.Matrix4(); let rest = -1; /* 哪一面还差右半边 */ const WAYS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; const taken = WAYS.map(() => ({ at: new THREE.Vector3(1e6, 0, 0), when: -1e9 })); let last = -1e9; let on = false; let acts = REHEARSAL.done; let spent = 4; /* 画半面，处理器大约花几毫秒 */ const light = new THREE.Color(); /* 存图那会儿的天光 */
  const off = () => { on = false; rest = -1; if (WATER.uMirrorOn.value === 2) WATER.uMirrorOn.value = 0; };
  /** 一面分左右两半，隔一帧画一半，免得卡那一下。half1：0 左半，1 右半。 */
  const paint = (f: number, half1: number, hidden: THREE.Object3D[]) => { const stars = scene.getObjectByName('stars'); const hide = [...hidden, ...(stars ? [stars] : []), ...scene.getObjectsByProperty('name', 'halo')]; /* 星星放大了会在水上拖出一长条白点；灯笼外头那圈光晕映下去，水上会烧成一大片 */
    const [dx, dz] = WAYS[f]; const n = .2; eye.position.copy(half1 ? taken[f].at : seat); eye.up.copy(UP); eye.lookAt(eye.position.x + dx, eye.position.y, eye.position.z + dz); eye.near = n; eye.far = 120; eye.updateMatrixWorld(); eye.projectionMatrix.makePerspective(-n, n, n * 1.5, -n * .1, n, eye.far, THREE.WebGLCoordinateSystem);
    // 水面和水面以下的不画（河面是双面的，从底下看会挡住岸上的东西）
    plane.set(UP, -level - .015).applyMatrix4(eye.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = eye.projectionMatrix.elements; corner.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(corner)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w; whole.copy(eye.projectionMatrix); eye.projectionMatrix.makePerspective(half1 ? 0 : -n, half1 ? n : 0, n * 1.5, -n * .1, n, eye.far, THREE.WebGLCoordinateSystem); [2, 6, 10, 14].forEach((i) => { e[i] = whole.elements[i]; }); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    const shown = hide.map((item) => item.visible); hide.forEach((item) => { item.visible = false; }); const mode = WATER.uMirrorOn.value; WATER.uMirrorOn.value = 0; const [pano, deep] = [WATER.uPano.value, WATER.uPanoDeep.value]; WATER.uPano.value = WATER.uPanoDeep.value = NOTHING;
    const from = performance.now(); around(true); const before = renderer.getRenderTarget(); target.viewport.set((f + half1 / 2) * size, 0, size / 2, tall); target.scissor.copy(target.viewport); renderer.setRenderTarget(target); drawRaw(renderer, scene, eye); renderer.setRenderTarget(before); around(false); spent += (Math.min(40, performance.now() - from) - spent) * .3; hide.forEach((item, i) => { item.visible = shown[i]; });
    WATER.uPanoAt.value[f].multiplyMatrices(whole, eye.matrixWorldInverse); WATER.uPanoBack.value[f].copy(WATER.uPanoAt.value[f]).invert(); WATER.uMirrorOn.value = mode; WATER.uPano.value = pano; WATER.uPanoDeep.value = deep;
  };
  return {
    on: () => on, off,
    /** 每帧叫一次；真要补画时才花工夫，返回画了没有。hide 是倒影里不用画的（草、水花）。 */
    look: (camera: THREE.PerspectiveCamera, now: number, hide: THREE.Object3D[], fresh = false): boolean => {
      if (acts !== REHEARSAL.done) { acts = REHEARSAL.done; off(); taken.forEach((one) => { one.when = -1e9; }); } /* 空演时存的倒影是一张白纸，重来 */
      if (!light.equals(AIR.uSunTint.value)) { light.copy(AIR.uSunTint.value); taken.forEach((one) => { one.when = -1e9; }); rest = -1; } /* 换了时辰，旧倒影作废 */ camera.updateMatrixWorld(); const { x, y, z } = camera.position; seat.set(x, Math.min(level - .3, 2 * level - y), z); WATER.uPanoEye.value.copy(seat); if (rest >= 0) { paint(rest, 1, hide); rest = -1; return true; } camera.getWorldDirection(ahead); const yaw = Math.atan2(ahead.x, ahead.z); const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) + .06;
      let [best, worst] = [-1, 0]; let missing = 0; WAYS.forEach(([dx, dz], f) => { const gap = Math.abs(Math.atan2(Math.sin(yaw - Math.atan2(dx, dz)), Math.cos(yaw - Math.atan2(dx, dz)))); if (gap > half + Math.PI / 4) return; const one = taken[f]; const age = now - one.when; const moved = one.at.distanceTo(seat); const never = moved > 12 || age > 20000; if (never) missing += 1; const want = (never ? 100 : 0) + moved * .125 + age / 3400; if (want > worst) { worst = want; best = f; } });
      const due = fresh || missing > 0 ? 0 : (620 + spent * 70) * (taken[best < 0 ? 0 : best].at.distanceTo(seat) < .5 ? 2.5 : 1); /* 站着不动，只是柳条和船在动，少补几回 */ if (best < 0 || worst < .5 || now - last < due) return false; do { const known = now - taken[best].when < 20000 && taken[best].at.distanceTo(seat) < 12; taken[best].at.copy(seat); paint(best, 0, hide); if (on && known && !fresh) rest = best; else paint(best, 1, hide); taken[best].when = now; last = now; missing -= 1; best = -1; if (missing > 0 && !on) WAYS.forEach(([dx, dz], f) => { const gap = Math.abs(Math.atan2(Math.sin(yaw - Math.atan2(dx, dz)), Math.cos(yaw - Math.atan2(dx, dz)))); if (gap <= half + Math.PI / 4 && now - taken[f].when > 20000) best = f; }); } while (best >= 0);
      if (!on) { on = true; WATER.uPano.value = target.texture; WATER.uPanoDeep.value = target.depthTexture!; WATER.uMirrorOn.value = 2; } return true;
    },
    dispose: () => { off(); target.depthTexture?.dispose(); target.dispose(); WATER.uPano.value = WATER.uPanoDeep.value = NOTHING; },
  };
}

// ---------- 船和桥墩边的水痕 ----------
/** 水里立着、漂着的东西：long、wide 是全长全宽，turn 是朝向（顺着 x 轴是 0，和船一套），vx、vz 是自己走多快。 */
export type Craft = { x: number; z: number; turn: number; long: number; wide: number; vx?: number; vz?: number; /** 方桩、石墩。 */ post?: boolean };
/** 水冲过它（或它划过水）的方向和快慢。 */
export const rush = ({ vx = 0, vz = 0 }: Craft, [fx, fz]: [number, number]): { way: number; speed: number } => { const [x, z] = [fx - vx, fz - vz]; return { way: Math.atan2(z, x), speed: Math.hypot(x, z) }; };
/** 离一处最近的河往哪边流；离河远（湖里）就不流。 */
export function flowNear(streams: Array<{ line: Array<[number, number]>; half: number }>, x: number, z: number): [number, number] {
  let [gap, best]: [number, [number, number]] = [Infinity, [0, 0]]; for (const { line, half } of streams) for (let i = 1; i < line.length; i += 1) { const [[ax, az], [bx, bz]] = [line[i - 1], line[i]]; const [dx, dz] = [bx - ax, bz - az]; const long = Math.hypot(dx, dz) || 1; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (long * long))); const d = Math.hypot(ax + dx * t - x, az + dz * t - z); if (d < gap && d < half + 1) { gap = d; best = [(dx / long) * FLOW, (dz / long) * FLOW]; } } return best;
}
const TRACE_V = `attribute vec4 aBody; attribute vec4 aRush; uniform vec4 uTraceBox; varying vec2 vAt; varying vec4 vBody, vRush;
  void main() { float c = cos(aRush.x), s = sin(aRush.x); float fast = aRush.y; float back = 1.6 + max(aBody.z, aBody.w), tail = back + 1.0 + fast * 9.0, side = back + fast * 3.2; vec2 q = vec2(mix(-back, tail, position.x * .5 + .5), position.y * side); vAt = q; vBody = aBody; vRush = aRush; vec2 w = aBody.xy + vec2(q.x * c - q.y * s, q.x * s + q.y * c); vec2 at = (w - uTraceBox.xy) / uTraceBox.zw; gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;
/** q 是顺着水冲的方向的坐标；h 是船身自己的坐标。红绿最后转回东西、南北。 */
const TRACE_F = `uniform float uTime; uniform sampler2D uWave; varying vec2 vAt; varying vec4 vBody, vRush;
  float body(vec2 q) { float a = vRush.z; vec2 h = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); vec2 r = vBody.zw; if (vRush.w > .5) { vec2 e = abs(h) - r; return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0); } h.y /= max(.2, 1.0 - .42 * pow(min(1.0, abs(h.x) / r.x), 3.0)); vec2 e = abs(h) - r; return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0); }
  void main() { vec2 q = vAt; float d = body(q); float e = .06; vec2 g = vec2(body(q + vec2(e, 0.0)) - d, body(q + vec2(0.0, e)) - d) / e; float fast = vRush.y; float n = texture2D(uWave, (q - vec2(uTime * fast, 0.0)) / 1.7).x, n2 = texture2D(uWave, q / 3.1 + uTime * .03).y;
    vec2 slope = vec2(0.0); float foam = 0.0, dark = 0.0; float near = exp(-max(d, 0.0) * 1.5); slope += g * sin((d - uTime * .55) * 8.5 + n2 * 3.0) * near * (.10 + .22 * fast); dark = vRush.w > .5 ? smoothstep(1.0, -.05, d) * .9 : smoothstep(.60, -.05, d) * .9; /* 桥墩往水底下去的那一截，透过水看是暗的 */ foam += smoothstep(.10, .0, abs(d - .05 - n * .07)) * smoothstep(.42, .72, n) * (.25 + .5 * min(1.0, fast));
    float half1 = max(vBody.w, .2); vec2 r = vBody.zw; float a = vRush.z; float across = abs(sin(a)) * r.x + abs(cos(a)) * r.y, along = abs(cos(a)) * r.x + abs(sin(a)) * r.y; float l = q.x + along; /* 从最前头算起 */
    if (l > 0.0) { float arm = abs(q.y) - across * .55 - l * .30; float keep = fast * exp(-l / (3.0 + fast * 6.0)) * smoothstep(0.0, .6, l); float w = .16 + l * .035; float x = arm / w; slope += vec2(-.30, sign(q.y)) * sin(x * 2.2) * exp(-x * x * .45) * keep * .85; foam += exp(-x * x * 1.6) * keep * smoothstep(.45, .7, n) * .5; float wake = smoothstep(across, across * .3, abs(q.y)) * step(along, q.x) * exp(-(q.x - along) / (1.0 + fast * 3.5)) * fast; foam += wake * smoothstep(.40, .74, n) * .75; slope += (vec2(n, n2) - .5) * wake * 1.1; }
    float c = cos(vRush.x), s = sin(vRush.x); gl_FragColor = vec4(slope.x * c - slope.y * s, slope.x * s + slope.y * c, foam, dark); }`;
export function makeTraces(renderer: THREE.WebGLRenderer, skins: Skins, small: boolean) {
  const [SPAN, MOST] = [small ? 36 : 48, 20]; const target = new THREE.WebGLRenderTarget(small ? 320 : 640, small ? 320 : 640, { type: THREE.HalfFloatType, depthBuffer: false }); const shape = new THREE.InstancedBufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); shape.setIndex([0, 1, 2, 0, 2, 3]);
  const [bodies, rushes] = [new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4)]; shape.setAttribute('aBody', bodies); shape.setAttribute('aRush', rushes); const uTraceBox = { value: new THREE.Vector4() };
  const ink = new THREE.ShaderMaterial({ vertexShader: TRACE_V, fragmentShader: TRACE_F, uniforms: { uTime: AIR.uTime, uWave: { value: ripples() }, uTraceBox }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }); const mesh = new THREE.Mesh(shape, ink); mesh.frustumCulled = false; const room = new THREE.Scene(); room.add(mesh); const eye = new THREE.OrthographicCamera(); { const back = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.compile(room, eye); renderer.setRenderTarget(back); } /* 先发去编：头一回走到水边才编要卡一下 */ const [was, none] = [new THREE.Color(), new THREE.Color(0)]; let drawn = -1e9;
  return {
    /** crafts 是附近所有立在水里的东西，flow 给出那里的水往哪边流。一秒画二十来次就够。 */
    update: (now: number, x: number, z: number, crafts: Craft[], flow: (x: number, z: number) => [number, number]) => {
      if (now - drawn < 60) return; drawn = now; const near = crafts.map((one) => ({ one, gap: Math.hypot(one.x - x, one.z - z) - one.long })).filter(({ gap }) => gap < SPAN * .75).sort((a, b) => a.gap - b.gap).slice(0, MOST); if (!near.length) { WATER.uTraceBox.value.set(1e6, 1e6, 1, 1); return; }
      near.forEach(({ one }, i) => { const { way, speed } = rush(one, flow(one.x, one.z)); bodies.setXYZW(i, one.x, one.z, one.long / 2, one.wide / 2); rushes.setXYZW(i, way, Math.min(1.6, speed), way + one.turn, one.post ? 1 : 0); }); bodies.needsUpdate = rushes.needsUpdate = true; shape.instanceCount = near.length; const cell = SPAN / target.width; uTraceBox.value.set(Math.round((x - SPAN / 2) / cell) * cell, Math.round((z - SPAN / 2) / cell) * cell, SPAN, SPAN);
      const before = renderer.getRenderTarget(); renderer.getClearColor(was); const alpha = renderer.getClearAlpha(); renderer.setRenderTarget(target); renderer.setClearColor(none, 0); renderer.clear(); renderer.render(room, eye); renderer.setRenderTarget(before); renderer.setClearColor(was, alpha); WATER.uTrace.value = target.texture; WATER.uTraceBox.value.copy(uTraceBox.value);
    },
    dispose: () => { target.dispose(); shape.dispose(); ink.dispose(); WATER.uTrace.value = NOTHING; WATER.uTraceBox.value.set(1e6, 1e6, 1, 1); },
  };
}

// ---------- 接到街景里 ----------
type Ground = { blocks: { all: () => Iterable<{ x: number; z: number; cos: number; sin: number; hw: number; hd: number; low: number; top: number }> }; bridges: Array<{ x: number; z: number; turn: number; length: number; wide: number; name?: string }>; streams: Array<{ line: Array<[number, number]>; half: number }>; lakes: Array<Array<[number, number]>>; water: (x: number, z: number) => boolean };
/** 立在水里不动的东西：停着的船、桥墩。level 是那里的水面多高，bare 是没有桥墩的桥。 */
export function standing(world: Omit<Ground, 'lakes'>, level: (x: number) => number, bare: string[] = ['虹桥']): Craft[] {
  const list: Craft[] = []; for (const one of world.blocks.all()) { const high = level(one.x); if (one.low < high - .4 && one.top > high + .1 && one.hw < 12 && one.hd < 12 && world.water(one.x, one.z)) { const long = one.hd > one.hw; list.push({ x: one.x, z: one.z, turn: Math.atan2(one.sin, one.cos) + (long ? Math.PI / 2 : 0), long: Math.max(one.hw, one.hd) * 2, wide: Math.min(one.hw, one.hd) * 2, post: Math.max(one.hw, one.hd) < 2 }); } }
  world.bridges.forEach((bridge) => { if (bridge.name && bare.includes(bridge.name)) return; for (const s of [1, -1]) { const l = s * Math.max(1.8, (bridge.length - 7) * .2); const [x, z] = [bridge.x + Math.cos(bridge.turn) * l, bridge.z - Math.sin(bridge.turn) * l]; if (world.water(x, z)) list.push({ x, z, turn: bridge.turn + Math.PI / 2, long: bridge.wide + 2, wide: 1.1, post: true }); } });
  return list;
}
export function makeRiver(renderer: THREE.WebGLRenderer, scene: THREE.Scene, skins: Skins, small: boolean, level: (x: number) => number) {
  const traces = makeTraces(renderer, skins, small); let glance: ReturnType<typeof makeGlance> | null = null; let high = NaN; let [still, seenWorld]: [Craft[], Ground | null] = [[], null]; const spots = new Map<string, [number, number]>(); let cullTo: (reach: number) => void = () => {}; let reach = 75;
  return {
    /** 每帧一次，在画整个场景之前。near 是附近看得见水；real 是这台机器每帧都在画真倒影，不用存的。boats 是会动的船。 */
    update: (camera: THREE.PerspectiveCamera, now: number, world: Ground, { near, real, hide, boats, cull }: { near: boolean; real: boolean; hide: THREE.Object3D[]; boats: Craft[]; /** 只留多远以内的房子树木。 */ cull: (reach: number) => void }) => {
      if (world !== seenWorld) { seenWorld = world; still = standing(world, level); spots.clear(); } if (!near) { glance?.off(); return; } const { x, z } = camera.position;
      traces.update(now, x, z, [...still, ...boats], (cx, cz) => { const key = `${Math.round(cx / 3)},${Math.round(cz / 3)}`; let flow = spots.get(key); if (!flow) { flow = flowNear(world.streams, cx, cz); spots.set(key, flow); } return flow; });
      if (real || small) { glance?.off(); return; } if (level(x) !== high) { high = level(x); glance?.dispose(); glance = makeGlance(renderer, scene, high, 384, (start) => cullTo(start ? reach : Infinity)); }
      cullTo = cull; reach = world.lakes.some((ring) => { const xs = ring.map(([a]) => a), zs = ring.map(([, b]) => b); const [w, e, n, s] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; return Math.min(e - w, s - n) > 40 && x > w - 40 && x < e + 40 && z > n - 40 && z < s + 40; }) ? 180 : 50; /* 大湖看得远 */ glance!.look(camera, now, hide);
    },
    dispose: () => { traces.dispose(); glance?.dispose(); },
  };
}
