/** 园林里的石头。唐以后摆太湖石（白居易写过《太湖石记》），一块立峰，脚边散几块；唐以前叠黄石。
 *  唐以后的用太湖石那一套（walk-stone.ts：立、卧、敦、墩）；没下载到才用 scripts/walk/blender/props_trees.py 捏的 taihu1、taihu2。黄石堆 heap1、heap2 也在那里。摆在哪、什么模样都是示意。 */
import { place, type Chunk, type Era } from './walk-parts';
import { luckAt, pieces, setProp } from './walk-props';

/** 同一种石头有几个样子，按位置挑一个，左右挨着的不会一个模子。 */
const SORTS: Record<string, string[]> = { 太湖立: ['太湖立', '太湖立乙', '太湖立丙'], 太湖卧: ['太湖卧', '太湖卧乙'], 太湖敦: ['太湖敦', '太湖敦乙'] };
export const rockOf = (kind: string, x: number, z: number) => { const list = SORTS[kind]; return list ? list[Math.floor(luckAt(x * 1.7 + 3, z * 1.3, 21) * list.length) % list.length] : kind; };

/** size 是 1 到 2.6。 */
export function gardenRock(chunk: Chunk, x: number, z: number, spin: number, size: number, era: Era) {
  const late = era !== 'han' && era !== 'jin'; const luck = luckAt(x, z, 5); const carved = late && pieces('太湖立').length > 0; const k = .72 + (size - 1) * .32; const name = carved ? (luck < .34 ? '太湖立' : luck < .74 ? '太湖卧' : '太湖敦') : late ? (luck < .34 ? 'taihu1' : luck < .74 ? 'taihu2' : 'heap1') : luck < .55 ? 'heap1' : 'heap2';
  const wide = name === '太湖敦' ? k * 1.35 : k; setProp(chunk, rockOf(name, x, z), place(x, -.04, z, spin, wide, wide * (.9 + luckAt(x, z, 7) * .22), wide));
  for (let i = 0; i < 2; i += 1) { const a = spin + 1.3 + i * 2.2 + luckAt(x, z, 9 + i); const far = (1.25 + luckAt(z, x, 9 + i) * .7) * k; const own = .55 + luckAt(x, z, 13 + i) * .5; setProp(chunk, carved ? (i ? '太湖墩' : rockOf('太湖敦', z, x)) : i ? 'rock2' : 'rock1', place(x + Math.sin(a) * far, carved ? -.1 : -.03, z + Math.cos(a) * far, a * 3, own, own, own)); }
}
