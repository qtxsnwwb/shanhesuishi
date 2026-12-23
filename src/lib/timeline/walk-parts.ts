/** 走进城里用的构件：贴图、屋顶、殿堂、城门、店铺、树、小人。尺寸都按真人比例，单位米。
 *  贴图现画，不下载图片。样子按时代分五套，照现存实物和图像里的通用做法，不对应具体哪一座：
 *  汉（一斗二升，檐口平直）、南北朝和隋唐（柱间人字拱、直棂窗、斗拱大、屋顶平缓）、宋元（格子门、斗拱变小变密、屋顶变陡）、明清（隔扇门、檐下一排小斗拱、青绿彩画）。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CityZone, Dress } from './city-model';
import { PASS, type Blocks, type GateKind } from './walk-space';

export const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rand = seeded(4242);
type Pen = CanvasRenderingContext2D;
export type Era = 'han' | 'jin' | 'tang' | 'song' | 'ming';
/** 房子跟着小人的时代走；元代的木构接着宋金的做法。 */
export const eraOf = (dress: Dress): Era => (dress === 'yuan' ? 'song' : dress);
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
type Bay = 'window' | 'door' | 'open';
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

export type Paint = 'earth' | 'brick' | 'redwall' | 'white' | 'glaze' | 'thatch' | 'gold' | 'hill' | 'tile' | 'stone' | 'red' | 'shop' | 'wood' | 'dark' | 'ridge' | 'under' | 'tint' | 'water' | 'ground' | 'grass' | 'dou' | 'track';
export function makePaints(era: Era): Record<Paint, THREE.Material> {
  const mat = (extra: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: .95, ...extra });
  return {
    earth: mat({ map: paint(512, 512, earth) }), tile: mat({ map: paint(256, 256, tile(['#363d40', '#4a5255', '#8b9596', '#4d5558', '#343b3e'])), side: THREE.DoubleSide }), gold: mat({ map: paint(256, 256, tile(['#8a5a12', '#b9801f', '#eebb4a', '#bd8420', '#865710'])), side: THREE.DoubleSide, roughness: .55 }),
    brick: mat({ map: paint(512, 512, brick) }), redwall: mat({ map: paint(256, 256, plaster('#a5412f', ['#7f2f22', '#c0604a', '#8e3a2b'])) }), white: mat({ map: paint(256, 256, plaster('#ece6d6', ['#cfc6b0', '#ffffff', '#b9ae94'])) }), glaze: mat({ map: paint(256, 256, plaster('#7b4a2a', ['#4f2d18', '#a06a3c', '#5f6f3c'])), roughness: .5, flatShading: true }), thatch: mat({ map: paint(256, 256, plaster('#b59a62', ['#8a7242', '#d6bd84', '#6f5a34'])), side: THREE.DoubleSide }), hill: mat({ map: paint(512, 512, (pen, w, h) => { pen.fillStyle = '#7f8a55'; pen.fillRect(0, 0, w, h); grain(pen, w, h, 16000, ['#5f6f3f', '#9aa06c', '#6d7a48', '#a3966a'], 4, .45); }) }), stone: mat({ map: paint(512, 256, stone(era)) }),
    red: mat({ map: facade(era, true), emissiveMap: glow(era, true), emissive: 0xffffff, emissiveIntensity: 0 }), shop: mat({ map: facade(era, false), emissiveMap: glow(era, false), emissive: 0xffffff, emissiveIntensity: 0 }), dou: mat({ color: era === 'ming' ? 0x3c7480 : ERAS[era].wood }),
    wood: mat({ color: ERAS[era].wood }), dark: mat({ color: 0x5b3b28 }), ridge: mat({ color: 0x4d5557 }), under: mat({ color: 0x6b3426, side: THREE.DoubleSide }),
    tint: mat({ color: 0xffffff, side: THREE.DoubleSide }), water: ripple(mat({ color: 0x5d8288, roughness: .2, metalness: .05, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), ground: mat({ map: paint(1024, 1024, ground) }), track: mat({ map: paint(256, 1024, track), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), grass: mat({ map: paint(512, 512, grass) }),
  };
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
  return geometry;
}
const flatQuad = (corners: number[][], uv: number[][]) => { const [a, b, c, d] = corners; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g; };
const facadeUv = (kind: Bay | 'plain', lo = 0, hi = 1) => { const at = BAY_AT[kind] / 4; return [[at + .001, lo], [at + .249, lo], [at + .249, hi], [at + .001, hi]]; };

/** 民房（长宽高都是 1，屋脊沿东西向，门朝 +z）：墙连山尖一块，屋面一块，成批摆。 */
export function houseShapes(front: Bay[] = ['window', 'door', 'window'], back: Bay | 'plain' = 'plain', ribs = 4.2) {
  const walls: THREE.BufferGeometry[] = [];
  /** 屋面高度：墙顶、山尖都顶到屋面底下，不留缝。 */
  const slope = (t: number) => .93 + .66 * (t * .7 + t * t * .3); const under = (z: number) => slope(1 - Math.abs(z) / .74) - .012; const eave = under(.5);
  front.forEach((kind, i) => { const [l, r] = [-.5 + i / front.length, -.5 + (i + 1) / front.length]; walls.push(flatQuad([[l, 0, .5], [r, 0, .5], [r, eave, .5], [l, eave, .5]], facadeUv(kind))); });
  walls.push(flatQuad([[.5, 0, -.5], [-.5, 0, -.5], [-.5, eave, -.5], [.5, eave, -.5]], facadeUv(back)));
  for (const s of [1, -1]) {
    walls.push(flatQuad([[s * .5, 0, s * .5], [s * .5, 0, -s * .5], [s * .5, eave, -s * .5], [s * .5, eave, s * .5]], facadeUv('plain')));
    for (let i = 0; i < 4; i += 1) { const [p, q] = [s * (.5 - i * .25), s * (.25 - i * .25)]; walls.push(flatQuad([[s * .5, eave - .001, p], [s * .5, eave - .001, q], [s * .5, under(q), q], [s * .5, under(p), p]], facadeUv('plain', .3, .7))); }
  }
  const roof = [1, -1].map((f) => sheet(1, 3, (u, t) => [(u - .5) * 1.13 * f, slope(t), f * .74 * (1 - t), u * ribs, t * (ribs > 6 ? .4 : 1.7)]));
  // 屋面有厚度：檐口一条边，两头山面各一条边。
  for (const f of [1, -1]) { roof.push(flatQuad([[-.565 * f, .85, f * .74], [.565 * f, .85, f * .74], [.565 * f, .93, f * .74], [-.565 * f, .93, f * .74]], [[0, .02], [ribs, .02], [ribs, .06], [0, .06]])); for (const s of [1, -1]) for (let i = 0; i < 3; i += 1) { const [a, b] = f * s > 0 ? [i / 3, (i + 1) / 3] : [(i + 1) / 3, i / 3]; roof.push(flatQuad([[s * .565, slope(a) - .08, f * .74 * (1 - a)], [s * .565, slope(b) - .08, f * .74 * (1 - b)], [s * .565, slope(b), f * .74 * (1 - b)], [s * .565, slope(a), f * .74 * (1 - a)]], [[0, .02], [.1, .02], [.1, .06], [0, .06]])); } }
  return { walls: mergeGeometries(walls)!, roof: mergeGeometries(roof)! };
}

/** 零件攒着：成批的按「形状 + 材料」合成一次画，大房子的零件焊成一块。一片地方一个，走远了整片不画。 */
export class Chunk {
  constructor(readonly era: Era = 'tang') {}
  private many = new Map<string, { geometry: THREE.BufferGeometry; paint: Paint; items: Array<[THREE.Matrix4, number?]> }>();
  private solid = new Map<Paint, THREE.BufferGeometry[]>();
  put(key: string, geometry: THREE.BufferGeometry, paintName: Paint, matrix: THREE.Matrix4, color?: number) {
    if (!this.many.has(key)) this.many.set(key, { geometry, paint: paintName, items: [] });
    this.many.get(key)!.items.push([matrix, color]);
  }
  weld(paintName: Paint, geometry: THREE.BufferGeometry, matrix?: THREE.Matrix4) {
    if (matrix) geometry.applyMatrix4(matrix);
    if (!this.solid.has(paintName)) this.solid.set(paintName, []);
    this.solid.get(paintName)!.push(geometry);
  }
  build(paints: Record<Paint, THREE.Material>) {
    const group = new THREE.Group(); const color = new THREE.Color();
    this.many.forEach(({ geometry, paint: name, items }, key) => {
      const mesh = new THREE.InstancedMesh(geometry, paints[name], items.length);
      items.forEach(([matrix, tint], i) => { mesh.setMatrixAt(i, matrix); if (tint !== undefined) mesh.setColorAt(i, color.setHex(tint)); });
      mesh.computeBoundingSphere();
      mesh.userData.flat = key === 'tuft'; group.add(mesh);
    });
    this.solid.forEach((list, name) => { const mesh = new THREE.Mesh(mergeGeometries(list)!, paints[name]); mesh.userData.own = true; group.add(mesh); });
    group.children.forEach((mesh) => { mesh.castShadow = !mesh.userData.flat; mesh.receiveShadow = true; });
    const ball = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere());
    return { group, ball };
  }
}

/** 屋顶：坡面往里凹、檐角翘多少看时代。hip 四面坡（庑殿），否则两面坡（悬山）。 */
export function roof(chunk: Chunk, at: THREE.Matrix4, w: number, d: number, h: number, hip: boolean, tiles: Paint = 'tile') {
  const look = ERAS[chunk.era]; const trim: Paint = tiles === 'gold' ? 'gold' : 'ridge'; const small = h < 1.2;
  const ridge = hip ? Math.max(w * .04, w / 2 - (d / 2) * .86) : w / 2; const lift = hip ? Math.min(1.25, d * .058) * look.lift : .1 * look.lift; const unit = 2.4;
  const rise = (t: number, s: number) => h * (t * (1 - look.dip) + t * t * look.dip) + lift * Math.abs(s) ** 6 * (1 - t) ** 2;
  const half = (t: number) => w / 2 + (ridge - w / 2) * t; const edge = small ? .12 : .3;
  for (const f of [1, -1]) chunk.weld(tiles, sheet(hip ? 12 : 2, small ? 2 : 4, (u, t) => { const s = (u * 2 - 1) * f; return [s * half(t), rise(t, s), (f * d * (1 - t)) / 2, (s * half(t)) / unit, (t * Math.hypot(d / 2, h)) / unit]; }), at);
  // 檐口有厚度：瓦当和椽头那一条边。
  for (const f of [1, -1]) chunk.weld(trim, sheet(hip ? 12 : 1, 1, (u, t) => { const s = (u * 2 - 1) * f; return [(s * w) / 2, rise(0, s) - edge * (1 - t), (f * d) / 2, u, t]; }), at);
  if (hip) for (const f of [1, -1]) {
    chunk.weld(tiles, sheet(8, 4, (u, t) => { const s = -(u * 2 - 1) * f; return [f * half(t), rise(t, s), (s * d * (1 - t)) / 2, (s * d * (1 - t)) / 2 / unit, (t * Math.hypot(w / 2 - ridge, h)) / unit]; }), at);
    chunk.weld(trim, sheet(8, 1, (u, t) => { const s = -(u * 2 - 1) * f; return [(f * w) / 2, rise(0, s) - edge * (1 - t), (s * d) / 2, u, t]; }), at);
  } else if (!small) for (const f of [1, -1]) { // 山面：墙一直砌到屋面底下，外面钉搏风板
    const x = f * (w / 2 - .6); for (let i = 0; i < 4; i += 1) { const [p, q] = [f * (1 - i / 2), f * (.5 - i / 2)]; const top = (s: number) => rise(1 - Math.abs(s), 0) - .04; chunk.weld('red', flatQuad([[x, -.04, (p * d * .84) / 2], [x, -.04, (q * d * .84) / 2], [x, Math.max(-.03, top(q * .84)), (q * d * .84) / 2], [x, Math.max(-.03, top(p * .84)), (p * d * .84) / 2]], facadeUv('plain', .3, .7)), at); }
    for (const g of [1, -1]) chunk.weld('wood', sheet(3, 1, (u, t) => { const k = f * g > 0 ? u : 1 - u; return [(f * w) / 2, rise(k, 0) - .34 * (1 - t), (g * d * (1 - k)) / 2, u, t]; }), at);
  }
  // 檐底跟着檐角一起翘。
  chunk.weld('under', small ? new THREE.PlaneGeometry(w * .985, d * .985).rotateX(Math.PI / 2).translate(0, -.02, 0) : sheet(hip ? 10 : 1, hip ? 6 : 1, (u, v) => { const [s, t] = [u * 2 - 1, v * 2 - 1]; return [(s * w * .99) / 2, lift * Math.abs(s * t) ** 6 - edge * .8, (t * d * .99) / 2, u, v]; }), at);
  const k = Math.min(1, h / 3.2);
  chunk.weld(trim, boxOf(ridge * 2 + .2, .5 * k, .42 * k).translate(0, h - .1 * k, 0), at);
  if (!hip) return;
  if (ridge < w * .08) chunk.weld('gold', bare(new THREE.SphereGeometry(.55 * Math.max(.6, k), 10, 8)).translate(0, h + .75 * k, 0), at); // 攒尖顶上的宝顶
  for (const sx of [1, -1]) {
    if (ridge >= w * .08) {
      // 正脊两头：汉代只是略高的瓦头，南北朝到唐是往里卷的鸱尾，宋以后是张口咬脊的吻兽。
      if (look.ridge === 'plain') chunk.weld(trim, boxOf(.5 * k, .85 * k, .5 * k).translate(sx * ridge, h - .1 * k, 0), at);
      if (look.ridge === 'owl') chunk.weld(trim, new THREE.TorusGeometry(.62 * k, .24 * k, 5, 8, Math.PI * .75).rotateY(sx > 0 ? Math.PI : 0).translate(sx * (ridge - .1), h + .42 * k, 0), at);
      if (look.ridge === 'beast') { chunk.weld(trim, boxOf(.95 * k, 1.25 * k, .4 * k).translate(sx * (ridge - .2), h, 0), at); chunk.weld(trim, new THREE.TorusGeometry(.28 * k, .2 * k, 5, 7, Math.PI * .8).rotateY(sx > 0 ? 0 : Math.PI).translate(sx * (ridge - .12), h + 1.12 * k, 0), at); }
    }
    for (const sz of [1, -1]) {
      chunk.weld(trim, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 6 }, (_, i) => V(sx * half(i / 5), rise(i / 5, 1) + .12 * k, (sz * d * (1 - i / 5)) / 2))), 8, .17 * k, 5), at);
      if (chunk.era === 'ming' && !small) for (let q = 1; q < 5; q += 1) { const t = q * .055; chunk.weld(trim, boxOf(.2, .42, .2).translate(sx * half(t), rise(t, 1) + .2 * k, (sz * d * (1 - t)) / 2), at); } // 檐角一排小兽
    }
  }
}

