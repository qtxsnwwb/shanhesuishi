import { loadEraEvents } from './eras';
import { toEventPayloads, type EventPayload } from './payload';
import type { ParsedMarkdownEvent } from './markdown';

const rawSources = import.meta.glob('../../eras/*.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
// loadEraEvents 按「../eras/朝代.md」查找，这里统一键名。
const eraSources = Object.fromEntries(
  Object.entries(rawSources).map(([path, source]) => [`../eras/${path.split('/').pop()}`, source]),
);

let cached: { events: ParsedMarkdownEvent[]; payloads: EventPayload[] } | undefined;

/** 构建期读取全部朝代文件；页面和按朝代分包的数据接口共用一份解析结果。 */
export function siteEvents() {
  if (!cached) {
    const events = loadEraEvents(eraSources);
    cached = { events, payloads: toEventPayloads(events) };
  }
  return cached;
}
