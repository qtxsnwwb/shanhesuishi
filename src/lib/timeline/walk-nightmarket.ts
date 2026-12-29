/** 州桥夜市：御街两边一溜摊子，一摊一盏灯，灯下地上一团暖光。
 *  《东京梦华录》卷二「州桥夜市」记的是出朱雀门直到龙津桥一路的吃食摊，卖到三更；摊子怎么排、用什么家什是示意。
 *  灯本身发亮不费事，地上的光是贴上去的一片，不是真灯。 */
import * as THREE from 'three';
import type { Point } from './city-model';
import { place, type Chunk, type Paint } from './walk-parts';
import { luckAt, setProp } from './walk-props';
import type { Blocks, Frame } from './walk-space';

/** 地上的光斑：中间亮、边上淡，到夜里才显出来。跟着铺面的亮度走。 */
function pools(spots: Point[], paints: Record<Paint, THREE.Material>) {
  const shop = paints.shop as THREE.MeshStandardMaterial;
  const glow = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { power: { value: 0 } },
    vertexShader: 'varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float power; varying vec2 at; void main() { float d = clamp(1.0 - length(at), 0.0, 1.0); gl_FragColor = vec4(vec3(1.0, .52, .20) * d * d * power, 1.0); }',
  });
  const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), glow, spots.length); spots.forEach(([x, z], i) => mesh.setMatrixAt(i, place(x, .03, z, 0, 3.4, 1, 3.4)));
  mesh.addEventListener('dispose', () => { mesh.geometry.dispose(); glow.dispose(); }); mesh.frustumCulled = false; mesh.renderOrder = 1;
  Object.defineProperty(mesh, 'visible', { get: () => shop.emissiveIntensity > .02, set: () => {} });
  mesh.onBeforeRender = () => { glow.uniforms.power.value = Math.min(.34, shop.emissiveIntensity * .42); };
  return mesh;
}

type Need = { markets: Array<{ name: string; frame: Frame }>; axis: Point[] | null; lane: number; blocks: Blocks; paints: Record<Paint, THREE.Material>; plot: (x: number, z: number) => Chunk; lamps: Array<[number, number, number, number]>; level: (x: number, z: number, r: number) => boolean };

/** 返回站在摊前的位置，好让买东西的人过来。 */
export function nightMarket({ markets, axis, lane, blocks, paints, plot, lamps, level }: Need): { fronts: Array<[number, number, number]>; mesh: THREE.InstancedMesh | null } {
  const fronts: Array<[number, number, number]> = []; const spots: Point[] = []; if (!axis) return { fronts, mesh: null };
  const [a, b] = axis; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  markets.filter(({ name }) => name.includes('夜市')).forEach(({ frame: f }) => {
    const mid = (f.x - a[0]) * ux + (f.z - a[1]) * uz; const reach = Math.max(f.w * Math.abs(ux), f.d * Math.abs(uz)) / 2 + 26; // 夜市不止桥头那一块，往两头再摆一段
    for (const s of [1, -1]) for (let at = Math.max(6, mid - reach), i = 0; at < Math.min(long - 6, mid + reach); at += 5, i += 1) {
      if (i % 6 === 5) continue; // 留个口子走人
      const off = s * (lane - 6.6); const [x, z] = [a[0] + ux * at - uz * off, a[1] + uz * at + ux * off]; if (!blocks.free(x, z, 1.5) || !level(x, z, 1.8)) continue;
      const turn = Math.atan2(uz * s, -ux * s); const luck = luckAt(x, z, 11); const [c, n] = [Math.cos(turn), Math.sin(turn)]; const chunk = plot(x, z);
      const put = (name: string, side: number, out: number, y = 0, spin = 0) => setProp(chunk, name, place(x + c * side + n * out, y, z - n * side + c * out, turn + spin));
      if (luck < .62) { put('booth', 0, 0); put(luck < .4 ? 'wares-food' : 'wares-pottery', 0, 0, .757); } else { put('umbrella', 0, 0); put('table', 0, .1); put('dishes', 0, .1, .8, luck * 6); }
      put('jar', 1.55, -.5); if (luck > .3 && i % 2) put('basket-greens', -1.6, -.3, 0, luck * 5); if (i % 3 === 1) { put('stool', -.7, 1.35, 0, luck); put('stool', .6, 1.4, 0, luck * 3); }
      blocks.add(x, z, 2.7, 1.1, .8, turn); lamps.push([x + c * 1.05 + n * .72, 1.86, z - n * 1.05 + c * .72, 1]); spots.push([x + n * 1.1, z + c * 1.1]); fronts.push([x + n * .6, z + c * .6, turn]);
    }
  });
  return { fronts, mesh: spots.length ? pools(spots, paints) : null };
}
