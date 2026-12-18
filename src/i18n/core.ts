/* 多语言的基础：语言清单、网址前缀、界面文字、固定名目（朝代、类型、专题）、日期写法。
   构建期和浏览器里都用这一份（不含人名地名词表和正文译稿，那两样篇幅大，见 server.ts 和各语言的数据包）。
   - 简体中文是原文，网址不带前缀；英文、日文、韩文在 /en/、/ja/、/ko/ 下，网址里的事件标记、人名地名仍用中文，三种语言对得上；
   - 繁体中文由构建后的脚本整站转出（scripts/i18n/build-hant.mjs），不经过这里。 */
import en from './ui/en.json';
import ja from './ui/ja.json';
import ko from './ui/ko.json';

export const LOCALES = ['en', 'ja', 'ko'] as const;
export type TranslatedLocale = (typeof LOCALES)[number];
export type Locale = 'zh' | TranslatedLocale;

/** <html lang> 与 hreflang 用的语言标记。 */
export const HTML_LANG: Record<Locale, string> = { zh: 'zh-CN', en: 'en', ja: 'ja', ko: 'ko' };
/** 语言切换里的名称（用各自的文字写）。 */
export const LANGUAGE_NAMES: Record<Locale | 'zh-hant', string> = { zh: '简体中文', 'zh-hant': '繁體中文', en: 'English', ja: '日本語', ko: '한국어' };

export const isLocale = (value: unknown): value is TranslatedLocale => LOCALES.includes(value as TranslatedLocale);
/** 站内路径加上语言前缀：localePath('en', '/e/755-安史之乱爆发/') → /en/e/755-安史之乱爆发/。 */
export const localePath = (lang: Locale, path: string) => (lang === 'zh' ? path : `/${lang}${path}`);
/** 去掉语言前缀，得到简体版的路径。 */
export const basePath = (path: string) => path.replace(/^\/(en|ja|ko)(?=\/|$)/, '') || '/';
/** 浏览器里：当前页面是哪种语言（看 <html lang>）。 */
export const pageLocale = (): Locale => {
  const lang = typeof document === 'undefined' ? '' : document.documentElement.lang;
  return isLocale(lang) ? lang : 'zh';
};

const UI: Record<TranslatedLocale, Record<string, string>> = { en, ja, ko };

/** 界面文字：以简体原文为键查译文，查不到就用原文；{名字} 是占位，按 vars 填入。 */
export function t(lang: Locale, text: string, vars?: Record<string, string | number>): string {
  const template = lang === 'zh' ? text : UI[lang][text] ?? text;
  return vars ? template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole)) : template;
}

