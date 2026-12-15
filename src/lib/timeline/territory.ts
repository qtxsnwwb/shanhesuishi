import { Delaunay } from 'd3-delaunay';

/**
 * 势力范围推算：不存、也不画任何边界。每个政权每个时期只有一串「控制的城池/据点」，
 * 这里把同一年所有政权的点放在一起做 Voronoi 剖分：每个点管到离它最近的地方，
 * 但最远不超过一个半径（草原政权大些），所以荒漠、海上这些没人控制的地方留白。
 * 同一政权的格子拼起来就是它的势力范围，交给绘制时铺淡彩、把边缘糊开。
 */

/** 第四项可选：这个点最远管多远（经度），用于山脉、海峡等天然屏障旁的点，免得颜色越过山脊。 */
export type TerritoryPoint = [name: string, lon: number, lat: number, reach?: number];
export type TerritorySpan = { from: number; to: number; points: TerritoryPoint[] };
export type TerritoryKind = 'central' | 'regional' | 'steppe' | 'neighbor';
export type TerritoryPolity = { name: string; kind: TerritoryKind; from: number; territory?: TerritorySpan[] };
export type Shape<P> = {
  polity: P;
  color: string;
  /** 投影后的多边形（每个是一圈点）。 */
  polygons: Array<Array<[number, number]>>;
  /** 投影后点的重心：政权名写在这里。 */
  center: [number, number];
};

/** 淡彩色板：朱、藤黄、石绿、花青、绛紫、赭、黛、青碧、墨、秋香。相近的颜色不挨着放；中原王朝优先用朱。 */
export const TERRITORY_COLORS = ['#c0504a', '#c9a23a', '#6f9a5d', '#4f7f9a', '#8a5a86', '#a8743a', '#56627f', '#4f9a8f', '#6e6a62', '#8f8a3c'];

/** 每个点最多管多远（经度）：草原政权点稀、地盘大，管得远；其余按点的疏密在下限和上限之间取。 */
const REACH: Record<TerritoryKind, { min: number; max: number }> = {
  central: { min: 1.6, max: 6 },
  regional: { min: 1.4, max: 4.5 },
  steppe: { min: 3, max: 8 },
  neighbor: { min: 1.2, max: 3 },
};

const hash = (text: string) => [...text].reduce((sum, char) => (sum * 31 + char.codePointAt(0)!) >>> 0, 7);

/** 凸多边形 subject 用凸多边形 clip 裁剪（Sutherland–Hodgman）。两个都按同一方向绕。 */
export function clipConvex(subject: Array<[number, number]>, clip: Array<[number, number]>) {
  let output = subject;
  const orientation = Math.sign(signedArea(clip)) || 1;
  for (let i = 0; i < clip.length && output.length; i += 1) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const inside = (p: [number, number]) => orientation * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) >= 0;
    // 线段 p→q 与直线 a→b 的交点：p + s·(q−p)，s = −(ab × ap) / (ab × pq)。
    const intersect = (p: [number, number], q: [number, number]): [number, number] => {
      const cross = (u: [number, number], v: [number, number]) => u[0] * v[1] - u[1] * v[0];
      const ab: [number, number] = [b[0] - a[0], b[1] - a[1]];
      const pq: [number, number] = [q[0] - p[0], q[1] - p[1]];
      const denominator = cross(ab, pq);
      const s = denominator === 0 ? 0 : -cross(ab, [p[0] - a[0], p[1] - a[1]]) / denominator;
      return [p[0] + s * pq[0], p[1] + s * pq[1]];
    };
    const input = output;
    output = [];
    input.forEach((current, index) => {
      const previous = input[(index + input.length - 1) % input.length];
      if (inside(current)) {
        if (!inside(previous)) output.push(intersect(previous, current));
        output.push(current);
      } else if (inside(previous)) output.push(intersect(previous, current));
    });
  }
  return output;
}

export function signedArea(ring: Array<[number, number]>) {
  return ring.reduce((sum, [x, y], index) => {
    const [nx, ny] = ring[(index + 1) % ring.length];
    return sum + x * ny - nx * y;
  }, 0) / 2;
}

const circle = (cx: number, cy: number, r: number, sides = 20): Array<[number, number]> =>
  Array.from({ length: sides }, (_, index) => {
    const angle = (index / sides) * Math.PI * 2;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  });

