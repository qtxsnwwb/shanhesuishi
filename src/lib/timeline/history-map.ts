import { geoAzimuthalEqualArea, geoConicEqualArea, geoPath, type GeoProjection } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { EventRoute, RouteKind } from './markdown';
import { polygonsToPath, territoryShapes, type Shape, type TerritorySpan } from './territory';
import reliefMeta from './relief.json';

/**
 * 历史舆图：仿古舆图风格的东亚地图，与时空柱联动。
 * - 底图只画海岸线（陆地轮廓）与主要河流，取自 Natural Earth（公有领域）。
 * - 不画任何边界：疆域、国界、行政区划一概不画。各政权只在核心地区写名字、铺一圈没有边缘的淡晕，都城用小印标出。
 * - 事件地点按地名查地名表（public/data/places.json）定坐标，同一地点的几件事合成一个点；离当前年份越远越淡。
 * - 有路线的事件（行军、出使、逃亡、航海、迁徙）画成一串弧线；都城刚迁过的政权画一条迁都弧线。
 * - 地图本身可缩放、拖动；点地点交给页面去让时空柱跳转。
 * 只在打开地图或阅读卷小地图时才加载这个模块和底图数据。
 */

export type Place = { name: string; modern: string; lon: number; lat: number };
export type MapEvent = {
  id: string;
  title: string;
  year: number;
  dateLabel: string;
  importance: number;
  places: string[];
  route?: EventRoute | null;
  /** 立体版转到某一面时，正面那一类的事件突出、其余淡化。默认突出。 */
  emphasis?: boolean;
};
export type PolityKind = 'central' | 'regional' | 'steppe' | 'neighbor';
type Span = { from: number; to: number };
export type Polity = {
  name: string;
  kind: PolityKind;
  from: number;
  to: number;
  capitals: Array<Span & { place: string; lon: number; lat: number }>;
  cores: Array<Span & { lon: number; lat: number; spread: number }>;
  /** 各时期控制的城池/据点（public/data/territories.json），用来推算势力范围；没有时只画核心地区的淡晕。 */
  territory?: TerritorySpan[];
};
export type Geo = {
  land: FeatureCollection<Geometry>;
  rivers: FeatureCollection<Geometry, { name: string; rank: number }>;
  places: Map<string, Place>;
  polities: Polity[];
};

/** 按地区筛选用的大致范围（经纬度框）。只用来判断事件落在哪一带，不在地图上画框。 */
export type Region = { name: string; west: number; south: number; east: number; north: number };
export const REGIONS: Region[] = [
  { name: '关中', west: 106.3, south: 33.6, east: 110.6, north: 35.4 },
  { name: '中原', west: 110.6, south: 32.5, east: 116.6, north: 36.3 },
  { name: '河北', west: 113.5, south: 36.3, east: 119.8, north: 41 },
  { name: '河东', west: 110.2, south: 34.6, east: 114.3, north: 40.8 },
  { name: '齐鲁', west: 114.8, south: 34.4, east: 122.8, north: 38.3 },
  { name: '江淮', west: 114.5, south: 30.8, east: 121, north: 34.4 },
  { name: '江南', west: 116, south: 27.5, east: 122.5, north: 32.2 },
  { name: '荆楚', west: 108.5, south: 25, east: 116, north: 32.5 },
  { name: '巴蜀', west: 102, south: 28, east: 110, north: 33.5 },
  { name: '岭南', west: 104, south: 18, east: 117.5, north: 25.6 },
  { name: '闽台', west: 115.8, south: 21.8, east: 122.2, north: 28.4 },
  { name: '云贵', west: 97.5, south: 21, east: 109.5, north: 28.2 },
  { name: '河西陇右', west: 92, south: 33.5, east: 106.3, north: 41 },
  { name: '西域', west: 73, south: 35, east: 96, north: 49.5 },
  { name: '青藏', west: 78, south: 26.5, east: 102, north: 36 },
  { name: '漠南漠北', west: 96, south: 40.5, east: 120, north: 53 },
  { name: '辽东', west: 119.8, south: 38.5, east: 135, north: 53 },
  { name: '海东', west: 124, south: 33, east: 131, north: 43 },
];
export const placeInRegion = (place: { lon: number; lat: number }, region: Region) =>
  place.lon >= region.west && place.lon <= region.east && place.lat >= region.south && place.lat <= region.north;

export type HistoryMapHandle = {
  /** 时空柱视野里的事件：按地点合成标点。year 是柱子当前对准的年份，离它越远越淡。 */
  setEvents: (events: MapEvent[], year: number) => void;
  /** 柱子对准的年份：换成那一年并立的政权，左上角写年份和政权。 */
  setYear: (year: number) => void;
  /** 高亮某件事的地点和路线；返回它在屏幕上的位置（找不到地点时返回 null）。 */
  highlight: (eventId: string | null) => { x: number; y: number } | null;
  /** 某件事地点当前在屏幕上的位置。 */
  pointOf: (eventId: string) => { x: number; y: number } | null;
  /** 平移、放大到这几个地点（打开一件事时）；animate 为 false 时直接到位。 */
  flyTo: (names: string[], animate?: boolean) => void;
  /** 回到全图。 */
  resetView: () => void;
  /** 选中的地区（null 为不筛选）：地图上在那一带铺一圈淡晕。 */
  setRegion: (region: Region | null) => void;
  /** 当前年份的文字概述，给读屏和手机抽屉用，例如「公元 755 年：唐、吐蕃、南诏」。 */
  summary: () => string;
  resize: () => void;
  /** 右上角的控件条：页面可以往里加自己的按钮（如按年播放）。 */
  controls: HTMLElement;
};

type MapOptions = {
  /** 点了某件事（地点上只有一件，或在弹出的列表里选了一件）。 */
  onPick: (eventId: string) => void;
  /** 指针移到某个地点上 / 移开：交给页面画连线。 */
  onHover: (eventIds: string[] | null) => void;
  /** 在地图上选了一个地区（null 为取消）。 */
  onRegion?: (region: Region | null) => void;
  reducedMotion?: () => boolean;
  /** 有地点页的地名给出它的地址（没有就返回 null）：地点弹出框底部链过去。 */
  placeHref?: (name: string) => string | null;
};

const SVG = 'http://www.w3.org/2000/svg';
/** 地形阴影图（Natural Earth SR_50M 按本图投影预先转好，见 scripts/relief/）：在参考投影里的位置，按当前投影缩放平移即可对齐。 */
const RELIEF_URL = '/data/relief.jpg';
/** 主要山脉（range）与地形区（region）的名字和注记位置；angle 为文字顺山势的倾斜角度。
 * 全图时只标 MAJOR_RANGES 里的大山脉，放大后再标其余山脉和地形区，免得中原一带挤成一团。 */
