import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { Point } from '../../src/lib/timeline/city-model';
import { readKit } from '../../src/lib/timeline/walk-kit';
import { border, lotusField, peonyBed, trellis, vegBed } from '../../src/lib/timeline/walk-plants';
import { inRing } from '../../src/lib/timeline/walk-space';

const lake: Point[] = [[0, 0], [60, 0], [70, 40], [10, 50]]; const toLine = ([ax, az]: Point, [bx, bz]: Point, x: number, z: number) => { const [dx, dz] = [bx - ax, bz - az]; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
const file = readFileSync('public/walk/plants/shapes.bin'); const raw = gunzipSync(file); const kit = readKit(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);

describe('园林花木', () => {
  it('荷都长在水里，离岸和水道都让开', () => {
    const line: Point[] = [[-5, 25], [75, 22]]; const field = lotusField(lake, { lanes: [{ line, half: 2.5 }], shore: 1.3 }); expect(field.length).toBeGreaterThan(300);
    for (const { x, z } of field) { expect(inRing(lake, x, z)).toBe(true); expect(Math.min(...lake.map((p, i) => toLine(p, lake[(i + 1) % lake.length], x, z)))).toBeGreaterThan(1.7); expect(toLine(line[0], line[1], x, z)).toBeGreaterThan(3.5); }
  });
  it('同样的湖铺出来一样；只沿岸长一圈时湖心空着；躲开码头', () => {
    expect(lotusField(lake)).toEqual(lotusField(lake)); const rim = lotusField(lake, { band: 6 }); expect(rim.length).toBeGreaterThan(40); expect(rim.some(({ x, z }) => Math.hypot(x - 35, z - 23) < 8)).toBe(false);
    const dock: Point[] = [[20, 0], [30, 0], [30, 12], [20, 12]]; expect(lotusField(lake, { avoid: [dock] }).some(({ x, z }) => inRing(dock, x, z))).toBe(false); expect(lotusField(lake, { fill: .5 }).length).toBeLessThan(lotusField(lake).length * .75);
  });
  it('不开花的只有叶；刚出水的只有浮叶；最外一圈是矮叶', () => {
    const plain = new Set(lotusField(lake, { bloom: false }).map(({ kind }) => kind)); expect([...plain].sort()).toEqual(['荷五', '荷六', '荷边'].sort()); expect(new Set(lotusField(lake, { young: true }).map(({ kind }) => kind))).toEqual(new Set(['荷叶浮']));
    for (const { kind, x, z } of lotusField(lake)) if (Math.min(...lake.map((p, i) => toLine(p, lake[(i + 1) % lake.length], x, z))) < 2.9) expect(kind).toBe('荷边');
  });
  it('牡丹都在花台里头', () => { const bed: Point[] = [[0, 0], [12, 3], [11, 7], [-1, 4]]; const list = peonyBed(bed); expect(list.length).toBeGreaterThan(14); expect(list.every(({ x, z }) => inRing(bed, x, z))).toBe(true); });
  it('藤架：顶上铺满，垂叶都在边上，藤干在柱脚', () => {
    const list = trellis({ at: [10, 20], wide: 6, deep: 3, high: 2.8, turn: .6, posts: [[8, 20], [12, 20]] }); const inner = (x: number, z: number) => { const [dx, dz] = [x - 10, z - 20]; return [dx * Math.cos(.6) - dz * Math.sin(.6), dx * Math.sin(.6) + dz * Math.cos(.6)]; };
    for (const { kind, x, z, y } of list) { const [u, v] = inner(x, z).map(Math.abs); if (kind === '藤干') expect(y).toBe(0); else expect(Math.abs(y - 2.8)).toBeLessThan(.6); if (kind === '藤顶') expect(u < 3.4 && v < 1.9).toBe(true); if (kind === '藤檐') expect(Math.min(Math.abs(u - 3), Math.abs(v - 1.5))).toBeLessThan(1e-6); } expect(list.filter(({ kind }) => kind === '藤干').length).toBe(2);
  });
  it('草花边顺着线走，菜在畦里', () => { expect(border([[0, 0], [10, 0]]).every(({ z }) => Math.abs(z) <= .19)).toBe(true); const bed: Point[] = [[0, 0], [8, 0], [8, 3], [0, 3]]; const rows = vegBed(bed); expect(rows.length).toBeGreaterThan(80); expect(rows.every(({ x, z }) => inRing(bed, x, z))).toBe(true); });
  it('每样三级都有，面数一级比一级少，没有坏点', () => {
    for (const name of ['荷一', '荷二', '荷三', '荷四', '荷五', '荷六', '荷边', '荷叶浮', '牡丹一', '牡丹二', '藤顶', '藤檐', '藤蔓', '藤干', '黄杨球', '灌木', '萱草', '玉簪', '青菜', '葱']) { const [a, b, c] = ['', '~mid', '~far'].map((tail) => kit.parts[name + tail].index!.count / 3); expect(a).toBeLessThan(12000); expect(b).toBeLessThan(1500); expect(c).toBeLessThan(230); }
    for (const shape of Object.values(kit.parts)) expect(Array.from(shape.getAttribute('position').array).every(Number.isFinite)).toBe(true);
  });
});
