/** 史实的规矩：人说的事、立的东西、门的名字，都要和那一步的年代对得上。年份的出处写在每一条后面。 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { stepSpan } from '../../src/lib/timeline/capital-model';
import { CITIES } from '../../src/lib/timeline/cities';
import { eraOf, type Era } from '../../src/lib/timeline/walk-parts';
import { instead, sitsLow, usesFlames } from '../../src/lib/timeline/walk-props';
import { steles } from '../../src/lib/timeline/walk-suburb';
import { TALKS } from '../../src/lib/timeline/walk-talk';

const cityOf = (name: string) => CITIES.find((city) => city.name === name)!;
const spanOf = (name: string, step: number) => stepSpan(cityOf(name).steps[step].time);

/** 话里提到的事：发生在哪年以后（since），哪年以前才说得通（until）。 */
const SAID: Array<{ city: string; word: RegExp; since?: number; until?: number }> = [
  { city: '汉长安', word: /青门|门候|十二座/, since: -194 }, // 《汉书·惠帝纪》元年「城长安」
  { city: '汉长安', word: /西市/, since: -189 }, // 《汉书·惠帝纪》六年「起长安西市」
  { city: '汉长安', word: /太上皇/, until: -197 }, // 《汉书·高帝纪下》十年「太上皇崩」
  { city: '汉长安', word: /高祖/, since: -195 }, // 《史记·高祖本纪》：死后才上的尊号
  { city: '汉长安', word: /九个市/, since: -120 }, // 《三辅黄图》卷二，九市齐全没写年份，按武帝以后算
  { city: '汉长安', word: /赵过/, since: -89 }, { city: '汉长安', word: /司马迁/, since: -98 }, // 《汉书·食货志上》《司马迁传》
  { city: '汉魏洛阳', word: /董宣/, since: 25 }, { city: '汉魏洛阳', word: /曹操当洛阳北部尉/, since: 174 }, // 《三国志·武帝纪》注
  { city: '汉魏洛阳', word: /蔡邕/, since: 175 }, { city: '汉魏洛阳', word: /铜驼街/, since: 220 },
  { city: '汉魏洛阳', word: /永宁寺/, since: 516 }, { city: '汉魏洛阳', word: /达摩/, since: 516 }, // 《洛阳伽蓝记》卷一「熙平元年」
  { city: '邺城', word: /砖/, since: 331 }, { city: '邺城', word: /阁道/, since: 331 }, { city: '邺城', word: /九十多岁/, since: 230 }, // 《邺中记》《三国志·华佗传》
  { city: '建康', word: /元帝问他太阳/, since: 325 }, // 《世说新语·夙惠》说的是明帝，325 年去世
  { city: '隋唐洛阳', word: /天枢立在/, since: 695 }, { city: '隋唐洛阳', word: /凑钱铸天枢/, since: 694 }, // 《资治通鉴》卷二百五
  { city: '隋唐洛阳', word: /李昭德/, since: 692 }, { city: '隋唐洛阳', word: /太学荒废/, since: 688 }, { city: '隋唐洛阳', word: /西市/, since: 692 }, // 《唐会要》卷三十五、八十六
  { city: '汴京', word: /遭天火/, since: 1044 }, // 《续资治通鉴长编》卷一百五十
  { city: '临安', word: /吴皇后/, since: 1143 }, { city: '临安', word: /吴娘子/, until: 1143 }, { city: '临安', word: /和王/, since: 1166 }, // 《宋史》卷三十、三百六十七
  { city: '北京', word: /嘉靖/, since: 1522 }, { city: '北京', word: /万历|天启|崇祯/, since: 1573 }, { city: '北京', word: /俺答/, since: 1550 },
];
/** 门名用了多少年。同一处的门换过名字的才写。 */
const GATES: Record<string, Record<string, [number, number]>> = {
  隋唐长安: { 广阳门: [582, 601], 昭阳门: [601, 618], 顺天门: [618, 705], 承天门: [705, 904] }, // 《唐六典》卷七、《唐会要》卷三十
  隋唐洛阳: { 则天门: [605, 705], 应天门: [705, 1127] }, // 《唐会要》卷三十
  汴京: { 宣德门: [960, 1127], 拱宸门: [960, 1127], 承天门: [1127, 1234] }, // 《金史·地理志中》
  北京: { 丽正门: [1267, 1436], 文明门: [1267, 1436], 顺承门: [1267, 1436], 齐化门: [1267, 1436], 平则门: [1267, 1436], 正阳门: [1436, 1911], 崇文门: [1436, 1911], 宣武门: [1436, 1911], 朝阳门: [1436, 1911], 阜成门: [1436, 1911] }, // 《明史·地理志一》
};
/** 有准确年份的东西：最早哪年才有。 */
const BUILT: Array<[city: string, name: string, since: number]> = [
  ['汉魏洛阳', '熹平石经', 175], ['汉魏洛阳', '台上的浑仪', 117], ['汉魏洛阳', '三字石经', 240], ['汉魏洛阳', '灵台上的砖塔', 520], ['汉魏洛阳', '永宁寺塔', 516],
  ['汉长安', '建章宫', -104], ['汉长安', '明光宫', -101], ['隋唐洛阳', '天枢', 695], ['隋唐洛阳', '明堂', 688],
];

