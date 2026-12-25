// 碰撞和推门的规矩，再查几座城的房子进不进得去。
import { describe, expect, it } from 'vitest';
import { CAPITAL_CITIES } from '../../src/lib/timeline/cities';
import { Blocks, pushDoors } from '../../src/lib/timeline/walk-space';
import { roomy } from './walk-rooms';

describe('碰撞按高度算', () => {
  it('够得着的台子能踩上去，够不着的挡路，推开的门不挡', () => {
    const blocks = new Blocks(); blocks.add(0, 0, 4, 4, .35); const wall = blocks.add(10, 0, 4, 4, 3); blocks.add(0, 10, 2, 4, 2, 0, 0, true);
    expect(blocks.push(0, 0, .4, 0)).toEqual([0, 0]); expect(blocks.floor(0, 0, 0)).toBe(.35); expect(blocks.free(0, 0, .4)).toBe(false);
    expect(blocks.push(10, 0, .4, 0)).not.toEqual([10, 0]); wall.off = true; expect(blocks.push(10, 0, .4, 0)).toEqual([10, 0]);
    expect(blocks.floor(0, 11.9, 0)).toBeLessThan(.1); expect(blocks.floor(0, 10, .8)).toBeCloseTo(1); expect(blocks.floor(0, 10, 0)).toBe(0);
  });
  it('朝门走就推开，走远了自己合上', () => {
    const blocks = new Blocks(); const block = blocks.add(0, 0, 2, .3, 2); let angle = 0; const door = { x: 0, z: 0, cos: 1, sin: 0, half: 1, y: 0, block, swing: (value: number) => { angle = value; }, open: 0, goal: 0, side: 1, most: 1.7 };
    expect(pushDoors([door], 0, 1, 0, 0, 1, .1)).toBe(0); expect(pushDoors([door], 0, 1, 0, 0, -1, .1)).toBe(2);
    for (let i = 0; i < 10; i += 1) pushDoors([door], 0, 1, 0, 0, -1, .1); expect(block.off).toBe(true); expect(angle).toBeCloseTo(1.7);
    for (let i = 0; i < 20; i += 1) pushDoors([door], 0, 12, 0, 0, 0, .1); expect(block.off).toBe(false); expect(Math.abs(angle)).toBeLessThan(.01);
  });
});

const elsewhere = ['隋唐长安', '临安', '建康', '汴京', '隋唐洛阳', '北京'];
roomy(CAPITAL_CITIES.map((city) => city.name).filter((name) => !elsewhere.includes(name)));
