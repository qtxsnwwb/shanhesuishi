// 喷泉里能单独算的部分：水往哪儿落、阀门开合、十二处轮喷和正午齐喷、听得多响，还有摆出来的东西对不对得上。
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { beatOn, cascade, circle, flight, flowAt, GRAVITY, HEARD, jetRing, jetRow, joinPlans, launch, loudAt, makeFountains, waterTower, zodiacAt, zodiacShow, type Source } from '../../src/lib/timeline/walk-fountain';

describe('水往哪儿飞', () => {
  it('倒推出来的速度，正好落在要的地方，最高处也对', () => {
    for (const [rise, reach, drop] of [[.55, 4.4, .7], [0, 1.2, 2], [3, 6, 0]]) {
      const shot = launch({ rise, reach, drop }); const [x, y, z] = flight([1, 5, 2], Math.PI / 2, shot, shot.time);
      expect(x).toBeCloseTo(1 + reach, 6); expect(y).toBeCloseTo(5 - drop, 6); expect(z).toBeCloseTo(2, 6);
      expect(flight([0, 0, 0], 0, shot, shot.up / GRAVITY)[1]).toBeCloseTo(rise, 6);
    }
  });
  it('方向和街景的朝向一套：0 朝南，90 度朝东；不给落点就直上直下', () => {
    expect(flight([0, 0, 0], 0, launch({ rise: 1, reach: 2 }), .2)[2]).toBeGreaterThan(0);
    const up = launch({ rise: 6 }); expect(up.out).toBe(0); expect(up.time).toBeCloseTo((2 * up.up) / GRAVITY, 6);
  });
});

describe('开关', () => {
  it('循环：等一会儿，喷一阵，停一阵', () => { const beat = { on: 3, off: 2, wait: 1 }; expect([0, 1, 3.9, 4.1, 5.9, 6.1].map((t) => beatOn(beat, t))).toEqual([false, true, true, false, false, true]); });
  it('刚开的水冲得低，关了以后慢慢软下去，不会一下没了', () => {
    const tap = { since: 10, until: 20.7, before: 5 }; expect(flowAt(9, tap)).toBe(0); expect(flowAt(10, tap)).toBeCloseTo(.45); expect(flowAt(12, tap)).toBe(1); expect(flowAt(20.35, tap)).toBeGreaterThan(.3); expect(flowAt(20.35, tap)).toBeLessThan(.7); expect(flowAt(21, tap)).toBe(0);
    expect(flowAt(3, tap)).toBe(1); // 上一回喷的水还没落完
  });
});

describe('十二处按时辰喷', () => {
  it('一个时辰换一个，子时从夜里十一点起', () => { expect([23, 0, .99, 1, 9, 11, 13, 22.9].map((clock) => zodiacAt(clock).which)).toEqual([0, 0, 0, 1, 5, 6, 7, 11]); expect(zodiacAt(8).on.filter(Boolean)).toHaveLength(1); });
  it('正午十二处一起喷，过了一刻钟只剩马', () => { expect(zodiacAt(12).on.every(Boolean)).toBe(true); expect(zodiacAt(12.2).all).toBe(true); const after = zodiacAt(12.3); expect(after.all).toBe(false); expect(after.on.indexOf(true)).toBe(6); expect(zodiacAt(11.99).all).toBe(false); expect(zodiacAt(36).all).toBe(true); });
  it('加快了看：一圈里十二处都轮到，正午齐喷够秒数，时间只往前走', () => {
    const how = { each: 6, noon: 10 }; const seen = new Set<number>(); let [together, before] = [0, -1];
    for (let t = 0; t < 82; t += .1) { const now = zodiacShow(t, how); if (now.all) together += .1; else { expect(now.on.filter(Boolean)).toHaveLength(1); seen.add(now.which); } expect(now.clock).toBeGreaterThanOrEqual(before); before = now.clock; }
    expect(seen.size).toBe(12); expect(together).toBeCloseTo(10, 0); expect(zodiacShow(82, how)).toEqual(zodiacShow(0, how));
  });
  it('可以从几点开始看', () => { expect(zodiacShow(0, { start: 9 }).clock).toBeCloseTo(9); expect(zodiacShow(0, { start: 15 }).clock).toBeCloseTo(15); expect(zodiacShow(0, { start: 12 }).all).toBe(true); });
});

