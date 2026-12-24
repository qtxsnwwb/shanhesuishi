/** 汴京东水门外七里的虹桥一带：按真实大小做的一小段汴河，和九座城共用走路、行人、天色那一套。
 *  桥、酒楼、河岸由 scripts/walk/blender/hongqiao_pack.py 从 Blender 样板压出来，放在 public/walk/build/hongqiao.bin。
 *  桥长约 21 米、宽约 7.8 米是今人按画推算的；岸上的房屋、摊子、车船是示意。 */
import * as THREE from 'three';
import type { City, Point, WalkView } from './city-model';
import { loadKit, type Kit } from './walk-kit';
import { landMap } from './walk-land';
import { Chunk, hideSlot, hue, place, type Paint } from './walk-parts';
import { luckAt, makeFine, setProp, setTree, useProps } from './walk-props';
import { makeRooms } from './walk-rooms';
import { Blocks, inRing, SHRINK, STEP } from './walk-space';
import { stock, type Rich, type WalkWorld } from './walk-world';

type Row = [x: number, y: number, z: number, turn: number, size: number, kind?: number];
type Soil = { w: number; h: number; x: number; y: number; step: number };
type Extra = { soil: Soil; place: { house: Row[]; shop: Row; tree: Row[]; reed: Row[]; tuft: Row[] } };

