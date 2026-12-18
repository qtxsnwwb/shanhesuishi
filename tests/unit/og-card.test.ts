import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import opentype from 'opentype.js';
import { describe, expect, it } from 'vitest';
import { cachedCard, textToPaths, wrapText } from '../../src/lib/timeline/og-card';

const root = resolve(__dirname, '../..');

describe('分享卡片图', () => {
  it('字体子集收全了史事里用到的字（新增史事出现缺字时，重跑 scripts/og/subset-font.py）', () => {
    const font = opentype.parse(new Uint8Array(readFileSync(resolve(root, 'assets/fonts/NotoSerifSC-Bold-subset.ttf'))).buffer);
    const files = [
      ...readdirSync(resolve(root, 'src/eras')).filter((name) => name.endsWith('.md')).map((name) => resolve(root, 'src/eras', name)),
      resolve(root, 'src/lib/timeline/people-aliases.json'),
      resolve(root, 'src/lib/timeline/portraits.json'),
      resolve(root, 'src/lib/timeline/themes.json'),
    ];
    const chars = new Set(files.flatMap((file) => [...readFileSync(file, 'utf8')]));
    // 思源宋体本身就没有的生僻字（扩展 B 区），卡片上会缺；只要不出现在标题、人名里就行。
    // 㸅（辽王朱宪㸅）只在一件事的正文背景里出现，不上卡片标题与摘要；字体子集是从思源宋体切的，没收这个扩展 A 区字。
    const absentFromNoto = new Set(['𡎴', '㸅']);
    const missing = [...chars].filter((char) => /\p{Script=Han}/u.test(char) && !absentFromNoto.has(char) && font.charToGlyphIndex(char) === 0);
    expect(missing).toEqual([]);
  });

  it('折行：超出行数加省略号，行首不放标点', () => {
    expect(wrapText('一二三四五六七', 3, 2)).toEqual(['一二三', '四五…']);
    expect(wrapText('一二三，四五', 3, 3)).toEqual(['一二三，', '四五']);
  });

  it('文字换成字形轮廓，保留颜色', () => {
    const svg = textToPaths('<svg><text x="10" y="20" font-size="30" fill="#a8322a" text-anchor="middle">长安</text></svg>');
    expect(svg).not.toContain('<text');
    expect(svg).toMatch(/<path d="M[^"]+" fill="#a8322a"\/>/);
  });

  it('内容没变的卡片直接用缓存，不再重画', async () => {
    let draws = 0;
    const make = async () => { draws += 1; return Buffer.from([0xff, 0xd8, 0xff, draws]); };
    const input = { kind: 'test', stamp: `${Date.now()}-${Math.random()}` };
    const first = await cachedCard(input, make);
    const second = await cachedCard(input, make);
    expect(draws).toBe(1);
    expect(second.equals(first)).toBe(true);
    await cachedCard({ ...input, stamp: `${input.stamp}-改` }, make);
    expect(draws).toBe(2);
  });
});
