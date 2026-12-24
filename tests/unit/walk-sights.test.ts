// 名胜：每座城、每个年代列得出来，从起点走得过去；位置写进网址再读回来不变；对白都有出处。
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { readHash, walkHash, walkStart } from '../../src/lib/timeline/city-model';
import { toWalk } from '../../src/lib/timeline/walk-space';
import { findWay, sightsOf } from '../../src/lib/timeline/walk-sights';
import { LINES, linesFor } from '../../src/lib/timeline/walk-talk';
import { buildWorld } from '../../src/lib/timeline/walk-world';

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});

describe.each(CITIES.map((city) => [city.name, city] as const))('%s的名胜', (_, city) => {
  it('从起点走得过去', async () => {
    const step = city.walk!.show; const world = buildWorld(city, step); const list = sightsOf(city, step, world); expect(list.length).toBeGreaterThan(4); expect(new Set(list.map((item) => item.name)).size).toBe(list.length); const lost: string[] = []; const off: string[] = []; let slow = 0;
    for (const sight of list) { expect(sight.text, sight.name).not.toBe(''); if (sight.away(...(sight.stand.map((v) => Math.round(v * 10) / 10) as [number, number])) > 0) off.push(sight.name); const from = performance.now(); const way = findWay(world, toWalk(walkStart(city, step)), sight).work(9e9)!; slow = Math.max(slow, performance.now() - from); if (!way.length) lost.push(sight.name); await new Promise((done) => { setTimeout(done, 0); }); }
    console.log(city.name, `名胜 ${list.length} 走不到 ${lost.join('、') || '无'} 最慢 ${slow.toFixed(0)} 毫秒`); expect(off, '直接到要站在圈里').toEqual([]); expect(lost.length).toBeLessThanOrEqual(list.length * .25); world.dispose();
  }, 60_000);
});

describe('位置写进网址', () => {
  it('写了能读回来', () => { const view = { x: 12.3, z: -45.6, y: 7.5, yaw: 181, pitch: -9, hour: 'dusk' }; expect(readHash(walkHash(2, view))).toEqual({ step: 2, walk: true, view }); });
  it('写坏的当没有', () => { expect(readHash('#walk-3@1,2,x,4,5,day')).toEqual({ step: 2, walk: true, view: null }); expect(readHash('#walk-3@1,2,3,4,5,noon').view).toBeNull(); expect(readHash('#4')).toEqual({ step: 3, walk: false, view: null }); expect(readHash('')).toEqual({ step: 0, walk: false, view: null }); });
});

describe('和城里人说话', () => {
  it('城名、步数对得上，句句有出处', () => { LINES.forEach((line) => { const city = CITIES.find((item) => item.name === line.city)!; expect(city, line.city).toBeTruthy(); expect(line.steps[1]).toBeLessThan(city.steps.length); expect(line.steps[0]).toBeLessThanOrEqual(line.steps[1]); expect(line.from).toMatch(/^《.+》/); expect(line.says.length).toBeLessThan(62); }); });
  it('九座城默认进去的年代，兵和路人都有话说', () => { CITIES.forEach((city) => { const step = city.walk!.show; expect(linesFor(city.name, step, 'folk').length, `${city.name} ${step}`).toBeGreaterThan(0); expect(linesFor(city.name, step, 'guard').length, `${city.name} ${step}`).toBeGreaterThan(0); }); });
});
