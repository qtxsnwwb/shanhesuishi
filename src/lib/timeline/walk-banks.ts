/** 湖岸的草地：沿着水边往外铺一圈，宽窄随位置变。城里的湖碰到宫墙就收住；宫苑里的池子（沧池、九洲池）
 *  岸上也留一圈草，院子的砖铺到草边为止，边上砌一道压边砖。多宽、有没有压边都是示意。 */
import type { Point } from './city-model';
import { inRing } from './walk-space';

export type Bank = { ring: Point[]; /** 这片水在哪座宫里头；在宫外就没有。 */ yard?: Point[] };
export function grassyBanks(waters: Point[][], palaces: Point[][]): Bank[] {
  return waters.map((ring) => {
    let area = 0; ring.forEach(([x, z], i) => { const [a, b] = ring[(i + 1) % ring.length]; area += x * b - a * z; }); const out = area > 0 ? 1 : -1; const n = ring.length;
    const yard = palaces.find((one) => ring.every(([x, z]) => inRing(one, x, z))); const shut = (x: number, z: number) => (yard ? !inRing(yard, x, z) : palaces.some((one) => inRing(one, x, z)));
    return { yard, ring: ring.map(([x, z], i): Point => {
      const [p, q] = [ring[(i + n - 1) % n], ring[(i + 1) % n]]; const [tx, tz] = [q[0] - p[0], q[1] - p[1]]; const l = Math.hypot(tx, tz) || 1; const [nx, nz] = [(tz / l) * out, (-tx / l) * out];
      let wide = yard ? 6 + .5 * Math.sin(x * .11 + z * .07) : 9 + 2.6 * Math.sin(x * .11 + z * .07) + 1.4 * Math.sin(x * .31 - z * .23); while (wide > .5 && shut(x + nx * (wide + 1), z + nz * (wide + 1))) wide -= 1;
      return [x + nx * Math.max(0, wide), z + nz * Math.max(0, wide)];
    }) };
  });
}