/** 一朵斗拱：大斗、横拱、小斗，再往外挑。底面在 y=0，朝 +z 挑出，尺寸按 1 米算。 */
function bracketShape({ heads, out }: EraLook['set']) {
  const parts = [boxOf(.42, .26, .42)];
  for (let level = 0; level < out; level += 1) { const [y, z, wide] = [.26 + level * .36, level * .34, 1.15 + level * .25]; parts.push(boxOf(wide, .2, .2).translate(0, y, z)); if (out > 1) parts.push(boxOf(.2, .2, .6 + level * .5).translate(0, y, z * .5 + .2)); for (let i = 0; i < heads; i += 1) parts.push(boxOf(.24, .16, .26).translate((i / (heads - 1) - .5) * (wide - .24), y + .2, z)); }
  return mergeGeometries(parts)!;
}
const brackets = new Map<Era, THREE.BufferGeometry>();
const bracket = (era: Era) => { if (!brackets.has(era)) brackets.set(era, bracketShape(ERAS[era].set)); return brackets.get(era)!; };

type HallOption = { bays?: number; front?: (i: number, n: number) => Bay; hip?: boolean; base?: number; over?: number; tiers?: number; paint?: 'red' | 'shop'; columns?: boolean; tiles?: Paint; /** 前后两面一样（城楼）。 */ both?: boolean };
/** 开间取单数，正中一间开门。 */
const oddBays = (w: number) => 2 * Math.max(0, Math.round((w / 4.2 - 1) / 2)) + 1;
/** 一座殿：台基、按间分的墙面、檐柱、斗拱、屋顶；tiers 是重檐层数。 */
export function hall(chunk: Chunk, blocks: Blocks | null, x: number, y: number, z: number, w: number, d: number, h: number, turn = 0, { bays, front, hip = true, base = .6, over = 1.9, tiers = 1, paint: skin = 'red', columns = true, tiles = 'tile', both = false }: HallOption = {}) {
  const at = place(x, y, z, turn); const n = bays ?? oddBays(w); const wide = Math.max(1, Math.round(n * .36) | 1); const faceOf = front ?? ((i: number) => (Math.abs(i - (n - 1) / 2) <= (wide - 1) / 2 ? 'door' : 'window'));
  const look = ERAS[chunk.era]; const { size, out, between } = look.set; const deep = columns ? (.26 + out * .36) * size : .3;
  if (base) chunk.weld('stone', boxOf(w + over * 1.3, base, d + over * 1.3, 4), at);
  let [top, ww, dd] = [base, w, d]; let low = 0;
  for (let t = 0; t < tiers; t += 1) {
    const tall = t ? h * .5 : h; const bw = ww / n; const sides = Math.max(1, Math.round(dd / 4.2)); const sw = dd / sides;
    for (let i = 0; i < n; i += 1) {
      const [l, r] = [-ww / 2 + i * bw, -ww / 2 + (i + 1) * bw];
      chunk.weld(skin, flatQuad([[l, top, dd / 2], [r, top, dd / 2], [r, top + tall, dd / 2], [l, top + tall, dd / 2]], facadeUv(faceOf(i, n))), at);
      chunk.weld(skin, flatQuad([[r, top, -dd / 2], [l, top, -dd / 2], [l, top + tall, -dd / 2], [r, top + tall, -dd / 2]], facadeUv(both ? faceOf(i, n) : faceOf(i, n) === 'door' && base > 2 ? 'door' : chunk.era === 'ming' ? 'plain' : 'window')), at);
    }
    for (const f of [1, -1]) for (let i = 0; i < sides; i += 1) { const [p, q] = [f * (dd / 2 - i * sw), f * (dd / 2 - (i + 1) * sw)]; chunk.weld(skin, flatQuad([[(f * ww) / 2, top, p], [(f * ww) / 2, top, q], [(f * ww) / 2, top + tall, q], [(f * ww) / 2, top + tall, p]], facadeUv(chunk.era === 'song' || chunk.era === 'ming' ? 'plain' : 'window')), at); }
    if (columns) {
      const set = (px: number, pz: number, way: number, scale = size) => chunk.put(`dou-${chunk.era}`, bracket(chunk.era), 'dou', new THREE.Matrix4().multiplyMatrices(at, place(px, top + tall, pz, way, scale, scale, scale)));
      for (const f of [1, -1]) for (let i = 0; i <= n; i += 1) {
        const px = -ww / 2 + i * bw; chunk.weld('wood', new THREE.CylinderGeometry(.2, .23, tall, 7, 1, true).translate(px, top + tall / 2, f * (dd / 2 + .05)), at); set(px, f * (dd / 2 + .05), f > 0 ? 0 : Math.PI);
        if (i < n) for (let q = 1; q <= between; q += 1) set(px + (q * bw) / (between + 1), f * (dd / 2 + .05), f > 0 ? 0 : Math.PI);
      }
      for (const f of [1, -1]) for (let i = 0; i <= sides; i += 1) { const pz = -dd / 2 + i * sw; if (i && i < sides) { chunk.weld('wood', new THREE.CylinderGeometry(.2, .23, tall, 7, 1, true).translate(f * (ww / 2 + .05), top + tall / 2, pz), at); } if (i && i < sides) set(f * (ww / 2 + .05), pz, (f * Math.PI) / 2); if (i < sides) for (let q = 1; q <= between; q += 1) set(f * (ww / 2 + .05), pz + (q * sw) / (between + 1), (f * Math.PI) / 2); }
      // 斗拱后面的墙补到檐下。
      chunk.weld(chunk.era === 'ming' ? 'dou' : 'white', boxOf(ww - .1, deep, dd - .1).translate(0, top + tall, 0), at);
    }
    top += tall + deep; low ||= top - .3;
    const last = t === tiers - 1; const high = last ? (dd + over * 2) * look.rise : dd * .17;
    roof(chunk, new THREE.Matrix4().multiplyMatrices(at, place(0, top, 0)), ww + over * 2, dd + over * 2, high, hip, tiles);
    top += high * (last ? 1 : .72); ww *= .82; dd *= .74;
  }
  if (blocks) { blocks.add(x, z, w + over * 1.3, d + over * 1.3, y + low, turn); blocks.add(x, z, w + over * 2, d + over * 2, y + top, turn, y + low); }
  return y + top;
}

