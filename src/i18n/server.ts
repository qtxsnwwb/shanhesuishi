/* 构建期用的多语言数据：人名地名书名词表、正文译稿。浏览器不直接用这里（篇幅大），
   各语言页面需要的部分在构建时写进页面或该语言的数据包。 */
import names from './names.json';
import { categoryName, dynastyName, themeName, type Locale, type TranslatedLocale } from './core';
import type { EventRecord } from '../lib/timeline/payload';
import { eventLinkKey } from '../lib/timeline/event-link';

type Entry = Record<string, { en: string; ja: string; ko: string }>;
/** 今地：地名表里「今某地」的现代地名（如「陕西西安」）。 */
type Glossary = Record<'人物' | '地点' | '书名', Entry> & { 今地?: Entry };
const glossary = names as Glossary;

/** 现代地名（「今某地」里的某地）。 */
export const modernPlace = (lang: Locale, text: string) => (lang === 'zh' ? text : glossary.今地?.[text]?.[lang] ?? text);

/** 人名、地名、书名、朝代、类型、专题：中文 → 当前语言；词表里没有的原样返回。
    同名异人时词表另有「人名@朝代」的条目（如「马林@明」是明将，「马林」是共产国际代表），给出 dynasty 时先查它。 */
export function nameOf(lang: Locale, name: string, dynasty?: string): string {
  if (lang === 'zh' || !name) return name;
  const hit = (dynasty ? glossary.人物[`${name}@${dynasty}`] : undefined) ?? glossary.人物[name] ?? glossary.地点[name] ?? glossary.书名[name];
  if (hit) return hit[lang];
  const fixed = dynastyName(lang, name);
  if (fixed !== name) return fixed;
  const category = categoryName(lang, name);
  return category !== name ? category : themeName(lang, name);
}

/** 出处（如「《资治通鉴》卷二百一十七」）：书名换成译名，卷次保留原文（读者可据此查原书）。 */
export function sourceOf(lang: Locale, source: string): string {
  if (lang === 'zh' || !source) return source;
  return source.replace(/《([^》]+)》/g, (whole, title: string) => glossary.书名[whole]?.[lang] ?? glossary.书名[title]?.[lang] ?? whole);
}

/** 某种语言里所有词表条目（中文 → 译名），给浏览器端的数据包用。 */
export function glossaryFor(lang: TranslatedLocale, kinds: Array<keyof Glossary> = ['人物', '地点']): Record<string, string> {
  return Object.fromEntries(kinds.flatMap((kind) => Object.entries(glossary[kind] ?? {}).filter(([zh]) => !zh.includes('@')).map(([zh, value]) => [zh, value[lang]])));
}

/** 正文译稿：src/i18n/<语言>/eras/<朝代>.md（格式见 scripts/i18n/check-translation.mjs）。 */
export type EventTranslation = { title: string; background: string; narrative: string; impact: string };
const rawTranslations = import.meta.glob('./*/eras/*.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
const translationCache = new Map<TranslatedLocale, Map<string, EventTranslation>>();

export function parseTranslation(text: string): Map<string, EventTranslation> {
  const map = new Map<string, EventTranslation>();
  for (const block of text.split(/^## /m).slice(1)) {
    const [key, ...rest] = block.split('\n');
    const content = rest.join('\n');
    const section = (name: string) => (content.match(new RegExp(`#### ${name}\\s*\\n([\\s\\S]*?)(?=\\n#### |$)`))?.[1] ?? '').trim();
    const title = content.match(/^标题：(.+)$/m)?.[1]?.trim() ?? '';
    if (title) map.set(key.trim(), { title, background: section('背景'), narrative: section('事件经过'), impact: section('历史影响') });
  }
  return map;
}

export function translations(lang: TranslatedLocale): Map<string, EventTranslation> {
  let cached = translationCache.get(lang);
  if (!cached) {
    cached = new Map();
    for (const [path, text] of Object.entries(rawTranslations)) {
      if (path.startsWith(`./${lang}/`)) parseTranslation(text).forEach((value, key) => cached!.set(key, value));
    }
    translationCache.set(lang, cached);
  }
  return cached;
}

/** 一件事在某种语言里的标题和正文；还没译的返回 null（页面上显示中文原文并注明）。 */
export function eventText(lang: Locale, record: EventRecord): EventTranslation | null {
  if (lang === 'zh') return { title: record.title, background: record.background, narrative: record.narrative, impact: record.impact };
  return translations(lang).get(eventLinkKey(record)) ?? null;
}
/** 只要标题：没译的用中文标题。 */
export const eventTitle = (lang: Locale, record: { year: number; title: string } & Partial<EventRecord>) =>
  (lang === 'zh' ? record.title : translations(lang).get(eventLinkKey(record))?.title ?? record.title);
