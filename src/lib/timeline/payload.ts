import type { EventRoute } from './markdown';
import { dynastyCatalog, type DynastyName } from './catalog';
import { formatHistoricDate } from './date';
import { resolveLinks } from './links';
import type { ParsedMarkdownEvent } from './markdown';

/** 发给浏览器的卡片数据：碑片、地图、阅读卷标题栏要用的字段，按朝代分包、按需拉取。
    正文（背景、经过、影响）篇幅大，另放在每个朝代一份的正文包里，打开阅读卷或全文检索时才拉。 */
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
  source: string;
  /** 发生地点（地名），坐标在地图模块里查地名表。 */
  places: string[];
  route: EventRoute | null;
  /** 直接促成这件事的更早事件 id；没有时省略。 */
  causes?: string[];
  /** 由这件事直接促成的后来事件 id（由前因反推）；没有时省略。 */
  effects?: string[];
};

/** 一件事的正文：背景、经过、影响。 */
export type EventText = { background: string; narrative: string; impact: string };
/** 构建期的完整记录：卡片字段加正文。 */
export type EventRecord = EventPayload & EventText;

/** 去掉正文，只留卡片字段。 */
export const toCard = ({ background: _b, narrative: _n, impact: _i, ...card }: EventRecord): EventPayload => card;

/** 正文包：每个朝代按 50 年切成几份，内容是事件 id → [背景, 经过, 影响]。 */
export type EraTexts = Record<string, [string, string, string]>;
export const TEXT_SPAN = 50;
export const textBucket = (year: number) => Math.floor(year / TEXT_SPAN);
export const eraTextPath = (dynasty: DynastyName, year: number) =>
  `/data/era-${dynastyCatalog.indexOf(dynasty)}-text-${textBucket(year)}.json`;
/** 把一个朝代的记录按正文包分组：桶号 → 正文包。 */
export function toEraTexts(records: EventRecord[]): Map<number, EraTexts> {
  const buckets = new Map<number, EraTexts>();
  records.forEach((record) => {
    const bucket = textBucket(record.year);
    const texts = buckets.get(bucket) ?? {};
    texts[record.id] = [record.background, record.narrative, record.impact];
    buckets.set(bucket, texts);
  });
  return buckets;
}

/** 检索用的两份数据，打开检索框时拉取：
    - 全部事件的卡片（按时间顺序），标题、人物、朝代、类型的命中马上就能列出；
    - 全部事件的正文（背景与经过），id → 正文，到了以后再补上只在正文里提到的事件。 */
export const SEARCH_CARDS_PATH = '/data/search-cards.json';
export const SEARCH_BODY_PATH = '/data/search-body.json';
export type SearchBody = Record<string, string>;
export const toSearchBody = (records: EventRecord[]): SearchBody =>
  Object.fromEntries(records.map((record) => [record.id, `${record.background}\n${record.narrative}`]));
/** 卡片字段里可检索的部分。 */
export const searchableCardText = (event: EventPayload) =>
  `${event.title} ${event.dynasty} ${event.categories.join(',')} ${event.people.join(',')}`;

/** 每个朝代分两档数据：major 是朝代级就要显示的年份主事件（重要度一、二级），minor 是其余事件，年份级才拉取。 */
export type EraTier = 'major' | 'minor';
export const eraTiers: EraTier[] = ['major', 'minor'];

export const eraDataPath = (dynasty: DynastyName, tier: EraTier) => `/data/era-${dynastyCatalog.indexOf(dynasty)}-${tier}.json`;

export const isMajorEvent = (event: EventPayload) => event.order === 1 && event.importance <= 2;

export function splitEraTiers<T extends EventPayload>(events: T[]): Record<EraTier, T[]> {
  return {
    major: events.filter(isMajorEvent),
    minor: events.filter((event) => !isMajorEvent(event)),
  };
}

export function toEventPayloads(events: ParsedMarkdownEvent[]): EventRecord[] {
  const countByYear = new Map<number, number>();
  events.forEach((event) => countByYear.set(event.year, (countByYear.get(event.year) ?? 0) + 1));
  const idOf = (event: ParsedMarkdownEvent) => `${event.year}-${event.displayOrder}`;
  const links = resolveLinks(events.map((event) => ({ id: idOf(event), title: event.title, year: event.year, causes: event.causes })));
  return events.map((event) => ({
    id: idOf(event),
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
    ...(links.causes.get(idOf(event))?.length ? { causes: links.causes.get(idOf(event)) } : {}),
    ...(links.effects.get(idOf(event))?.length ? { effects: links.effects.get(idOf(event)) } : {}),
  }));
}

/** 首屏内嵌的事件：全景级就会出现的年份（主事件为一级）连同它的同年事件，其余按朝代按需拉取。 */
export function initialPayloads<T extends EventPayload>(payloads: T[]): T[] {
  const overviewYears = new Set(payloads.filter((event) => event.order === 1 && event.importance === 1).map((event) => event.year));
  return payloads.filter((event) => overviewYears.has(event.year));
}

export function payloadsByDynasty<T extends EventPayload>(payloads: T[]): Map<DynastyName, T[]> {
  const grouped = new Map<DynastyName, T[]>(dynastyCatalog.map((dynasty) => [dynasty, []]));
  payloads.forEach((event) => grouped.get(event.dynasty)?.push(event));
  return grouped;
}

/** 内嵌进 HTML 的 JSON 需要转义 `<`，防止事件文字里出现 `</script>` 提前结束脚本。 */
export const serializeForScript = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');
