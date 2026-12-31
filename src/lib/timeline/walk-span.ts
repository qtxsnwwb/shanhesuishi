/** 焊死的大件（墙、殿、街面、屋身）全城合起来画：原来一格一种料子一批，长安、洛阳站在高处或街口，光这一样就三四百批。
 *  城搭完以后，同一种料子的接成一整块，各格记着自己是哪一段；画的时候看得见哪几段就只画哪几段，一次交代完。
 *  三角一个不多一个不少，顶点原样搬，画面不变。照样整格跳过镜头外、雾外头的。 */
import * as THREE from 'three';

/** 一段：第几个角起、多少个角，占多大地方；home 是它原来那一格，那一格不该画的时候这段也不画。 */
type Span = { from: number; count: number; ball: THREE.Sphere; home: THREE.Object3D; gap: number };
/** 一整块的各段。pick 挑出这台相机看得见的，近的在前（被挡住的点就不用算颜色了）。 */
export class Spans {
  readonly from: Int32Array; readonly count: Int32Array; n = 0; private x = 1e9; private z = 1e9;
  constructor(private list: Span[], private wide: number) { this.from = new Int32Array(list.length); this.count = new Int32Array(list.length); }
  /** x 给 null 是画影子：不用管先后。 */
  pick(frustum: THREE.Frustum, x: number | null, z: number) {
    if (x !== null && Math.hypot(x - this.x, z - this.z) > 6) { this.x = x; this.z = z; for (const one of this.list) one.gap = Math.hypot(one.ball.center.x - x, one.ball.center.z - z) - one.ball.radius; this.list.sort((a, b) => a.gap - b.gap); }
    this.n = 0; for (const { from, count, ball, home } of this.list) { if (!home.visible || !frustum.intersectsSphere(ball)) continue; this.from[this.n] = from * this.wide; this.count[this.n] = count; this.n += 1; } return this.n;
  }
}

/** 一整块最多多少个点：再大，接起来那一下和送进显卡那一下会顿。 */
const MOST = 100_000;
type Bit = { mesh: THREE.Mesh; home: THREE.Object3D };
const kindOf = ({ attributes, index }: THREE.BufferGeometry) => `${Object.entries(attributes).map(([name, value]) => `${name}${value.itemSize}${(value as THREE.BufferAttribute).array.constructor.name}${value.normalized}`).sort().join()}|${Boolean(index)}`;
/** 只认搭城时焊好的：直接挂在一格底下、位置就是原地、一种料子、不透明。 */
const plain = (one: THREE.Object3D): one is THREE.Mesh => { if (!(one instanceof THREE.Mesh) || one instanceof THREE.InstancedMesh || !one.userData.own || Array.isArray(one.material) || one.children.length || one.renderOrder || !one.visible || !one.frustumCulled || one.customDepthMaterial) return false; const paint = one.material as THREE.Material; const shape = one.geometry as THREE.BufferGeometry; return !paint.transparent && Boolean(shape.index) && !shape.groups.length && !shape.morphAttributes.position && one.matrixWorld.equals(SAME); };
const SAME = new THREE.Matrix4();

