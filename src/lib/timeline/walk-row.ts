/** 站在船尾摇橹的姿势：人站在橹的一侧、侧身对着橹，两手一前一后握住橹把，身子随着一推一扳；过低桥时蹲下去。 */
import * as THREE from 'three';

/** beat 是摇到哪一拍，effort 是使多大劲，low 是蹲下多少；都是 0 到 1，beat 除外。 */
export type Rowing = { beat: number; effort: number; low: number };
/** 人站在船尾哪里（顺着船身，船头为正；往左为正）、橹架在哪里（按船的坐标）、舱板离水面多高。 */
export const SEAT = -1.277; export const ASIDE = -.125; export const PIVOT = new THREE.Vector3(.17, .615, -2.046); export const FLOOR = .22;
/** 人比船头多转过去多少，侧着身子对着橹。 */ export const TOWARD = 1.02;
/** punt-oar 的模型里橹朝哪，从橹架指向橹把；摇的时候橹把再抬高一点，免得弯腰去够。橹把有多粗，握住的地方；左右摆多少。 */
export const SHAFT = new THREE.Vector3(0, .5145, .8575).normalize(); export const RAISE = .027; export const THICK = .0225; const SWING = .11;
const Y = new THREE.Vector3(0, 1, 0); const RAISED = SHAFT.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), -RAISE); const REST = PIVOT.clone().sub(new THREE.Vector3(ASIDE, FLOOR, SEAT));
/** 橹左右摆到哪、绕自己翻过去多少；停着的船上橹斜搁着。 */
export const swing = (row: Pick<Rowing, 'beat' | 'effort'> | null) => (row ? { side: Math.sin(row.beat) * SWING * row.effort, roll: Math.cos(row.beat) * .5 * row.effort } : { side: .12, roll: 0 });
/** 橹把朝哪个方向，按人的坐标。 */
export const shaftAt = (row: Rowing) => RAISED.clone().applyAxisAngle(Y, swing(row).side - TOWARD);
/** 橹把上离橹架 far 米的地方，按人的坐标。 */
export const gripAt = (far: number, row: Rowing) => RAISED.clone().applyAxisAngle(Y, swing(row).side).multiplyScalar(far).add(REST).applyAxisAngle(Y, -TOWARD);
/** 蹲下多少时松开橹。 */ export const loose = (row: Rowing) => Math.min(1, row.low * 1.6);
/** 两只手各握在哪里，按人的坐标；蹲下时松开橹，扶着膝盖。s 是 1 左手、-1 右手。 */
export const handAt = (s: 1 | -1, row: Rowing) => gripAt(s > 0 ? .958 : 1.2, row).lerp(new THREE.Vector3(s * .2, .42, .34), loose(row));

const DOWN = new THREE.Vector3(0, -1, 0); const [a, b, c, q] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];
/** 一条胳膊伸到 to：上臂、前臂在肘上弯，肘往下往外（bend 是往外、往前多少）。都用同一套坐标，from 是肩；rest、low 是没动时上臂、前臂的方向（宽袖的前臂本来就是往前弯的，和上臂不在一条线上）。 */
export function reach(arm: THREE.Object3D, fore: THREE.Object3D | null, from: THREE.Vector3, to: THREE.Vector3, side: number, rest: THREE.Vector3 = DOWN, long = .264, longer = .27, low: THREE.Vector3 = rest, bend: [out: number, back: number] = [.55, -.25]) {
  a.copy(to).sub(from); if (!fore) { arm.quaternion.setFromUnitVectors(rest, a.normalize()); return; }
  const far = Math.min(a.length(), (long + longer) * .985); a.normalize(); const near = (long * long - longer * longer + far * far) / (2 * far); const out = Math.sqrt(Math.max(0, long * long - near * near));
  b.set(side * bend[0], -1, bend[1]); b.addScaledVector(a, -b.dot(a)).normalize(); c.copy(a).multiplyScalar(near).addScaledVector(b, out); // 肘
  arm.quaternion.setFromUnitVectors(rest, b.copy(c).normalize()); a.multiplyScalar(far).sub(c).normalize(); fore.quaternion.setFromUnitVectors(low, a).premultiply(q.copy(arm.quaternion).invert()); // 前臂按没动时的样子转过去，宽袖照旧往下垂
}

