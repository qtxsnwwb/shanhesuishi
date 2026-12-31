/** 镜头朝哪、左右看得见多宽。行人一画就是全城的，身后的也送去画，白费显卡；照这里问一声，看不见的就不画。
 *  两边各多留一截：人是隔几帧才重排一次的，转头、走路都不会在画面边上忽然冒出来。 */
import * as THREE from 'three';

const gaze = { on: false, x: 0, z: 0, yaw: 0, half: Math.PI };
const ahead = new THREE.Vector3();
/** 每帧画之前告诉它镜头在哪；转得多了、走得远了返回 true，行人就要重排一遍。 */
export function look(camera: THREE.PerspectiveCamera): boolean {
  camera.getWorldDirection(ahead); const flat = Math.hypot(ahead.x, ahead.z); const tall = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom;
  // 低头、抬头时画面的角上看得更宽；快垂直了就哪边都算看得见。
  const depth = flat - tall * Math.abs(ahead.y); const on = depth > .15; const half = on ? Math.max(1.3, Math.atan2(tall * camera.aspect, depth) + .5) : Math.PI; const yaw = Math.atan2(ahead.x, ahead.z); const { x, z } = camera.position;
  if (on === gaze.on && (!on || (Math.abs(turnOf(yaw - gaze.yaw)) < .25 && Math.abs(half - gaze.half) < .08 && Math.hypot(x - gaze.x, z - gaze.z) < 1.5))) return false;
  Object.assign(gaze, { on, x, z, yaw, half }); return true;
}
const turnOf = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** 这个人一定不在画面里。离镜头近的不问：他的影子可能照进画面。 */
export const hidden = (x: number, z: number) => gaze.on && Math.hypot(x - gaze.x, z - gaze.z) > 6 && Math.abs(turnOf(Math.atan2(x - gaze.x, z - gaze.z) - gaze.yaw)) > gaze.half;
/** 离开世界时忘掉，别带到下一座城。 */
export const forget = () => { gaze.on = false; };
