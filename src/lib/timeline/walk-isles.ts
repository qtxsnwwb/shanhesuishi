/** 湖岛园子的画法：长春园、绮春园共用。每座园子自己给一份排好的 plan（水、路、墙、石头、花木）和一份城市数据，这里照着搭，不认是哪座园子。
 *  坐标是真实的米，几座园子共用一套，原点在大水法石龛。画法照 walk-sijing.ts 来，几个小工具是照那边抄的，等都定了可以合成一份。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { City, Point } from './city-model';
import { markPieces, markSkin, markSolids } from './walk-marks';
import { hue, massed, place, type Paint } from './walk-parts';
import { lotusField, makePlants, peonyBed, plantsNow, type Plants, type Stand } from './walk-plants';
import { luckAt, setProp, setTree } from './walk-props';
import { lotusOn } from './walk-sijing';
import { rockOf } from './walk-rock';
import { coat } from './walk-skin';
import { reliefField, reliefMeshes, type Relief } from './walk-isles-relief';
import { lawnOf, slopePaint } from './walk-slope';
import { Blocks, inRing, SHRINK } from './walk-space';
import { ringTest } from './walk-suburb';
import { buildWorld, type Bridge, type Rich, type WalkWorld } from './walk-world';


type Run = { part: string; line: Point[]; gates?: Point[]; /** 比平常的墙高几倍。 */ tall?: number; /** 一段零件多长，不写是四米。 */ each?: number; /** 开口的地方换哪件零件，不写是月门。 */ door?: string };
type Net = { ring: Point[]; holes: Point[][] };
type TreeKind = 'pine' | 'broad' | 'orchard';
type Box = [number, number, number, number];
/** 排版脚本算好的一份园子：水、路、墙、石头、花木，单位都是米。 */
export type IslePlan = {
  net: Net[]; pools: Point[][]; paths: Array<{ line: Point[]; wide: number }>; runs: Run[]; courts: Box[]; pits: Array<[number, number, number]>; pots: Point[];
  spots: Array<{ part: string; at: Point; turn: number; /** 离地多高；不写就贴着地。 */ up?: number }>; rocks: Array<[part: string, x: number, z: number, turn: number, size: number]>; shrubs: Array<[number, number, number]>;
  trees: Array<[x: number, z: number, kind: TreeKind, size?: number]>; willows: Array<[x: number, z: number, water: number]>; sights: Array<[Point, Point]>; ponds: Point[][];
  groves: Array<{ kind: 'bamboo'; ring: Point[]; room: number }>; mounds: Array<{ name: string; ring: Point[]; high: number }>; bridges: Bridge[]; hub: Point[]; /** 水里能站人的圆台，小的写在前头。 */ decks?: Array<{ at: Point; r: number; top: number }>; /** 码头旁边停船的地方，见 walk-boat.ts 的 moorings。 */ quays?: Array<{ line: Point[]; half: number }>; /** 土山上修平的地方，好放房子：正中 x、z，半宽、半深，多高。 */ pads?: Array<[x: number, z: number, hw: number, hd: number, top: number]>; /** 顺着山坡铺的石级：从山脚走到修平的地方。 */ climbs?: Array<{ line: Point[]; wide: number }>; /** 真能登的大山，见 walk-isles-relief.ts。 */ relief?: Relief; /** 园外的林子稀几倍（园子大的用）。 */ sparse?: number; inside: Box; box: Box;
};

// ---------- 小工具 ----------
const gap = (line: Point[], x: number, z: number, closed = false) => {
  let best = 1e9;
  for (let i = closed ? 0 : 1; i < line.length; i += 1) {
    const [a, b] = [line[(i || line.length) - 1], line[i]]; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
};
const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const boxOf = (ring: Point[]): Box => { const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)]; return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; };
/** 一串线段按二十四米一格分好，问「离最近的还有多远」就只看附近几条；二十四米以外都当很远。 */
const SPAN = 24;
function nearLines(lines: Array<{ line: Point[]; half: number }>) {
  const bins = new Map<string, Array<[Point, Point, number]>>(); const at = (v: number) => Math.floor(v / SPAN);
  lines.forEach(({ line, half }) => line.slice(1).forEach((b, i) => { const a = line[i]; for (let x = at(Math.min(a[0], b[0]) - SPAN); x <= at(Math.max(a[0], b[0]) + SPAN); x += 1) for (let z = at(Math.min(a[1], b[1]) - SPAN); z <= at(Math.max(a[1], b[1]) + SPAN); z += 1) { const key = `${x},${z}`; if (!bins.has(key)) bins.set(key, []); bins.get(key)!.push([a, b, half]); } }));
  return (x: number, z: number) => (bins.get(`${at(x)},${at(z)}`) ?? []).reduce((best, [a, b, half]) => Math.min(best, gap([a, b], x, z) - half), 1e9);
}

