import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEraEvents } from '../../src/lib/timeline/eras';
import { parseCauseRef, resolveLinks } from '../../src/lib/timeline/links';
import { toEventPayloads } from '../../src/lib/timeline/payload';

const event = (id: string, title: string, year: number, causes: string[] = []) => ({ id, title, year, causes });

describe('前因后果', () => {
  it('解析带年份的引用', () => {
    expect(parseCauseRef('玉壁之战（546）')).toEqual({ title: '玉壁之战', year: 546 });
    expect(parseCauseRef('某战（前206）')).toEqual({ title: '某战', year: -206 });
    expect(parseCauseRef('安史之乱爆发')).toEqual({ title: '安史之乱爆发', year: null });
  });

  it('由前因反推后果', () => {
    const { causes, effects } = resolveLinks([event('1-1', '甲', 1), event('2-1', '乙', 2, ['甲']), event('3-1', '丙', 3, ['甲', '乙'])]);
    expect(causes.get('3-1')).toEqual(['1-1', '2-1']);
    expect(effects.get('1-1')).toEqual(['2-1', '3-1']);
    expect(effects.get('3-1')).toBeUndefined();
  });

  it('引用找不到、重名未写年份、指向自己或更晚的事件时报错', () => {
    expect(() => resolveLinks([event('1-1', '甲', 1, ['无此事'])])).toThrow('找不到');
    expect(() => resolveLinks([event('1-1', '甲', 1), event('5-1', '甲', 5), event('9-1', '乙', 9, ['甲'])])).toThrow('重名');
    expect(resolveLinks([event('1-1', '甲', 1), event('5-1', '甲', 5), event('9-1', '乙', 9, ['甲（5）'])]).causes.get('9-1')).toEqual(['5-1']);
    expect(() => resolveLinks([event('1-1', '甲', 1, ['甲'])])).toThrow('它自己');
    expect(() => resolveLinks([event('1-1', '甲', 1, ['乙']), event('2-1', '乙', 2)])).toThrow('晚于');
  });

  it('史料里写的前因都能对上事件，每件事最多三条', () => {
    const erasDir = join(__dirname, '../../src/eras');
    const sources = Object.fromEntries(readdirSync(erasDir).map((file) => [`../eras/${file}`, readFileSync(join(erasDir, file), 'utf8')]));
    const events = loadEraEvents(sources);
    const payloads = toEventPayloads(events); // 引用有问题时这里就会报错
    events.forEach((item) => expect(item.causes.length, item.title).toBeLessThanOrEqual(3));
    const ids = new Set(payloads.map((item) => item.id));
    payloads.forEach((item) => [...(item.causes ?? []), ...(item.effects ?? [])].forEach((id) => expect(ids.has(id)).toBe(true)));
  });
});
