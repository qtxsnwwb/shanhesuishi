/** 读 Blender 做好的零件库（scripts/walk/blender/kit.py 里 write() 写出的 .bin）。
 *  一个文件装许多零件，整个压过一遍；坐标、贴图坐标压成整数，读出来是能直接拿去摆的几何体。
 *  用法：const kit = await loadKit('build/song'); if (kit) chunk.put('铺子', kit.parts.铺子, 'timber', place(x, y, z, turn)); */
import * as THREE from 'three';
import { markWhole } from './walk-whole';

type Spot = [at: number, lo?: number[], size?: number[]];
type Item = { n: number; i: number; at: Record<string, Spot>; index: number };
export type Kit = { parts: Record<string, THREE.BufferGeometry>; /** 写文件时另外带的东西：骨架、摆法之类。 */ extra: Record<string, unknown> };

/** 把解开压缩的一整块读成零件。normal 是带第四位的整数，着色器只取前三个。 */
export function readKit(raw: ArrayBuffer): Kit {
  const long = new DataView(raw).getUint32(0, true); const { parts, ...extra } = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, long))) as { parts: Record<string, Item> } & Record<string, unknown>; const base = 4 + long;
  const wide = (n: number, [at, lo = [], size = []]: Spot) => { const k = lo.length; const from = new Uint16Array(raw, base + at, n * k); const to = new Float32Array(n * k); for (let i = 0; i < to.length; i += 1) to[i] = (from[i] / 65535) * size[i % k] + lo[i % k]; return new THREE.BufferAttribute(to, k); };
  const shape = ({ n, i, at, index }: Item) => {
    const geometry = new THREE.BufferGeometry();
    for (const [name, spot] of Object.entries(at)) {
      if (spot.length > 1) geometry.setAttribute(name, wide(n, spot));
      else if (name === 'normal') geometry.setAttribute(name, new THREE.BufferAttribute(new Int8Array(raw, base + spot[0], n * 4), 4, true));
      else geometry.setAttribute(name, new THREE.BufferAttribute(new Uint8Array(raw, base + spot[0], n * 4), 4, name !== 'bone'));
    }
    geometry.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(raw, base + index, i) : new Uint32Array(raw, base + index, i), 1));
    geometry.userData.kit = true; return geometry;
  };
  return { parts: Object.fromEntries(Object.entries(parts).map(([name, item]) => [name, name.endsWith('|stone') ? markWhole(shape(item)) : shape(item)])), extra };
}

/** 有的服务器会自己先解开，所以看开头两个字节再决定要不要解。 */
export async function unpack(data: ArrayBuffer): Promise<ArrayBuffer> {
  const head = new Uint8Array(data, 0, 2); if (head[0] !== 0x1f || head[1] !== 0x8b) return data;
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

const shelf = new Map<string, Promise<Kit | null>>();
/** name 是 public/walk/ 底下的路径，不带 .bin。只下载一次；没下载成返回 null，下回再试。 */
export function loadKit(name: string): Promise<Kit | null> {
  if (!shelf.has(name)) shelf.set(name, (async () => { const answer = await fetch(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/${name}.bin`); if (!answer.ok) throw new Error(String(answer.status)); return readKit(await unpack(await answer.arrayBuffer())); })().catch(() => { shelf.delete(name); return null; }));
  return shelf.get(name)!;
}
/** 收走显卡里的零件，内存里留着，下次进城不用再下载。 */
export const restKits = () => shelf.forEach((one) => { void one.then((kit) => Object.values(kit?.parts ?? {}).forEach((geometry) => geometry.dispose())); });
