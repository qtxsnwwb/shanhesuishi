/** 名胜的落脚点再过一遍：人别贴着树干、柱子、栏杆、墙站，别站进庄稼里；人物身后几米的镜头别扎进树里，镜头前头别叫近处的东西挡住；桥要站在岸边侧着看。原来的地方不差就不动。
 *  镜头怎么放和 city-walk.ts 里跟在人身后的那一套一样，按镜头的位置算，不按人算。单测 walk-spots.test.ts 用同一套查每座城每一步。 */
import type { Point } from './city-model';
import type { Crown } from './walk-forest';
import type { Acre } from './walk-props';
import { inRing, type Block } from './walk-space';
import type { WalkWorld } from './walk-world';

type Look = Pick<WalkWorld, 'blocks' | 'height' | 'wet' | 'bridges'> & Partial<Pick<WalkWorld, 'plank' | 'trees' | 'acres' | 'paths'>>;
export type Spot = { stand: Point; face: Point; /** 要看的东西多高。 */ high?: number; /** 抬头几度，写死的。 */ tip?: number; /** 站在台面上，脚有多高。 */ up?: number };
const EYE = 1.6; const CROWN = 1.75; const BACK = 5.6;
/** 到一处名胜，镜头往下压多少（弧度，负的是抬头）：高的抬头看。off 是离它多远。 */
export const tiltOf = (high: number, tip: number | undefined, off: number, plain = .1) => Math.max(-.32, plain - (tip === undefined ? (off > 4 && high > 9 ? Math.max(0, Math.atan2(high * .5 - 3, off) * .7) : 0) : (tip * Math.PI) / 180));
/** 树干、柱子、旗杆这类细高的东西。 */
export const polesOf = (world: Look): Point[] => { const list: Point[] = []; for (const one of world.blocks.all()) if (one.hw < .6 && one.hd < .6 && one.top > 2.4 && one.low < 1.5) list.push([one.x, one.z]); return list; };
/** 平着看出去，多远才碰到东西。 */
const open = (world: Look, [x, z]: Point, way: number, most: number, feet = world.height(x, z)) => { const y = feet + EYE; let d = 1; while (d < most && !world.blocks.hits(x + Math.sin(way) * d, y, z + Math.cos(way) * d, .1)) d += .75; return Math.min(d, most); };

