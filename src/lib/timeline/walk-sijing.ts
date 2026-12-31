/** 圆明园四十景：后湖一圈九景、大宫门到西南角的六景、福海一圈十一景、北边水田和书院九景、西北角五景，中式园林，按真实大小走。
 *  房子在 scripts/walk/blender/marks_sijing.py、marks_sijing2.py、marks_sijing3.py、marks_sijing4.py、marks_sijing5.py 里建模，摆在哪写在 src/cities/圆明园四十景.json；
 *  小路、院墙、游廊、土山、花木的位置在 walk-sijing-plan.json（由排版脚本算好、查过不相撞），都是示意。这里只管照着搭。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { City, Point } from './city-model';
import { gather } from './walk-sijing-far';
import { comeLate, ferry, holdLate, onDeck } from './walk-sijing-hai';
import { paddies } from './walk-sijing-bei';
import { coat } from './walk-skin';
import { lawnOf, slopePaint } from './walk-slope';
import { markPieces, markSkin, markSolids } from './walk-marks';
import { loadKit } from './walk-kit';
import { hue, massed, place, type Paint } from './walk-parts';
import { luckAt, setProp, setTree } from './walk-props';
import { rockOf } from './walk-rock';
import { Blocks, inRing, SHRINK } from './walk-space';
import { SIJING_BROOKS } from './walk-brooks';
import plan from './walk-sijing-plan.json';
import { ROCKS } from './walk-sijing-rocks';
import { FOOT_STONES, SHORE_STONES } from './walk-sijing-stones';
import { lotusField, makePlants, peonyBed, phoneLotus, plantsNow, trellis, vegBed, type Plants, type Stand } from './walk-plants';
import { ringTest } from './walk-suburb';
import { buildWorld, type Bridge, type Rich, type WalkWorld } from './walk-world';
import type { Post } from './walk-ymy';

export const SIJING = '圆明园四十景';
/** 花木照什么摆的：查到的和示意的分开写。 */
export const SIJING_GREENS: Array<{ what: string; basis: '史料' | '示意'; from?: string }> = [
  { what: '九州清晏背后贴着湖有一排大树，一丛一丛，树下有开花的小树；院里有几棵树，多数在开花；前面土坡上有高松', basis: '史料', from: '唐岱、沈源画《圆明园四十景图咏·九州清晏》，1744年' },
  { what: '天然图画院里竹子成片，有两棵梧桐', basis: '史料', from: '乾隆皇帝《天然图画》诗，1744年，见《钦定日下旧闻考》卷八十' },
  { what: '碧桐书院院里左右有几棵大梧桐；镂月开云殿前几百棵牡丹，殿后是古松', basis: '史料', from: '乾隆皇帝《碧桐书院》《镂月开云》诗，见《钦定日下旧闻考》卷八十' },
  { what: '每棵树的位置、大小、棵数，岸边的小径和石头，花台和盆景', basis: '示意' }, { what: '梧桐先用一般的大叶树代替', basis: '示意' },
];
/** 街景里各处叫什么：没有街，也不叫城外。 */
export const SIJING_CALLED: Record<string, string> = { 街上: '园中小路', 城外: '四十景外面' };
/** 头一眼：站在九州清晏背后的湖边，朝北看过整片后湖。 */
export const SIJING_FIRST = { x: 31, z: 103.6, y: 0, yaw: 196, pitch: 3, hour: 'day' } as const;

type Run = { part: string; line: Point[]; gates?: Point[]; y?: number; };
type Net = { ring: Point[]; holes: Point[][] };
type Mound = { name: string; ring: Point[]; high: number; pad?: [x: number, z: number, y: number]; /** 山上只种一种树的，种什么。 */ sow?: 'orchard' };
const PLAN = plan as unknown as {
  paths: Array<{ line: Point[]; wide: number }>; runs: Run[]; courts: Array<[x0: number, z0: number, x1: number, z1: number, /** 铺在月台上的，月台多高。 */ up?: number]>; spots: Array<{ part: string; at: Point; turn: number }>;
  /** 湖和水道连成的整片水面，当中是岛。 */ net: Net[]; /** 鱼池和小池，自成一片水。 */ pools: Point[][]; shrubs: Array<[number, number, number]>; trees: Array<[x: number, z: number, kind: 'pine' | 'broad' | 'orchard', size?: number]>; /** 砖地上留的树池：正中、多宽；盆景摆在哪。 */ pits: Array<[number, number, number]>; pots: Point[]; willows: Array<[x: number, z: number, water: number]>; /** 看景的视线，不种树。 */ sights: Array<[Point, Point]>;
  /** 荷塘的点位（检查用），和一片片的边。 */ lotus: Point[]; ponds: Point[][]; groves: Array<{ kind: 'pine' | 'broad' | 'willow' | 'bamboo' | 'orchard'; ring: Point[]; room: number }>; mounds: Mound[]; /** 园里的稻田：外圈是田埂，里头一块块是水。 */ paddies: Array<{ ring: Point[]; beds: Point[][] }>; bridges: Bridge[]; /** 桥板底下：岸边的草、芦苇会从桥面里冒出来，这几块不长。 */ swept: Point[][]; hub: Point[]; /** 能划的船停在哪：离岸两米的一小段线。 */ quays: Array<{ line: Point[]; half: number }>; /** 哪几块算园子里。 */ inside: Array<[number, number, number, number]>; box: [number, number, number, number];
};
const gap = (line: Point[], x: number, z: number, closed = false) => { let best = 1e9; for (let i = closed ? 0 : 1; i < line.length; i += 1) { const [a, b] = [line[(i || line.length) - 1], line[i]]; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return best; };
const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
/** 水边：离岸线多远（二十四米以外都当很远），在不在水里。岸线一千多段，按二十四米一格先分好。 */
const SPAN = 24; const shoreBins = new Map<string, Array<[Point, Point]>>();
PLAN.net.forEach(({ ring, holes }) => [ring, ...holes].forEach((one) => one.forEach((a, i) => { const b = one[(i + 1) % one.length]; for (let x = Math.floor((Math.min(a[0], b[0]) - SPAN) / SPAN); x <= Math.floor((Math.max(a[0], b[0]) + SPAN) / SPAN); x += 1) for (let z = Math.floor((Math.min(a[1], b[1]) - SPAN) / SPAN); z <= Math.floor((Math.max(a[1], b[1]) + SPAN) / SPAN); z += 1) { const key = `${x},${z}`; if (!shoreBins.has(key)) shoreBins.set(key, []); shoreBins.get(key)!.push([a, b]); } })));
const offShore = (x: number, z: number) => (shoreBins.get(`${Math.floor(x / SPAN)},${Math.floor(z / SPAN)}`) ?? []).reduce((best, line) => Math.min(best, gap(line, x, z)), 1e9);
/** 武陵春色的桃花溪，约 5 米宽，船从桃花洞里穿过去。 */
const BROOKS: Array<{ line: Point[]; wide: number }> = [{ wide: 5, line: [[-247, -290], [-249, -276], [-249, -262], [-249, -246], [-249, -222], [-246, -210], [-238, -203], [-226, -200]] }];
const WATERS: Net[] = [...PLAN.net, ...PLAN.pools.map((ring): Net => ({ ring, holes: [] }))]; const netTests = WATERS.map(({ ring, holes }) => [ringTest(ring), ...holes.map((hole) => ringTest(hole))]); const soaked = (x: number, z: number) => netTests.some(([out, ...isles]) => out(x, z) && !isles.some((isle) => isle(x, z)));
/** 湖石一块块摊开：位置、多高、转多少。 */
const STONES = [...SHORE_STONES, ...FOOT_STONES].flatMap(([, , , rocks]) => rocks);
/** 石头坐在坡上时脚往下沉到低的那边，免得下坡一侧悬空；最多沉半个身子。 */
const footAt = (x: number, z: number, size: number) => { const own = heapAt(x, z); const r = size * .55; return Math.max(own - size * .5, Math.min(own, heapAt(x + r, z), heapAt(x - r, z), heapAt(x, z + r), heapAt(x, z - r))); };
/** 后湖岸边、土山脚下的一组组：高的多用立石，矮的卧着、蹲着；连同后几批的石头一起画。 */
const STONES_AS: typeof ROCKS = STONES.map(([x, z, high, turn]) => { const luck = luckAt(x, z); const [part, tall] = high > 1.1 && luck < .55 ? ['太湖立', 2.35] : luck < .3 || (high > .8 && luck < .5) ? ['太湖卧', .84] : luck < .8 ? ['太湖敦', 1.02] : ['太湖墩', .88]; return [part, x, z, turn, Math.round((high / tall) * 1.12 * 100) / 100]; });
const boxOf = (ring: Point[]) => { const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)]; return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] as const; };

