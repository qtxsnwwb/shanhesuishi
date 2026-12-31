/** 整座城从上往下看的一张图，给料子看的：红是有房子、墙的地方（往外晕开一点，墙根屋角就暗下来），绿是人踩秃的地，蓝是离水多近、水有多深。
 *  地上哪里长草、哪里发湿、水边哪里浅，都照这张图。 */
import * as THREE from 'three';
import type { Point } from './city-model';
import { eaveMap } from './walk-eaves';
import { AIR } from './walk-skin';
import type { Blocks } from './walk-space';

type Land = { box: [x0: number, z0: number, x1: number, z1: number]; /** 踩秃的地：城里、坊里、院子、大街。 */ bare: Point[][]; /** 门洞和门前：绿画成九成，墙根的杂草认得出来，不在这里长。 */ lanes?: Point[][]; /** 园子，长草。 */ green: Point[][]; /** 湖岸的草地：先铺的 early 块地以后、街和院子以前画。 */ banks?: Point[][]; early?: number; hills: Point[][]; lakes: Point[][]; /** 石头砌岸的池子：水满到岸边。 */ stony?: Point[][]; rivers: Array<{ line: Point[]; half: number }>; /** 当中有岛的整片水面。 */ net?: Array<{ ring: Point[]; holes: Point[][] }>; /** 走船的窄溪：按上面的算法两边都是浅滩，当中没剩多少水，单独画足。wide 是水有多宽。 */ brooks?: Array<{ line: Point[]; wide: number }>; blocks: Blocks };
/** 离岸几米，蓝是多少：岸上 6 米开始发潮，岸边正好一半，水里 5 米以外算深。 */
const SHORE: Array<[number, number]> = [[6, .1], [3.5, .22], [1.6, .36], [0, .52], [-1.2, .64], [-2.6, .78], [-5, 1]];

