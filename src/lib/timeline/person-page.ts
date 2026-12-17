/** 人物页（/p/人名/）要用的数据：一生经历的事件、足迹、常一同出现的人物。都在构建时算好。 */
import { canonicalPerson } from './people';
import type { EventRecord } from './payload';

type Coord = { lon: number; lat: number };

/** 至少出现在几件事里才做人物页：只出现一次的人，人物页和那件事的页面没有区别。 */
export const PERSON_PAGE_MIN_EVENTS = 2;

export const personPagePath = (name: string) => `/p/${name}/`;

/** 按规范名（合并别名后）索引每个人参与的事件，按时间先后。 */
export function personIndex(records: EventRecord[]): Map<string, EventRecord[]> {
  const index = new Map<string, EventRecord[]>();
  records.forEach((record) => {
    new Set(record.people.map(canonicalPerson)).forEach((name) => {
      index.set(name, [...(index.get(name) ?? []), record]);
    });
  });
  return index;
}

/** 常一同出现的人物：和这个人出现在同一件事里的次数，多的在前。 */
export function companions(events: EventRecord[], name: string, limit = 10) {
  const counts = new Map<string, number>();
  events.forEach((event) => {
    new Set(event.people.map(canonicalPerson)).forEach((other) => {
      if (other !== name) counts.set(other, (counts.get(other) ?? 0) + 1);
    });
  });
  return [...counts]
    .map(([other, count]) => ({ name: other, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh'))
    .slice(0, limit);
}

/** 足迹：按时间把这个人经历的事件发生地串起来，相邻重复的地点只留一个。 */
export function footprints(events: EventRecord[], places: Record<string, Coord>): string[] {
  const route: string[] = [];
  events.forEach((event) => {
    event.places.filter((name) => places[name]).forEach((name) => {
      if (route[route.length - 1] !== name) route.push(name);
    });
  });
  return route;
}

/** 一生跨越的朝代，按出现先后，不重复。 */
export const dynastiesOf = (events: EventRecord[]) => [...new Set(events.map((event) => event.dynasty))];

export type GraphNode = { name: string; count: number; x: number; y: number; center: boolean };
export type GraphLink = { a: string; b: string; weight: number; spoke: boolean };

/**
 * 关系网：这个人居中，常同场的人物排成一圈（同场越多越靠前，从正上方顺时针排），
 * 中心到每人一条线（同场件数越多越粗）；圈上两人也曾同场的，再连一条淡线。
 * 坐标落在 width × height 的画布里，构建时算好，页面直接画。
 */
export function relationGraph(name: string, events: EventRecord[], index: Map<string, EventRecord[]>, limit = 10, width = 640, height = 380) {
  const ring = companions(events, name, limit);
  const cx = width / 2;
  const cy = height / 2;
  const rx = width / 2 - 70;
  const ry = height / 2 - 50;
  const nodes: GraphNode[] = [
    { name, count: events.length, x: cx, y: cy, center: true },
    ...ring.map((person, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(ring.length, 1);
      return { name: person.name, count: person.count, x: Math.round(cx + rx * Math.cos(angle)), y: Math.round(cy + ry * Math.sin(angle)), center: false };
    }),
  ];
  const links: GraphLink[] = ring.map((person) => ({ a: name, b: person.name, weight: person.count, spoke: true }));
  ring.forEach((left, i) => {
    const leftEvents = new Set((index.get(left.name) ?? []).map((event) => event.id));
    ring.slice(i + 1).forEach((right) => {
      const shared = (index.get(right.name) ?? []).filter((event) => leftEvents.has(event.id)).length;
      if (shared > 0) links.push({ a: left.name, b: right.name, weight: shared, spoke: false });
    });
  });
  return { nodes, links, width, height };
}
