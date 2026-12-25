/** 园林里的石头。唐以后摆太湖石（白居易写过《太湖石记》），一块立峰，脚边散几块；唐以前叠黄石。
 *  石头由 scripts/walk/blender/props_trees.py 捏：太湖石 taihu1（立峰，高两米五）、taihu2（横的），黄石堆 heap1、heap2。摆在哪、什么模样都是示意。 */
import { place, type Chunk, type Era } from './walk-parts';
import { luckAt, setProp } from './walk-props';

/** size 是 1 到 2.6。 */
export function gardenRock(chunk: Chunk, x: number, z: number, spin: number, size: number, era: Era) {
  const late = era !== 'han' && era !== 'jin'; const luck = luckAt(x, z, 5); const k = .72 + (size - 1) * .32; const name = late ? (luck < .34 ? 'taihu1' : luck < .74 ? 'taihu2' : 'heap1') : luck < .55 ? 'heap1' : 'heap2';
  setProp(chunk, name, place(x, -.04, z, spin, k, k * (.9 + luckAt(x, z, 7) * .22), k));
  for (let i = 0; i < 2; i += 1) { const a = spin + 1.3 + i * 2.2 + luckAt(x, z, 9 + i); const far = (1.25 + luckAt(z, x, 9 + i) * .7) * k; const own = .55 + luckAt(x, z, 13 + i) * .5; setProp(chunk, i ? 'rock2' : 'rock1', place(x + Math.sin(a) * far, -.03, z + Math.cos(a) * far, a * 3, own, own, own)); }
}
