/** 地标自带的料子：清代北京那几座大殿用的褪色红墙、铺地砖、汉白玉、和玺彩画、菱花隔扇、各色琉璃、贴金。
 *  贴图由 scripts/walk/beijing_textures.py 做，放在 public/walk/beijing/；零件里料子名以 q- 开头的就到这里来取（见 walk-marks.ts）。
 *  没有显卡加速时（老料子那一套）只给一个颜色。贴图没下载到以前先用平均色顶着。 */
import * as THREE from 'three';
import { coat } from './walk-skin';
import { stonePaint, type StoneKind } from './walk-stone';

const FLAT: Record<string, number> = { 'q-wall': 0x8a3324, 'q-pave': 0x75726a, 'q-marble': 0xcfcbbf, 'q-paint': 0x3f6a72, 'q-door': 0x84301f, 'q-lattice': 0xa8957a, 'q-fence': 0x84713f, 'q-glaze': 0xffffff, 'q-lacquer': 0x8c2a1c, 'q-gilt': 0xd2a044, 'q-bronze': 0x5a4a32, 'q-taihu': 0x7c7f7d, 'q-qing': 0x666a6a };
const files = new Map<string, { value: THREE.Texture }>(); const made = new Map<string, THREE.MeshStandardMaterial>();
const plain = (rgb: [number, number, number], colour: boolean) => { const one = new THREE.DataTexture(new Uint8Array([...rgb, 255]), 1, 1); if (colour) one.colorSpace = THREE.SRGBColorSpace; one.needsUpdate = true; return one; };
/** 一张贴图：先放一个平均色，下载完换上。 */
function sheet(name: string, colour: boolean, rgb: [number, number, number]) {
  if (!files.has(name)) {
    const slot = { value: plain(rgb, colour) as THREE.Texture }; files.set(name, slot);
    void new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/${name.includes('.') ? name : `beijing/${name}.webp`}`).then((texture) => { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = 8; if (colour) texture.colorSpace = THREE.SRGBColorSpace; slot.value.dispose(); slot.value = texture; }).catch(() => { files.delete(name); });
  }
  return files.get(name)!;
}
const mid = (hex: number): [number, number, number] => [hex >> 16, (hex >> 8) & 255, hex & 255];

/** 按朝向铺：竖面顺着墙、平面按东西南北，一块砖永远是一块砖那么大。qS：一张几米的倒数、凹凸、墙根多脏、大块深浅。 */
const LAY = `uniform sampler2D qD, qN; uniform vec4 qS; uniform vec3 qT; vec3 qn, qt, qb; vec2 qp; bool qf; vec3 qk;
  void qOut() { qn = normalize(vWn) * (gl_FrontFacing ? 1.0 : -1.0); qf = abs(qn.y) > .72; if (qf) { qp = vec2(vWp.x, -vWp.z); qt = vec3(1.0, 0.0, 0.0); qb = vec3(0.0, 0.0, -1.0); } else { qt = normalize(vec3(qn.z, 0.0, -qn.x)); qb = cross(qn, qt); qp = vec2(dot(vWp.xz, qt.xz), vWp.y / max(.35, qb.y)); } }`;
const laid = (name: string, file: string, { unit, bump = 1, dirt = .5, even = .4, tint = 0xffffff, rough = '1.0', extra = '' }: { unit: number; bump?: number; dirt?: number; even?: number; tint?: number; rough?: string; extra?: string }, more: THREE.MeshStandardMaterialParameters = {}) => coat(new THREE.MeshStandardMaterial({ roughness: 1, ...more }), name, {
  pixel: LAY, uniforms: { qD: sheet(`${file}_d`, true, mid(FLAT[name] ?? 0x808080)), qN: sheet(`${file}_n`, false, [128, 128, 200]), qS: { value: new THREE.Vector4(1 / unit, bump, dirt, even) }, qT: { value: new THREE.Color(tint) } },
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      qOut(); vec2 at = qp * qS.x; qk = texture2D(qN, at).rgb; vec3 c = texture2D(qD, at).rgb; float big = texture2D(qD, at * .113 + .31).g, wide = texture2D(qD, at.yx * .029 + .57).g, own = max(texture2D(qD, at, 7.0).g, .02);
      c *= mix(1.0, .55 + (big + wide) * .225 / own, qS.w); c *= qT; ${extra}
      { vec3 side = landAt(vWp.xz + qn.xz * 1.1); c *= 1.0 - .42 * fake * side.r * exp(-max(vWp.y, 0.0) * .42); }
      if (!qf) { float damp = smoothstep(1.3, 0.0, vWp.y - big * .8) * step(-.3, vWp.y); c = mix(c, c * vec3(.66, .60, .52), damp * qS.z); } diffuseColor.rgb *= c;`],
    ['#include <roughnessmap_fragment>', `float roughnessFactor = clamp(qk.b * ${rough}, .12, 1.0);`],
    ['#include <normal_fragment_maps>', '{ vec2 k = (qk.xy * 2.0 - 1.0) * qS.y; normal = normalize((viewMatrix * vec4(qn + qt * k.x + qb * k.y, 0.0)).xyz); }'],
  ],
});
/** 按贴图坐标画的：彩画、门窗。蓝格是哪里贴金：金的地方发亮。 */
const drawn = (name: string, file: string, bump: number) => coat(new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }), name, {
  head: 'varying vec2 qUv;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nqUv = uv;']], pixel: 'varying vec2 qUv; uniform sampler2D qD, qN; vec3 qk;', uniforms: { qD: sheet(`${file}_d`, true, mid(FLAT[name])), qN: sheet(`${file}_n`, false, [128, 128, 60]) },
  paint: [
    ['#include <color_fragment>', '#include <color_fragment>\nqk = texture2D(qN, qUv).rgb; { float old = texture2D(qN, vWp.xz * .13 + vWp.y * .21).b; diffuseColor.rgb *= texture2D(qD, qUv).rgb * (.94 + .08 * old); }'],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.82, .38, qk.b);'], ['#include <metalnessmap_fragment>', 'float metalnessFactor = qk.b * .55;'],
    ['#include <normal_fragment_maps>', `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 du = dFdx(qUv), dv = dFdy(qUv); vec3 r1 = cross(py, normal), r2 = cross(normal, px); vec3 T = r1 * du.x + r2 * dv.x, B = r1 * du.y + r2 * dv.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); normal = normalize(normal + (T * (qk.x - .5) + B * (qk.y - .5)) * k * ${bump.toFixed(1)}); }`],
  ],
});
/** 镂空的贴图（竹篱）：有竹子的地方才画。图没到以前什么也不画。 */
const cutout = (file: string) => { const map = new THREE.Texture(); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; void new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/beijing/${file}.webp`).then((texture) => { map.image = texture.image; map.needsUpdate = true; }).catch(() => {}); return new THREE.MeshStandardMaterial({ map, roughness: .9, side: THREE.DoubleSide, alphaTest: .3 }); };
/** 各色琉璃瓦：颜色写在零件的顶点上。贴图坐标 1 是 2.4 米；一片瓦长约 32 厘米，釉面深浅不匀，接缝处发暗、落灰。 */
const glaze = () => coat(new THREE.MeshStandardMaterial({ roughness: .34, side: THREE.DoubleSide }), 'q-glaze', {
  head: 'varying vec2 qUv;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nqUv = uv;']], uniforms: { qD: sheet('marble_d', true, [200, 198, 188]) },
  pixel: 'varying vec2 qUv; uniform sampler2D qD; float qh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float qGrime;',
  paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      { vec2 at = vec2(qUv.x / .125, qUv.y / .133); vec2 id = floor(at); float clear = smoothstep(.55, .15, max(fwidth(at.x), fwidth(at.y))); float luck = qh(id); float cut = smoothstep(.0, .10, fract(at.y)) * smoothstep(1.0, .94, fract(at.y)); float dust = texture2D(qD, vWp.xz * .11 + vWp.y * .07).g; qGrime = (1.0 - cut) * clear;
        vec3 c = mix(vec3(1.0), vec3(.80 + .42 * luck), clear); c *= mix(.90, .55 + .5 * cut, clear); diffuseColor.rgb *= c; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.22, .20, .165), smoothstep(.62, .30, dust) * .45 + qGrime * .12); }`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = roughness + .4 * qGrime;'],
  ],
});
/** 砖地：砖缝里长草，常走的当中一路磨亮，低洼处积过雨水、留一圈圈水渍。砖缝的位置和贴图对齐（一块 48×24 厘米，错缝）。 */
const PAVE = `{ vec2 b = vec2(qp.x / .48, qp.y / .24); float row = floor(b.y); b.x -= .5 * step(mod(row, 2.0), .5); vec2 f = abs(fract(b) - .5); float gap = min((.5 - f.x) * .48, (.5 - f.y) * .24);
        float walked = exp(-pow((vWp.x - 494.7) / 6.5, 2.0)), fine = texture2D(qD, qp * 1.9).g / own; float luck = texture2D(qD, qp * .021 + .13).g / own, low = texture2D(qD, qp.yx * .043 + .71).g / own;
        float worn = clamp(walked * .8 + smoothstep(1.0, 1.25, luck) * .4, 0.0, 1.0); c = mix(c * vec3(.86, .86, .84), c * vec3(1.13, 1.11, 1.06), worn); qk.b *= mix(1.0, .74, worn);
        float pool = smoothstep(.98, .86, low + fine * .03 - .03), rim = pool * (1.0 - pool) * 4.0; c *= 1.0 - .20 * pool; c = mix(c, c * vec3(1.10, 1.08, 1.0), rim * .5); qk.b *= 1.0 - .22 * pool;
        float sprout = smoothstep(.96, 1.12, texture2D(qD, qp * .057 + .37).g / own + (fine - 1.0) * .25) * (1.0 - walked * .92), far = clamp(1.0 - fwidth(qp.x) * 9.0, 0.0, 1.0); float grass = smoothstep(.018 + .030 * sprout * fine, .004, gap) * sprout; c = mix(c, vec3(.105, .135, .045) * (.6 + .5 * fine), clamp(grass * mix(.35, .92, far), 0.0, 1.0)); qk.b = mix(qk.b, 1.0, grass); }`;
