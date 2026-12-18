/* 浏览器里的多语言：页面语言看 <html lang>；数据包、译名表按语言取。
   数据里的人名、地名、事件标题仍是中文（拿来连链接、做对照），显示时再换成译名。 */
import { categoryName, dateLabel, dynastyName, localePath, pageLocale, shortYear, t, themeName, type Locale } from './core';

export const lang: Locale = pageLocale();
export const translated = lang !== 'zh';
/** 界面文字。 */
export const T = (text: string, vars?: Record<string, string | number>) => t(lang, text, vars);
/** 站内地址（页面、数据包）加语言前缀。 */
export const L = (path: string) => localePath(lang, path);

let names: Record<string, string> = {};
let namesLoaded: Promise<void> | null = null;
/** 载入译名表（英日韩版才有，简体版直接返回）。用 N() 之前先等它。 */
export function loadNames(): Promise<void> {
  if (!translated) return Promise.resolve();
  return (namesLoaded ??= fetch(L('/data/names.json'))
    .then((response) => (response.ok ? response.json() : {}))
    .then((table: Record<string, string>) => { names = table; })
    .catch(() => { namesLoaded = null; }));
}
/** 人名、地名、政权名、朝代、类型、专题的显示名；译名表还没载入或查不到时用原名。 */
export function N(name: string): string {
  if (!translated || !name) return name;
  if (names[name]) return names[name];
  const dynasty = dynastyName(lang, name);
  if (dynasty !== name) return dynasty;
  const category = categoryName(lang, name);
  return category !== name ? category : themeName(lang, name);
}
/** 事件标题：英日韩版数据包里有 label。 */
export const titleOf = (event: { title: string; label?: string }) => event.label ?? event.title;
export const dateOf = (event: { dateLabel: string }) => dateLabel(lang, event.dateLabel);
export const yearOf = (year: number) => shortYear(lang, year);
/** 并列与括注。 */
export const western = lang === 'en' || lang === 'ko';
export const list = (items: string[]) => items.join(western ? ', ' : '、');
export const paren = (text: string) => (western ? ` (${text})` : `（${text}）`);
export const colon = western ? ': ' : '：';
