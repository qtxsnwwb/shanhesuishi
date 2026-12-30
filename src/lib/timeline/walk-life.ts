/** 城里会动的东西：行人、挑夫、守门的兵、河里的船，还有入夜的灯笼。人走的路由碰撞数据现找，不会穿墙。
 *  人和船都是示意，不对应史书里哪个人。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { waterAt, type Dress, type Point } from './city-model';
import { bare, hue, makePerson, massed, seeded } from './walk-parts';
import type { WalkWorld } from './walk-world';
import { goodsOn } from './walk-goods';
import { hasProps, laidOut, luckAt, pieces } from './walk-props';
import { makeCrowd, type Cast, type Folk } from './walk-people';
import type { Foot } from './walk-shade';
import { isClosed, mayEnter, whoIn, type Area, type Court } from './walk-precinct';
import type { QingRole } from './walk-people-qing';
import { calledOf, type QingFolk } from './walk-qing-folk';

type Kind = Folk;
/** 平民多穿素色、褐色、青蓝；守门的一色。 */
const ROBES: Record<Exclude<Kind, Court>, number[]> = {
  man: [0x8d7350, 0x6b6658, 0x5f7079, 0xa08a62, 0x7c5a44, 0x55604c, 0xb3a68a],
  woman: [0xa8584a, 0x7f8f6a, 0xb98a4c, 0x6d7f92, 0xc3a58c, 0x8a5a6a],
  porter: [0x9a8258, 0x75694f, 0x86745a], guard: [0x4b3a34], farmer: [0x8a7a58, 0x6f7a6a, 0x7a6a50, 0x9a8c6c], monk: [0xa8742f, 0x8c6a3c, 0x6f6a5e], elder: [0x7d7766, 0x6e5f4c, 0x8a8f86],
};
/** 宫里人：百官按品级分色（唐宋紫、绯、绿、青，明绯、青、绿，汉魏多穿黑和深红）；唐朝内侍多穿黄衣。同一朝的宫女穿一样的。 */
type Shades = Record<Dress, number[]>;
const COURT_ROBES: Record<Court, Shades> = {
  official: { han: [0x2f2a28, 0x6b2a26, 0x2f2a28], jin: [0x2f2a28, 0x6b2a26, 0x4a5a52], tang: [0x5a3460, 0x9a3a2a, 0x4a6a44, 0x3f6478], song: [0x5a3460, 0x9a3a2a, 0x4a6a44], yuan: [0x4f3560, 0x8c3a2c, 0x4a6a44], ming: [0x9c2f26, 0x33507a, 0x3f6a48], qing: [0x2a3450] },
  eunuch: { han: [0x5a4a3a, 0x3f3a36], jin: [0x4f5a50, 0x3f3a36], tang: [0xb58f3f, 0xa9853c, 0x5f7050], song: [0x6a5a78, 0x5c6a58], yuan: [0x5c6a58, 0x6a4a3a], ming: [0x34507a, 0x7c2f2a, 0x34507a], qing: [0x3f5674, 0x5a6470] },
  maid: { han: [0x9a5a48], jin: [0x8f8a5c], tang: [0x7f9c74], song: [0xb98f8a], yuan: [0x8f7a9a], ming: [0x7a94a8], qing: [0x5f8a78] },
  consort: { han: [0x7a2f3a, 0x5a4a78], jin: [0x7a2f3a, 0x3f6a62], tang: [0xc4682f, 0x4f7a5a, 0x7a4a80], song: [0xb0525a, 0x4a7a7a, 0x7a5a8a], yuan: [0x9c2f2a, 0x2f5a78], ming: [0x9c2f34, 0x2f5a70, 0x6a3f78], qing: [0xc9922c, 0xa8485a, 0x4a6f94] },
  warden: { han: [0x7a2a22], jin: [0x7a2a22], tang: [0x8a2f22], song: [0x2f4a68], yuan: [0x2f4a68], ming: [0x9a2a20], qing: [0x2a3450] }, student: { han: [0x4f6f78], jin: [0x4f6f78], tang: [0xb8b4a4], song: [0xc2bdae], yuan: [0xa8a898], ming: [0x5a7f98], qing: [0x5d7488] },
};
const robesOf = (kind: Kind, dress: Dress) => (kind in COURT_ROBES ? COURT_ROBES[kind as Court][dress] : ROBES[kind as Exclude<Kind, Court>]);
/** 没有 Blender 模型时，方块人照谁的样子画。 */
const PLAIN: Partial<Record<Kind, Kind>> = { warden: 'guard', maid: 'woman', consort: 'woman', farmer: 'man' };
const PACE: Partial<Record<Kind, number>> = { porter: 1.5, elder: .7, consort: .62, official: .95, warden: 1.05, eunuch: 1.1, maid: .95 };
/** 后头跟几个人：巡逻的侍卫四人一队，妃嫔带着宫女、内侍。 */
const TRAIN: Partial<Record<Kind, (luck: number) => Kind[]>> = {
  monk: (luck) => (luck < .4 ? ['monk', 'monk'] : luck < .55 ? ['monk'] : []),
  warden: (luck) => (luck < .7 ? ['warden', 'warden', 'warden'] : []), consort: (luck) => (luck < .5 ? ['maid', 'maid', 'eunuch'] : ['maid', 'maid', 'maid', 'eunuch']), maid: (luck) => (luck < .3 ? ['maid', 'maid', 'maid'] : luck < .55 ? ['maid'] : []), eunuch: (luck) => (luck < .25 ? ['eunuch'] : []), official: (luck) => (luck < .2 ? ['official'] : []),
};
const SKIN = 0xe0b48c;
const colored = (geometry: THREE.BufferGeometry, hex: number, swing = 0, pivot = 0) => {
  const g = bare(geometry); g.deleteAttribute('uv'); const count = g.attributes.position.count; const c = new THREE.Color(hex);
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3));
  g.setAttribute('swing', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [swing, pivot]).flat(), 2));
  return g;
};
/** 一种人拆成两块：袍子（每人一个颜色）和其余（肤色、头发、鞋、担子）。 */
function shapeOf(real: Kind, dress: Dress) { const kind = PLAIN[real] ?? real;
  const model = makePerson(dress, .5); model.group.updateMatrixWorld(true); const robe: THREE.BufferGeometry[] = []; const rest: THREE.BufferGeometry[] = [];
  model.body.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return; const color = (part.material as THREE.MeshStandardMaterial).color.getHex(); let up: THREE.Object3D | null = part; while (up && up.userData.swing === undefined) up = up.parent;
    const [swing, pivot] = up ? [up.userData.swing as number, up.position.y] : [0, 0]; const g = part.geometry.clone().applyMatrix4(part.matrixWorld);
    // 女子不戴冠帽，梳髻，裙子拖到脚面。
    if (kind === 'woman' && part.parent?.position.y === 1.6 && g.boundingBox === null) { g.computeBoundingBox(); if (g.boundingBox!.min.y > 1.63) return; }
    // 僧人光头；老人头发花白，帽子照戴。
    const skull = part.parent?.position.y === 1.6; if (kind === 'monk' && skull && color !== SKIN) return;
    if (kind === 'elder' && skull && (part.geometry as THREE.SphereGeometry).parameters?.radius === .124) { rest.push(colored(g, 0xb9b4aa, swing, pivot)); return; }
    if (part.material === model.robe) robe.push(colored(g, 0xffffff, swing, pivot)); else rest.push(colored(g, color, swing, pivot));
  });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  if (kind === 'woman') {
    robe.push(colored(new THREE.CylinderGeometry(.2, .36, .98, 10, 1, true).scale(1, 1, .8).translate(0, .52, 0), 0xffffff));
    rest.push(colored(new THREE.SphereGeometry(.12, 9, 7).translate(0, 1.66, -.02), 0x231d1a), colored(new THREE.SphereGeometry(.065, 7, 6).translate(0, 1.81, -.03), 0x231d1a), colored(new THREE.TorusGeometry(.232, .03, 3, 10).rotateX(Math.PI / 2).scale(1, 1, .76).translate(0, 1.08, 0), 0xe6d9ba));
  }
  if (kind === 'porter') { // 一根扁担两个筐
    rest.push(colored(box(.06, .05, 2.1, .2, 1.45, 0), 0x6b4d2e));
    for (const s of [1, -1]) { rest.push(colored(new THREE.CylinderGeometry(.26, .2, .32, 9).translate(.2, .5, s * .98), 0xa07d47), colored(new THREE.SphereGeometry(.2, 7, 5).scale(1.1, .6, 1.1).translate(.2, .67, s * .98), s > 0 ? 0x6f8a45 : 0xc98a3c)); for (const e of [.16, -.16]) rest.push(colored(box(.015, .82, .015, .2 + e, 1.05, s * .98), 0x4d3a26)); }
  }
  if (kind === 'monk') rest.push(colored(new THREE.TorusGeometry(.17, .017, 4, 18).rotateX(-.95).translate(0, 1.385, .1), 0x4a3020)); // 一串念珠
  if (kind === 'elder') rest.push(colored(new THREE.ConeGeometry(.055, .2, 6).rotateX(Math.PI).translate(0, 1.44, .115), 0xcdc8bd), colored(new THREE.CylinderGeometry(.018, .024, 1.25, 6).translate(.36, .625, .16), 0x6b4d2e)); // 胡子和拐杖
  if (kind === 'guard') { rest.push(colored(box(.045, 2.5, .045, .36, 1.25, .12), 0x5b3b28), colored(new THREE.ConeGeometry(.06, .3, 5).translate(.36, 2.62, .12), 0xb9bcc0), colored(new THREE.CylinderGeometry(.262, .245, .5, 9).scale(1, 1, .8).translate(0, 1.18, 0), 0x6d5a45)); }
  model.dispose();
  return { robe: mergeGeometries(robe)!, rest: mergeGeometries(rest)! };
}
/** 手脚摆动放在显卡里算：每人一个步子的相位和幅度。 */
function gaitMaterial(tinted: boolean) {
  const material = new THREE.MeshStandardMaterial({ roughness: .9, vertexColors: !tinted });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 swing;\nattribute vec2 gait;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat lean = sin(gait.x) * gait.y * .42 * swing.x; transformed.z += (swing.y - position.y) * lean; transformed.y += abs(cos(gait.x)) * .035 * gait.y + abs(lean) * max(0.0, swing.y - position.y) * .12;');
  };
  return material;
}

