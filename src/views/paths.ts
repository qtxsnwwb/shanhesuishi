/* 各类页面要生成哪些地址：简体版在网站根下（/e/…），英日韩在 /en/、/ja/、/ko/ 下，内容一一对应。
   页面文件（src/pages/）只负责声明地址，页面本身在 src/views/，按 lang 参数用对应语言输出。 */
import { LOCALES, type Locale } from '../i18n/core';
import { BATTLES } from '../lib/timeline/battles';
import { dynastyCatalog } from '../lib/timeline/catalog';
import { eventLinkKey, hasEventPage } from '../lib/timeline/event-link';
import { PERSON_PAGE_MIN_EVENTS, personIndex } from '../lib/timeline/person-page';
import { hasPlacePage, placeIndex } from '../lib/timeline/place-page';
import { siteEvents } from '../lib/timeline/site-data';
import { THEMES } from '../lib/timeline/themes';

type Path = { params: Record<string, string | undefined>; props: Record<string, unknown> };

/** 给每条地址加上语言：简体版不带 lang 参数。 */
const withLang = (lang: Locale, paths: Path[]): Path[] => paths.map(({ params, props }) => ({
  params: lang === 'zh' ? params : { ...params, lang },
  props: { ...props, lang },
}));
/** 英日韩三种语言各一份。 */
export const forLocales = (build: (lang: Locale) => Path[]) => LOCALES.flatMap((lang) => build(lang));

export const staticPaths = (lang: Locale) => withLang(lang, [{ params: {}, props: {} }]);

export const eventPaths = (lang: Locale) => withLang(lang, siteEvents().payloads
  .filter(hasEventPage)
  .map((record) => ({ params: { key: eventLinkKey(record) }, props: { id: record.id } })));

export const battlePaths = (lang: Locale) => withLang(lang, BATTLES.map((battle) => ({ params: { name: battle.name }, props: { battle } })));

export const dynastyPaths = (lang: Locale) => {
  const present = new Set(siteEvents().payloads.map((record) => record.dynasty));
  return withLang(lang, dynastyCatalog.filter((dynasty) => present.has(dynasty)).map((dynasty) => ({ params: { dynasty }, props: { dynasty } })));
};

export const placePaths = (lang: Locale) => {
  const index = placeIndex(siteEvents().payloads);
  return withLang(lang, [...index.keys()].filter((name) => hasPlacePage(index, name)).map((name) => ({ params: { name }, props: { name } })));
};

export const personPaths = (lang: Locale) => withLang(lang, [...personIndex(siteEvents().payloads)]
  .filter(([, events]) => events.length >= PERSON_PAGE_MIN_EVENTS)
  .map(([name]) => ({ params: { name }, props: { name } })));

export const themePaths = (lang: Locale) => withLang(lang, THEMES.map((theme) => ({ params: { name: theme.name }, props: { name: theme.name } })));
