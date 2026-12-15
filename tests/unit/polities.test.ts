import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { capitalMovesAt, politiesAt, type Polity } from '../../src/lib/timeline/history-map';

const polities = JSON.parse(readFileSync(join(__dirname, '../../public/data/polities.json'), 'utf8')) as Polity[];

describe('历代政权表', () => {
  it('年份、都城、核心地区前后自洽，坐标在舆图范围内', () => {
    polities.forEach((polity) => {
      expect(polity.from, polity.name).toBeLessThanOrEqual(polity.to);
      expect(polity.cores.length, polity.name).toBeGreaterThan(0);
      [...polity.cores, ...polity.capitals].forEach((span) => {
        expect(span.from, polity.name).toBeGreaterThanOrEqual(polity.from);
        expect(span.to, polity.name).toBeLessThanOrEqual(polity.to);
        expect(span.lon).toBeGreaterThanOrEqual(60);
        expect(span.lon).toBeLessThanOrEqual(145);
        expect(span.lat).toBeGreaterThanOrEqual(5);
        expect(span.lat).toBeLessThanOrEqual(58);
      });
    });
  });

  it('不收 1949 年以后的政权', () => {
    expect(polities.filter((polity) => polity.to > 1949 && polity.from > 1949)).toEqual([]);
  });

  it('按年份列出并立政权，中原王朝在前', () => {
    const names = politiesAt(polities, 755).map((entry) => entry.polity.name);
    expect(names[0]).toBe('唐');
    expect(names).toEqual(expect.arrayContaining(['吐蕃', '南诏', '回纥']));
    expect(politiesAt(polities, 1127).map((entry) => entry.polity.name)).toEqual(expect.arrayContaining(['金', '西夏']));
  });

  it('迁都后若干年内画出旧都到新都，过后不再画', () => {
    const route = (year: number, name: string) => capitalMovesAt(polities, year)
      .filter((move) => move.polity.name === name).map((move) => `${move.from.place}→${move.to.place}`);
    expect(route(1423, '明')).toEqual(['南京→北京']);
    expect(route(495, '北魏')).toEqual(['平城→洛阳']);
    expect(route(1460, '明')).toEqual([]);
    expect(route(1400, '明')).toEqual([]);
  });
});
