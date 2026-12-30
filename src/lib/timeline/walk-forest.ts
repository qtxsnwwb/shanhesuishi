/** 一座城里所有的树：十几米内画细的，四十来米内画省面的，再远是贴片——进城时把这棵树从十二个方向现拍一套，按你从哪边看换哪张。
 *  三种交接处用疏密花样慢慢换过去，走近走远都看不出跳。远处的贴片全城一次画完，不分块。
 *  树的零件由 scripts/walk/tree_shapes.py 长出来，叶片由 scripts/walk/blender/tree_leaves.py 拍。 */
import * as THREE from 'three';
import { SUN_ASK } from './walk-sunmap';
import { barkPaint, coat, DULL, EDGE, feather, leafNow, leafPaint, lightSwaps, restLeaf, shadeOf, SIEVE, SUMMER, TINT, WIND, AIR, type Leaf } from './walk-leaf';
import type { Era } from './walk-parts';
import { front, makeWedge, send, share } from './walk-trim';
import { REHEARSAL } from './walk-warm';

type One = { name: string; matrix: THREE.Matrix4; x: number; y: number; z: number; size: number; tall: number; turn: number };
/** 种下的树。每搭一座城清一次。 */
const wood: { list: One[]; era: Era } = { list: [], era: 'tang' };
export const clearWood = (era: Era) => { wood.list = []; wood.era = era; };

const luckAt = (x: number, z: number, k = 1) => Math.abs(Math.sin(x * 12.9898 * k + z * 78.233) * 43758.5453) % 1;
export const TREE = /^(broad|willow|pine|cypress|ginkgo|mulberry|bamboo|bush|orchard|wutong)/;
/** 各处叫的名字 → 真种哪一种。街上、坊里的阔叶树是槐和榆，两百来米一片换一种，一条街上不混；松和柏掺着种，明清的宫观坛庙多半是柏。
 *  银杏只给宋以后的城种，而且只在寺观里：一般说法是它原产南方，北宋时才移到开封。据说欧阳修、梅尧臣唱和鸭脚子（银杏）的诗讲过这事，没查到原文核对，别当史料引。 */
