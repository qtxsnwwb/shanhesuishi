/** 军事总页（/military/）用的数据：军事类事件、名将、兵制与兵书。 */
import { canonicalPerson } from './people';
import { sealKind } from './portrait';

type Record_ = { id: string; year: number; title: string; categories: string[]; people: string[]; importance: number; dynasty: string };

/** 兵制与兵书：历代军事制度和军事思想的转折（按标题认站内事件）。 */
export const MILITARY_SYSTEMS = [
  '商鞅变法开始', '赵武灵王胡服骑射', '西域设亭屯田', '赵充国平羌屯田', '谢玄组建北府兵', '张说募兵充宿卫',
  '设十节度经略使', '杯酒释兵权', '曾公亮等编成《武经总要》', '设总督命张经专剿倭寇', '设北洋海军提督',
];

export const militaryEvents = <T extends Record_>(records: readonly T[]) => records.filter((record) => record.categories.includes('军事'));

/** 历代名将：在军事类事件里出现最多的人物（不含帝王、后妃），至少三件。 */
export function generals<T extends Record_>(records: readonly T[], limit = 40) {
  const tally = new Map<string, { name: string; count: number; first: number; last: number }>();
  militaryEvents(records).forEach((record) => {
    new Set(record.people.map(canonicalPerson)).forEach((name) => {
      const entry = tally.get(name) ?? { name, count: 0, first: record.year, last: record.year };
      entry.count += 1;
      entry.first = Math.min(entry.first, record.year);
      entry.last = Math.max(entry.last, record.year);
      tally.set(name, entry);
    });
  });
  return [...tally.values()]
    .filter((entry) => entry.count >= 3 && !['ruler', 'consort'].includes(sealKind(entry.name, entry.first)))
    .sort((a, b) => b.count - a.count || a.first - b.first)
    .slice(0, limit)
    .sort((a, b) => a.first - b.first);
}
