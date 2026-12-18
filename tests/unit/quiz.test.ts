import { describe, expect, it } from 'vitest';
import { distanceKm, eraOptions, givesAwayEra, locateScore, pickQuestions, seededRandom, titleFor, type QuizCard } from '../../src/lib/timeline/quiz';

const card = (id: string, dynasty: string, place: string, importance = 1): QuizCard => ({ id, year: 1, dynasty, dateLabel: '', title: id, importance, places: [place] });

describe('舆图小试', () => {
  it('距离与寻址计分', () => {
    expect(Math.round(distanceKm({ lon: 108.94, lat: 34.34 }, { lon: 112.45, lat: 34.62 }))).toBeGreaterThan(310);
    expect(locateScore(30)).toBe(100);
    expect(locateScore(2000)).toBe(0);
    expect(locateScore(300)).toBeGreaterThan(locateScore(600));
  });

  it('断代选项：含正确答案、四个不重复、都是邻近朝代', () => {
    const options = eraOptions('唐', seededRandom(7));
    expect(options).toHaveLength(4);
    expect(new Set(options).size).toBe(4);
    expect(options).toContain('唐');
    expect(options.every((name) => ['隋', '唐', '五代', '北宋', '南陈', '南宋'].includes(name))).toBe(true);
  });

  it('出题：寻址要有坐标、地点不重复，次要事件不出', () => {
    const places = { 长安: { lon: 108.9, lat: 34.3 }, 洛阳: { lon: 112.4, lat: 34.6 } };
    const cards = [card('a', '唐', '长安'), card('b', '唐', '长安'), card('c', '隋', '洛阳'), card('d', '唐', '无坐标'), card('e', '唐', '洛阳', 3)];
    const questions = pickQuestions(cards, places, 'locate', seededRandom(3));
    expect(questions).toHaveLength(2);
    expect(new Set(questions.map((q) => q.place!.name)).size).toBe(2);
    expect(questions.every((q) => q.card.importance <= 2)).toBe(true);
  });

  it('断代题不出标题里带朝代字样的事', () => {
    expect(givesAwayEra({ title: '唐肃宗灵武即位', dynasty: '唐' })).toBe(true);
    expect(givesAwayEra({ title: '安史之乱爆发', dynasty: '唐' })).toBe(false);
    const cards = [{ ...card('唐肃宗灵武即位', '唐', '灵武') }, { ...card('安史之乱爆发', '唐', '范阳') }];
    expect(pickQuestions(cards, {}, 'era', seededRandom(1)).map((q) => q.card.id)).toEqual(['安史之乱爆发']);
  });

  it('称号按总分分档', () => {
    expect(titleFor('locate', 480)).toBe('舆地大家');
    expect(titleFor('era', 0)).toBe('再读一卷');
  });
});
