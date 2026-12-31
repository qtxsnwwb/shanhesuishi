/** Blender 做的人：六个可以选的主角，和街上的行人。衣服随朝代换，脸和发式是各人自己的。
 *  形象都是示意，不对应史书里哪个人。零件由 scripts/walk/blender/people.py、heads.py 做出来，放在 public/walk/people、heads。 */
import { picture, pictured } from './walk-queue';
import { blink, glance } from './walk-expression';
import { dressPerson, expression, faceIndex, GAZE_NPC, MEN, outfitIndex, streetFaces, streetPose, TOWN, WOMEN } from './walk-town';
import { dresses, menswear, sew } from './walk-town-dress';
import { makeTownGear } from './walk-town-gear';
import { hidden } from './walk-gaze';
import { TOWN_CLOTH, TOWN_DYE } from './walk-town-cloth';
import * as THREE from 'three';
import { fitDress } from './walk-figure';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Dress } from './city-model';
import { FLESH, PART, RIM, stuffOf, weave, TINGE } from './walk-cloth';
import { loadKit, type Kit } from './walk-kit';
import { away } from './walk-sums';
import type { Court } from './walk-precinct';
import { loadQing, makeQingCrowd, restQing, rosy, fleshOf, shaven, unshade, type QingSet } from './walk-people-qing';
import { ghost, slimmer } from './walk-shade';
import { coat } from './walk-skin';
import { clench, handAt, hold, letDown, loose as letGo, palmOf, reach, shaftAt, tieBack, TOWARD, type Rowing } from './walk-row';

export type HeroId = 'scholar' | 'ranger' | 'noble' | 'lady' | 'swords' | 'girl';
/** skin 是脸的肤色，手跟着它走；dye 是衣服染什么颜色；hat 是戴不戴当朝的帽子；qing 是到了清朝的样子（男子一律剃发留辫、戴帽）。 */
type Hero = { id: HeroId; name: string; note: string; qing?: string; female: boolean; skin: number; dye: number; hat: boolean };
export const HEROES: Hero[] = [
  { id: 'scholar', name: '书生', note: '青玉冠束发', qing: '戴瓜皮帽，垂辫', female: false, skin: 0xf6cdb6, dye: 0x5f7d86, hat: false },
  { id: 'ranger', name: '侠客', note: '高束马尾', qing: '戴竹笠，垂辫', female: false, skin: 0xe2b08b, dye: 0x3d4a52, hat: false },
  { id: 'noble', name: '公子', note: '玉簪束发', qing: '戴红绒结小帽，垂辫', female: false, skin: 0xf7d4c2, dye: 0xb9c4c0, hat: false },
  { id: 'lady', name: '仕女', note: '云髻配汉服', female: true, skin: 0xffddcb, dye: 0xd9b98a, hat: false },
  { id: 'swords', name: '侠女', note: '长马尾水手服', female: true, skin: 0xffdccb, dye: 0x6f8fa0, hat: false },
  { id: 'girl', name: '少女', note: '蓝绸洛丽塔', female: true, skin: 0xffded2, dye: 0xe0a59a, hat: false },
];
export const heroOf = (id: string | null | undefined) => HEROES.find((one) => one.id === id) ?? HEROES[0];

export type Figure = { name: string; kit: Kit; map: THREE.Texture; relief: THREE.Texture };
export type Cast = { dress: Dress; hero: Hero; body: Figure; head: Figure; /** 一片片头发共用的贴图。 */ hair: THREE.Texture; folk: Partial<Record<Folk, { body: Figure; outfits?: Figure[]; heads: Figure[]; /** 戴帽子的都用同一种梳法。 */ manes: Figure[]; tint: number }>>; /** 清朝的人另有一套画法。 */ qing?: QingSet };
export type Folk = 'man' | 'woman' | 'porter' | 'guard' | 'monk' | 'elder' | 'farmer' | Court;

const HAT_AT = new THREE.Matrix4().makeTranslation(0, 1.585, -0); const BIGGER = HAT_AT.clone().multiply(new THREE.Matrix4().makeScale(1.06, 1.06, 1.06)).multiply(HAT_AT.clone().invert());
const shelf = new Map<string, Promise<Figure | null>>();
/** 鼻翼到嘴角那道沟背着太阳，明暗在那里一刀切，斜着看像嘴边脏了一块灰。只把那一片的朝向往周围的平均上靠，明暗过渡就软了；五官的形状、位置一点不动。 */
export async function calm(face: THREE.BufferGeometry, /** 照哪张脸来算：省面的脸点太稀，自己算会偏，照细脸算。 */ fine: THREE.BufferGeometry = face) {
  const [at, turn] = [face.getAttribute('position'), face.getAttribute('normal')]; const [from, lit] = [fine.getAttribute('position'), fine.getAttribute('normal')]; const ease = THREE.MathUtils.smoothstep; const spots: Array<[number, number]> = [];
  /** 要参考的点抄成一排数，六个一组（位置、朝向）。 */ const near: number[] = [];
  for (let i = 0; i < from.count; i += 1) { const [x, y, z] = [Math.abs(from.getX(i)), from.getY(i), from.getZ(i)]; if (x < .085 && z > .02 && y > 1.47 && y < 1.62 && !(x < .022 && y > 1.543)) near.push(from.getX(i), y, z, lit.getX(i), lit.getY(i), lit.getZ(i)); }
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = [Math.abs(at.getX(i)), at.getY(i), at.getZ(i)]; if (x > .064 || z < .036 || y < 1.498 || y > 1.590) continue;
    const nose = (1 - ease(x, .017, .024)) * ease(y, 1.541, 1.547); const lips = (1 - ease(x, .018, .030)) * ease(y, 1.508, 1.518) * (1 - ease(y, 1.532, 1.542));
    const k = (1 - ease(x, .044, .064)) * ease(z, .036, .056) * ease(y, 1.498, 1.520) * (1 - ease(y, 1.556, 1.590)) * (1 - nose) * (1 - .55 * lips); if (k > .01) spots.push([i, k * .88]);
  }
  const sums = await away({ gather: { list: new Float64Array(near), points: new Float64Array(spots.flatMap(([i]) => [at.getX(i), at.getY(i), at.getZ(i)])) } });
  const [mean, own] = [new THREE.Vector3(), new THREE.Vector3()]; spots.forEach(([i, k], n) => { mean.set(sums[n * 3], sums[n * 3 + 1], sums[n * 3 + 2]).normalize(); mean.y += .26; mean.normalize(); own.set(turn.getX(i), turn.getY(i), turn.getZ(i)).normalize().multiplyScalar(1 - k).addScaledVector(mean, k).normalize(); turn.setXYZ(i, own.x, own.y, own.z); }); turn.needsUpdate = true;
}
const colour = (map: THREE.Texture) => { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; };
/** 一个人（或一个头）：形状一个文件、颜色一张、凹凸和染色范围一张。只下载一次。 */
export function figure(name: string): Promise<Figure | null> {
  if (!shelf.has(name)) shelf.set(name, (async () => {
    const kit = await loadKit(name); if (!kit) throw new Error(name); /* 贴图不在这里等：先空着，下好了自己填上 */ const map = picture(`${name}_c.webp`, colour, name.startsWith('heads/') ? [198, 158, 132] : [128, 128, 128]); const relief = picture(`${name}_n.webp`, () => {}, [128, 128, 255]);
    if (name.startsWith('people/man-')) for (const part of ['hat', 'hat~far']) kit.parts[part]?.applyMatrix4(BIGGER); // 头后来放大了一点，帽子跟着放
    if (name.startsWith('heads/')) {
      const faces = ['face~mid', 'face~far', 'face'].map((part) => kit.parts[part]).filter(Boolean); await Promise.all(faces.map((one) => calm(one, kit.parts.face ?? kit.parts['face~mid']))); /* 要参考的朝向都在动手改之前抄好了 */
      if (name === 'heads/girl' || name === 'heads/swords') faces.forEach(softenPhiltrum);
    }
    return { name, kit, map, relief };
  })().catch(() => { shelf.delete(name); return null; }));
  return shelf.get(name)!;
}
/** 鼻底向下的法线在顶光下会把鼻孔连成一条黑线。只柔化鼻底和人中交界，保留鼻尖和唇峰。 */
function softenPhiltrum(face: THREE.BufferGeometry) {
  const p = face.getAttribute('position'), n = face.getAttribute('normal');
  const q = new THREE.Vector3(), forward = new THREE.Vector3(0, .09, 1).normalize();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    if (Math.abs(x) >= .022 || p.getZ(i) < .052 || y < 1.54 || y > 1.564) continue;
    const k = Math.exp(-((x / .014) ** 4 + ((y - 1.552) / .0068) ** 2));
    q.fromBufferAttribute(n, i).lerp(forward, k * (.74 - .2 * n.getY(i))).normalize();
    n.setXYZ(i, q.x, q.y, q.z);
  }
}