/** 跟在人身后的镜头在哪，离人多远：碰到墙、桥板就往前收，头顶有檐就放低。 */
export function lensAt(world: Look, [x, z]: Point, way: number, tilt: number, feet = world.height(x, z)): { x: number; y: number; z: number; reach: number } {
  const [s, c] = [Math.sin(way), Math.cos(way)]; const at = (a: number, r: number) => [x - s * Math.cos(a) * r, feet + CROWN + Math.sin(a) * r, z - c * Math.cos(a) * r] as const;
  const probe = (a: number) => { for (let r = .6; r <= BACK; r += .25) { const p = at(a, r); if (world.blocks.hits(...p) || world.plank?.(...p)) return Math.max(.9, r - .4); } return BACK; };
  let a = tilt; let reach = probe(a); if (reach < 2.4) for (const low of [.35, .7, 1]) if (tilt - low > -.75) { const now = probe(tilt - low); if (now >= 2.4) { a = tilt - low; reach = now; break; } }
  const [lx, ly, lz] = at(a, reach); return { x: lx, y: Math.max(world.height(lx, lz) + .35, ly), z: lz, reach };
}
/** 这块近处有哪些树、杆子、庄稼：挑一回，换着地方试的时候不用每次翻整座城。 */
export type Near = { poles: Point[]; trees: Crown[]; acres: Acre[] };
export const nearby = (world: Look, poles: Point[], [x, z]: Point, r = 26): Near => { const trees = (world.trees ?? []).filter((one) => Math.abs(one.x - x) < r + 4 && Math.abs(one.z - z) < r + 4); return { poles: [...poles.filter(([px, pz]) => Math.abs(px - x) < r && Math.abs(pz - z) < r), .../* 有的树不挡路，树干照样挡眼 */ trees.filter(({ low, high }) => high - low > 1.2 && high > 3).map((one): Point => [one.x, one.z])], trees, acres: (world.acres ?? []).filter((one) => Math.abs(one.x - x) < r + 5 && Math.abs(one.z - z) < r + 5) }; };
const inAcre = (list: Acre[], x: number, z: number, pad = .25) => list.some((one) => { const [dx, dz] = [x - one.x, z - one.z]; return Math.abs(dx * one.cos - dz * one.sin) < one.hw + pad && Math.abs(dx * one.sin + dz * one.cos) < one.hd + pad; });
/** 一条视线多远扎进树冠；没碰到是无穷。树冠当成一个扁圆球，边上稀，收小一点。 */
const intoCrown = ({ x, z, wide, low, high }: Crown, [ox, oy, oz]: readonly number[], [dx, dy, dz]: readonly number[]) => {
  const w = wide * .82; const h = Math.max(.2, ((high - low) / 2) * .9); const [a, b, c] = [(ox - x) / w, (oy - (high + low) / 2) / h, (oz - z) / w]; const [p, q, r] = [dx / w, dy / h, dz / w]; const inside = a * a + b * b + c * c - 1; if (inside < 0) return 0; const half = a * p + b * q + c * r; if (half >= 0) return Infinity; const size = p * p + q * q + r * r; const root = half * half - size * inside; return root < 0 ? Infinity : (-half - Math.sqrt(root)) / size;
};
const SIDES = [-.3, -.15, 0, .15, .3]; const UPS = [0, .09, .19];

