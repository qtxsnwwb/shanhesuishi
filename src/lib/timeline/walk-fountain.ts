/** 喷泉（水法）：兽首吐水、冲天水柱、成排小水柱、一层层往下叠的水帘、水塔，连同石池里的水、溢出来的水和水声。
 *  水往哪儿飞由显卡自己算：处理器只在开关水的时候改一小张表（每个喷口一列），不逐点搬数。
 *  尺寸、喷多高多远都由调用的地方给；这里只管水。圆明园的喷泉当年喷多高没有实测，用的时候要标「示意」。
 *
 *  接法：
 *    const water = makeFountains(scene, { jets, curtains, pools }, { skins, small });   // 摆一处（一处五次绘制）
 *    water.follow(HEADS, (t) => zodiacShow(t).on);                                       // 十二处轮喷、正午齐喷
 *    water.update(dt, { renderer, camera, sun, on: sound?.on, yaw: view.yaw });          // 每帧，在画整个场景之前
 *    water.dispose();
 *  方向一律和街景的朝向同一套：0 朝南（+z），90 度朝东（+x）。 */
import * as THREE from 'three';
import { SUNMAP } from './walk-sunmap';
import type { Point } from './city-model';
import { seeded } from './walk-parts';
import { AIR, coat, type Skins } from './walk-skin';
import { LOOKS, type Hour } from './walk-sky';

export const GRAVITY = 9.8;
type Spot = [x: number, y: number, z: number];

// ---------- 能单独算、单独测的部分 ----------
/** 想喷多高（离喷口几米）、落多远、落点比喷口低多少，倒推出水的速度和飞多久。 */
export function launch({ rise, reach = 0, drop = 0 }: { rise: number; reach?: number; drop?: number }) {
  const up = Math.sqrt(2 * GRAVITY * Math.max(0, rise)); const time = (up + Math.sqrt(Math.max(0, up * up + 2 * GRAVITY * drop))) / GRAVITY;
  return { up, out: time > 0 ? reach / time : 0, time };
}
/** 出水 t 秒以后在哪儿。 */
export const flight = ([x, y, z]: Spot, turn: number, { up, out }: { up: number; out: number }, t: number): Spot => [x + Math.sin(turn) * out * t, y + up * t - .5 * GRAVITY * t * t, z + Math.cos(turn) * out * t];

/** 开关：wait 秒后开始，喷 on 秒，停 off 秒，循环。 */
export type Beat = { on: number; off: number; wait?: number };
export const beatOn = ({ on, off, wait = 0 }: Beat, t: number) => t >= wait && (t - wait) % (on + off) < on;

/** 阀门开合要一点工夫：刚开的水冲得低，关的时候慢慢软下去。since 开、until 关、before 是上一回关的时刻；返回 e 那一刻出水有几成劲。和着色器里的 flow 是同一个式子。 */
export const CLOSE = .7;
const ease = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const flowAt = (e: number, { since, until, before }: { since: number; until: number; before: number }) => Math.max(e < since ? 0 : (.45 + .55 * ease(0, .9, e - since)) * ease(0, CLOSE, until - e), ease(0, CLOSE, before - e));

export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
export const ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'] as const;
export type ZodiacNow = { /** 现在几点，0 到 24。 */ clock: number; /** 轮到第几个，0 是子鼠。 */ which: number; /** 是不是正午齐喷。 */ all: boolean; /** 十二处各开不开。 */ on: boolean[] };
/** 几点钟该谁喷：一个时辰（两小时）换一个，子时从夜里十一点起；正午十二点起 noon 分钟十二处一起喷。
 *  「轮流喷、正午齐喷」是普遍的说法；一次喷多久、齐喷多久书上没写，noon 是示意。 */
export function zodiacAt(clock: number, noon = 15): ZodiacNow {
  const hour = ((clock % 24) + 24) % 24; const which = Math.floor(((hour + 1) % 24) / 2); const all = hour >= 12 && hour < 12 + noon / 60;
  return { clock: hour, which, all, on: BRANCHES.map((_, i) => all || i === which) };
}
/** 加快了给人看：each 秒过一个时辰，走到正午停下来齐喷 noon 秒，再接着走。从子时正中（半夜零点）起，循环。start 是从几点开始看。 */
export function zodiacShow(seconds: number, { each = 6, noon = 10, start = 0 }: { each?: number; noon?: number; start?: number } = {}): ZodiacNow {
  const half = each * 6; const whole = each * 12 + noon; const from = ((start % 24) + 24) % 24; const skip = (from / 2) * each + (from > 12 ? noon : 0);
  const t = (((seconds + skip) % whole) + whole) % whole; const all = t >= half && t < half + noon; const clock = t < half ? (t / each) * 2 : all ? 12 : ((t - noon) / each) * 2; const now = zodiacAt(clock, 0);
  return { ...now, all, on: now.on.map((on) => all || on) };
}

/** 听得多响：splash 落水、hiss 喷口、wash 水帘，pan 是偏左（-1）偏右（1）。四十来米外听不见。 */
export type Source = { at: Spot; /** 一股水有多大劲。 */ splash: number; hiss: number; wash: number };
export const HEARD = 42;
export function loudAt(sources: Source[], [x, y, z]: Spot, yaw: number) {
  let [splash, hiss, wash, side, sum] = [0, 0, 0, 0, 0];
  for (const one of sources) { const [dx, dy, dz] = [one.at[0] - x, one.at[1] - y, one.at[2] - z]; const far = Math.hypot(dx, dy, dz); if (far >= HEARD) continue; const near = (1 - ease(HEARD * .45, HEARD, far)) / (1 + (far / 4) ** 2); splash += one.splash * near; hiss += one.hiss * near; wash += one.wash * near; const all = (one.splash + one.hiss + one.wash) * near; side += all * ((dz * Math.sin(yaw) - dx * Math.cos(yaw)) / Math.max(2.5, far)); sum += all; }
  const soft = (v: number) => 1 - Math.exp(-v); return { splash: soft(splash), hiss: soft(hiss), wash: soft(wash), pan: sum ? (side / sum) * .7 : 0 };
}

// ---------- 摆水 ----------
export type Jet = {
  /** 名字：同名的一起开关。 */ name?: string; at: Spot; /** 朝哪边喷，弧度；直上的不用给。 */ turn?: number; /** 最高处比喷口高几米。 */ rise: number; /** 落点离喷口多远；不给就是直上直下的水柱。 */ reach?: number; /** 水面（落到哪里）多高。 */ fall: number;
  /** 水流半径，米，默认 .022。 */ thick?: number; /** 散得多开，弧度。 */ spread?: number; /** 0 是清亮的一股水，1 是打着白沫的水。 */ foam?: number; /** 自己循环开关。 */ beat?: Beat; /** 一开始关着。 */ off?: boolean;
};
export type Curtain = { name?: string; /** 水从这条边上翻下来，一圈的首尾不用重复。 */ line: Point[]; closed?: boolean; /** 不是一圈的，要说朝哪边翻。 */ turn?: number; /** 边多高、落到多高。 */ level: number; fall: number; /** 往外冲的速度，米每秒。 */ push?: number; /** 水量，0 到 1。 */ flow?: number; /** 贴着石壁往下淌。 */ cling?: boolean; off?: boolean };
export type Pool = { ring: Point[]; /** 水面多高。 */ level: number; /** 水多深。 */ depth?: number; /** 水漫过池沿，贴着外壁淌到这个高度。 */ spill?: number; name?: string };
export type FountainPlan = { jets?: Jet[]; curtains?: Curtain[]; pools?: Pool[] };