/** 街景里一格是七米（SHRINK），这里不缩小，所以写数据时先乘回去。 */
const far = (points: Point[]): Point[] => points.map(([x, z]) => [x * SHRINK, z * SHRINK]);
const box = (x0: number, z0: number, x1: number, z1: number) => far([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const always = { from: 0 } as const;
export const HONGQIAO: City = {
  name: '虹桥', order: 99, short: '虹桥', title: '汴京东水门外的虹桥', dynasties: ['北宋'], places: ['开封'], lead: '东水门外七里，汴河上的一座木拱桥。',
  box: [-78 * SHRINK, -84 * SHRINK, 156 * SHRINK, 134 * SHRINK], grids: [], walls: [], gates: [],
  zones: [
    { ...always, name: '虹桥', kind: 'bridge', poly: box(-13, -3.9, 13, 3.9), text: '' },
    { ...always, name: '脚店', kind: 'market', poly: box(-26, -16, -13.6, -2.6), text: '门口用木杆扎起彩楼，挂着酒旗。汴京能自己酿酒的大酒楼叫正店，有七十二家；其余从正店买酒来卖的，都叫脚店。这座酒楼没有留下名字，里面摆着桌凳，可以走进去。' },
    { ...always, name: '粮船码头', kind: 'market', poly: box(10.5, 6, 20, 34), text: '江淮的粮船逆着汴河上来，在城外靠岸卸货。《宋史》说，江淮、两浙的米一年有几百万石走汴河进京。' },
    { ...always, name: '桥头街市', kind: 'market', poly: box(13.6, -15, 30, 5.2), text: '过桥的人多，桥头桥上都摆开了摊子，卖吃食、陶器和日用杂货。天圣三年（1025 年）朝廷下过令，京城各河的桥上不许搭铺占道，妨碍车马。' },
  ] as City['zones'],
  rivers: [{ ...always, name: '汴河', width: 21 * SHRINK, points: far([[0, -84], [0, 50]]), text: '隋炀帝开通济渠留下的运河，引的是黄河水，所以发黄发浑。东南来的粮食和货物，都走这条河进汴京。' }] as City['rivers'],
  steps: [{ time: '1102—1125 年', title: '北宋末年的汴河和虹桥', text: '《东京梦华录》说，从东水门外七里到西水门外，汴河上有桥十三座，头一座就是虹桥。它没有桥柱，用大木架成拱，刷了红漆，像一道虹。桥头桥上做买卖，粮船从桥下穿过去。' }],
  walk: {
    show: 0, start: [-13.4 * SHRINK, 12.5 * SHRINK], steps: ['北宋末年'], streets: 'open', dress: 'song', night: ['song'],
    bridges: [{ ...always, name: '虹桥', at: [0, 0], text: '桥下没有柱子，大船放倒桅杆就能直接穿过去。桥长约 21 米、宽约 7.8 米，是今人按画推算的，不是实测。《清明上河图》里的大桥是不是它，学者看法不一。' }],
    notes: { 城外: '虹桥一带的河岸。画里是春天还是秋天，学者有争论，这里按春天做。房屋、树木和摊子是示意，这一段没有缩小，是真实大小。' },
  },
  sizes: [], note: '', source: '',
} as unknown as City;
/** 头一眼看见什么：站在桥西南的岸上，望着桥。 */
export const FIRST: WalkView = { x: -13.4, z: 12.5, y: 2.47, yaw: 126, pitch: 6, hour: 'day' };
export const isHongqiao = (city: City) => city.name === HONGQIAO.name;
export const loadHongqiao = () => loadKit('build/hongqiao');

/** 岸上的地面高 2.47 米，水面是 0。 */
const BANK = 2.47; const FLOOR = 2.81; const HALF = 13; const WIDE = 3.9; const RAIL = 3.55;
const deck = (x: number) => 2.5 + 2.97 * (.5 + .5 * Math.cos(Math.PI * Math.min(1, Math.abs(x) / HALF)));

export function buildHongqiao(kit: Kit, rich?: Rich): WalkWorld {
  const { paints } = stock('song', rich); useProps(rich?.props ?? null); const { soil: grid, place: spots } = kit.extra as unknown as Extra; const group = new THREE.Group(); const blocks = new Blocks(); const own: Array<{ dispose: () => void }> = [];
  const levels = kit.parts.soil.attributes.position; const raw = (i: number, k: number) => levels.getY(Math.max(0, Math.min(grid.h - 1, k)) * grid.w + Math.max(0, Math.min(grid.w - 1, i)));
  /** 泥地多高，河底是负的。样板的 y 朝北，这里的 z 朝南。 */
  const soil = (x: number, z: number) => { const u = Math.min(grid.w - 1.001, Math.max(0, (x - grid.x) / grid.step)); const v = Math.min(grid.h - 1.001, Math.max(0, (-z - grid.y) / grid.step)); const [i, k] = [Math.floor(u), Math.floor(v)]; const [a, b] = [u - i, v - k]; return (raw(i, k) * (1 - a) + raw(i + 1, k) * a) * (1 - b) + (raw(i, k + 1) * (1 - a) + raw(i + 1, k + 1) * a) * b; };
  const onDeck = (x: number, z: number) => Math.abs(z) < WIDE && Math.abs(x) < HALF + 1.2;
  const height = (x: number, z: number) => (onDeck(x, z) ? deck(x) : Math.max(0, soil(x, z)));
  const water = (x: number, z: number) => Math.abs(x) < 14 && soil(x, z) < -.05;
  const beneath = (x: number, z: number, feet: number) => onDeck(x, z) && feet < deck(x) - 1;
  const paintOf = (name: Paint, shape: THREE.BufferGeometry) => (shape.attributes.color ? hue(paints[name]) : paints[name]);
  const solid = (mesh: THREE.Mesh, cast = true) => { mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh); return mesh; };
  const pieces = (head: string) => Object.entries(kit.parts).filter(([name]) => name.startsWith(head)).map(([name, shape]) => ({ name: name.slice(head.length).split('|')[0], paint: name.split('|')[1] as Paint, shape }));

  // ---- 地面、水面 ----
  const span = (cuts: Array<[from: number, to: number, step: number]>) => { const line = cuts.flatMap(([from, to, step]) => Array.from({ length: Math.round((to - from) / step) }, (_, i) => from + i * step)); return [...line, cuts[cuts.length - 1][1]]; };
  const [xs, zs] = [[-900, -300, -120, ...span([[-75, -21, 3], [-21, -8, .5], [-8, 8, 4], [8, 21, .5], [21, 75, 3]]), 120, 300, 900], [-900, -300, -130, ...span([[-75, 45, 1]]), 90, 300, 900]];
  const ground = new THREE.BufferGeometry(); ground.setAttribute('position', new THREE.Float32BufferAttribute(zs.flatMap((z) => xs.flatMap((x) => [x, soil(x, z), z])), 3)); ground.setIndex(zs.slice(1).flatMap((_, k) => xs.slice(1).flatMap((__, i) => { const [a, b] = [k * xs.length + i, (k + 1) * xs.length + i]; return [a, b, a + 1, a + 1, b, b + 1]; }))); ground.setAttribute('uv', new THREE.Float32BufferAttribute(zs.flatMap((z) => xs.flatMap((x) => [x / 22, z / 22])), 2)); ground.computeVertexNormals(); own.push(ground);
  solid(new THREE.Mesh(ground, paints.grass)); const river = new THREE.PlaneGeometry(30, 1800, 1, 60).rotateX(-Math.PI / 2); own.push(river); solid(new THREE.Mesh(river, paints.water), false);

  // ---- 桥、桩、石阶、酒楼 ----
  [...pieces('bridge-'), ...pieces('piles'), ...pieces('steps')].forEach(({ paint, shape }) => solid(new THREE.Mesh(shape, paintOf(paint, shape))));
  const [sx, sy] = spots.shop; const sz = -sy; pieces('shop-').forEach(({ paint, shape }) => { solid(new THREE.Mesh(shape, paintOf(paint, shape))).position.set(sx, BANK, sz); });
  const slab = ([a, b, c, d]: number[], top: number) => blocks.add(sx + (a + b) / 2, sz - (c + d) / 2, b - a, d - c, top);
  [[-4.95, 4.95, 3, 3.2], [-5.05, -4.85, -3.1, 3.1], [4.85, 5.05, -3.1, 3.1], [-4.95, -1.65, -3.2, -3], [1.65, 4.95, -3.4, -2.7]].forEach((wall) => slab(wall, BANK + 3.5)); [[-3.8, -2.6, -2, -.4], [-.6, .6, -.3, 1.3], [-3.95, -2.75, -5.7, -4.8], [2.1, 3.4, -5.95, -4.95]].forEach((table) => slab(table, FLOOR + .8)); slab([1.9, 4.7, 2.5, 3.1], FLOOR + 1.9);
  const floor = blocks.add(sx, sz, 11, 7.6, FLOOR); floor.lip = true; [[-1.65, 0], [1.65, 0], [-4.85, -6.25], [-1.65, -6.25], [1.55, -6.25]].forEach(([x, y]) => blocks.add(sx + x, sz - y, .3, .3, BANK + 3.4));
  blocks.roof(sx, sz, 11.7, 8.6, 0, BANK + 3.4, BANK + 6.4, { eave: BANK + 3.75, half: 5.8, thin: .35 });

  // ---- 两岸的铺子和人家：走近了才画全部的梁架 ----
  const houses = spots.house.map(([x, y, , turn, size]) => ({ x, z: -y, turn, at: place(x, BANK, -y, turn, size, size, size), size })); const fronts: WalkWorld['fronts'] = [[sx, sz + 3.8, 0], [-5, 0, 0], [0, .6, 0], [5, 0, Math.PI], [15.6, 0, 0], [-16, 0, 0], [16.5, 13, 0]]; const posts: WalkWorld['posts'] = []; const lamps: WalkWorld['lamps'] = [];
  houses.forEach(({ x, z, turn, size }) => { blocks.add(x, z, 10.2 * size, 6.4 * size, BANK + 3.6, turn); blocks.roof(x, z, 11.7 * size, 8.6 * size, turn, BANK + 3.4 * size, BANK + 6.4 * size, { eave: BANK + 3.75 * size, half: 5.8 * size, thin: .35 }); if (Math.abs(z) < 62 && Math.abs(x) < 62) fronts.push([x + Math.sin(turn) * 3.8, z + Math.cos(turn) * 3.8, turn]); });
  const row = (shape: THREE.BufferGeometry, paint: Paint, fine: boolean) => { const mesh = new THREE.InstancedMesh(shape, paintOf(paint, shape), houses.length); mesh.frustumCulled = false; own.push(mesh); solid(mesh); if (!fine) houses.forEach(({ at }, i) => mesh.setMatrixAt(i, at)); else mesh.count = 0; return mesh; };
  const detail = pieces('house-').flatMap(({ name, paint, shape }) => { const fine = name === '木' || name === '石'; const mesh = row(shape, paint, fine); return fine ? [mesh] : []; });
  const NEAR = rich?.small ? 18 : 30; let [hx, hz] = [1e9, 1e9]; const showNear = (x: number, z: number) => { if (Math.hypot(x - hx, z - hz) < 2.5) return false; [hx, hz] = [x, z]; const close = houses.filter((one) => Math.hypot(one.x - x, one.z - z) < NEAR); detail.forEach((mesh) => { mesh.count = close.length; close.forEach(({ at }, i) => mesh.setMatrixAt(i, at)); mesh.instanceMatrix.needsUpdate = true; }); return true; };

  // ---- 树、草、摊子、车、牲口 ----
  const chunks = new Map<string, Chunk>(); const chunk = (x: number, z: number) => { const key = `${Math.floor(x / 40)},${Math.floor(z / 40)}`; if (!chunks.has(key)) chunks.set(key, new Chunk('song')); return chunks.get(key)!; };
  spots.tree.forEach(([x, y0, z, turn, size, kind]) => { const y = x < 0 && Math.abs(y0 + 18.6) < 1 ? -26 : y0; /* 挪开一棵，进来头一眼就能看见桥 */ setTree(chunk(x, -y), kind === 3 && luckAt(x, y) < .6 ? 'broad' : 'willow', luckAt(x, y, 2), x, z, -y, turn, size); if (Math.abs(x) < 75) blocks.add(x, -y, .7, .7, z + 3); });
  /** 摆一件东西，脚下多高就摆多高。wide、deep、high 有数的会挡路。 */
  const put = (name: string, x: number, z: number, turn = 0, size = 1, solidBox?: [number, number, number], up = 0) => { const y = height(x, z); setProp(chunk(x, z), name, place(x, y + up, z, turn, size, size, size)); if (solidBox) blocks.add(x, z, solidBox[0], solidBox[1], y + solidBox[2], turn); };
  if (rich) { spots.reed.forEach(([x, y, z, turn, size]) => setProp(chunk(x, -y), 'reed', place(x, z, -y, turn, size, size, size))); spots.tuft.forEach(([x, y, z, turn, size]) => { if (Math.abs(x) > 15.5 && Math.abs(y) < 5) return; setProp(chunk(x, -y), 'tuft', place(x, z, -y, turn, size, size, size)); }); }
  const WARES = ['wares-pottery', 'wares-food', 'wares-sundry']; const stall = (x: number, z: number, turn: number, k: number) => { put('booth', x, z, turn, 1, [2.7, 1.1, .8]); put(WARES[k % 3], x, z, turn, 1, undefined, .757); };
  // 桥上两边摆摊，中间留路；坡上只铺席子、放筐。
  [[-2.1, 2.5, Math.PI, 0], [1.6, 2.5, Math.PI, 1], [-.6, -2.5, 0, 2]].forEach(([x, z, turn, k]) => stall(x, z, turn, k)); [[-7.6, 2.75, 'basket-fruit'], [-6.7, 2.75, 'basket-greens'], [6.4, -2.75, 'jar'], [7, -2.7, 'jar'], [7.7, -2.75, 'basket-fruit'], [-5.4, -2.75, 'tray'], [4.6, 2.7, 'cloth-bolts']].forEach(([x, z, name]) => put(name as string, x as number, z as number));
  // 桥头街市。
  [[17, 4.2, Math.PI, 1], [20.6, 4.2, Math.PI, 0], [24.4, 4.3, Math.PI, 2], [-28.6, 4.3, Math.PI, 0], [-32.4, 4.3, Math.PI, 1], [29.6, -4.6, 0, 2]].forEach(([x, z, turn, k]) => stall(x, z, turn, k));
  put('wine-flag', 16.4, -5.3, 0, 1, [.2, .2, 4]); put('well', -31, -5.6, 0, 1, [1.9, 1.9, 1.2]); put('firewood', -34.6, -5.2, .3); put('vat', 23, -5.2); put('vat', 24.1, -5.3); put('basket-greens', 21.6, -5.2);
  /** 太平车、独轮车：轮子、货另摆。 */
  const cart = (name: 'wagon' | 'barrow', x: number, z: number, turn: number) => { const y = height(x, z); const at = place(x, y, z, turn); const home = chunk(x, z); setProp(home, name, at); setProp(home, `${name}-load`, at); (name === 'wagon' ? [[.66, .78, -.12], [-.66, .78, -.12]] : [[0, .46, .12]]).forEach(([a, b, c]) => setProp(home, `${name}-wheel`, new THREE.Matrix4().multiplyMatrices(at, place(a, b, c)))); blocks.add(x, z, 1.8, 3.2, y + 1.4, turn); };
  const beast = (name: 'ox' | 'donkey', x: number, z: number, turn: number, gear: string) => { put(name, x, z, turn, 1, [.7, 1.9, 1.3]); put(gear, x, z, turn); };
  cart('wagon', -38, -1.7, Math.PI / 2); beast('ox', -34.6, -1.7, Math.PI / 2, 'ox-yoke'); cart('barrow', 21.8, 1.6, -Math.PI / 2); cart('barrow', 16.6, 24, Math.PI); cart('wagon', 41, 1.8, -Math.PI / 2); beast('ox', 37.6, 1.8, -Math.PI / 2, 'ox-yoke');
  beast('donkey', 28, -2.6, 1.2, 'donkey-pack'); beast('donkey', 29.6, -1.7, 1.5, 'donkey-pack'); beast('donkey', -24.6, 5.2, -1.9, 'donkey-pack'); put('dog', -15.4, 4.9, 2.2); put('dog', 19.4, 12.6, -.8); [[18.6, -14.2], [19.2, -14.8], [18.1, -15]].forEach(([x, z], i) => put(i ? 'hen' : 'cock', x, z, i * 2));
  // 码头：卸下来的粮包。
  [[14.6, 11], [15.4, 12.6], [14.7, 14.4], [16.2, 11.6], [15.2, 27], [16, 28.6], [14.8, 30]].forEach(([x, z], i) => put('sack-pile', x, z, i * 1.3, 1.15, [1.8, 1.1, .5]));

  // ---- 船 ---- 两条靠岸卸粮，一条正放倒桅杆过桥，一条小船。
  const barge = (x: number, z: number, turn: number, tilt: number) => { const at = place(x, .04, z, turn); const home = chunk(x, z); setProp(home, 'barge', at); setProp(home, 'barge-rudder', new THREE.Matrix4().multiplyMatrices(at, place(0, 1.7, -8.88))); setProp(home, 'barge-mast', new THREE.Matrix4().multiplyMatrices(at, place(0, 2.92, 1.55)).multiply(new THREE.Matrix4().makeRotationX(tilt))); if (!tilt) setProp(home, 'barge-stays', at); blocks.add(x, z, 3.5, 15.5, 1, turn); };
  barge(7.4, 14.5, 0, 0); barge(7.5, 34, Math.PI, 0); barge(-1.4, 13.5, Math.PI, -1.28); barge(-7.4, -30, 0, 0); setProp(chunk(-6.6, 24), 'skiff', place(-6.6, .04, 24, .2)); blocks.add(-6.6, 24, 1.5, 6.6, .6, .2);

  const parts = [...chunks.values()].map((one) => one.build(paints)).filter((one) => one.group.children.length); parts.forEach((one) => group.add(one.group)); const fine = rich?.props ? makeFine(paintOf, hideSlot, rich.small) : null; if (fine) group.add(fine.group);
  houses.slice(0, 18).forEach(({ x, z, turn }) => lamps.push([x + Math.sin(turn) * 3.9 + Math.cos(turn) * 3.2, BANK + 2.9, z + Math.cos(turn) * 3.9 - Math.sin(turn) * 3.2, 1])); lamps.push([sx - 2.4, BANK + 2.9, sz + 4.2, 1], [sx + 2.4, BANK + 2.9, sz + 4.2, 1]);

  // ---- 哪里踩秃、哪里潮 ----
  const bare: Point[][] = [[[-80, -5.8], [80, -5.8], [80, 5.8], [-80, 5.8]], [[-19.5, -80], [-14, -80], [-14, 48], [-19.5, 48]], [[14, -80], [19.5, -80], [19.5, 48], [14, 48]], ...houses.map(({ x, z, turn }): Point[] => { const [c, s] = [Math.cos(turn), Math.sin(turn)]; return ([[-6, -5], [6, -5], [6, 7], [-6, 7]] as Point[]).map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); })];
  const land = rich ? landMap({ box: [-110, -120, 110, 90], bare, green: [], hills: [], lakes: [], rivers: [{ line: [[0, -900], [0, 900]], half: 10.6 }], blocks }, rich.small) : null; land?.use();
  const rooms = makeRooms(blocks, 'song', paints, [], () => undefined); group.add(rooms.group); const live = HONGQIAO.box.map((value) => value / SHRINK); const edge: Point[] = [[live[0], live[1]], [live[0] + live[2], live[1]], [live[0] + live[2], live[1] + live[3]], [live[0], live[1] + live[3]]];
  return {
    group, level: BANK, blocks, runs: [], bridges: [{ x: 0, z: 0, turn: 0, length: HALF * 2, wide: WIDE * 2, rise: 2.97, name: '虹桥' }], rooms, towers: [], fronts, posts, lamps, paints, streams: [], lakes: [], inside: (x, z) => inRing(edge, x, z), lean: 0, ways: [],
    wet: (x, z) => !onDeck(x, z) && water(x, z), water, height,
    ground: (x, z, feet) => (beneath(x, z, feet) ? Math.max(0, soil(x, z)) : height(x, z)), above: (x, z, feet) => (beneath(x, z, feet) ? deck(x) - .75 : Infinity), plank: (x, y, z) => onDeck(x, z) && Math.abs(y - deck(x) + .35) < .55,
    afloat: (x, z, feet) => feet < .3 && water(x, z) && (!onDeck(x, z) || beneath(x, z, feet)),
    climb: (x0, z0, x1, z1, feet) => { const [from, to] = [onDeck(x0, z0), onDeck(x1, z1)]; const high = Math.max(deck(x0), deck(x1)); if (feet === undefined) { if (from !== to && Math.abs(x0) < HALF - .4) return false; return Math.abs(height(x1, z1) - height(x0, z0)) < .7 * Math.max(.4, Math.hypot(x1 - x0, z1 - z0)) + .3 && !(to && Math.abs(z1) > RAIL - .3); } if (from !== to && Math.abs(x0) < HALF && !beneath(x0, z0, feet) && !beneath(x1, z1, feet)) return feet > high + .8; return true; },
    pass(x0, z0, x1, z1, feet) {
      if (!this.climb(x0, z0, x1, z1, feet)) return false; if (Math.abs(x1) > 77 || z1 < -84 || z1 > 50) return false; const under = beneath(x1, z1, feet); if (under && soil(x1, z1) > .9) return false; if (!under && onDeck(x1, z1) && deck(x1) - feet > .6) return false; // 桥洞两头是石桥台
      if (!under && onDeck(x1, z1) && Math.abs(z1) > RAIL && Math.abs(x1) < HALF && Math.abs(z1) > Math.abs(z0) && feet < deck(x1) + .8) return false;
      return under || onDeck(x1, z1) || soil(x1, z1) - Math.max(feet, 0) < STEP + .4;
    },
    refine: (x, z, flying) => { const [a, b] = [fine?.update(x, z, flying) ?? false, showNear(flying ? 1e6 : x, z)]; return a || b; },
    cull: (x, z, most) => parts.forEach((part) => { part.group.visible = Math.hypot(part.ball.center.x - x, part.ball.center.z - z) - part.ball.radius < most; }),
    dispose: () => { land?.dispose(); rooms.dispose(); fine?.dispose(); parts.forEach((part) => part.group.traverse((node) => { if (node instanceof THREE.InstancedMesh) node.dispose(); else if (node instanceof THREE.Mesh && node.userData.own) node.geometry.dispose(); })); own.forEach((item) => item.dispose()); group.removeFromParent(); },
  };
}
