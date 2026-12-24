/** 城里会动的东西：行人、挑夫、守门的兵、河里的船，还有入夜的灯笼。人走的路由碰撞数据现找，不会穿墙。
 *  人和船都是示意，不对应史书里哪个人。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { waterAt, type Dress, type Point } from './city-model';
import { bare, hue, makePerson, massed, seeded } from './walk-parts';
import type { WalkWorld } from './walk-world';
import { hasProps, luckAt, pieces } from './walk-props';
import { makeCrowd, type Cast } from './walk-people';

type Kind = 'man' | 'woman' | 'porter' | 'guard' | 'monk' | 'elder';
/** 平民多穿素色、褐色、青蓝；守门的一色。 */
const ROBES: Record<Kind, number[]> = {
  man: [0x8d7350, 0x6b6658, 0x5f7079, 0xa08a62, 0x7c5a44, 0x55604c, 0xb3a68a],
  woman: [0xa8584a, 0x7f8f6a, 0xb98a4c, 0x6d7f92, 0xc3a58c, 0x8a5a6a],
  porter: [0x9a8258, 0x75694f, 0x86745a], guard: [0x4b3a34], monk: [0xa8742f, 0x8c6a3c, 0x6f6a5e], elder: [0x7d7766, 0x6e5f4c, 0x8a8f86],
};
const SKIN = 0xe0b48c;
const colored = (geometry: THREE.BufferGeometry, hex: number, swing = 0, pivot = 0) => {
  const g = bare(geometry); g.deleteAttribute('uv'); const count = g.attributes.position.count; const c = new THREE.Color(hex);
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3));
  g.setAttribute('swing', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [swing, pivot]).flat(), 2));
  return g;
};
/** 一种人拆成两块：袍子（每人一个颜色）和其余（肤色、头发、鞋、担子）。 */
function shapeOf(kind: Kind, dress: Dress) {
  const model = makePerson(dress, .5); model.group.updateMatrixWorld(true); const robe: THREE.BufferGeometry[] = []; const rest: THREE.BufferGeometry[] = [];
  model.body.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return; const color = (part.material as THREE.MeshStandardMaterial).color.getHex(); let up: THREE.Object3D | null = part; while (up && up.userData.swing === undefined) up = up.parent;
    const [swing, pivot] = up ? [up.userData.swing as number, up.position.y] : [0, 0]; const g = part.geometry.clone().applyMatrix4(part.matrixWorld);
    // 女子不戴冠帽，梳髻，裙子拖到脚面。
    if (kind === 'woman' && part.parent?.position.y === 1.6 && g.boundingBox === null) { g.computeBoundingBox(); if (g.boundingBox!.min.y > 1.63) return; }
    // 僧人光头；老人头发花白，帽子照戴。
    const skull = part.parent?.position.y === 1.6; if (kind === 'monk' && skull && color !== SKIN) return;
    if (kind === 'elder' && skull && (part.geometry as THREE.SphereGeometry).parameters?.radius === .124) { rest.push(colored(g, 0xb9b4aa, swing, pivot)); return; }
    if (part.material === model.robe) robe.push(colored(g, 0xffffff, swing, pivot)); else rest.push(colored(g, color, swing, pivot));
  });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  if (kind === 'woman') {
    robe.push(colored(new THREE.CylinderGeometry(.2, .36, .98, 10, 1, true).scale(1, 1, .8).translate(0, .52, 0), 0xffffff));
    rest.push(colored(new THREE.SphereGeometry(.12, 9, 7).translate(0, 1.66, -.02), 0x231d1a), colored(new THREE.SphereGeometry(.065, 7, 6).translate(0, 1.81, -.03), 0x231d1a), colored(new THREE.TorusGeometry(.232, .03, 3, 10).rotateX(Math.PI / 2).scale(1, 1, .76).translate(0, 1.08, 0), 0xe6d9ba));
  }
  if (kind === 'porter') { // 一根扁担两个筐
    rest.push(colored(box(.06, .05, 2.1, .2, 1.45, 0), 0x6b4d2e));
    for (const s of [1, -1]) { rest.push(colored(new THREE.CylinderGeometry(.26, .2, .32, 9).translate(.2, .5, s * .98), 0xa07d47), colored(new THREE.SphereGeometry(.2, 7, 5).scale(1.1, .6, 1.1).translate(.2, .67, s * .98), s > 0 ? 0x6f8a45 : 0xc98a3c)); for (const e of [.16, -.16]) rest.push(colored(box(.015, .82, .015, .2 + e, 1.05, s * .98), 0x4d3a26)); }
  }
  if (kind === 'monk') rest.push(colored(new THREE.TorusGeometry(.17, .017, 4, 18).rotateX(-.95).translate(0, 1.385, .1), 0x4a3020)); // 一串念珠
  if (kind === 'elder') rest.push(colored(new THREE.ConeGeometry(.055, .2, 6).rotateX(Math.PI).translate(0, 1.44, .115), 0xcdc8bd), colored(new THREE.CylinderGeometry(.018, .024, 1.25, 6).translate(.36, .625, .16), 0x6b4d2e)); // 胡子和拐杖
  if (kind === 'guard') { rest.push(colored(box(.045, 2.5, .045, .36, 1.25, .12), 0x5b3b28), colored(new THREE.ConeGeometry(.06, .3, 5).translate(.36, 2.62, .12), 0xb9bcc0), colored(new THREE.CylinderGeometry(.262, .245, .5, 9).scale(1, 1, .8).translate(0, 1.18, 0), 0x6d5a45)); }
  model.dispose();
  return { robe: mergeGeometries(robe)!, rest: mergeGeometries(rest)! };
}
/** 手脚摆动放在显卡里算：每人一个步子的相位和幅度。 */
function gaitMaterial(tinted: boolean) {
  const material = new THREE.MeshStandardMaterial({ roughness: .9, vertexColors: !tinted });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 swing;\nattribute vec2 gait;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat lean = sin(gait.x) * gait.y * .42 * swing.x; transformed.z += (swing.y - position.y) * lean; transformed.y += abs(cos(gait.x)) * .035 * gait.y + abs(lean) * max(0.0, swing.y - position.y) * .12;');
  };
  return material;
}