/** 一排喷口。 */
export const jetRow = (from: Point, to: Point, count: number, y: number, jet: Omit<Jet, 'at'>): Jet[] => Array.from({ length: count }, (_, i) => { const t = count > 1 ? i / (count - 1) : .5; return { ...jet, at: [from[0] + (to[0] - from[0]) * t, y, from[1] + (to[1] - from[1]) * t] as Spot }; });
/** 一圈喷口，都朝外喷；inward 朝里喷。 */
export const jetRing = ([x, z]: Point, radius: number, count: number, y: number, jet: Omit<Jet, 'at' | 'turn'>, inward = false, first = 0): Jet[] => Array.from({ length: count }, (_, i) => { const a = first + (i / count) * Math.PI * 2; return { ...jet, turn: inward ? a + Math.PI : a, at: [x + Math.sin(a) * radius, y, z + Math.cos(a) * radius] as Spot }; });
export const circle = ([x, z]: Point, radius: number, count = 32): Point[] => Array.from({ length: count }, (_, i): Point => { const a = (i / count) * Math.PI * 2; return [x + Math.sin(a) * radius, z + Math.cos(a) * radius]; });
/** 一层层水盘：每层一盘水，水从盘沿翻到下一层。disks 从上往下排，fall 是最底下水池的水面。 */
export const cascade = (center: Point, disks: Array<{ radius: number; level: number }>, fall: number, { name, flow = .7, push = .35 }: { name?: string; flow?: number; push?: number } = {}): Required<Pick<FountainPlan, 'curtains' | 'pools'>> => ({
  curtains: disks.map(({ radius, level }, i) => ({ name, line: circle(center, radius + .02), closed: true, level: level + .012, fall: disks[i + 1]?.level ?? fall, push, flow })), pools: disks.map(({ radius, level }) => ({ ring: circle(center, radius), level, depth: .16 })),
});
/** 水塔：一层层往外喷，越往上越短，塔尖一股直上。每层给塔身半径和喷口高度，从下往上排。 */
export const waterTower = (center: Point, tiers: Array<{ radius: number; y: number; count: number }>, fall: number, { name, reach = 1.6, top = 2.2, thick = .014 }: { name?: string; reach?: number; top?: number; thick?: number } = {}): Jet[] => [
  ...tiers.flatMap(({ radius, y, count }, i) => jetRing(center, radius, count, y, { name, rise: .32, reach: reach * (1 - .35 * (i / Math.max(1, tiers.length - 1))) + (tiers[0].radius - radius), fall, thick, foam: .35 }, false, i % 2 ? Math.PI / count : 0)),
  { name, at: [center[0], tiers[tiers.length - 1].y + .4, center[1]], rise: top, fall: tiers[tiers.length - 1].y, thick: thick * 1.5, foam: .9, spread: .035 },
];
export const joinPlans = (...plans: FountainPlan[]): Required<FountainPlan> => ({ jets: plans.flatMap((plan) => plan.jets ?? []), curtains: plans.flatMap((plan) => plan.curtains ?? []), pools: plans.flatMap((plan) => plan.pools ?? []) });

// ---------- 现算的两张小图 ----------
/** 四层互不相干的云纹，四边接得上。 */
function noiseMap() {
  const size = 128; const data = new Uint8Array(size * size * 4); const random = seeded(907);
  for (let c = 0; c < 4; c += 1) { const layers = [8, 16, 32, 64].map((n) => ({ n, grid: Float32Array.from({ length: n * n }, random) }));
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) { let [sum, k] = [0, .5]; for (const { n, grid } of layers) { const [u, v] = [(x / size) * n, (y / size) * n]; const [i, j] = [Math.floor(u), Math.floor(v)]; const [a, b] = [ease(0, 1, u - i), ease(0, 1, v - j)]; const at = (p: number, q: number) => grid[((j + q) % n) * n + ((i + p) % n)]; sum += k * ((at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b); k *= .55; } data[(y * size + x) * 4 + c] = Math.max(0, Math.min(255, ((sum / 1.01 - .5) * 2 + .5) * 255)); } }
  const map = new THREE.DataTexture(data, size, size); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true; return map;
}
/** 四格：三种水珠（密、疏、几颗大的），一团水雾。一片贴图里有一把水珠，几千片就像几万颗。 */
function dropMap() {
  const size = 64; const data = new Uint8Array(size * 4 * size * 4); const random = seeded(311);
  [[26, .05, .1], [13, .05, .13], [5, .09, .2]].forEach(([count, least, most], cell) => {
    const balls = Array.from({ length: count }, () => { const a = random() * Math.PI * 2; const r = least + (most - least) * random() ** 2; const far = Math.sqrt(random()) * (.92 - r); return [Math.cos(a) * far, Math.sin(a) * far, r]; });
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) { const [px, py] = [((x + .5) / size) * 2 - 1, ((y + .5) / size) * 2 - 1]; let [cover, core] = [0, 0]; for (const [bx, by, r] of balls) { const d = Math.hypot(px - bx, py - by) / r; cover = Math.max(cover, 1 - ease(.55, 1.15, d)); core = Math.max(core, 1 - ease(0, .55, Math.hypot(px - bx + r * .25, py - by - r * .3) / r)); } data.set([cover * 255, core * 255, 0, 255], (y * size * 4 + cell * size + x) * 4); }
  });
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) { const d = Math.hypot(((x + .5) / size) * 2 - 1, ((y + .5) / size) * 2 - 1); data.set([(1 - ease(0, .96, d)) ** 1.4 * 255, 0, 0, 255], (y * size * 4 + 3 * size + x) * 4); }
  const map = new THREE.DataTexture(data, size * 4, size); map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true; return map;
}

// ---------- 着色 ----------
/** 每个喷口一列：0 喷口和粗细；1 速度和散开多少；2 落到多高、飞多久、是不是直上、落点散多大；3 开、关、上回关、几成劲；4 白沫、溅得多重。 */
const ROWS = 5;
const JETS = `uniform highp sampler2D uJets; uniform float uNow; const float G = ${GRAVITY.toFixed(1)};
  vec4 cell(float i, int row) { return texelFetch(uJets, ivec2(int(i + .5), row), 0); }
  float down(float left) { return smoothstep(0.0, ${CLOSE.toFixed(1)}, left); }
  float flow(float e, vec4 s) { float a = e < s.x ? 0.0 : (.45 + .55 * smoothstep(0.0, .9, e - s.x)) * down(s.y - e); return max(a, down(s.z - e)) * s.w; }
  float fallTime(vec3 from, float up, float to) { return (up + sqrt(max(0.0, up * up + 2.0 * G * (from.y - to)))) / G; }
  vec4 dice(vec2 p) { vec4 q = fract(p.xyxy * vec4(.1031, .1030, .0973, .1099) * 97.0); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
  /** 第几轮、这一轮走了几成。一轮的长短凑成能整除 512 秒，钟拨回去的时候接得上。 */
  vec2 turnOf(float seed, float life) { float n = floor(512.0 / life); float t = uNow * n / 512.0 + seed; return vec2(mod(floor(t), n), fract(t)); }`;
