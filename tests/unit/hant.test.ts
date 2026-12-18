import { describe, expect, it } from 'vitest';
import { hantPath, markLanguages, pageUrlOf, prefixPaths, toHant } from '../../scripts/i18n/hant-lib.mjs';

describe('繁体版转换', () => {
  it('converts text with Taiwan wording and keeps share-card paths as they are', () => {
    expect(toHant('安史之乱爆发')).toBe('安史之亂爆發');
    expect(toHant('软件')).toBe('軟體');
    expect(toHant('<meta content="https://x.dev/og/e/755-安史之乱爆发.jpg">')).toContain('/og/e/755-安史之乱爆发.jpg');
  });

  it('converts percent-encoded Chinese in addresses the same way as directory names', () => {
    const encoded = `/e/755-${encodeURIComponent('安史之乱爆发')}/`;
    expect(decodeURIComponent(toHant(encoded))).toBe('/e/755-安史之亂爆發/');
    expect(hantPath('/e/755-安史之乱爆发/')).toBe('/zh-hant/e/755-安史之亂爆發/');
  });

  it('prefixes site addresses in pages and scripts but leaves shared assets and separators alone', () => {
    const html = '<a href="/">首</a><a href="/e/1/">e</a><a href="/?q=1">q</a><img src="/favicon.svg"><a href="/og/site.jpg">';
    expect(prefixPaths(html, '')).toBe('<a href="/zh-hant/">首</a><a href="/zh-hant/e/1/">e</a><a href="/zh-hant/?q=1">q</a><img src="/favicon.svg"><a href="/og/site.jpg">');
    expect(prefixPaths("fetch('/data/x.json');`/p/${a}/`;s.split('/');'/?r'", '')).toBe("fetch('/zh-hant/data/x.json');`/zh-hant/p/${a}/`;s.split('/');'/zh-hant/?r'");
    expect(prefixPaths('data-x="{&quot;/b/赤壁/&quot;}"', '')).toBe('data-x="{&quot;/zh-hant/b/赤壁/&quot;}"');
    expect(prefixPaths('<link rel="canonical" href="https://s.dev/e/1/"><meta content="https://s.dev/og/a.jpg">', 'https://s.dev'))
      .toBe('<link rel="canonical" href="https://s.dev/zh-hant/e/1/"><meta content="https://s.dev/og/a.jpg">');
  });

  it('marks both versions with each other and fills the language switch', () => {
    const page = '<html lang="zh-CN"><head><meta charset="UTF-8" /></head><body><a data-lang-switch="long" href="#" hidden>繁體中文</a></body></html>';
    const hans = markLanguages(page, { hans: '/e/甲/', hant: '/zh-hant/e/甲/', site: 'https://s.dev', isHant: false });
    expect(hans).toContain('hreflang="zh-Hant" href="https://s.dev/zh-hant/e/%E7%94%B2/"');
    expect(hans).toContain('<a data-lang-switch="long" href="/zh-hant/e/%E7%94%B2/" hreflang="zh-Hant" lang="zh-Hant" data-lang-target="zh-Hant">繁體中文</a>');
    const hant = markLanguages(page, { hans: '/e/甲/', hant: '/zh-hant/e/甲/', site: '', isHant: true });
    expect(hant).toContain('<html lang="zh-Hant-TW">');
    expect(hant).toContain('data-lang-target="zh-Hans">简体中文</a>');
    expect(pageUrlOf('e/甲/index.html')).toBe('/e/甲/');
    expect(pageUrlOf('index.html')).toBe('/');
  });
});
