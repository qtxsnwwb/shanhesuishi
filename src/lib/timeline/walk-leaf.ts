/** 枝叶的料子：一张大图上拼着各种小枝条（scripts/walk/tree_pack.py），树、灌木、草、芦苇都用它。
 *  光在这里自己算：叶子两面都受光，背着光时透亮；影子只取一两个点。叶片叠得厉害，每个点都得省着算。 */
import * as THREE from 'three';
import { loadKit, type Kit } from './walk-kit';
import { AIR, coat } from './walk-skin';

type Box = [x0: number, y0: number, x1: number, y1: number, wide: number, high: number];
export type Leaf = { kit: Kit; map: THREE.Texture; bark: [THREE.Texture, THREE.Texture]; barkN: [THREE.Texture, THREE.Texture]; cells: Record<string, Box>; size: Record<string, { high: number; low: number; wide: number }> };
let loading: Promise<Leaf | null> | null = null; let ready: Leaf | null = null;
/** 只下载一次；没下载成返回 null，下回再试。 */
export function loadLeaf(): Promise<Leaf | null> {
  loading ??= (async () => {
    const loader = new THREE.TextureLoader(); const base = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/trees/`;
    const one = (file: string, colour: boolean) => loader.loadAsync(base + file).then((texture) => { texture.anisotropy = 4; if (colour) texture.colorSpace = THREE.SRGBColorSpace; if (file.startsWith('bark')) texture.wrapS = texture.wrapT = THREE.RepeatWrapping; return texture; });
    const [kit, map, a, b, an, bn] = await Promise.all([loadKit('trees/shapes'), one('leaf.webp', true), one('bark_a.webp', true), one('bark_b.webp', true), one('bark_an.jpg', false), one('bark_bn.jpg', false)]); if (!kit) throw new Error('trees');
    ready = { kit, map, bark: [a, b], barkN: [an, bn], cells: kit.extra.cells as Leaf['cells'], size: kit.extra.size as Leaf['size'] }; return ready;
  })().catch(() => { loading = null; return null; });
  return loading;
}
export const leafNow = () => ready;
/** 收走显卡里的贴图，图片留着。 */
export const restLeaf = () => { if (ready) [ready.map, ...ready.bark, ...ready.barkN].forEach((texture) => texture.dispose()); };

/** 风：一阵一阵从西边来，整棵树慢慢晃，枝梢、柳条晃得多，叶片再各抖各的。loose 是多能飘，key 是这一片的随机数。 */
export const WIND = `vec3 windAt(vec3 at, vec2 root, float high, float loose, float key) {
    float gust = .55 + .45 * sin(uTime * .37 - at.x * .045 + sin(at.z * .031 + uTime * .13) * 1.5); float slow = sin(uTime * .85 - root.x * .21 + root.y * .17) * .6 + sin(uTime * 1.37 + root.y * .3) * .4;
    float swing = loose * loose; vec3 go = vec3(slow * .010 * high * high * .12, 0.0, cos(uTime * .73 + root.x) * .004 * high * high * .12);
    go.x += gust * swing * (.17 * sin(uTime * 1.15 - at.x * .5 + at.z * .23 + key * 1.6) + .11 + .035 * sin(uTime * 3.1 + key * 6.3 + at.y * 1.2)); go.z += gust * swing * .12 * sin(uTime * .95 + at.z * .45 + key * 2.4);
    go += loose * gust * .013 * vec3(sin(uTime * 5.3 + key * 37.0), sin(uTime * 6.1 + key * 53.0) * .7, cos(uTime * 4.7 + key * 41.0)); return go; }`;
/** 屏幕上一格格的疏密花样：两种样子交接时，这个点画这种、那个点画那种，加起来正好一棵。 */
export const SIEVE = 'float sieve() { return fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); }';
/** 光。nw 是朝向，thin 是透不透光，deep 是在树冠里多深（1 在外皮），blend 是用不用影子图（远了改用算的）。 */
export const LEAF_LIGHT = `
  #if NUM_DIR_LIGHTS > 0
  float leafShade(vec2 jit, float thin) {
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      vec4 sc = vDirectionalShadowCoord[0]; vec3 p = sc.xyz / sc.w; p.z += directionalLightShadows[0].shadowBias; if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0 || p.z > 1.0) return 1.0; vec3 way = vWp - cameraPosition;
      if (thin <= 0.0) return sunSoft(directionalShadowMap[0], p); if (dot(way, way) < 64.0) return sunFour(directionalShadowMap[0], p); return sunQuick(directionalShadowMap[0], p, jit); /* 树干柔着取，八米以内的叶子取四格，再远两格 */
    #else
      return 1.0;
    #endif
  }
  /* 只给散开多远：取两点，荷花、牡丹用 */
  float leafShade(vec2 jit) {
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      vec4 sc = vDirectionalShadowCoord[0]; vec3 p = sc.xyz / sc.w; p.z += directionalLightShadows[0].shadowBias; if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0 || p.z > 1.0) return 1.0; return sunQuick(directionalShadowMap[0], p, jit);
    #else
      return 1.0;
    #endif
  }
  #endif
  vec3 leafLight(vec3 colour, vec3 nw, float thin, float deep, float blend) {
    vec3 sum = colour * skyLight(nw) * (.42 + .58 * deep); vec3 look = normalize(vWp - cameraPosition); float front = dot(nw, uSun); float own = smoothstep(-.55, .60, front) * (.35 + .65 * deep);
    #if NUM_DIR_LIGHTS > 0
      float shadeHere = blend > .01 ? leafShade(vec2(.8, .5), thin) : 1.0; float lit = mix(own, shadeHere, blend); vec3 beam = directionalLights[0].color * RECIPROCAL_PI;
      float toward = max(dot(look, uSun), 0.0); float face = mix(max(front, 0.0), clamp(front * .62 + .38, 0.0, 1.0), step(.01, thin));
      sum += colour * beam * lit * face; float awake = smoothstep(1.9, 4.0, uSunTint.r + uSunTint.g + uSunTint.b); /* 夜里为 0：月光下叶子不透亮，免得发绿光 */ sum += colour * vec3(1.12, 1.14, .58) * beam * lit * thin * awake * (.16 * clamp(.4 - front, 0.0, 1.0) + .85 * toward * toward * toward);
    #endif
    #if NUM_HEMI_LIGHTS > 0
      sum += colour * RECIPROCAL_PI * mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, nw.y * .5 + .5);
    #endif
    #if NUM_POINT_LIGHTS > 0
      { IncidentLight lamp; vec3 nv = (viewMatrix * vec4(nw, 0.0)).xyz;
      #pragma unroll_loop_start
      for (int i = 0; i < NUM_POINT_LIGHTS; i ++) { if (pointLights[i].color.r > .01) { getPointLightInfo(pointLights[i], -vViewPosition, lamp); sum += colour * RECIPROCAL_PI * lamp.color * (abs(dot(nv, lamp.direction)) * .7 + .3); } }
      #pragma unroll_loop_end
      }
    #endif
    return sum; }`;
/** 用自己的光，跳过通用的那几段。nw、thin、deep、blend 要先备好。 */
export const lightSwaps = (thin: string): Array<[string, string]> => [
  ['#include <lights_lambert_fragment>', ''], ['#include <lights_fragment_begin>', ''], ['#include <lights_fragment_maps>', ''], ['#include <lights_fragment_end>', `reflectedLight.indirectDiffuse = leafLight(diffuseColor.rgb, nw, ${thin}, deep, blend);`],
  ['#include <bumpmap_pars_fragment>', `${LEAF_LIGHT}\n#include <bumpmap_pars_fragment>`],
];
/** 缩小看时透明边会把叶子吃掉，补回来。 */
const FULL = (size: string) => `{ vec2 td = vMapUv * ${size}; float mip = leafMip = max(0.0, .5 * log2(max(dot(dFdx(td), dFdx(td)), dot(dFdy(td), dFdy(td))))); /* 柳条细长，补多了会糊成一根带子 */ diffuseColor.a *= 1.0 + mip * (vMapUv.x > .667 ? .05 : .20); }`;
/** 每棵树颜色略有深浅：按树根的位置定。 */
/** 贴图是照着新叶拍的，偏艳：压暗一点、往灰绿靠。 */
/** 柳条是不是盛夏的样子：0 是春天的嫩黄绿（各城都用），1 是夏天的绿。城数据里的 walk.season 定，搭街景时换。 */
export const SUMMER = { value: 0 };
export const DULL = 'uniform float uSummer; vec3 dull(vec3 c) { return mix(vec3(dot(c, vec3(.30, .60, .10))), c, .74) * vec3(.90, .87, .84); } /* 柳条（贴图上单占一条）是春天的嫩黄绿 */ vec3 spring(vec2 uv) { return mix(vec3(1.0), mix(vec3(1.36, 1.30, .84), vec3(.76, 1.02, .80), uSummer), step(.6667, uv.x) * step(uv.x, .8330)); }';
export const TINT = 'vec3 treeTint(vec2 root) { float a = fract(sin(dot(floor(root * 4.0), vec2(12.9898, 78.233))) * 43758.5453), b = fract(a * 57.31); return vec3(.90 + .26 * b, .92 + .16 * a, .82 + .30 * (1.0 - b)); }';

