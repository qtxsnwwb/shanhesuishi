/** 山河变迁的舆图：当时的大河画实线，决口分出的水画细一点，断流的旧河道留成沙黄色，今天的河道用虚线对照。 */
import { geoPath } from 'd3-geo';
import type { FeatureCollection } from 'geojson';
import { element, nationalRelief, smoothPath, text, viewProjection, type MapView } from './map-kit';
import { overlayOf, pastCourses, type CourseRole, type LonLat, type RiverPlace, type RiverScene, type RiverTopic } from './river-model';

export const RIVER_WIDTH = 900;
export const RIVER_HEIGHT = 680;
export type RiverGeo = { land: FeatureCollection; rivers: FeatureCollection; lakes: FeatureCollection };
/** 今黄河在郑州附近（东经 113.5 度）以下单独画成「今河道」；以上古今大体相同。 */
const SPLIT_LON = 113.5;
/** 明代以后才形成或扩大的湖，早先的图上不画。 */
const LATE_LAKES = new Set(['Hongze Hu', 'Weishan Hu', 'Dongping Hu', 'Gaoyou Hu']);
let serial = 0;

/** 把底图里的今黄河在郑州附近切开。 */
function splitYellowRiver(rivers: FeatureCollection) {
  const upper: LonLat[][] = [];
  const lower: LonLat[][] = [];
  rivers.features.filter((feature) => feature.properties?.name === 'Huang').forEach(({ geometry }) => {
    const lines = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.type === 'MultiLineString' ? geometry.coordinates : [];
    (lines as LonLat[][]).forEach((line) => {
      let current: LonLat[] = [];
      let side: boolean | null = null;
      line.forEach((point) => {
        const east = point[0] > SPLIT_LON;
        if (side !== null && east !== side) {
          current.push(point);
          (side ? lower : upper).push(current);
          current = [];
        }
        side = east;
        current.push(point);
      });
      if (current.length > 1) (side ? lower : upper).push(current);
    });
  });
  return { upper, lower };
}

export type SceneOptions = {
  view: MapView;
  /** 旧河道（断流的）。 */
  past?: string[];
  relief?: string;
  /** 小图：只画陆地和河道，不写字。 */
  mini?: boolean;
  animate?: boolean;
  /** 总图：每条线一色，data-course 记它是第几条。 */
  overlay?: boolean;
};

