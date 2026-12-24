/** 街上停着、走着的车和牲口。哪朝用什么：汉到南北朝多是牛车；唐朝长安、洛阳有马、驴，西域来的商队牵骆驼；
 *  宋朝缺马，拉货靠牛和驴（《东京梦华录》写的太平车、独轮车）；明朝多是驴和小车。样子是示意。
 *  只挑空地摆：四周都留得出一人多宽的路，不占大街正中，不堵城门。没下载到物件时什么也不摆。 */
import * as THREE from 'three';
import type { Point } from './city-model';
import { place, type Chunk, type Era } from './walk-parts';
import { hasProps, luckAt, setProp } from './walk-props';
import type { Blocks } from './walk-space';

type Beast = 'ox' | 'donkey' | 'horse' | 'camel';
const GEAR: Record<Beast, string> = { ox: 'ox-yoke', donkey: 'donkey-pack', horse: 'horse-saddle', camel: 'camel-pack' };
/** 每朝：拉车的、驮货或骑乘的牲口（多写几遍就多见几回），有没有独轮车。 */
const HABIT: Record<Era, { pull: Beast[]; carry: Beast[]; barrow: boolean }> = {
  han: { pull: ['ox'], carry: ['horse', 'horse', 'ox'], barrow: false }, jin: { pull: ['ox'], carry: ['ox', 'horse', 'donkey'], barrow: true },
  tang: { pull: ['ox'], carry: ['horse', 'horse', 'donkey', 'camel'], barrow: true }, song: { pull: ['ox', 'donkey'], carry: ['donkey'], barrow: true }, ming: { pull: ['donkey', 'ox'], carry: ['donkey', 'donkey', 'horse'], barrow: true },
};
type Ask = { era: Era; axis: Point[] | null; /** 大街半宽。 */ lane: number; fronts: Array<[number, number, number]>; gates: Point[]; start: Point; blocks: Blocks; plot: (x: number, z: number) => Chunk; /** 这一圈是平地，没有水、没有台子。 */ level: (x: number, z: number, r: number) => boolean };

export function makeTraffic({ era, axis, lane, fronts, gates, start, blocks, plot, level }: Ask) {
  if (!hasProps()) return; const habit = HABIT[era]; const one = <T>(list: T[], luck: number) => list[Math.floor(luck * list.length)]; const ROOM = 1.15;
  /** 顺着大街摆的长东西：两边贴树近一点不要紧，大街正中总是空的。 */
  const along = (x: number, z: number, turn: number, back: number, front: number, r: number) => gates.every((at) => Math.hypot(at[0] - x, at[1] - z) > 25) && Math.hypot(start[0] - x, start[1] - z) > 12 && Array.from({ length: 7 }, (_, i) => -back + ((back + front) * i) / 6).every((far) => { const [px, pz] = ahead(x, z, turn, far); return blocks.free(px, pz, r) && level(px, pz, r); });
  const clear = (x: number, z: number, r: number) => blocks.free(x, z, r + ROOM) && level(x, z, r + ROOM) && gates.every((at) => Math.hypot(at[0] - x, at[1] - z) > 22 + r) && Math.hypot(start[0] - x, start[1] - z) > 9 + r;
  /** 从 (x, z) 朝 turn 方向往前 far 米。 */
  const ahead = (x: number, z: number, turn: number, far: number): Point => [x + Math.sin(turn) * far, z + Math.cos(turn) * far];
  const beast = (kind: Beast, x: number, z: number, turn: number, geared = true) => { const at = place(x, 0, z, turn); const chunk = plot(x, z); setProp(chunk, kind, at); if (geared) setProp(chunk, GEAR[kind], at); const [cx, cz] = ahead(x, z, turn, .25); blocks.add(cx, cz, .8, 2.2, 1.45, turn); };
  const wheels = (name: 'wagon' | 'barrow', x: number, z: number, turn: number, loaded: boolean) => {
    const at = place(x, 0, z, turn); const chunk = plot(x, z); setProp(chunk, name, at); if (loaded) setProp(chunk, `${name}-load`, at); (name === 'wagon' ? [[.66, .78, -.12], [-.66, .78, -.12]] : [[0, .46, .12]]).forEach(([a, b, c]) => setProp(chunk, `${name}-wheel`, new THREE.Matrix4().multiplyMatrices(at, place(a, b, c))));
    blocks.add(x, z, name === 'wagon' ? 1.75 : 1.3, name === 'wagon' ? 3 : 2.4, 1.35, turn);
  };
  /** 一辆大车连拉车的：前后占 5 米半，车把式不另画。 */
  const team = (x: number, z: number, turn: number, luck: number, street = false) => { if (street ? !along(x, z, turn, 1.6, 4.4, 1.2) : !clear(...ahead(x, z, turn, 1.3), 2.7)) return false; wheels('wagon', x, z, turn, luck < .8); beast(one(habit.pull, (luck * 7) % 1), ...ahead(x, z, turn, 2.85), turn); return true; };
  // 大街：靠右手边顺着走，隔几十米才有一样。
  if (axis) for (let i = 1; i < axis.length; i += 1) {
    const [a, b] = [axis[i - 1], axis[i]]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]; const heading = Math.atan2(ux, uz);
    for (let s = 24; s < long - 12; s += 26) for (const side of [1, -1]) {
      const luck = luckAt(a[0] + ux * s, a[1] + uz * s, side + 2.3); if (luck > .5) continue; const off = Math.max(3, lane * .36); const [x, z] = [a[0] + ux * s - uz * off * side, a[1] + uz * s + ux * off * side]; const turn = side > 0 ? heading : heading + Math.PI; const roll = luckAt(x, z);
      if (luck < .16) team(x, z, turn, roll, true); else if (luck < .28 && habit.barrow) { if (along(x, z, turn, 1.4, 1.2, .9)) wheels('barrow', x, z, turn, true); } else { const kind = one(habit.carry, roll); const file = kind === 'camel' ? 3 : 1; for (let q = 0; q < file; q += 1) { const [px, pz] = ahead(x, z, turn, -q * 4.6); if (along(px, pz, turn, .9, 1.4, .75)) beast(kind, px, pz, turn); } }
    }
  }
  // 铺子门前：歇脚的牲口、卸货的小车，顺着街沿停。
  fronts.forEach(([fx, fz, turn]) => {
    const luck = luckAt(fx, fz, 3.1); if (luck > .16) return; for (const out of [3, 3.8, 4.6]) { const [x, z] = ahead(fx, fz, turn, out); const way = turn + (luckAt(x, z) < .5 ? 1 : -1) * (Math.PI / 2);
      if (luck < .045) { if (team(x, z, way, luckAt(x, z, 2))) return; } else if (clear(x, z, 1.4)) { if (luck < .09 && habit.barrow) wheels('barrow', x, z, way, true); else beast(one(habit.carry, luckAt(x, z, 2)), x, z, way); return; } }
  });
}
