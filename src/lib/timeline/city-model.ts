/** 都城布局：一座城一份数据，平面图和立体模型共用。单位是米，x 向东、y 向南，原点一般取外郭西北角。 */
export type Point = [x: number, y: number];
export type CityKind = 'palace' | 'court' | 'market' | 'temple' | 'garden' | 'ward' | 'water' | 'hill' | 'bridge';
/** 立体模型里盖成什么样；不写就按类别来（宫殿是殿堂，衙署是院落，市场是店铺，坊是民居）。 */
export type CityBuild = 'halls' | 'offices' | 'shops' | 'houses' | 'pagoda' | 'altar' | 'round-altar' | 'tower' | 'trees' | 'none';
/** 出现在第几步到第几步（从 0 数起，都含；不写 to 就是一直在）。 */
type Span = { from: number; to?: number };
export type CityZone = Span & {
  kind: CityKind;
  name: string;
  text: string;
  rect?: [x: number, y: number, w: number, h: number];
  /** 不是方的就写顶点；smooth 表示顶点连成圆滑的边（水面）。 */
  poly?: Point[];
  smooth?: boolean;
  /** 水面的岸线画全了，伸到图边外头也照画，不往天边接。 */
  whole?: true;
  /** 名字写在哪；不写就在正中。 */
  label?: Point;
  build?: CityBuild;
  /** 里面还套着别的地方（如皇城套着宫城）：垫在底下，立体模型里只画围墙和地面。 */
  back?: boolean;
  /** 位置或形状只是示意。 */
  rough?: boolean;
  /** 早就有的地方，这一步只是换了说法或改了里面：不描「新建」的红边。 */
  keep?: boolean;
  /** 平面图上挤，不写名字，点了照样出说明。 */
  quiet?: boolean;
  /** 史书上没有名字的（土山、小池）：不挂牌、不进名胜、不报地名，平面图上照画。 */
  mute?: true;
  /** 走进城里时，围墙只有这几面（沿这条线的才砌），别的面敞开。临湖的园子用。 */
  fence?: Point[];
  /** 走进城里时，这一处的矮院墙用什么砌，不写就照全城的。王府是灰砖墙，不能像宫里那样刷红、盖黄瓦。 */
  wall?: 'brick';
  /** 庙里的瓦：green 是灰瓦绿边，不写照皇家的黄瓦。 */
  roof?: 'green';
  /** 走进城里时，水边不自动栽一圈树。园子里的小池用，树自己一棵棵摆。 */
  bare?: boolean;
  /** 走进城里时，水面一直满到石头砌的岸边，不留土岸。 */
  stony?: boolean;
  /** 塔和高楼的样子，走进城里时用：几层、几边、什么料。 */
  tower?: { floors: number; sides?: number; /** 塔身多宽（米），不写按地盘算。 */ side?: number; look: 'brick' | 'wood' | 'glazed' | 'dagoba' | 'mingtang'; /** 塔身用什么：黄砖、佛像砖、白墙，不写按 look 来。 */ skin?: 'tawny' | 'buddha' | 'white'; /** 每层每面几间，写几层算几层，后面的照最后一个。 */ bays?: number[]; /** 木塔每面几个门，默认一个。 */ doors?: number; /** 塔刹拉四条铁链到顶层檐角。 */ chains?: boolean; /** 底层外面有一圈副阶（回廊）。 */ skirt?: boolean };
  /** 山：立体模型里堆多高（示意，1 约等于一座城墙的一半多一点），不写按大小算。 */
  height?: number;
};
/** 整齐的坊：列、行各给起点和宽度，skip 写「列,行」表示那一格不是坊。 */
export type CityGrid = Span & { name: string; text: string; cols: Point[]; rows: Point[]; skip?: string[]; rough?: boolean };
export type CityWall = Span & { points: Point[]; closed?: boolean; /** 已经废掉的旧墙，画虚线。 */ old?: boolean; /** 上一步就有，不算新建。 */ keep?: boolean; /** 走进城里时：只有这一圈外面包砖。 */ brick?: boolean; /** 只在平面图上画，走进城里时不砌（那里是一堆残土，见 walk.stumps）。 */ flat?: boolean; /** 内层的墙（宫城、内城），画细一点。 */ inner?: boolean };
export type CityGate = Span & { name: string; at: Point; side: 'n' | 's' | 'e' | 'w' };
/** 穿城的河渠。 */
export type CityRiver = Span & { name: string; text: string; points: Point[]; width: number; label?: Point; /** 两头已经接好，走进城里时不再往外找水口。 */ joined?: true };
export type CityStep = { time: string; title: string; text: string; event?: string };
/** at 是真实位置（米），size、high 是缩小后的尺寸（房屋按真人比例，比位置大，挤不下时左右挪开）。 */
export type PlanHall = Span & { name?: string; text?: string; at: Point; size: [w: number, d: number]; high?: number; tiers?: number; base?: number; /** 能穿过去的门殿。 */ gate?: boolean; /** 长廊、库房：不做斗拱。 */ plain?: boolean; /** 外面再围一圈小院墙，南面开口。 */ yard?: [w: number, d: number]; /** 绕竖轴转多少个直角。 */ quarter?: number };
export type PalacePlan = Span & { zone: string; halls: PlanHall[]; /** 石台：几块拼成，levels 层；stairs 是南北台阶的位置（米）和朝向。 */ terraces?: Array<{ parts: Array<{ at: Point; size: [w: number, d: number] }>; levels: number; stairs: Array<{ at: Point; side: 'n' | 's'; wide: number }> }>; walls?: Array<[Point, Point]>; trees?: Array<{ at: Point; size: [w: number, d: number]; count: number }> };
export type WallLook = 'earth' | 'brick' | 'red';
export type Dress = 'han' | 'jin' | 'tang' | 'song' | 'yuan' | 'ming' | 'qing';
/** 街上有名字的店。at 是大概位置（米），挂在最近的一间铺子门口；exact 是就立在这里。faces 是店门朝哪（弧度，0 朝南）。 */
export type Sign = Span & { name: string; /** 牌子上写的字，不写就用名字。 */ board?: string; kind?: string; at: Point; text: string; faces?: number; bower?: 'high' | 'low'; /** 灯箱上的字。 */ lamps?: string[]; /** 列进名胜。 */ sight?: true; exact?: true };
/** 单独建模的地标（walk-marks.ts）。zone：整块地换成它，原来通用的盖法不要了；at（米）：立在这里，后盖的房子自己让开（和 zone 一起写：那块地不盖通用的，地标挪到 at）；
 *  gate：立在这座城门（宫门）正中，正面朝城外，bare 是原来的城楼不盖了，由它来盖（城台顶高：城门 8.95、宫门 8.35）；bridge：整座桥换成它，零件的 x 顺着桥，rise 是桥面正中拱多高。
 *  name、text 有了就能走近看说明，也列进名胜（sight: false 不列）；和地块同名的不用写。reach 是离多近算到了（街景里的米），high 是名牌多高，far 是多远换成粗的。 */
