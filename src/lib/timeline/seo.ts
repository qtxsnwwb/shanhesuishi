/** 搜索引擎收录用的设置。
 *  - SITE_VERIFICATION：百度搜索资源平台、Google Search Console 给的「HTML 标签验证」代码（content 那一串），
 *    拿到后填进来、上线，再回平台点「验证」。没填的不输出。
 *  - INDEXNOW_KEY：IndexNow 协议的密钥（公开的，不是密码）；public/<密钥>.txt 里放同样内容，
 *    部署后由 scripts/seo/indexnow.mjs 把网站地图里的全部网址推送给必应等搜索引擎。 */
export const SITE_VERIFICATION: { google: string; baidu: string } = { google: '-Ntusp83803l6uYbJvmxnUPkD47al9oiu4ywL174x9w', baidu: '' };
export const INDEXNOW_KEY = 'defa7568832a1926a6d6807d36a20328';

/** 首页的标题和描述：搜索结果里显示的就是这两句，要让没听过站名的人也看得懂是什么。 */
export const HOME_TITLE = '山河岁时 · 中国历史时间轴与历史地图';
export const HOME_DESCRIPTION = '从远古到当代的中国历史时间轴：两千多件史事按年代排开，配历代地图、战役沙盘、帝王世系、人物和古今地名，白话讲述，注明史书出处，免费阅读。';

/** 结构化数据（JSON-LD）：告诉搜索引擎站名叫什么、这一页在网站的哪一层。 */
export const siteData = (site: string) => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: '山河岁时',
  url: new URL('/', site).href,
  description: HOME_DESCRIPTION,
  inLanguage: 'zh-CN',
});
export const breadcrumbData = (crumbs: ReadonlyArray<{ name: string; href?: string }>, site: string) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  // 最后一项是当前页，按规定可以不写网址。
  itemListElement: crumbs.map(({ name, href }, i) => ({ '@type': 'ListItem', position: i + 1, name, ...(href ? { item: new URL(href, site).href } : {}) })),
});
/** 放进 <script> 里：把 < 转义，免得内容里出现标签把脚本截断。 */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');
