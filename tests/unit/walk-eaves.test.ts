import { describe, expect, it } from 'vitest';
import { eaveMap } from '../../src/lib/timeline/walk-eaves';
import { Blocks } from '../../src/lib/timeline/walk-space';

const read = (texture: ReturnType<typeof eaveMap>, x: number, z: number, wide: number) => { const data = texture.image.data as Uint8Array; const at = (Math.floor(z + 50) * wide + Math.floor(x + 50)) * 4; return [data[at] / 255 * 60, data[at + 1] / 255 * 8, data[at + 2] / 255 * 60, data[at + 3] / 255 * 8]; };
describe('檐下有多暗的那张图', () => {
  const blocks = new Blocks();
  blocks.roof(0, 0, 40, 20, 0, 5, 12, { eave: 6, half: 10 }); blocks.roof(0, 0, 30, 14, 0, 12, 18, { eave: 13, half: 8 }); // 重檐
  blocks.roof(-30, 30, 10, 1, 0, 2, 3, { eave: 2.5, cap: true }); blocks.roof(30, 30, 10, 10, 0, 0, 5, { eave: 5, half: 5, round: true }); // 墙头瓦、圆台
  blocks.roof(-30, -30, 10, 10, 0, 3, 6, { eave: 3.4, half: 5, thin: .3 }); // 民房
  const map = eaveMap(blocks.all(), [-50, -50], 1, 100, 100);
  it('重檐两层都记，低的在前', () => { const [low, , high] = read(map, 0, 0, 100); expect(low).toBeCloseTo(6, 0); expect(high).toBeCloseTo(13, 0); });
  it('越往里越深，檐口外面是 0', () => { const edge = read(map, 0, 9, 100)[1]; const inside = read(map, 0, 6, 100)[1]; expect(edge).toBeLessThan(1); expect(inside).toBeGreaterThan(3); expect(read(map, 0, 15, 100)[0]).toBe(0); });
  it('墙头瓦、平台、民房不算', () => { expect(read(map, -30, -30, 100)[0]).toBe(0); expect(read(map, -30, 30, 100)[0]).toBe(0); expect(read(map, 30, 30, 100)[0]).toBe(0); });
});