/** 接一整块。每做一小截歇一下（yield），让外头看看这一步用了几毫秒，够了就下回接着做。 */
function* weld(bits: Bit[]): Generator<undefined, THREE.Mesh> {
  const shapes = bits.map(({ mesh }) => mesh.geometry as THREE.BufferGeometry); const n = shapes.reduce((sum, { attributes }) => sum + attributes.position.count, 0); const m = shapes.reduce((sum, { index }) => sum + index!.count, 0); const out = new THREE.BufferGeometry();
  for (const name of Object.keys(shapes[0].attributes)) { const like = shapes[0].attributes[name] as THREE.BufferAttribute; const all = new (like.array.constructor as new (size: number) => THREE.TypedArray)(n * like.itemSize); yield; let at = 0; for (const { attributes } of shapes) { const { array } = attributes[name] as THREE.BufferAttribute; all.set(array as unknown as ArrayLike<number>, at); at += array.length; yield; } out.setAttribute(name, new THREE.BufferAttribute(all, like.itemSize, like.normalized)); }
  const index = n < 65536 ? new Uint16Array(m) : new Uint32Array(m); const list: Span[] = []; let [v, k] = [0, 0];
  for (const [i, { home }] of bits.entries()) { const shape = shapes[i]; const { array } = shape.index!; for (let q = 0; q < array.length; q += 1) index[k + q] = array[q] + v; if (!shape.boundingSphere) shape.computeBoundingSphere(); list.push({ from: k, count: array.length, ball: shape.boundingSphere!.clone(), home, gap: 0 }); v += shape.attributes.position.count; k += array.length; yield; }
  out.setIndex(new THREE.BufferAttribute(index, 1)); out.computeBoundingSphere(); const { mesh: like } = bits[0]; const mesh = new THREE.Mesh(out, like.material); mesh.name = '合片'; mesh.castShadow = like.castShadow; mesh.receiveShadow = like.receiveShadow; mesh.userData.own = true; mesh.userData.spans = new Spans(list, index.BYTES_PER_ELEMENT); return mesh;
}
/** 整座城搭完以后叫：回来的 step 每叫一次做一点（几毫秒），全接完了返回 false。先把各件多大量好（一座城几百万个点，一口气量要顿一下），再分堆，再一块块接。 */
export function gatherSpans(group: THREE.Group) {
  const heaps = new Map<string, Bit[]>(); const raw: Array<{ shape: THREE.BufferGeometry }> = []; let jobs: Bit[][] | null = null; let now: { bits: Bit[]; work: ReturnType<typeof weld> } | null = null;
  const homes = [...group.children]; const sortOut = (home: THREE.Object3D) => { if (home.type !== 'Group' || home.name || !home.matrixWorld.equals(SAME)) return; home.children.forEach((mesh) => { if (!plain(mesh)) return; const shape = mesh.geometry as THREE.BufferGeometry; const key = `${(mesh.material as THREE.Material).uuid}|${mesh.castShadow}${mesh.receiveShadow}|${kindOf(shape)}`; if (!heaps.has(key)) heaps.set(key, []); heaps.get(key)!.push({ mesh, home }); if (!shape.boundingSphere) raw.push({ shape }); }); };
  const sort = () => { const out: Bit[][] = []; heaps.forEach((bits) => {
    const seat = new Map(bits.map((bit) => { const { x, z } = (bit.mesh.geometry as THREE.BufferGeometry).boundingSphere!.center; return [bit, Math.floor(x / 500) * 1e4 + Math.floor(z / 500)]; })); bits.sort((a, b) => seat.get(a)! - seat.get(b)!); /* 挨着的放一块，段挤在一起，显卡读起来顺 */
    let some: Bit[] = []; let n = 0; const push = () => { if (some.length > 1) out.push(some); some = []; n = 0; }; bits.forEach((bit) => { const more = (bit.mesh.geometry as THREE.BufferGeometry).attributes.position.count; if (n && n + more > MOST) push(); some.push(bit); n += more; }); push(); }); return out; };
  return () => {
    const until = performance.now() + 4; while (homes.length) { sortOut(homes.pop()!); if (performance.now() > until) return true; } while (raw.length) { raw.pop()!.shape.computeBoundingSphere(); if (performance.now() > until) return true; } if (!jobs) { jobs = sort(); return jobs.length > 0; }
    if (!now) { const bits = jobs.pop(); if (!bits) return false; now = { bits, work: weld(bits) }; }
    for (;;) { const got = now.work.next(); if (!got.done) { if (performance.now() > until) return true; continue; } const whole = got.value; group.add(whole); whole.updateMatrixWorld(true); now.bits.forEach(({ mesh }) => { mesh.removeFromParent(); (mesh.geometry as THREE.BufferGeometry).dispose(); }); now = null; return jobs.length > 0; }
  };
}
