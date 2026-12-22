/** 分享卡片图（1200×630 的 JPEG）：链接发到社交平台时显示的预览图，构建时生成。
    事件：年份、标题、导语，右边一幅舆图标出发生地；人物：画像或名章、人名、生平；其余页面：网站卡片。
    只在构建期用（读文件、调 resvg），不进浏览器。 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { geoConicEqualArea, geoPath } from 'd3-geo';
import type { FeatureCollection } from 'geojson';
import opentype from 'opentype.js';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
const root = process.cwd();
const FONT_FILE = join(root, 'assets/fonts/NotoSerifSC-Bold-subset.ttf');
const FONT = 'Noto Serif SC';
let fontCache: opentype.Font | null = null;
const font = () => (fontCache ??= opentype.parse(new Uint8Array(readFileSync(FONT_FILE)).buffer));
const INK = '#2b2118';
const CINNABAR = '#a8322a';
const FAINT = '#7a6a55';
const PAPER = '#f3ead7';
const SITE = 'shanhesuishi.pages.dev';

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

/** 按字数折行（卡片上的字都是全角，按字算宽度够用）；超出行数时末行加省略号。 */
export function wrapText(text: string, perLine: number, maxLines: number): string[] {
  const chars = [...text];
  const lines: string[] = [];
  for (let i = 0; i < chars.length && lines.length < maxLines; i += perLine) lines.push(chars.slice(i, i + perLine).join(''));
  if (chars.length > perLine * maxLines) {
    const last = [...lines[maxLines - 1]];
    lines[maxLines - 1] = `${last.slice(0, perLine - 1).join('')}…`;
  }
  // 行首不放标点：挪到上一行末尾。
  for (let i = 1; i < lines.length; i += 1) {
    while (/^[，。、；：？！」』》）]/.test(lines[i])) {
      lines[i - 1] += lines[i][0];
      lines[i] = lines[i].slice(1);
    }
  }
  return lines.filter(Boolean);
}

const textLines = (lines: string[], x: number, y: number, size: number, fill: string, gap = 1.35) =>
  lines.map((line, i) => `<text x="${x}" y="${(y + i * size * gap).toFixed(1)}" font-size="${size}" fill="${fill}">${escape(line)}</text>`).join('');

/** 四周的框和左上角的网站名。 */
const frame = () => `
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="${PAPER}"/>
  <rect x="22" y="22" width="${OG_WIDTH - 44}" height="${OG_HEIGHT - 44}" fill="none" stroke="#cbb88f" stroke-width="2"/>
  <rect x="30" y="30" width="${OG_WIDTH - 60}" height="${OG_HEIGHT - 60}" fill="none" stroke="#e0d1b0" stroke-width="1"/>
  <rect x="64" y="62" width="44" height="44" rx="3" fill="${CINNABAR}"/>
  <text x="86" y="93" font-size="24" fill="${PAPER}" text-anchor="middle">岁</text>
  <text x="122" y="94" font-size="28" fill="${INK}" letter-spacing="6">山河岁时</text>
  <text x="270" y="93" font-size="18" fill="${FAINT}" letter-spacing="2">中国历史时空柱</text>
  <text x="64" y="${OG_HEIGHT - 58}" font-size="18" fill="${FAINT}" letter-spacing="1">${SITE}</text>`;

// ---------- 舆图 ----------
const MAP = { x: 676, y: 54, width: 470, height: 522 };
const VIEW_BOX = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[73, 18], [73, 53], [135, 53], [135, 18], [73, 18]]] } } as const;
let mapCache: { uri: string; at: (lon: number, lat: number) => [number, number] } | null = null;

