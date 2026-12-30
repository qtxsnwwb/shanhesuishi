/** 城外的郊野：出城的路、门外草市、村舍、田地、树林、水塘。各城按水土和史料各有各的样子（北方旱田，江南水田）。
 *  分两步：搭城墙以前先「规划」（路往哪走，塘挖在哪，好让别处都绕开），城里都盖好以后再把东西摆上。
 *  零件由 scripts/walk/blender/props_suburb.py 做。没下载成时只种树、盖老样子的草房，挡路块照样登记。
 *  田和村舍都是示意；有出处的几样写在 special 里，说明文字末尾标着见哪本书。 */
import * as THREE from 'three';
import { walkLook, type City } from './city-model';
import { skyline } from './walk-horizon';
import { place, seeded, type Chunk, type Era, type Paint } from './walk-parts';
import { hasProps, luckAt, pieces, setProp, sitsLow } from './walk-props';
import type { Signed } from './walk-signs';
import { inRing, lineGap, type Blocks, type Run } from './walk-space';
import type { Bridge } from './walk-world';

type Point = [number, number];
type Gate = { at: Point; out: Point; name?: string };
type Road = { name?: string; line: Point[]; /** 路半宽，米：接着城里大街的宽一些。 */ half: number; /** 走不通了：到了水边。 */ shore: boolean };
export type Plan = { roads: Road[]; ponds: Array<{ ring: Point[]; x: number; z: number; r: number }>; /** 按史料补的河：两岸的点。 */ streams: Array<{ name: string; line: Point[]; half: number }>; rings: Point[][]; bridges: Bridge[] };
/** 江南水乡，其余都是北方。 */
const SOUTH = ['建康', '临安']; const isSouth = (city: City) => SOUTH.includes(city.name);
const hash = (word: string) => [...word].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 99991, 7) + 11;
/** 田铺到城外多远；人能走到城外 120 米，再远只是天上看的。 */
const FAR = 330; const NEAR = 122;

/** 城没有外墙或者外墙没有门的，按这几处出城。 */
const EXITS: Record<string, Array<Gate & { from: number; to: number }>> = {
  汉魏洛阳: [{ at: [195, -121], out: [0, -1], name: '北郭', from: 4, to: 5 }, { at: [180, 886], out: [0, 1], name: '永桥南', from: 0, to: 5 }, { at: [884, 300], out: [1, 0], name: '东郭', from: 4, to: 5 }, { at: [-556, 300], out: [-1, 0], name: '西郭', from: 4, to: 5 }],
  建康: [{ at: [5, 800], out: [0, 1], name: '南篱门', from: 0, to: 5 }],
};
/** 按史料补的水。灞水、漳水真的位置要远一些，挪近了，说明里都写明。 */
const STREAMS: Record<string, Array<{ name: string; from: number; to: number; half: number; line: Point[] }>> = {
  汉长安: [{ name: '灞水', from: 1, to: 5, half: 8, line: [[1130, 1900], [1060, 1200], [1010, 900], [1022, 620], [1004, 400], [1016, 150], [990, -140], [1010, -700]] }],
  隋唐长安: [{ name: '灞水', from: 0, to: 3, half: 8, line: [[1580, 1900], [1560, 1250], [1500, 900], [1484, 480], [1470, 240], [1480, -60], [1450, -400], [1470, -900]] }],
  邺城: [{ name: '漳水', from: 0, to: 0, half: 11, line: [[-900, 330], [-420, 200], [-236, 140], [-128, 78], [-62, -28], [60, -72], [200, -78], [420, -66], [660, -44], [1300, 40]] }, /* 后赵在城北修了华林苑，河从园子和城墙中间过 */ { name: '漳水', from: 1, to: 1, half: 8, line: [[-900, 330], [-420, 200], [-236, 140], [-128, 78], [-62, -22], [50, -43], [200, -44], [330, -44], [440, -56], [660, -44], [1300, 40]] }, { name: '漳水', from: 2, to: 4, half: 11, line: [[-900, 330], [-420, 200], [-236, 140], [-128, 78], [-62, -28], [60, -72], [200, -78], [420, -66], [660, -44], [1300, 40]] }],
  北京: [{ name: '高梁河', from: 1, to: 9, half: 4.5, line: [[-900, 260], [-420, 190], [-230, 150], [-120, 132], [-78, 100], [-62, 40], [-30, -30], [40, -52], [130, -54], [196, -44]] }, { name: '高梁河', from: 0, to: 0, half: 4.5, line: [[-900, 260], [-420, 190], [-230, 150], [-120, 132], [-78, 100], [-56, 56], [-14, 46]] }],
};

/** 顺着几个点画一条圆滑的线。 */
const smooth = (line: Point[], gap = 14): Point[] => { const curve = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); return curve.getSpacedPoints(Math.max(2, Math.round(curve.getLength() / gap))).map(({ x, z }): Point => [x, z]); };
const band = (line: Point[], half: (i: number) => number): Point[] => { const sides: [Point[], Point[]] = [[], []]; line.forEach(([x, z], i) => { const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; const [nx, nz] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; const h = half(i); sides[0].push([x + nx * h, z + nz * h]); sides[1].push([x - nx * h, z - nz * h]); }); return [...sides[0], ...sides[1].reverse()]; };