describe('水声', () => {
  const one: Source = { at: [0, 0, 10], splash: 1, hiss: .5, wash: 0 };
  it('越近越响，四十来米外听不见', () => { const loud = (z: number) => loudAt([one], [0, 0, z], 0).splash; expect(loud(9)).toBeGreaterThan(loud(0)); expect(loud(0)).toBeGreaterThan(loud(-15)); expect(loud(10 - HEARD)).toBe(0); expect(loudAt([], [0, 0, 0], 0).pan).toBe(0); });
  it('脸朝南，东边的水在左耳', () => { expect(loudAt([{ ...one, at: [8, 0, 0] }], [0, 0, 0], 0).pan).toBeLessThan(-.3); expect(loudAt([{ ...one, at: [-8, 0, 0] }], [0, 0, 0], 0).pan).toBeGreaterThan(.3); });
});

describe('摆出来', () => {
  it('一排、一圈、水盘、水塔', () => {
    expect(jetRow([0, 0], [4, 0], 5, 1, { rise: 1, fall: 0 }).map((jet) => jet.at[0])).toEqual([0, 1, 2, 3, 4]);
    const [first] = jetRing([5, 5], 2, 6, 1, { rise: 0, reach: 1, fall: 0 }); expect(first.at).toEqual([5, 1, 7]); expect(first.turn).toBe(0);
    const bowls = cascade([0, 0], [{ radius: .5, level: 3 }, { radius: 1, level: 2 }], .6); expect(bowls.curtains.map((sheet) => sheet.fall)).toEqual([2, .6]);
    expect(waterTower([0, 0], [{ radius: .8, y: 1, count: 8 }, { radius: .5, y: 2, count: 8 }], .4)).toHaveLength(17);
  });
  it('按名字开关、跟排程走、钟拨回去以后照样', () => {
    const names = Array.from({ length: 12 }, (_, i) => `head${i}`); const scene = new THREE.Scene(); const bowl = cascade([0, 0], [{ radius: .5, level: 2 }], .5, { name: 'bowl' });
    const water = makeFountains(scene, joinPlans({ jets: names.map((name, i) => ({ name, at: [i, 1.5, 0], turn: 0, rise: .5, reach: 3, fall: .5, off: true })) }, bowl, { pools: [{ ring: circle([0, 0], 6), level: .5, spill: 0 }] }));
    const camera = new THREE.PerspectiveCamera(); const renderer = { domElement: { height: 720 }, shadowMap: { enabled: false } } as unknown as THREE.WebGLRenderer; const run = (seconds: number) => { for (let t = 0; t < seconds; t += .25) water.update(.25, { renderer, camera }); };
    expect(water.open()).toEqual(['bowl']); water.follow(names, (t) => zodiacShow(t).on); run(1); expect(water.open()).toEqual(['head0', 'bowl']); run(6); expect(water.open()).toEqual(['head1', 'bowl']); run(33); expect(water.open()).toHaveLength(13); run(700); expect(water.open().length).toBeGreaterThan(1);
    water.unfollow(); names.forEach((name) => water.set(name, false)); water.set('bowl', false); expect(water.open()).toEqual([]);
    for (const mesh of water.group.children as THREE.Mesh[]) for (const key of ['position', 'aOut', 'aAt', 'aFall', 'aDrop', 'aDepth']) { const list = mesh.geometry.getAttribute(key); if (list) expect([...list.array].every(Number.isFinite), key).toBe(true); }
    water.dispose(); expect(scene.children).toHaveLength(0);
  });
});
