/** 园林花木：荷花、牡丹这类叶丛。模型和贴图是 scripts/walk/plant_shapes.py、plant_sheet.py 做的。
 *  荷是一小片一小片铺的（一片约两米见方，二十来片叶、两三朵花）；离人近的画细的，远一点换粗的，再远一片叶只是一张方片。
 *  水面的倒影里不画荷（镜头在水面底下时整个跳过），荷底下另铺一层暗影，水才不会从叶缝里反出一片亮天。
 *  用法：await loadPlants(); const plants = makePlants(lotusField(湖岸, { lanes: [{ line, half: 2.5 }] }), small); group.add(plants.group)；换城时 dispose()。不用每帧叫它。 */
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

export type PlantKind = '荷一' | '荷二' | '荷三' | '荷四' | '荷五' | '牡丹一' | '牡丹二';
export type Stand = { kind: PlantKind; x: number; z: number; /** 水面或地面多高。 */ y: number; turn: number; size: number; /** 白荷。 */ white?: boolean; /** 留几成叶子，1 是全留；荷塘边上稀一些。 */ full?: number };

const luckAt = (x: number, z: number, k = 1) => { const v = Math.sin(x * 12.9898 * k + z * 78.233 + k * 3.7) * 43758.5453; return v - Math.floor(v); };
/** 平滑的疏密，0 到 1。 */
const cloud = (x: number, z: number, k: number) => { const [i, j] = [Math.floor(x), Math.floor(z)]; const [u, v] = [x - i, z - j].map((t) => t * t * (3 - 2 * t)); const at = (a: number, b: number) => luckAt(i + a, j + b, k); return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v; };
const gapTo = (line: Point[], x: number, z: number, closed = false) => { let best = 1e9; for (let i = closed ? 0 : 1; i < line.length; i += 1) { const [a, b] = [line[(i || line.length) - 1], line[i]]; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return best; };

export type LotusPlan = { /** 水面多高。 */ level?: number; /** 行船的水道：一条折线、一边让出几米。 */ lanes?: Array<{ line: Point[]; half: number }>; /** 离岸留几米清水。 */ shore?: number; /** 只沿岸长这么宽一圈，不给就铺满。 */ band?: number; /** 占水面几成，1 铺满，.6 一丛一丛有空档。 */ fill?: number; /** 白荷占几成，成片地白。 */ white?: number; /** 不长的地方：桥、码头、水榭脚下。 */ avoid?: Point[][]; seed?: number };
/** 给一片水面的边界，铺出荷来。边界、水道都用街景里的米。 */
export function lotusField(ring: Point[], { level = .06, lanes = [], shore = 1.3, band = 0, fill = 1, white = .15, avoid = [], seed = 1 }: LotusPlan = {}): Stand[] {
  const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)]; const out: Stand[] = []; const [step, row] = [2.1, 1.82]; const base = Math.min(...zs); let k = 0;
  for (let z = base; z <= Math.max(...zs); z += row, k += 1) for (let x = Math.min(...xs) + (k % 2) * step * .5; x <= Math.max(...xs); x += step) {
    const [a, b] = [x + (luckAt(x, z, seed + .1) - .5) * .7, z + (luckAt(x, z, seed + .2) - .5) * .7]; if (!inRing(ring, a, b)) continue; const edge = gapTo(ring, a, b, true); if (edge < shore + .9) continue;
    const lane = Math.min(1e9, ...lanes.map(({ line, half }) => gapTo(line, a, b) - half)); if (lane < 1.3 || avoid.some((one) => inRing(one, a, b) || gapTo(one, a, b, true) < 1.4)) continue;
    const patchy = cloud(a / 9, b / 9, seed + .3) * .7 + cloud(a / 3.5, b / 3.5, seed + .4) * .3; const room = Math.min(fill >= 1 ? 1 : (fill * 1.12 - patchy) * 5, band ? (band + (patchy - .5) * band * .5 - edge) / 1.6 : 1); if (room <= .12) continue;
    const rim = Math.min(1, (edge - shore) / 2.6, (lane - .3) / 2.6, room); const pick = luckAt(a, b, seed + .5);
    out.push({ kind: pick < .34 ? '荷五' : (['荷一', '荷二', '荷三', '荷四'] as const)[Math.floor(((pick - .34) / .66) * 4) & 3], x: a, z: b, y: level, turn: luckAt(a, b, seed + .6) * 6.283, size: (.92 + luckAt(a, b, seed + .7) * .2) * (.72 + .28 * Math.max(0, rim)), white: cloud(a / 14, b / 14, seed + .8) < white, full: .45 + .55 * Math.max(0, rim) });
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

// ---------- 料子 ----------
/** 光：正面受光照常算；太阳在叶子背后时，光透过来，叶子发亮的黄绿、花瓣发亮的粉。荷叶有一层蜡粉，斜看泛天光。 */
const PLANT_LIGHT = `${LEAF_LIGHT}
  vec3 plantLight(vec3 colour, vec3 nw, float thin, vec3 glow, float wax, float deep, float blend) {
    vec3 look = normalize(vWp - cameraPosition); float front = dot(nw, uSun); vec3 sum = colour * skyLight(nw) * (.34 + .66 * deep); float rim = 1.0 - abs(dot(nw, look)); rim *= rim; sum += skyLight(reflect(look, nw)) * wax * (.015 + .26 * rim * rim) * deep;
    #if NUM_DIR_LIGHTS > 0
      float own = .30 + .70 * deep; float lit = own; if (blend > .01) { float dark = vPart.z < 5.0 ? (leafShade(vec2(1.9, .6)) + leafShade(vec2(-.6, 1.7))) * .5 : leafShade(vec2(1.0, .7)); lit = mix(own, mix(thin * .26, 1.0, dark), blend); /* 叶子薄，影子里还透下来一点 */ } vec3 beam = directionalLights[0].color * RECIPROCAL_PI; float awake = smoothstep(1.9, 4.0, uSunTint.r + uSunTint.g + uSunTint.b);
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
function plantPaint(map: THREE.Texture, band: { value: THREE.Vector4 }, reach: { value: number }, sharp: boolean, solid: boolean) {
  const material = coat(new THREE.MeshLambertMaterial({ map, alphaTest: solid ? 0 : .4, side: THREE.DoubleSide, vertexColors: true }), `plants${solid ? '-solid' : sharp ? '-soft' : ''}`, {
    uniforms: { uBand: band, uShadeReach: reach }, head: `${FADE_HEAD} attribute vec4 stand; varying vec2 vStand;`, pixel: `varying vec4 vPart; varying vec2 vStand; uniform float uShadeReach; float leafMip = 0.0, relief = .5; bool pad, silk, cut; ${SIEVE}`,
    vertex: [['#include <uv_vertex>', '#include <uv_vertex>\nvStand = stand.xz; if (color.a > .625 && color.a < .875) vMapUv.x += .25 * stand.x; /* 白荷的瓣在右边那两格 */'], [fadeVertex('color.g', true)[0][0], `${fadeVertex('color.g', true)[0][1]}\nif (fract(color.b * 43.7) > stand.y * (1.0 - .5 * smoothstep(45.0, 95.0, vPart.z))) transformed = vec3(0.0);`]],
    paint: [
      ['#include <map_fragment>', `pad = vColor.a > .875; silk = vColor.a > .625 && !pad; cut = !pad && !silk && vColor.a > .125; { vec2 at = vMapUv; if (pad && !gl_FrontFacing) at = at.x < .5 ? vec2(.5, .75) + (at - vec2(0.0, .5)) * .5 : at - vec2(.25, 0.0); /* 荷叶的背面 */
        vec4 c = texture2D(map, at); vec2 td = vMapUv * 2048.0; leafMip = max(0.0, .5 * log2(max(dot(dFdx(td), dFdx(td)), dot(dFdy(td), dFdy(td))))); if (pad || silk) { relief = clamp((c.a - .6) / .4, 0.0, 1.0); c.a = min(1.0, c.a / .6); } else if (cut) c.a *= 1.0 + leafMip * .20; else c.a = 1.0;${solid ? ' c.a = 1.0;' : ''} diffuseColor *= c; }`],
      ['#include <color_fragment>', `float deep = vColor.r; { float a = fract(vPart.w * 7.7), b = fract(vPart.w * 23.1); if (pad) diffuseColor.rgb *= mix(.70, 1.02, a) * mix(vec3(.90, 1.0, .82), vec3(1.10, 1.02, .62), b * b * .8) * (gl_FrontFacing ? 1.0 : .90); else if (silk) diffuseColor.rgb *= mix(.95, 1.04, a); else if (cut) diffuseColor.rgb *= mix(vec3(.80, .84, .66), vec3(1.16, 1.10, .82), a) * (gl_FrontFacing ? vec3(1.0) : vec3(1.10, 1.14, 1.12)); }`],
      ...(sharp && !solid ? [EDGE('smoothstep(1.5, 3.5, leafMip)')] : []),
      ['#include <normal_fragment_begin>', `vec3 nw = normalize(vWn) * (gl_FrontFacing ? 1.0 : -1.0); float blend = .9 * (1.0 - smoothstep(uShadeReach * .5, uShadeReach, vPart.z));
        if (vPart.z < 14.0 && (pad || silk)) { vec3 px = dFdx(vWp), py = dFdy(vWp); vec3 r1 = cross(py, nw), r2 = cross(nw, px); float det = dot(px, r1); float h = relief * (pad ? gl_FrontFacing ? .0024 : .0014 : .0009) * (1.0 - smoothstep(6.0, 14.0, vPart.z)); nw = normalize(abs(det) * nw - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`],
      ['#include <normal_fragment_maps>', ''], ['#include <lights_lambert_fragment>', ''], ['#include <lights_fragment_begin>', ''], ['#include <lights_fragment_maps>', ''],
      ['#include <lights_fragment_end>', 'reflectedLight.indirectDiffuse = plantLight(diffuseColor.rgb, nw, pad ? .95 : silk ? .75 : cut ? .9 : 0.0, silk ? vec3(1.0, .86, .80) : vec3(.92, 1.12, .42), pad ? 1.0 : cut ? .45 : .15, deep, blend);'], ['#include <bumpmap_pars_fragment>', `${PLANT_LIGHT}\n#include <bumpmap_pars_fragment>`],
    ],
  }); if (sharp && !solid) feather(material); return material;
}
/** 荷底下的暗影。 */
const gloomPaint = () => coat(new THREE.MeshLambertMaterial({ color: 0x0c180e, transparent: true, depthWrite: false, polygonOffset: true, /* 水面自己往前挪了四格，得比它更靠前 */ polygonOffsetFactor: -6, polygonOffsetUnits: -8 }), 'plant-gloom', { head: 'attribute vec4 stand; varying vec3 vPool;', pixel: 'varying vec3 vPool;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nvPool = vec3(position.xz, stand.y);']], paint: [['#include <color_fragment>', 'diffuseColor.a = .40 * vPool.z * (1.0 - smoothstep(.25, 1.0, length(vPool.xy)));']] });

