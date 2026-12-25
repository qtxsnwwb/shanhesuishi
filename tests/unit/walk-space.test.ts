import { describe, expect, it } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { Blocks, gatePoint, gateWidth, runLength, SHRINK, spotAt, wallRuns, wards } from '../../src/lib/timeline/walk-space';

const city = CITIES.find((item) => item.name === '隋唐长安')!;

describe('走进城里：墙、门和挡路', () => {
  it('人撞到墙被推出来，斜着走能贴墙滑，门楼底下能过', () => {
    const blocks = new Blocks();
    blocks.add(0, 0, 10, 2, 5);
    const [x, z] = blocks.push(1, .9, .4);
    expect(x).toBeCloseTo(1);
    expect(z).toBeCloseTo(1.4);
    expect(blocks.free(0, 3, .4)).toBe(true);
    blocks.add(20, 0, 10, 2, 9, 0, 5);
    expect(blocks.push(20, 0, .4)).toEqual([20, 0]);
    expect(blocks.hits(20, 6, 0)).toBe(true);
    expect(blocks.hits(20, 2, 0)).toBe(false);
  });

  it('转了角度的墙也挡得住', () => {
    const blocks = new Blocks();
    blocks.add(0, 0, 20, 1, 5, Math.PI / 4);
    // 转 45 度以后，墙沿 x = -z 方向。
    expect(blocks.free(5, -5, .4)).toBe(false);
    expect(blocks.free(5, 5, .4)).toBe(true);
  });

  it('每个年代：门都开在墙上、不出头、互不重叠，明德门五个门洞', () => {
    city.steps.forEach((_, step) => {
      const runs = wallRuns(city, step);
      runs.forEach((run) => {
        const doors = [...run.openings].sort((p, q) => p.at - q.at);
        doors.forEach((door, i) => {
          expect(door.at - gateWidth(door) / 2).toBeGreaterThanOrEqual(0);
          expect(door.at + gateWidth(door) / 2).toBeLessThanOrEqual(runLength(run));
          if (i) expect(door.at - gateWidth(door) / 2).toBeGreaterThanOrEqual(doors[i - 1].at + gateWidth(doors[i - 1]) / 2);
        });
      });
      const names = runs.flatMap((run) => run.openings.map((opening) => opening.name).filter(Boolean));
      expect(new Set(names).size).toBe(names.length);
      if (step < 3) { expect(names).toEqual(expect.arrayContaining(['明德门', '朱雀门', ['广阳门', '顺天门', '承天门'][step], '玄武门'])); expect(runs.flatMap((run) => run.openings).find((opening) => opening.name === '明德门')?.passes).toBe(5); }
    });
  });

  it('走到哪里说哪里；说明都不空', () => {
    const at = (x: number, y: number, step = 1) => spotAt(city, step, wallRuns(city, step), x / SHRINK, y / SHRINK);
    expect(at(4860, 9080).name).toBe('城外');
    expect(at(4860, 8652)).toMatchObject({ name: '明德门', kind: '城门' });
    expect(at(4860, 1492)).toMatchObject({ name: '顺天门', kind: '宫门' });
    expect(at(4860, 6000).name).toBe('朱雀大街');
    expect(at(1548, 3700).name).toBe('西市');
    expect(at(3000, 6000, 3).name).toBe('旧城里');
    city.steps.forEach((_, step) => {
      const runs = wallRuns(city, step);
      runs.forEach((run) => run.openings.filter((opening) => opening.name).forEach((opening) => expect(spotAt(city, step, runs, ...gatePoint(run, opening)).text, opening.name).not.toBe('')));
      wards(city, step).slice(0, 5).forEach((cell) => expect(spotAt(city, step, runs, (cell.x + cell.w / 2) / SHRINK, (cell.y + cell.h / 2) / SHRINK).text).not.toBe(''));
    });
  });
});
