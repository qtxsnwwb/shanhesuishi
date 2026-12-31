/** 园子里叠山的石头：太湖石、青石两种，各一张颜色、一张法线，零件在 public/walk/stone/<种类>.bin。
 *  石头由 scripts/walk/blender/stones.py 捏细模、减面、烘焙，叠山由 stones_pack.py 写成摆法；依据写在 stones_taihu.py、stones_qing.py 开头。
 *  料子名 q-taihu、q-qing，走地标那一套（walk-marks-skin.ts）：别的零件库里用这两个名字也画得出来。 */
import * as THREE from 'three';
import type { Kit } from './walk-kit';
import { DULL, leafNow, lightSwaps } from './walk-leaf';
import { coat } from './walk-skin';

export type StoneKind = 'taihu' | 'qing';
type Slot = { value: THREE.Texture };
/** 近看还要一层细纹，用全城都在用的那张整石（slab），按朝向铺；四米外淡掉。 */
const FINE = `varying vec2 qUv; uniform sampler2D qD, qN, qF, qG; uniform vec3 qB; vec3 qk, qf; float qNear, qSoil = 0.0;
  void qFine() { vec3 w = abs(normalize(vWn)); vec2 at = w.y > max(w.x, w.z) ? vWp.xz : w.x > w.z ? vWp.zy : vWp.xy; at *= qB.x; qf = texture2D(qG, at).rgb; qNear = smoothstep(9.0, 2.0, distance(vWp, cameraPosition)); }`;
/** 顶点颜色的红是石头挨着石头压出的暗处；蓝比红少的地方是山芯露出来的土和草；绿也是零，山芯这一面画成石头（见 STONY）。 */
export function stonePaint(kind: StoneKind, sheets: { d: Slot; n: Slot; slabD: Slot; slabN: Slot }) {
  const hard = kind === 'qing';
  return coat(new THREE.MeshStandardMaterial({ roughness: .93 }), `q-${kind}`, {
    head: 'varying vec2 qUv;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nqUv = uv;']], pixel: FINE,
    uniforms: { qD: sheets.d, qN: sheets.n, qF: sheets.slabD, qG: sheets.slabN, qB: { value: new THREE.Vector3(hard ? 1.1 : 1.5, hard ? .55 : .75, hard ? 1.5 : 1.7) } },
    paint: [
      ['#include <color_fragment>', `#include <color_fragment>
        qk = texture2D(qN, qUv).rgb; qFine(); { vec3 c = texture2D(qD, qUv).rgb; vec2 wide = vWp.xz * .23 + vWp.y * .17; float spot = texture2D(qF, vWp.xz * .9 + vWp.y * vec2(.7, .4)).g / max(texture2D(qF, wide, 7.0).g, .02);
        c *= mix(1.0, spot, .35 * qNear); c *= .92 + .16 * smoothstep(.3, .7, texture2D(qF, wide * .4).g / max(texture2D(qF, wide, 7.0).g, .02) * .5); 
        #ifdef USE_COLOR
        qSoil = vColor.r > .05 ? clamp(1.0 - vColor.b / vColor.r, 0.0, 1.0) : 0.0;
        { float mean = max(texture2D(qF, wide, 7.0).g, .02), rough = texture2D(qF, vWp.xz * 1.3 + vWp.y * vec2(.6, .5)).g / mean, far = texture2D(qF, vWp.xz * .21 + vWp.y * .3).g / mean; float up = normalize(vWn).y;
          /* 山芯是深色土石，朝上的地方长草；石头台面、石缝里也积一点土 */
          vec3 earth = mix(vec3(.052, .042, .029), vec3(.040, .056, .018), smoothstep(.80, 1.08, far + .35 * up - .14)) * (.35 + .65 * rough * rough);
          float dust = smoothstep(.75, .98, up) * smoothstep(1.02, 1.14, far) * ${hard ? '.75' : '.45'} * smoothstep(.95, .45, vColor.r * qk.b); c = mix(c, earth, max(qSoil, dust));
          /* 石洞的壁和顶、峭壁石缝里头：颜色跟着这张皮的平均色走，深浅照近看那张石纹 */
          if (qSoil > .5 && vColor.g < .02) { vec3 wall = abs(normalize(vWn)); vec2 at = wall.y > max(wall.x, wall.z) ? vWp.xz : wall.x > wall.z ? vWp.zy : vWp.xy; float grain = texture2D(qF, at * .55).g / mean, big = texture2D(qF, at * .13 + .37).g / mean; c = texture2D(qD, vec2(.5), 12.0).rgb * (.30 + .42 * grain * big); } }
        c *= .55 + .45 * vColor.r;
        #endif
        diffuseColor.rgb = c; }`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness - .10 * qNear * (1.0 - qf.b), .6, 1.0);'],
      ['#include <normal_fragment_maps>', `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 du = dFdx(qUv), dv = dFdy(qUv); vec3 r1 = cross(py, normal), r2 = cross(normal, px); vec3 T = r1 * du.x + r2 * dv.x, B = r1 * du.y + r2 * dv.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
        vec2 b = (qk.xy * 2.0 - 1.0); float z = sqrt(max(.04, 1.0 - dot(b, b))); b += (qf.xy * 2.0 - 1.0) * qB.y * qNear; normal = normalize(normal * z + (T * b.x + B * b.y) * k); }`],
      ['#include <aomap_fragment>', '{ float shut = qk.b;\n#ifdef USE_COLOR\nshut *= vColor.r;\n#endif\nreflectedLight.indirectDiffuse *= .25 + .75 * shut; reflectedLight.directDiffuse *= .55 + .45 * smoothstep(.0, .6, shut); }'],
    ],
  });
}
type Half = { keep: string; dark: string; soil?: { p: number[]; t: number[]; dark: string } };
type Laid = { kinds: string[]; at: number[]; near: Half; far: Half };
/** 叠山的一段：at 是这一段的正中，levels 是近、中、远三档的几何体（都已挪到以 at 为原点）。 */
export type Heap = { at: [number, number, number]; paint: string; levels: Array<THREE.BufferGeometry | null> };
const CUT = 9;
/** 整座都是石头垒的山：洞壁、洞顶和石缝里头不露土。别的叠山是土石山，陡的地方照旧露土。 */
const STONY = new Set(['滴翠岩']);
const bytes = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
type Rows = { p: number[]; n: number[]; u: number[]; c: number[]; t: number[] };
const shaped = ({ p, n, u, c, t }: Rows, [x, y, z]: Heap['at']) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.map((v, i) => v - [x, y, z][i % 3]), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(n, (v, i) => (i % 4 === 3 ? 0 : Math.round(v * 127))), 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(c), 4, true)); g.setIndex(t); g.computeBoundingSphere(); return g; };
/** 一座叠山：文件里只有摆法，这里照着把单块石头拼起来，埋住的面不画。每隔九米切一段，走远了各换各的简化版。
 *  坐标是真实的米，原点就是摆法的原点。名字见 stones_qing.py、stones_taihu.py 的 PILES。 */
