/** 水面：细浪、映着天、近岸浑浊发浅。站在水边、机器又快的时候，另画一遍倒影，映出岸上的房子和树。 */
import * as THREE from 'three';
import { riverPaint, WATER } from './walk-river';
import { AIR, asScreen, drawRaw, type Skins } from './walk-skin';

export const NOTHING = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); NOTHING.needsUpdate = true;
/** 水面共用的一份（画法在 walk-river.ts）。 */
export const MIRROR = WATER;
/** muddy 是土岸的湖塘，水清一些；另一种是有流向的河。 */
export const waterPaint = (skins: Skins, muddy = false) => riverPaint(skins, muddy);

/** 倒影：把镜头翻到水面底下再画一遍。level 是水面多高；各处不一样高的，给个按 x、z 算的办法。 */
export function makeMirror(renderer: THREE.WebGLRenderer, scene: THREE.Scene, high: number | ((x: number, z: number) => number) = .06) {
  const target = asScreen(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })); const eye = new THREE.PerspectiveCamera(); const [v, plane, clip, corner, up] = [new THREE.Vector3(), new THREE.Plane(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector3(0, 1, 0)];
  const half = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); let on = false;
  return {
    size: (w: number, h: number) => target.setSize(Math.max(4, Math.round(w * .5)), Math.max(4, Math.round(h * .5))),
    on: () => on, off: () => { on = false; MIRROR.uMirrorOn.value = 0; },
    /** hide 是倒影里不用画的东西（草、水花）。 */
    draw: (camera: THREE.PerspectiveCamera, hide: THREE.Object3D[]) => {
      camera.updateMatrixWorld(); const { x, y, z } = camera.position; const level = typeof high === 'number' ? high : high(x, z); const way = camera.getWorldDirection(v); eye.position.set(x, 2 * level - y, z); eye.up.copy(up); eye.lookAt(x + way.x, 2 * level - y - way.y, z + way.z); eye.near = camera.near; eye.far = camera.far; eye.updateMatrixWorld(); eye.projectionMatrix.copy(camera.projectionMatrix);
      MIRROR.uMirrorAt.value.copy(half).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      plane.set(up, -level - .015).applyMatrix4(eye.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = eye.projectionMatrix.elements; corner.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(corner)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
      const shown = hide.map((item) => item.visible); hide.forEach((item) => { item.visible = false; }); MIRROR.uMirrorOn.value = 0; MIRROR.uMirror.value = NOTHING; const before = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.clear(); drawRaw(renderer, scene, eye); renderer.setRenderTarget(before); hide.forEach((item, i) => { item.visible = shown[i]; });
      MIRROR.uMirror.value = target.texture; MIRROR.uMirrorOn.value = 1; on = true;
    },
    dispose: () => { target.dispose(); MIRROR.uMirror.value = NOTHING; MIRROR.uMirrorOn.value = 0; },
  };
}
export const skyOnWater = (cube: THREE.CubeTexture | null) => { AIR.uSky.value = cube; };
