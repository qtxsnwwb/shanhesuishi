import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BATTLE_SITES, battlePlaces, battleSites, battlesAtPlace } from '../../src/lib/timeline/battle-sites';
import { BATTLES } from '../../src/lib/timeline/battles';
import { placeIndex } from '../../src/lib/timeline/place-page';
import links from '../../src/lib/timeline/river-battles.json';
import { RIVER_TOPICS, riversForBattle } from '../../src/lib/timeline/rivers';
import { siteEvents } from '../../src/lib/timeline/site-data';

const places = JSON.parse(readFileSync(resolve(__dirname, '../../public/data/places.json'), 'utf8')) as Record<string, { lon: number; lat: number; modern: string }>;
const named = (name: string) => BATTLES.find((battle) => battle.name === name)!;

describe('战役、地点、山河变迁互相跳转', () => {
  it('对应表里的专题、步数、战役都存在', () => {
    Object.entries(links as Record<string, Record<string, string[]>>).forEach(([topic, steps]) => {
      const found = RIVER_TOPICS.find((item) => item.name === topic);
      expect(found, topic).toBeTruthy();
      Object.entries(steps).forEach(([step, names]) => {
        expect(found!.stages[Number(step) - 1], `${topic} 第 ${step} 步`).toBeTruthy();
        names.forEach((name) => expect(named(name), `${topic} 第 ${step} 步：${name}`).toBeTruthy());
      });
    });
    expect(riversForBattle('潼关之战').map(({ topic, step }) => [topic.name, step])).toEqual([['函谷关与潼关', 4]]);
  });

  it('地点页列出在这里打过的仗，同名异地不算', () => {
    expect(battlesAtPlace('潼关', places).map((item) => item.battle.name)).toContain('潼关之战');
    // 中法战争里的「山西」是越南山西
    expect(battlesAtPlace('太原', places).map((item) => item.battle.name)).not.toContain('中法战争');
  });

  it('战场今地：同名但不是同一个地方的不给链接', () => {
    const index = placeIndex(siteEvents().payloads);
    const rows = battleSites(named('中法战争'), places, index);
    expect(rows.find((row) => row.name === '山西')?.href ?? null).toBeNull();
    BATTLES.forEach((battle) => battleSites(battle, places, index).forEach((row) => expect(row.modern, `${battle.name}：${row.name}`).toBeTruthy()));
  });

  it('考证记录对得上推演里的地名', () => {
    Object.entries(BATTLE_SITES).forEach(([name, sites]) => {
      const known = battlePlaces(named(name));
      Object.entries(sites).forEach(([place, site]) => {
        expect(known.has(place), `${name}：${place}`).toBe(true);
        expect(['site', 'near', 'sketch'], `${name}：${place}`).toContain(site.sure);
        expect(site.basis.length, `${name}：${place}`).toBeGreaterThan(3);
      });
    });
  });
});
