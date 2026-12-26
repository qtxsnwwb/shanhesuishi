import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { walkLook, walkStart, type City, type Point } from '../../src/lib/timeline/city-model';
import { calledAt } from '../../src/lib/timeline/walk-called';
import { loadBuild } from '../../src/lib/timeline/walk-build';
import { buildGongwangfu, GONGWANGFU, isGongwangfu } from '../../src/lib/timeline/walk-gongwangfu';
import { buildHongqiao, FIRST, HONGQIAO, loadHongqiao } from '../../src/lib/timeline/walk-hongqiao';
import { loadMarks, useMarks } from '../../src/lib/timeline/walk-marks';
import { eraOf } from '../../src/lib/timeline/walk-parts';
import { loadProps } from '../../src/lib/timeline/walk-props';
import { sightsOf } from '../../src/lib/timeline/walk-sights';
import { loadSkins } from '../../src/lib/timeline/walk-skin';
import { toWalk } from '../../src/lib/timeline/walk-space';
import { faults, nearby, onPath, polesOf, POOR, roadNear } from '../../src/lib/timeline/walk-spot';
import { buildWorld, type WalkWorld } from '../../src/lib/timeline/walk-world';
import { buildYmy, isYmy, loadYmy, realSize } from '../../src/lib/timeline/walk-ymy';
import KNOWN from './walk-spots-known.json';

/** 每座城每一步，起点和每处名胜的落脚点都站进去看一眼：搭的是和网页上一样的城，树、庄稼、栏杆都在。加城、加景自动查到。
 *  查的是：人有没有扎在墙、树、栏杆、庄稼、水里；人身后几米的镜头有没有扎进树里；镜头前头近处有没有东西挡着；起点在不在路上。
 *  不合格就改 walk.views（写死落脚点）或 walk.start。实在改不了的写进 walk-spots-known.json：「城+步 名字」→ 为什么留着。
 *  看清楚各处差多少：SPOTS=文件名 CITY=建康 npx vitest run tests/unit/walk-spots.test.ts */
const only = (process.env.CITY ?? '').split(',').filter(Boolean); const lines: string[] = [];
const known = KNOWN as Record<string, string>;

beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, key) => (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : key === 'measureText' ? () => ({ width: 10 }) : key === 'getImageData' || key === 'createImageData' ? (...all: number[]) => { const [w, h] = all.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; } : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }), createElementNS: () => ({}), documentElement: {}, body: {}, fonts: { load: async () => [], ready: Promise.resolve() } });
  vi.stubGlobal('getComputedStyle', () => ({ fontFamily: 'serif', getPropertyValue: () => '' }));
  // 零件从硬盘上读；贴图不用看，给张空的
  vi.stubGlobal('fetch', async (path: string) => { const raw = readFileSync(`public${path}`); return new Response(new Uint8Array(raw)); });
  vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new THREE.Texture());
});

const cities: City[] = [HONGQIAO, GONGWANGFU, ...CITIES.filter(({ walk }) => walk)].map(realSize).filter(({ name }) => !only.length || only.includes(name));
async function build(city: City, step: number): Promise<WalkWorld> {
  const era = eraOf((Array.isArray(city.walk!.dress) ? city.walk!.dress[step] : city.walk!.dress) ?? 'tang'); const own = city.name === HONGQIAO.name;
  const [skins, props, trims, marks, kit] = await Promise.all([loadSkins(false), loadProps(era), loadBuild(era), loadMarks(city, step), own ? loadHongqiao() : null, isYmy(city) ? loadYmy(false) : null]); expect(props, '树和物件没读到').toBeTruthy();
  const rich = { skins: skins!, small: false, props, build: trims }; useMarks(marks); return own ? buildHongqiao(kit!, rich) : isGongwangfu(city) ? buildGongwangfu(rich) : isYmy(city) ? buildYmy(city, step, rich) : buildWorld(city, step, rich);
}

describe('名胜和起点的落脚点', () => {
  it.each(cities.map((city) => [city.name, city] as const))('%s', async (name, city) => {
    const wrong: string[] = []; const named: string[] = [];
    for (let step = 0; step < city.steps.length; step += 1) {
      const world = await build(city, step); const poles = polesOf(world); const first = name === HONGQIAO.name; const start: Point = first ? [FIRST.x, FIRST.z] : toWalk(walkStart(city, step)); const look = first ? (FIRST.yaw * Math.PI) / 180 : walkLook(city, step);
      const spots = [{ name: '起点', stand: start, face: [start[0] + Math.sin(look) * 20, start[1] + Math.cos(look) * 20] as Point, high: 6, tip: undefined as number | undefined }, ...sightsOf(city, step, world)];
      for (const spot of spots) {
        const list = faults(world, nearby(world, poles, spot.stand), spot); if (spot.name === '起点' && !onPath(world, spot.stand)) list.push({ what: `起点不在路上，最近的路在 ${roadNear(world, spot.stand)}`, bad: 1 }); const sum = list.reduce((all, { bad }) => all + bad, 0);
        const key = `${name}${step} ${spot.name}`; const text = `${key} 站 ${spot.stand.map((v) => v.toFixed(1))} 看 ${spot.face.map((v) => v.toFixed(1))} 差 ${sum.toFixed(2)}${list.length ? `：${list.map(({ what, bad }) => `${what} ${bad.toFixed(2)}`).join('、')}` : ''}`; lines.push(`${sum < POOR ? '  ' : known[key] ? '留' : '!!'} ${text}`); if (sum >= POOR && !known[key]) wrong.push(text);
      }
      // 名牌：点哪处就写哪处；走开几步还在原地打转的，不许再写刚才那处的旧话（离开五步就按脚下算）
      const list = sightsOf(city, step, world); const dress = city.walk!.dress; const era = eraOf((Array.isArray(dress) ? dress[step] : dress) ?? 'tang');
      for (const sight of list) {
        const [x, z] = sight.stand; const foot = sight.up ?? world.ground(x, z, world.height(x, z)); const asked = { sight, x, z }; const say = (px: number, use: typeof asked | null) => calledAt(city, step, world, { x: px, z, foot }, { list, asked: use, flying: false, era });
        if (say(x, asked).name !== sight.name || say(x, asked).text !== sight.text && !/^第 /.test(say(x, asked).kind)) named.push(`${name}${step} 点「${sight.name}」写的是「${say(x, asked).name}」`);
        if (say(x + 6, asked).name !== say(x + 6, null).name) named.push(`${name}${step} 离开「${sight.name}」六步还写着它`);
        const twin = list.some((item) => item !== sight && Math.hypot(item.stand[0] - x, item.stand[1] - z) < 3.2); const walked = say(x, null); if (!twin && !walked.kind.startsWith('第 ') && !['屋里', '山顶'].includes(walked.kind) && walked.name !== sight.name) lines.push(`走到 ${name}${step}「${sight.name}」的看点，写的是「${walked.name}」（${walked.kind}）`);
      }
      world.dispose();
    }
    if (process.env.SPOTS) writeFileSync(process.env.SPOTS, lines.join('\n')); expect(wrong).toEqual([]); expect(named).toEqual([]);
  }, 900_000);
});
