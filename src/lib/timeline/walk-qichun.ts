/** 绮春园约 1814 年：叫什么、头一眼看哪、谁在里头当差、说什么话。怎么搭在 walk-isles.ts，和长春园共用；坐标和西洋楼共用，原点在大水法石龛。
 *  新房子在 scripts/walk/blender/marks_qichun.py 里建模：几样能拼的殿、穿堂、抱厦，加上宫门、戏台、正觉寺、承露台；小殿、廊子、院墙、码头借四十景那一份，石头借 public/walk/stone/taihu.bin。
 *  房子摆在哪写在 src/cities/绮春园.json，小路、墙、土山、花木、成批画的房子写在 walk-qichun-plan.json，都由 docs/长春园/layout_qichun.py 算好、查过不相撞。依据见 docs/长春园/资料.md 第十一节。 */
import plan from './walk-qichun-plan.json';
import { isles } from './walk-isles';
import type { Point } from './city-model';
import type { IsleGarden, Post } from './walk-ymy';

export const QICHUN = '绮春园';
/** 街景里各处叫什么：没有街，也不叫城外。 */
export const QICHUN_CALLED: Record<string, string> = { 街上: '绮春园园路', 城外: '绮春园' };
/** 头一眼：站在新宫门前的广场上，朝北望着宫门。 */
export const QICHUN_FIRST = { x: -218, z: 1432, y: 0, yaw: 180, pitch: 4, hour: 'day' } as const;

/** 凤麟洲两座小岛没有查到通岸的桥，坐船去：东湖岸上三个码头，西岛南头一个。 */
const PIERS: Point[] = [[-218, 1095.6], [-90, 1096.6], [-257, 926]]; const HOME: Point = [-177.6, 957.6];
const onIsles = ([x, z]: Point) => x > -206 && x < -108 && z > 908 && z < 970;
/** 从 from 去 to 要不要坐船：要的话先走到哪个码头。 */
export const qichunFerry = (from: Point, to: Point): Point | null => { const [here, there] = [onIsles(from), onIsles(to)]; if (here === there) return null; if (here) return HOME; const far = ([x, z]: Point) => Math.hypot(x - from[0], z - from[1]); return [...PIERS].sort((p, q) => far(p) - far(q))[0]; };

