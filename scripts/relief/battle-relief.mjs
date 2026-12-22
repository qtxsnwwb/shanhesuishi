/**
 * 战役沙盘的精细地形：每场战役的每个视野（整场一个，拉近的步骤各一个）单独生成一张山体阴影图。
 * 全站共用的 relief.jpg 是全国小比例尺的，沙盘拉近到一两度宽时会糊成色块，这里改用高程瓦片按视野现算。
 *
 * 数据：AWS Terrain Tiles（Terrarium 格式，由 SRTM 等公开高程数据拼成），https://registry.opendata.aws/terrain-tiles/
 * 下载的瓦片存在 .cache/terrain/（不进仓库），重跑时只下缺的。
 *
 * 用法：node scripts/relief/battle-relief.mjs [战役名 …]（不写就全部）
 * 输出：public/data/relief/battles/<战役名>-<序号>.jpg，以及 src/lib/timeline/battle-relief.json（战役名 → 视野 → 图片地址）。
 * 图和沙盘用同一种投影、同一个画幅（battle-map.ts 的 setView），放在沙盘上正好对齐。
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { geoConicEqualArea } from 'd3-geo';
import sharp from 'sharp';

const WIDTH = 900, HEIGHT = 680, MARGIN = 16;   // 与 battle-map.ts 一致
const SCALE = 2;                                  // 出图按两倍画幅，高分屏上也清楚
const OUT_W = WIDTH * SCALE, OUT_H = HEIGHT * SCALE;
const TILE_URL = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const CACHE = '.cache/terrain';
const OUT_DIR = 'public/data/relief/battles';
const MAP_FILE = 'src/lib/timeline/battle-relief.json';

const only = process.argv.slice(2);
const load = (dir) => readdirSync(dir).filter((name) => name.endsWith('.json')).map((name) => JSON.parse(readFileSync(join(dir, name), 'utf8')));
// 山河变迁专题（src/rivers）也用这里生成：整张图一个视野，局部放大图各一个，当成「步骤」处理。
const rivers = load('src/rivers').map((topic) => ({ name: topic.name, upright: topic.kind === 'city', view: topic.view, phases: [...topic.stages.filter((stage) => stage.view), ...topic.details, ...(topic.overlayView ? [{ view: topic.overlayView }] : [])] }));
const battles = [...load('src/battles'), ...rivers]
  .filter((battle) => !only.length || only.includes(battle.name));

const viewKey = (view) => `${view.west},${view.south},${view.east},${view.north}`;
const projectionFor = (view, upright) => {
  const { west, south, east, north } = view;
  const box = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[west, south], [west, north], [east, north], [east, south], [west, south]]] } };
  return geoConicEqualArea().parallels([25, 47]).rotate([upright ? -(west + east) / 2 : -105, 0])
    .fitExtent([[MARGIN * SCALE, MARGIN * SCALE], [OUT_W - MARGIN * SCALE, OUT_H - MARGIN * SCALE]], box);
};

/* ---------- 高程瓦片（Web 墨卡托） ---------- */
const lonToX = (lon, z) => ((lon + 180) / 360) * 256 * 2 ** z;
const latToY = (lat, z) => {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 256 * 2 ** z;
};
const tiles = new Map();
async function loadTile(z, x, y) {
  const key = `${z}/${x}/${y}`;
  if (tiles.has(key)) return tiles.get(key);
  const file = join(CACHE, `${z}`, `${x}`, `${y}.png`);
  if (!existsSync(file)) {
    mkdirSync(join(CACHE, `${z}`, `${x}`), { recursive: true });
    let lastError;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const response = await fetch(TILE_URL(z, x, y));
        if (!response.ok) throw new Error(`${response.status} ${key}`);
        writeFileSync(file, Buffer.from(await response.arrayBuffer()));
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
      }
    }
    if (lastError) throw lastError;
  }
  const { data } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // Terrarium：高程（米）= R×256 + G + B/256 − 32768。海面以下一律当 0（沙盘的海由海岸线画）。
  const heights = new Float32Array(256 * 256);
  for (let i = 0; i < heights.length; i++) heights[i] = Math.max(0, data[i * 3] * 256 + data[i * 3 + 1] + data[i * 3 + 2] / 256 - 32768);
  tiles.set(key, heights);
  return heights;
}

