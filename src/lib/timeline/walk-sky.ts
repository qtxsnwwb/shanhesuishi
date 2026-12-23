/** 街景的天：早晚的光色、云、天边的远山、夜里的星星。远山按真实方位画在天边，走多远都在那个方向。 */
import * as THREE from 'three';
import type { City } from './city-model';
import { seeded } from './walk-parts';

export type Hour = 'dawn' | 'day' | 'dusk' | 'night';
export const HOURS: Array<[Hour, string]> = [['dawn', '清晨'], ['day', '白天'], ['dusk', '黄昏'], ['night', '夜里']];
type Look = { top: number; mid: number; low: number; sun: number; power: number; from: [number, number, number]; air: number; soil: number; fill: number; cloud: number; thick: number; hill: number; bright: number; lamps: boolean; glow: number };
/** from 是太阳（夜里是月亮）在哪边：x 往东、z 往南。 */
export const LOOKS: Record<Hour, Look> = {
  dawn: { top: 0x86a9c4, mid: 0xd9d3c6, low: 0xf4dcbc, sun: 0xffcf9a, power: 2.9, from: [168, 74, 44], air: 0xdce4ec, soil: 0xb39a78, fill: 1.35, cloud: 0xfff0de, thick: .75, hill: 0x7f90a0, bright: 1.02, lamps: false, glow: 0 },
  day: { top: 0x5f97c0, mid: 0xb4d0da, low: 0xe9dfc6, sun: 0xffe3b4, power: 3.3, from: [-124, 170, 96], air: 0xdfeaf0, soil: 0xb89b6c, fill: 1.55, cloud: 0xffffff, thick: .85, hill: 0x748c92, bright: 1.02, lamps: false, glow: 0 },
  dusk: { top: 0x5b7391, mid: 0xcf9f86, low: 0xf0b582, sun: 0xffb27c, power: 2.5, from: [-170, 58, 40], air: 0xc9bccb, soil: 0xa27f62, fill: 1.12, cloud: 0xf7b48c, thick: .9, hill: 0x7d6f80, bright: 1, lamps: true, glow: .45 },
  night: { top: 0x0a1222, mid: 0x18243a, low: 0x26324a, sun: 0x9db4e0, power: .75, from: [-70, 160, 96], air: 0x7f95c2, soil: 0x3a3230, fill: .62, cloud: 0x3a4660, thick: .5, hill: 0x131c2d, bright: 1.12, lamps: true, glow: 1 },
};
/** 夜里街上的规矩。market 是有夜市，别的都禁行。 */
export const NIGHTS: Record<string, { market?: boolean; text: string }> = {
  han: { text: '汉代也有夜禁：《史记》说李广夜里回来，在霸陵亭被亭尉喝住，只好在亭下过夜。' },
  old: { text: '那时候城门入夜就关，街上不许随便走。具体几更禁行史书记得不细，这里照唐朝的样子示意。' },
  tang: { text: '唐朝入夜敲过街鼓就关坊门，街上不许走人，犯夜的要打二十下。所以只剩守门的兵。' },
  song: { market: true, text: '汴京夜里不冷清：965 年宋太祖下诏，三更以前不许禁夜市。《东京梦华录》说马行街的夜市开到三更，五更又开门。' },
  linan: { market: true, text: '《梦粱录》说临安大街上买卖昼夜不停，到三四更游人才稀，五更又有人赶早市。' },
  yuan: { text: '元朝一更三点敲过钟就不许上街，五更三点再敲钟才放行，犯夜的要打二十七下。' },
  ming: { text: '明朝京城一更三点以后不许上街，犯夜的要挨打；急病、生孩子、办丧事和公差除外。' },
};

