import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { buildWorld } from '../../src/lib/timeline/walk-world';
import { SHRINK } from '../../src/lib/timeline/walk-space';

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});

/** 有名字的店：每家都得挂上，离书里说的位置不能太远，门口要站得了人。 */
describe('街上有名字的店', () => {
  CITIES.filter((city) => city.walk?.signs?.length).forEach((city) => {
    const signs = city.walk!.signs!; const steps = city.steps.map((_, i) => i).filter((step) => signs.some((sign) => (sign.from ?? 0) <= step && step <= (sign.to ?? 99)));
    steps.forEach((step) => it(`${city.name}第 ${step + 1} 步`, () => {
      const world = buildWorld(city, step); const hung = world.signs!; const due = signs.filter((sign) => (sign.from ?? 0) <= step && step <= (sign.to ?? 99));
      const far = due.map((sign) => { const at = hung.find((one) => one.name === sign.name); return at ? { name: sign.name, off: Math.round(Math.hypot(at.x - sign.at[0] / SHRINK, at.z - sign.at[1] / SHRINK)), at: [Math.round(at.x), Math.round(at.z)], turn: at.turn } : { name: sign.name, off: 999 }; });
      if (process.env.SHOW) console.log(far.map((one) => JSON.stringify(one)).join('\n'));
      expect(far.filter((one) => one.off > 26).map((one) => one.name)).toEqual([]);
      hung.forEach((one) => expect([6, 7, 5, 8, 4, 3].some((out) => [0, 1.6, -1.6].some((side) => world.blocks.free(one.x + Math.sin(one.turn) * out + Math.cos(one.turn) * side, one.z + Math.cos(one.turn) * out - Math.sin(one.turn) * side, .4))), one.name).toBe(true));
      signs.forEach((sign) => expect(sign.text, sign.name).toMatch(/《.+》|见.+|据.+/));
    }, 300_000));
  });
});
