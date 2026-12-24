/** 树和草：主干分枝，枝头挂一片片带叶子的薄片，跟着风轻轻晃。槐榆一类阔叶树、水边的柳树、山上和寺庙里的松柏。
 *  树种按地方大致分，不对应哪一棵；小人身边的草是跟着人走的一小片，走到哪长到哪。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AIR, coat, type Skins } from './walk-skin';

export type Wood = 'broad' | 'willow' | 'pine';
type Leafage = 'leaf' | 'strand' | 'needle';
export type TreeShape = { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry; paint: Leafage };
type V = [number, number, number];
const luck = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** 一根枝干：几个点连成的管子，越往上越细。 */
function limb(points: V[], from: number, to: number, sides: number) {
  const position: number[] = []; const normal: number[] = []; const uv: number[] = []; const index: number[] = []; let run = 0;
  points.forEach((p, i) => {
    const way = norm(add(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)], -1)); const side = norm(cross(way, Math.abs(way[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); const other = cross(side, way); const r = from + ((to - from) * i) / (points.length - 1); if (i) run += Math.hypot(...add(p, points[i - 1], -1));
    for (let k = 0; k <= sides; k += 1) { const a = (k / sides) * Math.PI * 2; const n = add([side[0] * Math.cos(a), side[1] * Math.cos(a), side[2] * Math.cos(a)], other, Math.sin(a)); position.push(...add(p, n, r)); normal.push(...n); uv.push((k / sides) * Math.max(1, Math.round((from * 6.28) / .8)), run / 1.6); }
    if (i) for (let k = 0; k < sides; k += 1) { const [a, b] = [(i - 1) * (sides + 1) + k, i * (sides + 1) + k]; index.push(a, a + 1, b, a + 1, b + 1, b); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); return g;
}
/** 叶片堆：每片四个点。朝向按树冠的球面来，整棵树明暗才圆。color 存：深浅、多能飘、随机数。 */
class Leaves {
  position: number[] = []; normal: number[] = []; uv: number[] = []; color: number[] = []; index: number[] = []; constructor(readonly heart: V) {}
  card(at: V, right: V, up: V, w: number, h: number, box: [number, number, number, number], tone: number, loose: [number, number], seed: number) {
    const base = this.position.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = add(add(at, right, (u - .5) * w), up, v * h); const n = norm([p[0] - this.heart[0], (p[1] - this.heart[1]) * .9 + .5, p[2] - this.heart[2]]); this.position.push(...p); this.normal.push(...n); this.uv.push(box[0] + (box[2] - box[0]) * u, box[1] + (box[3] - box[1]) * v); this.color.push(tone, loose[v], seed); }
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3)); g.setIndex(this.index); return g; }
}
const aim = (r: () => number, lift = 1): V => { const a = r() * Math.PI * 2; const y = (r() * 2 - 1) * lift; const k = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.cos(a) * k, y, Math.sin(a) * k]; };

