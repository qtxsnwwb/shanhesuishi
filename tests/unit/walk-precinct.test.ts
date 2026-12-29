// 什么地方有什么人：老百姓不进宫，妃嫔只在后宫，寺庙有僧人，集市有店家和买家；跟着走的人不穿墙。
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CAPITAL_CITIES } from '../../src/lib/timeline/cities';
import { makeLife } from '../../src/lib/timeline/walk-life';
import { COURT, isClosed, mayEnter, peopleOf, whoIn, type Area } from '../../src/lib/timeline/walk-precinct';
import { SHRINK } from '../../src/lib/timeline/walk-space';
import { makeTalk } from '../../src/lib/timeline/walk-talk';
import { buildWorld, type WalkWorld } from '../../src/lib/timeline/walk-world';
import type { City } from '../../src/lib/timeline/city-model';

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});
const cityOf = (name: string) => CAPITAL_CITIES.find((city) => city.name === name)!;
type Seen = { kind: string; as?: string; area: Area | null; led: boolean };
/** 每一类地方挑一处空地站着，看八秒里周围都是谁、走到了哪儿。 */
async function watch(city: City, step: number, only?: Area[], seconds = 8) {
  const world = buildWorld(city, step); const spots = new Map<Area | 'street', Array<[number, number]>>(); const [bx, by, bw, bh] = city.box.map((value) => value / SHRINK);
  const roomy = (x: number, z: number) => world.blocks.free(x, z, 2) && !world.wet(x, z) && [[5, 0], [-5, 0], [0, 5], [0, -5]].filter(([a, b]) => world.blocks.free(x + a, z + b, .6) && world.area(x + a, z + b) === world.area(x, z)).length > 2;
  for (let x = bx; x < bx + bw; x += 6) for (let z = by; z < by + bh; z += 6) { const area = world.area(x, z) ?? 'street'; if (only && !only.includes(area as Area)) continue; const list = spots.get(area) ?? []; if (list.length < 400 && roomy(x, z)) { list.push([x, z]); spots.set(area, list); } }
  const seen = new Map<Area | 'street', Seen[]>(); const bad: string[] = [];
  for (const [area, list] of spots) for (const share of [.3, .7]) { const [x, z] = list[Math.floor(list.length * share)]; const got = await around(world, city, step, x, z, bad, seconds); seen.set(area, [...(seen.get(area) ?? []), ...got]); }
  world.dispose(); return { seen, bad };
}
async function around(world: WalkWorld, city: City, step: number, x: number, z: number, bad: string[], seconds: number) {
  await new Promise((done) => { setTimeout(done, 0); });
  const life = makeLife(world, 'tang', 120, false, peopleOf(city, step)); const me = { x, z }; let last: Seen[] = [];
  for (let i = 0; i < seconds * 30; i += 1) {
    life.update(1 / 30, i / 30, { ...me, foot: 0 } as never, 1); if (i % 15) continue;
    const folks = life.folks(); last = folks.map((one) => ({ kind: one.kind, as: one.as, led: one.led, area: world.area(one.x, one.z) }));
    // 站着不动的都得有缘由：看货的在铺子跟前，说话的有对家，歇脚的背后有墙有树。
    folks.forEach((one) => { if (one.why === null || one.why === 'post') return; const at = `${city.name}${step} ${one.kind}@${one.x.toFixed(1)},${one.z.toFixed(1)}`; const beside = (gap: number) => folks.some((other) => other !== one && Math.hypot(other.x - one.x, other.z - one.z) < gap); const shop = world.fronts.some((front) => Math.hypot(front[0] - one.x, front[1] - one.z) < 3.6);
      if (one.why === undefined) bad.push(`没来由站着 ${at}`); if (one.why === 'buy' && !shop) bad.push(`跟前没铺子 ${at}`); if (one.why === 'talk' && !shop && !beside(6)) bad.push(`没人跟他说话 ${at}`); if (one.why === 'rest' && world.blocks.free(one.x, one.z, 1.1)) bad.push(`空地里歇脚 ${at}`); });
    folks.forEach((one, k) => { const { area } = last[k]; const at = `${city.name}${step} ${one.led ? '跟着的' : ''}${one.kind}@${one.x.toFixed(1)},${one.z.toFixed(1)} ${area}`; if (!one.led && !mayEnter(one.kind, area)) bad.push(`走错地方 ${at}`); if (one.led && isClosed(area) !== COURT.includes(one.kind as never) && one.kind !== 'porter') bad.push(`跟错地方 ${at}`); if (!world.blocks.free(one.x, one.z, .15)) bad.push(`穿墙 ${at}`); });
  }
  life.dispose(); return last;
}

