/** 街景的质感：贴图、光和雾、各种料子的着色。贴图由 scripts/walk/textures.py 算出来，放在 public/walk/。
 *  墙、地、石头按世界坐标铺贴图，不管零件怎么拼、多大，一块砖永远是一块砖那么大。
 *  没有显卡加速的机器，或者贴图没下载成功，就不用这一套，仍用 walk-parts.ts 里现画的老料子。 */
import { WHOLE_HEAD, WHOLE_VERTEX } from './walk-whole';
import * as THREE from 'three';
import { BAKE, BAKE_AMBIENT, BAKE_PIXEL, BAKED } from './walk-bake';
import { EAVE_PIXEL } from './walk-eaves';
import { facadeSkin } from './walk-facade';
import { FOLK, withFolk } from './walk-shade';
import { SUNMAP, SUN_PIXEL } from './walk-sunmap';
import type { Era, Paint } from './walk-parts';
import { LANDED, loadScan, restScan, scanPaints, type Scan, type Tier } from './walk-scan';

// ---------- 所有料子共用的光、雾、地图 ----------
export const AIR = {
  uTime: { value: 0 }, /** 太阳（夜里是月亮）在哪边。 */ uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunTint: { value: new THREE.Color() },
  /** 天边的颜色，和朝着太阳那一边的颜色。 */ uHaze: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, /** 雾：每米多浓、到哪里全看不见。 */ uFog: { value: new THREE.Vector2(.0024, 460) },
  /** 整座城从上往下看的一张图：红是墙根屋角（挡住天光），绿是踩秃的地，蓝是离水多近。 */ uLand: { value: null as THREE.Texture | null }, uLandBox: { value: new THREE.Vector4(0, 0, 1, 1) }, /** 屋檐多高、往里多深（walk-eaves.ts）。 */ uEaves: { value: null as THREE.Texture | null },
  /** 天光：朝上、朝旁边、朝下的面各照到什么颜色，朝着太阳那边再添一点；最后一个数是多亮。比逐点查环境图省一半多的工夫。 */
  uAbove: { value: new THREE.Color() }, uBeside: { value: new THREE.Color() }, uBelow: { value: new THREE.Color() }, uToward: { value: new THREE.Color() }, uAmple: { value: 1 },
  /** 黄土和草地另收一收颜色：晒到的、影子里的各乘一份。只有黄昏用，不然黄土染成红土。 */ uSoilLit: { value: new THREE.Color(1, 1, 1) }, uSoilDim: { value: new THREE.Color(1, 1, 1) },
  /** 天空的六面图，水面映的就是它。 */ uSky: { value: null as THREE.CubeTexture | null },
};
/** 色调：AgX 上加一点反差和饱和，不然发灰。只改「自定义」这一格，不影响页面上别的三维画面。 */
const TONE = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
/** 把调色那段代码换上。一开门就要换：贴图迟迟下不来、退回老料子时，圆明园的零件还是按新料子编的，里面用到 skyish，没换就编不出来、整块不见。 */
export const readyTone = () => {
  const chunk = THREE.ShaderChunk as unknown as Record<string, string>;
  if (chunk.tonemapping_pars_fragment.includes(TONE)) chunk.tonemapping_pars_fragment = chunk.tonemapping_pars_fragment.replace(TONE, `float skyish = 0.0; /* 这一点有几成是天、雾、映着天的水 */
  vec3 CustomToneMapping( vec3 color ) {
    if (toneMappingExposure < 0.0) { color = max(color, 0.0); return mix(pow((color + .055) / 1.055, vec3(2.4)), color / 12.92, vec3(lessThanEqual(color, vec3(.04045)))); } /* 画倒影：要原原本本的光，这里先反着算一遍，正好和后面转屏幕颜色那一步抵消 */
    const mat3 inset = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
    const mat3 outset = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
    color *= toneMappingExposure; color = LINEAR_SRGB_TO_LINEAR_REC2020 * color; color = inset * color; color = max(color, 1e-10); color = log2(color); color = (color + 12.47393) / (4.026069 + 12.47393); color = clamp(color, 0.0, 1.0);
    vec3 x2 = color * color; vec3 x4 = x2 * x2; color = 15.5 * x4 * x2 - 40.14 * x4 * color + 31.96 * x4 - 6.868 * x2 * color + 0.4298 * x2 + 0.1191 * color - 0.00232;
    color = pow(max(color, 0.0), vec3(1.38)); float l = dot(color, vec3(0.2126, 0.7152, 0.0722)); float dark = step(2.2, toneMappingExposure); float k = (color.r - color.b) / max(l, .02); float warm = smoothstep(.10, .22, k) * smoothstep(-.10, .0, (color.r - color.g) / max(l, .02)) * smoothstep(.02, .09, l); float blue = smoothstep(.15, .4, -k); color = mix(vec3(1.0), mix(vec3(.965, 1.0, 1.05), vec3(1.0), max(warm, blue)), dark) * l + (color - l) * mix(1.24, mix(mix(.5, 1.1, blue * (1.0 - (1.0 - skyish) * smoothstep(.28, .58, -k))), 1.2, warm), dark); /* 夜里（曝光开得大）人眼在暗处分不清颜色，只剩青灰；灯火照亮的地方照旧是暖的。灯火一定是红不低于绿，亮绿的苗、树叶不能算；很暗的红墙也不能算。天本来就蓝，照旧；很艳的蓝衣服、蓝琉璃不能跟着天算，不然像自己发光 */
    color = outset * color; color = pow(max(vec3(0.0), color), vec3(2.2)); color = LINEAR_REC2020_TO_LINEAR_SRGB * color; return clamp(color, 0.0, 1.0);
  }`);
  const sky = THREE.ShaderLib.backgroundCube; if (!sky.fragmentShader.includes('skyish')) sky.fragmentShader = sky.fragmentShader.replace('#include <tonemapping_fragment>', '#ifdef TONE_MAPPING\n  skyish = 1.0;\n#endif\n#include <tonemapping_fragment>');
};
export const useTone = (renderer: THREE.WebGLRenderer) => { readyTone(); renderer.toneMapping = THREE.CustomToneMapping; };
/**
 * 往贴图上画一遍街景（水里的倒影），用的就是画屏幕那套画法。
 * three 平时给贴图另编一套，全城六七十种，头一回走到水边要卡好几秒到二十几秒；
 * 把贴图标成和屏幕一样的输出，曝光给负数，上面那句就把颜色原样还回来。
 */
export const asScreen = <T extends THREE.WebGLRenderTarget>(target: T): T => { (target as T & { isXRRenderTarget?: boolean }).isXRRenderTarget = true; target.texture.colorSpace = THREE.SRGBColorSpace; return target; };
export const drawRaw = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.Camera) => { const bright = renderer.toneMappingExposure; renderer.toneMappingExposure = -1; renderer.render(scene, eye); renderer.toneMappingExposure = bright; };

type Swap = [from: string, to: string];
type Coat = { /** 顶点里另加的声明和改动。 */ head?: string; vertex?: Swap[]; /** 像素里另加的。 */ pixel?: string; paint?: Swap[]; uniforms?: Record<string, THREE.IUniform> };
const AIR_PIXEL = `varying vec3 vWp; varying vec3 vWn; uniform float uTime; uniform vec3 uSun, uSunTint, uHaze, uGlow, uAbove, uBeside, uBelow, uToward; uniform float uAmple; uniform vec2 uFog; uniform sampler2D uLand; uniform vec4 uLandBox;
  vec3 hazeAt(vec3 way) { return mix(uHaze, uGlow, pow(max(dot(way, uSun), 0.0), 5.0) * .8); }
  vec3 skyLight(vec3 n) { vec3 c = n.y > 0.0 ? mix(uBeside, uAbove, n.y) : mix(uBeside, uBelow, -n.y); float to = dot(n, uSun) * .5 + .5; return (c + uToward * to * to) * uAmple; }
  vec3 landAt(vec2 p) { vec2 q = (p - uLandBox.xy) * uLandBox.zw; vec3 v = texture2D(uLand, q).rgb; vec2 e = step(vec2(0.0), q) * step(q, vec2(1.0)); return v * e.x * e.y; }
  ${EAVE_PIXEL}`;
