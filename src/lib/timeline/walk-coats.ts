/** 房屋上另加的几种料子：城门楼的绿琉璃剪边、明代额枋的彩画、斗拱里间着刷的绿、店门口写字的幌子。
 *  原来那套料子在 walk-skin.ts；这里的名字不在 Paint 那张表里，用下面的常量去取。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Era, Paint } from './walk-parts';
import { coat } from './walk-skin';

/** 灰瓦屋面、绿琉璃剪边：当瓦的料子用时，坡面照旧是灰筒瓦，檐口两垄和屋脊、脊兽是绿琉璃。
 *  北京城门楼现存的样子就是这样，正阳门、德胜门箭楼可以对照；宫里和坛庙才用黄琉璃。 */
export const JADE = 'jade' as Paint;
/** 额枋彩画，一间一幅，贴图坐标横竖都是 0 到 1。 */
export const FRESCO = 'fresco' as Paint;
/** 明代斗拱青绿相间，这是绿的那一半。 */
export const VERDANT = 'verdant' as Paint;
/** 幌子上的字，一格一个。 */
export const BANNER = 'banner' as Paint;

/** 旋子彩画：两头箍头，找头是一整两破的旋花，中间枋心留素地，只勾金线。上一条是大额枋，下一条是小额枋，青绿对调。
 *  大样照北京智化寺、故宫南薰殿这类明代彩画的格局，花瓣是示意。 */
function fresco() {
  const [W, H] = [1024, 256]; const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const pen = canvas.getContext('2d')!;
  const [blue, green, gold, pale, ink] = ['#1f4b74', '#2c6e54', '#d0a24a', '#c9d9d2', '#10202b'];
  const band = (y: number, h: number, one: string, two: string) => {
    const mid = y + h / 2; pen.fillStyle = one; pen.fillRect(0, y, W, h);
    const rosette = (x: number, r: number, from: number, to: number) => {
      pen.save(); pen.beginPath(); pen.rect(x + from * r, y, (to - from) * r, h); pen.clip();
      for (const [k, n, color] of [[1, 12, one], [.68, 9, two]] as const) for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2; const [cx, cy, s] = [x + Math.cos(a) * r * k * .72, mid + Math.sin(a) * r * k * .72, r * k * .3]; pen.beginPath(); pen.arc(cx, cy, s, 0, 7); pen.fillStyle = pale; pen.fill(); pen.beginPath(); pen.arc(cx, cy, s * .74, 0, 7); pen.fillStyle = color; pen.fill(); }
      pen.beginPath(); pen.arc(x, mid, r * .24, 0, 7); pen.fillStyle = gold; pen.fill(); pen.beginPath(); pen.arc(x, mid, r * .12, 0, 7); pen.fillStyle = '#7d2b20'; pen.fill(); pen.restore();
    };
    for (const s of [0, 1]) {
      const at = (x: number) => (s ? W - x : x); const bar = (x: number, w: number, color: string) => { pen.fillStyle = color; pen.fillRect(s ? W - x - w : x, y, w, h); };
      bar(0, 40, two); bar(40, 5, pale); bar(45, 3, gold); bar(48, 34, one); bar(82, 3, gold); bar(85, 5, pale); // 箍头
      { const [a, b] = [90, 330]; pen.fillStyle = two; pen.fillRect(s ? W - b : a, y, b - a, h); }
      const r = h * .5; rosette(at(90 + r * 1.05), r * .98, -1.05, 1.05); rosette(at(90 + r * 3), r * .98, s ? 0 : -1.05, s ? 1.05 : 0); // 一整，再半朵
      // 枋心的尖头
      const [x0, x1] = [300, 352]; pen.beginPath(); pen.moveTo(at(x1), y); pen.quadraticCurveTo(at(x0 + 18), y + h * .2, at(x0), mid); pen.quadraticCurveTo(at(x0 + 18), y + h * .8, at(x1), y + h); pen.lineTo(at(W / 2), y + h); pen.lineTo(at(W / 2), y); pen.closePath(); pen.fillStyle = pale; pen.fill();
      pen.save(); pen.translate(at(0), 0); pen.scale(s ? -1 : 1, 1); pen.beginPath(); pen.moveTo(x1 + 10, y + 6); pen.quadraticCurveTo(x0 + 30, y + h * .24, x0 + 12, mid); pen.quadraticCurveTo(x0 + 30, y + h * .76, x1 + 10, y + h - 6); pen.lineTo(W / 2 + 1, y + h - 6); pen.lineTo(W / 2 + 1, y + 6); pen.closePath(); pen.fillStyle = one; pen.fill();
      pen.strokeStyle = gold; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(W / 2 + 1, y + 12); pen.lineTo(x1 + 14, y + 12); pen.quadraticCurveTo(x0 + 42, y + h * .28, x0 + 26, mid); pen.quadraticCurveTo(x0 + 42, y + h * .72, x1 + 14, y + h - 12); pen.lineTo(W / 2 + 1, y + h - 12); pen.stroke(); pen.restore();
    }
    pen.fillStyle = ink; pen.fillRect(0, y, W, 2); pen.fillStyle = gold; pen.fillRect(0, y + 2, W, 4); pen.fillRect(0, y + h - 6, W, 4);
  };
  band(0, 128, blue, green); pen.fillStyle = '#7d2b20'; pen.fillRect(0, 128, W, 32); for (let x = 16; x < W; x += 48) { pen.fillStyle = gold; pen.beginPath(); pen.ellipse(x + 8, 144, 13, 6, 0, 0, 7); pen.fill(); pen.fillStyle = green; pen.beginPath(); pen.ellipse(x + 8, 144, 7, 3, 0, 0, 7); pen.fill(); }
  band(160, 96, green, blue);
  // 年头久了：褪一点、蒙一层灰
  const seed = (i: number) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); }; for (let i = 0; i < 2600; i += 1) { pen.fillStyle = i % 3 ? 'rgba(120,112,96,.10)' : 'rgba(20,18,14,.12)'; pen.fillRect(seed(i) * W, seed(i + .5) * H, 2 + seed(i + .7) * 12, 1 + seed(i + .9) * 3); }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return map;
}

