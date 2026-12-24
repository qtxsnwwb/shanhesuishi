/** 名胜：一座城这个年代有哪些地方值得去、离多远、怎么走。去过的记在浏览器里。这里不碰界面，界面在 walk-places.ts。 */
import { isLive, KIND_LABEL, ringCenter, zoneRing, type City, type Point } from './city-model';
import { gatePoint, inRing, lineGap, SHRINK, toWalk } from './walk-space';
import type { WalkWorld } from './walk-world';

export type Sight = { name: string; kind: string; text: string; /** 记号立在哪、多高。 */ at: Point; high: number; /** 离它还有多远，到了是 0。 */ away: (x: number, z: number) => number; /** 直接过去站在哪、朝哪看。 */ stand: Point; face: Point; exact?: boolean };

export function sightsOf(city: City, step: number, world: WalkWorld): Sight[] {
  const list: Sight[] = []; const has = (name: string) => list.some((item) => item.name === name);
  const start = toWalk(city.walk ? ((Array.isArray(city.walk.start[0]) ? (city.walk.start as Point[])[step] : city.walk.start) as Point) : [0, 0]);
  const from = (at: Point, r: number) => (x: number, z: number) => Math.max(0, Math.hypot(x - at[0], z - at[1]) - r);
  // 进城走的那座门。
  const gate = world.runs.flatMap((run) => run.openings.filter((item) => item.name && item.kind === 'city').map((item) => ({ name: item.name!, at: gatePoint(run, item) }))).sort((p, q) => Math.hypot(p.at[0] - start[0], p.at[1] - start[1]) - Math.hypot(q.at[0] - start[0], q.at[1] - start[1]))[0];
  if (gate) { const d = Math.hypot(gate.at[0] - start[0], gate.at[1] - start[1]) || 1; list.push({ name: gate.name, kind: '城门', text: city.walk?.gates?.find((item) => item.name === gate.name)?.text ?? city.walk?.notes[gate.name] ?? '', at: gate.at, high: 20, away: from(gate.at, 22), stand: [gate.at[0] + ((start[0] - gate.at[0]) / d) * 20, gate.at[1] + ((start[1] - gate.at[1]) / d) * 20], face: gate.at }); }
  city.zones.filter((zone) => isLive(zone, step) && !zone.back && zone.kind !== 'bridge').forEach((zone) => {
    if (has(zone.name)) return; const ring = zoneRing(zone).map(toWalk); const at = ringCenter(ring); const tower = world.towers.find((item) => item.name === zone.name);
    if (tower) { const out = Math.hypot(tower.foot[0] - tower.x, tower.foot[1] - tower.z) || 1; const far = tower.half * 1.5 + 5; list.push({ name: zone.name, kind: tower.levels.length > 1 ? `能登到第 ${tower.levels.length} 层` : KIND_LABEL[zone.kind], text: zone.text, at: [tower.x, tower.z], high: tower.height + 6, away: from([tower.x, tower.z], far + 1.5) /* 落脚点要在圈里，不能正好压线 */, stand: [tower.x + ((tower.foot[0] - tower.x) / out) * far, tower.z + ((tower.foot[1] - tower.z) / out) * far], face: [tower.x, tower.z], exact: true }); return; }
    const outside = zone.kind === 'water' || zone.kind === 'hill'; const pad = outside ? 12 : 1; const away = (x: number, z: number) => (inRing(ring, x, z) ? 0 : Math.max(0, lineGap(ring, x, z, true) - pad));
    let stand = at; if (outside) { // 水边、山脚：挑离起点最近的一段岸
      const near = ring.map((point) => ({ point, d: Math.hypot(point[0] - start[0], point[1] - start[1]) })).sort((p, q) => p.d - q.d)[0].point; const d = Math.hypot(near[0] - at[0], near[1] - at[1]) || 1; stand = [near[0] + ((near[0] - at[0]) / d) * 5, near[1] + ((near[1] - at[1]) / d) * 5];
    }
    list.push({ name: zone.name, kind: KIND_LABEL[zone.kind], text: zone.text, at, high: zone.kind === 'hill' ? world.height(...at) + 8 : zone.kind === 'water' ? 5 : 18, away, stand, face: at });
  });
  const halls = (city.walk?.plans ?? []).filter((plan) => isLive(plan, step)).flatMap((plan) => plan.halls.map((hall) => ({ hall, plan }))); halls.filter(({ hall }) => hall.name && hall.text && isLive(hall, step) && !has(hall.name)).forEach(({ hall, plan }) => { const at = toWalk(hall.at); list.push({ name: hall.name!, kind: plan.zone, text: hall.text!, at, high: world.height(...at) + 14, away: from(at, Math.max(Math.max(...hall.size) / 2 + 6, hall.size[1] / 2 + 11)), stand: [at[0], at[1] + hall.size[1] / 2 + 9], face: at }); });
  (city.walk?.bridges ?? []).filter((bridge) => isLive(bridge, step) && !has(bridge.name)).forEach((bridge) => { const at = toWalk(bridge.at); list.push({ name: bridge.name, kind: '桥', text: bridge.text, at, high: 7, away: from(at, 9), stand: at, face: at }); });
  (world.signs ?? []).filter((sign) => sign.sight && !has(sign.name)).forEach((sign) => { const at: Point = [sign.x, sign.z]; const [s, c] = [Math.sin(sign.turn), Math.cos(sign.turn)]; const spots = (sign.reach ? [1, 1.2, .8, 1.5].map((k) => sign.reach! * k) : [6, 7, 5, 8, 4, 3]).flatMap((out) => [0, 1.6, -1.6].map((side): Point => [sign.x + s * out + c * side, sign.z + c * out - s * side])); /* 彩楼、大树挡着就往旁边让 */ list.push({ name: sign.name, kind: sign.kind, text: sign.text, at, high: sign.high ?? 6, away: from(at, sign.reach ? sign.reach * 1.5 + 2 : 9), stand: spots.find(([x, z]) => world.blocks.free(x, z, .5)) ?? spots[0], face: at }); });
  const axis = city.axis; if (axis && isLive(axis, step) && city.walk?.notes[axis.name] && !has(axis.name)) { const line = axis.points.map(toWalk); const mid: Point = [(line[0][0] + line[line.length - 1][0]) / 2, (line[0][1] + line[line.length - 1][1]) / 2]; list.push({ name: axis.name, kind: '大街', text: city.walk.notes[axis.name], at: mid, high: 6, away: (x, z) => Math.max(0, lineGap(line, x, z) - 8), stand: mid, face: line[0] }); }
  const [first, ...rest] = list; return first ? [...(gate ? [first] : []), ...(gate ? rest : list).sort((p, q) => Math.hypot(p.at[0] - start[0], p.at[1] - start[1]) - Math.hypot(q.at[0] - start[0], q.at[1] - start[1]))] : [];
}

