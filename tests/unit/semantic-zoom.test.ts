import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

import { buildAxis } from '../../src/lib/timeline/axis';
import { buildDynastySegments, dynastyCatalog } from '../../src/lib/timeline/catalog';
import { resolveCollisions } from '../../src/lib/timeline/collision';
import { parseEraDocument } from '../../src/lib/timeline/markdown';
import { isVisibleAtLevel, labelStepFor, levelForStep, LEVEL_FIRST_STEP, MAX_STEP } from '../../src/lib/timeline/zoom';

const eventBlock = (title: string, importance?: string) => `### ${title}

- 类型：政治
${importance === undefined ? '' : `- 重要度：${importance}\n`}
#### 背景

背景。

#### 事件经过

经过。

#### 历史影响

影响。
`;

describe('重要度', () => {
  test('读取重要度，未写时按三级处理', () => {
    const events = parseEraDocument('唐', `## 公元 618 年\n\n${eventBlock('甲', '1')}\n## 公元 626 年\n\n${eventBlock('乙')}`);
    expect(events.map((event) => event.importance)).toEqual([1, 3]);
  });

  test('人物写「无」时视为没有人物', () => {
    const block = eventBlock('甲', '3').replace('- 类型：政治', '- 类型：政治\n- 人物：无');
    expect(parseEraDocument('战国', `## 公元前 401 年\n\n${block}`)[0].people).toEqual([]);
  });

  test('读取出处，未写时为空', () => {
    const withSource = eventBlock('甲', '2').replace('- 重要度：2', '- 重要度：2\n- 出处：《资治通鉴》卷七');
    const events = parseEraDocument('秦', `## 公元前 213 年\n\n${withSource}\n## 公元前 212 年\n\n${eventBlock('乙')}`);
    expect(events.map((event) => event.source)).toEqual(['《资治通鉴》卷七', '']);
  });

  test('拒绝 1、2、3 以外的重要度', () => {
    expect(() => parseEraDocument('唐', `## 公元 618 年\n\n${eventBlock('甲', '4')}`)).toThrow('重要度只能是 1、2 或 3');
  });

  test('同一年的第一件事件必须重要度最高', () => {
    const source = `## 公元 755 年\n\n${eventBlock('甲', '3')}\n${eventBlock('乙', '1')}`;
    expect(() => parseEraDocument('唐', source)).toThrow('必须是该年重要度最高的事件');
  });
});

describe('缩放层级', () => {
  test('16 档分为全景、朝代、年份三级', () => {
    expect([0, 4, 5, 10, 11, MAX_STEP].map(levelForStep)).toEqual(['overview', 'overview', 'dynasty', 'dynasty', 'year', 'year']);
    expect(LEVEL_FIRST_STEP).toEqual({ overview: 0, dynasty: 5, year: 11 });
  });

  test('重要度越高越早出现', () => {
    expect(isVisibleAtLevel(1, 'overview')).toBe(true);
    expect(isVisibleAtLevel(2, 'overview')).toBe(false);
    expect(isVisibleAtLevel(2, 'dynasty')).toBe(true);
    expect(isVisibleAtLevel(3, 'dynasty')).toBe(false);
    expect(isVisibleAtLevel(3, 'year')).toBe(true);
  });

  test('刻度标签间隔随每年像素变细', () => {
    expect(labelStepFor(0.05)).toBe(1000);
    expect(labelStepFor(0.4)).toBe(100);
    expect(labelStepFor(3)).toBe(10);
    expect(labelStepFor(120)).toBe(1);
  });
});

