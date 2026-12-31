import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAPITALS, CAPITAL_CITIES, CITIES, OLD_PATHS, capitalCover, capitalsForDynasty, checkCity, gardensOf, cityIndex, isSummer, locate, movedHash, stepCount, stepPath, stepSpan, walkPath, gridCells, ringArea, smoothRing, walkCover } from '../../src/lib/timeline/cities';
import { GONGWANGFU } from '../../src/lib/timeline/walk-gongwangfu';
import { siteEvents } from '../../src/lib/timeline/site-data';

describe('都城布局数据', () => {
  const titles = new Set(siteEvents().payloads.map((record) => record.title));
  const places = new Set(Object.keys(JSON.parse(readFileSync(resolve('public', 'data', 'places.json'), 'utf8'))));
  CITIES.forEach((city) => {
    it(`${city.name}：起止步、画面、史事、地点都对得上`, () => {
      expect(checkCity(city, titles, places)).toEqual([]);
      expect(JSON.stringify(city)).not.toMatch(/TODO|待查/);
    });
  });
  it('每座城都有封面图', () => { CITIES.forEach((city) => expect(existsSync(resolve(`public${walkCover(city)}`)), city.name).toBe(true)); });
  it('季节：北京 1790、1898 年和恭王府、圆明园三园、颐和园是夏天，别的都是春天', () => {
    const summer = CITIES.flatMap((city) => Array.from({ length: city.steps.length }, (_, step) => (isSummer(city, step) ? `${city.name}${step}` : '')).filter(Boolean));
    expect(summer.filter((one) => !/^(圆明园|长春园|绮春园|颐和园)/.test(one))).toEqual(['北京4', '北京5']); expect(isSummer(GONGWANGFU, 0)).toBe(true);
    const garden = CITIES.find((city) => city.name === '圆明园'); if (garden) expect(isSummer(garden, 0)).toBe(true);
  });
  it('顺序不重复', () => { expect(new Set(CITIES.map((city) => city.order)).size).toBe(CITIES.length); });
  it('隋唐长安：按尺寸算出的面积约 84 平方公里，坊数在 108 上下', () => {
    const city = CITIES.find((item) => item.name === '隋唐长安')!;
    expect(ringArea(city.compare.outline) / 1e6).toBeCloseTo(84.1, 0);
    expect(gridCells(city.grids[0]).length).toBeGreaterThan(105);
  });
  it('圆滑的边经过原来的顶点', () => {
    const ring = smoothRing([[0, 0], [100, 0], [100, 100], [0, 100]], 4);
    expect(ring).toHaveLength(16);
    expect(ring[4]).toEqual([100, 0]);
  });
});

describe('七座都城', () => {
  const find = (name: string) => CAPITALS.find((capital) => capital.name === name)!;
  it('九处城址接成七座，顺序和步数对得上', () => {
    expect(CAPITALS.map(({ name }) => name)).toEqual(['长安', '洛阳', '邺城', '建康', '汴京', '临安', '北京']);
    expect(CAPITALS.flatMap(({ parts }) => parts.map(({ city }) => city.name)).sort()).toEqual(CAPITAL_CITIES.map(({ name }) => name).sort());
    expect([stepCount(find('长安')), stepCount(find('洛阳'))]).toEqual([10, 12]);
    CAPITALS.forEach((capital) => {
      const starts = Array.from({ length: stepCount(capital) }, (_, at) => { const { part, step } = locate(capital, at); return stepSpan(capital.parts[part].city.steps[step].time)[0]; });
      expect(starts, capital.name).toEqual([...starts].sort((a, b) => a - b));
      expect(existsSync(resolve(`public${capitalCover(capital)}`)), capital.name).toBe(true);
    });
    expect([walkPath(find('长安')), walkPath(find('洛阳'))]).toEqual(['/c/长安/#walk-9', '/c/洛阳/#walk-9']);
  });
  it('圆明园、颐和园归在北京名下，不算都城', () => {
    expect(gardensOf('北京').map(({ name, within }) => [name, within])).toEqual([['圆明园', '北京'], ['颐和园', '北京']]); expect(gardensOf('汴京')).toEqual([]);
    expect(CAPITALS.some(({ within }) => within)).toBe(false);
  });
  it('整条时间轴上的第几步，落在哪处城址；超出两头取头尾', () => {
    expect([-3, 0, 5, 6, 9, 99].map((at) => locate(find('长安'), at))).toEqual([{ part: 0, step: 0 }, { part: 0, step: 0 }, { part: 0, step: 5 }, { part: 1, step: 0 }, { part: 1, step: 3 }, { part: 1, step: 3 }]);
  });
  it('旧网址的步数和位置换成新的', () => {
    expect(OLD_PATHS.map(({ name, to, before }) => [name, to, before])).toEqual([['汉长安', '/c/长安/', 0], ['汉魏洛阳', '/c/洛阳/', 0], ['隋唐长安', '/c/长安/', 6], ['隋唐洛阳', '/c/洛阳/', 6]]);
    expect(movedHash('#2', 6, 4)).toBe('#8'); expect(movedHash('', 6, 4)).toBe('#7'); expect(movedHash('#walk-2', 6, 4)).toBe('#walk-8'); expect(movedHash('#9', 6, 4)).toBe('#10');
    expect(movedHash('#walk-3@315.0,-20.5,0.0,180,9,dusk', 6, 6)).toBe('#walk-9@315.0,-20.5,0.0,180,9,dusk'); expect(movedHash('#walk-5', 0, 6)).toBe('#walk-5'); expect(movedHash('#abc', 6, 4)).toBe('#7');
  });
  it('搬家的方向、距离和图上的坐标一致', () => {
    const gap = (name: string) => { const { move } = find(name); const { from, to, box, cities } = move!.map; cities.forEach(({ ring }) => ring.forEach(([x, y]) => { expect(x > box[0] && x < box[0] + box[2] && y > box[1] && y < box[1] + box[3], name).toBe(true); })); return { dx: to[0] - from[0], dy: to[1] - from[1], far: move!.far, long: Math.hypot(to[0] - from[0], to[1] - from[1]) / 1000 }; };
    const [changan, luoyang] = [gap('长安'), gap('洛阳')];
    [changan, luoyang].forEach(({ far, long }) => expect(Math.abs(far - long)).toBeLessThan(.5));
    expect(changan.dx > 0 && changan.dy > 0).toBe(true); expect(luoyang.dx < 0 && Math.abs(luoyang.dx) > 2 * Math.abs(luoyang.dy)).toBe(true);
  });
  it('朝代、检索指到那时候的城', () => {
    const at = (name: string, start: number, end: number) => capitalsForDynasty(name, start, end).map(({ city, step }) => stepPath(city, step));
    expect(at('唐', 618, 907)).toEqual(['/c/长安/#8', '/c/洛阳/#8', '/c/汴京/#1']); expect(at('西汉', -202, 8)).toEqual(['/c/长安/#1']); expect(at('北宋', 960, 1127)).toContain('/c/洛阳/#11'); expect(at('南梁', 502, 557)).toContain('/c/洛阳/#5');
    const index = cityIndex(); expect(index.find(({ name }) => name === '长安 · 隋唐城')!.words['大明宫'][0]).toBe(8); expect(index.find(({ name }) => name === '长安 · 汉城')!.words['未央宫'][0]).toBe(1);
  });
});
