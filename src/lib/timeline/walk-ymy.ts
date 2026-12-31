/** 圆明园西洋楼：按真实大小做的一座园子，和各城共用走路、天色、名胜那一套。
 *  楼、水池、像在 scripts/walk/blender/marks_yuanmingyuan.py 里建模；这里管铺地、园墙、花木、摆设，以及喷口、人物站在哪。
 *  尺寸依据写在 src/cities/圆明园.json；花木按「圆柏剪成三、五、九层，小圆柏盆栽围着水池，花坛用砖和卵石镶边」来种，位置是示意。 */
import * as THREE from 'three';
import { walkFile } from './walk-file';
import { inTurn } from './walk-queue';
import type { City, Point } from './city-model';
import { enlarge, isReal } from './city-real';
import { riverPaint } from './walk-river';
import { makeFountains, zodiacShow, type FountainOptions, type FountainPlan, type FountainView } from './walk-fountain';
import { markPieces } from './walk-marks';
import { hue, massed, place, type Chunk, type Paint } from './walk-parts';
import { luckAt, setTree } from './walk-props';
import { buildSijing, SIJING, SIJING_CALLED, SIJING_FIRST } from './walk-sijing';
import { CHANGCHUN, CHANGCHUN_GARDEN } from './walk-changchun';
import type { Folk } from './walk-people';
import { QICHUN, QICHUN_GARDEN } from './walk-qichun';
import { YIHE, YIHE_GARDEN } from './walk-yihe';
import type { Isles } from './walk-isles';
import { coat, type Skins } from './walk-skin';
import { inRing, SHRINK } from './walk-space';
import { buildWorld, type Rich, type WalkWorld } from './walk-world';

const NAME = '圆明园';
/** 圆明三园里的几片：西洋楼、四十景、长春园、绮春园，都按真实大小走。 */
export const isYmy = (city: Pick<City, 'name'>) => city.name === NAME || isSijing(city);
/** 按 walk-isles.ts 搭的园子，一座一行。 */
export type IsleGarden = { called: Record<string, string>; first: { x: number; z: number; y: number; yaw: number; pitch: number; hour: 'day' }; posts: Array<Post & { from: number; /** 到哪一步为止，不写就一直在。 */ to?: number }>; words: Array<{ who: Post['who']; from: number; says: Array<[text: string, source: string]> }>; make: () => Isles; /** 除了侍卫、太监、宫女、官员，还要请哪种人。 */ kinds?: Folk[] };
export const isleOf = (name: string): IsleGarden | undefined => (name === CHANGCHUN ? CHANGCHUN_GARDEN : name === QICHUN ? QICHUN_GARDEN : name === YIHE ? YIHE_GARDEN : undefined);
/** 湖岛那几片中式园林：四十景、长春园。雾、草、荷花、水面的画法一样。 */
export const isSijing = (city: Pick<City, 'name'>) => city.name === SIJING || Boolean(isleOf(city.name));
/** 街景里一格是七米，这座园子不缩小，所以数据先乘回去；园墙自己砌，不用带垛口的城墙。 */
export const realSize = (city: City): City => (isReal(city) ? enlarge(city, SHRINK) : city);
/** 头一眼：站在生肖水池西边，望着海晏堂。 */
export const YMY_FIRST = { x: -190.5, z: 27.6, y: 0, yaw: 97, pitch: 5, hour: 'day' } as const;

