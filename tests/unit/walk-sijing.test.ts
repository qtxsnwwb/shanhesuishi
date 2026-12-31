// 圆明园四十景（后湖九景，大宫门到西南角六景，福海一圈十一景，北边水田、书院九景，西北角五景）：房子、名胜走得到，人站的地方是空地，桥两头接得上，话都有出处。
import { existsSync, readFileSync, statSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES, SITES, movedHash, walkPath, walkStart } from '../../src/lib/timeline/cities';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { joinKits, marksFiles, useMarks } from '../../src/lib/timeline/walk-marks';
import { findWay, sightsOf } from '../../src/lib/timeline/walk-sights';
import { moorings } from '../../src/lib/timeline/walk-boat';
import { LATE_FILE, LATE_NORTH, LATE_PEAK, LATE_WEST, PEAK } from '../../src/lib/timeline/walk-sijing-hai';
import LATE from '../../src/lib/timeline/walk-sijing-late.json';
import LATE4 from '../../src/lib/timeline/walk-sijing-late4.json';
import LATE5 from '../../src/lib/timeline/walk-sijing-late5.json';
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
  it('和西洋楼、长春园是同一页的三片，旧链接的步数没变', () => {
    const home = SITES.find(({ name }) => name === '圆明园')!; expect(home.parts.map(({ tag }) => tag)).toEqual(['西洋楼', '四十景', '长春园', '绮春园']); expect(home.move).toBeUndefined();
    expect(walkPath(home)).toBe('/c/圆明园/#walk-3'); expect(movedHash('#walk-3', 0, 3)).toBe('#walk-3'); expect(SITES.filter(({ name }) => name === '圆明园四十景')).toEqual([]);
  });
  it('名胜从起点走得到或坐船到，四十景都在', async () => {
    const list = sightsOf(city, 0, world); const lost: string[] = [];
    // 一处接一处往外找：从已经走到的最近一处出发，不必每次都从起点翻遍全园。三个小岛从岛上的码头算起
    const start = toWalk(walkStart(city, 0)); const home = world.ferry!([686, -390], start)!; const been = [start, home]; const far = ([x, z]: [number, number]) => Math.hypot(x - start[0], z - start[1]); expect(world.ferry!(start, [686, -384])).not.toBeNull();
    for (const sight of [...list].sort((p, q) => far(p.stand) - far(q.stand))) { await new Promise((done) => { setTimeout(done, 1); }); const from = been.filter((at) => !world.ferry!(at, sight.stand)).sort((p, q) => Math.hypot(p[0] - sight.stand[0], p[1] - sight.stand[1]) - Math.hypot(q[0] - sight.stand[0], q[1] - sight.stand[1]))[0]; let way = findWay(world, from, sight).work(9e9); if (!way?.length && !world.ferry!(start, sight.stand)) { console.log('近处带不到，从起点再带', sight.name, from); way = findWay(world, start, sight).work(9e9); } if (way?.length) been.push(sight.stand); else lost.push(sight.name); }
    expect(new Set(list.map(({ name }) => name)).size).toBe(list.length); expect(list.length).toBeGreaterThan(20); expect(lost).toEqual([]);
  }, 900_000);
  it('留给人物的地方都是空地，头一眼也没站在墙里', () => {
    const bad = SIJING_POSTS.filter(({ up }) => up === undefined).flatMap(({ doing, at, walk = [] }) => [at, ...walk].filter(([x, z]) => !world.blocks.free(x, z, .3) || !world.inside(x, z)).map((spot) => [doing, spot]));
    expect(bad).toEqual([]); /* 站在戏台上的，脚下就是台面 */ SIJING_POSTS.forEach(({ up, at }) => { if (up !== undefined) expect(world.blocks.floor(at[0], at[1], up + .2)).toBeCloseTo(up, 1); }); expect(world.blocks.free(SIJING_FIRST.x, SIJING_FIRST.z, .3)).toBe(true);
  });
  it('土山走得上去，山脚接着平地', () => { let steep = 0; let high = 0; for (let x = -250; x < 235; x += 1) for (let z = -230; z < 200; z += 1) { const y = heapAt(x, z); high = Math.max(high, y); steep = Math.max(steep, Math.abs(heapAt(x + 1, z) - y)); } expect(high).toBeGreaterThan(6); expect(high).toBeLessThan(9.5); /* 遗址上实测约 4 到 9 米 */ expect(steep).toBeLessThan(1.3); });
  it('史书上没有名字的不挂牌，也不进名胜', () => { const mute = city.zones.filter((zone) => zone.mute).map(({ name }) => name); expect(new Set(mute)).toEqual(new Set(['小池', '土山', '万方安和水池', '曲院荷池', '廓然大公水池', '廓然大公南池', '四宜书屋水池', '北岛', '东岛', '濂溪乐处湖', '澹泊宁静水池', '多稼如云荷池', '文源阁水池', '水木明瑟水池', '武陵春色北湖', '月地云居东池', '武陵春色水池', '安佑门前月河'])); const names = sightsOf(city, 0, world).map(({ name }) => name); expect(names.filter((name) => mute.includes(name) || /[东西南北]山/.test(name))).toEqual([]); });
  it('湖和水道连成一整片，路、房子、石头、树都在岸上', () => {
    const wet = (x: number, z: number) => PLAN.net.some(({ ring, holes }) => inRing(ring as Array<[number, number]>, x, z) && !holes.some((hole) => inRing(hole as Array<[number, number]>, x, z)));
    expect(PLAN.net.map(({ holes }) => holes.length)).toEqual([37, 0, 1, 0, 0, 0]); /* 曲院荷池西边隔着路，自成一片；月地云居东池、安佑门前的月河也是 */ expect(wet(0, 0)).toBe(true); expect(world.wet(0, 0)).toBe(true); expect(PLAN.shrubs.filter(([x, z]) => wet(x, z))).toEqual([]); expect(PLAN.trees.filter(([x, z]) => wet(x as number, z as number))).toEqual([]);
    const halls = CITIES.find((item) => item.name === '圆明园四十景')!.walk!.marks!.filter(({ at, part }) => at && part !== '楼三' && !/^(卍字|万方|方壶|船坞|渔屋|水车|桃花洞|洞中石路)/.test(part) /* 建在水里 */ && wet(...at)); expect(halls).toEqual([]);
    // 水道最窄的地方也不断流：沿每条水道的中线走，步步都是水
    CITIES.find((item) => item.name === '圆明园四十景')!.rivers.forEach(({ points }) => points.slice(1, -1).forEach(([x, z]) => expect(wet(x, z)).toBe(true)));
  });
  it('自己起的房名不挂牌，四十景都写了站在哪、看哪', () => { const names = sightsOf(city, 0, world).map(({ name }) => name); expect(names.filter((name) => ['镂月开云殿', '碧桐书院正殿', '慈云普护楼', '上下天光楼', '茹古涵今殿', '道士庐', '方亭', '钟楼'].includes(name))).toEqual([]); expect(city.walk!.views!.map(({ name }) => name).every((name) => names.includes(name))).toBe(true); expect(['九州清晏', '镂月开云', '天然图画', '碧桐书院', '慈云普护', '上下天光', '杏花春馆', '坦坦荡荡', '茹古涵今', '正大光明', '勤政亲贤', '洞天深处', '长春仙馆', '万方安和', '山高水长', '蓬岛瑶台', '方壶胜境', '平湖秋月', '接秀山房', '澡身浴德', '别有洞天', '四宜书屋', '廓然大公', '曲院风荷', '夹镜鸣琴', '涵虚朗鉴', '澹泊宁静', '映水兰香', '水木明瑟', '濂溪乐处', '多稼如云', '鱼跃鸢飞', '北远山村', '西峰秀色', '坐石临流', '文源阁', '同乐园', '买卖街', '舍卫城', '武陵春色', '月地云居', '鸿慈永祜', '汇芳书院', '日天琳宇'].filter((name) => !city.walk!.views!.some((view) => view.name === name))).toEqual([]); });
  it('六景的主要殿堂走得进去，屋里站得住人', () => {
    // 门口往里两米：正大光明殿、勤政亲贤殿、长春仙馆殿、前垂天贶、斯文在兹、山高水长楼
    const halls = CITIES.find((item) => item.name === '圆明园四十景')!.walk!.marks!; const deep: Record<string, [front: number, floor: number]> = { 正大光明殿: [4.6, .8], 勤政亲贤殿: [3.2, .6], 长春仙馆殿: [2.9, .5], 前垂天贶殿: [2.5, .42], 斯文在兹殿: [2.2, .42], 山高水长楼: [2.8, .6] };
    Object.entries(deep).forEach(([part, [front, floor]]) => { const mark = halls.find((one) => one.part === part)!; const turn = mark.turn ?? 0; const at = ([1.9, 0, -1.2] as const).map((d): [number, number] => [mark.at![0] + Math.sin(turn) * (front + d), mark.at![1] + Math.cos(turn) * (front + d)]);
      at.forEach(([x, z]) => { expect([part, world.blocks.floor(x, z, floor + .1)]).toEqual([part, expect.closeTo(floor, 1)]); const [px, pz] = world.blocks.push(x, z, .3, floor); expect([part, Math.hypot(px - x, pz - z)]).toEqual([part, expect.closeTo(0, 2)]); }); });
  });
  it('福海的大殿走得进去，占地和零件文件对得上，走近了才下载', async () => {
    const deep: Record<string, [front: number, floor: number]> = { 敞殿七: [3.6, .75], 敞殿五: [2.9, .6], 敞殿三: [2.4, .5] };
    CITIES.find((item) => item.name === '圆明园四十景')!.walk!.marks!.filter(({ part }) => part in deep).forEach(({ part, name, at, turn = 0 }) => { const [front, floor] = deep[part]; ([1.9, 0, -1.2] as const).forEach((d) => { const [x, z] = [at![0] + Math.sin(turn) * (front + d), at![1] + Math.cos(turn) * (front + d)]; expect([name, world.blocks.floor(x, z, floor + .1)]).toEqual([name, expect.closeTo(floor, 1)]); const [px, pz] = world.blocks.push(x, z, .3, floor); expect([name, Math.hypot(px - x, pz - z)]).toEqual([name, expect.closeTo(0, 2)]); }); });
    const path = `public/walk/${LATE_FILE}.bin`; const raw = readFileSync(path); const kit = readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); expect(LATE.solid).toEqual(kit.extra.solid); expect(LATE.names).toEqual(kit.extra.names); expect(LATE.parts.filter((part) => !Object.keys(kit.parts).some((full) => full.split('|')[0] === part))).toEqual([]);
    expect(statSync(path).size).toBeLessThan(1.05e6); expect(marksFiles(city)).not.toContain(LATE_FILE);
  });
  it('北边的大殿走得进去，田字殿从南穿到北，零件走近了才下载', async () => {
    const at = (name: string) => CITIES.find((item) => item.name === '圆明园四十景')!.walk!.marks!.find((mark) => mark.name === name)!; const deep: Record<string, [front: number, floor: number]> = { 濂溪乐处: [3.7, .8], 映水兰香: [2.9, .5], 西峰秀色: [2.9, .5], 寿国寿民: [3, .7] };
    Object.entries(deep).forEach(([name, [front, floor]]) => { const { at: spot, turn = 0 } = at(name); ([1.4, 0, -1.2] as const).forEach((d) => { const [x, z] = [spot![0] + Math.sin(turn) * (front + d), spot![1] + Math.cos(turn) * (front + d)]; expect([name, world.blocks.floor(x, z, floor + .1)]).toEqual([name, expect.closeTo(floor, 1)]); const [px, pz] = world.blocks.push(x, z, .3, floor); expect([name, Math.hypot(px - x, pz - z)]).toEqual([name, expect.closeTo(0, 2)]); }); });
    const [cx, cz] = at('澹泊宁静').at!; const route = [[0, 16], [0, -11.95], [3, -11.95], [3, -14.41], [0, -14.41], [0, -16.4]]; /* 北边绕过坐榻和屏风 */ route.slice(1).forEach(([bx, bz], i) => { const [ax, az] = route[i]; for (let t = 0; t <= 1; t += .05) { const [x, z] = [cx + ax + (bx - ax) * t, cz + az + (bz - az) * t]; const [px, pz] = world.blocks.push(x, z, .3, .55); expect([i, x, z, Math.hypot(px - x, pz - z)]).toEqual([i, x, z, expect.closeTo(0, 2)]); } });
    const path = `public/walk/${LATE_NORTH}.bin`; const raw = readFileSync(path); const kit = readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); expect(LATE4.solid).toEqual(kit.extra.solid); expect(LATE4.names).toEqual(kit.extra.names); expect(LATE4.names.slice(0, 7)).toEqual(LATE.names.slice(0, 7)); /* 起点那几份的匾都在开头七条；后面各写各的，不能混用 */ expect(LATE4.names.length).toBeLessThanOrEqual(48);
    expect(LATE4.parts.filter((part) => !Object.keys(kit.parts).some((full) => full.split('|')[0] === part))).toEqual([]); expect(LATE4.parts.filter((part) => LATE.parts.includes(part))).toEqual([]); expect(statSync(path).size).toBeLessThan(1.05e6); expect(marksFiles(city)).not.toContain(LATE_NORTH);
  });
  it('文源阁前的玲峰单独一份，走近了才下载；绕着走得过去，人穿不进石头', async () => {
    const path = `public/walk/${LATE_PEAK}.bin`; const raw = readFileSync(path); const kit = readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); expect(PEAK.solid).toEqual(kit.extra.solid); expect(marksFiles(city)).not.toContain(LATE_PEAK); expect(statSync(path).size).toBeLessThan(5e5);
    const faces = (part: string) => Object.entries(kit.parts).filter(([full]) => full.split('|')[0] === part).reduce((sum, [, shape]) => sum + shape.index!.count / 3, 0); expect(faces('玲峰')).toBeGreaterThan(5000); expect(faces('玲峰')).toBeLessThan(42_000); expect(faces('玲峰~far')).toBeLessThan(3000);
    expect(world.blocks.free(0, -529, .3)).toBe(false); expect(world.blocks.free(0, -524.5, .3)).toBe(true);
  });

  it('西北角的大殿走得进去，安佑门、寺门、桃花洞穿得过去，匾上的字另用一张', async () => {
    const marks = CITIES.find((item) => item.name === '圆明园四十景')!.walk!.marks!; const free = (label: string, route: Array<[number, number]>, foot: number) => route.slice(1).forEach(([bx, bz], i) => { const [ax, az] = route[i]; for (let t = 0; t <= 1; t += .05) { const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t]; const [px, pz] = world.blocks.push(x, z, .3, foot); expect([label, x, z, Math.hypot(px - x, pz - z)]).toEqual([label, x, z, expect.closeTo(0, 2)]); } });
    // 从门口往里走两三米：前檐离正中多远、地面多高
    const deep: Record<string, [front: number, floor: number]> = { 安佑宫: [5.1, 1.5], 月地云居: [5.9, .7], 月地云居正殿: [2.9, .7], 莲花法藏: [2.9, .6], 日天琳宇: [2.9, .6], 汇芳书院: [2.9, .5], 瑞应宫: [2.9, .7] };
    Object.entries(deep).forEach(([name, [front, floor]]) => { const { at, turn = 0 } = marks.find((mark) => mark.name === name)!; const spot = (d: number): [number, number] => [at![0] + Math.sin(turn) * (front + d), at![1] + Math.cos(turn) * (front + d)]; [1, 0, -1.2].forEach((d) => expect([name, world.blocks.floor(...spot(d), floor + .1)]).toEqual([name, expect.closeTo(floor, 1)])); free(name, [spot(1), spot(-1.2)], floor); });
    free('安佑门', [[-548, -407], [-548, -417.4]], .75); free('琉璃坊', [[-548, -340], [-548, -348]], 0); free('清净地', [[-519, -135], [-519, -145]], .16); free('桃花洞', [[-250.7, -240.4], [-250.7, -251.6]], .28); expect([-240.4, -246, -251.6].map((z) => world.wet(-250.7, z))).toEqual([false, false, false]); expect(world.wet(-248.4, -246)).toBe(true);
    const path = `public/walk/${LATE_WEST}.bin`; const raw = readFileSync(path); const kit = readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); /* 负零和零当一样 */ expect(JSON.stringify(LATE5.solid)).toBe(JSON.stringify(kit.extra.solid)); expect(LATE5.names).toEqual(kit.extra.names); expect(LATE5.names.length).toBeLessThanOrEqual(40); /* 最后两行画满文 */ expect(LATE5.names).not.toEqual(LATE4.names);
    expect(LATE5.parts.filter((part) => !Object.keys(kit.parts).some((full) => full.split('|')[0] === part))).toEqual([]); expect(LATE5.parts.filter((part) => LATE.parts.includes(part) || LATE4.parts.includes(part))).toEqual([]); expect(statSync(path).size).toBeLessThan(1.35e6); expect(marksFiles(city)).not.toContain(LATE_WEST);
  });
  it('远路也找得快：翻的格子不多，一步也没下水、没穿墙', () => {
    const list = sightsOf(city, 0, world); const start = toWalk(walkStart(city, 0));
    for (const name of ['濂溪乐处', '方壶胜境', '曲院风荷', '水木明瑟']) {
      const search = findWay(world, start, list.find((one) => one.name === name)!); const way = search.work(9e9)!; expect(way.length, name).toBeGreaterThan(100); expect(search.count(), name).toBeLessThan(20_000);
      const bad = way.slice(12).filter(([x, z]) => (world.wet(x, z) && world.blocks.floor(x, z, 1) < .3) || Math.hypot(...world.blocks.push(x, z, .3, Math.max(world.height(x, z), world.blocks.floor(x, z, world.height(x, z) + 1.2))).map((v, i) => v - [x, z][i])) > .05); expect(bad, name).toEqual([]);
    }
  }, 120_000);
  it('从大宫门也带得到湖心岛上的濂溪乐处', () => { const isle = sightsOf(city, 0, world).find(({ name }) => name === '濂溪乐处')!; expect(findWay(world, toWalk(walkStart(city, 0)), isle).work(9e9)!.length).toBeGreaterThan(200); }, 300_000);
  it('稻田里有农夫，田埂比田高，田不压路', () => {
    const field = ([x, z]: readonly number[]) => PLAN.paddies.find(({ ring }) => inRing(ring as Array<[number, number]>, x, z)); const bed = (at: readonly number[]) => field(at)?.beds.some((one) => inRing(one as Array<[number, number]>, at[0], at[1])) ?? false;
    expect(PLAN.paddies.length).toBeGreaterThan(6); expect(SIJING_POSTS.filter(({ who, at }) => who === '农夫' && bed(at)).length).toBeGreaterThan(3); expect(PLAN.paths.flatMap(({ line }) => line).filter((at) => bed(at))).toEqual([]);
    const [x, z] = SIJING_POSTS.find(({ who, at }) => who === '农夫' && bed(at))!.at; expect(world.wet(x, z)).toBe(false); expect(world.height(x, z)).toBeLessThan(.05); const top = PLAN.paddies.map(({ ring }) => { let high = 0; const xs = ring.map(([a]) => a); const zs = ring.map(([, b]) => b); for (let a = Math.min(...xs); a < Math.max(...xs); a += .4) high = Math.max(high, world.height(a, (Math.min(...zs) + Math.max(...zs)) / 2)); return high; }); expect(Math.min(...top)).toBeGreaterThan(.1); expect(Math.max(...top)).toBeLessThan(.4);
  });
  it('湖边有船可划，窄河上没有大船', () => { expect(PLAN.quays.length).toBeGreaterThan(15); expect(PLAN.quays.filter(({ line }) => !world.wet(line[0][0], line[0][1]))).toEqual([]); const boats = moorings(world); const near = (x0: number, z0: number, x1: number, z1: number) => boats.filter(({ x, z }) => x > x0 && x < x1 && z > z0 && z < z1).length; expect(near(-125, -110, 125, 110)).toBeGreaterThan(3); expect(near(410, -700, 960, -85)).toBeGreaterThan(8); expect(world.streams.every(({ half }) => half <= 7)).toBe(true); });
  it('荷花留出行船的水道，不长到岸上', () => {
    const far = ([x, z]: number[], line: number[][]) => Math.min(...line.slice(1).map((b, i) => { const a = line[i]; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }));
    expect(PLAN.lotus.length).toBeGreaterThan(60); expect(PLAN.lotus.filter((at) => PLAN.boatways.some((line) => far(at, line) < 9))).toEqual([]);
    const pools = CITIES.find((item) => item.name === '圆明园四十景')!.zones.filter(({ kind }) => kind === 'water'); expect(PLAN.lotus.filter(([x, z]) => !pools.some(({ poly }) => inRing(poly!, x, z)))).toEqual([]);
  });
  it('对白句句有出处，没有百姓', () => { SIJING_WORDS.forEach(({ says }) => says.forEach(([text, source]) => { expect(text.length).toBeLessThan(60); expect(source.length).toBeGreaterThan(5); })); expect(SIJING_POSTS.every(({ who, doing }) => who && doing)).toBe(true); });
  it('第一次进去，模型加贴图不超过 4 兆', () => { const files = [...marksFiles(city).map((name) => `${name}.bin`), 'ymy/marble_d.webp', 'ymy/marble_n.jpg', 'ymy/paving_d.webp', 'ymy/paving_n.jpg', 'beijing/lattice_d.webp', 'beijing/lattice_n.webp', 'plants/plants.webp', 'plants/shapes.bin'].map((name) => `public/walk/${name}`); expect(files.filter((file) => !existsSync(file))).toEqual([]); expect(files.reduce((sum, file) => sum + statSync(file).size, 0)).toBeLessThan(4e6); });
});
