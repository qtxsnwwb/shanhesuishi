import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { QING_SPOTS, QING_TALKS } from '../../src/lib/timeline/walk-qing';
import { CLEAR, makeLife } from '../../src/lib/timeline/walk-life';
import { peopleOf } from '../../src/lib/timeline/walk-precinct';
import { BANNERS, post, roleOf } from '../../src/lib/timeline/walk-people-qing';
import { placesOf, qingFolk } from '../../src/lib/timeline/walk-qing-folk';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { joinKits, marksFiles, useMarks } from '../../src/lib/timeline/walk-marks';
import { sightsOf } from '../../src/lib/timeline/walk-sights';
import { SHRINK } from '../../src/lib/timeline/walk-space';
import { TALKS } from '../../src/lib/timeline/walk-talk';
import { buildWorld } from '../../src/lib/timeline/walk-world';

const city = CITIES.find((item) => item.name === '北京')!;
describe('清代北京的人', () => {
  it('至少三十句、八种身份，每句带书名，不说公元年', () => {
    const says = QING_TALKS.flatMap((talk) => talk.says); expect(says.length).toBeGreaterThanOrEqual(30); expect(new Set(QING_TALKS.map((talk) => talk.look)).size).toBeGreaterThanOrEqual(8);
    says.forEach(({ text, from }) => { expect(from, text).toMatch(/^《.+》/); expect(text).not.toMatch(/\d{3,4}|公元/); expect(text.length).toBeLessThan(63); });
    QING_TALKS.forEach((talk) => expect(talk.steps[1]).toBeLessThan(city.steps.length));
    const all = TALKS.filter((talk) => talk.city === '北京').flatMap((talk) => talk.says.map((say) => say.text)); expect(new Set(all).size).toBe(all.length);
  });
  it('清朝的城门名字：外城西门叫广宁门，前面几步照旧', () => { const west = city.gates.filter(({ name }) => /^广[宁安]门$/.test(name)); expect(west.map(({ name, from, to }) => [name, from, to])).toEqual([['广安门', 3, 3], ['广宁门', 4, undefined]]); });
  it('每处人物都写了凭据，地块名对得上', () => { expect(city.steps[4].time).toContain('1790'); QING_SPOTS.forEach((item) => { expect(item.why.length).toBeGreaterThan(1); expect(item.many).toBeGreaterThan(0); }); });
  it('几个人站一处，隔开一米四以上；内城多旗人，外城多汉人，雍和宫是喇嘛', () => {
    QING_SPOTS.forEach((item) => { const list = placesOf(item); expect(list.length).toBe(item.many); list.forEach((a, i) => list.forEach((b, k) => { if (k > i) expect(Math.hypot(a.x - b.x, a.z - b.z), item.role).toBeGreaterThan(1.4); })); });
    const folk = qingFolk(city, 4)!; expect(qingFolk(city, 3)).toBeNull(); const part = (kind: string, x: number, y: number, role: string) => Array.from({ length: 100 }, (_, i) => folk.roleAt(kind, x / SHRINK, y / SHRINK, (i + .5) / 100)).filter((one) => one === role).length;
    const flag = (x: number, y: number) => BANNERS[post.bannerAt(x / SHRINK, y / SHRINK)].name; expect([[4553, 60], [2099, 60], [6600, 943], [6600, 2810], [120, 727], [120, 2800], [5194, 5300], [1443, 5300]].map(([x, y]) => flag(x, y))).toEqual(['镶黄旗', '正黄旗', '正白旗', '镶白旗', '正红旗', '镶红旗', '正蓝旗', '镶蓝旗']); expect(['镶黄旗', '正黄旗', '正白旗']).toContain(flag(3440, 3975));
    expect(roleOf('guard', .5)).toBe('sentry'); expect(QING_SPOTS.filter(({ role }) => role === 'banner').every(({ at }) => at[1] > 3881 && at[1] < 4180)).toBe(true);
    expect(part('man', 5535, 2795, 'bannerman')).toBeGreaterThan(60); expect(part('woman', 3463, 6000, 'hanwoman')).toBeGreaterThan(70); expect(part('monk', 5312, 300, 'lama')).toBe(100); expect(part('monk', 5310, 2450, 'monk')).toBe(100); expect([[5574, 2700], [3420, 6000], [2300, 5860]].map(([x, y]) => folk.shopCalled(x / SHRINK, y / SHRINK))).toEqual(['店家', '前门外的店家', '琉璃厂的书铺伙计']);
  });
  it('走得上三台、进得了太和殿，也爬得上万春亭；每处人物站得住', async () => {
    const pen: unknown = new Proxy({}, { get: (_, key) => (String(key).startsWith('create') ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true }); vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}), documentElement: {} });
    useMarks(joinKits(await Promise.all(marksFiles(city, 4).map(async (file) => { const raw = readFileSync(`public/walk/${file}.bin`); return readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); }))));
    const world = buildWorld(city, 4); const { blocks } = world; blocks.doors.forEach((door) => { door.block.off = true; });
    /** 一步一步往前走，被挡住就停；返回停在哪、脚下多高。 */
    const walk = (x: number, from: number, to: number) => { let [z, feet] = [from / SHRINK, 0]; const at = x / SHRINK; feet = Math.max(world.height(at, z), blocks.floor(at, z, feet)); const way = Math.sign(to - from); while (Math.abs(z - to / SHRINK) > .15) { const next = z + way * .1; const [px, pz] = blocks.push(at, next, .3, feet); if (Math.hypot(px - at, pz - next) > .05 || !world.climb(at, z, at, next, feet)) break; z = next; feet = Math.max(world.height(at, z), blocks.floor(at, z, feet)); } return { y: Math.round(z * SHRINK), feet }; };
    const hall = walk(3466, 3635, 3485); expect(hall.y, `停在 ${hall.y}，高 ${hall.feet.toFixed(1)}`).toBeLessThan(3490); expect(hall.feet).toBeGreaterThan(3.2);
    const top = walk(3462, 2690, 2650); expect(top.y, `停在 ${top.y}，高 ${top.feet.toFixed(1)}`).toBeLessThan(2655); expect(top.feet).toBeGreaterThan(34);
    // 前门大街：从箭楼南边一直走到天桥，两边铺子紧挨着，街心窄了但不堵。
    const road = walk(3463, 5640, 6640); expect(road.y, `前门大街停在 ${road.y}`).toBeGreaterThan(6630);
    const open = (z: number, side: number) => { let far = 0; while (far < 20 && blocks.free(3463 / SHRINK + side * far, z, .3)) far += .25; return far; };
    const wide = Array.from({ length: 36 }, (_, i) => 842 + i).map((z) => open(z, 1) + open(z, -1)); expect(Math.max(...wide)).toBeLessThan(14); expect(Math.min(...wide)).toBeGreaterThan(5);
    const shops = world.fronts.filter(([x, z]) => Math.abs(x - 3463 / SHRINK) < 8 && z > 805 && z < 960); expect(shops.length).toBeGreaterThan(28);
    // 宫禁里不挑灯笼杆；外金水桥中间一座走得过去。
    const poles = world.lamps.filter(([x, , z]) => z > 3890 / SHRINK && z < 5160 / SHRINK && Math.abs(x - 3463 / SHRINK) < 27).map(([x, y, z]) => `${Math.round(x * SHRINK)},${Math.round(z * SHRINK)} 高 ${y.toFixed(1)}`); expect(poles.join("；")).toBe("");
    const bridge = walk(3463, 4700, 4530); expect(bridge.y, `金水桥停在 ${bridge.y}`).toBeLessThan(4535);
    const bad = QING_SPOTS.filter(({ steps }) => !steps).filter(({ at }) => { const [x, z] = [at[0] / SHRINK, at[1] / SHRINK]; const feet = world.height(x, z); const [a, b] = blocks.push(x, z, .4, feet); return Math.hypot(a - x, b - z) > .6 || world.wet(x, z); }).map(({ role, at }) => `${role} ${at}`); expect(bad).toEqual([]);
    // 大栅栏：从前门大街穿过木栅栏一直走到西头；东四：十字路口南北、东西都走得通，四个角有铺子。
    const across = (y: number, from: number, to: number) => { let [x, feet] = [from / SHRINK, 0]; const z = y / SHRINK; const way = Math.sign(to - from); while (Math.abs(x - to / SHRINK) > .15) { const next = x + way * .1; const [px, pz] = blocks.push(next, z, .3, feet); if (Math.hypot(px - next, pz - z) > .05 || !world.climb(x, z, next, z, feet)) break; x = next; feet = Math.max(world.height(x, z), blocks.floor(x, z, feet)); } return Math.round(x * SHRINK); };
    expect(across(5846, 3463, 2745), '大栅栏').toBeLessThan(2750); expect(across(2795, 5180, 5890), '东四横街').toBeGreaterThan(5885); expect(walk(5535, 2470, 3120).y, '东四竖街').toBeGreaterThan(3110);
    const near = (cx: number, cy: number, r: number) => world.fronts.filter(([x, z]) => Math.abs(x * SHRINK - cx) < r && Math.abs(z * SHRINK - cy) < r); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) expect(near(5535 + a * 75, 2795 + b * 75, 74).length, `东四 ${a},${b}`).toBeGreaterThan(3);
    // 人：前门大街比铺面多少算出来的少两成，站着的谁也不和谁叠在一起。
    const folk = qingFolk(city, 4)!; expect(folk.share(3463 / SHRINK, 6000 / SHRINK)).toBe(.8); expect(folk.share(3463 / SHRINK, 4700 / SHRINK)).toBe(1);
    { const count = (qing: typeof folk | null) => { const life = makeLife(world, 'qing', 120, false, peopleOf(city, 4), null, qing); life.update(1 / 30, 0, { x: 3463 / SHRINK, z: 5950 / SHRINK, foot: 0 } as never, 1); const n = life.folks().length; life.dispose(); return n; }; const part = count(folk) / count(null); if (process.env.SEE) console.log('前门人数比', count(folk), count(null)); expect(part).toBeGreaterThan(.7); expect(part).toBeLessThan(.84); }
    for (const [x, y] of [[3463, 5950], [3463, 3600], [5535, 2795], [3150, 5842], [5312, 470]]) { const life = makeLife(world, 'qing', 120, false, peopleOf(city, 4), null, folk); const me = { x: x / SHRINK, z: y / SHRINK, foot: 0 }; let [close, all, brush] = [0, 0, 0];
      for (let i = 0; i < 360; i += 1) { life.update(1 / 30, i / 30, me as never, 1); if (i % 40) continue; const folks = life.folks(); all = folks.length; folks.forEach((a, k) => folks.forEach((b, q) => { if (q <= k) return; const gap = Math.hypot(a.x - b.x, a.z - b.z); if (gap < .7) { if (a.why && b.why) close += 1; else brush += 1; } })); }
      if (process.env.SEE) console.log(x, y, '人', all, '站着叠', close, '擦肩', brush); expect(close, `${x},${y} 叠着 ${close} 对`).toBeLessThan(3); expect(all, `${x},${y}`).toBeGreaterThan(10); life.dispose(); }
    // 落脚点：头一眼跟前、身后镜头那里都没人站着；固定的站位也没有压在落脚点上的。
    const stops = sightsOf(city, 4, world).filter(({ name }) => /太和殿|雍和宫|东四|午门|隆福寺|国子监|琉璃厂|前门|太庙/.test(name)); expect(stops.length).toBeGreaterThan(4);
    const tight = stops.flatMap(({ name, stand }) => folk.standers.filter((one) => Math.hypot(one.x - stand[0], one.z - stand[1]) < CLEAR).map((one) => `${name} ${one.role} ${Math.round(one.x * SHRINK)},${Math.round(one.z * SHRINK)}`)); expect(tight).toEqual([]);
    for (const { name, stand, face } of stops) { const life = makeLife(world, 'qing', 120, false, peopleOf(city, 4), null, folk); const look = Math.atan2(face[0] - stand[0], face[1] - stand[1]); life.update(1 / 30, 0, { x: stand[0], z: stand[1], face: look, foot: 0 } as never, 1); const eye = [stand[0] - Math.sin(look) * 5.6, stand[1] - Math.cos(look) * 5.6]; const close = life.folks().filter((one) => one.why && (Math.hypot(one.x - stand[0], one.z - stand[1]) < 2.8 || Math.hypot(one.x - eye[0], one.z - eye[1]) < 2.2)); expect(close, name).toEqual([]);
      // 站着不动看十秒，也没人从跟前穿过去。
      let passed = 0; for (let i = 0; i < 300; i += 1) { life.update(1 / 30, i / 30, { x: stand[0], z: stand[1], face: look, foot: 0 } as never, 1); if (i % 10 === 0) passed += life.folks().filter((one) => Math.hypot(one.x - stand[0], one.z - stand[1]) < 2.5).length; } expect(passed, `${name} 跟前有人走过`).toBe(0); life.dispose(); }
    world.dispose();
  }, 300_000);
  it('太和殿官员按班次朝着殿，或者两两说话；喇嘛也不排成一排', () => {
    const near = (role: string) => QING_SPOTS.filter((item) => item.role === role); const ranks = [...near('civil'), ...near('military')].filter(({ at }) => at[1] < 3870);
    expect(ranks.filter(({ faces }) => Math.abs(faces - Math.PI) < .2).length).toBe(2); expect(ranks.some(({ many }) => many === 2)).toBe(true); const ways = (list: typeof ranks) => new Set(list.flatMap((item) => placesOf(item).map(({ way }) => Math.round(way * 20)))).size; expect(ways(ranks)).toBeGreaterThan(6);
    expect(ranks.every(({ role, at }) => (role === 'civil' ? at[0] > 3463 : at[0] < 3463))).toBe(true); // 文东武西
    expect(near('lama').flatMap((item) => placesOf(item)).filter(({ way }) => Math.cos(way) > .9).length).toBeLessThan(2); expect(ways(near('lama'))).toBeGreaterThan(3);
  });
});
