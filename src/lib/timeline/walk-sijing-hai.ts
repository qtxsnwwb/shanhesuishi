/** 福海一圈十一景、北边九景、西北角五景里新做的房子和两座大桥：零件文件大，走近了才下载，三处各一份（public/walk/marks/sijing-c.bin、sijing-d.bin、sijing-e.bin，scripts/walk/blender/marks_sijing3.py、marks_sijing4.py、marks_sijing5.py）。
 *  挡路的块、能踩的台面、说明牌进园就先立好（walk-sijing-late.json、walk-sijing-late4.json、walk-sijing-late5.json，由排版脚本从零件文件里抄出来），所以认路、看点、种树都不用等。
 *  先立的是看不见的空壳，占好地就摘掉；形状到了，再立真的。 */
import * as THREE from 'three';
import type { City, Mark, Point } from './city-model';
import { loadKit, type Kit } from './walk-kit';
import { addMarks, markAt, setMark, withMarks, type Solid } from './walk-marks';
import type { Paint } from './walk-parts';
import { Blocks } from './walk-space';
import late from './walk-sijing-late.json';
import late4 from './walk-sijing-late4.json';
import late5 from './walk-sijing-late5.json';
import type { Bridge } from './walk-world';

type Late = { parts: string[]; names: string[]; solid: Record<string, Solid[]> };
export const LATE_FILE = 'marks/sijing-c'; export const LATE_NORTH = 'marks/sijing-d'; export const LATE_WEST = 'marks/sijing-e';
/** 空壳：一个缩成一点的三角形，画不出东西。每份各用各的，先到的那份不会把别的壳也拆掉。 */
const shell = () => { const one = new THREE.BufferGeometry(); one.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); one.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); one.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2)); return one; };
const [SEA, NORTH, WEST] = [late, late4, late5] as unknown as Late[];
/** 起点那几份零件匾上的字：福海、北边两张字帖开头七条都是这几个，用哪张都行。晚到的三份各写各的字帖（格子一样、字不一样，混着用匾就挂错了）。 */
const NAMES = [SEA, NORTH].reduce<string[]>((best, { names }) => (names.length > best.length ? names : best), []);
/** 文源阁水池当中的玲峰，单独一份（scripts/walk/blender/stones_big.py）：石头两边挡路，底下的条石座踩得上去。 */
export const LATE_PEAK = 'stone/lingfeng'; export const PEAK: Late = { parts: ['玲峰'], names: NAMES, solid: { 玲峰: [{ box: [0, 0, 3.4, 1.7], top: 6.2, low: 0 }, { box: [0, 0, 5.1, 3.25], top: .24, low: -.7 }] } };
const LOTS = [{ file: LATE_FILE, title: '福海', lot: SEA, names: SEA.names, hollow: shell() }, { file: LATE_NORTH, title: '北边', lot: NORTH, names: NORTH.names, hollow: shell() }, { file: LATE_WEST, title: '西北角', lot: WEST, names: WEST.names, hollow: shell() }, { file: LATE_PEAK, title: '玲峰', lot: PEAK, names: NAMES, hollow: shell() }];
/** 离最近一座还有多远就去下载。看得更远的时候（登高、飞起来）按看得多远算。 */
const NEAR = 240;
/** 动工前叫一次：先把晚到的零件当空壳登记上，搭城时照样占地、挂牌、换桥。这时立的是起点那几份零件的匾，字用前四批那张。 */
export const holdLate = () => LOTS.forEach(({ lot, hollow }) => addMarks({ parts: Object.fromEntries(lot.parts.map((part) => [`${part}|lime`, hollow])), extra: { solid: lot.solid, names: NAMES } }));

/** 福海四面的码头，人站的那一头；岛上的码头。 */
const PIERS: Point[] = [[690, -92.9], [439, -292], [690, -689.9], [941.2, -395]]; const HOME: Point = [686, -371];
/** 下面是水、上面照样走人的台子，立在哪：方壶胜境伸进湖里的石台，武陵春色石洞里靠边的石路。都没有转过。 */
const DECKS = ([[SEA, '方壶台', 890, -728], [WEST, '洞中石路', -249.2, -246]] as Array<[Late, string, number, number]>).flatMap(([{ solid }, part, x, z]) => (solid[part] ?? []).filter(({ box, low }) => box && low !== undefined && low < 0).map(({ box }) => [x + box![0], z + box![1], box![2] / 2, box![3] / 2]));
export const onDeck = (x: number, z: number) => DECKS.some(([cx, cz, hw, hd]) => Math.abs(x - cx) < hw && Math.abs(z - cz) < hd);
/** 蓬岛瑶台三个小岛只有坐船能到：从岸上去，挑离人最近的码头；从岛上回来，走到岛南的码头。 */
const onIsles = ([x, z]: Point) => x > 600 && x < 766 && z > -460 && z < -360;
export const ferry = (from: Point, to: Point): Point | null => { const [here, there] = [onIsles(from), onIsles(to)]; if (here === there) return null; if (here) return HOME; return [...PIERS].sort((p, q) => Math.hypot(p[0] - from[0], p[1] - from[1]) - Math.hypot(q[0] - from[0], q[1] - from[1]))[0]; };

type Tools = { city: City; group: THREE.Group; bridges: Bridge[]; paints: Record<Paint, THREE.Material>; small: boolean; gone: { now: boolean }; /** 立好以后再收拾：换料子、远处并成一片。 */ dress: (made: THREE.Group) => void };
/** 站在 (x, z) 时叫一次：近了就去下载，到了就立起来。每份各管各的。 */
export function comeLate(tools: Tools) { const all = LOTS.map((one) => waitFor(one, tools)); return (x: number, z: number, far: number) => all.forEach((come) => come(x, z, far)); }
function waitFor({ file, title, lot, names, hollow }: (typeof LOTS)[number], { city, group, bridges, paints, small, gone, dress }: Tools) {
  const known = new Set(lot.parts); const list = (city.walk?.marks ?? []).filter(({ part }) => known.has(part)).flatMap((mark): Array<{ mark: Mark; x: number; z: number; turn: number }> => { const at = markAt(mark); if (at) return [{ mark, x: at[0], z: at[1], turn: mark.turn ?? 0 }]; const bridge = bridges.find(({ name }) => name && name === mark.bridge); return bridge ? [{ mark, x: bridge.x, z: bridge.z, turn: bridge.turn + (mark.turn ?? 0) }] : []; });
  let asked = false;
  // 空壳占好地、挂好牌就没用了：摘下来，不然三百多个看不见的壳每帧还一批批交代给显卡。
  group.children.filter((item) => item instanceof THREE.LOD && (item.levels[0]?.object.children[0] as THREE.Mesh | undefined)?.geometry === hollow).forEach((item) => group.remove(item));
  const raise = (kit: Kit) => {
    const made = new THREE.Group(); made.name = title; const spare = new Blocks(); // 占地、牌子前头立过了，这里不再记
    withMarks({ parts: kit.parts, extra: { names } }, () => list.forEach(({ mark, x, z, turn }) => setMark(mark, x, z, turn, { group: made, blocks: spare, paints, lamps: [], signs: [], small })));
    group.add(made); dress(made);
  };
  return (x: number, z: number, far: number) => { if (asked || !list.some((one) => Math.hypot(one.x - x, one.z - z) < Math.max(NEAR, far - 460))) return; asked = true; void loadKit(file).then((kit) => { if (gone.now) return; if (kit) raise(kit); else setTimeout(() => { asked = false; }, 4000); /* 没下载成，过一会儿再试 */ }); };
}
