/** 左下角名牌上写什么：从名胜清单里点了一处、或者跟着带路走到了，就写那一处；走开五步以后，再看脚下是什么地方。 */
import { KIND_LABEL, type City } from './city-model';
import { isGongwangfu } from './walk-gongwangfu';
import { onSlope, onTop } from './walk-hill';
import type { Era, Room } from './walk-parts';
import type { Sight } from './walk-sights';
import { inRing, spotAt } from './walk-space';
import type { WalkWorld } from './walk-world';
import { isSijing } from './walk-ymy';

export type Called = { name: string; kind: string; text: string };
/** 点过、走到的那一处，和当时站在哪里。 */
export type Asked = { sight: Sight; x: number; z: number } | null;
type Me = { x: number; z: number; foot: number; /** 朝哪边看；不给就只按远近挑。 */ yaw?: number };
const SEATS: Record<Era, string> = { han: '汉代人席地坐，用矮榻和矮几。', jin: '南北朝仍以席地坐为主，胡床一类的坐具从北方传来。', tang: '唐代席地坐和垂足坐并存，矮榻矮几还很常见。', song: '宋代高桌高椅已经普及，人们垂足而坐。', ming: '明代桌椅柜架样样齐全，北方人家多睡火炕。' };
const INDOORS: Partial<Record<Room, [string, string]>> = { home: ['民居', '床榻、几案、箱子、灶台，一间屋里过日子。'], shop: ['铺子', '靠墙是货架，前面是柜台。'], office: ['厢房', '靠墙是书架，前面摆着案子。'] };
/** 王府单独一页，没有城墙，墙外头写胡同，不写城外。 */
const LANES = { name: '街巷人家', kind: '居民区', text: '王府四周的胡同，是示意。' };
/** 站着没走开多远，刚才点的那处还算数。 */
export const stillAsked = (asked: Asked, me: { x: number; z: number }) => (asked && Math.hypot(asked.x - me.x, asked.z - me.z) < 5 ? asked.sight : null);

/** 这些是一大片地方，不是一座房子：正对着的墙落在里头，也不拿来当房子的名字。 */
const WIDE = new Set([KIND_LABEL.market, KIND_LABEL.ward, KIND_LABEL.water, KIND_LABEL.hill, KIND_LABEL.garden, '大街', '桥']); const SEE = 45; /** 整片的宫院、坛庙：里头有名有姓的那座殿排在前面。 */ const YARD = new Set<string>(Object.values(KIND_LABEL));
const turned = (way: number, yaw: number) => Math.abs(Math.atan2(Math.sin(way - yaw), Math.cos(way - yaw)));

/** 画面正中先碰到的是哪一座：顺着看的方向一步步探，碰到房子、墙、石头，就问它归谁。没碰到、碰到没名字的，返回空。 */
export function facingOf(list: Sight[], blocks: Pick<WalkWorld['blocks'], 'hits'>, { x, z, foot, yaw }: Me): Sight | undefined {
  if (yaw === undefined) return undefined; const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  /** 门洞、亭子是空的，视线会穿过去：正中顺路经过的也算。 */
  const near = (item: Sight, d: number) => { const [ax, az] = [item.at[0] - x, item.at[1] - z]; const along = ax * s + az * c; return !YARD.has(item.kind) && !WIDE.has(item.kind) && along > 3 && along < d && Math.abs(ax * c - az * s) < 3 ? along : Infinity; };
  const through = (d: number) => list.map((item) => ({ item, far: near(item, d) })).filter(({ far }) => far < Infinity).sort((p, q) => p.far - q.far)[0]?.item;
  for (let d = 1.5; d < SEE; d += .5) { const [px, pz] = [x + s * d, z + c * d]; if (!blocks.hits(px, foot + 2.6, pz, .05)) continue; /* 两人高：越过栏杆、石凳、矮墙 */
    const gap = (item: Sight) => Math.hypot(item.at[0] - px, item.at[1] - pz); return through(d) ?? list.filter((item) => !WIDE.has(item.kind) && gap(item) < 40 && item.away(px, pz) <= 0 && turned(Math.atan2(item.at[0] - x, item.at[1] - z), yaw) < 1.05).sort((p, q) => Number(YARD.has(p.kind)) - Number(YARD.has(q.kind)) || gap(p) - gap(q))[0]; }
  return undefined;
}

