/** 查得很勤的两件事先按方块记好：脚下是不是水、站在哪座桥上。只是查得快，答案和一处一处量的一样。找路一次要问几十万回，走动时每帧也问。 */
import type { Point } from './city-model';

/** 方块编号；园子和城都在正负一万六千米以内。 */
const tileAt = (i: number, k: number) => (i + 16384) * 32768 + k + 16384;
/** 岸线两米一格：岸线没从这一格里穿过，整格就都是水或者都是岸，量一次记住；穿过的照 test 老老实实量。rings 是 test 用到的每一圈岸线。六十四格见方一页，用到哪页开哪页。 */
export function byShore(rings: Point[][], test: (x: number, z: number) => boolean) {
  const SIDE = 2; const pages = new Map<number, Uint8Array>(); // 0 没量过，1 岸，2 水，3 有岸线
  let last = NaN; let page: Uint8Array = new Uint8Array(0); const open = (i: number, k: number) => { const id = tileAt(i >> 6, k >> 6); if (id !== last) { last = id; let own = pages.get(id); if (!own) { own = new Uint8Array(4096); pages.set(id, own); } page = own; } return ((i & 63) << 6) + (k & 63); };
  for (const ring of rings) for (let n = 0, m = ring.length - 1; n < ring.length; m = n, n += 1) {
    const [ax, az] = ring[m]; const [bx, bz] = ring[n]; const parts = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(bz - az)) / SIDE));
    for (let q = 0; q < parts; q += 1) { // 长边一截一截地记，不把斜边的整个外框都算上
      const [x0, z0] = [ax + ((bx - ax) * q) / parts, az + ((bz - az) * q) / parts]; const [x1, z1] = [ax + ((bx - ax) * (q + 1)) / parts, az + ((bz - az) * (q + 1)) / parts];
      for (let i = Math.floor((Math.min(x0, x1) - 1e-6) / SIDE); i <= Math.floor((Math.max(x0, x1) + 1e-6) / SIDE); i += 1) for (let k = Math.floor((Math.min(z0, z1) - 1e-6) / SIDE); k <= Math.floor((Math.max(z0, z1) + 1e-6) / SIDE); k += 1) { const at = open(i, k); page[at] = 3; }
    }
  }
  return (x: number, z: number) => { const i = Math.floor(x / SIDE); const k = Math.floor(z / SIDE); const at = open(i, k); if (!page[at]) page[at] = test((i + .5) * SIDE, (k + .5) * SIDE) ? 2 : 1; return page[at] === 3 ? test(x, z) : page[at] === 2; };
}
/** 桥八米一格：每格记着哪几座桥够得着，先后次序不变。桥定好以后再叫。 */
export function byBridge<T extends { x: number; z: number; turn: number; length: number; wide: number }>(bridges: T[]) {
  const SIDE = 8; const near = new Map<number, Array<{ bridge: T; c: number; s: number }>>();
  for (const bridge of bridges) { const [c, s] = [Math.cos(bridge.turn), Math.sin(bridge.turn)]; const [rx, rz] = [Math.abs(c) * bridge.length / 2 + Math.abs(s) * bridge.wide / 2, Math.abs(s) * bridge.length / 2 + Math.abs(c) * bridge.wide / 2];
    for (let i = Math.floor((bridge.x - rx) / SIDE); i <= Math.floor((bridge.x + rx) / SIDE); i += 1) for (let k = Math.floor((bridge.z - rz) / SIDE); k <= Math.floor((bridge.z + rz) / SIDE); k += 1) { const id = tileAt(i, k); const list = near.get(id); if (list) list.push({ bridge, c, s }); else near.set(id, [{ bridge, c, s }]); } }
  return (x: number, z: number): T | undefined => { const list = near.get(tileAt(Math.floor(x / SIDE), Math.floor(z / SIDE))); if (list) for (const { bridge, c, s } of list) { const dx = x - bridge.x; const dz = z - bridge.z; if (Math.abs(dx * c - dz * s) < bridge.length / 2 && Math.abs(dx * s + dz * c) < bridge.wide / 2 - .3) return bridge; } return undefined; };
}
