/** 七座都城：长安、洛阳各有两处城址，时间轴接成一条。城市数据仍是一处城址一份（src/cities），这里只管把它们接起来。
 *  页面和街景都用，不带数据。步数从 0 数起；网址里从 1 数起。 */
import type { City, Point } from './city-model';

/** 都城的一处城址；tag 是时间轴上这一段的名字，只有一处城址的不写。 */
export type CapitalPart = { city: City; tag: string };
/** 搬家：往哪个方向、多远，配一张小地图。 */
export type CapitalMove = { /** 新城在旧城的哪一边。 */ way: string; /** 旧城在新城的哪一边。 */ back: string; /** 两城中心相距多少公里（约数）。 */ far: number; text: string; basis: string; map: MoveMap };
export type Capital = { name: string; title: string; lead: string; parts: CapitalPart[]; /** 封面和「走进都城」先看哪处城址的哪一步。 */ show: { part: number; step: number }; move?: CapitalMove; /** 归在哪座都城名下：不和都城并排，从那座城的页面进去。 */ within?: string };

/** 前面几处城址一共有多少步。 */
export const stepsBefore = (capital: Pick<Capital, 'parts'>, part: number) => capital.parts.slice(0, part).reduce((sum, { city }) => sum + city.steps.length, 0);
export const stepCount = (capital: Pick<Capital, 'parts'>) => stepsBefore(capital, capital.parts.length);
/** 网址里的编号：第一步是 1。园子后来在前头又添了几步（city.early），添的往 0 以下排，老链接的号码不动，还指着原来那一步。 */
export const earlyOf = (capital: Pick<Capital, 'parts'>) => capital.parts[0].city.early ?? 0;
export const linkNo = (capital: Pick<Capital, 'parts'>, at: number) => at + 1 - earlyOf(capital);
/** 整条时间轴上的第几步，落在哪处城址的哪一步；超出两头就取头尾。 */
export const locate = (capital: Pick<Capital, 'parts'>, at: number): { part: number; step: number } => {
  let step = Math.max(0, Math.min(stepCount(capital) - 1, at)); let part = 0;
  while (step >= capital.parts[part].city.steps.length) { step -= capital.parts[part].city.steps.length; part += 1; }
  return { part, step };
};
/** 旧网址 # 后面的内容换成新的步数：#2、#walk-2、#walk-2@位置 都往后推 before 步；没写步数就到这处城址的第一步。 */
export const movedHash = (hash: string, before: number, steps: number) => {
  const [, walk = '', n, rest = ''] = hash.match(/^#(walk-)?(\d+)(@.+)?$/) ?? [];
  if (!n) return `#${before + 1}`;
  return `#${walk}${before + Math.max(1, Math.min(steps, Number(n)))}${rest}`;
};
/** 一步开始的年份，写在时间轴上：「前 202」「634」。 */
export const stepYear = (time: string) => time.match(/^前? ?\d+/)?.[0] ?? '';
/** 单独写在时间轴上时，公元后头一百年写成「公元 4」，免得看成序号。 */
export const stopYear = (time: string) => { const year = stepYear(time); return /^\d{1,2}$/.test(year) ? `公元 ${year}` : year; };
/** 一步的起止年，公元前是负数。 */
export const stepSpan = (time: string): [number, number] => {
  const years = [...time.matchAll(/(前)? ?(\d+)/g)].map(([, before, year]) => (before ? -1 : 1) * Number(year));
  return [years[0], years[years.length - 1]];
};
/** 一处城址从哪年到哪年。 */
export const partSpan = (city: Pick<City, 'steps'>) => {
  const end = stepSpan(city.steps[city.steps.length - 1].time)[1];
  if (city.steps.length === 1) return city.steps[0].time;
  return `${stepYear(city.steps[0].time)}—${end < 0 ? `前 ${-end}` : end} 年`;
};

/** 小地图的内容，单位米，和平面图一样 x 向东、y 向南。 */
export type MoveMap = { box: [number, number, number, number]; rivers: Array<{ name: string; points: Point[]; at?: Point }>; cities: Array<{ name: string; note: string; ring: Point[]; /** 城外又加的一圈（示意）。 */ outer?: Point[]; palaces: Point[][]; at: Point }>; from: Point; to: Point; /** 比例尺放在右下角（默认左下）。 */ scaleRight?: boolean };
/** 画两处城址的小地图：真实方位和距离，和平面图同一套颜色。 */
export const drawMove = ({ box, rivers, cities, from, to, scaleRight }: MoveMap, label: string) => {
  const [bx, by, bw, bh] = box; const path = (points: Point[], closed = true) => `M${points.map((point) => point.map(Math.round).join(' ')).join('L')}${closed ? 'Z' : ''}`;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]); const [ux, uy] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long]; const tip = bw * .032;
  const head: Point[] = [to, [to[0] - ux * tip - uy * tip * .42, to[1] - uy * tip + ux * tip * .42], [to[0] - ux * tip + uy * tip * .42, to[1] - uy * tip - ux * tip * .42]];
  const text = (name: string, [x, y]: Point, kind = '', dy = 0) => `<text class="${kind}" x="${Math.round(x)}" y="${Math.round(y)}"${dy ? ` dy="${dy}em"` : ''}>${name}</text>`;
  const [sx, sy] = [scaleRight ? bx + bw * .96 - 5000 : bx + bw * .04, by + bh * .95]; const [nx, ny] = [bx + bw * .94, by + bh * .09];
  return `<svg class="cp-move-map" viewBox="${box.map(Math.round).join(' ')}" role="img" aria-label="${label}" style="--uw:${(bw / 100).toFixed(1)}px">`
    + rivers.map((river) => `<path class="is-river" d="${path(river.points, false)}"/>`).join('')
    + cities.map((city, i) => `<g class="${i ? 'is-now' : 'is-old'}">${city.outer ? `<path class="is-outer" d="${path(city.outer)}"/>` : ''}<path class="is-wall" d="${path(city.ring)}"/>${city.palaces.map((ring) => `<path class="is-palace" d="${path(ring)}"/>`).join('')}</g>`).join('')
    + `<path class="is-way" d="${path([from, [to[0] - ux * tip * .8, to[1] - uy * tip * .8]], false)}"/><path class="is-tip" d="${path(head)}"/>`
    + rivers.filter((river) => river.at).map((river) => text(river.name, river.at!, 'is-water')).join('')
    + cities.map((city) => text(city.name, city.at, 'is-name') + text(city.note, city.at, 'is-note', 1.5)).join('')
    + `<path class="is-scale" d="M${Math.round(sx)} ${Math.round(sy - bh * .015)}V${Math.round(sy)}h5000v${-Math.round(bh * .015)}"/>${text('5 公里', [sx + 2500, sy], 'is-note', -.9)}`
    + `${text('北', [nx, ny], 'is-note')}<path class="is-tip is-north" d="M${Math.round(nx)} ${Math.round(ny + bw * .02)}l${Math.round(bw * .011)} ${Math.round(bw * .036)}h${-Math.round(bw * .022)}z"/></svg>`;
};
