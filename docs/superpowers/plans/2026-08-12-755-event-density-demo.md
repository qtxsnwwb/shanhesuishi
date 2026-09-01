# 755 年多事件脑图演示 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在唐代 755 年增加两条经确认的朝廷应对事件，令同年事件组以 A/B/C/D 四节点展示 XMind 扇形分支。

**Architecture:** 只修改 Markdown 数据源，不改动已交付的时间轴布局算法。Astro 在构建时经既有 `parseEraDocument` 和 `loadEraEvents` 自动解析新增事件；现有 SVG 分支逻辑会依 displayOrder 生成三条曲线。

**Tech Stack:** Markdown、Astro、Playwright、Vitest。

## Global Constraints

- 755 年事件顺序固定为：安史之乱爆发、颜真卿在平原郡起兵、唐玄宗命封常清部署防御、高仙芝率新募兵东出应战。
- C/D 均具备类型、人物、背景、事件经过和历史影响；类型包含“军事”和“政治”。
- 默认只显示 A 与“同年 4 件”；展开后 B/C/D 以独立曲线扇形分支。
- 搜索、详情层、多类型 OR 筛选与 756 年位置重排不得回归。

---

## File Structure

- Modify: `src/eras/唐.md` — 在 755 年章节补充 C/D 事件及完整详情字段。
- Modify: `tests/e2e/spacetime-column.spec.ts` — 断言默认计数、三条分支、搜索和筛选行为。

### Task 1: 先锁定四事件组的可见行为

**Files:**
- Modify: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**
- Consumes: `[data-event-id="755-1"]`、`[data-year-toggle="755"]`、搜索和筛选控件。
- Produces: 对 755 年四节点及三条 SVG 分支的端到端约束。

- [ ] **Step 1: 写出 755 年四事件组的失败测试**

```ts
test('renders all four 755 events as three XMind branches', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-event-id="755-1"]')).toContainText('同年 4 件');
  await page.locator('[data-year-toggle="755"]').click();
  await expect(page.locator('[data-event-id="755-3"]')).toContainText('封常清');
  await expect(page.locator('[data-event-id="755-4"]')).toContainText('高仙芝');
  await expect(page.locator('[data-mindmap-branch^="755-"]')).toHaveCount(3);
});
```

- [ ] **Step 2: 运行测试确认它因现有事件数为 2 而失败**

Run: `npm.cmd run test:e2e -- --grep "four 755 events" --reporter=line`

Expected: FAIL，主卡片显示“同年 2 件”，且事件 `755-3`、`755-4` 不存在。

- [ ] **Step 3: 提交测试基线**

```powershell
git add tests/e2e/spacetime-column.spec.ts
git commit -m "test: 覆盖 755 年多事件脑图"
```

### Task 2: 补充唐代 Markdown 事件并验证搜索和筛选

**Files:**
- Modify: `src/eras/唐.md`
- Test: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**
- Consumes: 既有 Markdown 章节、事件字段和 `displayOrder` 解析规则。
- Produces: `755-3`“唐玄宗命封常清部署防御”和 `755-4`“高仙芝率新募兵东出应战”。

- [ ] **Step 1: 在第二条事件后写入 C/D 的完整 Markdown 内容**

```md
### 唐玄宗命封常清部署防御

- 类型：军事、政治
- 人物：唐玄宗、封常清

#### 背景

安禄山在范阳起兵后，唐朝中央需要迅速组织东都与关东方向的防御。

#### 事件经过

朝廷命封常清承担防御调度，着手组织对叛军南下的应对。

#### 历史影响

这标志着唐廷由接报转入军事应对阶段。

### 高仙芝率新募兵东出应战

- 类型：军事、政治
- 人物：高仙芝、唐玄宗

#### 背景

京师需要补充兵力，以应对叛军造成的东部战局危机。

#### 事件经过

高仙芝率领京师新募兵与边兵东出，参与唐廷的应战部署。

#### 历史影响

中央调兵显示出安史之乱初起即已冲击唐朝的防务体系。
```

- [ ] **Step 2: 运行四事件组测试确认通过**

Run: `npm.cmd run test:e2e -- --grep "four 755 events" --reporter=line`

Expected: PASS，展开后出现 B/C/D 和三条 `data-mindmap-branch` 路径。

- [ ] **Step 3: 增加搜索与筛选断言**

```ts
await page.getByRole('button', { name: '搜索历史' }).click();
await page.getByLabel('搜索历史事件、人物或朝代').fill('高仙芝');
await page.getByRole('button', { name: '开始搜索' }).click();
await expect(page.getByRole('button', { name: '高仙芝率新募兵东出应战' })).toBeVisible();
```

筛选“军事”后，断言 C 和 D 均没有 `is-filtered-out` 类。

- [ ] **Step 4: 运行完整验证**

Run: `npm.cmd run verify`

Expected: PASS，单测、静态构建和桌面/手机端到端测试全部通过。

- [ ] **Step 5: 提交数据与测试**

```powershell
git add src/eras/唐.md
git add tests/e2e/spacetime-column.spec.ts
git commit -m "feat: 扩展 755 年同年事件分支"
```

## Plan Self-Review

- Spec coverage: Task 1 覆盖默认计数和三分支；Task 2 覆盖 C/D 内容、详情字段、搜索、筛选和完整验证。
- Placeholder scan: 未使用 TBD、TODO 或未定义的后续工作。
- Type consistency: 事件标识与现有解析规则一致，新增节点为 `755-3`、`755-4`，曲线选择器为 `data-mindmap-branch`。

