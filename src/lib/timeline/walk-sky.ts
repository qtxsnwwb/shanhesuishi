/** 街景的天：早晚的光色、云、天边的远山、夜里的星星。远山按真实方位画在天边，走多远都在那个方向。 */
import * as THREE from 'three';
import type { City } from './city-model';
import { seeded } from './walk-parts';
import { AIR } from './walk-skin';
import { skyOnWater } from './walk-water';

export type Hour = 'dawn' | 'day' | 'dusk' | 'night';
export const HOURS: Array<[Hour, string]> = [['dawn', '清晨'], ['day', '白天'], ['dusk', '黄昏'], ['night', '夜里']];
type Look = { top: number; mid: number; low: number; sun: number; power: number; from: [number, number, number]; air: number; soil: number; fill: number; cloud: number; thick: number; hill: number; bright: number; lamps: boolean; glow: number };
/** from 是太阳（夜里是月亮）在哪边：x 往东、z 往南。 */
export const LOOKS: Record<Hour, Look> = {
  dawn: { top: 0x86a9c4, mid: 0xd9d3c6, low: 0xf4dcbc, sun: 0xffcf9a, power: 2.9, from: [168, 74, 44], air: 0xdce4ec, soil: 0xb39a78, fill: 1.35, cloud: 0xfff0de, thick: .75, hill: 0x7f90a0, bright: 1.02, lamps: false, glow: 0 },
  day: { top: 0x5f97c0, mid: 0xb4d0da, low: 0xe9dfc6, sun: 0xffe3b4, power: 3.3, from: [-124, 170, 96], air: 0xdfeaf0, soil: 0xb89b6c, fill: 1.55, cloud: 0xffffff, thick: .85, hill: 0x748c92, bright: 1.02, lamps: false, glow: 0 },
  dusk: { top: 0x5b7391, mid: 0xcf9f86, low: 0xf0b582, sun: 0xffb27c, power: 2.4, from: [-170, 58, 40], air: 0xc9bccb, soil: 0xc09a78, fill: 1.55, cloud: 0xf7b48c, thick: .9, hill: 0x7d6f80, bright: 1, lamps: true, glow: .45 },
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
  qing: { text: '清朝京城入夜关上街口的栅栏，步军看守。夜里要开城门，得宫里拿出合符，和门上存的那半对得上才行，见《皇朝文献通考》。' },
  garden: { text: '圆明园夜里怎么守、点多少灯，没有查到。这里只在门口和路口立几盏宫灯，是示意。' },
  isle: { text: '圆明园夜里怎么守、点多少灯，没有查到，所以这里没有画灯，只有月光。' },
  yihe: { text: '光绪年间乐寿堂里装了电灯，清漪园时还没有；园子别处夜里点多少灯、怎么守，没有查到，所以这里没有画灯，只有月光。' },
};

type Tint = [number, number, number];
/** 新质感的天光：颜色是真实的亮度，不是屏幕上的颜色。high 是头顶，mid 是半空，haze 是天边（也是雾的颜色），glow 是朝着太阳那边的天边；
 *  lit、shade 是云的亮面、暗面；cover 是云多不多；env 是天光照下来多亮；fog 是每米多浓；bright 是曝光。 */
