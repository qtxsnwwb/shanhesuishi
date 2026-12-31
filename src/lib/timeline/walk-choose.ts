/** 选人物：六个人排成一排，点一个就换上，下次进城还是他。
 *  头一回进城时自己打开，正好用掉搭城的那几秒；以后从右上角的「人物」打开。 */
import { heroOf, HEROES, type HeroId } from './walk-people';

const KEY = 'shsh-hero';
export const savedHero = (): HeroId | null => { try { const id = localStorage.getItem(KEY); return HEROES.some((one) => one.id === id) ? (id as HeroId) : null; } catch { return null; } };
const keep = (id: HeroId) => { try { localStorage.setItem(KEY, id); } catch { /* 存不了就只管这一次 */ } };

/** qing：这会儿是不是在清朝的城里。清朝男子剃发留辫、戴帽，说明和头像都换成那时候的样子。 */
export function makeChooser(choose: (id: HeroId) => void, closed: () => void, qing: () => boolean = () => false) {
  let now: HeroId = savedHero() ?? 'scholar';
  const box = document.createElement('section'); box.className = 'cw-cast'; box.hidden = true; box.setAttribute('role', 'group'); box.setAttribute('aria-label', '选人物');
  const base = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/heads/`;
  const title = document.createElement('h2'); title.textContent = '你想以谁的身份进城？'; const row = document.createElement('div'); row.className = 'cw-cast-row';
  const dress: Array<(late: boolean) => void> = [];
  const cards = HEROES.map((hero) => {
    const one = document.createElement('button'); one.type = 'button'; one.className = 'cw-hero'; const face = document.createElement('img'); face.alt = ''; face.width = 300; face.height = 400;
    const name = document.createElement('b'); name.textContent = hero.name; const note = document.createElement('span'); note.textContent = hero.note; dress.push((late) => { const src = `${base}${hero.id}${late && hero.qing ? '-qing' : ''}.webp`; if (face.getAttribute('src') !== src) face.src = src; note.textContent = (late && hero.qing) || hero.note; }); one.append(face, name, note);
    one.addEventListener('click', () => { const changed = now !== hero.id; now = hero.id; keep(now); mark(); show(false); if (changed) choose(now); closed(); }); row.append(one); return one;
  });
  const foot = document.createElement('p'); foot.textContent = '男子衣冠随朝代更换，三位女主角保留各自的服装。人物均为虚构。'; box.append(title, row, foot);
  const mark = () => cards.forEach((one, i) => one.setAttribute('aria-pressed', String(HEROES[i].id === now))); mark();
  const show = (on: boolean) => { if (on) dress.forEach((put) => put(qing())); box.hidden = !on; if (on) cards[HEROES.findIndex((one) => one.id === now)].focus({ preventScroll: true }); };
  return { box, show, get open() { return !box.hidden; }, get id() { return now; }, get name() { return heroOf(now).name; } };
}
