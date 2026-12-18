/** 事件页（/e/年份-标题/）要用的关联：因果链、同一时期、人物、此地往事、前后两件。都在构建时算好写进页面。 */
import { canonicalPerson, otherNamesOf } from './people';
import type { EventRecord } from './payload';

type Coord = { lon: number; lat: number };

export { EVENT_PAGE_DYNASTIES } from './event-link';

/** 摘要：经过一节的开头一两句，用在页面导语和分享预览里，不超过 limit 个字。 */
export function summaryOf(record: Pick<EventRecord, 'narrative' | 'background'>, limit = 90): string {
  const raw = record.narrative || record.background;
  // 译文（英日韩）：按句号、问号、感叹号断句，保留词间空格；导语长度按各语言的阅读量放宽。
  if (!/\p{Script=Han}{8}/u.test(raw.slice(0, 80)) || /[\u3040-\u30ff\uac00-\ud7af]/.test(raw.slice(0, 200))) {
    const text = raw.replace(/\s+/g, ' ').trim();
    const room = /[\uac00-\ud7af]/.test(text) ? limit * 1.6 : /[\u3040-\u30ff]/.test(text) ? limit * 1.4 : limit * 2.6;
    const sentences = text.match(/[^.!?。！？]+[.!?。！？]+["”」』)]?\s*/g) ?? [text];
    let out = '';
    for (const sentence of sentences) {
      if ((out + sentence).length > room) break;
      out += sentence;
    }
    return (out || `${text.slice(0, room - 1)}…`).trim();
  }
  // 去掉「据《资治通鉴》记载，」这类开头：放在正文里交代来源合适，做导语就显得绕。
  const text = raw.replace(/\s+/g, '').replace(/^(据|按|根据)《[^》]+》(记载|所载|载)?[，,]/, '');
  const sentences = text.match(/[^。！？]+[。！？]?/g) ?? [text];
  let out = '';
  for (const sentence of sentences) {
    if ((out + sentence).length > limit) break;
    out += sentence;
  }
  return out || `${text.slice(0, limit - 1)}…`;
}

/** 因果链：从这件事往前（causes）或往后（effects）逐层展开，最多 depth 层，同一件事只出现一次。 */
export function causalLayers(byId: Map<string, EventRecord>, start: EventRecord, direction: 'causes' | 'effects', depth = 2): EventRecord[][] {
  const seen = new Set([start.id]);
  const layers: EventRecord[][] = [];
  let frontier = [start];
  for (let level = 0; level < depth; level += 1) {
    const next = frontier
      .flatMap((event) => event[direction] ?? [])
      .filter((id) => !seen.has(id) && seen.add(id))
      .map((id) => byId.get(id))
      .filter((event): event is EventRecord => Boolean(event))
      .sort((a, b) => a.year - b.year);
    if (next.length === 0) break;
    layers.push(next);
    frontier = next;
  }
  return layers;
}

/** 同一时期：前后 span 年的其他事件，按第一类型分行，行按事件多少排。 */
export function sameEra(records: EventRecord[], event: EventRecord, span = 10) {
  const from = event.year - span;
  const to = event.year + span;
  const rows = new Map<string, EventRecord[]>();
  records
    .filter((item) => item.year >= from && item.year <= to && item.id !== event.id)
    .forEach((item) => {
      const category = item.categories[0] ?? '其他';
      rows.set(category, [...(rows.get(category) ?? []), item]);
    });
  return {
    from,
    to,
    rows: [...rows].map(([category, events]) => ({ category, events })).sort((a, b) => b.events.length - a.events.length),
  };
}

/** 人物：这件事里的每个人（按别名合并）一生经历的事件，标出这件事在其中的位置。 */
export function personTracks(records: EventRecord[], event: EventRecord) {
  const names = [...new Set(event.people.map(canonicalPerson))];
  return names.map((name) => {
    const events = records.filter((item) => item.people.some((person) => canonicalPerson(person) === name));
    return { name, others: otherNamesOf(name), events, index: events.findIndex((item) => item.id === event.id) };
  });
}

/** 两点间的大圆距离（公里）。 */
export function distanceKm(a: Coord, b: Coord): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** 此地往事：古今地名不同（范阳、幽州、蓟、燕京、北京），按坐标把 radius 公里内的地点算作同一处，
    找出历代发生在这一带的事；每个朝代取最重要的一件，按时间排。 */
export function placeHistory(records: EventRecord[], event: EventRecord, places: Record<string, Coord>, radius = 50) {
  const anchors = event.places.map((name) => places[name]).filter((coord): coord is Coord => Boolean(coord));
  if (anchors.length === 0) return null;
  const near = (name: string) => {
    const coord = places[name];
    return Boolean(coord) && anchors.some((anchor) => distanceKm(anchor, coord) <= radius);
  };
  const names = Object.keys(places).filter(near).sort();
  const matches = records.filter((item) => item.id !== event.id && item.places.some(near));
  const byDynasty = new Map<string, EventRecord>();
  matches.forEach((item) => {
    const best = byDynasty.get(item.dynasty);
    if (!best || item.importance < best.importance) byDynasty.set(item.dynasty, item);
  });
  return { names, total: matches.length, picks: [...byDynasty.values(), event].sort((a, b) => a.year - b.year) };
}

/** 按时间顺序的上一件、下一件。 */
export function neighbors(records: EventRecord[], event: EventRecord) {
  const index = records.findIndex((item) => item.id === event.id);
  return { prev: index > 0 ? records[index - 1] : null, next: index >= 0 && index < records.length - 1 ? records[index + 1] : null };
}
