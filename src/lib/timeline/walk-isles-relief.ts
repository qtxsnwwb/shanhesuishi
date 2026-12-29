/** 真能登的大山（颐和园万寿山用）：排版脚本给一份十米一格的粗高度，这里接成一米半一格的细坡，再把放房子的台地修平、把山路两边挖平。
 *  画出来的坡按一百米左右切块，近处细、远处粗。只有 plan 里写了 relief 的园子才用得到，别的园子一点不变。单位都是米。 */
import * as THREE from 'three';

/** cell 是粗格多大；high 是每一格的高，单位分米；flats 是修平的台地：正中、半宽、半深、多高、四面几米接回原来的坡；trails 是山路，每个点带着高度。 */
export type Relief = { x0: number; z0: number; cell: number; nx: number; nz: number; high: number[]; flats: Array<[x: number, z: number, hw: number, hd: number, top: number, soft: number]>; trails: Array<{ line: Array<[x: number, z: number, y: number]>; wide: number }> };
export type Field = { x0: number; z0: number; nx: number; nz: number; high: Float32Array; box: [number, number, number, number] };

const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
/** 四个点之间顺着弯过去（Catmull-Rom），粗格子才不会露出一道道折。 */
const bend = (a: number, b: number, c: number, d: number, t: number) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

export function reliefField(plan: Relief, step: number): Field {
  const { x0, z0, cell, high: raw } = plan; const [w, d] = [(plan.nx - 1) * cell, (plan.nz - 1) * cell]; const [nx, nz] = [Math.floor(w / step) + 1, Math.floor(d / step) + 1]; const high = new Float32Array(nx * nz);
  const at = (i: number, k: number) => raw[Math.max(0, Math.min(plan.nz - 1, k)) * plan.nx + Math.max(0, Math.min(plan.nx - 1, i))] / 10;
  for (let k = 0; k < nz; k += 1) { const v = (k * step) / cell; const kv = Math.floor(v); for (let i = 0; i < nx; i += 1) { const u = (i * step) / cell; const iu = Math.floor(u); const row = (n: number) => bend(at(iu - 1, kv + n), at(iu, kv + n), at(iu + 1, kv + n), at(iu + 2, kv + n), u - iu); const y = bend(row(-1), row(0), row(1), row(2), v - kv); high[k * nx + i] = y > .08 ? y : 0; } }
  /** 一小片格子挨个改。 */
  const each = (ax: number, az: number, bx: number, bz: number, fn: (id: number, x: number, z: number) => void) => { for (let k = Math.max(0, Math.floor((az - z0) / step)); k <= Math.min(nz - 1, Math.ceil((bz - z0) / step)); k += 1) for (let i = Math.max(0, Math.floor((ax - x0) / step)); i <= Math.min(nx - 1, Math.ceil((bx - x0) / step)); i += 1) fn(k * nx + i, x0 + i * step, z0 + k * step); };
  // 山路：离得最近的那一段说了算，路面平，两边四米里接回去。
  const near = new Float32Array(nx * nz).fill(1e9), level = new Float32Array(nx * nz); const SOFT = 4.2;
  plan.trails.forEach(({ line, wide }) => line.slice(1).forEach((b, n) => { const a = line[n]; const half = wide / 2 + step * .75; const r = half + SOFT; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const l2 = dx * dx + dz * dz || 1; each(Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, (id, x, z) => { const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); const gap = Math.max(0, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - half); if (gap < near[id]) { near[id] = gap; level[id] = a[2] + (b[2] - a[2]) * t; } }); }));
  near.forEach((gap, id) => { if (gap < SOFT) high[id] = level[id] + (high[id] - level[id]) * ease(gap / SOFT); });
  plan.flats.forEach(([px, pz, hw, hd, top, soft]) => each(px - hw - soft - step, pz - hd - soft - step, px + hw + soft + step, pz + hd + soft + step, (id, x, z) => { const out = Math.hypot(Math.max(0, Math.abs(x - px) - hw - step * .7), Math.max(0, Math.abs(z - pz) - hd - step * .7)); if (out < soft) high[id] = top + (high[id] - top) * ease(out / soft); }));
  return { x0, z0, nx, nz, high, box: [x0, z0, x0 + (nx - 1) * step, z0 + (nz - 1) * step] };
}

