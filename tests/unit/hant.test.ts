import { describe, expect, it } from 'vitest';
import { hantPath, markHant, pageUrlOf, prefixPaths, toHant } from '../../scripts/i18n/hant-lib.mjs';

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

  it('keeps the language links as they are and marks the Traditional one as current', () => {
    const page = '<html lang="zh-CN"><head><link data-i18n-keep rel="alternate" hreflang="zh-Hans" href="/e/安史之乱/" /></head><body>'
      + '<a data-i18n-keep data-lang-target="zh-Hans" href="/e/安史之乱/" aria-current="true">简体中文</a><a data-i18n-keep data-lang-target="zh-Hant" href="/zh-hant/e/安史之亂/">繁體中文</a><a href="/e/安史之乱/">安史之乱</a></body></html>';
    const hant = markHant(toHant(page, { prefix: true }));
    expect(hant).toContain('<html lang="zh-Hant-TW">');
    expect(hant).toContain('hreflang="zh-Hans" href="/e/安史之乱/"');
    expect(hant).toContain('<a data-i18n-keep data-lang-target="zh-Hans" href="/e/安史之乱/">简体中文</a>');
    expect(hant).toContain('data-lang-target="zh-Hant" href="/zh-hant/e/安史之亂/" aria-current="true">繁體中文</a>');
    expect(hant).toContain('<a href="/zh-hant/e/安史之亂/">安史之亂</a>');
    expect(pageUrlOf('e/甲/index.html')).toBe('/e/甲/');
  });
});
