import { describe, expect, it } from 'vitest';
import portraits from '../../src/lib/timeline/portraits.json';
import { portraitOf, portraitPage, sealKind, sealSvg } from '../../src/lib/timeline/portrait';

describe('人物形象', () => {
  it('有古画的人给出图片路径和来源', () => {
    const name = Object.keys(portraits)[0];
    const picture = portraitOf(name);
    expect(picture?.src).toBe(`/portraits/${name}.jpg`);
    expect(picture?.source).toBeTruthy();
    expect(picture?.ratio).toBeGreaterThan(0);
    expect(portraitOf('不存在的人')).toBeNull();
  });

  it('来源页指向维基共享资源', () => {
    expect(portraitPage('A b.jpg')).toBe('https://commons.wikimedia.org/wiki/File:A_b.jpg');
  });

  it('按身份区分名章样式', () => {
    expect(sealKind('唐太宗', 626)).toBe('ruler');
    expect(sealKind('武则天', 654)).toBe('ruler');
    expect(sealKind('长孙皇后', 626)).toBe('consort');
    expect(sealKind('魏徵', 626)).toBe('subject');
    expect(sealKind('楚庄王', -613)).toBe('ruler');
    expect(sealKind('孙中山', 1912)).toBe('modern');
  });

  it('名章从右列读起', () => {
    const svg = sealSvg('孟获', 'subject', 100);
    const xs = [...svg.matchAll(/<text x="([\d.]+)"[^>]*>(.)<\/text>/g)].map((m) => [m[2], Number(m[1])] as const);
    expect(xs).toHaveLength(2);
    expect(Object.fromEntries(xs)['孟']).toBeGreaterThan(Object.fromEntries(xs)['获']);
    expect(svg).toContain('aria-label="孟获的名章"');
  });
});
