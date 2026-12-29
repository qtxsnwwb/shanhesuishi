/** 福海一圈十一景里新做的房子和两座大桥：零件文件大，走近福海才下载（public/walk/marks/sijing-c.bin，scripts/walk/blender/marks_sijing3.py）。
 *  挡路的块、能踩的台面、说明牌进园就先立好（walk-sijing-late.json，由排版脚本从零件文件里抄出来），所以认路、看点、种树都不用等。
 *  先立的是看不见的空壳；形状到了，把空壳换成真的。 */
import * as THREE from 'three';
import type { City, Mark, Point } from './city-model';
import { loadKit, type Kit } from './walk-kit';
import { addMarks, markAt, setMark, withMarks, type Solid } from './walk-marks';
import type { Paint } from './walk-parts';
import { Blocks } from './walk-space';
import late from './walk-sijing-late.json';
import type { Bridge } from './walk-world';

const LATE = late as unknown as { parts: string[]; names: string[]; solid: Record<string, Solid[]> };
export const LATE_FILE = 'marks/sijing-c';
/** 离最近一座还有多远就去下载。看得更远的时候（登高、飞起来）按看得多远算。 */
const NEAR = 240;
let hollow: THREE.BufferGeometry | null = null;
/** 空壳：一个缩成一点的三角形，画不出东西。 */
const shell = () => { if (!hollow) { hollow = new THREE.BufferGeometry(); hollow.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); hollow.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); hollow.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2)); } return hollow; };
/** 动工前叫一次：先把晚到的零件当空壳登记上，搭城时照样占地、挂牌、换桥。 */
export const holdLate = () => addMarks({ parts: Object.fromEntries(LATE.parts.map((part) => [`${part}|lime`, shell()])), extra: { solid: LATE.solid, names: LATE.names } });

/** 方壶台立在哪；福海四面的码头，人站的那一头；岛上的码头。 */
const DECK: Point = [890, -728]; const PIERS: Point[] = [[690, -92.9], [439, -292], [690, -689.9], [941.2, -395]]; const HOME: Point = [686, -371];
/** 方壶胜境伸进水里的石台：下面是水，上面照样走人。 */
const DECKS = ((LATE.solid as unknown as Record<string, Array<{ box?: number[]; low?: number }>>).方壶台 ?? []).filter(({ box, low }) => box && low !== undefined && low < 0).map(({ box }) => [DECK[0] + box![0], DECK[1] + box![1], box![2] / 2, box![3] / 2]);
export const onDeck = (x: number, z: number) => DECKS.some(([cx, cz, hw, hd]) => Math.abs(x - cx) < hw && Math.abs(z - cz) < hd);
/** 蓬岛瑶台三个小岛只有坐船能到：从岸上去，挑离人最近的码头；从岛上回来，走到岛南的码头。 */
const onIsles = ([x, z]: Point) => x > 600 && x < 766 && z > -460 && z < -360;
export const ferry = (from: Point, to: Point): Point | null => { const [here, there] = [onIsles(from), onIsles(to)]; if (here === there) return null; if (here) return HOME; return [...PIERS].sort((p, q) => Math.hypot(p[0] - from[0], p[1] - from[1]) - Math.hypot(q[0] - from[0], q[1] - from[1]))[0]; };

type Tools = { city: City; group: THREE.Group; bridges: Bridge[]; paints: Record<Paint, THREE.Material>; small: boolean; gone: { now: boolean }; /** 立好以后再收拾：换料子、远处并成一片。 */ dress: (made: THREE.Group) => void };
/** 站在 (x, z) 时叫一次：近了就去下载，到了就立起来。 */
export function comeLate({ city, group, bridges, paints, small, gone, dress }: Tools) {
  const known = new Set(LATE.parts); const list = (city.walk?.marks ?? []).filter(({ part }) => known.has(part)).flatMap((mark): Array<{ mark: Mark; x: number; z: number; turn: number }> => { const at = markAt(mark); if (at) return [{ mark, x: at[0], z: at[1], turn: mark.turn ?? 0 }]; const bridge = bridges.find(({ name }) => name && name === mark.bridge); return bridge ? [{ mark, x: bridge.x, z: bridge.z, turn: bridge.turn + (mark.turn ?? 0) }] : []; });
  let asked = false;
  const raise = (kit: Kit) => {
    group.children.filter((item) => item instanceof THREE.LOD && (item.levels[0]?.object.children[0] as THREE.Mesh | undefined)?.geometry === hollow).forEach((item) => group.remove(item));
    const made = new THREE.Group(); made.name = '福海'; const spare = new Blocks(); // 占地、牌子前头立过了，这里不再记
    withMarks({ parts: kit.parts, extra: { names: LATE.names } }, () => list.forEach(({ mark, x, z, turn }) => setMark(mark, x, z, turn, { group: made, blocks: spare, paints, lamps: [], signs: [], small })));
    group.add(made); dress(made);
  };
  return (x: number, z: number, far: number) => { if (asked || !list.some((one) => Math.hypot(one.x - x, one.z - z) < Math.max(NEAR, far - 460))) return; asked = true; void loadKit(LATE_FILE).then((kit) => { if (gone.now) return; if (kit) raise(kit); else setTimeout(() => { asked = false; }, 4000); /* 没下载成，过一会儿再试 */ }); };
}