// ---------- 园子的样子（真实的米，x 向东，z 向南，原点在大水法石龛正中） ----------
type Line = [x0: number, z0: number, x1: number, z1: number];
const WALLS: Array<{ from: number; to?: number; lines: Line[] }> = [
  { from: 0, lines: [[-420, -160, -262, -160], [-420, -160, -420, 160], [-420, 160, -262, 160], [-262, -160, -262, -8], [-262, 57, -262, 160]] },
  { from: 0, to: 0, lines: [[-262, -8, -262, 57]] },
  { from: 1, lines: [[-262, -8, -262, 14.5], [-262, 34.5, -262, 57], [-262, -8, -92, -8], [-92, -40, -92, -8], [-92, -40, 92, -40], [92, -40, 92, -21], [92, -21, 436, -21], [436, -21, 436, 49], [92, 49, 436, 49], [92, 49, 92, 64], [-92, 64, 92, 64], [-92, 57, -92, 64], [-262, 57, -92, 57], [96, -21, 96, 8.2], [96, 19.8, 96, 49], [192, -21, 192, 8.2], [192, 19.8, 192, 49]] },
];
const RINGS: Array<{ from: number; ring: Point[] }> = [{ from: 0, ring: [[-420, -160], [-262, -160], [-262, 160], [-420, 160]] }, { from: 1, ring: [[-262, -8], [-92, -8], [-92, -40], [92, -40], [92, -21], [436, -21], [436, 49], [92, 49], [92, 64], [-92, 64], [-92, 57], [-262, 57]] }];
/** 斜铺方砖的地方；直铺石板的路。 */
const SQUARES: Array<{ from: number; box: Line }> = [
  { from: 0, box: [-376, 40, -304, 122] }, { from: 0, box: [-352, -58, -328, 40] },
  { from: 1, box: [-206, -3, -92, 52] }, { from: 1, box: [-92, -16, 92, 59] }, { from: 1, box: [-262, 14, -206, 36] }, { from: 1, box: [-236, 14, -204, 43] }, { from: 1, box: [92, 4, 114, 24] }, { from: 1, box: [174, 4, 226, 24] }, { from: 1, box: [368, -4, 432, 32] },
];
const PATHS: Array<{ from: number; box: Line }> = [
  { from: 0, box: [-342.4, -61, -337.6, 48] }, { from: 0, box: [-342.4, 97, -337.6, 122] },
  { from: 1, box: [-262, 22.1, -186, 26.9] }, { from: 1, box: [-94, 22.4, 96, 27.2] }, { from: 1, box: [-2.4, 14.6, 2.4, 50.2] }, { from: 1, box: [-206, 47.2, -92, 50.2] }, { from: 1, box: [-222.4, 9, -217.6, 43] }, { from: 1, box: [96, 11.6, 114, 16.4] }, { from: 1, box: [174, 11.6, 224, 16.4] },
];
/** 花坛：中心、宽、深。里面种牡丹、月季，边上一圈矮柏篱，四角立修剪的圆柏。 */
const BEDS: Array<{ from: number; at: Point; size: [number, number]; rise?: number }> = [
  ...[-1, 1].flatMap((s): Array<{ from: number; at: Point; size: [number, number] }> => [{ from: 1, at: [s * 13, 35], size: [14, 9] }, { from: 1, at: [s * 31, 35], size: [14, 9] }, { from: 1, at: [s * 50, 35], size: [14, 9] }, { from: 1, at: [s * 13, 20.2], size: [0, 0] }]).filter(({ size }) => size[0] > 0),
  { from: 1, at: [-197, 8], size: [9, 11] }, { from: 1, at: [-197, 41.5], size: [9, 9] }, { from: 1, at: [-179, 3.4], size: [15, 7] }, { from: 1, at: [-179, 44], size: [15, 5] },
  { from: 0, at: [-358, 104], size: [16, 14] }, { from: 0, at: [-322, 104], size: [16, 14] }, { from: 0, at: [-350, 20], size: [10, 16] }, { from: 0, at: [-330, 20], size: [10, 16] },
  { from: 1, at: [66, 35], size: [10, 9] }, { from: 1, at: [-68, 35], size: [10, 9] },
];
const live = (item: { from: number; to?: number }, step: number) => item.from <= step && (item.to === undefined || step <= item.to);
const boxRing = ([x0, z0, x1, z1]: Line): Point[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

// ---------- 喷口在哪、人站哪：给喷泉、清朝人物那两路接 ----------
/** 地标自己的坐标换成园子里的：local 的 z 朝正面。 */
const from = ([x, z]: Point, turn: number) => (lx: number, y: number, lz: number): [number, number, number] => { const [s, c] = [Math.sin(turn), Math.cos(turn)]; return [x + lx * c + lz * s, y, z - lx * s + lz * c]; };
const SOUTH = ['鼠', '虎', '龙', '马', '猴', '狗']; const NORTH = ['牛', '兔', '蛇', '羊', '鸡', '猪'];
/** 按子鼠、丑牛……排的十二处名字。 */
export const HEADS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'].map((name) => `生肖-${name}`);
const poolEdge = (): Point[] => { const a = (47 * Math.PI) / 180; const arm = [0, 10.4].map((t): Point => [2.3 + Math.cos(a) * t, .4 + Math.sin(a) * t]); const right: Point[] = [[1.9, -.6], arm[0], arm[1], [10.7, 9.2], [10, 10.8], [8.2, 12], [7.4, 13.4], [7, 14.8], [5.6, 15.8], [4.2, 16.4], [3.2, 17.6], [1.8, 19], [0, 19.8]]; const lobe = right.splice(3); const mix = (p: Point, q: Point, t: number): Point => [p[0] * (1 - t) + q[0] * t, p[1] * (1 - t) + q[1] * t]; right.push(lobe[0], ...lobe.slice(1).flatMap((q, i) => [mix(lobe[i], q, .25), mix(lobe[i], q, .75)])); return [...right, [0, 19.8], ...right.map(([x, z]): Point => [-x, z]).reverse()]; };
/** 十二个兽口：比脖子正中往前伸多少米、离地多高，是从模型上量的。 */
const MOUTHS: Record<string, [out: number, high: number]> = { 鼠: [.35, 2.82], 虎: [.31, 2.84], 龙: [.38, 2.84], 马: [.36, 2.70], 猴: [.21, 2.78], 狗: [.32, 2.86], 牛: [.39, 2.74], 兔: [.28, 2.81], 蛇: [.35, 2.82], 羊: [.31, 2.75], 鸡: [.29, 2.83], 猪: [.38, 2.82] };
/** 谐奇趣南面喷水池的池心。 */
const QIQU: Point = [-340, 88];
/** 各处水池和喷口。喷多高、多粗没有实测，照铜版画估，是示意。水面比池沿低二十厘米。 */
export function fountains(step: number): Required<FountainPlan> {
  const plan: Required<FountainPlan> = { jets: [], curtains: [], pools: [] };
  // 谐奇趣南面的水池：当中三层石盆，四角石鱼，沿一圈铜管（尺寸同模型里的 qiqu_pool，示意）。1747 年秋天最先喷起来的就是这一处。
  { const [cx, cz] = QIQU; const ring = Array.from({ length: 64 }, (_, i): Point => { const t = (i / 64) * Math.PI * 2; const r = 7.1 * (.86 + .14 * Math.abs(Math.cos(2 * t)) ** .7); return [cx + Math.cos(t) * r * 1.16, cz - Math.sin(t) * r]; }); plan.pools.push({ name: '谐奇趣', ring, level: .32, depth: .74 }); plan.jets.push({ name: '石盆', at: [cx, 4.06, cz], rise: 2.2, fall: 3.42, thick: .05 });
    ([[1.75, 1.90], [1.10, 2.80], [.62, 3.45]] as const).forEach(([r, top], i, list) => plan.curtains.push({ name: '石盆', line: Array.from({ length: 28 }, (_, k): Point => [cx + Math.sin((k / 28) * Math.PI * 2) * (r + .02), cz + Math.cos((k / 28) * Math.PI * 2) * (r + .02)]), closed: true, level: top + .01, fall: i ? list[i - 1][1] : .32, flow: .55, push: .3 }));
    for (let q = 0; q < 4; q += 1) { const a = q * Math.PI / 2 + Math.PI / 4; const [x, z] = [cx + Math.sin(a) * 4.7 * 1.12, cz + Math.cos(a) * 4.7]; plan.jets.push({ name: '石鱼', at: [x - Math.sin(a) * .35, 1.25, z - Math.cos(a) * .35], turn: a + Math.PI, rise: 1.3, reach: 2.2, fall: .32, thick: .03 }); }
    for (let i = 0; i < 24; i += 1) { const a = ((i + .5) / 24) * Math.PI * 2; plan.jets.push({ name: '小管', at: [cx + Math.sin(a) * 3.1 * 1.12, .42, cz + Math.cos(a) * 3.1], rise: 1.5, fall: .32, thick: .014 }); } }
  if (step < 1) return plan;
  // 生肖池：地标朝西（转 -90 度）。
  const turn = -Math.PI / 2; const at = from([-164, 24.5], turn); const flat = (points: Point[], to: ReturnType<typeof from>) => points.map(([x, z]): Point => { const [px, , pz] = to(x, 0, z); return [px, pz]; });
  plan.pools.push({ name: '生肖池', ring: flat(poolEdge(), at), level: .3, depth: .7 });
  const a = (47 * Math.PI) / 180; const heart = at(0, 0, 8.6); /* 池心 */
  for (const [k, names] of [[1, SOUTH], [-1, NORTH]] as const) names.forEach((name, i) => { const along = 5.2 + (i - 2.5) * 1.7; const [out, high] = MOUTHS[name]; const off = .74 - out + .015; const [lx, lz] = [k * 2.3 + k * Math.cos(a) * along + k * Math.sin(a) * off, .4 + Math.sin(a) * along - Math.cos(a) * off]; const mouth = at(lx, high, lz); const [dx, dz] = [heart[0] - mouth[0], heart[2] - mouth[2]]; const far = Math.hypot(dx, dz); plan.jets.push({ name: `生肖-${name}`, at: mouth, turn: Math.atan2(dx, dz), rise: .95, reach: far - .7, fall: .3, thick: .026, off: true }); });
  plan.jets.push({ name: '石蚌', at: at(0, 1.55, -.1), rise: 1.9, fall: .8, thick: .05 }, { name: '圆盆', at: at(0, 1.95, 13.4), rise: 2.4, fall: 1.72, thick: .045 });
  plan.pools.push({ name: '圆盆', ring: Array.from({ length: 24 }, (_, i): Point => { const [px, , pz] = at(Math.sin((i / 24) * Math.PI * 2) * 1.38, 0, 13.4 + Math.cos((i / 24) * Math.PI * 2) * 1.38); return [px, pz]; }), level: 1.84, depth: .16 });
  for (const k of [1, -1]) { const [tx, , tz] = at(k * 13.6, 0, 10.6); const ring = (r: number, n: number): Point[] => Array.from({ length: n }, (_, i): Point => [tx + Math.sin((i / n) * Math.PI * 2) * r, tz + Math.cos((i / n) * Math.PI * 2) * r]); plan.pools.push({ name: '兽塔', ring: ring(1.86, 8), level: .3, depth: .6 }); plan.jets.push({ name: '兽塔', at: [tx, 4.62, tz], rise: 1.3, fall: 3.9, thick: .03 }); [[1.15, 2.45, 1.25], [.78, 3.30, 2.41], [.48, 3.95, 3.26]].forEach(([r, top], i, list) => plan.curtains.push({ name: '兽塔', line: ring(r + .02, 28), closed: true, level: top + .01, fall: i ? list[i - 1][1] : .3, flow: .55, push: .3 })); }
  // 海晏堂石阶栏杆上的小水口：往外一小股一小股地落。
  const hall = from([-155.5, 24.5], turn); for (let i = 0; i < 6; i += 1) plan.jets.push({ name: '栏杆', at: hall(-5.2 + (10.4 * (i + .5)) / 6, 5.86, 5.68), rise: .28, fall: 4.5, thick: .012 });
  for (const k of [1, -1]) { // 左右两道石阶：贴墙一段，折下来三小节，数和位置同模型里的铜嘴
    const row = (p: Point, q: Point, y0: number, y1: number, n: number) => { for (let i = 0; i < n; i += 1) { const t = (i + .5) / n; const y = y0 + (y1 - y0) * t; plan.jets.push({ name: '栏杆', at: hall(p[0] + (q[0] - p[0]) * t, y + 1.18, p[1] + (q[1] - p[1]) * t), rise: .28, fall: y, thick: .012 }); } };
    row([k * 5.2, 5.7], [k * 10.2, 5.7], 4.6, 2.3, 5);
    ([[11.896, 5.8, 0], [12.12, 7.7, .16 * k], [12.568, 9.5, .30 * k]] as const).forEach(([x, z, t], i) => { for (const e of [1, -1]) { const spot = (lx: number, lz: number): Point => [k * x + lx * Math.cos(t) + lz * Math.sin(t), z - lx * Math.sin(t) + lz * Math.cos(t)]; row(spot(e * 1.32, -.02), spot(e * 1.32, 1.97), 2.3 * (1 - i / 3), 2.3 * (1 - (i + 1) / 3), 2); } });
  }
  // 大水法。
  const oval = Array.from({ length: 48 }, (_, i): Point => { const t = (i / 48) * Math.PI * 2; return [Math.cos(t) * 11.4 * (1 + .045 * Math.cos(6 * t)), 8 - Math.sin(t) * 4.65 * (1 + .06 * Math.cos(6 * t))]; }); plan.pools.push({ name: '大水法', ring: oval, level: .32, depth: .74 });
  plan.jets.push({ name: '狮子头', at: [0, 4.40, .02], rise: .05, reach: .55, fall: 3.68, thick: .07, foam: .5 }); for (let i = 0; i < 7; i += 1) { const y = 3.67 - i * .42; const [mid, wide] = [-.72 + i * .2, 1.5 + i * .3]; plan.curtains.push({ name: '七级水帘', line: Array.from({ length: 13 }, (_, k): Point => { const t = -1.5 + k * .25; return [Math.sin(t) * (wide * .62 + .57), mid + Math.cos(t) * (.3 + .57 * .9)]; }), turn: 0, level: y + .04, fall: i < 6 ? y - .40 : .32, flow: .85, push: .45 }); }
  for (const s of [1, -1]) for (let i = 0; i < 4; i += 1) plan.jets.push({ name: '鹿角', at: [s * (.16 + i * .10), 2.72 - i * .10, 8.0 + (i % 2) * .2], turn: s * (.5 + i * .72), rise: .8, reach: 2.2 + i * .35, fall: .32, thick: .016 });
  for (const s of [1, -1]) for (let i = 0; i < 5; i += 1) { const [x, z] = [s * (3 + i * 1.62), 8 + [-.9, 1.6, -1.9, 1.2, -.5][i] * (1 - i * .06)]; const [dx, dz] = [-x, 8.4 - z]; const far = Math.hypot(dx, dz); const way = Math.atan2(dx, dz); plan.jets.push({ name: '猎狗', at: [x + Math.sin(way) * .85, 1.18, z + Math.cos(way) * .85], turn: way, rise: .5 + far * .10, reach: Math.max(1.2, far - 1.5), fall: .32, thick: .02 }); }
  // 两座喷水塔：塔尖一股，四周大管 8、小管 80。
  for (const x of [-33, 33]) { const ring = Array.from({ length: 64 }, (_, i): Point => { const t = (i / 64) * Math.PI * 2; const r = 8.45 * (.895 + .105 * Math.abs(Math.sin(4 * t)) ** .62); return [x + Math.cos(t) * r, 6 - Math.sin(t) * r]; }); plan.pools.push({ name: '喷水塔', ring, level: .3, depth: .7 }); plan.jets.push({ name: '喷水塔', at: [x, 8.05, 6], rise: 3, fall: 6.4, thick: .05 }); for (let i = 0; i < 8; i += 1) { const t = ((i + .5) / 8) * Math.PI * 2; plan.jets.push({ name: '大管', at: [x + Math.sin(t) * 4.4, .65, 6 + Math.cos(t) * 4.4], rise: 2.1, fall: .3, thick: .04 }); } for (let i = 0; i < 80; i += 1) { const t = (i / 80) * Math.PI * 2; plan.jets.push({ name: '小管', at: [x + Math.sin(t) * 6.4, .48, 6 + Math.cos(t) * 6.4], rise: 1.9, fall: .3, thick: .012 }); } }
  return plan;
}
/** 头一回进来先看哪里：西洋楼、四十景各有一处。 */
export const firstView = (city: Pick<City, 'name'>) => isleOf(city.name)?.first ?? (isSijing(city) ? SIJING_FIRST : YMY_FIRST);
export const ymyCalled = (city: Pick<City, 'name'>, name: string) => (isleOf(city.name)?.called ?? (isSijing(city) ? SIJING_CALLED : YMY_CALLED))[name] ?? name;
/** 园里各处叫什么：没有街，也不叫城外。 */
export const YMY_CALLED: Record<string, string> = { 街上: '西洋楼园路', 城外: '西洋楼墙外' };
/** 池水面多高：石池离地三十厘米，东头方河贴着地。算倒影用。 */
export const ymyLevel = (x: number, city?: Pick<City, 'name'>) => (city && isSijing(city)) ? .06 : (x > 200 ? .06 : .3);
/** 石池里的水换成全城河湖那套画法（walk-river.ts）：慢慢起伏、映出楼和天；池子浅，看得见石底；喷水落下的涟漪和白沫照喷泉算好的那张图加上去。 */
function clearWater(group: THREE.Object3D, skins: Skins) {
  const basin = group.children.find((one): one is THREE.Mesh<THREE.BufferGeometry, THREE.Material> => one instanceof THREE.Mesh && !Array.isArray(one.material) && one.material.customProgramCacheKey() === 'basin'); if (!basin) return null;
  type Shader = Parameters<THREE.Material['onBeforeCompile']>[0]; const seen = { uniforms: {}, vertexShader: '', fragmentShader: '' } as unknown as Shader; basin.material.onBeforeCompile(seen, null as unknown as THREE.WebGLRenderer); const { uRipple, uBox } = seen.uniforms;
  const paint = riverPaint(skins); const before = paint.onBeforeCompile;
  paint.onBeforeCompile = (shader, renderer) => {
    before.call(paint, shader, renderer); Object.assign(shader.uniforms, { uRipple, uBox, uBedD: { value: skins.stone.d } });
    const swap = (from: string, to: string) => { shader.fragmentShader = shader.fragmentShader.replace(from, to); };
    swap('vec4 mark = texture2D(uTrace', 'vec4 hit = texture2D(uRipple, (gp - uBox.xy) / uBox.zw); k = k * .5 + clamp(hit.rg, -.8, .8) * 1.1; vec4 mark = texture2D(uTrace'); swap(': 1.5; float clear1', ': .34; float clear1');
    swap('(gp + k * .12) / 2.6).rgb * mix(vec3(.50, .50, .42)', '(gp + k * .16) / 1.9).rgb * mix(vec3(.52, .60, .54)');
    swap('diffuseColor.rgb = mix(c, vec3(.50, .49, .44), froth);', 'froth = max(froth, clamp(hit.b * .8, 0.0, .8)); diffuseColor.rgb = mix(c, vec3(.70, .74, .74), froth);'); shader.fragmentShader = `uniform sampler2D uRipple; uniform vec4 uBox;\n${shader.fragmentShader}`;
  };
  paint.customProgramCacheKey = () => 'ymy-pool'; basin.material = paint; return paint;
}
/** 开闸头一秒水劲小、落得近，跟后面的水连起来像在半空打了个折。园里的喷口一开就有九成劲。 */
function steadyValves(group: THREE.Object3D) { group.traverse((one) => { const paint = (one as THREE.Mesh).material; if (paint instanceof THREE.ShaderMaterial) paint.vertexShader = paint.vertexShader.replace('.45 + .55 * smoothstep(0.0, .9,', '.92 + .08 * smoothstep(0.0, .4,'); }); }
/** 把水放出来：海晏堂一处、大水法一处，远了不画也不算。生肖按加快的时辰轮流喷，走到正午一起喷。 */
export function makeYmyWater(scene: THREE.Object3D, step: number, options: FountainOptions, city?: Pick<City, 'name'>) {
  if (city && isSijing(city)) return null; // 后湖没有喷泉
  const all = fountains(step); const far = (x: number) => x < -262; const west = (x: number) => x < -90 && !far(x); const x0 = (points: Point[]) => points[0][0];
  const sites = ([[-163, 24.5, west], [0, 6, (x: number) => x >= -90], [QIQU[0], QIQU[1], far]] as Array<[number, number, (x: number) => boolean]>).filter(([, , mine]) => all.pools.some(({ ring }) => mine(x0(ring)))).map(([x, z, mine]) => { const water = makeFountains(scene, { jets: all.jets.filter(({ at }) => mine(at[0])), curtains: all.curtains.filter(({ line }) => mine(x0(line))), pools: all.pools.filter(({ ring }) => mine(x0(ring))) }, options); steadyValves(water.group); const clear = options.skins && !options.lite ? clearWater(water.group, options.skins) : null; return { x, z, water, clear }; });
  if (step >= 1) sites[0].water.follow(HEADS, (t) => zodiacShow(t, { start: 8 }).on);
  return { update: (dt: number, view: FountainView) => sites.forEach(({ x, z, water }) => { const { x: cx, z: cz } = view.camera.position; if (Math.hypot(cx - x, cz - z) < 190) water.update(dt, view); }), /** 离哪处水池近不近：近了才画倒影。 */ near: (eye: THREE.Vector3) => sites.some(({ water }) => water.box.distanceToPoint(eye) < 26), dispose: () => sites.forEach(({ water, clear }) => { water.dispose(); clear?.dispose(); }) };
}
/** 谁、站哪、朝哪（弧度，0 朝南）、去干什么。清朝的衣裳做好以后照这个摆；没有老百姓。皇帝不露面，观水法只留空着的宝座。路线照先后走，走到头停一会儿再回来。 */
export type Post = { who: '侍卫' | '太监' | '宫女' | '管水匠役' | '挑水人' | '花匠' | '西洋画师' | '管园官员' | '大臣' | '武官' | '皇子' | '先生' | '农夫' | '扮店家的太监' | '戏班' | '僧人' | '喇嘛' | '船工'; at: Point; /** 站在戏台上的，台面多高。 */ up?: number; face?: number; walk?: Point[]; doing: string };
export const POSTS: Array<Post & { from: number }> = [
  { from: 1, who: '侍卫', at: [-264.5, 21.6], face: -Math.PI / 2, doing: '守养雀笼的门' }, { from: 1, who: '侍卫', at: [-264.5, 27.4], face: -Math.PI / 2, doing: '守养雀笼的门' }, { from: 1, who: '侍卫', at: [93, 9.4], face: -Math.PI / 2, doing: '守线法山西门' }, { from: 1, who: '侍卫', at: [93, 18.6], face: -Math.PI / 2, doing: '守线法山西门' }, { from: 1, who: '侍卫', at: [-8.6, 47], face: Math.PI, doing: '站在宝座台下' }, { from: 1, who: '侍卫', at: [8.6, 47], face: Math.PI, doing: '站在宝座台下' }, { from: 2, who: '侍卫', at: [-5.6, -11], face: 0, doing: '守远瀛观的台阶' }, { from: 2, who: '侍卫', at: [5.6, -11], face: 0, doing: '守远瀛观的台阶' },
  { from: 1, who: '太监', at: [-3.6, 49], face: Math.PI, doing: '守着空宝座，等皇帝来' }, { from: 1, who: '太监', at: [3.6, 49], face: Math.PI, doing: '守着空宝座，等皇帝来' }, { from: 1, who: '太监', at: [-190, 24.5], walk: [[-190, 24.5], [-190, 48.6], [-92, 48.6], [-60, 46], [-60, 25], [0, 25], [0, 47]], doing: '从海晏堂去观水法传话' }, { from: 1, who: '太监', at: [-200, 24.5], face: Math.PI / 2, doing: '看钟点，记着该轮到哪一尊喷水' },
  { from: 1, who: '宫女', at: [-60, 25], walk: [[-60, 25], [-22, 25], [-22, 47.2], [-2.6, 47.2]], doing: '捧着茶点送到宝座前' }, { from: 1, who: '宫女', at: [-61.4, 25.6], walk: [[-61.4, 25.6], [-23, 26], [-23, 45], [-6, 47]], doing: '捧着茶点送到宝座前' }, { from: 0, who: '宫女', at: [-340, -56], walk: [[-340, -56], [-340, 38]], doing: '从万花阵回谐奇趣' },
  { from: 1, who: '挑水人', at: [-92, 40], walk: [[-60, 46], [-92, 42], [-94.8, 37]], doing: '挑水送到蓄水楼东边的石梯' }, { from: 1, who: '挑水人', at: [-88, 43], walk: [[-56, 47], [-88, 43], [-94.8, 37]], doing: '挑水送到蓄水楼东边的石梯' }, { from: 1, who: '挑水人', at: [-70, 46], walk: [[-50, 48], [-86, 44], [-94.8, 37]], doing: '挑水送到蓄水楼东边的石梯' },
  { from: 1, who: '管水匠役', at: [-45.5, 14], face: Math.PI * .75, doing: '蹲着查喷水塔的铜管' }, { from: 1, who: '管水匠役', at: [-14, 13.4], face: Math.PI, doing: '看大水法的水口堵没堵' }, { from: 1, who: '管水匠役', at: [-178.6, 37.6], face: Math.PI / 2, doing: '看兽头喷水塔的水管' },
  { from: 1, who: '花匠', at: [-20, 40.6], face: Math.PI, doing: '修剪圆柏' }, { from: 1, who: '花匠', at: [24, 40.8], face: Math.PI, doing: '给花坛浇水' }, { from: 0, who: '花匠', at: [-358, 95.6], face: 0, doing: '给花坛浇水' },
  { from: 1, who: '西洋画师', at: [14, 25], face: Math.PI, doing: '奉旨来画大水法的图样' }, { from: 0, who: '管园官员', at: [-334.4, 99.6], face: Math.PI, doing: '查看喷泉修好没有' },
];

/** 他们说的话，句句有出处；人物接上以后按身份说（写法同 walk-talk.ts 的对白）。 */
export const WORDS: Array<{ who: Post['who']; from: number; says: Array<[text: string, source: string]> }> = [
  { who: '挑水人', from: 2, says: [['皇上要来，前一两天就叫我们来挑水。水池灌满了，才喷得起来。', '晁俊秀1786年10月的信']] },
  { who: '管水匠役', from: 2, says: [['提水的机器用坏了，没有修，如今全靠人一担一担挑。', '晁俊秀1786年10月的信'], ['楼顶那池子铺的是锡板，都叫它「锡海」。', '国际摄影测量学会2015年论文《海晏堂土台保护研究》']] },
  { who: '太监', from: 1, says: [['一个时辰换一尊吐水，看是哪尊，就知道几点了。', '故宫博物院词条「海晏堂」'], ['宝座朝北放，坐在上头，正对着大水法。', '铜版画第十六幅《观水法正面》'], ['那几块石屏风上，刻的是西洋的盔甲和刀枪。', '铜版画第十六幅《观水法正面》']] },
  { who: '西洋画师', from: 2, says: [['这些楼都要画下来刻成铜版，一共二十幅。', '故宫博物院讲座《铜版画〈圆明园西洋楼图〉》'], ['水法是蒋友仁管的，楼是郎世宁管的，两位都不在了。', '《图像学视角下圆明园西洋楼几何学设计方法探源》']] },
  { who: '管园官员', from: 2, says: [['远瀛观里挂着法国送来的大挂毯，一套六幅。', '麻省理工学院 Visualizing Cultures「圆明园」']] },
  { who: '管园官员', from: 0, says: [['头一处喷泉，当年秋天就喷起来了。', '施林梅2015年论文《圆明园西洋楼》，第五届国际建造史大会']] },
];

// ---------- 自己的几种料子：汉白玉、方砖、柏篱 ----------
type Pair = { d: THREE.Texture; n: THREE.Texture };
let bag: Promise<{ marble: Pair; paving: Pair; hedge: Pair } | null> | null = null; let ready: { marble: Pair; paving: Pair; hedge: Pair } | null = null;
/** 贴图来自扫描的石头和泥地（Poly Haven，CC0），颜色另校，见 scripts/walk/ymy_textures.py。没下载成就用全城共用的料子。 */
export function loadYmy(small = false) {
  const one = (file: string, colour: boolean) => inTurn(0, () => new THREE.TextureLoader().loadAsync(walkFile(`ymy/${file}`))).then((map) => { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = small ? 2 : 8; if (colour) map.colorSpace = THREE.SRGBColorSpace; return map; });
  const pair = async (name: string): Promise<Pair> => { const [d, n] = await Promise.all([one(`${name}_d.webp`, true), one(`${name}_n.jpg`, false)]); return { d, n }; };
  bag ??= Promise.all([pair('marble'), pair('paving'), pair('hedge')]).then(([marble, paving, hedge]) => { ready = { marble, paving, hedge }; return ready; }).catch(() => { bag = null; return null; }); return bag;
}
/** 三面各铺一遍再按朝向混：雕花的面朝哪都有，不能只按墙和地分。 */
const TRI = `uniform sampler2D uD, uN;
  vec3 mixN(vec3 n, vec3 p, float unit, out vec3 colour, out float high) { vec3 w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z; vec2 a = p.zy / unit, b = p.xz / unit, c = p.xy / unit; vec3 na = texture2D(uN, a).rgb, nb = texture2D(uN, b).rgb, nc = texture2D(uN, c).rgb; colour = texture2D(uD, a).rgb * w.x + texture2D(uD, b).rgb * w.y + texture2D(uD, c).rgb * w.z; high = na.b * w.x + nb.b * w.y + nc.b * w.z; na = na * 2.0 - 1.0; nb = nb * 2.0 - 1.0; nc = nc * 2.0 - 1.0; return vec3(0.0, na.y, na.x) * w.x + vec3(nb.x, 0.0, -nb.y) * w.y + vec3(nc.x, nc.y, 0.0) * w.z; }`;
/** plaster 是抹灰的墙：更黄更暗，不透亮，雨水道子和返潮更重，好和石柱分开。 */
const marble = ({ d, n }: Pair, plaster = false) => coat(new THREE.MeshStandardMaterial({ roughness: .62, vertexColors: true, side: THREE.DoubleSide }), plaster ? 'ymy-plaster' : 'ymy-marble', {
  pixel: TRI, uniforms: { uD: { value: d }, uN: { value: n } },
  paint: [
    ['#include <color_fragment>', `vec3 wn = normalize(vWn) * (gl_FrontFacing ? 1.0 : -1.0); vec3 near, broad; float high, big; vec3 lean = mixN(wn, vWp, 1.35, near, high); mixN(wn, vWp + 3.7, 6.1, broad, big);
      vec3 stone = near * (.55 + .5 * broad); float deep = 1.0 - clamp(vColor.g * 1.18, 0.0, 1.0); /* 顶点颜色里已经有凹处的暗：越暗的地方积灰越多 */
      vec3 c = stone * vColor.rgb * 1.10; float dust = smoothstep(.25, .75, deep + (.5 - high) * .5); c = mix(c, c * vec3(.78, .70, .56), dust * .7); c *= 1.0 - .22 * (1.0 - high) * (.4 + dust);
      float foot = smoothstep(.9, 0.0, vWp.y + (high - .5) * .5) * step(-.6, vWp.y); c = mix(c, c * vec3(.70, .67, .54), foot * .5); float top = smoothstep(.75, .98, wn.y) * smoothstep(.42, .7, big + .2 * high); c = mix(c, c * vec3(.80, .79, .70), top * .5); 
      float wall = smoothstep(.45, .85, 1.0 - abs(wn.y)); float side = abs(wn.x) > abs(wn.z) ? vWp.z : vWp.x; float run = texture2D(uN, vec2(side * .37, vWp.y * .021 + .4)).b; run = smoothstep(.46, .78, run * .75 + high * .25) * wall; c = mix(c, c * vec3(.66, .63, .54), run * ${plaster ? '.28' : '.40'});
      ${plaster ? 'c = mix(c * 1.35, vColor.rgb * vec3(.70, .62, .49) * (1.0 - .18 * run), .62); float damp = smoothstep(1.5, .1, vWp.y + (big - .5) * 1.6) * wall; c = mix(c, c * vec3(.62, .60, .50), damp * .6);' : ''} diffuseColor.rgb = c;`],
    ['#include <roughnessmap_fragment>', `float roughnessFactor = clamp(${plaster ? '.74' : '.50'} + .30 * dust + .22 * (1.0 - high), .3, 1.0);`],
    ['#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(lean, 0.0)).xyz * .42);'],
  ],
});
/** 地面：斜铺方砖（每块约 45 厘米）；straight 是直铺的石板。磨得发亮的地方略反光。 */
const paved = ({ d, n }: Pair, straight: boolean) => coat(new THREE.MeshStandardMaterial({ roughness: .8 }), `ymy-paved-${straight}`, {
  pixel: 'uniform sampler2D uD, uN;', uniforms: { uD: { value: d }, uN: { value: n } },
  paint: [
    ['#include <color_fragment>', `vec2 q = ${straight ? 'vec2(vWp.x, -vWp.z) / vec2(4.8, 3.2)' : 'mat2(.7071, -.7071, .7071, .7071) * vec2(vWp.x, -vWp.z) / 1.8'}; vec3 t = texture2D(uN, q).rgb; vec3 c = texture2D(uD, q).rgb; float big = texture2D(uN, q * .083 + .3).b, wide = texture2D(uD, q.yx * .031 + .57).g; vec3 land = landAt(vWp.xz);
      c *= .74 + .30 * big + .34 * wide; c = mix(c, c * vec3(1.12, 1.03, .86), smoothstep(.45, .7, big) * .4); c *= ${straight ? 'vec3(1.22, 1.19, 1.10)' : '1.0'}; c *= 1.0 - .40 * land.r; float moss = smoothstep(.35, .1, t.b) * smoothstep(.25, .7, land.r + (big - .5) * .8); c = mix(c, vec3(.13, .16, .07), moss * .55); diffuseColor.rgb *= c;`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.95, .58, smoothstep(.45, .85, t.b) * (.5 + big * .5));'],
    ['#include <normal_fragment_maps>', `{ vec2 k = (t.xy * 2.0 - 1.0) ; ${straight ? '' : 'k = mat2(.7071, .7071, -.7071, .7071) * k;'} normal = normalize(normal + (viewMatrix * vec4(k.x, 0.0, -k.y, 0.0)).xyz * .85); }`],
  ],
});
/** 修剪过的柏树、柏篱：密密的小叶，表面起伏，凹处发黑，新剪的尖上发亮。 */
const hedge = ({ d, n }: Pair) => coat(new THREE.MeshStandardMaterial({ roughness: .92, vertexColors: true, side: THREE.DoubleSide }), 'ymy-hedge', {
  head: 'varying float vShell;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nvShell = uv.x;']], pixel: `${TRI} varying float vShell;`, uniforms: { uD: { value: d }, uN: { value: n } },
  paint: [
    ['#include <color_fragment>', `vec3 wn = normalize(vWn) * (gl_FrontFacing ? 1.0 : -1.0); vec3 near, broad; float high, big; vec3 lean = mixN(wn, vWp, .62, near, high); mixN(wn, vWp.zxy, 3.3, broad, big); if (vShell > .01) { if (!gl_FrontFacing) discard; float gaze = abs(dot(normalize(vNormal), normalize(vViewPosition))); if (gaze < .12 + .50 * vShell || vViewPosition.z > 34.0) discard; vec3 q; float tip; mixN(wn, vWp + 1.7, .29, q, tip); if (tip * .6 + high * .4 < .30 + vShell * .34) discard; } /* 外面几层只留叶尖 */ vec3 c = near * (.78 + .46 * big) * (.80 + .62 * vShell) * (vColor.rgb * .8 + .035) * 4.4; c *= .60 + .62 * smoothstep(.05, .75, high); c = mix(vec3(dot(c, vec3(.34, .56, .10))), c, .72); c = mix(c, c * vec3(1.35, 1.12, .62), smoothstep(.62, .85, big) * .35); diffuseColor.rgb = c;`],
    ['#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(lean, 0.0)).xyz * .75);'],
  ],
});
const limed = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
/** 园墙的粉墙刷得比城里人家的亮些：全城的墙料子带土色，这里把顶点颜色提上去。 */
function lime(shape: THREE.BufferGeometry) { const old = limed.get(shape); if (old) return old; const made = new THREE.BufferGeometry(); Object.entries(shape.attributes).forEach(([name, value]) => made.setAttribute(name, value)); made.setIndex(shape.index); const c = shape.attributes.color; const to = new Float32Array(shape.attributes.position.count * 4); for (let i = 0; i < to.length / 4; i += 1) to.set(c ? [c.getX(i) * 1.24, c.getY(i) * 1.30, c.getZ(i) * 1.38, 1] : [1.24, 1.3, 1.38, 1], i * 4); made.setAttribute('color', new THREE.BufferAttribute(to, 4)); made.userData.kit = true; limed.set(shape, made); return made; }
const furry = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
/** 剪过的柏叶：原来的形状外面再套两层，往外各鼓出几厘米，着色时只留叶尖，边上就不是一条光边。uv 的头一格记是第几层。 */
function leafy(shape: THREE.BufferGeometry, thick = .07) {
  const old = furry.get(shape); if (old) return old; const { position: p, normal: n, color: c } = shape.attributes; const shells = [0, .45, .95]; const count = p.count; const at = new Float32Array(count * 9); const way = new Float32Array(count * 9); const hue1 = new Float32Array(count * 9); const uv = new Float32Array(count * 6); const index: number[] = [];
  shells.forEach((level, k) => { for (let i = 0; i < count; i += 1) { const to = (k * count + i) * 3; const [x, y, z] = [n.getX(i), n.getY(i), n.getZ(i)]; const out = level * thick; at.set([p.getX(i) + x * out, p.getY(i) + y * out, p.getZ(i) + z * out], to); way.set([x, y, z], to); hue1.set(c ? [c.getX(i), c.getY(i), c.getZ(i)] : [1, 1, 1], to); uv[(k * count + i) * 2] = level; } for (let i = 0; i < shape.index!.count; i += 1) index.push(shape.index!.getX(i) + k * count); });
  const made = new THREE.BufferGeometry(); made.setAttribute('position', new THREE.BufferAttribute(at, 3)); made.setAttribute('normal', new THREE.BufferAttribute(way, 3)); made.setAttribute('color', new THREE.BufferAttribute(hue1, 3)); made.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); made.setIndex(index); made.userData.kit = true; furry.set(shape, made); return made;
}
/** 四十景的粉墙和石活：1783 年园子正盛，年年粉刷，只留一点点水印。零件的顶点颜色里带着污渍和凹处的暗，这里压到很轻；本来就带颜色的照旧。 */
const kept = ({ d, n }: Pair, wall: boolean) => coat(new THREE.MeshStandardMaterial({ roughness: wall ? .92 : .74, vertexColors: true, side: THREE.DoubleSide }), wall ? 'ymy-wash' : 'ymy-block', {
  pixel: TRI, uniforms: { uD: { value: d }, uN: { value: n } },
  paint: [
    ['#include <color_fragment>', `vec3 wn = normalize(vWn) * (gl_FrontFacing ? 1.0 : -1.0); vec3 near, broad; float high, big; vec3 lean = mixN(wn, vWp, 1.35, near, high); mixN(wn, vWp + 3.7, 6.1, broad, big);
      float top = max(vColor.r, max(vColor.g, vColor.b)); float hued = smoothstep(.36, .60, (top - min(vColor.r, min(vColor.g, vColor.b))) / max(top, .01)); float shut = mix(1.0, smoothstep(.05, .62, top), .42);
      vec3 c = ${wall ? 'vec3(.70, .685, .645) * (.95 + .08 * big)' : 'mix(vec3(.52, .515, .485), near * (.62 + .5 * broad) * 1.1, .55)'} * shut; c *= 1.0 - .07 * smoothstep(.7, .05, vWp.y + (big - .5) * .6) * step(-.6, vWp.y); diffuseColor.rgb = mix(c, vColor.rgb, hued);`],
    ['#include <normal_fragment_maps>', `normal = normalize(normal + (viewMatrix * vec4(lean, 0.0)).xyz * ${wall ? '.10' : '.30'});`],
  ],
});
type Coats = Partial<Record<Paint, THREE.Material>> & { flat: THREE.Material; slab: THREE.Material; wash: THREE.Material; block: THREE.Material };
let coats: Coats | null = null;
/** 琉璃瓦：全城的瓦料子平着看会把太阳整片映白，这里做糙些，只留一点釉光；颜色还跟顶点走。 */
const enamel = () => coat(new THREE.MeshStandardMaterial({ roughness: .86, vertexColors: true, side: THREE.DoubleSide }), 'ymy-pot', { paint: [['#include <color_fragment>', '#include <color_fragment>\n{ float drip = fract(sin(floor(dot(vWp, vec3(3.1, 0.0, 3.1))) * 17.3) * 91.7); diffuseColor.rgb *= .74 + .30 * smoothstep(-.4, .9, normalize(vWn).y) + drip * .06; }']] });
const ownCoats = (): Coats | null => { if (!ready) return null; if (!coats) { const stone = marble(ready.marble); coats = { lime: stone, stone, white: marble(ready.marble, true), needle: hedge(ready.hedge), pot: enamel(), flat: paved(ready.paving, false), slab: paved(ready.paving, true), wash: kept(ready.marble, true), block: kept(ready.marble, false) }; } return coats; };

