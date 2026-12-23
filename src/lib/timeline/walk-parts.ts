/** 走进城里用的构件：贴图、屋顶、殿堂、城门、店铺、树、小人。尺寸都按真人比例，单位米。
 *  贴图现画，不下载图片。样子参照唐代建筑的通用做法（直棂窗、人字拱、庑殿顶），不对应具体哪一座。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PASS, type Blocks, type GateKind } from './walk-space';

export const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rand = seeded(4242);
type Pen = CanvasRenderingContext2D;
function paint(w: number, h: number, draw: (pen: Pen, w: number, h: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}
const grain = (pen: Pen, w: number, h: number, count: number, colors: string[], size: number, alpha = .25) => {
  for (let i = 0; i < count; i += 1) { pen.globalAlpha = alpha * rand(); pen.fillStyle = colors[Math.floor(rand() * colors.length)]; pen.fillRect(rand() * w, rand() * h, size * (.5 + rand() * 2), size * (.5 + rand())); }
  pen.globalAlpha = 1;
};
/** 夯土：一层一层的横纹。 */
const earth = (pen: Pen, w: number, h: number) => {
  pen.fillStyle = '#c3a478'; pen.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 21.33) { pen.fillStyle = `rgba(${rand() > .5 ? '120,88,52' : '226,200,156'},${.1 + rand() * .16})`; pen.fillRect(0, y, w, 19); pen.fillStyle = 'rgba(95,66,38,.35)'; pen.fillRect(0, y + 19, w, 1.6); }
  grain(pen, w, h, 9000, ['#7d5c37', '#e2c896', '#a98558'], 2.4);
};
const tile = (pen: Pen, w: number, h: number) => {
  for (let x = 0; x < w; x += 32) { const shade = pen.createLinearGradient(x, 0, x + 32, 0); [[0, '#363d40'], [.22, '#4a5255'], [.5, '#8b9596'], [.78, '#4d5558'], [1, '#343b3e']].forEach(([at, color]) => shade.addColorStop(at as number, color as string)); pen.fillStyle = shade; pen.fillRect(x, 0, 32, h); }
  for (let y = 0; y < h; y += 32) { pen.fillStyle = 'rgba(25,29,31,.4)'; pen.fillRect(0, y, w, 3); pen.fillStyle = 'rgba(255,255,255,.08)'; pen.fillRect(0, y + 3, w, 3); }
  grain(pen, w, h, 1800, ['#2c3234', '#a4adab', '#6f6f58'], 3, .3);
};
const stone = (pen: Pen, w: number, h: number) => {
  pen.fillStyle = '#d8cdb4'; pen.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 ? -64 : 0; x < w; x += 128) { pen.fillStyle = `rgba(${rand() > .5 ? '170,155,125' : '236,226,203'},${rand() * .5})`; pen.fillRect(x + 2, y + 2, 124, 60); pen.strokeStyle = 'rgba(110,95,68,.5)'; pen.lineWidth = 2; pen.strokeRect(x + 1, y + 1, 126, 62); }
  grain(pen, w, h, 3000, ['#8f8163', '#f3ead3'], 2);
};
const ground = (pen: Pen, w: number, h: number) => {
  pen.fillStyle = '#cdb289'; pen.fillRect(0, 0, w, h);
  grain(pen, w, h, 26000, ['#a98b62', '#e6d2ab', '#b89a70', '#8f7550'], 3, .22);
};
const grass = (pen: Pen, w: number, h: number) => { pen.fillStyle = '#a9a873'; pen.fillRect(0, 0, w, h); grain(pen, w, h, 16000, ['#7d8a50', '#c7bd86', '#8f9a5c', '#b5a472'], 3, .4); };
/** 一间屋面：两边是柱，上面额枋和人字拱，中间直棂窗、板门或敞开的铺面。 */
type Bay = 'window' | 'door' | 'open';
function bay(pen: Pen, x0: number, kind: Bay, wood: string, plaster: string) {
  const [w, h] = [256, 256];
  pen.save(); pen.translate(x0, 0); pen.beginPath(); pen.rect(0, 0, w, h); pen.clip();
  pen.fillStyle = plaster; pen.fillRect(0, 0, w, h); grain(pen, w, h, 1600, ['#c9b78f', '#fffaf0'], 2, .3);
  pen.fillStyle = wood; [[0, 0, 18, h], [w - 18, 0, 18, h], [0, 26, w, 18], [0, h - 14, w, 14]].forEach(([x, y, a, b]) => pen.fillRect(x, y, a, b));
  pen.lineWidth = 9; pen.strokeStyle = wood; pen.beginPath(); pen.moveTo(w / 2 - 30, 26); pen.lineTo(w / 2, 2); pen.lineTo(w / 2 + 30, 26); pen.stroke();
  if (kind === 'window') { pen.fillStyle = '#2d2119'; pen.fillRect(50, 78, w - 100, 96); pen.fillStyle = '#6f7f58'; for (let x = 58; x < w - 56; x += 15) pen.fillRect(x, 78, 8, 96); pen.strokeStyle = wood; pen.lineWidth = 10; pen.strokeRect(50, 78, w - 100, 96); pen.fillStyle = wood; pen.fillRect(18, 196, w - 36, 9); }
  if (kind === 'door') { pen.fillStyle = '#743022'; pen.fillRect(48, 62, w - 96, h - 62); pen.fillStyle = '#421a12'; pen.fillRect(w / 2 - 2, 62, 4, h); pen.strokeStyle = '#4b1f16'; pen.lineWidth = 8; pen.strokeRect(48, 62, w - 96, h - 58); pen.fillStyle = '#d4a94c'; for (let y = 88; y < h - 20; y += 34) for (let x = 66; x < w - 60; x += 25) { pen.beginPath(); pen.arc(x, y, 4.4, 0, 7); pen.fill(); } }
  if (kind === 'open') {
    const dark = pen.createLinearGradient(0, 50, 0, h); dark.addColorStop(0, '#1d140e'); dark.addColorStop(1, '#4a3320'); pen.fillStyle = dark; pen.fillRect(18, 48, w - 36, h - 48);
    const goods = ['#a65a34', '#d3b06a', '#6d7f86', '#b9835a', '#8a4a3a', '#c8c0a0'];
    for (const y of [92, 134]) { pen.fillStyle = 'rgba(150,104,60,.7)'; pen.fillRect(28, y, w - 56, 6); for (let x = 34; x < w - 40; x += 20) { pen.fillStyle = goods[Math.floor(rand() * goods.length)]; const s = 10 + rand() * 14; pen.fillRect(x, y - s, 13, s); } }
  }
  pen.restore();
}
/** 四格一张：窗、门、敞铺、白墙。同一张贴图管一座房的四面，画起来省。 */
const facade = (wood: string, plaster: string) => paint(1024, 256, (pen) => { bay(pen, 0, 'window', wood, plaster); bay(pen, 256, 'door', wood, plaster); bay(pen, 512, 'open', wood, plaster); pen.fillStyle = plaster; pen.fillRect(768, 0, 256, 256); pen.save(); pen.translate(768, 0); grain(pen, 256, 256, 2200, ['#c9b78f', '#fffaf0', '#a98e62'], 2.5, .3); pen.fillStyle = wood; pen.fillRect(0, 26, 256, 14); pen.fillRect(0, 242, 256, 14); pen.restore(); });
const BAY_AT: Record<Bay | 'plain', number> = { window: 0, door: 1, open: 2, plain: 3 };

