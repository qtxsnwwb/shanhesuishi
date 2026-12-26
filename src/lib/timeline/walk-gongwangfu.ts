/** 恭王府：按真实大小做的一座王府，照 1898 年农历四月初、恭亲王奕訢还在世时的样子。和各座都城共用走路、行人、天色那一套。
 *  房屋由 scripts/walk/blender/marks_gongwangfu.py 做，放在 public/walk/marks/gongwangfu.bin。
 *  有依据的：占地、后罩楼的长和窗数、各处的先后次序和几处的间数（写在 SIZES 里）；每座房子的宽深高和彼此的远近没有查到实测，是示意。 */
import * as THREE from 'three';
import type { City, CityZone, Mark, Point, WalkView } from './city-model';
import { GWF } from './walk-gongwangfu-folk';
import { place as put3 } from './walk-parts';
import { luckAt, setProp, setTree } from './walk-props';
import { SHRINK } from './walk-space';
import { buildWorld, type Rich, type WalkWorld } from './walk-world';

/** 街景里一格是七米（SHRINK），这里不缩小，所以写数据时先乘回去。x 向东、z 向南，原点在后罩楼正中。 */
const far = (points: Point[]): Point[] => points.map(([x, z]) => [x * SHRINK, z * SHRINK]);
const box = (x0: number, z0: number, x1: number, z1: number) => far([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const always = { from: 0 } as const;
/** 头一眼：站在宫门外的街上，望着大门。 */
export const GWF_FIRST: WalkView = { x: 0, z: 192.5, y: 0, yaw: 180, pitch: 4, hour: 'day' };
/** 从王府出来，站在北京城里王府的门口（城里那一座是缩小的，见 北京.json）。 */
export const GWF_DOOR: WalkView = { x: 356.9, z: 243, y: 0, yaw: 180, pitch: 4, hour: 'day' };
const [EAST, WEST] = [Math.PI / 2, -Math.PI / 2];
const SEEN = '见恭王府博物馆的介绍。';

const place = (part: string, x: number, z: number, turn = 0, more: Partial<Mark> = {}): Mark => ({ ...always, part, at: far([[x, z]])[0], turn, far: 70, ...more });
const known = (name: string, text: string, more: Partial<Mark> = {}): Partial<Mark> => ({ name, text, reach: 10, ...more });
export const GWF_MARKS: Mark[] = [
  place('府地', 0, 0, 0, { far: 400 }), place('园路', 0, 0, 0, { far: 400 }), place('府墙', 0, 0, 0, { far: 260 }), place('园墙', 0, 0, 0, { far: 260 }),
  // 中路
  place('影壁', 0, 200, Math.PI),
  place('一宫门', 0, 176, 0, known('宫门', `王府的正门，三间，门外一对石狮子，门扇上钉着金钉，横七竖九。${SEEN}`)),
  place('二宫门', 0, 136, 0, known('二宫门', `进了大门的第二道门。间数没有查到，照五间画。${SEEN}`)),
  place('银安殿', 0, 92, 0, known('银安殿', `王府的正殿，五间，绿琉璃瓦，办大典礼才开。1921 年正月失火，连同东西配殿一起烧掉，今天看到的是重建的；这里画的是没烧以前，屋顶照重建时定的歇山顶。${SEEN}`, { high: 11, reach: 16 })),
  place('五间配殿', 19.6, 113, WEST), place('五间配殿', -19.6, 113, EAST),
  place('嘉乐堂', 0, 42, 0, known('嘉乐堂', `中路最后一进正房，五间，硬山顶，前头带廊子。和珅时候就有。${SEEN}`, { reach: 12 })),
  place('厢房三间', 19.8, 57.5, WEST), place('厢房三间', -19.8, 57.5, EAST),
  // 东路
  place('厢房三间', 71, 124, WEST), place('厢房三间', 32.5, 124, EAST), place('垂花门', 51.5, 112),
  place('多福轩', 51.5, 90, 0, known('多福轩', `东路的正厅，五间，两边各带一间耳房，院里有一架老藤萝。奕訢在这里会客。${SEEN}`, { reach: 12 })),
  place('藤萝架', 51.5, 103.5), place('厢房三间', 71, 101, WEST), place('厢房三间', 32, 101, EAST), place('垂花门', 51.5, 72),
  place('正房五间', 51.5, 43, 0, known('乐道堂', `东路后院的正房，奕訢平日住在这里。间数和高矮是示意。${SEEN}`, { reach: 12 })),
  place('厢房三间', 71, 57, WEST), place('厢房三间', 32, 57, EAST),
  // 西路
  place('厢房三间', -71, 124, EAST), place('厢房三间', -32.5, 124, WEST), place('垂花门', -51.5, 112),
  place('正房五间', -51.5, 90, 0, known('葆光室', `西路前院的正房，匾是咸丰皇帝给奕訢题的。间数和高矮是示意。${SEEN}`, { reach: 12 })),
  place('厢房三间', -71, 101, EAST), place('厢房三间', -32, 101, WEST), place('垂花门', -51.5, 72),
  place('锡晋斋', -51.5, 46, 0, known('锡晋斋', `西路后院的正房，七间，前后都有廊子，后头接出五间抱厦。屋里有两层的楠木隔断，叫仙楼；和珅照紫禁城宁寿宫的样子做的，后来成了他的罪状。${SEEN}`, { reach: 12 })),
  place('厢房三间', -71, 60, EAST), place('厢房三间', -32, 60, WEST),
  // 后罩楼
  place('后罩楼西', -52.02, 0, 0, { far: 110 }), place('后罩楼东', 52.02, 0, 0, { far: 110 }),
  place('后罩楼中', 0, 0, 0, { far: 110, ...known('后罩楼', `两层的长楼，东西约 156 米，把府邸和花园隔开。后墙上下两排窗，每排 44 个，样子各不相同。哪一扇是什么样没有逐个查到，是示意；当中的过道也是示意。${SEEN}`, { reach: 9 }) }),
  // 花园中路
  place('西洋门', 0, -10, Math.PI, known('西洋门', `花园的正门，汉白玉砌的西洋拱门。里外两面都刻着字，这里没有刻上。${SEEN}`)),
  place('青石山', -20.5, -16.5, 0, { far: 60 }), place('青石山', 22, -16.5, Math.PI, { far: 60 }),
  place('独乐峰', 0, -22, 0, known('独乐峰', `进园迎面的一块太湖石，高约五米，像屏风一样挡着后头的景。${SEEN}`, { reach: 6 })),
  place('安善堂', 0, -58, 0, known('安善堂', `花园里的正厅，五间，前后都带抱厦，对着蝙蝠形的水池。${SEEN}`, { reach: 13 })),
  place('明道堂', 23.6, -46, WEST), place('明道堂', -23.6, -46, EAST), place('廊十二', 15.6, -57.5), place('廊十二', -15.6, -57.5),
  place('滴翠岩', 0, -88, 0, known('滴翠岩', `太湖石堆的大假山，肚子里有个石洞叫秘云洞，洞里藏着康熙皇帝写的「福」字碑。山上三间小厅叫绿天小隐，厅前的平台叫邀月台，两边有斜廊上去。${SEEN}`, { reach: 13 })),
  place('蝠厅', 0, -123, 0, known('蝠厅', `花园最后一座厅，正中五间，前后各出三间抱厦，两边再接耳房，从上头看像一只蝙蝠。${SEEN}`, { reach: 13 })),
  // 花园东路
  place('沁秋亭', 44, -21, 0, known('沁秋亭', `八角亭。亭子地上刻着弯弯的水槽，酒杯漂到谁跟前，谁就作诗喝酒，也叫流杯亭。${SEEN}`, { reach: 6 })),
  place('垂花门', 54, -38), place('明道堂', 72.5, -54, WEST), place('廊十二', 38, -38), place('廊十二', 70, -38),
  place('大戏楼', 54, -92, 0, known('大戏楼', `三个大屋顶前后连成一座，四面都是墙，下雨也能唱戏。里头柱子、墙上画满藤萝花。同治年间建，也有说是光绪初年添的。占地 685 平方米有依据，长宽是按这个数凑的。${SEEN}`, { reach: 20, high: 9 })),
  // 花园西路
  place('榆关', -55, -18, Math.PI, known('榆关', `一小段带垛口的城墙，学的是山海关。清朝的祖先从关外来，修在园里是不忘本的意思。${SEEN}`, { reach: 7 })),
  place('龙王庙', -36, -26, 0, known('龙王庙', `小小一间庙，供着龙王。见恭王府博物馆的介绍，样子是示意。`, { reach: 5 })),
  place('妙香亭', -40, -36, 0, known('妙香亭', `两层的木亭子，平顶。${SEEN}`, { reach: 6 })),
  place('湖心亭', -57, -63, 0, known('湖心亭', `方塘正中的水榭。今天旁边的桥是后来添的，那时要坐小船过去。${SEEN}`, { reach: 17 })),
  place('澄怀撷秀', -55, -106, 0, known('澄怀撷秀', `方塘北面的正房，隔水望着湖心亭。五间是示意。${SEEN}`, { reach: 12 })),
];
/** 蝙蝠形的水池；方塘；滴翠岩前的小水。 */
const BAT: Point[] = [[0, -31.5], [3, -30], [8, -29.5], [12.5, -32], [11.5, -35.5], [7.5, -37], [5, -40.5], [0, -42.5], [-5, -40.5], [-7.5, -37], [-11.5, -35.5], [-12.5, -32], [-8, -29.5], [-3, -30]];
const text = (what: string) => `${what}${SEEN}`;
const WATERS: CityZone[] = [
  { ...always, name: '蝠池', kind: 'water', poly: far(BAT), smooth: true, text: text('形状像一只张开翅膀的蝙蝠，「蝠」和「福」同音。池边种着榆树，榆钱落进水里，也图个吉利。') },
  { ...always, name: '方塘', kind: 'water', poly: box(-71, -82, -43, -45), text: text('花园西路的大水池，当中是湖心亭。大小是示意。') },
  { ...always, name: '滴翠岩前的水', kind: 'water', quiet: true, poly: far([[-9, -76.6], [9, -76.6], [8.4, -79.6], [-8.4, -79.6]]), text: text('假山脚下的一汪水。') },
];
const ZONES: CityZone[] = [
  { ...always, name: '中路', kind: 'palace', build: 'none', poly: box(-25, 8, 25, 176), text: '办大事、行大礼的地方：宫门、二宫门、银安殿、嘉乐堂，一座接一座排在正中一条线上。' },
  { ...always, name: '东路', kind: 'palace', build: 'none', poly: box(25, 8, 78, 136), text: '主人会客、起居的院子，前头是多福轩，后头是乐道堂。' },
  { ...always, name: '西路', kind: 'palace', build: 'none', poly: box(-78, 8, -25, 136), text: '前头是葆光室，后头是锡晋斋，家眷住在这边是示意。' },
  { ...always, name: '萃锦园', kind: 'garden', build: 'none', poly: box(-78, -156, 78, -10), label: far([[0, -146]])[0], text: '恭王府的花园，约两万八千平方米，也分中、东、西三路。1850 年勘察时旧房子大多已经没了，现在的样子一般认为是奕訢时候建的。' },
];
const SIZES: City['sizes'] = [
  { what: '整座王府', value: '南北约 330 米，东西 180 余米，约 61120 平方米', basis: '约数' },
  { what: '府邸和花园', value: '约 32260 和 28860 平方米', basis: '实测' },
  { what: '后罩楼', value: '东西约 156 米（也有写 160 米的），后墙上下各 44 个窗', basis: '实测' },
  { what: '大戏楼', value: '685 平方米；18 米宽、38 米深是按这个数凑的', basis: '示意' },
  { what: '独乐峰', value: '高约 5 米', basis: '约数' },
  { what: '各座房屋的宽、深、高，院子的远近', value: '没有查到公开的实测，照清代官式房屋的比例画', basis: '示意' },
];
const NOTE = '照 1898 年农历四月初（阳历五月下旬）画，那时恭亲王奕訢还住在府里，四月初十他去世。树全绿了，海棠、牡丹的花期已过，荷还没开花，池里只有叶子。宅子原是和珅在乾隆末年盖的，1799 年抄家后给了庆郡王永璘，1851 年改赐奕訢。1921 年银安殿和东西配殿失火烧掉，今天看到的是重建的。花园里各处的名字，多见于奕訢次子载滢后来写的诗。墙、小院、厢房、树木和屋里的摆设是示意。';
const TOWN: City = {
  name: GWF, order: 98, short: '恭王府', title: '恭王府', dynasties: ['清'], places: ['北京'], lead: '从宫门外的街上走进去，过了三进院子，再穿过后罩楼到花园。',
  box: far([[-150, -200]])[0].concat(far([[300, 440]])[0]) as [number, number, number, number], zones: WATERS, walls: [], gates: [], rivers: [],
  grids: [{ ...always, name: '街巷人家', text: '王府四周的胡同，是示意。', rough: true, cols: [[-140, 54], [-80, 50], [-24, 48], [30, 50], [86, 54]].map(([x, w]): Point => [x * SHRINK, w * SHRINK]), rows: [[206, 30]].map(([y, h]): Point => [y * SHRINK, h * SHRINK]) }],
  steps: [{ time: '1898 年', title: '恭亲王奕訢的王府', text: NOTE }],
  walk: { show: 0, start: far([[0, 192.5]])[0], look: 180, steps: ['奕訢还住在这里'], streets: 'open', shops: 0, dress: 'qing', palace: 'brick', avenue: { half: 3, trees: false, ditch: false }, night: ['qing'], notes: {}, marks: GWF_MARKS, clean: [{ ...always, rect: [-78 * SHRINK, -156 * SHRINK, 156 * SHRINK, 340 * SHRINK] }],
    views: ([['宫门', [0, 192], [0, 176]], ['二宫门', [0, 157], [0, 136]], ['银安殿', [0, 123], [0, 92], 6], ['嘉乐堂', [0, 66], [0, 42], 5], ['多福轩', [58, 108.5], [51.5, 88], 4], ['乐道堂', [51.5, 65], [51.5, 43], 4], ['葆光室', [-57, 107.5], [-51.5, 88], 4], ['锡晋斋', [-51.5, 66], [-51.5, 46], 4],
      ['后罩楼', [9, -8.4], [-22, -4], 8], ['西洋门', [0, -19], [0, -10], 6], ['独乐峰', [2.4, -12.4], [0, -22], 6], ['安善堂', [0, -46], [0, -58], 5], ['滴翠岩', [4, -74], [0, -88], 8], ['蝠厅', [0, -107], [0, -123], 4], ['沁秋亭', [49, -29], [44, -21], 5], ['大戏楼', [54, -64], [54, -80], 6],
      ['榆关', [-51, -12.3], [-56, -18], 4], ['龙王庙', [-36, -20.8], [-36, -26], 2], ['妙香亭', [-36, -29], [-40, -36], 8], ['湖心亭', [-40, -57], [-57, -63], 2], ['澄怀撷秀', [-55, -91], [-55, -106], 4], ['蝠池', [0, -27], [0, -50]], ['方塘', [-57, -85], [-57, -63]]] as Array<[string, Point, Point, number?]>).map(([name, at, face, tip]) => ({ ...always, name, at: far([at])[0], face: far([face])[0], ...(tip === undefined ? {} : { tip }) })) },
  compare: { outline: [], palace: [0, 0, 0, 0], size: '', step: 0 }, sizes: SIZES, note: NOTE, source: '恭王府博物馆网站「王府建筑」「怡神所」各篇；高珊、闫月欣《恭王府水法楼营建始末试论》（2025）；北京市政府网站恭王府及花园条。',
} as unknown as City;
export const GONGWANGFU: City = { ...TOWN, zones: [...ZONES, ...WATERS] };
export const isGongwangfu = (city: Pick<City, 'name'>) => city.name === GWF;

/** 树：府里的院子种海棠、槐树，花园里松柏、榆树、柳树。位置是示意。 */
const TREES: Array<[kind: 'broad' | 'willow' | 'pine', x: number, z: number, size: number]> = [
  ['broad', -14, 163, 1.05], ['broad', 14, 163, 1.05], ['broad', -48, 158, 1.1], ['broad', 48, 158, 1.1], ['broad', -66, 148, .95], ['broad', 66, 148, .95], ['broad', -30, 150, .9], ['broad', 30, 150, .9],
  ['pine', -14.5, 128, .72], ['pine', 14.5, 128, .72], ['broad', -9, 58, .62], ['broad', 9, 58, .62], ['broad', 43, 54, .58], ['broad', 60, 54, .58], ['broad', -43, 57, .6], ['broad', -60, 57, .6], ['broad', -43, 104, .62], ['broad', -60, 104, .62], ['broad', -51, 126, .7], ['broad', 45, 126, .7],
  ['broad', -16, -28, .75], ['broad', 16.4, -28, .75], ['broad', -15.5, -38, .8], ['broad', 15.5, -38, .8], ['pine', -26, -68, .9], ['pine', 26, -68, .9], ['pine', -14, -104, .85], ['pine', 14, -104, .85], ['pine', -27, -106, .8], ['pine', 27, -106, .8],
  ['pine', -20, -142, .9], ['broad', -8, -146, .9], ['pine', 6, -143, .95], ['broad', 20, -146, .9], ['broad', 60, -26, .7], ['broad', 72, -30, .8], ['broad', 38, -52, .75], ['pine', 38, -70, .8], ['broad', 72, -72, .85], ['broad', 38, -122, .9], ['pine', 54, -130, .9], ['broad', 70, -126, .9],
  ['willow', -74, -50, .8], ['willow', -74, -66, .85], ['willow', -40.4, -72, .8], ['willow', -40.6, -47, .72], ['broad', -74, -30, .8], ['pine', -64, -28, .75], ['broad', -72, -94, .8], ['broad', -38, -94, .8], ['pine', -66, -126, .9], ['broad', -48, -130, .95], ['pine', -38, -140, .9], ['broad', -70, -144, .9],
];
/** 池里的荷叶：靠边几丛，当中留出水面。四月初只有叶子。 */
const PADS: Array<[x: number, z: number, size: number]> = [[-8.6, -33, .62], [8.4, -33.2, .62], [2.8, -39.6, .55], [-67.5, -78, 1.05], [-63.6, -79, .9], [-68, -72.6, .9], [-46.5, -78.4, 1], [-46.8, -73.6, .85], [-67.6, -48.6, .95], [-63.4, -47.6, .8]];
const ring = (x0: number, z0: number, x1: number, z1: number): Point[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** 树根底下、花园里是草，别处是踩实的土；方砖路由零件「府地」「园路」铺。 */
export function buildGongwangfu(rich?: Rich): WalkWorld {
  const own: THREE.BufferGeometry[] = [];
  const world = buildWorld(TOWN, 0, rich, ({ blocks, group, paints, plot }) => {
    const plate = (points: Point[], y: number, paint: THREE.Material) => { const geometry = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2); const uv = geometry.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 22, uv.getY(i) / 22); own.push(geometry); const mesh = new THREE.Mesh(geometry, paint); mesh.position.y = y; mesh.receiveShadow = true; group.add(mesh); };
    plate(ring(-700, -700, 700, 700), -.05, paints.grass); plate(ring(-150, -10, 150, 240), -.012, paints.ground); plate(ring(-78, -156, 78, -10), -.008, paints.grass);
    TREES.forEach(([kind, x, z, size]) => { const luck = luckAt(x, z, 3); if (setTree(plot(x, z), kind, luck, x, 0, z, luck * 6.28, size)) blocks.add(x, z, .5, .5, 3); });
    PADS.forEach(([x, z, size]) => setProp(plot(x, z), 'lotus-leaf', put3(x, .02, z, luckAt(x, z) * 6.28, size, size, size)));
    return { box: [-150, -200, 150, 240], bare: [ring(-78, 8, 78, 176)], rivers: [], wild: [], cottages: [], fields: [], tidy: true, keep: (x, z, r) => Math.abs(x) - r < 80 && z + r > -158 && z - r < 200 };
  });
  world.fine = true; const { dispose } = world; world.dispose = () => { dispose(); own.forEach((item) => item.dispose()); }; return world;
}
