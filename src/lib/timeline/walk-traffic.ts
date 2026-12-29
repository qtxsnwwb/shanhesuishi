/** 街上停着、走着的车和牲口。哪朝用什么：汉到南北朝多是牛车；唐朝长安、洛阳有马、驴，西域来的商队牵骆驼；
 *  宋朝缺马，拉货靠牛和驴（《东京梦华录》写的太平车、独轮车）；明朝多是驴和小车。样子是示意。
 *  只挑空地摆：四周都留得出一人多宽的路，不占大街正中，不堵城门。没下载到物件时什么也不摆。 */
import * as THREE from 'three';
import type { Point } from './city-model';
import { place, type Chunk, type Era } from './walk-parts';
import { hasProps, luckAt, setProp } from './walk-props';
import { lineGap, type Blocks, type Frame } from './walk-space';

type Beast = 'ox' | 'donkey' | 'horse' | 'camel';
const GEAR: Record<Beast, string> = { ox: 'ox-yoke', donkey: 'donkey-pack', horse: 'horse-saddle', camel: 'camel-pack' };
/** 每朝：拉车的、驮货或骑乘的牲口（多写几遍就多见几回），有没有独轮车。 */
const HABIT: Record<Era, { pull: Beast[]; carry: Beast[]; barrow: boolean }> = {
  han: { pull: ['ox'], carry: ['horse', 'horse', 'ox'], barrow: false }, jin: { pull: ['ox'], carry: ['ox', 'horse', 'donkey'], barrow: true },
  tang: { pull: ['ox'], carry: ['horse', 'horse', 'donkey', 'camel'], barrow: true }, song: { pull: ['ox', 'donkey'], carry: ['donkey'], barrow: true }, ming: { pull: ['donkey', 'ox'], carry: ['donkey', 'donkey', 'horse'], barrow: true },
};
type Ask = { era: Era; axis: Point[] | null; /** 大街半宽。 */ lane: number; /** 另外几条走车马的街：中线、半宽。 */ streets?: Array<{ line: Point[]; half: number }>; fronts: Array<[number, number, number]>; gates: Point[]; start: Point; blocks: Blocks; /** 市场的地界。 */ markets: Frame[]; /** 开庙会的寺：院子里两边摆摊，正中的甬道空着。 */ fairs?: Frame[]; plot: (x: number, z: number) => Chunk; /** 这一圈是平地，没有水、没有台子。 */ level: (x: number, z: number, r: number) => boolean; /** 宫里、衙门里，不停车马，不摆摊。 */ closed: (x: number, z: number) => boolean };

