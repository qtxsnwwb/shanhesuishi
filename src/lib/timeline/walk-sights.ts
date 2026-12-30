/** 名胜：一座城这个年代有哪些地方值得去、离多远、怎么走。去过的记在浏览器里。这里不碰界面，界面在 walk-places.ts。 */
import { isLive, KIND_LABEL, ringCenter, zoneRing, type City, type Point } from './city-model';
import { climbsOf } from './walk-hill';
import { byBridge } from './walk-tiles';
import { Queue, roughMap } from './walk-rough';
import { gatePoint, inRing, lineGap, SHRINK, STEP, toWalk } from './walk-space';
import { ahead, besideBridge, better, betterBit, facadeAt, hallAt, polesOf } from './walk-spot';
import { backOff, grandest, mainHall, streetView, vantage } from './walk-view';
import type { WalkWorld } from './walk-world';

export type Sight = { name: string; kind: string; text: string; /** 记号立在哪、多高。 */ at: Point; high: number; /** 离它还有多远，到了是 0。 */ away: (x: number, z: number) => number; /** 直接过去站在哪、朝哪看。 */ stand: Point; face: Point; exact?: boolean; /** 进去时往上抬头几度。 */ tip?: number; /** 站在台子上，脚有多高。 */ up?: number };

/** 一口气算完。 */
export function sightsOf(city: City, step: number, world: WalkWorld): Sight[] { const work = sightsBit(city, step, world); for (;;) { const got = work.next(); if (got.done) return got.value; } }
/** 一处一处地算，每算完一处停一下：进城以后趁空接着算，不耽误人进去。 */
export function* sightsBit(city: City, step: number, world: WalkWorld): Generator<void, Sight[]> {
  const list: Sight[] = []; const has = (name: string) => list.some((item) => item.name === name);
  const start = toWalk(city.walk ? ((Array.isArray(city.walk.start[0]) ? (city.walk.start as Point[])[step] : city.walk.start) as Point) : [0, 0]);
  const from = (at: Point, r: number) => (x: number, z: number) => Math.max(0, Math.hypot(x - at[0], z - at[1]) - r);
  /** 落脚点站不住（有东西挡着、在水里），就近挪到能站的地方。 */
  const settle = (spot: Point, away: Sight['away']): Point => { const ok = (x: number, z: number) => world.blocks.free(x, z, .5) && !world.wet(x, z) && away(x, z) <= 0; if (ok(...spot)) return spot; for (let r = 1; r < 40; r += 1) for (let q = 0; q < 16; q += 1) { const [s, c] = [Math.sin(q * .3927), Math.cos(q * .3927)]; const [x, z] = [spot[0] + s * r, spot[1] + c * r]; if (ok(x, z) && away(x + s * .5, z + c * .5) <= 0) return [x, z]; /* 别正好压在圈边 */ } return spot; };
  /** 站远了看才看得全的，「到了」多一处：站到落脚点跟前也算。 */
  const orAt = (away: Sight['away'], stand: Point): Sight['away'] => { const by = from(stand, 3); return (x, z) => Math.min(away(x, z), by(x, z)); };
  /** 街口挑好了就准准地站在那儿，不再另找空地，免得又挪到墙跟前。 */
  const street = (view: ReturnType<typeof streetView>) => (view ? { ...view, exact: true } : {});
  const roomy = (x: number, z: number) => world.blocks.free(x, z, .9) && !world.wet(x, z);
  /** 招牌、地标：站在它正面，彩楼、大树挡着就往旁边让。 */
  const facing = (sign: NonNullable<WalkWorld['signs']>[number], /** 高台：退到台子外头整座看。 */ terrace = false) => { const at: Point = [sign.x, sign.z]; const [s, c] = [Math.sin(sign.turn), Math.cos(sign.turn)]; const spots = (sign.reach ? [1, 1.2, .8, 1.5, 1.9, 2.4, 2.9].map((k) => sign.reach! * k) : [6, 7, 5, 8, 4, 3]).flatMap((out) => [0, 1.6, -1.6].map((side): Point => [sign.x + s * out + c * side, sign.z + c * out - s * side])); const away = from(at, sign.reach ? sign.reach * 1.5 + 2 : 9); const plain = spots.find(([x, z]) => world.blocks.free(x, z, .5) && !world.wet(x, z)) ?? settle(spots[0], away); if (!sign.reach || (sign.high ?? 6) < 9) return { at, high: sign.high ?? 6, away, stand: plain, face: at }; const stand = vantage(world, plain, at, { high: sign.high!, skip: sign.reach * (terrace ? 1.05 : .9), near: sign.reach * (terrace ? 2.6 : sign.reach > 14 || sign.high! > 14 ? 1.9 : 1.1), ...(terrace ? { ok: roomy } : {}) }); return { at, high: sign.high!, away: orAt(away, stand), stand, face: at }; };
  /** 看殿一律站在正面：照常挑，挑到背后、侧面去了，就从正面台阶前头起重挑。 */
  const before = (at: Point, away: Sight['away'], stand: Point, pick: (base: Point, side: (x: number, z: number) => boolean) => Point) => { const hall = facadeAt(world, at); const plain = pick(settle(stand, away), () => true); if (ahead(hall, ...plain)) return plain; const side = (x: number, z: number) => ahead(hall, x, z); return pick(settle([hall!.x + hall!.sin * (hall!.hd + 8), hall!.z + hall!.cos * (hall!.hd + 8)], (x, z) => (side(x, z) ? away(x, z) : 99)), side); };
  // 进城走的那座门。
  const gate = world.runs.flatMap((run) => run.openings.filter((item) => item.name && item.kind === 'city').map((item) => ({ name: item.name!, at: gatePoint(run, item), way: Math.atan2(run.b[1] - run.a[1], run.b[0] - run.a[0]) }))).sort((p, q) => Math.hypot(p.at[0] - start[0], p.at[1] - start[1]) - Math.hypot(q.at[0] - start[0], q.at[1] - start[1]))[0];
  if (gate) { /* 正对着门站，不斜着 */ const [nx, nz] = [-Math.sin(gate.way), Math.cos(gate.way)]; const side = (start[0] - gate.at[0]) * nx + (start[1] - gate.at[1]) * nz < 0 ? -1 : 1; list.push({ name: gate.name, kind: '城门', text: city.walk?.gates?.find((item) => item.name === gate.name)?.text ?? city.walk?.notes[gate.name] ?? '', at: gate.at, high: 20, away: from(gate.at, 22), stand: [gate.at[0] + nx * side * 21, gate.at[1] + nz * side * 21], face: gate.at }); }
  const zoneSight = (zone: City['zones'][number]) => {
    if (has(zone.name)) return; const ring = zoneRing(zone).map(toWalk); const at = ringCenter(ring); const tower = world.towers.find((item) => item.name === zone.name);
    // 换成单独建模的地标以后，地标占住了正中，或者挪到了旁边：照地标的位置找，站到它跟前。
    const own = (city.walk?.marks ?? []).filter((mark) => mark.zone === zone.name && isLive(mark, step)); const sign = (world.signs ?? []).find((item) => own.some((mark) => mark.name === item.name && mark.text === item.text));
    if (!tower && sign && (!inRing(ring, sign.x, sign.z) || !world.blocks.free(...at, .5))) { const to = facing(sign, zone.build === 'tower'); const inside = inRing(ring, sign.x, sign.z); list.push({ name: zone.name, kind: KIND_LABEL[zone.kind], text: zone.text, ...to, away: (x, z) => (inside && inRing(ring, x, z) ? 0 : to.away(x, z)) }); return; }
    if (tower) { const out = Math.hypot(tower.foot[0] - tower.x, tower.foot[1] - tower.z) || 1; const far = tower.half * 1.5 + 5; const foot: Point = [tower.x + ((tower.foot[0] - tower.x) / out) * far, tower.z + ((tower.foot[1] - tower.z) / out) * far]; const stand = vantage(world, foot, [tower.x, tower.z], { high: tower.height, skip: tower.half * 1.7 + 5, /* 塔檐、塔基自己不算挡 */ near: far, most: 75 }); list.push({ name: zone.name, kind: tower.levels.length > 1 ? `能登到第 ${tower.levels.length} 层` : KIND_LABEL[zone.kind], text: zone.text, at: [tower.x, tower.z], high: tower.height + 6, away: orAt(from([tower.x, tower.z], far + 1.5), stand), stand, face: [tower.x, tower.z], exact: true }); return; }
    const outside = zone.kind === 'water' || zone.kind === 'hill'; const pad = outside ? 12 : 1; const away = (x: number, z: number) => (inRing(ring, x, z) ? 0 : Math.max(0, lineGap(ring, x, z, true) - pad));
    let stand = at; if (outside) { // 水边、山脚：挑离起点最近的一段岸
      const near = ring.map((point) => ({ point, d: Math.hypot(point[0] - start[0], point[1] - start[1]) })).sort((p, q) => p.d - q.d)[0].point; const d = Math.hypot(near[0] - at[0], near[1] - at[1]) || 1; stand = [near[0] + ((near[0] - at[0]) / d) * 5, near[1] + ((near[1] - at[1]) / d) * 5];
    }
    // 正中是一座大殿的，退开些，连屋顶一起看
    const half = outside ? 0 : hallAt(world, at, zone.kind === 'palace'); if (half > 3) { const seen = before(at, away, stand, (base, side) => vantage(world, backOff(world, base, at, half + 26, roomy), at, { high: 13, skip: half + 2, near: half + 20, ok: (x, z) => roomy(x, z) && side(x, z) })); list.push({ name: zone.name, kind: KIND_LABEL[zone.kind], text: zone.text, at, high: 18, away: orAt(away, seen), stand: seen, face: at }); return; }
    // 正中是空地的宫院：不能对着脚下，看院里最大的那座
    if (['palace', 'court', 'temple'].includes(zone.kind)) { const big = grandest(world, at, (x, z) => inRing(ring, x, z)) ?? mainHall(world, (x, z) => inRing(ring, x, z)); if (big) { const seen = before(big.at, away, big.front, (base, side) => vantage(world, backOff(world, base, big.at, big.half + Math.max(22, big.high * 2), roomy), big.at, { high: Math.max(13, big.high * 1.8), skip: big.half + 2, near: big.half + Math.max(14, big.high * 1.6), ok: (x, z) => roomy(x, z) && away(x, z) < 12 && side(x, z) })); list.push({ name: zone.name, kind: KIND_LABEL[zone.kind], text: zone.text, at, high: 18, away: orAt(away, seen), stand: seen, face: big.at }); return; } }
    list.push({ name: zone.name, kind: KIND_LABEL[zone.kind], text: zone.text, at, high: zone.kind === 'hill' ? world.height(...at) + 8 : ['water', 'garden'].includes(zone.kind) ? 5 : 18, away, stand: settle(stand, away), face: at, ...(['market', 'ward'].includes(zone.kind) ? street(streetView(world, ring, at)) : {}) });
  };
  for (const zone of city.zones) if (isLive(zone, step) && !zone.back && !zone.mute && zone.kind !== 'bridge') { zoneSight(zone); yield; }
  const halls = (city.walk?.plans ?? []).filter((plan) => isLive(plan, step)).flatMap((plan) => plan.halls.map((hall) => ({ hall, plan }))); for (const { hall, plan } of halls.filter(({ hall }) => hall.name && hall.text && isLive(hall, step) && !has(hall.name))) { const at = toWalk(hall.at); const away = from(at, Math.max(Math.max(...hall.size) / 2 + 6, hall.size[1] / 2 + 11)); const stand = before(at, away, [at[0], at[1] + hall.size[1] / 2 + 9], (base, side) => vantage(world, base, at, { high: 13, skip: Math.min(...hall.size) / 2 + 2, near: hall.size[1] / 2 + 14, ok: (x, z) => roomy(x, z) && side(x, z) })); list.push({ name: hall.name!, kind: plan.zone, text: hall.text!, at, high: world.height(...at) + 14, away: orAt(away, stand), stand, face: at }); yield; }
  (city.walk?.bridges ?? []).filter((bridge) => isLive(bridge, step) && !has(bridge.name)).forEach((bridge) => { const at = toWalk(bridge.at); list.push({ name: bridge.name, kind: '桥', text: bridge.text, at, high: 7, away: from(at, 9), stand: at, face: at }); });
  city.zones.filter((zone) => zone.kind === 'bridge' && zone.text && isLive(zone, step) && !has(zone.name)).forEach((zone) => { const bridge = world.bridges.find((one) => one.name === zone.name); if (!bridge) return; const at: Point = [bridge.x, bridge.z]; list.push({ name: zone.name, kind: '桥', text: zone.text!, at, high: 7, away: from(at, 9), stand: at, face: at }); });
  for (const sign of (world.signs ?? []).filter((sign) => sign.sight && !has(sign.name))) { list.push({ name: sign.name, kind: sign.kind, text: sign.text, ...facing(sign) }); yield; }
  const axis = city.axis; if (axis && isLive(axis, step) && city.walk?.notes[axis.name] && !has(axis.name)) { const line = axis.points.map(toWalk); const mid: Point = [(line[0][0] + line[line.length - 1][0]) / 2, (line[0][1] + line[line.length - 1][1]) / 2]; const away = (x: number, z: number) => Math.max(0, lineGap(line, x, z) - 8); list.push({ name: axis.name, kind: '大街', text: city.walk.notes[axis.name], at: mid, high: 6, away, stand: settle(mid, away), face: line[0] }); }
  // 贴着树、柱、墙的换一处；桥站到岸边看。
  const poles = polesOf(world); const tidy = function* (item: Sight): Generator<void, void> { const side = item.kind === '桥' ? besideBridge(world, poles, item.name, start) : null; if (side) { Object.assign(item, side, { away: orAt(item.away, side.stand) }); return; } const near = (x: number, z: number) => item.away(x, z) <= 6 || Math.hypot(x - item.stand[0], z - item.stand[1]) < 14; let next = yield* betterBit(world, poles, item, near); if (next.stand !== item.stand) { const hall = facadeAt(world, item.face); if (ahead(hall, ...item.stand) && !ahead(hall, ...next.stand)) next = yield* betterBit(world, poles, item, (x, z) => near(x, z) && ahead(hall, x, z)); } /* 挑好了就准准地站在那儿 */ Object.assign(item, { exact: true }, next.stand !== item.stand ? { stand: next.stand, away: orAt(item.away, next.stand) } : {}); }; for (const item of list) { yield* tidy(item); yield; }
  // 能登顶的山：点名胜直接到山顶，带路也带到山顶。
  climbsOf(city, step).forEach(({ top }) => list.filter((item) => top.sights.includes(item.name)).forEach((item) => { const stand = toWalk(top.at); Object.assign(item, { kind: '能登顶', stand, face: toWalk(top.face), exact: true, away: from(stand, Math.min(4, top.reach)) }); }));
  // 写死了落脚点的：那里站得住才用
  (city.walk?.views ?? []).filter((view) => isLive(view, step)).forEach((view) => { const item = list.find(({ name }) => name === view.name); const stand = toWalk(view.at); const fits = () => { if (view.up === undefined) return world.blocks.free(...stand, .5) && !world.wet(...stand); const [x, z] = world.blocks.push(...stand, .5, view.up); return Math.hypot(x - stand[0], z - stand[1]) < 1e-6 && Math.abs(world.blocks.floor(...stand, view.up) - view.up) < .2; }; if (!item || !fits()) return; Object.assign(item, { stand, up: view.up, face: toWalk(view.face), exact: true, tip: view.tip, ...(view.near ? { away: from(stand, view.near) } : {}) }); const next = view.still ? item : better(world, poles, item, (x, z) => Math.hypot(x - stand[0], z - stand[1]) < 12); /* 正好种着庄稼、长着树，就近让一让 */ Object.assign(item, { stand: next.stand, away: view.near ? from(next.stand, view.near) : orAt(item.away, next.stand) }); });
  const [first, ...rest] = list; return first ? [...(gate ? [first] : []), ...(gate ? rest : list).sort((p, q) => Math.hypot(p.at[0] - start[0], p.at[1] - start[1]) - Math.hypot(q.at[0] - start[0], q.at[1] - start[1]))] : [];
}

