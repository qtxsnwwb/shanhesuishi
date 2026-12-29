/** 汴京东水门外七里的虹桥一带：按真实大小做的一小段汴河，和七座都城共用走路、行人、天色那一套。
 *  桥、酒楼、河岸由 scripts/walk/blender/hongqiao_pack.py 从 Blender 样板压出来，放在 public/walk/build/hongqiao.bin。
 *  桥长约 21 米、宽约 7.8 米是今人按画推算的；岸上的房屋、摊子、车船是示意。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { City, Point, Sign, WalkView } from './city-model';
import { wineFlag } from './walk-wineflag';
import { roofGrass, stockClutter, strew } from './walk-clutter';
import { addGlims, type Glim } from './walk-bake';
import { loadKit, type Kit } from './walk-kit';
import { landMap } from './walk-land';
import { coatHongqiao, fillShop, splitFront } from './walk-hongqiao-coat';
import { massed, Chunk, hideSlot, hue, place, type Paint } from './walk-parts';
import type { Footing } from './walk-life';
import { makeLitter, type Litter } from './walk-litter';
import { luckAt, makeFine, setProp, setTree, useProps } from './walk-props';
import { makeRooms } from './walk-rooms';
import { rutShape, type Rut } from './walk-ruts';
import { bridgeWood, DRY, edged, rutPaint, TIDELINE } from './walk-scan';
import { Blocks, inRing, SHRINK, STEP } from './walk-space';
import { buildWorld, type Rich, type WalkWorld } from './walk-world';

type Row = [x: number, y: number, z: number, turn: number, size: number, kind?: number];
type Soil = { w: number; h: number; x: number; y: number; step: number };
type Extra = { soil: Soil; place: { house: Row[]; shop: Row; tree: Row[]; reed: Row[]; tuft: Row[] } };

/** 街景里一格是七米（SHRINK），这里不缩小，所以写数据时先乘回去。 */
const far = (points: Point[]): Point[] => points.map(([x, z]) => [x * SHRINK, z * SHRINK]);
const box = (x0: number, z0: number, x1: number, z1: number) => far([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const always = { from: 0 } as const;
const PAINTED = '见于《清明上河图》，位置照画里的先后排，是示意。';
/** 画里认得出、书里有名字的店。街在城门里，从东往西走就是画卷从右往左。 */
const SIGNS: Sign[] = [
  { ...always, name: '十千脚店', board: '十千脚店', at: far([[-19.8, -4.6]])[0], faces: 0, exact: true, kind: '酒楼', lamps: ['十千', '脚店'], sight: true, text: `虹桥边的酒楼，门口的灯箱写着「十千」「脚店」。《东京梦华录》说，京城能自己酿酒的正店有七十二家，其余都叫脚店。可以走进去。${PAINTED}` },
  { ...always, name: '孙羊正店', board: '孫羊店', at: far([[-206, -10]])[0], faces: 0, kind: '酒楼', bower: 'high', lamps: ['孫羊', '正店', '香醪'], sight: true, text: `画里最气派的一座酒楼，门前扎着高高的彩楼，立着灯箱。灯箱上第三块的字，有人读作「香醪」，有人读作「香汤」。${PAINTED}` },
  { ...always, name: '久住王员外家', board: '久住王員外家', at: far([[-228, 10]])[0], faces: Math.PI, kind: '客店', sight: true, text: `一家客店。宋朝的客店常用「久住」两个字招揽客人，意思是开了很久的老店。${PAINTED}` },
  { ...always, name: '刘家上色沉檀拣香铺', board: '劉家上色沉檀揀香鋪', at: far([[-256, -10]])[0], faces: 0, kind: '香铺', sight: true, text: `卖沉香、檀香的铺子，开在十字路口。画上招牌被挡住了一个字，有几种读法。《东京梦华录》说，香铺的人戴顶帽、披披背，一眼就认得出。${PAINTED}` },
  { ...always, name: '王家匹帛铺', board: '王家匹帛鋪', at: far([[-262, 10]])[0], faces: Math.PI, kind: '绸缎铺', text: `卖绸缎布匹。画上的字残缺了，一般读作「王家□绢匹帛铺」。${PAINTED}` },
  { ...always, name: '赵太丞家', board: '趙太丞家', at: far([[-300, -10]])[0], faces: 0, kind: '药铺', sight: true, text: `一家看病兼卖药的铺子，在画卷最左头。太丞是太医里的官名。门两边的大招牌写着治酒伤、调脾胃的丸药。${PAINTED}` },
  { ...always, name: '饮子', board: '飲子', at: far([[-176, 10]])[0], faces: Math.PI, kind: '小摊', text: `卖饮子的摊子。饮子是用草药、果子煎的汤水，相当于那时候的凉茶。${PAINTED}` },
];
/** 城门和城里那条街：交给搭城的程序去盖。 */
const [GATE, MOAT, WEST] = [-132, -116, -334];
const WALL = '画里的城门敞开着，城墙是土墙，没有垛口，也没有人把守，墙头长了树。这和书上对不上：《东京梦华录》说外城有瓮城、马面，垛口密密排着。画的是哪座门，学者说法不一：故宫认为是东角子门，也有人认为画家没有画具体哪一座。';
const TOWN: City = {
  name: '虹桥', order: 99, short: '虹桥', title: '虹桥', dynasties: [], places: [], lead: '', box: [-345 * SHRINK, -90 * SHRINK, 245 * SHRINK, 180 * SHRINK], zones: [], today: undefined,
  walls: [{ ...always, points: far([[GATE, -86], [GATE, 86]]) }], grounds: [{ ...always, points: far([[WEST - 8, -84], [GATE, -84], [GATE, 84], [WEST - 8, 84]]) }],
  gates: [{ ...always, name: '城门', at: [GATE * SHRINK, 0], side: 'e' }], axis: { ...always, name: '城里大街', points: far([[WEST, 0], [-104, 0]]) as [Point, Point], label: [0, 0] },
  rivers: [{ ...always, name: '护龙河', width: 10 * SHRINK, points: far([[MOAT, -200], [MOAT, 200]]), text: '城墙外的护城河，《东京梦华录》叫它护龙河，两岸种着杨柳。' }],
  grids: [{ ...always, name: '街后人家', text: '', rough: true, cols: [[-330, 58], [-266, 58], [-202, 52]].map(([x, w]): Point => [x * SHRINK, w * SHRINK]), rows: [[-80, 58], [22, 58]].map(([y, h]): Point => [y * SHRINK, h * SHRINK]) }],
  steps: [{ time: '1102—1125 年', title: '', text: '' }],
  walk: { show: 0, start: [-13.4 * SHRINK, 12.5 * SHRINK], steps: [''], streets: 'open', shops: 1, dress: 'song', outer: 'earth', door: 1, unguarded: true, avenue: { half: 9, trees: false, ditch: false }, night: ['song'], notes: {}, signs: SIGNS },
  compare: { outline: [], palace: [0, 0, 0, 0], size: '', step: 0 }, sizes: [], note: '', source: '',
} as unknown as City;
export const HONGQIAO: City = {
  ...TOWN, title: '《清明上河图》里的汴河、虹桥和城门', dynasties: ['北宋'], places: ['开封'], lead: '从郊外沿着汴河走到虹桥，再进城门，走到城里的街市。',
  box: [-345 * SHRINK, -84 * SHRINK, 550 * SHRINK, 168 * SHRINK],
  zones: [
    { ...always, name: '虹桥', kind: 'bridge', poly: box(-13, -3.9, 13, 3.9), text: '' },
    { ...always, name: '粮船码头', kind: 'market', poly: box(10.5, 6, 20, 34), text: '江淮的粮船逆着汴河上来，在城外靠岸卸货。《宋史》说，江淮、两浙的米一年有几百万石走汴河进京。' },
    { ...always, name: '桥头街市', kind: 'market', poly: box(13.6, -15, 30, 5.2), text: '过桥的人多，桥头桥上都摆开了摊子，卖吃食、陶器和日用杂货。天圣三年（1025 年）朝廷下过令，京城各河的桥上不许搭铺占道，妨碍车马。' },
    { ...always, name: '郊外', kind: 'garden', build: 'none', poly: box(84, -72, 196, 72), text: '画卷从这里开头：田地、村舍和树林，赶驴的人驮着炭往城里走。村子的样子是示意。' },
  ],
  rivers: [{ ...always, name: '汴河', width: 21 * SHRINK, points: far([[0, -84], [0, 84]]), text: '隋炀帝开通济渠留下的运河，引的是黄河水，所以发黄发浑。东南来的粮食和货物，都走这条河进汴京。' }, ...TOWN.rivers],
  steps: [{ time: '1102—1125 年', title: '《清明上河图》里的汴京城外和街市', text: '样子照《清明上河图》，名字和规矩照《东京梦华录》。从郊外往西走，过虹桥，进城门，一路走到城里的街市。' }],
  walk: {
    ...TOWN.walk!, steps: ['北宋末年'],
    gates: [{ ...always, name: '城门', at: [GATE * SHRINK, 0], text: WALL }], views: [{ ...always, name: '粮船码头', at: far([[15.6, 21.5]])[0], face: far([[6.5, 15]])[0] }],
    bridges: [{ ...always, name: '虹桥', at: [0, 0], text: '桥下没有柱子，大船放倒桅杆就能直接穿过去。桥长约 21 米、宽约 7.8 米，是今人按画推算的，不是实测。《清明上河图》里的大桥是不是它，学者看法不一。' }],
    notes: { 城里大街: '城门里的街市。画里的店一家挨着一家，酒楼、香铺、药铺、客店都有。认得出招牌的几家照画里的先后摆，其余的铺子是示意。', 街上: '城门里的街巷，房屋的疏密是示意。', 城外: '虹桥一带的河岸和村路。画里是春天还是秋天，学者有争论，这里按春天做。房屋、树木和摊子是示意。画把路程压缩过，这里也是。' },
  },
} as unknown as City;
/** 头一眼看见什么：站在桥西南的岸上，望着桥。 */
export const FIRST: WalkView = { x: -13.4, z: 12.5, y: 0, yaw: 126, pitch: 6, hour: 'day' };
export const isHongqiao = (city: City) => city.name === HONGQIAO.name;
export const loadHongqiao = () => loadKit('build/hongqiao');

/** 岸上的地面是 0，水面低 2.47 米；模型里水面是 0，搬过来要往下放。 */
const DROP = 2.47; export const TIDE = -DROP; const BANK = 0; const FLOOR = .34; const HALF = 13; const WIDE = 3.9; const RAIL = 3.55;
const deck = (x: number) => .03 + 2.97 * (.5 + .5 * Math.cos(Math.PI * Math.min(1, Math.abs(x) / HALF)));

export function buildHongqiao(kit: Kit, rich?: Rich): WalkWorld & { footing: Footing } {
  /** 换了扫描材质：石头、木头的棱算出磨损，再摆上过日子的零碎。 */ const real = Boolean(rich?.skins.scan); if (real) stockClutter(rich!.props);
  coatHongqiao(kit, real);
  let near = (_x: number, _z: number) => false; let litter: Litter | null = null;
  const { soil: grid, place: spots } = kit.extra as unknown as Extra; const own: Array<{ dispose: () => void }> = [];
  const levels = kit.parts.soil.attributes.position; const raw = (i: number, k: number) => levels.getY(Math.max(0, Math.min(grid.h - 1, k)) * grid.w + Math.max(0, Math.min(grid.w - 1, i)));
  /** 泥地多高，河底是负的。样板的 y 朝北，这里的 z 朝南。 */
  const earth = (x: number, z: number) => { const u = Math.min(grid.w - 1.001, Math.max(0, (x - grid.x) / grid.step)); const v = Math.min(grid.h - 1.001, Math.max(0, (-z - grid.y) / grid.step)); const [i, k] = [Math.floor(u), Math.floor(v)]; const [a, b] = [u - i, v - k]; const y = (raw(i, k) * (1 - a) + raw(i + 1, k) * a) * (1 - b) + (raw(i, k + 1) * (1 - a) + raw(i + 1, k + 1) * a) * b - DROP; const out = Math.min(1, Math.max(0, (Math.abs(x) - 62) / 10)); return y * (1 - out) - .06 * out; };
  /** 左岸下水的石阶：一级高 .185、宽 .32，两边有垂带石。人踩在石面上；石头底下的土往下挖一截，不然土盖住踏面，只露出一道道石棱。 */
  const onStair = (x: number, z: number) => -x > 10.12 && -x < 15.45 && z > 8.5 && z < 11.7; const tread = (x: number) => Math.min(2.44, -.34 + ((-x - 10.28) / .32) * .185) - DROP;
  const soil = (x: number, z: number) => (onStair(x, z) ? tread(x) : earth(x, z)); const bed = (x: number, z: number) => (-x > 9.9 && -x < 15.3 && z > 8.5 && z < 11.7 ? Math.min(earth(x, z), tread(x) - .5) : earth(x, z));
  const onDeck = (x: number, z: number) => Math.abs(z) < WIDE && Math.abs(x) < HALF + 1.2;
  const height = (x: number, z: number) => (onDeck(x, z) ? deck(x) : Math.max(TIDE, soil(x, z)));
  const water = (x: number, z: number) => Math.abs(x) < 14 && soil(x, z) < TIDE - .05;
  const beneath = (x: number, z: number, feet: number) => onDeck(x, z) && feet < deck(x) - 1;
  const base = buildWorld(TOWN, 0, rich, ({ blocks, group, paints, plot, fronts, lamps }) => {
  blocks.deep = -4;
  const paintOf = (name: Paint, shape: THREE.BufferGeometry) => (shape.attributes.color ? hue(paints[name]) : paints[name]);
  const solid = (mesh: THREE.Mesh, cast = true) => { mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh); return mesh; };
  const pieces = (head: string) => Object.entries(kit.parts).filter(([name]) => name.startsWith(head)).map(([name, shape]) => ({ name: name.slice(head.length).split('|')[0], paint: name.split('|')[1] as Paint, shape: real && /\|(stone|timber)$/.test(name) ? edged(shape) : shape }));

  // ---- 地面、水面 ----
  const span = (cuts: Array<[from: number, to: number, step: number]>) => { const line = cuts.flatMap(([from, to, step]) => Array.from({ length: Math.round((to - from) / step) }, (_, i) => from + i * step)); return [...line, cuts[cuts.length - 1][1]]; };
  const [xs, zs] = [[-900, -300, -120, ...span([[-75, -21, 3], [-21, -8, .5], [-8, 8, 4], [8, 21, .5], [21, 75, 3]]), 120, 300, 900], [-900, -300, -130, ...span([[-75, 8, 1], [8, 9, .2], [9, 11, 1], [11, 12, .2], [12, 45, 1]]), 90, 300, 900]];
  const ground = new THREE.BufferGeometry(); ground.setAttribute('position', new THREE.Float32BufferAttribute(zs.flatMap((z) => xs.flatMap((x) => [x, bed(x, z), z])), 3)); ground.setIndex(zs.slice(1).flatMap((_, k) => xs.slice(1).flatMap((__, i) => { const [a, b] = [k * xs.length + i, (k + 1) * xs.length + i]; return [a, b, a + 1, a + 1, b, b + 1]; }))); ground.setAttribute('uv', new THREE.Float32BufferAttribute(zs.flatMap((z) => xs.flatMap((x) => [x / 22, z / 22])), 2)); ground.computeVertexNormals(); own.push(ground);
  solid(new THREE.Mesh(ground, paints.grass)); const river = new THREE.PlaneGeometry(30, 1800, 1, 60).rotateX(-Math.PI / 2); own.push(river); { const at = river.attributes.position; river.setAttribute('aFlow', new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => [at.getZ(i), at.getX(i), 0, 2]).flat(), 4)); } solid(new THREE.Mesh(river, paints.water), false).position.y = TIDE;

  // ---- 桥、桩、石阶、酒楼 ----
  const [plank, red] = real ? [true, false].map((deck1) => hue(bridgeWood(rich!.skins.scan!, { half: HALF, wide: WIDE, deck: deck1 }))) : []; if (real) own.push(plank, red);
  pieces('bridge-').forEach(({ name, paint, shape }) => { solid(new THREE.Mesh(shape, real && paint === 'timber' ? (name === '桥板' ? plank : red) : paintOf(paint, shape))).position.y = TIDE; }); [...pieces('piles'), ...pieces('steps')].forEach(({ paint, shape }) => { solid(new THREE.Mesh(shape, paintOf(paint, shape))).position.y = TIDE; });
  const [sx, sy] = spots.shop; const sz = -sy; pieces('shop-').forEach(({ name, paint, shape }) => { if (name === '旗' && shape.attributes.uv) { wineFlag(shape, real).forEach((face) => { own.push(face.geometry, face.material as THREE.Material); solid(face).position.set(sx, BANK, sz); }); return; } solid(new THREE.Mesh(shape, paintOf(paint, shape))).position.set(sx, BANK, sz); });
  const slab = ([a, b, c, d]: number[], top: number) => blocks.add(sx + (a + b) / 2, sz - (c + d) / 2, b - a, d - c, top);
  [[-4.95, 4.95, 3, 3.2], [-5.05, -4.85, -3.1, 3.1], [4.85, 5.05, -3.1, 3.1], [-4.95, -1.65, -3.2, -3], [1.65, 4.95, -3.4, -2.7]].forEach((wall) => slab(wall, BANK + 3.5)); [[-3.8, -2.6, -2, -.4], [-.6, .6, -.3, 1.3], [-3.95, -2.75, -5.7, -4.8], [2.1, 3.4, -5.95, -4.95]].forEach((table) => slab(table, FLOOR + .8)); slab([1.9, 4.7, 2.5, 3.1], FLOOR + 1.9);
  const floor = blocks.add(sx, sz, 11, 7.6, FLOOR); floor.lip = true; [[-1.65, 0], [1.65, 0], [-4.85, -6.25], [-1.65, -6.25], [1.55, -6.25]].forEach(([x, y]) => blocks.add(sx + x, sz - y, .3, .3, BANK + 3.4));
  blocks.roof(sx, sz, 11.7, 8.6, 0, BANK + 3.4, BANK + 6.4, { eave: BANK + 3.75, half: 5.8, thin: .35 });

  // ---- 水边一排护岸的木桩：样子和疏密都是示意 ----
  const stakes: THREE.Matrix4[] = []; for (const s of [1, -1]) for (let z = -72; z < 72; z += .42) { if (Math.abs(z) < 6.5 || luckAt(z, s, 5) < .16 || (s < 0 && z > 8.2 && z < 12) /* 石阶口上不打桩 */) continue; let x = 6; while (x < 15 && soil(s * x, z) < TIDE + .12) x += .15; if (x >= 15 || x < 7) continue; const luck = luckAt(z, s, 3); const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((luckAt(z, s, 7) - .5) * .16, luck * 6, (luckAt(z, s, 9) - .5) * .16)); stakes.push(new THREE.Matrix4().makeTranslation(s * (x - .1 + luck * .12), TIDE - .5, z).multiply(lean).scale(new THREE.Vector3(.8 + luck * .5, .82 + luckAt(z, s, 4) * .5, .8 + luck * .5))); }
  if (stakes.length) { const post = new THREE.CylinderGeometry(.07, .085, 1, 7).translate(0, .5, 0); own.push(post); const row = new THREE.InstancedMesh(post, massed(paints.timber), stakes.length); stakes.forEach((at, i) => { row.setMatrixAt(i, at); row.setColorAt(i, new THREE.Color(0x6b5a48).multiplyScalar(.7 + luckAt(i, 1, 2) * .5)); }); row.frustumCulled = false; own.push(row); solid(row); }

  // ---- 两岸的铺子和人家：走近了才画全部的梁架 ----
  const houses = spots.house.map(([x0, y, , turn, size]) => [Math.abs(x0 + 23.4) < .1 && y < 0 ? -82.6 : x0, y, turn, size] /* 石阶顶上正对着这家的山墙，挪到街西头去，让出上街的路 */).map(([x, y, turn, size]) => ({ x, z: -y, turn, at: place(x, BANK, -y, turn, size, size, size), size })); fronts.push([sx, sz + 3.8, 0], [-5, 0, 0], [0, .6, 0], [5, 0, Math.PI], [15.6, 0, 0], [-16, 0, 0], [16.5, 13, 0], ...[88, 104, 122, 140].map((x): [number, number, number] => [x, 0, 0]), [-88, 0, 0], [-100, 0, 0]);
  houses.forEach(({ x, z, turn, size }) => { blocks.add(x, z, 10.2 * size, 6.4 * size, BANK + 3.6, turn); blocks.roof(x, z, 11.7 * size, 8.6 * size, turn, BANK + 3.4 * size, BANK + 6.4 * size, { eave: BANK + 3.75 * size, half: 5.8 * size, thin: .35 }); if (Math.abs(z) < 62 && Math.abs(x) < 62) fronts.push([x + Math.sin(turn) * 3.8, z + Math.cos(turn) * 3.8, turn]); });
  const sells = ({ z }: { z: number }) => Math.abs(z) < 12; const homes = houses.filter((one) => !sells(one)); type Home = (typeof houses)[number]; // 沿街的开着铺子
  const row = (shape: THREE.BufferGeometry, paint: Paint, fine: boolean, who: Home[]) => { const mesh = new THREE.InstancedMesh(shape, massed(paintOf(paint, shape)), who.length); mesh.frustumCulled = false; own.push(mesh); solid(mesh); if (!fine) who.forEach(({ at }, i) => mesh.setMatrixAt(i, at)); else mesh.count = 0; return mesh; };
  const detail = pieces('house-').flatMap(({ name, paint, shape }) => { const fine = name === '木' || name === '石'; const [body, front] = name === '木' || name === '板' ? splitFront(shape, () => { const one = new THREE.BufferGeometry(); own.push(one); return one; }) : [shape, null]; const rows = [{ mesh: row(body, paint, fine, houses), who: houses }, ...(front ? [{ mesh: row(front, paint, fine, homes), who: homes }] : [])]; return fine ? rows : []; });
  const NEAR = rich?.small ? 18 : 30; let [hx, hz] = [1e9, 1e9]; const showNear = (x: number, z: number) => { if (Math.hypot(x - hx, z - hz) < 2.5) return false; [hx, hz] = [x, z]; detail.forEach(({ mesh, who }) => { const close = who.filter((one) => Math.hypot(one.x - x, one.z - z) < NEAR); mesh.count = close.length; close.forEach(({ at }, i) => mesh.setMatrixAt(i, at)); mesh.instanceMatrix.needsUpdate = true; }); return true; };

  // ---- 树、草、摊子、车、牲口 ----
  const chunk = plot;
  spots.tree.forEach(([x0, y0, z, turn, size, kind]) => { /* 挪开两棵：一棵进来头一眼挡着桥，一棵紧贴着岸上的路，回头就挡半个画面 */ const aside = Math.abs(x0 + 16.67) < .1 && Math.abs(y0 + 37.3) < .1; const x = aside ? -22 : x0; const y = aside ? -41 : x < 0 && Math.abs(y0 + 18.6) < 1 ? -26 : y0; setTree(chunk(x, -y), kind === 3 && luckAt(x, y) < .6 ? 'broad' : 'willow', luckAt(x, y, 2), x, z - DROP, -y, turn, size, /* 岸边的朝河面歪 */ Math.abs(x) < 16.5 ? (x > 0 ? Math.PI : 0) : undefined); if (Math.abs(x) < 75) blocks.add(x, -y, .7, .7, z - DROP + 3); });
  /** 摆一件东西，脚下多高就摆多高。wide、deep、high 有数的会挡路。 */
  const put = (name: string, x: number, z: number, turn = 0, size = 1, solidBox?: [number, number, number], up = 0) => { const y = height(x, z); setProp(chunk(x, z), name, place(x, y + up, z, turn, size, size, size)); if (solidBox) blocks.add(x, z, solidBox[0], solidBox[1], y + solidBox[2], turn); };
  /** 离桥头远的草和芦苇隔一丛种一丛，种下的放大一点，省一半的面。 */
  const sparse = (x: number, y: number, i: number) => (Math.hypot(x, y) < 24 ? 1 : i % 2 ? 0 : 1.35);
  if (rich) { spots.reed.forEach(([x, y, z, turn, raw], i) => { const size = raw * sparse(x, y, i); if (size) setProp(chunk(x, -y), 'reed', place(x, z - DROP, -y, turn, size, size, size)); }); /* 岸上的草 walk-grass.ts 会长，这里只管斜坡上的 */ spots.tuft.forEach(([x, y, z, turn, raw], i) => { const size = raw * sparse(x, y, i); if (size && Math.abs(x) < 14 && z < DROP - .9 /* 只长在坡上，路边的不要 */) setProp(chunk(x, -y), 'tuft', place(x, z - DROP, -y, turn, size, size, size)); }); }
  if (rich) houses.filter(sells).forEach(({ x, z, turn }, k) => { const [c, n] = [Math.cos(turn), Math.sin(turn)]; fillShop(k, (name, side, out, y, spin = 0) => { setProp(chunk(x, z), name, place(x + c * side + n * out, BANK + y, z - n * side + c * out, turn + spin)); }); });
  const WARES = ['wares-pottery', 'wares-food', 'wares-sundry']; const stall = (x: number, z: number, turn: number, k: number) => { put('booth', x, z, turn, 1, [2.7, 1.1, .8]); put(WARES[k % 3], x, z, turn, 1, undefined, .757); };
  // 桥上两边摆摊，中间留路；坡上只铺席子、放筐。
  /* 桥顶正中是看河的地方，摊子让到两边 */ [[-5.1, 2.5, Math.PI, 0], [5.1, 2.5, Math.PI, 1], [-5.3, -2.5, 0, 2]].forEach(([x, z, turn, k]) => stall(x, z, turn, k)); [[-7.6, 2.75, 'basket-fruit'], [-6.7, 2.75, 'basket-greens'], [6.4, -2.75, 'jar'], [7, -2.7, 'jar'], [7.7, -2.75, 'basket-fruit'], [-7.9, -2.75, 'tray'], [7.4, 2.7, 'cloth-bolts']].forEach(([x, z, name]) => put(name as string, x as number, z as number));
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
  const barge = (x: number, z: number, turn: number, tilt: number) => { const at = place(x, TIDE + .04, z, turn); const home = chunk(x, z); setProp(home, 'barge', at); setProp(home, 'barge-rudder', new THREE.Matrix4().multiplyMatrices(at, place(0, 1.7, -8.88))); setProp(home, 'barge-mast', new THREE.Matrix4().multiplyMatrices(at, place(0, 2.92, 1.55)).multiply(new THREE.Matrix4().makeRotationX(tilt))); if (!tilt) setProp(home, 'barge-stays', at); blocks.add(x, z, 3.5, 15.5, TIDE + 1, turn, TIDE - 1); };
  barge(7.4, 14.5, 0, 0); barge(7.5, 34, Math.PI, 0); barge(-1.4, 13.5, Math.PI, -1.28); barge(-7.4, -30, 0, 0); setProp(chunk(-6.6, 24), 'skiff', place(-6.6, TIDE + .04, 24, .2)); blocks.add(-6.6, 24, 1.5, 6.6, TIDE + .6, .2, TIDE - 1);

  // ---- 桥上、船上、码头的灯 ---- 摊棚前檐、船篷口、卸粮处的竹竿上各挂一盏。算光的时候还没有它们，光由 walk-bake.ts 的 addGlims 补。
  const hung: Glim[] = []; const hang = (at: THREE.Matrix4, x: number, y: number, z: number, power = 1, under?: number) => { const spot = new THREE.Vector3(x, y, z).applyMatrix4(at); hung.push([spot.x, spot.y, spot.z, power, under]); };
  [[-5.1, 2.5, Math.PI], [5.1, 2.5, Math.PI], [-5.3, -2.5, 0]].forEach(([x, z, turn]) => hang(place(x, height(x, z), z, turn), .85, 1.98, .98, 1, height(x, z) - .5));
  [[7.4, 14.5, 0], [7.5, 34, Math.PI], [-1.4, 13.5, Math.PI]].forEach(([x, z, turn]) => hang(place(x, TIDE + .04, z, turn), x < 0 ? .95 : -.95 * Math.cos(turn), 1.98, 1.72, .7)); hang(place(-6.6, TIDE + .04, 24, .2), 0, .93, 1.02, .3);
  { const [x, z] = [13.7, 13.2]; const y = height(x, z); const pole = mergeGeometries([new THREE.CylinderGeometry(.028, .042, 3, 7).translate(0, 1.5, 0), new THREE.CylinderGeometry(.018, .022, .62, 6).rotateZ(Math.PI / 2).translate(.26, 2.78, 0)])!; own.push(pole); solid(new THREE.Mesh(pole, paints.timber)).position.set(x, y, z); hung.push([x + .5, y + 2.33, z]); }
  hung.forEach(([x, y, z]) => lamps.push([x, y, z, 1])); addGlims(hung);

  if (real) {
    /** 路和水边不摆：桥头两条街、沿河的纤道、码头、去酒楼门口的一段。 */ const road = (x: number, z: number) => Math.abs(z) < 4.9 || (Math.abs(x) > 12 && Math.abs(x) < 18.3) || Math.abs(x) <= 12 || soil(x, z) < -.3;
    strew([...houses.map(({ x, z, turn, size }) => ({ x, z, turn, w: 10.2 * size, d: 6.6 * size })), { x: sx, z: sz, turn: 0, w: 10.4, d: 6.6 }].filter(({ x, z }) => Math.abs(x) < 72 && Math.abs(z) < 62), { chunk, blocks, height, keep: road });
    roofGrass(houses.filter(({ x, z }) => Math.abs(x) < 72 && Math.abs(z) < 62), kit.parts['house-瓦|tile'], chunk);
    // 街上几趟车压出来的辙，屋后檐口滴出来的沟。
    const lines: Rut[] = [[14.5, 78, 1.5], [14.5, 78, -1.9], [-78, -14.5, 1.7], [-78, -14.5, -1.6]].flatMap(([x0, x1, z]) => [-.62, .62, -.30, .98].map((off, i): Rut => ({ line: Array.from({ length: 9 }, (_, k): [number, number] => [x0 + ((x1 - x0) * k) / 8, z + off + Math.sin(k * 1.3 + z + (i > 1 ? 2 : 0)) * .28]), kind: 0, deep: i < 2 ? .045 : .028, strong: i < 2 ? 1 : .6 })));
    houses.filter(({ x, z }) => Math.abs(x) < 72 && Math.abs(z) < 62).concat([{ x: sx, z: sz, turn: 0, at: new THREE.Matrix4(), size: 1 }]).forEach(({ x, z, turn, size }) => [-4.36, 4.74].forEach((b) => { const [c, s] = [Math.cos(turn), Math.sin(turn)]; lines.push({ line: [-5.7, 5.7].map((a): [number, number] => [x + (a * c + b * s) * size, z + (-a * s + b * c) * size]), kind: 1, deep: .012, strong: .9 }); }));
    const ruts = rutShape(lines, (x, z) => Math.max(-.05, soil(x, z)), rich!.small ? 1 : .5); own.push(ruts); const rutSkin = rutPaint(rich!.skins.scan!); own.push(rutSkin); const marks = new THREE.Mesh(ruts, rutSkin); marks.receiveShadow = true; group.add(marks);
    TIDELINE.value = TIDE;
    if (rich!.skins.scan!.tier === 'fine') { const beside = (z: number) => Math.min(1, Math.max(0, (Math.abs(z) - 1.6) / 3.4)); litter = makeLitter({ stone: massed(hue(paints.stone)), dry: massed(hue(paints.tint)) }, { height, much: (x, z) => (onDeck(x, z) || soil(x, z) < -1.9 || !blocks.free(x, z, .05) ? 0 : Math.abs(z) < 5.2 ? .16 + .52 * beside(z) : .62) }); own.push(litter); group.add(litter.group); }
  }
  near = showNear;
  houses.slice(0, 18).forEach(({ x, z, turn }) => lamps.push([x + Math.sin(turn) * 3.9 + Math.cos(turn) * 3.2, BANK + 2.9, z + Math.cos(turn) * 3.9 - Math.sin(turn) * 3.2, 1])); lamps.push([sx - 2.4, BANK + 2.9, sz + 4.2, 1], [sx + 2.4, BANK + 2.9, sz + 4.2, 1]);

  // ---- 哪里踩秃、哪里潮 ----
  const bare: Point[][] = [[[-131, -5.8], [215, -5.8], [215, 5.8], [-131, 5.8]], [[-19.5, -80], [-14, -80], [-14, 48], [-19.5, 48]], [[14, -80], [19.5, -80], [19.5, 48], [14, 48]], /* 河边那家脚店：不登记，草就从地板里长出来 */ [[sx - 5.8, sz - 4], [sx + 5.8, sz - 4], [sx + 5.8, sz + 5.4], [sx - 5.8, sz + 5.4]], ...houses.map(({ x, z, turn }): Point[] => { const [c, s] = [Math.cos(turn), Math.sin(turn)]; return ([[-6, -5], [6, -5], [6, 7], [-6, 7]] as Point[]).map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); })];
  // 郊外：一队驮炭的驴往城里走，路边田里堆着草。
  [0, 1, 2, 3, 4].forEach((i) => { const [x, z] = [112 + i * 3.1, 1.4 + Math.sin(i * 2) * .4]; beast('donkey', x, z, -Math.PI / 2 + Math.sin(i) * .1, 'donkey-pack'); }); cart('wagon', 158, -1.6, -Math.PI / 2); beast('ox', 154.6, -1.6, -Math.PI / 2, 'ox-yoke');
  // 城门口、街上：大伞下的小摊、轿子、拦车马的杈子。
  [[-92, 6.4, Math.PI, 0], [-99, -6.4, 0, 1], [-164, 5.6, Math.PI, 2], [-187, -5.6, 0, 0], [-216, 5.6, Math.PI, 1], [-243, -5.6, 0, 2], [-274, 5.6, Math.PI, 0], [-288, -5.6, 0, 1]].forEach(([x, z, turn, k]) => { put('umbrella', x, z, turn, 1, [2, .7, .8]); put(WARES[k % 3], x, z, turn, 1, undefined, .757); });
  put('sedan', -196, 1.8, Math.PI / 2, 1, [3.6, 1, 1.5]); put('sedan', -84, -2.4, -Math.PI / 2, 1, [3.6, 1, 1.5]); for (const z of [-7.4, 7.4]) put('barrier', -107, z, Math.PI / 2, 1, [.8, 2, 1]); cart('barrow', -170, -2.2, -Math.PI / 2); cart('wagon', -236, 1.6, Math.PI / 2); beast('ox', -232.6, 1.6, Math.PI / 2, 'ox-yoke'); beast('donkey', -262, -1.8, Math.PI / 2, 'donkey-pack');
  // 城里街上树不多，隔一段一棵；土墙头上长着草和小树。
  [[-160, -6.6], [-191, 6.8], [-222, -6.6], [-247, 6.8], [-281, -6.6], [-311, 6.8], [-98, 8.6], [-92, -9.4]].forEach(([x, z], i) => { setTree(plot(x, z), i % 3 ? 'broad' : 'willow', luckAt(x, z, 2), x, 0, z, i * 1.9, .72 + (i % 3) * .12); blocks.add(x, z, .6, .6, 3.4); });
  for (let z = -82, i = 0; z < 84; z += 2.3, i += 1) { if (Math.abs(z) < 9) continue; const x = GATE + (luckAt(z, 3) - .5) * 4.6; if (rich) setProp(plot(x, z), 'tuft', place(x, 6.4, z, i, 1.1, 1, 1.1)); if (i % 6 === 2) setTree(plot(x, z), 'broad', luckAt(x, z, 2), x, 6.35, z, i, .3 + luckAt(z, 5) * .16); }
  return { box: [-360, -130, 220, 130], bare, rivers: [{ line: [[0, -900], [0, 900]], half: 10.6 }], cottages: [[96, -13, 8.4, 5, 0], [108, -17, 6.2, 4.4, .5], [101, -25, 7, 4.6, -.2], [126, 13.5, 8.6, 5, Math.PI], [138, 17, 6.4, 4.4, 2.8], [131, 25, 7, 4.6, Math.PI], [168, -14, 8, 4.8, .15], [180, -20, 6.2, 4.4, -.3]],
    fields: [[102, 22, 30, 24], [146, -26, 34, 30], [172, 24, 40, 28], [112, -50, 44, 26], [150, 54, 56, 22]], wild: [[[80, -74], [206, -74], [206, 74], [80, 74]]], keep: (x, z, r) => Math.abs(z) < 7 + r };
  });
  const climb: WalkWorld['climb'] = (x0, z0, x1, z1, feet) => { if (town(x1)) return base.climb(x0, z0, x1, z1, feet); const [from, to] = [onDeck(x0, z0), onDeck(x1, z1)]; const high = Math.max(deck(x0), deck(x1)); if (feet === undefined) { if (from !== to && Math.abs(x0) < HALF - .4) return false; return Math.abs(height(x1, z1) - height(x0, z0)) < .7 * Math.max(.4, Math.hypot(x1 - x0, z1 - z0)) + .3 && !(to && Math.abs(z1) > RAIL - .3); } if (from !== to && Math.abs(x0) < HALF && !beneath(x0, z0, feet) && !beneath(x1, z1, feet)) return feet > high + .8; return true; };
  /** 行人走得了、站得住的地方：岸上要平，河边木桩里外的斜坡、桥台两边的土坡都不走人；桥面只管过，桥台那两段陡坡上不停下来。 */
  const footing: Footing = (x, z, stay) => { if (town(x)) return true; if (onDeck(x, z)) return !stay || Math.abs(x) < 8.5 || Math.abs(x) > HALF + 1; const at = soil(x, z); const steep = Math.max(...[[.8, 0], [0, .8], [.57, .57], [.57, -.57]].map(([a, b]) => Math.abs(soil(x + a, z + b) - soil(x - a, z - b)) / 1.6)); return at > (stay ? -.35 : -.6) && steep < (stay ? .26 : .36); };
  const town = (x: number) => x < -80; const edge: Point[] = [[-345, -84], [205, -84], [205, 84], [-345, 84]]; const dispose = base.dispose;
  return {
    ...base, quays: [{ line: [[0, -80], [0, 80]], half: 10 }], footing, brush: (x0, z0, x1, z1, feet) => town(x1) && Boolean(base.brush?.(x0, z0, x1, z1, feet)), bridges: [...base.bridges, { x: 0, z: 0, turn: 0, length: HALF * 2, wide: WIDE * 2, rise: 2.97, name: '虹桥' }], inside: (x, z) => inRing(edge, x, z),
    wet: (x, z) => (town(x) ? base.wet(x, z) : !onDeck(x, z) && water(x, z)), water: (x, z) => (town(x) ? base.water(x, z) : water(x, z)), height: (x, z) => (town(x) ? base.height(x, z) : height(x, z)),
    ground: (x, z, feet) => (town(x) ? base.ground(x, z, feet) : beneath(x, z, feet) ? Math.max(TIDE, soil(x, z)) : height(x, z)), above: (x, z, feet) => (town(x) ? base.above(x, z, feet) : beneath(x, z, feet) ? deck(x) - .75 : Infinity), plank: (x, y, z) => (town(x) ? base.plank(x, y, z) : onDeck(x, z) && Math.abs(y - deck(x) + .35) < .55),
    afloat: (x, z, feet) => (town(x) ? base.afloat(x, z, feet) : feet < TIDE + .3 && water(x, z) && (!onDeck(x, z) || beneath(x, z, feet))), climb,
    pass(x0, z0, x1, z1, feet) {
      if (x1 < WEST - 6 || x1 > 205 || Math.abs(z1) > 84) return false; if (town(x1)) return base.pass(x0, z0, x1, z1, feet); if (!climb(x0, z0, x1, z1, feet)) return false;
      const under = beneath(x1, z1, feet); if (under && soil(x1, z1) > TIDE + .9) return false; if (!under && onDeck(x1, z1) && deck(x1) - feet > .6) return false; // 桥洞两头是石桥台
      if (!under && onDeck(x1, z1) && Math.abs(z1) > RAIL && Math.abs(x1) < HALF && Math.abs(z1) > Math.abs(z0) && feet < deck(x1) + .8) return false;
      return under || onDeck(x1, z1) || soil(x1, z1) - Math.max(feet, TIDE) < STEP + .4;
    },
    refine: (x, z, flying) => { const [a, b, c] = [base.refine(x, z, flying), near(flying ? 1e6 : x, z), litter?.follow(x, z, flying) ?? false]; return a || b || c; },
    dispose: () => { own.forEach((item) => item.dispose()); TIDELINE.value = DRY; dispose(); },
  };
}