/** 舆图底板（地形、河流、陆地轮廓）每张卡片都一样，只画一次存成图片。 */
function mapBase() {
  if (mapCache) return mapCache;
  const { width, height } = MAP;
  const projection = geoConicEqualArea().parallels([25, 47]).rotate([-105, 0])
    .fitExtent([[10, 10], [width - 10, height - 10]], VIEW_BOX as never).clipExtent([[0, 0], [width, height]]);
  const path = geoPath(projection).digits(1);
  const land = JSON.parse(readFileSync(join(root, 'public/geo/land.json'), 'utf8')) as FeatureCollection;
  const allRivers = JSON.parse(readFileSync(join(root, 'public/geo/rivers.json'), 'utf8')) as FeatureCollection;
  // 只画大河（等级 1—4）：细小的支流在卡片上看不清，还让图片大一倍。
  const rivers = { ...allRivers, features: allRivers.features.filter((feature) => Number(feature.properties?.rank) <= 4) };
  const landPath = path(land) ?? '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
        <rect width="${width}" height="${height}" fill="#dfe3dc"/>
    <path d="${landPath}" fill="#efe4c9"/>
    <path d="${path(rivers) ?? ''}" fill="none" stroke="#7fa3b2" stroke-width="1.2"/>
    <path d="${landPath}" fill="none" stroke="#9b8662" stroke-width="1"/>
  </svg>`;
  const resvg = new Resvg(svg, { font: { loadSystemFonts: false }, fitTo: { mode: 'width', value: width } });
  const png = resvg.render().asPng();
  mapCache = { uri: `data:image/png;base64,${png.toString('base64')}`, at: (lon, lat) => (projection([lon, lat]) ?? [-100, -100]) as [number, number] };
  return mapCache;
}

const mapPanel = (marks: Array<{ name: string; lon: number; lat: number }>) => {
  const { at, uri } = mapBase();
  const dots = marks.slice(0, 3).map((mark, i) => {
    const [x, y] = at(mark.lon, mark.lat);
    if (x < 0 || y < 0 || x > MAP.width || y > MAP.height) return '';
    const left = x > MAP.width - 150;
    const label = `<text x="${(x + (left ? -20 : 20)).toFixed(1)}" y="${(y + 9).toFixed(1)}" font-size="${i ? 22 : 28}" fill="${INK}" text-anchor="${left ? 'end' : 'start'}" stroke="${PAPER}" stroke-width="6" paint-order="stroke">${escape(mark.name)}</text>`;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i ? 8 : 13}" fill="${CINNABAR}" stroke="${PAPER}" stroke-width="4"/>${label}`;
  }).join('');
  return `<g transform="translate(${MAP.x} ${MAP.y})">
    <image href="${uri}" width="${MAP.width}" height="${MAP.height}"/>
    <rect width="${MAP.width}" height="${MAP.height}" fill="none" stroke="#cbb88f" stroke-width="2"/>
    ${dots}
  </g>`;
};