export function landMap({ box: [x0, z0, x1, z1], bare, lanes = [], banks = [], early = 0, green, hills, lakes, stony = [], rivers, net = [], brooks = [], blocks }: Land, small: boolean) {
  const [wide, deep] = [x1 - x0, z1 - z0]; const k = (small ? 1024 : 2048) / Math.max(wide, deep); const canvas = document.createElement('canvas'); canvas.width = Math.ceil(wide * k); canvas.height = Math.ceil(deep * k);
  const pen = canvas.getContext('2d')!; pen.fillStyle = '#000'; pen.fillRect(0, 0, canvas.width, canvas.height); pen.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); pen.lineJoin = 'round'; pen.lineCap = 'round';
  const trace = (points: Point[], closed = true) => { pen.beginPath(); points.forEach(([x, z], i) => (i ? pen.lineTo(x, z) : pen.moveTo(x, z))); if (closed) pen.closePath(); };
  const tone = (r: number, g: number, b: number) => `rgb(${[r, g, b].map((v) => Math.round(v * 255)).join()})`;
  pen.fillStyle = tone(0, 1, 0); bare.forEach((ring, i) => { if (i === early) { pen.fillStyle = tone(0, .16, 0); banks.forEach((one) => { trace(one); pen.fill(); }); pen.fillStyle = tone(0, 1, 0); } trace(ring); pen.fill(); });
  pen.fillStyle = tone(0, .9, 0); lanes.forEach((ring) => { trace(ring); pen.fill(); });
  pen.fillStyle = tone(0, .16, 0); green.forEach((ring) => { trace(ring); pen.fill(); }); pen.fillStyle = tone(0, 1, 0); hills.forEach((ring) => { trace(ring); pen.fill(); }); // 山坡上不撒贴地的草
  // 水：一圈一圈往里加深。每个颜色取大的，几条河连着也不会叠过头。
  pen.globalCompositeOperation = 'lighten';
  for (const [off, blue] of SHORE) { pen.strokeStyle = pen.fillStyle = tone(0, 0, blue); rivers.forEach(({ line, half }) => { if (half + off < .5) return; trace(line, false); pen.lineWidth = (half + off) * 2; pen.stroke(); }); if (off >= 0) lakes.forEach((ring) => { trace(ring); pen.lineWidth = off * 2 || .01; pen.stroke(); pen.fill(); }); }
  lakes.forEach((ring) => { pen.save(); trace(ring); pen.clip(); pen.globalCompositeOperation = 'lighten'; pen.fillStyle = tone(0, 0, 1); pen.fill(); pen.globalCompositeOperation = 'source-over'; for (const [off, blue] of [...SHORE].reverse()) if (off < 0) { const next = SHORE[SHORE.findIndex(([d]) => d === off) - 1][1]; pen.strokeStyle = tone(0, 0, (blue + next) / 2 - .06); pen.lineWidth = -off * 2; trace(ring); pen.stroke(); } pen.restore(); });
  // 整片的水面：外圈和岛岸都是岸，水里从岸边往当中一圈圈加深；湖和河相接的地方不留印子。
  net.forEach(({ ring, holes }) => { const all = () => { pen.beginPath(); [ring, ...holes].forEach((one) => { one.forEach(([x, z], i) => (i ? pen.lineTo(x, z) : pen.moveTo(x, z))); pen.closePath(); }); };
    for (const [off, blue] of SHORE) if (off > 0) { all(); pen.strokeStyle = tone(0, 0, blue); pen.lineWidth = off * 2; pen.stroke(); }
    pen.save(); all(); pen.clip('evenodd'); pen.fillStyle = tone(0, 0, 1); pen.fill('evenodd'); pen.globalCompositeOperation = 'source-over'; for (const [off, blue] of [...SHORE].reverse()) if (off < 0) { const next = SHORE[SHORE.findIndex(([d]) => d === off) - 1][1]; all(); pen.strokeStyle = tone(0, 0, (blue + next) / 2 - .06); pen.lineWidth = -off * 2; pen.stroke(); } pen.restore(); pen.globalCompositeOperation = 'lighten'; });
  for (const [cut, blue] of [[0, .62], [1.4, .8]]) brooks.forEach(({ line, wide }) => { trace(line, false); pen.globalCompositeOperation = 'lighten'; pen.strokeStyle = tone(0, 0, blue); pen.lineWidth = wide - cut; pen.stroke(); });
  pen.globalCompositeOperation = 'lighten'; pen.fillStyle = pen.strokeStyle = tone(0, 0, .8); stony.forEach((ring) => { trace(ring); pen.lineWidth = 1; pen.stroke(); pen.fill(); });
  // 房子和墙：本身满格，往外晕两圈。
  pen.globalCompositeOperation = 'lighter';
  const solid = [...blocks.all()].filter((block) => block.low < 1 && block.top - block.low > 1.1 && !block.crowd && Math.max(block.hw, block.hd) > .7);
  for (const [out, red] of [[1.7, .2], [.7, .3], [-.1, 1]] as const) { solid.forEach(({ x, z, cos, sin, hw, hd, low, top }) => { /* 牲口、摊子这些小东西晕得浅，脚边不长墙根草 */ pen.fillStyle = tone(out === .7 && top - low < 2.6 && Math.max(hw, hd) < 2 ? .08 : red, 0, 0); pen.setTransform(k * cos, -k * sin, k * sin, k * cos, (x - x0) * k, (z - z0) * k); pen.fillRect(-hw - out, -hd - out, (hw + out) * 2, (hd + out) * 2); }); }
  const texture = new THREE.CanvasTexture(canvas); texture.flipY = false; texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter;
  const eaves = eaveMap(blocks.all(), [x0, z0], k, canvas.width, canvas.height);
  return { texture, use: () => { AIR.uLand.value = texture; AIR.uEaves.value = eaves; AIR.uLandBox.value.set(x0, z0, k / canvas.width, k / canvas.height); }, dispose: () => { if (AIR.uLand.value === texture) AIR.uLand.value = null; if (AIR.uEaves.value === eaves) AIR.uEaves.value = null; texture.dispose(); eaves.dispose(); } };
}