export const MAJOR_RANGES = new Set(['喜马拉雅山', '昆仑山', '天山', '祁连山', '秦岭', '太行山', '阴山', '大兴安岭', '横断山', '南岭']);
const TERRAIN_DETAIL_ZOOM = 1.6;
export const TERRAIN_LABELS: Array<{ name: string; lon: number; lat: number; kind: 'range' | 'region'; angle?: number }> = [
  { name: '喜马拉雅山', lon: 85.5, lat: 28.4, kind: 'range', angle: 14 },
  { name: '冈底斯山', lon: 83.5, lat: 31.2, kind: 'range', angle: 6 },
  { name: '昆仑山', lon: 85, lat: 36.1, kind: 'range', angle: -4 },
  { name: '唐古拉山', lon: 92, lat: 32.9, kind: 'range' },
  { name: '天山', lon: 82, lat: 42.6, kind: 'range', angle: -6 },
  { name: '阿尔泰山', lon: 89, lat: 47.6, kind: 'range', angle: -28 },
  { name: '祁连山', lon: 98.5, lat: 38.9, kind: 'range', angle: -18 },
  { name: '横断山', lon: 99.2, lat: 28.3, kind: 'range', angle: 80 },
  { name: '秦岭', lon: 107.2, lat: 33.6, kind: 'range' },
  { name: '大巴山', lon: 108.3, lat: 32.2, kind: 'range', angle: -12 },
  { name: '贺兰山', lon: 105.9, lat: 38.8, kind: 'range', angle: 70 },
  { name: '阴山', lon: 110.5, lat: 41.3, kind: 'range' },
  { name: '吕梁山', lon: 111.2, lat: 37.6, kind: 'range', angle: 70 },
  { name: '太行山', lon: 113.6, lat: 37.0, kind: 'range', angle: 70 },
  { name: '燕山', lon: 117.6, lat: 40.7, kind: 'range' },
  { name: '大兴安岭', lon: 121, lat: 48.2, kind: 'range', angle: -60 },
  { name: '小兴安岭', lon: 128.6, lat: 48.6, kind: 'range', angle: -30 },
  { name: '长白山', lon: 128, lat: 42.2, kind: 'range', angle: -35 },
  { name: '大别山', lon: 115.6, lat: 31.2, kind: 'range' },
  { name: '武夷山', lon: 117.6, lat: 27.0, kind: 'range', angle: -45 },
  { name: '南岭', lon: 112.5, lat: 25.3, kind: 'range' },
  { name: '青藏高原', lon: 88, lat: 34.4, kind: 'region' },
  { name: '塔里木盆地', lon: 83, lat: 39.4, kind: 'region' },
  { name: '准噶尔盆地', lon: 86.5, lat: 45.3, kind: 'region' },
  { name: '蒙古高原', lon: 106, lat: 45.2, kind: 'region' },
  { name: '黄土高原', lon: 108, lat: 36.6, kind: 'region' },
  { name: '四川盆地', lon: 105.5, lat: 30.3, kind: 'region' },
  { name: '云贵高原', lon: 104, lat: 26.0, kind: 'region' },
  { name: '华北平原', lon: 116.3, lat: 35.6, kind: 'region' },
  { name: '东北平原', lon: 125, lat: 45.2, kind: 'region' },
];
/** 地图默认框住的范围：从西域到东海、从漠北到岭南。d3 的球面多边形按顺时针表示「框内」，所以按左下、左上、右上、右下的顺序写。 */
const VIEW_BOX: Feature<Geometry> = {
  type: 'Feature',
  properties: {},
  geometry: { type: 'Polygon', coordinates: [[[73, 18], [73, 53], [135, 53], [135, 18], [73, 18]]] },
};
const MIN_ZOOM = 1;
const MAX_ZOOM = 10;
const POINT_RADIUS: Record<number, number> = { 1: 6.5, 2: 5, 3: 3.8 };
/** 迁都后多少年内还画迁都弧线。 */
const CAPITAL_MOVE_YEARS = 12;
const ROUTE_LABEL: Record<RouteKind, string> = { march: '行军', mission: '出使', flight: '逃亡', voyage: '航海', move: '迁徙' };

let geoPromise: Promise<Geo> | null = null;
/** 底图、地名表、政权表只拉一次，之后走缓存。 */
export function loadGeo(): Promise<Geo> {
  geoPromise ??= Promise.all([
    fetch('/geo/land.json').then((response) => response.json()),
    fetch('/geo/rivers.json').then((response) => response.json()),
    fetch('/data/places.json').then((response) => (response.ok ? response.json() : {})),
    fetch('/data/polities.json').then((response) => (response.ok ? response.json() : [])).catch(() => []),
    fetch('/data/territories.json').then((response) => (response.ok ? response.json() : [])).catch(() => []),
  ]).then(([land, rivers, table, polities, territories]) => {
    // 势力范围挂到政权上：同名的几条（如前后两个「秦」）用 polityFrom 区分。
    (territories as Array<{ name: string; polityFrom?: number; spans: TerritorySpan[] }>).forEach((entry) => {
      const polity = (polities as Polity[]).find((item) => item.name === entry.name && (entry.polityFrom === undefined || item.from === entry.polityFrom));
      if (polity) polity.territory = entry.spans;
    });
    const places = new Map<string, Place>();
    Object.entries(table as Record<string, { modern: string; lon: number; lat: number }>)
      .forEach(([name, value]) => places.set(name, { name, ...value }));
    return { land, rivers, places, polities: polities as Polity[] };
  }).catch((error) => {
    geoPromise = null;
    throw error;
  });
  return geoPromise;
}

const projectionFor = () => geoConicEqualArea().parallels([25, 47]).rotate([-105, 0]);

const element = <K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number> = {}) => {
  const node = document.createElementNS(SVG, name);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
  return node;
};

const yearText = (year: number) => (year < 0 ? `公元前 ${-year} 年` : `公元 ${year} 年`);
const within = (span: Span, year: number) => year >= span.from && year <= span.to;

/** 某一年并立的政权：中原王朝在前，其次是并立政权、草原与边疆政权、邻国；同类里核心范围大的在前。 */
export function politiesAt(polities: Polity[], year: number) {
  const order: Record<PolityKind, number> = { central: 0, regional: 1, steppe: 2, neighbor: 3 };
  return polities
    .filter((polity) => within(polity, year))
    .map((polity) => ({
      polity,
      core: polity.cores.find((core) => within(core, year)) ?? polity.cores[polity.cores.length - 1],
      capital: polity.capitals.find((capital) => within(capital, year)) ?? null,
    }))
    .filter((entry) => entry.core)
    .sort((a, b) => order[a.polity.kind] - order[b.polity.kind] || b.core.spread - a.core.spread);
}

/** 某一年各政权的势力范围（按控制城池推算），以及用来判断要不要重画的标记。 */
export function shapesAt(polities: Polity[], year: number, project: (lon: number, lat: number) => [number, number]) {
  const alive = polities.filter((polity) => within(polity, year));
  const key = alive.map((polity) => `${polity.name}:${polity.territory?.find((span) => within(span, year))?.from ?? '-'}`).join('|');
  return { shapes: territoryShapes(alive, year, project) as Array<Shape<Polity>>, key };
}

/** 迁都：year 往前 CAPITAL_MOVE_YEARS 年内换过都城的政权，返回旧都 → 新都。 */
export function capitalMovesAt(polities: Polity[], year: number) {
  return polities.flatMap((polity) => {
    if (!within(polity, year)) return [];
    const index = polity.capitals.findIndex((capital) => within(capital, year));
    if (index <= 0) return [];
    const current = polity.capitals[index];
    const previous = polity.capitals[index - 1];
    if (year - current.from > CAPITAL_MOVE_YEARS || previous.place === current.place) return [];
    if (Math.abs(previous.lon - current.lon) + Math.abs(previous.lat - current.lat) < 0.3) return [];
    return [{ polity, from: previous, to: current }];
  });
}