const rgb = (hex: number) => new THREE.Color(hex);
export function makeSky(city: City, small: boolean) {
  const group = new THREE.Group(); const own: Array<{ dispose: () => void }> = []; const keep = <T extends { dispose: () => void }>(item: T) => { own.push(item); return item; };
  const canvas = document.createElement('canvas'); canvas.width = 4; canvas.height = 512; const pen = canvas.getContext('2d')!; const map = keep(new THREE.CanvasTexture(canvas)); map.colorSpace = THREE.SRGBColorSpace;
  const layer = (geometry: THREE.BufferGeometry, material: THREE.Material, order: number) => { const mesh = new THREE.Mesh(keep(geometry), keep(material)); mesh.renderOrder = order; mesh.frustumCulled = false; group.add(mesh); return mesh; };
  layer(new THREE.SphereGeometry(2600, 24, 32), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }), -10);

  // ---- 星星 ----
  const random = seeded(71); const stars = new THREE.BufferGeometry(); stars.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 700 }, () => { const a = random() * Math.PI * 2; const y = .06 + random() * .94; const r = Math.sqrt(1 - y * y); return [Math.cos(a) * r * 2500, y * 2500, Math.sin(a) * r * 2500]; }).flat(), 3));
  const starry = new THREE.Points(keep(stars), keep(new THREE.PointsMaterial({ color: 0xdfe6f5, size: small ? 1.6 : 1.9, sizeAttenuation: false, transparent: true, opacity: .75, fog: false, depthWrite: false, toneMapped: false }))); starry.renderOrder = -9; starry.frustumCulled = false; group.add(starry);

  // ---- 云 ---- 噪声铺在头顶一个平面上，往天边自然变小变密。
  const [w, h] = small ? [512, 128] : [1024, 256]; const sheet = document.createElement('canvas'); sheet.width = w; sheet.height = h; const brush = sheet.getContext('2d')!; const image = brush.createImageData(w, h);
  const grid = new Float32Array(64 * 64).map(() => random()); const at = (x: number, y: number) => grid[(y & 63) * 64 + (x & 63)];
  const noise = (x: number, y: number) => { const [i, k] = [Math.floor(x), Math.floor(y)]; const [u, v] = [x - i, y - k]; const [s, t] = [u * u * (3 - 2 * u), v * v * (3 - 2 * v)]; const a = at(i, k) + (at(i + 1, k) - at(i, k)) * s; return a + (at(i, k + 1) + (at(i + 1, k + 1) - at(i, k + 1)) * s - a) * t; };
  const pile = (x: number, y: number) => noise(x, y) * .5 + noise(x * 2.1 + 9, y * 2.1) * .27 + noise(x * 4.3, y * 4.3 + 5) * .15 + noise(x * 8.7, y * 8.7) * .08;
  for (let k = 0; k < h; k += 1) for (let i = 0; i < w; i += 1) {
    const up = ((h - k - .5) / h) * (Math.PI / 2); const a = (i / w) * Math.PI * 2; const flat = Math.min(9, 1 / Math.tan(up + .09)); const [x, y] = [Math.cos(a) * flat * 1.5 + 20, Math.sin(a) * flat * 2.3 + 20];
    const v = pile(x, y); const cover = Math.max(0, Math.min(1, (v - .545) / .17)); const lit = Math.max(0, Math.min(1, (pile(x + .16, y + .1) - v) * 3 + .82)); const id = (k * w + i) * 4;
    const tone = 205 + lit * 50; image.data.set([tone, tone, tone + 3, 255 * cover * cover * (3 - 2 * cover) * Math.min(1, up / .16)], id);
  }
  brush.putImageData(image, 0, 0); const cloudMap = keep(new THREE.CanvasTexture(sheet)); cloudMap.colorSpace = THREE.SRGBColorSpace; cloudMap.wrapS = THREE.RepeatWrapping;
  const cloudy = new THREE.MeshBasicMaterial({ map: cloudMap, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false, toneMapped: false }); const clouds = layer(new THREE.SphereGeometry(2450, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), cloudy, -8);

  // ---- 远山 ---- 两层山影，越远越淡，山脚融进雾里。
  const ridges = (city.walk?.skyline ?? []).flatMap((range, n) => [0, 1].map((deep) => {
    const count = Math.max(8, Math.round((range.to - range.from) * 2.2)); const position: number[] = []; const index: number[] = []; const seed = n * 17 + deep * 5; const r = 2300 - deep * -40;
    for (let i = 0; i <= count; i += 1) {
      const t = i / count; const a = ((range.from + (range.to - range.from) * t) * Math.PI) / 180; const edge = Math.min(1, Math.min(t, 1 - t) * 4.5); const rise = (.35 + pile(t * count * .085 + seed, seed * 1.7) * 1.05 + (noise(t * count * .6, seed + 3) - .5) * .12) * (deep ? 1.12 : .72) * edge * (3 - 2 * edge) * edge;
      const high = r * Math.tan((range.high * 2.7 * rise * Math.PI) / 180); position.push(Math.sin(a) * r, -30, -Math.cos(a) * r, Math.sin(a) * r, high, -Math.cos(a) * r); if (i) { const k = i * 2; index.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(position.length), 3)); geometry.setIndex(index);
    layer(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, depthWrite: false, toneMapped: false }), deep ? -7 : -6); return { geometry, deep };
  }));

  const set = (hour: Hour) => {
    const look = LOOKS[hour]; const css = (hex: number) => `#${hex.toString(16).padStart(6, '0')}`; const shade = pen.createLinearGradient(0, 0, 0, 512); ([[0, look.top], [.4, look.mid], [.497, look.low], [1, look.low]] as const).forEach(([stop, hex]) => shade.addColorStop(stop, css(hex))); pen.fillStyle = shade; pen.fillRect(0, 0, 4, 512); map.needsUpdate = true;
    starry.visible = hour === 'night'; cloudy.color.setHex(look.cloud); cloudy.opacity = look.thick;
    ridges.forEach(({ geometry, deep }) => { const color = geometry.attributes.color; const foot = rgb(look.low); const peak = rgb(look.hill).lerp(foot, deep ? .42 : .12); for (let i = 0; i < color.count; i += 1) { const c = i % 2 ? peak : foot; color.setXYZ(i, c.r, c.g, c.b); } color.needsUpdate = true; });
  };
  return { group, set, drift: (seconds: number) => { clouds.rotation.y = seconds * .0016; }, dispose: () => { own.forEach((item) => item.dispose()); group.removeFromParent(); } };
}
