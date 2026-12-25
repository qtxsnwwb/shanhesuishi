import { expect, it } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { lineGap, toWalk, wallRuns } from '../../src/lib/timeline/walk-space';

it('北海东岸临湖敞开，站在岸上望得见水；苑墙只在外圈', () => {
  const city = CITIES.find((item) => item.name === '北京')!; const zone = city.zones.find((item) => item.name === '北海东岸')!; const fence = zone.fence!.map(toWalk);
  const near = wallRuns(city, 4).filter((run) => run.kind === 'fence' && lineGap(zone.poly!.map(toWalk), (run.a[0] + run.b[0]) / 2, (run.a[1] + run.b[1]) / 2, true) < 3);
  expect(near.length).toBeGreaterThan(1);
  near.forEach((run) => expect(lineGap(fence, (run.a[0] + run.b[0]) / 2, (run.a[1] + run.b[1]) / 2)).toBeLessThan(5));
});