/** 宫墙：雨水顺墙往下冲的道子，补刷过的深浅（一片一片、边上不齐），墙根返潮、泛白碱。 */
const WALL = `if (!qf) { float run = texture2D(qD, vec2(qp.x * .55, qp.y * .022)).r / max(texture2D(qD, at, 7.0).r, .02), thin = texture2D(qD, vec2(qp.x * 2.1 + .3, qp.y * .05)).r / max(texture2D(qD, at, 7.0).r, .02);
        float wash = clamp((run - 1.0) * 2.6 + (thin - 1.0) * 1.5, -1.0, 1.0); c = mix(c, c * vec3(1.16, 1.24, 1.26), max(wash, 0.0) * .28); c *= 1.0 - .13 * max(-wash, 0.0);
        vec2 cell = vec2(qp.x / 5.3 + sin(qp.y * .9) * .05, qp.y / 2.6 + sin(qp.x * .7) * .07); float coatAt = fract(sin(dot(floor(cell), vec2(12.99, 78.23))) * 43758.5); vec2 e = min(fract(cell), 1.0 - fract(cell)); float inCoat = smoothstep(.0, .12, min(e.x, e.y) + (big / own - 1.0) * .25); c *= mix(1.0, .95 + .09 * coatAt, inCoat * .8);
        float foot = vWp.y - (big / own - .8) * 2.2; float wet = smoothstep(1.25, .1, foot) * step(-.3, vWp.y), salt = smoothstep(.45, .0, abs(foot - .95)) * step(0.0, vWp.y) * smoothstep(.95, 1.2, thin); c = mix(c, c * vec3(.70, .66, .62), wet * .75); c = mix(c, vec3(.52, .42, .36), salt * .16); c = mix(c, vec3(dot(c, vec3(.45, .40, .15))) * vec3(1.42, .74, .60), .30); /* 压掉一点艳红 */ }`;
