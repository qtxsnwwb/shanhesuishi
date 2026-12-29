/** 去一处名胜，站在哪儿看得最清楚：塔要退到能看见刹顶，殿要让开挡眼的墙，市场要站在街口、两边都是铺子。 */
import type { Point } from './city-model';
import { inRing, lineGap, type Block } from './walk-space';
import type { WalkWorld } from './walk-world';

type Look = Pick<WalkWorld, 'blocks' | 'height' | 'wet' | 'crowns'> & { runs?: WalkWorld['runs'] };
const EYE = 1.6;
/** 从一处看另一处的某个高度，中间有没有东西挡着；离目标 skip 米以内算到了。 */
const sees = (world: Look, [x0, z0]: Point, [x1, z1]: Point, top: number, skip: number) => {
  const far = Math.hypot(x1 - x0, z1 - z0); const y0 = world.height(x0, z0) + EYE; const end = far - skip; if (end <= 0) return false; // 贴得太近，抬头也看不全
  // 行道树的树冠也挡眼。
  if (world.crowns?.some(([x, z]) => { const t = ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / (far * far); if (t <= 0 || t * far > end) return false; const y = y0 + (top - y0) * t - world.height(x, z); return y > 2.4 && y < 8.5 && Math.hypot(x0 + (x1 - x0) * t - x, z0 + (z1 - z0) * t - z) < 2.8; })) return false;
  for (let d = 1.5; d < end; d += d < 12 ? 1 : 1.8) { const t = d / far; if (world.blocks.hits(x0 + (x1 - x0) * t, y0 + (top - y0) * t, z0 + (z1 - z0) * t)) return false; } return true;
};
const RISE = [.2, .4, .6, .8, .97];
/** 看得见几成。 */
export const seenOf = (world: Look, from: Point, at: Point, foot: number, high: number, skip: number) => RISE.filter((k) => sees(world, from, at, foot + high * k, skip)).length / RISE.length;

/** 换个更好的站处：离目标约 high 的一倍多，正面为主，看得见的越多越好。原来的地方不差就不动。 */
export function vantage(world: Look, base: Point, at: Point, { high, skip, near = 0, most = 90, ok = () => true }: { high: number; /** 目标自己有多大（半径）。 */ skip: number; near?: number; most?: number; ok?: (x: number, z: number) => boolean }): Point {
  const foot = world.height(...at); const want = Math.min(most, Math.max(near, skip + 5, high * 1.35)); const front = Math.atan2(base[0] - at[0], base[1] - at[1]);
  const score = (p: Point) => { const [dx, dz] = [p[0] - at[0], p[1] - at[1]]; const d = Math.hypot(dx, dz); let off = Math.abs(Math.atan2(dx, dz) - front) % (Math.PI * 2); if (off > Math.PI) off = Math.PI * 2 - off; return seenOf(world, p, at, foot, high, skip) * 10 - (Math.abs(d - want) / want) * 3 - off * .9; };
  let best = base; let top = score(base) + .8;
  for (const k of [1, .8, 1.2, 1.45]) for (let i = 0; i < 24; i += 1) { const a = front + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 12; const p: Point = [at[0] + Math.sin(a) * want * k, at[1] + Math.cos(a) * want * k]; if (!ok(...p) || !world.blocks.free(...p, .9) || world.wet(...p)) continue; const now = score(p); if (now > top) { top = now; best = p; } }
  return best;
}

/** 正对着大殿往后退，退到离它 want 米，屋顶才看得全；身后得留出镜头的地方，退不动就停。 */
export function backOff(world: Look, stand: Point, at: Point, want: number, ok: (x: number, z: number) => boolean): Point {
  const now = Math.hypot(stand[0] - at[0], stand[1] - at[1]); if (now < 1) return stand; const [ux, uz] = [(stand[0] - at[0]) / now, (stand[1] - at[1]) / now]; let best = stand;
  for (let d = now + 1; d <= want; d += 1) { const spot = (more: number): Point => [at[0] + ux * (d + more), at[1] + uz * (d + more)]; if (![0, 3, 6].every((more) => { const p = spot(more); return world.blocks.free(...p, .9) && !world.wet(...p); }) || !ok(...spot(0)) || Math.abs(world.height(...spot(0)) - world.height(...stand)) > 1.5) break; best = spot(0); }
  return best;
}

