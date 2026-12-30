import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { heroOf, makeHero } from '../../src/lib/timeline/walk-people';
import { readKit } from '../../src/lib/timeline/walk-kit';
import { fitDress } from '../../src/lib/timeline/walk-figure';

describe('主角专属服装', () => {
  it.each(['sailor', 'lolita'])('%s 的顶点色、三角面和骨骼权重能直接供主角使用', (style) => {
    const raw = gunzipSync(readFileSync('public/walk/people/' + style + '.bin'));
    const kit = readKit(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
    expect(kit.extra.wardrobe).toBe(style);
    const mesh = kit.parts.body, count = mesh.getAttribute('position').count;
    expect(count).toBeGreaterThan(0);
    for (const name of ['position', 'normal', 'color', 'bone', 'load']) {
      const attr = mesh.getAttribute(name);
      expect(attr.count).toBe(count);
      expect(attr.array.every(Number.isFinite)).toBe(true);
    }
    expect(mesh.index!.count % 3).toBe(0);
    expect(mesh.index!.array.every(index => index < count)).toBe(true);
    const bone = mesh.getAttribute('bone'), load = mesh.getAttribute('load');
    expect(bone.array.every(i => i <= 10)).toBe(true);
    const attached = new Set<number>();
    let error = 0;
    for (let i = 0; i < count; ++i) {
      let sum = 0;
      for (let k = 0; k < 4; ++k) {
        const w = load.getComponent(i, k);
        sum += w;
        if (w) attached.add(bone.getComponent(i, k));
      }
      error = Math.max(error, Math.abs(1 - sum));
    }
    expect(error).toBeLessThan(1e-6);
    expect([...attached].sort((a,b) => a-b)).toEqual([0,1,3,4,5,6,7,8,9,10]);
    mesh.computeBoundingBox();
    expect(mesh.boundingBox!.min.y).toBeCloseTo(0, 2);
    expect(mesh.boundingBox!.max.y).toBeGreaterThan(1.41);
  });
});

describe('领口和下巴的间距', () => {
  it.each([
    ['swords','sailor'], ['girl','lolita'], ['ranger','man-tang'], ['lady','woman-tang'],
  ])('%s 站立、摆臂时都能看到一段自然的脖颈', (id, style) => {
    const texture = new THREE.Texture();
    const load = (name: string) => {
      const raw = gunzipSync(readFileSync('public/walk/' + name + '.bin'));
      const kit = readKit(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
      return { kit, name, map: texture, relief: texture };
    };
    const body = load('people/' + style), head = load('heads/' + id);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    try {
      const model = makeHero({ hero: heroOf(id), body, head, hair: texture, dress: 'tang', folk: {} });
      const meshes = model.body.children.filter((o): o is THREE.SkinnedMesh => o instanceof THREE.SkinnedMesh);
      const face = meshes.find(o => o.geometry.getAttribute('uv') === head.kit.parts.face.getAttribute('uv'))!;
      const robe = meshes[0], point = new THREE.Vector3();
      const height = (mesh: THREE.SkinnedMesh, chin: boolean) => {
        const p = mesh.geometry.getAttribute('position');
        let y = chin ? Infinity : -Infinity;
        for (let i = 0; i < p.count; ++i) {
          if (Math.abs(p.getX(i)) > .018 || p.getZ(i) < (chin ? .047 : .012)) continue;
          if (p.getY(i) < 1.37 || p.getY(i) > 1.55) continue;
          mesh.applyBoneTransform(i, point.fromBufferAttribute(p, i));
          y = chin ? Math.min(y,point.y) : Math.max(y,point.y);
        }
        return y;
      };
      for (const [t,speed] of [[0,0],[.68,1],[2.1,1.45]]) {
        model.step(t,speed);
        model.group.updateMatrixWorld(true);
        const gap = height(face,true) - height(robe,false);
        expect(gap).toBeGreaterThan(.016);
        expect(gap).toBeLessThan(style === 'man-tang' ? .043 : .031);
        // 点头约 8 度时也要给下巴留出活动空间。
        if (style !== 'man-tang') {
          const neck = face.skeleton.bones[2];
          neck.rotation.x = .14;
          model.group.updateMatrixWorld(true);
          const lowered = height(face,true) - height(robe,false);
          expect(lowered).toBeLessThan(gap);
          expect(lowered).toBeGreaterThan(.003);
        }
      }
      model.dispose();
    } finally {
      texture.dispose();
      vi.unstubAllGlobals();
    }
  });
});

describe('主角衣裙的版型', () => {
  const robes = ['han','jin','tang','song','yuan','ming'].map((era) => 'people/woman-' + era).concat('qing/qi');
  it.each(robes)('%s 保留共享衣服的接缝、领口和骨骼', (name) => {
    const raw = gunzipSync(readFileSync('public/walk/' + name + '.bin'));
    const base = readKit(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer).parts.body;
    const p = base.getAttribute('position');
    const before = p.array.slice();
    for (const cut of ['lady','swords'] as const) {
      const robe = fitDress(base, cut);
      const q = robe.getAttribute('position'), n = robe.getAttribute('normal');
      for (const attr of ['bone','load','uv']) expect(robe.getAttribute(attr)).toBe(base.getAttribute(attr));
      expect(robe.index).toBe(base.index);
      let front = 0, back = 0, waist = 0, fixed = true, joined = true;
      const at = new Map<string,string>();
      for (let i = 0; i < p.count; i += 1) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = q.getX(i), v = q.getY(i), w = q.getZ(i);
        const key = [x,y,z].join(), dest = [u,v,w].join();
        if (at.has(key) && at.get(key) !== dest) joined = false;
        at.set(key,dest);
        if ((y > 1.415 || y < .56 || Math.abs(x) > .218) && key !== dest) fixed = false;
        if (y > 1.16 && y < 1.32) front = Math.max(front,w-z);
        if (y > .78 && y < .96) back = Math.max(back,z-w);
        if (y > 1.01 && y < 1.12) waist = Math.max(waist,Math.abs(x)-Math.abs(u));
      }
      expect(q.array.every(Number.isFinite) && n.array.every(Number.isFinite)).toBe(true);
      expect(joined && fixed).toBe(true);
      expect(front).toBeGreaterThan(.03);
      expect(back).toBeGreaterThan(.02);
      expect(waist).toBeGreaterThan(.005);
      expect(p.array).toEqual(before);
    }
  });
});
