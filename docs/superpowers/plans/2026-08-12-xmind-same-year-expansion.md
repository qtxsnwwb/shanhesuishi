# XMind 式同年事件展开 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将同年事件从直角分支卡片改造为以主事件为中心、向右扇形发散的 XMind 式脑图，并让时空柱刻度在展开与收起时平滑保持一致。

**Architecture:** `index.astro` 保留 Markdown 驱动的事件数据与详情交互，在时空柱场景中增加仅负责关系曲线的 SVG 图层。客户端以固定年份基准高度和展开增量计算 `--timeline-top`，在卡片过渡期间量取 A/B/C 节点并更新 SVG 三次贝塞尔路径；CSS 只负责节点外观、布局状态和动画降级。

**Tech Stack:** Astro 5、原生 TypeScript 浏览器脚本、CSS、内联 SVG、Playwright、Vitest。

## Global Constraints

- 不增加运行时依赖；事件内容继续从 `src/eras/*.md` 读取。
- 同年默认仅显示 displayOrder 最早的主事件，只有主事件右上方的 `+` 按钮可展开或收起。
- A/B/C 仅表示 Markdown 的显示顺序，不表达因果关系。
- 展开后子事件在 A 的右侧扇形分布，关系线是独立三次贝塞尔曲线；不得保留直角折线或垂直主干。
- 展开只向下推移当前年份之后的刻度、年份环、柱体纹带和事件；当前年份之前的位置保持不变。
- 位置、柱高、纹带和卡片使用 280ms `cubic-bezier(.22,.61,.36,1)` 过渡；`prefers-reduced-motion: reduce` 时立即切换。
- 保持桌面和手机纵向布局，详情层、搜索、朝代索引和多类型 OR 筛选不回归。

---

## File Structure

- Modify: `src/pages/index.astro` — 输出脑图 SVG 图层，计算稳定时间刻度，维护展开状态并量取节点生成曲线路径。
- Modify: `src/styles/global.css` — 为中心主题、子主题、曲线图层、过渡和手机扇形布局提供样式，移除直角分支视觉。
- Modify: `tests/e2e/spacetime-column.spec.ts` — 覆盖 B 方案的曲线、空间重排、收起恢复、无障碍状态和现有功能回归。

### Task 1: 用端到端用例锁定脑图和刻度语义

**Files:**
- Modify: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**
- Consumes: `[data-year-toggle]`、`[data-event-id]`、`[data-year-tick]`。
- Produces: `data-mindmap-layer`、`data-mindmap-branch` 和固定基准刻度的可执行约束。

- [ ] **Step 1: 写出 755 年展开、曲线和收起恢复的失败测试**

```ts
test('expands 755 into an XMind branch and restores the timeline on collapse', async ({ page }) => {
  await page.goto('/');
  const primary = page.locator('[data-event-id="755-1"]');
  const sibling = page.locator('[data-event-id="755-2"]');
  const tick744 = page.locator('[data-year-tick="744"]');
  const tick756 = page.locator('[data-year-tick="756"]');
  const top = (locator: typeof tick756) => locator.evaluate((node) => node.getBoundingClientRect().top + window.scrollY);
  const [before744, before756] = await Promise.all([top(tick744), top(tick756)]);

  await page.locator('[data-year-toggle="755"]').click();
  await expect(page.locator('[data-mindmap-layer]')).toBeVisible();
  await expect(page.locator('[data-mindmap-branch="755-2"]')).toHaveAttribute('d', /^M /);
  const [primaryBox, siblingBox, after744, after756] = await Promise.all([
    primary.boundingBox(), sibling.boundingBox(), top(tick744), top(tick756),
  ]);
  expect(siblingBox?.x).toBeGreaterThan(primaryBox?.x ?? 0);
  expect(siblingBox?.y).not.toBe(primaryBox?.y);
  expect(after744).toBeCloseTo(before744, 1);
  expect(after756).toBeGreaterThan(before756);

  await page.locator('[data-year-toggle="755"]').click();
  await expect(sibling).toBeHidden();
  await expect(top(tick756)).resolves.toBeCloseTo(before756, 1);
});
```

- [ ] **Step 2: 运行测试确认它因缺少 SVG 分支失败**

Run: `npm.cmd run test:e2e -- --grep "XMind branch" --reporter=line`

Expected: FAIL，定位器 `[data-mindmap-layer]` 或 `[data-mindmap-branch="755-2"]` 不存在。

