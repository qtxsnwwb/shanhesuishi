import { gzipSync } from 'node:zlib';
import { afterEach, expect, it, vi } from 'vitest';
import { loadKit, readKit, unpack } from '../../src/lib/timeline/walk-kit';

/** 照 scripts/walk/blender/kit.py 的 write() 造一份小的：一个三角形，坐标 u16、法线 i8、颜色 u8。 */
function sample() {
  const body: Buffer[] = []; let at = 0;
  const push = (array: ArrayBufferView) => { let raw = Buffer.from(array.buffer, array.byteOffset, array.byteLength); raw = Buffer.concat([raw, Buffer.alloc((4 - (raw.length % 4)) % 4)]); body.push(raw); const here = at; at += raw.length; return here; };
  const item = { n: 3, i: 3, at: {
    position: [push(new Uint16Array([0, 0, 0, 65535, 0, 0, 0, 65535, 65535])), [-1, 0, 2], [2, 4, 1]],
    uv: [push(new Uint16Array([0, 0, 65535, 0, 0, 65535])), [0, 0], [3, .5]],
    normal: [push(new Int8Array([0, 0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0]))], color: [push(new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255]))], bone: [push(new Uint8Array([7, 0, 0, 0, 8, 0, 0, 0, 9, 0, 0, 0]))],
  }, index: push(new Uint16Array([0, 1, 2])) };
  let text = Buffer.from(JSON.stringify({ parts: { 门: item }, bones: ['髋'] })); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
  const long = Buffer.alloc(4); long.writeUInt32LE(text.length); return Buffer.concat([long, text, ...body]);
}
const own = (data: Buffer) => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
afterEach(() => vi.unstubAllGlobals());

it('读出坐标、贴图坐标、法线、颜色和另带的东西', () => {
  const { parts, extra } = readKit(own(sample())); const { position, uv, normal, color, bone } = parts.门.attributes;
  expect([position.getX(1), position.getY(2), position.getZ(2), position.getX(0)]).toEqual([1, 4, 3, -1]);
  expect([uv.getX(1), uv.getY(2)]).toEqual([3, .5]); expect(normal.getZ(0)).toBe(1); expect(color.getY(1)).toBe(1); expect(bone.getX(2)).toBe(9);
  expect(Array.from(parts.门.index!.array)).toEqual([0, 1, 2]); expect(extra).toEqual({ bones: ['髋'] });
});
it('压过的先解开，服务器已经解开的照读', async () => {
  const raw = sample(); expect(new Uint8Array(await unpack(own(gzipSync(raw))))).toEqual(new Uint8Array(raw)); expect(await unpack(own(raw))).toHaveProperty('byteLength', raw.length);
});
it('只下载一次，没下载成返回空、下回再试', async () => {
  const get = vi.fn().mockResolvedValueOnce(new Response('', { status: 404 })).mockResolvedValue(new Response(new Uint8Array(gzipSync(sample())))); vi.stubGlobal('fetch', get);
  expect(await loadKit('build/试')).toBeNull(); const kit = await loadKit('build/试'); expect(Object.keys(kit!.parts)).toEqual(['门']); expect(await loadKit('build/试')).toBe(kit); expect(get).toHaveBeenCalledTimes(2);
});
