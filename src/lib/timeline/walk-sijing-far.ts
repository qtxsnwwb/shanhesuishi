/** 四十景里远处的房子、院墙、石头按片并起来画：一片六七十米，同一种料子并成一整块。
 *  和 walk-far.ts 的 herdMarks 一个道理，多管了成批画的院墙、游廊、石头，片也小些。
 *  走近了照旧一座座画，近处的样子不变；只有整片都远到该用粗模型了，才换成并好的这一块。
 *  位置都不动的东西，矩阵算一次就不再每帧重算。 */
import * as THREE from 'three';

type Bit = { shape: THREE.BufferGeometry; at: THREE.Matrix4 };
type Patch = { group: THREE.Group; lods: THREE.LOD[]; spots: Array<[x: number, z: number]>; reach: number };

/** 把一堆零件摆到位、接成一块。颜色、朝向的存法和零件库一样（一个字节一格）。 */
export function join(bits: Bit[]): THREE.BufferGeometry {
  const n = bits.reduce((sum, { shape }) => sum + shape.attributes.position.count, 0); const m = bits.reduce((sum, { shape }) => sum + (shape.index?.count ?? shape.attributes.position.count), 0); const hued = bits.some(({ shape }) => shape.attributes.color);
  const position = new Float32Array(n * 3); const normal = new Int8Array(n * 4); const uv = new Float32Array(n * 2); const color = hued ? new Uint8Array(n * 4).fill(255) : null; const index = n < 65536 ? new Uint16Array(m) : new Uint32Array(m);
  let [v, k] = [0, 0]; const spot = new THREE.Vector3(); const turn = new THREE.Matrix3();
  bits.forEach(({ shape, at }) => {
    const { position: p, normal: q, uv: t, color: c } = shape.attributes; turn.getNormalMatrix(at);
    for (let i = 0; i < p.count; i += 1) {
      const d = v + i; spot.fromBufferAttribute(p, i).applyMatrix4(at).toArray(position, d * 3); spot.fromBufferAttribute(q, i).applyMatrix3(turn).normalize(); normal[d * 4] = Math.round(spot.x * 127); normal[d * 4 + 1] = Math.round(spot.y * 127); normal[d * 4 + 2] = Math.round(spot.z * 127);
      if (t) { uv[d * 2] = t.getX(i); uv[d * 2 + 1] = t.getY(i); } if (color && c) { color[d * 4] = Math.round(c.getX(i) * 255); color[d * 4 + 1] = Math.round(c.getY(i) * 255); color[d * 4 + 2] = Math.round(c.getZ(i) * 255); }
    }
    const flip = at.determinant() < 0; const count = shape.index?.count ?? p.count; const id = (i: number) => (shape.index ? shape.index.getX(i) : i) + v;
    for (let i = 0; i < count; i += 3) { index[k + i] = id(i); index[k + i + 1] = id(i + (flip ? 2 : 1)); index[k + i + 2] = id(i + (flip ? 1 : 2)); }
    v += p.count; k += count;
  });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(position, 3)); out.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (color) out.setAttribute('color', new THREE.BufferAttribute(color, 4, true)); out.setIndex(new THREE.BufferAttribute(index, 1)); return out;
}

/** 把 group 里分远近两档、不会动的都收进来。plain：成批画的料子换回单件用的那份；没有对上的不并。 */
export function gather(group: THREE.Group, plain: Map<THREE.Material, THREE.Material>, size = 64) {
  group.updateMatrixWorld(true); const lods = group.children.filter((item): item is THREE.LOD => item instanceof THREE.LOD); lods.forEach((lod) => { lod.updateMatrixWorld = () => {}; });
  const cells = new Map<string, THREE.LOD[]>(); lods.filter(({ levels }) => levels.length === 2).forEach((lod) => { const far = lod.levels[1].distance; const wide = Math.max(size, far); const key = `${far}|${Math.floor(lod.position.x / wide)},${Math.floor(lod.position.z / wide)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key)!.push(lod); });
  const made: THREE.BufferGeometry[] = []; const patches: Patch[] = []; const each = new THREE.Matrix4();
  cells.forEach((list) => {
    const sorts = new Map<THREE.Material, Bit[]>(); const taken: THREE.LOD[] = [];
    list.forEach((lod) => {
      const meshes = lod.levels[1].object.children as THREE.Mesh[]; const paints = meshes.map((mesh) => { const paint = mesh.material as THREE.Material; return mesh instanceof THREE.InstancedMesh ? plain.get(paint) : paint; }); if (paints.some((paint) => !paint)) return; taken.push(lod);
      meshes.forEach((mesh, i) => { const paint = paints[i]!; if (!sorts.has(paint)) sorts.set(paint, []); const bits = sorts.get(paint)!; if (!(mesh instanceof THREE.InstancedMesh)) bits.push({ shape: mesh.geometry, at: mesh.matrixWorld }); else for (let k = 0; k < mesh.count; k += 1) { mesh.getMatrixAt(k, each); bits.push({ shape: mesh.geometry, at: mesh.matrixWorld.clone().multiply(each) }); } });
    });
    if (taken.length < 2) return; const one = new THREE.Group(); one.name = '远处一片';
    sorts.forEach((bits, paint) => { const shape = join(bits); shape.computeBoundingSphere(); made.push(shape); const mesh = new THREE.Mesh(shape, paint); mesh.castShadow = mesh.receiveShadow = true; one.add(mesh); });
    one.visible = false; group.add(one); one.updateMatrixWorld(true); one.updateMatrixWorld = () => {}; patches.push({ group: one, lods: taken, spots: taken.map(({ position }) => [position.x, position.z]), reach: taken[0].levels[1].distance * 1.08 });
  });
  return {
    /** 站在 (x, z)：哪几片用并好的，哪几片一座座画。 */
    choose: (x: number, z: number) => patches.forEach((patch) => { const far = patch.spots.every(([a, b]) => Math.hypot(a - x, b - z) > patch.reach); if (patch.group.visible === far) return; patch.group.visible = far; patch.lods.forEach((lod) => { lod.visible = !far; }); }),
    size: () => ({ patches: patches.length, points: made.reduce((sum, { attributes }) => sum + attributes.position.count, 0) }),
    dispose: () => made.forEach((shape) => shape.dispose()),
  };
}