const attr = (attrs: string, name: string) => attrs.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];
const unescape = (text: string) => text.replace(/&(amp|lt|gt|quot);/g, (_, c: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"' })[c] ?? c);

/** 把 SVG 里的 <text> 换成字形轮廓（<path>）：字体只解析一次，resvg 就不用每张图都重新加载两兆的字体。
    认 x、y、font-size、fill、text-anchor、letter-spacing、dominant-baseline、stroke、transform。 */
export function textToPaths(svg: string): string {
  return svg.replace(/<text([^>]*)>([^<]*)<\/text>/g, (_, attrs: string, raw: string) => {
    const text = unescape(raw);
    const size = Number(attr(attrs, 'font-size') ?? 16);
    const spacing = Number(attr(attrs, 'letter-spacing') ?? 0);
    const scale = size / font().unitsPerEm;
    const advances = [...text].map((char) => font().charToGlyph(char).advanceWidth! * scale + spacing);
    const width = advances.reduce((sum, value) => sum + value, 0) - (advances.length ? spacing : 0);
    const anchor = attr(attrs, 'text-anchor');
    let x = Number(attr(attrs, 'x') ?? 0) - (anchor === 'middle' ? width / 2 : anchor === 'end' ? width : 0);
    // dominant-baseline="central"：y 是字面中线，换算成基线（思源宋体的字面中线约在基线上 0.38 字高）。
    const y = Number(attr(attrs, 'y') ?? 0) + (attr(attrs, 'dominant-baseline') === 'central' ? size * 0.38 : 0);
    let d = '';
    [...text].forEach((char, i) => {
      d += font().charToGlyph(char).getPath(x, y, size).toPathData(1);
      x += advances[i];
    });
    const keep = ['fill', 'stroke', 'stroke-width', 'paint-order', 'transform', 'opacity'].map((name) => {
      const value = attr(attrs, name);
      return value === undefined ? '' : ` ${name}="${value}"`;
    }).join('');
    return `<path d="${d}"${keep}${attr(attrs, 'stroke') ? ' stroke-linejoin="round"' : ''}/>`;
  });
}

/** SVG 转 JPEG：文字先换成轮廓；图片都以 data: 地址内嵌（resvg 只会去取网址上的图）。
    resvg 画成像素，再交给 sharp 压成 JPEG（PNG 存地图和画像要大几倍）。 */
// ---------- 缓存：内容没变的卡片不重画 ----------
// 每张卡片按「画法版本 + 卡片内容」算指纹，画好的图存在 .cache/og/（不进仓库；自动部署时用 actions/cache 保留）。
// 画法版本取本文件、字体和底图的指纹：改了画法、换了字体或底图，全部重画。设 OG_NO_CACHE=1 可跳过缓存。
const CACHE_DIR = join(root, '.cache/og');
let versionCache: string | null = null;
const rendererVersion = () => (versionCache ??= createHash('sha1')
  .update(readFileSync(join(root, 'src/lib/timeline/og-card.ts')))
  .update(readFileSync(FONT_FILE))
  .update(readFileSync(join(root, 'public/geo/land.json')))
  .update(readFileSync(join(root, 'public/geo/rivers.json')))
  .digest('hex'));

export async function cachedCard(input: unknown, make: () => Promise<Buffer>): Promise<Buffer> {
  if (process.env.OG_NO_CACHE) return make();
  const key = createHash('sha1').update(rendererVersion()).update(JSON.stringify(input)).digest('hex');
  const file = join(CACHE_DIR, key.slice(0, 2), `${key}.jpg`);
  if (existsSync(file)) return readFileSync(file);
  const image = await make();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, image);
  return image;
}

async function render(svg: string): Promise<Buffer> {
  const image = new Resvg(textToPaths(svg), { font: { loadSystemFonts: false }, fitTo: { mode: 'width', value: OG_WIDTH } }).render();
  return sharp(image.pixels, { raw: { width: image.width, height: image.height, channels: 4 } }).flatten({ background: PAPER }).jpeg({ quality: 78 }).toBuffer();
}

const page = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}" font-family="${FONT}">${frame()}${body}</svg>`;

export type EventCardInput = { kicker: string; title: string; summary: string; places: Array<{ name: string; lon: number; lat: number }> };

export function eventCard(input: EventCardInput): Promise<Buffer> {
  return cachedCard({ kind: 'event', ...input }, () => drawEventCard(input));
}

function drawEventCard({ kicker, title, summary, places }: EventCardInput): Promise<Buffer> {
  const titleSize = [...title].length > 18 ? 50 : 62;
  const titleLines = wrapText(title, titleSize === 50 ? 11 : 9, 3);
  const titleTop = 166 + titleSize + 28;
  const summaryTop = titleTop + titleLines.length * titleSize * 1.25 + 34;
  return render(page(`
    <text x="64" y="166" font-size="28" fill="${CINNABAR}" letter-spacing="3">${escape(kicker)}</text>
    ${textLines(titleLines, 64, titleTop, titleSize, INK, 1.25)}
    <rect x="64" y="${summaryTop - 30}" width="72" height="4" fill="${CINNABAR}"/>
    ${textLines(wrapText(summary, 22, 5 - Math.min(titleLines.length, 2)), 64, summaryTop + 14, 25, '#4a3d2e', 1.6)}
    ${places.length ? mapPanel(places) : mapPanel([])}`));
}

