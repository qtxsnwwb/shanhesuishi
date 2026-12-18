/** 战役沙盘：按史料把一场战役分成几步，在舆图上推演。数据在 src/battles/战役名.json。
    地名先查战役自己的 places（战场上的小地名，坐标多为约略），再查全站地名表。 */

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
  /** 战场上的小地名（或改写全站地名表里的坐标）；label 为 left 时地名写在圆点左边。 */
  places: Record<string, Coord & { modern: string; label?: 'left' }>;
  labels: Array<Coord & { text: string }>;
  sides: BattleSide[];
  phases: BattlePhase[];
  keys: string[];
};

const files = import.meta.glob('../../battles/*.json', { eager: true, import: 'default' }) as Record<string, Battle>;
export const BATTLES: Battle[] = Object.values(files).sort((a, b) => a.year - b.year);
export const battleOf = (name: string) => BATTLES.find((battle) => battle.name === name);
export const battleEvents = (battle: Battle) => battle.events ?? [battle.name];
/** 这件事有没有对应的战役沙盘（按标题和年份认）。 */
export const battleForEvent = (event: { title: string; year: number }) =>
  BATTLES.find((battle) => battleEvents(battle).includes(event.title) && event.year >= battle.year && event.year <= (battle.endYear ?? battle.year));
export const battlePagePath = (name: string) => `/b/${name}/`;

/** 地名或坐标点 → 坐标。查不到返回 null。 */
export function resolvePoint(point: BattlePoint, battle: Battle, places: Record<string, Coord>): (Coord & { name?: string; text?: string }) | null {
  if (typeof point !== 'string') return point;
  const here = battle.places[point] ?? places[point];
  return here ? { lon: here.lon, lat: here.lat, name: point } : null;
}

/** 检查一场战役的数据：地名都查得到、阵营都存在、每步都有叙述。返回问题列表（空表示没问题）。 */
export function checkBattle(battle: Battle, places: Record<string, Coord>): string[] {
  const problems: string[] = [];
  const sides = new Set(battle.sides.map((side) => side.id));
  const named = (place: string, where: string) => {
    if (!resolvePoint(place, battle, places)) problems.push(`${where}：查不到地名「${place}」`);
  };
  battle.phases.forEach((phase, i) => {
    const where = `第 ${i + 1} 步「${phase.title}」`;
    if (!phase.text.trim()) problems.push(`${where}：没有叙述`);
    phase.moves.forEach((move) => {
      if (!sides.has(move.side)) problems.push(`${where}：没有阵营「${move.side}」`);
      if (move.path.length < 2) problems.push(`${where}：路线少于两个点`);
      move.path.forEach((point) => typeof point === 'string' && named(point, where));
    });
    phase.units.forEach((unit) => { named(unit.place, where); if (!sides.has(unit.side)) problems.push(`${where}：没有阵营「${unit.side}」`); });
    phase.marks.forEach((mark) => named(mark.place, where));
  });
  return problems;
}
