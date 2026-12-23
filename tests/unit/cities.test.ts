import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CITIES, checkCity, gridCells, ringArea, smoothRing, walkCover } from '../../src/lib/timeline/cities';
import { siteEvents } from '../../src/lib/timeline/site-data';

describe('都城布局数据', () => {
  const titles = new Set(siteEvents().payloads.map((record) => record.title));
  const places = new Set(Object.keys(JSON.parse(readFileSync(resolve('public', 'data', 'places.json'), 'utf8'))));
  CITIES.forEach((city) => {
    it(`${city.name}：起止步、画面、史事、地点都对得上`, () => {
      expect(checkCity(city, titles, places)).toEqual([]);
      expect(JSON.stringify(city)).not.toMatch(/TODO|待查/);
    });
  });
  it('每座城都有封面图', () => { CITIES.forEach((city) => expect(existsSync(resolve(`public${walkCover(city)}`)), city.name).toBe(true)); });
  it('顺序不重复', () => { expect(new Set(CITIES.map((city) => city.order)).size).toBe(CITIES.length); });
  it('隋唐长安：按尺寸算出的面积约 84 平方公里，坊数在 108 上下', () => {
    const city = CITIES.find((item) => item.name === '隋唐长安')!;
    expect(ringArea(city.compare.outline) / 1e6).toBeCloseTo(84.1, 0);
    expect(gridCells(city.grids[0]).length).toBeGreaterThan(105);
  });
  it('圆滑的边经过原来的顶点', () => {
    const ring = smoothRing([[0, 0], [100, 0], [100, 100], [0, 100]], 4);
    expect(ring).toHaveLength(16);
    expect(ring[4]).toEqual([100, 0]);
  });
});
