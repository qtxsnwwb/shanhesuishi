/** 要等一下的时候盖在画面上的那一层：十二时辰的圆环在转，下面写正在做什么；算得出做了多少的，再加一条进度。
 *  圆环是整块转的，由显卡合成，搭城把程序占住一两秒时它也不停。 */
const HOURS12 = '子丑寅卯辰巳午未申酉戌亥';
/** 最少盖这么久：一闪就没了的，看着像画面坏了。 */
export const LEAST = 450;

export function makeWait() {
  const make = (tag: string, className = '', text = '') => { const one = document.createElement(tag); if (className) one.className = className; if (text) one.textContent = text; return one; };
  const box = make('div', 'cw-wait'); box.hidden = true;
  const ring = make('div', 'cw-ring'); ring.setAttribute('aria-hidden', 'true'); const dial = make('div', 'cw-dial'); [...HOURS12].forEach((word, i) => { const one = make('b', '', word); one.style.transform = `rotate(${i * 30}deg)`; dial.append(one); }); ring.append(dial, make('i'));
  const words = make('p'); words.setAttribute('role', 'status'); const track = make('div', 'cw-track'); track.setAttribute('aria-hidden', 'true'); const fill = make('i'); const much = make('small', '', '0%'); track.append(fill, much);
  /* 下载卡住了：说一声，给个按钮再下一遍 */ const stuck = make('div', 'cw-stuck'); stuck.hidden = true; const retry = make('button', '', '重新下载') as HTMLButtonElement; retry.type = 'button'; const why = make('span', '', '网络很慢或者断了，有些文件还没下载下来'); why.setAttribute('role', 'status'); stuck.append(why, retry); box.append(ring, words, track, stuck);
  /** done 是做了几成；不给就只写字，不画进度。 */
  const say = (text: string, done?: number) => {
    const said = `${text}…`; if (words.textContent !== said) words.textContent = said; track.style.visibility = done === undefined ? 'hidden' : ''; /* 不画进度也占着地方，圆环不会上下跳 */ if (done === undefined) return;
    const part = Math.max(0, Math.min(1, done)); fill.style.transform = `scaleX(${part})`; const count = `${Math.round(part * 100)}%`; if (much.textContent !== count) much.textContent = count;
  };
  return { box, say, stuck: (on: boolean) => { if (stuck.hidden === on) stuck.hidden = !on; }, retry, /** light 是薄薄一层，看得见底下（换天色、换人物）；不然整个遮住。 */ on: (text: string, light = false) => { box.classList.toggle('is-light', light); say(text); box.hidden = false; }, off: () => { box.hidden = true; stuck.hidden = true; } };
}

/** 街景的程序还没下载好时，先在页面上盖同样的一层，接着进城的那一层，中间不露出页面。能退回来。 */
export function makeGate(text: string, back: () => void) {
  const gate = document.createElement('dialog'); gate.className = 'cw cw-gate'; gate.setAttribute('aria-label', text); const wait = makeWait(); const bar = document.createElement('div'); bar.className = 'cw-bar'; const leave = document.createElement('button'); leave.type = 'button'; leave.className = 'cw-leave'; leave.innerHTML = '<i class="cw-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M14.5 5l-7 7 7 7"/></svg></i>离开'; leave.setAttribute('aria-label', '不进去了，回到页面');
  const quit = () => { gate.remove(); back(); }; leave.addEventListener('click', quit); gate.addEventListener('cancel', (event) => { event.preventDefault(); quit(); });
  bar.append(leave); gate.append(wait.box, bar); document.body.append(gate); wait.on(text); gate.showModal();
  return { shut: () => gate.remove() };
}
