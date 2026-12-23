import { dynastyCatalog } from './catalog';

/** 每件事的链接标记：用「年份-标题」（如 755-安史之乱爆发），不用「年份-序号」——
    某一年插入新事件、调整顺序时序号会变，标题不会，已经分享出去的链接不会指错。 */
type Linkable = { id: string; year: number; title: string };

export const eventLinkKey = (event: { year: number; title: string }) => `${event.year}-${event.title}`;

/** 生成单独页面（/e/年份-标题/）的朝代：先在唐代试过，现已铺开到全部朝代。 */
export const EVENT_PAGE_DYNASTIES: readonly string[] = dynastyCatalog;
export const hasEventPage = (event: { dynasty: string }) => EVENT_PAGE_DYNASTIES.includes(event.dynasty);
/** 事件页的地址；还没有页面的事件返回 null。 */
export const eventPagePath = (event: { dynasty: string; year: number; title: string }) => (hasEventPage(event) ? `/e/${eventLinkKey(event)}/` : null);

/** 年份后来订正过的事件：标题只有一件对得上时，旧链接仍能找到。 */
function moved<T extends Linkable>(title: string, events: readonly T[]): T | undefined {
  const same = events.filter((event) => event.title === title);
  return same.length === 1 ? same[0] : undefined;
}

/** 按地址里的标记找事件：新格式「年份-标题」；也认旧格式「年份-序号」（即事件 id）。 */
export function findLinkedEvent<T extends Linkable>(key: string, events: readonly T[]): T | undefined {
  const match = key.match(/^(-?\d+)-(.+)$/);
  if (!match) return undefined;
  const year = Number(match[1]);
  const rest = match[2];
  return events.find((event) => event.year === year && event.title === rest)
    ?? (/^\d+$/.test(rest) ? events.find((event) => event.id === key) : undefined)
    ?? moved(rest, events);
}
