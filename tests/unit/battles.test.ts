import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BATTLES, battleEvents, checkBattle, resolvePoint } from '../../src/lib/timeline/battles';
import { siteEvents } from '../../src/lib/timeline/site-data';

const places = JSON.parse(readFileSync(resolve(__dirname, '../../public/data/places.json'), 'utf8')) as Record<string, { lon: number; lat: number }>;

describe('战役沙盘数据', () => {
  it('每场战役的地名都查得到、阵营都存在、每步都有叙述', () => {
    expect(BATTLES.length).toBeGreaterThan(0);
    BATTLES.forEach((battle) => expect(checkBattle(battle, places), battle.name).toEqual([]));
  });

  it('战场上的小地名先查战役自己的表，再查全站地名表', () => {
    const chibi = BATTLES.find((battle) => battle.name === '赤壁之战')!;
    expect(resolvePoint('乌林', chibi, places)).toMatchObject({ name: '乌林' });
    expect(resolvePoint('江陵', chibi, places)).toMatchObject({ lon: places['江陵'].lon });
    expect(resolvePoint('不存在', chibi, places)).toBeNull();
  });

  it('每场战役都在视野范围内画得下全部地点', () => {
    BATTLES.forEach((battle) => {
      const { west, south, east, north } = battle.view;
      battle.phases.flatMap((phase) => [...phase.units.map((unit) => unit.place), ...phase.marks.map((mark) => mark.place)]).forEach((name) => {
        const point = resolvePoint(name, battle, places)!;
        expect(point.lon >= west && point.lon <= east && point.lat >= south && point.lat <= north, `${battle.name}：${name}`).toBe(true);
      });
    });
  });

  it('每场战役关联的史事都在站内，年份落在战役起止之间', () => {
    const records = siteEvents().payloads;
    BATTLES.forEach((battle) => battleEvents(battle).forEach((title) => {
      const found = records.find((record) => record.title === title && record.year >= battle.year && record.year <= (battle.endYear ?? battle.year));
      expect(found, `${battle.name}：${title}`).toBeTruthy();
    }));
  });
});
