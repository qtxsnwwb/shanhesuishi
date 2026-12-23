import { describe, expect, it } from 'vitest';
import { LINEAGES, checkLineage, layoutLineage, lineageIndex, lineagesForPerson, siteNameOf } from '../../src/lib/timeline/lineages';
import { matchPages } from '../../src/lib/timeline/search-pages';
import { canonicalPerson } from '../../src/lib/timeline/people';
import { personIndex } from '../../src/lib/timeline/person-page';
import { siteEvents } from '../../src/lib/timeline/site-data';
import reigns from '../../src/lib/timeline/reigns.json';

describe('帝王世系数据', () => {
  LINEAGES.forEach((lineage) => {
    it(`${lineage.name}：父子关系、在位先后、与前一位的关系都对得上`, () => {
      expect(checkLineage(lineage)).toEqual([]);
      expect(JSON.stringify(lineage)).not.toMatch(/TODO|待查/);
    });
    it(`${lineage.name}：卡片不重叠`, () => {
      const { cards, edges } = layoutLineage(lineage);
      // 隔代的虚线不从别人的卡片底下穿过
      edges.forEach(({ from, to }) => cards.filter((card) => card.row > from.row && card.row < to.row).forEach((card) => {
        expect(Math.abs(card.x - to.x), `${to.person.id} 的线压住 ${card.person.id}`).toBeGreaterThanOrEqual(0.5);
      }));
      expect(cards.length).toBe(lineage.people.length);
      cards.forEach((a, i) => cards.slice(i + 1).forEach((b) => {
        if (a.row === b.row) expect(Math.abs(a.x - b.x), `${a.person.id} 与 ${b.person.id}`).toBeGreaterThanOrEqual(0.999);
      }));
    });
  });
  it('序号不重复', () => { expect(new Set(LINEAGES.map((lineage) => lineage.order)).size).toBe(LINEAGES.length); });
  it('在位年份和首页的「当朝帝王」不打架', () => {
    // 年号从即位当年或次年算起，到下台那年为止，两头各容一年。
    const issues = LINEAGES.flatMap((lineage) => lineage.people.filter((person) => !person.link).flatMap((person) => {
      const rows = reigns.filter((row) => lineage.dynasties.includes(row.dynasty) && [lineage.prefix + person.title, person.name, person.person].includes(row.ruler));
      const own = lineage.reigns.filter((reign) => reign.id === person.id && reign.from !== null);
      if (!rows.length || !own.length) return [];
      const [from, to] = [Math.min(...own.map((reign) => reign.from!)), Math.max(...own.map((reign) => reign.to!))];
      const [start, end] = [Math.min(...rows.map((row) => row.start)), Math.max(...rows.map((row) => row.end))];
      return start < from - 1 || end > to + 1 ? [`${lineage.name}${person.title}：世系 ${from}–${to}，年号 ${start}–${end}`] : [];
    }));
    expect(issues).toEqual([]);
  });
  it('对上的站内人物年代相符，没有认错同名的人', () => {
    const people = personIndex(siteEvents().payloads);
    const issues = LINEAGES.flatMap((lineage) => lineage.people.filter((person) => !person.link).flatMap((person) => {
      const name = siteNameOf(lineage, person, people);
      const own = lineage.reigns.filter((reign) => reign.id === person.id && reign.from !== null);
      if (person.person && !people.has(canonicalPerson(person.person))) return [`${lineage.name}${person.title}：站内没有「${person.person}」`];
      if (!name || !own.length) return [];
      const years = people.get(name)!.map((event) => event.year);
      return Math.max(...years) < own[0].from! - 60 || Math.min(...years) > own[own.length - 1].to! + 5 ? [`${lineage.name}${person.title} → ${name} ${Math.min(...years)}–${Math.max(...years)}`] : [];
    }));
    expect(issues).toEqual([]);
  });
  it('搜帝王名字能到世系图，人物也能反查', () => {
    const index = lineageIndex();
    expect(matchPages('唐宣宗', [], [], [], [], index)).toContainEqual(expect.objectContaining({ kind: '世系', name: '唐朝世系' }));
    const known = personIndex(siteEvents().payloads);
    expect(lineagesForPerson('李恒', known)).toEqual([]); // 站内的李恒是元军将领，不是唐穆宗
    expect(lineagesForPerson('孝武帝', known).map(({ lineage }) => lineage.name)).toEqual(['北魏', '东魏西魏']);
    expect(lineagesForPerson('唐太宗', known)).toEqual([expect.objectContaining({ step: 2 })]);
    expect(lineagesForPerson('武则天', known)).toEqual([expect.objectContaining({ step: 6 })]);
  });
});
