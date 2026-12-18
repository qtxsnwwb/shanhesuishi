// 人物形象图补充：维基数据里没挂画像的人，到维基共享资源上几部古代画册的分类里按文件名找。
// 用法：node scripts/portraits/albums.mjs <工作目录>
// 读 <工作目录>/people.json、selected.json；写 album-candidates.json（候选，人工看过缩略图再并入）。
// 画册：《晚笑堂画传》《三才图会》《历代古人像赞》《南薰殿图像》，都是明清刻本或宫廷旧藏，属公有领域；仍逐张查许可。
import { readFileSync, writeFileSync } from 'node:fs';
import * as OpenCC from 'opencc-js';
import { pinyin } from 'pinyin-pro';

const W = process.argv[2];
const people = JSON.parse(readFileSync(`${W}/people.json`, 'utf8'));
const selected = JSON.parse(readFileSync(`${W}/selected.json`, 'utf8'));
const exclude = new Set(JSON.parse(readFileSync('scripts/portraits/exclude.json', 'utf8')).names);
const toSimple = OpenCC.Converter({ from: 't', to: 'cn' });
const CATEGORIES = ['晚笑堂畫傳', '晚笑堂竹莊畫傳', '晚笑堂竹莊画傳', 'Wan hsiao tang', '三才圖會', 'Sancai Tuhui', 'Images from Sancai Tuhui', '歷代古人像贊', '歷代古人像讚', '南薰殿尊藏圖像目'];
const UA = { 'User-Agent': 'history-timeline-portraits/0.1' };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function api(params) {
  const url = `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ format: 'json', ...params })}`;
  for (let i = 0; i < 6; i += 1) {
    try {
      const response = await fetch(url, { headers: UA });
      if (response.ok) return response.json();
    } catch { /* 网络不稳，重试 */ }
    await sleep(5000 + i * 8000);
  }
  throw new Error(`请求失败：${url}`);
}

/** 分类下的全部文件，子分类下钻一层。 */
async function filesIn(category, depth = 1) {
  const files = [];
  let cont = {};
  do {
    const data = await api({ action: 'query', list: 'categorymembers', cmtitle: `Category:${category}`, cmlimit: '500', cmtype: depth ? 'file|subcat' : 'file', ...cont });
    for (const member of data.query.categorymembers) {
      if (member.ns === 6) files.push(member.title.replace(/^File:/, ''));
      else if (member.ns === 14 && depth) files.push(...await filesIn(member.title.replace(/^Category:/, ''), depth - 1));
    }
    cont = data.continue ?? {};
    await sleep(800);
  } while (cont.cmcontinue);
  return files;
}

const all = new Set();
for (const category of CATEGORIES) {
  const files = await filesIn(category);
  files.forEach((file) => all.add(file));
  console.log(category, files.length);
}
const rasters = [...all].filter((file) => /\.(jpe?g|png|tiff?)$/i.test(file));

// 还没有画像、也没被人工剔除过的人，规范名和别名都拿来对文件名。
const wanted = people.filter((person) => !person.modern && !selected[person.name] && !exclude.has(person.name));
const candidates = {};
// 文件名只是拼音人名（如「Di Renjie.jpg」）的，按拼音完全相同来对；同音的不止一人时不认。
const byPinyin = new Map();
// 同音按全部人物算（已有画像的也算），免得「Xiao Yu」被对到萧裕而其实是萧瑀。
for (const person of people) {
  const key = pinyin(person.name, { toneType: 'none', surname: 'head', separator: '' }).replace(/ü/g, 'v');
  byPinyin.set(key, byPinyin.has(key) ? null : person);
}
const wantedNames = new Set(wanted.map((person) => person.name));
for (const file of rasters) {
  const core = file.replace(/\.[a-z]+$/i, '').replace(/\s*\(cropped\)/i, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!/^[A-Za-z][A-Za-z '\-]+$/.test(core)) continue;
  const person = byPinyin.get(core.toLowerCase().replace(/[^a-z]/g, ''));
  if (person && wantedNames.has(person.name)) (candidates[person.name] ??= []).push(file);
}
for (const file of rasters) {
  const title = toSimple(file.replace(/\.[a-z]+$/i, ''));
  for (const person of wanted) {
    const names = [person.name, ...person.aliases].filter((name) => [...name].length >= 2);
    const hit = names.find((name) => title.includes(name));
    if (!hit) continue;
    // 两个字的名字容易撞上别的词（如「张良」在「张良弼」里），前后紧挨着汉字时不算。
    const at = title.indexOf(hit);
    const before = title[at - 1] ?? '';
    const after = title[at + hit.length] ?? '';
    if ([...hit].length === 2 && (/\p{Script=Han}/u.test(before) && !/[像图圖之]/.test(before) || /\p{Script=Han}/u.test(after) && !/[像图圖公王帝]/.test(after))) continue;
    (candidates[person.name] ??= []).push(file);
  }
}

// 每人挑一张：查许可，只要公有领域或 CC0。
const out = {};
for (const [name, files] of Object.entries(candidates)) {
  const data = await api({ action: 'query', titles: files.slice(0, 5).map((file) => `File:${file}`).join('|'), prop: 'imageinfo', iiprop: 'extmetadata|size|mime' });
  const pages = Object.values(data.query.pages);
  const ok = pages.find((page) => {
    const info = page.imageinfo?.[0];
    const license = info?.extmetadata?.LicenseShortName?.value ?? '';
    return info && /public domain|pd|cc0/i.test(license) && info.height >= 150 && /jpeg|png|tiff/.test(info.mime);
  });
  if (ok) {
    const info = ok.imageinfo[0];
    out[name] = { file: ok.title.replace(/^File:/, ''), license: info.extmetadata.LicenseShortName.value, desc: info.extmetadata.ImageDescription?.value ?? '', artist: '', categories: info.extmetadata.Categories?.value ?? '', object: '', mime: info.mime, width: info.width, height: info.height, album: true };
  }
  await sleep(600);
}
writeFileSync(`${W}/album-candidates.json`, JSON.stringify(out, null, 1));
console.log('画册文件', rasters.length, '对上的人', Object.keys(candidates).length, '许可可用', Object.keys(out).length);
