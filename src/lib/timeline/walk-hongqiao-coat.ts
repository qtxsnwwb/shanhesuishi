/** 给虹桥那几件做好的模型上色、补缺：只改顶点色和三角面的朝向，不加面，模型文件也不用重出。
 *  《东京梦华录》卷一说虹桥「其桥无柱，皆以巨木虚架，饰以丹雘，宛如飞虹」：桥身是刷了朱红的。桥天天有人走、河上潮气重，所以画成褪了色的旧朱红，褪到几成是示意。 */
import type * as THREE from 'three';
import type { Kit } from './walk-kit';

type Tone = (x: number, y: number, z: number) => [r: number, g: number, b: number];

const step = (v: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 一块一块慢慢变的深浅，0 到 1。 */
const drift = (x: number, y: number, z: number) => .5 + .5 * Math.sin(x * 1.7 + Math.sin(z * 2.3 + y) * 1.4) * Math.sin(y * 2.1 + z * 1.3 + Math.sin(x * .9) * 1.7);
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t) as [number, number, number];

/** 每件只刷一遍：模型是留在内存里反复用的，下回进来不能再乘一次。 */
function tint(shape: THREE.BufferGeometry | undefined, tone: Tone) {
  const color = shape?.attributes.color; if (!shape || !color || shape.userData.coated) return;
  const spot = shape.attributes.position; shape.userData.coated = true;
  for (let i = 0; i < color.count; i += 1) { const [r, g, b] = tone(spot.getX(i), spot.getY(i), spot.getZ(i)); color.setXYZ(i, Math.min(1, color.getX(i) * r), Math.min(1, color.getY(i) * g), Math.min(1, color.getZ(i) * b)); }
  color.needsUpdate = true;
}

const RED = [.80, .155, .085]; const FADED = [.92, .36, .235]; const BARE = [.92, .78, .62]; const WORN = [1.12, .98, .80];

/** 山墙朝前那半边的三角面原来翻了，从外面看是个洞：按朝外的方向重新排，法线也跟着朝外。 */
export function mendGable(shape: THREE.BufferGeometry | undefined) {
  if (!shape || shape.userData.mended) return 0;
  const [spot, normal, index] = [shape.attributes.position, shape.attributes.normal, shape.index!]; shape.userData.mended = true; let turned = 0;
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k)); const x = spot.getX(a); if (![a, b, c].every((k) => Math.abs(spot.getX(k) - x) < .02 && Math.abs(x) > 5)) continue;
    const way = (spot.getY(b) - spot.getY(a)) * (spot.getZ(c) - spot.getZ(a)) - (spot.getZ(b) - spot.getZ(a)) * (spot.getY(c) - spot.getY(a));
    if (way * x < 0) { index.setX(i + 1, c); index.setX(i + 2, b); turned += 1; }
    if (normal) [a, b, c].forEach((k) => normal.setXYZ(k, Math.sign(x), 0, 0));
  }
  index.needsUpdate = true; if (normal) normal.needsUpdate = true; return turned;
}

/** grained 为真：桥身换了扫描材质，木纹里已带着褪色朱红，这里不再刷，免得叠成两层。 */
export function coatHongqiao(kit: Kit, grained = false) {
  const part = (name: string) => kit.parts[name];
  if (!grained) {
    tint(part('bridge-拱骨|timber'), (x, y, z) => mix(RED, FADED, drift(x, y, z) * .8));
    tint(part('bridge-横木|timber'), (x, y, z) => mix(RED, FADED, drift(x, y, z) * .7));
    // 栏杆：扶手天天有人摸，磨得露出木头；底下还红
    tint(part('bridge-栏杆|timber'), (x, y, z) => mix(mix(RED, FADED, .2 + drift(x, y, z) * .6), BARE, y < 6.8 ? .22 * drift(z, x, y) : 0));
    // 桥板：中间走人走车，磨出木头本色，两边颜色深
    tint(part('bridge-桥板|timber'), (x, y, z) => mix(WORN, BARE, step(Math.abs(z), .9, 3.2)));
  }
  const wall = part('house-墙|white'); mendGable(wall);
  // 外墙的明暗也烘反了，黑成一片：外面这一层重新给，墙脚溅了泥水深一点
  if (wall?.attributes.color && !wall.userData.coated) {
    wall.userData.coated = true; const [spot, color] = [wall.attributes.position, wall.attributes.color];
    for (let i = 0; i < color.count; i += 1) { const [x, y, z] = [spot.getX(i), spot.getY(i), spot.getZ(i)]; if (Math.abs(x) < 5 && z > -3.15) continue; const light = (.60 + .22 * step(y, .3, 1.9)) * (1 - .25 * step(y, 4.2, 5.9)); color.setXYZ(i, light, light * .95, light * .86); }
    color.needsUpdate = true;
  }
}

/** 房子正面那一层门扇、窗棂、槛墙拆出来单放：沿街开着铺子的不装，露出里面。返回 [去掉正面的, 只有正面的]，顶点共用一份。 */
export function splitFront(shape: THREE.BufferGeometry, make: () => THREE.BufferGeometry): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const [spot, index] = [shape.attributes.position, shape.index!]; const [body, front]: [number[], number[]] = [[], []];
  for (let i = 0; i < index.count; i += 3) { const three = [0, 1, 2].map((k) => index.getX(i + k)); (three.every((k) => spot.getY(k) < 2.93 && spot.getZ(k) > 3.03 && spot.getZ(k) < 3.17) ? front : body).push(...three); }
  return [body, front].map((list) => { const one = make(); Object.entries(shape.attributes).forEach(([name, attribute]) => one.setAttribute(name, attribute)); one.setIndex(list); one.userData.kit = true; return one; }) as [THREE.BufferGeometry, THREE.BufferGeometry];
}

type Put = (name: string, side: number, out: number, y: number, spin?: number) => void;
/** 开着的铺子里摆什么：吃食店、卖瓷器的、卖布的轮着来。画上这一段多是脚店、茶铺，家家敞着；具体摆什么是示意。 */
export function fillShop(k: number, put: Put) {
  const F = .4; const kind = k % 3;
  if (kind === 0) { for (const s of [-3.3, 3.2]) { put('table', s, .9, F); put('bench', s, 1.75, F); put('bench', s, .1, F); put('dishes', s, .9, F + .8, k); } put('counter', 0, .4, F); put('jar', -.5, .4, F + .9); put('jar', .4, .4, F + .9); put('rack-pots', 0, -1.6, F); }
  else if (kind === 1) { for (const s of [-3.8, -2.2, 2.4, 4]) put('rack-pots', s, -.9, F); put('counter', 1.9, 1.9, F); put('wares-pottery', 1.9, 1.9, F + .9); put('vat', -3.7, 1.9, F); put('jar', -2.6, 2.1, F); put('pot', -2.1, 1.7, F); }
  else { put('cloth-hung', -3.3, .8, F); put('cloth-hung', 3.3, .8, F); put('counter', -.2, .9, F); put('cloth-bolts', -.6, .9, F + .9); put('cloth-rolls', .3, .9, F + .9, Math.PI / 2); put('rack-books', 0, -1.6, F); }
  put(kind === 1 ? 'sack-open' : 'vat', kind === 1 ? 4.4 : -4.4, 3.95, .02); if (kind === 0) put('umbrella', 3.2, 5.2, 0, .4); if (kind !== 2) put('basket-greens', 2.1, 3.9, .02, k);
}
