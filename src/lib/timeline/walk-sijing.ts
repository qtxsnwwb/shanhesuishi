/** 圆明园四十景·后湖九景：九个岛围着一片湖，中式园林，按真实大小走。
 *  房子在 scripts/walk/blender/marks_sijing.py 里建模，摆在哪写在 src/cities/圆明园四十景.json；
 *  小路、院墙、游廊、土山、花木的位置在 walk-sijing-plan.json（由排版脚本算好、查过不相撞），都是示意。这里只管照着搭。 */
import * as THREE from 'three';
import type { City, Point } from './city-model';
import { markPieces, markSkin, markSolids } from './walk-marks';
import { massed, place, type Paint } from './walk-parts';
import { luckAt, setProp, setTree } from './walk-props';
import { Blocks, inRing, SHRINK } from './walk-space';
import plan from './walk-sijing-plan.json';
import { buildWorld, type Bridge, type Rich, type WalkWorld } from './walk-world';
import type { Post } from './walk-ymy';

export const SIJING = '圆明园四十景';
/** 街景里各处叫什么：没有街，也不叫城外。 */
export const SIJING_CALLED: Record<string, string> = { 街上: '后湖园路', 城外: '后湖九景外面' };
/** 头一眼：站在九州清晏背后的湖边，朝北看过整片后湖。 */
export const SIJING_FIRST = { x: 13, z: 112.4, y: 0, yaw: 196, pitch: 3, hour: 'day' } as const;

type Run = { part: string; line: Point[]; gates?: Point[]; y?: number; };
type Mound = { name: string; ring: Point[]; high: number; pad?: [x: number, z: number, y: number] };
const PLAN = plan as unknown as {
  paths: Array<{ line: Point[]; wide: number }>; runs: Run[]; courts: Array<[number, number, number, number]>; spots: Array<{ part: string; at: Point; turn: number }>;
  lotus: Point[]; groves: Array<{ kind: 'pine' | 'broad' | 'willow' | 'bamboo' | 'orchard'; ring: Point[]; room: number }>; mounds: Mound[]; bridges: Bridge[];
};
const gap = (line: Point[], x: number, z: number, closed = false) => { let best = 1e9; for (let i = closed ? 0 : 1; i < line.length; i += 1) { const [a, b] = [line[(i || line.length) - 1], line[i]]; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return best; };
const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const boxOf = (ring: Point[]) => { const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)]; return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] as const; };

