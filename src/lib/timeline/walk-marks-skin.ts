/** 地标自带的料子：清代北京那几座大殿用的褪色红墙、铺地砖、汉白玉、和玺彩画、菱花隔扇、各色琉璃、贴金。
 *  贴图由 scripts/walk/beijing_textures.py 做，放在 public/walk/beijing/；零件里料子名以 q- 开头的就到这里来取（见 walk-marks.ts）。
 *  没有显卡加速时（老料子那一套）只给一个颜色。贴图没下载到以前先用平均色顶着。 */
import * as THREE from 'three';
import { coat } from './walk-skin';

const FLAT: Record<string, number> = { 'q-wall': 0x8a3324, 'q-pave': 0x75726a, 'q-marble': 0xcfcbbf, 'q-paint': 0x3f6a72, 'q-door': 0x84301f, 'q-glaze': 0xffffff, 'q-lacquer': 0x8c2a1c, 'q-gilt': 0xd2a044, 'q-bronze': 0x5a4a32 };
const files = new Map<string, { value: THREE.Texture }>(); const made = new Map<string, THREE.MeshStandardMaterial>();
const plain = (rgb: [number, number, number], colour: boolean) => { const one = new THREE.DataTexture(new Uint8Array([...rgb, 255]), 1, 1); if (colour) one.colorSpace = THREE.SRGBColorSpace; one.needsUpdate = true; return one; };
/** 一张贴图：先放一个平均色，下载完换上。 */
function sheet(name: string, colour: boolean, rgb: [number, number, number]) {
  if (!files.has(name)) {
    const slot = { value: plain(rgb, colour) as THREE.Texture }; files.set(name, slot);
    void new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/beijing/${name}.webp`).then((texture) => { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = 8; if (colour) texture.colorSpace = THREE.SRGBColorSpace; slot.value.dispose(); slot.value = texture; }).catch(() => { files.delete(name); });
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
      { vec3 side = landAt(vWp.xz + qn.xz * 1.1); c *= 1.0 - .42 * side.r * exp(-max(vWp.y, 0.0) * .42); }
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
const MAKE: Record<string, () => THREE.MeshStandardMaterial> = {
  'q-wall': () => laid('q-wall', 'wall', { unit: 4.6, bump: .9, dirt: .75, even: .55 }),
  'q-pave': () => laid('q-pave', 'pave', { unit: 3.84, bump: 1.1, dirt: 0, even: .75, extra: '{ float worn = smoothstep(.30, .62, big + wide * .4); c = mix(c * vec3(.90, .89, .86), c * vec3(1.16, 1.14, 1.09), worn); }' }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  'q-marble': () => laid('q-marble', 'marble', { unit: 3.4, bump: .7, dirt: .6, even: .5, rough: '1.05' }),
  'q-lacquer': () => laid('q-lacquer', 'wall', { unit: 2.2, bump: .3, dirt: .4, even: .3, rough: '.52', tint: 0xf2e0da }),
  'q-paint': () => drawn('q-paint', 'paint', 1.6), 'q-door': () => drawn('q-door', 'door', 2.2), 'q-glaze': glaze,
  'q-gilt': () => coat(new THREE.MeshStandardMaterial({ color: 0xe0a93f, metalness: .72, roughness: .33 }), 'q-gilt'),
  'q-bronze': () => coat(new THREE.MeshStandardMaterial({ color: 0x6b5636, metalness: .55, roughness: .5 }), 'q-bronze'),
};
let board: { key: string; paint: THREE.MeshStandardMaterial } | null = null;
/** 匾额：蓝地金字，网页里现写。每条四个字以内，占四格；一行四条，一共八行，和 marks_qing_lib.py 的 plaque 对着。 */
export function nameSheet(names: string[], rich: boolean): THREE.MeshStandardMaterial {
  const key = `${names.join()}${rich}`; if (board?.key === key) return board.paint; board?.paint.map?.dispose(); board?.paint.dispose();
  const [w, h] = [128, 128]; const sheet = document.createElement('canvas'); [sheet.width, sheet.height] = [w * 16, h * 8]; const pen = sheet.getContext('2d')!; const face = (typeof getComputedStyle === 'function' && getComputedStyle(document.documentElement).getPropertyValue('--font-kai')) || 'KaiTi, serif';
  pen.fillStyle = '#173a6b'; pen.fillRect(0, 0, sheet.width, sheet.height); pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = `${w * .86}px ${face}`; pen.fillStyle = pen.strokeStyle = '#e8b84e'; pen.lineWidth = 4;
  names.forEach((name, i) => [...name].forEach((letter, k) => { const at = [((i % 4) * 4 + k + .5) * w, (Math.floor(i / 4) + .52) * h] as const; pen.fillText(letter, ...at); pen.strokeText(letter, ...at); }));
  const map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const paint = new THREE.MeshStandardMaterial({ map, roughness: .5, metalness: .15 }); board = { key, paint: rich ? coat(paint, 'q-name') : paint }; return board.paint;
}
export const isOwn = (paint: string) => paint in FLAT;
/** rich：是不是用细料子那一套。 */
export function ownPaint(paint: string, rich: boolean): THREE.MeshStandardMaterial {
  const key = `${paint}${rich ? '' : '-flat'}`; if (!made.has(key)) made.set(key, rich ? MAKE[paint]() : new THREE.MeshStandardMaterial({ color: FLAT[paint], roughness: .9, side: THREE.DoubleSide })); return made.get(key)!;
}
/** 收走显卡里的，图片留着，下次进城不用再下载。 */
export const restOwn = () => { files.forEach((slot) => slot.value.dispose()); made.forEach((one) => one.dispose()); };
