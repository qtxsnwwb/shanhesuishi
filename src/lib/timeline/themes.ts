/** 专题线：按主题把跨越各朝代的事件串起来。名单与导语在 themes.json，事件照写标题（重名的加「（年份）」）。 */
import data from './themes.json';
import { parseCauseRef } from './links';

export type Theme = { name: string; intro: string; events: string[] };
export const THEMES: Theme[] = data;

export const themePagePath = (name: string) => `/t/${name}/`;

/** 把专题里的标题解析成事件，按时间先后；找不到或有歧义时报错，构建时就能发现写错的标题。 */
export function resolveTheme<T extends { title: string; year: number }>(theme: Theme, records: readonly T[]): T[] {
  return theme.events.map((ref) => {
    const { title, year } = parseCauseRef(ref);
    const matches = records.filter((record) => record.title === title && (year === null || record.year === year));
    if (matches.length !== 1) throw new Error(`专题「${theme.name}」里的「${ref}」${matches.length ? '有重名，请加年份' : '找不到对应事件'}`);
    return matches[0];
  }).sort((a, b) => a.year - b.year);
}

/** 每件事属于哪些专题：事件 id → 专题名。构建时每个事件页都要查，按同一份事件数组缓存，只算一次。 */
const byEventCache = new WeakMap<object, Map<string, string[]>>();
export function themesByEvent<T extends { id: string; title: string; year: number }>(records: readonly T[]): Map<string, string[]> {
  const cached = byEventCache.get(records);
  if (cached) return cached;
  const map = new Map<string, string[]>();
  THEMES.forEach((theme) => resolveTheme(theme, records).forEach((record) => map.set(record.id, [...(map.get(record.id) ?? []), theme.name])));
  byEventCache.set(records, map);
  return map;
}
