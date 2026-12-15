export type CollisionItem = {
  id: string;
  center: number;
  height: number;
  /** 数字越小越优先；展开中的年份可传 0，保证不被收起。 */
  importance: number;
  year: number;
  order: number;
};

export type CollisionResult = {
  /** 留下的卡片 id → 收进它「+N」里的卡片 id。 */
  kept: Map<string, string[]>;
  folded: Set<string>;
};

const byPriority = (left: CollisionItem, right: CollisionItem) => left.importance - right.importance
  || left.year - right.year
  || left.order - right.order;

/**
 * 两张卡片中心的纵向距离小于两者平均高度加 gap 即视为重叠。
 * 按重要度、年份、文档顺序排定优先级，高者留下，其余收进与之冲突且距离最近的留下卡片。
 * 已留下的卡片按中心位置有序保存，每张新卡片只需检查前后相邻、可能重叠的卡片。
 */
export function resolveCollisions(items: readonly CollisionItem[], gap = 8): CollisionResult {
  const kept = new Map<string, string[]>();
  const folded = new Set<string>();
  const keptByCenter: CollisionItem[] = [];
  const keptRank = new Map<CollisionItem, number>();
  const maxHeight = items.reduce((max, item) => Math.max(max, item.height), 0);

  const insertionIndex = (center: number) => {
    let low = 0;
    let high = keptByCenter.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (keptByCenter.at(middle)!.center < center) low = middle + 1;
      else high = middle;
    }
    return low;
  };

  for (const item of [...items].sort(byPriority)) {
    const index = insertionIndex(item.center);
    const reach = (maxHeight + item.height) / 2 + gap;
    let nearest: CollisionItem | undefined;
    const consider = (other: CollisionItem) => {
      const distance = Math.abs(other.center - item.center);
      if (distance >= (other.height + item.height) / 2 + gap) return;
      if (!nearest) {
        nearest = other;
        return;
      }
      const best = Math.abs(nearest.center - item.center);
      // 距离相同时选先留下（优先级更高）的那张。
      if (distance < best || (distance === best && keptRank.get(other)! < keptRank.get(nearest)!)) nearest = other;
    };
    for (let cursor = index - 1; cursor >= 0 && item.center - keptByCenter.at(cursor)!.center < reach; cursor -= 1) consider(keptByCenter.at(cursor)!);
    for (let cursor = index; cursor < keptByCenter.length && keptByCenter.at(cursor)!.center - item.center < reach; cursor += 1) consider(keptByCenter.at(cursor)!);

    if (nearest) {
      kept.get(nearest.id)?.push(item.id);
      folded.add(item.id);
      continue;
    }
    keptByCenter.splice(index, 0, item);
    keptRank.set(item, keptRank.size);
    kept.set(item.id, []);
  }

  return { kept, folded };
}
