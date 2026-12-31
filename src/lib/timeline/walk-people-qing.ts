/** 清朝（乾隆中后期）的人：谁穿哪件衣服、戴什么、拿什么、染什么颜色，和满街一起走动的画法。
 *  衣服、帽子由 scripts/walk/blender/people_qing.py、qing_gear.py 做，补子由 scripts/walk/qing_deco.py 画，放在 public/walk/qing。依据见 docs/清代人物依据.md。
 *  一件衣服几种人合穿；脸直接用 heads 里现成的，剃过的头皮、留的那块头发按位置画上去，换了新脸也照样能用。形象都是示意。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadKit, type Kit } from './walk-kit';
import { dressPerson, MEN, outfitIndex, streetFaces, streetPose, TOWN, WOMEN } from './walk-town';
import { dresses, menswear, sew } from './walk-town-dress';
import { makeTownGear } from './walk-town-gear';
import { hidden } from './walk-gaze';
import { TOWN_CLOTH, TOWN_DYE } from './walk-town-cloth';
import { expressive, faceOf, figure, maneOf, pivots, tuck, type Figure, type Folk, type Stroller } from './walk-people';
import { FLESH, PART, TINGE, weave } from './walk-cloth';
import { ghost, slimmer } from './walk-shade';
import { coat } from './walk-skin';

export type QingRole = 'civil' | 'military' | 'missionary' | 'eunuch' | 'guard' | 'yellow' | 'banner' | 'sentry' | 'maid' | 'consort' | 'dame'
  | 'bannerman' | 'bannerwoman' | 'scholar' | 'worker' | 'hanwoman' | 'vendor' | 'porter' | 'farmer' | 'elder' | 'boy' | 'girl' | 'lama' | 'monk' | 'player' | 'playerlady'
  /** 晚清王府里的：王爷，福晋（光绪中期以后戴大拉翅；同治、光绪前期梳架子头），王府护卫，仆妇。太监用 eunuch。 */ | 'prince' | 'fujin' | 'fujinearly' | 'houseguard' | 'servant';

// ---------- 颜色 ----------
/** 八旗：甲的颜色、镶边的颜色。镶黄、镶白、镶蓝镶红边，镶红镶石青边（《皇朝礼器图式》卷十三，骁骑胄、骁骑甲）。 */
const [YELLOW, WHITE, RED, BLUE, NAVY] = [0xc9962c, 0xd6d2c6, 0xa3302a, 0x2f4f8a, 0x2a3450];
export const BANNERS = [
  { name: '镶黄旗', main: YELLOW, second: RED }, { name: '正黄旗', main: YELLOW, second: YELLOW }, { name: '正白旗', main: WHITE, second: WHITE }, { name: '镶白旗', main: WHITE, second: RED },
  { name: '正红旗', main: RED, second: RED }, { name: '镶红旗', main: RED, second: NAVY }, { name: '正蓝旗', main: BLUE, second: BLUE }, { name: '镶蓝旗', main: BLUE, second: RED },
];
/** 哪儿的兵算哪一旗：默认隔六十米换一旗。清代北京内城八旗各守一方，城建好以后把这个换成按城门算的（返回 BANNERS 里第几个）。 */
export const post: { bannerAt: (x: number, z: number) => number } = { bannerAt: (x, z) => Math.abs(Math.round(x / 60) * 3 + Math.round(z / 60) * 5) % 8 };
const PLAIN = [0x4a6076, 0x6c7680, 0x5d5a52, 0x7a6a55, 0x3c4a60, 0x8a8f8c, 0x59483c]; // 青、灰、蓝、褐：平民多穿素布
const SILK = [0x3f5f8a, 0x5a4a6e, 0x6a4030, 0x47705f, 0x7c7f86, 0x8a6a3c];

