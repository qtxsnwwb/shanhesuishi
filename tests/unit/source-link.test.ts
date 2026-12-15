import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dynastyCatalog } from '../../src/lib/timeline/catalog';
import { parseEraDocument } from '../../src/lib/timeline/markdown';
import { parseChineseNumber, sourceUrl } from '../../src/lib/timeline/source-link';

describe('出处链接', () => {
  test('解析中文卷数', () => {
    expect(parseChineseNumber('一')).toBe(1);
    expect(parseChineseNumber('十')).toBe(10);
    expect(parseChineseNumber('十五')).toBe(15);
    expect(parseChineseNumber('六十九')).toBe(69);
    expect(parseChineseNumber('一百')).toBe(100);
    expect(parseChineseNumber('一百零五')).toBe(105);
    expect(parseChineseNumber('一百一十')).toBe(110);
    expect(parseChineseNumber('二百一十七')).toBe(217);
    expect(parseChineseNumber('abc')).toBeNull();
  });

  test('各书对应维基文库页面', () => {
    const page = (s: string) => decodeURI(sourceUrl(s) ?? '');
    expect(page('《资治通鉴》卷二百一十七')).toBe('https://zh.wikisource.org/wiki/資治通鑑/卷217');
    expect(page('《资治通鉴》卷五十')).toBe('https://zh.wikisource.org/wiki/資治通鑑/卷050');
    expect(page('《续资治通鉴》卷一')).toBe('https://zh.wikisource.org/wiki/續資治通鑑/卷001');
    expect(page('《明通鉴》卷一')).toBe('https://zh.wikisource.org/wiki/明通鑑/卷005');
    expect(page('《清史稿》卷四')).toBe('https://zh.wikisource.org/wiki/清史稿/卷4');
    expect(page('《史记》卷六十八')).toBe('https://zh.wikisource.org/wiki/史記/卷068');
    expect(page('《旧唐书》卷一百六十')).toBe('https://zh.wikisource.org/wiki/舊唐書/卷160');
    expect(sourceUrl('通说')).toBeNull();
    expect(sourceUrl('《不存在的书》卷一')).toBeNull();
  });

  test('所有写了书名卷次的出处都能生成链接', () => {
    const missing: string[] = [];
    for (const dynasty of dynastyCatalog) {
      const text = readFileSync(resolve('src', 'eras', `${dynasty}.md`), 'utf8');
      for (const event of parseEraDocument(dynasty, text)) {
        if (event.source.startsWith('《') && !sourceUrl(event.source)) missing.push(`${dynasty} ${event.title}：${event.source}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
