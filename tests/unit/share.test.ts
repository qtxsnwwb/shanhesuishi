import { describe, expect, it } from 'vitest';
import { citationOf } from '../../src/lib/timeline/share';

describe('复制引用', () => {
  it('写出标题、朝代与年份、出处和链接', () => {
    const text = citationOf({ title: '安史之乱爆发', dynasty: '唐', dateLabel: '公元755年', source: '《资治通鉴》卷二百一十七' }, 'https://example.org/e/755/');
    expect(text).toBe('安史之乱爆发（唐，公元755年）。出处：《资治通鉴》卷二百一十七。引自「山河岁时」：https://example.org/e/755/');
  });

  it('没有出处时省掉出处一句', () => {
    const text = citationOf({ title: '某事', dynasty: '远古', dateLabel: '约公元前10000年', source: '' }, 'https://example.org/');
    expect(text).toBe('某事（远古，约公元前10000年）。引自「山河岁时」：https://example.org/');
  });
});
