/* 英日韩版发给浏览器的数据：卡片加译名，正文换译文，外加一张译名表。只在构建期用。 */
import type { TranslatedLocale } from './core';
import { eventText, glossaryFor } from './server';
import { toCard, type EraTexts, type EventRecord, type SearchBody } from '../lib/timeline/payload';

/** 卡片：原字段不变（标题、人名、地名仍是中文，用来连链接、对照），另加 label（译出的标题）。 */
export const localCard = (lang: TranslatedLocale, record: EventRecord) => {
  const text = eventText(lang, record);
  return { ...toCard(record), label: text?.title ?? record.title, ...(text ? {} : { untranslated: true }) };
};

export function localTexts(lang: TranslatedLocale, records: EventRecord[]): EraTexts {
  return Object.fromEntries(records.map((record) => {
    const text = eventText(lang, record) ?? record;
    return [record.id, [text.background, text.narrative, text.impact]];
  }));
}

export const localSearchBody = (lang: TranslatedLocale, records: EventRecord[]): SearchBody =>
  Object.fromEntries(records.map((record) => {
    const text = eventText(lang, record) ?? record;
    return [record.id, `${text.background}\n${text.narrative}`];
  }));

/** 译名表：人名、地名（含今地名），以及界面里会出现的书名。 */
export const localNames = (lang: TranslatedLocale) => glossaryFor(lang, ['人物', '地点', '书名', '今地', '政权']);
