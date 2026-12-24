/** 房屋立面：窗、门、敞铺、光墙四格一张。同一遍画出四样东西——颜色、凹凸、用料、夜里透出的灯光，
 *  所以柱子是圆的、窗棂是凸的、灯光只从窗纸里出来。格子的位置和 walk-parts.ts 的 facade 一样，门扇照样能裁下来推开。 */
import * as THREE from 'three';
import type { Bay, Era } from './walk-parts';

type Pen = CanvasRenderingContext2D;
type Skin = { map: THREE.Texture; relief: THREE.Texture; glow: THREE.Texture };
type Look = { wood: string; leaf: string; plaster: string; plain: string; paper: string };
const LOOK: Record<Era, Look> = {
  han: { wood: '#7f4a36', leaf: '#5f3c2a', plaster: '#dfd0b0', plain: '#6b4a36', paper: '#3a2a1e' },
  jin: { wood: '#964232', leaf: '#7a3626', plaster: '#e6d9bc', plain: '#75503a', paper: '#33251b' },
  tang: { wood: '#964232', leaf: '#7a3626', plaster: '#eadfc4', plain: '#75503a', paper: '#33251b' },
  song: { wood: '#84402f', leaf: '#74422d', plaster: '#dccfb2', plain: '#684a38', paper: '#d8c9a4' },
  ming: { wood: '#94302a', leaf: '#8f3226', plaster: '#a04838', plain: '#5b4a3e', paper: '#dccfae' },
};
/** 用料：0 是灰墙，0.6 是竖着的木头，1 是横着的木头。 */
const WALL = 0; const POST = .6; const BEAM = 1;