/** 白石：朝天的面落灰发黑，凹处和栏杆底下有雨水冲下来的黑道子，零星长苔。 */
const STONE = `{ float spot = texture2D(qD, at * .41 + .19).g / own; float top = smoothstep(.55, .9, qn.y); c *= 1.0 - .24 * top * smoothstep(.9, 1.12, spot); if (!qf) { float run = texture2D(qD, vec2(qp.x * .9, qp.y * .06)).g / own; c = mix(c, c * vec3(.60, .60, .57), smoothstep(1.0, .90, run) * .6); } c = mix(c, c * vec3(.80, .86, .66), smoothstep(1.05, 1.16, spot) * .35); }`;
/** 太湖石、青石：贴图在 public/walk/stone/。 */
const rock = (kind: StoneKind) => stonePaint(kind, { d: sheet(`stone/${kind}_d.webp`, true, mid(FLAT[`q-${kind}`])), n: sheet(`stone/${kind}_n.webp`, false, [128, 128, 200]), slabD: sheet('slab_d.webp', true, [140, 139, 130]), slabN: sheet('slab_n.jpg', false, [128, 128, 200]) });
const MAKE: Record<string, () => THREE.MeshStandardMaterial> = {
  'q-taihu': () => rock('taihu'), 'q-qing': () => rock('qing'),
  'q-wall': () => laid('q-wall', 'wall', { unit: 3.1, bump: .9, dirt: .35, even: .12, extra: WALL }),
  'q-pave': () => laid('q-pave', 'pave', { unit: 3.84, bump: 1.1, dirt: 0, even: .6, extra: PAVE }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  'q-marble': () => laid('q-marble', 'marble', { unit: 3.4, bump: .9, dirt: .6, even: .5, rough: '1.05', extra: STONE }),
  'q-lacquer': () => laid('q-lacquer', 'wall', { unit: 2.2, bump: .3, dirt: .4, even: .3, rough: '.52', tint: 0xf2e0da }),
  'q-paint': () => drawn('q-paint', 'paint', 1.6), 'q-door': () => drawn('q-door', 'door', 2.2), /* 圆明园里糊纸的木格窗，scripts/walk/ymy_lattice.py */ 'q-lattice': () => drawn('q-lattice', 'lattice', 1.6), 'q-glaze': glaze, /* 远处的竹篱，scripts/walk/ymy_fence.py */ 'q-fence': () => coat(cutout('fence_d'), 'q-fence'),
  'q-gilt': () => coat(new THREE.MeshStandardMaterial({ color: 0xe0a93f, metalness: .72, roughness: .33 }), 'q-gilt'),
  'q-bronze': () => coat(new THREE.MeshStandardMaterial({ color: 0x6b5636, metalness: .55, roughness: .5 }), 'q-bronze'),
};
/** 写好的字帖，最多留两张：圆明园四十景的匾分在两张上，同时要用；再多就收掉最早的那张。 */
const boards = new Map<string, THREE.MeshStandardMaterial>();
/** 清朝的匾写繁体。 */
const OLD: Record<string, string> = { 长: '長', 怀: '懷', 经: '經', 轩: '軒', 蕴: '蘊', 斋: '齋', 开: '開', 园: '園', 珑: '瓏', 馆: '館', 谊: '誼', 门: '門', 万: '萬', 宫: '宮', 阁: '閣', 寿: '壽', 阳: '陽', 桥: '橋', 义: '義', 云: '雲', 贤: '賢', 泽: '澤', 学: '學', 节: '節', 观: '觀', 钟: '鐘', 楼: '樓', 轮: '輪', 绸: '綢', 缎: '緞', 匹: '疋', 参: '參', 药: '藥', 兑: '兌', 换: '換', 银: '銀', 钱: '錢' };
/** 石头上刻的字：灰石底、蓝字。 */
const CARVED = new Set(['大清门', '斷橋殘雪']);
/** 铺子的招牌：黑漆金字。 */
const SHOP = new Set(['绸缎布匹', '参茸药材', '香茶', '老酒', '京靴', '官帽', '兑换银钱', '南酒海味']);
const inOld = (name: string) => [...name].map((letter) => OLD[letter] ?? letter);
/** 匾额：蓝地金字，网页里现写。每条四个字以内，占四格；一行四条，上面十行是汉字，下面两行是满文（事先排好的图），和 marks_qing_lib.py 的 plaque 对着。
 *  大清门是石匾嵌青金石的字，断桥残雪是石牌坊，另用一种颜色。 */
export function nameSheet(names: string[], rich: boolean): THREE.MeshStandardMaterial {
  const key = `${names.join()}${rich}`; const ready = boards.get(key); if (ready) { boards.delete(key); boards.set(key, ready); return ready; } if (boards.size > 1) { const [[first, old]] = boards; old.map?.dispose(); old.dispose(); boards.delete(first); }
  const [w, h] = [128, 128]; const sheet = document.createElement('canvas'); [sheet.width, sheet.height] = [w * 16, h * 12]; const pen = sheet.getContext('2d')!; const face = (typeof getComputedStyle === 'function' && getComputedStyle(document.documentElement).getPropertyValue('--font-kai')) || 'KaiTi, serif';
  pen.fillStyle = '#173a6b'; pen.fillRect(0, 0, sheet.width, sheet.height); pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = `${w * .86}px ${face}`; pen.lineWidth = 4;
  names.forEach((name, i) => { const [x, y] = [(i % 4) * 4 * w, Math.floor(i / 4) * h]; const stone = CARVED.has(name); if (stone || SHOP.has(name)) { pen.fillStyle = stone ? '#b8b2a3' : '#1d1613'; pen.fillRect(x, y, w * 4, h); } pen.fillStyle = pen.strokeStyle = stone ? '#1d3c78' : '#e8b84e'; inOld(name).forEach((letter, k) => { const at = [x + (k + .5) * w, y + .52 * h] as const; pen.fillText(letter, ...at); pen.strokeText(letter, ...at); }); });
  const map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const plain = new THREE.MeshStandardMaterial({ map, roughness: .5, metalness: .15 }); const paint = rich ? coat(plain, 'q-name') : plain; boards.set(key, paint);
  if (typeof Image === 'function') { const manchu = new Image(); manchu.onload = () => { pen.drawImage(manchu, 0, h * 10); map.needsUpdate = true; }; manchu.src = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/beijing/manchu.webp`; }
  return paint;
}
/** 地标自己带的料子都有哪些。 */
export const OWN = Object.keys(FLAT).filter((name) => name in MAKE);
export const isOwn = (paint: string) => paint in FLAT;
/** rich：是不是用细料子那一套。 */
export function ownPaint(paint: string, rich: boolean): THREE.MeshStandardMaterial {
  const key = `${paint}${rich ? '' : '-flat'}`; if (!made.has(key)) made.set(key, rich ? MAKE[paint]() : paint === 'q-fence' ? cutout('fence_d') : new THREE.MeshStandardMaterial({ color: FLAT[paint], roughness: .9, side: THREE.DoubleSide })); return made.get(key)!;
}
/** 收走显卡里的，图片留着，下次进城不用再下载。 */
export const restOwn = () => { files.forEach((slot) => slot.value.dispose()); made.forEach((one) => one.dispose()); };
