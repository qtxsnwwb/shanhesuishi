// 检查正文译稿：node scripts/i18n/check-translation.mjs <语言 en|ja|ko> [朝代 …]
// 译稿放在 src/i18n/<语言>/eras/<朝代>.md，和 src/eras/<朝代>.md 一一对应，格式：
//
//   ## 755-安史之乱爆发          ← 事件标记：年份-中文标题，与网址里的一致（公元前为负数）
//   标题：The An Lushan Rebellion
//
//   #### 背景
//   （段落，段与段空一行）
//   #### 事件经过
//   #### 历史影响
//
// 检查：每件事都有、顺序一致、没有多出来的；三节都有内容、段落数和原文一样；英文、韩文里不残留汉字（韩文括注的除外）。
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

// 只查一批：--part <译稿文件> --keys <事件标记清单，一行一个>（分批翻译时用）。
const args = process.argv.slice(2);
const option = (name) => { const index = args.indexOf(name); return index >= 0 ? args.splice(index, 2)[1] : null; };
const partFile = option('--part');
const keysFile = option('--keys');
const [lang, ...only] = args;
if (!['en', 'ja', 'ko'].includes(lang)) {
  console.error('用法：node scripts/i18n/check-translation.mjs <en|ja|ko> [朝代 …]');
  process.exit(2);
}

/** 中文原文：按年份、标题列出事件和各节段落数。 */
export function sourceEvents(text) {
  const events = [];
  let year = null;
  for (const block of text.split(/^## /m).slice(1)) {
    const [heading, ...rest] = block.split('\n');
    const number = Number(heading.match(/\d+/)?.[0]);
    year = heading.includes('公元前') ? -number : number;
    for (const eventBlock of rest.join('\n').split(/^### /m).slice(1)) {
      const [title, ...body] = eventBlock.split('\n');
      const content = body.join('\n');
      const paragraphs = (name) => (content.match(new RegExp(`#### ${name}\\s*\\n([\\s\\S]*?)(?=\\n#### |$)`))?.[1] ?? '').trim().split(/\n\s*\n/).filter(Boolean).length;
      events.push({ key: `${year}-${title.trim()}`, sections: [paragraphs('背景'), paragraphs('事件经过'), paragraphs('历史影响')] });
    }
  }
  return events;
}

/** 译稿：事件标记 → 标题、三节段落。 */
export function translatedEvents(text) {
  const map = new Map();
  for (const block of text.split(/^## /m).slice(1)) {
    const [key, ...rest] = block.split('\n');
    const content = rest.join('\n');
    const title = content.match(/^标题：(.+)$/m)?.[1]?.trim() ?? '';
    const section = (name) => (content.match(new RegExp(`#### ${name}\\s*\\n([\\s\\S]*?)(?=\\n#### |$)`))?.[1] ?? '').trim().split(/\n\s*\n/).filter(Boolean);
    map.set(key.trim(), { title, sections: [section('背景'), section('事件经过'), section('历史影响')] });
  }
  return map;
}

const HAN = /\p{Script=Han}/u;
const dynasties = only.length ? only : readdirSync('src/eras').filter((name) => name.endsWith('.md')).map((name) => basename(name, '.md'));
let problems = 0;
let done = 0;
let total = 0;
for (const dynasty of dynasties) {
  const wanted = keysFile ? new Set(readFileSync(keysFile, 'utf8').split('\n').map((line) => line.trim()).filter(Boolean)) : null;
  const source = sourceEvents(readFileSync(join('src/eras', `${dynasty}.md`), 'utf8')).filter((event) => !wanted || wanted.has(event.key));
  total += source.length;
  const path = partFile ?? join('src/i18n', lang, 'eras', `${dynasty}.md`);
  if (!existsSync(path)) {
    if (only.length || partFile) { console.log(`${dynasty}：还没有译稿`); problems += 1; }
    continue;
  }
  const translated = translatedEvents(readFileSync(path, 'utf8'));
  const issues = [];
  const keys = new Set(source.map((event) => event.key));
  source.forEach(({ key, sections }) => {
    const hit = translated.get(key);
    if (!hit) { issues.push(`缺：${key}`); return; }
    done += 1;
    if (!hit.title) issues.push(`${key}：没有标题`);
    hit.sections.forEach((paragraphs, index) => {
      const name = ['背景', '事件经过', '历史影响'][index];
      if (!paragraphs.length) issues.push(`${key}：${name}是空的`);
      else if (paragraphs.length !== sections[index]) issues.push(`${key}：${name}段落数 ${paragraphs.length}，原文 ${sections[index]}`);
    });
    if (lang !== 'ja') {
      // 韩文可以在括号里注汉字（如 사기(史記)），括号里的不算。
      const text = [hit.title, ...hit.sections.flat()].join('\n').replace(lang === 'ko' ? /[(（][^)）]*[)）]/g : /$^/g, '');
      const leftover = text.match(/\p{Script=Han}+/gu);
      if (leftover && HAN.test(text)) issues.push(`${key}：残留汉字 ${[...new Set(leftover)].slice(0, 5).join('、')}`);
    }
  });
  [...translated.keys()].filter((key) => !keys.has(key)).forEach((key) => issues.push(`多出：${key}`));
  const order = source.map((event) => event.key).filter((key) => translated.has(key));
  if (order.join('\n') !== [...translated.keys()].filter((key) => keys.has(key)).join('\n')) issues.push('事件顺序和原文不一致');
  if (issues.length) {
    problems += issues.length;
    console.log(`${dynasty}：${issues.length} 处问题`);
    issues.slice(0, 30).forEach((issue) => console.log(`  ${issue}`));
  }
}
console.log(`${lang}：已译 ${done}/${total} 件，问题 ${problems} 处`);
process.exit(problems ? 1 : 0);
