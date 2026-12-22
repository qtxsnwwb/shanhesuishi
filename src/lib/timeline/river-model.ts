/** 山河变迁专题的数据格式。不含数据，浏览器端（river-map.ts）只引这个文件。 */
import type { MapView } from './map-kit';

export type LonLat = [number, number];
/**
 * 黄河专题：main 当时的大河；branch 决口分出的水；past 已经断流的旧河道。
 * 运河专题：main 当时的运河；branch 借来行船的天然河道；past 废弃的运河；river 当时的黄河；sea 海运航线。
 * 湖泊专题：main 当时的大河；branch 注入、决来的水；canal 运河。
 * 海岸专题：main 当时的海岸；river 当时的入海大河。
 * 道路专题：main 当时的大道；branch 支路、小道；rail 铁路；sea 海路。
 * 城址专题：main 当时的城墙；outer 外郭；branch 宫城、皇城；river 城边的河；canal 运河、引水渠。
 */
export type CourseRole = 'main' | 'branch' | 'past' | 'river' | 'sea' | 'canal' | 'rail' | 'outer';
export type RiverMark = { kind: 'breach' | 'dike' | 'pass'; lon: number; lat: number; text: string; at?: 'above' | 'left' | 'right' };
export type RiverPlace = { name: string; lon: number; lat: number; modern?: string; side?: 'left' | 'down' | 'up' };
/** 一张图上要画的东西；十个时期和局部放大图都是这个格式。 */
export type RiverScene = {
  courses: Array<[string, CourseRole]>;
  marks: RiverMark[];
  places: RiverPlace[];
  /** 当时的湖泊（示意）。 */
  waters?: string[];
  /** 湖太小太密时，图上不逐个写湖名。 */
  quiet?: boolean;
  /** 大堤、运河。 */
  lines?: string[];
  /** 后来才由泥沙淤成的陆地。 */
  silt?: string[];
  /** 直接写在图上的河名：名字、经度、纬度。 */
  names?: Array<[string, number, number]>;
  floods?: string[];
  /** 当时是陆地或岛屿的地方：后来沉进海里，或者当时还没和大陆连上。 */
  isles?: string[];
  /** 画不画今天的洪泽湖、微山湖等：明代以后才画。 */
  lakes?: boolean;
  /** 这时的大河就是今黄河，不必再画「今河道」虚线。 */
  trunk?: boolean;
};
export type RiverStage = RiverScene & { id: string; title: string; time: string; short: string; text: string; events: string[]; source: string; /** 这一期的城离得远，单独用一个视野。 */ view?: MapView };
export type RiverDetail = RiverScene & { title: string; stage: string; view: MapView; text: string };
export type RiverOverlay = { name: string; time: string; color: string; courses: string[]; /** 湖泊专题：这一期的湖面轮廓。 */ waters?: string[] };
/** 运河的纵剖面：最高处两边各降多少、有几座闸。 */
export type RiverProfile = { title: string; text: string; source: string; top: string; sides: Array<{ to: string; li: number; chi: number; locks: number }> };
/**
 * 切开的地面：heights 是从左到右等距取的高程（米），marks 标在对应位置上。
 * 沿纬线切时 west、east、lon 是经度；沿一条路切时是离起点的公里数，另写 ends（两头的地名）、top（纵向量程）和 ticks。
 */
export type RiverSection = { title: string; text: string; source: string; west: number; east: number; heights: number[]; ends?: [string, string]; top?: number; ticks?: number[]; /** 图底对应的海拔，写数字时加上。 */ base?: number; lake?: { west: number; east: number }; marks: Array<{ name: string; lon: number }> };
/** 城址专题页顶的沿革：名称、时间、当时的级别，step 是第几步（从 1 数起）。 */
export type CityName = { name: string; time: string; rank: string; step: number };
/** 地下一层层叠着的城：depth 是距今地面的米数。 */
export type CityLayers = { title: string; text: string; source: string; items: Array<{ name: string; time: string; depth: number; label: string }> };
export type RiverTopic = {
  name: string;
  /** 目录里的先后。 */
  order: number;
  kind: 'river' | 'canal' | 'lake' | 'coast' | 'road' | 'city';
  /** 页顶链到哪条专题线，不写就是「治河与水利」。 */
  theme?: string;
  river: string;
  /** 页顶右上角的专题线链接文字。 */
  themeLink: string;
  overlayTitle: string;
  overlayPlaces: RiverPlace[];
  /** 总图的视野，不写就和大图一样。 */
  overlayView?: MapView;
  /** 总图里每条线包括哪几段；不写就取每个时期的主河道。 */
  overlay?: RiverOverlay[];
  /** 今天的河道由哪几段组成，用虚线对照；不写就取底图里的今黄河。湖泊专题写今天的湖名。 */
  today?: string[];
  detailNote: string;
  profile?: RiverProfile;
  section?: RiverSection;
  lineage?: CityName[];
  layers?: CityLayers;
  /** 这座城在史事里用过的地名，地点页据此链过来。 */
  placeNames?: string[];
  /** 今天的地标，画在每一张图上，好和今天的城对照。 */
  anchors?: RiverPlace[];
  lead: string;
  view: MapView;
  courses: Record<string, { name: string; color: string; points: LonLat[]; /** 河名写在哪里。 */ label?: LonLat;
    /** 城址专题：没有发现城墙，只画遗址大概范围。 */ soft?: boolean;
    /** 写进「同一把尺子」的都城对比图。 */ capital?: { name: string; time: string; size: string } }>;
  /** name 是写在图上的湖名，不写就用键名，写空字就不标。 */
  waters: Record<string, { lon: number; lat: number; points: LonLat[]; name?: string }>;
  lines: Record<string, { kind: 'dike' | 'canal' | 'wall' | 'axis'; name: string; at: LonLat; points: LonLat[] }>;
  silt: Record<string, LonLat[]>;
  floods: Record<string, LonLat[]>;
  isles?: Record<string, LonLat[]>;
  labels: Array<{ text: string; lon: number; lat: number; kind?: 'land' }>;
  stages: RiverStage[];
  details: RiverDetail[];
  note: string;
  source: string;
};

/** 第几步时已经断流的旧河道：前面各步出现过、这一步不再走的。 */
export function pastCourses(topic: Pick<RiverTopic, 'stages' | 'kind'>, index: number): string[] {
  const now = new Set(topic.stages[index].courses.map(([id]) => id));
  // 运河专题里借用的天然河道、黄河、海运线都不算「废弃的运河」；湖泊、海岸专题同样只记主线。
  const counts = (role: CourseRole) => role === 'main' || ((topic.kind === 'river' || topic.kind === 'road') && role === 'branch') || (topic.kind === 'city' && role === 'outer');
  return [...new Set(topic.stages.slice(0, index).flatMap((stage) => stage.courses.filter(([, role]) => counts(role)).map(([id]) => id)))].filter((id) => !now.has(id));
}

/** 总图里的各条线。 */
export function overlayOf(topic: RiverTopic): RiverOverlay[] {
  return topic.overlay ?? topic.stages.map((stage) => {
    const id = stage.courses.find(([, role]) => role === 'main')![0];
    return { name: topic.courses[id].name, time: stage.time, color: topic.courses[id].color, courses: [id] };
  });
}
