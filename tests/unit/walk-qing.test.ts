import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { QING_SPOTS, QING_TALKS } from '../../src/lib/timeline/walk-qing';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { joinKits, marksFiles, useMarks } from '../../src/lib/timeline/walk-marks';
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
    const bad = QING_SPOTS.filter(({ at }) => { const [x, z] = [at[0] / SHRINK, at[1] / SHRINK]; const feet = world.height(x, z); const [a, b] = blocks.push(x, z, .4, feet); return Math.hypot(a - x, b - z) > .6 || world.wet(x, z); }).map(({ role, at }) => `${role} ${at}`); expect(bad).toEqual([]); world.dispose();
  }, 60_000);
});