describe('史实和年代对得上', () => {
  it.each(SAID.map((row) => [`${row.city} ${row.word.source}`, row] as const))('%s：不早说，也不晚说', (_name, { city, word, since = -9999, until = 9999 }) => {
    TALKS.filter((talk) => talk.city === city).forEach((talk) => talk.says.filter(({ text }) => word.test(text)).forEach(({ text }) => {
      for (let step = talk.steps[0]; step <= talk.steps[1]; step += 1) { const [from, to] = spanOf(city, step); expect(to, `第 ${step} 步说早了：${text}`).toBeGreaterThanOrEqual(since); expect(from, `第 ${step} 步说晚了：${text}`).toBeLessThanOrEqual(until); }
    }));
  });
  it('门名跟着年代换；同一步里没有重名的门', () => {
    Object.entries(GATES).forEach(([name, table]) => { const city = cityOf(name); const all = [...city.gates, ...(city.walk?.gates ?? [])];
      city.steps.forEach((_, step) => { const [from, to] = spanOf(name, step); const live = all.filter((gate) => step >= gate.from && step <= (gate.to ?? 99));
        expect(new Set(live.map((gate) => gate.name)).size, `${name}第 ${step} 步`).toBe(live.length);
        live.filter((gate) => table[gate.name] && !(name === '北京' && gate.name === '承天门')).forEach((gate) => { const [a, b] = table[gate.name]; expect(from < b && to > a, `${name}第 ${step} 步的${gate.name}`).toBe(true); }); });
      Object.keys(table).filter((gate) => gate !== '昭阳门').forEach((gate) => expect(all.some((one) => one.name === gate), `${name}没有${gate}`).toBe(true));
    });
  });
  it('话里的门名也是当时的叫法', () => {
    TALKS.forEach((talk) => { const table = GATES[talk.city]; if (!table) return; talk.says.forEach(({ text }) => Object.entries(table).filter(([gate]) => text.includes(gate)).forEach(([gate, [a, b]]) => { for (let step = talk.steps[0]; step <= talk.steps[1]; step += 1) { const [from, to] = spanOf(talk.city, step); expect(from < b && to > a, `${talk.city}第 ${step} 步说「${gate}」：${text}`).toBe(true); } })); });
  });
  it.each(BUILT)('%s的%s，造好以前不出现', (name, what, since) => {
    const city = cityOf(name); const list = [...city.zones, ...(city.walk?.marks ?? [])].filter((one) => one.name === what); expect(list.length).toBeGreaterThan(0);
    list.forEach((one) => expect(spanOf(name, one.from)[1], `第 ${one.from} 步`).toBeGreaterThanOrEqual(since));
  });
  it('西汉和禁碑的年代，坟前不立碑', () => {
    expect(cityOf('汉长安').steps.some((_, step) => steles('汉长安', step))).toBe(false);
    expect([0, 1, 2, 3, 4].map((step) => steles('汉魏洛阳', step))).toEqual([false, false, false, false, true]); expect([0, 1, 2].map((step) => steles('邺城', step))).toEqual([false, false, true]); expect(steles('隋唐洛阳', 0)).toBe(true);
  });
  it('摆设跟着时代换：汉代成捆的简册、直凭几、火把，晋唐只有卷轴，宋以后才有书函、高桌、灯笼', () => {
    expect(instead('han')).toEqual({ 'rack-books': 'rack-slips', armrest: 'armrest-han' }); (['jin', 'tang'] as Era[]).forEach((era) => expect(instead(era)).toEqual({ 'rack-books': 'rack-scrolls' })); (['song', 'ming'] as Era[]).forEach((era) => expect(instead(era)).toEqual({}));
    expect((['han', 'jin', 'tang', 'song', 'ming'] as Era[]).map(usesFlames)).toEqual([true, true, false, false, false]); expect((['han', 'jin', 'tang', 'song', 'ming'] as Era[]).map(sitsLow)).toEqual([true, true, true, false, false]);
    const eras = (name: string) => [cityOf(name).walk!.dress!].flat().map(eraOf); expect(eras('汉长安').slice(0, 5)).toEqual(Array(5).fill('han')); expect(eras('汉魏洛阳')).not.toContain('tang');
    const raw = gunzipSync(readFileSync('public/walk/props/early.bin')); const names = Object.keys(JSON.parse(raw.subarray(4, 4 + raw.readUInt32LE(0)).toString('utf8')).parts).map((full) => full.split('|')[0]);
    ['shed-low', 'rack-slips', 'rack-scrolls', 'armrest-han', 'torch', 'lamp-hang', 'carry-pole'].forEach((name) => { expect(names).toContain(name); expect(names).toContain(`${name}~far`); });
  });
});
