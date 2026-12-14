import { describe, expect, it } from 'vitest';
import { buildAxis } from '../../src/lib/timeline/axis';
import { buildDynastySegments } from '../../src/lib/timeline/catalog';
import {
  CATEGORY_ORDER, SECTOR_SPAN, cameraPosition, cardPosition, columnRange, facing, facingOpacity, heightOf, isClickable,
  sectorAngle, sectorIndex, shortestAngle, yearAtHeight,
} from '../../src/lib/timeline/space3d';
import { ANNUAL_PIXELS } from '../../src/lib/timeline/zoom';

const axis = buildAxis({ segments: buildDynastySegments(2026), annualPixels: ANNUAL_PIXELS[7], minSegmentHeight: 60, baseTop: 0 });

describe('立体时空柱的空间编码', () => {
  it('gives each of the seven categories its own sector, using the first category of an event', () => {
    expect(CATEGORY_ORDER).toHaveLength(7);
    const angles = CATEGORY_ORDER.map((category) => sectorAngle([category]));
    expect(new Set(angles).size).toBe(7);
    expect(sectorAngle(['军事', '政治'])).toBeCloseTo(SECTOR_SPAN);
    expect(sectorIndex(['未知'])).toBe(0);
  });

  it('puts the remote past at the top and maps heights back to the same years', () => {
    expect(heightOf(axis, -221)).toBeGreaterThan(heightOf(axis, 618));
    // 各朝代的起始年正落在分段交界上，也要换算回自己。
    buildDynastySegments(2026).forEach((segment) => expect(yearAtHeight(axis, heightOf(axis, segment.start))).toBe(segment.start));
    [-2070, -221, 618, 755, 1644, 1949].forEach((year) => expect(yearAtHeight(axis, heightOf(axis, year))).toBe(year));
    const range = columnRange(axis);
    expect(range.top).toBeGreaterThan(range.bottom);
  });

  it('orbits the camera around the column at a fixed distance', () => {
    const orbit = { theta: 1.1, pitch: 0.3, distance: 6, height: -12 };
    const position = cameraPosition(orbit);
    expect(Math.hypot(position.x, position.y - orbit.height, position.z)).toBeCloseTo(6);
    // 镜头正对某个方位时，那个方位的碑片在镜头和柱子之间。
    const card = cardPosition(orbit.theta, orbit.height);
    expect(Math.hypot(card.x - position.x, card.z - position.z)).toBeLessThan(Math.hypot(position.x, position.z));
  });

  it('fades and disables cards that turn to the back of the column', () => {
    expect(facing(0, 0)).toBeCloseTo(1);
    expect(facing(Math.PI, 0)).toBeCloseTo(-1);
    expect(facingOpacity(1)).toBeCloseTo(1);
    expect(facingOpacity(-1)).toBeCloseTo(0.18);
    expect(isClickable(facing(0.3, 0))).toBe(true);
    expect(isClickable(facing(Math.PI, 0))).toBe(false);
  });

  it('turns the short way round when aiming at a sector', () => {
    expect(shortestAngle(0.2, Math.PI * 2 - 0.1)).toBeCloseTo(-0.1);
    expect(shortestAngle(6, 0.1) - 6).toBeLessThan(Math.PI);
  });
});

describe('镜头距离', () => {
  it('shows the floating front plaques at one-to-one pixels, and backs off on narrow screens', async () => {
    const { fittingDistance, pixelsPerUnitAt, CARD_RING_RADIUS, PX_PER_UNIT } = await import('../../src/lib/timeline/space3d');
    [600, 800, 1100].forEach((height) => {
      const distance = fittingDistance(1.6, height);
      expect(pixelsPerUnitAt(distance - CARD_RING_RADIUS, height)).toBeCloseTo(PX_PER_UNIT, 5);
    });
    expect(fittingDistance(390 / 664, 664)).toBeGreaterThan(fittingDistance(1.6, 664));
  });
});
