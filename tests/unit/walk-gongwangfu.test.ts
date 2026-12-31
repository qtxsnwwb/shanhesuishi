// 真实大小的恭王府：从宫门外走得到每一处，站的地方不挤不湿；人按身份站好；荷只有叶子；零件不超重。
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { GONGWANGFU, GWF_FIRST, buildGongwangfu } from '../../src/lib/timeline/walk-gongwangfu';
import { GWF_SPOTS, GWF_TALKS } from '../../src/lib/timeline/walk-gongwangfu-folk';
import { joinKits, marksFiles, useMarks } from '../../src/lib/timeline/walk-marks';
import { loadProps, pieces, useProps } from '../../src/lib/timeline/walk-props';
import { findWay, sightsOf } from '../../src/lib/timeline/walk-sights';
import { moored, rowed } from './walk-boat';
import type { WalkWorld } from '../../src/lib/timeline/walk-world';

let world: WalkWorld;
beforeAll(async () => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (String(key).startsWith('create') ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
  const kits = await Promise.all(marksFiles(GONGWANGFU, 0).map(async (file) => { const raw = readFileSync(`public/walk/${file}.bin`); return readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); }));
  expect(kits.length).toBeGreaterThan(0); useMarks(joinKits(kits)); world = buildGongwangfu();
}, 300_000);

describe('恭王府', () => {
  it('每一处看点都从宫门外走得到，站的地方空着、不在水里', async () => {
    const list = sightsOf(GONGWANGFU, 0, world); expect(list.length).toBeGreaterThan(15); const lost: string[] = []; const bad: string[] = [];
    for (const sight of list) { const [x, z] = sight.stand; if (!world.blocks.free(x, z, .4) || world.wet(x, z)) bad.push(sight.name); if (!findWay(world, [GWF_FIRST.x, GWF_FIRST.z], sight).work(9e9)!.length) lost.push(sight.name); await new Promise((done) => { setTimeout(done, 0); }); }
    expect(bad, '站位').toEqual([]); expect(lost, '走不到').toEqual([]);
  }, 300_000);
  it('什刹海和园里的水：停着的小船上得去、划得动', () => { expect(moored(world, '恭王府').length).toBeGreaterThan(0); rowed(world, '恭王府'); }, 300_000);
  it('王爷、福晋、太监、侍卫、仆妇都在，没有站进墙里或水里', () => {
    ['王爷', '福晋', '王府的太监', '王府的侍卫', '府里的仆妇'].forEach((called) => { expect(GWF_SPOTS.some((one) => one.called === called), called).toBe(true); expect(GWF_TALKS.some((one) => one.called === called), called).toBe(true); });
    expect(GWF_SPOTS.filter(({ at }) => !world.blocks.free(at[0] / 7, at[1] / 7, .35) || world.wet(at[0] / 7, at[1] / 7)).map((one) => `${one.called} ${one.at}`)).toEqual([]);
  });
  it('说明写清是四月初、哪些是示意', () => { expect(GONGWANGFU.note).toContain('农历四月初'); expect(GONGWANGFU.note).toContain('示意'); expect(GONGWANGFU.sizes.some((one) => one.basis === '实测')).toBe(true); });
  it('零件不超过六兆', () => { expect(statSync('public/walk/marks/gongwangfu.bin').size).toBeLessThan(6 * 1024 * 1024); });
});
describe('四月初的荷', () => {
  it('只有叶子，没有花', async () => {
    vi.stubGlobal('fetch', async (url: string) => { const raw = readFileSync(`public${String(url).split('?')[0]}`); return new Response(new Uint8Array(raw)); });
    vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new THREE.Texture());
    const props = await loadProps('ming'); if (!props) return expect.fail('零件没读出来'); useProps(props, 'ming');
    expect(pieces('lotus').some((one) => one.paint === 'cloth')).toBe(true); expect(pieces('lotus-leaf').length).toBeGreaterThan(0); expect(pieces('lotus-leaf').some((one) => one.paint === 'cloth')).toBe(false); useProps(null);
  });
});
