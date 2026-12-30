// 各城的地标（public/walk/marks/*.bin）：登记了的零件都在、面数不超、立得下、台阶上得去、门前走得到。
import { existsSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES, isLive, walkStart, type City } from '../../src/lib/timeline/cities';
import { readKit, unpack, type Kit } from '../../src/lib/timeline/walk-kit';
import { joinKits, marksFiles, marksOf, useMarks, type Solid } from '../../src/lib/timeline/walk-marks';
import { LATE_FILE, LATE_NORTH, LATE_PEAK, LATE_WEST } from '../../src/lib/timeline/walk-sijing-hai';
import NORTH from '../../src/lib/timeline/walk-sijing-late4.json';
import SEA from '../../src/lib/timeline/walk-sijing-late.json';
import WEST from '../../src/lib/timeline/walk-sijing-late5.json';
import { sightsOf } from '../../src/lib/timeline/walk-sights';
import { gatePoint, SHRINK, toWalk } from '../../src/lib/timeline/walk-space';
import { buildWorld } from '../../src/lib/timeline/walk-world';
import { buildYmy, isYmy, realSize } from '../../src/lib/timeline/walk-ymy';

/** 四十景走近了才下载的四份也一起查。 */ const LATER: Record<string, string[]> = { 圆明园四十景: [LATE_FILE, LATE_NORTH, LATE_WEST, LATE_PEAK] };
const paths = (city: City) => [...marksFiles(city), ...(LATER[city.name] ?? [])].map((file) => `public/walk/${file}.bin`);
const kits = new Map<string, Kit>();
const open = async (city: City) => { if (!kits.has(city.name)) kits.set(city.name, joinKits(await Promise.all(paths(city).map(async (path) => { const raw = readFileSync(path); return readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); })))!); return kits.get(city.name)!; };
const solidOf = (kit: Kit, part: string) => (kit.extra as { solid?: Record<string, Solid[]> }).solid?.[part] ?? [];

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});
afterAll(() => useMarks(null));

