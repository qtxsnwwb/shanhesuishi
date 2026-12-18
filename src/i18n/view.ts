/* 页面（src/views/）里常用的多语言小工具：一次按 lang 取齐，模板里写起来短。只在构建期用。 */
import { categoryName, dateLabel, dynastyName, localePath, shortYear, t, themeName, type Locale } from './core';
import { eventText, eventTitle, modernPlace, nameOf, sourceOf } from './server';
import type { EventRecord } from '../lib/timeline/payload';

export function viewKit(lang: Locale) {
  const western = lang === 'en' || lang === 'ko';
  return {
    lang,
    /** 界面文字。 */
    T: (text: string, vars?: Record<string, string | number>) => t(lang, text, vars),
    /** 站内地址加语言前缀。 */
    L: (path: string) => localePath(lang, path),
    /** 人名、地名、书名、朝代、类型、专题。 */
    N: (name: string, dynasty?: string) => nameOf(lang, name, dynasty),
    dynasty: (name: string) => dynastyName(lang, name),
    category: (name: string) => categoryName(lang, name),
    theme: (name: string) => themeName(lang, name),
    source: (text: string) => sourceOf(lang, text),
    /** 「今某地」：中文、日文照写「今」，英文写 present-day，韩文写 오늘날。 */
    today: (text: string) => t(lang, '今{place}', { place: modernPlace(lang, text) }),
    /** 事件标题、正文（没译的给 null）、日期、年份。 */
    title: (record: { year: number; title: string }) => eventTitle(lang, record),
    text: (record: EventRecord) => eventText(lang, record),
    date: (record: { dateLabel: string }) => dateLabel(lang, record.dateLabel),
    year: (year: number) => shortYear(lang, year),
    /** 并列：中文、日文用顿号，英文、韩文用逗号。 */
    sep: western ? ', ' : '、',
    list: (items: string[]) => items.join(western ? ', ' : '、'),
    /** 括注：中文、日文用全角括号，英文、韩文用半角并空一格。 */
    paren: (text: string) => (western ? ` (${text})` : `（${text}）`),
    /** 冒号。 */
    colon: western ? ': ' : '：',
  };
}
export type ViewKit = ReturnType<typeof viewKit>;