export type Paint = 'earth' | 'tile' | 'stone' | 'red' | 'shop' | 'wood' | 'dark' | 'ridge' | 'under' | 'tint' | 'water' | 'ground' | 'grass';
export function makePaints(): Record<Paint, THREE.Material> {
  const mat = (extra: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: .95, ...extra });
  return {
    earth: mat({ map: paint(512, 512, earth) }), tile: mat({ map: paint(256, 256, tile), side: THREE.DoubleSide }), stone: mat({ map: paint(512, 256, stone) }),
    red: mat({ map: facade('#8e3d2c', '#e9dcbf') }), shop: mat({ map: facade('#6f4630', '#dccaa4') }),
    wood: mat({ color: 0x7c3a2a }), dark: mat({ color: 0x5b3b28 }), ridge: mat({ color: 0x4d5557 }), under: mat({ color: 0x6b3426, side: THREE.DoubleSide }),
    tint: mat({ color: 0xffffff, side: THREE.DoubleSide }), water: mat({ color: 0x6f9aa3, roughness: .22, metalness: .1 }), ground: mat({ map: paint(1024, 1024, ground) }), grass: mat({ map: paint(512, 512, grass) }),
  };
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** 摆放：位置、转角、大小。 */
export const place = (x: number, y: number, z: number, turn = 0, w = 1, h = 1, d = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn), V(w, h, d));

