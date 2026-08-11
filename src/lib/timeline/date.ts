import type { HistoricDate, SortKey } from './types';

export function toSortKey(date: HistoricDate): SortKey {
  return {
    year: date.era === 'bce' ? -date.year : date.year,
    month: date.month ?? 1,
    day: date.day ?? 1,
  };
}

export function compareHistoricDate(left: HistoricDate, right: HistoricDate): number {
  const leftKey = toSortKey(left);
  const rightKey = toSortKey(right);

  return leftKey.year - rightKey.year
    || leftKey.month - rightKey.month
    || leftKey.day - rightKey.day;
}

export function formatHistoricDate(date: HistoricDate): string {
  const prefix = date.approximate ? '约' : '';
  const era = date.era === 'bce' ? '公元前' : '公元';

  if (date.precision === 'era') {
    return `${prefix}${era}`;
  }

  const year = date.precision === 'century' ? Math.ceil(date.year / 100) : date.year;
  const unit = date.precision === 'century' ? '世纪' : '年';
  const month = date.precision === 'month' || date.precision === 'day' ? `${date.month ?? 1}月` : '';
  const day = date.precision === 'day' ? `${date.day ?? 1}日` : '';

  return `${prefix}${era}${year}${unit}${month}${day}`;
}
