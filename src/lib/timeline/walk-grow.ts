/** 分块搭城：进城时布局、碰撞、门、路一次算好，看得见的房屋、花木、摆设按格子排成一队，从人身边往外一块块搭。
 *  人不走也一直在后台搭，直到全城搭完；人走动、跳到别处、登高时只改先后。
 *  每一块里摆什么在排队之前就定下来了，所以先搭后搭都长一个样。 */
import type * as THREE from 'three';
import type { Fade } from './walk-lean';

/** 搭好的一块。held：画法还没编译好，先不露面，免得卡住画面。 */
export type Part = { group: THREE.Group; ball: THREE.Sphere; reach: number; fades: Fade[]; held?: boolean };
/** x、z、r 是大致占哪一片；big 是老远就看得见的墙、殿、屋顶。 */
export type Job = { x: number; z: number; r: number; big: boolean; make: () => Part | void; /** 把搭好的拆掉、显存还回去，回头能照样再搭。没有的就一直留着。 */ drop?: (part: Part) => void };
/** 从 (x, z) 往外搭。within：只搭这么近的（大件看 far）；ms：这一回最多花多久，至少搭一块；way 是往哪边走，朝着的先搭。
 *  返回搭出来的几块，gap 是最近的一块离人多远。 */
/** 拆掉离 (x, z) 超过 beyond 的，回来时再搭。手机上显存小才用，返回拆了几块。 */
export type Shed = (x: number, z: number, beyond: number) => number;
export type Grow = (x: number, z: number, how: { ms: number; way?: number | null; within?: number; far?: number }) => { made: Part[]; gap: number };

/** 走出多远就重排一回：约半格。 */
const STRIDE = 32;
export function makeQueue(/** 记着搭好的，好往回拆。 */ frugal = false) {
  const built: Array<{ job: Job; part: Part }> = [];
  let list: Array<Job & { gap: number; rank: number }> = []; let sorted = { x: 1e9, z: 1e9, way: 9 };
  /** 排在后头的先搭，省得从前头一个个抽走。 */
  const sort = (x: number, z: number, way: number | null) => {
    for (const one of list) { const [dx, dz] = [one.x - x, one.z - z]; const d = Math.hypot(dx, dz); one.gap = Math.max(0, d - one.r); const toward = way === null || d < 1 ? 0 : (dx * Math.sin(way) + dz * Math.cos(way)) / d; one.rank = one.gap * (one.big ? .3 : 1) * (1 - .4 * toward); }
    list.sort((a, b) => b.rank - a.rank); sorted = { x, z, way: way ?? 9 };
  };
  const grow: Grow = (x, z, { ms, way = null, within = 1e9, far = within }) => {
    const made: Part[] = []; let gap = 1e9; if (!list.length) return { made, gap }; const until = performance.now() + ms;
    if (Math.hypot(x - sorted.x, z - sorted.z) > STRIDE || (way !== null && (sorted.way === 9 || Math.cos(way - sorted.way) < .7))) sort(x, z, way);
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const one = list[i]; if (one.gap > (one.big ? far : within)) { if (within > 1e8) break; continue; }
      list.splice(i, 1); const part = one.make(); if (part && frugal && one.drop) built.push({ job: one, part }); if (part) { made.push(part); gap = Math.min(gap, one.gap); } if (performance.now() > until) break;
    }
    return { made, gap };
  };
  const add = (job: Job) => { list.push({ ...job, gap: 0, rank: 0 }); sorted.x = 1e9; };
  const shed: Shed = (x, z, beyond) => { let n = 0; for (let i = built.length - 1; i >= 0; i -= 1) { const { job, part } = built[i]; if (Math.hypot(job.x - x, job.z - z) - job.r < beyond) continue; built.splice(i, 1); job.drop!(part); add(job); n += 1; } return n; };
  return { add, shed, grow, rest: () => list.length, stop: () => { list = []; } };
}
