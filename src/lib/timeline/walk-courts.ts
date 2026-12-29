/** 宫殿、寺庙的院子：墁砖，当中一条石头御道；宫墙以内不走大车，不压车辙。
 *  砖的样子按朝代（walk-skin.ts 的 court）：明清条砖错缝，唐宋方砖，汉代方砖只铺在要紧处、别处是抹平的夯土。砖有多大是示意。 */
import type { Point } from './city-model';
import { inRing } from './walk-space';

type Zone = { zone: { kind: string; build?: string }; ring: Point[]; frame: { x: number; z: number; w: number; d: number; turn: number }; box: number[] };
export type Courts = { /** 铺砖的地块。 */ paved: Point[][]; /** 御道，一段段四边形。 */ ways: Point[][]; /** 这一点是不是宫里、庙里、衙署里。 */ inside: (x: number, z: number) => boolean };
const LAID = ['palace', 'temple'];
export function courtsOf(zones: Zone[], axis: Point[] | null, wide = 4.6, /** 宫苑里的池子连岸：御道不从上头过。 */ ponds: Point[][] = []): Courts {
  const laid = zones.filter(({ zone }) => LAID.includes(zone.kind)); const shut = zones.filter(({ zone }) => LAID.includes(zone.kind) || zone.kind === 'court');
  const inside = (x: number, z: number) => shut.some(({ ring, box }) => x > box[0] && x < box[2] && z > box[1] && z < box[3] && inRing(ring, x, z));
  const ways: Point[][] = []; const half = wide / 2;
  /** 沿一条直线走，落在院子里的几段铺石头。 */
  const along = (a: Point, b: Point, test: (x: number, z: number) => boolean) => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]); if (long < 6) return; const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]; const at = (s: number, off: number): Point => [a[0] + ux * s - uz * off, a[1] + uz * s + ux * off]; let from = -1; for (let s = 0; s <= long + 2; s += 2) { const ok = s <= long && !ponds.some((ring) => inRing(ring, ...at(s, half)) || inRing(ring, ...at(s, -half))) && test(...at(s, 0)) && test(...at(s, half)) && test(...at(s, -half)); if (ok && from < 0) from = s; if (!ok && from >= 0) { const to = Math.min(long, s - 2); if (to - from > 8) ways.push([at(from, -half), at(from, half), at(to, half), at(to, -half)]); from = -1; } } };
  if (axis) for (let i = 1; i < axis.length; i += 1) along(axis[i - 1], axis[i], inside);
  // 大街不经过的宫、庙：顺着自己的中线铺。
  laid.forEach(({ frame: f, ring, zone }) => { const [s, c] = [Math.sin(f.turn), Math.cos(f.turn)]; const on = (lz: number): Point => [f.x + lz * s, f.z + lz * c]; if (axis && axis.some((p, i) => i > 0 && [0, .25, .5, .75, 1].some((t) => inRing(ring, axis[i - 1][0] + (p[0] - axis[i - 1][0]) * t, axis[i - 1][1] + (p[1] - axis[i - 1][1]) * t)))) return; if (Math.min(f.w, f.d) > (zone.kind === 'temple' ? 14 : 20)) along(on(-f.d / 2 + 1), on(f.d / 2 - 1), (x, z) => inRing(ring, x, z)); });
  return { paved: laid.map(({ ring }) => ring), ways, inside };
}
