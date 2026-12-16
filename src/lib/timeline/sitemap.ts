/** 网站地图要列的全部页面：首页、目录、每个事件页、人物页、朝代页、专题页。 */
import { dynastyCatalog } from './catalog';
import { eventPagePath } from './event-link';
import type { EventRecord } from './payload';
import { PERSON_PAGE_MIN_EVENTS, personIndex, personPagePath } from './person-page';
import { THEMES, themePagePath } from './themes';

export function sitePaths(records: EventRecord[]): string[] {
  const present = new Set(records.map((record) => record.dynasty));
  return [
    '/',
    '/catalog/',
    ...dynastyCatalog.filter((dynasty) => present.has(dynasty)).map((dynasty) => `/d/${dynasty}/`),
    ...THEMES.map((theme) => themePagePath(theme.name)),
    ...[...personIndex(records)].filter(([, events]) => events.length >= PERSON_PAGE_MIN_EVENTS).map(([name]) => personPagePath(name)),
    ...records.map((record) => eventPagePath(record)).filter((path): path is string => Boolean(path)),
  ];
}

/** 把站内路径变成带域名的完整地址（sitemap 规定必须写完整地址），中文按网址规则编码。 */
export const absoluteUrl = (path: string, site: string) => new URL(encodeURI(path), site).href;
