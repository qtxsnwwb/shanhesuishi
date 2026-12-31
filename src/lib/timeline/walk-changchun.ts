/** 长春园（西洋楼以外）1790 年前后：叫什么、头一眼看哪、谁在里头当差、说什么话。怎么搭在 walk-isles.ts，和绮春园共用；坐标和西洋楼共用，原点在大水法石龛。
 *  新房子在 scripts/walk/blender/marks_changchun.py（第一批）、marks_changchun2.py（第二批：法慧寺、宝相寺、狮子林、茜园、如园、鉴园、映清斋、东宫门）里建模，小殿、廊子、院墙借四十景那一份，单块的石头借 public/walk/stone/taihu.bin，四座叠山在 stones_shizilin.py；
 *  房子摆在哪写在 src/cities/长春园.json，小路、墙、土山、花木写在 walk-changchun-plan.json，都由排版脚本算好、查过不相撞。依据见 docs/长春园/资料.md。 */
import { CHANGCHUN_BROOKS } from './walk-brooks';
import plan from './walk-changchun-plan.json';
import { isles } from './walk-isles';
import type { IsleGarden, Post } from './walk-ymy';

export const CHANGCHUN = '长春园';
/** 街景里各处叫什么：没有街，也不叫城外。 */
export const CHANGCHUN_CALLED: Record<string, string> = { 街上: '长春园园路', 城外: '长春园' };
/** 头一眼：站在宫门前的广场上，朝北望着宫门。 */
export const CHANGCHUN_FIRST = { x: 104, z: 848, y: 0, yaw: 180, pitch: 4, hour: 'day' } as const;

