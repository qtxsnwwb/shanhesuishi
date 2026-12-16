import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEraEvents } from '../../src/lib/timeline/eras';
import { canonicalPerson, involvesPerson, PEOPLE_ALIASES } from '../../src/lib/timeline/people';

const erasDir = join(__dirname, '../../src/eras');
const sources = Object.fromEntries(readdirSync(erasDir).map((file) => [`../eras/${file}`, readFileSync(join(erasDir, file), 'utf8')]));
const names = new Set(loadEraEvents(sources).flatMap((event) => event.people));

describe('人物别名表', () => {
  it('每个写法只属于一个人，规范名不会又是别人的别名', () => {
    const seen = new Set<string>();
    Object.entries(PEOPLE_ALIASES).forEach(([canonical, others]) => {
      [canonical, ...others].forEach((name) => {
        expect(seen.has(name), name).toBe(false);
        seen.add(name);
      });
      expect(others.length, canonical).toBeGreaterThan(0);
    });
  });

  it('表里的写法都在史料的人物字段里出现过', () => {
    Object.entries(PEOPLE_ALIASES).forEach(([canonical, others]) => {
      [canonical, ...others].forEach((name) => expect(names.has(name), name).toBe(true));
    });
  });

  it('按规范名判断一件事是否涉及某人', () => {
    const [canonical, others] = Object.entries(PEOPLE_ALIASES)[0] ?? ['甲', []];
    others.forEach((name) => {
      expect(canonicalPerson(name)).toBe(canonical);
      expect(involvesPerson([name], canonical)).toBe(true);
    });
    expect(canonicalPerson('不在表里的人')).toBe('不在表里的人');
    expect(involvesPerson(['乙'], '丙')).toBe(false);
  });
});
