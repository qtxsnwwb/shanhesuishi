// 小院门楼（走近时换上的那种）：两侧山墙一直砌到屋顶底下，院墙收在门楼外皮，不穿进去；门推得开、走得过。
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { buildWorld } from '../../src/lib/timeline/walk-world';

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) });
});

/** 门楼半宽、山墙厚、院墙瓦顶比墙长出的一点（按墙长的倍数）。 */
const [HALF, THICK, CAP] = [1.5, .17, 1.017];

describe('小院门楼', () => {
  it.each([['汉长安', 2], ['建康', 3], ['隋唐长安', 1], ['临安', 1], ['北京', 4]] as const)('%s 第 %i 步', (name, step) => {
    const world = buildWorld(CITIES.find((city) => city.name === name)!, step); const { blocks } = world; const rooms = world.rooms as typeof world.rooms & { group: THREE.Group }; const all = rooms.sites.filter(({ gate }) => gate); const some = all.filter((_, i) => i % Math.max(1, Math.floor(all.length / 40)) === 0); const wrong: string[] = []; let pent = 0;
    expect(some.length).toBeGreaterThan(10);
    for (const site of some) {
      const { x, z, turn } = site.gate!; const [c, s] = [Math.cos(turn), Math.sin(turn)]; const local = (px: number, pz: number) => [(px - x) * c - (pz - z) * s, (px - x) * s + (pz - z) * c]; const spot = `${Math.round(x)},${Math.round(z)}`;
      site.fences.filter(({ draw }) => draw).forEach((one) => { const mid = local(one.x, one.z)[0]; if (Math.abs(mid) - (one.length * CAP) / 2 < HALF - THICK - .01) wrong.push(`${spot} 院墙伸进门楼`); if (Math.abs(mid) - one.length / 2 > HALF + .01) wrong.push(`${spot} 院墙和门楼之间有缝`); });
      const before = new Set(rooms.group.children); rooms.open(site); const group = rooms.group.children.find((one) => !before.has(one))!; const tops = [0, 0];
      group.traverse((node) => { if (!(node instanceof THREE.Mesh) || node instanceof THREE.InstancedMesh) return; const at = node.geometry.attributes.position; for (let i = 0; i < at.count; i += 1) { const [lx, lz] = local(at.getX(i), at.getZ(i)); if (Math.abs(Math.abs(lx) - HALF) < .01 && Math.abs(lz) < .01) { const k = lx > 0 ? 0 : 1; tops[k] = Math.max(tops[k], at.getY(i)); } } });
      if (Math.min(...tops) < 3.9) wrong.push(`${spot} 山尖没砌到顶 ${tops.map((v) => v.toFixed(2))}`);
      const door = rooms.doorsOf(site).find((one) => Math.hypot(...(local(one.x, one.z) as [number, number])) < 1)!; const walk = () => { for (let lz = .7; lz > -1.3; lz -= .15) { const [px, pz] = [x + lz * s, z + lz * c]; const [a, b] = blocks.push(px, pz, .42, 0); if (Math.hypot(a - px, b - pz) > .05) return false; } return true; };
      // 门外一米就是邻居的后墙：排房子排出来的，单记一笔，别越来越多
      { const [px, pz] = [x + 1.5 * s, z + 1.5 * c]; const [a, b] = blocks.push(px, pz, .42, 0); if (Math.hypot(a - px, b - pz) > .05) pent += 1; }
      if (!door) wrong.push(`${spot} 没有门`); else { if (walk()) wrong.push(`${spot} 门关着也走得过`); door.block.off = true; if (!walk()) wrong.push(`${spot} 门开了走不过`); }
      rooms.shut(site);
    }
    world.dispose(); console.log(`门楼 ${name}${step}：查 ${some.length} 处，门外顶着邻居墙 ${pent} 处`); expect(pent / some.length).toBeLessThan(.12); expect(wrong).toEqual([]);
  }, 120_000);
});
