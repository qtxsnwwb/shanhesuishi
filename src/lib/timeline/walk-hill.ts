/** 能登的山：按城市数据 walk.climbs 修出登山路、山顶的平地、山前的门和墙，再写明站在山顶四面看得见什么。
 *  坐标是城市地图的米，高度是街景里的米。人走在山坡上只看坡面高低，所以路要先在坡面里挖平，再铺一级一级的石阶。 */
import * as THREE from 'three';
import { isLive, zoneRing, type City, type Climb } from './city-model';
import { boxOf, place, type Chunk, type Paint } from './walk-parts';
import { inRing, SHRINK } from './walk-space';

type Ground = { x0: number; z0: number; cell: number; nx: number; nz: number; high: Float32Array };
type Spot = readonly [x: number, z: number, high: number];
const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

export const climbsOf = (city: City, step: number) => (city.walk?.climbs ?? []).filter((climb) => isLive(climb, step));
/** 一条路每隔半米一个点，拐弯处磨圆。 */
const walked = new WeakMap<object, Spot[]>();
export const along = (points: Climb['trails'][number]): Spot[] => {
  const old = walked.get(points); if (old) return old; let line: Spot[] = points.map(([x, y, h]) => [x / SHRINK, y / SHRINK, h]);
  for (let n = 0; n < 2; n += 1) line = [line[0], ...line.slice(0, -1).flatMap((a, i): Spot[] => { const b = line[i + 1]; const at = (t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; return [at(.25), at(.75)]; }), line[line.length - 1]];
  const out: Spot[] = []; let left = 0; line.slice(0, -1).forEach((a, i) => { const b = line[i + 1]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = left; for (; s < long; s += .5) out.push([a[0] + ((b[0] - a[0]) * s) / long, a[1] + ((b[1] - a[1]) * s) / long, a[2] + ((b[2] - a[2]) * s) / long]); left = s - long; }); out.push(line[line.length - 1]);
  walked.set(points, out); return out;
};
/** 离登山路多远。 */
export const trailGap = (climbs: Climb[], x: number, z: number) => { let best = Infinity; climbs.forEach((climb) => climb.trails.forEach((trail) => along(trail).forEach(([a, b]) => { best = Math.min(best, Math.hypot(a - x, b - z)); }))); return best; };

/** 堆出山峰，挖出山路。flat 是亭子的位置和底有多高，那一圈已经修平，不碰。room 是每一点离山脚多远。 */
export function carve(climbs: Climb[], ground: Ground, flat: Array<readonly [x: number, z: number, up: number]>, room: (id: number) => number) {
  const { x0, z0, cell, nx, high } = ground;
  climbs.forEach((climb) => {
    const paths = climb.trails.map(along); const half = climb.wide / 2 + .45 + cell / 2;
    high.forEach((was, id) => {
      const [x, z] = [x0 + (id % nx) * cell, z0 + Math.floor(id / nx) * cell]; if (flat.some(([a, b, up]) => Math.abs(was - up) < 1e-3 && Math.hypot(a - x, b - z) < 13)) return; let now = was;
      (climb.peaks ?? []).forEach(([px, py, up, r]) => { now = Math.max(now, Math.min(Math.max(0, room(id)) * 2.6, up - Math.max(0, Math.hypot(px / SHRINK - x, py / SHRINK - z) - r) * 1.7)); });
      let [gap, level] = [Infinity, 0]; paths.forEach((path) => path.forEach(([a, b, h]) => { const d = Math.hypot(a - x, b - z); if (d < gap) { gap = d; level = h; } }));
      const pull = ease(1 - (gap - half) / 3.4); high[id] = now + (level - now) * pull;
    });
  });
}

/** 没铺石头的山顶，踩平的那一圈半径几米。 */
const CROWN = 3.6;
/** 铺石阶：平缓处是一块接一块的石板，陡处一级一级往上，两边压一道牙子石。 */
export function steps(climb: Climb, slope: (x: number, z: number) => number, chunk: Chunk) {
  const skin: Paint = climb.stone ? 'stone' : 'earth';
  /* 土山顶是踩实的一圆块地：路走到边上就停，不再一块块土板在上头叠出锯齿。 */ const [tx, tz] = [climb.top.at[0] / SHRINK, climb.top.at[1] / SHRINK]; const flat = !climb.stone;
  if (flat) { const pad = new THREE.CylinderGeometry(CROWN, CROWN + .7, 1.2, 28, 1); const p = pad.attributes.position; for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + Math.sin(a * 3 + 1) * .035 + Math.sin(a * 5) * .025; if (Math.hypot(p.getX(i), p.getZ(i)) > .1) p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); } const uv = pad.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, p.getX(i) / 4.6, p.getZ(i) / 4.6); pad.computeVertexNormals(); chunk.weld(skin, pad, place(tx, slope(tx, tz) + .07 - .6, tz)); }
  climb.trails.forEach((trail) => { /* 陡的地方一级拆成几级，每级约一拃高，不然一步高过膝盖 */ const path = along(trail).flatMap(([x, z], i, all): Array<[number, number]> => { const next = all[i + 1]; if (!next) return [[x, z]]; const n = Math.max(1, Math.min(4, Math.round(Math.abs(slope(next[0], next[1]) - slope(x, z)) / .16))); return Array.from({ length: n }, (_, k) => [x + ((next[0] - x) * k) / n, z + ((next[1] - z) * k) / n]); }); path.slice(0, -1).forEach(([x, z], i) => {
    const [u, v] = path[i + 1]; const long = Math.hypot(u - x, v - z); if (long < .03) return; const [mx, mz, turn] = [(x + u) / 2, (z + v) / 2, Math.atan2(u - x, v - z)]; if (flat && Math.hypot(mx - tx, mz - tz) < CROWN - .5) return; const [sx, sz] = [Math.cos(turn) * climb.wide * .42, -Math.sin(turn) * climb.wide * .42]; const mid = slope(mx, mz); /* 石板盖住底下的草坡：两边高出来的也压住，最多抬一拃 */ const y = Math.min(mid + .16, Math.max(mid, slope(mx + sx, mz + sz), slope(mx - sx, mz - sz), slope(x, z), slope(u, v))) + .04;
    const tall = .5 + Math.abs(slope(u, v) - slope(x, z)) * 1.6; /* 陡处一级比一级高出不少，石头要够厚，不然两级之间露黑缝 */ chunk.weld(skin, boxOf(climb.wide, tall, long + .1, 4.6), place(mx, y - tall, mz, turn));
    for (const s of [1, -1]) chunk.weld(skin, boxOf(.2, tall + .1, long + .1, 2.2), place(mx + Math.cos(turn) * s * (climb.wide / 2 + .1), y - tall, mz - Math.sin(turn) * s * (climb.wide / 2 + .1), turn));
  }); });
}

