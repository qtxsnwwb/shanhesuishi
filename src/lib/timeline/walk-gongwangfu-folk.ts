/** 恭王府里的人：王爷、福晋、太监、侍卫、仆妇各站在哪儿、说什么话。人是虚构的，不照真人的样子做；话都带出处。 */
import type { Point } from './city-model';
import type { QingRole, QingSpot } from './walk-qing';
import type { Talk } from './walk-talk';

export const GWF = '恭王府';
const [S, E, N, W] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
type Who = QingSpot & { called: string };
/** x、z 是真实的米，写进去时换成和城市数据一样的单位（七倍）。 */
const spot = (role: QingRole, called: string, x: number, z: number, faces: number, many: number, why: string): Who => ({ role, called, at: [x * 7, z * 7] as Point, faces, many, why });
export const GWF_SPOTS: Who[] = [
  spot('guard', '王府的侍卫', 0, 184.5, S, 4, '宫门前当值，示意'), spot('guard', '王府的侍卫', 0, 143, S, 2, '二宫门前当值，示意'), spot('guard', '王府的侍卫', -8, 110, E, 1, '银安殿前当值，示意'), spot('guard', '王府的侍卫', 8, 110, W, 1, '同上'),
  spot('civil', '来办事的官员', -9, 158, E + .5, 2, '在头一进院子里等着回话，示意'),
  spot('bannerman', '王爷', 56, 98.5, S, 1, '多福轩是会客的地方，示意'), spot('eunuch', '王府的太监', 60, 97, S - .6, 1, '跟着王爷，示意'), spot('eunuch', '王府的太监', 6, 65, E, 2, '嘉乐堂院里，示意'),
  spot('bannerwoman', '福晋', -45, 63, S, 1, '西路后院，示意'), spot('maid', '府里的仆妇', -41, 65, W, 2, '跟着福晋，示意'), spot('maid', '府里的仆妇', 45, 62, S, 2, '乐道堂院里，示意'), spot('maid', '府里的仆妇', -45, 109, W, 2, '葆光室院里，示意'),
  spot('bannerwoman', '福晋', 12, -44.5, S, 1, '在安善堂前看水，示意'), spot('maid', '府里的仆妇', 14.5, -46, W, 1, '同上'), spot('eunuch', '王府的太监', 48, -68, S, 2, '大戏楼外头听差，示意'), spot('player', '戏班的人', 61, -69, W, 2, '等着上台，示意'),
  spot('worker', '府里的花匠', -20, -33, E, 1, '蝠池边修花木，示意'), spot('worker', '府里的花匠', -48, -88, S, 2, '方塘北岸，示意'), spot('worker', '府里的花匠', 62, -45, W, 1, '花园东路，示意'), spot('worker', '府里的仆役', 40, 130, W, 2, '东路前院，示意'),
];
const HOME = '恭王府博物馆网站「王府建筑」'; const YARD = '恭王府博物馆网站「怡神所」';
const people = (look: Talk['look'], called: string, ...says: Array<[string, string]>): Talk => ({ city: GWF, steps: [0, 0], look, called, says: says.map(([text, from]) => ({ text, from })) });
export const GWF_TALKS: Talk[] = [
  people('warden', '王府的侍卫', ['数数门上的金钉，横七竖九。王府的门有王府的规矩，多一颗都不行。', HOME]),
  people('eunuch', '王府的太监', ['银安殿平日锁着，有大典礼才开。', HOME], ['后头那座长楼把府和园子隔开，从东走到西一百五十多米。', HOME]),
  people('maid', '府里的仆妇', ['后罩楼后墙上下两排窗，样子一个和一个不一样，你慢慢看。', HOME], ['园子里的水池像只蝙蝠，图的是个「福」字。', YARD]),
  people('official', '来办事的官员', ['王爷在多福轩见客，就是东边院里有老藤萝的那座。', HOME]),
  people('man', '王爷', ['进园先看见的那块石头叫独乐峰，有五米多高。', YARD], ['沁秋亭地上刻着水槽，酒杯漂到谁跟前，谁就得作诗。', YARD]),
  people('woman', '福晋', ['锡晋斋里头有两层的木隔断，都是楠木的。', HOME], ['戏楼里画满了藤萝，坐在里头像坐在花架底下。', YARD]),
  people('man', '府里的花匠', ['蝠池边上种的是榆树，榆钱掉进水里，图个吉利。', YARD]),
  people('man', '府里的仆役', ['从这道门进去，左右两路都是住人的院子，当中一路是办大事的。', HOME]),
  people('man', '戏班的人', ['这戏楼三个屋顶连成一座，下雨也照样唱。', YARD]),
];