/** 算过光的地方换一套散光；fake 是原来按那张俯视图猜的墙根暗影，有真的就不要了。 */
const airPixel = (lit = true) => (BAKE.on && lit ? `${AIR_PIXEL}\nconst float fake = 0.0;\n${BAKE_PIXEL}` : `${AIR_PIXEL}\nconst float fake = 1.0;\n`); const ambient = () => (BAKE.on ? BAKE_AMBIENT : AMBIENT); const kind = (name: string) => (BAKE.on ? `${name}+bake` : name);
const MIST = `#include <opaque_fragment>
  { float far = distance(vWp, cameraPosition); vec3 way = (vWp - cameraPosition) / far; float mist = 1.0 - exp(-far * uFog.x); mist = max(mist * mix(1.0, .55, clamp(way.y * 5.0, 0.0, 1.0)), smoothstep(uFog.y * .62, uFog.y * .97, far)); gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeAt(way), mist);
  #ifdef TONE_MAPPING
    skyish = max(skyish, mist);
  #endif
  }`;
const AMBIENT = `
  #if defined( RE_IndirectDiffuse )
    { vec3 wn = inverseTransformDirection(geometryNormal, viewMatrix); iblIrradiance += PI * eaveOpen(vWp, wn) * skyLight(wn); }
  #endif
  #if defined( RE_IndirectSpecular )
    radiance += eaveOpen(vWp, inverseTransformDirection(geometryNormal, viewMatrix)) * skyLight(inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix));
  #endif`;
/** 影子边上的柔化：三乘三个点按落在哪一格加权，比自带的十六个点省将近一半。只换我们自己料子里的这一段。 */
const softShade = () => {
  const whole = THREE.ShaderChunk.shadowmap_pars_fragment; const from = whole.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'); const to = whole.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', from); if (from < 0 || to < 0) return withFolk(whole);
  const head = whole.slice(0, from).replace('if ( frustumTest ) {', 'if ( ! frustumTest ) shadow = eaveSun(vWp, normalize(vWn).y);\n\t\tif ( frustumTest ) {');
  return withFolk(`${head}#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      shadow = sunSoft(shadowMap, shadowCoord.xyz);
    ${whole.slice(to)}`.replace('float getShadow(', `${SUN_PIXEL}\n\tfloat getShadow(`));
};
/** 给一种料子套上共用的雾和世界坐标，再加上它自己的画法。name 要各不相同，不然显卡程序会串。 */
export function coat<T extends THREE.Material>(material: T, name: string, { head = '', vertex = [], pixel = '', paint = [], uniforms = {} }: Coat = {}): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, AIR, FOLK, SUNMAP, BAKE.on && BAKED, uniforms);
    shader.vertexShader = `varying vec3 vWp; varying vec3 vWn; uniform float uTime;\n${head}\n${shader.vertexShader}`;
    for (const [from, to] of vertex) shader.vertexShader = shader.vertexShader.replace(from, to);
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 at = vec4(transformed, 1.0); vec3 up = objectNormal;
      #ifdef USE_INSTANCING
        at = instanceMatrix * at; mat3 im = mat3(instanceMatrix); up /= max(vec3(1e-6), vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]))); up = im * up;
      #endif
      vWp = (modelMatrix * at).xyz; vWn = mat3(modelMatrix) * up; }`);
    shader.fragmentShader = `${airPixel()}\n${pixel}\n${shader.fragmentShader}`.replace('#include <shadowmap_pars_fragment>', softShade());
    for (const [from, to] of paint) shader.fragmentShader = shader.fragmentShader.replace(from, to);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', ambient()).replace('#include <opaque_fragment>', MIST).replace('#include <fog_fragment>', '');
  };
  material.customProgramCacheKey = () => kind(name); material.userData.misty = true; return material;
}
/** 别处来的普通料子（小人、行人、船、灯）也融进同一层雾里，原来的画法不动。 */
export function mist(material: THREE.Material) {
  if (material.userData.misty) return; const before = material.onBeforeCompile; const key = material.customProgramCacheKey(); material.userData.misty = true; const fade = material.blending === THREE.AdditiveBlending ? 'vec3(0.0)' : 'hazeAt(way)';
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer); Object.assign(shader.uniforms, AIR, BAKE.on && BAKED);
    const lit = shader.fragmentShader.includes('#include <lights_fragment_maps>'); /* 不受光的料子（灯火、光晕）没有法线，也用不着查光 */
    shader.vertexShader = `varying vec3 vWp; varying vec3 vWn;\n${shader.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 at = vec4(transformed, 1.0); vec3 up = ${lit ? 'objectNormal' : 'vec3(0.0, 1.0, 0.0)'};
      #ifdef USE_INSTANCING
        at = instanceMatrix * at; up = mat3(instanceMatrix) * up;
      #endif
      vWp = (modelMatrix * at).xyz; vWn = mat3(modelMatrix) * up; }`);
    shader.fragmentShader = `${airPixel(lit)}\n${shader.fragmentShader}`.replace('#include <lights_fragment_maps>', ambient()).replace('#include <opaque_fragment>', MIST.replace('hazeAt(way)', fade)).replace('#include <fog_fragment>', '');
  };
  material.customProgramCacheKey = () => kind(`mist-${fade}-${key}`); material.needsUpdate = true;
}

// ---------- 贴图 ----------
const FLAT = ['earth', 'grass', 'rammed', 'brick', 'stone', 'plaster', 'tile', 'thatch', 'wood', 'bark', 'mat'] as const;
type Name = (typeof FLAT)[number];
export type Skins = Record<Name, { d: THREE.Texture; n: THREE.Texture }> & { /** 没有缝的整石。 */ slab: { d: THREE.Texture; n: THREE.Texture }; wave: THREE.Texture; leaf: THREE.Texture; needle: THREE.Texture; strand: THREE.Texture; hide: THREE.Texture; /** 扫描来的真材质；有它就不用上面那些程序画的。 */ scan?: Scan; /** 朱漆、彩画、琉璃、宫墙照旧用原来的（整座城）。 */ keep?: boolean };
let loading: Promise<Skins | null> | null = null; let common: Promise<[wave: THREE.Texture, leaf: THREE.Texture, needle: THREE.Texture, strand: THREE.Texture, hide: THREE.Texture, slabD: THREE.Texture, slabN: THREE.Texture]> | null = null;
/** 贴图只下载一次；有一张没下载成就整套不用，下回再试。只要还有贴图陆续下好就接着等；连着 patience 毫秒一张都没来，或者一共等了一分半（patience 更长的按它），才先不用，下载接着进行。
 *  按秒一下一下数，不看钟：电脑忙、主线程堵着的工夫不算在里头。 */
export function loadSkins(small: boolean, tier: Tier | null = null, keep = false, patience = tier ? 25000 : 12000): Promise<Skins | null> {
  const loader = new THREE.TextureLoader(); const base = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/`;
  const one = (file: string, colour: boolean) => loader.loadAsync(base + file).then((texture) => { LANDED.n += 1; texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = small ? 2 : 8; if (colour) texture.colorSpace = THREE.SRGBColorSpace; return texture; });
  const shared = () => (common ??= Promise.all([one('wave_n.jpg', false), one('leaf.webp', true), one('needle.webp', true), one('strand.webp', true), one('props/hide.webp', true), one('slab_d.webp', true), one('slab_n.jpg', false)]).catch((error) => { common = null; throw error; }));
  /** 换上扫描材质的地方不下老贴图，只借席子那一张；整座城另要老的墙皮、木头、瓦，给朱漆、琉璃用。扫描的没下载成，退回老的。 */
  const pair = async (name: string) => { const [d, n] = await Promise.all([one(`${name}_d.webp`, true), one(`${name}_n.jpg`, false)]); return { d, n }; };
  const real = async (): Promise<Skins | null> => { const [scan, [wave, leaf, needle, strand, hide, sd, sn], mat, ...kept] = await Promise.all([loadScan(tier!, small), shared(), pair('mat'), ...(keep ? ['plaster', 'tile', 'wood'].map(pair) : [])]); if (!scan) return null; const { all } = scan; return { earth: all.earth, grass: all.grass, rammed: all.rammed, brick: all.brick, stone: all.stone, plaster: kept[0] ?? all.lime, tile: kept[1] ?? all.tile, thatch: all.thatch, wood: kept[2] ?? all.wood, bark: all.bark, mat, slab: { d: sd, n: sn }, wave, leaf, needle, strand, hide, scan, keep }; };
  const old = () => (loading ??= (async () => {
    const pairs = await Promise.all(FLAT.map(async (name) => { const [d, n] = await Promise.all([one(`${name}_d.webp`, true), one(`${name}_n.jpg`, false)]); return [name, { d, n }] as const; }));
    const [wave, leaf, needle, strand, hide, sd, sn] = await shared();
    return { ...(Object.fromEntries(pairs) as Record<Name, { d: THREE.Texture; n: THREE.Texture }>), slab: { d: sd, n: sn }, wave, leaf, needle, strand, hide };
  })().catch(() => { loading = null; return null; }));
  let tick = 0; const tired = new Promise<null>((done) => { let [all, idle, seen] = [0, 0, LANDED.n]; tick = window.setInterval(() => { all += 1000; idle = LANDED.n === seen ? idle + 1000 : 0; seen = LANDED.n; if (idle >= patience || all >= Math.max(90_000, patience)) done(null); }, 1000); });
  return Promise.race([tier ? real().catch(() => null).then((got) => got ?? old()) : old(), tired]).finally(() => window.clearInterval(tick));
}
/** 收走显卡里的贴图，图片留着，下次进城不用再下载。 */
export const restSkins = (skins: Skins) => { FLAT.forEach((name) => { skins[name].d.dispose(); skins[name].n.dispose(); }); [skins.wave, skins.leaf, skins.needle, skins.strand, skins.hide, skins.slab.d, skins.slab.n].forEach((texture) => texture.dispose()); if (skins.scan) restScan(skins.scan); };

