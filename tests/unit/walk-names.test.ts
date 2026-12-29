import { describe, expect, it } from 'vitest';
import { layNames, throughBox, type Name } from '../../src/lib/timeline/walk-names';

const cross = (a: number[], b: number[]) => { const side = (p: number[], x: number, y: number) => (p[2] - p[0]) * (y - p[1]) - (p[3] - p[1]) * (x - p[0]); return side(a, b[0], b[1]) * side(a, b[2], b[3]) < 0 && side(b, a[0], a[1]) * side(b, a[2], a[3]) < 0; };
describe('登高时的名字牌', () => {
  const axis: Name[] = [{ x: 640, y: 545, half: 41 }, { x: 640, y: 385, half: 41 }, { x: 640, y: 338, half: 32 }, { x: 643, y: 322, half: 41 }, { x: 638, y: 330, half: 41 }, { x: 640, y: 485, half: 41 }, { x: 641, y: 312, half: 41 }, { x: 480, y: 305, half: 41 }, { x: 200, y: 310, half: 41 }];
  it('牌子不叠，引线不相交，也不压在别的牌子上', () => {
    for (const shift of [-40, 0, 25]) { const list = axis.map((one, i) => ({ ...one, x: one.x + (i % 2 ? shift : 0) })); const spots = layNames(list, 98, 1280); expect(spots.filter(Boolean).length).toBe(list.length);
      const lines = spots.map((spot, i) => (spot!.from ? [spot!.x + spot!.from * list[i].half, spot!.y, list[i].x, list[i].y] : null));
      spots.forEach((a, i) => spots.forEach((b, k) => { if (k <= i) return; expect(Math.abs(a!.x - b!.x) >= list[i].half + list[k].half || Math.abs(a!.y - b!.y) >= 28).toBe(true); if (lines[i] && lines[k]) expect(cross(lines[i]!, lines[k]!)).toBe(false); }));
      lines.forEach((line, i) => { if (!line) return; for (let t = .04; t < .97; t += .04) { const [x, y] = [line[0] + (line[2] - line[0]) * t, line[1] + (line[3] - line[1]) * t]; spots.forEach((b, k) => { if (k !== i) expect(Math.abs(x - b!.x) > list[k].half || Math.abs(y - b!.y) > 14).toBe(true); }); } });
    }
  });
  it('牌子会盖住别人屋顶的，也分开排（嘉靖那一步的午门和奉天殿）', () => { const spots = layNames([{ x: 640, y: 350, half: 41 }, { x: 640, y: 333, half: 32 }], 90, 1280); expect(spots.every((spot) => spot && spot.from !== 0)).toBe(true); });
  it('不挤的挂在自己屋顶上头', () => { expect(layNames([{ x: 200, y: 300, half: 40 }, { x: 600, y: 300, half: 40 }], 90, 1280).map((spot) => [spot!.x, spot!.from])).toEqual([[200, 0], [600, 0]]); });
});
describe('天边的山名', () => {
  const gate = { x: 0, z: -20, turn: 0, min: [-6, 0, -1], max: [6, 10, 1] };
  it('隔着牌楼看就不标，抬头从顶上看、换个方向看照标', () => { expect(throughBox(gate, [0, 1.7, 0], [0, .1, -1])).toBe(true); expect(throughBox(gate, [0, 1.7, 0], [0, .6, -1])).toBe(false); expect(throughBox(gate, [0, 1.7, 0], [0, .1, 1])).toBe(false); expect(throughBox({ ...gate, turn: Math.PI / 2 }, [5, 1.7, 0], [0, .1, -1])).toBe(false); });
});