/** 某一年各政权的势力范围。project 把经纬度换成平面坐标（地图的投影）；返回的多边形都在这个平面里。 */
export function territoryShapes<P extends TerritoryPolity>(polities: P[], year: number, project: (lon: number, lat: number) => [number, number]): Shape<P>[] {
  type Seed = { owner: number; x: number; y: number; lon: number; lat: number; limit?: number };
  const owners: Array<{ polity: P; seeds: number[] }> = [];
  const seeds: Seed[] = [];
  const taken = new Set<string>();
  polities.forEach((polity) => {
    const span = polity.territory?.find((item) => year >= item.from && year <= item.to);
    if (!span || span.points.length === 0) return;
    const owner = owners.length;
    owners.push({ polity, seeds: [] });
    span.points.forEach(([, lon, lat, limit]) => {
      // 两个政权给了同一个地方：先到先得，免得剖分时两个点重合。
      const key = `${lon.toFixed(2)},${lat.toFixed(2)}`;
      if (taken.has(key)) return;
      const [x, y] = project(lon, lat);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      taken.add(key);
      owners[owner].seeds.push(seeds.length);
      seeds.push({ owner, x, y, lon, lat, limit });
    });
  });
  if (seeds.length === 0) return [];
  // 一经度在投影平面上大约多长：取所有点附近的平均值，把「管多远」从经度换成平面距离。
  const unit = seeds.reduce((sum, seed) => {
    const [x2, y2] = project(seed.lon + 1, seed.lat);
    return sum + Math.hypot(x2 - seed.x, y2 - seed.y);
  }, 0) / seeds.length;
  const xs = seeds.map((seed) => seed.x);
  const ys = seeds.map((seed) => seed.y);
  const pad = unit * 10;
  const delaunay = Delaunay.from(seeds, (seed) => seed.x, (seed) => seed.y);
  const voronoi = delaunay.voronoi([Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad]);

  // 每个点管多远：同一政权里离它第三近的点的距离，夹在这一类政权的上下限之间——点密处收得紧，
  // 点稀处（大帝国只给了几十个点）放得开，不至于在腹地留出空洞。
  const reachOf = (index: number) => {
    const seed = seeds[index];
    const { min, max } = REACH[owners[seed.owner].polity.kind];
    const distances = owners[seed.owner].seeds
      .filter((other) => other !== index)
      .map((other) => Math.hypot(seeds[other].x - seed.x, seeds[other].y - seed.y))
      .sort((a, b) => a - b);
    const wanted = distances.length ? distances[Math.min(2, distances.length - 1)] : max * unit;
    const reach = Math.min(max * unit, Math.max(min * unit, wanted));
    return seed.limit === undefined ? reach : Math.min(reach, seed.limit * unit);
  };

  // 相邻的政权（剖分里格子挨着）不用同一种颜色：先排中原王朝和点多的，各取顺眼的颜色，冲突就往后挑。
  const neighbors = owners.map(() => new Set<number>());
  seeds.forEach((seed, index) => {
    for (const other of delaunay.neighbors(index)) {
      // 点太少（一两个）时剖分给不出有效的邻点。
      if (!seeds[other]) continue;
      const owner = seeds[other].owner;
      if (owner !== seed.owner) neighbors[seed.owner].add(owner);
    }
  });
  const colors: string[] = [];
  owners
    .map((owner, index) => ({ index, rank: (owner.polity.kind === 'central' ? 0 : 1) * 1000 - owner.seeds.length }))
    .sort((a, b) => a.rank - b.rank)
    .forEach(({ index }) => {
      const polity = owners[index].polity;
      const used = new Set([...neighbors[index]].map((other) => colors[other]).filter(Boolean));
      const start = polity.kind === 'central' ? 0 : 1 + (hash(polity.name) % (TERRITORY_COLORS.length - 1));
      for (let step = 0; step < TERRITORY_COLORS.length; step += 1) {
        const candidate = TERRITORY_COLORS[(start + step) % TERRITORY_COLORS.length];
        if (!used.has(candidate)) {
          colors[index] = candidate;
          return;
        }
      }
      colors[index] = TERRITORY_COLORS[start];
    });

  return owners.map((owner, index) => {
    const polygons = owner.seeds.flatMap((seedIndex) => {
      const cell = voronoi.cellPolygon(seedIndex) as Array<[number, number]> | null;
      if (!cell) return [];
      const ring = cell.slice(0, -1);
      const seed = seeds[seedIndex];
      const clipped = clipConvex(ring, circle(seed.x, seed.y, reachOf(seedIndex)));
      return clipped.length >= 3 ? [clipped] : [];
    });
    const members = owner.seeds.map((seedIndex) => seeds[seedIndex]);
    const center: [number, number] = [
      members.reduce((sum, seed) => sum + seed.x, 0) / members.length,
      members.reduce((sum, seed) => sum + seed.y, 0) / members.length,
    ];
    return { polity: owner.polity, color: colors[index], polygons, center };
  }).filter((shape) => shape.polygons.length > 0);
}

/** 多边形 → SVG 路径。 */
export const polygonsToPath = (polygons: Array<Array<[number, number]>>) =>
  polygons.map((ring) => `M${ring.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}Z`).join('');