// ---------- 谁是什么样 ----------
type Look = {
  /** 哪件衣服；带 people/ 的是原来就有的。 */ body: string; female?: boolean;
  /** 脸用哪几张。 */ heads: string[];
  /** 头上身上的东西；数组里再套数组是几样里挑一样。 */ gear?: Array<string | string[]>;
  /** 头皮：shave 剃发留辫，comb 女子梳头，bald 光头。 */ scalp: 'shave' | 'comb' | 'bald';
  main: number[]; second: number[]; /** 贴哪一格补子、团花，和颜色一一对着；没有就是 -1。 */ deco?: number[];
  /** 穿绸缎：官员、宫里人、旗人男女（含有钱的买卖人）、戏衣；不写就是棉布麻布——平民、脚夫、小贩、旗兵，喇嘛的毛呢也照素面画，没有团花。 */ silk?: boolean; /** 胡子头发染成什么颜色。 */ hair?: number; /** 小孩：身高几成、头放大几成。 */ size?: number; head?: number;
  /** 胳膊摆多大，小腿抬多高，步子多大（穿长袍的迈小步，不然袍子撑成帐篷）。 */ swing?: number; shin?: number; stride?: number;
};
const CORAL = 0xb3261c; const LAPIS = 0x24407e;
export const LOOKS: Record<QingRole, Look> = {
  // 顶子：一二品珊瑚、三品蓝宝石、四品青金石。补子：文一品仙鹤、二品锦鸡，武二品狮、四品虎。
  civil: { body: 'gua', silk: true, heads: MEN, gear: ['liang', 'chao'], scalp: 'shave', main: [0x33507e, 0x6a3a2c, 0x2c4468], second: [CORAL, CORAL, CORAL], deco: [0, 1, 0], swing: .35 },
  military: { body: 'gua', silk: true, heads: ['guard', 'npc-m3', 'npc-m6', 'npc-m4'], gear: ['liang', 'chao', 'ling'], scalp: 'shave', main: [0x2c4468, 0x33507e], second: [CORAL, LAPIS], deco: [2, 3], swing: .4 },
  missionary: { body: 'gua', silk: true, heads: ['elder'], gear: ['liang'], scalp: 'shave', main: [0x3a4a66], second: [0x2a4a9a], hair: 0x9c978e, swing: .35 },
  eunuch: { body: 'pao', silk: true, heads: ['npc-m1', 'npc-m2', 'npc-m4'], gear: ['liang'], scalp: 'shave', main: [0x3f5674, 0x5a6470, 0x54404e, 0x3f5674], second: [0xa87a34], swing: .25 },
  guard: { body: 'ma', silk: true, heads: ['guard', 'npc-m3', 'npc-m6', 'npc-m4'], gear: ['liang', 'ling', 'dao'], scalp: 'shave', main: [0x3a5478, 0x4a5a6a], second: [0x2a3450], swing: .3 },
  yellow: { body: 'ma', silk: true, heads: ['npc-m3', 'guard', 'npc-m6', 'npc-m2'], gear: ['liang', 'ling', 'dao'], scalp: 'shave', main: [0x33507e], second: [0xd9a628], swing: .3 },
  banner: { body: 'jia', heads: ['guard'], gear: ['kui', 'mao'], scalp: 'shave', main: BANNERS.map((one) => one.main), second: BANNERS.map((one) => one.second), swing: .12 },
  // 守城门、宫门的旗兵：平日没查到明文，按石青马褂、藤编凉帽、挂腰刀画，不戴花翎；布甲留给大阅的样子。示意
  sentry: { body: 'ma', heads: ['guard', 'npc-m3', 'npc-m6', 'npc-m4'], gear: ['teng', 'dao'], scalp: 'shave', main: [0x3f5674, 0x4a5a6a, 0x46586c], second: [0x2a3450], swing: .12 },
  maid: { body: 'qi', silk: true, female: true, heads: ['npc-f4', 'npc-f1', 'npc-f2', 'npc-f6'], gear: ['erba', 'hua', 'longhua'], scalp: 'comb', main: [0x5f8a78, 0x7a92a4, 0x5f8a78], second: [0x33475a], swing: .4 },
  consort: { body: 'qi', silk: true, female: true, heads: ['npc-f2', 'npc-f5', 'npc-f1'], gear: ['guanxia', 'shu', 'chaonv', 'longhua'], scalp: 'comb', main: [0xc9922c, 0xb8862c], second: [0x26304e], deco: [4, 4], swing: .2 },
  dame: { body: 'qi', silk: true, female: true, heads: ['npc-f2', 'npc-f1', 'npc-f6', 'npc-f5'], gear: ['erba', 'zhu', 'longhua'], scalp: 'comb', main: [0xa8485a, 0x4a6f94, 0x7f5f8f, 0x3f7a70], second: [0x26304e, 0x1f2638], deco: [5, 5, 5, 5], swing: .2 },
  bannerman: { body: 'ma', silk: true, heads: MEN, gear: [['guapi', 'liang']], scalp: 'shave', main: SILK, second: [0x2a3450, 0x3a3036, 0x5a3a2c, 0x33424a], swing: .8 },
  bannerwoman: { body: 'qi', silk: true, female: true, heads: WOMEN, gear: ['erba', ['hua', 'zhu'], 'longhua'], scalp: 'comb', main: [0x5f7f9c, 0x8f5a66, 0x6f8a68, 0x8a7a9c, 0xa88a5c], second: [0x26304e, 0x3a2a3a, 0x24403c], swing: .5 },
  scholar: { body: 'pao', heads: MEN, gear: ['guapi'], scalp: 'shave', main: [0x5d7488, 0x7d8288, 0x3f5a72, 0x6d6456, 0x8f9a9c], second: [0x1f2024], swing: .7 },
  worker: { body: 'duan', heads: ['porter', 'npc-m3', 'guard'], gear: [['dou', 'bare', 'bare']], scalp: 'shave', main: PLAIN, second: [0x4a5058, 0x6a6252, 0x39424e], swing: 1, shin: .6 },
  hanwoman: { body: 'ao', female: true, heads: WOMEN, gear: ['ji'], scalp: 'comb', main: [0x6f93a8, 0xa8646a, 0x7a9a78, 0xb99a62, 0x8a78a0], second: [0xcfc6b2, 0x8a3a3a, 0x3f5a6a, 0xb9b4a4], swing: .5 },
  vendor: { body: 'duan', heads: ['porter', 'npc-m1', 'npc-m5', 'npc-m2'], gear: ['pan', ['dou', 'guapi']], scalp: 'shave', main: PLAIN, second: [0x4a5058, 0x39424e], swing: .25, shin: .55 },
  porter: { body: 'duan', heads: ['porter', 'npc-m2', 'npc-m6', 'npc-m4'], gear: ['tiao', ['dou', 'bare']], scalp: 'shave', main: PLAIN, second: [0x4a5058, 0x6a6252], swing: .7, shin: .62 },
  farmer: { body: 'duan', heads: ['porter', 'npc-m3', 'npc-m6', 'npc-m5'], gear: ['dou'], scalp: 'shave', main: PLAIN, second: [0x6a6252, 0x4a5058], swing: 1, shin: .62 },
  elder: { body: 'ma', heads: ['elder'], gear: ['guapi', 'zhang'], scalp: 'shave', main: [0x6a6c70, 0x5a5044, 0x4f5f6a], second: [0x3a3f48, 0x4a3a30], hair: 0xd8d2c4, swing: .12 },
  boy: { body: 'duan', heads: ['npc-boy'], gear: ['bare'], scalp: 'shave', main: [0x9a3a34, 0x3f6a8a, 0x5f8a5a, 0xb08a3c], second: [0x3a4456, 0x5a5248], size: .68, head: 1.27, swing: 1, shin: .6 },
  girl: { body: 'ao', female: true, heads: ['npc-girl'], gear: ['zhuaji'], scalp: 'comb', main: [0xb04a4a, 0xc08a4a, 0x5f8fa0], second: [0x4f6a56, 0x7a4a56], size: .68, head: 1.27, swing: .9 },
  lama: { body: 'lama', heads: ['monk'], gear: ['lamahat', 'beads'], scalp: 'bald', main: [0x7a2a24, 0x6a2420], second: [0xb8862c], swing: .3 },
  monk: { body: 'people/monk', heads: ['monk'], scalp: 'bald', main: [0x8a7a5c, 0x6f6a5e, 0x7d6a4c], second: [0x5f4526], swing: .2 },
  // 晚清王府（docs/清代人物依据.md「晚清王府」）。王爷：石青补褂，五爪金龙四团，红宝石顶，不戴花翎；护卫：二等以上花翎，三等蓝翎
  prince: { body: 'gua', silk: true, heads: ['npc-m2'], gear: ['liang', 'chao'], scalp: 'shave', main: [0x2c4468, 0x33507e], second: [0xa3142a], deco: [6, 6], swing: .3 },
  fujin: { body: 'chang', silk: true, female: true, heads: ['npc-f2', 'npc-f5', 'npc-f1'], gear: ['lachi', 'longhua'], scalp: 'comb', main: [0x7f5f8f, 0x3f7a70, 0xa8485a, 0x4a6f94], second: [0x26304e, 0x1f2638], deco: [5, 5, 5, 5], swing: .2 },
  fujinearly: { body: 'chang', silk: true, female: true, heads: ['npc-f2', 'npc-f5', 'npc-f1'], gear: ['jiazi', 'longhua'], scalp: 'comb', main: [0x4a6f94, 0xa8485a, 0x7f5f8f, 0x3f7a70], second: [0x26304e, 0x1f2638], deco: [5, 5, 5, 5], swing: .2 },
  houseguard: { body: 'ma', silk: true, heads: ['guard', 'npc-m3', 'npc-m6', 'npc-m4'], gear: ['liang', ['ling', 'lanling', 'lanling'], 'dao'], scalp: 'shave', main: [0x4a5a6a, 0x3a5478], second: [0x2a3450], swing: .3 },
  servant: { body: 'qi', female: true, heads: ['npc-f1', 'npc-f2'], gear: ['ji'], scalp: 'comb', main: [0x4a5f78, 0x5c6a72, 0x3f5266], second: [0x2a3036, 0x26303a], swing: .4 },
  // 戏装本来就从明朝衣冠变来，借明朝官员、女子的衣服穿
  player: { body: 'people/official-ming', silk: true, heads: ['npc-m2', 'npc-m1'], scalp: 'bald', main: [0xa3302a, 0x2f4f8a], second: [0], swing: 0 },
  playerlady: { body: 'people/woman-ming', silk: true, female: true, heads: ['npc-f2', 'npc-f5', 'npc-f1'], gear: ['ji'], scalp: 'comb', main: [0xc27a86, 0x6f9aae], second: [0], swing: 0 },
};
/** 走来走去的每一种人，在清朝是哪几种，各占多少。 */
const CROWD: Partial<Record<Folk, Array<[QingRole, number]>>> & { man: Array<[QingRole, number]> } = {
  man: [['bannerman', 27], ['scholar', 26], ['worker', 26], ['vendor', 10], ['boy', 11]], woman: [['bannerwoman', 42], ['hanwoman', 46], ['girl', 12]], porter: [['porter', 1]], guard: [['sentry', 1]], monk: [['monk', 7], ['lama', 3]], elder: [['elder', 1]], farmer: [['farmer', 1]],
  warden: [['guard', 92], ['yellow', 8]], official: [['civil', 56], ['military', 42], ['missionary', 2]], eunuch: [['eunuch', 1]], maid: [['maid', 1]], consort: [['consort', 45], ['dame', 55]], student: [['scholar', 1]],
};
const [FOLKS, SHOP] = [Object.keys(CROWD) as Folk[], { man: 'scholar', woman: 'hanwoman' } as Partial<Record<Folk, QingRole>>];
/** 同一个人每回都一样：luck 0–1。店家不能是小孩。 */
export function roleOf(kind: Folk, luck: number, as?: string): QingRole {
  if (as === 'shop' && SHOP[kind]) return luck < .5 ? SHOP[kind]! : kind === 'man' ? 'worker' : 'bannerwoman';
  const list = CROWD[kind] ?? CROWD.man; let left = luck * list.reduce((sum, [, n]) => sum + n, 0); for (const [role, n] of list) { left -= n; if (left < 0) return role; } return list[0][0];
}

