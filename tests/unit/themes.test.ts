import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEraEvents } from '../../src/lib/timeline/eras';
import { toEventPayloads } from '../../src/lib/timeline/payload';
import { resolveTheme, THEMES, themesByEvent } from '../../src/lib/timeline/themes';

const erasDir = join(__dirname, '../../src/eras');
const sources = Object.fromEntries(readdirSync(erasDir).map((file) => [`../eras/${file}`, readFileSync(join(erasDir, file), 'utf8')]));
const records = toEventPayloads(loadEraEvents(sources));

describe('专题线', () => {
  it('每个专题的事件都能对上、不重复，导语不引原文', () => {
    expect(THEMES.length).toBeGreaterThanOrEqual(8);
    THEMES.forEach((theme) => {
      const events = resolveTheme(theme, records);
      expect(new Set(events.map((event) => event.id)).size, theme.name).toBe(events.length);
      expect(events.length, theme.name).toBeGreaterThanOrEqual(20);
      expect(theme.intro, theme.name).not.toMatch(/[「」“”『』]/);
    });
  });

  it('按时间排列，并能查到一件事属于哪些专题', () => {
    const exams = resolveTheme(THEMES.find((theme) => theme.name === '科举与选官')!, records);
    expect(exams.map((event) => event.year)).toEqual([...exams.map((event) => event.year)].sort((a, b) => a - b));
    const byEvent = themesByEvent(records);
    const abolish = records.find((record) => record.title === '废除科举制度')!;
    expect(byEvent.get(abolish.id)).toContain('科举与选官');
  });
});
