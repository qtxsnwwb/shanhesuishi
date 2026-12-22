/** 战役沙盘的数据格式与查地名。不含战役数据，浏览器端（battle-map.ts）只引这个文件，免得把全部战役打包进每一页。 */

export type Coord = { lon: number; lat: number };
export type BattlePoint = string | (Coord & { text?: string });
/** 行军方式：普通进军、撤退、奔袭、水军、火攻、使者往来。 */
export type MoveKind = 'advance' | 'retreat' | 'raid' | 'naval' | 'fire' | 'envoy';
export type MarkKind = 'battle' | 'fire' | 'surrender' | 'council' | 'plague';
export type BattleSide = { id: string; name: string; color: string; leaders: string[]; strength: string; result: string };
export type BattlePhase = {
  title: string;
  time: string;
  text: string;
  moves: Array<{ side: string; path: BattlePoint[]; kind?: MoveKind; text?: string }>;
  units: Array<{ side: string; place: string; text: string }>;
  marks: Array<{ kind: MarkKind; place: string; text: string }>;
  wind?: { from: number; text: string };
  /** 这一步的视野（决战时拉近）；不写就用整场战役的视野。 */
  view?: { west: number; south: number; east: number; north: number };
};
export type Battle = {
  name: string;
  /** 'war' 表示跨年的整场战争（如靖难之役），列表里单独成栏；不写就是一场战役。 */
  scale?: 'war';
  year: number;
  /** 持续多年的战役（如襄阳之战）的最后一年；不写就是一年内打完。 */
  endYear?: number;
  /** 关联的史事标题（站内事件），不写就是与战役同名的那一件。 */
  events?: string[];
  dynasty: string;
  when: string;
  source: string;
  lead: string;
  note: string;
  view: { west: number; south: number; east: number; north: number };
  /** 战场上的小地名（或改写全站地名表里的坐标）；label 为 left 时地名写在圆点左边，为 none 时不显示（只表示方向的示意点）。 */
  places: Record<string, Coord & { modern: string; label?: 'left' | 'none' }>;
  labels: Array<Coord & { text: string }>;
  sides: BattleSide[];
  phases: BattlePhase[];
  keys: string[];
};

/** 地名或坐标点 → 坐标。查不到返回 null。 */
export function resolvePoint(point: BattlePoint, battle: Battle, places: Record<string, Coord>): (Coord & { name?: string; text?: string }) | null {
  if (typeof point !== 'string') return point;
  const here = battle.places[point] ?? places[point];
  return here ? { lon: here.lon, lat: here.lat, name: point } : null;
}