- [ ] **Step 3: 补充移动端和无障碍状态的失败测试**

```ts
test('keeps the XMind branch inside the mobile viewport and exposes toggle state', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const toggle = page.locator('[data-year-toggle="755"]');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const sibling = await page.locator('[data-event-id="755-2"]').boundingBox();
  expect((sibling?.x ?? 0) + (sibling?.width ?? 0)).toBeLessThanOrEqual(390);
});
```

- [ ] **Step 4: 运行新增移动端测试确认失败**

Run: `npm.cmd run test:e2e -- --grep "mobile viewport" --reporter=line`

Expected: FAIL，当前展开布局不保证子节点在 390px 可视宽度内。

- [ ] **Step 5: 提交测试基线**

```powershell
git add tests/e2e/spacetime-column.spec.ts
git commit -m "test: 覆盖同年事件脑图展开"
```

### Task 2: 实现稳定刻度和 SVG 贝塞尔分支数据层

**Files:**
- Modify: `src/pages/index.astro:39-211`
- Test: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**
- Consumes: `data-event-id`、`data-year`、`data-sibling-count`、`expandedYears`。
- Produces: `layoutTimeline(): void`、`syncMindmapBranches(): void`、`[data-mindmap-layer]` 和每个子事件对应的 `<path data-mindmap-branch="{year}-{displayOrder}">`。

- [ ] **Step 1: 在时空柱场景中增加 SVG 图层**

```astro
<svg class="mindmap-layer" data-mindmap-layer aria-hidden="true">
  <g data-mindmap-branches></g>
</svg>
```

将其放在 `.column-scene` 内、事件节点之前，使曲线在时空柱上方但在卡片下方绘制。

- [ ] **Step 2: 用固定基准和增量重写 `layoutTimeline`**

```ts
const BASE_TOP = 240;
const BASE_STEP = 104;
const EXPANDED_UNIT = 120;
let offset = 0;
yearGroups.forEach((group, index) => {
  const top = BASE_TOP + index * BASE_STEP + offset;
  const extra = expandedYears.has(group.year) ? Math.max(group.count - 1, 0) * EXPANDED_UNIT : 0;
  setGroupTop(group.year, top);
  offset += extra;
});
scene.style.setProperty('--scene-height', `${BASE_TOP * 2 + (yearGroups.length - 1) * BASE_STEP + offset}px`);
```

`setGroupTop` 必须同时更新主/子事件、`data-year-tick`、当前年份环和当前朝代纹带的像素型 CSS 变量。不得再按 `totalUnits` 重算所有年份的百分比位置。

- [ ] **Step 3: 实现 `syncMindmapBranches`，为每个可见子节点生成独立曲线**

```ts
const d = `M ${fromX} ${fromY} C ${fromX + control} ${fromY}, ${toX - control} ${toY}, ${toX} ${toY}`;
path.dataset.mindmapBranch = `${year}-${displayOrder}`;
path.setAttribute('d', d);
```

量取主节点右侧中心和子节点左侧中心，坐标相对 `.column-scene`；折叠的子节点不创建路径。展开或收起后用 `requestAnimationFrame` 在 280ms 的卡片位移期间同步路径，并在 `ResizeObserver` 和窗口尺寸变化后再次同步。

- [ ] **Step 4: 让展开流程更新路径并保持详情行为**

在 `setYearExpanded` 末尾调用 `layoutTimeline()` 与曲线同步。详情按钮仍只打开详情；展开按钮仍只改变 `expandedYears`。从搜索或朝代索引打开隐藏子事件时，先展开其年份，再绘制路径。

- [ ] **Step 5: 运行 Task 1 的测试确认逻辑通过**

Run: `npm.cmd run test:e2e -- --grep "XMind branch|mobile viewport" --reporter=line`

Expected: PASS，分支路径出现，755 年之前刻度不移动，之后刻度下移后可收起恢复。

- [ ] **Step 6: 提交数据层实现**

```powershell
git add src/pages/index.astro tests/e2e/spacetime-column.spec.ts
git commit -m "feat: 添加同年事件贝塞尔分支布局"
```

### Task 3: 实现 XMind 节点外观、过渡与手机扇形布局

**Files:**
- Modify: `src/styles/global.css:11-28`
- Test: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**
- Consumes: `is-year-expanded`、`is-year-collapsed`、`--timeline-top`、`[data-mindmap-layer]`。
- Produces: XMind 中心主题与子主题样式、SVG 曲线层、`prefers-reduced-motion` 规则。

