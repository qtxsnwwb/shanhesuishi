import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEraEvents } from '../../src/lib/timeline/eras';
import { toEventPayloads } from '../../src/lib/timeline/payload';
import { byDynasty, hasPlacePage, nearbyPlaces, peopleAt, placeIndex, placePagePath, sameArea } from '../../src/lib/timeline/place-page';
import { matchPages } from '../../src/lib/timeline/search-pages';

const erasDir = join(__dirname, '../../src/eras');
const records = toEventPayloads(loadEraEvents(Object.fromEntries(readdirSync(erasDir).map((file) => [`../eras/${file}`, readFileSync(join(erasDir, file), 'utf8')]))));
const places = JSON.parse(readFileSync(join(__dirname, '../../public/data/places.json'), 'utf8')) as Record<string, { lon: number; lat: number }>;
const index = placeIndex(records);

describe('地点页', () => {
  it('按地名收集事件，按时间排列', () => {
    const events = index.get('长安')!;
    expect(events.length).toBeGreaterThan(20);
    expect(events.map((event) => event.year)).toEqual([...events.map((event) => event.year)].sort((a, b) => a - b));
    expect(hasPlacePage(index, '长安')).toBe(true);
    expect(placePagePath('长安')).toBe('/l/长安/');
  });

  it('同地异名：开封一带的汴梁、东京互相列出', () => {
    expect(sameArea('开封', places)).toEqual(expect.arrayContaining(['汴梁', '东京']));
    expect(sameArea('开封', places)).not.toContain('开封');
  });

  it('附近地名不含同地异名，按距离排列，都有地点页', () => {
    const near = nearbyPlaces('长安', places, index);
    expect(near.length).toBeGreaterThan(0);
    expect(near.map((item) => item.km)).toEqual([...near.map((item) => item.km)].sort((a, b) => a - b));
    near.forEach((item) => {
      expect(hasPlacePage(index, item.name)).toBe(true);
      expect(sameArea('长安', places)).not.toContain(item.name);
    });
  });

  it('常在此地的人物与按朝代分组', () => {
    const events = index.get('长安')!;
    expect(peopleAt(events)[0].count).toBeGreaterThan(1);
    const groups = byDynasty(events);
    expect(groups.reduce((sum, [, items]) => sum + items.length, 0)).toBe(events.length);
  });

  it('检索地名时列出地点页', () => {
    const hits = matchPages('洛阳', records, [], []);
    expect(hits.find((hit) => hit.kind === '地点')).toMatchObject({ name: '洛阳', href: '/l/洛阳/' });
  });
});

describe('地点页合并同地异名', () => {
  it('开封页也列出记作汴京、汴梁、东京的事，并注明记作的名字', async () => {
    const { areaEvents } = await import('../../src/lib/timeline/place-page');
    const own = index.get('开封') ?? [];
    const { events, recordedAs } = areaEvents('开封', places, index);
    expect(events.length).toBeGreaterThan(own.length + 5);
    expect(new Set(events.map((event) => event.id)).size).toBe(events.length);
    expect([...recordedAs.values()]).toEqual(expect.arrayContaining(['开封', '汴京']));
    expect(events.map((event) => event.year)).toEqual([...events.map((event) => event.year)].sort((a, b) => a - b));
  });
});

describe('地点的历代名称', () => {
  it('开封按名字出现的先后排出历代名称，每个名字带年份和朝代', async () => {
    const { areaEvents, nameHistory } = await import('../../src/lib/timeline/place-page');
    const { events, recordedAs } = areaEvents('开封', places, index);
    const names = nameHistory(events, recordedAs);
    expect(names.map((entry) => entry.name)).toEqual(expect.arrayContaining(['开封', '汴京']));
    expect(names.map((entry) => entry.first)).toEqual([...names.map((entry) => entry.first)].sort((a, b) => a - b));
    expect(names.reduce((sum, entry) => sum + entry.count, 0)).toBe(events.length);
    const bianjing = names.find((entry) => entry.name === '汴京')!;
    expect(bianjing.dynasties).toContain('北宋');
  });
});