/** 按离镜头多远渐隐。band 是（从几米起出现、几米出全、几米起消失、几米没了）。 */
export type Band = { value: THREE.Vector4 };
export const FADE_HEAD = `uniform vec4 uBand; varying vec4 vPart; ${WIND}`;
/** 枝叶（each）换级时一片一片轮着换：两级里同一片的随机数相同，细的这片收走，简的那片正好补上，看不见网点。 */
export const fadeVertex = (sway: string, each = false): Array<[string, string]> => [['#include <begin_vertex>', `#include <begin_vertex>
  { vec3 root = instanceMatrix[3].xyz; vec3 here = (instanceMatrix * vec4(position, 1.0)).xyz; float far = distance(root.xz, cameraPosition.xz); vPart = vec4(smoothstep(uBand.x, uBand.y, far), smoothstep(uBand.z, uBand.w, far), far, color.b);
    if (vPart.x <= 0.0 || vPart.y >= 1.0${each ? ' || color.b * .98 + .01 > vPart.x || color.b * .98 + .01 < vPart.y' : ''}) transformed = vec3(0.0); else { float k = length(instanceMatrix[0].xyz); vec3 go = windAt(here, root.xz, max(0.0, here.y - root.y), ${sway}, color.b) / k; transformed += (transpose(mat3(instanceMatrix)) * go) / k; } }`]];
