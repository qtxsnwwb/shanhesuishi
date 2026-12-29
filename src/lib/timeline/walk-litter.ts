/** 脚边的碎石、落叶、草梗：只在身边十几米里有，跟着人走。每一处有没有、是什么由位置定，走开再回来还是原样。高画质才用。 */
import * as THREE from 'three';
import { leaves, stones, straws } from './walk-clutter';
import { luckAt } from './walk-props';

const CELL = .40; const REACH = 17;
/** much 给出某处该有多少，0 是不许有（水里、桥上、屋里）。 */
export function makeLitter(paints: { stone: THREE.Material; dry: THREE.Material }, { height, much }: { height: (x: number, z: number) => number; much: (x: number, z: number) => number }) {
  const shapes = [stones(311, 7, .30, .030), stones(97, 9, .34, .018), leaves(13, 11, .34, .012), straws(29, 9, .34)]; const group = new THREE.Group(); const room = 1700;
  const rows = shapes.map((shape, i) => { const mesh = new THREE.InstancedMesh(shape, i < 2 ? paints.stone : paints.dry, room); mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = i === 0; group.add(mesh); return mesh; });
  let last = [1e9, 1e9]; const [at, turn, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];
  return {
    group,
    /** 走出一米半就重摆一回。 */
    follow(x: number, z: number, hidden: boolean) {
      group.visible = !hidden; if (hidden || Math.hypot(x - last[0], z - last[1]) < 1.5) return false; last = [x, z]; const count = rows.map(() => 0); const [ci, ck, wide] = [Math.round(x / CELL), Math.round(z / CELL), Math.ceil(REACH / CELL)];
      for (let i = ci - wide; i <= ci + wide; i += 1) for (let k = ck - wide; k <= ck + wide; k += 1) {
        const px = (i + luckAt(i, k, 1) - .5) * CELL; const pz = (k + luckAt(i, k, 2) - .5) * CELL; const gap = Math.hypot(px - x, pz - z); if (gap > REACH) continue; const chance = luckAt(i, k, 3); const here = much(px, pz); if (chance >= here) continue;
        const kind = Math.min(3, Math.floor(luckAt(k, i, 4) * 4)); if (count[kind] >= room) continue; const size = (.7 + luckAt(k, i, 5) ** 2 * 1.3) * Math.min(1, (REACH - gap) / 4) * (kind === 2 ? .55 : 1); turn.setFromAxisAngle(up, luckAt(i, k, 6) * 6.28); at.compose(new THREE.Vector3(px, height(px, pz), pz), turn, new THREE.Vector3(size, size, size)); rows[kind].setMatrixAt(count[kind], at); count[kind] += 1;
      }
      rows.forEach((mesh, i) => { mesh.count = count[i]; mesh.instanceMatrix.needsUpdate = true; }); return true;
    },
    dispose() { rows.forEach((mesh) => { mesh.geometry.dispose(); mesh.dispose(); }); },
  };
}
export type Litter = ReturnType<typeof makeLitter>;
