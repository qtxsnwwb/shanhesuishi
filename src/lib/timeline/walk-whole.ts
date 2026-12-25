/** 整块石头凿出来的东西（栏杆、望柱、踏步、碑、须弥座）不该有砌石缝。
 *  石头按位置铺贴图，用不着贴图坐标，就借它来记：横的填 99 是整石，竖的是这一块的随机数（一块一个深浅）。着色见 walk-skin.ts、walk-scan.ts。 */
import * as THREE from 'three';

export const WHOLE = 99; /** 一块料三个方向里，中间那个不到这么宽（米），就当是一整块。 */ const WIDE = 1.25;
const isWhole = (size: number[]) => [...size].sort((a, b) => a - b)[1] < WIDE;

/** 零件里连在一起的算一块，一块一块看是不是整石。原来的零件上直接写。 */
export function markWhole(shape: THREE.BufferGeometry): THREE.BufferGeometry {
  const { position } = shape.attributes; const n = position.count; const index = shape.index; const root = Int32Array.from({ length: n }, (_, i) => i); const find = (i: number) => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
  const spots = new Map<string, number>(); for (let i = 0; i < n; i += 1) { const key = `${Math.round(position.getX(i) * 400)},${Math.round(position.getY(i) * 400)},${Math.round(position.getZ(i) * 400)}`; const old = spots.get(key); if (old === undefined) spots.set(key, i); else root[find(i)] = find(old); }
  const count = index?.count ?? n; const at = (i: number) => (index ? index.getX(i) : i); for (let i = 0; i + 2 < count; i += 3) { const p = find(at(i)); root[find(at(i + 1))] = p; root[find(at(i + 2))] = p; }
  const boxes = new Map<number, number[]>(); for (let i = 0; i < n; i += 1) { const r = find(i); let box = boxes.get(r); if (!box) { box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; boxes.set(r, box); } [position.getX(i), position.getY(i), position.getZ(i)].forEach((v, k) => { box![k] = Math.min(box![k], v); box![k + 3] = Math.max(box![k + 3], v); }); }
  const uv = new Float32Array(n * 2); for (let i = 0; i < n; i += 1) { const r = find(i); const box = boxes.get(r)!; const luck = Math.abs(Math.sin((box[0] * 12.9 + box[1] * 4.1 + box[2] * 78.2 + r * .37))) * 437.5; uv[i * 2] = isWhole([box[3] - box[0], box[4] - box[1], box[5] - box[2]]) ? WHOLE : 0; uv[i * 2 + 1] = luck % 1; }
  shape.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return shape;
}
let turn = 0;
/** 现搭的一块方料：整个算一块，不用拆开看。 */
export function markBlock(shape: THREE.BufferGeometry) {
  const uv = shape.attributes.uv as THREE.BufferAttribute | undefined; if (!uv) return; if (uv.count && uv.getX(0) === WHOLE) return; shape.computeBoundingBox(); const size = shape.boundingBox!.getSize(new THREE.Vector3()); const whole = isWhole([size.x, size.y, size.z]); turn = (turn + .618034) % 1; const luck = turn; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, whole ? WHOLE : 0, luck);
}
/** 着色用的几段：vWhole 横的过 50 是整石。成批摆的方块按各自放大多少来认。 */
export const WHOLE_HEAD = 'varying vec2 vWhole;';
export const WHOLE_VERTEX: [string, string] = ['#include <begin_vertex>', `#include <begin_vertex>
  vWhole = uv;
  #ifdef USE_INSTANCING
    { vec3 k = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); float most = max(k.x, max(k.y, k.z)), least = min(k.x, min(k.y, k.z)); if (uv.x < 50.0 && most > least * 1.3 && k.x + k.y + k.z - most - least < ${WIDE.toFixed(2)}) vWhole.x = 99.0; vWhole.y = fract(vWhole.y + dot(instanceMatrix[3].xyz, vec3(.37, .61, .23))); }
  #endif`];
