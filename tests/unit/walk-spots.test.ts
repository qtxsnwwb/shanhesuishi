import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { isLive, isSummer, walkLook, walkStart, zoneRing, type City, type Point } from '../../src/lib/timeline/city-model';
import { calledAt, facingOf } from '../../src/lib/timeline/walk-called';
import { loadBuild } from '../../src/lib/timeline/walk-build';
import { buildGongwangfu, GONGWANGFU, isGongwangfu } from '../../src/lib/timeline/walk-gongwangfu';
import { buildHongqiao, FIRST, HONGQIAO, loadHongqiao } from '../../src/lib/timeline/walk-hongqiao';
import { SUMMER } from '../../src/lib/timeline/walk-leaf';
import { loadMarks, useMarks } from '../../src/lib/timeline/walk-marks';
import { eraOf } from '../../src/lib/timeline/walk-parts';
import { loadProps } from '../../src/lib/timeline/walk-props';
import { sightsOf } from '../../src/lib/timeline/walk-sights';
import { loadSkins } from '../../src/lib/timeline/walk-skin';
import { frameOf, inRing, lineGap, toWalk } from '../../src/lib/timeline/walk-space';
import { ahead, facadeAt, faults, nearby, onPath, polesOf, POOR, roadNear } from '../../src/lib/timeline/walk-spot';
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