export function drawRiverScene(svg: SVGSVGElement, topic: RiverTopic, scene: RiverScene, geo: RiverGeo, options: SceneOptions) {
  const { view, past = [], relief, mini = false, animate = false, overlay = false } = options;
  const projection = viewProjection(view, RIVER_WIDTH, RIVER_HEIGHT, topic.kind === 'city');
  const at = (point: LonLat) => projection(point) as [number, number];
  const path = geoPath(projection).digits(1);
  const id = `rv-${(serial += 1)}`;
  const line = (points: LonLat[], attrs: Record<string, string | number>) => element('path', { d: smoothPath(points.map(at)), ...attrs });
  const blob = (points: LonLat[], attrs: Record<string, string | number>) => line([...points, points[0]], attrs);
  const polygon = (points: LonLat[], attrs: Record<string, string | number>) => element('path', { d: `M${points.map((point) => at(point).map((n) => n.toFixed(1)).join(',')).join('L')}Z`, ...attrs });
  const lines = (list: LonLat[][], cls: string) => element('path', { d: list.map((points) => path({ type: 'LineString', coordinates: points }) ?? '').join(''), class: cls });

  svg.setAttribute('viewBox', `0 0 ${RIVER_WIDTH} ${RIVER_HEIGHT}`);
  const canal = topic.kind === 'canal';
  svg.classList.toggle('is-mini', mini);
  svg.classList.toggle('is-canal', canal);
  svg.classList.toggle('is-coast', topic.kind === 'coast');
  const road = topic.kind === 'road';
  svg.classList.toggle('is-lake', topic.kind === 'lake');
  const city = topic.kind === 'city';
  const people = topic.kind === 'people';
  svg.classList.toggle('is-people', people);
  svg.classList.toggle('is-road', road);
  svg.classList.toggle('is-city', city);
  // 全国大图上河流只作底图，画细一些。
  svg.classList.toggle('is-wide', (road || people) && view.east - view.west > 30);
  svg.replaceChildren();
  // 城址图只有几十公里宽，全国底图的海岸和河流太粗，整幅按陆地画，江河湖另描。
  const land = city ? `M0,0H${RIVER_WIDTH}V${RIVER_HEIGHT}H0Z` : path(geo.land) ?? '';
  const defs = element('defs');
  const clip = element('clipPath', { id: `${id}-land` });
  clip.append(element('path', { d: land }));
  const hatch = element('pattern', { id: `${id}-hatch`, width: 9, height: 9, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
  hatch.append(element('rect', { width: 9, height: 9, class: 'rv-silt-ground' }), element('line', { x1: 0, y1: 0, x2: 0, y2: 9, class: 'rv-silt-line' }));
  // 迁徙路线的箭头，颜色跟着线走。
  const arrow = element('marker', { id: `${id}-arrow`, viewBox: '0 0 10 10', refX: 6.5, refY: 5, markerWidth: 3.4, markerHeight: 3.4, orient: 'auto-start-reverse' });
  arrow.append(element('path', { d: 'M0,0 L10,5 L0,10 L2.6,5 Z', fill: 'context-stroke' }));
  defs.append(clip, hatch, arrow);
  const onLand = `url(#${id}-land)`;
  svg.append(defs, element('rect', { width: RIVER_WIDTH, height: RIVER_HEIGHT, class: 'bt-sea' }), element('path', { d: land, class: 'bt-land' }));
  if (!mini) {
    svg.append(relief
      ? element('image', { href: relief, class: 'bt-relief is-detailed', 'clip-path': onLand, preserveAspectRatio: 'none', x: 0, y: 0, width: RIVER_WIDTH, height: RIVER_HEIGHT })
      : element('image', { class: 'bt-relief', 'clip-path': onLand, ...nationalRelief(projection) }));
  }

  // 后来淤成的陆地：涂回海的颜色，加斜线。
  (scene.silt ?? []).forEach((name) => svg.append(polygon(topic.silt[name], { class: 'rv-silt', fill: `url(#${id}-hatch)`, 'clip-path': onLand })));
  (scene.isles ?? []).forEach((name) => svg.append(blob(topic.isles![name], { class: 'rv-isle' })));
  (scene.floods ?? []).forEach((name) => svg.append(blob(topic.floods[name], { class: 'rv-flood' })));

  const { upper, lower } = splitYellowRiver(geo.rivers);
  if (!mini && !city) {
    // 道路专题里黄河只是底图，照今天的样子画细线。
    if (road || people) svg.append(lines([...upper, ...lower], 'bt-river rv-context rv-huang'));
    geo.rivers.features.filter((feature) => feature.properties?.name !== 'Huang').forEach((feature) => {
      const rank = Number(feature.properties?.rank ?? 6);
      svg.append(element('path', { d: path(feature) ?? '', class: 'bt-river rv-context', 'stroke-width': Math.max(1, 4 - rank * 0.4).toFixed(1) }));
    });
    const lakes = { ...geo.lakes, features: geo.lakes.features.filter((feature) => scene.lakes || !LATE_LAKES.has(String(feature.properties?.name))) };
    svg.append(element('path', { d: path(lakes) ?? '', class: 'bt-lake' }));
  }
  const groups = overlay ? overlayOf(topic) : [];
  // 湖泊专题里湖面盖在河道上，免得湖中间露出一条线；别的专题湖在下面。
  const drawWaters = () => (scene.waters ?? []).forEach((name) => svg.append(blob(topic.waters[name].points, { class: 'rv-water' })));
  if (topic.kind !== 'lake') drawWaters();
  // 湖泊专题：总图里各期湖面只画轮廓；分期图上用虚线标出今天的湖。
  groups.forEach((item, index) => (item.waters ?? []).forEach((name) => {
    const node = blob(topic.waters[name].points, { class: 'rv-shore', 'data-course': index });
    node.style.stroke = item.color;
    node.style.fill = item.color;
    svg.append(node);
  }));
  if (topic.kind === 'lake' && !scene.lakes && !mini) {
    if (!topic.today) svg.append(element('path', { d: path({ ...geo.lakes, features: geo.lakes.features.filter((feature) => LATE_LAKES.has(String(feature.properties?.name))) }) ?? '', class: 'rv-today' }));
    (topic.today ?? []).filter((name) => !(scene.waters ?? []).includes(name)).forEach((name) => svg.append(blob(topic.waters[name].points, { class: 'rv-today' })));
  }
  if (!city) svg.append(element('path', { d: land, class: 'bt-coast' }));

  // 河道：旧的在下，今河道虚线其次，当时的在最上。
  const labels = element('g', { class: 'rv-labels' });
  /** 城墙照实画折线，只有遗址范围的画成圆滑的圈。 */
  const wall = (name: string, attrs: Record<string, string | number>) => (topic.courses[name].soft ? blob : polygon)(topic.courses[name].points, attrs);
  if (city) past.forEach((name) => svg.append(wall(name, { class: 'rv-course is-past', 'data-course': name })));
  else past.forEach((name) => svg.append(line(topic.courses[name].points, { class: 'rv-course is-past', 'data-course': name })));
  if (!scene.trunk && !mini && !road && !city && !people) {
    const drawn = new Set(scene.courses.map(([name]) => name));
    if (topic.kind === 'lake' || topic.kind === 'coast') {
      // 湖泊、海岸专题的「今天」另有画法，这里不画今黄河。
    } else if (topic.today) topic.today.filter((name) => !drawn.has(name)).forEach((name) => svg.append(line(topic.courses[name].points, { class: 'rv-today' })));
    else svg.append(lines(lower, 'rv-today'));
  }
  (scene.lines ?? []).forEach((name) => {
    const item = topic.lines[name];
    // 御街、中轴线是笔直的街，照折线画。
    svg.append(item.kind === 'axis' ? element('path', { d: `M${item.points.map((point) => at(point).map((n) => n.toFixed(1)).join(',')).join('L')}`, class: 'rv-axis' }) : line(item.points, { class: `rv-${item.kind}` }));
    if (!mini && item.kind === 'divide') {
      // 写在线的东头，画幅切到哪里就跟到哪里。
      const spot = [...item.points].reverse().map(at).find(([x, y]) => x < RIVER_WIDTH - 24 && y > 40 && y < RIVER_HEIGHT - 20);
      // 右边放得下就写在线外，免得压住气泡。
      const outside = spot && spot[0] < RIVER_WIDTH - 110;
      if (spot) labels.append(text(item.name, { x: spot[0] + (outside ? 9 : 0), y: spot[1] + (outside ? 4 : -12), 'text-anchor': outside ? 'start' : 'end', class: 'rv-line-label is-divide' }));
    } else if (!mini) {
      const [x, y] = at(item.at);
      if (x > 20 && x < RIVER_WIDTH - 20 && y > 20 && y < RIVER_HEIGHT - 20) labels.append(text(item.name, { x: x + 7, y, class: `rv-line-label is-${item.kind}` }));
    }
  });
  const order: Record<CourseRole, number> = { sea: 0, past: 1, canal: 2, river: 2, branch: 3, main: city ? 3 : 4, outer: 2, rail: 5 };
  if (!road && !city && !people) svg.append(lines(upper, `rv-course ${canal ? 'is-river' : 'is-main'} rv-trunk`));
  const drawCourse = ([name, role]: [string, CourseRole], i: number) => {
    const course = topic.courses[name];
    if (city && (role === 'main' || role === 'branch' || role === 'outer')) {
      const group = groups.findIndex((item) => item.courses.includes(name));
      const node = wall(name, { class: `rv-course is-${role}${course.soft ? ' is-soft' : ''}`, 'data-course': overlay ? group : name });
      if (overlay && group >= 0) {
        node.style.stroke = groups[group].color;
        node.style.fill = groups[group].color;
      }
      svg.append(node);
      if (animate && role === 'main' && !course.soft) {
        const length = node.getTotalLength();
        node.style.strokeDasharray = `${length}`;
        node.style.strokeDashoffset = `${length}`;
        node.style.animation = 'bt-draw 1.6s ease-out forwards';
      }
      return;
    }
    // 小图只看气泡，箭头缩小了看不清。
    if (people && role === 'main' && mini) return;
    if (role === 'main') svg.append(line(course.points, { class: 'rv-casing' }));
    if (role === 'rail') svg.append(line(course.points, { class: 'rv-rail-bed' }));
    const group = groups.findIndex((item) => item.courses.includes(name));
    const node = line(course.points, { class: `rv-course is-${role}`, 'data-course': overlay ? group : name });
    if (overlay && group >= 0) node.style.stroke = groups[group].color;
    if (people && role === 'main') node.setAttribute('marker-end', `url(#${id}-arrow)`);
    svg.append(node);
    if (animate && !people && (role === 'main' || (role === 'branch' && !road))) {
      const length = node.getTotalLength();
      node.style.strokeDasharray = `${length}`;
      node.style.strokeDashoffset = `${length}`;
      node.style.animation = `bt-draw ${role === 'main' ? 1.8 : 1.2}s ${role === 'main' ? 0 : (0.9 + i * 0.25).toFixed(2)}s ease-out forwards`;
    }
  };
  /** 气泡：面积和份额成正比，大的在下；放得下就把字写在里面。 */
  function drawBubbles() {
    const unit = scene.bubbleUnit ?? 10;
    [...(scene.bubbles ?? [])].sort((a, b) => b.share - a.share).forEach((bubble) => {
      const [x, y] = at([bubble.lon, bubble.lat]);
      const r = Math.max(3, Math.sqrt(bubble.share) * unit);
      const value = bubble.text ?? `${bubble.share < 1 ? bubble.share.toFixed(1) : Math.round(bubble.share)}%`;
      const node = element('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: r.toFixed(1), class: `rv-bubble is-${bubble.side}` });
      const tip = element('title');
      tip.textContent = `${bubble.name}：${bubble.text ?? `${bubble.share.toFixed(1)}%`}`;
      node.append(tip);
      svg.append(node);
      if (bubble.capital) svg.append(element('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: (r + (mini ? 8 : 4)).toFixed(1), class: 'rv-bubble-capital' }));
      if (mini) return;
      if (r >= 25) labels.append(text(bubble.name, { x, y: y - 3, 'text-anchor': 'middle', class: 'rv-bubble-name' }), text(value, { x, y: y + 16, 'text-anchor': 'middle', class: 'rv-bubble-value' }));
      else {
        const gap = r + (bubble.capital ? 9 : 5);
        const spot = bubble.at === 'left' ? { x: x - gap, y: y + 5, 'text-anchor': 'end' } : bubble.at === 'right' ? { x: x + gap, y: y + 5, 'text-anchor': 'start' } : { x, y: bubble.at === 'above' ? y - gap - 2 : y + gap + 11, 'text-anchor': 'middle' };
        const label = element('text', { ...spot, class: 'rv-bubble-name is-small' });
        const number = element('tspan', { class: 'rv-bubble-value', dx: 3 });
        number.textContent = value;
        label.append(bubble.name, number);
        labels.append(label);
      }
    });
  }
  const courses = [...scene.courses].sort((a, b) => order[a[1]] - order[b[1]]);
  if (topic.kind === 'lake') {
    courses.filter(([, role]) => role !== 'canal').forEach(drawCourse);
    drawWaters();
    if (scene.lakes && !mini && !overlay) svg.append(element('path', { d: path(geo.lakes) ?? '', class: 'bt-lake' }));
    courses.filter(([, role]) => role === 'canal').forEach(drawCourse);
  } else {
    if (people) drawBubbles();
    courses.forEach(drawCourse);
  }
  if (mini) return;
  // 运河图上的黄河写出名字
  if (canal || topic.kind === 'coast') scene.courses.filter(([, role]) => role === 'river').forEach(([name]) => {
    const { points, label } = topic.courses[name];
    const fits = ([x, y]: [number, number]) => x > 30 && x < RIVER_WIDTH - 60 && y > 20 && y < RIVER_HEIGHT - 20;
    const [px, py] = at(points[Math.floor(points.length * 0.62)]);
    const spot = [...(label ? [at(label)] : []), [px + 9, py + 15] as [number, number]].find(fits);
    if (spot) labels.append(text(topic.courses[name].name.includes('淮') ? '淮河' : '黄河', { x: spot[0], y: spot[1], class: 'rv-river-label' }));
  });

  // 城址图字多：今天的地标、山名和当期的地名、城门叠在一起时让开。
  const taken = (city ? [...scene.places.map((item) => ({ ...item, text: item.name, gap: 7 })), ...scene.marks.map((item) => ({ ...item, side: ({ above: 'up', below: 'down' } as Record<string, string>)[item.at ?? 'below'] ?? item.at, gap: 14 }))] : []).map((item) => labelBox(at([item.lon, item.lat]), item.text, item.side, item.gap));
  const clash = (box: Box) => taken.some((other) => box.x0 < other.x1 && other.x0 < box.x1 && box.y0 < other.y1 && other.y0 < box.y1);
  if (city) {
    (topic.anchors ?? []).filter((place) => !scene.places.some((other) => other.name === place.name)).forEach((place) => {
      const [x, y] = at([place.lon, place.lat]);
      if (x < 25 || x > RIVER_WIDTH - 25 || y < 25 || y > RIVER_HEIGHT - 45 || clash(labelBox([x, y], place.name, place.side, 7))) return;
      const left = place.side === 'left';
      const middle = place.side === 'down' || place.side === 'up';
      const label = element('text', { x: middle ? x : left ? x - 7 : x + 7, y: place.side === 'down' ? y + 17 : place.side === 'up' ? y - 8 : y + 5, 'text-anchor': middle ? 'middle' : left ? 'end' : 'start', class: 'rv-anchor-label' });
      label.append(place.name);
      labels.append(element('circle', { cx: x, cy: y, r: 3, class: 'rv-anchor' }), label);
    });
    // 比例尺：取占画幅约五分之一的整数公里
    const centre = (view.south + view.north) / 2;
    const [x0] = at([view.west, centre]);
    const [x1] = at([view.east, centre]);
    const perKm = (x1 - x0) / ((view.east - view.west) * 111.32 * Math.cos((centre * Math.PI) / 180));
    const km = [10, 5, 2, 1, 0.5].find((value) => value * perKm <= RIVER_WIDTH * 0.24) ?? 0.5;
    const bar = element('g', { class: 'rv-scale', transform: `translate(26 ${RIVER_HEIGHT - 24})` });
    bar.append(element('path', { d: `M0,-7 V0 H${(km * perKm).toFixed(1)} V-7` }), text(`${km} 公里`, { x: (km * perKm) / 2, y: -10, 'text-anchor': 'middle' }));
    labels.append(bar);
  }

  // 水名、山名、古湖名
  topic.labels.forEach((label) => {
    const [x, y] = at([label.lon, label.lat]);
    if (clash(labelBox([x, y], label.text, 'right', 0))) return;
    if (x > 30 && x < RIVER_WIDTH - 60 && y > 20 && y < RIVER_HEIGHT - 10) labels.append(text(label.text, { x, y, class: label.kind === 'land' ? 'rv-land-label' : 'bt-water-label' }));
  });
  (scene.quiet ? [] : scene.waters ?? []).forEach((name) => {
    const water = topic.waters[name];
    if (water.name === '') return;
    const [x, y] = at([water.lon, water.lat]);
    labels.append(text(water.name ?? name, { x, y: y + 5, class: 'rv-water-label' }));
  });
  (scene.names ?? []).forEach(([name, lon, lat]) => {
    const [x, y] = at([lon, lat]);
    // 钱塘江这类天然河道用水的颜色，和运河分开。
    labels.append(text(name, { x, y, class: people ? 'rv-canal-name is-move' : road ? 'rv-canal-name is-road' : name === '钱塘江' || (!canal && !/运河|新河|渠|汴河|五丈河|漕/.test(name) && !(city && /蔡河|鸿沟|通惠河/.test(name))) ? 'rv-canal-name is-natural' : 'rv-canal-name' }));
  });
  scene.places.forEach((place) => labels.append(...drawPlace(place, at([place.lon, place.lat]))));
  scene.marks.forEach((mark) => {
    const [x, y] = at([mark.lon, mark.lat]);
    const group = element('g', { class: `rv-mark is-${mark.kind}`, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` });
    group.append(mark.kind === 'breach'
      ? element('path', { d: 'M0,-11 L3,-3.5 L11,-3.5 L4.6,1.6 L7,9.5 L0,4.8 L-7,9.5 L-4.6,1.6 L-11,-3.5 L-3,-3.5 Z' })
      : mark.kind === 'pass'
        ? element('path', { d: 'M-9,8 L-9,-8 L-5,-8 L-5,-5 L-2,-5 L-2,-8 L2,-8 L2,-5 L5,-5 L5,-8 L9,-8 L9,8 L3.4,8 L3.4,2.5 A3.4,3.4 0 0 0 -3.4,2.5 L-3.4,8 Z' })
        : element('rect', { x: -5.5, y: -5.5, width: 11, height: 11, transform: 'rotate(45)' }));
    const spot = mark.at === 'above' ? { x: 0, y: -17, anchor: 'middle' } : mark.at === 'left' ? { x: -15, y: 5, anchor: 'end' } : mark.at === 'right' ? { x: 14, y: 5, anchor: 'start' } : { x: 0, y: 26, anchor: 'middle' };
    group.append(text(mark.text, { x: spot.x, y: spot.y, 'text-anchor': spot.anchor, class: 'rv-mark-label' }));
    labels.append(group);
  });
  svg.append(labels);
}

function drawPlace(place: RiverPlace, [x, y]: [number, number]) {
  const left = place.side === 'left';
  const middle = place.side === 'down' || place.side === 'up';
  const label = element('text', { x: middle ? x : left ? x - 7 : x + 7, y: place.side === 'down' ? y + 19 : place.side === 'up' ? y - 9 : y + 5, 'text-anchor': middle ? 'middle' : left ? 'end' : 'start', class: 'bt-place-label' });
  label.append(place.name);
  if (place.modern) {
    const now = element('tspan', { class: 'rv-modern' });
    now.textContent = `（今${place.modern}）`;
    label.append(now);
  }
  return [element('circle', { cx: x, cy: y, r: 3.4, class: 'bt-place-dot' }), label];
}

type Box = { x0: number; x1: number; y0: number; y1: number };
/** 一处标注（圆点加文字）大致占的方框。 */
function labelBox([x, y]: [number, number], name: string, side: string | undefined, gap: number): Box {
  const width = name.length * 15;
  if (side === 'up' || side === 'down') return { x0: x - width / 2, x1: x + width / 2, y0: side === 'up' ? y - gap - 16 : y - 4, y1: side === 'up' ? y + 4 : y + gap + 16 };
  return { x0: side === 'left' ? x - gap - width : x - 4, x1: side === 'left' ? x + 4 : x + gap + width, y0: y - 9, y1: y + 9 };
}

/** 这一期图上要不要画以前的旧迹：单独取景、和全图不挨着的（如良渚）不画。 */
export function stagePast(topic: RiverTopic, index: number) {
  const { view } = topic.stages[index];
  const apart = view && (view.east < topic.view.west || view.west > topic.view.east || view.north < topic.view.south || view.south > topic.view.north);
  return apart ? [] : pastCourses(topic, index);
}

/** 逐步推演的大图。 */
export function renderRiverStages(svg: SVGSVGElement, topic: RiverTopic, geo: RiverGeo, reliefOf: (view: MapView) => string | undefined) {
  return {
    show(index: number, animate = true) {
      drawRiverScene(svg, topic, topic.stages[index], geo, { view: topic.stages[index].view ?? topic.view, past: stagePast(topic, index), relief: reliefOf(topic.stages[index].view ?? topic.view), animate });
    },
  };
}
