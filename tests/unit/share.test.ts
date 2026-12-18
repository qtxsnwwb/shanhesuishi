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

describe('嵌入代码', () => {
  it('生成指向这件事的嵌入框，地址带 embed=1，标题里的引号转义', async () => {
    const { embedCodeOf } = await import('../../src/lib/timeline/share');
    const code = embedCodeOf({ year: 755, title: '安史之乱爆发' }, 'https://example.org');
    expect(code).toContain('src="https://example.org/?embed=1#755-%E5%AE%89%E5%8F%B2%E4%B9%8B%E4%B9%B1%E7%88%86%E5%8F%91"');
    expect(code).toMatch(/^<iframe [^>]*loading="lazy"[^>]*><\/iframe>$/);
    expect(embedCodeOf({ year: 1, title: '说"某"事' }, 'https://x').includes('说&quot;某&quot;事')).toBe(true);
  });
});
