import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEraEvents } from '../../src/lib/timeline/eras';
import { causalLayers, distanceKm, neighbors, personTracks, placeHistory, sameEra, summaryOf } from '../../src/lib/timeline/event-page';
import { toEventPayloads } from '../../src/lib/timeline/payload';

const erasDir = join(__dirname, '../../src/eras');
const sources = Object.fromEntries(readdirSync(erasDir).map((file) => [`../eras/${file}`, readFileSync(join(erasDir, file), 'utf8')]));
const records = toEventPayloads(loadEraEvents(sources));
const byId = new Map(records.map((record) => [record.id, record]));
const places = JSON.parse(readFileSync(join(__dirname, '../../public/data/places.json'), 'utf8')) as Record<string, { lon: number; lat: number }>;
const find = (title: string) => records.find((record) => record.title === title)!;

describe('事件页的关联', () => {
  const anshi = find('安史之乱爆发');

  it('摘要取经过的开头几句，不超过上限', () => {
    const summary = summaryOf(anshi);
    expect(summary.length).toBeGreaterThan(10);
    expect(summary.length).toBeLessThanOrEqual(90);
    expect(anshi.narrative.replace(/\s+/g, '')).toContain(summary.replace(/…$/, ''));
    expect(summary.startsWith('据《')).toBe(false);
  });

  it('因果链逐层展开，第二层接在第一层后面，不重复', () => {
    const causes = causalLayers(byId, anshi, 'causes');
    expect(causes[0].map((event) => event.title)).toContain('李林甫去世');
    const effects = causalLayers(byId, anshi, 'effects');
    expect(effects[0].map((event) => event.title)).toContain('玄宗离开长安');
    expect(effects[1].map((event) => event.title)).toContain('唐肃宗灵武即位');
    const ids = effects.flat().map((event) => event.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('同一时期只取前后十年，不含本事', () => {
    const era = sameEra(records, anshi);
    const all = era.rows.flatMap((row) => row.events);
    expect(all.every((event) => event.year >= 745 && event.year <= 765)).toBe(true);
    expect(all.some((event) => event.id === anshi.id)).toBe(false);
    expect(all.map((event) => event.title)).toContain('马嵬驿兵变');
  });

  it('人物按别名合并，并标出本事在其一生中的位置', () => {
    const tracks = personTracks(records, find('虎牢之战'));
    const taizong = tracks.find((track) => track.name === '唐太宗');
    expect(taizong?.others).toContain('李世民');
    expect(taizong!.events.length).toBeGreaterThan(20);
    expect(taizong!.events[taizong!.index].title).toBe('虎牢之战');
  });

  it('此地往事按坐标把相近的古今地名合在一起', () => {
    expect(Math.round(distanceKm({ lon: 116.4, lat: 39.9 }, { lon: 121.47, lat: 31.23 }))).toBeGreaterThan(1000);
    // 范阳（幽州治所）与蓟、燕京、大都、北京同在一处。
    const history = placeHistory(records, anshi, places)!;
    expect(history.names).toEqual(expect.arrayContaining(['范阳', '幽州', '蓟', '北京']));
    expect(history.total).toBeGreaterThan(200);
    const dynasties = history.picks.filter((event) => event.id !== anshi.id).map((event) => event.dynasty);
    expect(new Set(dynasties).size).toBe(dynasties.length); // 每个朝代一件
    expect(history.picks.some((event) => event.id === anshi.id)).toBe(true);
  });

  it('上一件、下一件按时间顺序', () => {
    const { prev, next } = neighbors(records, anshi);
    expect(prev!.year).toBeLessThanOrEqual(anshi.year);
    expect(next!.year).toBeGreaterThanOrEqual(anshi.year);
  });
});
