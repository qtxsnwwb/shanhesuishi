/** 能划的小船：靠岸停着，人走到跟前就能上去，站在船尾摇橹。船撑不进桥墩、石岸，桥太低时人自己蹲下。
 *  船的样子是示意，照平底小船做；为了好玩，划得比真的摇橹快。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hue, massed, type Paint } from './walk-parts';
import { pieces } from './walk-props';
import { ASIDE, FLOOR, PIVOT, RAISE, SEAT, SHAFT, swing } from './walk-row';
import type { Craft } from './walk-river';
import type { WalkWorld } from './walk-world';

/** 船长、宽一半，米；人蹲下以后，桥洞至少要多高；站直了要多高。 */
export const HALF = 2.2; const BEAM = .66; export const DUCK = .85; const UPRIGHT = 2;
/** 船比水面那一层抬多高：水面画得比零高一点。 */ const RIDE = .07;
/** 往前、按住 Shift、往后，每秒几米；转舵每秒几弧度。 */ const PACE = 2.8; const HASTE = 5.2; const ASTERN = 1.3; const VEER = .85;
/** 水面那一层的高度：脚放得很低去问，桥底下问到的是水面。 */ const DEEP = -2.4;
export type Punt = { x: number; z: number; /** 船头朝哪，0 朝南，和人的朝向一套。 */ turn: number; level: number; phase: number; speed: number; spin: number };
type Water = Pick<WalkWorld, 'water' | 'wet' | 'above' | 'ground' | 'blocks' | 'streams' | 'lakes' | 'bridges' | 'quays' | 'pass' | 'silty'>;
/** 土岸的湖塘，看得见的水从岸线往里收一两米（walk-river.ts），收进去的那一圈是泥滩和草：船身离岸线至少这么远。 */ const MUD = 1.8;
/** 船身上要看的点：顺着船身、离中线多远。 */
const RIM: Array<[number, number]> = [[2.15, 0], [2.1, .4], [2.1, -.4], [1.3, BEAM], [1.3, -BEAM], [.4, BEAM], [.4, -BEAM], [-.5, BEAM], [-.5, -BEAM], [-1.4, BEAM], [-1.4, -BEAM], [-2.1, .46], [-2.1, -.46], [-2.15, 0]];

