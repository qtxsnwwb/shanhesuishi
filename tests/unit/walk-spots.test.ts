import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { isLive, walkLook, walkStart, zoneRing, type City, type Point } from '../../src/lib/timeline/city-model';
import { loadBuild } from '../../src/lib/timeline/walk-build';
import { buildHongqiao, FIRST, HONGQIAO, loadHongqiao } from '../../src/lib/timeline/walk-hongqiao';
import { loadMarks, useMarks } from '../../src/lib/timeline/walk-marks';
import { eraOf } from '../../src/lib/timeline/walk-parts';
import { loadProps } from '../../src/lib/timeline/walk-props';
import { sightsOf } from '../../src/lib/timeline/walk-sights';
import { loadSkins } from '../../src/lib/timeline/walk-skin';
import { frameOf, inRing, lineGap, toWalk } from '../../src/lib/timeline/walk-space';
import { faults, nearby, onPath, polesOf, POOR, roadNear } from '../../src/lib/timeline/walk-spot';
import { buildWorld, type WalkWorld } from '../../src/lib/timeline/walk-world';
import { buildYmy, isYmy, loadYmy, realSize } from '../../src/lib/timeline/walk-ymy';
import KNOWN from './walk-spots-known.json';
import BARE from './walk-yards-bare.json';

/** 每座城每一步，起点和每处名胜的落脚点都站进去看一眼：搭的是和网页上一样的城，树、庄稼、栏杆都在。加城、加景自动查到。
 *  查的是：人有没有扎在墙、树、栏杆、庄稼、水里；人身后几米的镜头有没有扎进树里；镜头前头近处有没有东西挡着；起点在不在路上。
 *  顺带查宫院、衙署、寺庙里有没有主殿，本来就该空的写进 walk-yards-bare.json。
 *  不合格就改 walk.views（写死落脚点）或 walk.start。实在改不了的写进 walk-spots-known.json：「城+步 名字」→ 为什么留着。
 *  平时每座城只查头尾两步；合并前要全查：FULL=1 npx vitest run tests/unit/walk-spots.test.ts
 *  看清楚各处差多少：SPOTS=文件名 CITY=建康 npx vitest run tests/unit/walk-spots.test.ts */
const only = (process.env.CITY ?? '').split(',').filter(Boolean); const lines: string[] = [];
const known = KNOWN as Record<string, string>; const bare = BARE as Record<string, string>;
/** 平时只查头尾两步，快；合并前 FULL=1 每一步都查，点名查一座城（CITY=…）时也每一步都查。 */
const stepsOf = (city: City) => city.steps.map((_, i) => i).filter((i) => process.env.FULL || only.length || i === 0 || i === city.steps.length - 1);

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : key === 'measureText' ? () => ({ width: 10 }) : key === 'getImageData' || key === 'createImageData' ? (...all: number[]) => { const [w, h] = all.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; } : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }), createElementNS: () => ({}), documentElement: {}, body: {}, fonts: { load: async () => [], ready: Promise.resolve() } });
  vi.stubGlobal('getComputedStyle', () => ({ fontFamily: 'serif', getPropertyValue: () => '' }));
  // 零件从硬盘上读；贴图不用看，给张空的
  vi.stubGlobal('fetch', async (path: string) => { const raw = readFileSync(`public${path}`); return new Response(new Uint8Array(raw)); });
  vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new THREE.Texture());
});

const cities: City[] = [HONGQIAO, ...CITIES.filter(({ walk }) => walk)].map(realSize).filter(({ name }) => !only.length || only.includes(name));
async function build(city: City, step: number): Promise<WalkWorld> {
  const era = eraOf((Array.isArray(city.walk!.dress) ? city.walk!.dress[step] : city.walk!.dress) ?? 'tang'); const own = city.name === HONGQIAO.name;
  const [skins, props, trims, marks, kit] = await Promise.all([loadSkins(false), loadProps(era), loadBuild(era), loadMarks(city, step), own ? loadHongqiao() : null, isYmy(city) ? loadYmy(false) : null]); expect(props, '树和物件没读到').toBeTruthy();
  const rich = { skins: skins!, small: false, props, build: trims }; useMarks(marks); return own ? buildHongqiao(kit!, rich) : isYmy(city) ? buildYmy(city, step, rich) : buildWorld(city, step, rich);
}

