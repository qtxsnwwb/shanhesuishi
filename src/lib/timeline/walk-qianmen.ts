/** 清代前门大街、大栅栏、东四大市街：两边铺面一间挨一间，把二十多米宽的空地挤成十来米的街，再被摊棚占掉一截。
 *  铺面、幌子、招牌的样子在 scripts/walk/blender/marks_beijing_qing3.py，只存几种，这里沿街排开、并成一段一段的，远了换粗的。
 *  铺子贴着两边的市场地块盖，胡同口留空（栅栏立在那里）。街边的布棚摊子用现成的小件。 */
import type { Job } from './walk-grow';
import * as THREE from 'three';
import type { City } from './city-model';
import { isLive } from './city-model';
import { markPieces, markSolids, markSkin } from './walk-marks';
import { place, type Chunk, type Paint } from './walk-parts';
import { luckAt, setProp } from './walk-props';
import { merge } from './walk-marks-stamp';
import { SHRINK, type Blocks } from './walk-space';

type Front = [x: number, z: number, turn: number];
type Tools = { group: THREE.Group; blocks: Blocks; paints: Record<Paint, THREE.Material>; plot: (x: number, z: number) => Chunk; lamps: Array<[number, number, number, number]>; small: boolean; /** 分块搭城的队，见 walk-grow.ts。 */ later?: (job: Job) => void };
/** 一家铺子：铺面样子、门脸多宽、做什么买卖（决定幌子和招牌）。 */
const SHOPS = [['铺冲天甲', 7.6, '布'], ['铺平顶甲', 6.4, '靴'], ['铺两层甲', 8.4, '茶'], ['铺小铺甲', 4.6, '酒'], ['铺冲天乙', 7.6, '药'], ['铺平顶乙', 6.4, '钱'], ['铺两层乙', 8.4, '饭'], ['铺小铺乙', 4.6, '帽']] as const;
/** 街面离中轴多远。 */
const EDGE = 5.1;

type Row = NonNullable<NonNullable<City['walk']>['rows']>[number];
const rowsOf = (city: City, step: number): Row[] => (city.walk?.rows ?? []).filter((row) => isLive(row, step));
/** 这块地的一条边上有没有排好的铺面：有的话整条边都做成铺子，免得一半铺面一半院墙。box 是街景米。 */
export const besideRow = (city: City, step: number) => { const rows = rowsOf(city, step); return (x: number, z: number, along: 'x' | 'z', half: number) => rows.some((row) => { const flat = row.y !== undefined; if (flat !== (along === 'x')) return false; const [mid, from, to] = [(row.y ?? row.x)! / SHRINK, row.span[0] / SHRINK, row.span[1] / SHRINK]; const [a, b] = flat ? [z, x] : [x, z]; return Math.abs(a - mid) < 9 && b + half > from && b - half < to; }); };

