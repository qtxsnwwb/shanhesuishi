/** 帝王世系的数据格式、检查和排图：数据在 src/lineages/名称.json，每个政权一张图。 */

/** 在位怎样结束：在位时去世 / 被杀或死因可疑 / 被废或让位 / 亡国。 */
export type EndKind = 'died' | 'killed' | 'deposed' | 'fallen';
export type LineagePerson = {
  id: string; // 本图内唯一，一般就是称号
  title: string; // 卡片上的称号：高祖、武则天、刘劭
  name?: string; // 姓名
  person?: string; // 站内人物页的名字，自动认不出来时才写
  father?: string; // 父亲的 id
  spouse?: string; // 配偶的 id（武则天这类）
  /** 与 father 不是亲父子：养子、过继写 1 代；隔几代的写几代，图上画虚线并注明。 */
  via?: { steps: number; text: string };
  link?: true; // 不算本图的君主，只为连起世系
  role?: string; // 连接用的人写他是什么身份（前朝皇帝、藩王……），不写就是「未即位」
  row?: number; // 外姓人不连父子线，写他和谁同辈就放第几代那一行
  off?: true; // 即位过但史书不列入正统
  kind?: EndKind;
  end?: string; // 卡片上的结局，六个字以内
};
export type LineageReign = {
  id: string;
  from: number | null; // 公元前为负数；年份不可考写 null
  to: number | null;
  about?: true; // 年份是推算的
  after?: string; // 几位并立时，实际接的是谁的位子（id）；不写就是列在前面的那位
  by: string; // 与前一位的关系：父传子、兄传弟、侄传叔……
  how: string; // 怎样即位
  out: string; // 怎样结束
};
export type Lineage = {
  name: string; title: string; order: number; group: string;
  prefix: string; // 称号前加上它就是通行叫法：唐 + 高宗
  dynasties: string[]; // 对应站内哪些朝代
  lead: string; source: string; note?: string;
  start: number; // 打开页面先显示第几次即位（从 1 数起），挑最能说明问题的
  people: LineagePerson[];
  reigns: LineageReign[];
};

export const END_LABELS: Record<EndKind, string> = { died: '在位时去世', killed: '被杀或死因可疑', deposed: '被废或让位', fallen: '亡国' };
export const yearLabel = (year: number) => (year < 0 ? `前${-year}` : String(year));
export function reignSpan(reign: LineageReign): string {
  if (reign.from === null || reign.to === null) return '年份不详';
  const text = reign.from === reign.to ? yearLabel(reign.from) : `${yearLabel(reign.from)}–${yearLabel(reign.to)}`;
  return reign.about ? `约${text}` : text;
}
/** 在位多少年（公元没有 0 年，跨公元的少算一年）。 */
export const reignLength = ({ from, to }: LineageReign) => (from === null || to === null ? null : to - from - (from < 0 && to > 0 ? 1 : 0));

export type Placed = { person: LineagePerson; x: number; row: number };
export type LineageLayout = { cards: Placed[]; columns: number; rows: number; edges: Array<{ from: Placed; to: Placed; dashed: boolean; text?: string }> };

/** 排图：一行一代，父亲居于儿子们正中，子树之间按各行轮廓尽量靠紧。横坐标以一张卡片的宽度为 1。 */
export function layoutLineage({ people }: Lineage): LineageLayout {
  const byId = new Map(people.map((person) => [person.id, person]));
  const children = new Map<string, LineagePerson[]>();
  people.forEach((person) => {
    // 配偶当作同辈排在旁边，不连父子线。
    const parent = person.father ?? (person.spouse ? byId.get(person.spouse)?.father ?? '' : '');
    children.set(parent, [...(children.get(parent) ?? []), person]);
  });
  type Shape = { nodes: Array<{ person: LineagePerson; x: number; row: number }>; left: Map<number, number>; right: Map<number, number> };
  const shift = (shape: Shape, dx: number): Shape => ({
    nodes: shape.nodes.map((node) => ({ ...node, x: node.x + dx })),
    left: new Map([...shape.left].map(([row, x]) => [row, x + dx])),
    right: new Map([...shape.right].map(([row, x]) => [row, x + dx])),
  });
  const join = (shapes: Shape[]): Shape => shapes.reduce<Shape>((all, next) => {
    let dx = 0;
    if (all.nodes.length) dx = Math.max(...[...next.left].map(([row, x]) => (all.right.has(row) ? all.right.get(row)! + 1 - x : -Infinity)));
    if (!Number.isFinite(dx)) dx = Math.max(...all.right.values()) + 1 - Math.min(...next.left.values());
    const moved = shift(next, dx);
    moved.left.forEach((x, row) => all.left.set(row, Math.min(all.left.get(row) ?? Infinity, x)));
    moved.right.forEach((x, row) => all.right.set(row, Math.max(all.right.get(row) ?? -Infinity, x)));
    return { nodes: [...all.nodes, ...moved.nodes], left: all.left, right: all.right };
  }, { nodes: [], left: new Map(), right: new Map() });
  const grow = (person: LineagePerson, row: number): Shape => {
    const kids = (children.get(person.id) ?? []);
    const below = join(kids.map((kid) => {
      const start = row + (kid.via?.steps ?? 1);
      const shape = grow(kid, start);
      // 隔代相连的，中间几行也占住这一列，免得虚线从别人的卡片底下穿过。
      const own = shape.nodes[0].x;
      for (let r = row + 1; r < start; r += 1) { shape.left.set(r, own); shape.right.set(r, own); }
      return shape;
    }));
    const own = below.nodes.filter((node) => kids.includes(node.person) && !node.person.spouse).map((node) => node.x);
    const x = own.length ? (Math.min(...own) + Math.max(...own)) / 2 : 0;
    below.left.set(row, x);
    below.right.set(row, x);
    return { nodes: [{ person, x, row }, ...below.nodes], left: below.left, right: below.right };
  };
  const roots = (children.get('') ?? []).map((root) => grow(root, (root.row ?? 1) - 1));
  const all = join(roots);
  const min = Math.min(...all.nodes.map((node) => node.x));
  const cards = all.nodes.map((node) => ({ ...node, x: node.x - min }));
  const at = new Map(cards.map((card) => [card.person.id, card]));
  return {
    cards,
    columns: Math.max(...cards.map((card) => card.x)) + 1,
    rows: Math.max(...cards.map((card) => card.row)) + 1,
    edges: cards.filter(({ person }) => person.father).map((to) => ({ from: at.get(to.person.father!)!, to, dashed: Boolean(to.person.via), text: to.person.via?.text })),
  };
}

