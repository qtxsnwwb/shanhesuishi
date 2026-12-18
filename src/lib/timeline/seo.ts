/** 搜索引擎收录用的设置。
 *  - SITE_VERIFICATION：百度搜索资源平台、Google Search Console 给的「HTML 标签验证」代码（content 那一串），
 *    拿到后填进来、上线，再回平台点「验证」。没填的不输出。
 *  - INDEXNOW_KEY：IndexNow 协议的密钥（公开的，不是密码）；public/<密钥>.txt 里放同样内容，
 *    部署后由 scripts/seo/indexnow.mjs 把网站地图里的全部网址推送给必应等搜索引擎。 */
export const SITE_VERIFICATION: { google: string; baidu: string } = { google: '', baidu: '' };
export const INDEXNOW_KEY = 'defa7568832a1926a6d6807d36a20328';
