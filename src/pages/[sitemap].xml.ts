import type { APIRoute, GetStaticPaths } from 'astro';
import { siteEvents } from '../lib/timeline/site-data';
import { absoluteUrl, sitePaths } from '../lib/timeline/sitemap';

/** 网站地图 /sitemap.xml：只有构建时设了 SITE_URL（网站的正式域名）才生成，没有域名时不输出这个文件。 */
export const getStaticPaths: GetStaticPaths = () => (import.meta.env.SITE ? [{ params: { sitemap: 'sitemap' } }] : []);

export const GET: APIRoute = ({ site }) => {
  const urls = sitePaths(siteEvents().payloads).map((path) => `  <url><loc>${absoluteUrl(path, String(site))}</loc></url>`);
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
