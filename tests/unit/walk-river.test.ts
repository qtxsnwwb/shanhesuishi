// 河水里能单独算的部分：哪儿往哪边流、水冲着船的方向、水里立着哪些东西。
import { describe, expect, it } from 'vitest';
import { FLOW, flowNear, ripples, rush, standing } from '../../src/lib/timeline/walk-river';

const river = { line: [[0, 0], [40, 0], [40, 60]] as Array<[number, number]>, half: 6 };
describe('流向', () => {
  it('顺着离得最近的那一段河走；离开河就不流', () => { expect(flowNear([river], 10, 3)).toEqual([FLOW, 0]); expect(flowNear([river], 42, 40)).toEqual([0, FLOW]); expect(flowNear([river], 10, 30)).toEqual([0, 0]); });
  it('停着的船被水冲，顺流走得比水快的船反过来拖出尾迹', () => {
    const still = rush({ x: 0, z: 0, turn: 0, long: 5, wide: 1 }, [FLOW, 0]); expect(still.way).toBeCloseTo(0); expect(still.speed).toBeCloseTo(FLOW);
    const down = rush({ x: 0, z: 0, turn: 0, long: 5, wide: 1, vx: .9 }, [FLOW, 0]); expect(Math.abs(down.way)).toBeCloseTo(Math.PI); expect(down.speed).toBeCloseTo(.9 - FLOW);
    expect(rush({ x: 0, z: 0, turn: 0, long: 5, wide: 1, vx: -.9 }, [FLOW, 0]).speed).toBeCloseTo(.9 + FLOW);
  });
});
it('水里立着的：停着的船、桥墩；岸上的房子和没有桥墩的虹桥不算', () => {
  const block = (x: number, z: number, hw: number, hd: number, low: number, top: number) => ({ x, z, cos: 1, sin: 0, hw, hd, low, top }); const bridge = { x: 20, z: 0, turn: Math.PI / 2, length: 19, wide: 5 };
  const world = { blocks: { all: () => [block(10, 2, 1.75, 7.75, -1, 1), block(10, 30, 4, 4, 0, 5), block(15, 0, 3, 3, 2, 6)] }, bridges: [bridge, { ...bridge, x: 30, name: '虹桥' }], streams: [river], water: (_x: number, z: number) => Math.abs(z) < 6 };
  const list = standing(world, () => .06); expect(list).toHaveLength(3); expect(list[0]).toMatchObject({ long: 15.5, wide: 3.5, post: false }); expect(list[0].turn).toBeCloseTo(Math.PI / 2);
  expect(list.slice(1).map(({ z }) => Math.round(Math.abs(z) * 10) / 10)).toEqual([2.4, 2.4]);
});
it('水波贴图四边接得上，四面都有波，没有哪个方向特别多', () => {
  const { data, width } = ripples().image as { data: Uint8Array; width: number }; const at = (x: number, y: number, c: number) => data[(((y + width) % width) * width + ((x + width) % width)) * 4 + c]; let [seam, inside, xx, yy, xy] = [0, 0, 0, 0, 0];
  for (let y = 0; y < width; y += 1) { seam = Math.max(seam, Math.abs(at(-1, y, 2) - at(0, y, 2))); for (let x = 1; x < width; x += 1) { inside = Math.max(inside, Math.abs(at(x - 1, y, 2) - at(x, y, 2))); const [a, b] = [at(x, y, 0) - 127.5, at(x, y, 1) - 127.5]; xx += a * a; yy += b * b; xy += a * b; } }
  expect(seam).toBeLessThanOrEqual(inside); expect(xx / yy).toBeGreaterThan(.6); expect(xx / yy).toBeLessThan(1.67); expect(Math.abs(xy) / Math.sqrt(xx * yy)).toBeLessThan(.3);
});
