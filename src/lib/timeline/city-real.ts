/** 按真实大小做的小地方（圆明园西洋楼）：别的城街景缩小七倍，它不缩；立体模型又要放大了看。这里只管把坐标整个乘几倍，不带 three.js，平面图页面也能用。 */
import type { City, Point } from './city-model';

/** 数据里标了 walk.real 的，按真实大小走。 */
export const isReal = (city: City) => Boolean(city.walk?.real);
export function enlarge(city: City, times: number): City {
  const far = <T extends number[]>(list: T) => list.map((v) => v * times) as T; const { walk } = city;
  return { ...city, box: far(city.box), walls: city.walls.map((wall) => ({ ...wall, points: wall.points.map(far) })),
    rivers: city.rivers.map((river) => ({ ...river, points: river.points.map(far), width: river.width * times, ...(river.label ? { label: far(river.label) } : {}) })),
    ...(city.waters ? { waters: city.waters.map(({ ring, holes }) => ({ ring: ring.map(far), holes: holes.map((hole) => hole.map(far)) })) } : {}),
    zones: city.zones.map((zone) => ({ ...zone, ...(zone.rect ? { rect: far(zone.rect) } : {}), ...(zone.poly ? { poly: zone.poly.map(far) } : {}), ...(zone.label ? { label: far(zone.label) } : {}) })),
    ...(walk ? { walk: { ...walk, real: undefined, start: Array.isArray(walk.start[0]) ? (walk.start as Point[]).map(far) : far(walk.start as Point), bridges: walk.bridges?.map((bridge) => ({ ...bridge, at: far(bridge.at) })), marks: walk.marks?.map((mark) => (mark.at ? { ...mark, at: far(mark.at) } : mark)), ...(walk.views ? { views: walk.views.map((view) => ({ ...view, at: far(view.at), face: far(view.face) })) } : {}) } } : {}) };
}
/** 立体模型里 1 格是 100 米，园子放大十倍才看得清。 */
export const forModel = (city: City) => (isReal(city) ? enlarge(city, 10) : city);
