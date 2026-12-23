import { describe, expect, it } from 'vitest';
import { eraOrdinal, reignAt } from '../../src/lib/timeline/reign';

describe('帝王与年号', () => {
  it('年号的第几年写成汉字', () => {
    expect([1, 2, 10, 14, 20, 23, 61].map(eraOrdinal)).toEqual(['元', '二', '十', '十四', '二十', '二十三', '六十一']);
  });

  it('按朝代和年份说出在位帝王与年号', () => {
    expect(reignAt('唐', 755)?.label).toBe('唐玄宗 · 天宝十四载');
    expect(reignAt('唐', 627)?.label).toBe('唐太宗 · 贞观元年');
    expect(reignAt('唐', 742)?.text).toBe('天宝元年');
    expect(reignAt('清', 1700)?.label).toBe('清圣祖 · 康熙三十九年');
    expect(reignAt('西汉', -121)?.text).toBe('元狩二年');
    expect(reignAt('三国', 208)).toBeNull(); // 曹魏立国前，三国段用的是东汉建安，不在这一段
    expect(reignAt('东汉', 208)?.text).toBe('建安十三年');
    expect(reignAt('唐', 906)?.label).toBe('唐哀帝 · 天祐三年'); // 沿用昭宗年号，年数接着算
    expect(reignAt('唐', 706)?.label).toBe('唐中宗 · 神龙二年');
    expect(reignAt('五代', 914)?.label).toBe('梁末帝 · 乾化四年');
    expect(reignAt('五代', 943)?.label).toBe('晋出帝 · 天福八年');
    expect(reignAt('五代', 947)?.label).toBe('汉高祖 · 天福十二年');
    expect(reignAt('五代', 949)?.label).toBe('汉隐帝 · 乾祐二年');
    expect(reignAt('五代', 958)?.label).toBe('周世宗 · 显德五年');
    expect(reignAt('五代', 960)?.label).toBe('周恭帝 · 显德七年');
    expect(reignAt('中华民国', 1928)?.text).toBe('民国十七年');
  });

  it('没有年号的年代不硬写', () => {
    expect(reignAt('秦', -221)).toBeNull();
    expect(reignAt('西汉', -180)).toBeNull();
  });
});
