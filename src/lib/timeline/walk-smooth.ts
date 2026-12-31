/** 走动提速：站着时隔几帧才画一次，一走起来帧帧都要画，处理器大半花在「一批一批交代给显卡」上。这里不改画面，只省白费的工夫：
 *  一、料子没换的连续几批走近路（quicken）；二、成批的小件各配一个外壳（sole）；三、不会动的东西不再每帧重算位置（still）；
 *  四、远处的院子并成更大的片（flock），晚下载的也并；五、铺在地上的小路、院子地、土山按料子并起来（lump）；六、整个在雾外头的不画（mist）；
 *  七、按格子搭的城，搭完以后焊死的大件全城合起来画（walk-span.ts），由 calm 管。 */
import * as THREE from 'three';
import { inOrder } from './walk-order';
import { plainOf } from './walk-parts';
import { NOTHING as NO_RIVER } from './walk-river';
import { BLANK } from './walk-shade';
import { makePools } from './walk-pool';
import { gather } from './walk-sijing-far';
import { gatherSpans, type Spans } from './walk-span';
import { NOTHING as NO_MIRROR } from './walk-water';
import type { WalkWorld } from './walk-world';

/** 上一批是怎么画的。vao 是三维库自己以为正绑着的那份顶点读法。 */
type Last = { frame: number; camera: THREE.Camera; scene: THREE.Object3D; material: THREE.Material; version: number; many: boolean; dyed: boolean; hue: number; tangent: boolean; shaded: boolean; flipped: boolean; program: Program; vao: WebGLVertexArrayObject | null };
type Program = { getUniforms: () => { setValue: (gl: WebGL2RenderingContext, name: string, value: unknown) => void } };
/** 一个形状配一套着色程序，顶点怎么读已经记在哪一份里。 */
type Kept = { program: Program; vao: WebGLVertexArrayObject; index: THREE.BufferAttribute; attributes: object; matrix: unknown; color: unknown };
/** 行人、草、荷叶的位置改了，三维库是在显卡里原来那份上改；隔几帧才改一回的，有的显卡（量的是英特尔集成的）会在两三帧后停下来搬家，一顿一两百毫秒。
 *  换成整份重交，而且说是「不再改」的（说「常改」它过几帧还要搬，十处量过，更顿），一步到位。三维库没写只改哪一段时，送来的总是整份，换了写法结果一样。 */
export function afresh(gl: WebGL2RenderingContext) {
  const patch = gl.bufferSubData.bind(gl) as (...all: unknown[]) => void;
  gl.bufferSubData = ((target: number, from: number, data: ArrayBufferView, ...rest: unknown[]) => { if (from === 0 && !rest.length && ArrayBuffer.isView(data) && (target === gl.ARRAY_BUFFER || target === gl.ELEMENT_ARRAY_BUFFER)) gl.bufferData(target, data, gl.STATIC_DRAW); else patch(target, from, data, ...rest); }) as typeof gl.bufferSubData;
}
/** 三维库画每一批都要把料子、灯光、着色程序从头核对一遍，慢的处理器上一批二十微秒，一千批就超了一帧。
 *  场景本来就按料子排好了队，前后两批多半只是形状和位置不同：核对过一次，后面的只换形状、换位置就画。
 *  拿不准的（半透明、带骨架、自己写的着色程序、影子图）一律照原来的走。画出来一模一样，数批次的 info 也照记。 */