type Air = { high: Tint; mid: Tint; haze: Tint; glow: Tint; sun: Tint; power: number; lit: Tint; shade: Tint; cover: number; env: number; fog: number; bright: number; hill: Tint; /** 朝天的土和草另乘的颜色：晒到的、影子里的。不写就是不改。 */ soil?: [lit: Tint, dim: Tint]; /** 四面八方再匀匀补一点的光。只有夜里用：背着月亮的墙、桥洞、檐下不至于全黑。 */ fill?: Tint };
/** 街上真点着的那几盏灯：只照亮身边两三米，光是暖黄的，不把整条街染成橙色。灯是 walk-life.ts 里挂的，天黑才有。 */
export const smallLamps = (group: THREE.Object3D | undefined) => { for (const one of group?.children ?? []) { const lamp = one as THREE.PointLight; if (!lamp.isPointLight || lamp.decay === 2) continue; lamp.decay = 2; lamp.distance = 8; lamp.color.setRGB(.62, .36, .16); } };
export const AIRS: Record<Hour, Air> = {
  dawn: { high: [.20, .33, .56], mid: [.52, .60, .72], haze: [.66, .63, .62], glow: [1.30, .86, .48], sun: [1, .70, .42], power: 4.3, lit: [1.25, .92, .68], shade: [.50, .49, .56], cover: .5, env: .56, fog: .0028, bright: 1.55, hill: [.16, .19, .24] },
  day: { high: [.13, .33, .78], mid: [.40, .66, 1.02], haze: [.60, .70, .82], glow: [.92, .90, .82], sun: [1, .87, .70], power: 6.5, lit: [1.12, 1.04, .94], shade: [.56, .60, .67], cover: .5, env: .64, fog: .0012, bright: 1.6, hill: [.12, .17, .18] },
  dusk: { high: [.10, .16, .33], mid: [.36, .33, .45], haze: [.60, .40, .31], glow: [1.60, .70, .24], sun: [1, .50, .21], power: 3.9, lit: [1.45, .66, .36], shade: [.27, .23, .32], cover: .56, env: .66, fog: .0022, bright: 1.42, hill: [.10, .09, .14], soil: [[.88, 1.07, 1.02], [.76, 1.06, 1.48]] },
  night: { high: [.0035, .0075, .019], mid: [.009, .016, .034], haze: [.014, .020, .036], glow: [.030, .040, .062], sun: [.46, .64, 1], power: .8, lit: [.045, .056, .085], shade: [.010, .014, .026], cover: .42, env: 1.7, fog: .0026, bright: 2.6, hill: [.004, .006, .011], fill: [.026, .035, .050] },
};
/** 有的地方天气另定：圆明园四十景、长春园是盛夏晴天，云少些、天边清亮些。 */
const CLEAR: Partial<Record<string, Partial<Record<Hour, Partial<Air>>>>> = { 圆明园四十景: { day: { haze: [.50, .68, .94], mid: [.34, .62, 1.06], cover: .60, fog: .0007 }, dawn: { fog: .0018 }, dusk: { fog: .0014 } }, 长春园: { day: { haze: [.50, .68, .94], mid: [.34, .62, 1.06], cover: .60, fog: .0007 }, dawn: { fog: .0018 }, dusk: { fog: .0014 } }, 颐和园: { day: { haze: [.50, .68, .94], mid: [.34, .62, 1.06], cover: .60, fog: .00055 }, dawn: { fog: .0016 }, dusk: { fog: .0012 } }, 绮春园: { day: { haze: [.50, .68, .94], mid: [.34, .62, 1.06], cover: .60, fog: .0007 }, dawn: { fog: .0018 }, dusk: { fog: .0014 } } };
export const airOf = (city: Pick<City, 'name'>, hour: Hour): Air => ({ ...AIRS[hour], ...CLEAR[city.name]?.[hour] });
const HEAVEN = `varying vec3 vWay; uniform vec3 uSun, uHaze, uGlow, uHigh, uMid, uDisc, uLit, uShade; uniform float uCover, uPlain;
  float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
  float fbm(vec2 p) { float a = .5, s = 0.0; for (int i = 0; i < 7; i++) { s += a * n(p); p = mat2(1.62, 1.18, -1.18, 1.62) * p + 3.1; a *= .5; } return s; }
  void main() { vec3 v = normalize(vWay); float y = max(v.y, 0.0), s = max(dot(v, uSun), 0.0); vec3 haze = mix(uHaze, uGlow, pow(s, 5.0) * .8); vec3 c = mix(uMid, uHigh, pow(y, .5)); c = mix(haze, c, 1.0 - exp(-y * 5.2)); c += uDisc * (pow(s, 6.0) * .035 + pow(s, 60.0) * .1);
    vec2 p = v.xz / (max(v.y, 0.0) + .16) * 1.15 + 7.3; float wisp = fbm(p * 1.7); float q = fbm(p + .5 * wisp); float m = smoothstep(uCover - .03, uCover + .28, q) * smoothstep(.015, .22, v.y); float lit = smoothstep(-.12, .22, q - fbm(p + uSun.xz * .16 + .5 * wisp)); c = mix(c, mix(uShade, uLit, .35 + .65 * lit), m * .82);
    c += uDisc * smoothstep(.9994, .9998, s) * 5.5 * (1.0 - uPlain) * (1.0 - m * .8); if (v.y < 0.0) c = mix(haze, uHaze * vec3(.30, .235, .165), smoothstep(0.0, -.12, v.y) * uPlain); c = mix(c, mix(vec3(dot(c, vec3(.3, .59, .11))), c, .5), uPlain); gl_FragColor = vec4(c, 1.0); }`;
