// 从 Natural Earth 1:1000 万数据（公有领域）提取东亚的细河流与湖泊，写到 public/geo/：
//   rivers-detail.json：比 rivers.json 细，含淮河、渭水等，战役沙盘用；
//   lakes.json：鄱阳湖、洞庭湖、太湖、洪泽湖等，舆图和沙盘都用。
// 用法：node scripts/geo/extract.mjs <解压目录>
//   解压目录里要有 ne_10m_rivers_lake_centerlines/ 和 ne_10m_lakes/
//   （下载自 https://naciscdn.org/naturalearth/10m/physical/ 同名压缩包）
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as shapefile from 'shapefile';

const dir = process.argv[2];
const BOX = { west: 73, east: 136, south: 18, north: 54 };
const round = (n) => Math.round(n * 100) / 100;
const inBox = ([lon, lat]) => lon >= BOX.west && lon <= BOX.east && lat >= BOX.south && lat <= BOX.north;

/** 坐标保留两位小数（约一公里），去掉连续重复的点；整条都在范围外的去掉。 */
function tidyLine(line) {
  const out = [];
  for (const [lon, lat] of line) {
    const point = [round(lon), round(lat)];
    const last = out[out.length - 1];
    if (!last || last[0] !== point[0] || last[1] !== point[1]) out.push(point);
  }
  return out.length >= 2 && out.some(inBox) ? out : null;
}

async function read(file, keep, kind) {
  const source = await shapefile.open(file, undefined, { encoding: 'utf-8' });
  const features = [];
  for (let result = await source.read(); !result.done; result = await source.read()) {
    const feature = result.value;
    if (!keep(feature.properties)) continue;
    const g = feature.geometry;
    if (!g) continue;
    let geometry = null;
    if (g.type === 'LineString' || g.type === 'MultiLineString') {
      const lines = (g.type === 'LineString' ? [g.coordinates] : g.coordinates).map(tidyLine).filter(Boolean);
      if (lines.length) geometry = { type: 'MultiLineString', coordinates: lines };
    } else if (g.type === 'Polygon' || g.type === 'MultiPolygon') {
      const polygons = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)
        .map((rings) => rings.map((ring) => tidyLine(ring)).filter((ring) => ring && ring.length >= 4))
        .filter((rings) => rings.length && rings[0].some(inBox));
      if (polygons.length) geometry = { type: 'MultiPolygon', coordinates: polygons };
    }
    // 小河（6 级以下）只留流经中原、江南一带的：战役沙盘用得上，别处的徒增体积。
    if (geometry && (feature.properties.scalerank ?? 9) >= 6 && kind === 'river' && !JSON.stringify(geometry.coordinates).match(/\[(\d+\.?\d*),(\d+\.?\d*)\]/g)?.some((pair) => { const [lon, lat] = JSON.parse(pair); return lon >= 102 && lon <= 123 && lat >= 22 && lat <= 42; })) continue;
    if (geometry) features.push({ type: 'Feature', properties: { name: (feature.properties.name ?? '').replace(/\u0000/g, '').trim(), rank: feature.properties.scalerank ?? 9 }, geometry });
  }
  return { type: 'FeatureCollection', features };
}

const RIVER_RANK = Number(process.env.RIVER_RANK ?? 7);
// 史书里常出现、但在数据里等级较低的河：渭、汾、颍、沁、漳、资，不论等级都留。
const NAMED = new Set(['Wei', 'Fen', 'Ying', 'Qin', 'Zhang', 'Zi']);
const nameOf = (p) => (p.name ?? '').replace(/\u0000/g, '').trim();
const rivers = await read(join(dir, 'ne_10m_rivers_lake_centerlines/ne_10m_rivers_lake_centerlines.shp'), (p) => (p.scalerank <= RIVER_RANK || NAMED.has(nameOf(p))) && p.featurecla !== 'Lake Centerline', 'river');
// 只要天然湖泊：水库（丹江口、新安江、官厅……）是今天的，不该出现在历史舆图上。
// 湖岸线也是今天的，古今湖面变化很大（如洪泽湖到宋以后才连成大湖），只作示意。
const lakes = await read(join(dir, 'ne_10m_lakes/ne_10m_lakes.shp'), (p) => p.scalerank <= 8 && p.featurecla === 'Lake' && !/reservoir|shuiku|dam\b|sagar/i.test(p.name ?? ''), 'lake');
writeFileSync('public/geo/rivers-detail.json', JSON.stringify(rivers));
writeFileSync('public/geo/lakes.json', JSON.stringify(lakes));
console.log('河流', rivers.features.length, '条；湖泊', lakes.features.length, '个');
