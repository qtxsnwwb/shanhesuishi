import { describe, expect, it } from 'vitest';
import { advanceYear, dynastyOfYear, playbackEvents, trailYears } from '../../src/lib/timeline/playback';

describe('舆图按年播放', () => {
  it('按速度往前走，不越过终点', () => {
    expect(advanceYear(600, 1000, 12, 2026)).toBe(612);
    expect(advanceYear(2020, 1000, 36, 2026)).toBe(2026);
  });
  it('跳过公元 0 年', () => {
    expect(advanceYear(-1, 100, 10, 2026)).toBe(1);
  });
  it('史前快进，到夏为止', () => {
    expect(advanceYear(-5000, 1000, 12, 2026)).toBe(-5000 + 240);
    expect(advanceYear(-2100, 1000, 12, 2026)).toBe(-2070);
  });
  it('按年份找朝代', () => {
    expect(dynastyOfYear(755)).toBe('唐');
    expect(dynastyOfYear(1949)).toBe('中华人民共和国');
    expect(dynastyOfYear(-3000)).toBe('远古');
  });
  it('只亮当年及之前若干年、有地点的事，重要的在前', () => {
    const cards = [
      { id: 'a', year: 750, importance: 3, places: ['长安'] },
      { id: 'b', year: 755, importance: 1, places: ['范阳'] },
      { id: 'c', year: 756, importance: 1, places: ['长安'] },
      { id: 'd', year: 754, importance: 2, places: [] },
      { id: 'e', year: 700, importance: 1, places: ['洛阳'] },
    ];
    expect(playbackEvents(cards, 755, trailYears(4)).map((card) => card.id)).toEqual(['b', 'a']);
  });
});
