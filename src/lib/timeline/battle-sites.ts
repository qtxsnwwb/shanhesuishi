/** 战役用到的地方：战役页的「战场今地」表，地点页的「在这里打过的仗」。只在构建时用。 */
import sites from './battle-sites.json';
import { BATTLES, isWar, resolvePoint, type Battle } from './battles';
import { distanceKm } from './event-page';
import type { EventRecord } from './payload';
import { hasPlacePage, placePagePath, sameArea } from './place-page';

type Place = { lon: number; lat: number; modern: string };
/** 位置有多可靠：site 遗址或城址可考；near 只知道大致方位；sketch 史书没写位置，按战况摆的示意点。 */
export type SiteSure = 'site' | 'near' | 'sketch';
export const SURE_TEXT: Record<SiteSure, string> = { site: '位置可考', near: '大致方位', sketch: '示意' };
/** 逐个考证的结果：战役名 → 地名 → 可靠程度与依据。 */
export const BATTLE_SITES = sites as Record<string, Record<string, { sure: SiteSure; basis: string }>>;

/** 推演里出现过的地名，按出场先后，各记第一次出现在第几步（从 1 数起）。 */
export function battlePlaces(battle: Battle): Map<string, number> {
  const steps = new Map<string, number>();
  const note = (point: unknown, step: number) => { if (typeof point === 'string' && !steps.has(point)) steps.set(point, step); };
  battle.phases.forEach((phase, i) => {
    phase.moves.forEach((move) => move.path.forEach((point) => note(point, i + 1)));
    [...phase.units, ...phase.marks].forEach((item) => note(item.place, i + 1));
  });
  return steps;
}

/** 战役页的地名表：古地名、今地、依据；本站有地点页、而且确实是同一个地方的，给出链接。 */
export function battleSites(battle: Battle, places: Record<string, Place>, index: Map<string, EventRecord[]>) {
  return [...battlePlaces(battle)].flatMap(([name, step]) => {
    const own = battle.places[name];
    const place = own ?? places[name];
    if (!place || own?.label === 'none') return [];
    const same = places[name] && distanceKm(place, places[name]) <= 25 && hasPlacePage(index, name);
    return [{ name, step, modern: place.modern, href: same ? placePagePath(name) : null, ...(BATTLE_SITES[battle.name]?.[name] ?? { sure: null, basis: '' }) }];
  });
}

/** 在这个地方（含同地异名，相距 12 公里以内）打过、守过的仗；只是行军路过的不算。step 是推演的第几步。 */
export function battlesAtPlace(name: string, places: Record<string, Place>): Array<{ battle: Battle; step: number; war: boolean }> {
  const here = places[name];
  if (!here) return [];
  const names = new Set([name, ...sameArea(name, places)]);
  return BATTLES.flatMap((battle) => {
    const step = battle.phases.findIndex((phase) => [...phase.units, ...phase.marks].some(({ place }) => {
      const point = resolvePoint(place, battle, places);
      if (!point || battle.places[place]?.label === 'none') return false;
      const km = distanceKm(here, point);
      return km <= 4 || (names.has(place) && km <= 25);
    })) + 1;
    return step > 0 ? [{ battle, step, war: isWar(battle) }] : [];
  });
}
