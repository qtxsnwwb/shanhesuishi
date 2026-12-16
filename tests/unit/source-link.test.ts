import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dynastyCatalog } from '../../src/lib/timeline/catalog';
import { parseEraDocument } from '../../src/lib/timeline/markdown';
import { parseChineseNumber, sourceUrl, toChineseNumber } from '../../src/lib/timeline/source-link';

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
    // 反过来：数字转中文卷号，与解析互逆
    [3, 10, 15, 20, 69, 100, 105, 110, 217, 348].forEach((n) => expect(parseChineseNumber(toChineseNumber(n))).toBe(n));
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
    expect(page('《汉书》卷二十四')).toBe('https://zh.wikisource.org/wiki/漢書/卷024');
    expect(page('《晋书》卷二十六')).toBe('https://zh.wikisource.org/wiki/晉書/卷026');
    expect(page('《高僧传》卷三')).toBe('https://zh.wikisource.org/wiki/梁高僧傳/卷三');
    expect(page('《宋高僧传》卷十四')).toBe('https://zh.wikisource.org/wiki/宋高僧傳/卷14');
    // 二十四史各书的卷号格式不同（有的补三位，有的不补），卷后可带上下。
    expect(page('《后汉书》卷二')).toBe('https://zh.wikisource.org/wiki/後漢書/卷2');
    expect(page('《后汉书》卷一上')).toBe('https://zh.wikisource.org/wiki/後漢書/卷1上');
    expect(page('《汉书》卷二十四上')).toBe('https://zh.wikisource.org/wiki/漢書/卷024上');
    expect(page('《三国志》卷三十五')).toBe('https://zh.wikisource.org/wiki/三國志/卷35');
    expect(page('《新唐书》卷十')).toBe('https://zh.wikisource.org/wiki/新唐書/卷010');
    expect(page('《宋史》卷三百二十七')).toBe('https://zh.wikisource.org/wiki/宋史/卷327');
    expect(page('《明史》卷三百八')).toBe('https://zh.wikisource.org/wiki/明史/卷308');
    // 正史之外的史书
    expect(page('《续资治通鉴长编》卷二百一十一')).toBe('https://zh.wikisource.org/wiki/續資治通鑑長編/卷211');
    expect(page('《文献通考》卷十二')).toBe('https://zh.wikisource.org/wiki/文獻通考/卷十二');
    expect(page('《贞观政要》卷三')).toBe('https://zh.wikisource.org/wiki/貞觀政要/卷03');
    expect(page('《梦溪笔谈》卷十八')).toBe('https://zh.wikisource.org/wiki/夢溪筆談/卷18');
    expect(page('《水经注》卷五')).toBe('https://zh.wikisource.org/wiki/水經注/05');
    // 《左传》按公编年
    expect(page('《左传》襄公二十七年')).toBe('https://zh.wikisource.org/wiki/春秋左氏傳/襄公');
    expect(page('《左传》隐公元年')).toBe('https://zh.wikisource.org/wiki/春秋左氏傳/隱公');
    expect(page('《左传》庄公十年')).toBe('https://zh.wikisource.org/wiki/春秋左氏傳/莊公');
    expect(page('《大唐西域记》卷十二')).toBe('https://zh.wikisource.org/wiki/大唐西域記/12');
    expect(page('《南村辍耕录》卷二十四')).toBe('https://zh.wikisource.org/wiki/輟耕錄/卷24');
    expect(sourceUrl('通说')).toBeNull();
    expect(sourceUrl('《不存在的书》卷一')).toBeNull();
  });

  test('所有写了书名卷次的出处都能生成链接', () => {
    const missing: string[] = [];
    for (const dynasty of dynastyCatalog) {
      const text = readFileSync(resolve('src', 'eras', `${dynasty}.md`), 'utf8');
      for (const event of parseEraDocument(dynasty, text)) {
        // 只写书名、不写卷次的出处（如《天工开物》）没有卷页面可链，不要求生成链接。
        if (/^《[^》]+》卷/.test(event.source) && !sourceUrl(event.source)) missing.push(`${dynasty} ${event.title}：${event.source}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