export function facadeSkin(era: Era, small: boolean): Record<'grand' | 'plain', Skin> {
  const scale = small ? 1 : 2; const [W, H] = [1024 * scale, 256 * scale];
  const make = (grand: boolean): Skin => {
    const pens = Array.from({ length: 4 }, () => { const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const pen = canvas.getContext('2d', { willReadFrequently: true })!; pen.scale(scale, scale); return pen; }); const [ink, high, kind, light] = pens as [Pen, Pen, Pen, Pen];
    const look = LOOK[era]; const wood = grand ? look.wood : look.plain; const brick = era === 'ming' && !grand; const leafy = era === 'song' || era === 'ming';
    const grey = (v: number) => { const k = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${k},${k},${k})`; };
    let ox = 0;
    /** 一块：左上角、大小、颜色、多高（0 到 1，1 约四寸）、用料。 */
    const slab = (x: number, y: number, w: number, h: number, color: string, up: number, stuff = POST) => { for (const [pen, style] of [[ink, color], [high, grey(up)], [kind, grey(stuff)], [light, '#000']] as const) { pen.fillStyle = style; pen.fillRect(ox + x, y, w, h); } };
    /** 圆柱：两边低、中间高。 */
    const round = (x: number, y: number, w: number, h: number, color: string, low: number, up: number) => { slab(x, y, w, h, color, up); const shade = high.createLinearGradient(ox + x, 0, ox + x + w, 0); for (let i = 0; i <= 8; i += 1) { const t = i / 4 - 1; shade.addColorStop(i / 8, grey(low + (up - low) * Math.sqrt(Math.max(0, 1 - t * t)))); } high.fillStyle = shade; high.fillRect(ox + x, y, w, h); };
    /** 横木，上下两边倒圆。 */
    const beam = (x: number, y: number, w: number, h: number, color: string, up: number) => { slab(x, y, w, h, color, up, BEAM); high.fillStyle = grey(up - .1); high.fillRect(ox + x, y, w, 1.2); high.fillRect(ox + x, y + h - 1.2, w, 1.2); };
    /** 窗纸或窗洞：夜里透光的地方。 */
    const paper = (x: number, y: number, w: number, h: number, hot = '#d9822f') => { slab(x, y, w, h, look.paper, .1, WALL); const cx = ox + x + w / 2; const shade = light.createRadialGradient(cx, y + h * .6, 2, cx, y + h * .6, Math.max(w, h) * .8); shade.addColorStop(0, hot); shade.addColorStop(1, '#4a1c05'); light.fillStyle = shade; light.fillRect(ox + x, y, w, h); };
    const line = (color: string, up: number, width: number, path: (pen: Pen) => void) => { for (const [pen, style] of [[ink, color], [high, grey(up)], [kind, grey(POST)], [light, '#000']] as const) { pen.strokeStyle = style; pen.lineWidth = width; pen.beginPath(); path(pen); pen.stroke(); } };
    /** 一扇格子门、格子窗：边框、格心，下面裙板。 */
    const lattice = (x: number, y: number, w: number, h: number, frame: string, bar: string, slant: boolean, panel: number) => {
      const heart = h * (1 - panel) - (panel > .1 ? 16 : 10); slab(x + .8, y, w - 1.6, h, frame, .56); paper(x + 6, y + 6, w - 12, heart);
      for (const pen of pens) { pen.save(); pen.beginPath(); pen.rect(ox + x + 6, y + 6, w - 12, heart); pen.clip(); }
      const [l, t] = [ox + x, y]; const step = grand ? 9 : 8;
      if (slant) line(bar, .42, 2.1, (pen) => { for (let k = -h; k < w + h; k += step + 1.4) { pen.moveTo(l + k, t); pen.lineTo(l + k + h, t + h); pen.moveTo(l + k, t); pen.lineTo(l + k - h, t + h); } });
      else line(bar, .42, 1.9, (pen) => { for (let k = 6 + step; k < w - 7; k += step) { pen.moveTo(l + k, t); pen.lineTo(l + k, t + h); } for (let k = 6 + step * 1.6; k < heart + 4; k += step * 1.6) { pen.moveTo(l, t + k); pen.lineTo(l + w, t + k); } });
      pens.forEach((pen) => pen.restore());
      if (panel > .1) { const low = y + heart + 14; slab(x + 6, low, w - 12, y + h - low - 7, frame, .4); slab(x + 10, low + 5, w - 20, y + h - low - 17, frame, .52); beam(x + 1, low - 6, w - 2, 5, frame, .6); }
    };
    const plank = (x: number, y: number, w: number, h: number, color: string) => { for (let k = 0; k < 4; k += 1) { slab(x + (k * w) / 4, y, w / 4, h, color, .42 + (k % 2) * .03); slab(x + (k * w) / 4, y, .9, h, '#1d120c', .22); } };
    (['window', 'door', 'open', 'plain'] as Array<Bay | 'plain'>).forEach((bay, i) => {
      const [w, h] = [256, 256]; ox = i * 256; pens.forEach((pen) => { pen.save(); pen.beginPath(); pen.rect(ox, 0, w, h); pen.clip(); });
      slab(0, 0, w, h, brick ? '#8b8a84' : look.plaster, .22, WALL);
      if (brick) for (let y = 0, row = 0; y < h; y += 7.1, row += 1) for (let x = row % 2 ? -12 : 0; x < w; x += 24) { const v = 118 + ((Math.sin(row * 12.9 + x * 7.3) * 43758.5) % 1) * 26; slab(x + .6, y + .6, 22.8, 5.9, `rgb(${v + 2},${v},${v - 6})`, .27, WALL); }
      if (bay === 'plain') { if (!brick) { beam(0, 26, w, 14, wood, .42); beam(0, 242, w, 14, wood, .42); } pens.forEach((pen) => pen.restore()); return; }
      if (era === 'ming' && grand) { // 额枋：青绿彩画，描金线
        slab(0, 0, w, 51, '#2d5a76', .5, BEAM); slab(0, 26, w, 7, '#3b7860', .38, BEAM); slab(70, 2, 116, 22, '#3b7860', .54, BEAM); slab(80, 6, 96, 14, '#2d5a76', .56, BEAM); for (const [x, y, a, b] of [[0, 24, w, 2], [0, 33, w, 2], [68, 0, 2, 24], [186, 0, 2, 24], [98, 11, 60, 4], [0, 48, w, 3]]) slab(x, y, a, b, '#d3a64e', .58, BEAM);
      } else if (era === 'han' && grand) { beam(0, 20, w, 20, wood, .52); beam(0, 118, w, 9, wood, .44); for (let x = 40; x < w; x += 58) slab(x, 118.5, 16, 8, '#c9a04c', .56, BEAM); } else beam(0, 26, w, 18, wood, .5);
      if ((era === 'jin' || era === 'tang') && grand) line(wood, .5, 9, (pen) => { if (era === 'jin') { pen.moveTo(ox + 90, 26); pen.lineTo(ox + 128, 2); pen.lineTo(ox + 166, 26); } else { pen.moveTo(ox + 88, 26); pen.quadraticCurveTo(ox + 116, 22, ox + 128, 3); pen.quadraticCurveTo(ox + 140, 22, ox + 168, 26); } });
      const bar = era === 'ming' && grand ? '#c9973f' : era === 'ming' ? '#4a3527' : '#6b4530';
      if (bay === 'window') {
        if (!leafy) {
          const [x, y, a, b] = era === 'han' ? [70, 68, w - 140, 44] : [50, 78, w - 100, 96]; slab(x - 7, y - 7, a + 14, b + 14, wood, .5); paper(x + 2, y + 2, a - 4, b - 4, '#a85a1c');
          for (let k = x + 7; k < x + a - 8; k += 13) round(k, y + 2, 7.4, b - 4, grand && era !== 'han' ? '#6f7f58' : '#80604a', .2, .44); if (era !== 'han') beam(18, 196, w - 36, 9, wood, .42);
        } else if (grand) { slab(18, 186, w - 36, 58, era === 'ming' ? '#777a70' : '#c6b18a', .36, WALL); beam(14, 182, w - 28, 7, wood, .52); for (let k = 0; k < 4; k += 1) lattice(20 + k * 54, 54, 53, 128, era === 'ming' ? look.leaf : '#7d4a34', bar, era === 'ming', .02); }
        else { slab(56, 80, w - 112, 88, wood, .5); for (let k = 0; k < 2; k += 1) lattice(64 + k * 65, 88, 63, 72, '#72503a', bar, false, .02); beam(50, 166, w - 100, 7, wood, .6); }
      }
      if (bay === 'door') {
        if (leafy && grand) for (let k = 0; k < 4; k += 1) lattice(20 + k * 54, 54, 53, h - 56, era === 'ming' ? look.leaf : '#7d4a34', bar, era === 'ming', .34);
        else {
          slab(40, 55, w - 80, h - 55, wood, .52); plank(48, 62, w / 2 - 49, h - 62, look.leaf); plank(w / 2 + 1, 62, w / 2 - 49, h - 62, look.leaf); slab(w / 2 - 1.2, 62, 2.4, h - 62, '#1a0e09', .16);
          const dots = grand && era !== 'han' ? Array.from({ length: 35 }, (_, q) => [66 + (q % 7) * 20.6, 88 + Math.floor(q / 7) * 34, 4]) : []; const gold = '#cfa24e';
          for (const [cx, cy, r] of dots) for (const [pen, style] of [[ink, gold], [high, grey(.8)], [kind, grey(0)]] as const) { pen.fillStyle = style; pen.beginPath(); pen.arc(ox + cx, cy, r, 0, 7); pen.fill(); }
          if (!dots.length) for (const cx of [w / 2 - 16, w / 2 + 16]) line('#a98a48', .62, 2.6, (pen) => pen.arc(ox + cx, 156, 6.4, 0, 7));
        }
      }
      if (bay === 'open') {
        slab(18, 48, w - 36, h - 48, '#2a1c12', .02, WALL); const deep = ink.createLinearGradient(0, 50, 0, h); deep.addColorStop(0, '#17100b'); deep.addColorStop(1, '#4d3825'); ink.fillStyle = deep; ink.fillRect(ox + 18, 48, w - 36, h - 48); { const shade = light.createRadialGradient(ox + 128, 160, 6, ox + 128, 160, 130); shade.addColorStop(0, '#ffa545'); shade.addColorStop(1, '#3a1604'); light.fillStyle = shade; light.fillRect(ox + 18, 48, w - 36, h - 48); }
        const goods = ['#a05c3a', '#c9aa70', '#6d7f86', '#b08360', '#86503f', '#c2ba9c']; for (const [q, y] of [92, 134, 176].entries()) { beam(28, y, w - 56, 5, '#7a583a', .3); for (let x = 34, n = 0; x < w - 44; n += 1) { const r = Math.abs(Math.sin(n * 7.7 + q * 3.1)); const [a, b] = [9 + r * 9, 9 + ((r * 7.3) % 1) * 15]; if (r > .12) slab(x, y - b, a, b, goods[(n * 5 + q * 2) % 6], .24, WALL); x += a + 3 + r * 5; } }
      }
      round(0, 0, 18, h, wood, .3, .95); round(w - 18, 0, 18, h, wood, .3, .95); beam(18, h - 14, w - 36, 14, wood, .46);
      pens.forEach((pen) => pen.restore());
    });
    // 高低换算成朝向；凹进去的角落顺带压暗。
    const read = (pen: Pen) => pen.getImageData(0, 0, W, H).data; const [up, stuff] = [read(high), read(kind)]; const n = W * H; const tall = new Float32Array(n); for (let k = 0; k < n; k += 1) tall[k] = up[k * 4] / 255;
    const smooth = (from: Float32Array, r: number) => { const a = new Float32Array(n); const b = new Float32Array(n); for (let y = 0; y < H; y += 1) { let sum = 0; const row = y * W; for (let x = -r; x <= r; x += 1) sum += from[row + Math.max(0, Math.min(W - 1, x))]; for (let x = 0; x < W; x += 1) { a[row + x] = sum / (r * 2 + 1); sum += from[row + Math.min(W - 1, x + r + 1)] - from[row + Math.max(0, x - r)]; } } for (let x = 0; x < W; x += 1) { let sum = 0; for (let y = -r; y <= r; y += 1) sum += a[Math.max(0, Math.min(H - 1, y)) * W + x]; for (let y = 0; y < H; y += 1) { b[y * W + x] = sum / (r * 2 + 1); sum += a[Math.min(H - 1, y + r + 1) * W + x] - a[Math.max(0, y - r) * W + x]; } } return b; };
    const soft = smooth(tall, 1); const around = smooth(smooth(tall, 5 * scale), 4 * scale); const data = new Uint8Array(n * 4);
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const k = y * W + x; const dx = (soft[y * W + Math.max(0, x - 1)] - soft[y * W + Math.min(W - 1, x + 1)]) * 5; const dy = (soft[Math.min(H - 1, y + 1) * W + x] - soft[Math.max(0, y - 1) * W + x]) * 5; const long = Math.hypot(dx, dy, 1); const flip = ((H - 1 - y) * W + x) * 4; const sky = .62 + .38 * Math.min(1, y / (H * .3)); /* 檐下暗 */ data[flip] = 128 + (dx / long) * 127; data[flip + 1] = 128 - (dy / long) * 127; data[flip + 2] = stuff[k * 4]; data[flip + 3] = 255 * Math.max(.3, Math.min(1, 1 - Math.max(0, around[k] - tall[k]) * 1.5)) * sky; }
    const relief = new THREE.DataTexture(data, W, H); const map = new THREE.CanvasTexture(ink.canvas); const glow = new THREE.CanvasTexture(light.canvas); map.colorSpace = glow.colorSpace = THREE.SRGBColorSpace;
    for (const texture of [relief, map, glow]) { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = small ? 2 : 8; texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.needsUpdate = true; }
    return { map, relief, glow };
  };
  return { grand: make(true), plain: make(false) };
}
