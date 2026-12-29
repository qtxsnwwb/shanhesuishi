/** 街景里教人怎么操作，分三层：刚进城教几个基本键，做过一样消一样；走到跟前才提示当下能做什么，
 *  做过两次就不再提；右上角「操作」随时能查全部。学过什么记在浏览器里，下次来不重复教。 */
import type { WalkWorld } from './walk-world';

export type Skill = 'walk' | 'look' | 'jump' | 'run' | 'fly' | 'zoom' | 'row' | 'veer';
export type Tip = 'wall' | 'fence' | 'climb' | 'swim' | 'shore' | 'door' | 'tower' | 'boat';
/** 做过几次就算会了；一直不照着做，提过几回也不再提。 */
export const ENOUGH = 2; export const PATIENCE = 5;
/** 一条提示最多停多久、隔多久才再出来，毫秒。 */
const STAY = 7_000; const REST = 20_000; /** 基本键最多教这么久，不会用也不一直占着画面。 */ const LESSON = 60_000;
const KEY = 'shanhesuishi:walk-guide';

type Memory = { skills: Skill[]; done: Partial<Record<Tip, number>>; told: Partial<Record<Tip, number>> };
const recall = (): Memory => { try { const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Memory>; return { skills: Array.isArray(saved.skills) ? saved.skills : [], done: { ...saved.done }, told: { ...saved.told } }; } catch { return { skills: [], done: {}, told: {} }; } };

type Look = { x: number; z: number; foot: number; /** 脸朝哪边。 */ face: number; air: boolean; afloat: boolean };
/** 站在这里、朝着这边，眼前能做什么。没有就是 null。 */
export function tipAt(world: WalkWorld, me: Look): Tip | null {
  if (me.air) return null; if (me.afloat) return 'shore';
  const [s, c] = [Math.sin(me.face), Math.cos(me.face)]; const ahead = (x: number, z: number) => { const [dx, dz] = [x - me.x, z - me.z]; const d = Math.hypot(dx, dz); return d < .6 || (dx * s + dz * c) / d > .6 ? d : Infinity; };
  if ([...world.blocks.doors, ...world.rooms.doors()].some((door) => Math.abs(door.y - me.foot) < 1 && Math.abs(door.open) < .1 && ahead(door.x, door.z) < 4.5)) return 'door';
  if (world.towers.some((tower) => tower.levels.length > 1 && me.foot < tower.levels[1] - 1 && (ahead(...tower.foot) < 9 || Math.hypot(tower.x - me.x, tower.z - me.z) < tower.half + 2))) return 'tower';
  if (me.foot > 2) return null; // 已经在高处了，下面几条都用不上
  if (world.ways.some((way) => ahead(...way.foot) < 9 || Math.hypot(way.foot[0] - me.x, way.foot[1] - me.z) < 2.5)) return 'climb';
  for (const d of [1.5, 2.5, 3.5]) if (world.wet(me.x + s * d, me.z + c * d)) return me.foot < 1 ? 'swim' : null;
  // 正对着墙，离得很近：看这一段是城墙还是别的墙。
  for (const run of world.runs) {
    const [ux, uz] = [run.b[0] - run.a[0], run.b[1] - run.a[1]]; const long = Math.hypot(ux, uz) || 1; const t = ((me.x - run.a[0]) * ux + (me.z - run.a[1]) * uz) / long; if (t < 1 || t > long - 1) continue;
    const [nx, nz] = [run.a[0] + (ux * t) / long - me.x, run.a[1] + (uz * t) / long - me.z]; const off = Math.hypot(nx, nz); if (off > (run.kind === 'outer' ? 7.5 : 4.5) || (nx * s + nz * c) / (off || 1) < .8) continue;
    if (run.openings.some((opening) => Math.abs(opening.at - t) < 9)) continue; if (!world.blocks.hits(run.a[0] + (ux * t) / long, me.foot + 1.6, run.a[1] + (uz * t) / long)) continue;
    return run.kind === 'outer' ? 'wall' : 'fence';
  }
  return null;
}

