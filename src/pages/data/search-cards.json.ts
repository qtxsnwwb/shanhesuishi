import type { APIRoute } from 'astro';
import { toCard } from '../../lib/timeline/payload';
import { siteEvents } from '../../lib/timeline/site-data';

/** 检索用：全部事件的卡片字段，按时间顺序，一个请求拉齐。 */
export const GET: APIRoute = () => new Response(JSON.stringify(siteEvents().payloads.map(toCard)), {
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
});
