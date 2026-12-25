/** 扫描来的真材质：地、砖、石、墙皮、夯土、木、瓦、草顶。贴图由 scripts/walk/scan.py 调色压好，放在 public/walk/scan（Poly Haven，CC0）。
 *  和老的程序贴图比，多了三样：每处各有各的粗糙（湿地、磨亮的木头反光不同）；地上几种土按遮罩混着铺；同一张贴图换着位置取两遍，远看不出格子。
 *  分两档：普通档给集成显卡；高画质给独立显卡，贴图更大，近处的砖缝石缝有深浅。
 *  哪些地方用，看 scanned()；别的城想用，把名字加进去就行，画法里没有写死哪一处。 */
import * as THREE from 'three';
import type { Era, Paint } from './walk-parts';
import { coat } from './walk-skin';

// ---------- 用不用、用哪一档 ----------
/** 换上扫描材质的地方。 */
export const scanned = (name: string) => name === '虹桥';
export type Tier = 'fine' | 'plain';
export const TIERS: Array<[Tier, string]> = [['plain', '普通画质'], ['fine', '高画质']];
const KEY = 'shanhesuishi:walk-quality';
/** 独立显卡、苹果电脑的芯片用高画质；主板自带的、手机上的用普通。 */
export const guessTier = (card: string, small: boolean): Tier => (!small && /nvidia|geforce|\brtx\b|\bgtx\b|quadro|radeon (rx|pro|vii)|\barc\b.{0,6}\b[ab]\d{3}|apple m\d/i.test(card) ? 'fine' : 'plain');
/** 自己选过的算数，没选过就按显卡定。 */
export const savedTier = (): Tier | null => { try { const saved = localStorage.getItem(KEY); return saved === 'fine' || saved === 'plain' ? saved : null; } catch { return null; } };
export const saveTier = (tier: Tier) => { try { localStorage.setItem(KEY, tier); } catch { /* 存不了就下次再判断 */ } };

// ---------- 贴图 ----------
const NAMES = ['earth', 'loose', 'grass', 'litter', 'silt', 'brick', 'stone', 'lime', 'clay', 'rammed', 'wood', 'thatch', 'bark', 'tile'] as const;
type Name = (typeof NAMES)[number];
/** 有大图的、有高低图的。别的两档共用一张。 */
const FINE: Name[] = ['earth', 'loose', 'grass', 'brick', 'stone', 'lime', 'rammed', 'wood']; const DEEP: Name[] = ['earth', 'loose', 'brick', 'stone', 'rammed'];
type Pair = { d: THREE.Texture; n: THREE.Texture; h?: THREE.Texture };
export type Scan = { tier: Tier; noise: THREE.Texture; all: Record<Name, Pair> };

/** 四层深浅，首尾相接，每层 0 到 1 均匀分布：要三成的地方，取大于 0.7 的就是三成。红、绿粗（一张里四大块），蓝细一倍，第四层很碎。 */
function makeNoise() {
  const N = 256; const data = new Uint8Array(N * N * 4); let seed = 4177; const luck = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  [4, 4, 8, 32].forEach((base, layer) => {
    const sum = new Float32Array(N * N); let weight = 1;
    for (let cells = base; cells <= 128; cells *= 2, weight *= .52) {
      const grid = Float32Array.from({ length: cells * cells }, luck); const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)];
      for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) { const [u, v] = [(x / N) * cells, (y / N) * cells]; const [i, k] = [Math.floor(u), Math.floor(v)]; const [p, q] = [u - i, v - k]; const [s, t] = [p * p * (3 - 2 * p), q * q * (3 - 2 * q)]; const a = at(i, k) * (1 - s) + at(i + 1, k) * s; const b = at(i, k + 1) * (1 - s) + at(i + 1, k + 1) * s; sum[y * N + x] += (a * (1 - t) + b * t) * weight; }
    }
    const order = Uint32Array.from(sum, (_, i) => i).sort((a, b) => sum[a] - sum[b]); order.forEach((at, i) => { data[at * 4 + layer] = (i / order.length) * 256; });
  });
  const texture = new THREE.DataTexture(data, N, N); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.needsUpdate = true; return texture;
}

