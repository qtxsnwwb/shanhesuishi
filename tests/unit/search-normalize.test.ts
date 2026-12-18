import { describe, expect, it } from 'vitest';
import { hasHan, isPinyinQuery, matchPinyin, toSimplified, type PinyinTerm } from '../../src/lib/timeline/search-normalize';

const terms: PinyinTerm[] = [
  ['唐', 'tang', 't', '朝代'],
  ['唐太宗', 'tangtaizong', 'ttz', '人物'],
  ['汤和', 'tanghe', 'th', '人物'],
  ['诸葛亮', 'zhugeliang', 'zgl', '人物'],
  ['长安', 'changan', 'ca', '地点'],
];

describe('检索词归一', () => {
  it('繁体字逐字转成简体，表里没有的字不动', () => {
    expect(toSimplified('諸葛亮', { 諸: '诸' })).toBe('诸葛亮');
    expect(hasHan('zgl')).toBe(false);
    expect(hasHan('关羽')).toBe(true);
  });

  it('只把两个字母以上的拉丁字母当拼音', () => {
    expect(isPinyinQuery('zgl')).toBe(true);
    expect(isPinyinQuery("chang'an")).toBe(true);
    expect(isPinyinQuery('z')).toBe(false);
    expect(isPinyinQuery('唐 tang')).toBe(false);
  });

  it('全拼、首字母、开头都能命中，完全相同的排前面', () => {
    expect(matchPinyin('zgl', terms).map(([t]) => t)).toEqual(['诸葛亮']);
    expect(matchPinyin('zhuge', terms).map(([t]) => t)).toEqual(['诸葛亮']);
    expect(matchPinyin("Chang'an", terms).map(([t]) => t)).toEqual(['长安']);
    expect(matchPinyin('tang', terms).map(([t]) => t)).toEqual(['唐', '汤和', '唐太宗']);
  });
});