/** 门殿：两头砌墙，中间三间敞开能走过去。 */
export function gateHall(chunk: Chunk, blocks: Blocks, x: number, z: number, w: number, d: number, h: number, tiles: Paint) {
  const at = place(x, 0, z); const { size, out, between } = ERAS[chunk.era].set; const deep = (.26 + out * .36) * size; const clear = Math.min(w * .5, 12); const side = (w - clear) / 2;
  for (const s of [1, -1]) {
    chunk.weld('stone', boxOf(side + .8, .35, d + 1.4, 4).translate(s * (clear / 2 + side / 2 + .4), 0, 0), at);
    for (const f of [1, -1]) chunk.weld('red', flatQuad([[-side / 2, .35, 0], [side / 2, .35, 0], [side / 2, h, 0], [-side / 2, h, 0]], facadeUv('window')).rotateY(f > 0 ? 0 : Math.PI).translate(s * (clear / 2 + side / 2), 0, f * d / 2), at);
    for (const e of [0, 1]) for (const f of [1, -1]) chunk.weld('red', flatQuad([[-d / 2, .35, 0], [d / 2, .35, 0], [d / 2, h, 0], [-d / 2, h, 0]], facadeUv('plain')).rotateY((f * Math.PI) / 2).translate(s * (clear / 2 + e * side) + f * .02, 0, 0), at);
    blocks.add(x + s * (clear / 2 + side / 2 + .2), z, side + .6, d + 1.2, h, 0);
  }
  const n = Math.max(3, Math.round(clear / 3)) | 1;
  for (let i = 0; i <= n; i += 1) for (const f of [1, 0, -1]) { const px = -clear / 2 + (i * clear) / n; if (f === 0 && i && i < n) continue; chunk.weld('wood', new THREE.CylinderGeometry(.2, .23, h, 8).translate(px, h / 2, (f * d) / 2), at); blocks.add(x + px, z + (f * d) / 2, .4, .4, h); }
  for (const f of [1, -1]) { chunk.weld('dou', boxOf(w, .55, .3).translate(0, h - .55, (f * d) / 2), at); const count = Math.round((w / 3) * (between + 1) * .6); for (let i = 0; i <= count; i += 1) chunk.put(`dou-${chunk.era}`, bracket(chunk.era), 'dou', new THREE.Matrix4().multiplyMatrices(at, place(-w / 2 + (i * w) / count, h, (f * d) / 2, f > 0 ? 0 : Math.PI, size, size, size))); }
  chunk.weld('dou', boxOf(w - .1, deep, d - .1).translate(0, h, 0), at);
  const over = 1.8; const high = (d + over * 2) * ERAS[chunk.era].rise; roof(chunk, new THREE.Matrix4().multiplyMatrices(at, place(0, h + deep, 0)), w + over * 2, d + over * 2, high, true, tiles);
  blocks.add(x, z, w + over * 2, d + over * 2, h + deep + high, 0, h - .3);
}

