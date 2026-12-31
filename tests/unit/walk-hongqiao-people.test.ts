import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { buildHongqiao, FIRST, HONGQIAO } from '../../src/lib/timeline/walk-hongqiao';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { CLEAR, makeLife } from '../../src/lib/timeline/walk-life';
import { sightsOf } from '../../src/lib/timeline/walk-sights';

it('虹桥：人都在岸上和桥面上，不站在桥台的斜坡、木桩外头的水边，也不贴着落脚点', async () => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (String(key).startsWith('create') ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true }); vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), createElementNS: () => ({}), documentElement: {} });
  const raw = readFileSync('public/walk/build/hongqiao.bin'); const world = buildHongqiao(readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)));
  const stops: Array<{ name: string; x: number; z: number; way: number }> = [{ name: '头一眼', x: FIRST.x, z: FIRST.z, way: (FIRST.yaw * Math.PI) / 180 }, ...sightsOf(HONGQIAO, 0, world).filter(({ stand }) => stand[0] > -70 && stand[0] < 70).map(({ name, stand, face }) => ({ name, x: stand[0], z: stand[1], way: Math.atan2(face[0] - stand[0], face[1] - stand[1]) }))]; expect(stops.length).toBeGreaterThan(2);
  const bad: string[] = []; let seen = 0;
  for (const { name, x, z, way } of stops) {
    const life = makeLife(world, 'song', 120, false);
    for (let i = 0; i < 900; i += 1) {
      life.update(1 / 30, i * 33, { x, z, face: way, foot: world.height(x, z) } as never, 1); if (i && i % 90) continue;
      for (const one of life.folks()) { if (one.x < -70) continue; seen += 1; const level = world.height(one.x, one.z); const say = (why: string) => bad.push(`${name} 第${i}帧 ${one.kind} ${one.x.toFixed(1)},${one.z.toFixed(1)} 高${level.toFixed(2)} ${one.why ?? '走着'} ${why}`);
        if (Math.abs(one.z) > 3.9 && (level < -.62 || world.wet(one.x, one.z))) say('在坡里'); if (one.why && one.why !== 'post' && !world.footing(one.x, one.z, true)) say('站在斜坡上');
        if (i === 0 && one.why && Math.hypot(one.x - x, one.z - z) < CLEAR - .3) say('贴着落脚点'); }
    }
    life.dispose();
  }
  expect(seen).toBeGreaterThan(300); expect(bad.slice(0, 12)).toEqual([]); world.dispose();
}, 300_000);
