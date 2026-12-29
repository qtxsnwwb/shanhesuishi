/** 衣料的质地，不用另外的贴图，在显卡里算：麻布粗，经纬一粗一细，有疙瘩、不反光；绸缎滑，斜纹细，隐隐有团花，转过去的边上发亮。
 *  织纹只画在布上：第二张图的蓝色格记着哪里是能染的布（1）、别的布（.30，清朝那八套 .22）、皮肤（.12）、皮带木头（0）。离远了细纹自己淡掉，不会闪。
 *  谁穿绸、谁穿麻是示意：官员、宫里人、城里的女子穿绸，别的穿麻布。 */
import { ShaderChunk } from 'three';

type Paint = [string, string];
export type Stuff = 'silk' | 'hemp' | /** 绸上织金的折枝小花，妃嫔的上衣。 */ 'gold';
/** 按零件名分料子，例如 people/man-tang。官员、宫里人、城里的女子（披帛绣裙，算富户）穿绸；百姓、兵卒、僧人穿麻。新添的衣服照这个起名，不用另外登记。 */
export const stuffOf = (name: string): Stuff => (/(^|\/)consort-/.test(name) ? 'gold' : /(^|\/)((woman|maid|official|eunuch)-|qing\/(qi|gua)$)/.test(name) ? 'silk' : 'hemp');

/** 两种布交界的点，颜色图里已经混了一半浅灰，光按比例乘会剩下一道白边；所以把浅灰那一份减掉，换上染过的。减多了不低于直接乘的颜色，不然暗处的滚边会减成黑红一条。part 是能染的布占几成，FLESH 是哪里算皮肤。 */
export const TINGE = 'vec3 tinge(vec3 c, vec3 dye, float part) { return mix(max(c * dye, c + part * .8 * (dye - 1.0)), c * dye, smoothstep(.86, .98, part)); }';
export const PART = 'clamp((mark - .34) / .60, 0.0, 1.0)'; export const FLESH = 'smoothstep(.04, .08, mark) * (1.0 - smoothstep(.17, .23, mark))';

const WEAVES: Record<Stuff, number> = { hemp: 0, silk: 1, gold: 2 };

const PIXEL = `varying vec3 vThread, vWarp; uniform float uSilk; float clothOn = 0.0, clothHigh = 0.0, clothMotif = 0.0, clothGold = 0.0;
  float chip(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float grit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chip(i), chip(i + vec2(1.0, 0.0)), f.x), mix(chip(i + vec2(0.0, 1.0)), chip(i + vec2(1.0, 1.0)), f.x), f.y); }
  /** 一枝折枝花：五瓣小花、一段弯梗、三片叶子。p 以花枝当中为原点，一格是 1。 */
  float sprig(vec2 p, float soft) { vec2 f = p - vec2(.07, .13); float r = length(f), a = atan(f.y, f.x); float one = smoothstep(soft, -soft, r - .115 - .045 * cos(a * 5.0 + .6)) * (1.0 - .75 * smoothstep(soft, -soft, r - .032));
    float bend = p.x - .07 + .55 * (p.y - .02) * (p.y - .02) + .10 * (p.y + .05); one = max(one, smoothstep(soft, -soft, abs(bend) - .013) * step(p.y, .03) * step(-.33, p.y)) ; vec2 l1 = p - vec2(-.085, -.075), l2 = p - vec2(.125, -.135), l3 = p - vec2(-.075, -.245);
    l1 = vec2(l1.x * .82 - l1.y * .57, l1.x * .57 + l1.y * .82); l2 = vec2(l2.x * .75 + l2.y * .66, l2.y * .75 - l2.x * .66); l3 = vec2(l3.x * .90 - l3.y * .44, l3.x * .44 + l3.y * .90); float leaf = min(min(length(l1 * vec2(1.0, 2.5)) - .092, length(l2 * vec2(1.0, 2.5)) - .092), length(l3 * vec2(1.0, 2.6)) - .070); return max(one, smoothstep(soft, -soft, leaf) * .85); }
`;
const DYE = `{ float mark = texture2D(normalMap, vNormalMapUv).b; vec3 step3 = fwidth(vThread); float px = max(step3.x, max(step3.y, step3.z));
    clothOn = smoothstep(.155, .21, mark); /* 皮肤 .12，布 .22 往上 */
    if (clothOn > .01 && uSilk > -.5 && px < .018) { /* 几十步开外看不出织纹，不算 */ vec3 side = abs(vWarp); vec2 q = side.y > .8 ? vThread.xz : side.x > side.z ? vThread.zy : vThread.xy; q += 3.0; float worn = grit(q * vec2(13.0, 7.0)) - .5, near = 1.0 - smoothstep(.0009, .0028, px), close = 1.0 - smoothstep(.0004, .0011, px); float tone;
      if (uSilk > 1.5 && mark > .5) { /* 妃嫔：一枝枝疏密匀的小金花，左右交替朝向；远了融成暗纹 */ vec2 cell = q / vec2(.040, .045); float row = floor(cell.y); cell.x += .5 * mod(row, 2.0); vec2 c = fract(cell) - .5; if (mod(floor(cell.x) + row, 2.0) > .5) c.x = -c.x; float away = smoothstep(.0025, .008, px); clothGold = mix(sprig(c, max(px * 30.0, .02)), .10, away) * smoothstep(.80, .95, mark); clothHigh = clothGold * (1.0 - away) * .00016; float twill = sin((q.x + q.y) * 3900.0) * close; worn *= 1.0 - smoothstep(.008, .018, px); tone = worn * .07 + twill * .035; clothHigh += twill * .00004; }
      else if (uSilk > .5) { vec2 cell = q / .092; cell.x += .5 * mod(floor(cell.y), 2.0); vec2 c = fract(cell) - .5; float r = length(c), a = atan(c.y, c.x);
        float bloom = smoothstep(.03, -.03, r - .20 - .055 * cos(a * 6.0)) - .8 * smoothstep(.02, -.02, r - .075) + smoothstep(.022, .0, abs(r - .36)) * .7; clothMotif = bloom * (1.0 - smoothstep(.004, .012, px));
        float twill = sin((q.x + q.y) * 3900.0) * close; worn *= 1.0 - smoothstep(.008, .018, px); tone = worn * .07 + clothMotif * .13 + twill * .035; clothHigh = clothMotif * .00022 + twill * .00004;
      } else { float slub = near > .0 ? grit(q * vec2(34.0, 620.0)) + grit(q * vec2(620.0, 34.0)) - 1.0 : 0.0; float knit = sin(q.x * 2850.0) * sin(q.y * 2850.0) * close; worn *= 1.0 - smoothstep(.008, .018, px); tone = worn * .11 + slub * .13 * near + knit * .10; clothHigh = slub * .00024 * near + knit * .00016; }
      diffuseColor.rgb *= 1.0 + tone * clothOn; /* 金线压在底色上，带一点底色，不是贴上去的白点 */ diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.56, .37, .115) * (.55 + .9 * dot(diffuseColor.rgb, vec3(.333))) + diffuseColor.rgb * .22, clothGold * .72); } }`;
