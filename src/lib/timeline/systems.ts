/** 制度图解专题：带着全部数据，只在构建时和测试里用。 */
import type { SystemTopic } from './system-model';

export * from './system-model';

const files = import.meta.glob('../../systems/*.json', { eager: true, import: 'default' }) as Record<string, SystemTopic>;
export const SYSTEM_TOPICS: SystemTopic[] = Object.values(files).sort((a, b) => a.order - b.order);
export const systemPagePath = (name: string) => `/z/${name}/`;
/** 这件事在哪些制度图解的第几期（从 1 数起）。 */
export const systemsForEvent = (title: string): Array<{ topic: SystemTopic; step: number }> => SYSTEM_TOPICS.flatMap((topic) => {
  const step = topic.stages.findIndex((stage) => stage.events.includes(title)) + 1;
  return step > 0 ? [{ topic, step }] : [];
});
/** 检索用：图里出现的机构、考试、税目、军队名，对应到第几期（同名取最早一期）。 */
export type SystemIndex = Array<{ name: string; href: string; kind?: '制度' | '世系' | '都城' | '皇家园林'; /** 只搜到名字时跳到第几步；不写就到开头。 */ start?: number; words: Record<string, [step: number, stage: string]> }>;
export const systemIndex = (): SystemIndex => SYSTEM_TOPICS.map((topic) => {
  const words: Record<string, [number, string]> = {};
  topic.stages.forEach((stage, i) => {
    const { figure } = stage;
    const names = figure.type === 'org' ? [figure.top, ...figure.branches, ...figure.branches.flatMap((branch) => branch.children)].map((item) => item.name)
      : figure.type === 'flow' ? figure.lanes.flatMap((lane) => [lane.name, ...lane.steps.map((step) => step.name)])
        : figure.type === 'ledger' ? figure.items.map((item) => item.name)
          : figure.type === 'money' ? figure.coins.map((coin) => coin.name)
          : [...figure.sources, ...figure.units, ...figure.command].map((item) => item.name);
    // 「尚书、中书、门下」这样并写的拆开，括号里的不要。
    names.flatMap((name) => name.replace(/（.*?）/g, '').split(/[、与和·]/)).filter((name) => name.length >= 2 && name !== '皇帝').forEach((name) => { words[name] ??= [i + 1, stage.title]; });
  });
  return { name: topic.name, href: systemPagePath(topic.name), words };
});
export const systemForTheme = (theme: string) => SYSTEM_TOPICS.filter((topic) => topic.theme === theme);