export type GateLook = { wall: Paint; tiles: Paint; /** 砖砌的拱洞；不写是木梁平顶的方洞。 */ arch: boolean };
/** 城门、宫门：城台开几个真能穿过去的门洞，台上起楼。早期是木柱木梁撑的方洞，砖城是拱洞。 */
export function gateHouse(chunk: Chunk, blocks: Blocks, x: number, z: number, turn: number, kind: GateKind, passes: number, wide: number, { wall, tiles, arch }: GateLook = { wall: 'earth', tiles: 'tile', arch: false }) {
  const at = place(x, 0, z, turn); const pass = PASS[kind];
  const spot = (lx: number, lz: number) => [x + lx * Math.cos(turn) + lz * Math.sin(turn), z - lx * Math.sin(turn) + lz * Math.cos(turn)] as const;
  if (kind === 'ward' || kind === 'market') { // 坊门、市门：两根柱子一个顶，门扇敞着
    const tall = kind === 'market' ? 4.4 : 3.7;
    for (const s of [1, -1]) {
      for (const f of [1, -1]) chunk.weld('wood', boxOf(.42, tall, .42).translate(s * (pass / 2 + .1), 0, f * .9), at);
      chunk.weld('red', flatQuad([[s * (pass / 2 - .1), .1, 0], [s * (pass / 2 - .1), .1, 2.1], [s * (pass / 2 - .1), 3.1, 2.1], [s * (pass / 2 - .1), 3.1, 0]], facadeUv('door')), at);
      chunk.weld('red', flatQuad([[s * (pass / 2 - .11), .1, 2.1], [s * (pass / 2 - .11), .1, 0], [s * (pass / 2 - .11), 3.1, 0], [s * (pass / 2 - .11), 3.1, 2.1]], facadeUv('door')), at);
      const [bx, bz] = spot(s * (pass / 2 + .1), .4); blocks.add(bx, bz, .5, 3, 3.5, turn);
    }
    chunk.weld('wood', boxOf(pass + .8, .4, .3).translate(0, tall - .5, 0), at);
    roof(chunk, new THREE.Matrix4().multiplyMatrices(at, place(0, tall, 0)), pass + 2.6, 4, 1.4, false);
    const [rx, rz] = spot(0, 0); blocks.add(rx, rz, pass + 2, 3.4, tall + 1.4, turn, tall - .4);
    return;
  }
  const city = kind === 'city'; const [high, deep, clear] = city ? [8.6, 14, 5.2] : [8, 11, 4.8];
  const span = passes * pass + (passes - 1) * 2.6; const side = (wide - span) / 2;
  const pier = (lx: number, w: number) => { chunk.weld(wall, boxOf(w, clear, deep).translate(lx, 0, 0), at); const [px, pz] = spot(lx, 0); blocks.add(px, pz, w, deep, high, turn); };
  for (const s of [1, -1]) pier(s * (span / 2 + side / 2), side);
  for (let i = 0; i < passes; i += 1) {
    const cx = -span / 2 + pass / 2 + i * (pass + 2.6);
    if (i < passes - 1) pier(cx + pass / 2 + 1.3, 2.6);
    if (arch) {
      const [half, spring] = [pass / 2, clear - pass / 2]; const shape = new THREE.Shape(); shape.moveTo(-half, spring); shape.absarc(0, spring, half, Math.PI, 0, true); shape.lineTo(half, clear + .02); shape.lineTo(-half, clear + .02); shape.closePath();
      const vault = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -deep / 2); const uv = vault.attributes.uv; for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getX(k) / 6, uv.getY(k) / 6);
      chunk.weld(wall, bare(vault).translate(cx, 0, 0), at);
      continue;
    }
    for (let k = 0; k < 7; k += 1) { const lz = -deep / 2 + .3 + (k * (deep - .6)) / 6; for (const s of [1, -1]) chunk.weld('dark', boxOf(.28, clear, .32).translate(cx + s * (pass / 2 - .14), 0, lz), at); chunk.weld('dark', boxOf(pass, .34, .32).translate(cx, clear - .34, lz), at); }
    for (const f of [1, -1]) chunk.weld('wood', boxOf(pass + .5, .5, .3).translate(cx, clear - .1, f * (deep / 2 + .1)), at);
  }
  chunk.weld(wall, boxOf(wide, high - clear, deep).translate(0, clear, 0), at);
  const [lx, lz] = spot(0, 0); blocks.add(lx, lz, wide, deep, high + 12, turn, clear - .3);
  chunk.weld('stone', boxOf(wide + .4, .35, deep + .4, 4).translate(0, high, 0), at);
  for (const f of [1, -1]) { for (let px = -wide / 2 + .3; px <= wide / 2; px += 2.6) chunk.weld('wood', boxOf(.16, 1.1, .16).translate(px, high + .35, (f * deep) / 2), at); for (const up of [.8, 1.3]) chunk.weld('wood', boxOf(wide, .12, .12).translate(0, high + up, (f * deep) / 2), at); }
  hall(chunk, null, x, high + .35, z, wide * .8, deep * .56, 4.2, turn, { base: .5, over: 2.4, tiers: city && !arch ? 1 : 2, tiles, both: true });
}