// ---------- 着色用的几段 ----------
/** 按朝向铺贴图：竖着的面横向顺着墙、竖向是高度；平着的面就用东西、南北。 */
const LAY = `uniform sampler2D uSkinD, uSkinN; uniform vec4 uSkin; uniform vec3 uTint;
  vec3 layN, layT, layB; vec2 layAt; bool layFlat;
  void layOut() { layN = normalize(vWn) * (gl_FrontFacing ? 1.0 : -1.0); layFlat = abs(layN.y) > .72; if (layFlat) { layAt = vec2(vWp.x, -vWp.z); layT = vec3(1.0, 0.0, 0.0); layB = vec3(0.0, 0.0, -1.0); } else { layT = normalize(vec3(layN.z, 0.0, -layN.x)); layB = cross(layN, layT); layAt = vec2(dot(vWp.xz, layT.xz), vWp.y / max(.35, layB.y)); } }
  vec3 bend(vec2 k) { vec2 t = k * 2.0 - 1.0; return normalize((viewMatrix * vec4(layN + (layT * t.x + layB * t.y), 0.0)).xyz); }
  float grey(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
`;
/** 墙根：离地近的地方沾泥返潮，旁边有墙挡着天光的地方暗下去。 */
const FOOT = `{ vec3 side = landAt(vWp.xz + layN.xz * 1.1); float shade = side.r * exp(-max(vWp.y, 0.0) * .42); c *= 1.0 - .42 * shade * fake; }
  if (!layFlat) { float damp = smoothstep(1.15, 0.0, vWp.y - tn.b * .5 - big * .5) * step(-.3, vWp.y); c = mix(c, c * vec3(.62, .54, .44), damp * uSkin.z); }`;
