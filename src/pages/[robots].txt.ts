import type { APIRoute, GetStaticPaths } from 'astro';

/** robots.txt：允许收录全站，并告诉搜索引擎网站地图在哪。和网站地图一样，只有设了 SITE_URL 才生成。 */
export const getStaticPaths: GetStaticPaths = () => (import.meta.env.SITE ? [{ params: { robots: 'robots' } }] : []);

export const GET: APIRoute = ({ site }) => new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', String(site)).href}\n`, {
  headers: { 'Content-Type': 'text/plain; charset=utf-8' },
});