// ---------- 摆 ----------
/** 同一份模型各用各的外壳；前一段是实心的，后一段带镂空（排法见 plant_shapes.py），各用一种料子。 */
const share = (from: THREE.BufferGeometry) => { const to = new THREE.BufferGeometry(); Object.entries(from.attributes).forEach(([key, value]) => to.setAttribute(key, value)); to.setIndex(from.index); const [index, kind] = [from.index!, from.getAttribute('color')]; if (!kind) return to; let cut = index.count; while (cut > 0 && Math.abs(kind.getW(index.getX(cut - 1)) - .375) < .25) cut -= 3; if (cut) to.addGroup(0, cut, 0); if (cut < index.count) to.addGroup(cut, index.count - cut, 1); return to; };
/** 哪一级从几米画到几米。 */
const RINGS = { big: [6.5, 20], small: [-20, 12] } as const;
export function makePlants(list: Stand[], small: boolean) {
  const { kit, map } = ready!; const group = new THREE.Group(); const [near, mid] = small ? RINGS.small : RINGS.big; const reach = { value: 22 }; const sharp = !small; const bands = [0, 1, 2].map(() => ({ value: new THREE.Vector4() })); const paints = bands.map((band) => [plantPaint(map, band, reach, sharp, true), plantPaint(map, band, reach, sharp, false)]);
  const setBands = (far: boolean) => { bands[0].value.set(-2, -1, near - 1.5, near + 1.5); bands[1].value.set(near - 1.5, near + 1.5, mid - 4, mid + 4); if (far) bands[2].value.set(-2, -1, 1e5, 1e6); else bands[2].value.set(mid - 4, mid + 4, 1e5, 1e6); }; setBands(false);
  const kinds = [...new Set(list.map(({ kind }) => kind))]; const spin = new THREE.Quaternion(); const up = new THREE.Vector3(0, 1, 0); const matrices = list.map(({ x, y, z, turn, size }) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), spin.setFromAxisAngle(up, turn), new THREE.Vector3(size, size, size)));
  /** 镜头在水面底下，就是在画倒影：不画。 */
  const low = list.length ? Math.min(...list.map(({ y }) => y)) : 0; const under = (camera: THREE.Camera) => camera.matrixWorld.elements[13] < low;
  const meshOf = (shape: THREE.BufferGeometry, paint: THREE.Material | THREE.Material[], room: number, name: string) => { const mesh = new THREE.InstancedMesh(share(shape), paint, room); mesh.geometry.setAttribute('stand', new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); mesh.name = name; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0; let kept = 0; mesh.onBeforeRender = (_r, _s, camera) => { kept = mesh.count; if (under(camera)) mesh.count = 0; }; mesh.onAfterRender = () => { mesh.count = kept; }; group.add(mesh); return mesh; };
  const rows = kinds.map((kind) => { const own = list.map((one, i) => ({ one, i })).filter(({ one }) => one.kind === kind); return { own, meshes: ['', '~mid', '~far'].map((tail, level) => { const mesh = meshOf(kit.parts[kind + tail], paints[level], own.length, kind + tail); mesh.castShadow = level === 0 && !small; return mesh; }) }; });
  const fill = (mesh: THREE.InstancedMesh, picks: Array<{ one: Stand; i: number }>) => { const stand = mesh.geometry.getAttribute('stand') as THREE.InstancedBufferAttribute; picks.forEach(({ one, i }, k) => { mesh.setMatrixAt(k, matrices[i]); stand.setXYZW(k, one.white ? 1 : 0, one.full ?? 1, luckAt(one.x, one.z, 2.3), 0); }); mesh.count = picks.length; mesh.visible = picks.length > 0; mesh.instanceMatrix.needsUpdate = stand.needsUpdate = true; };
  // 暗影：一张张小方片贴着水面
  const wet = list.map((one, i) => ({ one, i })).filter(({ one }) => one.kind.startsWith('荷')); const pool = new THREE.BufferGeometry(); pool.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); pool.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); pool.setIndex([0, 2, 1, 0, 3, 2]);
  const gloom = gloomPaint(); if (wet.length) { const mesh = meshOf(pool, gloom, wet.length, '荷影'); fill(mesh, wet); const lift = new THREE.Matrix4(); wet.forEach(({ one, i }, k) => mesh.setMatrixAt(k, lift.copy(matrices[i]).scale(new THREE.Vector3(1.75, 1, 1.75)).setPosition(one.x, one.y + .008, one.z))); mesh.renderOrder = 1; mesh.receiveShadow = false; }
  let last = { x: 1e9, z: 1e9, far: false };
  const settle = (x: number, z: number, far: boolean) => { if (far === last.far && Math.hypot(x - last.x, z - last.z) < 1) return false; last = { x, z, far }; setBands(far); rows.forEach(({ own, meshes }) => { const lists: Array<typeof own> = [[], [], []]; /* 近的先画，后头被挡住的就省了 */ for (const item of far ? own : [...own].sort((a, b) => Math.hypot(a.one.x - x, a.one.z - z) - Math.hypot(b.one.x - x, b.one.z - z))) { const gap = far ? 1e4 : Math.hypot(item.one.x - x, item.one.z - z); if (gap < near + 2.6) lists[0].push(item); if (gap > near - 2.6 && gap < mid + 5.1) lists[1].push(item); if (gap > mid - 5.1) lists[2].push(item); } meshes.forEach((mesh, level) => fill(mesh, lists[level])); }); return true; };
  settle(1e6, 1e6, false);
  return {
    group,
    /** 人走动了叫一次（每帧叫也行，走不到一米不会重排）；high 是镜头离地多高。返回近处的有没有换过，换过要重画影子。 */
    update: (x: number, z: number, high = 0) => settle(x, z, high > 14),
    dispose: () => { group.children.forEach((one) => { const mesh = one as THREE.InstancedMesh; mesh.geometry.dispose(); mesh.dispose(); }); pool.dispose(); paints.flat().forEach((paint) => paint.dispose()); gloom.dispose(); group.removeFromParent(); },
  };
}
export type Plants = ReturnType<typeof makePlants>;
/** 收走显卡里的贴图和模型，内存里留着。 */
export const restPlants = () => { if (!ready) return; ready.map.dispose(); Object.values(ready.kit.parts).forEach((shape) => shape.dispose()); };
export { AIR };
