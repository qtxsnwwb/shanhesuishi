import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEraEvents } from '../../src/lib/timeline/eras';
import { parseRoute } from '../../src/lib/timeline/markdown';
import { toEventPayloads } from '../../src/lib/timeline/payload';

const erasDir = join(__dirname, '../../src/eras');
const sources = Object.fromEntries(readdirSync(erasDir).map((file) => [`../eras/${file}`, readFileSync(join(erasDir, file), 'utf8')]));
const payloads = toEventPayloads(loadEraEvents(sources));
const places = JSON.parse(readFileSync(join(__dirname, '../../public/data/places.json'), 'utf8')) as Record<string, { modern: string; lon: number; lat: number }>;

describe('事件地点与地名表', () => {
  it('每件事写的地点都能在地名表里查到', () => {
    const missing = payloads.flatMap((event) => event.places.filter((name) => !places[name]).map((name) => `${event.title}：${name}`));
    expect(missing).toEqual([]);
  });

  it('大多数事件都有地点', () => {
    const located = payloads.filter((event) => event.places.length > 0).length;
    expect(located / payloads.length).toBeGreaterThan(0.85);
  });

  it('地名表的坐标都落在舆图范围内，今地名不重复写「今」', () => {
    Object.entries(places).forEach(([name, place]) => {
      expect(place.lon, name).toBeGreaterThanOrEqual(60);
      expect(place.lon, name).toBeLessThanOrEqual(145);
      expect(place.lat, name).toBeGreaterThanOrEqual(5);
      expect(place.lat, name).toBeLessThanOrEqual(58);
      expect(place.modern.startsWith('今'), name).toBe(false);
      expect(place.modern.length, name).toBeGreaterThan(0);
    });
  });

  it('地名表里没有用不上的地名', () => {
    const used = new Set(payloads.flatMap((event) => [...event.places, ...(event.route?.stops ?? [])]));
    expect(Object.keys(places).filter((name) => !used.has(name))).toEqual([]);
  });

  it('路线的每一站都在地名表里，至少两站', () => {
    const routes = payloads.filter((event) => event.route);
    expect(routes.length).toBeGreaterThan(100);
    routes.forEach((event) => {
      expect(event.route!.stops.length, event.title).toBeGreaterThanOrEqual(2);
      event.route!.stops.forEach((name) => expect(places[name], `${event.title}：${name}`).toBeTruthy());
    });
  });

  it('解析路线写法', () => {
    expect(parseRoute('长安→马嵬驿→成都（逃亡）')).toEqual({ kind: 'flight', stops: ['长安', '马嵬驿', '成都'] });
    expect(parseRoute('长安（逃亡）')).toBeNull();
    expect(parseRoute('长安→成都（游玩）')).toBeNull();
    expect(parseRoute(undefined)).toBeNull();
  });
});