const cities = CITIES.filter((city) => city.walk?.marks?.length).map((city) => [city.name, realSize(city)] as const);
describe.each(cities)('%s的地标', (_, city) => {
  const marks = city.walk!.marks!; const zones = new Set(city.zones.map((zone) => zone.name)); const gates = new Set([...city.gates, ...(city.walk!.gates ?? [])].map((gate) => gate.name));

  it('登记的都对得上，零件都在，面数不超', async () => {
    expect(paths(city).length, 'walk-marks.ts 的 FILES 里没有这座城').toBeGreaterThan(0);
    paths(city).forEach((path) => { expect(existsSync(path), `没有 ${path}`).toBe(true); expect(readFileSync(path).length, '文件太大').toBeLessThan(2.2e6); });
    const kit = await open(city); const wrong: string[] = [];
    marks.forEach((mark) => {
      if (mark.zone && !zones.has(mark.zone)) wrong.push(`${mark.part}：没有地块 ${mark.zone}`);
      if (mark.gate && !gates.has(mark.gate)) wrong.push(`${mark.part}：没有门 ${mark.gate}`);
      if (!mark.zone && !mark.at && !mark.gate && !mark.bridge) wrong.push(`${mark.part}：没写立在哪`);
      if (mark.name && !mark.text) wrong.push(`${mark.part}：有名字没说明`);
      /* 园子里有出处的写「见」「据」「照」，没有的要明说没有查到、是推测；站在某处看某处的只说眼前，不用写 */ if (mark.text && !(isYmy(city) ? /[见据照]|《|遗址|考古|查到|推测|书上|几种书|诗里|地图/.test(mark.text) || /看/.test(mark.name ?? '') : /见[^。]*[《发]/.test(mark.text))) wrong.push(`${mark.name}：说明末尾没写出处`);
    });
    for (const part of new Set(marks.map((mark) => mark.part))) for (const [tail, most] of [['', 42_000], ['~far', 3_000]] as const) {
      const pieces = Object.entries(kit.parts).filter(([full]) => full.split('|')[0] === part + tail); if (!pieces.length) { wrong.push(`缺 ${part}${tail}`); continue; }
      const faces = pieces.reduce((sum, [, shape]) => sum + (shape.index?.count ?? shape.attributes.position.count) / 3, 0); if (faces > most) wrong.push(`${part}${tail} ${faces} 面`);
      pieces.forEach(([full, shape]) => { shape.computeBoundingBox(); if (!Number.isFinite(shape.boundingBox!.max.y)) wrong.push(`${full} 有坏点`); });
    }
    expect(wrong).toEqual([]);
  });

  // 每个年代搭一遍；这一步没有地标就跳过。
  it.each(city.steps.map((step, i) => [i + 1, step.title, i] as const).filter(([, , i]) => marks.some((mark) => isLive(mark, i))))('第 %i 步「%s」立得下、走得到、上得去', async (_n, _t, step) => {
    await new Promise((done) => { setTimeout(done, 5); });
    useMarks(await open(city)); const kit = kits.get(city.name)!; const live = marksOf(city, step); const world = isYmy(city) ? buildYmy(city, step) : buildWorld(city, step); const { blocks } = world; const wrong: string[] = [];
    expect(live.length).toBe(marks.filter((mark) => isLive(mark, step)).length);
    blocks.doors.forEach((door) => { door.block.off = true; });
    // 每一座都真的立上了：场景里找得到它挂着的零件。
    const stood = new Map<string, Array<{ x: number; y: number; z: number; turn: number; scale: number }>>(); const shapes = new Map(Object.entries(kit.parts).map(([full, shape]) => [shape, full.split('|')[0]]));
    world.group.traverse((item) => { const lod = item as { isLOD?: boolean; levels?: Array<{ object: { children: Array<{ geometry?: unknown }> } }> }; if (!lod.isLOD) return; const part = lod.levels![0]?.object.children.map((mesh) => shapes.get(mesh.geometry as never)).find(Boolean); if (part && live.some((mark) => mark.part === part)) /* 园墙、栏杆这类一段段接起来的合成一批，不在这里一座座查 */ stood.set(part, [...(stood.get(part) ?? []), { x: item.position.x, y: item.position.y, z: item.position.z, turn: item.rotation.y, scale: item.scale.x }]); });
    const later = new Set([SEA, NORTH, WEST].flatMap(({ parts }) => parts)); /* 走近了才下载的，搭城时先立空壳，不在这里数 */ for (const part of new Set(live.map((mark) => mark.part))) { if (LATER[city.name] && later.has(part)) continue; const [want, got] = [live.filter((mark) => mark.part === part).length, stood.get(part)?.length ?? 0]; if (want !== got) wrong.push(`${part} 登记 ${want} 处，立上 ${got} 处`); }
    live.filter((mark) => mark.name && mark.text).forEach((mark) => { if (!(world.signs ?? []).some((sign) => sign.name === mark.name && sign.text === mark.text)) wrong.push(`${mark.name} 的说明没挂上`); });

    // 从起点用脚走一遍。
    const [bx, by, bw, bh] = city.box.map((value) => value / SHRINK); const [x0, z0] = [Math.floor(bx) - 10, Math.floor(by) - 10]; const [W, H] = [Math.ceil(bw) + 20, Math.ceil(bh) + 20];
    const seen = new Uint8Array(W * H); const shut = new Uint8Array(W * H); const queue = new Int32Array(W * H); let top = 0;
    const stand = (x: number, z: number) => { const [a, b] = blocks.push(x, z, .42); return Math.hypot(a - x, b - z) < .45 && !world.wet(x, z); };
    const [sx, sz] = toWalk(walkStart(city, step)); let begin = -1;
    for (let r = 0; r < 12 && begin < 0; r += 1) for (let a = -r; a <= r && begin < 0; a += 1) for (let b = -r; b <= r; b += 1) if (stand(Math.round(sx) + a, Math.round(sz) + b)) { begin = (Math.round(sz) + b - z0) * W + Math.round(sx) + a - x0; break; }
    expect(begin, '起点被地标占了').toBeGreaterThan(0); seen[begin] = 1; queue[top] = begin; top += 1;
    // 园子里有坐船、过陡桥才到的地方，一米一格的粗走法到不了：每处名胜的看点也当起点（看点走不走得到，各园自己的单测用真带路查）
    if (isYmy(city)) sightsOf(city, step, world).filter(({ up }) => !up).forEach(({ stand: [x, z] }) => { const id = (Math.round(z) - z0) * W + Math.round(x) - x0; if (!seen[id] && stand(Math.round(x), Math.round(z))) { seen[id] = 1; queue[top] = id; top += 1; } });
    while (top) { top -= 1; const id = queue[top]; const [i, k] = [id % W, Math.floor(id / W)]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const [u, v] = [i + a, k + b]; const to = v * W + u; if (u < 0 || v < 0 || u >= W || v >= H || seen[to] || shut[to] || !world.climb(i + x0, k + z0, u + x0, v + z0)) continue; if (stand(u + x0, v + z0)) { seen[to] = 1; queue[top] = to; top += 1; } else shut[to] = 1; } }
    const near = (x: number, z: number, r: number) => { for (let a = -r; a <= r; a += 1) for (let b = -r; b <= r; b += 1) if (seen[(Math.round(z - z0) + b) * W + Math.round(x - x0) + a]) return true; return false; };
    world.runs.forEach((run) => run.openings.forEach((opening) => { const [x, z] = gatePoint(run, opening); if (opening.kind !== 'ward' && !near(x, z, 4)) wrong.push(`${opening.name ?? opening.kind} 被堵住了`); }));

    // 架在台上、山上的（up）：脚下得有实地，高低和它的底差不到一步。
    const ground = (x: number, z: number, feet: number) => Math.max(world.height(x, z), blocks.floor(x, z, feet)); const footing = (x: number, z: number, y: number) => { const [a, b] = blocks.push(x, z, .42, y + .1); return Math.hypot(a - x, b - z) < .45 && Math.abs(ground(x, z, y + .3) - y) < .7; };
    for (const [part, places] of stood) places.forEach(({ x, y, z, turn, scale }) => {
      const solids = solidOf(kit, part).map((item) => (scale === 1 ? item : { ...item, top: item.top * scale, low: item.low && item.low * scale, box: item.box?.map((value) => value * scale) as typeof item.box })); const [s, c] = [Math.sin(turn), Math.cos(turn)]; const spot = (lx: number, lz: number) => [x + lx * c + lz * s, z - lx * s + lz * c] as const; const here = `${part}（${Math.round(x * SHRINK)}, ${Math.round(z * SHRINK)}）`;
      const low = solids.filter((item) => item.box && !(item.low ?? 0)); if (!low.length) return; // 整个架在别的东西上头的（塔顶的凤）不查
      const [w, d] = [0, 1].map((k) => Math.max(...low.map((item) => Math.abs(item.box![k]) + (item.box![k + 2] * Math.abs(Math.cos(item.turn ?? 0)) + item.box![3 - k] * Math.abs(Math.sin(item.turn ?? 0))) / 2)));
      let beside = false; for (let a = -w - 3; a <= w + 3; a += 1) for (let b = -d - 3; b <= d + 3; b += 1) if (y ? footing(...spot(a, b), y) : near(...spot(a, b), 0)) beside = true;
      if (!beside && !/^(卍字中|玲峰|治镜阁|治镜阁旧)$/.test(part) /* 立在水当中，只供隔水看 */ && !live.some((mark) => mark.part === part && /只能游过去/.test(mark.text ?? '') && Math.hypot(toWalk(mark.at!)[0] - x, toWalk(mark.at!)[1] - z) < .1)) wrong.push(`${here} 走不到跟前`);
      // 每道台阶、坡道：从底下一步步走到顶。
      solids.filter((item) => item.ramp && item.box).forEach((item) => {
        const [cx, cz, , long] = item.box!; const way = item.turn ?? 0; const [ds, dc] = [Math.sin(way), Math.cos(way)]; const at = (l: number) => spot(cx + ds * l, cz + dc * l); const from = (item.low ?? 0) + y;
        let [px, pz] = at(long / 2 + .3); let feet = Math.max(from, blocks.floor(px, pz, from)); let reach = feet; if (isYmy(city) && [0, 1, 2].some((far) => { const [qx, qz] = at(long / 2 + .3 + far); return ground(qx, qz, from + 9) >= item.top + y - .15; })) return; /* 台阶底下就是一样高的廊子、月台，或者埋在山坡里：用不着爬 */ if (y && !item.low && (isYmy(city) ? from - ground(px, pz, from + .3) /* 底下几级埋在山坡里的不算，悬空的才算 */ : Math.abs(ground(px, pz, from + .3) - from)) > .7) wrong.push(`${here} 台阶 (${cx}, ${cz}) 脚下是 ${ground(px, pz, from + .3).toFixed(1)}，台阶从 ${from.toFixed(1)} 起`);
        for (let l = long / 2; l > -long / 2 - .5; l -= .1) { const [tx, tz] = at(l); [px, pz] = blocks.push(tx, tz, .3, feet); if (Math.hypot(px - tx, pz - tz) > .25) break; feet = y ? ground(px, pz, feet) : Math.max(blocks.floor(px, pz, feet), 0); reach = Math.max(reach, feet); }
        if (reach < item.top + y - .4) wrong.push(`${here} 台阶 (${cx}, ${cz}) 只上到 ${reach.toFixed(1)}，顶是 ${(item.top + y).toFixed(1)}`);
      });
    });
    world.dispose(); expect(wrong).toEqual([]);
  }, 120_000);
});