type Heap = { x0: number; z0: number; nx: number; nz: number; high: Float32Array; box: Box };
const CELL = 1.5;
function heapShape({ x0, z0, nx, nz, high }: Heap) {
  const position: number[] = []; const uv: number[] = []; const index: number[] = [];
  for (let k = 0; k < nz; k += 1) for (let i = 0; i < nx; i += 1) { const id = k * nx + i; const [x, z] = [x0 + i * CELL, z0 + k * CELL]; const y = high[id]; position.push(x, y > .02 ? y : -.12, z); uv.push(x / 18, z / 18); if (i && k && (high[id] || high[id - 1] || high[id - nx] || high[id - nx - 1])) index.push(id - nx - 1, id - 1, id - nx, id - nx, id - 1, id); }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); shape.computeVertexNormals(); return shape;
}


// ---------- 小路 ---------- 转弯处抹圆，再顺着铺成一条带子。
const rounded = (line: Point[]) => line.flatMap((p, i): Point[] => { const [a, b] = [line[i - 1], line[i + 1]]; if (!a || !b) return [p]; const cut = (q: Point): Point => { const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; const t = Math.min(4, long * .4) / long; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }; const [s, e] = [cut(a), cut(b)]; return [0, .25, .5, .75, 1].map((t): Point => [s[0] * (1 - t) ** 2 + p[0] * 2 * t * (1 - t) + e[0] * t * t, s[1] * (1 - t) ** 2 + p[1] * 2 * t * (1 - t) + e[1] * t * t]); });
/** 桥面盖住的那块地（两头各多出半米）：不长草，草叶不会从桥板里戳出来。 */
const underBridge = ({ x, z, turn, length, wide }: Bridge): Point[] => { const [c, s, a, b] = [Math.cos(turn), Math.sin(turn), length / 2 + .5, wide / 2 + .3]; return [[a, b], [a, -b], [-a, -b], [-a, b]].map(([u, v]): Point => [x + c * u + s * v, z - s * u + c * v]); };
const ribbon = (line: Point[], wide: number): Point[] => { const side = (f: number) => line.map((p, i): Point => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / long) * f, p[1] + ((b[0] - a[0]) / long) * f]; }); return [...side(wide / 2), ...side(-wide / 2).reverse()]; };

// ---------- 一段段接起来的东西 ---------- 每段四米，零头按比例收一点；墙上的月门对准小路；游廊两头各接一个收口。
type Unit = { part: string; /** 画的是哪一件、放大几倍；不写就照 part。挡路总照 part。 */ look?: [string, number]; x: number; z: number; y: number; turn: number; stretch: number; tall: number; deep: number; /** 顺着自己的 x 每米（没拉长以前）升多高：爬山廊、顺坡的墙。 */ lean?: number };
const standing = ({ y, turn, stretch, tall, deep, lean, look }: Unit, x: number, z: number) => { const k = look?.[1] ?? 1; const m = place(x, y, z, turn, stretch * k, tall * k, deep * k); if (lean) m.elements[1] += lean; return m; };
const unitsOf = ({ part, line, gates = [], tall = 1, each = 4, door = '月门' }: Run): Unit[] => {
  const list = line.slice(1).flatMap((b, i) => {
    const a = line[i]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const doors = gates.map(([x, z]) => ({ at: (x - a[0]) * ux + (z - a[1]) * uz, off: Math.abs((x - a[0]) * uz - (z - a[1]) * ux) })).filter(({ at, off }) => off < .5 && at > 0 && at < long).map(({ at }) => Math.max(each / 2, Math.min(long - each / 2, at))).sort((p, q) => p - q);
    const spans: Array<[string, number, number]> = []; let from = 0; doors.forEach((at) => { spans.push([part, from, at - each / 2], [door, at - each / 2, at + each / 2]); from = at + each / 2; }); spans.push([part, from, long]);
    return spans.filter(([, p, q]) => q - p > .05).flatMap(([kind, p, q]) => { const n = Math.max(1, Math.round((q - p) / each)); return Array.from({ length: n }, (_, k): Unit => { const t = p + ((q - p) * (k + .5)) / n; return { part: kind, x: a[0] + ux * t, z: a[1] + uz * t, y: 0, turn: -Math.atan2(uz, ux), stretch: (q - p) / n / each, tall, deep: 1 }; }); });
  });
  if (part === '游廊') { const [a, b] = [line[0], line[line.length - 1]]; const [p, q] = [line[1], line[line.length - 2]]; [[a, p], [b, q]].forEach(([end, from]) => list.push({ part: '廊头', x: end[0], z: end[1], y: 0, turn: -Math.atan2(end[1] - from[1], end[0] - from[0]), stretch: 1, tall: 1, deep: 1 })); }
  return list;
};