const loading = new Map<Tier, Promise<Scan | null>>(); const files = new Map<string, Promise<THREE.Texture>>();
/** 一档只下载一次；大图选了高画质才下。有一张没下载成就整套不用。 */
export function loadScan(tier: Tier, small: boolean): Promise<Scan | null> {
  const base = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/scan/`; const loader = new THREE.TextureLoader();
  const one = (file: string, colour: boolean) => { if (!files.has(file)) files.set(file, loader.loadAsync(base + file).then((texture) => { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = small ? 2 : 8; if (colour) texture.colorSpace = THREE.SRGBColorSpace; return texture; })); return files.get(file)!; };
  if (!loading.has(tier)) loading.set(tier, Promise.all(NAMES.map(async (name) => {
    const from = tier === 'fine' && FINE.includes(name) ? `fine/${name}` : name; const deep = tier === 'fine' && DEEP.includes(name);
    const [d, n, h] = await Promise.all([one(`${from}_d.webp`, true), one(`${from}_n.jpg`, false), deep ? one(`fine/${name}_h.webp`, false) : undefined]); return [name, { d, n, h }] as const;
  })).then((pairs) => ({ tier, noise: makeNoise(), all: Object.fromEntries(pairs) as Record<Name, Pair> })).catch(() => { loading.delete(tier); files.clear(); return null; }));
  return loading.get(tier)!;
}
/** 收走显卡里的，图片留着下次用。 */
export const restScan = (scan: Scan) => { scan.noise.dispose(); Object.values(scan.all).forEach(({ d, n, h }) => { d.dispose(); n.dispose(); h?.dispose(); }); };

// ---------- 着色用的几段 ----------
/** 照俯视图猜的墙根暗影用几成。算好的真光影上来以后，改成那边的 fake 就不会暗两遍。 */
const SHADE = '1.0';
const BASE = `uniform sampler2D uNoise; float gloss = .95;
  vec4 nz(vec2 p) { return texture2D(uNoise, p); }
  float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
  vec2 hop(float i) { return fract(sin(vec2(i * 127.1 + 3.1, i * 311.7 + 1.7)) * 43758.5453); }
  /** 同一张贴图换两个位置取，按大块的深浅拼起来。at 是贴图坐标。 */
  void twin(sampler2D d, sampler2D n, vec2 at, vec2 dx, vec2 dy, out vec3 c, out vec3 tn) {
    float k = texture2D(uNoise, at * .19).r * 7.0; float i = floor(k), f = k - i; vec2 a = at + hop(i), b = at + hop(i + 1.0);
    vec3 c1 = textureGrad(d, a, dx, dy).rgb, c2 = textureGrad(d, b, dx, dy).rgb; f = smoothstep(.25, .75, f - .35 * (lum(c1) - lum(c2)));
    c = mix(c1, c2, f); tn = mix(textureGrad(n, a, dx, dy).rgb, textureGrad(n, b, dx, dy).rgb, f);
  }
  /** 顺着眼睛的方向往坑里走，走到碰着面为止：砖缝石缝近看有深浅。deep 是坑多深（按贴图坐标算）。 */
  vec2 sink(sampler2D h, vec2 at, vec2 dx, vec2 dy, vec3 eye, float deep) {
    float n = mix(18.0, 9.0, eye.z); vec2 go = -eye.xy / max(eye.z, .28) * deep / n; float level = 1.0, was = 1.0, old = 1.0;
    for (float i = 0.0; i < 18.0; i += 1.0) { if (i > n) break; float high = textureGrad(h, at, dx, dy).r; if (high >= level) { float a = high - level, b = max(was - old, 0.0); return at - go * a / max(a + b, 1e-4); } old = high; was = level; at += go; level -= 1.0 / n; }
    return at;
  }
`;
/** 按朝向铺：竖着的面横向顺着墙、竖向是高度；平着的面就用东西、南北。 */
const LAY = `${BASE} uniform sampler2D uSkinD, uSkinN; uniform vec4 uSkin; uniform vec3 uTint;
  vec3 layN, layT, layB; vec2 layAt; bool layFlat;
  void layOut() { layN = normalize(vWn) * (gl_FrontFacing ? 1.0 : -1.0); layFlat = abs(layN.y) > .72; if (layFlat) { layAt = vec2(vWp.x, -vWp.z); layT = vec3(1.0, 0.0, 0.0); layB = vec3(0.0, 0.0, -1.0); } else { layT = normalize(vec3(layN.z, 0.0, -layN.x)); layB = cross(layN, layT); layAt = vec2(dot(vWp.xz, layT.xz), vWp.y / max(.35, layB.y)); } }
  vec3 bend(vec2 k) { return normalize((viewMatrix * vec4(layN + layT * k.x + layB * k.y, 0.0)).xyz); }
  vec3 eyeAt() { vec3 v = normalize(cameraPosition - vWp); return vec3(dot(v, layT), dot(v, layB), max(dot(v, layN), 0.0)); }
`;
/** 磨过的棱：每块方料离边多远，在 edged() 里先算好。棱上发白、发滑，光也跟着圆过去。 */
const EDGE_HEAD = 'attribute vec4 edge; varying vec4 vEdge;'; const EDGE_VERTEX: [string, string] = ['#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge;'];
const EDGE = 'varying vec4 vEdge; float rimAt(float ragged, float wide) { if (vEdge.z <= 0.0) return 0.0; vec2 gap = vEdge.zw - abs(vEdge.xy); return smoothstep(wide * (.35 + 1.3 * ragged), 0.0, min(gap.x, gap.y)); }';
const ROUGH: [string, string] = ['#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gloss, .05, 1.0);'];
/** 墙根：溅的泥、返的潮。mud 是溅上来的土色，over 是墙根的高度。 */
const FOOT = `{ vec3 side = landAt(vWp.xz + layN.xz * 1.1); float shade = side.r * exp(-max(vWp.y, 0.0) * .42); c *= 1.0 - .36 * shade * ${SHADE}; }
  if (!layFlat && vWp.y > -.4) { float up = vWp.y; float rough1 = m1.g * .5 + m2.b * .3 + m2.a * .2; float splash = smoothstep(.62, 0.0, up - rough1 * .42) * uSkin.z; c = mix(c, vec3(.300, .225, .142) * (.55 + m2.a * .75), splash * .62); float damp = smoothstep(1.5, .25, up - rough1 * 1.1) * uSkin.z; c *= mix(vec3(1.0), vec3(.70, .66, .60), damp * .75); gloss -= damp * .10; }`;

type Swap = [from: string, to: string];
/** 一种铺在墙上、台上的料子。unit 是一张贴图几米；deep 是缝有多深，米。twice 换着位置取两遍（没有成行成列的料子才行）。 */
const lay = (material: THREE.MeshStandardMaterial, name: string, scan: Scan, skin: Pair, { unit, bump = 1, dirt = .8, tint = 0xffffff, even = .5, extra = '', twice = false, curved = '', deep = 0, shine = 0, worn = 0, more = {}, pixel = '', head = '', vertex = [] }: { head?: string; vertex?: Swap[];  unit: number; bump?: number; dirt?: number; tint?: number; /** 大块深浅有多明显。 */ even?: number; extra?: string; twice?: boolean; curved?: string; deep?: number; /** 比贴图里的再光滑多少。 */ shine?: number; /** 棱上磨掉多宽，米。 */ worn?: number; more?: Record<string, THREE.IUniform>; pixel?: string }) => coat(material, `scan-${name}-${scan.tier}`, {
  head: `${worn ? EDGE_HEAD : ''} ${head}`, vertex: worn ? [EDGE_VERTEX, ...vertex] : vertex,
  pixel: `${LAY} ${worn ? EDGE : ''} ${skin.h && deep ? 'uniform sampler2D uSkinH;' : ''} ${pixel}`,
  uniforms: { uNoise: { value: scan.noise }, uSkinD: { value: skin.d }, uSkinN: { value: skin.n }, ...(skin.h && deep ? { uSkinH: { value: skin.h } } : {}), uSkin: { value: new THREE.Vector4(1 / unit, bump * 2, dirt, even) }, uTint: { value: new THREE.Color(tint) }, ...more },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      layOut(); ${curved} vec2 at = layAt * uSkin.x; vec2 dx = dFdx(at), dy = dFdy(at); float away = distance(vWp, cameraPosition); vec4 m1 = nz(layAt * .021 + vWp.xz * .003), m2 = nz(layAt * .13 + .37); vec3 c, tn; float rim = 0.0;
      ${skin.h && deep ? `if (away < 16.0) at = sink(uSkinH, at, dx, dy, eyeAt(), ${(deep / unit).toFixed(4)} * smoothstep(16.0, 9.0, away));` : ''}
      ${twice ? 'twin(uSkinD, uSkinN, at, dx, dy, c, tn);' : 'c = textureGrad(uSkinD, at, dx, dy).rgb; tn = textureGrad(uSkinN, at, dx, dy).rgb;'}
      gloss = tn.b - ${shine.toFixed(2)}; c *= mix(1.0, .62 + m1.r * .46 + m2.g * .30, uSkin.w); c *= uTint; ${extra} ${FOOT}
      ${worn ? `rim = rimAt(m2.a, ${worn.toFixed(3)}); c = mix(c, c * 1.28 + .02, rim * .6); gloss -= rim * .16;` : ''} diffuseColor.rgb *= c;`],
    ROUGH, ['#include <normal_fragment_maps>', 'normal = bend((tn.xy - .502) * uSkin.y);'],
  ] as Swap[],
});

