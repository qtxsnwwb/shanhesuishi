/** 战役沙盘的舆图：在浏览器里画。底图是地形晕渲、大河、海岸线（不画疆界）；
    每一步画出当步的行军箭头、统帅所在、交战与火攻等标记，前几步的路线淡淡留着。 */
import { geoConicEqualArea, geoPath } from 'd3-geo';
import type { FeatureCollection } from 'geojson';
import reliefMeta from './relief.json';
// 各战役各视野的精细地形图（scripts/relief/battle-relief.mjs 生成）；没有时退回全国小比例尺的 relief.jpg。
import battleRelief from './battle-relief.json';
import { resolvePoint, type Battle, type BattlePhase, type Coord, type MarkKind, type MoveKind } from './battles';

const SVG = 'http://www.w3.org/2000/svg';
export const BATTLE_WIDTH = 900;
export const BATTLE_HEIGHT = 680;
const FIRE = '#d9531e';
const MARK_GLYPH: Record<MarkKind, string> = { battle: '战', fire: '火', surrender: '降', council: '盟', plague: '疫' };

/** 文字宽度（以一个汉字为 1，数字、字母约半个字宽），估地名、牌子占多宽。 */
const textUnits = (text: string) => [...text].reduce((sum, char) => sum + (/[\u2E80-\uFFFF]/.test(char) ? 1 : 0.56), 0);
const element = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number> = {}) => {
  const node = document.createElementNS(SVG, name);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
  return node;
};
const text = (content: string, attrs: Record<string, string | number>) => {
  const node = element('text', attrs);
  node.textContent = content;
  return node;
};

