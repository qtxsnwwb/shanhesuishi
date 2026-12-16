import type { APIRoute } from 'astro';
import { toSearchBody } from '../../lib/timeline/payload';
import { siteEvents } from '../../lib/timeline/site-data';

/** 检索用：全部事件的正文（背景与经过），id → 正文，一个请求拉齐。 */
export const GET: APIRoute = () => new Response(JSON.stringify(toSearchBody(siteEvents().payloads)), {
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
});
