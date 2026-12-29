import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { readKit } from '../../src/lib/timeline/walk-kit';

const at = (name: string) => `public/walk/${name}.bin`;
const open = (name: string) => { const raw = gunzipSync(readFileSync(at(name))); return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer; };

describe('提前算好的柔光', () => {
  const raw = open('light/hongqiao'); const long = new DataView(raw).getUint32(0, true); const head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, long))); const body = raw.byteLength - 4 - long;
  it('几份数据的长短和写的格数对得上', () => {
    const [x, y, z] = head.grid; expect(head.at.warm - head.at.sky).toBe(x * y * z * 4); expect(head.at.floor - head.at.warm).toBe(x * y * z * 4);
    const first = Math.min(body, ...Object.values(head.parts as Record<string, Record<string, [number, number]>>).flatMap((kit) => Object.values(kit).map(([from]) => from))); expect(first - head.at.floor).toBe(head.floor.w * head.floor.h * 3);
  });
  it('每个零件的点数和零件库里的一样，零件库重做过就要重算', () => {
    for (const [name, spots] of Object.entries(head.parts as Record<string, Record<string, [number, number]>>)) { expect(existsSync(at(name))).toBe(true); const kit = readKit(open(name)); for (const [part, [from, n]] of Object.entries(spots)) { expect(kit.parts[part]?.attributes.color?.count, `${name}/${part}`).toBe(n); expect(from + n).toBeLessThanOrEqual(body); } }
  });
  it('文件不大', () => { expect(readFileSync(at('light/hongqiao')).length).toBeLessThan(900_000); });
});
