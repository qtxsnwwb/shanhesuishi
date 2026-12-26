/** 登得上去的山：坡陡，贴图要从三个方向贴才不会拉成条；土坡上长草，陡的地方露土，零星露几块石头。 */
import * as THREE from 'three';
import { coat, type Skins } from './walk-skin';

/** lush：园林里养护过的土山，草皮盖满，不露土也不露石头。 */
export const slopePaint = (skins: Skins, lush = false) => coat(new THREE.MeshStandardMaterial({ roughness: 1 }), lush ? 'soil-slope-lush' : 'soil-slope', {
  pixel: `uniform sampler2D uEarthD, uEarthN, uGrassD, uGrassN, uStoneD;
    vec3 three(sampler2D t, vec3 p, vec3 w) { return texture2D(t, p.zy).rgb * w.x + texture2D(t, vec2(p.x, -p.z)).rgb * w.y + texture2D(t, p.xy).rgb * w.z; }`,
  uniforms: { uEarthD: { value: skins.earth.d }, uEarthN: { value: skins.earth.n }, uGrassD: { value: skins.grass.d }, uGrassN: { value: skins.grass.n }, uStoneD: { value: skins.stone.d } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec3 up = normalize(vWn); vec3 w = pow(abs(up), vec3(3.0)); w /= w.x + w.y + w.z; vec3 at = vWp;
      float big = three(uEarthD, at * .021, w).g * 1.1 + three(uEarthD, at.zxy * .083, w).g * .7; float tuft = three(uGrassN, at / 2.1, w).b; float clod = three(uEarthD, at / 1.1, w).g;
      float g = smoothstep(.30, .72, .96 + (big - .82) * 1.2 + (tuft - .5) * .6 - (1.0 - smoothstep(.26, .55, up.y)) * .12);${lush ? ' g = .97 + .03 * g;' : ''}
      vec3 e = mix(three(uEarthD, at / 2.6, w), three(uEarthD, at.yzx / 6.7, w), .4), gr = mix(three(uGrassD, at / 2.2, w), three(uGrassD, at.yzx / 5.3, w), .4) * vec3(.86, 1.06, .70);
      vec3 c = mix(e * vec3(1.06, .98, .86), gr, g) * (.46 + .66 * big);
      float rock = smoothstep(.80, .90, three(uEarthD, at.yzx * .37 + .23, w).g * .9 + big * .28) * (1.0 - g * .6); ${lush ? '' : 'c = mix(c, three(uStoneD, at / 1.7, w) * vec3(.56, .54, .48) * (.55 + clod * .8), rock * .8);'}
      diffuseColor.rgb *= mix(vec3(dot(c, vec3(.33))), c, .9);`],
    ['#include <normal_fragment_maps>', `{ vec3 k = mix(three(uEarthN, at / 2.6, w), three(uGrassN, at / 2.2, w), g) * 2.0 - 1.0; normal = normalize(normal + (viewMatrix * vec4(k.x, 0.0, -k.y, 0.0)).xyz * .7); }`],
  ],
});