/** 玩家专属衣装，不替换行人共用的衣服。加载失败时保留当朝的衣装。 */
export async function heroBody(hero: Hero, dress: Dress) {
  const traditional = dress === 'qing' ? (hero.female ? 'qing/qi' : 'qing/pao') : `people/${hero.female ? 'woman' : 'man'}-${dress}`;
  if (hero.id === 'lady') return (await figure('people/woman-tang')) ?? figure(traditional);
  const style = hero.id === 'swords' ? 'sailor' : hero.id === 'girl' ? 'lolita' : null;
  if (!style) return figure(traditional);
  const [body, kit] = await Promise.all([figure(traditional), loadKit('people/' + style)]);
  return body && kit?.parts.body ? { ...body, kit, name: 'people/' + style } : body;
}

let hair: THREE.Texture | null = null;
const loadHair = () => (hair ??= picture('heads/hair.webp', colour, [60, 52, 46]));
/** 收走显卡里的，内存里留着。 */
export const restPeople = () => { hair?.dispose(); restQing(); return rest(); };
const rest = () => shelf.forEach((one) => { void one.then((got) => { got?.map.dispose(); got?.relief.dispose(); }); });
const guardOf = (dress: Dress) => (dress === 'han' || dress === 'jin' ? 'guard-han' : dress === 'ming' ? 'guard-ming' : 'guard-tang');
/** 宫里人穿什么：几朝样子相近的共用一件。 */
const early = (dress: Dress) => (dress === 'jin' ? 'han' : dress); const late = (dress: Dress) => (dress === 'yuan' ? 'song' : early(dress));
const courtFiles = (dress: Dress): Record<Court, [string, string[]]> => ({
  warden: [guardOf(dress), ['guard', 'npc-m2', 'npc-m6', 'npc-m4']], student: [`man-${dress}`, MEN], official: [`official-${late(dress)}`, MEN],
  eunuch: [`eunuch-${dress === 'song' || dress === 'yuan' ? 'tang' : early(dress)}`, ['npc-m1','npc-m2','npc-m4']], maid: [`maid-${late(dress)}`, ['npc-f4','npc-f1','npc-f6','npc-f2']], consort: [`consort-${early(dress)}`, ['npc-f2','npc-f1','npc-f6']],
});
const STAND_IN: Partial<Record<Folk, Folk>> = { farmer: 'porter', elder: 'man', monk: 'man', warden: 'guard', student: 'man', official: 'man', eunuch: 'man', maid: 'woman', consort: 'woman' };
/** 戴帽子的都用同一种梳法。 */
const HATTED: Folk[] = ['man', 'student', 'official', 'eunuch']; const HELD: Folk[] = ['official', 'eunuch', 'maid', 'consort']; // 手里捧着东西、拢着袖子，走路不甩手
/** 一座城要用到的人。主角没下载成就返回 null，退回老样子；行人缺了哪种，街上就还用原来的。 */
export async function loadCast(dress: Dress, id: HeroId, also: Folk[]): Promise<Cast | null> { const cast = await draftCast(dress, id, also); await pictured(); return cast; }
/** 模型齐了就给，贴图还在下（进城时用，进去之前再等齐）。 */
export async function draftCast(dress: Dress, id: HeroId, also: Folk[]): Promise<Cast | null> {
  if (dress === 'qing') return qingCast(id, also);
  const hero = heroOf(id); const [body, head, strands] = await Promise.all([heroBody(hero, dress), figure(`heads/${hero.id}`), loadHair()]); if (!body || !head || !strands) return null;
  const folk: Cast['folk'] = {}; const files: Record<Folk, [string, string[]]> = { man: [`man-${dress}`, MEN], woman: [`woman-${dress}`, WOMEN], porter: ['porter', ['porter', 'npc-m2', 'npc-m6', 'npc-m4']], guard: [guardOf(dress), ['guard', 'npc-m2', 'npc-m6', 'npc-m4']], monk: ['monk', ['monk']], elder: ['elder', ['elder']], farmer: ['farmer', ['porter', 'npc-m3', 'npc-m6', 'npc-m5']], ...courtFiles(dress) };
  const kinds = new Set<Folk>(['man', 'woman', 'porter', 'guard', ...also]);
  await Promise.all([...kinds].map(async kind => {
    const [name, faces] = files[kind];
    const [one, short, loaded, layers] = await Promise.all([
      figure(`people/${name}`),
      kind === 'man' ? figure('people/man-npc-duan') : null,
      Promise.all(faces.map(face => figure(`heads/${face}`))),
      kind === 'woman' ? loadKit(`people/woman-npc-${dress}`) :
        kind === 'man' ? loadKit(`people/man-npc-coat-${dress}`) : null,
    ]);
    const heads = loaded.filter((head): head is Figure => !!head);
    if (!one || !heads.length) return;
    const [primary, ...outfits] = kind === 'woman' ? dresses(one, dress, layers) :
      kind === 'man' ? menswear(one, dress, layers, short) : [one];
    const helmet = kind === 'guard' || kind === 'warden';
    folk[kind] = { body: primary, outfits, heads, manes: helmet ? heads.map(() => heads[0]) : heads, tint: kind === 'elder' ? 0xb4aea4 : INK };
  }));
  for (const kind of also) if (!folk[kind] && STAND_IN[kind]) folk[kind] = folk[STAND_IN[kind]!]; // 衣服没下载成的，先穿平常的
  return { dress, hero, body, head, hair: strands, folk };
}

/** 清朝：主角穿长衫、旗袍，行人交给 walk-people-qing.ts。folk 里只是占个位，表示这种人齐了。 */
async function qingCast(id: HeroId, also: Folk[]): Promise<Cast | null> {
  const hero = heroOf(id); const kinds = [...new Set<Folk>(['man', 'woman', 'porter', 'guard', ...also])]; const [body, head, strands, qing] = await Promise.all([heroBody(hero, 'qing'), figure(`heads/${hero.id}`), loadHair(), loadQing(kinds, ['player', 'banner'])]); if (!body || !head || !strands || !qing) return null;
  return { dress: 'qing', hero, body, head, hair: strands, qing, folk: Object.fromEntries(kinds.map((kind) => [kind, { body, heads: [head], manes: [head], tint: INK }])) };
}

// ---------- 骨架 ----------
// 0 胯 1 胸 2 头 3、4 左上臂和前臂 5、6 右 7、8 左大腿和小腿 9、10 右。和 people.py 里一致。
const UP = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9];
export function pivots(wide: boolean, [sx, sz]: number[]): THREE.Vector3[] {
  const at = (x: number, y: number, z: number) => new THREE.Vector3(x * sx, y, z * sz); const elbow = wide ? [.214, 1.118, -.01] : [.206, 1.108, -.02]; const side = (s: number) => [at(s * .166, 1.368, -.005), at(s * elbow[0], elbow[1], elbow[2])];
  return [at(0, .95, 0), at(0, 1.08, 0), at(0, 1.455, -.024), ...side(1), ...side(-1), at(.085, .9, 0), at(.095, .47, .005), at(-.085, .9, 0), at(-.095, .47, .005)];
}
const shapeInfo = ({ kit }: Figure) => { const { arm, slim } = kit.extra as { arm?: string; slim?: number[] }; return { wide: arm === 'wide', slim: slim ?? [1, 1] }; };

// ---------- 料子 ----------
/** 颜色图里，能染色的地方画成浅灰；第二张图的蓝色格记着是什么：能染的布 1，别的布 .30，皮肤 .12，硬东西 0。 */
const DYE = `#include <map_fragment>
  { float mark = texture2D(normalMap, vNormalMapUv).b; vec3 dye = uDye;
  #ifdef USE_COLOR
    dye = vColor;
  #endif
  diffuseColor.rgb = tinge(diffuseColor.rgb, dye * 1.25, ${PART}); diffuseColor.rgb *= mix(vec3(1.0), uSkin, ${FLESH} * uSkinOn); }`;
const RELIEF = '{ vec3 mapN = vec3(texture2D(normalMap, vNormalMapUv).xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale; normal = normalize(tbn * mapN); }';
const NO_TINT: [string, string] = ['#include <color_fragment>', ''];
/** 合手、弯臂时宽袖的后片会插到前片外头，露出落在影子里的里面，像一块灰补丁。背着镜头的布面，比远近时往后让两厘米半，前片就盖住它；画在哪里不变。 */
const YIELD: [string, string] = ['#include <project_vertex>', `#include <project_vertex>
  { float back = smoothstep(.0, .25, dot(normalize(vNormal), normalize(mvPosition.xyz))) * .025, deep = mvPosition.z - back; if (deep < -.2) gl_Position.z = (projectionMatrix[2][2] * deep + projectionMatrix[3][2]) / -deep * gl_Position.w; }`];
