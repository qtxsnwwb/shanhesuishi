// 行人让开街上摆的东西：木桶、货担、摊子、车马。各城每个年代都查站着的位置和走过的路。
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CAPITAL_CITIES } from '../../src/lib/timeline/cities';
import { buildHongqiao, FIRST, HONGQIAO } from '../../src/lib/timeline/walk-hongqiao';
import { goodsOn, printOf } from '../../src/lib/timeline/walk-goods';
import { readKit, unpack, type Kit } from '../../src/lib/timeline/walk-kit';
import { makeLife } from '../../src/lib/timeline/walk-life';
import { joinKits, marksFiles, useMarks } from '../../src/lib/timeline/walk-marks';
import { eraOf } from '../../src/lib/timeline/walk-parts';
import { walkStart } from '../../src/lib/timeline/city-model';
import { sightsOf } from '../../src/lib/timeline/walk-sights';
import { toWalk } from '../../src/lib/timeline/walk-space';
import { peopleOf } from '../../src/lib/timeline/walk-precinct';
import { laidOut, packProps, pieces, sitsLow } from '../../src/lib/timeline/walk-props';
import { qingFolk } from '../../src/lib/timeline/walk-qing-folk';
import { buildWorld, type Rich } from '../../src/lib/timeline/walk-world';

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (String(key).startsWith('create') || key === 'getImageData' ? () => ({ addColorStop: () => {}, data: new Uint8ClampedArray(1 << 20) }) : () => {}), set: () => true });
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '', fontFamily: '' }));
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}), documentElement: {}, body: {}, fonts: { load: async () => [], ready: Promise.resolve() } });
});
const shelf = new Map<string, Kit>(); const open = async (name: string) => { if (!shelf.has(name)) { const raw = readFileSync(`public/walk/${name}.bin`); shelf.set(name, readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer))); } return shelf.get(name)!; };
/** 贴图用不着，拿空的顶上。 */
const blank = new THREE.Texture(); const skins = new Proxy({}, { get: (_, key) => (['scan', 'keep', 'then'].includes(String(key)) ? undefined : ['wave', 'leaf', 'needle', 'strand', 'hide'].includes(String(key)) ? blank : { d: blank, n: blank }) }) as never;
// 树不看，免得要整张枝叶大图。
vi.mock('../../src/lib/timeline/walk-forest', async (load) => ({ ...(await load<object>()), makeForest: () => ({ group: new THREE.Group(), update: () => false, dispose: () => {}, shore: () => {} }) }));

describe('一件东西占多大地方', () => {
  it('桶当中空着也算占着；架子只算腿；头顶上的棚不算', () => {
    const tub = printOf([new THREE.CylinderGeometry(.5, .4, .8, 16, 1, true).translate(0, .4, 0)]); const area = tub.reduce((sum, [, , w, d]) => sum + w * d, 0); expect(area).toBeGreaterThan(.7); expect(area).toBeLessThan(1.3);
    expect(printOf([new THREE.BoxGeometry(3, .1, 2).translate(0, 2.2, 0)])).toEqual([]); expect(printOf([new THREE.BoxGeometry(3, .1, 2).translate(0, .05, 0)])).toEqual([]);
    const goods = goodsOn([{ name: '桶', matrix: new THREE.Matrix4().makeRotationY(.7).setPosition(20, 0, 30) }], () => [new THREE.BoxGeometry(2, 1, .4).translate(1, .5, 0)], () => 0); const [x, z] = [20 + Math.cos(.7), 30 - Math.sin(.7)]; expect(goods.free(x, z, .2)).toBe(false); expect(goods.free(40 - x, 60 - z, .2)).toBe(true);
  });
});

