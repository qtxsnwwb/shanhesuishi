export const dynastyCatalog = [
  '远古', '夏', '商', '西周', '春秋', '战国', '秦', '西汉', '东汉', '三国',
  '西晋', '东晋', '刘宋', '南齐', '南梁', '南陈', '隋', '唐', '五代', '北宋',
  '南宋', '元', '明', '清', '中华民国', '中华人民共和国',
] as const;

export type DynastyName = (typeof dynastyCatalog)[number];