/** 一格格的曲面：fn 给出位置和贴图坐标。 */
function sheet(cols: number, rows: number, fn: (u: number, v: number) => [number, number, number, number, number]) {
  const position: number[] = []; const uv: number[] = []; const index: number[] = [];
  for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= cols; i += 1) { const [x, y, z, s, t] = fn(i / cols, j / rows); position.push(x, y, z); uv.push(s, t); }
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) { const a = j * (cols + 1) + i; index.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
/** 盒子，贴图按每 unit 米铺一遍；底面在 y=0。 */
export function boxOf(w: number, h: number, d: number, unit = 6) {
  const geometry = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0); const uv = geometry.attributes.uv;
  [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]].forEach(([a, b], face) => { for (let i = face * 4; i < face * 4 + 4; i += 1) uv.setXY(i, (uv.getX(i) * a) / unit, (uv.getY(i) * b) / unit); });
  return geometry;
}
const flatQuad = (corners: number[][], uv: number[][]) => { const [a, b, c, d] = corners; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g; };
const facadeUv = (kind: Bay | 'plain', lo = 0, hi = 1) => { const at = BAY_AT[kind] / 4; return [[at + .001, lo], [at + .249, lo], [at + .249, hi], [at + .001, hi]]; };

/** 民房（长宽高都是 1，屋脊沿东西向，门朝 +z）：墙连山尖一块，屋面一块，成批摆。 */
export function houseShapes(front: Bay[] = ['window', 'door', 'window'], back: Bay | 'plain' = 'plain', ribs = 4.2) {
  const walls: THREE.BufferGeometry[] = [];
  front.forEach((kind, i) => { const [l, r] = [-.5 + i / front.length, -.5 + (i + 1) / front.length]; walls.push(flatQuad([[l, 0, .5], [r, 0, .5], [r, 1, .5], [l, 1, .5]], facadeUv(kind))); });
  walls.push(flatQuad([[.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, -.5], [.5, 1, -.5]], facadeUv(back)));
  for (const s of [1, -1]) {
    walls.push(flatQuad([[s * .5, 0, s * .5], [s * .5, 0, -s * .5], [s * .5, 1, -s * .5], [s * .5, 1, s * .5]], facadeUv('plain')));
    walls.push(flatQuad([[s * .5, 1, s * .5], [s * .5, 1, -s * .5], [s * .5, 1.5, 0], [s * .5, 1.5, 0]], facadeUv('plain', .3, .7)));
  }
  const roof = [1, -1].map((f) => sheet(1, 3, (u, t) => [(u - .5) * 1.13 * f, .93 + .66 * (t * .7 + t * t * .3), f * .74 * (1 - t), u * ribs, t * (ribs > 6 ? .4 : 1.7)]));
  return { walls: mergeGeometries(walls)!, roof: mergeGeometries(roof)! };
}

/** 零件攒着：成批的按「形状 + 材料」合成一次画，大房子的零件焊成一块。一片地方一个，走远了整片不画。 */
export class Chunk {
  private many = new Map<string, { geometry: THREE.BufferGeometry; paint: Paint; items: Array<[THREE.Matrix4, number?]> }>();
  private solid = new Map<Paint, THREE.BufferGeometry[]>();
  put(key: string, geometry: THREE.BufferGeometry, paintName: Paint, matrix: THREE.Matrix4, color?: number) {
    if (!this.many.has(key)) this.many.set(key, { geometry, paint: paintName, items: [] });
    this.many.get(key)!.items.push([matrix, color]);
  }
  weld(paintName: Paint, geometry: THREE.BufferGeometry, matrix?: THREE.Matrix4) {
    if (matrix) geometry.applyMatrix4(matrix);
    if (!this.solid.has(paintName)) this.solid.set(paintName, []);
    this.solid.get(paintName)!.push(geometry);
  }
  build(paints: Record<Paint, THREE.Material>) {
    const group = new THREE.Group(); const color = new THREE.Color();
    this.many.forEach(({ geometry, paint: name, items }) => {
      const mesh = new THREE.InstancedMesh(geometry, paints[name], items.length);
      items.forEach(([matrix, tint], i) => { mesh.setMatrixAt(i, matrix); if (tint !== undefined) mesh.setColorAt(i, color.setHex(tint)); });
      mesh.computeBoundingSphere();
      group.add(mesh);
    });
    this.solid.forEach((list, name) => { const mesh = new THREE.Mesh(mergeGeometries(list)!, paints[name]); mesh.userData.own = true; group.add(mesh); });
    group.children.forEach((mesh) => { mesh.castShadow = mesh.receiveShadow = true; });
    const ball = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere());
    return { group, ball };
  }
}

