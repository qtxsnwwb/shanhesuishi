/** 检索时除了事件，还找出相关的页面：朝代总览、人物页、专题线，列在结果最前面。 */
import { canonicalPerson, otherNamesOf } from './people';
import { PERSON_PAGE_MIN_EVENTS, personPagePath } from './person-page';
import { PLACE_PAGE_MIN_EVENTS, placePagePath } from './place-page';
import { themePagePath } from './themes';

export type PageHit = { kind: '朝代' | '战役' | '人物' | '地点' | '专题'; name: string; href: string; note: string };

const PERSON_LIMIT = 6;
const PLACE_LIMIT = 4;

export function matchPages(
  query: string,
  cards: ReadonlyArray<{ people: string[]; places?: string[] }>,
  themes: ReadonlyArray<{ name: string }>,
  dynasties: readonly string[],
  battles: ReadonlyArray<{ name: string; href: string; note: string }> = [],
  /** 英日韩版：label 给出名字的译名（拿译名比对、显示），t 翻译说明文字；比对不分大小写。 */
  { label = (name: string) => name, t = (text: string, vars?: Record<string, string | number>) => (vars ? text.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key])) : text) }: {
    label?: (name: string) => string;
    t?: (text: string, vars?: Record<string, string | number>) => string;
  } = {},
): PageHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const has = (name: string) => name.includes(q) || label(name).toLowerCase().includes(q);
  const is = (name: string) => name === q || label(name).toLowerCase() === q;
  // 朝代：「唐」「唐朝」「明代」都算。
  const bare = q.replace(/[朝代]$/, '');
  const dynastyHits = dynasties.filter((name) => is(name) || name === bare)
    .map((name): PageHit => ({ kind: '朝代', name: label(name), href: `/d/${name}/`, note: t('朝代总览') }));

  // 人物：规范名或别名里含检索词，且有人物页（出现在两件以上事件里）。
  const counts = new Map<string, number>();
  cards.forEach((card) => new Set(card.people.map(canonicalPerson)).forEach((name) => counts.set(name, (counts.get(name) ?? 0) + 1)));
  const personHits = [...counts]
    .filter(([name, count]) => count >= PERSON_PAGE_MIN_EVENTS && [name, ...otherNamesOf(name)].some(has))
    .sort(([a, x], [b, y]) => Number([b, ...otherNamesOf(b)].some(is)) - Number([a, ...otherNamesOf(a)].some(is)) || y - x)
    .slice(0, PERSON_LIMIT)
    .map(([name, count]): PageHit => {
      const others = otherNamesOf(name);
      return { kind: '人物', name: label(name), href: personPagePath(name), note: `${others.length ? `${t('又作')}${others.map(label).join('、')} · ` : ''}${t('共 {n} 件', { n: count })}` };
    });

  // 地点：地名里含检索词，且有地点页（两件以上事件）；和检索词完全相同的排在前面。
  const placeCounts = new Map<string, number>();
  cards.forEach((card) => new Set(card.places ?? []).forEach((name) => placeCounts.set(name, (placeCounts.get(name) ?? 0) + 1)));
  const placeHits = [...placeCounts]
    .filter(([name, count]) => count >= PLACE_PAGE_MIN_EVENTS && has(name))
    .sort(([a, x], [b, y]) => Number(is(b)) - Number(is(a)) || y - x)
    .slice(0, PLACE_LIMIT)
    .map(([name, count]): PageHit => ({ kind: '地点', name: label(name), href: placePagePath(name), note: `${t('地点')} · ${t('共 {n} 件', { n: count })}` }));

  // 专题：专题名里含检索词。
  const themeHits = themes.filter((theme) => has(theme.name))
    .map((theme): PageHit => ({ kind: '专题', name: label(theme.name), href: themePagePath(theme.name), note: t('专题线') }));

  // 战役沙盘：战役名含检索词（「赤壁」「赤壁之战」都算），或检索词就是战役名去掉「之战」。
  const battleHits = battles.filter((battle) => has(battle.name) || q.includes(battle.name.replace(/之战$/, '')))
    .map((battle): PageHit => ({ kind: '战役', name: label(battle.name), href: battle.href, note: battle.note }));

  return [...dynastyHits, ...battleHits, ...personHits, ...placeHits, ...themeHits];
}
