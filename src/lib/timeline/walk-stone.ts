/** 园子里叠山的石头：太湖石、青石两种，各一张颜色、一张法线，零件在 public/walk/stone/<种类>.bin。
 *  石头由 scripts/walk/blender/stones.py 捏细模、减面、烘焙；依据写在 stones_taihu.py、stones_qing.py 开头。
 *  料子名 q-taihu、q-qing，走地标那一套（walk-marks-skin.ts）：别的零件库里用这两个名字也画得出来。 */
import * as THREE from 'three';
import { loadKit } from './walk-kit';
import { coat } from './walk-skin';

export type StoneKind = 'taihu' | 'qing';
type Slot = { value: THREE.Texture };
/** 近看还要一层细纹，用全城都在用的那张整石（slab），按朝向铺；四米外淡掉。 */
const FINE = `varying vec2 qUv; uniform sampler2D qD, qN, qF, qG; uniform vec3 qB; vec3 qk, qf; float qNear, qSoil = 0.0;
  void qFine() { vec3 w = abs(normalize(vWn)); vec2 at = w.y > max(w.x, w.z) ? vWp.xz : w.x > w.z ? vWp.zy : vWp.xy; at *= qB.x; qf = texture2D(qG, at).rgb; qNear = smoothstep(9.0, 2.0, length(vViewPosition)); }`;
/** 顶点颜色的红是石头挨着石头压出的暗处；蓝比红少的地方是山芯露出来的土和草。 */
export function stonePaint(kind: StoneKind, sheets: { d: Slot; n: Slot; slabD: Slot; slabN: Slot }) {
  const hard = kind === 'qing';
  return coat(new THREE.MeshStandardMaterial({ roughness: .93 }), `q-${kind}`, {
    head: 'varying vec2 qUv;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nqUv = uv;']], pixel: FINE,
    uniforms: { qD: sheets.d, qN: sheets.n, qF: sheets.slabD, qG: sheets.slabN, qB: { value: new THREE.Vector3(hard ? 1.1 : 1.5, hard ? .55 : .75, hard ? 1.5 : 1.7) } },
    paint: [
      ['#include <color_fragment>', `#include <color_fragment>
        qk = texture2D(qN, qUv).rgb; qFine(); { vec3 c = texture2D(qD, qUv).rgb; vec2 wide = vWp.xz * .23 + vWp.y * .17; float spot = texture2D(qF, vWp.xz * .9 + vWp.y * vec2(.7, .4)).g / max(texture2D(qF, wide, 7.0).g, .02);
        c *= mix(1.0, spot, .35 * qNear); c *= .92 + .16 * smoothstep(.3, .7, texture2D(qF, wide * .4).g / max(texture2D(qF, wide, 7.0).g, .02) * .5); 
        #ifdef USE_COLOR
        qSoil = vColor.r > .05 ? clamp(1.0 - vColor.b / vColor.r, 0.0, 1.0) : 0.0;
        { float mean = max(texture2D(qF, wide, 7.0).g, .02), rough = texture2D(qF, vWp.xz * 1.3 + vWp.y * vec2(.6, .5)).g / mean, far = texture2D(qF, vWp.xz * .21 + vWp.y * .3).g / mean; float up = normalize(vWn).y;
          /* 山芯是深色土石，朝上的地方长草；石头台面、石缝里也积一点土 */
          vec3 earth = mix(vec3(.052, .042, .029), vec3(.040, .056, .018), smoothstep(.80, 1.08, far + .35 * up - .14)) * (.35 + .65 * rough * rough);
          float dust = smoothstep(.75, .98, up) * smoothstep(1.02, 1.14, far) * ${hard ? '.75' : '.45'} * smoothstep(.95, .45, vColor.r * qk.b); c = mix(c, earth, max(qSoil, dust)); }
        c *= .55 + .45 * vColor.r;
        #endif
        diffuseColor.rgb = c; }`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness - .10 * qNear * (1.0 - qf.b), .6, 1.0);'],
      ['#include <normal_fragment_maps>', `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 du = dFdx(qUv), dv = dFdy(qUv); vec3 r1 = cross(py, normal), r2 = cross(normal, px); vec3 T = r1 * du.x + r2 * dv.x, B = r1 * du.y + r2 * dv.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
        vec2 b = (qk.xy * 2.0 - 1.0); float z = sqrt(max(.04, 1.0 - dot(b, b))); b += (qf.xy * 2.0 - 1.0) * qB.y * qNear; normal = normalize(normal * z + (T * b.x + B * b.y) * k); }`],
      ['#include <aomap_fragment>', '{ float shut = qk.b;\n#ifdef USE_COLOR\nshut *= vColor.r;\n#endif\nreflectedLight.indirectDiffuse *= .25 + .75 * shut; reflectedLight.directDiffuse *= .55 + .45 * smoothstep(.0, .6, shut); }'],
    ],
  });
}
/** 一种石头的零件：名字 → 几何体；远处用的叫「名字~far」。 */
export async function loadStones(kind: StoneKind) {
  const kit = await loadKit(`stone/${kind}`); return kit && Object.fromEntries(Object.entries(kit.parts).map(([full, shape]) => [full.split('|')[0], shape]));
}
