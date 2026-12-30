/** 各城独有的地标：一眼认得出是哪座城的那几样，在 Blender 里单独建模（scripts/walk/blender/marks_*.py），一座城一个文件 public/walk/marks/<拼音>.bin。
 *  零件叫「名字|料子」，远处用的叫「名字~far|料子」；尺寸就是街景里的米，原点在地面正中，正面朝 +z（南）。
 *  挡路的、能踩的写在 extra.solid[名字] 里，和形状一起导出，坐标也从原点算。
 *  摆在哪写在城市数据的 walk.marks 里。没下载到就照原来通用的样子盖。 */
import * as THREE from 'three';
import { isLive, type City, type Mark } from './city-model';
import { hue, type Paint } from './walk-parts';
import { loadKit, type Kit } from './walk-kit';
import { isOwn, nameSheet, ownPaint } from './walk-marks-skin';
import { unfold } from './walk-marks-stamp';
import { heapsIn, setHeaps } from './walk-stone';
import { SHRINK, type Blocks } from './walk-space';
import type { Signed } from './walk-signs';

/** box：中心 x、z，宽、深；top 是顶面多高，low 是底面，turn 是自己再转多少，ramp 是坡（见 Blocks.add）。roof 是带坡的屋面（见 Blocks.roof）。 */
export type Solid = { box?: [number, number, number, number]; roof?: [number, number, number, number]; top: number; low?: number; turn?: number; ramp?: boolean; eave?: number; half?: number; round?: boolean };
const FILES: Record<string, string> = { 汉长安: 'han-changan', 汉魏洛阳: 'wei-luoyang', 邺城: 'ye', 建康: 'jiankang', 隋唐长安: 'tang-changan', 隋唐洛阳: 'tang-luoyang', 汴京: 'bianjing', 临安: 'linan', 北京: 'beijing', 圆明园: 'yuanmingyuan', 圆明园四十景: 'sijing', 长春园: 'changchun', 绮春园: 'qichun', 颐和园: 'yihe', 恭王府: 'gongwangfu' };
/** 有的年代另有一份，走到那一步才下载，免得别的年代白等。 */
const MORE: Record<string, Array<{ from: number; to?: number; file: string }>> = { 圆明园四十景: [{ from: 0, file: 'sijing-b' }], 长春园: [{ from: 0, file: 'changchun-b' }, { from: 0, file: 'sijing' }, { from: 0, file: 'stone/taihu' }, { from: 0, file: 'stone/shizilin' }], 绮春园: [{ from: 0, file: 'qichun-b' }, { from: 0, file: 'sijing' }, { from: 0, file: 'stone/taihu' }], 颐和园: [{ from: 0, file: 'yihe-b' }, { from: 0, file: 'yihe-c' }, { from: 0, file: 'yihe-d' }, { from: 0, to: 0, file: 'yihe-e' }, /* 水操学堂、勤政殿借四十景和绮春园的房子，只挑这一两件（scripts/walk/pick_parts.py） */ { from: 1, file: 'yihe-f' }, { from: 0, to: 0, file: 'yihe-g' }, { from: 0, file: 'qichun' }, { from: 0, file: 'sijing' }, { from: 0, file: 'stone/taihu' }], 隋唐洛阳: [{ from: 0, file: 'pontoon' }], 邺城: [{ from: 1, file: 'pontoon' }], 建康: [{ from: 0, file: 'pontoon' }], 北京: [{ from: 4, file: 'beijing-qing' }, { from: 4, file: 'beijing-qing-b' }, { from: 4, file: 'beijing-qing-c' }, { from: 5, file: 'gongwangfu-city' }, { from: 5, file: 'stone/taihu' }, { from: 5, file: 'stone/dicui' }], 圆明园: [{ from: 1, file: 'yuanmingyuan-b' }, { from: 1, file: 'yuanmingyuan-d' }, { from: 2, file: 'yuanmingyuan-c' }], 汴京: [{ from: 3, to: 3, file: 'stone/taihu' }, { from: 3, to: 3, file: 'stone/genyue' }], 临安: [{ from: 2, to: 2, file: 'stone/taihu' }, { from: 2, to: 2, file: 'stone/feilai' }], 恭王府: [{ from: 0, file: 'stone/taihu' }, { from: 0, file: 'stone/dicui' }, { from: 0, file: 'stone/qing' }] };
const shelf: { now: Kit | null } = { now: null };
/** 有地标数据的城才下载；还没登记的城没有文件。step 不写就是所有年代的。 */
export const marksFiles = (city: City, step = 99) => (city.walk?.marks?.length && FILES[city.name] ? [FILES[city.name], ...(MORE[city.name] ?? []).filter(({ from, to = 99 }) => step >= from && (step <= to || step === 99)).map(({ file }) => file)].map((file) => (file.includes('/') ? file : `marks/${file}`)) : []);
/** 几份并成一份。 */
export const joinKits = (kits: Kit[]): Kit | null => (kits.map(unfold).length < 2 ? kits[0] ?? null : { parts: Object.assign({}, ...kits.map(({ parts }) => parts)), extra: Object.fromEntries([...new Set(kits.flatMap(({ extra }) => Object.keys(extra)))].map((key) => { const all = kits.map(({ extra }) => extra[key]).filter((one) => one !== undefined); return [key, all.length > 1 && all.every((one) => typeof one === 'object' && !Array.isArray(one)) ? Object.assign({}, ...all) : all[0]]; })) });
/** 零件到手就开始下它们要的贴图，不等搭城时用到才下。 */
const askPaints = (kit: Kit | null) => { if (kit && typeof document !== 'undefined') new Set(Object.keys(kit.parts).map((name) => name.split('|')[1])).forEach((paint) => { if (isOwn(paint)) ownPaint(paint, true); }); return kit; };
export const loadMarks = async (city: City, step?: number) => askPaints(joinKits((await Promise.all(marksFiles(city, step).map(loadKit))).filter((kit): kit is Kit => Boolean(kit))));
export const useMarks = (kit: Kit | null) => { shelf.now = kit; };
/** 再添一份（四十景里走近了才下载的）：同名的用新的，匾上的字也用新的那张。原来一份都没有就不添。 */
export const addMarks = (kit: Kit) => { if (!shelf.now) return; const names = kit.extra.names ?? shelf.now.extra.names; const all = joinKits([shelf.now, kit])!; shelf.now = { ...all, extra: { ...all.extra, ...(names ? { names } : {}) } }; };
/** 临时换成这一份来立东西，立完换回去。 */
export const withMarks = (kit: Kit, work: () => void) => { const was = shelf.now; shelf.now = unfold(kit); try { work(); } finally { shelf.now = was; } };

