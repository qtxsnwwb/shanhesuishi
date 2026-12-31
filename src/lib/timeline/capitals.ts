/** 七座都城的数据：把 src/cities 里九份城址数据接成七座，只在构建时和测试里用。 */
import { drawMove, linkNo, stepsBefore, stepSpan, type Capital, type CapitalMove, type MoveMap } from './capital-model';
import type { City, Point } from './city-model';
import { RIVER_TOPICS } from './rivers';

const files = import.meta.glob('../../cities/*.json', { eager: true, import: 'default' }) as Record<string, City>;
export const CITIES: City[] = Object.values(files).sort((a, b) => a.order - b.order);
const cityOf = (name: string) => CITIES.find((city) => city.name === name)!;

/** 两处城址的位置用「一地千年」同一份经纬度，换算成以旧城为中心的米。 */
const place = (topicName: string, lat0: number, courses: { old: string; outer?: string; now: string; oldPalaces: string[]; nowPalaces: string[] }, words: { old: [string, string, number, number]; now: [string, string, number, number]; rivers: Array<[course: string, name: string, x?: number, y?: number]>; box: MoveMap['box']; scaleRight?: boolean }): MoveMap => {
  const topic = RIVER_TOPICS.find((item) => item.name === topicName)!; const ring = (name: string) => topic.courses[name].points as Point[];
  const middle = (points: Point[]): Point => { const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)]; return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; };
  const [lon, lat] = middle(ring(courses.old)); const metres = ([x, y]: Point): Point => [(x - lon) * 111320 * Math.cos((lat0 * Math.PI) / 180), (lat - y) * 110940]; const draw = (name: string) => ring(name).map(metres);
  return {
    box: words.box, scaleRight: words.scaleRight, rivers: words.rivers.map(([course, name, x, y]) => ({ name, points: draw(course), at: x === undefined ? undefined : [x, y!] })),
    cities: [
      { name: words.old[0], note: words.old[1], ring: draw(courses.old), outer: courses.outer ? draw(courses.outer) : undefined, palaces: courses.oldPalaces.map(draw), at: [words.old[2], words.old[3]] },
      { name: words.now[0], note: words.now[1], ring: draw(courses.now), palaces: courses.nowPalaces.map(draw), at: [words.now[2], words.now[3]] },
    ],
    from: middle(draw(courses.old)), to: middle(draw(courses.now)),
  };
};

const changan: CapitalMove = {
  way: '东南', back: '西北', far: 10,
  text: '汉城用了将近八百年，宫室残破，井水又咸。582 年，隋文帝在它的东南方另建新城，第二年搬了过去。《旧唐书》说往东南移了二十里；按遗址的位置量，两城中心相距约 10 公里。两座城不相连，不是在旧城上翻修。',
  basis: '两座城的位置和大小按考古实测的城址画，和「一地千年」的长安一篇是同一份坐标。渭河画的是推测的古河道。里数见《旧唐书》卷三十八。',
  map: place('西安', 34.28, { old: '汉长安', now: '唐长安', oldPalaces: ['未央宫', '长乐宫'], nowPalaces: ['唐宫城', '唐皇城'] }, { old: ['汉长安城', '前 202—583 年', -7900, -300], now: ['隋唐长安城', '582—904 年', 5358, 10300], rivers: [['水·古渭', '渭河', -6600, -5000], ['水·灞', '灞河', 13700, 1700], ['水·浐', '浐河', 12700, 5600]], box: [-12600, -7200, 28400, 21600] }),
};
const luoyang: CapitalMove = {
  way: '西', back: '东', far: 16,
  text: '534 年北魏迁都邺城，汉魏旧城从此荒废。605 年，隋炀帝在它的西边另建新城。《旧唐书》说往西移了十八里；按遗址的位置量，旧城西墙到新城东墙约 9 公里，两城中心相距约 16 公里，新城略偏南。两座城不相连，不是在旧城上翻修。',
  basis: '两座城的位置和大小按考古轮廓画，和「一地千年」的洛阳一篇是同一份坐标。虚线是北魏外郭，按《洛阳伽蓝记》的里数推算，是示意；洛河、伊河画的是今天的河道。里数见《旧唐书》卷三十八。',
  map: place('洛阳', 34.69, { old: '汉魏洛阳', outer: '北魏外郭', now: '隋唐洛阳', oldPalaces: ['北魏宫城'], nowPalaces: ['隋唐宫城', '隋唐皇城'] }, { old: ['汉魏洛阳城', '25—538 年', 0, 5000], now: ['隋唐洛阳城', '605—1224 年', -14462, 12300], rivers: [['水·洛', '洛河', -8000, 5700], ['水·伊', '伊河', -4300, 10300], ['水·瀍', '瀍河', -17600, 100]], box: [-21200, -7800, 29600, 24000], scaleRight: true }),
};