const lay = (material: THREE.MeshStandardMaterial, name: string, skin: { d: THREE.Texture; n: THREE.Texture }, { unit, bump = 1, dirt = .8, tint = 0xffffff, even = .5, extra = '', curved = '', slab }: { /** 整石用的贴图：没有缝，只有錾痕。 */ slab?: { d: THREE.Texture; n: THREE.Texture }; unit: number; /** 圆鼓鼓的东西，贴图不能跟着朝向转，不然起竖道。 */ curved?: string; bump?: number; dirt?: number; tint?: number; even?: number; extra?: string }) => coat(material, `lay-${name}`, {
  ...(slab ? { head: WHOLE_HEAD, vertex: [WHOLE_VERTEX] as Swap[] } : {}), pixel: `${LAY} ${slab ? `${WHOLE_HEAD} uniform sampler2D uSlabD, uSlabN;` : ''}`, uniforms: { ...(slab ? { uSlabD: { value: slab.d }, uSlabN: { value: slab.n } } : {}), uSkinD: { value: skin.d }, uSkinN: { value: skin.n }, uSkin: { value: new THREE.Vector4(1 / unit, bump, dirt, even) }, uTint: { value: new THREE.Color(tint) } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      layOut(); ${curved} vec2 at = layAt * uSkin.x; vec3 tn = texture2D(uSkinN, at).rgb; vec3 c = texture2D(uSkinD, at).rgb; ${slab ? 'if (vWhole.x > 50.0) { vec2 own = layAt / 1.6 + vWhole.y * 7.0; tn = texture2D(uSlabN, own).rgb; c = texture2D(uSlabD, own).rgb * (.86 + .28 * vWhole.y); }' : ''} float big = grey(texture2D(uSkinD, at * .117 + .31).rgb), wide = grey(texture2D(uSkinD, at.yx * .031 + .57).rgb);
      c *= mix(1.0, .45 + (big + wide) * 1.35, uSkin.w); c *= uTint; ${extra} ${FOOT} diffuseColor.rgb *= c;`],
    ['#include <normal_fragment_maps>', 'normal = bend((tn.xy - .5) * uSkin.y + .5);'],
  ],
});
/** 夯土墙：贴图是平直的夯层。同一层高处换着横向位置取两遍、按随机的大块拼起来，夯层照样对得齐，又看不出重复；
 *  纴木洞、雨水冲痕、一段段版筑的深浅都按位置算。顶面踩成了泥地，用泥地的贴图。 */
/** 夯土墙也是黄土：黄昏跟着地面收，比地面收得多些，不然墙面发橙。平时乘的是 1。 */
export const WALL_TINT: Swap = ['#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= mix(uSoilLit, uSoilDim, .5); reflectedLight.indirectDiffuse *= uSoilDim;'];
const rammed = (material: THREE.MeshStandardMaterial, skins: Skins) => coat(material, 'rammed', {
  pixel: `uniform vec3 uSoilLit, uSoilDim; ${LAY} uniform sampler2D uMudD, uMudN;
  float hs(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + 1.0), f.x), f.y); }`,
  uniforms: { uSkinD: { value: skins.rammed.d }, uSkinN: { value: skins.rammed.n }, uMudD: { value: skins.earth.d }, uMudN: { value: skins.earth.n }, uSkin: { value: new THREE.Vector4(1 / 4.2, .9, .8, .5) }, uTint: { value: new THREE.Color(0xeeeae0) } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      layOut(); vec2 at = layAt * uSkin.x; vec3 tn, c; float away = distance(vWp, cameraPosition); float big = ns(layAt / vec2(5.3, 3.1) + 7.0), wide = ns(vWp.xz / 23.0 + layAt.y / 9.0);
      if (layFlat) { tn = texture2D(uMudN, layAt / 3.0).rgb; c = texture2D(uMudD, layAt / 3.0).rgb; }
      else {
        vec2 other = vec2(.437 - at.x * .83, at.y); vec2 dx = dFdx(at), dy = dFdy(at), flip = vec2(-.83, 1.0); float pick = smoothstep(.40, .60, ns(layAt / vec2(2.9, 1.7)) * .8 + ns(layAt / vec2(.7, .24) + 3.0) * .2);
        vec3 t2 = textureGrad(uSkinN, other, dx * flip, dy * flip).rgb; t2.x = 1.0 - t2.x; tn = mix(textureGrad(uSkinN, at, dx, dy).rgb, t2, pick); c = mix(textureGrad(uSkinD, at, dx, dy).rgb, textureGrad(uSkinD, other, dx * flip, dy * flip).rgb, pick);
        float lift = floor(layAt.y / .84); float board = hs(vec2(floor(layAt.x / 3.4 + hs(vec2(lift, 4.0))), lift)); c *= .94 + .12 * board; // 一版一版夯起来的
        float worn = smoothstep(.56, .80, ns(layAt / vec2(1.9, .62) + 31.0) * .7 + ns(layAt / vec2(.33, .15)) * .3); c = mix(c, vec3(grey(c)) * vec3(1.20, 1.0, .76) * 1.06, worn * .55); // 剥落过的地方露出新土
        float wash = smoothstep(.60, .86, ns(vec2(layAt.x / .23, layAt.y / 3.6)) * .65 + ns(vec2(layAt.x / .8 + 9.0, layAt.y / 6.0)) * .35); c *= 1.0 - .32 * wash; // 雨水冲痕
        vec2 cell = layAt / vec2(1.45, 1.26); vec2 id = floor(cell); vec2 gap = (cell - id - vec2(.3 + .4 * hs(id + 2.7), .44 + .12 * hs(id + 5.3))) * vec2(1.45, 1.26); float r = .042 + .018 * hs(id + 8.1); float soft = max(fwidth(layAt.y), .006); float on = step(.66, hs(id + .5)) * step(.5, layAt.y) * smoothstep(70.0, 30.0, away); float hole = on * smoothstep(soft, -soft, length(gap) - r); c *= 1.0 - .80 * hole; c *= 1.0 - .22 * on * smoothstep(.03, .0, abs(gap.x)) * step(gap.y, 0.0) * smoothstep(-.7, -.05, gap.y); // 纴木烂掉留下的洞，下面一道水渍
        tn.xy = mix(tn.xy, vec2(.5), hole * .8);
        float slump = smoothstep(.985, .94, layB.y); if (slump > 0.0) { vec2 heap = vec2(layAt.x, vWp.y + dot(vWp.xz, layN.xz)) / 2.3; c = mix(c, texture2D(uMudD, heap).rgb * vec3(1.02, .95, .84), slump); tn = mix(tn, texture2D(uMudN, heap).rgb, slump); } // 墙脚塌下来的散土，没有夯层
      }
      c *= .74 + .30 * big + .24 * wide; c *= uTint; c = mix(c, vec3(.385, .315, .225) * (.70 + big * .6), .38); ${FOOT} diffuseColor.rgb *= c;`],
    ['#include <normal_fragment_maps>', 'normal = bend((tn.xy - .5) * uSkin.y + .5);'],
    WALL_TINT,
  ],
});
/** 琉璃砖：一块块模印花砖，褐色打底，深浅不匀，偶尔泛青绿（开封铁塔「远看像铁」）。单数块是六瓣团花，双数块是卷草；远了淡成一片。 */
const iron = (material: THREE.MeshStandardMaterial) => coat(material, 'iron', {
  pixel: `${LAY} float mould(vec2 p, float kind) { float edge = smoothstep(.49, .455, max(abs(p.x), abs(p.y))); float r = length(p); float a = atan(p.y, p.x); float bloom = kind < .5 ? smoothstep(.06, .0, r - (.24 + .11 * cos(a * 6.0))) * (.55 + .45 * smoothstep(.0, .12, abs(r - .12))) : smoothstep(.075, .02, abs(p.y - .20 * sin(p.x * 9.0))) * step(abs(p.x), .43) + smoothstep(.10, .05, length(vec2(abs(p.x) - .22, p.y + sign(p.x) * .16))); return edge * (.45 + .5 * clamp(bloom, 0.0, 1.0)); }`,
  uniforms: { uSkin: { value: new THREE.Vector4(1, 1, .4, .4) } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      layOut(); vec2 cell = layAt / vec2(.42, .30); float row = floor(cell.y); cell.x += .5 * mod(row, 2.0); vec2 id = floor(cell); vec2 spot = fract(cell) - .5; float clear = layFlat ? 0.0 : smoothstep(.30, .08, max(fwidth(cell.x), fwidth(cell.y))); float luck = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453); float kind = mod(row, 2.0); float high = mould(spot, kind);
      vec3 c = mix(vec3(.145, .068, .030), vec3(.29, .145, .062), luck); c = mix(c, vec3(.075, .125, .070), smoothstep(.80, .92, luck) * .75); c *= mix(.80, .40 + high * .85, clear); vec3 tn = vec3(.5, .5, luck); float big = luck; ${FOOT} diffuseColor.rgb *= c;`],
    ['#include <normal_fragment_maps>', `{ float e = .025; vec2 lean = vec2(mould(spot - vec2(e, 0.0), kind) - mould(spot + vec2(e, 0.0), kind), mould(spot - vec2(0.0, e), kind) - mould(spot + vec2(0.0, e), kind)); normal = bend(clamp(lean * 1.3 * clear, -.8, .8) * .5 + .5); }`],
  ],
});
/** 佛像砖：一砖一佛，方砖正中凹下去一个圆龛，里面坐着一尊小佛（开封繁塔的做法）。远了淡成一片，免得闪。 */
const niches = (material: THREE.MeshStandardMaterial) => coat(material, 'niches', {
  pixel: `${LAY} float round2(vec2 p, vec2 at, vec2 r) { return 1.0 - length((p - at) / r); }
    float relief(vec2 p) { float rim = length(p); float h = smoothstep(.485, .46, max(abs(p.x), abs(p.y))) * .5; if (rim < .40) { h = .5 - .42 * smoothstep(.40, .33, rim); h = max(h, .10 + .75 * sqrt(max(0.0, round2(p, vec2(0.0, .155), vec2(.085, .10))))); h = max(h, .10 + .62 * sqrt(max(0.0, round2(p, vec2(0.0, -.03), vec2(.15, .16))))); h = max(h, .10 + .58 * sqrt(max(0.0, round2(p, vec2(0.0, -.19), vec2(.25, .08))))); } return h; }`,
  uniforms: { uSkin: { value: new THREE.Vector4(1, 1, .5, .4) } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      layOut(); vec2 cell = layAt / .34; vec2 id = floor(cell); vec2 spot = fract(cell) - .5; float clear = layFlat ? 0.0 : smoothstep(.26, .07, max(fwidth(cell.x), fwidth(cell.y))); float luck = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453); float high = relief(spot);
      vec3 c = mix(vec3(.30, .19, .105), vec3(.42, .29, .17), luck); c = mix(c, vec3(.17, .20, .10), step(.86, luck) * .6); c *= mix(.86, .42 + high * 1.0, clear); vec3 tn = vec3(.5, .5, luck); float big = luck; ${FOOT} diffuseColor.rgb *= c;`],
    ['#include <normal_fragment_maps>', `{ float e = .02; vec2 lean = vec2(relief(spot - vec2(e, 0.0)) - relief(spot + vec2(e, 0.0)), relief(spot - vec2(0.0, e)) - relief(spot + vec2(0.0, e))); normal = bend(clamp(lean * 1.5 * clear, -.8, .8) * .5 + .5); }`],
  ],
});
/** 木纹顺着长：焊在一起的零件，贴图坐标就是米；成批摆的按各自放大了多少来算。 */
const GRAIN_HEAD = 'varying vec2 vGrain; varying vec3 vAlong;';
const GRAIN_VERTEX: Swap[] = [['#include <begin_vertex>', `#include <begin_vertex>
  vGrain = uv; vAlong = vec3(0.0);
  #ifdef USE_INSTANCING
    { vec3 k = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vec3 q = position * k; float most = max(k.x, max(k.y, k.z)); if (most > min(k.x, min(k.y, k.z)) * 1.04) { vec3 an = abs(normal); float seed = fract(dot(instanceMatrix[3].xyz, vec3(.37, .61, .23)));
      if (k.y >= most) vGrain = vec2(an.x > .5 ? q.z : q.x, q.y); else if (k.x >= most) vGrain = vec2(an.y > .5 ? q.z : q.y, q.x); else vGrain = vec2(an.y > .5 ? q.x : q.y, q.z); vGrain += seed * 7.0; } }
  #endif`]];
