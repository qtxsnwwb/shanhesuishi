/** 地上压出来、滴出来的浅沟：一条条贴着地的带子，沟边真的鼓起来，光照上去有深浅。颜色在 walk-scan.ts 的 track 里。 */
import * as THREE from 'three';

/** 一条沟：沿着这些点走；kind 0 是车辙，1 是屋檐滴水沟；deep 是沟边鼓多高，米；strong 几成明显。 */
export type Rut = { line: Array<[x: number, z: number]>; kind: 0 | 1; deep: number; strong: number };
const OFF = [-.24, -.15, -.095, -.05, 0, .05, .095, .15, .24]; const LIFT = [0, .55, 1, .12, .04, .12, 1, .55, 0];
/** 深浅不匀：一段深一段浅，两头渐渐没了。 */
const swell = (s: number, seed: number) => .5 + .25 * Math.sin(s * .37 + seed) + .15 * Math.sin(s * .93 + seed * 2.3) + .10 * Math.sin(s * 2.7 + seed * 4.1);

export function rutShape(ruts: Rut[], height: (x: number, z: number) => number, step = .5): THREE.BufferGeometry {
  const position: number[] = []; const uv: number[] = []; const index: number[] = [];
  ruts.forEach(({ line, kind, deep, strong }, seed) => {
    const marks = [0]; for (let i = 1; i < line.length; i += 1) marks.push(marks[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const long = marks[marks.length - 1]; const rows = Math.max(2, Math.ceil(long / step)); let k = 1;
    for (let r = 0; r <= rows; r += 1) {
      const s = (r / rows) * long; while (k < marks.length - 1 && marks[k] < s) k += 1; const [a, b] = [line[k - 1], line[k]]; const t = (s - marks[k - 1]) / Math.max(1e-6, marks[k] - marks[k - 1]); const [dx, dz] = [(b[0] - a[0]) / Math.max(1e-6, marks[k] - marks[k - 1]), (b[1] - a[1]) / Math.max(1e-6, marks[k] - marks[k - 1])];
      const sway = kind ? 0 : Math.sin(s * .21 + seed * 1.7) * .10 + Math.sin(s * .53 + seed) * .05; const force = swell(s, seed * 1.9) * Math.min(1, s / 2, (long - s) / 2) * strong;
      OFF.forEach((off, i) => { const x = a[0] + (b[0] - a[0]) * t - dz * (off + sway); const z = a[1] + (b[1] - a[1]) * t + dx * (off + sway); const ragged = 1 + .5 * Math.sin(s * 5.1 + i * 2.2 + seed); position.push(x, height(x, z) + .008 + LIFT[i] * deep * force * ragged, z); uv.push(off, kind + Math.min(.98, Math.max(0, force * 1.5))); });
      if (r) for (let i = 1; i < OFF.length; i += 1) { const q = position.length / 3 - OFF.length + i; const p = q - OFF.length; index.push(p - 1, p, q - 1, p, q, q - 1); }
    }
  });
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); shape.computeVertexNormals(); if (shape.attributes.normal.count && shape.attributes.normal.getY(4) < 0) { index.reverse(); shape.setIndex(index); shape.computeVertexNormals(); }
  return shape;
}
