/** 把「《资治通鉴》卷二百一十七」这样的出处换成维基文库原文页的网址；认不出的返回 null。 */

const DIGITS: Record<string, number> = {
  〇: 0, 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
};

/** 解析一千以内的中文数字：十、十五、二十、一百零五、二百一十七。 */
export function parseChineseNumber(text: string): number | null {
  if (!text || !/^[〇零一二三四五六七八九十百]+$/.test(text)) return null;
  let total = 0;
  let digit = 0;
  for (const ch of text) {
    if (ch === '百') {
      total += (digit || 1) * 100;
      digit = 0;
    } else if (ch === '十') {
      total += (digit || 1) * 10;
      digit = 0;
    } else {
      digit = DIGITS[ch];
    }
  }
  return total + digit;
}

const pad3 = (n: number) => String(n).padStart(3, '0');
const pad2 = (n: number) => String(n).padStart(2, '0');
const CHINESE_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
/** 数字转中文卷号：3 → 三、10 → 十、15 → 十五、105 → 一百零五、110 → 一百一十。部分书的卷页面用中文数字。 */
export function toChineseNumber(n: number): string {
  if (n < 10) return CHINESE_DIGITS[n];
  if (n < 20) return `十${n % 10 ? CHINESE_DIGITS[n % 10] : ''}`;
  if (n < 100) return `${CHINESE_DIGITS[Math.floor(n / 10)]}十${n % 10 ? CHINESE_DIGITS[n % 10] : ''}`;
  const rest = n % 100;
  const tail = rest === 0 ? '' : rest < 10 ? `零${CHINESE_DIGITS[rest]}` : rest < 20 ? `一${toChineseNumber(rest)}` : toChineseNumber(rest);
  return `${CHINESE_DIGITS[Math.floor(n / 100)]}百${tail}`;
}

/** 各书在维基文库上的页面名（逐部核对过能打开）。卷号有的补足三位、有的不补，各书不同；
    《明通鉴》前纪占了 001–004，正文卷一在页面卷005。 */
