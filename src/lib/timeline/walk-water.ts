/** 水面：细浪、映着天、近岸浑浊发浅。站在水边、机器又快的时候，另画一遍倒影，映出岸上的房子和树。 */
import * as THREE from 'three';
import { BAKE } from './walk-bake';
import { AIR, coat, type Skins } from './walk-skin';

const NOTHING = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); NOTHING.needsUpdate = true;
export const MIRROR = { /** 1 是引黄河水的河，水黄。 */ uSilt: { value: 0 }, uMirror: { value: NOTHING as THREE.Texture }, uMirrorAt: { value: new THREE.Matrix4() }, /** 0 不用倒影，只映天。 */ uMirrorOn: { value: 0 } };

/** muddy 是土岸的湖塘：岸边按浪头和土包弯弯曲曲地收进去。 */
/** 算过光的地方才写进去的几句：桥洞里、船边上的水面映不到天。 */
const lit = (words: string) => (BAKE.on ? words : '');
export const waterPaint = (skins: Skins, muddy = false) => coat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .16, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), muddy ? 'water-lake' : 'water', {
  head: 'varying vec4 vMirror; uniform mat4 uMirrorAt;', vertex: [['#include <project_vertex>', '#include <project_vertex>\n{ vec4 on = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\non = instanceMatrix * on;\n#endif\nvMirror = uMirrorAt * modelMatrix * on; }']],
  uniforms: { ...MIRROR, uWave: { value: skins.wave } }, pixel: 'varying vec4 vMirror; uniform sampler2D uWave, uMirror; uniform samplerCube uSky; uniform float uMirrorOn, uSilt;',
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec2 gp = vWp.xz; float away = length(vViewPosition); vec3 land = landAt(gp); ${muddy ? 'if (land.b > .01 && land.b < .55 + texture2D(uWave, gp / 23.0).x * .1 + texture2D(uWave, gp / 5.0).y * .03 + sin(uTime * .7 + gp.x * .4) * .003) discard;' : ''} float deep = land.b > .01 ? smoothstep(.5, .98, land.b) : 1.0; float slow = uTime * .5;
      vec2 k = (texture2D(uWave, (gp + vec2(.11, .17) * slow) / 7.3).xy + texture2D(uWave, (gp.yx * vec2(1.0, -1.0) + vec2(-.16, .1) * slow) / 3.7).xy - 1.0) * .5 + (texture2D(uWave, (gp - vec2(.07, .13) * slow) / 19.0).xy - .5) * .8;
      float murk = texture2D(uWave, gp / 61.0 + slow * .002).x; vec3 c = mix(vec3(.170, .138, .076), vec3(.050, .062, .040), deep); ${muddy ? '' : 'c = mix(c, mix(vec3(.190, .140, .070), vec3(.120, .088, .044), deep), uSilt);'} c *= .72 + .56 * murk; diffuseColor.rgb = c;`],
    ['#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(k.x, 0.0, k.y, 0.0)).xyz * (.34 / (1.0 + away * .022)));'],
    ['#include <lights_fragment_maps>', `\n${lit('bakeLook();')}\n#if defined( RE_IndirectDiffuse )\niblIrradiance += PI * skyLight(vec3(0.0, 1.0, 0.0))${lit(' * bakeOpen(vec3(0.0, 1.0, 0.0)) + PI * bakeW')};\n#endif`],
    ['#include <opaque_fragment>', `{ vec3 eye = normalize(vViewPosition); float graze = max(dot(normal, eye), 0.0); float fr = min(.025 + .975 * pow(1.0 - graze, 5.0), .82); vec3 flatN = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
      vec3 back = reflect(-eye, normalize(mix(flatN, normal, .7))); back = (vec4(back, 0.0) * viewMatrix).xyz; back.y = abs(back.y) + .02; vec3 seen = textureCube(uSky, back).rgb${lit(' * min(1.0, bakeOpen(back)) + bakeW * .3')};
      if (uMirrorOn > .5) { vec2 at = vMirror.xy / vMirror.w + k * vec2(.05, .11) / (1.0 + away * .03); vec4 m = texture2D(uMirror, clamp(at, .003, .997)); seen = m.rgb; }
${muddy ? '' : '      seen = mix(seen, seen * vec3(.86, .74, .56), uSilt); fr *= 1.0 - .35 * uSilt;'}
      float edge = smoothstep(.52, .56, land.b) * smoothstep(.68, .58, land.b); outgoingLight = outgoingLight * (1.0 - fr) + seen * fr + uHaze * edge * .05 * smoothstep(.45, .6, murk); }
      #include <opaque_fragment>`],
  ],
});

/** 倒影：把镜头翻到水面底下再画一遍。level 是水面多高。 */
export function makeMirror(renderer: THREE.WebGLRenderer, scene: THREE.Scene, level = .06) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); const eye = new THREE.PerspectiveCamera(); const [v, plane, clip, corner, up] = [new THREE.Vector3(), new THREE.Plane(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector3(0, 1, 0)];
  const half = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); let on = false;
  return {
    size: (w: number, h: number) => target.setSize(Math.max(4, Math.round(w * .5)), Math.max(4, Math.round(h * .5))),
    on: () => on, off: () => { on = false; MIRROR.uMirrorOn.value = 0; },
    /** hide 是倒影里不用画的东西（草、水花）。 */
    draw: (camera: THREE.PerspectiveCamera, hide: THREE.Object3D[]) => {
      camera.updateMatrixWorld(); const { x, y, z } = camera.position; const way = camera.getWorldDirection(v); eye.position.set(x, 2 * level - y, z); eye.up.copy(up); eye.lookAt(x + way.x, 2 * level - y - way.y, z + way.z); eye.near = camera.near; eye.far = camera.far; eye.updateMatrixWorld(); eye.projectionMatrix.copy(camera.projectionMatrix);
      MIRROR.uMirrorAt.value.copy(half).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      plane.set(up, -level + .02).applyMatrix4(eye.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = eye.projectionMatrix.elements; corner.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(corner)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
      const shown = hide.map((item) => item.visible); hide.forEach((item) => { item.visible = false; }); MIRROR.uMirrorOn.value = 0; MIRROR.uMirror.value = NOTHING; const before = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(before); hide.forEach((item, i) => { item.visible = shown[i]; });
      MIRROR.uMirror.value = target.texture; MIRROR.uMirrorOn.value = 1; on = true;
    },
    dispose: () => { target.dispose(); MIRROR.uMirror.value = NOTHING; MIRROR.uMirrorOn.value = 0; },
  };
}
export const skyOnWater = (cube: THREE.CubeTexture | null) => { AIR.uSky.value = cube; };
