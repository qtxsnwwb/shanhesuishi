/** 脚店门前的酒旗：青白相间的布，写「新酒」（《清明上河图》里脚店挂的就是这样的川字旗）。
 *  两面各贴一张，免得有一面字是反的。风里轻轻飘。 */
import * as THREE from 'three';
import { coat } from './walk-skin';

const [W, H] = [256, 640];

function cloth() {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const pen = canvas.getContext('2d')!; const luck = (i: number) => { const v = Math.sin(i * 91.7) * 43758.5453; return v - Math.floor(v); };
  pen.fillStyle = '#d6cbb0'; pen.fillRect(0, 0, W, H); pen.fillStyle = '#3a4e5c'; pen.fillRect(0, 0, 72, H); pen.fillRect(W - 72, 0, 72, H);
  pen.fillStyle = pen.strokeStyle = '#221a14'; pen.font = `112px ${getComputedStyle(document.documentElement).getPropertyValue('--font-kai') || 'KaiTi, serif'}`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineWidth = 3; [...'新酒'].forEach((word, i) => { pen.fillText(word, W / 2, 190 + i * 150); pen.strokeText(word, W / 2, 190 + i * 150); });
  for (let i = 0; i < 900; i += 1) { pen.fillStyle = i % 3 ? 'rgba(90,72,48,.07)' : 'rgba(240,230,205,.07)'; pen.fillRect(luck(i) * W, luck(i + .5) * H, 1 + luck(i + .3) * 3, 10 + luck(i + .7) * 70); } // 日晒雨淋的旧痕
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return map;
}

/** shape 是零件库里那片布，正面朝东（+x）；从东边看，贴图要左右翻过来。返回两片。 */
export function wineFlag(shape: THREE.BufferGeometry, rich: boolean): THREE.Mesh[] {
  const map = typeof document === 'undefined' || typeof getComputedStyle !== 'function' ? null : cloth();
  return [THREE.FrontSide, THREE.BackSide].map((side) => {
    const face = new THREE.BufferGeometry(); Object.entries(shape.attributes).forEach(([name, value]) => { if (name !== 'color') face.setAttribute(name, value); }); face.setIndex(shape.index);
    const uv = shape.attributes.uv; face.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: uv.count }, (_, i) => [side === THREE.FrontSide ? 1 - uv.getX(i) : uv.getX(i), uv.getY(i)]).flat(), 2));
    const paint = new THREE.MeshStandardMaterial({ map, side, roughness: .95 }); paint.addEventListener('dispose', () => map?.dispose());
    return new THREE.Mesh(face, rich ? coat(paint, 'wine-flag', { vertex: [['#include <begin_vertex>', '#include <begin_vertex>\n{ float loose = 1.0 - uv.y; transformed.x += (sin(uTime * 1.9 + position.y * 2.2 + position.z * 1.6) * .16 + sin(uTime * 3.1 + position.y * 4.0) * .05) * loose; }']] }) : paint);
  });
}
