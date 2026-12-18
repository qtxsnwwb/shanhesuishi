/**
 * 人物形象图第一步：列出全部有人物页的人物，附上别名和在本站出现的年代，供后面在公开图库里按年代核对。
 * 用法：node scripts/portraits/people.mjs <输出目录>   （需先构建，读 dist/data/search-cards.json）
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
const cards = JSON.parse(readFileSync('dist/data/search-cards.json', 'utf8'));
const aliases = JSON.parse(readFileSync('src/lib/timeline/people-aliases.json', 'utf8'));
const canonical = new Map();
for (const [name, others] of Object.entries(aliases)) for (const other of others) canonical.set(other, name);
const people = new Map();
for (const card of cards) {
  for (const raw of new Set(card.people.map((name) => canonical.get(name) ?? name))) {
    const entry = people.get(raw) ?? { name: raw, aliases: aliases[raw] ?? [], first: card.year, last: card.year, count: 0, dynasties: new Set() };
    entry.first = Math.min(entry.first, card.year);
    entry.last = Math.max(entry.last, card.year);
    entry.count += 1;
    entry.dynasties.add(card.dynasty);
    people.set(raw, entry);
  }
}
const list = [...people.values()].filter((entry) => entry.count >= 2)
  .map((entry) => ({ ...entry, dynasties: [...entry.dynasties], modern: entry.first >= 1912 }))
  .sort((a, b) => b.count - a.count);
writeFileSync(join(out, 'people.json'), JSON.stringify(list, null, 1));
console.log(`人物 ${list.length}，其中近现代 ${list.filter((entry) => entry.modern).length}`);
