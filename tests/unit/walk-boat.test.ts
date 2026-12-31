import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { buildHongqiao } from '../../src/lib/timeline/walk-hongqiao';
import { readKit, unpack } from '../../src/lib/timeline/walk-kit';
import { heroOf, makeHero } from '../../src/lib/timeline/walk-people';
import { gripAt, shaftAt, THICK, type Rowing } from '../../src/lib/timeline/walk-row';

/** 主角各朝的衣服：宽袖、窄袖，男女都有。 */
const WEAR: Array<[string, 'scholar' | 'lady']> = [...['han', 'jin', 'tang', 'song', 'yuan', 'ming'].flatMap((one): Array<[string, 'scholar' | 'lady']> => [[`people/man-${one}`, 'scholar'], [`people/woman-${one}`, 'lady']]), ['qing/pao', 'scholar'], ['qing/qi', 'lady']];
import { bumps } from '../../src/lib/timeline/walk-boat';
import { canvas, moored, rowed } from './walk-boat';

vi.stubGlobal('matchMedia', () => ({ matches: false }));

it('土岸的湖里，船身离岸线一米八以外，不开上泥滩；石岸可以贴着走', () => {
  type World = Parameters<typeof bumps>[0]; const lake = (silty: boolean) => ({ water: (x: number) => x > 0, wet: (x: number) => x > 0, silty: () => silty, ground: () => 0, above: () => Infinity, bridges: [], blocks: { hits: () => false } }) as unknown as World;
  /* 岸在 x = 0，船顺着岸 */ expect(bumps(lake(true), 2, 0, 0).n).toBeGreaterThan(0); expect(bumps(lake(true), 2.6, 0, 0).n).toBe(0); expect(bumps(lake(false), 1, 0, 0).n).toBe(0);
  /* 船头朝岸 */ expect(bumps(lake(true), 3.4, 0, -Math.PI / 2).n).toBeGreaterThan(0); expect(bumps(lake(true), 4.2, 0, -Math.PI / 2).n).toBe(0);
});

describe('虹桥的小船和摇橹', () => {
  canvas();
  it('河边停着船，水面比岸低也上得去、划得动', async () => {
    const raw = readFileSync('public/walk/build/hongqiao.bin'); const world = buildHongqiao(readKit(await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)));
    expect(moored(world, '虹桥').length).toBeGreaterThan(0); rowed(world, '虹桥'); world.dispose();
  });
  describe.each(WEAR)('摇橹：%s %s', (cloth, id) => {
    const open = (path: string) => { const all = gunzipSync(readFileSync(`public/walk/${path}.bin`)); return readKit(all.buffer.slice(all.byteOffset, all.byteOffset + all.byteLength) as ArrayBuffer); }; const plain = () => new THREE.Texture(); const figure = (path: string) => ({ name: path, kit: open(path), map: plain(), relief: plain() });
    const hero = makeHero({ dress: 'song', hero: heroOf(id), body: figure(cloth), head: figure(`heads/${id}`), hair: plain(), folk: {} }); let skin: THREE.SkinnedMesh | null = null; hero.body.traverse((one) => { if (!skin && one instanceof THREE.SkinnedMesh) skin = one; }); const [bone, p] = [skin!.geometry.getAttribute('skinIndex'), new THREE.Vector3()];
    /** 摇到这一拍：两只手离橹的中线多远，衣服离橹的中线最近多远。 */
    const look = (row: Rowing) => {
      hero.step(0, 0, false, undefined, row); hero.group.updateMatrixWorld(true); const [from, way] = [gripAt(0, row), shaftAt(row)]; const out = { hands: [[9, 0], [9, 0]], span: [[9, -9], [9, -9]], cloth: 9, where: '' }; const at = skin!.geometry.getAttribute('position');
      for (let i = 0; i < at.count; i += 1) { p.fromBufferAttribute(at, i); skin!.applyBoneTransform(i, p); p.applyMatrix4(skin!.matrixWorld); const far = p.clone().sub(from).dot(way); const gap = p.distanceTo(from.clone().addScaledVector(way, far)); const which = bone.getX(i) - 11;
        if (which >= 0) { const hand = out.hands[which]; hand[0] = Math.min(hand[0], gap); hand[1] += gap; out.span[which] = [Math.min(out.span[which][0], far), Math.max(out.span[which][1], far)]; } else if (far > .1 && far < 1.38 && gap < out.cloth) { out.cloth = gap; out.where = `骨 ${bone.getX(i)}，${p.toArray().map((v) => v.toFixed(2))}`; } }
      const n = [11, 12].map((k) => { let all = 0; for (let i = 0; i < bone.count; i += 1) if (bone.getX(i) === k) all += 1; return all; }); out.hands.forEach((hand, k) => { hand[1] /= n[k]; }); return { ...out, n };
    };
    const beats = Array.from({ length: 13 }, (_, i) => ({ beat: i * .5, effort: i === 12 ? 0 : 1, low: 0 }));
    it('两只手一直握着橹把，不脱手、不穿过去', () => { for (const row of beats) { const { hands, span, n } = look(row); n.forEach((k) => { expect(k).toBeGreaterThan(380); expect(k).toBeLessThan(520); }); hands.forEach(([near, mean], k) => { const which = `${k ? '右' : '左'}手 ${row.beat}`; expect(near, which).toBeGreaterThan(THICK - .008); expect(near, which).toBeLessThan(THICK + .006); expect(mean, which).toBeLessThan(.055); expect(span[k][1], which).toBeLessThan(1.38); }); /* 两手不叠在一起 */ expect(span[1][0] - span[0][1], `${row.beat}`).toBeGreaterThan(0); } });
    it('橹从身子旁边过，不扎进衣服', () => { for (const row of beats) { const { cloth: gap, where } = look(row); expect(gap, `${row.beat} ${where}`).toBeGreaterThan(THICK + .004); } });
    it('过低桥蹲下、下船以后，手是松开的', () => { look({ beat: 1, effort: 0, low: 1 }); const at = skin!.geometry.getAttribute('position'); hero.step(0, 0); expect(skin!.geometry.getAttribute('position')).toBe(at); });
  });
});
