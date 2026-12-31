/** 走进城里：按城的数据把一整座城摆出来。每一片（一个坊、一座宫、一段墙）一块，走远了不画。 */
import { rimOf, type Deck } from './walk-edge';
import { STREET } from './walk-skin';
import { courtsOf } from './walk-courts';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isLive, isSummer, ringArea, ringCenter, smoothRing, walkStart, zoneRing, type City, type CityZone, type Mark, type PalacePlan, type Point } from './city-model';
import { makeRooms, type House, type Rooms, type Site } from './walk-rooms';
import { leaning, hideSlot, hue, skipTree, massed, bare, boardLeaf, boxOf, Chunk, doorPair, eraOf, furnish, gateHall, gateHouse, hall, houseShapes, makePaints, place, roof, seeded, tree, treeShapes, type Bay, type Era, type Paint, type Slot, EAVES, flight, plinth, roofBlock, tentBlock, trimHouse, wedge, flatQuad } from './walk-parts';
import { makeQueue, type Grow, type Part, type Shed } from './walk-grow';
import { detail, hasBuild, makeDetails, parts as bits, useBuild, type Build } from './walk-build';
import { landMap } from './walk-land';
import { crownsNow, type Crown } from './walk-forest';
import { SUMMER } from './walk-leaf';
import { BANNER, BRONZE, cauldron, cellPlane, JADE, moreCoats, TRADES, WARES, warePlanes, WORDS } from './walk-coats';
import { richPaints, type Skins } from './walk-skin';
import { byBridge, byShore } from './walk-tiles';
import { towerHouse, type Tower } from './walk-tower';
import { fort, isFort } from './walk-fort';
import { areaTest, isClosed, leftOf, remember, type Area } from './walk-precinct';
import { makeTraffic } from './walk-traffic';
import { acresNow, hasProps, luckAt, makeFine, pieces, setProp, useProps, usesFlames, type Acre, type Fine, type Props } from './walk-props';
import { verge } from './walk-verge';
import { growTrees, leafPaints, tuftShape as grownTuft } from './walk-trees';
import { waterPaint } from './walk-water';
import { floatOf, markAt, marksOf, seatMarks, setMark } from './walk-marks';
import { curbStones, stoneCourses } from './walk-masonry';
import { ruinedWall } from './walk-ruin';
import { herdMarks, mergeFlats } from './walk-far';
import { type Fade, makeLean, showFade } from './walk-lean';
import { slopePaint } from './walk-slope';
import { blocksView, carve, climbsOf, hillTrees, scrub, steps, trailGap } from './walk-hill';
import { besideRow, rowShops } from './walk-qianmen';
import { planSuburb, ringTest, sow, suburb } from './walk-suburb';
import { hangSigns, type Signed } from './walk-signs';
import { nightMarket } from './walk-nightmarket';
import { beamBridge, beamDeck, HIGH as BEAM_HIGH, RAMP } from './walk-beam-bridge';
import { earthDitch, overDitch, treeRing } from './walk-avenue';
import { grassyBanks } from './walk-banks';
import { ownPaint } from './walk-marks-skin';
import { gardenRock } from './walk-rock';
import { jinmingBank } from './walk-jinming';
import { avenueHalf, Blocks, cornered, frameOf, gatePoint, gateWidth, inRing, lineGap, marketParts, onAvenue, openStreets, passSpan, runLength, SHRINK, STEP, straighten, toWalk, wallRuns, wards, type Frame, type Run } from './walk-space';

export type Bridge = { x: number; z: number; turn: number; length: number; wide: number; rise: number; name?: string; /** 石梁石柱的低平桥（walk-beam-bridge.ts）。 */ beam?: boolean; /** 桥面两头往上翘、当中高拱（颐和园玉带桥），不是一道圆弧。 */ wave?: boolean; /** 桥底下的木桩或桥墩：顺着桥身离桥心多远、半厚多少，船要从中间的桥洞走。 */ piers?: { off: number; half: number }; /** 浮桥用哪件地标零件。 */ float?: string };
/** 借这套程序搭一段街，再接上自己做的地方（虹桥）：put 在动工前把那边的东西摆好，返回那边的地面情况。 */
export type Guest = (tools: { blocks: Blocks; group: THREE.Group; paints: Record<Paint, THREE.Material>; plot: (x: number, z: number) => Chunk; fronts: WalkWorld['fronts']; lamps: WalkWorld['lamps']; posts: WalkWorld['posts'] }) => { box: [number, number, number, number]; bare: Point[][]; rivers: Array<{ line: Point[]; half: number }>; /** 整片水面自己给：外圈和当中的岛。给了就按它画一整块湖水，湖和河不再分开画，河边也不砌石岸。 */ /** 走船的窄溪，水要画足（见 walk-land.ts）。 */ brooks?: Array<{ line: Point[]; wide: number }>; net?: Array<{ ring: Point[]; holes: Point[][] }>; /** 自己定好的桥：给了就不再自动架。 */ bridges?: Bridge[]; /** 可以零散长树、种菜、盖村舍的地方。 */ wild: Point[][]; /** 草房和庄稼地。 */ cottages: Array<[x: number, z: number, w: number, d: number, turn: number]>; fields: Array<[x: number, z: number, w: number, d: number]>; /** 这里已经占了。 */ keep: (x: number, z: number, r: number) => boolean; /** 花木自己排好了，占了的地方不再零散种灌木。 */ tidy?: boolean };
export type WalkWorld = { /** 找路时用细格子、记着脚有多高（见 walk-sights.ts 的 findWay）。 */ fine?: boolean; /** 每棵树的枝叶占多大、庄稼地、踩秃的地：找站处时用。 */ trees?: Crown[]; acres?: Acre[]; paths?: Point[][]; /** 有名字的店。 */ signs?: Signed[]; /** 大街行道树的位置，找站处时好让开树冠。 */ crowns?: Point[];
  group: THREE.Group; blocks: Blocks; runs: Run[]; bridges: Bridge[];
  /** 露着的水面：行人不下水，桥上不算。 */
  wet: (x: number, z: number) => boolean;
  /** 脚下多高：山坡、桥面、石台。 */
  height: (x: number, z: number) => number;
  /** 有水的地方，桥底下也算。 */
  water: (x: number, z: number) => boolean; /** 土岸的湖塘里（不算石头砌岸的池子、河、窄溪）：近岸一两米画出来是泥滩，不是水。 */ silty?: (x: number, z: number) => boolean;
  /** 脚在这个高度时，下面踩着的是哪一层：在桥上是桥面，在桥下是水面。 */
  ground: (x: number, z: number, feet: number) => number; /** 人在桥洞里，头顶的桥板多高。 */ above: (x: number, z: number, feet: number) => number; /** 这一点是不是在桥板里，镜头用。 */ plank: (x: number, y: number, z: number) => boolean;
  /** 每座大门的马道：下端、上端、城台多高。 */ ways: Array<{ foot: [number, number]; top: [number, number]; gate: [number, number]; high: number; deck: number }>;
  /** 是不是浮在水里。 */
  afloat: (x: number, z: number, feet: number) => boolean;
  /** 人能不能从这里挪到那里：石台的边、桥栏杆过不去，下水、上岸、钻桥洞都行。 */
  pass: (x0: number, z0: number, x1: number, z1: number, feet: number) => boolean;
  /** 从这里一步到那里，会不会撞上石台的边（要走台阶）。 */
  climb: (x0: number, z0: number, x1: number, z1: number, /** 跳起来时脚有多高：够高就能翻过栏杆。 */ feet?: number) => boolean;
  /** 这一步是不是往石台、台阶、桥栏杆边上凑得太近了。 */ brush?: (x0: number, z0: number, x1: number, z1: number, feet?: number) => boolean; /** 石台和台阶，检查用。 */ terraces?: Deck[];
  /** 走近了能进去的房子。 */
  rooms: Rooms; /** 能登的塔。 */ towers: Array<Tower & { name: string; text: string }>;
  /** 铺子门口：位置和朝向。 */
  fronts: Array<[number, number, number]>;
  /** 守门的兵站哪。 */
  posts: Array<[number, number, number]>;
  /** 夜里挂灯的地方。 */
  lamps: Array<[number, number, number, /** 1 是店铺和人家的灯，夜禁时不点；0 是城门的灯。 */ number]>; /** 点的是火把和油灯，不是灯笼。 */ flames: boolean;
  streams: Array<{ line: Point[]; half: number }>; lakes: Point[][]; /** 不在 streams 里、也能划船的河（虹桥那条汴河，水面比岸低）。 */ quays?: WalkWorld['streams'];
  /** 是不是在城里。 */
  inside: (x: number, z: number) => boolean;
  /** 这一点是什么地方：宫里、寺庙、集市、坊里……街上是 null。 */
  area: (x: number, z: number) => Area | null; /** 荒废的年代，街上剩几成人。 */ left: number; /** fronts 里哪些是摊子。 */ stalls: WalkWorld['fronts']; /** 车把式、牵牲口的人站的地方。 */ drivers: WalkWorld['fronts'];
  /** 街道比正南正北斜多少。 */
  lean: number;
  paints: Record<Paint, THREE.Material>;
  /** 荷塘这类跟着镜头换粗细的花木：每帧叫一次，返回要不要重画影子。 */ grow?: (camera: THREE.Camera) => boolean; /** 镜头定了以后、画之前叫：身后的树和细件不画（walk-trim.ts）。 */ trim?: (camera: THREE.Camera) => void;
  /** 站在这里看多远：平常的几倍（四十景的福海边）。 */ open?: (x: number, z: number) => number; /** 带路时四面留多少米绕路：湖大的园子要绕远，默认 320。 */ detour?: number; /** 要坐船才到得了的地方：从 from 去 to，先走到哪个码头。不用坐船就是 null。 */ ferry?: (from: Point, to: Point) => Point | null; refine: (x: number, z: number, flying: boolean) => boolean; cull: (x: number, z: number, far: number) => void; dispose: () => void;
  /** 分块搭（walk-grow.ts）：从人身边往外接着搭；rest 是还剩几块。 */ raise?: Grow; rest?: () => number; /** 拆掉太远的，手机上用。 */ shed?: Shed;
};
/** 石岸多高。 */
export const CURB = .34;
type Shapes = ReturnType<typeof makeShapes>;
/** 一丛草：几片斜着的叶子。 */
const tuftShape = () => { const position: number[] = []; for (let i = 0; i < 11; i += 1) { const a = i * 2.4; const [c, s] = [Math.cos(a), Math.sin(a)]; const [r, high, tip] = [.02 + (i % 4) * .045, .1 + (i % 5) * .035, .05 + (i % 3) * .04]; position.push(c * r - s * .016, 0, s * r + c * .016, c * r + s * .016, 0, s * r - c * .016, c * (r + tip), high, s * (r + tip)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); return g; };
const makeShapes = () => ({ tuft: tuftShape(), wheel: new THREE.TorusGeometry(.62, .07, 5, 16), house: houseShapes(), cap: houseShapes(['window'], 'plain', 6.5), row: houseShapes(['window', 'window', 'door', 'window', 'window'], 'window'), gate: houseShapes(['door'], 'door'), shop: houseShapes(['open', 'open', 'open']), cauldron: cauldron(), wares: [0, 1, 2, 3].map((i) => warePlanes(i, EAVES)), words: TRADES.map((_, i) => cellPlane(i, TRADES.length)), tree: treeShapes(), box: boxOf(1, 1, 1, 1), wall: boxOf(9, 2, .4), post: mergeGeometries([boxOf(.2, 1.15, .2), boxOf(.26, .2, .26).translate(0, 1.1, 0)])!, pot: new THREE.LatheGeometry([[0, 0], [.26, 0], [.44, .35], [.4, .68], [.2, .86], [.25, .96]].map(([x, y]) => new THREE.Vector2(x, y)), 10), sack: new THREE.SphereGeometry(.45, 10, 7), cloth: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), flag: new THREE.PlaneGeometry(1, 1), cone: new THREE.ConeGeometry(1, 1, 14).translate(0, .5, 0), drum: new THREE.CylinderGeometry(1, 1, 1, 14).translate(0, .5, 0) });

/** 新质感：下载好的贴图，small 是手机上的省料版。不给就用老料子。 */
export type Rich = { skins: Skins; small: boolean; /** Blender 做的物件；没下载成是 null，照原来的画。 */ props?: Props | null; /** Blender 做的房屋细件，同上。 */ build?: Build | null; /** 分块搭：先只记下各块在哪，由 raise 从人身边往外一块块搭出来。不写就一次搭完。 */ later?: boolean };
let kept: { era: Era; rich: boolean; paints: Record<Paint, THREE.Material>; shapes: Shapes } | null = null;
/** 贴图和形状做一次，换步时接着用；换了时代才重做。 */
export const stock = (era: Era, rich?: Rich) => {
  if (kept && kept.era === era && kept.rich === Boolean(rich)) return kept;
  disposeStock(); const shapes = makeShapes(); if (rich) { shapes.tree.grown = growTrees(rich.small); shapes.tuft = grownTuft(30, .19, .55, 31, .5, .38); }
  kept = { era, rich: Boolean(rich), paints: moreCoats(era, rich ? richPaints(era, rich.skins, rich.small, leafPaints(rich.skins), waterPaint(rich.skins), waterPaint(rich.skins, true)) : makePaints(era), Boolean(rich)), shapes }; Object.defineProperty(kept.paints, 'q-taihu', { get: () => ownPaint('q-taihu', Boolean(rich)) }); /* 园子里的石头 */ return kept;
};
const pick = <T>(value: T | T[] | undefined, step: number, or: T): T => (Array.isArray(value) ? value[step] : value) ?? or;
const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

