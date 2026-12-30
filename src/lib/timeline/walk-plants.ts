/** 园林花木：荷花、牡丹这类叶丛。模型和贴图是 scripts/walk/plant_shapes.py、plant_sheet.py 做的。
 *  荷是一小片一小片铺的（一片约两米见方，二十来片叶、两三朵花）；离人近的画细的，远一点换粗的，再远一片叶只是一张方片。
 *  水面的倒影里不画荷（镜头在水面底下时整个跳过），荷底下另铺一层暗影，水才不会从叶缝里反出一片亮天。
 *  用法：await loadPlants(); const plants = makePlants(lotusField(湖岸, { lanes: [{ line, half: 2.5 }] }), small); scene.add(plants.group)；每帧（或走动时）叫 plants.update(x, z, 镜头高)，返回 true 就重画一次影子；换城时 dispose()。
 *  只要叶不要花：bloom: false；春天刚出水：young: true。藤架 trellis、花台 peonyBed、草花和黄杨 border、菜畦 vegBed，都返回 Stand[]，拼在一起交给 makePlants。 */
import * as THREE from 'three';
import type { Point } from './city-model';
import { loadKit, type Kit } from './walk-kit';
import { AIR, coat, EDGE, FADE_HEAD, fadeVertex, feather, LEAF_LIGHT, SIEVE } from './walk-leaf';
import { inRing } from './walk-space';