/** 屋顶：坡面往里凹、檐角微翘。hip 四面坡（庑殿），否则两面坡（悬山）。 */
export function roof(chunk: Chunk, at: THREE.Matrix4, w: number, d: number, h: number, hip: boolean) {
  const ridge = hip ? Math.max(w * .1, w / 2 - (d / 2) * .86) : w / 2; const lift = hip ? Math.min(1.1, d * .055) : .1; const unit = 2.4;
  const rise = (t: number, s: number) => h * (t * .62 + t * t * .38) + lift * Math.abs(s) ** 7 * (1 - t) ** 2;
  const half = (t: number) => w / 2 + (ridge - w / 2) * t;
  for (const f of [1, -1]) chunk.weld('tile', sheet(hip ? 12 : 2, 4, (u, t) => { const s = (u * 2 - 1) * f; return [s * half(t), rise(t, s), (f * d * (1 - t)) / 2, (s * half(t)) / unit, (t * Math.hypot(d / 2, h)) / unit]; }), at);
  if (hip) for (const f of [1, -1]) chunk.weld('tile', sheet(8, 4, (u, t) => { const s = -(u * 2 - 1) * f; return [f * half(t), rise(t, s), (s * d * (1 - t)) / 2, (s * d * (1 - t)) / 2 / unit, (t * Math.hypot(w / 2 - ridge, h)) / unit]; }), at);
  else for (const f of [1, -1]) chunk.weld('red', flatQuad([[f * (w / 2 - .6), .05, f * d * .36], [f * (w / 2 - .6), .05, -f * d * .36], [f * (w / 2 - .6), h * .86, 0], [f * (w / 2 - .6), h * .86, 0]], facadeUv('plain', .3, .7)), at);
  chunk.weld('under', new THREE.PlaneGeometry(w * .985, d * .985).rotateX(Math.PI / 2).translate(0, .02, 0), at);
  const k = Math.min(1, h / 3.2);
  chunk.weld('ridge', boxOf(ridge * 2 + .2, .5 * k, .42 * k).translate(0, h - .1 * k, 0), at);
  if (hip) for (const sx of [1, -1]) {
    chunk.weld('ridge', new THREE.TorusGeometry(.62 * k, .24 * k, 5, 8, Math.PI * .75).rotateY(sx > 0 ? Math.PI : 0).translate(sx * (ridge - .1), h + .42 * k, 0), at);
    for (const sz of [1, -1]) chunk.weld('ridge', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 6 }, (_, i) => V(sx * half(i / 5), rise(i / 5, 1) + .12 * k, (sz * d * (1 - i / 5)) / 2))), 8, .17 * k, 5), at);
  }
}