/** 阔叶树：高约八米，一根弯弯的主干，四五根大枝，枝头一团团小枝叶。 */
function broad(seed: number, small: boolean): TreeShape {
  const r = luck(seed); const limbs: THREE.BufferGeometry[] = []; const lean: V = [(r() - .5) * .5, 0, (r() - .5) * .5]; const fork: V = [lean[0], 2.5 + r() * .5, lean[2]];
  limbs.push(limb([[0, -.15, 0], [lean[0] * .15, .35, lean[2] * .15], [lean[0] * .7, 1.5, lean[2] * .4], fork], .34, .2, 8)); const leaves = new Leaves([lean[0], 4.6, lean[2]]); const tips: V[] = []; const n = 5 + Math.floor(r() * 2);
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + r() * .7; const wide = i === 0 ? .5 : 1.25 + r() * .9; const rise = i === 0 ? 3.6 : 1.7 + r() * 1.5; const mid = add(fork, [Math.cos(a) * wide * .5, rise * .55, Math.sin(a) * wide * .5]); const tip = add(fork, [Math.cos(a) * wide * 1.35, rise, Math.sin(a) * wide * 1.35]); limbs.push(limb([add(fork, [0, -.2, 0]), mid, tip], .13, .035, 5)); tips.push(tip, mid);
    for (let k = 0; k < 3; k += 1) { const b = a + (k - 1) * 1.1 + (r() - .5) * .5; const end = add(k ? tip : mid, [Math.cos(b) * (.8 + r() * .5), .35 + r() * .7, Math.sin(b) * (.8 + r() * .5)]); if (!small) limbs.push(limb([k ? add(mid, tip, 0) : mid, add(mid, [(end[0] - mid[0]) * .5, (end[1] - mid[1]) * .62, (end[2] - mid[2]) * .5]), end], .05, .014, 3)); tips.push(end); }
  }
  const count = small ? 80 : 150; for (let i = 0; i < count; i += 1) {
    const tip = tips[i % tips.length]; const off = aim(r); const far = .25 + r() * .75; const at = add(tip, [off[0] * far, off[1] * far * .75, off[2] * far]); const out = norm(add(at, leaves.heart, -1)); const face = norm(add(aim(r), out, .55)); const right = norm(cross(face, aim(r))); const up = norm(cross(right, face)); const size = 1.05 + r() * .75; const q = Math.floor(r() * 4); const [u, v] = [(q % 2) * .5, Math.floor(q / 2) * .5];
    const depth = Math.hypot(at[0] - leaves.heart[0], (at[1] - leaves.heart[1]) * 1.15, at[2] - leaves.heart[2]) / 2.7; const tone = .42 + .6 * Math.min(1, depth) + (at[1] - 4.6) * .05; leaves.card(add(at, up, -size / 2), right, up, size, size, [u + .01, v + .01, u + .49, v + .49], tone, [.35, .75], r());
  }
  return { trunk: mergeGeometries(limbs)!, crown: leaves.build(), paint: 'leaf' };
}
/** 柳树：粗干、短枝，长条垂下来。 */
function willow(seed: number, small: boolean): TreeShape {
  const r = luck(seed); const limbs: THREE.BufferGeometry[] = []; const fork: V = [(r() - .5) * .7, 2.7, (r() - .5) * .7]; limbs.push(limb([[0, -.15, 0], [fork[0] * .1 + .06, .4, fork[2] * .1], [fork[0] * .5, 1.5, fork[2] * .7], fork], .42, .26, 8)); const leaves = new Leaves([fork[0], 4, fork[2]]); const roots: Array<[V, number]> = []; const n = 7;
  for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2 + r() * .5; const wide = i === 0 ? .4 : 1.2 + r() * 1.1; const rise = 2.1 + r() * 1.3; const pts: V[] = [add(fork, [0, -.15, 0]), add(fork, [Math.cos(a) * wide * .35, rise * .62, Math.sin(a) * wide * .35]), add(fork, [Math.cos(a) * wide * .8, rise, Math.sin(a) * wide * .8]), add(fork, [Math.cos(a) * wide * 1.35, rise * .93, Math.sin(a) * wide * 1.35])]; limbs.push(limb(pts, .12, .02, 5)); for (let k = 0; k < 10; k += 1) { const t = .3 + (k / 10) * 2.7; const j = Math.min(2, Math.floor(t)); const p = add(pts[j], add(pts[j + 1], pts[j], -1), t - j); roots.push([add(p, [(r() - .5) * .8, (r() - .3) * .3, (r() - .5) * .8]), a]); } }
  const count = small ? 110 : 210; for (let i = 0; i < count; i += 1) { const [root, a] = roots[i % roots.length]; const b = a + (r() - .5) * 2.4; const right: V = [-Math.sin(b), 0, Math.cos(b)]; const long = Math.min(root[1] - .7, 1.7 + r() * 2.4); const down = norm([Math.cos(b) * .13, -1, Math.sin(b) * .13]); const lane = Math.floor(r() * 3) * .25; const top: V = add(root, [(r() - .5) * .5, .1, (r() - .5) * .5]); const cut = .62 * (long / 4); const start = r() * .2; const at = add(top, down, long); const up: V = [-down[0], -down[1], -down[2]]; leaves.card(at, right, up, .62 + r() * .3, long, [lane, 1 - start - cut - .2, lane + .5, 1 - start], .62 + r() * .45, [1, .12], r()); }
  return { trunk: mergeGeometries(limbs)!, crown: leaves.build(), paint: 'strand' };
}
/** 松柏：一根直干，一层层平伸的枝。 */
function pine(seed: number, small: boolean): TreeShape {
  const r = luck(seed); const high = 7.4 + r() * 1.2; const bow: V = [(r() - .5) * .6, 0, (r() - .5) * .6]; const at = (y: number): V => [bow[0] * Math.sin((y / high) * 3), y, bow[2] * Math.sin((y / high) * 2.4)]; const limbs = [limb([[0, -.15, 0], at(1.4), at(3.6), at(5.6), at(high)], .27, .035, 7)]; const leaves = new Leaves([0, 4.6, 0]); const tiers = small ? 8 : 11;
  for (let i = 0; i < tiers; i += 1) { const y = 2 + (i / (tiers - 1)) * (high - 2.3); const wide = (1 - (y - 2) / (high - 1)) * 2.15 + .45; const arms = small ? 5 : 7; for (let k = 0; k < arms; k += 1) { const a = (k / arms) * 6.283 + i * 1.9 + r() * .5; const long = wide * (.72 + r() * .45); const root = at(y); const way = norm([Math.cos(a), .16 + r() * .22 - (1 - i / tiers) * .18, Math.sin(a)]); if (!small && k % 2 === 0) limbs.push(limb([root, add(root, way, long * .7)], .035, .01, 3)); const flat: V = [-Math.sin(a), 0, Math.cos(a)]; for (const roll of [-.45, .5]) { const right = norm(add(flat, cross(way, flat), roll)); const s = r() < .5 ? 0 : .5; leaves.card(add(root, way, .08), right, way, long * .95, long * 1.1, [s, 0, s + .5, 1], .52 + (y / high) * .4 + r() * .16, [.05, .3], r()); } } }
  for (const a of [0, 1.05, 2.1]) leaves.card(at(high - 1.3), [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], 1.1, 1.9, [0, 0, .5, 1], .95, [.05, .3], r()); return { trunk: mergeGeometries(limbs)!, crown: leaves.build(), paint: 'needle' };
}
/** 每样两三种长法，成片时不会一个模样。 */
export const growTrees = (small: boolean): Record<Wood, TreeShape[]> => ({ broad: [broad(311, small), broad(97, small), broad(1733, small)], willow: [willow(59, small), willow(823, small)], pine: [pine(211, small), pine(677, small)] });