/** 墙皮：白灰抹面，剥落的地方露出底下的黄泥，越靠墙根掉得越多；成批盖的民房里，有几家干脆就是黄泥墙。 */
const PLASTER = `
  { float low = smoothstep(1.9, .1, vWp.y); float chip = m2.r * .52 + nz(layAt * .41 + .2).g * .30 + nz(layAt * 1.7).b * .18; float bare = max(smoothstep(.0, .012, chip - .80 + low * .17), vHome); 
    if (bare > .001) { vec3 c2, n2; vec2 spot = layAt / 2.1; twin(uClayD, uClayN, spot, dFdx(layAt) / 2.1, dFdy(layAt) / 2.1, c2, n2); c2 *= .74 + m1.r * .34 + m2.b * .16; float lip = bare * (1.0 - bare) * 4.0; c = mix(c, c2, bare); c *= 1.0 - .30 * lip * (1.0 - vHome); tn = mix(tn, n2, bare); gloss = mix(gloss, n2.b, bare); }
    float run = nz(vec2(layAt.x * .55, layAt.y * .045)).g; c *= 1.0 - .26 * smoothstep(.70, .96, run) * smoothstep(.35, .8, nz(layAt * .05 + .6).b); }`;
const HOME: Swap = ['#include <begin_vertex>', `#include <begin_vertex>
  vHome = 0.0;
  #ifdef USE_INSTANCING
    vHome = step(fract(dot(instanceMatrix[3].xz, vec2(.37, .73))), .34);
  #endif`];