const grainy = (material: THREE.MeshStandardMaterial, name: string, skins: Skins, color: number, bump = 1, /** 上了漆：底下有灰，木纹看不见，只在柱脚磨旧。 */ lacquer = false) => coat(material, `grain-${name}`, {
  head: GRAIN_HEAD, vertex: GRAIN_VERTEX, uniforms: { uSkinD: { value: skins.wood.d }, uSkinN: { value: skins.wood.n }, uTint: { value: new THREE.Color(color) } },
  pixel: `varying vec2 vGrain; uniform sampler2D uSkinD, uSkinN; uniform vec3 uTint;`,
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec2 at = vGrain * vec2(1.0, .5); vec3 tn = texture2D(uSkinN, at).rgb; float tone = texture2D(uSkinD, at).g; float old = texture2D(uSkinD, vGrain.yx * vec2(.11, .23)).g; vec3 c = uTint * ${lacquer ? 'mix(.92, 1.05, smoothstep(.12, .72, tone)) * (.84 + old * .32)' : 'mix(.42, 1.28, smoothstep(.12, .72, tone)) * (.62 + old * .8)'};
      ${lacquer ? 'float foot = smoothstep(1.0, .05, vWp.y - old * .5) * step(-.2, vWp.y); c = mix(c, vec3(dot(c, vec3(.33))) * vec3(1.35, 1.05, .82) * mix(.7, 1.15, smoothstep(.2, .7, tone)), foot * .5);' : 'c = mix(c, vec3(dot(c, vec3(.33))) * vec3(1.12, 1.03, .92), .22 * smoothstep(.3, .65, old));'} { vec3 side = landAt(vWp.xz); c *= 1.0 - .35 * fake * side.r * exp(-max(vWp.y, 0.0) * .5); } diffuseColor.rgb *= c;`],
    ['#include <normal_fragment_maps>', `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 du = dFdx(vGrain), dv = dFdy(vGrain); vec3 r1 = cross(py, normal), r2 = cross(normal, px); vec3 T = r1 * du.x + r2 * dv.x, B = r1 * du.y + r2 * dv.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); normal = normalize(normal + (T * (tn.x - .5) + B * (tn.y - .5)) * k * ${(bump * 1.5).toFixed(2)}); }`],
  ],
});

/** 晒到的、影子里的各乘一份颜色（AIR.uSoilLit、uSoilDim），车辙也跟着，不然灰地上留着橙印。 */
/** 夜里月光偏蓝，黄土照出来发白，像铺了雪：压暗、压暖。 */
const NIGHT_SOIL = 'mix(vec3(1.0), vec3(.62, .52, .42), step(uSunTint.r * 1.15, uSunTint.b))';
export const SOIL_TINT: Swap = ['#include <lights_fragment_end>', `#include <lights_fragment_end>\n{ vec3 dusky = ${NIGHT_SOIL}; reflectedLight.directDiffuse *= uSoilLit * dusky; reflectedLight.indirectDiffuse *= uSoilDim * dusky; }`];
/** 进城的大街：一头到另一头，和半宽（0 是没有）。路当中踩亮、两边发暗，就看离这条线多远。 */
export const STREET = { uStreet: { value: new THREE.Vector4() }, uLane: { value: 0 } };
/** 土和草：哪里秃、哪里长草、哪里湿，看那张从上往下的图。base 是图外面算什么。 */
const soil = (material: THREE.MeshStandardMaterial, name: string, skins: Skins, bare: string) => coat(material, `soil-${name}`, {
  pixel: 'uniform vec3 uSoilLit, uSoilDim; uniform vec4 uStreet; uniform float uLane; uniform sampler2D uEarthD, uEarthN, uGrassD, uGrassN;\nvec3 twice(sampler2D t, vec2 p, float k, float far) { return mix(texture2D(t, p, far).rgb, texture2D(t, p.yx * .37 + .31, far).rgb, k); }',
  uniforms: { ...STREET, uEarthD: { value: skins.earth.d }, uEarthN: { value: skins.earth.n }, uGrassD: { value: skins.grass.d }, uGrassN: { value: skins.grass.n } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec2 gp = vec2(vWp.x, -vWp.z); vec3 land = landAt(vWp.xz); float away = distance(vWp, cameraPosition), far = smoothstep(12.0, 55.0, away) * 3.5; float big = texture2D(uEarthD, gp * .0137).g * 1.1 + texture2D(uEarthD, gp.yx * .0412 + .3).g * .7; float tuft = mix(texture2D(uGrassN, gp / 2.5).b, .5, smoothstep(20.0, 60.0, away) * .6);
      vec3 up = normalize(vWn); float bare = ${bare}; float g = 1.0 - bare; g += (big - .82) * .85 * (1.0 - bare * .55) + .10 * (1.0 - bare) - .04 + land.r * .30 * bare; g = smoothstep(.34, .70, g + (tuft - .5) * .5);
      vec3 e = twice(uEarthD, gp / 3.0, .4, far), mud = texture2D(uEarthD, gp / 3.0, 6.0).rgb, gr = twice(uGrassD, gp / 2.5, .35, far) * vec3(.88, 1.10, .74); float wet = smoothstep(.12, .5, land.b + (tuft - .5) * .16);
      /* 路当中踩得发亮发平，两边积浮土，暗一点粗一点；大块深浅只留一半 */ e = mix(mud, e, .55); float trod = smoothstep(.45, 1.0, bare) * (1.0 - land.r) * (1.0 - g); e = mix(e, vec3(dot(e, vec3(.33))) * vec3(1.24, 1.02, .76), trod * .30); vec3 c = mix(e * 1.16, gr, g) * (.72 + .36 * big) * (.90 + .16 * trod);
      /* 大街：当中一条踩得又亮又平，顺着走向一缕深一缕浅；两边人少，土松、发暗；墙根一溜风吹来的浮土 */ float side = 0.0; if (uLane > 0.0 && bare > .3) { vec2 run = uStreet.zw - uStreet.xy; float reach = length(run); run /= reach; vec2 from = vWp.xz - uStreet.xy; float s = dot(from, run), off = (from.x * run.y - from.y * run.x) / uLane; if (s > -8.0 && s < reach + 8.0 && abs(off) < 1.4) { float streak = textureLod(uEarthD, vec2(off * .31, s * .0045), 1.0).g + textureLod(uEarthD, vec2(off * .83 + .4, s * .011), 1.0).g - 2.0 * mud.g; float t = abs(off) + (big - .85) * .55; float mid = smoothstep(.62, .18, t); side = smoothstep(.55, .95, t); vec3 flat1 = mix(c, mud * 1.34, .30); c = mix(c, flat1, mid); c *= 1.0 + .20 * mid - .38 * side + clamp(streak * 1.5, -.12, .12) * (1.0 - .5 * side); c = mix(c, c * vec3(.94, .97, 1.0), side * .6); } }
      float drift = smoothstep(.10, .42, land.r + (tuft - .5) * .30 + (big - .85) * .25) * bare * (1.0 - g); c = mix(c, mud * vec3(1.36, 1.28, 1.14), drift * .42);
      /* 近处散着的小石子 */ if (away < 16.0) { vec2 cell = gp / .17; vec2 id = floor(cell); vec2 h = fract(sin(vec2(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)))) * 43758.5453); vec2 p = (cell - id - .25 - h * .5) * .17; float r = (.006 + .022 * h.x * h.y) * (1.0 + .5 * side); float d = length(p * vec2(1.0, 1.25)); float on = step(.50 - .30 * max(side, drift), fract(h.x * 7.3 + h.y * 3.1)) * smoothstep(16.0, 8.0, away) * (1.0 - g * .8); c *= 1.0 - .35 * on * smoothstep(r * 1.7, r, length(p - vec2(-.3, -.4) * r)); c = mix(c, vec3(.36, .33, .28) * (.6 + h.y * .7), on * smoothstep(r, r * .8, d)); }
      c = mix(c, c * vec3(.55, .52, .48), wet * .75); c *= 1.0 - .46 * fake * land.r; diffuseColor.rgb *= mix(vec3(dot(c, vec3(.33))), c, .9);`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1.0, .62, wet);'],
    SOIL_TINT,
    ['#include <normal_fragment_maps>', `{ vec2 k = mix(texture2D(uEarthN, gp / 3.0).xy, texture2D(uGrassN, gp / 2.5).xy, g) * 2.0 - 1.0; normal = normalize(normal + (viewMatrix * vec4(k.x, 0.0, -k.y, 0.0)).xyz * .75); }`],
  ],
});

/** 墁地。明清：条砖错缝；唐宋：方砖；汉到南北朝：方砖只铺在要紧处，别处是抹平的夯土。御道是大石板。砖多大、铺了几成是示意。 */
const courtyard = (era: Era, skins: Skins): Record<'court' | 'way', THREE.Material> => {
  const floorOf = (name: string, [w, h, shift, laid]: number[], tint: number, back: number) => coat(new THREE.MeshStandardMaterial({ roughness: .86, polygonOffset: true, polygonOffsetFactor: back, polygonOffsetUnits: back }), `court-${name}`, {
    pixel: `uniform sampler2D uSkinD, uSkinN, uEarthD; uniform vec4 uTile; uniform vec3 uTint; vec3 hs(vec2 p) { return fract(sin(vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)))) * 43758.5453); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i).x, hs(i + vec2(1.0, 0.0)).x, f.x), mix(hs(i + vec2(0.0, 1.0)).x, hs(i + 1.0).x, f.x), f.y); }`,
    uniforms: { uSkinD: { value: skins.slab.d }, uSkinN: { value: skins.slab.n }, uEarthD: { value: skins.earth.d }, uTile: { value: new THREE.Vector4(w, h, shift, laid) }, uTint: { value: new THREE.Color(tint) } },
    paint: [
      ['#include <color_fragment>', `#include <color_fragment>
      vec2 gp = vec2(vWp.x, -vWp.z); vec3 land = landAt(vWp.xz); vec2 cell = gp / uTile.xy; float row = floor(cell.y); cell.x += uTile.z * mod(row, 2.0); vec2 id = floor(cell), f = cell - id; vec3 h = hs(id); vec2 gap = min(f, 1.0 - f) * uTile.xy; float soft = max(fwidth(gp.x) + fwidth(gp.y), .0015);
      float clear = smoothstep(.16, .03, soft); float worn = hs(id + 7.3).y; float wide = .0025 + .006 * step(.86, worn) * h.z; float seam = (1.0 - smoothstep(wide, wide + soft * .8 + .003, min(gap.x, gap.y))) * clear; vec2 mid = (id + .5 - vec2(uTile.z * mod(row, 2.0), 0.0)) * uTile.xy;
      float big = ns(gp / 9.0) * .6 + ns(gp / 2.7 + 5.0) * .4, vast = ns(gp / 41.0 + 3.0); float lack = ns(mid / 19.0 + 11.0) * .8 + ns(mid / 7.0) * .2 - uTile.w - landAt(vec2(mid.x, -mid.y)).r * .5; float gone = uTile.w >= 1.0 ? 0.0 : step(0.0, lack + (h.y - .5) * .07), buried = uTile.w >= 1.0 ? 0.0 : smoothstep(-.17, .0, lack + (big - .5) * .10); /* 铺没铺，一块砖一块砖地定；快到头的砖先埋进土里，才接得上夯土 */ vec2 own = gp / 1.5 + h.xy * 3.0; vec3 tex = texture2D(uSkinD, own).rgb, tn = texture2D(uSkinN, own).rgb; float grain = dot(tex, vec3(.33));
      vec3 c = tex * uTint * mix(1.0, .80 + .36 * h.x, max(clear, .35)) * (.72 + .30 * big + .26 * vast); c = mix(c, c * vec3(1.10, 1.0, .86), step(.80, h.y) * .7 * clear); float chip = step(.88, h.z) * smoothstep(.10, .03, gap.x + gap.y + (grain - .3) * .12) * clear; seam = max(seam, chip * .7);
      vec3 dust = texture2D(uEarthD, gp / 2.6).rgb; c = mix(c, dust * 1.05, smoothstep(.55, .95, big * .7 + land.r * .7) * .38); c = mix(c, vec3(.060, .058, .040) + dust * .16, seam * .85); c = mix(c, dust * (.92 + .24 * big), max(gone, buried * .82)); c *= 1.0 - .40 * land.r; diffuseColor.rgb *= c; vec2 lean = ((tn.xy - .5) * .7 + (h.xy - .5) * .05 * clear) * (1.0 - gone) + (f - .5) * 2.0 * seam * .22;`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(.92 - .16 * smoothstep(.4, .8, big) + .08 * gone, .05, 1.0);'],
      ['#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(lean.x, 0.0, -lean.y, 0.0)).xyz);'],
    ],
  });
  const brick = { han: [.36, .36, 0, .42], jin: [.36, .36, 0, .66], tang: [.36, .36, .5, 1], song: [.36, .36, .5, 1], ming: [.48, .24, .5, 1] }[era]; const tone = { han: 0xc9bba2, jin: 0xc7bba6, tang: 0xc9beab, song: 0xc3bcad, ming: 0xbfbdb6 }[era];
  return { court: floorOf(`${era}`, brick, tone, -1), way: floorOf(`way-${era}`, [1.25, .68, .5, 1], era === 'ming' ? 0xfaf6ea : 0xeae0cc, -2) };
};

/** 屋面：贴图坐标 1 是 2.4 米。gold 是黄琉璃。 */
const tiled = (material: THREE.MeshStandardMaterial, name: string, skins: Skins, gold: boolean) => coat(material, `tile-${name}`, {
  head: 'varying vec2 vTile;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nvTile = uv * 2.0;']], pixel: 'varying vec2 vTile; uniform sampler2D uSkinD, uSkinN;', uniforms: { uSkinD: { value: skins.tile.d }, uSkinN: { value: skins.tile.n } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec3 tn = texture2D(uSkinN, vTile).rgb; vec3 c = texture2D(uSkinD, vTile).rgb; float old = texture2D(uSkinD, vTile * vec2(.063, .047) + vWp.xz * .004).g * 1.2 + texture2D(uSkinD, vTile.yx * .21).g * .8; float dark = tn.b;
      ${gold ? 'float l = dot(c, vec3(.33)); c = mix(vec3(.36, .128, .012), vec3(.80, .375, .034), smoothstep(.02, .24, l)) * (.76 + .30 * old); c = mix(c, vec3(.30, .24, .17), smoothstep(.55, .8, old) * .13);' : 'c *= .52 + .95 * old; c = mix(c, vec3(.115, .108, .066), smoothstep(.36, .62, old) * .26);'} c *= mix(.36, 1.0, smoothstep(.05, .5, dark)); { float edge = smoothstep(.45, .15, abs(normalize(vWn).y)); c = mix(c, ${gold ? 'vec3(.36, .19, .04)' : 'vec3(.17, .165, .155)'} * (.7 + dark * .6), edge * .72); } diffuseColor.rgb *= c;`],
    ...(gold ? [['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3(.070, .056, .030) * smoothstep(.55, .92, dark);'] as Swap] : []),
    ['#include <normal_fragment_maps>', `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 du = dFdx(vTile), dv = dFdy(vTile); vec3 r1 = cross(py, normal), r2 = cross(normal, px); vec3 T = r1 * du.x + r2 * dv.x, B = r1 * du.y + r2 * dv.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); float calm = 1.0 / (1.0 + length(vViewPosition) * .012); normal = normalize(normal + (T * (tn.x - .5) + B * (tn.y - .5)) * k * 2.1 * calm); }`],
  ],
});