export function quicken(renderer: THREE.WebGLRenderer) {
  afresh(renderer.getContext() as WebGL2RenderingContext);
  renderer.setOpaqueSort(inOrder as Parameters<THREE.WebGLRenderer['setOpaqueSort']>[0]);
  const gl = renderer.getContext() as WebGL2RenderingContext; const real = renderer.renderBufferDirect; const { properties, info } = renderer as unknown as { properties: { get: (of: unknown) => { currentProgram?: Program; uniforms?: Record<string, { value: unknown }> } }; info: THREE.WebGLInfo & { update: (count: number, mode: number, instances: number) => void } };
  const shelf = new WeakMap<THREE.BufferGeometry, Kept[]>(); const forget = ({ target }: { target: THREE.BufferGeometry }) => { shelf.delete(target); target.removeEventListener('dispose', forget); };
  /** 画过的形状和料子，关门时放手用；半路扔掉的就划掉。 */ const met = new Set<THREE.BufferGeometry | THREE.Material>(); const part = ({ target }: { target: THREE.BufferGeometry | THREE.Material }) => { met.delete(target); (target as THREE.Material).removeEventListener('dispose', part as never); }; const meet = (one: THREE.BufferGeometry | THREE.Material) => { if (met.has(one)) return; met.add(one); (one as THREE.Material).addEventListener('dispose', part as never); };
  let last: Last | null = null; /** 走了近路，绑着的已经不是三维库以为的那份。 */ let strayed = false;
  const plain = (material: THREE.Material, object: THREE.Mesh, geometry: THREE.BufferGeometry) => object.isMesh && !(object as THREE.SkinnedMesh).isSkinnedMesh && !(object as unknown as THREE.BatchedMesh).isBatchedMesh && !material.transparent && !(material as THREE.ShaderMaterial).isShaderMaterial && !(material as THREE.MeshBasicMaterial).wireframe && geometry.index !== null && !(geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry && !geometry.morphAttributes.position && !geometry.morphAttributes.normal && !geometry.morphAttributes.color;
  const draw = (camera: THREE.Camera, scene: THREE.Object3D | null, geometry: THREE.BufferGeometry, material: THREE.Material, object: THREE.InstancedMesh, group: { start: number; count: number } | null) => {
    const fit = scene !== null && plain(material, object, geometry); const { color, tangent } = geometry.attributes; const many = Boolean(object.isInstancedMesh); const hue = color ? color.itemSize : 0;
    if (fit && last && last.frame === info.render.frame && last.material === material && last.version === material.version && last.camera === camera && last.scene === scene && last.many === many && last.dyed === Boolean(many && object.instanceColor) && last.hue === hue && last.tangent === Boolean(tangent) && last.shaded === object.receiveShadow && !(many && object.morphTexture) && last.flipped === object.matrixWorld.determinant() < 0) {
      const kept = shelf.get(geometry)?.find((one) => one.program === last!.program); const index = geometry.index!;
      if (kept && kept.index === index && kept.attributes === geometry.attributes && (!many || (kept.matrix === object.instanceMatrix && kept.color === object.instanceColor))) {
        const uniforms = last.program.getUniforms(); uniforms.setValue(gl, 'modelViewMatrix', object.modelViewMatrix); uniforms.setValue(gl, 'normalMatrix', object.normalMatrix); uniforms.setValue(gl, 'modelMatrix', object.matrixWorld);
        const { drawRange } = geometry; const from = Math.max(0, drawRange.start, group ? group.start : 0); const count = Math.min(drawRange.start + drawRange.count, group ? group.start + group.count : Infinity, index.count) - from; if (count <= 0 || (many && !object.count)) return;
        gl.bindVertexArray(kept.vao); strayed = true; const wide = index.array.BYTES_PER_ELEMENT; const type = wide === 4 ? gl.UNSIGNED_INT : wide === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_BYTE;
        if (many) gl.drawElementsInstanced(gl.TRIANGLES, count, type, from * wide, object.count); else gl.drawElements(gl.TRIANGLES, count, type, from * wide); info.update(count, gl.TRIANGLES, many ? object.count : 1); return;
      }
    }
    meet(geometry); meet(material);
    if (strayed) { if (last!.frame === info.render.frame) gl.bindVertexArray(last!.vao); strayed = false; } /* 绑回去，三维库才不会认错；换了一遍画的，它自己从头绑 */
    real.call(renderer, camera, scene as THREE.Scene, geometry, material, object, group as unknown as THREE.Object3D); if (!fit) { last = null; return; }
    const program = properties.get(material).currentProgram!; const vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null; last = { frame: info.render.frame, camera, scene: scene!, material, version: material.version, many, dyed: Boolean(many && object.instanceColor), hue, tangent: Boolean(tangent), shaded: object.receiveShadow, flipped: object.matrixWorld.determinant() < 0, program, vao };
    if (!vao) return; let list = shelf.get(geometry); if (!list) { list = []; shelf.set(geometry, list); geometry.addEventListener('dispose', forget as unknown as Parameters<typeof geometry.addEventListener>[1]); } const now: Kept = { program, vao, index: geometry.index!, attributes: geometry.attributes, matrix: many ? object.instanceMatrix : null, color: many ? object.instanceColor : null }; const at = list.findIndex((one) => one.program === program); if (at < 0) list.push(now); else list[at] = now;
  };
  /** 合起来画的大件（walk-span.ts）：先照常画头一段，顶点读法、料子都交代好了，其余各段一口气跟着画。 */
  const many = gl.getExtension('WEBGL_multi_draw'); const view = new THREE.Frustum(); const both = new THREE.Matrix4(); const seen = { frame: -1, camera: null as THREE.Camera | null };
  renderer.renderBufferDirect = ((camera: THREE.Camera, scene: THREE.Object3D | null, geometry: THREE.BufferGeometry, material: THREE.Material, object: THREE.InstancedMesh, group: { start: number; count: number } | null) => {
    const spans = object.userData.spans as Spans | undefined; if (!spans) { if (object.isInstancedMesh && !object.count) return; /* 全在身后 */ draw(camera, scene, geometry, material, object, group); return; }
    if (seen.frame !== info.render.frame || seen.camera !== camera) { seen.frame = info.render.frame; seen.camera = camera; view.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
    const { elements: at } = camera.matrixWorld; const n = spans.pick(view, scene ? at[12] : null, at[14]); if (!n) return; const { from, count } = spans; const wide = geometry.index!.array.BYTES_PER_ELEMENT; const type = wide === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    geometry.setDrawRange(from[0] / wide, count[0]); draw(camera, scene, geometry, material, object, group); geometry.setDrawRange(0, Infinity); if (n < 2) return;
    let sum = 0; for (let i = 1; i < n; i += 1) sum += count[i]; if (many) many.multiDrawElementsWEBGL(gl.TRIANGLES, count, 1, type, from, 1, n - 1); else for (let i = 1; i < n; i += 1) gl.drawElements(gl.TRIANGLES, count[i], type, from[i]); info.update(sum, gl.TRIANGLES, 1);
  }) as unknown as typeof renderer.renderBufferDirect;
  /** 关门时叫：形状、料子、贴图有几百份是留着下回接着用的，三维库在它们身上挂着「扔掉时告诉我」，不摘掉，这块画布连同整座城就一直被拽着，
   *  进出一回多占一百八十多兆。叫一声扔掉就摘了，东西本身还在，下回进城重新上传。 */
  /** 有的只上传、没画过（一直在镜头外），城要扔之前整个数一遍才不漏。 */ const notice = (root: THREE.Object3D) => root.traverse((node) => { const { geometry, material } = node as THREE.Mesh; if (geometry) meet(geometry); if (material) [material].flat().forEach(meet); });
  return { notice, letGo: () => {
    /* 占位的空贴图全程共用：倒影关着时用过它，关门那一刻却多半换成了真倒影，从料子上数不到，得单列（四十景每进出一回因此多占一百四十兆） */ const sheets = new Set<THREE.Texture>([NO_RIVER, NO_MIRROR, BLANK]); const pick = (value: unknown) => { if (Array.isArray(value)) value.forEach(pick); else if ((value as THREE.Texture | null)?.isTexture) sheets.add(value as THREE.Texture); };
    met.forEach((one) => { if (!(one as THREE.Material).isMaterial) return; Object.values(one).forEach((value) => { if ((value as THREE.Texture | null)?.isTexture) sheets.add(value as THREE.Texture); }); const { uniforms } = properties.get(one); if (uniforms) Object.values(uniforms).forEach(({ value }) => pick(value)); });
    [...met].forEach((one) => one.dispose()); sheets.forEach((one) => one.dispose()); met.clear(); last = null; renderer.renderBufferDirect = real;
  } };
}

/** 几批小件共用一个形状时，three 每画一批都要把顶点怎么读重新交代一遍。给每批套一个自己的外壳：
 *  顶点还是那一份，不多占显存，交代一次就记住了。外壳跟着这一批一起扔，扔的时候不动共用的顶点。 */
function shell(mesh: THREE.InstancedMesh) {
  const from = mesh.geometry as THREE.BufferGeometry; if (!from.boundingSphere) from.computeBoundingSphere(); const to = new THREE.BufferGeometry();
  to.attributes = from.attributes; to.index = from.index; to.groups = from.groups; to.drawRange = from.drawRange; to.morphAttributes = from.morphAttributes; to.boundingSphere = from.boundingSphere; to.boundingBox = from.boundingBox; to.userData = from.userData; to.name = from.name; mesh.geometry = to;
  const drop = () => { mesh.removeEventListener('dispose', drop); to.attributes = {}; to.index = null; to.dispose(); }; mesh.addEventListener('dispose', drop);
}
/** 一个形状头一批用原来的，第二批起套外壳。used 记着哪些形状用过了，分块搭的城前后几回要用同一份。 */
export function sole(group: THREE.Object3D, used: Set<THREE.BufferGeometry>) {
  group.traverse((node) => { if (!(node instanceof THREE.InstancedMesh)) return; if (used.has(node.geometry)) shell(node); else used.add(node.geometry); });
}

/** 分远近两档的院子（LOD）摆好就不动了：位置算一次，往后每帧跳过。只管直接挂在 group 上的，和整组全是 LOD 的（太湖石，进园以后才下载好）。 */
export function still(group: THREE.Group) {
  const done = new WeakSet<THREE.Object3D>(); const fixed = (one: THREE.Object3D) => one instanceof THREE.LOD || (one.children.length > 0 && one.children.every((child) => child instanceof THREE.LOD));
  group.updateMatrixWorld = function (this: THREE.Group, force?: boolean) {
    if (this.matrixAutoUpdate) this.updateMatrix(); if (this.matrixWorldNeedsUpdate || force) { this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; }
    for (const child of this.children) { if (done.has(child)) continue; if (fixed(child)) { child.updateMatrixWorld(true); done.add(child); } else child.updateMatrixWorld(force); }
  };
}

/** 并好的一大片：里头是哪几个小片，占多大地方。 */
type Flock = { whole: THREE.Group; patches: THREE.Object3D[]; box: THREE.Box3 };
/** 大片多宽。离开这么近就还用小片：镜头转开时看不见的小片能整片跳过。 */
const WIDE = 230; const CLOSE = 36;
/** 几块并好的小片再接成一块。形状都是 join 做的，存法一样，整段搬过来就行，不用一个点一个点算。 */
function chain(shapes: THREE.BufferGeometry[]) {
  const n = shapes.reduce((sum, { attributes }) => sum + attributes.position.count, 0); const m = shapes.reduce((sum, { index }) => sum + index!.count, 0); const out = new THREE.BufferGeometry();
  for (const name of Object.keys(shapes[0].attributes)) { const like = shapes[0].attributes[name] as THREE.BufferAttribute; const Kind = like.array.constructor as new (size: number) => THREE.TypedArray; const all = new Kind(n * like.itemSize); let at = 0; shapes.forEach(({ attributes }) => { const { array } = attributes[name] as THREE.BufferAttribute; all.set(array as unknown as ArrayLike<number>, at); at += array.length; }); out.setAttribute(name, new THREE.BufferAttribute(all, like.itemSize, like.normalized)); }
  const index = n < 65536 ? new Uint16Array(m) : new Uint32Array(m); let [v, k] = [0, 0]; shapes.forEach((shape) => { const { array } = shape.index!; for (let i = 0; i < array.length; i += 1) index[k + i] = array[i] + v; v += shape.attributes.position.count; k += array.length; }); out.setIndex(new THREE.BufferAttribute(index, 1)); out.computeBoundingSphere(); return out;
}
/** 把 group 里已经并好的小片（walk-sijing-far.ts 的「远处一片」）按两百多米一格再接成大片。
 *  小片和大片是同一批三角，换来换去画面一个点都不变，只是批次少了。 */
function flock(group: THREE.Group) {
  const cells = new Map<string, Array<{ patch: THREE.Object3D; box: THREE.Box3 }>>(); const made: THREE.BufferGeometry[] = [];
  group.children.filter(({ name }) => name === '远处一片').forEach((patch) => { const box = new THREE.Box3(); patch.children.forEach((one) => { const shape = (one as THREE.Mesh).geometry; if (!shape.boundingBox) shape.computeBoundingBox(); box.union(shape.boundingBox!); }); const key = `${Math.floor((box.min.x + box.max.x) / 2 / WIDE)},${Math.floor((box.min.z + box.max.z) / 2 / WIDE)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key)!.push({ patch, box }); });
  const flocks: Flock[] = []; cells.forEach((list) => {
    if (list.length < 2) return; const sorts = new Map<string, { paint: THREE.Material; shapes: THREE.BufferGeometry[] }>(); list.forEach(({ patch }) => (patch.children as THREE.Mesh[]).forEach((mesh) => { const paint = mesh.material as THREE.Material; const key = `${paint.uuid}|${Boolean(mesh.geometry.attributes.color)}`; if (!sorts.has(key)) sorts.set(key, { paint, shapes: [] }); sorts.get(key)!.shapes.push(mesh.geometry); }));
    const whole = new THREE.Group(); whole.name = '远处一大片'; sorts.forEach(({ paint, shapes }) => { const shape = shapes.length > 1 ? chain(shapes) : shapes[0]; if (shapes.length > 1) made.push(shape); const mesh = new THREE.Mesh(shape, paint); mesh.castShadow = mesh.receiveShadow = true; whole.add(mesh); });
    whole.visible = false; group.add(whole); whole.updateMatrixWorld(true); whole.updateMatrixWorld = () => {}; const box = new THREE.Box3(); list.forEach((one) => box.union(one.box)); flocks.push({ whole, patches: list.map(({ patch }) => patch), box });
  });
  const lone = new Map<THREE.Object3D, THREE.Box3>(); cells.forEach((list) => list.forEach(({ patch, box }) => lone.set(patch, box)));
  const gap = (box: THREE.Box3, x: number, z: number) => Math.hypot(Math.max(0, box.min.x - x, x - box.max.x), Math.max(0, box.min.z - z, z - box.max.z));
  /** 小片自己该画、被这里藏掉的。 */ const hidden = new Set<THREE.Object3D>(); const hide = (patch: THREE.Object3D) => { patch.visible = false; hidden.add(patch); };
  return {
    /** 小片挑之前先叫：把上回藏掉的还原。gather 靠「小片露没露面」认自己换没换过，不还原，走近了一座座的房子就回不来。 */
    back: () => { hidden.forEach((patch) => { patch.visible = true; }); hidden.clear(); },
    /** 小片挑完以后再叫：一格里的小片全都在画、人又不在跟前，就换成一整块；整块都在雾外头的不画。 */
    choose: (x: number, z: number, far: number) => {
      flocks.forEach(({ whole, patches, box }) => { const off = gap(box, x, z); const on = off > CLOSE && patches.every(({ visible }) => visible); whole.visible = on && off < far; if (on) patches.forEach(hide); });
      lone.forEach((box, patch) => { if (patch.visible && gap(box, x, z) > far) hide(patch); });
    },
    dispose: () => made.forEach((shape) => shape.dispose()),
  };
}

/** 土山并多宽一块。 */
const HILLS = 160;
/** 直接铺在 group 上的小路、院子地一块一批，四十景有两百多块，土山又有八十几座。同一种料子的并起来：平铺的面少，整座园子一块；
 *  投影子的（土山）按一百六十米一格，转开镜头、雾外头的还能整块跳过。拿不准的（透明、起了名字、带孩子、成批的）不动。 */
function lump(group: THREE.Group) {
  const heaps = new Map<string, THREE.Mesh[]>(); const made: THREE.BufferGeometry[] = []; const spot = new THREE.Vector3();
  group.children.forEach((one) => { if (!(one instanceof THREE.Mesh) || one instanceof THREE.InstancedMesh || Array.isArray(one.material) || one.children.length || one.name || one.renderOrder || !one.visible || !one.frustumCulled || one.userData.own) return; const paint = one.material as THREE.Material; const shape = one.geometry as THREE.BufferGeometry; if (paint.transparent || !shape.index || shape.groups.length) return;
    if (!shape.boundingSphere) shape.computeBoundingSphere(); one.updateMatrix(); spot.copy(shape.boundingSphere!.center).applyMatrix4(one.matrix); const kind = Object.entries(shape.attributes).map(([name, value]) => `${name}${value.itemSize}${(value as THREE.BufferAttribute).array.constructor.name}`).sort().join(); const key = `${paint.uuid}|${kind}|${one.castShadow}${one.receiveShadow}|${one.castShadow ? `${Math.floor(spot.x / HILLS)},${Math.floor(spot.z / HILLS)}` : ''}`; if (!heaps.has(key)) heaps.set(key, []); heaps.get(key)!.push(one); });
  heaps.forEach((list) => { if (list.length < 2) return; const shapes = list.map((one) => { const still = one.matrix.equals(SAME); return still ? one.geometry as THREE.BufferGeometry : (one.geometry as THREE.BufferGeometry).clone().applyMatrix4(one.matrix); }); const shape = chain(shapes); made.push(shape); const mesh = new THREE.Mesh(shape, list[0].material); mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow; list.forEach((one) => group.remove(one)); group.add(mesh); });
  /* 铺满整个园子的大草地放到最后画：先画它，满屏的草色多半又被房子、路、水盖掉，主板自带的显卡上白费一毫秒多 */ group.children.forEach((one) => { if (one instanceof THREE.Mesh && !(one instanceof THREE.InstancedMesh) && !one.castShadow && !one.renderOrder && ((one.geometry as THREE.BufferGeometry).boundingSphere?.radius ?? 0) > 900 && (one.geometry as THREE.BufferGeometry).index?.count === 6 && !(one.material as THREE.Material).transparent) one.renderOrder = .5; });
  return { dispose: () => made.forEach((shape) => shape.dispose()) };
}
const SAME = new THREE.Matrix4();

/** 整个在雾外头的不画：三维库自己只认镜头框，几百米外早就叫雾盖严了的院子、土山照样一批批交代。
 *  雾在看得见的九成七处就全盖住了（walk-skin.ts），所以藏起来看不出来。 */
function mist() {
  type One = { item: THREE.Object3D; x: number; z: number; r: number; /** 最远一档是空的（太湖石）：过了这么远本来就什么也不画，整堆跳过，省得每帧翻几千个空壳。 */ out: number }; const all: One[] = []; const hidden: THREE.Object3D[] = []; const ball = new THREE.Sphere();
  /** 收进来：分远近的院子，单块的地、土山。 */
  const add = (items: THREE.Object3D[]) => items.forEach((item) => { if (!(item instanceof THREE.LOD) && !(item instanceof THREE.Mesh)) return; if (!item.frustumCulled) return; item.updateMatrixWorld(true); const whole = new THREE.Box3(); const own = new THREE.Box3();
    (item instanceof THREE.LOD ? item.levels.map(({ object }) => object) : [item]).forEach((level) => level.traverse((node) => { if (!(node instanceof THREE.Mesh)) return; if (node instanceof THREE.InstancedMesh) { if (!node.boundingSphere) node.computeBoundingSphere(); ball.copy(node.boundingSphere!); } else { const shape = node.geometry as THREE.BufferGeometry; if (!shape.boundingSphere) shape.computeBoundingSphere(); ball.copy(shape.boundingSphere!); } if (ball.radius < 0) return; whole.union(ball.applyMatrix4(node.matrixWorld).getBoundingBox(own)); }));
    if (!whole.isEmpty()) all.push({ item, x: (whole.min.x + whole.max.x) / 2, z: (whole.min.z + whole.max.z) / 2, r: Math.hypot(whole.max.x - whole.min.x, whole.max.z - whole.min.z) / 2, out: item instanceof THREE.LOD && !item.levels[item.levels.length - 1].object.children.length ? item.levels[item.levels.length - 1].distance + 2 : Infinity }); });
  return {
    add, /** 上回藏掉的先还原，和 flock 的 back 一个道理。 */ back: () => { hidden.forEach((item) => { item.visible = true; }); hidden.length = 0; },
    choose: (x: number, z: number, far: number) => all.forEach(({ item, x: cx, z: cz, r, out }) => { if (item.visible && (Math.hypot(cx - x, cz - z) - r > far || (out < 1e6 && Math.hypot(item.position.x - x, item.position.z - z) > out))) { item.visible = false; hidden.push(item); } }),
  };
}

/** 四十景、长春园搭好以后过一遍。四十景自己已经并过小片，长春园还没有，在这里补上。 */
export function smooth(world: WalkWorld): WalkWorld {
  const { group } = world; let own: ReturnType<typeof gather> | null = null;
  if (!group.children.some(({ name }) => name === '远处一片')) { const plain = new Map<THREE.Material, THREE.Material>(); group.traverse((node) => { if (node instanceof THREE.InstancedMesh && !Array.isArray(node.material)) { const from = plainOf(node.material); if (from) plain.set(node.material, from); } }); own = gather(group, plain); }
  const lumps = lump(group); const fog = mist(); fog.add(group.children); const flocks = [flock(group)];
  /** 走近了才下载的几份（四十景的福海、北边、西北角）立好以后自成一组，到了再并一遍。 */ const known = new WeakSet(group.children); let many = group.children.length;
  const late = () => { if (group.children.length === many) return; many = group.children.length; group.children.forEach((one) => { if (known.has(one)) return; known.add(one); if (!one.children.some((item) => item instanceof THREE.LOD)) return; fog.add(one.children); flocks.push(flock(one as THREE.Group)); }); };
  /** 画倒影前会拿近些的距离再叫一遍：那时只收树木小件，院子和土山照正图的来，不然水里会少一截对岸。 */ let main = { x: NaN, z: NaN, far: 0 };
  return { ...world, cull: (x, z, far) => { if (x !== main.x || z !== main.z || far > main.far * .9) main = { x, z, far }; flocks.forEach((one) => one.back()); fog.back(); world.cull(x, z, far); late(); own?.choose(x, z); flocks.forEach((one) => one.choose(x, z, main.far)); fog.choose(x, z, main.far); }, dispose: () => { lumps.dispose(); flocks.forEach((one) => one.dispose()); own?.dispose(); world.dispose(); } };
}

/** 墙根路边的草丛：一丛三十片叶，一片叶才七毫米宽，四十多米外还不到五分之一个像素，几千丛却有二三十万个面。
 *  离得这么远就换成十片、每片宽四倍的：盖住的地方一样多，看着一样，面只有九分之一。 */
const SPARSE = 45;
function sparse(shape: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const { position, normal, color, uv } = shape.attributes; const n = position?.count / 5; if (!color || !uv || !shape.index || !Number.isInteger(n) || shape.index.count !== n * 9 || n < 12) return null; const made = new THREE.BufferGeometry(); const list: number[] = []; for (let i = 1; i < n; i += 3) list.push(i * 5, i * 5 + 1, i * 5 + 4);
  Object.entries({ position, normal, color, uv }).forEach(([name, value]) => { const size = value.itemSize; const out = new Float32Array(list.length * size); list.forEach((v, i) => { for (let k = 0; k < size; k += 1) out[i * size + k] = value.getComponent(v, k); }); if (name === 'position') for (let i = 0; i < out.length; i += 9) for (const k of [0, 2]) { const mid = (out[i + k] + out[i + 3 + k]) / 2; const half = ((out[i + k] - out[i + 3 + k]) / 2) * 4; out[i + k] = mid + half; out[i + 3 + k] = mid - half; } made.setAttribute(name, new THREE.BufferAttribute(out, size)); });
  made.setIndex([...Array(list.length).keys()]); made.computeBoundingSphere(); return made;
}
function weeds() {
  type One = { full: THREE.InstancedMesh; lite: THREE.InstancedMesh; ball: THREE.Sphere }; const all: One[] = []; const done = new Map<THREE.BufferGeometry, THREE.BufferGeometry | null>(); let hidden: THREE.InstancedMesh[] = [];
  return {
    add: (home: THREE.Object3D) => [...home.children].forEach((full) => { if (!(full instanceof THREE.InstancedMesh) || !full.name.startsWith('tuft|blade') || full.count < 6) return; const own = (full.geometry as THREE.BufferGeometry); const key = own.attributes.position as unknown as THREE.BufferGeometry; if (!done.has(key)) done.set(key, sparse(own)); const shape = done.get(key); if (!shape) return;
      const lite = new THREE.InstancedMesh(shape, full.material, 0); lite.instanceMatrix = full.instanceMatrix; lite.instanceColor = full.instanceColor; lite.count = full.count; lite.boundingSphere = full.boundingSphere; lite.name = `远${full.name}`; lite.userData.flat = true; lite.castShadow = false; lite.receiveShadow = full.receiveShadow; lite.visible = false; shell(lite); home.add(lite); lite.updateMatrixWorld(true); all.push({ full, lite, ball: full.boundingSphere! }); }),
    back: () => { hidden.forEach((full) => { full.visible = true; }); hidden = []; },
    choose: (x: number, z: number) => all.forEach(({ full, lite, ball }) => { const far = full.visible && Math.hypot(ball.center.x - x, ball.center.z - z) - ball.radius > SPARSE; lite.visible = far; if (far) { full.visible = false; hidden.push(full); } }),
    dispose: () => done.forEach((shape) => shape?.dispose()),
  };
}

/** 别的城（按格子一块块搭的）搭好以后过一遍，电脑上才用：手机要拆远处的格子省显存，合不得。
 *  一来就做的：铺地的小片并起来，雾外头的不画，远处的地标没并过的并一并。整座城搭完、消停三秒以后，再把焊死的大件一块一块合起来，隔几帧合一块，不顿。 */
export function calm(world: WalkWorld): WalkWorld {
  const { group } = world; let own: ReturnType<typeof gather> | null = null;
  if (!group.children.some(({ name }) => name === '远处地标' || name === '远处一片')) { const plain = new Map<THREE.Material, THREE.Material>(); group.traverse((node) => { if (node instanceof THREE.InstancedMesh && !Array.isArray(node.material)) { const from = plainOf(node.material); if (from) plain.set(node.material, from); } }); own = gather(group, plain); }
  const lumps = lump(group); const fog = mist(); fog.add(group.children); let main = { x: NaN, z: NaN, far: 0 };
  let since = 0; let step: (() => boolean) | null = null; let done = false; let pools: ReturnType<typeof makePools> | null = null;
  const grass = weeds(); const met = new WeakSet<THREE.Object3D>(); let many = -1; const late = () => { if (group.children.length === many) return; group.children.forEach((home) => { if (met.has(home)) return; met.add(home); if (home.type === 'Group' && !home.name) grass.add(home); }); many = group.children.length; };
  const knit = () => { if (done || (world.rest?.() ?? 0) > 0) return; const now = performance.now(); if (!since) { since = now + 3000; return; } if (now < since) return; since = now + 40; if (!step) { const weld = gatherSpans(group); step = () => { if (weld()) return true; pools ??= makePools(group, shell); return pools.step(); }; } const more = step(); performance.measure('合大件', { start: now, detail: `${group.children.length}|${pools ? '批' : '片'}` }); if (!more) { done = true; step = null; performance.mark('进城:大件合好'); } };
  return { ...world, cull: (x, z, far) => { if (x !== main.x || z !== main.z || far > main.far * .9) main = { x, z, far }; grass.back(); fog.back(); world.cull(x, z, far); late(); grass.choose(x, z); own?.choose(x, z); fog.choose(x, z, main.far); knit(); pools?.near(far < main.far ? far : 1e9); }, trim: (camera) => { world.trim?.(camera); pools?.trim(camera); }, dispose: () => { lumps.dispose(); grass.dispose(); own?.dispose(); world.dispose(); } };
}
