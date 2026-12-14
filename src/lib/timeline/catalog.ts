export const dynastyCatalog = [
  '远古', '夏', '商', '西周', '春秋', '战国', '秦', '西汉', '东汉', '三国',
  '西晋', '东晋', '刘宋', '南齐', '南梁', '南陈', '隋', '唐', '五代', '北宋',
  '南宋', '元', '明', '清', '中华民国', '中华人民共和国',
] as const;

export type DynastyName = (typeof dynastyCatalog)[number];

/** 各阶段在时空柱上的起始年份（公元前为负数），下一阶段的起始年即本阶段的结束。 */
export const dynastyStartYears: Record<DynastyName, number> = {
  远古: -10000,
  夏: -2070,
  商: -1600,
  西周: -1046,
  春秋: -770,
  战国: -475,
  秦: -221,
  西汉: -202,
  东汉: 25,
  三国: 220,
  西晋: 266,
  东晋: 317,
  刘宋: 420,
  南齐: 479,
  南梁: 502,
  南陈: 557,
  隋: 581,
  唐: 618,
  五代: 907,
  北宋: 960,
  南宋: 1127,
  元: 1271,
  明: 1368,
  清: 1644,
  中华民国: 1912,
  中华人民共和国: 1949,
};

/** 史前段的压缩倍数：每 20 年只占有史以后 1 年的长度。 */
export const PREHISTORY_COMPRESSION = 20;

export type DynastySegment = {
  name: DynastyName;
  start: number;
  end: number;
  compression: number;
};

export function buildDynastySegments(endYear: number): DynastySegment[] {
  return dynastyCatalog.map((name, index) => {
    const next = dynastyCatalog[index + 1];
    return {
      name,
      start: dynastyStartYears[name],
      end: next ? dynastyStartYears[next] : endYear + 1,
      compression: name === '远古' ? PREHISTORY_COMPRESSION : 1,
    };
  });
}