export type Mark = Span & { part: string; /** 整个缩小到几成。 */ scale?: number; zone?: string; /** 离地多高（街景里的米）：立在石台、山顶上的。 */ up?: number; /** 这块地的围墙也由它自己带，不再另砌一圈。 */ walled?: true; /** 铺在地上的石板路多宽、多长（街景里的米）：上头不种树、不摆东西。 */ paved?: [number, number]; /** 和 zone 一起写：那块地空着的地方栽几棵树。 */ trees?: number; at?: Point; gate?: string; bare?: true; bridge?: string; rise?: number; turn?: number; name?: string; kind?: string; text?: string; sight?: boolean; reach?: number; high?: number; far?: number };
/** 能登的山。坐标是地图上的米，高度、宽窄是街景里的米。peaks 是要堆出来的山头（x、y、多高、顶上平地半径），trails 是从山脚到山顶的路（x、y、多高），
 *  gate 是山前的门，walls 是围墙一段一段的两头；top 是山顶站的地方、朝哪看、多大一圈算到了，text 写四面看得见什么。 */
export type Climb = Span & { zone: string; wide: number; /** 铺石阶；不写是土磴道。 */ stone?: true; peaks?: Array<[x: number, y: number, up: number, r: number]>; trails: Array<Array<[x: number, y: number, high: number]>>; gate?: { at: Point; size: [number, number]; high: number; name: string; text: string }; walls?: Array<[Point, Point]>; top: { at: Point; face: Point; high: number; reach: number; name: string; kind: string; text: string; /** 站在山顶标哪些名字，越有名越靠前；一次最多标九个。 */ labels: Array<[name: string, at: Point]>; /** 名胜里点哪些名字直接上到这里。 */ sights: string[] } };
export type City = {
  name: string;
  order: number;
  /** 挑城按钮上的短名。 */
  short: string;
  title: string;
  dynasties: string[];
  /** 站内地点页用的地名。 */
  places: string[];
  lead: string;
  box: [x: number, y: number, w: number, h: number];
  zones: CityZone[];
  grids: CityGrid[];
  walls: CityWall[];
  /** 城里的地面：外墙不是一整圈（分几段写）时才要，立体模型用。 */
  grounds?: Array<Span & { points: Point[] }>;
  rivers: CityRiver[];
  /** 湖和水道连成的整片水面，当中是岛。有它时平面图照着画岸线，rivers 只当点得到的中线。 */
  waters?: Array<{ ring: Point[]; holes: Point[][] }>;
  gates: CityGate[];
  axis?: Span & { name: string; points: [Point, Point]; label: Point };
  today?: { name: string; label: string; points: Point[]; at: Point };
  steps: CityStep[];
  /** 上线以后又在最前头添了几步：网址里的编号跟着往前排（见 capital-model.ts 的 linkNo），老链接不变。 */
  early?: number;
  /** 能走进去的城才有：从哪进城、每一步的短名、城门和街道的说明。 */
  walk?: {
    /** 按真实大小做，街景不缩小七倍（见 city-real.ts）。 */
    real?: true;
    /** 从首页、目录直接走进去时，先看哪一步；封面图也是这一步（public/cities/城名.jpg）。 */
    show: number;
    /** 从哪进城；每一步不一样就写数组。 */
    start: Point | Point[]; /** 起点朝哪看（度，0 南、90 东、180 北、270 西），不写就朝北；可以每步一个。 */ look?: number | number[];
    steps: string[];
    /** 城门几个门洞，不写按 door（再不写按三个）。 */
    passes?: Record<string, number>;
    door?: number;
    /** 坊四面有墙（walled，默认），还是街巷敞开（open）；shops 是街面上店铺占几成。 */
    streets?: 'walled' | 'open' | Array<'walled' | 'open'>;
    shops?: number;
    /** 墙的用料：夯土、青砖、红墙；写数组就是每一步一个。 */
    outer?: WallLook | WallLook[];
    palace?: WallLook | WallLook[];
    court?: WallLook | WallLook[];
    /** 大街：半宽（缩小后的米），种不种树、挖不挖沟、铺不铺砖石。 */
    avenue?: { half?: number; trees?: boolean; ditch?: boolean; paved?: boolean };
    /** 宫禁里的地方：不走大车，不压车辙，门洞不踩成土路，门口不挑灯笼。rect 和地块一样写。 */
    /** 另外几条走车马的街，half 是半宽几米（街景里的）。 */ carts?: Array<Span & { line: Point[]; half: number }>;
    clean?: Array<Span & { rect: [number, number, number, number]; /** 整块铺砖。 */ pave?: true }>;
    /** 大街两边一间挨一间的铺面：竖街写街心 x，横街写街心 y，span 是从哪到哪一段（见 walk-qianmen.ts）。 */
    rows?: Array<Span & { x?: number; y?: number; span: [number, number]; /** 只排一边：1 是西边、北边，-1 是东边、南边。 */ side?: 1 | -1; /** 铺面离街心几米（街景米）。 */ edge?: number; /** 门前支摊子的占几成。 */ stalls?: number; /** 不盖铺子，只沿墙根摆摊。 */ bare?: true }>;
    /** 从哪一步起院子里、街边的树多起来（清代内城）。 */
    leafy?: Span;
    /** 小人穿哪个时代的衣服。 */
    dress?: Dress | Dress[];
    /** 有名字的桥，保证在这里架一座。 */
    bridges?: Array<Span & { name: string; at: Point; text: string; /** 石梁石柱的低平桥，不写就照各城通行的样子架。 */ beam?: true }>;
    /** 这条河上没名字的桥都是浮桥：用哪件地标零件、中间拱多高（见 walk-marks.ts）。 */
    floats?: Array<Span & { river: string; part: string; rise: number }>;
    /** 高台塌剩的土堆：at 是正中（图上的坐标），size 是东西、南北多宽，high 多高，都按街上的米数。 */
    stumps?: Array<Span & { at: Point; size: [number, number]; high: number }>;
    /** 平面图上没标的宫门。 */
    gates?: Array<Span & { name: string; at: Point; passes?: number; text: string }>;
    notes: Record<string, string>;
    signs?: Sign[];
    marks?: Mark[];
    /** 能登的山：山门、登山路、山顶（见 walk-hill.ts）。 */
    climbs?: Climb[];
    /** 什么季节的样子，不写是春天；写一个就每一步都是，写一串就一步一个（null 是春天）。现在只管柳条的颜色。 */
    season?: 'summer' | Array<'summer' | null>;
    /** 点名胜落在哪、朝哪看：自动挑的地方看不全时写死在这里。坐标是地图上的米。 */
    views?: Array<Span & { name: string; at: Point; face: Point; /** 进去时往上抬头几度，不写就按高矮自己算。 */ tip?: number; /** 站在台子上：台面有多高（街景里的米）。 */ up?: number; /** 带路要带到离落脚点多近才算到，不写就看这处有多大。山上一层压一层，只走到近旁还差着一层台子。 */ near?: number; /** 往前多少米以内不种树，不写是 13（街景里的米）。 */ clear?: number; /** 看过图定下来的：就站这儿，改规则也不跟着挪。 */ still?: boolean }>;
    /** 城墙没有垛口，城门没人把守（《清明上河图》里那样）。 */
    unguarded?: true;
    /** 每一步夜里的规矩，见 walk-sky.ts 的 NIGHTS。 */
    night: Array<'han' | 'old' | 'tang' | 'song' | 'linan' | 'yuan' | 'ming' | 'qing' | 'garden' | 'isle' | 'yihe'>;
    /** 天边看得见的山：方位角（正北 0，顺时针）从哪到哪，多高（1 是一般）。 */
    skyline?: Array<{ name: string; from: number; to: number; high: number }>;
    /** 一座宫里各殿的真实排法；不写就按通用的中轴排。 */
    plans?: PalacePlan[];
  };
  /** 比大小那一栏用：最盛时的外墙和宫城。 */
  compare: { outline: Point[]; palace: [number, number, number, number]; size: string; step: number };
  sizes: Array<{ what: string; value: string; basis: '实测' | '文献' | '约数' | '示意' }>;
  /** 屋顶颜色：青灰瓦或黄琉璃。 */
  roof?: 'grey' | 'yellow';
  note: string;
  source: string;
};