export type PersonCardInput = { name: string; kicker: string; aka: string; lines: string[]; portrait?: { file: string; ratio: number; source: string }; seal?: string };

export function personCard(input: PersonCardInput): Promise<Buffer> {
  // 画像文件换了（大小变了）也要重画。
  const pictureSize = input.portrait ? statSync(join(root, 'public', input.portrait.file)).size : 0;
  return cachedCard({ kind: 'person', ...input, pictureSize }, () => drawPersonCard(input));
}

function drawPersonCard({ name, kicker, aka, lines, portrait, seal }: PersonCardInput): Promise<Buffer> {
  const nameSize = [...name].length > 4 ? 72 : 96;
  let figure = '';
  const box = { x: 760, y: 70, width: 360, height: 470 };
  if (portrait) {
    const picture = `data:image/jpeg;base64,${readFileSync(join(root, 'public', portrait.file)).toString('base64')}`;
    // 画像按原比例放进画框，宽或高顶满。
    const fitWidth = box.height / portrait.ratio >= box.width;
    const w = fitWidth ? box.width : box.height / portrait.ratio;
    const h = fitWidth ? box.width * portrait.ratio : box.height;
    const x = box.x + (box.width - w) / 2;
    const y = box.y + (box.height - Math.min(h, box.height)) / 2;
    figure = `<defs><clipPath id="pic"><rect x="${x}" y="${y}" width="${w}" height="${Math.min(h, box.height)}"/></clipPath></defs>
      <rect x="${x - 12}" y="${y - 12}" width="${w + 24}" height="${Math.min(h, box.height) + 24}" fill="#e6d8b9" stroke="#cbb88f" stroke-width="2"/>
      <image href="${picture}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMin slice" clip-path="url(#pic)"/>
      <text x="${box.x + box.width / 2}" y="${y + Math.min(h, box.height) + 48}" font-size="18" fill="${FAINT}" text-anchor="middle">${escape(portrait.source)}</text>`;
  } else if (seal) {
    figure = seal.replace('<svg ', `<svg x="${box.x + 20}" y="${box.y + 70}" width="320" height="320" `);
  }
  return render(page(`
    <text x="64" y="176" font-size="28" fill="${CINNABAR}" letter-spacing="3">${escape(kicker)}</text>
    <text x="60" y="${176 + nameSize + 20}" font-size="${nameSize}" fill="${INK}" letter-spacing="10">${escape(name)}</text>
    <rect x="64" y="${176 + nameSize + 52}" width="72" height="4" fill="${CINNABAR}"/>
    ${aka ? `<text x="64" y="${176 + nameSize + 100}" font-size="24" fill="${FAINT}">${escape(aka)}</text>` : ''}
    ${textLines(lines.flatMap((line) => wrapText(line, 24, 2)).slice(0, 4), 64, 176 + nameSize + (aka ? 150 : 110), 25, '#4a3d2e', 1.6)}
    ${figure}`));
}

export function siteCard(): Promise<Buffer> {
  return cachedCard({ kind: 'site' }, drawSiteCard);
}

function drawSiteCard(): Promise<Buffer> {
  return render(page(`
    <text x="60" y="250" font-size="96" fill="${INK}" letter-spacing="16">山河岁时</text>
    <rect x="64" y="292" width="72" height="4" fill="${CINNABAR}"/>
    ${textLines(['可自由探索的中国历史时空柱', '从上古到近代，在时间与地图上', '读每一件事、每一个人、每一处地方'], 64, 350, 28, '#4a3d2e', 1.6)}
    ${mapPanel([{ name: '长安', lon: 108.94, lat: 34.34 }, { name: '洛阳', lon: 112.45, lat: 34.62 }, { name: '北京', lon: 116.4, lat: 39.9 }])}`));
}