function skinOf(figureOf: Figure, name: string, extra: Extra = {}, dye = 0xffffff, skin?: THREE.Color) {
  const material = new THREE.MeshStandardMaterial({ map: figureOf.map, normalMap: figureOf.relief, roughness: .82, side: THREE.DoubleSide });
  const tone: Array<[string, string]> = extra.tone ? [['#include <alphatest_fragment>', '#include <alphatest_fragment>\ndiffuseColor.rgb *= vTone;']] : [];
  const crowd = name === 'walk-cloth';
  const cloth = weave(stuffOf(figureOf.name), crowd);
  const weaveHead = crowd ? 'varying vec2 vTownCloth; varying float vSilk;\n' : '';
  const weaveVertex: [string, string] = [cloth.vertex[0], cloth.vertex[1] + (crowd ? `
    vTownCloth = town.zy;
    vSilk = cutOf()==5. ? uFine : (cutOf()==1. || cutOf()==0.) && fract(town.z)>.58 && town.y<.9 ? 1. : 0.;
  ` : '')];
  return coat(material, `folk-${name}`, { head: `${weaveHead}${crowd ? 'uniform float uFine;' : ''}${cloth.head}${extra.head ?? ''}`, vertex: [weaveVertex, YIELD, ...(extra.vertex ?? [])], pixel: `#define FOLK_SELF\n${cloth.pixel}${crowd ? TOWN_CLOTH : ''}${TINGE}\nuniform vec3 uDye, uSkin; uniform float uSkinOn;${extra.tone ? ' varying float vTone;' : ''}`, uniforms: { ...cloth.uniforms, uFine: cloth.uniforms.uSilk, uGown: {value: Number(figureOf.kit.extra.gown ?? 0)}, uDye: { value: new THREE.Color(dye) }, uSkin: { value: skin ?? new THREE.Color(1, 1, 1) }, uSkinOn: { value: skin ? 1 : 0 } }, paint: [['#include <map_fragment>', `${DYE}\n${cloth.dye}${crowd ? TOWN_DYE : ''}`], NO_TINT, cloth.gloss, cloth.soft, ['#include <normal_fragment_maps>', `${crowd ? 'if (vMapUv.x<1.5)' : ''}${RELIEF}\n${cloth.relief}`], cloth.rim, ...tone] });
}
/** 脸：明暗存在点上；第二张图的蓝色格记着哪里湿润（眼珠、嘴唇），那里亮一些。 */
const INK = 0x65594f; const WET: [string, string] = ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .14, texture2D(normalMap, vNormalMapUv).b);'];
type Extra = { head?: string; vertex?: Array<[string, string]>; tone?: boolean };
const toned = (extra: Extra): Array<[string, string]> => (extra.tone ? [['#include <alphatest_fragment>', '#include <alphatest_fragment>\ndiffuseColor.rgb *= mix(1.0, vTone, .6);']] : []); const pixel = (extra: Extra) => (extra.tone ? 'varying float vTone;' : '');
// 两眼一起短暂移开视线再回正。只动眼球那一格的颜色坐标，每毫米对应 .09/26。
// 用城里的时钟，静止模式和选人头像都保留默认视线。
const GAZE: [string, string] = ['#include <uv_vertex>', `#include <uv_vertex>
  if (min(uv.x, uv.y) > .905) {
    float t = mod(uTime, 12.5);
    float glance = smoothstep(2.1,2.22,t) - smoothstep(2.88,3.04,t);
    float nearLook = smoothstep(5.7,5.82,t) - smoothstep(6.12,6.26,t);
    float backLook = smoothstep(9.35,9.51,t) - smoothstep(10.46,10.61,t);
    vec2 shift = vec2(.86,-.20)*glance + vec2(.18,-.46)*nearLook + vec2(-.66,.14)*backLook;
    vMapUv = clamp(vMapUv - shift*(.09/26.), vec2(.906), vec2(.994));
  }`];
// 主角皮肤的背光面加暖色反光，减轻强日照下鼻翼和下颌的硬阴影。
const PORCELAIN: [string, string] = ['#include <opaque_fragment>', `{
  float skin = 1.0 - smoothstep(.896, .905, min(vMapUv.x, vMapUv.y));
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
  vec3 fill = skyLight(vec3(0., .32, 0.)) * diffuseColor.rgb;
  float soft = 1.0 - smoothstep(-.38, .68, dot(wn, uSun));
  float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
  outgoingLight += skin * fill * (vec3(.31,.205,.17) * soft + vec3(.30,.25,.23) * edge + .06);
  float bounce = smoothstep(1.3, 5.8, uSunTint.r) * soft * (1.0 - smoothstep(-.72, .42, wn.y));
  outgoingLight += skin * bounce * diffuseColor.rgb * uSunTint * .072;
}
#include <opaque_fragment>`];
export const faceOf = (head: Figure, name: string, extra: Extra = {}) => coat(new THREE.MeshStandardMaterial({ map: head.map, normalMap: head.relief, roughness: .52, vertexColors: true }), `face-${name}`, { head: extra.head, vertex: extra.vertex, pixel: `#define FOLK_FACE\n${pixel(extra)}`, paint: [WET, ['#include <normal_fragment_maps>', RELIEF], ...toned(extra), ...(name.startsWith('portrait') ? [PORCELAIN] : [])] });
/** 头发：一片片贴着发丝的薄片，空的地方不画。睫毛在贴图右上角，远了糊成一条黑线，像眯着眼，就不画。 */
/** 贴图一缩小，一根根头发就糊成半透明的一整片，发片露出方头方脑的边。所以每片按横向分成十来绺，根上错开、梢上长短不一地收尖，中间是实的；远得分不清绺了就按占几成来算。
 *  密的、散的、稀稀几根的三格都这么画，越散分得越开。底发那一层走到发际线边上也从梢上收（见 hem）。 */
const LOCKS = `if (vMapUv.x < .748) { float cell = floor(vMapUv.x * 4.0), u = fract(vMapUv.x * 4.0), s = u * (cell < .5 ? 13.0 : cell < 1.5 ? 9.0 : 7.0), id = floor(s), v = vMapUv.y; vec2 dice = fract(sin(vec2(id + cell * 17.0, id * 1.7 + 4.0 + cell * 5.0) * 12.9898) * 43758.5453); float side = abs(u - .5) * 2.0, wide = max(fwidth(s), .02);
  float stop = 1.0 - dice.x * (cell < .5 ? .15 : .30) - .16 * side * side * side, taper = clamp((v - stop + (cell < .5 ? .16 : .22)) / (cell < .5 ? .16 : .22), 0.0, 1.0), half_ = mix(cell < 1.5 ? .64 : .54, -.04, taper * taper) * (1.0 - .35 * smoothstep(.80, 1.0, side)); float lock = mix(clamp((half_ - abs(fract(s) - .5)) / wide + .5, 0.0, 1.0), clamp(half_ * 2.6, 0.0, 1.0), smoothstep(.45, 1.1, wide));
  float root = smoothstep(.0, .045, v - dice.y * .05); diffuseColor.a = lock * root * max(diffuseColor.a, cell < .5 ? .97 : .95 - .20 * side); }`;
