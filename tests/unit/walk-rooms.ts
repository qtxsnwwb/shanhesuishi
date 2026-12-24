// 台阶上得去、门推得开、房子进得去：照走路的规矩，从屋里往外一步步找路，走到街面才算通。分几个文件跑，能同时进行。
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { gatePoint, STEP } from '../../src/lib/timeline/walk-space';
import { buildWorld, type WalkWorld } from '../../src/lib/timeline/walk-world';

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});

/** 从屋里一点往外走（不许往下跳），走到离门 far 米外的平地就算通。
 *  known 是前几扇门已经走通的落脚点：路来回都能走，碰到其中一处就接上了，不用从头再找。 */
export const wayOut = (world: WalkWorld, x0: number, z0: number, y0: number, far: number, known?: Set<number>) => {
  const { blocks } = world; const S = .4; const seen = new Set<number>(); 
  // 按离门多远分档，总是先从最远的接着走：要找的是「出得去」，不用一圈圈把近处全踩一遍。
  const queue: Array<Array<[number, number, number]>> = [[[x0, z0, y0]]]; let top = 0; const next = () => { while (top >= 0 && !queue[top]?.length) top -= 1; return top < 0 ? null : queue[top].pop()!; }; const add = (at: [number, number, number]) => { const far = Math.floor(Math.hypot(at[0] - x0, at[1] - z0)); (queue[far] ??= []).push(at); top = Math.max(top, far); };
  const done = () => { if (known) seen.forEach((key) => known.add(key)); return true; };
  for (let at = next(); at && seen.size < 40000; at = next()) {
    const [x, z, foot] = at;
    if (Math.hypot(x - x0, z - z0) > far && foot - world.height(x, z) < .05 && world.height(x, z) < .05) return done();
    for (let k = 0; k < 8; k += 1) {
      const a = (k * Math.PI) / 4; const [tx, tz] = [x + Math.cos(a) * S, z + Math.sin(a) * S]; const [nx, nz] = blocks.push(tx, tz, .42, foot); if (Math.hypot(nx - tx, nz - tz) > .3) continue;
      const key = ((Math.round(nx * 4) + 20000) * 60000 + Math.round(nz * 4) + 20000) * 100 + Math.round(foot / .4); if (seen.has(key)) continue; if (world.wet(nx, nz) || !world.climb(x, z, nx, nz, foot)) continue;
      const under = Math.max(world.height(nx, nz), blocks.floor(nx, nz, foot)); if (Math.abs(under - foot) > STEP) continue; if (known?.has(key)) return done(); seen.add(key); add([nx, nz, under]);
    }
  }
  return false;
};

export const roomy = (names: string[]) => describe.each(CITIES.filter((city) => names.includes(city.name)).map((city) => [city.name, city] as const))('%s的房子进得去', (_, city) => {
  // 每座城查两步：中间一步、最后一步（有的城那时已经毁了，没有房子）。
  it.each([...new Set([Math.floor((city.steps.length - 1) / 2), city.steps.length - 1])].map((step) => [step + 1, step] as const))('第 %i 步：殿门、宫门、民居、铺子', async (_n, step) => {
    const world = buildWorld(city, step); const { blocks, rooms } = world; const lost: string[] = []; blocks.doors.forEach((door) => { door.block.off = true; });
    // 有几座门的里侧太挤，修不下马道，城楼只能跳上去：它们的楼门不算在内，马道通不通由 walk-climb 查。
    const gates = world.runs.flatMap((run) => run.openings.map((opening) => gatePoint(run, opening))); const gateOf = (x: number, z: number) => gates.reduce((best, gate) => (Math.hypot(gate[0] - x, gate[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? gate : best), gates[0]);
    const reachable = blocks.doors.filter((door) => { if (door.y < 7) return true; const [x, z] = gateOf(door.x, door.z); return world.ways.some((way) => Math.hypot(way.gate[0] - x, way.gate[1] - z) < 4); });
    const known = new Set<number>(); let count = 0; for (const door of reachable) { count += 1; if (count % 20 === 0) await new Promise((done) => { setTimeout(done, 2); }); const at = (s: number) => [door.x + door.sin * s, door.z + door.cos * s] as const; const [x, z] = at(-1.1); if (!wayOut(world, x, z, door.y, 6, known)) lost.push(`门 ${Math.round(door.x)},${Math.round(door.z)} 高${door.y.toFixed(1)}`); }
    const doors = lost.length; let [homes, shut] = [0, 0]; const some = rooms.sites.filter((_, i) => i % Math.max(1, Math.floor(rooms.sites.length / 60)) === 0);
    for (const site of some) {
      await new Promise((done) => { setTimeout(done, 1); }); rooms.open(site); const live = rooms.doorsOf(site); live.forEach((door) => { door.block.off = true; });
      for (const house of site.houses) { homes += 1; const [s, c] = [Math.sin(house.turn), Math.cos(house.turn)]; const deep = house.d / 2 - 1.1; if (!wayOut(world, house.x + s * deep, house.z + c * deep, .05, site.r + 5)) { shut += 1; lost.push(`${house.room} ${Math.round(house.x)},${Math.round(house.z)} 宽${house.w.toFixed(1)}`); } }
      rooms.shut(site);
    }
    if (step < city.steps.length - 1) expect(homes, '城里要有能进的房子').toBeGreaterThan(20);
    console.log(city.name, step + 1, `门 ${reachable.length}（另有 ${blocks.doors.length - reachable.length} 扇在没有马道的城楼上）不通 ${doors}；房 ${homes} 不通 ${shut}`, lost.slice(0, 14).join(' | ')); world.dispose();
    expect(doors / Math.max(1, reachable.length)).toBeLessThan(.04); expect(shut / Math.max(1, homes)).toBeLessThan(.12);
  }, /* 只防卡死，慢机器上一步要四十多秒 */ 150_000);
});