/** 算出来的天：一个时辰算一次，存成六面图，之后每帧不再花时间；再糊成一份当天光，照亮背着太阳的地方。 */
function makeHeaven(renderer: THREE.WebGLRenderer, scene: THREE.Scene, small: boolean, city: City) {
  const more = { uHigh: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uDisc: { value: new THREE.Color() }, uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uCover: { value: .5 }, uPlain: { value: 0 } };
  const paint = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false, uniforms: { ...more, uSun: AIR.uSun, uHaze: AIR.uHaze, uGlow: AIR.uGlow }, vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: HEAVEN });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), paint); const room = new THREE.Scene(); room.add(ball); const cube = new THREE.WebGLCubeRenderTarget(small ? 512 : 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const eye = new THREE.CubeCamera(.1, 50, cube); const blur = new THREE.PMREMGenerator(renderer); let soft: THREE.WebGLRenderTarget | null = null; let now: Hour | null = null;
  return {
    set: (hour: Hour) => {
      if (hour === now) return; now = hour; const air = airOf(city, hour); AIR.uSun.value.set(...sunFrom(city, hour)).normalize(); AIR.uSunTint.value.setRGB(...air.sun).multiplyScalar(air.power); AIR.uHaze.value.setRGB(...air.haze); AIR.uGlow.value.setRGB(...air.glow); AIR.uFog.value.x = air.fog; const [soilLit, soilDim] = air.soil ?? [[1, 1, 1], [1, 1, 1]]; AIR.uSoilLit.value.setRGB(...soilLit); AIR.uSoilDim.value.setRGB(...soilDim);
      more.uHigh.value.setRGB(...air.high); more.uMid.value.setRGB(...air.mid); more.uDisc.value.setRGB(...air.sun).multiplyScalar(air.power); more.uLit.value.setRGB(...air.lit); more.uShade.value.setRGB(...air.shade); more.uCover.value = air.cover;
      more.uPlain.value = 0; eye.update(renderer, room); more.uPlain.value = 1; const old = soft; soft = blur.fromScene(room, .015); old?.dispose(); scene.background = cube.texture; scene.environment = soft.texture; scene.environmentIntensity = air.env;
      const [high, mid, haze, cloud] = [air.high, air.mid, air.haze, air.lit.map((v, i) => v * .55 + air.shade[i] * .45)]; const mix = (to: THREE.Color, parts: Array<[number[], number]>, grey: number) => { to.setRGB(0, 0, 0); parts.forEach(([c, k]) => { to.r += c[0] * k; to.g += c[1] * k; to.b += c[2] * k; }); const l = to.r * .3 + to.g * .59 + to.b * .11; to.r += (l - to.r) * grey; to.g += (l - to.g) * grey; to.b += (l - to.b) * grey; };
      const soil = haze.map((v, i) => v * [.34, .27, .19][i]); mix(AIR.uAbove.value, [[high, .22], [mid, .34], [haze, .12], [cloud, .32]], .1); mix(AIR.uBeside.value, [[mid, .16], [haze, .22], [cloud, .12], [soil, .5]], .3); mix(AIR.uBelow.value, [[soil, .62]], .1); mix(AIR.uToward.value, [[air.glow, .14]], 0); if (air.fill) for (const [to, k] of [[AIR.uAbove, .8], [AIR.uBeside, 1], [AIR.uBelow, .8]] as const) { to.value.r += air.fill[0] * k; to.value.g += air.fill[1] * k; to.value.b += air.fill[2] * k; } skyOnWater(cube.texture);
    },
    dispose: () => { scene.background = null; scene.environment = null; skyOnWater(null); cube.dispose(); soft?.dispose(); blur.dispose(); ball.geometry.dispose(); paint.dispose(); },
  };
}

