// 把每座城的每个年代都搭起来，从起点用脚走一遍：每座门、每个坊、每处宫殿寺庙都得走得到。
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES, isLive, walkStart, zoneRing } from '../../src/lib/timeline/cities';
import { walkLook } from '../../src/lib/timeline/city-model';
import { gatePoint, inRing, SHRINK, toWalk, wards } from '../../src/lib/timeline/walk-space';
import { buildWorld } from '../../src/lib/timeline/walk-world';

beforeAll(() => {
  // 贴图要画布，这里用不着画面，给个空壳。
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});

/** 分三个文件跑，能同时进行。 */
export const reach = (names: string[]) => describe.each(CITIES.filter((city) => names.includes(city.name)).map((city) => [city.name, city] as const))('走进%s', (_, city) => {
  it.each(city.steps.map((step, i) => [i + 1, step.title, i] as const))('第 %i 步「%s」处处走得到', async (_n, _t, step) => {
    // 每步先让一下：算得太久不歇，测试工具在慢机器上会报「超时」。
    await new Promise((done) => { setTimeout(done, 5); });
    const world = buildWorld(city, step); const { blocks, runs, bridges } = world;
    blocks.doors.forEach((door) => { door.block.off = true; }); // 门一推就开，不算挡路
    const [bx, by, bw, bh] = city.box.map((value) => value / SHRINK); const [x0, z0] = [Math.floor(bx) - 10, Math.floor(by) - 10]; const [W, H] = [Math.ceil(bw) + 20, Math.ceil(bh) + 20];
    const seen = new Uint8Array(W * H); const shut = new Uint8Array(W * H); const queue = new Int32Array(W * H); let top = 0;
    const stand = (x: number, z: number) => { const [a, b] = blocks.push(x, z, .42); return Math.hypot(a - x, b - z) < .45 && !world.wet(x, z); };
    const [sx, sz] = toWalk(walkStart(city, step)); let begin = -1;
    for (let r = 0; r < 12 && begin < 0; r += 1) for (let a = -r; a <= r && begin < 0; a += 1) for (let b = -r; b <= r; b += 1) if (stand(Math.round(sx) + a, Math.round(sz) + b)) { begin = (Math.round(sz) + b - z0) * W + Math.round(sx) + a - x0; break; }
    expect(begin, '起点要在空地上').toBeGreaterThan(0);
    // 进城第一眼要看得见城门：起点可以站在大街一侧斜着看，但城门得在画面当中一片，离大街中线也别太远。
    const facing = runs.flatMap((run) => run.openings.filter((opening) => opening.kind === 'city').map((opening) => gatePoint(run, opening))).find(([x, z]) => sz - z > 5 && sz - z < 66 && Math.abs(x - sx) < 30);
    if (facing) { const off = Math.atan2(facing[0] - sx, facing[1] - sz) - walkLook(city, step); expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))), '头一眼看不见城门').toBeLessThan(.42); expect(Math.abs(facing[0] - sx), '起点离大街太远').toBeLessThan(20); }
    seen[begin] = 1; queue[top] = begin; top += 1;
    while (top) { top -= 1; const id = queue[top]; const [i, k] = [id % W, Math.floor(id / W)]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const [u, v] = [i + a, k + b]; if (u < 0 || v < 0 || u >= W || v >= H || seen[v * W + u]) continue; /* 一步一米，身子宽 0.84：最薄的墙也漏不过去，每格查一次就够 */ if (shut[v * W + u]) continue; if (!world.climb(i + x0, k + z0, u + x0, v + z0)) continue; if (stand(u + x0, v + z0)) { seen[v * W + u] = 1; queue[top] = v * W + u; top += 1; } else shut[v * W + u] = 1; } }
    const near = (x: number, z: number, r: number) => { for (let a = -r; a <= r; a += 1) for (let b = -r; b <= r; b += 1) if (seen[(Math.round(z - z0) + b) * W + Math.round(x - x0) + a]) return true; return false; };
    const lost: string[] = [];
    runs.forEach((run) => run.openings.forEach((opening) => { const [x, z] = gatePoint(run, opening); if (opening.kind !== 'ward' && !near(x, z, 4)) lost.push(`门 ${opening.name ?? opening.kind} ${Math.round(x * SHRINK)},${Math.round(z * SHRINK)}`); }));
    wards(city, step).forEach((cell) => { if (!near((cell.x + cell.w / 2) / SHRINK, (cell.y + cell.h / 2) / SHRINK, Math.ceil(Math.max(cell.w, cell.h) / SHRINK / 2) + 3)) lost.push(`坊 ${cell.x},${cell.y}`); if (cell.sides !== 'none') { let inside = 0; for (let x = 3; x < cell.w / SHRINK - 3; x += 1) for (let z = 3; z < cell.h / SHRINK - 3; z += 1) inside += seen[Math.round(cell.y / SHRINK + z - z0) * W + Math.round(cell.x / SHRINK + x - x0)]; if (inside < 20) lost.push(`坊里 ${cell.x},${cell.y}`); } });
    city.zones.filter((zone) => isLive(zone, step) && zone.kind !== 'water').forEach((zone) => { const ring = zoneRing(zone).map(toWalk); const out = zone.tower ? 14 : 4; const xs = ring.map(([x]) => x); const zs = ring.map(([, z]) => z); let [hit, all, edge] = [0, 0, false]; for (let x = Math.floor(Math.min(...xs)) - out; x < Math.max(...xs) + out; x += 1) for (let z = Math.floor(Math.min(...zs)) - out; z < Math.max(...zs) + out; z += 1) { const on = seen[(z - z0) * W + x - x0]; if (on) edge = true; if (inRing(ring, x, z)) { all += 1; hit += on; } } if (all > 700 && zone.build !== 'tower' ? hit / all < .12 : !edge) lost.push(`${zone.name} ${(hit / all).toFixed(2)}`); });
    // 平面图上写了名字的门、桥，城里都要有。
    const named = new Set(runs.flatMap((run) => run.openings.map((opening) => opening.name)));
    [...city.gates, ...(city.walk!.gates ?? [])].filter((gate) => isLive(gate, step) && !named.has(gate.name)).forEach((gate) => lost.push(`没开出 ${gate.name}`));
    (city.walk!.bridges ?? []).filter((item) => isLive(item, step) && !bridges.some((bridge) => bridge.name === item.name)).forEach((item) => lost.push(`没架 ${item.name}`));
    // 坊里要有人家，不能只剩一圈墙。
    const cells = wards(city, step); const empty = cells.filter((cell) => { let [full, all] = [0, 0]; for (let x = 4; x < cell.w / SHRINK - 4; x += 2) for (let z = 4; z < cell.h / SHRINK - 4; z += 2) { all += 1; full += Number(!blocks.free(cell.x / SHRINK + x, cell.y / SHRINK + z, .3)); } return full / all < .3; });
    expect(empty.length, '空坊').toBeLessThanOrEqual(cells.length * .1);
    world.dispose();
    expect(lost).toEqual([]);
  }, /* 只防卡死：城里东西多了，慢机器上一步要二十几秒 */ 300_000);
});
