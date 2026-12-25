/** 过日子的零碎：碎石、落叶堆、墙根的杂草、破砖、绳子、扫帚、晾的衣物、瓦缝里长的草。
 *  零件在这里现做，塞进物件库里，和 Blender 做的那些一样：走近了才画、成批画。
 *  strew() 按一座座房子的四周摆，不挡门、不挡路，哪座城都能用。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Chunk, Paint } from './walk-parts';
import { place } from './walk-parts';
import { luckAt, setProp, type Props } from './walk-props';
import type { Blocks } from './walk-space';
import { tuftShape } from './walk-trees';

const roll = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
/** 几块拼成一件：都补上颜色和贴图坐标，去掉多余的。 */
const join = (list: THREE.BufferGeometry[]) => mergeGeometries(list.map((shape) => { const own = shape.index ? shape.toNonIndexed() : shape; const n = own.attributes.position.count; if (!own.attributes.uv) own.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2)); if (!own.attributes.color) own.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); Object.keys(own.attributes).forEach((name) => { if (!['position', 'normal', 'uv', 'color'].includes(name)) own.deleteAttribute(name); }); return own; }))!;
const dye = (shape: THREE.BufferGeometry, colour: number, shade = 1) => { const c = new THREE.Color(colour).multiplyScalar(shade); const n = shape.attributes.position.count; shape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); return shape; };
/** 圆木、竹竿：贴图坐标按米算，木纹顺着长。 */
const pole = (from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, sides = 6) => { const long = from.distanceTo(to); const shape = new THREE.CylinderGeometry(r1, r0, long, sides, 1); const uv = shape.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * r0 * 6.28, uv.getY(i) * long); return shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())).translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2); };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** 碎石子：几颗大的，一圈小的，半埋在土里。 */
export const stones = (seed: number, count: number, wide: number, big: number) => { const r = roll(seed); return join(Array.from({ length: count }, (_, i) => { const size = big * (i < 2 ? .8 + r() * .5 : .22 + r() * .4); const shape = new THREE.IcosahedronGeometry(size, i < 2 ? 1 : 0); const at = shape.attributes.position; const [p, q] = [r() * 9, r() * 9]; for (let k = 0; k < at.count; k += 1) { const [x, y, z] = [at.getX(k), at.getY(k), at.getZ(k)]; const f = .8 + .28 * Math.sin(x / size * 2.1 + p) * Math.cos(z / size * 1.7 + q) + .1 * Math.sin(y / size * 4 + q); at.setXYZ(k, x * f, y * f * .62, z * f * .85); } shape.computeVertexNormals(); const a = r() * 6.28; const d = Math.sqrt(r()) * wide; return dye(shape.rotateY(r() * 6).translate(Math.cos(a) * d, size * .12, Math.sin(a) * d), [0xb9b2a4, 0xa39a88, 0xc4bba8][Math.floor(r() * 3)], .7 + r() * .4); })); };
const DRY = [0x8a6438, 0x6f4d2a, 0xa1783f, 0x59402a, 0x7d6a3a, 0x94602f];
/** 落叶：一片片微微卷起的小叶子，中间厚边上稀。 */
export const leaves = (seed: number, count: number, wide: number, high: number) => { const r = roll(seed); const position: number[] = []; const normal: number[] = []; const color: number[] = []; const c = new THREE.Color(); for (let i = 0; i < count; i += 1) { const a = r() * 6.28; const d = r() ** .75 * wide; const y = .006 + high * Math.max(0, 1 - d / wide) ** 1.4 * r(); const [x, z] = [Math.cos(a) * d, Math.sin(a) * d]; const turn = r() * 6.28; const [l, w] = [.022 + r() * .026, .011 + r() * .013]; const [cs, sn] = [Math.cos(turn), Math.sin(turn)]; const up = [r() * .018, r() * .02, r() * .018, r() * .02]; const spots = [[-l, 0], [0, w], [l, 0], [0, -w]].map(([u, v], k) => [x + u * cs - v * sn, y + up[k], z + u * sn + v * cs]); c.setHex(DRY[Math.floor(r() * DRY.length)]).multiplyScalar(.48 + r() * .5); const n = V(up[0] - up[2], .05, up[1] - up[3]).normalize(); for (const k of [0, 1, 2, 0, 2, 3]) { position.push(...spots[k]); normal.push(n.x, n.y, n.z); color.push(c.r, c.g, c.b); } }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); shape.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); return join([shape]); };
/** 掉在地上的草梗：细长的一根根，横七竖八。 */
export const straws = (seed: number, count: number, wide: number) => { const r = roll(seed); return join(Array.from({ length: count }, () => { const long = .05 + r() * .13; const a = r() * 6.28; const d = Math.sqrt(r()) * wide; return dye(new THREE.PlaneGeometry(long, .004 + r() * .003).rotateX(-Math.PI / 2).rotateZ((r() - .5) * .12).rotateY(r() * 6.28).translate(Math.cos(a) * d, .008 + r() * .006, Math.sin(a) * d), [0xb59a62, 0x9c8350, 0xc8ae78][Math.floor(r() * 3)], .8 + r() * .4); })); };
/** 绳子：一圈圈盘着，一头拖在外面。 */
const rope = () => { const points: THREE.Vector3[] = []; for (let i = 0; i <= 150; i += 1) { const a = i * .25; const r = .19 + .028 * Math.sin(a * .37) - (i % 60) * .0006; points.push(V(Math.cos(a) * r, .018 + (i / 150) * .085, Math.sin(a) * r)); } points.push(V(.3, .05, .1), V(.5, .02, .16), V(.66, .015, .06)); return dye(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 260, .0125, 4), 0xc9ae7c); };
/** 一件晾着的衣裳：搭在绳上，两袖摊开，下摆有褶。 */
const robe = (x: number, colour: number, seed: number, long: number, sleeves: boolean) => { const r = roll(seed); const [cols, rows] = [12, 9]; const p = r() * 6; const shape = new THREE.PlaneGeometry(1, 1, cols, rows); const at = shape.attributes.position; for (let i = 0; i < at.count; i += 1) { const [u, v] = [at.getX(i) * 2, .5 - at.getY(i)]; const arm = sleeves && v < .3 ? .62 : .27 + v * .10; const fold = (Math.sin(u * 7 + p) * .022 + Math.sin(u * 13 + p * 2) * .010) * (.3 + v); at.setXYZ(i, x + u * arm, -v * (sleeves && Math.abs(u) > .5 && v > .3 ? .3 * long + (v - .3) * long : long) - Math.abs(u) * .012, fold + .02 * v); } shape.computeVertexNormals(); return dye(shape, colour); };
const line = () => { const [h, w] = [1.86, 1.75]; const cloth = [robe(-1.02, 0xcfc3a8, 5, 1.12, true), robe(.18, 0x5a6b7c, 9, 1.0, true), robe(1.14, 0xb08a5e, 17, .72, false)]; cloth.forEach((one, i) => one.translate(0, h - .05 - [.05, .07, .045][i], 0)); const wires = [dye(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(-w, h, 0), V(0, h - .16, 0), V(w, h, 0)), 14, .008, 4), 0xb59b6c)];
  const poles = [-w, w].flatMap((x) => [pole(V(x - .34 * Math.sign(x), 0, .36), V(x + .03, h + .22, -.05), .024, .017), pole(V(x - .10 * Math.sign(x), 0, -.42), V(x - .03, h + .2, .05), .024, .017)]).map((one) => dye(one, 0xb8a06a)); return { cloth: join([...cloth, ...wires]), timber: join(poles) }; };
