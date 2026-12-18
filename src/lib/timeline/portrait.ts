/**
 * 人物形象：有公有领域古画的用古画（public/portraits/，来源记在 portraits.json），
 * 没有的用名章——刻着名字的印章，字从右列起竖读，印式按身份区分。构建时和浏览器里都用这一套。
 */
import portraits from './portraits.json';

export type PortraitInfo = { source: string; file: string; ratio: number };
export type SealKind = 'ruler' | 'consort' | 'subject' | 'modern';

const table = portraits as Record<string, PortraitInfo>;

/** 有古画时给出图片地址和来源说明；没有返回 null。 */
export const portraitOf = (name: string) => {
  const info = table[name];
  return info ? { src: `/portraits/${name}.jpg`, source: info.source, file: info.file, ratio: info.ratio } : null;
};

/** 维基共享资源上这幅画的页面（署名与原图）。 */
export const portraitPage = (file: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`;

/** 按称号推断印式：帝王与诸侯、后妃与公主、近现代人物，其余为臣民。 */
export function sealKind(name: string, firstYear: number): SealKind {
  if (firstYear >= 1912) return 'modern';
  if (name === '武则天') return 'ruler'; // 女皇帝，名字看不出
  if (/(太后|皇后|贵妃|公主|夫人|妃|后)$/.test(name) && name.length >= 2) return 'consort';
  if (/(帝|宗|祖|可汗|单于|赞普)$/.test(name) || (/[王公]$/.test(name) && name.length >= 3)) return 'ruler';
  return 'subject';
}

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

/** 名章 SVG：最多取四个字；两字左右各一，三字右一左二，四字右二左二，都从右列读起。 */
export function sealSvg(name: string, kind: SealKind, size = 96) {
  const chars = [...name].slice(0, 4);
  const columns = chars.length <= 1 ? [chars] : chars.length === 2 ? [[chars[0]], [chars[1]]] : chars.length === 3 ? [[chars[0]], chars.slice(1)] : [chars.slice(0, 2), chars.slice(2)];
  const s = size;
  const pad = s * 0.15;
  const inner = s - 2 * pad;
  const red = '#a8322a';
  const paper = '#fbf6e9';
  const white = kind === 'ruler';
  const parts: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" class="seal seal-${kind}" role="img" aria-label="${escape(name)}的名章">`];
  if (kind === 'ruler') {
    parts.push(`<rect x="3" y="3" width="${s - 6}" height="${s - 6}" rx="${s * 0.05}" fill="${red}"/><rect x="${s * 0.09}" y="${s * 0.09}" width="${s * 0.82}" height="${s * 0.82}" rx="${s * 0.03}" fill="none" stroke="${paper}" stroke-width="${s * 0.014}"/>`);
  } else if (kind === 'consort') {
    parts.push(`<ellipse cx="${s / 2}" cy="${s / 2}" rx="${s / 2 - 4}" ry="${s / 2 - 3}" fill="${paper}" stroke="${red}" stroke-width="${s * 0.032}"/>`);
  } else if (kind === 'modern') {
    parts.push(`<rect x="4" y="4" width="${s - 8}" height="${s - 8}" fill="${paper}" stroke="#4a4034" stroke-width="${s * 0.016}"/>`);
  } else {
    parts.push(`<rect x="4" y="4" width="${s - 8}" height="${s - 8}" rx="${s * 0.03}" fill="${paper}" stroke="${red}" stroke-width="${s * 0.045}"/>`);
  }
  const ink = white ? paper : kind === 'modern' ? '#3b332a' : red;
  const columnWidth = inner / columns.length;
  columns.forEach((column, ci) => {
    const x = s - pad - columnWidth * (ci + 0.5);
    const cell = inner / column.length;
    const tall = column.length === 1 && chars.length === 3;
    const fontSize = column.length > 1 ? Math.min(columnWidth, cell) * 0.92 : Math.min(columnWidth * 0.95, inner * 0.62);
    column.forEach((char, ri) => {
      const y = pad + cell * (ri + 0.5);
      const stretch = tall ? Math.min((inner * 0.9) / fontSize, 1.9) : 1;
      parts.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="Kaiti SC,STKaiti,KaiTi,楷体,serif" font-weight="700" font-size="${fontSize.toFixed(1)}" fill="${ink}" text-anchor="middle" dominant-baseline="central"${stretch !== 1 ? ` transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(1 ${stretch.toFixed(2)}) translate(${(-x).toFixed(1)} ${(-y).toFixed(1)})"` : ''}>${escape(char)}</text>`);
    });
  });
  parts.push('</svg>');
  return parts.join('');
}
