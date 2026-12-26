/** 太阳影子分远近两张，并排画在同一张贴图里（左半远、右半近），不多占贴图位子。
 *  远的罩住身边一大片，格子粗；近的只罩二三十米，格子细，树干上的叶影、栏杆影才看不出方格。
 *  两张方向、远近深度都一样，近的就是远的里头放大的一块，所以着色器里只要挪一挪、放大几倍就能换算。 */
import * as THREE from 'three';

/** uSunNear：近图中心在远图上的位置、放大倍数（0 是没分两张）、近图少让一点厚度（影子贴得更紧）。 */
export const SUNMAP = { uSunNear: { value: new THREE.Vector4(0, 0, 0, 0) } };

/** 接在算影子那段代码里。sunSoft 是柔边的（三乘三格按远近加权，柔边正好跟格子一样宽），sunQuick 只看两个点，给远处的叶子。 */
export const SUN_PIXEL = `uniform vec4 uSunNear;
  vec2 sunTile(sampler2D map) { vec2 size = vec2(textureSize(map, 0)); if (uSunNear.z > 0.0) size.x *= .5; return size; }
  float sunCell(sampler2D map, vec2 at, vec2 tile, float side, float z) { return step(z, unpackRGBAToDepth(texelFetch(map, ivec2(clamp(at, vec2(0.0), tile - 1.0) + vec2(side * tile.x, 0.0)), 0))); }
  float sunTent(sampler2D map, vec2 p, float z, float side) { vec2 tile = sunTile(map); vec2 at = p * tile; vec2 f = fract(at); vec3 wx = vec3(1.0 - f.x, 1.0, f.x), wy = vec3(1.0 - f.y, 1.0, f.y); float sum = 0.0;
    for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) sum += wx[i] * wy[j] * sunCell(map, at + vec2(float(i) - 1.0, float(j) - 1.0), tile, side, z); return sum * .25; }
  float sunSoft(sampler2D map, vec3 c) { vec2 q = (c.xy - uSunNear.xy) * uSunNear.z; float off = uSunNear.z > 0.0 ? max(abs(q.x), abs(q.y)) : 1.0;
    float near = off < .48 ? sunTent(map, q + .5, c.z + uSunNear.w, 1.0) : 1.0; if (off < .42) return near; float far = sunTent(map, c.xy, c.z, 0.0); return off < .48 ? mix(near, far, smoothstep(.42, .48, off)) : far; }
  float sunQuick(sampler2D map, vec3 c, vec2 jit) { vec2 tile = sunTile(map); vec2 at = c.xy * tile; return .5 * (sunCell(map, at + jit, tile, 0.0, c.z) + sunCell(map, at - jit, tile, 0.0, c.z)); }
`;

/** 每半张多少格。两张加起来和原来一整张差不多大。 */
const SIZE = { small: 1024, plain: 2048, fine: 3072 };
/** 分两张之前的老尺寸：还没换上新质感时用。 */
const WHOLE = { small: 1536, plain: 3072, fine: 4096 };
export type SunTier = keyof typeof SIZE;

export function makeSunMap(sun: THREE.DirectionalLight) {
  const shadow = sun.shadow as THREE.DirectionalLightShadow & { _frameExtents: THREE.Vector2; _viewportCount: number; _viewports: THREE.Vector4[]; _frustum: THREE.Frustum }; const { uSunNear } = SUNMAP; const box = shadow.camera;
  shadow._viewports = [new THREE.Vector4(0, 0, 1, 1), new THREE.Vector4(1, 0, 1, 1)]; const seat = new THREE.Vector3(); const spot = new THREE.Vector3(); const mid = new THREE.Vector2(); const see = new THREE.Matrix4(); let [reach, near, now] = [85, 0, '']; const whole = shadow.updateMatrices.bind(shadow);
  const frame = (x: number, y: number, half: number) => { Object.assign(box, { left: x - half, right: x + half, bottom: y - half, top: y + half }); box.updateProjectionMatrix(); };
  // three 每画半张叫一次：先远后近。
  shadow.updateMatrices = ((light: THREE.Light, half = 0) => {
    // 两张都按自己的格子对齐（格子钉在世界上，不跟人走），重画的时候影子边上不跳。
    const [wide, grain] = [half ? near : reach, ((half ? near : reach) * 2) / shadow.mapSize.x]; if (!half) { frame(0, 0, reach); whole(light); }
    spot.set(0, 0, 0).applyMatrix4(box.matrixWorldInverse); const at = half ? seat.clone().applyMatrix4(box.matrixWorldInverse) : new THREE.Vector3(); const [x, y] = [spot.x + Math.round((at.x - spot.x) / grain) * grain, spot.y + Math.round((at.y - spot.y) / grain) * grain]; frame(x, y, wide);
    if (!half) { whole(light); mid.set(x, y); return; }
    see.multiplyMatrices(box.projectionMatrix, box.matrixWorldInverse); shadow._frustum.setFromProjectionMatrix(see); uSunNear.value.set((x - mid.x) / (reach * 2) + .5, (y - mid.y) / (reach * 2) + .5, reach / near, .00011);
  }) as typeof shadow.updateMatrices;
  /** 重画之前叫一次：罩多大一片、细的那张罩多大、以谁为中心；split 是分不分两张（要等新质感换上，老料子不认）。 */
  const lay = (tier: SunTier, split: boolean, far: number, close: number, x: number, y: number, z: number) => {
    reach = far; near = close; seat.set(x, y, z); Object.assign(box, { near: 1, far: 900 }); const key = `${tier}${split}`; if (!split) uSunNear.value.z = 0; if (key === now) return; now = key;
    shadow.mapSize.setScalar((split ? SIZE : WHOLE)[tier]); shadow._frameExtents.set(split ? 2 : 1, 1); shadow._viewportCount = split ? 2 : 1; shadow.map?.dispose(); shadow.map = null;
  };
  return { lay, /** 贴图分成几份，自己取影子的地方横着要除一下。 */ parts: () => shadow._viewportCount };
}
