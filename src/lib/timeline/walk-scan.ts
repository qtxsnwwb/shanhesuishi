/** 扫描来的真材质：地、砖、石、墙皮、夯土、木、瓦、草顶。贴图由 scripts/walk/scan.py 调色压好，放在 public/walk/scan（Poly Haven，CC0）。
 *  和老的程序贴图比，多了三样：每处各有各的粗糙（湿地、磨亮的木头反光不同）；地上几种土按遮罩混着铺；同一张贴图换着位置取两遍，远看不出格子。
 *  分两档：普通档给集成显卡；高画质给独立显卡，贴图更大，近处的砖缝石缝有深浅。
 *  哪些地方用，看 scanned()；别的城想用，把名字加进去就行，画法里没有写死哪一处。 */
import { WHOLE_HEAD, WHOLE_VERTEX } from './walk-whole';
import * as THREE from 'three';
import type { Era, Paint } from './walk-parts';
import { coat, SOIL_TINT, STREET, WALL_TINT } from './walk-skin';

// ---------- 用不用、用哪一档 ----------
/** 换上扫描材质的地方。圆明园有自己的石料，不在里头。长安、洛阳两处城址要一起开：画质按钮只在进城时定一次。 */
const SCANNED = ['虹桥', '汴京', '汉长安', '隋唐长安', '汉魏洛阳', '隋唐洛阳', '北京', '临安', '建康', '邺城', '恭王府'];
export const scanned = (name: string) => SCANNED.includes(name);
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

