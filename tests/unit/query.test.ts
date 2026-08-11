import { expect, test } from 'vitest';

import { filterEventsByCategories, selectPrimaryEvent } from '../../src/lib/timeline/query';

const events = [
  { id: 'a', categories: ['military'], date: { era: 'ce', year: 755, precision: 'year', approximate: false }, displayOrder: 2 },
  { id: 'b', categories: ['culture'], date: { era: 'ce', year: 755, precision: 'year', approximate: false }, displayOrder: 1 },
] as const;

test('uses OR semantics for selected categories', () => {
  expect(filterEventsByCategories(events, new Set(['military', 'culture']))).toHaveLength(2);
});

test('uses display order as a same-day tie breaker', () => {
  expect(selectPrimaryEvent(events)?.id).toBe('b');
});
