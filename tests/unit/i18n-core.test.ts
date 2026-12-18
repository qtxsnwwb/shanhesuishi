import { describe, expect, it } from 'vitest';
import { basePath, dateLabel, dynastyName, localePath, shortYear, t } from '../../src/i18n/core';

describe('多语言基础', () => {
  it('adds and strips language prefixes', () => {
    expect(localePath('zh', '/e/1/')).toBe('/e/1/');
    expect(localePath('en', '/e/1/')).toBe('/en/e/1/');
    expect(basePath('/ja/e/1/')).toBe('/e/1/');
    expect(basePath('/en/')).toBe('/');
    expect(basePath('/english/')).toBe('/english/');
  });

  it('formats dates and years for each language', () => {
    expect(dateLabel('en', '约公元前206年')).toBe('c. 206 BCE');
    expect(dateLabel('en', '公元755年12月16日')).toBe('16 December 755');
    expect(dateLabel('en', '公元前21世纪')).toBe('21st century BCE');
    expect(dateLabel('ja', '公元前221年')).toBe('紀元前221年');
    expect(dateLabel('ko', '约公元755年12月')).toBe('약 755년 12월');
    expect(dateLabel('zh', '公元755年')).toBe('公元755年');
    expect(shortYear('en', -206)).toBe('206 BCE');
    expect(shortYear('ko', -206)).toBe('기원전 206');
  });

  it('falls back to the Chinese text when a string has no translation yet', () => {
    expect(t('en', '这句还没有译文')).toBe('这句还没有译文');
    expect(t('zh', '共 {n} 件', { n: 3 })).toBe('共 3 件');
    expect(dynastyName('en', '唐')).toBe('Tang');
    expect(dynastyName('ja', '西汉')).toBe('前漢');
  });
});
