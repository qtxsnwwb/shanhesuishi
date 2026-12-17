import { expect, test } from 'vitest';

import { parseEraDocument } from '../../src/lib/timeline/markdown';

test('parses sibling events beneath the same year heading', () => {
  const events = parseEraDocument('唐', `## 公元 755 年\n\n### 安史之乱爆发\n\n- 类型：军事、政治\n- 人物：安禄山\n\n#### 背景\n\n背景。\n\n#### 事件经过\n\n经过。\n\n#### 历史影响\n\n影响。\n\n### 同年另一事件\n\n- 类型：社会\n\n#### 背景\n\n背景二。\n\n#### 事件经过\n\n经过二。\n\n#### 历史影响\n\n影响二。`);

  expect(events.map((event) => event.title)).toEqual(['安史之乱爆发', '同年另一事件']);
  expect(events[1].displayOrder).toBe(2);
  expect(events[0].year).toBe(755);
});

test('parses 公元前年份 as a negative sortable year', () => {
  const events = parseEraDocument('秦', `## 公元前 221 年\n\n### 秦统一六国\n\n- 类型：政治\n\n#### 背景\n\n背景。\n\n#### 事件经过\n\n经过。\n\n#### 历史影响\n\n影响。`);
  expect(events[0].year).toBe(-221);
});

test('preserves configured date precision and approximation', () => {
  const events = parseEraDocument('唐', `## 约公元 755 年 12 月 16 日

### 事件

- 类型：军事

#### 背景

背景。

#### 事件经过

经过。

#### 历史影响

影响。`);

  expect(events[0].date).toMatchObject({ era: 'ce', year: 755, month: 12, day: 16, precision: 'day', approximate: true });
});

test('同一年分写在约数与确切两个标题下时，序号接着数，约数只标在约数标题下的事', () => {
  const block = (title: string) => `### ${title}\n\n- 类型：文化\n\n#### 背景\n\n背景。\n\n#### 事件经过\n\n经过。\n\n#### 历史影响\n\n影响。\n\n`;
  const events = parseEraDocument('春秋', `## 约公元前 500 年\n\n${block('诗经编定')}## 公元前 500 年\n\n${block('夹谷之会')}`);
  expect(events.map((event) => [event.title, event.year, event.displayOrder, event.date.approximate])).toEqual([
    ['诗经编定', -500, 1, true],
    ['夹谷之会', -500, 2, false],
  ]);
});