/** 一件零件的各种料子，没有这件就是空的。 */
const NONE: Array<{ paint: Paint; shape: THREE.BufferGeometry }> = []; /** 一份零件库只翻一遍，按名字分好堆：一座城要问上千次。 */ const sorted = new WeakMap<Kit['parts'], Map<string, typeof NONE>>();
const piecesOf = (part: string) => {
  const parts = shelf.now?.parts; if (!parts) return NONE; let heaps = sorted.get(parts);
  if (!heaps) { heaps = new Map(); for (const [full, shape] of Object.entries(parts)) { const [name, paint] = full.split('|') as [string, Paint]; const heap = heaps.get(name); if (heap) heap.push({ paint, shape }); else heaps.set(name, [{ paint, shape }]); } sorted.set(parts, heaps); }
  return heaps.get(part) ?? NONE;
};
/** 叠山（walk-stone.ts）：和地标同名的，跟着地标一起立。 */
const heapsOf = (part: string) => (shelf.now ? heapsIn(shelf.now, part) : []);
const made = (part: string) => piecesOf(part).length > 0 || heapsOf(part).length > 0;
/** 给沿街拼铺面用的：一件东西的零件、挡路的块、上什么料子。 */
export const markPieces = piecesOf;
export const markSolids = (part: string) => ((shelf.now?.extra.solid ?? {}) as Record<string, Solid[]>)[part] ?? [];
export const markSkin = (name: Paint, paints: Record<Paint, THREE.Material>, coloured: boolean) => { const own = Boolean(paints.stone.userData.misty); const paint = (name as string) === 'q-name' ? nameSheet((shelf.now!.extra.names ?? []) as string[], own) : isOwn(name) ? ownPaint(name, own) : paints[name]; return coloured ? hue(paint) : paint; };
/** 这条河上没名字的桥用哪座浮桥；零件没下载到就没有。 */
export const floatOf = (city: City, step: number, river: string) => city.walk?.floats?.find((item) => item.river === river && isLive(item, step) && piecesOf(item.part).length > 0);
/** 这一步有哪些地标，零件齐了的才算。 */
export const marksOf = (city: City, step: number) => (city.walk?.marks ?? []).filter((mark) => isLive(mark, step) && made(mark.part));

