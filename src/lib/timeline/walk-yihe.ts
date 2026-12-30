/** 颐和园：第 0 步是 1790 年前后的清漪园（人和话在 walk-yihe-old.ts），第 1 步是约 1896—1898 年。叫什么、头一眼看哪、谁在里头当差、说什么话。怎么搭在 walk-isles.ts，和长春园、绮春园共用；山在 walk-isles-relief.ts。
 *  坐标是真实的米，原点在佛香阁正中，x 往东、z 往南，按前山中轴转正；湖边的地算 0。
 *  房子摆在哪写在 src/cities/颐和园.json，山、小路、墙、长廊、花木写在 walk-yihe-plan.json，都由 docs/颐和园/layout_yihe.py 算好、查过不相撞。依据见 docs/颐和园/资料.md。 */
import plan from './walk-yihe-plan.json';
import { isles, type Isles } from './walk-isles';
import type { WalkWorld } from './walk-world';
import { hideBehind, joinLoners } from './walk-yihe-hide';
import { QINGYI_POSTS, QINGYI_WORDS } from './walk-yihe-old';
import type { IsleGarden, Post } from './walk-ymy';

export const YIHE = '颐和园';
/** 街景里各处叫什么：没有街，也不叫城外。 */
export const YIHE_CALLED: Record<string, string> = { 街上: '园路', 城外: '颐和园' };
/** 头一眼：站在湖边码头上，朝北望着云辉玉宇牌楼、排云门，一直望到佛香阁。 */
export const YIHE_FIRST = { x: 0, z: 181, y: 0, yaw: 180, pitch: 9, hour: 'day' } as const;
/** 站在哪、干什么。园里没有老百姓；不照真人做，也不出现太后和皇帝。站在石台、殿前台子上的写 up（脚下多高），只站着不走动。 */
export const YIHE_POSTS: Array<Post & { from: number; to?: number }> = [
  ...QINGYI_POSTS,
  // 东宫门、仁寿殿
  { from: 0, who: '侍卫', at: [662, 181.6], face: Math.PI / 2, doing: '守东宫门' }, { from: 0, who: '侍卫', at: [662, 192.4], face: Math.PI / 2, doing: '守东宫门' }, { from: 1, who: '管园官员', at: [634, 176], walk: [[634, 176], [622, 178], [604, 184]], doing: '等着进仁寿门' }, { from: 1, who: '侍卫', at: [596, 181], face: Math.PI / 2, doing: '守仁寿门' },
  { from: 1, who: '大臣', at: [540, 180], face: -Math.PI / 2, doing: '等着叫进殿' }, { from: 1, who: '大臣', at: [541.6, 199], face: -Math.PI / 2, doing: '等着叫进殿' }, { from: 1, who: '武官', at: [545, 201.4], face: -Math.PI / 2, doing: '等着叫进殿' }, { from: 1, who: '太监', at: [530, 183], walk: [[530, 183], [530, 197]], doing: '在仁寿殿前传话' },
  // 玉澜堂、宜芸馆、乐寿堂
  { from: 0, who: '太监', at: [431.6, 185], face: 0, doing: '在玉澜堂前听差' }, { from: 0, who: '太监', at: [437.6, 203], walk: [[437.6, 203], [437, 190]], doing: '往玉澜堂送东西' }, { from: 1, who: '宫女', at: [428, 141], walk: [[428, 141], [434, 136], [441, 126]], doing: '往宜芸馆送茶' }, { from: 1, who: '太监', at: [365, 96], walk: [[365, 96], [366, 108], [380, 108]], doing: '扫乐寿堂的院子' }, { from: 1, who: '宫女', at: [384, 92.6], walk: [[384, 92.6], [380, 100], [364, 101]], doing: '往乐寿堂送点心' }, { from: 0, who: '太监', at: [366, 126.4], face: 0, doing: '守水木自亲码头' },
  // 德和园：台上两个戏班的人，台下伺候听戏的
  { from: 1, who: '戏班', at: [484.4, 100.4], up: 1.23, face: Math.PI, doing: '在台上走台步' }, { from: 1, who: '戏班', at: [488.8, 101.6], up: 1.23, face: Math.PI, doing: '在台上排戏' }, { from: 1, who: '太监', at: [478.6, 86.4], face: 0, doing: '摆听戏的茶点' }, { from: 1, who: '太监', at: [496, 88], walk: [[496, 88], [500, 96], [500, 106]], doing: '往看戏廊送茶' }, { from: 1, who: '管园官员', at: [493.6, 87], face: 0, doing: '看着排戏' },
  // 长廊一带
  { from: 0, who: '侍卫', at: [327, 101.8], face: -Math.PI / 2, doing: '守邀月门' }, { from: 0, who: '太监', at: [300, 105], walk: [[300, 105], [262, 105.4], [228, 106]], doing: '沿着长廊去传话' }, { from: 0, who: '花匠', at: [150, 110], face: 0, doing: '看湖边的荷花' }, { from: 0, who: '管水匠役', at: [122, 118], face: 0, doing: '看湖里的水位' }, { from: 0, who: '挑水人', at: [62, 156], walk: [[62, 156], [78, 146], [92, 134]], doing: '给前山的花木挑水' }, { from: 0, who: '太监', at: [-96, 142], walk: [[-96, 142], [-118, 128], [-138, 123]], doing: '往听鹂馆去' }, { from: 0, who: '花匠', at: [-170, 126], face: 0, doing: '收拾湖边的柳树' },
  // 前山中路
  { from: 1, who: '侍卫', at: [-4.8, 157.4], face: 0, doing: '守排云门' }, { from: 1, who: '侍卫', at: [4.8, 157.4], face: 0, doing: '守排云门' }, { from: 1, who: '太监', at: [-8, 134], walk: [[-8, 134], [8, 134]], doing: '扫排云门里的院子' }, { from: 1, who: '管园官员', at: [7, 98], face: Math.PI, doing: '查看排云殿' }, { from: 1, who: '太监', at: [3.6, 84], up: 7.2, face: 0, doing: '守排云殿' }, { from: 1, who: '太监', at: [8, 47], up: 21, face: 0, doing: '在德晖殿前听差' }, { from: 1, who: '太监', at: [-6.4, 15.6], up: 41, face: 0, doing: '往佛香阁添香' }, { from: 0, who: '太监', at: [9.6, -36], walk: [[9.6, -36], [-4, -36]], doing: '扫智慧海前的平台' },
  // 两边
  { from: 0, who: '太监', at: [54.6, 6], face: 0, doing: '看守石碑' }, { from: 0, who: '太监', at: [-61, 14], face: 0, doing: '看守铜亭' }, { from: 0, who: '太监', at: [-262, 105], walk: [[-262, 105], [-254, 108]], doing: '在听鹂馆前当差' }, { from: 0, who: '花匠', at: [-250, 39], face: .4, doing: '收拾画中游前的树' }, { from: 1, who: '花匠', at: [498, -33], face: 0, doing: '收拾景福阁前的花木' },
  // 东堤：文昌阁、知春亭、铜牛、十七孔桥
  { from: 0, who: '侍卫', at: [478.6, 325.4], face: Math.PI, doing: '守文昌阁城门' }, { from: 0, who: '侍卫', at: [485.4, 325.4], face: Math.PI, doing: '守文昌阁城门' }, { from: 0, who: '太监', at: [427.6, 313], face: -Math.PI / 2, doing: '收拾知春亭' }, { from: 0, who: '挑水人', at: [508, 460], walk: [[508, 460], [509, 500], [508, 560]], doing: '给东堤的柳树挑水' }, { from: 0, who: '管水匠役', at: [376.6, 978], face: -2.2, doing: '在铜牛旁边看水位' }, { from: 0, who: '太监', at: [278, 981.2], walk: [[278, 981.2], [215, 949.2], [152, 917]], doing: '过十七孔桥往龙王庙去' }, { from: 0, who: '船工', at: [340, 984.4], face: Math.PI, doing: '在码头上看船' },
  // 南湖岛
  { from: 0, who: '太监', at: [126.4, 887], face: 0, doing: '守龙王庙门' }, { from: 0, who: '太监', at: [101, 896], walk: [[101, 896], [98, 880], [98, 862]], doing: '扫南湖岛的路' }, { from: 1, who: '管园官员', at: [113, 820.6], up: 5.42, face: Math.PI, doing: '在涵虚堂前查看' }, { from: 0, who: '船工', at: [103, 909.6], face: 0, doing: '等着摆渡' },
  // 西堤、耕织图、石舫
  { from: 0, who: '船工', at: [-609.4, 637], face: Math.PI / 2, doing: '在玉带桥边看船' }, { from: 1, who: '武官', at: [-765, 249], face: -Math.PI / 2, doing: '在水操学堂前' }, { from: 1, who: '太监', at: [-372.6, 101], up: 1.55, face: 0, doing: '擦洗石舫的栏杆' }, { from: 0, who: '船工', at: [-343.6, 131.6], face: 0, doing: '收拾小船' }, { from: 0, who: '太监', at: [-431, 56], face: Math.PI / 2, doing: '在荇桥西头当差' },
  // 后山、后湖
  { from: 0, who: '侍卫', at: [28.6, -345], face: 0, doing: '守北边园门' }, { from: 0, who: '侍卫', at: [38.6, -345], face: 0, doing: '守北边园门' }, { from: 0, who: '侍卫', at: [-386.4, -97], face: 0, doing: '守宿云檐城关' }, { from: 0, who: '船工', at: [12, -270.4], face: Math.PI, doing: '在后湖边看船' }, { from: 0, who: '船工', at: [336, -251], face: Math.PI, doing: '收拾后湖的小船' }, { from: 0, who: '管水匠役', at: [116, -236], face: Math.PI / 2, doing: '看沟口的水' },
  { from: 1, who: '太监', at: [55, -138.6], walk: [[55, -138.6], [62, -128]], doing: '扫香岩宗印之阁前的平台' }, { from: 1, who: '管园官员', at: [30, -250], face: Math.PI, doing: '查看后山的旧台基' }, { from: 0, who: '花匠', at: [-176, -243], walk: [[-176, -243], [-192, -250], [-212, -258]], doing: '收拾后山的林子' }, { from: 0, who: '太监', at: [208, -92], face: -1.2, doing: '看守多宝塔' }, { from: 1, who: '太监', at: [584, -228], face: Math.PI, doing: '打扫眺远斋' },
  // 谐趣园
  { from: 1, who: '侍卫', at: [624, -65], face: -Math.PI / 2, doing: '守谐趣园的门' }, { from: 1, who: '太监', at: [664, -106.6], walk: [[664, -106.6], [690, -107], [698, -106]], doing: '在涵远堂前当差' }, { from: 1, who: '宫女', at: [641, -62], walk: [[641, -62], [640.6, -73], [644, -78]], doing: '往澄爽斋送茶' }, { from: 1, who: '宫女', at: [720, -99], face: -Math.PI / 2, doing: '在知春堂前等着' }, { from: 1, who: '花匠', at: [678.2, -60], face: -Math.PI / 2, doing: '看池里的荷花' },
];
/** 他们说的话，句句有出处。只说园子的事，不议论时政。 */
const WIKI = '中文维基百科「颐和园」条'; const OX = '澎湃新闻「颐和园铜牛」一文（m.thepaper.cn/baijiahao_11385740）'; const LUOGUO = '北京旅游网「绣漪桥」（visitbeijing.com.cn/article/47Qru3cYAe7）'; const YUDAI = '买购网「玉带桥」介绍（maigoo.com/citiao/142986.html）'; const TOUR = '北京旅游网「颐和园·天下第一大戏楼」';
export const YIHE_WORDS: IsleGarden['words'] = [
  ...QINGYI_WORDS,
  { who: '侍卫', from: 1, says: [['文昌阁原先是三层，重建以后改成两层。', WIKI], ['这座东宫门是园子的正门，门额上三个字是皇上写的。', WIKI], ['门前这对铜狮子，是清漪园时候留下来的。', WIKI], ['仁寿门外南北两排是九卿房，各衙门的官员来了在这里等。', '携程网友游记里对东宫门各处的介绍（gs.ctrip.com）'], ['这座北宫门先前叫北楼门，上下两层，七间。', '新浪博客「颐和园的围墙和园门」（blog.sina.com.cn/s/blog_c29a76110102ynur.html）']] },
  { who: '太监', from: 1, says: [['涵虚堂先前是三层的望蟾阁，重修的时候改成了一层。', WIKI], ['龙王庙的正名叫广润灵雨祠。', WIKI], ['石舫上的楼烧过一回，光绪十九年改成洋式的，木头刷得跟大理石一样。', '英文维基百科「Marble Boat」条'], ['佛香阁是光绪十七年动工、二十年完的工，照旧样子重建的。', '网载书摘「佛香阁」一节（m.webook.qq.com/read/1036212399/9）'], ['乐寿堂是光绪十三年重建的，门外就是水木自亲码头。', WIKI], ['长廊从邀月门到石丈亭，一共二百七十三间。', '买购网「颐和园长廊」介绍（maigoo.com）'], ['大戏楼没盖好以前，太后听戏多在听鹂馆。', WIKI], ['从排云殿后头上德晖殿，要走八十九级石阶。', '买购网「德晖殿」介绍（maigoo.com）'], ['香岩宗印之阁先前是三层的，重修的时候改成一层。', '搜狐「四大部洲」一文（sohu.com/a/281766469_799343）'], ['后山那些台子早先都有殿，咸丰十年烧了，没有再修。', WIKI], ['眺远斋又叫看会楼，四月初八在这儿看得见去妙峰山的香会。', '北京市公园管理中心「眺远斋」（gygl.beijing.gov.cn）']] },
  { who: '管园官员', from: 1, says: [['景福阁原先叫昙花阁，光绪十七年动工改建，十九年完工。', '《新京报》2023年景福阁修缮报道'], ['宝云阁连瓦都是铜铸的，乾隆二十年造的，高两丈多。', `${WIKI}`], ['大戏楼光绪十七年动工，二十一年才盖好。', TOUR]] },
  { who: '大臣', from: 1, says: [['清漪园的时候这里叫勤政殿，重建以后改叫仁寿殿。', WIKI], ['太后万寿，百官就在排云殿前行礼。', '买购网「排云殿」介绍（maigoo.com）']] },
  { who: '宫女', from: 1, says: [['宜芸馆乾隆年间是藏书的地方，如今是皇后住着。', WIKI], ['乐寿堂里装了电灯，宫里头一批用上的。', WIKI], ['谐趣园先前叫惠山园，嘉庆年间才改的名。', '《新京报》谐趣园一文（bjnews.com.cn/detail/155143617314352.html）'], ['知鱼桥的名字，说的是庄子和惠子在桥上看鱼。', '买购网「谐趣园」介绍（maigoo.com/citiao/1100838.html）']] },
  { who: '戏班', from: 1, says: [['这戏台一共三层，打上头数叫福台、禄台、寿台。', TOUR], ['顶上有天井，脚底下有地井，演神仙的能从上头下来。', TOUR]] },
  { who: '花匠', from: 1, says: [['西堤上六座桥，是仿着杭州苏堤修的。', WIKI], ['豳风桥先前叫桑苎桥，避咸丰爷的名讳才改的。', WIKI], ['长廊中间四座亭子，打东头数是留佳、寄澜、秋水、清遥。', '英文维基百科「Long Corridor」条'], ['画中游中间是八角楼，两边一座叫爱山楼，一座叫借秋楼。', WIKI]] },
  { who: '船工', from: 1, says: [['从玉带桥底下往西划，水路通到玉泉山。', YUDAI], ['南边绣漪桥俗名罗锅桥，坐船从长河来，过了它就进昆明湖。', LUOGUO], ['早先御船进湖，得有纤夫在岸上拉。', LUOGUO], ['打半壁桥底下过去，就是后湖。', '携程「后溪河」介绍（gs.ctrip.com/html5/you/sight/beijing1/2037704.html）'], ['后湖一共二里来长，窄的地方像条河。', '携程「后溪河」介绍（gs.ctrip.com/html5/you/sight/beijing1/2037704.html）']] },
  { who: '武官', from: 1, says: [['耕织图那片地方，圈到园墙外头，设了水操学堂。', WIKI]] },
  { who: '挑水人', from: 1, says: [['十七孔桥长四十多丈，桥栏上的石狮子有五百多只。', '《北京日报》2025年12月24日颐和园一文（news.bjd.com.cn/2025/12/24/11482771.shtml）']] },
  { who: '管水匠役', from: 1, says: [['这头铜牛是乾隆二十年铸的，身上原来镀着金，背上有八十个篆字。', OX], ['这昆明湖是人工挖出来的，挖出来的土堆到万寿山上去了。', '英文维基百科「Summer Palace」条']] },
];