/** 夯土墙：夯层对齐着横向错开取两遍；纴木洞、雨水冲痕、一版一版的深浅按位置算；顶面是踩实的泥。 */
const rammed = (material: THREE.MeshStandardMaterial, scan: Scan) => { const { rammed: skin, earth } = scan.all; return coat(material, `scan-rammed-${scan.tier}`, {
  pixel: `${LAY} uniform sampler2D uMudD, uMudN; float hs(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`,
  uniforms: { uNoise: { value: scan.noise }, uSkinD: { value: skin.d }, uSkinN: { value: skin.n }, uMudD: { value: earth.d }, uMudN: { value: earth.n }, uSkin: { value: new THREE.Vector4(1 / 1.7, 1.9, .8, .5) }, uTint: { value: new THREE.Color(1, 1, 1) } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      layOut(); vec2 at = layAt * uSkin.x; vec2 dx = dFdx(at), dy = dFdy(at); float away = distance(vWp, cameraPosition); vec4 m1 = nz(layAt * vec2(.019, .031) + vWp.xz * .003), m2 = nz(layAt * vec2(.09, .16) + .37); vec3 c, tn;
      if (layFlat) { twin(uMudD, uMudN, layAt / 2.2, dFdx(layAt) / 2.2, dFdy(layAt) / 2.2, c, tn); c *= .8 + m2.r * .3; }
      else {
        float k = m2.r * 5.0; float i = floor(k), f = smoothstep(.3, .7, k - i); vec2 a = at + vec2(hop(i).x, 0.0), b = at + vec2(hop(i + 1.0).x, 0.0); c = mix(textureGrad(uSkinD, a, dx, dy).rgb, textureGrad(uSkinD, b, dx, dy).rgb, f); tn = mix(textureGrad(uSkinN, a, dx, dy).rgb, textureGrad(uSkinN, b, dx, dy).rgb, f);
        float lift = floor(layAt.y / .85); c *= .90 + .18 * hs(vec2(floor(layAt.x / 3.4 + hs(vec2(lift, 4.0))), lift)); // 一版一版夯起来的
        float wash = smoothstep(.66, .97, nz(vec2(layAt.x * .9, layAt.y * .05)).g * .7 + nz(vec2(layAt.x * .3 + .4, layAt.y * .03)).r * .3); c *= 1.0 - .36 * wash; tn.x += (nz(vec2(layAt.x * .9 + .01, layAt.y * .05)).g - nz(vec2(layAt.x * .9 - .01, layAt.y * .05)).g) * -.8; // 雨水冲痕
        vec2 cell = layAt / vec2(1.45, 1.26); vec2 id = floor(cell); vec2 gap = (cell - id - vec2(.3 + .4 * hs(id + 2.7), .44 + .12 * hs(id + 5.3))) * vec2(1.45, 1.26); float r = .042 + .018 * hs(id + 8.1); float soft = max(fwidth(layAt.y), .006); float on = step(.66, hs(id + .5)) * step(.5, layAt.y) * smoothstep(70.0, 30.0, away); c *= 1.0 - .82 * on * smoothstep(soft, -soft, length(gap) - r); // 纴木烂掉留下的洞
        float slump = smoothstep(.985, .94, layB.y); if (slump > 0.0) { vec2 heap = vec2(layAt.x, vWp.y + dot(vWp.xz, layN.xz)) / 2.2; c = mix(c, texture2D(uMudD, heap).rgb * .95, slump); tn = mix(tn, texture2D(uMudN, heap).rgb, slump); } // 墙脚塌下来的散土
      }
      gloss = tn.b; c *= .70 + .28 * m1.r + .20 * m2.b; c *= uTint; ${FOOT} diffuseColor.rgb *= c;`],
    ROUGH, ['#include <normal_fragment_maps>', 'normal = bend((tn.xy - .502) * uSkin.y);'],
  ],
}); };

/** 木纹顺着长：焊在一起的零件，贴图坐标就是米；成批摆的按各自放大了多少来算。 */
const GRAIN_VERTEX: Swap = ['#include <begin_vertex>', `#include <begin_vertex>
  vEdge = edge; vGrain = uv;
  #ifdef USE_INSTANCING
    { vec3 k = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vec3 q = position * k; float most = max(k.x, max(k.y, k.z)); if (most > min(k.x, min(k.y, k.z)) * 1.04) { vec3 an = abs(normal); float seed = fract(dot(instanceMatrix[3].xyz, vec3(.37, .61, .23)));
      if (k.y >= most) vGrain = vec2(an.x > .5 ? q.z : q.x, q.y); else if (k.x >= most) vGrain = vec2(an.y > .5 ? q.z : q.y, q.x); else vGrain = vec2(an.y > .5 ? q.x : q.y, q.z); vGrain += seed * 7.0; } }
  #endif`];
/** 露天的木头：朝天的一面晒得发灰，手摸脚踩的地方发亮，靠近地面的吸潮发黑，裂口顺着木纹。 */
const grainy = (material: THREE.MeshStandardMaterial, name: string, scan: Scan, color: number, { bump = 1, aged = .5, shine = 0 } = {}) => { const { wood } = scan.all; return coat(material, `scan-grain-${name}-${scan.tier}`, {
  head: `${EDGE_HEAD} varying vec2 vGrain;`, vertex: [GRAIN_VERTEX], uniforms: { uNoise: { value: scan.noise }, uSkinD: { value: wood.d }, uSkinN: { value: wood.n }, uTint: { value: new THREE.Color(color) } },
  pixel: `${BASE} ${EDGE} varying vec2 vGrain; uniform sampler2D uSkinD, uSkinN; uniform vec3 uTint;`,
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec2 at = vGrain * .72; vec3 tn = texture2D(uSkinN, at).rgb; vec3 raw = texture2D(uSkinD, at).rgb; vec4 m1 = nz(vGrain.yx * vec2(.05, .21) + vWp.y * .01), m2 = nz(vGrain * vec2(1.1, .10)); vec3 wn = normalize(vWn);
      float l = lum(raw); vec3 c = uTint * mix(vec3(l), raw, .6) * (.55 + l * 2.0) * (.84 + m1.r * .52); float sunned = clamp(.25 + wn.y * .75, 0.0, 1.0) * ${aged.toFixed(2)} * (.4 + m1.g * .9); c = mix(c, vec3(lum(c)) * vec3(1.10, 1.04, .96) * 1.12, sunned * .62);
      float split = smoothstep(.93, .985, m2.a) * smoothstep(.35, .7, m1.b); c *= 1.0 - .55 * split; gloss = tn.b - ${shine.toFixed(2)} * smoothstep(.2, .8, m1.g); float low = smoothstep(.75, 0.0, vWp.y - m1.b * .4) * step(-.3, vWp.y); c *= mix(vec3(1.0), vec3(.58, .53, .47), low * .7);
      float rim = rimAt(m2.a, .022); c = mix(c, c * 1.3 + .015, rim * .55); gloss -= rim * .14; { vec3 side = landAt(vWp.xz); c *= 1.0 - .35 * ${SHADE} * side.r * exp(-max(vWp.y, 0.0) * .5); } diffuseColor.rgb *= c;`],
    ROUGH, ['#include <normal_fragment_maps>', `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 du = dFdx(vGrain), dv = dFdy(vGrain); vec3 r1 = cross(py, normal), r2 = cross(normal, px); vec3 T = r1 * du.x + r2 * dv.x, B = r1 * du.y + r2 * dv.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); normal = normalize(normal + (T * (tn.x - .502) + B * (tn.y - .502)) * k * ${(bump * 1.9).toFixed(2)}); }`],
  ],
}); };

/** 地面。看俯视图：绿是踩秃的地，红是墙根屋角，蓝是离水多近。由踩得多到踩得少依次是：踩实的土、带土块的松土、枯草落叶、青草；墙根积落叶；水边是晒裂的泥，再往下是湿泥。 */
const soil = (material: THREE.MeshStandardMaterial, name: string, scan: Scan, bare: string) => { const { earth, loose, grass, litter, silt } = scan.all; const fine = scan.tier === 'fine'; return coat(material, `scan-soil-${name}-${scan.tier}`, {
  pixel: `${BASE} uniform sampler2D uEarthD, uEarthN, uLooseD, uLooseN, uGrassD, uGrassN, uLitterD, uSiltD, uSiltN; ${fine ? 'uniform sampler2D uEarthH;' : ''}`,
  uniforms: { uNoise: { value: scan.noise }, uEarthD: { value: earth.d }, uEarthN: { value: earth.n }, uLooseD: { value: loose.d }, uLooseN: { value: loose.n }, uGrassD: { value: grass.d }, uGrassN: { value: grass.n }, uLitterD: { value: litter.d }, uSiltD: { value: silt.d }, uSiltN: { value: silt.n }, ...(fine ? { uEarthH: { value: earth.h } } : {}) },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec2 gp = vec2(vWp.x, -vWp.z); vec2 gx = dFdx(gp), gy = dFdy(gp); float away = distance(vWp, cameraPosition); vec4 m1 = nz(gp * .0083), m2 = nz(gp.yx * .047 + .31), m3 = nz(gp * .29 + .7); vec3 up = normalize(vWn);
      vec3 land = landAt(vWp.xz); land.g = landAt(vWp.xz + (m2.rg - .5) * 2.6 + (m3.rg - .5) * .9).g; float bare = ${bare};
      /* 踩得多不多：大块的随机再压上去，边上参差不齐 */ float trod = bare + (m2.b - .5) * .42 + (m3.r - .5) * .34 - land.r * .34;
      float green = smoothstep(.46, .26, trod) , rubble = smoothstep(.82, .58, trod + (m1.g - .5) * .3) , fall = smoothstep(.60, .92, m2.g * .55 + m3.b * .30 + land.r * .50) * smoothstep(1.15, .7, bare + (m1.r - .5) * .4 - land.r * .5);
      vec2 at = gp / 2.2; ${fine ? 'if (away < 12.0) { vec3 v = normalize(cameraPosition - vWp); at = sink(uEarthH, at, gx / 2.2, gy / 2.2, vec3(v.x, -v.z, max(v.y, 0.0)), .009 * smoothstep(12.0, 6.0, away)); }' : ''}
      vec3 c, tn; twin(uEarthD, uEarthN, at, gx / 2.2, gy / 2.2, c, tn); vec2 k = (tn.xy - .502) * 1.5; gloss = tn.b;
      if (rubble > .01) { vec2 q = gp / 1.9; vec3 c2 = textureGrad(uLooseD, q, gx / 1.9, gy / 1.9).rgb, n2 = textureGrad(uLooseN, q, gx / 1.9, gy / 1.9).rgb; float w = smoothstep(.15, .85, rubble + (lum(c2) - .19) * 2.2); c = mix(c, c2, w); k = mix(k, (n2.xy - .502) * 2.2, w); gloss = mix(gloss, n2.b, w); }
      if (green > .01) { vec3 c2, n2; twin(uGrassD, uGrassN, gp / 1.9, gx / 1.9, gy / 1.9, c2, n2); c2 = mix(c2, vec3(lum(c2)) * vec3(1.34, 1.02, .60), smoothstep(.45, .95, m1.b * .6 + m2.r * .4) * .75); float w = smoothstep(.2, .8, green + (lum(c2) - .115) * 2.6); c = mix(c, c2, w); k = mix(k, (n2.xy - .502) * 2.0, w); gloss = mix(gloss, .97, w); }
      if (fall > .01) { vec2 q = gp / 1.7; vec3 c2 = textureGrad(uLitterD, q, gx / 1.7, gy / 1.7).rgb; float w = smoothstep(.35, .75, fall * .9 + (lum(c2) - .15) * 1.8); c = mix(c, c2, w); }
      float shore = smoothstep(.20, .34, land.b + (m2.b - .5) * .10 + (m3.r - .5) * .05), wet = smoothstep(.36, .47, land.b + (m3.g - .5) * .06);
      if (shore > .01) { vec2 q = gp / 2.4; vec3 c2 = textureGrad(uSiltD, q, gx / 2.4, gy / 2.4).rgb, n2 = textureGrad(uSiltN, q, gx / 2.4, gy / 2.4).rgb; float w = shore * (1.0 - .55 * green * (1.0 - wet)); c = mix(c, c2, w); k = mix(k, (n2.xy - .502) * 2.4 * (1.0 - wet * .5), w); }
      c *= .66 + m1.r * .30 + m2.g * .22 + m3.b * .10; c = mix(c, c * vec3(1.05, 1.0, .92), m1.b);
      /* 坑洼积的水：踩秃的地上低的几处，边上一圈湿泥 */ float dip = (m2.r * .62 + m3.g * .24 + m1.b * .14) + (bare - 1.0) * .4 - land.r * .3 - (1.0 - up.y) * 6.0; float moist = max(smoothstep(.83, .885, dip), wet), pool = smoothstep(.905, .918, dip);
      c *= mix(vec3(1.0), vec3(.50, .465, .42), moist * .85); gloss = mix(gloss, .52, moist); c = mix(c, vec3(.060, .052, .038), pool * .8); gloss = mix(gloss, .07, pool); k *= 1.0 - .96 * pool;
      c *= 1.0 - .42 * ${SHADE} * land.r; diffuseColor.rgb *= c;`],
    ROUGH, ['#include <normal_fragment_maps>', 'normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, pool) + (viewMatrix * vec4(k.x, 0.0, -k.y, 0.0)).xyz);'],
  ],
}); };