type HallOption = { bays?: number; front?: (i: number, n: number) => Bay; hip?: boolean; base?: number; over?: number; tiers?: number; paint?: 'red' | 'shop'; columns?: boolean };
/** 一座殿：台基、按间分的墙面、檐柱、屋顶；tiers 是重檐层数。 */
export function hall(chunk: Chunk, blocks: Blocks | null, x: number, y: number, z: number, w: number, d: number, h: number, turn = 0, { bays, front, hip = true, base = .6, over = 1.9, tiers = 1, paint: skin = 'red', columns = true }: HallOption = {}) {
  const at = place(x, y, z, turn); const n = bays ?? Math.max(1, Math.round(w / 4.2)); const faceOf = front ?? ((i: number) => (Math.abs(i - (n - 1) / 2) < Math.max(.6, n * .18) ? 'door' : 'window'));
  if (base) chunk.weld('stone', boxOf(w + over * 1.3, base, d + over * 1.3, 4), at);
  let [top, ww, dd] = [base, w, d];
  for (let t = 0; t < tiers; t += 1) {
    const tall = t ? h * .5 : h; const bw = ww / n; const sides = Math.max(1, Math.round(dd / 4.2));
    for (let i = 0; i < n; i += 1) {
      const [l, r] = [-ww / 2 + i * bw, -ww / 2 + (i + 1) * bw];
      chunk.weld(skin, flatQuad([[l, top, dd / 2], [r, top, dd / 2], [r, top + tall, dd / 2], [l, top + tall, dd / 2]], facadeUv(faceOf(i, n))), at);
      chunk.weld(skin, flatQuad([[r, top, -dd / 2], [l, top, -dd / 2], [l, top + tall, -dd / 2], [r, top + tall, -dd / 2]], facadeUv(faceOf(i, n) === 'door' && base > 2 ? 'door' : 'window')), at);
    }
    for (const f of [1, -1]) for (let i = 0; i < sides; i += 1) { const [p, q] = [f * (dd / 2 - (i * dd) / sides), f * (dd / 2 - ((i + 1) * dd) / sides)]; chunk.weld(skin, flatQuad([[(f * ww) / 2, top, p], [(f * ww) / 2, top, q], [(f * ww) / 2, top + tall, q], [(f * ww) / 2, top + tall, p]], facadeUv('window')), at); }
    if (columns) for (let i = 0; i <= n; i += 1) for (const f of [1, -1]) {
      const [cx, cz] = [-ww / 2 + i * bw, f * (dd / 2 + .05)];
      chunk.weld('wood', new THREE.CylinderGeometry(.2, .23, tall, 7, 1, true).translate(cx, top + tall / 2, cz), at);
      chunk.weld('wood', boxOf(1.1, .22, .34).translate(cx, top + tall + .1, f * (dd / 2 + .7)), at);
    }
    top += tall + .3;
    const last = t === tiers - 1; const high = last ? (dd + over * 2) * .3 : dd * .17;
    roof(chunk, new THREE.Matrix4().multiplyMatrices(at, place(0, top, 0)), ww + over * 2, dd + over * 2, high, hip);
    top += high * (last ? 1 : .72); ww *= .82; dd *= .74;
  }
  blocks?.add(x, z, w + over * 1.3, d + over * 1.3, y + top, turn, y);
  return y + top;
}

