// 塔能一层层走上去：从台基脚下出发，只用走的，每一层都到得了；上面几层窄得放不下楼梯的到那里为止。
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CAPITAL_CITIES } from '../../src/lib/timeline/cities';
import { STEP } from '../../src/lib/timeline/walk-space';
import { buildWorld, type WalkWorld } from '../../src/lib/timeline/walk-world';

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});

// 一条接一条算得太久不歇，测试工具在慢机器上会报「超时」。
afterEach(async () => { await new Promise((done) => { setTimeout(done, 5); }); });

/** 从塔脚下走，走得到的地方里脚最高多高；掉到楼下不算错，只看上得去。 */
const highest = (world: WalkWorld, tower: WalkWorld['towers'][number]) => {
  const { blocks } = world; const seen = new Set<string>(); const queue: Array<[number, number, number]> = [[...tower.foot, 0]]; const reached = new Set<number>(); let best = 0;
  while (queue.length && seen.size < 60000 && reached.size < tower.levels.length) {
    const [x, z, foot] = queue.pop()!; best = Math.max(best, foot); tower.levels.forEach((level, i) => { if (Math.abs(level - foot) < .1) reached.add(i); });
    for (let k = 0; k < 8; k += 1) {
      const t = (k * Math.PI) / 4; const [nx, nz] = blocks.push(x + Math.cos(t) * .3, z + Math.sin(t) * .3, .42, foot); const under = Math.max(world.height(nx, nz), blocks.floor(nx, nz, foot)); if (Math.abs(under - foot) > STEP || Math.hypot(nx - tower.x, nz - tower.z) > tower.half * 1.5 + 6) continue;
      const key = `${Math.round(nx * 5)},${Math.round(nz * 5)},${Math.round(under / .4)}`; if (seen.has(key)) continue; seen.add(key); let i = queue.length; while (i > 0 && i > queue.length - 300 && queue[i - 1][2] > under) i -= 1; queue.splice(i, 0, [nx, nz, under]);
    }
  }
  return { best, reached: reached.size };
};

describe.each(CAPITAL_CITIES.map((city) => [city.name, city] as const))('%s的塔', (_, city) => {
  it('每一层都走得上去', () => {
    const done = new Set<string>();
    city.steps.forEach((_step, step) => {
      const live = city.zones.filter((zone) => zone.from <= step && (zone.to === undefined || step <= zone.to) && (zone.tower || zone.build === 'pagoda')); if (!live.some((zone) => !done.has(zone.name))) return; live.forEach((zone) => done.add(zone.name));
      const world = buildWorld(city, step); world.towers.forEach((tower) => { if (!tower.levels.length) return; const got = highest(world, tower); console.log(city.name, step + 1, tower.name, `半宽 ${tower.half.toFixed(1)} 高 ${tower.height.toFixed(0)}`, tower.levels.map((v) => v.toFixed(1)).join(' '), `到了 ${got.reached} 层，最高 ${got.best.toFixed(1)}`); expect(got.reached).toBe(tower.levels.length); }); world.dispose();
    });
  }, 300_000);
});