type Sheet = { kit: Kit; map: THREE.Texture };
let loading: Promise<Sheet | null> | null = null; let ready: Sheet | null = null;
/** 只下载一次；没下载成返回 null，下回再试。 */
export function loadPlants(): Promise<Sheet | null> {
  loading ??= (async () => {
    const [kit, map] = await Promise.all([loadKit('plants/shapes'), new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/plants/plants.webp`)]); if (!kit) throw new Error('plants');
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; ready = { kit, map }; return ready;
  })().catch(() => { loading = null; return null; });
  return loading;
}
export const plantsNow = () => ready;

export type PlantKind = '荷一' | '荷二' | '荷三' | '荷四' | '荷五' | '荷六' | '荷边' | '荷叶浮' | '牡丹一' | '牡丹二' | '藤顶' | '藤檐' | '藤蔓' | '藤干' | '黄杨球' | '灌木' | '萱草' | '玉簪' | '青菜' | '葱';
export type Stand = { kind: PlantKind; x: number; z: number; /** 水面或地面多高。 */ y: number; turn: number; size: number; /** 白荷。 */ white?: boolean; /** 留几成叶子，1 是全留；荷塘边上稀一些。 */ full?: number };

const luckAt = (x: number, z: number, k = 1) => { const v = Math.sin(x * 12.9898 * k + z * 78.233 + k * 3.7) * 43758.5453; return v - Math.floor(v); };
/** 平滑的疏密，0 到 1。 */
const cloud = (x: number, z: number, k: number) => { const [i, j] = [Math.floor(x), Math.floor(z)]; const [u, v] = [x - i, z - j].map((t) => t * t * (3 - 2 * t)); const at = (a: number, b: number) => luckAt(i + a, j + b, k); return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v; };
const gapTo = (line: Point[], x: number, z: number, closed = false) => { let best = 1e9; for (let i = closed ? 0 : 1; i < line.length; i += 1) { const [a, b] = [line[(i || line.length) - 1], line[i]]; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return best; };

export type LotusPlan = { /** 水面多高。 */ level?: number; /** 行船的水道：一条折线、一边让出几米。 */ lanes?: Array<{ line: Point[]; half: number }>; /** 离岸留几米清水。 */ shore?: number; /** 只沿岸长这么宽一圈，不给就铺满。 */ band?: number; /** 占水面几成，1 铺满，.6 一丛一丛有空档。 */ fill?: number; /** 白荷占几成，成片地白。 */ white?: number; /** 不长的地方：桥、码头、水榭脚下。 */ avoid?: Point[][]; /** 开花不开花；不开就只有叶和梗。 */ bloom?: boolean; /** 春天刚出水：只有贴着水的浮叶。 */ young?: boolean; seed?: number };
/** 给一片水面的边界，铺出荷来。边界、水道都用街景里的米。 */
export function lotusField(ring: Point[], { level = .06, lanes = [], shore = 1.3, band = 0, fill = 1, white = .15, avoid = [], bloom = true, young = false, seed = 1 }: LotusPlan = {}): Stand[] {
  const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)]; const out: Stand[] = []; const [step, row] = [2.1, 1.82]; const base = Math.min(...zs); let k = 0;
  for (let z = base; z <= Math.max(...zs); z += row, k += 1) for (let x = Math.min(...xs) + (k % 2) * step * .5; x <= Math.max(...xs); x += step) {
    const [a, b] = [x + (luckAt(x, z, seed + .1) - .5) * .7, z + (luckAt(x, z, seed + .2) - .5) * .7]; if (!inRing(ring, a, b)) continue; const edge = gapTo(ring, a, b, true); if (edge < shore + .5) continue;
    const lane = Math.min(1e9, ...lanes.map(({ line, half }) => gapTo(line, a, b) - half)); if (lane < 1.1 || avoid.some((one) => inRing(one, a, b) || gapTo(one, a, b, true) < 1.2)) continue;
    const patchy = cloud(a / 9, b / 9, seed + .3) * .7 + cloud(a / 3.5, b / 3.5, seed + .4) * .3; const room = Math.min(fill >= 1 ? 9 : (fill * 1.12 - patchy) * 5, band ? (band + (patchy - .5) * band * .5 - edge) / 1.6 : 9); if (room <= .08) continue;
    // 往里几米：最外两米是浮叶和矮叶，再往里才是高的，越往里越密
    const deep = Math.min(edge - shore - .5, lane - 1.1, (room - .08) * (band ? 1.6 : 3)) - (luckAt(a, b, seed + .9) - .5) * .8; const outer = deep < 1.7; const pick = luckAt(a, b, seed + .5);
    out.push({ kind: young ? '荷叶浮' : outer ? '荷边' : !bloom ? (pick < .5 ? '荷五' : '荷六') : pick < .22 ? '荷五' : (['荷一', '荷二', '荷三', '荷四'] as const)[Math.floor(((pick - .22) / .78) * 4) & 3], x: a, z: b, y: level, turn: luckAt(a, b, seed + .6) * 6.283, size: (.90 + luckAt(a, b, seed + .7) * .2) * (outer ? 1 : Math.min(1, .74 + deep * .06)), white: white > 0 && cloud(a / 30, b / 30, seed + .8) < .2 + white * .6, full: young ? .4 + .5 * patchy : outer ? .55 + .35 * Math.max(0, Math.min(1, deep / 1.7)) : Math.min(1, .62 + deep * .07) });
  }
  return out;
}

/** 花台、花坛里一丛丛牡丹：顺着台边的方向排成行，行里前后错开，离台沿留一点。turn 不给就照最长的那条边。 */
export function peonyBed(ring: Point[], { level = 0, room = 1.05, edge = .55, turn, seed = 1 }: { level?: number; room?: number; edge?: number; turn?: number; seed?: number } = {}): Stand[] {
  let [long, way] = [0, turn ?? 0]; if (turn === undefined) ring.forEach(([x, z], i) => { const [a, b] = ring[(i + 1) % ring.length]; const l = Math.hypot(a - x, b - z); if (l > long) { long = l; way = Math.atan2(b - z, a - x); } });
  const [c, s] = [Math.cos(way), Math.sin(way)]; const flat = ring.map(([x, z]) => [x * c + z * s, z * c - x * s]); const [us, vs] = [flat.map(([u]) => u), flat.map(([, v]) => v)]; const out: Stand[] = []; let k = 0;
  for (let v = Math.min(...vs) + edge; v <= Math.max(...vs) - edge + 1e-6; v += room * .9, k += 1) for (let u = Math.min(...us) + edge + (k % 2) * room * .5; u <= Math.max(...us) - edge + 1e-6; u += room) {
    const [p, q] = [u + (luckAt(u, v, seed + .1) - .5) * .16, v + (luckAt(u, v, seed + .2) - .5) * .16]; const [x, z] = [p * c - q * s, p * s + q * c]; if (!inRing(ring, x, z) || gapTo(ring, x, z, true) < edge * .8) continue;
    out.push({ kind: luckAt(x, z, seed + .3) < .55 ? '牡丹一' : '牡丹二', x, z, y: level, turn: luckAt(x, z, seed + .4) * 6.283, size: .86 + luckAt(x, z, seed + .5) * .26 });
  }
  return out;
}

const stand = (kind: PlantKind, x: number, z: number, y: number, turn: number, size = 1): Stand => ({ kind, x, z, y, turn, size });
/** 藤架上的紫藤，盛夏只有叶：架顶铺满，四边垂下来，每根给了的柱子上盘一股藤干。
 *  at 是架子正中，wide 顺着 turn 那个方向，deep 是另一边，high 是架顶多高；posts 是有藤干的柱脚。 */
export function trellis({ at: [x, z], wide, deep, high, turn = 0, posts = [], floor = 0 }: { at: Point; wide: number; deep: number; high: number; turn?: number; posts?: Point[]; floor?: number }): Stand[] {
  const [c, s] = [Math.cos(turn), Math.sin(turn)]; const spot = (u: number, v: number): Point => [x + u * c + v * s, z - u * s + v * c]; const out: Stand[] = []; const [nu, nv] = [Math.max(1, Math.round(wide / 1.1)), Math.max(1, Math.round(deep / 1.1))];
  for (let i = 0; i < nu; i += 1) for (let k = 0; k < nv; k += 1) { const [a, b] = spot(((i + .5) / nu - .5) * wide, ((k + .5) / nv - .5) * deep); /* 有的地方厚、有的地方薄，顶上才不是一张平毯子 */ const heap = cloud(a / 1.7, b / 1.7, 5.3); out.push(stand('藤顶', a, b, floor + high - .06 + heap * .26, turn + Math.floor(luckAt(a, b, 1.7) * 4) * Math.PI / 2 + (luckAt(a, b, 2.3) - .5) * .5, .90 + heap * .42)); if (heap > .5) out.push(stand('藤顶', a + (luckAt(a, b, 3.1) - .5) * .7, b + (luckAt(a, b, 3.7) - .5) * .7, floor + high + .20 + heap * .22, turn + luckAt(a, b, 4.1) * 6.283, .55 + heap * .3)); }
  // 模型里垂的那面朝 -z；四条边各转一个方向
  for (const [long, half, way] of [[wide, deep / 2, 0], [deep, wide / 2, Math.PI / 2], [wide, deep / 2, Math.PI], [deep, wide / 2, -Math.PI / 2]] as const) { const n = Math.max(1, Math.round(long / 1.05)); for (let i = 0; i < n; i += 1) { const u = ((i + .5) / n - .5) * long; const [p, q] = [u * Math.cos(way) - half * Math.sin(way), -u * Math.sin(way) - half * Math.cos(way)]; const [a, b] = spot(p, q); out.push(stand('藤檐', a, b, floor + high, turn + way, .56 + cloud(a / 1.3, b / 1.3, 6.1) * .62)); /* 隔一段垂下几串叶蔓，长短不一，最低也在人头顶上 */ if (luckAt(a, b, 7.7) < .6) out.push(stand('藤蔓', a, b, floor + high, turn + way + (luckAt(a, b, 8.3) - .5) * .5, Math.max(.3, Math.min(.62 + luckAt(a, b, 9.1) * .5, (high - 1.72) / 1.08)))); } }
  posts.forEach(([a, b], i) => { const size = high / 2.7; out.push(stand('藤干', a, b, floor, i * 2.1, size)); }); return out;
}
/** 顺着一条线种一溜：路边、台脚、墙根的草花，或者一排剪圆的黄杨。kinds 里轮着来，room 是间距，wander 是左右错开多少。 */
export function border(line: Point[], { kinds = ['萱草', '玉簪'], room = .55, wander = .18, level = 0, size = 1, seed = 1 }: { kinds?: PlantKind[]; room?: number; wander?: number; level?: number; size?: number; seed?: number } = {}): Stand[] {
  const out: Stand[] = []; let k = 0; for (let i = 1; i < line.length; i += 1) { const [[ax, az], [bx, bz]] = [line[i - 1], line[i]]; const long = Math.hypot(bx - ax, bz - az); const n = Math.max(1, Math.round(long / room)); for (let q = 0; q < n; q += 1, k += 1) { const t = (q + .5) / n; const off = (luckAt(k, i, seed + .1) - .5) * 2 * wander; const [x, z] = [ax + (bx - ax) * t - ((bz - az) / long) * off, az + (bz - az) * t + ((bx - ax) / long) * off];
    /* 同样的几棵挨着长，别一棵隔一棵 */ out.push(stand(kinds[Math.floor(cloud(k / 5, i, seed + .2) * .999 * kinds.length)], x, z, level, luckAt(x, z, seed + .3) * 6.283, size * (.85 + luckAt(x, z, seed + .4) * .3))); } } return out;
}
/** 菜畦：一垄垄顺着最长的那条边。crops 是一垄种什么，轮着来。 */
export function vegBed(ring: Point[], { crops = ['青菜', '青菜', '葱'], room = .34, rows = .46, edge = .25, level = 0, seed = 1 }: { crops?: PlantKind[]; room?: number; rows?: number; edge?: number; level?: number; seed?: number } = {}): Stand[] {
  let [long, way] = [0, 0]; ring.forEach(([x, z], i) => { const [a, b] = ring[(i + 1) % ring.length]; const l = Math.hypot(a - x, b - z); if (l > long) { long = l; way = Math.atan2(b - z, a - x); } });
  const [c, s] = [Math.cos(way), Math.sin(way)]; const flat = ring.map(([x, z]) => [x * c + z * s, z * c - x * s]); const [us, vs] = [flat.map(([u]) => u), flat.map(([, v]) => v)]; const out: Stand[] = []; let k = 0;
  for (let v = Math.min(...vs) + edge; v <= Math.max(...vs) - edge + 1e-6; v += rows, k += 1) for (let u = Math.min(...us) + edge; u <= Math.max(...us) - edge + 1e-6; u += room) { const [p, q] = [u + (luckAt(u, v, seed + .1) - .5) * .07, v + (luckAt(u, v, seed + .2) - .5) * .07]; const [x, z] = [p * c - q * s, p * s + q * c]; if (!inRing(ring, x, z) || gapTo(ring, x, z, true) < edge * .8 || luckAt(u, v, seed + .5) < .04) continue; out.push(stand(crops[k % crops.length], x, z, level, luckAt(x, z, seed + .3) * 6.283, .50 + .34 * luckAt(x, z, seed + .4) + .46 * cloud(x / 1.1, z / 1.1, seed + .6))); }
  return out;
}

// ---------- 料子 ----------
/** 光：正面受光照常算；太阳在叶子背后时，光透过来，叶子发亮的黄绿、花瓣发亮的粉。荷叶有一层蜡粉，斜看泛天光。 */
const PLANT_LIGHT = (plain: boolean) => `${LEAF_LIGHT}
  vec3 plantLight(vec3 colour, vec3 nw, float thin, vec3 glow, float wax, float deep, float blend) {
    vec3 look = normalize(vWp - cameraPosition); float front = dot(nw, uSun); vec3 above = skyLight(nw); vec3 sum = colour * above * (.34 + .66 * deep); float rim = 1.0 - abs(dot(nw, look)); rim *= rim; sum += ${plain ? 'above' : 'skyLight(reflect(look, nw))'} * wax * (.015 + .26 * rim * rim) * deep;
    #if NUM_DIR_LIGHTS > 0
      float own = .30 + .70 * deep; float lit = own; if (blend > .01) { float dark = vPart.z < 6.5 ? (leafShade(vec2(2.7, .9)) + leafShade(vec2(-1.0, 2.4)) + leafShade(vec2(.7, -.9))) * .3333 : leafShade(vec2(1.2, .8)); lit = mix(own, mix(thin * .42, 1.0, dark), blend); /* 叶子薄，影子里还透下来一点 */ } vec3 beam = directionalLights[0].color * RECIPROCAL_PI; float awake = smoothstep(1.9, 4.0, uSunTint.r + uSunTint.g + uSunTint.b);
      sum += colour * beam * lit * max(front, 0.0); sum += colour * glow * beam * lit * thin * awake * (max(-front, 0.0) * .62 + .06); float shine = max(dot(nw, normalize(uSun - look)), 0.0); shine *= shine; shine *= shine; shine *= shine; sum += beam * lit * wax * shine * .16 * step(0.0, front);
    #endif
    #if NUM_HEMI_LIGHTS > 0
      sum += colour * RECIPROCAL_PI * mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, nw.y * .5 + .5);
    #endif
    #if NUM_POINT_LIGHTS > 0
      { IncidentLight lamp; vec3 nv = (viewMatrix * vec4(nw, 0.0)).xyz;
      #pragma unroll_loop_start
      for (int i = 0; i < NUM_POINT_LIGHTS; i ++) { if (pointLights[i].color.r > .01) { getPointLightInfo(pointLights[i], -vViewPosition, lamp); sum += colour * RECIPROCAL_PI * lamp.color * (abs(dot(nv, lamp.direction)) * .7 + .3); } }
      #pragma unroll_loop_end
      }
    #endif
    return sum; }`;
function plantPaint(map: THREE.Texture, band: { value: THREE.Vector4 }, reach: { value: number }, sharp: boolean, solid: boolean, plain: boolean) {
  const material = coat(new THREE.MeshLambertMaterial({ map, alphaTest: solid ? 0 : .4, side: THREE.DoubleSide, vertexColors: true }), `plants${solid ? '-solid' : sharp ? '-soft' : ''}${plain ? '-plain' : ''}`, {
    uniforms: { uBand: band, uShadeReach: reach }, head: `${FADE_HEAD} attribute vec4 stand; varying vec2 vStand;`, pixel: `varying vec4 vPart; varying vec2 vStand; uniform float uShadeReach; float leafMip = 0.0, relief = .5; bool pad, silk, cut; ${SIEVE}`,
    vertex: [['#include <uv_vertex>', '#include <uv_vertex>\nvStand = stand.xz; if (color.a > .625 && color.a < .875) vMapUv.x += .25 * stand.x; /* 白荷的瓣在右边那两格 */'], [fadeVertex('color.g', true)[0][0], `${fadeVertex('color.g', true)[0][1]}\nif (fract(color.b * 43.7) > stand.y * (1.0 - .5 * smoothstep(45.0, 95.0, vPart.z))) transformed = vec3(0.0);`], ['#include <project_vertex>', `#include <project_vertex>
      if (color.a > .875 && color.g < .1) { /* 水面画的时候往前挪了一截（见 walk-river.ts），贴水的浮叶也得跟着挪，不然远了就沉下去看不见 */ float away = -mvPosition.z; float pull = min(away * .4, 9.0 * away * away / (max(.4, cameraPosition.y - instanceMatrix[3].y) * 620.0)); vec4 near = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + pull, 1.0); gl_Position.z = near.z / near.w * gl_Position.w; }`]],
    paint: [
      ['#include <map_fragment>', `pad = vColor.a > .875; silk = vColor.a > .625 && !pad; cut = !pad && !silk && vColor.a > .125; { vec2 at = vMapUv; if (pad && at.y > .5 && !gl_FrontFacing) at = at.x < .5 ? vec2(.5, .75) + (at - vec2(0.0, .5)) * .5 : at - vec2(.25, 0.0); /* 荷叶的背面 */
        vec4 c = texture2D(map, at); vec2 td = vMapUv * 2048.0; leafMip = max(0.0, .5 * log2(max(dot(dFdx(td), dFdx(td)), dot(dFdy(td), dFdy(td))))); if (pad || silk) { relief = clamp((c.a - .6) / .4, 0.0, 1.0); c.a = min(1.0, c.a / .6); } else if (cut) c.a *= 1.0 + leafMip * .20; else c.a = 1.0;${solid ? ' c.a = 1.0;' : ''} diffuseColor *= c; }`],
      ['#include <color_fragment>', `float deep = vColor.r; { float a = fract(vPart.w * 7.7), b = fract(vPart.w * 23.1); if (pad) diffuseColor.rgb *= mix(.70, 1.02, a) * mix(vec3(.86, .98, .92), vec3(1.06, 1.02, .72), b * b * b * .8) * (gl_FrontFacing ? 1.0 : .90); else if (silk) diffuseColor.rgb *= mix(.95, 1.04, a); else if (cut) diffuseColor.rgb *= mix(vec3(.80, .86, .78), vec3(1.12, 1.12, .96), a) * (gl_FrontFacing ? vec3(1.0) : vec3(1.10, 1.14, 1.12)); }`],
      ...(sharp && !solid ? [EDGE('smoothstep(1.5, 3.5, leafMip)')] : []),
      ['#include <normal_fragment_begin>', `vec3 nw = normalize(vWn) * (gl_FrontFacing ? 1.0 : -1.0); ${plain ? 'const float blend = 0.0;' : 'float blend = .9 * (1.0 - smoothstep(3.6, 6.6, vPart.z));'}
        ${plain ? '' : `if (vPart.z < (pad ? 6.5 : 2.6) && (pad || silk)) { vec3 px = dFdx(vWp), py = dFdy(vWp); vec3 r1 = cross(py, nw), r2 = cross(nw, px); float det = dot(px, r1); float h = relief * (pad ? gl_FrontFacing ? .0024 : .0014 : .0009) * (pad ? 1.0 - smoothstep(4.0, 6.5, vPart.z) : 1.0 - smoothstep(1.0, 2.6, vPart.z)); nw = normalize(abs(det) * nw - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`}`],
      ['#include <normal_fragment_maps>', ''], ['#include <lights_lambert_fragment>', ''], ['#include <lights_fragment_begin>', ''], ['#include <lights_fragment_maps>', ''],
      ['#include <lights_fragment_end>', 'reflectedLight.indirectDiffuse = plantLight(diffuseColor.rgb, nw, pad ? (vMapUv.y < .5 ? .5 : .95) : silk ? .75 : cut ? .9 : 0.0, silk ? vec3(1.0, .86, .80) : vec3(.80, 1.10, .50), pad ? (vMapUv.y < .5 ? .12 : 1.0) : cut ? .22 : .15, deep, blend);'], ['#include <bumpmap_pars_fragment>', `${PLANT_LIGHT(plain)}\n#include <bumpmap_pars_fragment>`],
    ],
  }); if (sharp && !solid) feather(material); return material;
}
/** 荷底下的暗影。 */
const gloomPaint = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, /* 水面自己往前挪了四格，得比它更靠前 */ polygonOffsetFactor: -6, polygonOffsetUnits: -8, /* 只是一块暗，不用算光，画起来最省；远了叶子自己就盖满了，不要它 */
  vertexShader: 'attribute vec4 stand; varying vec3 vPool; void main() { vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vPool = vec3(position.xz, stand.y * .52 * (1.0 - smoothstep(14.0, 27.0, -at.z))); gl_Position = vPool.z > .01 ? projectionMatrix * at : vec4(2.0, 2.0, 2.0, 1.0); }', fragmentShader: 'varying vec3 vPool; void main() { gl_FragColor = vec4(.012, .022, .016, vPool.z * (1.0 - smoothstep(.25, 1.0, length(vPool.xy)))); }' });