// ---------- 手 ----------
/** 一只手：是衣服网格里的哪些点，手腕在哪，三个方向（手指往哪伸、拇指在哪边、掌心朝哪），握东西时掌心里那根杆的中心离手腕多远。 */
export type Palm = { list: number[]; wrist: THREE.Vector3; along: THREE.Vector3; thumb: THREE.Vector3; face: THREE.Vector3; hold: [along: number, face: number] };
/** 杆搭在四指根部的弯里：中心离指尖、离手掌这一面多远；四指从哪个角度开始收，收到离杆心多远（杆的粗细加半根手指）。 */ const TIP = .066; const DEEP = .026; const BEND = .25; const WRAP = THICK + .0085; const ease = (x: number, lo: number, hi: number) => { const k = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return k * k * (3 - 2 * k); };
/** 从衣服网格里找出手：前臂那块骨头上，离得最远的那一整块。s 是 1 左手、-1 右手。 */
export function palmOf(body: THREE.BufferGeometry, s: 1 | -1, elbow: THREE.Vector3, wide: boolean): Palm | null {
  const [at, bone, index] = [body.getAttribute('position'), body.getAttribute('bone') ?? body.getAttribute('skinIndex'), body.index!]; const mine = s > 0 ? 4 : 6; const p = new THREE.Vector3();
  const spots = new Map<string, number>(); const up: number[] = []; const of = new Int32Array(at.count).fill(-1); const root = (i: number) => { let k = i; while (up[k] !== k) { up[k] = up[up[k]]; k = up[k]; } return k; };
  let [tip, best] = [-1, -9]; for (let i = 0; i < at.count; i += 1) { if (bone.getX(i) !== mine) continue; const key = `${at.getX(i).toFixed(4)},${at.getY(i).toFixed(4)},${at.getZ(i).toFixed(4)}`; if (!spots.has(key)) { spots.set(key, up.length); up.push(up.length); } of[i] = spots.get(key)!; const far = wide ? at.getZ(i) : -at.getY(i); if (far > best) { best = far; tip = i; } }
  if (tip < 0) return null; for (let i = 0; i < index.count; i += 3) { const three = [0, 1, 2].map((k) => of[index.getX(i + k)]); if (three.some((k) => k < 0)) continue; up[root(three[1])] = root(three[0]); up[root(three[2])] = root(three[0]); }
  const list: number[] = []; const own = root(of[tip]); for (let i = 0; i < at.count; i += 1) if (of[i] >= 0 && root(of[i]) === own) list.push(i);
  let near = 9; list.forEach((i) => { near = Math.min(near, p.fromBufferAttribute(at, i).distanceTo(elbow)); }); const wrist = new THREE.Vector3(); let n = 0; list.forEach((i) => { p.fromBufferAttribute(at, i); if (p.distanceTo(elbow) < near + .012) { wrist.add(p); n += 1; } }); wrist.divideScalar(n);
  // 手自己最长、次长的两个方向；四件衣服里手的朝向不同，形状一样，这样量出来的才一致
  const mid = new THREE.Vector3(); list.forEach((i) => mid.add(p.fromBufferAttribute(at, i))); mid.divideScalar(list.length);
  const main = (start: THREE.Vector3, but?: THREE.Vector3) => { const way = start.clone(); for (let turn = 0; turn < 40; turn += 1) { const sum = new THREE.Vector3(); list.forEach((i) => { p.fromBufferAttribute(at, i).sub(mid); if (but) p.addScaledVector(but, -p.dot(but)); sum.addScaledVector(p, p.dot(way)); }); way.copy(sum.normalize()); } return way.dot(start) < 0 ? way.negate() : way; };
  const along = main(wrist.clone().sub(elbow).normalize()); const thumb = main(new THREE.Vector3(0, wide ? 1 : 0, wide ? 0 : 1), along); const face = new THREE.Vector3().crossVectors(along, thumb).multiplyScalar(s); let long = 0; list.forEach((i) => { long = Math.max(long, p.fromBufferAttribute(at, i).sub(wrist).dot(along)); }); return { list, wrist, along, thumb, face, hold: [long - TIP, DEEP] };
}
/** 手指收拢，握住一根杆：四指绕着杆往里收到贴着，拇指本来就顺着杆，不动。返回改过的位置和法线，别处不动。 */
export function clench(body: THREE.BufferGeometry, palms: Palm[]) {
  const [at, normal] = [body.getAttribute('position'), body.getAttribute('normal')]; const flat = (one: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => { const to = new Float32Array(one.count * 3); for (let i = 0; i < one.count; i += 1) to.set([one.getX(i), one.getY(i), one.getZ(i)], i * 3); return to; }; const [to, facing] = [flat(at), flat(normal)]; const p = new THREE.Vector3();
  for (const { list, wrist, along, thumb, face, hold } of palms) {
    /** 每个点：顺着手、往拇指、往掌心，绕着杆的角度和远近。 */
    const all = list.map((i) => { p.fromBufferAttribute(at, i).sub(wrist); const [t, w] = [p.dot(along), p.dot(thumb)]; const [x, y] = [t - hold[0], hold[1] - p.dot(face)]; return { i, w, turn: Math.atan2(x, y), far: Math.hypot(x, y) }; }).filter(({ turn }) => turn > 0 && turn < 2.6);
    /** 这根手指的中线离杆心多远：附近一圈点的平均。 */ const line = (one: (typeof all)[number]) => { let [sum, n] = [0, 0]; for (const other of all) { const k = Math.exp(-(((other.turn - one.turn) / .14) ** 2) - ((other.w - one.w) / .008) ** 2); sum += other.far * k; n += k; } return sum / n; };
    for (const one of all) { const { i, w, turn, far } = one; const k = ease(turn, BEND, BEND + .4); if (k <= 0) continue;
      const less = far + (WRAP - line(one)) * k; const more = turn + (turn - BEND) * 1.1 * k; const [sin, cos] = [Math.sin(more), Math.cos(more)]; p.copy(wrist).addScaledVector(along, hold[0] + less * sin).addScaledVector(thumb, w).addScaledVector(face, hold[1] - less * cos).toArray(to, i * 3);
      const add = more - turn; p.fromBufferAttribute(normal, i); const [u, v, m] = [p.dot(along), p.dot(thumb), p.dot(face)]; const [c1, s1] = [Math.cos(add), Math.sin(add)]; p.set(0, 0, 0).addScaledVector(along, u * c1 - m * s1).addScaledVector(thumb, v).addScaledVector(face, u * s1 + m * c1).toArray(facing, i * 3);
    } }
  return { position: new THREE.BufferAttribute(to, 3), normal: new THREE.BufferAttribute(facing, 3) };
}
/** 宽袖挽起来：垂着的袖子收到胳膊跟前，露出手腕，不然橹把会从袖子里穿过去。joints 是肩、肘、腕。改的是 clench 给的那一份。 */
export function tieBack(body: THREE.BufferGeometry, held: ReturnType<typeof clench>, s: 1 | -1, joints: [THREE.Vector3, THREE.Vector3, THREE.Vector3], hand: number[]) {
  const [bone, load] = [body.getAttribute('bone'), body.getAttribute('load')]; const [upper, lower] = s > 0 ? [3, 4] : [5, 6]; const skip = new Set(hand); const { position: at, normal } = held; const [p, near, way, out] = [0, 1, 2, 3].map(() => new THREE.Vector3()); const [shoulder, elbow, wrist] = joints; const [long, longer] = [elbow.distanceTo(shoulder), wrist.distanceTo(elbow)];
  const pick = (attribute: typeof bone, i: number) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i), attribute.getW(i)];
  for (let i = 0; i < at.count; i += 1) {
    if (skip.has(i)) continue; const [ids, parts] = [pick(bone, i), pick(load, i)]; let [mine, low, sum] = [0, 0, 0]; ids.forEach((id, k) => { sum += parts[k]; if (id === upper || id === lower) mine += parts[k]; if (id === lower) low += parts[k]; }); if (mine < sum * .5) continue;
    p.fromBufferAttribute(at, i); const fore = low > mine * .5; const [from, to, size] = fore ? [elbow, wrist, longer] : [shoulder, elbow, long]; way.copy(to).sub(from).divideScalar(size); const t = p.clone().sub(from).dot(way); const down = (fore ? long : 0) + Math.min(size, Math.max(0, t)); const k = ease(down, long * .45, long * .95); if (k <= 0) continue;
    const goal = fore ? Math.max(-.02, Math.min(size - .004, t)) : Math.min(size + .015, t); /* 肘后垂着的那一角也收上来 */ near.copy(from).addScaledVector(way, t); out.copy(p).sub(near); const far = out.length(); const room = .054 - .015 * ease(down, long, long + longer); const less = fore && t < .06 && far > .1 ? .02 : far > room ? room + (far - room) * .07 : far; /* 垂在肘下的袖边藏进袖子里 */ if (far < 1e-5) continue; out.divideScalar(far);
    near.copy(from).addScaledVector(way, t + (goal - t) * k).addScaledVector(out, far + (less - far) * k); at.setXYZ(i, near.x, near.y, near.z); p.fromBufferAttribute(normal, i); const facing = p.dot(out) < 0 ? -1 : 1; p.lerp(out.multiplyScalar(facing), .7 * k * ease(far - less, 0, .05)).normalize(); normal.setXYZ(i, p.x, p.y, p.z);
  }
}
/** 袍身侧面贴着胳膊的一批点被算在了胳膊骨头上，平时看不出，握桨时手往前伸，就从肘后扯出一道道尖角。
 *  从真正的袍身出发，顺着网格一格格往外认：在胳膊里侧、背着身子正中、和旁边袍身朝向接得上的，也是袍身，照旁边那点走。手不碰。权重是归一过的。joints 是两边的肩、肘、腕。 */
