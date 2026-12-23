/** 走进城里：按城的数据把一整座城摆出来。每一片（一个坊、一座宫、一段墙）一块，走远了不画。 */
import * as THREE from 'three';
import { isLive, ringCenter, zoneRing, type City, type CityZone, type Point } from './city-model';
import { boxOf, Chunk, gateHouse, hall, houseShapes, makePaints, place, roof, seeded, tree, treeShapes, type Paint } from './walk-parts';
import { Blocks, gateWidth, inRing, runLength, SHRINK, toWalk, wallRuns, wards, type Run } from './walk-space';

export type WalkWorld = { group: THREE.Group; blocks: Blocks; runs: Run[]; waters: Point[][]; cull: (x: number, z: number, far: number) => void; dispose: () => void };
type Shapes = ReturnType<typeof makeShapes>;
const makeShapes = () => ({ house: houseShapes(), cap: houseShapes(['window'], 'plain', 6.5), row: houseShapes(['window', 'window', 'door', 'window', 'window'], 'window'), gate: houseShapes(['door'], 'door'), shop: houseShapes(['open', 'open', 'open']), tree: treeShapes(), box: boxOf(1, 1, 1, 1), wall: boxOf(9, 2, .4), pot: new THREE.LatheGeometry([[0, 0], [.26, 0], [.44, .35], [.4, .68], [.2, .86], [.25, .96]].map(([x, y]) => new THREE.Vector2(x, y)), 10), sack: new THREE.SphereGeometry(.45, 10, 7), cloth: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), flag: new THREE.PlaneGeometry(1, 1) });

let kept: { paints: Record<Paint, THREE.Material>; shapes: Shapes } | null = null;
/** 贴图和形状做一次，换步时接着用。 */
const stock = () => (kept ??= { paints: makePaints(), shapes: makeShapes() });