/** 返回新摆的摊子（站在哪、朝哪边，行人会往那里凑），和车把式、牵牲口的人该站的地方。 */
export function makeTraffic({ era, axis, lane, streets = [], fronts, gates, start, blocks, markets, fairs = [], plot, level, closed }: Ask): { stalls: Array<[number, number, number]>; drivers: Array<[number, number, number]> } {
  const stalls: Array<[number, number, number]> = []; const drivers: Array<[number, number, number]> = []; if (!hasProps()) return { stalls, drivers }; const habit = HABIT[era]; const one = <T>(list: T[], luck: number) => list[Math.floor(luck * list.length)]; const ROOM = 1.15;
  /** 顺着大街摆的长东西：两边贴树近一点不要紧，大街正中总是空的。 */
  const along = (x: number, z: number, turn: number, back: number, front: number, r: number) => !closed(x, z) && gates.every((at) => Math.hypot(at[0] - x, at[1] - z) > 25) && Math.hypot(start[0] - x, start[1] - z) > 12 && Array.from({ length: 7 }, (_, i) => -back + ((back + front) * i) / 6).every((far) => { const [px, pz] = ahead(x, z, turn, far); return blocks.free(px, pz, r) && level(px, pz, r); });
  const clear = (x: number, z: number, r: number) => !closed(x, z) && blocks.free(x, z, r + ROOM) && level(x, z, r + ROOM) && gates.every((at) => Math.hypot(at[0] - x, at[1] - z) > 22 + r) && Math.hypot(start[0] - x, start[1] - z) > 9 + r;
  /** 从 (x, z) 朝 turn 方向往前 far 米。 */
  const ahead = (x: number, z: number, turn: number, far: number): Point => [x + Math.sin(turn) * far, z + Math.cos(turn) * far];
  const beast = (kind: Beast, x: number, z: number, turn: number, geared = true) => { const at = place(x, 0, z, turn); const chunk = plot(x, z); setProp(chunk, kind, at); if (geared) setProp(chunk, GEAR[kind], at); const [cx, cz] = ahead(x, z, turn, .25); blocks.add(cx, cz, .8, 2.2, 1.45, turn); const [hx, hz] = ahead(x, z, turn, .75); drivers.push([hx + Math.cos(turn) * .95, hz - Math.sin(turn) * .95, turn]); };
  const wheels = (name: 'wagon' | 'barrow', x: number, z: number, turn: number, loaded: boolean) => {
    const at = place(x, 0, z, turn); const chunk = plot(x, z); setProp(chunk, name, at); if (loaded) setProp(chunk, `${name}-load`, at); (name === 'wagon' ? [[.66, .78, -.12], [-.66, .78, -.12]] : [[0, .46, .12]]).forEach(([a, b, c]) => setProp(chunk, `${name}-wheel`, new THREE.Matrix4().multiplyMatrices(at, place(a, b, c))));
    blocks.add(x, z, name === 'wagon' ? 1.75 : 1.3, name === 'wagon' ? 3 : 2.4, 1.35, turn); if (name === 'barrow') drivers.push([...ahead(x, z, turn, -1.65), turn]);
  };
  /** 一辆大车连拉车的：前后占 5 米半，车把式不另画。 */
  const team = (x: number, z: number, turn: number, luck: number, street = false) => { if (street ? !along(x, z, turn, 1.6, 4.4, 1.2) : !clear(...ahead(x, z, turn, 1.3), 2.7)) return false; wheels('wagon', x, z, turn, luck < .8); beast(one(habit.pull, (luck * 7) % 1), ...ahead(x, z, turn, 2.85), turn); return true; };
  // 大街：靠右手边顺着走，隔几十米才有一样。
  for (const { line, half } of [...(axis ? [{ line: axis, half: lane }] : []), ...streets]) for (let i = 1; i < line.length; i += 1) {
    const wide = line === axis; const [a, b] = [line[i - 1], line[i]]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]; const heading = Math.atan2(ux, uz);
    for (let s = 24; s < long - 12; s += wide ? 26 : 15) for (const side of [1, -1]) {
      const luck = luckAt(a[0] + ux * s, a[1] + uz * s, side + 2.3); if (luck > .5) continue; const off = wide ? Math.max(3, half * .36) : half * .45; const [x, z] = [a[0] + ux * s - uz * off * side, a[1] + uz * s + ux * off * side]; const turn = side > 0 ? heading : heading + Math.PI; const roll = luckAt(x, z);
      if (luck < .16) team(x, z, turn, roll, true); else if (luck < .28 && habit.barrow) { if (along(x, z, turn, 1.4, 1.2, .9)) wheels('barrow', x, z, turn, true); } else { const kind = one(habit.carry, roll); const file = kind === 'camel' ? 3 : 1; for (let q = 0; q < file; q += 1) { const [px, pz] = ahead(x, z, turn, -q * 4.6); if (along(px, pz, turn, .9, 1.4, .75)) beast(kind, px, pz, turn); } }
    }
  }
  // 铺子门前：歇脚的牲口、卸货的小车，顺着街沿停。
  fronts.forEach(([fx, fz, turn]) => {
    const luck = luckAt(fx, fz, 3.1); if (luck > .16) return; for (const out of [3, 3.8, 4.6]) { const [x, z] = ahead(fx, fz, turn, out); const way = turn + (luckAt(x, z) < .5 ? 1 : -1) * (Math.PI / 2);
      if (luck < .045) { if (team(x, z, way, luckAt(x, z, 2))) return; } else if (clear(x, z, 1.4)) { if (luck < .09 && habit.barrow) wheels('barrow', x, z, way, true); else beast(one(habit.carry, luckAt(x, z, 2)), x, z, way); return; } }
  });
  // 市里的空地：散摊、地摊、担子，四周都留出走道；大街正中不摆。
  markets.forEach((f) => { const GAP = 7.6; for (let lx = -f.w / 2 + 5; lx < f.w / 2 - 4; lx += GAP) for (let lz = -f.d / 2 + 5; lz < f.d / 2 - 4; lz += GAP) {
    if (Math.hypot(lx, lz) < 10) continue; /* 正中是「直接到」的落脚点，摊棚会挡住视线 */ const luck = luckAt(...f.at(lx, lz), 1.7); if (luck > .84) continue; const [x, z] = f.at(lx + (luckAt(lx, lz, 2) - .5) * 2.4, lz + (luckAt(lx, lz, 3) - .5) * 2.4); if ((axis && lineGap(axis, x, z) < lane * .55) || !clear(x, z, 1.7)) continue;
    const turn = f.turn + Math.floor(luckAt(x, z, 4) * 4) * (Math.PI / 2) + (luckAt(x, z, 5) - .5) * .24; if (luck > .72) { if (habit.barrow && luck > .79) wheels('barrow', x, z, turn, true); else beast(one(habit.carry, luckAt(x, z, 2)), x, z, turn); continue; } /* 刚赶到市里的牲口、小车 */ const chunk = plot(x, z); const put = (name: string, side: number, out: number, y = 0, spin = 0) => { const [px, pz] = [x + Math.cos(turn) * side + Math.sin(turn) * out, z - Math.sin(turn) * side + Math.cos(turn) * out]; setProp(chunk, name, place(px, y, pz, turn + spin)); };
    const wares = ['wares-pottery', 'wares-food', 'wares-sundry'][Math.floor(luckAt(x, z, 6) * 3)];
    if (luck < .40) { put('booth', 0, 0); put(wares, 0, 0, .757); if (luck < .2) put('basket', 1.7, .5); if (luck < .1) put('sack-pile', -1.9, -.2, 0, 1); blocks.add(x, z, 2.7, 1.1, .8, turn); stalls.push([x + Math.sin(turn) * .6, z + Math.cos(turn) * .6, turn]); }
    else if (luck < .62) { ['basket-fruit', 'tray', 'basket-greens', 'cloth-bolts'].forEach((name, i) => { if (luckAt(x + i, z, 7) < .75) put(name, (i - 1.5) * .72, (i % 2) * .22, 0, i); }); blocks.add(x, z, 2.8, .8, .45, turn); stalls.push([x, z, turn]); }
    else { ['jar', 'vat', 'jar', 'pot', 'sack-open'].forEach((name, i) => { if (luckAt(x, z + i, 8) < .8) put(name, (i % 3 - 1) * .85, i > 2 ? .75 : 0, 0, i * 2); }); blocks.add(x, z + 0, 2.4, 1.5, .7, turn); }
  } });
  // 庙会：「百货摆满院子」。棚子、地摊沿甬道两边朝里摆，贴着殿和树的不摆；大殿背后那一进从山门看不见，也不摆
  fairs.forEach((f) => { for (let lz = -f.d / 2 + 2.5; lz < f.d / 2 - 2; lz += 4.2) if (lz > 0) for (const side of [-1, 1]) for (const out of [4.2, 7.6]) {
    const lx = side * out; if (Math.abs(lx) > f.w / 2 - 2) continue; const [x, z] = f.at(lx, lz); const luck = luckAt(x, z, 1.7); if (luck > .9 || closed(x, z) || !blocks.free(x, z, 1.75) || !level(x, z, 1.75)) continue; const turn = f.turn - side * (Math.PI / 2) + (luckAt(x, z, 5) - .5) * .14; const chunk = plot(x, z);
    const put = (name: string, along_: number, deep: number, y = 0, spin = 0) => { const [px, pz] = [x + Math.cos(turn) * along_ + Math.sin(turn) * deep, z - Math.sin(turn) * along_ + Math.cos(turn) * deep]; setProp(chunk, name, place(px, y, pz, turn + spin)); };
    if (luck < .5) { put('booth', 0, 0); put(['wares-pottery', 'wares-food', 'wares-sundry'][Math.floor(luckAt(x, z, 6) * 3)], 0, 0, .757); blocks.add(x, z, 2.7, 1.1, .8, turn); stalls.push([x + Math.sin(turn) * .6, z + Math.cos(turn) * .6, turn]); }
    else { ['basket-fruit', 'cloth-bolts', 'tray', 'basket-greens'].forEach((name, i) => { if (luckAt(x + i, z, 7) < .85) put(name, (i - 1.5) * .72, (i % 2) * .22, 0, i); }); blocks.add(x, z, 2.8, .8, .45, turn); stalls.push([x, z, turn]); }
  } });
  return { stalls, drivers };
}