type Paving = { flat: THREE.Material; slab: THREE.Material; wash: THREE.Material; block: THREE.Material } | null;
export type Isles = { heapHigh: (x: number, z: number) => number; build: (city: City, step: number, rich: Rich | undefined, paving: Paving) => WalkWorld };
/** 一座园子。第一次用到才算，没走进去的那座不费工夫。 */
type Brooks = Array<{ line: Point[]; wide: number }>;
export function isles(raw: unknown, /** 窄河的中线，见 walk-brooks.ts。 */ brooks: Brooks = []): () => Isles { let made: Isles | null = null; return () => (made ??= islesOf(raw as IslePlan, brooks)); }
function islesOf(PLAN: IslePlan, brooks: Brooks): Isles {
  const WATERS: Net[] = [...PLAN.net, ...PLAN.pools.map((ring): Net => ({ ring, holes: [] }))];
  const offShore = nearLines(WATERS.flatMap(({ ring, holes }) => [ring, ...holes]).map((ring) => ({ line: [...ring, ring[0]], half: 0 })));
  const netTests = WATERS.map(({ ring, holes }) => [ringTest(ring), ...holes.map((hole) => ringTest(hole))]);
  const soaked = (x: number, z: number) => netTests.some(([out, ...isles]) => out(x, z) && !isles.some((isle) => isle(x, z)));
  const wet = (x: number, z: number, pad = 0) => soaked(x, z) || offShore(x, z) < pad;

  // 土山：山脚缓缓接到平地。
  let kept: Heap[] | null = null; const pads = PLAN.pads ?? [], climbs = PLAN.climbs ?? [];
  /** 修平的地方按给定的高，四面三米里慢慢接回原来的坡。 */
  const levelled = (x: number, z: number, y: number) => { let high = y; for (const [px, pz, hw, hd, top] of pads) { const out = Math.hypot(Math.max(0, Math.abs(x - px) - hw - CELL), Math.max(0, Math.abs(z - pz) - hd - CELL)); if (out < 3) high = top + (high - top) * ease(out / 3); } return high; };
  const relief = PLAN.relief;
  const heaps = () => (kept ??= [...(relief ? [reliefField(relief, CELL)] : []), ...PLAN.mounds.map(({ ring, high }) => {
    const box = boxOf(ring); const [x0, z0] = [box[0] - CELL, box[1] - CELL]; const [nx, nz] = [Math.ceil((box[2] - x0) / CELL) + 2, Math.ceil((box[3] - z0) / CELL) + 2]; const edge = new Float32Array(nx * nz); let deep = 1;
    for (let k = 0; k < nz; k += 1) for (let i = 0; i < nx; i += 1) { const [x, z] = [x0 + i * CELL, z0 + k * CELL]; if (!inRing(ring, x, z)) continue; edge[k * nx + i] = gap(ring, x, z, true); deep = Math.max(deep, edge[k * nx + i]); }
    return { x0, z0, nx, nz, box, high: edge.map((far, id) => { if (!far) return 0; const [x, z] = [x0 + (id % nx) * CELL, z0 + Math.floor(id / nx) * CELL]; return levelled(x, z, high * ease(far / (deep * .95)) * (.86 + .09 * Math.sin(x * .13 + z * .06) + .07 * Math.sin(z * .19 - x * .09))); }) };
  })]);
  /** 这一点的土山有多高，不在山上是 0。 */
  const heapHigh = (x: number, z: number) => {
    let best = 0;
    for (const { x0, z0, nx, nz, high, box } of heaps()) {
      if (x < box[0] || z < box[1] || x > box[2] || z > box[3]) continue; const [u, v] = [(x - x0) / CELL, (z - z0) / CELL]; const [i, k] = [Math.floor(u), Math.floor(v)]; if (i < 0 || k < 0 || i >= nx - 1 || k >= nz - 1) continue;
      const [s, t] = [u - i, v - k]; const at = (a: number, b: number) => high[(k + b) * nx + i + a]; best = Math.max(best, (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t);
    }
    return best;
  };
  const paths = PLAN.paths.map(({ line, wide }) => ({ line: rounded(line), wide }));
  const offPath = nearLines([...paths, ...climbs].map(({ line, wide }) => ({ line, half: wide / 2 })));
  /** 墙、廊、码头这些，加上一块块太湖石（半埋进土里）。 */
  const leaning = (unit: Unit, each: number): Unit => { const half = (each / 2) * unit.stretch; const [ux, uz] = [Math.cos(unit.turn), -Math.sin(unit.turn)]; const [a, b] = [heapHigh(unit.x - ux * half, unit.z - uz * half), heapHigh(unit.x + ux * half, unit.z + uz * half)]; const top = Math.max(a, b); if (top < .03) return unit; if (unit.part === '廊头') return { ...unit, y: heapHigh(unit.x, unit.z) }; return { ...unit, y: (a + b) / 2, ...(Math.abs(a - b) > .03 ? { lean: (b - a) / each } : {}) }; };
  const unitsNow = (): Unit[] => [
    ...PLAN.runs.flatMap((run) => unitsOf(run).map((unit) => (relief ? leaning(unit, run.each ?? 4) : unit))), ...PLAN.spots.map(({ part, at: [x, z], turn, up }): Unit => ({ part, x, z, y: up ?? (relief ? heapHigh(x, z) : 0), turn, stretch: 1, tall: 1, deep: 1 })),
    // 独乐峰是恭王府那一块有名的石头，这里当普通立峰用的，画成别的样子
    ...PLAN.rocks.map(([part, x, z, turn, size]): Unit => ({ part, look: part === '独乐峰' ? [luckAt(x, z) < .5 ? '太湖立乙' : '太湖立', 1.86] : [rockOf(part, x, z), 1], x, z, y: Math.min(heapHigh(x, z), heapHigh(x + size, z), heapHigh(x - size, z), heapHigh(x, z + size), heapHigh(x, z - size)) - size * .14, turn, stretch: size, tall: size, deep: size })),
  ];

  /** 搭园子。city 的坐标已经乘过，除以 SHRINK 就是米。 */
  const build = (city: City, step: number, rich: Rich | undefined, paving: Paving): WalkWorld => {
    let greens: Plants | null = null; const leafy = new Set<string>(); const own: Array<{ dispose: () => void }> = [];
    // 房子由 buildWorld 照数据立，那是在这之后；种树要先知道它们占了哪里。
    const full = new Blocks();
    (city.walk?.marks ?? []).forEach((mark) => { if (!mark.at) return; const [x, z] = [mark.at[0] / SHRINK, mark.at[1] / SHRINK]; const [turn, k] = [mark.turn ?? 0, mark.scale ?? 1]; const [s, c] = [Math.sin(turn), Math.cos(turn)]; markSolids(mark.part).forEach(({ box, top, turn: more = 0 }) => { if (box && top > .2) full.add(x + (box[0] * c + box[1] * s) * k, z + (box[1] * c - box[0] * s) * k, box[2] * k, box[3] * k, 3, turn + more); }); });
    const town: City = { ...city, walls: [], zones: city.zones.filter(({ kind }) => kind === 'water') };
    const world = buildWorld(town, step, rich, ({ blocks, group, paints, plot }) => {
      const plate = (ring: Point[], y: number, material: THREE.Material) => { const geometry = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2); const uv = geometry.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 22, uv.getY(i) / 22); own.push(geometry); const mesh = new THREE.Mesh(geometry, material); mesh.position.y = y; mesh.receiveShadow = true; group.add(mesh); };
      const lawn = rich ? lawnOf(paints.grass) : paints.grass; if (rich) own.push(lawn);
      const [w, n, e, q] = PLAN.box; plate([[w - 1000, n - 900], [e + 1000, n - 900], [e + 1000, q + 900], [w - 1000, q + 900]], -.012, lawn);
      const turf = rich ? slopePaint(rich.skins, true) : paints.hill; if (rich) own.push(turf);
      if (relief) { const hill = reliefMeshes(heaps()[0], CELL, turf, rich?.small ? 90 : 150); own.push(...hill.own); group.add(hill.group); }
      /** 贴着坡铺一条带子：顺着路每米半一排、横着三个点，压在草皮上面一指。 */
      const drape = (line: Point[], wide: number, more: number, material: THREE.Material) => { const rows: Point[] = line.flatMap((b, i): Point[] => { if (!i) return [b]; const a = line[i - 1]; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5)); return Array.from({ length: n }, (_, k): Point => [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n]); }); const across = Math.max(2, Math.ceil(wide / 1.5)); const p: number[] = []; const uv: number[] = []; const index: number[] = []; rows.forEach((at, i) => { const [a, b] = [rows[Math.max(0, i - 1)], rows[Math.min(rows.length - 1, i + 1)]]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const [sx, sz] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long]; for (let k = 0; k <= across; k += 1) { const f = (k / across - .5) * wide; const [x, z] = [at[0] + sx * f, at[1] + sz * f]; p.push(x, heapHigh(x, z) + more, z); uv.push(x / 22, z / 22); if (i && k) { const id = i * (across + 1) + k; index.push(id - across - 2, id - across - 1, id - 1, id - 1, id - across - 1, id); } } }); const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); shape.computeVertexNormals(); own.push(shape); const mesh = new THREE.Mesh(shape, material); mesh.receiveShadow = true; group.add(mesh); };
      heaps().slice(relief ? 1 : 0).forEach((heap) => { const geometry = heapShape(heap); own.push(geometry); const mesh = new THREE.Mesh(geometry, turf); mesh.receiveShadow = mesh.castShadow = true; group.add(mesh); });
      PLAN.courts.forEach(([x0, z0, x1, z1], i) => plate([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], .006 + i * .0004 + (relief ? heapHigh((x0 + x1) / 2, (z0 + z1) / 2) + .02 : 0), paving?.flat ?? paints.stone));
      paths.forEach(({ line, wide }, i) => { const paint = wide >= 2.4 ? paving?.slab ?? paints.stone : paints.ground; if (relief && line.some(([x, z]) => heapHigh(x, z) > .02)) drape(line, wide, .05 + (i % 40) * .0006, paint); else plate(ribbon(line, wide), .014 + (i % 60) * .0006, paint); });

      // 石级：每三十四厘米一条青石，跟着坡走；人走的还是坡面，石条只露出一点。
      const treads = climbs.flatMap(({ line, wide }) => line.slice(1).flatMap((b, i) => { const a = line[i]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.round(long / .34)); return Array.from({ length: n }, (_, k) => { const t = (k + .5) / n; const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; return { x, z, wide: wide * (.94 + .1 * luckAt(x, z)), turn: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }); }));
      if (treads.length) { const slab = new THREE.BoxGeometry(1, .3, .4).translate(0, -.12, 0); const mesh = new THREE.InstancedMesh(slab, paving?.block ?? paints.stone, treads.length); own.push(slab, mesh); treads.forEach(({ x, z, wide, turn }, i) => mesh.setMatrixAt(i, place(x, heapHigh(x, z), z, turn, wide, 1, 1))); mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh); }

      // 荷塘、花台：叶和花由 walk-plants.ts 铺，位置都是示意。
      if (rich && plantsNow()) {
        const list: Stand[] = [...(lotusOn(rich.small) ? PLAN.ponds : []).flatMap((ring, i) => lotusField(ring, { level: .05, shore: .1, seed: 1 + i * .37 })), ...PLAN.runs.filter(({ part }) => part === '牡丹台').flatMap(({ line: [[ax, az], [bx, bz]] }) => { const long = Math.hypot(bx - ax, bz - az); const [ux, uz] = [(bx - ax) / long, (bz - az) / long]; const at = (u: number, v: number): Point => [ax + ux * u - uz * v, az + uz * u + ux * v]; return peonyBed([at(.15, -.7), at(long - .15, -.7), at(long - .15, .7), at(.15, .7)], { level: .42, room: .95, edge: .3, seed: ax }); })];
        greens = makePlants(list, rich.small); greens.group.name = '荷塘'; own.push(greens); group.add(greens.group); list.forEach(({ x, z }) => { for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) leafy.add(`${Math.floor(x / 8) + a},${Math.floor(z / 8) + c}`); });
      }

      // ---- 院墙、游廊、码头、石头 ---- 五十米一格合成一批，远了换粗的。
      const units = unitsNow(); const cells = new Map<string, Unit[]>(); units.forEach((unit) => { const key = `${unit.look?.[0] ?? unit.part}|${Math.floor(unit.x / 50)},${Math.floor(unit.z / 50)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key)!.push(unit); });
      cells.forEach((list, key) => {
        const part = key.split('|')[0]; const [cx, cz] = [list.reduce((sum, { x }) => sum + x, 0) / list.length, list.reduce((sum, { z }) => sum + z, 0) / list.length]; const lod = new THREE.LOD(); lod.position.set(cx, 0, cz);
        ([[part, 0], [`${part}~far`, rich?.small ? 34 : 44]] as const).forEach(([name, far]) => { const level = new THREE.Group(); markPieces(name).forEach(({ paint, shape }) => { const mesh = new THREE.InstancedMesh(shape, massed(markSkin(paint, paints as Record<Paint, THREE.Material>, Boolean(shape.attributes.color))), list.length); list.forEach((unit, i) => mesh.setMatrixAt(i, standing(unit, unit.x - cx, unit.z - cz))); mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); own.push(mesh); level.add(mesh); }); if (level.children.length) lod.addLevel(level, far, .08); });
        if (lod.levels.length) { lod.updateMatrixWorld(true); group.add(lod); }
      });
      units.forEach(({ part, x, y: foot, z, turn, stretch, tall, deep, lean = 0 }) => { const [s, c] = [Math.sin(turn), Math.cos(turn)]; markSolids(part).forEach(({ box, roof, top, low = 0, turn: more = 0, ramp }) => { if (!box || roof || (part === '月门' && top < .2)) return; const [bx, bz] = [box[0] * stretch, box[1] * deep]; const y = foot + lean * box[0]; if (lean && top < .6) return; /* 斜着的地板不当台阶，人走底下修平的坡 */ blocks.add(x + bx * c + bz * s, z + bz * c - bx * s, box[2] * stretch, box[3] * deep, top * tall + y, turn + more, low * tall + y, ramp ?? false); }); });

      // 树池：砖地上留一方土，四边压一圈石条；盆景：石座上一只青瓷盆。都是示意。
      if (PLAN.pits.length) { const flat = (more: number, y: number, material: THREE.Material) => { const all = mergeGeometries(PLAN.pits.map(([x, z, wide]) => new THREE.PlaneGeometry(wide + more, wide + more).rotateX(-Math.PI / 2).translate(x, y + (relief ? heapHigh(x, z) : 0), z)))!; own.push(all); const mesh = new THREE.Mesh(all, material); mesh.receiveShadow = true; group.add(mesh); }; flat(.36, .046, paving?.block ?? paints.stone); flat(0, .058, paints.ground); }
      if (PLAN.pots.length) {
        const tone = (shape: THREE.BufferGeometry, rgb: number[]) => { shape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: shape.attributes.position.count }, () => rgb).flat(), 3)); return shape.index ? shape.toNonIndexed() : shape; };
        const bowl = [[.20, .42], [.30, .47], [.36, .62], [.37, .76], [.41, .80], [.41, .84], [.34, .84], [.33, .74], [0, .74]].map(([r, y]) => new THREE.Vector2(r, y));
        const shape = mergeGeometries([tone(new THREE.BoxGeometry(.62, .42, .62).translate(0, .21, 0), [.27, .26, .24]), tone(new THREE.LatheGeometry(bowl, 18), [.16, .30, .34])])!; const paint = coat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, side: THREE.DoubleSide }), 'isle-pots', {}); const mesh = new THREE.InstancedMesh(shape, paint, PLAN.pots.length); own.push(shape, paint, mesh);
        PLAN.pots.forEach(([x, z], i) => { const y = relief ? heapHigh(x, z) : 0; mesh.setMatrixAt(i, place(x, y, z, 0, 1, 1, 1)); blocks.add(x, z, .7, .7, y + .85, 0, y); setProp(plot(x, z), 'bush1', place(x, y + .72, z, luckAt(x, z) * 20, .5, .55, .5)); }); mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh);
      }

      // ---- 花木 ---- 位置由排版脚本定（示意），这里再让开已经占了的地方。
      const inSight = (x: number, z: number) => PLAN.sights.some((line) => Math.abs(line[0][0] - x) < 130 && gap(line, x, z) < 3); const paved = (x: number, z: number) => PLAN.courts.some(([x0, z0, x1, z1]) => x > x0 - .5 && x < x1 + .5 && z > z0 - .5 && z < z1 + .5);
      const trunks = new Map<string, Point[]>(); const key = (x: number, z: number) => `${Math.floor(x / 12)},${Math.floor(z / 12)}`;
      const apart = (x: number, z: number, far: number) => [-12, 0, 12].every((a) => [-12, 0, 12].every((b) => (trunks.get(key(x + a, z + b)) ?? []).every(([p, q]) => Math.hypot(p - x, q - z) > far)));
      const grow = (kind: TreeKind | 'willow' | 'bamboo', x: number, z: number, size: number, water?: number) => {
        const reach = (kind === 'bamboo' ? 1 : kind === 'orchard' ? .25 : .5) * size; const y = Math.min(heapHigh(x, z), ...[0, 1, 2, 3, 4, 5].map((k) => heapHigh(x + Math.cos(k * 1.047) * reach, z + Math.sin(k * 1.047) * reach))) - (kind === 'bamboo' ? .04 : .10); const luck = luckAt(x, z);
        if (kind === 'bamboo' || kind === 'orchard') setProp(plot(x, z), `${kind}1`, place(x, y, z, luck * 20, size, size, size)); else setTree(plot(x, z), kind, luckAt(x, z, 2), x, y, z, luck * 20, size, water);
        if (kind !== 'bamboo') blocks.add(x, z, .55, .55, y + 4, 0, y); const home = key(x, z); if (!trunks.has(home)) trunks.set(home, []); trunks.get(home)!.push([x, z]);
      };
      /** 山上的东西离地都高：按这一点的地面问占没占。 */ const clear = (x: number, z: number, r: number) => { if (!relief) return blocks.free(x, z, r); const [a, b] = blocks.push(x, z, r, heapHigh(x, z)); return Math.hypot(a - x, b - z) < 1e-6; };
      const spare = (x: number, z: number, r: number) => clear(x, z, r) && full.free(x, z, r) && !inSight(x, z) && !paved(x, z) && !wet(x, z, .8) && offPath(x, z) > r * .5; const lean = rich?.small ? 1.7 : 1;
      const sow = (ring: Point[], kindOf: (luck: number) => Parameters<typeof grow>[0], room: number, clear: number, salt: number) => { const [x0, z0, x1, z1] = boxOf(ring); const n = Math.round(((x1 - x0) * (z1 - z0)) / (room * lean)); for (let i = 0; i < n; i += 1) { const [x, z] = [x0 + luckAt(i * 1.7 + salt, x0, 5) * (x1 - x0), z0 + luckAt(z0, i * 2.3 + salt, 7) * (z1 - z0)]; if (!inRing(ring, x, z) || !spare(x, z, clear) || !apart(x, z, Math.sqrt(room) * .5)) continue; const luck = luckAt(x, z, 3); grow(kindOf(luck), x, z, .8 + luck * .4); } };
      PLAN.willows.forEach(([x, z, water]) => { if (clear(x, z, 1) && full.free(x, z, 2)) grow('willow', x, z, .82 + luckAt(x, z) * .36, water); });
      PLAN.trees.forEach(([x, z, kind, size], i) => { if (rich?.small && !size && i % 3 === 2) return; if (clear(x, z, size ? .7 : 1.2) && full.free(x, z, size ? .7 : 1.6) && apart(x, z, 3)) grow(kind, x, z, size ?? .85 + luckAt(x, z) * .35); });
      PLAN.shrubs.forEach(([x, z, size], i) => { if ((rich?.small && i % 2) || !clear(x, z, .7) || (relief && !full.free(x, z, .6))) return; setProp(plot(x, z), 'bush1', place(x, heapHigh(x, z) - .04, z, luckAt(x, z) * 20, size, size * (.8 + luckAt(z, x) * .5), size)); });
      PLAN.groves.forEach(({ ring, kind, room }, i) => sow(ring, () => kind, room, .9, i * 31)); PLAN.mounds.forEach(({ ring }, i) => sow(ring, (luck) => (luck < .5 ? 'pine' : luck < .82 ? 'broad' : 'orchard'), 26, 1.7, 400 + i * 31));
      // 园外（示意）：贴着园墙一圈林子，越远越疏。北边是西洋楼，在另一片里看，这里只种树。
      const { hub } = PLAN; const spread = (rich?.small ? 17 : 12) * (PLAN.sparse ?? 1);
      for (const [each, near, far] of [[spread, 5, 70], [spread * 2.2, 70, 420]]) for (let x = w - 340; x < e + 340; x += each) for (let z = n - 340; z < q + 340; z += each) { const [px, pz] = [x + (luckAt(x, z) - .5) * each * .9, z + (luckAt(z, x) - .5) * each * .9]; if (inRing(hub, px, pz)) continue; const off = gap(hub, px, pz, true); if (off < near || off >= far || luckAt(px, pz, 3) < off / 500 || !clear(px, pz, 1.4) || offPath(px, pz) < 3) continue; /* 园外的路、门前也不长树 */ const luck = luckAt(px, pz); grow(luck < .45 ? 'pine' : luck < .85 ? 'broad' : 'willow', px, pz, .85 + luck * .45); }

      return { box: PLAN.box, bare: [...PLAN.courts.map(([x0, z0, x1, z1]): Point[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]), ...(relief ? [] : PLAN.spots.filter(({ part }) => part === '码头')).map(({ at: [x, z] }): Point[] => [[x - 3.2, z - 3.2], [x + 3.2, z - 3.2], [x + 3.2, z + 3.2], [x - 3.2, z + 3.2]]) /* 石板码头上不长芦苇（同四十景）；有真山的那座园子另管 */, ...paths.map(({ line, wide }) => ribbon(line, wide)), ...(relief ? [] : PLAN.bridges).map(underBridge)], rivers: [], net: WATERS, brooks, wild: [], cottages: [], fields: [], tidy: true, bridges: PLAN.bridges, keep: () => true };
    });
    if (paving) { const mine = new Set<unknown>(own); const to = new Map<THREE.Material, THREE.Material>(); ([['white', paving.wash], ['lime', paving.block], ['stone', paving.block]] as const).forEach(([name, next]) => { const old = hue(world.paints[name]); to.set(old, next); to.set(massed(old), massed(next)); }); world.group.traverse((node) => { if (node instanceof THREE.Mesh && !Array.isArray(node.material) && (!(node instanceof THREE.InstancedMesh) || mine.has(node))) node.material = to.get(node.material as THREE.Material) ?? node.material; }); }
    const [ix0, iz0, ix1, iz1] = PLAN.inside; const inside = (x: number, z: number) => x > ix0 && x < ix1 && z > iz0 && z < iz1; const deck = (x: number, z: number) => PLAN.decks?.find(({ at, r }) => Math.hypot(at[0] - x, at[1] - z) < r)?.top ?? 0; const lift = (x: number, z: number, y: number) => Math.max(y, heapHigh(x, z), deck(x, z));
    // 圆台上也算空地：点地图过去就站到台面上，不落进水里。
    const { blocks } = world; const free = blocks.free.bind(blocks); if (PLAN.decks) blocks.free = (x, z, r) => { const top = deck(x, z); if (!top) return free(x, z, r); const [nx, nz] = blocks.push(x, z, r, top); return Math.hypot(nx - x, nz - z) < 1e-6; }; if (relief) blocks.free = (x, z, r) => { const [a, b] = blocks.push(x, z, r, heapHigh(x, z)); return Math.hypot(a - x, b - z) < 1e-6; }; const lush = greens as Plants | null;
    return { ...world, quays: PLAN.quays, grow: (camera) => { const { x, y, z } = camera.position; return Boolean(lush?.update(x, z, y, camera)) && y < 9 && leafy.has(`${Math.floor(x / 8)},${Math.floor(z / 8)}`); }, fine: true, inside, height: (x, z) => lift(x, z, world.height(x, z)), ground: (x, z, feet) => lift(x, z, world.ground(x, z, feet)), dispose: () => { own.forEach((item) => item.dispose()); world.dispose(); } };
  };
  return { heapHigh, build };
}