const cities: City[] = [HONGQIAO, GONGWANGFU, ...CITIES.filter(({ walk }) => walk)].map(realSize).filter(({ name }) => !only.length || only.some((one) => name.startsWith(one)));
async function build(city: City, step: number): Promise<WalkWorld> {
  const era = eraOf((Array.isArray(city.walk!.dress) ? city.walk!.dress[step] : city.walk!.dress) ?? 'tang'); const own = city.name === HONGQIAO.name;
  const [skins, props, trims, marks, kit] = await Promise.all([loadSkins(false), loadProps(era), loadBuild(era), loadMarks(city, step), own ? loadHongqiao() : null, isYmy(city) ? loadYmy(false) : null]); expect(props, '树和物件没读到').toBeTruthy();
  const rich = { skins: skins!, small: false, props, build: trims }; useMarks(marks); return own ? buildHongqiao(kit!, rich) : isGongwangfu(city) ? buildGongwangfu(rich) : isYmy(city) ? buildYmy(city, step, rich) : buildWorld(city, step, rich);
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
    const wrong: string[] = []; let fronts = 0; const named: string[] = []; const swept = [0, 0, 0, 0];
    for (const step of stepsOf(city)) {
      const world = await build(city, step); expect(SUMMER.value, '柳条的季节跟着城和年代换').toBe(isSummer(city, step) ? 1 : 0); const poles = polesOf(world); const first = name === HONGQIAO.name; const start: Point = first ? [FIRST.x, FIRST.z] : toWalk(walkStart(city, step)); const look = first ? (FIRST.yaw * Math.PI) / 180 : walkLook(city, step);
      const spots = [{ name: '起点', stand: start, face: [start[0] + Math.sin(look) * 20, start[1] + Math.cos(look) * 20] as Point, high: 6, tip: undefined as number | undefined }, ...sightsOf(city, step, world)];
      for (const spot of spots) {
        const list = faults(world, nearby(world, poles, spot.stand), spot); if (spot.name === '起点' && !onPath(world, spot.stand)) list.push({ what: `起点不在路上，最近的路在 ${roadNear(world, spot.stand)}`, bad: 1 }); const sum = list.reduce((all, { bad }) => all + bad, 0);
        const key = `${name}${step} ${spot.name}`; const text = `${key} 站 ${spot.stand.map((v) => v.toFixed(1))} 看 ${spot.face.map((v) => v.toFixed(1))} 差 ${sum.toFixed(2)}${list.length ? `：${list.map(({ what, bad }) => `${what} ${bad.toFixed(2)}`).join('、')}` : ''}`; lines.push(`${sum < POOR ? '  ' : known[key] ? '留' : '!!'} ${text}`); if (sum >= POOR && !known[key]) wrong.push(text);
      }
      // 看殿要站在正面：正面朝哪边是殿自己记着的
      for (const spot of spots.slice(1)) { const hall = facadeAt(world, spot.face); if (!hall) continue; fronts += 1; if (ahead(hall, ...spot.stand)) continue; const key = `${name}${step} ${spot.name} 背面`; lines.push(`${known[key] ? '留' : '!!'} ${key}`); if (!known[key]) wrong.push(`${name}${step} ${spot.name}：没站在殿的正面`); }
      bareYards(city, step, world).forEach((yard) => { const why = bare[`${name}${step} ${yard}`] ?? bare[`${name} ${yard}`]; lines.push(`${why ? '留' : '!!'} ${name}${step} ${yard} 没有主殿`); if (!why) wrong.push(`${name}${step} ${yard}：院里没有主殿`); });
      // 名牌：点哪处就写哪处；走开几步还在原地打转的，不许再写刚才那处的旧话（离开五步就按脚下算）
      const list = sightsOf(city, step, world); const dress = city.walk!.dress; const era = eraOf((Array.isArray(dress) ? dress[step] : dress) ?? 'tang');
      for (const sight of list) {
        const [x, z] = sight.stand; const foot = sight.up ?? world.ground(x, z, world.height(x, z)); const asked = { sight, x, z }; const say = (px: number, use: typeof asked | null) => calledAt(city, step, world, { x: px, z, foot }, { list, asked: use, flying: false, era });
        if (say(x, asked).name !== sight.name || say(x, asked).text !== sight.text && !/^第 /.test(say(x, asked).kind)) named.push(`${name}${step} 点「${sight.name}」写的是「${say(x, asked).name}」`);
        if (say(x + 6, asked).name !== say(x + 6, null).name) named.push(`${name}${step} 离开「${sight.name}」六步还写着它`);
        const twin = list.some((item) => item !== sight && Math.hypot(item.stand[0] - x, item.stand[1] - z) < 3.2); const walked = say(x, null); if (!twin && !walked.kind.startsWith('第 ') && !['屋里', '山顶'].includes(walked.kind) && walked.name !== sight.name) lines.push(`走到 ${name}${step}「${sight.name}」的看点，写的是「${walked.name}」（${walked.kind}）`);
        // 画面正中是哪座，名牌就写哪座：站在看点上原地转一圈，八个方向都查；看点自己朝着看的方向另记一笔。
        const look1 = Math.atan2(sight.face[0] - x, sight.face[1] - z); for (let q = 0; q < 8; q += 1) { const yaw = look1 + (q * Math.PI) / 4; const seen = facingOf(list, world.blocks, { x, z, foot, yaw }); if (!seen) continue; const tell = (way?: number) => calledAt(city, step, world, { x, z, foot, yaw: way }, { list, asked: null, flying: false, era }); const [was, now] = [tell(), tell(yaw)]; if (now.kind.startsWith('第 ') || ['屋里', '山顶'].includes(now.kind)) continue; swept[0] += 1; if (was.name !== seen.name) swept[1] += 1;
          if (!q && seen.name !== sight.name) { swept[2] += 1; lines.push(`正对 ${name}${step}「${sight.name}」的看点，正中先碰到的是「${seen.name}」`); } if (now.name !== seen.name && (q || now.name !== sight.name)) { swept[3] += 1; lines.push(`名牌 ${name}${step}「${sight.name}」转 ${q * 45} 度，正中是「${seen.name}」写的是「${now.name}」`); } }
      }
      if (process.env.GATES) lines.push(`门楼 ${name}${step}：能进的院子 ${world.rooms.sites.filter((one) => one.gate).length} 处`); world.dispose();
    }
    lines.push(`正面 ${name}：看殿的 ${fronts} 处都查过`);
    lines.push(`名牌扫描 ${name}：正中有房子 ${swept[0]} 次，只按远近挑写错 ${swept[1]} 次，看点自己正对着别处 ${swept[2]} 处，改后还写错 ${swept[3]} 次`);
    if (process.env.SPOTS) writeFileSync(process.env.SPOTS, lines.join('\n')); expect(wrong).toEqual([]); expect(named).toEqual([]); expect(swept[3], '名牌和画面正中的房子不是同一座').toBe(0);
  }, 900_000);
});
