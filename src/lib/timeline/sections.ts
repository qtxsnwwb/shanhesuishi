/* 全站栏目：首页和内页顶栏的「目录」面板、目录页的入口宫格都按这里的顺序排。 */
import { THEMES } from './themes';

export type Section = { name: string; note: string; href: string };

/** 项目在 GitHub 上的地址。 */
export const REPO_URL = 'https://github.com/qtxsnwwb/shanhesuishi';

export const SECTIONS: Section[] = [
  { name: '都城布局', note: '七座都城，走进去逛街', href: '/c/' },
  { name: '军事', note: '战役沙盘、名将、兵制', href: '/military/' },
  { name: '人物', note: '画廊与关系网', href: '/gallery/' },
  { name: '朝代', note: '每朝大事、版图、人物', href: '/catalog/#dynasties' },
  { name: '山河变迁', note: '河道、道路、古都', href: '/r/' },
  { name: '制度图解', note: '官制、科举、赋税、兵制、货币、礼制', href: '/z/' },
  { name: '帝王世系', note: '皇位传给谁、怎样下台', href: '/s/' },
  { name: '专题', note: `${THEMES.length} 条线贯穿历代`, href: '/catalog/#themes' },
  { name: '地点', note: '古今地名对照', href: '/catalog/#places' },
  { name: '人物对比', note: '两人一生并排看', href: '/compare/' },
  { name: '舆图小试', note: '看图答题得称号', href: '/quiz/' },
];
