/** 灌木：池边、河岸、山脚、园子里和城外路旁，三五丛挨着长。只在长草的地方种，不进城里踩秃的地，不挡路。 */
import * as THREE from 'three';
import { seeded, type Chunk } from './walk-parts';
import { hasProps, setProp } from './walk-props';
import { inRing, lineGap, type Blocks } from './walk-space';

type Point = [number, number];
type Verge = { blocks: Blocks; plot: (x: number, z: number) => Chunk; start: Point; axis: Point[] | null; lane: number; trodden: Point[][]; gardens: Point[][]; hills: Point[][]; waters: Point[][]; rivers: Array<{ line: Point[]; half: number }>; inWater: (x: number, z: number) => boolean; nearRiver: (x: number, z: number, r: number) => boolean; slope: (x: number, z: number) => number; /** 这里别种。 */ shy?: (x: number, z: number) => boolean };

export function verge({ blocks, plot, start, axis, lane, trodden, gardens, hills, waters, rivers, inWater, nearRiver, slope, shy }: Verge) {
  if (!hasProps()) return; const r = seeded(5077); let left = 700; const boxes = trodden.map((ring) => ring.reduce(([a, b, c, d], [x, z]) => [Math.min(a, x), Math.min(b, z), Math.max(c, x), Math.max(d, z)], [1e9, 1e9, -1e9, -1e9]));
  const worn = (x: number, z: number) => trodden.some((ring, i) => { const [a, b, c, d] = boxes[i]; return x > a - 1 && x < c + 1 && z > b - 1 && z < d + 1 && (inRing(ring, x, z) || lineGap(ring, x, z, true) < 1.1); });
  const one = (x: number, z: number, size: number) => { if (left <= 0 || shy?.(x, z) || !blocks.free(x, z, 1) || inWater(x, z) || nearRiver(x, z, 1) || Math.hypot(x - start[0], z - start[1]) < 9 || (axis && lineGap(axis, x, z) < lane + 2) || worn(x, z)) return; left -= 1; const y = Math.max(0, slope(x, z)); setProp(plot(x, z), 'bush', new THREE.Matrix4().compose(new THREE.Vector3(x, y ? y - .12 : 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28), new THREE.Vector3(size, size * (.8 + r() * .4), size))); };
  const group = (x: number, z: number) => { const n = 1 + Math.floor(r() * 4); for (let i = 0; i < n; i += 1) { const a = r() * 6.28; const far = i ? .6 + r() * 1.3 : 0; one(x + Math.cos(a) * far, z + Math.sin(a) * far, .65 + r() * .75); } };
  /** 沿一条线，离开 out 米，隔 gap 米左右来一丛。 */
  const edge = (line: Point[], closed: boolean, out: number, gap: number) => line.forEach((a, i) => { if (!closed && i === line.length - 1) return; const b = line[(i + 1) % line.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; for (let s = r() * gap; s < l; s += gap * (.4 + r() * 1.2)) for (const f of [1, -1]) { if (r() < .5) continue; const far = f * (out + 1.4 + r() * r() * 3.5); group(a[0] + ((b[0] - a[0]) * s) / l - ((b[1] - a[1]) / l) * far, a[1] + ((b[1] - a[1]) * s) / l + ((b[0] - a[0]) / l) * far); } });
  waters.forEach((ring) => edge(ring, true, 0, 9)); hills.forEach((ring) => edge(ring, true, -.5, 6)); rivers.forEach(({ line, half }) => edge(line, false, half, 17)); gardens.forEach((ring) => edge(ring, true, 0, 11));
  for (let i = 0; i < 420; i += 1) { const a = r() * 6.28; const far = 12 + r() * 85; group(start[0] + Math.cos(a) * far, start[1] + Math.sin(a) * far); }
}