/** 好几处名胜的地界叠在一起时挑一处：正站在哪处的看点上、又朝着它看，就是哪处；再是画面正对着的那座；不然挑最近的，背后的不算。 */
export function frontOf(list: Sight[], me: Me, all: boolean, blocks?: Pick<WalkWorld['blocks'], 'hits'>) {
  const { x, z, yaw } = me; const gap = (item: Sight, p: 'stand' | 'at' | 'face') => Math.hypot(item[p][0] - x, item[p][1] - z); const here = list.filter((item) => (item.exact || all || gap(item, 'stand') < 3.2) && item.away(x, z) <= 0); /* 桥没有写死站位，站到桥头也要写桥名，别写河名 */
  const off = (item: Sight, p: 'face' | 'at') => (yaw === undefined || gap(item, p) < 2 ? 0 : turned(Math.atan2(item[p][0] - x, item[p][1] - z), yaw));
  const seen = blocks && facingOf(list, blocks, me); const mine = here.filter((item) => gap(item, 'stand') < 3.2 && off(item, 'face') < .6 && (!seen || gap(item, 'face') > 2)).sort((p, q) => gap(p, 'stand') - gap(q, 'stand') || gap(p, 'at') - gap(q, 'at'))[0]; if (mine && !(seen && YARD.has(mine.kind) && !YARD.has(seen.kind))) return mine; /* 站在国子监的看点上看着辟雍，写辟雍 */
  if (seen) return seen;
  return here.filter((item) => WIDE.has(item.kind) || off(item, 'at') < 1.4).sort((p, q) => gap(p, 'at') - gap(q, 'at'))[0];
}

export function calledAt(city: City, step: number, world: WalkWorld, me: Me, { list, asked, flying, era }: { list: Sight[]; asked: Asked; flying: boolean; era: Era }): Called {
  const { x, z, foot } = me; const place = () => { const spot = spotAt(city, step, world.runs, x, z); if (spot.name === '城外' && isSijing(city) && inRing(city.compare?.outline ?? [], x, z)) return { name: '街上', kind: '', text: city.walk?.notes.街上 ?? '' }; /* 四十景没有围墙：做好的这一片里头写园中小路，外头才写十五景外面 */ return isGongwangfu(city) && (spot.name === '城外' || spot.name === '街上') ? { ...spot, ...LANES } : spot; }; const mine = stillAsked(asked, me); const sign = world.signs?.find((one) => Math.hypot(one.x + Math.sin(one.turn) * 2.5 - x, one.z + Math.cos(one.turn) * 2.5 - z) < (one.reach ?? 5.5));
  const plain = ({ name, kind, text }: Called): Called => ({ name, kind, text }); if (flying) return plain(mine ?? sign ?? place());
  const tower = world.towers.find((item) => item.levels.length && Math.hypot(item.x - x, item.z - z) < item.half * 1.3); const level = tower ? tower.levels.filter((high) => high < foot + 1).length : 0;
  if (mine && !(level && tower!.name === mine.name)) return plain(mine);
  if (tower && level) return { name: tower.name, text: tower.text, kind: `第 ${level} 层${level === tower.levels.length && level > 1 ? '，再往上没有楼梯了' : ''}` };
  const room = world.rooms.inside(x, z, foot); const inside = room && INDOORS[room]; if (inside) return { name: inside[0], kind: '屋里', text: `${inside[1]}${SEATS[era]}` };
  const peak = onTop(city, step, x, z, foot); if (peak) return peak;
  const spot: Called = onSlope(city, step, x, z, foot) ?? sign ?? place(); const front = frontOf(list, me, spot.name === '街上', world.blocks); /* 站在塔前、明堂前，报的是它的名字 */ return plain(front ?? spot);
}
