/** 走进城里：不涉及画面的部分。缩放比例、墙和门怎么排、哪里走不过去、现在站在什么地方。
 *  房子按真人大小盖，城的长宽缩成七分之一，几分钟能横穿全城。 */
import type * as THREE from 'three';
import { type CityGrid, KIND_LABEL, gridCells, isLive, ringArea, ringCenter, zoneRing, type City, type CityZone, type Point } from './city-model';

export const SHRINK = 7;
export const toWalk = ([x, y]: Point): Point => [x / SHRINK, y / SHRINK];

/** 一块挡路的东西：可以转角度的长方形；low、top 是离地高度，镜头要避开它，人只管脚下。 */
export type Block = { x: number; z: number; cos: number; sin: number; hw: number; hd: number; low: number; top: number; /** 推开的门、换成细模型的房子：暂时不挡路。 */ off?: boolean; /** 只拦行人和落脚点（铺子围着的后院），自己走进去不拦。 */ crowd?: boolean; /** 台阶：自己的 +z 一头贴地，往 -z 升到 top。 */ ramp?: boolean; /** 楼梯和楼梯口：一步能多跨一些，陡梯子也走得顺。 */ lip?: boolean; /** 一座殿的台基，记着整座殿多高；正面朝自己的 +z，也就是 (sin, cos)。 */ hall?: number; pitch?: Pitch };
/** 带坡的屋面：四边从 eave 往上，到正脊是 top。half、core 是脊的半长、半宽；round 是圆的（攒尖顶、圆台）；thin 是空心屋面有多厚，屋里抬头到 ceil；cap 是墙头瓦。 */
export type Pitch = { eave: number; half?: number; core?: number; bend?: number; lift?: number; round?: boolean; thin?: number; ceil?: number; cap?: boolean; /** 中间空着多大（半宽或半径）：塔檐只有一圈，里面是楼梯。 */ hole?: number };
/** 一步能跨上多高；站着有多高。 */
export const STEP = .38; export const TALL = 1.7;
/** 一扇（对）能推开的门。swing 把门扇转到某个角度；open 是现在开了多少（0 到 1）。 */
export type Door = { x: number; z: number; cos: number; sin: number; half: number; y: number; block: Block; swing: (angle: number) => void; open: number; goal: number; side: number; most: number; /** 门扇转到某个角度时摆在哪；跟着一起转的细件（walk-build.ts）。 */ pose?: (s: 1 | -1, angle: number) => THREE.Matrix4; also?: Set<(angle: number) => void> };
const unit = (value: number) => Math.max(0, Math.min(1, value));
/** 这一块在 (lx, lz) 处有多高。 */
const topAt = (b: Block, lx: number, lz: number) => {
  if (b.ramp) return b.low + (b.top - b.low) * unit(.5 - lz / (2 * b.hd));
  if (!b.pitch) return b.top;
  const { eave, half = 0, core = 0, bend = 0, lift = 0, round, hole = 0 } = b.pitch; const [ax, az] = [Math.abs(lx), Math.abs(lz)]; let [t, s] = [1, 0]; if (hole && (round ? Math.hypot(lx, lz) : Math.max(ax, az)) < hole) return -1;
  if (round) { const far = Math.hypot(lx, lz); if (far > b.hw) return -1; if (b.hw - half > .01) t = unit((b.hw - far) / (b.hw - half)); }
  else { const tz = unit((b.hd - az) / Math.max(.01, b.hd - core)); const tx = b.hw - half > .01 ? unit((b.hw - ax) / (b.hw - half)) : 1; t = Math.min(tx, tz); if (lift) s = tz <= tx ? ax / (b.hw + (half - b.hw) * t) : az / Math.max(.01, b.hd * (1 - t)); }
  return eave + (b.top - eave) * (t * (1 - bend) + t * t * bend) + lift * Math.min(1, s) ** 6 * (1 - t) ** 2;
};
/** 斜瓦上按鞋子靠上坡那一头算，不然半只脚陷在瓦里。 */
const uphill = (v: number) => Math.sign(v) * Math.max(0, Math.abs(v) - .16);
/** 这一块的底面在 (lx, lz) 处有多高：空心的屋面跟着坡走。 */
const lowAt = (b: Block, lx: number, lz: number) => (b.pitch?.thin ? Math.max(b.low, Math.min(b.pitch.ceil ?? Infinity, topAt(b, lx, lz) - b.pitch.thin)) : b.low);
const CELL = 7;
/** 格子的编号。查得很勤，用数字比拼字符串快得多。 */
const cellAt = (i: number, k: number) => (i + 5000) * 20000 + k + 5000;
const NONE: Block[] = [];
export class Blocks {
  private cells = new Map<number, Block[]>();
  count = 0; doors: Door[] = []; /** 地面最低到哪；河面比岸低的地方是负的。 */ deep = 0;
  add(x: number, z: number, w: number, d: number, top: number, turn = 0, low = 0, ramp = false) {
    const block: Block = { x, z, cos: Math.cos(turn), sin: Math.sin(turn), hw: w / 2, hd: d / 2, low, top, ...(ramp ? { ramp } : {}) };
    const [rx, rz] = [Math.abs(block.cos) * block.hw + Math.abs(block.sin) * block.hd, Math.abs(block.sin) * block.hw + Math.abs(block.cos) * block.hd];
    for (let i = Math.floor((x - rx - 1) / CELL); i <= Math.floor((x + rx + 1) / CELL); i += 1) for (let k = Math.floor((z - rz - 1) / CELL); k <= Math.floor((z + rz + 1) / CELL); k += 1) {
      const key = cellAt(i, k);
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key)!.push(block);
    }
    this.count += 1; this.whole = null; return block;
  }
  /** 加一片带坡的屋面，(x, z) 是中心，w、d 连出檐一起算。 */
  roof(x: number, z: number, w: number, d: number, turn: number, low: number, top: number, pitch: Pitch) { const block = this.add(x, z, w, d, top, turn, low); block.pitch = pitch; return block; }
  /** 拿走一块（换回整座房子时用）。 */
  remove(block: Block) { const [rx, rz] = [Math.abs(block.cos) * block.hw + Math.abs(block.sin) * block.hd, Math.abs(block.sin) * block.hw + Math.abs(block.cos) * block.hd]; for (let i = Math.floor((block.x - rx - 1) / CELL); i <= Math.floor((block.x + rx + 1) / CELL); i += 1) for (let k = Math.floor((block.z - rz - 1) / CELL); k <= Math.floor((block.z + rz + 1) / CELL); k += 1) { const list = this.cells.get(cellAt(i, k)); const at = list?.indexOf(block) ?? -1; if (at >= 0) list!.splice(at, 1); } this.count -= 1; this.whole = null; }
  /** 所有的块，每块只出现一次。 */
  all(): ReadonlySet<Block> { if (!this.whole) { const list = this.whole = new Set<Block>(); this.cells.forEach((cell) => cell.forEach((block) => list.add(block))); } return this.whole; }
  private whole: Set<Block> | null = null;
  near(x: number, z: number) { return this.cells.get(cellAt(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NONE; }
  /** 半径 r 的人站在这里，被墙推到哪。没碰到就原样返回。给了 feet（脚的高度），够得着的台子、从头顶过去的檐子就不挡。 */
  push(x: number, z: number, r: number, feet?: number): Point {
    for (let round = 0; round < 3; round += 1) {
      let moved = false;
      for (const b of this.near(x, z)) {
        if (b.off || b.low > (feet ?? 0) + 1.6 || (b.crowd && feet !== undefined)) continue;
        const [dx, dz] = [x - b.x, z - b.z];
        const [lx, lz] = [dx * b.cos - dz * b.sin, dx * b.sin + dz * b.cos]; // 转到墙自己的方向
        if (b.pitch?.round) { // 圆的：沿半径往外推
          const far = Math.hypot(lx, lz); if (far >= b.hw + r) continue; const k = Math.min(1, (b.hw - 1e-6) / Math.max(1e-6, far)); if (feet !== undefined && topAt(b, lx * k, lz * k) <= feet + STEP) continue;
          const out = (b.hw + r - far) / Math.max(1e-6, far); const [ox, oz] = far > 1e-6 ? [lx * out, lz * out] : [b.hw + r, 0]; x += ox * b.cos + oz * b.sin; z += -ox * b.sin + oz * b.cos; moved = true; continue;
        }
        const [px, pz] = [Math.max(-b.hw, Math.min(b.hw, lx)), Math.max(-b.hd, Math.min(b.hd, lz))];
        const [ex, ez] = [lx - px, lz - pz]; const gap = Math.hypot(ex, ez);
        if (gap >= r || (feet !== undefined && (topAt(b, px, pz) <= feet + (b.lip ? .95 : STEP) || (b.pitch?.thin && lowAt(b, px, pz) > feet + 1.6)))) continue;
        let [ox, oz] = [0, 0];
        if (gap > 1e-6) { ox = (ex / gap) * (r - gap); oz = (ez / gap) * (r - gap); }
        else { // 已经陷在里面：从最近的一面推出去
          const [ix, iz] = [b.hw - Math.abs(lx) + r, b.hd - Math.abs(lz) + r];
          if (ix < iz) ox = Math.sign(lx || 1) * ix; else oz = Math.sign(lz || 1) * iz;
        }
        x += ox * b.cos + oz * b.sin; z += -ox * b.sin + oz * b.cos;
        moved = true;
      }
      if (!moved) break;
    }
    return [x, z];
  }
  free(x: number, z: number, r: number) { const [nx, nz] = this.push(x, z, r); return Math.hypot(nx - x, nz - z) < 1e-6; }
  /** 脚在 feet 这么高，这里能踩到的最高一层：台基、台阶、桌面。没有就是 0。 */
  floor(x: number, z: number, feet: number) {
    let best = this.deep;
    for (const b of this.near(x, z)) { if (b.off || b.crowd) continue; const [dx, dz] = [x - b.x, z - b.z]; const [lx, lz] = [dx * b.cos - dz * b.sin, dx * b.sin + dz * b.cos]; if (Math.abs(lx) > b.hw || Math.abs(lz) > b.hd) continue; const top = b.pitch && !b.pitch.round ? topAt(b, uphill(lx), uphill(lz)) : topAt(b, lx, lz); if (top <= feet + STEP && top > best) best = top; }
    return best;
  }
  /** 头顶多高有东西挡着，跳起来会碰到。 */
  roofOver(x: number, z: number, feet: number, /** 墙头瓦不算（看是不是进了屋）。 */ rooms = false) { return this.above(x, z, feet, rooms)?.low ?? Infinity; }
  private above(x: number, z: number, feet: number, rooms = false) {
    let best: { b: Block; lx: number; lz: number; low: number } | null = null;
    for (const b of this.near(x, z)) { if (b.off || b.crowd || (rooms && b.pitch?.cap)) continue; const [dx, dz] = [x - b.x, z - b.z]; const [lx, lz] = [dx * b.cos - dz * b.sin, dx * b.sin + dz * b.cos]; if (Math.abs(lx) >= b.hw || Math.abs(lz) >= b.hd || (b.pitch?.round && Math.hypot(lx, lz) >= b.hw) || (b.pitch?.hole && topAt(b, lx, lz) < 0)) continue; const low = lowAt(b, lx, lz); if (low >= feet + 1.2 && low < (best?.low ?? Infinity)) best = { b, lx, lz, low }; }
    return best;
  }
  /** 站在檐下往上跳，头碰到檐子：往外挪到哪里就能从檐口翻上去。够不着外面（在屋里）就没有。 */
  brim(x: number, z: number, feet: number, r: number) {
    const over = this.above(x, z, feet); if (!over?.b.pitch) return null; const high = over.low - .5; /* 檐口那么高的地方，身子要容得下 */ const dip = Math.min(feet, over.b.low - TALL - .1); // 檐边比里面低，往外让时先低一低头
    let best: { x: number; z: number; nx: number; nz: number; top: number; far: number; dip: number } | null = null;
    for (let k = 0; k < 16; k += 1) {
      const [nx, nz] = [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)];
      for (let s = .2; s < Math.min(3.8, best?.far ?? 9); s += .2) {
        const [px, pz] = [x + nx * s, z + nz * s]; const [qx, qz] = this.push(px, pz, r, dip); if (Math.hypot(qx - px, qz - pz) > .02) break; if (this.roofOver(px, pz, feet) < Infinity) continue;
        const [ux, uz] = this.push(px, pz, r + .04, high); if (Math.hypot(ux - px, uz - pz) > .01) continue; best = { x: px, z: pz, nx, nz, top: over.b.pitch.eave, far: s, dip }; break;
      }
    }
    if (best) return best;
    return null;
  }
  /** 某一点（带高度）是不是在墙里面，镜头用。 */
  hits(x: number, y: number, z: number, pad = .25) {
    return this.near(x, z).some((b) => { if (b.off || b.crowd) return false; const [dx, dz] = [x - b.x, z - b.z]; const [lx, lz] = [dx * b.cos - dz * b.sin, dx * b.sin + dz * b.cos]; return y > b.low - pad && Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad && y < topAt(b, lx, lz) + pad && y > lowAt(b, lx, lz) - pad; });
  }
}

