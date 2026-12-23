import { describe, expect, it } from 'vitest';
import { breadcrumbData, HOME_DESCRIPTION, HOME_TITLE, jsonLd, siteData } from '../../src/lib/timeline/seo';

describe('搜索引擎收录', () => {
  it('首页标题说得清是什么，长度在搜索结果里放得下', () => {
    expect(HOME_TITLE).toMatch(/^山河岁时 · /);
    expect(HOME_TITLE.length).toBeLessThanOrEqual(30);
    expect(HOME_DESCRIPTION.length).toBeLessThanOrEqual(80);
  });

  it('位置导航写成完整网址，当前页不带网址', () => {
    const data = breadcrumbData([{ name: '目录', href: '/catalog/' }, { name: '唐', href: '/d/唐/' }, { name: '安史之乱爆发' }], 'https://example.com/');
    expect(data.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: '目录', item: 'https://example.com/catalog/' },
      { '@type': 'ListItem', position: 2, name: '唐', item: 'https://example.com/d/%E5%94%90/' },
      { '@type': 'ListItem', position: 3, name: '安史之乱爆发' },
    ]);
  });

  it('站名写进网站数据，标签符号转义后仍能读回', () => {
    expect(siteData('https://example.com').url).toBe('https://example.com/');
    const text = jsonLd({ name: '</script>' });
    expect(text).not.toContain('<');
    expect(JSON.parse(text)).toEqual({ name: '</script>' });
  });
});
