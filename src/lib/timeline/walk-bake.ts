/** 提前算好的柔光：天光照得到多少、太阳晒亮的地面和墙反回来多少、灯笼照亮多大一圈。
 *  scripts/walk/light/ 里的脚本用 Blender 算好，存在 public/walk/light/，这里读进来交给各种料子。太阳直射的影子仍是当场画的。
 *  三份东西：
 *  一、立体的一格格（约一米一格）：每格记四面八方多亮。墙、货、人都按自己站的位置去查，人走进屋檐下、桥洞里会跟着暗；
 *  二、走路那一层的细图（一格十几厘米）：墙脚、摊子底下、桥头的暗影；
 *  三、每个零件自己的缝隙：存在顶点颜色本来就空着的第四个数里，显存不增加。
 *  地址里加 ?light=old 就全不用，画面和以前一样，好对比。 */
import * as THREE from 'three';
import { walkFile } from './walk-file';
import { inTurn } from './walk-queue';
import { loadKit, unpack } from './walk-kit';
import type { Hour } from './walk-sky';

/** on 要在料子第一次画出来以前定好：着色程序按它编两种。 */
export const BAKE = { on: false };
export const BAKED = {
  /** 天光：第一个数是平均，后三个是朝东、朝上、朝南各多亮。1 是空旷的地方。 */ uBakeAir: { value: null as THREE.Data3DTexture | null }, /* 下半截是上面说的天光；上半截是早、中、晚太阳反光各一份，第四份是灯笼。拼在一张里，省一个贴图位置。 */ uBakeTall: { value: 1 }, /** 细图：天光、这一层多高、灯笼。 */ uBakeFloor: { value: null as THREE.Texture | null },
  uBakeLow: { value: new THREE.Vector3() }, uBakeStep: { value: new THREE.Vector3(1, 1, 1) }, uBakeAt: { value: new THREE.Vector4(0, 0, 1, 1) }, uBakeHigh: { value: new THREE.Vector2(0, 1) },
  uBakePick: { value: new THREE.Vector3() }, uBakeSun: { value: new THREE.Color() }, uBakeLamp: { value: new THREE.Color() }, uBakeLeast: { value: .24 },
};
/** 像素里的几段。layer 是「这一点就在走路那一层上」。 */
export const BAKE_PIXEL = `uniform sampler3D uBakeAir; uniform float uBakeTall; uniform sampler2D uBakeFloor; uniform vec3 uBakeLow, uBakeStep, uBakePick, uBakeSun, uBakeLamp; uniform vec4 uBakeAt; uniform vec2 uBakeHigh; uniform float uBakeLeast; vec4 bakeA; vec3 bakeW, bakeF; float bakeLayer;
  void bakeLook() { vec3 n = normalize(vWn) * (gl_FrontFacing ? 1.0 : -1.0); vec3 q = (vWp + n * .55 - uBakeLow) * uBakeStep; float up = clamp(q.y * uBakeTall, .5, uBakeTall - .5); bakeA = textureLod(uBakeAir, vec3(q.xz, up / uBakeTall * .5), 0.0) * vec4(1.3333, 2.0, 2.0, 2.0) - vec4(0.0, 1.0, 1.0, 1.0);
    vec4 w = textureLod(uBakeAir, vec3(q.xz, up / uBakeTall * .5 + .5), 0.0); bakeF = textureLod(uBakeFloor, (vWp.xz - uBakeAt.xy) * uBakeAt.zw, 0.0).rgb; bakeLayer = smoothstep(.55, .85, n.y) * smoothstep(.42, .16, abs(vWp.y - uBakeHigh.x - bakeF.g * uBakeHigh.y));
    float lamp = mix(w.a * w.a, bakeF.b * bakeF.b, bakeLayer); lamp *= lamp / (lamp + .05); bakeW = uBakeSun * dot(w.rgb, uBakePick) + uBakeLamp * lamp; }
  float bakeOpen(vec3 n) { return clamp(mix(bakeA.x + dot(bakeA.yzw, n), bakeF.r * 1.3333, bakeLayer), uBakeLeast, 1.3); }
  /* 靠近算过的范围边上、和外头，改查檐下那张图；里头不查，省一次读贴图。 */
  float bakeFar(vec3 n) { vec2 q = (vWp.xz - uBakeAt.xy) * uBakeAt.zw; vec2 m = min(q, 1.0 - q) / uBakeAt.zw; float open = bakeOpen(n); if (min(m.x, m.y) < 9.0) open = min(open, eaveOpen(vWp, n)); return open; }
`;
/** 换掉 walk-skin.ts 里那段均匀的天光。零件自己的缝隙只压散光，不压太阳。 */
export const BAKE_AMBIENT = `
  bakeLook(); float bakeSelf = 1.0; float bakeSeen = 1.0;
  #if defined( USE_COLOR_ALPHA )
    bakeSelf = .4 + .6 * vColor.a;
  #endif
  #if defined( RE_IndirectDiffuse )
    { vec3 wn = inverseTransformDirection(geometryNormal, viewMatrix); bakeSeen = bakeFar(wn); iblIrradiance += PI * bakeSelf * (skyLight(wn) * bakeSeen + bakeW); }
  #endif
  #if defined( RE_IndirectSpecular )
    { vec3 wr = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); radiance += bakeSelf * (skyLight(wr) * bakeSeen + bakeW); }
  #endif`;