const KEY = 'shanhesuishi:walk-seen';
/** 去过哪些地方。 */
export function visited(city: string) {
  let all: Record<string, string[]> = {}; try { const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown; if (saved && typeof saved === 'object' && !Array.isArray(saved)) all = saved as Record<string, string[]>; } catch { /* 读不了就从头记 */ }
  const mine = new Set(Array.isArray(all[city]) ? all[city] : []);
  return { has: (name: string) => mine.has(name), /** 新到一处就记下，返回是不是头一回。 */ add: (name: string) => { if (mine.has(name)) return false; mine.add(name); try { localStorage.setItem(KEY, JSON.stringify({ ...all, [city]: [...mine] })); } catch { /* 存不了就只在这次算 */ } return true; } };
}

/** 找路用的格子账本：按 32×32 一片现用现开，存在整块的数组里。远路要翻十来万格，比一格一条地记省一半时间。 */
class Ledger {
  private first = new Int32Array(251 * 251).fill(-1); private used = 0; private room = 16;
  cost = new Float64Array(this.room << 10).fill(Infinity); back = new Int32Array(this.room << 10).fill(-1); open = new Int8Array(this.room << 10); done = new Uint8Array(this.room << 10); i = new Int16Array(this.room << 10); k = new Int16Array(this.room << 10); /** 离目的地还有多远，量过就记住。 */ rest = new Float64Array(this.room << 10).fill(-1); hint = new Float64Array(this.room << 10).fill(-1); count = 0;
  /** 第 i 列第 k 行记在第几格。 */
  at(i: number, k: number) {
    const [u, v] = [i + 4000, k + 4000]; const tile = (u >> 5) * 251 + (v >> 5); let base = this.first[tile];
    if (base < 0) {
      if (this.used === this.room) { this.room *= 2; const grow = <T extends Float64Array | Int32Array | Int16Array | Int8Array | Uint8Array>(old: T, fresh: T) => { fresh.set(old); return fresh; }; const n = this.room << 10; this.cost = grow(this.cost, new Float64Array(n).fill(Infinity)); this.back = grow(this.back, new Int32Array(n).fill(-1)); this.open = grow(this.open, new Int8Array(n)); this.done = grow(this.done, new Uint8Array(n)); this.i = grow(this.i, new Int16Array(n)); this.k = grow(this.k, new Int16Array(n)); this.rest = grow(this.rest, new Float64Array(n).fill(-1)); this.hint = grow(this.hint, new Float64Array(n).fill(-1)); }
      base = this.used << 10; this.used += 1; this.first[tile] = base; const [i0, k0] = [(u & ~31) - 4000, (v & ~31) - 4000]; for (let n = 0; n < 1024; n += 1) { this.i[base + n] = i0 + (n >> 5); this.k[base + n] = k0 + (n & 31); }
    }
    return base + ((u & 31) << 5) + (v & 31);
  }
}

