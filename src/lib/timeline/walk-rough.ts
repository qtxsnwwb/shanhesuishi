/** 找路前先看个大概：园子里挡路的主要是水，三米一格，从要去的地方往回漫，量出每一格绕着水、绕着墙、走着桥过去还有多远。
 *  细找的时候照着它走，不会一头扎到湖边、墙根再绕（四十景从大宫门到濂溪乐处，细格子从八万格减到不到一万）。
 *  水一定过不去；墙和房子看得粗，门洞窄了会看漏，所以只算难走（多算 WALL 米），不算死路。 */
import type { Point } from './city-model';
import type { Block, Blocks } from './walk-space';

/** 最小的先出来的一堆；key 是排队的数，id 是哪一格。 */
export class Queue {
  private keys = new Float64Array(1024); private ids = new Int32Array(1024); size = 0; /** 刚拿出来的那个排的数。 */ key = 0;
  push(key: number, id: number) {
    if (this.size === this.keys.length) { const [keys, ids] = [new Float64Array(this.size * 2), new Int32Array(this.size * 2)]; keys.set(this.keys); ids.set(this.ids); this.keys = keys; this.ids = ids; }
    const { keys, ids } = this; let i = this.size; this.size += 1; while (i > 0) { const up = (i - 1) >> 1; if (keys[up] <= key) break; keys[i] = keys[up]; ids[i] = ids[up]; i = up; } keys[i] = key; ids[i] = id;
  }
  pop() {
    const { keys, ids } = this; const top = ids[0]; this.key = keys[0]; this.size -= 1; const n = this.size; if (n) { const [key, id] = [keys[n], ids[n]]; let i = 0; for (;;) { let best = i * 2 + 1; if (best >= n) break; if (best + 1 < n && keys[best + 1] < keys[best]) best += 1; if (keys[best] >= key) break; keys[i] = keys[best]; ids[i] = ids[best]; i = best; } keys[i] = key; ids[i] = id; }
    return top;
  }
}

