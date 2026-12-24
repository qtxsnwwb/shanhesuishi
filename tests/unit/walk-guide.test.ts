// 走到跟前才出现的操作提示：该说的时候说，不相干的时候不说。
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { manual, tipAt } from '../../src/lib/timeline/walk-guide';
import { buildWorld, type WalkWorld } from '../../src/lib/timeline/walk-world';

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});
const at = (x: number, z: number, face: number, more = {}) => ({ x, z, face, foot: 0, air: false, afloat: false, ...more });

describe('走到跟前的操作提示', () => {
  let world: WalkWorld; beforeAll(() => { const city = CITIES.find((item) => item.name === '隋唐长安')!; world = buildWorld(city, 2); }, 40_000);
  /** 在外城墙里侧找一处四下没有别的东西的地方。 */
  const byWall = () => {
    for (const run of world.runs.filter((item) => item.kind === 'outer')) { const [dx, dz] = [run.b[0] - run.a[0], run.b[1] - run.a[1]]; const long = Math.hypot(dx, dz); const [ux, uz] = [dx / long, dz / long];
      for (let s = 30; s < long - 30; s += 3) for (const f of [1, -1]) { const spot = (d: number) => [run.a[0] + ux * s - uz * d * f, run.a[1] + uz * s + ux * d * f] as const; const [x, z] = spot(6.5); if (!world.inside(...spot(8)) || !world.blocks.free(x, z, 1.5) || world.ways.some((way) => Math.hypot(way.foot[0] - x, way.foot[1] - z) < 30) || run.openings.some((opening) => Math.abs(opening.at - s) < 20)) continue; return { x, z, face: Math.atan2(uz * f, -ux * f) }; } }
    throw new Error('找不到城墙');
  };
  it('正对城墙说能翻过去，背对着、跳在半空、站在高处都不说', () => {
    const { x, z, face } = byWall(); expect(tipAt(world, at(x, z, face))).toBe('wall');
    expect(tipAt(world, at(x, z, face + Math.PI))).not.toBe('wall'); expect(tipAt(world, at(x, z, face, { air: true }))).toBeNull(); expect(tipAt(world, at(x, z, face, { foot: 6.4 }))).toBeNull();
  });
  it('每条马道口都说能登城楼', () => { expect(world.ways.length).toBeGreaterThan(5); for (const way of world.ways) expect(['climb', 'door']).toContain(tipAt(world, at(...way.foot, Math.atan2(way.top[0] - way.foot[0], way.top[1] - way.foot[1])))); });
  it('朝着门说自己会开，开着的、背后的不说', () => {
    const door = world.blocks.doors[0]; const [x, z] = [door.x + door.sin * 3, door.z + door.cos * 3]; const face = Math.atan2(-door.sin, -door.cos); expect(tipAt(world, at(x, z, face, { foot: door.y }))).toBe('door');
    const near = world.blocks.doors.filter((other) => Math.hypot(other.x - x, other.z - z) < 12); near.forEach((other) => { other.open = 1; }); expect(tipAt(world, at(x, z, face, { foot: door.y }))).not.toBe('door'); near.forEach((other) => { other.open = 0; });
  });
  it('水边说能游泳，在水里说怎么上岸', () => {
    const ring = world.lakes[0]; const [cx, cz] = ring.reduce(([a, b], [x, z]) => [a + x / ring.length, b + z / ring.length], [0, 0]);
    const seen = ring.map(([x, z]) => { const long = Math.hypot(x - cx, z - cz); for (let d = 0; d < 12; d += .5) { const [px, pz] = [x + ((x - cx) / long) * d, z + ((z - cz) / long) * d]; if (!world.wet(px, pz) && !world.water(px, pz)) return tipAt(world, at(px + ((x - cx) / long) * .5, pz + ((z - cz) / long) * .5, Math.atan2(cx - x, cz - z))); } return null; });
    expect(seen).toContain('swim'); expect(tipAt(world, at(cx, cz, 0, { afloat: true }))).toBe('shore');
  });
});

it('操作说明：电脑写按键，手机写手指', () => { for (const text of ['Shift', '空格', '滚轮', 'W A S D']) { expect(manual(false)).toContain(text); expect(manual(true)).not.toContain(text); } for (const text of ['推门', '翻墙', '上城楼', '下水']) { expect(manual(false)).toContain(text); expect(manual(true)).toContain(text); } });
