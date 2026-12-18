/** 分享与引用：阅读卷和事件页共用。给读者看的文字按页面语言（<html lang>）输出。 */
import { localePath, pageLocale, t, type Locale } from '../../i18n/core';

type Citable = { title: string; dynasty: string; dateLabel: string; source: string };

/** 可以直接贴进文章的一段引用：标题、朝代与年份、出处，再附上链接。 */
export function citationOf(event: Citable, url: string, lang: Locale = pageLocale()): string {
  const source = event.source ? t(lang, '出处：{source}。', { source: event.source }) : '';
  return t(lang, '{title}（{dynasty}，{date}）。{source}引自「山河岁时」：{url}', { title: event.title, dynasty: event.dynasty, date: event.dateLabel, source, url });
}

/** 嵌入代码：把这件事连同时空柱和舆图放进别的网页（博客、课程页）。用平面时空柱，不开立体。 */
export function embedCodeOf(event: { year: number; title: string }, origin: string, lang: Locale = pageLocale(), label = event.title): string {
  const src = `${origin}${localePath(lang, '/')}?embed=1#${encodeURIComponent(`${event.year}-${event.title}`)}`;
  return `<iframe src="${src}" width="100%" height="560" loading="lazy" style="border:0" title="${label.replace(/"/g, '&quot;')} · ${t(lang, '山河岁时')}"></iframe>`;
}

/** 手机、平板这类触屏设备上用系统自带的分享菜单（可直接发到聊天软件）；电脑上复制链接更顺手。 */
export const prefersSystemShare = () =>
  typeof navigator !== 'undefined' && typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;

/** 分享这一页：触屏设备弹出系统分享菜单，其余复制链接。返回给用户看的结果文字；用户取消分享时返回空字符串。 */
export async function shareOrCopy(data: { title: string; text: string; url: string }): Promise<string> {
  if (prefersSystemShare()) {
    try {
      await navigator.share(data);
      return '';
    } catch (error) {
      if ((error as DOMException)?.name === 'AbortError') return '';
      // 系统分享失败时退回到复制链接。
    }
  }
  return copyText(data.url, t(pageLocale(), '链接已复制'));
}

/** 复制文字到剪贴板，返回给用户看的结果。 */
export async function copyText(text: string, done = t(pageLocale(), '已复制')): Promise<string> {
  try {
    await navigator.clipboard.writeText(text);
    return done;
  } catch {
    return t(pageLocale(), '复制失败，请手动复制');
  }
}