// ---------- 土山 ---------- 一条条山脊，三米半到八米半高（推测，依据见 docs/圆明园与颐和园方案.md），山脚缓缓接到平地；有亭子的山顶修平一块。
type Heap = { x0: number; z0: number; nx: number; nz: number; high: Float32Array; box: readonly [number, number, number, number] };
const CELL = 1.5; let kept: Heap[] | null = null;
const heaps = () => (kept ??= PLAN.mounds.map(({ ring, high, pad }) => {
  const box = boxOf(ring); const [x0, z0] = [box[0] - CELL, box[1] - CELL]; const [nx, nz] = [Math.ceil((box[2] - x0) / CELL) + 2, Math.ceil((box[3] - z0) / CELL) + 2]; const edge = new Float32Array(nx * nz); let deep = 1;
  for (let k = 0; k < nz; k += 1) for (let i = 0; i < nx; i += 1) { const [x, z] = [x0 + i * CELL, z0 + k * CELL]; if (!inRing(ring, x, z)) continue; edge[k * nx + i] = gap(ring, x, z, true); deep = Math.max(deep, edge[k * nx + i]); }
  return { x0, z0, nx, nz, box, high: edge.map((far, id) => {
    if (!far) return 0; const [x, z] = [x0 + (id % nx) * CELL, z0 + Math.floor(id / nx) * CELL]; const bump = .86 + .09 * Math.sin(x * .13 + z * .06) + .07 * Math.sin(z * .19 - x * .09); const own = high * ease(far / (deep * .95)) * bump;
    if (!pad) return own; const out = Math.max(0, Math.hypot(x - pad[0], z - pad[1]) - 4.4); return Math.min(far * 1.1, own + (pad[2] - own) * ease(1 - out / 4));
  }) };
}));
/** 这一点的土山有多高，不在山上是 0。 */
export const heapAt = (x: number, z: number) => { let best = 0; for (const { x0, z0, nx, nz, high, box } of heaps()) { if (x < box[0] || z < box[1] || x > box[2] || z > box[3]) continue; const [u, v] = [(x - x0) / CELL, (z - z0) / CELL]; const [i, k] = [Math.floor(u), Math.floor(v)]; if (i < 0 || k < 0 || i >= nx - 1 || k >= nz - 1) continue; const [s, t] = [u - i, v - k]; const at = (a: number, b: number) => high[(k + b) * nx + i + a]; best = Math.max(best, (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t); } return best; };
function heapShape({ x0, z0, nx, nz, high }: Heap) {
  const position: number[] = []; const uv: number[] = []; const index: number[] = [];
  for (let k = 0; k < nz; k += 1) for (let i = 0; i < nx; i += 1) { const id = k * nx + i; const [x, z] = [x0 + i * CELL, z0 + k * CELL]; const y = high[id]; position.push(x, y > .02 ? y : -.12, z); uv.push(x / 18, z / 18); if (i && k && (high[id] || high[id - 1] || high[id - nx] || high[id - nx - 1])) index.push(id - nx - 1, id - 1, id - nx, id - nx, id - 1, id); }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); shape.computeVertexNormals(); return shape;
}

// ---------- 小路 ----------
/** 转弯处抹圆，再顺着铺成一条带子。 */
const rounded = (line: Point[]) => line.flatMap((p, i): Point[] => { const [a, b] = [line[i - 1], line[i + 1]]; if (!a || !b) return [p]; const cut = (q: Point): Point => { const long = Math.hypot(q[0] - p[0], q[1] - p[1]); const t = Math.min(4, long * .4) / long; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }; const [s, e] = [cut(a), cut(b)]; return [0, .25, .5, .75, 1].map((t): Point => [s[0] * (1 - t) ** 2 + p[0] * 2 * t * (1 - t) + e[0] * t * t, s[1] * (1 - t) ** 2 + p[1] * 2 * t * (1 - t) + e[1] * t * t]); });
/** 桥面盖住的那块地（两头各多出半米）：不长草，草叶不会从桥板里戳出来。 */
const underBridge = ({ x, z, turn, length, wide }: Bridge): Point[] => { const [c, s, a, b] = [Math.cos(turn), Math.sin(turn), length / 2 + .5, wide / 2 + .3]; return [[a, b], [a, -b], [-a, -b], [-a, b]].map(([u, v]): Point => [x + c * u + s * v, z - s * u + c * v]); };
const ribbon = (line: Point[], wide: number): Point[] => { const side = (f: number) => line.map((p, i): Point => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / long) * f, p[1] + ((b[0] - a[0]) / long) * f]; }); return [...side(wide / 2), ...side(-wide / 2).reverse()]; };
const paths = PLAN.paths.map(({ line, wide }) => ({ line: rounded(line), wide }));
/** 一段段线按十六米一格先分好，只问附近的（隔六米以上的当没有），园子大了也不慢。 */
const binned = <T extends { line: Point[] }>(list: T[]) => { const bins = new Map<number, T[]>(); const id = (i: number, k: number) => i * 4096 + k; list.forEach((one) => { const [x0, z0, x1, z1] = boxOf(one.line); for (let i = Math.floor((x0 - 6) / 16); i <= Math.floor((x1 + 6) / 16); i += 1) for (let k = Math.floor((z0 - 6) / 16); k <= Math.floor((z1 + 6) / 16); k += 1) { if (!bins.has(id(i, k))) bins.set(id(i, k), []); bins.get(id(i, k))!.push(one); } }); const none: T[] = []; return { near: (x: number, z: number) => bins.get(id(Math.floor(x / 16), Math.floor(z / 16))) ?? none }; };
const pathBins = binned(paths.flatMap(({ line, wide }) => line.slice(1).map((b, i) => ({ line: [line[i], b], half: wide / 2 })))); const sightBins = binned(PLAN.sights.map((line) => ({ line: line as Point[] })));
const rice = paddies(PLAN.paddies);
/** 离最近的小路边还有多远。 */
const offPath = (x: number, z: number) => pathBins.near(x, z).reduce((best, { line, half }) => Math.min(best, gap(line, x, z) - half), 1e9);

// ---------- 一段段接起来的东西 ---------- 每段四米，零头按比例收一点；游廊两头各接一个收口。曲桥是整条做好的，写在 spots 里。
type Unit = { part: string; x: number; z: number; y: number; turn: number; stretch: number };
const units: Unit[] = [
  ...PLAN.runs.filter(({ part }) => part !== '曲桥').flatMap(({ part, line, gates = [], y = 0 }) => { const list = line.slice(1).flatMap((b, i) => { const a = line[i]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); const size = part === '菜畦' ? 6 : 4; const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
      // 月门正对着小路：先把门那一段四米摆准，两边剩下的墙再各自分段
      const doors = gates.map(([x, z]) => ({ at: (x - a[0]) * ux + (z - a[1]) * uz, off: Math.abs((x - a[0]) * uz - (z - a[1]) * ux) })).filter(({ at, off }) => off < .5 && at > 0 && at < long).map(({ at }) => Math.max(2, Math.min(long - 2, at))).sort((p, q) => p - q);
      const spans: Array<[string, number, number]> = []; let from = 0; doors.forEach((at) => { spans.push([part, from, at - 2], ['月门', at - 2, at + 2]); from = at + 2; }); spans.push([part, from, long]);
      return spans.filter(([, p, q]) => q - p > .05).flatMap(([kind, p, q]) => { const n = Math.max(1, Math.round((q - p) / size)); return Array.from({ length: n }, (_, k): Unit => { const t = p + ((q - p) * (k + .5)) / n; return { part: kind, x: a[0] + ux * t, z: a[1] + uz * t, y, turn: -Math.atan2(uz, ux), stretch: (q - p) / n / size }; }); }); });
    if (part === '游廊') { const [a, b] = [line[0], line[line.length - 1]]; const [p, q] = [line[1], line[line.length - 2]]; [[a, p], [b, q]].forEach(([end, from]) => list.push({ part: '廊头', x: end[0], z: end[1], y, turn: -Math.atan2(end[1] - from[1], end[0] - from[0]), stretch: 1 })); } return list; }),
  ...PLAN.spots.map(({ part, at: [x, z], turn }) => ({ part, x, z, y: 0, turn, stretch: 1 })),
];