/** 沿着写在 walk.rows 里的几段排铺子，回来的是每家门口的位置，人和伙计认它；named 是能挂店名的。 */
export function rowShops(city: City, step: number, { group, blocks, paints, plot, lamps, small, later }: Tools): { fronts: Front[]; named: Front[] } {
  const rows = rowsOf(city, step); const fronts: Front[] = []; const named: Front[] = []; if (!rows.length || !markPieces(SHOPS[0][0]).length) return { fronts, named };
  rows.forEach((row, r) => {
    const flat = row.y !== undefined; const [mid, from, to] = [(row.y ?? row.x)! / SHRINK, row.span[0] / SHRINK, row.span[1] / SHRINK]; const edge = row.edge ?? EDGE; const busy = row.stalls ?? .52;
    if (row.bare) { // 山墙根底下一溜布棚摊子
      const n = Math.max(1, Math.floor((to - from) / 3)); for (const side of row.side ? [row.side] : [1, -1]) for (let q = 0; q < n; q += 1) { const along = (from + to) / 2 + (q - (n - 1) / 2) * 3; const out = mid - side * (edge - .75); const [bx, bz] = flat ? [along, out] : [out, along]; const way = flat ? (side > 0 ? 0 : Math.PI) : side * (Math.PI / 2); const chunk = plot(bx, bz); setProp(chunk, 'booth', place(bx, 0, bz, way)); setProp(chunk, ['wares-food', 'wares-sundry', 'wares-pottery'][Math.floor(luckAt(bx, bz) * 3)], place(bx, .757, bz, way)); blocks.add(bx, bz, 2.8, 1.1, .9, way); fronts.push([bx + Math.sin(way) * .6, bz + Math.cos(way) * .6, way]); }
      return;
    }
    for (const side of row.side ? [row.side] : [1, -1]) {
      const [x, turn] = [mid - side * edge, flat ? (side > 0 ? 0 : Math.PI) : side * (Math.PI / 2)]; const picked: Array<(typeof SHOPS)[number]> = []; let long = 0; let last = Math.floor(luckAt(x, from, 2) * SHOPS.length);
      while (long < to - from - 3) { last = (last + 1 + Math.floor(luckAt(x, from + long, 3) * 3)) % SHOPS.length; const left = to - from - long; const one = SHOPS[last][1] <= left + 1.4 ? SHOPS[last] : SHOPS[3 + 4 * (last % 2)]; if (one[1] > left + 1.4) break; picked.push(one); long += one[1] + .06; }
      const stretch = Math.min(1.14, (to - from) / long); const centre = (from + to) / 2; const lod = new THREE.LOD(); lod.position.set(flat ? centre : x, 0, flat ? x : centre); const near = new Map<string, number[]>(); let at = centre - (long * stretch) / 2;
      const add = (part: string, z: number, sx = 1, y = 0) => { if (!near.has(part)) near.set(part, []); near.get(part)!.push(flat ? Math.round((z - centre) * 200) : 0, Math.round(y * 200), flat ? 0 : Math.round((z - centre) * 200), Math.round(turn * 2000), Math.round(sx * 500), 500, 500); };
      picked.forEach(([part, wide, trade], i) => {
        const w = wide * stretch; const z = at + w / 2; at += w + .06 * stretch; add(part, z, stretch);
        // 幌子挂在一头，招牌立在另一头，左右错开。
        const flip = luckAt(x, z, 5) < .5 ? 1 : -1; add(`幌${trade}`, z + flip * w * .3); if (trade !== '饭' && (i % 3 !== 2 || w > 7)) add(`招${trade}`, z - flip * w * .47);
        const spot = (lx: number, lz: number) => (flat ? [z + side * lx, x + side * lz] : [x + side * lz, z - side * lx]) as readonly [number, number];
        markSolids(part).forEach((item) => { if (!item.box) return; const [lx, lz, bw, bd] = item.box; blocks.add(...spot(lx * stretch, lz), bw * stretch, bd, item.top, turn, item.low ?? 0, false); });
        fronts.push([...spot(0, .7), turn]); if (flat) named.push([...spot(0, .7), turn]); if (luckAt(z, x, 6) < .7) lamps.push([...lampAt(spot(w * .22, .8)), 1]);
        // 两家里有一家门前支摊子；摊子靠铺子，街心留给车马。
        if (luckAt(x, z, 7) < busy) { const n = w > 6 && !flat ? 2 : 1; for (let q = 0; q < n; q += 1) { const [bx, bz] = spot((q - (n - 1) / 2) * 3 + (n > 1 ? 0 : -w * .18), 1.75); const chunk = plot(bx, bz); setProp(chunk, 'booth', place(bx, 0, bz, turn)); setProp(chunk, ['wares-pottery', 'wares-food', 'wares-sundry'][Math.floor(luckAt(bx, bz) * 3)], place(bx, .757, bz, turn)); blocks.add(bx, bz, 2.8, 1.1, .9, turn); fronts.push([...spot((q - (n - 1) / 2) * 3 + (n > 1 ? 0 : -w * .18), 2.35), turn]); /* 摊子前也围人 */ } }
        else for (let q = 0; q < 3; q += 1) { const lx = (luckAt(z, q, 8) - .5) * w * .8; const [gx, gz] = spot(lx, .45 + luckAt(z, q, 9) * .3); setProp(plot(gx, gz), ['jar', 'vat', 'sack-pile', 'sack-open', 'basket-fruit', 'basket-greens'][Math.floor(luckAt(gx, gz, 3) * 6)], place(gx, 0, gz, turn + q)); }
      });
      const level = (tail: string, far: number) => {
        const byPaint = new Map<Paint, Array<{ shape: THREE.BufferGeometry; color: [number, number, number] | null; at: number[] }>>(); near.forEach((list, part) => markPieces(part + tail).forEach(({ paint, shape }) => { if (!byPaint.has(paint)) byPaint.set(paint, []); byPaint.get(paint)!.push({ shape, color: null, at: list }); }));
        const one = new THREE.Group(); if (!byPaint.size) return; lod.addLevel(one, far, .06);
        /** 一溜铺面并成几整块，形状要一点一点摆：细的那份分块搭的时候再做。 */ const fill = () => { byPaint.forEach((chunks, paint) => { const shape = merge(chunks); shape.userData.kit = false; const mesh = new THREE.Mesh(shape, markSkin(paint, paints, Boolean(shape.attributes.color))); mesh.castShadow = mesh.receiveShadow = true; one.add(mesh); }); one.updateMatrixWorld(true); };
        if (later && !tail) later({ x: lod.position.x, z: lod.position.z, r: (to - from) / 2, big: false, make: fill }); else fill();
      };
      level('', 0); level('~far', small ? 55 : 85); lod.updateMatrixWorld(true); lod.name = `铺面${r}${side}`; group.add(lod);
    }
  });
  return { fronts, named };
}
const lampAt = ([x, z]: readonly [number, number]): [number, number, number] => [x, 2.75, z];