export function buildWorld(city: City, step: number, rich?: Rich, guest?: Guest): WalkWorld {
  SUMMER.value = isSummer(city, step) ? 1 : 0; // 数据里写了夏天的，柳条是绿的；没写的照旧是春天的嫩黄绿
  const walk = city.walk!; const era = eraOf(pick(walk.dress, step, 'tang')); const { paints, shapes } = stock(era, rich); useProps(rich?.props ?? null, era); useBuild(rich?.build ?? null); const built = hasBuild(); const fresh = () => new Chunk(era); const open = openStreets(city, step);
  const group = new THREE.Group(); const blocks = new Blocks(); const crowns: Point[] = []; const runs = wallRuns(city, step); const random = seeded(977);
  const worn: THREE.Material[] = []; const lofty = climbsOf(city, step).length > 0; const parts: Part[] = [];
  /** 成批的小件，远到在画面上只剩三四个点那么大就不画：一座城远处的垛口、窗格、斗拱有几十万面。 */
  const tiny = (built: THREE.Group) => built.children.flatMap((mesh) => { if (!(mesh instanceof THREE.InstancedMesh)) return []; const { geometry } = mesh; if (!geometry.boundingSphere) geometry.computeBoundingSphere(); const at = new THREE.Matrix4(); let most = 0; for (let i = 0; i < mesh.count; i += 1) { mesh.getMatrixAt(i, at); most = Math.max(most, at.getMaxScaleOnAxis()); } const until = (geometry.boundingSphere!.radius * 2 * most) / .006; return until < (lofty ? 1300 : 460) ? [{ mesh, until } as Fade] : []; }); const own: THREE.BufferGeometry[] = []; const lean = rich && lofty ? makeLean(own) : null;
  /** reach：小物件离多远就不画了。 */
  const make = (chunk: Chunk, reach: number) => { const built = chunk.build(paints); if (!built.group.children.length) return; group.add(built.group); /* 搭好就不动了：位置只算这一次，省得每帧把几千件重算一遍 */ built.group.updateMatrixWorld(true); const fades = tiny(built.group); lean?.(built.group, fades); built.group.updateMatrixWorld = () => {}; const part = { ...built, reach, fades }; parts.push(part); return part; };
  /** 分块搭的，先排着队（walk-grow.ts）；不分块就当场搭好。big 是老远就看得见的大件，先搭。 */
  const queue = rich?.later ? makeQueue(rich.small) : null; const settle = (chunk: Chunk, reach = 1e9, big = false) => { if (!queue) { make(chunk, reach); return; } const box = chunk.span(); if (box) queue.add({ x: (box[0] + box[2]) / 2, z: (box[1] + box[3]) / 2, r: Math.hypot(box[2] - box[0], box[3] - box[1]) / 2, big, make: () => make(chunk, reach), drop: rich?.small ? (part) => { chunk.unbuild(part.group); parts.splice(parts.indexOf(part), 1); } : undefined }); };
  /** 挨着的小块先攒着，搭完城再按格子并成一块画；大块照旧单独画，看不见时好整块跳过。 */
  const near = new Map<string, Chunk>(); const GRID = 64; /** 能登高的城：焊成一体的墙和殿按三百多米一大格并，远处才不会一处一批。 */ const mass = new Map<string, Chunk>(); const massOf = (x: number, z: number) => { const key = `${Math.floor(x / 384)},${Math.floor(z / 384)}`; if (!mass.has(key)) mass.set(key, fresh()); return mass.get(key)!; };
  const finish = (chunk: Chunk) => { const box = rich ? chunk.span() : null; if (!box || box[2] - box[0] > GRID || box[3] - box[1] > GRID) { if (box) chunk.scatter((x, z) => { const key = `${Math.floor(x / GRID)},${Math.floor(z / GRID)}`; if (!near.has(key)) near.set(key, fresh()); return near.get(key)!; }); if (box && lofty) { chunk.pour(massOf); return; } settle(chunk, 1e9, true); return; } const key = `${Math.floor((box[0] + box[2]) / 2 / GRID)},${Math.floor((box[1] + box[3]) / 2 / GRID)}`; const mine = near.get(key); if (mine) mine.absorb(chunk); else near.set(key, chunk); };
  /** 名胜站位的视线上不种树：从镜头到人前面十来步。 */
  const lanes = (walk.views ?? []).filter((view) => isLive(view, step)).map((view) => { const [[x, z], [fx, fz]] = [toWalk(view.at), toWalk(view.face)]; const far = Math.hypot(fx - x, fz - z) || 1; const [ux, uz] = [(fx - x) / far, (fz - z) / far]; return (px: number, pz: number) => { const l = (px - x) * ux + (pz - z) * uz; return l > -7 && l < Math.min(far, view.clear ?? 13) && Math.abs((px - x) * uz - (pz - z) * ux) < 3 + Math.max(0, l) * .25; }; }); const shaded = (x: number, z: number) => lanes.some((lane) => lane(x, z));
  /** 城外成片的田和树，格子大些，一直画着。 */ const vast = new Map<string, Chunk>();
  const plots = new Map<string, Chunk>(); const plot = (x: number, z: number) => { const key = `${Math.floor(x / 80)},${Math.floor(z / 80)}`; if (!plots.has(key)) plots.set(key, fresh()); return plots.get(key)!; };
  const sites: Site[] = []; const fronts: WalkWorld['fronts'] = []; const posts: WalkWorld['posts'] = []; const towers: WalkWorld['towers'] = []; const lamps: WalkWorld['lamps'] = [];
  /** 汉晋没有灯笼：城门前立火把，屋檐下吊油灯，人家和铺子门口不挂；唐代门口挂灯的也少。 */ const flames = usesFlames(era); const hangs = (x: number, z: number) => !flames && (era !== 'tang' || luckAt(x, z) < .34); const torches = new Set<WalkWorld['lamps'][number]>();
  const paintOf = { earth: 'earth', brick: 'brick', red: 'redwall' } as const;
  const look = { outer: paintOf[pick(walk.outer, step, 'earth')], palace: paintOf[pick(walk.palace, step, 'earth')], court: paintOf[pick(walk.court, step, 'earth')] };
  const royal: Paint = city.roof === 'yellow' ? 'gold' : 'tile'; const arch = look.outer === 'brick' && city.roof === 'yellow';
  /** 城门楼、城墙角楼：宫里才用黄琉璃，明代京城的城楼是灰筒瓦、绿琉璃剪边。 */ const cityTiles: Paint = royal === 'gold' && era === 'ming' ? JADE : 'tile';
  const lay = (geometry: THREE.BufferGeometry, y: number, name: Paint) => { const mesh = new THREE.Mesh(geometry, paints[name]); mesh.position.y = y; mesh.receiveShadow = true; own.push(geometry); group.add(mesh); };
  /** 贴地的一块，贴图按米铺。 */
  const trodden: Point[][] = []; const blade: Paint = rich ? 'blade' : 'tint';
  const plate = (ring: Point[], y: number, name: Paint, unit = 22, /** 中间挖掉的几块。 */ holes: Point[][] = []) => { if (name === 'ground' || name === 'stone' || name === 'court' || name === 'way') trodden.push(ring); const flat = (one: Point[]) => one.map(([x, z]) => new THREE.Vector2(x, -z)); const shape = new THREE.Shape(flat(ring)); holes.forEach((one) => shape.holes.push(new THREE.Path(flat(one)))); const geometry = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2); const uv = geometry.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / unit, uv.getY(i) / unit); lay(geometry, y, name); };
  const clean = (walk.clean ?? []).filter((item) => isLive(item, step)).map(({ rect: [x, y, w, h] }) => [x, y, x + w, y + h].map((value) => value / SHRINK)); const leafy = Boolean(walk.leafy && isLive(walk.leafy, step)); const isClean = (x: number, z: number) => clean.some((box) => x > box[0] && x < box[2] && z > box[1] && z < box[3]);
  const strip = (x0: number, z0: number, x1: number, z1: number, y: number, name: Paint) => plate([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, name);

  // ---- 这一步有什么 ----
  /** 画到图边上断掉的江河湖，往外接着流，天上看不到断头。 */
  const spill = ([x, z]: Point, near: number, far: number): Point => { const [x0, z0, w, d] = city.box.map((value) => value / SHRINK); return [x < x0 + near ? x0 - far : x > x0 + w - near ? x0 + w + far : x, z < z0 + near ? z0 - far : z > z0 + d - near ? z0 + d + far : z]; };
  const zones = city.zones.filter((zone) => isLive(zone, step)).map((zone) => { const ring = zoneRing(zone).map(toWalk).map((p) => (zone.kind === 'water' && !zone.whole ? spill(p, 16, 700) : p)); const xs = ring.map(([x]) => x); const zs = ring.map(([, z]) => z); return { zone, ring, frame: frameOf(ring), box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }; });
  type Live = (typeof zones)[number];
  const waters: Point[][] = []; const waterBox: number[][] = [];
  const zoned = areaTest(city, step);
  const waterTest: Array<(x: number, z: number) => boolean> = []; const pool = (ring: Point[]) => { const xs = ring.map(([x]) => x); const zs = ring.map(([, z]) => z); waters.push(ring); waterTest.push(ringTest(ring)); waterBox.push([Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]); };
  zones.filter(({ zone }) => zone.kind === 'water').forEach(({ ring }) => pool(ring));
  let nets: Array<(x: number, z: number) => boolean> = [];
  const inWater = (x: number, z: number) => nets.some((test) => test(x, z)) || waters.some((_ring, i) => x > waterBox[i][0] && x < waterBox[i][2] && z > waterBox[i][1] && z < waterBox[i][3] && waterTest[i](x, z));
  const rivers = city.rivers.filter((river) => isLive(river, step)).map((river) => { const line = river.points.map(toWalk); if (!river.joined) for (const [a, b] of [[0, 1], [line.length - 1, line.length - 2]]) { const [p, q] = [line[a], line[b]]; const past = spill(p, 16, 330); if (past[0] === p[0] && past[1] === p[1]) { let mouth: Point | null = null; if (!inWater(...p)) for (let far = 2; far < 50 && !mouth; far += 2) for (let q = 0; q < 16 && !mouth; q += 1) { const to: Point = [p[0] + Math.cos(q * .3927) * far, p[1] + Math.sin(q * .3927) * far]; if (inWater(...to)) mouth = [p[0] + Math.cos(q * .3927) * (far + 5), p[1] + Math.sin(q * .3927) * (far + 5)]; } if (mouth) { if (a) line.push(mouth); else line.unshift(mouth); } continue; } const l = Math.hypot(p[0] - q[0], p[1] - q[1]); const end: Point = [p[0] + ((p[0] - q[0]) / l) * 330, p[1] + ((p[1] - q[1]) / l) * 330]; if (a) line.push(end); else line.unshift(end); } const xs = line.map(([x]) => x); const zs = line.map(([, z]) => z); const half = river.width / SHRINK / 2; return { line, half, float: floatOf(city, step, river.name), box: [Math.min(...xs) - 20, Math.min(...zs) - 20, Math.max(...xs) + 20, Math.max(...zs) + 20] }; });
  const inBox = (box: number[], x: number, z: number, pad = 0) => x > box[0] - pad && x < box[2] + pad && z > box[1] - pad && z < box[3] + pad;
  const nearRiver = (x: number, z: number, pad: number) => rivers.some(({ line, half, box }) => inBox(box, x, z) && lineGap(line, x, z) < half + pad);
  // 树种按地方大致分：水边柳树，山上松柏多，寺观、宫里松柏和槐榆间着来，别处都是阔叶树。
  shapes.tree.sort = (x, z, y) => { const chance = Math.abs(Math.sin(x * 4.13 + z * 9.71) * 9371.3) % 1; if (y > 1) return chance < .62 ? 'pine' : 'broad'; if (chance < .8 && (nearRiver(x, z, 11) || waters.some((ring, i) => inBox(waterBox[i], x, z, 11) && lineGap(ring, x, z, true) < 11))) return 'willow'; const yard = zones.find(({ zone, ring, box }) => (zone.kind === 'temple' || zone.kind === 'palace') && inBox(box, x, z) && inRing(ring, x, z))?.zone; const holy = yard?.kind; /* 祭坛、太庙多半是松柏，银杏只在寺观 */ if (yard && holy === 'temple' && /坛|太庙|九庙|明堂|辟雍/.test(yard.name)) return chance < .88 ? 'pine' : 'broad'; return holy && chance < .55 ? 'pine' : holy === 'temple' && chance < .76 ? 'ginkgo' : 'broad'; };
  const axis = city.axis && isLive(city.axis, step) ? city.axis.points.map(toWalk) : null; const lane = avenueHalf(city);
  const doors = runs.flatMap((run) => run.openings.map((opening) => ({ run, opening, at: gatePoint(run, opening) })));
  const heavyDoors = doors.filter(({ opening }) => opening.kind === 'city' || opening.kind === 'palace');
  const spread = (x: number, z: number, w: number, d: number, turn: number, test: (px: number, pz: number) => boolean) => { const [nx, nz] = [Math.max(1, Math.ceil(w / 5)), Math.max(1, Math.ceil(d / 5))]; const [c, s] = [Math.cos(turn), Math.sin(turn)]; for (let i = 0; i <= nx; i += 1) for (let k = 0; k <= nz; k += 1) { const [lx, lz] = [(i / nx - .5) * w, (k / nz - .5) * d]; if (test(x + lx * c + lz * s, z - lx * s + lz * c)) return true; } return false; };
  /** 这块地方是不是已经有别的东西：宫殿、寺庙、水面、山、河、大街、城门口。 */
  /** 一处一处问太慢：先按十六米一格问格子中间，离边界够远的整格一个答案，挨着边的才细算。edge 是这一点离「占着」和「没占」的分界至少多远。 */
  const coarse = (test: (x: number, z: number) => boolean, edge: (x: number, z: number) => number) => { const known = new Map<number, 0 | 1 | 2>(); return (x: number, z: number) => { const [i, k] = [Math.floor(x / 16), Math.floor(z / 16)]; const key = i * 65536 + k; let got = known.get(key); if (got === undefined) { const [cx, cz] = [i * 16 + 8, k * 16 + 8]; got = edge(cx, cz) > 11.4 ? (test(cx, cz) ? 1 : 0) : 2; known.set(key, got); } return got === 2 ? test(x, z) : got === 1; }; };
  const held = zones.map(({ ring }) => coarse((x, z) => inRing(ring, x, z) || lineGap(ring, x, z, true) < 1.8, (x, z) => lineGap(ring, x, z, true) + (inRing(ring, x, z) ? 1.8 : -1.8)));
  const wetBank = rivers.map(({ line, half }) => coarse((x, z) => lineGap(line, x, z) < half + 4.4, (x, z) => Math.abs(lineGap(line, x, z) - half - 4.4)));
  const busy = (x: number, z: number, w: number, d: number, turn = 0, except?: CityZone, /** 离城门、宫门多远才能盖。 */ clear = 17) => spread(x, z, w, d, turn, (px, pz) =>
    zones.some(({ zone, box }, i) => zone !== except && !zone.back && zone.kind !== 'bridge' && inBox(box, px, pz, 2) && held[i](px, pz))
    || rivers.some(({ box }, i) => inBox(box, px, pz) && wetBank[i](px, pz)) || (!except && axis !== null && lineGap(axis, px, pz) < lane) || heavyDoors.some(({ at }) => Math.hypot(at[0] - px, at[1] - pz) < clear));
  const taken = (x: number, z: number, w: number, d: number, turn = 0, room = 2.2) => spread(x, z, w, d, turn, (px, pz) => !blocks.free(px, pz, room));

  // ---- 地面 ----
  const [bx, by, bw, bh] = city.box.map((value) => value / SHRINK); const wild = 900;
  const other = guest?.({ blocks, group, paints, plot, fronts, lamps, posts }); if (other?.net) { nets = other.net.map(({ ring, holes }) => { const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)]; const [w, e, n, q] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; const [out, isles] = [ringTest(ring), holes.map((hole) => ringTest(hole))]; return (x, z) => x > w && x < e && z > n && z < q && out(x, z) && !isles.some((test) => test(x, z)); }); other.net.forEach(({ ring, holes }) => plate(ring, .06, 'lake', 22, holes)); }
  if (!other) strip(bx - wild, by - wild, bx + bw + wild, by + bh + wild, -.05, 'grass');
  city.walls.filter((wall) => isLive(wall, step) && wall.closed && !wall.old).forEach((wall) => plate(wall.points.map(toWalk), 0, 'ground'));
  city.grounds?.filter((item) => isLive(item, step)).forEach((item) => plate(item.points.map(toWalk), 0, 'ground'));
  // 城里的湖岸长草：不然一圈都是黄土，从高处看像海滩。宽窄是示意
  const banks = grassyBanks(zones.filter(({ zone }) => zone.kind === 'water' && !guest).map(({ ring }) => ring), zones.filter(({ zone }) => zone.kind === 'palace').map(({ ring }) => ring)); zones.forEach(({ zone, ring }) => { if (zone.kind === 'court') plate(ring, .012, 'ground'); }); /* 皇城这样的大院子先铺土，湖岸的草盖在上头 */ const early = trodden.length; banks.forEach(({ ring }) => plate(ring, .013, 'grass')); zones.forEach(({ zone, ring }) => { if (zone.kind === 'garden') plate(ring, .0138, 'grass'); });
  const cells = wards(city, step).map((cell) => ({ ...cell, x: cell.x / SHRINK, y: cell.y / SHRINK, w: cell.w / SHRINK, h: cell.h / SHRINK }));
  cells.forEach(({ x, y, w, h }) => strip(x - 7, y - 7, x + w + 7, y + h + 7, .003, 'ground'));
  const ponds = banks.filter(({ yard }) => yard); const yards = courtsOf(zones, axis, undefined, ponds.map(({ ring }) => ring)); zones.forEach(({ zone, ring }) => { if (['market', 'ward'].includes(zone.kind)) plate(ring, .0145, 'ground'); }); yards.paved.forEach((ring) => plate(ring, .016, 'court', 22, ponds.filter(({ yard }) => yard === ring).map((pond) => pond.ring))); if (ponds.length) { const c = fresh(); ponds.forEach(({ ring }) => ring.forEach(([x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]; const long = Math.hypot(u - x, v - z); if (long > .05) c.weld('brick', boxOf(.36, .14, long + .1, 2), place((x + u) / 2, -.07, (z + v) / 2, Math.atan2(u - x, v - z))); })); finish(c); } yards.ways.forEach((ring) => plate(ring, .02, 'way')); (walk.clean ?? []).filter((item) => item.pave && isLive(item, step)).forEach(({ rect: [x, y, w, h] }) => plate([[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map((point) => toWalk(point as Point)), .0165, 'court'));

  // ---- 城外的路和水 ---- 先定下来，后面都绕开。
  const dug = other ? null : planSuburb(city, step, { box: [bx, by, bw, bh], doors: doors.filter(({ opening }) => opening.kind === 'city').map(({ run, at, opening }) => ({ run, at, name: opening.name })), rings: [...city.walls.filter((wall) => isLive(wall, step) && wall.closed && !wall.old), ...(city.grounds ?? []).filter((item) => isLive(item, step))].map((item) => item.points.map(toWalk)),
    walls: [...city.walls.filter((wall) => isLive(wall, step)).map((wall) => wall.points.map(toWalk)), ...cells.map(({ x, y, w, h }): Point[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]])], keep: (walk.marks ?? []).filter((mark) => mark.at).map((mark) => [...toWalk(mark.at!), 30] as [number, number, number]), crossings: [...(walk.bridges ?? []).map((item) => toWalk(item.at)), ...zones.filter(({ zone }) => zone.kind === 'bridge').map(({ frame }): Point => [frame.x, frame.z])], start: toWalk(walkStart(city, step)), axis, lane, busy, wet: (x, z, pad) => inWater(x, z) || nearRiver(x, z, pad) });
  dug?.rings.forEach((ring) => { pool(ring); plate(ring, .06, 'lake'); });

  // ---- 墙和门 ----
  const tallOf = { outer: 6.4, palace: 5.6, ward: 3, market: 3.2, fence: 2.8 }; const thickOf = { outer: 7, palace: 4, ward: 1, market: 1.1, fence: .8 };
  /** 收分：墙面往上往里斜，每面顶上收多少米。《营造法式》卷三筑城之制「每高四十尺，则厚加高二十尺，其上斜收减高之半」，合每面收高的四分之一；这里墙本来做得比实物矮，照收城头就走不开人，所以只收到六分之一上下，砖城、宫墙更陡一些。 */
  const leanOf = (kind: Run['kind'], skin: Paint) => (!built ? 0 : kind === 'outer' ? (skin === 'earth' ? 1.05 : .7) : kind === 'palace' ? (skin === 'redwall' ? .22 : .4) : 0);
  /** 一段宫墙到底是宫城的还是皇城衙署的：用料不同。 */
  const faced = city.walls.filter((wall) => wall.brick && isLive(wall, step)).map((wall) => wall.points.map(toWalk));
  /** 私宅、教堂用灰瓦，查不到用黄瓦的庙用灰瓦绿边。 */ const tilesOf = (zone: CityZone): Paint => (zone.wall ? 'tile' : zone.roof === 'green' && royal === 'gold' ? JADE : royal);
  const capOf = (run: Run): Paint => { const mid: Point = [(run.a[0] + run.b[0]) / 2, (run.a[1] + run.b[1]) / 2]; const mine = run.kind === 'fence' ? zones.find(({ zone, ring }) => zone.roof && lineGap(ring, ...mid, true) < 1) : undefined; return mine ? tilesOf(mine.zone) : royal; };
  const wallPaint = (run: Run): Paint => { const mid: Point = [(run.a[0] + run.b[0]) / 2, (run.a[1] + run.b[1]) / 2]; if (run.kind === 'outer') return faced.some((ring) => lineGap(ring, ...mid, true) < 3) ? 'brick' : look.outer; if (run.kind === 'fence' && zones.some(({ zone, ring }) => zone.wall && lineGap(ring, ...mid, true) < 1)) return 'brick'; if (run.kind !== 'palace') return run.kind === 'fence' && royal === 'gold' ? 'redwall' : 'earth'; return zones.some(({ zone, ring }) => zone.kind === 'palace' && lineGap(ring, ...mid, true) < 8) ? look.palace : look.court; };
  /** 水门：夯土、砖自己跨不过水面。两头石墩，上面一根根木过梁托着密排的盖板，中间一道木栅。 */
  const waterGate = (chunk: Chunk, at: THREE.Matrix4, length: number, thick: number, low: number) => {
    const n = Math.max(3, Math.round(thick / .75)); for (let i = 0; i < n; i += 1) chunk.weld('dark', boxOf(length + .5, .34, .32).translate(0, low - .36, -thick / 2 + .22 + (i * (thick - .44)) / (n - 1)), at); chunk.weld('dark', boxOf(length + .3, .1, thick - .04).translate(0, low - .06, 0), at);
    for (const s of [1, -1]) { chunk.weld('stone', boxOf(.7, low, thick + .5, 4).translate(s * (length / 2 + .02), 0, 0), at); chunk.weld('stone', boxOf(.95, .26, thick + .7, 4).translate(s * (length / 2 - .05), low - .62, 0), at); }
    const m = Math.max(1, Math.round(length / 4)); for (let i = 1; i < m; i += 1) for (const f of [1, -1]) chunk.weld('dark', boxOf(.34, low, .34).translate(-length / 2 + (i * length) / m, 0, f * thick * .34), at); // 跨得宽，中间立柱
    for (let k = -length / 2 + .7; k < length / 2 - .3; k += .42) chunk.weld('dark', boxOf(.13, low - .3, .13).translate(k, 0, 0), at); for (const y of [.5, 1.55]) chunk.weld('dark', boxOf(length - .4, .16, .2).translate(0, y, 0), at);
  };
  const wallPiece = (chunk: Chunk, run: Run, from: number, to: number, skin: Paint) => {
    const whole = runLength(run); if (to - from < .4) return;
    const [ux, uz] = [(run.b[0] - run.a[0]) / whole, (run.b[1] - run.a[1]) / whole]; const turn = -Math.atan2(uz, ux); const [high, thick] = [tallOf[run.kind], thickOf[run.kind]]; const heavy = run.kind === 'outer' || run.kind === 'palace'; const lean = leanOf(run.kind, skin); const crown = thick - lean * 2;
    /** 过河的地方，城墙底下留水门；坊墙到河边就断。 */
    const piece = (p: number, q: number, low: number) => {
      const length = q - p; if (length < .3) return; const mid = (p + q) / 2; const at = place(run.a[0] + ux * mid, 0, run.a[1] + uz * mid, turn);
      /* 墙根埋进地里半米：只砌到地面，背阴一面的墙脚会漏进一条亮边 */ const root = low ? 0 : .5; chunk.weld(skin, leaning(boxOf(length + .02, high - low + root, thick).translate(0, low - root, 0), lean / high, false), at);
      if (low) { waterGate(chunk, at, length, thick, low); } else if (skin === 'redwall') chunk.weld('brick', boxOf(length + .16, 1.5, thick + .12).translate(0, -.52, 0), at); // 红墙底下一道灰砖下碱，两头也比红墙出来一点，免得贴在一个平面上
      if (run.kind === 'outer' && walk.unguarded) { /* 光秃秃的土墙 */ }
      else if (run.kind === 'outer') { // 垛口：马道上来的那一小段朝里不砌
        const gap = skin === 'brick' ? 2.1 : 3.4; const [nx, nz] = [Math.sin(turn), Math.cos(turn)]; for (let k = gap * .45; k < length; k += gap) for (const f of [1, -1]) { if (ways.get(run)?.some((way) => !way.cross && way.side === f && p + k > Math.min(way.from, way.from + way.dir * 3.4) - gap * .3 && p + k < Math.max(way.from, way.from + way.dir * 3.4) + gap * .3)) continue; chunk.weld(skin, boxOf(gap * (built ? .53 : .56), built ? .85 : .9, built ? .54 : .6).translate(k - length / 2, high, f * (crown / 2 - .3)), at); const off = f * (crown / 2 - .3); if (built) { const [mx, mz] = [run.a[0] + ux * (p + k) + nx * off, run.a[1] + uz * (p + k) + nz * off]; const spot = place(mx, high, mz, turn + (f > 0 ? 0 : Math.PI)); detail(mx, mz, 1, (bake) => bake.put(skin === 'brick' ? 'merlon-brick' : 'merlon-earth', spot)); } blocks.add(run.a[0] + ux * (p + k) + nx * off, run.a[1] + uz * (p + k) + nz * off, gap * .56, .6, high + .9, turn, high); }
      }
      else if (run.kind !== 'palace') { // 墙帽：门边收短，别戳进门柱里；两头山面堵上
        const byGate = (s: number) => run.openings.some((one) => Math.abs(Math.abs(s - one.at) - gateWidth(one) / 2) < .06); const [l, r] = [byGate(p) ? .34 : -.35, byGate(q) ? .34 : -.35]; const long = Math.max(.4, length - l - r); const mid1 = (l - r) / 2; const cap = heavy || skin === 'redwall' ? capOf(run) : 'tile'; roof(chunk, new THREE.Matrix4().multiplyMatrices(at, place(mid1, high, 0)), long, thick + 1.1, .5, false, cap);
        const half = thick / 2 + .4; for (const f of [1, -1]) { const x = mid1 + f * (long / 2 - .1); const face = new THREE.BufferGeometry(); face.setAttribute('position', new THREE.Float32BufferAttribute([x, high - .05, half * f, x, high - .05, -half * f, x, high + .43, 0], 3)); face.setAttribute('normal', new THREE.Float32BufferAttribute([f, 0, 0, f, 0, 0, f, 0, 0], 3)); face.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, .2, 0, .1, .1], 2)); face.setIndex([0, 1, 2]); chunk.weld(skin, face, at); }
      } else roof(chunk, new THREE.Matrix4().multiplyMatrices(at, place(0, high, 0)), length + 1, crown + 1.1, run.kind === 'palace' ? 1 : .5, false, heavy || skin === 'redwall' ? royal : 'tile');
      if (built && !low && run.kind !== 'fence' && run.kind !== 'market') { // 墙脚：砖墙有石脚，土墙塌下来一溜土；城墙顶上一圈拔檐
        const n = Math.max(1, Math.round(length / 8)); const each = length / n; const stone = skin !== 'earth'; const [nx, nz] = [Math.sin(turn), Math.cos(turn)];
        for (let q = 0; q < n; q += 1) { const c = p + (q + .5) * each; detail(run.a[0] + ux * c, run.a[1] + uz * c, each / 2, (bake) => { for (const f of [1, -1]) { const spot = (s: number, y: number, long: number, deep = 1) => place(run.a[0] + ux * s + (nx * f * (y ? crown : thick)) / 2, y, run.a[1] + uz * s + (nz * f * (y ? crown : thick)) / 2, turn + (f > 0 ? 0 : Math.PI), long, 1, deep); if (stone) bake.put('skirt-stone', spot(c, 0, each)); else { const m = Math.max(1, Math.round(each)); for (let g = 0; g < m; g += 1) { const s = c - each / 2 + ((g + .5) * each) / m; const luck = .5 + .3 * Math.sin(s * .43 + f * 2.1 + run.a[0]) + .2 * Math.sin(s * 1.13 + f + run.a[1]); /* 厚薄慢慢变，不断开，免得一块块的 */ bake.put('skirt-earth', spot(s, 0, each / m + .02, (heavy ? 1 : .6) * (.40 + luck * .85))); } } if (run.kind === 'outer') bake.put(skin === 'brick' ? 'course-brick' : 'course-earth', spot(c, high, each)); } }); }
      }
      if (run.kind !== 'outer') roofBlock(blocks, era, run.a[0] + ux * mid, high, run.a[1] + uz * mid, turn, length + (run.kind === 'ward' ? .6 : 1), crown + 1.1, run.kind === 'palace' ? 1 : .5, false, high - .12, true);
      blocks.add(run.a[0] + ux * mid, run.a[1] + uz * mid, length, crown, high, turn, low); if (lean && !low) blocks.add(run.a[0] + ux * mid, run.a[1] + uz * mid, length, thick - lean * .6, 2.6, turn);
      if (low) blocks.add(run.a[0] + ux * mid, run.a[1] + uz * mid, length, .3, low, turn); // 水门有栅栏，水过得去，人游不过去
    };
    let [start, wet] = [from, false];
    for (let s = from; s <= to + 1; s += 1) { const k = Math.min(s, to); const now = s <= to && nearRiver(run.a[0] + ux * k, run.a[1] + uz * k, 1); if (now !== wet || s > to) { if (!wet) piece(start, k, 0); else if (heavy) piece(start, k, 2.7); start = k; wet = now; } }
  };
  /** 马道：城门里侧贴着墙的一道斜坡，走上去就是城墙、城台。每座大门找一边放得下的地方修一条。 */
  type Way = { from: number; dir: 1 | -1; side: 1 | -1; long: number; top: number; flat: number; /** 城台多高。 */ deck: number; /** 墙太短，贴墙放不下：从城台往城里直下。from 是它在墙上的位置。 */ cross?: boolean };
  const ways = new Map<Run, Way[]>(); const WAY = 3; const cityRings = city.walls.filter((wall) => isLive(wall, step) && !wall.old).map((wall) => wall.points.map(toWalk)); const innerRings = zones.filter(({ zone }) => zone.kind === 'palace' || zone.kind === 'court').map(({ ring }) => ring);
  /** 已经占下的地方：别的城台、先修的马道。小城里两条马道会顶在一起，只修一条。 */
  const laid = new Blocks(); heavyDoors.forEach(({ run, opening, at }) => laid.add(at[0], at[1], gateWidth(opening), opening.kind === 'city' ? 14 : 11, 9, -Math.atan2(run.b[1] - run.a[1], run.b[0] - run.a[0])));
  heavyDoors.forEach(({ run, opening, at }) => {
    const length = runLength(run); const [ux, uz] = [(run.b[0] - run.a[0]) / length, (run.b[1] - run.a[1]) / length]; const turn = -Math.atan2(uz, ux); const [nx, nz] = [Math.sin(turn), Math.cos(turn)]; const thick = thickOf[run.kind]; const outer = run.kind === 'outer'; const deck = opening.kind === 'city' ? 8.95 : 8.35; const top = outer ? tallOf.outer : deck;
    /** 哪边是里面：城门看城墙，宫门再看宫墙。 */
    const deepIn = (list: Point[][], s: number) => list.filter((ring) => inRing(ring, at[0] + nx * s * 9, at[1] + nz * s * 9)).length; const lean = (list: Point[][]) => deepIn(list, 1) - deepIn(list, -1); const side: 1 | -1 = ((outer ? lean(cityRings) : lean(innerRings)) || lean(innerRings) || lean(cityRings)) >= 0 ? 1 : -1; const wide = gateWidth(opening);
    for (const steep of [2, 1.5, 1.15]) for (const dir of [1, -1] as const) {
      if (ways.get(run)?.some((way) => Math.abs(way.from - opening.at) < wide / 2 + .1)) return; const [flat, long] = [2.6, top * steep]; const from = opening.at + (dir * wide) / 2; const end = from + dir * (flat + long + 1.6); if (end < thick / 2 + 1 || end > length - thick / 2 - 1) continue;
      if (run.openings.some((other) => other !== opening && Math.abs(other.at - (from + end) / 2) < Math.abs(end - from) / 2 + gateWidth(other) / 2) || ways.get(run)?.some((way) => Math.max(Math.min(from, end), Math.min(way.from, way.from + way.dir * (way.long + way.flat))) < Math.min(Math.max(from, end), Math.max(way.from, way.from + way.dir * (way.long + way.flat))))) continue;
      let ok = true; for (let s = .5; s <= Math.abs(end - from) && ok; s += 1.5) for (const off of [thick / 2 + .3, thick / 2 + WAY + .6]) { const [x, z] = [run.a[0] + ux * (from + dir * s) + nx * side * off, run.a[1] + uz * (from + dir * s) + nz * side * off]; if ((s > 2.6 && !laid.free(x, z, .9)) || nearRiver(x, z, 1.5) || inWater(x, z) || runs.some((other) => other !== run && other.kind !== 'fence' && lineGap([other.a, other.b], x, z) < thickOf[other.kind] / 2 + .6)) { ok = false; break; } }
      if (ok) laid.add(run.a[0] + ux * (from + end) / 2 + nx * side * (thick / 2 + WAY / 2), run.a[1] + uz * (from + end) / 2 + nz * side * (thick / 2 + WAY / 2), Math.abs(end - from), WAY, 9, turn);
      if (ok) ways.set(run, [...(ways.get(run) ?? []), { from, dir, side, long, top, flat, deck }]);
    }
    if (ways.get(run)?.some((way) => Math.abs(way.from - opening.at) < wide / 2 + .1)) return; const half = opening.kind === 'city' ? 7 : 5.5; const spare = (wide - passSpan(opening)) / 2; if (spare < WAY + .4) return;
    for (const steep of [2, 1.5]) for (const dir of [1, -1] as const) {
      const long = deck * steep; const from = opening.at + dir * (wide / 2 - WAY / 2 - .1); /* 小宫城里正殿占满院子，插不下 */ let ok = outer || innerRings.some((ring) => [half, half + long + 24].every((s) => inRing(ring, run.a[0] + ux * from + nx * side * s, run.a[1] + uz * from + nz * side * s))) && Array.from({ length: 20 }, (_, i) => half + (i * (long + 24)) / 19).every((s) => runs.every((other) => other === run || lineGap([other.a, other.b], run.a[0] + ux * from + nx * side * s, run.a[1] + uz * from + nz * side * s) > 2.5));
      for (let s = 1.5; s <= long + 1.6 && ok; s += 1.5) for (const off of [-1.9, 1.9]) { const [x, z] = [run.a[0] + ux * (from + off) + nx * side * (half + s), run.a[1] + uz * (from + off) + nz * side * (half + s)]; if (!laid.free(x, z, .9) || nearRiver(x, z, 1.5) || inWater(x, z) || runs.some((other) => other !== run && other.kind !== 'fence' && lineGap([other.a, other.b], x, z) < thickOf[other.kind] / 2 + .6)) { ok = false; break; } }
      if (ok) { laid.add(run.a[0] + ux * from + nx * side * (half + long / 2), run.a[1] + uz * from + nz * side * (half + long / 2), WAY, long, 9, turn); ways.set(run, [...(ways.get(run) ?? []), { from, dir, side, long, top: deck, flat: half, deck, cross: true }]); return; }
    }
  });
  const climbs: WalkWorld['ways'] = [];
  const gateHalf = (run: Run, from: number) => Math.min(...run.openings.map((opening) => Math.abs(opening.at - from)));
  const buildWays = (chunk: Chunk, run: Run, skin: Paint) => ways.get(run)?.forEach(({ from, dir, side, long, top, flat, deck, cross }) => {
    const length = runLength(run); const [ux, uz] = [(run.b[0] - run.a[0]) / length, (run.b[1] - run.a[1]) / length]; const turn = -Math.atan2(uz, ux); const [nx, nz] = [Math.sin(turn), Math.cos(turn)]; const thick = thickOf[run.kind];
    if (cross) {
      const spot = (s: number, off = 0): [number, number] => [run.a[0] + ux * (from + off) + nx * side * (flat + s), run.a[1] + uz * (from + off) + nz * side * (flat + s)]; const face = turn + (side > 0 ? 0 : Math.PI); const [x, z] = spot(long / 2); climbs.push({ foot: spot(long + .8), top: spot(-.6), gate: run.openings.map((opening) => gatePoint(run, opening)).sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z))[0], high: top, deck });
      chunk.weld(skin, wedge(WAY, long, [0, .02], [0, top]), place(x, 0, z, face)); chunk.weld('stone', wedge(WAY - .6, long, [.02, .06], [top - .1, top + .03]), place(x, 0, z, face)); blocks.add(x, z, WAY, long, top, face, 0, true);
      for (const s of [1, -1]) { const [px, pz] = spot(long / 2, s * (WAY / 2 - .15)); chunk.weld(skin, wedge(.3, long, [0, .7], [top, top + .7]), place(px, 0, pz, face)); blocks.add(px, pz, .3, long, top + .7, face, .7, true); } return;
    }
    const way = turn + (dir * Math.PI) / 2; const lean = leanOf(run.kind, skin); // 低的一头背着城门
    const at = (s: number, off: number): [number, number] => [run.a[0] + ux * (from + dir * s) + nx * side * off, run.a[1] + uz * (from + dir * s) + nz * side * off]; const mid = thick / 2 + WAY / 2; climbs.push({ foot: at(flat + long + .8, mid), top: at(flat / 2, mid), gate: at(-gateHalf(run, from), 0), high: top, deck });
    const slab = (s: number, off: number, w: number, d: number, near: [number, number], far: [number, number], name: Paint) => { const [x, z] = at(s, off); chunk.weld(name, wedge(w, d, near, far), place(x, 0, z, way)); };
    { const [x, z] = at(flat / 2, mid); chunk.weld(skin, boxOf(WAY, top, flat), place(x, 0, z, way)); blocks.add(x, z, WAY, flat, top, way); } { const [x, z] = at(flat + long / 2, mid); slab(flat + long / 2, mid, WAY, long, [0, .02], [0, top], skin); blocks.add(x, z, WAY, long, top, way, 0, true); }
    if (lean) { const off = (thick - lean) / 2 - .05; const wide = lean + .1; /* 墙面往里斜，坡道和墙之间的缝填上 */ const [x, z] = at(flat / 2, off); chunk.weld('stone', boxOf(wide, top + .02, flat), place(x, 0, z, way)); blocks.add(x, z, wide, flat, top, way); slab(flat + long / 2, off, wide, long, [0, .02], [0, top], skin); const [sx, sz] = at(flat + long / 2, off); blocks.add(sx, sz, wide, long, top, way, 0, true); }
    // 路面铺一层砖石，外沿一道矮墙。
    slab(flat + long / 2, mid - .15, WAY - .5, long, [.02, .06], [top - .1, top + .04], 'stone'); slab(flat / 2, mid - .15, WAY - .5, flat, [top - .1, top + .04], [top - .1, top + .04], 'stone');
    { const [x, z] = at(flat + long / 2, thick / 2 + WAY - .15); slab(flat + long / 2, thick / 2 + WAY - .15, .3, long, [0, .7], [top, top + .7], skin); blocks.add(x, z, .3, long, top + .7, way, .7, true); } { const [x, z] = at(flat / 2, thick / 2 + WAY - .15); chunk.weld(skin, boxOf(.3, .7, flat), place(x, top, z, way)); blocks.add(x, z, .3, flat, top + .7, way, top); }
    if (run.kind === 'outer') { // 城墙顶上再有几级台阶，接到城台
      const [rise, deep, n] = [deck - top, 4.6, 12]; for (let q = 0; q < n; q += 1) { const [x, z] = at(((q + .5) * deep) / n, lean * .55 - 1.5); chunk.weld('stone', boxOf(2.8, (rise * (n - q)) / n, deep / n, 4), place(x, top, z, way)); } const [x, z] = at(deep / 2, lean * .55 - 1.5); blocks.add(x, z, 2.8, deep, deck, way, top, true);
    }
  });
  const marks = marksOf(city, step);
  const meets = new Map<string, number[]>(); const spotKey = ([x, z]: Point) => `${Math.round(x)},${Math.round(z)}`;
  runs.forEach((run) => { const angle = Math.atan2(run.b[1] - run.a[1], run.b[0] - run.a[0]); for (const [point, way] of [[run.a, angle], [run.b, angle + Math.PI]] as Array<[Point, number]>) meets.set(spotKey(point), [...(meets.get(spotKey(point)) ?? []), way]); });
  const corners = new Set<string>();
  /** 矮墙（坊墙、寺墙）的转角：先砌的那段多出半个墙厚，把外角补满；城墙、宫墙另外起墩子。 */
  const knit = new Set<string>(); const tip = (run: Run, point: Point) => { const key = spotKey(point); const ways = meets.get(key) ?? []; if (run.kind === 'outer' || run.kind === 'palace' || ways.length < 2 || knit.has(key) || !ways.some((way) => Math.abs(Math.sin(way - ways[0])) > .3)) return 0; knit.add(key); return thickOf[run.kind] / 2 + .01; };
  runs.forEach((run) => {
    const length = runLength(run); const heavy = run.kind === 'outer' || run.kind === 'palace'; const skin = wallPaint(run);
    let chunk = fresh(); let from = -tip(run, run.a); const flush = () => { finish(chunk); chunk = fresh(); };
    const long = (a: number, b: number) => { const n = Math.max(1, Math.ceil((b - a) / 90)); for (let i = 0; i < n; i += 1) { wallPiece(chunk, run, a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n, skin); if (heavy) flush(); } };
    const turn = -Math.atan2(run.b[1] - run.a[1], run.b[0] - run.a[0]);
    [...run.openings].sort((p, q) => p.at - q.at).forEach((opening) => {
      const wide = gateWidth(opening); long(from, opening.at - wide / 2); from = opening.at + wide / 2;
      const [gx, gz] = gatePoint(run, opening);
      gateHouse(chunk, blocks, gx, gz, turn, opening.kind, opening.passes, wide, { wall: skin, tiles: opening.kind === 'palace' ? royal : opening.kind === 'city' ? cityTiles : 'tile', arch, open: marks.some((mark) => mark.bare && mark.gate === opening.name), plain: isClean(gx, gz), dull: run.kind === 'fence' && zones.some(({ zone, ring }) => zone.wall && lineGap(ring, gx, gz, true) < 1), title: opening.name && opening.kind === 'city' && era === 'ming' && !isClean(gx, gz) ? { name: opening.name, side: (gx - bx - bw / 2) * Math.sin(turn) + (gz - by - bh / 2) * Math.cos(turn) > 0 ? 1 : -1 } : undefined }, ways.get(run)?.filter((way) => way.cross && Math.abs(way.from - opening.at) < wide / 2).map((way) => ({ at: way.from - opening.at, side: way.side, half: WAY / 2 - .25 }))[0]);
      if (heavy) for (const s of [1, -1]) { const reach = passSpan(opening) / 2 + 1.7; const [cs, sn] = [Math.cos(turn), Math.sin(turn)]; const out = 8.6; for (const f of [1, -1]) { if (isClean(gx, gz)) continue; /* 宫里门口不挂灯 */ if (flames) { const [tx, tz] = [gx + s * reach * cs + f * (out - 1) * sn, gz - s * reach * sn + f * (out - 1) * cs]; const lamp: WalkWorld['lamps'][number] = [tx, 2.2, tz, 0]; lamps.push(lamp); torches.add(lamp); setProp(chunk, 'torch', place(tx, 0, tz, turn)); blocks.add(tx, tz, .4, .4, 2, turn); } else lamps.push([gx + s * reach * cs + f * (out - 1) * sn, 4.4, gz - s * reach * sn + f * (out - 1) * cs, 0]); if (!flames) { const face = opening.kind === 'city' ? 7 : 5.5; const long1 = out - 1 - face + .55; const mid = out - 1 + .1 - long1 / 2; chunk.weld('timber', boxOf(.09, .09, long1), place(gx + s * reach * cs + f * mid * sn, 4.86, gz - s * reach * sn + f * mid * cs, turn)); } if (opening.name && !walk.unguarded) posts.push([gx + s * reach * cs + f * (out + .6) * sn, gz - s * reach * sn + f * (out + .6) * cs, turn + (f > 0 ? 0 : Math.PI)]); } }
      // 坊门、市门檐下一边一盏：夜禁时街上只剩这点亮。挂不挂、挂几盏是示意
      if ((opening.kind === 'ward' || opening.kind === 'market') && !guest && !isClean(gx, gz)) for (const f of [1, -1]) lamps.push([gx + f * 1.75 * Math.sin(turn), opening.kind === 'market' ? 3.7 : 3.05, gz + f * 1.75 * Math.cos(turn), 0]);
      // 门洞里和门前踩成土路。
      if (heavy && !isClean(gx, gz)) { const [ca, sa, deep] = [Math.cos(turn), Math.sin(turn), 17]; plate(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as Point[]).map(([p, q]) => [gx + p * wide * .46 * ca + q * deep * sa, gz - p * wide * .46 * sa + q * deep * ca] as Point), .008, 'ground'); flush(); }
    });
    long(from, length + tip(run, run.b)); buildWays(chunk, run, skin);
    // 墙角补一块；拐得急的地方起角楼。
    if (heavy) for (const point of [run.a, run.b]) {
      const key = spotKey(point); if (corners.has(key)) continue; corners.add(key);
      const ways = meets.get(key)!; const bend = ways.length > 1 ? Math.abs(Math.abs(Math.atan2(Math.sin(ways[0] - ways[1]), Math.cos(ways[0] - ways[1]))) - Math.PI) : 0; const sharp = bend > .9;
      const [high, thick] = [tallOf[run.kind], thickOf[run.kind] + (sharp ? 3 : .3)]; const [x, z] = point; if (nearRiver(x, z, 2)) continue;
      const crowned = marks.some((mark) => mark.at && Math.hypot(mark.at[0] / SHRINK - x, mark.at[1] / SHRINK - z) < 3); const lean = crowned ? 0 : leanOf(run.kind, skin); chunk.weld(skin, leaning(boxOf(thick, high + (sharp ? .6 : 0), thick), lean / high, true), place(x, 0, z, turn)); blocks.add(x, z, thick, thick, high + (sharp ? .6 : 0), turn);
      if (built && skin === 'brick') { const [side, tall] = [thick / 2, high + (sharp ? .6 : 0)]; const n = Math.round(tall / 1.2); detail(x, z, thick, (bake) => { for (let q = 0; q < 4; q += 1) { const way = turn + (q * Math.PI) / 2; const [c, s] = [Math.cos(way), Math.sin(way)]; for (let k = 0; k < n; k += 1) { const out = side - (lean * k) / n; bake.put('quoin', place(x + c * out + s * out, (k * tall) / n, z - s * out + c * out, way, 1, tall / n / 1.2, 1)); } } }); } // 砖墙转角的角石
      if (sharp && !marks.some((mark) => mark.at && Math.hypot(mark.at[0] / SHRINK - x, mark.at[1] / SHRINK - z) < 3)) hall(chunk, blocks, x, high + .6, z, thick * .72, thick * .72, 2.8, turn, { base: .2, over: 1.3, tiles: run.kind === 'outer' ? cityTiles : royal, shell: true });
    }
    flush();
  });

  // ---- 房子 ----
  const house = (chunk: Chunk, x: number, z: number, w: number, d: number, h: number, turn = 0, kind: 'house' | 'row' | 'gate' | 'shop' = 'house', skin: Paint = 'red') => { const at = place(x, 0, z, turn, w, h, d); const walls = chunk.put(`${kind}-${skin}`, shapes[kind].walls, skin, at); chunk.put(`${kind}-roof`, shapes[kind].roof, 'tile', at); if (built) trimHouse(x, z, w, d, h, turn); return walls; };
  /** 院墙顶上那溜瓦。 */
  const wallCap = (x: number, z: number, length: number, turn: number, high: number) => { tentBlock(blocks, x, high - .28, z, turn, length * .9, 1, .36, true); };
  const lowWall = (chunk: Chunk, x: number, z: number, length: number, turn: number, high = 2) => [chunk.put('low', shapes.wall, era === 'ming' ? 'brick' : 'earth', place(x, 0, z, turn, length / 9, high / 2, 1)), chunk.put('cap', shapes.cap.roof, 'tile', place(x, high - .28, z, turn, length * .9, .36, 1))];
  const cloths = [0xa3392c, 0x35606e, 0xc99a3f, 0x6d7d4a, 0xd9c9a3]; const pots = [0x8c5a3a, 0x5f6b52, 0xb58a56, 0x6b4a35]; const sacks = [0xcdb88c, 0xb99f70, 0xd8c8a2];
  // 门口的零碎另用一串随机数，不打乱原来房子的排法。
  const chance = seeded(4127); const one = <T>(list: T[]) => list[Math.floor(chance() * list.length)]; const greens = [0x7f8f4a, 0x93984f, 0x6d8443, 0xa39a58];
  const tuft = (chunk: Chunk, x: number, z: number, size = 1) => { const s = size * (.7 + chance() * .8); chunk.put('tuft', shapes.tuft, blade, place(x, 0, z, chance() * 6, s, s * (.7 + chance() * .5), s), rich ? (one(greens), undefined) : one(greens)); };
  /** 平民的门多是黑漆或本色木头，不用朱红。 */
  const leaves = era === 'ming' ? [0x2a2421, 0x2a2421, 0x4a3527, 0x33302c] : [0x6b4c31, 0x57402b, 0x7a5a3b, 0x463425];
  const doorway = (chunk: Chunk, x: number, z: number, dir: 1 | -1, left: number, right: number) => {
    const color = one(leaves); const slots = [1, -1].map((s) => chunk.put('leaf', shapes.box, 'tint', place(x + s * .58, .02, z + dir * .49, 0, 1.12, 1.96, .05), color));
    for (const s of [1, -1]) chunk.put('stone', shapes.box, 'stone', place(x + s * 1.3, 0, z + dir * .66, 0, .3, era === 'ming' || era === 'song' ? .52 : .3, .42)); chunk.put('stone', shapes.box, 'stone', place(x, 0, z + dir * .74, 0, 2.3, .1, .46));
    const out = z + dir * .62; const side = chance() < .5 ? 1 : -1; const sx = x + side * (2.5 + chance() * 1.2);
    if (sx > left + 1 && sx < right - 1) {
      const pickOne = chance();
      if (pickOne < .18) { const pile = setProp(chunk, 'firewood', place(sx, 0, out + dir * .1, dir > 0 ? 0 : Math.PI)); for (let i = 0; i < 9; i += 1) { const [jog, hex] = [chance(), one([0x7a5a3a, 0x8c6a45, 0x684a2e])]; if (!pile) chunk.put('log', shapes.box, 'tint', place(sx + (i % 3 - 1) * .24 + (jog - .5) * .05, Math.floor(i / 3) * .19, out, 0, .19, .17, .7), hex); } }
      else if (pickOne < .36) { const s = .8 + chance() * .4; const vat = setProp(chunk, 'vat', place(sx, 0, out, s * 9, s, s, s)); const hex = one(pots); if (!vat) chunk.put('pot', shapes.pot, 'pot', place(sx, 0, out, 0, s, s, s), hex); if (chance() < .5) { const hex1 = one(pots); if (!setProp(chunk, 'jar', place(sx + .8, 0, out, s * 5))) chunk.put('pot', shapes.pot, 'pot', place(sx + .75, 0, out, 0, s * .7, s * .6, s * .7), hex1); } }
      else if (pickOne < .5) { chunk.put('stone', shapes.box, 'stone', place(sx, .32, out, 0, 1.5, .12, .42)); for (const s of [.55, -.55]) chunk.put('stone', shapes.box, 'stone', place(sx + s, 0, out, 0, .16, .34, .34)); }
      else if (pickOne < .6) { chunk.put('drum', shapes.drum, 'stone', place(sx, 0, out + dir * .1, 0, .5, .42, .5)); chunk.put('drum', shapes.drum, 'stone', place(sx, .42, out + dir * .1, 0, .36, .2, .36)); chunk.put('stick', shapes.box, 'dark', place(sx + .4, .5, out + dir * .1, .4, .9, .07, .07)); }
      else if (pickOne < .7) for (const s of [0, .7]) { if (setProp(chunk, s ? 'basket-greens' : 'basket-fruit', place(sx + s, 0, out, s * 3))) { chance(); continue; } chunk.put('basket', shapes.drum, 'tint', place(sx + s, 0, out, 0, .32, .3, .32), 0xa07d47); chunk.put('sack', shapes.sack, 'cloth', place(sx + s, .3, out, 0, .6, .32, .6), one([0x7f9a4c, 0xc98a3c, 0xb7543c])); }
    }
    for (let i = 0; i < 4; i += 1) if (chance() < .7) tuft(chunk, left + chance() * (right - left), z + dir * (.42 + chance() * .25), .8);
    return { color, slots };
  };
  /** 一户人家：矮墙围着，正房朝南，东西厢房。门朝 dir（1 南，-1 北）。平时整块挡路，走近了才换成能进的（见 walk-rooms）。 */
  const home = (chunk: Chunk, x: number, z: number, w: number, d: number, dir: 1 | -1) => {
    const [e, f] = [w / 2 - .3, d / 2 - .3];
    const [north, south] = [lowWall(chunk, x, z - f, w, 0), lowWall(chunk, x, z + f, w, 0)]; lowWall(chunk, x - e, z, d - .8, Math.PI / 2); lowWall(chunk, x + e, z, d - .8, Math.PI / 2);
    const main = Math.max(5, Math.min(w - 5, 9 + random() * 3));
    // 院子够大才进得去。门开在北面的，正房往东让，西边留出一条过道。
    const roomy = w > 10.5 && d > 11; const shy = dir < 0 && roomy; const hide: Slot[] = [...(dir > 0 ? south : north)]; const houses: House[] = []; const front: Bay[] = ['window', 'door', 'window'];
    const put = (hx: number, hz: number, hw: number, hd: number, hh: number, turn: number) => { hide.push(house(chunk, hx, hz, hw, hd, hh, turn, 'house', 'shop')); houses.push({ x: hx, z: hz, w: hw, d: hd, h: hh, turn, front, back: ['plain'], room: 'home' }); };
    const nudge = (random() - .5) * 1.2; put(shy ? x + e - .4 - main / 2 : x + nudge, z - f + 3.4, main, 4.9, 2.8 + random() * .5, 0);
    if (w > 13 && random() < .85 && !shy) put(x - e + 2.5, z + 2.1, d * .42, 3.4, 2.4, Math.PI / 2);
    if (w > 13 && random() < .7) put(x + e - 2.5, z + 2.1, d * .42, 3.4, 2.4, -Math.PI / 2);
    const drift = (random() - .5) * w * .3; const slack = houses.length > 1 ? Math.max(0, w / 2 - 6.2) : w * .15; const mouth = shy ? x - e + 2 : x + Math.max(-slack, Math.min(slack, drift)); hide.push(house(chunk, mouth, z + dir * (f - .5), 3, 1.9, 2.5, dir > 0 ? 0 : Math.PI, 'gate', 'shop')); tentBlock(blocks, mouth, 0, z + dir * (f - .5), 0, 3, 1.9, 2.5); if (random() < .5 && hangs(mouth, z)) lamps.push([mouth + 1.05, 2.05, z + dir * (f + .7), 1]);
    if (random() < (leafy ? .86 : .45)) tree(chunk, shapes.tree, random, x + (random() - .5) * 3, z + d * .2, (leafy ? .75 : .55) + random() * .3);
    const { color, slots } = doorway(plot(mouth, z), mouth, z + dir * f, dir, x - e, x + e); // 整块地只拦行人；自己能翻墙进来，碰到的是墙身、屋面、院墙。
    const solid = blocks.add(x, z, w, d, 3.6); solid.crowd = true; const bodies = [...houses.map((one) => blocks.add(one.x, one.z, one.w, one.d, EAVES * one.h, one.turn)), blocks.add(mouth, z + dir * (f - .5), 3, 1.9, EAVES * 2.5)]; houses.forEach((one) => tentBlock(blocks, one.x, 0, one.z, one.turn, one.w, one.d, one.h));
    const cut = ([a, b]: [number, number], at: number, draw: boolean) => ({ x: (a + b) / 2, z: at, length: b - a, turn: 0, high: 2, draw });
    const fences = [cut([x - w / 2, x + w / 2], z - dir * f, false), /* 院墙收到门楼的山墙外皮 */ cut([x - w / 2, mouth - 1.5], z + dir * f, true), cut([mouth + 1.5, x + w / 2], z + dir * f, true), ...[-e, e].map((side) => ({ x: x + side, z, length: d - .8, turn: Math.PI / 2, high: 2, draw: false }))].filter((item) => item.length > .2);
    fences.forEach((item) => { blocks.add(item.x, item.z, item.length, .4, item.high, item.turn); wallCap(item.x, item.z, item.length, item.turn, item.high); }); if (!roomy) return;
    sites.push({ x, z, r: Math.min(w, d) / 2, solids: [solid, ...bodies], hide: [...hide, ...slots], houses, gate: { x: mouth, z: z + dir * (f - .5), turn: dir > 0 ? 0 : Math.PI, color }, fences });
  };
  /** 一排朝街的铺子。(cx, cz) 是这排中点，临街一面朝 turn 方向。 */
  const shops = (chunk: Chunk, cx: number, cz: number, turn: number, length: number, lively: number, fits?: (x: number, z: number, w: number) => boolean) => {
    const [fx, fz] = [Math.sin(turn), Math.cos(turn)]; const [sx, sz] = [Math.cos(turn), -Math.sin(turn)]; const n = Math.max(1, Math.round(length / 9.4)); const w1 = length / n;
    const spot = (along: number, out: number) => [cx + sx * along + fx * out, cz + sz * along + fz * out] as const;
    for (let k = 0; k < n; k += 1) {
      const along = -length / 2 + (k + .5) * w1; const [x, z] = spot(along, -3.3); const tall = 3 + random() * .5;
      if (fits && !fits(x, z, w1)) continue;
      const walls = house(chunk, x, z, w1 - .5, 6.2, tall, turn, 'shop', 'shop'); const trade = Math.floor(luckAt(x, z, 7) * 4); const goods = chunk.put(`wares-${trade}`, shapes.wares[trade], WARES, place(x, 0, z, turn, w1 - .5, tall, 6.2)); sites.push({ x, z, r: 4, solids: [blocks.add(x, z, w1, 6.2, EAVES * tall, turn)], hide: [walls, goods], fences: [], houses: [{ x, z, w: w1 - .5, d: 6.2, h: tall, turn, front: ['open', 'open', 'open'], back: ['plain', 'door', 'plain'], room: 'shop' }] }); tentBlock(blocks, x, 0, z, turn, w1 - .5, 6.2, tall);
      if (random() < .25) { const at = place(x, tall * .95, z, turn, w1 * .72, 2.4, 4.4); chunk.put('row-shop', shapes.row.walls, 'shop', at); chunk.put('row-roof', shapes.row.roof, 'tile', at); if (built) trimHouse(x, z, w1 * .72, 4.4, 2.4, turn, tall * .95); blocks.add(x, z, w1 * .72, 4.4, tall * .95 + EAVES * 2.4, turn, tall * 1.25); tentBlock(blocks, x, tall * .95, z, turn, w1 * .72, 4.4, 2.4); }
      fronts.push([...spot(along, .6), turn]); { const [qx, qz] = spot(along - w1 * .34, .75); if (hangs(qx, qz)) lamps.push([qx, tall * .86, qz, 1]); }
      const color = cloths[Math.floor(random() * 5)];
      if (random() < .7 * lively) {
        const [ax, az] = spot(along, 1); blocks.add(ax, az, w1 * .7, 2.3, 2.8, turn, 2.23, true); const booths = hasProps(); if (booths) { const n1 = Math.max(1, Math.floor((w1 * .72) / 2.95)); for (let q = 0; q < n1; q += 1) { const [bx1, bz1] = spot(along + (q - (n1 - 1) / 2) * 3, 1); setProp(chunk, 'booth', place(bx1, 0, bz1, turn)); setProp(chunk, ['wares-pottery', 'wares-food', 'wares-sundry'][Math.floor(luckAt(bx1, bz1) * 3)], place(bx1, .757, bz1, turn)); } } else chunk.put('cloth', shapes.cloth, 'cloth', new THREE.Matrix4().multiplyMatrices(place(ax, 2.5, az, turn), new THREE.Matrix4().makeRotationX(.24)).multiply(place(0, 0, 0, 0, w1 * .7, 1, 2.3)), color);
        if (!booths) for (const s of [1, -1]) { const [px, pz] = spot(along + s * w1 * .33, 1.95); chunk.put('stick', shapes.box, 'dark', place(px, 0, pz, turn, .09, 2.24, .09)); }
        if (!booths) chunk.put('stick', shapes.box, 'dark', place(ax, 0, az, turn, w1 * .62, .85, 1)); blocks.add(ax, az, w1 * .64, 1.1, .9, turn);
        for (let q = -.27; q < .28; q += .065) { const [gx, gz] = spot(along + q * w1, .9 + random() * .3); if (random() < .5) { const s = .4 + random() * .25; const hex = pots[Math.floor(random() * 4)]; if (!booths) chunk.put('pot', shapes.pot, 'pot', place(gx, .85, gz, 0, s, s, s), hex); } else { const [spin, hex] = [random() * 3, sacks[Math.floor(random() * 3)]]; if (!booths) chunk.put('sack', shapes.sack, 'cloth', place(gx, 1, gz, spin, .55, .38, .5), hex); } }
      }
      for (let q = 0; q < 3 * lively; q += 1) { const [gx, gz] = spot(along + (random() - .5) * w1 * .9, .5 + random() * .3); if (random() < .5) { const s = .8 + random() * .4; const hex = pots[Math.floor(random() * 4)]; if (!setProp(chunk, luckAt(gx, gz) < .5 ? 'jar' : 'vat', place(gx, 0, gz, s * 7, s, s, s))) chunk.put('pot', shapes.pot, 'pot', place(gx, 0, gz, 0, s, s, s), hex); } else { const [spin, hex] = [random() * 3, sacks[Math.floor(random() * 3)]]; if (!setProp(chunk, ['sack-pile', 'sack-open', 'basket-fruit', 'basket-greens'][Math.floor(luckAt(gx, gz, 3) * 4)], place(gx, 0, gz, turn))) chunk.put('sack', shapes.sack, 'cloth', place(gx, .28, gz, spin, .95, .7, .8), hex); } }
      // 幌子：宋以后写一个字，说卖什么（《清明上河图》里酒旗、药铺都写）；早先的只有颜色。
      if (random() < .5 * lively) { const [px, pz] = spot(along + w1 * .44, 1.2); const wine = luckAt(px, pz) < .5 && setProp(chunk, 'wine-flag', place(px, 0, pz, turn - Math.PI / 2)); if (!wine) chunk.put('stick', shapes.box, 'dark', place(px, 0, pz, turn, .1, 5.4, .1)); const [qx, qz] = spot(along + w1 * .44, 1.7); const hue1 = cloths[Math.floor(random() * 4)]; if (!wine && (era === 'song' || era === 'ming')) { const word = WORDS[trade][Math.floor(luckAt(px, pz, 5) * WORDS[trade].length)]; chunk.put(`word-${word}`, shapes.words[word], BANNER, place(qx, 4.1, qz, turn + Math.PI / 2, .95, 2.1, 1), hue1); } else if (!wine) chunk.put('flag', shapes.flag, 'flag', place(qx, 4, qz, turn + Math.PI / 2, .85, 2.5, 1), hue1); blocks.add(px, pz, .2, .2, 5.4); }
    }
  };

  // 各城独有的地标先立好，后盖的房子自己让开。
  const stood: Signed[] = []; const stand = (mark: Mark, x: number, z: number, turn: number) => setMark(mark, x, z, turn + (mark.turn ?? 0), { group, blocks, paints, lamps, signs: stood, small: rich?.small ?? true });
  marks.forEach((mark) => { const at = markAt(mark); if (at) stand(mark, at[0], at[1], 0); });
  // 城门前后的：正面朝城外。
  marks.forEach((mark) => { const door = mark.gate && doors.find(({ opening }) => opening.name === mark.gate); if (!door) return; const { run, at } = door; const turn = -Math.atan2(run.b[1] - run.a[1], run.b[0] - run.a[0]); const deep = (s: number) => [...cityRings, ...innerRings].filter((ring) => inRing(ring, at[0] + Math.sin(turn) * s * 9, at[1] + Math.cos(turn) * s * 9)).length; stand(mark, at[0], at[1], deep(1) > deep(-1) ? turn + Math.PI : turn); });

  const nearRow = besideRow(city, step); const { fronts: rowFronts, named: rowNamed } = rowShops(city, step, { group, blocks, paints, plot, lamps, small: rich?.small ?? true, later: queue?.add });

  // ---- 居民区 ----
  const lots = (chunk: Chunk, xs: number, xe: number, zs: number, ze: number, dir: 1 | -1, alley: number) => {
    const nx = Math.max(1, Math.round((xe - xs) / 18.5)); const nz = Math.max(1, Math.round((ze - zs) / 15.5)); const [hw, hd] = [(xe - xs) / nx, (ze - zs) / nz]; if (hw < 7 || hd < 8) return;
    for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) {
      const [x, z] = [xs + (i + .5) * hw, zs + (k + .5) * hd]; const d = hd - (nz > 1 ? alley : .3);
      if (busy(x, z, hw, d) || taken(x, z, hw - 1.4, d - 1.4, 0, .3)) continue;
      home(chunk, x, z, hw - .4, d, (k === (dir > 0 ? nz - 1 : 0) ? dir : k % 2 ? 1 : -1) as 1 | -1);
    }
  };
  cells.forEach((cell) => {
    const [x0, z0, w, d] = [cell.x, cell.y, cell.w, cell.h]; const chunk = fresh();
    if (cell.sides !== 'none') {
      // 坊：四面坊墙，里面十字街，一户挨一户。
      const [across, ring, cross] = [5.4, 3.2, cell.sides === 'all'];
      const cols = cross ? [[x0 + ring, x0 + w / 2 - across / 2], [x0 + w / 2 + across / 2, x0 + w - ring]] : [[x0 + ring, x0 + w - ring]];
      for (const [zs, ze, dir] of [[z0 + ring, z0 + d / 2 - across / 2, 1], [z0 + d / 2 + across / 2, z0 + d - ring, -1]]) for (const [xs, xe] of cols) lots(chunk, xs, xe, zs, ze, dir as 1 | -1, Math.round((ze - zs) / 15.5) > 2 ? 1.6 : .3);
      if (cross && !busy(x0 + w / 2 + 4.4, z0 + d / 2 + 4.4, 3, 3)) tree(chunk, shapes.tree, random, x0 + w / 2 + 4.4, z0 + d / 2 + 4.4, .8);
    } else {
      // 街巷敞开：临街是铺子，里头是一条条东西向的巷子。
      const share = open ? walk.shops ?? 0 : 0; const rows = Math.max(1, Math.round((d - 14) / 37)); const step1 = d / rows; const lanes = Array.from({ length: rows - 1 }, (_, i) => z0 + step1 * (i + 1));
      const fits = (turn: number) => (x: number, z: number, w1: number) => !busy(x, z, w1, 7, turn) && !taken(x, z, w1 - 1.4, 5.4, turn, .3);
      // 临着主街的一面一定是铺子。
      const front = (x: number, z: number, along: 'x' | 'z') => random() < share || (share > .5 && axis !== null && lineGap(axis, x, z) < lane + 16) || nearRow(x, z, along, (along === 'x' ? w : d) / 2);
      const [top, foot, left, right] = [front(x0 + w / 2, z0, 'x'), front(x0 + w / 2, z0 + d, 'x'), front(x0, z0 + d / 2, 'z'), front(x0 + w, z0 + d / 2, 'z')].map((on) => on && w > 20 && d > 20);
      if (top) shops(chunk, x0 + w / 2, z0, Math.PI, w, .55, fits(Math.PI)); if (foot) shops(chunk, x0 + w / 2, z0 + d, 0, w, .55, fits(0));
      const stops = [z0 + (top ? 7.5 : 0), ...lanes.flatMap((z) => [z - 2.7, z + 2.7]), z0 + d - (foot ? 7.5 : 0)];
      for (let i = 0; i < stops.length; i += 2) {
        const [zs, ze] = [stops[i], stops[i + 1]];
        if (left) shops(chunk, x0, (zs + ze) / 2, -Math.PI / 2, ze - zs, .55, fits(-Math.PI / 2)); if (right) shops(chunk, x0 + w, (zs + ze) / 2, Math.PI / 2, ze - zs, .55, fits(Math.PI / 2));
        lots(chunk, x0 + (left ? 7.4 : 0), x0 + w - (right ? 7.4 : 0), zs, ze, 1, .3);
      }
    }
    finish(chunk);
  });

  // ---- 院落、宫殿 ----
  /** 一排厢房：走近了能推门进去。 */
  const wing = (chunk: Chunk, x: number, z: number, w: number, d: number, h: number, turn: number) => { const walls = house(chunk, x, z, w, d, h, turn, 'row'); sites.push({ x, z, r: d / 2, solids: [blocks.add(x, z, w, d, EAVES * h, turn)], hide: [walls], fences: [], houses: [{ x, z, w, d, h, turn, front: ['window', 'window', 'door', 'window', 'window'], back: ['window', 'window', 'window'], room: 'office', skin: 'red' }] }); tentBlock(blocks, x, 0, z, turn, w, d, h); };
  /** 一处院落：围墙朝南开口，可以走进去；正殿和两厢。位置按这块地自己的朝向算。 */
  const court = (chunk: Chunk, f: Frame, lx: number, lz: number, w: number, d: number, grand: boolean, tiles: Paint) => {
    const [e, g] = [w / 2 - .4, d / 2 - .4]; const mouth = 4.6; const high = 2.8; const t = f.turn;
    const wall = (x: number, z: number, length: number, side: boolean) => { const [wx, wz] = f.at(lx + x, lz + z); const turn = t + (side ? Math.PI / 2 : 0); lowWall(chunk, wx, wz, length, turn, high); blocks.add(wx, wz, length, .5, high, turn); wallCap(wx, wz, length, turn, high); };
    wall(0, -g, w, false); wall(-e, 0, d - 1, true); wall(e, 0, d - 1, true);
    for (const s of [1, -1]) { const length = (w - mouth) / 2; wall(s * (mouth / 2 + length / 2), g, length, false); chunk.weld('wood', boxOf(.36, 3.3, .36), place(...lift(f.at(lx + (s * mouth) / 2, lz + g)), t)); }
    roof(chunk, place(...lift(f.at(lx, lz + g), 3.3), t), mouth + 2, 3, 1.1, false, tiles); { const [gx, gz] = f.at(lx, lz + g); roofBlock(blocks, era, gx, 3.3, gz, t, mouth + 2, 3, 1.1, false, 3.2); }
    const big = Math.max(8, Math.min(w * .56, 26)); const [hx, hz] = f.at(lx, lz - g + (grand ? 7.5 : 6));
    if (grand) hall(chunk, blocks, hx, 0, hz, big, Math.max(5, Math.min(9, d * .26)), 3.8, t, { over: 1.7, base: .8, columns: big > 15, tiles });
    else wing(chunk, hx, hz, big, 7, 3.4, t);
    if (w > 27) for (const s of [1, -1]) { const [x, z] = f.at(lx + s * (e - 4), lz + d * .1); wing(chunk, x, z, d * .42, 5, 2.8, t - (s * Math.PI) / 2); }
    if (random() < .7) for (const s of [1, -1]) { const [x, z] = f.at(lx + s * w * .14, lz + d * .16); tree(chunk, shapes.tree, random, x, z, .7 + random() * .3); }
  };
  const lift = ([x, z]: Point, y = 0): [number, number, number] => [x, y, z];
  const fitsIn = (ring: Point[], f: Frame, lx: number, lz: number, w: number, d: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]].every(([a, b]) => inRing(ring, ...f.at(lx + (a * w) / 2, lz + (b * d) / 2)));
  /** 一排排院落；够宽就中间留一条南北大道，middle 是大道偏离正中多少。 */
  const courts = ({ ring, zone, frame: f }: Live, road: number, grand: number, middle = 0) => {
    const [pad, street] = [Math.min(9, f.w * .13), Math.min(8, f.w * .12)]; const tiles: Paint = zone.kind === 'palace' ? royal : 'tile';
    const m = Math.max(1, Math.floor((f.d - pad * 2 + street) / 46)); const d = Math.min(60, (f.d - pad * 2 + street) / m - street); const single = f.w < 88 && !road;
    const columns: Array<[number, number]> = [];
    if (single) columns.push([0, Math.min(f.w - pad * 2, 56)]);
    else for (const s of [1, -1]) { const span = f.w / 2 - s * middle - road / 2 - pad; const n = Math.floor((span + street) / 48) || (span > 24 ? 1 : 0); const w = (span + street) / n - street; for (let i = 0; i < n; i += 1) columns.push([middle + s * (road / 2 + w / 2 + i * (w + street)), w]); }
    columns.forEach(([lx, w]) => { const chunk = fresh(); for (let k = 0; k < m; k += 1) { const lz = -f.d / 2 + pad + d / 2 + k * (d + street) + (m === 1 ? Math.max(0, (f.d - pad * 2 - d) / 2) : 0); const [x, z] = f.at(lx, lz);
      for (const scale of [1, .72]) { const [cw, cd] = [w * scale, d * scale]; if (cw < 17 || cd < 17 || !fitsIn(ring, f, lx, lz, cw + 5, cd + 5) || busy(x, z, cw, cd, f.turn, zone) || taken(x, z, cw + 1, cd + 1, f.turn)) continue; court(chunk, f, lx, lz, cw, cd, random() < grand, tiles); break; }
    } finish(chunk); });
  };
  /** 单独登记的一溜台阶细件。 */
  const treads = (x: number, z: number, way: number, wide: number, run: number, low: number, high: number, count: number) => { if (built) detail(x, z, run + 1, (bake) => flight((name, lx, ly, lz, turn1 = 0, sx = 1, sy = 1, sz = 1) => bake.put(name, place(lx, ly, lz, turn1, sx, sy, sz)), x, z, way, wide, run, low, high, count)); };
  /** 台基前后的台阶。 */
  const stairs = (chunk: Chunk, f: Frame, lx: number, lz: number, w: number, d: number, high: number) => { for (const s of [1, -1]) for (const side of era === 'song' || era === 'ming' ? [1, 0, -1] : [1, -1]) { for (let q = 0; q < 7; q += 1) chunk.weld('stone', boxOf(3.4, (high * (7 - q)) / 7, .45, 4), place(...lift(f.at(lx + side * w * .22, lz + s * (d / 2 + 2.1 + q * .45))), f.turn)); treads(...f.at(lx + side * w * .22, lz + s * (d / 2 + 1.875)), f.turn + (s > 0 ? 0 : Math.PI), 3.4, 3.15, 0, high, 7); blocks.add(...f.at(lx + side * w * .22, lz + s * (d / 2 + 3.45)), 3.4, 3.2, high, f.turn + (s > 0 ? 0 : Math.PI), 0, true); } };
  /** 石台：一层层往里收，四边有栏杆，走台阶上去。 */
  const planned = (live: Live, plan: PalacePlan) => {
    const { ring } = live; const rail = 1.05; let chunk = fresh();
    /** 御路石：台阶正中一块斜铺的大石，两边镶条石。走在上面和走台阶一样高低。 */
    const slope1 = (chunk1: Chunk, ramp: Deck, top: number, run: number) => { const s = ramp.ramp === 's' ? 1 : -1; const long = Math.hypot(run, top); const tip = new THREE.Matrix4().multiplyMatrices(place((ramp.x0 + ramp.x1) / 2, top / 2, (ramp.z0 + ramp.z1) / 2, s > 0 ? 0 : Math.PI), new THREE.Matrix4().makeRotationX(Math.atan2(top, run))); chunk1.weld('stone', boxOf(1.5, .22, long, 1.5).translate(0, .02, 0), tip); for (const e of [.86, -.86]) chunk1.weld('stone', boxOf(.2, .3, long + .1, 4).translate(e, .02, 0), tip); /* 云龙浮雕是示意 */ if (built) bits('dragon-slab').forEach(({ paint, shape }) => chunk1.weld(paint, shape, new THREE.Matrix4().multiplyMatrices(tip, place(0, .236, 0, 0, 1.5, 1, long)))); /* 远处就看得见，不等走近 */ };
    (plan.terraces ?? []).forEach(({ parts: list, levels, stairs: ways }) => {
      const step1 = levels > 2 ? 1.25 : .9; const inset = 1.15; /* 三层的大台子高一些；真的更高（太和殿三层台约八米），这里连街道一起缩过 */ const top = levels * step1; const run = top * 1.55;
      const ramps = ways.map(({ at, side, wide }): Deck => { const [x, z] = toWalk(at); return side === 's' ? { x0: x - wide / 2, x1: x + wide / 2, z0: z, z1: z + run, y: top, ramp: 's' } : { x0: x - wide / 2, x1: x + wide / 2, z0: z - run, z1: z, y: top, ramp: 'n' }; });
      for (let q = 0; q < levels; q += 1) {
        const grow = (levels - 1 - q) * inset; const y = q * step1;
        const rects = list.map(({ at, size }) => { const [x, z] = toWalk(at); return { x0: x - size[0] / 2 - grow, x1: x + size[0] / 2 + grow, z0: z - size[1] / 2 - grow, z1: z + size[1] / 2 + grow }; });
        rects.forEach((box, i) => {
          decks.push({ ...box, y: y + step1 }); const [w, d] = [box.x1 - box.x0, box.z1 - box.z0]; const [cx, cz] = [(box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2];
          chunk.weld('stone', boxOf(w, step1, d, 4), place(cx, y - i * .004, cz)); chunk.weld('stone', boxOf(w + .24, .14, d + .24, 4), place(cx, y + step1 - .2 - i * .004, cz)); if (built) plinth((name, lx, ly, lz, way = 0, sx = 1, sy = 1) => detail(cx + lx, cz + lz, .6, (bake) => bake.put(name, place(cx + lx, ly, cz + lz, way, sx, sy))), era, w, d, step1, y);
          // 栏杆：被别的台子、台阶盖住的地方断开。
          const open1 = (x: number, z: number) => rects.some((other, k) => k !== i && x > other.x0 - .1 && x < other.x1 + .1 && z > other.z0 - .1 && z < other.z1 + .1) || ramps.some((ramp) => x > ramp.x0 - .3 && x < ramp.x1 + .3 && z > ramp.z0 - .5 && z < ramp.z1 + .5);
          const line = (ax: number, az: number, bx: number, bz: number) => { const length = Math.hypot(bx - ax, bz - az); const n = Math.max(1, Math.round(length / 1.5)); for (let k = 0; k <= n; k += 1) { const [x, z] = [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]; if (open1(x, z)) continue; { const slot = chunk.put('post', shapes.post, 'stone', place(x, y + step1, z)); if (built) detail(x, z, .5, (bake) => bake.put(era === 'ming' ? 'baluster-cloud' : 'baluster-lotus', place(x, y + step1, z)), [slot]); } const [mx, mz] = [x + (bx - ax) / n / 2, z + (bz - az) / n / 2]; if (k < n && !open1(mx, mz) && !open1(x + (bx - ax) / n, z + (bz - az) / n)) { const way = ax === bx ? Math.PI / 2 : 0; const slot = chunk.put('rail', shapes.box, 'stone', place(mx, y + step1 + .12, mz, way, length / n, rail * .62, .13)); if (built) detail(mx, mz, .8, (bake) => bake.put('balustrade', place(mx, y + step1, mz, way, length / n - .24)), [slot]); } } };
          const e = .25; line(box.x0 + e, box.z1 - e, box.x1 - e, box.z1 - e); line(box.x0 + e, box.z0 + e, box.x1 - e, box.z0 + e); line(box.x0 + e, box.z0 + e, box.x0 + e, box.z1 - e); line(box.x1 - e, box.z0 + e, box.x1 - e, box.z1 - e);
        });
      }
      ramps.forEach((ramp) => { decks.push(ramp); if (era === 'ming' && levels > 2 && ramp.x1 - ramp.x0 > 4) slope1(chunk, ramp, top, run); const n = Math.round(top / .17); const s = ramp.ramp === 's' ? 1 : -1; const back = s > 0 ? ramp.z0 : ramp.z1; for (let k = 0; k < n; k += 1) chunk.weld('stone', boxOf(ramp.x1 - ramp.x0, (top * (n - k)) / n, run / n, 4), place((ramp.x0 + ramp.x1) / 2, 0, back + (s * run * (k + .5)) / n)); for (const e of [ramp.x0, ramp.x1]) chunk.weld('stone', bare(new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [run, 0], [run, .5], [0, top + .7]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: .3, bevelEnabled: false })), new THREE.Matrix4().multiplyMatrices(place(e, 0, back), new THREE.Matrix4().makeRotationY(s > 0 ? -Math.PI / 2 : Math.PI / 2)).multiply(place(0, 0, -.15))); });
    });
    finish(chunk);
    cornered((plan.walls ?? []).map(([p, q]) => [toWalk(p), toWalk(q)]), thickOf.fence).forEach(([a, b]) => { const run: Run = { a, b, kind: 'fence', openings: [] }; const c = fresh(); wallPiece(c, run, 0, runLength(run), royal === 'gold' ? 'redwall' : 'earth'); finish(c); });
    plan.halls.filter((item) => isLive(item, step)).forEach((item) => {
      const [x, z] = toWalk(item.at); const [w, d] = item.size; const c = fresh(); const y = deckAt(x, z); const turn = ((item.quarter ?? 0) * Math.PI) / 2;
      if (item.gate) gateHall(c, blocks, x, z, w, d, item.high ?? 4.4, royal);
      else hall(c, blocks, x, y, z, w, d, item.high ?? 3.8, turn, { tiers: item.tiers ?? 1, base: item.base ?? .34, over: item.plain ? 1 : Math.min(2.6, .9 + d * .17), columns: !item.plain, tiles: royal, room: item.tiers === 2 || w > 26 ? 'throne' : 'office' });
      if (item.yard) { const [yw, yd] = item.yard; const cz = z + yd / 2 - d / 2 - 2; const wall = (a: Point, b: Point) => { const run: Run = { a, b, kind: 'fence', openings: [] }; wallPiece(c, run, 0, runLength(run), royal === 'gold' ? 'redwall' : 'earth'); }; const [l, e, n, s] = [x - yw / 2, x + yw / 2, cz - yd / 2, cz + yd / 2]; cornered([[[l, n], [e, n]], [[l, n], [l, s]], [[e, n], [e, s]], [[l, s], [x - 1.7, s]], [[x + 1.7, s], [e, s]]], thickOf.fence).forEach(([a, b]) => wall(a, b)); roof(c, place(x, 2.9, s), 4.6, 2.4, .9, false, royal); }
      finish(c);
    });
    /** 让开的树照样走一遍随机数、占着位子，只是不画：后面的树、房子不跟着挪地方。 */ const ghosts: Point[] = [];
    (plan.trees ?? []).forEach(({ at, size, count }) => { const c = fresh(); const [cx, cz] = toWalk(at); for (let i = 0; i < count; i += 1) { const [x, z] = [cx + (random() - .5) * size[0], cz + (random() - .5) * size[1]]; if (!inRing(ring, x, z) || !blocks.free(x, z, 1.6) || ghosts.some(([gx, gz]) => Math.max(Math.abs(gx - x), Math.abs(gz - z)) < 1.85)) continue; const size1 = .6 + random() * .3; if (shaded(x, z)) { skipTree(random, size1); ghosts.push([x, z]); continue; } tree(c, shapes.tree, random, x, z, size1); blocks.add(x, z, .5, .5, 4); } finish(c); });
  };
  const deckAt = (x: number, z: number) => { let best = 0; for (const deck of decks) { if (x < deck.x0 || x > deck.x1 || z < deck.z0 || z > deck.z1) continue; best = Math.max(best, deck.ramp ? deck.y * (deck.ramp === 's' ? (deck.z1 - z) / (deck.z1 - deck.z0) : (z - deck.z0) / (deck.z1 - deck.z0)) : deck.y); } return best; };
  const decks: Deck[] = [];
  /** 小衙署：地方窄，摆不下几进院子，就一座正堂，两边各一排厢房。 */
  const office = ({ ring, zone, frame: f }: Live, /** 细长的院子，中间隔着城墙：前后各一座。 */ twin = false) => {
    const put = (chunk: Chunk, lx: number, lz: number, w: number, d: number, h: number, turn: number, grand: boolean, clear = 17, room = 2.2) => { const [x, z] = f.at(lx, lz); if (w < 5 || !fitsIn(ring, f, lx, lz, (turn ? d : w) + 3, (turn ? w : d) + 3) || busy(x, z, w + 2, d + 2, f.turn + turn, zone, clear) || taken(x, z, w + 1, d + 1, f.turn + turn, room)) return false; hall(chunk, blocks, x, 0, z, w, d, h, f.turn + turn, { base: grand ? .8 : .4, over: grand ? 1.6 : 1, tiles: tilesOf(zone), columns: grand }); return true; };
    const chunk = fresh(); let set = false; /* 四面开门、院子又小的，照常留空就一座也摆不下：挪到正中，离门近一点再试 */
    for (const [lz, clear] of twin ? [[-f.d * .26, 17], [f.d * .26, 17]] : [[-f.d * .14, 17], [0, 12.5]]) { if (twin) set = false; for (const k of [.62, .5, .38, .28]) if (!set && put(chunk, 0, lz, Math.min(26, f.w * k), Math.min(8, Math.max(4.6, f.w * k * .4)), 4, 0, true, clear)) set = true; }
    // 还是不行（院里伸着上城的马道）：摆一座三开间的，从正中往外一圈圈找平地，四周都留出能走人的空
    if (!set && !twin) { const gap = Math.max(2, Math.min(f.w, f.d) / 24); const spots: Point[] = []; for (let lx = 0; lx < f.w / 2; lx += gap) for (let lz = 0; lz < f.d / 2; lz += gap) for (const a of lx ? [1, -1] : [1]) for (const b of lz ? [1, -1] : [1]) spots.push([lx * a, lz * b]); spots.sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
      for (const w of [12, 10.5, 9]) if (!set) set = spots.some(([lx, lz]) => put(chunk, lx, lz, w, w * .5, 3.6, 0, true, 12.5, 2.4)); }
    for (const s of [1, -1]) for (const lz of f.d > 44 ? [.1, .34] : [.22]) put(chunk, s * (f.w / 2 - 5), f.d * lz, Math.min(11, f.d * .24), 3.6, 3, Math.PI / 2, false);
    finish(chunk);
  };
  const palace = (live: Live, plain = false) => {
    const { ring, zone, frame: f } = live;
    const plan = walk.plans?.find((item) => item.zone === zone.name && isLive(item, step)); if (plan) { planned(live, plan); return; }
    if (Math.min(f.w, f.d) < 36 || f.w * f.d < 1900) { // 单独一座殿
      const chunk = fresh(); /* 院子四十来米见方（建康的太初宫、昭明宫）：盖重檐大殿，门口站哪儿都看不全，改成单檐、二十来米宽 */ const tight = !plain && city.name === '建康' && f.w > 38 && f.d > 38; const w = tight ? 22 : Math.max(9, Math.min(f.w * .72, 44)); const d = Math.max(6, Math.min(f.d * .5, w * .5)); const high = plain ? .9 : tight ? 1.4 : 2.4; const [x, z] = f.at(0, -f.d * .08);
      hall(chunk, blocks, x, 0, z, w, d, plain ? 3.8 : tight ? 4.2 : 5.4, f.turn, { tiers: plain || tight ? 1 : 2, base: high, over: plain || tight ? 1.8 : 2.6, tiles: tilesOf(zone), room: plain ? 'temple' : 'throne' }); if (!plain && w > 20) stairs(chunk, f, 0, -f.d * .08, w, d, high);
      if (plain && f.d > 26) for (const s of [1, -1]) { const [tx, tz] = f.at(s * f.w * .28, f.d * .3); if (shaded(tx, tz)) skipTree(random, .8); else tree(chunk, shapes.tree, random, tx, tz, .8); }
      finish(chunk); return;
    }
    // 正殿对着正门：找这块地南面的门。
    const door = doors.filter(({ opening }) => opening.kind === 'palace').map(({ at, opening }) => { const [dx, dz] = [at[0] - f.x, at[1] - f.z]; const [c, s] = [Math.cos(f.turn), Math.sin(f.turn)]; return { lx: dx * c - dz * s, lz: dx * s + dz * c, named: Boolean(opening.name) }; }).filter(({ lx, lz }) => Math.abs(lz - f.d / 2) < Math.max(8, f.d * .08) && Math.abs(lx) < f.w * .4).sort((p, q) => Number(q.named) - Number(p.named))[0];
    const middle = door?.lx ?? 0; const road = f.w < 100 ? f.w - 12 : Math.min(96, f.w * .34);
    // 中轴：前面最大的一座重檐大殿，后面几座依次小一些，前头都是空场。
    const count = Math.max(1, Math.min(4, Math.round(f.d / 68))); const main = Math.min(plain ? 30 : 58, road * .66);
    let set = false; /** 摆一座：从大到小试，摆得下就停。 */
    const raise = (i: number, lz: number, scales: number[], clear = 17) => {
      const chunk = fresh(); const k = [1, .8, .66, .56][i];
      for (const scale of scales) {
        const w = main * k * scale; const d = w * .4; const [x, z] = f.at(middle, lz); if (w < 9 || !fitsIn(ring, f, middle, lz, w + 14, d + 16) || busy(x, z, w + 6, d + 8, f.turn, zone, clear) || taken(x, z, w + 6, d + 10, f.turn)) continue;
        const base = plain ? 1 : 2.6 * k;
        hall(chunk, blocks, x, 0, z, w, d, plain ? 4.2 : 6.2 * (.6 + k * .4), f.turn, { tiers: i < 2 && !plain ? 2 : 1, base, over: plain ? 2 : 3, tiles: tilesOf(zone), room: plain ? 'temple' : i < 2 ? 'throne' : 'office' }); if (!plain) stairs(chunk, f, middle, lz, w, d, base);
        const wing = Math.min(16, w * .34); for (const s of [1, -1]) { const lx = middle + s * (w / 2 + 9 + wing / 2); const [wx, wz] = f.at(lx, lz + 2); if (wing > 6 && fitsIn(ring, f, lx, lz + 2, wing + 8, 14) && !busy(wx, wz, wing + 4, 12, f.turn, zone, clear)) hall(chunk, blocks, wx, 0, wz, wing, 8, 4, f.turn, { base: 1.4 * k, over: 1.6, tiles: royal }); }
        set = true; break;
      }
      finish(chunk);
    };
    for (let i = 0; i < count; i += 1) raise(i, f.d / 2 - f.d * ((i + .62) / (count + .12)), [1, .7, .5]);
    if (!set) raise(0, 0, [1, .85, .7, .5], 12.5); // 前后两座门离得近，照常留空就一座也摆不下：挪到正中，离门近一点再试
    if (f.w >= 100) courts(live, road, .8, middle);
  };

  /** 市：大的「井」字街隔成九块，小的十字街四块，每块四边都是朝街的铺子；最大的市中间一块是市楼。 */
  const market = ({ ring, zone, frame: f }: Live) => {
    const middle = onAvenue(city, step, ring); const parted = marketParts(f.w, f.d, middle); const facing = middle && open; /* 大街穿过的夜市：铺子沿大街一溜排开，门朝大街 */ const nx = parted.nx; const nz = facing ? 1 : parted.nz; const walled = !open; const pad = walled ? 6.5 : 1.5; const [sx, sz] = [middle ? lane * 2 : 9, 9];
    const cut = (size: number, n: number, street: number) => Array.from({ length: n }, (_, i): [number, number] => [-size / 2 + (size * i) / n + (i ? street / 2 : pad), -size / 2 + (size * (i + 1)) / n - (i < n - 1 ? street / 2 : pad)]);
    cut(f.w, nx, sx).forEach(([xa, xb], i) => cut(f.d, nz, sz).forEach(([za, zb], j) => {
      const chunk = fresh(); const [lx, lz, w, d] = [(xa + xb) / 2, (za + zb) / 2, xb - xa, zb - za]; const [cx, cz] = f.at(lx, lz);
      if (walled && nx === 3 && nz === 3 && i === 1 && j === 1) {
        // 市楼：管市的官员在这里击鼓开市、散市。
        chunk.weld('stone', boxOf(20, .8, 20, 4), place(cx, 0, cz, f.turn)); chunk.weld('earth', boxOf(13, 6, 13), place(cx, .8, cz, f.turn)); blocks.add(cx, cz, 20, 20, .8, f.turn); blocks.add(cx, cz, 13, 13, 6.8, f.turn);
        hall(chunk, blocks, cx, 6.8, cz, 10, 10, 3.8, f.turn, { bays: 3, base: .4, over: 2, tiers: 2, shell: true });
        for (const a of [1, -1]) for (const b of [1, -1]) tree(chunk, shapes.tree, random, ...f.at(lx + a * (w / 2 - 4), lz + b * (d / 2 - 4)), 1);
        finish(chunk); return;
      }
      const fits = (turn: number) => (x: number, z: number, w1: number) => !spread(x, z, w1, 6.6, turn, (px, pz) => nearRiver(px, pz, 4.4) || heavyDoors.some(({ at }) => Math.hypot(at[0] - px, at[1] - pz) < 17) || zones.some((other) => other.zone !== zone && !other.zone.back && inBox(other.box, px, pz) && inRing(other.ring, px, pz))) && !taken(x, z, w1 - 1.4, 5.4, turn, .3);
      const row = (ax: number, az: number, turn: number, length: number) => { if (length > 6) shops(chunk, ...f.at(ax, az), f.turn + turn, length, 1, fits(f.turn + turn)); };
      if (facing && Math.min(w, d) > 20) { const [near, away] = i ? [xa, xb] : [xb, xa]; const s = i ? -1 : 1; row(near, lz, (s * Math.PI) / 2, d); row(away, lz, (-s * Math.PI) / 2, d - 14); row(lx - s * 3.5, zb, 0, w - 7); row(lx - s * 3.5, za, Math.PI, w - 7); if (w > 16 && d > 16) blocks.add(cx, cz, w - 13, d - 13, 5, f.turn).crowd = true; }
      else if (Math.min(w, d) < 15) { row(lx, zb, 0, w); if (d > 13.5) row(lx, za, Math.PI, w); }
      else { row(lx, zb, 0, w); row(lx, za, Math.PI, w); row(xb, lz, Math.PI / 2, d - 14); row(xa, lz, -Math.PI / 2, d - 14); if (random() < .8 && w > 20 && d > 20) tree(chunk, shapes.tree, random, cx, cz, .9); if (w > 16 && d > 16) blocks.add(cx, cz, w - 13, d - 13, 5, f.turn).crowd = true; }
      finish(chunk);
    }));
  };
  /** 高台：夯土或砖台，台上起楼。 */
  const platform = (chunk: Chunk, x: number, z: number, w: number, d: number, high: number, turn: number, tiles: Paint, tiers = 2) => { chunk.weld('stone', boxOf(w + 2, .8, d + 2, 4), place(x, 0, z, turn)); chunk.weld(look.outer, boxOf(w, high, d), place(x, .8, z, turn)); chunk.weld('stone', boxOf(w + .5, .4, d + .5, 4), place(x, high + .8, z, turn)); hall(chunk, blocks, x, high + 1.2, z, w * .72, d * .62, 4, turn, { base: .3, over: 1.9, tiers, tiles, shell: true }); blocks.add(x, z, w + 2, d + 2, .8, turn); blocks.add(x, z, w + .4, d + .4, high + 1.2, turn); };
  /** 把一片墙翻过来，做朝里的那一面。 */
  const inward = (geometry: THREE.BufferGeometry) => { const index = geometry.index!; for (let k = 0; k < index.count; k += 3) { const [a, c] = [index.getX(k), index.getX(k + 2)]; index.setX(k, c); index.setX(k + 2, a); } const normal = geometry.attributes.normal; for (let k = 0; k < normal.count; k += 1) normal.setXYZ(k, -normal.getX(k), -normal.getY(k), -normal.getZ(k)); return geometry; };
  /** 圆殿里面：南面一对门，一圈墙，四根大柱，正中供案。 */
  const roundRoom = (chunk: Chunk, x: number, z: number, r: number, y: number, h: number, gap: number) => {
    const edge = r * Math.cos(gap / 2); const n = 16; for (let k = 0; k < n; k += 1) { const a = gap / 2 + ((k + .5) * (Math.PI * 2 - gap)) / n; blocks.add(x + Math.sin(a) * r, z + Math.cos(a) * r, (r * (Math.PI * 2 - gap)) / n + .1, .3, y + h, a, y); }
    chunk.weld('redwall', boxOf(2.5, h - 2.9, .2), place(x, y + 2.9, z + edge)); blocks.doors.push(doorPair(blocks, place(x, 0, z + edge), [-1.2, 1.2, y + .02, y + 2.9], .3, (s, matrix) => [chunk.put(`round${s}`, boardLeaf(s), 'timber', new THREE.Matrix4().multiplyMatrices(matrix, new THREE.Matrix4().makeScale(1, 1, .08)), 0x7c2a20)]));
    if (r > 5) for (let k = 0; k < 4; k += 1) { const a = Math.PI / 4 + (k * Math.PI) / 2; const [px, pz] = [x + Math.sin(a) * r * .5, z + Math.cos(a) * r * .5]; chunk.weld('wood', new THREE.CylinderGeometry(.34, .38, h, 12, 1, true).translate(0, y + h / 2, 0), place(px, 0, pz)); blocks.add(px, pz, .6, .6, y + h, 0, y); }
    furnish(chunk, 'temple', place(x, 0, z), y, r * 1.2, r * 1.3, (lx, lz, w, d, high, low = 0) => blocks.add(x + lx, z + lz, w, d, y + high, 0, y + low));
  };
  /** 圆殿：一圈柱子，几重圆攒尖顶。 */
  const roundHall = (chunk: Chunk, x: number, z: number, r: number, eaves: number, tiles: Paint) => { let [y, q] = [0, r]; for (let i = 0; i < 3; i += 1) { chunk.weld('stone', new THREE.CylinderGeometry(r * (1.9 - i * .28), r * (1.95 - i * .28), .8, 40).translate(0, y + .4, 0), place(x, 0, z)); y += .8; layer(x, z, r * (3.8 - i * .56), y, 0, true); climbUp(chunk, x, z, r * (1.9 - i * .28) * .924, Math.max(.9, Math.min(1.35, r * .24)), 0, y - .8, y); } for (let i = 0; i < eaves; i += 1) { const h = i ? 1.8 : 4.6; const gap = i ? 0 : 2 * Math.asin(1.2 / q); const ring = () => new THREE.CylinderGeometry(q, q, h, 28, 1, true, gap / 2, Math.PI * 2 - gap).translate(0, y + h / 2, 0); chunk.weld('redwall', ring(), place(x, 0, z)); if (!i) { chunk.weld('redwall', inward(ring()), place(x, 0, z)); roundRoom(chunk, x, z, q, y, h, gap); } for (let k = i ? 0 : 1; k < 12; k += 1) { const a = (k * Math.PI) / 6; chunk.weld('dark', boxOf(i ? .5 : 1.3, h * .72, .12), place(x + Math.sin(a) * q, y + .1, z + Math.cos(a) * q, a)); } y += h; const last = i === eaves - 1; const rise = last ? q * .8 : 1.3; chunk.weld(tiles, new THREE.CylinderGeometry(last ? .25 : q * .8, q * 1.3, rise, 32, 1, true).translate(0, y + rise / 2, 0), place(x, 0, z)); chunk.weld('under', new THREE.CircleGeometry(q * 1.29, 28).rotateX(Math.PI / 2).translate(0, y, 0), place(x, 0, z)); const hub = last ? .25 : q * .8; blocks.roof(x, z, q * 2.6, q * 2.6, 0, y - .1, y + rise, { eave: y, half: hub, round: true }); y += rise * .85; q *= .76; if (!last) blocks.roof(x, z, q * 2, q * 2, 0, y, y + 1.8, { eave: y + 1.8, half: q, round: true }); } chunk.weld('gold', new THREE.SphereGeometry(.55, 12, 10).translate(0, y + .8, 0), place(x, 0, z)); };
  /** 方坛：几层石台。 */
  const terrace = (chunk: Chunk, x: number, z: number, side: number, turn: number, round = false) => { for (let i = 0; i < 3; i += 1) { const s = side * (1 - i * .24); chunk.weld('stone', round ? new THREE.CylinderGeometry(s / 2, s / 2 + .15, .8, 36).translate(0, .4, 0) : boxOf(s, .8, s, 4), place(x, i * .8, z, turn)); layer(x, z, s, (i + 1) * .8, turn, round); climbUp(chunk, x, z, (s / 2) * (round ? .924 : 1), Math.min(1.35, side * .12), turn, i * .8, (i + 1) * .8); } };
  /** 坛的一层：能站上去。圆的用四个斜着叠的长方形凑成八边形。 */
  const layer = (x: number, z: number, side: number, top: number, turn: number, round: boolean) => { if (!round) blocks.add(x, z, side, side, top, turn); else for (let q = 0; q < 4; q += 1) blocks.add(x, z, side * .924, side * .383, top, turn + (q * Math.PI) / 4); };
  /** 台子一层的四面台阶，从 low 上到 high；edge 是这层的边离中心多远。 */
  const climbUp = (chunk: Chunk, x: number, z: number, edge: number, run: number, turn: number, low: number, high: number) => { for (let q = 0; q < 4; q += 1) { const way = turn + (q * Math.PI) / 2; const [fx, fz] = [Math.sin(way), Math.cos(way)]; for (let k = 0; k < 5; k += 1) { const at = edge + ((k + .5) * run) / 5; chunk.weld('stone', boxOf(3, ((high - low) * (5 - k)) / 5, run / 5, 4), place(x + fx * at, low, z + fz * at, way)); } treads(x + fx * edge, z + fz * edge, way, 3, run, low, high, 5); blocks.add(x + fx * (edge + run / 2), z + fz * (edge + run / 2), 3, run, high, way, low, true); } };
  const grove = (chunk: Chunk, ring: Point[], box: number[], count: number, size = .8) => { for (let i = 0; i < count; i += 1) { const [x, z] = [box[0] + random() * (box[2] - box[0]), box[1] + random() * (box[3] - box[1])]; if (!inRing(ring, x, z) || lineGap(ring, x, z, true) < 3 || !blocks.free(x, z, 2.6) || nearRiver(x, z, 2) || inWater(x, z)) continue; const size1 = size + random() * .4; if (shaded(x, z)) { skipTree(random, size1); continue; } tree(chunk, shapes.tree, random, x, z, size1); blocks.add(x, z, .5, .5, 4); } };

  const order = ['tower', 'altar', 'round-altar', 'pagoda'];
  [...zones].sort((p, q) => Number(order.includes(q.zone.build ?? '')) - Number(order.includes(p.zone.build ?? '')) || ringArea(p.ring) - ringArea(q.ring)).forEach((live) => {
    const { zone, ring, frame: f, box } = live; const chunk = fresh(); const build = zone.build ?? ''; const wide = Math.min(f.w, f.d);
    const mine = marks.filter((mark) => mark.zone === zone.name); if (mine.length) { mine.forEach((mark) => { if (!mark.at) stand(mark, ...f.at(0, 0), f.turn); }); grove(chunk, ring, box, mine.reduce((sum, mark) => sum + (mark.trees ?? 0), 0)); finish(chunk); return; }
    const sacred: Paint = zone.kind === 'temple' && royal === 'gold' ? 'gold' : 'tile';
    if (zone.kind === 'water') {
      if (!other?.net) plate(ring, .06, 'lake'); if (zone.name === '金明池') jinmingBank({ ring, step, blocks, trees: shapes.tree, plot, signs: stood, busy: (x, z, r) => busy(x, z, r * 2, r * 2, 0, zone) || inWater(x, z) });
      if (!zone.bare) ring.filter((_, i) => i % Math.max(2, Math.round(ring.length / 60)) === 0).forEach(([x, z]) => { const [cx, cz] = ringCenter(ring); const [dx, dz] = [x - cx, z - cz]; const r = Math.hypot(dx, dz); const shy = zone.name === '金明池' && dx > 0 && dz > 0 ? 11 : 0; /* 看池子就站在东南角，这棵让开些 */ const [tx, tz] = [x + (dx / r) * (4 + random() * 5) + shy, z + (dz / r) * (4 + random() * 5)]; if (blocks.free(tx, tz, 3) && !busy(tx, tz, 2, 2, 0, zone) && !inWater(tx, tz)) tree(chunk, shapes.tree, random, tx, tz, .8 + random() * .4); });
    } else if (zone.kind === 'hill' || zone.kind === 'bridge') return;
    else if (build === 'tower' && zone.kind === 'court' && f.w * f.d > 3000) { const before = blocks.count; courts(live, 0, .5); if (blocks.count === before) office(live, f.d > f.w * 2); }
    else if (build === 'tower') { const twin = zone.kind === 'temple' && f.d > f.w * 1.4; const high = zone.kind === 'palace' ? 12 : 7.5; for (const s of twin ? [1, -1] : [0]) platform(chunk, ...f.at(0, (s * f.d) / 3), Math.max(9, f.w * .82), Math.max(8, twin ? f.d * .32 : f.d * .82), high, f.turn, royal); }
    else if (zone.tower || build === 'pagoda') {
      const tower = zone.tower ?? { floors: 7, look: 'brick' as const }; const side = tower.side ?? Math.max(11, Math.min(25, f.w * .42, f.d * .56)); const small = wide < 26; const [x, z] = f.at(0, small ? 0 : f.d > 52 ? f.d * .1 : -f.d * .06); // 塔在前，佛殿在后
      towers.push({ ...towerHouse(chunk, blocks, x, z, side, tower, f.turn, royal), name: zone.name, text: zone.text });
      if (!small) { if (f.d > 52) { const [hx, hz] = f.at(0, -f.d * .36); hall(chunk, blocks, hx, 0, hz, Math.min(18, f.w * .4), 7, 3.6, f.turn, { over: 1.7, base: .7, room: 'temple' }); } for (let i = 0; i < 8; i += 1) { const [lx, lz] = [(i % 2 ? 1 : -1) * Math.min(f.w / 2 - 3, side * .75 + 3.5), -f.d / 2 + 5 + ((f.d - 10) * Math.floor(i / 2)) / 3]; const [tx, tz] = f.at(lx, lz); if (blocks.free(tx, tz, 2)) tree(chunk, shapes.tree, random, tx, tz, .9); } }
    } else if (build === 'round-altar') {
      const [cx, cz] = f.at(0, 0); if (wide < 30) roundHall(chunk, cx, cz, Math.max(4, wide * .24), 1, royal);
      else if (wide < 90) { roundHall(chunk, cx, cz, Math.min(9, wide * .17), 2, royal); grove(chunk, ring, box, 26); } // 明堂辟雍一类
      else { roundHall(chunk, ...f.at(0, -f.d * .27), 11, 3, royal); const [hx, hz] = f.at(0, -f.d * .02); hall(chunk, blocks, hx, 0, hz, 14, 8, 4, f.turn, { over: 1.8, base: 1, tiles: royal, room: 'temple' }); terrace(chunk, ...f.at(0, f.d * .27), 28, f.turn, true); const walk0 = f.at(0, -f.d * .2); const walk1 = f.at(0, f.d * .22); plate([[walk0[0] - 4, walk0[1]], [walk0[0] + 4, walk0[1]], [walk1[0] + 4, walk1[1]], [walk1[0] - 4, walk1[1]]], .02, 'stone', 8); grove(chunk, ring, box, 240, .8); }
    } else if (build === 'altar') {
      if (city.name === '汉长安') { // 十一座同样的院子排成三排，南边正中一座大的
        [[-1.5, -1], [-.5, -1], [.5, -1], [1.5, -1], [-1, 0], [0, 0], [1, 0], [-1.5, 1], [-.5, 1], [.5, 1], [1.5, 1]].forEach(([i, k]) => { const [x, z] = f.at((i * f.w) / 4.3, (k * f.d) / 3.5); hall(chunk, blocks, x, 0, z, 15, 15, 4.2, f.turn, { over: 1.8, base: 1.6, tiers: 2, room: 'temple' }); }); grove(chunk, ring, box, 60);
      } else { const [x, z] = f.at(0, wide > 60 ? f.d * .1 : 0); terrace(chunk, x, z, Math.max(9, Math.min(26, wide * .5)), f.turn); if (wide > 60) { hall(chunk, blocks, ...lift(f.at(0, -f.d * .26)), Math.min(24, f.w * .3), 9, 4, f.turn, { over: 1.9, base: 1, tiles: sacred, room: 'temple' }); grove(chunk, ring, box, 110, .8); } }
    } else if (zone.kind === 'palace') { if (zone.back) courts(live, Math.min(26, f.w * .12), .8); else palace(live); }
    else if (zone.kind === 'court' && build === 'none') { // 粮仓：一排排圆窖，上面盖草顶
      for (let x = -f.w / 2 + 9; x < f.w / 2 - 7; x += 10) for (let z = -f.d / 2 + 9; z < f.d / 2 - 7; z += 10) { const [px, pz] = f.at(x, z); if (!blocks.free(px, pz, 4) || busy(px, pz, 6, 6, 0, zone)) continue; chunk.put('drum', shapes.drum, 'white', place(px, 0, pz, 0, 2.7, .7, 2.7)); chunk.put('cone', shapes.cone, 'thatch', place(px, .7, pz, 0, 3.4, 2.7, 3.4)); blocks.roof(px, pz, 5.4, 5.4, 0, 0, .7, { eave: .7, half: 2.7, round: true }); blocks.roof(px, pz, 6.8, 6.8, 0, .7, 3.4, { eave: .7, half: .05, round: true }); }
    } else if (isFort(city.name, zone.name)) { /* 整座城在石头山上，山不算占着的地 */ fort({ chunk, blocks, f, drum: shapes.drum, cone: shapes.cone, ok: (x, z, w, d) => !taken(x, z, w, d, f.turn, 1) && !spread(x, z, w, d, f.turn, (px, pz) => !inRing(ring, px, pz) || lineGap(ring, px, pz, true) < 7 || nearRiver(px, pz, 4.4) || heavyDoors.some(({ at }) => Math.hypot(at[0] - px, at[1] - pz) < 19)) });
    } else if (zone.kind === 'court') { const before = blocks.count; courts(live, f.w > 130 ? 16 : 0, .35); if (blocks.count === before) office(live); }
    else if (zone.kind === 'ward') courts(live, 0, .8);
    else if (zone.kind === 'market') market(live);
    else if (zone.kind === 'temple') palace(live, true);
    else if (build === 'none') { const [x, z] = f.at(0, 0); for (let i = 0; i < 3; i += 1) chunk.weld('earth', boxOf(f.w * (1 - i * .24), 1.7, f.d * (1 - i * .2)), place(x, i * 1.6, z, f.turn + i * .05)); for (let i = 0; i < 3; i += 1) blocks.add(x, z, f.w * (1 - i * .24), f.d * (1 - i * .2), i * 1.6 + 1.7, f.turn + i * .05); }
    else if (zone.kind === 'garden') {
      // 园林：一汪水、几块叠石、一座亭子，其余是树。
      if (wide > 34 && !busy(f.x, f.z, wide * .5, wide * .4, f.turn, zone)) { const pond = smoothRing(Array.from({ length: 8 }, (_, i): Point => { const a = (i * Math.PI) / 4; const r = 1 + (i % 2 ? -.16 : .1); return f.at(-f.w * .08 + Math.cos(a) * Math.min(32, f.w * .2) * r, Math.sin(a) * Math.min(20, f.d * .22) * r); }), 4); pool(pond); plate(pond, .06, 'water'); }
      const [px, pz] = f.at(f.w * .27, -f.d * .12); if (!busy(px, pz, 12, 12, f.turn, zone) && blocks.free(px, pz, 7)) hall(chunk, blocks, px, 0, pz, Math.min(11, f.w * .2), 6.5, 3.4, f.turn, { over: 1.7, base: .9, tiles: royal });
      for (let i = 0; i < Math.min(9, wide / 6); i += 1) {
        let [rx, rz] = f.at((random() - .5) * f.w * .7, (random() - .5) * f.d * .7); const mid = Math.hypot(rx - f.x, rz - f.z); if (mid < 9 && wide > 30) { const k = (9 + mid * .5) / Math.max(.1, mid); [rx, rz] = [f.x + (rx - f.x) * k, f.z + (rz - f.z) * k]; } // 园子正中是「直接过去」落脚的地方，石头让开
        if (!blocks.free(rx, rz, 3) || busy(rx, rz, 3, 3, 0, zone) || inWater(rx, rz) || !inRing(ring, rx, rz)) continue; const s = 1 + random() * 1.6; const spin = random() * 6;
        if (!hasProps()) chunk.put('rock', shapes.tree.bush, 'stone', place(rx, s * .3, rz, spin, s, s * 1.4, s)); else gardenRock(chunk, rx, rz, spin, s, era); blocks.add(rx, rz, 1.5 + s * .35, 1.5 + s * .35, 2);
      }
      grove(chunk, ring, box, Math.min(260, Math.round(ringArea(ring) / 42)));
    }
    finish(chunk);
  });

  // ---- 大街 ----
  if (axis) {
    const [a, b] = axis; const length = Math.hypot(b[0] - a[0], b[1] - a[1]); const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]; const turn = -Math.atan2(uz, ux); const { trees = true, ditch = true, paved = false } = walk.avenue ?? {};
    const side = (at: number, off: number): Point => [a[0] + ux * at - uz * off, a[1] + uz * at + ux * off];
    plate([side(0, -lane - 5), side(0, lane + 5), side(length, lane + 5), side(length, -lane - 5)], .002, 'ground');
    if (paved) plate([side(0, -5), side(0, 5), side(length, 5), side(length, -5)].map(([x, z]): Point => [x, z]), .016, 'stone', 7);
    // 街市敞开的城，主街两边一家挨一家都是铺子；隔一段留个巷口。
    if (open && (walk.shops ?? 0) > .5) for (const s of [1, -1]) for (let at = 14; at < length - 14; at += 34) {
      const [cx, cz] = side(at + 14, s * (lane + 1.4)); const chunk = fresh();
      const turnTo = Math.atan2(uz * s, -ux * s);
      shops(chunk, cx, cz, turnTo, 28, .9, (x, z, w1) => !busy(x, z, w1, 6, turnTo) && !taken(x, z, w1 - 1.4, 5.4, turnTo, .3)); finish(chunk);
    }
    // 地标跟前不种树，免得挡住。
    const sights = marks.flatMap((mark) => { const at = markAt(mark) ?? (mark.gate && !mark.bare ? doors.find(({ opening }) => opening.name === mark.gate)?.at : null); return at ? [[at[0], at[1], mark.gate ? 24 : 13]] : []; });
    const clear = (x: number, z: number, r: number) => !sights.some(([mx, mz, far]) => Math.hypot(mx - x, mz - z) < far) && blocks.free(x, z, r) && !nearRiver(x, z, 3) && !inWater(x, z) && !doors.some(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 6.5);
    /** 汴京的御沟是砖石砌的，别的城是土沟。 */ const dug0 = era !== 'song' && era !== 'ming'; const street = { a, ux, uz };
    const sideDoors = doors.filter(({ opening }) => opening.kind === 'ward').flatMap(({ at }): Array<[number, number]> => { const [px, pz] = [at[0] - a[0], at[1] - a[1]]; const off = -px * uz + pz * ux; return Math.abs(Math.abs(off) - lane) < 6 ? [[px * ux + pz * uz, Math.sign(off)]] : []; });
    let chunk = fresh();
    for (let at = 4, i = 0; at < length - 6; at += 9, i += 1) {
      for (const s of [1, -1]) {
        const gap = i % 7 === 6; // 隔一段留个口子，过街用
        const [dx, dz] = side(at, s * (lane - 1.9)); const mid = s * (lane - 1.9); if (ditch && !gap && clear(dx, dz, 1.6)) {
          if (dug0) { // 土沟：碰上坊门就断开，堆一道土坡过去
            const cuts = sideDoors.filter(([g, k]) => k === s && Math.abs(g - at) < 4.5 + 2.4).map(([g]) => g).sort((p, q) => p - q); let from = at - 4.5; let shut = i === 0; cuts.forEach((g) => { earthDitch(chunk, street, from, Math.max(from, g - 2.4), mid, [shut, true]); from = Math.max(from, g + 2.4); shut = true; if (Math.abs(g - at) <= 4.5) overDitch(chunk, street, g, 5.2, mid); }); earthDitch(chunk, street, from, at + 4.5, mid, [shut || i % 7 === 0, i % 7 === 5]);
          } else { for (const e of [-.7, .7]) chunk.weld('stone', boxOf(9, .2, .28, 4), place(...lift(side(at, s * (lane - 1.9 + e))), turn)); chunk.weld('water', boxOf(9, .05, 1.15), place(dx, 0, dz, turn)); }
        } else if (ditch && dug0 && gap && clear(dx, dz, 1.6)) overDitch(chunk, street, at, 9.4, mid);
        const [tx, tz] = side(at, s * (lane - 4.2)); if (trees && !gap && clear(tx, tz, 1.8)) { tree(chunk, shapes.tree, random, tx, tz, .95 + random() * .25); blocks.add(tx, tz, .5, .5, 4.6); crowns.push([tx, tz]); if (dug0) treeRing(chunk, tx, tz); }
      }
      if (i % 9 === 8) { finish(chunk); chunk = fresh(); }
    }
    finish(chunk);
    // 城门外接一条大路。
    const out = other ? 7 : 300; plate([side(length + 6, -9), side(length + 6, 9), side(length + out, 9), side(length + out, -9)], .005, 'ground');
  }

  // ---- 河和桥 ----
  const bridges: Bridge[] = [...(dug?.bridges ?? []), ...(other?.bridges ?? [])]; bridges.forEach((bridge) => { const mark = marks.find((one) => bridge.name && one.bridge === bridge.name); if (mark?.rise) { bridge.rise = mark.rise; bridge.wide = 8; } }); // 城外的浮桥也照地标模型的高矮宽窄
  const onBridge = (x: number, z: number) => bridges.find((bridge) => { const [dx, dz] = [x - bridge.x, z - bridge.z]; const [c, s] = [Math.cos(bridge.turn), Math.sin(bridge.turn)]; return Math.abs(dx * c - dz * s) < bridge.length / 2 && Math.abs(dx * s + dz * c) < bridge.wide / 2 - .3; });
  rivers.forEach(({ line, half, float }) => {
    const along = [0]; for (let i = 1; i < line.length; i += 1) along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const total = along[along.length - 1]; const spot = (s: number) => { let i = 1; while (i < line.length - 1 && along[i] < s) i += 1; const t = (s - along[i - 1]) / (along[i] - along[i - 1] || 1); const [p, q] = [line[i - 1], line[i]]; return { x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, way: Math.atan2(q[1] - p[1], q[0] - p[0]) }; };
    const bank = (s: number, off: number): Point => { const h = 2; const [p, q] = [spot(Math.max(0, s - h)), spot(Math.min(total, s + h))]; const way = Math.atan2(q.z - p.z, q.x - p.x); const at = spot(s); return [at.x - Math.sin(way) * off, at.z + Math.cos(way) * off]; };
    /** 架桥：两头落脚的地方要空着。wide 是桥面多宽。 */
    const span = (s: number, wide: number, name?: string, way?: number, force = false, beam = false) => {
      const at = spot(s); const turn = way ?? -(at.way + Math.PI / 2); const slant = Math.abs(Math.sin(at.way + turn)) || 1; const length = (half * 2) / Math.max(.5, slant) + (beam ? RAMP * 2 : 7); const [c, k] = [Math.cos(turn), Math.sin(turn)];
      const foot = (l: number, m: number) => [at.x + l * c + m * k, at.z - l * k + m * c] as const;
      if (!force) for (const l of [-1, -.8, 0, .8, 1]) for (const m of [-1, 0, 1]) if (!blocks.free(...foot((l * (length + 3)) / 2, (m * wide) / 2), .8)) return false;
      if (bridges.some((other) => Math.hypot(other.x - at.x, other.z - at.z) < 24)) return false;
      const boats = !name && !beam && wide < 6 && float; bridges.push({ x: at.x, z: at.z, turn, length, wide, beam, float: boats ? boats.part : undefined, rise: boats ? boats.rise : beam ? BEAM_HIGH : marks.find((mark) => name && mark.bridge === name)?.rise ?? Math.min(2.6, .5 + length * .055), name }); return true;
    };
    const nearest = ([x, z]: Point) => { let [best, gap] = [0, Infinity]; for (let s = 0; s <= total; s += 1.5) { const p = spot(s); const d = Math.hypot(p.x - x, p.z - z); if (d < gap) { gap = d; best = s; } } return { s: best, gap }; };
    const wanted: Array<{ at: Point; name?: string; beam?: boolean }> = other?.bridges ? [] : [...(walk.bridges ?? []).filter((item) => isLive(item, step)).map((item) => ({ at: toWalk(item.at), name: item.name, beam: item.beam })), ...zones.filter(({ zone }) => zone.kind === 'bridge').map(({ zone, frame }) => ({ at: [frame.x, frame.z] as Point, name: zone.name }))];
    const axisWay = axis ? -Math.atan2(axis[1][1] - axis[0][1], axis[1][0] - axis[0][0]) : 0;
    wanted.forEach(({ at, name, beam }) => { const hit = nearest(at); if (hit.gap < half + 12) { const onAxis = axis && lineGap(axis, ...at) < 12; span(hit.s, onAxis ? 12 : 8, name, onAxis ? axisWay : undefined, true, beam); } });
    // 门一开就是河的，门前架桥；园林、官署的围墙门也算。
    doors.filter(({ run, opening }) => run.kind === 'fence' || opening.kind === 'city' || opening.kind === 'palace').forEach(({ run, at }) => { const way = Math.atan2(run.b[1] - run.a[1], run.b[0] - run.a[0]) + Math.PI / 2; for (const s of [1, -1]) for (let out = 1; out < 15; out += 1) { const p: Point = [at[0] + Math.cos(way) * out * s, at[1] + Math.sin(way) * out * s]; if (lineGap(line, ...p) > half) continue; let far = out; while (far < 60 && lineGap(line, at[0] + Math.cos(way) * far * s, at[1] + Math.sin(way) * far * s) <= half) far += 1; const mid = (out + far) / 2; const [x, z] = [at[0] + Math.cos(way) * mid * s, at[1] + Math.sin(way) * mid * s]; if (!bridges.some((other) => Math.hypot(other.x - x, other.z - z) < 14)) bridges.push({ x, z, turn: -way, length: far - out + 7, wide: 4.4, rise: .7 }); break; } });
    if (axis) for (let t = 0; t <= 1; t += .004) { const p: Point = [axis[0][0] + (axis[1][0] - axis[0][0]) * t, axis[0][1] + (axis[1][1] - axis[0][1]) * t]; if (lineGap(line, ...p) < 1.2) span(nearest(p).s, 12, undefined, axisWay, true); }
    if (!other?.bridges) for (let s = 24; s < total - 12; s += 62) for (const shift of [0, 6, -6, 12, -12, 18, -18, 25, -25]) if (span(s + shift, 5.5)) break; if (!other?.bridges) for (let s = 12; s < total - 12; s += 3) { const p = spot(s); if (!bridges.some((other) => Math.hypot(other.x - p.x, other.z - p.z) < 40)) span(s, 5.5); } // 夹在两道墙中间的窄路也要过得了河
    if (other?.net) return; // 水面和石岸。
    const count = Math.max(2, Math.ceil(total / 4)); const position: number[] = []; const index: number[] = []; const uv: number[] = []; const flow: number[] = [];
    for (let i = 0; i <= count; i += 1) { const s = (total * i) / count; const { way } = spot(s); for (const off of [-half, half]) { const [x, z] = bank(s, off); position.push(x, 0, z); uv.push(x / 10, z / 10); flow.push(s, off, Math.cos(way) * 2, Math.sin(way) * 2); } if (i) { const k = i * 2; index.push(k - 2, k, k - 1, k - 1, k, k + 1); } }
    const face = new THREE.BufferGeometry(); face.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); face.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); face.setIndex([...index, ...index.slice().reverse()]); face.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); face.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 4)); lay(face, .06, 'water');
    let chunk = fresh(); for (let i = 0; i < count; i += 1) { for (const f of [-1, 1]) { const [p, q] = [bank((total * i) / count, f * (half + .3)), bank((total * (i + 1)) / count, f * (half + .3))]; const [mx, mz] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (onBridge(mx, mz) || inWater(mx, mz) || rivers.some((other) => other.line !== line && lineGap(other.line, mx, mz) < other.half)) continue; curbStones(Math.hypot(q[0] - p[0], q[1] - p[1]) + .02, CURB, .7).forEach((shape) => chunk.weld('stone', shape, place(mx, 0, mz, -Math.atan2(q[1] - p[1], q[0] - p[0])))); } if (i % 40 === 39) { finish(chunk); chunk = fresh(); } } finish(chunk);
  });
  const deck = (bridge: Bridge, l: number) => bridge.beam ? beamDeck(bridge, l) : bridge.wave ? bridge.rise * Math.cos((Math.PI * l) / bridge.length) ** 2 : bridge.rise * (1 - ((2 * l) / bridge.length) ** 2);
  bridges.forEach((bridge) => {
    const mine: Mark[] = bridge.float && /* 图外头走不到的那几座照普通桥画 */ bridge.x > bx && bridge.x < bx + bw && bridge.z > by && bridge.z < by + bh ? [{ part: bridge.float, from: 0 }] : marks.filter((mark) => bridge.name && mark.bridge === bridge.name); if (mine.length) { mine.forEach((mark) => stand(mark, bridge.x, bridge.z, bridge.turn)); return; }
    if (bridge.beam) { const own = fresh(); beamBridge(own, place(bridge.x, 0, bridge.z, bridge.turn), bridge, bits); finish(own); return; }
    const chunk = fresh(); const n = 14; const at = place(bridge.x, 0, bridge.z, bridge.turn); const wood = (open && bridge.name !== '高梁桥') || city.name === '建康' ? 'dark' : 'stone'; { const off = Math.max(1.8, (bridge.length - 7) * .2); if (deck(bridge, off) - (wood === 'dark' ? .42 : .38) >= .7) bridge.piers = { off, half: wood === 'dark' ? .2 : .57 }; }
    for (let i = 0; i < n; i += 1) { const [p, q] = [-bridge.length / 2 + (bridge.length * i) / n, -bridge.length / 2 + (bridge.length * (i + 1)) / n]; const [hp, hq] = [deck(bridge, p), deck(bridge, q)]; const tilt = new THREE.Matrix4().makeRotationZ(Math.atan2(hq - hp, q - p)); const seat = new THREE.Matrix4().multiplyMatrices(at, new THREE.Matrix4().makeTranslation((p + q) / 2, (hp + hq) / 2, 0)).multiply(tilt); const long = Math.hypot(q - p, hq - hp) + .06; chunk.weld(wood, boxOf(long, .4, bridge.wide, 4).translate(0, built && wood === 'stone' ? -.382 : -.4, 0), seat); for (const s of [1, -1]) { chunk.weld('wood', boxOf(long, built ? .1 : .14, built ? .1 : .14).translate(0, built ? .88 : .95, (s * bridge.wide) / 2), seat); if (!built) chunk.weld('wood', boxOf(.16, 1.05, .16).translate(0, 0, (s * bridge.wide) / 2), seat); else if (i % 2 === 0) chunk.weld('wood', boxOf(.12, 1.05, .12), new THREE.Matrix4().multiplyMatrices(at, place(p, hp, (s * bridge.wide) / 2))); } }
    if (built) for (const s of [1, -1]) { // 桥底下：木桥是一排排木桩加横木，石桥是桥墩，迎水背水两头做成尖的
      const l = s * Math.max(1.8, (bridge.length - 7) * .2); const top = deck(bridge, l) - (wood === 'dark' ? .42 : .38); if (top < .7) continue; const kit = (name: string, matrix: THREE.Matrix4) => bits(name).forEach(({ paint, shape }) => chunk.weld(paint, shape, new THREE.Matrix4().multiplyMatrices(at, matrix)));
      if (wood === 'dark') { kit('pile-cap', place(l, top, 0, 0, 1, 1, bridge.wide + .5)); const m = Math.max(3, Math.round(bridge.wide / 1.6)); for (let q = 0; q < m; q += 1) kit('pile', place(l, top - .1, (q / (m - 1) - .5) * (bridge.wide - .4), 0, 1, top + .5, 1)); }
      else { chunk.weld('stone', boxOf(1.04, top + 2.1, bridge.wide - .06, 4), new THREE.Matrix4().multiplyMatrices(at, place(l, -2, 0) /* 立到河底，不停在水面下一点点 */)); stoneCourses(1.1, top + .5, bridge.wide, 0, 1.1).forEach((shape) => chunk.weld('stone', shape, new THREE.Matrix4().multiplyMatrices(at, place(l, top + .1, 0)))); /* 分水尖：Blender 那块只留最上面的压顶石，下面照石墙一层层砌到河底 */ const nose: Point[] = [[-.55, 0], [-.55, .68], [0, 1.31], [.55, .68], [.55, 0]]; for (const f of [1, -1]) { const turn = f > 0 ? 0 : Math.PI; const z = (f * bridge.wide) / 2 - f * .05; kit('cutwater', place(l, top, z, turn, .98, .6, .735)); for (let q = 1; q < nose.length; q += 1) { const [[ax, az], [bx, bz]] = [nose[q - 1], nose[q]]; chunk.weld('stone', flatQuad([[ax, -2, az], [bx, -2, bz], [bx, top - .03, bz], [ax, top - .03, az]], [[0, 0], [1, 0], [1, 1], [0, 1]]), new THREE.Matrix4().multiplyMatrices(at, place(l, 0, z, turn))); } } }
    }
    if (built) detail(bridge.x, bridge.z, bridge.length / 2, (bake) => { // 桥面一段段错切着接，竖的还是竖的
      const m = n; const each = bridge.length / m; const kin = wood === 'dark' ? 'wood' : 'stone';
      for (let i = 0; i < m; i += 1) { const l = -bridge.length / 2 + (i + .5) * each; const [hp, hq] = [deck(bridge, l - each / 2), deck(bridge, l + each / 2)]; const piece = (name: string, lz: number, wide = 1, way = 1) => { const k = ((hq - hp) / each) * way; const lean = new THREE.Matrix4().set(way * each * 1.005, 0, 0, l, k * each * 1.005, 1, 0, (hp + hq) / 2 + .03, 0, 0, way * wide, lz, 0, 0, 0, 1); bake.put(name, new THREE.Matrix4().multiplyMatrices(at, lean)); };
        if (kin === 'wood') piece('deck-wood', 0, bridge.wide); else { /* 石桥面横着也分块，一块一米来宽，隔一排错半块 */ const across = Math.max(2, Math.round(bridge.wide / 1.15)); const slab = bridge.wide / across; for (let q = 0; q <= across; q += 1) { const from = Math.max(0, (q - (i % 2) * .5) * slab); const to = Math.min(bridge.wide, (q + 1 - (i % 2) * .5) * slab); if (to - from > .1) piece('deck-stone', (from + to) / 2 - bridge.wide / 2, to - from - .018); } } for (const s of [1, -1]) { piece(kin === 'wood' ? 'beam-wood' : 'edge-stone', (s * bridge.wide) / 2, 1, s); piece('rail-wood', (s * bridge.wide) / 2); if (i % 2 === 0) bake.put('post-wood', new THREE.Matrix4().multiplyMatrices(at, place(l - each / 2, hp, (s * bridge.wide) / 2))); } }
    });
    finish(chunk);
  });

  // ---- 山 ----
  const peakWays = climbsOf(city, step);
  type Hill = { x0: number; z0: number; cell: number; nx: number; nz: number; high: Float32Array };
  const hills: Hill[] = zones.filter(({ zone }) => zone.kind === 'hill').map(({ ring, box }) => {
    const reach = Math.sqrt(ringArea(ring)); const peak = Math.max(7, Math.min(62, reach * .24)); const ways = peakWays.filter((climb) => inRing(ring, climb.top.at[0] / SHRINK, climb.top.at[1] / SHRINK)); const fine = ways.length > 0 || reach < 60; const cell = ways.length ? .75 : reach < 60 ? 1 : Math.max(3, Math.min(8, reach / 40)); const [x0, z0] = [box[0] - cell, box[1] - cell]; const [nx, nz] = [Math.ceil((box[2] - x0) / cell) + 2, Math.ceil((box[3] - z0) / cell) + 2];
    // 先量每一点离山脚多远、离房子和城墙多远：山脚和有建筑的地方放平。
    const off = new Float32Array(nx * nz); const edge = new Float32Array(nx * nz); let deep = 1;
    for (let k = 0; k < nz; k += 1) for (let i = 0; i < nx; i += 1) { const [x, z] = [x0 + i * cell, z0 + k * cell]; const inside = inRing(ring, x, z); edge[k * nx + i] = inside ? lineGap(ring, x, z, true) : 0; deep = Math.max(deep, edge[k * nx + i]); off[k * nx + i] = inside && (!blocks.free(x, z, cell * .8) || nearRiver(x, z, 4) || inWater(x, z) || zones.some((other) => !['hill', 'bridge'].includes(other.zone.kind) && !other.zone.back && inBox(other.box, x, z) && inRing(other.ring, x, z)) || bridges.some((bridge) => Math.hypot(bridge.x - x, bridge.z - z) < bridge.length) || doors.some(({ at }) => Math.hypot(at[0] - x, at[1] - z) < (ways.length ? 5 : 14))) ? 0 : 1e3; }
    for (const back of [false, true]) for (let q = 0; q < nx * nz; q += 1) { const id = back ? nx * nz - 1 - q : q; const [i, k] = [id % nx, Math.floor(id / nx)]; for (const [a, b, c] of [[1, 0, 1], [0, 1, 1], [1, 1, 1.41], [-1, 1, 1.41]]) { const [u, v] = back ? [i + a, k + b] : [i - a, k - b]; if (u >= 0 && v >= 0 && u < nx && v < nz) off[id] = Math.min(off[id], off[v * nx + u] + c * cell); } }
    const high = new Float32Array(nx * nz).map((_, id) => { const [x, z] = [x0 + (id % nx) * cell, z0 + Math.floor(id / nx) * cell]; const bump = .78 + .13 * Math.sin(x * .052 + z * .021) + .09 * Math.sin(z * .083 - x * .037); return peak * ease(edge[id] / (deep * .95)) * bump * ease((off[id] - cell) / 26); }); seatMarks(marks, { x0, z0, cell, nx, nz, high }, (id) => Math.min(edge[id], off[id] - cell), (x, z) => inRing(ring, x, z));
    if (ways.length) carve(ways, { x0, z0, cell, nx, nz, high }, marks.filter((mark) => mark.up && mark.at).map((mark) => [mark.at![0] / SHRINK, mark.at![1] / SHRINK, mark.up!] as const), (id) => Math.min(edge[id], off[id] - cell));
    // 山脚往地下斜进去，露出来的边才是顺的，不带锯齿。
    const foot = (id: number) => { const [x, z] = [x0 + (id % nx) * cell, z0 + Math.floor(id / nx) * cell]; return edge[id] > 0 ? -.03 - Math.max(0, cell * 2 - off[id]) * .01 : -.04 - Math.min(1.2, lineGap(ring, x, z, true) * .09); };
    const position: number[] = []; const uv: number[] = []; const index: number[] = [];
    for (let k = 0; k < nz; k += 1) for (let i = 0; i < nx; i += 1) { const id = k * nx + i; const h = high[id]; position.push(x0 + i * cell, h > .02 ? h : foot(id), z0 + k * cell); uv.push((x0 + i * cell + (fine ? h * .6 : 0)) / 18, (z0 + k * cell + (fine ? h * .9 : 0)) / 18); if (i && k) index.push(id - nx - 1, id - 1, id - nx, id - nx, id - 1, id); }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(index); geometry.computeVertexNormals(); lay(geometry, 0, 'hill'); if (fine && rich) { const mesh = group.children[group.children.length - 1] as THREE.Mesh; mesh.material = slopePaint(rich.skins); worn.push(mesh.material as THREE.Material); }
    return { x0, z0, cell, nx, nz, high };
  });
  const slope = (x: number, z: number) => hills.reduce((best, { x0, z0, cell, nx, nz, high }) => { const [u, v] = [(x - x0) / cell, (z - z0) / cell]; const [i, k] = [Math.floor(u), Math.floor(v)]; if (i < 0 || k < 0 || i >= nx - 1 || k >= nz - 1) return best; const [s, t] = [u - i, v - k]; const at = (a: number, b: number) => high[(k + b) * nx + i + a]; return Math.max(best, (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t); }, 0);
  zones.filter(({ zone }) => zone.kind === 'hill').forEach(({ ring, box }) => { const tight = ringArea(ring) < 3600; /* 小山、小岛：树栽到塔跟前，坡上露石头、长灌木 */ const count = Math.min(320, Math.round(ringArea(ring) / 90)); let chunk = fresh(); for (let i = 0; i < count; i += 1) { const [x, z] = [box[0] + random() * (box[2] - box[0]), box[1] + random() * (box[3] - box[1])]; if (!inRing(ring, x, z) || slope(x, z) < .6 || !blocks.free(x, z, 3) || marks.some((mark) => mark.up && mark.at && Math.hypot(mark.at[0] / SHRINK - x, mark.at[1] / SHRINK - z) < (tight ? 6.5 : 11))) continue; const size = .7 + random() * .5; const y = slope(x, z); /* 压在登山路上、挡住山顶视线的不栽 */ const shy = peakWays.length > 0 && (trailGap(peakWays, x, z) < 2.6 || blocksView(peakWays, x, z, y + size * 10)); if (shy) skipTree(random, size); else { tree(chunk, shapes.tree, random, x, z, size, y - .3); blocks.add(x, z, .5, .5, y + 4); } if (i % 60 === 59) { finish(chunk); chunk = fresh(); } } finish(chunk); if (tight && rich) { const bed = fresh(); const chance = seeded(977); for (let i = 0; i < 420; i += 1) { const [x, z, k, s] = [box[0] + chance() * (box[2] - box[0]), box[1] + chance() * (box[3] - box[1]), chance(), .45 + chance() * .6]; if (!inRing(ring, x, z) || slope(x, z) < .3 || !blocks.free(x, z, .8)) continue; setProp(bed, k < .45 ? 'rock3' : k < .75 ? 'bush1' : 'bush2', place(x, slope(x, z) - .1, z, x * 7, s, s * .85, s)); } finish(bed); } });

  peakWays.forEach((climb) => { const chance = seeded(4111); const hill = zones.find(({ zone, ring }) => zone.kind === 'hill' && inRing(ring, climb.top.at[0] / SHRINK, climb.top.at[1] / SHRINK)); if (hill) { const bed = fresh(); hillTrees(climb, peakWays, hill.box, slope, (x, z) => inRing(hill.ring, x, z) && blocks.free(x, z, 1.4) && !marks.some((mark) => mark.up && mark.at && Math.hypot(mark.at[0] / SHRINK - x, mark.at[1] / SHRINK - z) < 8), chance).forEach(([x, z, size]) => { tree(bed, shapes.tree, chance, x, z, size, slope(x, z) - .3); blocks.add(x, z, .5, .5, slope(x, z) + 4); }); if (rich) scrub(climb, peakWays, hill.box, slope, (x, z) => inRing(hill.ring, x, z) && blocks.free(x, z, .7) && !(walk.views ?? []).some((view) => isLive(view, step) && Math.hypot(view.at[0] / SHRINK - x, view.at[1] / SHRINK - z) < 7), chance).forEach(([x, z, size, name]) => { const s = size; setProp(bed, name, place(x, slope(x, z) - (name === 'rock3' ? .12 : .06), z, x * 7, s, s * .8, s)); }); finish(bed); }
    const c = fresh(); steps(climb, slope, c); cornered((climb.walls ?? []).map(([p, q]) => [toWalk(p), toWalk(q)]), thickOf.fence).forEach(([a, b]) => { const run: Run = { a, b, kind: 'fence', openings: [] }; wallPiece(c, run, 0, runLength(run), royal === 'gold' ? 'redwall' : 'earth'); }); if (climb.gate) gateHall(c, blocks, climb.gate.at[0] / SHRINK, climb.gate.at[1] / SHRINK, ...climb.gate.size, climb.gate.high, royal); if (climb.gate) stood.push({ name: climb.gate.name, kind: '山门', text: climb.gate.text, x: climb.gate.at[0] / SHRINK, z: climb.gate.at[1] / SHRINK, turn: 0, sight: false, reach: 7, high: 8 }); finish(c); });

  // ---- 旧墙和野地 ----
  const start = toWalk(walkStart(city, step));
  // 从起点到最近的城门，踩出一条路。
  const entry = doors.filter(({ opening }) => opening.kind === 'city').map(({ at }) => ({ at, far: Math.hypot(at[0] - start[0], at[1] - start[1]) })).sort((p, q) => p.far - q.far)[0];
  if (entry && entry.far > 8 && entry.far < 110) { const [dx, dz] = [(start[0] - entry.at[0]) / entry.far, (start[1] - entry.at[1]) / entry.far]; const end = entry.far + 160; plate([[entry.at[0] - dz * 7, entry.at[1] + dx * 7], [entry.at[0] + dz * 7, entry.at[1] - dx * 7], [entry.at[0] + dx * end + dz * 7, entry.at[1] + dz * end - dx * 7], [entry.at[0] + dx * end - dz * 7, entry.at[1] + dz * end + dx * 7]], .004, 'ground'); }
  (walk.stumps ?? []).filter((one) => isLive(one, step)).forEach(({ at, size: [w, d], high }, i) => { const [x, z] = toWalk(at); const chunk = fresh(); chunk.weld('earth', ruinedWall(d, high, w, i * 5 + 3), place(x, -.1, z, Math.PI / 2)); blocks.add(x, z, w, d * .8, high * .8, 0); finish(chunk); }); // 南北长的土堆
  city.walls.filter((wall) => isLive(wall, step) && wall.old).forEach((wall) => { const ring = straighten(wall.points.map(toWalk), Boolean(wall.closed)); (wall.closed ? ring : ring.slice(0, -1)).forEach((a, i) => { const b = ring[(i + 1) % ring.length]; const length = Math.hypot(b[0] - a[0], b[1] - a[1]); const turn = -Math.atan2(b[1] - a[1], b[0] - a[0]); let chunk = fresh();
    for (let at = 4; at < length; at += 9) { if (random() < .28) continue; const t = at / length; const [x, z, w, h, d] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 5 + random() * 6, 1 + random() * 3.6, 3 + random() * 3]; if (busy(x, z, w, d) || taken(x, z, w, d)) continue; chunk.weld('earth', built ? ruinedWall(w, h, d, at + i * 7) : boxOf(w, h, d), place(x, -.1, z, turn + (random() - .5) * .3)); blocks.add(x, z, w, d, h, turn); if (at % 90 < 9) { finish(chunk); chunk = fresh(); } }
    finish(chunk); }); });
  const live = [...city.walls.filter((wall) => isLive(wall, step) && wall.closed && !wall.old).map((wall) => wall.points.map(toWalk)), ...(city.grounds ?? []).filter((item) => isLive(item, step)).map((item) => item.points.map(toWalk)), ...(other?.wild ?? [])]; const fields = new Map<string, Chunk>();
  /** 虹桥的汴河是它自己铺的：落在河里的树往外挪到岸上。 */
  const ashore = (x: number, z: number): Point => { for (const { line, half } of other?.rivers ?? []) for (let i = 1; i < line.length; i += 1) { const [a, b] = [line[i - 1], line[i]]; if (lineGap([a, b], x, z) >= half + 5) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const [nx, nz] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; const off = (x - a[0]) * nx + (z - a[1]) * nz; const push = (off < 0 ? -1 : 1) * (half + 6 + Math.abs(off) * .5) - off; return [x + nx * push, z + nz * push]; } return [x, z]; };
  // 城外的树三五棵、八九棵一丛，丛里疏密不等，丛和丛之间空出来，别像果园。
  let [cx, cz, left, wide] = [0, 0, 0, 0];
  for (let i = 0; i < 900; i += 1) { if (!left) { [cx, cz, left] = [bx - 130 + random() * (bw + 260), by - 130 + random() * (bh + 260), random() < .3 ? 1 : 3 + Math.floor(random() * 7)]; wide = 5 + left * 1.7; } left -= 1; const [turn, away] = [random() * Math.PI * 2, wide * random()]; const [x, z] = [cx + Math.cos(turn) * away, cz + Math.sin(turn) * away * .7]; if ((other?.tidy && other.keep(x, z, 1)) || live.some((ring) => inRing(ring, x, z)) || !blocks.free(x, z, 3.2) || (axis && Math.abs(x - axis[1][0]) < 16) || busy(x, z, 12, 12) || inWater(x, z) || dug?.roads.some(({ line }) => lineGap(line, x, z) < 6) || Math.hypot(x - start[0], z - start[1]) < 26 || (start[1] - z > 0 && start[1] - z < 60 && Math.abs(x - start[0]) < 13)) continue; const key = `${Math.floor(x / 160)},${Math.floor(z / 160)}`; if (!fields.has(key)) fields.set(key, fresh()); const [tx, tz] = ashore(x, z); if (tx !== x && !blocks.free(tx, tz, 2)) continue; tree(fields.get(key)!, shapes.tree, random, tx, tz, .7 + random() * .6); blocks.add(tx, tz, .5, .5, 4); }
  fields.forEach((chunk) => finish(chunk));

  // 街边、空地上的树：清代的内城从高处看是一片树海。
  if (leafy) { const rings = city.walls.filter((wall) => isLive(wall, step) && wall.closed && !wall.old).map((wall) => wall.points.map(toWalk)); const beds = new Map<string, Chunk>(); for (let i = 0; i < 2600; i += 1) { const [x, z] = [bx + chance() * bw, by + chance() * bh]; if ((other?.tidy && other.keep(x, z, 1)) || !rings.some((ring) => inRing(ring, x, z)) || isClean(x, z) || (axis && lineGap(axis, x, z) < 15) || !blocks.free(x, z, 1.7) || nearRiver(x, z, 2) || inWater(x, z) || onBridge(x, z) || slope(x, z) > .1 || zones.some(({ zone, ring, box }) => zone.kind === 'market' && inBox(box, x, z, 2) && inRing(ring, x, z)) || heavyDoors.some(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 20) || marks.some((mark) => mark.at && Math.hypot(mark.at[0] / SHRINK - x, mark.at[1] / SHRINK - z) < 16)) continue; const bed = lofty ? 256 : 120; const key = `${Math.floor(x / bed)},${Math.floor(z / bed)}`; if (!beds.has(key)) beds.set(key, fresh()); tree(beds.get(key)!, shapes.tree, chance, x, z, .8 + chance() * .45); blocks.add(x, z, .5, .5, 4); } beds.forEach((bed) => finish(bed)); }

  // ---- 车辙、草、井和车 ---- 都在最后摆，只挑空地，不挡路。
  const paved = Boolean(walk.avenue?.paved);
  if (rich) { if (axis && !paved) { STREET.uStreet.value.set(axis[0][0], axis[0][1], axis[1][0], axis[1][1]); STREET.uLane.value = lane; } else STREET.uLane.value = 0; }
  const onStone = (x: number, z: number, r: number) => marks.some((mark) => mark.paved && mark.at && Math.abs(x - mark.at[0] / SHRINK) < mark.paved[0] / 2 + r && Math.abs(z - mark.at[1] / SHRINK) < mark.paved[1] / 2 + r);
  /** 沿一段路压两道车辙，过河、过台子、进房子的地方断开。 */
  const ruts = (a: Point, b: Point, off: number) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]); const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]; const good = (s: number) => { const [x, z] = [a[0] + ux * s - uz * off, a[1] + uz * s + ux * off]; return !isClean(x, z) && !onStone(x, z, 1.4) && !yards.inside(x, z) && blocks.free(x, z, 1) && !nearRiver(x, z, 3) && !inWater(x, z) && !decks.some((deck1) => x > deck1.x0 - 2 && x < deck1.x1 + 2 && z > deck1.z0 - 2 && z < deck1.z1 + 2); };
    let from = -1; for (let s = 0; s <= length + 2; s += 2) { const ok = s <= length && good(s); if (ok && from < 0) from = s; if ((!ok || s - from >= 60) && from >= 0) { if (s - from > 6) { const mid = (from + s) / 2; const long = s - from; const geometry = new THREE.PlaneGeometry(2.5, long).rotateX(-Math.PI / 2); const uv = geometry.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setY(i, uv.getY(i) * long / 11); geometry.applyMatrix4(place(a[0] + ux * mid - uz * off, .02, a[1] + uz * mid + ux * off, Math.atan2(ux, uz))); lay(geometry, 0, 'track'); } from = ok ? s : -1; } }
  };
  if (axis && !paved) for (const off of lane > 9 ? [-lane * .42, lane * .3] : [0]) ruts(axis[0], axis[1], off);
  doors.filter(({ opening }) => opening.kind === 'city').forEach(({ run, at }) => { const l = runLength(run); const [nx, nz] = [-(run.b[1] - run.a[1]) / l, (run.b[0] - run.a[0]) / l]; const main = axis && lineGap(axis, ...at) < 12; if (main && paved) return; const out = (d: number, side: number): Point => [at[0] + nx * d - nz * side, at[1] + nz * d + nx * side]; for (const s of [1, -1]) { if (!main) ruts(out(s * 5, 0), out(s * 46, 0), 0); /* 车都从门洞里挤过去，出了门往两边散开 */ ruts(out(s * 5, .5), out(s * 27, 3.4), 0); ruts(out(s * 5, -.4), out(s * 19, -2.7), 0); } });
  if (entry && entry.far > 8 && entry.far < 110) { const [dx, dz] = [(start[0] - entry.at[0]) / entry.far, (start[1] - entry.at[1]) / entry.far]; ruts([entry.at[0] + dx * 6, entry.at[1] + dz * 6], [entry.at[0] + dx * (entry.far + 150), entry.at[1] + dz * (entry.far + 150)], 1.2); }
  // 草：墙根、河岸、山脚、城外路边。
  const sprout = (x: number, z: number, size = 1) => { if (!blocks.free(x, z, .06) || nearRiver(x, z, .7) || /* 虹桥的河道比两岸低，草归它自己种 */ other?.rivers.some(({ line, half }) => lineGap(line, x, z) < half + 5) || inWater(x, z) || deckAt(x, z) || onBridge(x, z)) return; tuft(plot(x, z), x, z, size); };
  runs.forEach((run) => { const l = runLength(run); const [ux, uz] = [(run.b[0] - run.a[0]) / l, (run.b[1] - run.a[1]) / l]; const half = { outer: 3.5, palace: 2, ward: .5, market: .55, fence: .4 }[run.kind]; const gap = run.kind === 'outer' ? .9 : 1.7; for (let s = 1; s < l; s += gap * (.4 + chance() * 1.3)) { if (run.openings.some((opening) => Math.abs(opening.at - s) < gateWidth(opening) / 2 + 1.5)) continue; const f = chance() < .5 ? 1 : -1; const out = f * (half + .12 + chance() ** 2 * .9); if (run.kind === 'palace' && Math.abs(Math.sin(s * 12.9 + l) * 437.6) % 1 < .6) continue; /* 宫里有人打扫 */ sprout(run.a[0] + ux * s - uz * out, run.a[1] + uz * s + ux * out, run.kind === 'outer' ? 1.25 : .9); } });
  const edgeOf = (line: Point[], closed: boolean, half: number, gap: number, wide: number) => line.forEach((a, i) => { if (!closed && i === line.length - 1) return; const b = line[(i + 1) % line.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; for (let s = 0; s < l; s += gap * (.4 + chance() * 1.2)) { const out = (chance() < .5 ? 1 : -1) * (half + .8 + chance() ** 2 * wide); sprout(a[0] + ((b[0] - a[0]) * s) / l - ((b[1] - a[1]) / l) * out, a[1] + ((b[1] - a[1]) * s) / l + ((b[0] - a[0]) / l) * out, 1.3); } });
  rivers.forEach(({ line, half }) => edgeOf(line, false, half, 1.1, 2.4)); zones.filter(({ zone }) => zone.kind === 'water').forEach(({ ring }) => edgeOf(ring, true, 0, 1.2, 2.6)); zones.filter(({ zone }) => zone.kind === 'hill' || zone.kind === 'garden').forEach(({ ring }) => edgeOf(ring, true, 0, .35, 6));
  if (entry && !rich /* 有成片的草以后，这些大叶子只会长在路当中 */) for (let i = 0; i < 2200; i += 1) { const [x, z] = [start[0] + (chance() - .5) * 150, start[1] + (chance() - .5) * 150]; if (live.some((ring) => inRing(ring, x, z)) || (axis && Math.abs(x - axis[1][0]) < 9)) continue; sprout(x, z, 1.5); }
  // 坊里巷口的井、停着的车、荫凉树：周围还留得出两米多的路才放。
  cells.forEach((cell) => { let put = 0; for (let k = 0; k < 40 && put < 4; k += 1) {
    const [x, z] = [cell.x + chance() * cell.w, cell.y + chance() * cell.h]; if (busy(x, z, 2, 2) || !blocks.free(x, z, 1.05) || blocks.free(x, z, 1.5) || ![0, 1, 2, 3].some((q) => { const a = (q * Math.PI) / 2; return blocks.free(x + Math.cos(a) * 2.2, z + Math.sin(a) * 2.2, 1.5); })) continue; const chunk = plot(x, z); const kind = put; put += 1;
    if (kind === 0 && setProp(chunk, 'well', place(x, 0, z))) { setProp(chunk, 'pail', place(x + .75, 0, z + .7)); blocks.add(x, z, 1.4, 1.2, 1); }
    else if (kind === 0) { chunk.put('stone', shapes.box, 'stone', place(x, 0, z, 0, 1.7, .1, 1.7)); for (let q = 0; q < 4; q += 1) { const a = (q * Math.PI) / 2; chunk.put('stone', shapes.box, 'stone', place(x + Math.cos(a) * .48, .1, z + Math.sin(a) * .48, a, .16, .55, 1.12)); } chunk.put('drum', shapes.drum, 'dark', place(x, .12, z, 0, .42, .3, .42)); for (const s of [.75, -.75]) chunk.put('stick', shapes.box, 'dark', place(x + s, 0, z, 0, .09, 1.5, .09)); chunk.put('stick', shapes.box, 'dark', place(x, 1.4, z, 0, 1.7, .09, .09)); blocks.add(x, z, 1.4, 1.2, 1); }
    else if (kind === 1) { const turn = chance() < .5 ? 0 : Math.PI / 2; const [c, s1] = [Math.cos(turn), Math.sin(turn)]; const at0 = place(x, 0, z, turn + Math.PI / 2); if (era === 'han' && setProp(chunk, 'carry-pole', place(x, 0, z, turn))) { one(sacks); one(sacks); blocks.add(x, z, 1.7, .6, .45, turn); continue; } if (setProp(chunk, 'barrow', at0)) { setProp(chunk, 'barrow-load', at0); setProp(chunk, 'barrow-wheel', new THREE.Matrix4().multiplyMatrices(at0, place(0, .46, .12))); one(sacks); one(sacks); blocks.add(x, z, 1.7, 1.3, 1.1, turn); continue; } const at = (l: number, o: number): [number, number] => [x + l * c + o * s1, z - l * s1 + o * c]; chunk.put('board', shapes.box, 'dark', place(x, .62, z, turn, 1.7, .1, 1)); for (const o of [.5, -.5]) { const [px, pz] = at(.75, o * .8); chunk.put('stick', shapes.box, 'dark', place(px, .6, pz, turn, 1.7, .08, .08)); const [wx, wz] = at(-.15, o * 1.24); chunk.put('wheel', shapes.wheel, 'dark', place(wx, .66, wz, turn)); chunk.put('stick', shapes.box, 'dark', place(wx, .62, wz, turn, 1.2, .06, .05)); chunk.put('stick', shapes.box, 'dark', place(wx, .06, wz, turn, .06, 1.2, .05)); } for (const q of [-.4, .15]) { const [px, pz] = at(q, 0); chunk.put('sack', shapes.sack, 'cloth', place(px, .9, pz, turn, .75, .6, .85), one(sacks)); } blocks.add(x, z, 1.7, 1.3, 1.1, turn); }
    else { tree(chunk, shapes.tree, chance, x, z, .62 + chance() * .25); blocks.add(x, z, .4, .4, 4); }
  } });
  // ---- 大片空地 ---- 城里没排房子的地方：种树、种菜，零星几户人家；宫里、衙署、寺观的院子摆仪仗和树。都让开城门、大街和起点。
  {
    const extra = seeded(9173); const pickIn = <T>(list: T[]) => list[Math.floor(extra() * list.length)]; const flat = (x: number, z: number, r: number) => [0, 1, 2, 3].every((q) => slope(x + Math.cos(q * 1.571) * r, z + Math.sin(q * 1.571) * r) < .05) && slope(x, z) < .05;
    const gates = doors.filter(({ opening }) => opening.kind !== 'ward').map(({ run, at }) => { const l = runLength(run); return { at, ux: (run.b[0] - run.a[0]) / l, uz: (run.b[1] - run.a[1]) / l }; });
    /** 门前门后的直路要空着。 */
    const inWay = (x: number, z: number, r: number) => gates.some(({ at, ux, uz }) => { const [dx, dz] = [x - at[0], z - at[1]]; return Math.abs(dx * ux + dz * uz) < 4.5 + r && Math.abs(dz * ux - dx * uz) < 46; }) || Boolean(axis && lineGap(axis, x, z) < lane + r) || marks.some((mark) => mark.paved && mark.at && Math.abs(x - mark.at[0] / SHRINK) < mark.paved[0] / 2 + r && Math.abs(z - mark.at[1] / SHRINK) < mark.paved[1] / 2 + r) || Math.hypot(x - start[0], z - start[1]) < 14 + r;
    const spare = (x: number, z: number, r: number) => { if (other?.keep(x, z, r) || inWay(x, z, r) || deckAt(x, z) || inWater(x, z) || nearRiver(x, z, r + 1.5) || !flat(x, z, r)) return false; for (const k of [0, .5, 1]) for (let q = 0; q < (k ? 8 : 1); q += 1) { const [px, pz] = [x + Math.cos(q * .785) * r * k, z + Math.sin(q * .785) * r * k]; if (!blocks.free(px, pz, Math.max(.8, r * .3)) || inWater(px, pz) || deckAt(px, pz)) return false; } return true; };
    const grow = (x: number, z: number, size: number) => { if (shaded(x, z)) { skipTree(extra, size); return; } tree(plot(x, z), shapes.tree, extra, x, z, size); blocks.add(x, z, .5, .5, 4.4); };
    const cloth = era === 'ming' ? [0xb8892f, 0xa3392c] : [0xa3392c, 0x35606e, 0xc99a3f];
    // 宫、衙署、寺观：左右对着摆。
    zones.filter(({ zone }) => ['palace', 'court', 'temple'].includes(zone.kind)).forEach(({ zone, ring, frame: f }) => {
      const royalYard = zone.kind === 'palace'; /* 殿前那一条不立旗杆，只在台阶两侧各立一根（明清的宫院照旧） */ const fronts1 = royalYard && era !== 'ming' ? [...blocks.all()].filter((one) => one.hall && one.hw > 7 && inRing(ring, one.x, one.z)) : [];
      const pole = (x: number, z: number, turn: number, color: number) => { const chunk = plot(x, z); chunk.put('stone', shapes.box, 'stone', place(x, 0, z, turn, .8, .45, .8)); chunk.put('stick', shapes.box, 'dark', place(x, .4, z, turn, .11, 5.2, .11)); chunk.put('flag', shapes.flag, 'flag', place(x + Math.cos(turn) * .5, 3, z - Math.sin(turn) * .5, turn, .9, 2.4, 1), color); blocks.add(x, z, .8, .8, 5.6); };
      const before = (x: number, z: number) => fronts1.some((one) => { const [dx, dz] = [x - one.x, z - one.z]; const out = dx * one.sin + dz * one.cos; return out > 0 && out < one.hd + 40 && Math.abs(dx * one.cos - dz * one.sin) < one.hw + 3; });
      fronts1.forEach((one, i) => { const spots = [1, -1].map((s): Point => { const [lx, lz] = [s * (one.hw * .44 + 3.4), one.hd + 2.4]; return [one.x + lx * one.cos + lz * one.sin, one.z - lx * one.sin + lz * one.cos]; }); if (spots.every(([x, z]) => inRing(ring, x, z) && blocks.free(x, z, .7) && !inWater(x, z))) spots.forEach(([x, z]) => pole(x, z, Math.atan2(one.sin, one.cos), cloth[i % cloth.length])); });
      for (let lz = -f.d / 2 + 7, i = 0; lz < f.d / 2 - 6; lz += 9, i += 1) for (let off = 8, k = 0; off < f.w / 2 - 5; off += 11, k += 1) {
        const pair = [1, -1].map((s) => f.at(s * off, lz)); if (!pair.every(([x, z]) => inRing(ring, x, z) && spare(x, z, 3.6))) continue;
        const color = cloth[(i + k) % cloth.length]; pair.forEach(([x, z]) => {
          const chunk = plot(x, z); if (!royalYard || k % 3 === 2) { grow(x, z, .7 + extra() * .25); return; }
          if (era === 'ming' && k % 3 === 1) { chunk.put('stone', shapes.box, 'stone', place(x, 0, z, f.turn, 1.5, .3, 1.5)); chunk.put('cauldron', shapes.cauldron, BRONZE, place(x, .3, z, extra() < .5 ? f.turn : f.turn + Math.PI / 2, 1, 1, 1)); blocks.add(x, z, 1.5, 1.5, 1.3); return; }
          if (!before(x, z)) pole(x, z, f.turn, color);
        });
      }
    });
    // 郊外的村舍：土墙草顶。地里一垄一垄种着庄稼。
    const cottage = (x: number, z: number, w: number, d: number, turn: number) => {
      const chunk = plot(x, z); const h = 2.7; const at = place(x, 0, z, turn, w, h, d); chunk.put('house-earth', shapes.house.walls, 'earth', at); const top = bits('thatch'); if (top.length) top.forEach((piece, i) => chunk.put(`straw-${i}`, piece.shape, piece.paint, at)); else chunk.put('house-straw', shapes.house.roof, 'thatch', at);
      { const [c, s] = [Math.cos(turn), Math.sin(turn)]; const on = (lx: number, y: number, lz: number, a: number, b: number, t: number) => place(x + lx * c + lz * s, y, z - lx * s + lz * c, turn, a, b, t); const f = d / 2; // 木板门、直棂窗
        chunk.put('stick', shapes.box, 'timber', on(0, 0, f + .01, 1.34, 2, .1), 0x3a2c20); for (const q of [-1, 1]) { chunk.put('stick', shapes.box, 'timber', on(q * .3, .04, f + .07, .57, 1.88, .05), 0x8f7350); const wx = q * w * .3; chunk.put('stick', shapes.box, 'timber', on(wx, .85, f + .01, 1.1, .8, .06), 0x2a211a); for (const [dx, y, a, b] of [[0, .79, 1.26, .08], [0, 1.63, 1.26, .08], [-.59, .85, .08, .8], [.59, .85, .08, .8], [-.33, .85, .06, .8], [-.11, .85, .06, .8], [.11, .85, .06, .8], [.33, .85, .06, .8]]) chunk.put('stick', shapes.box, 'timber', on(wx + dx, y, f + .05, a, b, .06), 0x8f7350); } }
      blocks.add(x, z, w, d, EAVES * h, turn); tentBlock(blocks, x, 0, z, turn, w, d, h); const [c, s] = [Math.cos(turn), Math.sin(turn)]; trodden.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]): Point => { const [lx, lz] = [(p * (w + 5)) / 2, (q * (d + 6)) / 2]; return [x + lx * c + lz * s, z - lx * s + lz * c]; }));
    };
    const field = (x: number, z: number, w: number, d: number) => { const green = pickIn([0x6d8443, 0x7f8f4a, 0x93984f]); for (let lz = z - d / 2; lz < z + d / 2; lz += 1.5) for (let from = x - w / 2; from < x + w / 2 - 1; from += 12) { const long = Math.min(12, x + w / 2 - from); const chunk = plot(from + long / 2, lz); chunk.put('ridge', shapes.box, 'earth', place(from + long / 2, -.02, lz, 0, long, .16, .75)); for (let s = .5; s < long; s += rich ? 1.5 : .85) if (extra() < .9) { const size = .4 + extra() * .25 + (rich ? .18 : 0); chunk.put('tuft', shapes.tuft, blade, place(from + s, .12, lz, extra() * 6, size, size * (rich ? 2 : .8), size), rich ? undefined : green); } } };
    other?.cottages.forEach((one) => cottage(...one)); const roomy = (x: number, z: number) => blocks.free(x, z, .5);
    // 春天的地：青麦苗，隔一块是菜畦；地边踩出一条通大路的小道，立个稻草人，菜畦边架桔槔打水。
    other?.fields.forEach((one, i) => { const [x, z, w, d] = one; const veg = i % 3 === 0; if (!sow(plot, one, veg ? 'veg' : 'green', roomy, (ring) => trodden.push(ring), veg ? 1 : .7)) { field(...one); return; } const s = Math.sign(z); const [px, near] = [x - w / 2 - 1.5, z - (s * d) / 2]; if (Math.abs(near) < 24) trodden.push([[px - .7, s * 6.5], [px + .7, s * 6.5], [px + .7, z + (s * d) / 2], [px - .7, z + (s * d) / 2]]);
      if (veg) { const [ax, az] = [x + w / 2 + 3, z]; if (blocks.free(ax, az, 1.6) && blocks.free(ax, az - 2, 1.6)) { setProp(plot(ax, az), 'sweep', place(ax, 0, az, 0)); blocks.add(ax, az, 1.4, 1.4, .6); blocks.add(ax, az - 2, .4, .4, 2.5); } } else if (roomy(x + w * .2, z + d * .1)) setProp(plot(x, z), 'scarecrow', place(x + w * .2, 0, z + d * .1, 1 + i)); });
    // 街坊以外的空地。
    const xs = live.flatMap((ring) => ring.map(([x]) => x)); const zs = live.flatMap((ring) => ring.map(([, z]) => z)); let homes = 0;
    if (live.length) for (let gz = Math.min(...zs) + 6; gz < Math.max(...zs); gz += 13) for (let gx = Math.min(...xs) + 6; gx < Math.max(...xs); gx += 13) {
      const [x, z] = [gx + (extra() - .5) * 4, gz + (extra() - .5) * 4]; if (!live.some((ring) => inRing(ring, x, z)) || zones.some((item) => item.zone.kind !== 'garden' && inRing(item.ring, x, z)) || !spare(x, z, 5)) continue; const roll = extra(); const roomFor = spare(x, z, 10.5);
      if (roomFor && roll < .22 && homes < 70) { homes += 1; home(plot(x, z), x, z, 13 + extra() * 2, 13, 1); continue; }
      if (roomFor && roll < .6) { // 菜地：几垄土，垄上一溜菜
        const chunk = plot(x, z); const [w, d] = [9 + extra() * 3, 8 + extra() * 2]; const green = pickIn([0x6d8443, 0x7f8f4a, 0x587a3c]); const sown = sow(plot, [x, z, w, d], 'veg', roomy, (ring) => trodden.push(ring)); for (let q = 0; q * 1.5 < d; q += 1) { const lz = z - d / 2 + q * 1.5; if (!sown) chunk.put('ridge', shapes.box, 'earth', place(x, -.02, lz, 0, w, .16, .75)); for (let s = -w / 2 + .5; s < w / 2; s += .8) if (extra() < .88) { const size = .45 + extra() * .25; const spin = extra() * 6; if (!sown) chunk.put('tuft', shapes.tuft, blade, place(x + s, .12, lz, spin, size, size * (rich ? 2 : .8), size), rich ? undefined : green); } }
        if (extra() < .4) grow(x + w / 2 + 1, z - d / 2, .7); continue;
      }
      if (roll < .93) { grow(x, z, .75 + extra() * .4); if (roomFor && extra() < .6) { const [tx, tz] = [x + 4 + extra() * 2, z + (extra() - .5) * 6]; if (spare(tx, tz, 2)) grow(tx, tz, .6 + extra() * .3); } for (let q = 0; q < 4; q += 1) sprout(x + (extra() - .5) * 5, z + (extra() - .5) * 5); }
      else { const chunk = plot(x, z); if (!setProp(chunk, 'haystack', place(x, 0, z, luckAt(x, z) * 6))) chunk.put('cone', shapes.cone, 'thatch', place(x, 0, z, 0, 1.5, 2.3, 1.5)); blocks.add(x, z, 2.2, 2.2, 1.7); } // 草垛
    }
    if (dug) suburb({ city, step, era, small: rich?.small ?? true, blocks, runs, box: [bx, by, bw, bh], plan: dug, start, plot, wide: (x, z) => { const key = `${Math.floor(x / 420)},${Math.floor(z / 420)}`; if (!vast.has(key)) vast.set(key, fresh()); return vast.get(key)!; }, spare, rings: live, zones: zones.filter(({ zone }) => !zone.back && zone.kind !== 'bridge').map(({ ring }) => ring), waters, rivers, gates: heavyDoors.map(({ at }) => at), axis, lane, nearRiver, inWater, grow, cottage, bare: (ring) => trodden.push(ring), lay, signs: stood, fronts, box1: shapes.box });
  }
  /** 看金明池站的东南角：眼前不长灌木。 */ const pondEye = zones.filter(({ zone }) => zone.name === '金明池').map(({ box }): Point => [box[2], box[3]])[0];
  verge({ blocks, plot, start, axis, lane, trodden, gardens: zones.filter(({ zone }) => zone.kind === 'garden').map(({ ring }) => ring), hills: zones.filter(({ zone }) => zone.kind === 'hill').map(({ ring }) => ring), waters, rivers, inWater, nearRiver, slope, /* 虹桥：桥头街和两岸的路上不种 */ shy: other?.tidy ? (x, z) => other.keep(x, z, 1) : guest ? (x, z) => Math.abs(z) < 11 || Math.abs(x) < 23 : pondEye && ((x, z) => Math.hypot(x - pondEye[0], z - pondEye[1]) < 30) });
  const { stalls, drivers } = other ? { stalls: [], drivers: [] } : makeTraffic({ era, closed: (x, z) => isClosed(zoned(x, z)) || zoned(x, z) === 'temple', markets: zones.filter(({ zone }) => zone.kind === 'market').map(({ frame }) => frame), fairs: city.name === '北京' ? zones.filter(({ frame }) => zoned(...frame.at(0, 0)) === 'fair').map(({ frame }) => frame) : [], axis, lane, streets: (walk.carts ?? []).filter((item) => isLive(item, step)).map(({ line, half }) => ({ line: line.map(toWalk), half })), fronts, gates: heavyDoors.map(({ at }) => at), start, blocks, plot, level: (x, z, r) => !nearRiver(x, z, r) && [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => slope(x + a, z + b) < .05 && !inWater(x + a, z + b) && !deckAt(x + a, z + b)) });
  const signs = hangSigns((walk.signs ?? []).filter((item) => isLive(item, step)), rowNamed.length ? [...rowNamed, ...fronts] : fronts, blocks, plot); if (signs.mesh) group.add(signs.mesh); fronts.push(...rowFronts, ...stalls);
  if (hasProps() && !other && era === 'song') { const fair = nightMarket({ markets: zones.filter(({ zone }) => zone.kind === 'market').map(({ zone, frame }) => ({ name: zone.name, frame })), axis: axis as Point[] | null, lane, blocks, paints, plot, lamps, level: (x, z, r) => !nearRiver(x, z, r) && !inWater(x, z) && slope(x, z) < .05 && !deckAt(x, z) }); fronts.push(...fair.fronts); if (fair.mesh) group.add(fair.mesh); }
  // 灯白天也挂着；到夜里由 walk-life 点亮。
  if (hasProps() && lamps.length) { const chunk = fresh(); lamps.forEach((lamp) => { if (!torches.has(lamp)) setProp(chunk, flames ? 'lamp-hang' : 'lantern', place(lamp[0], lamp[1], lamp[2])); }); }
  // 有山可登的城：从高处一眼看全城，远处的大件并成大块再画，批次才下得来；小件照旧按小格，远了不画。
  // 平地上的城（电脑上）也这么并，块小一些：一格里三十来种件、一种一批，满街的屋顶有上千批，走起来全耗在这里。
  const high = peakWays.length > 0; const herded = Boolean(rich) && (high || (!other && !guest && !rich!.small)); const WIDE = high ? 4 : 2;
  performance.mark('进城:摆位好'); if (herded) { const wide = new Map<string, Chunk>(); near.forEach((chunk, key) => { const [i, k] = key.split(',').map(Number); const home = `${Math.floor(i / WIDE)},${Math.floor(k / WIDE)}`; if (!wide.has(home)) wide.set(home, fresh()); if (high) chunk.pour(massOf); chunk.lift(wide.get(home)!, (shape, most) => { if (!shape.boundingSphere) shape.computeBoundingSphere(); return (shape.boundingSphere!.radius * 2 * most) / .006 >= 460; }); }); wide.forEach((chunk) => settle(chunk, 1e9, true)); mass.forEach((chunk) => settle(chunk, 1e9, true)); if (high) mergeFlats(group, ['ground', 'stone', 'brick', 'grass', 'track', 'earth'].map((name) => paints[name as Paint]), own); }
  near.forEach((chunk) => settle(chunk, 1e9, !herded /* 没并大块的，墙和屋顶都在小格里 */)); vast.forEach((chunk) => settle(chunk, 1e9, true)); plots.forEach((chunk) => settle(chunk, other?.tidy ? 320 : 105 /* 园墙、圆柏也在这里头，不能走近了才冒出来 */));
  performance.mark('进城:拼好'); const fine: Fine | null = hasProps() ? makeFine((name, shape) => massed(shape.attributes.color ? hue(paints[name]) : paints[name]), hideSlot, rich!.small) : null; if (fine) group.add(fine.group);
  const details = built ? makeDetails(paints, hideSlot, rich!.small) : null; if (details) group.add(details.group);

  // 宫门背后紧贴着城墙的，推开也是墙：一直关着。
  blocks.doors = blocks.doors.filter((door) => door.y > .1 || door.half < 1.7 || [7, -7].every((s) => blocks.free(door.x + door.sin * s, door.z + door.cos * s, .42)));
  const land = rich ? landMap({ box: other?.box ?? [bx - 130, by - 130, bx + bw + 130, by + bh + 130], bare: [...trodden, ...(other?.bare ?? [])], lanes: doors.map(({ run, opening, at: [x, z] }) => { const long = Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1]) || 1; const [ux, uz] = [(run.b[0] - run.a[0]) / long, (run.b[1] - run.a[1]) / long]; const [half, deep] = [passSpan(opening) / 2 + 1.6, 13]; return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([s, f]): Point => [x + ux * half * s - uz * deep * f, z + uz * half * s + ux * deep * f]); }), banks: banks.filter(({ yard }) => !yard).map(({ ring }) => ring), early, green: [...zones.filter(({ zone }) => zone.kind === 'garden').map(({ ring }) => ring), ...ponds.map(({ ring }) => ring)], hills: zones.filter(({ zone }) => zone.kind === 'hill').map(({ ring }) => ring), lakes: other?.net ? [] : waters, stony: zones.filter(({ zone }) => zone.stony).map(({ ring }) => ring), rivers: other?.net ? other.rivers : [...rivers, ...(other?.rivers ?? [])], net: other?.net, brooks: other?.brooks, blocks }, rich.small) : null; land?.use();
  const rooms = makeRooms(blocks, era, paints, sites, lowWall); group.add(rooms.group);
  const floors = [...live, ...(live.length ? [] : cells.map((cell): Point[] => [[cell.x, cell.y], [cell.x + cell.w, cell.y], [cell.x + cell.w, cell.y + cell.h], [cell.x, cell.y + cell.h]]))];
  /** 桥和水面都定了：往后查得勤，按方块记好（walk-tiles.ts）。 */ const spanAt = byBridge(bridges); const sea = byShore([...waters, ...(other?.net ?? []).flatMap(({ ring, holes }) => [ring, ...holes])], inWater);
  const height = (x: number, z: number) => { const bridge = spanAt(x, z); if (!bridge) return Math.max(slope(x, z), deckAt(x, z)); const l = (x - bridge.x) * Math.cos(bridge.turn) - (z - bridge.z) * Math.sin(bridge.turn); return deck(bridge, l); };
  const climb: WalkWorld['climb'] = (x0, z0, x1, z1, feet) => { if (!decks.length) return true; const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .25)); let last = deckAt(x0, z0); for (let i = 1; i <= n; i += 1) { const now = deckAt(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n); if (Math.abs(now - last) > .45 && !(feet !== undefined && feet > Math.max(now, last) + .7)) return false; last = now; } return true; };
  /** 往石台、台阶边上凑（walk-edge.ts）；在桥上往栏杆边上凑。已经挨着的不推开。 */
  const rim = rimOf(decks); const brush: NonNullable<WalkWorld['brush']> = (x0, z0, x1, z1, feet) => { if (rim(x0, z0, x1, z1, feet)) return true; const bridge = bridges.length ? spanAt(x1, z1) : undefined; if (!bridge || spanAt(x0, z0) !== bridge || (feet !== undefined && Math.abs(feet - height(x1, z1)) > .6)) return false; const [c, s] = [Math.cos(bridge.turn), Math.sin(bridge.turn)]; const off = (x: number, z: number) => Math.abs((x - bridge.x) * s + (z - bridge.z) * c); return off(x1, z1) > bridge.wide / 2 - .55 && off(x1, z1) > off(x0, z0) + 1e-6; };
  /** 每 24 米见方记一次附近有哪几段河，查水时不用把整条河量一遍。 */
  const reaches = new Map<number, Array<{ river: (typeof rivers)[number]; part: Point[] }>>();
  const reachesAt = (x: number, z: number) => { const [i, k] = [Math.floor(x / 24), Math.floor(z / 24)]; const id = (i + 4000) * 10000 + k + 4000; let list = reaches.get(id); if (!list) { list = rivers.flatMap((river) => river.line.slice(1).map((p, n) => ({ river, part: [river.line[n], p] })).filter(({ part }) => lineGap(part, i * 24 + 12, k * 24 + 12) < river.half + 17.1)); reaches.set(id, list); } return list; };
  const flows = (x: number, z: number) => rivers.length > 0 && reachesAt(x, z).some(({ river, part }) => inBox(river.box, x, z) && lineGap(part, x, z) < river.half); const water = (x: number, z: number) => sea(x, z) || flows(x, z);
  const walled = zones.filter(({ zone }) => zone.kind === 'water' && zone.stony).map(({ ring }) => ringTest(ring)); const silty = (x: number, z: number) => sea(x, z) && !(!other?.net && flows(x, z)) && !walled.some((test) => test(x, z)) && !(other?.brooks ?? []).some(({ line, wide }) => lineGap(line, x, z) < wide / 2);
  fine?.shore(water);
  /** 河边那道石岸：高出地面一截，人踩在上面。 */
  const curb = (x: number, z: number) => (!spanAt(x, z) && !water(x, z) && nearRiver(x, z, .65) ? CURB : 0);
  /** 人在桥底下：脚比桥面低一截，下面又是水。 */
  const beneath = (x: number, z: number, feet: number) => Boolean(spanAt(x, z)) && feet < height(x, z) - STEP && water(x, z);
  /** 远处的地标并成一片一片地画（只有能登高的城）。 */ const herd = peakWays.length && rich ? herdMarks(group, own) : null;
  return {
    crowns, trees: rich ? crownsNow() : [], acres: rich ? acresNow() : [], paths: [...trodden, ...(other?.bare ?? [])],
    group, blocks, signs: [...signs.list, ...stood], runs, bridges, rooms, towers, fronts, lamps, flames, paints, posts: posts.filter(([x, z]) => blocks.free(x, z, .4) && !nearRiver(x, z, 0) && !inWater(x, z)),
    stalls, drivers, left: leftOf(city, step), area: remember((x, z) => zoned(x, z) ?? (other ? null : !floors.some((ring) => inRing(ring, x, z)) ? 'country' : rivers.some(({ line, half, box }) => half > 2 && inBox(box, x, z, 12) && lineGap(line, x, z) < half + 10) ? 'dock' : null)), streams: rivers.map(({ line, half }) => ({ line, half })), lakes: waters, inside: (x, z) => floors.some((ring) => inRing(ring, x, z)), lean: axis ? Math.atan2(axis[1][0] - axis[0][0], axis[1][1] - axis[0][1]) : 0,
    wet: (x, z) => water(x, z) && !spanAt(x, z), water, silty, height, climb, brush, terraces: decks,
    ground: (x, z, feet) => (beneath(x, z, feet) ? 0 : Math.max(height(x, z), curb(x, z))),
    ways: climbs, above: (x, z, feet) => (beneath(x, z, feet) ? height(x, z) - .35 : Infinity),
    plank: (x, y, z) => bridges.length > 0 && Boolean(spanAt(x, z)) && Math.abs(y - height(x, z) + .1) < .45,
    afloat: (x, z, feet) => feet < .3 && water(x, z) && (!spanAt(x, z) || beneath(x, z, feet)),
    pass: (x0, z0, x1, z1, feet) => {
      if (!climb(x0, z0, x1, z1, feet) || brush(x0, z0, x1, z1, feet)) return false; const [from, to] = [spanAt(x0, z0), spanAt(x1, z1)];
      if (to && !beneath(x1, z1, feet) && height(x1, z1) - feet > .6) return false; // 不能从旁边、从水里一下子站到桥面上
      if (from && !to && water(x1, z1)) { const top = height(x0, z0); return feet < top - STEP || feet > top + .7; } // 桥上有栏杆，跳起来才翻得过去
      return true;
    },
    /** 走近的换成细的；飞在天上不换。返回有没有换。 */
    refine: (x, z, flying) => { const [a, b] = [fine?.update(x, z, flying) ?? false, details?.update(x, z, flying) ?? false]; return a || b; },
    cull: (x, z, far) => { herd?.(x, z, far); parts.forEach((part) => { if (part.held) { part.group.visible = false; return; } const gap = Math.hypot(part.ball.center.x - x, part.ball.center.z - z) - part.ball.radius; part.group.visible = gap < Math.min(far, part.reach); if (part.group.visible) part.fades.forEach((one) => showFade(one, gap, far > 470)); }); },
    trim: fine?.trim, raise: queue?.grow, shed: queue?.shed, rest: () => queue?.rest() ?? 0,
    dispose: () => { queue?.stop(); worn.forEach((item) => item.dispose()); signs.dispose(); land?.dispose(); rooms.dispose(); fine?.dispose(); details?.dispose(); group.traverse((node) => { if (node instanceof THREE.InstancedMesh) node.dispose(); else if (node instanceof THREE.Mesh && node.userData.own) node.geometry.dispose(); }); own.forEach((geometry) => geometry.dispose()); group.removeFromParent(); },
  };
}
export const disposeStock = () => { if (!kept) return; Object.values(kept.paints).forEach((paint) => { (paint as THREE.MeshStandardMaterial).map?.dispose(); paint.dispose(); }); kept = null; };
