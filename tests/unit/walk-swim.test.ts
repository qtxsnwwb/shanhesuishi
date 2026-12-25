// 河湖都能下去游：从水里哪儿都上得了岸，桥洞钻得过去，桥栏杆和水门的栅栏过不去。
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CAPITAL_CITIES, type Point } from '../../src/lib/timeline/cities';
import { inRing, STEP } from '../../src/lib/timeline/walk-space';
import { buildWorld, type WalkWorld } from '../../src/lib/timeline/walk-world';

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});

/** 从水里一处出发往四面游，能不能踩上岸，再在岸上走开几步。 */
const ashore = (world: WalkWorld, x0: number, z0: number) => {
  const { blocks } = world; const seen = new Set<string>(); const queue: Array<[number, number, number, number]> = [[x0, z0, 0, 0]];
  while (queue.length && seen.size < 30_000) {
    const [x, z, foot, dry] = queue.pop()!; if (dry > 4) return true;
    for (let i = 0; i < 4; i += 1) { const [tx, tz] = [x + [.5, 0, -.5, 0][i], z + [0, .5, 0, -.5][i]]; const [nx, nz] = blocks.push(tx, tz, .42, foot); if (Math.hypot(nx - tx, nz - tz) > .3 || !world.pass(x, z, nx, nz, foot)) continue; const under = Math.max(world.ground(nx, nz, foot), blocks.floor(nx, nz, foot)); if (under > foot + STEP + .25) continue; const key = `${Math.round(nx * 2)},${Math.round(nz * 2)},${Math.round(under)}`; if (seen.has(key)) continue; seen.add(key); queue.push([nx, nz, under, world.afloat(nx, nz, under) ? 0 : dry + .5]); }
  }
  return false;
};
/** 沿着河一段段取点。 */
const along = (line: Point[], gap: number) => line.slice(1).flatMap(([x, z], i): Point[] => { const [px, pz] = line[i]; const n = Math.max(1, Math.round(Math.hypot(x - px, z - pz) / gap)); return Array.from({ length: n }, (_, k) => [px + ((x - px) * (k + .5)) / n, pz + ((z - pz) * (k + .5)) / n]); });

describe.each(CAPITAL_CITIES.map((city) => [city.name, city] as const))('%s的河湖下得去、上得来', (_, city) => {
  it.each([...new Set([1, Math.floor(city.steps.length / 2), city.steps.length - 1])].map((step) => [step + 1, step] as const))('第 %i 步', async (_n, step) => {
    await new Promise((done) => { setTimeout(done, 5); });
    const world = buildWorld(city, step); const [bx, by, bw, bh] = city.box.map((value) => value / 7);
    const spots = [...world.streams.flatMap(({ line }) => along(line, 25)), ...world.lakes.flatMap((ring) => { const xs = ring.map(([x]) => x); const zs = ring.map(([, z]) => z); const [cx, cz] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]; return ([[cx, cz], ...ring.filter((_p, i) => i % 6 === 0).map(([x, z]): Point => [x + (cx - x) * .08, z + (cz - z) * .08])] as Point[]).filter(([x, z]) => inRing(ring, x, z)); })]
      .filter(([x, z]) => x > bx && x < bx + bw && z > by && z < by + bh && world.afloat(x, z, 0) && world.blocks.free(x, z, .42));
    const stuck = spots.filter(([x, z]) => !ashore(world, x, z)).map(([x, z]) => `${Math.round(x)},${Math.round(z)}`);
    console.log(city.name, step + 1, `水里 ${spots.length} 处，上不了岸 ${stuck.length}`, stuck.slice(0, 8).join(' '));
    world.dispose(); expect(stuck).toEqual([]);
  }, 25_000);
});

describe('桥和水', () => {
  it('桥上有栏杆，跳起来才翻得过去；桥洞底下游得过去；从水里上不了桥面', () => {
    const world = buildWorld(CAPITAL_CITIES.find((city) => city.name === '汴京')!, 2);
    const bridge = world.bridges.filter((item) => item.rise > 1.2 && world.water(item.x, item.z)).sort((p, q) => q.rise - p.rise)[0]; const across = (m: number, l = 0): [number, number] => [bridge.x + l * Math.cos(bridge.turn) + m * Math.sin(bridge.turn), bridge.z - l * Math.sin(bridge.turn) + m * Math.cos(bridge.turn)];
    const [on, off] = [across(bridge.wide / 2 - .4), across(bridge.wide / 2 + .1)]; const top = world.height(...on);
    expect(world.ground(...on, top)).toBeCloseTo(top); expect(world.afloat(...on, top)).toBe(false);
    expect(world.pass(...on, ...off, top)).toBe(false); expect(world.pass(...on, ...off, top + .9)).toBe(true);
    expect(world.ground(...on, 0)).toBe(0); expect(world.afloat(...on, 0)).toBe(true);
    for (let m = -bridge.wide / 2 - 2; m < bridge.wide / 2 + 2; m += .25) expect(world.pass(...across(m), ...across(m + .25), 0)).toBe(true);
    world.dispose();
  });
});