const GLOSS: Paint = ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, uSilk > 1.5 ? .50 - .14 * clothGold : uSilk > .5 ? .58 - .03 * clothMotif : uSilk > -.5 ? .96 : roughness, clothOn);'];
/** 布面有绒、会透一点光，明暗交界处是慢慢过渡的；照硬面算，太阳从侧面来时胸口会劈出一条直线。 */
/** 夜里的人：衣服压暗一点，和月光下的地面相称；头发、帽子、肩头背着眼睛的边上有一线天光和月光，不然黑头发融进夜色，远看像没有头。白天这两句都不起作用。 */
const NIGHT = '(1.0 - smoothstep(.7, 1.9, dot(uSunTint, vec3(.33))))';
export const DUSKY = `diffuseColor.rgb *= 1.0 - .40 * ${NIGHT};`;
export const RIM = (k: number): Paint => ['#include <opaque_fragment>', `{ float dim = ${NIGHT}; if (dim > .01) { float turn = 1.0 - min(1.0, abs(dot(normal, normalize(vViewPosition)))); vec3 wn = inverseTransformDirection(normal, viewMatrix); outgoingLight += dim * ${k.toFixed(3)} * (.02 + turn * turn * turn) * (.45 + .55 * max(0.0, wn.y)) * (skyLight(wn) + uSunTint * .20 * max(0.0, dot(wn, uSun) * .7 + .3)); } }\n#include <opaque_fragment>`];
const HARD = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
/** 反光还照硬面算：背着光的地方本来没有反光，跟着放宽会冒出一片刺白。绸子的反光带着绸子自己的颜色，也收着些，不然太阳一照，深色衣服的肩头就是一片白斑。 */
const SHEEN = 'mix( vec3( 1.0 ), ( .30 + .70 * material.diffuseColor / max( max( material.diffuseColor.r, material.diffuseColor.g ), max( material.diffuseColor.b, .02 ) ) ) * .85, clothOn * step( .5, uSilk ) * step( uSilk, 1.5 ) )';
const SHINE = 'reflectedLight.directSpecular += irradiance';
const SOFT: Paint = ['#include <lights_physical_pars_fragment>', ShaderChunk.lights_physical_pars_fragment.replace(HARD, 'float bareNL = dot( geometryNormal, directLight.direction ); float dotNL = mix( saturate( bareNL ), pow( saturate( ( bareNL + .32 ) / 1.32 ), 1.55 ), clothOn );').replace(SHINE, `$& * ( saturate( bareNL ) / max( dotNL, 1e-4 ) ) * ${SHEEN}`)];
/** 合手、弯臂时宽袖里外两层会交错，露出来的那层法线背着镜头，灰扑扑像半透明；看得见的布，法线一律折到朝镜头这边。然后织纹的高低推一推法线；绸子转过去的边上亮一道。 */
const RELIEF = `{ vec3 eye = normalize(vViewPosition); normal = normalize(normal - 2.0 * min(0.0, dot(normal, eye)) * eye); }
  if (clothOn > .01 && uSilk > -.5) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec2 dh = vec2(dFdx(clothHigh), dFdy(clothHigh)) * clothOn; vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
    float rim = pow(1.0 - min(1.0, abs(dot(normal, normalize(vViewPosition)))), 2.5); diffuseColor.rgb += clothOn * rim * (uSilk > .5 ? .32 : uSilk > -.5 ? .10 : .0) * (diffuseColor.rgb + .05); }`;
/** each：一张材质给许多人穿，料子记在每个人身上（着色器里现成的 vSilk），不用统一的 uSilk。 */
export const weave = (stuff: Stuff, each = false) => ({ head: 'varying vec3 vThread, vWarp;\n', pixel: each ? PIXEL.replace('uniform float uSilk;', 'varying float vSilk;\n#define uSilk vSilk\n') : PIXEL, dye: DYE, relief: `${DUSKY}\n${RELIEF}`, rim: RIM(.16), gloss: GLOSS, soft: SOFT, vertex: ['#include <uv_vertex>', '#include <uv_vertex>\nvThread = position; vWarp = normal;'] as Paint, uniforms: { /** 1 绸，0 麻，-1 素面（量快慢时对比用）。 */ uSilk: { value: WEAVES[stuff] } } });