const broom = () => ({ timber: dye(pole(V(0, .42, 0), V(.10, 1.5, -.28), .013, .011), 0xc0a56b), thatch: join(Array.from({ length: 22 }, (_, i) => { const a = i * 2.4; const d = Math.sqrt(i / 22); return pole(V(Math.cos(a) * d * .17 - .03, .01, Math.sin(a) * d * .07 + .09), V(Math.cos(a) * .02, .5, Math.sin(a) * .02 - .02), .006, .009, 3); })) });
/** 拆下来的旧砖：几摞，歪歪斜斜。 */
const bricks = () => { const r = roll(23); return join(Array.from({ length: 13 }, (_, i) => { const layer = i < 6 ? 0 : i < 10 ? 1 : i < 12 ? 2 : 0; const x = i === 12 ? .62 : ((i % 3) - 1) * .20 + (r() - .5) * .04; const z = i === 12 ? .3 : (Math.floor(i / 3) % 2) * .34 - .17 + (r() - .5) * .04; return dye(new THREE.BoxGeometry(.165, .058, .325).rotateY((r() - .5) * (i === 12 ? 3 : .18)).translate(x, .03 + layer * .0595, z), 0xffffff, .75 + r() * .4); })); };

/** 墙脚积的土：一溜矮坡，靠墙高、往外斜，两头收尖。颜色跟着地面走，看不出接缝。 */
const skirt = () => { const [cols, rows] = [12, 4]; const shape = new THREE.PlaneGeometry(1, 1, cols, rows).rotateX(-Math.PI / 2); const at = shape.attributes.position; for (let i = 0; i < at.count; i += 1) { const [u, v] = [at.getX(i) * 2, at.getZ(i) + .5]; const end = Math.max(0, 1 - Math.abs(u) ** 2.4); at.setXYZ(i, u * .85, -.02 + .13 * end * (1 - v) ** 1.6 * (.8 + .3 * Math.sin(u * 7)), v * (.30 + .10 * Math.sin(u * 5 + 1))); } shape.computeVertexNormals(); return shape; };

