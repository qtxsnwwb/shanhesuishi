import type { HistoricDate } from './types';

export type ParsedMarkdownEvent = {
  title: string;
  year: number;
  date: HistoricDate;
  dynasty: string;
  categories: string[];
  people: string[];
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

export function parseEraDocument(dynasty: string, source: string): ParsedMarkdownEvent[] {
  const yearBlocks = source.split(/^## /m).slice(1);
  return yearBlocks.flatMap((yearBlock) => {
    const [yearHeading, ...rest] = yearBlock.split('\n');
    const date = parseHeadingDate(yearHeading);
    const year = date.era === 'bce' ? -date.year : date.year;
    return rest.join('\n').split(/^### /m).slice(1).map((eventBlock, index) => {
      const [title, ...body] = eventBlock.split('\n');
      const content = body.join('\n');
      const categories = content.match(/- 类型：(.+)/)?.[1]?.split('、').map((item) => item.trim()).filter(Boolean) ?? [];
      if (categories.length === 0) throw new Error(`事件“${title}”缺少类型`);
      return {
        title: title.trim(), year, date, dynasty, categories,
        people: content.match(/- 人物：(.+)/)?.[1]?.split('、').map((item) => item.trim()).filter(Boolean) ?? [],
        displayOrder: index + 1,
        background: section(content, '背景'),
        narrative: section(content, '事件经过'),
        impact: section(content, '历史影响'),
      };
    });
  });
}