/** 在 group 里画陆地与河流；河流按 Natural Earth 的等级，越重要越粗。 */
function drawBase(group: SVGGElement, geo: Geo, projection: GeoProjection, landClipId?: string) {
  // 屏幕上一位小数已经够细；默认三位会让陆地、河流的路径大三成。
  const path = geoPath(projection).digits(1);
  group.replaceChildren();
  group.append(element('path', { class: 'map-land', d: path(geo.land) ?? '' }));
  // 山川地势：阴影图压在陆地上、河流下，只留陆地以内的部分。
  if (landClipId) group.append(reliefImage(projection, landClipId));
  const rivers = element('g', { class: 'map-rivers' });
  geo.rivers.features.forEach((feature) => {
    const d = path(feature);
    if (d) rivers.append(element('path', { d, class: `map-river rank-${Math.min(feature.properties.rank, 9)}` }));
  });
  group.append(rivers);
}

/** 地形阴影图：参考投影里的位置换算到当前投影（同一种投影只差缩放和平移）。 */
function reliefImage(projection: GeoProjection, landClipId: string) {
  const ratio = projection.scale() / reliefMeta.scale;
  const [tx, ty] = projection.translate();
  const [rx, ry] = reliefMeta.translate;
  const [x0, y0, x1, y1] = reliefMeta.bounds;
  return element('image', {
    class: 'map-relief',
    href: RELIEF_URL,
    x: ((x0 - rx) * ratio + tx).toFixed(2),
    y: ((y0 - ry) * ratio + ty).toFixed(2),
    width: ((x1 - x0) * ratio).toFixed(2),
    height: ((y1 - y0) * ratio).toFixed(2),
    preserveAspectRatio: 'none',
    'clip-path': `url(#${landClipId})`,
  });
}

