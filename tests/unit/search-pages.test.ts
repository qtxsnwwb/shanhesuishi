import { describe, expect, it } from 'vitest';
import { matchPages } from '../../src/lib/timeline/search-pages';

const cards = [
  { people: ['李世民', '王世充'] }, { people: ['唐太宗'] }, { people: ['唐太宗', '魏徵'] },
  { people: ['王世充'] }, { people: ['魏徵'] }, { people: ['孤例人物'] },
];
const themes = [{ name: '科举与选官' }, { name: '治河与水利' }];
const dynasties = ['唐', '明', '北宋'];

describe('检索里的页面入口', () => {
  it('朝代名、加「朝」「代」都能找到朝代总览', () => {
    expect(matchPages('唐朝', cards, themes, dynasties).filter((hit) => hit.kind === '朝代').map((hit) => hit.href)).toEqual(['/d/唐/']);
    expect(matchPages('明代', cards, themes, dynasties)[0]).toMatchObject({ kind: '朝代', name: '明' });
  });

  it('按别名找到人物页，只给出现两次以上的人', () => {
    const hits = matchPages('李世民', cards, themes, dynasties);
    expect(hits).toEqual([expect.objectContaining({ kind: '人物', name: '唐太宗', href: '/p/唐太宗/' })]);
    expect(hits[0].note).toContain('又作李世民');
    expect(matchPages('孤例', cards, themes, dynasties)).toEqual([]);
  });

  it('检索词出现在专题名里时给出专题线', () => {
    expect(matchPages('科举', cards, themes, dynasties)).toEqual([expect.objectContaining({ kind: '专题', href: '/t/科举与选官/' })]);
  });
});

describe('检索列出战役沙盘', () => {
  it('「赤壁」「赤壁之战」都列出赤壁之战沙盘，排在人物、地点之前', () => {
    const battles = [{ name: '赤壁之战', href: '/b/赤壁之战/', note: '曹操军 对 孙刘联军 · 沙盘推演' }];
    for (const query of ['赤壁', '赤壁之战']) {
      const hits = matchPages(query, [], [], [], battles);
      expect(hits[0]).toMatchObject({ kind: '战役', name: '赤壁之战', href: '/b/赤壁之战/' });
    }
    expect(matchPages('官渡', [], [], [], battles)).toEqual([]);
  });
});