/** 船：船身两头翘，中间一个席篷。 */
function boatShapes() {
  const hull = new THREE.CylinderGeometry(.85, .5, .62, 14, 1).scale(3.1, 1, .92); const at = hull.attributes.position;
  for (let i = 0; i < at.count; i += 1) { const x = at.getX(i); if (at.getY(i) > 0) at.setY(i, at.getY(i) + (Math.abs(x) / 2.6) ** 3 * .42); else at.setX(i, x * .82); }
  hull.computeVertexNormals();
  const deck = new THREE.CylinderGeometry(.8, .8, .04, 14).scale(3, 1, .88).translate(0, .26, 0); const cover = new THREE.CylinderGeometry(.72, .72, 2.3, 10, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).scale(1, 1.05, .9); cover.computeBoundingBox(); if (cover.boundingBox!.max.y < .1) cover.scale(1, -1, 1); cover.translate(-.2, .26, 0);
  const pole = new THREE.CylinderGeometry(.035, .045, 3.6, 5).rotateX(.5).translate(-1.9, 1.3, .5);
  return mergeGeometries([colored(hull, 0x6b4a2e), colored(deck, 0x8f6c44), colored(cover, 0xa58a55), colored(pole, 0x7a5a36)].map((g) => { g.deleteAttribute('swing'); return g; }))!;
}