/** 檐底：一根根椽子朝着檐口排，中间露着望板。贴图坐标是离中心几米，hold 是半宽半深。 */
const rafters = (material: THREE.MeshStandardMaterial, era: Era) => coat(material, 'rafters', {
  head: 'attribute vec2 hold; varying vec4 vUnder;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nvUnder = vec4(uv, hold);']], pixel: 'varying vec4 vUnder; uniform vec3 uPole, uBoard;', uniforms: { uPole: { value: new THREE.Color(era === 'ming' ? 0x2f5648 : 0x6b3527) }, uBoard: { value: new THREE.Color(era === 'ming' ? 0x7c2c20 : 0xb7a582) } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec2 gap = vUnder.zw - abs(vUnder.xy); bool sideways = gap.x < gap.y; float run = (sideways ? vUnder.y : vUnder.x) / .34; float pole = abs(fract(run) - .5) * 2.0; float on = smoothstep(.56, .48, pole); float soft = clamp(fwidth(run) * 1.6, 0.0, 1.0); vec3 c = mix(uBoard * mix(.16, .42, smoothstep(.5, 1.0, pole)), uPole * (.5 + 1.1 * sqrt(max(0.0, 1.0 - pole * pole * 3.0))), mix(on, .52, soft)); float deep = min(gap.x, gap.y); c *= mix(1.0, .38, smoothstep(.2, 2.2, deep)); diffuseColor.rgb *= c;`],
  ],
});

/** 布：细密的经纬，边上软一点；风里会动的用 wind。 */
const cloth = (material: THREE.MeshStandardMaterial, name: string, wind: string) => coat(material, `cloth-${name}`, {
  vertex: wind ? [['#include <begin_vertex>', `#include <begin_vertex>\n${wind}`]] : [], head: 'varying vec2 vWeave;', pixel: 'varying vec2 vWeave;',
  paint: [['#include <color_fragment>', `#include <color_fragment>\n{ float far = smoothstep(9.0, 2.0, length(vViewPosition)); float w = sin(vWp.x * 900.0) * sin(vWp.y * 900.0) * .06 * far; float fold = sin(vWp.x * 7.0 + sin(vWp.z * 5.0) * 1.3 + vWp.y * 2.0) * .07; diffuseColor.rgb *= .84 + w + fold; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))) * vec3(1.1, 1.0, .86), .24); }`]],
});

