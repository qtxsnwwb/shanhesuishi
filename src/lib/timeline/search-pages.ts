/** 检索时除了事件，还找出相关的页面：朝代总览、人物页、专题线，列在结果最前面。 */
import { canonicalPerson, otherNamesOf } from './people';
import { PERSON_PAGE_MIN_EVENTS, personPagePath } from './person-page';
import { PLACE_PAGE_MIN_EVENTS, placePagePath } from './place-page';
import type { SystemIndex } from './systems';
import { themePagePath } from './themes';

export type PageHit = { kind: '朝代' | '战役' | '制度' | '世系' | '都城' | '皇家园林' | '人物' | '地点' | '专题'; name: string; href: string; note: string };

const PERSON_LIMIT = 6;
const PLACE_LIMIT = 4;

export function matchPages(
  query: string,
  cards: ReadonlyArray<{ people: string[]; places?: string[] }>,
  themes: ReadonlyArray<{ name: string }>,
  dynasties: readonly string[],
  battles: ReadonlyArray<{ name: string; href: string; note: string }> = [],
  systems: SystemIndex = [],
): PageHit[] {
  const q = query.trim();
  if (!q) return [];
  // 朝代：「唐」「唐朝」「明代」都算。
  const bare = q.replace(/[朝代]$/, '');
  const dynastyHits = dynasties.filter((name) => name === q || name === bare)
    .map((name): PageHit => ({ kind: '朝代', name, href: `/d/${name}/`, note: '朝代总览' }));

  // 人物：规范名或别名里含检索词，且有人物页（出现在两件以上事件里）。
  const counts = new Map<string, number>();
  cards.forEach((card) => new Set(card.people.map(canonicalPerson)).forEach((name) => counts.set(name, (counts.get(name) ?? 0) + 1)));
  const personHits = [...counts]
    .filter(([name, count]) => count >= PERSON_PAGE_MIN_EVENTS && [name, ...otherNamesOf(name)].some((alias) => alias.includes(q)))
    .sort(([a, x], [b, y]) => Number([b, ...otherNamesOf(b)].includes(q)) - Number([a, ...otherNamesOf(a)].includes(q)) || y - x)
    .slice(0, PERSON_LIMIT)
    .map(([name, count]): PageHit => {
      const others = otherNamesOf(name);
      return { kind: '人物', name, href: personPagePath(name), note: `${others.length ? `又作${others.join('、')} · ` : ''}共 ${count} 件` };
    });

  // 地点：地名里含检索词，且有地点页（两件以上事件）；和检索词完全相同的排在前面。
  const placeCounts = new Map<string, number>();
  cards.forEach((card) => new Set(card.places ?? []).forEach((name) => placeCounts.set(name, (placeCounts.get(name) ?? 0) + 1)));
  const placeHits = [...placeCounts]
    .filter(([name, count]) => count >= PLACE_PAGE_MIN_EVENTS && name.includes(q))
    .sort(([a, x], [b, y]) => Number(b === q) - Number(a === q) || y - x)
    .slice(0, PLACE_LIMIT)
    .map(([name, count]): PageHit => ({ kind: '地点', name, href: placePagePath(name), note: `地点 · 共 ${count} 件` }));

  // 专题：专题名里含检索词。
  const themeHits = themes.filter((theme) => theme.name.includes(q))
    .map((theme): PageHit => ({ kind: '专题', name: theme.name, href: themePagePath(theme.name), note: '专题线' }));

  // 战役沙盘：战役名含检索词（「赤壁」「赤壁之战」都算），或检索词就是战役名去掉「之战」。
  const battleHits = battles.filter((battle) => battle.name.includes(q) || q.includes(battle.name.replace(/之战$/, '')))
    .map((battle): PageHit => ({ kind: '战役', name: battle.name, href: battle.href, note: battle.note }));

  // 制度图解：检索词是专题名，或是图里的机构、考试、税目、军队名，直接跳到那一期。
  const systemHits = systems.flatMap((system): PageHit[] => {
    const kind = system.kind ?? '制度';
    const label = { 制度: '制度图解', 世系: '帝王世系', 都城: '都城布局', 皇家园林: '都城布局' }[kind];
    if (system.name.includes(q)) return [{ kind, name: system.name, href: system.start && system.start > 1 ? `${system.href}#${system.start}` : system.href, note: label }];
    // 先找同名的，再找包含检索词的（搜「庶吉士」也能到「选庶吉士」）。
    const found = system.words[q] ?? (q.length >= 2 ? Object.entries(system.words).find(([word]) => word.includes(q))?.[1] : undefined);
    return found ? [{ kind, name: system.name, href: `${system.href}#${found[0]}`, note: `${label} · ${found[1]}` }] : [];
  });

  // 和检索词同名的地点（搜「洛阳」）排在都城、制度前面，名字只是沾边的排在后面。
  const samePlace = placeHits.filter((hit) => hit.name === q);
  return [...dynastyHits, ...samePlace, ...systemHits, ...battleHits, ...personHits, ...placeHits.filter((hit) => hit.name !== q), ...themeHits];
}
