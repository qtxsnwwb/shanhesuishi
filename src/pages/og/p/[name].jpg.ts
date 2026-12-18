import type { APIRoute } from 'astro';
import { otherNamesOf } from '../../../lib/timeline/people';
import { dynastiesOf, PERSON_PAGE_MIN_EVENTS, personIndex } from '../../../lib/timeline/person-page';
import { personCard } from '../../../lib/timeline/og-card';
import { portraitOf, sealKind, sealSvg } from '../../../lib/timeline/portrait';
import type { EventRecord } from '../../../lib/timeline/payload';
import { siteEvents } from '../../../lib/timeline/site-data';

/** 人物页的分享卡片图：/og/p/人名.jpg。画像或名章、人名、生平。 */
export function getStaticPaths() {
  return [...personIndex(siteEvents().payloads)]
    .filter(([, events]) => events.length >= PERSON_PAGE_MIN_EVENTS)
    .map(([name, events]) => ({ params: { name }, props: { events } }));
}

const shortYear = (year: number) => (year < 0 ? `前${-year}` : String(year));

export const GET: APIRoute = async ({ params, props }) => {
  const name = params.name as string;
  const events = props.events as EventRecord[];
  const first = events[0];
  const last = events[events.length - 1];
  const top = [...events].sort((a, b) => a.importance - b.importance || a.year - b.year).slice(0, 2);
  const others = otherNamesOf(name);
  const picture = portraitOf(name);
  const jpg = await personCard({
    name,
    kicker: `${dynastiesOf(events).join(' · ')} · ${first.year === last.year ? shortYear(first.year) : `${shortYear(first.year)}—${shortYear(last.year)}`} 年`,
    aka: others.length ? `又作 ${others.slice(0, 4).join('、')}` : '',
    lines: [`山河岁时收录其经历的 ${events.length} 件事`, `其中有：${top.map((event) => `「${event.title}」`).join('')}`],
    portrait: picture ? { file: picture.src, ratio: picture.ratio, source: picture.source } : undefined,
    seal: picture ? undefined : sealSvg(name, sealKind(name, first.year), 320),
  });
  return new Response(new Uint8Array(jpg), { headers: { 'Content-Type': 'image/jpeg' } });
};