/** 手机：图下好以后缩成一半再交给显卡，占的显存只有四分之一，比老贴图（768）还省。 */
const shrink = (texture: THREE.Texture) => { const from = texture.image as HTMLImageElement; const canvas = document.createElement('canvas'); [canvas.width, canvas.height] = [from.width / 2, from.height / 2]; const pen = canvas.getContext('2d'); if (!pen) return; pen.imageSmoothingQuality = 'high'; pen.drawImage(from, 0, 0, canvas.width, canvas.height); texture.image = canvas; };
const loading = new Map<Tier, Promise<Scan | null>>(); const files = new Map<string, Promise<THREE.Texture>>();
/** 一档只下载一次；大图选了高画质才下。有一张没下载成就整套不用。 */
export function loadScan(tier: Tier, small: boolean): Promise<Scan | null> {
  const base = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/scan/`; const loader = new THREE.TextureLoader();
  const one = (file: string, colour: boolean) => { if (!files.has(file)) files.set(file, loader.loadAsync(base + file).then((texture) => { if (small && tier === 'plain') shrink(texture); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = small ? 2 : tier === 'fine' ? 12 : 4; if (colour) texture.colorSpace = THREE.SRGBColorSpace; return texture; })); return files.get(file)!; };
  if (!loading.has(tier)) loading.set(tier, Promise.all(NAMES.map(async (name) => {
    const from = tier === 'fine' && FINE.includes(name) ? `fine/${name}` : name; const deep = tier === 'fine' && DEEP.includes(name);
    const [d, n, h] = await Promise.all([one(`${from}_d.webp`, true), one(`${from}_n.jpg`, false), deep ? one(`fine/${name}_h.webp`, false) : undefined]); return [name, { d, n, h }] as const;
  })).then((pairs) => ({ tier, noise: makeNoise(), all: Object.fromEntries(pairs) as Record<Name, Pair> })).catch(() => { loading.delete(tier); files.clear(); return null; }));
  return loading.get(tier)!;
}
/** 收走显卡里的，图片留着下次用。 */
export const restScan = (scan: Scan) => { scan.noise.dispose(); Object.values(scan.all).forEach(({ d, n, h }) => { d.dispose(); n.dispose(); h?.dispose(); }); };

// ---------- 着色用的几段 ----------
/** 照俯视图猜的墙根暗影用几成：算过光的地方是 0，别处是 1（walk-skin.ts 的 airPixel），不会暗两遍。 */
const SHADE = 'fake';
/** 水面在多高。有码头、桥台的地方搭好以后填上，收场时改回去；没水的地方不用管。 */
export const DRY = -999; export const TIDELINE = { value: DRY };
/** 在分支里取贴图得自己说明取哪一层。高画质按两个方向的斜率取，斜着看也清楚；普通档只按面积估一层，集显上快得多。 */
const tapOf = (scan: Scan) => (scan.tier === 'fine' ? '#define tap textureGrad\n' : `vec4 tap(sampler2D t, vec2 at, vec2 dx, vec2 dy) { return textureLod(t, at, .5 * log2(abs(dx.x * dy.y - dx.y * dy.x) + 1e-13) + log2(float(textureSize(t, 0).x)) + .15); }\n`);
const BASE = `uniform sampler2D uNoise; uniform float uTide; float gloss = .95; /* 远得看不清凹凸的地方，凹凸就不取了 */ bool lite = false;
  vec4 nz(vec2 p) { return texture2D(uNoise, p); }
  vec3 landNear(vec2 p) { return textureLod(uLand, (p - uLandBox.xy) * uLandBox.zw, 0.0).rgb; }
  float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
  vec2 hop(float i) { return fract(sin(vec2(i * 127.1 + 3.1, i * 311.7 + 1.7)) * 43758.5453); }
  /** 同一张贴图换两个位置取，按大块的深浅拼起来。at 是贴图坐标。 */
  void twin(sampler2D d, sampler2D n, vec2 at, vec2 dx, vec2 dy, out vec3 c, out vec3 tn) {
    float k = texture2D(uNoise, at * .19).r * 7.0; float i = floor(k), f = k - i; vec2 a = at + hop(i), b = at + hop(i + 1.0);
    tn = vec3(.502, .502, .92);
    if (f < .17) { c = tap(d, a, dx, dy).rgb; if (!lite) tn = tap(n, a, dx, dy).rgb; } else if (f > .83) { c = tap(d, b, dx, dy).rgb; if (!lite) tn = tap(n, b, dx, dy).rgb; }
    else { vec3 c1 = tap(d, a, dx, dy).rgb, c2 = tap(d, b, dx, dy).rgb; f = smoothstep(.25, .75, f - .35 * (lum(c1) - lum(c2))); c = mix(c1, c2, f); if (!lite) tn = tap(n, f < .5 ? a : b, dx, dy).rgb; }
  }
  /** 水线：泡在水里的发黑，水面上一掌宽长青苔，再往上返一道白碱。up 是离水面多高，white 是返碱几成。 */
  void tideOn(inout vec3 c, float ragged, float speck, float white) {
    float up = vWp.y - uTide; if (up > 2.2 || uTide < -50.0) return; up -= (ragged - .5) * .5; float low = smoothstep(.55, .12, up); float moss = smoothstep(.95, .25, up) * smoothstep(.35, .75, ragged * .5 + speck * .5); float salt = smoothstep(.35, .8, up) * smoothstep(1.9, 1.0, up) * smoothstep(.55, .85, speck * .55 + ragged * .45);
    c = mix(c, vec3(.36, .35, .32), salt * white); c = mix(c, vec3(.052, .068, .026) * (.5 + speck), moss * .8); c *= 1.0 - .55 * low; gloss = mix(gloss, .42, low * .85);
  }
  /** 迎着太阳看过去，前头比自己高就落在影子里：砖缝、土疙瘩、石子各有各的小影子。to 是朝太阳走多远（按贴图坐标），高一分走一分。 */
  float hidden(sampler2D h, vec2 at, vec2 dx, vec2 dy, vec2 to) { float own = tap(h, at, dx, dy).r; float up = max(tap(h, at + to * .35, dx, dy).r - own - .06, tap(h, at + to, dx, dy).r - own - .17); return smoothstep(0.0, .20, up); }
  /** 近处的第二层：同一张贴图缩小几倍再压一遍，只取深浅。1 是不变。 */
  float pore(sampler2D d, vec2 at, vec2 dx, vec2 dy) { return clamp(lum(tap(d, at * 5.3 + .37, dx * 5.3, dy * 5.3).rgb) / max(lum(textureLod(d, at, 7.0).rgb), .02), .45, 1.7); }
  /** 顺着眼睛的方向往坑里走，走到碰着面为止：砖缝石缝近看有深浅。deep 是坑多深（按贴图坐标算）。 */
  vec2 sink(sampler2D h, vec2 at, vec2 dx, vec2 dy, vec3 eye, float deep) {
    float n = mix(18.0, 9.0, eye.z); vec2 go = -eye.xy / max(eye.z, .28) * deep / n; float level = 1.0, was = 1.0, old = 1.0;
    for (float i = 0.0; i < 18.0; i += 1.0) { if (i > n) break; float high = tap(h, at, dx, dy).r; if (high >= level) { float a = high - level, b = max(was - old, 0.0); return at - go * a / max(a + b, 1e-4); } old = high; was = level; at += go; level -= 1.0 / n; }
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
const EDGE_HEAD = 'attribute vec4 edge; attribute float lot; varying vec4 vEdge; varying float vLot;'; const EDGE_VERTEX: [string, string] = ['#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge; vLot = lot;'];
const EDGE = `varying vec4 vEdge; varying float vLot; float rimAt(float ragged, float wide) { if (vEdge.z <= 0.0) return 0.0; vec2 gap = vEdge.zw - abs(vEdge.xy); return smoothstep(wide * (.35 + 1.3 * ragged), 0.0, min(gap.x, gap.y)); }
  /** 棱磨圆：靠边一截的面朝外倒一点，光就跟着转过去。 */
  vec3 rounded(vec3 n, float wide) { if (vEdge.z <= wide * 1.2 || vEdge.w <= wide * 1.2) return n; vec2 lean = smoothstep(vec2(wide), vec2(0.0), vEdge.zw - abs(vEdge.xy)) * sign(vEdge.xy); if (abs(lean.x) + abs(lean.y) < .01) return n;
    vec3 px = mat3(viewMatrix) * dFdx(vWp), py = mat3(viewMatrix) * dFdy(vWp); vec3 r1 = cross(py, n), r2 = cross(n, px); vec3 T = r1 * dFdx(vEdge.x) + r2 * dFdy(vEdge.x), B = r1 * dFdx(vEdge.y) + r2 * dFdy(vEdge.y); float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); return normalize(n + (T * lean.x + B * lean.y) * k * .75); }`;
/** 整座城的零件没算过离边多远：不磨棱，每块料深浅取当中。少几个数，也少一趟工夫。 */
const NO_EDGE = 'const vec4 vEdge = vec4(0.0); const float vLot = .5; float rimAt(float ragged, float wide) { return 0.0; }';
const ROUGH: [string, string] = ['#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gloss, .05, 1.0);'];
/** 墙根：溅的泥、返的潮。mud 是溅上来的土色，over 是墙根的高度。 */
const FOOT = `{ vec3 side = landAt(vWp.xz + layN.xz * 1.1); float shade = side.r * exp(-max(vWp.y, 0.0) * .42); c *= 1.0 - .36 * shade * ${SHADE}; }
  if (!layFlat && vWp.y > -.4) { float up = vWp.y; float rough1 = m1.g * .5 + m2.b * .3 + m2.a * .2; float splash = smoothstep(.62, 0.0, up - rough1 * .42) * uSkin.z; c = mix(c, vec3(.300, .225, .142) * (.55 + m2.a * .75), splash * .62); float damp = smoothstep(1.5, .25, up - rough1 * 1.1) * uSkin.z; c *= mix(vec3(1.0), vec3(.70, .66, .60), damp * .75); gloss -= damp * .10; }`;

type Swap = [from: string, to: string];
/** 城墙、宫墙的砖磨得平、灰缝细，不像洋房那样一道道白缝：缝的反差收下来，远了更淡。 */
const JOINT = 'c = mix(c, textureLod(uSkinD, at, 6.0).rgb * uTint * (.62 + m1.r * .46 + m2.g * .30), .42 + .30 * smoothstep(8.0, 45.0, away));';
/** 一种铺在墙上、台上的料子。unit 是一张贴图几米；deep 是缝有多深，米。twice 换着位置取两遍（没有成行成列的料子才行）。 */
const lay = (material: THREE.MeshStandardMaterial, name: string, scan: Scan, skin: Pair, { unit, bump = 1, dirt = .8, tint = 0xffffff, even = .5, extra = '', twice = false, curved = '', deep = 0, shine = 0, worn = 0, plain = false, more = {}, pixel = '', head = '', vertex = [] }: { head?: string; vertex?: Swap[];  unit: number; bump?: number; dirt?: number; tint?: number; /** 大块深浅有多明显。 */ even?: number; extra?: string; twice?: boolean; curved?: string; deep?: number; /** 比贴图里的再光滑多少。 */ shine?: number; /** 棱上磨掉多宽，米。 */ worn?: number; /** 零件没算过棱。 */ plain?: boolean; more?: Record<string, THREE.IUniform>; pixel?: string }) => coat(material, `scan-${name}${plain ? '-city' : ''}-${scan.tier}`, {
  head: `${worn ? `${plain ? '' : EDGE_HEAD} ${WHOLE_HEAD}` : ''} ${head}`, vertex: worn ? [...(plain ? [] : [EDGE_VERTEX]), WHOLE_VERTEX, ...vertex] : vertex,
  pixel: `${tapOf(scan)}${LAY} ${worn ? `${plain ? NO_EDGE : EDGE} ${WHOLE_HEAD} uniform sampler2D uSlabD, uSlabN;` : ''} ${skin.h && deep ? 'uniform sampler2D uSkinH;' : ''} ${pixel}`,
  uniforms: { uNoise: { value: scan.noise }, uTide: TIDELINE, uSkinD: { value: skin.d }, uSkinN: { value: skin.n }, ...(skin.h && deep ? { uSkinH: { value: skin.h } } : {}), uSkin: { value: new THREE.Vector4(1 / unit, bump * 2, dirt, even) }, uTint: { value: new THREE.Color(tint) }, ...more },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      layOut(); ${curved} vec2 at = layAt * uSkin.x; vec2 dx = dFdx(at), dy = dFdy(at); float away = distance(vWp, cameraPosition); vec4 m1 = nz(layAt * .021 + vWp.xz * .003), m2 = nz(layAt * .13 + .37); vec3 c, tn; float rim = 0.0; lite = away > ${scan.tier === 'fine' ? '60.0' : '15.0'}; ${worn ? 'bool solid = vWhole.x > 50.0 || vEdge.z > 0.0;' : ''}
      ${skin.h && deep ? `if (away < 16.0${worn ? ' && !solid' : ''}) at = sink(uSkinH, at, dx, dy, eyeAt(), ${(deep / unit).toFixed(4)} * smoothstep(16.0, 9.0, away));` : ''}
      ${worn ? `if (solid) { vec2 own = layAt / 1.6 + (vWhole.y + vLot) * 7.0; vec2 sx = dx / uSkin.x / 1.6, sy = dy / uSkin.x / 1.6; c = tap(uSlabD, own, sx, sy).rgb; tn = lite ? vec3(.502, .502, .9) : tap(uSlabN, own, sx, sy).rgb; tn.b = .55 + .4 * tn.b; } else ` : ''}${twice ? 'twin(uSkinD, uSkinN, at, dx, dy, c, tn);' : '{ c = tap(uSkinD, at, dx, dy).rgb; tn = lite ? vec3(.502, .502, .9) : tap(uSkinN, at, dx, dy).rgb; }'}
      ${scan.tier === 'fine' ? `if (away < 9.0) { float close = smoothstep(9.0, 3.0, away); ${worn ? 'float fleck = solid ? pore(uSlabD, layAt / 1.6, dx / uSkin.x / 1.6, dy / uSkin.x / 1.6) : pore(uSkinD, at, dx, dy);' : 'float fleck = pore(uSkinD, at, dx, dy);'} c *= mix(1.0, fleck, .40 * close); }${skin.h && deep ? ` if (away < 18.0${worn ? ' && !solid' : ''}) { float to = dot(uSun, layN); if (to > .02) c *= 1.0 - .55 * smoothstep(18.0, 8.0, away) * hidden(uSkinH, at, dx, dy, vec2(dot(uSun, layT), dot(uSun, layB)) / max(to, .30) * ${(deep / unit).toFixed(4)}); }` : ''}` : ''}
      gloss = tn.b - ${shine.toFixed(2)}; c *= mix(1.0, .62 + m1.r * .46 + m2.g * .30, uSkin.w); c *= uTint; ${extra} ${FOOT}
      ${worn ? `c *= .80 + .40 * max(vLot, vWhole.y); vec4 m4 = lite ? vec4(.5) : tap(uNoise, layAt * .9 + vLot * 3.0, dx / uSkin.x * .9, dy / uSkin.x * .9); rim = rimAt(m2.a, ${worn.toFixed(3)}); /* 常踩的面和朝上的棱磨得发亮，缺角露出里面的新茬 */ float tread = layFlat && layN.y > 0.0 ? smoothstep(.35, .75, m4.b) : 0.0; c = mix(c, c * 1.22 + .015, rim * (layFlat ? .75 : .4) + tread * .25); gloss -= rim * .14 + tread * .10; float nick = rimAt(m4.r, ${(worn * 1.5).toFixed(3)}) * smoothstep(.72, .80, m4.g); c = mix(c, c * .62, nick * smoothstep(.2, .6, nick)); c = mix(c, vec3(.075, .085, .038) * (.5 + m2.a), smoothstep(.74, .95, m4.r * .5 + m2.g * .5) * (layFlat ? .35 : .6));` : ''} tideOn(c, m2.g, m2.a, .55); diffuseColor.rgb *= c;`],
    ROUGH, ['#include <normal_fragment_maps>', `normal = bend((tn.xy - .502) * uSkin.y);${worn && !plain ? ` if (away < ${scan.tier === 'fine' ? '22.0' : '10.0'}) normal = rounded(normal, .035);` : ''}`],
  ] as Swap[],
});

/** 墙皮：白灰抹面，剥落的地方露出底下的黄泥，越靠墙根掉得越多；成批盖的民房里，有几家干脆就是黄泥墙。 */
const PLASTER = (city: boolean) => `
  { float low = smoothstep(1.9, .1, vWp.y); float chip = m2.r * .52 + nz(layAt * .41 + .2).g * .30 + nz(layAt * 1.7).b * .18; float bare = max(smoothstep(.0, .035, chip - ${city ? '1.02' : '.86'} + low * ${city ? '.12' : '.17'}), vHome)${city ? ' * .8' : ''}; float red = smoothstep(1.4, 1.9, diffuseColor.r / max(diffuseColor.g, .01)); bare *= 1.0 - red; /* 宫里的红墙年年补刷，不露黄泥，深浅也匀 */ c = mix(c, textureLod(uSkinD, layAt * uSkin.x, 9.0).rgb * uTint * (.90 + .14 * m1.r), red * .60); 
    if (bare > .001) { vec3 c2, n2; vec2 spot = layAt / 2.1; twin(uClayD, uClayN, spot, dFdx(layAt) / 2.1, dFdy(layAt) / 2.1, c2, n2); c2 *= .74 + m1.r * .34 + m2.b * .16; ${city ? 'c2 = mix(c2, vec3(lum(c2)) * vec3(1.12, 1.0, .84), .5);' : ''} float lip = bare * (1.0 - bare) * 4.0; c = mix(c, c2, bare); c *= 1.0 - .30 * lip * (1.0 - vHome); tn = mix(tn, n2, bare); gloss = mix(gloss, n2.b, bare); }
    float run = nz(vec2(layAt.x * .55, layAt.y * .045)).g; c *= 1.0 - .26 * smoothstep(.70, .96, run) * smoothstep(.35, .8, nz(layAt * .05 + .6).b); }`;
const HOME: Swap = ['#include <begin_vertex>', `#include <begin_vertex>
  vHome = 0.0;
  #ifdef USE_INSTANCING
    vHome = step(fract(dot(instanceMatrix[3].xz, vec2(.37, .73))), .34);
  #endif`];

/** 城墙几里长：冲痕八米一轮、宽窄不一，只从墙头往下淌一截，不然远看像格子布。 */
const WASH = 'float wash = smoothstep(.60, .88, nz(vec2(layAt.x * .117, layAt.y * .006 + .1)).a * .45 + nz(vec2(layAt.x * .031 + .4, layAt.y * .013)).g * .55); c *= 1.0 - .26 * wash;';
/** 夯层一段段打的，厚薄、高低、深浅都对不齐：两遍各错开一截，整道墙再慢慢起伏；中远看横纹淡下去，剩大块的深浅。 */
const BANDS = 'at.y += (nz(vec2(layAt.x * .006, .7)).r - .5) * .10; vec2 a = at + hop(i), b = at + hop(i + 1.0);';
const CALM = 'float calm = smoothstep(3.0, 15.0, away); { vec3 even = textureLod(uSkinD, a, 6.0).rgb; c = mix(c, even * (.80 + .22 * m1.b + .20 * nz(layAt * vec2(.043, .10) + .2).b), calm * .74); tn = mix(tn, vec3(.502, .502, tn.b), calm * .8); c *= 1.0 + (nz(layAt * vec2(.007, .19) + .5).a - .5) * .16 * calm; }';
/** 夯土墙：夯层对齐着横向错开取两遍；纴木洞、雨水冲痕、一版一版的深浅按位置算；顶面是踩实的泥。 */
const rammed = (material: THREE.MeshStandardMaterial, scan: Scan, city: boolean) => { const { rammed: skin, earth } = scan.all; return coat(material, `scan-rammed${city ? '-city' : ''}-${scan.tier}`, {
  pixel: `${tapOf(scan)}${LAY} uniform vec3 uSoilLit, uSoilDim; uniform sampler2D uMudD, uMudN; float hs(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`,
  uniforms: { uNoise: { value: scan.noise }, uTide: TIDELINE, uSkinD: { value: skin.d }, uSkinN: { value: skin.n }, uMudD: { value: earth.d }, uMudN: { value: earth.n }, uSkin: { value: new THREE.Vector4(1 / (city ? 2.3 : 1.7), 1.9, .8, .5) }, uTint: { value: new THREE.Color(1, 1, 1) } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      layOut(); vec2 at = layAt * uSkin.x; vec2 dx = dFdx(at), dy = dFdy(at); float away = distance(vWp, cameraPosition); vec4 m1 = nz(layAt * vec2(.019, .031) + vWp.xz * .003), m2 = nz(layAt * vec2(.09, .16) + .37); vec3 c, tn;
      if (layFlat) { twin(uMudD, uMudN, layAt / 2.2, dFdx(layAt) / 2.2, dFdy(layAt) / 2.2, c, tn); c *= .8 + m2.r * .3; }
      else {
        float k = m2.r * 5.0; float i = floor(k), f = smoothstep(.3, .7, k - i); ${city ? BANDS : 'vec2 a = at + vec2(hop(i).x, 0.0), b = at + vec2(hop(i + 1.0).x, 0.0);'} c = mix(tap(uSkinD, a, dx, dy).rgb, tap(uSkinD, b, dx, dy).rgb, f); tn = mix(tap(uSkinN, a, dx, dy).rgb, tap(uSkinN, b, dx, dy).rgb, f); ${city ? CALM : ''}
        float lift = floor(layAt.y / .85); c *= .90 + .18 * hs(vec2(floor(layAt.x / 3.4 + hs(vec2(lift, 4.0))), lift)); // 一版一版夯起来的
        ${city ? WASH : `float wash = smoothstep(.66, .97, nz(vec2(layAt.x * .9, layAt.y * .05)).g * .7 + nz(vec2(layAt.x * .3 + .4, layAt.y * .03)).r * .3); c *= 1.0 - .36 * wash; tn.x += (nz(vec2(layAt.x * .9 + .01, layAt.y * .05)).g - nz(vec2(layAt.x * .9 - .01, layAt.y * .05)).g) * -.8;`} // 雨水冲痕
        vec2 cell = layAt / vec2(1.45, 1.26); vec2 id = floor(cell); vec2 gap = (cell - id - vec2(.3 + .4 * hs(id + 2.7), .44 + .12 * hs(id + 5.3))) * vec2(1.45, 1.26); float r = .042 + .018 * hs(id + 8.1); float soft = max(fwidth(layAt.y), .006); float on = step(.66, hs(id + .5)) * step(.5, layAt.y) * smoothstep(70.0, 30.0, away); c *= 1.0 - .82 * on * smoothstep(soft, -soft, length(gap) - r); // 纴木烂掉留下的洞
        float slump = smoothstep(.985, .94, layB.y); if (slump > 0.0) { vec2 heap = vec2(layAt.x, vWp.y + dot(vWp.xz, layN.xz)) / 2.2; c = mix(c, texture2D(uMudD, heap).rgb * .95, slump); tn = mix(tn, texture2D(uMudN, heap).rgb, slump); } // 墙脚塌下来的散土
      }
      gloss = tn.b; c *= .70 + .28 * m1.r + .20 * m2.b; c *= uTint; ${FOOT} diffuseColor.rgb *= c;`],
    ROUGH, ['#include <normal_fragment_maps>', 'normal = bend((tn.xy - .502) * uSkin.y);'],
    WALL_TINT,
  ],
}); };

/** 木纹顺着长：焊在一起的零件，贴图坐标就是米；成批摆的按各自放大了多少来算。 */
const GRAIN_VERTEX: Swap = ['#include <begin_vertex>', `#include <begin_vertex>
  vEdge = edge; vLot = lot; vGrain = uv;
  #ifdef USE_INSTANCING
    { vec3 k = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vec3 q = position * k; float most = max(k.x, max(k.y, k.z)); if (most > min(k.x, min(k.y, k.z)) * 1.04) { vec3 an = abs(normal); float seed = fract(dot(instanceMatrix[3].xyz, vec3(.37, .61, .23)));
      if (k.y >= most) vGrain = vec2(an.x > .5 ? q.z : q.x, q.y); else if (k.x >= most) vGrain = vec2(an.y > .5 ? q.z : q.y, q.x); else vGrain = vec2(an.y > .5 ? q.x : q.y, q.z); vGrain += seed * 7.0; } }
  #endif`];
/** 露天的木头：朝天的一面晒得发灰，手摸脚踩的地方发亮，靠近地面的吸潮发黑，裂口顺着木纹。 */
const grainy = (material: THREE.MeshStandardMaterial, name: string, scan: Scan, color: number, { bump = 1, aged = .5, shine = 0, extra = '', more = {}, pixel = '', plain = false }: { /** 零件没算过棱。 */ plain?: boolean; bump?: number; aged?: number; shine?: number; /** 另加的几笔。 */ extra?: string; more?: Record<string, THREE.IUniform>; pixel?: string } = {}) => { const { wood } = scan.all; return coat(material, `scan-grain-${name}${plain ? '-city' : ''}-${scan.tier}`, {
  head: `${plain ? '' : EDGE_HEAD} varying vec2 vGrain;`, vertex: [plain ? [GRAIN_VERTEX[0], GRAIN_VERTEX[1].replace('vEdge = edge; vLot = lot; ', '')] : GRAIN_VERTEX], uniforms: { uNoise: { value: scan.noise }, uTide: TIDELINE, uSkinD: { value: wood.d }, uSkinN: { value: wood.n }, uTint: { value: new THREE.Color(color) }, ...more },
  pixel: `${tapOf(scan)}${BASE} ${pixel} ${plain ? NO_EDGE : EDGE} varying vec2 vGrain; uniform sampler2D uSkinD, uSkinN; uniform vec3 uTint;`,
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec2 at = vGrain * .72, dx = dFdx(at), dy = dFdy(at); float away = distance(vWp, cameraPosition); lite = away > ${scan.tier === 'fine' ? '60.0' : '15.0'}; vec3 tn = lite ? vec3(.502, .502, .86) : tap(uSkinN, at, dx, dy).rgb; vec3 raw = texture2D(uSkinD, at).rgb; ${scan.tier === 'fine' ? 'if (away < 8.0) raw *= mix(1.0, pore(uSkinD, at, dx, dy), .45 * smoothstep(8.0, 2.5, away));' : ''} vec4 m1 = nz(vGrain.yx * vec2(.05, .21) + vWp.y * .01), m2 = nz(vGrain * vec2(1.1, .10)); vec3 wn = normalize(vWn);
      float l = lum(raw); vec3 c = uTint * mix(vec3(l), raw, .6) * (.55 + l * 2.0) * (.84 + m1.r * .52); float sunned = clamp(.25 + wn.y * .75, 0.0, 1.0) * ${aged.toFixed(2)} * (.4 + m1.g * .9); c = mix(c, vec3(lum(c)) * vec3(1.10, 1.04, .96) * 1.12, sunned * .62);
      float split = smoothstep(.93, .985, m2.a) * smoothstep(.35, .7, m1.b); c *= 1.0 - .55 * split; gloss = tn.b - ${shine.toFixed(2)} * smoothstep(.2, .8, m1.g); float low = smoothstep(.75, 0.0, vWp.y - m1.b * .4) * step(-.3, vWp.y); c *= mix(vec3(1.0), vec3(.58, .53, .47), low * .7);
      float rim = rimAt(m2.a, .022); c = mix(c, c * 1.3 + .015, rim * .55); gloss -= rim * .14; c *= .84 + .32 * vLot; vec3 side = landAt(vWp.xz); c *= 1.0 - .35 * ${SHADE} * side.r * exp(-max(vWp.y, 0.0) * .5); ${extra} tideOn(c, m1.g, m2.a, .12); diffuseColor.rgb *= c;`],
    ROUGH, ['#include <normal_fragment_maps>', `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 du = dFdx(vGrain), dv = dFdy(vGrain); vec3 r1 = cross(py, normal), r2 = cross(normal, px); vec3 T = r1 * du.x + r2 * dv.x, B = r1 * du.y + r2 * dv.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); normal = normalize(normal + (T * (tn.x - .502) + B * (tn.y - .502)) * k * ${(bump * 1.9).toFixed(2)});${plain ? '' : ` if (vViewPosition.z < ${scan.tier === 'fine' ? '14.0' : '8.0'}) normal = rounded(normal, .016);`} }`],
  ],
}); };

/** 水上的船：桐油刷过的旧木头，不发橙；一块板一个颜色，有后补的新板，有油亮的、磨白的。岸上的木头不受影响。 */
const BOAT = `{ float afloat = smoothstep(.44, .50, side.b) * step(vWp.y, 4.0); if (afloat > 0.0) { vec3 own = diffuseColor.rgb; own = mix(vec3(lum(own)) * vec3(1.22, 1.0, .78), own, .22) * 1.55; diffuseColor.rgb = mix(diffuseColor.rgb, own, afloat);
      float strip = floor(vGrain.x / .23); float lift = fract(sin(strip * 12.99) * 437.58); float piece = fract(sin(dot(vec2(strip, floor(vGrain.y / 2.1 + lift)), vec2(127.1, 311.7))) * 43758.5); c *= mix(1.0, .62 + .72 * piece, afloat); c = mix(c, vec3(lum(c)) * vec3(1.9, 1.65, 1.3), afloat * step(.93, piece) * .7); /* 补板 */
      float oil = smoothstep(.55, .85, m1.b * .6 + piece * .4) * afloat; gloss = mix(gloss, .40, oil); c *= 1.0 - .22 * oil; float rubbed = smoothstep(.70, .92, m1.r * .5 + m2.b * .5) * smoothstep(.2, .9, wn.y + .3) * afloat; c = mix(c, vec3(lum(c)) * vec3(2.3, 2.1, 1.8), rubbed * .55); } }`;
/** 上了漆的：底下有灰，摸着是滑的，看不见木纹，只在柱脚一米里磨旧。 */
const LACQUER = `{ c = uTint * (.82 + m1.r * .28) * (.95 + (l - .35) * .25); gloss = .44 + .12 * m1.g; float foot = smoothstep(1.0, .05, vWp.y - m1.b * .5) * step(-.2, vWp.y); c = mix(c, vec3(lum(c)) * vec3(1.5, 1.05, .8) * (.6 + l * 1.4), foot * smoothstep(.3, .8, m2.r + foot * .3) * .6); gloss = mix(gloss, .85, foot * .7); }`;
/** 大木桥。《东京梦华录》卷一说虹桥「饰以丹雘」，栏杆、桥侧的大木刷红，做成褪了色的样子：日晒的一面褪成粉橙，手摸脚蹭的地方磨出木头，桥下发暗。
 *  桥面（deck）是踩出来的木本色：当中磨亮，两边积灰。half 是半长，wide 是半宽，单位米。 */
export const bridgeWood = (scan: Scan, { wide, half, deck }: { half: number; wide: number; deck: boolean }) => grainy(new THREE.MeshStandardMaterial({ roughness: .95 }), deck ? 'deck' : 'vermilion', scan, 0xa08d79, { bump: deck ? 1.35 : .75, aged: .55, shine: .05, pixel: 'uniform vec2 uDeck;', more: { uDeck: { value: new THREE.Vector2(half, wide) } }, extra: `
      { vec3 own = diffuseColor.rgb; diffuseColor.rgb = mix(vec3(.46, .415, .365), mix(vec3(lum(own)), own, .6), .42); c *= .82 + .30 * vLot; float across = abs(vWp.z) / uDeck.y, along = abs(vWp.x) / uDeck.x; float top = smoothstep(.55, .9, wn.y);
      ${deck ? `float path = top * smoothstep(.62, .18, across + (m1.r - .5) * .35); c = mix(c, vec3(lum(c)) * vec3(1.18, 1.06, .90) * 1.18, path * .7); gloss = mix(gloss, .50, path * (.45 + .55 * m1.g)); float dust = top * smoothstep(.45, .85, across + (m1.g - .5) * .3); c *= 1.0 - .42 * dust; c = mix(c, vec3(.13, .10, .066), dust * .25);`
    : `float fade = clamp(smoothstep(-.1, .9, wn.y) * .55 + (m1.g - .5) * 1.6 + (m2.b - .5) * .7 + .24, 0.0, 1.0); vec3 red = mix(vec3(.225, .036, .019), vec3(.440, .185, .118), fade) * (.72 + .40 * vLot) * (.72 + l * .75); float bald = smoothstep(.60, .67, m2.r * .42 + m1.b * .34 + m2.b * .24 + (l - .35) * .45 + rim * .16 + top * .07); red *= 1.0 - .30 * smoothstep(.52, .60, m2.r * .42 + m1.b * .34 + m2.b * .24 + (l - .35) * .45 + rim * .16 + top * .07) * (1.0 - bald); diffuseColor.rgb = mix(vec3(1.0), diffuseColor.rgb, bald); c = mix(red, c * 1.05, bald); gloss = mix(.60 + .22 * fade, .88, bald);`}
      float under = smoothstep(.15, -.5, wn.y); c *= 1.0 - .40 * under; float joint = smoothstep(.55, .9, m2.r * .5 + m1.b * .5) * (1.0 - top); c *= 1.0 - .35 * joint; float butt = smoothstep(.74, .92, along) * (1.0 - top) * smoothstep(1.2, .2, vWp.y - uTide - 2.4); c = mix(c, c * vec3(.44, .43, .38), butt * .8); c = mix(c, vec3(.055, .066, .030), butt * smoothstep(.6, .9, m2.b) * .5); }` });

/** 陶器：粗陶，挂着酱褐釉、青灰釉，釉流到半腰，底下露胎。原来涂白的那些也照这样上色。 */
const ware = (material: THREE.MeshStandardMaterial, scan: Scan) => coat(material, `scan-ware-${scan.tier}`, {
  pixel: tapOf(scan) + BASE, uniforms: { uNoise: { value: scan.noise }, uTide: TIDELINE }, paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      { vec3 own = diffuseColor.rgb, wn = normalize(vWn); float turn = atan(wn.x, wn.z); vec4 a = nz(vWp.xz * .17 + .3), b = nz(vec2(turn * .35, vWp.y * .5) + vWp.xz * .11), s = nz(vec2(turn * .9, vWp.y * 2.6)); float l = lum(own); float most = max(own.r, max(own.g, own.b)); float pale = smoothstep(.34, .20, (most - min(own.r, min(own.g, own.b))) / max(most, .001)) * step(.012, l); vec3 glaze = mix(vec3(.150, .165, .140), vec3(.105, .052, .026), smoothstep(.30, .62, a.b)); float bowl = smoothstep(.72, .97, wn.y); /* 口沿里朝天的面：不反天光，也暗一些 */
      own = mix(own, glaze * (.38 + l * .9), pale); own = mix(vec3(lum(own)), own, .85); float ring = sin(vWp.y * 95.0 + b.g * 4.0) * .05; float bald = smoothstep(.62, .82, s.b * .5 + b.r * .5); own *= .68 + ring + .22 * smoothstep(-.4, .9, wn.y) + b.g * .34; own = mix(own, vec3(.17, .125, .085) * (.7 + s.a * .5), bald * .35); gloss = mix(.44, .82, max(max(bald, bowl), smoothstep(.55, .95, s.a) * .6)); diffuseColor.rgb = own * (1.0 - .45 * bowl); }`], ROUGH,
  ],
});

/** 城里的街：大街当中踩得又亮又平，顺着走向一缕深一缕浅，两边土松、发暗；墙根一溜风吹来的浮土；近处散着小石子。 */
const AVENUE = `
      float side = 0.0; vec3 mud = textureLod(uEarthD, at, 7.0).rgb * vec3(.92, .90, .88); if (uLane > 0.0 && bare > .3) { vec2 run = uStreet.zw - uStreet.xy; float reach = length(run); run /= reach; vec2 from = vWp.xz - uStreet.xy; float s = dot(from, run), off = (from.x * run.y - from.y * run.x) / uLane; if (s > -8.0 && s < reach + 8.0 && abs(off) < 1.4) { float streak = textureLod(uNoise, vec2(off * .62, s * .006), 1.0).b + textureLod(uNoise, vec2(off * 1.7 + .4, s * .015), 1.0).g - 1.0; float t = abs(off) + (m1.g - .5) * .34; float mid = smoothstep(.62, .18, t); side = smoothstep(.55, .95, t); c = mix(c, mud * 1.22, .30 * mid); c *= 1.0 + .15 * mid - .30 * side + clamp(streak * .22, -.12, .12) * (1.0 - .5 * side); c = mix(c, c * vec3(.94, .97, 1.0), side * .6); k *= 1.0 - .35 * mid;
      /* 车轮碾的一道道、人踩松的一片片：顺着街拉长，时断时续 */ float across = off * uLane, soft = clamp(log2(away * .10), 0.0, 5.0); float wheel = smoothstep(.70, .93, textureLod(uNoise, vec2(across * .15, s * .0052), soft).a) * smoothstep(.30, .62, textureLod(uNoise, vec2(across * .06, s * .009 + .3), soft).b); float foot = smoothstep(.52, .82, textureLod(uNoise, vec2(across * .043 + .6, s * .017), soft).b * .7 + m3.b * .3); float busy = 1.0 - .6 * side;
      c *= 1.0 - .20 * wheel * busy; c = mix(c, tap(uLooseD, gp / 1.9, gx / 1.9, gy / 1.9).rgb * vec3(.98, .94, .88), foot * .42 * busy); k *= 1.0 + .5 * foot; gloss -= .06 * wheel; } }
      float drift = smoothstep(.10, .42, land.r + (m3.b - .5) * .20 + (m2.r - .5) * .16) * bare; c = mix(c, mud * vec3(1.26, 1.21, 1.12), drift * .40);
      if (away < 12.0) { vec2 cell = gp / .17; vec2 id = floor(cell); vec2 h = spill(id); vec2 p = (cell - id - .25 - h * .5) * .17; float r = (.006 + .022 * h.x * h.y) * (1.0 + .5 * side); float on = step(.62 - .30 * max(side, drift), fract(h.x * 7.3 + h.y * 3.1)) * smoothstep(12.0, 6.0, away) * (1.0 - green * .8); c *= 1.0 - .35 * on * smoothstep(r * 1.7, r, length(p - vec2(-.3, -.4) * r)); c = mix(c, vec3(.36, .33, .28) * (.6 + h.y * .7), on * smoothstep(r, r * .8, length(p * vec2(1.0, 1.25)))); }`;
/** 地面。看俯视图：绿是踩秃的地，红是墙根屋角，蓝是离水多近。由踩得多到踩得少依次是：踩实的土、带土块的松土、枯草落叶、青草；墙根积落叶；水边是晒裂的泥，再往下是湿泥。 */
export const soil = (material: THREE.MeshStandardMaterial, name: string, scan: Scan, bare: string, city: boolean) => { const { earth, loose, grass, litter, silt } = scan.all; const fine = scan.tier === 'fine'; return coat(material, `scan-soil-${name}${city ? '-city' : ''}-${scan.tier}`, {
  pixel: `${tapOf(scan)}${BASE} uniform vec3 uSoilLit, uSoilDim; uniform sampler2D uEarthD, uEarthN, uLooseD, uLooseN, uGrassD, uGrassN, uLitterD, uSiltD, uSiltN; ${fine ? 'uniform sampler2D uEarthH;' : ''} ${city ? 'uniform vec4 uStreet; uniform float uLane; vec2 spill(vec2 id) { vec3 q = fract(vec3(mod(id, 512.0).xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); } /* 离原点一千多米，sin 那种随机数会排成行 */' : ''}`,
  uniforms: { ...(city ? STREET : {}), uNoise: { value: scan.noise }, uTide: TIDELINE, uEarthD: { value: earth.d }, uEarthN: { value: earth.n }, uLooseD: { value: loose.d }, uLooseN: { value: loose.n }, uGrassD: { value: grass.d }, uGrassN: { value: grass.n }, uLitterD: { value: litter.d }, uSiltD: { value: silt.d }, uSiltN: { value: silt.n }, ...(fine ? { uEarthH: { value: earth.h } } : {}) },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec2 gp = vec2(vWp.x, -vWp.z); vec2 gx = dFdx(gp), gy = dFdy(gp); float away = distance(vWp, cameraPosition); vec4 m1 = nz(gp * .0083), m2 = nz(gp.yx * .047 + .31), m3 = away > ${fine ? '70.0' : '40.0'} ? vec4(.5) : tap(uNoise, gp * .29 + .7, gx * .29, gy * .29); vec3 up = normalize(vWn); lite = away > ${fine ? '45.0' : '14.0'};
      vec3 land = landAt(vWp.xz); if (!lite) land.g = landNear(vWp.xz + (m2.rg - .5) * 2.6 + (m3.rg - .5) * .9).g; float bare = ${bare};
      /* 踩得多不多：大块的随机再压上去，边上参差不齐 */ float trod = bare + (m2.b - .5) * .42 + (m3.r - .5) * .34 - land.r * .34;
      float green = smoothstep(.46, .26, trod) , rubble = smoothstep(.82, .58, trod + (m1.g - .5) * .3) , fall = smoothstep(.60, .92, m2.g * .55 + m3.b * .30 + land.r * .50) * smoothstep(1.15, .7, bare + (m1.r - .5) * .4 - land.r * .5);
      vec2 at = gp / 2.2; ${fine ? 'if (away < 12.0) { vec3 v = normalize(cameraPosition - vWp); at = sink(uEarthH, at, gx / 2.2, gy / 2.2, vec3(v.x, -v.z, max(v.y, 0.0)), .016 * smoothstep(12.0, 6.0, away)); }' : ''}
      vec3 c, tn; ${fine ? 'twin(uEarthD, uEarthN, at, gx / 2.2, gy / 2.2, c, tn);' : 'c = mix(texture2D(uEarthD, at).rgb, texture2D(uEarthD, at.yx * .71 + .37).rgb, smoothstep(.38, .62, m1.a)); tn = lite ? vec3(.502, .502, .92) : tap(uEarthN, at, gx / 2.2, gy / 2.2).rgb;'} vec2 k = (tn.xy - .502) * 1.5; gloss = tn.b; ${fine ? 'float close = smoothstep(13.0, 5.0, away); if (close > 0.0) { c *= 1.0 - .50 * close * step(.02, uSun.y) * hidden(uEarthH, at, gx / 2.2, gy / 2.2, vec2(uSun.x, -uSun.z) / max(uSun.y, .28) * .0085); c *= mix(1.0, pore(uEarthD, at, gx / 2.2, gy / 2.2), .42 * smoothstep(8.0, 2.5, away)); }' : ''}
      if (rubble > .01) { vec2 q = gp / 1.9; vec3 c2 = tap(uLooseD, q, gx / 1.9, gy / 1.9).rgb, n2 = lite ? vec3(.502, .502, .92) : tap(uLooseN, q, gx / 1.9, gy / 1.9).rgb; float w = smoothstep(.15, .85, rubble + (lum(c2) - .19) * 2.2); c = mix(c, c2, w); k = mix(k, (n2.xy - .502) * 2.2, w); gloss = mix(gloss, n2.b, w); }
      if (green > .01) { ${fine ? 'vec3 c2, n2; twin(uGrassD, uGrassD, gp / 1.9, gx / 1.9, gy / 1.9, c2, n2); n2 = vec3(.502, .502, .95); /* 草的凹凸不取：显卡一次最多认十六张贴图，虹桥这里正好用满 */' : 'vec3 c2 = tap(uGrassD, gp / 1.9, gx / 1.9, gy / 1.9).rgb, n2 = vec3(.502, .502, .95);'} c2 = mix(c2, vec3(lum(c2)) * vec3(1.34, 1.02, .60), smoothstep(.45, .95, m1.b * .6 + m2.r * .4) * .75); float w = smoothstep(.2, .8, green + (lum(c2) - .115) * 2.6); c = mix(c, c2, w); k = mix(k, (n2.xy - .502) * 2.0, w); gloss = mix(gloss, .97, w); }
      if (fall > .01) { vec2 q = gp / 1.7; vec3 c2 = tap(uLitterD, q, gx / 1.7, gy / 1.7).rgb; float w = smoothstep(.35, .75, fall * .9 + (lum(c2) - .15) * 1.8); c = mix(c, c2, w); }
      float shore = smoothstep(.20, .34, land.b + (m2.b - .5) * .10 + (m3.r - .5) * .05), wet = smoothstep(.36, .47, land.b + (m3.g - .5) * .06);
      if (shore > .01) { vec2 q = gp / 2.4; vec3 c2 = tap(uSiltD, q, gx / 2.4, gy / 2.4).rgb${city ? ' * vec3(.90, 1.0, .94)' : ''}, n2 = lite ? vec3(.502, .502, .85) : tap(uSiltN, q, gx / 2.4, gy / 2.4).rgb; float w = shore * (1.0 - .55 * green * (1.0 - wet)); c = mix(c, c2, w); k = mix(k, (n2.xy - .502) * 2.4 * (1.0 - wet * .5), w); }
      vec4 m0 = nz(gp * .0023 + .11); c *= .50 + m0.r * .34 + m1.r * .30 + m2.g * .26 + m3.b * .10; c = mix(c, c * vec3(1.10, 1.0, .86), m1.b); c = mix(c, vec3(lum(c)) * vec3(1.06, 1.0, .90), smoothstep(.55, .9, m0.g) * .45);${city ? ` c *= mix(vec3(.92, .90, .88), vec3(1.0), green);${AVENUE}` : ''}
      /* 牲口和人踩出来的浅坑：蹄印两瓣，边上挤起一圈；城里人多，踩平了，不画 */ ${city ? '' : `if (away < 13.0 && bare > .5) { float seen = smoothstep(13.0, 8.0, away) * smoothstep(.45, .7, m2.b * .6 + m1.g * .4) * smoothstep(.5, .8, bare); if (seen > .01) { vec2 cell = gp / .34; vec2 id = floor(cell); vec2 h = hop(id.x * 7.0 + id.y * 57.0); vec2 p = (cell - id - .3 - h * .4) * .34; float ca = cos(h.x * 6.28), sa = sin(h.x * 6.28); vec2 w = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y); float r = length(vec2(abs(w.x) - .022, w.y * .62)) ; float on = seen * step(.35, h.y); float pit = smoothstep(.040, .026, r) * on, lip = smoothstep(.020, .0, abs(r - .046)) * on; c *= 1.0 - .34 * pit + .12 * lip; k += normalize(p + 1e-4) * (smoothstep(.014, .0, abs(r - .036)) * -.55 + smoothstep(.014, .0, abs(r - .056)) * .35) * on; } }`}
      /* 坑洼积的水：踩秃的地上低的几处，边上一圈湿泥 */ float dip = (m2.r * .62 + m3.g * .24 + m1.b * .14) + (bare - 1.0) * .4 - land.r * .3 - (1.0 - up.y) * 6.0; float moist = max(smoothstep(.77, .875, dip)${city ? ' * (uLane > 0.0 ? .35 : .7)' : ''}, wet), pool = smoothstep(.905, .918, dip)${city ? ' * step(uLane, 0.0)' : ''};
      c *= mix(vec3(1.0), vec3(.50, .465, .42), moist * .85); gloss = mix(gloss, .52, moist); c = mix(c, vec3(.060, .052, .038), pool * .8); gloss = mix(gloss, .07, pool); k *= 1.0 - .96 * pool;
      c *= 1.0 - .42 * ${SHADE} * land.r; diffuseColor.rgb *= c;`],
    ROUGH, ['#include <normal_fragment_maps>', 'normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, pool) + (viewMatrix * vec4(k.x, 0.0, -k.y, 0.0)).xyz);'],
    SOIL_TINT,
  ],
}); };

/** 屋面：贴图坐标 1 是 2.4 米。瓦上长的苔、积的土、落的叶子，按大块的深浅来。gold 是黄琉璃。 */
const tiled = (material: THREE.MeshStandardMaterial, name: string, scan: Scan, gold: boolean) => coat(material, `scan-tile-${name}-${scan.tier}`, {
  head: 'varying vec2 vTile;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nvTile = uv * 2.0;']], pixel: `${tapOf(scan)}${BASE} varying vec2 vTile; uniform sampler2D uSkinD, uSkinN;`, uniforms: { uNoise: { value: scan.noise }, uTide: TIDELINE, uSkinD: { value: scan.all.tile.d }, uSkinN: { value: scan.all.tile.n } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec3 tn = texture2D(uSkinN, vTile).rgb; vec3 c = texture2D(uSkinD, vTile).rgb; vec4 m1 = nz(vTile * .027 + vWp.xz * .009), m2 = nz(vTile * vec2(.19, .11) + vWp.xz * .013), m3 = nz(vTile * .83); gloss = mix(.80, 1.0, tn.b); float l = lum(c);
      ${gold ? 'c = mix(vec3(.36, .128, .012), vec3(.80, .375, .034), smoothstep(.02, .24, l)) * (.84 + .32 * m2.g); gloss = .26; c = mix(c, vec3(.30, .24, .17), smoothstep(.6, .95, m2.r) * .13);' : `c *= .56 + m1.r * .34 + m2.b * .26; c = mix(c, vec3(.120, .122, .066) * (.5 + l * 5.0), smoothstep(.62, .92, m2.g * .7 + m3.g * .3) * .55);
      c = mix(c, vec3(.205, .165, .110) * (.6 + m3.a * .8), smoothstep(.72, .90, m2.r * .5 + m3.r * .3 + m3.a * .2) * .75);`} { float edge = smoothstep(.45, .15, abs(normalize(vWn).y)); c = mix(c, ${gold ? 'vec3(.36, .19, .04)' : 'vec3(.175, .172, .160)'} * (.62 + l * 2.0 + m3.a * .2), edge * .6); } diffuseColor.rgb *= c;`],
    ...(gold ? [['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3(.070, .056, .030) * smoothstep(.10, .26, l);'] as Swap] : []), ROUGH, ['#include <normal_fragment_maps>', `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 du = dFdx(vTile), dv = dFdy(vTile); vec3 r1 = cross(py, normal), r2 = cross(normal, px); vec3 T = r1 * du.x + r2 * dv.x, B = r1 * du.y + r2 * dv.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); float calm = 1.0 / (1.0 + length(vViewPosition) * .012); normal = normalize(normal + (T * (tn.x - .502) + B * (tn.y - .502)) * k * 2.1 * calm); }`],
  ],
});

type Face = { map: THREE.Texture; relief: THREE.Texture; glow: THREE.Texture };
/** 房屋立面：窗、门照旧现画，墙面、木头的皮换成真的。 */
const facade = (material: THREE.MeshStandardMaterial, scan: Scan, relief: THREE.Texture, city: boolean) => { const { lime, clay, wood } = scan.all; return coat(material, `scan-facade${city ? '-city' : ''}-${scan.tier}`, {
  pixel: `${tapOf(scan)}${LAY} uniform sampler2D uRelief, uClayD, uWoodD, uWoodN;`, uniforms: { uNoise: { value: scan.noise }, uTide: TIDELINE, uRelief: { value: relief }, uSkinD: { value: lime.d }, uSkinN: { value: lime.n }, uClayD: { value: clay.d }, uWoodD: { value: wood.d }, uWoodN: { value: wood.n }, uSkin: { value: new THREE.Vector4(1 / 3, 2, .8, .5) }, uTint: { value: new THREE.Color(1, 1, 1) } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      layOut(); vec4 tr = texture2D(uRelief, vMapUv); vec4 m1 = nz(layAt * .021 + vWp.xz * .003), m2 = nz(layAt * .13 + .37); vec2 wa = (tr.b > .75 ? layAt.yx : layAt) * .72; vec3 wd = texture2D(uWoodD, wa).rgb, wn = texture2D(uWoodN, wa).rgb, pl = texture2D(uSkinD, layAt / 3.0).rgb, tn = texture2D(uSkinN, layAt / 3.0).rgb; float timber = smoothstep(.2, .45, tr.b);
      float red = smoothstep(1.4, 1.9, diffuseColor.r / max(diffuseColor.g, .01)); /* 宫里的红墙不露黄泥 */ float chip = m2.r * .6 + nz(layAt * .9).b * .4 + smoothstep(1.6, .1, vWp.y) * .16; ${city ? '{ vec3 mud = texture2D(uClayD, layAt / 2.1).rgb * 1.1; mud = mix(mud, vec3(lum(mud)) * vec3(1.12, 1.0, .84), .5); pl = mix(pl * 1.15, mud, smoothstep(.955, .985, chip) * .75 * (1.0 - red)); } /* 城里的店面年年收拾，只掉零星几块 */' : 'pl = mix(pl * 1.15, texture2D(uClayD, layAt / 2.1).rgb * 1.1, smoothstep(.80, .815, chip) * (1.0 - red));'} pl = mix(pl, textureLod(uSkinD, layAt / 3.0, 9.0).rgb * 1.1, red * .5); float l = lum(wd); vec3 c = mix(pl * (.66 + .40 * m1.r), wd * (.55 + l * 1.9) * (.8 + m2.b * .4), timber) * tr.a; gloss = mix(tn.b, wn.b - .06, timber); vec2 lean = (tr.xy - .502) * 2.3 + mix(tn.xy, wn.xy, timber) * 1.4 - .703; ${FOOT} diffuseColor.rgb *= c;`],
    ROUGH, ['#include <normal_fragment_maps>', 'normal = bend(lean);'],
  ],
}); };

/** 车辙、檐下滴水沟：形状在 walk-ruts.ts 里真起伏地做出来，这里只管颜色。贴图坐标：横的是离沟心多远（米），竖的整数部分是哪一种，小数是几成。 */
export const rutPaint = (scan: Scan) => coat(new THREE.MeshStandardMaterial({ roughness: .95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), `scan-track-${scan.tier}`, {
  pixel: `${tapOf(scan)}${BASE} uniform vec3 uSoilLit, uSoilDim; varying vec2 vRut; uniform sampler2D uSkinD, uSkinN, uLooseD;`, head: 'varying vec2 vRut;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nvRut = uv;']], uniforms: { uNoise: { value: scan.noise }, uTide: TIDELINE, uSkinD: { value: scan.all.earth.d }, uSkinN: { value: scan.all.earth.n }, uLooseD: { value: scan.all.loose.d } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec2 gp = vec2(vWp.x, -vWp.z); vec4 m1 = nz(gp * .06 + .2), m2 = nz(gp * .45); float off = abs(vRut.x), kind = floor(vRut.y), on = fract(vRut.y); vec3 floorC = texture2D(uSkinD, gp / 2.2).rgb, lipC = texture2D(uLooseD, gp / 1.4).rgb, tn = ${scan.tier === 'fine' ? 'texture2D(uSkinN, gp / 1.1).rgb' : 'vec3(.502)'}; float crumb = (lum(floorC) - .20) * .55 + (m2.a - .5) * .07; on *= smoothstep(.40, .56, m1.r * .6 + m2.r * .4 + crumb * .8); float seat = smoothstep(.066, .030, off + crumb * .55), lip = smoothstep(.17, .07, off + (m2.g - .5) * .14 - (lum(lipC) - .19) * .5) * (1.0 - seat); float damp = smoothstep(.45, .80, m1.b);
      vec3 c; float a; if (kind < .5) { c = mix(lipC * 1.02, floorC * mix(vec3(.60, .565, .51), vec3(.36, .33, .29), damp), seat); a = max(seat * .88, lip * .75) * on; gloss = mix(.95, mix(.80, .36, damp), seat); } else { float drop1 = nz(gp * 1.9).a; c = lipC * mix(vec3(.62, .60, .56), vec3(.36, .34, .31), seat * drop1); a = max(seat * .9, lip * .4) * on * smoothstep(.1, .5, m2.r + .2); gloss = mix(.9, .5, seat); }
      diffuseColor.rgb *= c; diffuseColor.a = clamp(a, 0.0, 1.0);`],
    ROUGH, ['#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4((tn.x - .502) * 1.2, 0.0, (.502 - tn.y) * 1.2, 0.0)).xyz);'],
    SOIL_TINT,
  ],
});

/** 换上扫描材质的那些料子；没列的还用 walk-skin.ts 里的。city 是整座城：朱漆、彩画、琉璃、宫墙年年修，照旧用原来的；零件也没算过棱。 */
export function scanPaints(era: Era, scan: Scan, faces: Record<'red' | 'shop', Face & { made: THREE.Material }>, slab: { d: THREE.Texture; n: THREE.Texture }, city = false): Partial<Record<Paint, THREE.Material>> {
  const mat = (extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ roughness: .95, ...extra }); const two = { side: THREE.DoubleSide } as const; const { all } = scan;
  const wood = { han: 0x7c4a36, jin: 0x8d4331, tang: 0x8d4331, song: 0x74462f, ming: 0x96362a }[era]; const board = era === 'ming' ? 'vec3(.05, .13, .115)' : 'vec3(.20, .130, .085)';
  const wall = (face: Face & { made: THREE.Material }) => { const made = facade(mat({ map: face.map, emissiveMap: face.glow, emissive: 0xffffff, emissiveIntensity: 0 }), scan, face.relief, city); made.addEventListener('dispose', () => face.made.dispose()); return made; };
  const plain = city; const white = lay(mat(), 'white', scan, all.lime, { unit: 3, bump: 1.1, even: .55, twice: true, tint: 0xf6efe0, head: 'varying float vHome;', vertex: [HOME], pixel: 'varying float vHome; uniform sampler2D uClayD, uClayN;', more: { uClayD: { value: all.clay.d }, uClayN: { value: all.clay.n } }, extra: `${PLASTER(city)} if (layFlat && layN.y < 0.0) { float plank = fract(vWp.x / .32); c = ${board} * (.8 + .5 * m1.r) * mix(.35, 1.0, smoothstep(0.0, .07, plank) * smoothstep(1.0, .93, plank)); }` });
  return {
    earth: rammed(mat(), scan, city), white,
    brick: lay(mat(), 'brick', scan, all.brick, { unit: 1.6, bump: city ? .9 : 1.2, even: .5, deep: .018, plain, tint: city ? 0xefe9dd : 0xffffff, extra: city ? JOINT : '' }), tawny: lay(mat(), 'brick', scan, all.brick, { unit: 1.6, bump: city ? .9 : 1.2, tint: 0xf2d8b0, even: .5, deep: .018, plain, extra: city ? JOINT : '' }),
    lime: lay(mat(), 'lime', scan, all.lime, { unit: 3, bump: .7, tint: 0xfaf5ea, even: .35, dirt: .4, twice: true, curved: 'if (!layFlat) layAt.x = abs(layN.x) > abs(layN.z) ? vWp.z : vWp.x;' }),
    stone: lay(mat(), 'stone', scan, all.stone, { unit: 2.6, bump: 1.25, tint: era === 'ming' ? 0xfaf6ee : 0xf4ecdc, even: .5, dirt: .55, deep: .022, shine: .06, worn: .05, plain, more: { uSlabD: { value: slab.d }, uSlabN: { value: slab.n } } }), thatch: lay(mat(two), 'thatch', scan, all.thatch, { unit: 1.8, bump: 1.4, dirt: .25, even: .7, twice: true }),
    tile: tiled(mat(two), 'grey', scan, false),
    /* 屋脊：一层层叠起来的薄瓦，皮上有土和苔 */ ridge: lay(mat(), 'ridge', scan, all.clay, { unit: 1.1, bump: 1.3, dirt: 0, even: .6, twice: true, extra: `{ float r = fract(vWp.y / .075); float id = fract(sin(floor(vWp.y / .075) * 37.7 + floor((vWp.x + vWp.z) / .24) * 11.3) * 4375.5); c = vec3(.108, .114, .113) * (.35 + lum(c) * 2.7) * (.62 + .46 * smoothstep(0.0, .4, r)) * (.78 + .40 * id); c = mix(c, vec3(.115, .112, .062), smoothstep(.70, .95, m2.g * .7 + m2.a * .3) * .5); }` }),
    dark: grainy(mat(), 'dark', scan, city ? 0x8a6850 : 0x7a5f4a, { bump: 1.2, aged: .7, plain }), timber: grainy(mat(), 'timber', scan, 0xd8cdbf, { bump: 1.15, aged: .75, shine: .14, extra: city ? '' : BOAT, plain }), pot: ware(mat(), scan),
    shop: wall(faces.shop), ...(city ? {} : {
      wood: grainy(mat(), 'wood', scan, wood, { aged: .06, bump: .2, extra: LACQUER }), dou: grainy(mat(), 'dou', scan, era === 'ming' ? 0x3f7480 : wood, { bump: .22, aged: .06, extra: LACQUER }), gold: tiled(mat(two), 'gold', scan, true), red: wall(faces.red),
      redwall: lay(mat(), 'redwall', scan, all.lime, { unit: 3, bump: 1.1, tint: 0xa84a3b, even: .22, twice: true, extra: 'c = mix(c, textureLod(uSkinD, at, 9.0).rgb * uTint, .45);' }),
    }),
    hill: soil(mat(), 'hill', scan, '(1.0 - smoothstep(.62, .86, up.y)) * .9', city), ground: soil(mat(), 'ground', scan, city ? 'max(land.g, step(.5, max(abs((vWp.x - uLandBox.x) * uLandBox.z - .5), abs((vWp.z - uLandBox.y) * uLandBox.w - .5))) * .85)' : 'max(land.g, step(land.r + land.g + land.b, .002) * .85)', city), grass: soil(mat(), 'grass', scan, 'land.g', city),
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
  // 连在一起的是一块料，一块一个随机数，颜色深浅就按块来。
  const root = Int32Array.from({ length: position.count }, (_, i) => i); const find = (i: number) => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; }; const spots = new Map<string, number>();
  for (let i = 0; i < position.count; i += 1) { const key = `${Math.round(position.getX(i) * 500)},${Math.round(position.getY(i) * 500)},${Math.round(position.getZ(i) * 500)}`; const old = spots.get(key); if (old === undefined) spots.set(key, i); else root[find(i)] = find(old); }
  for (let i = 0; i < index.count; i += 3) { const p = find(index.getX(i)); root[find(index.getX(i + 1))] = p; root[find(index.getX(i + 2))] = find(p); }
  const lot = Float32Array.from({ length: position.count }, (_, i) => { const n = Math.sin(find(i) * 12.9898) * 43758.5453; return n - Math.floor(n); });
  const made = new THREE.BufferGeometry(); Object.entries(shape.attributes).forEach(([key, value]) => made.setAttribute(key, value)); made.setIndex(index); made.setAttribute('edge', new THREE.BufferAttribute(edge, 4)); made.setAttribute('lot', new THREE.BufferAttribute(lot, 1)); return made;
}