/** 船：船身两头翘，中间一个席篷。 */
function boatShapes() {
  const hull = new THREE.CylinderGeometry(.85, .5, .62, 14, 1).scale(3.1, 1, .92); const at = hull.attributes.position;
  for (let i = 0; i < at.count; i += 1) { const x = at.getX(i); if (at.getY(i) > 0) at.setY(i, at.getY(i) + (Math.abs(x) / 2.6) ** 3 * .42); else at.setX(i, x * .82); }
  hull.computeVertexNormals();
  const deck = new THREE.CylinderGeometry(.8, .8, .04, 14).scale(3, 1, .88).translate(0, .26, 0); const cover = new THREE.CylinderGeometry(.72, .72, 2.3, 10, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).scale(1, 1.05, .9); cover.computeBoundingBox(); if (cover.boundingBox!.max.y < .1) cover.scale(1, -1, 1); cover.translate(-.2, .26, 0);
  const pole = new THREE.CylinderGeometry(.035, .045, 3.6, 5).rotateX(.5).translate(-1.9, 1.3, .5);
  return mergeGeometries([colored(hull, 0x6b4a2e), colored(deck, 0x8f6c44), colored(cover, 0xa58a55), colored(pole, 0x7a5a36)].map((g) => { g.deleteAttribute('swing'); return g; }))!;
}

/** 站着的缘由：看货、说话、歇脚、上香、锄地、看车。 */
export type Why = 'buy' | 'talk' | 'rest' | 'pray' | 'work' | 'cart'; const DOING: Partial<Record<Why, number>> = { buy: 1, talk: 2, work: 3 };
type Walker = { /** 影子已经画进影子图，不用软影。 */ real?: boolean; kind: Kind; x: number; z: number; way: number; speed: number; phase: number; pause: number; look: number; color: number; size: number; fixed: boolean; y: number; /** 迈多大的步子，停和走之间慢慢过渡。 */ go: number; /** 为什么站着：没有缘由就不站。 */ why?: Why; /** 跟着谁走、排第几。 */ lead?: Walker; rank?: number; /** 要去哪家铺子跟前，到了脸朝哪。 */ goal?: { x: number; z: number; way: number }; /** 在这儿算什么人：守店的、香客、买东西的；不写就按样子算。 */ as?: 'shop' | 'pilgrim' | 'buyer'; /** 领头的走过的路，每半米记一处。 */ trail?: Point[]; moving?: boolean; /** 清朝那一步：穿哪套衣服，搭话时报什么身份。 */ role?: QingRole; called?: string };
type Boat = { x: number; z: number; turn: number; phase: number; size: number; /** 新零件里的哪一种船。 */ model?: 'skiff' | 'ferry' | 'barge'; path?: { line: Point[]; from: number; to: number; at: number; way: 1 | -1 } };
export type Met = { kind: Kind; /** 是哪一个人：同一个人走开再回来还是他。 */ who: object; as: Kind | 'shop' | 'pilgrim' | 'buyer'; x: number; z: number; y: number; /** 停下来，转过脸说一会儿话。 */ stay: (me: { x: number; z: number }) => void };
export type Life = { group: THREE.Group; /** 算影子用：每个人的脚在哪、近处的人在影子图里的替身、夜里照着地的几盏灯。 */ feet: () => Foot[]; casters: THREE.Group | null; bulbs: () => Array<[number, number, number]>; /** 街上有谁、站在哪、脸朝哪（测试用）。 */ folks: () => Array<{ kind: Kind; x: number; z: number; way: number; as?: string; led: boolean; /** 站着的缘由；走着的是 null，不挪窝的（看店、守门）是 'post'。 */ why: Why | 'post' | null | undefined }>; /** 面前三米以内的人。 */ meet: (x: number, z: number, face: number, foot: number) => Met | null; /** 游到船边会被船身挡开：返回该站的地方。 */ fend: (x: number, z: number) => [number, number]; /** 所有的船，水痕用。 */ boats: () => Array<{ x: number; z: number; turn: number; size: number; path?: { way: number } }>; /** 镜头是不是撞进了船里。 */ hull: (x: number, y: number, z: number) => boolean; /** 身边二十来米有几个人，声音用。 */ crowd: () => number; update: (dt: number, now: number, me: { x: number; z: number }, busy: number) => void; /** 镜头转开了：只把看得见的人重排一遍，不往前走时间。 */ turned: (me: { x: number; z: number }) => void; /** 点灯：gates 城门的，homes 店铺人家的。 */ night: (gates: boolean, homes: boolean) => void; dispose: () => void };

/** 这块地能不能走人（stay：能不能停下来站着）。河岸的斜坡、水边的木桩外头都不行；不写就是照水和墙来。 */
export type Footing = (x: number, z: number, stay: boolean) => boolean;
/** 落脚点周围、身后镜头那一带，头一眼不站人：米。 */
export const CLEAR = 3.2; const EYE = 5.6;

