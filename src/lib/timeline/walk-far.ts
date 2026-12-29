/** 站在高处一眼看见整座城时，几十处地标各画各的，批次太多。这里把远处用的粗样子按片并成一块：
 *  一片里的地标全都远到该换粗样子了，就画并好的那一块，走近了再一处一处画。
 *  大片里常有一两处还不到换的时候（高塔要三百米外才换），整片就都并不成；所以大片里再分小片，大的不成看小的。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const GRID = 230; const SMALL = 77; /** 这么远才换粗样子的另算一拨，不拖累别处。 */ const LATE = 150;
export function herdMarks(group: THREE.Group, own: THREE.BufferGeometry[]) {
  type One = { lod: THREE.LOD; x: number; z: number; far: number };
  const all: One[] = []; group.children.forEach((item) => { if (!(item instanceof THREE.LOD) || item.levels.length < 2) return; let odd = false; item.levels[item.levels.length - 1].object.traverse((node) => { odd ||= node instanceof THREE.InstancedMesh || (node instanceof THREE.Mesh && Array.isArray(node.material)); }); if (odd) return; /* 粗样里有成批画的，并不进来，单画 */ all.push({ lod: item, x: item.position.x, z: item.position.z, far: item.levels[item.levels.length - 1].distance }); });
  const split = (list: One[], size: number) => { const cells = new Map<string, One[]>(); list.forEach((one) => { const key = `${one.far > LATE}|${Math.floor(one.x / size)},${Math.floor(one.z / size)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key)!.push(one); }); return [...cells.values()].filter((cell) => cell.length > 1); };
  const merge = (list: One[]) => {
    const heaps = new Map<string, { material: THREE.Material; shapes: THREE.BufferGeometry[] }>();
    list.forEach(({ lod }) => { lod.updateMatrixWorld(true); lod.levels[lod.levels.length - 1].object.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || node instanceof THREE.InstancedMesh || Array.isArray(node.material)) return; const shape = (node.geometry as THREE.BufferGeometry).clone(); shape.applyMatrix4(node.matrixWorld); if (!shape.index) shape.setIndex([...Array(shape.attributes.position.count).keys()]);
      const kind = Object.entries(shape.attributes).map(([name, value]) => `${name}${value.itemSize}${(value as THREE.BufferAttribute).array.constructor.name}${value.normalized}`).sort().join(); const key = `${node.material.uuid}|${kind}`; if (!heaps.has(key)) heaps.set(key, { material: node.material, shapes: [] }); heaps.get(key)!.shapes.push(shape); }); });
    const whole = new THREE.Group(); whole.name = '远处地标'; whole.visible = false; heaps.forEach(({ material, shapes }) => { const shape = shapes.length > 1 ? mergeGeometries(shapes) : shapes[0]; if (!shape) return; own.push(shape); const mesh = new THREE.Mesh(shape, material); mesh.castShadow = mesh.receiveShadow = true; whole.add(mesh); });
    group.add(whole); whole.updateMatrixWorld(true); const ball = new THREE.Box3().setFromObject(whole).getBoundingSphere(new THREE.Sphere()); return { list, whole, ball };
  };
  /** 先大片，后小片；大片里正好只有一小片的不重做。 */ const big = split(all, GRID); const made = [...big, ...big.flatMap((list) => split(list, SMALL).filter((cell) => cell.length < list.length))].map(merge);
  return (x: number, z: number, far: number) => {
    const taken = new Set<THREE.LOD>(); made.forEach(({ list, whole, ball }) => { const away = !taken.has(list[0].lod) && list.every((one) => Math.hypot(one.x - x, one.z - z) > one.far * 1.06 + 1); const gap = Math.hypot(ball.center.x - x, ball.center.z - z) - ball.radius; whole.visible = away && gap < far; if (away) list.forEach(({ lod }) => taken.add(lod)); });
    made.forEach(({ list }) => list.forEach(({ lod }) => { lod.visible = !taken.has(lod); }));
  };
}

/** 一块一块铺的地面，同一种料子的并成一张。own 里收着形状，离开时一起扔。 */
export function mergeFlats(group: THREE.Group, kinds: THREE.Material[], own: THREE.BufferGeometry[]) {
  kinds.forEach((kind) => { const list = group.children.filter((item): item is THREE.Mesh => item instanceof THREE.Mesh && !(item instanceof THREE.InstancedMesh) && item.material === kind && !item.userData.own && !item.children.length); if (list.length < 3) return;
    const shapes = list.map((mesh) => { mesh.updateMatrix(); const shape = new THREE.BufferGeometry(); for (const name of ['position', 'normal', 'uv']) { const value = (mesh.geometry as THREE.BufferGeometry).attributes[name]; if (value) shape.setAttribute(name, value.clone()); } const { index } = mesh.geometry as THREE.BufferGeometry; shape.setIndex(index ? [...index.array] : [...Array(shape.attributes.position.count).keys()]); shape.applyMatrix4(mesh.matrix); return shape; });
    if (shapes.some((shape) => Object.keys(shape.attributes).length !== 3)) return; const whole = mergeGeometries(shapes); if (!whole) return; own.push(whole); list.forEach((mesh) => mesh.removeFromParent()); const mesh = new THREE.Mesh(whole, kind); mesh.receiveShadow = true; group.add(mesh); });
}

/** 夜里从高处看远处的灯火：城门的灯都算，街上的门面每隔一些才亮一盏（夜禁时更稀）。画成一样大的小点，不随远近缩没了。 */
export function farLights(lamps: ReadonlyArray<readonly number[]>, fronts: ReadonlyArray<readonly number[]>, homes?: { mesh: THREE.Points; dispose: () => void }) {
  const spots: number[] = []; const make = (list: ReadonlyArray<readonly number[]>, every: number, high?: number) => list.forEach((item, i) => { if (i % every === 0) spots.push(item[0], high ?? item[1], high === undefined ? item[2] : item[1]); });
  make(lamps.filter((lamp) => lamp[3] === 0), 1); const busy = spots.length; make([...fronts.keys()].sort((a, b) => ((a * 7919) % 1009) - ((b * 7919) % 1009) || a - b).map((i) => fronts[i]), 9, 2.2); /* 打散了排，夜禁时留下的才分布得匀 */
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); const paint = new THREE.PointsMaterial({ color: 0xffb060, size: 2.4, sizeAttenuation: false, transparent: true, opacity: .8, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const dots = new THREE.Points(shape, paint); dots.frustumCulled = false; dots.visible = false; if (homes) dots.add(homes.mesh);
  return { dots, /** shops：店铺还开着门就全亮；夜禁时门面只留三成。high：站得高才看得见远处的灯笼；窗火不管高低。 */ show: (on: boolean, shops: boolean, high = true) => { dots.visible = on; const all = spots.length / 3; shape.setDrawRange(0, !high ? 0 : shops ? all : Math.round(busy / 3 + (all - busy / 3) * .3)); }, dispose: () => { dots.removeFromParent(); shape.dispose(); paint.dispose(); homes?.dispose(); } };
}

/** 早晚登高的光：天边添一道亮边，背光处透一点冷色，雾也再薄些。lift 从 0（地面）到 1（山顶），只管登高这一档，全站的天色在 walk-sky.ts。 */
export function highAir() {
  const [n, r] = [72, 2380]; const position: number[] = []; const color: number[] = []; const index: number[] = []; const rows = [[-.05, 0], [-.012, .55], [.006, 1], [.03, .74], [.07, .4], [.13, .16], [.2, .05], [.3, 0]];
  rows.forEach(([up], k) => { for (let i = 0; i <= n; i += 1) { const a = (i / n) * Math.PI * 2; position.push(Math.sin(a) * r, up * r, Math.cos(a) * r); color.push(0, 0, 0); if (k && i) index.push((k - 1) * (n + 1) + i - 1, (k - 1) * (n + 1) + i, k * (n + 1) + i, (k - 1) * (n + 1) + i - 1, k * (n + 1) + i, k * (n + 1) + i - 1); } });
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); shape.setIndex(index);
  const paint = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }); const band = new THREE.Mesh(shape, paint); band.renderOrder = -8.5; band.frustumCulled = false; band.visible = false;
  const cool = new THREE.HemisphereLight(0x7f9fe6, 0x3b3a4a, 0); let told = '';
  return {
    band, cool,
    /** 回来的是雾、日光、天光各乘几倍。 */
    set: (hour: string, lift: number, sun: THREE.Vector3) => {
      const low = hour === 'dusk' || hour === 'dawn'; band.visible = low && lift > .02; paint.opacity = lift; cool.intensity = low ? lift * .85 : 0;
      if (band.visible && told !== hour) { told = hour; const { color: at } = shape.attributes; const long = Math.hypot(sun.x, sun.z) || 1; const warm = hour === 'dusk' ? [.33, .16, .04] : [.2, .12, .05]; for (let i = 0; i < at.count; i += 1) { const a = ((i % (n + 1)) / n) * Math.PI * 2; const near = Math.max(0, (Math.sin(a) * sun.x + Math.cos(a) * sun.z) / long); const k = rows[Math.floor(i / (n + 1))][1] * (.5 + .5 * near * near); at.setXYZ(i, warm[0] * k, warm[1] * k, warm[2] * k); } at.needsUpdate = true; }
      return { fog: 1 - lift * (low ? .68 : .5), sun: low ? 1 + lift * .6 : 1, sky: low ? 1 - lift * .34 : 1 };
    },
    dispose: () => { band.removeFromParent(); cool.removeFromParent(); shape.dispose(); paint.dispose(); },
  };
}
