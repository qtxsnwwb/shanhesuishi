/** 走进城里：方向键（或手机上的摇杆）前后左右走，小人在画面里，也能换成第一视角，或者飞起来看。
 *  点了「走进城里」才下载。整个界面放在一个全屏对话框里，关掉就全部收走。 */
import * as THREE from 'three';
import { earlyOf, locate, stepsBefore, stepYear, type Capital } from './capital-model';
import { isLive, ringCenter, zoneRing, gridCells, walkHash, walkLook, walkStart, type City, type Point, type WalkView } from './city-model';
import { makeChooser, savedHero } from './walk-choose';
import { dimBulbs, lightHour, loadLight, shadeParts, useLight, type Light } from './walk-bake';
import { loadMarks, markBoxes, useMarks } from './walk-marks';
import { buildHongqiao, isHongqiao, loadHongqiao, TIDE } from './walk-hongqiao';
import { buildGongwangfu, isGongwangfu, MOWN } from './walk-gongwangfu';
import { buildYmy, isleOf, isSijing, isYmy, loadYmy, makeYmyWater, ymyCalled, ymyLevel } from './walk-ymy';
import { farLights, highAir } from './walk-far';
import { forget, look as gazeAt } from './walk-gaze';
import { dotsOf, loadKinds } from './walk-ahead';
import { compileAhead, compileCrew, compiled, compileLater, compileNear, compileNew, compileRooms, drained, dropLater, ready, rehearse, sortKinds } from './walk-warm';
import { again, LANDED, pictured, pending } from './walk-queue';
import type { Grow } from './walk-grow';
import { homesAt } from './walk-windows';
import { layNames, throughBox } from './walk-names';
import { YMY_KINDS, ymyLife, ymyTalk } from './walk-ymy-folk';
import { qingFolk } from './walk-qing-folk';
import { calledAt } from './walk-called';
import { cityReach, climbsOf, onTop, roofTop, sightAt } from './walk-hill';
import { makeGuide, manual, tipAt } from './walk-guide';
import { makeLife, type Life } from './walk-life';
import { eraOf, makePerson, WATER_TIME } from './walk-parts';
import { draftCast, heroOf, loadCast, makeCrowd, makeHero, restPeople, type Cast } from './walk-people';
import { frameShot, makeAlbum } from './walk-photo';
import { LEAST, makeWait } from './walk-wait';
import { loadBuild, type Build } from './walk-build';
import { herd, loadProps, type Props } from './walk-props';
import { makePlaces } from './walk-places';
import { makeShade } from './walk-shade';
import { makeSunMap, SUN_ASK, SUN_PACE } from './walk-sunmap';
import { calm, quicken, smooth, sole, still as stay } from './walk-smooth';
import type { Sight } from './walk-sights';
import { tiltOf } from './walk-spot';
import { guessTier, savedTier, saveTier, scanned, TIERS, type Tier } from './walk-scan';
import { AIR, draftSkins, loadSkins, mist, readyTone, restSkins, useTone, type Skins } from './walk-skin';
import { loadPlants, restPlants } from './walk-plants';
import { airOf, AIRS, HOURS, LOOKS, makeSky, NIGHTS, smallLamps, sunFrom, type Hour } from './walk-sky';
import { makeSound } from './walk-sound';
import { makeWake } from './walk-swim';
import { makePunts, type Punts } from './walk-boat';
import { TOWARD, type Rowing } from './walk-row';
import { looksAt, makeTalk, type Look } from './walk-talk';
import { peopleOf } from './walk-precinct';
import { gatePoint, pushDoors, SHRINK, STEP, TALL, toWalk, type Run } from './walk-space';
import { makeGrass } from './walk-trees';
import { makeRiver } from './walk-river';
import { makeMirror, MIRROR } from './walk-water';
import { buildWorld, disposeStock, stock, type WalkWorld } from './walk-world';

type Mode = 'follow' | 'eyes' | 'fly';
const MODES: Array<[Mode, string]> = [['follow', '跟着小人'], ['eyes', '第一视角'], ['fly', '飞起来看']];
const KEYS: Record<string, 'up' | 'down' | 'left' | 'right' | 'run' | 'jump'> = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump', ShiftLeft: 'run', ShiftRight: 'run' };
/** 起跳的速度和下坠的快慢：能跳一米高，够上矮桌、货摊。 */
const LEAP = 5.2; const FALL = 13;
/** 半空里再按还能往上蹬几下：一共能蹿到八九米，翻得过城墙。 */
const HOPS = 5; const KICK = 6.2;
const WALK = 5; const RUN = 13; /** 游泳，按住 Shift 游快些。 */ const SWIM = 2.6; const DASH = 4.6; const BODY = .42; const EYE = 1.62;
/** 走进屋里时左下角的说明。 */
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const node = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') => { const item = document.createElement(tag); if (className) item.className = className; if (text) item.textContent = text; return item; };
const button = (text: string, className = '') => { const item = node('button', className, text); item.type = 'button'; return item; };

