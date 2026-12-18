// 由构建好的简体网站（dist/）生成繁体版 dist/zh-hant/：在 astro build 之后运行（npm run build 已串上）。
// - 网页、脚本、样式、数据、底图：转成繁体（台湾用词），站内地址加 /zh-hant 前缀，目录名、文件名也转成繁体；
// - 人物画像、地形图：照原样复制（画像文件名按人名转成繁体）；
// - 分享卡片图、图标、离线脚本：两版共用，不复制；
// - 两版网页互标对应页（hreflang），语言切换链接指向另一版；网站地图补上繁体页。
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { HANT_PREFIX, hantPath, markLanguages, pageUrlOf, prefixPaths, toHant } from './hant-lib.mjs';

const DIST = 'dist';
const OUT = join(DIST, HANT_PREFIX.slice(1));
const site = process.env.SITE_URL || '';
const started = Date.now();

// 要转的范围：页面（各目录的 index.html 和 404.html）、/_astro、/data、/geo、/portraits。
const TOP_DIRS = new Set(['_astro', 'data', 'geo', 'portraits', 'e', 'p', 'l', 't', 'd', 'b', 'gallery', 'compare', 'quiz', 'military', 'catalog']);
const TOP_FILES = new Set(['index.html', '404.html']);
const TEXT = /\.(html|js|css|json)$/;
// 检索用的繁简对照表：键是繁体、值是简体，转了就坏了，原样复制。
const RAW = new Set(['data/search-t2s.json']);

const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path];
});

rmSync(OUT, { recursive: true, force: true });
const files = readdirSync(DIST).flatMap((name) => {
  const path = join(DIST, name);
  if (statSync(path).isDirectory()) return TOP_DIRS.has(name) ? walk(path) : [];
  return TOP_FILES.has(name) ? [path] : [];
});

const written = new Map();
let pages = 0;
for (const file of files) {
  const rel = relative(DIST, file).split(sep).join('/');
  const target = RAW.has(rel) ? rel : toHant(rel);
  const source = written.get(target);
  if (source) throw new Error(`繁体版路径重复：${rel} 与 ${source} 都转成 ${target}`);
  written.set(target, rel);
  const out = join(OUT, target);
  mkdirSync(dirname(out), { recursive: true });
  if (RAW.has(rel) || !TEXT.test(rel)) {
    copyFileSync(file, out);
    continue;
  }
  const text = readFileSync(file, 'utf8');
  let converted = prefixPaths(toHant(text), site);
  if (rel.endsWith('.html')) {
    const hans = pageUrlOf(rel);
    const hant = `${HANT_PREFIX}${toHant(hans)}`;
    if (!rel.endsWith('404.html')) {
      converted = markLanguages(converted, { hans, hant, site, isHant: true });
      writeFileSync(file, markLanguages(text, { hans, hant, site, isHant: false }));
    } else {
      converted = converted.replace(/<html lang="[^"]*"/, '<html lang="zh-Hant-TW"');
    }
    pages += 1;
  }
  writeFileSync(out, converted);
}

// 网站地图：每个简体页后面补上繁体页。
const sitemap = join(DIST, 'sitemap.xml');
if (existsSync(sitemap)) {
  const xml = readFileSync(sitemap, 'utf8').replace(/  <url><loc>([^<]+)<\/loc><\/url>\n/g, (line, loc) => {
    const url = new URL(loc);
    const hant = new URL(encodeURI(hantPath(decodeURI(url.pathname))), url.origin).href;
    return `${line}  <url><loc>${hant}</loc></url>\n`;
  });
  writeFileSync(sitemap, xml);
}

console.log(`繁体版：${pages} 个页面、${files.length} 个文件，用时 ${((Date.now() - started) / 1000).toFixed(1)} 秒`);
