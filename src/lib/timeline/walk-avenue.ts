/** 有坊墙的城，大街两边的土沟、树下的浅圈、坊门前过沟的土坡。
 *  隋唐长安的大街两侧有路沟，是考古挖出来的（《唐代长安城考古纪略》，《考古》1963 年第 11 期）：沟是土的，上宽下窄。
 *  地面不能真往下挖，所以沟沿堆高一点，里边陡、外边缓。沟里水多深、树下的浅圈、坊门前的土坡都是示意。
 *  汴京的御沟《东京梦华录》卷二写明用砖石砌，照旧用石沿，不走这里。 */
import * as THREE from 'three';
import type { Point } from './city-model';
import type { Chunk } from './walk-parts';
import { luckAt } from './walk-props';

type Way = { a: Point; ux: number; uz: number };
type Row = [off: number, high: number, tone: number];
/** 沿街一带起伏的土：cross 是横断面（离中线多远、多高、多深的颜色），顺着街每 step 米取一道，高低左右都随位置微微变。
 *  shut 是两头要不要收口：收口的一头，沟沿和沟底抹成一样高。 */
function bank({ a, ux, uz }: Way, from: number, to: number, mid: number, cross: Row[], step: number, shut: [boolean, boolean], tinted = true) {
  const n = Math.max(1, Math.ceil((to - from) / step)); const position: number[] = []; const uv: number[] = []; const index: number[] = []; const color: number[] = []; const w = cross.length; const tall = Math.max(...cross.map(([, high]) => high));
  for (let i = 0; i <= n; i += 1) {
    const at = from + ((to - from) * i) / n; const end = (i === 0 && shut[0]) || (i === n && shut[1]);
    cross.forEach(([off, high0, tone0], k) => {
      const edge = k === 0 || k === w - 1; const high = end && !edge ? tall * .55 * (1 - Math.abs(off) / (Math.abs(cross[0][0]) + .2)) : high0; const tone = end ? 1 : tone0;
      const o = mid + off + (edge ? .22 * Math.sin(at * .61 + k) : .10 * Math.sin(at * .83 + (off > 0 ? 2 : 0)) + .05 * Math.sin(at * 2.3 + k)); const y = high <= .02 ? high : high * (.84 + .2 * Math.sin(at * .47 + k * 1.3) + .1 * Math.sin(at * 1.9 + off)); const [x, z] = [a[0] + ux * at - uz * o, a[1] + uz * at + ux * o];
      position.push(x, y, z); uv.push(x / 22, -z / 22); const c = tone * (1 + .05 * Math.sin(at * 1.3 + k)); color.push(c, c * (tone < .7 ? .96 : 1), c * (tone < .7 ? .90 : 1));
    });
    if (i) for (let k = 0; k < w - 1; k += 1) { const [p, q] = [(i - 1) * w + k, i * w + k]; index.push(p, p + 1, q, p + 1, q + 1, q); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (tinted) g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
const DITCH: Row[] = [[-2.05, -.02, 1], [-1.35, .15, 1.03], [-.92, .27, 1.08], [-.52, .13, .60], [-.24, .02, .40], [.24, .02, .40], [.52, .13, .60], [.92, .27, 1.08], [1.35, .15, 1.03], [2.05, -.02, 1]];
/** 一段土沟：两边堆起的沟沿，里头是湿泥，当中一线浅水。shut：两头是不是到头了。 */
export function earthDitch(chunk: Chunk, way: Way, from: number, to: number, mid: number, shut: [boolean, boolean]) {
  if (to - from < 1.5) return; chunk.weld('ground', bank(way, from, to, mid, DITCH, 1.1, shut));
  const [p, q] = [from + (shut[0] ? 1.6 : 0), to - (shut[1] ? 1.6 : 0)]; if (q - p > 1) chunk.weld('water', bank(way, p, q, mid, [[-.27, .035, 1], [.27, .035, 1]], 2.2, [false, false], false));
}
/** 过沟的土坡：坊门前、街口都有一道，沟到这里断开。走的人多，面上踩得发白。 */
export function overDitch(chunk: Chunk, way: Way, at: number, wide: number, mid: number) { chunk.weld('ground', bank(way, at - wide / 2, at + wide / 2, mid, [[-3.1, -.02, 1], [-1.9, .08, 1.04], [-.9, .15, 1.12], [.9, .15, 1.12], [1.9, .08, 1.04], [3.1, -.02, 1]], 1.2, [false, false])); }
/** 树下浇水的浅圈：外头一道矮土埂，里头的土湿一些。 */
export function treeRing(chunk: Chunk, x: number, z: number) {
  const n = 13; const position: number[] = []; const uv: number[] = []; const index: number[] = []; const color: number[] = []; const rows: Row[] = [[.12, .014, .52], [.66, .014, .62], [.90, .12, 1.04], [1.16, .10, 1.06], [1.65, -.02, 1]]; const m = rows.length; const turn = luckAt(x, z, 3) * 6;
  for (let i = 0; i <= n; i += 1) { const a = turn + (i % n / n) * Math.PI * 2; rows.forEach(([r, y, tone], k) => { const w = r * (1 + .10 * Math.sin(a * 2 + x) + .05 * Math.sin(a * 5 + z)); const [px, pz] = [x + Math.cos(a) * w, z + Math.sin(a) * w]; position.push(px, k === 2 || k === 3 ? y * (.75 + .3 * Math.sin(a * 3 + z)) : y, pz); uv.push(px / 22, -pz / 22); color.push(tone, tone * .98, tone * .95); if (i && k) { const [p, q] = [(i - 1) * m + k - 1, i * m + k - 1]; index.push(p, q, p + 1, p + 1, q, q + 1); } }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setIndex(index); g.computeVertexNormals(); chunk.weld('ground', g);
}