/** 走到门跟前、朝着门走，就把门推开；走远了门自己合上。返回 2 是刚推动一扇，1 是有门还在转，0 是都没动。 */
export function pushDoors(doors: Door[], x: number, z: number, y: number, dx: number, dz: number, dt: number) {
  let moved: 0 | 1 | 2 = 0;
  for (const door of doors) {
    const [ex, ez] = [x - door.x, z - door.z]; const far = Math.hypot(ex, ez); if (far > 60 && !door.open) continue;
    const [along, off] = [ex * door.cos - ez * door.sin, ex * door.sin + ez * door.cos]; const ahead = dx * door.sin + dz * door.cos;
    if (!door.goal && Math.abs(along) < door.half + .15 && Math.abs(off) < 1.3 && Math.abs(y - door.y) < 1 && ahead * off < 0 && Math.abs(ahead) > .35 * Math.hypot(dx, dz)) { door.goal = 1; door.side = off > 0 ? 1 : -1; moved = 2; }
    if (door.goal && far > Math.max(7, door.half + 5)) door.goal = 0;
    if (door.open === door.goal) continue; moved ||= 1;
    door.open = door.goal ? Math.min(1, door.open + dt * 2.2) : Math.max(0, door.open - dt * 1.3); door.block.off = door.open > .35; const k = door.open; door.swing(door.side * door.most * k * k * (3 - 2 * k));
  }
  return moved;
}

