/** 清代北京的地标里，同一攒斗拱、同一根望柱要用几百遍：文件里只存一份样子和一串位置，读进来再摆开、并成一整块。
 *  摆法由 scripts/walk/blender/marks_qing_lib.py 写在 extra.stamps：地标名 → [样子, 料子, 颜色, 七个一组的整数（x、y、z ×200，转角 ×2000，三个方向的缩放 ×500）]。 */
import * as THREE from 'three';
import type { Kit } from './walk-kit';

type Stamp = [shape: string, paint: string, color: [number, number, number] | null, at: number[]];
type Chunk = { shape: THREE.BufferGeometry; color: [number, number, number] | null; at?: number[] };

export function merge(chunks: Chunk[]): THREE.BufferGeometry {
  const times = ({ at }: Chunk) => (at ? at.length / 7 : 1); const n = chunks.reduce((sum, one) => sum + one.shape.attributes.position.count * times(one), 0); const m = chunks.reduce((sum, one) => sum + one.shape.index!.count * times(one), 0);
  const hued = chunks.some(({ shape, color }) => color || shape.attributes.color); const position = new Float32Array(n * 3); const normal = new Int8Array(n * 4); const uv = new Float32Array(n * 2); const color = hued ? new Uint8Array(n * 4).fill(255) : null; const index = n < 65536 ? new Uint16Array(m) : new Uint32Array(m);
  let [v, k] = [0, 0];
  chunks.forEach((chunk) => {
    const { position: p, normal: q, uv: t, color: c } = chunk.shape.attributes; const [from, side, tex] = [p.array, q.array as Int8Array, t?.array]; const ids = chunk.shape.index!.array; const at = chunk.at ?? [0, 0, 0, 0, 500, 500, 500];
    for (let s = 0; s < at.length; s += 7) {
      const [x, y, z, a, sx, sy, sz] = [at[s] / 200, at[s + 1] / 200, at[s + 2] / 200, at[s + 3] / 2000, at[s + 4] / 500, at[s + 5] / 500, at[s + 6] / 500]; const [sin, cos] = [Math.sin(a), Math.cos(a)]; const flip = sx * sy * sz < 0;
      for (let i = 0; i < p.count; i += 1) {
        const [px, py, pz] = [from[i * 3] * sx, from[i * 3 + 1] * sy, from[i * 3 + 2] * sz]; const d = v + i;
        position[d * 3] = x + px * cos + pz * sin; position[d * 3 + 1] = y + py; position[d * 3 + 2] = z - px * sin + pz * cos;
        const [nx, ny, nz] = [side[i * 4] / sx, side[i * 4 + 1] / sy, side[i * 4 + 2] / sz]; const long = 127 / (Math.hypot(nx, ny, nz) || 1);
        normal[d * 4] = Math.round((nx * cos + nz * sin) * long); normal[d * 4 + 1] = Math.round(ny * long); normal[d * 4 + 2] = Math.round((nz * cos - nx * sin) * long);
        if (tex) { uv[d * 2] = tex[i * 2]; uv[d * 2 + 1] = tex[i * 2 + 1]; }
        if (color) for (let j = 0; j < 3; j += 1) color[d * 4 + j] = chunk.color ? chunk.color[j] : c ? (c.array as Uint8Array)[i * 4 + j] : 255;
      }
      for (let i = 0; i < ids.length; i += 3) { index[k + i] = ids[i] + v; index[k + i + 1] = ids[i + (flip ? 2 : 1)] + v; index[k + i + 2] = ids[i + (flip ? 1 : 2)] + v; }
      v += p.count; k += ids.length;
    }
  });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(position, 3)); out.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (color) out.setAttribute('color', new THREE.BufferAttribute(color, 4, true)); out.setIndex(new THREE.BufferAttribute(index, 1)); out.userData.kit = true; return out;
}

/** 把一份零件库里的位置都摆开；只做一次，摆好的放回原处。 */
export function unfold(kit: Kit): Kit {
  const stamps = kit.extra.stamps as Record<string, Stamp[]> | undefined; if (!stamps) return kit; delete kit.extra.stamps;
  Object.entries(stamps).forEach(([mark, list]) => {
    const byPaint = new Map<string, Chunk[]>(); list.forEach(([shape, paint, color, at]) => { if (!byPaint.has(paint)) byPaint.set(paint, []); byPaint.get(paint)!.push({ shape: kit.parts[`·${shape}|·`], color, at }); });
    byPaint.forEach((chunks, paint) => { const full = `${mark}|${paint}`; const own = kit.parts[full]; kit.parts[full] = merge(own ? [{ shape: own, color: null }, ...chunks] : chunks); own?.dispose(); });
  });
  Object.keys(kit.parts).filter((name) => name.startsWith('·')).forEach((name) => delete kit.parts[name]); return kit;
}
