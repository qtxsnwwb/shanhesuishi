import { describe, expect, it } from 'vitest';
import { clipConvex, signedArea, territoryShapes, type TerritoryPolity } from '../../src/lib/timeline/territory';

const square = (x: number, y: number, size: number): Array<[number, number]> => [[x, y], [x + size, y], [x + size, y + size], [x, y + size]];
const flat = (lon: number, lat: number): [number, number] => [lon * 10, -lat * 10];
const area = (rings: Array<Array<[number, number]>>) => rings.reduce((sum, ring) => sum + Math.abs(signedArea(ring)), 0);

describe('势力范围推算', () => {
  it('凸多边形裁剪：两个方块重叠处', () => {
    const result = clipConvex(square(0, 0, 10), square(5, 5, 10));
    expect(Math.abs(signedArea(result))).toBeCloseTo(25, 5);
    expect(clipConvex(square(0, 0, 1), square(5, 5, 1))).toEqual([]);
  });

  it('两个并立政权各占一边，不重叠；不在存续期的政权不画', () => {
    const polities: TerritoryPolity[] = [
      { name: '甲', kind: 'regional', from: 300, territory: [{ from: 300, to: 400, points: [['a1', 100, 35], ['a2', 101, 35], ['a3', 100, 36]] }] },
      { name: '乙', kind: 'regional', from: 300, territory: [{ from: 300, to: 400, points: [['b1', 104, 35], ['b2', 105, 35], ['b3', 104, 36]] }] },
      { name: '丙', kind: 'regional', from: 500, territory: [{ from: 500, to: 600, points: [['c1', 102, 35]] }] },
    ];
    const shapes = territoryShapes(polities, 350, flat);
    expect(shapes.map((shape) => shape.polity.name)).toEqual(['甲', '乙']);
    const [a, b] = shapes;
    // 甲的格子都在乙的西边（剖分的分界在两国之间）。
    const maxX = (rings: Array<Array<[number, number]>>) => Math.max(...rings.flat().map(([x]) => x));
    const minX = (rings: Array<Array<[number, number]>>) => Math.min(...rings.flat().map(([x]) => x));
    expect(maxX(a.polygons)).toBeLessThanOrEqual(minX(b.polygons) + 1e-6);
    expect(a.color).not.toBe(b.color);
  });

  it('每个点管的地方有上限：孤零零一个点只铺一小片', () => {
    const lonely: TerritoryPolity[] = [{ name: '丁', kind: 'neighbor', from: 0, territory: [{ from: 0, to: 10, points: [['d', 120, 30]] }] }];
    const [shape] = territoryShapes(lonely, 5, flat);
    // 上限 3 经度 → 半径 30 的圆以内。
    expect(area(shape.polygons)).toBeLessThanOrEqual(Math.PI * 30 * 30 + 1);
    expect(area(shape.polygons)).toBeGreaterThan(100);
  });

  it('中原王朝优先用朱色', () => {
    const polities: TerritoryPolity[] = [
      { name: '戊', kind: 'central', from: 0, territory: [{ from: 0, to: 10, points: [['e1', 110, 34], ['e2', 112, 34]] }] },
    ];
    expect(territoryShapes(polities, 1, flat)[0].color).toBe('#c0504a');
  });
});
