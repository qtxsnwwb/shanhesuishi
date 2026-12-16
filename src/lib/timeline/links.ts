/** 前因后果：md 里只写「前因」，后果由前因反推，两边不会对不上。 */

export type LinkTarget = { id: string; title: string; year: number };

/** 解析引用：「标题」或「标题（546）」「标题（前206）」。 */
export function parseCauseRef(ref: string): { title: string; year: number | null } {
  const match = ref.trim().match(/^(.+?)（(前)?(\d+)）$/);
  if (!match) return { title: ref.trim(), year: null };
  return { title: match[1].trim(), year: (match[2] ? -1 : 1) * Number(match[3]) };
}

/** 把每件事的前因引用解析成事件 id，并反推后果。引用找不到、有歧义、指向自己或指向更晚的事件时报错。 */
export function resolveLinks(events: (LinkTarget & { causes: string[] })[]) {
  const byTitle = new Map<string, LinkTarget[]>();
  events.forEach((event) => byTitle.set(event.title, [...(byTitle.get(event.title) ?? []), event]));
  const causes = new Map<string, string[]>();
  const effects = new Map<string, string[]>();
  events.forEach((event) => {
    const ids = event.causes.map((ref) => {
      const { title, year } = parseCauseRef(ref);
      const candidates = (byTitle.get(title) ?? []).filter((item) => year === null || item.year === year);
      if (candidates.length === 0) throw new Error(`「${event.title}」的前因「${ref}」找不到对应事件`);
      if (candidates.length > 1) throw new Error(`「${event.title}」的前因「${ref}」有重名，请写成「${title}（年份）」`);
      const cause = candidates[0];
      if (cause.id === event.id) throw new Error(`「${event.title}」的前因不能是它自己`);
      if (cause.year > event.year) throw new Error(`「${event.title}」的前因「${ref}」晚于它本身`);
      return cause.id;
    });
    if (new Set(ids).size !== ids.length) throw new Error(`「${event.title}」的前因有重复`);
    causes.set(event.id, ids);
    ids.forEach((id) => effects.set(id, [...(effects.get(id) ?? []), event.id]));
  });
  return { causes, effects };
}