/** 城门、宫门：夯土城台开几个真能穿过去的门洞，洞里立排叉柱，台上起楼。 */
export function gateHouse(chunk: Chunk, blocks: Blocks, x: number, z: number, turn: number, kind: GateKind, passes: number, wide: number) {
  const at = place(x, 0, z, turn); const pass = PASS[kind];
  const spot = (lx: number, lz: number) => [x + lx * Math.cos(turn) + lz * Math.sin(turn), z - lx * Math.sin(turn) + lz * Math.cos(turn)] as const;
  if (kind === 'ward' || kind === 'market') { // 坊门、市门：两根柱子一个顶，门扇敞着
    const tall = kind === 'market' ? 4.4 : 3.7;
    for (const s of [1, -1]) {
      for (const f of [1, -1]) chunk.weld('wood', boxOf(.42, tall, .42).translate(s * (pass / 2 + .1), 0, f * .9), at);
      chunk.weld('red', flatQuad([[s * (pass / 2 - .1), .1, 0], [s * (pass / 2 - .1), .1, 2.1], [s * (pass / 2 - .1), 3.1, 2.1], [s * (pass / 2 - .1), 3.1, 0]], facadeUv('door')), at);
      chunk.weld('red', flatQuad([[s * (pass / 2 - .11), .1, 2.1], [s * (pass / 2 - .11), .1, 0], [s * (pass / 2 - .11), 3.1, 0], [s * (pass / 2 - .11), 3.1, 2.1]], facadeUv('door')), at);
      const [bx, bz] = spot(s * (pass / 2 + .1), .4); blocks.add(bx, bz, .5, 3, 3.5, turn);
    }
    chunk.weld('wood', boxOf(pass + .8, .4, .3).translate(0, tall - .5, 0), at);
    roof(chunk, new THREE.Matrix4().multiplyMatrices(at, place(0, tall, 0)), pass + 2.6, 4, 1.4, false);
    const [rx, rz] = spot(0, 0); blocks.add(rx, rz, pass + 2, 3.4, tall + 1.4, turn, tall - .4);
    return;
  }
  const city = kind === 'city'; const [high, deep, clear] = city ? [8.6, 14, 5.2] : [8, 11, 4.8];
  const span = passes * pass + (passes - 1) * 2.6; const side = (wide - span) / 2;
  const pier = (lx: number, w: number) => { chunk.weld('earth', boxOf(w, clear, deep).translate(lx, 0, 0), at); const [px, pz] = spot(lx, 0); blocks.add(px, pz, w, deep, high, turn); };
  for (const s of [1, -1]) pier(s * (span / 2 + side / 2), side);
  for (let i = 0; i < passes; i += 1) {
    const cx = -span / 2 + pass / 2 + i * (pass + 2.6);
    if (i < passes - 1) pier(cx + pass / 2 + 1.3, 2.6);
    for (let k = 0; k < 7; k += 1) { const lz = -deep / 2 + .3 + (k * (deep - .6)) / 6; for (const s of [1, -1]) chunk.weld('dark', boxOf(.28, clear, .32).translate(cx + s * (pass / 2 - .14), 0, lz), at); chunk.weld('dark', boxOf(pass, .34, .32).translate(cx, clear - .34, lz), at); }
    for (const f of [1, -1]) chunk.weld('wood', boxOf(pass + .5, .5, .3).translate(cx, clear - .1, f * (deep / 2 + .1)), at);
  }
  chunk.weld('earth', boxOf(wide, high - clear, deep).translate(0, clear, 0), at);
  const [lx, lz] = spot(0, 0); blocks.add(lx, lz, wide, deep, high + 12, turn, clear - .3);
  chunk.weld('stone', boxOf(wide + .4, .35, deep + .4, 4).translate(0, high, 0), at);
  for (const f of [1, -1]) { for (let px = -wide / 2 + .3; px <= wide / 2; px += 2.6) chunk.weld('wood', boxOf(.16, 1.1, .16).translate(px, high + .35, (f * deep) / 2), at); for (const up of [.8, 1.3]) chunk.weld('wood', boxOf(wide, .12, .12).translate(0, high + up, (f * deep) / 2), at); }
  hall(chunk, null, x, high + .35, z, wide * .8, deep * .56, 4.2, turn, { base: .5, over: 2.4, tiers: city ? 1 : 2 });
}

/** 一团叶子：球面鼓鼓囊囊的。 */
function leafBall(detail: number) {
  const leaf = new THREE.IcosahedronGeometry(1, detail); const position = leaf.attributes.position; const bump = new Map<string, number>(); const normal = leaf.attributes.normal; const v = V(0, 0, 0);
  for (let i = 0; i < position.count; i += 1) { const key = [position.getX(i), position.getY(i), position.getZ(i)].map((value) => value.toFixed(3)).join(); if (!bump.has(key)) bump.set(key, .8 + rand() * .32); const k = bump.get(key)!; position.setXYZ(i, position.getX(i) * k, position.getY(i) * k * .82, position.getZ(i) * k); }
  for (let i = 0; i < position.count; i += 1) { v.set(position.getX(i), position.getY(i) + .15, position.getZ(i)).normalize(); normal.setXYZ(i, v.x + Math.sin(position.getX(i) * 9) * .22, v.y + Math.sin(position.getZ(i) * 11) * .22, v.z + Math.cos(position.getY(i) * 10) * .22); }
  return leaf;
}
/** 树：一根干、几团叶。小树的叶子画得粗些。 */
export const treeShapes = () => ({ trunk: new THREE.CylinderGeometry(.16, .3, 4.8, 6).translate(0, 2.4, 0), leaf: leafBall(2), bush: leafBall(1) });
const LEAF = [0x6d8a45, 0x5c7a3c, 0x7d9650, 0x52703a];
export function tree(chunk: Chunk, shapes: ReturnType<typeof treeShapes>, random: () => number, x: number, z: number, size = 1) {
  chunk.put('trunk', shapes.trunk, 'tint', place(x, 0, z, random() * 6, size, size, size), 0x6a5038);
  const fine = size >= .9;
  for (let i = 0; i < (fine ? 9 : 7); i += 1) { const [a, r] = [random() * 7, Math.sqrt(random()) * 2.4 * size]; const s = (1.05 + random() * .75) * size; chunk.put(fine ? 'leaf' : 'bush', fine ? shapes.leaf : shapes.bush, 'tint', place(x + Math.cos(a) * r, (4.4 + random() * 2.9) * size, z + Math.sin(a) * r, random() * 6, s, s, s), LEAF[Math.floor(random() * 4)]); }
}

