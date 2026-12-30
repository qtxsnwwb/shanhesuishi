// 颐和园：零件齐不齐，前山一层层走不走得上去，名胜从码头走不走得到，人站的地方是不是空地，话有没有出处；坡地不影响没有山的园子。
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES, SITES, stepPath, walkPath, walkStart } from '../../src/lib/timeline/cities';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { joinKits, markPieces, marksFiles, useMarks } from '../../src/lib/timeline/walk-marks';
import { linkNo } from '../../src/lib/timeline/capital-model';
import { isLive, readHash, walkHash } from '../../src/lib/timeline/city-model';
import { findWay, sightsOf } from '../../src/lib/timeline/walk-sights';
import { toWalk } from '../../src/lib/timeline/walk-space';
import { planAt, YIHE_FIRST, YIHE_POSTS, YIHE_WORDS } from '../../src/lib/timeline/walk-yihe';
import { ridge } from '../../src/lib/timeline/walk-yihe-hide';
import plan from '../../src/lib/timeline/walk-yihe-plan.json';
import { buildYmy, realSize } from '../../src/lib/timeline/walk-ymy';

const city = realSize(CITIES.find((item) => item.name === '颐和园')!); let world: ReturnType<typeof buildYmy>;
beforeAll(async () => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
  useMarks(joinKits(await Promise.all(marksFiles(city).map(async (name) => { const raw = readFileSync(`public/walk/${name}.bin`); return readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); }))));
  world = buildYmy(city, 1);
}, 120_000);
const foot = (x: number, z: number, from: number) => Math.max(world.ground(x, z, from), world.blocks.floor(x, z, from));