// ---------- 土山 ---------- 三到六米高（示意），山脚缓缓接到平地；有亭子的山顶修平一块。
type Heap = { x0: number; z0: number; nx: number; nz: number; high: Float32Array; box: readonly [number, number, number, number] };
const CELL = 1.5; let kept: Heap[] | null = null;
const heaps = () => (kept ??= PLAN.mounds.map(({ ring, high, pad }) => {
  const box = boxOf(ring); const [x0, z0] = [box[0] - CELL, box[1] - CELL]; const [nx, nz] = [Math.ceil((box[2] - x0) / CELL) + 2, Math.ceil((box[3] - z0) / CELL) + 2]; const edge = new Float32Array(nx * nz); let deep = 1;
  for (let k = 0; k < nz; k += 1) for (let i = 0; i < nx; i += 1) { const [x, z] = [x0 + i * CELL, z0 + k * CELL]; if (!inRing(ring, x, z)) continue; edge[k * nx + i] = gap(ring, x, z, true); deep = Math.max(deep, edge[k * nx + i]); }
  return { x0, z0, nx, nz, box, high: edge.map((far, id) => {
    if (!far) return 0; const [x, z] = [x0 + (id % nx) * CELL, z0 + Math.floor(id / nx) * CELL]; const bump = .74 + .17 * Math.sin(x * .13 + z * .06) + .12 * Math.sin(z * .19 - x * .09); const own = high * ease(far / (deep * .95)) * bump;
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
const ribbon = (line: Point[], wide: number): Point[] => { const side = (f: number) => line.map((p, i): Point => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / long) * f, p[1] + ((b[0] - a[0]) / long) * f]; }); return [...side(wide / 2), ...side(-wide / 2).reverse()]; };
const paths = PLAN.paths.map(({ line, wide }) => ({ line: rounded(line), wide }));
/** 离最近的小路边还有多远。 */
const offPath = (x: number, z: number) => paths.reduce((best, { line, wide }) => Math.min(best, gap(line, x, z) - wide / 2), 1e9);

// ---------- 一段段接起来的东西 ---------- 每段四米，零头按比例收一点；游廊两头各接一个收口。曲桥是整条做好的，写在 spots 里。
type Unit = { part: string; x: number; z: number; y: number; turn: number; stretch: number };
const units: Unit[] = [
  ...PLAN.runs.filter(({ part }) => part !== '曲桥').flatMap(({ part, line, gates = [], y = 0 }) => { const list = line.slice(1).flatMap((b, i) => { const a = line[i]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); const size = part === '菜畦' ? 6 : 4; const n = Math.max(1, Math.round(long / size)); return Array.from({ length: n }, (_, k): Unit => { const t = (k + .5) / n; return { part, x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y, turn: -Math.atan2(b[1] - a[1], b[0] - a[0]), stretch: long / n / size }; }); });
    gates.forEach(([x, z]) => { const near = [...list].sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0]; near.part = '月门'; }); if (part === '游廊') { const [a, b] = [line[0], line[line.length - 1]]; const [p, q] = [line[1], line[line.length - 2]]; [[a, p], [b, q]].forEach(([end, from]) => list.push({ part: '廊头', x: end[0], z: end[1], y, turn: -Math.atan2(end[1] - from[1], end[0] - from[0]), stretch: 1 })); } return list; }),
  ...PLAN.spots.map(({ part, at: [x, z], turn }) => ({ part, x, z, y: 0, turn, stretch: 1 })),
  ...PLAN.lotus.map(([x, z]) => ({ part: '荷花', x, z, y: .05, turn: luckAt(x, z) * 6, stretch: 1 })),
];

/** 站在哪、干什么。园里没有老百姓。路线走到头停一会儿再回来。 */
export const SIJING_POSTS: Array<Post & { from: number }> = [
  { from: 0, who: '侍卫', at: [-6.4, 224.6], face: 0, doing: '守圆明园殿的门' }, { from: 0, who: '侍卫', at: [6.4, 224.6], face: 0, doing: '守圆明园殿的门' },
  { from: 0, who: '太监', at: [17.6, 233], walk: [[17.6, 233], [17.6, 208], [15, 196], [15, 172], [15, 158]], doing: '往九州清晏殿传话' },
  { from: 0, who: '太监', at: [0, 126], face: Math.PI, doing: '在殿后头听差' }, { from: 0, who: '宫女', at: [58, 232], walk: [[58, 232], [58, 216]], doing: '给天地一家春送茶点' },
  { from: 0, who: '太监', at: [40, 109.6], walk: [[8, 111.4], [58, 108.5], [79, 107]], doing: '沿湖去镂月开云' },
  { from: 0, who: '花匠', at: [170, 113], face: Math.PI, doing: '侍弄牡丹' }, { from: 0, who: '花匠', at: [156, 99], face: 0, doing: '给牡丹浇水' }, { from: 0, who: '花匠', at: [141, 28], face: 2.4, doing: '修竹子' },
  { from: 0, who: '太监', at: [172, -90], face: 0, doing: '守碧桐书院的院门' }, { from: 0, who: '太监', at: [45, -147], face: 0, doing: '照看钟楼里的大钟' }, { from: 0, who: '太监', at: [57, -112], walk: [[57, -112], [57, -132], [66, -137], [74, -138.6]], doing: '去龙王殿上香' },
  { from: 0, who: '宫女', at: [-44, -121], walk: [[-44, -121], [-44, -145]], doing: '往平安院送东西' }, { from: 0, who: '管园官员', at: [-24, -115.6], face: -2.2, doing: '查看曲桥的桩子' },
  { from: 0, who: '花匠', at: [-202, -89.4], face: 0, doing: '给菜地浇水' }, { from: 0, who: '花匠', at: [-190, -89.4], face: Math.PI, doing: '拔草' }, { from: 0, who: '挑水人', at: [-179.4, -105], walk: [[-179.4, -105.4], [-178, -112], [-186.6, -92], [-187, -89]], doing: '从井亭挑水到菜地' },
  { from: 0, who: '太监', at: [-146.4, -20], face: -Math.PI / 2, doing: '喂池里的鱼' }, { from: 0, who: '太监', at: [-157, 72], walk: [[-157, 72], [-157, 110], [-162, 133]], doing: '往书房送书' }, { from: 0, who: '管园官员', at: [-119, -18], walk: [[-119, -18], [-118, 60]], doing: '沿湖查看' },
  { from: 0, who: '侍卫', at: [-122.6, -70], face: Math.PI / 2, doing: '守桥头' }, { from: 0, who: '侍卫', at: [121, -72.6], face: -Math.PI / 2, doing: '守桥头' },
];
/** 他们说的话，句句有出处。 */
export const SIJING_WORDS: Array<{ who: Post['who']; from: number; says: Array<[text: string, source: string]> }> = [
  { who: '太监', from: 0, says: [['后湖一圈九个岛，说的就是天下九州。', '《钦定日下旧闻考》卷八十'], ['那座楼三层，里头摆着报时的钟。', '《钦定日下旧闻考》卷八十'], ['坦坦荡荡的池子里，养着几千条鱼。', '《钦定日下旧闻考》卷八十一']] },
  { who: '花匠', from: 0, says: [['镂月开云的殿用楠木做，瓦有两种颜色，殿前种着几百株牡丹。', '《钦定日下旧闻考》卷八十'], ['杏花春馆开着菜圃，四处种杏树，像乡下的村子。', '《钦定日下旧闻考》卷八十一']] },
  { who: '管园官员', from: 0, says: [['四十处景都画成了图，皇上每一处写了一首诗。', '《圆明园四十景图咏》，1744年']] },
];

/** 搭园子。city 的坐标已经乘过，除以 SHRINK 就是米。 */
export function buildSijing(city: City, step: number, rich: Rich | undefined, paving: { flat: THREE.Material; slab: THREE.Material } | null): WalkWorld {
  const own: Array<{ dispose: () => void }> = []; const metres = ([x, z]: Point): Point => [x / SHRINK, z / SHRINK];
  const rivers = city.rivers.map(({ points, width }) => ({ line: points.map(metres), half: width / SHRINK / 2 })); const wets = city.zones.filter(({ kind, poly }) => kind === 'water' && poly).map(({ name, poly }) => ({ name, ring: poly!.map(metres) }));
  const wet = (x: number, z: number, pad = 0) => rivers.some(({ line, half }) => gap(line, x, z) < half + pad) || wets.some(({ ring }) => inRing(ring, x, z) || gap(ring, x, z, true) < pad);
  // 房子由 buildWorld 照数据立，那是在这之后；种树、插石头要先知道它们占了哪里。
  const full = new Blocks(); (city.walk?.marks ?? []).forEach((mark) => { if (!mark.at) return; const [x, z] = metres(mark.at); const turn = mark.turn ?? 0; const [s, c] = [Math.sin(turn), Math.cos(turn)]; markSolids(mark.part).forEach(({ box, top, turn: more = 0 }) => { if (box && top > .2) full.add(x + box[0] * c + box[1] * s, z + box[1] * c - box[0] * s, box[2], box[3], 3, turn + more); }); });
  const town: City = { ...city, walls: [], zones: city.zones.filter(({ kind }) => kind === 'water') };
  const world = buildWorld(town, step, rich, ({ blocks, group, paints, plot }) => {
    const plate = (ring: Point[], y: number, material: THREE.Material) => { const geometry = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2); const uv = geometry.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 22, uv.getY(i) / 22); own.push(geometry); const mesh = new THREE.Mesh(geometry, material); mesh.position.y = y; mesh.receiveShadow = true; group.add(mesh); };
    plate([[-1300, -1200], [1300, -1200], [1300, 1300], [-1300, 1300]], -.012, paints.grass);
    heaps().forEach((heap) => { const geometry = heapShape(heap); own.push(geometry); const mesh = new THREE.Mesh(geometry, paints.hill); mesh.receiveShadow = mesh.castShadow = true; group.add(mesh); });
    PLAN.courts.forEach(([x0, z0, x1, z1], i) => plate([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], .006 + i * .0004, paving?.flat ?? paints.stone));
    paths.forEach(({ line, wide }, i) => plate(ribbon(line, wide), .016 + i * .0007, wide >= 2.4 ? paving?.slab ?? paints.stone : paints.ground));

    // ---- 院墙、游廊、栏杆…… ---- 五十米一格合成一批，远了换粗的。
    const cells = new Map<string, Unit[]>(); units.forEach((unit) => { const key = `${unit.part}|${Math.floor(unit.x / 50)},${Math.floor(unit.z / 50)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key)!.push(unit); });
    cells.forEach((list, key) => {
      const part = key.split('|')[0]; const [cx, cz] = [list.reduce((sum, { x }) => sum + x, 0) / list.length, list.reduce((sum, { z }) => sum + z, 0) / list.length]; const lod = new THREE.LOD(); lod.position.set(cx, 0, cz);
      [[part, 0], [`${part}~far`, rich?.small ? 38 : 62]].forEach(([name, far]) => { const level = new THREE.Group(); markPieces(name as string).forEach(({ paint, shape }) => { const mesh = new THREE.InstancedMesh(shape, massed(markSkin(paint, paints as Record<Paint, THREE.Material>, Boolean(shape.attributes.color))), list.length); list.forEach(({ x, y, z, turn, stretch }, i) => mesh.setMatrixAt(i, place(x - cx, y, z - cz, turn, stretch, 1, 1))); mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); own.push(mesh); level.add(mesh); }); if (level.children.length) lod.addLevel(level, far as number, .08); });
      if (lod.levels.length) { lod.updateMatrixWorld(true); group.add(lod); }
    });
    units.forEach(({ part, x, y, z, turn, stretch }) => { const [s, c] = [Math.sin(turn), Math.cos(turn)]; markSolids(part).forEach(({ box, roof, top, low = 0, turn: more = 0, ramp }) => { if (!box || roof) return; const [bx, bz] = [box[0] * stretch, box[1]]; blocks.add(x + bx * c + bz * s, z + bz * c - bx * s, box[2] * stretch, box[3], top + y, turn + more, low + y, ramp ?? false); }); });

    // ---- 花木 ----
    const spare = (x: number, z: number, r: number) => blocks.free(x, z, r) && full.free(x, z, r) && !wet(x, z, .8) && offPath(x, z) > r * .5 && !PLAN.courts.some(([x0, z0, x1, z1]) => x > x0 - .5 && x < x1 + .5 && z > z0 - .5 && z < z1 + .5);
    const trunks: Point[] = []; const grow = (kind: string, x: number, z: number, size: number, water?: number) => {
      const y = heapAt(x, z) - (heapAt(x, z) > .3 ? .15 : 0); const luck = luckAt(x, z); if (kind === 'bamboo' || kind === 'orchard') setProp(plot(x, z), `${kind}1`, place(x, y, z, luck * 20, size, size, size)); else setTree(plot(x, z), kind as 'pine', luckAt(x, z, 2), x, y, z, luck * 20, size, water);
      if (kind !== 'bamboo') blocks.add(x, z, .55, .55, y + 4, 0, y); trunks.push([x, z]); };
    const apart = (x: number, z: number, far: number) => trunks.every(([a, b]) => Math.abs(a - x) > far || Math.abs(b - z) > far || Math.hypot(a - x, b - z) > far);
    const lean = rich?.small ? 1.7 : 1; const sow = (ring: Point[], kind: string | ((luck: number) => string), room: number, clear: number, salt: number) => { const [x0, z0, x1, z1] = boxOf(ring); const n = Math.round(((x1 - x0) * (z1 - z0)) / (room * lean)); for (let i = 0; i < n; i += 1) { const [x, z] = [x0 + luckAt(i * 1.7 + salt, x0, 5) * (x1 - x0), z0 + luckAt(z0, i * 2.3 + salt, 7) * (z1 - z0)]; if (!inRing(ring, x, z) || !spare(x, z, clear) || !apart(x, z, Math.sqrt(room) * .5)) continue; const luck = luckAt(x, z, 3); grow(typeof kind === 'string' ? kind : kind(luck), x, z, .8 + luck * .4); } };
    // 湖边：一圈柳树和花树，对着正殿、码头、临水楼的地方空出来；岸边叠石。
    const lake = wets.find(({ name }) => name === '后湖')!.ring; const shore = lake.map((p, i): [Point, Point] => [p, lake[(i + 1) % lake.length]]);
    shore.forEach(([a, b]) => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]); const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
      for (let s = 4; s < long; s += 9.5) { const [px, pz] = [a[0] + ux * s, a[1] + uz * s]; const far = Math.hypot(px, pz); const luck = luckAt(px, pz); const off = 1.5 + luck * 1.2; const [x, z] = [px + (px / far) * off, pz + (pz / far) * off]; if ((Math.abs(x) < 24 && z > 0) || (x > -66 && x < -22 && z < -80) || luck < .14 || !blocks.free(x, z, 1.6) || !full.free(x, z, 3) || offPath(x, z) < .5 || rivers.some(({ line, half }) => gap(line, x, z) < half + 1)) continue; grow(luck < .62 ? 'willow' : 'orchard', x, z, .85 + luck * .3, Math.atan2(-x, -z)); } });
    if (rich) [...wets].filter(({ name }) => name !== '鱼池').forEach(({ ring }) => ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); const step1 = rich.small ? 3.4 : 1.7; for (let s = 0; s < long; s += step1) { const luck = luckAt(a[0] + s, a[1] - s); const t = s / long; const [x, z] = [a[0] + (b[0] - a[0]) * t + (luck - .5) * .9, a[1] + (b[1] - a[1]) * t + (luckAt(s, a[0]) - .5) * .9]; if (luck < .16 || rivers.some(({ line, half }) => gap(line, x, z) < half + .4) || PLAN.spots.some(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 4) || !blocks.free(x, z, .4)) continue; const size = .5 + luck * .75; setProp(plot(x, z), `rock${1 + Math.floor(luck * 2.99)}`, place(x, -.08, z, luck * 30, size, size * (.55 + luckAt(z, x) * .5), size)); } }));
    PLAN.groves.forEach(({ ring, kind, room }, i) => sow(ring, kind, room, kind === 'bamboo' ? .9 : 2.3, i * 31)); PLAN.mounds.forEach(({ ring, pad }, i) => sow(ring, (luck) => (luck < .5 ? 'pine' : luck < .82 ? 'broad' : 'orchard'), pad ? 44 : 34, 2.2, 400 + i * 31));
    // 岛外一圈：别的景还没做，先种成一片一片的树林，远处接西山（示意）。
    const hub = rivers[0].line; const spread = rich?.small ? 15 : 10.5; for (let x = -330; x < 330; x += spread) for (let z = -290; z < 400; z += spread) { const [px, pz] = [x + (luckAt(x, z) - .5) * spread * .9, z + (luckAt(z, x) - .5) * spread * .9]; if (inRing(hub, px, pz) || (Math.abs(px) < 160 && pz > 90 && pz < 252) || wet(px, pz, 3)) continue; const far = gap(hub, px, pz); if (luckAt(px, pz, 3) < Math.min(.8, far / 190) || !spare(px, pz, 1.4)) continue; const luck = luckAt(px, pz); grow(luck < .45 ? 'pine' : luck < .85 ? 'broad' : 'willow', px, pz, .85 + luck * .45); }

    return { box: [-330, -290, 330, 400], bare: [...PLAN.courts.map(([x0, z0, x1, z1]): Point[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]), ...paths.map(({ line, wide }) => ribbon(line, wide))], rivers: [], wild: [], cottages: [], fields: [], tidy: true, bridges: PLAN.bridges, keep: () => true };
  });
  const inside = (x: number, z: number) => Math.abs(x) < 262 && z > -222 && z < 350; const lift = (x: number, z: number, y: number) => Math.max(y, heapAt(x, z));
  return { ...world, inside, height: (x, z) => lift(x, z, world.height(x, z)), ground: (x, z, feet) => lift(x, z, world.ground(x, z, feet)), dispose: () => { own.forEach((item) => item.dispose()); world.dispose(); } };
}
