/** 登高看全城时，远处一块一块地换成省面的样子：树叶抽稀、每片放大，树干只留主干；屋面去掉朝下、从高处看不见的面。
 *  只有能登高的城才用；站在平地上一切照旧。 */
import * as THREE from 'three';

/** 离眼睛多远就换（米）；树先换，屋面后换。 */
const TREE = 150; const ROOF = 110;
const LEAF = /\|(leaf|strand|needle)\|/; const BARK = /^p-(broad|willow|pine|cypress|mulberry|bush).*\|bark\|/; const SHELL = /^(cap|house-|gate-|shop-|low|wing-|hall-)/;
/** 登高时太远就不画的：地里的庄稼叶、摊子上的布棚。 */
const DROP: Array<[RegExp, number]> = [[/^p-acre.*\|(blade|strand|leaf)\|/, 240], [/^tuft\|/, 240], [/^wares-/, 130], [/^word-/, 200], [/^p-booth/, 330], [/^p-(wine-flag|hut)/, 420]];

type Tri = [number, number, number];
const trisOf = (shape: THREE.BufferGeometry) => { const { index, attributes } = shape; const n = (index ? index.count : attributes.position.count) / 3; const at = (i: number) => (index ? index.getX(i) : i); return Array.from({ length: n }, (_, i): Tri => [at(i * 3), at(i * 3 + 1), at(i * 3 + 2)]); };
/** 按挑中的三角重做一份；move 可以把点挪一挪。 */
function rebuild(shape: THREE.BufferGeometry, tris: Tri[], move?: (corner: THREE.Vector3, tri: number) => void) {
  const made = new THREE.BufferGeometry(); const p = new THREE.Vector3();
  Object.entries(shape.attributes).forEach(([name, value]) => { const size = value.itemSize; const list = new Float32Array(tris.length * 3 * size); tris.forEach((tri, t) => tri.forEach((v, c) => { const o = (t * 3 + c) * size; if (name === 'position' && move) { p.fromBufferAttribute(value as THREE.BufferAttribute, v); move(p, t); p.toArray(list, o); } else for (let k = 0; k < size; k += 1) list[o + k] = value.getComponent(v, k); })); made.setAttribute(name, new THREE.BufferAttribute(list, size)); });
  return made;
}
/** 连在一起的面算一片：一张叶片、一根枝。点按位置认，贴图接缝不算断开。 */
function islands(shape: THREE.BufferGeometry, tris: Tri[]) {
  const spots = new Map<string, number>(); const { position } = shape.attributes; const name = (v: number) => { const key = [0, 1, 2].map((k) => Math.round(position.getComponent(v, k) * 1e3)).join(); if (!spots.has(key)) spots.set(key, spots.size); return spots.get(key)!; };
  const up: number[] = []; const root = (i: number): number => { while (up[i] !== undefined && up[i] !== i) i = up[i]; return i; }; tris.forEach((tri) => { const [a, b, c] = tri.map((v) => root(name(v))); up[b] = a; up[root(c)] = a; });
  const heap = new Map<number, number[]>(); tris.forEach((tri, i) => { const key = root(name(tri[0])); if (!heap.has(key)) heap.set(key, []); heap.get(key)!.push(i); }); return [...heap.values()];
}
const areaOf = (() => { const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; return (shape: THREE.BufferGeometry, tri: Tri) => { const at = shape.attributes.position as THREE.BufferAttribute; a.fromBufferAttribute(at, tri[0]); b.fromBufferAttribute(at, tri[1]).sub(a); c.fromBufferAttribute(at, tri[2]).sub(a); b.cross(c); return { area: b.length() / 2, down: b.y < -.2 * b.length(), up: b.y > .2 * b.length() }; }; })();