type Lie = { box: [x: number, z: number, w: number, d: number]; doors: Array<{ run: Run; at: Point; name?: string }>; /** 城里的几圈。 */ rings: Point[][]; /** 别的墙、坊、要让开的点。 */ walls: Point[][]; keep: Array<[x: number, z: number, r: number]>; crossings: Point[]; start: Point; axis: Point[] | null; lane: number; busy: (x: number, z: number, w: number, d: number) => boolean; wet: (x: number, z: number, pad: number) => boolean };
/** 规划：先定路和水。 */
export function planSuburb(city: City, step: number, { box: [bx, bz, bw, bd], doors, rings, walls, keep, crossings, start, axis, lane, busy, wet }: Lie): Plan {
  const random = seeded(hash(city.name)); const out = (x: number, z: number, pad: number) => x < bx - pad || x > bx + bw + pad || z < bz - pad || z > bz + bd + pad;
  const within = (x: number, z: number) => rings.some((ring) => inRing(ring, x, z)); const plan: Plan = { roads: [], ponds: [], streams: [], rings: [], bridges: [] };
  (STREAMS[city.name] ?? []).filter((one) => one.from <= step && step <= one.to).forEach(({ name, half, line }) => { const bend = smooth(line); plan.streams.push({ name, line: bend, half }); plan.rings.push(band(bend, (i) => half + Math.sin(i * .9) * half * .10 + Math.sin(i * .37) * half * .12)); });
  const mine = (x: number, z: number, pad: number) => plan.streams.some(({ line, half }) => lineGap(line, x, z) < half * 1.2 + pad); const soaked = (x: number, z: number, pad: number) => wet(x, z, pad) || mine(x, z, pad);
  const gates: Gate[] = [...doors.flatMap(({ run, at, name }): Gate[] => { const l = Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1]); const [nx, nz] = [-(run.b[1] - run.a[1]) / l, (run.b[0] - run.a[0]) / l]; const free = [1, -1].filter((s) => !within(at[0] + nx * s * 14, at[1] + nz * s * 14) && !within(at[0] + nx * s * 45, at[1] + nz * s * 45)); return free.length === 1 ? [{ at, out: [nx * free[0], nz * free[0]], name }] : []; }), ...(EXITS[city.name] ?? []).filter((one) => one.from <= step && step <= one.to)];
  gates.forEach(({ at, out: [ox, oz], name }) => {
    if (plan.roads.some((road) => road.line.some(([x, z]) => Math.hypot(x - at[0], z - at[1]) < 14))) return;
    const straight = Boolean(axis && lineGap(axis, ...at) < 12); const base = Math.atan2(ox, oz); const phase = random() * 6; let way = base; let [x, z] = [at[0] + ox * 5, at[1] + oz * 5]; const line: Point[] = [[x, z]]; let shore = false;
    for (let s = 5; s < 900; s += 8) {
      if (s > 46 && !straight) way = base + .34 * Math.sin(phase + s / 95) - .34 * Math.sin(phase + 46 / 95) * Math.max(0, 1 - (s - 46) / 80);
      const next = (turn: number, far = 8): Point => [x + Math.sin(way + turn) * far, z + Math.cos(way + turn) * far]; let [nx, nz] = next(0);
      if (out(nx, nz, FAR + 40)) break;
      if (soaked(nx, nz, 2.5)) { // 到水边：窄的架桥，宽的是渡口
        let [from, to] = [0, 9]; while (from < 8 && !soaked(...next(0, from), 0)) from += .5; while (to < 60 && soaked(...next(0, to), 2.5)) to += 1; const wide = to - 2.5 - from; const mid = next(0, (from + to - 2.5) / 2); const known = crossings.some(([cx, cz]) => Math.hypot(cx - mid[0], cz - mid[1]) < 30) || (straight && s < 400);
        if (to >= 60 || (!known && wide > 30) || (city.name === '邺城' && step === 0 && mine(...mid, 0))) { shore = true; line.push([x, z]); break; }
        if (!known && !plan.bridges.some((one) => Math.hypot(one.x - mid[0], one.z - mid[1]) < 26)) { const length = wide + 8; plan.bridges.push({ x: mid[0], z: mid[1], turn: way - Math.PI / 2, length, wide: 7, rise: Math.min(2.6, .5 + length * .055), ...(mine(...mid, 0) ? { name: { 灞水: '灞桥', 漳水: '紫陌桥', 高梁河: '高梁桥' }[plan.streams[0].name] } : {}) }); }
        const over = next(0, to + 6); if (soaked(...over, 1)) { shore = true; break; } line.push(next(0, Math.max(0, from - 5)), over); [x, z] = over; s += to; continue;
      }
      if (within(nx, nz)) { if (s < 60) line.length = 0; break; }
      if (s > 26 && !straight && (busy(nx, nz, 8, 8) || walls.some((ring) => lineGap(ring, nx, nz) < 5))) { const other = [.35, -.35, .7, -.7, 1.1, -1.1].find((turn) => { const [a, b] = next(turn, 14); return !busy(a, b, 8, 8) && !soaked(a, b, 2.5) && !within(a, b); }); if (other === undefined) break; [nx, nz] = next(other); }
      [x, z] = [nx, nz]; line.push([x, z]);
    }
    if (line.length > 3) plan.roads.push({ name, line, shore, half: straight ? Math.max(9, lane) : 3.6 });
  });
  // 起点不在哪条路上：顺着头一眼的方向补一条土路，前后各走到有东西挡着为止，不让人一进来就站在草里。
  if (!within(...start) && !(axis && lineGap(axis, ...start) < lane) && !plan.roads.some(({ line, half }) => lineGap(line, ...start) < half - 1)) {
    const look = walkLook(city, step); const [sx, sz] = [Math.sin(look), Math.cos(look)]; const reach = (way: number, most: number): Point[] => { const line: Point[] = []; for (let s = 8; s <= most; s += 8) { const [x, z] = [start[0] + sx * s * way, start[1] + sz * s * way]; if (soaked(x, z, 5) || within(x, z) || busy(x, z, 9, 9) || walls.some((ring) => lineGap(ring, x, z) < 5)) break; line.push([x, z]); } return line; };
    const line = [...reach(-1, 60).reverse(), start, ...reach(1, 160)]; if (line.length > 3) plan.roads.push({ line, shore: false, half: 3.6 });
  }
  const lanes = plan.roads.map(({ line }) => line); const want = isSouth(city) ? 15 : 7;
  for (let k = 0; k < 420 && plan.ponds.length < want; k += 1) {
    const [x, z] = [bx - 100 + random() * (bw + 200), bz - 100 + random() * (bd + 200)]; const r = 9 + random() * (isSouth(city) ? 13 : 8); const room = r * 1.35;
    if (within(x, z) || rings.some((ring) => lineGap(ring, x, z, true) < room + 16) || Math.hypot(x - start[0], z - start[1]) < room + 30 || soaked(x, z, room + 9) || busy(x, z, room * 2 + 8, room * 2 + 8) || lanes.some((line) => lineGap(line, x, z) < room + 9) || walls.some((ring) => lineGap(ring, x, z) < room + 7 || inRing(ring, x, z)) || keep.some(([a, b, c]) => Math.hypot(a - x, b - z) < c + room) || plan.ponds.some((pond) => Math.hypot(pond.x - x, pond.z - z) < 70)) continue;
    const [a, b, long] = [random() * 6, random() * 6, 1 + random() * .3]; const ring = Array.from({ length: 22 }, (_, i): Point => { const q = (i / 22) * Math.PI * 2; const far = r * (1 + .14 * Math.sin(q * 2 + a) + .08 * Math.sin(q * 3 + b)); return [x + Math.cos(q) * far * long, z + Math.sin(q) * far]; }); plan.ponds.push({ ring, x, z, r }); plan.rings.push(ring);
  }
  return plan;
}

/** 一圈水面里外怎么查。补的河一圈几百个点，每查一处都整圈算太慢：先按 z 每 4 米一格，记下哪些边经过，查时只算那一格的边。结果和 inRing 一样。 */
export const ringTest = (ring: Point[]): ((x: number, z: number) => boolean) => {
  let [low, high, west, east] = [Infinity, -Infinity, Infinity, -Infinity]; ring.forEach(([x, z]) => { low = Math.min(low, z); high = Math.max(high, z); west = Math.min(west, x); east = Math.max(east, x); });
  if (ring.length < 60) return (x, z) => x >= west && x <= east && z >= low && z <= high && inRing(ring, x, z);
  const cells: number[][] = Array.from({ length: Math.floor((high - low) / 4) + 1 }, () => []); ring.forEach(([, a], i) => { const b = ring[i ? i - 1 : ring.length - 1][1]; for (let k = Math.floor((Math.min(a, b) - low) / 4); k <= Math.floor((Math.max(a, b) - low) / 4); k += 1) cells[k].push(i); });
  return (x, z) => { if (x < west || x > east || z < low || z > high) return false; let hit = false; for (const i of cells[Math.floor((z - low) / 4)] ?? []) { const [xi, zi] = ring[i]; const [xj, zj] = ring[i ? i - 1 : ring.length - 1]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit; } return hit; };
};

export type SuburbTools = {
  city: City; step: number; era: Era; small: boolean; blocks: Blocks; runs: Run[]; box: [x: number, z: number, w: number, d: number]; plan: Plan; start: Point;
  /** 这一片归哪个网格管，零件往里放：plot 的走远了不画，wide 的一直画着。 */ plot: (x: number, z: number) => Chunk; wide: (x: number, z: number) => Chunk;
  /** 半径 r 之内空着、平的、不在路上也不在水里。 */ spare: (x: number, z: number, r: number) => boolean;
  /** 城墙圈；宫、庙、园、山这些有主的地方；水面；河；城门；大街和它的半宽。 */ rings: Point[][]; zones: Point[][]; waters: Point[][]; rivers: Array<{ line: Point[]; half: number }>; gates: Point[]; axis: Point[] | null; lane: number; nearRiver: (x: number, z: number, r: number) => boolean; inWater: (x: number, z: number) => boolean;
  grow: (x: number, z: number, size: number) => void; cottage: (x: number, z: number, w: number, d: number, turn: number) => void;
  /** 踩秃的地面。 */ bare: (ring: Point[]) => void; /** 贴地铺一片。 */ lay: (geometry: THREE.BufferGeometry, y: number, name: Paint) => void; signs: Signed[]; fronts: Array<[number, number, number]>; box1: THREE.BufferGeometry;
};
type Crop = 'gold' | 'green' | 'veg' | 'fallow' | 'melon' | 'rice';

/** 一亩苗的省面样子。苗叶做上记号（贴图坐标填 1），走到跟前自己缩下去，让位给真苗（walk-trees.ts 的 blade）：一片叶子十几厘米宽，贴着镜头看是一根根大三角。 */
const acreOf = (crop: string) => { const list = pieces(`acre-${crop}`, true); list.forEach(({ paint, shape }) => { if (paint !== 'blade' || shape.userData.soft) return; shape.userData.soft = true; shape.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 2).fill(1), 2)); }); return list; };
/** 种一块地，横平竖直：x、z 是中心，w、d 是宽深。十二米左右一块块拼，被房子占住的那块不种。没有新料子时返回 false，由各处按老样子画。 */
export function sow(plot: (x: number, z: number) => Chunk, [x, z, w, d]: [x: number, z: number, w: number, d: number], crop: 'green' | 'veg', free: (x: number, z: number) => boolean, bare: (ring: Point[]) => void, high = 1): boolean {
  if (!hasProps() || !pieces('hut-n').length) return false; const [nx, nz] = [Math.max(1, Math.round(w / 12)), Math.max(1, Math.round(d / 12))]; const [tw, td] = [w / nx, d / nz];
  for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) {
    const [cx, cz] = [x + (i - (nx - 1) / 2) * tw, z + (k - (nz - 1) / 2) * td]; let hit = 0; for (const a of [-.42, -.2, 0, .2, .42]) for (const b of [-.42, -.2, 0, .2, .42]) hit += Number(!free(cx + a * tw, cz + b * td)); if (hit > 2) continue;
    const [e, f] = [tw / 2 + .7, td / 2 + .7]; bare([[cx - e, cz - f], [cx + e, cz - f], [cx + e, cz + f], [cx - e, cz + f]]);
    acreOf(crop).forEach(({ paint, shape }) => plot(cx, cz).put('tuft', shape, paint, place(cx, .02, cz, 0, tw / 12, high, td / 12)));
    for (const [a, b] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) { const [px, pz] = [cx + (a * tw) / 12, cz + (b * td) / 12]; setProp(plot(px, pz), `crop-${crop}`, place(px, .02, pz, 0, tw / 12, high, td / 12)); }
  }
  return true;
}

