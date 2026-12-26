/** 街上摆的东西各占多大一块地：木桶、货担、摊子、车马。行人照这个让开，不会站进桶里、从摊子上穿过去。
 *  照模型本身量：从小腿到胸口这一段有东西的地方才算占地，摊棚的顶、挂着的灯笼不算；桶、筐里头是空的，也算占着。
 *  只管行人，不管玩家和镜头：玩家照旧能从小件旁边挤过去。 */
import * as THREE from 'three';
import { Blocks } from './walk-space';

export type Laid = { name: string; matrix: THREE.Matrix4 };
type Box = [x: number, z: number, w: number, d: number];
const CELL = .1; const [LOW, HIGH] = [.2, 1.5];

/** 一种东西在地上占的几块长方形，用它自己的坐标。lift 是它底下比地面高多少（货摆在桌上），scale 是放大多少。 */
export function printOf(shapes: THREE.BufferGeometry[], lift = 0, scale = 1): Box[] {
  const [low, high] = [(LOW - lift) / scale, (HIGH - lift) / scale]; let [x0, x1, z0, z1] = [1e9, -1e9, 1e9, -1e9];
  for (const shape of shapes) { const at = shape.getAttribute('position'); for (let i = 0; i < at.count; i += 1) { const [x, z] = [at.getX(i), at.getZ(i)]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } }
  if (x1 < x0 || x1 - x0 > 14 || z1 - z0 > 14) return [];
  // 四周各留一格空的，好从外头往里灌
  const [n, m] = [Math.ceil((x1 - x0) / CELL) + 3, Math.ceil((z1 - z0) / CELL) + 3]; const full = new Uint8Array(n * m); const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  for (const shape of shapes) { const [at, index] = [shape.getAttribute('position'), shape.index]; const count = index ? index.count : at.count;
    for (let i = 0; i < count; i += 3) {
      [a, b, c].forEach((v, k) => { v.fromBufferAttribute(at, index ? index.getX(i + k) : i + k); }); if (Math.max(a.y, b.y, c.y) < low || Math.min(a.y, b.y, c.y) > high) continue;
      const k = Math.min(80, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (CELL * .7)) || 1);
      for (let u = 0; u <= k; u += 1) for (let v = 0; v <= k - u; v += 1) { const w = k - u - v; const y = (a.y * u + b.y * v + c.y * w) / k; if (y < low || y > high) continue; full[(Math.floor(((a.z * u + b.z * v + c.z * w) / k - z0) / CELL) + 1) * n + Math.floor(((a.x * u + b.x * v + c.x * w) / k - x0) / CELL) + 1] = 1; }
    } }
  const out = new Uint8Array(n * m); const queue = [0]; out[0] = 1; while (queue.length) { const at = queue.pop()!; const [i, k] = [at % n, Math.floor(at / n)]; for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const [e, f] = [i + p, k + q]; if (e < 0 || f < 0 || e >= n || f >= m) continue; const to = f * n + e; if (!out[to] && !full[to]) { out[to] = 1; queue.push(to); } } }
  const boxes: Box[] = []; const done = new Uint8Array(n * m); const busy = (i: number, k: number) => !out[k * n + i] && !done[k * n + i];
  for (let k = 0; k < m; k += 1) for (let i = 0; i < n; i += 1) {
    if (!busy(i, k)) continue; let w = 1; while (i + w < n && busy(i + w, k)) w += 1; let d = 1; while (k + d < m && Array.from({ length: w }, (_, q) => busy(i + q, k + d)).every(Boolean)) d += 1;
    for (let q = 0; q < d; q += 1) for (let p = 0; p < w; p += 1) done[(k + q) * n + i + p] = 1; boxes.push([x0 + (i - 1 + w / 2) * CELL, z0 + (k - 1 + d / 2) * CELL, w * CELL, d * CELL]);
  }
  return boxes;
}

const BLOCK = 8;
/** 把摆好的东西记成一块块占地，走到哪儿算到哪儿。height 是地面多高。 */
export function goodsOn(laid: Laid[], shapesOf: (name: string) => THREE.BufferGeometry[], height: (x: number, z: number) => number) {
  const waiting = new Map<string, Laid[]>(); const blocks = new Blocks(); const known = new Map<string, Box[]>();
  for (const one of laid) { const e = one.matrix.elements; const key = `${Math.floor(e[12] / BLOCK)},${Math.floor(e[14] / BLOCK)}`; if (!waiting.has(key)) waiting.set(key, []); waiting.get(key)!.push(one); }
  const settle = (key: string) => { const list = waiting.get(key); if (!list) return; waiting.delete(key);
    for (const { name, matrix } of list) {
      const e = matrix.elements; const [sx, sy, sz] = [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])]; const lift = Math.round((e[13] - height(e[12], e[14])) * 10) / 10; if (lift > HIGH || lift < -HIGH) continue;
      const kind = `${name}|${lift}|${sy.toFixed(1)}`; if (!known.has(kind)) known.set(kind, printOf(shapesOf(name), lift, +sy.toFixed(1) || 1)); const turn = Math.atan2(e[8], e[10]); const [c, s] = [Math.cos(turn), Math.sin(turn)];
      for (const [x, z, w, d] of known.get(kind)!) blocks.add(e[12] + (x * sx) * c + (z * sz) * s, e[14] - (x * sx) * s + (z * sz) * c, w * sx, d * sz, HIGH, turn);
    } };
  /** 半径 r 的人站在这里，碰不碰着东西。 */
  const free = (x: number, z: number, r: number) => { const [i, k] = [Math.floor(x / BLOCK), Math.floor(z / BLOCK)]; if (waiting.size) for (let p = -1; p <= 1; p += 1) for (let q = -1; q <= 1; q += 1) settle(`${i + p},${k + q}`); return blocks.free(x, z, r); };
  return { free };
}
export type Goods = ReturnType<typeof goodsOn>;
