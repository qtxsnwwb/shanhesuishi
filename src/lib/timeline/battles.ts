/** 战役沙盘：按史料把一场战役（或一场跨年的战争）分成几步，在舆图上推演。数据在 src/battles/名称.json。
    地名先查战役自己的 places（战场上的小地名，坐标多为约略），再查全站地名表。
    这个文件带着全部战役数据，只在构建时和测试里用；浏览器端引 battle-model.ts。 */
import { resolvePoint, type Battle, type Coord } from './battle-model';

export * from './battle-model';

const files = import.meta.glob('../../battles/*.json', { eager: true, import: 'default' }) as Record<string, Battle>;
/** 全部沙盘：战役与战争都在内，按年代排。 */
export const BATTLES: Battle[] = Object.values(files).sort((a, b) => a.year - b.year);
export const isWar = (battle: Battle) => battle.scale === 'war';
/** 单场战役、跨年战争，各成一栏。 */
export const SINGLE_BATTLES = BATTLES.filter((battle) => !isWar(battle));
export const WARS = BATTLES.filter(isWar);
export const battleEvents = (battle: Battle) => battle.events ?? [battle.name];
const covering = (list: Battle[], event: { title: string; year: number }) =>
  list.find((battle) => battleEvents(battle).includes(event.title) && event.year >= battle.year && event.year <= (battle.endYear ?? battle.year));
/** 这件事对应的战役沙盘（按标题和年份认）。同一件事常常既是一场战役、又是一场战争里的一步，两边分开查。 */
export const battleForEvent = (event: { title: string; year: number }) => covering(SINGLE_BATTLES, event);
/** 这件事属于哪场战争的推演。 */
export const warForEvent = (event: { title: string; year: number }) => covering(WARS, event);
export const battlePagePath = (name: string) => `/b/${name}/`;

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
