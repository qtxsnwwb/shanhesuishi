import type { APIRoute } from 'astro';
import { siteCard } from '../../lib/timeline/og-card';

/** 网站的分享卡片图：首页、目录、朝代、专题、地点、画廊等页面共用。 */
export const GET: APIRoute = async () => new Response(new Uint8Array(await siteCard()), { headers: { 'Content-Type': 'image/jpeg' } });
