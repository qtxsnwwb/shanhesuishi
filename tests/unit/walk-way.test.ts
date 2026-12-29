import { describe, expect, it } from 'vitest';
import type { Point } from '../../src/lib/timeline/city-model';
import { Queue, roughMap } from '../../src/lib/timeline/walk-rough';
import { inRing, type Blocks } from '../../src/lib/timeline/walk-space';
import { byBridge, byShore } from '../../src/lib/timeline/walk-tiles';

/** 每次跑都一样的随机数。 */
const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const blob = (x: number, z: number, r: number, n: number, roll: () => number): Point[] => Array.from({ length: n }, (_, i): Point => { const a = (i / n) * Math.PI * 2; const d = r * (.6 + roll() * .6); return [x + Math.cos(a) * d, z + Math.sin(a) * d]; });
/** 什么都没有的平地。 */
const bare = { all: () => [], push: (x: number, z: number): Point => [x, z] } as unknown as Blocks;

describe('脚下是什么，按方块记', () => {
  it('水和岸跟一处一处量的一样，岛也不漏', () => {
    const roll = dice(7); const lakes = [blob(0, 0, 60, 40, roll), blob(90, -30, 25, 9, roll), blob(-70, 50, 8, 5, roll)]; const isle = blob(5, 5, 14, 12, roll);
    const test = (x: number, z: number) => lakes.some((ring) => inRing(ring, x, z)) && !inRing(isle, x, z); const fast = byShore([...lakes, isle], test); let wrong = 0;
    for (let n = 0; n < 40_000; n += 1) { const [x, z] = [(roll() - .5) * 320, (roll() - .5) * 220]; if (fast(x, z) !== test(x, z)) wrong += 1; } expect(wrong).toBe(0);
  });
  it('桥也一样，两座叠着时还是先到的那座', () => {
    const roll = dice(11); const bridges = Array.from({ length: 24 }, (_, name) => ({ name, x: (roll() - .5) * 160, z: (roll() - .5) * 160, turn: roll() * 7 - 3, length: 6 + roll() * 40, wide: 2 + roll() * 8 })); const fast = byBridge(bridges); let wrong = 0;
    const slow = (x: number, z: number) => bridges.find((b) => { const [dx, dz, c, s] = [x - b.x, z - b.z, Math.cos(b.turn), Math.sin(b.turn)]; return Math.abs(dx * c - dz * s) < b.length / 2 && Math.abs(dx * s + dz * c) < b.wide / 2 - .3; });
    for (let n = 0; n < 40_000; n += 1) { const [x, z] = [(roll() - .5) * 220, (roll() - .5) * 220]; if (fast(x, z) !== slow(x, z)) wrong += 1; } expect(wrong).toBe(0);
  });
});

describe('找路前先看的大概图', () => {
  it('小的先出来', () => { const roll = dice(3); const queue = new Queue(); const all = Array.from({ length: 5000 }, () => Math.floor(roll() * 900)); all.forEach((key, id) => queue.push(key, id)); const out: number[] = []; while (queue.size) { const id = queue.pop(); expect(queue.key).toBe(all[id]); out.push(queue.key); } expect(out).toEqual([...all].sort((p, q) => p - q)); });
  // 一条河横在中间，桥在东边一百米外；要去的在河对岸
  const wet = (x: number, z: number) => Math.abs(z) < 15 && !(Math.abs(x - 100) < 1.5); const to = { at: [0, 60] as Point, stand: [0, 50] as Point, away: (x: number, z: number) => Math.max(0, Math.hypot(x, z - 60) - 12) }; const bridge = { x: 100, z: 0, turn: Math.PI / 2, length: 32 };
  it('隔着水的按绕桥过去算，不按直线算', () => {
    const map = roughMap(wet, [bridge], bare, () => 0, [0, -50], to); let state = map.work(Infinity); while (!state) state = map.work(Infinity); expect(state).toBe(1);
    const real = Math.hypot(100, 35) + 30 + Math.hypot(100, 45) - 12; expect(map.far(0, -50)).toBeGreaterThan(real * .95); expect(map.far(0, -50)).toBeLessThan(real * 1.12); expect(map.far(0, 40)).toBeLessThan(15);
  });
  it('没有桥就说走不到', () => { const map = roughMap((_, z) => Math.abs(z) < 15, [], bare, () => 0, [0, -50], to); expect(map.work(Infinity)).toBe(-1); });
});
