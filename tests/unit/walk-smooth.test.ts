// 走动提速（walk-smooth.ts）：并成大片、走近还原，都不许丢东西。
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { afresh, smooth, sole, still } from '../../src/lib/timeline/walk-smooth';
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

describe('看不见的不交代给显卡', () => {
  /** 铺在地上的一块：cast 的当土山。 */
  const sheet = (x: number, z: number, cast = false) => { const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), paint); mesh.position.set(x, .02, z); mesh.receiveShadow = true; mesh.castShadow = cast; return mesh; };
  const faces = (group: THREE.Group) => group.children.filter((one): one is THREE.Mesh => one instanceof THREE.Mesh && one.visible).reduce((sum, { geometry }) => sum + geometry.index!.count / 3, 0);
  it('平铺的并成一块，土山按格并，面一个不少，位置算进形状里', () => { const group = new THREE.Group(); for (let i = 0; i < 9; i += 1) group.add(sheet(i * 50, 0), sheet(i * 50, 40, true)); const world = smooth(worldOf(group)); world.cull(0, 0, 2000); const flat = group.children.filter((one): one is THREE.Mesh => one instanceof THREE.Mesh && !one.castShadow); expect(flat).toHaveLength(1); flat[0].geometry.computeBoundingBox(); expect(flat[0].geometry.boundingBox!.max.x).toBeCloseTo(403); expect(flat[0].geometry.boundingBox!.max.y).toBeCloseTo(.02); expect(group.children.length).toBeLessThan(6); expect(faces(group)).toBe(36); });
  it('雾外头的房子、土山不画，走近了回来；画倒影那一遍照正图来', () => { const group = new THREE.Group(); const far = house(600, 0); const hill = sheet(620, 30, true); group.add(far, hill); const world = smooth(worldOf(group)); world.cull(0, 0, 460); expect([far.visible, hill.visible]).toEqual([false, false]); world.cull(300, 0, 460); expect([far.visible, hill.visible]).toEqual([true, true]); world.cull(300, 0, 80); expect(far.visible).toBe(true); });
  it('晚到的一组也并成大片，走近还原', () => { const group = new THREE.Group(); group.add(house(0, 0)); const world = smooth(worldOf(group)); world.cull(0, 0, 2000); const late = new THREE.Group(); const patch = (x: number) => { const one = new THREE.Group(); one.name = '远处一片'; const shape = new THREE.BoxGeometry(4, 3, 4).translate(x, 0, 500); one.add(new THREE.Mesh(shape, paint)); return one; }; late.add(house(300, 500), patch(320), patch(360)); group.add(late); world.cull(0, 0, 2000); const names = () => late.children.filter(({ visible }) => visible).map(({ name }) => name).filter(Boolean); expect(names()).toEqual(['远处一大片']); world.cull(340, 490, 2000); expect(names()).toEqual(['远处一片', '远处一片']); });
  it('最远一档是空的（太湖石）：过了那么远整堆跳过', () => { const group = new THREE.Group(); const rock = house(0, 0); rock.addLevel(new THREE.Group(), 130); group.add(rock); const world = smooth(worldOf(group)); world.cull(125, 0, 2000); expect(rock.visible).toBe(true); world.cull(140, 0, 2000); expect(rock.visible).toBe(false); world.cull(100, 0, 2000); expect(rock.visible).toBe(true); });
});

describe('成批小件的外壳', () => {
  it('第二批起另套一个，顶点还是那一份；扔掉外壳不动原来的', () => { const shape = new THREE.BoxGeometry(); const lost = vi.fn(); shape.addEventListener('dispose', lost); const pair = [0, 1].map(() => new THREE.InstancedMesh(shape, paint, 2)); const group = new THREE.Group(); group.add(...pair); sole(group, new Set()); expect(pair[0].geometry).toBe(shape); expect(pair[1].geometry).not.toBe(shape); expect(pair[1].geometry.attributes.position).toBe(shape.attributes.position); pair[1].dispose(); expect(lost).not.toHaveBeenCalled(); });
});

describe('不动的不重算位置', () => {
  it('房子只算一次，晚来的也算到，会动的每次都算', () => { const group = new THREE.Group(); const fixed = house(7, 0); const moving = new THREE.Object3D(); group.add(fixed, moving); still(group); group.updateMatrixWorld(); expect(fixed.matrixWorld.elements[12]).toBe(7); const late = house(9, 0); group.add(late); moving.position.x = 3; const again = vi.spyOn(fixed, 'updateMatrixWorld'); group.updateMatrixWorld(); expect(late.matrixWorld.elements[12]).toBe(9); expect(moving.matrixWorld.elements[12]).toBe(3); expect(again).not.toHaveBeenCalled(); });
});

describe('改了位置就整份重交', () => {
  const make = () => { const calls: string[] = []; const gl = { ARRAY_BUFFER: 1, ELEMENT_ARRAY_BUFFER: 2, UNIFORM_BUFFER: 3, STATIC_DRAW: 9, bufferData: (...all: unknown[]) => { calls.push(`整份 ${all[0]} ${all[2]}`); }, bufferSubData: (...all: unknown[]) => { calls.push(`改 ${all[0]} ${all[1]}`); } } as unknown as WebGL2RenderingContext; afresh(gl); return { gl, calls }; };
  it('送来整份的重交；只改一段的、不是顶点的照旧', () => {
    const { gl, calls } = make(); const data = new Float32Array(8);
    gl.bufferSubData(1, 0, data); gl.bufferSubData(1, 16, data); gl.bufferSubData(1, 0, data, 2, 4); gl.bufferSubData(3, 0, data);
    expect(calls).toEqual(['整份 1 9', '改 1 16', '改 1 0', '改 3 0']);
  });
});
