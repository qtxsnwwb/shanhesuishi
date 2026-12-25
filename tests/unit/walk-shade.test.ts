import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { makeShade, withFolk, type ShadeNow } from '../../src/lib/timeline/walk-shade';
import { LOOKS, type Hour } from '../../src/lib/timeline/walk-sky';

const lay = (hour: Hour, more: Partial<ShadeNow> = {}) => {
  const scene = new THREE.Scene(); const shade = makeShade({} as THREE.WebGLRenderer, scene, new THREE.DirectionalLight(), { value: new THREE.Vector2(.002, 400) }, { most: 8, small: false, real: false });
  shade.draw({ hero: { x: 0, y: 0, z: 0, air: 0 }, me: { x: 0, z: 0 }, people: [], beasts: [], from: LOOKS[hour].from, night: hour === 'night', bulbs: [], heroBody: null, crowd: null, height: () => 0, inside: () => false, ...more });
  const shape = shade.mesh.geometry as THREE.InstancedBufferGeometry; const read = (name: string, i = 0) => [...(shape.getAttribute(name).array as Float32Array)].slice(i * 4, i * 4 + 4); return { n: shape.instanceCount, foot: read('foot'), cast: read('fall'), rise: read('rise'), other: read('fall', 1) };
};
describe('人的影子', () => {
  it('接得上三维库自带的影子算法', () => { const chunk = withFolk(THREE.ShaderChunk.shadowmap_pars_fragment); expect(chunk).toContain('shadowIntensity ) * folkShade()'); expect(chunk.indexOf('float folkShade')).toBeLessThan(chunk.indexOf('float getShadow(')); });
  it('朝背着太阳的一边倒，太阳低的时候长', () => {
    for (const hour of ['dawn', 'day', 'dusk'] as const) { const [x, z, len] = lay(hour).cast; const [fx, , fz] = LOOKS[hour].from; expect(x * fx + z * fz).toBeLessThan(0); expect(Math.hypot(x, z)).toBeCloseTo(1, 3); expect(len).toBeGreaterThan(1); }
    expect(lay('dusk').cast[2]).toBeGreaterThan(lay('day').cast[2] * 1.8); expect(lay('dawn').cast[2]).toBeGreaterThan(lay('day').cast[2] * 1.8);
  });
  it('屋里没有太阳的影子，脚下那团还在', () => { const at = lay('day', { inside: () => true }); expect(at.cast[3]).toBe(0); expect(at.foot[3]).toBeGreaterThan(.2); });
  it('夜里在灯下，影子背着灯，比白天淡', () => { const at = lay('night', { bulbs: [[-2, 3, 0]] }); expect(at.cast[0]).toBeCloseTo(1, 3); expect(at.cast[3]).toBeGreaterThan(.1); expect(at.cast[3]).toBeLessThan(lay('day').cast[3]); });
  it('跟着坡走；跳起来脚下那团变淡；水里、飞着没有', () => { const [fx, , fz] = LOOKS.day.from; const k = Math.hypot(fx, fz); const slope = lay('day', { height: (x, z) => -(x * fx + z * fz) / k * .3 }); expect(slope.rise[1]).toBeCloseTo(slope.cast[2] * .3, 2); expect(lay('day', { hero: { x: 0, y: 0, z: 0, air: .8 } }).foot[3]).toBeLessThan(lay('day').foot[3] * .4); expect(lay('day', { hero: null }).n).toBe(0); });
});
