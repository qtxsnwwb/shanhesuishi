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