type Head = { grid: [x: number, y: number, z: number]; low: [number, number, number]; step: [number, number, number]; floor: { w: number; h: number; x: number; z: number; step: number; low: number; high: number }; at: Record<'sky' | 'warm' | 'floor', number>; /** 零件库 → 零件 → 从哪开始、几个点。 */ parts?: Record<string, Record<string, [at: number, n: number]>> };
export type Light = { head: Head; sky: Uint8Array<ArrayBuffer>; warm: Uint8Array<ArrayBuffer>; floor: Uint8Array<ArrayBuffer>; parts: Uint8Array };
/** 各时辰反光有多强：和 walk-sky.ts 的太阳对得上。lamp 是灯笼点没点。 */
const PICK: Record<Hour, { pick: [number, number, number]; lamp: number }> = { dawn: { pick: [1, 0, 0], lamp: 0 }, day: { pick: [0, 1, 0], lamp: 0 }, dusk: { pick: [0, 0, 1], lamp: .55 }, night: { pick: [0, .4, 0], lamp: 1 } };

const wanted = () => typeof location === 'undefined' || new URLSearchParams(location.search).get('light') !== 'old';
/** 按行、按格存的是和前一个的差，压得小；读进来累加回去。 */
const undo = (raw: Uint8Array, wide: number, many: number) => { const out = new Uint8Array(raw.length); for (let at = 0; at < raw.length; at += wide * many) for (let k = 0; k < many; k += 1) { let last = 0; for (let i = 0; i < wide; i += 1) { last = (last + raw[at + k * wide + i]) & 255; out[at + i * many + k] = last; } } return out; };
const shelf = new Map<string, Promise<Light | null>>();
/** 没算过光的城、没下载成的、地址里说不要的，都返回 null，照老样子画。 */
export function loadLight(name: string): Promise<Light | null> {
  if (!wanted()) return Promise.resolve(null);
  if (!shelf.has(name)) shelf.set(name, (async () => {
    const raw = await unpack(await inTurn(0, async () => { const answer = await fetch(walkFile(`light/${name}.bin`)); if (!answer.ok) throw new Error(String(answer.status)); return answer.arrayBuffer(); })); const long = new DataView(raw).getUint32(0, true); const head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, long))) as Head; const base = 4 + long; const [x, y, z] = head.grid; const cells = x * y * z;
    const cut = (at: number, n: number) => new Uint8Array(raw, base + at, n); const { w, h } = head.floor; const flat = undo(cut(head.at.floor, w * h * 3), w, 3); const floor = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i += 1) { floor[i * 4] = flat[i * 3]; floor[i * 4 + 1] = flat[i * 3 + 1]; floor[i * 4 + 2] = flat[i * 3 + 2]; floor[i * 4 + 3] = 255; }
    return { head, sky: undo(cut(head.at.sky, cells * 4), x, 4), warm: undo(cut(head.at.warm, cells * 4), x, 4), floor, parts: new Uint8Array(raw, base) };
  })().catch(() => { shelf.delete(name); return null; }));
  return shelf.get(name)!;
}
let live: Array<{ dispose: () => void }> = [];
/** 换上这一份；传 null 就关掉。要在搭城以前叫。 */
export function useLight(light: Light | null) {
  live.forEach((one) => one.dispose()); live = []; BAKE.on = Boolean(light); if (!light) return; const { head } = light; const [x, y, z] = head.grid;
  const both = new Uint8Array(light.sky.length + light.warm.length); both.set(light.sky); both.set(light.warm, light.sky.length); const air = new THREE.Data3DTexture(both, x, z, y * 2); air.minFilter = air.magFilter = THREE.LinearFilter; air.needsUpdate = true; live.push(air); BAKED.uBakeAir.value = air; BAKED.uBakeTall.value = y;
  const { w, h, x: fx, z: fz, step, low, high } = head.floor; const flat = new THREE.DataTexture(light.floor.slice(), w, h); flat.minFilter = flat.magFilter = THREE.LinearFilter; flat.needsUpdate = true; live.push(flat); BAKED.uBakeFloor.value = flat;
  BAKED.uBakeStep.value.set(1 / (x * head.step[0]), 1 / (y * head.step[1]), 1 / (z * head.step[2])); BAKED.uBakeLow.value.set(head.low[0] - head.step[0] / 2, head.low[1] - head.step[1] / 2, head.low[2] - head.step[2] / 2); BAKED.uBakeAt.value.set(fx - step / 2, fz - step / 2, 1 / (w * step), 1 / (h * step)); BAKED.uBakeHigh.value.set(low, high - low);
}
/** 算光的时候还没有的几盏灯：桥上摊棚、船篷口、码头竹竿上的灯笼。进城时直接加进灯笼那一份里，画的时候一点不多花。
 *  不管挡不挡得住，所以照得近；floor 是这盏灯照不到多低以下（桥面底下）。要在 useLight 之后叫，一回只叫一次。 */