const SIDE = 3.3; /** 比起点再多漫这么远：起点身后一带也心里有数。 */ const MORE = 40; /** 要穿墙才过得去的，多算这么远：比沿着院墙绕到门口还远才管用。 */ const WALL = 400; /** 墙和房子画在细一号的格子上，每个大格分成六六三十六格：一米多宽的门洞也看得出来。 */ const FINE = 6; const BIT = SIDE / FINE;
type Bridge = { x: number; z: number; turn: number; length: number };
export function roughMap(wet: (x: number, z: number) => boolean, bridges: Bridge[], blocks: Blocks, height: (x: number, z: number) => number, from: Point, to: { at: Point; stand: Point; away: (x: number, z: number) => number }, /** 四面留多少米绕路。 */ room = 320) {
  // 图有多大：起点、终点都框进去，四面再留出绕路的余地
  const [x0, z0] = [Math.min(from[0], to.stand[0]) - room, Math.min(from[1], to.stand[1]) - room]; const nx = Math.ceil((Math.abs(from[0] - to.stand[0]) + room * 2) / SIDE); const nz = Math.ceil((Math.abs(from[1] - to.stand[1]) + room * 2) / SIDE);
  const cell = (x: number, z: number) => { const [i, k] = [Math.floor((x - x0) / SIDE), Math.floor((z - z0) / SIDE)]; return i < 1 || k < 1 || i >= nx - 1 || k >= nz - 1 ? -1 : i * nz + k; };
  /** 墙和房子占了哪些细格。 */ const wall = new Uint8Array(nx * nz * FINE * FINE); const tall = nz * FINE; const solid = (x: number, z: number) => wall[Math.floor((x - x0) / BIT) * tall + Math.floor((z - z0) / BIT)] === 1;
  /** 每格挑一个站得住的点代表它：当中是水、是墙就往边上找。0 没看过，1 有，2 整格是水。 */
  const seen = new Uint8Array(nx * nz); const px = new Float32Array(nx * nz); const pz = new Float32Array(nx * nz); const far = new Float32Array(nx * nz).fill(Infinity); const done = new Uint8Array(nx * nz);
  const TRY = [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1], [1.1, 1.1], [-1.1, 1.1], [1.1, -1.1], [-1.1, -1.1]];
  const dry = (id: number) => { if (!seen[id]) { /* 挪四分之一步，正落在细格当中，不骑在线上 */ const [x, z] = [x0 + (Math.floor(id / nz) + .5) * SIDE + BIT / 2, z0 + ((id % nz) + .5) * SIDE + BIT / 2]; const spot = TRY.find(([a, b]) => !solid(x + a, z + b) && !wet(x + a, z + b)) ?? TRY.find(([a, b]) => !wet(x + a, z + b)); seen[id] = spot ? 1 : 2; if (spot) { px[id] = x + spot[0]; pz[id] = z + spot[1]; } } return seen[id] === 1; };
  /** 桥窄，格子当中多半踩不上：桥经过的格子一律拿桥心线上的点代表，两头各多伸出三米。 */
  for (const { x, z, turn, length } of bridges) { const [c, s] = [Math.cos(turn), -Math.sin(turn)]; for (let l = -length / 2 - 3; l <= length / 2 + 3; l += .8) { const [u, v] = [x + c * l, z + s * l]; const id = cell(u, v); if (id < 0 || wet(u, v)) continue; const off = (a: number, b: number) => Math.hypot(a - x0 - (Math.floor(id / nz) + .5) * SIDE, b - z0 - ((id % nz) + .5) * SIDE); if (seen[id] && off(px[id], pz[id]) <= off(u, v)) continue; seen[id] = 1; px[id] = u; pz[id] = v; } }
  /** 把一件东西画到细格上，身子半宽也算进去。高过腰、低头也钻不过去的才算（台基、栏板底下的石头、屋顶都不算）。 */
  const paint = ({ x, z, cos, sin, hw, hd, low, top, off, crowd, ramp }: Block) => {
    if (off || crowd || ramp || Math.max(hw, hd) < .8) return; const h = height(x, z); if (top < h + 1.1 || low > h + 1.7) return; const [a, b] = [hw + .3, hd + .3]; const [rx, rz] = [Math.abs(cos) * a + Math.abs(sin) * b, Math.abs(sin) * a + Math.abs(cos) * b];
    const [i0, i1, k0, k1] = [Math.max(0, Math.ceil((x - rx - x0) / BIT - .5)), Math.min(nx * FINE - 1, Math.floor((x + rx - x0) / BIT - .5)), Math.max(0, Math.ceil((z - rz - z0) / BIT - .5)), Math.min(tall - 1, Math.floor((z + rz - z0) / BIT - .5))];
    for (let i = i0; i <= i1; i += 1) for (let k = k0; k <= k1; k += 1) { const [dx, dz] = [x0 + (i + .5) * BIT - x, z0 + (k + .5) * BIT - z]; if (Math.abs(dx * cos - dz * sin) <= a && Math.abs(dx * sin + dz * cos) <= b) wall[i * tall + k] = 1; }
  };
  const things = [...blocks.all()]; let drawn = 0;
  /** 从 a 到 b 中间有没有墙：直着过不去，就往两边各挪一两步再试，门洞多半不正对着格子当中。 */
  const clear = (ax: number, az: number, bx: number, bz: number, skip = 0) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .5); for (let q = skip; q <= n; q += 1) if (solid(ax + ((bx - ax) * q) / n, az + ((bz - az) * q) / n)) return false; return true; };
  const walled = (a: number, b: number, long: number) => {
    const [ax, az, bx, bz] = [px[a], pz[a], px[b], pz[b]]; if (clear(ax, az, bx, bz)) return false; const [nx1, nz1] = [-(bz - az) / long, (bx - ax) / long];
    for (const side of [.6, -.6, 1.2, -1.2, 1.8, -1.8]) { const [u, v] = [nx1 * side, nz1 * side]; if (clear(ax + u, az + v, bx + u, bz + v) && clear(ax, az, ax + u, az + v) && clear(bx, bz, bx + u, bz + v)) return false; }
    return true;
  };
  const home = cell(...from); if (home >= 0) { seen[home] = 1; [px[home], pz[home]] = from; }
  const dryWay = (ax: number, az: number, bx: number, bz: number, long: number) => { const n = Math.ceil(long / .9); for (let q = 1; q < n; q += 1) if (wet(ax + ((bx - ax) * q) / n, az + ((bz - az) * q) / n)) return false; return true; };
  const over = (a: number, b: number, long: number) => dryWay(px[a], pz[a], px[b], pz[b], long);
  const queue = new Queue(); let edge = 0; let state: 0 | 1 | -1 = 0;
  /** 要去的那一片：从落脚点、从正中往外漫，圈里的格子都算到了。 */
  const goal: number[] = []; const mark = (x: number, z: number) => { const id = cell(x, z); if (id >= 0 && !done[id]) { done[id] = 1; goal.push(id); } }; mark(...to.stand); mark(...to.at); let next = 0;
  const roomy = (x: number, z: number) => { const [u, v] = blocks.push(x, z, .4, height(x, z) + .9); return Math.hypot(u - x, v - z) < 1e-6; };
  const seed = () => { const id = goal[next]; next += 1; const [x, z] = [x0 + (Math.floor(id / nz) + .5) * SIDE, z0 + ((id % nz) + .5) * SIDE]; const gap = to.away(x, z); const first = next === 1; if (gap > SIDE * .7 && !first) return; if ((gap <= SIDE || first) && dry(id)) { const real = first ? gap : to.away(px[id], pz[id]); if (first || (real <= 0 && roomy(px[id], pz[id]))) { far[id] = real; queue.push(real, id); } } /* 站得住的那个点真在圈里才算到：圈边上隔着墙、隔着溪、贴着墙根的不能算 */ if (gap > SIDE * .7) return; for (const [a, b] of [[SIDE, 0], [-SIDE, 0], [0, SIDE], [0, -SIDE]]) mark(x + a, z + b); };
  return {
    /** 接着漫，到 until 为止。0 是还没完，1 是好了，-1 是这张图上走不到（那就别照它找）。 */
    work(until: number) {
      for (let n = 1; !state; n += 1) {
        if (n % 64 === 0 && performance.now() > until) return state;
        if (drawn < things.length) { paint(things[drawn]); drawn += 1; continue; }
        if (next < goal.length) { seed(); if (next === goal.length) done.fill(0); continue; }
        if (home < 0 || !queue.size) { state = home >= 0 && done[home] ? 1 : -1; break; }
        const id = queue.pop(); if (done[id]) continue; done[id] = 1; edge = queue.key; if (done[home] && edge > far[home] + MORE) { state = 1; break; }
        const [i, k] = [Math.floor(id / nz), id % nz]; if (i < 1 || k < 1 || i >= nx - 1 || k >= nz - 1) continue;
        for (let a = -1; a < 2; a += 1) for (let b = -1; b < 2; b += 1) { const to1 = id + a * nz + b; if (done[to1] || !dry(to1)) continue; const long = Math.hypot(px[to1] - px[id], pz[to1] - pz[id]); let sum = edge + long; if (sum >= far[to1] || !over(id, to1, long)) continue; if (long > .1 && walled(id, to1, long)) { sum += WALL; if (sum >= far[to1]) continue; } far[to1] = sum; queue.push(sum, to1); }
      }
      return state;
    },
    /** 从这里过去大概还有多远；没漫到的地方按漫到头的算。 */
    far(x: number, z: number) { const id = cell(x, z); let best = Infinity; /* 隔着墙、隔着水的邻格不能照抄，四面都隔着才将就 */ let loose = Infinity; if (id >= 0) for (let a = -1; a < 2; a += 1) for (let b = -1; b < 2; b += 1) { const one = id + a * nz + b; if (!done[one]) continue; const long = Math.hypot(px[one] - x, pz[one] - z); const sum = far[one] + long; if (sum < loose) loose = sum; if (sum < best && clear(x, z, px[one], pz[one], 1) && dryWay(x, z, px[one], pz[one], long)) best = sum; } return Math.min(best < Infinity ? best : loose, edge + SIDE); },
  };
}
