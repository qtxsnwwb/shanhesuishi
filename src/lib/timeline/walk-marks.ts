/** 各城独有的地标：一眼认得出是哪座城的那几样，在 Blender 里单独建模（scripts/walk/blender/marks_*.py），一座城一个文件 public/walk/marks/<拼音>.bin。
 *  零件叫「名字|料子」，远处用的叫「名字~far|料子」；尺寸就是街景里的米，原点在地面正中，正面朝 +z（南）。
 *  挡路的、能踩的写在 extra.solid[名字] 里，和形状一起导出，坐标也从原点算。
 *  摆在哪写在城市数据的 walk.marks 里。没下载到就照原来通用的样子盖。 */
import * as THREE from 'three';
import { isLive, type City, type Mark } from './city-model';
import { hue, type Paint } from './walk-parts';
import { loadKit, type Kit } from './walk-kit';
import { SHRINK, type Blocks } from './walk-space';
import type { Signed } from './walk-signs';

/** box：中心 x、z，宽、深；top 是顶面多高，low 是底面，turn 是自己再转多少，ramp 是坡（见 Blocks.add）。roof 是带坡的屋面（见 Blocks.roof）。 */
export type Solid = { box?: [number, number, number, number]; roof?: [number, number, number, number]; top: number; low?: number; turn?: number; ramp?: boolean; eave?: number; half?: number; round?: boolean };
const FILES: Record<string, string> = { 汉长安: 'han-changan', 汉魏洛阳: 'wei-luoyang', 邺城: 'ye', 建康: 'jiankang', 隋唐长安: 'tang-changan', 隋唐洛阳: 'tang-luoyang', 汴京: 'bianjing', 临安: 'linan', 北京: 'beijing', 圆明园: 'yuanmingyuan' };
const shelf: { now: Kit | null } = { now: null };
/** 有地标数据的城才下载；还没登记的城没有文件。 */
export const marksFile = (city: City) => (city.walk?.marks?.length && FILES[city.name] ? `marks/${FILES[city.name]}` : null);
export const loadMarks = async (city: City) => { const file = marksFile(city); return file ? loadKit(file) : null; };
export const useMarks = (kit: Kit | null) => { shelf.now = kit; };

/** 一件零件的各种料子，没有这件就是空的。 */
export const piecesOf = (part: string) => Object.entries(shelf.now?.parts ?? {}).filter(([full]) => full.split('|')[0] === part).map(([full, shape]) => ({ paint: full.split('|')[1] as Paint, shape }));
/** 这一步有哪些地标，零件齐了的才算。 */
export const marksOf = (city: City, step: number) => (city.walk?.marks ?? []).filter((mark) => isLive(mark, step) && piecesOf(mark.part).length > 0);

/** 立一处地标。x、z、turn 是街景里的位置和朝向。 */
export function setMark(mark: Mark, x: number, z: number, turn: number, tools: { group: THREE.Group; blocks: Blocks; paints: Record<Paint, THREE.Material>; lamps: Array<[number, number, number, number]>; signs: Signed[]; small: boolean }) {
  const { group, blocks, paints, lamps, signs, small } = tools; const [s, c] = [Math.sin(turn), Math.cos(turn)]; const spot = (lx: number, lz: number) => [x + lx * c + lz * s, z - lx * s + lz * c] as const; const lod = new THREE.LOD(); lod.position.set(x, 0, z); lod.rotation.y = turn;
  const level = (part: string, far: number) => { const one = new THREE.Group(); piecesOf(part).forEach(({ paint, shape }) => { const mesh = new THREE.Mesh(shape, shape.attributes.color ? hue(paints[paint]) : paints[paint]); mesh.castShadow = mesh.receiveShadow = true; one.add(mesh); }); if (one.children.length) lod.addLevel(one, far, .06); };
  level(mark.part, 0); level(`${mark.part}~far`, mark.far ?? (small ? 45 : 80)); lod.updateMatrixWorld(true); group.add(lod);
  const extra = shelf.now!.extra as { solid?: Record<string, Solid[]>; lamps?: Record<string, Array<[number, number, number]>> };
  (extra.solid?.[mark.part] ?? []).forEach((item) => { const [bx, bz] = spot(...((item.box ?? item.roof)!.slice(0, 2) as [number, number])); const [, , w, d] = (item.box ?? item.roof)!; const way = turn + (item.turn ?? 0); if (item.box) blocks.add(bx, bz, w, d, item.top, way, item.low ?? 0, item.ramp ?? false); else blocks.roof(bx, bz, w, d, way, item.low ?? 0, item.top, { eave: item.eave ?? item.low ?? 0, half: item.half ?? 0, ...(item.round ? { round: true } : {}) }); });
  (extra.lamps?.[mark.part] ?? []).forEach(([lx, y, lz]) => { const [px, pz] = spot(lx, lz); lamps.push([px, y, pz, 0]); });
  if (mark.name && mark.text) signs.push({ name: mark.name, kind: mark.kind ?? '名胜', text: mark.text, x, z, turn, sight: mark.sight !== false, reach: mark.reach ?? 14, high: mark.high ?? 9 });
}
export const markAt = (mark: Mark) => (mark.at ? ([mark.at[0] / SHRINK, mark.at[1] / SHRINK] as const) : null);