export function buildWorld(city: City, step: number): WalkWorld {
  const { paints, shapes } = stock();
  const group = new THREE.Group(); const blocks = new Blocks(); const runs = wallRuns(city, step); const random = seeded(977);
  const parts: Array<{ group: THREE.Group; ball: THREE.Sphere; always: boolean }> = [];
  const finish = (chunk: Chunk, always = false) => { const built = chunk.build(paints); if (!built.group.children.length) return; group.add(built.group); parts.push({ ...built, always }); };
  const own: THREE.BufferGeometry[] = [];
  /** 贴地的一块，贴图按米铺。 */
  const plate = (ring: Point[], y: number, name: Paint, unit = 22) => {
    const geometry = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2); const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / unit, uv.getY(i) / unit);
    const mesh = new THREE.Mesh(geometry, paints[name]); mesh.position.y = y; mesh.receiveShadow = true; own.push(geometry); group.add(mesh);
  };
  const strip = (x0: number, z0: number, x1: number, z1: number, y: number, name: Paint) => plate([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, name);

  // 地面：城外是野地，墙里是土路。
  const [bx, by, bw, bh] = city.box.map((value) => value / SHRINK); const wild = 900;
  strip(bx - wild, by - wild, bx + bw + wild, by + bh + wild, -.05, 'grass');
  city.walls.filter((wall) => isLive(wall, step) && wall.closed && !wall.inner && !wall.old).forEach((wall) => plate(wall.points.map(toWalk), 0, 'ground'));
  city.grounds?.filter((item) => isLive(item, step)).forEach((item) => plate(item.points.map(toWalk), 0, 'ground'));

  // 墙和门。
  const tallOf = { outer: 6.4, palace: 5.6, ward: 3, market: 3.2, fence: 2.8 }; const thickOf = { outer: 7, palace: 4, ward: 1, market: 1.1, fence: .8 };
  const wallPiece = (chunk: Chunk, run: Run, from: number, to: number) => {
    const whole = runLength(run); const length = to - from; if (length < .4) return;
    const [ux, uz] = [(run.b[0] - run.a[0]) / whole, (run.b[1] - run.a[1]) / whole]; const turn = -Math.atan2(uz, ux); const [high, thick] = [tallOf[run.kind], thickOf[run.kind]]; const mid = (from + to) / 2;
    const at = place(run.a[0] + ux * mid, 0, run.a[1] + uz * mid, turn);
    chunk.weld('earth', boxOf(length + (run.kind === 'outer' || run.kind === 'palace' ? 0 : .01), high, thick), at);
    if (run.kind === 'outer') { for (let k = 1.5; k < length; k += 3.4) for (const f of [1, -1]) chunk.weld('earth', boxOf(1.8, .9, .6).translate(k - length / 2, high, f * (thick / 2 - .3)), at); }
    else roof(chunk, new THREE.Matrix4().multiplyMatrices(at, place(0, high, 0)), length + (run.kind === 'ward' ? .6 : 1), thick + 1.1, run.kind === 'palace' ? 1 : .5, false);
    blocks.add(run.a[0] + ux * mid, run.a[1] + uz * mid, length, thick, high, turn);
  };
  const corner = new Set<string>();
  runs.forEach((run) => {
    const length = runLength(run); const heavy = run.kind === 'outer' || run.kind === 'palace';
    let chunk = new Chunk(); let from = 0;
    const doors = [...run.openings].sort((p, q) => p.at - q.at);
    const flush = () => { finish(chunk); chunk = new Chunk(); };
    const long = (a: number, b: number) => { const n = Math.max(1, Math.ceil((b - a) / 90)); for (let i = 0; i < n; i += 1) { wallPiece(chunk, run, a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n); if (heavy) flush(); } };
    doors.forEach((opening) => {
      const wide = gateWidth(opening); long(from, opening.at - wide / 2); from = opening.at + wide / 2;
      const t = opening.at / length; const turn = -Math.atan2(run.b[1] - run.a[1], run.b[0] - run.a[0]);
      const [gx, gz] = [run.a[0] + (run.b[0] - run.a[0]) * t, run.a[1] + (run.b[1] - run.a[1]) * t];
      gateHouse(chunk, blocks, gx, gz, turn, opening.kind, opening.passes, wide);
      // 门洞里和门前踩成土路。
      if (heavy) { const [ca, sa, deep] = [Math.cos(turn), Math.sin(turn), 17]; plate(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as Point[]).map(([p, q]) => [gx + p * wide * .46 * ca + q * deep * sa, gz - p * wide * .46 * sa + q * deep * ca] as Point), .008, 'ground'); }
      if (heavy) flush();
    });
    long(from, length);
    // 墙角补一块，城角起角楼。
    if (heavy) { const [x, z] = run.a; const key = `${Math.round(x)},${Math.round(z)}`; if (!corner.has(key)) { corner.add(key); const [high, thick] = [tallOf[run.kind], thickOf[run.kind] + 3]; chunk.weld('earth', boxOf(thick, high + .6, thick), place(x, 0, z)); blocks.add(x, z, thick, thick, high + 6); hall(chunk, null, x, high + .6, z, thick * .72, thick * .72, 2.8, 0, { base: .2, over: 1.3 }); } }
    flush();
  });

  const zones = city.zones.filter((zone) => isLive(zone, step)).map((zone) => ({ zone, ring: zoneRing(zone).map(toWalk) }));
  const boundsOf = (ring: Point[]) => { const xs = ring.map(([x]) => x); const zs = ring.map(([, z]) => z); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] as const; };
  const overlaps = (x: number, z: number, w: number, d: number, except?: CityZone) => zones.some(({ zone, ring }) => { if (zone === except || zone.back) return false; const [x0, z0, x1, z1] = boundsOf(ring); return x + w / 2 > x0 - 1.5 && x - w / 2 < x1 + 1.5 && z + d / 2 > z0 - 1.5 && z - d / 2 < z1 + 1.5; });

  const house = (chunk: Chunk, x: number, z: number, w: number, d: number, h: number, turn = 0, kind: 'house' | 'row' | 'gate' | 'shop' = 'house', skin: Paint = 'red') => { const at = place(x, 0, z, turn, w, h, d); chunk.put(`${kind}-${skin}`, shapes[kind].walls, skin, at); chunk.put(`${kind}-roof`, shapes[kind].roof, 'tile', at); };
  const lowWall = (chunk: Chunk, x: number, z: number, length: number, turn: number, high = 2) => { chunk.put('low', shapes.wall, 'earth', place(x, 0, z, turn, length / 9, high / 2, 1)); chunk.put('cap', shapes.cap.roof, 'tile', place(x, high - .28, z, turn, length * .9, .36, 1)); };
  /** 一户人家：矮墙围着，正房朝南，东西厢房。门朝 dir（1 南，-1 北）。人不进去，整块挡路。 */
  const home = (chunk: Chunk, x: number, z: number, w: number, d: number, dir: 1 | -1) => {
    const [e, f] = [w / 2 - .3, d / 2 - .3];
    lowWall(chunk, x, z - f, w, 0); lowWall(chunk, x, z + f, w, 0); lowWall(chunk, x - e, z, d - .8, Math.PI / 2); lowWall(chunk, x + e, z, d - .8, Math.PI / 2);
    const main = Math.min(w - 5, 9 + random() * 3);
    house(chunk, x + (random() - .5) * 1.2, z - f + 3.4, main, 4.9, 2.8 + random() * .5, 0, 'house', 'shop');
    if (random() < .85) house(chunk, x - e + 2.5, z + 2.1, d * .42, 3.4, 2.4, Math.PI / 2, 'house', 'shop');
    if (random() < .7) house(chunk, x + e - 2.5, z + 2.1, d * .42, 3.4, 2.4, -Math.PI / 2, 'house', 'shop');
    house(chunk, x + (random() - .5) * w * .3, z + dir * f, 3, 1.9, 2.5, dir > 0 ? 0 : Math.PI, 'gate', 'shop');
    if (random() < .45) tree(chunk, shapes.tree, random, x + (random() - .5) * 3, z + d * .2, .55 + random() * .3);
    blocks.add(x, z, w, d, 3.6);
  };

  // 坊：四面坊墙，里面十字街，一户挨一户。
  wards(city, step).forEach((cell) => {
    const [x0, z0, w, d] = [cell.x, cell.y, cell.w, cell.h].map((value) => value / SHRINK); const chunk = new Chunk();
    const lane = 5.4; const ring = 3.2; const cross = cell.sides === 'all';
    const colsOf = cross ? [[x0 + ring, x0 + w / 2 - lane / 2], [x0 + w / 2 + lane / 2, x0 + w - ring]] : [[x0 + ring, x0 + w - ring]];
    const rowsOf = [[z0 + ring, z0 + d / 2 - lane / 2, 1], [z0 + d / 2 + lane / 2, z0 + d - ring, -1]];
    for (const [zs, ze, dir] of rowsOf) for (const [xs, xe] of colsOf) {
      const nx = Math.max(1, Math.round((xe - xs) / 18.5)); const nz = Math.max(1, Math.round((ze - zs) / 15.5));
      for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) {
        const [hw, hd] = [(xe - xs) / nx, (ze - zs) / nz]; const [x, z] = [xs + (i + .5) * hw, zs + (k + .5) * hd];
        // 三排以上时，每两排之间留一条巷子。
        const alley = nz > 2 ? 1.6 : .3;
        if (overlaps(x, z, hw, hd)) continue;
        home(chunk, x, z, hw - .4, hd - alley, (k === (dir > 0 ? nz - 1 : 0) ? dir : k % 2 ? 1 : -1) as 1 | -1);
      }
    }
    if (cross) for (const [x, z] of [[x0 + w / 2 + 4.4, z0 + d / 2 + 4.4]]) if (!overlaps(x, z, 3, 3)) tree(chunk, shapes.tree, random, x, z, .8);
    finish(chunk);
  });

  /** 一处院落：围墙朝南开口，可以走进去；正殿和两厢。 */
  const court = (chunk: Chunk, x: number, z: number, w: number, d: number, grand: boolean) => {
    const [e, f] = [w / 2 - .4, d / 2 - .4]; const mouth = 4.6; const high = 2.8;
    const wall = (wx: number, wz: number, length: number, turn: number) => { lowWall(chunk, wx, wz, length, turn, high); blocks.add(wx, wz, length, .5, high, turn); };
    wall(x, z - f, w, 0); wall(x - e, z, d - 1, Math.PI / 2); wall(x + e, z, d - 1, Math.PI / 2);
    for (const s of [1, -1]) { const length = (w - mouth) / 2; wall(x + s * (mouth / 2 + length / 2), z + f, length, 0); chunk.weld('wood', boxOf(.36, 3.3, .36), place(x + s * mouth / 2, 0, z + f)); }
    roof(chunk, place(x, 3.3, z + f), mouth + 2, 3, 1.1, false);
    const big = Math.min(w * .56, 26);
    if (grand) hall(chunk, blocks, x, 0, z - f + 7.5, big, Math.min(9, d * .26), 3.8, 0, { over: 1.7, base: .8, columns: big > 15 });
    else { house(chunk, x, z - f + 6, big, 7, 3.4, 0, 'row'); blocks.add(x, z - f + 6, big + .6, 7.4, 5); }
    for (const s of [1, -1]) { house(chunk, x + s * (e - 4), z + d * .1, d * .42, 5, 2.8, (-s * Math.PI) / 2, 'row'); blocks.add(x + s * (e - 4), z + d * .1, 5.6, d * .42 + .6, 4.4); }
    if (random() < .7) for (const s of [1, -1]) tree(chunk, shapes.tree, random, x + s * w * .14, z + d * .16, .7 + random() * .3);
  };
  /** 一排排院落，中间留一条南北大道。 */
  const courts = (ring: Point[], zone: CityZone, road: number, grand: number, middle?: number) => {
    /** 大殿已经占了的地方不再放院子。 */
    const taken = (x: number, z: number, w: number, d: number) => { for (let i = 0; i <= 8; i += 1) for (let k = 0; k <= 8; k += 1) if (!blocks.free(x + (i / 8 - .5) * w, z + (k / 8 - .5) * d, 2)) return true; return false; };
    const [x0, z0, x1, z1] = boundsOf(ring); const cx = middle ?? (x0 + x1) / 2; const pad = 9; const street = 8;
    for (const s of [1, -1]) {
      const span = (s > 0 ? x1 - cx : cx - x0) - road / 2 - pad; const n = Math.max(1, Math.floor((span + street) / 50)); const w = (span + street) / n - street;
      const m = Math.max(1, Math.floor((z1 - z0 - pad * 2 + street) / 46)); const d = (z1 - z0 - pad * 2 + street) / m - street;
      for (let i = 0; i < n; i += 1) { const chunk = new Chunk(); for (let k = 0; k < m; k += 1) {
        const x = cx + s * (road / 2 + w / 2 + i * (w + street)); const z = z0 + pad + d / 2 + k * (d + street);
        if (![[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, b]) => inRing(ring, x + a * (w / 2 + 3), z + b * (d / 2 + 3))) || overlaps(x, z, w, d, zone) || taken(x, z, w, d)) continue;
        court(chunk, x, z, w, d, random() < grand);
      } finish(chunk); }
    }
  };
  const palace = (ring: Point[], zone: CityZone) => {
    const [x0, z0, x1, z1] = boundsOf(ring); const door = city.walk?.gates?.find((gate) => isLive(gate, step) && Math.abs(gate.at[1] / SHRINK - z1) < 6 && gate.at[0] / SHRINK > x0 && gate.at[0] / SHRINK < x1);
    // 正殿对着正门。
    const cx = door ? door.at[0] / SHRINK : (x0 + x1) / 2; const deep = z1 - z0; const road = Math.min(96, (x1 - x0) * .34);
    // 中轴：前面最大的一座重檐大殿，后面几座依次小一些，前头都是空场。
    const count = Math.max(1, Math.min(4, Math.round(deep / 68))); const main = Math.min(58, road * .66);
    for (let i = 0; i < count; i += 1) {
      const chunk = new Chunk(); const k = [1, .8, .66, .56][i]; const z = z1 - deep * ((i + .62) / (count + .12)); const w = main * k;
      hall(chunk, blocks, cx, 0, z, w, w * .4, 6.2 * (.6 + k * .4), 0, { tiers: i < 2 ? 2 : 1, base: 2.6 * k, over: 3 });
      for (const f of [1, -1]) for (const s of [1, -1]) { for (let q = 0; q < 7; q += 1) chunk.weld('stone', boxOf(3.4, (2.6 * k * (7 - q)) / 7, .45, 4), place(cx + s * w * .22, 0, z + f * (w * .2 + 2.1 + q * .45))); blocks.add(cx + s * w * .22, z + f * (w * .2 + 3.4), 3.4, 3.3, 2.6 * k); }
      for (const s of [1, -1]) { const wing = Math.min(16, w * .34); if (cx + s * (w / 2 + 10 + wing) < x1 - 6 && cx + s * (w / 2 + 10 + wing) > x0 + 6) hall(chunk, blocks, cx + s * (w / 2 + 9 + wing / 2), 0, z + 2, wing, 8, 4, 0, { base: 1.4 * k, over: 1.6 }); }
      finish(chunk);
    }
    courts(ring, zone, road, .8, cx);
  };

  /** 市：井字街隔成九块，每块四边都是朝街的铺子；中间一块是市楼。 */
  const market = (ring: Point[]) => {
    const [x0, z0, x1, z1] = boundsOf(ring); const street = 9; const pad = 6.5; const cloths = [0xa3392c, 0x35606e, 0xc99a3f, 0x6d7d4a, 0xd9c9a3]; const pots = [0x8c5a3a, 0x5f6b52, 0xb58a56, 0x6b4a35]; const sacks = [0xcdb88c, 0xb99f70, 0xd8c8a2];
    const cut = (a: number, b: number) => { const [p, q] = [a + (b - a) / 3, a + ((b - a) * 2) / 3]; return [[a + pad, p - street / 2], [p + street / 2, q - street / 2], [q + street / 2, b - pad]]; };
    cut(x0, x1).forEach(([xa, xb], i) => cut(z0, z1).forEach(([za, zb], j) => {
      const chunk = new Chunk(); const [cx, cz, w, d] = [(xa + xb) / 2, (za + zb) / 2, xb - xa, zb - za];
      if (i === 1 && j === 1) {
        // 市楼：管市的官员在这里击鼓开市、散市。
        chunk.weld('stone', boxOf(20, .8, 20, 4), place(cx, 0, cz)); chunk.weld('earth', boxOf(13, 6, 13), place(cx, .8, cz)); blocks.add(cx, cz, 20, 20, 7);
        hall(chunk, null, cx, 6.8, cz, 10, 10, 3.8, 0, { bays: 3, base: .4, over: 2, tiers: 2 });
        for (const a of [1, -1]) for (const b of [1, -1]) tree(chunk, shapes.tree, random, cx + a * (w / 2 - 4), cz + b * (d / 2 - 4), 1);
        finish(chunk); return;
      }
      const row = (turn: number, length: number, off: number, inset: number) => {
        const [fx, fz] = [Math.sin(turn), Math.cos(turn)]; const [sx, sz] = [Math.cos(turn), -Math.sin(turn)]; const n = Math.max(1, Math.round((length - inset * 2) / 9.4)); const w1 = (length - inset * 2) / n;
        const spot = (along: number, out: number) => [cx + sx * along + fx * out, cz + sz * along + fz * out] as const;
        for (let k = 0; k < n; k += 1) {
          const along = -length / 2 + inset + (k + .5) * w1; const [x, z] = spot(along, off - 3.3); const tall = 3 + random() * .5;
          house(chunk, x, z, w1 - .5, 6.2, tall, turn, 'shop', 'shop');
          if (random() < .25) { const at = place(x, tall * .95, z, turn, w1 * .72, 2.4, 4.4); chunk.put('row-shop', shapes.row.walls, 'shop', at); chunk.put('row-roof', shapes.row.roof, 'tile', at); }
          const color = cloths[Math.floor(random() * 5)];
          if (random() < .7) {
            const [ax, az] = spot(along, off + 1); chunk.put('cloth', shapes.cloth, 'tint', new THREE.Matrix4().multiplyMatrices(place(ax, 2.5, az, turn), new THREE.Matrix4().makeRotationX(.24)).multiply(place(0, 0, 0, 0, w1 * .7, 1, 2.3)), color);
            for (const s of [1, -1]) { const [px, pz] = spot(along + s * w1 * .33, off + 1.95); chunk.put('stick', shapes.box, 'dark', place(px, 0, pz, turn, .09, 2.24, .09)); }
            const [tx, tz] = spot(along, off + 1); chunk.put('stick', shapes.box, 'dark', place(tx, 0, tz, turn, w1 * .62, .85, 1)); blocks.add(tx, tz, w1 * .64, 1.1, .9, turn);
            for (let q = -.27; q < .28; q += .065) { const [gx, gz] = spot(along + q * w1, off + .9 + random() * .3); if (random() < .5) { const s = .4 + random() * .25; chunk.put('pot', shapes.pot, 'tint', place(gx, .85, gz, 0, s, s, s), pots[Math.floor(random() * 4)]); } else chunk.put('sack', shapes.sack, 'tint', place(gx, 1, gz, random() * 3, .55, .38, .5), sacks[Math.floor(random() * 3)]); }
          }
          for (let q = 0; q < 3; q += 1) { const [gx, gz] = spot(along + (random() - .5) * w1 * .9, off + .5 + random() * .3); if (random() < .5) { const s = .8 + random() * .4; chunk.put('pot', shapes.pot, 'tint', place(gx, 0, gz, 0, s, s, s), pots[Math.floor(random() * 4)]); } else chunk.put('sack', shapes.sack, 'tint', place(gx, .28, gz, random() * 3, .95, .7, .8), sacks[Math.floor(random() * 3)]); }
          // 幌子只有颜色，不写店名。
          if (random() < .5) { const [px, pz] = spot(along + w1 * .44, off + 1.2); chunk.put('stick', shapes.box, 'dark', place(px, 0, pz, turn, .1, 5.4, .1)); const [qx, qz] = spot(along + w1 * .44, off + 1.7); chunk.put('flag', shapes.flag, 'tint', place(qx, 4, qz, turn + Math.PI / 2, .85, 2.5, 1), cloths[Math.floor(random() * 4)]); blocks.add(px, pz, .2, .2, 5.4); }
        }
      };
      row(0, w, d / 2, 0); row(Math.PI, w, d / 2, 0); row(Math.PI / 2, d, w / 2, 7); row(-Math.PI / 2, d, w / 2, 7);
      blocks.add(cx, cz, w + .4, d + .4, 5);
      if (random() < .8) tree(chunk, shapes.tree, random, cx, cz, .9);
      finish(chunk);
    }));
  };

  const waters: Point[][] = [];
  zones.forEach(({ zone, ring }) => {
    if (['palace', 'court', 'market', 'temple'].includes(zone.kind)) plate(ring, .012, 'ground');
    const [x0, z0, x1, z1] = boundsOf(ring); const [cx, cz] = ringCenter(ring); const chunk = new Chunk(); const build = zone.build ?? '';
    if (zone.kind === 'palace') palace(ring, zone);
    else if (zone.kind === 'court') courts(ring, zone, 16, .35);
    else if (zone.kind === 'market') market(ring);
    else if (zone.kind === 'water') {
      waters.push(ring); plate(ring, .04, 'water');
      ring.filter((_, i) => i % 2 === 0).forEach(([x, z]) => { const [dx, dz] = [x - cx, z - cz]; const r = Math.hypot(dx, dz); const [tx, tz] = [x + (dx / r) * (4 + random() * 5), z + (dz / r) * (4 + random() * 5)]; if (blocks.free(tx, tz, 3)) tree(chunk, shapes.tree, random, tx, tz, .8 + random() * .4); });
    } else if (build === 'pagoda') {
      // 砖塔：七层，一层比一层小。
      const side = Math.min(25, (x1 - x0) * .42, (z1 - z0) * .56); let y = 0; chunk.weld('stone', boxOf(side * 1.5, 3, side * 1.5, 4), place(cx, 0, cz)); blocks.add(cx, cz, side * 1.5, side * 1.5, 60); y = 3;
      for (let i = 0; i < 7; i += 1) { const w = side * (1 - i * .095); const h = 6.6 - i * .5; chunk.weld('earth', boxOf(w, h, w, 5), place(cx, y, cz)); for (let q = 0; q < 4; q += 1) chunk.weld('dark', boxOf(1.7, 2.7, .12), place(cx + (Math.sin((q * Math.PI) / 2) * w) / 2, y + .6, cz + (Math.cos((q * Math.PI) / 2) * w) / 2, (q * Math.PI) / 2)); y += h; for (let q = 0; q < 3; q += 1) { chunk.weld('earth', boxOf(w + .8 + q * .7, .24, w + .8 + q * .7, 5), place(cx, y, cz)); y += .24; } }
      chunk.weld('ridge', new THREE.ConeGeometry(side * .34, 4, 4).rotateY(Math.PI / 4).translate(0, 2, 0), place(cx, y, cz)); chunk.weld('ridge', new THREE.CylinderGeometry(.25, .7, 3.4, 8).translate(0, 5, 0), place(cx, y, cz));
      for (let i = 0; i < 8; i += 1) { const [tx, tz] = [cx + (i % 2 ? 1 : -1) * (side * .75 + 3.5), z0 + 5 + ((z1 - z0 - 10) * Math.floor(i / 2)) / 3]; if (tx > x0 + 2 && tx < x1 - 2) tree(chunk, shapes.tree, random, tx, tz, .9); }
    } else if (zone.kind === 'garden') for (let i = 0; i < 160; i += 1) { const [x, z] = [x0 + random() * (x1 - x0), z0 + random() * (z1 - z0)]; if (inRing(ring, x, z)) tree(chunk, shapes.tree, random, x, z, .7 + random() * .5); }
    finish(chunk);
  });

  // 中轴大街：两边水沟，沟边种槐树；过街口留空。
  if (city.axis && isLive(city.axis, step)) {
    const [[ax, az0], [, az1]] = city.axis.points.map(toWalk); const cells = wards(city, step).map((cell) => [cell.x / SHRINK, cell.y / SHRINK, (cell.x + cell.w) / SHRINK, (cell.y + cell.h) / SHRINK]);
    const beside = cells.filter(([x0, z0, x1]) => z0 > az0 - 5 && (Math.abs(x0 - ax) < 24 || Math.abs(x1 - ax) < 24));
    const half = Math.min(...beside.map(([x0, , x1]) => Math.min(Math.abs(x0 - ax), Math.abs(x1 - ax))));
    beside.forEach(([x0, z0, , z1]) => { const s = x0 > ax ? 1 : -1; const chunk = new Chunk(); const mid = (z0 + z1) / 2;
      for (const [from, to] of [[z0, mid - 4], [mid + 4, z1]]) { const length = to - from; for (const e of [-.7, .7]) chunk.weld('stone', boxOf(.28, .2, length, 4), place(ax + s * (half - 1.9 + e), 0, (from + to) / 2)); chunk.weld('water', boxOf(1.15, .04, length), place(ax + s * (half - 1.9), 0, (from + to) / 2)); for (let z = from + 3; z < to - 1; z += 9) { tree(chunk, shapes.tree, random, ax + s * (half - 4.2), z, .95 + random() * .25); blocks.add(ax + s * (half - 4.2), z, .5, .5, 4.6); } }
      finish(chunk); });
    // 城门外接一条大路。
    strip(ax - 10, az1 + 6, ax + 10, az1 + 500, .005, 'ground');
  }
  // 废掉的旧墙：断断续续的土垄。
  city.walls.filter((wall) => isLive(wall, step) && wall.old).forEach((wall) => { const ring = wall.points.map(toWalk); (wall.closed ? ring : ring.slice(0, -1)).forEach((a, i) => { const b = ring[(i + 1) % ring.length]; const length = Math.hypot(b[0] - a[0], b[1] - a[1]); const turn = -Math.atan2(b[1] - a[1], b[0] - a[0]); let chunk = new Chunk();
    for (let at = 4; at < length; at += 9) { if (random() < .28) continue; const t = at / length; const [x, z, w, h, d] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 5 + random() * 6, 1 + random() * 3.6, 3 + random() * 3]; if (overlaps(x, z, w, w)) continue; chunk.weld('earth', boxOf(w, h, d), place(x, -.1, z, turn + (random() - .5) * .3)); blocks.add(x, z, w, d, h, turn); if (at % 90 < 9) { finish(chunk); chunk = new Chunk(); } }
    finish(chunk); }); });
  // 城外和荒地上散着的树。
  const live = city.walls.filter((wall) => isLive(wall, step) && wall.closed && !wall.old && !wall.inner).map((wall) => wall.points.map(toWalk)); const cells = new Map<string, Chunk>();
  for (let i = 0; i < 900; i += 1) { const [x, z] = [bx - 130 + random() * (bw + 260), by - 130 + random() * (bh + 260)]; if (live.some((ring) => inRing(ring, x, z)) || overlaps(x, z, 16, 16) || !blocks.free(x, z, 9) || (city.axis && Math.abs(x - city.axis.points[0][0] / SHRINK) < 16)) continue; const key = `${Math.floor(x / 160)},${Math.floor(z / 160)}`; if (!cells.has(key)) cells.set(key, new Chunk()); tree(cells.get(key)!, shapes.tree, random, x, z, .7 + random() * .6); blocks.add(x, z, .5, .5, 4); }
  cells.forEach((chunk) => finish(chunk));

  return {
    group, blocks, runs, waters,
    cull: (x, z, far) => parts.forEach((part) => { part.group.visible = part.always || Math.hypot(part.ball.center.x - x, part.ball.center.z - z) - part.ball.radius < far; }),
    dispose: () => { group.traverse((node) => { if (node instanceof THREE.InstancedMesh) node.dispose(); else if (node instanceof THREE.Mesh && node.userData.own) node.geometry.dispose(); }); own.forEach((geometry) => geometry.dispose()); group.removeFromParent(); },
  };
}
export const disposeStock = () => { if (!kept) return; Object.values(kept.paints).forEach((paint) => { (paint as THREE.MeshStandardMaterial).map?.dispose(); paint.dispose(); }); kept = null; };
