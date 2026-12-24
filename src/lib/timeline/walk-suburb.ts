/** 城外的郊野：村舍、田地、树林、草市、路亭。各城按水土和史料各有各的样子（北方旱田，江南水田）。
 *  由 walk-world.ts 在城里都盖好以后调用；占地都要先问 spare，盖了什么就登记挡路块。 */
import type { City } from './city-model';
import type { Chunk } from './walk-parts';
import type { Blocks, Run } from './walk-space';

type Point = [number, number];
export type SuburbTools = {
  city: City; step: number; era: string; small: boolean; blocks: Blocks; runs: Run[]; box: [x: number, z: number, w: number, d: number];
  /** 这一片归哪个网格管，零件往里放。 */ plot: (x: number, z: number) => Chunk;
  /** 半径 r 之内空着、平的、不在路上也不在水里。 */ spare: (x: number, z: number, r: number) => boolean;
  /** 在城墙圈里面。 */ within: (x: number, z: number) => boolean; nearRiver: (x: number, z: number, r: number) => boolean; inWater: (x: number, z: number) => boolean;
  /** 城门：位置和朝外的方向。 */ gates: Array<{ at: Point; out: Point; name?: string }>;
  grow: (x: number, z: number, size: number) => void; cottage: (x: number, z: number, w: number, d: number, turn: number) => void; field: (x: number, z: number, w: number, d: number) => void;
  /** 踩秃的地面。 */ bare: (ring: Point[]) => void; fronts: Array<[number, number, number]>; lamps: Array<[number, number, number, number]>; random: () => number;
};
export function suburb(_tools: SuburbTools) { /* 待做 */ }
