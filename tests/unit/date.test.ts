import { expect, test } from 'vitest';

import { compareHistoricDate, formatHistoricDate } from '../../src/lib/timeline/date';

test('orders BCE before CE and formats approximate centuries', () => {
  expect(compareHistoricDate(
    { era: 'bce', year: 221, precision: 'year', approximate: false },
    { era: 'ce', year: 1, precision: 'year', approximate: false },
  )).toBeLessThan(0);

  expect(formatHistoricDate({
    era: 'bce',
    year: 2100,
    precision: 'century',
    approximate: true,
  })).toBe('约公元前21世纪');
});