// ---------- 线法山 ---------- 山顶平台半径 5.4 米、高 8 米（示意），坡上一圈圈小路。
const HILL = { x: 144, z: 14, r: 27, top: 5.4, high: 8 };
export const mound = (x: number, z: number) => { const far = Math.hypot(x - HILL.x, z - HILL.z); if (far >= HILL.r) return 0; const t = Math.min(1, (HILL.r - far) / (HILL.r - HILL.top)); return HILL.high * (t * .7 + t * t * (3 - 2 * t) * .3); };
function moundShape() {
  const [rings, around] = [26, 72]; const position: number[] = []; const uv: number[] = []; const index: number[] = [];
  for (let i = 0; i <= rings; i += 1) for (let k = 0; k <= around; k += 1) { const r = (HILL.r + .3) * (i / rings); const a = (k / around) * Math.PI * 2; const [x, z] = [HILL.x + Math.sin(a) * r, HILL.z + Math.cos(a) * r]; position.push(x, mound(x, z) - (i === rings ? .06 : 0), z); uv.push(x / 14, z / 14); if (i && k) { const id = i * (around + 1) + k; index.push(id - around - 2, id - 1, id, id - around - 2, id, id - around - 1); } }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); shape.computeVertexNormals(); return shape;
}
/** 盘山小路：从西边上去绕一圈半到顶。 */
function spiral() {
  const n = 150; const position: number[] = []; const uv: number[] = []; const index: number[] = [];
  for (let i = 0; i <= n; i += 1) { const t = i / n; const r = HILL.r - .6 - t * (HILL.r - HILL.top - .2); const a = -Math.PI / 2 + t * Math.PI * 3; for (let k = 0; k <= 2; k += 1) { const q = r + (k - 1) * .95; const [x, z] = [HILL.x + Math.sin(a) * q, HILL.z + Math.cos(a) * q]; position.push(x, mound(x, z) + .055 - (k === 1 ? 0 : .02), z); uv.push(x / 14, z / 14); } if (i) for (let k = 0; k < 2; k += 1) { const id = i * 3 + k; index.push(id - 3, id, id - 2, id - 2, id, id + 1); } }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); shape.computeVertexNormals(); return shape;
}
/** 离盘山小路有多远（米）。 */
const offPath = (x: number, z: number) => { const r = Math.hypot(x - HILL.x, z - HILL.z); let gap = 99; for (let i = 0; i <= 60; i += 1) { const t = i / 60; const a = -Math.PI / 2 + t * Math.PI * 3; const q = HILL.r - .6 - t * (HILL.r - HILL.top - .2); gap = Math.min(gap, Math.hypot(HILL.x + Math.sin(a) * q - x, HILL.z + Math.cos(a) * q - z)); } return r > HILL.r ? 99 : gap; };

