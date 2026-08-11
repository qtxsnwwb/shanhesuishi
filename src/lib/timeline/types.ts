export const eventCategories = [
  'politics',
  'military',
  'economy',
  'culture',
  'technology',
  'society',
  'diplomacy',
] as const;

export type EventCategory = (typeof eventCategories)[number];

export type DatePrecision = 'era' | 'century' | 'year' | 'month' | 'day';

export type HistoricDate = {
  era: 'bce' | 'ce';
  year: number;
  month?: number;
  day?: number;
  precision: DatePrecision;
  approximate: boolean;
};

export type SortKey = {
  year: number;
  month: number;
  day: number;
};
