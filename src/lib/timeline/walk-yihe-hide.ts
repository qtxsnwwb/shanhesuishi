/** 颐和园：万寿山六十米高，从前山、湖上看，后山后湖那几百件全叫山挡着，三维库只认镜头框，照样一批批交代。
 *  这里拿山的高低表算一算：从镜头望过去，一处东西连顶带边都在山影里，就先不画，翻过山再放出来。
 *  只用图层（layers）藏，不碰 visible，和「雾外不画」「并片」互不相干；离人一百五十米以内的一律不藏，影子不会缺。 */
import * as THREE from 'three';

/** 高低表多细；只记这么高以上的山；山影要盖过顶子多少才算挡住（人走动、山面起伏都在这里头让出来）。 */
const CELL = 5; const HILL = 6; const SPARE = 3; const CLOSE = 150; const STRIDE = 3; const STEP = 7;
type One = { box: THREE.Box3; leaves: THREE.Object3D[]; hidden: boolean };

/** 山的高低表：格子里取四角和正中最低的那个，宁可少藏。 */
export function ridge(high: (x: number, z: number) => number, [x0, z0, x1, z1]: readonly [number, number, number, number]) {
  const [nx, nz] = [Math.ceil((x1 - x0) / CELL), Math.ceil((z1 - z0) / CELL)]; const corner = new Float32Array((nx + 1) * (nz + 1)); for (let k = 0; k <= nz; k += 1) for (let i = 0; i <= nx; i += 1) corner[k * (nx + 1) + i] = high(x0 + i * CELL, z0 + k * CELL);
  const low = new Float32Array(nx * nz); for (let k = 0; k < nz; k += 1) for (let i = 0; i < nx; i += 1) { const a = k * (nx + 1) + i; const y = Math.min(corner[a], corner[a + 1], corner[a + nx + 1], corner[a + nx + 2]); low[k * nx + i] = y > HILL ? y : 0; }
  /** 从 (ax,ay,az) 望 (bx,by,bz)，半路有没有山挡着；until 是走到全程的几成为止（到那东西自己跟前就不算了）。 */
  return (ax: number, ay: number, az: number, bx: number, by: number, bz: number, until = 1) => {
    const [dx, dz] = [bx - ax, bz - az]; const long = Math.hypot(dx, dz); if (long < 1) return false; let [from, to] = [0, until];
    for (const [p, d, lo, hi] of [[ax, dx, x0, x1], [az, dz, z0, z1]]) { if (Math.abs(d) < 1e-6) { if (p < lo || p >= hi) return false; continue; } const [u, v] = [(lo - p) / d, (hi - p) / d]; from = Math.max(from, Math.min(u, v)); to = Math.min(to, Math.max(u, v)); }
    for (let t = from + STEP / long / 2; t < to; t += STEP / long) { const i = Math.floor((ax + dx * t - x0) / CELL); const k = Math.floor((az + dz * t - z0) / CELL); if (i < 0 || k < 0 || i >= nx || k >= nz) continue; const y = low[k * nx + i]; if (y && y > ay + (by - ay) * t + SPARE) return true; }
    return false;
  };
}

export function hideBehind(group: THREE.Group, high: (x: number, z: number) => number, area: readonly [number, number, number, number]) {
  let blocked: ReturnType<typeof ridge> | null = null; let all: One[] = []; let many = -1; const at = new THREE.Vector3(NaN, 0, 0); const ball = new THREE.Sphere(); const part = new THREE.Box3();
  const show = (one: One, on: boolean) => { if (one.hidden === !on) return; one.hidden = !on; one.leaves.forEach((leaf) => { leaf.layers.mask = on ? 1 : 0; }); };
  /** 数一遍有哪些东西、各占多大。后来并的片、后下载的零件，件数一变就重数；没数到的照常画。 */
  const count = () => { all.forEach((one) => show(one, true)); all = []; many = group.children.length;
    group.children.forEach((item) => { if (item.name === '荷塘' || !(item instanceof THREE.LOD || item instanceof THREE.Mesh || item instanceof THREE.Group)) return; const box = new THREE.Box3(); const leaves: THREE.Object3D[] = []; let odd = false; item.updateWorldMatrix(true, true);
      item.traverse((node) => { if (!(node instanceof THREE.Mesh)) return; if (!node.frustumCulled || node.layers.mask !== 1) { odd = true; return; } if (node instanceof THREE.InstancedMesh) { if (!node.boundingSphere) node.computeBoundingSphere(); ball.copy(node.boundingSphere!); } else { const shape = node.geometry as THREE.BufferGeometry; if (!shape.boundingBox) shape.computeBoundingBox(); box.union(part.copy(shape.boundingBox!).applyMatrix4(node.matrixWorld)); leaves.push(node); return; } if (ball.radius >= 0) box.union(ball.applyMatrix4(node.matrixWorld).getBoundingBox(part)); leaves.push(node); });
      if (!odd && leaves.length && !box.isEmpty() && box.max.x - box.min.x < 420 && box.max.z - box.min.z < 420) all.push({ box, leaves, hidden: false }); }); };
  /** 顶面上每隔二十来米取一点（四角必取），个个望不见才算全挡住。 */
  const behind = ({ box: { min, max } }: One, x: number, y: number, z: number) => { const gap = Math.hypot(Math.max(0, min.x - x, x - max.x), Math.max(0, min.z - z, z - max.z)); if (gap < CLOSE) return false; const [nx, nz] = [Math.max(1, Math.ceil((max.x - min.x) / 22)), Math.max(1, Math.ceil((max.z - min.z) / 22))];
    for (let k = 0; k <= nz; k += 1) for (let i = 0; i <= nx; i += 1) { const [px, pz] = [min.x + (max.x - min.x) * i / nx, min.z + (max.z - min.z) * k / nz]; if (!blocked!(x, y, z, px, max.y, pz, gap / Math.hypot(px - x, pz - z))) return false; } return true; };
  return { /** 每帧叫；人挪了三米、东西多了少了才重算。 */ look: ({ x, y, z }: THREE.Vector3) => { const fresh = many !== group.children.length; if (!fresh && Math.hypot(at.x - x, at.y - y, at.z - z) < STRIDE) return; blocked ??= ridge(high, area); if (fresh) count(); at.set(x, y, z); all.forEach((one) => show(one, !behind(one, x, y, z))); } };
}
