/** 各种舆图（战役沙盘、山河变迁）共用的画图小工具：建 SVG 元素、视野换投影、平滑曲线、全国地形图的摆放。 */
import { geoConicEqualArea } from 'd3-geo';
import reliefMeta from './relief.json';

export { geoConicEqualArea };
export type MapView = { west: number; south: number; east: number; north: number };
const SVG = 'http://www.w3.org/2000/svg';

export const element = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number> = {}) => {
  const node = document.createElementNS(SVG, name);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
  return node;
};
export const text = (content: string, attrs: Record<string, string | number>) => {
  const node = element('text', attrs);
  node.textContent = content;
  return node;
};

/** 过几个点的平滑曲线（Catmull-Rom 换成三次贝塞尔）；只有两点时稍微拱一点，像手画的箭头。 */
export function smoothPath(points: Array<[number, number]>): string {
  if (points.length === 2) {
    const [[x1, y1], [x2, y2]] = points;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const bend = 0.12;
    return `M${x1},${y1} Q${(mx - (y2 - y1) * bend).toFixed(1)},${(my + (x2 - x1) * bend).toFixed(1)} ${x2},${y2}`;
  }
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x0, y0] = points[Math.max(0, i - 1)];
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const [x3, y3] = points[Math.min(points.length - 1, i + 2)];
    const c1 = [x1 + (x2 - x0) / 6, y1 + (y2 - y0) / 6];
    const c2 = [x2 - (x3 - x1) / 6, y2 - (y3 - y1) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${x2},${y2}`;
  }
  return d;
}

/** 让视野正好放进画幅的投影（四边各留 16）。battle-relief.mjs 生成地形图用的是同一套，改一处要改两处。
 * upright：城址图用，中央经线取视野正中，让正北朝上；全国通用的 105 度线会让偏东的城斜 7 到 9 度。 */
export function viewProjection({ west, south, east, north }: MapView, width: number, height: number, upright = false) {
  // 顺时针：左下、左上、右上、右下。
  const box = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[west, south], [west, north], [east, north], [east, south], [west, south]]] } };
  return geoConicEqualArea().parallels([25, 47]).rotate([upright ? -(west + east) / 2 : -105, 0])
    .fitExtent([[16, 16], [width - 16, height - 16]], box as never).clipExtent([[0, 0], [width, height]]);
}

/** 全国小比例尺地形图在这个投影里该摆的位置（同一种投影只差缩放和平移）。 */
export function nationalRelief(projection: ReturnType<typeof viewProjection>) {
  const ratio = projection.scale() / reliefMeta.scale;
  const [tx, ty] = projection.translate();
  const [rx, ry] = reliefMeta.translate;
  const [x0, y0, x1, y1] = reliefMeta.bounds;
  return {
    href: '/data/relief.jpg', preserveAspectRatio: 'none',
    x: ((x0 - rx) * ratio + tx).toFixed(1), y: ((y0 - ry) * ratio + ty).toFixed(1),
    width: ((x1 - x0) * ratio).toFixed(1), height: ((y1 - y0) * ratio).toFixed(1),
  };
}