/** 立一处地标。x、z、turn 是街景里的位置和朝向。 */
export function setMark(mark: Mark, x: number, z: number, turn: number, tools: { group: THREE.Group; blocks: Blocks; paints: Record<Paint, THREE.Material>; lamps: Array<[number, number, number, number]>; signs: Signed[]; small: boolean }) {
  const { group, blocks, paints, lamps, signs, small } = tools; const [s, c] = [Math.sin(turn), Math.cos(turn)]; const spot = (lx: number, lz: number) => { const size = mark.scale ?? 1; return [x + (lx * c + lz * s) * size, z + (lz * c - lx * s) * size] as const; }; const up = mark.up ?? 0; const own = Boolean(paints.stone.userData.misty); const names = (shelf.now!.extra.names ?? []) as string[]; const skin = (name: Paint) => ((name as string) === 'q-name' ? nameSheet(names, own) : isOwn(name) ? ownPaint(name, own) : paints[name]); const lod = new THREE.LOD(); lod.position.set(x, up, z); lod.rotation.y = turn; const k = mark.scale ?? 1; lod.scale.setScalar(k);
  const level = (part: string, far: number) => { const one = new THREE.Group(); piecesOf(part).forEach(({ paint, shape }) => { const mesh = new THREE.Mesh(shape, shape.attributes.color ? hue(skin(paint)) : skin(paint)); mesh.castShadow = mesh.receiveShadow = true; one.add(mesh); }); if (one.children.length) lod.addLevel(one, far, .06); };
  level(mark.part, 0); level(`${mark.part}~far`, mark.far ?? (small ? 45 : 80)); lod.updateMatrixWorld(true); group.add(lod);
  const heaps = heapsOf(mark.part); if (heaps.length) { const to = new THREE.Group(); to.position.copy(lod.position); to.rotation.y = turn; to.scale.setScalar(k); setHeaps(heaps, to, hue(skin(heaps[0].paint as Paint)), { small, grassy: own, k }); group.add(to); to.updateMatrixWorld(true); }
  const extra = shelf.now!.extra as { solid?: Record<string, Solid[]>; lamps?: Record<string, Array<[number, number, number]>> };
  (extra.solid?.[mark.part] ?? []).forEach((item) => { const [bx, bz] = spot(...((item.box ?? item.roof)!.slice(0, 2) as [number, number])); const [, , w, d] = (item.box ?? item.roof)!; const way = turn + (item.turn ?? 0); if (item.box) blocks.add(bx, bz, w * k, d * k, item.top * k + up, way, (item.low ?? 0) * k + up, item.ramp ?? false); else blocks.roof(bx, bz, w * k, d * k, way, (item.low ?? 0) * k + up, item.top * k + up, { eave: (item.eave ?? item.low ?? 0) * k + up, half: (item.half ?? 0) * k, ...(item.round ? { round: true } : {}) }); });
  (extra.lamps?.[mark.part] ?? []).forEach(([lx, y, lz]) => { const [px, pz] = spot(lx, lz); lamps.push([px, y * k + up, pz, 0]); });
  if (mark.name && mark.text) signs.push({ name: mark.name, kind: mark.kind ?? '名胜', text: mark.text, x, z, turn, sight: mark.sight !== false, reach: mark.reach ?? 14, high: mark.high ?? 9 });
}
/** 立在山上的（up）：山顶按它的底修平，四面顺坡接下去，免得亭子半边悬空。room 是每一点离山脚、离平地房子还有多远。 */
export function seatMarks(marks: Mark[], hill: { x0: number; z0: number; cell: number; nx: number; nz: number; high: Float32Array }, room: (id: number) => number, inside: (x: number, z: number) => boolean) {
  const solid = (shelf.now?.extra.solid ?? {}) as Record<string, Solid[]>;
  const pads = marks.filter((mark) => mark.up && mark.at && inside(mark.at[0] / SHRINK, mark.at[1] / SHRINK)).map((mark) => { const low = (solid[mark.part] ?? []).filter((item) => item.box && !item.low); const reach = (k: 0 | 1) => Math.max(3, ...low.map((item) => { const [c, s] = [Math.abs(Math.cos(item.turn ?? 0)), Math.abs(Math.sin(item.turn ?? 0))]; const [, , w, d] = item.box!; return Math.abs(item.box![k]) + (k ? w * s + d * c : w * c + d * s) / 2; })); return { x: mark.at![0] / SHRINK, z: mark.at![1] / SHRINK, up: mark.up!, hx: reach(0) * (mark.scale ?? 1), hz: reach(1) * (mark.scale ?? 1) }; });
  if (!pads.length) return; const { x0, z0, cell, nx, high } = hill;
  high.forEach((was, id) => {
    const [x, z] = [x0 + (id % nx) * cell, z0 + Math.floor(id / nx) * cell]; const near = pads.map((pad) => { const [a, b] = [Math.abs(x - pad.x), Math.abs(z - pad.z)]; return { pad, share: Math.max(a / pad.hx, b / pad.hz), out: Math.hypot(Math.max(0, a - pad.hx - cell), Math.max(0, b - pad.hz - cell)) }; });
    const on = near.filter(({ out }) => out === 0).sort((p, q) => p.share - q.share)[0]; if (on) { high[id] = on.pad.up; return; }
    high[id] = Math.max(was, Math.min(Math.max(0, room(id)) * 1.5, Math.max(...near.map(({ pad, out }) => pad.up - out * .95))));
  });
}
/** 每座地标的外框（街景米，照自己的朝向量），看远山被不被它挡住用。 */
export type MarkBox = { x: number; z: number; turn: number; min: [number, number, number]; max: [number, number, number] };
export const markBoxes = (city: City, step: number): MarkBox[] => marksOf(city, step).flatMap((mark) => { const at = markAt(mark); if (!at) return []; const box = new THREE.Box3(); piecesOf(mark.part).forEach(({ shape }) => { if (!shape.boundingBox) shape.computeBoundingBox(); box.union(shape.boundingBox!); }); heapsOf(mark.part).forEach(({ at: [x, y, z], levels }) => { const shape = levels[2] ?? levels[0]; if (!shape) return; if (!shape.boundingBox) shape.computeBoundingBox(); box.union(shape.boundingBox!.clone().translate(new THREE.Vector3(x, y, z))); }); const up = mark.up ?? 0; return box.max.y < 3.5 || box.max.y - box.min.y < 2.5 ? [] : [{ x: at[0], z: at[1], turn: mark.turn ?? 0, min: [box.min.x, Math.min(0, box.min.y) + up, box.min.z], max: [box.max.x, box.max.y + up, box.max.z] }]; });
export const markAt = (mark: Mark) => (mark.at ? ([mark.at[0] / SHRINK, mark.at[1] / SHRINK] as const) : null);