export function makeLife(world: WalkWorld & { footing?: Footing }, dress: Dress, most: number, still: boolean, also: Kind[] = [], /** Blender 做的人；没下载成就用原来的方块人。 */ people: Cast | null = null, /** 清代北京：谁是什么身份、哪儿固定站着人。 */ qing: QingFolk | null = null): Life {
  const KINDS: Kind[] = ['man', 'woman', 'porter', 'guard', ...also];
  const group = new THREE.Group(); const random = seeded(3511); const { blocks } = world; const own: Array<{ dispose: () => void }> = [];
  const [robeMat, restMat, boatMat] = [gaitMaterial(true), gaitMaterial(false), new THREE.MeshStandardMaterial({ roughness: .9, vertexColors: true, side: THREE.DoubleSide })]; own.push(robeMat, restMat, boatMat);
  const folk = people && KINDS.every((kind) => people.folk[kind]) ? makeCrowd(people, most) : null; if (folk) { folk.group.name = 'folk'; group.add(folk.group); own.push(folk); }
  const cast = folk ? null : Object.fromEntries(KINDS.map((kind) => {
    const { robe, rest } = shapeOf(kind, dress); const gait = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2); gait.setUsage(THREE.DynamicDrawUsage); robe.setAttribute('gait', gait); rest.setAttribute('gait', gait);
    const pair: THREE.InstancedMesh[] = [new THREE.InstancedMesh(robe, robeMat, most), new THREE.InstancedMesh(rest, restMat, most)]; pair.forEach((mesh) => { mesh.count = 0; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh); own.push(mesh, mesh.geometry); });
    return [kind, { gait, pair }];
  })) as unknown as Record<Kind, { gait: THREE.InstancedBufferAttribute; pair: THREE.InstancedMesh[] }>;

  // ---- 人 ----
  const walkers: Walker[] = []; const DIRS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
  /** 地上摆的木桶、货担、摊子：人站着、走着都让开。 */
  const goods = goodsOn(laidOut(), (name) => [...(pieces(name, true).length ? pieces(name, true) : pieces(name))].map(({ shape }) => shape), world.height); const GIRTH = .26;
  /** 石台的边上不站人：多层石台一圈一圈的窄沿，站上去像悬在栏板外头。 */
  const rim = (x: number, z: number) => { if (!world.terraces?.length) return false; const y = world.height(x, z); return y > .3 && [[.6, 0], [-.6, 0], [0, .6], [0, -.6]].some(([a, b]) => y - world.height(x + a, z + b) > .9); };
  const open = (x: number, z: number, r = .5) => blocks.free(x, z, r) && !world.wet(x, z) && !rim(x, z) && (world.footing?.(x, z, false) ?? true) && goods.free(x, z, Math.min(r, GIRTH));
  /** 玩家刚落脚的地方，和身后镜头架着的地方：站着的人都让开；走动的人随他们走过。 */
  let landed: Point[] = []; const roomy = (x: number, z: number) => landed.every(([a, b], i) => Math.hypot(x - a, z - b) > (i ? CLEAR * .8 : CLEAR));
  /** 能停下来站着的地方。 */
  const stay = (x: number, z: number, r = .5) => open(x, z, r) && roomy(x, z) && (world.footing?.(x, z, true) ?? true);
  /** 老百姓不进宫，宫里人不上街。 */
  const may = (kind: Kind, x: number, z: number) => mayEnter(kind, world.area(x, z));
  /** 往一个方向能走多远。 */
  const reach = (x: number, z: number, way: number, most1 = 14, kind?: Kind) => { let d = 1; while (d < most1 && (!kind || may(kind, x + Math.sin(way) * d, z + Math.cos(way) * d)) && open(x + Math.sin(way) * d, z + Math.cos(way) * d) && world.climb(x + Math.sin(way) * (d - 1), z + Math.cos(way) * (d - 1), x + Math.sin(way) * d, z + Math.cos(way) * d)) d += 1; return d - 1; };
  const steer = (one: Walker, back = false) => {
    let [best, score] = [one.way + Math.PI, back ? 2 : 0];
    for (const dir of DIRS) { const way = dir + world.lean; const same = Math.cos(way - one.way); if (!back && same < -.8) continue; const far = reach(one.x, one.z, way, 14, one.kind) + random() * 5 + same * 2 - (Math.round(dir / (Math.PI / 4)) % 2 ? 4 : 0); if (far > score) { score = far; best = way; } }
    one.way = best;
  };
  const WOMEN: Kind[] = ['woman', 'maid', 'consort']; const have = (kind: Kind) => KINDS.includes(kind); const GAP = 1.15; const pickOne = <T>(list: T[]) => list[Math.floor(random() * list.length)];
  const APART = qing ? .92 : .62; const dressed = (kind: Kind, x: number, z: number) => { const luck = luckAt(x, z, 2.7); const role = qing!.roleAt(kind, x, z, luck); return { role, called: calledOf(role, kind, luckAt(x, z, 8.1)) }; };
  const make = (kind: Kind, x: number, z: number, way: number, pause = 0): Walker => ({ kind, x, z, way, speed: PACE[kind] ?? 1 + random() * .4, phase: random() * 6, pause, look: random(), color: Math.floor(random() * 99), size: (WOMEN.includes(kind) ? .93 : 1) * (.95 + random() * .08), fixed: false, y: world.height(x, z), go: pause > 0 ? 0 : 1, ...(qing ? dressed(kind, x, z) : {}) });
  /** 给领头的配上后头跟着的人，一开始就在身后排好；后头地方不够就少跟几个。 */
  const follow = (lead: Walker, area: Area | null): Walker[] => {
    const behind = lead.kind === 'monk' && area === null ? [] : TRAIN[lead.kind]?.(random()) ?? []; if (!behind.length) return []; const room = reach(lead.x, lead.z, lead.way + Math.PI, 7, lead.kind); const back = (d: number): Point => [lead.x - Math.sin(lead.way) * d, lead.z - Math.cos(lead.way) * d];
    const line = behind.filter((kind, i) => have(kind) && (i + 1) * GAP < room); if (!line.length) return []; lead.pause = 0; lead.trail = Array.from({ length: Math.ceil((line.length * GAP) / .5) + 2 }, (_, i) => back(i * .5));
    return line.map((kind, i) => { const [x, z] = back((i + 1) * GAP); return { ...make(kind, x, z, lead.way), ...(kind === 'warden' ? { phase: lead.phase } : {}), lead, rank: i + 1, moving: true }; });
  };
  /** 跟着的人走领头人走过的路，不会穿墙。 */
  const trailing = (one: Walker, dt: number) => {
    const lead = one.lead!; const path = lead.trail!; const loose = one.kind === 'warden' ? 0 : 1; const at = one.rank! * GAP + (one.look - .6) * .4 * loose; const first = Math.hypot(lead.x - path[0][0], lead.z - path[0][1]); const k = Math.max(0, (at - first) / .5); const i = Math.min(path.length - 2, Math.floor(k)); const [a, b] = [path[i], path[i + 1]]; const t = Math.min(1, k - i); let [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; { const aside = ((one.color % 7) - 3) * .06 * loose; const [sx, sz] = [x + Math.cos(lead.way) * aside, z - Math.sin(lead.way) * aside]; if (open(sx, sz, .3)) [x, z] = [sx, sz]; } // 除了列队的侍卫，不走成一条直线
    const near = Math.hypot(x - lead.x, z - lead.z); if (near < .8) { const [sx, sz] = [Math.cos(lead.way), -Math.sin(lead.way)]; const out = .8 - near; if (open(x + sx * out, z + sz * out, .3)) { x += sx * out; z += sz * out; } } // 领头的掉头往回走，让到一边
    const [dx, dz] = [x - one.x, z - one.z]; const gone = Math.hypot(dx, dz); const most1 = 2.2 * dt; const go = gone > most1 && gone < 4 ? most1 / gone : 1; one.x += dx * go; one.z += dz * go; one.moving = lead.pause <= 0 && gone > .002; if (one.moving) { one.phase += Math.min(gone, most1) * 2.5; const want = Math.atan2(dx, dz); one.way += Math.atan2(Math.sin(want - one.way), Math.cos(want - one.way)) * Math.min(1, dt * 6); }
    one.y += (world.height(one.x, one.z) - one.y) * Math.min(1, dt * 10);
  };

  // ---- 店家和买家 ----
  const fronts = world.fronts; const stalls = new Set(world.stalls); type Front = (typeof fronts)[number]; let shops: Front[] = []; let keepers: Walker[] = []; const kept = new Map<Front, Walker | null>();
  const tooClose = (x: number, z: number, gap: number, self?: Walker) => [...walkers, ...keepers, ...drivers, ...standing].some((one) => one !== self && (Math.abs(one.x - x) < gap && Math.hypot(one.x - x, one.z - z) < gap || Boolean(one.goal && Math.hypot(one.goal.x - x, one.goal.z - z) < gap)));
  /** 谁家的铺子有人守着：站在门边朝外，门口有柜台的站在柜台后头，摆摊的站在摊子后头。 */
  const keeperOf = (front: Front): Walker | null => {
    if (!kept.has(front)) { const [x, z, turn] = front; const luck = luckAt(x, z, 9.3); let found: Walker | null = null;
      if (luck < (['market', 'fair'].includes(world.area(x, z) ?? '') ? .9 : .7)) for (const [out, side] of stalls.has(front) ? [[-1.7, 0], [-1.4, .5], [.7, 1.5]] : [[.75, .9], [.75, -.9], [1, 0], [-.5, 0]]) { const [px, pz] = [x + Math.sin(turn) * out + Math.cos(turn) * side, z + Math.cos(turn) * out - Math.sin(turn) * side]; if (!open(px, pz, .3) || !(world.footing?.(px, pz, true) ?? true) || !may('man', px, pz)) continue; found = { ...make(luck < .44 ? 'man' : 'woman', px, pz, turn, 1e9), fixed: true, as: 'shop', role: undefined, called: qing?.shopCalled(px, pz) }; break; }
      kept.set(front, found); }
    return kept.get(front)!;
  };
  const SHOPPERS: Kind[] = ['man', 'woman', 'elder'];
  /** 这家跟前能站的几处：前排贴着摊子，后排从人缝里看。脸朝着货。 */
  const places = (front: Front) => { const [x, z, turn] = front; const near = stalls.has(front) ? .98 : 1.95; return [[-.95, 0], [-.2, 0], [.55, 0], [1.25, 0], [-.55, .82], [.3, .82]].map(([side, back]) => { const [a, b] = [side + (random() - .5) * .16, near + back + (random() - .5) * .16]; return { x: x + Math.sin(turn) * b + Math.cos(turn) * a, z: z + Math.cos(turn) * b - Math.sin(turn) * a, way: turn + Math.PI + Math.atan2(a, b) * .8 + (random() - .5) * .3 }; }); };
  /** 挑一处没人站的。 */
  const before = (front: Front, self?: Walker) => { const list = places(front); const from = Math.floor(random() * 3); for (let k = 0; k < list.length; k += 1) { const at = list[(k + from) % list.length]; if (stay(at.x, at.z, .33) && !tooClose(at.x, at.z, APART, self)) return at; } return null; };
  const straight = (one: Walker, x: number, z: number) => { const far = Math.hypot(x - one.x, z - one.z); const [ux, uz] = [(x - one.x) / far, (z - one.z) / far]; return reach(one.x, one.z, Math.atan2(ux, uz), Math.ceil(far) + 1, one.kind) >= Math.floor(far) - 1 && open(x, z, .33); };
  /** 有的摊子生意好，有的冷清：围着的人两三个到四五个。 */
  const pull = ([x, z]: Front) => 2 + Math.floor(luckAt(x, z, 4.4) * 3.4);
  const round = (front: Front) => walkers.filter((one) => { const at = one.goal ?? one; return Math.abs(at.x - front[0]) < 3 && Math.hypot(at.x - front[0], at.z - front[1]) < 3; }).length;
  /** 去附近另一家看看，爱往人多的摊子凑；路不通就算了。 */
  const visit = (one: Walker) => { if (!shops.length) return false; for (let k = 0; k < 7; k += 1) { const front = pickOne(shops); const far = Math.hypot(front[0] - one.x, front[1] - one.z); if (far < 3 || far > 20 || !keeperOf(front) || round(front) > pull(front)) continue; const goal = before(front, one); if (!goal || !straight(one, goal.x, goal.z)) continue; one.goal = goal; one.why = 'buy'; one.way = Math.atan2(goal.x - one.x, goal.z - one.z); return true; } return false; };
  /** 是墙、树、车这样能靠着歇脚的东西，不是水，也不是看不见的后院界线。 */
  const solid = (x: number, z: number) => blocks.near(x, z).some((b) => { if (b.off || b.crowd || b.low > .6 || b.top < .7) return false; const [dx, dz] = [x - b.x, z - b.z]; return Math.abs(dx * b.cos - dz * b.sin) < b.hw && Math.abs(dx * b.sin + dz * b.cos) < b.hd; });
  /** 找个能歇脚的地方：背后半步就是墙根、树下。 */
  const nook = (x: number, z: number, kind: Kind, far = 5) => { for (const dir of [...DIRS].sort(() => random() - .5)) { const way = dir + world.lean; const [ux, uz] = [Math.sin(way), Math.cos(way)]; for (let d = .5; d < far; d += .25) { if (open(x + ux * d, z + uz * d, .42) && may(kind, x + ux * d, z + uz * d)) continue; const at = { x: x + ux * (d - .25), z: z + uz * (d - .25), way: way + Math.PI + (random() - .5) * .5 }; if ([.4, .65, .9].some((b) => solid(at.x + ux * b, at.z + uz * b)) && stay(at.x, at.z, .36) && may(kind, at.x, at.z) && !tooClose(at.x, at.z, .8) && fronts.every((front) => Math.hypot(front[0] - at.x, front[1] - at.z) > 1.2)) return at; break; } } return null; };
  const RESTS: Kind[] = ['man', 'woman', 'elder', 'porter', 'farmer', 'monk', 'student'];
  /** 歇够了，接着干什么。 */
  const goOn = (one: Walker) => { one.why = undefined; if (SHOPPERS.includes(one.kind) && random() < .8 && visit(one)) return; steer(one, !one.trail); };

  // ---- 按地方安排人 ----
  /** 站着说话的有多少。 */
  const CHAT: Partial<Record<Area | 'street', number>> = { ward: .5, street: .16, office: .4, front: .3, school: .55, yard: .2, temple: .16, park: .35, inner: .22, garden: .25, altar: .4, country: .12 };
  const TALKERS: Kind[] = ['man', 'woman', 'elder', 'official', 'student', 'maid', 'eunuch', 'monk', 'farmer'];
  /** 站在哪种地方，眼前有几成人是围着铺子的：集市多，寺里、宫里少（那些铺子在墙外）。 */
  const TRADE: Partial<Record<Area | 'street', number>> = { market: .74, fair: .62, street: .5, ward: .36, dock: .36, park: .22, temple: .16, country: .25 }; let trade = .5; let aim = 0; let spot0: Area | null = null;
  const buyers = () => walkers.reduce((n, one) => n + Number(one.as === 'buyer' && Boolean(one.why)), 0);
  const bustle = (x: number, z: number) => shops.reduce((n, front) => n + Number(Math.abs(front[0] - x) < 15 && Math.abs(front[1] - z) < 15), 0);
  /** 一堆人围着一家：有看货的，有跟店家讨价还价的。没人看店就不围。 */
  const gather = (front: Front): Walker[] => {
    const keeper = keeperOf(front); if (!keeper) return []; const area = world.area(front[0], front[1]); const out: Walker[] = []; const room = pull(front) - round(front); const list = places(front);
    for (const at of list) { if (out.length >= room) break; if (!stay(at.x, at.z, .33) || tooClose(at.x, at.z, APART) || out.some((one) => Math.hypot(one.x - at.x, one.z - at.z) < APART)) continue; const kind = whoIn(area, random(), have); const who = SHOPPERS.includes(kind) ? kind : random() < .5 ? 'man' : 'woman'; if (!may(who, at.x, at.z)) continue; const one = make(who, at.x, at.z, at.way, 9 + random() * 26); one.as = 'buyer'; one.why = 'buy'; if (!out.length) { one.why = 'talk'; one.way = Math.atan2(keeper.x - at.x, keeper.z - at.z); keeper.why = 'talk'; } out.push(one); }
    return out;
  };
  const drop = (me: { x: number; z: number }, near: number): Walker[] => {
    for (let k = 0; k < 14; k += 1) {
      let [x, z] = [0, 0]; const close = shops.filter(([sx, sz]) => { const d = Math.hypot(sx - me.x, sz - me.z); return d > near && d < 72; });
      if (close.length > 3 && random() < .7 && buyers() < aim * trade) { const found = gather(pickOne(close)); if (found.length) return found; continue; }
      else if (random() < .75) { const way = Math.floor(random() * 4) * (Math.PI / 2) + world.lean; const long = reach(me.x, me.z, way, 72); if (long < near + 4) continue; const r = near + random() * (long - near); const off = (random() - .5) * 16; x = me.x + Math.sin(way) * r + Math.cos(way) * off; z = me.z + Math.cos(way) * r - Math.sin(way) * off; }
      else { const a = random() * Math.PI * 2; const r = near + random() * (72 - near); x = me.x + Math.cos(a) * r; z = me.z + Math.sin(a) * r; }
      if (!open(x, z, .7) || tooClose(x, z, 1) || (!filled && !roomy(x, z))) continue; const area = world.area(x, z); if (area !== spot0 && (spot0 === 'temple' || spot0 === 'fair' || isClosed(spot0)) && random() < .6) continue; /* 寺庙、宫里地方不大，先顾着眼前这一处 */ if (shops.length > 6 && !isClosed(area) && random() > .22 + .15 * bustle(x, z)) continue; // 铺子多的地方人多，背街小巷人少
      const kind = whoIn(area, random(), have); const shopper = SHOPPERS.includes(kind);
      const one = make(kind, x, z, pickOne(DIRS) + world.lean, 0); if (shopper && kind !== 'elder') one.as = area === 'temple' || (area === 'fair' && random() < .5) ? 'pilgrim' : area === 'market' || area === 'fair' ? 'buyer' : undefined;
      if (RESTS.includes(kind) && random() < (kind === 'elder' ? .3 : .13)) { const at = nook(x, z, kind); if (at) { Object.assign(one, at, { pause: 8 + random() * 20, why: 'rest', go: 0, y: world.height(at.x, at.z) }); return [one]; } }
      steer(one, true); if (reach(x, z, one.way, 9, kind) < 7) continue;
      const calm = stay(x, z); if (calm && shopper && (area === 'temple' || area === 'fair') && random() < .55) { one.way = Math.PI + world.lean * .5; one.pause = 7 + random() * 15; one.why = 'pray'; one.go = 0; return [one]; } // 朝着大殿站一会儿
      if (calm && TALKERS.includes(kind) && random() < (CHAT[area ?? 'street'] ?? 0)) { // 两个人面对面说话
        const way = random() * Math.PI * 2; const [px, pz] = [x + Math.sin(way) * 1.3, z + Math.cos(way) * 1.3]; let other: Kind = kind; if (shopper) for (let q = 0; q < 6; q += 1) { const next = whoIn(area, random(), have); if (SHOPPERS.includes(next)) { other = next; break; } }
        if (stay(px, pz, .4) && may(other, px, pz) && !(qing && tooClose(px, pz, APART))) { one.way = way; one.pause = 12 + random() * 26; one.why = 'talk'; one.go = 0; const mate = make(other, px, pz, way + Math.PI, one.pause + random() * 3); mate.as = one.as; mate.why = 'talk';
          const [tx, tz] = [x + Math.sin(way) * .65 + Math.cos(way) * 1.15, z + Math.cos(way) * .65 - Math.sin(way) * 1.15]; if (random() < .4 && stay(tx, tz, .4) && may(other, tx, tz) && !tooClose(tx, tz, .8)) return [one, mate, { ...make(other, tx, tz, way - Math.PI / 2, one.pause + random() * 3), as: one.as, why: 'talk' }]; // 有时是三个人
          return [one, mate]; }
      }
      if (calm && kind === 'farmer' && random() < .55) { one.pause = 14 + random() * 30; one.why = 'work'; one.go = 0; } // 在地里锄草
      return [one, ...follow(one, area)];
    }
    return [];
  };
  let guards: Walker[] = []; let drivers: Walker[] = []; let standing: Walker[] = []; let guardAt = [1e9, 0]; let standAt = [1e9, 0]; let shopAt = [1e9, 0]; let tick = 0; let busyNow = 1; let nearby = 0; let filled = false;
  const matrix = new THREE.Matrix4(); const spin = new THREE.Quaternion(); const up = new THREE.Vector3(0, 1, 0); const color = new THREE.Color(); const [pos, scale] = [new THREE.Vector3(), new THREE.Vector3()];
  /** 清静的地方人少些。 */
  const CALM: Partial<Record<Area, number>> = { country: .6, market: 1.35, fair: 1.25, ward: .8, temple: .9, altar: .7, store: .8, sealed: .5, office: 1.1, front: 1.25, inner: 1.2, garden: 1.1, yard: 1.15 };
  const everyone = () => [...walkers, ...keepers, ...drivers, ...guards, ...standing];
  /** 固定站着的人：近处的才画；那一点被东西占了，就在两米里找个空当。 */
  const stand = (me: { x: number; z: number }) => { const near = (qing?.standers ?? []).filter((one) => have(one.kind) && Math.hypot(one.x - me.x, one.z - me.z) < 85).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)); standing = []; for (const { talk, x, z, way, kind, role, called, as } of near) { if (standing.length >= 26) break; const at = [[0, 0], ...[.8, 1.4, 2].flatMap((r) => DIRS.map((a) => [Math.sin(a) * r, Math.cos(a) * r]))].map(([a, b]) => [x + a, z + b]).find(([a, b]) => stay(a, b, .33) && standing.every((one) => Math.hypot(one.x - a, one.z - b) > 1.2)); if (at) standing.push({ ...make(kind, at[0], at[1], way, 1e9), color: Math.floor(luckAt(x, z, 1.3) * 99), look: luckAt(x, z, 4.2), phase: luckAt(x, z, 6.4) * 6, fixed: true, role, called, as, why: talk ? 'talk' : undefined }); } };
  let was = [1e9, 0];
  const moveAll = (dt: number, me: { x: number; z: number; face?: number }) => {
    tick += 1; if (Math.hypot(was[0] - me.x, was[1] - me.z) > 25) { filled = false; walkers.length = 0; landed = [[me.x, me.z], ...(me.face === undefined ? [] : [.5, 1].map((k): Point => [me.x - Math.sin(me.face!) * EYE * k, me.z - Math.cos(me.face!) * EYE * k]))]; standAt = shopAt = guardAt = [1e9, 0]; } was = [me.x, me.z]; // 一下子到了别处，跟前的人重新安排
    // 门口的兵：离得近的门才站；宫门、衙门口的是侍卫。
    if (Math.hypot(guardAt[0] - me.x, guardAt[1] - me.z) > 20) { guardAt = [me.x, me.z]; guards = world.left < .35 ? [] : world.posts.filter(([x, z]) => Math.hypot(x - me.x, z - me.z) < 95).slice(0, 14).map(([x, z, turn]) => ({ ...make(have('warden') && [9, -9].some((out) => isClosed(world.area(x + Math.sin(turn) * out, z + Math.cos(turn) * out))) ? 'warden' : 'guard', x, z, turn, 1e9), size: .99 + .053 * luckAt(x, z, 3), color: Math.floor(luckAt(x, z, 1.3) * 99), look: luckAt(x, z, 4.2), fixed: true })); }
    if (qing && Math.hypot(standAt[0] - me.x, standAt[1] - me.z) > 15) { standAt = [me.x, me.z]; stand(me); }
    // 附近的铺子，和守着铺子的人；夜禁关了门就没人守。
    if (Math.hypot(shopAt[0] - me.x, shopAt[1] - me.z) > 10) { shopAt = [me.x, me.z]; const far = (front: Front) => Math.hypot(front[0] - me.x, front[1] - me.z); shops = fronts.filter((front) => far(front) < 80 && !isClosed(world.area(front[0], front[1]))); keepers = busyNow < .3 ? [] : [...shops].sort((a, b) => far(a) - far(b)).slice(0, Math.min(60, most)).map(keeperOf).filter((one): one is Walker => Boolean(one) && roomy(one!.x, one!.z) && standing.every((other) => Math.hypot(other.x - one!.x, other.z - one!.z) > 1.2)).slice(0, Math.min(26, Math.round(most * .22 * Math.sqrt(world.left) * (qing?.share(me.x, me.z) ?? 1))));
      drivers = busyNow < .3 || world.left < .35 ? [] : world.drivers.filter(([x, z]) => Math.hypot(x - me.x, z - me.z) < 60 && luckAt(x, z, 5.5) < .8 && stay(x, z, .3) && may('man', x, z)).slice(0, 10).map(([x, z, turn]) => ({ ...make('man', x, z, turn + (luckAt(x, z, 6) - .5) * 1.6, 1e9), fixed: true, why: 'cart', ...(qing ? { role: 'worker' } : {}) })); } // 车把式守着车和牲口
    const crowded = shops.reduce((sum, [x, z]) => sum + Number(Math.hypot(x - me.x, z - me.z) < 60), 0); const here = world.area(me.x, me.z); spot0 = here; trade = isClosed(here) ? .08 : TRADE[here ?? 'street'] ?? .4; const full = Math.round(Math.min(most - 14, (22 * (here ? CALM[here] ?? 1 : 1) + crowded * (isClosed(here) ? .3 : 1.15)) * world.left * (isClosed(here) ? Math.max(.75, busyNow) : busyNow))); const want = qing ? Math.max(6, Math.round(full * qing.share(me.x, me.z)) - standing.length) : full; /* 宫里夜里也有人当值 */
    for (let i = walkers.length - 1; i >= 0; i -= 1) if (Math.hypot(walkers[i].x - me.x, walkers[i].z - me.z) > (walkers[i].lead ? 999 : 88)) walkers.splice(i, 1);
    if (walkers.length > want + 5) walkers.splice(want); for (let i = walkers.length - 1; i >= 0; i -= 1) if (walkers[i].lead && !walkers.includes(walkers[i].lead!)) walkers.splice(i, 1); aim = want; if (!filled) for (const front of [...shops].sort((a, b) => Math.hypot(a[0] - me.x, a[1] - me.z) - Math.hypot(b[0] - me.x, b[1] - me.z))) { if (walkers.length > want * trade * .9) break; if (Math.hypot(front[0] - me.x, front[1] - me.z) > 4) walkers.push(...gather(front)); } // 先把近处的摊子围起来
    let tries = filled ? 2 : 200; while (walkers.length < want && tries > 0) { tries -= 1; walkers.push(...drop(me, filled ? 42 : 7)); } filled = true;
    nearby = 0; const all = everyone(); all.forEach((one) => { const moving = one.lead ? one.moving : one.pause <= 0; one.go += (Number(Boolean(moving)) - one.go) * Math.min(1, dt * 5); if (!moving) one.phase += dt * (.8 + one.look * .5); });
    /* 点了名胜刚落脚、还没走动：别从跟前、镜头前头穿过去 */ const parked = landed.length > 0 && Math.hypot(landed[0][0] - me.x, landed[0][1] - me.z) < .6;
    walkers.forEach((one, i) => {
      const gap = Math.hypot(one.x - me.x, one.z - me.z); if (gap < 22) nearby += 1; if (one.lead) { trailing(one, dt); return; }
      if (one.pause > 0) { one.pause -= dt; if (one.pause <= 0) goOn(one); return; }
      if (one.goal) { const [gx, gz] = [one.goal.x - one.x, one.goal.z - one.z]; if (Math.hypot(gx, gz) < .3) { one.way = one.goal.way; one.goal = undefined; one.pause = (one.why === 'rest' ? 9 : 6) + random() * 16; return; } one.way = Math.atan2(gx, gz); }
      const [dx, dz] = [Math.sin(one.way), Math.cos(one.way)];
      if (!one.goal && (tick + i) % 5 === 0) { // 隔几帧看一次前面
        if (reach(one.x, one.z, one.way, 3, one.kind) < 2) steer(one);
        else if (one.kind === 'porter') { if (random() < .001) steer(one); }
        else if (one.as === 'buyer' && random() < .03 && visit(one)) return;
        else if (random() < .006) steer(one, !one.trail); else if (random() < .004 && !one.trail && RESTS.includes(one.kind)) { const at = nook(one.x, one.z, one.kind, 4); if (at) { one.goal = at; one.why = 'rest'; one.way = Math.atan2(at.x - one.x, at.z - one.z); return; } } // 累了找墙根、树下歇一会儿
      }
      // 迎面碰到小人或别的行人，侧身让开。
      let side = 0; const dodge = (x: number, z: number, room: number) => { const [ox, oz] = [x - one.x, z - one.z]; if (Math.abs(ox) > room || Math.abs(oz) > room || ox * dx + oz * dz < 0 || Math.hypot(ox, oz) > room) return; side = Math.sign(oz * dx - ox * dz) || 1; }; for (const other of all) if (other !== one && other.lead !== one) dodge(other.x, other.z, .95); dodge(me.x, me.z, 1.5); if (gap < 1.5 && !side) side = Math.sign((one.x - me.x) * dz - (one.z - me.z) * dx) || 1;
      const [nx, nz] = [one.x + (dx + dz * side * 1.2) * one.speed * dt, one.z + (dz - dx * side * 1.2) * one.speed * dt];
      if (!(parked && !roomy(nx, nz) && Math.hypot(nx - me.x, nz - me.z) < gap) && open(nx, nz, .35) && may(one.kind, nx, nz) && world.climb(one.x, one.z, nx, nz) && !world.brush?.(one.x, one.z, nx, nz)) { one.x = nx; one.z = nz; if (one.trail && Math.hypot(nx - one.trail[0][0], nz - one.trail[0][1]) >= .5) { one.trail.unshift([nx, nz]); one.trail.pop(); } one.phase += one.speed * dt * 2.5; } else { one.goal = undefined; one.why = undefined; steer(one); }
      one.y += (world.height(one.x, one.z) - one.y) * Math.min(1, dt * 10);
    });
  };
  const robeFor = (one: Walker) => { const robes = robesOf(one.kind, dress); return robes[one.color % robes.length]; };
  const draw = (me: { x: number; z: number }) => {
    if (folk) { const all = everyone(); const copies = all.map((one) => ({ ...one, identity: one, real: false, moving: one.lead ? one.moving : one.pause <= 0, doing: one.go > .97 ? 0 : DOING[one.why!] ?? 0, robe: robeFor(one) })); folk.draw(copies, me); all.forEach((one, i) => { one.real = copies[i].real; }); return; } if (!cast) return;
    const count = Object.fromEntries(KINDS.map((kind) => [kind, 0])) as Record<Kind, number>;
    everyone().forEach((one) => { const { gait, pair } = cast[one.kind]; const i = count[one.kind]; if (i >= most) return; count[one.kind] += 1; matrix.compose(pos.set(one.x, one.y, one.z), spin.setFromAxisAngle(up, one.way), scale.setScalar(one.size)); pair.forEach((mesh) => mesh.setMatrixAt(i, matrix)); pair[0].setColorAt(i, color.setHex(robeFor(one))); gait.setXY(i, one.phase, (one.lead ? one.moving : one.pause <= 0) ? 1 : 0); });
    KINDS.forEach((kind) => { const { gait, pair } = cast[kind]; gait.needsUpdate = true; pair.forEach((mesh) => { mesh.count = count[kind]; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }); });
  };

  // ---- 船 ----
  const boats: Boat[] = [];
  world.streams.forEach(({ line, half }) => {
    if (half < 2) return; const along = [0]; for (let i = 1; i < line.length; i += 1) along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const total = along[along.length - 1];
    const size = Math.min(1.25, half * .33); const stops = [0, ...Array.from({ length: Math.floor(total / 2) }, (_, i) => i * 2).filter((s) => { const { x, z } = waterAt(line, s); return world.bridges.some((bridge) => Math.hypot(bridge.x - x, bridge.z - z) < bridge.wide / 2 + 2); }), total];
    // 两座桥之间一段水路：有的船靠岸停着，有的来回走。
    for (let i = 1; i < stops.length; i += 1) { const [from, to] = [stops[i - 1] + 6, stops[i] - 6]; if (to - from < 14) continue; const n = Math.min(4, Math.round((to - from) / 26) + 1);
      for (let k = 0; k < n; k += 1) { const s = from + random() * (to - from); const { x, z, way } = waterAt(line, s); const moving = k === 0 && half > 2.6 && to - from > 22; const cargo = !moving && half > 7 && pieces('barge').length > 0 && s - from > 11 && to - s > 11 && luckAt(x, z) < .6; const bulk = cargo ? 3.3 : size; const off = moving ? 0 : (random() < .5 ? 1 : -1) * (half - .75 * bulk - .35); boats.push({ x: x - Math.sin(way) * off, z: z + Math.cos(way) * off, turn: -way, phase: random() * 6, size: bulk, ...(moving ? { path: { line, from, to, at: s, way: random() < .5 ? 1 : -1 } } : {}) }); } }
  });
  world.lakes.forEach((ring) => { const xs = ring.map(([x]) => x); const zs = ring.map(([, z]) => z); const [w, d] = [Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)]; if (Math.min(w, d) < 26) return; for (let i = 0, k = 0; i < 60 && k < Math.min(9, Math.sqrt(w * d) / 14); i += 1) { const [x, z] = [Math.min(...xs) + random() * w, Math.min(...zs) + random() * d]; if (Array.from({ length: 8 }, (_, q) => (q * Math.PI) / 4).every((a) => world.wet(x + Math.cos(a) * 5, z + Math.sin(a) * 5))) { boats.push({ x, z, turn: random() * 6, phase: random() * 6, size: 1.1 }); k += 1; } } });
  // 新零件：小篷船、渡船，宽河边上再停几条漕船。
  const built = Boolean(pieces('skiff').length); const MODELS = ['skiff', 'ferry', 'barge'] as const; const PARTS = { skiff: ['skiff'], ferry: ['ferry'], barge: ['barge', 'barge-mast', 'barge-stays', 'barge-rudder'] }; const SPOTS: Record<string, [number, number]> = { 'barge-mast': [2.92, 1.55], 'barge-rudder': [1.7, -8.88] };
  if (built) boats.forEach((boat) => { boat.model = boat.size > 3 ? 'barge' : luckAt(boat.x, boat.z) < .28 ? 'ferry' : 'skiff'; });
  type Hull = { mesh: THREE.InstancedMesh; lift: THREE.Matrix4 }; const hulls = Object.fromEntries((built ? MODELS : []).flatMap((model) => { const n = boats.filter((boat) => boat.model === model).length; return n ? [false, true].map((far) => [`${model}${far ? '~' : ''}`, PARTS[model].flatMap((name) => pieces(name, far).map(({ paint, shape }): Hull => { const mesh = new THREE.InstancedMesh(shape, massed(shape.attributes.color ? hue(world.paints[paint]) : world.paints[paint]), n); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = !far; mesh.receiveShadow = true; group.add(mesh); own.push(mesh); const [y, z] = SPOTS[name] ?? [0, 0]; return { mesh, lift: new THREE.Matrix4().makeTranslation(0, y, z) }; }))]) : []; })) as Record<string, Hull[]>;
  const fleet = !built && boats.length ? new THREE.InstancedMesh(boatShapes(), boatMat, boats.length) : null; if (fleet) { fleet.frustumCulled = false; group.add(fleet); own.push(fleet, fleet.geometry); }
  const tilt = new THREE.Euler();
  const whole = new THREE.Matrix4(); const sail = (dt: number, now: number, me: { x: number; z: number }) => { if (!fleet && !built) return; Object.values(hulls).forEach((list) => list.forEach(({ mesh }) => { mesh.count = 0; })); boats.forEach((boat, i) => {
    if (boat.path) { const { path } = boat; path.at += path.way * dt * .9; if (path.at > path.to || path.at < path.from) { path.way = path.way > 0 ? -1 : 1; path.at = Math.max(path.from, Math.min(path.to, path.at)); } const { x, z, way } = waterAt(path.line, path.at); boat.x = x; boat.z = z; const goal = -way + (path.way > 0 ? 0 : Math.PI); boat.turn += Math.atan2(Math.sin(goal - boat.turn), Math.cos(goal - boat.turn)) * Math.min(1, dt * .8); }
    const t = now * .001 + boat.phase; matrix.compose(pos.set(boat.x, .22 * boat.size + Math.sin(t * 1.1) * .03, boat.z), spin.setFromEuler(tilt.set(Math.sin(t * .9) * .025, boat.turn, Math.sin(t * .7) * .012, 'YXZ')), scale.setScalar(boat.size));
    if (fleet) { fleet.setMatrixAt(i, matrix); return; } const big = boat.model === 'barge'; const gap = Math.hypot(boat.x - me.x, boat.z - me.z); if (gap > (big ? 320 : 190)) return; /* 远得只剩几个点的不画；用省面版的不投影 */ const s = boat.model === 'barge' ? 1 : boat.size / 1.1; matrix.compose(pos.set(boat.x, .04 + Math.sin(t * 1.1) * .025, boat.z), spin.setFromEuler(tilt.set(Math.sin(t * .7) * .01, boat.turn + Math.PI / 2, Math.sin(t * .9) * (boat.model === 'barge' ? .006 : .02), 'YXZ')), scale.setScalar(s));
    hulls[`${boat.model}${gap > (big ? 40 : 22) ? '~' : ''}`].forEach(({ mesh, lift }) => { mesh.setMatrixAt(mesh.count, whole.multiplyMatrices(matrix, lift)); mesh.count += 1; }); }); if (fleet) fleet.instanceMatrix.needsUpdate = true; Object.values(hulls).forEach((list) => list.forEach(({ mesh }) => { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; })); };

  // ---- 灯 ----  城门的灯天天点，店铺和人家的灯只在有夜市的地方点。
  const lampShape = mergeGeometries([new THREE.SphereGeometry(.2, 8, 6).scale(1, 1.15, 1), new THREE.CylinderGeometry(.1, .1, .5, 6)].map((g) => { g.deleteAttribute('uv'); return g; }))!; const lampMat = new THREE.MeshBasicMaterial({ color: 0xffa948 }); own.push(lampShape, lampMat);
  const halo = document.createElement('canvas'); halo.width = halo.height = 64; const pen = halo.getContext('2d')!; const shade = pen.createRadialGradient(32, 32, 1, 32, 32, 32); shade.addColorStop(0, 'rgba(255,190,100,.75)'); shade.addColorStop(.3, 'rgba(255,150,60,.24)'); shade.addColorStop(1, 'rgba(255,120,30,0)'); pen.fillStyle = shade; pen.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(halo); const soft = new THREE.PointsMaterial({ map, size: 4.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); own.push(map, soft);
  const strings = [0, 1].map((kind) => {
    const list = world.lamps.filter((lamp) => lamp[3] === kind); const lights = new THREE.Group(); lights.visible = false; group.add(lights); const dress = (k: number) => list.forEach(([x, y, z], i) => mesh?.setMatrixAt(i, matrix.compose(pos.set(x, y, z), spin.identity(), scale.setScalar(k)))); let mesh: THREE.InstancedMesh | null = null; if (!list.length) return { list, lights, size: (_: number) => {} };
    mesh = new THREE.InstancedMesh(lampShape, lampMat, list.length); dress(1); mesh.frustumCulled = false; const dots = new THREE.BufferGeometry(); dots.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([x, y, z]) => [x, y, z]), 3)); const glow = new THREE.Points(dots, soft); glow.frustumCulled = false; glow.name = 'halo'; lights.add(mesh, glow); own.push(mesh, dots); return { list, lights, size: (k: number) => { dress(k); mesh!.instanceMatrix.needsUpdate = true; } };
  });
  /** 真正照亮地面的只有身边几盏。 */
  const bulbs = Array.from({ length: most > 80 ? 5 : 3 }, () => new THREE.PointLight(0xff9f4a, 0, 15, 1.5)); let lit: typeof world.lamps = []; let dark = false; let lampAt = [1e9, 0];
  const place = (me: { x: number; z: number }) => { if (!dark || Math.hypot(lampAt[0] - me.x, lampAt[1] - me.z) < 3) return; lampAt = [me.x, me.z]; const far = (lamp: number[]) => Math.hypot(lamp[0] - me.x, lamp[2] - me.z); const close = lit.filter((lamp) => far(lamp) < 40).sort((p, q) => far(p) - far(q)); const picked: number[][] = []; for (const lamp of close) if (picked.length < bulbs.length && !picked.some((other) => Math.hypot(other[0] - lamp[0], other[2] - lamp[2]) < 7)) picked.push(lamp); bulbs.forEach((bulb, i) => { const lamp = picked[i]; bulb.intensity = lamp ? 34 : 0; if (lamp) bulb.position.set(lamp[0], lamp[1] - .1, lamp[2]); }); };

  return {
    group, feet: everyone, casters: folk?.casters ?? null, bulbs: () => (dark ? bulbs.filter((bulb) => bulb.intensity > 0).map(({ position }) => [position.x, position.y, position.z]) : []), crowd: () => nearby, folks: () => [...walkers, ...keepers, ...drivers, ...standing].map(({ kind, x, z, way, as, lead, fixed, pause, why }) => ({ kind, x, z, way, as, led: Boolean(lead), why: fixed ? why ?? 'post' : lead || pause <= 0 ? null : why })),
    meet: (x, z, face, foot) => {
      let best: { one: Walker; d: number } | null = null; for (const one of everyone()) { const [dx, dz] = [one.x - x, one.z - z]; const d = Math.hypot(dx, dz); if (d > 3.2 || Math.abs(one.y - foot) > 1.2 || d >= (best?.d ?? 9) || (d > .7 && (dx * Math.sin(face) + dz * Math.cos(face)) / d < .35)) continue; best = { one, d }; }
      if (!best) return null; const { one } = best; return { kind: one.kind, who: one, /* 清代北京：不在庙会上买东西的，按本来的身份说话 */ as: qing && one.as === 'buyer' && world.area(one.x, one.z) !== 'fair' ? one.kind : one.as ?? one.kind, x: one.x, z: one.z, y: one.y, stay: (me) => { one.way = Math.atan2(me.x - one.x, me.z - one.z); if (!one.fixed) { const who = one.lead ?? one; who.pause = 9; who.why = 'talk'; } } };
    },
    boats: () => boats,
    hull: (x, y, z) => boats.some((boat) => { const [dx, dz] = [x - boat.x, z - boat.z]; if (y > 1.6 * boat.size || Math.abs(dx) + Math.abs(dz) > 5 * boat.size) return false; const [c, s] = [Math.cos(boat.turn), Math.sin(boat.turn)]; return Math.abs(dx * c - dz * s) < 2.7 * boat.size && Math.abs(dx * s + dz * c) < boat.size; }),
    fend: (x, z) => { for (const boat of boats) { const [dx, dz] = [x - boat.x, z - boat.z]; const long = 2.5 * boat.size; const wide = .8 * boat.size + .4; if (Math.abs(dx) + Math.abs(dz) > (long + wide) * 1.5) continue; const [c, s] = [Math.cos(boat.turn), Math.sin(boat.turn)]; const [l, m] = [dx * c - dz * s, dx * s + dz * c]; const at = Math.max(-long + wide * .6, Math.min(long - wide * .6, l)); const gap = Math.hypot(l - at, m) || .01; if (gap >= wide) continue; const [pl, pm] = [at + ((l - at) / gap) * wide, (m / gap || (l === at ? 1 : 0)) * wide]; x = boat.x + pl * c + pm * s; z = boat.z - pl * s + pm * c; } return [x, z]; },
    update: (dt, now, me, busy) => { if (busy !== busyNow) { busyNow = busy; filled = false; walkers.length = 0; shopAt = [1e9, 0]; } const first = !filled; if (!still || first) { moveAll(still ? .001 : dt, me); draw(me); } if (!still || first) sail(still ? 0 : dt, now, me); place(me); },
    turned: (me) => { if (folk && filled) draw(me); },
    night: (gates, homes) => {
      // 有灯笼零件的，灯笼纱自己发亮，原来的光球缩进笼里当灯芯；夜禁时人家的灯笼不点，城门的光球就把纱罩住。
      if (hasProps()) { (world.paints.lamp as THREE.MeshStandardMaterial).emissiveIntensity = gates && homes ? 1.5 : 0; strings.forEach(({ size }) => size(world.flames ? .5 : homes ? .8 : 1.08)); /* 火把、油灯：小一点的火苗 */ }
      strings[0].lights.visible = gates; strings[1].lights.visible = homes; lit = [...(gates ? strings[0].list : []), ...(homes ? strings[1].list : [])]; lampAt = [1e9, 0]; if (gates !== dark) { dark = gates; bulbs.forEach((bulb) => { if (dark) group.add(bulb); else bulb.removeFromParent(); }); } },
    dispose: () => { own.forEach((item) => item.dispose()); group.removeFromParent(); },
  };
}
