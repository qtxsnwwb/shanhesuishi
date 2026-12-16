import aliases from './people-aliases.json';

/** 人物别名表：规范名 → 其他写法（本名与庙号、不同称呼、不同译写）。
    md 的人物字段照写当时的称呼，人物线和「只看此人」按这张表把同一个人合在一起。 */
export const PEOPLE_ALIASES: Record<string, string[]> = aliases;

const canonicalOf = new Map<string, string>();
Object.entries(PEOPLE_ALIASES).forEach(([canonical, others]) => others.forEach((name) => canonicalOf.set(name, canonical)));

/** 一个写法对应的规范名；不在表里的就是它自己。 */
export const canonicalPerson = (name: string) => canonicalOf.get(name) ?? name;
/** 规范名之外的其他写法。 */
export const otherNamesOf = (canonical: string) => PEOPLE_ALIASES[canonical] ?? [];
/** 这件事是否涉及这个人（按规范名比较）。 */
export const involvesPerson = (people: string[], canonical: string) => people.some((name) => canonicalPerson(name) === canonical);