// ---------- 搭园子 ----------
export function buildYmy(city: City, step: number, rich?: Rich): WalkWorld {
  const own: Array<{ dispose: () => void }> = []; const paintOf = new Map<THREE.BufferGeometry, Paint>(); const skin = rich ? ownCoats() : null; if (isSijing(city)) return (isleOf(city.name)?.make().build ?? buildSijing)(city, step, rich, skin);
  // 地标、水面、山照数据搭；别的地块只在平面图上用。
  const town: City = { ...city, walls: [], zones: city.zones.filter(({ kind }) => kind === 'water') };
  const world = buildWorld(town, step, rich, ({ blocks, group, paints, plot, lamps }) => {
    const piece = (chunk: Chunk, part: string, at: THREE.Matrix4) => { const pieces = markPieces(part); pieces.forEach(({ paint, shape: plain }) => { const shape = part === '园墙' && paint === 'white' ? lime(plain) : paint === 'tint' && skin && !rich?.small ? leafy(plain, part === '盆柏' ? .025 : part === '花坛边' ? .025 : .042) : plain; paintOf.set(shape, part === '园墙' || part === '墙垛' ? 'brick' : paint); /* 园墙是粉墙，用全城的粉墙料子，不跟着换成洋楼的抹灰 */ chunk.put(`ymy-${part}`, shape, paint, at); }); return pieces.length > 0; };
    const plate = (ring: Point[], y: number, material: THREE.Material) => { const geometry = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2); const uv = geometry.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 22, uv.getY(i) / 22); own.push(geometry); const mesh = new THREE.Mesh(geometry, material); mesh.position.y = y; mesh.receiveShadow = true; group.add(mesh); };
    const shape = (geometry: THREE.BufferGeometry, material: THREE.Material) => { own.push(geometry); const mesh = new THREE.Mesh(geometry, material); mesh.receiveShadow = mesh.castShadow = true; group.add(mesh); };
    if (step >= 1) { shape(moundShape(), paints.grass); shape(spiral(), paints.ground); }
    plate(boxRing([-1340, -1080, 1360, 1080]), -.05, paints.grass);
    RINGS.filter((item) => live(item, step)).forEach(({ ring }) => plate(ring, -.012, paints.grass)); // 墙根、树底下是草地
    SQUARES.filter((item) => live(item, step)).forEach(({ box }, i) => plate(boxRing(box), .004 + i * .0012, skin?.flat ?? paints.stone));
    PATHS.filter((item) => live(item, step)).forEach(({ box }, i) => plate(boxRing(box), .018 + i * .0012, skin?.slab ?? paints.stone));

    // ---- 园墙 ---- 一段段六米的墙板接起来，零头按比例收一点。
    WALLS.filter((item) => live(item, step)).forEach(({ lines }) => lines.forEach(([x0, z0, x1, z1]) => { const long = Math.hypot(x1 - x0, z1 - z0); const n = Math.max(1, Math.round(long / 6)); const turn = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i += 1) { const t = (i + .5) / n; const [x, z] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]; if (!piece(plot(x, z), '园墙', place(x, 0, z, turn, long / n / 6, 1, 1))) plot(x, z).put('ymy-wall', wallBox(), 'white', place(x, 0, z, turn, long / n, 1, 1)); } blocks.add((x0 + x1) / 2, (z0 + z1) / 2, long + .6, .8, 5.1, turn); }));
    // 转角、接头的砖垛；接着门的那几头伸进门柱里，不用垛。
    const ends = new Map<string, Point>(); WALLS.filter((item) => live(item, step)).forEach(({ lines }) => lines.forEach(([x0, z0, x1, z1]) => ([[x0, z0], [x1, z1]] as Point[]).forEach(([x, z]) => { if (Number.isInteger(z)) ends.set(`${x},${z}`, [x, z]); }))); ends.forEach(([x, z]) => { if (piece(plot(x, z), '墙垛', place(x, 0, z))) blocks.add(x, z, 1.1, 1.1, 5.2); });

    // ---- 花坛 ----
    const cedar = (kind: '圆柏三层' | '圆柏五层' | '圆柏九层' | '盆柏', x: number, z: number, size = 1) => { const y = step >= 1 ? mound(x, z) : 0; if (!piece(plot(x, z), kind, place(x, y - (y > .1 ? .15 : 0), z, luckAt(x, z) * 6.28, size, size * (.95 + luckAt(z, x) * .1), size))) return; blocks.add(x, z, kind === '盆柏' ? .8 : .7 * size, kind === '盆柏' ? .8 : .7 * size, y + (kind === '盆柏' ? 1.2 : 2.6), 0, y); };
    const rim = (x: number, z: number, long: number, turn: number) => { const n = Math.max(1, Math.round(long / 2)); const [c, s] = [Math.cos(turn), Math.sin(turn)]; for (let i = 0; i < n; i += 1) { const t = ((i + .5) / n - .5) * long; piece(plot(x, z), '花坛边', place(x + t * c, 0, z - t * s, turn, long / n / 2, 1, 1)); } blocks.add(x, z, long, .5, .62, turn); };
    BEDS.filter((item) => live(item, step)).forEach(({ at: [x, z], size: [w, d] }, k) => { const tight = Math.min(w, d) < 8 || w < 11; /* 小花坛里塞大树会挤成一团 */
      rim(x, z - d / 2, w, 0); rim(x, z + d / 2, w, Math.PI); rim(x - w / 2, z, d, -Math.PI / 2); rim(x + w / 2, z, d, Math.PI / 2);
      plate(boxRing([x - w / 2, z - d / 2, x + w / 2, z + d / 2]), .10, paints.ground);
      for (const a of [-1, 1]) for (const b of [-1, 1]) cedar(tight || !(k % 2) ? '圆柏三层' : '圆柏五层', x + a * (w / 2 - 1.5), z + b * (d / 2 - 1.5), tight ? .8 : 1); if (d >= 14) cedar('圆柏九层', x, z); else if (!tight) cedar('圆柏五层', x, z);
      const [nx, nz] = [Math.floor((w - 1.6) / 1.15), Math.floor((d - 1.6) / 1.15)]; for (let i = 0; i <= nx; i += 1) for (let q = 0; q <= nz; q += 1) { const [px, pz] = [x - w / 2 + .9 + (i * (w - 1.8)) / nx, z - d / 2 + .9 + (q * (d - 1.8)) / nz]; if (Math.hypot(px - x, pz - z) < 1.7 || (Math.abs(Math.abs(px - x) - (w / 2 - 1.5)) < 1 && Math.abs(Math.abs(pz - z) - (d / 2 - 1.5)) < 1)) continue; const luck = luckAt(px, pz); if (luck < .06) continue; const s = .78 + luck * .4; piece(plot(px, pz), ['牡丹红', '牡丹粉', '牡丹白'][(Math.floor(Math.hypot((px - x) / w, (pz - z) / d) * 5) + k) % 3], place(px + (luck - .5) * .35, .08, pz + (luckAt(pz, px) - .5) * .35, luck * 20, s, s, s)); }
    });

    // ---- 修剪的圆柏、盆柏 ----
    const row = (kind: Parameters<typeof cedar>[0], [x0, z0]: Point, [x1, z1]: Point, n: number, size = 1) => { for (let i = 0; i < n; i += 1) { const t = n > 1 ? i / (n - 1) : .5; cedar(kind, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, size); } };
    if (step >= 1) {
      for (const s of [1, -1]) { row('圆柏五层', [s * 16.5, -5.4], [s * 21.5, -5.4], 2); row('圆柏三层', [s * 6, 19.2], [s * 58, 19.2], 11); row('圆柏九层', [s * 24, -13], [s * 84, -13], 8); row('圆柏五层', [s * 18, 56.5], [s * 86, 56.5], 10); row('圆柏三层', [s * 6, 43.6], [s * 58, 43.6], 9); row('盆柏', [s * 4, 14.9], [s * 11.4, 13.1], 5); }
      row('圆柏九层', [-200, -4.6], [-160, -4.6], 6); row('圆柏九层', [-200, 53.6], [-104, 53.6], 13); row('圆柏五层', [-140, 1.4], [-100, 1.4], 7); row('圆柏五层', [-140, 44.6], [-104, 44.6], 6); row('圆柏三层', [-256, 17], [-240, 17], 4); row('圆柏三层', [-256, 32], [-240, 32], 4); row('圆柏五层', [-208, 17], [-208, 32], 2);
      for (const s of [1, -1]) row('盆柏', [-186.5, 24.5 + s * 5.6], [-179, 24.5 + s * 11.6], 5); for (const s of [1, -1]) row('圆柏三层', [208, 14 + s * 6.4], [222, 14 + s * 6.4], 4); row('圆柏九层', [228, -13.6], [372, -13.6], 16); row('圆柏九层', [228, 41.6], [372, 41.6], 16);
      // 线法山坡上一圈圈的柏树。
      for (const [r, n] of [[24.6, 30], [19.4, 24], [13.8, 16], [8.6, 10]]) for (let i = 0; i < n; i += 1) { const a = ((i + .5) / n) * Math.PI * 2; if (Math.abs(Math.cos(a)) < .16) continue; const [x, z] = [HILL.x + Math.sin(a) * r, HILL.z + Math.cos(a) * r]; if (offPath(x, z) > 1.9) cedar(i % 3 ? '圆柏三层' : '圆柏五层', x, z, .9); }
    }
    row('圆柏五层', [-348, 116], [-374, 116], 5); row('圆柏五层', [-332, 116], [-306, 116], 5); row('圆柏三层', [-346, -40], [-346, 34], 9); row('圆柏三层', [-334, -40], [-334, 34], 9);
    // 谐奇趣南面的湖：北岸一溜石栏。
    for (let x = -412; x <= -268; x += 4) if (piece(plot(x, 123.3), '湖栏', place(x, 0, 123.3))) blocks.add(x, 123.3, 4.05, .6, 1.1);
    if (step === 0) row('圆柏九层', [-266, -40], [-266, 90], 10);

    // ---- 万花阵 ---- 一圈套一圈的矮墙，缺口错开；高 1.2、厚 0.6 米（约数），走法是示意。
    { const [cx, cz] = [-340, -105]; const wall = (x0: number, z0: number, x1: number, z1: number) => { const long = Math.hypot(x1 - x0, z1 - z0); if (long < .7) return; const turn = -Math.atan2(z1 - z0, x1 - x0); const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2]; const n = Math.max(1, Math.round(long / 2)); for (let i = 0; i < n; i += 1) { const t = (i + .5) / n; const [px, pz] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]; piece(plot(px, pz), '迷墙', place(px, 0, pz, turn, long / n / 2, 1, 1)); } blocks.add(x, z, long + .5, .6, 1.25, turn); };
      for (let k = 0; k < 6; k += 1) { const [hx, hz] = [29.5 - k * 3.9, 44.5 - k * 5.9]; const gap = 1.9; const south = k % 2 === 0; const side = (z: number, open: boolean, shift: number) => { if (!open) { wall(cx - hx, z, cx + hx, z); return; } wall(cx - hx, z, cx + shift - gap, z); wall(cx + shift + gap, z, cx + hx, z); }; side(cz + hz, south, k ? (k % 4 ? 6 : -6) : 0); side(cz - hz, !south, k % 4 === 1 ? 5 : -5); wall(cx - hx, cz - hz, cx - hx, cz + hz); wall(cx + hx, cz - hz, cx + hx, cz + hz); if (k < 5) { const nx = hx - 3.9; if (k % 2) wall(cx + nx, cz + hz * .25, cx + hx, cz + hz * .25); else wall(cx - hx, cz - hz * .3, cx - nx, cz - hz * .3); } }
      row('圆柏三层', [-372.5, -146], [-372.5, -64], 8); row('圆柏三层', [-307.5, -146], [-307.5, -64], 8); }

    // ---- 大树 ---- 园里墙边、园外一片一片，北边最密：站在院里看，墙头上是松柏，再远是西山。
    const tree = (x: number, z: number, size: number) => { const luck = luckAt(x, z); if (!blocks.free(x, z, 1.4)) return; setTree(plot(x, z), luck < .58 ? 'pine' : luck < .8 ? 'broad' : 'willow', luckAt(x, z, 2), x, 0, z, luck * 20, size); blocks.add(x, z, .7, .7, 4); };
    const inside = RINGS.filter((item) => live(item, step)).map(({ ring }) => ring); const spread = rich?.small ? 13 : 9;
    for (let x = -470; x < 480; x += spread) for (let z = -230; z < 220; z += spread) { const [px, pz] = [x + (luckAt(x, z) - .5) * spread * .9, z + (luckAt(z, x) - .5) * spread * .9]; if (inside.some((ring) => inRing(ring, px, pz))) continue; const near = WALLS.filter((item) => live(item, step)).flatMap(({ lines }) => lines).reduce((gap, [x0, z0, x1, z1]) => { const [dx, dz] = [x1 - x0, z1 - z0]; const t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz))); return Math.min(gap, Math.hypot(px - x0 - dx * t, pz - z0 - dz * t)); }, 1e9); if (near < 4 || near > 60 || luckAt(px, pz, 3) < near / 85) continue; tree(px, pz, .85 + luckAt(px, pz) * .45); }
    [[-86, -30], [-74, -34], [-60, -30], [-46, -35], [-32, -34], [34, -35], [48, -31], [62, -35], [76, -30], [86, -33], [-254, -2], [-240, -3], [-206, -3], [-254, 51], [-198, 53], [-88, 60], [-74, 61], [74, 61], [88, 60], [104, -14], [116, -16], [172, -15], [184, -13], [104, 42], [118, 44], [172, 43], [186, 42], [200, -14], [214, -15], [200, 42], [214, 43], [-404, 96], [-272, 108], [-410, 60], [-406, -30], [-392, -52], [-276, -50], [-284, -20], [-404, -146], [-274, -148], [-396, -100], [-278, -96]].forEach(([x, z], i) => { if (inside.some((ring) => inRing(ring, x, z))) tree(x, z, .8 + (i % 4) * .09); });

    // ---- 夜里的灯 ---- 门口、路口立着的宫灯（示意）。
    const light = (x: number, z: number) => { if (piece(plot(x, z), '宫灯', place(x, 0, z, 0))) { lamps.push([x, 1.95, z, 0]); blocks.add(x, z, .5, .5, 2.2); } };
    (step >= 1 ? [[-206, 20.6], [-206, 28.4], [-92, 20.4], [-92, 29.2], [-4.4, 21], [4.4, 21], [-4.4, 46], [4.4, 46], [-24, 22], [24, 22], [-58, 22], [58, 22], [88, 21], [-216, 40], [-224, 40]] : []).concat([[-344.6, 101.5], [-335.4, 101.5], [-344.6, -56], [-335.4, -56]]).forEach(([x, z]) => light(x, z));

    // ---- 水 ---- 喷泉那一路没接上的时候，池里先铺一层静水。
    if (!rich) fountains(step).pools.forEach(({ ring, level }) => plate(ring, level, paints.water));
    const reach = RINGS.filter((item) => live(item, step)).flatMap(({ ring }) => ring); const [xs, zs] = [reach.map(([x]) => x), reach.map(([, z]) => z)];
    return { box: [Math.min(...xs) - 60, Math.min(...zs) - 60, Math.max(...xs) + 60, Math.max(...zs) + 60], bare: [...SQUARES, ...PATHS].filter((item) => live(item, step)).map(({ box }) => boxRing(box)), rivers: [], wild: [], cottages: [], fields: [], tidy: true, keep: (x, z, r) => inside.some((ring) => inRing(ring, x, z)) || Math.abs(x) + r < 460 };
  });
  // 换上自己的料子：汉白玉、抹灰墙、琉璃瓦、柏叶（柏树、柏篱、花坛边上的叶子都用 tint 记）。不动各城共用的那一份。
  if (skin) { const swap = (mesh: THREE.Mesh) => { const at = mesh.material as THREE.Material; if (Array.isArray(at)) return; const paint = paintOf.get(mesh.geometry); const stone = at === hue(world.paints.lime) || at === hue(world.paints.stone) || paint === 'lime' || paint === 'stone'; const plaster = paint ? paint === 'white' : at === hue(world.paints.white); const leaf = paint === 'tint'; const glaze = at === hue(world.paints.pot) || paint === 'pot'; if (!stone && !leaf && !plaster && !glaze) return; const next = glaze ? skin.pot! : stone ? skin.lime! : plaster ? skin.white! : skin.needle!; mesh.material = mesh instanceof THREE.InstancedMesh ? massed(next) : next; }; const dress = (group: THREE.Object3D) => group.traverse((node) => { if (node instanceof THREE.Mesh) swap(node); }); dress(world.group); /* 分块搭的，搭出一块换一块 */ const { raise } = world; if (raise) world.raise = (...how) => { const got = raise(...how); got.made.forEach(({ group }) => dress(group)); return got; }; }
  if (step < 1) return { ...world, inside: (x, z) => RINGS.some((item) => live(item, step) && inRing(item.ring, x, z)), dispose: () => { own.forEach((item) => item.dispose()); world.dispose(); } };
  const lift = (x: number, z: number, y: number) => Math.max(y, mound(x, z));
  return {
    ...world, inside: (x, z) => RINGS.some((item) => live(item, step) && inRing(item.ring, x, z)),
    height: (x, z) => lift(x, z, world.height(x, z)), ground: (x, z, feet) => lift(x, z, world.ground(x, z, feet)),
    dispose: () => { own.forEach((item) => item.dispose()); world.dispose(); },
  };
}
let box1: THREE.BufferGeometry | null = null; const wallBox = () => (box1 ??= new THREE.BoxGeometry(1, 5, .6).translate(0, 2.5, 0));
