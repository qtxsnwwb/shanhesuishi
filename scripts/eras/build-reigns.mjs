// 帝王与年号对照表：src/lib/timeline/reigns.json。
// 来源：中文维基百科「中国年号列表」（据李崇智《中国历代年号考》整理），只取时空柱上各朝代的正统一系；
// 分裂时期按《资治通鉴》的纪年取主线：三国用曹魏，南北朝用南朝，五代用梁唐晋汉周。
// 注意：reigns.json 里新君沿用旧年号的几处（唐中宗神龙、唐哀帝天祐，五代的乾化、天福、乾祐、显德）是人工订正的，重新生成后要补回来；单元测试会查。
// 用法：node scripts/eras/build-reigns.mjs   （需要联网；结果提交进仓库，构建时不联网）
import { writeFileSync } from 'node:fs';
import * as OpenCC from 'opencc-js';

const convert = OpenCC.Converter({ from: 't', to: 'cn' });
// 年号里的「乾」（乾封、乾元、乾隆……）不是「干」，转简体时保留。
const toSimple = (text) => convert(text.replace(/乾/g, '\uE000')).replace(/\uE000/g, '乾');
// 时空柱上的朝代 → 维基百科年号表的标题（繁简都认，比较时先转简体）。
const TABLES = {
  西汉: ['西汉', '新朝', '更始'],
  东汉: ['东汉'],
  三国: ['曹魏'],
  西晋: ['西晋'],
  东晋: ['东晋'],
  刘宋: ['宋'],
  南齐: ['齐'],
  南梁: ['梁'],
  南陈: ['陈'],
  隋: ['隋朝'],
  唐: ['唐朝', '武周'],
  五代: ['后梁', '后唐', '后晋', '后汉', '后周'],
  北宋: ['北宋'],
  南宋: ['南宋'],
  元: ['元朝'],
  明: ['明朝'],
  清: ['清朝'],
};
// 表头里的帝王有时写本名，换成通行的称呼。
const RULER_NAMES = { 武曌: '武则天' };

const url = 'https://zh.wikipedia.org/w/api.php?action=parse&page=%E4%B8%AD%E5%9B%BD%E5%B9%B4%E5%8F%B7%E5%88%97%E8%A1%A8&prop=wikitext&format=json&formatversion=2';
let text = '';
for (let i = 0; i < 5 && !text; i += 1) {
  try {
    const response = await fetch(url, { headers: { 'User-Agent': 'history-timeline-eras/0.1' } });
    if (response.ok) text = (await response.json()).parse.wikitext;
  } catch { /* 网络不稳，重试 */ }
  if (!text) await new Promise((resolve) => setTimeout(resolve, 8000));
}
if (!text) throw new Error('取不到维基百科的年号列表');

const linkText = (wiki) => wiki.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\{\{[^}]*\}\}/g, '').replace(/-\{([^}]*)\}-/g, '$1').trim();
const year = (match) => (match[1] ? -Number(match[2]) : Number(match[2]));

const reigns = [];
// 按表切开：每张表从「{|」到「|}」，标题行「|+ '''[[唐朝]]年號'''」。
for (const table of text.split(/\n\{\|/).slice(1)) {
  const caption = table.match(/\|\+\s*'''续?\[\[([^\]|]+)(?:\|([^\]]+))?\]\]年[号號]'''/);
  if (!caption) continue;
  const title = toSimple(caption[2] ?? caption[1]);
  const dynasty = Object.entries(TABLES).find(([, titles]) => titles.includes(title))?.[0];
  if (!dynasty) continue;
  let ruler = '';
  for (const line of table.split('\n|}')[0].split('\n')) {
    const head = line.match(/^!colspan=\d+\|\s*(.+)$/);
    if (head) {
      // 「[[李渊|唐高祖]]李淵（在位……）」取链接显示的帝号；「唐中宗李顯」「魏文帝[[曹丕]]」取开头的帝号。
      const body = head[1].split(/[（(]/)[0];
      const first = body.match(/^\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/);
      const plain = toSimple(linkText(body));
      ruler = first ? toSimple(first[1]) : (plain.match(/^(.+?(?:帝|宗|祖|王|侯|公|主|后|君))/)?.[1] ?? plain);
      ruler = (RULER_NAMES[ruler] ?? ruler).replace(/^\[+/, ''); // 维基表格偶有残留的「[[」
      continue;
    }
    const row = line.match(/^\|(?!-|\+|\})(.+?)\|\|(.+?)\|\|/);
    if (!row || !ruler) continue;
    const era = toSimple(linkText(row[1]));
    const years = [...row[2].matchAll(/(前)?(\d+)年/g)];
    if (!era || !years.length || /原定|未行/.test(row[2])) continue;
    const start = year(years[0]);
    const end = years.length > 1 ? year(years[years.length - 1]) : start;
    reigns.push({ dynasty, ruler, era, start, end });
  }
}
reigns.sort((a, b) => a.start - b.start);
writeFileSync('src/lib/timeline/reigns.json', `${JSON.stringify(reigns, null, 1)}\n`);
console.log('年号', reigns.length, Object.entries(TABLES).map(([d]) => `${d}:${reigns.filter((r) => r.dynasty === d).length}`).join(' '));
