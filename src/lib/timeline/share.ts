/** 分享与引用：阅读卷和事件页共用。 */

type Citable = { title: string; dynasty: string; dateLabel: string; source: string };

/** 可以直接贴进文章的一段引用：标题、朝代与年份、出处，再附上链接。 */
export function citationOf(event: Citable, url: string): string {
  const source = event.source ? `出处：${event.source}。` : '';
  return `${event.title}（${event.dynasty}，${event.dateLabel}）。${source}引自「山河岁时」：${url}`;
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
  return copyText(data.url, '链接已复制');
}

/** 复制文字到剪贴板，返回给用户看的结果。 */
export async function copyText(text: string, done = '已复制'): Promise<string> {
  try {
    await navigator.clipboard.writeText(text);
    return done;
  } catch {
    return '复制失败，请手动复制';
  }
}
