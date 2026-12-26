/** 屯兵守江的城（建康石头城）：城墙里不摆宫殿，摆营房、粮仓、望楼，正中留一块操练的空地。城里原来怎么排的查不到，都是示意。 */
import * as THREE from 'three';
import { boxOf, hall, place, roof, type Chunk } from './walk-parts';
import type { Blocks, Frame } from './walk-space';

export const isFort = (city: string, zone: string) => city === '建康' && zone === '石头城';
type Yard = { chunk: Chunk; blocks: Blocks; f: Frame; drum: THREE.BufferGeometry; cone: THREE.BufferGeometry; /** 这块地能不能盖。 */ ok: (x: number, z: number, w: number, d: number) => boolean };

/** 木望楼：四根柱子撑一个小棚，中间一架梯子。只看，不能上。 */
function lookout(chunk: Chunk, blocks: Blocks, x: number, z: number, turn: number) {
  const [half, high] = [1.5, 6.4]; const at = (lx: number, y: number, lz: number) => new THREE.Matrix4().multiplyMatrices(place(x, 0, z, turn), place(lx, y, lz));
  for (const a of [1, -1]) for (const b of [1, -1]) { chunk.weld('timber', boxOf(.24, high + 2.1, .24), at(a * half, 0, b * half)); chunk.weld('stone', boxOf(.6, .2, .6, 4), at(a * half, 0, b * half)); }
  for (const y of [2.1, 4.2]) for (const s of [1, -1]) { chunk.weld('timber', boxOf(half * 2, .16, .14), at(0, y, s * half)); chunk.weld('timber', boxOf(.14, .16, half * 2), at(s * half, y + .18, 0)); }
  chunk.weld('timber', boxOf(half * 2 + .9, .16, half * 2 + .9), at(0, high, 0));
  for (const y of [.5, .95]) for (const s of [1, -1]) { chunk.weld('timber', boxOf(half * 2 + .8, .09, .08), at(0, high + y, s * (half + .36))); chunk.weld('timber', boxOf(.08, .09, half * 2 + .8), at(s * (half + .36), high + y, 0)); }
  for (const s of [1, -1]) chunk.weld('timber', boxOf(.09, high, .09), at(s * .28, 0, .2)); for (let y = .35; y < high; y += .36) chunk.weld('timber', boxOf(.56, .06, .06), at(0, y, .2));
  roof(chunk, at(0, high + 2.1, 0), half * 2 + 1.7, half * 2 + 1.7, 1.3, true); blocks.add(x, z, half * 2 + .3, half * 2 + .3, high, turn);
}

export function fort({ chunk, blocks, f, drum, cone, ok }: Yard) {
  const spot = (lx: number, lz: number) => f.at(lx, lz); const yard = (lx: number, lz: number, w: number, d: number) => Math.abs(lx) < 21 + w / 2 && Math.abs(lz) < 13 + d / 2;
  // 望楼先占地方：东西各一座
  for (const s of [1, -1]) for (const [lx, lz] of [[.3, -.16], [.3, .1], [.24, .2], [.2, -.24]]) { const [x, z] = spot(s * f.w * lx, f.d * lz); if (yard(s * f.w * lx, f.d * lz, 5, 5) || !ok(x, z, 6, 6)) continue; lookout(chunk, blocks, x, z, f.turn); break; }
  // 粮仓：东头一片圆窖，草顶
  for (let lx = f.w * .24; lx < f.w / 2; lx += 9) for (let lz = -f.d * .32; lz < f.d * .34; lz += 9) { const [x, z] = spot(lx, lz); if (!ok(x, z, 7, 7)) continue; chunk.put('drum', drum, 'white', place(x, 0, z, 0, 2.7, 1.5, 2.7)); chunk.put('cone', cone, 'thatch', place(x, 1.5, z, 0, 3.4, 2.4, 3.4)); blocks.roof(x, z, 5.4, 5.4, 0, 0, 1.5, { eave: 1.5, half: 2.7, round: true }); blocks.roof(x, z, 6.8, 6.8, 0, 1.5, 3.9, { eave: 1.5, half: .05, round: true }); }
  // 营房：一排排长屋，门都朝南
  for (let lz = -f.d / 2 + 12; lz < f.d / 2 - 8; lz += 12.5) for (let lx = -f.w / 2 + 14; lx < f.w * .24; lx += 23) for (const w of [19, 13]) { if (yard(lx, lz, w, 5)) continue; const [x, z] = spot(lx, lz); if (!ok(x, z, w + 2.4, 7)) continue; hall(chunk, blocks, x, 0, z, w, 4.8, 2.9, f.turn, { base: .3, over: .9, hip: false, columns: false, paint: 'shop' }); break; }
}
