/** Blender 做的物件：树、家具、货摊、井、车、船。远处摆省面的，走近了换成细的，走开再换回去。
 *  零件由 scripts/walk/blender/props_*.py 做出来，放在 public/walk/props。没下载成时各处照原来的画法。 */
import * as THREE from 'three';
import { loadKit, type Kit } from './walk-kit';
import type { Chunk, Era, Paint, Slot } from './walk-parts';

type Piece = { paint: Paint; shape: THREE.BufferGeometry };
export type Props = { fine: Map<string, Piece[]>; far: Map<string, Piece[]>; kits: Kit[]; low: boolean };
/** 摆在外头、有细有粗两版的一件东西。 */
type Placed = { name: string; x: number; z: number; matrix: THREE.Matrix4; tint?: number; slots: Slot[]; near: boolean };
const shelf: { now: Props | null; placed: Placed[] } = { now: null, placed: [] };

/** 唐以前坐席、用矮家具；宋以后用高桌椅。 */
export const sitsLow = (era: Era) => era !== 'song' && era !== 'ming';
export async function loadProps(era: Era): Promise<Props | null> {
  const low = sitsLow(era); const kits = await Promise.all(['trees', 'trees2', low ? 'furniture-low' : 'furniture-high', 'goods', 'street', 'carts', 'boats', 'animals', ...(era === 'song' ? ['song'] : [])].map((name) => loadKit(`props/${name}`))); if (kits.some((kit) => !kit)) return null;
  const props: Props = { fine: new Map(), far: new Map(), kits: kits as Kit[], low };
  (kits as Kit[]).forEach((kit) => Object.entries(kit.parts).forEach(([full, shape]) => { const [name, paint] = full.split('|') as [string, Paint]; const rough = name.endsWith('~far'); const list = rough ? props.far : props.fine; const key = rough ? name.slice(0, -4) : name; if (!list.has(key)) list.set(key, []); list.get(key)!.push({ paint, shape }); }));
  return props;
}
/** 搭一座城之前先说用哪一套；传 null 就全按老样子。 */
export const useProps = (props: Props | null) => { shelf.now = props; shelf.placed = []; };
export const hasProps = () => Boolean(shelf.now);
export const pieces = (name: string, rough = false) => (shelf.now && ((rough && shelf.now.far.get(name)) || shelf.now.fine.get(name))) || [];

/** 摆一件。close 是屋里那种走近了才搭的，直接用细的。没有这一套时返回 false，由各处按老样子画。 */
export function setProp(chunk: Chunk, name: string, matrix: THREE.Matrix4, { close = false, tint }: { close?: boolean; tint?: number } = {}): boolean {
  if (!shelf.now) return false; const both = !close && shelf.now.far.has(name);
  // 没有省面版的小东西（灯笼、坛子、井）只在走近了才摆出来。
  const slots = (close || both ? pieces(name, both) : []).map(({ paint, shape }) => chunk.put(`p-${name}${both ? '~' : ''}`, shape, paint, matrix, paint === 'cloth' ? tint : undefined));
  if (!close) shelf.placed.push({ name, x: matrix.elements[12], z: matrix.elements[14], matrix, tint, slots, near: false }); return true;
}

const CELL = 16; const TREE = /^(broad|willow|pine|cypress|bush)/;
/** 走到多近换成细的。 */
const reach = (name: string, small: boolean) => (TREE.test(name) ? (small ? 14 : 24) : !shelf.now?.far.has(name) ? (small ? 18 : 30) : small ? 9 : 15);
/** 按位置定的一个数，0 到 1：不动用搭城的随机数。 */
export const luckAt = (x: number, z: number, k = 1) => Math.abs(Math.sin(x * 12.9898 * k + z * 78.233) * 43758.5453) % 1;
/** 身边的换成细的。搭完城以后做一次，之后每走两米看一回。 */
export function makeFine(paintOf: (name: Paint, shape: THREE.BufferGeometry) => THREE.Material, hide: (slot: Slot, gone: boolean) => void, small: boolean) {
  const { placed } = shelf; const group = new THREE.Group(); const cells = new Map<string, Placed[]>(); const room = small ? 16 : 40;
  placed.forEach((one) => { const key = `${Math.floor(one.x / CELL)},${Math.floor(one.z / CELL)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key)!.push(one); });
  const rows = new Map<string, THREE.InstancedMesh[]>(); const color = new THREE.Color();
  const rowOf = (name: string) => { if (!rows.has(name)) rows.set(name, pieces(name).map(({ paint, shape }) => { const mesh = new THREE.InstancedMesh(shape, paintOf(paint, shape), room); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh; })); return rows.get(name)!; };
  let [last, now]: [{ x: number; z: number }, Placed[]] = [{ x: 1e9, z: 1e9 }, []];
  return {
    group,
    /** 返回这一回有没有换，换了影子要重画。 */
    update: (x: number, z: number, far = false) => {
      if (Math.hypot(x - last.x, z - last.z) < 2) return false; last = { x, z }; const [i, k] = [Math.floor(x / CELL), Math.floor(z / CELL)]; const found: Array<{ one: Placed; gap: number }> = [];
      if (!far) for (let a = -2; a <= 2; a += 1) for (let b = -2; b <= 2; b += 1) for (const one of cells.get(`${i + a},${k + b}`) ?? []) { const gap = Math.hypot(one.x - x, one.z - z); if (gap < reach(one.name, small) + (one.near ? 1.5 : 0)) found.push({ one, gap }); }
      const count = new Map<string, number>(); const next = found.sort((p, q) => p.gap - q.gap).filter(({ one }) => { const n = count.get(one.name) ?? 0; if (n >= room) return false; count.set(one.name, n + 1); return true; }).map(({ one }) => one);
      const kept = new Set(next); let changed = false; now.forEach((one) => { if (!kept.has(one)) { one.near = false; one.slots.forEach((slot) => hide(slot, false)); changed = true; } }); next.forEach((one) => { if (!one.near) { one.near = true; one.slots.forEach((slot) => hide(slot, true)); changed = true; } });
      if (!changed) return false; now = next; rows.forEach((meshes) => meshes.forEach((mesh) => { mesh.count = 0; }));
      next.forEach((one) => rowOf(one.name).forEach((mesh, q) => { mesh.setMatrixAt(mesh.count, one.matrix); if (one.tint !== undefined && pieces(one.name)[q].paint === 'cloth') mesh.setColorAt(mesh.count, color.setHex(one.tint)); mesh.count += 1; }));
      rows.forEach((meshes) => meshes.forEach((mesh) => { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; })); return true;
    },
    dispose: () => { rows.forEach((meshes) => meshes.forEach((mesh) => mesh.dispose())); group.removeFromParent(); },
  };
}
export type Fine = ReturnType<typeof makeFine>;

/** 一棵树长哪种、多大：size 是原来那套小树的大小。 */
export function setTree(chunk: Chunk, kind: 'broad' | 'willow' | 'pine', chance: number, x: number, y: number, z: number, turn: number, size: number): boolean {
  if (!shelf.now) return false; const name = kind === 'broad' ? `broad${1 + Math.floor(chance * 3)}` : kind === 'willow' ? `willow${1 + Math.floor(chance * 2)}` : ['pine1', 'pine2', 'cypress1'][Math.floor(chance * 3)];
  const s = size * (.94 + chance * .18); return setProp(chunk, name, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(s, s * (.92 + ((chance * 7) % 1) * .2), s)));
}
