import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { APIRoute } from 'astro';
import { eventLinkKey, hasEventPage } from '../../../lib/timeline/event-link';
import { summaryOf } from '../../../lib/timeline/event-page';
import { eventCard } from '../../../lib/timeline/og-card';
import type { EventRecord } from '../../../lib/timeline/payload';
import { siteEvents } from '../../../lib/timeline/site-data';

/** 事件页的分享卡片图：/og/e/年份-标题.jpg。 */
export function getStaticPaths() {
  return siteEvents().payloads.filter(hasEventPage).map((record) => ({ params: { key: eventLinkKey(record) }, props: { record } }));
}

let places: Record<string, { lon: number; lat: number }> | null = null;

export const GET: APIRoute = async ({ props }) => {
  const record = props.record as EventRecord;
  places ??= JSON.parse(readFileSync(join(process.cwd(), 'public/data/places.json'), 'utf8'));
  const marks = [...new Set([...record.places, ...(record.route?.stops ?? [])])]
    .filter((name) => places![name])
    .map((name) => ({ name, ...places![name] }));
  const jpg = await eventCard({ kicker: `${record.dynasty} · ${record.dateLabel}`, title: record.title, summary: summaryOf(record, 80), places: marks });
  return new Response(new Uint8Array(jpg), { headers: { 'Content-Type': 'image/jpeg' } });
};