/** 一片宫院里最大的一座房子在哪、多高、有多大（半径）：正中是空地的，人就看它。没有像样的返回空。 */
export function grandest(world: Look, [x, z]: Point, inside: (x: number, z: number) => boolean): { at: Point; high: number; half: number; front: Point } | null {
  let best: { at: Point; high: number; half: number; front: Point } | null = null; let top = 0; const walls = (world.runs ?? []).filter((run) => Math.min(Math.hypot(run.a[0] - x, run.a[1] - z), Math.hypot(run.b[0] - x, run.b[1] - z)) < 220); // 贴着墙的是城门楼、角楼，不算殿
  for (const one of world.blocks.all()) {
    const d = Math.hypot(one.x - x, one.z - z); if (d > 60 || one.crowd || one.low > 3 || one.top < 4 || Math.min(one.hw, one.hd) < 1.8 || Math.max(one.hw, one.hd) > Math.min(one.hw, one.hd) * 6 || !inside(one.x, one.z) || walls.some((run) => lineGap([run.a, run.b], one.x, one.z) < 8)) continue;
    const now = (one.hw * one.hd * Math.min(14, one.top)) / (1 + d / 45); if (now <= top) continue; top = now; const wide = one.hw >= one.hd; const [s, c] = wide ? [one.sin, one.cos] : [one.cos, -one.sin]; const out = Math.min(one.hw, one.hd) + Math.max(14, one.top * 1.6); const side = c >= 0 ? 1 : -1; /* 正面朝南的那一边 */
    best = { at: [one.x, one.z], high: one.top, half: Math.min(one.hw, one.hd), front: [one.x + s * side * out, one.z + c * side * out] };
  }
  return best;
}

/** 坊里、市里没有一座说得上名字的大屋：挑一处街口，前面看得远，两边铺面、人家最多。 */
export function streetView(world: Look & Pick<WalkWorld, 'fronts'>, ring: Point[], base: Point): { stand: Point; face: Point } | null {
  const xs = ring.map(([x]) => x); const zs = ring.map(([, z]) => z); const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; const fronts = world.fronts.filter(([x, z]) => x > x0 - 4 && x < x1 + 4 && z > z0 - 4 && z < z1 + 4);
  const clear = (x: number, z: number, a: number, most: number) => { const y = world.height(x, z) + EYE; let d = 1; while (d < most && !world.blocks.hits(x + Math.sin(a) * d, y, z + Math.cos(a) * d)) d += 1; return d; };
  let best: { stand: Point; face: Point } | null = null; let top = -Infinity; const n = 11;
  for (let i = 0; i < n; i += 1) for (let k = 0; k < n; k += 1) {
    const [x, z] = [x0 + ((i + .5) * (x1 - x0)) / n, z0 + ((k + .5) * (z1 - z0)) / n]; if (!inRing(ring, x, z) || !world.blocks.free(x, z, 1.6) || world.wet(x, z)) continue;
    for (let q = 0; q < 8; q += 1) {
      const a = (q * Math.PI) / 4; const [s, c] = [Math.sin(a), Math.cos(a)]; const open = clear(x, z, a, 30); if (open < 14) continue; const beside = Math.min(clear(x, z, a - .32, 12), clear(x, z, a + .32, 12)); if (beside < 6) continue; // 斜着看过去也不能一鼻子撞墙
      // 朝着自己这一面、在眼前三十度以内的铺面才看得见门脸
      let shops = 0; for (const [fx, fz, turn] of fronts) { const [dx, dz] = [fx - x, fz - z]; const d = Math.hypot(dx, dz); if (d < 3.5 || d > 30 || (dx * s + dz * c) / d < .78) continue; const toward = -(Math.sin(turn) * dx + Math.cos(turn) * dz) / d; if (toward > .1) shops += (1.4 - d / 30) * Math.min(1, toward * 1.6); }
      const now = Math.min(6, shops) * 1.6 + Math.min(open, 24) / 8 + beside / 8 + Math.min(4, clear(x, z, a + Math.PI, 5)) * .3 - Math.hypot(x - base[0], z - base[1]) / 60; if (now > top) { top = now; best = { stand: [x, z], face: [x + s * 12, z + c * 12] }; }
    }
  }
  return best;
}

/** 小殿能进屋，是空心的，上面那种找法认不出来：按殿自己登记的台基找院里最大的一座，人站到它的正面。 */
export function mainHall(world: Look, inside: (x: number, z: number) => boolean): ReturnType<typeof grandest> {
  let best: Block | null = null; for (const one of world.blocks.all()) if (one.hall && one.low < .3 && one.hw > 4 && inside(one.x, one.z) && (!best || one.hw * one.hd > best.hw * best.hd)) best = one; if (!best) return null;
  const { x, z, sin, cos, hd, hall } = best; const out = hd + Math.max(14, hall! * 1.6); return { at: [x, z], high: hall!, half: hd, front: [x + sin * out, z + cos * out] };
}
