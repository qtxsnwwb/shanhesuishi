// 繁体版的转换规则：构建出简体网站后，整站转一份到 /zh-hant/ 下（见 build-hant.mjs）。
// 网页、脚本、数据按同一套规则转换（台湾用词），彼此引用的人名、地名、事件编号转出来一致，不会对不上。
import * as OpenCC from 'opencc-js';

export const HANT_PREFIX = '/zh-hant';

const opencc = OpenCC.Converter({ from: 'cn', to: 'twp' });

/** 不转换、不加前缀、两版共用的地址：分享卡片图（图里的字是简体，文件名按简体）。 */
const SHARED = /\/og\/[^"'`\s)<>&]+/g;

/** 网址里编码过的中文：解开、转换、再编码，转出来和目录名一致。 */
const ENCODED_RUN = /(?:%[0-9A-Fa-f]{2})+/g;
const convertEncoded = (run) => {
  let text;
  try { text = decodeURIComponent(run); } catch { return run; }
  if (!/\p{Script=Han}/u.test(text)) return run;
  return encodeURIComponent(opencc(text));
};

/** 语言切换链接、对应页标注（带 data-i18n-keep）：五种语言各自的地址，转换时原样保留。 */
const KEEP = /<link [^>]*data-i18n-keep[^>]*>|<a [^>]*data-i18n-keep[^>]*>[^<]*<\/a>/g;

/** 把一段文字转成繁体（台湾用词）；分享卡片图的地址原样保留。prefix 给出时，站内地址同时加上繁体版前缀。 */
export function toHant(text, { prefix = false, site = '' } = {}) {
  const kept = [];
  const keep = (part) => `\u0000${kept.push(part) - 1}\u0000`;
  const protectedText = text.replace(KEEP, keep).replace(SHARED, keep).replace(ENCODED_RUN, convertEncoded);
  const converted = opencc(protectedText);
  return (prefix ? prefixPaths(converted, site) : converted).replace(/\u0000(\d+)\u0000/g, (_, index) => kept[Number(index)]);
}

/** 站内路径（未编码的中文路径）→ 繁体版路径。 */
export const hantPath = (path) => `${HANT_PREFIX}${toHant(path)}`;

/** 两版各自一份的路径开头：页面、脚本、数据、底图、画像。其余（图标、离线脚本、卡片图）两版共用。 */
const LOCAL = '(?:e|p|l|t|d|b|data|geo|portraits|gallery|compare|quiz|military|catalog|_astro)';
const QUOTE = '(["\'`]|&quot;|&#34;)';
const QUOTED_PATH = new RegExp(`${QUOTE}/(${LOCAL})(?=[/"'\`?#.&])`, 'g');
// 网页属性里指向首页的地址：href="/"、href="/?q=…"、href="/#…"。
const ROOT_ATTR = /(\s(?:href|action)=")\/(?=["?#])/g;
// 脚本里拼出来的首页地址：'/?…'、'/#…'（单独的 '/' 可能是分隔符，不动）。
const ROOT_LITERAL = /(["'`])\/(?=[?#])/g;

/** 已转成繁体的文字里，把站内地址都加上 /zh-hant 前缀。 */
export function prefixPaths(text, site) {
  let out = text.replace(QUOTED_PATH, `$1${HANT_PREFIX}/$2`).replace(ROOT_ATTR, `$1${HANT_PREFIX}/`).replace(ROOT_LITERAL, `$1${HANT_PREFIX}/`);
  if (site) {
    const origin = site.replace(/\/$/, '');
    const escaped = origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`${escaped}/(?!og/|zh-hant/)`, 'g'), `${origin}${HANT_PREFIX}/`);
  }
  return out;
}

/** 网页文件的相对路径（dist 下，如 e/755-安史之乱爆发/index.html）→ 页面地址（/e/755-安史之乱爆发/）。 */
export const pageUrlOf = (relative) => `/${relative.replace(/\\/g, '/').replace(/(^|\/)index\.html$/, '$1')}`;


/** 繁体版网页：<html lang> 改成繁体，语言切换里「当前」挪到繁体那项。 */
export function markHant(html) {
  return html
    .replace(/<html lang="[^"]*"/, '<html lang="zh-Hant-TW"')
    .replace(/ aria-current="true"/g, '')
    .replace(/(<a [^>]*data-lang-target="zh-Hant"[^>]*?)>/g, '$1 aria-current="true">');
}
