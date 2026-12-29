/** Blender 做的房屋零件：斗拱、柱子、门窗、瓦垄、瓦当、脊兽、垛口、栏板、桥面。
 *  远处照旧是贴图画的粗房子；走近了才把这一小片的细件搭出来，焊成几块，走开收起。
 *  细件只管好看：碰撞、门的开合、能走的台阶都还是原来那套，也不动用搭城的随机数。
 *  零件由 scripts/walk/blender/buildings*.py 做出来，放在 public/walk/build。没下载成时各处照原来的画法。 */
import * as THREE from 'three';
import { loadKit } from './walk-kit';
import type { Era, Paint, Slot } from './walk-parts';
import type { Door } from './walk-space';
import { FRESCO, JADE, VERDANT } from './walk-coats';

type Piece = { paint: Paint; shape: THREE.BufferGeometry };
export type Build = Map<string, Piece[]>;
export type Draw = (bake: Bake) => void;
type Cell = { x: number; z: number; r: number; draws: Draw[]; hide: Slot[]; live: Bake | null; /** 搭到第几样了。 */ done: number; on: boolean };
const CELL = 16;
const shelf: { now: Build | null; cells: Map<string, Cell> | null } = { now: null, cells: null };

export async function loadBuild(era: Era): Promise<Build | null> {
  const kits = await Promise.all([`timber-${era}`, `roof-${era}`, 'house', 'wall', 'gate', 'stone', 'bridge', 'tower'].map((name) => loadKit(`build/${name}`))); if (kits.some((kit) => !kit)) return null;
  const build: Build = new Map(); kits.forEach((kit) => Object.entries(kit!.parts).forEach(([full, shape]) => { const [name, paint] = full.split('|') as [string, Paint]; if (!build.has(name)) build.set(name, []); build.get(name)!.push({ paint, shape }); }));
  if (era === 'ming') dye(build);
  return build;
}
/** 明代另配的几样，形状都是现成的，只换料子：绿琉璃的檐口和脊兽，绿的那一半斗拱，画了彩画的额枋。 */
function dye(build: Build) {
  [...build].filter(([name]) => name.includes('-gold')).forEach(([name, list]) => { if (/^(drip|ridge|hip|hipend|end|hipbeast|runner|rider|lane)-gold/.test(name)) build.set(name.replace('-gold', '-jade'), list.map(({ shape }) => ({ paint: JADE, shape }))); });
  const dou = build.get('dou'); if (dou) build.set('dou-green', dou.map(({ paint, shape }) => ({ paint: paint === 'dou' ? VERDANT : paint, shape })));
  // 大小额枋的正面各贴一幅，宽 1（一间），y=0 是柱顶，和 buildings_timber.py 的 lintel 对齐。
  const face = (y0: number, y1: number, z: number, v0: number, v1: number) => [[-.5, y0, z, 0, v0], [.5, y0, z, 1, v0], [.5, y1, z, 1, v1], [-.5, y1, z, 0, v1]]; const spots = [face(-.42, -.02, .172, .5, 1), face(-.54, -.44, .097, .375, .5), face(-.80, -.54, .152, 0, .375)].flat();
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(spots.flatMap(([x, y, z]) => [x, y, z]), 3)); shape.setAttribute('normal', new THREE.Float32BufferAttribute(spots.flatMap(() => [0, 0, 1]), 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(spots.flatMap(([, , , u, v]) => [u, v]), 2)); shape.setIndex([0, 1, 2].flatMap((k) => [0, 1, 2, 0, 2, 3].map((i) => i + k * 4)));
  build.set('fresco', [{ paint: FRESCO, shape }]);
}
/** 搭一座城之前先说用不用；传 null 就全按老样子。 */
export const useBuild = (build: Build | null) => { shelf.now = build; shelf.cells = build ? new Map() : null; };
export const hasBuild = () => Boolean(shelf.now);
/** 城已经搭完，现在搭的是走近了换上的房子：细件直接装上，不用再登记。 */
export const upClose = () => Boolean(shelf.now && !shelf.cells);
export const parts = (name: string) => shelf.now?.get(name) ?? [];
/** 登记一处细件。x、z 是中心，r 是占多大；hide 是走近后要藏起来的粗件。 */
export function detail(x: number, z: number, r: number, draw: Draw, hide: Slot[] = []) {
  if (!shelf.cells) return; const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; let cell = shelf.cells.get(key);
  if (!cell) { cell = { x: (Math.floor(x / CELL) + .5) * CELL, z: (Math.floor(z / CELL) + .5) * CELL, r: 0, draws: [], hide: [], live: null, done: 0, on: false }; shelf.cells.set(key, cell); }
  cell.r = Math.max(cell.r, Math.hypot(x - cell.x, z - cell.z) + r); cell.draws.push(draw); cell.hide.push(...hide);
}

