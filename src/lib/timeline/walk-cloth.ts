/** 衣料的质地，不用另外的贴图，在显卡里算：麻布粗，经纬一粗一细，有疙瘩、不反光；绸缎滑，斜纹细，隐隐有团花，转过去的边上发亮。
 *  织纹只画在布上：第二张图的蓝色格记着哪里是能染的布（1）、不染的布（.22）、皮肤（一半）、皮带木头（0）。离远了细纹自己淡掉，不会闪。
 *  谁穿绸、谁穿麻是示意：官员、宫里人、城里的女子穿绸，别的穿麻布。 */
import { ShaderChunk } from 'three';

type Paint = [string, string];
export type Stuff = 'silk' | 'hemp';
/** 按零件名分料子，例如 people/man-tang。官员、宫里人、城里的女子（披帛绣裙，算富户）穿绸；百姓、兵卒、僧人穿麻。新添的衣服照这个起名，不用另外登记。 */
export const stuffOf = (name: string): Stuff => (/(^|\/)(woman|maid|consort|official|eunuch)-/.test(name) ? 'silk' : 'hemp');

const PIXEL = `varying vec3 vThread, vWarp; uniform float uSilk; float clothOn = 0.0, clothHigh = 0.0, clothMotif = 0.0;
  float chip(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float grit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chip(i), chip(i + vec2(1.0, 0.0)), f.x), mix(chip(i + vec2(0.0, 1.0)), chip(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
const DYE = `{ float mark = texture2D(normalMap, vNormalMapUv).b; vec3 step3 = fwidth(vThread); float px = max(step3.x, max(step3.y, step3.z));
    clothOn = max(smoothstep(.78, .92, mark), smoothstep(.12, .19, mark) * (1.0 - smoothstep(.26, .32, mark)));
    if (clothOn > .01 && uSilk > -.5 && px < .018) { /* 几十步开外看不出织纹，不算 */ vec3 side = abs(vWarp); vec2 q = side.y > .8 ? vThread.xz : side.x > side.z ? vThread.zy : vThread.xy; q += 3.0; float worn = grit(q * vec2(13.0, 7.0)) - .5, near = 1.0 - smoothstep(.0009, .0028, px), close = 1.0 - smoothstep(.0004, .0011, px); float tone;
      if (uSilk > .5) { vec2 cell = q / .092; cell.x += .5 * mod(floor(cell.y), 2.0); vec2 c = fract(cell) - .5; float r = length(c), a = atan(c.y, c.x);
        float bloom = smoothstep(.03, -.03, r - .20 - .055 * cos(a * 6.0)) - .8 * smoothstep(.02, -.02, r - .075) + smoothstep(.022, .0, abs(r - .36)) * .7; clothMotif = bloom * (1.0 - smoothstep(.004, .012, px));
        float twill = sin((q.x + q.y) * 3900.0) * close; worn *= 1.0 - smoothstep(.008, .018, px); tone = worn * .07 + clothMotif * .13 + twill * .035; clothHigh = clothMotif * .00022 + twill * .00004;
      } else { float slub = near > .0 ? grit(q * vec2(34.0, 620.0)) + grit(q * vec2(620.0, 34.0)) - 1.0 : 0.0; float knit = sin(q.x * 2850.0) * sin(q.y * 2850.0) * close; worn *= 1.0 - smoothstep(.008, .018, px); tone = worn * .11 + slub * .13 * near + knit * .10; clothHigh = slub * .00024 * near + knit * .00016; }
      diffuseColor.rgb *= 1.0 + tone * clothOn; } }`;
const GLOSS: Paint = ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, uSilk > .5 ? .50 - .12 * clothMotif : uSilk > -.5 ? .96 : roughness, clothOn);'];
/** 布面有绒、会透一点光，明暗交界处是慢慢过渡的；照硬面算，太阳从侧面来时胸口会劈出一条直线。 */
const HARD = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
/** 反光还照硬面算：背着光的地方本来没有反光，跟着放宽会冒出一片刺白。 */
const SHINE = 'reflectedLight.directSpecular += irradiance';
const SOFT: Paint = ['#include <lights_physical_pars_fragment>', ShaderChunk.lights_physical_pars_fragment.replace(HARD, 'float bareNL = dot( geometryNormal, directLight.direction ); float dotNL = mix( saturate( bareNL ), pow( saturate( ( bareNL + .32 ) / 1.32 ), 1.55 ), clothOn );').replace(SHINE, '$& * ( saturate( bareNL ) / max( dotNL, 1e-4 ) )')];
/** 织纹的高低推一推法线；绸子转过去的边上亮一道。 */
const RELIEF = `if (clothOn > .01 && uSilk > -.5) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec2 dh = vec2(dFdx(clothHigh), dFdy(clothHigh)) * clothOn; vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
    float rim = pow(1.0 - min(1.0, abs(dot(normal, normalize(vViewPosition)))), 2.5); diffuseColor.rgb += clothOn * rim * (uSilk > .5 ? .32 : uSilk > -.5 ? .10 : .0) * (diffuseColor.rgb + .05); }`;
export const weave = (stuff: Stuff) => ({ head: 'varying vec3 vThread, vWarp;\n', pixel: PIXEL, dye: DYE, relief: RELIEF, gloss: GLOSS, soft: SOFT, vertex: ['#include <uv_vertex>', '#include <uv_vertex>\nvThread = position; vWarp = normal;'] as Paint, uniforms: { /** 1 绸，0 麻，-1 素面（量快慢时对比用）。 */ uSilk: { value: stuff === 'silk' ? 1 : 0 } } });
