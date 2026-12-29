// 石台、台阶、桥栏杆：人和石头边留一个身子的距离；台阶、桥原来走得通的，现在照样走得通；站在边上的人不被弹开。
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CAPITAL_CITIES } from '../../src/lib/timeline/cities';
import { rimOf, type Deck } from '../../src/lib/timeline/walk-edge';
import { STEP } from '../../src/lib/timeline/walk-space';
import { buildWorld, type WalkWorld } from '../../src/lib/timeline/walk-world';

const BODY = .42;
beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});

describe('离石台边留一个身子', () => {
  // 一座九十厘米高的台子，南边一段两米四宽的台阶。
  const decks: Deck[] = [{ x0: -10, z0: -10, x1: 10, z1: 0, y: .9 }, { x0: -1.2, z0: 0, x1: 1.2, z1: 1.4, y: .9, ramp: 's' }]; const brush = rimOf(decks);
  /** 从 a 朝一个方向一小步一小步走，走到不让走为止。 */
  const go = (x: number, z: number, dx: number, dz: number, feet?: number) => { for (let i = 0; i < 400 && !brush(x, z, x + dx * .05, z + dz * .05, feet); i += 1) { x += dx * .05; z += dz * .05; } return [x, z]; };
  it('在底下贴着台子走，隔着三拃停住', () => { const [, z] = go(6, 5, 0, -1); expect(z).toBeGreaterThan(.33); expect(z).toBeLessThan(.6); });
  it('在台上往外走，停在栏杆里头', () => { const [, z] = go(6, -5, 0, 1); expect(z).toBeLessThan(-.5); expect(z).toBeGreaterThan(-.85); });
  it('台阶正中上得去，也下得来；侧面穿不过去', () => { expect(go(0, 4, 0, -1)[1]).toBeLessThan(-5); expect(go(0, -5, 0, 1)[1]).toBeGreaterThan(5); expect(go(.7, 4, 0, -1)[1]).toBeLessThan(-5); expect(go(4, .8, -1, 0)[0]).toBeGreaterThan(1.5); });
  it('已经站在边上的：顺着边、往外都能走，跳得高就不拦', () => { expect(brush(5, .1, 5.1, .1)).toBe(false); expect(brush(5, .1, 5, .2)).toBe(false); expect(brush(5, .5, 5, .2)).toBe(true); expect(brush(5, .5, 5, .2, 1.7)).toBe(false); });
});

/** 照自己走路的那一套（city-walk.ts）往一个方向走：先被墙推开，再看过不过得去，过不去就只走一个方向。old 是不看边的老规矩：光是因为挨着边才拦下的那一步，当它放行。 */
const stroll = (world: WalkWorld, from: [number, number], to: [number, number], old: boolean) => {
  let [x, z] = from; let foot = Math.max(world.height(x, z), world.blocks.floor(x, z, .3)); const far = Math.hypot(to[0] - x, to[1] - z); const S = .15; const pass = (a: number, b: number) => world.pass(x, z, a, b, foot) || (old && Boolean(world.brush?.(x, z, a, b, foot)) && world.climb(x, z, a, b, foot));
  for (let i = 0; i < (far / S) * 1.6; i += 1) {
    const left = Math.hypot(to[0] - x, to[1] - z); if (left < .5) return true; let [nx, nz] = world.blocks.push(x + ((to[0] - x) / left) * S, z + ((to[1] - z) / left) * S, BODY, foot);
    if (!pass(nx, nz)) { if (pass(nx, z)) nz = z; else if (pass(x, nz)) nx = x; else return false; } x = nx; z = nz; const under = Math.max(world.ground(x, z, foot), world.blocks.floor(x, z, foot)); if (under < foot - STEP - .3) return false; foot = under;
  }
  return false;
};

// 北京台子最多，步步都查；别的城查头一步和最后一步。
describe.each(CAPITAL_CITIES.map((city) => [city.name, city] as const))('%s的石台和桥没有变窄', (_, city) => {
  it.each(city.steps.map((_step, step) => [step + 1, step] as const).filter(([, step]) => city.name === '北京' || !step || step === city.steps.length - 1))('第 %i 步', async (_n, step) => {
    const world = buildWorld(city, step); const lost: string[] = []; let ways = 0;
    const check = (name: string, a: [number, number], b: [number, number]) => { for (const [from, to] of [[a, b], [b, a]] as const) { if (!stroll(world, from, to, true)) continue; ways += 1; if (!stroll(world, from, to, false)) lost.push(`${name} ${from.map((v) => v.toFixed(1))}→${to.map((v) => v.toFixed(1))}`); } };
    for (const ramp of (world.terraces ?? []).filter((one) => one.ramp)) for (const side of [-.5, 0, .5]) { const x = (ramp.x0 + ramp.x1) / 2 + side * (ramp.x1 - ramp.x0 - 1.4); const [low, high] = ramp.ramp === 's' ? [ramp.z1 + 1.2, ramp.z0 - 1.2] : [ramp.z0 - 1.2, ramp.z1 + 1.2]; check('台阶', [x, low], [x, high]); }
    for (const bridge of world.bridges) for (const side of [-.5, 0, .5]) { const [c, s] = [Math.cos(bridge.turn), Math.sin(bridge.turn)]; const m = side * Math.max(0, bridge.wide - 1.5); const l = bridge.length / 2 + 1; const at = (k: number): [number, number] => [bridge.x + c * k + s * m, bridge.z - s * k + c * m]; check(bridge.name ?? '桥', at(-l), at(l)); }
    world.dispose(); await new Promise((done) => { setTimeout(done, 1); }); if (city.name === '北京' && step > 1) expect(ways).toBeGreaterThan(10); expect(lost).toEqual([]);
  }, 300_000);
});
