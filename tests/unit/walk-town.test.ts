import { readFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { readKit } from '../../src/lib/timeline/walk-kit';
import { HEROES, type Figure, type Stroller } from '../../src/lib/timeline/walk-people';
import { dresses, menswear, sew } from '../../src/lib/timeline/walk-town-dress';
import { LOOKS } from '../../src/lib/timeline/walk-people-qing';
import { dressPerson, faceIndex, MEN, outfitIndex, streetFaces, streetPose, WOMEN } from '../../src/lib/timeline/walk-town';

const sample: Stroller = { kind: 'woman', look: .343, color: 1, robe: 0x7f8f6a,
  x: 0, y: 0, z: 0, way: 0, go: 0, phase: 0, doing: 0, size: .93 };
const ids = [...MEN, ...WOMEN, 'npc-boy', 'npc-girl'];
describe('街头人物', () => {
  it('十二套成人面孔和两个儿童头模独立于可选主角', () => {
    const roles = Object.values(LOOKS).flatMap(look => look.heads);
    for (const hero of HEROES) expect([...roles, ...ids]).not.toContain(hero.id);
    expect(LOOKS.girl.heads).toEqual(['npc-girl']);
    expect(LOOKS.boy.heads).toEqual(['npc-boy']);
    expect(new Set(ids).size).toBe(14);
  });
  it.each(ids)('%s 两级模型都能蒙皮，眼睛贴图可独立移动', id => {
    const base = 'public/walk/heads/' + id;
    const raw = gunzipSync(readFileSync(base + '.bin'));
    const kit = readKit(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
    for (const level of ['~mid', '~far']) {
      for (const part of ['face', 'mane']) {
        const g = kit.parts[part + level], n = g.getAttribute('position').count;
        expect(n).toBeGreaterThan(0);
        expect(g.index!.array.every(i => i < n)).toBe(true);
        for (const attr of ['normal', 'uv', 'bone', 'load', 'color']) expect(g.getAttribute(attr).count).toBe(n);
      }
      const uv = kit.parts['face' + level].getAttribute('uv');
      expect(uv.array.some((_, i) => !(i % 2) && uv.getX(i / 2) > .905 && uv.getY(i / 2) > .905)).toBe(true);
    }
    if (['npc-f4','npc-f5','npc-f6'].includes(id)) {
      const pin = kit.parts['gear~mid'];
      expect(pin.index!.count).toBeGreaterThan(0);
      for (const name of ['color','normal','load','bone']) {
        expect(pin.getAttribute(name).count).toBe(pin.getAttribute('position').count);
      }
    }
    const bytes = ['.bin', '_c.webp', '_n.webp'].reduce((n, ext) => n + statSync(base + ext).size, 0);
    expect(bytes).toBeLessThan(320 * 1024);
  });
  it('六个衣色各自能选齐六张脸，距离和动作不改变身份', () => {
    for (let color=0; color<6; color++) {
      const ids = new Set<number>();
      for (let i=0;i<100;i++) {
        const a = { ...sample, color, look: i/100 };
        const b = { ...a, x: 88, phase: 23, doing: 1, go: .15, way: 2 };
        const face = faceIndex(a, WOMEN.length);
        ids.add(face);
        expect(faceIndex(b, WOMEN.length)).toBe(face);
        const first = new Float32Array(4), next = new Float32Array(4);
        dressPerson(first,a,WOMEN[face]); dressPerson(next,b,WOMEN[face]);
        expect([...next]).toEqual([...first]);
      }
      expect(ids.size).toBe(6);
    }
  });
  it('职业、年龄和动作不覆盖衣色和面孔', () => {
    const t = new Float32Array(4);
    dressPerson(t,sample,'npc-f3'); expect(t[1]).toBe(1);
    dressPerson(t,sample,'npc-girl','girl'); expect(t[1]).toBe(-1);
    dressPerson(t,sample,'guard','sentry'); expect(Math.floor(t[2])).toBe(8);
    for(const doing of [0,1,2,3]) expect(Math.floor(streetPose({...sample,doing}))).toBe(doing);
    expect(Math.floor(streetPose({...sample,as:'shop'}))).toBe(4);
  });
});


it('扎堆时错开面孔，下一帧改变顺序和距离也不换脸', () => {
  const faces=streetFaces();
  const people=[0,1,2].map(x=>({...sample, x, identity:{}}));
  faces.begin();
  expect(people.map(p=>faces.choose(p, WOMEN, 0))).toEqual([0,1,2]);
  faces.begin();
  expect(people.reverse().map(p=>faces.choose({...p,z:66},WOMEN,0))).toEqual([2,1,0]);
});

describe('街坊衣柜', () => {
  it('每张脸都能穿三款衣服，衣服不会随转身和距离变化', () => {
    for (const kind of ['man','woman'] as const) {
      const combinations = new Set<string>();
      for (let i=0; i<512; i++) {
        const one = { ...sample, kind, look:i/512 };
        const moving = { ...one, x:30, z:-1, way:.85, phase:54 };
        const face = faceIndex(one, 6), outfit = outfitIndex(one, 3);
        expect(outfitIndex(moving, 3)).toBe(outfit);
        expect(outfitIndex(one, 1)).toBe(0);
        combinations.add(face+'-'+outfit);
      }
      expect(combinations.size).toBe(18);
    }
  });

  it('相邻行人错开衣服，分开后保留初次搭配', () => {
    const cuts = streetFaces(1.85), files = ['本朝','短衣','长衣'];
    const actors = [0,.6,1.1].map(x=>({...sample, x, identity:{}}));
    cuts.begin();
    expect(actors.map(p=>cuts.choose(p, files, 0))).toEqual([0,1,2]);
    cuts.begin();
    expect(actors.reverse().map(p=>cuts.choose({...p,z:77}, files, 0))).toEqual([2,1,0]);
  });

  it.each(['man-npc-duan'])('%s 两级衣服有蒙皮与布料贴图', key => {
    const base = 'public/walk/people/'+key;
    const raw = gunzipSync(readFileSync(base+'.bin'));
    const kit = readKit(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength) as ArrayBuffer);
    for (const level of ['body','body~far']) {
      const g=kit.parts[level], n=g.getAttribute('position').count;
      expect(n).toBeGreaterThan(0);
      expect(g.index!.array.every(i=>i<n)).toBe(true);
      for (const attr of ['bone','load','uv','normal']) expect(g.getAttribute(attr).count).toBe(n);
    }
    for (const suffix of ['_c.webp','_n.webp']) expect(statSync(base+suffix).size).toBeGreaterThan(1024);
  });
});


function readGarment(name: string) {
  const data = gunzipSync(readFileSync('public/walk/'+name+'.bin'));
  return readKit(data.buffer.slice(data.byteOffset, data.byteOffset+data.byteLength) as ArrayBuffer);
}

describe('历代女装', () => {
  it.each(['han','jin','tang','song','yuan','ming','ao','qi'] as const)('%s 两档衣片均可接到底衣，保留原版给主角共用', era => {
    const qing = era === 'ao' || era === 'qi';
    const name = qing ? 'qing/'+era : 'people/woman-'+era;
    const original = { name, kit:readGarment(name) } as Figure;
    expect(dresses(original,era,null)[0]).toBe(original);
    const looks = dresses(original,era,readGarment('people/woman-npc-'+era));
    expect(looks).toHaveLength(3);
    expect(new Set(looks.map(g=>g.kit.extra.gown)).size).toBe(looks.length);
    expect(original.kit.extra.gown).toBeUndefined();
    for (const level of ['', '~far']) {
      const base = original.kit.parts['body'+level];
      const pos = base.getAttribute('position').array.slice();
      const indices = base.index!.array.slice();
      for (const look of looks) {
        const outer = look.kit.parts['outer'+level];
        const g = sew(look,level), n = g.getAttribute('position').count;
        expect(n).toBe(base.getAttribute('position').count+outer.getAttribute('position').count);
        expect(g.index!.array.every(i=>i<n)).toBe(true);
        expect(g.index!.array.some(i=>i>=pos.length/3)).toBe(true);
        expect(g.index!.count).toBeGreaterThan(base.index!.count * .65);
        const uv=outer.getAttribute('uv');
        expect(uv.array.every((_,i)=>i%2 || uv.getX(i/2)>1.5)).toBe(true);
        const load = outer.getAttribute('load');
        expect(load.array.every((_,i,a)=>i%4 || a[i]+a[i+1]+a[i+2]+a[i+3]===255)).toBe(true);
        for (const attr of ['position','normal','uv','load','bone']) {
          expect(g.getAttribute(attr).count).toBe(n);
          expect(g.getAttribute(attr).array.every(Number.isFinite)).toBe(true);
        }
        g.dispose();
      }
      expect(pos.every((v,i)=>v===base.getAttribute('position').array[i])).toBe(true);
      expect(indices.every((v,i)=>v===base.index!.array[i])).toBe(true);
    }
  });
});

describe('历代男装', () => {
  const short = { name:'people/man-npc-duan', kit:readGarment('people/man-npc-duan') } as Figure;
  it.each(['han','jin','tang','song','yuan','ming','pao','ma','duan'] as const)('%s 衣片贴各自的底衣，远近两档同款', era => {
    const qing = ['pao','ma','duan'].includes(era);
    const name = qing ? 'qing/'+era : 'people/man-'+era;
    const original = {name, kit:readGarment(name)} as Figure;
    const layers = readGarment('people/man-npc-coat-'+era);
    expect(menswear(original,era,null,short)[0]).toBe(original);
    const looks = menswear(original,era,layers,short);
    expect(looks).toHaveLength(qing ? 2 : 3);
    expect(new Set(looks.map(item=>item.name)).size).toBe(looks.length);
    expect(new Set(looks.map(item=>item.kit.extra.gown)).size).toBe(looks.length);
    expect(menswear(original,era,layers,null)).toHaveLength(2);
    const baseCopy = original.kit.parts.body.getAttribute('position').array.slice();
    for (const [index,look] of looks.entries()) {
      const base = index===2 ? short : original;
      expect(look.kit.parts.body).toBe(base.kit.parts.body);
      for (const level of ['', '~far']) {
        const g=sew(look,level), n=g.getAttribute('position').count;
        const start=base.kit.parts['body'+level].getAttribute('position').count;
        const before=base.kit.parts['body'+level].getAttribute('position');
        const after=g.getAttribute('position');
        for (let j=0; j<start; j++) {
          // 晋代袍摆也垂到脚面，按腿骨区分鞋和袍。鞋底贴地的点一并检查。
          if (before.getY(j)>.006 && (before.getY(j)>.08 || g.getAttribute('bone').getX(j)<7)) continue;
          if (before.getX(j)!==after.getX(j) || before.getY(j)!==after.getY(j) || before.getZ(j)!==after.getZ(j))
            throw Error('鞋底随袍摆变形 '+look.name+level);
        }
        const layer=layers.parts[index+level];
        expect(n).toBe(start+layer.getAttribute('position').count);
        expect(g.index!.array.every(i=>i<n)).toBe(true);
        expect(g.index!.array.some(i=>i>=start)).toBe(true);
        expect(g.index!.array.some(i=>i<start)).toBe(true);
        for (const attr of ['position','normal','uv','load','bone']) {
          expect(g.getAttribute(attr).count).toBe(n);
          expect(g.getAttribute(attr).array.every(Number.isFinite)).toBe(true);
        }
        const uv=layer.getAttribute('uv'), load=layer.getAttribute('load');
        expect(uv.array.every((_,i)=>i%2 || uv.getX(i/2)>1.5)).toBe(true);
        expect(load.array.every((_,i,a)=>i%4 || a[i]+a[i+1]+a[i+2]+a[i+3]===255)).toBe(true);
        g.dispose();
      }
    }
    expect(baseCopy.every((v,i)=>v===original.kit.parts.body.getAttribute('position').array[i])).toBe(true);
    expect(original.kit.extra.gown).toBeUndefined();
    expect(short.kit.extra.gown).toBeUndefined();
  });
});