describe.each(CAPITAL_CITIES.map((city) => [city.name, city] as const))('%s的行人不踩东西', (_, city) => {
  it.each(city.steps.map((_step, step) => [step + 1, step] as const))('第 %i 步', async (_n, step) => {
    const dress = (Array.isArray(city.walk!.dress) ? city.walk!.dress[step] : city.walk!.dress) ?? 'tang'; const era = eraOf(dress);
    useMarks(joinKits(await Promise.all(marksFiles(city, step).map(open)))); const kits = await Promise.all(['trees', sitsLow(era) ? 'furniture-low' : 'furniture-high', 'goods', 'street', 'carts', 'boats', 'animals', 'suburb', ...(sitsLow(era) ? ['early'] : []), ...(era === 'song' ? ['song'] : ['riding'])].map((name) => open(`props/${name}`)));
    const rich: Rich = { skins, small: true, props: packProps(kits, era), build: null }; const world = buildWorld(city, step, rich); const laid = laidOut(); expect(laid.length).toBeGreaterThan(20);
    const goods = goodsOn(laid, (name) => (pieces(name, true).length ? pieces(name, true) : pieces(name)).map(({ shape }) => shape), world.height); const bad = new Set<string>(); let [seen, most] = [0, 0];
    const sights = sightsOf(city, step, world).map(({ stand }) => stand); const every = process.env.ALL ? 1 : Math.max(1, Math.ceil(sights.length / 5)); // 平时每步抽六处；ALL=1 把名胜全走一遍
    const spots = [toWalk(walkStart(city, step)), ...sights.filter((_stand, i) => i % every === 0)] as Array<[number, number]>;
    for (const [x, z] of spots) {
      const life = makeLife(world, dress, 120, false, peopleOf(city, step), null, dress === 'qing' ? qingFolk(city, step) : null);
      for (let i = 0; i < 10 * 20; i += 1) { life.update(1 / 20, i * 50, { x, z, foot: 0 } as never, 1); if (i % 10) continue; const folks = life.folks(); most = Math.max(most, folks.length); for (const one of folks) { seen += 1; if (!goods.free(one.x, one.z, .2)) bad.add(`${one.why ?? '走着的'} ${one.kind}@${one.x.toFixed(0)},${one.z.toFixed(0)}`); } }
      life.dispose(); await new Promise((done) => { setTimeout(done, 0); });
    }
    console.log(`${city.name}${step + 1}：东西 ${laid.length} 件，站 ${spots.length} 处，看了 ${seen} 人次，踩着 ${bad.size} 处 ${[...bad].slice(0, 4).join('；')}`); world.dispose(); expect([...bad].slice(0, 6)).toEqual([]);
  }, 120_000);
});

it('虹桥的行人不踩东西', async () => {
  const kits = await Promise.all(['trees', 'furniture-high', 'goods', 'street', 'carts', 'boats', 'animals', 'suburb', 'song'].map((name) => open(`props/${name}`))); const world = buildHongqiao(await open('build/hongqiao'), { skins, small: true, props: packProps(kits, 'song'), build: null }); const laid = laidOut(); expect(laid.length).toBeGreaterThan(20);
  const goods = goodsOn(laid, (name) => (pieces(name, true).length ? pieces(name, true) : pieces(name)).map(({ shape }) => shape), world.height); const bad = new Set<string>(); let seen = 0;
  for (const [x, z] of [[FIRST.x, FIRST.z], ...sightsOf(HONGQIAO, 0, world).map(({ stand }) => stand)]) { const life = makeLife(world, 'song', 120, false); for (let i = 0; i < 240; i += 1) { life.update(1 / 20, i * 50, { x, z, foot: world.height(x, z) } as never, 1); if (i % 10) continue; for (const one of life.folks()) { seen += 1; if (!goods.free(one.x, one.z, .2)) bad.add(`${one.why ?? '走着的'} ${one.kind}@${one.x.toFixed(0)},${one.z.toFixed(0)}`); } } life.dispose(); }
  console.log(`虹桥：东西 ${laid.length} 件，看了 ${seen} 人次，踩着 ${bad.size} 处 ${[...bad].slice(0, 4).join('；')}`); world.dispose(); expect([...bad].slice(0, 6)).toEqual([]);
}, 120_000);