export function suburb({ city, step, era, blocks, box: [bx, bz, bw, bd], plan, start, plot, wide, spare, nearRiver, inWater, rings, zones, waters, rivers, gates, axis, lane, grow, cottage, bare, lay, signs, fronts, box1 }: SuburbTools) {
  const random = seeded(hash(city.name) * 7 + 5); const south = isSouth(city); const drawn = hasProps() && pieces('hut-n').length > 0; const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
  /** 离走得到的范围还有多远；负的是走得到。 */
  const off = (x: number, z: number) => Math.max(bx - x, x - bx - bw, bz - z, z - bz - bd) - NEAR;

  // ---- 哪里空着 ---- 四米一格画一张底图：1 城里，2 水、宫观、房子和墙，4 路和已经摆了的东西。先画好，后面只查格子。
  const G = 4; const [gx, gz] = [bx - FAR - 90, bz - FAR - 90]; const [cols, lines] = [Math.ceil((bw + 2 * FAR + 180) / G), Math.ceil((bd + 2 * FAR + 180) / G)]; const grid = new Uint8Array(cols * lines);
  const look = (x: number, z: number) => { const [i, k] = [Math.floor((x - gx) / G), Math.floor((z - gz) / G)]; return i < 0 || k < 0 || i >= cols || k >= lines ? 0 : grid[k * cols + i]; };
  const blot = (x: number, z: number, r: number, mark: number) => { const [i0, i1, k0, k1] = [Math.max(0, Math.floor((x - r - gx) / G)), Math.min(cols - 1, Math.floor((x + r - gx) / G)), Math.max(0, Math.floor((z - r - gz) / G)), Math.min(lines - 1, Math.floor((z + r - gz) / G))]; for (let k = k0; k <= k1; k += 1) for (let i = i0; i <= i1; i += 1) { const [dx, dz] = [Math.max(0, Math.abs(gx + (i + .5) * G - x) - G / 2), Math.max(0, Math.abs(gz + (k + .5) * G - z) - G / 2)]; if (dx * dx + dz * dz <= r * r) grid[k * cols + i] |= mark; } };
  const trail = (line: Point[], r: number, mark: number, closed = false) => line.forEach((a, i) => { const b = line[i + 1] ?? (closed ? line[0] : a); const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const gap = Math.max(3, r * .5); for (let s1 = 0; s1 <= l; s1 += gap) { const [x, z] = [a[0] + ((b[0] - a[0]) * s1) / (l || 1), a[1] + ((b[1] - a[1]) * s1) / (l || 1)]; if (x > gx - r && z > gz - r && x < gx + cols * G + r && z < gz + lines * G + r) blot(x, z, r, mark); } });
  const flood = (ring: Point[], r: number, mark: number) => { for (let k = 0; k < lines; k += 1) { const z = gz + (k + .5) * G; const cuts: number[] = []; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if ((a[1] > z) !== (b[1] > z)) cuts.push(a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])); }); cuts.sort((p, q) => p - q); for (let c = 0; c + 1 < cuts.length; c += 2) for (let i = Math.max(0, Math.round((cuts[c] - gx) / G)); i < Math.min(cols, Math.round((cuts[c + 1] - gx) / G)); i += 1) grid[k * cols + i] |= mark; } trail(ring, r, mark, true); };
  rings.forEach((ring) => flood(ring, 6, 1)); zones.forEach((ring) => flood(ring, 3, 2)); waters.forEach((ring) => flood(ring, 3, 2)); rivers.forEach(({ line, half }) => trail(line, half + 4, 2)); gates.forEach(([x, z]) => blot(x, z, 17, 2)); if (axis) trail(axis, lane + 1, 2);
  blocks.all().forEach((b) => { if ((b.hw < .7 && b.hd < .7) || look(b.x, b.z) & 1) return; const long = Math.max(b.hw, b.hd); if (long < 3) { blot(b.x, b.z, long + 2, 2); return; } const [ux, uz] = b.hw >= b.hd ? [b.cos, -b.sin] : [b.sin, b.cos]; trail([[b.x - ux * long, b.z - uz * long], [b.x + ux * long, b.z + uz * long]], Math.min(b.hw, b.hd) + 2.5, 2); });
  const stamp = (x: number, z: number, r: number) => blot(x, z, r, 4); /** 摊子、碑前头留出看得见的空当，不种树。 */ const view = (x: number, z: number, turn: number, far: number) => { for (let s = 2.5; s <= far; s += 2.5) blot(x + Math.sin(turn) * s, z + Math.cos(turn) * s, 2.6, 8); }; const still = (x: number, z: number) => !(look(x, z) & 3); const open = (x: number, z: number) => !look(x, z);
  const clear = (x: number, z: number, r: number) => { if (look(x, z)) return false; for (let out = Math.min(r, 6); out <= r; out += 5) for (let q = 0; q < 8; q += 1) if (look(x + Math.cos(q * .785) * out, z + Math.sin(q * .785) * out)) return false; return true; };
  stamp(...start, 12);

  // ---- 摆东西 ----
  const at = (x: number, z: number, turn: number, lx: number, lz: number): Point => [x + lx * Math.cos(turn) + lz * Math.sin(turn), z - lx * Math.sin(turn) + lz * Math.cos(turn)];
  /** 摆一件；hold 是挡路的宽、深、高。big 的大件远处也画着。 */
  /** 人走不到的地方（外圈再往外 30 米）只画省面的，也不投影子：记在 tuft 名下就不投。 */ const stand = (chunk: Chunk, name: string, x: number, z: number, at: ReturnType<typeof place>, tint?: number) => { const rough = off(x, z) > 30 ? pieces(name, true) : []; if (!rough.length) setProp(chunk, name, at, { tint }); else rough.forEach(({ paint, shape }) => chunk.put('tuft', shape, paint, at, paint === 'cloth' ? tint : undefined)); };
  const put = (name: string, x: number, z: number, turn = 0, size = 1, hold?: [number, number, number], big = false, tint?: number) => { if (drawn) stand(big ? wide(x, z) : plot(x, z), name, x, z, place(x, 0, z, turn, size, size, size), tint); if (hold && off(x, z) < 0) blocks.add(x, z, hold[0], hold[1], hold[2], turn); };
  const wall = (x: number, z: number, turn: number, lx: number, lz: number, w: number, d: number, h: number) => { if (off(x, z) < 0) blocks.add(...at(x, z, turn, lx, lz), w, d, h, turn); };
  const patch = Math.floor(luckAt(bw, bd) * 3); /* broad3 的省面版顶上有一片叶子悬着，不用它 */ const broad = (x: number, z: number) => `broad${1 + (patch + Math.floor(luckAt(Math.floor(x / 420) + .3, Math.floor(z / 420) + .7) * 2)) % 2}`;
  /** 进城头一眼朝北看，这一条不种树，城门才露得出来。 */
  const inSight = (x: number, z: number) => { const ahead = start[1] - z; return ahead > -9 && ahead < 60 && Math.abs(x - start[0]) < 7 + Math.max(0, ahead) * .1; };
  const wood = (name: string, x: number, z: number, size: number, hold = .5) => { if (inSight(x, z)) return; if (off(x, z) < 0 && !blocks.free(x, z, 1)) return; if (!drawn) { if (off(x, z) < 0 && random() < .5) grow(x, z, size * .8); return; } stand(wide(x, z), name, x, z, place(x, 0, z, random() * 6, size, size * (.92 + random() * .18), size)); if (off(x, z) < 0) blocks.add(x, z, hold, hold, 4); };
  /** 地面的颜色：好几片并成一张画。 */
  const sheets = new Map<Paint, { position: number[]; uv: number[]; index: number[] }>();
  const sheet = (name: Paint, corners: Point[], y: number, uv?: Point[]) => { if (!sheets.has(name)) sheets.set(name, { position: [], uv: [], index: [] }); const s = sheets.get(name)!; const n = s.position.length / 3; corners.forEach(([x, z], i) => { s.position.push(x, y, z); s.uv.push(...(uv ? uv[i] : [x / 22, -z / 22])); }); const [a, b, c] = corners; const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0; for (let i = 1; i < corners.length - 1; i += 1) s.index.push(...(up ? [n, n + i, n + i + 1] : [n, n + i + 1, n + i])); };
  const quad = (x: number, z: number, w: number, d: number, turn: number): Point[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => at(x, z, turn, (p * w) / 2, (q * d) / 2));
  const yard = (x: number, z: number, w: number, d: number, turn: number) => { const ring = quad(x, z, w, d, turn); if (off(x, z) < 0) bare(ring); else sheet('ground', ring, .002); };
  const tell = (name: string, kind: string, text: string, x: number, z: number, turn: number, reach = 9, high = 4) => { signs.push({ name, kind, text, x, z, turn, sight: true, reach, high }); };

  // ---- 路 ---- 两道车辙，路边一溜树。
  const pace = (road: Road) => { const along = [0]; for (let i = 1; i < road.line.length; i += 1) along.push(along[i - 1] + Math.hypot(road.line[i][0] - road.line[i - 1][0], road.line[i][1] - road.line[i - 1][1])); return { total: along[along.length - 1], spot: (s: number) => { let i = 1; while (i < along.length - 1 && along[i] < s) i += 1; const [p, q] = [road.line[i - 1], road.line[i]]; const l = along[i] - along[i - 1] || 1; const t = (s - along[i - 1]) / l; return { x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l }; } }; };
  const roads = plan.roads.map((road) => ({ road, ...pace(road) }));
  roads.forEach(({ road, total, spot }) => {
    let last: [Point, Point, Point, Point] | null = null;
    for (let s = 0; s <= total; s += 6) {
      const { x, z, dx, dz } = spot(s); const w = road.half - Math.min(1, s / 200) + .35 * Math.sin(s * .21 + road.line[0][0]); const edge = (l: number): Point => [x - dz * l, z + dx * l]; const now: [Point, Point, Point, Point] = [edge(-w), edge(w), edge(-1.25), edge(1.25)]; stamp(x, z, road.half + .5);
      if (last && !inWater(x, z) && !nearRiver(x, z, .5)) { const ring: Point[] = [last[0], last[1], now[1], now[0]]; sheet('ground', ring, .006); bare(ring); if (!plan.bridges.some((one) => Math.hypot(one.x - x, one.z - z) < one.length / 2 + 3)) sheet('track', [last[2], last[3], now[3], now[2]], .021, [[0, (s - 6) / 11], [1, (s - 6) / 11], [1, s / 11], [0, s / 11]]); }
      last = now;
    }
  });
  /** 路边一处：l 是离路中间多远（正负是两边），返回位置和朝着路的方向。 */
  const beside = (one: (typeof roads)[number], s: number, l: number) => { const { x, z, dx, dz } = one.spot(s); const f = Math.sign(l) || 1; return { x: x - dz * l, z: z + dx * l, turn: Math.atan2(dz * f, -dx * f), dx, dz }; };
  const find = (one: (typeof roads)[number], from: number, to: number, l: number, r: number) => { for (let s = from; s <= Math.min(to, one.total - 2); s += 3) for (const f of [1, -1]) { const p = beside(one, s, (l + one.road.half - 3.6) * f); if (clear(p.x, p.z, r) && spare(p.x, p.z, r * .8)) return p; } return null; };
  const roadOf = (...names: string[]) => { for (const name of names) { const hit = roads.find(({ road }) => road.name === name); if (hit) return hit; } return undefined; };

  // ---- 零碎 ----
  const cart = (name: 'wagon' | 'barrow', x: number, z: number, turn: number, load = true) => { const [m, home] = [place(x, 0, z, turn), plot(x, z)]; if (drawn) { setProp(home, name, m); if (load) setProp(home, `${name}-load`, m); (name === 'wagon' ? [[.66, .78, -.12], [-.66, .78, -.12]] : [[0, .46, .12]]).forEach(([a, b, c]) => setProp(home, `${name}-wheel`, new THREE.Matrix4().multiplyMatrices(m, place(a, b, c)))); } wall(x, z, turn, 0, 0, 1.8, 3.2, 1.4); };
  const shed = (x: number, z: number, turn: number) => { const low = sitsLow(era) && pieces('shed-low').length > 0; /* 唐以前席地坐，摆的是矮案 */ const [tw, td, th] = low ? [1.3, .6, .3] : [1.4, 1.5, .75]; put(low ? 'shed-low' : 'shed', x, z, turn, 1, undefined, true); wall(x, z, turn, 0, -1.8, 5.2, .2, 2.4); wall(x, z, turn, -1.35, .55, tw, td, th); wall(x, z, turn, 1, .55, tw, td, th); wall(x, z, turn, 1.95, -1, 1.1, 1, .8); fronts.push([x + Math.sin(turn) * 1.8, z + Math.cos(turn) * 1.8, turn]); yard(x, z, 8, 7, turn); stamp(x, z, 4); view(x, z, turn, 7); };
  const awning = (x: number, z: number, turn: number) => { put('awning', x, z, turn); wall(x, z, turn, 0, 0, 2.5, 1.8, .6); fronts.push([x + Math.sin(turn), z + Math.cos(turn), turn]); yard(x, z, 5, 4.4, turn); stamp(x, z, 2.5); view(x, z, turn, 5); };
  const hut = (x: number, z: number, turn: number, wideOne: boolean) => {
    const name = `hut-${south ? 's' : 'n'}${wideOne ? '' : 'b'}`; const [w, d] = south ? (wideOne ? [7.6, 5.2] : [5.6, 4.6]) : wideOne ? [8.4, 4.8] : [5.6, 4]; stamp(x, z, 5.5); yard(x, z, w + 5, d + 6, turn);
    if (!drawn) { if (off(x, z) < 0) cottage(x, z, w, d, turn); return; } put(name, x, z, turn, 1, undefined, true); wall(x, z, turn, 0, south ? .5 : 0, w, d, 3.6);
  };
  const row = (name: string, x: number, z: number, turn: number, n: number, gap = -1) => { for (let i = 0; i < n; i += 1) { if (i === gap) continue; const [px, pz] = at(x, z, turn, (i - (n - 1) / 2) * 3, 0); if (look(px, pz) & 4 && gap < 0) continue; if (off(px, pz) < 0 && !blocks.free(px, pz, .6)) continue; put(name, px, pz, turn, 1, [3, .2, 1.1]); } };

  // ---- 村 ---- 三五户人家，门前菜地、篱笆、草垛、井，村口一座土地庙（唐以前是祭土神的小坛）。
  const village = (cx: number, cz: number, turn: number, n: number) => {
    const near = off(cx, cz) < 0; const homes: Point[] = []; const spots: Point[] = [[-9, -9], [8, -11], [-11, 9], [10, 7], [-26, -4], [25, -5], [-1, 22]];
    for (const [lx, lz] of spots) { if (homes.length >= n) break; const [x, z] = at(cx, cz, turn, lx + random() * 3 - 1.5, lz + random() * 3 - 1.5); if (!clear(x, z, 7) || (near && !spare(x, z, 5))) continue; hut(x, z, turn + (random() - .5) * (south ? .5 : .16), random() < .55); homes.push([x, z]); }
    if (!homes.length) return false;
    homes.forEach(([x, z], i) => {
      const side = i % 2 ? 1 : -1; const tree1 = at(x, z, turn, side * 7.5, -2); if (clear(...tree1, 1)) wood(south ? (random() < .5 ? `bamboo${1 + i % 2}` : 'mulberry1') : broad(...tree1), ...tree1, south ? 1 : .72 + random() * .2, south ? 1.3 : .5); if (!near) return;
      const [px, pz] = at(x, z, turn, 0, 6.6); row(south ? 'fence-bamboo' : 'fence', px, pz, turn, 4, 1 + i % 2);
      const [hx, hz] = at(x, z, turn, -side * 6.8, 1.2); if (spare(hx, hz, 1.4)) { if (south) { put('net', hx, hz, turn + 1.5, .9, [3, .8, 1.6]); } else put('haystack', hx, hz, random() * 6, .9, [2, 2, 1.7]); stamp(hx, hz, 1.5); }
      [['firewood', -side * 3, 4.2], ['hen', 1.5, 5], ['cock', 2.6, 5.4], ['hen', 3.1, 4.6]].forEach(([name, a, b], q) => { const p = at(x, z, turn, a as number, b as number); if ((i + q) % 3 < 2 && blocks.free(...p, .5)) put(name as string, ...p, random() * 6); });
    });
    if (!near) return true; stamp(cx, cz, 5);
    if (spare(cx, cz, 2.5)) { put('sweep', cx, cz, turn, 1, [1.3, 1.3, .6]); wall(cx, cz, turn, 0, -2, .4, .4, 2.6); put('pail', cx + 1.1, cz + .5); yard(cx, cz, 9, 9, turn); }
    const extra: Array<[string, number, number, [number, number, number]]> = [['roller', 5, -1, [2.4, 2.4, 1]], ['hitch', -6, 1, [3.4, 1.2, 1]], [era === 'han' || era === 'jin' ? 'altar' : 'shrine', 15, 17, [2.4, 2.4, 1.4]]];
    extra.forEach(([name, a, b, hold]) => { const p = at(cx, cz, turn, a, b); if (spare(...p, 1.8)) { put(name, ...p, turn, 1, hold); stamp(...p, 2); } }); const ox = at(cx, cz, turn, -6, 2.6); if (blocks.free(...ox, 1.2)) put('ox', ...ox, turn + Math.PI, 1, [.8, 2, 1.3]); const dog = at(cx, cz, turn, 2, 5); if (blocks.free(...dog, .5)) put('dog', ...dog, random() * 6);
    return true;
  };

  // ---- 田 ---- 十二米见方一块块拼：近处一垄一垄的苗，远处一大片；再走近长出真苗来。
  const lean = city.axis ? Math.atan2(city.axis.points[1][0] - city.axis.points[0][0], city.axis.points[1][1] - city.axis.points[0][1]) : 0; const tilt = (Math.abs(lean) < .8 ? lean : 0) + (south ? .13 : 0);
  const [tc, ts] = [Math.cos(tilt), Math.sin(tilt)];
  const acre = (chunk: Chunk, crop: Crop, x: number, z: number, wide1: number, deep: number, high: number, y: number) => { if (!drawn) return; acreOf(crop).forEach(({ paint, shape }) => chunk.put('tuft', shape, paint, place(x, y, z, tilt, wide1 / 12, high, deep / 12))); };
  /** 一块田：cx、cz 是中心，nx、nz 是几块拼成。 */
  const field = (cx: number, cz: number, nx: number, nz: number, crop: Crop) => {
    const [w, d] = [nx * 12 - 1.6, nz * 12 - 1.6]; const [tw, td] = [w / nx, d / nz]; const good: Point[] = [];
    for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) { const [lx, lz] = [(i - (nx - 1) / 2) * tw, (k - (nz - 1) / 2) * td]; if ([[0, 0], [5, 5], [-5, 5], [5, -5], [-5, -5]].every(([a, b]) => { return open(cx + (lx + a) * tc + (lz + b) * ts, cz - (lx + a) * ts + (lz + b) * tc); })) good.push([lx, lz]); }
    if (!good.length) return; const full = good.length === nx * nz; const close = off(cx, cz) < 30;
    const pads: Array<[number, number, number, number]> = full ? [[0, 0, w, d]] : good.map(([lx, lz]) => [lx, lz, tw + .05, td + .05]);
    pads.forEach(([lx, lz, pw, pd]) => { const p = at(cx, cz, tilt, lx, lz); const ring = quad(...p, pw, pd, tilt); sheet('ground', ring, .003); if (close) bare(ring); if (crop === 'rice') { sheet('water', quad(...p, pw - .5, pd - .5, tilt), .05); if (drawn) for (const [a, b, l, deep] of [[0, pd / 2, pw, .7], [0, -pd / 2, pw, .7], [pw / 2, 0, .7, pd], [-pw / 2, 0, .7, pd]]) wide(...p).put('tuft', box1, 'earth', place(...((q: Point): [number, number, number] => [q[0], -.05, q[1]])(at(p[0], p[1], tilt, a, b)), tilt, l, .32, deep)); } if (!(close && crop === 'rice')) acre(wide(...p), crop, ...p, pw, pd, full ? (crop === 'rice' ? .8 : .5) : 1, crop === 'rice' ? .04 : .03); });
    if (!close) return;
    good.forEach(([lx, lz]) => { const p = at(cx, cz, tilt, lx, lz); if (full || crop === 'rice') acre(plot(...p), crop, ...p, tw, td, 1, .03); if (crop !== 'fallow' && drawn) for (const [a, b] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) { const q = at(p[0], p[1], tilt, a * (tw / 12), b * (td / 12)); setProp(plot(...q), `crop-${crop}`, place(q[0], .02, q[1], tilt, tw / 12, 1, td / 12)); } });
    if (good.length > 5 && random() < .3 && off(cx, cz) < 0) { const p = at(cx, cz, tilt, ...pick(good)); put('scarecrow', ...p, random() * 6); }
  };
  const crops: Array<[Crop, number]> = south ? [['rice', .56], ['gold', .16], ['veg', .16], ['green', .12]] : [['gold', .36], ['green', .34], ['veg', .13], ['fallow', .17]];
  const cropAt = () => { let roll = random(); for (const [crop, share] of crops) { roll -= share; if (roll < 0) return crop; } return crops[0][0]; };

  const special = specials({ city, step, south, roads, roadOf, beside, find, clear, spare, put, wall, wood, village, yard, stamp, tell, field, tilt, shed, awning, cart, at, broad, nearRiver, inWater, plan, blocks, drawn, plot, wide, row, random, box1, start0: start, view });
  special();

  // ---- 门外草市 ---- 汉代的路边还少见驴和独轮车，拴的是牛马，运货用牛车、挑担。
  const han = era === 'han';
  roads.forEach((one) => {
    const list = ['shed', 'awning', 'hitch', 'awning', 'cart', 'shed', 'awning', 'barrow', 'awning']; let n = Math.floor(random() * 2); const first = one.road.name && Math.hypot(one.spot(0).x - start[0], one.spot(0).z - start[1]) < 90 ? 13 : 6; const more = one.road.half - 3.6;
    for (let s = 17, k = 0; s < Math.min(first > 6 ? 110 : 66, one.total - 6) && k < first; s += 4.5) for (const f of [1, -1]) {
      const what = list[n % list.length]; const wideOne = what === 'shed'; const p = beside(one, s, f * (more + (wideOne ? 11.2 : 9.4))); if (k >= first || !clear(p.x, p.z, wideOne ? 3.5 : 2) || !spare(p.x, p.z, wideOne ? 3.4 : 2)) continue; n += 1; k += 1;
      if (what === 'shed') { shed(p.x, p.z, p.turn); const flag = beside(one, s + 4, f * (more + 7.2)); if (blocks.free(flag.x, flag.z, .8)) put('wine-flag', flag.x, flag.z, p.turn, 1, [.2, .2, 4]); }
      else if (what === 'awning') awning(p.x, p.z, p.turn);
      else if (what === 'hitch') { put('hitch', p.x, p.z, p.turn + Math.PI, 1, [3.4, 1.3, 1]); stamp(p.x, p.z, 3); [-.8, .7].forEach((a, i) => { const q = at(p.x, p.z, p.turn, a, 1.7); if (blocks.free(...q, .8)) { const beast = han ? (i ? 'horse' : 'ox') : 'donkey'; put(beast, ...q, p.turn + Math.PI + (i - .5) * .3, 1, han ? [.8, 2, 1.4] : [.6, 1.8, 1.3]); if (i) put(han ? 'horse-saddle' : 'donkey-pack', ...q, p.turn + Math.PI + (i - .5) * .3); } }); yard(p.x, p.z, 6, 6, p.turn); }
      else if (what === 'barrow' && han) { put('carry-pole', p.x, p.z, p.turn, 1, [1.7, .6, .45]); stamp(p.x, p.z, 2.5); }
      else { const long = p.turn + Math.PI / 2 + .1; cart(what === 'cart' ? 'wagon' : 'barrow', p.x, p.z, long); stamp(p.x, p.z, 2.5); if (what === 'cart') { const q = at(p.x, p.z, long, 0, 4); if (blocks.free(...q, 1.1)) { put('ox', ...q, long + .2, 1, [.8, 2, 1.3]); stamp(...q, 2); } } }
    }
  });
  // 路亭、路边树、村。
  roads.forEach((one, i) => {
    const more = one.road.half - 3.6; const rest = find(one, 84, 130, 11.5, 3.6); if (rest) { put('pavilion', rest.x, rest.z, rest.turn, 1, undefined, true); if (off(rest.x, rest.z) < 0) for (const [a, b] of [[-1.6, 1.6], [1.6, 1.6], [-1.6, -1.6], [1.6, -1.6]]) wall(rest.x, rest.z, rest.turn, a, b, .3, .3, 3); for (const [a, b, w, d] of [[0, -1.6, 3, .4], [1.6, 0, .4, 3], [-1.6, 0, .4, 3]]) wall(rest.x, rest.z, rest.turn, a, b, w, d, .8); stamp(rest.x, rest.z, 5); yard(rest.x, rest.z, 7, 7, rest.turn); }
    let homes = 0; for (let s = 78; s < Math.min(220, one.total) && homes < 2; s += 14) for (const f of [i % 2 ? 1 : -1, i % 2 ? -1 : 1]) { const p = beside(one, s, f * (more + 34)); if (homes < 2 && clear(p.x, p.z, 12) && village(p.x, p.z, south ? p.turn + (random() - .5) * .6 : tilt, 4 + Math.floor(random() * 3))) { homes += 1; stamp(p.x, p.z, 14); } }
    for (let s = 20; s < one.total; s += off(one.spot(s).x, one.spot(s).z) < 0 ? 10.5 : 21) for (const f of [1, -1]) { const p = beside(one, s, f * (more + 6.6 + random())); if (random() < .2 || !still(p.x, p.z) || look(p.x, p.z) & 8 || !blocks.free(p.x, p.z, 1.4)) continue; wood(south || luckAt(i, 3) < .5 ? 'willow1' : broad(p.x, p.z), p.x, p.z, .72 + random() * .25); }
  });
  // 水塘：岸边柳树、芦苇，塘里荷叶、鸭子；江南的塘边架着水车。
  plan.ponds.forEach(({ ring, x, z, r }, i) => {
    ring.forEach(([px, pz], q) => { const out = (far: number): Point => [px + ((px - x) / r) * far, pz + ((pz - z) / r) * far]; if (drawn && (q * 7 + i) % 5 < 2) put('reeds', ...out(-.4), random() * 6, .62 + random() * .2); if (q % 5 === i % 5) { const p = out(4); if (blocks.free(...p, 1)) wood('willow1', ...p, .8 + random() * .2); } });
    if (drawn) for (let q = 0; q < (south ? 9 : 5); q += 1) { const [a, far] = [random() * 2.2 + i, r * (.3 + random() * .38)]; put(city.name === '北京' && step === 5 ? 'lotus-leaf' : 'lotus', x + Math.cos(a) * far, z + Math.sin(a) * far, random() * 6, 1 + random() * .3); } if (drawn) for (let q = 0; q < 3; q += 1) setProp(plot(x, z), 'duck', place(x - 2 + q * 1.3, .02, z - r * .3 + (q % 2), 1 + q * .4));
    if (south && i % 2 === 0) { const [px, pz] = ring[(i * 5 + 3) % 22]; const a = Math.atan2(x - px, z - pz); const p: Point = [px - Math.sin(a) * 1.6, pz - Math.cos(a) * 1.6]; if (blocks.free(...p, 1.5)) { put('pump', ...p, a, 1, [2.6, 2, 2]); stamp(...p, 3); } }
    stamp(x, z, r * 1.3 + 5);
  });

  // ---- 其余的地方铺满 ----
  const [mx, mz] = [bx + bw / 2, bz + bd / 2]; const span = Math.hypot(bw, bd) / 2 + FAR; const n = Math.ceil(span / 80);
  for (let i = -n; i < n; i += 1) for (let k = -n; k < n; k += 1) {
    const [x, z] = at(mx, mz, tilt, (i + .5) * 80, (k + .5) * 80); const far = off(x, z); if (far > FAR - NEAR + 20) continue; const inner = [[0, 0], [30, 30], [-30, 30], [30, -30], [-30, -30]].every(([a, b]) => look(x + a, z + b) & 1); if (inner) continue;
    const roll = random(); const thin = Math.max(0, (far - 60) / (FAR - NEAR)); if (roll < thin * .7) { if (far > 0 && random() < .5) for (let q = 0; q < 4; q += 1) { const p: Point = [x + random() * 60 - 30, z + random() * 60 - 30]; if (clear(...p, 2)) wood('mulberry1', ...p, 1.5 + random() * .8); } continue; }
    const kind = random();
    if (kind < .07 && clear(x, z, 10) && village(x, z, tilt + (south ? random() - .5 : 0), 3 + Math.floor(random() * 3))) continue;
    if (kind < .2) { // 桑园、果木林、竹林
      const name = south && random() < .4 ? 'bamboo' : 'mulberry'; for (let a = -2; a <= 2; a += 1) for (let b = -2; b <= 2; b += 1) { const p = at(x, z, tilt, a * 14 + random() * 3, b * 14 + random() * 3); if (random() < .85 && clear(...p, 2)) wood(`${name}${1 + (a + 2) % 2}`, ...p, name === 'bamboo' ? 1.1 + random() * .4 : 1.15 + random() * .35, name === 'bamboo' ? 1.6 : .5); } continue;
    }
    if (kind < .235) { // 坟地
      for (let q = 0; q < 6; q += 1) { const p = at(x, z, tilt, (q % 3) * 13 - 13 + random() * 4, Math.floor(q / 3) * 15 - 8 + random() * 4); if (clear(...p, 4) && (far > 0 || spare(...p, 2.6))) { put('mound', ...p, random() * 6, .8 + random() * .5, [3, 3, 1.2], true); const s = at(...p, tilt, 0, 3.4); if (random() < .2 && steles(city.name, step)) put('stele', ...s, tilt, 1, [.9, .5, 1.6]); stamp(...p, 4); } } for (let q = 0; q < 4; q += 1) { const p = at(x, z, tilt, random() * 50 - 25, random() * 50 - 25); if (clear(...p, 2)) wood('cypress1', ...p, .8); } continue;
    }
    if (kind < .27) { for (let q = 0; q < 4; q += 1) { const p = at(x, z, tilt, random() * 46 - 23, random() * 46 - 23); if (far < 0 && clear(...p, 3) && spare(...p, 1.5)) put(q ? 'ox' : 'haystack', ...p, random() * 6, 1, q ? [.8, 2, 1.3] : [2.2, 2.2, 1.7]); } continue; } // 放牛的草地
    // 田：一格八十米，切成两到四块。
    const cut = pick([[3, 3], [2, 4], [4, 2]]); let left = -36; cut.forEach((nx) => { const rows = pick([[6], [3, 3], [2, 4], [4, 2]]); let top = -36; rows.forEach((nz) => { const p = at(x, z, tilt, left + nx * 6, top + nz * 6); field(...p, nx, nz, cropAt()); top += nz * 12; }); left += nx * 12; });
    if (random() < .5) for (let b = -30; b < 34; b += 13) { const p = at(x, z, tilt, 38.6, b); if (random() < .8 && open(...p)) wood(south ? 'mulberry1' : 'mulberry2', ...p, 1.1 + random() * .4); }
  }
  // 地头、路边再添些树：三五棵一丛，长在两块地的埂上，不占田。用按位置定的数，不打乱前头的随机数。疏密是示意。
  if (drawn) {
    const plant = (name: string, x: number, z: number, size: number) => { if (!open(x, z) || inSight(x, z) || (off(x, z) < 0 && !blocks.free(x, z, 1.4))) return; stand(wide(x, z), name, x, z, place(x, 0, z, luckAt(x, z, 5) * 6, size, size * (.92 + luckAt(x, z, 6) * .18), size)); if (off(x, z) < 0) blocks.add(x, z, .5, .5, 4); };
    for (let i = -n; i < n; i += 1) for (let k = -n; k < n; k += 1) {
      const [x, z] = at(mx, mz, tilt, (i + 1) * 80, (k + 1) * 80); if (off(x, z) > FAR - NEAR) continue; const luck = luckAt(i * 1.7 + .3, k * 2.3 + .9, 3); if (luck > .8) continue; const near = broad(x, z); const many = 4 + Math.floor(luckAt(i + .4, k + .2, 5) * 5);
      for (let q = 0; q < many; q += 1) { const s1 = (q - many / 2) * 5.6 + luckAt(x + q, z, 7) * 3; const p = at(x, z, tilt, ...(q % 3 === 2 ? [1.2 - luckAt(x, z + q) * 2.4, s1] : [s1, 1.2 - luckAt(x, z + q) * 2.4]) as Point); plant(luck < .12 ? 'willow1' : near, ...p, .78 + luckAt(x + q, z + q, 4) * .5); }
    }
    roads.forEach((one, i) => { for (let s = 25; s < one.total; s += 10.5) for (const f of [1, -1]) { const p = one.spot(s); if (off(p.x, p.z) < 0) continue; const q = beside(one, s, f * (one.road.half - 3.6 + 6.8 + luckAt(s, i, 4))); if (luckAt(s, f + i, 3) < .3 || !still(q.x, q.z)) continue; plant(south || luckAt(i, 3) < .5 ? 'willow1' : broad(q.x, q.z), q.x, q.z, .74 + luckAt(q.x, q.z) * .3); } });
  }
  if (drawn) skyline([bx, bz, bw, bd], [NEAR + 70, FAR + 46], wide, (x, z, r) => !look(x, z) && !nearRiver(x, z, r * .6) && !inWater(x, z) && !roads.some(({ road }) => lineGap(road.line, x, z) < r + 4), hash(city.name));
  sheets.forEach(({ position, uv, index }, name) => { const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); shape.setIndex(index); lay(shape, 0, name); });
}

