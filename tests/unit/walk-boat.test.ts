import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildHongqiao } from '../../src/lib/timeline/walk-hongqiao';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { handAt, reach } from '../../src/lib/timeline/walk-row';
import { canvas, moored, rowed } from './walk-boat';

describe('虹桥的小船和摇橹', () => {
  canvas();
  it('河边停着船，水面比岸低也上得去、划得动', async () => {
    const raw = readFileSync('public/walk/build/hongqiao.bin'); const world = buildHongqiao(readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)));
    expect(moored(world, '虹桥').length).toBeGreaterThan(0); rowed(world, '虹桥'); world.dispose();
  });
  it('两只手够得着橹把（量到手腕，手掌还有八厘米）', () => {
    const far: Array<[number, string]> = []; for (const s of [1, -1] as const) for (let beat = 0; beat < 6.3; beat += .5) for (const low of [0, 1]) {
      /* 肩：身子往前倾、往橹那边转了一点 */ const from = new THREE.Vector3(s * .166, .288, -.005).applyEuler(new THREE.Euler(.12 + .74 * low, .38 * (1 - low), 0)).add(new THREE.Vector3(0, 1.08 - low * .8, 0)); const to = handAt(s, { beat, effort: 1, low }); const [arm, fore] = [new THREE.Object3D(), new THREE.Object3D()]; reach(arm, fore, from, to, s);
      const down = new THREE.Vector3(0, -1, 0); const elbow = down.clone().multiplyScalar(.264).applyQuaternion(arm.quaternion).add(from); const hand = down.clone().multiplyScalar(.27).applyQuaternion(fore.quaternion).applyQuaternion(arm.quaternion).add(elbow);
      far.push([hand.distanceTo(to), `${s} ${beat.toFixed(1)} ${low}`]);
    }
    far.sort((a, b) => b[0] - a[0]); expect(far[0][0], far[0][1]).toBeLessThan(.08);
  });
});