/** 小人：幞头、圆领袍、革带、乌皮靴，唐代男子最常见的打扮。step(走了多少米, 快慢) 摆动手脚。 */
export function makePerson() {
  const group = new THREE.Group(); const mat = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: .85 });
  const [robe, skin, black, belt, cuff] = [mat(0x3f6b70), mat(0xe0b48c), mat(0x231d1a), mat(0x6e3524), mat(0xe8dcc2)];
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const lathe = (points: number[][]) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 16).scale(1, 1, .74);
  const body = new THREE.Group(); group.add(body);
  add(body, lathe([[.3, .34], [.285, .5], [.235, .86], [.225, .98], [.25, 1.14], [.262, 1.3], [.2, 1.42], [.085, 1.47], [0, 1.48]]), robe);
  add(body, new THREE.TorusGeometry(.228, .024, 6, 18).rotateX(Math.PI / 2).scale(1, 1, .76), belt, 0, .97);
  add(body, new THREE.TorusGeometry(.088, .02, 6, 14).rotateX(Math.PI / 2), cuff, 0, 1.465, 0);
  const head = new THREE.Group(); head.position.y = 1.6; body.add(head);
  add(head, new THREE.SphereGeometry(.115, 16, 12).scale(.92, 1.12, 1), skin);
  add(head, new THREE.SphereGeometry(.124, 16, 10, 0, Math.PI * 2, 0, Math.PI * .52).scale(.98, 1, 1.06), black, 0, .025, -.006);
  add(head, new THREE.SphereGeometry(.078, 12, 10).scale(1.1, 1, .8), black, 0, .15, -.045);
  for (const s of [1, -1]) { const tail = add(head, new THREE.BoxGeometry(.035, .2, .012), black, s * .045, -.06, -.135); tail.rotation.set(.25, 0, s * .18); }
  const limb = (x: number, y: number) => { const pivot = new THREE.Group(); pivot.position.set(x, y, 0); body.add(pivot); return pivot; };
  const arms = [1, -1].map((s) => { const pivot = limb(s * .245, 1.36); pivot.rotation.z = s * .1; add(pivot, new THREE.CylinderGeometry(.062, .088, .56, 10).translate(0, -.27, 0), robe); add(pivot, new THREE.SphereGeometry(.048, 8, 8), skin, 0, -.58, 0); return pivot; });
  const legs = [1, -1].map((s) => { const pivot = limb(s * .1, .66); add(pivot, new THREE.CylinderGeometry(.078, .066, .58, 9).translate(0, -.29, 0), black); add(pivot, new THREE.BoxGeometry(.115, .09, .27), black, 0, -.61, .055); return pivot; });
  const shade = add(group, new THREE.CircleGeometry(.42, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2a1c0c, transparent: true, opacity: .34, depthWrite: false }), 0, .03);
  shade.renderOrder = 1;
  const step = (walked: number, pace: number) => {
    const swing = Math.sin(walked * 2.1) * Math.min(1, pace); const wide = .42 + .3 * Math.max(0, pace - 1);
    legs[0].rotation.x = swing * wide; legs[1].rotation.x = -swing * wide; arms[0].rotation.x = -swing * wide * .95; arms[1].rotation.x = swing * wide * .95;
    body.position.y = Math.abs(Math.cos(walked * 2.1)) * .035 * Math.min(1, pace); body.rotation.x = .05 * Math.max(0, pace - 1);
  };
  return { group, step };
}