export type GateKind = 'city' | 'palace' | 'ward' | 'market';
export type Opening = { at: number; kind: GateKind; passes: number; name?: string; /** 墙太短时，门连墩子收窄到多宽。 */ wide?: number };
/** 一段直墙，at 是门离起点多远。单位都是缩小后的米。 */
export type Run = { a: Point; b: Point; kind: 'outer' | 'palace' | 'ward' | 'market' | 'fence'; openings: Opening[] };
export const PASS = { city: 4.6, palace: 4.4, ward: 5, market: 5 } as const;
/** 门连两边的墩子一共多宽。 */
export const passSpan = ({ kind, passes }: Pick<Opening, 'kind' | 'passes'>) => passes * PASS[kind] + (passes - 1) * 2.6;
export const gateWidth = (opening: Pick<Opening, 'kind' | 'passes' | 'wide'>) => opening.wide ?? (opening.kind === 'city' || opening.kind === 'palace' ? passSpan(opening) + 13 : PASS[opening.kind]);
export const runLength = ({ a, b }: Pick<Run, 'a' | 'b'>) => Math.hypot(b[0] - a[0], b[1] - a[1]);

const project = (run: Run, [x, y]: Point) => {
  const length = runLength(run); const [ux, uy] = [(run.b[0] - run.a[0]) / length, (run.b[1] - run.a[1]) / length]; const [dx, dy] = [x - run.a[0], y - run.a[1]];
  return { along: dx * ux + dy * uy, off: Math.abs(dx * uy - dy * ux), length };
};
/** 在离这一点最近、又容得下的墙上开一道门；和已有的门挤在一起就不再开。 */
function open(runs: Run[], point: Point, opening: Omit<Opening, 'at'>, reach = 9, rivers: Array<{ line: Point[]; half: number }> = []) {
  const heavy = opening.kind === 'city' || opening.kind === 'palace';
  const best = runs.map((run) => { const spot = project(run, point); return { run, ...spot, gap: Math.hypot(spot.off, Math.max(0, -spot.along, spot.along - spot.length)) }; })
    .filter(({ gap, length }) => gap < reach && length > passSpan({ ...opening, passes: 1 }) + (heavy ? 5 : 1)).sort((p, q) => p.gap - q.gap)[0];
  if (!best) return;
  const passes = passSpan(opening) + 5 > best.length ? 1 : opening.passes;
  const full = gateWidth({ ...opening, passes }); const wide = heavy && full > best.length - 2 ? best.length - 2 : undefined;
  const half = (wide ?? full) / 2;
  // 门正好在墙的拐点上（拐得不急）：两边各削掉一截，中间补一小段直墙，门开在正中。
  if (opening.kind === 'city' && (best.along < half + 1 || best.along > best.length - half - 1)) {
    const cut = half + 1.5; const corner = best.along < best.length / 2 ? best.run.a : best.run.b; const same = (q: Point) => Math.hypot(q[0] - corner[0], q[1] - corner[1]) < .5;
    const side = runs.find((run) => run !== best.run && run.kind === best.run.kind && (same(run.a) || same(run.b)));
    const away = (run: Run): Point => { const other = same(run.a) ? run.b : run.a; const length = runLength(run); return [(other[0] - corner[0]) / length, (other[1] - corner[1]) / length]; };
    const roomy = (run: Run) => runLength(run) > cut + 6 && run.openings.every((item) => (same(run.a) ? item.at : runLength(run) - item.at) > cut + gateWidth(item) / 2 + 1);
    if (side && Math.hypot(corner[0] - point[0], corner[1] - point[1]) < half + 4 && roomy(best.run) && roomy(side)) {
      const [u, v] = [away(best.run), away(side)];
      if (u[0] * v[0] + u[1] * v[1] < -.75) {
        const at = ([x, y]: Point): Point => [corner[0] + x * cut, corner[1] + y * cut]; const [p, q] = [at(u), at(v)]; const kind = best.run.kind;
        [[best.run, p], [side, q]].forEach(([run, end]) => { const one = run as Run; if (same(one.a)) { one.openings.forEach((item) => { item.at -= cut; }); one.a = end as Point; } else one.b = end as Point; });
        const piece: Run = { a: p, b: q, kind, openings: [] }; const length = runLength(piece); piece.openings.push({ ...opening, passes, at: length / 2, ...(full > length - 2 ? { wide: length - 2 } : {}) }); runs.push(piece); return;
      }
    }
  }
  const seat = Math.max(half + 1, Math.min(best.length - half - 1, best.along));
  // 正好压在河上的（水门），人走的门挪到河边；墙外的护城河不算。
  const under = (spot: number) => { const t = spot / best.length; const [x, y] = [best.run.a[0] + (best.run.b[0] - best.run.a[0]) * t, best.run.a[1] + (best.run.b[1] - best.run.a[1]) * t]; return rivers.some((river) => lineGap(river.line, x, y) < river.half); };
  const dry = (spot: number) => { for (let k = -half - 1; k <= half + 1; k += 1) if (under(spot + k)) return false; return true; };
  const at = [0, 5, -5, 10, -10, 15, -15, 20, -20, 26, -26, 32, -32].map((move) => seat + move).find((spot) => spot >= half + .5 && spot <= best.length - half - .5 && dry(spot)) ?? seat;
  const clash = best.run.openings.find((other) => Math.abs(other.at - at) < half + gateWidth(other) / 2);
  if (clash) { clash.name ??= opening.name; return; }
  best.run.openings.push({ ...opening, passes, at, ...(wide ? { wide } : {}) });
}
/** 弯弯曲曲的墙拉直一点：偏差不到 slack 米的拐点去掉，门才放得下。 */
export function straighten(points: Point[], closed: boolean, slack = 2.6): Point[] {
  const thin = (list: Point[]): Point[] => {
    if (list.length < 3) return list;
    const [a, b] = [list[0], list[list.length - 1]]; const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let [far, at] = [0, 0];
    list.forEach(([x, y], i) => { const off = Math.abs((x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0])) / length; if (off > far) { far = off; at = i; } });
    return far <= slack ? [a, b] : [...thin(list.slice(0, at + 1)).slice(0, -1), ...thin(list.slice(at))];
  };
  if (!closed) return thin(points);
  const far = points.reduce((best, [x, y], i) => (Math.hypot(x - points[0][0], y - points[0][1]) > Math.hypot(points[best][0] - points[0][0], points[best][1] - points[0][1]) ? i : best), 0);
  return [...thin(points.slice(0, far + 1)).slice(0, -1), ...thin([...points.slice(far), points[0]]).slice(0, -1)];
}
/** 点到折线（或闭合的边）最近多远。 */
export const lineGap = (points: Point[], x: number, y: number, closed = false) => {
  // 查得很勤：先比平方，最后只开一次方。
  let least = Infinity; const n = points.length;
  for (let i = closed ? 0 : 1; i < n; i += 1) { const a = points[i ? i - 1 : n - 1]; const b = points[i]; const dx = b[0] - a[0]; const dy = b[1] - a[1]; const px = x - a[0]; const py = y - a[1]; const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1))); const ex = px - dx * t; const ey = py - dy * t; const far = ex * ex + ey * ey; if (far < least) least = far; }
  return Math.sqrt(least);
};
export const openStreets = (city: City, step: number) => { const streets = city.walk?.streets; return (Array.isArray(streets) ? streets[step] : streets) === 'open'; };
/** 大街离中线多远以内不盖房。 */
export const avenueHalf = (city: City) => city.walk?.avenue?.half ?? 13;
/** 市场怎么分块：大的「井」字街分九块，小的十字街分四块；有大街穿过的，街要对着大街。 */
export const marketParts = (w: number, d: number, middle: boolean) => ({ nx: middle ? 2 : w > 80 ? 3 : w > 34 ? 2 : 1, nz: d > 80 ? 3 : d > 34 ? 2 : 1 });
/** 斜着的宫城也按正的算：找出它的朝向、中心和宽深。turn 是绕竖轴转多少。 */
export function frameOf(ring: Point[]) {
  const edges = ring.map((a, i) => { const b = ring[(i + 1) % ring.length]; const angle = Math.atan2(b[1] - a[1], b[0] - a[0]); const lean = angle - Math.round(angle / (Math.PI / 2)) * (Math.PI / 2); return { length: Math.hypot(b[0] - a[0], b[1] - a[1]), lean }; });
  const around = edges.reduce((sum, edge) => sum + edge.length, 0); const straight = edges.filter((edge) => Math.abs(edge.lean) < .06).reduce((sum, edge) => sum + edge.length, 0);
  const lean = straight > around * .35 ? 0 : edges.reduce((best, edge) => (edge.length > best.length ? edge : best)).lean;
  const [c, s] = [Math.cos(lean), Math.sin(lean)]; const us = ring.map(([x, y]) => x * c + y * s); const vs = ring.map(([x, y]) => y * c - x * s);
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]; const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
  const x = u * c - v * s; const z = u * s + v * c;
  return { x, z, turn: -lean, w: u1 - u0, d: v1 - v0, at: (lx: number, lz: number): Point => [x + lx * c - lz * s, z + lx * s + lz * c] };
}
export type Frame = ReturnType<typeof frameOf>;
const ringRuns = (ring: Point[], kind: Run['kind'], closed = true): Run[] => (closed ? ring : ring.slice(0, -1)).map((a, i) => ({ a, b: ring[(i + 1) % ring.length], kind, openings: [] }));

