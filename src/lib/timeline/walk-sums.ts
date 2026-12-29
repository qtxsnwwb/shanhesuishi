/** 进城时几处算得久、又不碰画面的数：放到后台线程去算（walk-worker.ts），主线程腾出来下载、搭城。 */

/** points 三个一组；list 六个一组（位置、朝向）。每一点按远近收拢周围的朝向，五厘米以外的不算。 */
export function gather(list: Float64Array, points: Float64Array): Float64Array {
  const out = new Float64Array(points.length);
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = [points[i], points[i + 1], points[i + 2]]; let [mx, my, mz] = [0, 0, 0];
    for (let j = 0; j < list.length; j += 6) { const b = list[j + 1] - y; if (b > .048 || b < -.048) continue; const a = list[j] - x; const c = list[j + 2] - z; const far = a * a + b * b + c * c; if (far < .0023) { const g = Math.exp(-far / .000512); mx += list[j + 3] * g; my += list[j + 4] * g; mz += list[j + 5] * g; } }
    out[i] = mx; out[i + 1] = my; out[i + 2] = mz;
  }
  return out;
}

/** 四层深浅，首尾相接，每层 0 到 1 均匀分布：要三成的地方，取大于 0.7 的就是三成。红、绿粗（一张里四大块），蓝细一倍，第四层很碎。 */
export function noiseData(N = 256): Uint8Array {
  const data = new Uint8Array(N * N * 4); let seed = 4177; const luck = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  [4, 4, 8, 32].forEach((base, layer) => {
    const sum = new Float32Array(N * N); let weight = 1;
    for (let cells = base; cells <= 128; cells *= 2, weight *= .52) {
      const grid = Float32Array.from({ length: cells * cells }, luck); const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)];
      for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) { const [u, v] = [(x / N) * cells, (y / N) * cells]; const [i, k] = [Math.floor(u), Math.floor(v)]; const [p, q] = [u - i, v - k]; const [s, t] = [p * p * (3 - 2 * p), q * q * (3 - 2 * q)]; const a = at(i, k) * (1 - s) + at(i + 1, k) * s; const b = at(i, k + 1) * (1 - s) + at(i + 1, k + 1) * s; sum[y * N + x] += (a * (1 - t) + b * t) * weight; }
    }
    const order = Uint32Array.from(sum, (_, i) => i).sort((a, b) => sum[a] - sum[b]); order.forEach((at, i) => { data[at * 4 + layer] = (i / order.length) * 256; });
  });
  return data;
}

export type Ask = { gather: { list: Float64Array; points: Float64Array } } | { noise: true };
export const answer = (ask: Ask) => ('noise' in ask ? noiseData() : gather(ask.gather.list, ask.gather.points));
let worker: Worker | null | undefined; let count = 0; const waiting = new Map<number, (got: Float64Array | Uint8Array | null) => void>();
/** 交给后台线程算；开不了后台线程的就在这里当场算，结果一样。 */
export async function away(ask: Ask): Promise<Float64Array | Uint8Array> {
  if (worker === undefined) {
    try {
      worker = typeof Worker === 'function' ? new Worker(new URL('./walk-worker.ts', import.meta.url), { type: 'module' }) : null;
      if (worker) { worker.onmessage = ({ data }: MessageEvent<{ id: number; got: Float64Array | Uint8Array }>) => { waiting.get(data.id)?.(data.got); waiting.delete(data.id); }; worker.onerror = () => { worker = null; waiting.forEach((done) => done(null)); waiting.clear(); }; }
    } catch { worker = null; }
  }
  const got = worker ? await new Promise<Float64Array | Uint8Array | null>((done) => { count += 1; waiting.set(count, done); const mine = count; setTimeout(() => { if (waiting.delete(mine)) done(null); }, 6000); /* 后台线程没动静，就自己算 */ worker!.postMessage({ id: count, ask }); }) : null; return got ?? answer(ask);
}
