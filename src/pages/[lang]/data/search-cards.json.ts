import type { APIRoute } from 'astro';
import { LOCALES, type TranslatedLocale } from '../../../i18n/core';
import { localCard } from '../../../i18n/data';
import { siteEvents } from '../../../lib/timeline/site-data';

/** 英日韩版的检索卡片：卡片字段加译名 label。 */
export const getStaticPaths = () => LOCALES.map((lang) => ({ params: { lang } }));
export const GET: APIRoute = ({ params }) => new Response(JSON.stringify(siteEvents().payloads.map((record) => localCard(params.lang as TranslatedLocale, record))), {
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
});