export type Cell = { x: number; y: number; w: number; h: number; sides: 'all' | 'ew' | 'none'; grid: CityGrid };
/** 这一步有哪些坊：让开后来盖的宫殿；大街两边各退一点，中轴大街才显得宽。 */
export function wards(city: City, step: number): Cell[] {
  const line = city.axis && isLive(city.axis, step) ? city.axis.points : undefined; const axis = line && line[0][0] === line[1][0] ? line[0][0] : undefined;
  // 有坊墙的城，坊要退到大街边线外头，不然街边的沟和行道树会埋进墙里。
  const edge = openStreets(city, step) ? 0 : avenueHalf(city) * SHRINK + 10; const cut = (gap: number) => Math.max(30, edge - gap);
  const south = Math.max(0, ...city.zones.filter((zone) => zone.kind === 'court' && zone.rect).map((zone) => zone.rect![1] + zone.rect![3]));
  const zones = city.zones.filter((zone) => isLive(zone, step) && zone.rect && zone.kind !== 'temple' && zone.kind !== 'ward');
  // 河、城墙、不方正的宫苑从坊里穿过去的，不砌坊墙。
  const lines: Array<[Point[], boolean]> = [...city.rivers.filter((river) => isLive(river, step)).map((river): [Point[], boolean] => [river.points, false]), ...city.walls.filter((wall) => isLive(wall, step) && !wall.old).map((wall): [Point[], boolean] => [wall.points, Boolean(wall.closed)]), ...city.zones.filter((zone) => isLive(zone, step) && !zone.rect).map((zone): [Point[], boolean] => [zoneRing(zone), true])];
  const crossed = (x: number, y: number, w: number, h: number) => lines.some(([points, closed]) => { for (let i = 0; i <= 4; i += 1) for (let k = 0; k <= 4; k += 1) if (lineGap(points, x + (w * i) / 4, y + (h * k) / 4, closed) < Math.max(w, h) / 8 + 12) return true; return false; });
  return city.grids.filter((grid) => isLive(grid, step)).flatMap((grid) => gridCells(grid).flatMap((cell): Cell[] => {
    let { x, y, w, h } = cell;
    if (axis !== undefined && y + h > line![0][1] && y < line![1][1]) {
      if (x + w < axis && axis - x - w < 120) w -= cut(axis - x - w);
      if (x > axis && x - axis < 120) { const back = cut(x - axis); x += back; w -= back; }
    }
    for (const zone of zones) {
      const [zx, zy, zw, zh] = zone.rect!; const [ow, oh] = [Math.min(x + w, zx + zw) - Math.max(x, zx), Math.min(y + h, zy + zh) - Math.max(y, zy)];
      if (ow <= 0 || oh <= 0) continue;
      if ((ow * oh) / (w * h) > .6) return [];
      if (ow > w * .8) { if (zy > y) h = zy - 90 - y; else { h = y + h - (zy + zh + 90); y = zy + zh + 90; } }
    }
    if (h < 110 || w < 90) return [];
    // 皇城正南的坊窄，只开东西两门；别处四面开门。
    return [{ x, y, w, h, grid, sides: openStreets(city, step) || crossed(x, y, w, h) ? 'none' : cell.w < 800 && cell.y >= south ? 'ew' : 'all' }];
  }));
}