export const KIND_LABEL: Record<CityKind, string> = { palace: '宫殿', court: '衙署', market: '市场', ward: '居民区', temple: '寺庙、祭坛', garden: '园林', water: '水面', hill: '山', bridge: '桥' };
export const isLive = (item: Span, step: number) => item.from <= step && (item.to === undefined || step <= item.to);

/** 把顶点连成圆滑的闭合边，返回加密后的顶点（平面、立体都用它，两边形状才一致）。 */
export function smoothRing(points: Point[], per = 8): Point[] {
  const at = (i: number) => points[(i + points.length) % points.length];
  return points.flatMap((_, i) => Array.from({ length: per }, (__, k): Point => {
    const t = k / per;
    const mix = (axis: 0 | 1) => {
      const [a, b, c, d] = [at(i - 1)[axis], at(i)[axis], at(i + 1)[axis], at(i + 2)[axis]];
      return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
    };
    return [Math.round(mix(0)), Math.round(mix(1))];
  }));
}
export const zoneRing = (zone: Pick<CityZone, 'rect' | 'poly' | 'smooth'>): Point[] => {
  if (zone.rect) { const [x, y, w, h] = zone.rect; return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }
  return zone.smooth ? smoothRing(zone.poly!) : zone.poly!;
};
/** 折线上走了 s 远的地方：位置和去向。 */
export const waterAt = (line: Point[], s: number) => { let i = 1; let left = s; let long = 0; for (; i < line.length; i += 1) { long = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); if (left <= long || i === line.length - 1) break; left -= long; } const [p, q] = [line[i - 1], line[i]]; const t = Math.max(0, Math.min(1, left / (long || 1))); return { x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, way: Math.atan2(q[1] - p[1], q[0] - p[0]) }; };
export const ringCenter = (ring: Point[]): Point => {
  const xs = ring.map(([x]) => x); const ys = ring.map(([, y]) => y);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
};
export const ringArea = (ring: Point[]) => Math.abs(ring.reduce((sum, [x, y], i) => { const [nx, ny] = ring[(i + 1) % ring.length]; return sum + x * ny - nx * y; }, 0)) / 2;
export const gridCells = (grid: CityGrid) => grid.cols.flatMap(([x, w], c) => grid.rows.flatMap(([y, h], r) => (grid.skip?.includes(`${c},${r}`) ? [] : [{ x, y, w, h }])));