const LASH: [string, string] = ['#include <map_fragment>', '#include <map_fragment>\nif (vMapUv.x > .752 && vMapUv.y > .75 && fwidth(vMapUv.x) > .007) discard;\n{ vec2 px = vMapUv * vec2(textureSize(map, 0)); float far = .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px)))); diffuseColor.a *= 1.0 + max(0.0, far) * .15; }\n' + LOCKS]; // 远了贴图缩小，发梢会断成一截一截，把透明度补回来
/** 明暗存在点的颜色里，四个数都一样；第四个会被当成不透明度，暗处的头发就透了，小屏上干脆不画。只取前三个。 */
const SOLID: [string, string] = ['#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb;'];
const FACE_US: [string, string] = ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (dot(normal, vViewPosition) < 0.0) normal = -normal;'];
// 大屏画面有抗锯齿，发梢按透明程度占几个采样点，边上是软的；画布的透明度不能动，不然发梢会透出网页底色。小屏没有抗锯齿，还是一刀切
const FEATHER = { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const; const SOFTEN: [string, string] = [LASH[0], `${LASH[1]}\ndiffuseColor.a = smoothstep(.12, .62, diffuseColor.a); if (diffuseColor.a < .03) discard;`];
// 用发片横向纹理的导数求发丝方向，亮带随头转动，睫毛保持深色。
const SILK: [string, string] = ['#include <opaque_fragment>', `{
  vec3 along = dFdx(vViewPosition) * dFdy(vMapUv.x) - dFdy(vViewPosition) * dFdx(vMapUv.x);
  along *= inversesqrt(max(1.e-18, dot(along, along)));
  vec3 eye = normalize(vViewPosition);
  vec3 sun = mat3(viewMatrix) * uSun;
  vec3 halfway = normalize(eye + sun);
  float band = dot(along, halfway);
  float shine = exp(-band * band * 15.0) * smoothstep(-.25, .75, dot(normal, sun));
  float fiber = smoothstep(.08, .65, texture2D(map, vMapUv).r);
  if (vMapUv.x < .748) {
    outgoingLight += skyLight(vec3(0., .3, 0.)) * vec3(.066,.056,.067) * (.26 + fiber) * shine * vColor.r;
  }
}
#include <opaque_fragment>`];
export const maneOf = (map: THREE.Texture, name: string, tint = INK, extra: Extra = {}) => { const soft = !matchMedia('(max-width: 760px), (max-height: 480px)').matches; return coat(new THREE.MeshStandardMaterial({ map, color: tint, roughness: name.startsWith('portrait') ? .64 : .46, vertexColors: true, side: THREE.DoubleSide, ...(soft ? FEATHER : { alphaTest: .34 }) }), `mane-${name}${soft ? '-soft' : ''}`, { head: extra.head, vertex: extra.vertex, pixel: pixel(extra), paint: [soft ? SOFTEN : LASH, SOLID, FACE_US, ...(name.startsWith('portrait') ? [SILK] : []), RIM(.32)] }); };
/** 贴着头皮的那层底发是按网格剪出来的，边上一格一格像锯齿。认出这一层（贴图坐标都在密的那格当中一小块），把靠边的点挪到发梢那一段，让它自己收尖，和底下画的头发接上。
 *  bare：戴帽子的人不要刘海和鬓角那几缕，帽檐底下只留贴头的头发。 */
export function hem(mane: THREE.BufferGeometry, bare = false): THREE.BufferGeometry {
  const [at, uv, index] = [mane.getAttribute('position'), mane.getAttribute('uv'), mane.index!]; const up = Array.from({ length: at.count }, (_, i) => i); const root = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  const spots = new Map<string, number>(); for (let i = 0; i < at.count; i += 1) { const key = `${at.getX(i).toFixed(4)},${at.getY(i).toFixed(4)},${at.getZ(i).toFixed(4)}`; const same = spots.get(key); if (same === undefined) spots.set(key, i); else up[root(i)] = root(same); }
  for (let i = 0; i < index.count; i += 3) { const a = root(index.getX(i)); up[root(index.getX(i + 1))] = a; up[root(index.getX(i + 2))] = a; }
  const good = new Map<number, number>(); for (let i = 0; i < at.count; i += 1) { const k = root(i); const [u, v] = [uv.getX(i), uv.getY(i)]; const ok = u > .055 && u < .195 && v > .29 && v < .71; good.set(k, ok && (good.get(k) ?? 0) >= 0 ? (good.get(k) ?? 0) + 1 : -1); }
  // 敞着的边：只有一个面用到的边（同一个位置的点算一个点）
  const spot = (i: number) => spots.get(`${at.getX(i).toFixed(4)},${at.getY(i).toFixed(4)},${at.getZ(i).toFixed(4)}`)!; const cap = (i: number) => (good.get(root(i)) ?? -1) > 60; const edges = new Map<string, number>();
  for (let i = 0; i < index.count; i += 3) for (let k = 0; k < 3; k += 1) { const [a, b] = [spot(index.getX(i + k)), spot(index.getX(i + (k + 1) % 3))]; if (!cap(a)) break; const key = a < b ? `${a},${b}` : `${b},${a}`; edges.set(key, (edges.get(key) ?? 0) + 1); }
  const rim = [...new Set([...edges].filter(([, n]) => n === 1).flatMap(([key]) => key.split(',').map(Number)))]; const to = new Float32Array(at.count * 2); const [p, q] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < at.count; i += 1) { let v = uv.getY(i); if (rim.length && cap(i)) { p.fromBufferAttribute(at, i); let near = 9; for (const k of rim) near = Math.min(near, p.distanceToSquared(q.fromBufferAttribute(at, k))); v = Math.max(Math.min(v, .7), 1.02 - Math.min(1, Math.sqrt(near) / .022) * .36); } to[i * 2] = uv.getX(i); to[i * 2 + 1] = v; }
  const one = new THREE.BufferGeometry(); Object.entries(mane.attributes).forEach(([name, value]) => one.setAttribute(name, value)); one.setAttribute('uv', new THREE.BufferAttribute(to, 2));
  if (bare) { const keep: number[] = []; for (let i = 0; i < index.count; i += 3) { const three = [0, 1, 2].map((k) => index.getX(i + k)); if (three.every((k) => uv.getX(k) > .251 && uv.getX(k) < .749) && !three.every(k => at.getY(k)<1.55 && at.getZ(k)>.037)) continue; keep.push(...three); } one.setIndex(keep); } else one.setIndex(index);
  return one;
}
/** 披着披帛的人，背后的长发收短一点，发梢留在披帛里头，不从下沿漏出来。 */
export function shorten(mane: THREE.BufferGeometry, top = 1.33, keep = .58): THREE.BufferGeometry {
  const to = (mane.getAttribute('position').array as Float32Array).slice(); for (let i = 1; i < to.length; i += 3) if (to[i] < top) to[i] = top - (top - to[i]) * keep;
  const one = new THREE.BufferGeometry(); Object.entries(mane.attributes).forEach(([name, value]) => one.setAttribute(name, value)); one.setAttribute('position', new THREE.BufferAttribute(to, 3)); one.setIndex(mane.index); return one;
}
/** 发簪、发带、花钗：颜色存在点上。 */
const gearOf = (name: string, extra: Extra = {}) => coat(new THREE.MeshStandardMaterial({ roughness: .42, metalness: .15, vertexColors: true, side: THREE.DoubleSide }), `gear-${name}`, { head: extra.head, vertex: extra.vertex, pixel: pixel(extra), paint: [] });
/** 手的颜色跟着脸走：手烘的时候用的是同一种底色。 */
const HAND = new THREE.Color(0xc6946c); const handTint = (hero: Hero) => { const c = new THREE.Color(hero.skin); const k = hero.female ? 1.1 : .95; return new THREE.Color(c.r / (HAND.r * k), c.g / (HAND.g * k), c.b / (HAND.b * k)); };