export type Glim = readonly [x: number, y: number, z: number, /** 多亮，平常是 1。 */ power?: number, floor?: number];
export function addGlims(list: readonly Glim[]) {
  const [air, flat] = [BAKED.uBakeAir.value, BAKED.uBakeFloor.value as THREE.DataTexture | null]; if (!BAKE.on || !air || !flat || air.userData.glims) return; air.userData.glims = true; const REACH = 9;
  const { width: nx, height: nz, depth } = air.image; const ny = depth / 2; const data = air.image.data as unknown as Uint8Array; const low = BAKED.uBakeLow.value; const per = BAKED.uBakeStep.value; const [sx, sy, sz] = [1 / (nx * per.x), 1 / (ny * per.y), 1 / (nz * per.z)];
  const glow = (r2: number, power: number, face: number) => { const near = Math.max(0, 1 - r2 / (REACH * REACH)); return (power * near * near * face) / (r2 * .55 + .25); };
  const add = (to: Uint8Array, at: number, more: number) => { const old = to[at] / 255; to[at] = Math.round(255 * Math.sqrt(Math.min(1, old * old + more))); };
  const { width: w, height: h } = flat.image; const floor = flat.image.data as unknown as Uint8Array; const box = BAKED.uBakeAt.value; const [fx, fz] = [1 / (w * box.z), 1 / (h * box.w)]; const [base, tall] = [BAKED.uBakeHigh.value.x, BAKED.uBakeHigh.value.y];
  const span = (at: number, from: number, step: number, n: number): [number, number] => [Math.max(0, Math.floor((at - REACH - from) / step)), Math.min(n - 1, Math.ceil((at + REACH - from) / step))];
  for (const [x, y, z, power = 1, under = -1e9] of list) {
    const [x0, x1] = span(x, low.x, sx, nx); const [y0, y1] = span(y, low.y, sy, ny); const [z0, z1] = span(z, low.z, sz, nz);
    for (let j = y0; j <= y1; j += 1) { const cy = low.y + (j + .5) * sy; if (cy < under) continue; for (let k = z0; k <= z1; k += 1) for (let i = x0; i <= x1; i += 1) { const r2 = (low.x + (i + .5) * sx - x) ** 2 + (cy - y) ** 2 + (low.z + (k + .5) * sz - z) ** 2; if (r2 < REACH * REACH) add(data, (((j + ny) * nz + k) * nx + i) * 4 + 3, glow(r2, power, .7)); } }
    const [a0, a1] = span(x, box.x, fx, w); const [b0, b1] = span(z, box.y, fz, h);
    for (let k = b0; k <= b1; k += 1) for (let i = a0; i <= a1; i += 1) { const at = (k * w + i) * 4; const gy = base + (floor[at + 1] / 255) * tall; const d = y - gy; if (gy < under || d < 0) continue; const r2 = (box.x + (i + .5) * fx - x) ** 2 + d * d + (box.y + (k + .5) * fz - z) ** 2; if (r2 < REACH * REACH) add(floor, at + 2, glow(r2, power, .25 + (.75 * d) / Math.sqrt(r2 + .02))); }
  }
  air.needsUpdate = true; flat.needsUpdate = true;
}
/** 把零件自己的缝隙写进顶点颜色的第四个数。同一份零件只写一次；零件库本来就只下载一次。 */
export async function shadeParts(light: Light | null) {
  await Promise.all(Object.entries(light?.head.parts ?? {}).map(async ([name, spots]) => { const kit = await loadKit(name); for (const [part, [at, n]] of Object.entries(spots)) { const color = kit?.parts[part]?.attributes.color; if (!color || color.itemSize !== 4 || color.count !== n) continue; const to = color.array as Uint8Array; for (let i = 0; i < n; i += 1) to[i * 4 + 3] = light!.parts[at + i]; color.needsUpdate = true; } }));
}
/** 换天色时叫。sun 是太阳的颜色乘亮度。 */
export function lightHour(hour: Hour, sun: THREE.Color) { BAKED.uBakeLeast.value = { day: .24, dawn: .45, dusk: .65, night: .9 }[hour]; /* 天越暗，铺子深处、桥洞底下越要留一点，不然全黑 */ const { pick, lamp } = PICK[hour]; BAKED.uBakePick.value.set(...pick); BAKED.uBakeSun.value.copy(sun).multiply(new THREE.Color().setRGB(1, .90, .78)); BAKED.uBakeLamp.value.setRGB(1, .58, .26).multiplyScalar(lamp * 2.6); }
/** 算过光的范围里，灯笼的光已经算好，真的灯就熄掉（一盏真灯每个像素都要算一遍）；走出去再点上。 */
export const dimBulbs = (group: THREE.Object3D | undefined, x: number, z: number, light: Light | null) => { if (!light || !group) return; const off = inLight(x, z, light); for (const one of group.children) if ((one as THREE.PointLight).isPointLight) one.visible = !off; };
const inLight = (x: number, z: number, light: Light) => { const { x: fx, z: fz, w, h, step } = light.head.floor; return x > fx + 12 && z > fz + 6 && x < fx + w * step - 6 && z < fz + h * step - 6; };