const el = (tag: string, className: string, html = '') => { const item = document.createElement(tag); item.className = className; item.innerHTML = html; return item; };
const cap = (text: string, wide = false) => `<kbd${wide ? ' class="is-wide"' : ''}>${text}</kbd>`;
const ARROWS = `<span class="cw-arrows">${['↑', '←', '↓', '→'].map((text) => cap(text)).join('')}</span>`; const MOUSE = '<span class="cw-mouse"></span>';
const LESSONS: Record<'walk' | 'fly' | 'row', Array<[Skill, string, string]>> = {
  walk: [['walk', ARROWS, '走'], ['look', MOUSE, '拖动转头'], ['jump', cap('空格', true), '跳'], ['run', cap('Shift'), '按住快跑']],
  fly: [['fly', ARROWS, '飞'], ['look', MOUSE, '拖动转头'], ['zoom', MOUSE, '滚轮升降']],
  row: [['row', `${cap('↑')}`, '往前划'], ['veer', `<span class="cw-pair">${cap('←')}${cap('→')}</span>`, '转船头'], ['look', MOUSE, '拖动看两岸']],
};
const TOUCH: Partial<Record<Skill, string>> = { walk: '拖这里走', fly: '拖这里飞', row: '往上推是划，左右是转船头', look: '拖画面转头', jump: '连按跳得更高' };
const tipHtml = (tip: Tip, touch: boolean) => {
  const again = touch ? '连按「跳」，' : `${cap('空格', true)}连按几下，`;
  return { wall: `${again}翻过城墙`, fence: `${again}翻过墙去`, climb: '顺着马道往上走，能登上城楼', tower: '塔里有楼梯，一层层走上去', swim: '走下去就能游泳', shore: '朝岸边游，自己就上岸', door: '朝门走，自己就开', boat: '' }[tip];
};
/** 「操作」里的全部说明。 */
export const manual = (touch: boolean) => {
  const rows: Array<[string, string] | null> = touch
    ? [['左边圆盘', '往哪拖就往哪走，拖到边上快跑'], ['拖动画面', '转头看'], ['「跳」', '点一下跳一下，连点跳得更高']]
    : [[['↑', '↓', '←', '→'].map((text) => cap(text)).join(''), '前后左右走，W A S D 也行'], ['拖动画面', '转头看'], [cap('Shift'), '按住快跑、快游'], [cap('空格'), '跳；连按几下跳得更高'], ['滚轮', '拉近拉远；飞起来时升降']];
  rows.push(null, ['推门', '朝门走，自己就开'], ['翻墙、上房', touch ? '对着墙连按「跳」' : '对着墙连按空格'], ['上城楼、登塔', '城门里侧有马道，塔里有楼梯'], ['和人说话', touch ? '走到跟前，点他头上的字' : `走到跟前，按 ${cap('E')}`], ['下水', '走进河里就游，朝岸游就上岸'], ['划船', touch ? '水边停着空的小船，走到跟前点「上船」；往上推是划，左右是转船头，靠岸点「上岸」' : `水边停着空的小船，走到跟前按 ${cap('F')} 上去；↑ 划，← → 转船头，靠岸再按 ${cap('F')} 上岸`], ['找名胜', '点地图下面的「名胜」，可以带路'], ['去远处', touch ? '点开地图，再点要去的地方' : '点右下角的地图，直接过去']);
  return `<dl>${rows.map((row) => (row ? `<div><dt>${row[0]}</dt><dd>${row[1]}</dd></div>` : '<hr>')).join('')}</dl>`;
};

export function makeGuide(touch: boolean, spots: Partial<Record<Skill, HTMLElement>>) {
  const memory = recall(); const save = () => { try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* 存不了就每次都教 */ } };
  const lesson = el('div', touch ? 'cw-learn is-touch' : 'cw-learn'); lesson.hidden = true; const tip = el('p', 'cw-tip'); tip.setAttribute('role', 'status'); tip.hidden = true;
  let items = new Map<Skill, HTMLElement>(); let began = 0; let [now, shown, seen] = [null as Tip | null, 0, null as Tip | null]; const rest: Partial<Record<Tip, number>> = {}; let kind: 'walk' | 'fly' | 'row' = 'walk';
  /** 近处的提示和基本键教学占同一块地方，提示出来时教学先让开。 */
  const settle = () => { lesson.hidden = !items.size || Boolean(now); };
  const hush = () => { now = null; tip.hidden = true; settle(); };
  const clear = () => { items.forEach((item) => item.remove()); items = new Map(); };
  const teach = (next: 'walk' | 'fly' | 'row') => {
    clear(); kind = next; began = performance.now(); if (next === 'fly') hush();
    LESSONS[next].forEach(([skill, keys, text]) => { if (memory.skills.includes(skill)) return; if (touch && !TOUCH[skill]) return; const item = touch ? el('span', 'cw-learn-spot', TOUCH[skill]) : el('div', '', `${keys}<span>${text}</span>`); (touch && spots[skill] ? spots[skill]! : lesson).append(item); if (touch) item.setAttribute('aria-hidden', 'true'); items.set(skill, item); }); settle();
  };
  return {
    parts: [lesson, tip], teach,
    /** 做过一样：先亮一下勾，再淡掉。 */
    did(skill: Skill) {
      if (!memory.skills.includes(skill)) { memory.skills.push(skill); save(); }
      const item = items.get(skill); if (!item || item.classList.contains('is-ok')) return; item.classList.add('is-ok'); setTimeout(() => { item.remove(); if (items.get(skill) === item) { items.delete(skill); settle(); } }, 1_500);
    },
    /** 照着提示做成了一次。 */
    made(what: Tip) { memory.done[what] = (memory.done[what] ?? 0) + 1; save(); if (now === what) hush(); },
    /** 隔一小会儿看一次眼前有什么。 */
    look(what: Tip | null, at: number) {
      if (items.size && at - began > LESSON) { clear(); settle(); }
      // 要连着两次看到同样的才算，路过时一闪而过的不提，也不会一晃就收。
      const same = what === seen; seen = what; if (!same) return;
      if (now) { if (what === now && at - shown < STAY) return; rest[now] = at; hush(); }
      const steady = what; if (!steady || kind !== 'walk' || at - (rest[steady] ?? -REST) < REST || (memory.done[steady] ?? 0) >= ENOUGH || (memory.told[steady] ?? 0) >= PATIENCE) return;
      // 刚进来还没迈步，先让人把走路学会。
      if (items.has('walk')) return;
      now = steady; shown = at; memory.told[steady] = (memory.told[steady] ?? 0) + 1; save(); tip.innerHTML = tipHtml(steady, touch); tip.hidden = false; settle();
    },
  };
}
