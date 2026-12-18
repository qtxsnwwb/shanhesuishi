/** 地点页（/l/地名/）要用的数据：这里发生过的事、常在这里出现的人物、同地异名与附近的地名。都在构建时算好。 */
import { distanceKm } from './event-page';
import type { EventRecord } from './payload';
import { canonicalPerson } from './people';

type Coord = { lon: number; lat: number };

/** 至少有几件事才做地点页：只有一件事的地方，地点页和那件事的页面没有区别。 */
export const PLACE_PAGE_MIN_EVENTS = 2;

export const placePagePath = (name: string) => `/l/${name}/`;

const indexCache = new WeakMap<EventRecord[], Map<string, EventRecord[]>>();

/** 每个地名发生过的事件，按时间先后。每个事件页都要用，按同一份事件数组缓存。 */
export function placeIndex(records: EventRecord[]): Map<string, EventRecord[]> {
  const cached = indexCache.get(records);
  if (cached) return cached;
  const index = new Map<string, EventRecord[]>();
  records.forEach((record) => {
    new Set(record.places).forEach((name) => index.set(name, [...(index.get(name) ?? []), record]));
  });
  indexCache.set(records, index);
  return index;
}

/** 有地点页的地名。 */
export const hasPlacePage = (index: Map<string, EventRecord[]>, name: string) => (index.get(name)?.length ?? 0) >= PLACE_PAGE_MIN_EVENTS;

/** 同地异名：坐标相距不到 km 公里的其他地名（如汴梁、开封、东京），近的在前。 */
export function sameArea(name: string, places: Record<string, Coord>, km = 12): string[] {
  const here = places[name];
  if (!here) return [];
  return Object.keys(places)
    .filter((other) => other !== name && distanceKm(here, places[other]) <= km)
    .sort((a, b) => distanceKm(here, places[a]) - distanceKm(here, places[b]) || a.localeCompare(b, 'zh'));
}

/** 附近有地点页的地名（不含同地异名）：按距离，最多 limit 个。 */
export function nearbyPlaces(name: string, places: Record<string, Coord>, index: Map<string, EventRecord[]>, km = 150, limit = 8) {
  const here = places[name];
  if (!here) return [];
  const same = new Set(sameArea(name, places));
  return Object.keys(places)
    .filter((other) => other !== name && !same.has(other) && hasPlacePage(index, other))
    .map((other) => ({ name: other, km: Math.round(distanceKm(here, places[other])) }))
    .filter((item) => item.km <= km)
    .sort((a, b) => a.km - b.km || a.name.localeCompare(b.name, 'zh'))
    .slice(0, limit);
}

/** 常在这里出现的人物：出现在这里的事件数，多的在前。 */
export function peopleAt(events: EventRecord[], limit = 12) {
  const counts = new Map<string, number>();
  events.forEach((event) => new Set(event.people.map(canonicalPerson)).forEach((person) => counts.set(person, (counts.get(person) ?? 0) + 1)));
  return [...counts]
    .map(([person, count]) => ({ name: person, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh'))
    .slice(0, limit);
}

/** 按朝代分组，保持时间顺序。 */
export function byDynasty(events: EventRecord[]): Array<[string, EventRecord[]]> {
  const groups = new Map<string, EventRecord[]>();
  events.forEach((event) => groups.set(event.dynasty, [...(groups.get(event.dynasty) ?? []), event]));
  return [...groups];
}

/**
 * 地点页列的事：这个地名和它的同地异名（如开封、汴京、汴梁、东京）名下的事合在一起，按时间排列。
 * recordedAs 记下每件事在史料里用的是哪个名字（和本页地名不同时页面上注明）。
 */
export function areaEvents(name: string, places: Record<string, Coord>, index: Map<string, EventRecord[]>) {
  const names = [name, ...sameArea(name, places)];
  const recordedAs = new Map<string, string>();
  const events: EventRecord[] = [];
  names.forEach((alias) => (index.get(alias) ?? []).forEach((event) => {
    if (recordedAs.has(event.id)) return;
    recordedAs.set(event.id, event.places.includes(name) ? name : alias);
    events.push(event);
  }));
  events.sort((a, b) => a.year - b.year || a.id.localeCompare(b.id, 'en', { numeric: true }));
  return { events, recordedAs };
}

export type NameEra = { name: string; first: number; last: number; dynasties: string[]; count: number };

/** 历代名称：同一个地方在史事里记作哪些名字，每个名字用在哪些年、哪些朝代，按最早出现的先后排。
    只依据本站收录的事件，不是完整的地名沿革。 */
export function nameHistory(events: EventRecord[], recordedAs: Map<string, string>): NameEra[] {
  const byName = new Map<string, NameEra>();
  events.forEach((event) => {
    const name = recordedAs.get(event.id);
    if (!name) return;
    const entry = byName.get(name) ?? { name, first: event.year, last: event.year, dynasties: [], count: 0 };
    entry.first = Math.min(entry.first, event.year);
    entry.last = Math.max(entry.last, event.year);
    if (!entry.dynasties.includes(event.dynasty)) entry.dynasties.push(event.dynasty);
    entry.count += 1;
    byName.set(name, entry);
  });
  return [...byName.values()].sort((a, b) => a.first - b.first || a.last - b.last);
}