/** 站在哪、干什么。园里没有老百姓。路线走到头停一会儿再回来。 */
export const SIJING_POSTS: Array<Post & { from: number }> = [
  { from: 0, who: '侍卫', at: [17.6, 194.2], face: 0, doing: '守圆明园殿的门' }, { from: 0, who: '侍卫', at: [30.4, 194.2], face: 0, doing: '守圆明园殿的门' },
  { from: 0, who: '太监', at: [39.1, 200.4], walk: [[39.1, 200.4], [39.1, 180], [38.6, 168], [38.6, 148], [38.8, 140]], doing: '往九州清晏殿传话' },
  { from: 0, who: '太监', at: [24, 109.4], face: Math.PI, doing: '在殿后头听差' }, { from: 0, who: '宫女', at: [73.9, 169.4], walk: [[73.9, 169.4], [73.9, 157.6]], doing: '给天地一家春送茶点' },
  { from: 0, who: '太监', at: [58, 104.8], walk: [[32, 105], [80, 105], [96, 108.6]], doing: '沿湖去镂月开云' },
  { from: 0, who: '花匠', at: [161.9, 129.4], face: -Math.PI / 2, doing: '侍弄牡丹' }, { from: 0, who: '花匠', at: [157, 127.5], face: 0, doing: '给牡丹浇水' }, { from: 0, who: '花匠', at: [141, 14], face: 2.4, doing: '修竹子' },
  { from: 0, who: '太监', at: [115.6, -126.4], face: 0, doing: '守碧桐书院的院门' }, { from: 0, who: '太监', at: [27, -128], face: Math.PI, doing: '照看钟楼里的大钟' }, { from: 0, who: '太监', at: [28, -109], walk: [[28, -109], [28, -126], [36, -129.6]], doing: '去龙王殿上香' },
  { from: 0, who: '宫女', at: [-66, -97], walk: [[-66, -97], [-66, -109]], doing: '往平安院送东西' }, { from: 0, who: '管园官员', at: [-54, -92.6], face: 0, doing: '查看曲桥的桩子' },
  { from: 0, who: '花匠', at: [-214, -53.4], face: 0, doing: '给菜地浇水' }, { from: 0, who: '花匠', at: [-202, -53.4], face: Math.PI, doing: '拔草' }, { from: 0, who: '挑水人', at: [-189.2, -69], walk: [[-189.2, -69.4], [-189.2, -76], [-190.3, -63], [-190.3, -58], [-186, -58]], doing: '从井亭挑水到菜地' },
  { from: 0, who: '太监', at: [-140.4, 54], face: -Math.PI / 2, doing: '喂池里的鱼' }, { from: 0, who: '太监', at: [-148, 82], walk: [[-148, 82], [-148, 94.4], [-168, 95.2]], doing: '往书房送书' }, { from: 0, who: '管园官员', at: [-111.6, -16], walk: [[-111.6, -16], [-111, -58]], doing: '沿湖查看' },
  { from: 0, who: '侍卫', at: [-111.6, 66], face: Math.PI / 2, doing: '守桥头' }, { from: 0, who: '侍卫', at: [113.4, 40], face: -Math.PI / 2, doing: '守桥头' },
  // ---- 大宫门到西南角 ----
  { from: 0, who: '侍卫', at: [26, 543.6], face: 0, doing: '守大宫门' }, { from: 0, who: '侍卫', at: [38, 543.6], face: 0, doing: '守大宫门' }, { from: 0, who: '大臣', at: [7, 557], face: Math.PI / 2, doing: '在朝房前等候' }, { from: 0, who: '大臣', at: [7, 559.4], face: Math.PI / 2, doing: '在朝房前等候' }, { from: 0, who: '武官', at: [57, 564], face: -Math.PI / 2, doing: '在朝房前等候' },
  { from: 0, who: '侍卫', at: [26, 428.8], face: 0, doing: '守二宫门' }, { from: 0, who: '侍卫', at: [38, 428.8], face: 0, doing: '守二宫门' }, { from: 0, who: '侍卫', at: [26, 361.4], face: 0, doing: '守正大光明殿' }, { from: 0, who: '侍卫', at: [38, 361.4], face: 0, doing: '守正大光明殿' },
  { from: 0, who: '太监', at: [8, 352], walk: [[8, 354], [8, 341], [-8, 336], [-8, 321], [26, 321]], doing: '往寿山殿送茶' },
  { from: 0, who: '侍卫', at: [129, 285.4], face: 0, doing: '守勤政亲贤殿' }, { from: 0, who: '侍卫', at: [139, 285.4], face: 0, doing: '守勤政亲贤殿' }, { from: 0, who: '大臣', at: [143.4, 290.4], face: -2.6, doing: '等皇帝召见' }, { from: 0, who: '太监', at: [122, 288], walk: [[122, 288], [150, 288]], doing: '送奏折' }, { from: 0, who: '宫女', at: [206, 282], walk: [[206, 282], [206, 211], [218, 210.4]], doing: '往富春楼送东西' },
  { from: 0, who: '先生', at: [295.6, 285.4], face: Math.PI / 2, doing: '教皇子们念书' }, { from: 0, who: '皇子', at: [297.8, 285.4], face: -Math.PI / 2, doing: '背书给先生听' }, { from: 0, who: '皇子', at: [388.5, 234], walk: [[388.5, 234], [348.5, 234], [330.5, 236], [322.5, 246], [314.9, 256], [304.5, 256.4]], doing: '从住处去书房' },
  { from: 0, who: '侍卫', at: [385, 322.4], face: 0, doing: '守福园门' }, { from: 0, who: '侍卫', at: [395, 322.4], face: 0, doing: '守福园门' }, { from: 0, who: '太监', at: [390, 306], walk: [[390, 306], [390, 236], [390, 180]], doing: '给四所送饭' },
  { from: 0, who: '太监', at: [-110, 315.8], face: 0, doing: '在长春仙馆殿前听差' }, { from: 0, who: '宫女', at: [-115, 317.5], walk: [[-115, 317.5], [-115, 294.1], [-123, 293.9]], doing: '给太后歇息的屋里送水' }, { from: 0, who: '侍卫', at: [-133, 239.6], face: Math.PI, doing: '守桥头' },
  { from: 0, who: '宫女', at: [-257.4, -24], walk: [[-256, 0], [-257.4, -24], [-258.6, -43]], doing: '往万方安和送茶点' }, { from: 0, who: '太监', at: [-261.4, -119], face: -Math.PI / 2, doing: '守着万方安和的东门' }, { from: 0, who: '花匠', at: [-290, 71.4], face: 2.6, doing: '修剪十字亭边的灌木' },
  { from: 0, who: '侍卫', at: [-384.6, 131.6], face: -Math.PI / 2, doing: '等着比射箭' }, { from: 0, who: '侍卫', at: [-384.8, 134.6], face: -Math.PI / 2, doing: '等着比射箭' }, { from: 0, who: '侍卫', at: [-384.4, 137.8], face: -Math.PI / 2, doing: '等着比射箭' }, { from: 0, who: '武官', at: [-383.4, 116.4], face: -.9, doing: '看侍卫们比射箭' }, { from: 0, who: '花匠', at: [-430, 117], face: 1.2, doing: '割平地上的草' },
  // ---- 福海一圈 ----
  { from: 0, who: '侍卫', at: [256.6, -24.4], face: -Math.PI / 2, doing: '守九孔桥西头' }, { from: 0, who: '侍卫', at: [368.6, -24.4], face: Math.PI / 2, doing: '守九孔桥东头' }, { from: 0, who: '花匠', at: [292, -150.4], face: 0, doing: '看着池里的荷花' }, { from: 0, who: '太监', at: [310, -157], face: 0, doing: '在曲院风荷殿前听差' },
  { from: 0, who: '侍卫', at: [738, -101.4], face: Math.PI / 2, doing: '守桥头' }, { from: 0, who: '太监', at: [772.4, -96.4], face: 0, doing: '等着敲钟' }, { from: 0, who: '太监', at: [792.6, -40.4], face: 0, doing: '守广育宫的山门' }, { from: 0, who: '花匠', at: [754, -58], face: -1.8, doing: '修剪水边的柳枝' },
  { from: 0, who: '太监', at: [920.6, -112.4], face: 0, doing: '在别有洞天殿前听差' }, { from: 0, who: '宫女', at: [891.6, -109], walk: [[891.6, -109], [881, -110.6]], doing: '往时赏斋送茶' }, { from: 0, who: '花匠', at: [944, -116.4], face: .4, doing: '给花浇水' },
  { from: 0, who: '太监', at: [961.4, -291.4], face: -Math.PI / 2, doing: '在接秀山房前听差' }, { from: 0, who: '宫女', at: [957, -277], walk: [[957, -277], [955.4, -262]], doing: '往澄练楼送点心' }, { from: 0, who: '太监', at: [929, -567.4], face: -Math.PI / 2, doing: '在涵虚朗鉴殿前听差' }, { from: 0, who: '管园官员', at: [932, -520], walk: [[931.6, -526], [934.4, -494], [936.4, -462]], doing: '沿着福海查看' },
  { from: 0, who: '侍卫', at: [884, -663.4], face: 0, doing: '守方壶胜境的码头' }, { from: 0, who: '太监', at: [882, -788], walk: [[882, -788], [860, -788], [846, -791]], doing: '给哕鸾殿送供品' }, { from: 0, who: '花匠', at: [918, -788], face: 2.8, doing: '照看院里的花木' }, { from: 0, who: '太监', at: [947.6, -793], face: -Math.PI / 2, doing: '守蕊珠宫的门' }, { from: 0, who: '管园官员', at: [944, -776], face: 1.2, doing: '查看船坞里的船' },
  { from: 0, who: '太监', at: [534.4, -817], face: 0, doing: '在四宜书屋前听差' }, { from: 0, who: '太监', at: [556.4, -780], walk: [[556.6, -774], [555.4, -790], [562, -801.6], [564, -801.7]], doing: '往葄经馆送书' }, { from: 0, who: '花匠', at: [548, -812], face: 1.4, doing: '修竹子' },
  { from: 0, who: '太监', at: [498.4, -656.6], face: 0, doing: '在平湖秋月殿前听差' }, { from: 0, who: '宫女', at: [540, -670], walk: [[526, -663.4], [552, -674.8]], doing: '往两峰插云送茶' }, { from: 0, who: '侍卫', at: [684, -693.8], face: 0, doing: '守北岸的码头' },
  { from: 0, who: '太监', at: [345.4, -602.6], face: 0, doing: '在廓然大公殿前听差' }, { from: 0, who: '花匠', at: [357.4, -699.4], face: Math.PI, doing: '给石头山边的花浇水' }, { from: 0, who: '太监', at: [371, -620], walk: [[371, -610], [371, -626], [385, -641]], doing: '往绮吟堂送书' },
  { from: 0, who: '太监', at: [408.4, -486.6], face: Math.PI / 2, doing: '在澡身浴德前听差' }, { from: 0, who: '宫女', at: [389.4, -480], walk: [[389.4, -472], [389.4, -505]], doing: '往静香馆送水' }, { from: 0, who: '侍卫', at: [440, -297], face: Math.PI / 2, doing: '守西岸的码头' },
  { from: 0, who: '侍卫', at: [680.6, -370.4], face: 0, doing: '守蓬岛瑶台的码头' }, { from: 0, who: '太监', at: [679.4, -397.6], face: 0, doing: '在蓬岛瑶台殿前听差' }, { from: 0, who: '宫女', at: [698.5, -388], walk: [[697.5, -386], [697.5, -399]], doing: '往畅襟楼送茶' }, { from: 0, who: '花匠', at: [731, -389], face: 1.2, doing: '修剪岛上的柳枝' },
  // ---- 北边水田、书院 ----
  { from: 0, who: '农夫', at: [10, -386], face: .6, doing: '给稻子拔草' }, { from: 0, who: '农夫', at: [21, -389], face: -.8, doing: '给稻子拔草' }, { from: 0, who: '农夫', at: [56, -361], face: 2.2, doing: '看田里的水够不够' }, { from: 0, who: '农夫', at: [78.3, -408], face: -2.76, doing: '等着踩水车' }, { from: 0, who: '农夫', at: [100, -472], face: 1.1, doing: '给稻子拔草' },
  { from: 0, who: '太监', at: [14, -331.6], face: 0, doing: '守田字殿的南门' }, { from: 0, who: '太监', at: [-13, -338], walk: [[-13, -334], [-13, -371], [6, -373.6]], doing: '往稻香亭送茶' }, { from: 0, who: '侍卫', at: [6, -317.6], face: 0, doing: '守澹泊宁静的码头' }, { from: 0, who: '太监', at: [-100.4, -283], face: -Math.PI / 2, doing: '在映水兰香前听差' },
  { from: 0, who: '太监', at: [18, -447.4], face: 0, doing: '看水轮转得顺不顺' }, { from: 0, who: '侍卫', at: [-3.4, -482.6], face: 0, doing: '守文源阁的门' }, { from: 0, who: '侍卫', at: [3.4, -482.6], face: 0, doing: '守文源阁的门' }, { from: 0, who: '管园官员', at: [6, -548], face: 0, doing: '查点阁里的书' }, { from: 0, who: '太监', at: [-27, -520], walk: [[-27, -512], [-28, -544], [-2, -547.4]], doing: '往文源阁送书' },
  { from: 0, who: '太监', at: [-206, -515], face: 0, doing: '在濂溪乐处殿前听差' }, { from: 0, who: '花匠', at: [-190, -513.4], face: -.4, doing: '看着湖里的荷花' }, { from: 0, who: '宫女', at: [-179.5, -520], walk: [[-179.9, -516], [-179.5, -538], [-179.5, -548]], doing: '往云霞舒卷楼送点心' }, { from: 0, who: '太监', at: [-80, -716.4], face: 0, doing: '在多稼如云前听差' }, { from: 0, who: '花匠', at: [-92, -695], face: .3, doing: '看着池里的荷花' },
  { from: 0, who: '太监', at: [44, -700], face: 0, doing: '在鱼跃鸢飞楼下听差' }, { from: 0, who: '宫女', at: [40.5, -655.5], walk: [[40.5, -647.5], [40.5, -683.5], [30.5, -682.5]], doing: '往铺翠环流楼送茶' }, { from: 0, who: '太监', at: [133, -684], face: -Math.PI / 2, doing: '在西峰秀色前听差' }, { from: 0, who: '花匠', at: [162, -688], face: 1.2, doing: '修剪院里的花木' }, { from: 0, who: '宫女', at: [170, -670], walk: [[162, -668.6], [202, -670]], doing: '往一堂和气送水' },
  { from: 0, who: '农夫', at: [68, -755.6], walk: [[64, -756], [94, -753.4], [122, -751], [144, -749.2]], doing: '从田里回村' }, { from: 0, who: '农夫', at: [50, -768.6], face: .5, doing: '在草屋前歇一会儿' }, { from: 0, who: '农夫', at: [90, -816], face: 2.4, doing: '给稻子拔草' }, { from: 0, who: '农夫', at: [190, -818], face: -2.2, doing: '看田里的水够不够' }, { from: 0, who: '农夫', at: [130, -782], face: Math.PI, doing: '给菜地浇水' }, { from: 0, who: '挑水人', at: [246, -756.8], walk: [[250, -757.4], [212, -753.8], [178, -752.8]], doing: '从河里挑水' },
  { from: 0, who: '扮店家的太监', at: [204.6, -410.6], face: Math.PI / 2, doing: '守着铺子' }, { from: 0, who: '扮店家的太监', at: [211.4, -394], face: -Math.PI / 2, doing: '招呼来逛的人' }, { from: 0, who: '扮店家的太监', at: [204.6, -376.4], face: Math.PI / 2, doing: '守着铺子' }, { from: 0, who: '扮店家的太监', at: [211.4, -361.6], face: -Math.PI / 2, doing: '守着铺子' }, { from: 0, who: '扮店家的太监', at: [208, -424], walk: [[207.4, -428], [207.6, -361]], doing: '扮成挑担子卖货的，来回叫卖' }, { from: 0, who: '太监', at: [209.4, -372], walk: [[209.4, -361], [209.2, -420]], doing: '扮成逛街的人' },
  { from: 0, who: '戏班', at: [271.9, -331.8], up: 1.13, face: Math.PI, doing: '在台上唱戏' }, { from: 0, who: '戏班', at: [268, -331.4], up: 1.13, face: Math.PI - .5, doing: '在台上唱戏' }, { from: 0, who: '太监', at: [285, -350], face: 0, doing: '等皇帝来听戏' }, { from: 0, who: '宫女', at: [248, -346], walk: [[236, -344], [248, -345], [254, -352]], doing: '往看戏的楼送茶点' }, { from: 0, who: '太监', at: [150, -392.4], face: Math.PI / 2, doing: '把酒杯放进水里' },
  { from: 0, who: '侍卫', at: [203.8, -482.9], face: 0, doing: '守舍卫城的南门' }, { from: 0, who: '侍卫', at: [211.7, -482.9], face: 0, doing: '守舍卫城的南门' }, { from: 0, who: '僧人', at: [202, -517], face: 0, doing: '等着上殿念经' }, { from: 0, who: '僧人', at: [193, -525], walk: [[193, -519], [193, -543], [205, -545]], doing: '往仁慈殿送香' }, { from: 0, who: '僧人', at: [214, -546], face: Math.PI, doing: '扫院子' },
  // ---- 西北角五景 ----
  { from: 0, who: '花匠', at: [-234, -213.6], face: Math.PI, doing: '给桃树剪枝' }, { from: 0, who: '花匠', at: [-287, -268], walk: [[-288, -264], [-288, -240], [-287, -222]], doing: '查看山上的桃树' }, { from: 0, who: '太监', at: [-219, -213.6], face: 0, doing: '在壶中日月长轩前听差' }, { from: 0, who: '太监', at: [-283.4, -300], face: 0, doing: '守着桃花坞的书房' }, { from: 0, who: '宫女', at: [-192.8, -192], walk: [[-193, -187], [-192.6, -198]], doing: '往天然佳妙送茶' },
  { from: 0, who: '僧人', at: [-514, -132.6], face: 0, doing: '守月地云居的山门' }, { from: 0, who: '僧人', at: [-519, -152], walk: [[-519, -150], [-519, -162]], doing: '清扫院子' }, { from: 0, who: '僧人', at: [-508.2, -180], walk: [[-508.2, -170], [-508.2, -189]], doing: '往后殿添灯油' }, { from: 0, who: '僧人', at: [-496, -222], walk: [[-498.6, -222], [-489.6, -221.4]], doing: '往法源楼送经书' }, { from: 0, who: '太监', at: [-586.6, -181], face: 0, doing: '照看庙里的香火' },
  { from: 0, who: '侍卫', at: [-555.4, -340.4], face: 0, doing: '守安佑宫的牌坊' }, { from: 0, who: '侍卫', at: [-540.6, -340.4], face: 0, doing: '守安佑宫的牌坊' }, { from: 0, who: '太监', at: [-553.4, -403.6], face: 0, doing: '守安佑门' }, { from: 0, who: '太监', at: [-542.6, -403.6], face: 0, doing: '守安佑门' }, { from: 0, who: '太监', at: [-540, -455.6], face: 0, doing: '等着上殿点香' }, { from: 0, who: '太监', at: [-556, -434.6], walk: [[-552, -434.2], [-560, -435.4]], doing: '清扫院子' }, { from: 0, who: '管园官员', at: [-529.4, -276], face: Math.PI / 2, doing: '看殿里刻的《圆明园记》' },
  { from: 0, who: '僧人', at: [-414.4, -410.4], face: 0, doing: '守日天琳宇的前楼' }, { from: 0, who: '僧人', at: [-422.6, -416], walk: [[-422.6, -412], [-423, -432], [-422.4, -450]], doing: '往后楼送供品' }, { from: 0, who: '太监', at: [-385.4, -386.2], face: -2.4, doing: '给灯亭添灯油' }, { from: 0, who: '僧人', at: [-365.4, -397.6], face: 0, doing: '守瑞应宫的庙门' },
  { from: 0, who: '太监', at: [-404.6, -579], face: 0, doing: '在抒藻轩前听差' }, { from: 0, who: '宫女', at: [-386.6, -590], walk: [[-386.6, -578], [-386.6, -602]], doing: '往倬云楼送茶' }, { from: 0, who: '花匠', at: [-350.4, -475], face: 0, doing: '照看松树' }, { from: 0, who: '管园官员', at: [-330.6, -545], face: Math.PI, doing: '看水涨了多少' },
];
/** 他们说的话，句句有出处。 */
export const SIJING_WORDS: Array<{ who: Post['who']; from: number; says: Array<[text: string, source: string]> }> = [
  { who: '太监', from: 0, says: [['后湖一圈九个岛，说的就是天下九州。', '《钦定日下旧闻考》卷八十'], ['那座楼三层，里头摆着报时的钟。', '《钦定日下旧闻考》卷八十'], ['坦坦荡荡的池子里，养着几千条鱼。', '《钦定日下旧闻考》卷八十一'], ['福海当中三个小岛，最大的那个叫蓬岛瑶台，从前叫蓬莱洲。', '《钦定日下旧闻考》卷八十二'], ['四宜书屋后来照海宁陈家的园子改过，皇上给它改名叫安澜园。', '《钦定日下旧闻考》卷八十二'], ['田字殿四面都开门，走到哪一面，外头都是稻田。', '《钦定日下旧闻考》卷八十一'], ['舍卫城南边那条长街，东边是同乐园，过了桥就是城门。', '《钦定日下旧闻考》卷八十二'], ['安佑宫是照着寿皇殿盖的，供着圣祖、世宗的御容。', '《钦定日下旧闻考》卷八十一'], ['安佑门外头三座石桥，两边各有一座井亭。', '《钦定日下旧闻考》卷八十一'], ['日天琳宇那几座佛楼，照的是雍和宫后头的样子。', '《钦定日下旧闻考》卷八十一'], ['书院东边那排弯弯的屋子，像一牙新月，叫眉月轩。', '《钦定日下旧闻考》卷八十一']] },
  { who: '花匠', from: 0, says: [['镂月开云的殿用楠木做，瓦有两种颜色，殿前种着几百株牡丹。', '《钦定日下旧闻考》卷八十'], ['杏花春馆开着菜圃，四处种杏树，像乡下的村子。', '《钦定日下旧闻考》卷八十一'], ['「曲院风荷」的名字从西湖来，池上那座石桥有九个孔。', '《钦定日下旧闻考》卷八十二'], ['武陵春色一带山桃上万株，沿着溪水往北走都是。', '乾隆皇帝《武陵春色》诗，见《钦定日下旧闻考》卷八十一']] },
  { who: '侍卫', from: 0, says: [['西边那片平地，平时给侍卫比射箭，灯节的时候看火戏。', '《钦定日下旧闻考》卷八十一'], ['带武官来见皇上、比射箭，都在二宫门。', '《钦定日下旧闻考》卷八十'], ['九孔桥两头各有一座牌坊，西边写「金鳌」，东边写「玉蝀」。', '《钦定日下旧闻考》卷八十二'], ['这座琉璃牌坊，朝南写着「鸿慈永祜」，朝北写着「燕翼长诒」。', '《钦定日下旧闻考》卷八十一']] },
  { who: '大臣', from: 0, says: [['大宫门左右的朝房，是我们等候的地方。', '《钦定日下旧闻考》卷八十'], ['皇上在勤政亲贤殿看奏折，召我们进去说话。', '《钦定日下旧闻考》卷八十']] },
  { who: '先生', from: 0, says: [['「前垂天贶」这块匾，是世宗皇帝写的。', '《钦定日下旧闻考》卷八十二'], ['东边那间厅里供着孔子，叫「斯文在兹」。', '《钦定日下旧闻考》卷八十二']] },
  { who: '皇子', from: 0, says: [['我们住在东边的四所，过了小河就是念书的地方。', '《钦定日下旧闻考》卷八十二']] },
  { who: '宫女', from: 0, says: [['长春仙馆收拾出来，给太后歇息、用膳。', '《钦定日下旧闻考》卷八十一'], ['平湖秋月在福海西北角，三间屋子正对着湖。', '《钦定日下旧闻考》卷八十二'], ['西峰秀色对岸的小山叫小匡庐，仿的是庐山。', '《钦定日下旧闻考》卷八十二'], ['桃花坞是皇上从前读书的地方，匾上写「乐善堂」。', '《钦定日下旧闻考》卷八十一']] },
  { who: '管园官员', from: 0, says: [['四十处景都画成了图，皇上每一处写了一首诗。', '《圆明园四十景图咏》，1744年'], ['文源阁收着一部《四库全书》，楼是照宁波天一阁的样子修的。', '《钦定日下旧闻考》卷八十一'], ['过了溪上的桥，有座石牌坊，叫「断桥残雪」。', '《钦定日下旧闻考》卷八十一']] },
  { who: '农夫', from: 0, says: [['园里专留了一片地，种稻、种麦，屋子也照乡下的样子盖。', '王致诚1743年的信'], ['北远山村这一带，河南河北都是稻田，屋名也多带「稻」字、「耕」字。', '《钦定日下旧闻考》卷八十二'], ['田字殿西边有座观稼轩，朝东对着稻田，就是看人种稻的地方。', '《钦定日下旧闻考》卷八十一']] },
  { who: '扮店家的太监', from: 0, says: [['每年新年，这条街上开起古玩铺、估衣铺、茶馆、饭馆，店家都是我们扮的。', '姚元之《竹叶亭杂记》卷一'], ['饭馆里跑堂的，专挑嗓门亮的来当。', '姚元之《竹叶亭杂记》卷一'], ['到了正月十九，街就收了。', '姚元之《竹叶亭杂记》卷一'], ['做买卖的、挑担的、当差的，都是太监扮的，好让皇上看看城里的热闹。', '王致诚1743年的信']] },
  { who: '戏班', from: 0, says: [['这座戏台叫清音阁，朝北，皇上坐在对面的楼里看。', '《钦定日下旧闻考》卷八十二'], ['台子上下三层，宫里这样的大戏台没有几座。', '《科技日报》2024年8月9日文章']] },
  { who: '僧人', from: 0, says: [['进了南门，头一座殿叫寿国寿民，后面是仁慈殿、普福宫。', '《钦定日下旧闻考》卷八十二'], ['南门上的多宝阁供着关帝，匾上写「至圣大勇」。', '《钦定日下旧闻考》卷八十二'], ['月地云居的山门写着「清净地」，前殿四面都是五间。', '《钦定日下旧闻考》卷八十一'], ['中前楼供关帝，西前楼供玉皇大帝。', '《钦定日下旧闻考》卷八十一'], ['瑞应宫三座殿，供的都是龙神。', '《钦定日下旧闻考》卷八十一']] },
];

