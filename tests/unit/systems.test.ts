import { describe, expect, it } from 'vitest';
import { siteEvents } from '../../src/lib/timeline/site-data';
import { matchPages } from '../../src/lib/timeline/search-pages';
import { SYSTEM_TOPICS, checkSystem, systemIndex } from '../../src/lib/timeline/systems';
import { THEMES } from '../../src/lib/timeline/themes';

describe('制度图解数据', () => {
  const titles = new Set(siteEvents().payloads.map((record) => record.title));
  const themes = new Set(THEMES.map((theme) => theme.name));
  SYSTEM_TOPICS.forEach((topic) => {
    it(`${topic.name}：分期、图、对照表齐全，关联的史事都在站内`, () => {
      expect(checkSystem(topic, titles, themes)).toEqual([]);
      expect(JSON.stringify(topic)).not.toMatch(/TODO|待查/);
    });
  });
  it('搜机构、税目能跳到那一期', () => {
    const index = systemIndex();
    index.forEach((system) => {
      expect(matchPages(system.name, [], [], [], [], index)).toContainEqual(expect.objectContaining({ kind: '制度', href: system.href }));
      const [word, [step]] = Object.entries(system.words)[0];
      expect(matchPages(word, [], [], [], [], index).some((hit) => hit.href === `${system.href}#${step}` || hit.href === system.href)).toBe(true);
    });
  });
  it('有专题可看', () => { expect(new Set(SYSTEM_TOPICS.map((topic) => topic.order)).size).toBe(SYSTEM_TOPICS.length); });
});
