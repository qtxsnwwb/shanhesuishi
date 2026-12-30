/** 不透明的东西谁先画。三维库按料子的编号排，地面往往排在前头：满屏的土路、砖地先算一遍光影，再被房子、墙、人盖掉，全白算。
 *  改成平铺在地上的最后画，别的照旧。都是不透明的、都比过远近，先后换了画面不变；
 *  只有两张面正好贴在一起时谁后画露谁（城门洞口的两层木料就是），所以只挪摊开的大片地面，成批的构件、立着的墙都不挪。 */
import * as THREE from 'three';

type Item = { id: number; object: THREE.Object3D; material: THREE.Material; groupOrder: number; renderOrder: number; z: number };
const met = new WeakMap<THREE.BufferGeometry, boolean>();
/** 摊开的一大片：宽过八米，高不到宽的十分之一。 */
function spread(shape: THREE.BufferGeometry): boolean {
  let flat = met.get(shape); if (flat !== undefined) return flat; if (!shape.boundingBox) shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!; const wide = Math.max(max.x - min.x, max.z - min.z); flat = wide > 8 && max.y - min.y < wide * .1; met.set(shape, flat); return flat;
}
/** 是不是地面：自己不投影、只接别人的影子，又是摊开的。 */
export const isFloor = (object: THREE.Object3D): boolean => !object.castShadow && object.receiveShadow && (object as THREE.Mesh).isMesh && !(object as THREE.InstancedMesh).isInstancedMesh && !(object as THREE.SkinnedMesh).isSkinnedMesh && spread((object as THREE.Mesh).geometry);
export function inOrder(a: Item, b: Item): number {
  if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
  if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
  const gap = Number(isFloor(a.object)) - Number(isFloor(b.object)); if (gap) return gap;
  if (a.material.id !== b.material.id) return a.material.id - b.material.id;
  return a.z !== b.z ? a.z - b.z : a.id - b.id;
}
