/** Blender 做的物件：树、家具、货摊、井、车、船。远处摆省面的，走近了换成细的，走开再换回去；小件和大殿里的家具再远就不画。
 *  零件由 scripts/walk/blender/props_*.py 做出来，放在 public/walk/props。没下载成时各处照原来的画法。 */
import * as THREE from 'three';
import { clearWood, makeForest, plant, TREE } from './walk-forest';
import { loadKit, type Kit } from './walk-kit';
import { loadLeaf } from './walk-leaf';
import { front, makeWedge, send, share } from './walk-trim';
import { massed, type Chunk, type Era, type Paint, type Slot } from './walk-parts';

type Piece = { paint: Paint; shape: THREE.BufferGeometry };
export type Props = { fine: Map<string, Piece[]>; far: Map<string, Piece[]>; kits: Kit[]; low: boolean };
/** 摆好的一件东西。slots 是搭城时就合进各块地里的省面版（远处一直看得见的大件）；没有 slots 的只在身边一圈里画。now、want：0 不画，1 省面，2 细。 */
type Placed = { name: string; x: number; z: number; matrix: THREE.Matrix4; tint?: number; slots: Slot[]; inside: boolean; now: 0 | 1 | 2; want: 0 | 1 | 2 };
/** built：城搭完了没有。搭完以后再摆的，是走近了才开的屋子。 */
const shelf: { now: Props | null; placed: Placed[]; built: boolean } = { now: null, placed: [], built: false };

/** 唐以前坐席、用矮家具；宋以后用高桌椅。 */
export const sitsLow = (era: Era) => era !== 'song' && era !== 'ming';
/** 汉代：简册成捆，凭几是直的；两晋到唐：架子上只有纸卷轴。书函到宋代才有。 */
export const instead = (era: Era): Record<string, string> => (era === 'han' ? { 'rack-books': 'rack-slips', armrest: 'armrest-han' } : sitsLow(era) ? { 'rack-books': 'rack-scrolls' } : {});
/** 汉晋用火把和油灯，不挂灯笼。 */
export const usesFlames = (era: Era) => era === 'han' || era === 'jin';
/** rocks：这座城有园林，唐以后的另下载太湖石。没下载到就用老的。 */
export async function loadProps(era: Era, rocks = false): Promise<Props | null> {
  const low = sitsLow(era); const stone = rocks && era !== 'han' && era !== 'jin' ? loadKit('stone/taihu') : null; const [leaf, ...kits] = await Promise.all([loadLeaf(), ...['trees', low ? 'furniture-low' : 'furniture-high', 'goods', 'street', 'carts', 'boats', 'punt', 'animals', 'suburb', ...(low ? ['early'] : []), ...(era === 'song' ? ['song'] : ['riding'])].map((name) => loadKit(`props/${name}`))]); if (!leaf || kits.some((kit) => !kit)) return null;
  const more = await stone; return packProps([...(kits as Kit[]), ...(more ? [more] : [])], era);
}
/** 把下载来的几包零件按名字分好：细的、省面的。 */
export function packProps(kits: Kit[], era: Era): Props {
  const low = sitsLow(era); const props: Props = { fine: new Map(), far: new Map(), kits, low };
  kits.forEach((kit) => Object.entries(kit.parts).forEach(([full, shape]) => { const [name, paint] = full.split('|') as [string, Paint]; const rough = name.endsWith('~far'); const list = rough ? props.far : props.fine; const key = rough ? name.slice(0, -4) : name; if (!list.has(key)) list.set(key, []); list.get(key)!.push({ paint, shape }); }));
  // 荷花没开的时节（北京 1898 年农历四月初）：只要叶子，不要花。
  [props.fine, props.far].forEach((list) => { const own = list.get('lotus'); if (own) list.set('lotus-leaf', own.filter(({ paint }) => paint !== 'cloth')); });
  if (low) Object.entries(instead(era)).forEach(([name, other]) => [props.fine, props.far].forEach((list) => { const own = list.get(other); if (own) list.set(name, own); }));
  return props;
}
/** 搭一座城之前先说用哪一套；传 null 就全按老样子。 */
/** 街上的牲口各站在哪、头朝哪：肚子底下要有一团暗影。long 是身子多长。 */
const HERD: Record<string, number> = { ox: 1.7, horse: 1.6, camel: 1.9, donkey: 1.25 };
export const herd = () => shelf.placed.filter(({ name }) => HERD[name]).map(({ name, x, z, matrix }) => ({ x, y: matrix.elements[13], z, long: HERD[name], way: Math.atan2(matrix.elements[8], matrix.elements[10]) }));
/** 田里的庄稼：每一垄占的方块。人不能站在里头。 */
export type Acre = { x: number; z: number; cos: number; sin: number; hw: number; hd: number };
export const acresNow = (): Acre[] => shelf.placed.filter(({ name }) => /^crop-/.test(name)).map(({ x, z, matrix: { elements: e } }) => { const [w, d] = [Math.hypot(e[0], e[2]), Math.hypot(e[8], e[10])]; return { x, z, cos: e[0] / w, sin: e[8] / d, hw: 3 * w, hd: 3 * d }; });
export const useProps = (props: Props | null, era: Era = 'tang') => { shelf.now = props; shelf.placed = []; shelf.built = false; clearWood(era); };
/** 街上、院里摆好的东西（屋里的不算、树不算）：行人让开它们用。 */
export const laidOut = () => shelf.placed.filter(({ name, inside }) => !inside && !TREE.test(name)).map(({ name, matrix }) => ({ name, matrix }));
export const hasProps = () => Boolean(shelf.now);
export const pieces = (name: string, rough = false) => (shelf.now && !TREE.test(name) && ((rough && shelf.now.far.get(name)) || shelf.now.fine.get(name))) || [];

