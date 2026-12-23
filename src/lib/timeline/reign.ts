/** 当朝帝王与年号：给定朝代和年份，说出「唐玄宗 · 天宝十四载」。
    数据见 reigns.json（scripts/eras/build-reigns.mjs 从维基百科「中国年号列表」整理），只有正统一系；
    分裂时期按《资治通鉴》的纪年取主线。没有年号的年代（秦、汉武帝以前等）返回 null。 */
import reigns from './reigns.json';

export type Reign = { ruler?: string; era: string; ordinal: number; text: string; label: string };
type Row = { dynasty: string; ruler: string; era: string; start: number; end: number; since?: number };

const DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
/** 年号的第几年：1 → 元，2 → 二，10 → 十，14 → 十四，23 → 二十三，61 → 六十一。 */
export function eraOrdinal(n: number): string {
  if (n === 1) return '元';
  if (n < 10) return DIGITS[n];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return `${tens === 1 ? '' : DIGITS[tens]}十${DIGITS[ones]}`;
}

/** 唐玄宗天宝三年起改「年」为「载」，肃宗至德年间沿用，乾元元年复称「年」。 */
const unit = (era: string, n: number) => ((era === '天宝' && n >= 3) || era === '至德' ? '载' : '年');

export function reignAt(dynasty: string, year: number): Reign | null {
  if (dynasty === '中华民国' && year >= 1912) {
    const text = `民国${year === 1912 ? '元' : eraOrdinal(year - 1911)}年`;
    return { era: '民国', ordinal: year - 1911, text, label: text };
  }
  let found: Row | undefined;
  for (const row of reigns as Row[]) {
    if (row.dynasty !== dynasty || row.start > year || row.end < year) continue;
    // 同一年改元的，取后启用的年号（逾年改元的从下一年算，表里的起始年已经是这样）。
    if (!found || row.start >= found.start) found = row;
  }
  if (!found) return null;
  // 新君沿用旧年号的（唐哀帝用昭宗的天祐），since 写这个年号的元年，年数接着算。
  const ordinal = year - (found.since ?? found.start) + 1;
  const text = `${found.era}${eraOrdinal(ordinal)}${unit(found.era, ordinal)}`;
  return { ruler: found.ruler, era: found.era, ordinal, text, label: `${found.ruler} · ${text}` };
}
