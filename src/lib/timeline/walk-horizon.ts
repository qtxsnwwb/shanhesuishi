/** 天边：田野尽头一带带淡淡的树影、几处村影。只有远处看得见，走不到跟前，所以做得很省。村子在哪是示意。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxOf, place, seeded, type Chunk } from './walk-parts';

const tinted = (shape: THREE.BufferGeometry, dye: (y: number, i: number) => [number, number, number]) => { const spots = shape.attributes.position; shape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: spots.count }, (_, i) => dye(spots.getY(i), i)).flat(), 3)); return shape; };
/** 一带树：长 60 米，树冠高高低低，中间有几处豁口。 */
function grove(seed: number) {
  const random = seeded(seed); const n = 30; const tops = Array.from({ length: n + 1 }, (_, i) => { const edge = Math.min(1, Math.min(i, n - i) / 3); return edge * (random() < .14 ? 1.6 + random() * 1.2 : 4.6 + random() * 3.6 + (random() < .16 ? 2.6 : 0)); }); const deep = tops.map(() => 2.4 + random() * 2.2);
  const position: number[] = []; const index: number[] = []; const ring: Array<[number, number]> = [[1, 0], [1.12, .34], [.8, .78], [0, 1], [-.8, .78], [-1.12, .34], [-1, 0]];
  for (let i = 0; i <= n; i += 1) for (const [z, y] of ring) position.push(-30 + i * 2 + (random() - .5) * .9, y * tops[i] * (.93 + random() * .14), z * deep[i]);
  for (let i = 0; i < n; i += 1) for (let k = 0; k < ring.length - 1; k += 1) { const a = i * ring.length + k; const b = a + ring.length; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2)); shape.setIndex(index); shape.computeVertexNormals();
  return tinted(shape, (y) => { const k = .52 + Math.min(.42, y * .06) + random() * .12; return [k * .92, k, k * .72]; });
}
/** 几间草房挤在一起，前后有树。 */
function hamlet(seed: number) {
  const random = seeded(seed); const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i += 1) {
    const [w, d, h] = [8 + random() * 5, 4.6 + random(), 2.6]; const at = place(-24 + i * 9.5 + random() * 3, 0, (random() - .5) * 16, (random() < .7 ? 0 : Math.PI / 2) + (random() - .5) * .2); const wall = boxOf(w, h, d).toNonIndexed(); list.push(tinted(wall, () => [1.35, 1.12, .84]).applyMatrix4(at));
    const [x, z, y0, y1] = [w / 2 + .5, d / 2 + .7, h - .3, h + 2]; const roof = new THREE.BufferGeometry(); const spots = [-x, y0, z, x, y0, z, x, y1, 0, -x, y0, z, x, y1, 0, -x, y1, 0, x, y0, -z, -x, y0, -z, -x, y1, 0, x, y0, -z, -x, y1, 0, x, y1, 0, x, y0, z, x, y0, -z, x, y1, 0, -x, y0, -z, -x, y0, z, -x, y1, 0]; roof.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); roof.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(spots.length / 3 * 2), 2)); roof.computeVertexNormals(); list.push(tinted(roof, () => [.95, .78, .56]).applyMatrix4(at));
  }
  list.push(grove(seed + 3).toNonIndexed().scale(.8, 1.05, .8).translate(4, 0, -14)); return mergeGeometries(list)!;
}
let kept: { groves: THREE.BufferGeometry[]; hamlets: THREE.BufferGeometry[] } | null = null;

/** 绕着城铺两圈：里圈疏，外圈密。free 说这一处能不能摆。 */
export function skyline(box: [x: number, z: number, w: number, d: number], [near, far]: [number, number], chunkAt: (x: number, z: number) => Chunk, free: (x: number, z: number, r: number) => boolean, seed: number) {
  const { groves, hamlets } = kept ??= { groves: [11, 23, 37].map(grove), hamlets: [5, 17].map(hamlet) }; const random = seeded(seed); const [bx, bz, bw, bd] = box;
  [[near, 96, .46], [(near + far) / 2, 78, .62], [far, 62, .92]].forEach(([out, gap, chance], ring) => {
    const [x0, z0, x1, z1] = [bx - out, bz - out, bx + bw + out, bz + bd + out]; const corners: Array<[number, number]> = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    corners.forEach(([ax, az], i) => { const [cx, cz] = corners[(i + 1) % 4]; const long = Math.hypot(cx - ax, cz - az); const turn = -Math.atan2(cz - az, cx - ax);
      for (let s = gap / 2; s < long; s += gap) { if (random() > chance) continue; const t = s / long; const push = (random() - .5) * 26; const x = ax + (cx - ax) * t + (i % 2 ? push : random() * 14); const z = az + (cz - az) * t + (i % 2 ? random() * 14 : push); if (!free(x, z, 22)) continue;
        const home = ring < 2 && random() < .34; const list = home ? hamlets : groves; const k = Math.floor(random() * list.length); const size = .85 + random() * .5; chunkAt(x, z).put(`${home ? 'hamlet' : 'grove'}-${k}`, list[k], 'tint', place(x, -.1, z, turn + (random() - .5) * .3 + (random() < .5 ? Math.PI : 0), size, size, size), home ? 0x8f7f66 : 0x5b6b48); } });
  });
}