/** 光：散在水里的天光，加上太阳。逆着太阳看，水珠把光往前散，特别亮。照不到太阳的地方（楼的影子里）只有天光。 */
const LIGHT = `#include <packing>
  uniform vec3 uSun, uSunTint, uAbove, uBeside, uBelow, uToward; uniform float uAmple, uShadeOn; uniform highp sampler2D uShadeMap; uniform mat4 uShadeAt; uniform vec3 uSunTile;
  float sunlit(vec3 p) { if (uShadeOn < .5) return 1.0; vec4 q = uShadeAt * vec4(p, 1.0); vec3 c = q.xyz / q.w; if (min(c.x, c.y) < 0.0 || max(c.x, c.y) > 1.0 || c.z > 1.0) return 1.0; return step(c.z - .002, unpackRGBAToDepth(textureLod(uShadeMap, vec2((c.x + uSunTile.x) / uSunTile.z, c.y), 0.0))); }
  vec3 spray(vec3 p, float lit) { float f = max(dot(normalize(p - cameraPosition), uSun), 0.0); float glow = .62 + .8 * f * f + 3.0 * pow(f, 14.0); return (mix(uBeside, uAbove, .6) + uToward * .3) * uAmple * .74 + uSunTint * lit * glow * .3183; }`;
const HAZE = `uniform vec3 uHaze, uGlow, uSun; uniform vec2 uFog;
  vec3 misty(vec3 c, vec3 p) { float far = distance(p, cameraPosition); vec3 way = (p - cameraPosition) / far; float mist = 1.0 - exp(-far * uFog.x); mist = max(mist * mix(1.0, .55, clamp(way.y * 5.0, 0.0, 1.0)), smoothstep(uFog.y * .62, uFog.y * .97, far)); return mix(c, mix(uHaze, uGlow, pow(max(dot(way, uSun), 0.0), 5.0) * .8), mist); }`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** 一股水：一条总是正对着眼睛的带子，顺着抛物线弯。靠近喷口是清亮的圆柱，越往后越毛、越白，最后扯成碎块。 */
