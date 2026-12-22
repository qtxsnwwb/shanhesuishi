/** 山河变迁专题：数据在 src/rivers/名称.json。这个文件带着全部数据，只在构建时和测试里用。 */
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
/** 目录里的缩略线图：总图的各条线，画进 width×height 的框。 */
export function riverTile(topic: RiverTopic, width: number, height: number): Array<{ color: string; points: string }> {
  const lines = overlayOf(topic).flatMap((item) => [
    ...item.courses.map((id) => ({ color: item.color, points: topic.courses[id].points })),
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
