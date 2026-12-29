/** 清代北京街上的人各是什么身份：宫里、寺里固定站着的几处（QING_SPOTS），走动的人按所在的地方分旗人、汉人、喇嘛。
 *  衣服由 walk-people-qing.ts 画，这里只说谁在哪儿、是哪一种人。都是示意，不对应史书里哪个人。 */
import type { City } from './city-model';
import { isLive } from './city-model';
import { post, type QingRole as Wear } from './walk-people-qing';
import type { Commoner, Court } from './walk-precinct';
import { GWF, GWF_SPOTS } from './walk-gongwangfu-folk';
import { QING_SPOTS, type QingRole, type QingSpot } from './walk-qing';
import { SHRINK } from './walk-space';

type Kind = Court | Commoner | 'guard';
/** 身份归哪类人（说话、能进哪儿照这个），穿哪套衣服。朝鲜使臣穿的是明朝样式的官服，借那一套。 */
const WEARS: Record<QingRole, [Kind, Wear]> = { banner: ['guard', 'banner'], civil: ['official', 'civil'], military: ['official', 'military'], missionary: ['official', 'missionary'], eunuch: ['eunuch', 'eunuch'], guard: ['warden', 'guard'], maid: ['maid', 'maid'], bannerman: ['man', 'bannerman'], bannerwoman: ['woman', 'bannerwoman'], scholar: ['man', 'scholar'], worker: ['man', 'worker'], hanwoman: ['woman', 'hanwoman'], vendor: ['man', 'vendor'], porter: ['porter', 'porter'], player: ['man', 'player'], lama: ['monk', 'lama'], monk: ['monk', 'monk'], envoy: ['man', 'player'] };
export type Stander = { kind: Kind; role: Wear; called?: string; x: number; z: number; way: number; as?: 'shop'; talk: boolean };
const RANKS: QingRole[] = ['banner', 'civil', 'military', 'envoy', 'scholar']; const LINES: QingRole[] = ['guard', 'vendor'];
/** 搭话时报什么身份：和身上的衣服对得上。 */
const CALLS: Partial<Record<Wear, string>> = { civil: '上朝的官员', military: '上朝的官员', missionary: '时宪书局的官员', bannerman: '住内城的旗人', scholar: '进京的读书人' };
export const calledOf = (role: Wear | undefined, kind: string, luck: number) => (role ? CALLS[role] : undefined) ?? (kind === 'man' ? (role === 'worker' && luck < .12 ? '看象的人' : '街上的人') : undefined);

/** 一处几个人怎么站：上朝的两列排开，侍卫、摊贩一字排开，别的围着说话。谁和谁都隔着一米四以上。 */
export function placesOf({ role, at, faces, many }: QingSpot): Array<{ x: number; z: number; way: number; talk: boolean }> {
  const [cx, cz] = [at[0] / SHRINK, at[1] / SHRINK]; const [s, c] = [Math.sin(faces), Math.cos(faces)]; const spot = (side: number, back: number) => ({ x: cx + c * side - s * back, z: cz - s * side - c * back, way: faces, talk: false });
  if (many < 2) return [spot(0, 0)];
  if (role === 'scholar' && many > 3) return Array.from({ length: many }, (_, i) => spot(((i % 2) - .5) * 1.7, Math.floor(i / 2) * 1.7));
  if (RANKS.includes(role) && role !== 'scholar' && many > 2) return Array.from({ length: many }, (_, i) => { const at = spot(((i % 2) - .5) * 1.8, Math.floor(i / 2) * 1.8); return { ...at, way: faces + (role === 'banner' ? 0 : (((i * 7) % 5) - 2) * .06) }; /* 官员站班也不是一个模子，头脸略偏一点 */ });
  if (LINES.includes(role)) return Array.from({ length: many }, (_, i) => spot((i - (many - 1) / 2) * 2.6, 0));
  const r = .74 / Math.sin(Math.PI / many); return Array.from({ length: many }, (_, i) => { const a = faces + (i * Math.PI * 2) / many; return { x: cx + Math.sin(a) * r, z: cz + Math.cos(a) * r, way: a + Math.PI, talk: true }; });
}
export const standersOf = (spots: QingSpot[]): Stander[] => spots.flatMap((item) => { const [kind, role] = WEARS[item.role]; return placesOf(item).map((place) => ({ kind, role, called: item.role === 'envoy' ? '朝鲜使团的人' : calledOf(role, kind, 1), as: item.role === 'vendor' ? 'shop' as const : undefined, ...place })); });

