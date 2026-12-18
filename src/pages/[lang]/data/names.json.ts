import type { APIRoute } from 'astro';
import { LOCALES, type TranslatedLocale } from '../../../i18n/core';
import { localNames } from '../../../i18n/data';

/** 英日韩版的译名表：人名、地名、政权名（中文 → 译名），时空柱、舆图、对比页在浏览器里显示名字时用。 */
export const getStaticPaths = () => LOCALES.map((lang) => ({ params: { lang } }));
export const GET: APIRoute = ({ params }) => new Response(JSON.stringify(localNames(params.lang as TranslatedLocale)), {
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
});