/** 幌子上写的行当，一律繁体。拿不准写法的行当不写字，只用花布。 */
export const TRADES = ['酒', '茶', '藥', '米', '油', '布'];
function banner() {
  const [S, H] = [128, 256]; const canvas = document.createElement('canvas'); canvas.width = S * TRADES.length; canvas.height = H; const pen = canvas.getContext('2d')!; pen.fillStyle = '#fff'; pen.fillRect(0, 0, canvas.width, H);
  const face = getComputedStyle(document.documentElement).getPropertyValue('--font-kai') || 'KaiTi, serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = `96px ${face}`; pen.lineWidth = 3;
  TRADES.forEach((word, i) => { const x = i * S; pen.fillStyle = '#d9d2c0'; pen.fillRect(x + 14, 64, S - 28, 128); pen.fillStyle = pen.strokeStyle = '#1c1511'; pen.fillText(word, x + S / 2, 131); pen.strokeText(word, x + S / 2, 131); });
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map;
}

/** 铜缸、铁缸：宫院里盛水防火的大缸。 */
export const BRONZE = 'bronze' as Paint;
/** 大缸，高 1.1 米：鼓肚、厚沿，两边兽面衔环（示意）。 */
export const cauldron = () => { const pot = new THREE.LatheGeometry([[0, 0], [.42, 0], [.52, .06], [.68, .34], [.74, .62], [.71, .86], [.64, .97], [.70, 1.02], [.70, 1.09], [.60, 1.09], [.58, .96], [.60, .5], [0, .42]].map(([x, y]) => new THREE.Vector2(x, y)), 24); const bits: THREE.BufferGeometry[] = [pot.toNonIndexed()]; for (const s of [1, -1]) { bits.push(new THREE.SphereGeometry(.1, 10, 8).scale(.8, 1, .9).translate(s * .73, .74, 0).toNonIndexed(), new THREE.TorusGeometry(.12, .02, 6, 16).rotateY(Math.PI / 2).translate(s * .80, .62, 0).toNonIndexed()); } return mergeGeometries(bits)!; };
/** 一座城的料子之外再加这几样。rich 是新质感；老料子就用不带花样的颜色顶上。 */
export function moreCoats(era: Era, paints: Record<Paint, THREE.Material>, rich: boolean) {
  const mat = (extra: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: .9, ...extra }); const make = (name: string, material: THREE.MeshStandardMaterial, how: Parameters<typeof coat>[2] = {}) => (rich ? coat(material, name, how) : material);
  const drawn = (material: THREE.MeshStandardMaterial) => { material.addEventListener('dispose', () => material.map?.dispose()); return material; }; const can = typeof document !== 'undefined' && typeof getComputedStyle === 'function';
  // 剪边贴在灰瓦外面一点点，远处要压得住，不然会闪。
  paints[JADE] = make('jade', mat({ color: 0x2c6148, roughness: .34, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { paint: [['#include <color_fragment>', '#include <color_fragment>\n{ float old = fract(sin(floor(vWp.y / .09) * 37.7 + floor((vWp.x + vWp.z) / .3) * 11.3) * 4375.5); diffuseColor.rgb *= .74 + .42 * old; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .10, .06), .16 * old); }']] });
  paints[BRONZE] = make('bronze', mat({ color: 0x6b5836, roughness: .42, metalness: .62 }), { paint: [['#include <color_fragment>', '#include <color_fragment>\n{ float n = fract(sin(dot(floor(vWp * 9.0), vec3(12.9, 78.2, 37.7))) * 43758.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .15, .11), .25 * n) * (.82 + .2 * n); }']] });
  if (era === 'ming') {
    paints[FRESCO] = drawn(make('fresco', mat({ map: can ? fresco() : null, color: can ? 0xd6d0c4 : 0x3f7480, roughness: .82 })));
    paints[VERDANT] = make('verdant', mat({ color: 0x2f6a50, roughness: .85 }), { paint: [['#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .78 + .3 * fract(sin(dot(floor(vWp.xz * 1.8), vec2(12.9, 78.2))) * 43758.5);']] });
  }
  if (era === 'song' || era === 'ming') paints[BANNER] = drawn(make('banner', mat({ map: can ? banner() : null, side: THREE.DoubleSide, roughness: .95 }), rich ? { vertex: [['#include <begin_vertex>', `#include <begin_vertex>
      float loose = clamp((.5 - position.y), 0.0, 1.0); vec3 pin = instanceMatrix[3].xyz; transformed.z += (sin(uTime * 2.1 + position.y * 5.0 + position.x * 3.0 + pin.x) * .13 + sin(uTime * 3.4 + position.x * 5.0 + pin.z) * .06) * loose; transformed.x += sin(uTime * 1.6 + position.y * 3.0 + pin.z) * .05 * loose;`]] } : {}));
  const { wares: shown, title } = signCoats(era); const goods = drawn(make('wares', mat({ map: shown, color: can ? 0xffffff : 0x4d3825, emissiveMap: shown, emissive: 0xffb060, emissiveIntensity: 0, roughness: .92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
  // 夜里铺子亮不亮跟着铺面走，city-walk 只管铺面那一份。
  Object.defineProperty(goods, 'emissiveIntensity', { get: () => (paints.shop as THREE.MeshStandardMaterial).emissiveIntensity * 1.3, set: () => {} }); paints[WARES] = goods;
  if (era === 'ming') paints[TITLE] = drawn(make('title', mat({ map: title, color: can ? 0xffffff : 0xa9a69b })));
  return paints;
}

/** 铺子里头远看的样子：布匹、坛罐、药柜、熟食，四种。走近了换成真的货架，这张只管远处。 */
export const WARES = 'wares' as Paint;
export const WARE = { cloth: 0, jars: 1, herbs: 2, food: 3 } as const;
/** 哪种铺子挂哪个字：字在 TRADES 里排第几。 */
export const WORDS: Record<number, number[]> = { 0: [5], 1: [0, 3, 4], 2: [2], 3: [1] };
/** 一个幌子、一间铺面用的平面，贴图只取第 i 格。 */
export const cellPlane = (i: number, n: number) => { const plane = new THREE.PlaneGeometry(1, 1); const uv = plane.attributes.uv; for (let k = 0; k < uv.count; k += 1) uv.setX(k, (i + .02 + uv.getX(k) * .96) / n); return plane; };
/** 三间敞铺，墙面往外让一点点，免得和墙打架。x、z 照房子的单位长宽，y 是墙高的几成。 */
export const warePlanes = (kind: number, eave: number) => { const spots: number[] = []; const uvs: number[] = []; const index: number[] = []; for (let i = 0; i < 3; i += 1) { const [l, r, b, t] = [-.5 + (i + 18 / 256) / 3, -.5 + (i + 238 / 256) / 3, (14 / 256) * eave, (208 / 256) * eave]; spots.push(l, b, .5025, r, b, .5025, r, t, .5025, l, t, .5025); const [u0, u1] = [(kind + .015) / 4, (kind + .985) / 4]; uvs.push(...(i % 2 ? [u1, 0, u0, 0, u0, 1, u1, 1] : [u0, 0, u1, 0, u1, 1, u0, 1])); index.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4)); }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); shape.setAttribute('normal', new THREE.Float32BufferAttribute(spots.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); shape.setIndex(index); return shape; };

function wares() {
  const S = 256; const canvas = document.createElement('canvas'); canvas.width = S * 4; canvas.height = S; const pen = canvas.getContext('2d')!; let ox = 0; let n = 0; const luck = () => { n += 1; const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); }; const any = (list: string[]) => list[Math.floor(luck() * list.length)];
  const box = (x: number, y: number, w: number, h: number, color: string | CanvasGradient) => { pen.fillStyle = color; pen.fillRect(ox + x, y, w, h); };
  /** 左亮右暗，看着是鼓的。 */
  const swell = (x: number, w: number, dark = .5) => { const g = pen.createLinearGradient(ox + x, 0, ox + x + w, 0); g.addColorStop(0, `rgba(0,0,0,${dark * .5})`); g.addColorStop(.3, 'rgba(255,240,210,.16)'); g.addColorStop(1, `rgba(0,0,0,${dark})`); return g; };
  const shelf = (y: number) => { box(8, y, 240, 7, '#6b4a30'); box(8, y + 7, 240, 9, 'rgba(0,0,0,.45)'); };
  const shell = () => { const deep = pen.createLinearGradient(0, 0, 0, S); deep.addColorStop(0, '#120c08'); deep.addColorStop(.5, '#33241a'); deep.addColorStop(1, '#4a3626'); box(0, 0, S, S, deep); };
  // 布匹：上面一幅幅挂着，下面一卷卷码着
  shell(); const dyes = ['#8e3a30', '#33586a', '#b98d3c', '#66743f', '#cbb98e', '#5b4560', '#a9a08a']; box(0, 26, S, 5, '#5a3e28');
  for (let x = 10; x < 236;) { const w = 24 + luck() * 20; const h = 84 + luck() * 44; box(x, 30, w, h, any(dyes)); for (let k = 0; k < 4; k += 1) box(x + (k * w) / 4, 30, w / 9, h, 'rgba(0,0,0,.16)'); box(x, 30, w, h, swell(x, w, .3)); x += w + 5 + luck() * 8; }
  for (const y of [192, 238]) { for (let x = 8; x < 232; x += 27) for (let k = 0; k < 2; k += 1) { const cy = y - 9 - k * 16; pen.fillStyle = any(dyes); pen.beginPath(); pen.arc(ox + x + 13 + k * 6, cy, 10, 0, 7); pen.fill(); pen.strokeStyle = 'rgba(0,0,0,.4)'; pen.lineWidth = 1.4; for (const r of [9.4, 6, 3]) { pen.beginPath(); pen.arc(ox + x + 13 + k * 6, cy, r, 0, 7); pen.stroke(); } } shelf(y); }
  // 坛罐：架上小的，地上大的，封着泥头
  ox = S; shell(); const clay = ['#6d4a34', '#8a5a3c', '#4f4a3c', '#7a6a4c', '#39322b', '#9a7a52'];
  const jar = (x: number, y: number, w: number, h: number) => { pen.fillStyle = any(clay); const draw = () => { pen.beginPath(); pen.moveTo(ox + x + w * .3, y); pen.bezierCurveTo(ox + x - w * .1, y - h * .3, ox + x - w * .06, y - h * .72, ox + x + w * .32, y - h * .84); pen.lineTo(ox + x + w * .68, y - h * .84); pen.bezierCurveTo(ox + x + w * 1.06, y - h * .72, ox + x + w * 1.1, y - h * .3, ox + x + w * .7, y); pen.closePath(); pen.fill(); }; draw(); pen.fillStyle = swell(x, w); draw(); box(x + w * .26, y - h, w * .48, h * .2, luck() < .6 ? '#a8402f' : '#b59a6c'); box(x + w * .3, y - h * .82, w * .4, 2, 'rgba(0,0,0,.4)'); };
  for (const y of [74, 128]) { for (let x = 14; x < 226;) { const w = 18 + luck() * 12; jar(x, y, w, 24 + luck() * 14); x += w + 5; } shelf(y); } for (let x = 6; x < 224;) { const w = 40 + luck() * 14; jar(x, 214, w, 58 + luck() * 10); x += w - 2; } for (let x = -12; x < 240;) { const w = 48 + luck() * 14; jar(x, 252, w, 56 + luck() * 10); x += w + 2; }
  // 药柜：一面墙的小抽屉，柜台上摆着白瓷罐
  ox = S * 2; shell(); box(10, 22, 236, 170, '#5a3a24'); for (let r = 0; r < 7; r += 1) for (let c = 0; c < 9; c += 1) { const [x, y] = [15 + c * 25.4, 27 + r * 23.4]; const v = 96 + luck() * 30; box(x, y, 23, 21, `rgb(${v},${v * .64},${v * .4})`); box(x, y, 23, 2, 'rgba(255,230,190,.18)'); box(x, y + 18.5, 23, 2.5, 'rgba(0,0,0,.4)'); pen.fillStyle = '#c49a4e'; pen.beginPath(); pen.arc(ox + x + 11.5, y + 13, 2.3, 0, 7); pen.fill(); box(x + 5, y + 4, 13, 5, '#cbbd98'); }
  box(0, 206, S, 50, '#6d4a30'); box(0, 204, S, 7, '#8a6242'); box(0, 211, S, 7, 'rgba(0,0,0,.35)'); for (let x = 20; x < 226; x += 32 + luck() * 14) { box(x, 178, 19, 27, '#c9c6b4'); box(x, 178, 19, 27, swell(x, 19)); box(x + 4, 172, 11, 7, '#7d2f26'); }
  // 熟食：蒸笼、案上的面食，梁上挂着鸡鸭腊肉
  ox = S * 3; shell(); box(0, 30, S, 5, '#5a3e28'); for (let x = 16; x < 236; x += 20 + luck() * 9) { const h = 34 + luck() * 22; box(x + 5, 34, 1.6, 12, '#a89468'); pen.fillStyle = any(['#8a4524', '#a55a2a', '#6e2f22', '#b06d38']); pen.beginPath(); pen.ellipse(ox + x + 6, 46 + h / 2, 7 + luck() * 3, h / 2, 0, 0, 7); pen.fill(); pen.fillStyle = 'rgba(255,220,170,.22)'; pen.beginPath(); pen.ellipse(ox + x + 4, 44 + h / 2, 2, h / 3, 0, 0, 7); pen.fill(); }
  for (let x = 14; x < 220; x += 56) for (let k = 0; k < 4; k += 1) { const y = 186 - k * 17; box(x, y - 15, 46, 15, k % 2 ? '#b08d56' : '#a37f4a'); box(x, y - 15, 46, 15, swell(x, 46)); for (let q = 3; q < 46; q += 6) box(x + q, y - 13, 1, 11, 'rgba(60,36,14,.4)'); box(x - 1, y - 2.4, 48, 2.4, '#6b4c26'); } for (let x = 20; x < 230; x += 56) { const g = pen.createRadialGradient(ox + x + 18, 110, 2, ox + x + 18, 110, 30); g.addColorStop(0, 'rgba(240,235,225,.30)'); g.addColorStop(1, 'rgba(240,235,225,0)'); box(x - 14, 80, 64, 60, g); }
  box(0, 188, S, 9, '#7c593a'); box(0, 197, S, 59, '#4e3524'); for (let x = 12; x < 244; x += 15) { pen.fillStyle = any(['#d8c49a', '#c69a58', '#e2d3b0']); pen.beginPath(); pen.ellipse(ox + x, 186, 7.5, 4.6, 0, 0, 7); pen.fill(); }
  // 檐下、屋里深处都暗，货只在下半截迎着光
  for (let i = 0; i < 4; i += 1) { ox = i * S; const g = pen.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(8,5,3,.82)'); g.addColorStop(.35, 'rgba(8,5,3,.46)'); g.addColorStop(1, 'rgba(8,5,3,.18)'); box(0, 0, S, S, g); for (const [a, b] of [[0, 26], [S, S - 26]]) { const s = pen.createLinearGradient(ox + a, 0, ox + b, 0); s.addColorStop(0, 'rgba(8,5,3,.6)'); s.addColorStop(1, 'rgba(8,5,3,0)'); box(Math.min(a, b), 0, 26, S, s); } }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return map;
}

/** 城门石匾上的字：从右往左写，一律繁体。只收写法没有疑问的；不在表里的匾空着。
 *  广安门明代叫广宁门，后来避清宣宗的讳才改，名字对不上，也空着。 */
export const TITLE = 'title' as Paint;
export const TITLES: Record<string, string> = { 正阳门: '正陽門', 崇文门: '崇文門', 宣武门: '宣武門', 德胜门: '德勝門', 安定门: '安定門', 东直门: '東直門', 西直门: '西直門', 朝阳门: '朝陽門', 阜成门: '阜成門', 永定门: '永定門', 左安门: '左安門', 右安门: '右安門', 广渠门: '廣渠門' };
const ROWS = Object.keys(TITLES);
/** 一块匾心，宽 2.5、高 .9，中心在原点，朝 +z；没有字就不做。 */
export const titlePlane = (name = '') => { const i = ROWS.indexOf(name); if (i < 0) return null; const plane = new THREE.PlaneGeometry(2.5, .9); const uv = plane.attributes.uv; for (let k = 0; k < uv.count; k += 1) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / ROWS.length); return plane; };
function titles() {
  const [W, H] = [320, 112]; const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H * ROWS.length; const pen = canvas.getContext('2d')!; const face = getComputedStyle(document.documentElement).getPropertyValue('--font-kai') || 'KaiTi, serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = `84px ${face}`;
  ROWS.forEach((name, i) => { const y = i * H; pen.fillStyle = '#a9a69b'; pen.fillRect(0, y, W, H); for (let k = 0; k < 260; k += 1) { const v = Math.sin((i * 260 + k) * 77.7) * 43758.5; const a = v - Math.floor(v); pen.fillStyle = k % 2 ? 'rgba(60,56,48,.10)' : 'rgba(230,226,214,.12)'; pen.fillRect(a * W, y + ((a * 97.3) % 1) * H, 3 + ((a * 13.1) % 1) * 16, 1 + ((a * 31.7) % 1) * 4); }
    [...TITLES[name]].reverse().forEach((word, k) => { const x = W * (.19 + k * .31); pen.fillStyle = 'rgba(240,238,228,.7)'; pen.fillText(word, x + 1.6, y + H / 2 + 5.6); pen.fillStyle = '#38352f'; pen.fillText(word, x, y + H / 2 + 4); }); });
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map;
}
export const signCoats = (era: Era) => { const can = typeof document !== 'undefined' && typeof getComputedStyle === 'function'; return { wares: can ? wares() : null, title: can && era === 'ming' ? titles() : null }; };