// ---------- 主角 ----------
/** 站着时前臂往里收多少。 */
const FOLD = .5;
/** 压成整数的权重加起来不正好是一；城里的坐标上千米，差一丝就拉开几米，所以重新归一。 */
export function whole(geometry: THREE.BufferGeometry) { const from = geometry.getAttribute('load'); const to = new Float32Array(from.count * 4); for (let i = 0; i < from.count; i += 1) { const four = [from.getX(i), from.getY(i), from.getZ(i), from.getW(i)]; const sum = four.reduce((a, b) => a + b, 0) || 1; four.forEach((value, k) => { to[i * 4 + k] = value / sum; }); } return new THREE.BufferAttribute(to, 4); }
const mix = (from: number, to: number, k: number) => from + (to - from) * k;
/** 额头、头发比帽子前脸还靠前几毫米，会从帽子上穿出来，像贴了一排叶子。照帽子里圈量一圈，把帽檐以上的头和头发收进去；帽檐以下（鬓角、脸）不动。 */
export function under(shape: THREE.BufferGeometry, hat?: THREE.BufferGeometry, gap = .003): THREE.BufferGeometry {
  if (!hat) return shape; const [low, step, n, m, mid] = [1.596, .008, 36, 24, -.02]; const tight = new Float32Array(n * m).fill(9); const [cloth, index] = [hat.getAttribute('position'), hat.index!]; const [a, b, c, p] = [0, 1, 2, 3].map(() => new THREE.Vector3()); const turnOf = (x: number, z: number) => Math.floor((Math.atan2(x, z - mid) / (Math.PI * 2) + 1) * n) % n;
  for (let i = 0; i < index.count; i += 3) { a.fromBufferAttribute(cloth, index.getX(i)); b.fromBufferAttribute(cloth, index.getX(i + 1)); c.fromBufferAttribute(cloth, index.getX(i + 2)); const k = Math.min(30, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .005)); for (let u = 0; u <= k; u += 1) for (let v = 0; v <= k - u; v += 1) { p.copy(a).multiplyScalar(u / k).addScaledVector(b, v / k).addScaledVector(c, (k - u - v) / k); const j = Math.floor((p.y - low) / step); if (j >= 0 && j < m) { const at = j * n + turnOf(p.x, p.z); tight[at] = Math.min(tight[at], Math.hypot(p.x, p.z - mid)); } } }
  const from = shape.getAttribute('position'); const to = new Float32Array(from.count * 3);
  for (let i = 0; i < from.count; i += 1) { const [x, y, z] = [from.getX(i), from.getY(i), from.getZ(i)]; const j = Math.floor((y - low) / step); let room = 9; if (j >= 0 && j < m) for (let q = Math.max(0, j - 1); q <= Math.min(m - 1, j + 1); q += 1) for (const d of [-1, 0, 1]) room = Math.min(room, tight[q * n + ((turnOf(x, z) + d + n) % n)]); const r = Math.hypot(x, z - mid); const k = room < 9 && r > room - gap ? Math.max(.7, (room - gap) / r) : 1; to.set([x * k, y, mid + (z - mid) * k], i * 3); }
  const one = new THREE.BufferGeometry(); Object.entries(shape.attributes).forEach(([name, value]) => one.setAttribute(name, value)); one.setAttribute('position', new THREE.BufferAttribute(to, 3)); one.setIndex(shape.index); return one;
}
/** 元朝的笠帽、姑姑冠是扣下来的，发髻、发环、簪子都在帽子里头：帽沿（高 base，前头比后头高 slope）以上的头发不画，免得从帽子上戳出来。 */
export function inside(mane: THREE.BufferGeometry, base: number, slope: number): THREE.BufferGeometry {
  const [at, index] = [mane.getAttribute('position'), mane.index!]; const keep: number[] = []; const over = (i: number) => at.getY(i) > base + slope * at.getZ(i);
  for (let i = 0; i < index.count; i += 3) { const three = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; if (!three.every(over)) keep.push(...three); }
  const one = new THREE.BufferGeometry(); Object.entries(mane.attributes).forEach(([name, value]) => one.setAttribute(name, value)); one.setIndex(keep); return one;
}
/** 脖子根比有的领子还粗，皮肉会从后领上、领口边戳出来。照这件衣服的领子量一圈，把脖子收进里头；领子以上的不动。 */
export function tuck(face: THREE.BufferGeometry, body: THREE.BufferGeometry, fitted = false): THREE.BufferGeometry {
  const [low, step, n, m, mid] = [1.36, .008, 36, 20, -.02]; const tight = new Float32Array(n * m).fill(9); const [cloth, index] = [body.getAttribute('position'), body.index!]; const [a, b, c, p] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const spot = (x: number, y: number, z: number) => { const j = Math.floor((y - low) / step); return j < 0 || j >= m ? -1 : j * n + (Math.floor((Math.atan2(x, z - mid) / (Math.PI * 2) + 1) * n) % n); };
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(cloth, index.getX(i)); b.fromBufferAttribute(cloth, index.getX(i + 1)); c.fromBufferAttribute(cloth, index.getX(i + 2)); if (Math.max(a.y, b.y, c.y) < low || Math.min(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z), Math.hypot(c.x, c.z)) > .14) continue; const k = Math.min(30, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .005));
    for (let u = 0; u <= k; u += 1) for (let v = 0; v <= k - u; v += 1) { p.copy(a).multiplyScalar(u / k).addScaledVector(b, v / k).addScaledVector(c, (k - u - v) / k); const at = spot(p.x, p.y, p.z); if (at >= 0) tight[at] = Math.min(tight[at], Math.hypot(p.x, p.z - mid)); }
  }
  const from = face.getAttribute('position'); const to = new Float32Array(from.count * 3);
  for (let i = 0; i < from.count; i += 1) {
    const [x, y, z] = [from.getX(i), from.getY(i), from.getZ(i)]; let room = 9; if (y < low + step * m) { const turn = Math.floor((Math.atan2(x, z - mid) / (Math.PI * 2) + 1) * n) % n; const row = Math.max(0, Math.floor((y - low) / step)); for (let j = Math.max(0, row - 1); j <= Math.min(m - 1, row + 1); j += 1) for (const d of [-1, 0, 1]) room = Math.min(room, tight[j * n + ((turn + d + n) % n)]); }
    const r = Math.hypot(x, z - mid); let k = room < 9 && r > room - .004 ? Math.max(.62, (room - .004) / r) : 1;
    // 新颈圈已经按领口收窄。中衣封顶的布片会把领口上方整圈误压细一截，只在领内收紧。
    if (fitted) k = mix(k, 1, THREE.MathUtils.smoothstep(y, 1.432, 1.475));
    to.set([x * k, y, mid + (z - mid) * k], i * 3);
  }
  // 后脑正中是贴图的接缝，两边的点各有各的法线，光头上看得出一道棱：同一个位置的归成一个
  const facing = face.getAttribute('normal'); const even = new Float32Array(from.count * 3); const sums = new Map<string, THREE.Vector3>(); const key = (i: number) => `${from.getX(i).toFixed(4)},${from.getY(i).toFixed(4)},${from.getZ(i).toFixed(4)}`;
  for (let i = 0; i < from.count; i += 1) { const k = key(i); const sum = sums.get(k) ?? new THREE.Vector3(); sums.set(k, sum.add(p.fromBufferAttribute(facing, i))); } for (let i = 0; i < from.count; i += 1) { p.fromBufferAttribute(facing, i); const all = a.copy(sums.get(key(i))!).normalize(); (p.dot(all) > .5 && from.getZ(i) < .03 ? all : p).toArray(even, i * 3); }
  const one = new THREE.BufferGeometry(); Object.entries(face.attributes).forEach(([name, value]) => one.setAttribute(name, value)); one.setAttribute('position', new THREE.BufferAttribute(to, 3)); one.setAttribute('normal', new THREE.BufferAttribute(even, 3)); one.setIndex(face.index); return one;
}
/** 披在背后的长发贴着衣服外面走：衣服各朝厚薄不同，头发是单独做的，扎进衣服里的地方往外挪。 */
export function drape(mane: THREE.BufferGeometry, body: THREE.BufferGeometry) {
  const [cell, tall, low, n, m] = [.025, .03, .8, 14, 24]; const back = new Float32Array(n * m); const cloth = body.getAttribute('position');
  const at = (x: number, y: number) => [Math.floor(x / cell) + n / 2, Math.floor((y - low) / tall)];
  for (let i = 0; i < cloth.count; i += 1) { const [cx, cy] = at(cloth.getX(i), cloth.getY(i)); for (let a = -1; a < 2; a += 1) for (let b = -1; b < 2; b += 1) { const [px, py] = [cx + a, cy + b]; if (px >= 0 && px < n && py >= 0 && py < m) back[py * n + px] = Math.min(back[py * n + px], cloth.getZ(i)); } }
  const from = mane.getAttribute('position'); const to = new Float32Array(from.count * 3);
  for (let i = 0; i < from.count; i += 1) { const [x, y, z] = [from.getX(i), from.getY(i), from.getZ(i)]; const [px, py] = at(x, y); const behind = z < -.03 && y < 1.44 && px >= 0 && px < n && py >= 0 && py < m ? back[py * n + px] - .012 : 0; const k = Math.min(1, Math.max(0, (1.44 - y) / .05)); to.set([x, y, behind < 0 && z > behind ? mix(z, behind + (z - behind) * .06, k) : z], i * 3); }
  return new THREE.BufferAttribute(to, 3);
}
/** late：嘉庆以后，公子的帽子换样子。 */
export function makeHero(cast: Cast, late = false) {
  const { hero, body: dressed, head } = cast; const { wide, slim } = shapeInfo(dressed); const spots = pivots(wide, slim); const group = new THREE.Group(); const body = new THREE.Group(); group.add(body);
  const bones = spots.map(() => new THREE.Bone()); bones.forEach((bone, i) => { const up = UP[i]; bone.position.copy(spots[i]); if (up >= 0) { bone.position.sub(spots[up]); bones[up].add(bone); } });
  /** 两位女生的专属衣装是顶点色的，已经裁好；仕女的裙子收一收腰身。穿衣、躲头发、握桨都认这一件。 */
  const tailored = !!dressed.kit.extra.wardrobe; const outfit = !tailored && (hero.id === 'lady' || hero.id === 'swords') ? fitDress(dressed.kit.parts.body, hero.id) : dressed.kit.parts.body;
  /** 手腕：平时跟着前臂，握橹时才单独转。 */ const palms = ([1, -1] as const).map((s, i) => palmOf(outfit, s, spots[4 + i * 2], wide)); const wrists = palms.map((palm, i) => { const bone = new THREE.Bone(); bone.position.copy(palm?.wrist ?? spots[4 + i * 2]).sub(spots[4 + i * 2]); bones[4 + i * 2].add(bone); bones.push(bone); return bone; }); body.add(bones[0]); body.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(bones);
  const own: Array<{ dispose: () => void }> = [skeleton]; if (outfit !== dressed.kit.parts.body) own.push(outfit);
  const hairColor = hero.id === 'girl' ? 0x916054 : hero.id === 'ranger' ? 0x514547 : 0x48404a;
  const cloth = tailored
    ? coat(new THREE.MeshStandardMaterial({ roughness: .76, vertexColors: true, side: THREE.DoubleSide }), 'wardrobe', { pixel: '#define FOLK_SELF', paint: [RIM(.20)] })
    : skinOf(dressed, 'hero', {}, hero.dye, handTint(hero));
  const lead = hero.id === 'girl' || hero.id === 'swords' ? hero.id : null;
  // 名字参与材质缓存键，避免两种眼形复用同一顶点程序。
  const portrait = lead ? `portrait-${lead}` : 'portrait';
  const face = faceOf(head, portrait, { vertex: lead ? [glance(lead), blink(lead, false)] : [GAZE] });
  const mane = maneOf(cast.hair, portrait, hairColor, lead ? { vertex: [blink(lead, true)] } : {});
  own.push(cloth, face, mane);
  /** 画影子图用的替身，不进画面。 */ const casters = new THREE.Group(); const night = ghost(); own.push(night);
  const wear = (geometry: THREE.BufferGeometry, material: THREE.Material) => { const one = new THREE.BufferGeometry(); one.index = geometry.index; for (const [from, to] of [['position', 'position'], ['normal', 'normal'], ['uv', 'uv'], ['color', 'color'], ['bone', 'skinIndex'], ['load', 'skinWeight'], ['sway', 'sway']]) if (geometry.getAttribute(from)) one.setAttribute(to, from === 'load' ? whole(geometry) : geometry.getAttribute(from)); const mesh = new THREE.SkinnedMesh(one, material); mesh.bind(skeleton, new THREE.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = material !== face && material !== shorn?.skin; mesh.receiveShadow = true; /* 脸给自己投影，脖子上会出一道道横纹 */ body.add(mesh); own.push(one); const thin = material === face || material === shorn?.skin ? slimmer(one) : one; if (thin !== one) own.push(thin); const dark = new THREE.SkinnedMesh(thin, night); dark.bind(skeleton, new THREE.Matrix4()); dark.frustumCulled = false; casters.add(dark); return one; };
  /** 身上那件：手上的点归手腕管；另备一份握住杆的手。 */
  const dress = (one: THREE.BufferGeometry) => {
    const bone = (outfit.getAttribute('bone') as THREE.BufferAttribute).clone(); palms.forEach((palm, i) => palm?.list.forEach((at) => bone.setX(at, 11 + i))); one.setAttribute('skinIndex', bone); const open = { position: one.getAttribute('position'), normal: one.getAttribute('normal') }; let shut: ReturnType<typeof clench> | null = null; const load = one.getAttribute('skinWeight') as THREE.BufferAttribute; let down: ReturnType<typeof letDown> | null = null;
    return (on: boolean) => { if (on && !shut) { shut = clench(outfit, palms.filter((palm) => palm !== null)); if (wide) for (const [i, palm] of palms.entries()) if (palm) tieBack(outfit, shut, i ? -1 : 1, [spots[3 + i * 2], spots[4 + i * 2], palm.wrist], palm.list); } if (on && !down && dressed.name === 'qing/pao') down = letDown(outfit, bone, load, [0, 1].map((i) => [spots[3 + i * 2], spots[4 + i * 2], palms[i]?.wrist ?? spots[4 + i * 2].clone().setY(.86)])); const now = on ? shut! : open; if (one.getAttribute('position') === now.position) return; one.setAttribute('position', now.position); one.setAttribute('normal', now.normal); one.setAttribute('skinIndex', on && down ? down.bones : bone); one.setAttribute('skinWeight', on && down ? down.loads : load); };
  };
  const shorn = cast.qing && !hero.female ? shaven(cast.qing, hero.id, head, outfit, cast.hair, late) : null;
  let grasp: (on: boolean) => void;
  if (shorn) {
    own.push(shorn.cloth, shorn.skin, shorn.strand); grasp = dress(wear(outfit, cloth)); wear(shorn.gear, shorn.cloth); wear(under(unshade(tuck(head.kit.parts.face, outfit, true)), shorn.hat), shorn.skin); if (shorn.lash) wear(shorn.lash, shorn.strand);
  } else {
    grasp = dress(wear(outfit, cloth));
    if (hero.hat && dressed.kit.parts.hat) wear(dressed.kit.parts.hat, cloth); else if (head.kit.parts.gear) { const gear = gearOf('hero'); own.push(gear); wear(head.kit.parts.gear, gear); }
    // 专属衣领按头模的颈围缝制，领内衬片不参与挤压脖子。
    wear(tailored ? head.kit.parts.face : tuck(head.kit.parts.face, outfit, true), face); wear(hem(head.kit.parts.mane), mane).setAttribute('position', drape(head.kit.parts.mane, outfit));
  }
  const [neck, arms, fores, thighs, shins] = [bones[2], [bones[3], bones[5]], [bones[4], bones[6]], [bones[7], bones[9]], [bones[8], bones[10]]]; const loose = wide ? .45 : .95; /** 清朝的长衫、旗袍窄，步子、抬脚都小些，不然小腿从后下摆戳出来。 */ const [stride, kick] = cast.qing ? [.66, .16] : [1, 1];
  // 在绑定后调整颈骨，让头、发饰和投影跟着走。颈根与长发保留原来的胸骨权重。
  const neckPose = dressed.kit.extra.neckPose as { drop: number; scale: number } | undefined;
  if (neckPose) {
    neck.position.y -= neckPose.drop;
    neck.scale.setScalar(neckPose.scale);
  } else if (dressed.name === 'people/man-tang') {
    // 唐代男子圆领比其他男装前领低约 46 毫米，其余高领不需要再降低。
    neck.position.y -= .031;
  } else if (hero.id === 'lady' && dressed.name === 'people/woman-tang') {
    neck.position.y -= .010;
  }
  /** 摇橹：先摆好身子，再把两手放到橹把上。胳膊挂在胸上，手的位置要换到胸的坐标里算。 */
  const [elbow, still] = [new THREE.Vector3(), new THREE.Quaternion()];
  const scull = (row: Rowing) => {
    const { beat, effort, low } = row; const push = Math.sin(beat) * effort; body.position.set(push * .08, -.8 * low, push * .07); const chest = bones[1]; chest.rotation.set(.31 + push * .07 + .58 * low, -.4 * (1 - low) - push * .08, 0); neck.rotation.set(-.2 - .28 * low, -chest.rotation.y * .8 - TOWARD * .62, 0);
    thighs[0].rotation.set(-.13, 0, .07); thighs[1].rotation.set(.12, 0, -.07); shins[0].rotation.x = .08; shins[1].rotation.x = .05; const back = chest.quaternion.clone().invert();
    const free = letGo(row); grasp(free < .5); const way = shaftAt(row).applyQuaternion(back);
    ([1, -1] as const).forEach((s, i) => {
      const k = 3 + i * 2; const palm = palms[i]; const hand = handAt(s, row).sub(body.position).sub(spots[1]).applyQuaternion(back).add(spots[1]); const guess = spots[k].clone().add(elbow.set(s * .1, -.2, .02)); const held = palm && hold(palm, s, hand, way, guess); const goal = held ? held.wrist.lerp(hand, free) : hand; const low = palm ? palm.wrist.clone().sub(spots[k + 1]) : spots[k + 1].clone().sub(spots[k]);
      reach(arms[i], fores[i], spots[k], goal, s, spots[k + 1].clone().sub(spots[k]).normalize(), spots[k].distanceTo(spots[k + 1]), palm ? low.length() : .27, low.normalize(), [1.15, -.1]);
      if (held) wrists[i].quaternion.copy(arms[i].quaternion).multiply(fores[i].quaternion).invert().multiply(held.turn).slerp(still, free);
    });
  };
  const step = (walked: number, pace: number, air = false, wet?: { k: number; go: number; beat: number; low: number }, row?: Rowing) => {
    body.position.set(0, 0, 0); body.rotation.x = 0; bones.forEach((bone) => bone.rotation.set(0, 0, 0)); shorn?.uGait.value.set(walked * 2.1, air || wet ? 0 : Math.min(1.6, pace));
    if (air) { thighs[0].rotation.x = -.42; thighs[1].rotation.x = .16; shins[0].rotation.x = .5; shins[1].rotation.x = .3; arms.forEach((arm, i) => { arm.rotation.set(wide ? -.12 : -.4, 0, (i ? -1 : 1) * (wide ? .22 : .5)); fores[i].rotation.x = wide ? -.05 : -.5; }); body.rotation.x = .06; }
    else {
      const go = Math.min(1, pace); const run = Math.max(0, pace - 1); const beat = walked * 2.1; const long = (.36 + .1 * run) * go * stride; // 穿着袍子，腿抬高了会戳出来
      [0, 1].forEach((i) => { const at = beat + i * Math.PI; thighs[i].rotation.x = Math.sin(at) * long - .04 * go; shins[i].rotation.x = Math.max(0, Math.cos(at + .5)) * (.34 + .12 * run) * go * kick; arms[i].rotation.x = -Math.sin(at) * (long / stride) * loose; fores[i].rotation.x = -(.10 + .22 * go + .7 * run) * (wide ? .3 : 1) - Math.max(0, Math.sin(at)) * .2 * go; });
      if (wide) fores.forEach((fore, i) => { fore.rotation.y = (i ? 1 : -1) * FOLD * (1 - go); }); // 宽袖站着时两手拢在身前
      bones[1].rotation.y = Math.sin(beat) * .07 * go; bones[0].rotation.y = -Math.sin(beat) * .05 * go; neck.rotation.y = -Math.sin(beat) * .05 * go; body.position.y = (Math.abs(Math.cos(beat)) - .5) * .034 * go; body.rotation.x = .03 * go + .07 * run;
    }
    if (row) { scull(row); return; } grasp(false);
    if (dressed.kit.extra.wardrobe === 'lolita' && !air && !wet) { arms[0].rotation.z = .105; arms[1].rotation.z = -.105; } // 裙撑宽过手腕，摆臂时留出裙摆的宽度
    if (!wet) return;
    // 不动时直着身子踩水，只露肩膀和头；往前游时放平身子，两臂往前伸、往两边划。
    const { k, go, beat, low } = wet; const lean = mix(.1, 1.3, go); const pull = (1 - Math.cos(beat)) / 2; body.rotation.x = mix(body.rotation.x, lean, k); body.position.y = mix(body.position.y, mix(-1.2, -.25, go) + Math.sin(beat) * mix(.025, .04, go) - low, k); body.position.z = -.8 * go * k; neck.rotation.x = -lean * .62 * k;
    arms.forEach((arm, i) => { const s = i ? -1 : 1; arm.rotation.x = mix(arm.rotation.x, mix(-.55, 0, go), k); arm.rotation.z = mix(0, s * mix(1.05 + Math.sin(beat) * .3, mix(2.6, 1, pull), go), k); fores[i].rotation.x = mix(fores[i].rotation.x, 0, k); });
    thighs.forEach((leg, i) => { const s = i ? -1 : 1; leg.rotation.x = mix(leg.rotation.x, Math.sin(beat * 2 + i * Math.PI) * mix(.35, .12, go), k); leg.rotation.z = s * mix(.1, .42 * (1 - pull), go) * k; shins[i].rotation.x = mix(shins[i].rotation.x, mix(.5, .2 + .5 * pull, go), k); });
  };
  step(0, 0); return { group, body, casters: casters as THREE.Group | undefined, step, dispose: () => { own.forEach((one) => one.dispose()); group.removeFromParent(); } };
}

// ---------- 行人 ----------
/** 走路的动作放在显卡里算：每人一个步子的相位、幅度和肤色深浅。 */
const WALK_HEAD = `attribute vec4 bone; attribute vec4 load; attribute vec4 gait; uniform vec3 uPivot[11]; uniform float uLoose, uFold, uHold, uShin, uJoin, uDrop, uVary, uGlance; varying float vTone;
  ${TOWN}
  /** gait：步子走到哪、迈多大、肤色深浅、在做什么（整数：1 看货 2 说话 3 锄地）加每人自己的一个小数。 */
  float own(float k) { return fract(fract(gait.w) * k); } float doing(float n) { return abs(floor(gait.w) - n) < .5 ? 1.0 - gait.y : 0.0; }
  vec3 tip(vec3 p, vec3 o, float a) { float c = cos(a), s = sin(a); vec3 q = p - o; return o + vec3(q.x, c * q.y - s * q.z, s * q.y + c * q.z); }
  /** 宽袖垂在小臂底下的那一片有多深（负数）：小臂往下放的时候它照旧往下垂，不跟着转，不然袖角会朝背后戳出去。 */
  float hung(int i) { vec3 q = position - uPivot[i]; return uDrop > 0.0 ? min(0.0, q.y + .32 * q.z + .05) : 0.0; }
  vec3 bent(int i, vec3 p, float k) {
    float way = i == 5 || i == 6 || i == 9 || i == 10 ? 3.14159 : 0.0; float s = sin(gait.x + way), go = gait.y * (.86 + .28 * own(31.0));
    if (i == 8 || i == 10) p = tip(p, uPivot[i] * k, max(0.0, cos(gait.x + way + .5)) * uShin * go); if (i >= 7) p = tip(p, uPivot[i == 8 ? 7 : i == 10 ? 9 : i] * k, (s * .38 - .04) * go); else {
    bool left = i == 3 || i == 4; float talk = doing(2.0), buy = doing(1.0), hoe = doing(3.0), free = 1.0 - uHold; // 说话、指货的是哪只手，各人不同
    if (cutOf()==7. && left) {
      // 杖身和左手共用前臂骨。靠肩的一侧向掌心收，袖口和手指平滑过渡。
      float staff = smoothstep(.162,.195,position.x)*(1.-smoothstep(.243,.29,position.z));
      p.x -= .038*staff*k; p.z += .023*staff*k;
      p.y+=k*.033*max(0.,sin(gait.x))*go;
      p.z+=k*.103*cos(gait.x)*go;
    } else {
    float call = motion(4.0)*wave();
    float lift = free * ((own(3.0) < .5) == left ? talk * (.55 + .45 * sin(gait.x * 1.7)) + buy * (.28+.55*wave()) + call*.74 : 0.0); float join = free * step(own(1.0), uJoin) * (1.0 - step(.01, talk + buy + motion(4.0)));
    if (i == 4 || i == 6) { float f = (i == 4 ? -1.0 : 1.0) * mix(uFold * uHold, .46, join), c = cos(f), n = sin(f); vec3 o = uPivot[i] * k, q = p - o; p = o + vec3(c * q.x + n * q.z, q.y, c * q.z - n * q.x);
      float low = hung(i), turn = (-.08 - .2 * go) * uLoose * (1.0 - join) + uDrop * free * (1.0 - join) * (.75 + .4 * own(7.0)) - lift * (uDrop > 0.0 ? .8 : 1.15) + join * (.18 + (left ? -.12 : .12)); vec3 whole = tip(p, o, turn);
      p = mix(mix(whole, p, smoothstep(0.0, .12, -low)), tip(p - vec3(0.0, low, 0.0), o, turn) + vec3((i == 4 ? -.26 : .26) * max(low, -.35) * clamp(turn * 1.6, 0.0, 1.0), low, 0.0), k); }
    if (i >= 3) p = tip(p, uPivot[left ? 3 : 5] * k, -s * .36 * go * uLoose * (1.0 - join * .8) + (own(13.0) - .5) * uVary - lift * .12 - hoe * (.45 + .4 * sin(gait.x * 1.6 + .5)));
    if (i == 2) { float a = cutOf()==8. ? watch() : ((own(5.0) - .5) * .5 + .2 * sin(gait.x * .3 + own(23.0) * 6.3)) * uGlance, c = cos(a), n = sin(a); vec3 o = uPivot[2] * k, q = p - o; p = o + vec3(c * q.x + n * q.z, q.y, c * q.z - n * q.x); p = tip(p, o, (own(11.0) - .4) * .16 * uGlance + buy * (.19+.11*wave()) + hoe * .2 + talk*.061*sin(2.4*gait.x) + .05*call); }
    float bow = max(town.y,0.)*.028 + call*.058 + buy * (.03 + .07 * own(29.0)) + hoe * (.26 + .2 * sin(gait.x * 1.6)); if (bow > 0.0 && i > 0) p = tip(p, uPivot[0] * k, bow); } } return p; }
  vec3 posed(vec3 p, float k) { return (bent(int(bone.x + .5), p, k) * load.x + bent(int(bone.y + .5), p, k) * load.y + bent(int(bone.z + .5), p, k) * load.z + bent(int(bone.w + .5), p, k) * load.w) / dot(load, vec4(1.0)); }`;
const WALK: Array<[string, string]> = [['#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(posed(objectNormal, 0.0)); vTone = gait.z;'], ['#include <begin_vertex>', 'vec3 transformed = townShape(posed(tailor(position), 1.0)); transformed.y += (abs(cos(gait.x)) - .5) * .03 * gait.y;']];
// 只有脸、睫毛才需要随时间计算表情；投影和衣服保留简化骨架。
export function expressive(head: string, vertex: Array<[string,string]>, lashes: boolean): Extra {
  const pose: [string,string] = [vertex[1][0], vertex[1][1].replace('tailor(position)', 'expression(position)')];
  return { head: head + expression(lashes), vertex: [vertex[0], pose, ...(lashes ? [] : [GAZE_NPC])], tone: true };
}
export type Stroller = { kind: Folk; as?: string; identity?: object; x: number; y: number; z: number; way: number; size: number; phase: number; /** 迈多大的步子：0 站着，1 走着。 */ go: number; /** 站着在做什么：0 没事，1 看货，2 说话，3 锄地，店主另由 as 标识。 */ doing: number; /** 清朝那一套画法认这个。 */ moving?: boolean; /** 衣服颜色。 */ robe: number; color: number; look: number; /** 画完以后填：影子进了影子图。 */ real?: boolean };
export function makeCrowd(cast: Cast, most: number) {
  if (cast.qing) return makeQingCrowd(cast.qing, cast.hair, most);
  /** 近处的人在影子图里的替身：用省面的身子，位置和步子跟正身共用。 */ const casters = new THREE.Group();
  const group = new THREE.Group(); const own: Array<{ dispose: () => void }> = []; /** 手里没东西、不甩手的人里，拢着袖子的占几成。 */ const joins: Partial<Record<Folk, number>> = { monk: .65, elder: 0, man: .19, woman: .29, student: .32 }; type Row = { town: THREE.InstancedBufferAttribute; gait: THREE.InstancedBufferAttribute; meshes: THREE.InstancedMesh[]; dyed: THREE.InstancedMesh; dark: THREE.InstancedMesh[]; n: number; room: number }; const rows = new Map<string, Row>();
  const [turn, spot, spin, scale, up] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
  const copy = (geometry: THREE.BufferGeometry) => { const one = new THREE.InstancedBufferGeometry(); one.index = geometry.index; Object.entries(geometry.attributes).forEach(([name, value]) => one.setAttribute(name, value)); return one; };
  // 同款衣服和脸型有很多种搭配，按需创建实例缓冲，离开视野再回来时复用。
  const buildRows = new Map<string, () => Row>();
  const rowFor = (key: string) => {
    const known = rows.get(key);
    if (known) return known;
    const row = buildRows.get(key)!();
    rows.set(key, row);
    buildRows.delete(key);
    return row;
  };
  const clothes = new Map<Folk, string[]>();
  const prepared = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  const combed = (shape: THREE.BufferGeometry, bare: boolean) => {
    if (bare) return hem(shape, true);
    let result = prepared.get(shape);
    if (!result) { result = hem(shape); prepared.set(shape, result); }
    return result;
  };
  for (const [kind, { body: primary, outfits, heads, manes, tint: ink }] of Object.entries(cast.folk) as Array<[Folk, NonNullable<Cast['folk'][Folk]>]>) {
    const options = [primary, ...(outfits ?? [])];
    clothes.set(kind, options.map(body => body.name));
    for (const [outfit, body] of options.entries()) {
      const { wide, slim } = shapeInfo(body); const uniforms = { uPivot: { value: pivots(wide, slim) }, uFold: { value: wide && kind !== 'maid' ? FOLD : 0 }, uJoin: { value: wide ? joins[kind] ?? 0 : 0 }, uDrop: { value: wide ? .72 : 0 }, uVary: { value: ({ maid: .2, official: .12, consort: .1, eunuch: 0, guard: 0, warden: 0, porter: 0, farmer: 0 } as Partial<Record<Folk, number>>)[kind] ?? .22 }, uGlance: { value: kind === 'guard' || kind === 'warden' ? .45 : 1 }, uHold: { value: HELD.includes(kind) ? 1 : 0 }, uShin: { value: body.name.endsWith('-duan') || (kind === 'man' && body.name.endsWith('#2')) || kind === 'porter' || kind === 'farmer' || kind === 'guard' || kind === 'warden' ? .62 : .34 }, uLoose: { value: HELD.includes(kind) ? 0 : kind === 'guard' || kind === 'warden' || kind === 'farmer' || kind === 'elder' ? .15 : wide ? .45 : 1 } };
      const moves: Extra = { head: WALK_HEAD, vertex: WALK, tone: true }; const paint = <M extends THREE.Material>(material: M) => { const before = material.onBeforeCompile; material.onBeforeCompile = (shader, renderer) => { Object.assign(shader.uniforms, uniforms); before.call(material, shader, renderer); }; own.push(material); return material; };
      const fair = kind === 'woman' || kind === 'maid' || kind === 'consort';
      const fabric = new Map<number, THREE.Material>();
      const clothFor = (k: number) => {
        const used = fabric.get(k);
        if (used) return used;
        const tint = fleshOf(heads[k]).clone();
        if (fair) tint.multiply(rosy(heads[k]));
        tint.setRGB(tint.r/HAND.r, tint.g/HAND.g, tint.b/HAND.b);
        // 与 people.py 的 bare_hand 基色一致，再按各人的面部肤色着色。
        tint.multiplyScalar(fair ? 1/1.1 : 1/.95);
        const material = paint(skinOf(body, 'walk-cloth', moves, undefined, tint));
        fabric.set(k, material);
        return material;
      };
      // 抬起宋人巾帽前沿，后幅仍压在脑后。主角和其他服饰共享的原网格保持不动。
      const hatOf = (far: string) => {
        const source = body.kit.parts[`hat${far}`];
        if (!source || !body.name.startsWith('people/man-song') || body.name.endsWith('#2')) return source;
        const cap = source.clone();
        own.push(cap);
        const at = cap.getAttribute('position');
        for (let j=0; j<at.count; j++) {
          const front = THREE.MathUtils.smoothstep(at.getZ(j), -.096, .04);
          const rim = 1 - THREE.MathUtils.smoothstep(at.getY(j), 1.636, 1.78);
          at.setY(j, at.getY(j) + .024 * front * rim);
        }
        return cap;
      };
      const hats: Record<string, THREE.BufferGeometry | undefined> = { '': hatOf(''), '~far': hatOf('~far') };
      const faces = heads.map((head) => { const face = paint(faceOf(head, 'walk', expressive(WALK_HEAD, WALK, false))); if (fair) face.color.copy(rosy(head)); return face; });
      const manesMat = heads.map(head => paint(maneOf(cast.hair, 'walk', head.name === 'heads/npc-f3' ? 0xa49b91 : ink, expressive(WALK_HEAD, WALK, true))));
      const gear = kind === 'woman' || kind === 'maid' ? paint(gearOf('walk', moves)) : null;
      const joined = (far: string) => {
        const suit=sew(body,far);
        if (suit!==body.kit.parts['body'+far]) own.push(suit);
        const parts = [suit, hats[far]].filter((piece): piece is THREE.BufferGeometry => !!piece); if (parts.length < 2) return parts[0]; const one = mergeGeometries(parts)!; own.push(one); return one; };
      const night = paint(ghost()); { const before = night.onBeforeCompile; night.onBeforeCompile = (shader, renderer) => { before.call(night, shader, renderer); shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${WALK_HEAD}`).replace(...WALK[1]); }; night.customProgramCacheKey = () => 'walk-ghost'; } const light = joined('~far');
      for (const far of ['', '~far']) { const suit = far ? light : joined(far); const room = far ? most : Math.min(10, most); const fine = far || '~mid'; heads.forEach((head, k) => {
        buildRows.set(`${kind}|${outfit}|${k}|${far}`, () => {
          const town = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage); const gait = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4); gait.setUsage(THREE.DynamicDrawUsage); const meshes: THREE.InstancedMesh[] = []; const add = (geometry: THREE.BufferGeometry, material: THREE.Material) => { const shape = copy(geometry); shape.setAttribute('gait', gait); shape.setAttribute('town', town); const mesh = new THREE.InstancedMesh(shape, material, room); mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh); own.push(mesh, shape); meshes.push(mesh); return mesh; };
          const dyed = add(suit, clothFor(k)); dyed.setColorAt(0, new THREE.Color(1, 1, 1));
          const steppe = outfit !== 0 || cast.dress !== 'yuan' ? undefined : kind === 'man' || kind === 'student' ? ([1.650, 0] as const) : kind === 'consort' ? ([1.620, .22] as const) : undefined;
          const hat = (kind === 'elder' || HATTED.includes(kind)) ? hats[far] : undefined;
          add(under(tuck(head.kit.parts[`face${fine}`], body.kit.parts.body), hat, .005), faces[k]);
          const long = manes[k].kit.parts[`mane${fine}`];
          const strands = long && (kind === 'consort' ? cast.dress !== 'yuan' : kind === 'woman' && cast.dress === 'tang') ? shorten(long) : long && steppe ? inside(long, steppe[0], steppe[1]) : long;
          if (strands) add(under(combed(strands, !!hat && HATTED.includes(kind)), hat), manesMat[k]);
          if (gear && !far && !steppe && head.kit.parts['gear~mid']) add(head.kit.parts['gear~mid'], gear);
          const dark = far ? [] : [light, head.kit.parts['face~far'] && slimmer(head.kit.parts['face~far']), manes[k].kit.parts['mane~far']].filter(Boolean).map((geometry) => { const shape = copy(geometry); shape.setAttribute('gait', gait); shape.setAttribute('town', town); const mesh = new THREE.InstancedMesh(shape, night, 1); mesh.instanceMatrix = dyed.instanceMatrix; mesh.count = 0; mesh.frustumCulled = false; casters.add(mesh); own.push(shape); return mesh; });
          return { town, gait, meshes, dyed, dark, n: 0, room };
        });
      }); }
    }
  }
  // 女子的头饰是单独一份画法，等第一位走近才造就要当场编译，卡住零点几秒：先造一排空的，进城时跟着一起编好。
  for (const kind of ['woman', 'maid'] as const) {
    const k = cast.folk[kind]?.heads.findIndex((head) => head.kit.parts['gear~mid']) ?? -1;
    if (k < 0) continue;
    rowFor(`${kind}|0|${k}|`).meshes.forEach((mesh) => { mesh.userData.soon = true; });
    break;
  }
  const tint = new THREE.Color(); const facesInStreet = streetFaces(), cutsInStreet = streetFaces(1.85);
  const names = new Map(Object.values(cast.folk).map(set => [set, set!.heads.map(h => h.name)] as const));
  const extras = makeTownGear(group, most); own.push(extras);
  const traits = new Float32Array(4);
  /** 十三米以内用细的，远处用省面的。 */
  const draw = (folks: Stroller[], me: { x: number; z: number }) => {
    rows.forEach((row) => { row.n = 0; });
    extras.begin(); facesInStreet.begin(); cutsInStreet.begin();
    for (const one of folks) { const set = cast.folk[one.kind]; if (!set) continue; const k = facesInStreet.choose(one, names.get(set)!, faceIndex(one, set.heads.length));
      const pool = clothes.get(one.kind)!;
      const outfit = pool.length < 2 ? 0 : cutsInStreet.choose(one, pool, outfitIndex(one, pool.length));
      const near = Math.hypot(one.x - me.x, one.z - me.z) < 13; let row = rowFor(`${one.kind}|${outfit}|${k}|${near ? '' : '~far'}`)!; if (!near && hidden(one.x, one.z)) continue; /* 先把那一排造好再跳过，转头看见他时不用现造 */ if (row.n >= row.room) row = rowFor(`${one.kind}|${outfit}|${k}|~far`)!; if (row.n >= row.room) continue; const i = row.n; row.n += 1; one.real = row.dark.length > 0; turn.compose(spot.set(one.x, one.y, one.z), spin.setFromAxisAngle(up, one.way), scale.setScalar(one.size)); row.meshes.forEach((mesh) => mesh.setMatrixAt(i, turn)); row.dyed.setColorAt(i, tint.setHex(one.robe));
      dressPerson(traits, one, set.heads[k].name.slice(6));
      if (near) extras.place(one, traits, turn, pool[outfit], one.go);
      row.town.set(traits, i * 4);
      row.gait.setXYZW(i, one.phase, one.go, .86 + one.look * .21, streetPose(one)); }
    extras.end();
    rows.forEach((row) => { row.town.needsUpdate = true; row.gait.needsUpdate = true; row.meshes.forEach((mesh) => { mesh.count = row.n; mesh.visible = row.n > 0; mesh.instanceMatrix.needsUpdate = true; }); row.dark.forEach((mesh) => { mesh.count = row.n; mesh.visible = row.n > 0; }); if (row.dyed.instanceColor) row.dyed.instanceColor.needsUpdate = true; });
  };
  return { group, casters, draw, dispose: () => { own.forEach((one) => one.dispose()); group.removeFromParent(); casters.removeFromParent(); } };
}