const STREAM_V = `${JETS}\n${LIGHT}
  attribute float aJet; uniform sampler2D uNoise; uniform float uPix; varying vec4 vRun; varying vec3 vWp, vSide, vLight; varying vec2 vKind; varying float vThin, vTop;
  void main() { vec4 a = cell(aJet, 0), b = cell(aJet, 1), c = cell(aJet, 2), s = cell(aJet, 3), w = cell(aJet, 4); float seed = fract(aJet * .618), k = position.y; float end = mix(c.y, b.y / G * .97, c.z); float t = k * end, e = uNow - t; float r = flow(e, s);
    vec4 wob = textureLod(uNoise, vec2(seed, e * .33), 0.0) - .5; vec3 v = b.xyz * r * (1.0 + wob.x * .05); vec3 p = a.xyz + v * t; p.y -= .5 * G * t * t; float speed = length(b.xyz);
    p.xz += wob.yz * speed * t * (b.w * .9 + .012); p.y += wob.w * speed * t * .012 * (1.0 - c.z);
    vec3 go = c.z > .5 ? vec3(wob.y * .1, 1.0, wob.z * .1) : v - vec3(0.0, G * t, 0.0); vec3 eye = cameraPosition - p; float far = length(eye); vec3 side = cross(go, eye); side /= max(length(side), 1e-4);
    vec4 lump = textureLod(uNoise, vec2(seed + .37, e * .9), 0.0); float wide = a.w * (.85 + .5 * lump.x * smoothstep(0.0, .3, k)) * (1.0 + k * (.25 + .8 * w.x) + c.z * 2.6 * k * k); wide *= 1.0 + .45 * smoothstep(.1, .6, k); float least = far * uPix * .8; vThin = min(1.0, wide / least); wide = max(wide, least);
    p += side * position.x * wide; vWp = p; vSide = side; vRun = vec4(position.x, k, e, r / max(s.w, .01)); vKind = vec2(seed, w.x); vTop = c.z; vLight = spray(p, sunlit(p)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const STREAM_F = `${HAZE} uniform sampler2D uNoise; uniform samplerCube uSky; uniform vec3 uSunTint; uniform float uPlain; varying vec4 vRun; varying vec3 vWp, vSide, vLight; varying vec2 vKind; varying float vThin, vTop;
  void main() { float x = vRun.x, k = vRun.y, e = vRun.z, on = smoothstep(.12, .42, vRun.w); if (on < .01) discard;
    vec4 rope = texture2D(uNoise, vec2(x * .09 + vKind.x, e * 1.1)), bits = texture2D(uNoise, vec2(x * .26 + vKind.x * 3.1, e * 4.3)); float body = 1.0 - x * x; float white = clamp(vKind.y * (.35 + .9 * k) + smoothstep(.12, .75, k) * .55, 0.0, 1.0);
    float tear = mix(-.12, .60, smoothstep(.12, .95, k) * (.72 + .28 * vKind.y)); float mass = (rope.r * .55 + bits.g * .45) * (.45 + .75 * body); float cover = smoothstep(tear - .06, tear + .2, mass) * smoothstep(1.0, .72, abs(x) + (bits.b - .5) * .7 * k) * smoothstep(1.0, .86, k * vTop);
    vec3 eye = normalize(cameraPosition - vWp); vec3 n = normalize(vSide * (x + (rope.g - .5) * .9) + eye * sqrt(max(0.0, 1.0 - x * x) + .02) + vec3(0.0, (bits.r - .5) * .9, 0.0)); float fr = .03 + .97 * pow(1.0 - max(dot(n, eye), 0.0), 4.0); vec3 back = reflect(-eye, n);
    vec3 sky = mix(textureCube(uSky, vec3(back.x, abs(back.y) + .02, back.z)).rgb, vLight * .8, uPlain); float core = smoothstep(.75, .1, abs(x + .28)) * (.4 + .6 * bits.a); float spark = core * .10 + pow(max(dot(back, uSun), 0.0), 60.0) * 1.2 + pow(max(dot(-eye, uSun) * .5 + .5 * dot(n, uSun), 0.0), 24.0) * .5; vec3 glass = sky * (.30 + fr) * mix(.55, 1.15, body) + vLight * core * .35 + uSunTint * spark * .5;
    vec3 c = mix(glass, vLight * (.62 + .55 * bits.r), white * (.55 + .45 * rope.b)); float a = mix(.22 + .34 * (1.0 - body) + .4 * fr + min(.5, spark) + core * .22, .88, white) * cover * on * vThin * mix(.62, 1.0, smoothstep(1.2, 5.0, distance(vWp, cameraPosition)));
    gl_FragColor = vec4(misty(c, vWp), a); ${OUT} }`;

/** 水珠：kind 0 是从水流里散出来的，1 是落到水面溅起来的，2 是落点的水雾。 */
const DROP_V = `${JETS}\n${LIGHT}
  attribute vec4 aDrop; uniform float uPix, uSwell; uniform vec2 uWind; varying vec2 vUv; varying vec3 vWp, vLight; varying float vAlpha;
  void main() { vec4 a = cell(aDrop.x, 0), b = cell(aDrop.x, 1), c = cell(aDrop.x, 2), s = cell(aDrop.x, 3), w = cell(aDrop.x, 4); float kind = aDrop.w; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vUv = vec2(0.0); vAlpha = 0.0; vWp = a.xyz; vLight = vec3(0.0);
    float life = kind < .5 ? c.y * 1.04 : kind < 1.5 ? .42 + .3 * aDrop.z : 1.5; vec2 go = turnOf(aDrop.y, life); vec4 h = dice(vec2(go.x + aDrop.y * 131.0, aDrop.z * 71.0 + aDrop.x)); float age = go.y * life; vec3 p, v; float size, pic, fade;
    float ring = h.y * 6.2832; vec2 way = vec2(cos(ring), sin(ring));
    if (kind < .5) { float r = flow(uNow - age, s); if (r < .06) return; float speed = length(b.xyz) * r; v = b.xyz * r * (1.0 - h.x * h.x * mix(.05, .34, c.z)); v += vec3(way.x, (h.w - .5) * .6 * (1.0 - c.z), way.y) * speed * (b.w + .012) * sqrt(h.z) * 1.3; p = a.xyz + v * age; p.y -= .5 * G * age * age; p.xz += uWind * age * age * .5; v.y -= G * age; if (p.y < c.x) return;
      float k = go.y; size = (a.w * 1.1 + .016) * (.75 + 1.1 * h.w) * (1.0 + 1.3 * k); fade = smoothstep(mix(.10, .0, w.x), mix(.45, .12, w.x), k) * mix(.62, .8, w.x) * min(1.0, r * 1.5); pic = floor(h.z * 2.99); }
    else { float r0 = flow(uNow - age - c.y, s); float land = fallTime(a.xyz, b.y * r0, c.x); float r = flow(uNow - age - land, s); if (min(r, r0) < .08) return; vec3 at = vec3(a.x + b.x * r * land, c.x, a.z + b.z * r * land); at.xz += way.yx * c.w * sqrt(h.w) * (c.z > .5 ? 1.0 : .7) + uWind * land * land * .5; float hard = w.y * r;
      if (kind < 1.5) { v = vec3(way.x, 0.0, way.y) * (.25 + .8 * h.x) * hard; v.y = (.7 + 1.9 * h.z * h.z) * sqrt(hard); p = at + v * age; p.y -= .5 * G * age * age; v.y -= G * age; if (p.y < c.x) return; size = (.020 + .030 * h.w) * (.7 + .5 * hard); fade = .85 * (1.0 - go.y * .6); pic = floor(h.x * 2.99); }
      else { v = vec3(0.0); p = at + vec3(way.x * .25 * go.y, .08 + .42 * go.y * hard, way.y * .25 * go.y); p.xz += uWind * age * .5; size = (.14 + .42 * go.y) * (.5 + .7 * hard); fade = .16 * sin(go.y * 3.1416) * min(1.0, hard); pic = 3.0; } }
    vec4 mv = viewMatrix * vec4(p, 1.0); float far = -mv.z; if (far < .25) return; size *= kind < 1.5 ? uSwell : 1.0; float least = far * uPix * 1.1; fade *= min(1.0, size / least * (size / least)) * smoothstep(.3, 1.2, far); size = max(size, least);
    vec2 run = (viewMatrix * vec4(v, 0.0)).xy; float fast = length(run); vec2 along = fast > .01 ? run / fast : vec2(0.0, 1.0); float stretch = size + fast * .013; mv.xy += along * position.y * stretch + vec2(-along.y, along.x) * position.x * size;
    vUv = vec2((pic + .5 + position.x * .48 * (h.x > .5 ? 1.0 : -1.0)) * .25, .5 + position.y * .49 * (h.w > .5 ? 1.0 : -1.0)); vAlpha = fade; vWp = p; vLight = spray(p, sunlit(p)); gl_Position = projectionMatrix * mv; }`;
const DROP_F = `${HAZE} uniform sampler2D uDrops; varying vec2 vUv; varying vec3 vWp, vLight; varying float vAlpha;
  void main() { vec2 d = texture2D(uDrops, vUv).rg; float a = d.r * vAlpha; if (a < .012) discard; gl_FragColor = vec4(misty(vLight * (.82 + .75 * d.g), vWp), a); ${OUT} }`;

/** 水帘：从边沿翻下来的一层薄水，越往下拉得越快、越薄，扯成一绺一绺。 */
const SHEET_V = `${JETS}\n${LIGHT}
  attribute vec2 aOut; attribute vec2 aAt; attribute vec4 aFall; attribute float aJet; uniform sampler2D uNoise; varying vec4 vRun; varying vec3 vWp, vOut, vLight; varying float vFlow, vCling;
  void main() { float k = aAt.y, cling = aFall.w; float whole = sqrt(2.0 * aFall.x / G); float t = k * whole, e = uNow - t; vec4 s = cell(aJet, 3); float r = flow(e, s); float lip = textureLod(uNoise, vec2(aAt.x * .13, e * .21), 0.0).r; float out1 = mix(aFall.y * t * (.75 + .5 * lip) * r, .018 + .02 * lip * k, cling);
    vec3 p = position; p.xz += aOut * out1; p.y -= aFall.x * k * k; vWp = p; vOut = vec3(aOut.x, 0.0, aOut.y); vRun = vec4(aAt.x, k, mix(e, uNow * .8 - k * aFall.x * .35, cling), r); vFlow = aFall.z; vCling = cling; vLight = spray(p, sunlit(p)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const SHEET_F = `${HAZE} uniform sampler2D uNoise; uniform samplerCube uSky; uniform vec3 uSunTint; uniform float uPlain; varying vec4 vRun; varying vec3 vWp, vOut, vLight; varying float vFlow, vCling;
  void main() { float u = vRun.x, k = vRun.y, e = vRun.z, on = smoothstep(.12, .45, vRun.w); if (on < .01) discard; vec4 wide = texture2D(uNoise, vec2(u * .52, e * .23)), fine = texture2D(uNoise, vec2(u * 1.9 + .3, e * .95));
    float thread = wide.r * .55 + fine.g * .45; float tear = mix(mix(.02, .60, pow(k, .7)) + (.5 - vFlow) * .5, .20 + .16 * k, vCling); float cover = smoothstep(tear - .05, tear + .22, thread); vec3 eye = normalize(cameraPosition - vWp); vec3 cross1 = vec3(vOut.z, 0.0, -vOut.x); vec3 n = normalize(vOut * (dot(vOut, eye) < 0.0 ? -1.0 : 1.0) + cross1 * (fine.b - .5) * 2.2 + vec3(0.0, .25 + (wide.g - .5) * 1.2, 0.0));
    float fr = .03 + .97 * pow(1.0 - max(dot(n, eye), 0.0), 5.0); vec3 back = reflect(-eye, n); vec3 sky = mix(textureCube(uSky, vec3(back.x, abs(back.y) + .02, back.z)).rgb, vLight * .8, uPlain); float spark = pow(max(dot(back, uSun), 0.0), 50.0); float white = mix(1.0, .45, vCling) * clamp(.12 + .75 * smoothstep(.1, .9, k) * fine.a * 1.4 + .3 * smoothstep(.55, .85, thread), 0.0, 1.0);
    vec3 c = mix(sky * (.4 + fr) + uSunTint * spark * .5, vLight * (.66 + .5 * fine.r), white); float a = mix(.26 + .5 * fr + min(.4, spark), .78, white) * cover * on; gl_FragColor = vec4(misty(c, vWp), a); ${OUT} }`;

/** 涟漪：先画到一张从上往下看的小图上（红绿是水面往哪边斜，蓝是白沫），池水再照着它起伏。 */
const RIPPLE_V = `${JETS}
  attribute vec3 aHit; uniform vec4 uBox; varying vec2 vAt; varying vec3 vRing;
  void main() { vec4 a = cell(aHit.x, 0), b = cell(aHit.x, 1), c = cell(aHit.x, 2), s = cell(aHit.x, 3), w = cell(aHit.x, 4); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vAt = vec2(0.0); vRing = vec3(0.0); bool foam = aHit.z > .5; vec2 go = turnOf(aHit.y, foam ? .55 : 1.5); vec4 h = dice(vec2(go.x + aHit.y * 57.0, aHit.x + aHit.y * 13.0)); float age = go.y * (foam ? .55 : 1.5);
    float r = flow(uNow - age - c.y, s); if (r < .08) return; float land = fallTime(a.xyz, b.y * r, c.x); float hard = clamp(w.y * r, .15, 1.6); float ring = h.x * 6.2832; vec2 at = a.xz + b.xz * r * land + vec2(cos(ring), sin(ring)) * c.w * sqrt(h.y) * (foam ? .8 : 1.0); float reach = foam ? (.10 + .16 * hard) * (1.0 + go.y) + c.w * .25 : .12 + go.y * (.75 + .5 * hard); vAt = position.xy; vRing = vec3(go.y, foam ? 1.0 : 0.0, hard * (foam ? 1.0 : .8)); vec2 q = (at + position.xy * reach * 1.15 - uBox.xy) / uBox.zw; gl_Position = vec4(q * 2.0 - 1.0, 0.0, 1.0); }`;
const RIPPLE_F = `uniform sampler2D uNoise; varying vec2 vAt; varying vec3 vRing;
  void main() { float d = length(vAt) * 1.15, k = vRing.x; if (vRing.y > .5) { float n = texture2D(uNoise, vAt * .21 + k * .1).r; gl_FragColor = vec4((n - .5) * vAt * .8 * (1.0 - k), smoothstep(1.0, .1, d + (n - .5) * .9) * (1.0 - k) * .55 * vRing.z, 1.0); return; }
    float wave = mix(.34, .13, k); float x = (d - .84) / wave; float env = exp(-x * x * 1.6) * (1.0 - k) * (1.0 - k) * smoothstep(0.0, .12, k); gl_FragColor = vec4(vAt / max(d, .02) * sin(x * 4.2) * env * vRing.z * 1.5, max(0.0, cos(x * 4.2)) * env * .05, 1.0); }`;

/** 石池里的水：清，看得见池底的石头，随水面晃；池底有太阳透下来的光网；落点发白。 */
const basinPaint = (skins: Skins, uniforms: Record<string, THREE.IUniform>) => coat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .1 }), 'basin', {
  head: 'attribute float aDepth; varying float vDepth;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nvDepth = aDepth;']],
  uniforms: { ...uniforms, uWave: { value: skins.wave }, uFloor: { value: skins.stone.d } }, pixel: 'varying float vDepth; uniform sampler2D uWave, uFloor, uNoise, uRipple; uniform samplerCube uSky; uniform vec4 uBox; uniform float uStir;',
  /* 贴着水面看过去，映的是四周的房子和树，不是天边 */ paint: [
    ['#include <color_fragment>', `#include <color_fragment>
      vec2 gp = vWp.xz; float away = distance(vWp, cameraPosition); vec4 hit = texture2D(uRipple, (gp - uBox.xy) / uBox.zw); vec2 k = (texture2D(uWave, (gp + vec2(.13, .09) * uTime) / 2.3).xy + texture2D(uWave, (gp.yx * vec2(1.0, -1.0) + vec2(-.1, .15) * uTime) / 1.1).xy - 1.0) * (.08 + .22 * uStir) / (1.0 + away * .05) + hit.rg * .6; k = clamp(k, -.8, .8);
      vec3 into = refract(normalize(vWp - cameraPosition), normalize(vec3(k.x * .5, 1.0, k.y * .5)), .75); float path = vDepth / max(.25, -into.y); vec2 bed = gp + into.xz * path; vec3 c = texture2D(uFloor, bed / 1.9).rgb; c = mix(vec3(dot(c, vec3(.33))), c, .6) * vec3(.90, .88, .80);
      float net = 1.0 - abs(texture2D(uNoise, bed * .19 + k * .1 + uTime * .013).r - texture2D(uNoise, bed.yx * .17 - uTime * .011).g) * 2.0; c *= .72 + .85 * pow(max(net, 0.0), 7.0) * smoothstep(1.4, .2, vDepth); c *= exp(-path * vec3(.50, .36, .52)); c = mix(c, vec3(.050, .056, .040), 1.0 - exp(-path * .30));
      float froth = clamp(hit.b, 0.0, 1.0); froth *= .55 + .9 * texture2D(uNoise, gp * .9 + k * .2).g; froth = clamp(froth, 0.0, .85); diffuseColor.rgb = mix(c, vec3(.72, .76, .76), froth);`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.1, .8, froth);'],
    ['#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(k.x, 0.0, k.y, 0.0)).xyz * (.8 / (1.0 + away * .03)));'],
    ['#include <opaque_fragment>', `{ vec3 eye = normalize(vViewPosition); float graze = max(dot(normal, eye), 0.0); float fr = min(.022 + .978 * pow(1.0 - graze, 5.0), .8) * (1.0 - froth); vec3 back = reflect(-eye, normal); back = (vec4(back, 0.0) * viewMatrix).xyz; back.y = abs(back.y) + .02; vec3 seen = textureCube(uSky, back).rgb; seen = mix(uBeside * uAmple * vec3(.42, .43, .36), seen, smoothstep(.04, .42, back.y + .06 * k.x)); outgoingLight = outgoingLight * (1.0 - fr) + seen * fr; }
      #include <opaque_fragment>`],
  ],
});