/** 站在哪、干什么。园里没有老百姓；正觉寺里是喇嘛。路线走到头停一会儿再回来。 */
export const QICHUN_POSTS: Array<Post & { from: number }> = [
  { from: 0, who: '侍卫', at: [-224.4, 1404.6], face: 0, doing: '守新宫门' }, { from: 0, who: '侍卫', at: [-211.6, 1404.6], face: 0, doing: '守新宫门' }, { from: 0, who: '侍卫', at: [-233, 1424], face: Math.PI / 2, doing: '在朝房前站班' }, { from: 0, who: '管园官员', at: [-208, 1428], walk: [[-208, 1428], [-208, 1412], [-214, 1408]], doing: '等着进宫门' },
  { from: 0, who: '侍卫', at: [-211.4, 1366], face: 0, doing: '守迎晖门' }, { from: 0, who: '太监', at: [-215, 1345], walk: [[-215, 1345], [-240, 1343], [-247, 1320]], doing: '往敷春堂送东西' }, { from: 0, who: '太监', at: [-222, 1312], walk: [[-222, 1312], [-214, 1310]], doing: '扫中和堂前的院子' },
  { from: 0, who: '太监', at: [-212, 1246], face: 0, doing: '在敷春堂前听差' }, { from: 0, who: '宫女', at: [-232, 1210], walk: [[-232, 1210], [-232, 1190], [-222, 1188]], doing: '往后殿送茶' }, { from: 0, who: '宫女', at: [-206, 1166], walk: [[-206, 1166], [-206, 1160], [-214, 1159]], doing: '往问月楼送点心' }, { from: 0, who: '花匠', at: [-262, 1202], face: 2.4, doing: '收拾翠合轩前的花木' },
  { from: 0, who: '太监', at: [-78, 1206], walk: [[-78, 1206], [-110, 1207.6], [-130, 1208]], doing: '往蔚藻堂去' }, { from: 0, who: '管水匠役', at: [-212, 1097], face: Math.PI, doing: '看湖里的水位' },
  { from: 0, who: '太监', at: [-316, 977.4], face: 0, doing: '守涵秋馆的殿门' }, { from: 0, who: '太监', at: [-278, 950], walk: [[-278, 950], [-275, 938], [-268, 930]], doing: '往承露台添香' }, { from: 0, who: '侍卫', at: [-257.6, 930], face: Math.PI / 2, doing: '守东湖的码头' },
  { from: 0, who: '太监', at: [-392, 946], walk: [[-392, 946], [-410, 946]], doing: '摆看戏的椅子' }, { from: 0, who: '太监', at: [-405.6, 949.4], face: Math.PI, doing: '看着戏台' }, { from: 0, who: '太监', at: [-180.6, 942], face: 0, doing: '在凤麟洲值房当差' },
  { from: 0, who: '花匠', at: [-505, 943.6], face: 1.2, doing: '捞小池里的落叶' }, { from: 0, who: '宫女', at: [-484, 928], walk: [[-484, 928], [-506, 927], [-520, 923]], doing: '往春泽斋送东西' }, { from: 0, who: '太监', at: [-516, 1000.6], face: 0, doing: '守生冬室' },
  { from: 0, who: '太监', at: [-657, 1071], walk: [[-657, 1071], [-657, 1087], [-650, 1092]], doing: '给四宜书屋送书' }, { from: 0, who: '管园官员', at: [-668, 1050], face: Math.PI, doing: '点四宜书屋的房间数' }, { from: 0, who: '花匠', at: [-640, 1093.4], face: 0, doing: '修土山上的树枝' },
  { from: 0, who: '花匠', at: [-480, 1226], face: Math.PI, doing: '给澄心堂前的花台培土' }, { from: 0, who: '管园官员', at: [-496, 1225], face: Math.PI, doing: '查看刚完工的澄心堂' }, { from: 0, who: '挑水人', at: [-440, 1180], walk: [[-440, 1180], [-440, 1212], [-440, 1240]], doing: '给岛上的花木挑水' }, { from: 0, who: '侍卫', at: [-290, 1296], face: -Math.PI / 2, doing: '守去鉴碧亭的木桥' },
  { from: 0, who: '喇嘛', at: [-464, 1446], face: 0, doing: '看守山门' }, { from: 0, who: '喇嘛', at: [-478, 1428], walk: [[-478, 1428], [-478, 1436], [-464, 1436], [-462, 1428]], doing: '扫院子' }, { from: 0, who: '喇嘛', at: [-466, 1384], face: Math.PI, doing: '等着上殿念经' }, { from: 0, who: '喇嘛', at: [-474, 1386], face: Math.PI, doing: '等着上殿念经' }, { from: 0, who: '喇嘛', at: [-487, 1352], walk: [[-487, 1352], [-484, 1340], [-484, 1328]], doing: '绕着文殊亭走' }, { from: 0, who: '太监', at: [-464, 1291.6], face: Math.PI, doing: '守正觉寺后门' },
];
/** 他们说的话，句句有出处。 */
const SITE = '「梦回圆明园」网站';
export const QICHUN_WORDS: Array<{ who: Post['who']; from: number; says: Array<[text: string, source: string]> }> = [
  { who: '侍卫', from: 0, says: [['这座新宫门是嘉庆十四年建成的，三间，外头东西朝房各五间。', '360百科「绮春园」词条']] },
  { who: '太监', from: 0, says: [['过了月牙河的桥是二宫门，再往里才是迎晖殿、中和堂。', '360百科「绮春园」词条'], ['敷春堂前后殿各五间，当中有三间穿堂连着。', `${SITE}的敷春堂说明`], ['嘉庆六年，总管太监奏请给敷春堂、展诗应律这几处添闸军。', '刘阳整理的绮春园各景旧档']] },
  { who: '管园官员', from: 0, says: [['四宜书屋是嘉庆十年建成的，房二十座，一共五十八间。', `${SITE}的四宜书屋说明`], ['澄心堂两边各有一套六间的套殿，东边叫绮旭轩，西边叫垂虹榭。', `${SITE}的澄心堂说明`]] },
  { who: '花匠', from: 0, says: [['四宜书屋和生冬室中间隔着一道河。', `${SITE}的四宜书屋说明`]] },
  { who: '喇嘛', from: 0, says: [['每月初一、初八、十三、十五，寺里出十个人上殿念经。', `${SITE}的正觉寺说明`], ['寺里达喇嘛两位，小喇嘛四十人，是从香山宝谛寺派来的。', `${SITE}的正觉寺说明`], ['文殊菩萨骑的是青狮，外头包金，底下是汉白玉的石台。', `${SITE}的正觉寺说明`]] },
];

const make = isles(plan as Parameters<typeof isles>[0]);
export const QICHUN_GARDEN: IsleGarden = { called: QICHUN_CALLED, first: QICHUN_FIRST, posts: QICHUN_POSTS, words: QICHUN_WORDS, kinds: ['monk'], make: () => { const garden = make(); return { ...garden, build: (...all) => ({ ...garden.build(...all), ferry: qichunFerry }) }; } };
