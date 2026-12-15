export type ZoomLevel = 'overview' | 'dynasty' | 'year';
export type Importance = 1 | 2 | 3;

/** 16 个缩放档位下每年所占像素：第 1–5 档全景，第 6–11 档朝代，第 12–16 档年份。 */
export const ANNUAL_PIXELS = [
  0.4, 0.5, 0.6, 0.7, 0.8,
  1.1, 1.5, 2, 2.6, 3.3, 4.2,
  6, 12, 25, 50, 120,
] as const;

export const MAX_STEP = ANNUAL_PIXELS.length - 1;

export const LEVEL_FIRST_STEP: Record<ZoomLevel, number> = { overview: 0, dynasty: 5, year: 11 };

const LEVEL_RANK: Record<ZoomLevel, number> = { overview: 0, dynasty: 1, year: 2 };

export const ZOOM_LEVEL_LABELS: Record<ZoomLevel, string> = { overview: '全景', dynasty: '朝代', year: '年份' };

export function clampStep(step: number): number {
  return Math.min(MAX_STEP, Math.max(0, Math.round(step)));
}

export function levelForStep(step: number): ZoomLevel {
  const index = clampStep(step);
  if (index >= LEVEL_FIRST_STEP.year) return 'year';
  if (index >= LEVEL_FIRST_STEP.dynasty) return 'dynasty';
  return 'overview';
}

export function levelRank(level: ZoomLevel): number {
  return LEVEL_RANK[level];
}

/** 一级在全景即可见，二级从朝代级起，三级只在年份级。 */
export function isVisibleAtLevel(importance: number, level: ZoomLevel): boolean {
  return LEVEL_RANK[level] >= importance - 1;
}

const LABEL_STEPS = [1, 5, 10, 50, 100, 500, 1000, 5000] as const;

/** 按局部每年像素选择刻度标签间隔，使相邻标签至少相距 minGap 像素。 */
export function labelStepFor(pixelsPerYear: number, minGap = 28): number {
  return LABEL_STEPS.find((step) => step * pixelsPerYear >= minGap) ?? LABEL_STEPS[LABEL_STEPS.length - 1];
}
