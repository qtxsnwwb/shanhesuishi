/** 帝王世系：带着全部数据，只在构建时和测试里用。 */
import type { Lineage, LineagePerson } from './lineage-model';
import { canonicalPerson } from './people';
import type { SystemIndex } from './systems';

export * from './lineage-model';

const files = import.meta.glob('../../lineages/*.json', { eager: true, import: 'default' }) as Record<string, Lineage>;
export const LINEAGES: Lineage[] = Object.values(files).sort((a, b) => a.order - b.order);
export const lineagePath = (name: string, step?: number) => `/s/${name}/${step ? `#${step}` : ''}`;
export const lineagesForDynasty = (dynasty: string) => LINEAGES.filter((lineage) => lineage.dynasties.includes(dynasty));

/** 一个人在站内史事里用的名字：先看写明的，再试「朝代 + 称号」和姓名；都没有就是 null。 */
export function siteNameOf(lineage: Lineage, person: LineagePerson, known: { has(name: string): boolean }): string | null {
  const tries = [person.person, lineage.prefix + person.title, person.name, person.title.length > 2 ? person.title : undefined];
  return tries.flatMap((name) => (name ? [canonicalPerson(name)] : [])).find((name) => known.has(name)) ?? null;
}
/** 这个人（站内规范名）在哪几张世系图里、第几次即位。known 是站内全部人物：同名不同人（元将李恒与唐穆宗李恒）要靠它分清。 */
export function lineagesForPerson(name: string, known: { has(name: string): boolean }): Array<{ lineage: Lineage; step: number }> {
  return LINEAGES.flatMap((lineage) => {
    const person = lineage.people.find((item) => !item.link && siteNameOf(lineage, item, known) === name);
    return person ? [{ lineage, step: lineage.reigns.findIndex((reign) => reign.id === person.id) + 1 }] : [];
  });
}
/** 检索用：搜「唐世系」「世系」「唐宣宗」能到那张图的那一位。 */
export const lineageIndex = (): SystemIndex => LINEAGES.map((lineage) => ({
  name: lineage.title,
  href: lineagePath(lineage.name),
  kind: '世系',
  words: Object.fromEntries(lineage.people.filter((person) => !person.link).flatMap((person) => {
    const step = lineage.reigns.findIndex((reign) => reign.id === person.id) + 1;
    return [...new Set([lineage.prefix + person.title, person.name ?? ''])].filter((word) => word.length >= 2).map((word) => [word, [step, `第 ${step} 次即位`] as [number, string]]);
  })),
}));
