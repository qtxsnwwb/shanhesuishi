import { BATTLES, battlePagePath } from './battles';
/** 网站地图要列的全部页面：首页、目录、每个事件页、人物页、地点页、朝代页、专题页。 */
import { dynastyCatalog } from './catalog';
import { CAPITALS, capitalPath } from './cities';
import { eventPagePath } from './event-link';
import type { EventRecord } from './payload';
import { PERSON_PAGE_MIN_EVENTS, personIndex, personPagePath } from './person-page';
import { hasPlacePage, placeIndex, placePagePath } from './place-page';
import { LINEAGES, lineagePath } from './lineages';
import { RIVER_TOPICS, riverPagePath } from './rivers';
import { SYSTEM_TOPICS, systemPagePath } from './systems';
import { THEMES, themePagePath } from './themes';

export function sitePaths(records: EventRecord[]): string[] {
  const present = new Set(records.map((record) => record.dynasty));
  return [
    '/',
    '/catalog/',
    '/gallery/',
    '/compare/',
    '/quiz/',
    '/b/',
    '/military/',
    '/r/',
    ...RIVER_TOPICS.map((topic) => riverPagePath(topic.name)),
    '/z/',
    ...SYSTEM_TOPICS.map((topic) => systemPagePath(topic.name)),
    '/c/',
    ...CAPITALS.map((capital) => capitalPath(capital.name)),
    '/s/',
    ...LINEAGES.map((lineage) => lineagePath(lineage.name)),
    ...BATTLES.map((battle) => battlePagePath(battle.name)),
    ...dynastyCatalog.filter((dynasty) => present.has(dynasty)).map((dynasty) => `/d/${dynasty}/`),
    ...THEMES.map((theme) => themePagePath(theme.name)),
    ...[...personIndex(records)].filter(([, events]) => events.length >= PERSON_PAGE_MIN_EVENTS).map(([name]) => personPagePath(name)),
    ...(() => { const index = placeIndex(records); return [...index.keys()].filter((name) => hasPlacePage(index, name)).map(placePagePath); })(),
    ...records.map((record) => eventPagePath(record)).filter((path): path is string => Boolean(path)),
  ];
}

/** 把站内路径变成带域名的完整地址（sitemap 规定必须写完整地址），中文按网址规则编码。 */
export const absoluteUrl = (path: string, site: string) => new URL(encodeURI(path), site).href;