/** 一件东西最长的一边，米。 */
const sizeOf = (name: string) => { for (const kit of shelf.now?.kits ?? []) { const box = (kit.extra.box as Record<string, number[]> | undefined)?.[name]; if (box) return Math.max(box[3] - box[0], box[4] - box[1], box[5] - box[2]); } return 9; };
/** 这些是小件，或者一家门口摆一堆的：远了看不清，只在身边一圈里画。 */
const LOOSE = /^(jar|pot|bottle|vat|dishes|basket|tray|cloth-rolls|cloth-bolts|sack|wares|pail|lantern|lamp-stand)/;

/** 摆一件。close 是屋里的：走近了才开的屋子直接用细的；大殿、官署搭城时就摆好了，也只在身边画。没有这一套时返回 false，由各处按老样子画。 */
export function setProp(chunk: Chunk, name: string, matrix: THREE.Matrix4, { close = false, tint }: { close?: boolean; tint?: number } = {}): boolean {
  if (!shelf.now) return false; if (TREE.test(name)) return plant(name, matrix); const inside = close && !shelf.built; const both = !close && !LOOSE.test(name) && shelf.now.far.has(name);
  const slots = ((close && !inside) || both ? pieces(name, both) : []).map(({ paint, shape }) => chunk.put(`p-${name}${both ? '~' : ''}`, shape, paint, matrix, paint === 'cloth' ? tint : undefined));
  if (!close || inside) shelf.placed.push({ name, x: matrix.elements[12], z: matrix.elements[14], matrix, tint, slots, inside, now: slots.length ? 1 : 0, want: 0 }); return true;
}

