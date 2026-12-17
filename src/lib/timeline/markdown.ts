import type { HistoricDate } from './types';
import type { Importance } from './zoom';

export type ParsedMarkdownEvent = {
  title: string;
  year: number;
  date: HistoricDate;
  dynasty: string;
  categories: string[];
  people: string[];
  importance: Importance;
  /** 史料出处，例如「《资治通鉴》卷七」；未写时为空字符串。 */
  source: string;
  /** 发生地点（当时的通行地名），坐标由地名表查得；未写时为空数组。 */
  places: string[];
  /** 行军、出使、逃亡、航海、迁徙的路线：按顺序的地名；没有路线时为 null。 */
  route: EventRoute | null;
  /** 直接促成这件事的更早事件：照写事件标题，多条用「；」分隔（标题里可能有顿号），重名的标题后加「（年份）」；未写时为空数组。 */
  causes: string[];
  displayOrder: number;
  background: string;
  narrative: string;
  impact: string;
};

function parseHeadingDate(heading: string): HistoricDate {
  const year = Number(heading.match(/\d+/)?.[0]);
  const era = heading.includes('公元前') ? 'bce' : 'ce';
  const month = Number(heading.match(/(\d+)\s*月/)?.[1]);
  const day = Number(heading.match(/(\d+)\s*日/)?.[1]);
  const precision = Number.isInteger(day) ? 'day' : Number.isInteger(month) ? 'month' : 'year';

  if (!Number.isInteger(year) || year === 0) throw new Error(`无法识别年份：${heading}`);
  return {
    era,
    year,
    ...(Number.isInteger(month) ? { month } : {}),
    ...(Number.isInteger(day) ? { day } : {}),
    precision,
    approximate: heading.includes('约'),
  };
}

function section(block: string, heading: string): string {
  const match = block.match(new RegExp(`#### ${heading}\\s*\\n([\\s\\S]*?)(?=\\n#### |$)`));
  if (!match?.[1]?.trim()) throw new Error(`事件缺少“${heading}”章节`);
  return match[1].trim();
}

function parseImportance(title: string, content: string): Importance {
  const raw = content.match(/- 重要度：(.*)/)?.[1]?.trim();
  if (raw === undefined) return 3;
  if (raw === '1' || raw === '2' || raw === '3') return Number(raw) as Importance;
  throw new Error(`事件“${title}”的重要度只能是 1、2 或 3`);
}

export function parseEraDocument(dynasty: string, source: string): ParsedMarkdownEvent[] {
  const yearBlocks = source.split(/^## /m).slice(1);
  // 同一年可以有两个标题（如「约公元前 500 年」与「公元前 500 年」）：序号接着数，事件编号（年份-序号）才不会重复。
  const countByYear = new Map<number, number>();
  return yearBlocks.flatMap((yearBlock) => {
    const [yearHeading, ...rest] = yearBlock.split('\n');
    const date = parseHeadingDate(yearHeading);
    const year = date.era === 'bce' ? -date.year : date.year;
    const offset = countByYear.get(year) ?? 0;
    const yearEvents = rest.join('\n').split(/^### /m).slice(1).map((eventBlock, index) => {
      const [title, ...body] = eventBlock.split('\n');
      const content = body.join('\n');
      const categories = content.match(/- 类型：(.+)/)?.[1]?.split('、').map((item) => item.trim()).filter(Boolean) ?? [];
      if (categories.length === 0) throw new Error(`事件“${title}”缺少类型`);
      return {
        title: title.trim(), year, date, dynasty, categories,
        people: content.match(/- 人物：(.+)/)?.[1]?.split('、').map((item) => item.trim())
          .filter((item) => item && item !== '无' && item !== '[]') ?? [],
        importance: parseImportance(title.trim(), content),
        source: content.match(/- 出处：(.+)/)?.[1]?.trim() ?? '',
        places: content.match(/- 地点：(.+)/)?.[1]?.split('、').map((item) => item.trim()).filter(Boolean) ?? [],
        route: parseRoute(content.match(/- 路线：(.+)/)?.[1]),
        causes: content.match(/- 前因：(.+)/)?.[1]?.split('；').map((item) => item.trim()).filter(Boolean) ?? [],
        displayOrder: offset + index + 1,
        background: section(content, '背景'),
        narrative: section(content, '事件经过'),
        impact: section(content, '历史影响'),
      };
    });
    const [first, ...others] = yearEvents;
    if (first && others.some((event) => event.importance < first.importance)) {
      throw new Error(`${yearHeading.trim()}的第一件事件“${first.title}”必须是该年重要度最高的事件`);
    }
    countByYear.set(year, offset + yearEvents.length);
    return yearEvents;
  });
}

export type RouteKind = 'march' | 'mission' | 'flight' | 'voyage' | 'move';
export type EventRoute = { kind: RouteKind; stops: string[] };
const ROUTE_KINDS: Record<string, RouteKind> = { 行军: 'march', 出使: 'mission', 逃亡: 'flight', 航海: 'voyage', 迁徙: 'move' };

/** 解析「- 路线：长安→马嵬驿→成都（逃亡）」：至少两站，括号里是路线类型（行军、出使、逃亡、航海、迁徙）。 */
export function parseRoute(text: string | undefined): EventRoute | null {
  const match = text?.trim().match(/^(.+?)（(.+?)）$/);
  if (!match) return null;
  const stops = match[1].split('→').map((item) => item.trim()).filter(Boolean);
  const kind = ROUTE_KINDS[match[2]];
  return stops.length >= 2 && kind ? { kind, stops } : null;
}
