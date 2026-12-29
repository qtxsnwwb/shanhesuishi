/** 街上有名有姓的店：招牌架、彩楼欢门、灯箱，牌子上写着店名。店挂在离它最近的一间铺子门口。
 *  架子由 scripts/walk/blender/props_song.py 做，字在这里写。 */
import * as THREE from 'three';
import type { Sign } from './city-model';
import { place, type Chunk } from './walk-parts';
import { hasProps, setProp } from './walk-props';
import { mist } from './walk-skin';
import { SHRINK, type Blocks } from './walk-space';

export type Signed = { name: string; kind: string; text: string; x: number; z: number; turn: number; sight: boolean; /** 离多近算到了，名牌多高；店铺不写。 */ reach?: number; high?: number };
const [CW, CH] = [96, 320];

/** 一块块竖牌子写在一张大图上。 */
function writeAll(words: string[]) {
  const cols = Math.min(16, words.length); const rows = Math.ceil(words.length / cols); const sheet = document.createElement('canvas'); sheet.width = cols * CW; sheet.height = rows * CH; const pen = sheet.getContext('2d')!; const face = getComputedStyle(document.documentElement).getPropertyValue('--font-kai') || 'KaiTi, serif';
  pen.textAlign = 'center'; pen.textBaseline = 'middle';
  words.forEach((word, i) => {
    const [x, y] = [(i % cols) * CW, Math.floor(i / cols) * CH]; pen.fillStyle = '#e6d7b2'; pen.fillRect(x, y, CW, CH); pen.fillStyle = '#2b2119'; const letters = [...word]; const lines = letters.length > 5 ? [letters.slice(0, Math.ceil(letters.length / 2)), letters.slice(Math.ceil(letters.length / 2))] : [letters];
    const size = Math.min(lines.length > 1 ? 44 : 78, (CH - 24) / lines[0].length); pen.font = `${size * .94}px ${face}`; pen.lineWidth = 2.5; pen.strokeStyle = '#2b2119'; lines.forEach((line, n) => line.forEach((letter, k) => { const at = [x + CW * (lines.length > 1 ? (n ? .27 : .73) : .5), y + CH / 2 + (k - (lines[0].length - 1) / 2) * size] as const; pen.fillText(letter, ...at); pen.strokeText(letter, ...at); })); // 从右往左写
  });
  const map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return { map, cell: (i: number) => { const [u, v] = [(i % cols) / cols, 1 - (Math.floor(i / cols) + 1) / rows]; return [u, v, u + 1 / cols, v + 1 / rows]; } };
}

/** fronts 是各家铺子门口（x、z、朝向）；挂上的店从里面挑一间最近的，一间只挂一家。 */
export function hangSigns(signs: Sign[], fronts: Array<[x: number, z: number, turn: number]>, blocks: Blocks, chunkAt: (x: number, z: number) => Chunk) {
  const used = new Set<number>(); const list: Signed[] = []; const faces: Array<{ word: string; at: THREE.Matrix4; w: number; h: number }> = [];
  signs.forEach((sign) => {
    const [ax, az] = [sign.at[0] / SHRINK, sign.at[1] / SHRINK]; let [best, gap] = [-1, sign.exact ? 0 : 34];
    if (!sign.exact) fronts.forEach(([x, z, turn], i) => { if (used.has(i) || (sign.faces !== undefined && Math.cos(turn - sign.faces) < .7)) return; const d = Math.hypot(x - ax, z - az); if (d < gap) { gap = d; best = i; } });
    if (best < 0 && !sign.exact) return; if (best >= 0) used.add(best); const [x, z, turn] = best >= 0 ? fronts[best] : [ax, az, sign.faces ?? 0]; const [s, c] = [Math.sin(turn), Math.cos(turn)]; const spot = (along: number, out: number) => [x + c * along + s * out, z - s * along + c * out] as const;
    list.push({ name: sign.name, kind: sign.kind ?? '店铺', text: sign.text, x, z, turn, sight: Boolean(sign.sight) }); if (!hasProps()) return;
    const [px, pz] = spot(3.7, 1.5); const pole = place(px, 0, pz, turn - Math.PI / 2); const chunk = chunkAt(x, z); setProp(chunk, 'signpost', pole); blocks.add(px, pz, .2, .2, 3.4);
    for (const f of [1, -1]) faces.push({ word: sign.board ?? sign.name, at: new THREE.Matrix4().multiplyMatrices(pole, place(.62, 2.19, f * .034, f > 0 ? 0 : Math.PI)), w: .44, h: 1.5 });
    if (sign.bower) { // 彩楼扎在门前，人从中间进
      const [name, wide, gate] = sign.bower === 'high' ? ['bower', 6.4, 2.5] : ['bower-low', 4.4, 2.1]; const [bx, bz] = spot(0, 3); setProp(chunk, name as string, place(bx, 0, bz, turn)); for (const f of [1, -1]) { const [qx, qz] = spot((f * ((wide as number) + (gate as number))) / 4, 3); blocks.add(qx, qz, ((wide as number) - (gate as number)) / 2, .95, 2.4, turn); }
    }
    (sign.lamps ?? []).forEach((word, i, all) => { const [lx, lz] = spot((i - (all.length - 1) / 2) * 1.5 + (all.length % 2 && i === (all.length - 1) / 2 ? 2.2 : i < (all.length - 1) / 2 ? -1.1 : 1.1 + (all.length % 2)), sign.exact ? 2.5 : 4.1); setProp(chunk, 'lightbox', place(lx, 0, lz, turn)); blocks.add(lx, lz, .55, .7, 1.6, turn); for (const f of [1, -1]) faces.push({ word, at: new THREE.Matrix4().multiplyMatrices(place(lx, .86, lz, turn), place(0, 0, f * .231, f > 0 ? 0 : Math.PI)), w: .42, h: 1.1 }); });
  });
  if (!faces.length) return { list, mesh: null, dispose: () => undefined };
  const words = [...new Set(faces.map(({ word }) => word))]; const { map, cell } = writeAll(words); const position: number[] = []; const normal: number[] = []; const uv: number[] = []; const index: number[] = []; const v = new THREE.Vector3();
  faces.forEach(({ word, at, w, h }, i) => { const [u0, v0, u1, v1] = cell(words.indexOf(word)); [[-.5, -.5, u0, v0], [.5, -.5, u1, v0], [.5, .5, u1, v1], [-.5, .5, u0, v1]].forEach(([a, b, s, t]) => { v.set(a * w, b * h, 0).applyMatrix4(at); position.push(v.x, v.y, v.z); v.set(0, 0, 1).transformDirection(at); normal.push(v.x, v.y, v.z); uv.push(s, t); }); const k = i * 4; index.push(k, k + 1, k + 2, k, k + 2, k + 3); });
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); const paint = new THREE.MeshStandardMaterial({ map, roughness: .92 }); mist(paint); const mesh = new THREE.Mesh(shape, paint); mesh.receiveShadow = true;
  return { list, mesh, dispose: () => { shape.dispose(); map.dispose(); paint.dispose(); } };
}