// ---------- 料子 ----------
const SWAY = (amount: number) => `vec3 root = vec3(0.0); vec3 here = transformed;
  #ifdef USE_INSTANCING
    root = instanceMatrix[3].xyz; here = (instanceMatrix * vec4(transformed, 1.0)).xyz;
  #endif
  { float loose = color.g * color.g; float gust = sin(uTime * .7 + here.x * .13 - here.z * .11) * .6 + sin(uTime * 1.9 + here.x * .55 + here.z * .4) * .3 + sin(uTime * 4.1 + color.b * 6.3 + here.x) * .12; transformed.x += gust * loose * ${amount}; transformed.z += cos(uTime * 1.3 + color.b * 5.0 + here.z * .3) * loose * ${amount} * .5; }`;
/** 叶子两面一样亮，逆着光时透出一点；远处贴图变小，透明边会把叶子吃掉，补回来。 */
const leafy = (map: THREE.Texture | null, name: string, amount: number, colour: string, thru: number, size: [number, number]) => coat(new THREE.MeshStandardMaterial({ ...(map ? { map, alphaTest: .4 } : {}), side: THREE.DoubleSide, vertexColors: true, roughness: .8 }), `leaf-${name}`, {
  vertex: [['#include <begin_vertex>', `#include <begin_vertex>\n${SWAY(amount)}`]],
  paint: [
    ['#include <map_fragment>', `#include <map_fragment>\n${map ? `{ vec2 td = vMapUv * vec2(${size[0].toFixed(1)}, ${size[1].toFixed(1)}); float mip = max(0.0, .5 * log2(max(dot(dFdx(td), dFdx(td)), dot(dFdy(td), dFdy(td))))); diffuseColor.a *= 1.0 + mip * .32; }` : ''}`],
    ['#include <color_fragment>', `vec3 leafTint = vec3(1.0); \n#ifdef USE_INSTANCING_COLOR\nleafTint = vColor / max(vec3(.001), vColor);\n#endif\n${colour}`],
    ['#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'],
    ['#include <opaque_fragment>', `{ vec3 look = normalize(vWp - cameraPosition); float through = pow(max(dot(look, uSun), 0.0), 3.0); outgoingLight += diffuseColor.rgb * uSunTint * (.05 + through * ${thru.toFixed(2)}); }\n#include <opaque_fragment>`],
  ],
});
export const leafPaints = (skins: Skins) => ({
  bark: coat(new THREE.MeshStandardMaterial({ map: skins.bark.d, normalMap: skins.bark.n, normalScale: new THREE.Vector2(1.3, 1.3), roughness: .95 }), 'bark', { paint: [['#include <normal_fragment_maps>', '{ vec3 mapN = vec3(texture2D(normalMap, vNormalMapUv).xy * 2.0 - 1.0, 0.0); mapN.xy *= normalScale; mapN.z = 1.0; normal = normalize(tbn * mapN); }']] }),
  leaf: leafy(skins.leaf, 'broad', .16, 'diffuseColor.rgb *= vColor.r * mix(vec3(.56, .68, .46), vec3(.82, .84, .52), vColor.b);', .75, [1024, 1024]),
  strand: leafy(skins.strand, 'willow', .42, 'diffuseColor.rgb *= vColor.r * mix(vec3(.50, .63, .46), vec3(.80, .80, .52), vColor.b);', .9, [512, 1024]),
  needle: leafy(skins.needle, 'pine', .1, 'diffuseColor.rgb *= vColor.r * mix(vec3(.78, .86, .74), vec3(1.0, 1.0, .82), vColor.b);', .3, [1024, 512]),
  blade: leafy(null, 'blade', .09, 'diffuseColor.rgb = mix(mix(vec3(.10, .115, .028), vec3(.22, .205, .058), vColor.b), vec3(.34, .27, .13), smoothstep(.72, .92, vColor.b)) * vColor.r;', .7, [1, 1]),
});
/** 一丛草：十来片弯叶。 */
export function tuftShape(blades: number, high: number, spread: number, seed = 7) {
  const r = luck(seed); const leaves = new Leaves([0, -1, 0]); const { position, normal, color, index, uv } = leaves;
  for (let i = 0; i < blades; i += 1) { const a = r() * 6.283; const [c, s] = [Math.cos(a), Math.sin(a)]; const root = Math.sqrt(r()) * spread * .45; const b = r() * 6.283; const [px, pz] = [Math.cos(b) * root, Math.sin(b) * root]; const h = high * (.45 + r() * .65); const lean = h * (.25 + r() * .55); const w = .007 + r() * .006; const seedy = r(); const base = position.length / 3; for (const [t, k] of [[0, 1], [.5, .85], [1, 0]]) { const [x, y, z] = [px + c * lean * t * t, h * t * (1 - .15 * t), pz + s * lean * t * t]; for (const e of k ? [1, -1] : [0]) { position.push(x - s * w * k * e, y, z + c * w * k * e); normal.push(c * .3, 1, s * .3); uv.push(0, 0); color.push(.5 + .75 * t, t, seedy); } } index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4); }
  return leaves.build();
}

