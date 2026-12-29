import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { CITIES, isLive } from '../../src/lib/timeline/cities';
import { along, cityReach, climbsOf, onSlope, onTop, sightAt } from '../../src/lib/timeline/walk-hill';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { joinKits, marksFiles, useMarks } from '../../src/lib/timeline/walk-marks';
import { findWay, sightsOf } from '../../src/lib/timeline/walk-sights';
import { SHRINK } from '../../src/lib/timeline/walk-space';
import { buildWorld } from '../../src/lib/timeline/walk-world';

const city = CITIES.find((item) => item.name === '北京')!;
describe('登景山', () => {
  it('站得越高看得越远：街面上不变，山顶盖得住全城', () => {
    expect(sightAt(0, 460, 1100)).toBe(460); expect(sightAt(2, 460, 1100)).toBe(460); expect(sightAt(9, 460, 1100)).toBeGreaterThan(600);
    for (const step of [2, 3, 4]) { const { top } = climbsOf(city, step)[0]; const need = cityReach(city, step, top.at[0] / SHRINK, top.at[1] / SHRINK); expect(need).toBeLessThan(1250); expect(sightAt(top.high, 460, Math.min(1250, need + 90))).toBeGreaterThan(need); }
  });
  it.each([2, 3, 4])('第 %i 步：两边的路都走得上山顶，也走得下来', async (step) => {
    const pen: unknown = new Proxy({}, { get: (_, key) => (String(key).startsWith('create') ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true }); vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}), documentElement: {} });
    useMarks(joinKits(await Promise.all(marksFiles(city, step).map(async (file) => { const raw = readFileSync(`public/walk/${file}.bin`); return readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); }))));
    const world = buildWorld(city, step); const { blocks } = world; const [climb] = climbsOf(city, step); const { top } = climb;
    /** 顺着路一步一步走，被挡住就停；记下最陡的一米。 */
    const walk = (line: number[][]) => { let [x, z] = [line[0][0] / SHRINK, line[0][1] / SHRINK]; let feet = Math.max(world.height(x, z), blocks.floor(x, z, 0)); let steep = 0; if (line[0][2]) feet = world.height(x, z); const feets = [feet];
      for (const [tx, ty] of line.slice(1)) for (;;) { const [dx, dz] = [tx / SHRINK - x, ty / SHRINK - z]; const far = Math.hypot(dx, dz); if (far < .15) break; const [nx, nz] = [x + (dx / far) * .1, z + (dz / far) * .1]; const [px, pz] = blocks.push(nx, nz, .3, feet); if (Math.hypot(px - nx, pz - nz) > .05 || !world.climb(x, z, nx, nz, feet)) return { x, z, feet, steep, done: false }; const now = Math.max(world.height(nx, nz), blocks.floor(nx, nz, feet)); feets.push(now); /* 按一整米的平均坡算 */ if (feets.length > 10) steep = Math.max(steep, Math.abs(now - feets[feets.length - 11])); [x, z, feet] = [nx, nz, now]; }
      return { x, z, feet, steep, done: true }; };
    // 从宫城北门外的街上进山门，沿两边的路上去，再原路下来。
    for (const trail of climb.trails) { const line = [[3463, 2872, 0], [3463, 2844, 0], ...along(trail).map(([x, z, h]) => [x * SHRINK, z * SHRINK, h])]; const up = walk(line); expect(up.done, `上山停在 ${Math.round(up.x * 7)},${Math.round(up.z * 7)}，高 ${up.feet.toFixed(1)}`).toBe(true); expect(up.feet).toBeGreaterThan(top.high - .5); expect(up.steep, '台阶太陡').toBeLessThan(.95);
      const down = walk([...line].reverse()); expect(down.done, `下山停在 ${Math.round(down.x * 7)},${Math.round(down.z * 7)}`).toBe(true); expect(down.feet).toBeLessThan(.6); }
    // 名胜里点「景山」，直接站到山顶，正对南面。
    const [tx, tz] = [top.at[0] / SHRINK, top.at[1] / SHRINK]; expect(blocks.free(tx, tz, .9)).toBe(true); const said = onTop(city, step, tx, tz, world.height(tx, tz))!.text.split('\n'); expect(said.map((line) => line.slice(0, 2)).join('')).toBe('南：西：北：东：'); expect(Math.max(...said.map((line) => line.length))).toBeLessThan(20);
    { const [mx, mz] = along(climb.trails[0])[Math.floor(along(climb.trails[0]).length / 2)]; expect(onSlope(city, step, mx, mz, world.height(mx, mz))?.name).toBe('景山'); expect(onSlope(city, step, tx, 417, 0)).toBeNull(); }
    const list = sightsOf(city, step, world); const own = (name: string) => (city.walk!.views ?? []).find((view) => view.name === name && isLive(view, step)); expect(top.sights).toContain('景山'); expect(own('景山'), '景山不另写站位，就在山顶').toBeUndefined();
    for (const name of top.sights) { const sight = list.find((item) => item.name === name)!; expect(sight.exact, name).toBe(true); const view = own(name); if (!view) { expect(sight.stand, name).toEqual([tx, tz]); expect(sight.face[1], name).toBeGreaterThan(tz); continue; }
      // 万春亭另写了站位：和「景山」站同一处、朝同一边就成了同一张画面。它也得在山顶平地上，回头朝北正对着亭子。
      const [vx, vz] = [view.at[0] / SHRINK, view.at[1] / SHRINK]; expect(sight.stand, name).toEqual([vx, vz]); expect(sight.up, name).toBe(top.high); expect(Math.hypot(vx - tx, vz - tz), name).toBeLessThan(5); expect(blocks.floor(vx, vz, top.high), name).toBeCloseTo(top.high, 0); expect(Math.hypot(sight.face[0] - sight.at[0], sight.face[1] - sight.at[1]), name).toBeLessThan(1); expect(sight.face[1], name).toBeLessThan(vz); }
    // 带路：从山门外走到山顶，走的是登山路，不直着爬坡。
    const seek = findWay(world, [3463 / SHRINK, 2872 / SHRINK], list.find((item) => item.name === '景山')!); let way = seek.work(1e6); while (!way) way = seek.work(1e6); expect(way.length).toBeGreaterThan(12); expect(Math.max(...way.map(([x]) => Math.abs(x - tx)))).toBeGreaterThan(12);
    // 山顶往南看，近处没有树挡着。
    const eye = world.height(tx, tz) + 1.6; for (let d = 2; d < 34; d += .5) expect(blocks.hits(tx, eye - d * .13, tz + d), `南边 ${d} 米处挡着`).toBe(false); world.dispose();
  }, 300_000);
});
