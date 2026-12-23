/** 山河变迁专题：数据在 src/rivers/名称.json。这个文件带着全部数据，只在构建时和测试里用。 */
import { distanceKm } from './event-page';
import battleLinks from './river-battles.json';
import { overlayOf, type RiverTopic } from './river-model';

export * from './river-model';

const files = import.meta.glob('../../rivers/*.json', { eager: true, import: 'default' }) as Record<string, RiverTopic>;
export const RIVER_TOPICS: RiverTopic[] = Object.values(files).sort((a, b) => a.order - b.order);
export const riverPagePath = (name: string) => `/r/${name}/`;
/** 这件事在哪些专题的第几步（从 1 数起）；一件事可以同时在黄河和运河两边。 */
export const riversForEvent = (title: string): Array<{ topic: RiverTopic; step: number }> => RIVER_TOPICS.flatMap((topic) => {
  const index = topic.stages.findIndex((stage) => stage.events.includes(title));
  return index >= 0 ? [{ topic, step: index + 1 }] : [];
});
/** 每个专题的第几步（从 1 数起）和哪些战役讲的是同一件事；人工挑过，只是京城出现在图上的不算。 */
const BATTLES_BY_STEP = battleLinks as Record<string, Record<string, string[]>>;
export const battlesOfStage = (topic: RiverTopic, step: number): string[] => BATTLES_BY_STEP[topic.name]?.[step] ?? [];
/** 这场战役能在哪些专题的第几步看到当时的河道、道路、城墙。 */
export const riversForBattle = (battle: string): Array<{ topic: RiverTopic; step: number }> => RIVER_TOPICS.flatMap((topic) => {
  const step = topic.stages.findIndex((_, i) => battlesOfStage(topic, i + 1).includes(battle)) + 1;
  return step > 0 ? [{ topic, step }] : [];
});
/** 哪些专题的图上画了这个地方（城市自己的城址专题另有入口，不算）：按坐标认，免得同名异地。 */
export const riversAtPlace = (here: { lon: number; lat: number }, km = 8): Array<{ topic: RiverTopic; step: number }> => RIVER_TOPICS.filter((topic) => topic.kind !== 'city' && topic.kind !== 'people').flatMap((topic) => {
  const step = topic.stages.findIndex((stage) => [...stage.places, ...stage.marks.filter((mark) => mark.kind === 'pass')].some((point) => distanceKm(here, point) <= km)) + 1;
  return step > 0 ? [{ topic, step }] : [];
});
/** 这个地名属于哪座城的「一地千年」专题。 */
export const cityForPlace = (name: string) => RIVER_TOPICS.find((topic) => topic.kind === 'city' && topic.placeNames?.includes(name));
/** 「同一把尺子」：各都城的城墙按同一比例画，area 是按描出的轮廓算的平方公里，大的在前。 */
export function capitalOutlines() {
  return RIVER_TOPICS.filter((topic) => topic.kind === 'city').flatMap((topic) => Object.values(topic.courses).filter((course) => course.capital).map((course) => {
    const lon = course.points.reduce((sum, [x]) => sum + x, 0) / course.points.length;
    const lat = course.points.reduce((sum, [, y]) => sum + y, 0) / course.points.length;
    const local = course.points.map(([x, y]) => [(x - lon) * 111.32 * Math.cos((lat * Math.PI) / 180), (y - lat) * 110.95]);
    const area = Math.abs(local.reduce((sum, [x, y], i) => { const [nx, ny] = local[(i + 1) % local.length]; return sum + x * ny - nx * y; }, 0)) / 2;
    const xs = local.map(([x]) => x);
    const ys = local.map(([, y]) => y);
    const midX = (Math.min(...xs) + Math.max(...xs)) / 2;
    const midY = (Math.min(...ys) + Math.max(...ys)) / 2;
    return { ...course.capital!, topic: topic.name, color: course.color, area, points: local.map(([x, y]) => `${(x - midX).toFixed(2)},${(midY - y).toFixed(2)}`).join(' ') };
  })).sort((a, b) => b.area - a.area);
}
/** 目录里的缩略线图：总图的各条线，画进 width×height 的框。 */
export function riverTile(topic: RiverTopic, width: number, height: number): Array<{ color: string; points: string }> {
  const closed = topic.kind === 'city';
  const lines = overlayOf(topic).flatMap((item) => [
    ...item.courses.map((id) => ({ color: item.color, points: closed ? [...topic.courses[id].points, topic.courses[id].points[0]] : topic.courses[id].points })),
    ...(item.waters ?? []).map((id) => ({ color: item.color, points: [...topic.waters[id].points, topic.waters[id].points[0]] })),
  ]);
  const all = lines.flatMap((line) => line.points);
  const west = Math.min(...all.map(([lon]) => lon));
  const east = Math.max(...all.map(([lon]) => lon));
  const south = Math.min(...all.map(([, lat]) => lat));
  const north = Math.max(...all.map(([, lat]) => lat));
  const squeeze = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const scale = Math.min((width - 8) / ((east - west) * squeeze), (height - 8) / (north - south));
  const left = (width - (east - west) * squeeze * scale) / 2;
  const top = (height - (north - south) * scale) / 2;
  return lines.map(({ color, points }) => ({ color, points: points.map(([lon, lat]) => `${(left + (lon - west) * squeeze * scale).toFixed(1)},${(top + (north - lat) * scale).toFixed(1)}`).join(' ') }));
}