/** 桥洞里：碰没碰着木桩、桥墩；石梁小桥底下石柱一排挨一排，船过不去。 */
const pierAt = (world: Water, x: number, z: number) => world.bridges.some(({ x: bx, z: bz, turn, length, wide, beam, piers }) => { const [dx, dz] = [x - bx, z - bz]; const across = dx * Math.sin(turn) + dz * Math.cos(turn); if (Math.abs(across) > wide / 2 + .5) return false; const along = Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)); return along < length / 2 && Boolean(beam || (piers && Math.abs(along - piers.off) < piers.half + .05)); });
/** 船停在这里碰着什么没有：碰着几处，往哪边让（米），该往哪边偏头。others 是别的船。 */
export function bumps(world: Water, x: number, z: number, turn: number, others: (x: number, z: number) => boolean = () => false): { n: number; ax: number; az: number; veer: number } {
  const [s, c] = [Math.sin(turn), Math.cos(turn)]; let [n, ax, az, veer] = [0, 0, 0, 0];
  for (const [l, m] of RIM) {
    const [px, pz] = [x + s * l + c * m, z + c * l - s * m]; const y = world.ground(px, pz, DEEP); let ok = world.water(px, pz) && !world.blocks.hits(px, y + .3, pz, .02) && !world.blocks.hits(px, y + DUCK - .1, pz, .02) && !others(px, pz);
    if (ok && !world.wet(px, pz)) { const roof = world.above(px, pz, y); ok = roof < Infinity && roof - y >= DUCK && !pierAt(world, px, pz); }
    if (ok && world.silty?.(px, pz)) { const [a, b] = Math.abs(l) > 2 ? [Math.sign(l) * MUD, Math.sign(m) * MUD * .5] : [0, Math.sign(m) * MUD]; ok = world.water(px + s * a + c * b, pz + c * a - s * b); }
    if (ok) continue; n += 1; const [ox, oz] = [-(s * l * .5 + c * m), -(c * l * .5 - s * m)]; const long = Math.hypot(ox, oz) || 1; ax += ox / long; az += oz / long; veer += (l * m < 0 ? 1 : l * m > 0 ? -1 : 0) * Math.abs(l) / HALF;
  }
  const long = Math.hypot(ax, az) || 1; return { n, ax: ax / long, az: az / long, veer: n ? veer / n : 0 };
}
/** 从船上能踩到哪块岸：离人最近的一处空地。 */
export function bank(world: Water & Pick<WalkWorld, 'height'>, one: Pick<Punt, 'x' | 'z' | 'turn' | 'level'>): [number, number] | null {
  const [s, c] = [Math.sin(one.turn), Math.cos(one.turn)]; let best: [number, number] | null = null; let near = Infinity;
  for (const l of [-1.8, -.9, 0, .9, 1.8]) for (const side of [1, -1]) for (let r = 1.1; r <= 4; r += .3) {
    const [x, z] = [one.x + s * l + c * side * r, one.z + c * l - s * side * r]; const gap = Math.hypot(x - one.x - s * SEAT, z - one.z - c * SEAT) + r; if (gap >= near || world.water(x, z)) continue;
    const y = Math.max(world.ground(x, z, one.level + 1.4), world.blocks.floor(x, z, one.level + 1.4)); if (y - one.level > 1.6 || (one.level < -.5 && y - one.level < .15) /* 水比岸低的河，不踩水边的烂泥 */ || !world.blocks.free(x, z, .45)) continue; best = [x, z]; near = gap;
  }
  return best;
}
/** 哪里停着船：沿着岸隔一段一条，船身顺着岸，人从岸上够得着。小水塘、窄沟不放。 */
export function moorings(world: Water & Pick<WalkWorld, 'height'>, taken: (x: number, z: number) => boolean = () => false): Punt[] {
  const list: Punt[] = []; const clear = (x: number, z: number, gap: number) => list.every((one) => Math.hypot(one.x - x, one.z - z) > gap);
  /** 从岸边一点往水里挪，挪到船身刚好放得下。 */
  const dock = (x: number, z: number, way: number, nx: number, nz: number, gap: number, outs: number[]) => {
    for (let off = .85; off < 3.6; off += .25) { let [px, pz] = [x + nx * off, z + nz * off]; if (!clear(px, pz, gap)) return false; if (bumps(world, px, pz, way, taken).n || [-7, -2.6, 0, 2.6, 7].some((l) => !world.wet(px + Math.sin(way) * l, pz + Math.cos(way) * l))) continue; // 桥底下、紧挨着桥都不停
      // 湖边的泥滩会漫进水里一两米，再往外让一截，船才不像搁在滩上
      const out = outs.find((d) => off + d < 3 /* 再远人从岸上够不着 */ && !bumps(world, px + nx * d, pz + nz * d, way, taken).n && bank(world, { x: px + nx * d, z: pz + nz * d, turn: way, level: world.ground(px + nx * d, pz + nz * d, DEEP) })) ?? 0; px += nx * out; pz += nz * out;
      const level = world.ground(px, pz, DEEP); const one: Punt = { x: px, z: pz, turn: way, level, phase: (px * 7.1 + pz * 3.7) % 6, speed: 0, spin: 0 }; if (!bank(world, one)) continue; if (!world.pass(px, pz, px, pz, level)) return false; /* 人走不到的地界外头不停 */ list.push(one); return true; }
    return false;
  };
  const walk = (line: Array<[number, number]>, visit: (x: number, z: number, way: number, s: number) => void) => { let sum = 0; for (let i = 1; i < line.length; i += 1) { const [[ax, az], [bx, bz]] = [line[i - 1], line[i]]; const long = Math.hypot(bx - ax, bz - az); const way = Math.atan2(bx - ax, bz - az); for (let s = 0; s < long; s += 4) visit(ax + ((bx - ax) * s) / long, az + ((bz - az) * s) / long, way, sum + s); sum += long; } return sum; };
  for (const { line, half } of [...(world.quays ?? []), ...world.streams]) { if (half < 1.9) continue; walk(line, (x, z, way, s) => { const side = Math.floor(s / 70) % 2 ? 1 : -1; const [nx, nz] = [Math.cos(way) * side, -Math.sin(way) * side]; dock(x - nx * half, z - nz * half, way, nx, nz, 55, [.4]); }); }
  for (const ring of world.lakes) {
    const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)]; if (Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) < 30) continue;
    const area = ring.reduce((sum, [x, z], i) => { const [px, pz] = ring[(i + ring.length - 1) % ring.length]; return sum + px * z - x * pz; }, 0); let n = 0;
    walk([...ring, ring[0]], (x, z, way) => { if (n > 11) return; const side = area > 0 ? 1 : -1; const [nx, nz] = [-Math.cos(way) * side, Math.sin(way) * side]; if (world.water(x - nx * 1.2, z - nz * 1.2) || !world.water(x + nx * 1.2, z + nz * 1.2)) return; if (dock(x, z, way, nx, nz, 90, [1.6, 1, .5])) n += 1; });
  }
  return list;
}

