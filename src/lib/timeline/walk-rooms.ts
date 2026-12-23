/** 走近的房子换成能进人的：一户院子、一间铺子、一排厢房。远处仍是成批画的整块房子，走远了再换回去。 */
import * as THREE from 'three';
import { boardLeaf, Chunk, doorPair, furnish, hideSlot, openHouse, place, seeded, type Bay, type Era, type Paint, type Room, type Slot } from './walk-parts';
import type { Block, Blocks, Door } from './walk-space';

/** 一座能进的房子：摆在哪、多大、朝哪、门窗怎么排、屋里摆什么。 */
export type House = { x: number; z: number; w: number; d: number; h: number; turn: number; front: Bay[]; back: Array<Bay | 'plain'>; room: Room; /** 宫里、官署的用红柱格子门；不写是平民的。 */ skin?: Paint };
/** 一处地方：走近时，solids 不再挡路，hide 藏起来，换上能进的房子、断开的院墙和院门。 */
export type Site = {
  x: number; z: number; r: number; solids: Block[]; hide: Slot[]; houses: House[];
  fences: Array<{ x: number; z: number; length: number; turn: number; high: number; draw: boolean }>;
  /** 院门：门扇的颜色照原来的。 */
  gate?: { x: number; z: number; turn: number; color: number };
};
type Live = { group: THREE.Group; blocks: Block[]; doors: Door[] };
export type Rooms = {
  sites: Site[]; /** 走到多近就换、最多同时换几处：手机上少一些。 */ limit: (near: number, most: number) => void; update: (x: number, z: number) => boolean; doors: () => Door[]; doorsOf: (site: Site) => Door[];
  /** 这里是谁家的屋里。 */
  inside: (x: number, z: number) => Room | null;
  open: (site: Site) => void; shut: (site: Site) => void; dispose: () => void;
};

