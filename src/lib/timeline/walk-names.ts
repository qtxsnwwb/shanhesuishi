/** 登高时名字牌怎么排：不挤的就挂在自己屋顶上头；挤成一团的分到左右两边，按远近上下排开，各拉一根线回屋顶，线和线、线和牌子都不相交。 */
export type Name = { /** 屋顶在画面上的位置。 */ x: number; y: number; /** 牌子半宽。 */ half: number };
export type Placed = { x: number; y: number; /** 引线从牌子哪一边出去：-1 左，1 右，0 不用线。 */ from: -1 | 0 | 1 };
const TALL = 30; const LIFT = 22; const ROW = 32;

export function layNames(names: Name[], top: number, wide: number): Array<Placed | null> {
  const out: Array<Placed | null> = names.map(() => null); const over = (a: Placed, i: number, b: Placed, k: number) => Math.abs(a.x - b.x) < names[i].half + names[k].half + 8 && Math.abs(a.y - b.y) < TALL;
  const home = names.map(({ x, y }): Placed => ({ x, y: y - LIFT, from: 0 })); /** 自己的牌子盖住了别人的屋顶，也算挤。 */ const covers = (i: number, k: number) => Math.abs(names[k].x - home[i].x) < names[i].half && Math.abs(names[k].y - home[i].y) < 17; const root = names.map((_, i) => i); const find = (i: number): number => (root[i] === i ? i : find(root[i]));
  names.forEach((_, i) => names.forEach((_other, k) => { if (k > i && (over(home[i], i, home[k], k) || covers(i, k) || covers(k, i))) root[find(k)] = find(i); }));
  const groups = new Map<number, number[]>(); names.forEach((_, i) => { const key = find(i); if (!groups.has(key)) groups.set(key, []); groups.get(key)!.push(i); });
  const crowds = [...groups.values()].filter((list) => list.length > 1); [...groups.values()].forEach((list) => { if (list.length === 1 && home[list[0]].y > top) out[list[0]] = home[list[0]]; });
  crowds.forEach((list) => {
    const mid = list.reduce((sum, i) => sum + names[i].x, 0) / list.length; const spread = Math.max(...list.map((i) => Math.abs(names[i].x - mid))); const order = [...list].sort((a, b) => names[a].y - names[b].y || a - b); const sides: Record<string, number[]> = { '1': [], '-1': [] };
    const xs = list.map((i) => names[i].x).sort((a, b) => a - b); const half = xs[Math.floor(xs.length / 2)]; /* 屋顶偏左的往左、偏右的往右，正中的补人少的一边：左右的线就不会交叉 */ order.filter((i) => Math.abs(names[i].x - half) >= 1).forEach((i) => sides[names[i].x > half ? 1 : -1].push(i)); order.filter((i) => Math.abs(names[i].x - half) < 1).forEach((i) => sides[sides['1'].length <= sides['-1'].length ? 1 : -1].push(i)); for (const side of [1, -1]) sides[side].sort((a, b) => names[a].y - names[b].y || a - b);
    for (const side of [1, -1] as const) {
      let low = Infinity; // 从最近的（画面上最低的）往上排
      [...sides[side]].reverse().forEach((i) => {
        const x = mid + side * (Math.min(spread, 60) + 34 + names[i].half); let y = Math.min(names[i].y - 14, low - ROW); const spot = (): Placed => ({ x, y, from: side === 1 ? -1 : 1 });
        for (let n = 0; n < 12 && out.some((other, k) => other && over(spot(), i, other, k)); n += 1) y -= 8;
        if (y < top || x - names[i].half < 8 || x + names[i].half > wide - 8) return; low = y; out[i] = spot();
      });
      // 同一边还有交叉的，两块牌子对调高低。
      const mine = sides[side].filter((i) => out[i]); const gate = (i: number) => out[i]!.x + out[i]!.from * names[i].half; const past = (i: number, k: number) => { const turn = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); const [a, b] = [out[i]!, out[k]!]; return turn(gate(i), a.y, names[i].x, names[i].y, gate(k), b.y) * turn(gate(i), a.y, names[i].x, names[i].y, names[k].x, names[k].y) < 0 && turn(gate(k), b.y, names[k].x, names[k].y, gate(i), a.y) * turn(gate(k), b.y, names[k].x, names[k].y, names[i].x, names[i].y) < 0; };
      for (let n = 0; n < 6; n += 1) mine.forEach((i, a) => mine.slice(a + 1).forEach((k) => { if (past(i, k)) { const y = out[i]!.y; out[i]!.y = out[k]!.y; out[k]!.y = y; } }));
    }
  });
  return out;
}

/** 从 from 朝 dir 看出去，视线穿不穿过这个转了向的方框。 */
export function throughBox({ x, z, turn, min, max }: { x: number; z: number; turn: number; min: number[]; max: number[] }, from: [number, number, number], dir: [number, number, number]) {
  const [s, c] = [Math.sin(turn), Math.cos(turn)]; const own = (a: number, b: number) => [a * c - b * s, a * s + b * c]; const [px, pz] = own(from[0] - x, from[2] - z); const [dx, dz] = own(dir[0], dir[2]); const [p, d] = [[px, from[1], pz], [dx, dir[1], dz]]; let [near, far] = [0, Infinity];
  for (let i = 0; i < 3; i += 1) { if (Math.abs(d[i]) < 1e-9) { if (p[i] < min[i] || p[i] > max[i]) return false; continue; } const [a, b] = [(min[i] - p[i]) / d[i], (max[i] - p[i]) / d[i]]; near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b)); }
  return near <= far;
}
