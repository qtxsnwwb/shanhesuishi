/** 汴京金明池的岸边：西岸、东岸的垂柳，东岸的彩棚，南岸朝北的临水殿，岸边停的船。
 *  出处是《东京梦华录》卷七「三月一日开金明池琼林苑」：进池门沿南岸往西走百余步，有一座朝北的临水殿，政和年间才改成土木的；
 *  西岸没有房子，只有垂杨蘸水；东岸靠水靠墙都是垂杨，两边搭着彩棚。殿的大小、柳树的疏密、停了几条船是示意；池中心的五殿和仙桥没有做。 */
import type { Point } from './city-model';
import { hall, place, seeded, tree, type Chunk, type TreeShapes } from './walk-parts';
import { luckAt, setProp } from './walk-props';
import type { Signed } from './walk-signs';
import type { Blocks } from './walk-space';

type Tools = { ring: Point[]; step: number; blocks: Blocks; trees: TreeShapes; plot: (x: number, z: number) => Chunk; signs: Signed[]; busy: (x: number, z: number, r: number) => boolean };

export function jinmingBank({ ring, step, blocks, trees, plot, signs, busy }: Tools) {
  const random = seeded(976); const xs = ring.map(([x]) => x); const zs = ring.map(([, z]) => z); const [x0, z0, x1, z1] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; // 自己一套随机数，不打乱别处的房子和行人
  const free = (x: number, z: number, r: number) => blocks.free(x, z, r) && !busy(x, z, r);
  // 柳树：东西两岸，隔六到十米一棵，离水三四米，偶尔空一段
  for (const [edge, out, end] of [[x0, -1, 6], [x1, 1, 24 /* 东南角是看池子的地方，让开 */]]) for (let z = z0 + 8; z < z1 - end; z += 6 + luckAt(edge, z) * 4) {
    if (luckAt(z, edge) < .14) continue; const x = edge + out * (3 + luckAt(z + 3, edge) * 1.4); if (!free(x, z, 1.6)) continue; tree(plot(x, z), trees, random, x, z, .85 + luckAt(x, z) * .4); blocks.add(x, z, .5, .5, 4);
  }
  // 东岸的彩棚，隔着柳树一溜排开，门脸朝水
  for (let z = z1 - 26; z > z0 + 40; z -= 17 + luckAt(z, 5) * 8) { const x = x1 + 8.4; if (free(x, z, 2.4) && setProp(plot(x, z), 'booth', place(x, 0, z, -Math.PI / 2))) blocks.add(x, z, 2.2, 2.6, 2.2); }
  const hx = x1 - 27; const hz = z1 + 5.6;
  if (step === 3 && free(hx, hz, 5)) { // 宋徽宗政和年间改成土木的殿；再早只是临时搭的彩幄
    hall(plot(hx, hz), blocks, hx, 0, hz, 13, 6.4, 3.7, Math.PI, { base: .9, over: 1.8, room: 'throne' });
    signs.push({ name: '临水殿', kind: '宫殿', text: '进池门沿南岸往西走百余步，就是这座朝北、对着水面的殿。皇帝在这里看龙舟争标、赐宴。早先每年临时搭彩色帐幕，政和年间（1111—1118 年）才改成土木的。殿的大小和样子是示意。见《东京梦华录》卷七。', x: hx, z: hz, turn: Math.PI / 2 + .12, sight: true, reach: 17, high: 7 });
  }
  // 停在南岸、东岸边上的船
  for (const [name, x, z, turn] of [['ferry', x1 - 41, z1 - 3.2, Math.PI / 2], ['ferry', x1 - 62, z1 - 4, Math.PI / 2 + .12], ['ferry', x1 - 3.4, z1 - 40, .08], ['barge', x1 - 74, z1 - 46, 1.1]] as const) setProp(plot(x, z), name, place(x, .02, z, turn));
}
