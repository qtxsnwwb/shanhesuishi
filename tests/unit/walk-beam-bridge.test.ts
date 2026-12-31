// 汴京的州桥、相国寺桥：北宋以后是低平的石梁石柱桥，更早没有依据，照旧。
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { SHRINK, toWalk } from '../../src/lib/timeline/walk-space';
import { beamBridge, beamDeck, HIGH, RAMP } from '../../src/lib/timeline/walk-beam-bridge';
import { Chunk } from '../../src/lib/timeline/walk-parts';
import { buildWorld } from '../../src/lib/timeline/walk-world';

beforeAll(() => { const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true }); vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) }); });
const city = CITIES.find(({ name }) => name === '汴京')!;

describe('低平的石桥', () => {
  it('桥面两头落到街面，跨水一段是平的', () => {
    const bridge = { length: 10 + RAMP * 2, wide: 12, rise: HIGH };
    expect(beamDeck(bridge, bridge.length / 2)).toBe(0); for (const l of [-5, -2, 0, 3, 5]) expect(beamDeck(bridge, l)).toBeCloseTo(HIGH, 3);
    for (let l = -bridge.length / 2; l < 0; l += .25) expect(beamDeck(bridge, l + .25) - beamDeck(bridge, l)).toBeLessThan(.12);
  });
  it('没有零件库也搭得起来，柱子立到水面以下', () => {
    const chunk = new Chunk('song'); const put = vi.spyOn(chunk, 'weld'); beamBridge(chunk, new THREE.Matrix4(), { length: 19.2, wide: 12, rise: HIGH }, () => []);
    const low = Math.min(...put.mock.calls.map(([, shape]) => { shape.computeBoundingBox(); return shape.boundingBox!.min.y; })); expect(low).toBeLessThan(-1); expect(new Set(put.mock.calls.map(([paint]) => paint))).toEqual(new Set(['stone']));
  });
  it.each([0, 1, 2, 3, 4])('汴京第 %i 步', async (step) => {
    await new Promise((done) => { setTimeout(done, 5); }); const world = buildWorld(city, step); const beams = world.bridges.filter(({ beam }) => beam).map(({ name }) => name).sort();
    expect(beams).toEqual(step < 2 ? [] : ['州桥', '相国寺桥'].sort());
    // 桥面走得上去，桥头两边都站得住
    world.bridges.filter(({ beam }) => beam).forEach((bridge) => { const [c, s] = [Math.cos(bridge.turn), Math.sin(bridge.turn)]; for (const l of [-1, 1]) { const out = l * (bridge.length / 2 + .9); for (const m of [-3, -1.5, 0, 1.5, 3]) { const [x, z] = [bridge.x + c * out + s * m, bridge.z - s * out + c * m]; expect(world.blocks.free(x, z, .4), `${bridge.name} 桥头堵了`).toBe(true); expect(world.wet(x, z)).toBe(false); } } expect(world.height(bridge.x, bridge.z)).toBeCloseTo(HIGH, 3); });
    (city.walk!.bridges ?? []).filter((item) => item.beam && step >= (item.from ?? 0) && step <= (item.to ?? 9)).forEach((item) => { const [x, z] = toWalk(item.at); const near = world.bridges.find(({ name }) => name === item.name)!; expect(Math.hypot(near.x - x, near.z - z) * SHRINK).toBeLessThan(80); expect(item.text).toContain('《东京梦华录》卷一'); });
  }, 300_000);
});