async function render(battle, view, index) {
  const projection = projectionFor(view, battle.upright);
  // 画幅四边反算经纬度范围，决定取哪一级瓦片、取哪些。
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (let i = 0; i <= 20; i++) {
    for (const [u, v] of [[(OUT_W * i) / 20, 0], [(OUT_W * i) / 20, OUT_H], [0, (OUT_H * i) / 20], [OUT_W, (OUT_H * i) / 20]]) {
      const [lon, lat] = projection.invert([u, v]);
      west = Math.min(west, lon); east = Math.max(east, lon); south = Math.min(south, lat); north = Math.max(north, lat);
    }
  }
  // 每个输出像素对应约一个瓦片像素；瓦片数太多时降一级。
  let z = Math.min(12, Math.max(4, Math.ceil(Math.log2((360 * OUT_W) / (256 * (east - west))))));
  const range = (zoom) => ({
    x0: Math.floor(lonToX(west, zoom) / 256), x1: Math.floor(lonToX(east, zoom) / 256),
    y0: Math.floor(latToY(north, zoom) / 256), y1: Math.floor(latToY(south, zoom) / 256),
  });
  while (z > 4) {
    const r = range(z);
    if ((r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1) <= 120) break;
    z -= 1;
  }
  const r = range(z);
  for (let x = r.x0; x <= r.x1; x++) for (let y = r.y0; y <= r.y1; y++) await loadTile(z, x, y);
  const heightAt = (px, py) => {
    const tx = Math.floor(px / 256), ty = Math.floor(py / 256);
    const tile = tiles.get(`${z}/${tx}/${ty}`);
    if (!tile) return 0;
    return tile[Math.min(255, Math.floor(py - ty * 256)) * 256 + Math.min(255, Math.floor(px - tx * 256))];
  };
  const sample = (lon, lat) => {
    const px = lonToX(lon, z) - 0.5, py = latToY(lat, z) - 0.5;
    const x = Math.floor(px), y = Math.floor(py), fx = px - x, fy = py - y;
    return (heightAt(x, y) * (1 - fx) + heightAt(x + 1, y) * fx) * (1 - fy) + (heightAt(x, y + 1) * (1 - fx) + heightAt(x + 1, y + 1) * fx) * fy;
  };

  // 逐像素取高程，再按西北光照算山体阴影（Horn 算法）。
  const elevation = new Float32Array(OUT_W * OUT_H);
  for (let v = 0; v < OUT_H; v++) {
    for (let u = 0; u < OUT_W; u++) {
      const coords = projection.invert([u + 0.5, v + 0.5]);
      elevation[v * OUT_W + u] = coords ? sample(coords[0], coords[1]) : 0;
    }
  }
  // 一个像素多少米：画幅中线上相邻像素的地面距离。
  const [lonA, latA] = projection.invert([OUT_W / 2, OUT_H / 2]);
  const [lonB] = projection.invert([OUT_W / 2 + 100, OUT_H / 2]);
  const metersPerPixel = Math.abs(lonB - lonA) * 111320 * Math.cos((latA * Math.PI) / 180) / 100;
  // 视野越大，起伏在画面上越不显，适当夸大高差。
  const exaggeration = Math.min(4, Math.max(1.5, metersPerPixel / 60));
  // 光从西北来（方位角 315°），换成数学角度 360 − 315 + 90 = 135°。
  const zenith = (45 * Math.PI) / 180, azimuth = (135 * Math.PI) / 180;
  const flat = Math.cos(zenith);
  const GAIN = 1.25, FLOOR = 55;
  const out = Buffer.alloc(OUT_W * OUT_H, 255);
  const e = (u, v) => elevation[Math.min(OUT_H - 1, Math.max(0, v)) * OUT_W + Math.min(OUT_W - 1, Math.max(0, u))];
  for (let v = 0; v < OUT_H; v++) {
    for (let u = 0; u < OUT_W; u++) {
      const a = e(u - 1, v - 1), b = e(u, v - 1), c = e(u + 1, v - 1), d = e(u - 1, v), f = e(u + 1, v), g = e(u - 1, v + 1), h = e(u, v + 1), i = e(u + 1, v + 1);
      const dzdx = ((c + 2 * f + i) - (a + 2 * d + g)) / (8 * metersPerPixel) * exaggeration;
      const dzdy = ((g + 2 * h + i) - (a + 2 * b + c)) / (8 * metersPerPixel) * exaggeration;
      const slope = Math.atan(Math.hypot(dzdx, dzdy));
      const aspect = Math.atan2(dzdy, -dzdx);
      const shade = Math.cos(zenith) * Math.cos(slope) + Math.sin(zenith) * Math.sin(slope) * Math.cos(azimuth - aspect);
      // 只画背光的一面：平地、向光坡为白（叠加时不改底色）。
      if (shade < flat) out[v * OUT_W + u] = Math.max(FLOOR, Math.round(255 - (flat - shade) * 255 * GAIN));
    }
  }
  const name = `${battle.name}-${index}.jpg`;
  await sharp(out, { raw: { width: OUT_W, height: OUT_H, channels: 1 } }).jpeg({ quality: 70, progressive: true, mozjpeg: true }).toFile(join(OUT_DIR, name));
  return { name, z };
}

mkdirSync(OUT_DIR, { recursive: true });
const map = existsSync(MAP_FILE) ? JSON.parse(readFileSync(MAP_FILE, 'utf8')) : {};
for (const battle of battles) {
  const views = [battle.view, ...battle.phases.map((phase) => phase.view).filter(Boolean)];
  const unique = [...new Map(views.map((view) => [viewKey(view), view])).values()];
  map[battle.name] = {};
  for (const [index, view] of unique.entries()) {
    const { name, z } = await render(battle, view, index);
    map[battle.name][viewKey(view)] = `/data/relief/battles/${name}`;
    console.log(`${battle.name} 视野 ${index}（${(view.east - view.west).toFixed(1)}° 宽，瓦片 ${z} 级）`);
  }
}
// 写回前重读一次再合并：几个进程同时为不同战役生成时，互相不会覆盖掉对方的条目。
const latest = existsSync(MAP_FILE) ? JSON.parse(readFileSync(MAP_FILE, 'utf8')) : {};
battles.forEach((battle) => { latest[battle.name] = map[battle.name]; });
const sorted = Object.fromEntries(Object.keys(latest).sort().map((key) => [key, latest[key]]));
writeFileSync(MAP_FILE, `${JSON.stringify(sorted, null, 1)}\n`);