/** 切成一块块来画：近处和走路用的是同一份高度，远处隔四格取一个。块与块之间垂一圈裙边，粗细不一也不露缝。 */
export function reliefMeshes({ x0, z0, nx, nz, high }: Field, step: number, turf: THREE.Material, far: number) {
  const SIZE = 64; const group = new THREE.Group(); group.name = '山'; const own: THREE.BufferGeometry[] = []; const y = (i: number, k: number) => high[Math.max(0, Math.min(nz - 1, k)) * nx + Math.max(0, Math.min(nx - 1, i))];
  const shapeOf = (i0: number, k0: number, i1: number, k1: number, every: number) => {
    const cols: number[] = []; for (let i = i0; i < i1; i += every) cols.push(i); cols.push(i1); const rows: number[] = []; for (let k = k0; k < k1; k += every) rows.push(k); rows.push(k1);
    const [p, n, uv, index]: number[][] = [[], [], [], []]; const [cx, cz] = [x0 + i0 * step, z0 + k0 * step]; const w = cols.length;
    const put = (i: number, k: number, drop: number) => { const h = y(i, k); const [a, b] = [y(i - every, k) - y(i + every, k), y(i, k - every) - y(i, k + every)]; const s = 2 * step * every; const long = Math.hypot(a, b, s); p.push((i - i0) * step, (h > .02 ? h : -.14) - drop, (k - k0) * step); n.push(a / long, s / long, b / long); uv.push((cx + (i - i0) * step) / 18, (cz + (k - k0) * step) / 18); };
    rows.forEach((k) => cols.forEach((i) => put(i, k, 0))); rows.slice(1).forEach((_, r) => cols.slice(1).forEach((__, c) => { const id = (r + 1) * w + c + 1; const four = [y(cols[c], rows[r]), y(cols[c + 1], rows[r]), y(cols[c], rows[r + 1]), y(cols[c + 1], rows[r + 1])]; if (Math.max(...four) <= .02) return; index.push(id - w - 1, id - 1, id - w, id - w, id - 1, id); }));
    const skirt = (list: Array<[number, number]>) => { const from = p.length / 3; list.forEach(([i, k]) => { put(i, k, 0); put(i, k, y(i, k) > .02 ? .5 + every * .35 : 0); }); list.slice(1).forEach((_, q) => { const a = from + q * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }); };
    skirt(cols.map((i) => [i, k1])); skirt([...cols].reverse().map((i) => [i, k0])); skirt(rows.map((k) => [i0, k])); skirt([...rows].reverse().map((k) => [i1, k]));
    const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); shape.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); own.push(shape); return shape;
  };
  for (let k0 = 0; k0 < nz - 1; k0 += SIZE) for (let i0 = 0; i0 < nx - 1; i0 += SIZE) {
    const [i1, k1] = [Math.min(nx - 1, i0 + SIZE), Math.min(nz - 1, k0 + SIZE)]; let top = 0; for (let k = k0; k <= k1; k += 1) for (let i = i0; i <= i1; i += 1) top = Math.max(top, y(i, k)); if (top <= .02) continue;
    const lod = new THREE.LOD(); const [mx, mz] = [((i1 - i0) * step) / 2, ((k1 - k0) * step) / 2]; lod.position.set(x0 + i0 * step + mx, top / 2, z0 + k0 * step + mz);
    ([[1, 0], [4, far]] as const).forEach(([every, from]) => { const mesh = new THREE.Mesh(shapeOf(i0, k0, i1, k1, every), turf); mesh.position.set(-mx, -top / 2, -mz); mesh.receiveShadow = mesh.castShadow = true; const level = new THREE.Group(); level.add(mesh); lod.addLevel(level, from, .06); }); lod.updateMatrixWorld(true); group.add(lod);
  }
  return { group, own };
}