/** 站在这儿有哪几样不好，各有多重；空的最好。 */
export function faults(world: Look, near: Near, { stand, face, high = 6, tip, up }: Spot): Array<{ what: string; bad: number }> {
  const [x, z] = stand; const list: Array<{ what: string; bad: number }> = []; const add = (what: string, bad: number) => { if (bad > .01) list.push({ what, bad }); };
  const feet = up ?? world.height(x, z); const roomy = (r: number) => { if (up === undefined) return world.blocks.free(x, z, r); const [a, b] = world.blocks.push(x, z, r, up); return Math.hypot(a - x, b - z) < 1e-6; };
  if (up === undefined && world.wet(x, z)) add('站在水里', 3); if (!roomy(.55)) add('扎在或紧贴着墙、柱、树、栏杆', 2); else if (!roomy(.9)) add('紧贴着墙、柱、树、栏杆', 1); if (inAcre(near.acres, x, z)) add('站在庄稼里', 1.5);
  const far = Math.hypot(face[0] - x, face[1] - z); const way = far > .5 ? Math.atan2(face[0] - x, face[1] - z) : 0; const lens = lensAt(world, stand, way, tiltOf(high, tip, far), feet); const [s, c] = [Math.sin(way), Math.cos(way)];
  add('身后太挤，镜头贴在背上', Math.max(0, 3.4 - lens.reach) * .32); /* 镜头在庄稼地里，或庄稼夹在镜头和人中间：满眼都是大片的叶子 */ if ([0, .35, .7].some((t) => inAcre(near.acres, lens.x + (x - lens.x) * t, lens.z + (z - lens.z) * t, .5))) add('镜头扎在庄稼里', .8);
  // 迎面撞墙；进城时正对着墙，人就不朝着它了
  const want = Math.min(9, Math.max(3, far - 2)); add('迎面就是墙', [-.22, 0, .22].reduce((sum, a) => sum + Math.max(0, 1 - open(world, stand, way + a, want, feet) / want), 0) * .7);
  // 镜头和人之间隔着一丛灌木、一把柳条，人就看不见了
  { const y = feet + 1; const long = Math.hypot(x - lens.x, y - lens.y, z - lens.z) || 1; const ray = [(x - lens.x) / long, (y - lens.y) / long, (z - lens.z) / long] as const; if (near.trees.some((tree) => intoCrown(tree, [lens.x, lens.y, lens.z], ray) < long - .3)) add('人被枝叶挡住', .9); if (near.trees.some((tree) => Math.hypot(tree.x - x, tree.z - z) < .7)) add('贴着树干', 1); }
  // 细高的东西正好挡在当中：树干、柱子
  let post = 0; for (const [px, pz] of near.poles) { const [dx, dz] = [px - lens.x, pz - lens.z]; const ahead = dx * s + dz * c; if (ahead < -.4 || ahead > Math.min(lens.reach + 9, far + lens.reach - 1.5)) continue; const side = Math.abs(dx * c - dz * s); if (side < .5 + ahead * .09) post = Math.max(post, 1.25 - ahead * .045); } add('树干、柱子挡在正中', post);
  // 镜头前头，近处的枝叶、墙、屋檐挡住几成
  const eye = [lens.x, lens.y, lens.z] as const; const limit = Math.min(16, (far + lens.reach) * .5); let [leaves, walls, all] = [0, 0, 0];
  for (const a of SIDES) for (const up of UPS) {
    const weight = Math.abs(a) < .2 ? 2 : 1; all += weight; const ray = [Math.sin(way + a) * Math.cos(up), Math.sin(up), Math.cos(way + a) * Math.cos(up)] as const; const lost = near.trees.reduce((least, tree) => Math.min(least, intoCrown(tree, eye, ray)), Infinity);
    let hit = Infinity; for (let r = .7; r < limit; r += .7) if (world.blocks.hits(eye[0] + ray[0] * r, eye[1] + ray[1] * r, eye[2] + ray[2] * r, .05)) { hit = r; break; } if (hit < Infinity) walls += weight; else if (lost < limit) leaves += weight;
  }
  add('枝叶挡在镜头前', (leaves / all) * 2.4); add('近处的墙、屋檐挡在镜头前', (walls / all) * 2.4); return list;
}
/** 几样加起来；七成以上算不行。 */
export const troubles = (world: Look, near: Near, spot: Spot) => faults(world, near, spot).reduce((sum, { bad }) => sum + bad, 0);
export const POOR = .7;
/** 起点这类要站在路上的：脚下是踩秃的地，不是草地庄稼。 */
export const onPath = (world: Look, [x, z]: Point) => !inAcre(world.acres ?? [], x, z) && (world.paths ?? []).some((ring) => inRing(ring, x, z));

/** 离得最近的一处路面，站得开、左右两米也都是路；没有是空。 */
export const roadNear = (world: Look, [x, z]: Point): Point | null => { for (let r = 1; r < 90; r += 1) for (let i = 0; i < 24; i += 1) { const p: Point = [Math.round(x + Math.sin((i * Math.PI) / 12) * r), Math.round(z + Math.cos((i * Math.PI) / 12) * r)]; if (onPath(world, p) && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => onPath(world, [p[0] + Math.sin(k * .7854) * 2, p[1] + Math.cos(k * .7854) * 2])) && world.blocks.free(...p, 1.4) && !world.wet(...p)) return p; } return null; };

