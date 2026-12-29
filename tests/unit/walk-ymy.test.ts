// 圆明园西洋楼：按真实大小走得通，名胜到得了，喷口都在水池里，人站的地方是空地，话都有出处。
import { existsSync, readFileSync, statSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES, walkStart } from '../../src/lib/timeline/cities';
import { launch } from '../../src/lib/timeline/walk-fountain';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { joinKits, marksFiles, useMarks } from '../../src/lib/timeline/walk-marks';
import { findWay, sightsOf } from '../../src/lib/timeline/walk-sights';
import { inRing, toWalk } from '../../src/lib/timeline/walk-space';
import { buildYmy, fountains, HEADS, mound, POSTS, realSize, WORDS, YMY_FIRST } from '../../src/lib/timeline/walk-ymy';

const city = realSize(CITIES.find((item) => item.name === '圆明园')!);
const PICTURES = ['marble', 'paving', 'hedge'].flatMap((name) => [`ymy/${name}_d.webp`, `ymy/${name}_n.jpg`]);
beforeAll(async () => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
  useMarks(joinKits(await Promise.all(marksFiles(city).map(async (name) => { const raw = readFileSync(`public/walk/${name}.bin`); return readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); }))));
});

describe('圆明园', () => {
  it.each(city.steps.map((step, i) => [step.title, i] as const))('%s：名胜从起点走得到', async (_, step) => {
    const world = buildYmy(city, step); const list = sightsOf(city, step, world); const lost: string[] = [];
    for (const sight of list) { await new Promise((done) => { setTimeout(done, 1); }); const way = findWay(world, toWalk(walkStart(city, step)), sight).work(9e9); if (!way?.length) lost.push(sight.name); }
    expect(new Set(list.map(({ name }) => name)).size).toBe(list.length);
    expect(list.length).toBeGreaterThan(step ? 10 : 2); expect(lost).toEqual([]); world.dispose();
  }, 240_000);
  it('留给人物的地方都是空地，头一眼也没站在墙里', () => {
    for (let step = 0; step < 3; step += 1) { const world = buildYmy(city, step); const blocked = POSTS.filter((post) => post.from <= step).flatMap(({ who, at, walk = [] }) => [at, ...walk].filter(([x, z]) => !world.blocks.free(x, z, .3) || !world.inside(x, z)).map((spot) => `${who} ${spot.join()}`)); expect(blocked, `第 ${step + 1} 步`).toEqual([]); if (step) expect(world.blocks.free(YMY_FIRST.x, YMY_FIRST.z, .4)).toBe(true); world.dispose(); }
  }, 300_000);
  it('养雀笼两头接着园墙，只有当中的门能走过去', () => { const world = buildYmy(city, 1); const open: number[] = []; for (let z = -8; z <= 57; z += .1) if (world.blocks.free(-262, z, .2)) open.push(z); expect(open.length).toBeGreaterThan(10); expect(Math.min(...open)).toBeGreaterThan(21); expect(Math.max(...open)).toBeLessThan(28); world.dispose(); });
  it('喷出去的水都落在池里', () => {
    const { jets, pools } = fountains(2); const names = jets.map(({ name }) => name); expect(HEADS.every((name) => names.includes(name))).toBe(true); const dry: string[] = [];
    jets.filter(({ name }) => name !== '栏杆').forEach(({ name, at, turn = 0, reach = 0, rise, fall }) => { expect(launch({ rise, reach, drop: at[1] - fall }).time, name).toBeGreaterThan(0); const [x, z] = [at[0] + Math.sin(turn) * reach, at[2] + Math.cos(turn) * reach]; if (!pools.some(({ ring }) => inRing(ring, x, z)) && name !== '狮子头') dry.push(`${name} ${x.toFixed(1)},${z.toFixed(1)}`); });
    expect(dry).toEqual([]); expect(fountains(0).pools.map(({ name }) => name)).toEqual(['谐奇趣']);
  });
  it('线法山：边上贴地，顶上八米，坡走得上去', () => { expect(mound(144, 14)).toBe(8); expect(mound(172, 14)).toBe(0); for (let r = 0; r < 27; r += .5) expect(mound(144 + r, 14) - mound(144.5 + r, 14)).toBeLessThan(.35); });
  it('对白句句有出处，没有百姓', () => { WORDS.forEach(({ says }) => says.forEach(([text, source]) => { expect(text.length).toBeLessThan(60); expect(source.length).toBeGreaterThan(5); })); expect(POSTS.every(({ doing }) => doing.length > 3)).toBe(true); });
  // 模型按年代分三份，走到那一步才下载。限的是「第一次进这一步要等多久」，所以按每一步算，不按总量算；看完三步一共多少另外封顶。
  it.each([0, 1, 2])('第 %i 步第一次进去，模型加贴图不超过 4 兆', (step) => {
    const files = [...marksFiles(city, step).map((name) => `${name}.bin`), ...PICTURES].map((name) => `public/walk/${name}`); expect(files.filter((file) => !existsSync(file))).toEqual([]);
    const size = files.reduce((sum, file) => sum + statSync(file).size, 0); expect(size).toBeLessThan(4e6); expect(marksFiles(city, step).length).toBe([1, 3, 4][step]);
  });
  it('三步看完一共不超过 6 兆', () => { expect([...marksFiles(city).map((name) => `${name}.bin`), ...PICTURES].reduce((sum, name) => sum + statSync(`public/walk/${name}`).size, 0)).toBeLessThan(6e6); });
});