/** 一团叶子：球面鼓鼓囊囊的。 */
function leafBall(detail: number) {
  const leaf = new THREE.IcosahedronGeometry(1, detail); const position = leaf.attributes.position; const bump = new Map<string, number>(); const normal = leaf.attributes.normal; const v = V(0, 0, 0);
  for (let i = 0; i < position.count; i += 1) { const key = [position.getX(i), position.getY(i), position.getZ(i)].map((value) => value.toFixed(3)).join(); if (!bump.has(key)) bump.set(key, .8 + rand() * .32); const k = bump.get(key)!; position.setXYZ(i, position.getX(i) * k, position.getY(i) * k * .82, position.getZ(i) * k); }
  for (let i = 0; i < position.count; i += 1) { v.set(position.getX(i), position.getY(i) + .15, position.getZ(i)).normalize(); normal.setXYZ(i, v.x + Math.sin(position.getX(i) * 9) * .22, v.y + Math.sin(position.getZ(i) * 11) * .22, v.z + Math.cos(position.getY(i) * 10) * .22); }
  return leaf;
}
/** 树：一根干、几团叶。小树的叶子画得粗些。 */
export const treeShapes = () => ({ trunk: new THREE.CylinderGeometry(.16, .3, 4.8, 6).translate(0, 2.4, 0), leaf: leafBall(2), bush: leafBall(1) });
const LEAF = [0x6d8a45, 0x5c7a3c, 0x7d9650, 0x52703a];
export function tree(chunk: Chunk, shapes: ReturnType<typeof treeShapes>, random: () => number, x: number, z: number, size = 1, y = 0) {
  chunk.put('trunk', shapes.trunk, 'tint', place(x, y, z, random() * 6, size, size, size), 0x6a5038);
  const fine = size >= .9;
  for (let i = 0; i < (fine ? 9 : 7); i += 1) { const [a, r] = [random() * 7, Math.sqrt(random()) * 2.4 * size]; const s = (1.05 + random() * .75) * size; chunk.put(fine ? 'leaf' : 'bush', fine ? shapes.leaf : shapes.bush, 'tint', place(x + Math.cos(a) * r, y + (4.4 + random() * 2.9) * size, z + Math.sin(a) * r, random() * 6, s, s, s), LEAF[Math.floor(random() * 4)]); }
}

