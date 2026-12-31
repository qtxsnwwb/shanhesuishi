/** 名胜的界面：小地图下面一行「名胜 2 / 14」，点开是清单和放大的地图；选一处，可以带路，也可以直接过去。
 *  带路时地上有一串记号，目的地挂一个标，小地图上画出路线。 */
import * as THREE from 'three';
import type { City, Point } from './city-model';
import { findWay, mapPoint, sightsBit, visited, type Sight } from './walk-sights';
import type { Asked } from './walk-called';
import type { WalkWorld } from './walk-world';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') => { const item = document.createElement(tag); if (className) item.className = className; if (text) item.textContent = text; return item; };
const press = (text: string, className = '') => { const item = el('button', className, text); item.type = 'button'; return item; };
const far = (d: number) => (d < 6 ? '就在这里' : `${d < 100 ? Math.round(d / 5) * 5 : Math.round(d / 10) * 10} 米`);
type Here = { x: number; z: number; /** 脚有多高。 */ foot?: number };

export function makePlaces(city: City, scene: THREE.Scene, sheet: HTMLElement, act: { /** 过去要等一下；中途离开了就是 false。 */ jumpTo: (sight: Sight) => Promise<boolean>; /** 盖上画面，等这件事做完。 */ wait: (text: string, job: () => unknown, light?: boolean) => Promise<boolean>; /** 要带路了：飞着的先落地。 */ ground: () => void; opened: () => void; here: () => Here }) {
  const seen = visited(city.name); let world: WalkWorld | null = null; let list: Sight[] = []; /** 还没算完的名胜（walk-sights.ts 的 sightsBit）。 */ let todo: ReturnType<typeof sightsBit> | null = null; let goal: Sight | null = null; let chosen: Sight | null = null;
  let search: ReturnType<typeof findWay> | null = null; let way: Point[] = []; let lost = false; /** 要去的在岛上，先带到码头。 */ let ferried = false; let at = 0; /** 路线上两点隔几米。 */ let gait = 2.5; let asked = 0; let stale = false; /** 名牌上该写哪一处：刚点的，或者刚走到的。 */ let named: Asked = null; const ask = (sight: Sight) => { const { x, z } = act.here(); named = { sight, x, z }; };
  // ---- 小地图下面那一行 ----
  const row = el('div', 'cw-goal'); const open = press('', 'cw-sights'); const label = el('span', '', '名胜'); const count = el('b'); open.append(label, count); open.setAttribute('aria-expanded', 'false'); const drop = press('不去了', 'cw-drop'); drop.hidden = true; row.append(open, drop);
  // ---- 清单 ----
  const panel = el('section', 'cw-places'); panel.hidden = true; panel.setAttribute('aria-label', '名胜'); const head = el('h2'); const total = el('small'); head.append('名胜', total); const shutButton = press('关掉', 'cw-shut'); const items = el('ul'); const left = el('div', 'cw-list'); left.append(head, items, el('p', '', city.name === '虹桥' ? '房屋和桥是真实大小，路程和画里一样压缩过。' : city.name.startsWith('圆明园') ? '这里按真实大小做，写的就是真实的路。' : '街景比真城缩小了七倍，这里写的是街景里的路。'));
  const side = el('div', 'cw-one'); const plan = el('div', 'cw-map cw-plan'); plan.setAttribute('aria-hidden', 'true'); const name = el('h3'); const words = el('p'); const [lead, jump] = [press('带我走过去', 'is-main'), press('直接到')]; const acts = el('div', 'cw-acts'); acts.append(lead, jump); side.append(plan, name, words, acts); panel.append(left, side, shutButton);
  const mark = el('div', 'cw-mark'); mark.hidden = true; mark.setAttribute('aria-hidden', 'true'); const [markName, markFar] = [el('span'), el('small')]; mark.append(markName, markFar);
  const news = el('p', 'cw-news'); news.setAttribute('role', 'status'); news.hidden = true; let newsUntil = 0;
  const say = (text: string, now: number) => { news.textContent = text; news.hidden = false; newsUntil = now + 4200; };
  // ---- 地上的记号 ----
  const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(.36, 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc63a2e, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), 16); dots.count = 0; dots.frustumCulled = false; scene.add(dots); const matrix = new THREE.Matrix4();

  const pin = (root: HTMLElement, sight: Sight | null, path: Point[] = []) => { const svg = root.querySelector('svg'); if (!svg) return; svg.querySelector('[data-pin]')?.remove(); if (!sight) return; const size = Math.max(...(root.dataset.view ?? '0 0 9000 9000').split(' ').slice(2).map(Number)) / 30; const [x, y] = mapPoint(sight.at); const box = document.createElementNS('http://www.w3.org/2000/svg', 'g'); box.setAttribute('data-pin', ''); box.innerHTML = `${path.length > 1 ? `<path class="is-way" d="M${path.map((point) => mapPoint(point).join(' ')).join('L')}"/>` : ''}<path class="is-pin" d="M${x} ${y - size}L${x + size} ${y}L${x} ${y + size}L${x - size} ${y}Z"/>`; svg.insertBefore(box, svg.querySelector('[data-me]')); };
  const showCount = () => { const n = list.filter((item) => seen.has(item.name)).length; total.textContent = `去过 ${n} / ${list.length}`; if (!goal) { label.textContent = '名胜'; count.textContent = todo ? '' : `${n} / ${list.length}`; } };
  const choose = (sight: Sight) => { chosen = sight; items.querySelectorAll('button').forEach((one) => one.setAttribute('aria-pressed', String(one.dataset.name === sight.name))); name.replaceChildren(sight.name, el('small', '', sight.kind)); words.textContent = sight.text; pin(plan, sight); };
  /** 接着算名胜，最多花 ms 毫秒；一定要用时不限时间，当场算完。 */
  const finish = (ms = Infinity) => { if (!todo) return; const until = performance.now() + ms; for (;;) { const got = todo.next(); if (got.done) { list = got.value; todo = null; showCount(); return; } if (performance.now() > until) return; } };
  const fill = () => {
    finish();
    const me = act.here(); items.replaceChildren(...list.map((sight) => { const item = el('li'); const one = press(''); one.dataset.name = sight.name; const done = seen.has(sight.name); const tick = el('i', '', done ? '✓' : ''); one.append(tick, el('span', '', sight.name), el('small', '', far(sight.away(me.x, me.z)))); if (done) one.setAttribute('aria-label', `${sight.name}，去过`); one.addEventListener('click', () => choose(sight)); item.append(one); return item; }));
    plan.innerHTML = sheet.innerHTML; plan.dataset.view = sheet.dataset.view; plan.querySelector('[data-pin]')?.remove(); showCount(); const first = list.find((item) => item === chosen) ?? goal ?? list.find((item) => !seen.has(item.name)) ?? list[0]; if (first) choose(first);
  };
  const toggle = (on: boolean) => { if (on === !panel.hidden) return; panel.hidden = !on; open.setAttribute('aria-expanded', String(on)); if (on) { act.opened(); fill(); items.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus(); } };
  const stop = () => { stale = true; goal = null; search = null; way = []; lost = false; dots.count = 0; mark.hidden = true; drop.hidden = true; pin(sheet, null); showCount(); };
  const seek = () => { const me = act.here(); const pier = goal && world?.ferry?.([me.x, me.z], goal.stand); ferried = Boolean(pier); /* 岛上：先带到码头；已经在水上就不用带了 */ search = goal && world && !(pier && world.water(me.x, me.z)) ? findWay(world, [me.x, me.z], pier ? { ...goal, stand: pier, up: undefined, away: (x, z) => Math.max(0, Math.hypot(x - pier[0], z - pier[1]) - 2.5) } : goal, undefined, me.foot) : null; at = 0; asked = performance.now(); };
  const go = (sight: Sight) => { stop(); goal = sight; drop.hidden = false; seek(); pin(sheet, sight); };
  open.addEventListener('click', () => { if (todo && panel.hidden) void act.wait('正在列出名胜', () => { finish(); }, true).then((there) => { if (there) toggle(true); }); else toggle(panel.hidden !== false); }); shutButton.addEventListener('click', () => { toggle(false); open.focus(); }); drop.addEventListener('click', () => { stop(); open.focus(); });
  lead.addEventListener('click', () => { if (!chosen) return; const sight = chosen; toggle(false); act.ground(); go(sight); }); jump.addEventListener('click', () => { if (!chosen) return; const sight = chosen; toggle(false); if (goal === sight) stop(); void act.jumpTo(sight).then((there) => { if (!there) return; /* 落点可能被墙挤开一两步，点了就算到了 */ seen.add(sight.name); showCount(); say(`到了：${sight.name}`, performance.now()); }); });

  /** 算一点路，最多 ms 毫秒；算好了就画到小地图上。 */
  const think = (ms: number) => {
    if (!search) return; const got = search.work(ms); if (!got) return; way = got; lost = !got.length; search = null; at = 0; stale = true; gait = way.length > 1 ? way.reduce((sum, [x, z], i) => (i ? sum + Math.hypot(x - way[i - 1][0], z - way[i - 1][1]) : 0), 0) / (way.length - 1) : 2.5;
    if (goal) pin(sheet, goal, way); if (ferried && !lost) say('那里要坐船去，红点先带到码头', performance.now()); if (lost) say('这里走不过去，顺着红标翻墙，或者点「名胜」直接到', performance.now());
  };

  return {
    row, panel, mark, news, say, isOpen: () => !panel.hidden, close: () => toggle(false), list: () => { finish(); return list; }, /** 眼下算好的，没算完是空的。 */ ready: () => list, /** 趁空接着算。 */ work: finish, pending: () => Boolean(todo), ask, asked: () => named, goal: () => goal, /** 路线，检查用。 */ way: () => way, lead: go,
    find: (called: string) => { finish(); return list.find((item) => item.name === called) ?? null; },
    /** 换了年代：重新列一遍，要去的地方还在就接着带。 */
    reset(next: WalkWorld, step: number) { world = next; named = null; list = []; todo = sightsBit(city, step, next); const old = goal?.name; stop(); chosen = null; if (old) finish(); const same = list.find((item) => item.name === old); if (same) go(same); showCount(); if (!panel.hidden) fill(); },
    /** 每隔一小会儿看一次到了哪里。 */
    look(me: Here, now: number, flying: boolean) {
      if (news.hidden === false && now > newsUntil) news.hidden = true; if (flying) return;
      list.forEach((sight) => { if (sight.away(me.x, me.z) > 0) return; const fresh = seen.add(sight.name); if (sight === goal) { ask(sight); stop(); say(`到了：${sight.name}`, now); } if (fresh) showCount(); });
      if (!goal) return; const d = Math.max(0, goal.away(me.x, me.z)); label.textContent = goal.name; let rest = d;
      if (way.length) { let [best, gap] = [at, Infinity]; for (let i = Math.max(0, at - 6); i < Math.min(way.length, at + 60); i += 1) { const g = Math.hypot(way[i][0] - me.x, way[i][1] - me.z); if (g < gap) { gap = g; best = i; } } at = best; rest = (way.length - at) * gait; if (gap > 15 && now - asked > 4000) seek(); }
      if (ferried && !way.length && !search && now - asked > 4000) seek(); // 点的时候人在船上：上了岸再带
      count.textContent = far(Math.max(rest, d));
    },
    /** 拍照时把地上的记号收起来。 */ clean: (on: boolean) => { dots.visible = !on; },
    /** 记号刚变过，站着不动也要重画。 */ busy: () => { const now = stale; stale = false; return now; }, /** 路还没算完就接着算一点。 */ think,
    /** 每帧：摆记号和标。 */
    draw(camera: THREE.Camera, w: number, h: number, top: number, me: Here & { foot: number }, flying: boolean) {
      if (!goal || !world || flying) { if (dots.count) { dots.count = 0; stale = true; } mark.hidden = true; return; }
      let n = 0; const skip = Math.max(2, Math.round(2.4 / gait)); /* 园子里路线记得密，红点照样隔两三米一个 */ if (way.length) for (let i = at + 2; i < way.length && n < 16; i += skip) { const [x, z] = way[i]; const y = Math.max(world.height(x, z), world.blocks.floor(x, z, .5)); dots.setMatrixAt(n, matrix.makeTranslation(x, y + .05, z)); n += 1; } dots.count = n; dots.instanceMatrix.needsUpdate = true;
      const spot = new THREE.Vector3(goal.at[0], goal.high, goal.at[1]).applyMatrix4(camera.matrixWorldInverse); const behind = spot.z > -.1; const clip = spot.clone().applyMatrix4(camera.projectionMatrix); let [x, y] = [(clip.x * .5 + .5) * w, (-clip.y * .5 + .5) * h]; if (behind) { x = spot.x < 0 ? 0 : w; y = h * .45; }
      const [low, high, l, r] = [top + 46, h * .62, 64, w - 64]; const side1 = x < l ? 'is-left' : x > r ? 'is-right' : ''; mark.className = `cw-mark ${side1}`; mark.hidden = false; if (markName.textContent !== goal.name) markName.textContent = goal.name; const text = count.textContent ?? ''; if (markFar.textContent !== text) markFar.textContent = text; mark.style.transform = `translate(${Math.round(Math.max(l, Math.min(r, x)))}px, ${Math.round(Math.max(low, Math.min(high, y)))}px) translate(-50%, -100%)`;
    },
    dispose() { dots.removeFromParent(); dots.geometry.dispose(); (dots.material as THREE.Material).dispose(); dots.dispose(); },
  };
}