/** 把零件放进物件库。同一套库只放一次。 */
export function stockClutter(props: Props | null | undefined) {
  if (!props || props.fine.has('bit-stones')) return; const add = (name: string, parts: Partial<Record<Paint, THREE.BufferGeometry>>) => props.fine.set(name, Object.entries(parts).map(([paint, shape]) => ({ paint: paint as Paint, shape: shape! })));
  add('bit-stones', { stone: stones(41, 11, .5, .085) }); add('bit-pebbles', { stone: stones(97, 16, .8, .04) }); add('bit-leaves', { tint: leaves(7, 210, .62, .085) }); add('bit-drift', { tint: leaves(31, 120, 1.1, .02) });
  add('bit-weeds', { blade: tuftShape(26, .46, .62, 211) }); add('bit-sprout', { blade: tuftShape(12, .24, .16, 57) }); add('bit-rope', { mat: rope() }); add('bit-line', line()); add('bit-broom', broom()); add('bit-bricks', { brick: bricks() }); add('bit-skirt', { grass: skirt() });
}

export type House = { x: number; z: number; /** 正面（+z）朝哪边。 */ turn: number; /** 墙身宽深。 */ w: number; d: number };
type Ground = { chunk: (x: number, z: number) => Chunk; blocks: Blocks; /** 地面多高。 */ height: (x: number, z: number) => number; /** 不许摆的地方：路、水。 */ keep: (x: number, z: number) => boolean };
/** 一座座房子的四周摆上零碎。墙根是杂草、落叶、碎石；山墙和屋后是柴垛、水缸、旧砖、晾衣绳；门边是扫帚、桶、罐子。大件会挡人，摆之前先看有没有空地。 */
export function strew(houses: House[], { chunk, blocks, height, keep }: Ground) {
  houses.forEach(({ x, z, turn, w, d }, i) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)]; const spot = (a: number, b: number): [number, number] => [x + a * c + b * s, z - a * s + b * c]; const luck = (k: number) => luckAt(x + k * 1.7, z - k * 2.3, 1 + (k % 5));
    const put = (name: string, a: number, b: number, way = 0, size = 1, solid?: [w: number, d: number, high: number]) => { const [px, pz] = spot(a, b); if (keep(px, pz)) return; if (solid && !blocks.free(px, pz, Math.max(solid[0], solid[1]) / 2 + .12)) return; const y = height(px, pz); setProp(chunk(px, pz), name, place(px, y, pz, turn + way, size, size, size)); if (solid) blocks.add(px, pz, solid[0], solid[1], y + solid[2], turn + way); };
    const [hw, hd] = [w / 2, d / 2];
    // 墙根一圈：草、叶子、石子，门口那一段空着。
    const around = Math.round((w + d) * 1.1); for (let k = 0; k < around; k += 1) { const t = (k + luck(k) * .8) / around; const run = t * (w * 2 + d * 2); const off = .16 + luck(k + 40) * .3; let [a, b] = [0, 0]; if (run < w) [a, b] = [-hw + run, -hd - off]; else if (run < w + d) [a, b] = [hw + off, -hd + run - w]; else if (run < w * 2 + d) [a, b] = [hw - (run - w - d), hd + off]; else [a, b] = [-hw - off, hd - (run - w * 2 - d)];
      if (b > hd && Math.abs(a) < 2.2) continue; const pick = luck(k + 80); const size = .7 + luck(k + 120) * .6; put(pick < .42 ? 'bit-weeds' : pick < .60 ? 'bit-drift' : pick < .74 ? 'bit-leaves' : pick < .88 ? 'bit-pebbles' : 'bit-stones', a, b, luck(k + 160) * 6.28, size * (b > hd ? .75 : 1)); }
    // 墙脚积土：山墙和屋后贴着石台外沿，坡朝外。
    for (let k = 0; k < 5; k += 1) { const a = -hw + ((k + .3 + luck(k + 200) * .5) / 5) * w; put('bit-skirt', a, -hd - .50, Math.PI, .9 + luck(k + 210) * .7); } for (const e of [-1, 1]) for (let k = 0; k < 3; k += 1) put('bit-skirt', e * (hw + .60), -hd + ((k + .3 + luck(k + 220 + e) * .5) / 3) * d, (e * Math.PI) / 2, .9 + luck(k + 230) * .7);
    // 屋后、山墙边的大件。
    const side = i % 2 ? 1 : -1; const more = Math.floor(luck(3) * 4);
    put('firewood', side * (hw + .85), -hd * .45, Math.PI / 2, 1, [1.2, 1.1, .6]); if (more !== 1) put('vat', -side * (hw + .62), -hd * .55, 0, .92, [.9, .9, .7]); if (more > 1) put('bit-bricks', -side * (hw + .55), .3, Math.PI / 2, 1, [.8, .8, .2]); if (more !== 2) put('bit-line', (luck(5) - .5) * 2, -hd - 1.7, (luck(6) - .5) * .3, 1, [3.6, .5, 1.7]); if (luck(9) < .25) put('haystack', side * (hw - 1.4), -hd - 2.6, 0, .6, [1.6, 1.6, 1.6]);
    // 门两边靠墙的小件。
    put('bit-broom', side * (hw - 1.2), hd + .16, 0); put('pail', side * (hw - 1.9), hd + .34, luck(7) * 6); if (more) put('jar', -side * (hw - 1.1), hd + .30, luck(8) * 6, 1.1); if (more > 1) put('pot', -side * (hw - 1.55), hd + .28, 1); if (more !== 3) put('bit-rope', side * (hw - 2.6), hd + .36, luck(9) * 6);
  });
}
/** 瓦缝里长的草：从屋面零件上挑朝天的点，每座房顶种几棵，檐口和脊边多一些。 */
export function roofGrass(houses: Array<{ x: number; z: number; at: THREE.Matrix4 }>, tiles: THREE.BufferGeometry | undefined, chunk: Ground['chunk'], each = 9) {
  if (!tiles) return; const { position, normal } = tiles.attributes; const tops: number[] = []; for (let i = 0; i < position.count; i += 1) if (normal.getY(i) > .55) tops.push(i); if (!tops.length) return; const v = new THREE.Vector3();
  houses.forEach(({ x, z, at }) => { for (let k = 0; k < each; k += 1) { v.fromBufferAttribute(position, tops[Math.floor(luckAt(x + k, z, 2 + k) * tops.length)]).applyMatrix4(at); const size = .5 + luckAt(z, k) * .7; setProp(chunk(x, z), 'bit-sprout', place(v.x, v.y - .02, v.z, k * 2.1, size, size, size)); } });
}