export const kindOf = (name: string, x: number, z: number, luck: number, era: Era = wood.era) => {
  if (name.startsWith('broad')) return luckAt(Math.floor(x / 210) + .37, Math.floor(z / 210) + .71) < .62 ? 'huai' : 'yu';
  if (name.startsWith('willow')) return 'liu'; if (name.startsWith('cypress')) return 'bai'; if (name.startsWith('pine')) return luck < ({ ming: .8, song: .4, tang: .4, jin: .45, han: .5 }[era]) ? 'bai' : 'song';
  if (name.startsWith('ginkgo')) return era === 'song' || era === 'ming' ? 'xing' : 'huai'; if (name.startsWith('mulberry')) return 'sang'; if (name.startsWith('bamboo')) return 'zhu'; if (name.startsWith('wutong')) return 'wu'; if (name.startsWith('orchard')) return 'guo'; return 'guan';
};
/** 种一棵。water 是它朝哪个方向临水（弧度）：水边的柳树要歪过去，条子垂到水面。 */
export function plant(name: string, matrix: THREE.Matrix4, water?: number): boolean {
  const leaf = leafNow(); if (!leaf) return false; const e = matrix.elements; const [x, y, z] = [e[12], e[13], e[14]]; const luck = luckAt(x, z, 1.7); let kind = kindOf(name, x, z, luck); let size = Math.hypot(e[0], e[2]); let tall = e[5];
  if (name.startsWith('broad') && size > .5 && size < .76 && luck < .42) { kind = 'guo'; size *= 1.5; tall *= 1.5; } // 院子里的小树，有的是果树
  const n = 1 + Math.floor(luckAt(z, x, 2.3) * (kind === 'liu' || kind === 'wu' ? 2 : 3)); const one: One = { name: `${kind}${n}`, matrix, x, y, z, size, tall, turn: Math.atan2(e[8], e[0]) }; if (kind === 'guo') face(one, one.turn); if (kind === 'liu' && water !== undefined) lean(one, water); wood.list.push(one); return true;
}
/** 种下的树各占多大一团枝叶：半宽、最低、最高。柳条垂得低，灌木贴着地。 */
export type Crown = { x: number; z: number; wide: number; low: number; high: number };
const BARE: Record<string, number> = { liu: .14, guan: 0, zhu: .05, guo: .25 };
export const crownsNow = (): Crown[] => { const leaf = leafNow(); return leaf ? wood.list.map(({ name, x, y, z, size, tall }) => { const own = leaf.size[name]; const high = own.high * tall; return { x, z, wide: own.wide * size, low: y + high * (BARE[name.replace(/\d+$/, '')] ?? .32), high: y + high }; }) : []; };
/** 每棵树的根：种在哪、树干最底下到多低（检查用）。 */
export const rootsNow = () => { const leaf = leafNow(); return leaf ? wood.list.map(({ name, x, y, z, size, tall }) => { const low = Math.max(...['', '~mid'].map((far) => { const shape = leaf.kit.parts[`${name}${far}|bark`]; if (!shape) return -9; if (!shape.boundingBox) shape.computeBoundingBox(); return shape.boundingBox!.min.y; })); return { name, x, z, size, low: y + low * tall }; }) : []; };
const face = (one: One, turn: number) => { one.turn = turn; one.matrix = new THREE.Matrix4().compose(new THREE.Vector3(one.x, one.y, one.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(one.size, one.tall, one.size)); };
const lean = (one: One, water: number) => { one.name = 'liu3'; face(one, -water); };

// ---------- 远处的贴片 ----------
const RING = 8; const TOP = 4; const HIGH = .96; /* 俯拍的那几张从多高的角度拍，弧度 */
const COLS = RING + TOP;
/** 从十二个方向拍：平看八张，俯看四张。一棵一行。颜色开了方存，暗处才不断层。 */
function shoot(renderer: THREE.WebGLRenderer, leaf: Leaf, names: string[], sheet: THREE.WebGLRenderTarget, [w, h]: [number, number]) {
  const strip = new THREE.WebGLRenderTarget(w * COLS, h, { samples: 4, minFilter: THREE.LinearFilter }); const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 80); const scene = new THREE.Scene();
  const bare = (vertex: string, pixel: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ uniforms, side: THREE.DoubleSide, vertexShader: `attribute vec4 color; varying vec4 vC; varying vec2 vU; varying float vN; void main() { vC = color; vU = uv; vN = normal.y; ${vertex} gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: `varying vec4 vC; varying vec2 vU; varying float vN; ${pixel}` });
  const spray = bare('', `uniform sampler2D uMap; ${DULL} void main() { vec4 c = texture2D(uMap, vU); if (c.a < .36) discard; c.rgb = dull(c.rgb) * spring(vU); c.rgb *= (.80 + .34 * fract(vC.b * 7.7)) * mix(vec3(1.0), vec3(1.10, 1.02, .78), step(.86, vC.b) * .8); if (!gl_FrontFacing) c.rgb = mix(c.rgb, vec3(dot(c.rgb, vec3(.33))) * vec3(1.0, 1.12, .92), .22); /* 朝上的亮些、朝下的暗些，远看一团团的才分得出来 */ gl_FragColor = vec4(sqrt(c.rgb * (.45 + .55 * vC.r) * (.56 + .62 * smoothstep(-.6, .9, vN))), 1.0); }`, { uMap: { value: leaf.map }, uSummer: SUMMER });
  const bough = bare('', 'uniform sampler2D uA, uB; void main() { vec3 c = (vC.a > .5 && vC.a < .9 ? vec3(.30) : vC.a > .5 ? texture2D(uA, vU).rgb : texture2D(uB, vU).rgb) * vC.rgb; gl_FragColor = vec4(sqrt(c), 1.0); }', { uA: { value: leaf.bark[0] }, uB: { value: leaf.bark[1] } });
  const flat = new THREE.PlaneGeometry(2, 2); const copy = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { uFrom: { value: strip.texture } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 vU; uniform sampler2D uFrom; void main() { gl_FragColor = texture2D(uFrom, vU); }' }); const board = new THREE.Scene(); board.add(new THREE.Mesh(flat, copy));
  const [target, auto, colour, alpha] = [renderer.getRenderTarget(), renderer.autoClear, renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha()]; renderer.autoClear = false; renderer.setClearColor(0x000000, 0);
  names.forEach((name, row) => {
    const { high, low, wide } = leaf.size[name]; const parts = leaf.kit.parts; const pair = [new THREE.Mesh(parts[`${name}|bark`], bough), new THREE.Mesh(parts[`${name}|leaf`], spray)]; pair.forEach((mesh) => { mesh.frustumCulled = false; scene.add(mesh); }); renderer.setRenderTarget(strip); strip.viewport.set(0, 0, w * COLS, h); renderer.setRenderTarget(strip); renderer.clear();
    for (let k = 0; k < COLS; k += 1) {
      const top = k >= RING; const a = top ? ((k - RING) / TOP) * Math.PI * 2 : (k / RING) * Math.PI * 2; const lift = top ? HIGH : 0; const mid = (high + low) / 2; const half = top ? tipHalf(high - low, wide) : (high - low) / 2; Object.assign(eye, { left: -wide, right: wide, top: half, bottom: -half }); eye.updateProjectionMatrix();
      eye.position.set(Math.sin(a) * Math.cos(lift) * 40, mid + Math.sin(lift) * 40, Math.cos(a) * Math.cos(lift) * 40); eye.lookAt(0, mid, 0); strip.viewport.set(w * k + 2, 2, w - 4, h - 4); renderer.setRenderTarget(strip); renderer.render(scene, eye);
    }
    pair.forEach((mesh) => scene.remove(mesh)); sheet.texture.generateMipmaps = row === names.length - 1; /* 缩小的几级最后一起做 */ sheet.viewport.set(0, row * h, w * COLS, h); renderer.setRenderTarget(sheet); renderer.render(board, eye);
  });
  strip.dispose(); spray.dispose(); bough.dispose(); flat.dispose(); copy.dispose(); renderer.setRenderTarget(target); renderer.autoClear = auto; renderer.setClearColor(colour, alpha);
}
/** 俯拍时画面半高。 */
const tipHalf = (high: number, wide: number) => (high * Math.cos(HIGH) + 2 * wide * Math.sin(HIGH)) / 2;

const CARD = `attribute vec4 spot, form, body; uniform vec2 uGate, uEye; varying vec4 vCell; varying vec3 vSee, vSide, vLift; varying vec3 vSpread; varying vec3 vHue; ${WIND} ${TINT}
  void stand(vec3 to, out vec3 at) { float size = spot.w, tall = form.y, wide = body.x * size, low = body.y * tall, high = body.z * tall; vec3 mid = spot.xyz + vec3(0.0, (low + high) * .5, 0.0); float flat1 = max(length(to.xz), .001); float steep = atan(to.y, flat1); float up = smoothstep(.42, .60, steep);
    vec3 side = vec3(to.z, 0.0, -to.x) / flat1; float turn = (atan(to.x, to.z) - form.x) / 6.2831853; vec2 k = position.xy; vec3 way = to / length(to); bool above = k.x > 5.0; k.x -= above ? 10.0 : 0.0;
    float n = above ? ${TOP}.0 : ${RING}.0; float t = fract(turn) * n; float i = floor(t); vCell = vec4(i, mod(i + 1.0, n), t - i, above ? 1.0 : 0.0); vSpread = vec3(k * .5 + .5, above ? up : 1.0 - up);
    vec3 lift = above ? cross(way, side) : vec3(0.0, 1.0, 0.0); float half1 = above ? ((high - low) * ${Math.cos(HIGH).toFixed(4)} + 2.0 * wide * ${Math.sin(HIGH).toFixed(4)}) * .5 : (high - low) * .5; at = mid + side * k.x * wide + lift * k.y * half1; vSide = side; vLift = lift; vSee = above ? way : vec3(to.x, 0.0, to.z) / flat1; if (vSpread.z <= 0.0) at = mid; }`;
/** 贴片：全城的树并成一次画。 */
function farPaint(sharp: boolean, sheet: { value: THREE.Texture | null }, rows: { value: number }, band: { value: THREE.Vector4 }, gate: { value: THREE.Vector2 }, eye: { value: THREE.Vector2 }) {
  /* 一撮撮枝叶：几点随机数中间匀着过渡，边是弯的，不露方块 */ const TUFT = 'float tuft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 r = fract(sin(vec4(dot(i, vec2(12.9898, 78.233)), dot(i + vec2(1.0, 0.0), vec2(12.9898, 78.233)), dot(i + vec2(0.0, 1.0), vec2(12.9898, 78.233)), dot(i + 1.0, vec2(12.9898, 78.233)))) * 43758.5453); return smoothstep(.12, .88, mix(mix(r.x, r.y, f.x), mix(r.z, r.w, f.x), f.y)); }';
  const LOOK = `vec4 peek(vec2 uv) { float row = vRow; vec2 cell = vec2(1.0 / ${COLS}.0, 1.0 / uRows); float from = vCell.w > .5 ? ${RING}.0 : 0.0; vec2 q = clamp(uv, .012, .988); vec4 a = texture2D(uSheet, vec2(from + vCell.x + q.x, row + q.y) * cell), b = texture2D(uSheet, vec2(from + vCell.y + q.x, row + q.y) * cell); return mix(a, b, smoothstep(.25, .75, vCell.z)); }`;
  const uniforms = { uSheet: sheet, uRows: rows, uBand: band, uGate: gate, uEye: eye };
  const material = coat(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: .4 }), 'treecard', {
    uniforms, head: `${CARD} uniform vec4 uBand; varying float vShow; varying float vRow;`, pixel: `varying vec4 vCell; varying vec3 vSee, vSide, vLift, vSpread, vHue; varying float vShow, vRow; uniform sampler2D uSheet; uniform float uRows; ${SIEVE} ${TUFT} ${LOOK}`,
    vertex: [['#include <begin_vertex>', `vec3 transformed; { vec3 to = cameraPosition - spot.xyz - vec3(0.0, (body.y + body.z) * .5 * form.y, 0.0); float far = distance(spot.xz, cameraPosition.xz); vShow = smoothstep(uBand.x, uBand.y, far); vRow = body.w; vHue = treeTint(spot.xz); if (vShow <= 0.0 || far > uBand.w) { transformed = spot.xyz; vCell = vec4(0.0); vSpread = vec3(0.0); vSide = vLift = vSee = vec3(0.0); } else { stand(to, transformed); float y = max(0.0, transformed.y - spot.y); transformed += windAt(transformed, spot.xz, y, .12 + .03 * y, form.z); } }`]],
    paint: [
      ['#include <map_fragment>', `{ ${sharp ? '' : 'if (false)'} /* 刚换成贴片时，一小撮一小撮地长出来，不用网点。手机上不这么换：贴片离得近，一撮就是一个大方块，改成枝叶由细到粗地长（见下） */ if (vShow < 1.0 && tuft(vSpread.xy * vec2(34.0, 40.0) + floor(vHue.xy * 70.0)) > vShow) discard; float g = sieve(); if (vCell.w > .5 ? g < 1.0 - vSpread.z : g > vSpread.z) discard; } vec4 seen = peek(vSpread.xy); vec3 rgb = seen.rgb / max(seen.a, .02); diffuseColor = vec4(rgb * rgb * vHue, seen.a);`], ['#include <color_fragment>', ''], ...(sharp ? [EDGE('.75')] : [/* 没有多点采样，硬切一刀边上全是方格：按疏密花样切，看着是化开的 */ ['#include <alphatest_fragment>', 'if (diffuseColor.a < mix(.92, .20 + .42 * sieve(), vShow)) discard; diffuseColor.a = 1.0;'] as [string, string]]),
      ['#include <normal_fragment_begin>', 'vec2 q = vSpread.xy * 2.0 - 1.0; float deep = .84; float blend = 0.0; vec3 nw = normalize(vSide * q.x * .95 + vLift * (q.y * .85 + .10) + vSee * sqrt(max(.05, 1.0 - dot(q, q) * .8)) * .85 + vec3(0.0, .22, 0.0));'], ['#include <normal_fragment_maps>', ''], ...lightSwaps('1.0'),
    ],
  });
  if (sharp) feather(material); const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); shade.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uSun: AIR.uSun, uTime: AIR.uTime }); shader.vertexShader = `uniform float uTime; uniform vec3 uSun; varying float vRow;\n${CARD}\n${shader.vertexShader}`.replace('#include <begin_vertex>', 'vec3 transformed; { float far = distance(spot.xz, uEye); vRow = body.w; vHue = vec3(1.0); if (far < uGate.y) { transformed = spot.xyz; vCell = vec4(0.0); vSpread = vec3(0.0); } else stand(uSun * 400.0, transformed); }');
    shader.fragmentShader = `varying vec4 vCell; varying vec3 vSpread; varying float vRow; uniform sampler2D uSheet; uniform float uRows; ${LOOK}\n${shader.fragmentShader}`.replace('#include <map_fragment>', 'if (vSpread.z < .5 || peek(vSpread.xy).a < .4) discard;');
  }; shade.customProgramCacheKey = () => 'treecard-shade'; return { material, shade };
}

// ---------- 林子 ----------
const CELL = 16;
export function makeForest(small: boolean) {
  const leaf = leafNow()!; const all = wood.list; /* 下一座城另起一份，这座城的不受影响 */ const group = new THREE.Group(); group.name = '林子'; const [NEAR, MID] = small ? [-20, 24] : [15, 44]; const reach = { value: MID }; const eye = { value: new THREE.Vector2(1e6, 1e6) };
  const [nearBand, midBand, farBand] = [new THREE.Vector4(-2, -1, NEAR - 2, NEAR + 2), new THREE.Vector4(NEAR - 2, NEAR + 2, MID - 5, MID + 3), new THREE.Vector4(MID - 5, MID + 3, 0, 1e5)].map((value) => ({ value })); const [nearGate, midGate] = [new THREE.Vector2(-1, NEAR), new THREE.Vector2(NEAR, MID)].map((value) => ({ value }));
  const sharp = !small; const paints = { fine: { leaf: leafPaint(leaf, nearBand, reach, sharp), bark: barkPaint(leaf, nearBand, reach) }, mid: { leaf: leafPaint(leaf, midBand, reach, sharp), bark: barkPaint(leaf, midBand, reach) } }; const shades = { fine: { leaf: shadeOf(leaf, nearGate, eye), bark: shadeOf(null, nearGate, eye) }, mid: { leaf: shadeOf(leaf, midGate, eye), bark: shadeOf(null, midGate, eye) } };
  // 贴片
  const quad = new THREE.InstancedBufferGeometry(); /* 平看的一张、俯看的一张：俯看那张横坐标多加十，好认 */ quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, 9, -1, 0, 11, -1, 0, 11, 1, 0, 9, 1, 0], 3)); quad.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 24 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3)); quad.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(16).fill(0), 2)); quad.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const pixels: [number, number] = small ? [200, 240] /* 手机上贴片离得近，拍细些；树种多的城按 4096 的上限压矮 */ : [160, 192]; const sheet = { value: null as THREE.Texture | null }; const rows = { value: 1 }; const cardPaint = farPaint(sharp, sheet, rows, farBand, midGate, eye); const cards = new THREE.Mesh(quad, cardPaint.material); cards.customDepthMaterial = cardPaint.shade; cards.frustumCulled = false; cards.castShadow = cards.receiveShadow = true; group.add(cards);
  let plate: THREE.WebGLRenderTarget | null = null; let kinds: string[] = []; let known = -1; let stale = false; const cells = new Map<string, One[]>();
  /** 树多了（又开了一座院子）就重排一遍。 */
  const settle = () => {
    known = all.length; cells.clear(); all.forEach((one) => { const key = `${Math.floor(one.x / CELL)},${Math.floor(one.z / CELL)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key)!.push(one); });
    const now = [...new Set(all.map(({ name }) => name))].sort(); if (now.join() !== kinds.join()) { kinds = now; stale = true; } rows.value = Math.max(1, kinds.length); const row = new Map(kinds.map((name, i) => [name, i])); const list = all.filter(({ name }) => !name.startsWith('guan'));
    const [spot, form, body] = [0, 1, 2].map(() => new Float32Array(list.length * 4)); list.forEach((one, i) => { const { high, low, wide } = leaf.size[one.name]; spot.set([one.x, one.y, one.z, one.size], i * 4); form.set([one.turn, one.tall, luckAt(one.x, one.z, 3.1), 0], i * 4); body.set([wide, low, high, row.get(one.name)!], i * 4); });
    ([['spot', spot], ['form', form], ['body', body]] as const).forEach(([name, value]) => quad.setAttribute(name, new THREE.InstancedBufferAttribute(value, 4))); quad.instanceCount = list.length; cards.visible = list.length > 0;
  };
  cards.onBeforeRender = (renderer) => {
    if (!stale) return; stale = REHEARSAL.on; plate?.dispose(); const w = pixels[0], h = Math.min(pixels[1], Math.floor(4096 / Math.max(1, kinds.length))); plate = new THREE.WebGLRenderTarget(w * COLS, h * Math.max(1, kinds.length), { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); plate.texture.anisotropy = 2; sheet.value = null; shoot(renderer, leaf, kinds, plate, [w, h]); sheet.value = plate.texture; SUN_ASK.far = SUN_ASK.near = true; // 头一回影子里还没有贴片，下一帧补画
  };
  // 近处的
  type Row = { mesh: THREE.InstancedMesh; room: number; /** 现在按什么先后排着。 */ order: One[] }; const wedge = makeWedge(); const meshes = new Map<string, Row>();
  const lay = (key: string, name: string, level: 'fine' | 'mid', paint: 'leaf' | 'bark', list: One[]) => {
    let row = meshes.get(key); if (!row && !list.length) return; if (!row || row.room < list.length) { if (row) { group.remove(row.mesh); row.mesh.dispose(); } const room = Math.max(8, Math.ceil(list.length * 1.5)); const mesh = new THREE.InstancedMesh(leaf.kit.parts[`${name}${level === 'mid' ? '~mid' : ''}|${paint}`], paints[level][paint], room); mesh.customDepthMaterial = shades[level][paint]; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.renderOrder = paint === 'leaf' ? 1 : 0; group.add(mesh); row = { mesh, room, order: [] }; meshes.set(key, row); }
    row.mesh.visible = list.length > 0; order(row, list);
  };
  /** 镜头里的排前头，正图只画那一截（walk-trim.ts）。先后没变就不用再送。 */
  const order = (row: Row, list: One[]) => { const [next, shown] = front(list, (one) => wedge.sees(one.x, one.z, leaf.size[one.name].wide * one.size)); share(row.mesh, shown, next.length); if (next.length === row.order.length && next.every((one, i) => one === row.order[i])) return; row.order = next; next.forEach((one, i) => row.mesh.setMatrixAt(i, one.matrix)); send(row.mesh.instanceMatrix, next.length); };
  let last = { x: 1e9, z: 1e9 }; let used = new Set<string>();
  settle();
  return {
    group,
    /** 水在哪里：岸边的柳树朝水面歪过去。搭完城叫一次。 */
    shore: (wet: (x: number, z: number) => boolean) => all.forEach((one) => { if (one.name !== 'liu1' && one.name !== 'liu2') return; for (const far of [3, 5.5]) { let [a, b] = [0, 0]; for (let q = 0; q < 12; q += 1) { const [c, s] = [Math.cos(q * .5236), Math.sin(q * .5236)]; if (wet(one.x + c * far, one.z + s * far)) { a += c; b += s; } } if (Math.hypot(a, b) > .5) { lean(one, Math.atan2(b, a) + (luckAt(one.x, one.z, 4.1) - .5) * .9); known = -1; return; } } }),
    /** 每帧叫一次；far 是飞在天上，只画贴片。返回要不要马上重画影子。 */
    update: (x: number, z: number, far: boolean) => {
      if (known !== all.length) { settle(); last.x = 1e9; } if (far) { if (last.x !== 1e8) { last = { x: 1e8, z: 1e8 }; eye.value.set(1e6, 1e6); farBand.value.set(-2, -1, 0, 1e5); meshes.forEach(({ mesh }) => { mesh.visible = false; }); used = new Set(); return true; } return false; }
      const step = Math.hypot(x - last.x, z - last.z); if (step < 2) return false; last = { x, z }; eye.value.set(x, z); farBand.value.set(MID - 5, MID + 3, 0, 1e5);
      const wide = MID + 12; const [i, k, n] = [Math.floor(x / CELL), Math.floor(z / CELL), Math.ceil(wide / CELL)]; const found: Array<[number, One]> = []; for (let a = -n; a <= n; a += 1) for (let b = -n; b <= n; b += 1) for (const one of cells.get(`${i + a},${k + b}`) ?? []) { const gap = Math.hypot(one.x - x, one.z - z); if (gap < wide) found.push([gap, one]); } found.sort((p, q) => p[0] - q[0]);
      const lists = new Map<string, One[]>(); const put = (key: string, one: One) => { if (!lists.has(key)) lists.set(key, []); lists.get(key)!.push(one); }; found.forEach(([gap, one]) => { if (gap < NEAR + 10) put(`${one.name}|fine`, one); if (gap > NEAR - 11) put(`${one.name}|mid`, one); });
      new Set([...used, ...lists.keys()]).forEach((key) => { const [name, level] = key.split('|') as [string, 'fine' | 'mid']; (['bark', 'leaf'] as const).forEach((paint) => lay(`${key}|${paint}`, name, level, paint, lists.get(key) ?? [])); }); used = new Set([...lists.keys()]); return step > 12;
    },
    /** 镜头定了以后、画之前叫：转了头就把身后的挪到后头去。 */
    trim: (camera: THREE.Camera) => { if (wedge.turn(camera)) meshes.forEach((row) => { if (row.mesh.visible) order(row, row.order); }); },
    dispose: () => { meshes.forEach(({ mesh }) => mesh.dispose()); Object.values(leaf.kit.parts).forEach((shape) => shape.dispose()); restLeaf(); quad.dispose(); plate?.dispose(); [paints.fine, paints.mid, shades.fine, shades.mid].forEach((set) => { set.leaf.dispose(); set.bark.dispose(); }); cardPaint.material.dispose(); cardPaint.shade.dispose(); group.removeFromParent(); },
  };
}
export type Forest = ReturnType<typeof makeForest>;
