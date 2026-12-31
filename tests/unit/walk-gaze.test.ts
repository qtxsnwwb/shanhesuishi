import * as THREE from 'three';
import { afterEach, expect, it } from 'vitest';
import { forget, hidden, look } from '../../src/lib/timeline/walk-gaze';

const at = (yaw: number, pitch = 0, x = 0, z = 0) => { const camera = new THREE.PerspectiveCamera(60, 16 / 9, .1, 900); camera.position.set(x, 1.6, z); camera.lookAt(x + Math.sin(yaw) * Math.cos(pitch), 1.6 - Math.sin(pitch), z + Math.cos(yaw) * Math.cos(pitch)); camera.updateMatrixWorld(); return camera; };
afterEach(forget);
it('没告诉它镜头在哪时，谁都算看得见', () => { expect(hidden(0, -50)).toBe(false); });
it('身后的不画，画面里和画面边上的都画', () => {
  look(at(0)); expect(hidden(0, -30)).toBe(true); expect(hidden(0, 30)).toBe(false);
  for (const a of [-46, 46, 60, -60]) expect(hidden(Math.sin((a * Math.PI) / 180) * 30, Math.cos((a * Math.PI) / 180) * 30)).toBe(false);
  expect(hidden(0, -4)).toBe(false);
});
it('转得不多不用重排，这时画面里的人也都还在', () => {
  expect(look(at(0))).toBe(true); const turned = at(.24, 0, .8, .8); expect(look(turned)).toBe(false);
  const edge = .24 + (46 * Math.PI) / 180; expect(hidden(.8 + Math.sin(edge) * 14, .8 + Math.cos(edge) * 14)).toBe(false); expect(look(at(.3))).toBe(true);
});
it('快垂直往下看时，四面都算看得见', () => { look(at(0, 1.4)); expect(hidden(0, -30)).toBe(false); });
