/** 山河变迁专题：数据在 src/rivers/名称.json。这个文件带着全部数据，只在构建时和测试里用。 */
import type { RiverTopic } from './river-model';

export * from './river-model';

const files = import.meta.glob('../../rivers/*.json', { eager: true, import: 'default' }) as Record<string, RiverTopic>;
export const RIVER_TOPICS: RiverTopic[] = Object.values(files);
export const riverPagePath = (name: string) => `/r/${name}/`;
/** 这件事在哪个专题的第几步（从 1 数起）。 */
export function riverForEvent(title: string): { topic: RiverTopic; step: number } | undefined {
  for (const topic of RIVER_TOPICS) {
    const index = topic.stages.findIndex((stage) => stage.events.includes(title));
    if (index >= 0) return { topic, step: index + 1 };
  }
  return undefined;
}