/** 屋面：贴图坐标 1 是 2.4 米。瓦上长的苔、积的土、落的叶子，按大块的深浅来。gold 是黄琉璃。 */
const tiled = (material: THREE.MeshStandardMaterial, name: string, scan: Scan, gold: boolean) => coat(material, `scan-tile-${name}-${scan.tier}`, {
  head: 'varying vec2 vTile;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nvTile = uv * 2.0;']], pixel: `${BASE} varying vec2 vTile; uniform sampler2D uSkinD, uSkinN;`, uniforms: { uNoise: { value: scan.noise }, uSkinD: { value: scan.all.tile.d }, uSkinN: { value: scan.all.tile.n } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec3 tn = texture2D(uSkinN, vTile).rgb; vec3 c = texture2D(uSkinD, vTile).rgb; vec4 m1 = nz(vTile * .027 + vWp.xz * .009), m2 = nz(vTile * vec2(.19, .11) + vWp.xz * .013), m3 = nz(vTile * .83); gloss = tn.b; float l = lum(c);
      ${gold ? 'c = mix(vec3(.16, .055, .008), vec3(.86, .46, .07), smoothstep(.02, .24, l)); gloss = .38; c = mix(c, vec3(.30, .26, .20), smoothstep(.6, .95, m2.r) * .28);' : `c *= .74 + m1.r * .34 + m2.b * .26; c = mix(c, vec3(.120, .122, .066) * (.5 + l * 5.0), smoothstep(.62, .92, m2.g * .7 + m3.g * .3) * .55);
      c = mix(c, vec3(.205, .165, .110) * (.6 + m3.a * .8), smoothstep(.72, .90, m2.r * .5 + m3.r * .3 + m3.a * .2) * .75);`} { float edge = smoothstep(.45, .15, abs(normalize(vWn).y)); c = mix(c, ${gold ? 'vec3(.36, .19, .04)' : 'vec3(.175, .172, .160)'} * (.62 + l * 2.0 + m3.a * .2), edge * .6); } diffuseColor.rgb *= c;`],
    ROUGH, ['#include <normal_fragment_maps>', `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 du = dFdx(vTile), dv = dFdy(vTile); vec3 r1 = cross(py, normal), r2 = cross(normal, px); vec3 T = r1 * du.x + r2 * dv.x, B = r1 * du.y + r2 * dv.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); float calm = 1.0 / (1.0 + length(vViewPosition) * .012); normal = normalize(normal + (T * (tn.x - .502) + B * (tn.y - .502)) * k * 2.1 * calm); }`],
  ],
});

type Face = { map: THREE.Texture; relief: THREE.Texture; glow: THREE.Texture };
/** 房屋立面：窗、门照旧现画，墙面、木头的皮换成真的。 */
const facade = (material: THREE.MeshStandardMaterial, scan: Scan, relief: THREE.Texture) => { const { lime, clay, wood } = scan.all; return coat(material, `scan-facade-${scan.tier}`, {
  pixel: `${LAY} uniform sampler2D uRelief, uClayD, uWoodD, uWoodN;`, uniforms: { uNoise: { value: scan.noise }, uRelief: { value: relief }, uSkinD: { value: lime.d }, uSkinN: { value: lime.n }, uClayD: { value: clay.d }, uWoodD: { value: wood.d }, uWoodN: { value: wood.n }, uSkin: { value: new THREE.Vector4(1 / 3, 2, .8, .5) }, uTint: { value: new THREE.Color(1, 1, 1) } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      layOut(); vec4 tr = texture2D(uRelief, vMapUv); vec4 m1 = nz(layAt * .021 + vWp.xz * .003), m2 = nz(layAt * .13 + .37); vec2 wa = (tr.b > .75 ? layAt.yx : layAt) * .72; vec3 wd = texture2D(uWoodD, wa).rgb, wn = texture2D(uWoodN, wa).rgb, pl = texture2D(uSkinD, layAt / 3.0).rgb, tn = texture2D(uSkinN, layAt / 3.0).rgb; float timber = smoothstep(.2, .45, tr.b);
      float chip = m2.r * .6 + nz(layAt * .9).b * .4 + smoothstep(1.6, .1, vWp.y) * .16; pl = mix(pl * 1.15, texture2D(uClayD, layAt / 2.1).rgb * 1.1, smoothstep(.80, .815, chip)); float l = lum(wd); vec3 c = mix(pl * (.66 + .40 * m1.r), wd * (.55 + l * 1.9) * (.8 + m2.b * .4), timber) * tr.a; gloss = mix(tn.b, wn.b - .06, timber); vec2 lean = (tr.xy - .502) * 2.3 + mix(tn.xy, wn.xy, timber) * 1.4 - .703; ${FOOT} diffuseColor.rgb *= c;`],
    ROUGH, ['#include <normal_fragment_maps>', 'normal = bend(lean);'],
  ],
}); };

