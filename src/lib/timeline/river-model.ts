/** 山河变迁专题的数据格式。不含数据，浏览器端（river-map.ts）只引这个文件。 */
import type { MapView } from './map-kit';

export type LonLat = [number, number];
/** main 当时的大河；branch 决口分出的水；past 已经断流的旧河道。 */
export type CourseRole = 'main' | 'branch' | 'past';
export type RiverMark = { kind: 'breach' | 'dike'; lon: number; lat: number; text: string; at?: 'above' | 'left' | 'right' };
export type RiverPlace = { name: string; lon: number; lat: number; modern?: string; side?: 'left' | 'down' | 'up' };
/** 一张图上要画的东西；十个时期和局部放大图都是这个格式。 */
export type RiverScene = {
  courses: Array<[string, CourseRole]>;
  marks: RiverMark[];
  places: RiverPlace[];
  /** 当时的湖泊（示意）。 */
  waters?: string[];
  /** 大堤、运河。 */
  lines?: string[];
  /** 后来才由泥沙淤成的陆地。 */
  silt?: string[];
  floods?: string[];
  /** 画不画今天的洪泽湖、微山湖等：明代以后才画。 */
  lakes?: boolean;
  /** 这时的大河就是今黄河，不必再画「今河道」虚线。 */
  trunk?: boolean;
};
export type RiverStage = RiverScene & { id: string; title: string; time: string; short: string; text: string; events: string[]; source: string };
export type RiverDetail = RiverScene & { title: string; stage: string; view: MapView; text: string };
export type RiverTopic = {
  name: string;
  river: string;
  lead: string;
  view: MapView;
  courses: Record<string, { name: string; color: string; points: LonLat[] }>;
  waters: Record<string, { lon: number; lat: number; points: LonLat[] }>;
  lines: Record<string, { kind: 'dike' | 'canal'; name: string; at: LonLat; points: LonLat[] }>;
  silt: Record<string, LonLat[]>;
  floods: Record<string, LonLat[]>;
  labels: Array<{ text: string; lon: number; lat: number; kind?: 'land' }>;
  stages: RiverStage[];
  details: RiverDetail[];
  note: string;
  source: string;
};

/** 第几步时已经断流的旧河道：前面各步出现过、这一步不再走的。 */
export function pastCourses(topic: Pick<RiverTopic, 'stages'>, index: number): string[] {
  const now = new Set(topic.stages[index].courses.map(([id]) => id));
  return [...new Set(topic.stages.slice(0, index).flatMap((stage) => stage.courses.map(([id]) => id)))].filter((id) => !now.has(id));
}