describe('颐和园', () => {
  it('摆出来的每一件都有零件，没有缺的', () => {
    const parts = new Set([...city.walk!.marks!.map(({ part }) => part), ...[0, 1].flatMap((step) => { const { spots, rocks, runs } = planAt(step) as { spots: Array<{ part: string }>; rocks: Array<[string]>; runs: Array<{ part: string }> }; return [...spots.map(({ part }) => part), ...rocks.map(([part]) => part), ...runs.map(({ part }) => part)]; })]);
    expect([...parts].filter((part) => !markPieces(part).length)).toEqual([]);
  });
  it('归在北京名下，年代写明，玉澜堂没有砌墙的说法', () => { expect(city.name).toBe('颐和园'); expect(JSON.stringify(city.walk)).toContain('墙还没有砌'); });
  it('前山一层比一层高：排云殿、德晖殿、佛香阁台、智慧海', () => {
    const levels = [foot(0, 97, 4), foot(0, 84, 7.4), foot(6, 47, 21.2), foot(0, 15.6, 41.4), foot(8, -38, 55.6)];
    [3.6, 7.2, 21, 41, 55.4].forEach((want, i) => expect(Math.abs(levels[i] - want), `第${i}层 ${levels[i]}`).toBeLessThan(.4)); expect(world.height(105, -48)).toBeGreaterThan(55);
  });
  it('名胜不重名，从码头都走得到，也不下水', async () => {
    const list = sightsOf(city, 1, world); const lost: string[] = []; const wet: string[] = []; const start = toWalk(walkStart(city, 1)); expect(new Set(list.map(({ name }) => name)).size).toBe(list.length);
    for (const name of ['云辉玉宇牌楼', '排云门', '排云殿', '德晖殿', '佛香阁', '佛香阁前看昆明湖', '转轮藏', '宝云阁铜亭', '众香界', '智慧海', '东宫门', '仁寿殿', '玉澜堂', '宜芸馆', '乐寿堂', '德和园大戏楼', '颐乐殿', '邀月门', '留佳亭', '寄澜亭', '秋水亭', '清遥亭', '石丈亭', '景福阁', '画中游', '听鹂馆', '写秋轩', '十七孔桥', '玉带桥', '涵虚堂', '龙王庙', '廓如亭', '铜牛', '文昌阁', '知春亭', '清晏舫', '荇桥', '绣漪桥', '景明楼旧址']) expect(list.some((one) => one.name === name), name).toBe(true);
    for (const sight of list) { await new Promise((done) => { setTimeout(done, 1); }); const pier = world.ferry?.(start, sight.stand); /* 岛上的先带到码头 */ const way = findWay(world, start, pier ? { ...sight, stand: pier, up: undefined, away: (x, z) => Math.max(0, Math.hypot(x - pier[0], z - pier[1]) - 2.5) } : sight).work(9e9); if (!way?.length) lost.push(sight.name); else if (way.some(([x, z]) => world.wet(x, z) && world.blocks.floor(x, z, 1) < .3)) wet.push(sight.name); }
    expect(lost).toEqual([]); expect(wet).toEqual([]);
  }, 900_000);
  it('留给人物的地方都是空地，脚下高低对得上，也不在水里', () => {
    const bad = YIHE_POSTS.filter(({ to = 99 }) => to >= 1).flatMap(({ doing, at, walk = [], up }) => [at, ...walk].filter(([x, z]) => { const feet = up ?? world.height(x, z); const [px, pz] = world.blocks.push(x, z, .3, feet + .05); return Math.hypot(px - x, pz - z) > .01 || (world.wet(x, z) && up === undefined) || (up !== undefined && Math.abs(foot(x, z, feet + .2) - feet) > .15); }).map((spot) => [doing, spot]));
    expect(bad).toEqual([]); expect(world.blocks.free(YIHE_FIRST.x, YIHE_FIRST.z, .3)).toBe(true);
  });
  it('湖上的桥：两头落在岸上，桥面走得过去，玉带桥两头往上翘', () => {
    const lost = plan.bridges.flatMap(({ x, z, turn, length, name }) => [1, -1].map((s) => [x + Math.cos(turn) * (length / 2 + 1.2) * s, z - Math.sin(turn) * (length / 2 + 1.2) * s]).filter(([a, b]) => world.wet(a, b)).map((at) => `${name} ${at}`)); expect(lost).toEqual([]);
    for (const { x, z, turn, length, beam } of plan.bridges) { let last = 0; for (let l = -length / 2 + .05; l < length / 2; l += .3) { const high = world.height(x + Math.cos(turn) * l, z - Math.sin(turn) * l); expect(Math.abs(high - last)).toBeLessThan(.38); expect(high).toBeGreaterThan(beam ? -.01 : 0); last = high; } }
    const jade = plan.bridges.find(({ name }) => name === '玉带桥')!; const at = (l: number) => world.height(jade.x + Math.cos(jade.turn) * l, jade.z - Math.sin(jade.turn) * l); expect(at(0)).toBeCloseTo(8.3, 1); expect(at(17)).toBeLessThan(.7);
  });
  it('西堤六座桥从北到南排着，远处的影子已经拿掉', () => { const six = ['界湖桥', '豳风桥', '玉带桥', '镜桥', '练桥', '柳桥'].map((name) => plan.bridges.find((one) => one.name === name)!.z); expect([...six].sort((a, b) => a - b)).toEqual(six); expect(JSON.stringify(city.walk!.marks)).not.toMatch(/桥影|堂影|舫影|阁影/); });
  it('话都不长，句句有出处', () => { YIHE_WORDS.forEach(({ says }) => says.forEach(([text, source]) => { expect(text.length).toBeLessThan(60); expect(source.length).toBeGreaterThan(5); })); });
  it('加了清漪园一步，老链接还指着 1896—1898 年，不写步数也是', () => {
    const site = SITES.find(({ name }) => name === '颐和园')!; expect(city.steps.map(({ title }) => title)).toEqual(['清漪园', '颐和园']);
    expect(readHash('#walk-1', 1).step).toBe(1); expect(readHash('#1', 1).step).toBe(1); expect(readHash('', 1).step).toBe(1); expect(readHash('#walk-0', 1).step).toBe(0); expect(readHash('#walk-1@0.0,181.0,0.0,180,9,day', 1).step).toBe(1); expect(linkNo(site, 1)).toBe(1); expect(linkNo(site, 0)).toBe(0);
    expect(walkPath(site)).toBe('/c/颐和园/#walk-1'); expect(stepPath(site.parts[0].city, 0)).toBe('/c/颐和园/#0'); expect(walkHash(1, { x: 0, z: 0, y: 0, yaw: 0, pitch: 0, hour: 'day' }, 1)).toMatch(/^#walk-1@/); expect(readHash('#walk-2').step).toBe(1); // 别的城没有变
  });
  it('两步的要紧处真的不一样', () => {
    const parts = (step: number) => new Set(city.walk!.marks!.filter((one) => isLive(one, step)).map(({ part }) => part)); const [old, late] = [parts(0), parts(1)];
    ['佛香阁方', '望蟾阁', '文昌阁旧', '石舫旧', '昙花阁', '大雄宝殿', '须弥灵境', '香岩阁', '治镜阁旧', '景明楼旧', '会波楼'].forEach((part) => { expect(old.has(part), part).toBe(true); expect(late.has(part), part).toBe(false); });
    ['佛香阁', '涵虚堂', '文昌阁', '清晏舫', '排云殿', '大戏楼颐', '须弥残基', '香岩殿', '仁寿殿', '排房九'].forEach((part) => { expect(late.has(part), part).toBe(true); expect(old.has(part), part).toBe(false); });
  });
  it('清漪园那一步也走得到、站得住', async () => {
    const before = buildYmy(city, 0); const list = sightsOf(city, 0, before); const start = toWalk(walkStart(city, 0)); const lost: string[] = []; for (const sight of list) { await new Promise((done) => { setTimeout(done, 1); }); const pier = before.ferry?.(start, sight.stand); if (!findWay(before, start, pier ? { ...sight, stand: pier, up: undefined, away: (x, z) => Math.max(0, Math.hypot(x - pier[0], z - pier[1]) - 2.5) } : sight).work(9e9)?.length) lost.push(sight.name); } expect(lost).toEqual([]);
    const bad = YIHE_POSTS.filter(({ from }) => from === 0).flatMap(({ doing, at, walk = [], up }) => [at, ...walk].filter(([x, z]) => { const feet = up ?? before.height(x, z); const [px, pz] = before.blocks.push(x, z, .3, feet + .05); return Math.hypot(px - x, pz - z) > .01 || (before.wet(x, z) && up === undefined); }).map((spot) => [doing, spot])); expect(bad).toEqual([]);
  }, 900_000);
  it('没有山的园子照旧是平地', () => { const flat = buildYmy(realSize(CITIES.find((item) => item.name === '绮春园')!), 0); expect(flat.height(-218, 1420)).toBeLessThan(.5); }, 120_000);
  it('山挡得住的才藏：隔着山望不见地面，望得见高塔；山前的、绕过山头的不藏', () => {
    const blocked = ridge((x, z) => Math.max(0, 60 - Math.abs(z) * .8) * (Math.abs(x) < 200 ? 1 : 0), [-250, -100, 250, 100]);
    expect(blocked(0, 2, 180, 0, 5, -200)).toBe(true); expect(blocked(0, 2, 180, 0, 160, -200)).toBe(false); expect(blocked(0, 2, 180, 0, 5, 120)).toBe(false);
    expect(blocked(230, 2, 180, 230, 5, -200)).toBe(false); expect(blocked(0, 80, 180, 0, 75, -200)).toBe(false); expect(blocked(0, 2, 180, 0, 5, -200, .3)).toBe(false);
  });
});