/** 一整套料子。 */
export function richPaints(era: Era, skins: Skins, small: boolean, foliage: Pick<Record<Paint, THREE.Material>, 'bark' | 'leaf' | 'needle' | 'strand' | 'blade'>, water: THREE.Material, lake: THREE.Material): Record<Paint, THREE.Material> {
  const mat = (extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ roughness: .95, ...extra }); const two = { side: THREE.DoubleSide } as const;
  const wood = { han: 0x7c4a36, jin: 0x8d4331, tang: 0x8d4331, song: 0x7d4030, ming: 0x96362a }[era]; const pillar = { han: .56, jin: .5, tang: .46, song: .46, ming: .40 }[era];
  const face = facadeSkin(era, small);
  const wall = (grand: boolean) => { const { map, relief, glow } = face[grand ? 'grand' : 'plain']; const made = facadeCoat(grand); made.addEventListener('dispose', () => { map.dispose(); relief.dispose(); glow.dispose(); }); return made; };
  const facadeCoat = (grand: boolean) => coat(mat({ map: face[grand ? 'grand' : 'plain'].map, emissiveMap: face[grand ? 'grand' : 'plain'].glow, emissive: 0xffffff, emissiveIntensity: 0, roughness: .9 }), `facade${grand ? '-grand' : ''}`, {
    pixel: `${LAY} uniform sampler2D uRelief, uPlasterD, uWoodD;`, uniforms: { uRelief: { value: face[grand ? 'grand' : 'plain'].relief }, uPlasterD: { value: skins.plaster.d }, uWoodD: { value: skins.wood.d }, uSkin: { value: new THREE.Vector4(1 / 3, 1, .8, .5) }, uTint: { value: new THREE.Color(1, 1, 1) } },
    paint: [
      ['#include <color_fragment>', `#include <color_fragment>
        layOut(); vec4 tr = texture2D(uRelief, vMapUv); vec3 tn = tr.rgb; vec3 pl = mix(vec3(.52, .47, .385), texture2D(uPlasterD, layAt / 3.0).rgb, .5); ${grand ? 'pl = mix(pl, vec3(.60, .57, .52), max(.4 * smoothstep(1.4, 1.9, diffuseColor.r / max(diffuseColor.g, .01)), smoothstep(1.4, 1.9, diffuseColor.r / max(diffuseColor.g, .01)) * smoothstep(.36, .5, 1.0 - pl.b / max(pl.r, .02))));' : ''} float big = grey(texture2D(uPlasterD, layAt * .07 + .2).rgb); float wd = texture2D(uWoodD, tr.b > .75 ? layAt.yx * vec2(1.0, .5) : layAt * vec2(1.0, .5)).g; vec3 c = mix(pl * (.62 + .5 * big), vec3(mix(${grand ? '.92, 1.05' : '.45, 1.22'}, smoothstep(.12, .72, wd))), smoothstep(.2, .45, tr.b)) * tr.a; ${FOOT} diffuseColor.rgb *= c;`],
      ...(grand ? [['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.9, .46, smoothstep(.2, .45, tr.b));'] as Swap] : []), ['#include <normal_fragment_maps>', 'normal = bend((tn.xy - .5) * 1.15 + .5);'],
    ],
  });
  const pave = era === 'ming' ? 0xf6f2e8 : 0xf0e6d2;
  const made: Record<Paint, THREE.Material> = {
    earth: rammed(mat(), skins), brick: lay(mat(), 'brick', skins.brick, { unit: 2.4, bump: 1.1, tint: 0xf2f0ea, even: .4 }), tawny: lay(mat(), 'brick', skins.brick, { unit: 2.4, bump: 1.1, tint: 0xecd6b4, even: .5 }), buddha: niches(mat({ roughness: .62 })), redwall: lay(mat(), 'redwall', skins.plaster, { unit: 3.6, bump: .8, tint: 0xa8463a, even: .15, /* 贴图里画着露黄泥的剥落，宫里的红墙年年补刷，不该有：盖成平常的墙皮，深浅也匀一匀 */ extra: '{ vec3 raw = texture2D(uSkinD, at).rgb; float clay = smoothstep(.03, .25, 1.0 - raw.b / max(raw.r, .02)); c = mix(c, vec3(.665) * uTint, max(clay, .35)); tn = mix(tn, vec3(.5, .5, tn.b), clay * .85); }' }), white: lay(mat(), 'white', skins.plaster, { unit: 3, bump: .7, tint: 0xf1e8d6, even: .4, /* 圜丘是圆的，墙面跟着朝向转就起竖道 */ curved: 'if (!layFlat) layAt.x = abs(layN.x) > abs(layN.z) ? vWp.z : vWp.x;', extra: `c = mix(vec3(.50, .45, .365), c, .5); if (layFlat && layN.y < 0.0) { float plank = fract(vWp.x / .32); c = ${era === 'ming' ? 'vec3(.05, .13, .115)' : 'vec3(.20, .115, .07)'} * (.8 + .5 * wide) * mix(.35, 1.0, smoothstep(0.0, .07, plank) * smoothstep(1.0, .93, plank)); }` }),
    stone: lay(mat({ roughness: .84 }), 'stone', skins.stone, { unit: 2.4, bump: 1, tint: pave, even: .35, dirt: .5, slab: skins.slab }), thatch: lay(mat(two), 'thatch', skins.thatch, { unit: 1.5, bump: 1.3, dirt: .3, /* 草垛是圆的：朝向差一丝，离原点一千多米就错开好几米，草纹全糊了。朝向按七度半一档取整再铺 */ curved: 'if (!layFlat) { float a = floor(atan(layN.x, layN.z) / .1309 + .5) * .1309; layAt.x = vWp.x * cos(a) - vWp.z * sin(a); }' }), glaze: iron(mat({ roughness: .34 })), lime: lay(mat(), 'lime', skins.plaster, { unit: 3, bump: .5, tint: 0xf4efe2, even: .3, dirt: .4, curved: 'if (!layFlat) layAt.x = abs(layN.x) > abs(layN.z) ? vWp.z : vWp.x;' }),
    tile: tiled(mat({ ...two, roughness: .86 }), 'grey', skins, false), gold: tiled(mat({ ...two, roughness: .26 }), 'gold', skins, true), ridge: coat(mat({ color: 0x565d5f, roughness: .86 }), 'ridge', { paint: [['#include <color_fragment>', '#include <color_fragment>\n{ float r = fract(vWp.y / .075); diffuseColor.rgb *= (.72 + .4 * smoothstep(0.0, .5, r)) * (.86 + .28 * fract(sin(floor(vWp.y / .075) * 37.7 + floor((vWp.x + vWp.z) / .24) * 11.3) * 4375.5)); }']] }),
    wood: grainy(mat({ roughness: pillar }), 'wood', skins, wood, .22, true), dark: grainy(mat(), 'dark', skins, 0x6f5341, 1.3), dou: grainy(mat({ roughness: .6 }), 'dou', skins, era === 'ming' ? 0x3f7480 : wood, .25, true), timber: grainy(mat(), 'timber', skins, 0xd8cfc4, 1.1), under: rafters(mat(two), era),
    red: wall(true), shop: wall(false), tint: coat(mat(two), 'tint', { paint: [['#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .8 + .2 * landAt(vWp.xz).g;']] }), pot: coat(mat({ roughness: .5 }), 'pot', { paint: [['#include <color_fragment>', '#include <color_fragment>\n{ float ring = sin(vWp.y * 95.0) * .05; float drip = fract(sin(floor(atan(vWn.x, vWn.z) * 5.0) * 17.3) * 91.7); diffuseColor.rgb *= .7 + ring + .35 * smoothstep(-.4, .9, normalize(vWn).y) + drip * .08; }']] }),
    cloth: cloth(mat(two), 'still', ''), flag: cloth(mat(two), 'flag', 'float loose = clamp((.5 - position.y), 0.0, 1.0); vec3 pin = instanceMatrix[3].xyz; transformed.z += (sin(uTime * 2.1 + position.y * 5.0 + position.x * 3.0 + pin.x) * .13 + sin(uTime * 3.4 + position.x * 5.0 + pin.z) * .06) * loose; transformed.x += sin(uTime * 1.6 + position.y * 3.0 + pin.z) * .05 * loose;'),
    hill: soil(mat(), 'hill', skins, '(1.0 - smoothstep(.62, .86, up.y)) * .9'), ground: soil(mat(), 'ground', skins, 'max(land.g, step(land.r + land.g + land.b, .002) * .85)'), grass: soil(mat(), 'grass', skins, 'land.g'),
    track: coat(mat({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 'track', { pixel: 'uniform vec3 uSoilLit, uSoilDim; varying vec2 vRut; uniform sampler2D uEarthD, uEarthN;', uniforms: { uEarthD: { value: skins.earth.d }, uEarthN: { value: skins.earth.n } }, head: 'varying vec2 vRut;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nvRut = uv;']], paint: [
      /* 两道浅沟，间距固定，时断时续；沟底压实发暗，沟边鼓起的土发亮 */ ['#include <color_fragment>', `#include <color_fragment>
      vec2 gp = vec2(vWp.x, -vWp.z); float n1 = texture2D(uEarthD, gp * .021 + .4).g, n2 = texture2D(uEarthD, gp.yx * .067).g, fine = texture2D(uEarthN, gp / 1.7).b; float lean = 0.0, seat = 0.0, lip = 0.0; float y = vRut.y * 6.2832;
      for (int i = 0; i < 2; i++) { float pass = float(i); float sway = sin(y * (.5 + pass * .3) + pass * 2.0) * .05 + (n1 - .5) * .10; float here = smoothstep(.02, .12, sin(y * (.31 + pass * .17) + pass * 4.0) * .16 + (n2 - .38) * .8 + .22 - pass * .06); for (int k = 0; k < 2; k++) { float d = (vRut.x - (k == 0 ? .26 : .74) - sway) * 2.5; float w = .11 + (fine - .5) * .06; float a = smoothstep(w, w * .55, abs(d)) * here, b = smoothstep(w * 2.6, w * 1.3, abs(d)) * smoothstep(w * .8, w * 1.3, abs(d)) * here; seat = max(seat, a); lip = max(lip, b); lean += sign(d) * (smoothstep(0.0, w * .7, abs(d)) * smoothstep(w * 1.5, w, abs(d)) - .5 * smoothstep(w * 1.4, w * 1.9, abs(d)) * smoothstep(w * 2.8, w * 2.0, abs(d))) * here; } }
      vec3 own = texture2D(uEarthD, gp / 2.1).rgb; diffuseColor.rgb = own * mix(1.12, .56, seat) * ${NIGHT_SOIL}; diffuseColor.a = clamp(seat * .78 + lip * .5, 0.0, .84) * smoothstep(0.0, .08, vRut.x) * smoothstep(1.0, .92, vRut.x);`],
      ['#include <normal_fragment_maps>', `{ vec3 px = dFdx(vWp), py = dFdy(vWp); vec2 du = dFdx(vRut), dv = dFdy(vRut); vec3 across = (px * dv.y - py * du.y) * sign(du.x * dv.y - dv.x * du.y); normal = normalize(normal - (viewMatrix * vec4(across / max(length(across), 1e-6) * lean * .9, 0.0)).xyz); }`], SOIL_TINT] }),
    ...courtyard(era, skins),
    mat: lay(mat(two), 'mat', skins.mat, { unit: 1, bump: 1, dirt: .2, tint: 0xfff4e4 }), lamp: coat(mat({ ...two, emissive: 0xff8a2c, emissiveIntensity: 0 }), 'lamp'),
    hide: coat(mat(), 'hide', { head: 'varying vec2 vFur;', pixel: 'varying vec2 vFur; uniform sampler2D uFur;', uniforms: { uFur: { value: skins.hide } }, vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nvFur = uv * 2.0;']], paint: [['#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= texture2D(uFur, vFur).rgb * 1.15;']] }),
    water, lake, ...foliage,
  };
  return skins.scan ? { ...made, ...scanPaints(era, skins.scan, { red: { ...face.grand, made: made.red }, shop: { ...face.plain, made: made.shop } }, skins.slab, skins.keep) } : made;
}