/** 细找时翻过这么多格还没到，就回头看看是不是目的地自己被围死了；真找不着，翻到 MOST 格也该停了。 */
const DOUBT = 30_000; const MOST = 150_000;
type Search = { work: (ms: number) => Point[] | null; /** 翻了多少格。 */ count: () => number; /** 是不是翻够了数才停的（那就不敢说一定走不到）。 */ gave: () => boolean };
/** 要去的地方在高台上（保和殿、中和殿），台子是一整块挡路的：先从那里一步步记着脚的高低往下找，找到台下头一处空地，再照平地的办法从人这边走过去，两截接起来。人也在台上的，台上走得到就不下来。 */
function climbWay(world: WalkWorld, from: Point, to: Sight, foot = 0): Search {
  const real: WalkWorld = { ...world, fine: true }; /* 台阶窄，这么大的格子对不上就换小一号的 */ const sizes = [.7, .55, .45]; const up = (away: Sight['away'], size: number) => findWay(real, to.stand, { ...to, kind: '', away }, size, to.up!, true);
  const flat = (x: number, z: number) => (world.height(x, z) < .1 && !world.wet(x, z) && world.blocks.free(x, z, 1.1) ? 0 : 1); const near = (x: number, z: number) => Math.max(0, Math.hypot(x - from[0], z - from[1]) - 1);
  let same: Search | null = foot > 1 ? up(near, .7) : null; let down: Search | null = null; let walk: Search | null = null; let tail: Point[] = []; let n = 0; let spent = false;
  return { count: () => n + ((same ?? down ?? walk)?.count() ?? 0), gave: () => spent, work(ms) {
    const until = performance.now() + ms; const left = () => until - performance.now();
    if (same) { const got = same.work(left()); if (!got) return null; if (got.length) return [...got].reverse(); n += same.count(); same = null; }
    if (!walk) { down ??= up(flat, sizes.shift()!); const got = down.work(left()); if (!got) return null; if (!got.length) { spent = down.gave(); if (!sizes.length) return []; n += down.count(); down = null; return left() > 0 ? this.work(left()) : null; } tail = [...got].reverse(); n += down.count(); down = null; const [x, z] = tail[0]; walk = findWay(world, from, { ...to, stand: [x, z], up: undefined, away: (a, b) => Math.max(0, Math.hypot(a - x, b - z) - 1.2) }, undefined, foot); }
    const got = walk.work(left()); if (!got) return null; spent = walk.gave(); return got.length ? [...got, ...tail] : [];
  } };
}
/** 找一条走得通的路：格子上找，分很多小段算，不卡画面。work 返回 null 是还没算完，空数组是走不过去。foot 是这会儿脚有多高（站在台子上时要紧）。 */
export function findWay(world: WalkWorld, from: Point, to: Sight, size?: number, foot?: number, /** 这一趟是从目的地往回探的，不再另探。 */ back = false): Search {
  if (!world.fine && size === undefined && (to.up ?? 0) > 1) return climbWay(world, from, to, foot);
  /** 王府里门都在台基上、门洞窄：用细格子，一步步记着脚有多高，和真走路一样判断。 */
  const feet = world.fine ? new Map<number, number>() : null;
  let cell = size ?? (feet ? .7 : 2.2); const hilly = to.kind === '能登顶';
  const book = new Ledger(); const key = (i: number, k: number) => book.at(i, k); book.cost[key(0, 0)] = 0; const heap = new Queue();
  /** 远路朝着目的地多赶一点，少翻不相干的街巷；近路照旧找最短的。 */
  const pull = to.away(...from) > 600 ? 1.8 : 1.35;
  const at = (i: number, k: number): Point => [from[0] + i * cell, from[1] + k * cell]; const rest = (id: number) => { let far = book.rest[id]; if (far < 0) { far = to.away(from[0] + book.i[id] * cell, from[1] + book.k[id] * cell); book.rest[id] = far; } return far; };
  /** 是水，也没有露出水面的板桥可踩（有的板桥不算桥，只是一串能踩的木板）。 */ const sunk = (x: number, z: number) => world.wet(x, z) && world.blocks.floor(x, z, 1) < .3;
  if (feet && foot !== undefined) feet.set(key(0, 0), Math.max(world.ground(...from, foot), world.blocks.floor(...from, foot)));
  /** 在不在桥上、桥头边上：栏杆薄，步子大了会一下跨过去，这里要走小碎步。 */ const span = feet ? byBridge(world.bridges.map(({ x, z, turn, length, wide }) => ({ x, z, turn, length: length + 2, wide: wide + 2.6 }))) : () => undefined;
  /** 一小段一小段走过去，和真走路一样：每段看身子碰不碰墙、下不下水、坎高不高。返回走到时脚有多高，过不去是 null。 */
  const stroll = (x0: number, z0: number, x1: number, z1: number, f: number, parts: number, thin: number) => {
    for (let q = 1; q <= parts; q += 1) {
      const [ax, az, x, z] = [x0 + ((x1 - x0) * (q - 1)) / parts, z0 + ((z1 - z0) * (q - 1)) / parts, x0 + ((x1 - x0) * q) / parts, z0 + ((z1 - z0) * q) / parts]; const [px, pz] = world.blocks.push(x, z, q === parts ? .42 : thin, f); if (Math.hypot(px - x, pz - z) > 1e-6 || (q < parts && sunk(x, z)) || sunk((ax + x) / 2, (az + z) / 2) || !world.pass(ax, az, x, z, f)) return null;
      const g = Math.max(world.ground(x, z, f), world.blocks.floor(x, z, f)); if (Math.abs(g - f) > STEP || /* 从岸边钻到桥底下就是下水了 */ (g < .3 && world.water(x, z) && (world.wet(x, z) || g < world.height(x, z) - STEP))) return null; f = g;
    }
    return f;
  };
  const step = (x0: number, z0: number, x1: number, z1: number, from: number, next: number) => {
    if (!book.open[next]) book.open[next] = sunk(x1, z1) ? -1 : 1; if (book.open[next] < 0) return false; const f = feet!.get(from) ?? world.height(x0, z0);
    const rail = Boolean(span(x0, z0) ?? span(x1, z1)); let g = stroll(x0, z0, x1, z1, f, rail ? Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .15) : 3, .3); if (g === null) { /* 窄踏步一大步跨不上去：不是墙的话，改成碎步再试 */ const [px, pz] = world.blocks.push(x1, z1, .42, f + .6); if (Math.hypot(px - x1, pz - z1) < 1e-6) g = stroll(x0, z0, x1, z1, f, rail ? 7 : 5, .42); }
    if (g === null) return false; if (!feet!.has(next)) { feet!.set(next, g); const [px, pz] = world.blocks.push(x1, z1, .85, g); if (Math.hypot(px - x1, pz - z1) > 1e-6 || (rail && [[.4, 0], [-.4, 0], [0, .4], [0, -.4]].some(([a, b]) => !world.pass(x1, z1, x1 + a, z1 + b, g!)))) book.open[next] = 2; /* 挨着墙、栏杆：能走，但宁可离开些 */ } return true;
  };
  /** 园子里先看个大概（walk-rough.ts）：绕着水过去还有多远。大概图上走不到的不作数，照直线远近从头找。 */ let rough = feet && !back ? roughMap(sunk, world.bridges, world.blocks, world.height, from, to, world.detour) : null;
  /** 从目的地往回探一小片：漫不出去就是真的走不到，不用翻遍全园；漫到了人跟前，倒过来就是路。 */ let probe: Search | null = null; let probed = back || !feet;
  const look = () => { probed = true; probe = findWay(world, to.stand, { ...to, stand: from, away: (x, z) => Math.max(0, Math.hypot(x - from[0], z - from[1]) - 1) }, cell, to.up ?? world.height(...to.stand), true); };
  const hint = (id: number) => { if (!rough) return rest(id) * pull; let far = book.hint[id]; if (far < 0) { far = rough.far(from[0] + book.i[id] * cell, from[1] + book.k[id] * cell) * 1.2; book.hint[id] = far; } return far; };
  heap.push(0, key(0, 0));
  /** 起点可能在屋里、台子上：头几步放宽，先走出来再说。 */
  let girth = .75; const open = (i: number, k: number) => { const id = key(i, k); const known = book.open[id]; if (known) return known > 0; const [x, z] = at(i, k); const ok = !world.wet(x, z) && (Math.hypot(i, k) * cell < 7 || world.blocks.free(x, z, girth)); book.open[id] = ok ? 1 : -1; return ok; };
  /** 三四米宽的木桥，大格子踩不上去：这种桥单算一截，从这头直直走到那头。桥宽的城里一条也没有，算法不变。 */
  const walkable = (a: Point, b: Point) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .7)); let last = a; for (let q = 1; q <= n; q += 1) { const p: Point = [a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n]; if (world.wet(...p) || !world.blocks.free(...p, .5) || !world.climb(...last, ...p)) return false; last = p; } return true; };
  const links = (feet ? [] : world.bridges).filter(({ wide }) => wide < 4).flatMap(({ x, z, turn, length }): Array<[Point, Point]> => {
    const end = (side: number) => [1, 2, 3].map((out): Point => [x + Math.cos(turn) * side * (length / 2 + out), z - Math.sin(turn) * side * (length / 2 + out)]).find((p) => !world.wet(...p) && world.blocks.free(...p, .5)); const [a, b] = [end(1), end(-1)]; return a && b && walkable(a, b) ? [[a, b], [b, a]] : [];
  }); const via = new Map<number, Point[]>(); const beside = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]) < cell * 1.5;
  /** 从目的地往回漫一小片：漫不出去，就是这么大的格子对不上窄门、窄台阶。 */
  const sealed = () => {
    const [ci, ck] = [Math.round((to.stand[0] - from[0]) / cell), Math.round((to.stand[1] - from[1]) / cell)]; const r = Math.ceil(12 / cell); const seen = new Set<number>(); const queue: Point[] = [];
    for (let i = ci - r; i <= ci + r; i += 1) for (let k = ck - r; k <= ck + r; k += 1) if (to.away(...at(i, k)) <= 0 && open(i, k)) { seen.add(key(i, k)); queue.push([i, k]); }
    for (let n = 0; n < queue.length; n += 1) { if (seen.size > 2_400 || seen.has(key(0, 0))) return false; const [i, k] = queue[n]; if (links.some(([a]) => beside(at(i, k), a))) return false; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const [u, v] = [i + a, k + c]; if (seen.has(key(u, v)) || !open(u, v) || !world.climb(...at(u, v), ...at(i, k))) continue; seen.add(key(u, v)); queue.push([u, v]); } }
    return true;
  };
  let spent = false; let fitted = size !== undefined || Boolean(feet); let blocked = false;
  /** 挑一种走得通的格子，从粗到细；都不通就不用满城找了。 */
  const fit = () => { fitted = true; for (const [one, r] of [[2.2, .75], [1.5, .75], [1.1, .75], /* 太庙戟门那样的，柱子之间只有一米来宽 */ [.7, .5]]) { cell = one; girth = r; book.open.fill(0); book.rest.fill(-1); if (!sealed()) return; } blocked = true; };
  return {
    count: () => book.count, gave: () => spent,
    work(ms: number): Point[] | null {
      const until = performance.now() + ms; const shut = world.blocks.doors.filter((door) => !door.block.off); shut.forEach((door) => { door.block.off = true; }); // 门推得开，不算挡路
      try {
        if (!fitted) fit(); if (blocked) return [];
        if (rough) { const seen = rough.work(until); if (!seen) return null; if (seen < 0) { rough = null; if (!probed) look(); } }
        for (let n = 0; heap.size; n += 1) {
          if (n % 24 === 23 && performance.now() > until) return null; if (book.count > (back ? DOUBT : feet ? MOST : 260_000)) { spent = true; return []; }
          if (!probed && book.count > DOUBT) look();
          if (probe) { const got = probe.work(until - performance.now()); if (!got) return null; const sure = !probe.gave() && probe.count() > 8; probe = null; if (got.length) return got.reverse(); if (sure) return []; }
          const id = heap.pop(); if (book.done[id]) continue; book.done[id] = 1; book.count += 1; const [i, k] = [book.i[id], book.k[id]];
          if ((!rough || hint(id) < 18) && rest(id) <= 0) { const path: Point[] = []; for (let now = id; now >= 0; now = book.back[now]) path.push(at(book.i[now], book.k[now]), ...(via.get(now) ?? [])); return path.reverse(); }
          for (let a = -1; a < 2; a += 1) for (let c = -1; c < 2; c += 1) {
            if (!a && !c) continue; const [u, v] = [i + a, k + c]; if (Math.abs(u) > 3900 || Math.abs(v) > 3900) continue; const next = key(u, v); if (book.done[next] || (!feet && (!open(u, v) || (a && c && (!open(i, v) || !open(u, k)))))) continue; const [x0, z0] = at(i, k); const [x1, z1] = at(u, v); if (feet ? !step(x0, z0, x1, z1, id, next) : !world.climb(x0, z0, x1, z1)) continue;
            const long = (a && c ? 1.414 : 1) * cell; const rise = hilly ? Math.abs(world.height(...at(u, v)) - world.height(...at(i, k))) / long : 0; const sum = book.cost[id] + long * (1 + Math.max(0, rise - .75) * 9) * (book.open[next] === 2 ? 1.6 : 1); /* 有登山路就走路，不直着往坡上爬 */ if (sum >= book.cost[next]) continue; book.cost[next] = sum; book.back[next] = id; via.delete(next); heap.push(sum + hint(next), next);
          }
          for (const [a, b] of links) { // 到了窄桥头：直接接到对岸桥头旁边的格子
            const here = at(i, k); if (!beside(here, a) || !walkable(here, a)) continue; const [ci, ck] = [Math.round((b[0] - from[0]) / cell), Math.round((b[1] - from[1]) / cell)]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.ceil(long / 2.2); const over = Array.from({ length: n + 1 }, (_, q): Point => [b[0] + ((a[0] - b[0]) * q) / n, b[1] + ((a[1] - b[1]) * q) / n]);
            for (let u = ci - 1; u <= ci + 1; u += 1) for (let v = ck - 1; v <= ck + 1; v += 1) { const next = key(u, v); const there = at(u, v); if (book.done[next] || !open(u, v) || !walkable(b, there)) continue; const sum = book.cost[id] + Math.hypot(here[0] - a[0], here[1] - a[1]) + long + Math.hypot(there[0] - b[0], there[1] - b[1]); if (sum >= book.cost[next]) continue; book.cost[next] = sum; book.back[next] = id; via.set(next, over); heap.push(sum + hint(next), next); }
          }
        }
        return [];
      } finally { shut.forEach((door) => { door.block.off = door.open > .35; }); }
    },
  };
}
export const mapPoint = ([x, z]: Point): Point => [Math.round(x * SHRINK), Math.round(z * SHRINK)];