/** 跟着人走的一片草：格子固定在地上，人往前走，身后的就挪到前头去。秃地上不长。 */
/** bare：东西方向上中间多宽一段不长草（虹桥的河道比两岸低）。 */
export function makeGrass(scene: THREE.Scene, small: boolean, bare = 0) {
  const [count, room] = small ? [1500, 34] : [6500, 54]; const shape = tuftShape(small ? 7 : 9, .27, .5, 91); const r = luck(4177); const spots = new Float32Array(count * 4); for (let i = 0; i < count; i += 1) spots.set([r() * room, r() * room, r() * 6.283, .5 + r() * .8], i * 4);
  const geometry = new THREE.InstancedBufferGeometry(); geometry.index = shape.index; Object.entries(shape.attributes).forEach(([name, value]) => geometry.setAttribute(name, value)); geometry.setAttribute('spot', new THREE.InstancedBufferAttribute(spots, 4)); geometry.instanceCount = count;
  const uHere = { value: new THREE.Vector2() };
  const material = coat(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 1 }), 'meadow', {
    uniforms: { uHere }, head: 'attribute vec4 spot; uniform vec2 uHere; uniform sampler2D uLand; uniform vec4 uLandBox; varying float vDry;',
    vertex: [['#include <begin_vertex>', `vec3 transformed = vec3(position);
      { vec2 at = spot.xy + floor((uHere - spot.xy) / ${room.toFixed(1)} + .5) * ${room.toFixed(1)}; vec2 q = (at - uLandBox.xy) * uLandBox.zw; vec3 land = q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 ? vec3(0.0) : texture2D(uLand, q).rgb;
      float patchy = sin(at.x * .31 + sin(at.y * .23) * 2.0) * sin(at.y * .37 + 1.7) * .5 + .5; float seed = fract(spot.w * 7.31 + spot.z); float room1 = 1.0 - smoothstep(${(room * .32).toFixed(1)}, ${(room * .49).toFixed(1)}, distance(at, uHere));
      float grow = (1.0 - smoothstep(.12, .5, land.g)) * step(seed, .45 + patchy * .75) + smoothstep(.10, .3, land.r) * step(seed, .32) * step(.5, land.g) * .8; grow *= step(land.r, .5) * step(land.b, .47) * room1${bare ? ` * step(${bare.toFixed(1)}, abs(at.x))` : ''}; float c = cos(spot.z), s = sin(spot.z); float big = spot.w * grow * (.75 + patchy * .5);
      transformed = vec3(c * position.x + s * position.z, position.y, -s * position.x + c * position.z) * big; float gust = sin(uTime * 1.6 + at.x * .4 + at.y * .3) * .5 + sin(uTime * 3.3 + at.x * 1.3) * .25; transformed.x += gust * color.g * color.g * .07; transformed.xz += at; vDry = fract(seed * 3.7) * .7 + (1.0 - patchy) * .3; }`]],
    pixel: 'varying float vDry;', paint: [['#include <color_fragment>', 'diffuseColor.rgb = mix(mix(vec3(.075, .110, .022), vec3(.165, .195, .045), vDry), vec3(.33, .265, .13), smoothstep(.80, .98, vDry * .7 + vColor.b * .35)) * vColor.r;'], ['#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'], ['#include <opaque_fragment>', '{ float through = pow(max(dot(normalize(vWp - cameraPosition), uSun), 0.0), 3.0); outgoingLight += diffuseColor.rgb * uSunTint * (.04 + through * .6); }\n#include <opaque_fragment>']],
  });
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh);
  return { mesh, follow: (x: number, z: number, on: boolean) => { uHere.value.set(x, z); mesh.visible = on && Boolean(AIR.uLand.value); }, dispose: () => { geometry.dispose(); shape.dispose(); material.dispose(); mesh.removeFromParent(); } };
}
