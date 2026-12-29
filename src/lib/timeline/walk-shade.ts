/** 人的影子。分两种：
 *  真影子——主角和身边十来个人每帧画进一张小影子图，影子跟着动作走，落在坡上、台阶上、墙上都对；
 *  软影——远处的人、画得慢的机器上所有的人，用一片中间深、边上化开的影子，朝背光那边拉长。脚跟底下那一小团暗影，两种都有。
 *  房子的影子另有一张大图，走远了才重画，不归这里管。 */
import * as THREE from 'three';
import { REHEARSAL } from './walk-warm';
import { SUNMAP } from './walk-sunmap';

/** 还没有真影子图时顶替的一格空图。料子里认的是能比远近的深度图，留空的话 three 会绑一张普通彩色图上去，显卡嫌对不上，整件东西就不画了。 */
export const BLANK = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); BLANK.compareFunction = THREE.LessEqualCompare; BLANK.needsUpdate = true;
/** 真影子图，和怎么从世界位置找到图上的位置。uFolkOn：图的中心、管多远、多浓。 */
export const FOLK = { uFolkMap: { value: BLANK as THREE.Texture }, uFolkAt: { value: new THREE.Matrix4() }, uFolkOn: { value: new THREE.Vector4(0, 0, 0, 0) } };
/** 接在各种料子算影子的那一步后面：离主角太远就不查，靠近边上慢慢淡掉。要用到料子里的世界位置 vWp。 */
const FOLK_PIXEL = `uniform mediump sampler2DShadow uFolkMap; uniform mat4 uFolkAt; uniform vec4 uFolkOn;
  float folkShade() { if (uFolkOn.w <= 0.0) return 1.0; float off = distance(vWp.xz, uFolkOn.xy); if (off >= uFolkOn.z) return 1.0;
    vec3 q = (uFolkAt * vec4(vWp, 1.0)).xyz;
    #ifdef FOLK_SELF /* 人身上：贴身的自己不算，只接一拃开外的，不然胸口、袖子上会有一道道硬边 */
      q.z -= .0018;
    #elif defined(FOLK_FACE) /* 脸上：接得到帽檐的影子，自己的不算，不然太阳穴上有几道竖的灰条 */
      q.z -= .0009;
    #else
      q.z -= .0004;
    #endif
    if (q.x <= 0.0 || q.x >= 1.0 || q.y <= 0.0 || q.y >= 1.0) return 1.0; vec2 e = vec2(1.1) / vec2(textureSize(uFolkMap, 0));
    float s = texture(uFolkMap, q) * .28 + (texture(uFolkMap, q + vec3(e.x, e.y * .4, 0.0)) + texture(uFolkMap, q + vec3(-e.x * .4, e.y, 0.0)) + texture(uFolkMap, q + vec3(-e.x, -e.y * .4, 0.0)) + texture(uFolkMap, q + vec3(e.x * .4, -e.y, 0.0))) * .18;
    return mix(1.0, s, uFolkOn.w * smoothstep(uFolkOn.z, uFolkOn.z - 2.0, off)); }`;
const LAST = 'return mix( 1.0, shadow, shadowIntensity );';
/** 在算影子的那段代码里接上人的影子。 */
export const withFolk = (chunk: string) => (chunk.includes(LAST) ? chunk.replace('float getShadow(', `${FOLK_PIXEL}\n\tfloat getShadow(`).replace(LAST, 'return mix( 1.0, shadow, shadowIntensity ) * folkShade();') : chunk);

/** 只往影子图里画的料子：不上颜色，只留远近。 */
/** 投影子用的脸比画出来的小一圈：省面的脸有的地方鼓出来，会在自己脸上投出一道道灰条。 */
export function slimmer(face: THREE.BufferGeometry): THREE.BufferGeometry {
  const from = face.getAttribute('position'); const to = new Float32Array(from.count * 3); const one = new THREE.BufferGeometry(); one.setIndex(face.index); Object.entries(face.attributes).forEach(([name, value]) => one.setAttribute(name, value));
  for (let i = 0; i < from.count; i += 1) to.set([from.getX(i) * .90, 1.56 + (from.getY(i) - 1.56) * .95, .01 + (from.getZ(i) - .01) * .90], i * 3); one.setAttribute('position', new THREE.BufferAttribute(to, 3)); return one;
}
export const ghost = () => new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });

/** 一双脚：站在哪；real 是已经进了影子图的。 */
export type Foot = { x: number; y: number; z: number; size?: number; real?: boolean };
/** 牲口：太阳的影子已经在大图里，这里只补肚子底下那团暗影。 */
export type Beast = { x: number; y: number; z: number; long: number; way: number };
type Sampled = { x: number; z: number; key: string; mid: number; tip: number; side: number; inside: boolean };
export type ShadeNow = {
  /** 主角的脚；离地多高；不画就给 null（飞在天上、游在水里）。 */ hero: (Foot & { air: number }) | null; me: { x: number; z: number }; people: Foot[]; beasts: Beast[];
  /** 太阳（夜里是月亮）在哪边。 */ from: readonly [number, number, number]; night: boolean; /** 夜里照着地的灯。 */ bulbs: Array<[number, number, number]>;
  /** 要画进影子图的主角、行人；null 就只用软影。 */ heroBody: { group: THREE.Object3D; casters?: THREE.Group } | null; crowd: THREE.Group | null;
  height: (x: number, z: number) => number; inside: (x: number, z: number, y: number) => boolean;
};

const VERTEX = `attribute vec4 foot; attribute vec4 rise; attribute vec4 fall; varying vec2 vAt; varying vec4 vCast; varying vec3 vPos; varying float vSun, vTouch;
  void main() { float len = fall.z; float s = mix(-.42, len + .4, uv.y), t = (uv.x - .5) * 1.3; vec2 way = fall.xy;
    float up = s < 0.0 ? s * clamp(rise.x / max(.2, len * .5), -.7, .7) : s < len * .5 ? rise.x * s / (len * .5) : mix(rise.x, rise.y, min(1.0, (s - len * .5) / (len * .5)));
    vec3 at = vec3(foot.x + way.x * s - way.y * t, foot.y + up + rise.z * t + .012, foot.z + way.y * s + way.x * t); vAt = vec2(s, t); vCast = fall; vPos = at; vSun = rise.w; vTouch = foot.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0); vec3 nearer = at + normalize(cameraPosition - at) * .13; vec4 lift = projectionMatrix * viewMatrix * vec4(nearer, 1.0); gl_Position.z = lift.z / lift.w * gl_Position.w; }`;
const PIXEL = `#include <packing>
  varying vec2 vAt; varying vec4 vCast; varying vec3 vPos; varying float vSun, vTouch; uniform sampler2D uSunMap; uniform mat4 uSunAt; uniform vec3 uSunOn; uniform vec3 uSunTile; uniform vec2 uFog;
  float lit(vec2 p, float z) { return step(z, unpackRGBAToDepth(texture2D(uSunMap, vec2((p.x + uSunTile.x) / uSunTile.z, p.y)))); }
  void main() { float s = vAt.x, t = vAt.y, len = vCast.z, k = clamp(s / len, 0.0, 1.0);
    float half_ = mix(.21, .14, smoothstep(.1, .8, k)), blur = mix(.06, .15, k); float body = (1.0 - smoothstep(half_ - blur, half_ + blur, abs(t))) * smoothstep(-.16, .04, s) * (1.0 - smoothstep(len - .22, len + .14, s)) * mix(1.0, .74, k);
    float seen = 1.0; if (vSun > .5 && uSunOn.x > .5) { vec3 q = (uSunAt * vec4(vPos, 1.0)).xyz; q.z -= .0012; if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && q.z < 1.0) { float e = uSunOn.y; seen = (lit(q.xy + vec2(e, 0.0), q.z) + lit(q.xy - vec2(e, 0.0), q.z) + lit(q.xy + vec2(0.0, e), q.z) + lit(q.xy - vec2(0.0, e), q.z)) * .25; } }
    float touch = exp(-(s * s + t * t) / .052) * vTouch; float a = 1.0 - (1.0 - body * vCast.w * seen) * (1.0 - touch);
    float far = distance(vPos, cameraPosition); a *= exp(-far * uFog.x) * (1.0 - smoothstep(uFog.y * .5, uFog.y * .8, far)); if (a < .004) discard; gl_FragColor = vec4(.045, .037, .040, a); }`;