const BOOKS: Record<string, (vol: number) => string> = {
  // 编年体通鉴
  资治通鉴: (v) => `資治通鑑/卷${pad3(v)}`,
  续资治通鉴: (v) => `續資治通鑑/卷${pad3(v)}`,
  明通鉴: (v) => `明通鑑/卷${pad3(v + 4)}`,
  清史稿: (v) => `清史稿/卷${v}`,
  // 二十四史
  史记: (v) => `史記/卷${pad3(v)}`,
  汉书: (v) => `漢書/卷${pad3(v)}`,
  后汉书: (v) => `後漢書/卷${v}`,
  三国志: (v) => `三國志/卷${v}`,
  晋书: (v) => `晉書/卷${pad3(v)}`,
  宋书: (v) => `宋書/卷${v}`,
  南齐书: (v) => `南齊書/卷${v}`,
  梁书: (v) => `梁書/卷${v}`,
  陈书: (v) => `陳書/卷${v}`,
  魏书: (v) => `魏書/卷${v}`,
  北齐书: (v) => `北齊書/卷${v}`,
  周书: (v) => `周書/卷${v}`,
  隋书: (v) => `隋書/卷${v}`,
  南史: (v) => `南史/卷${v}`,
  北史: (v) => `北史/卷${pad3(v)}`,
  旧唐书: (v) => `舊唐書/卷${v}`,
  新唐书: (v) => `新唐書/卷${pad3(v)}`,
  旧五代史: (v) => `舊五代史/卷${v}`,
  新五代史: (v) => `新五代史/卷${v}`,
  宋史: (v) => `宋史/卷${pad3(v)}`,
  辽史: (v) => `遼史/卷${v}`,
  金史: (v) => `金史/卷${v}`,
  元史: (v) => `元史/卷${pad3(v)}`,
  明史: (v) => `明史/卷${v}`,
  // 正史之外的史书：典制、编年、纪事本末、先秦与地方史、政书、僧传
  文献通考: (v) => `文獻通考/卷${toChineseNumber(v)}`,
  唐会要: (v) => `唐會要/卷${pad3(v)}`,
  五代会要: (v) => `五代會要/卷${toChineseNumber(v)}`,
  唐六典: (v) => `唐六典/卷${pad2(v)}`,
  续资治通鉴长编: (v) => `續資治通鑑長編/卷${pad3(v)}`,
  建炎以来系年要录: (v) => `建炎以來繫年要錄/卷${pad3(v)}`,
  宋史纪事本末: (v) => `宋史紀事本末/卷${pad2(v)}`,
  明史纪事本末: (v) => `明史紀事本末/卷${pad2(v)}`,
  战国策: (v) => `戰國策/卷${pad2(v)}`,
  国语: (v) => `國語/卷${pad2(v)}`,
  华阳国志: (v) => `華陽國志/卷${toChineseNumber(v)}`,
  十六国春秋: (v) => `十六國春秋/卷${pad2(v)}`,
  贞观政要: (v) => `貞觀政要/卷${pad2(v)}`,
  洛阳伽蓝记: (v) => `洛陽伽藍記/卷${toChineseNumber(v)}`,
  // 地理：维基文库上这两部的卷页面只有两位数字，不带「卷」字
  水经注: (v) => `水經注/${pad2(v)}`,
  大唐西域记: (v) => `大唐西域記/${pad2(v)}`,
  // 笔记：《南村辍耕录》在维基文库上叫《辍耕录》
  梦溪笔谈: (v) => `夢溪筆談/卷${pad2(v)}`,
  南村辍耕录: (v) => `輟耕錄/卷${pad2(v)}`,
  // 慧皎《高僧传》在维基文库上叫《梁高僧传》，卷号用中文数字
  高僧传: (v) => `梁高僧傳/卷${toChineseNumber(v)}`,
  续高僧传: (v) => `續高僧傳/卷${pad2(v)}`,
  宋高僧传: (v) => `宋高僧傳/卷${v}`,
  // 文字、书画、诗文、小说
  说文解字: (v) => `說文解字/${pad2(v)}`,
  历代名画记: (v) => `歷代名畫記/卷第${toChineseNumber(v)}`,
  画继: (v) => `畫繼/卷${toChineseNumber(v)}`,
  式古堂书画汇考: (v) => `書畫彚考 (四庫全書本)/卷${pad2(v)}`,
  营造法式: (v) => `營造法式/第${toChineseNumber(v)}卷`,
  唐摭言: (v) => `唐摭言/卷${toChineseNumber(v)}`,
  全唐文: (v) => `全唐文/卷${String(v).padStart(4, '0')}`,
  花间集: (v) => `花間集 (四庫全書本)/卷${pad2(v)}`,
  白石道人歌曲: (v) => `白石道人歌曲 (四庫全書本)/卷${v}`,
  弇州四部稿: (v) => `弇州四部稿 (四庫全書本)/卷${pad3(v)}`,
  万历野获编: (v) => `萬曆野獲編/卷${pad2(v)}`,
  虞初新志: (v) => `虞初新志/卷${pad2(v)}`,
  扬州画舫录: (v) => `揚州畫舫錄/${pad2(v)}`,
};

/** 解析「《书名》卷X」，卷后可带上、中、下（如《汉书》卷二十四上、《后汉书》卷一上，分上下的卷页面名也带上下）。 */
/** 《左传》按鲁国十二公编年，出处写作「《左传》襄公二十七年」，链到维基文库《春秋左氏传》该公的页面。 */
const ZUO_DUKES: Record<string, string> = { 隐: '隱', 桓: '桓', 庄: '莊', 闵: '閔', 僖: '僖', 文: '文', 宣: '宣', 成: '成', 襄: '襄', 昭: '昭', 定: '定', 哀: '哀' };
export const ZUO_SOURCE = /^《左传》([隐桓庄闵僖文宣成襄昭定哀])公(?:元|[〇零一二三四五六七八九十]+)年$/;

export function sourceUrl(source: string): string | null {
  const zuo = source.trim().match(ZUO_SOURCE);
  if (zuo) return `https://zh.wikisource.org/wiki/${encodeURI(`春秋左氏傳/${ZUO_DUKES[zuo[1]]}公`)}`;
  const m = source.trim().match(/^《([^》]+)》卷([〇零一二三四五六七八九十百]+)([上中下])?$/);
  if (!m) return null;
  const page = BOOKS[m[1]];
  const vol = parseChineseNumber(m[2]);
  if (!page || !vol) return null;
  return `https://zh.wikisource.org/wiki/${encodeURI(page(vol) + (m[3] ?? ''))}`;
}
