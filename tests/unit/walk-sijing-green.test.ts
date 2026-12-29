// 圆明园四十景：和网页上一样连树带花木搭一遍，查树根都埋进土里、鱼池有水、手机上不画荷花、看点跟前不站人。
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES, walkStart } from '../../src/lib/timeline/cities';
import { loadBuild } from '../../src/lib/timeline/walk-build';
import { rootsNow } from '../../src/lib/timeline/walk-forest';
import { loadMarks, useMarks } from '../../src/lib/timeline/walk-marks';
import { loadPlants } from '../../src/lib/timeline/walk-plants';
import { loadProps } from '../../src/lib/timeline/walk-props';
import { heapAt, lotusOn, shoalSpots, SIJING_POSTS } from '../../src/lib/timeline/walk-sijing';
import PLAN from '../../src/lib/timeline/walk-sijing-plan.json';
import { loadSkins } from '../../src/lib/timeline/walk-skin';
import { sightsOf } from '../../src/lib/timeline/walk-sights';
import { inRing, toWalk } from '../../src/lib/timeline/walk-space';
import type { WalkWorld } from '../../src/lib/timeline/walk-world';
import { buildYmy, loadYmy, realSize } from '../../src/lib/timeline/walk-ymy';

type Spot = [number, number];
const city = realSize(CITIES.find((item) => item.name === '圆明园四十景')!); let world: WalkWorld;
beforeAll(async () => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : key === 'measureText' ? () => ({ width: 10 }) : key === 'getImageData' || key === 'createImageData' ? (...all: number[]) => { const [w, h] = all.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; } : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }), createElementNS: () => ({}), documentElement: {}, body: {}, fonts: { load: async () => [], ready: Promise.resolve() } });
  vi.stubGlobal('getComputedStyle', () => ({ fontFamily: 'serif', getPropertyValue: () => '' }));
  vi.stubGlobal('fetch', async (path: string) => new Response(new Uint8Array(readFileSync(`public${path}`))));
  vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new THREE.Texture());
  const [skins, props, trims, marks] = await Promise.all([loadSkins(false), loadProps('ming'), loadBuild('ming'), loadMarks(city, 0), loadYmy(false), loadPlants()]);
  useMarks(marks); world = buildYmy(city, 0, { skins: skins!, small: false, props: props!, build: trims! });
}, 240_000);

describe('四十景的花木、鱼池和看点', () => {
  it('树根、灌木根都低于地面', () => {
    const pots = PLAN.pots as Spot[]; const roots = rootsNow().filter(({ x, z }) => !pots.some(([a, b]) => Math.hypot(a - x, b - z) < .1)); expect(roots.length).toBeGreaterThan(1500);
    const loose = roots.filter(({ x, z, low, size }) => low > Math.min(heapAt(x, z), ...[0, 1, 2, 3].map((k) => heapAt(x + Math.cos(k * 1.571) * .3 * size, z + Math.sin(k * 1.571) * .3 * size))) - .02);
    expect(loose.map(({ name, x, z, low }) => `${name} (${x.toFixed(1)},${z.toFixed(1)}) 高出 ${(low - heapAt(x, z)).toFixed(2)}`)).toEqual([]);
  });
  it('坦坦荡荡鱼池、小池都有水，鱼不游出池子', () => {
    (PLAN.pools as Spot[][]).forEach((ring) => { const [x, z] = [ring.reduce((sum, [a]) => sum + a, 0) / ring.length, ring.reduce((sum, [, b]) => sum + b, 0) / ring.length]; if (inRing(ring, x, z)) expect(world.wet(x, z)).toBe(true); });
    const pool = PLAN.pools[0] as Spot[]; const fish = shoalSpots(pool, 300); expect(fish.length).toBeGreaterThan(200);
    expect(fish.filter(({ x, z, r }) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => !inRing(pool, x + Math.cos(k * .785) * r, z + Math.sin(k * .785) * r)))).toEqual([]);
  });
  it('手机上不画荷花', () => { expect(lotusOn(true)).toBe(false); expect(lotusOn(false)).toBe(true); });
  it('看点三米内没有人，也没有人从正前方近处走过', () => {
    const spots = [{ name: '起点', stand: toWalk(walkStart(city, 0)) as Spot, face: PLAN.sights.find(([from]) => from[0] === 24 && from[1] === 105)![1] as Spot }, ...sightsOf(city, 0, world)]; const bad: string[] = [];
    SIJING_POSTS.filter(({ from }) => from <= 0).forEach(({ who, at, walk }) => { const line = (walk ?? [at]) as Spot[]; const steps = line.flatMap((a, i) => { const b = line[i + 1]; if (!b) return [a]; const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .5); return Array.from({ length: n }, (_, k): Spot => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
      spots.forEach(({ name, stand, face }) => { const [fx, fz] = [face[0] - stand[0], face[1] - stand[1]]; const long = Math.hypot(fx, fz) || 1; const hit = steps.find(([x, z]) => { const [dx, dz] = [x - stand[0], z - stand[1]]; const d = Math.hypot(dx, dz); return d < 3 || (d < 7 && (dx * fx + dz * fz) / long / d > .94); }); if (hit) bad.push(`${name} ${stand.map((v) => v.toFixed(1))}：${who} ${hit.map((v) => v.toFixed(1))}`); }); });
    expect(bad).toEqual([]);
  });
});
