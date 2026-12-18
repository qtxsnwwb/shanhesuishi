/** 舆图小试：出题、计分、称号。页面在 src/pages/quiz.astro。
    - 寻址：给一件事和它的年代，在不标地名的舆图上点出发生地，按偏差的公里数计分；
    - 断代：给一件事，从四个朝代里选出它属于哪一朝。
    题目只从重要度一、二级的事件里出（大事，读过史书的人多半听说过）。 */
import { dynastyCatalog } from './catalog';

export type QuizMode = 'locate' | 'era';
export type QuizCard = { id: string; year: number; dynasty: string; dateLabel: string; title: string; importance: number; places: string[] };
export type Coord = { lon: number; lat: number };
export type Question = { card: QuizCard; place?: { name: string } & Coord; options?: string[] };

export const QUESTION_COUNT = 5;
export const FULL_MARK = 100;
/** 远古、近现代不考断代（远古没有朝代可分，近现代只有两段）。 */
const ERA_DYNASTIES: readonly string[] = dynastyCatalog.filter((name) => !['远古', '中华民国', '中华人民共和国'].includes(name));

/** 可复现的随机数（测试里固定种子）。 */
export function seededRandom(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 0x100000000;
  };
}

const shuffle = <T,>(items: T[], random: () => number) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/** 两点间的球面距离（公里）。 */
export function distanceKm(a: Coord, b: Coord): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** 寻址计分：偏差 50 公里以内满分，越远越少，1200 公里以外不得分。 */
export function locateScore(km: number): number {
  if (km <= 50) return FULL_MARK;
  if (km >= 1200) return 0;
  return Math.round(FULL_MARK * (1 - (km - 50) / 1150) ** 1.6);
}

/** 断代的四个选项：正确的朝代加三个邻近朝代（前后各取，凑不够再往外找），打乱顺序。 */
export function eraOptions(answer: string, random: () => number): string[] {
  const at = ERA_DYNASTIES.indexOf(answer);
  const near = ERA_DYNASTIES.filter((name) => name !== answer)
    .sort((a, b) => Math.abs(ERA_DYNASTIES.indexOf(a) - at) - Math.abs(ERA_DYNASTIES.indexOf(b) - at) || random() - 0.5);
  return shuffle([answer, ...near.slice(0, 3)], random);
}

/** 断代题的标题里不能带朝代字样（「唐肃宗灵武即位」一看就知道是唐）。 */
const GIVEAWAY: Record<string, string> = {
  夏: '夏', 商: '商殷', 西周: '周', 秦: '秦', 西汉: '汉', 东汉: '汉', 三国: '魏蜀吴', 西晋: '晋', 东晋: '晋',
  刘宋: '宋', 南齐: '齐', 南梁: '梁', 南陈: '陈', 隋: '隋', 唐: '唐', 五代: '梁唐晋汉周', 北宋: '宋', 南宋: '宋', 元: '元', 明: '明', 清: '清',
};
export const givesAwayEra = (card: Pick<QuizCard, 'title' | 'dynasty'>) => [...(GIVEAWAY[card.dynasty] ?? '')].some((char) => card.title.includes(char));

/** 出一局题：寻址题要求发生地查得到坐标；同一地点、同一朝代尽量不重复。 */
export function pickQuestions(cards: QuizCard[], places: Record<string, Coord>, mode: QuizMode, random: () => number, count = QUESTION_COUNT): Question[] {
  const pool = cards.filter((card) => card.importance <= 2 && (mode === 'era' ? ERA_DYNASTIES.includes(card.dynasty) && !givesAwayEra(card) : card.places.some((name) => places[name])));
  const picked: Question[] = [];
  const usedPlaces = new Set<string>();
  const usedDynasties = new Map<string, number>();
  for (const card of shuffle(pool, random)) {
    if (picked.length >= count) break;
    if ((usedDynasties.get(card.dynasty) ?? 0) >= 2) continue;
    if (mode === 'locate') {
      const name = card.places.find((place) => places[place])!;
      if (usedPlaces.has(name)) continue;
      usedPlaces.add(name);
      picked.push({ card, place: { name, ...places[name] } });
    } else {
      picked.push({ card, options: eraOptions(card.dynasty, random) });
    }
    usedDynasties.set(card.dynasty, (usedDynasties.get(card.dynasty) ?? 0) + 1);
  }
  return picked;
}

/** 一局结束的称号：按总分（满分 500）分四档。 */
export function titleFor(mode: QuizMode, total: number, count = QUESTION_COUNT): string {
  const ratio = total / (FULL_MARK * count);
  const titles = mode === 'locate'
    ? ['初识山河', '略知方舆', '胸有丘壑', '舆地大家']
    : ['再读一卷', '粗知兴替', '读史有得', '通古今之变'];
  return titles[ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.3 ? 1 : 0];
}
