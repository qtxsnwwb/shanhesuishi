// 检查战役沙盘译本：node scripts/i18n/check-battle.mjs <en|ja|ko> [战役名 …] [--file <译本路径>]
// 译本 src/i18n/<语言>/battles/<战役名>.json 是 src/battles/<战役名>.json 的整份译本，外加 placeNames（地名键 → 译名）。
// 只许译给读者看的文字：name、when、lead、note、keys[]、labels[].text、places.*.modern、sides[].name/strength/result、
// phases[].title/time/text、moves[].text、路线坐标点的 text、units[].text、marks[].text、wind.text。其余字段（地名键、坐标、阵营、颜色、视野）必须和原文一模一样。
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const args = process.argv.slice(2);
const fileIndex = args.indexOf('--file');
const file = fileIndex >= 0 ? args.splice(fileIndex, 2)[1] : null;
const [lang, ...only] = args;
if (!['en', 'ja', 'ko'].includes(lang)) { console.error('用法：node scripts/i18n/check-battle.mjs <en|ja|ko> [战役名 …] [--file 路径]'); process.exit(2); }

const TEXT_PATHS = [
  /^name$/, /^when$/, /^lead$/, /^note$/, /^keys\.\d+$/, /^labels\.\d+\.text$/, /^places\.[^.]+\.modern$/,
  /^sides\.\d+\.(name|strength|result)$/, /^phases\.\d+\.(title|time|text)$/, /^phases\.\d+\.moves\.\d+\.text$/,
  /^phases\.\d+\.moves\.\d+\.path\.\d+\.text$/, /^phases\.\d+\.(units|marks)\.\d+\.text$/, /^phases\.\d+\.wind\.text$/,
];
const isText = (path) => TEXT_PATHS.some((pattern) => pattern.test(path));
const HAN = /\p{Script=Han}/u;

function compare(original, translated, path, issues) {
  if (typeof original === 'string' && isText(path)) {
    if (typeof translated !== 'string' || !translated.trim()) issues.push(`${path}：没有译文`);
    else if (lang !== 'ja' && HAN.test(translated)) issues.push(`${path}：残留汉字「${translated.match(/\p{Script=Han}+/u)[0]}」`);
    return;
  }
  if (Array.isArray(original)) {
    if (!Array.isArray(translated) || translated.length !== original.length) { issues.push(`${path}：条数和原文不同`); return; }
    original.forEach((item, i) => compare(item, translated[i], path ? `${path}.${i}` : String(i), issues));
    return;
  }
  if (original && typeof original === 'object') {
    if (!translated || typeof translated !== 'object') { issues.push(`${path}：缺少`); return; }
    for (const key of Object.keys(original)) compare(original[key], translated[key], path ? `${path}.${key}` : key, issues);
    return;
  }
  if (original !== translated) issues.push(`${path}：不该改（原文 ${JSON.stringify(original)}）`);
}

const placeKeys = (battle) => {
  const keys = new Set(Object.keys(battle.places));
  battle.phases.forEach((phase) => {
    phase.moves.forEach((move) => move.path.forEach((point) => { if (typeof point === 'string') keys.add(point); }));
    phase.units.forEach((unit) => keys.add(unit.place));
    phase.marks.forEach((mark) => keys.add(mark.place));
  });
  return [...keys];
};

const names = only.length ? only : readdirSync('src/battles').map((name) => basename(name, '.json'));
let problems = 0;
let done = 0;
for (const name of names) {
  const path = file ?? join('src/i18n', lang, 'battles', `${name}.json`);
  if (!existsSync(path)) { if (only.length) { console.log(`${name}：还没有译本`); problems += 1; } continue; }
  const original = JSON.parse(readFileSync(join('src/battles', `${name}.json`), 'utf8'));
  let translated;
  try { translated = JSON.parse(readFileSync(path, 'utf8')); } catch (error) { console.log(`${name}：不是合法的 JSON（${error.message}）`); problems += 1; continue; }
  const issues = [];
  compare(original, translated, '', issues);
  const missing = placeKeys(original).filter((key) => !translated.placeNames?.[key]);
  if (missing.length) issues.push(`placeNames 缺：${missing.join('、')}`);
  if (lang !== 'ja') Object.entries(translated.placeNames ?? {}).filter(([, value]) => HAN.test(value)).forEach(([key]) => issues.push(`placeNames.${key}：残留汉字`));
  done += 1;
  if (issues.length) { problems += issues.length; console.log(`${name}：${issues.length} 处问题`); issues.slice(0, 20).forEach((issue) => console.log(`  ${issue}`)); }
}
console.log(`${lang}：检查了 ${done} 场，问题 ${problems} 处`);
process.exit(problems ? 1 : 0);