const WALLED = new Set<CityZone['kind']>(['palace', 'court', 'market', 'temple', 'garden']);
/** 哪些地方有围墙：塔台、宫里套着的小殿没有；街巷敞开的城，市场也不围。 */
function hasWall(city: City, zone: CityZone, step: number) {
  if (!WALLED.has(zone.kind) || city.walk?.marks?.some((mark) => mark.walled && mark.zone === zone.name && isLive(mark, step)) || (zone.kind === 'temple' && city.walk?.plans?.some((plan) => plan.zone === zone.name && plan.walls && isLive(plan, step))) /* 院墙自己画好了 */ || zone.build === 'tower' || (zone.kind === 'garden' && zone.build === 'none') || (zone.kind === 'market' && openStreets(city, step))) return false;
  const ring = zoneRing(zone); const f = frameOf(ring); if (Math.min(f.w, f.d) < 112) return false;
  return !city.zones.some((other) => other !== zone && other.back && other.kind === 'palace' && isLive(other, step) && inRing(zoneRing(other), f.x, f.z));
}
/** 大街是不是从这块地方穿过。 */
export const onAvenue = (city: City, step: number, ring: Point[]) => { const axis = city.axis; if (!axis || !isLive(axis, step)) return false; const [a, b] = axis.points.map(toWalk); const f = frameOf(ring); return Math.abs(f.w) > 20 && Array.from({ length: 41 }, (_, i) => i / 40).some((t) => inRing(ring, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)); };
/** 这一步所有的墙和门。和已有的墙贴在一起的（宫墙就是北城墙），共用一道，只在上面开门。 */
export function wallRuns(city: City, step: number): Run[] {
  const runs: Run[] = []; const inner: Run[][] = []; const rivers = city.rivers.filter((river) => isLive(river, step)).map((river) => ({ line: river.points.map(toWalk), half: river.width / SHRINK / 2 }));
  const along = (run: Run, near: number, slack: number) => runs.some((old) => { const [p, q] = [project(old, run.a), project(old, run.b)]; return p.off < near && q.off < near && Math.min(p.along, q.along) > -slack && Math.max(p.along, q.along) < p.length + slack; });
  city.walls.filter((wall) => isLive(wall, step) && !wall.old && !wall.flat).sort((p, q) => Number(Boolean(p.inner)) - Number(Boolean(q.inner))).forEach((wall) => {
    const ring = ringRuns(straighten(wall.points.map(toWalk), wall.closed ?? false), wall.inner ? 'palace' : 'outer', wall.closed ?? false).filter((run) => !along(run, 2, 3));
    runs.push(...ring); if (wall.inner && wall.closed) inner.push(ring);
  });
  city.gates.filter((gate) => isLive(gate, step)).forEach((gate) => open(runs, toWalk(gate.at), { kind: 'city', passes: city.walk?.passes?.[gate.name] ?? city.walk?.door ?? 3, name: gate.name }, 16, rivers));
  const order = ['palace', 'court', 'market', 'temple', 'garden'];
  city.zones.filter((zone) => isLive(zone, step) && hasWall(city, zone, step)).sort((p, q) => order.indexOf(p.kind) - order.indexOf(q.kind)).forEach((zone) => {
    const ring = zoneRing(zone).map(toWalk); const [cx, cy] = ringCenter(ring);
    const own0 = frameOf(ring); // 不大的宫院、衙署用矮墙和小门，盖不下宫城那样的大门楼
    const kind: Run['kind'] = (zone.kind === 'palace' || zone.kind === 'court') && Math.min(own0.w, own0.d) > 42 ? 'palace' : zone.kind === 'market' ? 'market' : 'fence';
    const own = ringRuns(straighten(ring, true), kind);
    const fence = zone.fence?.map(toWalk); const kept = own.filter((run) => !along(run, 7, 9) && (!fence || lineGap(fence, (run.a[0] + run.b[0]) / 2, (run.a[1] + run.b[1]) / 2) < 5));
    runs.push(...kept);
    const around = [...own].map((run) => ({ run, mid: [(run.a[0] + run.b[0]) / 2, (run.a[1] + run.b[1]) / 2] as Point }));
    const side = (score: (mid: Point) => number) => around.reduce((best, item) => (score(item.mid) > score(best.mid) ? item : best)).mid;
    const [n, s, e, w] = [side(([, y]) => cy - y), side(([, y]) => y - cy), side(([x]) => x - cx), side(([x]) => cx - x)];
    // 有名字的宫门先开，那一面就不再另开。
    const named = kind === 'palace' ? (city.walk?.gates ?? []).filter((gate) => isLive(gate, step) && lineGap(ring, ...toWalk(gate.at), true) < 12).map((gate) => { open(runs, toWalk(gate.at), { kind: 'palace', passes: gate.passes ?? 1, name: gate.name }, 12); return toWalk(gate.at); }) : [];
    const done = (point: Point) => named.some((at) => own.some((run) => project(run, point).off < 1 && project(run, at).off < 12 && project(run, at).along > -2 && project(run, at).along < runLength(run) + 2));
    /** 城门名单里已经有的宫门（如临安和宁门）就在旁边，不再另开。 */
    const held = (point: Point) => runs.some((run) => run.openings.some((opening) => { if (!opening.name) return false; const [x, y] = gatePoint(run, opening); return Math.hypot(x - point[0], y - point[1]) < 40 && lineGap(ring, x, y, true) < 9; }));
    const door = (point: Point, passes = 1) => open(runs, point, { kind: kind === 'palace' ? 'palace' : kind === 'market' ? 'market' : 'ward', passes });
    if (kind === 'palace') { if (!done(s) && !held(s)) door(s, 3); if (!done(n) && !held(n)) door(n); if (zone.kind === 'court') { if (!done(e)) door(e); if (!done(w)) door(w); } }
    // 市场四面开门，对着里面的「井」字街或十字街。
    else if (kind === 'market') { const f = frameOf(ring); const { nx, nz } = marketParts(f.w, f.d, onAvenue(city, step, ring)); own.forEach((run) => { const level = Math.abs((run.b[0] - run.a[0]) * Math.cos(f.turn) - (run.b[1] - run.a[1]) * Math.sin(f.turn)) > runLength(run) / 2; const n = level ? nx : nz; for (let i = 1; i < Math.max(2, n); i += 1) { const t = i / Math.max(2, n); door([run.a[0] + (run.b[0] - run.a[0]) * t, run.a[1] + (run.b[1] - run.a[1]) * t]); } }); }
    else { door(s); if (zone.kind === 'palace' || zone.kind === 'court') door(n); }
  });
  // 里圈的墙没有门的，南北各补一道，免得走不进去。
  inner.filter((ring) => ring.length > 2 && !ring.some((run) => run.openings.length)).forEach((ring) => { const mids = ring.map((run) => [(run.a[0] + run.b[0]) / 2, (run.a[1] + run.b[1]) / 2] as Point).sort((p, q) => p[1] - q[1]); [mids[0], mids[mids.length - 1]].forEach((point) => open(ring, point, { kind: 'palace', passes: 1 })); });
  city.walk?.gates?.filter((gate) => isLive(gate, step)).forEach((gate) => {
    const at = toWalk(gate.at);
    const hit = runs.flatMap((run) => run.openings.map((opening) => { const t = opening.at / runLength(run); return { opening, d: Math.hypot(run.a[0] + (run.b[0] - run.a[0]) * t - at[0], run.a[1] + (run.b[1] - run.a[1]) * t - at[1]) }; })).sort((p, q) => p.d - q.d)[0];
    if (hit && hit.d < 26 && !hit.opening.name) { hit.opening.name = gate.name; if (gate.passes && !hit.opening.wide) hit.opening.passes = gate.passes; }
  });
  wards(city, step).filter((cell) => cell.sides !== 'none').forEach((cell) => {
    const [x, y, w, h] = [cell.x, cell.y, cell.w, cell.h].map((value) => value / SHRINK);
    const own = ringRuns([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], 'ward');
    own.forEach((run, i) => { if (cell.sides === 'all' || i % 2) run.openings.push({ at: runLength(run) / 2, kind: 'ward', passes: 1 }); });
    runs.push(...own);
  });
  return runs;
}
export const gatePoint = (run: Run, opening: Opening): Point => { const t = opening.at / runLength(run); return [run.a[0] + (run.b[0] - run.a[0]) * t, run.a[1] + (run.b[1] - run.a[1]) * t]; };