type Walker = { kind: Kind; x: number; z: number; way: number; speed: number; phase: number; pause: number; look: number; color: number; size: number; fixed: boolean; y: number };
type Boat = { x: number; z: number; turn: number; phase: number; size: number; /** 新零件里的哪一种船。 */ model?: 'skiff' | 'ferry' | 'barge'; path?: { line: Point[]; from: number; to: number; at: number; way: 1 | -1 } };
export type Met = { kind: Kind; /** 是哪一个人：同一个人走开再回来还是他。 */ who: object; shop: boolean; x: number; z: number; y: number; /** 停下来，转过脸说一会儿话。 */ stay: (me: { x: number; z: number }) => void };
export type Life = { group: THREE.Group; /** 街上有谁、站在哪、脸朝哪（测试用）。 */ folks: () => Array<{ kind: Kind; x: number; z: number; way: number }>; /** 面前三米以内的人。 */ meet: (x: number, z: number, face: number, foot: number) => Met | null; /** 游到船边会被船身挡开：返回该站的地方。 */ fend: (x: number, z: number) => [number, number]; /** 镜头是不是撞进了船里。 */ hull: (x: number, y: number, z: number) => boolean; /** 身边二十来米有几个人，声音用。 */ crowd: () => number; update: (dt: number, now: number, me: { x: number; z: number }, busy: number) => void; /** 点灯：gates 城门的，homes 店铺人家的。 */ night: (gates: boolean, homes: boolean) => void; dispose: () => void };