/** 街景里站在哪、看着哪：x、z 是街景里的米，y 是脚多高，yaw、pitch 是度。 */
export type WalkView = { x: number; z: number; y: number; yaw: number; pitch: number; hour: string };
/** 带位置的街景链接：别人点开就站在同一处。 */
export const walkHash = (step: number, view: WalkView, /** 前头后来又添了几步，见 capital-model.ts 的 linkNo。 */ early = 0) => `#walk-${step + 1 - early}@${[view.x.toFixed(1), view.z.toFixed(1), view.y.toFixed(1), Math.round(view.yaw), Math.round(view.pitch), view.hour].join(',')}`;
/** 读网址里的第几步和位置；写得不对的位置当没有。 */
export const readHash = (hash: string, early = 0): { step: number; walk: boolean; view: WalkView | null } => {
  const [, walk, n, at] = hash.match(/^#(walk-)?(\d+)(?:@(.+))?$/) ?? []; const step = Math.max(0, Number(n ?? 1) - 1 + early); if (!walk || !at) return { step, walk: Boolean(walk), view: null };
  const parts = decodeURIComponent(at).split(','); const [x, z, y, yaw, pitch] = parts.slice(0, 5).map(Number); const hour = parts[5] ?? 'day';
  return { step, walk: true, view: parts.length === 6 && parts.slice(0, 5).every((part) => part !== '' && Number.isFinite(Number(part))) && ['dawn', 'day', 'dusk', 'night'].includes(hour) ? { x, z, y, yaw, pitch, hour } : null };
};
export const walkCover = (city: City) => `/cities/${city.name}.jpg`;
/** 走进城里时从哪开始。 */
export const walkStart = (city: City, step: number): Point => { const start = city.walk!.start; return Array.isArray(start[0]) ? (start as Point[])[step] : (start as Point); };
/** 起点朝哪看，弧度。 */
export const walkLook = (city: City, step: number) => { const look = city.walk!.look ?? 180; return ((Array.isArray(look) ? look[step] : look) * Math.PI) / 180; };
/** 数据检查：返回问题清单，空的才算过。 */
export function checkCity(city: City, titles: Set<string>, places: Set<string>): string[] {
  const bad: string[] = [];
  const last = city.steps.length - 1;
  const [bx, by, bw, bh] = city.box;
  const inside = ([x, y]: Point) => x >= bx && x <= bx + bw && y >= by && y <= by + bh;
  const garden = Boolean(city.walk?.real); // 按真实大小做的园子：可以只有一步，也没有城墙
  if ((city.steps.length < 3 && !garden) || city.steps.length > 6) bad.push('步数要 3 到 6 步');
  if (!city.sizes.length || !city.source || !city.note) bad.push('缺尺寸、出处或说明');
  city.places.filter((name) => !places.has(name)).forEach((name) => bad.push(`地点不在站内：${name}`));
  city.steps.forEach((step, i) => {
    if (step.event && !titles.has(step.event)) bad.push(`第 ${i + 1} 步的史事不在站内：${step.event}`);
    if (step.text.length < 45 || step.text.length > 170) bad.push(`第 ${i + 1} 步的说明要 45 到 170 字：${step.text.length}`);
    if (step.title.length > 16) bad.push(`第 ${i + 1} 步标题太长`);
  });
  const all: Array<[string, Span]> = [...city.zones, ...city.grids, ...city.gates, ...city.rivers].map((item): [string, Span] => [item.name, item]).concat(city.walls.map((wall, i): [string, Span] => [`第 ${i + 1} 段墙`, wall]));
  all.forEach(([name, item]) => { if (item.from < 0 || item.from > last || (item.to !== undefined && (item.to < item.from || item.to > last))) bad.push(`${name}的起止步不对`); });
  city.zones.forEach((zone) => {
    if (Boolean(zone.rect) === Boolean(zone.poly)) bad.push(`${zone.name}要么写 rect 要么写 poly`);
    else if (!zoneRing(zone).every(inside)) bad.push(`${zone.name}超出画面`);
    if (zone.text.length < 15 || zone.text.length > 80) bad.push(`${zone.name}的说明要 15 到 80 字：${zone.text.length}`);
  });
  city.walls.forEach((wall, i) => { if (!wall.points.every(inside)) bad.push(`第 ${i + 1} 段墙超出画面`); });
  city.gates.forEach((gate) => { if (!inside(gate.at)) bad.push(`${gate.name}超出画面`); });
  city.steps.forEach((_, i) => {
    const names = city.zones.filter((zone) => isLive(zone, i) && !zone.mute).map((zone) => zone.name); // 不写名字的（一座座小土山）不怕重名
    if (new Set(names).size !== names.length) bad.push(`第 ${i + 1} 步有重名的地方`);
    if (!garden && !city.walls.some((wall) => isLive(wall, i) && !wall.old)) bad.push(`第 ${i + 1} 步没有城墙`);
  });
  if (city.walk) {
    const { steps, notes, gates = [], bridges = [], outer, palace, court, dress, streets } = city.walk;
    if (steps.length !== city.steps.length) bad.push('走进城里：每一步都要有短名');
    if (!city.steps[city.walk.show]) bad.push('走进城里：show 不在步数内');
    if (!city.steps.every((_, i) => inside(walkStart(city, i))) || ![...gates, ...bridges].every((gate) => inside(gate.at))) bad.push('走进城里：起点、宫门或桥超出画面');
    [outer, palace, court, dress, streets].forEach((item) => { if (Array.isArray(item) && item.length !== city.steps.length) bad.push('走进城里：分步写的样子要和步数一样多'); });
    if (city.walk.night.length !== city.steps.length) bad.push('走进城里：夜里的规矩要一步一条');
    (city.walk.skyline ?? []).forEach((range) => { if (range.to <= range.from || range.to - range.from > 200 || range.high > 2.4) bad.push(`远山「${range.name}」的方位或高度不对`); });
    (city.walk.plans ?? []).forEach((plan) => { const zone = city.zones.find((item) => item.name === plan.zone); if (!zone) bad.push(`走进城里：没有「${plan.zone}」这座宫`); plan.halls.forEach((hall) => { if (!inside(hall.at)) bad.push(`${hall.name ?? '殿'}超出画面`); if (hall.name && (!hall.text || hall.text.length < 15 || hall.text.length > 90)) bad.push(`${hall.name}的说明要 15 到 90 字：${hall.text?.length ?? 0}`); }); });
    Object.keys(notes).filter((name) => !['街上', '城外', '旧城里', city.axis?.name, ...city.gates.map((gate) => gate.name)].includes(name)).forEach((name) => bad.push(`走进城里：没有「${name}」这个地方`));
    [...(city.axis ? [city.axis.name] : []), '街上', '城外', ...(city.walls.some((wall) => wall.old && wall.closed) ? ['旧城里'] : [])].filter((name) => !notes[name]).forEach((name) => bad.push(`走进城里：缺「${name}」的说明`));
  }
  if (/[“”]/.test(JSON.stringify(city))) bad.push('引号用「」');
  return bad;
}

/** 这一步是不是夏天。 */
export const isSummer = (city: City, step: number) => { const season = city.walk?.season; return (Array.isArray(season) ? season[step] : season) === 'summer'; };