describe('谁能去哪儿', () => {
  it('老百姓进不了宫城和衙署，宫里人不上街', () => {
    const closed: Area[] = ['front', 'inner', 'garden', 'yard', 'office', 'fort', 'school', 'sealed', 'altar'];
    closed.forEach((area) => { expect(isClosed(area)).toBe(true); ['man', 'woman', 'porter', 'elder', 'monk', 'farmer'].forEach((kind) => expect(mayEnter(kind, area), `${kind} ${area}`).toBe(false)); });
    COURT.forEach((kind) => [null, 'temple', 'market', 'ward', 'country', 'dock'].forEach((area) => expect(mayEnter(kind, area as Area | null), `${kind} ${area}`).toBe(false)));
  });
  it('妃嫔只在后宫和御苑，官员不进后宫', () => {
    ['front', 'yard', 'office', 'school', 'sealed', 'altar'].forEach((area) => expect(mayEnter('consort', area as Area)).toBe(false)); expect(mayEnter('consort', 'inner')).toBe(true); expect(mayEnter('official', 'inner')).toBe(false);
  });
  it('衣服没下载成的人不抽', () => { for (let i = 0; i < 20; i += 1) expect(whoIn('temple', i / 20, (kind) => kind === 'man')).toBe('man'); });
  it('宫里人总会应一声；没有史料的年代，街上的人不搭话', () => {
    const chat = makeTalk('邺城', 4); expect(chat.has('man')).toBe(false); COURT.forEach((kind) => { expect(chat.has(kind)).toBe(true); const said = chat.pick({}, kind)!; expect(said.says).not.toBe(''); expect(said.from).toBe(''); });
    CAPITAL_CITIES.forEach((city) => { const talk = makeTalk(city.name, city.walk!.show); (['buyer', 'pilgrim', 'farmer', ...COURT] as const).forEach((look) => { const one = {}; for (let i = 0; i < 9; i += 1) expect(talk.pick(one, look), `${city.name} ${look}`).not.toBeNull(); }); });
  });
});

describe.each(CAPITAL_CITIES.map((city) => [city.name, city] as const))('%s里都是谁', (_, city) => {
  it('各在各的地方，没人穿墙', async () => {
    const { seen, bad } = await watch(city, city.walk!.show); const count = (area: Area | 'street') => { const all = seen.get(area) ?? []; const out: Record<string, number> = {}; all.forEach((one) => { const key = one.as ?? one.kind; out[key] = (out[key] ?? 0) + 1; }); return out; };
    console.log(city.name, [...seen.keys()].map((area) => `${area} ${JSON.stringify(count(area))}`).join('\n  ')); expect(bad.slice(0, 5)).toEqual([]);
    if (seen.has('temple')) expect(seen.get('temple')!.some((one) => one.kind === 'monk'), '寺庙有僧人').toBe(true);
    if (seen.has('market')) { const roles = seen.get('market')!.map((one) => one.as); expect(roles).toContain('shop'); expect(roles).toContain('buyer'); }
    if (seen.has('inner')) expect(seen.get('inner')!.some((one) => one.kind === 'maid')).toBe(true);
    if (seen.has('country')) expect(seen.get('country')!.some((one) => one.kind === 'farmer')).toBe(true);
  }, 300_000);
});

describe('荒废的年代人少', () => {
  it.each([['汉长安', 4], ['汉魏洛阳', 1], ['邺城', 4], ['隋唐洛阳', 4]] as const)('%s第 %i 步', (name, step) => { const world = buildWorld(cityOf(name), step); expect(world.left).toBeLessThan(.5); world.dispose(); });
  it.each([2, 3, 4, 5])('北京天安门到午门的御道上只有官员和侍卫，太庙、社稷坛照旧（第 %i 步）', async (step) => {
    const city = cityOf('北京'); const world = buildWorld(city, step); const bad: string[] = [];
    for (let z = 555; z <= 720; z += 5) for (const x of [474, 494.7, 515]) { const area = world.area(x, z); expect(area, `${x},${z}`).toBe('office'); ['porter', 'woman', 'farmer', 'man', 'elder'].forEach((kind) => expect(mayEnter(kind, area)).toBe(false)); }
    for (const [x, y] of [[3762, 4235], [3163, 4235]]) expect(world.area(x / SHRINK, y / SHRINK)).toBe('altar');
    const seen: Seen[] = []; for (const z of [580, 625]) seen.push(...await around(world, city, step, 494.7, z, bad, 8));
    const here = seen.filter(({ area }) => area === 'office'); console.log(step, here.map((one) => one.as ?? one.kind).join(' ')); world.dispose();
    expect(here.length).toBeGreaterThan(0); here.forEach((one) => expect(COURT, one.kind).toContain(one.kind)); expect(bad.filter((text) => text.startsWith('走错地方'))).toEqual([]);
  }, 300_000);
  it('建康、洛阳荒了以后城里是农田', () => { for (const [name, step] of [['汉魏洛阳', 5], ['建康', 5]] as const) { const city = cityOf(name); const world = buildWorld(city, step); const [bx, by, bw, bh] = city.box.map((value) => value / SHRINK); let fields = 0; let all = 0; for (let x = bx; x < bx + bw; x += 20) for (let z = by; z < by + bh; z += 20) { all += 1; fields += Number(world.area(x, z) === 'country'); } expect(fields / all).toBeGreaterThan(.6); world.dispose(); } });
});