// ---------- 声音 ----------
/** 喷泉的声音：全部现场合成。落水是上万颗水珠各响一声，喷口是嘶嘶的气声，水帘是一片哗哗。开头要等人点过「声音」。 */
export function makeFountainSound() {
  const audio = new AudioContext(); const master = audio.createGain(); master.gain.value = 0; master.connect(audio.destination); const rate = audio.sampleRate;
  const pan = audio.createStereoPanner(); pan.connect(master); const gain = (value: number, to: AudioNode) => { const one = audio.createGain(); one.gain.value = value; one.connect(to); return one; };
  const filter = (type: BiquadFilterType, frequency: number, q: number, to: AudioNode) => { const one = audio.createBiquadFilter(); one.type = type; one.frequency.value = frequency; one.Q.value = q; one.connect(to); return one; };
  const loop = (buffer: AudioBuffer, to: AudioNode, speed = 1) => { const one = audio.createBufferSource(); one.buffer = buffer; one.loop = true; one.playbackRate.value = speed; one.connect(to); one.start(0, Math.random() * 2); };
  const noise = audio.createBuffer(1, rate * 3, rate); { const data = noise.getChannelData(0); for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1; }
  // 水珠入水：每颗带进一个小气泡，气泡越小声音越尖，响的时候调子往上滑一点。
  const patter = audio.createBuffer(1, rate * 4, rate); { const data = patter.getChannelData(0); for (let n = 0; n < 3600; n += 1) { const from = Math.floor(Math.random() * data.length); const tone = 420 * 9 ** (Math.random() ** 1.3); const loud = .05 + .28 * Math.random() ** 5; const long = Math.floor(rate * Math.min(.05, 14 / tone)); let phase = 0; for (let i = 0; i < long; i += 1) { phase += (tone * (1 + (i / long) * .18)) / rate; data[(from + i) % data.length] += Math.sin(phase * Math.PI * 2) * Math.exp((-i / long) * 5) * loud; } } }
  const splash = gain(0, pan); loop(patter, gain(.8, splash)); loop(patter, filter('lowpass', 1400, .5, gain(.7, splash)), .71); loop(noise, filter('bandpass', 1150, .5, gain(.16, splash)));
  const hiss = gain(0, pan); loop(noise, filter('bandpass', 4200, .8, gain(.13, hiss))); const wash = gain(0, pan); loop(noise, filter('bandpass', 760, .5, gain(.3, wash))); loop(patter, filter('highpass', 900, .5, gain(.35, wash)), 1.23);
  let on = false;
  return {
    get on() { return on; },
    toggle: (value: boolean) => { if (value === on) return; on = value; if (value) void audio.resume(); master.gain.setTargetAtTime(value ? .5 : 0, audio.currentTime, .25); if (!value) setTimeout(() => { if (!on && audio.state === 'running') void audio.suspend(); }, 1200); },
    hear: (loud: ReturnType<typeof loudAt>) => { if (!on) return; const now = audio.currentTime; splash.gain.setTargetAtTime(loud.splash, now, .3); hiss.gain.setTargetAtTime(loud.hiss, now, .2); wash.gain.setTargetAtTime(loud.wash, now, .4); pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, loud.pan)), now, .2); },
    /** 检查用：现在有多响。 */ level: () => master.gain.value * (splash.gain.value + hiss.gain.value + wash.gain.value),
    dispose: () => { on = false; void audio.close(); },
  };
}

