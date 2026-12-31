import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { inOrder, isFloor } from '../../src/lib/timeline/walk-order';

const item = (shape: THREE.BufferGeometry, cast: boolean, renderOrder = 0) => {
  const material = new THREE.MeshStandardMaterial(); const object = new THREE.Mesh(shape, material); object.castShadow = cast; object.receiveShadow = true;
  return { id: 1, object, material, groupOrder: 0, renderOrder, z: 0 };
};
const [plate, box] = [() => new THREE.BoxGeometry(40, .1, 40), () => new THREE.BoxGeometry(4, 3, 4)];
describe('不透明的东西谁先画', () => {
  it('摊开的地面最后画', () => { const [floor, wall] = [item(plate(), false), item(box(), true)]; expect([floor, wall].sort(inOrder)).toEqual([wall, floor]); });
  it('立着的、成批的都不算地面', () => {
    expect(isFloor(item(new THREE.BoxGeometry(12, 6, .1), false).object)).toBe(false);
    const many = new THREE.InstancedMesh(plate(), new THREE.MeshStandardMaterial(), 2); many.receiveShadow = true; expect(isFloor(many)).toBe(false);
  });
  it('指定过先后的照旧', () => { const [floor, wall] = [item(plate(), false, -1), item(box(), true)]; expect([wall, floor].sort(inOrder)).toEqual([floor, wall]); });
});
