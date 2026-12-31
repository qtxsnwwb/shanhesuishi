/** 身边的树和细件，身后的不画：这些是成批画的，三维库只会整批要、整批不要，转过身去的几十棵树照样把几十万个面算一遍。
 *  每批把镜头里的排在前头、镜头外的排在后头：画正图和倒影只画前一截，画影子照旧全画（身后的树影子会落到眼前来）。
 *  左右各多留十来度和几米，转头、走路时不用每帧重排，也不会有东西从边上慢一拍冒出来。 */
import * as THREE from 'three';

/** 转过这么多才重排（弧度）；边上多留的要比它宽。 */
const TURN = .11; const EDGE = .2; /** 走动两步之间镜头能挪出去多少米。 */ const SLACK = 4;
export function makeWedge() {
  const way = new THREE.Vector3(); let [yaw, tilt, span, x, z] = [9, 9, 0, 1e9, 1e9]; /** 左右两条边朝里的方向。 */ let [ax, az, bx, bz] = [0, 0, 0, 0]; let all = true;
  return {
    /** 镜头转了、走了够多才返回 true。 */
    turn: (camera: THREE.Camera): boolean => {
      const eye = camera as THREE.PerspectiveCamera; if (!eye.isPerspectiveCamera) return false; eye.getWorldDirection(way); const now = Math.atan2(way.x, way.z); const up = Math.asin(THREE.MathUtils.clamp(way.y, -1, 1)); const tall = Math.tan(THREE.MathUtils.degToRad(eye.fov) / 2) / eye.zoom; const wide = tall * eye.aspect; const { x: ex, z: ez } = eye.position;
      if (Math.abs(Math.atan2(Math.sin(now - yaw), Math.cos(now - yaw))) < TURN && Math.abs(up - tilt) < TURN && Math.abs(wide - span) < .01 && Math.hypot(ex - x, ez - z) < 2) return false; [yaw, tilt, span, x, z] = [now, up, wide, ex, ez];
      /* 抬头低头时，画面四角往两边张得更开 */ const steep = Math.min(1.5, Math.abs(up) + TURN); const open = Math.cos(steep) - tall * Math.sin(steep); const half = open > .15 ? Math.atan(wide / open) + EDGE : 9; all = half > 1.45; if (all) return true;
      const [fx, fz] = [Math.sin(now), Math.cos(now)]; const [s, c] = [Math.sin(half), Math.cos(half)]; [ax, az, bx, bz] = [fx * s + fz * c, fz * s - fx * c, fx * s - fz * c, fz * s + fx * c]; return true;
    },
    /** 这么大一团在不在镜头里。 */
    sees: (px: number, pz: number, r: number) => { if (all) return true; const [dx, dz] = [px - x, pz - z]; const room = -(r + SLACK); return dx * ax + dz * az > room && dx * bx + dz * bz > room; },
  };
}
export type Wedge = ReturnType<typeof makeWedge>;
/** 镜头里的排前头。返回排好的和前头有几个。 */
export function front<T>(list: readonly T[], seen: (one: T) => boolean): [T[], number] { const [near, back]: [T[], T[]] = [[], []]; list.forEach((one) => (seen(one) ? near : back).push(one)); const n = near.length; for (const one of back) near.push(one); return [near, n]; }
/** 正图画 shown 个，影子画 whole 个。 */
export function share(mesh: THREE.InstancedMesh, shown: number, whole: number) {
  mesh.count = shown; const { userData } = mesh; userData.shown = shown; userData.whole = whole; if (userData.shared) return; userData.shared = true;
  mesh.onBeforeShadow = () => { mesh.count = userData.whole as number; }; mesh.onAfterShadow = () => { mesh.count = userData.shown as number; };
}
/** 只把用到的那一截送进显卡。 */
export function send(attribute: THREE.InstancedBufferAttribute, n: number) { attribute.clearUpdateRanges(); attribute.addUpdateRange(0, n * attribute.itemSize); attribute.needsUpdate = true; }
