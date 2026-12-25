import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Point } from '../../src/lib/timeline/city-model';
import { courtsOf } from '../../src/lib/timeline/walk-courts';
import { markBlock, markWhole, WHOLE } from '../../src/lib/timeline/walk-whole';

const zone = (kind: string, x: number, z: number, w: number, d: number) => ({ zone: { kind }, ring: [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]] as Point[], frame: { x, z, w, d, turn: 0 }, box: [x - w / 2, z - d / 2, x + w / 2, z + d / 2] });

describe('院子墁地', () => {
  it('宫殿、寺庙铺砖，街市、里坊照旧是土', () => { const got = courtsOf([zone('palace', 0, 0, 100, 100), zone('temple', 200, 0, 40, 60), zone('market', 400, 0, 80, 80), zone('ward', 600, 0, 80, 80)], null); expect(got.paved).toHaveLength(2); expect(got.inside(0, 0)).toBe(true); expect(got.inside(400, 0)).toBe(false); });
  it('大街穿过宫城的一段铺御道，城外那段不铺', () => { const got = courtsOf([zone('palace', 0, 0, 100, 100)], [[0, -200], [0, 200]]); expect(got.ways).toHaveLength(1); got.ways[0].forEach(([x, z]) => { expect(Math.abs(x)).toBeLessThan(3); expect(Math.abs(z)).toBeLessThan(51); }); });
  it('大街不经过的，顺自己的中线铺', () => { const got = courtsOf([zone('temple', 200, 0, 40, 60)], [[0, -200], [0, 200]]); expect(got.ways).toHaveLength(1); got.ways[0].forEach(([x]) => expect(Math.abs(x - 200)).toBeLessThan(3)); });
});
describe('整石', () => {
  it('栏杆、踏步是整石，大石台是砌的', () => { const rail = new THREE.BoxGeometry(2, .9, .16); markBlock(rail); expect(rail.attributes.uv.getX(0)).toBe(WHOLE); const base = new THREE.BoxGeometry(20, 1.6, 12); markBlock(base); expect(base.attributes.uv.getX(0)).toBe(0); });
  it('一个零件里有几块，各认各的', () => { const [a, b] = [new THREE.BoxGeometry(2, .9, .16), new THREE.BoxGeometry(6, 2, 4).translate(20, 0, 0)]; const both = new THREE.BufferGeometry(); both.setAttribute('position', new THREE.Float32BufferAttribute([...a.attributes.position.array, ...b.attributes.position.array], 3)); both.setIndex([...a.index!.array, ...Array.from(b.index!.array, (i) => i + a.attributes.position.count)]); markWhole(both); const { uv } = both.attributes; expect(uv.getX(0)).toBe(WHOLE); expect(uv.getX(uv.count - 1)).toBe(0); });
});