const CELL = 16;
/** 走到多近换成细的（near），多远以外不画（out；大件一直画着，不看这个）。手机上都再近一些。 */
const reachOf = (name: string, inside: boolean, small: boolean): [near: number, out: number] => {
  const size = sizeOf(name); const rough = shelf.now!.far.has(name);
  const out = Math.min(inside ? 32 : 60, Math.max(26, size * 60)) * (small ? .6 : 1); return rough ? [(size < 1.2 || inside ? 10 : 15) * (small ? .6 : 1), out] : [Math.min(out, small ? 18 : 30), Math.min(out, small ? 18 : 30)];
};
/** 按位置定的一个数，0 到 1：不动用搭城的随机数。 */
export const luckAt = (x: number, z: number, k = 1) => Math.abs(Math.sin(x * 12.9898 * k + z * 78.233) * 43758.5453) % 1;
/** 身边的换成细的。搭完城以后做一次，之后每走两米看一回，要换的分几帧换完。 */
export function makeFine(paintOf: (name: Paint, shape: THREE.BufferGeometry) => THREE.Material, hide: (slot: Slot, gone: boolean) => void, small: boolean) {
  const { placed, now: props } = shelf; shelf.built = true; const group = new THREE.Group(); const forest = makeForest(small); group.add(forest.group); const cells = new Map<string, Placed[]>(); const color = new THREE.Color();
  /** 每种最多几件细的、几件省面的；细的加起来最多多少面，近的先得。 */
  const [room, crowd, most] = small ? [16, 60, 45_000] : [40, 200, 130_000];
  placed.forEach((one) => { const key = `${Math.floor(one.x / CELL)},${Math.floor(one.z / CELL)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key)!.push(one); });
  const reaches = new Map<string, [number, number]>(); const reach = (one: Placed) => { const key = one.name + (one.inside ? '|' : ''); if (!reaches.has(key)) reaches.set(key, reachOf(one.name, one.inside, small)); return reaches.get(key)!; };
  const heavy = new Map<string, number>(); const facesOf = (name: string) => { if (!heavy.has(name)) heavy.set(name, pieces(name).reduce((sum, { shape }) => sum + (shape.index?.count ?? shape.attributes.position.count) / 3, 0)); return heavy.get(name)!; };
  type Row = { meshes: THREE.InstancedMesh[]; list: Piece[]; /** 现在摆着的，按什么先后；多大一件。 */ order: Placed[]; wide: number }; const wedge = makeWedge(); const rows = new Map<string, Row>();
  const rowOf = (name: string, rough: boolean) => { const key = rough ? `${name}~` : name; if (!rows.has(key)) { const list = (rough ? props?.far : props?.fine)?.get(name) ?? []; rows.set(key, { list, order: [], wide: sizeOf(name), meshes: list.map(({ paint, shape }) => { const mesh = new THREE.InstancedMesh(shape, paintOf(paint, shape), rough ? crowd : room); mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = !(rough && small) && !/^bit-(pebbles|leaves|drift|skirt|sprout|weeds|stones)/.test(name); mesh.receiveShadow = true; group.add(mesh); return mesh; }) }); } return rows.get(key)!; };
  /* 细件走近才造，它们的料子（灯笼纱、竹器）进城时没人知道，头一回画要当场编译。每种料子先放一件不画的样品，预编的时候就数得到（walk-warm.ts）。 */
  { const samples = new THREE.Group(); samples.visible = false; const met = new Set<string>(); const kits = [props?.fine, props?.far]; /* 屋里的走近才摆，进城时还不知道有哪些；料子只认用到的，形状种类照整套零件来 */ const used = new Set([...new Set(placed.map(({ name }) => name))].flatMap((name) => kits.flatMap((kit) => kit?.get(name)?.map(({ paint }) => paint) ?? []))); kits.forEach((kit) => kit?.forEach((list) => list.forEach(({ paint, shape }) => { if (!used.has(paint)) return; const coat = paintOf(paint, shape); const key = `${coat.uuid}|${Object.entries(shape.attributes).map(([one, { itemSize }]) => one + itemSize).sort().join()}`; if (met.has(key)) return; met.add(key); const one = new THREE.InstancedMesh(shape, coat, 1); one.count = 0; one.castShadow = one.receiveShadow = true; samples.add(one); if (paint !== 'cloth') return; /* 布有染了色的，另是一份 */ const dyed = new THREE.InstancedMesh(shape, massed(coat, true), 1); dyed.setColorAt(0, color.setHex(0xffffff)); dyed.count = 0; dyed.castShadow = dyed.receiveShadow = true; samples.add(dyed); }))); group.add(samples); }
  const fill = (name: string, rough: boolean, all: Placed[]) => { if (!all.length && !rows.has(rough ? `${name}~` : name)) return; lay(rowOf(name, rough), all, true); };
  /** 镜头里的排前头，正图只画那一截（walk-trim.ts）。fresh 是刚换过一批，一定要重送。 */
  const lay = ({ meshes, list, wide, order }: Row, all: Placed[], fresh: boolean) => { const [next, shown] = front(all, (one) => wedge.sees(one.x, one.z, wide * Math.max(1, one.matrix.getMaxScaleOnAxis()))); const same = !fresh && next.every((one, i) => one === order[i]); if (!same) { order.length = 0; order.push(...next); }
    meshes.forEach((mesh, q) => { share(mesh, shown, next.length); mesh.visible = next.length > 0; if (same) return;
      const dyed = list[q].paint === 'cloth' && (mesh.instanceColor || next.some((one) => one.tint !== undefined)); next.forEach((one, i) => { mesh.setMatrixAt(i, one.matrix); if (dyed) mesh.setColorAt(i, color.setHex(one.tint ?? 0xffffff)); });
      if (mesh.instanceColor && !mesh.userData.dyed) { mesh.userData.dyed = true; mesh.material = massed(mesh.material as THREE.Material, true); } send(mesh.instanceMatrix, next.length); if (mesh.instanceColor) send(mesh.instanceColor, next.length); }); };
  let last = { x: 1e9, z: 1e9 }; let active: Placed[] = []; const shown = new Map<string, Placed[]>(); const queue = new Set<string>();
  /** 看看身边每件该画成什么样，和现在不一样的那几种排进队里。 */
  const plan = (x: number, z: number, far: boolean) => {
    const [i, k] = [Math.floor(x / CELL), Math.floor(z / CELL)]; const wide = Math.ceil(62 / CELL); const found: Array<{ one: Placed; gap: number }> = [];
    active.forEach((one) => { one.want = one.slots.length ? 1 : 0; }); for (let a = -wide; a <= wide; a += 1) for (let b = -wide; b <= wide; b += 1) for (const one of cells.get(`${i + a},${k + b}`) ?? []) { one.want = one.slots.length ? 1 : 0; const gap = Math.hypot(one.x - x, one.z - z); const [near, out] = reach(one); if (gap < (one.slots.length ? near : out) + 1.5) found.push({ one, gap }); }
    found.sort((p, q) => p.gap - q.gap); const count = new Map<string, number>(); let load = 0; const next: Placed[] = [];
    found.forEach(({ one, gap }) => {
      const [near, out] = reach(one); const n = count.get(one.name) ?? 0; const weight = facesOf(one.name); const fine = !far && gap < near + (one.now === 2 ? 1.5 : 0) && n < room && load + weight <= most;
      if (fine) { one.want = 2; count.set(one.name, n + 1); load += weight; } else if (!one.slots.length && props?.far.has(one.name) && gap < out + (one.now ? 1.5 : 0)) { const m = count.get(`${one.name}~`) ?? 0; if (m < crowd) { one.want = 1; count.set(`${one.name}~`, m + 1); } }
      if (one.want === 2 || (one.want && !one.slots.length)) next.push(one);
    });
    [...active, ...next].forEach((one) => { if (one.want !== one.now) queue.add(one.name); }); active = [...new Set([...active.filter((one) => one.now !== one.want), ...next])];
  };
  /** 把一种东西换成该有的样子：细的、省面的、合在地块里的，一次换齐，不会缺一件也不会重一件。 */
  const swap = (name: string) => {
    const all = active.filter((one) => one.name === name); new Set([...(shown.get(name) ?? []), ...all]).forEach((one) => { if (one.now !== one.want && (one.now === 2 || one.want === 2)) one.slots.forEach((slot) => hide(slot, one.want === 2)); one.now = one.want; });
    fill(name, false, all.filter((one) => one.now === 2)); fill(name, true, all.filter((one) => one.now === 1 && !one.slots.length)); shown.set(name, all);
  };
  return {
    group, /** 告诉柳树水在哪边。 */ shore: forest.shore,
    /** 每帧叫一次。返回要不要马上重画影子：走着换的时候，省面版的影子已经在了，不用重画；忽然到了别处才要。 */
    update: (x: number, z: number, far = false) => {
      const moved = forest.update(x, z, far); const step = Math.hypot(x - last.x, z - last.z); if (step >= 2) { last = { x, z }; plan(x, z, far); } if (!queue.size) return moved;
      const jump = step > 12; let n = jump ? Infinity : 2; for (const name of queue) { if ((n -= 1) < 0) break; queue.delete(name); swap(name); } return jump || moved;
    },
    /** 镜头定了以后、画之前叫。 */ trim: (camera: THREE.Camera) => { forest.trim(camera); if (wedge.turn(camera)) rows.forEach((row) => { if (row.order.length) lay(row, [...row.order], false); }); },
    dispose: () => { forest.dispose(); rows.forEach(({ meshes }) => meshes.forEach((mesh) => mesh.dispose())); group.removeFromParent(); },
  };
}
export type Fine = ReturnType<typeof makeFine>;

/** 种一棵树：size 是原来那套小树的大小，高矮各不相同。具体种哪一种、长什么样在 walk-forest.ts 里定。water 是朝哪边临水。 */
export function setTree(chunk: Chunk, kind: 'broad' | 'willow' | 'pine' | 'ginkgo', chance: number, x: number, y: number, z: number, turn: number, size: number, water?: number): boolean {
  if (!shelf.now) return false; const s = size * (.90 + chance * .20); return plant(kind, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(s, s * (.90 + ((chance * 7) % 1) * .2), s)), water);
}
