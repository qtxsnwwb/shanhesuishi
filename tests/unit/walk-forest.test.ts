import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { kindOf, TREE } from '../../src/lib/timeline/walk-forest';
import { readKit } from '../../src/lib/timeline/walk-kit';

const raw = gunzipSync(readFileSync('public/walk/trees/shapes.bin')); const kit = readKit(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
const KINDS = ['huai', 'yu', 'xing', 'liu', 'song', 'bai', 'guo', 'sang', 'zhu', 'guan'];
describe('树', () => {
  it('每种三个样子，细的和省面的都有枝干和叶子，省面的确实省', () => {
    const size = kit.extra.size as Record<string, { high: number; low: number; wide: number }>;
    for (const kind of [...KINDS, 'wu']) for (const n of kind === 'wu' ? [1, 2] : [1, 2, 3]) {
      const faces = (level: string) => ['bark', 'leaf'].reduce((sum, paint) => { const part = kit.parts[`${kind}${n}${level}|${paint}`]; expect(part, `${kind}${n}${level}|${paint}`).toBeTruthy(); return sum + part.index!.count / 3; }, 0);
      expect(faces('~mid')).toBeLessThan(faces('')); expect(size[`${kind}${n}`].high).toBeGreaterThan(1);
    }
  });
  it('银杏只在宋以后，街上的阔叶树是槐或榆，柳树还是柳树', () => {
    for (const era of ['han', 'tang'] as const) expect(kindOf('ginkgo', 3, 4, .3, era)).toBe('huai'); for (const era of ['song', 'ming'] as const) expect(kindOf('ginkgo', 3, 4, .3, era)).toBe('xing');
    for (let i = 0; i < 40; i += 1) expect(['huai', 'yu']).toContain(kindOf('broad2', i * 97, i * -53, .5, 'tang')); expect(kindOf('willow1', 0, 0, .9, 'song')).toBe('liu');
    expect(TREE.test('rock1')).toBe(false); expect(TREE.test('tuft')).toBe(false);
  });
});