// ---------- 整处喷泉 ----------
export type FountainView = { renderer: THREE.WebGLRenderer; camera: THREE.PerspectiveCamera; /** 给了太阳，楼的影子里的水就不发亮。 */ sun?: THREE.DirectionalLight; /** 总的声音开关开着没有。 */ on?: boolean; /** 人在哪儿、脸朝哪边，不给就用镜头。 */ me?: { x: number; y: number; z: number }; yaw?: number; /** 没有新质感的机器要自己告诉它几时。 */ hour?: Hour };
export type FountainOptions = { /** 没有就用省力的画法。 */ skins?: Skins | null; small?: boolean; /** 省力模式：水珠少一大半，池面不起涟漪。 */ lite?: boolean; /** 风，米每秒每秒。 */ wind?: Point };
const FAR = 1e6; const LONG_AGO = -600;
/** 一段折线按 step 米分成小段；closed 的首尾相接。 */
const walkLine = (line: Point[], closed: boolean, step: number) => { const ring = closed ? [...line, line[0]] : line; let run = 0; const spots: Array<{ at: Point; run: number }> = []; ring.slice(1).forEach(([x, z], i) => { const [px, pz] = ring[i]; const long = Math.hypot(x - px, z - pz); const n = Math.max(1, Math.round(long / step)); for (let k = i ? 1 : 0; k <= n; k += 1) spots.push({ at: [px + ((x - px) * k) / n, pz + ((z - pz) * k) / n], run: run + (long * k) / n }); run += long; }); return spots; };

