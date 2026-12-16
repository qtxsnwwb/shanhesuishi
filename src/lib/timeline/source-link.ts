/** 把「《资治通鉴》卷二百一十七」这样的出处换成维基文库原文页的网址；认不出的返回 null。 */

const DIGITS: Record<string, number> = {
  〇: 0, 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
};

/** 解析一千以内的中文数字：十、十五、二十、一百零五、二百一十七。 */
export function parseChineseNumber(text: string): number | null {
  if (!text || !/^[〇零一二三四五六七八九十百]+$/.test(text)) return null;
  let total = 0;
  let digit = 0;
  for (const ch of text) {
    if (ch === '百') {
      total += (digit || 1) * 100;
      digit = 0;
    } else if (ch === '十') {
      total += (digit || 1) * 10;
      digit = 0;
    } else {
      digit = DIGITS[ch];
    }
  }
  return total + digit;
}

const pad3 = (n: number) => String(n).padStart(3, '0');

/** 各书在维基文库上的页面名。《明通鉴》前纪占了 001–004，正文卷一在页面卷005。 */
const BOOKS: Record<string, (vol: number) => string> = {
  资治通鉴: (v) => `資治通鑑/卷${pad3(v)}`,
  续资治通鉴: (v) => `續資治通鑑/卷${pad3(v)}`,
  明通鉴: (v) => `明通鑑/卷${pad3(v + 4)}`,
  清史稿: (v) => `清史稿/卷${v}`,
  史记: (v) => `史記/卷${pad3(v)}`,
  旧唐书: (v) => `舊唐書/卷${v}`,
};

export function sourceUrl(source: string): string | null {
  const m = source.trim().match(/^《([^》]+)》卷([〇零一二三四五六七八九十百]+)$/);
  if (!m) return null;
  const page = BOOKS[m[1]];
  const vol = parseChineseNumber(m[2]);
  if (!page || !vol) return null;
  return `https://zh.wikisource.org/wiki/${encodeURI(page(vol))}`;
}
