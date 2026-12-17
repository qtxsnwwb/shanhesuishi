/**
 * 地形晕渲第二步：把 crop.py 裁出的经纬度格网，按舆图用的投影（圆锥等积，标准纬线 25°、47°，中央经线 105°E）
 * 逐像素重投影成一张阴影图：平地为白（叠加时不改变底色），背光坡按阴影深浅变暗。
 *
 * 用法：node scripts/relief/project.mjs <crop 目录>
 * 输出 <crop 目录>/relief.raw（灰度字节）和 src/lib/timeline/relief.json（图在参考投影里的位置，页面据此对齐）。
 * 第三步：python scripts/relief/encode.py <crop 目录> 存成 public/data/relief.jpg。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { geoConicEqualArea } from 'd3-geo';

const dir = process.argv[2];
const meta = JSON.parse(readFileSync(join(dir, 'crop.json'), 'utf8'));
const grid = readFileSync(join(dir, 'crop.raw'));

// 与 history-map.ts 的 projectionFor、VIEW_BOX 保持一致。
const VIEW_BOX = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[73, 18], [73, 53], [135, 53], [135, 18], [73, 18]]] } };
const reference = geoConicEqualArea().parallels([25, 47]).rotate([-105, 0]).fitSize([1000, 1000], VIEW_BOX);

// 图要覆盖的范围：比默认视野大一圈，地图拖动、放大后边上也有地形。
const WEST = 58, EAST = 148, SOUTH = 4, NORTH = 58;
let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
for (let lon = WEST; lon <= EAST; lon += 0.25) for (const lat of [SOUTH, NORTH]) extend(lon, lat);
for (let lat = SOUTH; lat <= NORTH; lat += 0.25) for (const lon of [WEST, EAST]) extend(lon, lat);
function extend(lon, lat) {
  const [x, y] = reference([lon, lat]);
  x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
}

const width = 1800;
const height = Math.round((width * (y1 - y0)) / (x1 - x0));
const sx = (x1 - x0) / width;
const sy = (y1 - y0) / height;

/** 双线性取样，出了格网返回 null。 */
const sample = (lon, lat) => {
  const col = (lon - meta.west) / meta.step - 0.5;
  const row = (meta.north - lat) / meta.step - 0.5;
  if (col < 0 || row < 0 || col >= meta.width - 1 || row >= meta.height - 1) return null;
  const c = Math.floor(col), r = Math.floor(row), fc = col - c, fr = row - r;
  const at = (rr, cc) => grid[rr * meta.width + cc];
  return (at(r, c) * (1 - fc) + at(r, c + 1) * fc) * (1 - fr) + (at(r + 1, c) * (1 - fc) + at(r + 1, c + 1) * fc) * fr;
};

// 平地的灰度：取整幅格网最常见的值（海面、平原都是这个值）。
const histogram = new Array(256).fill(0);
grid.forEach((value) => { histogram[value] += 1; });
const flat = histogram.indexOf(Math.max(...histogram));

const GAIN = 1.7;      // 阴影加深的倍数
const FLOOR = 70;      // 最暗不低于这个值，免得山区发黑
const out = Buffer.alloc(width * height, 255);
for (let v = 0; v < height; v++) {
  for (let u = 0; u < width; u++) {
    const coords = reference.invert([x0 + (u + 0.5) * sx, y0 + (v + 0.5) * sy]);
    if (!coords) continue;
    const value = sample(coords[0], coords[1]);
    if (value === null || value >= flat) continue;
    out[v * width + u] = Math.max(FLOOR, Math.round(255 - (flat - value) * GAIN));
  }
}
writeFileSync(join(dir, 'relief.raw'), out);
writeFileSync(join(dir, 'relief.json'), JSON.stringify({ width, height }));
writeFileSync('src/lib/timeline/relief.json', `${JSON.stringify({
  scale: reference.scale(),
  translate: reference.translate(),
  bounds: [x0, y0, x1, y1].map((value) => Math.round(value * 100) / 100),
}, null, 2)}\n`);
console.log(`平地灰度 ${flat}，输出 ${width}×${height}`);
