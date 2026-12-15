export type AxisSegmentInput = {
  name: string;
  start: number;
  end: number;
  compression: number;
};

export type AxisSegment = AxisSegmentInput & {
  top: number;
  bottom: number;
  pixelsPerYear: number;
};

export type AxisOptions = {
  segments: readonly AxisSegmentInput[];
  annualPixels: number;
  minSegmentHeight: number;
  baseTop: number;
  /** 年份 → 该年之后插入的额外高度（同年脑图展开时使用）。 */
  expansions?: ReadonlyMap<number, number>;
};

export type Axis = {
  segments: AxisSegment[];
  bottom: number;
  yOf: (year: number) => number;
  segmentOf: (year: number) => AxisSegment;
};

/**
 * 时间位置由朝代分段决定：每段高度取「年数 ÷ 压缩倍数 × 每年像素」与保底高度的较大者，
 * 段内按年份线性插值；展开产生的额外高度只加在展开年份之后。
 */
export function buildAxis({ segments, annualPixels, minSegmentHeight, baseTop, expansions = new Map() }: AxisOptions): Axis {
  const expansionEntries = [...expansions.entries()].sort(([left], [right]) => left - right);
  const extraBetween = (from: number, to: number) => expansionEntries
    .filter(([year]) => year >= from && year < to)
    .reduce((sum, [, extra]) => sum + extra, 0);

  let cursor = baseTop;
  const laidOut = segments.map((segment) => {
    const span = Math.max(segment.end - segment.start, 1);
    const height = Math.max(minSegmentHeight, (span / segment.compression) * annualPixels);
    const top = cursor;
    const bottom = top + height + extraBetween(segment.start, segment.end);
    cursor = bottom;
    return { ...segment, top, bottom, pixelsPerYear: height / span };
  });

  const segmentOf = (year: number) => laidOut.find((segment) => year < segment.end) ?? laidOut[laidOut.length - 1];

  const yOf = (year: number) => {
    const segment = segmentOf(year);
    const clamped = Math.min(Math.max(year, segment.start), segment.end);
    return segment.top + (clamped - segment.start) * segment.pixelsPerYear + extraBetween(segment.start, clamped);
  };

  return { segments: laidOut, bottom: cursor, yOf, segmentOf };
}
