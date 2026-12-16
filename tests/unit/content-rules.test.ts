import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dynastyCatalog } from '../../src/lib/timeline/catalog';
import { parseEraDocument, type ParsedMarkdownEvent } from '../../src/lib/timeline/markdown';

/**
 * 正文写法约定（见扩写时定下的规则）：
 * - 篇幅按重要度分档：一级 800–1200 字，二级 400–600 字，三级 250–400 字（汉字数，三段合计），
 *   允许下限少一成、上限多一成半，留出改字的余地；
 * - 每件都有出处，写成「《书名》卷N」，没有对应史书卷次的写「通说」一类说明；
 * - 白话转述，不引原文：正文里不出现「」“”『』括起的古文；
 * - 句首不加「按通行记载」「按照通说」这类插入语。
 */
const LENGTH: Record<number, [number, number]> = { 1: [800, 1200], 2: [400, 600], 3: [250, 400] };
const MIN_RATIO = 0.9;
const MAX_RATIO = 1.15;

const events: ParsedMarkdownEvent[] = dynastyCatalog.flatMap((dynasty) =>
  parseEraDocument(dynasty, readFileSync(resolve('src', 'eras', `${dynasty}.md`), 'utf8')));
const label = (event: ParsedMarkdownEvent) => `${event.dynasty} ${event.year} ${event.title}`;
const body = (event: ParsedMarkdownEvent) => `${event.background}\n${event.narrative}\n${event.impact}`;
const hanzi = (text: string) => text.match(/[一-鿿]/g)?.length ?? 0;

describe('正文写法', () => {
  test('篇幅符合重要度分档', () => {
    const out = events.flatMap((event) => {
      const [min, max] = LENGTH[event.importance];
      const count = hanzi(body(event));
      return count >= min * MIN_RATIO && count <= max * MAX_RATIO ? [] : [`${label(event)}：重要度 ${event.importance}，${count} 字`];
    });
    expect(out).toEqual([]);
  });

  test('每件都有出处，书名卷次写法统一', () => {
    const out = events.flatMap((event) => {
      if (!event.source) return [`${label(event)}：没有出处`];
      // 书名卷次写成「《书名》卷X」（卷后可带上中下）；没有分卷或整部书都相关的，只写「《书名》」。
      // 《左传》按鲁公编年，写作「《左传》襄公二十七年」。
      const zuo = /^《左传》[隐桓庄闵僖文宣成襄昭定哀]公(?:元|[〇零一二三四五六七八九十]+)年$/.test(event.source);
      if (event.source.startsWith('《') && !zuo && !/^《[^》]+》(卷[〇零一二三四五六七八九十百]+[上中下]?)?$/.test(event.source)) {
        return [`${label(event)}：出处写法不对「${event.source}」`];
      }
      return [];
    });
    expect(out).toEqual([]);
  });

  test('不引原文', () => {
    const out = events.filter((event) => /[「」“”『』]/.test(body(event))).map(label);
    expect(out).toEqual([]);
  });

  test('句首不加「按通行记载」一类插入语', () => {
    const out = events.filter((event) => /(?:^|[。\n])(?:按照?通说|按通行(?:记载|说法))，/.test(body(event))).map(label);
    expect(out).toEqual([]);
  });
});