const rgb = (hex: number) => new THREE.Color(hex);
/** 能登高的城，早晚按夏天的日头：北京夏至前后日出东偏北、日落西偏北约三十度，从北山往南看，朝北的瓦面才照得到。 */
export const sunFrom = (city: City, hour: Hour): [number, number, number] => (!city.walk?.climbs?.length ? LOOKS[hour].from : hour === 'dusk' ? [-160, 60, -78] : hour === 'dawn' ? [158, 76, -74] : LOOKS[hour].from);
export function makeSky(city: City, small: boolean) {
  const group = new THREE.Group(); const own: Array<{ dispose: () => void }> = []; const keep = <T extends { dispose: () => void }>(item: T) => { own.push(item); return item; };
  const canvas = document.createElement('canvas'); canvas.width = 4; canvas.height = 512; const pen = canvas.getContext('2d')!; const map = keep(new THREE.CanvasTexture(canvas)); map.colorSpace = THREE.SRGBColorSpace;
  const layer = (geometry: THREE.BufferGeometry, material: THREE.Material, order: number) => { const mesh = new THREE.Mesh(keep(geometry), keep(material)); mesh.renderOrder = order; mesh.frustumCulled = false; group.add(mesh); return mesh; };
  let heaven: ReturnType<typeof makeHeaven> | null = null; const dome = layer(new THREE.SphereGeometry(2600, 24, 32), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }), -10);

  // ---- 星星 ----
  const random = seeded(71); const stars = new THREE.BufferGeometry(); stars.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 700 }, () => { const a = random() * Math.PI * 2; const y = .06 + random() * .94; const r = Math.sqrt(1 - y * y); return [Math.cos(a) * r * 2500, y * 2500, Math.sin(a) * r * 2500]; }).flat(), 3));
  const starry = new THREE.Points(keep(stars), keep(new THREE.PointsMaterial({ color: 0xdfe6f5, size: small ? 1.6 : 1.9, sizeAttenuation: false, transparent: true, opacity: .75, fog: false, depthWrite: false, toneMapped: false }))); starry.name = 'stars'; starry.renderOrder = -9; starry.frustumCulled = false; group.add(starry);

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
      const high = r * Math.tan((range.high * 2.7 * rise * Math.PI) / 180); position.push(Math.sin(a) * r, -30, -Math.cos(a) * r, Math.sin(a) * r, Math.max(high - 30 * (1 - edge), -29.9), -Math.cos(a) * r); if (i) { const k = i * 2; index.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(position.length), 3)); geometry.setIndex(index);
    // 站到高处时地平线往下沉，山脚底下再接一截和天边一个颜色的裙边，免得露出一道横线。
    const skirt = geometry.clone(); { const p = skirt.attributes.position; for (let i = 0; i < p.count; i += 2) { p.setY(i + 1, p.getY(i)); p.setY(i, -260); } } const paint = () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, depthWrite: false, toneMapped: false }); const { material } = layer(geometry, paint(), deep ? -7 : -6); const { material: under } = layer(skirt, paint(), deep ? -7 : -6); return [{ geometry, deep, skirt: false, material: material as THREE.Material }, { geometry: skirt, deep, skirt: true, material: under as THREE.Material }];
  })).flat();

  const set = (hour: Hour) => {
    if (heaven) { // 山影融进天边：越远越像天
      heaven.set(hour); starry.visible = hour === 'night'; const [way, foot, peak, hill] = [new THREE.Vector3(), new THREE.Color(), new THREE.Color(), new THREE.Color(...AIRS[hour].hill)];
      ridges.forEach(({ geometry, deep, skirt }) => { const { position, color } = geometry.attributes; for (let i = 0; i < color.count; i += 1) { way.fromBufferAttribute(position, i - (i % 2)).setY(0).normalize(); foot.copy(AIR.uHaze.value).lerp(AIR.uGlow.value, Math.max(0, way.dot(AIR.uSun.value)) ** 5 * .8); if (i % 2) { const fade = Math.min(1, Math.max(0, (position.getY(i) + 30) / 75)); peak.copy(hill).lerp(foot, 1 - (deep ? .34 : .58) * fade); /* 山影两端渐渐隐进天边 */ } const c = i % 2 && !skirt ? peak : foot; color.setXYZ(i, c.r, c.g, c.b); } color.needsUpdate = true; }); return;
    }
    const look = LOOKS[hour]; const css = (hex: number) => `#${hex.toString(16).padStart(6, '0')}`; const shade = pen.createLinearGradient(0, 0, 0, 512); ([[0, look.top], [.4, look.mid], [.497, look.low], [1, look.low]] as const).forEach(([stop, hex]) => shade.addColorStop(stop, css(hex))); pen.fillStyle = shade; pen.fillRect(0, 0, 4, 512); map.needsUpdate = true;
    starry.visible = hour === 'night'; cloudy.color.setHex(look.cloud); cloudy.opacity = look.thick;
    ridges.forEach(({ geometry, deep, skirt }) => { const color = geometry.attributes.color; const foot = rgb(look.low); const peak = rgb(look.hill).lerp(foot, deep ? .42 : .12); for (let i = 0; i < color.count; i += 1) { const c = i % 2 && !skirt ? peak : foot; color.setXYZ(i, c.r, c.g, c.b); } color.needsUpdate = true; });
  };
  /** 换成算出来的天（新质感）。只换一次。 */
  const deepen = (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => { if (heaven) return; heaven = makeHeaven(renderer, scene, small, city); dome.visible = clouds.visible = false; ridges.forEach(({ material }) => { material.toneMapped = true; material.needsUpdate = true; }); };
  return { group, set, deepen, drift: (seconds: number) => { clouds.rotation.y = seconds * .0016; }, dispose: () => { heaven?.dispose(); own.forEach((item) => item.dispose()); group.removeFromParent(); } };
}