/** 平面图平时存 1896—1898 年的；清漪园那一步只记差在哪：去掉第几条、添上哪几条（docs/颐和园/layout_merge.py 写的）。 */
type Plan = Record<string, unknown>; const { early, ...late } = plan as unknown as { early: Record<string, { cut?: number[]; add?: unknown[]; all?: unknown }> } & Plan;
export const planAt = (step: number): Plan => (step >= 1 ? late : { ...late, ...Object.fromEntries(Object.entries(early).map(([key, { cut = [], add = [], all }]) => { const gone = new Set(cut); return [key, all ?? [...(late[key] as unknown[]).filter((_, i) => !gone.has(i)), ...add]]; })) });
/** 只留眼下这一步的一份，换步就丢掉重算，两步不一起占内存。 */
let kept: { step: number; garden: () => Isles } | null = null;
const gardenAt = (step: number) => { if (kept?.step !== step) kept = { step, garden: isles(planAt(step)) }; return kept.garden(); };
/** 昆明湖边、船上、桥上看得远：湖面南北一千八百多米，照平常的雾，从南湖岛看不到对面的万寿山。离水越近放得越开；后山的小水面不算。 */
const lakeside = (wet: (x: number, z: number) => boolean) => { let [was, now] = ['', 1]; return (x: number, z: number) => { const key = `${Math.round(x / 4)},${Math.round(z / 4)}`; if (key === was) return now; was = key; now = 1; if (z > 120 || (x < -330 && z > -60)) for (const [r, more] of [[0, 1.8], [14, 1.8], [30, 1.8], [55, .9]]) if (Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4).some((a) => wet(x + Math.cos(a) * r, z + Math.sin(a) * r))) { now = 1 + more; break; } return now; }; };
/** 桥头引道两边（底下是岸、不是水的那一截）各立一道看不见的短墙，紧贴在栏杆外头。人本来就上不去；可带路先看的大概图不认栏杆，以为从岸边能横着上桥，照着它找会把半座山都翻一遍也找不到。 */
const flank = (world: WalkWorld) => { for (const { x, z, turn, length, wide, name } of world.bridges) { if (!name) continue; const [c, s] = [Math.cos(turn), -Math.sin(turn)]; for (const end of [1, -1]) for (const side of [1, -1]) { const at = (l: number): [number, number] => [x + c * l * end - s * side * (wide / 2 + .55), z + s * l * end + c * side * (wide / 2 + .55)]; const far = length / 2 - .6; let near = far; while (near > length / 4 && !world.water(...at(near - .5))) near -= .5; if (far - near < 1.8) continue; const [u, v] = at((far + near) / 2); world.blocks.add(u, v, far - near, .5, world.height(u, v) + 2, turn, -1); } } };
/** 凤凰墩四面是水、没有桥，只能坐船去：带路先带到最近的码头（绣漪桥北边的东堤上）。 */
const PHOENIX = { at: [81, 1773], r: 30 } as const;
const ferryOf = (world: WalkWorld): WalkWorld['ferry'] => { let pier: [number, number] | null = null; const on = ([x, z]: readonly [number, number]) => Math.hypot(x - PHOENIX.at[0], z - PHOENIX.at[1]) < PHOENIX.r;
  const find = (): [number, number] | null => { const near = (world.quays ?? []).map(({ line: [[ax, az], [bx, bz]] }): [number, number] => [(ax + bx) / 2, (az + bz) / 2]).sort((a, b) => Math.hypot(a[0] - PHOENIX.at[0], a[1] - PHOENIX.at[1]) - Math.hypot(b[0] - PHOENIX.at[0], b[1] - PHOENIX.at[1])); for (const [x, z] of near) for (let r = 0; r < 4; r += .5) for (let k = 0; k < 12; k += 1) { const p: [number, number] = [x + Math.cos(k * Math.PI / 6) * r, z + Math.sin(k * Math.PI / 6) * r]; if (!world.wet(...p) && world.blocks.free(...p, .4)) return p; } return null; };
  return (from, to) => (on(to) && !on(from) ? (pier ??= find()) : null); };
const make: IsleGarden['make'] = () => ({ heapHigh: (x, z) => gardenAt(kept?.step ?? 1).heapHigh(x, z), build: (city, step, ...rest) => { const garden = gardenAt(step); const world = garden.build(city, step, ...rest); flank(world); const walls = joinLoners(world.group); let sight = 0; const hide = hideBehind(world.group, garden.heapHigh, [-480, -340, 520, 110]); return { ...world, grow: (camera) => { const fresh = world.grow?.(camera) ?? false; hide.look(camera.position, sight); return fresh; }, /* 画倒影前后会拿近的、远的各叫一遍，末了总是远的 */ cull: (x, z, far) => { sight = far; world.cull(x, z, far); walls.choose(x, z, far); }, dispose: () => { walls.dispose(); world.dispose(); }, open: lakeside(world.wet), ferry: ferryOf(world), detour: 620 /* 从前山走去南湖岛，得先绕到最东边的堤上 */ }; } });
export const YIHE_GARDEN: IsleGarden = { called: YIHE_CALLED, first: YIHE_FIRST, posts: YIHE_POSTS, words: YIHE_WORDS, make };