export function makeLife(world: WalkWorld, dress: Dress, most: number, still: boolean, also: Array<'monk' | 'elder'> = [], /** Blender 做的人；没下载成就用原来的方块人。 */ people: Cast | null = null): Life {
  const KINDS: Kind[] = ['man', 'woman', 'porter', 'guard', ...also];
  const group = new THREE.Group(); const random = seeded(3511); const { blocks } = world; const own: Array<{ dispose: () => void }> = [];
  const [robeMat, restMat, boatMat] = [gaitMaterial(true), gaitMaterial(false), new THREE.MeshStandardMaterial({ roughness: .9, vertexColors: true, side: THREE.DoubleSide })]; own.push(robeMat, restMat, boatMat);
  const folk = people && KINDS.every((kind) => people.folk[kind]) ? makeCrowd(people, most) : null; if (folk) { group.add(folk.group); own.push(folk); }
  const cast = folk ? null : Object.fromEntries(KINDS.map((kind) => {
    const { robe, rest } = shapeOf(kind, dress); const gait = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2); gait.setUsage(THREE.DynamicDrawUsage); robe.setAttribute('gait', gait); rest.setAttribute('gait', gait);
    const pair: THREE.InstancedMesh[] = [new THREE.InstancedMesh(robe, robeMat, most), new THREE.InstancedMesh(rest, restMat, most)]; pair.forEach((mesh) => { mesh.count = 0; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh); own.push(mesh, mesh.geometry); });
    return [kind, { gait, pair }];
  })) as unknown as Record<Kind, { gait: THREE.InstancedBufferAttribute; pair: THREE.InstancedMesh[] }>;

  // ---- 人 ----
  const walkers: Walker[] = []; const DIRS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
  const open = (x: number, z: number, r = .5) => blocks.free(x, z, r) && !world.wet(x, z);
  /** 往一个方向能走多远。 */
  const reach = (x: number, z: number, way: number, most1 = 14) => { let d = 1; while (d < most1 && open(x + Math.sin(way) * d, z + Math.cos(way) * d) && world.climb(x + Math.sin(way) * (d - 1), z + Math.cos(way) * (d - 1), x + Math.sin(way) * d, z + Math.cos(way) * d)) d += 1; return d - 1; };
  const steer = (one: Walker, back = false) => {
    let [best, score] = [one.way + Math.PI, back ? 2 : 0];
    for (const dir of DIRS) { const way = dir + world.lean; const same = Math.cos(way - one.way); if (!back && same < -.8) continue; const far = reach(one.x, one.z, way) + random() * 5 + same * 2 - (Math.round(dir / (Math.PI / 4)) % 2 ? 4 : 0); if (far > score) { score = far; best = way; } }
    one.way = best;
  };
  const drop = (me: { x: number; z: number }, near: number): Walker | null => {
    for (let k = 0; k < 14; k += 1) {
      const extra = also.find(() => random() < .11); const kind: Kind = extra ?? (random() < .42 ? 'man' : random() < .62 ? 'woman' : 'porter'); let [x, z] = [0, 0]; const close = fronts.filter(([sx, sz]) => { const d = Math.hypot(sx - me.x, sz - me.z); return d > near && d < 72; });
      if (close.length > 3 && random() < .72) { const [sx, sz, turn] = close[Math.floor(random() * close.length)]; const out = 2.6 + random() * 3; x = sx + Math.sin(turn) * out + (random() - .5) * 4; z = sz + Math.cos(turn) * out + (random() - .5) * 4; }
      else if (random() < .75) { const way = Math.floor(random() * 4) * (Math.PI / 2) + world.lean; const long = reach(me.x, me.z, way, 72); if (long < near + 4) continue; const r = near + random() * (long - near); const off = (random() - .5) * 16; x = me.x + Math.sin(way) * r + Math.cos(way) * off; z = me.z + Math.cos(way) * r - Math.sin(way) * off; }
      else { const a = random() * Math.PI * 2; const r = near + random() * (72 - near); x = me.x + Math.cos(a) * r; z = me.z + Math.sin(a) * r; if (!world.inside(x, z)) continue; }
      if (!open(x, z, .7)) continue;
      const one: Walker = { kind, x, z, way: 0, speed: kind === 'porter' ? 1.5 : kind === 'elder' ? .7 : 1 + random() * .5, phase: random() * 6, pause: random() < .25 && kind !== 'porter' ? 3 + random() * 9 : 0, look: random(), color: Math.floor(random() * 99), size: (kind === 'woman' ? .93 : 1) * (.95 + random() * .09), fixed: false, y: 0 };
      one.way = DIRS[Math.floor(random() * 8)] + world.lean; steer(one, true); if (reach(x, z, one.way, 9) < 7) continue; one.y = world.height(x, z); return one;
    }
    return null;
  };
  const fronts = world.fronts; let guards: Walker[] = []; let guardAt = [1e9, 0]; let tick = 0; let busyNow = 1; let nearby = 0; let filled = false;
  const matrix = new THREE.Matrix4(); const spin = new THREE.Quaternion(); const up = new THREE.Vector3(0, 1, 0); const color = new THREE.Color(); const [pos, scale] = [new THREE.Vector3(), new THREE.Vector3()];
  const moveAll = (dt: number, me: { x: number; z: number }) => {
    tick += 1;
    // 门口的兵：离得近的门才站。
    if (Math.hypot(guardAt[0] - me.x, guardAt[1] - me.z) > 20) { guardAt = [me.x, me.z]; guards = world.posts.filter(([x, z]) => Math.hypot(x - me.x, z - me.z) < 95).slice(0, 14).map(([x, z, turn]) => ({ kind: 'guard', x, z, way: turn, speed: 0, phase: 0, pause: 1e9, look: 0, color: 0, size: 1.03, fixed: true, y: world.height(x, z) })); }
    const crowded = fronts.reduce((sum, [x, z]) => sum + Number(Math.hypot(x - me.x, z - me.z) < 60), 0); const want = Math.round(Math.min(most - 14, (22 + crowded * 1.5) * busyNow));
    for (let i = walkers.length - 1; i >= 0; i -= 1) if (Math.hypot(walkers[i].x - me.x, walkers[i].z - me.z) > 88) walkers.splice(i, 1);
    if (walkers.length > want) walkers.splice(want); let tries = filled ? 2 : 200; while (walkers.length < want && tries > 0) { tries -= 1; const one = drop(me, filled ? 42 : 7); if (one) walkers.push(one); } filled = true;
    nearby = 0;
    walkers.forEach((one, i) => {
      const gap = Math.hypot(one.x - me.x, one.z - me.z); if (gap < 22) nearby += 1;
      if (one.pause > 0) { one.pause -= dt; if (one.pause <= 0) steer(one, true); return; }
      const [dx, dz] = [Math.sin(one.way), Math.cos(one.way)];
      if ((tick + i) % 5 === 0) { // 隔几帧看一次前面
        if (reach(one.x, one.z, one.way, 3) < 2) steer(one);
        else if (random() < .006) steer(one, true); else if (random() < .004 && one.kind !== 'porter') { one.pause = 2 + random() * 7; return; }
      }
      let side = 0; if (gap < 1.5) side = Math.sign((one.x - me.x) * dz - (one.z - me.z) * dx) || 1; // 碰到小人就侧身让开
      const [nx, nz] = [one.x + (dx + dz * side * 1.2) * one.speed * dt, one.z + (dz - dx * side * 1.2) * one.speed * dt];
      if (open(nx, nz, .35) && world.climb(one.x, one.z, nx, nz)) { one.x = nx; one.z = nz; one.phase += one.speed * dt * 2.5; } else steer(one);
      one.y += (world.height(one.x, one.z) - one.y) * Math.min(1, dt * 10);
    });
  };
  const draw = (me: { x: number; z: number }) => {
    let n = 0; [...walkers, ...guards].forEach((one) => { shadow.setMatrixAt(n, matrix.makeTranslation(one.x, one.y + .03, one.z)); n += 1; }); shadow.count = n; shadow.instanceMatrix.needsUpdate = true;
    if (folk) { folk.draw([...walkers, ...guards].map((one) => ({ ...one, moving: one.pause <= 0, robe: ROBES[one.kind][one.color % ROBES[one.kind].length] })), me); return; } if (!cast) return;
    const count: Record<Kind, number> = { man: 0, woman: 0, porter: 0, guard: 0, monk: 0, elder: 0 };
    [...walkers, ...guards].forEach((one) => { const { gait, pair } = cast[one.kind]; const i = count[one.kind]; if (i >= most) return; count[one.kind] += 1; matrix.compose(pos.set(one.x, one.y, one.z), spin.setFromAxisAngle(up, one.way), scale.setScalar(one.size)); pair.forEach((mesh) => mesh.setMatrixAt(i, matrix)); const robes = ROBES[one.kind]; pair[0].setColorAt(i, color.setHex(robes[one.color % robes.length])); gait.setXY(i, one.phase, one.pause > 0 ? 0 : 1); });
    KINDS.forEach((kind) => { const { gait, pair } = cast[kind]; gait.needsUpdate = true; pair.forEach((mesh) => { mesh.count = count[kind]; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }); });
  };

  // ---- 船 ----
  const boats: Boat[] = [];
  world.streams.forEach(({ line, half }) => {
    if (half < 2) return; const along = [0]; for (let i = 1; i < line.length; i += 1) along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const total = along[along.length - 1];
    const size = Math.min(1.25, half * .33); const stops = [0, ...Array.from({ length: Math.floor(total / 2) }, (_, i) => i * 2).filter((s) => { const { x, z } = waterAt(line, s); return world.bridges.some((bridge) => Math.hypot(bridge.x - x, bridge.z - z) < bridge.wide / 2 + 2); }), total];
    // 两座桥之间一段水路：有的船靠岸停着，有的来回走。
    for (let i = 1; i < stops.length; i += 1) { const [from, to] = [stops[i - 1] + 6, stops[i] - 6]; if (to - from < 14) continue; const n = Math.min(4, Math.round((to - from) / 26) + 1);
      for (let k = 0; k < n; k += 1) { const s = from + random() * (to - from); const { x, z, way } = waterAt(line, s); const moving = k === 0 && half > 2.6 && to - from > 22; const cargo = !moving && half > 7 && pieces('barge').length > 0 && s - from > 11 && to - s > 11 && luckAt(x, z) < .6; const bulk = cargo ? 3.3 : size; const off = moving ? 0 : (random() < .5 ? 1 : -1) * (half - .75 * bulk - .35); boats.push({ x: x - Math.sin(way) * off, z: z + Math.cos(way) * off, turn: -way, phase: random() * 6, size: bulk, ...(moving ? { path: { line, from, to, at: s, way: random() < .5 ? 1 : -1 } } : {}) }); } }
  });
  world.lakes.forEach((ring) => { const xs = ring.map(([x]) => x); const zs = ring.map(([, z]) => z); const [w, d] = [Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)]; if (Math.min(w, d) < 26) return; for (let i = 0, k = 0; i < 60 && k < Math.min(9, Math.sqrt(w * d) / 14); i += 1) { const [x, z] = [Math.min(...xs) + random() * w, Math.min(...zs) + random() * d]; if (Array.from({ length: 8 }, (_, q) => (q * Math.PI) / 4).every((a) => world.wet(x + Math.cos(a) * 5, z + Math.sin(a) * 5))) { boats.push({ x, z, turn: random() * 6, phase: random() * 6, size: 1.1 }); k += 1; } } });
  // 新零件：小篷船、渡船，宽河边上再停几条漕船。
  const built = Boolean(pieces('skiff').length); const MODELS = ['skiff', 'ferry', 'barge'] as const; const PARTS = { skiff: ['skiff'], ferry: ['ferry'], barge: ['barge', 'barge-mast', 'barge-stays', 'barge-rudder'] }; const SPOTS: Record<string, [number, number]> = { 'barge-mast': [2.92, 1.55], 'barge-rudder': [1.7, -8.88] };
  if (built) boats.forEach((boat) => { boat.model = boat.size > 3 ? 'barge' : luckAt(boat.x, boat.z) < .28 ? 'ferry' : 'skiff'; });
  type Hull = { mesh: THREE.InstancedMesh; lift: THREE.Matrix4 }; const hulls = Object.fromEntries((built ? MODELS : []).flatMap((model) => { const n = boats.filter((boat) => boat.model === model).length; return n ? [false, true].map((far) => [`${model}${far ? '~' : ''}`, PARTS[model].flatMap((name) => pieces(name, far).map(({ paint, shape }): Hull => { const mesh = new THREE.InstancedMesh(shape, massed(shape.attributes.color ? hue(world.paints[paint]) : world.paints[paint]), n); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = !far; mesh.receiveShadow = true; group.add(mesh); own.push(mesh); const [y, z] = SPOTS[name] ?? [0, 0]; return { mesh, lift: new THREE.Matrix4().makeTranslation(0, y, z) }; }))]) : []; })) as Record<string, Hull[]>;
  const fleet = !built && boats.length ? new THREE.InstancedMesh(boatShapes(), boatMat, boats.length) : null; if (fleet) { fleet.frustumCulled = false; group.add(fleet); own.push(fleet, fleet.geometry); }
  const tilt = new THREE.Euler();
  const whole = new THREE.Matrix4(); const sail = (dt: number, now: number, me: { x: number; z: number }) => { if (!fleet && !built) return; Object.values(hulls).forEach((list) => list.forEach(({ mesh }) => { mesh.count = 0; })); boats.forEach((boat, i) => {
    if (boat.path) { const { path } = boat; path.at += path.way * dt * .9; if (path.at > path.to || path.at < path.from) { path.way = path.way > 0 ? -1 : 1; path.at = Math.max(path.from, Math.min(path.to, path.at)); } const { x, z, way } = waterAt(path.line, path.at); boat.x = x; boat.z = z; const goal = -way + (path.way > 0 ? 0 : Math.PI); boat.turn += Math.atan2(Math.sin(goal - boat.turn), Math.cos(goal - boat.turn)) * Math.min(1, dt * .8); }
    const t = now * .001 + boat.phase; matrix.compose(pos.set(boat.x, .22 * boat.size + Math.sin(t * 1.1) * .03, boat.z), spin.setFromEuler(tilt.set(Math.sin(t * .9) * .025, boat.turn, Math.sin(t * .7) * .012, 'YXZ')), scale.setScalar(boat.size));
    if (fleet) { fleet.setMatrixAt(i, matrix); return; } const big = boat.model === 'barge'; const gap = Math.hypot(boat.x - me.x, boat.z - me.z); if (gap > (big ? 320 : 190)) return; /* 远得只剩几个点的不画；用省面版的不投影 */ const s = boat.model === 'barge' ? 1 : boat.size / 1.1; matrix.compose(pos.set(boat.x, .04 + Math.sin(t * 1.1) * .025, boat.z), spin.setFromEuler(tilt.set(Math.sin(t * .7) * .01, boat.turn + Math.PI / 2, Math.sin(t * .9) * (boat.model === 'barge' ? .006 : .02), 'YXZ')), scale.setScalar(s));
    hulls[`${boat.model}${gap > (big ? 40 : 22) ? '~' : ''}`].forEach(({ mesh, lift }) => { mesh.setMatrixAt(mesh.count, whole.multiplyMatrices(matrix, lift)); mesh.count += 1; }); }); if (fleet) fleet.instanceMatrix.needsUpdate = true; Object.values(hulls).forEach((list) => list.forEach(({ mesh }) => { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; })); };

  // ---- 灯 ----  城门的灯天天点，店铺和人家的灯只在有夜市的地方点。
  const lampShape = mergeGeometries([new THREE.SphereGeometry(.2, 8, 6).scale(1, 1.15, 1), new THREE.CylinderGeometry(.1, .1, .5, 6)].map((g) => { g.deleteAttribute('uv'); return g; }))!; const lampMat = new THREE.MeshBasicMaterial({ color: 0xffa948 }); own.push(lampShape, lampMat);
  const halo = document.createElement('canvas'); halo.width = halo.height = 64; const pen = halo.getContext('2d')!; const shade = pen.createRadialGradient(32, 32, 1, 32, 32, 32); shade.addColorStop(0, 'rgba(255,190,100,.75)'); shade.addColorStop(.3, 'rgba(255,150,60,.24)'); shade.addColorStop(1, 'rgba(255,120,30,0)'); pen.fillStyle = shade; pen.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(halo); const soft = new THREE.PointsMaterial({ map, size: 4.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); own.push(map, soft);
  const strings = [0, 1].map((kind) => {
    const list = world.lamps.filter((lamp) => lamp[3] === kind); const lights = new THREE.Group(); lights.visible = false; group.add(lights); const dress = (k: number) => list.forEach(([x, y, z], i) => mesh?.setMatrixAt(i, matrix.compose(pos.set(x, y, z), spin.identity(), scale.setScalar(k)))); let mesh: THREE.InstancedMesh | null = null; if (!list.length) return { list, lights, size: (_: number) => {} };
    mesh = new THREE.InstancedMesh(lampShape, lampMat, list.length); dress(1); mesh.frustumCulled = false; const dots = new THREE.BufferGeometry(); dots.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([x, y, z]) => [x, y, z]), 3)); const glow = new THREE.Points(dots, soft); glow.frustumCulled = false; lights.add(mesh, glow); own.push(mesh, dots); return { list, lights, size: (k: number) => { dress(k); mesh!.instanceMatrix.needsUpdate = true; } };
  });
  /** 真正照亮地面的只有身边几盏。 */
  const bulbs = Array.from({ length: most > 80 ? 5 : 3 }, () => new THREE.PointLight(0xff9f4a, 0, 15, 1.5)); let lit: typeof world.lamps = []; let dark = false; let lampAt = [1e9, 0];
  const place = (me: { x: number; z: number }) => { if (!dark || Math.hypot(lampAt[0] - me.x, lampAt[1] - me.z) < 3) return; lampAt = [me.x, me.z]; const far = (lamp: number[]) => Math.hypot(lamp[0] - me.x, lamp[2] - me.z); const close = lit.filter((lamp) => far(lamp) < 40).sort((p, q) => far(p) - far(q)); const picked: number[][] = []; for (const lamp of close) if (picked.length < bulbs.length && !picked.some((other) => Math.hypot(other[0] - lamp[0], other[2] - lamp[2]) < 7)) picked.push(lamp); bulbs.forEach((bulb, i) => { const lamp = picked[i]; bulb.intensity = lamp ? 34 : 0; if (lamp) bulb.position.set(lamp[0], lamp[1] - .1, lamp[2]); }); };
  // 人脚下的一团影子。
  const shadow = new THREE.InstancedMesh(new THREE.CircleGeometry(.4, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2a1c0c, transparent: true, opacity: .3, depthWrite: false }), most + 14); shadow.count = 0; shadow.frustumCulled = false; group.add(shadow); own.push(shadow, shadow.geometry, shadow.material as THREE.Material);

  return {
    group, crowd: () => nearby, folks: () => walkers.map(({ kind, x, z, way }) => ({ kind, x, z, way })),
    meet: (x, z, face, foot) => {
      let best: { one: Walker; d: number } | null = null; for (const one of [...walkers, ...guards]) { const [dx, dz] = [one.x - x, one.z - z]; const d = Math.hypot(dx, dz); if (d > 3.2 || Math.abs(one.y - foot) > 1.2 || d >= (best?.d ?? 9) || (d > .7 && (dx * Math.sin(face) + dz * Math.cos(face)) / d < .35)) continue; best = { one, d }; }
      if (!best) return null; const { one } = best; return { kind: one.kind, who: one, shop: one.kind !== 'guard' && one.kind !== 'porter' && fronts.some(([fx, fz]) => Math.hypot(fx - one.x, fz - one.z) < 4.2), x: one.x, z: one.z, y: one.y, stay: (me) => { one.way = Math.atan2(me.x - one.x, me.z - one.z); if (!one.fixed) one.pause = 9; } };
    },
    hull: (x, y, z) => boats.some((boat) => { const [dx, dz] = [x - boat.x, z - boat.z]; if (y > 1.6 * boat.size || Math.abs(dx) + Math.abs(dz) > 5 * boat.size) return false; const [c, s] = [Math.cos(boat.turn), Math.sin(boat.turn)]; return Math.abs(dx * c - dz * s) < 2.7 * boat.size && Math.abs(dx * s + dz * c) < boat.size; }),
    fend: (x, z) => { for (const boat of boats) { const [dx, dz] = [x - boat.x, z - boat.z]; const long = 2.5 * boat.size; const wide = .8 * boat.size + .4; if (Math.abs(dx) + Math.abs(dz) > (long + wide) * 1.5) continue; const [c, s] = [Math.cos(boat.turn), Math.sin(boat.turn)]; const [l, m] = [dx * c - dz * s, dx * s + dz * c]; const at = Math.max(-long + wide * .6, Math.min(long - wide * .6, l)); const gap = Math.hypot(l - at, m) || .01; if (gap >= wide) continue; const [pl, pm] = [at + ((l - at) / gap) * wide, (m / gap || (l === at ? 1 : 0)) * wide]; x = boat.x + pl * c + pm * s; z = boat.z - pl * s + pm * c; } return [x, z]; },
    update: (dt, now, me, busy) => { if (busy !== busyNow) { busyNow = busy; filled = false; walkers.length = 0; } const first = !filled; if (!still || first) { moveAll(still ? .001 : dt, me); draw(me); } if (!still || first) sail(still ? 0 : dt, now, me); place(me); },
    night: (gates, homes) => {
      // 有灯笼零件的，灯笼纱自己发亮，原来的光球缩进笼里当灯芯；夜禁时人家的灯笼不点，城门的光球就把纱罩住。
      if (hasProps()) { (world.paints.lamp as THREE.MeshStandardMaterial).emissiveIntensity = gates && homes ? 1.5 : 0; strings.forEach(({ size }) => size(homes ? .8 : 1.08)); }
      strings[0].lights.visible = gates; strings[1].lights.visible = homes; lit = [...(gates ? strings[0].list : []), ...(homes ? strings[1].list : [])]; lampAt = [1e9, 0]; if (gates !== dark) { dark = gates; bulbs.forEach((bulb) => { if (dark) group.add(bulb); else bulb.removeFromParent(); }); } },
    dispose: () => { own.forEach((item) => item.dispose()); group.removeFromParent(); },
  };
}