/** 塔：砖塔、木塔、琉璃砖塔、喇嘛塔，还有明堂那样下方上圆的高楼。返回塔高。 */
export function towerHouse(chunk: Chunk, blocks: Blocks, x: number, z: number, side: number, { floors, sides = 4, look }: NonNullable<CityZone['tower']>, turn = 0, tiles: Paint = 'tile') {
  const put = (name: Paint, geometry: THREE.BufferGeometry) => chunk.weld(name, bare(geometry), place(x, 0, z, turn));
  /** 棱柱：n 边，r 是边到中心的距离。 */
  const drum = (n: number, low: number, top: number, h: number, y: number) => { const k = 1 / Math.cos(Math.PI / n); const g = new THREE.CylinderGeometry(top * k, low * k, h, n, 1).rotateY(Math.PI / n).translate(0, y + h / 2, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * low * 6.4) / 5, (uv.getY(i) * h) / 5); return g; };
  const base = look === 'dagoba' ? 2 : 2.6; let y = base;
  put('stone', drum(look === 'dagoba' ? 4 : sides, side * .74, side * .72, base, 0));
  blocks.add(x, z, side * 1.48, side * 1.48, 60, turn);
  if (look === 'dagoba') {
    for (const k of [.62, .54, .47]) { put('white', drum(4, side * k, side * k, side * .1, y)); y += side * .1; }
    const r = side * .5; put('white', new THREE.LatheGeometry([[.5, 0], [.72, .1], [.8, .5], [.74, .82], [.5, 1.02], [.2, 1.1], [0, 1.1]].map(([a, b]) => new THREE.Vector2(a * r, b * r)), 20).translate(0, y, 0)); y += r * 1.1;
    put('white', new THREE.CylinderGeometry(r * .1, r * .24, r * 1.1, 12).translate(0, y + r * .55, 0)); y += r * 1.1; put('gold', new THREE.CylinderGeometry(r * .42, r * .42, .4, 16).translate(0, y, 0)); put('gold', new THREE.ConeGeometry(r * .1, r * .5, 8).translate(0, y + r * .3, 0));
    return y;
  }
  const round = look === 'mingtang'; const [body, eave]: Paint[] = look === 'brick' ? ['earth', 'earth'] : look === 'glazed' ? ['glaze', 'glaze'] : ['redwall', tiles];
  for (let i = 0; i < floors; i += 1) {
    // 明堂：下层方，中层多边，上层圆。
    const n = round ? [4, 12, 24][Math.min(2, i)] : sides; const shrink = round ? [1, .74, .52][Math.min(2, i)] : 1 - (i * (look === 'glazed' ? .5 : .62)) / Math.max(floors, 5); const r = (side / 2) * shrink; const h = round ? 6 : look === 'glazed' ? 3.1 : Math.max(2.6, 6.2 - i * (look === 'wood' ? .3 : .5));
    put(body, drum(n, r, r, h, y));
    const faces = Math.min(n, 12); const wide = Math.min(1.7, r * .5);
    for (let q = 0; q < faces; q += 1) { const a = (q * Math.PI * 2) / faces; const span = 2 * r * Math.tan(Math.PI / faces); const door = q % Math.max(1, faces / 4) === 0; const at = (g: THREE.BufferGeometry, out = 0) => g.rotateY(a).translate(Math.sin(a) * (r + out), y, Math.cos(a) * (r + out));
      if (look === 'wood' || round) { // 木构：一间一间，柱子、白墙、门窗，下面一圈栏杆
        const bays = Math.max(1, Math.min(7, Math.round(span / 3.1))) | 1; const bay = span / bays;
        for (let b = 0; b <= bays; b += 1) put('wood', at(new THREE.CylinderGeometry(.2, .22, h, 8).translate(-span / 2 + b * bay, h / 2, .06)));
        for (let b = 0; b < bays; b += 1) { const cx = -span / 2 + (b + .5) * bay; const open = b === (bays - 1) / 2; const hw = bay * (open ? .72 : .6); if (!open) put('white', at(boxOf(bay - .4, h * .8, .08).translate(cx, h * .06, .02))); put('dark', at(boxOf(hw, h * (open ? .7 : .4), .12).translate(cx, h * (open ? .04 : .3), .06))); }
        put('wood', at(boxOf(span, .34, .4).translate(0, h - .36, .06))); put('wood', at(boxOf(span, .22, .34).translate(0, h * .84, .06)));
        if (i) { put('wood', at(boxOf(span + 1.6, .12, .12).translate(0, .95, .95))); for (let b = 0; b <= bays * 2; b += 1) put('wood', at(boxOf(.1, .95, .1).translate(-(span + 1.6) / 2 + (b * (span + 1.6)) / (bays * 2), 0, .95))); }
        continue;
      }
      put('dark', boxOf(wide, h * (door ? .52 : .3), .14).translate(0, h * (door ? .06 : .3), 0).rotateY(a).translate(Math.sin(a) * r, y, Math.cos(a) * r)); }
    y += h;
    if (look === 'wood' || round) { const out = r + (round ? 2.6 : 1.9); const last = i === floors - 1; const rise = last ? out * .72 : 1.5; put('under', drum(n, out * .98, out * .98, .1, y - .1)); put(eave, drum(n, out, last ? .3 : r * .84, rise, y)); y += last ? rise : rise * .8; }
    else for (let q = 0; q < 3; q += 1) { const e = r + .3 + q * (look === 'glazed' ? .2 : .32); put(eave, drum(n, e, e, .22, y)); y += .22; }
  }
  if (!(look === 'wood' || round)) { put('ridge', drum(sides, side * .2, .2, side * .16 + 1, y)); y += side * .16 + 1; }
  put(look === 'glazed' || look === 'brick' ? 'ridge' : 'gold', new THREE.CylinderGeometry(.14, .55, 3.2, 8).translate(0, y + 1.4, 0));
  return y;
}

