# 同年事件脑图展开 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为同年多事件提供卡片右侧 `＋/－` 脑图展开，并在展开或收起时平滑重排时空柱时间刻度。

**Architecture:** 服务端渲染为每个年份组输出稳定的数据属性。客户端保存展开年份集合，计算每个年份组的累计视觉单位，再将相同坐标写入年份刻度、主卡、年份环和朝代纹带；分支事件仅在已展开组中以局部偏移显示。

**Tech Stack:** Astro 5、TypeScript、CSS 自定义属性与 transition、Vitest、Playwright。

## Global Constraints

- 保持 Markdown 为唯一内容来源；一个 `##` 年份下允许多个 `###` 事件。
- 默认仅显示同年 A 事件；B/C 必须由卡片右侧的 `＋` 显式展开。
- 所有受时间轴比例影响的元素使用同一客户端计算结果。
- 过渡为 280ms `cubic-bezier(.22,.61,.36,1)`；`prefers-reduced-motion: reduce` 时无动画。
- 不增加运行时依赖；保持 Astro 静态构建与 Cloudflare Pages 兼容。

---

### Task 1: 先写失败的交互与重排测试

**Files:**
- Modify: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**
- Consumes: `[data-event-id]`、`[data-year-tick]`、`[data-year-ring]`。
- Produces: 对 `[data-year-toggle="755"]`、展开状态与同年分支几何关系的回归约束。

- [ ] **Step 1: 写失败的卡片侧展开测试**

```ts
test('expands the 755 mind map from the card-side plus control', async ({ page }) => {
  await page.goto('/');
  const toggle = page.locator('[data-year-toggle="755"]');
  const primary = page.locator('[data-event-id="755-1"]');
  const sibling = page.locator('[data-event-id="755-2"]');

  await expect(toggle).toHaveText('+');
  await expect(sibling).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveText('−');
  await expect(sibling).toBeVisible();
  expect((await sibling.boundingBox())?.x).toBeGreaterThan((await primary.boundingBox())?.x ?? 0);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npm.cmd run test:e2e -- --grep "expands the 755 mind map"`

Expected: FAIL，因为卡片侧 `data-year-toggle` 尚不存在。

- [ ] **Step 3: 写失败的时间轴重排测试**

```ts
test('moves the following year together with its tick when a group expands', async ({ page }) => {
  await page.goto('/');
  const tick756 = page.locator('[data-year-tick="756"]');
  const card756 = page.locator('[data-event-id="756-1"]');
  const before = await Promise.all([tick756.boundingBox(), card756.boundingBox()]);

  await page.locator('[data-year-toggle="755"]').click();
  const after = await Promise.all([tick756.boundingBox(), card756.boundingBox()]);
  expect(after[0]?.y).toBeGreaterThan(before[0]?.y ?? 0);
  expect(after[1]?.y).toBeGreaterThan(before[1]?.y ?? 0);
});
```

- [ ] **Step 4: 运行测试确认失败**

Run: `npm.cmd run test:e2e -- --grep "moves the following year"`

Expected: FAIL，因为展开不会重算 756 年的纵向坐标。

### Task 2: 实现统一坐标和圆形展开按钮

**Files:**
- Modify: `src/pages/index.astro`
- Modify: `src/styles/global.css`
- Test: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**
- Consumes: 事件的 `data-year`、`data-primary`、`data-sibling-index`、`data-sibling-count`。
- Produces: `setExpandedYear(year, expanded)`、`layoutTimeline()`、`[data-year-toggle]`。

- [ ] **Step 1: 增加客户端布局函数**

```ts
const layoutTimeline = () => {
  let cursor = 8;
  yearGroups.forEach((group) => {
    const expanded = expandedYears.has(group.year);
    const units = 1 + (expanded ? Math.max(group.count - 1, 0) * 1.15 : 0);
    applyYearPosition(group.year, cursor, expanded);
    cursor += units;
  });
};
```

- [ ] **Step 2: 渲染和绑定圆形按钮**

```astro
<button class="year-toggle" type="button" data-year-toggle={event.year} aria-expanded="false">+</button>
```

```ts
toggle.addEventListener('click', (event) => {
  event.stopPropagation();
  const expanded = !expandedYears.has(year);
  expanded ? expandedYears.add(year) : expandedYears.delete(year);
  toggle.setAttribute('aria-expanded', String(expanded));
  toggle.textContent = expanded ? '−' : '+';
  layoutTimeline();
});
```

- [ ] **Step 3: 添加脑图连线和动态过渡**

```css
.timeline-positioned { transition: top 280ms cubic-bezier(.22,.61,.36,1); }
.event-plaque.secondary.is-year-expanded { transition: top 280ms cubic-bezier(.22,.61,.36,1), left 280ms cubic-bezier(.22,.61,.36,1), opacity 160ms ease 120ms; }
.year-toggle { position: absolute; right: -1rem; top: -.75rem; border-radius: 50%; }
@media (prefers-reduced-motion: reduce) { .timeline-positioned, .event-plaque.secondary.is-year-expanded { transition: none; } }
```

- [ ] **Step 4: 运行两条新测试确认通过**

Run: `npm.cmd run test:e2e -- --grep "expands the 755 mind map|moves the following year"`

Expected: PASS，且 755 年展开后 B 位于 A 右侧、756 年刻度与卡片同步下移。

### Task 3: 执行完整回归与提交

**Files:**
- Modify: `src/pages/index.astro`
- Modify: `src/styles/global.css`
- Modify: `tests/e2e/spacetime-column.spec.ts`

- [ ] **Step 1: 执行单元测试**

Run: `npm.cmd run test:unit`

Expected: PASS。

- [ ] **Step 2: 执行静态构建**

Run: `npm.cmd run build`

Expected: PASS，生成 `dist/`。

- [ ] **Step 3: 执行桌面与手机端到端回归**

Run: `npm.cmd run test:e2e`

Expected: PASS，覆盖展开、收起、详情层、类型筛选和朝代索引。

- [ ] **Step 4: 提交交付文件**

Run: `git add -- src/pages/index.astro src/styles/global.css tests/e2e/spacetime-column.spec.ts`

Run: `git commit -m "feat: 动态重排同年事件脑图"`
