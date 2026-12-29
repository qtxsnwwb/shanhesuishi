// 长春园：两批房子的零件齐不齐，名胜从宫门走不走得到，人站的地方是不是空地，话有没有出处。
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES, walkStart } from '../../src/lib/timeline/cities';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { joinKits, markPieces, marksFiles, useMarks } from '../../src/lib/timeline/walk-marks';
import { CHANGCHUN_FIRST, CHANGCHUN_POSTS, CHANGCHUN_WORDS } from '../../src/lib/timeline/walk-changchun';
import { findWay, sightsOf } from '../../src/lib/timeline/walk-sights';
import { toWalk } from '../../src/lib/timeline/walk-space';
import { buildYmy, realSize } from '../../src/lib/timeline/walk-ymy';

const HILLS = ['狮林主山', '熙春洞', '云林山', '小亭山'];
const city = realSize(CITIES.find((item) => item.name === '长春园')!); let world: ReturnType<typeof buildYmy>;
beforeAll(async () => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
  useMarks(joinKits(await Promise.all(marksFiles(city).map(async (name) => { const raw = readFileSync(`public/walk/${name}.bin`); return readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); }))));
  world = buildYmy(city, 0);
}, 120_000);

describe('长春园', () => {
  it('摆出来的每一件都有零件，没有缺的', () => { const parts = new Set(city.walk!.marks!.map(({ part }) => part)); expect([...parts].filter((part) => !HILLS.includes(part) && !markPieces(part).length)).toEqual([]); });
  it('名胜不重名，从宫门都走得到', async () => {
    const list = sightsOf(city, 0, world); const lost: string[] = []; expect(new Set(list.map(({ name }) => name)).size).toBe(list.length);
    for (const name of ['法慧寺', '琉璃塔', '宝相寺', '泽兰堂', '狮子林假山', '茜园', '映清斋', '鉴园', '如园', '东宫门']) expect(list.some((one) => one.name === name), name).toBe(true);
    for (const sight of list) { await new Promise((done) => { setTimeout(done, 1); }); const way = findWay(world, toWalk(walkStart(city, 0)), sight).work(9e9); if (!way?.length) lost.push(sight.name); }
    expect(lost).toEqual([]);
  }, 600_000);
  it('留给人物的地方都是空地，也不在水里', () => {
    const bad = CHANGCHUN_POSTS.flatMap(({ doing, at, walk = [] }) => [at, ...walk].filter(([x, z]) => !world.blocks.free(x, z, .3) || world.wet(x, z)).map((spot) => [doing, spot]));
    expect(bad).toEqual([]); expect(world.blocks.free(CHANGCHUN_FIRST.x, CHANGCHUN_FIRST.z, .3)).toBe(true);
  });
  it('话都不长，句句有出处', () => { CHANGCHUN_WORDS.forEach(({ says }) => says.forEach(([text, source]) => { expect(text.length).toBeLessThan(60); expect(source.length).toBeGreaterThan(5); })); });
});