/** 一池鱼。身子一截一尾，贴着水面；每条绕自己的小圈，圈子不碰池边。 */
export function shoalSpots(ring: Point[], count: number) {
  const [x0, z0, x1, z1] = boxOf(ring); const out: Array<{ x: number; z: number; r: number; start: number; way: number; size: number; tint: number }> = [];
  for (let i = 0; out.length < count && i < count * 30; i += 1) { const [x, z] = [x0 + luckAt(i, 3.1, 1) * (x1 - x0), z0 + luckAt(i, 7.7, 2) * (z1 - z0)]; if (!inRing(ring, x, z)) continue; const room = gap(ring, x, z, true) - .9; if (room < 1.4) continue; const r = 1.2 + luckAt(i, 1.3, 3) * Math.min(3.2, room - 1.3); const n = 6 + Math.floor(luckAt(i, 5.9, 4) * 8); const start = luckAt(i, 2.2, 5) * 6.28; const way = luckAt(i, 9.1, 6) < .5 ? 1 : -1;
    for (let k = 0; k < n && out.length < count; k += 1) { const own = Math.max(.7, Math.min(room, r + (luckAt(i, k, 7) - .5) * 1.1)); out.push({ x, z, r: own, start: start - way * (k * .16 + luckAt(k, i, 8) * .2), way, size: .75 + luckAt(k, i, 9) * .6, tint: luckAt(i * 1.7, k, 10) }); } }
  return out;
}
function fishOf(ring: Point[], count: number) {
  // 俯看的鱼：头圆、腰粗、尾巴分叉，背当中略高；身长约三十厘米
  const side: Point[] = [[.15, .012], [.10, .034], [.02, .045], [-.06, .030], [-.10, .012], [-.17, .045]]; const spots: number[] = []; const index: number[] = []; side.forEach(([z, w], i) => { spots.push(-w, 0, z, 0, i < 4 ? .022 : .006, i === 5 ? z + .035 : z, w, 0, z); if (i) { const k = i * 3; index.push(k - 3, k, k - 2, k, k + 1, k - 2, k - 2, k + 1, k - 1, k + 1, k + 2, k - 1); } });
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); shape.setIndex(index); shape.computeVertexNormals(); const list = shoalSpots(ring, count);
  shape.setAttribute('swim', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(({ r, start, way, size }) => [r, start, way, size])), 4));
  const paint = coat(new THREE.MeshStandardMaterial({ roughness: .4, side: THREE.DoubleSide }), 'sijing-fish', { head: 'attribute vec4 swim;', vertex: [
    ['#include <begin_vertex>', `vec3 transformed = position * swim.w; { float a = swim.y + swim.z * uTime * (.16 + .10 * fract(swim.y * 7.3)) / max(.6, swim.x * .4); transformed.x += sin(uTime * 5.0 + swim.y * 9.0 + position.z * 16.0) * .012 * smoothstep(.10, -.17, position.z); float t = -a + (swim.z > 0.0 ? 0.0 : 3.14159); float s = sin(t), c = cos(t); transformed = vec3(transformed.x * c + transformed.z * s, transformed.y, transformed.z * c - transformed.x * s) + vec3(cos(a) * swim.x, 0.0, sin(a) * swim.x); }`],
    ['#include <project_vertex>', `#include <project_vertex>
      { /* 水面画的时候往前挪了一截（见 walk-river.ts），鱼也跟着挪，不然远了就沉下去看不见 */ float away = -mvPosition.z; float pull = min(away * .4, 9.0 * away * away / (max(.4, cameraPosition.y) * 620.0)); vec4 near = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + pull, 1.0); gl_Position.z = near.z / near.w * gl_Position.w; }`]] });
  const mesh = new THREE.InstancedMesh(shape, paint, list.length); const tones = [0xb8431c, 0xc65a1e, 0xd98a2a, 0x8f2a18, 0x3a3f38, 0xd8cdb8].map((tone) => new THREE.Color(tone)); list.forEach(({ x, z, tint }, i) => { mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, .075, z)); mesh.setColorAt(i, tones[Math.floor(tint * 5.99)]); }); mesh.frustumCulled = false; mesh.receiveShadow = true; return { shape, paint, mesh };
}
/** 零件里原先有占位的叶子，铺了真叶丛就把它们剪掉，只留木架、泥土。 */
const LEAFED = /^(藤架|牡丹台|菜畦)$/;
function stripped(whole: THREE.BufferGeometry, part: string) {
  const [at, color, index] = [whole.getAttribute('position'), whole.getAttribute('color'), whole.index!]; const keep: number[] = [];
  for (let i = 0; i < index.count; i += 3) { const three = [0, 1, 2].map((k) => index.getX(i + k)); const high = Math.max(...three.map((k) => at.getY(k))); const [r, g, b] = [0, 1, 2].map((c) => three.reduce((sum, k) => sum + color.getComponent(k, c), 0)); const leaf = part === '藤架' ? high > 2.71 || g / b > 2.4 : g > r * 1.15 && (part === '菜畦' || high > .5); if (!leaf) keep.push(...three); }
  const shape = new THREE.BufferGeometry(); Object.entries(whole.attributes).forEach(([name, value]) => shape.setAttribute(name, value)); shape.setIndex(keep); return shape;
}
/** 画不画荷花：手机上画不画由 walk-plants.ts 的 phoneLotus 管。开发时想在手机档量快慢，先在浏览器里记一笔 sessionStorage 的 shsh-lotus。 */
export const lotusOn = (small: boolean) => { if (import.meta.env.DEV && globalThis.sessionStorage?.getItem('shsh-lotus')) phoneLotus.on = true; return !small || phoneLotus.on; };
/** 当中有岛的几片水。 */
const ISLED = new Set(['福海', '濂溪乐处湖', '文源阁水池']);
/** 搭园子。city 的坐标已经乘过，除以 SHRINK 就是米。 */
export function buildSijing(city: City, step: number, rich: Rich | undefined, paving: { flat: THREE.Material; slab: THREE.Material; wash: THREE.Material; block: THREE.Material } | null): WalkWorld {
  let greens: Plants | null = null; let crop: ReturnType<typeof rice.build> | null = null; const gone = { now: false }; /** 哪些八米见方的格子里或旁边有叶丛。 */ const leafy = new Set<string>(); const own: Array<{ dispose: () => void }> = []; const metres = ([x, z]: Point): Point => [x / SHRINK, z / SHRINK]; holdLate();
  const wets = city.zones.filter(({ kind, name, poly }) => kind === 'water' && poly && (name === '坦坦荡荡鱼池' || name === '小池')).map(({ name, poly }) => ({ name, ring: poly!.map(metres) }));
  const wet = (x: number, z: number, pad = 0) => soaked(x, z) || offShore(x, z) < pad || wets.some(({ ring }) => inRing(ring, x, z) || gap(ring, x, z, true) < pad);
  // 房子由 buildWorld 照数据立，那是在这之后；种树、插石头要先知道它们占了哪里。
  const full = new Blocks(); (city.walk?.marks ?? []).forEach((mark) => { if (!mark.at) return; const [x, z] = metres(mark.at); const turn = mark.turn ?? 0; const [s, c] = [Math.sin(turn), Math.cos(turn)]; markSolids(mark.part).forEach(({ box, top, turn: more = 0 }) => { if (box && top > .2) full.add(x + box[0] * c + box[1] * s, z + box[1] * c - box[0] * s, box[2], box[3], 3, turn + more); }); });
  const town: City = { ...city, walls: [], zones: city.zones.filter(({ kind, name }) => kind === 'water' && !ISLED.has(name ?? '')) }; // 这几处当中有岛，照整片水面（net）认，不照这一圈岸线
  const world = buildWorld(town, step, rich, ({ blocks, group, paints, plot }) => {
    const plate = (ring: Point[], y: number, material: THREE.Material) => { const geometry = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2); const uv = geometry.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 22, uv.getY(i) / 22); own.push(geometry); const mesh = new THREE.Mesh(geometry, material); mesh.position.y = y; mesh.receiveShadow = true; group.add(mesh); };
    const lawn = rich ? lawnOf(paints.grass) : paints.grass; if (rich) own.push(lawn); // 盛夏的草：比别的城绿，少露土
    plate([[-1300, -1750], [1850, -1750], [1850, 1300], [-1300, 1300]], -.012, lawn);
    const turf = rich ? slopePaint(rich.skins, true) : paints.hill; if (rich) own.push(turf); // 园子里养护过的土山，草皮盖满；踩出来的小路另铺
    heaps().forEach((heap) => { const geometry = heapShape(heap); own.push(geometry); const mesh = new THREE.Mesh(geometry, turf); mesh.receiveShadow = mesh.castShadow = true; group.add(mesh); });
    PLAN.courts.forEach(([x0, z0, x1, z1, up = 0], i) => plate([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], up + .006 + i * .0004, paving?.flat ?? paints.stone));
    paths.forEach(({ line, wide }, i) => plate(ribbon(line, wide), .016 + (i % 48.5) * .0007, wide >= 2.4 ? paving?.slab ?? paints.stone : paints.ground));

    if (rich) { crop = rice.build(rich.small); own.push(crop); group.add(crop.group); }
    // 荷塘、藤架、牡丹花台、菜畦：叶和花由 walk-plants.ts 铺，位置都是示意。荷花手机上还没定，先不画。
    if (rich && plantsNow()) {
      const list: Stand[] = [...(lotusOn(rich.small) ? PLAN.ponds : []).flatMap((ring, i) => lotusField(ring, { level: .05, shore: .1, seed: 1 + i * .37 })), ...PLAN.runs.flatMap(({ part, line }) => { const [[ax, az], [bx, bz]] = [line[0], line[line.length - 1]]; const long = Math.hypot(bx - ax, bz - az); const [ux, uz] = [(bx - ax) / long, (bz - az) / long]; const at = (u: number, v: number): Point => [ax + ux * u - uz * v, az + uz * u + ux * v]; const bed = (half: number, end: number) => [at(end, -half), at(long - end, -half), at(long - end, half), at(end, half)];
        if (part === '藤架') { const n = Math.max(1, Math.round(long / 4)) * 2; return trellis({ at: at(long / 2, 0), wide: long, deep: 2.6, high: 2.66, turn: -Math.atan2(uz, ux), posts: Array.from({ length: n }, (_, k) => k).flatMap((k) => [at((k * long) / n + .1, 1.1), at((k * long) / n + .1, -1.1)]) }); }
        return part === '牡丹台' ? peonyBed(bed(.7, .15), { level: .42, room: .95, edge: .3, seed: ax }) : part === '菜畦' ? vegBed(bed(1, .3), { level: .13, room: .5, rows: .55, seed: az }) : []; })];
      greens = makePlants(list, rich.small); greens.group.name = '荷塘'; own.push(greens); group.add(greens.group); list.forEach(({ x, z }) => { for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) leafy.add(`${Math.floor(x / 8) + a},${Math.floor(z / 8) + c}`); });
    }

    // ---- 院墙、游廊、栏杆…… ---- 五十米一格合成一批，远了换粗的。
    const cells = new Map<string, Unit[]>(); units.forEach((unit) => { const key = `${unit.part}|${Math.floor(unit.x / 50)},${Math.floor(unit.z / 50)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key)!.push(unit); });
    cells.forEach((list, key) => {
      const part = key.split('|')[0]; const [cx, cz] = [list.reduce((sum, { x }) => sum + x, 0) / list.length, list.reduce((sum, { z }) => sum + z, 0) / list.length]; const lod = new THREE.LOD(); lod.position.set(cx, 0, cz);
      [[part, 0], [`${part}~far`, rich?.small ? 34 : 44]].forEach(([name, far]) => { const level = new THREE.Group(); markPieces(name as string).forEach(({ paint, shape: whole }) => { const shape = greens && LEAFED.test(part) && paint === 'timber' ? stripped(whole, part) : whole; if (shape !== whole) own.push(shape); const skin = markSkin(paint, paints as Record<Paint, THREE.Material>, Boolean(shape.attributes.color)); const mesh = new THREE.InstancedMesh(shape, massed(skin), list.length); mesh.userData.plain = skin; list.forEach(({ x, y, z, turn, stretch }, i) => mesh.setMatrixAt(i, place(x - cx, y, z - cz, turn, stretch, 1, 1))); mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); own.push(mesh); level.add(mesh); }); if (level.children.length) lod.addLevel(level, far as number, .08); });
      if (lod.levels.length) { lod.updateMatrixWorld(true); group.add(lod); }
    });
    units.forEach(({ part, x, y, z, turn, stretch }) => { const [s, c] = [Math.sin(turn), Math.cos(turn)]; markSolids(part).forEach(({ box, roof, top, low = 0, turn: more = 0, ramp }) => { if (!box || roof || (part === '月门' && top < .2)) return; /* 月门的门槛一拃高，抬脚就过，不算挡路 */ const [bx, bz] = [box[0] * stretch, box[1]]; blocks.add(x + bx * c + bz * s, z + bz * c - bx * s, box[2] * stretch, box[3], top + y, turn + more, low + y, ramp ?? false); }); });

    // 坦坦荡荡的鱼：乾隆皇帝诗里说有几千条，这里只放几百条。十来条一群，绕着圈慢慢游（示意）。
    if (rich) { const shoals = fishOf(PLAN.pools[0], rich.small ? 90 : 300); own.push(shoals.shape, shoals.paint, shoals.mesh); group.add(shoals.mesh); }

    // 树池：砖地上留一方土，四边压一圈石条；盆景：石座上一只青瓷盆。都是示意。
    if (PLAN.pits.length) { const flat = (grow1: number, y: number, material: THREE.Material) => { const all = mergeGeometries(PLAN.pits.map(([x, z, wide]) => new THREE.PlaneGeometry(wide + grow1, wide + grow1).rotateX(-Math.PI / 2).translate(x, y, z)))!; own.push(all); const mesh = new THREE.Mesh(all, material); mesh.receiveShadow = true; group.add(mesh); }; flat(.36, .046, paving?.block ?? paints.stone); flat(0, .058, paints.ground); }
    const dress = (list: Point[]) => {
      const tone = (shape: THREE.BufferGeometry, r: number, g: number, b: number) => { const n = shape.attributes.position.count; shape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [r, g, b]).flat(), 3)); return shape.index ? shape.toNonIndexed() : shape; };
      const seat = tone(new THREE.BoxGeometry(.62, .42, .62).translate(0, .21, 0), .42, .41, .38); const bowl = tone(new THREE.LatheGeometry([[.20, .42], [.30, .47], [.36, .62], [.37, .76], [.41, .80], [.41, .84], [.34, .84], [.33, .74], [0, .74]].map(([r, y]) => new THREE.Vector2(r, y)), 18), .16, .30, .34);
      const shape = mergeGeometries([seat, bowl])!; const paint = coat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, side: THREE.DoubleSide }), 'sijing-pots', {}); own.push(shape, paint); const mesh = new THREE.InstancedMesh(shape, paint, list.length); list.forEach(([x, z], i) => { mesh.setMatrixAt(i, place(x, 0, z, 0, 1, 1, 1)); blocks.add(x, z, .7, .7, .85); setProp(plot(x, z), 'bush1', place(x, .72, z, luckAt(x, z) * 20, .5, .55, .5)); }); mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); own.push(mesh); group.add(mesh);
    };

    // ---- 花木 ----
    const inSight = (x: number, z: number) => sightBins.near(x, z).some(({ line }) => gap(line, x, z) < 3.2 || Math.hypot(x - line[0][0], z - line[0][1]) < 5);
    const spare = (x: number, z: number, r: number) => !inSight(x, z) && blocks.free(x, z, r) && full.free(x, z, r) && !wet(x, z, .8) && offPath(x, z) > r * .5 && !rice.inside(x, z, 1) && !PLAN.courts.some(([x0, z0, x1, z1]) => x > x0 - .5 && x < x1 + .5 && z > z0 - .5 && z < z1 + .5);
    const trunks = new Map<number, Point[]>(); const grove = (i: number, k: number) => i * 4096 + k; const grow = (kind: string, x: number, z: number, size: number, water?: number) => {
      /* 树根要埋得住：坡上按树干四周最低的一处算，平地也往下送一点 */ const wide = kind === 'bamboo' ? 1 : kind === 'orchard' ? .25 : .5; const y = Math.min(heapAt(x, z), ...[0, 1, 2, 3, 4, 5].map((k) => heapAt(x + Math.cos(k * 1.047) * wide * size, z + Math.sin(k * 1.047) * wide * size))) - (kind === 'bamboo' ? .04 : .10); const luck = luckAt(x, z); if (kind === 'bamboo' || kind === 'orchard') setProp(plot(x, z), `${kind}1`, place(x, y, z, luck * 20, size, size, size)); else setTree(plot(x, z), kind as 'pine', luckAt(x, z, 2), x, y, z, luck * 20, size, water);
      if (kind !== 'bamboo') blocks.add(x, z, .55, .55, y + 4, 0, y); const id = grove(Math.floor(x / 8), Math.floor(z / 8)); if (!trunks.has(id)) trunks.set(id, []); trunks.get(id)!.push([x, z]); };
    /** 离别的树够不够远（far 不超过八米）：八米一格，看前后左右九格。 */ const apart = (x: number, z: number, far: number) => { const [i, k] = [Math.floor(x / 8), Math.floor(z / 8)]; for (let a = -1; a < 2; a += 1) for (let b = -1; b < 2; b += 1) if (trunks.get(grove(i + a, k + b))?.some(([p, q]) => Math.hypot(p - x, q - z) <= far)) return false; return true; };
    const lean = rich?.small ? 1.7 : 1; const sow = (ring: Point[], kind: string | ((luck: number) => string), room: number, clear: number, salt: number) => { const [x0, z0, x1, z1] = boxOf(ring); const n = Math.round(((x1 - x0) * (z1 - z0)) / (room * lean)); for (let i = 0; i < n; i += 1) { const [x, z] = [x0 + luckAt(i * 1.7 + salt, x0, 5) * (x1 - x0), z0 + luckAt(z0, i * 2.3 + salt, 7) * (z1 - z0)]; if (!inRing(ring, x, z) || !spare(x, z, clear) || !apart(x, z, Math.sqrt(room) * .5)) continue; const luck = luckAt(x, z, 3); grow(typeof kind === 'string' ? kind : kind(luck), x, z, .8 + luck * .4); } };
    // 湖边、河边：疏疏密密的柳树，朝水歪着；岛上空地一丛丛灌木、三五棵树。位置由排版脚本定（示意），这里再让开已经占了的地方。
    PLAN.willows.forEach(([x, z, water]) => { if (blocks.free(x, z, 1) && full.free(x, z, 2)) grow('willow', x, z, .82 + luckAt(x, z) * .36, water); });
    PLAN.trees.forEach(([x, z, kind, size]) => { if (blocks.free(x, z, size ? .7 : 1.2) && apart(x, z, 3)) grow(kind, x, z, size ?? .85 + luckAt(x, z) * .35); });
    dress(PLAN.pots);
    PLAN.shrubs.forEach(([x, z, size], i) => { if ((rich?.small && i % 2) || !blocks.free(x, z, .7)) return; setProp(plot(x, z), 'bush1', place(x, Math.min(heapAt(x, z), heapAt(x + .4, z), heapAt(x - .4, z), heapAt(x, z + .4), heapAt(x, z - .4)) - .04, z, luckAt(x, z) * 20, size, size * (.8 + luckAt(z, x) * .5), size)); });
    /** 一块散石挡多大一片：脚下多宽、多厚、多高。 */
    const rest = (part: string, x: number, z: number, turn: number, size: number) => { const [wide, deep, tall] = ({ 太湖立: [1.5, 1.2, 2.6], 太湖卧: [1.9, 1, .85], 太湖敦: [1.5, 1.05, .85] } as Record<string, number[]>)[part] ?? [.9, .8, .75]; const y = footAt(x, z, size); blocks.add(x, z, wide * size, deep * size, y + tall * size, turn, y - .2); };
    STONES_AS.forEach(([part, x, z, turn, size], i) => { if (STONES[i][2] > .75 && blocks.free(x, z, .3)) rest(part, x, z, turn, size); });
    // 湖石、假山石：太湖石那一套，同一种有几个样子。不耽误进园，搭好以后再慢慢下载；六十米一格合成一批，走远了换粗的，再远不画。
    if (rich) void loadKit('stone/taihu').then((kit) => { if (!kit || gone.now) return; const cells = new Map<string, typeof ROCKS>(); [...ROCKS, ...STONES_AS].forEach((one) => { const key = `${rockOf(one[0], one[1], one[2])}|${Math.floor(one[1] / 40)},${Math.floor(one[2] / 40)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key)!.push(one); });
      const heap = new THREE.Group(); heap.name = '太湖石'; cells.forEach((list, key) => { const part = key.split('|')[0]; const [cx, cz] = [list.reduce((sum, one) => sum + one[1], 0) / list.length, list.reduce((sum, one) => sum + one[2], 0) / list.length]; const reach = Math.max(...list.map((one) => Math.hypot(one[1] - cx, one[2] - cz))); /* 切换按这一片的中心算，把片有多大加上，免得走到跟前还是粗的 */ const lod = new THREE.LOD(); lod.position.set(cx, 0, cz);
        [part, `${part}~far`].forEach((name, i) => { const level = new THREE.Group(); Object.entries(kit.parts).filter(([full]) => full.split('|')[0] === name).forEach(([full, shape]) => { const mesh = new THREE.InstancedMesh(shape, massed(markSkin(full.split('|')[1] as Paint, paints as Record<Paint, THREE.Material>, Boolean(shape.attributes.color))), list.length); list.forEach(([, x, z, turn, size], n) => mesh.setMatrixAt(n, place(x - cx, footAt(x, z, size) - .04, z - cz, turn, size, size, size))); mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); own.push(mesh); level.add(mesh); }); if (level.children.length) lod.addLevel(level, i ? reach + (rich.small ? 8 : 12) : 0, .08); });
        if (lod.levels.length) { lod.addLevel(new THREE.Group(), part.startsWith('石壁') ? 220 : 130, .08); heap.add(lod); } }); group.add(heap); heap.updateMatrixWorld(true); });
    ROCKS.forEach(([part, x, z, turn, size]) => { const y = heapAt(x, z); if (part.startsWith('石壁')) blocks.add(x, z, 3.5 * size, 1.3 * size, y + 4.5 * size, turn); else if (part !== '太湖墩' || size > .9) rest(part, x, z, turn, size); });
    PLAN.groves.forEach(({ ring, kind, room }, i) => sow(ring, kind, room, kind === 'bamboo' ? .9 : 2.3, i * 31)); PLAN.mounds.forEach(({ ring, pad, sow: only }, i) => sow(ring, only ?? ((luck) => (luck < .5 ? 'pine' : luck < .82 ? 'broad' : 'orchard')), pad ? 26 : only ? 15 : 19, 1.7, 400 + i * 31));
    // 园外：用树林、水田、水面铺到雾边（示意）。大片大片地分：起伏的数大的是水田，很小的是水面，别处是树林；树越远越疏，不会一刀切。
    const { hub } = PLAN; const drift = (x: number, z: number) => Math.sin(x * .0137 + 1.3 + Math.sin(z * .0091) * 1.4) + Math.sin(z * .0163 - .7 + Math.sin(x * .0073) * 1.2); const out = (x: number, z: number) => (inRing(hub, x, z) ? -1 : gap(hub, x, z, true));
    const pools: Point[] = []; const beds: Point[][] = []; const ditches: Point[][] = []; const kindAt = (x: number, z: number) => { const n = drift(x, z); return n > .62 ? 'rice' : n < -1.15 ? 'pool' : 'wood'; };
    // 水田（示意）：田埂顺着水沟弯弯地走，大小不一：有的两块并成一块，有的从当中再分开；隔几排一条水沟。
    const knot = (i: number, k: number): Point => { const [x, z] = [-976 + i * 25, -950 + k * 17]; return [x + Math.sin(z * .0105 + 1) * 19 + Math.sin(z * .031) * 5 + (luckAt(x, z, 11) - .5) * 9, z + Math.sin(x * .0088 + .4) * 24 + Math.sin(x * .027 + 2) * 6 + (luckAt(z, x, 13) - .5) * 5]; };
    const mid = (ring: Point[]): Point => [ring.reduce((sum, [x]) => sum + x, 0) / ring.length, ring.reduce((sum, [, z]) => sum + z, 0) / ring.length]; const part = (p: Point, q: Point, t: number): Point => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    /** 四角往里收，留出田埂。 */ const inset = (ring: Point[], by: number) => { const [cx, cz] = mid(ring); return ring.map(([x, z]): Point => { const long = Math.hypot(x - cx, z - cz) || 1; return [x - ((x - cx) / long) * by, z - ((z - cz) / long) * by]; }); };
    for (let k = -28; k < 112; k += 1) for (let i = 0; i < 98; i += 1) {
      const cell = (from: number, to: number): Point[] => [knot(from, k), knot(to, k), knot(to, k + 1), knot(from, k + 1)]; const ring = cell(i, i + 1); const [x, z] = mid(ring); const fit = (one: Point[]) => one.every(([px, pz]) => out(px, pz) >= 24) && !wet(...mid(one), 20); const kind = kindAt(x, z); if (kind === 'wood' || !fit(ring)) continue;
      if (kind === 'pool') { pools.push([x, z]); continue; }
      if (k % 4 === 0) { const [a, b] = [knot(i, k), knot(i + 1, k)]; ditches.push([[a[0], a[1] - 1.1], [b[0], b[1] - 1.1], [b[0], b[1] + 1.1], [a[0], a[1] + 1.1]]); }
      const rice = (at: number) => { const one = cell(at, at + 1); return kindAt(...mid(one)) === 'rice' && fit(one); }; const leads = (at: number) => at % 2 === 0 && luckAt(at * 3.1 + 2, k * 1.7 + 5, 6) < .42 && rice(at) && rice(at + 1);
      if (i % 2 && leads(i - 1)) continue; /* 已经并进左边那块 */ const [p, q, r, s] = leads(i) ? cell(i, i + 2) : ring; const cut = luckAt(z, x, 6); const edge = k % 4 === 0 ? 1.5 : .9;
      const some: Point[][] = cut < .3 ? [[p, q, part(q, r, .3 + cut), part(p, s, .4 + cut * .5)], [part(p, s, .4 + cut * .5), part(q, r, .3 + cut), r, s]] : cut > .82 ? [[p, part(p, q, .42), part(s, r, .55), s], [part(p, q, .42), q, r, part(s, r, .55)]] : [[p, q, r, s]]; some.forEach((one) => beds.push(inset(one, edge)));
    }
    const quad = (ring: Point[], y: number) => { const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(ring.flatMap(([x, z]) => [x, y, z]), 3)); shape.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); shape.setIndex([0, 2, 1, 0, 3, 2]); return shape; };
    if (rich) { const shapes: THREE.BufferGeometry[] = []; beds.forEach((ring) => { const [x0, z0] = ring[0]; const shape = quad(ring, .12); const luck = luckAt(x0, z0); const tint = [.105 + luck * .055, .185 + luck * .045, .045 + luckAt(z0, x0) * .02]; shape.setAttribute('color', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => tint), 3)); shapes.push(shape); }); if (shapes.length) { const all = mergeGeometries(shapes)!; shapes.forEach((shape) => shape.dispose()); const paint = coat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }), 'sijing-rice', { paint: [['#include <color_fragment>', '#include <color_fragment>\n{ float row = sin(vWp.x * 8.0) * .5 + .5; diffuseColor.rgb *= mix(.86, .62 + .5 * row, smoothstep(60.0, 12.0, distance(vWp, cameraPosition))); }']] }); own.push(all, paint); const mesh = new THREE.Mesh(all, paint); mesh.receiveShadow = true; group.add(mesh); } }
    if (pools.length + ditches.length) { const shapes: THREE.BufferGeometry[] = [...pools.map(([x, z]) => new THREE.CircleGeometry(19, 14).rotateX(-Math.PI / 2).translate(x, .10, z)), ...ditches.map((ring) => quad(ring, .09))]; const all = mergeGeometries(shapes)!; shapes.forEach((shape) => shape.dispose()); own.push(all); const mesh = new THREE.Mesh(all, paints.lake ?? paints.water); group.add(mesh); }
    const spread = rich?.small ? 15 : 10.5; const tree = (x: number, z: number, room: number) => { const [px, pz] = [x + (luckAt(x, z) - .5) * room * .95, z + (luckAt(z, x) - .5) * room * .95]; const far = out(px, pz); if (far < 0 || wet(px, pz, 3)) return; const kind = far < 24 ? 'wood' : kindAt(px, pz); if (kind === 'pool' || (kind === 'rice' && luckAt(px, pz, 5) > .05) || luckAt(px, pz, 3) < Math.min(.55, far / 700) || !spare(px, pz, 1.4)) return; const luck = luckAt(px, pz); grow(luck < .45 ? 'pine' : luck < .85 ? 'broad' : 'willow', px, pz, .85 + luck * .45); };
    // 后湖四周种得密；西边、南边只有挨着园子的一圈密，再远就疏
    const old = (x: number, z: number) => x >= -380 && x < 380 && z >= -360 && z < 420; const near = (x: number, z: number) => old(x, z) || Math.abs(out(x, z)) < (rich?.small ? 30 : 55);
    for (let i = -28; -380 + i * spread < 1070; i += 1) for (let k = -Math.ceil(590 / spread); -360 + k * spread < 740; k += 1) { const [x, z] = [-380 + i * spread, -360 + k * spread]; if (near(x, z)) tree(x, z, spread); }
    const wide = spread * 2; for (let x = -940; x < 1480; x += wide) for (let z = -940 - wide * Math.ceil(480 / wide); z < 960; z += wide) if (!near(x, z)) tree(x, z, wide);

    return { box: PLAN.box, bare: [...PLAN.courts.map(([x0, z0, x1, z1]): Point[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]), ...PLAN.spots.filter(({ part }) => part === '码头').map(({ at: [x, z] }): Point[] => [[x - 3.2, z - 3.2], [x + 3.2, z - 3.2], [x + 3.2, z + 3.2], [x - 3.2, z + 3.2]]), ...paths.map(({ line, wide }) => ribbon(line, wide)), ...PLAN.paddies.map(({ ring }) => ring), ...PLAN.swept, ...PLAN.bridges.map(underBridge)], rivers: [], net: WATERS, brooks: [...BROOKS, ...SIJING_BROOKS], wild: [], cottages: [], fields: [], tidy: true, bridges: PLAN.bridges, keep: () => true };
  });
  /** 粉墙、石头换成园子里那套料子；假山石、小物件不换。 */
  const mine = new Set<unknown>(own); const swap = new Map<THREE.Material, THREE.Material>(); if (paving) ([['white', paving.wash], ['lime', paving.block], ['stone', paving.block]] as const).forEach(([name, next]) => { const old = hue(world.paints[name]); swap.set(old, next); swap.set(massed(old), massed(next)); });
  const repave = (group: THREE.Group) => { if (paving) group.traverse((node) => { if (node instanceof THREE.Mesh && !Array.isArray(node.material) && (!(node instanceof THREE.InstancedMesh) || mine.has(node))) node.material = swap.get(node.material as THREE.Material) ?? node.material; }); }; repave(world.group);
  const inside = (x: number, z: number) => PLAN.inside.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1); const lift = (x: number, z: number, y: number) => Math.max(y, heapAt(x, z), rice.height(x, z));
  // 远处的院子按片并起来画，近处照旧
  const plain = new Map<THREE.Material, THREE.Material>(); if (paving) [paving.wash, paving.block].forEach((paint) => plain.set(massed(paint), paint));
  world.group.traverse((node) => { if (node instanceof THREE.LOD) node.levels.forEach(({ object }) => object.children.forEach((mesh) => { const paint = mesh.userData.plain as THREE.Material | undefined; if (paint) plain.set(massed(paint), paint); })); });
  const patches = rich ? gather(world.group, plain) : null; const more: Array<ReturnType<typeof gather>> = [];
  const late = comeLate({ city, group: world.group, bridges: world.bridges, paints: world.paints, small: rich?.small ?? true, gone, dress: (made) => { repave(made); if (rich) more.push(gather(made, plain)); } });
  /** 福海边看得远些：湖面五百多米宽，照平常的雾看不到对岸。离湖岸越近放得越开。 */
  const [seaW, seaN, seaE, seaS] = boxOf(city.zones.find(({ name }) => name === '福海')!.poly!.map(metres)); const open = (x: number, z: number) => 1 + .5 * ease(1 - Math.hypot(Math.max(seaW - x, 0, x - seaE), Math.max(seaN - z, 0, z - seaS)) / 90);
  const lush = greens as Plants | null; const field = crop as ReturnType<typeof rice.build> | null; return { ...world, wet: (x, z) => world.wet(x, z) && !onDeck(x, z), ferry, detour: 620 /* 后湖一圈的岛，隔水相望，陆路得绕大半个园子 */, cull: (x, z, far) => { world.cull(x, z, far); late(x, z, far); patches?.choose(x, z); field?.choose(x, z); more.forEach((one) => one.choose(x, z)); }, open, quays: PLAN.quays, /* 坦坦荡荡的鱼池四面石栏，里头养鱼，不停船 */ lakes: world.lakes.filter(([[x, z]]) => !wets.some(({ name, ring }) => name === '坦坦荡荡鱼池' && (inRing(ring, x, z) || gap(ring, x, z, true) < 1))), /* 窄河上不走带桅杆的大船：过七米宽的河才有 */ streams: world.streams.map((one) => ({ ...one, half: Math.min(one.half, 6.9) })), /* 近旁有叶丛才重画影子，不然走一米就白画一遍 */ grow: (camera) => { const { x, y, z } = camera.position; return Boolean(lush?.update(x, z, y, camera)) && y < 9 && leafy.has(`${Math.floor(x / 8)},${Math.floor(z / 8)}`); }, /* 月门、廊子的口子窄 */ fine: true, inside, height: (x, z) => lift(x, z, world.height(x, z)), ground: (x, z, feet) => lift(x, z, world.ground(x, z, feet)), dispose: () => { gone.now = true; patches?.dispose(); more.forEach((one) => one.dispose()); own.forEach((item) => item.dispose()); world.dispose(); } };
}
