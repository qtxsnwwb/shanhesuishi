// 走动提速（walk-smooth.ts）：并成大片、走近还原，都不许丢东西。
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { smooth, sole, still } from '../../src/lib/timeline/walk-smooth';
import type { WalkWorld } from '../../src/lib/timeline/walk-world';

const paint = new THREE.MeshStandardMaterial();
/** 一座分远近两档的小房子，40 米外用粗的。 */
const house = (x: number, z: number) => { const lod = new THREE.LOD(); [0, 40].forEach((far) => { const part = new THREE.Group(); part.add(new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4), paint)); lod.addLevel(part, far); }); lod.position.set(x, 0, z); return lod; };
const worldOf = (group: THREE.Group) => ({ group, cull: vi.fn(), dispose: vi.fn() }) as unknown as WalkWorld;
/** 现在画着的房子和片一共盖住几座（每座盒子 12 个三角）。 */
const drawn = (group: THREE.Group) => group.children.filter(({ visible }) => visible).reduce((sum, one) => sum + (one instanceof THREE.LOD ? 1 : (one.children as THREE.Mesh[]).reduce((n, { geometry }) => n + geometry.index!.count / 36, 0)), 0);

describe('远处的院子并成片', () => {
  const group = new THREE.Group(); for (let x = 0; x < 6; x += 1) for (let z = 0; z < 6; z += 1) group.add(house(x * 30 + 5, z * 30 + 5)); const world = smooth(worldOf(group)); const names = () => group.children.filter(({ visible }) => visible).map((one) => one.name || 'LOD');
  it('站得远时只画大片，一座不少', () => { world.cull(-400, 0, 2000); expect(names()).not.toContain('LOD'); expect(names()).toContain('远处一大片'); expect(drawn(group)).toBe(36); });
  it('走近了一座座的房子要回来，也不重着画', () => { world.cull(-400, 0, 2000); world.cull(20, 20, 2000); expect(names()).toContain('LOD'); expect(names()).not.toContain('远处一大片'); expect(drawn(group)).toBe(36); });
  it('来回走几趟都不丢', () => { for (const x of [-400, 90, -400, -20, 60, 400, 150, -60]) { world.cull(x, 40, 2000); expect(drawn(group)).toBe(36); } });
  it('雾外头的整片不画，回来又有', () => { world.cull(-900, 0, 300); expect(drawn(group)).toBe(0); world.cull(-100, 0, 2000); expect(drawn(group)).toBe(36); });
});

describe('成批小件的外壳', () => {
  it('第二批起另套一个，顶点还是那一份；扔掉外壳不动原来的', () => { const shape = new THREE.BoxGeometry(); const lost = vi.fn(); shape.addEventListener('dispose', lost); const pair = [0, 1].map(() => new THREE.InstancedMesh(shape, paint, 2)); const group = new THREE.Group(); group.add(...pair); sole(group, new Set()); expect(pair[0].geometry).toBe(shape); expect(pair[1].geometry).not.toBe(shape); expect(pair[1].geometry.attributes.position).toBe(shape.attributes.position); pair[1].dispose(); expect(lost).not.toHaveBeenCalled(); });
});

describe('不动的不重算位置', () => {
  it('房子只算一次，晚来的也算到，会动的每次都算', () => { const group = new THREE.Group(); const fixed = house(7, 0); const moving = new THREE.Object3D(); group.add(fixed, moving); still(group); group.updateMatrixWorld(); expect(fixed.matrixWorld.elements[12]).toBe(7); const late = house(9, 0); group.add(late); moving.position.x = 3; const again = vi.spyOn(fixed, 'updateMatrixWorld'); group.updateMatrixWorld(); expect(late.matrixWorld.elements[12]).toBe(9); expect(moving.matrixWorld.elements[12]).toBe(3); expect(again).not.toHaveBeenCalled(); });
});
