/** 长春园（西洋楼以外）1790 年前后：叫什么、头一眼看哪、谁在里头当差、说什么话。怎么搭在 walk-isles.ts，和绮春园共用；坐标和西洋楼共用，原点在大水法石龛。
 *  新房子在 scripts/walk/blender/marks_changchun.py 里建模，小殿、廊子、院墙借四十景那一份，石头借 public/walk/stone/taihu.bin；
 *  房子摆在哪写在 src/cities/长春园.json，小路、墙、土山、花木写在 walk-changchun-plan.json，都由排版脚本算好、查过不相撞。依据见 docs/长春园/资料.md。 */
import plan from './walk-changchun-plan.json';
import { isles } from './walk-isles';
import type { IsleGarden, Post } from './walk-ymy';

export const CHANGCHUN = '长春园';
/** 街景里各处叫什么：没有街，也不叫城外。 */
export const CHANGCHUN_CALLED: Record<string, string> = { 街上: '长春园园路', 城外: '长春园墙外' };
/** 头一眼：站在宫门前的广场上，朝北望着宫门。 */
export const CHANGCHUN_FIRST = { x: 104, z: 848, y: 0, yaw: 180, pitch: 4, hour: 'day' } as const;

/** 站在哪、干什么。园里没有老百姓。路线走到头停一会儿再回来。 */
export const CHANGCHUN_POSTS: Array<Post & { from: number }> = [
  { from: 0, who: '侍卫', at: [97.6, 806.6], face: 0, doing: '守宫门' }, { from: 0, who: '侍卫', at: [110.4, 806.6], face: 0, doing: '守宫门' }, { from: 0, who: '侍卫', at: [82, 826], face: Math.PI / 2, doing: '在朝房前站班' },
  { from: 0, who: '管园官员', at: [109, 838], walk: [[109, 838], [109, 868], [96, 872]], doing: '等着进宫门' }, { from: 0, who: '太监', at: [100, 764], walk: [[100, 764], [100, 740], [92, 738]], doing: '往澹怀堂送茶' },
  { from: 0, who: '太监', at: [62, 684], walk: [[62, 684], [54, 676], [53, 666]], doing: '往含经堂去' }, { from: 0, who: '侍卫', at: [49.6, 611], face: Math.PI / 2, doing: '守长春桥' },
  { from: 0, who: '侍卫', at: [-1, 496.8], face: 0, doing: '守含经堂的宫门' }, { from: 0, who: '侍卫', at: [11, 496.8], face: 0, doing: '守含经堂的宫门' },
  { from: 0, who: '太监', at: [-14, 454], walk: [[-14, 454], [-14, 468], [2, 469]], doing: '扫院子' }, { from: 0, who: '宫女', at: [24, 422], walk: [[24, 422], [10, 422], [10, 414]], doing: '往淳化轩送东西' },
  { from: 0, who: '太监', at: [65, 372], face: -Math.PI / 2, doing: '在买卖街扮掌柜' }, { from: 0, who: '太监', at: [65.4, 414], walk: [[65.4, 414], [65.4, 440], [66, 456]], doing: '在买卖街扮买东西的人' }, { from: 0, who: '太监', at: [65, 398], face: -Math.PI / 2, doing: '在买卖街扮伙计' },
  { from: 0, who: '花匠', at: [-18, 407.4], face: Math.PI, doing: '收拾三友轩的假山' }, { from: 0, who: '花匠', at: [8, 336], face: 0, doing: '修树枝' },
  { from: 0, who: '侍卫', at: [-233, 574], face: 0, doing: '守静便趣宫门' }, { from: 0, who: '太监', at: [-229.4, 497], face: -Math.PI / 2, doing: '喂圆鱼池里的鱼' }, { from: 0, who: '管水匠役', at: [-262, 576], walk: [[-262, 576], [-232, 579]], doing: '看水位' },
  { from: 0, who: '挑水人', at: [-391, 480], walk: [[-391.6, 480], [-391.6, 540], [-392, 580]], doing: '给西岸的花木挑水' }, { from: 0, who: '花匠', at: [-206, 556], face: Math.PI, doing: '刷洗小有天园的石头' },
  { from: 0, who: '太监', at: [174, 541.6], face: 0, doing: '守玉玲珑馆的板桥' }, { from: 0, who: '宫女', at: [205.6, 516], walk: [[205.6, 516], [206, 490], [205, 470]], doing: '往鹤安斋送东西' }, { from: 0, who: '花匠', at: [170, 588], face: 2.4, doing: '修竹子' },
  { from: 0, who: '管园官员', at: [0, 306], face: Math.PI, doing: '查看北岸的水' }, { from: 0, who: '侍卫', at: [412, 436], face: Math.PI / 2, doing: '守东宫门' }, { from: 0, who: '侍卫', at: [-428, 304], face: -Math.PI / 2, doing: '守明春门' },
];
/** 他们说的话，句句有出处。 */
export const CHANGCHUN_WORDS: Array<{ who: Post['who']; from: number; says: Array<[text: string, source: string]> }> = [
  { who: '太监', from: 0, says: [['进了宫门头一座大殿是澹怀堂，正殿九间。', '《钦定日下旧闻考》卷八十三'], ['淳化轩两边的廊子里，嵌着《淳化阁帖》的刻石。', '王文涛《紫禁城宁寿宫区与长春园含经堂区建筑关系探讨》'], ['这排铺面四十间，都在含经堂东墙外头。', '样式雷《长春园淳化轩》图']] },
  { who: '侍卫', from: 0, says: [['宫门五间，东西朝房各五间。', '《钦定日下旧闻考》卷八十三']] },
  { who: '管园官员', from: 0, says: [['园里的水从圆明园东墙的五道闸进来，从东面的七道闸流出去。', '《钦定日下旧闻考》卷八十三']] },
];

export const CHANGCHUN_GARDEN: IsleGarden = { called: CHANGCHUN_CALLED, first: CHANGCHUN_FIRST, posts: CHANGCHUN_POSTS, words: CHANGCHUN_WORDS, make: isles(plan) };