/** 八旗在内城各住一片，次序和 BANNERS 一样：镶黄、正黄、正白、镶白、正红、镶红、正蓝、镶蓝（《日下旧闻考》卷三十七）。范围按城门划，示意。 */
const CAMPS = [[3500, 5200, 100, 1700], [1000, 3300, 0, 1700], [5300, 6600, 200, 2600], [4700, 6600, 2700, 3900], [100, 1400, 500, 2500], [100, 1700, 2700, 3900], [3700, 6600, 4000, 5300], [100, 3200, 4000, 5300]];
const inside = (at: [number, number, number, number], x: number, y: number) => x > at[0] && x < at[0] + at[2] && y > at[1] && y < at[1] + at[3];
const pickFrom = (list: Array<[Wear, number]>, luck: number) => { let left = luck * list.reduce((sum, [, n]) => sum + n, 0); for (const [role, n] of list) { left -= n; if (left < 0) return role; } return list[0][0]; };
/** 内城归八旗住，汉人住外城（《日下旧闻考》卷三十七）；几成几是示意。 */
const INNER: Record<'man' | 'woman', Array<[Wear, number]>> = { man: [['bannerman', 74], ['scholar', 8], ['worker', 10], ['boy', 8]], woman: [['bannerwoman', 84], ['hanwoman', 7], ['girl', 9]] };
const OUTER: Record<'man' | 'woman', Array<[Wear, number]>> = { man: [['scholar', 32], ['worker', 38], ['vendor', 15], ['boy', 8], ['bannerman', 7]], woman: [['hanwoman', 84], ['girl', 10], ['bannerwoman', 6]] };

/** 店家报哪儿的字号：琉璃厂的是书铺伙计，外城的是前门外的店家，内城的只说是店家。 */
const shopAt = (books: Array<[number, number, number, number]>, inner: boolean, x: number, y: number) => (books.some((one) => inside([one[0] - 40, one[1] - 40, one[2] + 80, one[3] + 80], x, y)) ? '琉璃厂的书铺伙计' : inner ? '店家' : '前门外的店家');
export type QingFolk = { shopCalled: (x: number, z: number) => string;  standers: Stander[]; /** 走到这儿的人是哪一种；说不上来的照原来的抽。 */ roleAt: (kind: string, x: number, z: number, luck: number) => Wear | undefined; /** 这儿站多少人：前门大街这类铺面挨着铺面的地方少两成。 */ share: (x: number, z: number) => number };
/** 这一步穿清朝衣服才有；别的年代是 null。 */
export function qingFolk(city: City, step: number): QingFolk | null {
  const dress = city.walk?.dress; if ((Array.isArray(dress) ? dress[step] : dress) !== 'qing') return null;
  if (city.name === GWF) return { shopCalled: () => '店家', standers: GWF_SPOTS.flatMap((item) => standersOf([item]).map((one) => ({ ...one, called: item.called }))), roleAt: (kind, _x, _z, luck) => (kind === 'man' || kind === 'woman' ? pickFrom(INNER[kind], luck) : kind === 'official' ? 'civil' : undefined), share: () => 1 };
  const wall = 5341; const middle = 3463; const zone = (name: string) => city.zones.find((item) => item.name === name && isLive(item, step))?.rect as [number, number, number, number] | undefined; const [lamas, church] = [zone('雍和宫'), zone('天主堂')];
  const inner = (x: number, y: number) => y < wall && y > 0 && x > 0 && x < 6800;
  /* 离哪一旗的地段最近就是哪一旗的兵；宫里、宫门前归上三旗（镶黄、正黄、正白）。 */
  post.bannerAt = (x, z) => { const [mx, my] = [x * SHRINK, z * SHRINK]; if (mx > 3080 && mx < 3848 && my > 2895 && my < 4100) return Math.abs(Math.floor((mx - 3080) / 128)) % 3; const off = ([x0, x1, y0, y1]: number[]) => Math.hypot(Math.max(x0 - mx, 0, mx - x1), Math.max(y0 - my, 0, my - y1)); return CAMPS.reduce((best, camp, i) => (off(camp) < off(CAMPS[best]) ? i : best), 0); };
  const rows = (city.walk?.rows ?? []).filter((row) => isLive(row, step));
  const books = city.zones.filter((item) => /^琉璃厂/.test(item.name) && item.kind === 'market' && isLive(item, step) && item.rect).map((item) => item.rect as [number, number, number, number]); const shopCalled = (x: number, z: number) => shopAt(books, inner(x * SHRINK, z * SHRINK), x * SHRINK, z * SHRINK);
  return {
    shopCalled, standers: standersOf(QING_SPOTS.filter(({ steps }) => !steps || (step >= steps[0] && step <= steps[1])).filter(({ role }) => step < 5 || (role !== 'envoy' && role !== 'missionary')) /* 朝鲜 1895 年以后不再派使团；洋人 1838 年以后不再管时宪书 */).map((one) => (one.as ? { ...one, called: shopCalled(one.x, one.z) } : one)),
    roleAt: (kind, x, z, luck) => {
      const [mx, my] = [x * SHRINK, z * SHRINK];
      if (kind === 'man' || kind === 'woman') return pickFrom((inner(mx, my) ? INNER : OUTER)[kind], luck);
      if (kind === 'monk') return lamas && inside(lamas, mx, my) ? 'lama' : 'monk';
      if (kind === 'official') return church && inside(church, mx, my) && luck < .35 ? 'missionary' : luck < .58 ? 'civil' : 'military';
      return undefined;
    },
    share: (x, z) => (rows.some((row) => { const flat = row.y !== undefined; const [a, b] = flat ? [z, x] : [x, z]; return Math.abs(a - (row.y ?? row.x)! / SHRINK) < 13 && b > row.span[0] / SHRINK - 12 && b < row.span[1] / SHRINK + 12; }) ? .8 : 1),
  };
}
