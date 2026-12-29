import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { bank, bumps, HALF, makePunts, moorings } from '../../src/lib/timeline/walk-boat';
import { buildWorld, type WalkWorld } from '../../src/lib/timeline/walk-world';
import { buildYmy, isYmy } from '../../src/lib/timeline/walk-ymy';

/** 测试里没有网页，画布给个假的。 */
export const canvas = () => beforeAll(() => { const pen = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : key === 'getImageData' || key === 'createImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : () => ({ addColorStop() {} })), set: () => true }); vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) }); });
/** 停着的船：都浮在水上、不碰岸，互相不挤，人从岸上够得着。 */
export function moored(world: WalkWorld, name: string) {
  const list = moorings(world); const wrong: string[] = [];
  list.forEach((one, i) => {
    if (bumps(world, one.x, one.z, one.turn).n) wrong.push(`${name} 第 ${i} 条碰着东西`); if (!bank(world, one)) wrong.push(`${name} 第 ${i} 条上不了岸`);
    if (list.slice(i + 1).some((other) => Math.hypot(one.x - other.x, one.z - other.z) <= HALF * 2)) wrong.push(`${name} 第 ${i} 条挤着别的船`);
  });
  expect(wrong).toEqual([]); return list;
}
/** 匀着挑六条船各划二十秒：前进、后退、转弯都试，多半要划得开，船身始终在水里。 */
export function rowed(world: WalkWorld, name: string) {
  const punts = makePunts(world, () => [], true); const { list } = punts; const picks = [...new Set([0, 1, 2, 3, 4, 5].map((i) => Math.floor((i * list.length) / 6)))].filter((i) => i < list.length); let went = 0; const wrong: string[] = [];
  picks.forEach((i, k) => {
    const one = list[i]; const [x, z] = [one.x, one.z]; let far = 0; punts.board(one);
    for (let f = 0; f < 600; f += 1) { const at = punts.row(1 / 30, f * 33, f % 300 < 250 ? 1 : -1, f % 160 < 40 ? (k % 2 ? .7 : -.7) : 0, f > 400); far = Math.max(far, Math.hypot(one.x - x, one.z - z)); if (f % 30 === 0 && !(world.water(one.x, one.z) && Number.isFinite(at.foot))) { wrong.push(`${name} 第 ${i} 条划上了岸`); break; } }
    if (bumps(world, one.x, one.z, one.turn).n > 2) wrong.push(`${name} 第 ${i} 条卡在岸里`); if (far > 6) went += 1; punts.leave();
  });
  expect(wrong).toEqual([]); if (picks.length) expect(went / picks.length, `${name} 划得开的船`).toBeGreaterThanOrEqual(.5); punts.dispose();
}
/** 城按次序分几份，各用一个文件跑，好同时跑；一个年代一条，机器忙时才不会一条拖得太久。 */
export const boatsIn = (share: number, of: number) => describe.each(CITIES.filter((_, i) => i % of === share).map((city) => [city.name, city] as const))('%s', (name, city) => {
  const show = city.walk?.show ?? 0; const counts: number[] = [];
  it.each([...city.steps.keys()])('第 %i 步：停着的船上得去、划得动', (step) => { const world = isYmy(city) ? buildYmy(city, step) : buildWorld(city, step); counts.push(moored(world, `${name} ${step}`).length); if (step === show) rowed(world, `${name} ${step}`); world.dispose(); }, 180_000 /* 要先搭一座城，机器忙时很慢 */);
  it('有船可划', () => { console.log(name, counts.join(' ')); if (!isYmy(city)) expect(Math.max(...counts), `${name} 一条船也没有`).toBeGreaterThan(0); /* 西洋楼只有几方小水池，停不下船 */ });
});
