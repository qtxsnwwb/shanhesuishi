import type { APIRoute } from 'astro';
import { pinyin } from 'pinyin-pro';
import { dynastyCatalog } from '../../lib/timeline/catalog';
import { otherNamesOf } from '../../lib/timeline/people';
import { PERSON_PAGE_MIN_EVENTS, personIndex } from '../../lib/timeline/person-page';
import { PLACE_PAGE_MIN_EVENTS, placeIndex } from '../../lib/timeline/place-page';
import type { PinyinTerm } from '../../lib/timeline/search-normalize';
import { siteEvents } from '../../lib/timeline/site-data';
import { THEMES } from '../../lib/timeline/themes';

/** 史书里的特殊读音，拼音库按常用读音会读错。 */
const READINGS: Record<string, string[]> = {
  单于: ['chan', 'yu'], 冒顿: ['mo', 'du'], 可汗: ['ke', 'han'], 吐蕃: ['tu', 'bo'], 龟兹: ['qiu', 'ci'],
  月氏: ['yue', 'zhi'], 大宛: ['da', 'yuan'], 阏氏: ['yan', 'zhi'], 吐谷浑: ['tu', 'yu', 'hun'], 番禺: ['pan', 'yu'],
};

function syllables(text: string, person: boolean): string[] {
  const chars = [...text];
  const result = pinyin(text, { toneType: 'none', type: 'array', surname: person ? 'head' : 'off', nonZh: 'removed' }) as string[];
  if (result.length !== chars.length) return result;
  for (const [word, reading] of Object.entries(READINGS)) {
    for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
      const start = [...text.slice(0, at)].length;
      reading.forEach((syllable, i) => { result[start + i] = syllable; });
    }
  }
  return result;
}

const term = (text: string, kind: string): PinyinTerm => {
  const parts = syllables(text, kind === '人物').map((part) => part.replace('ü', 'v'));
  return [text, parts.join(''), parts.map((part) => part[0]).join(''), kind];
};

/** 检索用：人名（含别名）、地名、朝代、专题的拼音，拉丁字母检索时据此提示中文。 */
export const GET: APIRoute = () => {
  const records = siteEvents().payloads;
  const terms: PinyinTerm[] = [];
  const seen = new Set<string>();
  const add = (text: string, kind: string) => {
    if (seen.has(`${kind}:${text}`)) return;
    seen.add(`${kind}:${text}`);
    terms.push(term(text, kind));
  };
  const presentDynasties = new Set(records.map((record) => record.dynasty));
  dynastyCatalog.filter((name) => presentDynasties.has(name)).forEach((name) => add(name, '朝代'));
  for (const [name, events] of personIndex(records)) {
    if (events.length < PERSON_PAGE_MIN_EVENTS) continue;
    add(name, '人物');
    otherNamesOf(name).forEach((alias) => add(alias, '人物'));
  }
  const places = placeIndex(records);
  for (const [name, events] of places) if (events.length >= PLACE_PAGE_MIN_EVENTS) add(name, '地点');
  THEMES.forEach((theme) => add(theme.name, '专题'));
  return new Response(JSON.stringify(terms), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
