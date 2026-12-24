/** 塔：砖塔、木塔、琉璃砖塔、喇嘛塔，还有明堂那样下方上圆的高楼。除了喇嘛塔都进得去：门里有楼梯，一层层转着上；
 *  木塔每层推门出去是一圈平坐。上面几层窄得放不下楼梯，就到那里为止，再往上是实心的。 */
import * as THREE from 'three';
import type { CityZone } from './city-model';
import { bare, boxOf, type Chunk, flight, furnish, type Paint, place, wedge } from './walk-parts';
import { detail, detailAll, type Draw, hasBuild, parts as bits, tileUp } from './walk-build';
import type { Blocks } from './walk-space';

export type Tower = { x: number; z: number; /** 每一层地面多高，头一个是底层。 */ levels: number[]; /** 台基前面的台阶脚下。 */ foot: [number, number]; /** 底层半宽。 */ half: number; height: number };
type Shape = NonNullable<CityZone['tower']>;
type Flight = { long: number; off: number; side: 1 | -1; way: 1 | -1; hole: number };
const STAIR = 1.2;

export function towerHouse(chunk: Chunk, blocks: Blocks, x: number, z: number, side: number, { floors, sides = 4, look, skin, bays: rooms, doors = 1, chains, skirt }: Shape, turn = 0, tiles: Paint = 'tile'): Tower {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]; const spot = (lx: number, lz: number): [number, number] => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];
  const put = (name: Paint, geometry: THREE.BufferGeometry) => chunk.weld(name, bare(geometry), place(x, 0, z, turn));
  /** 棱柱：n 边，r 是边到中心的距离。hollow 不要上下两个盖。 */
  const drum = (n: number, low: number, top: number, h: number, y: number, hollow = false) => { const k = 1 / Math.cos(Math.PI / n); const g = new THREE.CylinderGeometry(top * k, low * k, h, n, 1, hollow).rotateY(Math.PI / n).translate(0, y + h / 2, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * low * 6.4) / 5, (uv.getY(i) * h) / 5); if (n > 16) return g; /* 八角、十二角的塔，每一面是平的 */ const flat = g.toNonIndexed(); flat.computeVertexNormals(); return bare(flat); };
  /** 塔刹、叠涩檐一类 Blender 做的零件，直接焊上。 */
  const built = hasBuild(); const kit = (name: string, matrix: THREE.Matrix4) => bits(name).forEach(({ paint, shape }) => chunk.weld(paint, shape, new THREE.Matrix4().multiplyMatrices(place(x, 0, z, turn), matrix)));
  const base = look === 'dagoba' ? 2 : 2.6; let y = base;
  put('stone', drum(look === 'dagoba' ? 4 : sides, side * .74, side * .72, base, 0));
  /** 一层挡路块：四方的用长方形，多边、圆的用圆。eave 比 top 低就是一圈坡檐；hole 是中间空着多大。 */
  const solid = (n: number, r: number, low: number, top: number, eave = top, inner = r, hole = 0) => blocks.roof(x, z, r * 2, r * 2, turn, low, top, { eave, half: inner, ...(n === 4 ? { core: inner } : { round: true }), ...(hole ? { hole } : {}) });
  solid(look === 'dagoba' ? 4 : sides, side * .73, 0, base);
  if (look === 'dagoba') {
    const lime = (name: string, matrix: THREE.Matrix4) => bits(name).forEach(({ shape }) => chunk.weld('lime', shape, new THREE.Matrix4().multiplyMatrices(place(x, 0, z, turn), matrix)));
    if (built) lime('dagoba', place(0, y, 0, 0, side * .5, side * .5, side * .5));
    for (const k of [.62, .54, .47]) { if (!built) put('lime', drum(4, side * k, side * k, side * .1, y)); solid(4, side * k, y, y + side * .1); y += side * .1; }
    const r = side * .5; solid(24, r * .8, y, y + r * 1.05); solid(24, r * .3, y + r, y + r * 2.2); if (!built) put('lime', new THREE.LatheGeometry([[.5, 0], [.72, .1], [.8, .5], [.74, .82], [.5, 1.02], [.2, 1.1], [0, 1.1]].map(([a, b]) => new THREE.Vector2(a * r, b * r)), 20).translate(0, y, 0)); y += r * 1.1;
    if (built) { lime('spire-shisan', place(0, y, 0, 0, r * .42, r * .55, r * .42)); y += r * 1.1; kit('canopy', place(0, y, 0, 0, r * .56, r * .45, r * .56)); }
    else { put('lime', new THREE.CylinderGeometry(r * .1, r * .24, r * 1.1, 12).translate(0, y + r * .55, 0)); y += r * 1.1; put('gold', new THREE.CylinderGeometry(r * .42, r * .42, .4, 16).translate(0, y, 0)); put('gold', new THREE.ConeGeometry(r * .1, r * .5, 8).translate(0, y + r * .3, 0)); }
    return { x, z, levels: [], foot: spot(0, side * .74 + 1), half: side / 2, height: y };
  }
  const round = look === 'mingtang'; const timber = look === 'wood' || round; const own: Paint = skin ?? 'tawny'; const [body, eave]: Paint[] = look === 'brick' ? [own, own] : look === 'glazed' ? ['glaze', 'glaze'] : [skin ?? 'redwall', tiles];
  /** 摆一件塔的零件：fixed 是直接焊上的省面版，near 是走近了才搭的细件。side 是第几面，lx 顺着墙，out 是离墙皮多远。 */
  const onFace = (n: number, r: number, q: number, lx: number, ly: number, out: number, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().multiplyMatrices(place(0, 0, 0, (q * Math.PI * 2) / n), place(lx, ly, r + out, 0, sx, sy, sz));
  const mason = (name: string, matrix: THREE.Matrix4) => bits(name).forEach(({ shape }) => chunk.weld(body, shape, new THREE.Matrix4().multiplyMatrices(place(x, 0, z, turn), matrix)));
  const near: Draw[] = []; const fine = (name: string, matrix: THREE.Matrix4) => { const at = new THREE.Matrix4().multiplyMatrices(place(x, 0, z, turn), matrix); near.push((bake) => bake.put(name, at)); };
  /** 一圈瓦檐的细件。end 是坡顶收到多大，stop 是瓦铺到几成为止。 */
  const tiled = (n: number, out: number, end: number, low: number, rise: number, stop: number) => { if (!built || n > 12) return; const tan = Math.tan(Math.PI / n); detail(x, z, out, (bake) => { for (let q = 0; q < n; q += 1) { const a = (q * Math.PI * 2) / n; tileUp(bake, new THREE.Matrix4().multiplyMatrices(place(x, low, z, turn), place(0, 0, 0, a)), { long: 2 * out * tan, end: 2 * end * tan, out, deep: out - end, stop, rise: (t) => t * rise, slant: Math.hypot(out - end, rise), gold: eave === 'gold' ? '-gold' : '', lane: eave === 'gold' ? 'lane-gold' : 'lane', rafters: true }); const c = a + Math.PI / n; bake.put('bell', new THREE.Matrix4().multiplyMatrices(place(x, 0, z, turn), place((Math.sin(c) * out * .97) / Math.cos(Math.PI / n), low - .1, (Math.cos(c) * out * .97) / Math.cos(Math.PI / n)))); } }); };
  // 先把每层多大、多高排好，再看哪几层放得下楼梯。明堂：下层方，中层多边，上层圆。
  const thick = timber ? .24 : .55; const lift = timber ? 1.2 : .66;
  const tiers = Array.from({ length: floors }, (_, i) => { const n = round ? [4, 12, 24][Math.min(2, i)] : sides; const shrink = round ? [1, .74, .52][Math.min(2, i)] : 1 - (i * (look === 'glazed' ? .5 : .62)) / Math.max(floors, 5); return { n, r: (side / 2) * shrink, h: round ? 6 : look === 'glazed' ? 3.1 : Math.max(2.6, 6.2 - i * (look === 'wood' ? .3 : .5)), y: 0 }; });
  for (let i = 0, at = base; i < floors; i += 1) { tiers[i].y = at; at += tiers[i].h + lift; }
  const flights: Flight[] = [];
  for (let i = 0; i + 1 < floors; i += 1) {
    const rise = tiers[i].h + lift; const { n, r } = tiers[i + 1]; const inner = r - thick; const off = Math.max(.85, Math.min(3.2, inner * .42)); const edge = off + STAIR / 2;
    const deep = n === 4 ? inner : Math.sqrt(Math.max(0, inner ** 2 - edge ** 2)); const long = Math.min(deep * 2 - 1.9, rise * 1.35); if (long < rise / 1.2 || edge > inner - .1) break;
    flights.push({ long, off, side: i % 2 ? -1 : 1, way: i % 2 ? -1 : 1, hole: Math.min(long, (2.3 * long) / rise + .5) });
  }
  const top = flights.length; // 能上到第几层（从 0 数）
  /** 一块楼板：n 边形，挖掉楼梯口。 */
  const slab = (n: number, r: number, at: number, { off, side: s, way, long, hole }: Flight) => {
    const k = 1 / Math.cos(Math.PI / n); const [x0, x1] = [s * off - STAIR / 2, s * off + STAIR / 2]; const [z0, z1] = way > 0 ? [-long / 2, -long / 2 + hole] : [long / 2 - hole, long / 2];
    const shape = new THREE.Shape(Array.from({ length: n }, (_, q) => { const a = ((q + .5) * Math.PI * 2) / n; return new THREE.Vector2(Math.sin(a) * r * k, -Math.cos(a) * r * k); })); shape.holes.push(new THREE.Path([[x0, -z0], [x0, -z1], [x1, -z1], [x1, -z0]].map(([a, b]) => new THREE.Vector2(a, b))));
    const plank = new THREE.ExtrudeGeometry(shape, { depth: .14, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, at - .14, 0); const uv = plank.attributes.uv; for (let q = 0; q < uv.count; q += 1) uv.setXY(q, uv.getX(q) / 5, uv.getY(q) / 5); put(timber ? 'dark' : 'stone', plank);
    const block = (a: number, b: number, c: number, d: number) => { if (b - a < .02 || d - c < .02) return; blocks.add(...spot((a + b) / 2, (c + d) / 2), b - a, d - c, at, turn, at - .14).lip = true; };
    const cuts = [...new Set([-r, z0, z1, r, ...(n === 4 ? [] : [-.85, -.65, -.4, 0, .4, .65, .85].map((q) => q * r))])].filter((q) => Math.abs(q) <= r).sort((p, q) => p - q);
    for (let q = 1; q < cuts.length; q += 1) { const [c, d] = [cuts[q - 1], cuts[q]]; const near = c < 0 && d > 0 ? 0 : Math.min(Math.abs(c), Math.abs(d)); const w = n === 4 ? r : Math.min(r, Math.sqrt(Math.max(0, (r * (n < 10 ? k : 1)) ** 2 - near ** 2))); if (c >= z0 - .001 && d <= z1 + .001) { block(-w, x0, c, d); block(x1, w, c, d); } else block(-w, w, c, d); }
    // 楼梯口三面有栏杆。
    const low = way > 0 ? z1 : z0; const rail = (lx: number, lz: number, w: number, d: number) => { put('wood', boxOf(w, .08, d).translate(lx, at + .82, lz)); put('wood', boxOf(w, .06, d).translate(lx, at + .42, lz)); blocks.add(...spot(lx, lz), w, d, at + .9, turn, at); };
    for (const lx of [x0 - .04, x1 + .04]) { rail(lx, (z0 + z1) / 2, .07, z1 - z0); for (const lz of [z0 + .04, (z0 + z1) / 2, z1 - .04]) put('wood', boxOf(.09, .9, .09).translate(lx, at, lz)); } rail(s * off, low, STAIR, .07);
  };
  tiers.forEach(({ n, r, h, y: floor }, i) => {
    y = floor; const open = i <= top; const flight = flights[i]; const last = i === floors - 1; const next = tiers[i + 1]; const full = flight ? h + lift : h;
    if (open) {
      if (flight) { // 楼梯
        const { long, off, side: s, way } = flight; const face = turn + (way > 0 ? 0 : Math.PI); const at = place(...((): [number, number, number] => { const [px, pz] = spot(s * off, 0); return [px, y, pz]; })(), face); const paint: Paint = timber ? 'dark' : 'stone';
        chunk.weld(paint, wedge(STAIR, long, [0, .02], [0, full - .06]), at); const count = Math.round(full / .27); for (let q = 0; q < count; q += 1) chunk.weld(paint, boxOf(STAIR, .07, (long / count) * .8), new THREE.Matrix4().multiplyMatrices(at, place(0, (full * (q + .6)) / count - .05, long / 2 - ((q + .5) * long) / count)));
        const ramp = blocks.add(...spot(s * off, 0), STAIR, long, y + full, face, y, true); ramp.lip = true; slab(round ? n : next.n, Math.max(round ? r + .1 : r - .1, next.r + (timber ? 1.4 : -.05)), y + full, flight);
        if (timber && off > 1.7 && i) { put('wood', new THREE.CylinderGeometry(.34, .36, full, 12, 1, true).translate(0, y + full / 2, 0)); blocks.add(...spot(0, 0), .6, .6, y + full, turn, y); }
      } else { put('under', drum(n, r, r, .1, y + h - .1)); }
      if (timber && !i && r > 7) furnish(chunk, 'temple', place(x, 0, z, turn), y, Math.max(3.6, ((flight?.off ?? 3) - 1) * 2), r * 1.3, (lx, lz, w, d, high, low = 0) => blocks.add(...spot(lx, lz), w, d, y + high, turn, y + low));
    } else { put(body, drum(n, r, r, h, y)); solid(n, r + .1, y, y + h); }
    const faces = Math.min(n, 12); const wide = Math.min(1.7, r * .5);
    for (let q = 0; q < faces; q += 1) {
      const a = (q * Math.PI * 2) / faces; const span = 2 * r * Math.tan(Math.PI / faces); const door = q % Math.max(1, faces / 4) === 0; const at = (g: THREE.BufferGeometry, out = 0) => g.rotateY(a).translate(Math.sin(a) * (r + out), y, Math.cos(a) * (r + out));
      const bays = rooms ? rooms[Math.min(i, rooms.length - 1)] : Math.max(1, Math.min(7, Math.round(span / 3.1))) | 1; const bay = span / bays; const gap = Math.min(timber ? 1.7 : 1.3, timber ? Math.max(bay * .72, Math.min(1.1, bay * .9)) : span * .5); const high = Math.min(2.5, h * .8);
      if (open) { // 一面墙：有门的留出门洞，门洞上面补一段
        const wall = (u0: number, u1: number, v0: number, v1: number) => { const [mid, w] = [(u0 + u1) / 2, u1 - u0]; put(body, at(boxOf(w, v1 - v0, thick).translate(mid, v0, -thick / 2))); if (timber) put('white', at(boxOf(Math.max(.1, w - .3), Math.max(.1, v1 - v0 - .3), .04).translate(mid, v0 + .15, -thick - .01))); const out = r - thick / 2; blocks.add(...spot(Math.sin(a) * out + Math.cos(a) * mid, Math.cos(a) * out - Math.sin(a) * mid), w, thick, y + v1, turn + a, y + v0); };
        if (door) { wall(-span / 2, -gap / 2, 0, full); wall(gap / 2, span / 2, 0, full); wall(-gap / 2, gap / 2, high, full); for (const s of [1, -1]) put('dark', at(boxOf(.12, high, thick + .12).translate(s * (gap / 2 + .02), 0, -thick / 2))); put('dark', at(boxOf(gap + .2, .14, thick + .12).translate(0, high - .1, -thick / 2))); }
        else wall(-span / 2, span / 2, 0, full);
      }
      if (timber) { // 木构：一间一间，柱子、白墙、门窗，上面几层外面一圈平坐栏杆
        for (let b = 0; b <= bays; b += 1) put('wood', at(new THREE.CylinderGeometry(.2, .22, h, 8).translate(-span / 2 + b * bay, h / 2, .06)));
        for (let b = 0; b < bays; b += 1) {
          const cx = -span / 2 + (b + .5) * bay; const middle = b === (bays - 1) / 2; if (middle && door && open) continue; const entry = Math.abs(b - (bays - 1) / 2) <= (doors - 1) / 2; const hw = bay * (entry ? .72 : .6);
          if (!entry) put('white', at(boxOf(bay - .4, h * .8, .08).translate(cx, h * .06, .02))); if (built) put('dark', at(boxOf(entry ? hw : bay * .8, h * (entry ? .7 : .48), .06).translate(cx, h * (entry ? .04 : .22), .06))); else put('dark', at(boxOf(hw, h * (entry ? .7 : .4), .12).translate(cx, h * (entry ? .04 : .3), .06)));
          if (built && entry) for (const s of [-1, 1]) { const m = onFace(faces, r, q, cx + (s * hw) / 2, y + h * .04, .16, hw / 2, h * .7, 1); const name = `leaf-grand-${s < 0 ? 'l' : 'r'}`; kit(`${name}~far`, m); if (i < 3) fine(name, m); } else if (built) { const m = onFace(faces, r, q, cx, y, .1, bay, h, 1); kit('window-grand~far', m); if (i < 3) fine('window-grand', m); }
        }
        if (built && n <= 12) for (let b = 0; b <= bays; b += 1) if (b < bays || n === 4) fine('dou~far', onFace(faces, r, q, -span / 2 + b * bay, y + h - .04, .12, Math.min(1, bay * .8), .8, 1)); // 柱头上的斗拱
        put('wood', at(boxOf(span, .34, .4).translate(0, h - .36, .06))); put('wood', at(boxOf(span, .22, .34).translate(0, h * .84, .06)));
        if (i) {
          const out = open ? 1.3 : .95; const long = span + 2 * out * Math.tan(Math.PI / faces); for (const v of [.95, .5]) put('wood', at(boxOf(long, v > .9 ? .12 : .07, .12).translate(0, v, out))); for (let b = 0; b <= bays * 2; b += 1) put('wood', at(boxOf(.1, .95, .1).translate(-long / 2 + (b * long) / (bays * 2), 0, out)));
          if (built && n <= 12) for (let b = 0, m = Math.max(1, Math.round(span / 1.5)); b < m; b += 1) fine(i < 3 ? 'pingzuo' : 'dou~far', onFace(faces, r, q, -span / 2 + ((b + .5) * span) / m, y - .62, .1, .9, i < 3 ? 1 : .9, i < 3 ? 1.6 : 1.4));
          if (open) blocks.add(...spot(Math.sin(a) * (r + out), Math.cos(a) * (r + out)), long, .12, y + 1.05, turn + a, y);
        }
        continue;
      }
      if (built) { // 砖塔：墙上隐出柱子、额枋、栌斗；门是圆券，琉璃塔是叠涩收成的尖券
        const arch = look === 'glazed' ? 'gui' : 'quan'; const flat = skin === 'buddha'; const m = look === 'glazed' ? 1 : bays;
        if (!flat) { for (let b = 0; b <= m; b += 1) { const k = n === 4 || (b > 0 && b < m) ? 1 : .8; const lx = Math.max(-span / 2 + .17 * k, Math.min(span / 2 - .17 * k, -span / 2 + (b * span) / m)); mason('pilaster', onFace(faces, r, q, lx, y, 0, k * Math.min(1, span / m / 1.3), h - .22, 1)); mason('ludou', onFace(faces, r, q, lx, y + h - .22, 0, k * Math.min(1, span / m / 1.3), 1, 1)); } put(body, at(boxOf(span, .2, .1).translate(0, h - .44, .03))); }
        if (look === 'glazed') for (let b = 0, k = Math.max(2, Math.round(span / .72)); b < k; b += 1) mason('glaze-dou', onFace(faces, r, q, -span / 2 + ((b + .5) * span) / k, y + h - .36, 0, .95));
        const wide = open && door ? gap : Math.min(1.1, span * .34); const tall = open && door ? high : Math.min(2.1, h * .62); const deep = open && door ? thick : .12;
        if (open && door) { mason(arch, onFace(faces, r, q, 0, y + tall - wide * .62, -thick / 2, wide, wide, thick)); mason(`${arch}-face`, onFace(faces, r, q, 0, y + tall - wide * .62, .01, wide, wide)); if (i) { put(body, at(boxOf(gap, .75, .2).translate(0, 0, -.12))); const out = r - .12; blocks.add(...spot(Math.sin(a) * out, Math.cos(a) * out), gap, .2, y + .75, turn + a, y); } }
        else if (door || look === 'glazed') { const low = door ? 0 : h * .12; put('dark', at(boxOf(wide, tall - wide * .1, .02).translate(0, low, .01))); mason(arch, onFace(faces, r, q, 0, y + low + tall - wide * .62, deep / 2, wide, wide, deep)); for (const s of [1, -1]) put(body, at(boxOf(.12, tall - wide * .62, deep).translate(s * (wide / 2 + .06), low, deep / 2))); mason(`${arch}-face`, onFace(faces, r, q, 0, y + low + tall - wide * .62, deep, wide, wide)); }
        continue;
      }
      if (door && open) { if (i) { put(body, at(boxOf(gap, .75, .2).translate(0, 0, -.12))); const out = r - .12; blocks.add(...spot(Math.sin(a) * out, Math.cos(a) * out), gap, .2, y + .75, turn + a, y); } continue; } // 砖塔的门洞外面没有平坐，砌一道矮栏
      put('dark', boxOf(wide, h * (door ? .52 : .3), .14).translate(0, h * (door ? .06 : .3), 0).rotateY(a).translate(Math.sin(a) * r, y, Math.cos(a) * r));
    }
    y += h; const hole = flight ? r - thick : 0;
    if (timber) {
      const out = r + (round ? 2.6 : 1.9); const rise = last ? out * .72 : 1.5; const hollow = Boolean(flight);
      if (hollow) { const k = 1 / Math.cos(Math.PI / n); put('under', new THREE.RingGeometry((r - .02) * k, out * .98 * k, n, 1).rotateZ(Math.PI / n + Math.PI / 2).rotateX(Math.PI / 2).translate(0, y - .06, 0)); } else put('under', drum(n, out * .98, out * .98, .1, y - .1));
      const tip = last ? .3 : r * .84; const upTo = hollow && next ? Math.min(1, (out - next.r + .05) / (out - tip)) : 1; // 收到上一层墙皮为止，不然从楼里看得见
      put(eave, drum(n, out, out - (out - tip) * upTo, rise * upTo, y, hollow)); solid(n, out, y - .1, y + rise, y, last ? .3 : r * .84, hole);
      { const end = last ? .3 : r * .84; tiled(n, out, end, y, rise, next ? Math.min(1, (out - next.r + .05) / (out - end)) : 1); }
      y += last ? rise : rise * .8;
    } else { if (built && n <= 12) for (let q = 0; q < n; q += 1) { const tan = Math.tan(Math.PI / n); bits(look === 'glazed' ? 'corbel-glaze' : 'corbel').forEach(({ shape }) => { // 每边一段，越往外越长，转角正好对上
        const own = shape.clone(); own.userData = {}; const p = own.attributes.position; for (let i = 0; i < p.count; i += 1) p.setX(i, p.getX(i) * (2 * r * tan + 2 * p.getZ(i) * tan)); chunk.weld(eave, own, new THREE.Matrix4().multiplyMatrices(place(x, y, z, turn), new THREE.Matrix4().multiplyMatrices(place(0, 0, 0, (q * Math.PI * 2) / n), place(0, 0, r, 0, 1, 1.02)))); }); }
    for (let q = 0; q < 3; q += 1) { const wide = r + .3 + q * (look === 'glazed' ? .2 : .32); solid(n, wide, y, y + .22, y + .22, wide, hole); const e = built && n <= 12 ? wide - .1 : wide; if (flight) { const k = 1 / Math.cos(Math.PI / n); put(eave, drum(n, e, e, .22, y, true)); for (const [v, flip] of [[0, 1], [.22, -1]]) put(eave, new THREE.RingGeometry((r - .05) * k, e * k, n, 1).rotateZ(Math.PI / n + Math.PI / 2).rotateX((flip * Math.PI) / 2).translate(0, y + v, 0)); } else put(eave, drum(n, e, e, .22, y)); y += .22; } }
  });
  if (skirt && timber) { // 副阶：底层外面一圈廊子，一面坡的屋檐搭在塔身上
    const r = tiers[0].r; const ring = Math.min(side * .73 - .7, r + 3); const out = ring + 1.15; const low = base + 3.05; const rise = 1.35; const k = 1 / Math.cos(Math.PI / sides); const span = 2 * ring * Math.tan(Math.PI / sides); const m = Math.max(1, Math.round(span / 3.2)) | 1;
    put(eave, drum(sides, out, r - .02, rise, low, true)); put('under', new THREE.RingGeometry((r - .02) * k, out * .98 * k, sides, 1).rotateZ(Math.PI / sides + Math.PI / 2).rotateX(Math.PI / 2).translate(0, low - .06, 0)); solid(sides, out, low - .1, low + rise, low, r, r); tiled(sides, out, r, low, rise, 1);
    for (let q = 0; q < sides; q += 1) { const a = (q * Math.PI * 2) / sides; put('wood', boxOf(span, .34, .3).translate(0, low - .5, ring).rotateY(a)); for (let b = 0; b < m; b += 1) { const lx = -span / 2 + (b * span) / m; const [px, pz] = [Math.sin(a) * ring + Math.cos(a) * lx, Math.cos(a) * ring - Math.sin(a) * lx]; put('wood', new THREE.CylinderGeometry(.19, .22, 2.95, 10).translate(px, base + 1.475, pz)); blocks.add(...spot(px, pz), .42, .42, low, turn + a, base); if (built) { kit('footing~far', place(px, base, pz, a, .8, .8, .8)); fine('dou~far', place(px, low - .3, pz, a, .8, .6, .8)); } } }
  }
  if (near.length) detailAll(x, z, side / 2 + 2, near);
  // 台基四面的台阶，挡着别的东西的那面不修。
  const [run, edge] = [base / .8, side * .73]; let foot = spot(0, edge + run + .8);
  for (let q = 0; q < 4; q += 1) { const a = (q * Math.PI) / 2; const at = (d: number): [number, number] => spot(Math.sin(a) * d, Math.cos(a) * d); if (q && !blocks.free(...at(edge + run + .5), 1)) continue; for (let s = 0; s < 9; s += 1) { const [px, pz] = at(edge + ((s + .5) * run) / 9); chunk.weld('stone', boxOf(3, (base * (9 - s)) / 9, run / 9, 4), place(px, 0, pz, turn + a)); } if (built) flight((name, lx, ly, lz, way = 0, sx = 1, sy = 1, sz = 1) => { const m = place(lx, ly, lz, way, sx, sy, sz); detail(x, z, side, (bake) => bake.put(name, m)); }, ...at(edge), turn + a, 3, run, 0, base, 9); blocks.add(...at(edge + run / 2), 3, run + .1, base, turn + a, 0, true); if (!q) foot = at(edge + run + .8); }
  if (!timber) { put('ridge', drum(sides, side * .2, .2, side * .16 + 1, y)); y += side * .16 + 1; }
  if (built && chains) { // 刹上拉四条铁链到顶层檐角，链上也挂铃
    const end = tiers[floors - 1]; const eaves = end.r + 1.9; const low = end.y + end.h; const size = 1.1; kit('spire-yongning', place(0, y - .25, 0, 0, size, size, size));
    for (let q = 0; q < sides; q += 1) { const a = ((q + .5) * Math.PI * 2) / sides; const k = (eaves * .97) / Math.cos(Math.PI / sides); const [p, e] = [new THREE.Vector3(Math.sin(a) * .1, y + 3.9 * size, Math.cos(a) * .1), new THREE.Vector3(Math.sin(a) * k, low + .1, Math.cos(a) * k)]; const count = Math.ceil(p.distanceTo(e)); const along = (t: number) => p.clone().lerp(e, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * .7, 0));
      for (let b = 0; b < count; b += 1) { const [from, to] = [along(b / count), along((b + 1) / count)]; const way = to.clone().sub(from); const long = way.length(); way.divideScalar(long); const flat = new THREE.Vector3(-way.z, 0, way.x).normalize(); kit('chain', new THREE.Matrix4().makeBasis(way, flat.clone().cross(way), flat).setPosition(from.add(to).multiplyScalar(.5)).scale(new THREE.Vector3(long * 1.02, 1.6, 1.6))); if (b % 2) kit('bell', place(to.x, to.y - .04, to.z, a, .8, .8, .8)); } }
  } else if (built) kit(timber ? 'spire-gold' : 'spire-brick', place(0, y - .2, 0, 0, 1, timber ? 1 : 1.3, 1)); else put(timber ? 'gold' : 'ridge', new THREE.CylinderGeometry(.14, .55, 3.2, 8).translate(0, y + 1.4, 0));
  return { x, z, levels: tiers.slice(0, top + 1).map((tier) => tier.y), foot, half: side / 2, height: y };
}