/** 交接带：这一种画 [1-出来的, 1-消失的] 之间的点，另一种画剩下的。 */
const PART = 'if (vPart.x < 1.0 || vPart.y > 0.0) { float g = sieve(); if (g < 1.0 - vPart.x || g > 1.0 - vPart.y) discard; }';

/** 透明边按多点采样化开，边上不起锯齿。画布自己的透明度不能跟着改，不然边上会透出网页的底色，发白。 */
export const feather = (material: THREE.Material) => { material.alphaToCoverage = true; material.blending = THREE.CustomBlending; material.blendSrc = THREE.OneFactor; material.blendDst = THREE.ZeroFactor; material.blendSrcAlpha = THREE.ZeroFactor; material.blendDstAlpha = THREE.OneFactor; };
/** 透明边怎么收：近处叶边要利落；远了一个点里挤着好几片叶子，就按占了几成来画，不然非有即无，满树碎点、锯齿。soft 从 0 到 1。 */
export const EDGE = (soft: string): [string, string] => ['#include <alphatest_fragment>', `{ float a = diffuseColor.a; float crisp = smoothstep(alphaTest, alphaTest + max(fwidth(a), .001), a); diffuseColor.a = mix(crisp, clamp(a + (sieve() - .5) * .22 * step(.04, a), 0.0, 1.0), ${soft}); if (diffuseColor.a < .05) discard; }`];
/** 一片片枝叶。thin 透光多少。 */
export function leafPaint(leaf: Leaf, band: Band, reach: { value: number }, sharp: boolean) {
  const material = coat(new THREE.MeshLambertMaterial({ map: leaf.map, alphaTest: .38, side: THREE.DoubleSide, vertexColors: true }), `spray${sharp ? '-soft' : ''}`, {
    uniforms: { uBand: band, uShadeReach: reach, uSummer: SUMMER }, head: `${FADE_HEAD} varying vec3 vTint; ${TINT}`, pixel: `varying vec4 vPart; varying vec3 vTint; uniform float uShadeReach; float leafMip = 0.0; ${SIEVE} ${DULL}`,
    vertex: [...fadeVertex('color.g', true), ['#include <uv_vertex>', '#include <uv_vertex>\nvTint = treeTint(instanceMatrix[3].xz);']],
    paint: [
      ['#include <map_fragment>', `#include <map_fragment>\n${FULL('vec2(3072.0, 2560.0)')}\n{ /* 贴到镜头跟前的叶子让开：每一片有自己的远近，叶边先收细再没有，不化成一粒粒黑点 */ float nigh = distance(vWp, cameraPosition); if (nigh < 4.2) { float gone = 1.1 + 2.1 * fract(vPart.w * 13.7); if (nigh < gone) discard; diffuseColor.a *= smoothstep(gone - .3, gone + .8, nigh); } }`],
      ['#include <color_fragment>', 'float deep = vColor.r; diffuseColor.rgb = dull(diffuseColor.rgb) * spring(vMapUv) * vTint * (.80 + .34 * fract(vPart.w * 7.7)) * mix(vec3(1.0), vec3(1.10, 1.02, .78), step(.86, vPart.w) * .8); if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))) * vec3(1.0, 1.12, .92), .22) * 1.05;'],
      ...(sharp ? [EDGE('smoothstep(.5, 2.0, leafMip)')] : []),
      ['#include <normal_fragment_begin>', 'vec3 nw = normalize(vWn); float blend = .85 * (1.0 - smoothstep(uShadeReach * .22, uShadeReach * .70, vPart.z));'], ['#include <normal_fragment_maps>', ''], ...lightSwaps('1.0'),
    ],
  }); if (sharp) feather(material); return material;
}
/** 树皮：阔叶树一种，松柏一种，青桐一种（光滑的青绿皮，只留一点竖纹），看顶点颜色的第四位。 */
export function barkPaint(leaf: Leaf, band: Band, reach: { value: number }) {
  return coat(new THREE.MeshLambertMaterial({ vertexColors: true }), 'bough', {
    uniforms: { uBand: band, uShadeReach: reach, uBarkA: { value: leaf.bark[0] }, uBarkB: { value: leaf.bark[1] }, uBarkAn: { value: leaf.barkN[0] }, uBarkBn: { value: leaf.barkN[1] } }, head: `${FADE_HEAD} varying vec3 vBark;`, pixel: `varying vec4 vPart; varying vec3 vBark; uniform float uShadeReach; uniform sampler2D uBarkA, uBarkB, uBarkAn, uBarkBn; ${SIEVE}`,
    vertex: [...fadeVertex('0.0'), ['#include <uv_vertex>', '#include <uv_vertex>\nvBark = vec3(uv, length((mat3(instanceMatrix) * position).xz)); /* 第三位：离树干多远 */']],
    paint: [
      ['#include <color_fragment>', `${PART} { /* 贴到镜头跟前的横枝跟叶子一起让开，不然光秃秃一根棍子横在眼前；树干不动 */ float nigh = distance(vWp, cameraPosition); if (nigh < 3.0 && vBark.z > .9 && sieve() > smoothstep(2.2, 3.0, nigh)) discard; } float deep = 1.0; bool rough = vColor.a > .5; vec3 tn; { vec3 c; if (rough) { c = texture2D(uBarkA, vBark.xy).rgb; tn = texture2D(uBarkAn, vBark.xy).xyz; } else { c = texture2D(uBarkB, vBark.xy).rgb; tn = texture2D(uBarkBn, vBark.xy).xyz; } if (rough && vColor.a < .9) { c = vec3(.30) * (.80 + .20 * clamp(dot(c, vec3(2.6)), 0.0, 2.0)); tn = mix(vec3(.5, .5, 1.0), tn, .16); } diffuseColor.rgb = c * vColor.rgb; }`],
      ['#include <normal_fragment_begin>', `vec3 nw = normalize(vWn); float blend = 1.0 - smoothstep(uShadeReach * .45, uShadeReach * .92, vPart.z);
        if (vPart.z < 30.0) { vec3 px = dFdx(vWp), py = dFdy(vWp); vec2 du = dFdx(vBark.xy), dv = dFdy(vBark.xy); vec3 r1 = cross(py, nw), r2 = cross(nw, px); vec3 T = r1 * du.x + r2 * dv.x, B = r1 * du.y + r2 * dv.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); nw = normalize(nw + (T * (tn.x - .5) + B * (tn.y - .5)) * k * 2.2); }`], ['#include <normal_fragment_maps>', ''], ...lightSwaps('0.0'),
    ],
  });
}
/** 影子：离人近的画真枝叶，gate 是（几米以内、几米以外）不画。 */
export function shadeOf(leaf: Leaf | null, gate: { value: THREE.Vector2 }, eye: { value: THREE.Vector2 }) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uGate: gate, uEye: eye }); shader.vertexShader = `uniform vec2 uGate, uEye;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float far = distance(instanceMatrix[3].xz, uEye); if (far < uGate.x || far >= uGate.y) transformed = vec3(0.0); }');
  }; material.customProgramCacheKey = () => `tree-shade-${leaf ? 'leaf' : 'bark'}`; return material;
}
export { AIR, coat };
