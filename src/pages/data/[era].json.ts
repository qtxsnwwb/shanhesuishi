import type { APIRoute, GetStaticPaths } from 'astro';
import { dynastyCatalog } from '../../lib/timeline/catalog';
import { eraTiers, payloadsByDynasty, splitEraTiers, toCard, toEraTexts } from '../../lib/timeline/payload';
import { siteEvents } from '../../lib/timeline/site-data';

/** 每个朝代三份数据（N 为朝代序号）：
    - /data/era-N-major.json、/data/era-N-minor.json：卡片字段。朝代级只拉 major，年份级再拉 minor，都是滚动、缩放到该朝代时才拉取；
    - /data/era-N-text-B.json：正文，按 50 年一份（B 为年份除以 50 向下取整），打开阅读卷或全文检索时才拉。 */
export const getStaticPaths: GetStaticPaths = () => {
  const grouped = payloadsByDynasty(siteEvents().payloads);
  return dynastyCatalog.flatMap((dynasty, index) => {
    const records = grouped.get(dynasty) ?? [];
    const tiers = splitEraTiers(records);
    return [
      ...eraTiers.map((tier) => ({
        params: { era: `era-${index}-${tier}` },
        props: { body: tiers[tier].map(toCard) as unknown },
      })),
      ...[...toEraTexts(records)].map(([bucket, texts]) => ({
        params: { era: `era-${index}-text-${bucket}` },
        props: { body: texts as unknown },
      })),
    ];
  });
};

export const GET: APIRoute = ({ props }) => new Response(JSON.stringify(props.body), {
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
});