/** 没有主殿的院子：名字里带宫、殿、府、衙、寺、观、庙的，每个年代都要查；别的宫院、衙署、寺庙够大的也查。
 *  主殿：进深 5.2 米以上、面阔 8.4 米以上，横着摆在院子里（和院子同一个朝向），不贴院墙。竖着的厢房、门楼、角楼不算。
 *  本来就该空的写进 walk-yards-bare.json：「城 名字」或「城+步 名字」→ 为什么空着。 */
function bareYards(city: City, step: number, world: WalkWorld): string[] {
  const all = [...world.blocks.all()].filter((one) => !one.crowd && one.low < 3 && one.top > .25 && Math.min(one.hw, one.hd) >= 2.6 && Math.max(one.hw, one.hd) >= 4.2);
  return city.zones.filter((zone) => isLive(zone, step) && ['palace', 'court', 'temple'].includes(zone.kind)).filter((zone) => {
    const ring = zoneRing(zone).map(toWalk); const f = frameOf(ring); const wide = Math.min(f.w, f.d); if (!/[宫殿府衙寺观庙]/.test(zone.name) && (wide < 30 || zone.build || zone.tower || zone.back)) return false;
    return !all.some((one) => {
      if (!inRing(ring, one.x, one.z) || lineGap(ring, one.x, one.z, true) < Math.min(6, wide * .2)) return false; if (Math.min(one.hw, one.hd) > Math.max(one.hw, one.hd) * .8) return true; // 差不多方的，不分横竖
      const [lx, lz] = one.hw >= one.hd ? [one.cos, -one.sin] : [one.sin, one.cos]; return Math.abs(lx * Math.cos(f.turn) - lz * Math.sin(f.turn)) > .9;
    });
  }).map(({ name }) => name);
}

describe('名胜和起点的落脚点', () => {
  it.each(cities.map((city) => [city.name, city] as const))('%s', async (name, city) => {
    const wrong: string[] = [];
    for (const step of stepsOf(city)) {
      const world = await build(city, step); const poles = polesOf(world); const first = name === HONGQIAO.name; const start: Point = first ? [FIRST.x, FIRST.z] : toWalk(walkStart(city, step)); const look = first ? (FIRST.yaw * Math.PI) / 180 : walkLook(city, step);
      const spots = [{ name: '起点', stand: start, face: [start[0] + Math.sin(look) * 20, start[1] + Math.cos(look) * 20] as Point, high: 6, tip: undefined as number | undefined }, ...sightsOf(city, step, world)];
      for (const spot of spots) {
        const list = faults(world, nearby(world, poles, spot.stand), spot); if (spot.name === '起点' && !onPath(world, spot.stand)) list.push({ what: `起点不在路上，最近的路在 ${roadNear(world, spot.stand)}`, bad: 1 }); const sum = list.reduce((all, { bad }) => all + bad, 0);
        const key = `${name}${step} ${spot.name}`; const text = `${key} 站 ${spot.stand.map((v) => v.toFixed(1))} 看 ${spot.face.map((v) => v.toFixed(1))} 差 ${sum.toFixed(2)}${list.length ? `：${list.map(({ what, bad }) => `${what} ${bad.toFixed(2)}`).join('、')}` : ''}`; lines.push(`${sum < POOR ? '  ' : known[key] ? '留' : '!!'} ${text}`); if (sum >= POOR && !known[key]) wrong.push(text);
      }
      bareYards(city, step, world).forEach((yard) => { const why = bare[`${name}${step} ${yard}`] ?? bare[`${name} ${yard}`]; lines.push(`${why ? '留' : '!!'} ${name}${step} ${yard} 没有主殿`); if (!why) wrong.push(`${name}${step} ${yard}：院里没有主殿`); });
      world.dispose();
    }
    if (process.env.SPOTS) writeFileSync(process.env.SPOTS, lines.join('\n')); expect(wrong).toEqual([]);
  }, 900_000);
});
