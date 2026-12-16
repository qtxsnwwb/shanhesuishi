import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dynastyCatalog } from '../../src/lib/timeline/catalog';
import { loadEraEvents } from '../../src/lib/timeline/eras';
import { eraDataPath, eraTextPath, initialPayloads, payloadsByDynasty, searchableCardText, serializeForScript, splitEraTiers, textBucket, toCard, toEraTexts, toEventPayloads, toSearchBody } from '../../src/lib/timeline/payload';

const erasDir = join(__dirname, '../../src/eras');
const sources = Object.fromEntries(readdirSync(erasDir).map((file) => [`../eras/${file}`, readFileSync(join(erasDir, file), 'utf8')]));
const payloads = toEventPayloads(loadEraEvents(sources));

describe('按需加载的数据分包', () => {
  it('splits every event into exactly one dynasty bundle', () => {
    const grouped = payloadsByDynasty(payloads);
    expect([...grouped.keys()]).toEqual([...dynastyCatalog]);
    expect([...grouped.values()].reduce((sum, list) => sum + list.length, 0)).toBe(payloads.length);
    grouped.forEach((list, dynasty) => list.forEach((event) => expect(event.dynasty).toBe(dynasty)));
    expect(eraDataPath('唐', 'major')).toBe(`/data/era-${dynastyCatalog.indexOf('唐')}-major.json`);
  });

  it('puts only dynasty-level year leaders in the major tier', () => {
    const tang = payloadsByDynasty(payloads).get('唐') ?? [];
    const { major, minor } = splitEraTiers(tang);
    expect(major.length + minor.length).toBe(tang.length);
    major.forEach((event) => {
      expect(event.order).toBe(1);
      expect(event.importance).toBeLessThanOrEqual(2);
    });
    minor.forEach((event) => expect(event.order > 1 || event.importance === 3).toBe(true));
    // 朝代级只拉 major：它应当只占全部数据的一小部分。
    expect(major.length).toBeLessThan(tang.length / 4);
  });

  it('inlines only overview-level years, together with their same-year events', () => {
    const initial = initialPayloads(payloads);
    const years = new Set(initial.map((event) => event.year));
    expect(initial.length).toBeLessThan(payloads.length / 10);
    years.forEach((year) => {
      const all = payloads.filter((event) => event.year === year);
      expect(all.find((event) => event.order === 1)?.importance).toBe(1);
      expect(initial.filter((event) => event.year === year)).toHaveLength(all.length);
    });
    // 每个朝代都至少有一件一级事件，全景级不会因为没拉数据而缺朝代。
    dynastyCatalog.forEach((dynasty) => expect(initial.some((event) => event.dynasty === dynasty)).toBe(true));
  });

  it('keeps long texts out of card payloads and splits them into 50-year text bundles', () => {
    const card = toCard(payloads[0]) as Record<string, unknown>;
    ['background', 'narrative', 'impact'].forEach((key) => expect(card).not.toHaveProperty(key));
    expect(card).toHaveProperty('title');
    payloadsByDynasty(payloads).forEach((records, dynasty) => {
      const buckets = toEraTexts(records);
      expect([...buckets.values()].reduce((sum, texts) => sum + Object.keys(texts).length, 0)).toBe(records.length);
      records.forEach((record) => {
        expect(buckets.get(textBucket(record.year))?.[record.id]).toEqual([record.background, record.narrative, record.impact]);
      });
      expect(eraTextPath(dynasty, records[0]?.year ?? 0)).toMatch(/^\/data\/era-\d+-text--?\d+\.json$/);
    });
    expect(textBucket(-1)).toBe(-1);
    expect(textBucket(49)).toBe(0);
    expect(textBucket(755)).toBe(15);
  });

  it('keeps ids, same-year counts and the inline JSON safe', () => {
    const tang = payloads.filter((event) => event.year === 755);
    expect(tang.map((event) => event.id)).toEqual(tang.map((_, index) => `755-${index + 1}`));
    tang.forEach((event) => expect(event.count).toBe(tang.length));
    expect(serializeForScript([{ title: '</script><b>' }])).not.toContain('</script>');
    expect(JSON.parse(serializeForScript([{ title: '</script>' }]))[0].title).toBe('</script>');
  });
});

describe('检索数据', () => {
  it('正文检索包覆盖每件事，含背景与经过，不含影响', () => {
    const body = toSearchBody(payloads);
    expect(Object.keys(body)).toHaveLength(payloads.length);
    payloads.forEach((record) => {
      expect(body[record.id]).toContain(record.background);
      expect(body[record.id]).toContain(record.narrative);
    });
  });

  it('卡片可检索的文字包括标题、朝代、类型与人物', () => {
    const record = payloads.find((item) => item.title === '安史之乱爆发');
    expect(record).toBeDefined();
    const text = searchableCardText(toCard(record!));
    expect(text).toContain('安史之乱爆发');
    expect(text).toContain('唐');
    record!.people.forEach((person) => expect(text).toContain(person));
    record!.categories.forEach((category) => expect(text).toContain(category));
  });
});
