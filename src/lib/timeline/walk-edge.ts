/** 石台、台阶的边：人和它们保持一个身子的距离，腿不蹭进石头里（墙和柱子另有一套，在 walk-space.ts 的 push 里）。
 *  只管「再往里凑」的那一步：已经站在边上的人不推开，往外走、顺着边走都放行，所以不会把人弹走，也不会卡住。 */
/** 一块石台，或一段台阶（ramp 是台阶朝哪边下去）；y 是台面多高。 */
export type Deck = { x0: number; z0: number; x1: number; z1: number; y: number; ramp?: 'n' | 's' };
/** 离边多远算挨着，和离墙的半径一样；高低差多少算一道边；栏杆立在台面边上往里两拃的地方。 */
const BODY = .42; const DROP = .45; const RAIL = .2; const REACH = .7; const RING = .07;
/** 台子和台阶按米数摆，中间可能留着一两厘米的缝，不算边。 */
const SEAM = .03;
const WAYS = Array.from({ length: 12 }, (_, i) => [Math.sin((i * Math.PI) / 6), Math.cos((i * Math.PI) / 6)] as const);
const within = (deck: Deck, x: number, z: number, pad = 0) => x >= deck.x0 - pad && x <= deck.x1 + pad && z >= deck.z0 - pad && z <= deck.z1 + pad;
const topOf = (deck: Deck, z: number) => (deck.ramp ? deck.y * (deck.ramp === 's' ? (deck.z1 - z) / (deck.z1 - deck.z0) : (z - deck.z0) / (deck.z1 - deck.z0)) : deck.y);

/** 返回一个函数：从 (x0, z0) 挪到 (x1, z1) 是不是又往石头边上凑了。feet 是脚的高度，跳得够高就不拦。 */
export function rimOf(decks: Deck[], body = BODY) {
  const level = (list: Deck[], x: number, z: number) => { let best = 0; let ramp = false; for (const deck of list) if (within(deck, x, z, SEAM)) { const top = Math.min(deck.y, Math.max(0, topOf(deck, z))); if (top > best) { best = top; ramp = Boolean(deck.ramp); } } return { best, ramp }; };
  /** 这一点离最近的一道边还有多远；附近没有是无穷。 */
  const gap = (x: number, z: number, feet?: number) => {
    const list = decks.filter((deck) => within(deck, x, z, REACH)); if (!list.length) return Infinity; const here = level(list, x, z); let best = Infinity; const over = (top: number) => feet !== undefined && feet > top + .7;
    // 台阶两边的斜石：矮的那头也不能横着穿过去
    for (const deck of list) if (deck.ramp && z > deck.z0 && z < deck.z1 && !over(Math.max(here.best, topOf(deck, z)))) best = Math.min(best, Math.abs(x - deck.x0), Math.abs(x - deck.x1));
    if (list.some((deck) => x < deck.x0 + REACH || x > deck.x1 - REACH || z < deck.z0 + REACH || z > deck.z1 - REACH)) {
      const rail = here.best > 0 && !here.ramp && !list.some((deck) => deck.ramp) ? RAIL : 0; // 台阶口那一段没有栏杆
      for (let r = RING; r <= body + rail + 1e-6 && r - rail < best; r += RING) for (const [s, c] of WAYS) { const there = level(list, x + s * r, z + c * r).best; if (Math.abs(there - here.best) > DROP && !over(Math.max(there, here.best))) best = Math.min(best, there > here.best ? r : r - rail); }
    }
    return best;
  };
  return (x0: number, z0: number, x1: number, z1: number, feet?: number) => { if (!decks.length) return false; const next = gap(x1, z1, feet); return next < body && next < gap(x0, z0, feet) - 1e-6; };
}
