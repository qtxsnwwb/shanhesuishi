import { existsSync, readdirSync } from 'node:fs';
import sharp from 'sharp';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FLESH, PART, stuffOf, TINGE, weave } from '../../src/lib/timeline/walk-cloth';
import { under } from '../../src/lib/timeline/walk-people';

const suits = ['people', 'qing'].flatMap((folder) => readdirSync(`public/walk/${folder}`).filter((name) => name.endsWith('_c.webp')).map((name) => `${folder}/${name.replace('_c.webp', '')}`));
describe('衣服上不冒白块、黑点', () => {
  it('背着光的地方不反光：漫射放宽了，反光照原来的硬面算', () => {
    const [from, to] = weave('hemp').soft; expect(from).toContain('lights_physical_pars_fragment');
    expect(to).toContain('float bareNL'); expect(to).toMatch(/directSpecular \+= irradiance \* \( saturate\( bareNL \) \/ max\( dotNL/); // 三维库升级以后这两处要是没换上，胸口会劈线、背光处会一片刺白
  });
  it('绸子的反光带自己的颜色、压得住：太阳一照，深色绸的肩头不是一片白斑；团花不比底子亮多少', () => {
    const { soft, gloss } = weave('silk'); expect(soft[1]).toMatch(/max\( dotNL, 1e-4 \) \) \* mix\( vec3\( 1\.0 \), \( \.30 \+ \.70 \* material\.diffuseColor/); expect(Number(/> \.5 \? (\.\d+) - \.\d+ \* clothMotif/.exec(gloss[1])![1])).toBeGreaterThanOrEqual(.58); expect(Number(/- (\.\d+) \* clothMotif/.exec(gloss[1])![1])).toBeLessThanOrEqual(.05);
  });
  it('两种布的交界按份额减掉浅灰再染，不剩白边；皮肤不会被当成布染', () => {
    const run = (code: string, mark: number) => new Function('mark', 'clamp', 'smoothstep', `return ${code.replaceAll('1.0', '1').replaceAll('0.0', '0')}`)(mark, (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }) as number;
    expect(run(PART, 1)).toBe(1); for (const mark of [.30, .12, 0]) expect(run(PART, mark)).toBe(0); expect(run(FLESH, .12)).toBeGreaterThan(.95); for (const mark of [0, .30, 1]) expect(run(FLESH, mark)).toBe(0);
    // 深色滚边挨着深色衣服，贴图里混成一半：算出来不能比两边都亮
    expect(TINGE).toContain('max(c * dye, c + part * .8 * (dye - 1.0))'); const [trim, robe] = [.03, .2]; for (const half of [.3, .5, .7]) { const mark = .3 + .7 * half; const seen = (1 - half) * trim + half * .8; const part = run(PART, mark); expect(Math.max(seen * robe * 1.25, seen + part * .8 * (robe * 1.25 - 1))).toBeLessThan(.2); }
  });
  it('帽檐以上的头和头发收在帽子里，不从帽子前脸穿出来；帽檐以下不动', () => {
    const hat = new THREE.CylinderGeometry(.08, .08, .15, 48, 8, true).translate(0, 1.675, -.02); const head = new THREE.SphereGeometry(.09, 32, 24).translate(0, 1.62, -.02); const from = head.getAttribute('position'); const to = under(head, hat).getAttribute('position'); let pulled = 0;
    for (let i = 0; i < to.count; i += 1) { const [y, r, was] = [to.getY(i), Math.hypot(to.getX(i), to.getZ(i) + .02), Math.hypot(from.getX(i), from.getZ(i) + .02)]; if (y > 1.61) { expect(r).toBeLessThan(.0785); if (was > .0785) pulled += 1; } if (y < 1.58) expect(r).toBeCloseTo(was, 6); }
    expect(pulled).toBeGreaterThan(20);
  });
  it('妃嫔上衣是织金折枝花；喇嘛、小贩这些布衣不织花', () => { expect(['han', 'tang', 'song', 'yuan', 'ming'].map((name) => stuffOf(`people/consort-${name}`))).toEqual(Array(5).fill('gold')); expect(['people/monk', 'people/porter', 'qing/lama', 'qing/duan', 'qing/pao'].map(stuffOf)).toEqual(Array(5).fill('hemp')); expect(stuffOf('qing/qi')).toBe('silk'); });
  it('每套衣服的贴图空处都铺满了，没有黑底；布的记号都是新记法（python scripts/walk/mend.py）', async () => {
    expect(suits.length).toBeGreaterThan(38); const bad: string[] = [];
    for (const name of suits) {
      const { data, info } = await sharp(`public/walk/${name}_c.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true }); let dark = 0; for (let i = 0; i < data.length; i += 3) if (data[i] + data[i + 1] + data[i + 2] < 10) dark += 1; const share = dark / (info.width * info.height); if (share > .01) bad.push(`${name} 黑底 ${(share * 100).toFixed(1)}%`);
      if (!name.startsWith('people') || !existsSync(`public/walk/${name}_n.webp`)) continue; const bump = await sharp(`public/walk/${name}_n.webp`).removeAlpha().raw().toBuffer(); const marks: number[] = []; for (let i = 2; i < bump.length; i += 3) if (bump[i] > 38 && bump[i] < 92) marks.push(bump[i]); marks.sort((a, b) => a - b); if (marks.length && marks[marks.length >> 1] < 66) bad.push(`${name} 旧记号`);
    }
    expect(bad).toEqual([]);
  }, 300_000);
});
