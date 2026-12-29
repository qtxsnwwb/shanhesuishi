/** 抢在搭城之前先编画法：贴图一到手就发给显卡去编，跟下载别的、搭城叠着做。
 *  哪座城哪一步要用哪些画法，事先走一遍记在 public/walk/kinds.json 里（scripts/walk/kinds.mjs 重新记）。
 *  单子旧了也不要紧：漏的照旧进城前补编，多的白编一套。 */
import * as THREE from 'three';
import { hue, massed, type Paint } from './walk-parts';
import { isOwn, ownPaint } from './walk-marks-skin';

type Kinds = { /** 「料子:分身|用法」：分身见 guiseOf，用法里 i 是成批、c 是成批带色、3 和 4 是顶点色占几位。 */ names: string[]; sets: Record<string, number[]> };
let list: Promise<Kinds | null> | null = null;
export const loadKinds = () => (list ??= fetch(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/kinds.json`).then((got) => (got.ok ? got.json() as Promise<Kinds> : null)).catch(() => null).then((got) => { if (!got) list = null; return got; }));
/** 一种料子的六种分身：原样、成批、成批带色，各分零件自己带不带颜色。 */
export const guiseOf = (paint: THREE.Material, kind: string) => { const base = kind.startsWith('h') ? hue(paint) : paint; return kind.endsWith('m') ? massed(base) : kind.endsWith('t') ? massed(base, true) : base; };
export const GUISES = ['', 'm', 't', 'h', 'hm', 'ht'];
/** 单子上的一项，做成一个小点，只为拿去编译。 */
function dot(entry: string, paints: Record<Paint, THREE.Material>) {
  const [name, rest] = entry.split(':'); const [kind, flag] = rest.split('|'); const paint = isOwn(name) ? ownPaint(name, true) : paints[name as Paint]; if (!paint) return null;
  const shape = new THREE.BufferGeometry(); for (const [key, wide] of [['position', 3], ['normal', 3], ['uv', 2], ...(/[34]/.test(flag) ? [['color', flag.includes('4') ? 4 : 3]] : [])] as Array<[string, number]>) shape.setAttribute(key, new THREE.BufferAttribute(new Float32Array(3 * wide), wide));
  const material = guiseOf(paint, kind); if (!flag.includes('i')) return new THREE.Mesh(shape, material);
  const mesh = new THREE.InstancedMesh(shape, material, 1); if (flag.includes('c')) mesh.setColorAt(0, new THREE.Color(1, 1, 1)); return mesh;
}
export const dotsOf = (kinds: Kinds | null, key: string, paints: Record<Paint, THREE.Material>) => (kinds?.sets[key] ?? []).flatMap((at) => dot(kinds!.names[at], paints) ?? []);