/** 小人：各朝男子常见的打扮。step(走了多少米, 快慢) 摆动手脚。 */
const DRESS: Record<Dress, { robe: number; trim: number; sash: number; sleeve: number; hem: number; hat: 'cap' | 'crown' | 'futou' | 'scarf' | 'brim' | 'square' }> = {
  han: { robe: 0x7c3a30, trim: 0x2d2420, sash: 0x2d2420, sleeve: .15, hem: .35, hat: 'cap' },
  jin: { robe: 0xcdbf9f, trim: 0x5d6b62, sash: 0x5d6b62, sleeve: .19, hem: .37, hat: 'crown' },
  tang: { robe: 0x3f6b70, trim: 0xe8dcc2, sash: 0x6e3524, sleeve: .088, hem: .3, hat: 'futou' },
  song: { robe: 0x6d7a52, trim: 0xe8dcc2, sash: 0x3a2c22, sleeve: .13, hem: .32, hat: 'scarf' },
  yuan: { robe: 0x9a6a34, trim: 0x4a2f1c, sash: 0x4a2f1c, sleeve: .075, hem: .36, hat: 'brim' },
  ming: { robe: 0x44608a, trim: 0xece4d2, sash: 0x2b2a33, sleeve: .16, hem: .33, hat: 'square' },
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
  const shade = add(group, new THREE.CircleGeometry(.42, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2a1c0c, transparent: true, opacity: .34, depthWrite: false }), 0, .03);
  shade.renderOrder = 1;
  const step = (walked: number, pace: number) => {
    const swing = Math.sin(walked * 2.1) * Math.min(1, pace); const wide = .42 + .3 * Math.max(0, pace - 1);
    legs[0].rotation.x = swing * wide; legs[1].rotation.x = -swing * wide; arms[0].rotation.x = -swing * wide * .95; arms[1].rotation.x = swing * wide * .95;
    body.position.y = Math.abs(Math.cos(walked * 2.1)) * .035 * Math.min(1, pace); body.rotation.x = .05 * Math.max(0, pace - 1);
  };
  const dispose = () => { group.traverse((part) => { if (part instanceof THREE.Mesh) { part.geometry.dispose(); (part.material as THREE.Material).dispose(); } }); group.removeFromParent(); };
  return { group, body, robe, step, dispose };
}
