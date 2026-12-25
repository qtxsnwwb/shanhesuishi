import { expect, it } from 'vitest';
import { CITIES } from '../../src/lib/timeline/cities';
import { areaTest, mayEnter } from '../../src/lib/timeline/walk-precinct';
import { lineGap, toWalk, wallRuns } from '../../src/lib/timeline/walk-space';

it('北海东岸临湖敞开，站在岸上望得见水；苑墙只在外圈', () => {
  const city = CITIES.find((item) => item.name === '北京')!; const zone = city.zones.find((item) => item.name === '北海东岸')!; const fence = zone.fence!.map(toWalk);
  const near = wallRuns(city, 4).filter((run) => run.kind === 'fence' && lineGap(zone.poly!.map(toWalk), (run.a[0] + run.b[0]) / 2, (run.a[1] + run.b[1]) / 2, true) < 3);
  expect(near.length).toBeGreaterThan(1);
  near.forEach((run) => expect(lineGap(fence, (run.a[0] + run.b[0]) / 2, (run.a[1] + run.b[1]) / 2)).toBeLessThan(5));
});
it('北海东岸是西苑，外人进不去：没有和尚和小贩闲逛', () => {
  const city = CITIES.find((item) => item.name === '北京')!; const area = areaTest(city, 4)(...toWalk([3120, 2500]));
  expect(area).toBe('garden'); expect(mayEnter('monk', area)).toBe(false); expect(mayEnter('porter', area)).toBe(false);
});