/** 影子有多浓：太阳直照的和背阴的差多少。 */
const DARK = { sun: .5, moon: .2, lamp: .34, touch: .42, belly: .34 };
/** 真影子管到几米；再远慢慢换成软影。 */
const NEAR = 13;
export function makeShade(renderer: THREE.WebGLRenderer, scene: THREE.Scene, sun: THREE.DirectionalLight, fog: { value: THREE.Vector2 }, { most, small, real }: { most: number; small: boolean; /** 机器画得动真影子。 */ real: boolean }) {
  const buffers = ['foot', 'rise', 'fall'].map(() => { const one = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); one.setUsage(THREE.DynamicDrawUsage); return one; });
  const flat = new THREE.PlaneGeometry(1, 1, 2, 6); const shape = new THREE.InstancedBufferGeometry(); shape.index = flat.index; shape.setAttribute('position', flat.attributes.position); shape.setAttribute('uv', flat.attributes.uv); ['foot', 'rise', 'fall'].forEach((name, i) => shape.setAttribute(name, buffers[i])); shape.instanceCount = 0;
  const uniforms = { uSunMap: { value: null as THREE.Texture | null }, uSunAt: { value: sun.shadow.matrix }, uSunOn: { value: new THREE.Vector3() }, uSunTile: SUNMAP.uSunTile, uFog: fog };
  const paint = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: PIXEL, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); const soft = new THREE.Mesh(shape, paint); soft.frustumCulled = false; soft.renderOrder = 1; scene.add(soft);
  // ---- 真影子 ----
  const wide = small ? 768 : 1024; const reach = NEAR + 2; let map: THREE.WebGLRenderTarget | null = null; const stage = new THREE.Scene(); stage.matrixWorldAutoUpdate = true;
  const eye = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 1, 90); const [axis, spot] = [new THREE.Vector3(), new THREE.Vector3()]; const half = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  const target = () => { if (map) return map; const depth = new THREE.DepthTexture(wide, wide, THREE.UnsignedIntType); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter; map = new THREE.WebGLRenderTarget(wide, wide, { depthTexture: depth, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); FOLK.uFolkMap.value = depth; return map; };
  let plain = false; /** 上一帧画过了没有；上回画的时候主角在哪、光从哪来。 */ let fresh = false; const last = new THREE.Vector3(); const lit = new THREE.Vector3(); const film = (now: ShadeNow) => {
    const actors = [now.heroBody?.casters, small ? null : now.crowd].filter((one): one is THREE.Group => Boolean(one)); if (!real || plain || !actors.length || !now.hero) { FOLK.uFolkOn.value.w = 0; fresh = false; return false; }
    const same = actors.length === stage.children.length && actors.every((one, i) => stage.children[i] === one); axis.set(...now.from).normalize(); const { x, y, z } = now.hero;
    // 隔一帧画一次，省一半工夫；走远了、换了时辰、换了人，当帧就画。
    if (fresh && same && last.distanceToSquared(spot.set(x, y, z)) < .16 && lit.distanceToSquared(axis) < 1e-6) { fresh = false; return true; } fresh = true; last.set(x, y, z); lit.copy(axis);
    if (!same) { stage.clear(); stage.add(...actors); }
    // 行人的替身平时身边没人就藏着，空演时也就记不到；等头一个人走近才编，要卡住半秒多。空演不真画，全露面不碍事，下一帧各归各位。
    if (REHEARSAL.on && !small) now.crowd?.traverse((part) => { part.visible = true; });
    eye.position.set(x, y + .8, z).addScaledVector(axis, 45); eye.lookAt(spot.set(x, y + .8, z)); eye.updateMatrixWorld(true);
    // 按图上的格子对齐，走动时影子边上不闪。
    const grain = (reach * 2) / wide; spot.set(0, 0, 0).applyMatrix4(eye.matrixWorldInverse); const [dx, dy] = [spot.x - Math.round(spot.x / grain) * grain, spot.y - Math.round(spot.y / grain) * grain]; eye.translateX(dx); eye.translateY(dy); eye.updateMatrixWorld(true);
    FOLK.uFolkAt.value.multiplyMatrices(half, eye.projectionMatrix).multiply(eye.matrixWorldInverse); FOLK.uFolkOn.value.set(now.me.x, now.me.z, NEAR, now.night ? .55 : 1);
    now.heroBody?.group.updateMatrixWorld(true); const back = renderer.getRenderTarget(); renderer.setRenderTarget(target()); renderer.render(stage, eye); renderer.setRenderTarget(back); return true;
  };
  // ---- 软影 ----
  const known = new WeakMap<object, Sampled>();
  const lay = (now: ShadeNow, filmed: boolean) => {
    const [fx, fy, fz] = now.from; const flatLong = Math.hypot(fx, fz) || 1; const [wx, wz] = [-fx / flatLong, -fz / flatLong]; const long = Math.min(4.6, (1.66 * flatLong) / fy); let n = 0; const [foot, rise, cast] = buffers;
    const put = (one: Foot, air: number) => {
      if (n >= most) return; const off = Math.hypot(one.x - now.me.x, one.z - now.me.z); let [dx, dz, len, dark, sunny] = [wx, wz, long * (one.size ?? 1), now.night ? DARK.moon : DARK.sun, 1];
      if (now.night) { let best = .07; for (const [bx, by, bz] of now.bulbs) { const [ox, oz] = [one.x - bx, one.z - bz]; const d = Math.hypot(ox, oz); const k = Math.max(0, 1 - d / 8.5); const got = DARK.lamp * k * Math.min(1, d / .8); if (got > best) { best = got; dx = ox / (d || 1); dz = oz / (d || 1); len = Math.max(.5, Math.min(2.8, (1.66 * d) / Math.max(.7, by - one.y - 1.66))); dark = got; sunny = 0; } } }
      if (filmed && one.real && sunny) dark *= Math.min(1, Math.max(0, (off - (NEAR - 2)) / 2));
      const key = `${dx.toFixed(1)},${dz.toFixed(1)},${len.toFixed(1)}`; let at = known.get(one);
      if (!at || at.key !== key || Math.abs(at.x - one.x) + Math.abs(at.z - one.z) > .12) { const base = now.height(one.x, one.z); const h = (s: number, t: number) => { const v = now.height(one.x + dx * s - dz * t, one.z + dz * s + dx * t) - base; return Math.abs(v) > 1.1 ? 0 : v; /* 旁边是高台、墙头，不往上爬 */ }; const near = off < 45; at = { x: one.x, z: one.z, key, mid: near ? h(len / 2, 0) : 0, tip: near ? h(len, 0) : 0, side: near ? (h(0, .3) - h(0, -.3)) / .6 : 0, inside: now.inside(one.x, one.z, one.y) }; known.set(one, at); }
      const slip = (air * flatLong) / fy; foot.setXYZW(n, one.x + dx * slip * sunny, one.y, one.z + dz * slip * sunny, DARK.touch * Math.max(0, 1 - air) * (now.night ? .7 : 1)); rise.setXYZW(n, at.mid, at.tip, at.side, sunny); cast.setXYZW(n, dx, dz, len, at.inside && sunny ? 0 : dark); n += 1;
    };
    if (now.hero) put(now.hero, now.hero.air); now.people.forEach((one) => put(one, 0)); now.beasts.forEach((one) => { if (n >= most || Math.hypot(one.x - now.me.x, one.z - now.me.z) > 50) return; const [dx, dz] = [Math.sin(one.way), Math.cos(one.way)]; foot.setXYZW(n, one.x - dx * one.long * .5, one.y, one.z - dz * one.long * .5, 0); rise.setXYZW(n, 0, 0, 0, 0); cast.setXYZW(n, dx, dz, one.long, now.night ? .22 : DARK.belly); n += 1; }); shape.instanceCount = n; soft.visible = n > 0; buffers.forEach((one) => { one.needsUpdate = true; });
    const big = sun.shadow.map?.texture ?? null; uniforms.uSunMap.value = big; uniforms.uSunOn.value.set(big ? 1 : 0, 1.2 / sun.shadow.mapSize.x, 0);
  };
  return { /** 软影那一层；画倒影时要藏起来。 */ mesh: soft, /** 每帧画正图之前调一次。 */ draw: (now: ShadeNow) => lay(now, film(now)), /** 只用软影（量快慢时对比用）。 */ simple: (on: boolean) => { plain = on; }, real: () => FOLK.uFolkOn.value.w > 0, dispose: () => { FOLK.uFolkOn.value.w = 0; FOLK.uFolkMap.value = BLANK; stage.clear(); map?.depthTexture?.dispose(); map?.dispose(); shape.dispose(); flat.dispose(); paint.dispose(); soft.removeFromParent(); } };
}
