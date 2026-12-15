import type { APIRoute, GetStaticPaths } from 'astro';
import { dynastyCatalog } from '../../lib/timeline/catalog';
import { eraTiers, payloadsByDynasty, splitEraTiers } from '../../lib/timeline/payload';
import { siteEvents } from '../../lib/timeline/site-data';

/** 每个朝代两份事件数据（/data/era-N-major.json、/data/era-N-minor.json，N 为朝代序号）：
    朝代级只拉 major，年份级再拉 minor，都是滚动、缩放到该朝代时才拉取。 */
export const getStaticPaths: GetStaticPaths = () => {
  const grouped = payloadsByDynasty(siteEvents().payloads);
  return dynastyCatalog.flatMap((dynasty, index) => {
    const tiers = splitEraTiers(grouped.get(dynasty) ?? []);
    return eraTiers.map((tier) => ({
      params: { era: `era-${index}-${tier}` },
      props: { events: tiers[tier] },
    }));
  });
};

export const GET: APIRoute = ({ props }) => new Response(JSON.stringify(props.events), {
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
});
