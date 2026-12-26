/** 一层层砌起来的石作：桥台、桥墩、河岸。一块石头一个盒子，中间留一指宽的缝，隔一层错半块。
 *  块多大没有实测，照常见条石的大小，是示意。 */
import type * as THREE from 'three';
import { boxOf } from './walk-parts';

/** 缝宽（街景里的米）。 */
const JOINT = .018;

/** 一段石墙：顺 x 长 long、厚 wide，顶面在 y=0，往下砌 high 高。row 只用来错缝。 */
export function stoneCourses(long: number, high: number, wide: number, row = 0, block = 1.05): THREE.BufferGeometry[] {
  const rows = Math.max(1, Math.round(high / .36)); const tall = high / rows; const list: THREE.BufferGeometry[] = [];
  for (let r = 0; r < rows; r += 1) {
    const many = Math.max(1, Math.round(long / block)); const each = long / many; const shift = (r + row) % 2 ? .5 : 0;
    for (let k = 0; k <= many; k += 1) { const from = Math.max(0, (k - shift) * each); const to = Math.min(long, (k + 1 - shift) * each); if (to - from < .08) continue; list.push(boxOf(to - from - JOINT, tall - JOINT, wide, 4).translate((from + to) / 2 - long / 2, -(r + 1) * tall + JOINT / 2, 0)); }
  }
  return list;
}

/** 一段河岸石：长 long、高 high、宽 wide，底在 y=0。 */
export function curbStones(long: number, high: number, wide: number): THREE.BufferGeometry[] {
  const many = Math.max(1, Math.round(long / 1.35)); const each = long / many;
  return Array.from({ length: many }, (_, k) => boxOf(each - JOINT, high, wide, 4).translate((k + .5) * each - long / 2, 0, 0));
}
