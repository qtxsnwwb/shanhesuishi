/** 舆图「按年播放」：年份怎么往前走、每一年地图上亮哪些事。界面在首页脚本里。 */
import { dynastyCatalog, dynastyStartYears, PREHISTORY_COMPRESSION, type DynastyName } from './catalog';

export type PlaybackSpeed = { label: string; yearsPerSecond: number };
export const PLAYBACK_SPEEDS: PlaybackSpeed[] = [
  { label: '慢', yearsPerSecond: 4 },
  { label: '中', yearsPerSecond: 12 },
  { label: '快', yearsPerSecond: 36 },
];

/** 夏以前年代模糊、事件稀少，播放时按时空柱上的压缩倍数快进。 */
const HISTORIC_START = dynastyStartYears.夏;

/** 播放了 elapsedMs 毫秒后到达的年份（不超过 end；没有公元 0 年，跨过时直接到公元 1 年）。 */
export function advanceYear(year: number, elapsedMs: number, yearsPerSecond: number, end: number) {
  const rate = year < HISTORIC_START ? yearsPerSecond * PREHISTORY_COMPRESSION : yearsPerSecond;
  let next = year + (rate * elapsedMs) / 1000;
  if (year < HISTORIC_START && next > HISTORIC_START) next = HISTORIC_START;
  if (year < 0 && next >= 0) next += 1;
  return Math.min(next, end);
}

/** 某一年属于哪个朝代（时空柱上的分段）。 */
export function dynastyOfYear(year: number): DynastyName {
  let found: DynastyName = dynastyCatalog[0];
  for (const name of dynastyCatalog) if (dynastyStartYears[name] <= year) found = name;
  return found;
}

/** 地图上留多少年内的事：走得越快留得越久，免得一闪而过。 */
export const trailYears = (yearsPerSecond: number) => Math.max(6, Math.round(yearsPerSecond * 1.5));

type Playable = { year: number; importance: number; places: string[]; route?: unknown };

/** 某一年地图上亮的事：这一年及之前 trail 年内、有地点的事，重要的在前，最多 limit 件。 */
export function playbackEvents<T extends Playable>(cards: T[], year: number, trail: number, limit = 40): T[] {
  return cards
    .filter((card) => card.year <= year && card.year > year - trail && (card.places.length > 0 || Boolean(card.route)))
    .sort((a, b) => a.importance - b.importance || b.year - a.year)
    .slice(0, limit);
}