export function makeRooms(blocks: Blocks, era: Era, paints: Record<Paint, THREE.Material>, sites: Site[], fence: (chunk: Chunk, x: number, z: number, length: number, turn: number, high: number) => void): Rooms & { group: THREE.Group } {
  const group = new THREE.Group(); const live = new Map<Site, Live>(); const cells = new Map<string, Site[]>(); const CELL = 24; let last = { x: 1e9, z: 1e9 }; let [near, most] = [15, 12];
  sites.forEach((site) => { const key = `${Math.floor(site.x / CELL)},${Math.floor(site.z / CELL)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key)!.push(site); });
  const open = (site: Site) => {
    if (live.has(site)) return; const chunk = new Chunk(era); const own: Block[] = []; const doors: Door[] = [];
    const add = (...spec: [number, number, number, number, number, number, number]) => { own.push(blocks.add(...spec)); };
    site.solids.forEach((block) => { block.off = true; }); site.hide.forEach((slot) => hideSlot(slot, true));
    site.fences.forEach((item) => { if (item.draw) fence(chunk, item.x, item.z, item.length, item.turn, item.high); add(item.x, item.z, item.length, .5, item.high, item.turn, 0); });
    site.houses.forEach((house, i) => {
      openHouse(chunk, blocks, house.x, house.z, house.w, house.d, house.h, house.turn, house.front, house.back, add, doors, house.skin);
      add(house.x, house.z, house.w * 1.13, house.d * 1.48, house.h * 1.6, house.turn, house.h * 1.09);
      const at = place(house.x, 0, house.z, house.turn); const [c, s] = [Math.cos(house.turn), Math.sin(house.turn)];
      furnish(chunk, house.room, at, 0, house.w, house.d, (lx, lz, w, d, high, low = 0) => add(house.x + lx * c + lz * s, house.z - lx * s + lz * c, w, d, high, house.turn, low), seeded(Math.round(Math.abs(house.x * 37 + house.z * 13)) + i + 11));
    });
    if (site.gate) { // 门楼：两根柱子、一对门扇，屋顶是原来的
      const { x, z, turn, color } = site.gate; const at = place(x, 0, z, turn); const [c, s] = [Math.cos(turn), Math.sin(turn)];
      for (const side of [1, -1] as const) { for (const lz of [.92, -.92]) chunk.put('piece', boardLeaf(1), 'dark', new THREE.Matrix4().multiplyMatrices(at, place(side * 1.35 + .13, 0, lz, 0, .26, 2.62, .2))); chunk.put('piece-wall', boardLeaf(1), era === 'ming' ? 'brick' : 'earth', new THREE.Matrix4().multiplyMatrices(at, place(side * 1.35 + .08, 0, 0, 0, .16, 2.62, 1.8))); add(x + side * 1.35 * c, z - side * 1.35 * s, .3, 1.9, 2.7, turn, 0); }
      chunk.put('piece', boardLeaf(1), 'dark', new THREE.Matrix4().multiplyMatrices(at, place(1.4, 2.02, .4, 0, 2.8, .7, .12)));
      doors.push(doorPair(blocks, new THREE.Matrix4().multiplyMatrices(at, place(0, 0, .4)), [-1.2, 1.2, .02, 2.02], .3, (side, matrix) => [chunk.put(`leaf${side}`, boardLeaf(side), 'tint', new THREE.Matrix4().multiplyMatrices(matrix, new THREE.Matrix4().makeScale(1, 1, .06)), color)]));
      add(x, z, 3.4, 2.8, 3.9, turn, 2.6);
    }
    const built = chunk.build(paints); group.add(built.group); live.set(site, { group: built.group, blocks: [...own, ...doors.map((door) => door.block)], doors });
  };
  const shut = (site: Site) => {
    const one = live.get(site); if (!one) return; live.delete(site); one.blocks.forEach((block) => blocks.remove(block)); site.solids.forEach((block) => { block.off = false; }); site.hide.forEach((slot) => hideSlot(slot, false));
    one.group.traverse((node) => { if (node instanceof THREE.InstancedMesh) node.dispose(); else if (node instanceof THREE.Mesh) node.geometry.dispose(); }); one.group.removeFromParent();
  };
  const far = (site: Site, x: number, z: number) => Math.hypot(site.x - x, site.z - z) - site.r;
  let doorsNow: Door[] = [];
  return {
    group, sites, open, shut, limit: (a, b) => { near = a; most = b; }, doors: () => doorsNow, doorsOf: (site) => live.get(site)?.doors ?? [],
    /** 每帧最多换一处，不让画面顿一下。返回有没有换。 */
    update: (x, z) => {
      if (Math.hypot(x - last.x, z - last.z) < .4) return false;
      for (const site of live.keys()) if (far(site, x, z) > near + 5) { shut(site); doorsNow = [...live.values()].flatMap((one) => one.doors); return true; }
      let [best, gap]: [Site | null, number] = [null, near]; const [i, k] = [Math.floor(x / CELL), Math.floor(z / CELL)];
      for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (const site of cells.get(`${i + a},${k + b}`) ?? []) { const d = far(site, x, z); if (d < gap && !live.has(site)) { best = site; gap = d; } }
      if (best && live.size >= most) { const worst = [...live.keys()].reduce((p, q) => (far(q, x, z) > far(p, x, z) ? q : p)); if (far(worst, x, z) > gap + 2) shut(worst); else best = null; }
      if (!best) { last = { x, z }; return false; }
      open(best); doorsNow = [...live.values()].flatMap((one) => one.doors); return true;
    },
    inside: (x, z) => { for (const site of live.keys()) for (const house of site.houses) { const [dx, dz] = [x - house.x, z - house.z]; const [c, s] = [Math.cos(house.turn), Math.sin(house.turn)]; if (Math.abs(dx * c - dz * s) < house.w / 2 && Math.abs(dx * s + dz * c) < house.d / 2) return house.room; } return null; },
    dispose: () => { [...live.keys()].forEach(shut); group.removeFromParent(); },
  };
}