export function makeFountains(scene: THREE.Object3D, plan: FountainPlan, { skins = null, small = false, lite = !skins, wind = [.12, .05] }: FountainOptions = {}) {
  const group = new THREE.Group(); group.name = 'fountains'; const own: Array<{ dispose: () => void }> = []; const keep = <T extends { dispose: () => void }>(item: T) => { own.push(item); return item; };
  const pools = plan.pools ?? []; const curtains: Curtain[] = [...(plan.curtains ?? []), ...pools.filter((pool) => pool.spill !== undefined).map((pool): Curtain => ({ name: pool.name, line: pool.ring, closed: true, level: pool.level, fall: pool.spill!, flow: .45, cling: true }))];

  // ---- 每个喷口一列的表 ---- 水帘沿边每隔一小段也算一个看不见的喷口，管溅水和涟漪。
  type Port = { name?: string; at: Spot; v: Spot; thick: number; spread: number; fall: number; time: number; column: boolean; scatter: number; foam: number; hard: number; hidden: boolean; beat?: Beat; on: boolean; source: Source };
  const ports: Port[] = (plan.jets ?? []).map((jet) => { const shot = launch({ rise: jet.rise, reach: jet.reach, drop: jet.at[1] - jet.fall }); const [thick, column] = [jet.thick ?? .022, !jet.reach]; const speed = Math.hypot(shot.up, shot.out); const spread = jet.spread ?? (column ? .03 : .014); const land = Math.hypot(shot.up - GRAVITY * shot.time, shot.out); const turn = jet.turn ?? 0; const power = (thick / .022) ** 1.5 * (column ? 1.5 : 1);
    return { name: jet.name, at: jet.at, v: [Math.sin(turn) * shot.out, shot.up, Math.cos(turn) * shot.out], thick, spread, fall: jet.fall, time: shot.time, column, scatter: thick * 1.5 + spread * speed * shot.time * (column ? .85 : .5), foam: jet.foam ?? (column ? .85 : .3), hard: Math.min(1.5, .12 * land * (thick / .022) ** .5), hidden: false, beat: jet.beat, on: !jet.off, source: { at: [jet.at[0] + Math.sin(turn) * (jet.reach ?? 0), jet.fall, jet.at[2] + Math.cos(turn) * (jet.reach ?? 0)], splash: .05 * power * land, hiss: .022 * power * speed, wash: 0 } }; });
  const sheets = curtains.map((sheet) => { const spots = walkLine(sheet.line, Boolean(sheet.closed), .1); const [cx, cz] = [sheet.line.reduce((sum, [x]) => sum + x, 0) / sheet.line.length, sheet.line.reduce((sum, [, z]) => sum + z, 0) / sheet.line.length]; const high = Math.max(.02, sheet.level - sheet.fall); const push = sheet.cling ? 0 : sheet.push ?? .4; const time = Math.sqrt((2 * high) / GRAVITY); const flow = sheet.flow ?? .7;
    const outs = spots.map(({ at }, i): Point => { if (sheet.turn !== undefined) return [Math.sin(sheet.turn), Math.cos(sheet.turn)]; const [a, b] = [spots[Math.max(0, i - 1)].at, spots[Math.min(spots.length - 1, i + 1)].at]; let [nx, nz] = [b[1] - a[1], a[0] - b[0]]; if (nx * (at[0] - cx) + nz * (at[1] - cz) < 0) { nx = -nx; nz = -nz; } const long = Math.hypot(nx, nz) || 1; return [nx / long, nz / long]; });
    const first = ports.length; const gap = sheet.cling ? 8 : 3; for (let i = 0; i < spots.length; i += gap) { const [x, z] = spots[i].at; const [ox, oz] = outs[i]; ports.push({ name: sheet.name, at: [x + ox * .02, sheet.level, z + oz * .02], v: [ox * push, 0, oz * push], thick: .016, spread: .03, fall: sheet.fall, time, column: false, scatter: .14, foam: .5, hard: sheet.cling ? .12 : Math.min(1, .16 * GRAVITY * time * (.4 + flow)), hidden: true, on: !sheet.off, source: { at: [x + ox * push * time, sheet.fall, z + oz * push * time], splash: 0, hiss: 0, wash: (sheet.cling ? .004 : .035) * gap * .1 * flow * GRAVITY * time * 2 } }); }
    return { ...sheet, spots, outs, high, push, flow, time, first }; });
  const wide = Math.max(1, ports.length); const table = new Float32Array(wide * ROWS * 4); const put = (i: number, row: number, values: number[]) => table.set(values, (row * wide + i) * 4);
  const times = ports.map((port) => ({ since: port.on ? LONG_AGO : FAR, until: port.on ? FAR : LONG_AGO, before: LONG_AGO, power: 1, open: port.on }));
  const note = (i: number) => { const { since, until, before, power } = times[i]; put(i, 3, [since, until, before, power]); };
  ports.forEach((port, i) => { put(i, 0, [...port.at, port.thick]); put(i, 1, [...port.v, port.spread]); put(i, 2, [port.fall, port.time, port.column ? 1 : 0, port.scatter]); note(i); put(i, 4, [port.foam, port.hard, 0, 0]); });
  const jets = keep(new THREE.DataTexture(table, wide, ROWS, THREE.RGBAFormat, THREE.FloatType)); jets.needsUpdate = true;

  // ---- 光 ---- 有新质感就跟全城同一份；没有就照老天色自己配一份。
  const air = skins ? AIR : { ...AIR, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunTint: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uFog: { value: new THREE.Vector2(0, 420) }, uAbove: { value: new THREE.Color() }, uBeside: { value: new THREE.Color() }, uBelow: { value: new THREE.Color() }, uToward: { value: new THREE.Color() }, uAmple: { value: 1 } }; let lookNow: Hour | null = null;
  const plainHour = (hour: Hour) => { if (skins || hour === lookNow) return; lookNow = hour; const look = LOOKS[hour]; air.uSun.value.set(...look.from).normalize(); air.uSunTint.value.setHex(look.sun).multiplyScalar(look.power * .8); air.uHaze.value.setHex(look.low); air.uGlow.value.setHex(look.low); air.uAbove.value.setHex(look.mid).multiplyScalar(.6); air.uBeside.value.setHex(look.low).multiplyScalar(.45); };
  plainHour('day');
  const noise = keep(noiseMap()); const drops = keep(dropMap()); const shared = { uJets: { value: jets }, uNow: { value: 0 }, uPix: { value: .001 }, uSwell: { value: 1 }, uWind: { value: new THREE.Vector2(...wind) }, uNoise: { value: noise }, uDrops: { value: drops }, uPlain: { value: skins ? 0 : 1 }, uShadeOn: { value: 0 }, uSunTile: SUNMAP.uSunTile, uShadeMap: { value: null as THREE.Texture | null }, uShadeAt: { value: new THREE.Matrix4() } };
  const paint = (vertexShader: string, fragmentShader: string, more: THREE.ShaderMaterialParameters = {}) => { const one = keep(new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...air, ...shared }, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...more })); one.userData.misty = true; return one; };

  // ---- 占多大地方 ----
  const box = new THREE.Box3(); const reachOf = new THREE.Vector3(); ports.forEach(({ at, v, time, fall, scatter }) => { box.expandByPoint(reachOf.set(at[0], at[1] + (v[1] * v[1]) / (2 * GRAVITY) + .5, at[2])); box.expandByPoint(reachOf.set(at[0] + v[0] * time + Math.sign(v[0]) * (scatter + .8), fall - .1, at[2] + v[2] * time + Math.sign(v[2]) * (scatter + .8))); }); pools.forEach(({ ring, level }) => ring.forEach(([x, z]) => box.expandByPoint(reachOf.set(x, level, z)))); if (box.isEmpty()) box.set(new THREE.Vector3(), new THREE.Vector3(1, 1, 1)); box.expandByScalar(.6); const ball = box.getBoundingSphere(new THREE.Sphere());
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, order: number) => { geometry.boundingSphere = ball.clone(); geometry.boundingBox = box.clone(); const one = new THREE.Mesh(keep(geometry), material); one.renderOrder = order; one.matrixAutoUpdate = false; group.add(one); return one; };

  // ---- 水流 ----
  const shown = ports.flatMap((port, i) => (port.hidden ? [] : [i])); let streams: THREE.Mesh | null = null;
  if (shown.length) { const parts = lite ? 14 : small ? 22 : 30; const one = new THREE.InstancedBufferGeometry(); one.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: parts + 1 }, (_, i) => [-1, i / parts, 0, 1, i / parts, 0]).flat(), 3)); one.setIndex(Array.from({ length: parts }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat()); one.setAttribute('aJet', new THREE.InstancedBufferAttribute(Float32Array.from(shown), 1)); one.instanceCount = shown.length; streams = mesh(one, paint(STREAM_V, STREAM_F), 4); }
  // ---- 水帘 ----
  if (sheets.length) { const rows = lite ? 5 : 9; const [position, outward, at, fall, port, index]: number[][] = [[], [], [], [], [], []]; let base = 0;
    sheets.forEach((sheet) => { sheet.spots.forEach(({ at: [x, z], run }, i) => { for (let k = 0; k <= rows; k += 1) { position.push(x, sheet.level, z); outward.push(...sheet.outs[i]); at.push(run, k / rows); fall.push(sheet.high, sheet.push, sheet.flow, sheet.cling ? 1 : 0); port.push(sheet.first); if (i && k) { const [a, b] = [base + (i - 1) * (rows + 1) + k, base + i * (rows + 1) + k]; index.push(a - 1, a, b - 1, b - 1, a, b); } } }); base += sheet.spots.length * (rows + 1); });
    const one = new THREE.BufferGeometry(); one.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); one.setAttribute('aOut', new THREE.Float32BufferAttribute(outward, 2)); one.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2)); one.setAttribute('aFall', new THREE.Float32BufferAttribute(fall, 4)); one.setAttribute('aJet', new THREE.Float32BufferAttribute(port, 1)); one.setIndex(index); mesh(one, paint(SHEET_V, SHEET_F), 3); }
  // ---- 水珠 ---- 打乱了排，远了只画前一截，各处一样地稀。
  const wants = ports.flatMap((port, i) => { const thick = (port.thick / .022) ** .7; const stream = port.hidden ? 3 : 34 * port.time * thick * (.6 + port.foam) * (port.column ? 2.4 : 1); const splash = port.hidden ? 3 : 7 + 9 * port.hard; const fog = port.hidden ? .35 : 1 + 2 * port.hard; return [[i, 0, stream], [i, 1, splash], [i, 2, fog]]; });
  const most = lite ? 500 : small ? 2600 : 7000; const total = wants.reduce((sum, [, , n]) => sum + n, 0); const cut = Math.min(lite ? .3 : small ? .6 : 1, most / Math.max(1, total)); const random = seeded(2027); const list = wants.flatMap(([i, kind, n]) => { const want = n * cut; const count = Math.floor(want) + (random() < want % 1 ? 1 : 0); return Array.from({ length: count }, () => [i, random(), random(), kind]); }); for (let i = list.length - 1; i > 0; i -= 1) { const k = Math.floor(random() * (i + 1)); [list[i], list[k]] = [list[k], list[i]]; }
  const bits = new THREE.InstancedBufferGeometry(); bits.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); bits.setIndex([0, 1, 2, 0, 2, 3]); bits.setAttribute('aDrop', new THREE.InstancedBufferAttribute(Float32Array.from(list.flat()), 4)); bits.instanceCount = list.length; const swellBase = Math.min(1.7, (1 / Math.max(.05, cut)) ** .35); const spray = mesh(bits, paint(DROP_V, DROP_F), 5); spray.visible = list.length > 0;

  // ---- 池面 ----
  const ripples = skins && !lite && pools.length ? (() => {
    const area = new THREE.Box2(); pools.forEach(({ ring }) => ring.forEach(([x, z]) => area.expandByPoint(new THREE.Vector2(x, z)))); area.expandByScalar(.3); const size = area.getSize(new THREE.Vector2()); const k = Math.min(small ? 14 : 24, (small ? 320 : 640) / Math.max(size.x, size.y)); const target = keep(new THREE.WebGLRenderTarget(Math.ceil(size.x * k), Math.ceil(size.y * k), { type: THREE.HalfFloatType, depthBuffer: false }));
    const hits = ports.flatMap((port, i) => { const rings = port.hidden ? 1 : port.column ? 7 : 4; const foam = port.hidden ? 1 : port.column ? 5 : 2; return [...Array.from({ length: rings }, (_, n) => [i, (n + random()) / rings, 0]), ...Array.from({ length: foam }, (_, n) => [i, (n + random()) / foam, 1])]; });
    const shape = keep(new THREE.InstancedBufferGeometry()); shape.setAttribute('position', bits.getAttribute('position')); shape.setIndex(bits.getIndex()); shape.setAttribute('aHit', new THREE.InstancedBufferAttribute(Float32Array.from(hits.flat()), 3)); shape.instanceCount = hits.length;
    const uBox = { value: new THREE.Vector4(area.min.x, area.min.y, size.x, size.y) }; const ink = keep(new THREE.ShaderMaterial({ vertexShader: RIPPLE_V, fragmentShader: RIPPLE_F, uniforms: { ...shared, uBox }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })); const drawn = new THREE.Mesh(shape, ink); drawn.frustumCulled = false; const room = new THREE.Scene(); room.add(drawn); const eye = new THREE.OrthographicCamera(); const [was, black] = [new THREE.Color(), new THREE.Color(0)];
    return { target, uBox, draw: (renderer: THREE.WebGLRenderer) => { const before = renderer.getRenderTarget(); renderer.getClearColor(was); const alpha = renderer.getClearAlpha(); renderer.setRenderTarget(target); renderer.setClearColor(black, 1); renderer.clear(); renderer.render(room, eye); renderer.setRenderTarget(before); renderer.setClearColor(was, alpha); } };
  })() : null;
  const stir = { value: 1 }; let surface: THREE.Mesh | null = null; const blank = keep(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)); blank.needsUpdate = true;
  if (pools.length) { const position: number[] = []; const depth: number[] = []; const index: number[] = []; pools.forEach(({ ring, level, depth: deep = .7 }) => { const base = depth.length; const flat = ring.map(([x, z]) => new THREE.Vector2(x, z)); const cw = THREE.ShapeUtils.isClockWise(flat); ring.forEach(([x, z]) => { position.push(x, level, z); depth.push(deep); }); THREE.ShapeUtils.triangulateShape(cw ? flat.slice().reverse() : flat, []).forEach((face) => { const [a, b, c] = face.map((i) => base + (cw ? ring.length - 1 - i : i)); index.push(a, c, b); }); });
    const one = new THREE.BufferGeometry(); one.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); one.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); one.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1)); one.setIndex(index);
    surface = mesh(one, keep(skins ? basinPaint(skins, { uNoise: shared.uNoise, uRipple: { value: ripples?.target.texture ?? blank }, uBox: ripples?.uBox ?? { value: new THREE.Vector4(0, 0, 1, 1) }, uStir: stir }) : new THREE.MeshStandardMaterial({ color: 0x5f7d78, roughness: .2 })), 0); surface.receiveShadow = true; }
  scene.add(group);

  // ---- 开关 ----
  const named = new Map<string, number[]>(); ports.forEach(({ name }, i) => { if (name) named.set(name, [...(named.get(name) ?? []), i]); }); const loose = ports.flatMap(({ beat }, i) => (beat ? [{ i, beat }] : []));
  let now = 0; let told = false; const follows: Array<{ names: string[]; rule: (seconds: number) => boolean[]; from: number }> = []; let clock = 0;
  const turnTap = (i: number, on: boolean, power?: number) => { const one = times[i]; if (one.open === on && (power === undefined || power === one.power)) return; if (power !== undefined) one.power = power; if (one.open !== on) { one.open = on; if (on) { one.before = Math.min(one.until, now + CLOSE); one.since = now; one.until = FAR; } else one.until = now + CLOSE; } note(i); told = true; };
  const set = (name: string, on: boolean, power?: number) => named.get(name)?.forEach((i) => turnTap(i, on, power));
  /** 钟走到 512 秒往回拨，免得数大了走得一跳一跳。 */
  const rewind = () => { now -= 512; times.forEach((one, i) => { one.since = Math.max(LONG_AGO, one.since - 512); if (one.until < FAR) one.until = Math.max(LONG_AGO, one.until - 512); one.before = Math.max(LONG_AGO, one.before - 512); note(i); }); told = true; };
  let sound: ReturnType<typeof makeFountainSound> | null = null; let heard = 0; let share = 1; const spot = new THREE.Vector3(); const facing = new THREE.Vector3();
  const update = (dt: number, view: FountainView) => {
    now += dt; clock += dt; follows.forEach(({ names, rule, from }) => { const open = rule(clock - from); names.forEach((name, i) => set(name, Boolean(open[i]))); }); loose.forEach(({ i, beat }) => turnTap(i, beatOn(beat, clock))); if (now > 512) rewind(); if (told) { jets.needsUpdate = true; told = false; } shared.uNow.value = now; if (view.hour) plainHour(view.hour);
    const { camera, renderer, sun } = view; spot.setFromMatrixPosition(camera.matrixWorld); const away = Math.max(0, spot.distanceTo(ball.center) - ball.radius); shared.uPix.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / camera.zoom / Math.max(1, renderer.domElement.height);
    share = Math.max(.1, Math.min(1, 1.12 - away / 85)); bits.instanceCount = Math.ceil(list.length * share); shared.uSwell.value = swellBase * share ** -.35; group.visible = away < 420; spray.visible = list.length > 0 && away < 260;
    const shade = sun?.castShadow && renderer.shadowMap.enabled ? sun.shadow.map : null; shared.uShadeOn.value = shade ? 1 : 0; if (shade) { shared.uShadeMap.value = shade.texture; shared.uShadeAt.value.copy(sun!.shadow.matrix); }
    if (ripples && surface && away < 70) ripples.draw(renderer);
    heard += dt; if (view.on && !sound) sound = makeFountainSound(); if (sound) { sound.toggle(Boolean(view.on)); if (view.on && heard > .2) { heard = 0; const at: Spot = view.me ? [view.me.x, view.me.y + 1.6, view.me.z] : [spot.x, spot.y, spot.z]; let yaw = view.yaw; if (yaw === undefined) { camera.getWorldDirection(facing); yaw = Math.atan2(facing.x, facing.z); } sound.hear(loudAt(ports.flatMap((port, i) => (times[i].open ? [port.source] : [])), at, yaw)); } }
    let open = 0; for (const one of times) if (one.open) open += 1; stir.value += ((times.length ? open / times.length : 0) - stir.value) * Math.min(1, dt * .8);
  };
  return {
    group, /** 整处的大小，好让外面判断远近。 */ box, set, update,
    /** 把几处喷口交给一个排程：rule 收到秒数，返回各处开不开。再叫一次同样的名字就换成新的。 */
    follow: (names: string[], rule: (seconds: number) => boolean[]) => { for (let i = follows.length - 1; i >= 0; i -= 1) if (follows[i].names.some((name) => names.includes(name))) follows.splice(i, 1); follows.push({ names, rule, from: clock }); },
    /** 不再跟着排程走，留在现在的样子。 */ unfollow: () => { follows.length = 0; },
    /** 哪些名字的水现在开着。 */ open: () => [...named].filter(([, list]) => list.some((i) => times[i].open)).map(([name]) => name),
    info: () => ({ jets: shown.length, ports: ports.length, drops: bits.instanceCount, share, sound: sound?.level() ?? 0 }),
    dispose: () => { sound?.dispose(); own.forEach((item) => item.dispose()); group.removeFromParent(); },
  };
}