/** 同一处的许多小件：每二十件算一样，好分几帧搭。 */
export function detailAll(x: number, z: number, r: number, more: Draw[], hide: Slot[] = []) { for (let i = 0; i < Math.max(1, more.length); i += 20) { const some = more.slice(i, i + 20); detail(x, z, r, (bake) => some.forEach((one) => one(bake)), i ? [] : hide); } }

type Bin = { spot: Float32Array; way: Float32Array; uv: Float32Array; index: Uint32Array; n: number; i: number };
const grow = <T extends Float32Array | Uint32Array>(from: T, need: number): T => { if (from.length >= need) return from; const to = new (from.constructor as new (n: number) => T)(Math.max(need, from.length * 2)); to.set(from as never); return to; };
const cross = (l: number[], m: number[], k: number) => l[(k + 1) % 3] * m[(k + 2) % 3] - l[(k + 2) % 3] * m[(k + 1) % 3];
type Warp = (x: number, y: number, z: number, out: number[]) => void;
/** 把许多零件按料子焊到一起。 */
export class Bake {
  group = new THREE.Group(); private bins = new Map<Paint, Bin>(); private undo: Array<() => void> = [];
  constructor(readonly paints: Record<Paint, THREE.Material>) {}
  /** at 摆放；uv 是贴图坐标横竖各乘多少；warp 先把零件弯一弯再摆。 */
  put(name: string, at: THREE.Matrix4, { u = 1, v = 1, warp }: { u?: number; v?: number; warp?: Warp } = {}) {
    const e = at.elements; const normal = new THREE.Matrix3().getNormalMatrix(at).elements; const flip = at.determinant() < 0; const [o, a, b, c] = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]; const H = .004;
    for (const { paint, shape } of parts(name)) {
      const { position, normal: way, uv } = shape.attributes; const index = shape.index!; const n = position.count;
      let bin = this.bins.get(paint); if (!bin) { bin = { spot: new Float32Array(6000), way: new Float32Array(6000), uv: new Float32Array(4000), index: new Uint32Array(6000), n: 0, i: 0 }; this.bins.set(paint, bin); }
      bin.spot = grow(bin.spot, (bin.n + n) * 3); bin.way = grow(bin.way, (bin.n + n) * 3); bin.uv = grow(bin.uv, (bin.n + n) * 2); bin.index = grow(bin.index, bin.i + index.count);
      for (let i = 0; i < n; i += 1) {
        let [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]; let [p, q, r] = [way.getX(i), way.getY(i), way.getZ(i)];
        if (warp) { // 朝向跟着弯：看三个方向各挪一点点会到哪
          warp(x, y, z, o); warp(x + H, y, z, a); warp(x, y + H, z, b); warp(x, y, z > .5 ? z - H : z + H, c); const s = z > .5 ? -1 : 1; for (let k = 0; k < 3; k += 1) { a[k] -= o[k]; b[k] -= o[k]; c[k] = (c[k] - o[k]) * s; }
          const f = p; const g = q; const h = r;
          p = cross(b, c, 0) * f + cross(c, a, 0) * g + cross(a, b, 0) * h; q = cross(b, c, 1) * f + cross(c, a, 1) * g + cross(a, b, 1) * h; r = cross(b, c, 2) * f + cross(c, a, 2) * g + cross(a, b, 2) * h; [x, y, z] = o;
        }
        const k = (bin.n + i) * 3; bin.spot[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; bin.spot[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; bin.spot[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const [nx, ny, nz] = [normal[0] * p + normal[3] * q + normal[6] * r, normal[1] * p + normal[4] * q + normal[7] * r, normal[2] * p + normal[5] * q + normal[8] * r]; const l = Math.hypot(nx, ny, nz) || 1; bin.way[k] = nx / l; bin.way[k + 1] = ny / l; bin.way[k + 2] = nz / l;
        bin.uv[(bin.n + i) * 2] = uv.getX(i) * u; bin.uv[(bin.n + i) * 2 + 1] = uv.getY(i) * v;
      }
      for (let i = 0; i < index.count; i += 3) { bin.index[bin.i + i] = bin.n + index.getX(i); bin.index[bin.i + i + 1] = bin.n + index.getX(i + (flip ? 2 : 1)); bin.index[bin.i + i + 2] = bin.n + index.getX(i + (flip ? 1 : 2)); }
      bin.n += n; bin.i += index.count;
    }
  }
  /** 一扇会动的门扇，跟着门转。 */
  leaf(door: Door, name: string, s: 1 | -1) {
    if (!door.pose) return; const meshes = parts(name).map(({ paint, shape }) => { const mesh = new THREE.Mesh(shape, this.paints[paint]); mesh.matrixAutoUpdate = false; mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh); return mesh; });
    const swing = (angle: number) => meshes.forEach((mesh) => { mesh.matrix.copy(door.pose!(s, angle)); mesh.matrixWorldNeedsUpdate = true; }); { const k = door.open; swing(door.side * door.most * k * k * (3 - 2 * k)); } (door.also ??= new Set()).add(swing); this.undo.push(() => door.also!.delete(swing));
  }
  seal() {
    this.bins.forEach((bin, paint) => {
      const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(bin.spot.slice(0, bin.n * 3), 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(bin.way.slice(0, bin.n * 3), 3)); geometry.setAttribute('uv', new THREE.BufferAttribute(bin.uv.slice(0, bin.n * 2), 2)); geometry.setIndex(new THREE.BufferAttribute(bin.n < 65536 ? new Uint16Array(bin.index.subarray(0, bin.i)) : bin.index.slice(0, bin.i), 1));
      const mesh = new THREE.Mesh(geometry, this.paints[paint]); mesh.receiveShadow = true; mesh.castShadow = paint === 'dou' || paint === 'ridge'; mesh.userData.own = true; mesh.matrixAutoUpdate = false; this.group.add(mesh);
    }); this.bins.clear(); return this;
  }
  dispose() { this.undo.forEach((one) => one()); this.group.children.forEach((mesh) => { if (mesh.userData.own) (mesh as THREE.Mesh).geometry.dispose(); }); this.group.removeFromParent(); }
}

/** 搭完城以后做一次：以后走到哪，把身边的细件搭出来。 */
export function makeDetails(paints: Record<Paint, THREE.Material>, hide: (slot: Slot, gone: boolean) => void, small: boolean) {
  const cells = [...(shelf.cells?.values() ?? [])]; shelf.cells = null; const group = new THREE.Group(); const reach = small ? 5 : 13;
  // 各种料子先画一个看不见的小点，着色程序在进城等着的时候就编好，免得走着走着顿一下。
  const primer = new THREE.Group(); const speck = new THREE.BufferGeometry(); let calls = 0; for (const name of ['position', 'normal']) speck.setAttribute(name, new THREE.BufferAttribute(new Float32Array(9), 3)); speck.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2)); speck.setIndex([0, 1, 2]);
  new Set([...(shelf.now?.values() ?? [])].flat().map(({ paint }) => paint)).forEach((paint) => { const mesh = new THREE.Mesh(speck, paints[paint]); mesh.receiveShadow = mesh.castShadow = true; mesh.frustumCulled = false; primer.add(mesh); }); group.add(primer);
  /** 影子欠着没画：last 是上一帧站的地方，since 是上次叫重画的时候。 */
  let owed = false; let last = { x: 1e9, z: 1e9 }; let since = 0;
  const turn = (cell: Cell, on: boolean) => { if (cell.on === on) return; cell.on = on; if (cell.live) cell.live.group.visible = on; cell.hide.forEach((slot) => hide(slot, on)); };
  return {
    group,
    /** 返回要不要重画影子。一回最多花几毫秒，搭不完的下一帧接着搭，走着才不会顿。
     *  重画一次影子要二三十毫秒，粗的影子本来就在，所以走动的时候先欠着：停下来、忽然到了别处，或者欠了八秒，才一并叫一次。 */
    update: (x: number, z: number, away = false) => {
      if ((calls += 1) === 30) primer.visible = false; let changed = false; const from = performance.now(); const wanted: Array<{ cell: Cell; gap: number }> = [];
      for (const cell of cells) { const gap = away ? 1e9 : Math.hypot(cell.x - x, cell.z - z) - cell.r; if (gap < reach + (cell.on ? 3 : 0)) wanted.push({ cell, gap }); else { if (cell.on) { turn(cell, false); changed = true; } if (cell.live && gap > reach * 4) { cell.live.dispose(); cell.live = null; cell.done = 0; } } }
      for (const { cell } of wanted.sort((p, q) => p.gap - q.gap)) { if (cell.on) continue; cell.live ??= new Bake(paints); while (cell.done < cell.draws.length && performance.now() - from < 5) { cell.draws[cell.done](cell.live); cell.done += 1; } if (cell.done < cell.draws.length || performance.now() - from > 8) break; if (!cell.live.group.parent) group.add(cell.live.seal().group); turn(cell, true); changed = true; }
      const step = Math.hypot(x - last.x, z - last.z); last = { x, z }; owed ||= changed; if (!owed || (step > .01 && step < 12 && from - since < 8000)) return false;
      owed = false; since = from; return true;
    },
    dispose: () => { cells.forEach((cell) => cell.live?.dispose()); speck.dispose(); group.removeFromParent(); },
  };
}
export type Details = ReturnType<typeof makeDetails>;