describe('时间轴', () => {
  const segments = [
    { name: '远古', start: -10000, end: -2000, compression: 20 },
    { name: '甲', start: -2000, end: 0, compression: 1 },
    { name: '乙', start: 0, end: 10, compression: 1 },
  ];

  test('史前按压缩倍数绘制，短朝代取保底高度', () => {
    const axis = buildAxis({ segments, annualPixels: 1, minSegmentHeight: 60, baseTop: 100 });
    expect(axis.yOf(-10000)).toBe(100);
    expect(axis.yOf(-2000)).toBe(500);
    expect(axis.yOf(0)).toBe(2500);
    expect(axis.yOf(5)).toBe(2530);
    expect(axis.bottom).toBe(2560);
  });

  test('展开的额外高度只加在该年之后', () => {
    const axis = buildAxis({ segments, annualPixels: 1, minSegmentHeight: 60, baseTop: 100, expansions: new Map([[-1000, 240]]) });
    expect(axis.yOf(-1000)).toBe(1500);
    expect(axis.yOf(-999)).toBe(1741);
    expect(axis.yOf(0)).toBe(2740);
  });
});

describe('卡片避让', () => {
  const card = (id: string, center: number, importance: number, year: number) => ({ id, center, height: 40, importance, year, order: 1 });

  test('重叠时留下重要度高的一张，其余收进「+N」', () => {
    const result = resolveCollisions([card('756', 102, 2, 756), card('755', 100, 1, 755), card('800', 400, 2, 800)]);
    expect(result.folded).toEqual(new Set(['756']));
    expect(result.kept.get('755')).toEqual(['756']);
    expect(result.kept.get('800')).toEqual([]);
  });

  test('只比较相邻卡片的结果与逐一比较一致', () => {
    const bruteForce = (items: ReturnType<typeof card>[], gap = 8) => {
      const kept = new Map<string, string[]>();
      const keptItems: ReturnType<typeof card>[] = [];
      for (const item of [...items].sort((left, right) => left.importance - right.importance || left.year - right.year)) {
        const conflicts = keptItems.filter((other) => Math.abs(other.center - item.center) < (other.height + item.height) / 2 + gap);
        if (conflicts.length === 0) {
          keptItems.push(item);
          kept.set(item.id, []);
        } else {
          const nearest = conflicts.reduce((best, other) => (Math.abs(other.center - item.center) < Math.abs(best.center - item.center) ? other : best));
          kept.get(nearest.id)?.push(item.id);
        }
      }
      return kept;
    };
    let seed = 7;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let round = 0; round < 300; round += 1) {
      const items = Array.from({ length: 40 }, (_, index) => ({
        ...card(String(index), Math.round(random() * 2000), 1 + Math.floor(random() * 3), index),
        height: 20 + Math.round(random() * 80),
      }));
      expect(resolveCollisions(items).kept).toEqual(bruteForce(items));
    }
  });

  test('重要度相同时留下更早的一件', () => {
    const result = resolveCollisions([card('b', 100, 1, 20), card('a', 120, 1, 10)]);
    expect(result.kept.get('a')).toEqual(['b']);
  });
});

describe('内容', () => {
  test('每件事件都落在所属朝代的年份区间内', () => {
    const segments = buildDynastySegments(new Date().getFullYear());
    for (const dynasty of dynastyCatalog) {
      const segment = segments.find((item) => item.name === dynasty)!;
      const source = readFileSync(resolve('src', 'eras', `${dynasty}.md`), 'utf8');
      for (const event of parseEraDocument(dynasty, source)) {
        expect(event.year, `${dynasty}·${event.title}`).toBeGreaterThanOrEqual(segment.start);
        expect(event.year, `${dynasty}·${event.title}`).toBeLessThan(segment.end);
      }
    }
  });

  test('全景下每个朝代至少有一件一级事件，秦、唐、北宋各有 8 件以上且覆盖三个重要度', () => {
    for (const dynasty of dynastyCatalog) {
      const events = parseEraDocument(dynasty, readFileSync(resolve('src', 'eras', `${dynasty}.md`), 'utf8'));
      expect(events.some((event) => event.importance === 1), dynasty).toBe(true);
      if (['秦', '唐', '北宋'].includes(dynasty)) {
        expect(events.length, dynasty).toBeGreaterThanOrEqual(8);
        expect(new Set(events.map((event) => event.importance)), dynasty).toEqual(new Set([1, 2, 3]));
      }
    }
  });
});