/** 街景上用的线条小图标。 */
const ICONS = {
  back: '<path d="M14.5 5l-7 7 7 7"/>',
  help: '<rect x="3" y="6" width="18" height="12.5" rx="2"/><path d="M7 10.2h.01M10.4 10.2h.01M13.7 10.2h.01M17 10.2h.01M8 14.5h8"/>',
  follow: '<circle cx="12" cy="6.5" r="3"/><path d="M5.5 20c.4-5 2.6-7.5 6.5-7.5s6.1 2.5 6.5 7.5"/>',
  eyes: '<path d="M2.5 12c2.6-4.2 5.7-6.2 9.5-6.2s6.9 2 9.5 6.2c-2.6 4.2-5.7 6.2-9.5 6.2S5.1 16.2 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  fly: '<path d="M2.5 9.5c4-1.8 7.2-.8 9.5 3 2.3-3.8 5.5-4.8 9.5-3M12 12.5v3.5"/>',
  dawn: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 9.5V4M9.5 6.3L12 3.8l2.5 2.5M4 12.5l1.8 1M20 12.5l-1.8 1"/>',
  day: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
  dusk: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 3.5V9M9.5 6.7L12 9.2l2.5-2.5M4 12.5l1.8 1M20 12.5l-1.8 1"/>',
  night: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>',
  camera: '<path d="M4 8h3.2l1.6-2.5h6.4L16.8 8H20v10.5H4z"/><circle cx="12" cy="13" r="3.4"/>',
  cast: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19.5c.3-4.4 2.2-6.5 5.5-6.5s5.2 2.1 5.5 6.5M15 5.3a3 3 0 0 1 0 5.4M17 13.6c2 .8 3.2 2.7 3.5 5.9"/>',
  plain: '<path d="M4 7.5h16v9H4zM9 20h6"/>',
  fine: '<path d="M4 7.5h16v9H4zM9 20h6M12 9.4l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z"/>',
  loud: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
};
type Icon = keyof typeof ICONS;
const icon = (name: Icon) => { const box = document.createElement('i'); box.className = 'cw-icon'; box.setAttribute('aria-hidden', 'true'); box.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[name]}</svg>`; return box; };

/** 小地图：和平面图同一份数据，画得更简。范围取到城墙和街区，大江大湖不全画。 */
function drawMap(city: City, step: number) {
  const zones = city.zones.filter((zone) => isLive(zone, step)); const walls = city.walls.filter((wall) => isLive(wall, step));
  const [bx, by, bw, bh] = city.box; const all = [...walls.flatMap((wall) => wall.points), ...zones.filter((zone) => zone.kind !== 'hill' && zone.kind !== 'water').flatMap((zone) => zoneRing(zone)), ...city.grids.filter((grid) => isLive(grid, step)).flatMap(gridCells).flatMap((cell): Point[] => [[cell.x, cell.y], [cell.x + cell.w, cell.y + cell.h]]), walkStart(city, step)].map(([x, y]): Point => [clamp(x, bx, bx + bw), clamp(y, by, by + bh)]); const real = isHongqiao(city) || isGongwangfu(city); if (real) all.push([bx, by], [bx + bw, by + bh]); const xs = all.map(([x]) => x); const ys = all.map(([, y]) => y); /* 虹桥没有缩小，图也就小得多 */ const pad = real ? 60 : 380;
  const view = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + pad * 2, Math.max(...ys) - Math.min(...ys) + pad * 2];
  const path = (points: Point[], closed = true) => `M${points.map((point) => point.join(' ')).join('L')}${closed ? 'Z' : ''}`;
  const wide = real || isYmy(city); const names = zones.filter((zone) => !zone.back && !zone.mute).map((zone) => { const [x, y] = zone.label ?? ringCenter(zoneRing(zone)); return `<text x="${x}" y="${y}">${zone.name}</text>`; });
  return { view, html: `<svg viewBox="${view.join(' ')}" aria-hidden="true">${walls.filter((wall) => wall.closed && !wall.old).map((wall) => `<path class="is-land" d="${path(wall.points)}"/>`).join('')}${city.zones.filter((zone) => zone.kind === 'hill' && !zone.mute && isLive(zone, step)).map((zone) => `<path class="is-hill" d="${path(zoneRing(zone))}"/>`).join('')}${real ? `<path class="is-road" d="M${bx} 0H${bx + bw}" style="stroke-width:${70};vector-effect:none"/>` : ''}${city.grids.filter((grid) => isLive(grid, step)).flatMap(gridCells).map((cell) => `<rect class="is-ward" x="${cell.x}" y="${cell.y}" width="${cell.w}" height="${cell.h}"/>`).join('')}${(city.waters ?? []).map(({ ring, holes }) => `<path class="is-water" fill-rule="evenodd" d="${[ring, ...holes].map((one) => path(one)).join('')}"/>`).join('')}${city.rivers.filter((river) => !city.waters && isLive(river, step)).map((river) => `<path class="is-river" d="${path(river.points, false)}"${wide ? ` style="stroke-width:${river.width};vector-effect:none"` : ''}/>`).join('')}${zones.filter((zone) => zone.kind !== 'hill' || zone.mute).map((zone) => `<path class="is-${zone.kind}" d="${path(zoneRing(zone))}"/>`).join('')}${walls.map((wall) => `<path class="is-wall${wall.old ? ' is-old' : ''}" d="${path(wall.points, wall.closed)}"/>`).join('')}<g class="is-names">${names.join('')}</g><g data-me><g transform="scale(${clamp(view[2] / 10000, real ? .16 : .4, 1.1).toFixed(2)})"><path class="is-sight" d="M0 0L-1300 -2500A2820 2820 0 0 1 1300 -2500Z"/><path class="is-me" d="M0 -560L400 430L0 200L-400 430Z"/></g></g></svg>` };
}

/** 进城以后先到哪里：别人分享的位置，或者平面图上点的地方。 */
export type Arrive = { view?: WalkView | null; place?: string; /** 走到这几处跟前，说明牌上多一个按钮，点了就进到另一处场景里。 */ doors?: Record<string, { text: string; open: () => void }>; /** 左上角「离开」要是回到别处，写清楚回到哪里。 */ leave?: string };
/** 上一趟收拾完没有；没收完又要进城，先等它（几处的料子、贴图是共用的，两趟不能叠着）。 */
let tidying: Promise<void> = Promise.resolve(); export const tidied = () => tidying; /** 现在这一趟是几时能走的；没在城里是 -Infinity，正在进城是 Infinity。 */ let settled = -Infinity; const quiet = () => performance.now() - settled > 20_000; /* 放在外头：放里头，等着丢画布的工夫会把整座城一起攥着 */
/** whole 是整座都城：长安、洛阳有两处城址，city、part、step 总是现在站的那一处。startAt、onClose 里的步数按整条时间轴数。picture 是两处城址的小地图。 */
export function openCityWalk(whole: Pick<Capital, 'name' | 'parts' | 'move'>, startAt: number, onClose: (at: number) => void, arrive: Arrive = {}, picture?: Element | null) {
  settled = Infinity; const entries = arrive.doors; /* 先记下：站到位以后 arrive 就清空了 */ const first = locate(whole, startAt); let { part } = first; let { city } = whole.parts[part];
  let walk = city.walk!; let { step } = first; let mode: Mode = 'follow'; let hour: Hour = 'day';
  const small = matchMedia('(max-width: 760px), (max-height: 480px)').matches; const touch = matchMedia('(pointer: coarse)').matches; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- 界面 ----
  const dialog = node('dialog', 'cw'); dialog.setAttribute('aria-label', `走进${city.title}`); dialog.tabIndex = -1;
  const stage = node('div', 'cw-stage'); const tags = node('div', 'cw-tags'); tags.setAttribute('aria-hidden', 'true');
  // 字直接写在画面上，不垫底板：左边离开和城名，中间年代排成一条线，右边视角、天色、声音。各种屏幕都是这一套。
  const bar = node('div', `cw-bar${whole.parts.length > 1 ? ' is-joined' : ''}`); const leave = button('', 'cw-leave'); leave.append(icon('back'), arrive.leave ?? '离开'); leave.setAttribute('aria-label', arrive.leave ?? '离开，回到都城页面'); const bye = `正在${arrive.leave ?? `离开${whole.name}`}`;
  const name = node('div', 'cw-name'); const era = node('small'); name.append(leave, node('strong', '', whole.name), era);
  const years = node('div', 'cw-years'); years.setAttribute('role', 'group'); years.setAttribute('aria-label', '年代');
  // 两处城址接成一条线：现在这一处的年代全排开，另一处收成一格，点了就过去。
  const segs = whole.parts.map((one, k) => {
    const box = node('div', 'cw-seg'); const list = one.city.steps.map((item, i) => { const stop = button('', 'cw-year'); const year = stepYear(item.time).replace(' ', ''); stop.append(node('b', '', year), node('span', '', one.city.walk!.steps[i])); stop.setAttribute('aria-label', `${year} ${one.city.walk!.steps[i]}`); stop.addEventListener('click', () => { shut(); if (!trip.hidden) arriveNow(); if (i !== step) setStep(i); }); return stop; });
    const door = button('', 'cw-door'); door.append(node('b', '', one.tag), node('span', '', !whole.move ? `去${one.tag}` : k ? '迁到新址' : '旧址')); if (whole.move) door.setAttribute('aria-label', k ? `${one.tag}，迁到${whole.move.way}边的新址` : `${one.tag}，${whole.move.back}边的旧址`); door.addEventListener('click', () => { shut(); cross(k); }); box.append(door, ...list); years.append(box); return { box, list };
  });
  const picks: Array<{ box: HTMLElement; open: HTMLButtonElement }> = [];
  const fold = () => picks.forEach(({ box, open }) => { box.classList.remove('is-open'); open.setAttribute('aria-expanded', 'false'); });
  const shut = () => { fold(); places.close(); };
  /** 一个图标加现在选的是什么，点开往下拉。 */
  const pick = (name: string, className: string, options: Array<{ text: string; icon: Icon }>, choose: (i: number) => void) => {
    const box = node('div', `cw-pick ${className}`); const open = button('', 'cw-tool'); open.setAttribute('aria-expanded', 'false');
    const menu = node('div', 'cw-menu'); menu.setAttribute('role', 'group'); menu.setAttribute('aria-label', name);
    const buttons = options.map((option, i) => { const one = button(''); one.append(icon(option.icon), option.text); one.addEventListener('click', () => { shut(); open.focus(); choose(i); }); menu.append(one); return one; });
    open.addEventListener('click', () => { const on = !box.classList.contains('is-open'); shut(); box.classList.toggle('is-open', on); open.setAttribute('aria-expanded', String(on)); });
    box.append(open, menu); picks.push({ box, open });
    return { box, show: (i: number) => { buttons.forEach((one, k) => one.setAttribute('aria-pressed', String(k === i))); const said = node('span', '', options[i].text); said.dataset.short = name; open.replaceChildren(icon(options[i].icon), said); open.setAttribute('aria-label', `${name}：${options[i].text}`); } };
  };
  const modes = pick('视角', 'cw-modes', MODES.map(([key, text]) => ({ text, icon: key })), (i) => { const next = MODES[i][0]; if ((next === 'fly') === (mode === 'fly')) setMode(next); else void during(next === 'fly' ? '正在升到空中' : '正在落回地面', () => { setMode(next); return raiseAround(); }); });
  const hours = pick('天色', 'cw-hours', HOURS.map(([key, text]) => ({ text, icon: key })), (i) => { const [next, text] = HOURS[i]; if (next !== hour) void during(`正在换成${text}`, () => relight(next), false, 60_000); }); hours.show(HOURS.findIndex(([key]) => key === hour));
  const loud = button('', 'cw-tool cw-loud'); loud.setAttribute('aria-label', '声音'); const showSound = (on: boolean) => { loud.replaceChildren(icon(on ? 'loud' : 'mute'), node('span', '', on ? '声音开' : '声音关')); loud.setAttribute('aria-pressed', String(on)); }; showSound(false);
  loud.addEventListener('click', () => { shut(); sound ??= makeSound(); sound.toggle(!sound.on); showSound(sound.on); });
  const snap = button('', 'cw-tool cw-snap'); snap.append(icon('camera'), node('span', '', '拍照')); snap.addEventListener('click', () => { shut(); void develop(); });
  // 「操作」：按键和玩法随时能查，键盘上按「?」也打开。
  const cast = button('', 'cw-tool cw-who'); cast.append(icon('cast'), node('span', '', '人物')); const chooser = makeChooser(() => { void during(`正在换成${chooser.name}`, recast, true); }, () => dialog.focus(), () => dressOf(step) === 'qing'); cast.addEventListener('click', () => { shut(); chooser.show(!chooser.open); });
  const help = node('div', 'cw-pick cw-help'); const helpOpen = button('', 'cw-tool'); helpOpen.append(icon('help'), node('span', '', '操作')); helpOpen.setAttribute('aria-expanded', 'false'); const book = node('div', 'cw-menu cw-manual'); book.setAttribute('role', 'group'); book.setAttribute('aria-label', '操作说明'); book.innerHTML = manual(touch); help.append(helpOpen, book); picks.push({ box: help, open: helpOpen });
  /** 画质：宽屏在右上角自己有一格；窄屏上顶栏满了，收在「操作」最下面。只有换了新材质的地方才有得选。 */
  const quality = scanned(city.name) ? pick('画质', 'cw-quality', TIERS.map(([key, text]) => ({ text, icon: key })), (i) => { void setTier(TIERS[i][0]); }) : null; const qualityIn = node('div', 'cw-quality-in'); qualityIn.setAttribute('role', 'group'); qualityIn.setAttribute('aria-label', '画质');
  const qualityButtons = quality ? TIERS.map(([key, text]) => { const one = button(text); one.addEventListener('click', () => { shut(); void setTier(key); }); return one; }) : []; if (quality) { qualityIn.append(node('span', '', '画质'), ...qualityButtons); book.append(qualityIn); }
  const showTier = (tier: Tier) => { quality?.show(TIERS.findIndex(([key]) => key === tier)); qualityButtons.forEach((one, i) => one.setAttribute('aria-pressed', String(TIERS[i][0] === tier))); };
  const showHelp = () => { const on = !help.classList.contains('is-open'); shut(); help.classList.toggle('is-open', on); helpOpen.setAttribute('aria-expanded', String(on)); }; helpOpen.addEventListener('click', showHelp);
  const tools = node('div', 'cw-tools'); tools.append(modes.box, hours.box, ...(quality ? [quality.box] : []), cast, loud, snap, help); bar.append(name, years, tools);
  const card = node('section', 'cw-card'); card.setAttribute('aria-live', 'polite'); const [title, kind, words] = [node('strong'), node('small'), node('p')]; const head = node('h2'); head.append(title, kind); const rule = node('p', 'cw-night'); rule.hidden = true; const into = button('', 'cw-into'); into.hidden = true; card.append(head, words, into, rule, node('i', '', '房屋和行人是示意，不是逐座复原'));
  const chart = button('', 'cw-map'); chart.setAttribute('aria-label', '小地图，点一处直接过去'); const sheet = node('span', 'cw-sheet'); chart.append(sheet, node('span', 'cw-map-note', small ? '点开地图' : '点地图，直接过去'));
  const stick = node('div', 'cw-stick'); stick.setAttribute('aria-hidden', 'true'); const knob = node('i'); stick.append(knob);
  const hop = button('跳', 'cw-jump'); hop.setAttribute('aria-label', '跳');
  const guide = makeGuide(touch, { walk: stick, fly: stick, row: stick, jump: hop }); let [glanced, dragged, peak, climbed] = [0, 0, 0, false];
  const loader = makeWait(); const wait = loader.box; loader.on('正在把城搭起来'); /* 等下载时数了二十下都没有新文件下好，就说一声。一秒数一下：页面自己忙着的时候不算 */ let [quietFor, seenDown] = [0, 0]; const pulse = window.setInterval(() => { quietFor = !wait.hidden && pending() && LANDED.n === seenDown ? quietFor + 1 : 0; seenDown = LANDED.n; loader.stuck(quietFor >= 20); }, 1000); loader.retry.addEventListener('click', () => { quietFor = 0; loader.stuck(false); again(); dialog.focus(); });
  // 走到人跟前，他头上出来一行字；说的话写在画面下面，带着出处。
  const call = button('', 'cw-call'); call.hidden = true; /** 上船、上岸。 */ const hail = button('', 'cw-call'); hail.hidden = true; const speech = node('section', 'cw-say'); speech.setAttribute('aria-live', 'polite'); speech.hidden = true; const [speaker, sentence, basis] = [node('b'), node('p'), node('small')]; speech.append(speaker, sentence, basis);
  const album = makeAlbum(() => dialog.focus()); const corner = node('div', 'cw-corner');
  // 搬家：换到另一处城址时盖住画面，说清城搬去了哪里，新城搭好了再放人进去。
  const trip = node('section', 'cw-trip'); trip.hidden = true; const [tripTitle, tripText, tripGo] = [node('h2'), node('p'), button('')]; trip.append(...(picture ? [picture.cloneNode(true)] : []), tripTitle, tripText, tripGo); const arriveNow = () => { if (!wait.hidden) return; trip.hidden = true; speech.after(wait); dialog.classList.remove('is-moving'); dialog.focus(); }; tripGo.addEventListener('click', arriveNow);
  dialog.append(stage, tags, bar, card, corner, ...guide.parts, stick, hop, call, hail, speech, wait, trip, chooser.box);
  document.body.append(dialog); document.documentElement.classList.add('is-walking');
  dialog.classList.toggle('is-touch', touch);

  // ---- 等一下 ----
  /** 等着的时候，除了离开，别的都点不动。 */
  const locked = [years, tools, card, corner, stick, hop, call, hail, speech, ...guide.parts];
  const veil = (text: string, light = false) => { if (wait.hidden || !dialog.classList.contains('is-waiting')) { shut(); chooser.show(false); chart.classList.remove('is-big'); release(); drag = null; hold = -1; dialog.classList.add('is-waiting'); locked.forEach((one) => { one.inert = true; }); if (document.activeElement !== leave) dialog.focus(); } loader.on(text, light); };
  const uncover = () => { loader.off(); dialog.classList.remove('is-waiting'); locked.forEach((one) => { one.inert = false; }); if (document.activeElement === document.body) dialog.focus(); };
  const nap = (ms: number) => new Promise<void>((done) => { window.setTimeout(done, ms); }); /** 等新画面真的出来。 */ const drawnOnce = () => new Promise<void>((done) => { requestAnimationFrame(() => setTimeout(done, 0)); });
  /** 要等一下的操作都走这里：先盖上，做完、画出来、显卡也忙完了再揭开。最多等 most 毫秒，不会一直锁着。 */
  const during = async (text: string, job: () => unknown, light = false, most = 20_000) => {
    if (closed || !wait.hidden) return false; const from = performance.now(); veil(text, light); await drawnOnce(); if (closed) return false;
    try { await Promise.race([Promise.resolve(job()), nap(most)]); for (let i = 0; i < 3 && !closed; i += 1) { dirty = true; await drawnOnce(); } if (!closed) await drained(renderer, () => !closed, 3000); await nap(Math.max(0, LEAST - (performance.now() - from))); } finally { if (!closed) uncover(); }
    return !closed;
  };

  // ---- 画面 ----
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: !small, powerPreference: 'high-performance' }); } catch (error) { dialog.remove(); document.documentElement.classList.remove('is-walking'); throw error; }
  dialog.showModal();
  // 没有显卡加速、全靠处理器画的机器：清晰度低一些，不画影子，人少一些，保证走得动。
  renderer.debug.checkShaderErrors = false; // 不逐个查着色程序的报错：每查一次都要停下来等显卡，几十套就是一两秒。改着色程序时先临时打开
  renderer.capabilities.getMaxAnisotropy(); /* 趁还没开始编画法先问：三维库头一回送贴图时才问，那时要排在几十套画法后头等，页面冻住四五秒 */ const { notice, letGo } = quicken(renderer); const gl = renderer.getContext(); const named = gl.getExtension('WEBGL_debug_renderer_info'); const gpu = String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); const weak = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
  /** 用扫描材质的哪一档；null 是这座城还用老贴图。 */
  let tier: Tier | null = scanned(city.name) && !weak ? savedTier() ?? guessTier(gpu, small) : null; if (tier) showTier(tier); else { quality?.box.remove(); qualityIn.remove(); }
  let ratio = weak ? .5 : Math.min(devicePixelRatio, small ? 1.6 : 1.75); /** 本来的清晰度；连着慢、连着快了几轮；清晰度还回去过没有。 */ const crisp = ratio; let [slowRuns, fastRuns, regained] = [0, 0, false]; renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = !weak; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  readyTone(); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.domElement.setAttribute('role', 'img'); renderer.domElement.setAttribute('aria-label', `${city.title}街景`);
  stage.append(renderer.domElement);
  const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(small ? 66 : 56, 1, .22, 4000);
  const fog = new THREE.Fog(0xe9dfc6, 100, 500); scene.fog = fog; let sky = makeSky(city, small); scene.add(sky.group);
  /** 新质感：有显卡就整套换上；undefined 是还没定，null 是用老料子。贴图边搭城边下，coming 等它下好；下不成给 null。 */
  let skins: Skins | null | undefined = weak ? null : undefined; let coming: Promise<Skins | null> = Promise.resolve(null); let grass: ReturnType<typeof makeGrass> | null = null; let mirror: ReturnType<typeof makeMirror> | null = null; let river: ReturnType<typeof makeRiver> | null = null; let turnNo = 0;
  const enrich = () => { useTone(renderer); sky.deepen(renderer, scene); scene.fog = null; grass = makeGrass(scene, small, isHongqiao(city) ? 15.5 : 0, isGongwangfu(city) ? MOWN : '', isYmy(city) ? .42 : 1, isSijing(city) ? 2 : 1); MIRROR.uSilt.value = city.name === '汴京' || isHongqiao(city) ? 1 : 0; /* 只有汴京、虹桥的水浑，都只有一处城址，换城址不用改 */ river = makeRiver(renderer, scene, skins!, small, (x) => (isYmy(city) ? ymyLevel(x, city) : (isHongqiao(city) && x > -80 ? TIDE : 0) + .06)); if (!small) { mirror = makeMirror(renderer, scene, isYmy(city) ? (x: number) => ymyLevel(x, city) : (isHongqiao(city) ? TIDE : 0) + .06); mirror.size(wide * ratio, high * ratio); } };
  const fade = (part: THREE.Object3D) => part.traverse((item) => { const own = (item as THREE.Mesh).material; if (own) [own].flat().forEach(mist); });
  const LAMP = new THREE.Color(0xffc27a); const air = new THREE.HemisphereLight(0xdfeaf0, 0xb89b6c, 1.55); scene.add(air);
  const sun = new THREE.DirectionalLight(0xffe3b4, 3.3); sun.castShadow = true; const sunMap = makeSunMap(sun); sun.shadow.normalBias = .09; sun.shadow.bias = -.0002; scene.add(sun, sun.target);
  const dressOf = (at: number) => (Array.isArray(walk.dress) ? walk.dress[at] : walk.dress) ?? 'tang'; let dress = dressOf(step); let person: ReturnType<typeof makeHero> = makePerson(dress); scene.add(person.group); let folks: Cast | null = null; let props: Props | null = null; let build: Build | null = null; /** 虹桥不是一座城，单独有一套模型。 */ let sample: Awaited<ReturnType<typeof loadHongqiao>> = null; /** 提前算好的柔光，现在只有虹桥有。 */ let baked: Light | null = null;
  cast.hidden = weak;
  /** 除了街上常见的几种人，这一步还要请谁来：宫里人、僧人、老人、农人。 */
  const looksHere = (at: number) => { if (isYmy(city)) return [...YMY_KINDS, ...(isleOf(city.name)?.kinds ?? [])]; const kinds = peopleOf(city, at); return looksAt(city.name, at, 'monk') && !kinds.includes('monk') ? [...kinds, 'monk' as const] : kinds; };
  /** 按朝代和选的人换上一身；新人物没下载成就还是原来的小人。 */
  const dressUp = () => { person.dispose(); dress = dressOf(step); person = folks ? makeHero(folks, Number(city.steps[step].time.match(/\d{4}/)?.[0]) >= 1796) : makePerson(dress); scene.add(person.group); if (skins && !folks) fade(person.group); dirty = true; };
  const recast = async () => { const at = step; const home = part; const got = await loadCast(dressOf(at), chooser.id, looksHere(at)); if (closed || at !== step || home !== part || !folks) return; if (!got) { places.say('人物没下载成功，还是原来的样子', performance.now()); return; } folks = { ...folks, hero: heroOf(chooser.id), body: got.body, head: got.head }; dressUp(); };

  /** 换画质：大图选了才下载，下好了把城重搭一遍，人还在原地。 */
  let stale: Skins | null = null; const setTier = async (next: Tier) => {
    if (!tier || next === tier || !skins || !wait.hidden) return; veil(next === 'fine' ? '正在下载高画质的贴图' : '正在换回普通画质'); const got = await loadSkins(small, next, !isHongqiao(city), 60_000); if (closed) return; if (!got?.scan) { uncover(); showTier(tier); places.say('贴图没下载成功，还是原来的画质', performance.now()); return; }
    stale = skins; skins = got; coming = Promise.resolve(got); tier = next; saveTier(next); showTier(next); shadowAt.x = 1e9;
    arrive = { view: { x: me.x, z: me.z, y: me.foot, yaw: (view.yaw * 180) / Math.PI, pitch: (view.pitch * 180) / Math.PI, hour } }; setStep(step);
  };

  /** 城搭好了，贴图却没下成：给了老贴图就换上老的，什么都没有就退回简单的样子，城重搭一遍，人还在原地。 */
  const refit = async (got: Skins | null) => {
    /* 显卡手里还有一堆没编好的，这时候删旧料子，页面要冻到它编完 */ const turn = turnNo; await compiled(renderer); if (closed || turn !== turnNo) return;
    performance.mark(got ? '进城:换老贴图' : '进城:贴图没等到');
    if (got) { stale = skins!; skins = got; } else { [grass, mirror, river].forEach((one) => one?.dispose()); grass = mirror = river = null; useLight(baked = null); disposeStock(); restSkins(skins!); skins = null; folks = null; scene.fog = fog; renderer.toneMapping = THREE.ACESFilmicToneMapping; scene.environment = null; sky.dispose(); sky = makeSky(city, small); scene.add(sky.group); dressUp(); void lateSkins(); }
    coming = Promise.resolve(got); prep = false; shadowAt.x = 1e9; arrive = { ...arrive, place: undefined, view: { x: me.x, z: me.z, y: me.foot, yaw: (view.yaw * 180) / Math.PI, pitch: (view.pitch * 180) / Math.PI, hour } }; setStep(step);
  };
  /** 网慢，贴图没等齐，先用简单的样子进了城：说一声，接着等；下齐了、人在岸上闲着，就原地换成细致的。 */
  let tardy = false; const lateSkins = async () => {
    if (tardy) return; tardy = true; const free = () => !closed && wait.hidden && !hopping && !punts?.mine && !me.air; const pause = (ms: number) => new Promise((done) => { window.setTimeout(done, ms); });
    void (async () => { while (!closed && !wait.hidden) await pause(500); if (!closed && !skins) places.say('网络有点慢，先用简单的样子；细致的下好后会自动换上', performance.now()); })();
    const got = await loadSkins(small, tier, !isHongqiao(city), 1_200_000); while (got && !closed && !free()) await pause(500); tardy = false; if (!got || closed || skins) return;
    skins = undefined; shadowAt.x = 1e9; arrive = { ...arrive, place: undefined, view: { x: me.x, z: me.z, y: me.foot, yaw: (view.yaw * 180) / Math.PI, pitch: (view.pitch * 180) / Math.PI, hour } }; setStep(step);
  };

  const openPlaces = () => makePlaces(city, scene, sheet, { here: () => me, opened: () => { fold(); chart.classList.remove('is-big'); hushTalk(); release(); }, ground: () => { if (mode === 'fly') setMode('follow'); dialog.focus(); }, jumpTo: (sight) => during(`正在前往${sight.name}`, () => { gentle = true; try { visit(sight); } finally { gentle = false; } return raiseAround(); }), wait: during });
  let places = openPlaces(); corner.append(chart, places.row); dialog.append(places.mark, places.news, places.panel, album.box);

  /** 头一回来，还没选过人物：等城搭好了再问。 */ let asking = !weak && !savedHero();

  // ---- 走路 ----
  const start = toWalk(walkStart(city, step)); const me = { x: start[0], z: start[1], face: walkLook(city, step), y: 0, walked: 0, pace: 0, /** 脚实际多高；y 是画出来的，跟得慢一点。 */ foot: 0, rise: 0, air: false, /** 半空里又蹬了几下；want 是按了还没蹬的，画得慢时一帧里按好几下也不会漏；since 是离上一下多久。 */ hops: 0, want: 0, since: 0, /** 正从檐下往外翻：让到哪里、檐口多高。 */ slip: null as null | { x: number; z: number; nx: number; nz: number; top: number; wait: number }, /** 在不在水里；wet 是画出来的程度，慢慢变。 */ afloat: false, wet: 0, go: 0, beat: 0, low: 0 };
  const view = { yaw: walkLook(city, step), pitch: .16, tilt: .16, back: 5.6, back2: 5.6, height: 70 };
  let world: WalkWorld | null = null; let life: Life | null = null; let sound: ReturnType<typeof makeSound> | null = null; let waterNear = 0; const keys = new Set<string>(); const lean = { x: 0, y: 0 }; let looked = -9999;
  let [far, farFly] = weak ? [150, 420] : [small ? 260 : 460, small ? 620 : 1000];
  /** 站到高处最远看多远（走得慢会自动缩），和眼下看到多远（慢慢变，不突然冒出房子）。 */ let [farHigh, seeing] = [weak ? 420 : small ? 760 : 1400, far];
  /** 能划的小船；row 是正摇着橹的样子，hopping 是正迈上船、迈上岸。 */ let punts: Punts | null = null; let row: Rowing | null = null; let hopping: { from: [number, number, number]; to: [number, number, number]; t: number; done: () => void } | null = null; let [ashore, backWas] = [null as Point | null, 0];
  let shade: ReturnType<typeof makeShade> | null = null; let beasts: ReturnType<typeof herd> = []; // 人和牲口的影子
  let [shadowAt, dirty] = [ new THREE.Vector3(1e9, 0, 0), true];
  let water: ReturnType<typeof makeYmyWater> = null; const wake = makeWake(scene, (x, z) => Boolean(world?.water(x, z))); if (isHongqiao(city)) wake.tide(TIDE);
  /** 落到最近的一块空地或水面上，不会卡在墙里。 */
  /** 四周有多宽敞：四条直线里最长、次长的两条能走多远。夹在两堵墙中间的只有一条长。 */
  const airy = (x: number, z: number) => { const reach = [0, 1, 2, 3].map((q) => { let sum = 0; for (const s of [1, -1]) for (let r = 1; r <= 6; r += 1) { if (!world!.blocks.free(x + Math.cos(q * .785) * r * s, z + Math.sin(q * .785) * r * s, .5)) break; sum += 1; } return sum; }).sort((p, q) => q - p); return reach[1]; };
  /** 点地图过去：先在附近找一块宽敞的，找不到再就近落脚。 */
  const landOpen = (x: number, z: number) => { for (let r = 0; r < 26; r += 2) for (let a = 0; a < Math.PI * 2; a += r ? Math.min(1, 2.4 / r) : 7) { const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r]; if (world!.blocks.free(px, pz, 1.6) && !world!.wet(px, pz) && !sunk(px, pz) && airy(px, pz) >= 7) { land(px, pz); return; } } land(x, z, true); };
  const sunk = (x: number, z: number) => world!.water(x, z) && world!.height(x, z) < .3; /* 水上石台的台面底下：站过去就掉进水里 */ const land = (x: number, z: number, dry = false) => { for (let r = 0; r < 90; r += 1.5) for (let a = 0; a < Math.PI * 2; a += r ? Math.min(1, 2 / r) : 7) { const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r]; if (world!.blocks.free(px, pz, .9) && !(dry && sunk(px, pz))) { me.x = px; me.z = pz; me.foot = me.y = world!.height(px, pz); me.air = false; me.rise = 0; return; } } };
  const jump = () => {
    if (mode === 'fly' || !world || punts?.mine || hopping) return; guide.did('jump'); if (me.air) { me.want = Math.min(me.want + 1, HOPS - me.hops); return; }
    me.hops = me.want = me.since = 0; peak = me.foot; me.air = true; me.rise = me.afloat ? LEAP * .7 : LEAP; dirty = true; };
  /** 游泳时身子要离岸多远：放平了占的地方大。 */
  const berth = () => .55 + .45 * me.go;
  /** 离岸太近就往水中间让一让，手脚不会插进石岸。两边都是岸的窄沟，让到正中。 */
  const offshore = (dt: number) => {
    const reach = berth(); let [ax, az, near] = [0, 0, 0];
    for (let i = 0; i < 16; i += 1) { const [c, s] = [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]; for (let r = .2; r <= reach + .01; r += .2) if (!world!.water(me.x + c * r, me.z + s * r)) { ax -= c * (reach - r + .1); az -= s * (reach - r + .1); near = Math.max(near, reach - r + .1); break; } }
    const long = Math.hypot(ax, az); if (long < .02) return; const go = Math.min(near, dt * 5); const [x, z] = [me.x + (ax / long) * go, me.z + (az / long) * go];
    if (world!.water(x, z) && world!.blocks.free(x, z, BODY) && world!.pass(me.x, me.z, x, z, me.foot)) { me.x = x; me.z = z; dirty = true; }
  };
  /** 朝着岸游，到了岸边就撑上去：前面得是能站的地方。 */
  const landing = (heading: number) => { const [s, c] = [Math.sin(heading), Math.cos(heading)]; const reach = berth() * 1.3; if (world!.water(me.x + s * reach, me.z + c * reach)) return false; const [x, z] = [me.x + s * (reach + .8), me.z + c * (reach + .8)]; return !world!.water(x, z) && world!.ground(x, z, me.foot) - me.foot < .5 && world!.blocks.free(x, z, BODY); };
  /** 从这里往一个方向看，多远碰到墙。 */
  const clear = (yaw: number) => { let d = 1; const y = Math.max(world!.height(me.x, me.z), me.foot) + 1.6; while (d < 40 && !world!.blocks.hits(me.x + Math.sin(yaw) * d, y, me.z + Math.cos(yaw) * d)) d += 1; return d; };
  /** 落地要是正对着墙，或者背后太挤，就转向最开阔的一边。 */
  const faceOpen = () => { const score = (yaw: number) => Math.min(clear(yaw), 24) + Math.min(clear(yaw + Math.PI), 6) * 2; if (clear(view.yaw) > 9 && clear(view.yaw + Math.PI) > 5) return; let best = view.yaw; for (let i = 0; i < 8; i += 1) { const yaw = Math.PI + (i * Math.PI) / 4; if (score(yaw) > score(best) + .5) best = yaw; } view.yaw = me.face = best; };
  const goTo = (x: number, z: number) => { me.x = x; me.z = z; if (mode !== 'fly') { if (world!.wet(x, z)) land(x, z); else landOpen(x, z); faceOpen(); } raiseHere(); dirty = true; shadowAt.x = 1e9; };
  /** 点地图过去：盖上，等那边搭好了再露出来。 */
  const hurry = (x: number, z: number) => during('正在过去', () => { gentle = true; try { goTo(x, z); } finally { gentle = false; } return raiseAround(); });

  /** 直接到一处名胜，脸朝着它。 */
  const travel = (sight: Sight) => { if (mode === 'fly') { goTo(...sight.stand); return; } if (sight.exact) { land(...sight.stand); if (sight.up !== undefined) { [me.x, me.z] = sight.stand; me.foot = me.y = sight.up; } raiseHere(); dirty = true; shadowAt.x = 1e9; } else goTo(...sight.stand); const [dx, dz] = [sight.face[0] - me.x, sight.face[1] - me.z]; const yaw = Math.atan2(dx, dz); const off = Math.hypot(dx, dz); if (off > 4 && ((sight.exact && (isSijing(city) || /* 站处是挑好的：挡在前头的多半就是要看的那座殿的台阶、檐柱 */ clear(yaw) > 3)) || clear(yaw) > Math.min(14, off * .75))) view.yaw = me.face = yaw; else if (off > 4 && sight.exact) { /* 正对着墙：从那边往两旁找，头一个看得开的就朝它，别照着上一处的方向 */ const turn = [.35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4, 1.8, -1.8, 2.3, -2.3, 2.8, -2.8].find((a) => clear(yaw + a) > 14 && clear(yaw + a + Math.PI) > 4); if (turn === undefined) faceOpen(); else view.yaw = me.face = yaw + turn; } else if (sight.exact) faceOpen(); view.pitch = tiltOf(sight.high, sight.tip, off, mode === 'eyes' ? .02 : .1); };
  const visit = (sight: Sight) => { travel(sight); places.ask(sight); };
  /** 头一回搭好以后，去该去的地方。 */
  const settleIn = () => {
    const { view: at, place } = arrive; arrive = {};
    if (at) { const y = Math.max(world!.ground(at.x, at.z, at.y + .3), world!.blocks.floor(at.x, at.z, at.y + .3)); me.x = at.x; me.z = at.z; if (Math.abs(y - at.y) < 1.2 && (y > 1 || world!.blocks.free(at.x, at.z, BODY))) { me.foot = me.y = y; me.air = false; } else land(at.x, at.z); view.yaw = me.face = (at.yaw * Math.PI) / 180; view.pitch = clamp((at.pitch * Math.PI) / 180, -.18, 1.35); hour = at.hour as Hour; }
    else if (place) { const sight = places.find(place); if (sight) visit(sight); else { const zone = city.zones.find((item) => item.name === place && isLive(item, step)); if (zone) goTo(...toWalk(ringCenter(zoneRing(zone)))); } }
  };

  // ---- 说话 ----
  let near: ReturnType<Life['meet']> = null; let speaking: { x: number; z: number; until: number } | null = null; const talkOf = () => (isYmy(city) ? ymyTalk(step, city.name) as unknown as ReturnType<typeof makeTalk> : makeTalk(city.name, step)); let chat = talkOf();
  /** 守着铺子的是店家，寺里拜佛的是香客；其余按样子来。身份头一回照面时定下，走开再回来还是他。 */
  const lookOf = (one: NonNullable<typeof near>): Look => one.as;
  function hushTalk() { speaking = null; speech.hidden = true; dialog.classList.remove('is-talking'); }
  const talk = () => {
    if (!near || mode === 'fly') return; const one = chat.pick(near.who, lookOf(near)); if (!one) return;
    near.stay(me); speaker.textContent = one.called; sentence.textContent = one.says; basis.textContent = !one.from ? '' : `参考${one.from}，不是原话`; speech.hidden = false; dialog.classList.add('is-talking'); speaking = { x: near.x, z: near.z, until: performance.now() + 5000 + one.says.length * 190 }; call.hidden = true; dirty = true;
  };
  call.addEventListener('click', talk);
  /** 隔一小会儿看一次：跟前有没有能说话的人，话说完了没有。 */
  const listen = (now: number) => {
    if (speaking && (now > speaking.until || Math.hypot(speaking.x - me.x, speaking.z - me.z) > 7)) hushTalk();
    near = mode === 'fly' || me.air || me.afloat || punts?.mine || hopping || !life ? null : life.meet(me.x, me.z, view.yaw, me.foot); if (near && !chat.has(lookOf(near))) near = null;
    const show = Boolean(near) && !(speaking && now < speaking.until - 2500); if (show) { const text = chat.roleOf(near!.who, lookOf(near!)).called; if (call.dataset.who !== text) { call.dataset.who = text; call.replaceChildren(...(touch ? [] : [node('kbd', '', 'E')]), `和${text}说话`); } } call.hidden = !show; dialog.classList.toggle('is-near', show);
    ashore = punts?.mine ? punts.shore() : null; const word = mode === 'fly' || hopping || me.air ? '' : punts?.mine ? (ashore ? '上岸' : '') : punts?.near(me.x, me.z, me.foot) ? '上船' : ''; if (word && hail.dataset.who !== word) { hail.dataset.who = word; hail.replaceChildren(...(touch ? [] : [node('kbd', '', 'F')]), word); } hail.hidden = !word; dialog.classList.toggle('is-near', show || word === '上船');
  };
  // ---- 划船 ----
  /** 下船：人不在船上了，镜头收回原来的远近。 */
  const quit = () => { if (!punts?.mine && !row) return; punts?.leave(); dialog.classList.remove('is-rowing'); row = null; ashore = null; if (backWas) { view.back = backWas; backWas = 0; } guide.teach(mode === 'fly' ? 'fly' : 'walk'); dirty = true; shadowAt.x = 1e9; };
  /** 按一下 F：在岸上、在水里就上船，在船上就上岸。 */
  const ferry = () => {
    if (!world || !punts || mode === 'fly' || hopping) return;
    if (punts.mine) { const to = punts.shore(); if (!to) return; const y = Math.max(world.ground(...to, punts.mine.level + 1.4), world.blocks.floor(...to, punts.mine.level + 1.4)); const from: [number, number, number] = [me.x, me.foot, me.z]; quit(); me.face = Math.atan2(to[0] - me.x, to[1] - me.z); hopping = { from, to: [to[0], y, to[1]], t: 0, done: () => { sound?.thud(); } }; hail.hidden = true; dirty = true; return; }
    const one = punts.near(me.x, me.z, me.foot); if (!one) return; const [x, z] = punts.seatOf(one); hushTalk(); release(); me.face = Math.atan2(x - me.x, z - me.z); hail.hidden = true; dirty = true;
    hopping = { from: [me.x, me.foot, me.z], to: [x, one.level + punts.floor, z], t: 0, done: () => { punts!.board(one); dialog.classList.add('is-rowing'); sound?.creak(); backWas = view.back; view.back = Math.max(view.back, 7.4); view.pitch = Math.max(view.pitch, .2); looked = -9999; guide.made('boat'); guide.teach('row'); } };
  };
  hail.addEventListener('click', ferry);
  /** 船上那行字挂在哪里。 */
  const placeHail = () => {
    if (hail.hidden || !punts || !world) return; const one = punts.mine ? null : punts.near(me.x, me.z, me.foot); const at = punts.mine ? ashore : one && [one.x, one.z]; if (!at) { hail.hidden = true; return; }
    mouth.set(at[0], (punts.mine ? world.height(at[0], at[1]) : one!.level) + 1.5, at[1]).project(camera); const back = mouth.z > 1; /* 手机上不压着摇杆、跳和教学提示 */ const floor = high * (touch ? (punts.mine ? .37 : .52) : .66); hail.style.transform = `translate(${Math.round(clamp(back ? wide / 2 : (mouth.x * .5 + .5) * wide, 110, wide - (touch ? 110 : 310 /* 右下是地图 */)))}px, ${Math.round(clamp(back ? floor : (-mouth.y * .5 + .5) * high, barHigh + 50, floor))}px) translate(-50%, -100%)`;
  };
  const mouth = new THREE.Vector3();
  const placeCall = () => { if (call.hidden || !near) return; mouth.set(near.x, near.y + 2.15, near.z).project(camera); if (mouth.z > 1) { call.hidden = true; return; } call.style.transform = `translate(${Math.round(clamp((mouth.x * .5 + .5) * wide, 110, wide - 110))}px, ${Math.round(clamp((-mouth.y * .5 + .5) * high, barHigh + 50, high * .66))}px) translate(-50%, -100%)`; };

  // ---- 拍照 ----
  function shoot() { const got = take(); if (got) album.show(...got); }
  /** 山顶上的全景要另画一大张，等一下再把照片拿出来。 */
  async function develop() { let got: ReturnType<typeof take>; await during('正在洗照片', () => { got = take(); }, true); if (got && !closed) album.show(...got); }
  function take(): Parameters<typeof album.show> | undefined {
    if (!world) return; places.clean(true); const pano = mode !== 'fly' && Boolean(onTop(city, step, me.x, me.z, me.foot)); const fov = camera.fov;
    if (pano) { renderer.setPixelRatio(1); renderer.setSize(2400, 960, false); camera.aspect = 2.5; camera.fov = 44; camera.updateProjectionMatrix(); } // 山顶上拍的是长幅全景
    renderer.render(scene, camera); // 画布画完不留底，要紧接着取
    const at = city.steps[step]; const year = at.time.match(/^前? ?\d+/)?.[0].replace(' ', '') ?? ''; const spot: WalkView = { x: me.x, z: me.z, y: mode === 'fly' ? 0 : me.foot, yaw: (((view.yaw * 180) / Math.PI) % 360 + 360) % 360, pitch: (view.pitch * 180) / Math.PI, hour };
    const shot = { city: whole.name, place: title.textContent ?? '', year: `${year.startsWith('前') ? `前 ${year.slice(1)}` : year} 年`, note: walk.steps[step], link: `${location.origin}/c/${encodeURIComponent(isHongqiao(city) ? '汴京' : isGongwangfu(city) ? '北京' : whole.name)}/${walkHash(stepsBefore(whole, part) + step, spot, earlyOf(whole)).replace('#walk-', isHongqiao(city) ? '#hongqiao-' : isGongwangfu(city) ? '#gongwangfu-' : '#walk-')}` };
    const paper = frameShot(renderer.domElement, shot, getComputedStyle(dialog).getPropertyValue('--font-kai') || 'serif', pano ? 2.5 : undefined); if (pano) { camera.fov = fov; renderer.setPixelRatio(ratio); fit(); } places.clean(false); dirty = true; release(); hushTalk(); return [paper, shot];
  }

  /** 站在哪家有名字的店门口。 */
  /** 界面上跟着城址走的字：标题、哪一段排开。 */
  const label = () => { dialog.setAttribute('aria-label', `走进${city.title}`); renderer.domElement.setAttribute('aria-label', `${city.title}街景`); era.textContent = whole.parts[part].tag; segs.forEach(({ box }, k) => box.classList.toggle('is-here', k === part)); };
  /** 等着的时候说清楚正在做哪一步、大致做了多少。 */
  const tell = (text: string, done: number) => { loader.say(text, done); };
  /** 换到另一处城址：往后搬到新城的第一步，往回到旧城最有看头的一步；人放到那座城自己的起点。 */
  function cross(next: number) {
    const { move } = whole; if (next === part || closed) return; unspin(); const onward = next > part; part = next; city = whole.parts[next].city; walk = city.walk!; const to = onward ? 0 : walk.show;
    hushTalk(); near = null; call.hidden = true; release(); chart.classList.remove('is-big'); quit(); punts?.dispose(); punts = null; hopping = null; hail.hidden = true; life?.dispose(); world?.dispose(); life = world = null; wake.clear(); me.afloat = me.air = false; me.wet = me.foot = me.y = me.rise = 0; me.slip = null;
    [places.row, places.mark, places.news, places.panel].forEach((one) => one.remove()); places.dispose(); places = openPlaces(); corner.append(places.row); dialog.append(places.mark, places.news, places.panel);
    sky.dispose(); sky = makeSky(city, small); scene.add(sky.group); if (skins) sky.deepen(renderer, scene); label();
    [me.x, me.z] = toWalk(walkStart(city, to)); me.face = view.yaw = walkLook(city, to); arrive = {};
    if (!move) { tripTitle.textContent = `${whole.name} · ${whole.parts[next].tag}`; tripText.replaceChildren(node('span', '', '两片都在同一座园子里，中间隔着别的景，这里没有做，走不过去。'), node('span', '', `接下来站到${whole.parts[next].tag}的起点，${city.steps[to].time}。`)); } else { tripTitle.textContent = onward ? `城搬到了${move.way}边，约 ${move.far} 公里外` : `回到${move.back}边的旧城，约 ${move.far} 公里外`; tripText.replaceChildren(node('span', '', '两座城不相连，走不过去。'), node('span', '', `接下来站到${whole.parts[next].tag}的起点，${city.steps[to].time}。`)); }
    tripGo.disabled = true; tripGo.before(wait); trip.hidden = false; dialog.classList.add('is-moving'); dialog.focus(); setStep(to);
  }
  /** 搭好了，让人进去。 */
  function enter() { settled = performance.now(); performance.mark('进城:能走');
    uncover(); if (asking) { asking = false; chooser.show(true); } if (!trip.hidden) { tripGo.disabled = false; tripGo.textContent = whole.parts[part].tag ? `走进${whole.parts[part].tag}` : '走进城里'; tripGo.focus(); } dirty = true; spotNow = ''; sinceSlow = 0; frames = -60; /* 刚进城那几十帧在装贴图，不算 */
  }
  /** 分块搭城（walk-grow.ts）：进城前先搭好这么近的，远处的墙、殿、屋顶搭到看得见的地方；其余进去以后接着搭。 */
  const NEAR = 130; /** 已经编译过哪几种画法。 */ let kinds: Set<string> | null = null;
  /** 哪些形状已经有一批在用了（walk-smooth.ts 的 sole）。 */ let used = new Set<THREE.BufferGeometry>();
  /** 刚搭出来几块：没见过的画法先编译好再露面，离得近的重画一次影子。 */
  const raise = (got: ReturnType<Grow> | undefined): Promise<void> | undefined => {
    if (!got?.made.length) return; got.made.forEach(({ group }) => sole(group, used)); dirty = true; if (got.gap < 90 && !small) shadeSoon = performance.now() + 350; if (!kinds) return; const turn = turnNo; const alive = () => !closed && turn === turnNo;
    const wait = compileNew(renderer, scene, camera, got.made.map(({ group }) => group), kinds, alive); if (!wait) return; got.made.forEach((part) => { part.held = true; }); return wait.then(() => { got.made.forEach((part) => { part.held = false; }); dirty = true; });
  };
  /** 忽然到了别处：先把落脚点四周搭好再画；到了城楼、山顶这类看得远的地方，多搭一圈。 */
  const around = () => (mode === 'fly' || me.foot > 2.5 ? { ms: 1100, within: small ? seeing : 900, far: small ? seeing + 120 : 2000 } : { ms: 900, within: NEAR, far: 260 }); /** 盖着的时候由 raiseAround 去搭，这里先不动。 */ let gentle = false;
  const raiseHere = () => { if (!gentle && world?.rest?.()) raise(world.raise!(me.x, me.z, around())); };
  /** 盖着的时候搭：一小段一小段来，点「离开」随时有反应；没见过的画法也等它编好。 */
  const raiseAround = async () => { const until = performance.now() + 4000; const held: Array<Promise<void> | undefined> = []; while (!closed && world?.rest?.() && performance.now() < until) { const got = world.raise!(me.x, me.z, { ...around(), ms: 120 }); if (!got.made.length) break; held.push(raise(got)); await nap(0); } await Promise.all(held); };
  /** 先把画法编译好，再遮着画面原地转一圈，眼前的东西都送进显卡了才放人进去。 */
  function warmUp(turn: number) {
    const alive = () => !closed && turn === turnNo; prep = true; camera.position.set(me.x, me.foot + 2, me.z); kinds = null; raise(world!.raise?.(me.x, me.z, { ms: 4000, within: NEAR, far: far + 40 })); performance.mark('进城:近处搭好'); world!.cull(me.x, me.z, far);
    ({ later: faraway, kinds } = compileNear(renderer, scene, camera)); ahead = view.yaw; spin = 0; act = rehearse(renderer); prep = false; dialog.classList.add('is-warming');
  }
  /** 空演完了：等用到的画法都编好、贴图都送进显卡，再真转一圈。 */
  function acted() {
    const turn = turnNo; const alive = () => !closed && turn === turnNo; const show = act!; const list = show.stop(); act = null; view.yaw = ahead; spin = -1; prep = true; performance.mark('进城:演完');
    void (async () => { let all = 0; for (let left = show.send(scene, 30); alive() && left; left = show.send(scene, 30)) { all = Math.max(all, left); if (relit) tell(relit.text, .5 * (1 - left / all)); await nap(0); } })().then(async () => { const landed = coming.then((got) => { if (alive() && (!got || got.earth.d !== skins!.earth.d)) return refit(got); }).then(() => pictured()); await ready(renderer, list, alive, (done) => (relit ? tell(relit.text, .5 + done * .45) : tell('正在准备画面', .5 + done * .4)), landed); }).then(() => { if (!alive()) return; performance.mark('进城:编译好'); undress(); prep = false; spin = 0; shadowAt.x = 1e9; });
  }
  function spun() {
    performance.mark('进城:转完'); const turn = turnNo; const lit = hour; const alive = () => !closed && turn === turnNo && hour === lit; view.yaw = ahead; spin = -1; prep = true;
    void drained(renderer, alive).then(() => { if (!alive()) return; prep = false; dialog.classList.remove('is-warming'); shadowAt.x = 1e9; if (relit) { const { done } = relit; relit = null; ({ later: faraway, kinds } = sortKinds(scene)); done(); } else enter(); void compileRooms(renderer, scene, camera, world!.rooms, kinds ?? new Set(), alive).then(() => compileLater(renderer, scene, camera, faraway, alive)); });
  }
  function unspin() { act?.stop(); act = null; if (spin >= 0) view.yaw = ahead; spin = -1; dialog.classList.remove('is-warming'); }
  /** 照事先记下的单子，把这一步要用的画法先发去编。夜里多几盏灯，画法不一样，就不抢这一步了。 */
  let listed: Awaited<ReturnType<typeof loadKinds>> = null; let foreseen = 0;
  function foresee(at: number, turn: number) {
    if (!skins || foreseen === turn || LOOKS[hour].lamps) return; foreseen = turn; sky.set(hour); void compileAhead(renderer, scene, camera, dotsOf(listed, `${city.name}|${at}`, stock(eraOf(dressOf(at)), { skins, small }).paints), coming, () => !closed && turn === turnNo).catch((error) => { console.error(error); }).then(() => { performance.mark('进城:先编'); });
  }
  /** 试穿的一套人：只为早点编画法，不露面。留到真的街上人都编好了再收，不然画法跟着没了，又得重编。 */
  let fitting: { dispose: () => void } | null = null; const undress = () => { fitting?.dispose(); fitting = null; };
  function tryOn(crew: Cast | null, at: number, turn: number) {
    if (closed || turn !== turnNo) return; undress(); if (!crew || !skins || LOOKS[hour].lamps) return; const crowd = makeCrowd(crew, 2); const hero = makeHero(crew, Number(city.steps[at].time.match(/\d{4}/)?.[0]) >= 1796); const both = new THREE.Group(); both.add(crowd.group, hero.group);
    const mine = fitting = { dispose: () => { crowd.dispose(); hero.dispose(); } }; void compileCrew(renderer, scene, camera, both, crowd.casters, () => !closed && turn === turnNo && fitting === mine).then(() => { performance.mark('进城:试穿'); });
  }
  function setStep(next: number) {
    unspin();
    // 还站在起点没走开，就挪到新年代自己的起点。
    const [from, to] = [toWalk(walkStart(city, step)), toWalk(walkStart(city, next))]; if (next !== step && Math.hypot(me.x - from[0], me.z - from[1]) < 4) { [me.x, me.z] = to; me.face = view.yaw = walkLook(city, next); }
    step = next; segs[part].list.forEach((one, i) => one.setAttribute('aria-pressed', String(i === next))); veil('正在把城搭起来');
    // 先让「正在搭」显示出来，再动手。
    const turn = turnNo += 1; /** 让新的提示先画出来；回来时要是已经换了年代、关了，就不往下做。 */ const breathe = () => new Promise<boolean>((done) => { requestAnimationFrame(() => setTimeout(() => done(!closed && turn === turnNo), 0)); });
    /** 人物的模型排在房屋后头下：搭城的工夫接着来，安排行人以前再等齐。 */ let crewIn: Promise<Cast | null> = Promise.resolve(null);
    let begun = false; const begin = () => requestAnimationFrame(() => setTimeout(async () => {
      if (closed || turn !== turnNo) return; begun = true; if (skins) prep = true; tell('正在摆房屋和街道', .3);
      if (!(await breathe())) return; quit(); punts?.dispose(); punts = null; hopping = null; hail.hidden = true; life?.dispose(); life = null; if (world) notice(world.group); world?.dispose(); world = null; if (stale) { disposeStock(); restSkins(stale); stale = null; } const rich = skins ? { skins, small, props, build, /* 四十景、长春园搭完还要把远处的院子并成片，得一次搭齐 */ later: !isSijing(city) } : undefined; foresee(step, turn); performance.mark('进城:动手'); world = sample ? buildHongqiao(sample, rich) : isYmy(city) ? buildYmy(city, step, rich) : isGongwangfu(city) ? buildGongwangfu(rich) : buildWorld(city, step, rich); if (skins && isSijing(city)) world = smooth(world); else if (skins && !small) world = calm(world); used = new Set(); sole(world.group, used); stay(world.group); performance.mark('进城:城搭好'); scene.add(world.group); tell('正在安排行人和船', .45); if (skins && !(await breathe())) return; const crew = await crewIn; if (closed || turn !== turnNo) return; folks = skins ? crew : null; performance.mark('进城:人齐'); water?.dispose(); water = isYmy(city) ? makeYmyWater(scene, step, { skins, small, lite: weak }, city) : null; beasts = herd(); if (small || weak) world.rooms.limit(8, 5); life = makeLife(world, dressOf(step), isYmy(city) ? 0 : weak ? 24 : small ? 44 : 120, still, looksHere(step), isYmy(city) ? null : folks, folks?.qing && !isYmy(city) ? qingFolk(city, step) : null); glow?.dispose(); glow = !sample ? farLights(world.lamps, world.fronts, homesAt(city, step, world)) : null; if (glow) scene.add(glow.dots); chat = talkOf(); if (isYmy(city)) life = ymyLife(life, world, step, folks, still, city.name); scene.add(life.group); punts = makePunts(world, () => life?.boats() ?? [], still); scene.add(punts.group); if (skins) fade(punts.group); if (folks || dressOf(step) !== dress) dressUp(); if (skins) { fade(life.group); if (!folks) fade(person.group); } if (mode !== 'fly') { land(me.x, me.z); faceOpen(); } hushTalk(); near = null; call.hidden = true;
      performance.mark('进城:人船好'); const map = drawMap(city, step); sheet.innerHTML = map.html; sheet.dataset.view = map.view.join(' '); sheet.querySelector('[data-me]')?.insertAdjacentHTML('beforebegin', punts.list.map((one) => `<circle class="is-boat" cx="${Math.round(one.x * SHRINK)}" cy="${Math.round(one.z * SHRINK)}" r="${Math.round(map.view[2] * .008)}"/>`).join('')); makeTags(world.runs); performance.mark('进城:地图好'); places.reset(world, step); performance.mark('进城:名胜好'); settleIn(); shadowAt.x = 1e9; setHour(hour); dirty = true; if (skins) warmUp(turn); else enter();
    }, 0));
    const bridge = isHongqiao(city) && !sample ? loadHongqiao().then((kit) => { sample = kit; }) : isGongwangfu(city) && weak ? loadMarks(city, next).then(useMarks) : null; /* 王府整座都是地标零件，没有显卡加速也得下载 */
    if (weak) { if (bridge) void bridge.then(begin); else begin(); return; }
    performance.mark('进城:开始'); const menu = loadKinds(); /* 头一个要：早一步拿到，早一步开始编 */ let came = 0; const fetched = <T>(one: T | Promise<T>) => { const got = Promise.resolve(one); void got.then(() => { came += 1; if (!closed && turn === turnNo && !wait.hidden && !begun) tell('正在准备模型和贴图', came * .04); }); return got; }; tell('正在准备模型和贴图', 0);
    // 搭城要等的先要，贴图排在后头：城可以先搭，图边搭边下。
    const models = [fetched(loadProps(eraOf(dressOf(next)), !isYmy(city) && !isGongwangfu(city) && city.zones.some((zone) => zone.kind === 'garden' && isLive(zone, next)))), fetched(loadBuild(eraOf(dressOf(next)))), fetched(loadMarks(city, next)), bridge ?? (isYmy(city) ? Promise.all([loadYmy(small), isSijing(city) ? loadPlants() : null]) : null)] as const;
    crewIn = fetched(draftCast(dressOf(next), chooser.id, looksHere(next)));
    const draft = skins === undefined ? draftSkins(small, tier, !isHongqiao(city)).skins : null; if (draft) coming = loadSkins(small, tier, !isHongqiao(city)); void fetched(coming); const glowing = isHongqiao(city) && !weak ? loadLight('hongqiao') : null;
    // 不等贴图：先拿空贴图把料子造出来、画法发去编，城也照样搭；图下好了自己填进去，进城前再等齐（acted）。
    const early = Promise.all([glowing, menu]).then(async ([light, kinds]) => { listed = kinds; await shadeParts(light); if (closed || turn !== turnNo) return; if (skins === undefined) { skins = draft!; baked = light; useLight(baked); enrich(); } if (!world) foresee(next, turn); });
    void Promise.all([crewIn, early]).then(([crew]) => tryOn(crew, next, turn)).catch((error) => { console.error(error); }); /* 试穿不成也照样进城 */ void Promise.all([...models, early]).then(([things, trims, own]) => { performance.mark('进城:文件齐'); if (closed || turn !== turnNo) return; props = things; build = trims; useMarks(skins || isGongwangfu(city) ? own : null); begin(); });
  }
  /** 换早晚：天色、日头、雾、灯；夜里没有夜市的城，街上就没人。 */
  function setHour(next: Hour) {
    hour = next; hours.show(HOURS.findIndex(([key]) => key === next)); const look = LOOKS[next]; sky.set(next); fog.color.setHex(look.low); air.color.setHex(look.air); air.groundColor.setHex(look.soil); air.intensity = look.fill; sun.color.setHex(look.sun); sun.intensity = look.power; renderer.toneMappingExposure = look.bright;
    if (skins) { const bright = AIRS[next]; sun.color.setRGB(...bright.sun); sun.intensity = bright.power; renderer.toneMappingExposure = bright.bright; if (baked) lightHour(next, AIR.uSunTint.value); }
    /* 月光的影子只留三成：灯火和天光本来就会把它冲淡。留足了，城楼的影子横在大路上，边齐、两边一蓝一褐，看着像地面拼坏了 */ sun.shadow.intensity = next === 'night' ? .3 : 1;
    const night = NIGHTS[walk.night[step]]; rule.hidden = next !== 'night'; rule.textContent = night.text; const awake = next !== 'night' || Boolean(night.market); life?.night(look.lamps, look.lamps && awake);
    if (world) (['red', 'shop'] as const).forEach((name) => { (world!.paints[name] as THREE.MeshStandardMaterial).emissiveIntensity = look.glow * (awake ? 1.15 : .3); }); shadowAt.x = 1e9; dirty = true;
  }
  /** 换天色：夜里多了灯，几十套画法都要另编一份，当场编画面会冻住十几二十秒。跟进城一样遮着空演一遍，在后台编好了再真画。 */
  let relit: { text: string; done: () => void } | null = null;
  const relight = (next: Hour) => { setHour(next); if (!skins || !world) return undefined; return new Promise<void>((done) => { relit = { text: `正在换成${HOURS.find(([key]) => key === next)![1]}`, done }; tell(relit.text, 0); ahead = view.yaw; spin = 0; act = rehearse(renderer); dialog.classList.add('is-warming'); }); };
  const busyness = () => (hour === 'night' ? (NIGHTS[walk.night[step]].market ? .85 : 0) : hour === 'dawn' ? .55 : hour === 'dusk' ? .8 : 1);
  function setMode(next: Mode) {
    if (next === 'fly' && mode !== 'fly') { view.pitch = .42; if (isSijing(city) && Math.hypot(me.x, me.z) > 20) view.yaw = Math.atan2(-me.x, -me.z); /* 后湖在正中：一起飞就朝着它 */ me.afloat = false; me.wet = 0; wake.clear(); } else if (next !== 'fly' && mode === 'fly') { view.pitch = next === 'eyes' ? .02 : .16; if (world) land(me.x, me.z); } else if (next === 'eyes') view.pitch = .02;
    me.face = view.yaw; mode = next; modes.show(MODES.findIndex(([key]) => key === next));
    guide.teach(next === 'fly' ? 'fly' : 'walk'); dirty = true; shadowAt.x = 1e9;
  }

  // ---- 地名牌 ----
  const aloft = highAir(); scene.add(aloft.band, aloft.cool); let glow: ReturnType<typeof farLights> | null = null; // 登高时看远处的灯火
  let signs: Array<{ el: HTMLElement; at: THREE.Vector3; reach: number; seen: boolean; checked: number; /** 天边的远山：只有方向。 */ dir?: THREE.Vector3; /** 只在山顶上标的名字，越有名越小。 */ fame?: number }> = [];
  const makeTags = (runs: Run[]) => {
    tags.replaceChildren();
    const put = (name: string, [x, z]: Point, y: number, reach: number) => { const el = node('span', '', name); el.hidden = true; tags.append(el); return { el, at: new THREE.Vector3(x, y, z), reach, seen: true, checked: -1e9, dir: undefined as THREE.Vector3 | undefined }; };
    signs = [...runs.flatMap((run) => run.openings.filter((opening) => opening.name).map((opening) => put(opening.name!, gatePoint(run, opening), 21, 230))), ...city.zones.filter((zone) => isLive(zone, step) && !zone.back && !zone.mute && zone.kind !== 'bridge').map((zone) => { const at = ringCenter(zoneRing(zone).map(toWalk)); const tower = Boolean(zone.tower) || zone.build === 'pagoda'; return put(zone.name, at, zone.kind === 'hill' ? world!.height(...at) + 9 : tower ? 52 : zone.kind === 'water' ? 6 : isYmy(city) ? (walk.marks?.find((mark) => mark.name === zone.name)?.high ?? 8) + 2.5 : 22, tower || zone.kind === 'hill' ? 420 : 260); }), ...(walk.plans ?? []).filter((plan) => isLive(plan, step)).flatMap((plan) => plan.halls).filter((item) => item.name && isLive(item, step)).map((item) => put(item.name!, toWalk(item.at), world!.height(...toWalk(item.at)) + (item.high ?? 4) * (item.tiers === 2 ? 1.6 : 1) + 6, 90)), ...world!.bridges.filter((bridge) => bridge.name).map((bridge) => put(bridge.name!, [bridge.x, bridge.z], 7, 150)), ...(walk.skyline ?? []).map((range) => { const a = ((range.from + range.to) * Math.PI) / 360; return { ...put(range.name, [0, 0], 0, 1e9), dir: new THREE.Vector3(Math.sin(a) * 800, range.high * 42 + 14, -Math.cos(a) * 800) }; }), ...climbsOf(city, step).flatMap(({ top }) => top.labels.map(([name, at], i) => { const [x, z] = toWalk(at); return { ...put(name, [x, z], Math.max(5, roofTop((a, b, c) => world!.blocks.hits(a, b, c), x, z)) + 3, 1e9), fame: i + 1 }; }))];
  };
  const ray = new THREE.Vector3();
  /** 从眼睛到地名之间有没有墙挡着：走到离它十来米就算看得见（牌子挂在自己的房顶上）。隔一会儿才重查。 */
  let boxed: { of: unknown; step: number; list: ReturnType<typeof markBoxes> } = { of: null, step: -1, list: [] };
  const inSight = (sign: (typeof signs)[number], d: number, now: number) => {
    if (mode === 'fly') return true; if (now - sign.checked < 220) return sign.seen;
    sign.checked = now; sign.seen = true; /* 天边的山：眼前有牌楼、城楼挡着就不标，连门洞里也不标 */ if (sign.dir) { const { x, y, z } = camera.position; if (boxed.step !== step || boxed.of !== world) boxed = { of: world, step, list: markBoxes(city, step) }; if (boxed.list.some((box) => Math.hypot(box.x - x, box.z - z) < 160 && throughBox(box, [x, y, z], [sign.dir!.x, sign.dir!.y, sign.dir!.z]))) { sign.seen = false; return false; } } const hilly = climbsOf(city, step).length > 0; const { x, y, z } = camera.position; const reach = 1 - Math.min(.45, (sign.fame ? 6 : 15) / d);
    for (let s = 1.5; s < Math.min(sign.fame ? 1e3 : 170, d * reach); s += s < 30 ? 1 : 2.2) { const t = s / d; if (world!.blocks.hits(x + (sign.at.x - x) * t, y + (sign.at.y - y) * t, z + (sign.at.z - z) * t, .4) || (hilly && world!.height(x + (sign.at.x - x) * t, z + (sign.at.z - z) * t) > y + (sign.at.y - y) * t + .3)) { /* 隔着山也算挡住 */ sign.seen = false; break; } }
    return sign.seen;
  };
  /** 站在山顶：只标最有名的八九处，挂在各自屋顶上头，被挡住的不标，挤在一起的往旁边错开。 */
  const placeFamous = (w: number, h: number) => {
    const list: Array<{ sign: (typeof signs)[number]; x: number; y: number; half: number }> = []; const now = performance.now(); signs.forEach(({ el }) => { el.hidden = true; });
    signs.filter((sign) => sign.fame || (sign.dir && hour !== 'night')).sort((p, q) => (p.fame ?? 8.5) - (q.fame ?? 8.5)).forEach((sign) => {
      if (list.length > 8) return; if (sign.dir) sign.at.copy(camera.position).add(sign.dir); const d = Math.hypot(sign.at.x - camera.position.x, sign.at.z - camera.position.z); ray.copy(sign.at); if (!sign.dir) ray.y -= 2.6; /* 屋脊 */ ray.project(camera); if (ray.z >= 1 || d < 14) return; const [x, y] = [(ray.x * .5 + .5) * w, (-ray.y * .5 + .5) * h];
      if (x < 60 || x > w - 60 || y < barHigh + 34 || y > h - 60 || (!sign.dir && !inSight(sign, d, now))) return; list.push({ sign, x, y, half: 14 + (sign.el.textContent ?? '').length * 9 }); });
    layNames(list, barHigh + 14, w).forEach((spot, i) => {
      if (!spot) return; const { sign: { el }, x, y, half } = list[i]; el.hidden = false; el.classList.toggle('is-led', spot.from !== 0); el.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px) translate(-50%, -50%)`;
      if (spot.from) { const [lx, ly] = [x - spot.x - spot.from * half, y - spot.y]; el.style.setProperty('--from', spot.from < 0 ? '0%' : '100%'); el.style.setProperty('--lead', `${Math.round(Math.hypot(lx, ly))}px`); el.style.setProperty('--way', `${Math.atan2(ly, lx).toFixed(3)}rad`); } });
  };
  const placeTags = (w: number, h: number) => {
    if (mode !== 'fly' && onTop(city, step, me.x, me.z, me.foot)) { placeFamous(w, h); return; }
    const seen = signs.map((sign) => { if (sign.dir) sign.at.copy(camera.position).add(sign.dir); const d = Math.hypot(sign.at.x - camera.position.x, sign.at.z - camera.position.z); ray.copy(sign.at).project(camera); return { sign, d, x: (ray.x * .5 + .5) * w, y: (-ray.y * .5 + .5) * h, ok: ray.z < 1 && !sign.fame && (sign.dir ? hour !== 'night' : d < (mode === 'fly' ? 900 : sign.reach)) && d > 14 && (mode === 'fly' || sign.el.textContent !== spotNow) && sign.el.textContent !== places.goal()?.name }; }).sort((p, q) => p.d - q.d);
    const taken: Array<[number, number]> = []; const now = performance.now();
    /* 园子里几座楼前后挨着：近的那座就在同一个方向（牌子伸出画面了也算），后头的就不标。 */ const behind = (d: number, at: THREE.Vector3) => isYmy(city) && mode !== 'fly' && seen.some((near) => !near.sign.dir && near.d < d - 12 && near.d < 60 && ((at.x - camera.position.x) * (near.sign.at.x - camera.position.x) + (at.z - camera.position.z) * (near.sign.at.z - camera.position.z)) / (d * near.d) > .9);
    seen.forEach(({ sign, d, x, y: high0, ok }) => { const y = isYmy(city) && !sign.dir && d < 60 && high0 > -h * .5 ? Math.max(high0, barHigh + 26) : high0; /* 站在楼跟前，牌子伸到顶栏里去了，就压下来 */ const show = ok && !behind(d, sign.at) && x > 40 && x < w - 40 && y > barHigh && y < h - 60 && taken.length < 7 && !taken.some(([tx, ty]) => Math.abs(tx - x) < 92 && Math.abs(ty - y) < 34) && inSight(sign, d, now); sign.el.hidden = !show; if (show) { sign.el.classList.remove('is-led'); taken.push([x, y]); sign.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%)`; } });
  };

  // ---- 输入 ----
  const onKey = (event: KeyboardEvent) => {
    // 正等着：Esc 照样离开，停在「离开」上能按，别的键都不管，也不漏到外面的页面去。
    if (!wait.hidden) { if (event.key !== 'Escape' && event.key !== 'Tab' && !(event.target as HTMLElement).closest('button')) event.preventDefault(); event.stopPropagation(); return; }
    // 照片、名胜清单开着时，只管关掉它们，别的键照浏览器的来。
    if (!trip.hidden) { if (event.type === 'keydown' && event.key === 'Escape' && !tripGo.disabled) { event.preventDefault(); arriveNow(); } return; }
    if (chooser.open) { if (event.type === 'keydown' && event.key === 'Escape') { event.preventDefault(); chooser.show(false); dialog.focus(); } return; }
    if (album.isOpen() || places.isOpen()) { if (event.type === 'keydown' && event.key === 'Escape') { event.preventDefault(); if (album.isOpen()) album.close(); else { places.close(); dialog.focus(); } } return; }
    if (event.type === 'keydown' && event.code === 'KeyE' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); talk(); return; }
    if (event.type === 'keydown' && event.code === 'KeyF' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); ferry(); return; }
    if (event.type === 'keydown' && event.code === 'Slash' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); showHelp(); return; }
    if (event.type === 'keydown' && event.key === 'Escape' && chart.classList.contains('is-big')) { event.preventDefault(); chart.classList.remove('is-big'); return; }
    if (event.type === 'keydown' && event.key === 'Escape' && picks.some(({ box }) => box.classList.contains('is-open'))) { event.preventDefault(); shut(); return; }
    const name = KEYS[event.code]; if (!name || event.ctrlKey || event.metaKey || event.altKey) return;
    // 停在按钮上按空格是按按钮，不是跳。
    if (event.code === 'Space' && (event.target as HTMLElement).closest('button')) return;
    event.preventDefault(); event.stopPropagation();
    if (name === 'jump') { if (event.type === 'keydown' && !(event.repeat && me.air)) jump(); /* 一直按着不算连按 */ return; }
    if (event.type === 'keydown') keys.add(name); else keys.delete(name);
  };
  dialog.addEventListener('keydown', onKey); dialog.addEventListener('keyup', onKey);
  dialog.addEventListener('click', (event) => { if (event.detail && (event.target as HTMLElement).closest('button') && !(event.target as HTMLElement).closest('.cw-places, .cw-shot, .cw-sights')) dialog.focus(); });
  const release = () => { keys.clear(); lean.x = lean.y = 0; knob.style.transform = ''; };
  window.addEventListener('blur', release);
  let drag: { id: number; x: number; y: number } | null = null;
  stage.addEventListener('pointerdown', (event) => { if (drag) return; shut(); chart.classList.remove('is-big'); drag = { id: event.pointerId, x: event.clientX, y: event.clientY }; stage.setPointerCapture(event.pointerId); });
  stage.addEventListener('pointermove', (event) => { if (drag?.id !== event.pointerId) return; const k = event.pointerType === 'touch' ? .0062 : .0042; dragged += Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y); if (dragged > 60) guide.did('look'); view.yaw -= (event.clientX - drag.x) * k; view.pitch = clamp(view.pitch + (event.clientY - drag.y) * k * .8, mode === 'eyes' ? -1.1 : mode === 'fly' ? -.2 : -.18, 1.35); drag.x = event.clientX; drag.y = event.clientY; looked = performance.now(); dirty = true; });
  const drop = (event: PointerEvent) => { if (drag?.id === event.pointerId) drag = null; };
  stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop);
  stage.addEventListener('wheel', (event) => { event.preventDefault(); if (mode === 'fly') guide.did('zoom'); if (mode === 'fly') view.height = clamp(view.height * (1 + event.deltaY * .001), 14, 420); else if (mode === 'follow') view.back = clamp(view.back * (1 + event.deltaY * .001), 2.6, 16); dirty = true; }, { passive: false });
  hop.addEventListener('pointerdown', (event) => { event.preventDefault(); jump(); }); hop.addEventListener('click', (event) => { if (!event.detail) jump(); });
  let hold = -1;
  const steer = (event: PointerEvent) => { const box = stick.getBoundingClientRect(); let [x, y] = [(event.clientX - box.left - box.width / 2) / (box.width / 2), (event.clientY - box.top - box.height / 2) / (box.height / 2)]; const r = Math.hypot(x, y); if (r > 1) { x /= r; y /= r; } lean.x = Math.abs(x) < .12 ? 0 : x; lean.y = Math.abs(y) < .12 ? 0 : y; knob.style.transform = `translate(${x * 38}px, ${y * 38}px)`; };
  stick.addEventListener('pointerdown', (event) => { hold = event.pointerId; stick.setPointerCapture(hold); steer(event); });
  stick.addEventListener('pointermove', (event) => { if (event.pointerId === hold) steer(event); });
  (['pointerup', 'pointercancel'] as const).forEach((name) => stick.addEventListener(name, (event) => { if (event.pointerId === hold) { hold = -1; lean.x = lean.y = 0; knob.style.transform = ''; } }));
  chart.addEventListener('click', (event) => {
    // 手机上地图小，先放大再点；键盘按到这里也是放大看。
    if (!event.detail || (small && !chart.classList.contains('is-big'))) { chart.classList.toggle('is-big'); return; }
    const svg = sheet.querySelector('svg')!; const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM()!.inverse()); const [vx, vy, vw, vh] = sheet.dataset.view!.split(' ').map(Number);
    if (at.x < vx || at.y < vy || at.x > vx + vw || at.y > vy + vh) return;
    void hurry(at.x / SHRINK, at.y / SHRINK);
  });

  // ---- 每一帧 ----
  let closed = false; /** prep 是正在编译，先不画；spin 是遮着画面转到第几面，-1 是没在转；ahead 是转之前朝哪。 */ let prep = false; /** 正在空演（walk-warm.ts 的 rehearse）。 */ let act: ReturnType<typeof rehearse> | null = null; let faraway: THREE.Object3D[] = []; let spin = -1; let ahead = 0; let spotNow = ''; let last = performance.now(); let [sinceSlow, frames, spent] = [0, 0, 0]; let [wide, high, barHigh] = [0, 0, 84]; let raf = 0; let drewAt = -1; let mapAt = 0; let [lively, heard, cost] = [0, 0, 0]; let shadeSoon = 0; let shedAt = 0; let indoors = 0; const going = { x: 0, z: 0 };
  const fit = () => { wide = stage.clientWidth; high = stage.clientHeight; barHigh = bar.offsetHeight + 20; renderer.setSize(wide, high, false); mirror?.size(wide * ratio, high * ratio); camera.aspect = wide / high; camera.updateProjectionMatrix(); dirty = true; /* 改了大小画布就空了，马上补画一遍，不然要闪一下白 */ if (world && wait.hidden) renderer.render(scene, camera); };
  const watch = new ResizeObserver(fit); watch.observe(stage); fit();
  /** 脚下最高能踩到哪：地面、水面、台基、台阶、桌面。 */
  const footing = (feet = me.foot) => Math.max(world!.ground(me.x, me.z, feet), world!.blocks.floor(me.x, me.z, feet));
  const target = new THREE.Vector3(); const behind = new THREE.Vector3();
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); const real = now - last; const steady = drewAt === last; last = now; /* 上一帧也画了，这一帧的用时才算数 */
    if (!world || prep || document.hidden) return; if (spin >= 0) { view.yaw = ahead + spin * Math.PI / 3; dirty = true; }
    const ix = clamp(Number(keys.has('right')) - Number(keys.has('left')) + lean.x, -1, 1); const iy = clamp(Number(keys.has('down')) - Number(keys.has('up')) + lean.y, -1, 1); const push = spin >= 0 ? 0 : Math.min(1, Math.hypot(ix, iy));
    // yaw 是镜头朝向：0 朝南（+z），π 朝北。
    let speed = 0; going.x = going.z = 0;
    if (punts?.mine) { const [sx, sz] = punts.seatOf(punts.mine); if (mode === 'fly' || Math.hypot(me.x - sx, me.z - sz) > .8) quit(); } /* 点地图去了别处、飞起来了，就算下了船 */
    if (hopping) { // 迈过去：半秒，抬一点脚
      const { from, to } = hopping; hopping.t = Math.min(1, hopping.t + Math.min(.1, real / 1000) / .5); const { t } = hopping; me.x = from[0] + (to[0] - from[0]) * t; me.z = from[2] + (to[2] - from[2]) * t; me.foot = me.y = from[1] + (to[1] - from[1]) * t + Math.sin(t * Math.PI) * .45; me.air = t < 1; me.afloat = false; me.rise = 0; me.wet *= 1 - t; dirty = true;
      if (t >= 1) { const { done } = hopping; hopping = null; me.hops = me.want = 0; done(); }
    } else if (punts?.mine) {
      const fast = keys.has('run') || (touch && push > .92); const went = punts.row(dt, now, Math.abs(iy) < .08 ? 0 : -iy, Math.abs(ix) < .08 ? 0 : -ix, fast); me.x = went.x; me.z = went.z; me.foot = me.y = went.foot; me.air = me.afloat = false; me.wet = 0; me.face = punts.mine.turn + TOWARD; row = { beat: went.beat, effort: went.effort, low: went.low };
      view.yaw += went.turned; if (Math.abs(punts.mine.speed) > .4 && now - looked > 3200) view.yaw += Math.sin(turnTo(view.yaw, punts.mine.turn)) * dt * .55; /* 船转人也跟着转；转过头看岸上的，过一会儿再慢慢转回船头 */ if (went.busy) { dirty = true; if (iy < 0) guide.did('row'); if (ix) guide.did('veer'); if (fast && iy < 0) guide.did('run'); } if (!still) { if (wake.update(dt, ...went.blade, went.effort > .2, true)) dirty = true; dirty = true; } if (sound?.on) sound.walk(went.rowed, true);
    } else if (push > .05) {
      const heading = view.yaw - Math.atan2(ix, -iy); const fast = keys.has('run') || (touch && push > .92); speed = (mode === 'fly' ? (fast ? 110 : 48) * Math.max(.4, view.height / 90) : me.afloat ? (fast ? DASH : SWIM) : fast ? RUN : WALK) * push;
      const lapse = me.air && mode !== 'fly' ? Math.min(.2, real / 1000) : dt; /* 半空里横着飞和往下坠用同一个钟，画得慢也翻得过墙 */ let [dx, dz] = [Math.sin(heading) * speed * lapse, Math.cos(heading) * speed * lapse]; going.x = Math.sin(heading); going.z = Math.cos(heading); const [ox, oz] = [me.x, me.z];
      if (me.slip) { const into = Math.min(0, dx * me.slip.nx + dz * me.slip.nz); dx -= into * me.slip.nx; dz -= into * me.slip.nz; } // 正从檐下翻出去，先别往里顶
      if (me.afloat && landing(heading)) { me.air = true; me.afloat = false; me.rise = 3.7; }
      if (mode === 'fly') { const [x, y, w, h] = city.box.map((value) => value / SHRINK); me.x = clamp(me.x + dx, x - 250, x + w + 250); me.z = clamp(me.z + dz, y - 250, y + h + 250); }
      else {
        const parts = Math.ceil((speed * lapse) / .3); // 切成小步，跑得再快也穿不过墙
        for (let i = 0; i < parts; i += 1) { let [nx, nz] = world.blocks.push(me.x + dx / parts, me.z + dz / parts, BODY, me.foot); const go = (tx: number, tz: number) => world!.pass(me.x, me.z, tx, tz, me.foot); if (!go(nx, nz)) { if (go(nx, me.z)) nz = me.z; else if (go(me.x, nz)) nx = me.x; else [nx, nz] = [me.x, me.z]; } me.x = nx; me.z = nz; if (!me.air && !me.afloat && world.afloat(nx, nz, 0) && me.foot < .5) { me.air = true; me.rise = 1.9; /* 走到水边是跳下去 */ } if (!me.air) { const under = footing(); if (under >= me.foot - STEP) me.foot = under; else { me.air = true; me.rise = 0; me.hops = 0; } } else { const under = footing(); if (under > me.foot) me.foot = under; /* 跳着碰到屋面、台阶，顺着坡往上 */ } }
        const [x, y, w, h] = city.box.map((value) => value / SHRINK); me.x = clamp(me.x, x - 120, x + w + 120); me.z = clamp(me.z, y - 120, y + h + 120);
      }
      if (mode === 'fly') guide.did('fly'); else { if (me.walked > 2) guide.did('walk'); if (fast && !me.afloat) guide.did('run'); }
      me.walked += Math.hypot(me.x - ox, me.z - oz); me.face += turnTo(me.face, heading) * Math.min(1, dt * 11);
      // 横着走时镜头慢慢跟过去，只用方向键也能转弯；刚用鼠标转过头就先不动。
      if (now - looked > 900) view.yaw += Math.sin(turnTo(view.yaw, heading)) * dt * .6;
      dirty = true;
    }
    if (mode !== 'fly') {
      // 跳起来、从台上走下来：往下坠，踩到东西为止。按真实时间切成小段算，画得慢的机器上也不会变成慢动作。
      for (let left = Math.min(.2, real / 1000); me.air && !hopping && left > 0; left -= .03) { const bit = Math.min(.03, left);
        me.since += bit; if (me.want && me.since > .1) { me.want -= 1; me.hops += 1; me.since = 0; me.rise = Math.min(8.4, Math.max(0, me.rise) * .6 + KICK); }
        const from = me.foot; const roof = Math.min(world.blocks.roofOver(me.x, me.z, from), world.above(me.x, me.z, from)) - TALL - .1; if (!me.slip) me.rise = Math.max(-16, me.rise - FALL * bit); me.foot += me.rise * bit;
        if (me.foot > roof) { me.foot = Math.max(roof, Math.min(me.foot, from)); if (!me.slip) { const out = me.rise > 0 ? world.blocks.brim(me.x, me.z, me.foot, BODY) : null; me.slip = out && { ...out, wait: .9 }; if (out) me.foot = Math.min(me.foot, out.dip); if (!me.slip) me.rise = Math.min(0, me.rise); } }
        // 头碰到屋檐：往外让出檐口，再往上，就能翻上去。
        if (me.slip) { const { x, z, nx, nz } = me.slip; const left2 = (x - me.x) * nx + (z - me.z) * nz; if (left2 > .02) { const go = Math.min(left2, bit * 8); [me.x, me.z] = world.blocks.push(me.x + nx * go, me.z + nz * go, BODY, me.foot); if ((me.slip.wait -= bit) < 0) me.slip = null; } else { me.rise = Math.max(-16, me.rise - FALL * bit); if (me.foot > me.slip.top - STEP + .05 || me.rise < 0) me.slip = null; } }
        const under = footing(Math.max(me.foot, from - STEP)); peak = Math.max(peak, me.foot); if (me.rise <= 0 && me.foot <= under) { if (me.hops > 1 && peak > 2.2) guide.made(peak > 6 ? 'wall' : 'fence'); me.foot = under; me.air = false; me.rise = 0; me.hops = me.want = 0; me.slip = null; if (!world.afloat(me.x, me.z, me.foot)) sound?.thud(); } dirty = true;
      }
      if (!punts?.mine && !hopping) { // 下水、上岸，波纹和水花。
        const was = me.afloat; me.afloat = !me.air && world.afloat(me.x, me.z, me.foot); if (me.afloat !== was) guide.made(was ? 'shore' : 'swim'); if (me.afloat && !was) { sound?.splash(); if (!still) wake.splash(me.x, me.z, me.wet > .5 ? .3 : 1); }
        if (me.afloat) offshore(dt);
        if (me.afloat && punts) { const [x, z] = punts.fend(me.x, me.z); if ((x !== me.x || z !== me.z) && world.afloat(x, z, me.foot) && world.blocks.free(x, z, BODY)) { me.x = x; me.z = z; dirty = true; } }
        if (me.afloat && life) { const [x, z] = life.fend(me.x, me.z); if ((x !== me.x || z !== me.z) && world.afloat(x, z, me.foot) && world.blocks.free(x, z, BODY)) { me.x = x; me.z = z; dirty = true; } }
        const ease = (from: number, to: number, rate: number) => from + (to - from) * Math.min(1, dt * rate); const before = me.wet; me.wet = ease(me.wet, me.afloat ? 1 : 0, me.afloat ? 7 : 9); if (Math.abs(me.wet - before) > .001) dirty = true; else me.wet = me.afloat ? 1 : 0;
        me.go = ease(me.go, me.afloat && speed ? 1 : 0, 4); me.low = ease(me.low, me.afloat && !world.wet(me.x, me.z) ? .15 : 0, 5); if (me.afloat) { me.beat += dt * (speed ? 2.6 + speed * .75 : 2.4); if (!still || speed) dirty = true; }
        if (!still && wake.update(dt, me.x, me.z, me.afloat, speed > 0)) dirty = true;
      }
      const turned = Math.max(pushDoors(world.blocks.doors, me.x, me.z, me.foot, going.x, going.z, dt), pushDoors(world.rooms.doors(), me.x, me.z, me.foot, going.x, going.z, dt)); if (turned) dirty = true; if (turned === 2) { guide.made('door'); sound?.creak(); shadeSoon = now + 500; }
      if (world.refine(me.x, me.z, false)) { dirty = true; if (!small) shadeSoon = now + 350; }
      if (world.rooms.update(me.x, me.z)) { dirty = true; if (!small) shadeSoon = now + 350; }
      // 走进屋檐下，眼睛慢慢适应：散光调亮一些。
      { const roofed = world.blocks.roofOver(me.x, me.z, me.foot, true) < Infinity ? 1 : 0; if (Math.abs(roofed - indoors) > .01) { indoors += (roofed - indoors) * Math.min(1, dt * 3); dirty = true; } }
      if (shadeSoon && now > shadeSoon) { shadeSoon = 0; SUN_ASK.far = SUN_ASK.near = dirty = true; }
    }
    if (now - glanced > 260 && wait.hidden) { glanced = now; const high = !me.air && me.foot > 5 && world.ways.some((way) => Math.hypot(way.top[0] - me.x, way.top[1] - me.z) < 3); if (high && !climbed) guide.made('climb'); if (high || me.foot < 1) climbed = high; guide.look(mode === 'fly' ? null : tipAt(world, { ...me, face: view.yaw }), now); listen(now); places.look(me, now, mode === 'fly'); }
    const pace = mode === 'fly' ? 0 : speed / WALK; if (Math.abs(pace - me.pace) > .005) { me.pace += (pace - me.pace) * Math.min(1, dt * 9); dirty = true; }
    // 人、水、云一直在动：站着不走时隔一帧画一次，省电；机器画得慢就隔得更久，留出工夫响应点按。
    if (!still) { lively += real / 1000; if (speed || lively > Math.max(.03, Math.min(1, cost * .004))) { life?.update(Math.min(.12, lively), now, me, busyness()); WATER_TIME.value = AIR.uTime.value = (now / 1000) % 1000; sky.drift(now / 1000); lively = 0; dirty = true; } } else life?.update(dt, now, me, busyness());
    if (sound?.on) { if (!punts?.mine) sound.walk(mode === 'fly' ? 0 : me.walked, me.afloat); if (now - heard > 250) { heard = now; let near = 0; for (const r of [2, 6, 11]) for (let a = 0; a < 8; a += 1) if (!near && world.wet(me.x + Math.cos(a * .785) * r, me.z + Math.sin(a * .785) * r)) near = 1 - r / 14; waterNear = mode === 'fly' ? 0 : near; sound.hear({ crowd: mode === 'fly' ? 0 : life?.crowd() ?? 0, water: waterNear, night: hour === 'night', hush: !NIGHTS[walk.night[step]].market }); } }
    if (wait.hidden && spin < 0 && places.pending()) places.work(speed ? 2 : 6);
    // 接着往外搭城：站着不动时搭得快些，走动、转头、划船时只用一点点工夫，画面不卡。
    if (wait.hidden && spin < 0 && (world.rest?.() || (small && world.shed))) { const had = world.rest?.(); const calm = !speed && !me.air && now - looked > 500 && !(punts?.mine && Math.abs(punts.mine.speed) > .1); if (small && now - shedAt > 2000) { shedAt = now; world.shed?.(me.x, me.z, seeing * 1.5 + 200); } /* 手机显存小：只搭看得见的一圈再多一点，走远了的拆掉，回来再搭 */
      raise(world.raise!(me.x, me.z, { ms: calm ? 9 : 2, way: speed ? Math.atan2(going.x, going.z) : null, within: small ? seeing + 120 : undefined })); if (had && !world.rest?.()) performance.mark('进城:全城搭好'); }
    places.think(speed || punts?.mine ? 7 : 14); /* 找路：走着的时候少算一点，画面不卡 */ if (places.busy() || !call.hidden) dirty = true;
    if (!dirty && Math.abs(view.back2 - view.back) < .01) return;
    dirty = false; drewAt = now; punts?.draw(now, me.x, me.z);
    person.group.visible = mode === 'follow'; const feet = me.foot; if (mode !== 'fly') { me.y += (feet - me.y) * Math.min(1, dt * (me.air ? 34 : 14)); if (Math.abs(feet - me.y) > .01) dirty = true; else me.y = feet; } person.group.position.set(me.x, me.y, me.z); person.group.rotation.y = me.face; if (!still || speed || me.air) person.step(me.walked, Math.min(1.8, me.pace), me.air, me.wet > .01 ? { k: me.wet, go: me.go, beat: me.beat, low: me.low } : undefined, row ?? undefined);
    // 在水里只露出头和肩膀，眼睛和镜头都跟着低下来。
    const eye = EYE + (.42 + (still ? 0 : Math.sin(me.beat) * .035) - me.low * .4 - EYE) * me.wet - (row?.low ?? 0) * .92; const crown = 1.75 - .95 * me.wet - (row?.low ?? 0) * .95;
    const [sy, cy] = [Math.sin(view.yaw), Math.cos(view.yaw)]; const [sp, cp] = [Math.sin(view.pitch), Math.cos(view.pitch)];
    if (mode === 'fly') { camera.position.set(me.x, view.height, me.z); target.set(me.x + sy * cp * 10, view.height - sp * 10, me.z + cy * cp * 10); }
    else if (mode === 'eyes') { const bob = still || me.wet > .5 ? 0 : Math.abs(Math.sin(me.walked * 2.1)) * .03 * Math.min(1, me.pace); camera.position.set(me.x, me.y + eye + bob, me.z); target.set(me.x + sy * cp * 10, me.y + eye + bob - sp * 10, me.z + cy * cp * 10); }
    else {
      // 镜头在小人背后，碰到墙就往前收，不会穿到墙里。
      const top = me.y + crown; let reach = view.back; const probe = (tilt: number) => { behind.set(-sy * Math.cos(tilt), Math.sin(tilt), -cy * Math.cos(tilt)); reach = view.back;
      for (let r = .6; r <= view.back; r += .25) if (world!.blocks.hits(me.x + behind.x * r, top + behind.y * r, me.z + behind.z * r) || world!.plank(me.x + behind.x * r, top + behind.y * r, me.z + behind.z * r) || (me.afloat && life?.hull(me.x + behind.x * r, top + behind.y * r, me.z + behind.z * r))) { reach = Math.max(.9, r - .4); break; } return reach; };
      // 头顶挨着屋檐，镜头往上抬会钻进瓦里：放低一些，从檐下往前看。
      let tilt = view.pitch; if (probe(tilt) < 2.4) for (const low of [.35, .7, 1]) if (view.pitch - low > -.75 && probe(view.pitch - low) >= 2.4) { tilt = view.pitch - low; break; } view.tilt += (tilt - view.tilt) * Math.min(1, dt * (Math.abs(tilt - view.pitch) > .01 ? 14 : 8)); if (Math.abs(view.tilt - tilt) > .004) dirty = true; else view.tilt = tilt; probe(view.tilt);
      view.back2 = reach < view.back2 ? reach : view.back2 + (reach - view.back2) * Math.min(1, dt * 4); if (Math.abs(view.back2 - reach) > .01) dirty = true;
      const [hx, hz] = [me.x + behind.x * view.back2, me.z + behind.z * view.back2]; camera.position.set(hx, Math.max(world.ground(hx, hz, me.foot) + .35, top + behind.y * view.back2), hz); target.set(me.x + sy * 2, top + .1, me.z + cy * 2);
      person.group.visible = view.back2 > 1.2;
    }
    { // 屋里比外面亮一点；入夜以后换成灯火的暖色。
      const look = LOOKS[hour]; const inside = mode === 'fly' ? 0 : indoors; air.intensity = look.fill * (1 + inside * (look.lamps ? 1.9 : .85));
      air.color.setHex(look.air); air.groundColor.setHex(look.soil); if (look.lamps) { air.color.lerp(LAMP, inside); air.groundColor.lerp(LAMP, inside * .5); }
      if (skins) { scene.environmentIntensity = AIR.uAmple.value = AIRS[hour].env * (1 + inside * .5); air.intensity = look.lamps ? inside * (hour === 'night' ? .35 : .8) : 0; } if (skins) smallLamps(life?.group); if (baked) { AIR.uAmple.value = AIRS[hour].env * (1 + inside * 1.4) * (hour === 'night' ? 1.4 : 1); dimBulbs(life?.group, me.x, me.z, baked); }
    }
    camera.lookAt(target); if (gazeAt(camera)) life?.turned(me); sky.group.position.copy(camera.position); aloft.band.position.copy(camera.position);
    const goal = mode === 'fly' ? Math.max(farFly * (isSijing(city) ? 1.35 : 1), /* 四十景：后湖四周的岛都要清楚，雾放到园外的树林后头 */ view.height * 9) : me.foot > 2.5 ? Math.max(!isleOf(city.name) ? 0 : /* 颐和园的石台、桥面上也望得见对岸 */ Math.min(farHigh, far * (world?.open?.(me.x, me.z) ?? 1)), sightAt(me.foot, far, Math.min(farHigh, cityReach(city, step, me.x, me.z) + 260))) : Math.min(farHigh, far * (world?.open?.(me.x, me.z) ?? 1)); if (mode === 'fly' || Math.abs(goal - seeing) < 1) seeing = goal; else { seeing += (goal - seeing) * Math.min(1, Math.min(.4, real / 1000) * 1.7); /* 按真过去的时间放开：电脑忙、一帧很久时，也不会半天罩在雾里 */ dirty = true; } const sight = seeing; glow?.show(hour === 'night' && mode !== 'fly' && (sight > far + 60 || !climbsOf(city, step).length), Boolean(NIGHTS[walk.night[step]].market), sight > far + 60);
    { const near = mode === 'fly' ? .9 : .22 + .5 * clamp((sight - 460) / 500, 0, 1); if (Math.abs(camera.near - near) > .02) { camera.near = near; camera.updateProjectionMatrix(); } } // 看得远时近处的起点往前挪，远处叠着的地面才不闪
    fog.near = sight * .28; fog.far = sight; /* 站得越高空气越透，远处的城墙才认得出 */ const lift = mode === 'fly' ? 0 : clamp((sight - far) / 500, 0, 1); const tall = aloft.set(hour, skins ? lift : 0, AIR.uSun.value); AIR.uFog.value.set(airOf(city, hour).fog * Math.min(1, 460 / sight) * tall.fog * (mode === 'fly' && isGongwangfu(city) ? .45 : 1), sight); /* 王府小，飞起来要看清四面府墙，雾放薄 */ if (skins && (hour === 'dusk' || hour === 'dawn')) { sun.intensity = AIRS[hour].power * tall.sun; scene.environmentIntensity *= tall.sky; } // 早晚登高：日头斜照，金顶一面亮一面暗
     grass?.follow(me.x, me.z, mode !== 'fly'); world.cull(camera.position.x, camera.position.z, sight); if (world.grow) { camera.updateMatrixWorld(); if (world.grow(camera)) SUN_ASK.near = true; } world.trim?.(camera); /* 要在 grow 后头：刚换上的格子这一帧就得画 */
    // 影子只罩住身边一圈，走远了再重画。
    const shadeReach = mode === 'fly' ? clamp(view.height * 2.6, 90, 420) : small ? 60 : 85 + Math.round(lift * 4) * 45; const [px, pz] = mode === 'fly' ? [me.x + sy * shadeReach * .7, me.z + cy * shadeReach * .7] : [me.x + sy * shadeReach * .45, me.z + cy * shadeReach * .45];
    const fineReach = mode === 'fly' ? shadeReach * .45 : small ? 22 : 30; const [nx, nz] = mode === 'fly' ? [px, pz] : [me.x, me.z]; // 细的那张跟着人走
    const [sx, sh, sz] = sunFrom(city, hour); sun.target.position.set(px, 0, pz); sun.position.set(px + sx, sh, pz + sz); if (!weak) { sunMap.draw(renderer, scene, { tier: small ? 'small' : tier === 'fine' ? 'fine' : 'plain', split: Boolean(skins), from: [sx, sh, sz], far: [shadeReach, px, pz], near: [fineReach, nx, mode === 'fly' ? 0 : me.y, nz], hide: person.group, hurry: shadowAt.x > 1e8 }); if (sunMap.busy()) dirty = true; } shadowAt.x = 0;
    shade ??= makeShade(renderer, scene, sun, AIR.uFog, { most: 200, small: small || weak, real: !weak });
    shade.draw({ hero: mode === 'fly' || me.wet > .3 ? null : { x: me.x, y: me.y - (me.air ? Math.max(0, me.y - footing()) : 0), z: me.z, real: Boolean(skins && person.casters), air: me.air ? Math.max(0, me.y - footing()) : 0 }, me, people: life?.feet() ?? [], beasts, from: sunFrom(city, hour), night: hour === 'night', bulbs: life?.bulbs() ?? [], heroBody: skins ? person : null, crowd: skins ? life?.casters ?? null : null, height: world.height, inside: (x, z, y) => Boolean(world!.rooms.inside(x, z, y)) });
    if (mirror) { // 倒影：只在水边、机器跑得动时画
      const wanted = mirrored && mode !== 'fly' && nearWater(now); if (wanted) { world.cull(camera.position.x, camera.position.z, Math.min(sight, 80)); mirror.draw(camera, [grass!.mesh, person.group, shade.mesh]); world.cull(camera.position.x, camera.position.z, sight); } else if (mirror.on()) mirror.off();
    }
    if (river && world) river.update(camera, now, world, { near: mode !== 'fly' && nearWater(now), real: Boolean(mirror?.on()), hide: [grass!.mesh, person.group, ...(shade ? [shade.mesh] : []), ...(life?.group.children.filter(({ name }) => name === 'folk') ?? [])], cull: (reach) => world!.cull(camera.position.x, camera.position.z, Math.min(sight, reach)), boats: [...(punts?.crafts() ?? []), ...(life?.boats() ?? []).map(({ x, z, turn, size, path }) => ({ x, z, turn, long: size > 3 ? 15.5 : size * 5, wide: size > 3 ? 3.5 : size * 1.4, vx: path ? Math.cos(turn) * .9 : 0, vz: path ? -Math.sin(turn) * .9 : 0 }))] });
    water?.update(still ? 0 : Math.min(.1, real / 1000), { renderer, camera, sun, on: sound?.on, yaw: view.yaw, hour }); renderer.render(scene, camera); if (act) act.send(scene, 30); if (spin >= 0 && (spin += 1) > 6) { if (act) acted(); else spun(); return; } placeTags(wide, high); places.draw(camera, wide, high, barHigh, me, mode === 'fly'); placeCall(); placeHail();
    if (now - mapAt > 90) { mapAt = now; sheet.querySelector('[data-me]')?.setAttribute('transform', `translate(${Math.round(me.x * SHRINK)} ${Math.round(me.z * SHRINK)}) rotate(${Math.round(180 - (view.yaw * 180) / Math.PI)})`); const spot = calledAt(city, step, world, { ...me, yaw: view.yaw }, { list: places.ready(), asked: places.asked(), flying: mode === 'fly', era: eraOf(dressOf(step)) }); if (isYmy(city)) spot.name = ymyCalled(city, spot.name); if (spot.name !== spotNow || spot.kind !== kind.textContent) { spotNow = spot.name; dirty = true; title.textContent = spot.name; kind.textContent = spot.kind; words.textContent = spot.text; const door = entries?.[spot.name]; into.hidden = !door; into.textContent = door?.text ?? ''; } } else dirty = true;
    cost += (Math.max(performance.now() - now, real < 1000 ? real - 20 : 0) - cost) * .2;
    // 画得慢就自动降一点清晰度和远景，保证走得顺。
    if ((speed || steady) && real < 400) { frames += 1; if (frames > 0) spent += Math.min(real, 70); /* 偶尔顿一下不算慢 */ if (frames >= 50) { const pace = spent / frames; slowRuns = pace > (mirror?.on() ? 24 : 30) ? slowRuns + 1 : 0; fastRuns = pace < 18 ? fastRuns + 1 : 0; if (fastRuns >= 8 && ratio < crisp && !regained) { regained = true; fastRuns = 0; ratio = crisp; renderer.setPixelRatio(ratio); fit(); /* 刚才慢是别的程序占着，缓过来了就把清晰度还回去；只还一次，免得来回变 */ } if (slowRuns >= (sinceSlow ? 1 : 2) && sinceSlow < 5) { /* 头一回要连着两轮都慢才降，免得别的程序忙一下就糊了；降过还慢，就是真画不动，一轮一降 */ slowRuns = 0; sinceSlow += 1; if (mirror?.on()) mirrored = false; else if (ratio > (skins ? .8 : 1)) { ratio = Math.max(ratio > 1 ? 1 : .8, ratio * .72); /* 新料子费在一个个像素上，看远看近差不多费，所以先降清晰度 */ renderer.setPixelRatio(ratio); fit(); } else if (mode === 'fly') farFly = Math.max(420, farFly * .75); else if (seeing > far * 1.3) farHigh = Math.max(small || weak ? 620 : 1120, farHigh * .8) /* 宽屏最多缩一档：再缩省不了一两毫秒，登景山却看不见祈年殿和永定门 */; else far = Math.max(isSijing(city) ? 330 : 150, far * .7); /* 后湖两百多米宽，再缩对岸就没了 */ } frames = 0; spent = 0; } }
  };

  /** 三四十米内看得见水没有，隔一会儿看一次。 */
  let mirrored = !/intel|adreno|mali|powervr/i.test(String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER))); /* 主板自带的显卡画不动两遍，水面只映天 */ let [wetAt, wetNear] = [0, false]; const nearWater = (now: number) => { if (now - wetAt > 300 && world) { wetAt = now; wetNear = Boolean(water?.near(camera.position)); for (const r of [0, 5, 10, 16, 23, 31]) for (const a of [0, .35, -.35, .8, -.8]) if (!wetNear && (r || !a) && world.wet(camera.position.x + Math.sin(view.yaw + a) * r, camera.position.z + Math.cos(view.yaw + a) * r)) wetNear = true; } return wetNear; };
  /** 界面撤走，回到页面。 */
  let left = false; const vanish = () => { if (left) return; left = true; document.documentElement.classList.remove('is-walking'); dialog.remove(); onClose(stepsBefore(whole, part) + step); };
  const close = () => {
    if (closed) return; closed = true; act?.stop(); act = null; cancelAnimationFrame(raf); window.clearInterval(pulse); watch.disconnect(); window.removeEventListener('blur', release);
    forget(); sound?.dispose(); places.dispose(); album.close();
    // 显卡里的先不动，过一阵整块丢（dropLater）；手机的驱动不在后台编，内存又紧，编完马上丢。
    settled = -Infinity; tidying = (async () => {
      await nap(80); const drop = small ? null : dropLater(renderer, quiet); if (!drop) { await compiled(renderer); renderer.forceContextLoss(); await nap(30); } drop?.(); notice(scene); letGo(); glow?.dispose(); aloft.dispose(); punts?.dispose(); life?.dispose(); wake.dispose(); await nap(0); world?.dispose(); disposeStock(); await nap(0); undress(); person.dispose(); grass?.dispose(); mirror?.dispose(); shade?.dispose(); river?.dispose(); water?.dispose(); sky.dispose(); if (skins) restSkins(skins); restPlants(); useLight(null); restPeople(); renderer.dispose();
    })().catch((error) => { console.error(error); });
  };
  /** 点「离开」：先盖上「正在离开」，在它底下收拾，收拾完回到页面；最多盖两秒半，剩下的回到页面以后接着收。 */
  const goodbye = async () => {
    if (closed) return; const from = performance.now(); if (!trip.hidden) { trip.hidden = true; speech.after(wait); dialog.classList.remove('is-moving'); }
    veil(bye); leave.disabled = true; close(); await Promise.race([tidying, nap(2500)]); await nap(Math.max(0, LEAST - (performance.now() - from))); vanish();
  };
  leave.addEventListener('click', () => { void goodbye(); }); dialog.addEventListener('cancel', (event) => { event.preventDefault(); void goodbye(); }); into.addEventListener('click', () => { const door = entries?.[spotNow]; if (door) { close(); vanish(); door.open(); } }); /* 浏览器自己把窗关了（连按两下退出键）：盖不住了，直接走 */ dialog.addEventListener('close', () => { close(); vanish(); });
  label(); setMode('follow'); setStep(step); dialog.focus(); raf = requestAnimationFrame(frame);
  // 检查用：读出和改动位置。
  return { state: () => ({ x: me.x, z: me.z, mode, step, city: city.name, ready: Boolean(world) && wait.hidden, name: spotNow, yaw: view.yaw, y: me.foot, air: me.air, afloat: me.afloat, boat: punts?.mine ? { x: punts.mine.x, z: punts.mine.z, turn: punts.mine.turn, speed: punts.mine.speed } : null, room: world?.rooms.inside(me.x, me.z, me.foot) ?? null }), get places() { return places; }, cross, talk, ferry, punts: () => punts, shoot, near: () => near, goTo, /** 直接站到某处，不找空地。 */ put: (x: number, z: number, y = 0) => { me.x = x; me.z = z; me.foot = me.y = y; me.air = false; me.hops = me.want = 0; me.slip = null; dirty = true; shadowAt.x = 1e9; }, jump, look: (yaw: number, pitch: number) => { view.yaw = yaw; view.pitch = pitch; dirty = true; }, world: () => world, setHour, people: () => life?.crowd() ?? 0, folks: () => life?.folks() ?? [], guts: () => ({ renderer, scene, camera, sun, folk: life?.group, grass, mirror, river, shade, pace: SUN_PACE, /** 检查倒影用：不管显卡快慢都开。 */ reflect: (on: boolean) => { mirrored = on; dirty = true; } }), /** 量速度用。 */ stageOf: () => ({ scene, camera }), info: () => ({ ...renderer.info.render, ratio, far, rich: Boolean(skins), tier: skins?.scan?.tier ?? null, mirror: Boolean(mirror?.on()) }), close: () => dialog.close() };
}
