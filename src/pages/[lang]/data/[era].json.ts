import type { APIRoute, GetStaticPaths } from 'astro';
import { LOCALES, type TranslatedLocale } from '../../../i18n/core';
import { localCard, localTexts } from '../../../i18n/data';
import { dynastyCatalog } from '../../../lib/timeline/catalog';
import { eraTiers, payloadsByDynasty, splitEraTiers, toEraTexts } from '../../../lib/timeline/payload';
import { siteEvents } from '../../../lib/timeline/site-data';

/** 英日韩版的朝代数据包：和 /data/era-*.json 一一对应，卡片多一个译名 label，正文换成译文（没译的用原文）。 */
export const getStaticPaths: GetStaticPaths = () => {
  const grouped = payloadsByDynasty(siteEvents().payloads);
  return LOCALES.flatMap((lang: TranslatedLocale) => dynastyCatalog.flatMap((dynasty, index) => {
    const records = grouped.get(dynasty) ?? [];
    const tiers = splitEraTiers(records);
    return [
      ...eraTiers.map((tier) => ({ params: { lang, era: `era-${index}-${tier}` }, props: { body: tiers[tier].map((record) => localCard(lang, record)) as unknown } })),
      ...[...toEraTexts(records)].map(([bucket]) => ({
        params: { lang, era: `era-${index}-text-${bucket}` },
        props: { body: localTexts(lang, records.filter((record) => Math.floor(record.year / 50) === bucket)) as unknown },
      })),
    ];
  }));
};

export const GET: APIRoute = ({ props }) => new Response(JSON.stringify(props.body), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
