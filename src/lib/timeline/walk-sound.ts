/** 街景的声音：全部由浏览器现场合成，不下载音频。默认不响，点了「声音」才开。
 *  脚步、市声、水声、白天的鸟、夜里的虫和更声，都是示意。 */
export type Ears = { crowd: number; water: number; night: boolean; hush: boolean };

export function makeSound() {
  const audio = new AudioContext(); const master = audio.createGain(); master.gain.value = 0; master.connect(audio.destination); const rate = audio.sampleRate;
  const noise = audio.createBuffer(1, rate * 3, rate); { const data = noise.getChannelData(0); for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1; }
  const gain = (value: number, to: AudioNode = master) => { const one = audio.createGain(); one.gain.value = value; one.connect(to); return one; };
  const filter = (type: BiquadFilterType, frequency: number, q: number, to: AudioNode) => { const one = audio.createBiquadFilter(); one.type = type; one.frequency.value = frequency; one.Q.value = q; one.connect(to); return one; };
  const hiss = (to: AudioNode, at = 0, long?: number) => { const one = audio.createBufferSource(); one.buffer = noise; one.loop = long === undefined; one.connect(to); one.start(at, Math.random() * 2, long); return one; };
  const sway = (target: AudioParam, speed: number, depth: number) => { const wave = audio.createOscillator(); wave.frequency.value = speed; const by = audio.createGain(); by.gain.value = depth; by.connect(target); wave.connect(by); wave.start(); };
  // 市声：先混出一段十来个人含糊说话的声音，循环放。
  const babble = audio.createBuffer(2, rate * 8, rate);
  for (let side = 0; side < 2; side += 1) { const data = babble.getChannelData(side);
    for (let voice = 0; voice < 9; voice += 1) { let i = Math.floor(Math.random() * rate); const pitch = 105 + Math.random() * 130; const loud = .25 + Math.random() * .75; let phase = 0;
      while (i < data.length - rate * .4) { const long = Math.floor(rate * (.09 + Math.random() * .16)); const tone = pitch * (.86 + Math.random() * .34); const [f1, f2] = [320 + Math.random() * 480, 900 + Math.random() * 1100]; for (let k = 0; k < long; k += 1) { phase += tone / rate; const beat = phase % 1; const ring = Math.exp(-beat / tone * 90) * (Math.sin((beat / tone) * f1 * Math.PI * 2) + .5 * Math.sin((beat / tone) * f2 * Math.PI * 2)); data[i + k] += ring * Math.sin((k / long) * Math.PI) ** 1.4 * loud * .09; } i += long + Math.floor(rate * (Math.random() < .2 ? .35 + Math.random() * .9 : .02 + Math.random() * .06)); } } }
  const street = gain(0); { const one = audio.createBufferSource(); one.buffer = babble; one.loop = true; one.connect(filter('lowpass', 1500, .4, street)); one.start(); }
  const stream = gain(0); { const wash = gain(.5, stream); hiss(filter('bandpass', 620, .7, wash)); hiss(filter('bandpass', 1900, 1.6, gain(.22, stream))); sway(wash.gain, .23, .16); }
  const wind = gain(.035); { const breath = filter('lowpass', 340, .6, wind); hiss(breath); sway(breath.frequency, .07, 150); }
  const insects = gain(0); { const chirp = gain(0, insects); const tone = audio.createOscillator(); tone.frequency.value = 4300; tone.connect(chirp); tone.start(); sway(chirp.gain, 19, .5); }
  const tap = (loud: number, long: number, at = audio.currentTime) => { const shell = gain(0); shell.gain.setValueAtTime(loud, at); shell.gain.exponentialRampToValueAtTime(.0001, at + long); return { shell, at }; };
  const step = () => { const { shell, at } = tap(.16 + Math.random() * .05, .11); hiss(filter('lowpass', 520 + Math.random() * 260, .8, shell), at, .12); };
  const plash = (loud: number, long: number) => { const { shell, at } = tap(loud, long); const wash = filter('bandpass', 900, .6, shell); wash.frequency.setValueAtTime(1500, at); wash.frequency.exponentialRampToValueAtTime(420, at + long); hiss(wash, at, long); };
  const drum = (at: number, loud = .8) => { const { shell } = tap(loud, .9, at); const tone = audio.createOscillator(); tone.frequency.setValueAtTime(118, at); tone.frequency.exponentialRampToValueAtTime(52, at + .25); tone.connect(shell); tone.start(at); tone.stop(at + 1); };
  const clack = (at: number) => { const { shell } = tap(.13, .12, at); const tone = audio.createOscillator(); tone.type = 'triangle'; tone.frequency.value = 780; tone.connect(filter('bandpass', 800, 5, shell)); tone.start(at); tone.stop(at + .2); };
  const bird = () => { const at = audio.currentTime; const base = 2300 + Math.random() * 1500; const n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i += 1) { const t = at + i * .13; const { shell } = tap(.022, .1, t); const tone = audio.createOscillator(); tone.frequency.setValueAtTime(base, t); tone.frequency.exponentialRampToValueAtTime(base * (1.15 + Math.random() * .3), t + .08); tone.connect(shell); tone.start(t); tone.stop(t + .12); } };
  let on = false; let walked = 0; let [nextBird, nextWatch] = [2, 8]; let wasNight = false;
  return {
    get on() { return on; },
    toggle: (value: boolean) => { on = value; if (value) void audio.resume(); master.gain.setTargetAtTime(value ? .75 : 0, audio.currentTime, .15); if (!value) setTimeout(() => { if (!on && audio.state === 'running') void audio.suspend(); }, 700); },
    /** 每隔几帧报一次周围有什么。 */
    hear: (ears: Ears) => { if (!on) return; const now = audio.currentTime;
      street.gain.setTargetAtTime(Math.min(.8, ears.crowd * .065), now, .6); stream.gain.setTargetAtTime(ears.water * .3, now, .5); insects.gain.setTargetAtTime(ears.night ? .011 : 0, now, 1);
      if (ears.night && !wasNight && ears.hush) for (let i = 0; i < 6; i += 1) drum(now + .3 + i * .62); // 入夜先敲街鼓
      wasNight = ears.night;
      if (!ears.night && now > nextBird) { bird(); nextBird = now + 3 + Math.random() * 9; }
      if (ears.night && now > nextWatch) { clack(now); clack(now + .28); clack(now + .56); nextWatch = now + 14 + Math.random() * 10; } },
    /** 落地一声，推门一声。 */
    thud: () => { if (!on) return; const { shell, at } = tap(.34, .16); hiss(filter('lowpass', 300, .8, shell), at, .18); },
    creak: () => { if (!on) return; const at = audio.currentTime; const { shell } = tap(.07, .55, at); const tone = audio.createOscillator(); tone.type = 'sawtooth'; tone.frequency.setValueAtTime(92, at); tone.frequency.linearRampToValueAtTime(148, at + .3); tone.frequency.linearRampToValueAtTime(110, at + .5); tone.connect(filter('bandpass', 720, 6, shell)); tone.start(at); tone.stop(at + .6); },
    walk: (total: number, afloat = false) => { if (!on) return; if (total < walked) walked = total; if (total - walked > (afloat ? 2.1 : 1.5)) { walked = total; if (afloat) plash(.09, .4); else step(); } },
    /** 下水的一声。 */
    splash: () => { if (on) plash(.3, .75); },
    dispose: () => { on = false; void audio.close(); },
  };
}
