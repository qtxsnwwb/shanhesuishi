/** 站在船尾摇橹的姿势：两手跟着橹把走，身子随着一推一扳；过低桥时蹲下去。 */
import * as THREE from 'three';

/** beat 是摇到哪一拍，effort 是使多大劲，low 是蹲下多少；都是 0 到 1，beat 除外。 */
export type Rowing = { beat: number; effort: number; low: number };
/** 橹把相对人站的地方：架子在哪、往哪个方向斜上来（和 walk-boat.ts 里的船、橹对得上），turn 是人比船头多转过去多少。 */
export const TOWARD = .45; const REST = new THREE.Vector3(.14, .425, -.626); const UP = new THREE.Vector3(0, .5145, .8575);
const grip = (far: number, { beat, effort }: Rowing) => UP.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), effort ? Math.sin(beat) * .2 * effort : .12).multiplyScalar(far).add(REST).applyAxisAngle(new THREE.Vector3(0, 1, 0), -TOWARD);
/** 两只手各握在哪里，按人的坐标；蹲下时松开橹，扶着膝盖。s 是 1 左手、-1 右手。 */
export const handAt = (s: 1 | -1, row: Rowing) => grip(s > 0 ? .98 : 1.1, row).lerp(new THREE.Vector3(s * .2, .42, .34), Math.min(1, row.low * 1.6));

const DOWN = new THREE.Vector3(0, -1, 0); const [a, b, c, q] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];
/** 一条胳膊伸到 to：上臂、前臂在肘上弯，肘往下往外。都用同一套坐标，from 是肩，rest、low 是垂着时上臂、前臂的方向。 */
export function reach(arm: THREE.Object3D, fore: THREE.Object3D | null, from: THREE.Vector3, to: THREE.Vector3, side: number, rest: THREE.Vector3 = DOWN, long = .264, longer = .27) {
  a.copy(to).sub(from); if (!fore) { arm.quaternion.setFromUnitVectors(rest, a.normalize()); return; }
  const far = Math.min(a.length(), (long + longer) * .985); a.normalize(); const near = (long * long - longer * longer + far * far) / (2 * far); const out = Math.sqrt(Math.max(0, long * long - near * near));
  b.set(side * .55, -1, -.25); b.addScaledVector(a, -b.dot(a)).normalize(); c.copy(a).multiplyScalar(near).addScaledVector(b, out); // 肘
  arm.quaternion.setFromUnitVectors(rest, b.copy(c).normalize()); a.multiplyScalar(far).sub(c).normalize().applyQuaternion(q.copy(arm.quaternion).invert()); fore.quaternion.setFromUnitVectors(rest, a);
}
