import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { Point } from '../../src/lib/timeline/city-model';
import { readKit } from '../../src/lib/timeline/walk-kit';
import { lotusField, peonyBed } from '../../src/lib/timeline/walk-plants';
import { inRing } from '../../src/lib/timeline/walk-space';

const lake: Point[] = [[0, 0], [60, 0], [70, 40], [10, 50]]; const toLine = ([ax, az]: Point, [bx, bz]: Point, x: number, z: number) => { const [dx, dz] = [bx - ax, bz - az]; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
const file = readFileSync('public/walk/plants/shapes.bin'); const raw = gunzipSync(file); const kit = readKit(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);

describe('园林花木', () => {
  it('荷都长在水里，离岸和水道都让开', () => {
    const line: Point[] = [[-5, 25], [75, 22]]; const field = lotusField(lake, { lanes: [{ line, half: 2.5 }], shore: 1.3 }); expect(field.length).toBeGreaterThan(300);
    for (const { x, z } of field) { expect(inRing(lake, x, z)).toBe(true); expect(Math.min(...lake.map((p, i) => toLine(p, lake[(i + 1) % lake.length], x, z)))).toBeGreaterThan(2.1); expect(toLine(line[0], line[1], x, z)).toBeGreaterThan(3.7); }
  });
  it('同样的湖铺出来一样；只沿岸长一圈时湖心空着；躲开码头', () => {
    expect(lotusField(lake)).toEqual(lotusField(lake)); const rim = lotusField(lake, { band: 6 }); expect(rim.length).toBeGreaterThan(40); expect(rim.some(({ x, z }) => Math.hypot(x - 35, z - 23) < 8)).toBe(false);
    const dock: Point[] = [[20, 0], [30, 0], [30, 12], [20, 12]]; expect(lotusField(lake, { avoid: [dock] }).some(({ x, z }) => inRing(dock, x, z))).toBe(false); expect(lotusField(lake, { fill: .5 }).length).toBeLessThan(lotusField(lake).length * .75);
  });
  it('牡丹都在花台里头', () => { const bed: Point[] = [[0, 0], [12, 3], [11, 7], [-1, 4]]; const list = peonyBed(bed); expect(list.length).toBeGreaterThan(14); expect(list.every(({ x, z }) => inRing(bed, x, z))).toBe(true); });
  it('每样三级都有，面数一级比一级少，没有坏点', () => {
    for (const name of ['荷一', '荷二', '荷三', '荷四', '荷五', '牡丹一', '牡丹二']) { const [a, b, c] = ['', '~mid', '~far'].map((tail) => kit.parts[name + tail].index!.count / 3); expect(a).toBeLessThan(9000); expect(b).toBeLessThan(1300); expect(c).toBeLessThan(160); }
    for (const shape of Object.values(kit.parts)) expect(Array.from(shape.getAttribute('position').array).every(Number.isFinite)).toBe(true);
  });
});