/** 一串点连成的弧线：每段都向一侧微微拱起，像舆图上手绘的进军路线。 */
function arcPath(points: Array<[number, number]>) {
  return points.reduce((d, [x, y], index) => {
    if (index === 0) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const [px, py] = points[index - 1];
    const bend = 0.18;
    const cx = (px + x) / 2 - (y - py) * bend;
    const cy = (py + y) / 2 + (x - px) * bend;
    return `${d} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }, '');
}

/** 晕染用的径向渐变：中间淡彩，向外渐隐到全透明，没有边缘。 */
function haloGradients(svg: SVGSVGElement, prefix: string) {
  const defs = element('defs');
  const colors: Record<string, string> = {
    central: '#b8483c', regional: '#8a6a3c', steppe: '#6d7f4f', neighbor: '#6f7f8f', region: '#3f6f73',
  };
  Object.entries(colors).forEach(([kind, color]) => {
    const gradient = element('radialGradient', { id: `${prefix}-${kind}` });
    gradient.append(
      element('stop', { offset: '0%', 'stop-color': color, 'stop-opacity': kind === 'central' ? 0.26 : 0.2 }),
      element('stop', { offset: '60%', 'stop-color': color, 'stop-opacity': 0.08 }),
      element('stop', { offset: '100%', 'stop-color': color, 'stop-opacity': 0 }),
    );
    defs.append(gradient);
  });
  // 势力范围的软边：整层糊开，看不出格子的直边，也就没有「边界线」。
  const blur = element('filter', { id: `${prefix}-blur`, x: '-10%', y: '-10%', width: '120%', height: '120%' });
  blur.append(element('feGaussianBlur', { stdDeviation: 4 }));
  defs.append(blur);
  const clip = element('clipPath', { id: `${prefix}-land` });
  clip.append(element('path', { class: 'map-land-clip' }));
  defs.append(clip);
  svg.append(defs);
  return defs;
}
let gradientSerial = 0;

/** 势力范围画成一层淡彩：每个政权一条路径，裁到陆地以内、整层糊开边缘。 */
function drawTerritories(layer: SVGGElement, shapes: Array<Shape<Polity>>) {
  layer.replaceChildren();
  shapes.forEach((shape) => {
    const path = element('path', { class: `map-territory kind-${shape.polity.kind}`, d: polygonsToPath(shape.polygons), fill: shape.color });
    path.dataset.polity = shape.polity.name;
    layer.append(path);
  });
}

type PointGroup = { place: Place; events: MapEvent[]; importance: number; year: number; emphasis: boolean };
/** 把事件按地点合成标点：一件事有几个地点就出现在几个点上。 */
function groupByPlace(events: MapEvent[], places: Map<string, Place>, year: number) {
  const groups = new Map<string, PointGroup>();
  events.forEach((event) => event.places.forEach((name) => {
    const place = places.get(name);
    if (!place) return;
    const group = groups.get(name) ?? { place, events: [], importance: 3, year: event.year, emphasis: false };
    group.events.push(event);
    group.importance = Math.min(group.importance, event.importance);
    // 一个点上有几件事时，按离当前年份最近的那件定浓淡。
    if (Math.abs(event.year - year) < Math.abs(group.year - year)) group.year = event.year;
    group.emphasis ||= event.emphasis !== false;
    groups.set(name, group);
  }));
  return [...groups.values()].sort((a, b) => b.importance - a.importance); // 重要的画在上层
}

export function createHistoryMap(host: HTMLElement, geo: Geo, options: MapOptions): HistoryMapHandle {
  host.replaceChildren();
  const svg = element('svg', { class: 'history-map-svg', role: 'group', 'aria-label': '历史地图' });
  const gradientId = `map-halo-${++gradientSerial}`;
  const defs = haloGradients(svg, gradientId);
  const landClip = defs.querySelector<SVGPathElement>('.map-land-clip');
  // 随缩放一起放大的图层：底图、政权晕染、地区晕染、路线与迁都弧线。
  const world = element('g', { class: 'map-world' });
  const base = element('g', { class: 'map-base' });
  const territories = element('g', { class: 'map-territories', filter: `url(#${gradientId}-blur)`, 'clip-path': `url(#${gradientId}-land)` });
  const halos = element('g', { class: 'map-halos' });
  const regionLayer = element('g', { class: 'map-region' });
  const routes = element('g', { class: 'map-routes' });
  world.append(base, territories, halos, regionLayer, routes);
  // 不随缩放变大、只挪位置的图层：政权名、都城小印、事件标点。
  const terrainLabels = element('g', { class: 'map-terrain', 'aria-hidden': 'true' });
  const polityLabels = element('g', { class: 'map-polities' });
  const points = element('g', { class: 'map-points' });
  svg.append(world, terrainLabels, polityLabels, points);
  // 山脉与地形区的名字：和政权名一样不随缩放变大，只跟着挪位置。
  const terrainNodes = TERRAIN_LABELS.map((label) => {
    const node = element('g', { class: `map-terrain-label kind-${label.kind}` });
    const text = element('text', label.angle ? { transform: `rotate(${label.angle})` } : {});
    text.textContent = label.name;
    node.append(text);
    terrainLabels.append(node);
    return { node, label };
  });

  const caption = document.createElement('div');
  caption.className = 'history-map-caption';
  const captionYear = document.createElement('strong');
  const captionPolities = document.createElement('span');
  caption.append(captionYear, captionPolities);

  const controls = document.createElement('div');
  controls.className = 'history-map-controls';
  const regionSelect = document.createElement('select');
  regionSelect.setAttribute('aria-label', '按地区筛选事件');
  regionSelect.append(new Option('全部地区', ''), ...REGIONS.map((region) => new Option(region.name, region.name)));
  const resetButton = document.createElement('button');
  resetButton.type = 'button';
  resetButton.textContent = '全图';
  resetButton.setAttribute('aria-label', '地图回到全图');
  controls.append(regionSelect, resetButton);

  const note = document.createElement('p');
  note.className = 'history-map-note';
  note.textContent = '山川据 Natural Earth 绘制；势力范围按控制城池推算，为示意，不示疆界；地点为示意';
  const popover = document.createElement('div');
  popover.className = 'history-map-popover';
  popover.hidden = true;
  host.append(svg, caption, controls, note, popover);

  let width = 0;
  let height = 0;
  let projection = projectionFor();
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let year = Number.NaN;
  let groups: PointGroup[] = [];
  let events: MapEvent[] = [];
  let activeId: string | null = null;
  let region: Region | null = null;
  const nodes = new Map<string, SVGGElement>();
  /** 政权名、都城小印：按经纬度（lon、lat）或投影平面上的点（at，势力范围的中心）定位。 */
  const labelNodes: Array<{ node: SVGGElement; lon: number; lat: number; at?: [number, number] }> = [];

  const project = (lon: number, lat: number) => projection([lon, lat]) ?? [Number.NaN, Number.NaN];
  /** 地理坐标 → 屏幕上（相对地图左上角）的位置，含当前的缩放和拖动。 */
  const screenAt = (lon: number, lat: number) => {
    const [x, y] = project(lon, lat);
    return { x: x * zoom + panX, y: y * zoom + panY };
  };
  const screenOf = (place: Place) => screenAt(place.lon, place.lat);
  const applyView = () => {
    world.setAttribute('transform', `translate(${panX} ${panY}) scale(${zoom})`);
    // 标点和政权名不跟着缩放，始终一样大，只挪位置；字也就一直清楚。
    nodes.forEach((node, name) => {
      const group = groups.find((item) => item.place.name === name);
      if (!group) return;
      const { x, y } = screenOf(group.place);
      node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    });
    labelNodes.forEach(({ node, lon, lat, at }) => {
      const { x, y } = at ? { x: at[0] * zoom + panX, y: at[1] * zoom + panY } : screenAt(lon, lat);
      node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    });
    terrainNodes.forEach(({ node, label }) => {
      const shown = zoom >= TERRAIN_DETAIL_ZOOM || MAJOR_RANGES.has(label.name);
      if (node.style.display !== (shown ? '' : 'none')) node.style.display = shown ? '' : 'none';
      if (!shown) return;
      const { x, y } = screenAt(label.lon, label.lat);
      node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    });
    layoutPolityLabels();
  };

  /* ---------- 政权：核心地区的淡晕、名字、都城小印 ---------- */
  let polityKey = '';
  /** 晕染半径：把 spread（经度）换成投影后的距离。 */
  const radiusOf = (lon: number, lat: number, spread: number) => {
    const [x0, y0] = project(lon, lat);
    const [x1, y1] = project(lon + spread, lat);
    return Math.hypot(x1 - x0, y1 - y0);
  };
  const renderPolities = () => {
    const entries = Number.isFinite(year) ? politiesAt(geo.polities, year) : [];
    const moves = Number.isFinite(year) ? capitalMovesAt(geo.polities, year) : [];
    const territory = Number.isFinite(year) ? shapesAt(geo.polities, year, project) : { shapes: [], key: '' };
    const key = `${entries.map(({ polity, core, capital }) => `${polity.name}@${core.lon},${core.lat},${capital?.place}`).join('|')}#${moves.map((move) => move.polity.name).join('|')}#${territory.key}#${width}x${height}`;
    // 只在内容变了时才写：每次写都会让地图重画一遍，软件渲染下很慢。
    const setText = (node: HTMLElement, text: string) => {
      if (node.textContent !== text) node.textContent = text;
    };
    setText(captionYear, Number.isFinite(year) ? yearText(year) : '');
    setText(captionPolities, entries.map(({ polity }) => polity.name).join(' · '));
    caption.hidden = !Number.isFinite(year);
    const label = `历史地图。${summary()}`;
    if (svg.getAttribute('aria-label') !== label) svg.setAttribute('aria-label', label);
    if (key === polityKey) return;
    polityKey = key;
    halos.replaceChildren();
    polityLabels.replaceChildren();
    labelNodes.length = 0;
    // 有势力范围数据的政权铺淡彩；没有的退回核心地区的淡晕。
    drawTerritories(territories, territory.shapes);
    const shapeOf = new Map(territory.shapes.map((shape) => [shape.polity, shape]));
    // 大的晕染先画，小的压在上面。
    [...entries].filter(({ polity }) => !shapeOf.has(polity)).sort((a, b) => b.core.spread - a.core.spread).forEach(({ polity, core }) => {
      const [cx, cy] = project(core.lon, core.lat);
      halos.append(element('circle', {
        class: `map-halo kind-${polity.kind}`, cx: cx.toFixed(1), cy: cy.toFixed(1),
        r: radiusOf(core.lon, core.lat, core.spread).toFixed(1), fill: `url(#${gradientId}-${polity.kind})`,
      }));
    });
    entries.forEach(({ polity, core, capital }) => {
      const label = element('g', { class: `map-polity kind-${polity.kind}` });
      const shape = shapeOf.get(polity);
      // 有势力范围时名字写在范围中心；没有时写在核心地区上方一点，不和都城、事件标点挤在一起。
      const text = element('text', { 'text-anchor': 'middle', y: shape ? 5 : polity.kind === 'central' ? -30 : -14 });
      text.textContent = polity.name;
      label.append(text);
      label.dataset.spread = String(core.spread);
      polityLabels.append(label);
      labelNodes.push({ node: label, lon: core.lon, lat: core.lat, at: shape?.center });
      if (capital) {
        const seal = element('g', { class: `map-capital kind-${polity.kind}` });
        const title = element('title');
        title.textContent = `${polity.name}都城：${capital.place}`;
        seal.append(element('rect', { x: -3.5, y: -3.5, width: 7, height: 7, transform: 'rotate(45)' }), title);
        polityLabels.append(seal);
        labelNodes.push({ node: seal, lon: capital.lon, lat: capital.lat });
      }
    });
    // 迁都：旧都到新都一条金色弧线，刚出现时由起点画到终点。
    routes.querySelectorAll('.map-capital-move').forEach((node) => node.remove());
    moves.forEach(({ polity, from, to }) => {
      const path = element('path', { class: 'map-capital-move', d: arcPath([project(from.lon, from.lat), project(to.lon, to.lat)]) });
      const title = element('title');
      title.textContent = `${polity.name}迁都：${from.place} → ${to.place}`;
      path.append(title);
      routes.prepend(path);
    });
    applyView();
  };
  /**
   * 政权名避让：先放重要的（中原王朝、范围大的），和已放好的重叠就藏起来，只留晕染。
   * 按字数估算字宽，不量 DOM（拖动地图时每帧都要排，量 DOM 会逼浏览器反复重排）。
   */
  const layoutPolityLabels = () => {
    const placed: Array<{ left: number; right: number; top: number; bottom: number }> = [];
    labelNodes.forEach(({ node, lon, lat, at }) => {
      if (!node.classList.contains('map-polity')) return;
      const central = node.classList.contains('kind-central');
      const size = central ? 19 : 15;
      const { x, y } = at ? { x: at[0] * zoom + panX, y: at[1] * zoom + panY } : screenAt(lon, lat);
      const half = ((node.textContent ?? '').length * size * 1.3) / 2;
      const top = y + Number(node.querySelector('text')?.getAttribute('y') ?? 0) - size;
      const box = { left: x - half, right: x + half, top, bottom: top + size * 1.2 };
      const hidden = placed.some((other) => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top);
      node.classList.toggle('is-hidden', hidden);
      if (!hidden) placed.push(box);
    });
  };
  const summary = () => {
    if (!Number.isFinite(year)) return '';
    const names = politiesAt(geo.polities, year).map(({ polity }) => polity.name);
    return names.length ? `${yearText(year)}：${names.join('、')}` : yearText(year);
  };

  /* ---------- 路线：视野里有路线的事件淡淡画出，高亮的那件加粗并由起点画到终点 ---------- */
  const renderRoutes = () => {
    routes.querySelectorAll('.map-route').forEach((node) => node.remove());
    events.forEach((event) => {
      if (!event.route) return;
      const stops = event.route.stops.map((name) => geo.places.get(name)).filter((place): place is Place => Boolean(place));
      if (stops.length < 2) return;
      const path = element('path', {
        class: `map-route kind-${event.route.kind}${event.id === activeId ? ' is-active' : ''}`,
        d: arcPath(stops.map((place) => project(place.lon, place.lat))),
      });
      path.dataset.routeOf = event.id;
      const title = element('title');
      title.textContent = `${event.title}（${ROUTE_LABEL[event.route.kind]}）：${stops.map((place) => place.name).join(' → ')}`;
      path.append(title);
      routes.append(path);
    });
  };

  /* ---------- 事件标点 ---------- */
  /** 离柱子当前年份越远越淡，最淡也留四成。 */
  const ageOpacity = (group: PointGroup, span: number) => {
    const distance = Number.isFinite(year) ? Math.abs(group.year - year) : 0;
    return (1 - 0.6 * Math.min(1, distance / span)).toFixed(2);
  };
  const ageSpan = () => Math.max(30, ...groups.map((group) => Math.abs(group.year - year)).filter(Number.isFinite));
  const updateAges = () => {
    const span = ageSpan();
    groups.forEach((group) => {
      const node = nodes.get(group.place.name);
      const value = ageOpacity(group, span);
      if (node && node.style.getPropertyValue('--age-opacity') !== value) node.style.setProperty('--age-opacity', value);
    });
  };
  const renderPoints = () => {
    nodes.clear();
    points.replaceChildren();
    const span = ageSpan();
    groups.forEach((group, index) => {
      const node = element('g', { class: `map-point importance-${group.importance}${group.emphasis ? '' : ' is-dim'}`, tabindex: 0, role: 'button' });
      node.dataset.place = group.place.name;
      node.dataset.events = group.events.map((event) => event.id).join(',');
      node.setAttribute('aria-label', `${group.place.name}（今${group.place.modern}）：${group.events.map((event) => event.title).join('、')}`);
      node.style.setProperty('--age-opacity', ageOpacity(group, span));
      node.append(element('circle', { r: POINT_RADIUS[group.importance] ?? 4 }));
      // 重要的地点和有多件事的地点配字，其余只留圆点，避免满图都是字。
      if (group.importance <= 2 || group.events.length > 1 || index >= groups.length - 14) {
        const label = element('text', { x: 9, y: 4 });
        label.textContent = group.events.length > 1 ? `${group.place.name} ${group.events.length}` : group.place.name;
        node.append(label);
      }
      node.addEventListener('pointerenter', () => options.onHover(group.events.map((event) => event.id)));
      node.addEventListener('pointerleave', () => options.onHover(null));
      node.addEventListener('focus', () => options.onHover(group.events.map((event) => event.id)));
      node.addEventListener('blur', () => options.onHover(null));
      const pick = () => {
        if (group.events.length === 1) {
          options.onPick(group.events[0].id);
          return;
        }
        openPopover(group);
      };
      node.addEventListener('click', pick);
      node.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        pick();
      });
      points.append(node);
      nodes.set(group.place.name, node);
    });
    renderRoutes();
    applyView();
    highlight(activeId);
  };

  /** 一个地点有几件事：先列出来再选一件。 */
  const openPopover = (group: PointGroup) => {
    popover.replaceChildren();
    const heading = document.createElement('p');
    heading.textContent = `${group.place.name}（今${group.place.modern}）`;
    popover.append(heading);
    group.events.slice().sort((a, b) => a.year - b.year).forEach((event) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${event.dateLabel} ${event.title}`;
      button.addEventListener('click', () => {
        popover.hidden = true;
        options.onPick(event.id);
      });
      popover.append(button);
    });
    const href = options.placeHref?.(group.place.name);
    if (href) {
      const link = document.createElement('a');
      link.className = 'history-map-place-link';
      link.href = href;
      link.textContent = `${group.place.name}历代往事 →`;
      popover.append(link);
    }
    const { x, y } = screenOf(group.place);
    popover.style.left = `${Math.min(Math.max(x, 12), width - 240)}px`;
    popover.style.top = `${Math.min(y + 12, height - 40)}px`;
    popover.hidden = false;
    popover.querySelector('button')?.focus();
  };
  popover.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') popover.hidden = true;
  });

  const locate = (eventId: string) => {
    const name = groups.find((group) => group.events.some((event) => event.id === eventId))?.place.name;
    return name ? { name, node: nodes.get(name) } : null;
  };
  const toPage = (point: { x: number; y: number }) => {
    const box = host.getBoundingClientRect();
    return { x: box.left + point.x, y: box.top + point.y };
  };
  const highlight = (eventId: string | null) => {
    activeId = eventId;
    nodes.forEach((node) => node.classList.remove('is-active'));
    routes.querySelectorAll<SVGPathElement>('.map-route').forEach((path) => {
      const active = path.dataset.routeOf === eventId;
      path.classList.toggle('is-active', active);
      // 高亮的路线放到最上层，并重新播一次「由起点画到终点」。
      if (active && routes.lastChild !== path) routes.append(path);
    });
    if (!eventId) return null;
    const found = locate(eventId);
    if (!found?.node) return null;
    found.node.classList.add('is-active');
    // 放到最上层；已在最上层就别动它（按下鼠标时挪动节点，浏览器会吞掉这次点击）。
    if (points.lastChild !== found.node) points.append(found.node);
    const group = groups.find((item) => item.place.name === found.name);
    return group ? toPage(screenOf(group.place)) : null;
  };

  /* ---------- 缩放与拖动：只动地图，不影响时空柱 ---------- */
  let flight = 0;
  const setView = (nextZoom: number, nextX: number, nextY: number, animate: boolean) => {
    cancelAnimationFrame(flight);
    if (!animate || options.reducedMotion?.()) {
      zoom = nextZoom;
      panX = nextX;
      panY = nextY;
      applyView();
      return;
    }
    const start = { zoom, panX, panY };
    const began = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / 650);
      const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      zoom = start.zoom + (nextZoom - start.zoom) * ease;
      panX = start.panX + (nextX - start.panX) * ease;
      panY = start.panY + (nextY - start.panY) * ease;
      applyView();
      if (t < 1) flight = requestAnimationFrame(step);
    };
    flight = requestAnimationFrame(step);
  };
  const zoomAt = (factor: number, cx: number, cy: number) => {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * factor));
    const ratio = next / zoom;
    setView(next, cx - (cx - panX) * ratio, cy - (cy - panY) * ratio, false);
  };
  svg.addEventListener('wheel', (event) => {
    event.preventDefault();
    const box = svg.getBoundingClientRect();
    zoomAt(event.deltaY < 0 ? 1.2 : 1 / 1.2, event.clientX - box.left, event.clientY - box.top);
  }, { passive: false });
  let drag: { x: number; y: number } | null = null;
  svg.addEventListener('pointerdown', (event) => {
    if ((event.target as Element).closest('.map-point')) return;
    popover.hidden = true;
    cancelAnimationFrame(flight);
    drag = { x: event.clientX, y: event.clientY };
    svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener('pointermove', (event) => {
    if (!drag) return;
    panX += event.clientX - drag.x;
    panY += event.clientY - drag.y;
    drag = { x: event.clientX, y: event.clientY };
    applyView();
  });
  const endDrag = () => { drag = null; };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);
  const resetView = () => setView(1, 0, 0, true);
  svg.addEventListener('dblclick', resetView);
  resetButton.addEventListener('click', resetView);

  /** 平移、放大到这几个地点：一个地点放大三倍，几个地点框住它们。 */
  const flyTo = (names: string[], animate = true) => {
    const targets = names.map((name) => geo.places.get(name)).filter((place): place is Place => Boolean(place));
    if (targets.length === 0 || !width) return;
    const xy = targets.map((place) => project(place.lon, place.lat));
    const xs = xy.map(([x]) => x);
    const ys = xy.map(([, y]) => y);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    const fit = Math.min((width * 0.6) / Math.max(spanX, 1), (height * 0.6) / Math.max(spanY, 1));
    const nextZoom = Math.min(4, Math.max(MIN_ZOOM, Math.min(fit, 3)));
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
    const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    setView(nextZoom, width / 2 - cx * nextZoom, height / 2 - cy * nextZoom, animate);
  };

  /* ---------- 按地区筛选 ---------- */
  const renderRegion = () => {
    regionLayer.replaceChildren();
    regionSelect.value = region?.name ?? '';
    if (!region) return;
    const lon = (region.west + region.east) / 2;
    const lat = (region.south + region.north) / 2;
    const [cx, cy] = project(lon, lat);
    const r = radiusOf(lon, lat, Math.max(region.east - region.west, (region.north - region.south) * 1.2) * 0.75);
    regionLayer.append(element('circle', { class: 'map-region-halo', cx: cx.toFixed(1), cy: cy.toFixed(1), r: r.toFixed(1), fill: `url(#${gradientId}-region)` }));
  };
  regionSelect.addEventListener('change', () => {
    region = REGIONS.find((item) => item.name === regionSelect.value) ?? null;
    renderRegion();
    options.onRegion?.(region);
  });

  const resize = () => {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    // 陆地数据是全球轮廓：只画视野四周各留半幅的范围，拖动、放大都够用，又不必把整个世界的海岸线放进页面。
    projection = projectionFor().fitExtent([[24, 24], [width - 24, height - 24]], VIEW_BOX)
      .clipExtent([[-width * 0.6, -height * 0.6], [width * 1.6, height * 1.6]]);
    drawBase(base, geo, projection, `${gradientId}-land`);
    landClip?.setAttribute('d', geoPath(projection).digits(1)(geo.land) ?? '');
    polityKey = '';
    renderPolities();
    renderRegion();
    renderRoutes();
    applyView();
  };
  new ResizeObserver(resize).observe(host);
  resize();

  return {
    setEvents(next, nextYear) {
      const yearChanged = nextYear !== year;
      if (yearChanged) {
        year = nextYear;
        renderPolities();
      }
      const nextGroups = groupByPlace(next, geo.places, year);
      const key = (list: PointGroup[]) => list.map((group) => `${group.place.name}:${group.emphasis}:${group.events.map((event) => event.id).join('+')}`).join('|');
      if (key(nextGroups) === key(groups)) {
        // 只是年份变了（立体版转动、平面版滚动时常有）：只改浓淡，不重建标点。
        if (yearChanged) {
          groups = nextGroups;
          updateAges();
        }
        return;
      }
      groups = nextGroups;
      events = next;
      renderPoints();
    },
    setYear(nextYear) {
      if (nextYear === year) return;
      year = nextYear;
      renderPolities();
    },
    highlight,
    pointOf(eventId) {
      const found = locate(eventId);
      const group = found && groups.find((item) => item.place.name === found.name);
      return group ? toPage(screenOf(group.place)) : null;
    },
    flyTo,
    resetView,
    setRegion(next) {
      region = next;
      renderRegion();
    },
    summary,
    resize,
    controls,
  };
}

/** 阅读卷里的小地图：框住这件事的地点（周围留出几度），标出地点和古今地名；有路线时画出路线，并淡淡标出当年并立的政权。 */
export function renderMiniMap(svg: SVGSVGElement, geo: Geo, names: string[], options: { year?: number; route?: EventRoute | null } = {}) {
  const routeStops = (options.route?.stops ?? []).map((name) => geo.places.get(name)).filter((place): place is Place => Boolean(place));
  const places = names.map((name) => geo.places.get(name)).filter((place): place is Place => Boolean(place));
  svg.replaceChildren();
  if (places.length === 0 && routeStops.length < 2) return false;
  const width = 320;
  const height = 180;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const framed = [...places, ...routeStops];
  const lons = framed.map((place) => place.lon);
  const lats = framed.map((place) => place.lat);
  // 四周多留些地方，看得出这地方在全国的哪一带。
  const pad = 13;
  const box: Feature<Geometry> = {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      // 顺时针：左下、左上、右上、右下（见 VIEW_BOX 的说明）。
      coordinates: [[
        [Math.min(...lons) - pad, Math.min(...lats) - pad * 0.7], [Math.min(...lons) - pad, Math.max(...lats) + pad * 0.7],
        [Math.max(...lons) + pad, Math.max(...lats) + pad * 0.7], [Math.max(...lons) + pad, Math.min(...lats) - pad * 0.7],
        [Math.min(...lons) - pad, Math.min(...lats) - pad * 0.7],
      ]],
    },
  };
  // 小地图只画框内的部分：全球陆地轮廓不裁，每张小地图都会带上几百 KB 的路径。
  const projection = projectionFor().fitExtent([[8, 8], [width - 8, height - 8]], box).clipExtent([[0, 0], [width, height]]);
  const at = (lon: number, lat: number) => projection([lon, lat]) ?? [0, 0];
  const prefix = `mini-halo-${++gradientSerial}`;
  const defs = haloGradients(svg, prefix);
  defs.querySelector('.map-land-clip')?.setAttribute('d', geoPath(projection).digits(1)(geo.land) ?? '');
  const base = element('g', { class: 'map-base' });
  drawBase(base, geo, projection, `${prefix}-land`);
  svg.append(base);
  if (options.year !== undefined) {
    const entries = politiesAt(geo.polities, options.year);
    const { shapes } = shapesAt(geo.polities, options.year, (lon, lat) => at(lon, lat) as [number, number]);
    const layer = element('g', { class: 'map-territories', filter: `url(#${prefix}-blur)`, 'clip-path': `url(#${prefix}-land)` });
    drawTerritories(layer, shapes);
    svg.append(layer);
    const drawn = new Set(shapes.map((shape) => shape.polity));
    entries.filter(({ polity }) => !drawn.has(polity)).forEach(({ polity, core }) => {
      const [cx, cy] = at(core.lon, core.lat);
      const [ex] = at(core.lon + core.spread, core.lat);
      svg.append(element('circle', { class: `map-halo kind-${polity.kind}`, cx: cx.toFixed(1), cy: cy.toFixed(1), r: Math.abs(ex - cx).toFixed(1), fill: `url(#${prefix}-${polity.kind})` }));
    });
    entries.forEach(({ polity, core }) => {
      const shape = shapes.find((item) => item.polity === polity);
      const [cx, cy] = shape ? shape.center : at(core.lon, core.lat);
      if (cx < 0 || cx > width || cy < 0 || cy > height) return;
      const label = element('text', { class: `map-polity-mini kind-${polity.kind}`, x: cx.toFixed(1), y: cy.toFixed(1), 'text-anchor': 'middle' });
      label.textContent = polity.name;
      svg.append(label);
    });
  }
  if (options.route && routeStops.length >= 2) {
    svg.append(element('path', { class: `map-route kind-${options.route.kind} is-active`, d: arcPath(routeStops.map((place) => at(place.lon, place.lat))) }));
    routeStops.forEach((place, index) => {
      if (index === 0 || index === routeStops.length - 1) return;
      const [x, y] = at(place.lon, place.lat);
      svg.append(element('circle', { class: 'map-route-stop', cx: x.toFixed(1), cy: y.toFixed(1), r: 2.5 }));
    });
  }
  const labelled = places.length ? places : [routeStops[0], routeStops[routeStops.length - 1]];
  // 圆点本身也占位，地名不压在别的圆点上（跟自己几乎重合的点除外）。
  const placed = labelled.map((place) => {
    const [x, y] = at(place.lon, place.lat);
    return { x0: x - 7, x1: x + 7, y0: y - 5, y1: y + 5 };
  });
  labelled.forEach((place) => {
    const [x, y] = at(place.lon, place.lat);
    const node = element('g', { class: 'map-point importance-1 is-active', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` });
    node.append(element('circle', { r: 5 }));
    const words = `${place.name}（今${place.modern}）`;
    // 默认写在圆点右边；放不下或压住别的地名就换到左边，再不行上下错开；仍放不下时缩小字号，免得被图边截断。
    const wanted = [...words].length * 14.5;
    const spots = [0, 15, -15, 30, -30].flatMap((dy) => [1, -1].map((side) => {
      const room = side > 0 ? width - x - 12 : x - 12;
      const size = Math.min(14, 14 * room / wanted);
      const x0 = side > 0 ? x + 9 : x - 9 - wanted * size / 14;
      return { side, dy, size, box: { x0, x1: x0 + wanted * size / 14, y0: y + dy - size / 2, y1: y + dy + size / 2 } };
    }));
    const free = spots.filter(({ box, size }) => size >= 8 && !placed.some((other, index) => !(index < labelled.length && Math.hypot((other.x0 + other.x1) / 2 - x, (other.y0 + other.y1) / 2 - y) < 9) && box.x0 < other.x1 && box.x1 > other.x0 && box.y0 < other.y1 && box.y1 > other.y0));
    const spot = free[0] ?? spots[0];
    placed.push(spot.box);
    const label = element('text', { x: 9 * spot.side, y: 4 + spot.dy, 'text-anchor': spot.side > 0 ? 'start' : 'end' });
    if (spot.size < 14) label.style.fontSize = `${Math.max(8, spot.size).toFixed(1)}px`;
    label.textContent = words;
    node.append(label);
    svg.append(node);
  });
  return true;
}

/** 「柱立山河」地面的中心：当年中原王朝的都城；没有中原王朝时取最大的并立政权的都城，再没有就用洛阳。 */
export function groundCenter(geo: Geo, year: number): { name: string; lon: number; lat: number } {
  const entries = politiesAt(geo.polities, year);
  const withCapital = entries.find((entry) => entry.polity.kind === 'central' && entry.capital) ?? entries.find((entry) => entry.capital);
  if (withCapital?.capital) return { name: withCapital.capital.place, lon: withCapital.capital.lon, lat: withCapital.capital.lat };
  return { name: '洛阳', lon: 112.45, lat: 34.62 };
}

const GROUND_PIXELS = 2048;
/** 地面上从图心到图边大约多少经度。 */
const GROUND_REACH = 40;

/**
 * 「柱立山河」的地面：以都城为中心画一张方形舆图（陆地、河流、政权淡晕与名字、都城、视野里事件的地点和路线），
 * 四周渐隐成透明，铺在立体时空柱脚下。字写得大，斜着看也认得出。
 */
let reliefPixels: Promise<ImageData | null> | null = null;
/** 柱立山河要逐点取阴影：把地形阴影图读成像素（只读一次；读不到就不画地形）。 */
export function loadReliefPixels(): Promise<ImageData | null> {
  reliefPixels ??= new Promise((done) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return done(null);
      context.drawImage(image, 0, 0);
      done(context.getImageData(0, 0, canvas.width, canvas.height));
    };
    image.onerror = () => done(null);
    image.src = RELIEF_URL;
  });
  return reliefPixels;
}

const RELIEF_GRID = 1024;
const groundReliefCache = new Map<string, HTMLCanvasElement>();
/**
 * 柱下地图的地形阴影：柱下地图以当年都城为中心（方位投影），和阴影图的投影不同，
 * 所以逐点换算（画布 → 经纬度 → 阴影图上的位置）取阴影，画成半透明的褐色。中心不变就复用。
 */
function groundRelief(projection: GeoProjection, size: number, pixels: ImageData, key: string) {
  const cached = groundReliefCache.get(key);
  if (cached) return cached;
  const reference = projectionFor().scale(reliefMeta.scale).translate(reliefMeta.translate as [number, number]);
  const [x0, y0, x1, y1] = reliefMeta.bounds;
  const canvas = document.createElement('canvas');
  canvas.width = RELIEF_GRID;
  canvas.height = RELIEF_GRID;
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  const out = context.createImageData(RELIEF_GRID, RELIEF_GRID);
  const step = size / RELIEF_GRID;
  for (let v = 0; v < RELIEF_GRID; v++) {
    for (let u = 0; u < RELIEF_GRID; u++) {
      const coords = projection.invert?.([(u + 0.5) * step, (v + 0.5) * step]);
      if (!coords) continue;
      const point = reference(coords);
      if (!point) continue;
      const px = Math.floor(((point[0] - x0) / (x1 - x0)) * pixels.width);
      const py = Math.floor(((point[1] - y0) / (y1 - y0)) * pixels.height);
      if (px < 0 || py < 0 || px >= pixels.width || py >= pixels.height) continue;
      const shade = 255 - pixels.data[(py * pixels.width + px) * 4];
      if (shade <= 0) continue;
      const at = (v * RELIEF_GRID + u) * 4;
      out.data[at] = 72;
      out.data[at + 1] = 54;
      out.data[at + 2] = 34;
      out.data[at + 3] = Math.min(255, shade * 1.25);
    }
  }
  context.putImageData(out, 0, 0);
  if (groundReliefCache.size > 6) groundReliefCache.clear();
  groundReliefCache.set(key, canvas);
  return canvas;
}

export function drawGroundCanvas(geo: Geo, options: { year: number; events: MapEvent[]; font: string; relief?: ImageData | null }) {
  const size = GROUND_PIXELS;
  const center = groundCenter(geo, options.year);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return { canvas, center };
  const projection = geoAzimuthalEqualArea()
    .rotate([-center.lon, -center.lat])
    .scale(size / 2 / ((GROUND_REACH * Math.PI) / 180))
    .translate([size / 2, size / 2]);
  const at = (lon: number, lat: number) => projection([lon, lat]) ?? [Number.NaN, Number.NaN];
  const path = geoPath(projection, context);

  context.fillStyle = '#f3ead6';
  context.fillRect(0, 0, size, size);
  context.beginPath();
  path(geo.land);
  context.fillStyle = '#e7d6ae';
  context.fill();
  // 山川地势：阴影只留在陆地以内。
  if (options.relief) {
    context.save();
    context.clip();
    context.imageSmoothingEnabled = true;
    context.drawImage(groundRelief(projection, size, options.relief, `${center.name}|${center.lon}|${center.lat}`), 0, 0, size, size);
    context.restore();
    context.beginPath();
    path(geo.land);
  }
  context.strokeStyle = '#8a7d68';
  context.lineWidth = 2.4;
  context.stroke();
  context.strokeStyle = '#6f8f91';
  context.lineCap = 'round';
  geo.rivers.features.forEach((feature) => {
    const rank = feature.properties.rank;
    context.beginPath();
    path(feature);
    context.globalAlpha = rank <= 5 ? 0.9 : 0.55;
    context.lineWidth = rank <= 3 ? 5 : rank <= 5 ? 3.4 : 2;
    context.stroke();
  });
  context.globalAlpha = 1;

  // 政权：核心地区一圈淡晕，名字写在上方；都城画一枚小印。
  const colors: Record<PolityKind, string> = { central: '184,72,60', regional: '138,106,60', steppe: '109,127,79', neighbor: '111,127,143' };
  const entries = politiesAt(geo.polities, options.year);
  // 势力范围：裁到陆地、糊开边缘的淡彩。
  const { shapes } = shapesAt(geo.polities, options.year, (lon, lat) => at(lon, lat) as [number, number]);
  context.save();
  context.beginPath();
  path(geo.land);
  context.clip();
  context.filter = 'blur(10px)';
  context.globalAlpha = 0.34;
  shapes.forEach((shape) => {
    context.fillStyle = shape.color;
    context.fill(new Path2D(polygonsToPath(shape.polygons)));
  });
  context.restore();
  const drawnShapes = new Map(shapes.map((shape) => [shape.polity, shape]));
  entries.filter(({ polity }) => !drawnShapes.has(polity)).forEach(({ polity, core }) => {
    const [x, y] = at(core.lon, core.lat);
    const [ex, ey] = at(core.lon + core.spread, core.lat);
    const r = Math.hypot(ex - x, ey - y);
    if (!Number.isFinite(r) || r <= 0) return;
    const gradient = context.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, `rgba(${colors[polity.kind]},${polity.kind === 'central' ? 0.3 : 0.22})`);
    gradient.addColorStop(0.6, `rgba(${colors[polity.kind]},0.09)`);
    gradient.addColorStop(1, `rgba(${colors[polity.kind]},0)`);
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  });

  // 路线与事件地点。
  const routeColors: Record<RouteKind, string> = { march: '#a8322a', flight: '#4a3c2c', mission: '#2f6f73', voyage: '#2f6f73', move: '#8a6a3c' };
  options.events.forEach((event) => {
    const stops = (event.route?.stops ?? []).map((name) => geo.places.get(name)).filter((place): place is Place => Boolean(place));
    if (!event.route || stops.length < 2) return;
    const points = stops.map((place) => at(place.lon, place.lat));
    context.beginPath();
    const d = new Path2D(arcPath(points as Array<[number, number]>));
    context.setLineDash([14, 10]);
    context.strokeStyle = routeColors[event.route.kind];
    context.lineWidth = 3.5;
    context.stroke(d);
    context.setLineDash([]);
  });
  const placed = new Map<string, { place: Place; importance: number; count: number }>();
  options.events.forEach((event) => event.places.forEach((name) => {
    const place = geo.places.get(name);
    if (!place) return;
    const item = placed.get(name) ?? { place, importance: 3, count: 0 };
    item.importance = Math.min(item.importance, event.importance);
    item.count += 1;
    placed.set(name, item);
  }));
  context.textBaseline = 'middle';
  [...placed.values()].sort((a, b) => b.importance - a.importance).forEach(({ place, importance, count }) => {
    const [x, y] = at(place.lon, place.lat);
    if (!Number.isFinite(x)) return;
    context.beginPath();
    context.arc(x, y, importance === 1 ? 11 : importance === 2 ? 8.5 : 6.5, 0, Math.PI * 2);
    context.fillStyle = '#a8322a';
    context.fill();
    context.lineWidth = 4;
    context.strokeStyle = '#fdf1dc';
    context.stroke();
    context.font = `${importance === 1 ? 28 : 23}px ${options.font}`;
    context.lineWidth = 6;
    context.strokeStyle = 'rgba(246,238,220,.9)';
    const label = count > 1 ? `${place.name} ${count}` : place.name;
    context.strokeText(label, x + 16, y);
    context.fillStyle = '#2b2118';
    context.fillText(label, x + 16, y);
  });

  context.textAlign = 'center';
  entries.forEach(({ polity, core, capital }) => {
    if (capital) {
      const [cx, cy] = at(capital.lon, capital.lat);
      context.save();
      context.translate(cx, cy);
      context.rotate(Math.PI / 4);
      context.fillStyle = polity.kind === 'central' ? '#a8322a' : '#fdf1dc';
      context.strokeStyle = polity.kind === 'central' ? '#a8322a' : '#8a6a3c';
      context.lineWidth = 3;
      context.fillRect(-7, -7, 14, 14);
      context.strokeRect(-7, -7, 14, 14);
      context.restore();
    }
    const shape = drawnShapes.get(polity);
    const [x, y] = shape ? shape.center : at(core.lon, core.lat);
    const fontSize = polity.kind === 'central' ? 60 : polity.kind === 'neighbor' ? 34 : 42;
    context.font = `${polity.kind === 'central' ? 700 : 400} ${fontSize}px ${options.font}`;
    context.lineWidth = 10;
    context.strokeStyle = 'rgba(246,238,220,.85)';
    const label = [...polity.name].join(' ');
    const ty = shape ? y + fontSize * 0.35 : y - (polity.kind === 'central' ? 70 : 40);
    context.strokeText(label, x, ty);
    context.fillStyle = polity.kind === 'central' ? '#9c2f26' : polity.kind === 'steppe' ? '#55663c' : '#6b4f2f';
    context.fillText(label, x, ty);
  });

  // 四周渐隐：地面没有硬边，像从宣纸里浮出来。
  context.globalCompositeOperation = 'destination-in';
  const fade = context.createRadialGradient(size / 2, size / 2, size * 0.3, size / 2, size / 2, size / 2);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = fade;
  context.fillRect(0, 0, size, size);
  context.globalCompositeOperation = 'source-over';
  return { canvas, center };
}