/** 这棵树会不会挡住山顶往外看：树梢要低过眼睛往下看的那条线。 */
export const blocksView = (climbs: Climb[], x: number, z: number, crown: number) => climbs.some(({ top }) => { const far = Math.hypot(top.at[0] / SHRINK - x, top.at[1] / SHRINK - z); if (z > top.at[1] / SHRINK - 2 && Math.abs(x - top.at[0] / SHRINK) < 5 + (z - top.at[1] / SHRINK) * 1.1) return crown > top.high - 2 - far * .5; /* 正南一片只留矮的 */ if (z < top.at[1] / SHRINK - 14 && Math.abs(x - top.at[0] / SHRINK) < 5 + (top.at[1] / SHRINK - z) * .42) return crown > top.high - 2 - far * .5; /* 正北也留开，看得见山后的殿 */ return crown > top.high + 1.1 - far * .16; });
/** 山上多栽些树：松柏为主，避开路、亭子和山顶的视线。回来的是栽在哪、多大。 */
export function hillTrees(climb: Climb, climbs: Climb[], box: readonly number[], slope: (x: number, z: number) => number, open: (x: number, z: number) => boolean, chance: () => number) { const out: Array<[x: number, z: number, size: number]> = []; for (let i = 0; i < 900 && out.length < 190; i += 1) { const [x, z, size] = [box[0] + chance() * (box[2] - box[0]), box[1] + chance() * (box[3] - box[1]), .5 + chance() * .6]; const y = slope(x, z); if (y < .8 || !open(x, z) || trailGap([climb], x, z) < 2.4 || out.some(([a, b]) => Math.hypot(a - x, b - z) < 2.1) || blocksView(climbs, x, z, y + size * 10)) continue; out.push([x, z, size]); } return out; }
/** 山坡上的矮灌木和露头的石头，都矮，不挡视线。 */
export function scrub(climb: Climb, climbs: Climb[], box: readonly number[], slope: (x: number, z: number) => number, open: (x: number, z: number) => boolean, chance: () => number) { const out: Array<[x: number, z: number, size: number, name: string]> = []; for (let i = 0; i < 3400 && out.length < 520; i += 1) { const [x, z, k, w] = [box[0] + chance() * (box[2] - box[0]), box[1] + chance() * (box[3] - box[1]), chance(), chance()]; if (slope(x, z) < .8 || !open(x, z) || trailGap(climbs, x, z) < 1.5 || Math.hypot(climb.top.at[0] / SHRINK - x, climb.top.at[1] / SHRINK - z) < 6) continue; out.push([x, z, k < .3 ? .35 + w * .5 : .5 + w * .5, k < .3 ? 'rock3' : k < .65 ? 'bush1' : 'bush2']); } return out; }
/** 从天上往下量，这一处屋顶有多高：名字挂在它上头。 */
export function roofTop(hits: (x: number, y: number, z: number) => boolean, x: number, z: number) { let best = 0; for (let a = -3; a <= 3; a += 1.5) for (let b = -3; b <= 3; b += 1.5) for (let y = 60; y > best; y -= .5) if (hits(x + a, y, z + b)) { best = y; break; } return best; }
/** 站在山顶了没有：回来的是写在左下角的话。 */
export function onTop(city: City, step: number, x: number, z: number, y: number) { const top = climbsOf(city, step).map((climb) => climb.top).find((one) => y > one.high - 1.2 && Math.hypot(one.at[0] / SHRINK - x, one.at[1] / SHRINK - z) < one.reach); return top ? { name: top.name, kind: top.kind, text: top.text } : null; }

/** 正走在登山路上、山坡上：左下角写这座山，不写山脚附近的门。 */
export function onSlope(city: City, step: number, x: number, z: number, y: number) { if (y < 1.2) return null; const [rx, ry] = [x * SHRINK, z * SHRINK]; const zone = climbsOf(city, step).map((climb) => city.zones.find((item) => item.name === climb.zone && isLive(item, step))).find((item) => item && inRing(zoneRing(item), rx, ry)); return zone ? { name: zone.name, kind: '登山路', text: zone.text } : null; }

/** 站得越高看得越远：地面上是 near，离地 17 米以上看得见整座城（wide）。城楼、高塔、台基都照这个算。 */
export const sightAt = (y: number, near: number, wide: number) => near + Math.max(0, wide - near) * ease((y - 2.5) / 14.5);
/** 从这里到城的最远一角有多远。 */
export const cityReach = (city: City, step: number, x: number, z: number) => Math.max(0, ...city.walls.filter((wall) => isLive(wall, step) && !wall.old).flatMap((wall) => wall.points.map(([a, b]) => Math.hypot(a / SHRINK - x, b / SHRINK - z))));
