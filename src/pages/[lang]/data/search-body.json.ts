import type { APIRoute } from 'astro';
import { LOCALES, type TranslatedLocale } from '../../../i18n/core';
import { localSearchBody } from '../../../i18n/data';
import { siteEvents } from '../../../lib/timeline/site-data';

/** 英日韩版的全文检索数据：id → 译文正文（背景与经过）。 */
export const getStaticPaths = () => LOCALES.map((lang) => ({ params: { lang } }));
export const GET: APIRoute = ({ params }) => new Response(JSON.stringify(localSearchBody(params.lang as TranslatedLocale, siteEvents().payloads)), {
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
});