const KEY = 'shanhesuishi:walk-seen';
/** 去过哪些地方。 */
export function visited(city: string) {
  let all: Record<string, string[]> = {}; try { const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown; if (saved && typeof saved === 'object' && !Array.isArray(saved)) all = saved as Record<string, string[]>; } catch { /* 读不了就从头记 */ }
  const mine = new Set(Array.isArray(all[city]) ? all[city] : []);
  return { has: (name: string) => mine.has(name), /** 新到一处就记下，返回是不是头一回。 */ add: (name: string) => { if (mine.has(name)) return false; mine.add(name); try { localStorage.setItem(KEY, JSON.stringify({ ...all, [city]: [...mine] })); } catch { /* 存不了就只在这次算 */ } return true; } };
}

/** 找一条走得通的路：格子上找，分很多小段算，不卡画面。work 返回 null 是还没算完，空数组是走不过去。 */
export function findWay(world: WalkWorld, from: Point, to: Sight, cell = 2.2) {
  const key = (i: number, k: number) => (i + 4000) * 10000 + k + 4000; const cost = new Map<number, number>([[key(0, 0), 0]]); const back = new Map<number, number>(); const heap: Array<[number, number, number]> = []; const done = new Set<number>();
  const at = (i: number, k: number): Point => [from[0] + i * cell, from[1] + k * cell]; const guess = (i: number, k: number) => to.away(...at(i, k)) * 1.35;
  const push = (item: [number, number, number]) => { heap.push(item); let i = heap.length - 1; while (i > 0) { const up = (i - 1) >> 1; if (heap[up][0] <= heap[i][0]) break; [heap[up], heap[i]] = [heap[i], heap[up]]; i = up; } };
  const pop = () => { const top = heap[0]; const last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const [l, r] = [i * 2 + 1, i * 2 + 2]; let best = i; if (l < heap.length && heap[l][0] < heap[best][0]) best = l; if (r < heap.length && heap[r][0] < heap[best][0]) best = r; if (best === i) break; [heap[best], heap[i]] = [heap[i], heap[best]]; i = best; } } return top; };
  push([guess(0, 0), 0, 0]); const clear = new Map<number, boolean>();
  /** 起点可能在屋里、台子上：头几步放宽，先走出来再说。 */
  const open = (i: number, k: number) => { const id = key(i, k); let ok = clear.get(id); if (ok === undefined) { const [x, z] = at(i, k); ok = !world.wet(x, z) && (Math.hypot(i, k) * cell < 7 || world.blocks.free(x, z, .75)); clear.set(id, ok); } return ok; };
  return {
    work(ms: number): Point[] | null {
      const until = performance.now() + ms; const shut = world.blocks.doors.filter((door) => !door.block.off); shut.forEach((door) => { door.block.off = true; }); // 门推得开，不算挡路
      try {
        for (let n = 0; heap.length; n += 1) {
          if (n % 24 === 23 && performance.now() > until) return null; if (done.size > 260_000) return [];
          const [, i, k] = pop(); const id = key(i, k); if (done.has(id)) continue; done.add(id);
          if (to.away(...at(i, k)) <= 0) { const path: Point[] = []; for (let now: number | undefined = id; now !== undefined; now = back.get(now)) path.push(at(Math.floor(now / 10000) - 4000, (now % 10000) - 4000)); return path.reverse(); }
          for (let a = -1; a < 2; a += 1) for (let c = -1; c < 2; c += 1) {
            if (!a && !c) continue; const [u, v] = [i + a, k + c]; const next = key(u, v); if (Math.abs(u) > 3900 || Math.abs(v) > 3900 || done.has(next) || !open(u, v) || (a && c && (!open(i, v) || !open(u, k)))) continue; const [x0, z0] = at(i, k); const [x1, z1] = at(u, v); if (!world.climb(x0, z0, x1, z1)) continue;
            const sum = cost.get(id)! + (a && c ? 1.414 : 1) * cell; if (sum >= (cost.get(next) ?? Infinity)) continue; cost.set(next, sum); back.set(next, id); push([sum + guess(u, v), u, v]);
          }
        }
        return [];
      } finally { shut.forEach((door) => { door.block.off = door.open > .35; }); }
    },
  };
}
export const mapPoint = ([x, z]: Point): Point => [Math.round(x * SHRINK), Math.round(z * SHRINK)];