/** 过几个点的平滑曲线（Catmull-Rom 换成三次贝塞尔）；只有两点时稍微拱一点，像手画的箭头。 */
function smoothPath(points: Array<[number, number]>): string {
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

export type BattleMap = { show: (index: number, animate?: boolean) => void };

export function renderBattleMap(svg: SVGSVGElement, battle: Battle, geo: { land: FeatureCollection; rivers: FeatureCollection; lakes?: FeatureCollection }, places: Record<string, Coord>): BattleMap {
  type View = Battle['view'];
  let projection = geoConicEqualArea();
  let at = (point: Coord) => projection([point.lon, point.lat]) as [number, number];
  let path = geoPath(projection);
  svg.setAttribute('viewBox', `0 0 ${BATTLE_WIDTH} ${BATTLE_HEIGHT}`);
  svg.replaceChildren();

  // ---------- 不随视野变的：箭头、火光 ----------
  const defs = element('defs');
  const clip = element('clipPath', { id: 'battle-land' });
  const clipPath = element('path');
  clip.append(clipPath);
  defs.append(clip);
  battle.sides.forEach((side) => {
    const marker = element('marker', { id: `battle-arrow-${side.id}`, viewBox: '0 0 10 10', refX: 7, refY: 5, markerWidth: 4.2, markerHeight: 4.2, orient: 'auto-start-reverse' });
    marker.append(element('path', { d: 'M0,0 L10,5 L0,10 L2.5,5 Z', fill: side.color }));
    defs.append(marker);
  });
  const fireMarker = element('marker', { id: 'battle-arrow-fire', viewBox: '0 0 10 10', refX: 7, refY: 5, markerWidth: 4.2, markerHeight: 4.2, orient: 'auto' });
  fireMarker.append(element('path', { d: 'M0,0 L10,5 L0,10 L2.5,5 Z', fill: FIRE }));
  const glow = element('radialGradient', { id: 'battle-fire-glow' });
  glow.append(element('stop', { offset: '0%', 'stop-color': '#ffcf5a', 'stop-opacity': 0.95 }), element('stop', { offset: '55%', 'stop-color': FIRE, 'stop-opacity': 0.55 }), element('stop', { offset: '100%', 'stop-color': FIRE, 'stop-opacity': 0 }));
  defs.append(fireMarker, glow);

  const base = element('g', { class: 'bt-base' });
  const placeLayer = element('g', { class: 'bt-places' });
  const trails = element('g', { class: 'bt-trails' });
  const moves = element('g', { class: 'bt-moves' });
  const marks = element('g', { class: 'bt-marks' });
  const units = element('g', { class: 'bt-units' });
  const wind = element('g', { class: 'bt-wind' });
  svg.append(defs, base, placeLayer, trails, moves, marks, units, wind);

  // 出现过的地名：小圆点加名字。
  const named = new Set<string>();
  battle.phases.forEach((phase) => {
    phase.moves.forEach((move) => move.path.forEach((point) => typeof point === 'string' && named.add(point)));
    phase.units.forEach((unit) => named.add(unit.place));
    phase.marks.forEach((mark) => named.add(mark.place));
  });

  /** 换视野：每一步可以有自己的范围（决战时拉近），按新范围重画底图和地名；字号、线宽不随缩放变。 */
  let viewKey = '';
  function setView(view: View): boolean {
    const key = `${view.west},${view.south},${view.east},${view.north}`;
    if (key === viewKey) return false;
    viewKey = key;
    const { west, south, east, north } = view;
    // 顺时针：左下、左上、右上、右下。
    const box = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[west, south], [west, north], [east, north], [east, south], [west, south]]] } };
    projection = geoConicEqualArea().parallels([25, 47]).rotate([-105, 0])
      .fitExtent([[16, 16], [BATTLE_WIDTH - 16, BATTLE_HEIGHT - 16]], box as never).clipExtent([[0, 0], [BATTLE_WIDTH, BATTLE_HEIGHT]]);
    at = (point: Coord) => projection([point.lon, point.lat]) as [number, number];
    path = geoPath(projection).digits(1);
    const land = path(geo.land) ?? '';
    clipPath.setAttribute('d', land);
    // 地形晕渲：参考投影里的位置换算到这张图（同一种投影只差缩放和平移）。
    const ratio = projection.scale() / reliefMeta.scale;
    const [tx, ty] = projection.translate();
    const [rx, ry] = reliefMeta.translate;
    const [x0, y0, x1, y1] = reliefMeta.bounds;
    const detailed = (battleRelief as Record<string, Record<string, string>>)[battle.name]?.[key];
    // 放得越大，河流画得越粗一点。
    const zoom = Math.min(3, Math.max(1, 6.4 / (east - west)));
    base.replaceChildren(
      element('rect', { width: BATTLE_WIDTH, height: BATTLE_HEIGHT, class: 'bt-sea' }),
      element('path', { d: land, class: 'bt-land' }),
      detailed
        ? element('image', { href: detailed, class: 'bt-relief is-detailed', 'clip-path': 'url(#battle-land)', preserveAspectRatio: 'none', x: 0, y: 0, width: BATTLE_WIDTH, height: BATTLE_HEIGHT })
        : element('image', {
          href: '/data/relief.jpg', class: 'bt-relief', 'clip-path': 'url(#battle-land)', preserveAspectRatio: 'none',
          x: ((x0 - rx) * ratio + tx).toFixed(1), y: ((y0 - ry) * ratio + ty).toFixed(1),
          width: ((x1 - x0) * ratio).toFixed(1), height: ((y1 - y0) * ratio).toFixed(1),
        }),
      ...geo.rivers.features.map((feature) => {
        const rank = Number(feature.properties?.rank ?? 6);
        return element('path', { d: path(feature) ?? '', class: 'bt-river', 'stroke-width': (Math.max(1, 5 - rank * 0.6) * zoom).toFixed(1) });
      }),
      // 湖泊（今湖岸线，示意）：画在河流之上、海岸线之下。
      element('path', { d: geo.lakes ? path(geo.lakes) ?? '' : '', class: 'bt-lake' }),
      element('path', { d: land, class: 'bt-coast' }),
      ...battle.labels.map((label) => {
        const [x, y] = at(label);
        return text(label.text, { x, y, class: 'bt-water-label' });
      }),
    );
    return true;
  }
  /** 地名：每一步重画。这一步用到的地名优先标出；别的地名离已标的太近（挤在一起）就先不标，等拉近的步骤再出现。 */
  const placesUsedIn = (phase: Battle['phases'][number]) => {
    const used = new Set<string>();
    phase.moves.forEach((move) => move.path.forEach((point) => typeof point === 'string' && used.add(point)));
    phase.units.forEach((unit) => used.add(unit.place));
    phase.marks.forEach((mark) => used.add(mark.place));
    return used;
  };
  function drawPlaces(phase: Battle['phases'][number]) {
    placeLayer.replaceChildren();
    const used = placesUsedIn(phase);
    // 已占的地方：标出的地名字框，以及这一步统帅牌子（立在地点上方）的位置。
    type Box = { x0: number; y0: number; x1: number; y1: number };
    const taken: Box[] = [];
    const hits = (box: Box) => taken.some((other) => box.x0 < other.x1 && box.x1 > other.x0 && box.y0 < other.y1 && box.y1 > other.y0);
    phase.units.forEach((unit) => {
      const point = resolvePoint(unit.place, battle, places);
      if (!point) return;
      const [x, y] = at(point);
      const half = (textUnits(unit.text) * 15 + 16) / 2;
      taken.push({ x0: x - half, y0: y - 48, x1: x + half, y1: y - 10 });
    });
    [...named].sort((a, b) => Number(used.has(b)) - Number(used.has(a))).forEach((name) => {
      const point = resolvePoint(name, battle, places);
      if (!point) return;
      const [x, y] = at(point);
      if (x < 0 || y < 0 || x > BATTLE_WIDTH || y > BATTLE_HEIGHT) return;
      const left = battle.places[name]?.label === 'left';
      const width = textUnits(name) * 14;
      const box = left ? { x0: x - 8 - width, y0: y - 20, x1: x + 4, y1: y + 4 } : { x0: x - 4, y0: y - 20, x1: x + 8 + width, y1: y + 4 };
      if (!used.has(name) && hits(box)) return;
      taken.push(box);
      placeLayer.append(element('circle', { cx: x, cy: y, r: 3.2, class: 'bt-place-dot' }), text(name, { x: left ? x - 6 : x + 6, y: y - 6, class: 'bt-place-label', 'data-place': name, 'text-anchor': left ? 'end' : 'start' }));
    });
  }
  const sideOf = new Map(battle.sides.map((side) => [side.id, side]));

  // 河道折线（经纬度）：水军、火船的路线贴着河走。
  const riverLines: Array<Array<[number, number]>> = geo.rivers.features.flatMap((feature) => {
    const geometry = feature.geometry;
    if (geometry.type === 'LineString') return [geometry.coordinates as Array<[number, number]>];
    if (geometry.type === 'MultiLineString') return geometry.coordinates as Array<Array<[number, number]>>;
    return [];
  });
  /** 两地之间沿河的一段：两端都离同一条河不远（约 40 公里内）时，取河上两点之间的折点；否则返回 null。 */
  const alongRiver = (from: Coord, to: Coord): Coord[] | null => {
    let best: { line: Array<[number, number]>; i: number; j: number; cost: number } | null = null;
    const nearest = (line: Array<[number, number]>, point: Coord) => {
      let index = 0;
      let dist = Infinity;
      line.forEach(([lon, lat], k) => {
        const d = Math.hypot((lon - point.lon) * Math.cos((point.lat * Math.PI) / 180), lat - point.lat);
        if (d < dist) { dist = d; index = k; }
      });
      return { index, dist };
    };
    riverLines.forEach((line) => {
      const a = nearest(line, from);
      const b = nearest(line, to);
      if (a.dist > 0.4 || b.dist > 0.4 || a.index === b.index) return;
      if (!best || a.dist + b.dist < best.cost) best = { line, i: a.index, j: b.index, cost: a.dist + b.dist };
    });
    if (!best) return null;
    const { line, i, j } = best as { line: Array<[number, number]>; i: number; j: number };
    const segment = i < j ? line.slice(i, j + 1) : line.slice(j, i + 1).reverse();
    return [from, ...segment.slice(1, -1).map(([lon, lat]) => ({ lon, lat })), to];
  };
  const movePath = (move: BattlePhase['moves'][number]) => {
    const coords = move.path.map((point) => resolvePoint(point, battle, places)).filter((point): point is NonNullable<typeof point> => Boolean(point));
    let route: Coord[] = coords;
    if (move.kind === 'naval') {
      route = [coords[0]];
      for (let k = 1; k < coords.length; k += 1) route.push(...(alongRiver(coords[k - 1], coords[k]) ?? [coords[k - 1], coords[k]]).slice(1));
    }
    const points = route.map(at);
    return { d: smoothPath(points), points };
  };
  const kindClass = (kind: MoveKind = 'advance') => `bt-move bt-${kind}`;

  // 已经放了文字的地方（矩形），行军说明放置时避开。
  type Box = { x0: number; y0: number; x1: number; y1: number };
  let occupied: Box[] = [];
  const CHAR = 14.5;
  const boxOf = (x: number, y: number, chars: number, anchor: 'start' | 'middle' | 'end', size = 14): Box => {
    const width = chars * CHAR * (size / 14);
    const x0 = anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2;
    return { x0, y0: y - size, x1: x0 + width, y1: y + 4 };
  };
  const overlaps = (box: Box) => box.x0 < 4 || box.x1 > BATTLE_WIDTH - 4 || box.y0 < 4 || box.y1 > BATTLE_HEIGHT - 4
    || occupied.some((other) => box.x0 < other.x1 && box.x1 > other.x0 && box.y0 < other.y1 && box.y1 > other.y0);

  function drawMoves(phase: BattlePhase, animate: boolean) {
    phase.moves.forEach((move, i) => {
      const side = sideOf.get(move.side)!;
      const { d, points } = movePath(move);
      const fire = move.kind === 'fire';
      const line = element('path', {
        d, class: kindClass(move.kind), stroke: fire ? FIRE : side.color,
        'marker-end': `url(#battle-arrow-${fire ? 'fire' : side.id})`,
      });
      moves.append(line);
      // 火攻画成并行的几条航线，像一支火船队；其余的一条。
      const lines = [line];
      if (fire) {
        const [sx, sy] = points[0];
        const [ex, ey] = points[points.length - 1];
        const norm = Math.hypot(ex - sx, ey - sy) || 1;
        const [px, py] = [-(ey - sy) / norm, (ex - sx) / norm];
        [-1, 1].forEach((k) => {
          const copy = line.cloneNode() as SVGPathElement;
          copy.setAttribute('transform', `translate(${(px * k * 16).toFixed(1)} ${(py * k * 16).toFixed(1)})`);
          moves.append(copy);
          lines.push(copy);
        });
      }
      if (animate && !['retreat', 'envoy'].includes(move.kind ?? 'advance')) {
        lines.forEach((path, k) => {
          const length = path.getTotalLength();
          path.style.strokeDasharray = `${length}`;
          path.style.strokeDashoffset = `${length}`;
          path.style.animation = `bt-draw ${fire ? 1.6 : 1.1}s ${(i * 0.35 + k * 0.15).toFixed(2)}s ease-out forwards`;
        });
      }
      // 路线没写说明时，用路线上坐标点的说明（如「自北方南下」）。
      const moveText = move.text ?? move.path.map((point) => (typeof point === 'string' ? undefined : point.text)).find(Boolean);
      if (moveText) {
        // 依次试：路线 40%、60%、25% 处，往两侧、近一点远一点，挑第一个不和已有文字重叠的位置。
        const length = line.getTotalLength();
        const label = moveText;
        const gap = fire ? 34 : 16; // 火船队有宽度，说明要让得更远
        type Spot = { x: number; y: number; anchor: 'start' | 'middle' | 'end' };
        let placed: Spot | null = null;
        let fallback: Spot | null = null;
        for (const at of [0.4, 0.6, 0.25, 0.75]) {
          const here = line.getPointAtLength(length * at);
          const ahead = line.getPointAtLength(Math.min(length, length * at + 4));
          let nx = -(ahead.y - here.y);
          let ny = ahead.x - here.x;
          const norm = Math.hypot(nx, ny) || 1;
          nx /= norm;
          ny /= norm;
          if (ny > 0) { nx = -nx; ny = -ny; }
          for (const k of fire ? [-1, 1, -1.8, 1.8] : [1, -1, 2.2, -2.2]) {
            const x = here.x + nx * gap * k;
            const y = here.y + ny * gap * k + (ny * k > 0 ? 12 : 0);
            const anchor: 'start' | 'middle' | 'end' = Math.abs(nx) > 0.6 ? (nx * k > 0 ? 'start' : 'end') : 'middle';
            fallback ??= { x, y, anchor };
            if (!overlaps(boxOf(x, y, [...label].length, anchor))) { placed = { x, y, anchor }; break; }
          }
          if (placed) break;
        }
        const spot = placed ?? fallback!;
        occupied.push(boxOf(spot.x, spot.y, [...label].length, spot.anchor));
        moves.append(text(label, { x: spot.x, y: spot.y, class: 'bt-move-label', fill: fire ? FIRE : side.color, 'text-anchor': spot.anchor }));
      }
    });
  }

  function drawTrails(phase: BattlePhase) {
    phase.moves.forEach((move) => {
      const side = sideOf.get(move.side)!;
      trails.append(element('path', { d: movePath(move).d, class: 'bt-trail', stroke: move.kind === 'fire' ? FIRE : side.color }));
    });
  }

  function drawMarks(phase: BattlePhase) {
    phase.marks.forEach((mark) => {
      const point = resolvePoint(mark.place, battle, places);
      if (!point) return;
      const [x, y] = at(point);
      const group = element('g', { class: `bt-mark bt-mark-${mark.kind}`, transform: `translate(${x} ${y})` });
      if (mark.kind === 'fire') group.append(element('circle', { r: 46, fill: 'url(#battle-fire-glow)', class: 'bt-fire-glow' }));
      group.append(element('rect', { x: -13, y: -13, width: 26, height: 26, rx: 3, class: 'bt-mark-seal' }), text(MARK_GLYPH[mark.kind], { y: 1, class: 'bt-mark-glyph' }));
      const markLabel = mark.text.includes(mark.place) ? mark.text : `${mark.place} · ${mark.text}`;
      group.append(text(markLabel, { x: 0, y: 32, class: 'bt-mark-label' }));
      occupied.push({ x0: x - 15, y0: y - 15, x1: x + 15, y1: y + 15 }, boxOf(x, y + 32, [...markLabel].length, 'middle'));
      marks.append(group);
    });
  }

  function drawUnits(phase: BattlePhase) {
    const stacked = new Map<string, number>();
    phase.units.forEach((unit) => {
      const point = resolvePoint(unit.place, battle, places);
      if (!point) return;
      const side = sideOf.get(unit.side)!;
      const [x, y] = at(point);
      const n = stacked.get(unit.place) ?? 0;
      stacked.set(unit.place, n + 1);
      // 同一地点的几支人马上下错开；旗子竖在地点上方。
      const marked = phase.marks.some((mark) => mark.place === unit.place);
      const flagY = y - (marked ? 52 : 30) - n * 30;
      const width = [...unit.text].length * 15 + 16;
      const group = element('g', { class: 'bt-unit', 'data-side': unit.side });
      group.append(
        element('line', { x1: x, y1: y, x2: x, y2: flagY + 10, stroke: side.color, 'stroke-width': 2 }),
        element('rect', { x: x - width / 2, y: flagY - 11, width, height: 22, rx: 2, fill: side.color, class: 'bt-unit-flag' }),
        text(unit.text, { x, y: flagY + 1, class: 'bt-unit-label' }),
        element('circle', { cx: x, cy: y, r: 5, fill: side.color, class: 'bt-unit-dot' }),
      );
      units.append(group);
      occupied.push({ x0: x - width / 2, y0: flagY - 11, x1: x + width / 2, y1: flagY + 11 });
    });
  }

  function drawWind(phase: BattlePhase) {
    if (!phase.wind) return;
    // 风从哪个方位吹来（0 为北、顺时针）；箭头指向风吹去的方向。
    const cx = BATTLE_WIDTH - 70;
    const cy = 70;
    const group = element('g', { transform: `translate(${cx} ${cy})` });
    group.append(element('circle', { r: 34, class: 'bt-wind-ring' }));
    const arrow = element('g', { transform: `rotate(${phase.wind.from + 180})` });
    arrow.append(element('path', { d: 'M0,24 L0,-22 M-8,-12 L0,-24 L8,-12', class: 'bt-wind-arrow' }));
    group.append(arrow, text(phase.wind.text, { y: 54, class: 'bt-wind-label' }));
    wind.append(group);
  }

  return {
    show(index: number, animate = true) {
      trails.replaceChildren();
      moves.replaceChildren();
      marks.replaceChildren();
      units.replaceChildren();
      wind.replaceChildren();
      const phase = battle.phases[index];
      if (setView(phase.view ?? battle.view) && animate) {
        // 换了视野：整张图淡入，像镜头推近或拉远。
        svg.classList.remove('bt-refocus');
        void svg.getBoundingClientRect();
        svg.classList.add('bt-refocus');
      }
      drawPlaces(phase);
      battle.phases.slice(0, index).forEach(drawTrails);
      // 有标记的地方，标记下面已经写了说明，地名先藏起来免得叠在一起。
      const markedPlaces = new Set(phase.marks.map((mark) => mark.place));
      placeLayer.querySelectorAll<SVGTextElement>('[data-place]').forEach((label) => label.classList.toggle('is-marked', markedPlaces.has(label.dataset.place ?? '')));
      occupied = [];
      placeLayer.querySelectorAll<SVGTextElement>('[data-place]').forEach((label) => {
        if (label.classList.contains('is-marked')) return;
        const x = Number(label.getAttribute('x'));
        const y = Number(label.getAttribute('y'));
        occupied.push(boxOf(x, y, [...(label.textContent ?? '')].length, label.getAttribute('text-anchor') === 'end' ? 'end' : 'start', 15));
      });
      drawMarks(phase);
      drawUnits(phase);
      drawMoves(phase, animate);
      drawWind(phase);
    },
  };
}