/** 换一处：在原来的地方周围找，看的还是那样东西。 */
export const better = (world: Look, poles: Point[], spot: Spot, inside: (x: number, z: number) => boolean): Spot => { const work = betterBit(world, poles, spot, inside); for (;;) { const got = work.next(); if (got.done) return got.value; } };
/** 同上，试完一圈停一下：三百多个站位一口气试完要一百来毫秒，进了城再算会顿一下。 */
export function* betterBit(world: Look, poles: Point[], spot: Spot, inside: (x: number, z: number) => boolean): Generator<void, Spot> {
  const around = nearby(world, poles, spot.stand, 44); const now = troubles(world, around, spot); if (now < POOR || spot.up !== undefined) return spot; let best = spot; let top = now - .3; const was = Math.hypot(spot.face[0] - spot.stand[0], spot.face[1] - spot.stand[1]); const floor = world.height(...spot.stand);
  for (let r = 1.5; r < 26 && top > .25 + r * .03; r += 1.5) { yield; for (let i = 0; i < 20; i += 1) {
    const a = (i * Math.PI) / 10; const stand: Point = [spot.stand[0] + Math.sin(a) * r, spot.stand[1] + Math.cos(a) * r]; const far = Math.hypot(spot.face[0] - stand[0], spot.face[1] - stand[1]); if (far < Math.min(was, 6) * .8 || !inside(...stand) || !world.blocks.free(...stand, 1) || world.wet(...stand) || Math.abs(world.height(...stand) - floor) > 1.2) continue;
    const bad = troubles(world, around, { ...spot, stand }) + r * .03; if (bad < top) { top = bad; best = { ...spot, stand }; }
  } }
  return best;
}

/** 桥：站到岸上，斜着看见桥身和桥下；四个角里挑最敞亮的，离起点近的优先。 */
export function besideBridge(world: Look, poles: Point[], name: string, start: Point): Spot | null {
  const bridge = world.bridges.find((one) => one.name === name); if (!bridge) return null; const [c, s] = [Math.cos(bridge.turn), Math.sin(bridge.turn)]; const face: Point = [bridge.x, bridge.z]; let best: Spot | null = null; let top = 1.6; const around = nearby(world, poles, face, bridge.length / 2 + 44);
  for (const e of [1, -1]) for (const f of [1, -1]) for (const out of [6, 8, 10, 12]) for (const back of [-1.6, .4, 2.4, 5]) {
    const [l, m] = [e * (bridge.length / 2 + back), f * (bridge.wide / 2 + out)]; const stand: Point = [bridge.x + c * l + s * m, bridge.z - s * l + c * m]; if (!world.blocks.free(...stand, .8) || world.wet(...stand)) continue;
    // 眼前到桥这一段要看得见水
    const mid: Point = [stand[0] + (face[0] - stand[0]) * .5, stand[1] + (face[1] - stand[1]) * .5]; const bad = troubles(world, around, { stand, face }) + (world.wet(...mid) ? 0 : .5) + Math.abs(out - 9) * .04 + Math.abs(back) * .06 + Math.hypot(stand[0] - start[0], stand[1] - start[1]) * .002;
    if (bad < top) { top = bad; best = { stand, face }; }
  }
  return best;
}

/** 殿堂立在正中的那块地：正中那座房子有多大（半径），没有就是空。 */
export const hallAt = (world: Look, [x, z]: Point, /** 宫殿的石台不到三米，也算。 */ palace = false) => { let best = 0; for (const one of world.blocks.all()) { if (one.low > 3 || (one.top < 3 && !(palace && one.top > .5 && Math.min(one.hw, one.hd) > 4))) continue; const [dx, dz] = [x - one.x, z - one.z]; const [l, m] = [Math.abs(dx * one.cos - dz * one.sin), Math.abs(dx * one.sin + dz * one.cos)]; if (l < one.hw + 1 && m < one.hd + 1) best = Math.max(best, Math.min(one.hw, one.hd)); } return best; };

/** 要看的这一点落在哪座殿里（台基最大的那座）；不是殿就是空。 */
export const facadeAt = (world: Look, [x, z]: Point): Block | null => { let best: Block | null = null; for (const one of world.blocks.all()) { if (!one.hall) continue; const [dx, dz] = [x - one.x, z - one.z]; if (Math.abs(dx * one.cos - dz * one.sin) < one.hw + 1 && Math.abs(dx * one.sin + dz * one.cos) < one.hd + 1 && (!best || one.hw * one.hd > best.hw * best.hd)) best = one; } return best; };
/** 人是不是站在殿的正面那一边。 */
export const ahead = (hall: Block | null, x: number, z: number) => !hall || (x - hall.x) * hall.sin + (z - hall.z) * hall.cos > hall.hd;