export const inRing = (ring: Point[], x: number, y: number) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

export type Spot = { name: string; kind: string; text: string };
/** 没有单独写说明的城门，照实说它在哪一面。 */
const gateNote = (city: City, name: string) => { const side = city.gates.find((gate) => gate.name === name)?.side; return side ? `${{ n: '北', s: '南', e: '东', w: '西' }[side]}面的城门。穿过门洞就进城，城门的样子是示意。` : ''; };
/** 站在这里，左下角该写什么：先看门，再看宫殿市场，再看大街和坊。 */
export function spotAt(city: City, step: number, runs: Run[], x: number, z: number): Spot {
  const gate = runs.flatMap((run) => run.openings.filter((opening) => opening.name).map((opening) => ({ name: opening.name!, d: Math.hypot(gatePoint(run, opening)[0] - x, gatePoint(run, opening)[1] - z) }))).sort((p, q) => p.d - q.d)[0];
  // 门落在某座宫的边上，就叫宫门。
  const palaceGate = (name: string) => { const at = city.walk?.gates?.find((item) => item.name === name)?.at; return at && city.zones.some((item) => { if (item.kind !== 'palace' || !isLive(item, step)) return false; const ring = zoneRing(item); return [40, -40].some((off) => inRing(ring, at[0], at[1] + off)); }); };
  if (gate && gate.d < 24) return { name: gate.name, kind: palaceGate(gate.name) ? '宫门' : '城门', text: city.walk?.gates?.find((item) => item.name === gate.name)?.text ?? city.walk?.notes[gate.name] ?? gateNote(city, gate.name) };
  const [rx, ry] = [x * SHRINK, z * SHRINK];
  const bridge = city.walk?.bridges?.find((item) => isLive(item, step) && Math.hypot(item.at[0] / SHRINK - x, item.at[1] / SHRINK - z) < 16);
  if (bridge) return { name: bridge.name, kind: '桥', text: bridge.text };
  const zone = city.zones.filter((item) => isLive(item, step) && !item.mute && inRing(zoneRing(item), rx, ry)).sort((p, q) => ringArea(zoneRing(p)) - ringArea(zoneRing(q)))[0];
  const hall = city.walk?.plans?.filter((plan) => isLive(plan, step)).flatMap((plan) => plan.halls).filter((item) => item.name && isLive(item, step) && Math.abs(item.at[0] / SHRINK - x) < item.size[0] / 2 + 5 && item.at[1] / SHRINK - z < item.size[1] / 2 + 6 && z - item.at[1] / SHRINK < item.size[1] / 2 + 16 /* 殿前的院子也算到了殿 */).sort((p, q) => Math.hypot(p.at[0] / SHRINK - x, p.at[1] / SHRINK - z) - Math.hypot(q.at[0] / SHRINK - x, q.at[1] / SHRINK - z))[0];
  if (hall && zone?.kind === 'palace') return { name: hall.name!, kind: zone.name, text: hall.text ?? '' };
  if (zone) return { name: zone.name, kind: KIND_LABEL[zone.kind], text: zone.text };
  const river = city.rivers.find((item) => isLive(item, step) && lineGap(item.points, rx, ry) < item.width / 2 + 34);
  if (river) return { name: river.name, kind: '河渠', text: river.text };
  const water = city.zones.find((item) => item.kind === 'water' && isLive(item, step) && lineGap(zoneRing(item), rx, ry, true) < 90);
  if (water) return { name: water.name, kind: KIND_LABEL.water, text: water.text };
  const axis = city.axis;
  if (axis && isLive(axis, step) && lineGap(axis.points, rx, ry) < Math.max(60, avenueHalf(city) * SHRINK)) return { name: axis.name, kind: '大街', text: city.walk?.notes[axis.name] ?? '' };
  const cell = wards(city, step).find((item) => rx > item.x && rx < item.x + item.w && ry > item.y && ry < item.y + item.h);
  if (cell) return { name: cell.grid.name, kind: '居民区', text: cell.grid.text };
  const walls = city.walls.filter((wall) => isLive(wall, step) && wall.closed);
  // 城墙有时分几段画，围成的一圈记在 grounds 里。
  if ([...walls.filter((wall) => !wall.old), ...(city.grounds ?? []).filter((item) => isLive(item, step))].some((item) => inRing(item.points, rx, ry))) return { name: '街上', kind: '', text: city.walk?.notes.街上 ?? '' };
  if (walls.some((wall) => wall.old && inRing(wall.points, rx, ry))) return { name: '旧城里', kind: '', text: city.walk?.notes.旧城里 ?? '' };
  return { name: '城外', kind: '', text: city.walk?.notes.城外 ?? '' };
}

/** 院墙的转角：两段墙都只砌到拐点当中，外角会缺一块。每个转角让先来的那段多砌出半个墙厚，把角补满。 */
export const cornered = (walls: Array<[Point, Point]>, thick: number): Array<[Point, Point]> => {
  const near = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]) < .1; const way = ([a, b]: [Point, Point]) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const turns = (i: number, end: Point) => walls.some((other, k) => k > i && other.some((p) => near(p, end)) && Math.abs(Math.sin(way(other) - way(walls[i]))) > .3);
  return walls.map(([a, b], i) => { const w = way([a, b]); const [dx, dz] = [Math.cos(w) * (thick / 2 + .01), Math.sin(w) * (thick / 2 + .01)]; return [turns(i, a) ? [a[0] - dx, a[1] - dz] : a, turns(i, b) ? [b[0] + dx, b[1] + dz] : b]; });
};