// ---- 屋顶 ----
const spin = (x: number, y: number, z: number, turn = 0, w = 1, h = 1, d = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(w, h, d));
const mul = (a: THREE.Matrix4, b: THREE.Matrix4) => new THREE.Matrix4().multiplyMatrices(a, b);
/** 粗屋面是一格格平板拼的，细件要贴着平板走，不能照光滑的曲线算，不然会陷进去。 */
export const onGrid = (rise: (t: number, s: number) => number, cols: number, rows: number) => {
  const row = cols + 1; const high = new Float64Array(row * (rows + 1)); for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= cols; i += 1) high[j * row + i] = rise(j / rows, (i / cols) * 2 - 1); // 先列成表，每个点要查好几回
  return (t: number, s: number) => {
    const u = Math.max(0, Math.min(1, (s + 1) / 2)) * cols; const v = Math.max(0, Math.min(1, t)) * rows; const i = Math.min(cols - 1, Math.floor(u)); const j = Math.min(rows - 1, Math.floor(v)); const p = u - i; const q = v - j; const at = j * row + i;
    return (high[at] * (1 - p) + high[at + 1] * p) * (1 - q) + (high[at + row] * (1 - p) + high[at + row + 1] * p) * q;
  };
};
/** 一面坡：檐口在 z=out、长 long，脊长 end，坡往里收 deep。rise 是 (往上走了几成, 左右几成) 处的高度。 */
export type Pitch = { long: number; end: number; out: number; deep: number; rise: (t: number, s: number) => number; slant: number; /** 哪种瓦：空的是灰瓦，'-gold' 黄琉璃，'-jade' 灰瓦绿剪边。 */ gold?: string; /** 剪边往上铺到几成。 */ rim?: number; /** 檐口那一排用哪个零件。 */ drip?: string; /** 只铺左右这一截。 */ from?: number; to?: number; rafters?: boolean; /** 瓦垄间距和头一垄的位置。 */ gap?: number; first?: number; lane?: string; /** 瓦垄往上铺到几成为止（塔檐上头是上一层的墙）。 */ stop?: number };
export function tileUp(bake: Bake, at: THREE.Matrix4, { long, end, out, deep, rise, slant, gold = '', from = -1e9, to = 1e9, rafters = false, gap = .3, first = .15, lane = 'lane', stop = 1, rim = 0, drip = `drip${gold}` }: Pitch) {
  const reach = (t: number) => (long + (end - long) * t) / 2; const y = (x: number, t: number) => rise(t, Math.max(-1, Math.min(1, x / Math.max(reach(t), .001)))); const wide = gap / .3;
  for (let m = Math.floor(-long / 2 / gap) - 1; m * gap < long / 2; m += 1) {
    const x0 = first + m * gap; if (Math.abs(x0) > long / 2 - .1 || x0 < from || x0 >= to) continue; const top = Math.min(stop, Math.abs(x0) <= end / 2 ? 1 : (long / 2 - Math.abs(x0)) / (long / 2 - end / 2));
    for (const [name, a, b] of (rim ? [['lane-jade', 0, Math.min(rim, top * .995)], [lane, Math.min(rim, top * .995), top * .995]] : [[lane, 0, top * .995]]) as Array<[string, number, number]>) if (b - a > .004) bake.put(name, at, { v: ((b - a) * slant) / 2.4, warp: (x, h, z, o) => { const t = a + z * (b - a); o[0] = x0 + x * wide; o[1] = y(o[0], t) + h; o[2] = out - deep * t; } });
    bake.put(drip, mul(at, spin(x0, y(x0, 0), out, 0, wide)));
  }
  if (rafters) for (let x0 = -long / 2 + .4; x0 < long / 2 - .3; x0 += .34) if (x0 >= from && x0 < to) bake.put('rafter', mul(at, spin(x0, y(x0, 0) - .03, out, 0, 1, 1, 1.3)), { v: 1.3 });
}
export type RoofShape = { w: number; d: number; h: number; hip: boolean; ridge: number; rise: (t: number, s: number) => number; /** 同 Pitch 的 gold、rim。 */ tail: string; rim: number; era: Era; small: boolean };
/** roof() 那片瓦的细件：瓦垄、瓦当滴水、椽子、脊、戗脊、走兽。长墙顶上的分段登记。 */
export function roofDetail(at: THREE.Matrix4, { w, d, h, hip, ridge, rise, tail, rim, era, small }: RoofShape, hide: Slot[]) {
  if (!shelf.cells) return; const k = Math.min(1, h / 3.2); const rows = small ? 2 : 4; const front = onGrid(rise, hip ? 12 : 2, rows); const flank = onGrid(rise, 8, rows); const lane = tail === '-jade' ? 'lane' : `lane${tail}`;
  const n = Math.max(1, Math.ceil(w / 7)); const centre = new THREE.Vector3(); const whole = !small && w < 52; const all: Draw[] = []; /* 一座房子的屋顶要换一起换，不然半边细半边粗；长墙顶上的才分段 */
  for (let i = 0; i < n; i += 1) {
    const [from, to] = [-w / 2 + (w * i) / n, -w / 2 + (w * (i + 1)) / n]; centre.set((from + to) / 2, 0, 0).applyMatrix4(at); const [head, last] = [i === 0, i === n - 1];
    const draw: Draw = (bake) => {
      for (const f of [1, -1]) tileUp(bake, f > 0 ? at : mul(at, spin(0, 0, 0, Math.PI)), { long: w, end: ridge * 2, out: d / 2, deep: d / 2, rise: front, slant: Math.hypot(d / 2, h), gold: tail, lane, from: f > 0 ? from : -to, to: f > 0 ? to : -from, rafters: !small, rim });
      bake.put(`ridge${tail}`, mul(at, spin(Math.max(from, -ridge - .1) / 2 + Math.min(to, ridge + .1) / 2, h - .1 * k, 0, 0, Math.max(0, Math.min(to, ridge + .1) - Math.max(from, -ridge - .1)), k, k)));
      for (const s of [1, -1]) {
        if (!(s > 0 ? last : head)) continue;
        if (!hip) { if (!small) for (const f of [1, -1]) hipLine(bake, at, (t) => [s * (w / 2 - .12), front(t, s), (f * d * (1 - t)) / 2], k, tail, rows); continue; }
        tileUp(bake, mul(at, spin(0, 0, 0, (s * Math.PI) / 2)), { long: d, end: 0, out: w / 2, deep: w / 2 - ridge, rise: flank, slant: Math.hypot(w / 2 - ridge, h), gold: tail, lane, rafters: !small, rim });
        if (ridge >= w * .08) bake.put(`end${tail}`, mul(at, spin(s * ridge, h, 0, s > 0 ? 0 : Math.PI, k, k, k)));
        for (const f of [1, -1]) { const line = (t: number): Spot => [s * (w / 2 + (ridge - w / 2) * t), front(t, 1), (f * d * (1 - t)) / 2]; hipLine(bake, at, line, k, tail, rows); const turn = Math.atan2(s * (w / 2 - ridge), (f * d) / 2); bake.put(`hipend${tail}`, mul(at, spin(...line(0), turn)));
          if (!small && (era === 'song' || era === 'ming')) for (let q = 0; q < 6; q += 1) { const [x, y, z] = line(q < 5 ? .02 + q * .035 : .24); bake.put(`${q === 5 ? 'hipbeast' : q === 0 && era === 'ming' ? 'rider' : 'runner'}${tail}`, mul(at, spin(x, y + .28 * k, z, turn))); } }
      }
    };
    if (whole) all.push(draw); else detail(centre.x, centre.z, Math.hypot(w / n, d) / 2, draw, i ? [] : hide);
  }
  if (whole) { centre.set(0, 0, 0).applyMatrix4(at); detailAll(centre.x, centre.z, Math.hypot(w, d) / 2, all, hide); }
}
type Spot = [number, number, number];
/** 顺着一条线接起来的垂脊、戗脊。 */
function hipLine(bake: Bake, at: THREE.Matrix4, line: (t: number) => Spot, k: number, tail: string, rows: number) {
  const up = new THREE.Vector3(0, 1, 0); const fat = Math.min(1, k + .1); for (let i = 0; i < rows * 2; i += 1) { const [a, b] = [new THREE.Vector3(...line(i / rows / 2)), new THREE.Vector3(...line((i + 1) / rows / 2))]; const way = b.clone().sub(a); const long = way.length(); if (long < .01) continue; way.divideScalar(long); const side = up.clone().cross(way).normalize(); const m = new THREE.Matrix4().makeBasis(side, way.clone().cross(side), way).setPosition(a.add(b).multiplyScalar(.5)); bake.put(`hip${tail}`, mul(at, m.scale(new THREE.Vector3(fat, fat, long * 1.03)))); }
}
/** 民房（houseShapes）屋顶上的细件。ribs 是贴图上一面坡画了几遍瓦，瓦垄要和它对齐。 */
export function houseDetail(x: number, z: number, w: number, d: number, h: number, turn: number, slope: (t: number) => number, y = 0, ribs = 4.2) {
  if (!shelf.cells) return; const at = spin(x, y, z, turn); const long = 1.13 * w; const fine = long / (ribs * 8); const step = Math.max(1, Math.round(.3 / fine)); const gap = fine * step; const rise = onGrid((t) => slope(t) * h, 1, 3); const out = .74 * d;
  detail(x, z, Math.hypot(long, out * 2) / 2, (bake) => {
    for (const f of [1, -1]) tileUp(bake, f > 0 ? at : mul(at, spin(0, 0, 0, Math.PI)), { long, end: long, out, deep: out, rise, slant: Math.hypot(out, .66 * h), gap, first: -long / 2 + fine * .5 + Math.floor(step / 2) * fine + Math.ceil(long / 2 / gap) * gap, lane: 'house-lane', drip: parts('house-drip').length ? 'house-drip' : 'drip' });
    const all = spin(x, y, z, turn, w, h, d); bake.put('house-ridge', all); bake.put('house-gable', all); bake.put('house-rafter', all);
    // 山墙不能光秃秃一片：有的人家朝外开一扇小窗，糊着纸。
    if (d > 3.6 && h > 2) for (const f of [1, -1]) { const luck = Math.abs(Math.sin(x * 12.9 + z * 7.3 + f * 3.7) * 4375.5) % 1; if (luck > .45) continue; const [c, s] = [Math.cos(turn), Math.sin(turn)]; const [lx, lz] = [(f * w) / 2, (luck - .22) * d * .5]; bake.put('window', spin(x + c * lx + s * lz, y, z - s * lx + c * lz, turn + (f * Math.PI) / 2, Math.min(3, d * .6), h * 1.02, 1)); }
  });
}
