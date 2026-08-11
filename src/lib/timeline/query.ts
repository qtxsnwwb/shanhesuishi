import { compareHistoricDate } from './date';
import type { HistoricDate } from './types';

export type TimelineQueryEvent = {
  id: string;
  categories: readonly string[];
  date: HistoricDate;
  displayOrder: number;
};

export function filterEventsByCategories<T extends TimelineQueryEvent>(
  events: readonly T[],
  categories: ReadonlySet<string>,
): T[] {
  if (categories.size === 0) {
    return [...events];
  }

  return events.filter((event) => event.categories.some((category) => categories.has(category)));
}

export function selectPrimaryEvent<T extends TimelineQueryEvent>(events: readonly T[]): T | undefined {
  return [...events].sort((left, right) =>
    compareHistoricDate(left.date, right.date) || left.displayOrder - right.displayOrder,
  )[0];
}