/** 每座城由哪几处城址接成；没写的就是一处。 */
const JOINED: Record<string, Omit<Capital, 'parts'> & { parts: Array<[name: string, tag: string]> }> = {
  长安: {
    name: '长安', title: '长安城', show: { part: 1, step: 2 }, move: changan, parts: [['汉长安', '汉城'], ['隋唐长安', '隋唐城']],
    lead: '西汉到唐末的都城，中间搬过一次。汉城在今天西安的西北郊，宫殿占去大半；隋文帝在东南方另建新城，唐朝接着用，大街把城划成棋盘。',
  },
  洛阳: {
    name: '洛阳', title: '洛阳城', show: { part: 1, step: 2 }, move: luoyang, parts: [['汉魏洛阳', '汉魏城'], ['隋唐洛阳', '隋唐城']],
    lead: '东汉到北宋的洛阳，中间搬过一次。东汉、曹魏、西晋、北魏用东边的旧城；隋炀帝在西边另建新城，洛水从城中穿过，唐朝和武则天的周朝接着用。',
  },
  // 不是搬家：同一座园子分成几片来走，不写 move。
  圆明园: {
    name: '圆明园', title: '圆明园', within: '北京', show: { part: 0, step: 2 }, parts: [['圆明园', '西洋楼'], ['圆明园四十景', '四十景'], ['长春园', '长春园'], ['绮春园', '绮春园']],
    lead: '清代的皇家园林，不是都城。分成四片来走：长春园北边的西洋楼，石头砌的欧洲样式宫殿和喷泉；圆明园的四十景，一处一处都能走到；长春园，湖岛当中的含经堂、海岳开襟这些；绮春园，约1814年的样子，比前三片晚二三十年。',
  },
  颐和园: {
    name: '颐和园', title: '颐和园', within: '北京', show: { part: 0, step: 1 }, parts: [['颐和园', '颐和园']],
    lead: '清代的皇家园林，不是都城。背靠万寿山，前临昆明湖，前身是乾隆皇帝建的清漪园。能看两个年代：约1896到1898年的颐和园，前山的排云殿、佛香阁能一路登上去，后湖能划船走通，谐趣园能绕池走一圈，后山的大庙还是废墟；往前一步是1790年前后的清漪园，大庙、苏州街都还在，多数房子的样子是推测。',
  },
};
const joinedIn = (city: City) => Object.values(JOINED).find(({ parts }) => parts.some(([name]) => name === city.name));
/** 每一页一座：七座都城，加上圆明园。 */
export const SITES: Capital[] = CITIES.flatMap((city): Capital[] => {
  const joined = joinedIn(city);
  if (!joined) return [{ name: city.name, title: city.title, lead: city.lead, show: { part: 0, step: city.walk!.show }, parts: [{ city, tag: '' }] }];
  return joined.parts[0][0] === city.name ? [{ ...joined, parts: joined.parts.map(([name, tag]) => ({ city: cityOf(name), tag })) }] : [];
});

/** 按真实大小做的园子（圆明园）不是都城：没有城墙、街坊，不参加比大小。 */
export const CAPITALS = SITES.filter(({ parts }) => !parts[0].city.walk?.real);
/** 归在这座都城名下的园子。 */
export const gardensOf = (name: string) => SITES.filter(({ within }) => within === name);
/** 都城的各处城址，一处一份。 */
export const CAPITAL_CITIES = CITIES.filter((city) => !city.walk?.real);

export const capitalPath = (name: string) => `/c/${name}/`;
/** 一处城址属于哪座都城、排第几、前面有多少步。 */
export const homeOf = (city: City) => {
  const capital = SITES.find(({ parts }) => parts.some((one) => one.city === city))!; const part = capital.parts.findIndex((one) => one.city === city);
  return { capital, part, before: stepsBefore(capital, part), /** 写在链接、比大小里的名字：「长安 · 汉城」。 */ called: capital.parts.length > 1 ? `${capital.name} · ${capital.parts[part].tag}` : capital.name };
};
/** 某处城址某一步的地址（step 从 0 数起）。 */
export const stepPath = (city: City, step: number) => { const { capital, before } = homeOf(city); return `${capitalPath(capital.name)}#${linkNo(capital, before + step)}`; };
/** 直接走进城里的地址：打开城的页面就进街景。 */
export const walkPath = (capital: Capital) => `${capitalPath(capital.name)}#walk-${linkNo(capital, stepsBefore(capital, capital.show.part) + capital.show.step)}`;
/** 封面图，按城址的名字存。 */
export const capitalCover = (capital: Capital) => `/cities/${capital.parts[capital.show.part].city.name}.jpg`;
/** 封面那一步的短名。 */
export const coverStep = (capital: Capital) => capital.parts[capital.show.part].city.walk!.steps[capital.show.step];
export const moveSvg = (capital: Capital) => (capital.move ? drawMove(capital.move.map, `${capital.name}两处城址的位置：新城在旧城的${capital.move.way}边，相距约 ${capital.move.far} 公里`) : '');

/** 这件事在哪处城址的第几步（从 0 数起）。 */
export const citiesForEvent = (title: string): Array<{ city: City; step: number }> => CITIES.flatMap((city) => {
  const step = city.steps.findIndex((item) => item.event === title);
  return step >= 0 ? [{ city, step }] : [];
});
export const capitalsForPlace = (names: string[]) => SITES.filter(({ parts }) => parts.some(({ city }) => city.places.some((name) => names.includes(name))));
/** 一个朝代用过的都城，直接指到那时候的城：先找朝代开头正赶上的一步，再找朝代里最早的一步，都没有就用之前最近的一步。 */
export const capitalsForDynasty = (name: string, start: number, end: number | null) => CAPITALS.flatMap((capital) => {
  const found = capital.parts.find(({ city }) => city.dynasties.includes(name)); if (!found) return [];
  const spans = found.city.steps.map(({ time }) => stepSpan(time)); const covers = spans.findIndex(([from, to]) => from <= start && start <= to); const first = spans.findIndex(([from]) => from >= start && (end === null || from < end));
  const step = covers >= 0 ? covers : first >= 0 ? first : Math.max(0, spans.findLastIndex(([from]) => from <= start));
  return [{ capital, city: found.city, step }];
});

/** 旧网址（/c/汉长安/ 等）：现在并进了哪座城、步数往后推几步。 */
export const OLD_PATHS = CITIES.map((city) => ({ city, ...homeOf(city) })).filter(({ city, capital }) => city.name !== capital.name && capital.move).map(({ city, capital, before }) => ({ name: city.name, title: city.title, to: capitalPath(capital.name), capital: capital.name, before, steps: city.steps.length }));
