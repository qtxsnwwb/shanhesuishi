import type { EventRoute } from './markdown';
import { dynastyCatalog, type DynastyName } from './catalog';
import { formatHistoricDate } from './date';
import type { ParsedMarkdownEvent } from './markdown';

/** 发给浏览器的事件数据：卡片和详情抽屉需要的字段都在这里，按朝代分包、按需拉取。 */
export type EventPayload = {
  id: string;
  year: number;
  dynasty: DynastyName;
  order: number;
  count: number;
  importance: number;
  dateLabel: string;
  title: string;
  categories: string[];
  people: string[];
  background: string;
  narrative: string;
  impact: string;
  source: string;
  /** 发生地点（地名），坐标在地图模块里查地名表。 */
  places: string[];
  route: EventRoute | null;
};

/** 每个朝代分两档数据：major 是朝代级就要显示的年份主事件（重要度一、二级），minor 是其余事件，年份级才拉取。 */
export type EraTier = 'major' | 'minor';
export const eraTiers: EraTier[] = ['major', 'minor'];

export const eraDataPath = (dynasty: DynastyName, tier: EraTier) => `/data/era-${dynastyCatalog.indexOf(dynasty)}-${tier}.json`;

export const isMajorEvent = (event: EventPayload) => event.order === 1 && event.importance <= 2;

export function splitEraTiers(events: EventPayload[]): Record<EraTier, EventPayload[]> {
  return {
    major: events.filter(isMajorEvent),
    minor: events.filter((event) => !isMajorEvent(event)),
  };
}

export function toEventPayloads(events: ParsedMarkdownEvent[]): EventPayload[] {
  const countByYear = new Map<number, number>();
  events.forEach((event) => countByYear.set(event.year, (countByYear.get(event.year) ?? 0) + 1));
  return events.map((event) => ({
    id: `${event.year}-${event.displayOrder}`,
    year: event.year,
    dynasty: event.dynasty as DynastyName,
    order: event.displayOrder,
    count: countByYear.get(event.year) ?? 1,
    importance: event.importance,
    dateLabel: formatHistoricDate(event.date),
    title: event.title,
    categories: event.categories,
    people: event.people,
    background: event.background,
    narrative: event.narrative,
    impact: event.impact,
    source: event.source,
    places: event.places,
    route: event.route,
  }));
}

/** 首屏内嵌的事件：全景级就会出现的年份（主事件为一级）连同它的同年事件，其余按朝代按需拉取。 */
export function initialPayloads(payloads: EventPayload[]): EventPayload[] {
  const overviewYears = new Set(payloads.filter((event) => event.order === 1 && event.importance === 1).map((event) => event.year));
  return payloads.filter((event) => overviewYears.has(event.year));
}

export function payloadsByDynasty(payloads: EventPayload[]): Map<DynastyName, EventPayload[]> {
  const grouped = new Map<DynastyName, EventPayload[]>(dynastyCatalog.map((dynasty) => [dynasty, []]));
  payloads.forEach((event) => grouped.get(event.dynasty)?.push(event));
  return grouped;
}

/** 内嵌进 HTML 的 JSON 需要转义 `<`，防止事件文字里出现 `</script>` 提前结束脚本。 */
export const serializeForScript = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');
