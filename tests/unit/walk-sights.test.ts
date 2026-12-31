// 名胜：每座城、每个年代列得出来，从起点走得过去；位置写进网址再读回来不变；对白都有出处。
import { GONGWANGFU } from '../../src/lib/timeline/walk-gongwangfu';
import { HONGQIAO } from '../../src/lib/timeline/walk-hongqiao';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CAPITAL_CITIES } from '../../src/lib/timeline/cities';
import { readHash, walkHash, walkStart } from '../../src/lib/timeline/city-model';
import { toWalk } from '../../src/lib/timeline/walk-space';
import { findWay, sightsOf } from '../../src/lib/timeline/walk-sights';
import { commonSays, looksAt, makeTalk, rolesOf, TALKS, talksAt, type Look } from '../../src/lib/timeline/walk-talk';
import { buildWorld } from '../../src/lib/timeline/walk-world';

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});

describe.each(CAPITAL_CITIES.map((city) => [city.name, city] as const))('%s的名胜', (_, city) => {
  it('从起点走得过去', async () => {
    const step = city.walk!.show; const world = buildWorld(city, step); const list = sightsOf(city, step, world); expect(list.length).toBeGreaterThan(4); expect(new Set(list.map((item) => item.name)).size).toBe(list.length); const lost: string[] = []; const off: string[] = []; let slow = 0;
    for (const sight of list) { expect(sight.text, sight.name).not.toBe(''); if (sight.away(...(sight.stand.map((v) => Math.round(v * 10) / 10) as [number, number])) > 0) off.push(sight.name); const from = performance.now(); const way = findWay(world, toWalk(walkStart(city, step)), sight).work(9e9)!; slow = Math.max(slow, performance.now() - from); if (!way.length) lost.push(sight.name); await new Promise((done) => { setTimeout(done, 0); }); }
    console.log(city.name, `名胜 ${list.length} 走不到 ${lost.join('、') || '无'} 最慢 ${slow.toFixed(0)} 毫秒`); expect(off, '直接到要站在圈里').toEqual([]); expect(lost.length).toBeLessThanOrEqual(list.length * .25); world.dispose();
  }, 300_000);
});

describe('位置写进网址', () => {
  it('写了能读回来', () => { const view = { x: 12.3, z: -45.6, y: 7.5, yaw: 181, pitch: -9, hour: 'dusk' }; expect(readHash(walkHash(2, view))).toEqual({ step: 2, walk: true, view }); });
  it('写坏的当没有', () => { expect(readHash('#walk-3@1,2,x,4,5,day')).toEqual({ step: 2, walk: true, view: null }); expect(readHash('#walk-3@1,2,3,4,5,noon').view).toBeNull(); expect(readHash('#4')).toEqual({ step: 3, walk: false, view: null }); expect(readHash('')).toEqual({ step: 0, walk: false, view: null }); });
});

describe('和城里人说话', () => {
  const LOOKS: Look[] = ['guard', 'shop', 'porter', 'man', 'woman', 'monk', 'elder'];
  const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  it('城名、步数对得上，句句有出处，没有重样的', () => {
    const seen = new Set<string>();
    TALKS.forEach((talk) => { const city = [...CAPITAL_CITIES, HONGQIAO, GONGWANGFU].find((item) => item.name === talk.city)!; expect(city, talk.city).toBeTruthy(); expect(talk.steps[0]).toBeLessThanOrEqual(talk.steps[1]); expect(talk.steps[1]).toBeLessThan(city.steps.length); if (talk.look !== 'all') expect(talk.called).not.toBe('');
      talk.says.forEach((say) => { expect(say.from, say.text).toMatch(/^(《.+》|恭王府博物馆网站「)/); expect(say.text.length, say.text).toBeLessThan(63); expect(say.text, '古人不说公元').not.toMatch(/\d{3,4} ?年/); const key = `${talk.city}${say.text}`; expect(seen.has(key), key).toBe(false); seen.add(key); }); });
  });
  it('九处城址最有看头的年代，至少三十句、八种身份，样样人都有话说', () => {
    const table = CAPITAL_CITIES.map((city) => { const step = city.walk!.show; const roles = LOOKS.filter((look) => looksAt(city.name, step, look)).flatMap((look) => rolesOf(city.name, step, look)); return { city: city.name, step, roles: roles.length, says: roles.reduce((sum, role) => sum + role.says.length, 0) + commonSays(city.name, step).length }; });
    console.table(table); table.forEach((row) => { expect(row.says, row.city).toBeGreaterThanOrEqual(30); expect(row.roles, row.city).toBeGreaterThanOrEqual(8); });
    CAPITAL_CITIES.forEach((city) => LOOKS.filter((look) => look !== 'monk' && look !== 'elder').forEach((look) => expect(looksAt(city.name, city.walk!.show, look), `${city.name} ${look}`).toBe(true)));
  });
  it('一个人的身份不变，说的是自己身份的话；没听完以前不重样', () => {
    CAPITAL_CITIES.forEach((city) => { const step = city.walk!.show; for (let seed = 1; seed < 6; seed += 1) {
      const chat = makeTalk(city.name, step, dice(seed * 977)); const one = {}; const role = chat.roleOf(one, 'shop'); const all = [...role.says, ...commonSays(city.name, step)]; const heard: string[] = [];
      all.forEach(() => { const said = chat.pick(one, 'shop')!; expect(said.called).toBe(role.called); expect(said.says.endsWith(said.text)).toBe(true); heard.push(said.text); });
      expect(new Set(heard)).toEqual(new Set(all.map((say) => say.text))); expect(role.says.map((say) => say.text)).toContain(heard[0]);
      const bye = chat.pick(one, 'shop')!; expect(bye.from, '说完了就请你去问别人').toBe(''); expect(bye.called).toBe(role.called); expect(chat.pick(one, 'shop')!.from, '过后再问从头说起').not.toBe('');
    } });
  });
  it('挨着问十个路人，十句都不一样，身份也不止一种', () => {
    CAPITAL_CITIES.forEach((city) => { const chat = makeTalk(city.name, city.walk!.show, dice(4321)); const said = Array.from({ length: 10 }, (_, i) => chat.pick({}, (['man', 'woman', 'shop', 'man', 'porter'] as const)[i % 5])!); expect(new Set(said.map((one) => one.text)).size, city.name).toBe(10); expect(new Set(said.map((one) => one.called)).size, city.name).toBeGreaterThan(1); });
  });
  it('没有史料的年代不搭话', () => { const quiet = CAPITAL_CITIES.flatMap((city) => city.steps.map((_, step) => [city.name, step] as const)).filter(([name, step]) => !talksAt(name, step)); expect(quiet.length).toBeGreaterThan(0); quiet.forEach(([name, step]) => expect(makeTalk(name, step).any).toBe(false)); });
});