/** 站在哪、干什么。园里没有老百姓。路线走到头停一会儿再回来。 */
export const CHANGCHUN_POSTS: Array<Post & { from: number }> = [
  { from: 0, who: '侍卫', at: [97.6, 806.6], face: 0, doing: '守宫门' }, { from: 0, who: '侍卫', at: [110.4, 806.6], face: 0, doing: '守宫门' }, { from: 0, who: '侍卫', at: [82, 826], face: Math.PI / 2, doing: '在朝房前站班' },
  { from: 0, who: '管园官员', at: [109, 838], walk: [[109, 838], [109, 868], [96, 872]], doing: '等着进宫门' }, { from: 0, who: '太监', at: [100, 764], walk: [[100, 764], [100, 740], [92, 738]], doing: '往澹怀堂送茶' },
  { from: 0, who: '太监', at: [62, 684], walk: [[62, 684], [54, 676], [53, 666]], doing: '往含经堂去' }, { from: 0, who: '侍卫', at: [49.6, 611], face: Math.PI / 2, doing: '守长春桥' },
  { from: 0, who: '侍卫', at: [-1, 500.6], face: 0, doing: '守含经堂的宫门' }, { from: 0, who: '侍卫', at: [11, 500.6], face: 0, doing: '守含经堂的宫门' },
  { from: 0, who: '太监', at: [-14, 454], walk: [[-14, 454], [-14, 468], [2, 469]], doing: '扫院子' }, { from: 0, who: '宫女', at: [24, 422], walk: [[24, 422], [10, 422], [10, 414]], doing: '往淳化轩送东西' },
  { from: 0, who: '太监', at: [65, 372], face: -Math.PI / 2, doing: '在买卖街扮掌柜' }, { from: 0, who: '太监', at: [65.4, 414], walk: [[65.4, 414], [65.4, 440], [66, 456]], doing: '在买卖街扮买东西的人' }, { from: 0, who: '太监', at: [65, 398], face: -Math.PI / 2, doing: '在买卖街扮伙计' },
  { from: 0, who: '花匠', at: [-18, 407.4], face: Math.PI, doing: '收拾三友轩的假山' }, { from: 0, who: '花匠', at: [8, 336], face: 0, doing: '修树枝' },
  { from: 0, who: '侍卫', at: [-233, 574], face: 0, doing: '守静便趣宫门' }, { from: 0, who: '太监', at: [-229.4, 497], face: -Math.PI / 2, doing: '喂圆鱼池里的鱼' }, { from: 0, who: '管水匠役', at: [-262, 576], walk: [[-262, 576], [-232, 579]], doing: '看水位' },
  { from: 0, who: '挑水人', at: [-391, 480], walk: [[-391.6, 480], [-391.6, 540], [-392, 580]], doing: '给西岸的花木挑水' }, { from: 0, who: '花匠', at: [-206, 556], face: Math.PI, doing: '刷洗小有天园的石头' },
  { from: 0, who: '太监', at: [174, 541.6], face: 0, doing: '守玉玲珑馆的板桥' }, { from: 0, who: '宫女', at: [205.6, 516], walk: [[205.6, 516], [206, 490], [205, 470]], doing: '往鹤安斋送东西' }, { from: 0, who: '花匠', at: [170, 588], face: 2.4, doing: '修竹子' },
  { from: 0, who: '管园官员', at: [0, 306], face: Math.PI, doing: '查看北岸的水' }, { from: 0, who: '侍卫', at: [412, 436], face: Math.PI / 2, doing: '守东宫门' }, { from: 0, who: '侍卫', at: [-428, 304], face: -Math.PI / 2, doing: '守明春门' },
  // 第二批。寺里念经的是太监：园里的寺设首领太监，太监充当僧人上殿，见 docs/长春园/资料.md
  { from: 0, who: '太监', at: [-232.6, 120.8], face: -Math.PI / 2, doing: '在寺里当僧人，看守法慧寺山门' }, { from: 0, who: '太监', at: [-195.4, 107.4], walk: [[-195.4, 107.4], [-206, 107.2], [-206, 109.6]], doing: '在寺里当僧人，扫院子' }, { from: 0, who: '太监', at: [-236, 105.4], face: Math.PI, doing: '在寺里当僧人，朝着琉璃塔站班' },
  { from: 0, who: '太监', at: [-140.8, 122.6], face: 0, doing: '在寺里当僧人，看守宝相寺山门' }, { from: 0, who: '太监', at: [-134, 107.4], walk: [[-134, 107.4], [-134, 96], [-143, 91.6]], doing: '往大圆镜殿送香烛' },
  { from: 0, who: '花匠', at: [-80.6, 109.4], face: 2.6, doing: '收拾熙春洞前的花木' }, { from: 0, who: '宫女', at: [-20, 106.6], walk: [[-20, 106.6], [-36, 102], [-56, 97.4]], doing: '从泽兰堂往爱山楼送东西' }, { from: 0, who: '太监', at: [116, 116], walk: [[116, 116], [100, 113], [84, 108.4]], doing: '往转湘帆送茶' },
  { from: 0, who: '太监', at: [303.4, 111.6], face: 0, doing: '看着狮子林的水门' }, { from: 0, who: '花匠', at: [347, 111.4], face: 2.7, doing: '修假山上的藤萝' }, { from: 0, who: '太监', at: [370, 107.4], walk: [[370, 107.4], [374, 100], [374, 92]], doing: '往延景楼去' }, { from: 0, who: '太监', at: [327, 84.4], walk: [[327, 84.4], [312, 84.2], [303, 83.4]], doing: '往清閟阁送书' },
  { from: 0, who: '侍卫', at: [-359, 723.6], face: -Math.PI / 2, doing: '守茜园的门' }, { from: 0, who: '花匠', at: [-341, 728.4], face: -.8, doing: '擦青莲朵的石座' }, { from: 0, who: '宫女', at: [-304, 709], walk: [[-304, 709], [-280.5, 708.6], [-280.5, 718.6], [-275, 720]], doing: '往菱香沜送点心' },
  { from: 0, who: '太监', at: [300, 616.8], walk: [[300, 616.8], [280, 617], [252, 614.4]], doing: '往豁如室送东西' }, { from: 0, who: '管水匠役', at: [385.4, 699.6], face: -Math.PI / 2, doing: '在船坞看着画舫' }, { from: 0, who: '太监', at: [400, 660], walk: [[400, 660], [400, 640], [397, 639]], doing: '往漱琼斋去' },
  { from: 0, who: '侍卫', at: [451, 427], face: Math.PI / 2, doing: '守东宫门' }, { from: 0, who: '侍卫', at: [451, 437], face: Math.PI / 2, doing: '守东宫门' },
  { from: 0, who: '侍卫', at: [212, 779.4], face: -Math.PI / 2, doing: '守如园的门' }, { from: 0, who: '太监', at: [290, 764.6], walk: [[290, 764.6], [278, 765.4], [262, 766.4]], doing: '往敦素堂送茶' }, { from: 0, who: '花匠', at: [343, 790], face: Math.PI / 2, doing: '修东山脚下的花木' },
];
/** 他们说的话，句句有出处。 */
export const CHANGCHUN_WORDS: Array<{ who: Post['who']; from: number; says: Array<[text: string, source: string]> }> = [
  { who: '太监', from: 0, says: [['进了宫门头一座大殿是澹怀堂，正殿九间。', '《钦定日下旧闻考》卷八十三'], ['淳化轩两边的廊子里，嵌着《淳化阁帖》的刻石。', '王文涛《紫禁城宁寿宫区与长春园含经堂区建筑关系探讨》'], ['这排铺面四十间，都在含经堂东墙外头。', '样式雷《长春园淳化轩》图']] },
  { who: '太监', from: 0, says: [['法慧寺西边院子里那座，是琉璃方塔。', '《钦定日下旧闻考》卷八十三'], ['狮子林的假山，照着苏州的狮子林叠的，用的是北边的太湖石。', '中国人民大学清史研究所《乾隆皇帝与狮子林》'], ['翠交轩底下的石洞，叫熙春洞。', '《钦定日下旧闻考》卷八十三']] },
  { who: '侍卫', from: 0, says: [['宫门五间，东西朝房各五间。', '《钦定日下旧闻考》卷八十三'], ['东宫门是一座楼，上下各七间，又叫大东门。', '《钦定日下旧闻考》卷八十三']] },
  { who: '花匠', from: 0, says: [['茜园那块青莲朵，是从杭州运来的石头。', '「梦回圆明园」网站的茜园图说明']] },
  { who: '管园官员', from: 0, says: [['园里的水从圆明园东墙的五道闸进来，从东面的七道闸流出去。', '《钦定日下旧闻考》卷八十三']] },
];

export const CHANGCHUN_GARDEN: IsleGarden = { called: CHANGCHUN_CALLED, first: CHANGCHUN_FIRST, posts: CHANGCHUN_POSTS, words: CHANGCHUN_WORDS, make: isles(plan, CHANGCHUN_BROOKS) };
