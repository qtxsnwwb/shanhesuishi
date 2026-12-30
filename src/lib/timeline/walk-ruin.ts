/** 塌剩下的土城墙：一截截夯土，顶上高低不平，墙脚堆着塌下来的土，两头是斜坡。残成什么样没有记载，是示意。 */
import * as THREE from 'three';

/** w 长（顺 x）、h 高、d 厚；seed 管每一截怎么个残法。底在 y=0。 */
export function ruinedWall(w: number, h: number, d: number, seed: number): THREE.BufferGeometry {
  const luck = (i: number) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); }; /* 相邻几截高低接得上：一截一个数就成了一排锯齿 */ const soft = (i: number) => (luck(i - 1) + luck(i) * 1.4 + luck(i + 1)) / 3.4;
  const n = Math.max(6, Math.round(w / .8)); const spots: number[] = []; const uvs: number[] = []; const index: number[] = []; const rows = 9;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n; const end = Math.min(t, 1 - t) * w; const drop = Math.min(1, .1 + end / (.6 + h * .32)); const top = h * drop * (.70 + .30 * soft(i) * (1 - .5 * luck(i + 50))); const slump = .5 + luck(i + 9) * .9; const x = (t - .5) * w + (i && i < n ? (luck(i + 20) - .5) * .35 : 0); const sway = (luck(i + 31) - .5) * .3;
    const heap = Math.min(top * .55, .35 + h * .16 * soft(i + 13));
    const ring: Array<[number, number]> = [[-d / 2 - slump, -.05], [-d / 2 - slump * .35, heap * .55], [-d / 2 + .05, heap], [-d / 2 + .22 + luck(i + 3) * .2, top * .9], [sway, top], [d / 2 - .22 - luck(i + 4) * .2, top * (.8 + .16 * luck(i + 6))], [d / 2 - .05, heap * .9], [d / 2 + slump * .4, heap * .5], [d / 2 + slump, -.05]];
    let run = 0; ring.forEach(([z, y], k) => { if (k) run += Math.hypot(z - ring[k - 1][0], y - ring[k - 1][1]); spots.push(x, y, z); uvs.push(x / 6, run / 6); });
    if (i) for (let k = 0; k < rows - 1; k += 1) { const [a, b] = [(i - 1) * rows + k, i * rows + k]; index.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  for (const [at, way] of [[0, 1], [n * rows, -1]]) for (let k = 1; k < rows - 1; k += 1) index.push(...(way > 0 ? [at, at + k + 1, at + k] : [at, at + k, at + k + 1]));
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); shape.setIndex(index);
  // 棱留着，不抹圆：夯土塌下来是一片片的断面。
  const flat = shape.toNonIndexed(); flat.computeVertexNormals(); flat.setIndex(Array.from({ length: flat.attributes.position.count }, (_, i) => i)); shape.dispose(); return flat;
}
