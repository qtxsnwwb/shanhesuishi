// 屋顶、墙头踩得准；檐下跳得出去；城墙、城楼顺着马道走得上去。
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CAPITAL_CITIES } from '../../src/lib/timeline/cities';
import { Blocks, gatePoint, runLength, STEP } from '../../src/lib/timeline/walk-space';
import { buildWorld, type WalkWorld } from '../../src/lib/timeline/walk-world';

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});

describe('带坡的屋面', () => {
  it('两面坡：檐口低、正脊高，空心的能在底下走', () => {
    const blocks = new Blocks(); blocks.roof(0, 0, 8, 6, 0, 2.5, 5, { eave: 3, half: 4, thin: .2, ceil: 3.4 });
    expect(blocks.floor(0, 0, 6)).toBeCloseTo(5); expect(blocks.floor(0, 1.66, 6)).toBeCloseTo(4); expect(blocks.floor(0, 2.99, 6)).toBeLessThan(3.2); expect(blocks.floor(0, 0, 0)).toBe(0);
    expect(blocks.push(0, 0, .4, 0)).toEqual([0, 0]); expect(blocks.roofOver(0, 0, 0)).toBeCloseTo(3.4); expect(blocks.roofOver(0, 2.9, 0)).toBeCloseTo(2.87, 1);
  });
  it('圆台、攒尖顶按圆来挡，四角是空的', () => {
    const blocks = new Blocks(); blocks.roof(0, 0, 10, 10, .3, 0, 2, { eave: 2, half: 5, round: true });
    expect(blocks.floor(0, 0, 2)).toBe(2); expect(blocks.floor(4.5, 4.5, 2)).toBe(0); const [x, z] = blocks.push(3.6, 3.6, .4, 0); expect(Math.hypot(x, z)).toBeCloseTo(5.4); expect(x).toBeCloseTo(z);
  });
  it('站在檐下往上跳：指得出从哪边让出去；屋里没有', () => {
    const blocks = new Blocks(); blocks.add(0, 0, 8, 5, 3); blocks.roof(0, 0, 10, 7, 0, 2.7, 5, { eave: 3, half: 5 });
    const out = blocks.brim(0, 3, .9, .4)!; expect(out.nz).toBe(1); expect(out.z).toBeGreaterThan(3.9);
    const room = new Blocks(); for (const s of [1, -1]) { room.add(0, s * 3, 8, .3, 3); room.add(s * 4, 0, .3, 6, 3); } room.roof(0, 0, 10, 7.6, 0, 2.7, 5, { eave: 3, half: 5 }); expect(room.brim(0, 1.5, .9, .4)).toBeNull();
  });
});

/** 只用走的（不跳），能不能从 a 走到离 b 不到 near 米、脚高 high 的地方。 */
const stroll = (world: WalkWorld, a: [number, number], b: [number, number], high: number, near: number) => {
  const { blocks } = world; const S = .4; const seen = new Set<string>(); const queue: Array<[number, number, number, number]> = [[a[0], a[1], world.height(...a), 0]]; const span = Math.hypot(a[0] - b[0], a[1] - b[1]) + 9;
  while (queue.length && seen.size < 30000) {
    const [x, z, foot] = queue.pop()!; // 离得近的排在末尾，先走
    if (Math.abs(foot - high) < .2 && Math.hypot(x - b[0], z - b[1]) < near) return true;
    for (let k = 0; k < 8; k += 1) {
      const t = (k * Math.PI) / 4; const [nx, nz] = blocks.push(x + Math.cos(t) * S, z + Math.sin(t) * S, .42, foot); const under = Math.max(world.height(nx, nz), blocks.floor(nx, nz, foot)); if (Math.abs(under - foot) > STEP) continue;
      const key = `${Math.round(nx * 4)},${Math.round(nz * 4)},${Math.round(under / .5)}`; const far = Math.hypot(nx - b[0], nz - b[1]); if (seen.has(key) || far > span) continue; seen.add(key); const rank = far - under * 4; let i = queue.length; while (i > 0 && i > queue.length - 400 && queue[i - 1][3] < rank) i -= 1; queue.splice(i, 0, [nx, nz, under, rank]);
    }
  }
  return false;
};

describe.each(CAPITAL_CITIES.map((city) => [city.name, city] as const))('%s的城楼上得去', (_, city) => {
  // 每座城查三步：头一步、中间、最后一步。
  it.each([...new Set([0, Math.floor((city.steps.length - 1) / 2), city.steps.length - 1])].map((step) => [step + 1, step] as const))('第 %i 步', async (_n, step) => {
    const world = buildWorld(city, step); const gates = world.runs.flatMap((run) => run.openings).filter((opening) => opening.kind === 'city' || opening.kind === 'palace').length; const lost: string[] = [];
    world.blocks.doors.forEach((door) => { if (door.y > 7) door.block.off = true; });
    for (const way of world.ways) { await new Promise((done) => { setTimeout(done, 1); }); if (!stroll(world, way.foot, way.gate, way.deck + .35, 2)) { const hit: string[] = []; for (let k = 0; k <= 10; k += 1) { const [x, z] = [way.foot[0] + ((way.top[0] - way.foot[0]) * k) / 10, way.foot[1] + ((way.top[1] - way.foot[1]) * k) / 10]; const y = Math.max(0, (way.high * (k - .5)) / 10); const [nx, nz] = world.blocks.push(x, z, .42, y + .2); if (Math.hypot(nx - x, nz - z) > .01) hit.push(`${k}`); } lost.push(`${way.foot.map(Math.round)}→${way.gate.map(Math.round)} 挡在 ${hit}`); }; }
    const bare = world.runs.flatMap((run) => run.openings.map((opening) => ({ run, opening }))).filter(({ opening }) => opening.kind === 'city' || opening.kind === 'palace').map(({ run, opening }) => ({ name: opening.name ?? opening.kind, at: gatePoint(run, opening), kind: run.kind, long: Math.round(runLength(run)), where: Math.round(opening.at) })).filter(({ at }) => !world.ways.some((way) => Math.hypot(way.gate[0] - at[0], way.gate[1] - at[1]) < 1)).map(({ name, kind, long, where }) => `${name}${kind}${where}/${long}`);
    console.log(city.name, step + 1, bare.join(' '), `大门 ${gates} 马道 ${world.ways.length} 不通 ${lost.length}`, lost.slice(0, 8).join(' | ')); world.dispose();
    expect(lost.length).toBeLessThanOrEqual(world.ways.length * .1); if (gates) expect(world.ways.length / gates).toBeGreaterThanOrEqual(.5);
  }, 300_000);
});
