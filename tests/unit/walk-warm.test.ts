import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { kindOf, sortKinds } from '../../src/lib/timeline/walk-warm';

describe('进城前编译画法', () => {
  const box = new THREE.BoxGeometry(); const [wood, stone] = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()];
  it('同一种材质，单个的和成排的算两套，两个单个的算一套', () => {
    const [a, b] = [new THREE.Mesh(box, wood), new THREE.Mesh(box, wood)]; const row = new THREE.InstancedMesh(box, wood, 3);
    expect(kindOf(a)).toBe(kindOf(b)); expect(kindOf(row)).not.toBe(kindOf(a)); expect(kindOf(new THREE.Mesh(box, stone))).not.toBe(kindOf(a));
  });
  it('看得见的先编，收起来的往后放，都不重复', () => {
    const scene = new THREE.Scene(); const near = new THREE.Mesh(box, wood); const hidden = new THREE.Group(); hidden.visible = false; hidden.add(new THREE.Mesh(box, wood), new THREE.Mesh(box, stone), new THREE.Mesh(box, stone)); scene.add(near, new THREE.Mesh(box, wood), hidden);
    const { first, later } = sortKinds(scene); expect(first).toEqual([near]); expect(later).toEqual([hidden.children[1]]);
  });
});
