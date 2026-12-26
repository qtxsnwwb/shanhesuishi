/** 左下角名牌上写什么：从名胜清单里点了一处、或者跟着带路走到了，就写那一处；走开五步以后，再看脚下是什么地方。 */
import type { City } from './city-model';
import { onSlope, onTop } from './walk-hill';
import type { Era, Room } from './walk-parts';
import type { Sight } from './walk-sights';
import { spotAt } from './walk-space';
import type { WalkWorld } from './walk-world';

export type Called = { name: string; kind: string; text: string };
/** 点过、走到的那一处，和当时站在哪里。 */
export type Asked = { sight: Sight; x: number; z: number } | null;
type Me = { x: number; z: number; foot: number };
const SEATS: Record<Era, string> = { han: '汉代人席地坐，用矮榻和矮几。', jin: '南北朝仍以席地坐为主，胡床一类的坐具从北方传来。', tang: '唐代席地坐和垂足坐并存，矮榻矮几还很常见。', song: '宋代高桌高椅已经普及，人们垂足而坐。', ming: '明代桌椅柜架样样齐全，北方人家多睡火炕。' };
const INDOORS: Partial<Record<Room, [string, string]>> = { home: ['民居', '床榻、几案、箱子、灶台，一间屋里过日子。'], shop: ['铺子', '靠墙是货架，前面是柜台。'], office: ['厢房', '靠墙是书架，前面摆着案子。'] };
/** 站着没走开多远，刚才点的那处还算数。 */
export const stillAsked = (asked: Asked, me: { x: number; z: number }) => (asked && Math.hypot(asked.x - me.x, asked.z - me.z) < 5 ? asked.sight : null);

/** 好几处名胜的地界叠在一起时挑一处：正站在哪处的看点上就是哪处，不然挑最近的。 */
export function frontOf(list: Sight[], x: number, z: number, all: boolean) {
  const gap = (item: Sight, p: 'stand' | 'at') => Math.hypot(item[p][0] - x, item[p][1] - z); const here = list.filter((item) => (item.exact || all || gap(item, 'stand') < 3.2) && item.away(x, z) <= 0); /* 桥没有写死站位，站到桥头也要写桥名，别写河名 */
  return here.filter((item) => gap(item, 'stand') < 3.2).sort((p, q) => gap(p, 'stand') - gap(q, 'stand') || gap(p, 'at') - gap(q, 'at'))[0] ?? here.sort((p, q) => gap(p, 'at') - gap(q, 'at'))[0];
}

export function calledAt(city: City, step: number, world: WalkWorld, me: Me, { list, asked, flying, era }: { list: Sight[]; asked: Asked; flying: boolean; era: Era }): Called {
  const { x, z, foot } = me; const mine = stillAsked(asked, me); const sign = world.signs?.find((one) => Math.hypot(one.x + Math.sin(one.turn) * 2.5 - x, one.z + Math.cos(one.turn) * 2.5 - z) < (one.reach ?? 5.5));
  const plain = ({ name, kind, text }: Called): Called => ({ name, kind, text }); if (flying) return plain(mine ?? sign ?? spotAt(city, step, world.runs, x, z));
  const tower = world.towers.find((item) => item.levels.length && Math.hypot(item.x - x, item.z - z) < item.half * 1.3); const level = tower ? tower.levels.filter((high) => high < foot + 1).length : 0;
  if (mine && !(level && tower!.name === mine.name)) return plain(mine);
  if (tower && level) return { name: tower.name, text: tower.text, kind: `第 ${level} 层${level === tower.levels.length && level > 1 ? '，再往上没有楼梯了' : ''}` };
  const room = world.rooms.inside(x, z, foot); const inside = room && INDOORS[room]; if (inside) return { name: inside[0], kind: '屋里', text: `${inside[1]}${SEATS[era]}` };
  const peak = onTop(city, step, x, z, foot); if (peak) return peak;
  const spot: Called = onSlope(city, step, x, z, foot) ?? sign ?? spotAt(city, step, world.runs, x, z); const front = frontOf(list, x, z, spot.name === '街上'); /* 站在塔前、明堂前，报的是它的名字 */ return plain(front ?? spot);
}
