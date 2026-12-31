import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { readKit } from '../../src/lib/timeline/walk-kit';
import { calm, HEROES, inside } from '../../src/lib/timeline/walk-people';
import { LOOKS, BANNERS, easeSkirt, hangBraid, isQing, HERO_HATS, lashOf, post, QING_NAMES, roleOf, QING_FILES, unshade } from '../../src/lib/timeline/walk-people-qing';

const folder = 'public/walk/qing'; const open = (path: string) => { const raw = gunzipSync(readFileSync(path)); return readKit(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer); };
const share = (kind: Parameters<typeof roleOf>[0], n = 1000, as?: string) => { const tally: Record<string, number> = {}; for (let i = 0; i < n; i += 1) { const role = roleOf(kind, (i + .5) / n, as); tally[role] = (tally[role] ?? 0) + 1 / n; } return tally; };

describe('清朝的人', () => {
  it('黄马褂只有少数侍卫穿，传教士很少', () => { const wardens = share('warden'); expect(wardens.yellow).toBeGreaterThan(0); expect(wardens.yellow).toBeLessThan(.15); expect(share('official').missionary).toBeLessThan(.05); });
  it('街上有旗人也有汉人，店家不会是小孩', () => { expect(Object.keys(share('man'))).toEqual(expect.arrayContaining(['bannerman', 'scholar', 'worker', 'vendor', 'boy'])); expect(Object.keys(share('woman'))).toEqual(expect.arrayContaining(['bannerwoman', 'hanwoman', 'girl'])); for (const kind of ['man', 'woman'] as const) { const shop = Object.keys(share(kind, 1000, 'shop')); expect(shop).not.toContain('boy'); expect(shop).not.toContain('girl'); } });
  it('八旗八种，哪儿的兵都落在八旗里', () => { expect(BANNERS).toHaveLength(8); expect(new Set(BANNERS.map(({ main, second }) => `${main}|${second}`)).size).toBe(8); for (let x = -900; x < 900; x += 77) for (let z = -900; z < 900; z += 91) expect(BANNERS[post.bannerAt(x, z) % 8]).toBeTruthy(); });
  it('每种人都有名字，各种身份都接得上', () => { for (const kind of ['man', 'woman', 'porter', 'guard', 'monk', 'elder', 'farmer', 'warden', 'official', 'eunuch', 'maid', 'consort', 'student'] as const) { expect(isQing(kind)).toBe(true); for (const role of Object.keys(share(kind))) expect(QING_NAMES[role as keyof typeof QING_NAMES]).toBeTruthy(); } });
  it.skipIf(!existsSync(`${folder}/gear.bin`))('文件齐全，整套不超过 6 MB', () => { const files = readdirSync(folder); for (const name of ['gua', 'ma', 'pao', 'duan', 'jia', 'lama', 'qi', 'ao', 'chang']) for (const tail of ['.bin', '_c.webp', '_n.webp']) expect(files).toContain(name + tail); expect(files.reduce((sum, name) => sum + statSync(`${folder}/${name}`).size, 0)).toBeLessThan(6 * 1024 * 1024); });
  it('用到的衣服和脸都有文件', () => { for (const name of QING_FILES) for (const tail of ['.bin', '_c.webp', '_n.webp']) expect(existsSync(`public/walk/${name}${tail}`), name + tail).toBe(true); });
  it.skipIf(!existsSync(`${folder}/gear.bin`))('辫子贴着背，不扎进头和衣服，也不翘在半空', () => {
    const gear = open(`${folder}/gear.bin`); const long = Number(gear.extra.long); const head = open('public/walk/heads/scholar.bin').parts['face~mid']; const at = new THREE.Vector3();
    for (const name of ['gua', 'ma', 'pao', 'duan'].filter((one) => existsSync(`${folder}/${one}.bin`))) {
      const body = open(`${folder}/${name}.bin`).parts.body; const braid = hangBraid(gear.parts.bian, body, head, long); const solid = [head, body].map((one) => new THREE.Mesh(one, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))); const ray = new THREE.Raycaster();
      const back = (y: number) => { let far = 0; for (const x of [-.006, .006]) { ray.set(new THREE.Vector3(x, y, -2), new THREE.Vector3(0, 0, 1)); const hit = ray.intersectObjects(solid)[0]; if (hit) far = Math.max(far, -hit.point.z); } return far; };
      const rows = new Map<number, number[]>(); const p = braid.getAttribute('position'); for (let i = 0; i < p.count; i += 1) { at.fromBufferAttribute(p, i); const k = Math.round(at.y / .04); rows.set(k, [...(rows.get(k) ?? []), -at.z]); }
      for (const [k, list] of rows) { const y = k * .04; if (y > 1.58) continue; /* 再往上是埋在留发里的辫根 */ const mid = list.reduce((a, b) => a + b, 0) / list.length; expect(mid, `${name} 高 ${y.toFixed(2)}`).toBeGreaterThan(back(y) - .002); if (y < 1.35) expect(mid - back(y), `${name} 高 ${y.toFixed(2)}`).toBeLessThan(.09); }
    }
  });
  it.skipIf(!existsSync(`${folder}/ma.bin`))('马褂和布甲底下的袍子不缩成束腰，也不戳出下沿', () => {
    for (const name of ['ma', 'jia']) for (const part of ['body', 'body~far']) {
      const solid = new THREE.Mesh(easeSkirt(open(`${folder}/${name}.bin`).parts[part]), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); const ray = new THREE.Raycaster();
      const wide = (y: number, turn: number) => { ray.set(new THREE.Vector3(0, y, 0), new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn))); return Math.max(0, ...ray.intersectObject(solid).map(({ distance }) => distance).filter((d) => d < .2)); };
      for (const turn of [0, .8, 1.57, 2.4, 3.14]) { const hem = wide(.80, turn); for (const y of [.74, .70, .66]) { expect(wide(y, turn), `${name} ${part} ${turn} 高 ${y}`).toBeGreaterThan(hem * .85); expect(wide(y, turn), `${name} ${part} ${turn} 高 ${y}`).toBeLessThan(hem * 1.06); } }
    }
  });
  it('男主角到清朝都有帽子和头像', () => {
    const gear = open(`${folder}/gear.bin`).parts; const men = HEROES.filter(({ female }) => !female); expect(Object.keys(HERO_HATS).sort()).toEqual(men.map(({ id }) => id).sort());
    for (const { id, qing } of men) { expect(qing).toContain('垂辫'); expect(existsSync(`public/walk/heads/${id}-qing.webp`), id).toBe(true); for (const hat of HERO_HATS[id]) expect(gear[hat], hat).toBeTruthy(); }
    expect(HEROES.filter(({ female }) => female).every(({ qing }) => !qing)).toBe(true);
  });
  it('剃了头，脸颊上不留头发的影子，眼睛一圈照旧', () => {
    const face = open('public/walk/heads/noble.bin').parts.face; const bright = unshade(face); const [at, was, now] = [face.getAttribute('position'), face.getAttribute('color'), bright.getAttribute('color')]; let [cheek, eye] = [1, 0];
    for (let i = 0; i < at.count; i += 1) { const [x, y, z] = [Math.abs(at.getX(i)), at.getY(i), at.getZ(i)]; if (x > .052 && x < .064 && y > 1.52 && y < 1.60) cheek = Math.min(cheek, now.getX(i)); if (x < .034 && z > .07 && y > 1.58 && y < 1.60) eye = Math.max(eye, Math.abs(now.getX(i) - was.getX(i))); }
    expect(cheek).toBeGreaterThan(.95); expect(eye).toBeLessThan(.1);
  });
  it('平顶的发式只给戴朝冠的人，冠把平口全罩住', () => {
    for (const look of Object.values(LOOKS)) { const worn = (look.gear ?? []).flat(3) as string[]; if (worn.includes('shu')) expect(worn).toContain('guanxia'); }
    const kit = open('public/walk/qing/gear.bin'); const [hair, crown] = ['shu', 'guanxia'].map((name) => { kit.parts[name].computeBoundingBox(); return kit.parts[name].boundingBox!; }); expect(crown.min.y).toBeLessThan(hair.max.y - .03); expect(crown.max.x).toBeGreaterThan(hair.max.x); expect(crown.min.z).toBeLessThan(hair.min.z + .06);
  });
  it('嘴角两侧只改明暗的朝向，五官的形状不动；元朝帽沿以上的头发不画', async () => {
    const face = open('public/walk/heads/scholar.bin').parts.face; const was = Array.from(face.getAttribute('position').array); const old = Array.from(face.getAttribute('normal').array); await calm(face); expect(Array.from(face.getAttribute('position').array)).toEqual(was); const now = Array.from(face.getAttribute('normal').array); const moved = now.filter((v, i) => v !== old[i]).length; expect(moved).toBeGreaterThan(100); expect(moved).toBeLessThan(now.length * .3);
    const mane = open('public/walk/heads/lady.bin').parts['mane~mid']; const cut = inside(mane, 1.628, .26); expect(cut.index!.count).toBeLessThan(mane.index!.count); expect(cut.index!.count).toBeGreaterThan(0);
  });
  it('只从头发里挑出睫毛和胡子', () => { const elder = lashOf(open('public/walk/heads/elder.bin').parts['mane~mid'])!; const young = lashOf(open('public/walk/heads/scholar.bin').parts['mane~mid'])!; expect(elder.index!.count).toBeGreaterThan(young.index!.count); expect(young.index!.count).toBeLessThan(open('public/walk/heads/scholar.bin').parts['mane~mid'].index!.count / 3); });
});
