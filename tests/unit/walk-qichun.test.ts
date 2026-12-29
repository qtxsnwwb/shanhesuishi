// 绮春园：零件齐不齐，名胜从宫门走不走得到（凤麟洲要坐船），人站的地方是不是空地，话有没有出处。
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES, walkStart } from '../../src/lib/timeline/cities';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { joinKits, markPieces, marksFiles, useMarks } from '../../src/lib/timeline/walk-marks';
import { qichunFerry, QICHUN_FIRST, QICHUN_POSTS, QICHUN_WORDS } from '../../src/lib/timeline/walk-qichun';
import plan from '../../src/lib/timeline/walk-qichun-plan.json';
import { findWay, sightsOf } from '../../src/lib/timeline/walk-sights';
import { toWalk } from '../../src/lib/timeline/walk-space';
import { buildYmy, realSize } from '../../src/lib/timeline/walk-ymy';

const ISLES = ['凤麟洲', '凤麟洲两岛', '绣漪轩'];
const city = realSize(CITIES.find((item) => item.name === '绮春园')!); let world: ReturnType<typeof buildYmy>;
beforeAll(async () => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
  useMarks(joinKits(await Promise.all(marksFiles(city).map(async (name) => { const raw = readFileSync(`public/walk/${name}.bin`); return readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); }))));
  world = buildYmy(city, 0);
}, 120_000);

describe('绮春园', () => {
  it('摆出来的每一件都有零件，没有缺的', () => {
    const parts = new Set([...city.walk!.marks!.map(({ part }) => part), ...plan.spots.map(({ part }) => part), ...plan.rocks.map(([part]) => part as string)]);
    expect([...parts].filter((part) => !markPieces(part).length)).toEqual([]);
  });
  it('名胜不重名，从宫门都走得到，凤麟洲先带到码头', async () => {
    const list = sightsOf(city, 0, world); const lost: string[] = []; const start = toWalk(walkStart(city, 0)); expect(new Set(list.map(({ name }) => name)).size).toBe(list.length);
    for (const name of ['绮春园宫门', '迎晖殿', '敷春堂', '展诗应律', '庆乐升平戏台', '涵秋馆', '四宜书屋', '澄心堂', '正觉寺山门', '文殊亭', '最上楼', '凤麟洲', '清夏斋', '延寿寺', '延英论道', '含晖楼', '招凉榭', '畅和堂', '绿满轩', '天心水面', '畅惠轩', '喜雨山房']) expect(list.some((one) => one.name === name), name).toBe(true);
    for (const sight of list) {
      const pier = world.ferry?.(start, sight.stand); expect(Boolean(pier), sight.name).toBe(ISLES.includes(sight.name)); await new Promise((done) => { setTimeout(done, 1); });
      const way = findWay(world, start, pier ? { ...sight, stand: pier, away: (x: number, z: number) => Math.max(0, Math.hypot(x - pier[0], z - pier[1]) - 2.5) } : sight).work(9e9); if (!way?.length) lost.push(sight.name);
    }
    expect(lost).toEqual([]);
  }, 600_000);
  it('西路几处都是真的房子，不再是只写名字的空地', () => {
    const quiet = (city.zones ?? []).filter(({ mute }) => mute).map(({ name }) => name); ['清夏斋', '含晖楼', '畅和堂', '天心水面'].forEach((name) => { expect(quiet, name).not.toContain(name); expect(city.walk!.marks!.some((mark) => mark.name === name), name).toBe(true); });
  });
  it('从凤麟洲回来，先走到岛上的码头', () => { const home = qichunFerry([-175, 942], [-218, 1400])!; expect(world.blocks.free(home[0], home[1], .3)).toBe(true); expect(qichunFerry([-218, 1400], [-308, 984])).toBeNull(); });
  it('留给人物的地方都是空地，也不在水里', () => {
    const bad = QICHUN_POSTS.flatMap(({ doing, at, walk = [] }) => [at, ...walk].filter(([x, z]) => !world.blocks.free(x, z, .3) || world.wet(x, z)).map((spot) => [doing, spot]));
    expect(bad).toEqual([]); expect(world.blocks.free(QICHUN_FIRST.x, QICHUN_FIRST.z, .3)).toBe(true);
  });
  it('话都不长，句句有出处', () => { QICHUN_WORDS.forEach(({ says }) => says.forEach(([text, source]) => { expect(text.length).toBeLessThan(60); expect(source.length).toBeGreaterThan(5); })); });
});
