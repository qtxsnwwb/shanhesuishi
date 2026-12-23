// 台阶上得去、门推得开、房子进得去：照走路的规矩，从屋里往外一步步找路，走到街面才算通。
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { Blocks, pushDoors, STEP } from '../../src/lib/timeline/walk-space';
import { buildWorld, type WalkWorld } from '../../src/lib/timeline/walk-world';

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});

/** 从屋里一点往外走（不许往下跳），走到离门 far 米外的平地就算通。 */
export const wayOut = (world: WalkWorld, x0: number, z0: number, y0: number, far: number) => {
  const { blocks } = world; const S = .4; const seen = new Set<string>(); const queue: Array<[number, number, number]> = [[x0, z0, y0]];
  while (queue.length && seen.size < 40000) {
    const [x, z, foot] = queue.shift()!;
    if (Math.hypot(x - x0, z - z0) > far && foot - world.height(x, z) < .05 && world.height(x, z) < .05) return true;
    for (let k = 0; k < 8; k += 1) {
      const a = (k * Math.PI) / 4; const [tx, tz] = [x + Math.cos(a) * S, z + Math.sin(a) * S]; const [nx, nz] = blocks.push(tx, tz, .42, foot); if (Math.hypot(nx - tx, nz - tz) > .3) continue;
      const key = `${Math.round(nx * 4)},${Math.round(nz * 4)},${Math.round(foot / .4)}`; if (seen.has(key)) continue; if (world.wet(nx, nz) || !world.climb(x, z, nx, nz, foot)) continue;
      const under = Math.max(world.height(nx, nz), blocks.floor(nx, nz, foot)); if (Math.abs(under - foot) > STEP) continue; seen.add(key); queue.push([nx, nz, under]);
    }
  }
  return false;
};

describe('碰撞按高度算', () => {
  it('够得着的台子能踩上去，够不着的挡路，推开的门不挡', () => {
    const blocks = new Blocks(); blocks.add(0, 0, 4, 4, .35); const wall = blocks.add(10, 0, 4, 4, 3); blocks.add(0, 10, 2, 4, 2, 0, 0, true);
    expect(blocks.push(0, 0, .4, 0)).toEqual([0, 0]); expect(blocks.floor(0, 0, 0)).toBe(.35); expect(blocks.free(0, 0, .4)).toBe(false);
    expect(blocks.push(10, 0, .4, 0)).not.toEqual([10, 0]); wall.off = true; expect(blocks.push(10, 0, .4, 0)).toEqual([10, 0]);
    expect(blocks.floor(0, 11.9, 0)).toBeLessThan(.1); expect(blocks.floor(0, 10, .8)).toBeCloseTo(1); expect(blocks.floor(0, 10, 0)).toBe(0);
  });
  it('朝门走就推开，走远了自己合上', () => {
    const blocks = new Blocks(); const block = blocks.add(0, 0, 2, .3, 2); let angle = 0; const door = { x: 0, z: 0, cos: 1, sin: 0, half: 1, y: 0, block, swing: (value: number) => { angle = value; }, open: 0, goal: 0, side: 1, most: 1.7 };
    expect(pushDoors([door], 0, 1, 0, 0, 1, .1)).toBe(0); expect(pushDoors([door], 0, 1, 0, 0, -1, .1)).toBe(2);
    for (let i = 0; i < 10; i += 1) pushDoors([door], 0, 1, 0, 0, -1, .1); expect(block.off).toBe(true); expect(angle).toBeCloseTo(1.7);
    for (let i = 0; i < 20; i += 1) pushDoors([door], 0, 12, 0, 0, 0, .1); expect(block.off).toBe(false); expect(Math.abs(angle)).toBeLessThan(.01);
  });
});

describe.each(CITIES.map((city) => [city.name, city] as const))('%s的房子进得去', (_, city) => {
  // 每座城查两步：中间一步、最后一步（有的城那时已经毁了，没有房子）。
  it.each([...new Set([Math.floor((city.steps.length - 1) / 2), city.steps.length - 1])].map((step) => [step + 1, step] as const))('第 %i 步：殿门、宫门、民居、铺子', async (_n, step) => {
    const world = buildWorld(city, step); const { blocks, rooms } = world; const lost: string[] = []; blocks.doors.forEach((door) => { door.block.off = true; });
    let count = 0; for (const door of blocks.doors) { count += 1; if (count % 20 === 0) await new Promise((done) => { setTimeout(done, 2); }); const at = (s: number) => [door.x + door.sin * s, door.z + door.cos * s] as const; const [x, z] = at(-1.1); if (!wayOut(world, x, z, door.y, 6)) lost.push(`门 ${Math.round(door.x)},${Math.round(door.z)} 高${door.y.toFixed(1)}`); }
    const doors = lost.length; let [homes, shut] = [0, 0]; const some = rooms.sites.filter((_, i) => i % Math.max(1, Math.floor(rooms.sites.length / 60)) === 0);
    for (const site of some) {
      await new Promise((done) => { setTimeout(done, 1); }); rooms.open(site); const live = rooms.doorsOf(site); live.forEach((door) => { door.block.off = true; });
      for (const house of site.houses) { homes += 1; const [s, c] = [Math.sin(house.turn), Math.cos(house.turn)]; const deep = house.d / 2 - 1.1; if (!wayOut(world, house.x + s * deep, house.z + c * deep, .05, site.r + 5)) { shut += 1; lost.push(`${house.room} ${Math.round(house.x)},${Math.round(house.z)} 宽${house.w.toFixed(1)}`); } }
      rooms.shut(site);
    }
    if (step < city.steps.length - 1) expect(homes, '城里要有能进的房子').toBeGreaterThan(20);
    console.log(city.name, step + 1, `门 ${blocks.doors.length} 不通 ${doors}；房 ${homes} 不通 ${shut}`, lost.slice(0, 14).join(' | ')); world.dispose();
    expect(doors / Math.max(1, blocks.doors.length)).toBeLessThan(.04); expect(shut / Math.max(1, homes)).toBeLessThan(.12);
  }, 40_000);
});