function lay(parts: Kit['parts'], paint: string, laid: Laid, far: boolean, stony: boolean) {
  const half = far ? laid.far : laid.near; const [keep, dark] = [bytes(half.keep), bytes(half.dark)]; let [face, spot] = [0, 0]; const tone = (from: Uint8Array, i: number) => Math.round((.25 + .75 * ((from[i >> 1] >> ((i & 1) * 4)) & 15) / 15) * 255);
  const heaps = new Map<string, Rows>(); const heap = into(heaps);
  const [v, turn, move, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < laid.at.length; i += 11) {
    const [which, x, y, z, qx, qy, qz, qw, sx, sy, sz] = laid.at.slice(i, i + 11); const shape = parts[`${laid.kinds[which]}${far ? '~far' : ''}|${paint}`]; const { position, normal, uv } = shape.attributes; const index = shape.index!; const rows = heap(x / 1000, z / 1000);
    move.set(x, y, z).divideScalar(1000); turn.set(qx, qy, qz, qw).normalize(); size.set(sx, sy, sz).divideScalar(100); const flip = sx * sy * sz < 0; const named = new Int32Array(position.count).fill(-1); const tris: number[] = [];
    for (let f = 0; f < index.count / 3; f += 1, face += 1) if (keep[face >> 3] >> (face & 7) & 1) for (let k = 0; k < 3; k += 1) { const id = index.getX(f * 3 + (flip && k ? 3 - k : k)); named[id] = 1; tris.push(id); }
    for (let id = 0; id < named.length; id += 1) if (named[id] > 0) {
      named[id] = rows.p.length / 3; v.fromBufferAttribute(position, id).multiply(size).applyQuaternion(turn).add(move); rows.p.push(v.x, v.y, v.z); v.fromBufferAttribute(normal, id).divide(size).applyQuaternion(turn).normalize(); rows.n.push(v.x, v.y, v.z, 0); rows.u.push(uv.getX(id), uv.getY(id)); const c = tone(dark, spot); spot += 1; rows.c.push(c, c, c, 255);
    }
    for (const id of tris) rows.t.push(named[id]);
  }
  if (half.soil) { /* 山芯：蓝是零，料子里画成土和草 */
    const { p, t } = half.soil; const shade = bytes(half.soil.dark); const whole = new THREE.BufferGeometry(); whole.setAttribute('position', new THREE.Float32BufferAttribute(p.map((n) => n / 100), 3)); whole.setIndex(t); whole.computeVertexNormals(); const [P, N] = [whole.attributes.position, whole.attributes.normal];
    const names = new Map<Rows, Map<number, number>>(); for (let f = 0; f < t.length; f += 3) { const rows = heap(P.getX(t[f]), P.getZ(t[f])); if (!names.has(rows)) names.set(rows, new Map()); const mine = names.get(rows)!;
      for (let k = 0; k < 3; k += 1) { const id = t[f + k]; if (!mine.has(id)) { mine.set(id, rows.p.length / 3); rows.p.push(P.getX(id), P.getY(id), P.getZ(id)); rows.n.push(N.getX(id), N.getY(id), N.getZ(id), 0); rows.u.push(.5, .5); const c = tone(shade, id); rows.c.push(c, stony && N.getY(id) < .6 ? 0 : c, 0, 255); } rows.t.push(mine.get(id)!); } }
  }
  return heaps;
}
const into = (heaps: Map<string, Rows>) => (x: number, z: number) => { const key = `${Math.floor(x / CUT)},${Math.floor(z / CUT)}`; if (!heaps.has(key)) heaps.set(key, { p: [], n: [], u: [], c: [], t: [] }); return heaps.get(key)!; };
/** 最远一档是整座山抹成的一张皮，照同样的格子切开。 */
function split(shape: THREE.BufferGeometry) {
  const heaps = new Map<string, Rows>(); const heap = into(heaps); const { position: p, normal: n, uv: u, color: c } = shape.attributes; const index = shape.index!;
  for (let f = 0; f < index.count; f += 3) { const id = [0, 1, 2].map((k) => index.getX(f + k)); const rows = heap((p.getX(id[0]) + p.getX(id[1]) + p.getX(id[2])) / 3, (p.getZ(id[0]) + p.getZ(id[1]) + p.getZ(id[2])) / 3); for (const i of id) { rows.t.push(rows.p.length / 3); rows.p.push(p.getX(i), p.getY(i), p.getZ(i)); rows.n.push(n.getX(i), n.getY(i), n.getZ(i), 0); rows.u.push(u.getX(i), u.getY(i)); rows.c.push(...[c.getX(i), c.getY(i), c.getZ(i)].map((v) => Math.round(v * 255)), 255); } }
  return heaps;
}
const built = new WeakMap<Laid, Heap[]>();
/** 一座叠山拼好的几段；头一回要用时才拼，拼好的留着。parts、piles 是几份零件库并起来的（石头和摆法可以不在一个文件里）。 */
export function heapsIn({ parts, extra }: Kit, name: string): Heap[] {
  const laid = (extra.piles as Record<string, Laid> | undefined)?.[name]; if (!laid) return []; const kept = built.get(laid); if (kept) return kept;
  const whole = Object.keys(parts).find((full) => full.startsWith(`${name}~shell|`)); const paint = whole?.split('|')[1] ?? ''; /* 单块石头那份没下载到 */ if (!whole || laid.kinds.some((kind) => !parts[`${kind}|${paint}`])) return []; const all = [lay(parts, paint, laid, false, STONY.has(name)), lay(parts, paint, laid, true, STONY.has(name)), split(parts[whole])];
  const heaps = [...new Set(all.flatMap((one) => [...one.keys()]))].map((key): Heap => {
    const [lo, hi] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]; all.forEach((one) => one.get(key)?.p.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); })); const at = lo.map((v, i) => (v + hi[i]) / 2) as Heap['at'];
    return { at, paint, levels: all.map((one) => { const rows = one.get(key); return rows?.t.length ? shaped(rows, at) : null; }) };
  });
  built.set(laid, heaps); return heaps;
}
/** 立一座叠山：每段一套近、中、远，草只长在近的两档。 */
export function setHeaps(heaps: Heap[], to: THREE.Object3D, skin: THREE.Material, { small, grassy, k = 1 }: { small: boolean; grassy: boolean; k?: number }) {
  heaps.forEach(({ at, levels }, n) => {
    const lod = new THREE.LOD(); lod.position.set(...at); lod.name = 'heap'; const grass = grassy && levels[0] ? stoneGrass(levels[0], small ? 24 : 64, n + 3, -at[1]) : null;
    levels.forEach((shape, i) => { const one = new THREE.Group(); if (shape) { const mesh = new THREE.Mesh(shape, skin); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.own = true; one.add(mesh); } if (grass && i < 2) { const mesh = i ? new THREE.Mesh(grass.geometry, grass.material) : grass; mesh.receiveShadow = true; mesh.name = 'rock-grass'; mesh.userData.own = true; one.add(mesh); } lod.addLevel(one, [0, small ? 9 : 15, small ? 26 : 44][i] * k, .06); });
    to.add(lod);
  });
}
/** 石缝里、台面上、山脚边长的草：照石头的样子撒，土多的地方多，石面上只在挨着暗处的平台长几丛。贴图用全城那张草叶，没有另外下载；草叶还没到就返回 null。ground 是地面在这份几何体里多高。同一块石头每次长得一样。 */
export function stoneGrass(shape: THREE.BufferGeometry, count = 90, seed = 7, ground = 0) {
  const leaf = leafNow(); if (!leaf) return null; let roll = seed * 7919 + 1; const luck = () => { roll = (roll * 16807) % 2147483647; return (roll - 1) / 2147483646; };
  const at = shape.attributes.position, colour = shape.attributes.color, index = shape.index; const faces = (index ? index.count : at.count) / 3; const pick = (i: number, k: number) => (index ? index.getX(i * 3 + k) : i * 3 + k);
  const [a, b, c, n, p] = Array.from({ length: 5 }, () => new THREE.Vector3()); const sums: number[] = []; let whole = 0; const kinds: number[] = [];
  for (let i = 0; i < faces; i += 1) {
    const [x, y, z] = [pick(i, 0), pick(i, 1), pick(i, 2)]; a.fromBufferAttribute(at, x); b.fromBufferAttribute(at, y); c.fromBufferAttribute(at, z); n.copy(b).sub(a).cross(p.copy(c).sub(a)); const area = n.length() / 2; const up = area > 1e-9 ? n.y / (area * 2) : 0;
    const dark = colour ? colour.getX(x) : 1; const soil = colour ? 1 - colour.getZ(x) / Math.max(.05, dark) > .5 : false; const low = Math.min(a.y, b.y, c.y) < ground + .06 && Math.max(a.y, b.y, c.y) > ground - .04;
    const kind = low ? 2 : soil ? 1 : 0; const much = low ? 1.6 : soil ? (up > .15 ? 2.2 : .5) : up > .93 && dark < .82 ? .3 : 0; whole += area * much; sums.push(whole); kinds.push(kind);
  }
  if (!whole) return null; const spots: number[] = [], uvs: number[] = [], normals: number[] = [], order: number[] = [];
  const [x0, y0, x1, y1, wide, high] = leaf.cells.cao1;
  for (let i = 0; i < count; i += 1) {
    const want = luck() * whole; let lo = 0, hi = faces - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (sums[mid] < want) lo = mid + 1; else hi = mid; }
    let [u, v] = [luck(), luck()]; if (u + v > 1) [u, v] = [1 - u, 1 - v]; a.fromBufferAttribute(at, pick(lo, 0)); b.fromBufferAttribute(at, pick(lo, 1)); c.fromBufferAttribute(at, pick(lo, 2)); p.copy(a).addScaledVector(b.sub(a), u).addScaledVector(c.sub(a), v);
    const foot = kinds[lo] === 2; if (foot) p.y = ground; const size = (foot ? .55 : .32) + luck() * .4; const turn = luck() * 6.283; const drop = Math.floor(luck() ** 1.6 * 4) * .125;
    for (let k = 0; k < 2; k += 1) { const t = turn + k * 1.57; const [cs, sn] = [Math.cos(t) * wide * size, Math.sin(t) * wide * size]; const base = spots.length / 3;
      for (const [e, h] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { spots.push(p.x + cs * e - sn * h * .12, p.y - .02 + h * high * size, p.z + sn * e + cs * h * .12); normals.push(0, 1, 0); uvs.push(e < 0 ? x0 : x1, (h ? y1 : y0) - drop); } order.push(base, base + 1, base + 2, base, base + 2, base + 3); }
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geometry.setIndex(order);
  grassPaint ??= coat(new THREE.MeshLambertMaterial({ map: leaf.map, alphaTest: .34, side: THREE.DoubleSide }), 'turf-rock', { pixel: DULL, paint: [['#include <color_fragment>', 'diffuseColor.rgb = dull(diffuseColor.rgb) * vec3(.88, .98, .62);'], ['#include <normal_fragment_begin>', 'float deep = .75; float blend = 1.0; vec3 nw = vec3(0.0, 1.0, 0.0);'], ['#include <normal_fragment_maps>', ''], ...lightSwaps('.55')] });
  const mesh = new THREE.Mesh(geometry, grassPaint); mesh.receiveShadow = true; mesh.name = 'rock-grass'; return mesh;
}
let grassPaint: THREE.MeshLambertMaterial | null = null;
