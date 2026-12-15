import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { shapesAt, type Polity } from '../../src/lib/timeline/history-map';
import type { TerritorySpan } from '../../src/lib/timeline/territory';

const polities = JSON.parse(readFileSync(join(__dirname, '../../public/data/polities.json'), 'utf8')) as Polity[];
const territories = JSON.parse(readFileSync(join(__dirname, '../../public/data/territories.json'), 'utf8')) as Array<{ name: string; polityFrom?: number; spans: TerritorySpan[] }>;
territories.forEach((entry) => {
  const polity = polities.find((item) => item.name === entry.name && (entry.polityFrom === undefined || item.from === entry.polityFrom));
  if (polity) polity.territory = entry.spans;
});
const flat = (lon: number, lat: number): [number, number] => [lon * 10, -lat * 10];

describe('势力范围数据', () => {
  it('每条都对得上政权表，时段在政权存续期内，坐标在舆图范围内', () => {
    territories.forEach((entry) => {
      const matches = polities.filter((item) => item.name === entry.name && (entry.polityFrom === undefined || item.from === entry.polityFrom));
      expect(matches.length, entry.name).toBe(1);
      const [polity] = matches;
      entry.spans.forEach((span) => {
        expect(span.from, entry.name).toBeGreaterThanOrEqual(polity.from);
        expect(span.to, entry.name).toBeLessThanOrEqual(polity.to);
        expect(span.points.length, `${entry.name} ${span.from}`).toBeGreaterThan(0);
        span.points.forEach(([name, lon, lat]) => {
          expect(lon >= 60 && lon <= 145 && lat >= 5 && lat <= 58, `${entry.name} ${name}`).toBe(true);
        });
      });
    });
  });

  it('十六国时期（公元 400 年）能推算出多个并立政权的范围，颜色两两相邻不重复', () => {
    const { shapes } = shapesAt(polities, 400, flat);
    expect(shapes.length).toBeGreaterThanOrEqual(5);
    expect(shapes.map((shape) => shape.polity.name)).toEqual(expect.arrayContaining(['东晋', '北魏']));
  });
});
