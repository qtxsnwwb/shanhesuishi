import type { Axis } from './axis';

/** 立体时空柱的空间编码：柱子是七棱柱，每个侧面是一类事件；年份定高度，碑片贴在所属类型的那一面上。
    这里只放纯数学，便于测试。 */

/** 七类事件依次占据七棱柱的七个侧面，第一类（政治）正对默认镜头。 */
export const CATEGORY_ORDER = ['政治', '军事', '经济', '文化', '科技', '社会', '外交'] as const;
export const SECTOR_SPAN = (Math.PI * 2) / CATEGORY_ORDER.length;
/** 默认正对第一面（政治），左右两面斜着露出来。 */
export const DEFAULT_THETA = 0;

/** 平面时间轴的像素换算成立体世界的长度单位（1 单位 = 100 像素）。 */
export const PX_PER_UNIT = 100;
/** 七棱柱外接圆半径：一面的宽度要放得下一张 9rem（144px）的碑片。 */
export const COLUMN_RADIUS = 1.95;
/** 柱心到每一面中线的距离（边心距）。 */
export const FACE_APOTHEM = COLUMN_RADIUS * Math.cos(Math.PI / 7);
/** 每一面的宽度。 */
export const FACE_WIDTH = 2 * COLUMN_RADIUS * Math.sin(Math.PI / 7);
/** 碑片悬空在所属那一面前方约 30px，阴影投在柱面上。 */
export const CARD_FLOAT = 0.3;
export const CARD_RING_RADIUS = FACE_APOTHEM + CARD_FLOAT;
export const CAMERA_FOV = 50;
export const PITCH_MIN = (-10 * Math.PI) / 180;
export const PITCH_MAX = (45 * Math.PI) / 180;
export const DEFAULT_PITCH = (6 * Math.PI) / 180;
/** 正面碑片离镜头约 8.6 个单位时，在 800px 高的屏幕上正好 1:1 显示（1 单位 = 100px）。 */
export const DEFAULT_DISTANCE = 10.3;

/** 事件所在方位的角度（弧度）：多个类型时取第一个；未知类型归入第一个方位。 */
export function sectorIndex(categories: readonly string[]): number {
  const index = CATEGORY_ORDER.indexOf((categories[0] ?? '') as (typeof CATEGORY_ORDER)[number]);
  return index < 0 ? 0 : index;
}
export const sectorAngle = (categories: readonly string[]) => sectorIndex(categories) * SECTOR_SPAN;

/** 远古在顶、今天在底：时间轴向下的像素偏移变成世界坐标里向下的高度。 */
export const heightOf = (axis: Axis, year: number) => -axis.yOf(year) / PX_PER_UNIT;

/** heightOf 的反函数：世界高度对应的年份（落在各朝代分段内线性插值）。 */
export function yearAtHeight(axis: Axis, height: number): number {
  // 高度和像素来回换算有浮点误差，朝代交界的那一年会被算进上一个朝代；加一点容差。
  const offset = -height * PX_PER_UNIT + 1e-6;
  const segments = axis.segments;
  const segment = segments.find((item) => offset < item.bottom) ?? segments[segments.length - 1];
  const year = segment.start + Math.round((offset - segment.top) / segment.pixelsPerYear);
  return Math.min(Math.max(year, segment.start), segment.end - 1);
}

/** 柱子在世界坐标里的上下端，镜头只能在这段之间上下。 */
export const columnRange = (axis: Axis) => ({
  top: -axis.segments[0].top / PX_PER_UNIT,
  bottom: -axis.bottom / PX_PER_UNIT,
});

export type Orbit = { theta: number; pitch: number; distance: number; height: number };

/** 镜头位置：绕柱子中心线转 theta、俯视 pitch，距离 distance，看向柱身高度 height 处。 */
export function cameraPosition(orbit: Orbit) {
  const flat = orbit.distance * Math.cos(orbit.pitch);
  return {
    x: flat * Math.sin(orbit.theta),
    y: orbit.height + orbit.distance * Math.sin(orbit.pitch),
    z: flat * Math.cos(orbit.theta),
  };
}

/** 方位 angle 上的碑片在世界坐标里的位置。 */
export const cardPosition = (angle: number, height: number, radius = CARD_RING_RADIUS) => ({
  x: radius * Math.sin(angle),
  y: height,
  z: radius * Math.cos(angle),
});

/** 碑片朝向镜头的程度：1 = 正对，-1 = 在柱子背面。 */
export const facing = (angle: number, theta: number) => Math.cos(angle - theta);

/** 背面的碑片淡化到 0.18，正面完全不透明，中间平滑过渡。 */
export function facingOpacity(value: number) {
  const t = Math.min(Math.max((value + 0.25) / 0.5, 0), 1);
  return 0.18 + 0.82 * t * t * (3 - 2 * t);
}
/** 只有朝向镜头的碑片能点，避免点穿柱子点到背面的事件。 */
export const isClickable = (value: number) => value > 0.1;

/** 把角度规整到 (-π, π]，转向目标时走近路。 */
export function shortestAngle(from: number, to: number) {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta <= -Math.PI) delta += Math.PI * 2;
  return from + delta;
}

/** 镜头距离为 distance 时，柱身所在平面上 1 个世界单位在屏幕上占多少像素。 */
export const pixelsPerUnitAt = (distance: number, viewportHeight: number) =>
  viewportHeight / (2 * distance * Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180));

/**
 * 镜头离柱心的距离：让正对镜头那一面前方的碑片在屏幕上正好 1:1 像素显示（1 单位 = 100px），字最清楚；
 * 窄屏（手机竖屏）放不下整根七棱柱时再拉远，此时碑片略小于 1:1。
 */
export function fittingDistance(aspect: number, viewportHeight = 800) {
  const tanHalf = Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180);
  // 按碑片所在的平面（悬空在柱面前）算 1:1。
  const oneToOne = CARD_RING_RADIUS + viewportHeight / (2 * PX_PER_UNIT * tanHalf);
  const fitWidth = (COLUMN_RADIUS + 0.6) / (aspect * tanHalf);
  return Math.max(oneToOne, fitWidth);
}

/** 当前视野在柱身上覆盖的世界高度范围（放宽 margin 倍，用于拉数据和挑选碑片）。 */
export function visibleHeightRange(orbit: Orbit, margin = 1.3) {
  const half = orbit.distance * Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180) * margin;
  return { from: orbit.height - half, to: orbit.height + half };
}

/** 离 theta 最近的那一面的序号（0 … 6），以及让它正对镜头的角度。松手对正、键盘翻面都用它。 */
export function nearestFace(theta: number) {
  const index = Math.round(theta / SECTOR_SPAN);
  const count = CATEGORY_ORDER.length;
  return { index: ((index % count) + count) % count, theta: index * SECTOR_SPAN };
}