/** 车辙：两道压实的浅沟，边上挤起一点土；沟底有时存着潮气。 */
const track = (material: THREE.MeshStandardMaterial, scan: Scan) => coat(material, `scan-track-${scan.tier}`, {
  pixel: `${BASE} varying vec2 vRut; uniform sampler2D uSkinD;`, head: 'varying vec2 vRut;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nvRut = uv;']], uniforms: { uNoise: { value: scan.noise }, uSkinD: { value: scan.all.earth.d } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec2 gp = vec2(vWp.x, -vWp.z); vec4 m1 = nz(gp * .06 + .2), m2 = nz(gp * .45); float y = vRut.y * 6.2832; float lean = 0.0, a = 0.0; for (int i = 0; i < 4; i++) { float swing = sin(y * (i < 2 ? 1.0 : .7) + float(i / 2) * 2.0) * .03 + (m1.r - .5) * .07; float d = (vRut.x - ((i == 0 ? .25 : i == 1 ? .75 : i == 2 ? .34 : .84) + swing)) * 2.5; float w = .055 + m2.g * .03; float on = smoothstep(w * 1.7, w * .7, abs(d)) * (i < 2 ? .9 : .5); if (on > a) { a = on; } lean += clamp(d / w, -1.0, 1.0) * smoothstep(w * 2.2, w, abs(d)) * smoothstep(0.0, w * .5, abs(d)) * (i < 2 ? .8 : .4); }
      a *= smoothstep(.12, .55, m1.g * .7 + m2.r * .3) * smoothstep(0.0, .08, vRut.x) * smoothstep(1.0, .92, vRut.x); float damp = smoothstep(.62, .85, m1.b); vec3 c = texture2D(uSkinD, gp / 1.3).rgb * mix(vec3(.72, .68, .62), vec3(.40, .36, .32), damp); gloss = mix(.86, .42, damp); diffuseColor.rgb *= c; diffuseColor.a = a * .85;`],
    ROUGH, ['#include <normal_fragment_maps>', `{ vec3 px = dFdx(vWp), py = dFdy(vWp); vec2 du = dFdx(vRut), dv = dFdy(vRut); vec3 across = (px * dv.y - py * du.y) * sign(du.x * dv.y - dv.x * du.y); normal = normalize(normal + (viewMatrix * vec4(across / max(length(across), 1e-6) * lean * .55, 0.0)).xyz); }`],
  ],
});

/** 换上扫描材质的那些料子；没列的还用 walk-skin.ts 里的。 */
export function scanPaints(era: Era, scan: Scan, faces: Record<'red' | 'shop', Face & { made: THREE.Material }>): Partial<Record<Paint, THREE.Material>> {
  const mat = (extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ roughness: .95, ...extra }); const two = { side: THREE.DoubleSide } as const; const { all } = scan;
  const wood = { han: 0x7c4a36, jin: 0x8d4331, tang: 0x8d4331, song: 0x74462f, ming: 0x96362a }[era]; const board = era === 'ming' ? 'vec3(.05, .13, .115)' : 'vec3(.20, .130, .085)';
  const wall = (face: Face & { made: THREE.Material }) => { const made = facade(mat({ map: face.map, emissiveMap: face.glow, emissive: 0xffffff, emissiveIntensity: 0 }), scan, face.relief); made.addEventListener('dispose', () => face.made.dispose()); return made; };
  const white = lay(mat(), 'white', scan, all.lime, { unit: 3, bump: 1.1, even: .55, twice: true, tint: 0xf6efe0, head: 'varying float vHome;', vertex: [HOME], pixel: 'varying float vHome; uniform sampler2D uClayD, uClayN;', more: { uClayD: { value: all.clay.d }, uClayN: { value: all.clay.n } }, extra: `${PLASTER} if (layFlat && layN.y < 0.0) { float plank = fract(vWp.x / .32); c = ${board} * (.8 + .5 * m1.r) * mix(.35, 1.0, smoothstep(0.0, .07, plank) * smoothstep(1.0, .93, plank)); }` });
  return {
    earth: rammed(mat(), scan), white,
    brick: lay(mat(), 'brick', scan, all.brick, { unit: 1.6, bump: 1.2, even: .5, deep: .018 }), tawny: lay(mat(), 'brick', scan, all.brick, { unit: 1.6, bump: 1.2, tint: 0xf2d8b0, even: .5, deep: .018 }),
    redwall: lay(mat(), 'redwall', scan, all.lime, { unit: 3, bump: 1.1, tint: 0xb8503f, even: .45, twice: true }), lime: lay(mat(), 'lime', scan, all.lime, { unit: 3, bump: .7, tint: 0xfaf5ea, even: .35, dirt: .4, twice: true, curved: 'if (!layFlat) layAt.x = abs(layN.x) > abs(layN.z) ? vWp.z : vWp.x;' }),
    stone: lay(mat(), 'stone', scan, all.stone, { unit: 2.6, bump: 1.25, tint: era === 'ming' ? 0xfaf6ee : 0xf4ecdc, even: .5, dirt: .55, deep: .022, shine: .06, worn: .05 }), thatch: lay(mat(two), 'thatch', scan, all.thatch, { unit: 1.8, bump: 1.4, dirt: .25, even: .7, twice: true }),
    tile: tiled(mat(two), 'grey', scan, false), gold: tiled(mat(two), 'gold', scan, true),
    /* 屋脊：一层层叠起来的薄瓦，皮上有土和苔 */ ridge: lay(mat(), 'ridge', scan, all.clay, { unit: 1.1, bump: 1.3, dirt: 0, even: .6, twice: true, extra: `{ float r = fract(vWp.y / .075); float id = fract(sin(floor(vWp.y / .075) * 37.7 + floor((vWp.x + vWp.z) / .24) * 11.3) * 4375.5); c = vec3(.108, .114, .113) * (.35 + lum(c) * 2.7) * (.62 + .46 * smoothstep(0.0, .4, r)) * (.78 + .40 * id); c = mix(c, vec3(.115, .112, .062), smoothstep(.70, .95, m2.g * .7 + m2.a * .3) * .5); }` }),
    wood: grainy(mat(), 'wood', scan, wood, { aged: .3, shine: .22 }), dark: grainy(mat(), 'dark', scan, 0x7a5f4a, { bump: 1.2, aged: .7 }), dou: grainy(mat(), 'dou', scan, era === 'ming' ? 0x3f7480 : wood, { bump: .7, aged: .2 }), timber: grainy(mat(), 'timber', scan, 0xd8cdbf, { bump: 1.15, aged: .75, shine: .14 }),
    red: wall(faces.red), shop: wall(faces.shop),
    track: track(mat({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), scan),
    hill: soil(mat(), 'hill', scan, '(1.0 - smoothstep(.62, .86, up.y)) * .9'), ground: soil(mat(), 'ground', scan, 'max(land.g, step(land.r + land.g + land.b, .002) * .85)'), grass: soil(mat(), 'grass', scan, 'land.g'),
  };
}

/** 方料的棱：把每个四边形的面拆出来，每个角记下离面中心多远（两个方向），着色时就知道一个点离边多近。
 *  只认连着两个三角、合成一个平面的四边形；圆的、斜切的留空，照常画。原来的零件不动，返回新的。 */
export function edged(shape: THREE.BufferGeometry): THREE.BufferGeometry {
  if (shape.attributes.edge || !shape.index) return shape; const { position, normal } = shape.attributes; const index = shape.index; const edge = new Float32Array(position.count * 4); const taken = new Uint8Array(position.count); const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  const at = (i: number) => new THREE.Vector3().fromBufferAttribute(position, i);
  for (let i = 0; i + 5 < index.count; i += 3) {
    const one = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; const two = [index.getX(i + 3), index.getX(i + 4), index.getX(i + 5)]; const all = [...new Set([...one, ...two])]; if (all.length !== 4 || all.some((k) => taken[k])) continue;
    const lone = two.find((k) => !one.includes(k))!; const far = one.find((k) => !two.includes(k))!; const [p, q] = one.filter((k) => k !== far); // far 的对角是 lone
    a.copy(at(p)).sub(at(far)); b.copy(at(q)).sub(at(far)); const [la, lb] = [a.length(), b.length()]; if (la < .004 || lb < .004 || Math.abs(a.dot(b)) > .08 * la * lb) continue; if (at(lone).distanceTo(at(far).add(a).add(b)) > .08 * Math.min(la, lb)) continue;
    if (all.some((k) => Math.abs(normal.getX(k) - normal.getX(far)) + Math.abs(normal.getY(k) - normal.getY(far)) + Math.abs(normal.getZ(k) - normal.getZ(far)) > .05)) continue;
    for (const [k, u, v] of [[far, -1, -1], [p, 1, -1], [q, -1, 1], [lone, 1, 1]]) { edge.set([(u * la) / 2, (v * lb) / 2, la / 2, lb / 2], k * 4); taken[k] = 1; } i += 3;
  }
  const made = new THREE.BufferGeometry(); Object.entries(shape.attributes).forEach(([key, value]) => made.setAttribute(key, value)); made.setIndex(index); made.setAttribute('edge', new THREE.BufferAttribute(edge, 4)); return made;
}
