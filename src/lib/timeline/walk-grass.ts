/** 跟着人走的草：格子固定在地上，人往前走，身后的就挪到前头去。身边十来米密密一层，往外换成大丛的、稀一些，四十米外渐渐没有。
 *  哪里长看那张从上往下的图（walk-land.ts）：踩秃的地、屋里、水里不长，墙根、水边长得高，岸边另有芦苇。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AIR, coat, DULL, feather, leafNow, lightSwaps, SUMMER, WIND, type Leaf } from './walk-leaf';

const luck = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
type Sort = { name: string; count: number; /** 铺多大一片，米。 */ room: number; /** 几米内先不长（里圈已经有了）。 */ from: number; cell: string; kinds: number; planes: number; size: number; grow: string; tall: string; /** 往一边歪多少：高一米处偏出去几米，越高越弯。 */ lean?: number };

/** 一丛矮草：三张窄片围着当中站，朝向各差六十度，face 记着各自朝哪边；镜头高时顺着视线往后倒（见 patch），低头看也是草，不是一道道绿杠。每张把整幅贴图收窄来用（截一段的话，边上是一道齐齐的切口），总面积不比交叉的大。 */
function tuft(leaf: Leaf, cell: string) {
  const [x0, y0, x1, y1, w, h] = leaf.cells[cell]; return mergeGeometries([0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI + .3; const [c, s] = [Math.cos(a), Math.sin(a)]; const [wide, out, up] = [[.66, .10, 1], [.60, .13, .9], [.63, .07, .82]][i]; const [l, m] = i === 1 ? [x1, x0] : [x0, x1]; const g = new THREE.BufferGeometry();
    const at = (u: number, v: number) => { const [along, off] = [(u - .5) * wide * w * (1 + v * .25), (i - 1) * out * w + v * v * h * .10 * (i - 1)]; return [c * along - s * off, v * h * up, s * along + c * off]; };
    g.setAttribute('position', new THREE.Float32BufferAttribute([...at(0, 0), ...at(1, 0), ...at(1, 1), ...at(0, 1)], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([l, y0, m, y0, m, y1, l, y1], 2)); g.setAttribute('face', new THREE.Float32BufferAttribute([-s, c, -s, c, -s, c, -s, c], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g;
  }))!;
}
/** 一丛：两三张贴片交叉立着，顶上往外撇一点。 */
function clump(leaf: Leaf, cell: string, planes: number) {
  const [x0, y0, x1, y1, w, h] = leaf.cells[cell]; return mergeGeometries(Array.from({ length: planes }, (_, i) => {
    const a = (i / planes) * Math.PI + .3; const [c, s] = [Math.cos(a), Math.sin(a)]; const off = (i - (planes - 1) / 2) * w * .16; const g = new THREE.BufferGeometry(); const at = (u: number, v: number) => [c * u * w - s * (off + v * v * .10 * w), v * h, s * u * w + c * (off + v * v * .10 * w)];
    g.setAttribute('position', new THREE.Float32BufferAttribute([...at(-.5, 0), ...at(.5, 0), ...at(.5, 1), ...at(-.5, 1)], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([x0, y0, x1, y0, x1, y1, x0, y1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g;
  }))!;
}
function patch(leaf: Leaf, { name, count, room, from, cell, kinds, planes, size, grow, tall, lean = 0 }: Sort, uHere: { value: THREE.Vector2 }, uMown: { value: number }, sharp: boolean) {
  const shape = name === 'reed' ? clump(leaf, cell, planes) : tuft(leaf, cell); const r = luck(4177 + count); const side = Math.ceil(Math.sqrt(count)); const spots = new Float32Array(count * 4); /* 一格一丛，格里随便放：匀，又不成行 */
  for (let i = 0; i < count; i += 1) spots.set([(((i % side) + r()) / side) * room, ((Math.floor(i / side) + r()) / side) * room, r() * 6.283, r()], i * 4);
  const geometry = new THREE.InstancedBufferGeometry(); geometry.index = shape.index; Object.entries(shape.attributes).forEach(([key, value]) => geometry.setAttribute(key, value)); geometry.setAttribute('spot', new THREE.InstancedBufferAttribute(spots, 4)); geometry.instanceCount = count; const f = (value: number) => value.toFixed(2);
  const material = coat(new THREE.MeshLambertMaterial({ map: leaf.map, alphaTest: .34, side: THREE.DoubleSide }), `turf-${name}`, {
    uniforms: { uHere, uMown, uSummer: SUMMER }, head: `${name === 'reed' ? '' : 'attribute vec2 face; '}attribute vec4 spot; uniform vec2 uHere; uniform float uMown; uniform sampler2D uLand; uniform vec4 uLandBox; varying vec4 vBlade; ${WIND}`, pixel: `varying vec4 vBlade; ${DULL}`,
    vertex: [
      ['#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.y -= floor(pow(fract(spot.w * 13.7), 1.6) * ${f(kinds)}) * .125;`],
      ['#include <begin_vertex>', `vec3 transformed = vec3(0.0);
      { vec2 at = spot.xy + floor((uHere - spot.xy) / ${f(room)} + .5) * ${f(room)}; vec2 q = (at - uLandBox.xy) * uLandBox.zw; vec3 land = q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 ? vec3(0.0) : texture2D(uLand, q).rgb; float gap = distance(at, uHere);
      float patchy = sin(at.x * .31 + sin(at.y * .23) * 2.0) * sin(at.y * .37 + 1.7) * .5 + .5; float seed = fract(spot.w * 7.31 + spot.z); float key = fract(spot.w * 91.7); float open = 1.0 - smoothstep(.10, .55, land.g); float grow = 0.0; float tall = 1.0;
      ${grow} grow *= (1.0 - smoothstep(${f(room * .36)}, ${f(room * .49)}, gap))${from ? ` * smoothstep(${f(from - 3)}, ${f(from + 3)}, gap)` : ''}; ${tall}${name === 'reed' ? '' : ' tall *= uMown;'}
      float big = smoothstep(0.0, .25, grow) * (.55 + .45 * min(1.0, grow)) * ${f(size)} * (.72 + .56 * key); if (big > .06) { float c = cos(spot.z), s = sin(spot.z); vec3 p = position * vec3(1.0, tall, 1.0) * big; p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);${name === 'reed' ? '' : ` { vec2 n = vec2(c * face.x + s * face.y, c * face.y - s * face.x); vec2 off = at - cameraPosition.xz; float far = max(length(off), .4); float rise = clamp(cameraPosition.y / far, 0.0, 1.3); float d = dot(n, off / far); p.y *= mix(1.0, smoothstep(.12, .55, abs(d)), min(1.0, rise * 3.0)); p.xz += n * d * p.y * rise; p.y *= 1.0 - .25 * min(rise, 1.0) * d * d; }`}${lean ? ` { vec2 to = vec2(.55, .25) + vec2(cos(key * 39.0), sin(key * 39.0)) * .9; float bow = p.y * p.y * ${f(lean)} * (.4 + fract(key * 17.3)); p.xz += to * bow; p.y -= bow * bow * .5 / max(p.y, .2); }` : ''}
        vec3 go = windAt(vec3(at.x, p.y, at.y), at, 0.0, clamp(p.y * 1.3, 0.0, .8), key); transformed = p + vec3(at.x + go.x, -.02, at.y + go.z); } vBlade = vec4(key, patchy, uv.y, position.y * tall * big); }`]],
    paint: [
      ['#include <map_fragment>', '#include <map_fragment>\n{ vec2 td = vMapUv * vec2(3072.0, 2560.0); float mip = max(0.0, .5 * log2(max(dot(dFdx(td), dFdx(td)), dot(dFdy(td), dFdy(td))))); diffuseColor.a *= 1.0 + mip * .28; }'],
      ['#include <color_fragment>', 'diffuseColor.rgb = dull(diffuseColor.rgb) * mix(vec3(.74, .92, .58), vec3(1.02, 1.04, .66), vBlade.x) * mix(1.0, .82 + .30 * vBlade.y, .8); { float lum = dot(diffuseColor.rgb, vec3(.30, .60, .10)); diffuseColor.rgb = mix(diffuseColor.rgb, lum * vec3(.80, 1.22, .34), .7 * uSummer); }'],
      ['#include <normal_fragment_begin>', 'float deep = .30 + .70 * smoothstep(0.0, .20, vBlade.w); float blend = 1.0; vec3 nw = normalize(vec3(.12 * sin(vBlade.x * 40.0), 1.0, .12 * cos(vBlade.x * 40.0)));'], ['#include <normal_fragment_maps>', ''], ...lightSwaps('.55'),
    ],
  }); if (sharp) feather(material); const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.name = name; mesh.renderOrder = 2; return { mesh, dispose: () => { geometry.dispose(); shape.dispose(); material.dispose(); } };
}
/** 芦苇丛大、叶子往外弯：四面一米出头有路、有石板的地方也不长，免得伸到路当中。园子大，那张图一米才一点，只看脚下那一点看不准。 */
const CLEAR = ' { vec2 w = uLandBox.zw * 1.3; grow *= step(max(max(texture2D(uLand, q + vec2(w.x, 0.0)).g, texture2D(uLand, q - vec2(w.x, 0.0)).g), max(texture2D(uLand, q + vec2(0.0, w.y)).g, texture2D(uLand, q - vec2(0.0, w.y)).g)), .42); }';
/** bare：东西方向上中间多宽一段不长草（虹桥的河道比两岸低）。mown：有人剪草的园子，写哪里由着它长（1）、哪里剪短（0）；剪过的矮而密，也没有芦苇。 */
export function makeGrass(scene: THREE.Scene, small: boolean, bare = 0, mown = '', /** 修过的草留几成高（圆明园里）。 */ low = 1, /** 草多密、水边的芦苇多几倍（湖边的园子）。 */ lush = 1) {
  const group = new THREE.Group(); group.name = '草'; scene.add(group); const uHere = { value: new THREE.Vector2() }; const uMown = { value: low }; let made: Array<ReturnType<typeof patch>> | null = null; const keep = bare ? ` * step(${bare.toFixed(1)}, abs(at.x))` : '';
  // 草地上成片；踩秃的地上只有墙根还有几丛。人走的地方（land.g 满格）不长。
  const turf = `grow = open * step(seed, .60 + patchy * .55); grow *= step(land.r, .42); /* 墙根的：贴着墙一两尺，门洞里（绿是九成）不长 */ grow += smoothstep(.30, .42, land.r) * step(land.r, .62) * step(.97, land.g) * step(seed, .13) * .5; grow *= step(land.b, .49)${keep};`; const height = 'tall = .72 + .55 * patchy * patchy + .75 * smoothstep(.16, .34, land.b) + .55 * smoothstep(.12, .28, land.r) * key;';
  const all = (): Sort[] => small ? [{ name: 'near', count: 1500, room: 26, from: 0, cell: 'cao1', kinds: 4, planes: 2, size: 1, grow: turf, tall: height }, { name: 'reed', count: 220, room: 50, from: 0, cell: 'wei', kinds: 1, planes: 2, size: .95, grow: `grow = smoothstep(.20, .30, land.b) * step(land.b, .50) * open * step(seed, patchy * 1.1 - .20) * step(land.r, .1)${keep};`, tall: 'tall = .42 + .26 * key;', lean: .42 }]
    : [{ name: 'near', count: Math.round(5200 * (lush > 1 ? 1.35 : 1)), room: 28, from: 0, cell: 'cao1', kinds: 4, planes: 2, size: .92, grow: turf, tall: height }, { name: 'wide', count: 5600, room: 86, from: 11, cell: 'cao1', kinds: 3, planes: 2, size: 1.55, grow: turf, tall: `${height} tall *= .74;` },
      { name: 'reed', count: 1100 * lush, room: 90, from: 0, cell: 'wei', kinds: 1, planes: 2, size: 1, grow: `grow = smoothstep(.20, .30, land.b) * step(land.b, .50) * open * step(seed, patchy * 1.25 ${lush > 1 ? '+ .10' : '- .20'}) * step(land.r, .1)${keep};${lush > 1 ? CLEAR : ''}`, tall: 'tall = .42 + .28 * key;', lean: .42 }];
  /** 剪过的：三四寸高，一丛挨一丛，不露土；水边、墙根也不窜高。 */
  const sorts = () => (mown ? all().filter(({ name }) => name !== 'reed').map((sort): Sort => ({ ...sort, grow: `float wild = clamp(${mown}, 0.0, 1.0); ${turf} grow = mix(open * step(land.r, .42) * step(land.b, .49) * step(seed, .97), grow, wild);`, tall: `${sort.tall} tall = mix(.30 + .10 * patchy, tall * .8, wild);` })) : all());
  return {
    mesh: group, follow: (x: number, z: number, on: boolean) => { if (!made && leafNow()) { made = sorts().map((sort) => patch(leafNow()!, sort, uHere, uMown, !small)); made.forEach(({ mesh }) => group.add(mesh)); } uHere.value.set(x, z); group.visible = on && Boolean(AIR.uLand.value); },
    dispose: () => { made?.forEach((one) => one.dispose()); group.removeFromParent(); },
  };
}
