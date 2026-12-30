/** 走进城里用的构件：贴图、屋顶、殿堂、城门、店铺、树、小人。尺寸都按真人比例，单位米。
 *  贴图现画，不下载图片。样子按时代分五套，照现存实物和图像里的通用做法，不对应具体哪一座：
 *  汉（一斗二升，檐口平直）、南北朝和隋唐（柱间人字拱、直棂窗、斗拱大、屋顶平缓）、宋元（格子门、斗拱变小变密、屋顶变陡）、明清（隔扇门、檐下一排小斗拱、青绿彩画）。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { markBlock } from './walk-whole';
import type { CityZone, Dress } from './city-model';
import { detailAll, hasBuild, houseDetail, parts as bits, roofDetail, upClose, type Draw } from './walk-build';
import { hasProps, setProp, setTree } from './walk-props';
import { JADE, TITLE, titlePlane, VERDANT } from './walk-coats';
import { PASS, type Blocks, type Door, type GateKind } from './walk-space';
import { handAt, reach, type Rowing } from './walk-row';

export const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rand = seeded(4242);
type Pen = CanvasRenderingContext2D;
export type Era = 'han' | 'jin' | 'tang' | 'song' | 'ming';
/** 房子跟着小人的时代走；元代的木构接着宋金的做法。 */
export const eraOf = (dress: Dress): Era => (dress === 'yuan' ? 'song' : dress === 'qing' ? 'ming' : dress);
type EraLook = {
  /** 屋顶高占进深多少；檐角翘多少；屋面凹多少。佛光寺东大殿约 1/4.8，《营造法式》殿阁约 1/3。 */
  rise: number; lift: number; dip: number;
  /** 斗拱：大小、一根拱上托几个小斗、往外挑几层、两柱之间另加几朵。 */
  set: { size: number; heads: number; out: number; between: number };
  ridge: 'plain' | 'owl' | 'beast'; wood: string; plaster: string; plain: string; leaf: string;
};
export const ERAS: Record<Era, EraLook> = {
  han: { rise: .23, lift: .12, dip: .06, set: { size: 1.05, heads: 2, out: 1, between: 0 }, ridge: 'plain', wood: '#74402f', plaster: '#e4d6b8', plain: '#64422f', leaf: '#5d3a28' },
  jin: { rise: .24, lift: .6, dip: .22, set: { size: 1.05, heads: 3, out: 1, between: 0 }, ridge: 'owl', wood: '#8e3d2c', plaster: '#e9dcbf', plain: '#6f4630', leaf: '#743022' },
  tang: { rise: .235, lift: .95, dip: .28, set: { size: 1.3, heads: 3, out: 2, between: 0 }, ridge: 'owl', wood: '#8e3d2c', plaster: '#ece1c6', plain: '#6f4630', leaf: '#743022' },
  song: { rise: .33, lift: 1.35, dip: .42, set: { size: .85, heads: 3, out: 2, between: 2 }, ridge: 'beast', wood: '#7d3526', plaster: '#ded2b6', plain: '#5f4030', leaf: '#6d3a26' },
  ming: { rise: .36, lift: .85, dip: .46, set: { size: .5, heads: 3, out: 2, between: 5 }, ridge: 'beast', wood: '#8f2c20', plaster: '#a5412f', plain: '#54483e', leaf: '#8f2c20' },
};
function paint(w: number, h: number, draw: (pen: Pen, w: number, h: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}
const grain = (pen: Pen, w: number, h: number, count: number, colors: string[], size: number, alpha = .25) => {
  for (let i = 0; i < count; i += 1) { pen.globalAlpha = alpha * rand(); pen.fillStyle = colors[Math.floor(rand() * colors.length)]; pen.fillRect(rand() * w, rand() * h, size * (.5 + rand() * 2), size * (.5 + rand())); }
  pen.globalAlpha = 1;
};
/** 夯土：一层一层的横纹。 */
const earth = (pen: Pen, w: number, h: number) => {
  pen.fillStyle = '#c3a478'; pen.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 21.33) { pen.fillStyle = `rgba(${rand() > .5 ? '120,88,52' : '226,200,156'},${.1 + rand() * .16})`; pen.fillRect(0, y, w, 19); pen.fillStyle = 'rgba(95,66,38,.35)'; pen.fillRect(0, y + 19, w, 1.6); }
  grain(pen, w, h, 9000, ['#7d5c37', '#e2c896', '#a98558'], 2.4);
};
const tile = (tones: string[]) => (pen: Pen, w: number, h: number) => {
  for (let x = 0; x < w; x += 32) { const shade = pen.createLinearGradient(x, 0, x + 32, 0); tones.map((color, i) => [[0, .22, .5, .78, 1][i], color]).forEach(([at, color]) => shade.addColorStop(at as number, color as string)); pen.fillStyle = shade; pen.fillRect(x, 0, 32, h); }
  for (let y = 0; y < h; y += 32) { pen.fillStyle = 'rgba(25,29,31,.4)'; pen.fillRect(0, y, w, 3); pen.fillStyle = 'rgba(255,255,255,.08)'; pen.fillRect(0, y + 3, w, 3); }
  grain(pen, w, h, 1800, [tones[0], tones[2], '#6f6f58'], 3, .3);
};
const stone = (era: Era) => (pen: Pen, w: number, h: number) => {
  pen.fillStyle = era === 'ming' ? '#e9e6dc' : '#d8cdb4'; pen.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 ? -64 : 0; x < w; x += 128) { pen.fillStyle = `rgba(${rand() > .5 ? '170,155,125' : '236,226,203'},${rand() * (era === 'ming' ? .22 : .5)})`; pen.fillRect(x + 2, y + 2, 124, 60); pen.strokeStyle = 'rgba(110,95,68,.5)'; pen.lineWidth = 2; pen.strokeRect(x + 1, y + 1, 126, 62); }
  grain(pen, w, h, 3000, ['#8f8163', '#f3ead3'], 2);
};
/** 青砖墙：一层层错缝。 */
const brick = (pen: Pen, w: number, h: number) => {
  pen.fillStyle = '#8d8a80'; pen.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 10.667) for (let x = Math.round(y / 10.667) % 2 ? -14 : 0; x < w; x += 28.44) { pen.fillStyle = `rgba(${rand() > .5 ? '112,108,100' : '172,168,156'},${.12 + rand() * .4})`; pen.fillRect(x + 1, y + 1, 26.6, 9); pen.fillStyle = 'rgba(70,66,58,.4)'; pen.fillRect(x, y, 1.2, 10.7); pen.fillRect(x, y, 28.44, 1.2); }
  grain(pen, w, h, 5000, ['#6d6a60', '#b5b1a4', '#7e7a6c'], 2);
};
const plaster = (base: string, marks: string[]) => (pen: Pen, w: number, h: number) => { pen.fillStyle = base; pen.fillRect(0, 0, w, h); grain(pen, w, h, 5000, marks, 5, .2); };
const ground = (pen: Pen, w: number, h: number) => {
  pen.fillStyle = '#cdb289'; pen.fillRect(0, 0, w, h);
  grain(pen, w, h, 26000, ['#a98b62', '#e6d2ab', '#b89a70', '#8f7550'], 3, .22);
};
/** 土路上的车辙：两道压实的轮印，中间一溜蹄印，边上慢慢淡掉。 */
const track = (pen: Pen, w: number, h: number) => {
  pen.clearRect(0, 0, w, h); const bend = (y: number, k: number) => Math.sin((y / h) * Math.PI * 2 + k) * 7 + Math.sin((y / h) * Math.PI * 6 + k * 3) * 2.5;
  for (const [at, k, ink] of [[.27, 0, .3], [.73, 0, .3], [.36, 2, .13], [.8, 2, .13]]) for (let y = 0; y < h; y += 2) { const x = w * at + bend(y, k); for (const [wide, dark] of [[17, .35], [10, .45], [4, .5]]) { pen.fillStyle = `rgba(112,84,50,${ink * dark * (.75 + rand() * .5)})`; pen.fillRect(x - wide / 2, y, wide, 2); } pen.fillStyle = `rgba(240,222,182,${ink * .5})`; pen.fillRect(x + 9, y, 2.4, 2); }
  for (let y = 8; y < h; y += 26 + rand() * 20) { pen.fillStyle = 'rgba(104,78,48,.2)'; pen.beginPath(); pen.ellipse(w * .5 + (rand() - .5) * 46, y, 5, 7, 0, 0, 7); pen.fill(); }
};
const grass = (pen: Pen, w: number, h: number) => { pen.fillStyle = '#a9a873'; pen.fillRect(0, 0, w, h); grain(pen, w, h, 16000, ['#7d8a50', '#c7bd86', '#8f9a5c', '#b5a472'], 3, .4); };
/** 一间屋面：两边是柱，上面横枋，中间窗、门或敞开的铺面。grand 是殿堂，不是就是民房、铺子。 */
export type Bay = 'window' | 'door' | 'open';
const rects = (pen: Pen, color: string, list: number[][]) => { pen.fillStyle = color; list.forEach(([x, y, w, h]) => pen.fillRect(x, y, w, h)); };
/** 一扇格子门（隔扇）：上面格心，下面裙板。slant 是斜格。 */
function lattice(pen: Pen, x: number, y: number, w: number, h: number, frame: string, line: string, slant: boolean, panel = .34) {
  rects(pen, frame, [[x, y, w, h]]); const heart = h * (1 - panel) - 10;
  pen.save(); pen.beginPath(); pen.rect(x + 5, y + 6, w - 10, heart); pen.clip(); rects(pen, '#d9c79c', [[x, y, w, heart + 10]]);
  pen.strokeStyle = line; pen.lineWidth = 2.6; pen.beginPath();
  if (slant) for (let k = -h; k < w + h; k += 11) { pen.moveTo(x + k, y); pen.lineTo(x + k + h, y + h); pen.moveTo(x + k, y); pen.lineTo(x + k - h, y + h); }
  else { for (let k = 6; k < w; k += 9) { pen.moveTo(x + k, y); pen.lineTo(x + k, y + h); } for (let k = 6; k < heart + 8; k += 13) { pen.moveTo(x, y + k); pen.lineTo(x + w, y + k); } }
  pen.stroke(); pen.restore();
  if (panel > .1) { pen.strokeStyle = line; pen.lineWidth = 2; pen.strokeRect(x + 7, y + heart + 14, w - 14, h * panel - 18); }
}
function bay(pen: Pen, x0: number, kind: Bay, era: Era, grand: boolean) {
  const [w, h] = [256, 256]; const look = ERAS[era]; const wood = grand ? look.wood : look.plain; const gray = era === 'ming' && !grand;
  pen.save(); pen.translate(x0, 0); pen.beginPath(); pen.rect(0, 0, w, h); pen.clip();
  if (gray) brick(pen, w, h); else { rects(pen, look.plaster, [[0, 0, w, h]]); grain(pen, w, h, 1600, era === 'ming' ? ['#7f2f22', '#c0604a'] : ['#c9b78f', '#fffaf0'], 2, .3); }
  if (era === 'ming' && grand) { // 额枋上青绿彩画，描金
    rects(pen, '#2f5f7c', [[0, 0, w, 50]]); rects(pen, '#3f7d62', [[0, 26, w, 7], [70, 2, 116, 22]]); rects(pen, '#2f5f7c', [[80, 6, 96, 14]]); rects(pen, '#cfa24a', [[0, 24, w, 2], [0, 33, w, 2], [68, 0, 2, 24], [186, 0, 2, 24], [98, 11, 60, 4], [0, 48, w, 3]]);
  } else rects(pen, wood, era === 'han' && grand ? [[0, 20, w, 20], [0, 118, w, 9]] : [[0, 26, w, 18]]);
  if (era === 'han' && grand) for (let x = 40; x < w; x += 58) rects(pen, '#c9a04c', [[x, 119, 16, 7]]); // 壁带上的金釭
  rects(pen, wood, [[0, 0, 18, h], [w - 18, 0, 18, h], [0, h - 14, w, 14]]);
  if ((era === 'jin' || era === 'tang') && grand) { // 两柱之间的人字拱
    pen.lineWidth = 9; pen.strokeStyle = wood; pen.beginPath(); if (era === 'jin') { pen.moveTo(w / 2 - 38, 26); pen.lineTo(w / 2, 2); pen.lineTo(w / 2 + 38, 26); } else { pen.moveTo(w / 2 - 40, 26); pen.quadraticCurveTo(w / 2 - 12, 22, w / 2, 3); pen.quadraticCurveTo(w / 2 + 12, 22, w / 2 + 40, 26); } pen.stroke();
  }
  const leaves = era === 'song' || era === 'ming'; const line = era === 'ming' && grand ? '#c9973f' : '#5a3a26';
  if (kind === 'window') {
    if (!leaves) {
      const [x, y, a, b] = era === 'han' ? [70, 68, w - 140, 44] : [50, 78, w - 100, 96];
      rects(pen, '#2d2119', [[x, y, a, b]]); pen.fillStyle = grand && era !== 'han' ? '#6f7f58' : '#7a5a3c'; for (let k = x + 8; k < x + a - 6; k += 15) pen.fillRect(k, y, 8, b);
      pen.strokeStyle = wood; pen.lineWidth = 10; pen.strokeRect(x, y, a, b); if (era !== 'han') rects(pen, wood, [[18, 196, w - 36, 9]]);
    } else if (grand) { // 槛窗：下面一截矮墙，上面四扇
      rects(pen, era === 'ming' ? '#6f7466' : '#b9a27a', [[18, 186, w - 36, 58]]); for (let k = 0; k < 4; k += 1) lattice(pen, 20 + k * 54, 54, 53, 130, era === 'ming' ? look.leaf : '#7a4630', line, era === 'ming', .02);
    } else { rects(pen, wood, [[58, 82, w - 116, 84]]); for (let k = 0; k < 2; k += 1) lattice(pen, 64 + k * 65, 88, 63, 72, '#6b4a34', line, false, .02); }
  }
  if (kind === 'door') {
    if (leaves && grand) for (let k = 0; k < 4; k += 1) lattice(pen, 20 + k * 54, 54, 53, h - 56, era === 'ming' ? look.leaf : '#7a4630', line, era === 'ming');
    else {
      rects(pen, look.leaf, [[48, 62, w - 96, h - 62]]); rects(pen, '#321810', [[w / 2 - 2, 62, 4, h]]); pen.strokeStyle = '#4b1f16'; pen.lineWidth = 8; pen.strokeRect(48, 62, w - 96, h - 58);
      if (grand && era !== 'han') { pen.fillStyle = '#d4a94c'; for (let y = 88; y < h - 20; y += 34) for (let x = 66; x < w - 60; x += 25) { pen.beginPath(); pen.arc(x, y, 4.4, 0, 7); pen.fill(); } }
      else { pen.strokeStyle = '#c9a04c'; pen.lineWidth = 3; for (const x of [w / 2 - 16, w / 2 + 16]) { pen.beginPath(); pen.arc(x, 156, 7, 0, 7); pen.stroke(); } }
    }
  }
  if (kind === 'open') {
    const dark = pen.createLinearGradient(0, 50, 0, h); dark.addColorStop(0, '#1d140e'); dark.addColorStop(1, '#4a3320'); pen.fillStyle = dark; pen.fillRect(18, 48, w - 36, h - 48);
    const goods = ['#a65a34', '#d3b06a', '#6d7f86', '#b9835a', '#8a4a3a', '#c8c0a0'];
    for (const y of [92, 134]) { pen.fillStyle = 'rgba(150,104,60,.7)'; pen.fillRect(28, y, w - 56, 6); for (let x = 34; x < w - 40; x += 20) { pen.fillStyle = goods[Math.floor(rand() * goods.length)]; const s = 10 + rand() * 14; pen.fillRect(x, y - s, 13, s); } }
  }
  pen.restore();
}
/** 四格一张：窗、门、敞铺、光墙。同一张贴图管一座房的四面，画起来省。 */
const facade = (era: Era, grand: boolean) => paint(1024, 256, (pen) => {
  (['window', 'door', 'open'] as const).forEach((kind, i) => bay(pen, i * 256, kind, era, grand));
  const look = ERAS[era]; pen.save(); pen.translate(768, 0); pen.beginPath(); pen.rect(0, 0, 256, 256); pen.clip();
  if (era === 'ming' && !grand) brick(pen, 256, 256);
  else { rects(pen, look.plaster, [[0, 0, 256, 256]]); grain(pen, 256, 256, 2200, era === 'ming' ? ['#7f2f22', '#c0604a'] : ['#c9b78f', '#fffaf0', '#a98e62'], 2.5, .3); rects(pen, grand ? look.wood : look.plain, [[0, 26, 256, 14], [0, 242, 256, 14]]); }
  pen.restore();
});
/** 夜里窗纸和铺面透出来的灯光，和立面贴图一格对一格。 */
const glow = (era: Era, grand: boolean) => paint(512, 128, (pen) => {
  rects(pen, '#000', [[0, 0, 512, 128]]); const leaves = era === 'song' || era === 'ming';
  const warm = (x: number, y: number, w: number, h: number, hot: string) => { const shade = pen.createRadialGradient(x + w / 2, y + h * .6, 2, x + w / 2, y + h * .6, Math.max(w, h) * .7); shade.addColorStop(0, hot); shade.addColorStop(1, '#3a1604'); pen.fillStyle = shade; pen.fillRect(x, y, w, h); };
  if (leaves) { if (grand) warm(11, 30, 106, 60, '#d9822f'); else warm(32, 44, 64, 36, '#d9822f'); } else warm(era === 'han' ? 36 : 28, era === 'han' ? 35 : 41, era === 'han' ? 56 : 72, era === 'han' ? 20 : 45, '#a85a1c');
  if (leaves && grand) warm(139, 30, 106, 56, '#d9822f'); warm(266, 24, 108, 104, '#ffa545');
  pen.fillStyle = 'rgba(0,0,0,.55)'; for (let x = 4; x < 256; x += 7) pen.fillRect(x, 20, 2, 80);
});
/** 水面的细浪：按世界坐标推两三道波，不用贴图。time 由画面每帧往前拨。 */
export const WATER_TIME = { value: 0 };
const ripple = (material: THREE.MeshStandardMaterial) => {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = WATER_TIME;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlow;\nuniform float uTime;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 q = vFlow; float t = uTime; float far = smoothstep(120.0, 20.0, length(vViewPosition));
        vec2 slope = vec2(.10, .05) * cos(dot(q, vec2(1.7, .8)) + t * 1.3) + vec2(-.05, .09) * cos(dot(q, vec2(-.9, 2.1)) + t * 1.7) + vec2(.06, .06) * cos(dot(q, vec2(3.3, 3.9)) - t * 2.3) + vec2(.05, -.05) * cos(dot(q, vec2(5.1, -4.3)) + t * 2.9);
        normal = normalize(normal + (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz * (.5 + 1.1 * far)); vec3 glance = normalize(vViewPosition); vec3 upward = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float skim = pow(1.0 - clamp(dot(glance, normal), 0.0, 1.0), 3.0); float crest = smoothstep(.985, .93, dot(normal, upward)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .73, .74), clamp(skim * .7 + crest * .22 * far, 0.0, .8));`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .94 + .06 * sin(dot(vFlow, vec2(.21, .33)) + sin(vFlow.x * .13) * 2.0);');
  };
  return material;
};
const BAY_AT: Record<Bay | 'plain', number> = { window: 0, door: 1, open: 2, plain: 3 };

export type Paint = 'earth' | 'brick' | 'redwall' | 'white' | 'glaze' | 'thatch' | 'gold' | 'hill' | 'tile' | 'stone' | 'red' | 'shop' | 'wood' | 'dark' | 'ridge' | 'under' | 'tint' | 'water' | 'ground' | 'grass' | 'dou' | 'track' | /** 湖塘：岸是土岸，水边曲曲弯弯；water 是有石岸的河。 */ 'lake'
  /** 下面几样在老料子里都按 tint 画，新质感里各有各的画法：上色的木头、陶器、布、旗、树皮、阔叶、松针、柳条、草叶。 */
  | 'timber' | 'pot' | 'cloth' | 'flag' | 'bark' | 'leaf' | 'needle' | 'strand' | 'blade' | /** 席子、皮毛、灯笼纱。 */ 'mat' | 'hide' | 'lamp' | /** 塔上的黄砖、佛像砖、白灰。 */ 'tawny' | 'buddha' | 'lime' | /** 院子里墁的砖，当中的石头御道。 */ 'court' | 'way';
/** 老料子：贴图现画，不用下载。没有显卡加速，或者新贴图没下载成时用。 */
export function makePaints(era: Era): Record<Paint, THREE.Material> {
  const mat = (extra: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: .95, ...extra }); const tint = mat({ color: 0xffffff, side: THREE.DoubleSide });
  const paints: Record<Paint, THREE.Material> = {
    tint, timber: tint, pot: tint, cloth: tint, flag: tint, bark: tint, leaf: tint, needle: tint, strand: tint, blade: tint, mat: tint, hide: tint, lamp: tint, lime: tint, court: tint, way: tint,
    earth: mat({ map: paint(512, 512, earth) }), tile: mat({ map: paint(256, 256, tile(['#363d40', '#4a5255', '#8b9596', '#4d5558', '#343b3e'])), side: THREE.DoubleSide }), gold: mat({ map: paint(256, 256, tile(['#8a5a12', '#b9801f', '#eebb4a', '#bd8420', '#865710'])), side: THREE.DoubleSide, roughness: .55 }),
    brick: mat({ map: paint(512, 512, brick) }), tawny: mat({ map: paint(512, 512, brick), color: 0xe2c79a }), buddha: mat({ map: paint(512, 512, brick), color: 0xc49a70 }), redwall: mat({ map: paint(256, 256, plaster('#a5412f', ['#7f2f22', '#c0604a', '#8e3a2b'])) }), white: mat({ map: paint(256, 256, plaster('#ece6d6', ['#cfc6b0', '#ffffff', '#b9ae94'])) }), glaze: mat({ map: paint(256, 256, plaster('#7b4a2a', ['#4f2d18', '#a06a3c', '#5f6f3c'])), roughness: .5, flatShading: true }), thatch: mat({ map: paint(256, 256, plaster('#b59a62', ['#8a7242', '#d6bd84', '#6f5a34'])), side: THREE.DoubleSide }), hill: mat({ map: paint(512, 512, (pen, w, h) => { pen.fillStyle = '#7f8a55'; pen.fillRect(0, 0, w, h); grain(pen, w, h, 16000, ['#5f6f3f', '#9aa06c', '#6d7a48', '#a3966a'], 4, .45); }) }), stone: mat({ map: paint(512, 256, stone(era)) }),
    red: mat({ map: facade(era, true), emissiveMap: glow(era, true), emissive: 0xffffff, emissiveIntensity: 0 }), shop: mat({ map: facade(era, false), emissiveMap: glow(era, false), emissive: 0xffffff, emissiveIntensity: 0 }), dou: mat({ color: era === 'ming' ? 0x3c7480 : ERAS[era].wood }),
    wood: mat({ color: ERAS[era].wood }), dark: mat({ color: 0x5b3b28 }), ridge: mat({ color: 0x4d5557 }), under: mat({ color: 0x6b3426, side: THREE.DoubleSide }),
    water: ripple(mat({ color: 0x5d8288, roughness: .2, metalness: .05, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), lake: tint, ground: mat({ map: paint(1024, 1024, ground) }), track: mat({ map: paint(256, 1024, track), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), grass: mat({ map: paint(512, 512, grass) }),
  };
  paints.lake = paints.water; paints.lime = paints.white; paints.court = paints.brick; paints.way = paints.stone; return paints;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** 摆放：位置、转角、大小。 */
export const place = (x: number, y: number, z: number, turn = 0, w = 1, h = 1, d = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn), V(w, h, d));

/** 一格格的曲面：fn 给出位置和贴图坐标。 */
function sheet(cols: number, rows: number, fn: (u: number, v: number) => [number, number, number, number, number]) {
  const position: number[] = []; const uv: number[] = []; const index: number[] = [];
  for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= cols; i += 1) { const [x, y, z, s, t] = fn(i / cols, j / rows); position.push(x, y, z); uv.push(s, t); }
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) { const a = j * (cols + 1) + i; index.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
/** 有的形状没有顶点编号，补上才能和别的焊在一起。 */
export function bare(geometry: THREE.BufferGeometry) { if (!geometry.index) geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i)); return geometry; }
/** 盒子，贴图按每 unit 米铺一遍；底面在 y=0。 */
export function boxOf(w: number, h: number, d: number, unit = 6) {
  const geometry = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0); const uv = geometry.attributes.uv;
  [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]].forEach(([a, b], face) => { for (let i = face * 4; i < face * 4 + 4; i += 1) uv.setXY(i, (uv.getX(i) * a) / unit, (uv.getY(i) * b) / unit); });
  geometry.userData.unit = unit; return geometry;
}
/** 把直上直下的墙改成往上往里收：lean 是高 1 米收多少米。both 连两头也收（墙角的墩台）。 */
export function leaning<T extends THREE.BufferGeometry>(geometry: T, lean: number, both: boolean): T {
  if (!lean) return geometry; const { position: p, normal: n } = geometry.attributes; const fit = 1 / Math.hypot(1, lean);
  for (let i = 0; i < p.count; i += 1) {
    const cut = p.getY(i) * lean; p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * cut); if (both) p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * cut);
    if (Math.abs(n.getZ(i)) > .9 || (both && Math.abs(n.getX(i)) > .9)) n.setXYZ(i, n.getX(i) * fit, lean * fit, n.getZ(i) * fit);
  }
  return geometry;
}
const WOODY = new Set<Paint>(['wood', 'dark', 'dou', 'timber']);
/** 木料的贴图坐标改成米，竖向顺着木头长的那一头，木纹才不会横过来。要在转动、挪动以前或者以后都行，盒子和圆柱记得自己多大。 */
export function alongGrain<T extends THREE.BufferGeometry>(geometry: T): T {
  if (geometry.userData.kit || geometry.userData.grain) return geometry; geometry.userData.grain = true; const { position, normal, uv } = geometry.attributes; if (!uv) return geometry;
  if (geometry instanceof THREE.CylinderGeometry) { const { radiusTop, radiusBottom, height } = geometry.parameters; const round = (radiusTop + radiusBottom) * Math.PI; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * round, uv.getY(i) * height); return geometry; }
  if (geometry instanceof THREE.BoxGeometry && geometry.userData.unit) { // 六个面各自的横、竖是哪一边
    const { width: w, height: h, depth: d } = geometry.parameters; const k = geometry.userData.unit as number; const most = Math.max(w, h, d); const shift = (w * 7.3 + h * 3.1 + d * 5.7) % 3;
    ([[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]] as const).forEach(([a, b], face) => { const flip = a === most && b !== most; for (let i = face * 4; i < face * 4 + 4; i += 1) { const [u, v] = [uv.getX(i) * k, uv.getY(i) * k]; uv.setXY(i, (flip ? v : u) + shift + face * .37, flip ? u : v); } }); return geometry;
  }
  geometry.computeBoundingBox(); const size = geometry.boundingBox!.getSize(new THREE.Vector3()).toArray(); const long = size.indexOf(Math.max(...size)); const [a, b] = [0, 1, 2].filter((axis) => axis !== long);
  const read = (from: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number, axis: number) => from.getComponent(i, axis);
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, normal && Math.abs(read(normal, i, a)) > Math.abs(read(normal, i, b)) ? read(position, i, b) : read(position, i, a), read(position, i, long)); return geometry;
}
/** 檐底、天花：贴图坐标改成离中心几米，再记下半宽半深，好知道椽子朝哪边排。slope 是一面坡，椽子一律顺着坡。 */
function underEaves(geometry: THREE.BufferGeometry) {
  if (geometry.attributes.hold) return; geometry.computeBoundingBox(); const { min, max } = geometry.boundingBox!; const { position } = geometry.attributes; const [uv, hold] = [new Float32Array(position.count * 2), new Float32Array(position.count * 2)]; const [cx, cz] = [(min.x + max.x) / 2, (min.z + max.z) / 2];
  for (let i = 0; i < position.count; i += 1) { uv.set([position.getX(i) - cx, position.getZ(i) - cz], i * 2); hold.set([geometry.userData.slope ? 99 : max.x - cx, max.z - cz], i * 2); }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geometry.setAttribute('hold', new THREE.BufferAttribute(hold, 2));
}
/** 焊在一起的几何体属性要一样：少的补上，多的去掉，压成整数的展开。 */
function level(list: THREE.BufferGeometry[]) {
  const hued = list.some((geometry) => geometry.attributes.color); const held = list.some((geometry) => geometry.attributes.hold);
  return list.map((geometry) => {
    const n = geometry.attributes.position.count; bare(geometry); if (!geometry.attributes.normal) geometry.computeVertexNormals();
    if (!geometry.attributes.uv) geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); if (hued && !geometry.attributes.color) geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    for (const [name, value] of Object.entries(geometry.attributes)) {
      const wide = name === 'uv' || name === 'hold' ? 2 : 3; if (!['position', 'normal', 'uv', 'color', ...(held ? ['hold'] : [])].includes(name)) { geometry.deleteAttribute(name); continue; }
      if (value.array instanceof Float32Array && value.itemSize === wide) continue; const flat = new Float32Array(n * wide); for (let i = 0; i < n; i += 1) for (let k = 0; k < wide; k += 1) flat[i * wide + k] = value.getComponent(i, k); geometry.setAttribute(name, new THREE.BufferAttribute(flat, wide));
    }
    return geometry;
  });
}
type Guise = 'hue' | 'mass' | 'tint';
const guises = new WeakMap<THREE.Material, Partial<Record<Guise, THREE.Material>>>(); const singles = new WeakMap<THREE.Material, THREE.Material>();
/** 同一种料子的分身。灯光一类后来才改的数跟着原来的走，着色程序也是同一份。 */
function guise(paint: THREE.Material, kind: Guise) {
  let set = guises.get(paint); if (!set) { set = {}; guises.set(paint, set); const all = set; paint.addEventListener('dispose', () => { Object.values(all).forEach((one) => one.dispose()); guises.delete(paint); }); }
  if (!set[kind]) { const own = paint.clone(); own.onBeforeCompile = paint.onBeforeCompile; const key = paint.customProgramCacheKey(); own.customProgramCacheKey = () => key; if ('emissiveIntensity' in paint) Object.defineProperty(own, 'emissiveIntensity', { get: () => (paint as THREE.MeshStandardMaterial).emissiveIntensity, set: () => {} }); set[kind] = own; if (kind === 'mass') singles.set(own, paint); }
  return set[kind]!;
}
/** 成批的分身原来是哪一份料子；不是成批的分身就没有。远处把成批的焊成一块时换回来用。 */
export const plainOf = (paint: THREE.Material) => singles.get(paint);
/** 零件自己带颜色（磨损、墙脚的暗、一根根椽子的深浅）的，用同一种料子的带色版本。 */
export function hue(paint: THREE.Material) { if ((paint as THREE.MeshStandardMaterial).vertexColors) return paint; const own = guise(paint, 'hue'); own.vertexColors = true; return own; }
/** 成批画的用成批的分身，染了色的再分开：单件、成批混用一份料子，三维库每次切换都要重新核对着色程序，几百批下来每帧多花好几毫秒。 */
export const massed = (paint: THREE.Material, tinted = false) => guise(paint, tinted ? 'tint' : 'mass');
/** 攒进 Chunk 里的一件东西：画出来以后还能挪动、藏起来。 */
export type Slot = { mesh?: THREE.InstancedMesh; index: number; matrix: THREE.Matrix4; /** 还没搭出来就先挪开、藏起来的，记着该在哪，搭的时候照着放。 */ now?: THREE.Matrix4 };
export const moveSlot = (slot: Slot, matrix: THREE.Matrix4) => { if (!slot.mesh) { slot.now = matrix.clone(); return; } slot.mesh.setMatrixAt(slot.index, matrix); slot.mesh.instanceMatrix.needsUpdate = true; };
const GONE = new THREE.Matrix4().makeScale(0, 0, 0);
export const hideSlot = (slot: Slot, gone: boolean) => moveSlot(slot, gone ? GONE : slot.matrix);
export const flatQuad = (corners: number[][], uv: number[][]) => { const [a, b, c, d] = corners; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g; };
const facadeUv = (kind: Bay | 'plain', lo = 0, hi = 1) => { const at = BAY_AT[kind] / 4; return [[at + .001, lo], [at + .249, lo], [at + .249, hi], [at + .001, hi]]; };

/** 一间墙面里的一块，朝 +z；back 是从屋里看的那一面。u、v 是这块在一间里占的左右、上下。 */
function bayPiece(chunk: Chunk, skin: Paint, at: THREE.Matrix4, [l, r, y0, y1]: number[], kind: Bay | 'plain', back: boolean, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
  const corner = (u: number, v: number) => [l + (r - l) * u, y0 + (y1 - y0) * v, 0]; const map = (u: number, v: number) => [BAY_AT[kind] / 4 + .001 + u * .248, v]; const list = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; if (back) list.reverse();
  chunk.weld(skin, flatQuad(list.map(([u, v]) => corner(u, v)), list.map(([u, v]) => map(u, v))), at);
}
/** 门扇在一间墙面贴图里占哪一块：左、右、上。 */
const holeOf = (era: Era, grand: boolean) => ((era === 'song' || era === 'ming') && grand ? [20 / 256, 236 / 256, 202 / 256] : [48 / 256, 208 / 256, 194 / 256]);
const leafShapes = new Map<string, THREE.BufferGeometry>();
/** 从墙面贴图上裁下来的半扇门，合上时和原来的墙面一模一样。门轴在 x=0。 */
function leafShape(era: Era, grand: boolean, s: 1 | -1) {
  const key = `${era}${grand}${s}`; const [u0, u1, v1] = holeOf(era, grand); const mid = (u0 + u1) / 2;
  if (!leafShapes.has(key)) { const [a, b, x0, x1] = s < 0 ? [u0, mid, 0, 1] : [mid, u1, -1, 0]; const U = (u: number) => BAY_AT.door / 4 + .001 + u * .248; const uv = [[U(a), 0], [U(b), 0], [U(b), v1], [U(a), v1]]; leafShapes.set(key, mergeGeometries([flatQuad([[x0, 0, .03], [x1, 0, .03], [x1, 1, .03], [x0, 1, .03]], uv), flatQuad([[x1, 0, -.03], [x0, 0, -.03], [x0, 1, -.03], [x1, 1, -.03]], [uv[1], uv[0], uv[3], uv[2]])])!); }
  return leafShapes.get(key)!;
}
/** 木板门扇、门钉，门轴在 x=0；s=-1 是左扇。 */
const boards = new Map<number, THREE.BufferGeometry>(); const nails = new Map<number, THREE.BufferGeometry>();
export const boardLeaf = (s: 1 | -1) => { if (!boards.has(s)) boards.set(s, boxOf(1, 1, 1, 1).translate(-s * .5, 0, 0)); return boards.get(s)!; };
/** 几块木板拼的门扇：板缝凹进去，里外两面都看得见，不是一整片平板。 */
const planks = new Map<number, THREE.BufferGeometry>();
export const plankLeaf = (s: 1 | -1) => { if (!planks.has(s)) planks.set(s, mergeGeometries([boxOf(.99, 1, .55, 1).translate(-s * .5, 0, 0), ...Array.from({ length: 5 }, (_, i) => boxOf(.19, 1, 1, 1).translate(-s * (.1 + i * .2), 0, 0))])!); return planks.get(s)!; };
const nailLeaf = (s: 1 | -1) => { if (!nails.has(s)) nails.set(s, mergeGeometries(Array.from({ length: 35 }, (_, i) => boxOf(.055, .024, .5).rotateZ(0).translate(-s * (.14 + (i % 5) * .18), .1 + Math.floor(i / 5) * .13, 0)))!); return nails.get(s)!; };
/** 一对门扇。at 是门所在墙面的位置（朝 +z），hole 是门洞左右和高低。draw 摆出一扇，返回能转动的零件。 */
export function doorPair(blocks: Blocks, at: THREE.Matrix4, [x0, x1, y0, y1]: number[], thick: number, draw: (s: 1 | -1, matrix: THREE.Matrix4) => Slot[], most = 1.75): Door {
  const wide = (x1 - x0) / 2; const pose = (s: 1 | -1, angle: number) => new THREE.Matrix4().multiplyMatrices(at, place(s < 0 ? x0 : x1, y0, 0, s < 0 ? angle : -angle, wide - .01, y1 - y0, 1));
  const leaves = ([-1, 1] as const).map((s) => { const back = pose(s, 0).invert(); return { s, slots: draw(s, pose(s, 0)).map((slot) => ({ slot, own: new THREE.Matrix4().multiplyMatrices(back, slot.matrix) })) }; });
  const e = at.elements; const mid = V((x0 + x1) / 2, y0, 0).applyMatrix4(at); const turn = Math.atan2(e[8], e[10]);
  const block = blocks.add(mid.x, mid.z, x1 - x0, thick, mid.y + y1 - y0, turn, mid.y);
  const door: Door = { x: mid.x, z: mid.z, cos: Math.cos(turn), sin: Math.sin(turn), half: wide, y: mid.y, block, open: 0, goal: 0, side: 1, most, pose, swing: (angle) => { leaves.forEach(({ s, slots }) => { const m = pose(s, angle); slots.forEach(({ slot, own }) => moveSlot(slot, new THREE.Matrix4().multiplyMatrices(m, own))); }); door.also?.forEach((one) => one(angle)); } }; return door;
}
/** 一面能进人的墙：里外两面，按间开窗开门。门洞够宽的一间装真门。blocks 里加上墙、门的挡路块。at 是墙面中点（朝 +z）。 */
export function openWall(chunk: Chunk, blocks: Blocks, skin: Paint, at: THREE.Matrix4, w: number, y0: number, y1: number, kinds: Array<Bay | 'plain'>, add: (x: number, z: number, w: number, d: number, top: number, turn: number, low: number) => void, doors: Door[], /** 走近了才搭的细件攒到这里。 */ more?: Draw[]) {
  const grand = skin === 'red'; const n = kinds.length; const bw = w / n; const [u0, u1, v1] = holeOf(chunk.era, grand); const turn = Math.atan2(at.elements[8], at.elements[10]); const base = V(0, 0, 0).applyMatrix4(at);
  const solid = (a: number, b: number, low = y0, high = y1) => { if (b - a < .02) return; const mid = V((a + b) / 2, 0, 0).applyMatrix4(at); add(mid.x, mid.z, b - a, .3, base.y + high, turn, base.y + low); };
  let from = -w / 2; const timber: Paint = grand ? 'wood' : 'dark'; const tail = grand ? '-grand' : '';
  /** 门框、窗棂：贴在画出来的门窗前面。 */
  const trim = (name: string, i: number) => { const m = new THREE.Matrix4().multiplyMatrices(at, place(-w / 2 + (i + .5) * bw, y0, 0, 0, bw, y1 - y0, 1)); if (more) more.push((bake) => bake.put(name, m)); else if (upClose()) bits(name).forEach(({ paint: own, shape }) => chunk.weld(own, shape, m)); };
  kinds.forEach((kind, i) => {
    const [l, r] = [-w / 2 + i * bw, -w / 2 + (i + 1) * bw]; const box = [l, r, y0, y1]; const [a, b, top] = [l + bw * u0, l + bw * u1, y0 + (y1 - y0) * v1];
    if (kind === 'open') { // 敞着的铺面：只有柱子和上面一条横披
      for (const back of [false, true]) bayPiece(chunk, skin, at, box, 'plain', back, 0, 1, .82, 1); solid(from, l + .1); chunk.weld('dark', boxOf(.2, y1 - y0, .22).translate(l, y0, 0), at); if (i === n - 1) { chunk.weld('dark', boxOf(.2, y1 - y0, .22).translate(r, y0, 0), at); } from = r - .1; return;
    }
    if (kind !== 'door' || b - a < .96 || top - y0 < 1.8) { for (const back of [false, true]) bayPiece(chunk, skin, at, box, kind, back); if (kind === 'window') trim(`window${tail}`, i); return; }
    for (const back of [false, true]) { bayPiece(chunk, skin, at, box, 'door', back, 0, u0); bayPiece(chunk, skin, at, box, 'door', back, u1, 1); bayPiece(chunk, skin, at, box, 'door', back, u0, u1, v1, 1); }
    for (const x of [a, b]) chunk.weld(timber, boxOf(.1, top - y0, .26).translate(x, y0, 0), at); chunk.weld(timber, boxOf(b - a + .1, .1, .26).translate((a + b) / 2, top, 0), at);
    solid(from, a); from = b; solid(a, b, top, y1);
    const fine = (s: 1 | -1) => `leaf${tail}-${s < 0 ? 'l' : 'r'}`; trim(`doorframe${tail}`, i);
    const door = doorPair(blocks, at, [a, b, y0, top], .3, (s, matrix) => [chunk.put(`leaf${grand ? '-g' : ''}${s}`, leafShape(chunk.era, grand, s), skin, matrix), ...(upClose() ? bits(fine(s)).map(({ paint: own, shape }) => chunk.put(fine(s), shape, own, matrix)) : [])]); doors.push(door); more?.push((bake) => { for (const s of [1, -1] as const) bake.leaf(door, fine(s), s); });
  });
  solid(from, w / 2);
}

/** 一段斜坡：宽 w、长 d，+z 一头上下是 [底, 顶] = near，-z 一头是 far。马道和它的矮墙都用这个。 */
export function wedge(w: number, d: number, near: [number, number], far: [number, number]) {
  const [a, b] = [w / 2, d / 2]; const u = 1 / 5; const side = (s: 1 | -1) => { const q = [[s * a, near[0], b], [s * a, far[0], -b], [s * a, far[1], -b], [s * a, near[1], b]]; const uv = q.map(([, y, z]) => [z * u, y * u]); return s > 0 ? flatQuad(q, uv) : flatQuad([...q].reverse(), [...uv].reverse()); };
  const end = (z: number, [low, top]: [number, number], s: number) => flatQuad([[-s * a, low, z], [s * a, low, z], [s * a, top, z], [-s * a, top, z]], [[0, low * u], [w * u, low * u], [w * u, top * u], [0, top * u]]);
  return mergeGeometries([side(1), side(-1), flatQuad([[-a, near[1], b], [a, near[1], b], [a, far[1], -b], [-a, far[1], -b]], [[0, 0], [w * u, 0], [w * u, d * u], [0, d * u]]), end(b, near, 1), end(-b, far, -1)])!;
}
/** 民房（长宽高都是 1，屋脊沿东西向，门朝 +z）：墙连山尖一块，屋面一块，成批摆。 */
/** 民房的屋面高度：墙顶、山尖都顶到屋面底下，不留缝。 */
const slope = (t: number) => .93 + .66 * (t * .7 + t * t * .3); const under = (z: number) => slope(1 - Math.abs(z) / .74) - .012; const eave = under(.5);
/** 民房屋顶上的瓦垄、瓦当、脊、悬鱼，走近了才有。 */
export const trimHouse = (x: number, z: number, w: number, d: number, h: number, turn: number, y = 0) => houseDetail(x, z, w, d, h, turn, slope, y);
/** 民房的墙有多高（按房高的倍数）。 */
export const EAVES = eave;
/** 人字顶底下的两片山尖和屋里看得见的顶棚：能进的房子、院门楼都用它，和远处那档的外形一样。thick 是山墙多厚，里外各一面。 */
function gableTop(chunk: Chunk, skin: Paint, at: THREE.Matrix4, w: number, d: number, h: number, thick = 0) {
  for (const s of [1, -1]) for (let i = 0; i < 4; i += 1) { const [p, q] = [s * (.5 - i * .25), s * (.25 - i * .25)]; const quad = (x: number) => [[s * x, (eave - .001) * h, p * d], [s * x, (eave - .001) * h, q * d], [s * x, under(q) * h, q * d], [s * x, under(p) * h, p * d]]; const uv = facadeUv('plain', .3, .7); chunk.weld(skin, flatQuad(quad(w / 2), uv), at); chunk.weld(skin, flatQuad(quad(w / 2 - thick).reverse(), [...uv].reverse()), at); }
  for (const f of [1, -1]) { const lining = sheet(1, 3, (u, t) => { const k = .32 + t * .68; return [(u - .5) * w * f, (slope(k) - .03) * h, f * .74 * (1 - k) * d, u, t]; }); lining.userData.slope = true; chunk.weld('under', lining, at); }
}
/** 院门楼的两片山墙：从地面砌到檐下，再接山尖。清代是青砖，早的朝代是木架抹灰（同一种平民墙面）；厚 .17 米，前后由门柱盖住。 */
export function gateSides(chunk: Chunk, at: THREE.Matrix4, w: number, d: number, h: number, thick = .17) {
  const high = eave * h; for (const s of [1, -1]) { const quad = (x: number) => [[s * x, 0, (s * d) / 2], [s * x, 0, (-s * d) / 2], [s * x, high, (-s * d) / 2], [s * x, high, (s * d) / 2]]; const uv = facadeUv('plain'); chunk.weld('shop', flatQuad(quad(w / 2), uv), at); chunk.weld('shop', flatQuad(quad(w / 2 - thick).reverse(), [...uv].reverse()), at); }
  gableTop(chunk, 'shop', at, w, d, h, thick);
}
/** 走近时换上的民房：墙有里外两面，门窗按间排，门能推开，抬头看得见梁架。屋顶还用原来的。 */
export function openHouse(chunk: Chunk, blocks: Blocks, x: number, z: number, w: number, d: number, h: number, turn: number, front: Bay[], back: Array<Bay | 'plain'>, add: Parameters<typeof openWall>[8], doors: Door[], skin: Paint = 'shop') {
  const at = place(x, 0, z, turn); const high = eave * h; const wall = (lx: number, lz: number, way: number, wide: number, kinds: Array<Bay | 'plain'>) => openWall(chunk, blocks, skin, new THREE.Matrix4().multiplyMatrices(at, place(lx, 0, lz, way)), wide, 0, high, kinds, add, doors);
  wall(0, d / 2, 0, w, front); wall(0, -d / 2, Math.PI, w, back); wall(w / 2, 0, Math.PI / 2, d, ['plain']); wall(-w / 2, 0, -Math.PI / 2, d, ['plain']);
  gableTop(chunk, skin, at, w, d, h);
  for (let i = 0; i <= front.length; i += 1) { const px = Math.max(-w / 2 + .12, Math.min(w / 2 - .12, -w / 2 + (i * w) / front.length)); chunk.weld('dark', boxOf(.16, .2, d * .98).translate(px, high - .24, 0), at); chunk.weld('dark', boxOf(.14, h * .42, .14).translate(px, high - .06, 0), at); }
  chunk.weld('dark', boxOf(w, .16, .16).translate(0, h * 1.44, 0), at); chunk.weld(chunk.era === 'ming' ? 'brick' : 'earth', boxOf(w, .05, d, 3), at);
}
export function houseShapes(front: Bay[] = ['window', 'door', 'window'], back: Bay | 'plain' = 'plain', ribs = 4.2) {
  const walls: THREE.BufferGeometry[] = [];
  front.forEach((kind, i) => { const [l, r] = [-.5 + i / front.length, -.5 + (i + 1) / front.length]; walls.push(flatQuad([[l, 0, .5], [r, 0, .5], [r, eave, .5], [l, eave, .5]], facadeUv(kind))); });
  walls.push(flatQuad([[.5, 0, -.5], [-.5, 0, -.5], [-.5, eave, -.5], [.5, eave, -.5]], facadeUv(back)));
  for (const s of [1, -1]) {
    walls.push(flatQuad([[s * .5, 0, s * .5], [s * .5, 0, -s * .5], [s * .5, eave, -s * .5], [s * .5, eave, s * .5]], facadeUv('plain')));
    for (let i = 0; i < 4; i += 1) { const [p, q] = [s * (.5 - i * .25), s * (.25 - i * .25)]; walls.push(flatQuad([[s * .5, eave - .001, p], [s * .5, eave - .001, q], [s * .5, under(q), q], [s * .5, under(p), p]], facadeUv('plain', .3, .7))); }
  }
  const roof = [1, -1].map((f) => sheet(1, 3, (u, t) => [(u - .5) * 1.13 * f, slope(t), f * .74 * (1 - t), u * ribs, t * (ribs > 6 ? .4 : 1.7)]));
  // 屋面有厚度：檐口一条边，两头山面各一条边。
  for (const f of [1, -1]) { roof.push(flatQuad([[-.565 * f, .895, f * .74], [.565 * f, .895, f * .74], [.565 * f, .93, f * .74], [-.565 * f, .93, f * .74]], [[0, .02], [ribs, .02], [ribs, .06], [0, .06]])); for (const s of [1, -1]) for (let i = 0; i < 3; i += 1) { const [a, b] = f * s > 0 ? [i / 3, (i + 1) / 3] : [(i + 1) / 3, i / 3]; roof.push(flatQuad([[s * .565, slope(a) - .05, f * .74 * (1 - a)], [s * .565, slope(b) - .05, f * .74 * (1 - b)], [s * .565, slope(b), f * .74 * (1 - b)], [s * .565, slope(a), f * .74 * (1 - a)]], [[i * .6, .14], [i * .6 + .6, .14], [i * .6 + .6, .2], [i * .6, .2]])); } }
  return { walls: mergeGeometries(walls)!, roof: mergeGeometries(roof)! };
}

/** 零件攒着：成批的按「形状 + 材料」合成一次画，大房子的零件焊成一块。一片地方一个，走远了整片不画。
 *  Blender 做的零件（walk-kit.ts 读出来的几何体）也直接交给它：
 *    chunk.put('铺子', kit.parts.铺子, 'timber', place(x, y, z, turn));  // 同样的东西摆很多份
 *    chunk.weld('stone', kit.parts.台基, place(x, y, z, turn));          // 只此一件，和别的石头焊成一块
 *  零件的贴图坐标：墙、砖、石、布不用管；木料是米，竖向顺着长；瓦 1 是 2.4 米；带 color 的会乘在料子颜色上。 */
export class Chunk {
  constructor(readonly era: Era = 'tang') {}
  private many = new Map<string, { geometry: THREE.BufferGeometry; paint: Paint; items: Array<[Slot, number?]> }>();
  private solid = new Map<Paint, THREE.BufferGeometry[]>();
  put(key: string, geometry: THREE.BufferGeometry, paintName: Paint, matrix: THREE.Matrix4, color?: number) {
    // 名字相同、料子或形状不同的要分开存，不然后来的会照先来的样子画。
    const full = `${key}|${paintName}|${geometry.id}`; if (!this.many.has(full)) this.many.set(full, { geometry, paint: paintName, items: [] });
    const { items } = this.many.get(full)!; const slot: Slot = { index: items.length, matrix }; items.push([slot, color]); return slot;
  }
  weld(paintName: Paint, geometry: THREE.BufferGeometry, matrix?: THREE.Matrix4) {
    if (geometry.userData.kit) { const [own, base] = [new THREE.BufferGeometry(), geometry]; own.setIndex(base.index!.clone()); Object.entries(base.attributes).forEach(([name, value]) => { if (['position', 'normal', 'uv', 'color', 'hold'].includes(name)) own.setAttribute(name, value.clone()); }); geometry = own; geometry.userData.grain = true; } // 零件别处还要用，焊的是一份抄本
    if (WOODY.has(paintName)) alongGrain(geometry); if (paintName === 'under') underEaves(geometry);
    if (paintName === 'stone') markBlock(geometry); if (matrix) geometry.applyMatrix4(matrix);
    if (!this.solid.has(paintName)) this.solid.set(paintName, []);
    this.solid.get(paintName)!.push(geometry);
  }
  /** 大致占哪一片：左、前、右、后。空的返回 null。 */
  span() {
    let box: [number, number, number, number] | null = null; const add = (x: number, z: number) => { box = box ? [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)] : [x, z, x, z]; };
    this.many.forEach(({ items }) => items.forEach(([slot]) => add(slot.matrix.elements[12], slot.matrix.elements[14]))); this.solid.forEach((list) => list.forEach((shape) => { const p = shape.attributes.position; add(p.getX(0), p.getZ(0)); })); return box as [number, number, number, number] | null;
  }
  /** 铺得很开的一块（整圈城墙的垛口一类）：成批的小件按位置分给各个格子，看不见的格子就不用画。 */
  scatter(home: (x: number, z: number) => Chunk) {
    this.many.forEach((from, full) => from.items.forEach((item) => { const chunk = home(item[0].matrix.elements[12], item[0].matrix.elements[14]); let mine = chunk.many.get(full); if (!mine) { mine = { ...from, items: [] }; chunk.many.set(full, mine); } item[0].index = mine.items.length; mine.items.push(item); })); this.many.clear();
  }
  /** 焊成一体的大件按位置倒进别的大块里，批次才少。 */
  pour(home: (x: number, z: number) => Chunk) { this.solid.forEach((list, name) => list.forEach((shape) => { const p = shape.attributes.position; const { solid } = home(p.getX(0), p.getZ(0)); const mine = solid.get(name); if (mine) mine.push(shape); else solid.set(name, [shape]); })); this.solid.clear(); }
  /** 把看得远的大件（焊成一体的，和 big 认的）搬到另一块去，自己只留小件。 */
  lift(to: Chunk, big: (shape: THREE.BufferGeometry, most: number) => boolean) {
    const up = new Chunk(this.era); this.many.forEach((item, full) => { let most = 0; item.items.forEach(([slot]) => { most = Math.max(most, slot.matrix.getMaxScaleOnAxis()); }); if (big(item.geometry, most)) { up.many.set(full, item); this.many.delete(full); } });
    this.solid.forEach((list, name) => up.solid.set(name, list)); this.solid.clear(); to.absorb(up);
  }
  /** 把另一块并进来，画的批次就少了。那一块的记号照样能用。 */
  absorb(other: Chunk) {
    other.many.forEach((from, full) => { const mine = this.many.get(full); if (!mine) { this.many.set(full, from); return; } from.items.forEach((item) => { item[0].index = mine.items.length; mine.items.push(item); }); });
    other.solid.forEach((list, name) => { const mine = this.solid.get(name); if (mine) list.forEach((shape) => mine.push(shape)); else this.solid.set(name, list); });
  }
  build(paints: Record<Paint, THREE.Material>) {
    const group = new THREE.Group(); const color = new THREE.Color();
    this.many.forEach(({ geometry, paint: name, items }, key) => {
      const mesh = new THREE.InstancedMesh(geometry, massed(geometry.attributes.color ? hue(paints[name]) : paints[name], items.some(([, tint]) => tint !== undefined)), items.length);
      items.forEach(([slot, tint], i) => { mesh.setMatrixAt(i, slot.now ?? slot.matrix); slot.mesh = mesh; slot.now = undefined; if (tint !== undefined) mesh.setColorAt(i, color.setHex(tint)); });
      mesh.computeBoundingSphere();
      mesh.name = key; mesh.userData.flat = key.startsWith('tuft|'); group.add(mesh);
    });
    this.solid.forEach((list, name) => { const whole = mergeGeometries(level(list))!; const mesh = new THREE.Mesh(whole, whole.attributes.color ? hue(paints[name]) : paints[name]); mesh.userData.own = true; group.add(mesh); });
    group.children.forEach((mesh) => { mesh.castShadow = !mesh.userData.flat; mesh.receiveShadow = true; });
    const ball = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere());
    return { group, ball };
  }
  /** build 的反面：挪动过的小件记住挪到了哪，显存还回去。再 build 一次还是原样。 */
  unbuild(group: THREE.Group) {
    this.many.forEach(({ items }) => items.forEach(([slot]) => { if (!slot.mesh) return; const at = new THREE.Matrix4(); slot.mesh.getMatrixAt(slot.index, at); if (!at.equals(slot.matrix)) slot.now = at; slot.mesh = undefined; }));
    group.children.forEach((mesh) => { if (mesh instanceof THREE.InstancedMesh) mesh.dispose(); else if (mesh instanceof THREE.Mesh && mesh.userData.own) mesh.geometry.dispose(); }); group.removeFromParent();
  }
}

/** 屋顶：坡面往里凹、檐角翘多少看时代。hip 四面坡（庑殿），否则两面坡（悬山）。 */
/** 和 roof 画的那片瓦一模一样的挡路块：能踩、能站。y 是檐口高度。 */
export function roofBlock(blocks: Blocks, era: Era, x: number, y: number, z: number, turn: number, w: number, d: number, h: number, hip: boolean, low = y - .3, cap = false) {
  const look = ERAS[era]; const half = hip ? Math.max(w * .04, w / 2 - (d / 2) * .86) : w / 2; const k = Math.min(1, h / 3.2);
  blocks.roof(x, z, w, d, turn, low, y + h, { eave: y, half, bend: look.dip, lift: hip ? Math.min(1.25, d * .058) * look.lift : 0, cap });
  if (!cap && k > .5) blocks.add(x, z, half * 2 + .2, .42 * k, y + h + .4 * k, turn, y + h * .7); // 正脊高出瓦面一截
}
/** 民房那种两面坡的屋面（houseShapes 的 roof，摆成 w、h、d 大小）。 */
export const tentBlock = (blocks: Blocks, x: number, y: number, z: number, turn: number, w: number, d: number, h: number, cap = false) => blocks.roof(x, z, w * 1.13, d * 1.48, turn, y + .85 * h, y + slope(1) * h, { eave: y + .93 * h, half: w * .565, bend: .3, thin: .08 * h, ceil: y + EAVES * h, cap });
export function roof(chunk: Chunk, at: THREE.Matrix4, w: number, d: number, h: number, hip: boolean, tiles: Paint = 'tile') {
  const look = ERAS[chunk.era]; const edged = tiles === JADE; if (edged) tiles = 'tile'; const tail = edged ? '-jade' : tiles === 'gold' ? '-gold' : ''; const trim: Paint = edged ? JADE : tiles === 'gold' ? 'gold' : 'ridge'; const small = h < 1.2; const built = hasBuild(); /* 有细件时粗的缩一圈，走近了正好被包在里头 */ const ends: Slot[] = [];
  const ridge = hip ? Math.max(w * .04, w / 2 - (d / 2) * .86) : w / 2; const lift = hip ? Math.min(1.25, d * .058) * look.lift : .1 * look.lift; const unit = 2.4;
  const rise = (t: number, s: number) => h * (t * (1 - look.dip) + t * t * look.dip) + lift * Math.abs(s) ** 6 * (1 - t) ** 2;
  const half = (t: number) => w / 2 + (ridge - w / 2) * t; const edge = small ? .09 : .13; /* 檐口只露一条连檐，太厚了瓦当就像坐在木板上，椽子也看不见 */
  for (const f of [1, -1]) chunk.weld(tiles, sheet(hip ? 12 : 2, small ? 2 : 4, (u, t) => { const s = (u * 2 - 1) * f; return [s * half(t), rise(t, s), (f * d * (1 - t)) / 2, (s * half(t)) / unit, (t * Math.hypot(d / 2, h)) / unit]; }), at);
  // 檐口有厚度：瓦当和椽头那一条边。
  // 剪边：檐口往上两三尺换成琉璃，贴着头一格坡面铺。
  const rim = edged ? Math.min(.24, .8 / Math.hypot(d / 2, h)) : 0; if (edged) { const low = (t: number, s: number) => rise(0, s) + ((rise(.25, s) - rise(0, s)) * t) / .25 + .02;
    for (const f of [1, -1]) { chunk.weld(JADE, sheet(hip ? 12 : 2, 1, (u, v) => { const [s, t] = [(u * 2 - 1) * f, v * rim]; return [s * half(t), low(t, s), (f * d * (1 - t)) / 2, u, v]; }), at); if (hip) chunk.weld(JADE, sheet(8, 1, (u, v) => { const [s, t] = [-(u * 2 - 1) * f, v * rim]; return [f * half(t), low(t, s), (s * d * (1 - t)) / 2, u, v]; }), at); } }
  for (const f of [1, -1]) chunk.weld(trim, sheet(hip ? 12 : 1, 1, (u, t) => { const s = (u * 2 - 1) * f; return [(s * w) / 2, rise(0, s) - edge * (1 - t), (f * d) / 2, u, t]; }), at);
  if (hip) for (const f of [1, -1]) {
    chunk.weld(tiles, sheet(8, 4, (u, t) => { const s = -(u * 2 - 1) * f; return [f * half(t), rise(t, s), (s * d * (1 - t)) / 2, (s * d * (1 - t)) / 2 / unit, (t * Math.hypot(w / 2 - ridge, h)) / unit]; }), at);
    chunk.weld(trim, sheet(8, 1, (u, t) => { const s = -(u * 2 - 1) * f; return [(f * w) / 2, rise(0, s) - edge * (1 - t), (s * d) / 2, u, t]; }), at);
  } else if (!small) for (const f of [1, -1]) { // 山面：墙一直砌到屋面底下，外面钉搏风板
    const x = f * (w / 2 - .6); for (let i = 0; i < 4; i += 1) { const [p, q] = [f * (1 - i / 2), f * (.5 - i / 2)]; const top = (s: number) => rise(1 - Math.abs(s), 0) - .04; chunk.weld('red', flatQuad([[x, -.04, (p * d * .84) / 2], [x, -.04, (q * d * .84) / 2], [x, Math.max(-.03, top(q * .84)), (q * d * .84) / 2], [x, Math.max(-.03, top(p * .84)), (p * d * .84) / 2]], facadeUv('plain', .3, .7)), at); }
    for (const g of [1, -1]) chunk.weld('wood', sheet(3, 1, (u, t) => { const k = f * g > 0 ? u : 1 - u; return [(f * w) / 2, rise(k, 0) - .34 * (1 - t), (g * d * (1 - k)) / 2, u, t]; }), at);
  }
  // 檐底跟着檐角一起翘。
  const lining = small ? new THREE.PlaneGeometry(w * .985, d * .985).rotateX(Math.PI / 2).translate(0, -.02, 0) : sheet(hip ? 10 : 1, hip ? 6 : 1, (u, v) => { const [s, t] = [u * 2 - 1, v * 2 - 1]; return [(s * w * .99) / 2, lift * Math.abs(s * t) ** 6 - edge * .8, (t * d * .99) / 2, u, v]; }); lining.userData.slope = !hip; chunk.weld('under', lining, at);
  const k = Math.min(1, h / 3.2);
  chunk.weld(trim, boxOf(ridge * 2 + .2, (built ? .45 : .5) * k, (built ? .34 : .42) * k).translate(0, h - .1 * k, 0), at);
  if (built) { if (hip && ridge >= w * .08) for (const s of [1, -1]) bits(`end${tail}~far`).forEach(({ paint: own, shape }) => ends.push(chunk.put('end', shape, own, new THREE.Matrix4().multiplyMatrices(at, place(s * ridge, h, 0, s > 0 ? 0 : Math.PI, k, k, k))))); roofDetail(at, { w, d, h, hip, ridge, rise, tail, rim, era: chunk.era, small }, ends); }
  if (!hip) return;
  if (ridge < w * .08) chunk.weld('gold', bare(new THREE.SphereGeometry(.55 * Math.max(.6, k), 10, 8)).translate(0, h + .75 * k, 0), at); // 攒尖顶上的宝顶
  for (const sx of [1, -1]) {
    if (ridge >= w * .08 && !built) {
      // 正脊两头：汉代只是略高的瓦头，南北朝到唐是往里卷的鸱尾，宋以后是张口咬脊的吻兽。
      if (look.ridge === 'plain') chunk.weld(trim, boxOf(.5 * k, .85 * k, .5 * k).translate(sx * ridge, h - .1 * k, 0), at);
      if (look.ridge === 'owl') chunk.weld(trim, new THREE.TorusGeometry(.62 * k, .24 * k, 5, 8, Math.PI * .75).rotateY(sx > 0 ? Math.PI : 0).translate(sx * (ridge - .1), h + .42 * k, 0), at);
      if (look.ridge === 'beast') { chunk.weld(trim, boxOf(.95 * k, 1.25 * k, .4 * k).translate(sx * (ridge - .2), h, 0), at); chunk.weld(trim, new THREE.TorusGeometry(.28 * k, .2 * k, 5, 7, Math.PI * .8).rotateY(sx > 0 ? 0 : Math.PI).translate(sx * (ridge - .12), h + 1.12 * k, 0), at); }
    }
    for (const sz of [1, -1]) {
      chunk.weld(trim, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 6 }, (_, i) => V(sx * half(i / 5), rise(i / 5, 1) + .12 * k, (sz * d * (1 - i / 5)) / 2))), 8, (built ? .13 : .17) * k, 5), at);
      if (chunk.era === 'ming' && !small && !built) for (let q = 1; q < 5; q += 1) { const t = q * .055; chunk.weld(trim, boxOf(.2, .42, .2).translate(sx * half(t), rise(t, 1) + .2 * k, (sz * d * (1 - t)) / 2), at); } // 檐角一排小兽
    }
  }
}

/** 一朵斗拱：大斗、横拱、小斗，再往外挑。底面在 y=0，朝 +z 挑出，尺寸按 1 米算。 */
function bracketShape({ heads, out }: EraLook['set']) {
  const parts = [boxOf(.42, .26, .42)];
  for (let level = 0; level < out; level += 1) { const [y, z, wide] = [.26 + level * .36, level * .34, 1.15 + level * .25]; parts.push(boxOf(wide, .2, .2).translate(0, y, z)); if (out > 1) parts.push(boxOf(.2, .2, .6 + level * .5).translate(0, y, z * .5 + .2)); for (let i = 0; i < heads; i += 1) parts.push(boxOf(.24, .16, .26).translate((i / (heads - 1) - .5) * (wide - .24), y + .2, z)); }
  return mergeGeometries(parts.map(alongGrain))!;
}
const brackets = new Map<Era, THREE.BufferGeometry>();
const bracket = (era: Era) => { if (!brackets.has(era)) brackets.set(era, bracketShape(ERAS[era].set)); return brackets.get(era)!; };

type Kitted = (name: string, lx: number, ly: number, lz: number, way?: number, sx?: number, sy?: number, sz?: number, uv?: { u?: number; v?: number }) => void;
/** 台基四面贴的石作：唐以前的隔身版柱，宋以后高台用须弥座，别的是平砌。w、d 是台基多宽多深，y 是底。 */
export function plinth(kit: Kitted, era: Era, w: number, d: number, high: number, y = 0) {
  const name = high < .5 || era === 'han' ? 'plinth-plain' : era === 'jin' || era === 'tang' ? 'plinth-tang' : high > .75 ? 'plinth-xumi' : 'plinth-plain';
  for (let side = 0; side < 4; side += 1) { const [long, out] = side % 2 ? [d, w / 2] : [w, d / 2]; const way = (side * Math.PI) / 2; const n = Math.max(1, Math.round(long / 1.1)); for (let i = 0; i < n; i += 1) { const x = -long / 2 + ((i + .5) * long) / n; kit(name, x * Math.cos(way) + out * Math.sin(way), y, -x * Math.sin(way) + out * Math.cos(way), way, long / n, high + .012, 1); } }
}
/** 一溜台阶的细件：前沿磨圆的踏步，两边斜着的垂带石。(lx, lz) 是贴着台基那一头的中点，朝 way 方向往下走 run 米。 */
export function flight(kit: Kitted, lx: number, lz: number, way: number, wide: number, run: number, low: number, high: number, count: number) {
  const [s, c] = [Math.sin(way), Math.cos(way)]; const rise = (high - low) / count; const deep = run / count;
  for (let q = 0; q < count; q += 1) kit('step', lx + s * (q * deep + .012), low + (count - 1 - q) * rise + .012, lz + c * (q * deep + .012), way, wide + .01, rise, deep);
  for (const f of [1, -1]) { const off = f * (wide / 2 + .1); kit('slope', lx + c * off, low, lz - s * off, way, 1, high - low, run + .1); }
}
type HallOption = { bays?: number; front?: (i: number, n: number) => Bay; hip?: boolean; base?: number; over?: number; tiers?: number; paint?: 'red' | 'shop'; columns?: boolean; tiles?: Paint; /** 前后两面一样（城楼）。 */ both?: boolean; /** 屋里摆什么。 */ room?: Room; /** 只能站上去，不能进屋（角楼、台上的楼）。 */ shell?: boolean };
export type Room = 'tower' | 'throne' | 'office' | 'temple' | 'home' | 'shop' | 'none';
/** 开间取单数，正中一间开门。 */
const oddBays = (w: number) => 2 * Math.max(0, Math.round((w / 4.2 - 1) / 2)) + 1;
/** 一座殿：台基、按间分的墙面、檐柱、斗拱、屋顶；tiers 是重檐层数。 */
export function hall(chunk: Chunk, blocks: Blocks | null, x: number, y: number, z: number, w: number, d: number, h: number, turn = 0, { bays, front, hip = true, base = .6, over = 1.9, tiers = 1, paint: skin = 'red', columns = true, tiles = 'tile', both = false, room = 'office', shell = false }: HallOption = {}) {
  const at = place(x, y, z, turn); const n = bays ?? oddBays(w); const wide = Math.max(1, Math.round(n * .36) | 1); const faceOf = front ?? ((i: number) => (Math.abs(i - (n - 1) / 2) <= (wide - 1) / 2 ? 'door' : 'window'));
  const look = ERAS[chunk.era]; const { size, out, between } = look.set; const deep = columns ? (.26 + out * .36) * size : .3;
  if (base) chunk.weld('stone', boxOf(w + over * 1.3, base, d + over * 1.3, 4), at);
  const more: Draw[] = []; const dous: Slot[] = []; const built = hasBuild(); const thin = built ? .88 : 1; const kit = (name: string, lx: number, ly: number, lz: number, way = 0, sx = 1, sy = 1, sz = 1, uv?: { u?: number; v?: number }) => { if (!built) return; const m = new THREE.Matrix4().multiplyMatrices(at, place(lx, ly, lz, way, sx, sy, sz)); more.push((bake) => bake.put(name, m, uv)); };
  if (base > .25) plinth(kit, chunk.era, w + over * 1.3, d + over * 1.3, base);
  let [top, ww, dd] = [base, w, d];
  for (let t = 0; t < tiers; t += 1) {
    const tall = t ? h * .5 : h; const bw = ww / n; const sides = Math.max(1, Math.round(dd / 4.2)); const sw = dd / sides; /** 高台上的殿，后门只开在有踏道的那几间，免得推门就是悬崖。 */ const backDoor = (i: number) => base > 2 && (chunk.era === 'song' || chunk.era === 'ming' ? [-.22, 0, .22] : [-.22, .22]).some((k) => Math.abs((i + .5) * bw - ww / 2 - k * w) < bw * .55); const enter = blocks && !shell && !t && w > 5 && d > 3.2;
    if (enter) { // 最下面一层人能进：墙有里外两面，门能推开
      const add = (...spec: [number, number, number, number, number, number, number]) => { blocks.add(...spec); }; const side: Bay | 'plain' = chunk.era === 'song' || chunk.era === 'ming' ? 'plain' : 'window'; const list = Array.from({ length: n }, (_, i) => faceOf(i, n));
      const wall = (lx: number, lz: number, way: number, wide: number, kinds: Array<Bay | 'plain'>) => openWall(chunk, blocks, skin, new THREE.Matrix4().multiplyMatrices(at, place(lx, 0, lz, way)), wide, top, top + tall, kinds, add, blocks.doors, built ? more : undefined);
      wall(0, dd / 2, 0, ww, list); wall(0, -dd / 2, Math.PI, ww, [...list].reverse().map((kind, i) => (kind === 'door' && (both || backDoor(i)) ? 'door' : chunk.era === 'ming' ? 'plain' : 'window')));
      wall(ww / 2, 0, Math.PI / 2, dd, Array.from({ length: sides }, () => side)); wall(-ww / 2, 0, -Math.PI / 2, dd, Array.from({ length: sides }, () => side));
      if (!columns) chunk.weld('under', new THREE.PlaneGeometry(ww, dd).rotateX(Math.PI / 2).translate(0, top + tall - .02, 0), at);
      if (dd > 7) for (let i = 1; i < n; i += 1) for (const f of [1, -1]) { const [px, pz] = [-ww / 2 + i * bw, f * dd * .23]; chunk.weld('wood', new THREE.CylinderGeometry(.24, .26, tall, 9, 1, true).translate(px, top + tall / 2, pz), at); chunk.weld('stone', new THREE.CylinderGeometry(.36, .4, .12, 10).translate(px, top + .06, pz), at); const spot = V(px, 0, pz).applyMatrix4(at); blocks.add(spot.x, spot.z, .5, .5, y + top + tall, turn, y + top); }
      furnish(chunk, room, at, top, ww, dd, (lx, lz, bw1, bd, high, low = 0) => { const spot = V(lx, 0, lz).applyMatrix4(at); blocks.add(spot.x, spot.z, bw1, bd, y + top + high, turn, y + top + low); });
      blocks.add(x, z, ww, dd, y + top + tall + deep, turn, y + top + tall); // 天花
    } else if (blocks) blocks.add(x, z, ww, dd, y + top + tall + deep, turn, y + top);
    for (let i = 0; i < (enter ? 0 : n); i += 1) {
      const [l, r] = [-ww / 2 + i * bw, -ww / 2 + (i + 1) * bw];
      chunk.weld(skin, flatQuad([[l, top, dd / 2], [r, top, dd / 2], [r, top + tall, dd / 2], [l, top + tall, dd / 2]], facadeUv(faceOf(i, n))), at);
      chunk.weld(skin, flatQuad([[r, top, -dd / 2], [l, top, -dd / 2], [l, top + tall, -dd / 2], [r, top + tall, -dd / 2]], facadeUv(both ? faceOf(i, n) : faceOf(i, n) === 'door' && backDoor(i) ? 'door' : chunk.era === 'ming' ? 'plain' : 'window')), at);
      if (skin === 'red' || skin === 'shop') for (const f of [1, -1]) { const kind = f > 0 || both ? faceOf(i, n) : faceOf(i, n) === 'door' && backDoor(i) ? 'door' : chunk.era === 'ming' ? 'plain' : 'window'; const tail = skin === 'red' ? '-grand' : ''; if (kind === 'window' || kind === 'door') kit(`${kind === 'door' ? 'doorframe' : 'window'}${tail}`, (l + r) / 2, top, (f * dd) / 2, f > 0 ? 0 : Math.PI, bw, tall); if (kind === 'door') { const [u0, u1, v1] = holeOf(chunk.era, skin === 'red'); for (const s of [-1, 1]) kit(`leaf${tail}-${s < 0 ? 'l' : 'r'}`, (l + r) / 2 + s * ((u1 - u0) / 2) * bw * 1, top, f * (dd / 2 + .02), f > 0 ? 0 : Math.PI, ((u1 - u0) / 2) * bw, tall * v1); } }
    }
    if (!enter) for (const f of [1, -1]) for (let i = 0; i < sides; i += 1) { const [p, q] = [f * (dd / 2 - i * sw), f * (dd / 2 - (i + 1) * sw)]; chunk.weld(skin, flatQuad([[(f * ww) / 2, top, p], [(f * ww) / 2, top, q], [(f * ww) / 2, top + tall, q], [(f * ww) / 2, top + tall, p]], facadeUv(chunk.era === 'song' || chunk.era === 'ming' ? 'plain' : 'window')), at); }
    if (columns) {
      let turn1 = 0; const set = (px: number, pz: number, way: number, scale = size) => { const green = chunk.era === 'ming' && (turn1 += 1) % 2 === 0; /* 青绿间着刷 */ dous.push(chunk.put(`dou-${chunk.era}`, bracket(chunk.era), green ? VERDANT : 'dou', new THREE.Matrix4().multiplyMatrices(at, place(px, top + tall, pz, way, scale, scale, scale)))); kit(green ? 'dou-green' : 'dou', px, top + tall, pz, way, scale, scale, scale); }; const post = (px: number, pz: number) => { kit('column', px, top, pz, 0, 1, tall, 1, { v: tall }); if (!t) kit('footing', px, top, pz); };
      for (const f of [1, -1]) for (let i = 0; i <= n; i += 1) {
        const px = -ww / 2 + i * bw; chunk.weld('wood', new THREE.CylinderGeometry(.2 * thin, .23 * thin, tall, 7, 1, true).translate(px, top + tall / 2, f * (dd / 2 + .05)), at); post(px, f * (dd / 2 + .05)); set(px, f * (dd / 2 + .05), f > 0 ? 0 : Math.PI);
        if (i < n) for (let q = 1; q <= between; q += 1) set(px + (q * bw) / (between + 1), f * (dd / 2 + .05), f > 0 ? 0 : Math.PI);
      }
      for (const f of [1, -1]) for (let i = 0; i <= sides; i += 1) { const pz = -dd / 2 + i * sw; if (i && i < sides) { chunk.weld('wood', new THREE.CylinderGeometry(.2 * thin, .23 * thin, tall, 7, 1, true).translate(f * (ww / 2 + .05), top + tall / 2, pz), at); post(f * (ww / 2 + .05), pz); } if (i && i < sides) set(f * (ww / 2 + .05), pz, (f * Math.PI) / 2); if (i < sides) for (let q = 1; q <= between; q += 1) set(f * (ww / 2 + .05), pz + (q * sw) / (between + 1), (f * Math.PI) / 2); }
      for (const f of [1, -1]) { kit('lintel', 0, top + tall, (f * dd) / 2, f > 0 ? 0 : Math.PI, ww, 1, 1, { v: ww }); kit('lintel', (f * ww) / 2, top + tall, 0, (f * Math.PI) / 2, dd, 1, 1, { v: dd }); if (chunk.era === 'ming') { for (let i = 0; i < n; i += 1) kit('fresco', -ww / 2 + (i + .5) * bw, top + tall, (f * dd) / 2, f > 0 ? 0 : Math.PI, bw); for (let i = 0; i < sides; i += 1) kit('fresco', (f * ww) / 2, top + tall, -dd / 2 + (i + .5) * sw, (f * Math.PI) / 2, sw); } if (chunk.era === 'jin' || chunk.era === 'tang') { for (let i = 0; i < n; i += 1) kit('renzi', -ww / 2 + (i + .5) * bw, top + tall, (f * dd) / 2, f > 0 ? 0 : Math.PI, 1.2, deep, 1); for (let i = 0; i < sides; i += 1) kit('renzi', (f * ww) / 2, top + tall, -dd / 2 + (i + .5) * sw, (f * Math.PI) / 2, 1.2, deep, 1); } }
      // 斗拱后面的墙补到檐下。
      chunk.weld(chunk.era === 'ming' ? 'dou' : 'white', boxOf(ww - .1, deep, dd - .1).translate(0, top + tall, 0), at);
    }
    top += tall + deep;
    const last = t === tiers - 1; const high = last ? (dd + over * 2) * look.rise : dd * .17;
    roof(chunk, new THREE.Matrix4().multiplyMatrices(at, place(0, top, 0)), ww + over * 2, dd + over * 2, high, hip, tiles);
    if (blocks) roofBlock(blocks, chunk.era, x, y + top, z, turn, ww + over * 2, dd + over * 2, high, hip);
    top += high * (last ? 1 : .72); ww *= .82; dd *= .74;
  }
  if (blocks) {
    const plinth1 = blocks.add(x, z, w + over * 1.3, d + over * 1.3, y + base, turn, y); if (!both && !shell && y < 3) plinth1.hall = y + top; // 殿自己记着正面朝哪边
    // 台基前面的台阶：两边另有大台阶的（base 高过 1.9）不加。
    if (!shell && base > .35 && (base < 1.9 || w <= 20)) for (const f of base > 1.3 ? [1, -1] : [1]) { const [run, count, wide1] = [base * 1.7, Math.max(2, Math.round(base / .18)), Math.min(w, Math.max(2.6, (w / n) * wide))]; const lz = f * (d / 2 + over * .65 + run / 2); for (let q = 0; q < count; q += 1) chunk.weld('stone', boxOf(wide1, (base * (count - q)) / count, run / count, 4).translate(0, 0, lz + f * (-run / 2 + ((q + .5) * run) / count)), at); if (built) flight(kit, 0, lz - (f * run) / 2, f > 0 ? 0 : Math.PI, wide1, run, 0, base, count); const spot = V(0, 0, lz).applyMatrix4(at); blocks.add(spot.x, spot.z, wide1, run, y + base, turn + (f > 0 ? 0 : Math.PI), y, true); }
  }
  if (built) detailAll(x, z, Math.hypot(w, d) / 2, more, dous);
  return y + top;
}

type Seat = (lx: number, lz: number, w: number, d: number, high: number, low?: number) => void;
/** 屋里的陈设。唐以前席地坐，用矮榻、矮几；宋以后用高桌椅。y 是地面高，w、d 是屋里宽深，门朝 +z。都是示意。 */
export function furnish(chunk: Chunk, room: Room, at: THREE.Matrix4, y: number, w: number, d: number, seat: Seat, random = seeded(Math.round(Math.abs(at.elements[12] * 31 + at.elements[14] * 17)) + 7)) {
  if (room === 'none') return; const high = chunk.era === 'song' || chunk.era === 'ming';
  const box = (lx: number, ly: number, lz: number, bw: number, bh: number, bd: number, color: number, turn = 0) => chunk.put('piece', boardBox(), 'timber', new THREE.Matrix4().multiplyMatrices(at, place(lx, y + ly, lz, turn, bw, bh, bd)), color);
  const [dark, red, mat, cloth] = [high ? 0x4a2c1c : 0x3c2a20, 0x8a3226, 0xc4ad74, [0x9a4a3a, 0x4f6b78, 0x7d8550, 0xb98a42][Math.floor(random() * 4)]];
  const table = (lx: number, lz: number, bw: number, bd: number, tall: number, color = dark) => { box(lx, tall - .06, lz, bw, .06, bd, color); for (const a of [1, -1]) for (const b of [1, -1]) box(lx + a * (bw / 2 - .06), 0, lz + b * (bd / 2 - .06), .07, tall - .06, .07, color); seat(lx, lz, bw, bd, tall); };
  const shelf = (lx: number, lz: number, bw: number, goods: number[], tall = 1.9) => { for (const a of [1, -1]) box(lx + (a * bw) / 2, 0, lz, .06, tall, .4, dark); for (let k = 0; k < 4; k += 1) { const ly = .12 + (k * (tall - .3)) / 3; box(lx, ly, lz, bw, .05, .4, dark); if (k < 3) for (let gx = -bw / 2 + .2; gx < bw / 2 - .12; gx += .22 + random() * .1) if (random() < .82) { const s = .12 + random() * .22; box(lx + gx, ly + .05, lz + .02, .15, s, .24, goods[Math.floor(random() * goods.length)]); } } seat(lx, lz, bw, .45, tall); };
  if (room === 'throne') { // 正中高台，屏风在后，宝座在前
    const wide = Math.min(8, w * .3); const back = -d * .22; for (let q = 0; q < 3; q += 1) { const s = 1 - q * .12; box(0, q * .22, back, wide * s, .22, d * .3 * s, q % 2 ? 0x8a6a3a : red); seat(0, back, wide * s, d * .3 * s, (q + 1) * .22); }
    const top = .66; for (let k = -1; k <= 1; k += 1) box(k * wide * .24, top, back - d * .09 + Math.abs(k) * .1, wide * .24, k ? 2 : 2.3, .1, k ? 0x6d3a24 : 0xb8893a, -k * .16); seat(0, back - d * .09, wide * .72, .3, top + 2.2);
    if (high) { box(0, top, back, 1.7, .5, .9, 0xc9973f); box(0, top + .5, back - .4, 1.7, .85, .1, 0xc9973f); for (const s of [1, -1]) box(s * .82, top + .5, back, .08, .36, .85, 0xc9973f); seat(0, back, 1.7, .9, top + .5); }
    else { box(0, top, back, 2.2, .36, 1.2, dark); box(0, top + .36, back, 2.1, .05, 1.1, mat); box(0, top + .41, back + .75, 1.2, .3, .3, red); seat(0, back, 2.2, 1.2, top + .36); }
    for (const s of [1, -1]) { box(s * (wide * .5 + .5), 0, back + d * .12, .5, .9, .5, 0x6f7a5c); box(s * (wide * .5 + .5), .9, back + d * .12, .34, .3, .34, 0x9a7a3c); seat(s * (wide * .5 + .5), back + d * .12, .5, .5, 1.2); }
    return;
  }
  if (room === 'tower') { // 城楼：一头架着大鼓，一头排着长枪，都靠边，不挡前后两道门
    const px = -Math.max(2.4, w * .34); for (const a of [1, -1]) for (const b of [1, -1]) box(px + a * .62, 0, b * .5, .12, 1.05, .12, dark); box(px, .72, 0, 1.36, .1, 1.1, dark); chunk.put('war-drum', drumShape(), 'timber', new THREE.Matrix4().multiplyMatrices(at, place(px, y + 1.5, 0)), red); for (const f of [1, -1]) chunk.put('war-skin', skinShape(), 'tint', new THREE.Matrix4().multiplyMatrices(at, place(px + f * .56, y + 1.5, 0)), 0xd9c69a); seat(px, 0, 1.4, 1.5, 2.2);
    const qx = Math.max(2.4, w * .34); for (const a of [1, -1]) { box(qx, 0, a * 1.2, .14, 1.35, .14, dark); } for (const h of [.35, 1.2]) box(qx, h, 0, .1, .1, 2.5, dark); for (let k = -4; k <= 4; k += 1) { box(qx + .12, .05, k * .26, .05, 2.5, .05, 0x7a5a38); box(qx + .12, 2.55, k * .26, .03, .3, .09, 0x9a9c98); } seat(qx, 0, .5, 2.6, 2.6); return;
  }
  if (room === 'temple') { table(0, -d * .16, Math.min(3.4, w * .4), .8, 1, red); box(0, 1, -d * .16, .5, .32, .4, 0x7a6a3a); for (const s of [1, -1]) { box(s * .9, 1, -d * .16, .09, .5, .09, 0xd8c8a2); box(s * Math.min(w * .3, 3), 1.4, -d * .3, .5, 1.6, .03, cloth); } box(0, 0, -d * .36, Math.min(4, w * .5), .8, .9, 0x6d3a24); seat(0, -d * .36, Math.min(4, w * .5), .9, .8); for (const s of [-1, 0, 1]) box(s * 1.1, 0, d * .06, .6, .1, .6, 0xb98a42); return; }
  if (room === 'shop' && hasProps()) { furnished(chunk, room, at, y, w, d, seat, high, random); return; }
  if (room === 'shop') { shelf(-w * .32, -d / 2 + .4, w * .32, [0xa65a34, 0xd3b06a, 0x6d7f86, 0xb9835a, 0x8a4a3a, 0xc8c0a0]); shelf(w * .32, -d / 2 + .4, w * .32, [0x35606e, 0xa3392c, 0xc99a3f, 0x6d7d4a, 0xd9c9a3]); const cw = w * .36; box(-w / 2 + cw / 2 + .3, 0, -d * .06, cw, high ? .95 : .6, .6, 0x6b4a34); seat(-w / 2 + cw / 2 + .3, -d * .06, cw, .6, high ? .95 : .6); for (let k = 0; k < 4; k += 1) box(-w / 2 + .6 + k * cw * .22, high ? .95 : .6, -d * .06, .22, .1 + random() * .16, .26, [0xa65a34, 0xd3b06a, 0x6d7f86][k % 3]); for (let k = 0; k < 3; k += 1) { box(w / 2 - .5, 0, -d * .2 + k * .7, .5, .55 + random() * .3, .5, 0xb99f70); } seat(w / 2 - .5, -d * .2 + .7, .5, 2, .7); return; }
  if (hasProps() && (room === 'home' || room === 'office')) { furnished(chunk, room, at, y, w, d, seat, high, random); return; }
  const deep = d / 2 - .25;
  if (room === 'home') {
    const [bed, bw1] = [high ? .52 : .32, Math.min(2.1, w * .3)]; const bx = -w / 2 + bw1 / 2 + .2; box(bx, 0, -deep + .7, bw1, bed, 1.35, chunk.era === 'ming' ? 0x8d857a : dark); box(bx, bed, -deep + .7, bw1 - .1, .05, 1.25, mat); box(bx - bw1 * .28, bed + .05, -deep + .75, bw1 * .36, .16, 1.05, cloth); seat(bx, -deep + .7, bw1, 1.35, bed);
    if (chunk.era === 'song') { for (const a of [1, -1]) box(bx + (a * bw1) / 2, 0, -deep + .1, .07, 1.9, .07, dark); box(bx, bed, -deep + .06, bw1, .5, .05, dark); }
    if (w > 6.5) table(w * .1, -d * .1, 1.2, .7, high ? .76 : .34); if (w > 6.5) for (const s of [1, -1]) if (high) { box(w * .1 + s * .95, 0, -d * .1, .36, .44, .36, dark); seat(w * .1 + s * .95, -d * .1, .36, .36, .44); } else box(w * .1 + s * .95, 0, -d * .1, .62, .05, .62, mat);
    if (w > 6.5) for (const [k, s] of [[0, .16], [1, .1]]) box(w * .1 + (k - .5) * .5, high ? .76 : .34, -d * .1, s, .12, s, 0xb58a56);
    box(w / 2 - .6, 0, -deep + .3, .95, .55, .5, 0x6d3a24); seat(w / 2 - .6, -deep + .3, .95, .5, .55); box(w / 2 - .6, .55, -deep + .3, .6, .22, .36, cloth);
    if (d > 3.8) { box(w / 2 - .62, 0, d * .16, .85, .68, .85, 0x9a8a6c); box(w / 2 - .62, .68, d * .16, .5, .12, .5, 0x2a2421); seat(w / 2 - .62, d * .16, .85, .85, .75); }
    return;
  }
  // 官署厢房：靠后墙一排书架，前面摆案子。
  if (w > 6) for (const s of [1, -1]) shelf(s * w * .3, -deep + .1, Math.min(2.6, w * .26), [0xc9b98e, 0xb8a474, 0x8a6a4a, 0xd8cca8], 1.8);
  const count = Math.max(1, Math.min(4, Math.floor(w / 5))); for (let i = 0; i < count; i += 1) { const lx = (i - (count - 1) / 2) * (w / count) + (count % 2 ? 1.3 : 0); if (Math.abs(lx) > w / 2 - 1) continue; const lz = -d * .1; table(lx, lz, 1.5, .62, high ? .78 : .36); box(lx - .3, high ? .78 : .36, lz, .4, .04, .3, 0xe6dcc0); box(lx + .35, high ? .78 : .36, lz, .14, .1, .1, 0x231d1a); if (high) { box(lx, 0, lz - .7, .5, .46, .46, dark); box(lx, .46, lz - .9, .5, .55, .05, dark); seat(lx, lz - .7, .5, .46, .46); } else box(lx, 0, lz - .75, .8, .06, .8, mat); }
}
/** 同样几种屋子，用 Blender 做的家具来摆。挡路的大小照家具的实际尺寸。 */
function furnished(chunk: Chunk, room: 'home' | 'office' | 'shop', at: THREE.Matrix4, y: number, w: number, d: number, seat: Seat, high: boolean, random: () => number) {
  const set = (name: string, lx: number, lz: number, turn = 0, ly = 0, s = 1) => setProp(chunk, name, new THREE.Matrix4().multiplyMatrices(at, place(lx, y + ly, lz, turn, s, s, s)), { close: true }); const back = -d / 2 + .15; const pickOf = (list: string[]) => list[Math.floor(random() * list.length)];
  if (room === 'shop') {
    for (const s of [1, -1]) { const n = Math.max(1, Math.floor((w * .42) / 1.62)); for (let k = 0; k < n; k += 1) { const lx = s * (w / 2 - .95 - k * 1.62); set(s > 0 ? 'rack-pots' : pickOf(['rack-pots', 'rack-books']), lx, back + .25); seat(lx, back + .25, 1.55, .42, 1.75); } }
    const cx = -w / 2 + 1.35; const cz = -d * .04; if (high) { set('counter', cx, cz); seat(cx, cz, 1.88, .62, .95); set('dishes', cx - .5, cz, 0, .95); set('bottle', cx + .3, cz, 0, .95); set('bottle', cx + .52, cz + .06, 1, .95); } else { set('table-low', cx, cz, 0, 0, 1.3); seat(cx, cz, 1.25, .72, .45); set('dishes', cx, cz, 0, .447); }
    if (random() < .5) { set('cloth-hung', w / 2 - .5, -d * .02, -Math.PI / 2); seat(w / 2 - .5, -d * .02, .5, 1.9, 1.78); } else for (let k = 0; k < 3; k += 1) { set(pickOf(['sack-open', 'vat', 'basket-fruit', 'basket-greens', 'jar']), w / 2 - .55, -d * .2 + k * .85, random() * 3); if (!k) seat(w / 2 - .55, -d * .2 + .85, .7, 2.3, .55); }
    return;
  }
  if (room === 'home') {
    const wide = high ? 2.05 : 2; const bx = -w / 2 + wide / 2 + .2; const bz = back + .72; set(high ? 'bed' : 'couch-low', bx, bz); seat(bx, bz, wide, high ? 1.3 : 1.1, high ? .52 : .36); if (!high && w > 5) set('screen-low', bx + .1, back + .12, 0, 0, .95);
    if (w > 6.5) { const [tx, tz] = [w * .1, -d * .1]; set(high ? 'table' : 'table-low', tx, tz); seat(tx, tz, .96, high ? .96 : .56, high ? .8 : .35); set('dishes', tx, tz, 1, high ? .8 : .345); for (const s of [1, -1]) if (high) { set(random() < .5 ? 'stool' : 'chair', tx + s * .85, tz, (-s * Math.PI) / 2); seat(tx + s * .85, tz, .4, .4, .45); } else set('seat-mat', tx + s * .95, tz, (-s * Math.PI) / 2); }
    const rx = w / 2 - .95; set('rack-pots', rx, back + .25); seat(rx, back + .25, 1.55, .42, 1.75);
    if (d > 3.8) { set('vat', w / 2 - .62, d * .16); seat(w / 2 - .62, d * .16, .9, .9, .7); set('jar', w / 2 - .5, d * .16 - .75); if (random() < .6) set('basket', w / 2 - 1.3, d * .2, random() * 3); } return;
  }
  const racks = Math.max(1, Math.floor((w * .3) / 1.6)); if (w > 6) for (const s of [1, -1]) for (let k = 0; k < racks; k += 1) { const lx = s * (w / 2 - 1 - k * 1.6); set('rack-books', lx, back + .25); seat(lx, back + .25, 1.55, .42, 1.75); }
  const count = Math.max(1, Math.min(4, Math.floor(w / 5))); for (let i = 0; i < count; i += 1) { const lx = (i - (count - 1) / 2) * (w / count) + (count % 2 ? 1.3 : 0); if (Math.abs(lx) > w / 2 - 1) continue; const lz = -d * .1; set(high ? 'desk' : 'desk-low', lx, lz); seat(lx, lz, 1.5, .65, high ? .8 : .4); if (high) { set('chair', lx, lz - .65); seat(lx, lz - .65, .55, .47, .46); } else { set('seat-mat', lx, lz - .8); set('armrest', lx, lz - 1.15); } if (random() < .7) set(high ? 'lamp-stand' : 'lamp-stand', lx + 1, lz - .2); }
}
let [warDrum, warSkin]: Array<THREE.BufferGeometry | null> = [null, null];
const drumShape = () => (warDrum ??= new THREE.CylinderGeometry(.72, .72, 1.1, 18, 1, true).rotateZ(Math.PI / 2)); const skinShape = () => (warSkin ??= new THREE.CylinderGeometry(.7, .7, .03, 18).rotateZ(Math.PI / 2));
let unit: THREE.BufferGeometry | null = null; const boardBox = () => (unit ??= boxOf(1, 1, 1, 1));

/** 门殿：两头砌墙，中间三间敞开能走过去。 */
export function gateHall(chunk: Chunk, blocks: Blocks, x: number, z: number, w: number, d: number, h: number, tiles: Paint) {
  const at = place(x, 0, z); const { size, out, between } = ERAS[chunk.era].set; const deep = (.26 + out * .36) * size; const clear = Math.min(w * .5, 12); const side = (w - clear) / 2;
  for (const s of [1, -1]) {
    chunk.weld('stone', boxOf(side + .8, .35, d + 1.4, 4).translate(s * (clear / 2 + side / 2 + .4), 0, 0), at);
    for (const f of [1, -1]) chunk.weld('red', flatQuad([[-side / 2, .35, 0], [side / 2, .35, 0], [side / 2, h, 0], [-side / 2, h, 0]], facadeUv('window')).rotateY(f > 0 ? 0 : Math.PI).translate(s * (clear / 2 + side / 2), 0, f * d / 2), at);
    for (const e of [0, 1]) for (const f of [1, -1]) chunk.weld('red', flatQuad([[-d / 2, .35, 0], [d / 2, .35, 0], [d / 2, h, 0], [-d / 2, h, 0]], facadeUv('plain')).rotateY((f * Math.PI) / 2).translate(s * (clear / 2 + e * side) + f * .02, 0, 0), at);
    blocks.add(x + s * (clear / 2 + side / 2 + .2), z, side + .6, d + 1.2, h, 0);
  }
  const n = Math.max(3, Math.round(clear / 3)) | 1; const built = hasBuild(); const thin = built ? .88 : 1; const more: Draw[] = []; const dous: Slot[] = []; const kit: Kitted = (name, lx, ly, lz, way = 0, sx = 1, sy = 1, sz = 1, uv) => { const m = new THREE.Matrix4().multiplyMatrices(at, place(lx, ly, lz, way, sx, sy, sz)); more.push((bake) => bake.put(name, m, uv)); }; for (const s of [1, -1]) for (const f of [1, -1]) kit('window-grand', s * (clear / 2 + side / 2), .35, (f * d) / 2, f > 0 ? 0 : Math.PI, side, h - .35);
  for (let i = 0; i <= n; i += 1) for (const f of [1, 0, -1]) { const px = -clear / 2 + (i * clear) / n; if (f === 0 && i && i < n) continue; chunk.weld('wood', new THREE.CylinderGeometry(.2 * thin, .23 * thin, h, 8).translate(px, h / 2, (f * d) / 2), at); kit('column', px, 0, (f * d) / 2, 0, 1, h, 1, { v: h }); kit('footing', px, 0, (f * d) / 2); blocks.add(x + px, z + (f * d) / 2, .4, .4, h); }
  for (const f of [1, -1]) { chunk.weld('dou', boxOf(w, .8, .3).translate(0, h - .8, (f * d) / 2), at); if (built && chunk.era === 'ming') { const m = Math.max(1, Math.round(w / 4)); for (let i = 0; i < m; i += 1) kit('fresco', -w / 2 + ((i + .5) * w) / m, h, (f * d) / 2, f > 0 ? 0 : Math.PI, w / m); } const count = Math.round((w / 3) * (between + 1) * .6); for (let i = 0; i <= count; i += 1) { const green = chunk.era === 'ming' && i % 2 === 1; dous.push(chunk.put(`dou-${chunk.era}`, bracket(chunk.era), green ? VERDANT : 'dou', new THREE.Matrix4().multiplyMatrices(at, place(-w / 2 + (i * w) / count, h, (f * d) / 2, f > 0 ? 0 : Math.PI, size, size, size)))); kit(green ? 'dou-green' : 'dou', -w / 2 + (i * w) / count, h, (f * d) / 2, f > 0 ? 0 : Math.PI, size, size, size); } } if (built) detailAll(x, z, Math.hypot(w, d) / 2, more, dous);
  chunk.weld('dou', boxOf(w - .1, deep, d - .1).translate(0, h, 0), at);
  const over = 1.8; const high = (d + over * 2) * ERAS[chunk.era].rise; roof(chunk, new THREE.Matrix4().multiplyMatrices(at, place(0, h + deep, 0)), w + over * 2, d + over * 2, high, true, tiles);
  roofBlock(blocks, chunk.era, x, h + deep, z, 0, w + over * 2, d + over * 2, high, true);
}

export type GateLook = { wall: Paint; tiles: Paint; /** 砖砌的拱洞；不写是木梁平顶的方洞。 */ arch: boolean; /** 只要城台，城楼由地标自己盖（walk-marks.ts）。 */ open?: boolean; /** 门洞上石匾写的名字，side 是朝城外的那一面。 */ title?: { name: string; side: 1 | -1 }; /** 门洞上头不嵌石匾（宫里的匾另挂在城楼上）。 */ plain?: boolean; /** 私宅、教堂的院门：黑漆木门，不用红柱红门。 */ dull?: boolean };
/** 城门、宫门：城台开几个真能穿过去的门洞，台上起楼。早期是木柱木梁撑的方洞，砖城是拱洞。 */
export function gateHouse(chunk: Chunk, blocks: Blocks, x: number, z: number, turn: number, kind: GateKind, passes: number, wide: number, { wall, tiles, arch, open, title, plain: blank, dull }: GateLook = { wall: 'earth', tiles: 'tile', arch: false }, /** 栏杆留个口子，接踏道。 */ gap?: { at: number; side: number; half: number }) {
  const at = place(x, 0, z, turn); const pass = PASS[kind];
  const spot = (lx: number, lz: number) => [x + lx * Math.cos(turn) + lz * Math.sin(turn), z - lx * Math.sin(turn) + lz * Math.cos(turn)] as const;
  if (kind === 'ward' || kind === 'market') { // 坊门、市门：两根柱子一个顶，门扇敞着
    const tall = kind === 'market' ? 4.4 : 3.7;
    for (const s of [1, -1]) {
      for (const f of [1, -1]) chunk.weld(dull ? 'dark' : 'wood', boxOf(.42, tall, .42).translate(s * (pass / 2 + .1), 0, f * .9), at);
      // 敞着的门扇靠在柱子里侧。贴图只取门板那一块，不带两边的墙皮；离柱面两三厘米，柱子才不会从门板里穿出来
      const [u0, u1, v1] = holeOf(chunk.era, !dull); const U = (u: number) => BAY_AT.door / 4 + .001 + u * .248; const [p, q] = [U(u0), U((u0 + u1) / 2)]; const leaf = (x: number, a: number, b: number) => chunk.weld(dull ? 'shop' : 'red', flatQuad([[x, .1, a], [x, .1, b], [x, 3.1, b], [x, 3.1, a]], a < b ? [[p, 0], [q, 0], [q, v1], [p, v1]] : [[q, 0], [p, 0], [p, v1], [q, v1]]), at);
      leaf(s * (pass / 2 - .17), s > 0 ? 0 : 2.1, s > 0 ? 2.1 : 0); leaf(s * (pass / 2 - .12), s > 0 ? 2.1 : 0, s > 0 ? 0 : 2.1); chunk.weld(dull ? 'dark' : 'wood', boxOf(.044, 3, 2.098).translate(s * (pass / 2 - .145), .1, 1.05), at);
      const [bx, bz] = spot(s * (pass / 2 + .1), .4); blocks.add(bx, bz, .5, 3, 3.5, turn);
    }
    chunk.weld(dull ? 'dark' : 'wood', boxOf(pass + .8, .4, .3).translate(0, tall - .5, 0), at);
    roof(chunk, new THREE.Matrix4().multiplyMatrices(at, place(0, tall, 0)), pass + 2.6, 4, 1.4, false);
    const [rx, rz] = spot(0, 0); roofBlock(blocks, chunk.era, rx, tall, rz, turn, pass + 2.6, 4, 1.4, false, tall - .4);
    return;
  }
  const city = kind === 'city'; const [high, deep, clear] = city ? [8.6, 14, 5.2] : [8, 11, 4.8];
  const span = passes * pass + (passes - 1) * 2.6; const side = (wide - span) / 2;
  const built = hasBuild(); const kin = city ? 'city' : 'palace'; const more: Draw[] = []; const plain: Slot[] = []; const kit: Kitted = (name, lx, ly, lz, way = 0, sx = 1, sy = 1, sz = 1, uv) => { if (!built) return; const m = new THREE.Matrix4().multiplyMatrices(at, place(lx, ly, lz, way, sx, sy, sz)); more.push((bake) => bake.put(name, m, uv)); };
  const pier = (lx: number, w: number) => { chunk.weld(wall, boxOf(w, clear, deep).translate(lx, 0, 0), at); const [px, pz] = spot(lx, 0); blocks.add(px, pz, w, deep, high, turn); };
  for (const s of [1, -1]) pier(s * (span / 2 + side / 2), side);
  for (let i = 0; i < passes; i += 1) {
    const cx = -span / 2 + pass / 2 + i * (pass + 2.6);
    if (i < passes - 1) pier(cx + pass / 2 + 1.3, 2.6);
    if (arch) {
      const [half, spring] = [pass / 2, clear - pass / 2]; const shape = new THREE.Shape(); shape.moveTo(-half, spring); shape.absarc(0, spring, half, Math.PI, 0, true); shape.lineTo(half, clear + .02); shape.lineTo(-half, clear + .02); shape.closePath();
      const vault = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -deep / 2); const uv = vault.attributes.uv; for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getX(k) / 6, uv.getY(k) / 6);
      chunk.weld(wall, bare(vault).translate(cx, 0, 0), at); for (const f of [1, -1]) { kit(`arch-${kin}`, cx, 0, (f * deep) / 2, f > 0 ? 0 : Math.PI); if (i === (passes - 1) / 2 && !blank) { kit('plaque', cx, clear + 1.55, (f * deep) / 2, f > 0 ? 0 : Math.PI); const words = title?.side === f ? titlePlane(title.name) : null; if (words) chunk.weld(TITLE, words, new THREE.Matrix4().multiplyMatrices(at, place(cx, clear + 1.55, (f * deep) / 2 + f * .075, f > 0 ? 0 : Math.PI))); } }
      continue;
    }
    for (let k = 0; k < 7; k += 1) { const lz = -deep / 2 + .3 + (k * (deep - .6)) / 6; for (const s of [1, -1]) chunk.weld('dark', boxOf(.28, clear, .32).translate(cx + s * (pass / 2 - .14), 0, lz), at); chunk.weld('dark', boxOf(pass, .34, .32).translate(cx, clear - .34, lz), at); for (const s of [1, -1]) kit(`post-${kin}`, cx + s * (pass / 2 - .2), 0, lz, s > 0 ? Math.PI : 0); kit(`beam-${kin}`, cx, clear - .34, lz); }
    for (const f of [1, -1]) chunk.weld('wood', boxOf(pass + .5, .5, .3).translate(cx, clear - .1, f * (deep / 2 + .1)), at);
  }
  // 城门白天敞着，门扇贴在门洞两边；宫门关着，走到跟前推开。
  const wood = chunk.era === 'han' ? 0x4d3022 : chunk.era === 'ming' ? 0x972b1f : 0x842d21;
  for (let i = 0; i < passes; i += 1) {
    const cx = -span / 2 + pass / 2 + i * (pass + 2.6); const [a, b, up] = [cx - pass / 2 + .3, cx + pass / 2 - .3, clear - .34];
    const leaf = (s: 1 | -1, matrix: THREE.Matrix4) => { const thickM = (k: number) => new THREE.Matrix4().multiplyMatrices(matrix, new THREE.Matrix4().makeScale(1, 1, k)); const nail = chunk.era === 'han' ? [] : [chunk.put(`nail${s}`, nailLeaf(s), 'tint', thickM(built ? .3 : .4), city ? 0x2f2a26 : 0xcaa044)]; if (city) plain.push(...nail); return [chunk.put(`gate${s}`, boardLeaf(s), 'timber', thickM(.14), city ? 0x4a3426 : wood), ...nail]; };
    if (city) { for (const s of [-1, 1] as const) { leaf(s, new THREE.Matrix4().multiplyMatrices(at, place(s < 0 ? a : b, .02, -.4, s < 0 ? Math.PI / 2 : -Math.PI / 2, (b - a) / 2, up, 1))); kit(`gateleaf-${s < 0 ? 'l' : 'r'}`, s < 0 ? a : b, .02, -.4, s < 0 ? Math.PI / 2 : -Math.PI / 2, (b - a) / 2, up); } continue; }
    const door = doorPair(blocks, at, [a, b, .02, up], .5, leaf, 1.5); blocks.doors.push(door); if (built) more.push((bake) => { bake.leaf(door, 'gateleaf-l', -1); bake.leaf(door, 'gateleaf-r', 1); });
  }
  chunk.weld(wall, boxOf(wide, high - clear, deep).translate(0, clear, 0), at);
  const rails = (f: number): Array<[number, number]> => (gap && gap.side === f ? ([[-wide / 2, gap.at - gap.half], [gap.at + gap.half, wide / 2]] as Array<[number, number]>).filter(([a, b]) => b - a > .3) : [[-wide / 2, wide / 2]]);
  const [lx, lz] = spot(0, 0); blocks.add(lx, lz, wide, deep, high + .35, turn, clear - .3); for (const f of [1, -1]) { for (const [a, b] of rails(f)) { const [ex, ez] = spot((a + b) / 2, (f * deep) / 2); blocks.add(ex, ez, b - a, .16, high + 1.45, turn, high + .3); } }
  chunk.weld('stone', boxOf(wide + .4, .35, deep + .4, 4).translate(0, high, 0), at);
  for (const f of [1, -1]) { for (let px = -wide / 2 + .3; px <= wide / 2; px += 2.6) if (rails(f).some(([a, b]) => px >= a && px <= b)) { chunk.weld('wood', boxOf(built ? .13 : .16, 1.1, built ? .13 : .16).translate(px, high + .35, (f * deep) / 2), at); kit('post', px, high + .35, (f * deep) / 2); } for (const [a, b] of rails(f)) { for (const up of built ? [.78, 1.18] : [.8, 1.3]) chunk.weld('wood', boxOf(b - a, built ? .09 : .12, built ? .09 : .12).translate((a + b) / 2, high + up, (f * deep) / 2), at); const count = Math.max(1, Math.round(b - a)); for (let q = 0; q < count; q += 1) kit('rail', a + ((q + .5) * (b - a)) / count, high + .35, (f * deep) / 2, 0, (b - a) / count); } }
  if (built) detailAll(x, z, Math.hypot(wide, deep) / 2, more, plain);
  // 城楼：前后正中一间各一道门，推开就能穿过去。
  if (!open) hall(chunk, blocks, x, high + .35, z, wide * .8 - .8, deep * .56, 4.2, turn, { base: .35, over: 2.4, tiers: city && !arch ? 1 : 2, tiles, both: true, room: 'tower', front: (i, n) => (i === (n - 1) / 2 ? 'door' : 'window') });
}

/** 一团叶子：球面鼓鼓囊囊的。 */
function leafBall(detail: number) {
  const leaf = new THREE.IcosahedronGeometry(1, detail); const position = leaf.attributes.position; const bump = new Map<string, number>(); const normal = leaf.attributes.normal; const v = V(0, 0, 0);
  for (let i = 0; i < position.count; i += 1) { const key = [position.getX(i), position.getY(i), position.getZ(i)].map((value) => value.toFixed(3)).join(); if (!bump.has(key)) bump.set(key, .8 + rand() * .32); const k = bump.get(key)!; position.setXYZ(i, position.getX(i) * k, position.getY(i) * k * .82, position.getZ(i) * k); }
  for (let i = 0; i < position.count; i += 1) { v.set(position.getX(i), position.getY(i) + .15, position.getZ(i)).normalize(); normal.setXYZ(i, v.x + Math.sin(position.getX(i) * 9) * .22, v.y + Math.sin(position.getZ(i) * 11) * .22, v.z + Math.cos(position.getY(i) * 10) * .22); }
  return leaf;
}
/** 树：一根干、几团叶。小树的叶子画得粗些。 */
type Grown = { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry; paint: Paint };
/** grown 是新质感里的树（walk-trees.ts），sort 说这个地方长哪一种。 */
export type TreeShapes = { trunk: THREE.BufferGeometry; leaf: THREE.BufferGeometry; bush: THREE.BufferGeometry; grown?: Record<'broad' | 'willow' | 'pine', Grown[]>; sort?: (x: number, z: number, y: number) => 'broad' | 'willow' | 'pine' | 'ginkgo' };
export const treeShapes = (): TreeShapes => ({ trunk: new THREE.CylinderGeometry(.16, .3, 4.8, 6).translate(0, 2.4, 0), leaf: leafBall(2), bush: leafBall(1) });
const LEAF = [0x6d8a45, 0x5c7a3c, 0x7d9650, 0x52703a];
/** 这一棵不栽，只把随机数照样取掉，后面的东西才一处不差。（不能栽到没用的块里：近处换精细样子的登记册会记上它。） */
export const skipTree = (random: () => number, size = 1) => { for (let i = (size >= .9 ? 9 : 7) * 6 + 1; i; i -= 1) random(); };
export function tree(chunk: Chunk, shapes: TreeShapes, random: () => number, x: number, z: number, size = 1, y = 0) {
  if (hasProps()) { // Blender 做的树；随机数照样取那么多个
    const turn = random() * 6; for (let i = (size >= .9 ? 9 : 7) * 6; i; i -= 1) random();
    setTree(chunk, shapes.sort?.(x, z, y) ?? 'broad', Math.abs(Math.sin(x * 12.99 + z * 78.23) * 43758.5) % 1, x, y, z, turn, size); return;
  }
  if (shapes.grown) { // 随机数照样取那么多个，后面的房子、行人才和老样子一处不差
    const turn = random() * 6; for (let i = (size >= .9 ? 9 : 7) * 6; i; i -= 1) random();
    const chance = Math.abs(Math.sin(x * 12.99 + z * 78.23) * 43758.5) % 1; const sort = shapes.sort?.(x, z, y) ?? 'broad'; const kind = sort === 'ginkgo' ? 'broad' : sort; const list = shapes.grown[kind]; const n = Math.floor(chance * list.length); const at = place(x, y, z, turn, size * (.92 + chance * .16), size * (.9 + ((chance * 7) % 1) * .25), size * (.92 + chance * .16));
    chunk.put(`trunk-${kind}${n}`, list[n].trunk, 'bark', at); chunk.put(`crown-${kind}${n}`, list[n].crown, list[n].paint, at); return;
  }
  chunk.put('trunk', shapes.trunk, 'tint', place(x, y, z, random() * 6, size, size, size), 0x6a5038);
  const fine = size >= .9;
  for (let i = 0; i < (fine ? 9 : 7); i += 1) { const [a, r] = [random() * 7, Math.sqrt(random()) * 2.4 * size]; const s = (1.05 + random() * .75) * size; chunk.put(fine ? 'leaf' : 'bush', fine ? shapes.leaf : shapes.bush, 'tint', place(x + Math.cos(a) * r, y + (4.4 + random() * 2.9) * size, z + Math.sin(a) * r, random() * 6, s, s, s), LEAF[Math.floor(random() * 4)]); }
}

/** 小人：各朝男子常见的打扮。step(走了多少米, 快慢) 摆动手脚。 */
const DRESS: Record<Dress, { robe: number; trim: number; sash: number; sleeve: number; hem: number; hat: 'cap' | 'crown' | 'futou' | 'scarf' | 'brim' | 'square' }> = {
  han: { robe: 0x7c3a30, trim: 0x2d2420, sash: 0x2d2420, sleeve: .15, hem: .35, hat: 'cap' },
  jin: { robe: 0xcdbf9f, trim: 0x5d6b62, sash: 0x5d6b62, sleeve: .19, hem: .37, hat: 'crown' },
  tang: { robe: 0x3f6b70, trim: 0xe8dcc2, sash: 0x6e3524, sleeve: .088, hem: .3, hat: 'futou' },
  song: { robe: 0x6d7a52, trim: 0xe8dcc2, sash: 0x3a2c22, sleeve: .13, hem: .32, hat: 'scarf' },
  yuan: { robe: 0x9a6a34, trim: 0x4a2f1c, sash: 0x4a2f1c, sleeve: .075, hem: .36, hat: 'brim' },
  ming: { robe: 0x44608a, trim: 0xece4d2, sash: 0x2b2a33, sleeve: .16, hem: .33, hat: 'square' },
  qing: { robe: 0x3f5a72, trim: 0x2a3450, sash: 0x2a3450, sleeve: .085, hem: .31, hat: 'cap' },
};
export function makePerson(dress: Dress = 'tang', fine = 1) {
  const look = DRESS[dress];
  const group = new THREE.Group(); const mat = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: .85 });
  const [robe, skin, black, belt, cuff] = [mat(look.robe), mat(0xe0b48c), mat(0x231d1a), mat(look.sash), mat(look.trim)];
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const seg = (n: number) => Math.max(5, Math.round(n * fine));
  const lathe = (points: number[][]) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg(16)).scale(1, 1, .74);
  const body = new THREE.Group(); group.add(body);
  add(body, lathe([[look.hem, look.sleeve > .12 ? .16 : .34], [look.hem * .94, .5], [.235, .86], [.225, .98], [.25, 1.14], [.262, 1.3], [.2, 1.42], [.085, 1.47], [0, 1.48]]), robe);
  add(body, new THREE.TorusGeometry(.228, .024, fine < 1 ? 3 : 6, seg(18)).rotateX(Math.PI / 2).scale(1, 1, .76), belt, 0, .97);
  add(body, new THREE.TorusGeometry(.088, .02, fine < 1 ? 3 : 6, seg(14)).rotateX(Math.PI / 2), cuff, 0, 1.465, 0);
  const head = new THREE.Group(); head.position.y = 1.6; body.add(head);
  add(head, new THREE.SphereGeometry(.115, seg(16), seg(12)).scale(.92, 1.12, 1), skin);
  const [box, ball] = [(w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), (r: number) => new THREE.SphereGeometry(r, seg(14), seg(10))];
  // 头发，再按朝代戴帽子。
  add(head, new THREE.SphereGeometry(.124, seg(16), seg(10), 0, Math.PI * 2, 0, Math.PI * .52).scale(.98, 1, 1.06), black, 0, .025, -.006);
  if (look.hat === 'futou') { add(head, ball(.078).scale(1.1, 1, .8), black, 0, .15, -.045); for (const s of [1, -1]) { const tail = add(head, box(.035, .2, .012), black, s * .045, -.06, -.135); tail.rotation.set(.25, 0, s * .18); } }
  if (look.hat === 'cap') { add(head, new THREE.CylinderGeometry(.1, .128, .11, 14), cuff, 0, .1, 0); add(head, box(.05, .05, .24), black, 0, .17, 0); }
  if (look.hat === 'crown') { add(head, ball(.052), black, 0, .15, -.03); add(head, box(.075, .075, .1), belt, 0, .19, -.03); add(head, new THREE.CylinderGeometry(.007, .007, .24, 6).rotateZ(Math.PI / 2), belt, 0, .18, -.03); }
  if (look.hat === 'scarf') { add(head, box(.2, .2, .2), black, 0, .16, -.01); add(head, box(.225, .11, .225), black, 0, .11, -.01); }
  if (look.hat === 'brim') { add(head, new THREE.CylinderGeometry(.09, .25, .05, 20), cuff, 0, .09, 0); add(head, ball(.1).scale(1, .8, 1), cuff, 0, .12, 0); add(head, ball(.022), belt, 0, .21, 0); }
  if (look.hat === 'square') { add(head, new THREE.CylinderGeometry(.165, .145, .19, 4).rotateY(Math.PI / 4), black, 0, .16, 0); }
  const limb = (x: number, y: number) => { const pivot = new THREE.Group(); pivot.position.set(x, y, 0); pivot.userData.swing = (y > 1 ? -1 : 1) * Math.sign(x); body.add(pivot); return pivot; };
  const arms = [1, -1].map((s) => { const pivot = limb(s * .245, 1.36); pivot.rotation.z = s * .1; add(pivot, new THREE.CylinderGeometry(.062, look.sleeve, .56, seg(10)).translate(0, -.27, 0), robe); add(pivot, new THREE.SphereGeometry(.048, seg(8), seg(8)), skin, 0, -.58, 0); return pivot; });
  const legs = [1, -1].map((s) => { const pivot = limb(s * .1, .66); add(pivot, new THREE.CylinderGeometry(.078, .066, .58, seg(9)).translate(0, -.29, 0), black); add(pivot, new THREE.BoxGeometry(.115, .09, .27), black, 0, -.61, .055); return pivot; });
  const mix = (from: number, to: number, k: number) => from + (to - from) * k;
  /** 在水里的样子：不动时直着身子踩水，只露肩膀和头；往前游时放平身子，两臂往前伸、往两边划，像蛙泳。k 是下水的程度，beat 是划水的节拍，low 是钻桥洞时压低多少。 */
  const swim = (k: number, go: number, beat: number, low: number) => {
    const lean = mix(.1, 1.3, go); const pull = (1 - Math.cos(beat)) / 2;
    body.rotation.x = mix(body.rotation.x, lean, k); body.position.y = mix(body.position.y, mix(-1.2, -.25, go) + Math.sin(beat) * mix(.025, .04, go) - low, k); body.position.z = -.8 * go * k; head.rotation.x = -lean * .72 * k;
    arms.forEach((arm, i) => { const s = i ? -1 : 1; arm.rotation.x = mix(arm.rotation.x, mix(-.55, 0, go), k); arm.rotation.z = mix(arm.rotation.z, s * mix(1.15 + Math.sin(beat) * .3, mix(2.85, 1.05, pull), go), k); });
    legs.forEach((leg, i) => { const s = i ? -1 : 1; leg.rotation.x = mix(leg.rotation.x, Math.sin(beat * 2 + i * Math.PI) * mix(.35, .12, go), k); leg.rotation.z = s * mix(.12, .5 * (1 - pull), go) * k; });
  };
  /** air：离开地面时收腿张臂。wet 见 swim。影子归 walk-shade.ts 管。 */
  const step = (walked: number, pace: number, air = false, wet?: { k: number; go: number; beat: number; low: number }, row?: Rowing) => {
    body.position.z = 0; head.rotation.x = 0; legs.forEach((leg) => { leg.rotation.z = 0; });
    arms.forEach((arm) => arm.rotation.set(0, 0, 0)); body.position.x = 0; stride(row ? 0 : walked, row ? 0 : pace, air); if (wet) swim(wet.k, wet.go, wet.beat, wet.low);
    if (row) { body.position.set(Math.sin(row.beat) * .035 * row.effort, -.85 * row.low, 0); legs.forEach((leg, i) => { leg.rotation.x = i ? .13 : -.13; }); arms.forEach((arm, i) => { const s = i ? -1 : 1; reach(arm, null, arm.position, handAt(s, row).sub(body.position), s); }); head.rotation.x = -.1 * row.low; }
  };
  const stride = (walked: number, pace: number, air: boolean) => {
    arms.forEach((arm, i) => { arm.rotation.z = (i ? -1 : 1) * (air ? .7 : .1); });
    if (air) { legs[0].rotation.x = -.75; legs[1].rotation.x = .45; arms[0].rotation.x = -.5; arms[1].rotation.x = -.3; body.position.y = 0; body.rotation.x = .06; return; }
    const swing = Math.sin(walked * 2.1) * Math.min(1, pace); const wide = .42 + .3 * Math.max(0, pace - 1);
    legs[0].rotation.x = swing * wide; legs[1].rotation.x = -swing * wide; arms[0].rotation.x = -swing * wide * .95; arms[1].rotation.x = swing * wide * .95;
    body.position.y = Math.abs(Math.cos(walked * 2.1)) * .035 * Math.min(1, pace); body.rotation.x = .05 * Math.max(0, pace - 1);
  };
  const dispose = () => { group.traverse((part) => { if (part instanceof THREE.Mesh) { part.geometry.dispose(); (part.material as THREE.Material).dispose(); } }); group.removeFromParent(); };
  return { group, body, robe, casters: undefined as THREE.Group | undefined, step, dispose };
}
