// 两座浮桥：天津桥只有 605 年那步是浮桥，640 年起是石脚桥；邺城紫陌桥一直是浮桥。零件齐了桥面也要走得通。
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES, isLive } from '../../src/lib/timeline/cities';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { joinKits, marksFiles, useMarks } from '../../src/lib/timeline/walk-marks';
import { buildWorld } from '../../src/lib/timeline/walk-world';

beforeAll(() => { const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true }); vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}) }); });
afterAll(() => useMarks(null));

describe.each([['隋唐洛阳', '天津桥', '天津浮桥', [0], [1, 2, 3, 4]], ['邺城', '紫陌桥', '紫陌浮桥', [1, 2, 3], []]] as const)('%s的%s', (cityName, bridgeName, part, floats, stones) => {
  const city = CITIES.find(({ name }) => name === cityName)!;
  it.each([...floats.map((step) => [step, true] as const), ...stones.map((step) => [step, false] as const)])('第 %i 步是浮桥：%s', async (step, floating) => {
    await new Promise((done) => { setTimeout(done, 5); });
    const kit = joinKits(await Promise.all(marksFiles(city, step).map(async (file) => { const raw = readFileSync(`public/walk/${file}.bin`); return readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)); })))!;
    const mark = city.walk!.marks!.find((one) => one.bridge === bridgeName && isLive(one, step)); expect(Boolean(mark)).toBe(floating); if (mark) expect(mark.part.startsWith(part)).toBe(true);
    useMarks(kit); const world = buildWorld(city, step); const all = world.bridges.filter(({ name }) => name === bridgeName); expect(all).toHaveLength(1); const [bridge] = all; const [c, s] = [Math.cos(bridge.turn), Math.sin(bridge.turn)];
    if (floating) {
      expect(bridge.rise).toBeLessThan(1); // 贴着水
      const deck = kit.parts[`${mark!.part}|timber`]; deck.computeBoundingBox(); const box = deck.boundingBox!; expect(Math.abs(box.max.x - box.min.x - bridge.length)).toBeLessThan(.6); expect(Math.abs(box.max.z - box.min.z - bridge.wide)).toBeLessThan(.6); // 模型和真桥一样长、一样宽
    }
    // 从这头走到那头：桥面中间一路没东西挡，两头是干地
    for (let l = -bridge.length / 2 - 1; l <= bridge.length / 2 + 1; l += .5) for (const m of [-1.5, 0, 1.5]) { const [x, z] = [bridge.x + c * l + s * m, bridge.z - s * l + c * m]; const [a, b] = world.blocks.push(x, z, .4, world.height(x, z) + .1); expect(Math.hypot(a - x, b - z), `${bridgeName} ${l} 走不过去`).toBeLessThan(.05); expect(world.wet(x, z)).toBe(false); }
  }, 300_000);
});