export function letDown(body: THREE.BufferGeometry, bone: THREE.BufferAttribute, load: THREE.BufferAttribute, joints: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]>) {
  const [at, normal, index] = [body.getAttribute('position'), body.getAttribute('normal'), body.index!]; const [bones, loads] = [bone.clone(), load.clone()]; const p = new THREE.Vector3(); const n = at.count;
  /** 同一处的几个点并成一个。 */ const same = new Map<string, number>(); const of: number[] = []; const twins: number[][] = []; for (let i = 0; i < n; i += 1) { const key = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 5000)).join(); let k = same.get(key); if (k === undefined) { k = twins.length; same.set(key, k); twins.push([]); } of.push(k); twins[k].push(i); }
  const next: Array<Set<number>> = twins.map(() => new Set()); for (let i = 0; i < index.count; i += 3) for (let k = 0; k < 3; k += 1) { const [a, b] = [of[index.getX(i + k)], of[index.getX(i + ((k + 1) % 3))]]; next[a].add(b); next[b].add(a); }
  const facing = twins.map((list) => { const sum = new THREE.Vector3(); list.forEach((i) => sum.add(p.fromBufferAttribute(normal, i))); return sum.normalize(); });
  const mine = twins.map(([i]) => { let sum = 0; for (let k = 0; k < 4; k += 1) { const id = bone.getComponent(i, k); if (id > 10) return 9; if (id >= 3 && id <= 6) sum += load.getComponent(i, k); } return sum; });
  const may = twins.map(([i], k) => { if (mine[k] < .02 || mine[k] > 1.5) return false; p.fromBufferAttribute(at, i); const s = Math.sign(p.x); const [shoulder, elbow, wrist] = joints[s > 0 ? 0 : 1]; if (p.y > shoulder.y - .1) return false; const [from, to] = p.y > elbow.y ? [shoulder, elbow] : [elbow, wrist]; const t = Math.min(1.6, (from.y - p.y) / Math.max(.05, from.y - to.y)); const axis = Math.abs(from.x + (to.x - from.x) * t); return Math.abs(p.x) < axis - .012 && (facing[k].x * p.x + facing[k].z * p.z) / Math.max(.05, Math.hypot(p.x, p.z)) > .1; });
  const from = twins.map((_, k) => (mine[k] < .02 ? k : -1)); let edge = from.filter((k) => k >= 0); let count = 0;
  while (edge.length) { const more: number[] = []; for (const k of edge) for (const o of next[k]) { if (from[o] >= 0 || !may[o] || facing[o].dot(facing[k]) < .5) continue; from[o] = from[k]; more.push(o); count += 1; } edge = more; }
  twins.forEach((list, k) => { if (from[k] < 0 || from[k] === k) return; const src = twins[from[k]][0]; list.forEach((i) => { for (let c = 0; c < 4; c += 1) { bones.setComponent(i, c, bone.getComponent(src, c)); loads.setComponent(i, c, load.getComponent(src, c)); } }); });
  return { bones, loads, count };
}
const [mat, mat2] = [new THREE.Matrix4(), new THREE.Matrix4()];
/** 手掌从上面搭住杆：at 是握住的地方，way 是杆的方向，from 是肘大概在哪。返回手该转成什么样、手腕该在哪。 */
export function hold(palm: Palm, s: 1 | -1, at: THREE.Vector3, way: THREE.Vector3, from: THREE.Vector3) {
  const [u, n] = [at.clone().sub(from), new THREE.Vector3()]; u.addScaledVector(way, -u.dot(way)).normalize(); n.crossVectors(way, u); if (n.y > 0) n.negate();
  const along = u.clone().multiplyScalar(.9).addScaledVector(n, .44).normalize(); /* 手背微微拱起 */ const face = n.multiplyScalar(.9).addScaledVector(u, -.44).normalize(); const thumb = new THREE.Vector3().crossVectors(face, along).multiplyScalar(s);
  const turn = new THREE.Quaternion().setFromRotationMatrix(mat.makeBasis(along, thumb, face).multiply(mat2.makeBasis(palm.along, palm.thumb, palm.face).transpose()));
  return { turn, wrist: at.clone().addScaledVector(along, -palm.hold[0]).addScaledVector(face, -palm.hold[1]) };
}