/** 朝代、时期。 */
const DYNASTIES: Record<string, [string, string, string]> = {
  远古: ['Prehistory', '先史時代', '선사 시대'],
  夏: ['Xia', '夏', '하'],
  商: ['Shang', '商', '상'],
  西周: ['Western Zhou', '西周', '서주'],
  春秋: ['Spring and Autumn', '春秋', '춘추'],
  战国: ['Warring States', '戦国', '전국'],
  秦: ['Qin', '秦', '진'],
  西汉: ['Western Han', '前漢', '전한'],
  东汉: ['Eastern Han', '後漢', '후한'],
  三国: ['Three Kingdoms', '三国', '삼국'],
  西晋: ['Western Jin', '西晋', '서진'],
  东晋: ['Eastern Jin', '東晋', '동진'],
  刘宋: ['Liu Song', '宋（南朝）', '유송'],
  南齐: ['Southern Qi', '南斉', '남제'],
  南梁: ['Liang', '梁（南朝）', '양'],
  南陈: ['Chen', '陳（南朝）', '진(陳)'],
  隋: ['Sui', '隋', '수'],
  唐: ['Tang', '唐', '당'],
  五代: ['Five Dynasties', '五代', '오대'],
  北宋: ['Northern Song', '北宋', '북송'],
  南宋: ['Southern Song', '南宋', '남송'],
  元: ['Yuan', '元', '원'],
  明: ['Ming', '明', '명'],
  清: ['Qing', '清', '청'],
  中华民国: ['Republic of China', '中華民国', '중화민국'],
  中华人民共和国: ["People's Republic of China", '中華人民共和国', '중화인민공화국'],
};
/** 事件类型。 */
const CATEGORIES: Record<string, [string, string, string]> = {
  政治: ['Politics', '政治', '정치'],
  军事: ['Military', '軍事', '군사'],
  经济: ['Economy', '経済', '경제'],
  文化: ['Culture', '文化', '문화'],
  科技: ['Science & technology', '科学技術', '과학기술'],
  外交: ['Diplomacy', '外交', '외교'],
  社会: ['Society', '社会', '사회'],
};
/** 专题线。 */
const THEMES: Record<string, [string, string, string]> = {
  科举与选官: ['Examinations and Official Selection', '科挙と官吏登用', '과거와 관리 선발'],
  变法与改革: ['Reforms', '変法と改革', '변법과 개혁'],
  治河与水利: ['River Control and Water Works', '治水と水利', '치수와 수리'],
  丝路与中外交往: ['The Silk Road and Foreign Contacts', 'シルクロードと対外交流', '실크로드와 대외 교류'],
  民族交融与边疆: ['Peoples and Frontiers', '民族の融合と辺境', '민족 융합과 변경'],
  农民起义与民变: ['Peasant Uprisings and Revolts', '農民反乱と民衆蜂起', '농민 봉기와 민란'],
  '宦官、外戚与党争': ['Eunuchs, Consort Clans and Factions', '宦官・外戚と党争', '환관·외척과 당쟁'],
  '思想、宗教与典籍': ['Thought, Religion and Classics', '思想・宗教と典籍', '사상·종교와 전적'],
  科技与发明: ['Science and Invention', '科学技術と発明', '과학기술과 발명'],
  都城与迁都: ['Capitals and Their Moves', '都城と遷都', '도성과 천도'],
  文学与艺术: ['Literature and the Arts', '文学と芸術', '문학과 예술'],
  经济与财政: ['Economy and Finance', '経済と財政', '경제와 재정'],
  灾害与赈济: ['Disasters and Relief', '災害と救済', '재해와 구제'],
};
const INDEX: Record<TranslatedLocale, number> = { en: 0, ja: 1, ko: 2 };
const fixed = (table: Record<string, [string, string, string]>) => (lang: Locale, name: string) => (lang === 'zh' ? name : table[name]?.[INDEX[lang]] ?? name);
export const dynastyName = fixed(DYNASTIES);
export const categoryName = fixed(CATEGORIES);
export const themeName = fixed(THEMES);

/** 年份的简写：-206 → 前206（中文）、206 BCE（英文）、前206（日文）、기원전 206（韩文）。 */
export function shortYear(lang: Locale, year: number): string {
  if (year >= 0) return String(year);
  const bce = -year;
  return lang === 'en' ? `${bce} BCE` : lang === 'ko' ? `기원전 ${bce}` : `前${bce}`;
}

type DateParts = { era: 'bce' | 'ce'; year: number; month?: number; day?: number; precision: string; approximate?: boolean };
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 事件日期的完整写法（中文原样由 date.ts 给出，这里只管其他语言）。 */
export function dateLabel(lang: Locale, date: DateParts, chinese: string): string {
  if (lang === 'zh') return chinese;
  const century = date.precision === 'century';
  const value = century ? Math.ceil(date.year / 100) : date.year;
  const month = date.precision === 'month' || date.precision === 'day' ? date.month ?? 1 : null;
  const day = date.precision === 'day' ? date.day ?? 1 : null;
  if (lang === 'en') {
    const base = century ? `${value}${['th', 'st', 'nd', 'rd'][value % 10 > 3 || Math.floor(value / 10) % 10 === 1 ? 0 : value % 10]} century` : String(value);
    const era = date.era === 'bce' ? ' BCE' : century ? ' CE' : '';
    const prefix = date.approximate ? 'c. ' : '';
    if (date.precision === 'era') return date.era === 'bce' ? 'BCE' : 'CE';
    const md = month ? `${day ? `${day} ` : ''}${EN_MONTHS[month - 1]} ` : '';
    return `${prefix}${md}${base}${era}`;
  }
  if (lang === 'ja') {
    const prefix = date.approximate ? '約' : '';
    const era = date.era === 'bce' ? '紀元前' : '';
    if (date.precision === 'era') return date.era === 'bce' ? '紀元前' : '紀元後';
    return `${prefix}${era}${value}${century ? '世紀' : '年'}${month ? `${month}月` : ''}${day ? `${day}日` : ''}`;
  }
  const prefix = date.approximate ? '약 ' : '';
  const era = date.era === 'bce' ? '기원전 ' : '';
  if (date.precision === 'era') return date.era === 'bce' ? '기원전' : '기원후';
  return `${prefix}${era}${value}${century ? '세기' : '년'}${month ? ` ${month}월` : ''}${day ? ` ${day}일` : ''}`;
}