/** 下载不到零件时的样子：几块板拼的一条平底船。 */
const rough = () => { const paint = (g: THREE.BufferGeometry, hex: number) => { const k = new THREE.Color(hex); const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [k.r, k.g, k.b]).flat(), 3)); g.deleteAttribute('uv'); return g; }; const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex); return mergeGeometries([box(1.1, .3, 4.2, 0, .02, 0, 0x8f6c44), box(.08, .5, 4.3, .58, .12, 0, 0x6b4a2e), box(.08, .5, 4.3, -.58, .12, 0, 0x6b4a2e), box(1.2, .5, .1, 0, .16, 2.15, 0x5e432e), box(1.2, .5, .1, 0, .16, -2.15, 0x5e432e), box(1.1, .05, .3, 0, .3, 1.1, 0x8a6844)])!; };
const stick = () => { const g = new THREE.CylinderGeometry(.025, .04, 3.7, 6); g.translate(0, -.55, 0); g.rotateX(Math.PI / 2 + .54); return g; };

/** 别的船只要给出位置和大小。 */
type Other = { x: number; z: number; turn: number; size: number };
export type Punts = ReturnType<typeof makePunts>;
export function makePunts(world: WalkWorld, others: () => Other[], still: boolean) {
  const group = new THREE.Group(); const own: Array<{ dispose: () => void }> = [];
  /** 这一点在不在别人的船里；大船长十七米，小船五六米。 */
  const inOther = (x: number, z: number) => others().some(({ x: ox, z: oz, turn, size }) => { const [dx, dz] = [x - ox, z - oz]; const [long, wide] = size > 3 ? [8.7, 1.9] : [2.9 * size, .85 * size]; if (Math.abs(dx) + Math.abs(dz) > long + wide + 1) return false; const [c, s] = [Math.cos(turn), Math.sin(turn)]; return Math.abs(dx * c - dz * s) < long && Math.abs(dx * s + dz * c) < wide; });
  const inPunt = (x: number, z: number, but: Punt | null) => list.some((one) => { if (one === but) return false; const [dx, dz] = [x - one.x, z - one.z]; if (Math.abs(dx) + Math.abs(dz) > 3.4) return false; const [s, c] = [Math.sin(one.turn), Math.cos(one.turn)]; return Math.abs(dx * s + dz * c) < HALF && Math.abs(dx * c - dz * s) < BEAM; });
  const list: Punt[] = []; list.push(...moorings(world, inOther));

  // ---- 样子 ----  停着的一批，远处用省面的；人划着的那条单独一份，影子图不是每帧都画，动着的船不投影。
  type Part = { shape: THREE.BufferGeometry; paint: THREE.Material }; const dress = (name: string, far = false): Part[] => pieces(name, far).map(({ paint, shape }) => ({ shape, paint: massed(shape.attributes.color ? hue(world.paints[paint as Paint]) : world.paints[paint as Paint]) }));
  const built = pieces('punt').length > 0; let plain: THREE.Material | null = null; if (!built) { plain = new THREE.MeshStandardMaterial({ roughness: .9, vertexColors: true }); own.push(plain); }
  const spare = (shape: THREE.BufferGeometry): Part[] => { own.push(shape); return [{ shape, paint: plain! }]; };
  const tint = (g: THREE.BufferGeometry) => { g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [.42, .28, .16]).flat(), 3)); return g; };
  const [hull, hullFar, oar] = built ? [dress('punt'), dress('punt', true), dress('punt-oar')] : [spare(rough()), [], spare(tint(stick()))];
  const batch = (parts: Part[], n: number, shadow: boolean) => parts.map(({ shape, paint }) => { const mesh = new THREE.InstancedMesh(shape, paint, Math.max(1, n)); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh); own.push(mesh); return mesh; });
  const n = list.length; const fleet = { near: batch(hull, n, true), far: batch(hullFar, n, false), oars: batch(oar, n, true), mine: batch(hull, 1, false), sculls: batch(oar, 1, false) };
  const [matrix, sway, pos, spin, one1, tilt] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), new THREE.Euler()]; const [up, across, own1] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Quaternion()];
  const lift = (one: Punt, now: number) => (still ? 0 : Math.sin(now * .0011 + one.phase) * .018);

  let mine: Punt | null = null; let [beat, effort, low, rowed] = [0, 0, 0, 0];
  const seatOf = (one: Punt): [number, number] => [one.x + Math.sin(one.turn) * SEAT + Math.cos(one.turn) * ASIDE, one.z + Math.cos(one.turn) * SEAT - Math.sin(one.turn) * ASIDE];
  /** 头顶的桥板离水面多高。 */
  const roofAt = (one: Punt) => { let high = Infinity; for (const l of [-2, -1.4, -.8, 0, .9]) { const [x, z] = [one.x + Math.sin(one.turn) * l, one.z + Math.cos(one.turn) * l]; high = Math.min(high, world.above(x, z, one.level) - one.level); } return high; };
  const draw = (now: number, x: number, z: number) => {
    const all = [...fleet.near, ...fleet.far, ...fleet.oars, ...fleet.mine, ...fleet.sculls]; all.forEach((mesh) => { mesh.count = 0; });
    list.forEach((one) => { const gap = Math.hypot(one.x - x, one.z - z); if (gap > 190) return; const t = now * .001 + one.phase;
      matrix.compose(pos.set(one.x, one.level + RIDE + lift(one, now), one.z), spin.setFromEuler(tilt.set(still ? 0 : Math.sin(t * .7) * .008, one.turn, still ? 0 : Math.sin(t * .9) * .014 + (one === mine ? Math.sin(beat) * .02 * effort : 0), 'YXZ')), one1);
      const set = one === mine ? fleet.mine : gap > 26 && fleet.far.length ? fleet.far : fleet.near; set.forEach((mesh) => { mesh.setMatrixAt(mesh.count, matrix); mesh.count += 1; }); if (set === fleet.far) return;
      // 橹：架在船尾的短桩上，左右摆，摆到头绕自己翻一下水。
      const { side, roll } = swing(one === mine ? { beat, effort } : null); sway.makeRotationFromQuaternion(spin.setFromAxisAngle(up, side).multiply(own1.setFromAxisAngle(across, one === mine ? -RAISE : 0)).multiply(own1.setFromAxisAngle(SHAFT, roll))).setPosition(PIVOT); const to = one === mine ? fleet.sculls : fleet.oars; to.forEach((mesh) => { mesh.setMatrixAt(mesh.count, sway.clone().premultiply(matrix)); mesh.count += 1; }); });
    all.forEach((mesh) => { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; });
  };
  return {
    group, list, get mine() { return mine; }, seatOf, /** 舱板离水面多高。 */ floor: FLOOR + RIDE,
    /** 跟前有没有能上的船。 */
    near: (x: number, z: number, foot: number): Punt | null => { let [best, gap] = [null as Punt | null, 3.4]; for (const one of list) { if (Math.abs(foot - one.level) > 1.8) continue; const [dx, dz] = [x - one.x, z - one.z]; if (Math.abs(dx) + Math.abs(dz) > 7) continue; const [s, c] = [Math.sin(one.turn), Math.cos(one.turn)]; const l = Math.max(-HALF, Math.min(HALF, dx * s + dz * c)); const d = Math.hypot(dx - s * l, dz - c * l); if (d < gap) { best = one; gap = d; } } return best; },
    board: (one: Punt) => { mine = one; one.speed = one.spin = 0; beat = effort = low = 0; }, leave: () => { if (mine) mine.speed = mine.spin = 0; mine = null; },
    /** 现在能踩上去的岸。 */ shore: () => (mine ? bank(world, mine) : null),
    /** 划一帧。push 是往前（负的往后）使多大劲，veer 是往左打舵（负的往右）。返回人站在哪、脚多高、弯多低、船转了多少。 */
    row: (dt: number, now: number, push: number, veer: number, fast: boolean) => {
      const one = mine!; const want = push > 0 ? push * (fast ? HASTE : PACE) : push * ASTERN; one.speed += (want - one.speed) * Math.min(1, dt * (Math.abs(want) > Math.abs(one.speed) ? .9 : .55)); one.spin += (veer * VEER * (.55 + .45 * Math.min(1, Math.abs(one.speed) / PACE)) - one.spin) * Math.min(1, dt * 2.4); if (!push && Math.abs(one.speed) < .02) one.speed = 0; if (!veer && Math.abs(one.spin) < .004) one.spin = 0;
      const block = (x: number, z: number) => inOther(x, z) || inPunt(x, z, one); const was = one.turn; const parts = Math.max(1, Math.ceil(Math.abs(one.speed) * dt / .12));
      for (let i = 0; i < parts; i += 1) {
        const go = (one.speed * dt) / parts; const [x, z, turn] = [one.x + Math.sin(one.turn) * go, one.z + Math.cos(one.turn) * go, one.turn + (one.spin * dt) / parts]; const here = bumps(world, x, z, turn, block);
        if (!world.pass(one.x, one.z, x, z, one.level)) { one.speed = 0; one.turn = turn; break; } // 到了走得到的地界边上
        if (!here.n) { one.x = x; one.z = z; one.turn = turn; continue; }
        // 碰着岸：往水里让一点，船头顺着岸偏过去；让不开就停下。
        const before = bumps(world, one.x, one.z, one.turn, block).n; let done = false;
        for (const [k, bend, step] of [[.06, .02, 1], [.12, .03, .6], [.1, 0, 0], [.18, .05, 0]] as const) { const [nx, nz, nt] = [one.x + Math.sin(one.turn) * go * step + here.ax * k, one.z + Math.cos(one.turn) * go * step + here.az * k, one.turn + here.veer * bend]; const then = bumps(world, nx, nz, nt, block).n; if (!then || then < before) { one.x = nx; one.z = nz; one.turn = nt; done = true; break; } }
        one.speed *= done ? .985 : .5; if (!done) { const only = bumps(world, x, z, one.turn, block).n; if (!only) { one.x = x; one.z = z; } one.spin *= .5; break; }
      }
      const working = Math.min(1, Math.abs(push) + Math.abs(veer) * .8); effort += (working - effort) * Math.min(1, dt * 3); if (effort > .01) { beat += dt * (2.3 + (fast ? 1.5 : 0)) * (working ? 1 : .6); rowed += dt * effort * (fast ? 2.4 : 1.6); }
      const roof = roofAt(one); low += ((roof < UPRIGHT ? Math.min(1, (UPRIGHT - roof) / (UPRIGHT - DUCK)) : 0) - low) * Math.min(1, dt * 4.5);
      one.turn = Math.atan2(Math.sin(one.turn), Math.cos(one.turn)); const [x, z] = seatOf(one); const s = Math.sin(one.turn), c = Math.cos(one.turn);
      return { x, z, foot: one.level + FLOOR + RIDE + lift(one, now), low, beat, effort, rowed, turned: Math.atan2(Math.sin(one.turn - was), Math.cos(one.turn - was)), busy: Boolean(effort > .01 || one.speed || one.spin), /** 橹叶在水里的地方。 */ blade: [one.x - s * 3.4 + c * (.17 - Math.sin(beat) * .22 * effort), one.z - c * 3.4 - s * (.17 - Math.sin(beat) * .22 * effort)] as [number, number] };
    },
    /** 水痕用：船身多大、走多快。朝向和别的船一套（顺着 x 轴是 0）。 */
    crafts: (): Craft[] => list.map((one) => ({ x: one.x, z: one.z, turn: one.turn - Math.PI / 2, long: HALF * 2, wide: BEAM * 2, /* 船小吃水浅，浪比货船小 */ vx: Math.sin(one.turn) * one.speed * .5, vz: Math.cos(one.turn) * one.speed * .5 })),
    /** 游泳的人碰到停着的船就让开。 */
    fend: (x: number, z: number): [number, number] => { for (const one of list) { const [dx, dz] = [x - one.x, z - one.z]; if (Math.abs(dx) + Math.abs(dz) > 5) continue; const [s, c] = [Math.sin(one.turn), Math.cos(one.turn)]; const [l, m] = [dx * s + dz * c, dx * c - dz * s]; const wide = BEAM + .35; const at = Math.max(-HALF + .5, Math.min(HALF - .5, l)); const gap = Math.hypot(l - at, m) || .01; if (gap >= wide) continue; const [pl, pm] = [at + ((l - at) / gap) * wide, (m / gap || (l === at ? 1 : 0)) * wide]; x = one.x + pl * s + pm * c; z = one.z + pl * c - pm * s; } return [x, z]; },
    draw, dispose: () => { own.forEach((item) => item.dispose()); group.removeFromParent(); },
  };
}
