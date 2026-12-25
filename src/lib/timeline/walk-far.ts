/** 站在高处一眼看见整座城时，几十处地标各画各的，批次太多。这里把远处用的粗样子按片并成一块：
 *  一片里的地标全都远到该换粗样子了，就画并好的那一块，走近了再一处一处画。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const GRID = 230;
export function herdMarks(group: THREE.Group, own: THREE.BufferGeometry[]) {
  type One = { lod: THREE.LOD; x: number; z: number; far: number };
  const flocks = new Map<string, One[]>();
  group.children.forEach((item) => { if (!(item instanceof THREE.LOD) || item.levels.length < 2) return; const last = item.levels[item.levels.length - 1]; const { x, z } = item.position; const key = `${Math.floor(x / GRID)},${Math.floor(z / GRID)}`; if (!flocks.has(key)) flocks.set(key, []); flocks.get(key)!.push({ lod: item, x, z, far: last.distance }); });
  const made = [...flocks.values()].filter((list) => list.length > 1).map((list) => {
    const heaps = new Map<string, { material: THREE.Material; shapes: THREE.BufferGeometry[] }>();
    list.forEach(({ lod }) => { lod.updateMatrixWorld(true); lod.levels[lod.levels.length - 1].object.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || node instanceof THREE.InstancedMesh || Array.isArray(node.material)) return; const shape = (node.geometry as THREE.BufferGeometry).clone(); shape.applyMatrix4(node.matrixWorld); if (!shape.index) shape.setIndex([...Array(shape.attributes.position.count).keys()]);
      const kind = Object.entries(shape.attributes).map(([name, value]) => `${name}${value.itemSize}${(value as THREE.BufferAttribute).array.constructor.name}${value.normalized}`).sort().join(); const key = `${node.material.uuid}|${kind}`; if (!heaps.has(key)) heaps.set(key, { material: node.material, shapes: [] }); heaps.get(key)!.shapes.push(shape); }); });
    const whole = new THREE.Group(); whole.visible = false; heaps.forEach(({ material, shapes }) => { const shape = shapes.length > 1 ? mergeGeometries(shapes) : shapes[0]; if (!shape) return; own.push(shape); const mesh = new THREE.Mesh(shape, material); mesh.castShadow = mesh.receiveShadow = true; whole.add(mesh); });
    group.add(whole); whole.updateMatrixWorld(true); const ball = new THREE.Box3().setFromObject(whole).getBoundingSphere(new THREE.Sphere()); return { list, whole, ball };
  });
  return (x: number, z: number, far: number) => made.forEach(({ list, whole, ball }) => { const gap = Math.hypot(ball.center.x - x, ball.center.z - z) - ball.radius; const away = list.every((one) => Math.hypot(one.x - x, one.z - z) > one.far * 1.06 + 1); whole.visible = away && gap < far; list.forEach(({ lod }) => { lod.visible = !away; }); });
}

/** 夜里从高处看远处的灯火：城门的灯都算，街上的门面每隔一些才亮一盏（夜禁时更稀）。画成一样大的小点，不随远近缩没了。 */
export function farLights(lamps: ReadonlyArray<readonly number[]>, fronts: ReadonlyArray<readonly number[]>) {
  const spots: number[] = []; const make = (list: ReadonlyArray<readonly number[]>, every: number, high?: number) => list.forEach((item, i) => { if (i % every === 0) spots.push(item[0], high ?? item[1], high === undefined ? item[2] : item[1]); });
  make(lamps.filter((lamp) => lamp[3] === 0), 1); const busy = spots.length; make([...fronts.keys()].sort((a, b) => ((a * 7919) % 1009) - ((b * 7919) % 1009) || a - b).map((i) => fronts[i]), 9, 2.2); /* 打散了排，夜禁时留下的才分布得匀 */
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); const paint = new THREE.PointsMaterial({ color: 0xffb060, size: 2.4, sizeAttenuation: false, transparent: true, opacity: .8, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const dots = new THREE.Points(shape, paint); dots.frustumCulled = false; dots.visible = false;
  return { dots, /** shops：店铺还开着门就全亮；夜禁时门面只留三成。 */ show: (on: boolean, shops: boolean) => { dots.visible = on; const all = spots.length / 3; shape.setDrawRange(0, shops ? all : Math.round(busy / 3 + (all - busy / 3) * .3)); }, dispose: () => { dots.removeFromParent(); shape.dispose(); paint.dispose(); } };
}
