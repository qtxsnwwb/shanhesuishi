// 圆明园四十景·后湖九景：房子、名胜走得到，人站的地方是空地，桥两头接得上，话都有出处。
import { existsSync, readFileSync, statSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES, SITES, movedHash, walkPath, walkStart } from '../../src/lib/timeline/cities';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { joinKits, marksFiles, useMarks } from '../../src/lib/timeline/walk-marks';
import { findWay, sightsOf } from '../../src/lib/timeline/walk-sights';
import { heapAt, SIJING_FIRST, SIJING_POSTS, SIJING_WORDS } from '../../src/lib/timeline/walk-sijing';
import PLAN from '../../src/lib/timeline/walk-sijing-plan.json';
import { inRing, toWalk } from '../../src/lib/timeline/walk-space';
import { buildYmy, realSize } from '../../src/lib/timeline/walk-ymy';

const city = realSize(CITIES.find((item) => item.name === '圆明园四十景')!); let world: ReturnType<typeof buildYmy>;
beforeAll(async () => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
  useMarks(joinKits(await Promise.all(marksFiles(city).map(async (name) => { const raw = readFileSync(`public/walk/${name}.bin`); return readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); }))));
  world = buildYmy(city, 0);
}, 120_000);

describe('圆明园四十景', () => {
  it('和西洋楼是同一页的两片，旧链接的步数没变', () => {
    const home = SITES.find(({ name }) => name === '圆明园')!; expect(home.parts.map(({ tag }) => tag)).toEqual(['西洋楼', '四十景']); expect(home.move).toBeUndefined();
    expect(walkPath(home)).toBe('/c/圆明园/#walk-3'); expect(movedHash('#walk-3', 0, 3)).toBe('#walk-3'); expect(SITES.filter(({ name }) => name === '圆明园四十景')).toEqual([]);
  });
  it('名胜从起点走得到，九景都在', async () => {
    const list = sightsOf(city, 0, world); const lost: string[] = [];
    for (const sight of list) { await new Promise((done) => { setTimeout(done, 1); }); const way = findWay(world, toWalk(walkStart(city, 0)), sight).work(9e9); if (!way?.length) lost.push(sight.name); }
    expect(new Set(list.map(({ name }) => name)).size).toBe(list.length); expect(list.length).toBeGreaterThan(20); expect(lost).toEqual([]);
  }, 240_000);
  it('留给人物的地方都是空地，头一眼也没站在墙里', () => {
    const bad = SIJING_POSTS.flatMap(({ doing, at, walk = [] }) => [at, ...walk].filter(([x, z]) => !world.blocks.free(x, z, .3) || !world.inside(x, z)).map((spot) => [doing, spot]));
    expect(bad).toEqual([]); expect(world.blocks.free(SIJING_FIRST.x, SIJING_FIRST.z, .3)).toBe(true);
  });
  it('土山走得上去，山脚接着平地', () => { let steep = 0; let high = 0; for (let x = -250; x < 250; x += 1) for (let z = -210; z < 340; z += 1) { const y = heapAt(x, z); high = Math.max(high, y); steep = Math.max(steep, Math.abs(heapAt(x + 1, z) - y)); } expect(high).toBeGreaterThan(2.5); expect(high).toBeLessThan(8); expect(steep).toBeLessThan(1.3); });
  it('荷花留出行船的水道，不长到岸上', () => {
    const far = ([x, z]: number[], line: number[][]) => Math.min(...line.slice(1).map((b, i) => { const a = line[i]; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }));
    expect(PLAN.lotus.length).toBeGreaterThan(60); expect(PLAN.lotus.filter((at) => PLAN.boatways.some((line) => far(at, line) < 9))).toEqual([]);
    const pools = CITIES.find((item) => item.name === '圆明园四十景')!.zones.filter(({ kind }) => kind === 'water'); expect(PLAN.lotus.filter(([x, z]) => !pools.some(({ poly }) => inRing(poly!, x, z)))).toEqual([]);
  });
  it('对白句句有出处，没有百姓', () => { SIJING_WORDS.forEach(({ says }) => says.forEach(([text, source]) => { expect(text.length).toBeLessThan(60); expect(source.length).toBeGreaterThan(5); })); expect(SIJING_POSTS.every(({ who, doing }) => who && doing)).toBe(true); });
  it('第一次进去，模型加贴图不超过 4 兆', () => { const files = [...marksFiles(city).map((name) => `${name}.bin`), 'ymy/marble_d.webp', 'ymy/marble_n.jpg', 'ymy/paving_d.webp', 'ymy/paving_n.jpg', 'beijing/lattice_d.webp', 'beijing/lattice_n.webp'].map((name) => `public/walk/${name}`); expect(files.filter((file) => !existsSync(file))).toEqual([]); expect(files.reduce((sum, file) => sum + statSync(file).size, 0)).toBeLessThan(4e6); });
});