// ---------- 下载 ----------
export type QingSet = { wardrobe?: Record<string, Figure[]>; bodies: Record<string, Figure>; heads: Record<string, Figure>; gear: Kit; deco: THREE.Texture };
let deco: Promise<THREE.Texture | null> | null = null;
const file = (body: string) => (body.includes('/') ? body : `qing/${body}`);
/** 这一步用得着的衣服、脸和箱子里的东西；缺一样就返回 null，街上退回方块人。戏班的人另要。 */
/** 所有要用到的衣服和脸，单测拿来查文件在不在。 */
export const QING_FILES = [...new Set(Object.values(LOOKS).flatMap(({ body, heads }) => [file(body), ...heads.map((name) => `heads/${name}`)]))];
export async function loadQing(kinds: Folk[], more: QingRole[] = []): Promise<QingSet | null> {
  const roles = [...new Set([...kinds.flatMap((kind) => (CROWD[kind] ?? CROWD.man).map(([role]) => role)), ...more])]; const looks = roles.map((role) => LOOKS[role]);
  deco ??= new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/qing/deco.webp`).then((map) => { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map; }).catch(() => { deco = null; return null; });
  // 缺一两件就拿样子最近的顶上，不能因为少一张脸，满街的人都不见了
  const all = async (names: string[], path: (name: string) => string, like: (name: string) => string[]) => { const list = [...new Set(names)]; const got = new Map(await Promise.all(list.map(async (name) => [name, await figure(path(name))] as const))); const stand = (name: string) => got.get(name) ?? like(name).map((one) => got.get(one)).find(Boolean) ?? [...got.values()].find(Boolean); return list.every(stand) ? (Object.fromEntries(list.map((name) => [name, stand(name)!])) as Record<string, Figure>) : null; }; const ladies = new Set(looks.filter(({ female }) => female).flatMap(({ body, heads: faces }) => [body, ...faces])); const near = (name: string) => (ladies.has(name) ? ['qi', 'ao', ...WOMEN] : ['pao', 'duan', ...MEN, 'guard']);
  const fitted = [...new Set(looks.map(look=>look.body).filter(name=>name==='ao' || name==='qi' || name==='ma' || name==='pao' || name==='duan'))];
  const [bodies, heads, gear, map, layers] = await Promise.all([all(looks.map(({ body }) => body), file, near), all(looks.flatMap(({ heads: faces }) => faces), (name) => `heads/${name}`, near), loadKit('qing/gear'), deco,
    Promise.all(fitted.map(name=>loadKit((name==='ao' || name==='qi' ? 'people/woman-npc-' : 'people/man-npc-coat-')+name)))]);
  const wardrobe: Record<string, Figure[]> = {};
  if (bodies) fitted.forEach((name,i)=>{
    if (bodies[name].name !== file(name)) return;
    wardrobe[name] = name==='ao' || name==='qi' ? dresses(bodies[name],name,layers[i])
      : menswear(bodies[name],name,layers[i]);
  });
  return bodies && heads && gear && map ? { bodies, heads, wardrobe, gear, deco: map } : null;
}
/** 收走显卡里的，内存里留着。 */
export const restQing = () => { void deco?.then((map) => map?.dispose()); };

// ---------- 着色 ----------
/** 每人一份：gait 步子的相位、走没走、肤色深浅；ways 胳膊摆多大、手是不是拢着、小腿抬多高、头多大；dyeA 主色；dyeB 第二种颜色，最后一格是贴哪一格补子；palm 手的颜色，跟着脸走。
 *  骨头的号码和 people.py 一致，另加 11 是辫子：走路时左右轻轻摆，袍子往后撩的时候跟着让一点。 */
const HEAD = `attribute vec4 bone; attribute vec4 load; attribute vec4 gait; attribute vec4 ways; attribute vec3 dyeA; attribute vec4 dyeB; attribute vec4 palm; varying float vSilk; uniform vec3 uPivot[11]; uniform float uFold, uThin; varying float vTone; varying vec3 vRest; varying vec3 vDyeA; varying vec4 vDyeB; varying vec3 vPalm;
  ${TOWN}
  vec3 tip(vec3 p, vec3 o, float a) { float c = cos(a), s = sin(a); vec3 q = p - o; return o + vec3(q.x, c * q.y - s * q.z, s * q.y + c * q.z); }
  vec3 bent(int i, vec3 p, float k) {
    if (i == 11) { float t = clamp((1.52 - p.y) / .62, 0.0, 1.0) * k; return p + vec3(sin(gait.x) * .020 * t * t, 0.0, -.016 * t * t) * gait.y; }
    float way = i == 5 || i == 6 || i == 9 || i == 10 ? 3.14159 : 0.0; float s = sin(gait.x + way), go = gait.y;
    if (i == 8 || i == 10) p = tip(p, uPivot[i] * k, max(0.0, cos(gait.x + way + .5)) * ways.z * go);
    if (i >= 7) return tip(p, uPivot[i == 8 ? 7 : i == 10 ? 9 : i] * k, (s * .36 - .04) * go);
    float call = max(motion(4.),cutOf()==4.?1.:0.)*wave()*(1.-step(.01,go));
    float buy = motion(1.), talk = motion(2.);
    float lift = (i==3 || i==4) && cutOf()!=8. && cutOf()!=7. && cutOf()!=2. ?
      call*.93 + buy*(.32+.40*wave()) + talk*(.34+.47*wave()) : 0.;
    if (i==2) {
      vec3 neck = uPivot[2]*k;
      float yaw = watch()*(cutOf()==8. ? 1. : .5)*(1.-buy);
      vec3 d = p-neck;
      p = neck+vec3(d.x*cos(yaw)+d.z*sin(yaw), d.y, d.z*cos(yaw)-d.x*sin(yaw));
      p = tip(p,neck,.21*buy + .05*call + .049*talk*sin(2.4*gait.x));
    }
    if (i>0) p = tip(p,uPivot[0]*k,.064*buy+.032*call);
    if (cutOf()==7. && (i==3 || i==4)) {
      p.y+=k*.035*max(0.,sin(gait.x))*go;
      p.z+=k*.135*cos(gait.x)*go;
      return p;
    }
    if (i == 4 || i == 6) { float f = (i == 4 ? -uFold : uFold) * (1.0 - go * (1.0 - ways.y)), c = cos(f), n = sin(f); vec3 o = uPivot[i] * k, q = p - o; p = o + vec3(c * q.x + n * q.z, q.y, c * q.z - n * q.x); p = tip(p, o, (-.08 - .2 * go) * ways.x - lift);
      if (uFold > 0.0) { vec3 r = position - uPivot[i]; float low = clamp(r.y + .32 * r.z + .05, -.35, 0.0) * k; p += vec3((i == 4 ? -.20 : .20) * low, 0.0, -.24 * low); } } // 宽袖垂着的一片往外让，不扎进袈裟、裙子
    if (i >= 3) return tip(p, uPivot[i == 4 ? 3 : i == 6 ? 5 : i] * k, -s * .36 * go * ways.x - .24*lift);
    return p; }
  /** 头模型的脖子根比清朝的窄领圈粗，往里收一点，后颈才不会穿出领子。uThin 是领圈的高度，0 是不收。 */
  vec3 slender(vec3 p) { if (uThin < .5) return p; float t = 1.0 - smoothstep(uThin + .035, uThin + .095, p.y); return vec3(p.x * (1.0 - .08 * t), p.y, p.z < -.012 ? -.012 + (p.z + .012) * (1.0 - .15 * t) : p.z); }
  vec3 posed(vec3 p, float k) {
    float top = dot(vec4(equal(floor(bone + .5), vec4(2.0))), load) / dot(load, vec4(1.0)); vec3 neck = vec3(0.0, 1.462, -.02) * k; p = mix(p, neck + (p - neck) * ways.w, top * k);
    return (bent(int(bone.x + .5), p, k) * load.x + bent(int(bone.y + .5), p, k) * load.y + bent(int(bone.z + .5), p, k) * load.z + bent(int(bone.w + .5), p, k) * load.w) / dot(load, vec4(1.0)); }`;
const VERTEX: Array<[string, string]> = [['#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(posed(objectNormal, 0.0)); vTone = gait.z; vRest = position; vDyeA = dyeA; vDyeB = dyeB; vPalm = palm.rgb; vSilk = palm.a;'], ['#include <begin_vertex>', 'vec3 transformed = townShape(posed(slender(tailor(position)), 1.0)); transformed.y += (abs(cos(gait.x)) - .5) * .03 * gait.y;']];
const PIXEL = 'varying float vTone; varying vec3 vRest; varying vec3 vDyeA; varying vec4 vDyeB; varying vec3 vPalm;';
/** 衣服上哪儿能换颜色：主色在凹凸图的蓝格，第二色和手在颜色图的透明格（0.5 是都没有）。交界处按比例混，不会糊出白边。uOld 是原来就有的衣服，老记法。 */
const DYED = `${TINGE} uniform float uOld;
  vec3 wear(vec3 c, float a, float b, out float main_) {
    float mark = b; main_ = mix(clamp((b - .26) / .68, 0.0, 1.0), ${PART}, uOld); float second = clamp(a * 2.0 - 1.0, 0.0, 1.0) * (1.0 - uOld), hand = mix(clamp((.5 - a) * 2.5, 0.0, 1.0), ${FLESH}, uOld);
    c = tinge(tinge(c, vDyeA * 1.25, main_), vDyeB.rgb * 1.25, second); return c * (vec3(1.0) + hand * (vPalm - 1.0)); }`;
/** 帽子道具的颜色存在点上，第四格：1 主色，0.25 第二种颜色。 */
const TINT = 'vec3 dyed(vec3 c, float mark) { c *= mix(vec3(1.0), vDyeA * 1.25, smoothstep(.55, .70, mark)); return c * mix(vec3(1.0), vDyeB.rgb * 1.25, smoothstep(.10, .20, mark) * (1.0 - smoothstep(.55, .70, mark))); }';
/** 补子贴前胸后背；团龙、团花贴胸、背、两肩、下摆，龙袍和蟒袍的下摆是海水江崖。前襟正中有一道缝。 */
const DECO = `${DYED} uniform sampler2D uDeco;
  vec4 stamp(float cell, vec2 q) { vec2 k = clamp(q * .5 + .5, .012, .988); vec4 c = texture2D(uDeco, (vec2(mod(cell, 4.0), cell < 4.0 ? 1.0 : 0.0) + k) * vec2(.25, .5)); return max(abs(q.x), abs(q.y)) < 1.0 ? c : vec4(0.0); }
  vec3 embroider(vec3 c, float main_) {
    float cell = vDyeB.w; if (cell < -.5) return c; float way = vRest.z > 0.0 ? 1.0 : -1.0; vec4 s = vec4(0.0); vec3 p = vRest;
    if (cell < 3.5) s = stamp(cell, vec2(p.x * way, p.y - 1.205) / .096);
    else {
      bool four = cell > 5.5; if (four) cell = 4.0; // 王爷的四团龙：前胸、后背、两肩，比便服上的团花大，底下没有
      s = stamp(cell, vec2(p.x * way, p.y - 1.215) / (four ? .100 : .078));
      if (abs(p.x) > .115 && p.y > 1.16) { vec4 t = stamp(cell, vec2(p.z + .005, p.y - 1.300) / (four ? .072 : .056)); s = mix(s, t, t.a); }
      if (!four) { vec4 t = stamp(cell, vec2(abs(p.x) - .088, p.y - .56) / .074); s = mix(s, t, t.a * step(abs(p.x), .165) * smoothstep(.030, .046, abs(p.z))); } // 花是正着贴上去的，转到身侧就收掉，不然拉成一条
    }
    if (cell < 4.5 && p.y < .36) { float turn = atan(p.x, p.z) / 6.28318 * 3.0; vec2 k = vec2(fract(turn), clamp((p.y - .105) / .25, .02, .98)); vec4 t = textureGrad(uDeco, vec2(.5 + k.x * .496 + .002, k.y * .49), vec2(dFdx(p.x), 0.0), vec2(0.0, dFdy(p.y))); s = mix(s, t, t.a * .86 * main_); }
    s.a *= (vRest.z > 0.0 && (cell < 3.5 || vDyeB.w > 5.5)) ? smoothstep(.0010, .0024, abs(p.x)) : 1.0; return mix(c, s.rgb * .62, s.a * .94); }`;
const RELIEF = '{ vec3 mapN = vec3(texture2D(normalMap, vNormalMapUv).xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale; normal = normalize(tbn * mapN); }';
/** 后脑头发的颜色；老人花白、传教士发褐，另给。 */
const INKY = new THREE.Color().setRGB(.020, .0155, .013);
/** 头皮：发际线以上。剃发的前半边泛一层青，后半边留发，往辫根梳；女子梳头，底下那层画黑，免得发髻边上露肉。 */
const SCALP = `uniform float uScalp, uNeck; uniform vec3 uFlesh, uLocks;
  float speck(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 a = vec4(0.0, 57.0, 113.0, 170.0) + dot(i, vec3(1.0, 57.0, 113.0)); vec4 b = fract(sin(a) * 43758.5453), c = fract(sin(a + 1.0) * 43758.5453); vec4 d = mix(b, c, f.x); return mix(mix(d.x, d.y, f.y), mix(d.z, d.w, f.y), f.z); }
  vec3 scalp(vec3 c) {
    if (vRest.y < uNeck + (.05 - vRest.z) * .36) discard; // 领子里头的脖子不画，免得从后领露出来
    float x = abs(vRest.x), back = .063 - vRest.z, up = vRest.y - 1.592; bool lady = uScalp > 1.5 && uScalp < 2.5;
    float front = (lady ? .070 : .073) - .006 * smoothstep(.014, .030, x) - (lady ? .042 : .062) * smoothstep(.030, .062, x); float nape = back > .045 ? -.045 - .055 * smoothstep(.07, .12, back) : .9; float temple = x > .058 && back > .022 ? -.004 - .020 * smoothstep(.030, .045, back) : .9;
    float line = max(min(min(front, nape), temple), back > .045 && back < .085 && x > .062 ? .018 : -.9); if (!lady) line = mix(front, -.045 - .055 * smoothstep(.09, .12, back), smoothstep(.078, .096, back)); /* 剃发的：从额角到耳后一条连着的线，不能一截一截跳，跳的地方就是一道竖印 */ float in_ = up - line + (speck(vRest * 900.0) - .5) * .006;
    vec3 hair = vec3(.020, .0155, .013) * (.6 + .8 * speck(vRest * vec3(1500.0, 260.0, 260.0)));
    if (lady) { float ring = .040 - .054 * smoothstep(.010, .036, back) + .034 * smoothstep(.042, .064, back) - .072 * smoothstep(.074, .100, back) - .050 * smoothstep(.100, .135, back); // 鬓角绕过耳朵落到脑后，和发髻的边（qing_gear.py 的 line_of）是同一条线
      line = min(front, x > .050 ? ring : nape); in_ = up - line + (speck(vRest * 900.0) - .5) * .004;
      if (x > .050 && back > .024 && up > -.085) c = mix(uFlesh * vec3(.90, .87, .85), c, max(smoothstep(.30, .55, dot(c, vec3(.33)) / dot(uFlesh, vec3(.33))), smoothstep(-.006, 0.0, in_)));
      return mix(c, hair, smoothstep(-.002, .005, in_)); }
    float plain = dot(c, vec3(.33)) / dot(uFlesh, vec3(.33)); float beside = max(smoothstep(-.050, -.034, up) * smoothstep(-.014, -.004, back) * smoothstep(.044, .051, x), smoothstep(-.080, -.070, up) * smoothstep(.036, .044, back));
    c = mix(c, mix(uFlesh * vec3(.93, .915, .90) * (.95 + .08 * speck(vRest * 2600.0)), c, smoothstep(.62, .92, plain) * (1.0 - smoothstep(-.022, -.012, vRest.z) * smoothstep(.024, .004, vRest.z))), beside); // 鬓角、太阳穴、耳朵上边、耳垂后头原来画着的头发：换成肤色，边上放软；贴图在耳朵前头有一道竖的接缝，两边颜色不一样，那一条整个换掉
    float ash = smoothstep(.62, .40, (c.r - c.b) / max(c.r, .02)) * smoothstep(.044, .056, x) * smoothstep(-.075, -.055, up) * smoothstep(.070, .058, vRest.z); c = mix(c, uFlesh * clamp(dot(c, vec3(.33)) / dot(uFlesh, vec3(.33)), .55, .95), ash); // 老人脸上原来画的白鬓角，剃了就换成肤色，耳朵也不发青
    c = mix(c, uFlesh * vec3(.80, .83, .845) * (.90 + .16 * speck(vRest * 2600.0)), smoothstep(-.012, .010, in_)); // 底下原来画着黑头发，换成头皮；两侧的线压到原来画的鬓角底下，慢慢过渡
    if (uScalp > 2.5) return c; // 僧人光头
    // 前半边和鬓角剃光，后半边留发：上头从两耳之间分开，两侧到耳后，下头到后颈，都拢向辫根。边上一绺长一绺短，不是一刀切
    vec2 r = vec2(vRest.x, vRest.y - 1.578); float way = atan(r.x, r.y); float comb = speck(vec3(way * 46.0, length(r) * 45.0, 7.0)), tuft_ = speck(vec3(way * 30.0, length(r) * 14.0, 3.0)), fine_ = speck(vRest * vec3(1500.0, 700.0, 1500.0));
    float fore = mix(-.026, -.004, smoothstep(1.600, 1.660, vRest.y)) - .010 * smoothstep(1.560, 1.530, vRest.y); float edge_ = max(0.0, x - .012), low = 1.510 + 14.0 * edge_ * edge_;
    float deep = min(fore - vRest.z, vRest.y - low) + (tuft_ - .5) * .006 + (fine_ - .5) * .005; float grown = max(smoothstep(-.004, .008, deep), .34 * smoothstep(-.013, .001, deep)); // 边上先是青茬，再密起来
    return mix(c, uLocks * (.45 + 1.25 * comb), grown); }`; // 留到后颈是照后来常见的样子（示意）；乾隆时的画像上只留脑后一小块，见 docs/清代人物依据.md
type Dispose = { dispose: () => void };
/** 脸上的明暗是带着原来的长发算的，剃了头，鬓角、脸颊上还留着一绺绺头发的影子。眼睛鼻子嘴、耳朵窝里的照旧，别处提亮；帽檐底下留一点。 */
export function unshade(face: THREE.BufferGeometry): THREE.BufferGeometry {
  const [at, was] = [face.getAttribute('position'), face.getAttribute('color')]; const size = was.itemSize; const to = new Float32Array(at.count * size).fill(1); const ease = THREE.MathUtils.smoothstep;
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z, c] = [Math.abs(at.getX(i)), at.getY(i), at.getZ(i), was.getX(i)]; const front = (1 - ease(x, .036, .050)) * ease(z, .050, .066) * (1 - ease(y, 1.612, 1.626)); const ear = ease(x, .066, .072) * (1 - ease(y, 1.606, 1.618)) * ease(y, 1.535, 1.548) * (1 - ease(z, .022, .034)); const keep = Math.max(front * .85, ear * .7);
    const k = (1 + (c - 1) * keep) * (1 - .22 * ease(y, 1.612, 1.650)); for (let j = 0; j < Math.min(3, size); j += 1) to[i * size + j] = k;
  }
  const one = new THREE.BufferGeometry(); Object.entries(face.attributes).forEach(([name, value]) => one.setAttribute(name, value)); one.setAttribute('color', new THREE.BufferAttribute(to, size)); one.setIndex(face.index); return one;
}

// ---------- 辫子 ----------
/** 每个高度上后背有多靠后：头和衣服都算。 */
function backOf(shapes: Array<{ geometry: THREE.BufferGeometry; grow?: number }>) {
  const [tall, low, n] = [.015, .7, 72]; const far = new Float32Array(n);
  const [a, b, c, p] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  for (const { geometry, grow = 1 } of shapes) {
    const [at, index] = [geometry.getAttribute('position'), geometry.index!]; const read = (v: THREE.Vector3, i: number) => { v.fromBufferAttribute(at, index.getX(i)); return v.set(v.x * grow, 1.462 + (v.y - 1.462) * grow, -.02 + (v.z + .02) * grow); };
    for (let i = 0; i < index.count; i += 3) { // 面有大有小，在面上均匀取点，不能只看角上的点
      read(a, i); read(b, i + 1); read(c, i + 2); if (Math.min(a.x, b.x, c.x) > .03 || Math.max(a.x, b.x, c.x) < -.03 || Math.min(a.z, b.z, c.z) > .02) continue; const m = Math.min(40, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .012));
      for (let u = 0; u <= m; u += 1) for (let v = 0; v <= m - u; v += 1) { p.copy(a).multiplyScalar(u / m).addScaledVector(b, v / m).addScaledVector(c, (m - u - v) / m); if (Math.abs(p.x) > .03) continue; const k = Math.floor((p.y - low) / tall); for (const j of [k - 1, k, k + 1]) if (j >= 0 && j < n) far[j] = Math.max(far[j], -p.z); }
    }
  }
  return (y: number) => { const k = Math.min(n - 1.001, Math.max(0, (y - low) / tall - .5)); const i = Math.floor(k); return far[i] + (far[i + 1] - far[i]) * (k - i); };
}
/** 把直的辫子挂到脑后：从留的那块头发底下起，凸出来的地方贴着走，凹进去的地方悬着，慢慢才靠回来。 */
export function hangBraid(braid: THREE.BufferGeometry, body: THREE.BufferGeometry, head: THREE.BufferGeometry, long: number, grow = 1, /** 辫根从多高开始露出来：[还埋着, 全露出来] 反过来写。 */ root: readonly [number, number] = [1.562, 1.598]): THREE.BufferGeometry {
  const back = backOf([{ geometry: body }, { geometry: head, grow }]); const top = 1.462 + (1.652 - 1.462) * grow; const step = .01; const line: number[] = []; let out = back(top) + .004;
  for (let y = top; y > .6; y -= step) { out = Math.max(back(y) + .013, out - step * (y > 1.44 ? .34 : .07)); line.push(out); }
  for (let turn = 0; turn < 5; turn += 1) for (let i = 1; i < line.length - 1; i += 1) line[i] = Math.max(back(top - i * step) + .012, (line[i - 1] + line[i] * 2 + line[i + 1]) / 4);
  for (let i = 0; i < line.length; i += 1) { const y = 1.462 + (top - i * step - 1.462) / grow; line[i] -= .022 * THREE.MathUtils.smoothstep(y, ...root) + .024 * THREE.MathUtils.smoothstep(y, 1.596, 1.630); } // 辫根埋在留的那块头发里，不从帽子后头顶出来
  const one = braid.clone(); const at = one.getAttribute('position'); const to = new Float32Array(at.count * 3); const span = grow > 1 ? .72 : 1;
  for (let i = 0; i < at.count; i += 1) { const down = Math.max(0, -at.getY(i)) * span * (.78 / long); const k = Math.min(line.length - 1.001, down / step); const j = Math.floor(k); const slope = Math.atan2(line[j + 1] - line[j], step); const thick = at.getZ(i); to.set([at.getX(i), top - down + Math.sin(slope) * thick + Math.max(0, at.getY(i)), -(line[j] + (line[j + 1] - line[j]) * (k - j)) + Math.cos(slope) * thick], i * 3); }
  one.setAttribute('position', new THREE.BufferAttribute(to, 3)); const bone = new Float32Array(at.count * 4); const load = new Uint8Array(at.count * 4); for (let i = 0; i < at.count; i += 1) { bone[i * 4] = 11; bone[i * 4 + 1] = 11; load[i * 4] = 255; }
  one.setAttribute('bone', new THREE.BufferAttribute(bone, 4)); one.setAttribute('load', new THREE.BufferAttribute(load, 4, true)); return one;
}
/** 头发那一份里只挑睫毛（贴图右上角）和胡子（嘴以下、脸前头）。 */
export function lashOf(mane: THREE.BufferGeometry | undefined): THREE.BufferGeometry | null {
  if (!mane?.index) return null; const [at, uv, index] = [mane.getAttribute('position'), mane.getAttribute('uv'), mane.index]; const keep: number[] = [];
  const good = (i: number) => (uv.getX(i) > .752 && uv.getY(i) > .75) || (at.getY(i) < 1.545 && at.getY(i) > 1.36 && at.getZ(i) > .045 && Math.abs(at.getX(i)) < .05);
  for (let i = 0; i < index.count; i += 3) { const three = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; if (three.every(good)) keep.push(...three); }
  if (!keep.length) return null; const one = new THREE.BufferGeometry(); Object.entries(mane.attributes).forEach(([name, value]) => one.setAttribute(name, value)); one.setIndex(keep); return one;
}

/** 马褂、布甲的下沿底下，袍子原来往里缩进去一圈，远看像束着腰。把缩进去的那一段放宽到刚好在下沿里面，别处不动。 */
const TUCKED = new Set(['ma', 'jia']);
export function easeSkirt(shape: THREE.BufferGeometry): THREE.BufferGeometry {
  const [low, top] = [.58, .80]; const one = shape.clone(); const [from, face] = [shape.getAttribute('position'), shape.getAttribute('normal')]; const [at, out] = [new Float32Array(from.count * 3), new Float32Array(from.count * 3)]; const n = new THREE.Vector3();
  /** 下沿朝各个方向有多远：拿水平的一刀切过去量。 */
  const rim = new Float32Array(48); const index = shape.index!; const turn = (a: number) => ((Math.round((a / (Math.PI * 2)) * 48) % 48) + 48) % 48;
  for (let i = 0; i < index.count; i += 3) { const cut: Array<[number, number]> = []; for (let k = 0; k < 3; k += 1) { const [a, b] = [index.getX(i + k), index.getX(i + (k + 1) % 3)]; const [p, q] = [from.getY(a) - top, from.getY(b) - top]; if (p * q < 0) { const t = p / (p - q); cut.push([from.getX(a) + (from.getX(b) - from.getX(a)) * t, from.getZ(a) + (from.getZ(b) - from.getZ(a)) * t]); } }
    if (cut.length === 2) for (let k = 0; k <= 12; k += 1) { const [x, z] = [0, 1].map((j) => cut[0][j] + (cut[1][j] - cut[0][j]) * (k / 12)); const far = Math.hypot(x, z); if (far < .2) { const at = turn(Math.atan2(x, z)); rim[at] = Math.max(rim[at], far); } } }
  const edge = (a: number) => { const at = turn(a); const near = [0, 1, -1].map((d) => rim[(at + d + 48) % 48]).filter(Boolean); return near.length ? ((near[0] * near.length + near.reduce((sum, d) => sum + d, 0)) / near.length / 2) * 1.02 : 9; };
  for (let i = 0; i < from.count; i += 1) {
    const [x, y, z] = [from.getX(i), from.getY(i), from.getZ(i)]; n.fromBufferAttribute(face, i); let grow = 1;
    if (y > low && y < top) { const t = Math.min(1, (y - low) / .16); const round = Math.hypot(x / (.170 - .002 * t), z / (.121 - .013 * t)); if (round > .5 && round < 1) { grow = (1 - (1 - round) * .15) / round; n.y *= .25; n.normalize(); } const far = Math.hypot(x, z) * grow; if (round > .5 && round < 1.12 && y < .765) grow *= Math.min(1, edge(Math.atan2(x, z)) / far); /* 省面版的下沿有凹下去的地方，袍子跟着收 */ }
    at.set([x * grow, y, z * grow], i * 3); out.set([n.x, n.y, n.z], i * 3);
  }
  one.setAttribute('position', new THREE.BufferAttribute(at, 3)); one.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return one;
}

// ---------- 满街的人 ----------
const HAT_UP = new THREE.Matrix4().makeTranslation(0, 1.585, 0).multiply(new THREE.Matrix4().makeScale(1.06, 1.06, 1.06)).multiply(new THREE.Matrix4().makeTranslation(0, -1.585, 0));
const MALE_HATS = ['liang', 'teng', 'ling', 'guapi', 'maotou', 'bianmao', 'kui', 'lamahat'];
/** 额头正中是什么颜色：头皮、手都照它来，换了新脸也跟着变。 */
export const FAIR = ['girl', 'lady', 'swords', ...WOMEN, 'npc-girl'];
const fleshes = new WeakMap<Figure, THREE.Color>();
/** 街上女子的脸原来画得太白，站在日头底下像瓷的：压到和书生差不多的浅肤色，带点血色。返回贴图上要乘的颜色；手跟着脸走。 */
export const ROSY = new THREE.Color(0xe4b495);
export function rosy(head: Figure): THREE.Color { const c = fleshOf(head); return new THREE.Color(Math.min(1, ROSY.r / c.r), Math.min(1, ROSY.g / c.g), Math.min(1, ROSY.b / c.b)); }
export function fleshOf(head: Figure): THREE.Color {
  if (!fleshes.has(head)) { const { kit, map } = head; const shape = kit.parts['face~mid']; const [at, uv] = [shape.getAttribute('position'), shape.getAttribute('uv')]; let [best, far] = [0, 9]; for (let i = 0; i < at.count; i += 1) { const d = Math.hypot(at.getX(i) - .018, at.getY(i) - 1.636, at.getZ(i) - .085); if (d < far) { far = d; best = i; } }
    const color = new THREE.Color(.62, .42, .30); const image = map.image as HTMLImageElement; const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d'); if (pen && image?.width) { pen.drawImage(image, Math.floor(uv.getX(best) * image.width) - 2, Math.floor((map.flipY ? 1 - uv.getY(best) : uv.getY(best)) * image.height) - 2, 5, 5, 0, 0, 1, 1); const [r, g, b] = pen.getImageData(0, 0, 1, 1).data; color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); } fleshes.set(head, color); }
  return fleshes.get(head)!;
}
// ---------- 主角 ----------
/** 男主角在清朝戴什么（docs/清代人物依据.md）：书生瓜皮帽；侠客竹笠；公子嘉庆以前戴垂红穗子的便帽，往后换成盘金线、嵌珠子的帽头。 */
export const HERO_HATS: Record<string, [early: string, late: string]> = { scholar: ['guapi', 'guapi'], ranger: ['dou', 'dou'], noble: ['bianmao', 'maotou'] };
/** 剃发留辫的主角：脸照原样，发际线以上、鬓角、后颈画成剃过的头皮，头发只留睫毛和胡子；帽子和辫子合成一件。
 *  sway 是辫子上每一点跟着晃多少，和行人（HEAD 里的 11 号骨头）同一个算法；uGait 是步子走到哪、走没走。 */
export function shaven(set: QingSet, id: string, head: Figure, body: THREE.BufferGeometry, strands: THREE.Texture, late = false) {
  const name = HERO_HATS[id]?.[late ? 1 : 0] ?? 'guapi'; const raw = set.gear.parts[name].clone(); const hat = MALE_HATS.includes(name) ? raw.applyMatrix4(HAT_UP) : raw; const uGait = { value: new THREE.Vector2() };
  const braid = hangBraid(set.gear.parts.bian, body, head.kit.parts['face~mid'], Number(set.gear.extra.long ?? .78)); const at = braid.getAttribute('position'); const [bone, load, sway] = [new Float32Array(at.count * 4), new Uint8Array(at.count * 4), new Float32Array(at.count)];
  for (let i = 0; i < at.count; i += 1) { const y = at.getY(i); const up = Math.round(255 * THREE.MathUtils.smoothstep(y, 1.44, 1.56)); bone.set([2, 1, 0, 0], i * 4); load.set([up, 255 - up, 0, 0], i * 4); sway[i] = Math.min(1, Math.max(0, (1.52 - y) / .62)); }
  braid.setAttribute('bone', new THREE.BufferAttribute(bone, 4)); braid.setAttribute('load', new THREE.BufferAttribute(load, 4, true)); braid.setAttribute('sway', new THREE.BufferAttribute(sway, 1)); hat.setAttribute('sway', new THREE.BufferAttribute(new Float32Array(hat.getAttribute('position').count), 1));
  const gear = mergeGeometries([hat, braid])!; const lash = lashOf(head.kit.parts.mane);
  const cloth = coat(new THREE.MeshStandardMaterial({ roughness: .74, vertexColors: true, side: THREE.DoubleSide }), 'hero-queue', { head: 'attribute float sway; uniform vec2 uGait;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\ntransformed += vec3(sin(uGait.x) * .020, 0.0, -.016) * sway * sway * uGait.y;']], pixel: `uniform vec3 vDyeA; uniform vec4 vDyeB; ${TINT}`, uniforms: { uGait, vDyeA: { value: new THREE.Color(0x2a3450) }, vDyeB: { value: new THREE.Vector4(.013, .014, .018, 0) } }, paint: [['#include <color_fragment>', 'float strand = 1.0 - smoothstep(.10, .16, abs(vColor.a - .5)); diffuseColor.rgb = dyed(vColor.rgb * vColor.rgb, vColor.a);'], ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .40, strand);']] });
  const skin = faceOf(head, 'hero-shaven', { head: 'varying vec3 vRest;', vertex: [['#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;']] }); const before = skin.onBeforeCompile;
  skin.onBeforeCompile = (shader, renderer) => { Object.assign(shader.uniforms, { uScalp: { value: 1 }, uLocks: { value: INKY }, uFlesh: { value: fleshOf(head) }, uNeck: { value: -9 } }); before.call(skin, shader, renderer); shader.fragmentShader = `varying vec3 vRest; ${SCALP}\n${shader.fragmentShader}`.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = scalp(diffuseColor.rgb);'); };
  return { gear, hat, lash, cloth, skin, strand: maneOf(strands, 'hero-lash'), uGait };
}
type Pool = { /** 影子图里的替身。 */ dark: THREE.InstancedMesh[]; room: number; n: number; meshes: THREE.InstancedMesh[]; town: THREE.InstancedBufferAttribute; gait: THREE.InstancedBufferAttribute; ways: THREE.InstancedBufferAttribute; dyeA: THREE.InstancedBufferAttribute; dyeB: THREE.InstancedBufferAttribute; palm: THREE.InstancedBufferAttribute };
type Walker = Stroller & { /** 指定是哪一种人；不写就按 kind 抽。 */ role?: QingRole; as?: string };
/** 头一种随机数挑身份，后几种挑颜色、脸、帽子，互不相干。 */
const luckOf = (one: Stroller, k: number) => { const v = Math.sin(one.color * 12.9898 + one.look * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };

export function makeQingCrowd(set: QingSet, hair: THREE.Texture, most: number) {
  /** 近处的人在影子图里的替身：用省面的身子，位置和步子跟正身共用。 */ const casters = new THREE.Group();
  const group = new THREE.Group(); const own: Dispose[] = []; const pools = new Map<string, [near: Pool, far: Pool]>(); const parts = set.gear.parts; const long = Number(set.gear.extra.long ?? .78);
  const keep = <T extends Dispose>(one: T) => { own.push(one); return one; };
  const standing = (body: string) => { const { arm, slim } = (set.bodies[body]?.kit.extra ?? {}) as { arm?: string; slim?: number[] }; const wide = arm === 'wide'; return { uPivot: { value: pivots(wide, slim ?? [.91, .95]) }, uFold: { value: wide ? .5 : 0 } }; };
  /** 接上各自的骨架；extra 另改几处像素。 */
  const fit = <M extends THREE.Material>(material: M, uniforms: Record<string, THREE.IUniform>, key: string, pixel = '', swaps: Array<[string, string]> = []) => {
    const before = material.onBeforeCompile; material.onBeforeCompile = (shader, renderer) => { Object.assign(shader.uniforms, uniforms); before.call(material, shader, renderer); shader.fragmentShader = `${pixel}\n${shader.fragmentShader}`; for (const [from, to] of swaps) shader.fragmentShader = shader.fragmentShader.replace(from, to); };
    material.customProgramCacheKey = () => key; return keep(material);
  };
  const pool = (key: string, make: () => Array<[near: THREE.BufferGeometry, far: THREE.BufferGeometry | null, THREE.Material]>, bones: () => Record<string, THREE.IUniform>) => {
    let pair = pools.get(key); if (pair) return pair; const shapes = make();
    pair = [false, true].map((far) => {
      const room = far ? most : Math.min(14, most); const four = (n: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(room * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; }; const row: Pool = { dark: [], room, n: 0, meshes: [], town: four(4), gait: four(4), ways: four(4), dyeA: four(3), dyeB: four(4), palm: four(4) };
      for (const [close, away, material] of shapes) { const from = far ? away : close; if (!from) continue; const shape = keep(new THREE.InstancedBufferGeometry()); shape.index = from.index; Object.entries(from.attributes).forEach(([name, value]) => shape.setAttribute(name, value)); (['town', 'gait', 'dyeA', 'dyeB', 'palm'] as const).forEach((name) => shape.setAttribute(name, row[name])); const mesh = keep(new THREE.InstancedMesh(shape, material, room)); mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh); row.meshes.push(mesh); }
      if (!far) { const night = ghost(); night.onBeforeCompile = (shader) => { shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace(...VERTEX[1]); }; fit(night, bones(), 'qing-ghost');
        shapes.forEach(([close, away], n) => { const from = n === 0 && key.startsWith('face|') ? keep(slimmer(away ?? close)) : away ?? close; const shape = keep(new THREE.InstancedBufferGeometry()); shape.index = from.index; Object.entries(from.attributes).forEach(([name, value]) => shape.setAttribute(name, value)); (['town', 'gait', 'dyeA', 'dyeB', 'palm'] as const).forEach((name) => shape.setAttribute(name, row[name])); const mesh = new THREE.InstancedMesh(shape, night, 1); mesh.instanceMatrix = row.meshes[0].instanceMatrix; mesh.count = 0; mesh.frustumCulled = false; casters.add(mesh); row.dark.push(mesh); }); }
      return row;
    }) as [Pool, Pool]; pools.set(key, pair); return pair;
  };
  const bodyPool = (name: string, outfit: Figure) => pool(`body|${name}|${outfit.name}`, () => {
    const { kit, map, relief } = outfit;
    const joined = (far: string) => { const base=kit.parts[`body${far}`]; const cut = kit.extra.gown ? keep(sew(outfit,far)) : base; const both = [cut && TUCKED.has(name) ? keep(easeSkirt(cut)) : cut, kit.parts[`hat${far}`]].filter(Boolean); return both.length > 1 ? keep(mergeGeometries(both)!) : both[0]; };
    const stuff = weave('silk', true); const cloth = coat(new THREE.MeshStandardMaterial({ map, normalMap: relief, roughness: .8, side: THREE.DoubleSide }), 'qing-cloth', { head: `varying vec2 vTownCloth;\n${stuff.head}${HEAD}`, vertex: [[stuff.vertex[0],stuff.vertex[1]+'\nvTownCloth = town.zy;'], ...VERTEX], pixel: `#define FOLK_SELF\n#define QING_DYE\n${stuff.pixel}${TOWN_CLOTH}${PIXEL} ${DECO}`, uniforms: { uDeco: { value: set.deco }, uGown: {value: Number(kit.extra.gown ?? 0)} }, paint: [['#include <map_fragment>', '#include <map_fragment>\nfloat main_; diffuseColor.rgb = wear(diffuseColor.rgb, diffuseColor.a, texture2D(normalMap, vNormalMapUv).b, main_); diffuseColor.rgb = embroider(diffuseColor.rgb, main_) * vTone; diffuseColor.a = 1.0;' + stuff.dye + TOWN_DYE], stuff.gloss, stuff.soft, stuff.rim, ['#include <normal_fragment_maps>', `if (vMapUv.x<1.5)${RELIEF}\n${stuff.relief}`]] });
    return [[joined(''), joined('~far'), fit(cloth, { ...standing(name), uOld: { value: name.includes('/') ? 1 : 0 } }, 'qing-cloth')]];
  }, () => standing(name));
  const HAND = new THREE.Color(0xc6946c); const SCALPS = { shave: 1, comb: 2, bald: 3 };
  const facePool = (name: string, scalp: Look['scalp'], tint = 0x3a322c, /** 穿以前各朝的衣服：照那件的领子收脖子。 */ like = '') => pool(`face|${name}|${scalp}|${tint}|${like}`, () => {
    const head = set.heads[name]; const neck = (far: string) => { const from = like ? keep(tuck(head.kit.parts[`face${far}`], set.bodies[like].kit.parts.body)) : head.kit.parts[`face${far}`]; return scalp === 'comb' ? from : keep(unshade(from)); }; const extra = expressive(HEAD, VERTEX, false); const bones = standing(''); const lash = lashOf(head.kit.parts['mane~mid']); const beard = lashOf(head.kit.parts['mane~far']); [lash, beard].forEach((one) => one && own.push(one));
    const face = faceOf(head, 'qing', extra); const flesh = fleshOf(head).clone(); if (FAIR.includes(name)) { face.color.copy(rosy(head)); flesh.multiply(face.color); }
    const skin = fit(face, { ...bones, uScalp: { value: SCALPS[scalp] }, uLocks: { value: tint === 0x3a322c ? INKY : new THREE.Color(tint).multiplyScalar(.42) }, uFlesh: { value: flesh }, uNeck: { value: like ? -9 : scalp === 'comb' ? 1.434 : 1.440 }, uThin: { value: like ? 0 : scalp === 'comb' ? 1.434 : 1.440 } }, 'qing-face', `varying vec3 vRest; ${SCALP}`, [['#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = scalp(diffuseColor.rgb);']]); const strand = fit(maneOf(hair, 'qing', tint, expressive(HEAD, VERTEX, true)), bones, 'qing-lash');
    return [[neck('~mid'), neck('~far'), skin], ...(lash ? [[lash, beard, strand] as [THREE.BufferGeometry, THREE.BufferGeometry | null, THREE.Material]] : [])];
  }, () => ({ ...standing(''), uThin: { value: like ? 0 : scalp === 'comb' ? 1.434 : 1.440 } }));
  const gearPool = (names: string[], look: Look) => pool(`gear|${look.body}|${names.join('+')}|${look.head ?? 1}|${look.hair ?? 0}`, () => {
    const joined = (far: string) => {
      const list = names.filter((name) => name !== 'bare').map((name) => { const from = parts[`${name}${far}`]; if (!from || !MALE_HATS.includes(name)) return from; return keep(from.clone().applyMatrix4(HAT_UP)); }).filter(Boolean);
      if (look.scalp === 'shave') list.push(keep(hangBraid(parts[`bian${far}`], set.bodies[look.body].kit.parts.body, set.heads[look.heads[0]].kit.parts['face~mid'], long, look.head)));
      return list.length > 1 ? keep(mergeGeometries(list)!) : list[0];
    };
    const old = new THREE.Color(look.hair ?? 0xffffff).multiplyScalar(look.hair ? 44 : 1);
    const material = coat(new THREE.MeshStandardMaterial({ roughness: .74, vertexColors: true, side: THREE.DoubleSide }), 'qing-gear', { head: HEAD, vertex: VERTEX, pixel: `#define FOLK_SELF\n${PIXEL} ${TINT} uniform vec3 uHair;`, uniforms: { uHair: { value: old } }, paint: [['#include <color_fragment>', 'float mark = vColor.a; float strand = 1.0 - smoothstep(.10, .16, abs(mark - .5)); diffuseColor.rgb = uHair.r > 1.5 ? mix(dyed(vColor.rgb * vColor.rgb, mark), dot(vColor.rgb * vColor.rgb, vec3(.33)) * uHair, strand) : dyed(vColor.rgb * vColor.rgb, mark);'], ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .40, strand);']] });
    return [[joined(''), joined('~far'), fit(material, standing(look.body), 'qing-gear')]];
  }, () => standing(look.body));
  // 用得着的先建好，免得走着走着卡一下
  type Ready = { look: Look; ids: string[]; outfits: Array<[Pool, Pool]>; faces: Array<[Pool, Pool]>; gears: Array<[Pool, Pool]> }; const ready = new Map<QingRole, Ready | null>();
  const choices = (gear: Look['gear'] = []) => gear.reduce<string[][]>((lists, one) => lists.flatMap((list) => (Array.isArray(one) ? one : [one]).map((name) => [...list, name])), [[]]);
  const prepare = (role: QingRole): Ready | null => {
    if (!ready.has(role)) { const look = LOOKS[role]; const have = set.bodies[look.body] && look.heads.every((name) => set.heads[name]);
      const street = role === 'hanwoman' || role === 'bannerwoman' || role === 'bannerman' ||
        role === 'scholar' || role === 'worker' || role === 'vendor';
      const wardrobe = (street ? set.wardrobe?.[look.body] : undefined) ?? [set.bodies[look.body]];
      ready.set(role, have ? { look, ids: wardrobe.map(item=>item.name), outfits: wardrobe.map(item=>bodyPool(look.body,item)), faces: look.heads.map((name) => facePool(name, look.scalp, look.hair, look.body.includes('/') ? look.body : '')), gears: look.gear || look.scalp === 'shave' ? choices(look.gear).map((names) => gearPool(names, look)) : [] } : null); }
    return ready.get(role)!;
  };
  (Object.keys(LOOKS) as QingRole[]).forEach(prepare);
  const [turn, spot, spin, scale, up] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]; const [a, b, hand] = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
  const facesInStreet = streetFaces(), cutsInStreet = streetFaces(2.6);
  const extras = makeTownGear(group, most); own.push(extras);
  const traits = new Float32Array(4); let action = 0;
  const place = (pair: [Pool, Pool], near: boolean, one: Walker, look: Look, cell: number, tone: number) => {
    const row = near && pair[0].n < pair[0].room ? pair[0] : pair[1]; if (row.n >= row.room) return false; const i = row.n; row.n += 1; row.meshes.forEach((mesh) => mesh.setMatrixAt(i, turn));
    row.town.set(traits, i * 4); row.gait.setXYZW(i, one.phase, one.moving ? look.stride ?? (look.shin ? .72 : .42) : 0, tone, action); row.ways.setXYZW(i, look.swing ?? .8, look.body.includes('/') ? 1 : 0, look.shin ?? .34, look.head ?? 1); row.dyeA.setXYZ(i, a.r, a.g, a.b); row.dyeB.setXYZW(i, b.r, b.g, b.b, cell); row.palm.setXYZW(i, hand.r, hand.g, hand.b, look.silk ? 1 : 0); return row.dark.length > 0;
  };
  /** 十三米以内用细的，远处用省面的。 */
  const draw = (folks: Walker[], me: { x: number; z: number }) => {
    pools.forEach((pair) => pair.forEach((row) => { row.n = 0; }));
    extras.begin(); facesInStreet.begin(); cutsInStreet.begin();
    for (const one of folks) {
      const role = one.role ?? roleOf(one.kind, luckOf(one, 1), one.as); const got = prepare(role); if (!got) continue; const { look, ids, outfits, faces, gears } = got; const near = Math.hypot(one.x - me.x, one.z - me.z) < 13; if (!near && hidden(one.x, one.z)) { facesInStreet.choose(one, look.heads, Math.floor(luckOf(one, 4) * faces.length)); if (ids.length > 1) cutsInStreet.choose(one, ids, outfitIndex(one, ids.length)); one.real = false; continue; } /* 脸和衣服照样排号，转过头来还是原来那个人 */
      const k = role === 'banner' ? post.bannerAt(one.x, one.z) % 8 : Math.floor(luckOf(one, 2) * look.main.length); const j = look.second.length === look.main.length ? k : Math.floor(luckOf(one, 3) * look.second.length); a.setHex(look.main[k]); b.setHex(look.second[j]);
      turn.compose(spot.set(one.x, one.y, one.z), spin.setFromAxisAngle(up, one.way), scale.setScalar(one.size * (look.size ?? 1))); const tone = .92 + one.look * .13; const cell = look.deco?.[k] ?? -1;
      const who = facesInStreet.choose(one, look.heads, Math.floor(luckOf(one, 4) * faces.length)); hand.copy(fleshOf(set.heads[look.heads[who]])); if (FAIR.includes(look.heads[who])) hand.multiply(rosy(set.heads[look.heads[who]])); hand.setRGB((hand.r / HAND.r) * .9, (hand.g / HAND.g) * .9, (hand.b / HAND.b) * .9);
      dressPerson(traits, one, look.heads[who], role); action = streetPose(one);
      const pick = ids.length>1 ? cutsInStreet.choose(one,ids,outfitIndex(one,ids.length)) : 0;
      if (near) extras.place(one, traits, turn, ids[pick], one.moving ? look.stride ?? (look.shin ? .72 : .42) : 0);
      one.real = place(outfits[pick], near, one, look, cell, tone); place(faces[who], near, one, look, -1, tone); if (gears.length) place(gears[Math.floor(luckOf(one, 5) * gears.length)], near, one, look, -1, tone);
    }
    extras.end();
    pools.forEach((pair) => pair.forEach((row) => { [row.town, row.gait, row.ways, row.dyeA, row.dyeB, row.palm].forEach((one) => { one.needsUpdate = true; }); row.meshes.forEach((mesh) => { mesh.count = row.n; mesh.visible = row.n > 0; mesh.instanceMatrix.needsUpdate = true; }); row.dark.forEach((mesh) => { mesh.count = row.n; mesh.visible = row.n > 0; }); }));
  };
  return { group, casters, draw, dispose: () => { own.forEach((one) => one.dispose()); group.removeFromParent(); casters.removeFromParent(); } };
}
/** 每一种人的名字，陈列和测试用。 */
export const QING_NAMES: Record<QingRole, string> = { civil: '文官', military: '武官', missionary: '传教士', eunuch: '太监', guard: '侍卫', yellow: '穿黄马褂的侍卫', banner: '八旗兵（布甲）', sentry: '守门的旗兵', maid: '宫女', consort: '后妃（吉服）', dame: '后妃（便服）', bannerman: '旗人男子', bannerwoman: '旗人女子', scholar: '汉人男子（长衫）', worker: '汉人男子（短打）', hanwoman: '汉人女子', vendor: '小贩', porter: '脚夫', farmer: '农人', elder: '老人', boy: '男孩', girl: '女孩', lama: '喇嘛', monk: '和尚', player: '戏班（生）', playerlady: '戏班（旦）', prince: '王爷', fujin: '福晋（大拉翅）', fujinearly: '福晋（架子头）', houseguard: '王府护卫', servant: '仆妇' };
export const isQing = (kind: Folk) => FOLKS.includes(kind);
