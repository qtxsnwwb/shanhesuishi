/** 成批的小件（屋身、屋顶、院墙、柴垛、草丛）全城合起来画：原来一格一种一批，同一种屋顶站在街口要交代十几回。
 *  城搭完以后，同一种件不管在哪一格，凑成一批：镜头里看得见的那几格，把各件的位置抄到一起，一次画完。看得见的格子没变就不用重抄。
 *  原来各格的还留着：影子照旧按格画（只罩身边一圈，本来就没几格），走近了换细件、藏粗件，改的也是原来那份，这里跟着重抄。 */
import * as THREE from 'three';
import { makeWedge, send, share } from './walk-trim';

type Member = { mesh: THREE.InstancedMesh; home: THREE.Object3D; ball: THREE.Sphere; n: number; gap: number; on: boolean; version: number };
type Pool = { whole: THREE.InstancedMesh; list: Member[]; /** 前几格一共多少件、最近离多远：画倒影时只画近的。 */ ends: Array<[gap: number, count: number]> };
const SAME = new THREE.Matrix4();
const plain = (one: THREE.Object3D): one is THREE.InstancedMesh => { if (!(one instanceof THREE.InstancedMesh) || Array.isArray(one.material) || one.children.length || one.renderOrder || !one.frustumCulled || one.morphTexture || one.customDepthMaterial || one.userData.shared || !one.matrixWorld.equals(SAME)) return false; const paint = one.material as THREE.Material; const shape = one.geometry as THREE.BufferGeometry; return !paint.transparent && Boolean(shape.index) && !shape.groups.length; };

/** shell 是给每批套自己的外壳（walk-smooth.ts）。回来的 step 每叫一次凑好几批，全凑完返回 false。 */
export function makePools(group: THREE.Group, shell: (mesh: THREE.InstancedMesh) => void) {
  const ids = new Map<object, number>(); const heaps = new Map<string, Member[]>(); const pools: Pool[] = []; const wedge = makeWedge(); let main = 0;
  group.children.forEach((home) => { if (home.type !== 'Group' || home.name || !home.matrixWorld.equals(SAME)) return; home.children.forEach((mesh) => { if (!plain(mesh) || !mesh.count) return; const own = (mesh.geometry as THREE.BufferGeometry).attributes; if (!ids.has(own)) ids.set(own, ids.size); const key = `${ids.get(own)}|${(mesh.material as THREE.Material).uuid}|${Boolean(mesh.instanceColor)}${mesh.receiveShadow}`; if (!heaps.has(key)) heaps.set(key, []); heaps.get(key)!.push({ mesh, home, ball: mesh.boundingSphere ?? new THREE.Sphere(), n: mesh.count, gap: 0, on: false, version: -1 }); }); });
  const jobs = [...heaps.values()].filter((list) => list.length > 1); const raw = jobs.flat().filter(({ mesh }) => !mesh.boundingSphere);
  const fill = (pool: Pool, x: number, z: number) => {
    const { whole, list, ends } = pool; const shown = list.filter(({ on }) => on); shown.forEach((one) => { one.gap = Math.hypot(one.ball.center.x - x, one.ball.center.z - z) - one.ball.radius; one.version = one.mesh.instanceMatrix.version; }); shown.sort((a, b) => a.gap - b.gap); ends.length = 0; let n = 0;
    const [to, dye] = [whole.instanceMatrix.array as Float32Array, whole.instanceColor?.array as Float32Array | undefined]; for (const { mesh, n: count, gap } of shown) { to.set((mesh.instanceMatrix.array as Float32Array).subarray(0, count * 16), n * 16); if (dye) dye.set((mesh.instanceColor!.array as Float32Array).subarray(0, count * 3), n * 3); n += count; ends.push([gap, n]); }
    whole.count = n; whole.visible = n > 0; if (n) { send(whole.instanceMatrix, n); if (whole.instanceColor) send(whole.instanceColor, n); }
  };
  return {
    step: () => { /* 先把各格多大量好，一次几毫秒 */ const until = performance.now() + 4; while (raw.length) { const one = raw.pop()!; if (!one.mesh.boundingSphere) one.mesh.computeBoundingSphere(); one.ball = one.mesh.boundingSphere!; if (performance.now() > until) return true; }
      while (performance.now() < until) { const list = jobs.pop(); if (!list) return false; const { mesh: like } = list[0]; const room = list.reduce((sum, { n }) => sum + n, 0); /* 件数先报 0：三维库会给每件先填一遍单位阵，几万件要顿一下 */ const whole = new THREE.InstancedMesh(like.geometry as THREE.BufferGeometry, like.material, 0); whole.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(room * 16), 16); if (like.instanceColor) whole.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3); shell(whole); whole.name = like.name; whole.userData.pool = true; whole.count = 0; whole.visible = false; whole.frustumCulled = false; whole.castShadow = false; whole.receiveShadow = like.receiveShadow; group.add(whole); whole.updateMatrixWorld(true); pools.push({ whole, list, ends: [] }); list.forEach(({ mesh, n }) => share(mesh, 0, n)); main = -1; } return jobs.length > 0; },
    /** 镜头定了以后、画之前叫。 */
    trim: (camera: THREE.Camera) => {
      const turned = wedge.turn(camera) || main < 0; main = 0; const { x, z } = camera.position;
      for (const pool of pools) { let change = false; for (const one of pool.list) { const live = one.home.visible && one.mesh.visible; const on = live && (turned || !one.on ? wedge.sees(one.ball.center.x, one.ball.center.z, one.ball.radius) : true); if (on !== one.on) { one.on = on; change = true; } else if (on && one.version !== one.mesh.instanceMatrix.version) change = true; } if (change) fill(pool, x, z); }
    },
    /** 画倒影前只要这么近的；画正图前再放开。 */
    near: (far: number) => pools.forEach(({ whole, ends }) => { let n = 0; for (const [gap, count] of ends) { if (gap > far) break; n = count; } whole.count = n; whole.visible = n > 0; }),
  };
}