/** 叶子：四片留一片，留下的放大到盖得住差不多大的地方。 */
function thinLeaves(shape: THREE.BufferGeometry) {
  const tris = trisOf(shape); const parts = islands(shape, tris); if (parts.length < 8) return null; const kept = parts.filter((_, i) => i % 4 === 1); const list: Tri[] = []; const mids: THREE.Vector3[] = []; const v = new THREE.Vector3();
  kept.forEach((part) => { const mid = new THREE.Vector3(); part.forEach((t) => tris[t].forEach((i) => mid.add(v.fromBufferAttribute(shape.attributes.position as THREE.BufferAttribute, i)))); mid.divideScalar(part.length * 3); part.forEach((t) => { list.push(tris[t]); mids.push(mid); }); });
  return rebuild(shape, list, (corner, t) => corner.sub(mids[t]).multiplyScalar(1.75).add(mids[t]));
}
/** 树干：只留最大的一根。 */
function trunkOnly(shape: THREE.BufferGeometry) { const tris = trisOf(shape); const parts = islands(shape, tris); if (parts.length < 2) return null; const size = (part: number[]) => part.reduce((sum, t) => sum + areaOf(shape, tris[t]).area, 0); const best = parts.reduce((p, q) => (size(q) > size(p) ? q : p)); return rebuild(shape, best.map((t) => tris[t])); }
/** 朝下的面从高处看不见；瓦面（tiles）连檐口、山面那一道窄边也省掉。 */
function topOnly(shape: THREE.BufferGeometry, tiles: boolean) { const tris = trisOf(shape); const kept = tris.filter((tri) => { const { area, down, up } = areaOf(shape, tri); return area > 1e-6 && (tiles ? up : !down); }); return kept.length < tris.length * .85 ? rebuild(shape, kept) : null; }

export type Fade = { mesh: THREE.InstancedMesh; until: number; /** 登高时离多远换成 lean；没有 lean 就是不画。 */ swap?: number; lean?: THREE.InstancedMesh; /** 省面样子也只画到这么远（树干远了藏在树冠里）。 */ end?: number };
/** 一座城用一份：同一种形状只简化一次。own 收着新做的形状，离开时一起扔。 */
export function makeLean(own: THREE.BufferGeometry[]) {
  const done = new Map<THREE.BufferGeometry, THREE.BufferGeometry | null>();
  const slim = (name: string, shape: THREE.BufferGeometry) => { if (!done.has(shape)) { const made = LEAF.test(name) ? thinLeaves(shape) : BARK.test(name) ? trunkOnly(shape) : topOnly(shape, /\|(tile|gold)\|/.test(name)); if (made) own.push(made); done.set(shape, made); } return done.get(shape)!; };
  return (group: THREE.Group, fades: Fade[]) => {
    [...group.children].forEach((mesh) => {
      if (!(mesh instanceof THREE.InstancedMesh)) return; const { name } = mesh; let fade = fades.find((one) => one.mesh === mesh); const add = () => { if (!fade) { fade = { mesh, until: 1e9 }; fades.push(fade); } return fade; };
      const drop = DROP.find(([rule]) => rule.test(name)); if (drop) { add().swap = drop[1]; return; }
      const tree = LEAF.test(name) || BARK.test(name); if (!tree && !SHELL.test(name)) return; const shape = slim(name, mesh.geometry); if (!shape) return;
      const lean = new THREE.InstancedMesh(shape, mesh.material, 0); lean.instanceMatrix = mesh.instanceMatrix; lean.instanceColor = mesh.instanceColor; lean.count = mesh.count; lean.boundingSphere = mesh.boundingSphere; lean.name = `lean-${name}`; lean.visible = false; lean.castShadow = false; lean.receiveShadow = true; group.add(lean); lean.updateMatrixWorld(true); Object.assign(add(), { swap: tree ? TREE : ROOF, lean, ...(BARK.test(name) ? { end: 340 } : {}) });
    });
  };
}
/** 每次重算哪些该画时用。high：正站在高处看远。 */
export function showFade(one: Fade, gap: number, high: boolean) {
  const until = high ? Math.min(one.until * .72, 1e9) : one.until; const far = high && one.swap !== undefined && gap >= one.swap;
  one.mesh.visible = gap < until && !far; if (one.lean) one.lean.visible = far && gap < Math.min(until, one.end ?? 1e9);
}