// ---------- 摆 ----------
/** 同一份模型各用各的外壳；前一段是实心的，后一段带镂空（排法见 plant_shapes.py），各用一种料子。 */
const share = (from: THREE.BufferGeometry) => { const to = new THREE.BufferGeometry(); Object.entries(from.attributes).forEach(([key, value]) => to.setAttribute(key, value)); to.setIndex(from.index); const [index, kind] = [from.index!, from.getAttribute('color')]; if (!kind) return to; let cut = index.count; while (cut > 0 && Math.abs(kind.getW(index.getX(cut - 1)) - .375) < .25) cut -= 3; if (cut) to.addGroup(0, cut, 0); if (cut < index.count) to.addGroup(cut, index.count - cut, 1); return to; };
/** 离人九十五米以外，着色程序本来就只留一半叶子（plantPaint 里按 color.b 挑），另一半白白送进显卡再缩没。另备一份只有那一半的：画出来一模一样，面少一半。 */
const HALF = 97; const thinned = (from: THREE.BufferGeometry) => { const to = new THREE.BufferGeometry(); Object.entries(from.attributes).forEach(([key, value]) => to.setAttribute(key, value)); const [index, own] = [from.index!, from.getAttribute('color')]; if (!own) { to.setIndex(index); return to; } const keep: number[] = []; for (let i = 0; i < index.count; i += 3) { const three = [0, 1, 2].map((k) => index.getX(i + k)); if (three.some((k) => { const luck = own.getZ(k) * 43.7; return luck - Math.floor(luck) < .502 || luck - Math.floor(luck) > .998; })) keep.push(...three); } to.setIndex(keep); return to; };
/** 哪一级从几米画到几米。 */
const RINGS = { big: [5.2, 14], small: [-20, 9] } as const;
/** 手机画质画不画荷花。先关着：手机那一档只用电脑的显卡量过（多 1.6 到 2.2 毫秒），没在真手机上量过。 */
export const phoneLotus = { on: false };
export function makePlants(all: Stand[], small: boolean) {
  const list = small && !phoneLotus.on ? all.filter(({ kind }) => !kind.startsWith('荷')) : all;
  const { kit, map } = ready!; const group = new THREE.Group(); const [near, mid] = small ? RINGS.small : RINGS.big; const reach = { value: 22 }; const sharp = !small; const bands = [0, 1, 2].map(() => ({ value: new THREE.Vector4() })); const paints = bands.map((band, level) => [true, false].map((solid) => plantPaint(map, band, reach, sharp, solid, small || level > 0)));
  /** 站得越高，细的、中等的越往脚下收；高过十来米全画远的。收到的数是这会儿的两道界。 */
  const setBands = (lift: number, far: boolean) => { const [a, b] = far ? [-20, -20] : [near - lift * 1.2, Math.max(near - lift * 1.2 + 4.5, mid - lift * .7)]; bands[0].value.set(-2, -1, a - 1.5, a + 1.5); bands[1].value.set(a - 1.5, a + 1.5, b - 3, b + 3); if (far) bands[2].value.set(-2, -1, 1e5, 1e6); else bands[2].value.set(b - 3, b + 3, 1e5, 1e6); return [a, b]; };
  const kinds = [...new Set(list.map(({ kind }) => kind))]; const spin = new THREE.Quaternion(); const up = new THREE.Vector3(0, 1, 0); const matrices = list.map(({ x, y, z, turn, size }) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), spin.setFromAxisAngle(up, turn), new THREE.Vector3(size, size, size)));
  /** 镜头在水面底下，就是在画倒影：不画。 */
  const low = list.length ? Math.min(...list.map(({ y }) => y)) : 0; const under = (camera: THREE.Camera) => camera.matrixWorld.elements[13] < low;
  const meshOf = (shape: THREE.BufferGeometry, paint: THREE.Material | THREE.Material[], room: number, name: string) => { const mesh = new THREE.InstancedMesh(share(shape), paint, room); mesh.geometry.setAttribute('stand', new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); mesh.name = name; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0; let kept = 0; mesh.onBeforeRender = (_r, _s, camera) => { kept = mesh.count; if (under(camera)) mesh.count = 0; }; mesh.onAfterRender = () => { mesh.count = kept; }; group.add(mesh); return mesh; };
  const shadeOf = (shape: THREE.BufferGeometry, room: number, name: string) => { const mesh = meshOf(shape, paints[1], room, name); mesh.castShadow = true; let kept = 0; mesh.onBeforeRender = () => { kept = mesh.count; mesh.count = 0; }; mesh.onAfterRender = () => { mesh.count = kept; }; return mesh; };
  const rows = kinds.map((kind) => { const own = list.map((one, i) => ({ one, i })).filter(({ one }) => one.kind === kind); return { own, meshes: ['', '~mid', '~far'].map((tail, level) => { const mesh = meshOf(kit.parts[kind + tail], paints[level], own.length, kind + tail); return mesh; }).concat(meshOf(thinned(kit.parts[`${kind}~far`]), paints[2], own.length, `${kind}~半`)), /* 影子不逐片用细叶投：另用中等那级的外形，只进影子图，画面里不画 */ shade: small || kind === '荷叶浮' ? null : shadeOf(kit.parts[kind + '~mid'], own.length, kind + '影子') }; });
  /** 名单跟上回一样就不重送，返回变没变。 */ const told = new WeakMap<THREE.InstancedMesh, number[]>(); const fill = (mesh: THREE.InstancedMesh, picks: Array<{ one: Stand; i: number }>) => { const was = told.get(mesh); if (was && was.length === picks.length && picks.every(({ i }, k) => was[k] === i)) return false; told.set(mesh, picks.map(({ i }) => i)); const stand = mesh.geometry.getAttribute('stand') as THREE.InstancedBufferAttribute; picks.forEach(({ one, i }, k) => { mesh.setMatrixAt(k, matrices[i]); stand.setXYZW(k, one.white ? 1 : 0, one.full ?? 1, luckAt(one.x, one.z, 2.3), 0); }); mesh.count = picks.length; mesh.visible = picks.length > 0; mesh.instanceMatrix.needsUpdate = stand.needsUpdate = true; return true; };
  // 暗影：一张张小方片贴着水面
  const wet = list.map((one, i) => ({ one, i })).filter(({ one }) => one.kind.startsWith('荷')); const pool = new THREE.BufferGeometry(); pool.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 3, 4, 5].flatMap((k) => [Math.cos(k * Math.PI / 3) * 1.08, 0, Math.sin(k * Math.PI / 3) * 1.08]), 3)); pool.setIndex([0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4]);
  const gloom = gloomPaint(); if (wet.length) { const mesh = meshOf(pool, gloom, wet.length, '荷影'); fill(mesh, wet); const lift = new THREE.Matrix4(); wet.forEach(({ one, i }, k) => mesh.setMatrixAt(k, lift.copy(matrices[i]).scale(new THREE.Vector3(1.4, 1, 1.4)).setPosition(one.x, one.y + .008, one.z))); mesh.renderOrder = 1; mesh.receiveShadow = false; }
  let last = { x: 1e9, z: 1e9, lift: 0 }; type Pick = { one: Stand; i: number }; let lists: Pick[][][] = rows.map(() => [[], [], []]); const [seen, cone, ball, eyes] = [new THREE.Matrix4(), new THREE.Frustum(), new THREE.Sphere(), new THREE.Matrix4()];
  /** 取景框四边各放宽一些再挑：镜头转不到三度、挪不到一步，上回送的就还够用，不必帧帧重挑重送。 */
  const ROOM = .86; const wide = new THREE.Matrix4(); /** 镜头朝哪、在哪，跟上回送的时候比。 */ const near3 = (a: number[], b: number[]) => { const turn = (k: number) => a[k] * b[k] + a[k + 1] * b[k + 1] + a[k + 2] * b[k + 2]; return turn(8) > .9988 && turn(0) > .9988 && Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]) < .8; };
  /** 上回送的时候看多远。 */ let sent = 0; const SPARE = 14;
  /** 只送镜头里看得见的那些；投影子的另有一份，镜头转开也不少。 */
  const send = (camera?: THREE.Camera) => { if (camera) { wide.copy(camera.projectionMatrix); wide.elements[0] *= ROOM; wide.elements[5] *= ROOM; cone.setFromProjectionMatrix(seen.multiplyMatrices(wide, eyes.copy(camera.matrixWorld).invert())); } if (!camera) { rows.forEach(({ meshes }, k) => meshes.forEach((mesh, level) => fill(mesh, lists[k][level] ?? []))); return; }
    // 雾外头的不送；上回送的时候多留了十几米，雾慢慢放开也来得及补。
    const [cx, , cz] = camera.matrixWorld.elements.slice(12); sent = AIR.uFog.value.y; const off = ({ one }: Pick) => Math.hypot(one.x - cx, one.z - cz); const shown = (pick: Pick) => { ball.center.set(pick.one.x, pick.one.y + .7, pick.one.z); ball.radius = 3.2; return off(pick) < sent + SPARE && cone.intersectsSphere(ball); };
    rows.forEach(({ meshes }, k) => { const [near1, mid1, far1] = lists[k].map((list) => list.filter(shown)); fill(meshes[0], near1); fill(meshes[1], mid1); fill(meshes[2], far1.filter((pick) => off(pick) <= HALF)); fill(meshes[3], far1.filter((pick) => off(pick) > HALF)); }); };
  /** 上回重挑，投影子的那几丛换了没有。 */ let shaded = false;
  const settle = (x: number, z: number, high: number) => {
    const lift = Math.round(Math.max(0, high - 2) * 2) / 2; const far = lift > 8; if ((far ? last.lift > 8 : lift === last.lift) && Math.hypot(x - last.x, z - last.z) < 1) return false; last = { x, z, lift }; const [a, b] = setBands(lift, far);
    lists = rows.map(({ own }) => { const three: Pick[][] = [[], [], []]; /* 近的先画，后头被挡住的就省了 */ for (const { item, gap } of own.map((item) => ({ item, gap: far ? 1e4 : Math.hypot(item.one.x - x, item.one.z - z) })).sort((p, q) => p.gap - q.gap)) { if (gap < a + 2.6) three[0].push(item); if (gap > a - 2.6 && gap < b + 4.1) three[1].push(item); if (gap > b - 4.1) three[2].push(item); } return three; }); let recast = false; rows.forEach(({ shade }, k) => { if (shade) /* 只有近处这一圈投影子，远的不投 */ recast = fill(shade, kinds[k].startsWith('荷') ? lists[k][0].filter(({ one }) => Math.hypot(one.x - x, one.z - z) < 6.5) : lists[k][0]) || recast; }); shaded = recast; return true;
  };
  const was = new THREE.Matrix4(); let lens = 0;
  settle(1e6, 1e6, 0); send();
  return {
    group,
    /** 每帧叫一次；high 是镜头离地多高，给了 camera 就只送看得见的。返回近处的有没有换过，换过要重画影子。 */
    update: (x: number, z: number, high = 0, camera?: THREE.Camera) => { const moved = settle(x, z, high); if (camera ? moved || Math.abs(AIR.uFog.value.y - sent) > SPARE - 4 || lens !== (camera as THREE.PerspectiveCamera).projectionMatrix.elements[0] || !near3(was.elements, camera.matrixWorld.elements) : moved) { send(camera); if (camera) lens = camera.projectionMatrix.elements[0]; if (camera) was.copy(camera.matrixWorld); } return moved && shaded; },
    dispose: () => { group.children.forEach((one) => { const mesh = one as THREE.InstancedMesh; mesh.geometry.dispose(); mesh.dispose(); }); pool.dispose(); paints.flat().forEach((paint) => paint.dispose()); gloom.dispose(); group.removeFromParent(); },
  };
}
export type Plants = ReturnType<typeof makePlants>;
/** 收走显卡里的贴图和模型，内存里留着。 */
export const restPlants = () => { if (!ready) return; ready.map.dispose(); Object.values(ready.kit.parts).forEach((shape) => shape.dispose()); };
export { AIR };
