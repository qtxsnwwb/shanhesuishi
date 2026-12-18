/** 检索词的归一：繁体字转成简体（站内文字都是简体），拉丁字母当拼音，去找人名、地名、朝代、专题。
    两张对照表都在构建时生成（见 src/pages/data/search-t2s.json.ts、search-pinyin.json.ts），检索时才拉取。 */

export const SEARCH_T2S_PATH = '/data/search-t2s.json';
export const SEARCH_PINYIN_PATH = '/data/search-pinyin.json';

/** 繁体字 → 简体字，只收和简体不同的字。 */
export type T2SMap = Record<string, string>;
/** [词, 全拼（无声调、无空格）, 首字母, 类别] */
export type PinyinTerm = [term: string, full: string, initials: string, kind: string];

export const hasHan = (text: string) => /\p{Script=Han}/u.test(text);
export const toSimplified = (text: string, map: T2SMap) => [...text].map((char) => map[char] ?? char).join('');

/** 只含拉丁字母（可夹空格、撇号）的检索词当拼音；至少两个字母，免得一个字母命中一大片。 */
export const pinyinKey = (query: string) => query.toLowerCase().replace(/[\s'’]/g, '');
export const isPinyinQuery = (query: string) => /^[a-z\s'’]+$/i.test(query.trim()) && pinyinKey(query).length >= 2;

/** 拼音命中：全拼或首字母完全相同最前，其次是开头相同，全拼较长时也认中间的片段。 */
export function matchPinyin(query: string, terms: readonly PinyinTerm[], limit = 12): PinyinTerm[] {
  const key = pinyinKey(query);
  if (key.length < 2) return [];
  const scored: Array<[number, PinyinTerm]> = [];
  for (const term of terms) {
    const [, full, initials] = term;
    const score = full === key ? 0
      : initials === key ? 1
      : full.startsWith(key) ? 2
      : initials.startsWith(key) && key.length >= 2 ? 3
      : key.length >= 4 && full.includes(key) ? 4
      : -1;
    if (score >= 0) scored.push([score, term]);
  }
  const kindOrder = ['朝代', '人物', '地点', '专题'];
  return scored
    .sort(([a, x], [b, y]) => a - b || kindOrder.indexOf(x[3]) - kindOrder.indexOf(y[3]) || x[0].length - y[0].length || x[0].localeCompare(y[0], 'zh'))
    .slice(0, limit)
    .map(([, term]) => term);
}
