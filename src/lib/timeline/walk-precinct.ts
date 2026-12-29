/** 城里每一处该有什么人：宫里是侍卫、内侍、宫女、妃嫔，衙署是官员，寺庙是僧人和香客，集市是店家和买家，坊里是街坊，城外是农人。
 *  宫里一般前头办公、后头住人：官员只到前朝，妃嫔只在后宫。人数和比例是示意。 */
import { isLive, type City, type CityZone, type Point } from './city-model';
import { QING_AREAS } from './walk-qing';
import { inRing, SHRINK, toWalk } from './walk-space';

/** 宫里、衙门里的人：侍卫、内侍、宫女、妃嫔、官员、太学生。 */
export type Court = 'warden' | 'eunuch' | 'maid' | 'consort' | 'official' | 'student';
export const COURT: Court[] = ['warden', 'eunuch', 'maid', 'consort', 'official', 'student'];
/** 平常百姓；farmer 是种地的。 */
export type Commoner = 'man' | 'woman' | 'porter' | 'elder' | 'monk' | 'farmer';
/** 老百姓进不去的：front 前朝，inner 后宫，garden 御苑，yard 明清的皇城（内官衙门多），office 衙署，store 仓库，fort 军营，school 太学，sealed 封着、守着的旧宫，altar 坛庙，manor 王府。 */
const CLOSED = ['front', 'inner', 'garden', 'yard', 'office', 'store', 'fort', 'school', 'sealed', 'altar', 'manor'] as const;
/** 都能去的：temple 寺庙，fair 庙里开市，market 集市，ward 坊巷人家，park 许人游玩的园子，dock 河边，country 城外（和荒成农田的旧城）。街上是 null。 */
export type Area = (typeof CLOSED)[number] | 'temple' | 'fair' | 'market' | 'ward' | 'park' | 'dock' | 'country';
export const isClosed = (area: Area | null) => CLOSED.includes(area as (typeof CLOSED)[number]);
type Mix = Partial<Record<Court | Commoner, number>>;
export const MIX: Record<Area | 'street', Mix> = {
  front: { warden: 34, official: 36, eunuch: 20, maid: 10 }, inner: { maid: 46, eunuch: 30, consort: 16, warden: 8 }, garden: { maid: 44, eunuch: 30, consort: 16, warden: 10 },
  yard: { eunuch: 44, warden: 28, official: 18, maid: 10 }, office: { official: 70, warden: 30 }, store: { porter: 40, warden: 38, official: 22 }, fort: { warden: 88, official: 12 }, school: { student: 90, official: 10 }, sealed: { warden: 85, eunuch: 15 }, altar: { official: 55, warden: 45 }, manor: { maid: 50, eunuch: 26, warden: 24 },
  temple: { monk: 60, woman: 16, man: 12, elder: 12 }, fair: { monk: 24, man: 34, woman: 24, elder: 10, porter: 8 }, market: { man: 48, woman: 30, porter: 14, elder: 8 }, ward: { woman: 40, elder: 26, man: 28, porter: 6 }, park: { man: 42, woman: 40, elder: 18 },
  dock: { porter: 58, man: 26, woman: 10, elder: 6 }, country: { farmer: 58, porter: 14, man: 12, woman: 8, elder: 8 }, street: { man: 42, woman: 24, porter: 20, elder: 11, monk: 3 },
};
type Rule = Area | 'palace' | null;
/** 和一般情形不一样的地方；null 按街上算。写数组就是每一步一个。 */
const SPECIAL: Record<string, Rule | Rule[]> = {
  ...QING_AREAS, '恭王府/中路': 'manor', '恭王府/东路': 'manor', '恭王府/西路': 'manor', '恭王府/萃锦园': 'manor',
  '汉长安/前殿': 'front', '汉长安/武库': 'store', '汉长安/明堂辟雍': 'altar', '汉长安/王莽九庙': 'altar',
  '汉魏洛阳/太仓': 'store', '汉魏洛阳/太学': 'school', '汉魏洛阳/华林园': 'garden', '汉魏洛阳/四夷馆': 'ward', '汉魏洛阳/金墉城': [null, null, 'fort', null, 'fort', null], '汉魏洛阳/灵台': ['altar', null, 'altar', null, null, null], '汉魏洛阳/明堂': 'altar', '汉魏洛阳/辟雍': 'altar', '汉魏洛阳/白马寺': 'temple', '汉魏洛阳/永宁寺塔': 'temple',
  '邺城/铜雀台': 'garden', '邺城/金虎台': 'garden', '邺城/冰井台': 'garden', '邺城/铜爵园': 'garden', '邺城/华林苑': 'garden', '邺城/戚里': 'ward',
  '建康/苑城': 'garden', '建康/华林园': 'garden', '建康/乐游苑': 'garden', '建康/石头城': 'fort', '建康/国门': null, '建康/台城': [null, 'palace', 'palace', 'palace', 'sealed', null], '建康/太极殿': [null, 'front', 'front', 'front', 'sealed', null],
  '隋唐长安/韩建新城': 'ward',
  '隋唐洛阳/含嘉仓': 'store', '隋唐洛阳/金元老城': 'ward', '隋唐洛阳/西苑': ['garden', 'garden', 'garden', 'garden', 'sealed', null], '隋唐洛阳/宫城': ['inner', 'inner', 'inner', 'inner', 'sealed', null], '隋唐洛阳/大内': ['palace', 'palace', 'palace', 'palace', 'sealed', null], // 安史之乱以后宫殿大半烧毁，只留人看守
  '隋唐洛阳/明堂': 'front', '隋唐洛阳/天堂': 'front',
  '汴京/延福宫': 'garden', '汴京/艮岳': 'garden', '汴京/琼林苑': 'park', '汴京/大相国寺': ['temple', 'temple', 'fair', 'fair', 'temple', 'temple'], // 琼林苑三月开放、相国寺每月开几次市，见《东京梦华录》卷七、卷三
  '临安/太学': 'school', '临安/西湖书院': 'school', '临安/太庙': 'altar', '临安/景灵宫': 'altar', '临安/朝天门': null,
  '北京/皇城': ['yard', 'yard', 'yard', 'yard', null, null], '北京/元皇城': ['yard', 'sealed', null, null, null, null], '北京/元大内': ['palace', 'sealed', null, null, null, null], '北京/天坛': 'altar', '北京/先农坛': 'altar', '北京/钟鼓楼': null, // 徐达入城后封了宫门、派兵看守，见《明史·徐达传》
};
/** 不单立名胜、可是也有人管的一段路：北京大清门里到午门前的御道。官员上朝前在端门里两边的朝房等着，见《国朝宫史》卷十一；往南到千步廊一段照着推。rect 夹在社稷坛、太庙两道墙中间，单位米；steps 是从哪一步到哪一步。 */
const STRIPS: Record<string, Array<{ rect: [number, number, number, number]; steps: [number, number]; rule: Area }>> = { 北京: [{ rect: [3285, 3881, 356, 1159], steps: [2, 5], rule: 'office' }] };
/** 打过仗、荒了的年代：街上剩几成人。fields 是城里也成了农田。 */
const RUINS: Record<string, Record<number, { left: number; fields?: true }>> = { 汉长安: { 4: { left: .35 } }, 汉魏洛阳: { 1: { left: .2 }, 3: { left: .3 }, 5: { left: .4, fields: true } }, 邺城: { 4: { left: .4 } }, 建康: { 5: { left: .5, fields: true } }, 隋唐长安: { 3: { left: .5 } }, 隋唐洛阳: { 4: { left: .4 } } };
export const leftOf = (city: City, step: number) => RUINS[city.name]?.[step]?.left ?? 1;
const sizeOf = (ring: Point[]) => Math.abs(ring.reduce((sum, [x, y], i) => { const [p, q] = ring[(i + 1) % ring.length]; return sum + x * q - p * y; }, 0)) / 2;
const ringOf = ({ rect, poly }: CityZone): Point[] => (poly ?? (rect ? [[rect[0], rect[1]], [rect[0] + rect[2], rect[1]], [rect[0] + rect[2], rect[1] + rect[3]], [rect[0], rect[1] + rect[3]]] : [])) as Point[];
const BY_KIND: Partial<Record<CityZone['kind'], Rule>> = { palace: 'palace', court: 'office', temple: 'temple', market: 'market', ward: 'ward' };
const ruleOf = (city: City, step: number, zone: CityZone): Rule => { const own = SPECIAL[`${city.name}/${zone.name}`]; return own === undefined ? BY_KIND[zone.kind] ?? null : Array.isArray(own) ? own[step] ?? null : own; };
/** 这一步有哪些地方，小的排在前面：套着的时候以里面那块为准。 */
type Plot = { rule: Rule; ring: Point[] };
const plots = (city: City, step: number): Plot[] => [...city.zones.filter((zone) => isLive(zone, step) && (zone.rect || zone.poly) && !['water', 'bridge'].includes(zone.kind)).map((zone) => ({ zone, rule: ruleOf(city, step, zone), ring: ringOf(zone).map(toWalk) })).filter(({ zone, rule }) => rule || zone.kind !== 'hill').map(({ rule, ring }) => ({ rule, ring })),
  ...(STRIPS[city.name] ?? []).filter(({ steps }) => step >= steps[0] && step <= steps[1]).map(({ rect: [x, y, w, h], rule }) => ({ rule, ring: ([[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as Point[]).map(toWalk) }))].sort((a, b) => sizeOf(a.ring) - sizeOf(b.ring));

/** 街景里一点归哪儿管；null 是街上。 */
export function areaTest(city: City, step: number): (x: number, z: number) => Area | null {
  const axis = city.axis && isLive(city.axis, step) ? city.axis.points : null; let [ux, uz] = axis ? [axis[1][0] - axis[0][0], axis[1][1] - axis[0][1]] : [0, 1]; const long = Math.hypot(ux, uz) * (uz < 0 ? -1 : 1); [ux, uz] = [ux / long, uz / long]; // 朝南的方向
  const list = plots(city, step).map(({ rule, ring }) => { const xs = ring.map(([x]) => x); const zs = ring.map(([, z]) => z); const down = ring.map(([x, z]) => x * ux + z * uz); const top = Math.min(...down); return { rule, ring, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], mid: top + (Math.max(...down) - top) * .55 }; });
  const cells = city.grids.filter((grid) => isLive(grid, step)).map(({ cols, rows, skip }) => ({ skip: new Set(skip ?? []), cols: cols.map(([from, wide]) => [from / SHRINK, (from + wide) / SHRINK]), rows: rows.map(([from, wide]) => [from / SHRINK, (from + wide) / SHRINK]) }));
  const homes = (x: number, z: number) => cells.some(({ cols, rows, skip }) => { const i = cols.findIndex(([a, b]) => x > a && x < b); const k = i < 0 ? -1 : rows.findIndex(([a, b]) => z > a && z < b); return k >= 0 && !skip.has(`${i},${k}`); });
  const fields = RUINS[city.name]?.[step]?.fields;
  return (x, z) => {
    for (const { rule, ring, box, mid } of list) if (x >= box[0] && x <= box[2] && z >= box[1] && z <= box[3] && inRing(ring, x, z)) return rule === 'palace' ? (x * ux + z * uz > mid ? 'front' : 'inner') : rule;
    return fields ? 'country' : homes(x, z) ? 'ward' : null;
  };
}
/** 问过的地方记下来，行人每走几步都要问。 */
export function remember(test: (x: number, z: number) => Area | null) {
  const known = new Map<number, Area | null>();
  return (x: number, z: number) => { const key = Math.round(x) * 8192 + Math.round(z); let found = known.get(key); if (found === undefined) { found = test(x, z); if (known.size > 60000) known.clear(); known.set(key, found); } return found; };
}
type Kind = Court | Commoner;
/** 这一步除了男子、女子、挑夫、守门的兵，还要用到哪几种人，好提前下载。 */
export function peopleOf(city: City, step: number): Array<Court | 'monk' | 'elder' | 'farmer'> {
  const areas = plots(city, step).flatMap(({ rule }): Area[] => (rule === 'palace' ? ['front', 'inner'] : rule ? [rule] : [])); const found = COURT.filter((kind) => areas.some((area) => MIX[area][kind])) as Array<Court | 'monk' | 'elder' | 'farmer'>;
  return [...found, ...(areas.some((area) => MIX[area].monk) ? (['monk'] as const) : []), 'elder', 'farmer'];
}
/** 这种人能不能到这儿来。 */
export const mayEnter = (kind: string, area: Area | null) => Boolean(MIX[area ?? 'street'][kind as Kind]);
/** 按比例抽一种人；没下载成的不抽。 */
export function whoIn(area: Area | null, luck: number, have: (kind: Kind) => boolean = () => true): Kind {
  const list = (Object.entries(MIX[area ?? 'street']) as Array<[Kind, number]>).filter(([kind]) => have(kind)); let left = luck * list.reduce((sum, [, n]) => sum + n, 0); for (const [kind, n] of list) { left -= n; if (left < 0) return kind; } return list[0]?.[0] ?? 'man';
}