// ---------- 各城的特色 ----------
/** 坟前立不立碑：西汉还没有这个风气；东汉才兴起来，曹操、晋武帝又先后下令禁过（《宋书·礼志二》），所以汉长安、北魏以前的洛阳、后赵以前的邺城都不立。 */
export const steles = (city: string, step: number) => !(city === '汉长安' || (city === '汉魏洛阳' && step < 4) || (city === '邺城' && step < 2));
/* eslint-disable @typescript-eslint/no-explicit-any */
function specials(t: any): () => void {
  const { city, step, roads, roadOf, beside, find, clear, spare, put, wall, wood, stamp, tell, yard, at, plan, blocks, plot, wide, row, random, box1, drawn, inWater, nearRiver, tilt, shed, view } = t; type Way = (typeof roads)[number]; type Spot = { x: number; z: number; turn: number };
  /** 桥两头种一片柳树。 */
  const willows = (bridge: Bridge, many = 9) => { const way = bridge.turn + Math.PI / 2; for (const f of [1, -1]) for (let i = 0; i < many; i += 1) for (const s of [1, -1]) { const p = at(bridge.x, bridge.z, way, s * (7 + i * 7 + random() * 2), f * (bridge.length / 2 + .5 + random() * 2.5)); if (!inWater(...p) && !nearRiver(...p, 1) && blocks.free(...p, 1.2)) wood('willow1', ...p, .85 + random() * .25); } };
  const bridgeSign = (name: string, title: string, text: string, prefer?: Way) => { const list = plan.bridges.filter((one: Bridge) => one.name === name); if (!list.length) return null; const line = prefer?.road.line; const mine = (line && list.find((one: Bridge) => lineGap(line, one.x, one.z) < 6)) || list[0]; list.forEach((one: Bridge) => { if (one !== mine) one.name = undefined; }); mine.wide = 8; willows(mine); tell(title, '城外', text, mine.x, mine.z, mine.turn + Math.PI / 2, mine.length / 2 + 4, 5); return mine as Bridge; };
  /** 在一条路边找个地方摆一件带说明的东西。 */
  const feature = (one: Way | undefined, from: number, to: number, l: number, r: number, make: (p: Spot) => void, title: string, text: string, reach = 9, high = 4) => { if (!one) return; const p = find(one, from, to, l, r); if (!p) return; make(p); stamp(p.x, p.z, r); view(p.x, p.z, p.turn, l + 1); tell(title, '城外', text, p.x, p.z, p.turn, reach, high); };
  /** 从 (cx, cz) 往外一圈圈找：空地，旁边 8 到 20 米就是水。turn 朝着水，far 是离水多远。 */
  const wetAt = (x: number, z: number) => inWater(x, z) || nearRiver(x, z, 0); const quay = (cx: number, cz: number, most: number) => { for (let r = 0; r < most; r += 5) for (let q = 0; q < 12; q += 1) { const [x, z] = [cx + Math.cos(q * .5236) * r, cz + Math.sin(q * .5236) * r]; if (!clear(x, z, 4) || !spare(x, z, 3.2)) continue; for (let k = 0; k < 8; k += 1) { const turn = k * .7854; let far = 4; while (far < 20 && !wetAt(x + Math.sin(turn) * far, z + Math.cos(turn) * far)) far += 1; if (far > 7 && far < 20) return { x, z, turn, far }; } } return null; };
  const graves = (p: Spot, n: number, size: number) => { for (let i = 0; i < n; i += 1) { const [a, b] = [(i % 4) * 9 - 13 + random() * 3, -Math.floor(i / 4) * 10 - 2 + random() * 3]; const q = at(p.x, p.z, p.turn, a, b); if (!clear(...q, 3) || !spare(...q, 2.6)) continue; put('mound', ...q, random() * 6, size * (.8 + random() * .5), [3.2 * size, 3.2 * size, 1.3 * size], true); const s = at(...q, p.turn, 0, 3.2 * size); if (steles(city.name, step) && i % 4 === 1 && blocks.free(...s, .8)) put('stele', ...s, p.turn, 1, [.9, .5, 1.6]); stamp(...q, 3); if (i % 2) { const c = at(...q, p.turn, 4.6, -2); if (blocks.free(...c, 1)) wood('cypress1', ...c, .8); } } };
  const jetty = (one: Way) => { const p = one.spot(one.total); const turn = Math.atan2(p.dx, p.dz); let far = 0; while (far < 14 && !inWater(p.x + p.dx * far, p.z + p.dz * far) && !nearRiver(p.x + p.dx * far, p.z + p.dz * far, 0)) far += .5; if (far >= 14) return null; const q = { x: p.x + p.dx * (far - .4), z: p.z + p.dz * (far - .4), turn }; put('jetty', q.x, q.z, turn, 1, undefined, true); const boat = at(q.x, q.z, turn, 3.4, 5); if (drawn && inWater(...boat)) setProp(wide(...boat), 'ferry', place(boat[0], .02, boat[1], turn + .1)); return q; };
  return () => {
    const { name } = city;
    if (name === '汉长安' && step >= 1) {
      feature(roadOf('霸城门'), 30, 80, 17, 7, (p) => { t.field(p.x, p.z, 1, 1, 'melon'); [[12, 0], [-12, 0], [0, -12], [12, -12], [-12, -12]].forEach(([a, b]) => { const q = at(p.x, p.z, tilt, a, b); t.field(...q, 1, 1, 'melon'); stamp(...q, 6); }); const h = at(p.x, p.z, p.turn, 5, 7.2); if (spare(...h, 1)) put('scarecrow', ...h, p.turn); }, '东陵瓜地', '霸城门的门色是青的，长安人叫它青门。秦朝的东陵侯召平，秦亡后成了平民，就在长安城东种瓜。瓜长得好，大家叫它“东陵瓜”。瓜地大小是示意。见《史记·萧相国世家》和《三辅黄图》卷一。', 11);
      bridgeSign('灞桥', '灞桥', '汉代人送客出长安，送到这座桥就折一枝柳条道别。桥真正的位置在城东，还要远得多，这里挪近了；桥的样子是示意。见《三辅黄图》。', roadOf('霸城门', '清明门'));
    }
    if (name === '隋唐长安') {
      if (step === 2) feature(roadOf('开远门'), 22, 90, 11, 3, (p) => put('milepost', p.x, p.z, p.turn, 1, [3.2, 3.2, 3.6], true), '开远门外的里程堆', '出开远门往西就是去西域的大路。唐代在门外立了记里程的土堆，写着往西去安西九千九百里，意思是出征的人走不到一万里。土堆的样子是示意。见钱易《南部新书》。', 8, 5);
      bridgeSign('灞桥', '灞桥', '唐代的灞桥在通化门东二十五里，隋开皇三年造（一说二年）。送人东去多在这里分手，折柳相赠的老规矩从汉代就有。这里把桥挪近了，样子是示意。见《三辅黄图》和《唐两京城坊考》。', roadOf('通化门', '春明门'));
    }
    if (name === '隋唐洛阳') {
      feature(roadOf('安喜门', '徽安门'), 40, 130, 20, 6, (p) => graves(p, 12, 1), '北邙的坟', '洛阳城北就是邙山，历代都往那里葬人。唐代王建的诗说：“北邙山头少闲土，尽是洛阳人旧墓。”坟和碑的样子是示意，位置挪近了。见《乐府诗集》卷九十四王建《北邙行》。', 12);
      feature(roadOf('定鼎门'), 24, 70, 8.6, 1.2, (p) => put('wine-flag', p.x, p.z, p.turn, 1, [.2, .2, 4]), '定鼎门外的唐代路面', '考古队在定鼎门遗址外挖出过唐代的路面，上面密密麻麻留着车辙、牲口的蹄印和人的脚印。你脚下这两道车辙就是照着这个意思画的。见《郑州晚报》2014 年对定鼎门遗址的报道。', 7);
    }
    if (name === '汉魏洛阳') {
      const north = roadOf('北郭', '大夏门', '夏门', '谷门', '广莫门'); const late = step >= 4;
      feature(north, 30, 120, 22, 6, (p) => { const q = at(p.x, p.z, p.turn, 0, -9); if (spare(...q, 5)) { put('mound', ...q, 0, 3.4, [11, 11, 4.4], true); stamp(...q, 9); const s = at(p.x, p.z, p.turn, 0, 2); if (steles(name, step)) put('stele-big', ...s, p.turn, 1, [1.7, 2.6, 3.2]); } graves({ ...p, ...{ x: at(p.x, p.z, p.turn, 22, 0)[0], z: at(p.x, p.z, p.turn, 22, 0)[1] } }, 6, 1); }, '北邙的坟', late ? '北魏迁都洛阳以后，孝文帝下令：迁来的人死后就葬在河南，不许运回北方。从此城北的邙山葬了许多鲜卑人。坟和碑的样子是示意，位置挪近了。见《魏书·高祖纪》。' : '洛阳城北就是邙山，历代都往那里葬人。坟的样子是示意，位置挪近了。见《乐府诗集》卷九十四的几首《北邙行》。', 13, 6);
    }
    if (name === '邺城') {
      const north = roadOf('广德门');
      const stream = plan.streams[0]; if (stream) { // 拦河的堰：一道石墩，墩子中间是水门
        const i = stream.line.findIndex(([x, z]: Point) => x > 118 && z < 0); const [p, q] = [stream.line[i], stream.line[i + 1]]; const way = Math.atan2(q[0] - p[0], q[1] - p[1]); const wideOf = stream.half * 1.25; for (let k = 0; k <= 6; k += 1) { const c = at(p[0], p[1], way, -wideOf + (k * wideOf) / 3, 0); wide(...c).put('stone', box1, 'stone', place(c[0], -.4, c[1], way, 1.3, 1.9, 3.4)); blocks.add(c[0], c[1], 1.3, 3.4, 1.5, way); if (k < 6) { const g = at(p[0], p[1], way, -wideOf + ((k + .5) * wideOf) / 3, 0); wide(...g).put('stick', box1, 'timber', place(g[0], -.4, g[1], way, wideOf / 3 - 1.2, 1.35, .14), 0x7a5a3a); wide(...g).put('stick', box1, 'timber', place(g[0], 1.35, g[1], way, wideOf / 3 + .4, .16, 1.1), 0x8a6a44); } }
        const s = at(p[0], p[1], way, wideOf + 3.5, 0); const s1 = at(p[0], p[1], way, -wideOf - 3.5, 0); const land = s[1] > s1[1] ? s : s1; tell('漳水十二墱', '城外', '曹操在漳水上筑堰拦水，叫天井堰。二十里长的一段修了十二道坎，每道相隔三百步，都装水门，水就能分出来浇地；引进城的那条渠叫长明沟。这里只做了一道，样子是示意。见《水经注·浊漳水》。', (p[0] + land[0]) / 2, (p[1] + land[1]) / 2, way + (land === s ? Math.PI / 2 : -Math.PI / 2) + .85 /* 斜着站在岸上，才看得见一道坎横过河 */, 20, 4); }
      if (step >= 1) bridgeSign('紫陌桥', '紫陌浮桥', '后赵石虎在漳水的紫陌渡口造过浮桥。早先战国时西门豹治邺，也是在这一带的祭陌戳穿了给河伯娶妇的骗局。这里按船连的浮桥画，船的数目、桥的大小和栏杆是示意。见《水经注·浊漳水》。', north);
      else if (north?.road.shore) { const p = jetty(north); if (p) tell('祭陌渡口', '城外', '战国时邺县有给河伯娶妇的恶俗，县令西门豹把巫婆扔进河里，这事才断了。书上说地点就在漳水边的祭陌。渡口木栈是示意。见《水经注·浊漳水》。', p.x, p.z, p.turn + Math.PI, 9, 4); }
    }
    if (name === '建康' && step >= 1 && step <= 4) { // 篱门是东晋初年才立的，石头津收税查货也是东晋到陈的事
      const gate = (one: Way | undefined, from: number) => { if (!one) return null; for (let s = from; s < Math.min(one.total, from + 60); s += 4) { const p = one.spot(s); if (inWater(p.x, p.z) || nearRiver(p.x, p.z, 6) || Math.hypot(p.x - t.start0[0], p.z - t.start0[1]) < 12) continue; const turn = Math.atan2(p.dx, p.dz); const legs = [-1.75, 1.75].map((a) => at(p.x, p.z, turn, a, 0)); if (!legs.every((q) => blocks.free(...q, .5))) continue; put('wicket', p.x, p.z, turn, 1.35, undefined, true); [-2.4, 2.4].forEach((a) => wall(p.x, p.z, turn, a, 0, .4, .4, 4)); [-1, 1].forEach((f) => { for (let k = 0; k < 9; k += 1) { const q = at(p.x, p.z, turn, f * (4.2 + k * 3), 0); if (inWater(...q) || nearRiver(...q, 1) || !blocks.free(...q, .8)) break; put('fence-bamboo', ...q, turn, 1.15, [3.4, .2, 1.4]); stamp(...q, 1); } }); return { x: p.x, z: p.z, turn }; } return null; };
      const main = gate(roadOf('南篱门') ?? roads[0], 6); roads.filter((one: Way) => one !== (roadOf('南篱门') ?? roads[0])).slice(0, 4).forEach((one: Way) => gate(one, 70)); if (main) tell('篱门', '城外', '建康最外面一圈起先没有城墙，用竹篱笆围着，南北两岸一共开了五十六座篱门，过了篱门才算出了京城。门的样子是示意。见《太平御览》卷一百九十七引《南朝宫苑记》。', main.x, main.z, main.turn, 8, 5);
      { const p = quay(-318, 232, 90); if (p) { shed(p.x, p.z, p.turn); put('sack-pile', ...at(p.x, p.z, p.turn, 4.6, 1), 0, 1, [1.8, 1.1, .5]); const boat = at(p.x, p.z, p.turn, 0, p.far + 5); if (drawn && wetAt(...(boat as Point))) setProp(wide(...boat), 'barge', place(boat[0], .02, boat[1], p.turn + Math.PI / 2)); tell('石头津', '城外', '秦淮河口的渡口关卡。南朝在石头津和方山津各派一名津主，带着五名水手检查过往船只，搜违禁的东西和逃犯，柴、炭、鱼、苇过关要抽一成税。棚子的样子是示意。见《隋书·食货志》。', p.x, p.z, p.turn, 9, 4); } }
    }
    if (name === '汴京' && step >= 1 && step <= 4) feature(roadOf('南薰门'), 40, 100, 11.5, 3.6, (p) => shed(p.x, p.z, p.turn), '新城外的草市', '北宋开封城外住的人越来越多。大中祥符元年（1008 年）朝廷在新城外设了八个厢，专门派官吏管。摊子和棚子的样子是示意。见《续资治通鉴长编》卷七十。', 9);
    if (name === '汴京' && step >= 2 && step <= 3) feature(roadOf('新宋门', '新曹门'), 40, 120, 12, 4, (p) => { [[-2.6, 0], [2.4, .8], [0, -3]].forEach(([a, b], i) => { const q = at(p.x, p.z, p.turn, a, b); put('umbrella', ...q, i); put('tray', ...at(...(q as Point), 0, .9, .5), i); put('jar', ...at(...(q as Point), 0, -.8, .4), i, .8); }); const w = at(p.x, p.z, p.turn, 5, -3); if (blocks.free(...w, 1)) wood('willow1', ...w, 1); }, '清明郊游', '清明这天开封人都出城，田野里热闹得像集市。大家在树下、园子里摆开杯盘，互相劝酒，天黑才回城。见《东京梦华录》卷七。', 9);
    if (name === '临安' && step >= 1) {
      const p = quay(40, -42, 90); if (p) { shed(p.x, p.z, p.turn); [[4.4, .4], [4.9, 2], [-4.4, 1.2], [3.6, 3.4]].forEach(([a, b], i) => { const q = at(p.x, p.z, p.turn, a, b); if (blocks.free(...q, 1.1)) put('sack-pile', ...q, i, 1.1, [1.8, 1.1, .5]); }); tell('湖州市米市', '城外', '余杭门外的湖州市，米市桥、黑桥一带都是米行。苏州、湖州、常州、秀州的米船沿运河到这里卸货，再分给城里的米铺。棚子和米包是示意。见《梦粱录》卷十六。', p.x, p.z, p.turn, 9, 4); }
      if (step <= 3) { let best: [number, number, number] | null = null; for (let x = 150; x < 420; x += 6) for (let z = 780; z < 1090; z += 6) { if (!clear(x, z, 6) || !spare(x, z, 5)) continue; let far = 0; while (far < 40 && !inWater(x + far * .75, z + far * .66)) far += 2; if (far > 20 || far < 8) continue; const gap = Math.hypot(x - 225, z - 960); if (!best || gap < best[2]) best = [x, z, gap]; }
        if (best) { const [x, z] = best; const turn = Math.atan2(.75, .66); put('pavilion', x, z, turn, 1.5, undefined, true); for (const [a, b] of [[-2.4, 2.4], [2.4, 2.4], [-2.4, -2.4], [2.4, -2.4]]) wall(x, z, turn, a, b, .4, .4, 4); wall(x, z, turn, 0, -2.4, 4.4, .6, 1.2); wall(x, z, turn, 2.4, 0, .6, 4.4, 1.2); wall(x, z, turn, -2.4, 0, .6, 4.4, 1.2); stamp(x, z, 7); yard(x, z, 10, 10, turn); let far = 5; while (far < 40 && !inWater(...(at(x, z, turn, 0, far) as Point))) far += .5; if (far < 40) { put('jetty', ...at(x, z, turn, 0, far - .4), turn, 1, undefined, true); const boat = at(x, z, turn, 4, far + 7); if (drawn) setProp(wide(...boat), 'ferry', place(boat[0], .02, boat[1], turn)); } tell('浙江亭', '城外', '钱塘江北岸的驿亭，原名樟亭驿，在跨浦桥南边。宰相辞官出京，就在这里等皇帝的回话；过江的人也在附近上船。亭子的样子是示意。见《梦粱录》卷十。', x, z, turn, 9, 5); } }
    }
    if (name === '北京') { const mine = bridgeSign('高梁桥', '高梁桥', '西直门外半里的一座桥，跨着高梁河。河水清，两岸都是高柳，枝条垂到水面。明代清明时节，北京人成群到这里踏青。桥的样子是示意。见《帝京景物略》卷五。', roadOf('西直门', '和义门')); void mine; }
    // 走到水边没桥的路，都有个渡口。
    roads.filter((one: Way) => one.road.shore && !(name === '邺城' && one.road.name === '广德门')).forEach((one: Way) => jetty(one)); void plot; void row;
  };
}