/** 往上数几代的祖先（隔代相连的按写明的代数算）。 */
function ancestor(byId: Map<string, LineagePerson>, id: string, steps: number): string | undefined {
  let current = byId.get(id);
  let left = steps;
  while (current && left > 0) { left -= current.via?.steps ?? 1; current = current.father ? byId.get(current.father) : undefined; }
  return left === 0 ? current?.id : undefined;
}

/** 数据检查：返回发现的问题，没有问题就是空数组。 */
export function checkLineage(lineage: Lineage): string[] {
  const issues: string[] = [];
  const { people, reigns } = lineage;
  const byId = new Map(people.map((person) => [person.id, person]));
  if (byId.size !== people.length) issues.push('有重复的 id');
  people.forEach((person) => {
    const has = reigns.some((reign) => reign.id === person.id);
    [person.father, person.spouse].forEach((id) => { if (id && !byId.has(id)) issues.push(`${person.id}：找不到「${id}」`); });
    if (person.link && has) issues.push(`${person.id}：标了没有即位，却有在位记录`);
    if (!person.link && !has) issues.push(`${person.id}：没有在位记录`);
    if (!person.link && (!person.kind || !person.end)) issues.push(`${person.id}：没写结局`);
    if (person.end && [...person.end].length > 6) issues.push(`${person.id}：结局超过六个字`);
    if ([...person.title].length > 6) issues.push(`${person.id}：称号超过六个字`);
    const seen = new Set<string>();
    for (let p: LineagePerson | undefined = person; p; p = p.father ? byId.get(p.father) : undefined) {
      if (seen.has(p.id)) { issues.push(`${person.id}：父子关系成环`); break; }
      seen.add(p.id);
    }
  });
  reigns.forEach((reign, i) => {
    const where = `第 ${i + 1} 次 ${reign.id}`;
    const person = byId.get(reign.id);
    if (!person) { issues.push(`${where}：找不到人`); return; }
    if ((reign.from === null) !== (reign.to === null)) issues.push(`${where}：起止年只写了一个`);
    if (reign.from !== null && reign.to !== null && reign.from > reign.to) issues.push(`${where}：起止年颠倒`);
    const last = reigns.slice(0, i).reverse().find((item) => item.from !== null);
    if (last && reign.from !== null && reign.from < last.from!) issues.push(`${where}：早于前一位即位`);
    if (!reign.by || [...reign.by].length > 8) issues.push(`${where}：与前一位的关系没写或超过八个字`);
    if ([...reign.how].length < 4 || [...reign.how].length > 90) issues.push(`${where}：怎样即位 ${[...reign.how].length} 字`);
    if ([...reign.out].length < 2 || [...reign.out].length > 90) issues.push(`${where}：怎样结束 ${[...reign.out].length} 字`);
    if (reign.after && !reigns.slice(0, i).some((item) => item.id === reign.after)) issues.push(`${where}：after 写的「${reign.after}」不在前面`);
    const before = i > 0 ? byId.get(reign.after ?? reigns[i - 1].id) : undefined;
    if (!before) return;
    const up = (id: string, n: number) => ancestor(byId, id, n);
    const rules: Record<string, () => boolean> = {
      父传子: () => person.father === before.id && (person.via?.steps ?? 1) === 1,
      兄传弟: () => person.father !== undefined && up(person.id, 1) === up(before.id, 1),
      弟传兄: () => person.father !== undefined && up(person.id, 1) === up(before.id, 1),
      侄传叔: () => up(person.id, 1) !== undefined && up(person.id, 1) === up(before.id, 2),
      叔传侄: () => up(before.id, 1) !== undefined && up(before.id, 1) === up(person.id, 2),
      祖传孙: () => up(person.id, 2) === before.id,
      堂兄弟相传: () => up(person.id, 1) !== up(before.id, 1) && up(person.id, 2) !== undefined && up(person.id, 2) === up(before.id, 2),
    };
    if (rules[reign.by] && !rules[reign.by]()) issues.push(`${where}：标「${reign.by}」，与图上的父子关系对不上（前一位 ${before.id}）`);
  });
  if (!(lineage.start >= 1 && lineage.start <= reigns.length)) issues.push('start 超出范围');
  if ([...lineage.lead].length < 30 || [...lineage.lead].length > 130) issues.push(`导语 ${[...lineage.lead].length} 字`);
  if (!lineage.source.includes('《')) issues.push('没写出处');
  return issues;
}