- [ ] **Step 1: 为圆角曲线写入失败断言**

```ts
await page.locator('[data-year-toggle="755"]').click();
await expect(page.locator('[data-event-id="755-1"]')).toHaveClass(/is-year-expanded/);
await expect(page.locator('[data-mindmap-branch="755-2"]')).toHaveCSS('fill', 'none');
await expect(page.locator('[data-mindmap-branch="755-2"]')).toHaveCSS('stroke-linecap', 'round');
```

- [ ] **Step 2: 运行样式断言确认失败**

Run: `npm.cmd run test:e2e -- --grep "XMind branch" --reporter=line`

Expected: FAIL，现有页面没有圆角 SVG 关系线样式。

- [ ] **Step 3: 替换直角分支 CSS 为节点与曲线样式**

```css
.mindmap-layer { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; z-index: 4; }
.mindmap-layer path { fill: none; stroke: #5b7480; stroke-width: 1.5; stroke-linecap: round; transition: opacity 280ms cubic-bezier(.22,.61,.36,1); }
.event-node.primary.is-year-expanded .event-plaque { border-radius: 1.25rem; background: #a44234; color: #fff8e9; }
.event-node.secondary.is-year-expanded .event-plaque { border-radius: 1rem; border-left-width: 1px; }
```

删除 `.event-node.primary.is-year-expanded::after` 与 `.event-node.secondary.is-year-expanded::before` 的直角分支用途。子节点相对 A 按 sibling index 分布；两个子节点为上/下对称，三个及以上均匀扇形。单个子节点置于 A 的右下方，保持脑图方向感。

- [ ] **Step 4: 添加像素位置和降级动效规则**

```css
.column-scene { min-height: var(--scene-height, 3000px); transition: min-height 280ms cubic-bezier(.22,.61,.36,1); }
.event-node, [data-year-tick], .year-ring, .dynasty-band { transition: top 280ms cubic-bezier(.22,.61,.36,1), left 280ms cubic-bezier(.22,.61,.36,1), opacity 160ms ease; }
@media (prefers-reduced-motion: reduce) { .column-scene, .event-node, [data-year-tick], .year-ring, .dynasty-band, .mindmap-layer path { transition: none; } }
```

在 `max-width: 600px` 中降低分支横向半径、缩小子主题并保留右下扇形，从而不超出视口。

- [ ] **Step 5: 运行脑图和现有交互测试**

Run: `npm.cmd run test:e2e -- --reporter=line`

Expected: PASS，桌面和手机项目均可展开、收起、打开详情、搜索和筛选。

- [ ] **Step 6: 提交样式实现**

```powershell
git add src/styles/global.css tests/e2e/spacetime-column.spec.ts
git commit -m "style: 呈现 XMind 式同年事件脑图"
```

### Task 4: 完成构建、单测和端到端验收

**Files:**
- Modify: `tests/e2e/spacetime-column.spec.ts`（仅在验收暴露缺失断言时）

**Interfaces:**
- Consumes: Tasks 1–3 的浏览器交互与数据属性。
- Produces: 已验证的本地交付状态。

- [ ] **Step 1: 运行单元测试**

Run: `npm.cmd run test:unit`

Expected: PASS。

- [ ] **Step 2: 运行静态构建**

Run: `npm.cmd run build`

Expected: PASS，Astro 无客户端脚本或 SVG 构建错误。

- [ ] **Step 3: 运行完整端到端测试**

Run: `npm.cmd run test:e2e -- --reporter=line`

Expected: PASS，覆盖桌面与移动项目的卡片详情、脑图展开/收起、刻度同步、筛选、搜索和朝代索引。

- [ ] **Step 4: 提交验收中必要的测试修正**

```powershell
git add tests/e2e/spacetime-column.spec.ts
git commit -m "test: 验收时空柱脑图交互"
```

仅当测试文件因验收修正而有改动时执行；否则不创建空提交。

## Plan Self-Review

- Spec coverage: Task 2 覆盖固定基准刻度、后续节点下移、曲线绘制和详情兼容；Task 3 覆盖 B 方案的圆角主题、扇形布局、动画与移动端；Task 4 覆盖构建与回归。
- Placeholder scan: 未使用 TBD、TODO 或泛化的“处理边界情况”步骤。
- Type consistency: SVG 选择器在测试和实现中统一为 `data-mindmap-layer` 与 `data-mindmap-branch`；时间位置变量统一为 `--timeline-top`。

