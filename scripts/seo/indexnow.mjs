// 部署后把网站地图里的全部网址推送给支持 IndexNow 的搜索引擎（必应、Yandex、Naver、Seznam 等）。
// 用法：node scripts/seo/indexnow.mjs   （读 dist/sitemap.xml；需要构建时设了 SITE_URL）
import { readFileSync } from 'node:fs';

const key = readFileSync('src/lib/timeline/seo.ts', 'utf8').match(/INDEXNOW_KEY = '([0-9a-f]+)'/)?.[1];
const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!key || urls.length === 0) {
  console.log('没有密钥或网站地图为空，跳过。');
  process.exit(0);
}
const host = new URL(urls[0]).host;
for (let i = 0; i < urls.length; i += 10000) {
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key, keyLocation: `https://${host}/${key}.txt`, urlList: urls.slice(i, i + 10000) }),
  });
  console.log(`IndexNow：提交 ${Math.min(10000, urls.length - i)} 个网址，返回 ${response.status}`);
}
