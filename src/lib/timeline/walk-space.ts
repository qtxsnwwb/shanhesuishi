/** 走进城里：不涉及画面的部分。缩放比例、墙和门怎么排、哪里走不过去、现在站在什么地方。
 *  房子按真人大小盖，城的长宽缩成七分之一，几分钟能横穿全城。 */
import { gridCells, isLive, ringArea, ringCenter, zoneRing, type City, type CityZone, type Point } from './city-model';

export const SHRINK = 7;
export const toWalk = ([x, y]: Point): Point => [x / SHRINK, y / SHRINK];

/** 一块挡路的东西：可以转角度的长方形；low、top 是离地高度，镜头要避开它，人只管脚下。 */
export type Block = { x: number; z: number; cos: number; sin: number; hw: number; hd: number; low: number; top: number };
const CELL = 14;
export class Blocks {
  private cells = new Map<string, Block[]>();
  count = 0;
  add(x: number, z: number, w: number, d: number, top: number, turn = 0, low = 0) {
    const block: Block = { x, z, cos: Math.cos(turn), sin: Math.sin(turn), hw: w / 2, hd: d / 2, low, top };
    const [rx, rz] = [Math.abs(block.cos) * block.hw + Math.abs(block.sin) * block.hd, Math.abs(block.sin) * block.hw + Math.abs(block.cos) * block.hd];
    for (let i = Math.floor((x - rx - 1) / CELL); i <= Math.floor((x + rx + 1) / CELL); i += 1) for (let k = Math.floor((z - rz - 1) / CELL); k <= Math.floor((z + rz + 1) / CELL); k += 1) {
      const key = `${i},${k}`;
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key)!.push(block);
    }
    this.count += 1;
  }
  near(x: number, z: number) { return this.cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []; }
  /** 半径 r 的人站在这里，被墙推到哪。没碰到就原样返回。 */
  push(x: number, z: number, r: number): Point {
    for (let round = 0; round < 3; round += 1) {
      let moved = false;
      for (const b of this.near(x, z)) {
        if (b.low > 1.6) continue;
        const [dx, dz] = [x - b.x, z - b.z];
        const [lx, lz] = [dx * b.cos - dz * b.sin, dx * b.sin + dz * b.cos]; // 转到墙自己的方向
        const [px, pz] = [Math.max(-b.hw, Math.min(b.hw, lx)), Math.max(-b.hd, Math.min(b.hd, lz))];
        const [ex, ez] = [lx - px, lz - pz]; const gap = Math.hypot(ex, ez);
        if (gap >= r) continue;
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
  /** 某一点（带高度）是不是在墙里面，镜头用。 */
  hits(x: number, y: number, z: number, pad = .25) {
    return this.near(x, z).some((b) => { const [dx, dz] = [x - b.x, z - b.z]; return y > b.low - pad && y < b.top + pad && Math.abs(dx * b.cos - dz * b.sin) < b.hw + pad && Math.abs(dx * b.sin + dz * b.cos) < b.hd + pad; });
  }
}

export type GateKind = 'city' | 'palace' | 'ward' | 'market';
export type Opening = { at: number; kind: GateKind; passes: number; name?: string };
/** 一段直墙，at 是门离起点多远。单位都是缩小后的米。 */
export type Run = { a: Point; b: Point; kind: 'outer' | 'palace' | 'ward' | 'market' | 'fence'; openings: Opening[] };
export const PASS = { city: 4.6, palace: 4.4, ward: 5, market: 5 } as const;
/** 门连两边的墩子一共多宽。 */
export const gateWidth = ({ kind, passes }: Pick<Opening, 'kind' | 'passes'>) => (kind === 'city' || kind === 'palace' ? passes * PASS[kind] + (passes - 1) * 2.6 + 13 : PASS[kind]);
export const runLength = ({ a, b }: Pick<Run, 'a' | 'b'>) => Math.hypot(b[0] - a[0], b[1] - a[1]);

const project = (run: Run, [x, y]: Point) => {
  const length = runLength(run); const [ux, uy] = [(run.b[0] - run.a[0]) / length, (run.b[1] - run.a[1]) / length]; const [dx, dy] = [x - run.a[0], y - run.a[1]];
  return { along: dx * ux + dy * uy, off: Math.abs(dx * uy - dy * ux), length };
};
/** 在离这一点最近的墙上开一道门；和已有的门挤在一起就不再开。 */
function open(runs: Run[], point: Point, opening: Omit<Opening, 'at'>, reach = 9) {
  const best = runs.map((run) => ({ run, ...project(run, point) })).filter(({ along, off, length }) => off < reach && along > -1 && along < length + 1).sort((p, q) => p.off - q.off)[0];
  if (!best) return;
  const half = gateWidth(opening) / 2;
  const at = Math.max(half + 1, Math.min(best.length - half - 1, best.along));
  const clash = best.run.openings.find((other) => Math.abs(other.at - at) < half + gateWidth(other) / 2);
  if (clash) { clash.name ??= opening.name; return; }
  best.run.openings.push({ ...opening, at });
}
const ringRuns = (ring: Point[], kind: Run['kind'], closed = true): Run[] => (closed ? ring : ring.slice(0, -1)).map((a, i) => ({ a, b: ring[(i + 1) % ring.length], kind, openings: [] }));

export type Cell = { x: number; y: number; w: number; h: number; sides: 'all' | 'ew' };
/** 这一步有哪些坊：让开后来盖的宫殿；大街两边各退一点，中轴大街才显得宽。 */
export function wards(city: City, step: number): Cell[] {
  const axis = city.axis && isLive(city.axis, step) ? city.axis.points[0][0] : undefined;
  const south = Math.max(0, ...city.zones.filter((zone) => zone.kind === 'court' && zone.rect).map((zone) => zone.rect![1] + zone.rect![3]));
  const zones = city.zones.filter((zone) => isLive(zone, step) && zone.rect && zone.kind !== 'temple' && zone.kind !== 'ward');
  return city.grids.filter((grid) => isLive(grid, step)).flatMap((grid) => gridCells(grid).flatMap((cell): Cell[] => {
    let { x, y, w, h } = cell;
    if (axis !== undefined && x + w < axis && axis - x - w < 120) w -= 30;
    if (axis !== undefined && x > axis && x - axis < 120) { x += 30; w -= 30; }
    for (const zone of zones) {
      const [zx, zy, zw, zh] = zone.rect!; const [ow, oh] = [Math.min(x + w, zx + zw) - Math.max(x, zx), Math.min(y + h, zy + zh) - Math.max(y, zy)];
      if (ow <= 0 || oh <= 0) continue;
      if ((ow * oh) / (w * h) > .6) return [];
      if (ow > w * .8) { if (zy > y) h = zy - 90 - y; else { h = y + h - (zy + zh + 90); y = zy + zh + 90; } }
    }
    // 皇城正南的坊窄，只开东西两门；别处四面开门。
    return h < 200 ? [] : [{ x, y, w, h, sides: cell.w < 800 && cell.y >= south ? 'ew' : 'all' }];
  }));
}

const WALLED = new Set<CityZone['kind']>(['palace', 'court', 'market', 'temple', 'garden']);
/** 这一步所有的墙和门。和已有的墙贴在一起的（宫墙就是北城墙），共用一道，只在上面开门。 */
export function wallRuns(city: City, step: number): Run[] {
  const runs: Run[] = city.walls.filter((wall) => isLive(wall, step) && !wall.old).flatMap((wall) => ringRuns(wall.points.map(toWalk), wall.inner ? 'palace' : 'outer', wall.closed ?? false));
  city.gates.filter((gate) => isLive(gate, step)).forEach((gate) => open(runs, toWalk(gate.at), { kind: 'city', passes: city.walk?.passes?.[gate.name] ?? 3, name: gate.name }));
  const order = ['palace', 'court', 'market', 'temple', 'garden'];
  city.zones.filter((zone) => isLive(zone, step) && WALLED.has(zone.kind)).sort((p, q) => order.indexOf(p.kind) - order.indexOf(q.kind)).forEach((zone) => {
    const ring = zoneRing(zone).map(toWalk); const [cx, cy] = ringCenter(ring);
    const kind: Run['kind'] = zone.kind === 'palace' || zone.kind === 'court' ? 'palace' : zone.kind === 'market' ? 'market' : 'fence';
    const own = ringRuns(ring, kind);
    const kept = own.filter((run) => !runs.some((old) => { const [p, q] = [project(old, run.a), project(old, run.b)]; return p.off < 7 && q.off < 7 && Math.min(p.along, q.along) > -9 && Math.max(p.along, q.along) < p.length + 9; }));
    runs.push(...kept);
    const around = [...own].map((run) => ({ run, mid: [(run.a[0] + run.b[0]) / 2, (run.a[1] + run.b[1]) / 2] as Point }));
    const side = (score: (mid: Point) => number) => around.reduce((best, item) => (score(item.mid) > score(best.mid) ? item : best)).mid;
    const [n, s, e, w] = [side(([, y]) => cy - y), side(([, y]) => y - cy), side(([x]) => x - cx), side(([x]) => cx - x)];
    const door = (point: Point, passes = 1) => open(runs, point, { kind: kind === 'palace' ? 'palace' : kind === 'market' ? 'market' : 'ward', passes });
    if (kind === 'palace') { door(s, 3); door(n); if (zone.kind === 'court') { door(e); door(w); } }
    // 市场四面各开两门，街道成「井」字。
    else if (kind === 'market') own.forEach((run) => [1 / 3, 2 / 3].forEach((t) => door([run.a[0] + (run.b[0] - run.a[0]) * t, run.a[1] + (run.b[1] - run.a[1]) * t])));
    else door(s);
  });
  city.walk?.gates?.filter((gate) => isLive(gate, step)).forEach((gate) => {
    const at = toWalk(gate.at);
    const hit = runs.flatMap((run) => run.openings.map((opening) => { const t = opening.at / runLength(run); return { opening, d: Math.hypot(run.a[0] + (run.b[0] - run.a[0]) * t - at[0], run.a[1] + (run.b[1] - run.a[1]) * t - at[1]) }; })).sort((p, q) => p.d - q.d)[0];
    if (hit && hit.d < 14) { hit.opening.name = gate.name; if (gate.passes) hit.opening.passes = gate.passes; }
  });
  wards(city, step).forEach((cell) => {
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
/** 站在这里，左下角该写什么：先看门，再看宫殿市场，再看大街和坊。 */
export function spotAt(city: City, step: number, runs: Run[], x: number, z: number): Spot {
  const gate = runs.flatMap((run) => run.openings.filter((opening) => opening.name).map((opening) => ({ name: opening.name!, d: Math.hypot(gatePoint(run, opening)[0] - x, gatePoint(run, opening)[1] - z) }))).sort((p, q) => p.d - q.d)[0];
  // 门落在某座宫的边上，就叫宫门。
  const palaceGate = (name: string) => { const at = city.walk?.gates?.find((item) => item.name === name)?.at; return at && city.zones.some((item) => { if (item.kind !== 'palace' || !isLive(item, step)) return false; const ring = zoneRing(item); return [40, -40].some((off) => inRing(ring, at[0], at[1] + off)); }); };
  if (gate && gate.d < 24) return { name: gate.name, kind: palaceGate(gate.name) ? '宫门' : '城门', text: city.walk?.gates?.find((item) => item.name === gate.name)?.text ?? city.walk?.notes[gate.name] ?? '' };
  const [rx, ry] = [x * SHRINK, z * SHRINK];
  const zone = city.zones.filter((item) => isLive(item, step) && inRing(zoneRing(item), rx, ry)).sort((p, q) => ringArea(zoneRing(p)) - ringArea(zoneRing(q)))[0];
  if (zone) return { name: zone.name, kind: '', text: zone.text };
  const water = city.zones.find((item) => item.kind === 'water' && isLive(item, step) && Math.hypot(ringCenter(zoneRing(item))[0] - rx, ringCenter(zoneRing(item))[1] - ry) < Math.sqrt(ringArea(zoneRing(item))) * .9);
  if (water) return { name: water.name, kind: '', text: water.text };
  const axis = city.axis;
  if (axis && isLive(axis, step) && Math.abs(rx - axis.points[0][0]) < 110 && ry > axis.points[0][1] && ry < axis.points[1][1]) return { name: axis.name, kind: '大街', text: city.walk?.notes[axis.name] ?? '' };
  if (wards(city, step).some((cell) => rx > cell.x && rx < cell.x + cell.w && ry > cell.y && ry < cell.y + cell.h)) return { name: city.grids[0].name, kind: '居民区', text: city.grids[0].text };
  const walls = city.walls.filter((wall) => isLive(wall, step) && wall.closed);
  if (walls.some((wall) => !wall.old && inRing(wall.points, rx, ry))) return { name: '街上', kind: '', text: city.walk?.notes.街上 ?? '' };
  if (walls.some((wall) => wall.old && inRing(wall.points, rx, ry))) return { name: '旧城里', kind: '', text: city.walk?.notes.旧城里 ?? '' };
  return { name: '城外', kind: '', text: city.walk?.notes.城外 ?? '' };
}
