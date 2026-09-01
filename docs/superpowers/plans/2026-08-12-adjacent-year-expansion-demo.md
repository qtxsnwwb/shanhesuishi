# 相邻年份多事件脑图演示 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 756 年扩展为三事件组，使 755 年和 756 年可同时展示独立的 XMind 式扇形分支与累积时间轴空间。

**Architecture:** 仅修改 Markdown 数据和真实浏览器端到端测试；既有 `expandedYears` 集合、固定基准刻度和 SVG 贝塞尔曲线算法无需修改。两次展开会通过同一个布局函数累加空间，因此测试直接观察主节点、分支和后续刻度的相对位置。

**Tech Stack:** Markdown、Astro、Playwright、Vitest。

## Global Constraints

- 756 年 displayOrder 固定为：玄宗离开长安、马嵬驿兵变、唐肃宗灵武即位。
- 新事件包含类型、人物、背景、事件经过、历史影响；至少具有“政治”或“军事”类型。
- 755 年和 756 年可同时展开；收起其中之一不得收起另一组。
- 展开 755 后 756 整体下移；再展开 756 后仅其后年份继续下移，755 年组保持原位。
- 默认只显示两个年份的 A 卡片和对应“同年 N 件”标记；搜索、详情与多类型 OR 筛选保持可用。

---

## File Structure

- Modify: `src/eras/唐.md` — 在 756 年章节追加 B/C 的完整 Markdown 事件。
- Modify: `tests/e2e/spacetime-column.spec.ts` — 验证相邻年份独立展开、累积位移、收起隔离以及关键词搜索。

### Task 1: 锁定相邻年份同时展开的真实页面行为

**Files:**
- Modify: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**
- Consumes: `[data-year-toggle="755"]`、`[data-year-toggle="756"]`、`[data-event-id]`、`[data-year-tick="907"]`。
- Produces: 对 756 年三事件、五条总分支和按组收起行为的端到端约束。

- [ ] **Step 1: 写出相邻年份多分支的失败测试**

```ts
test('keeps adjacent 755 and 756 groups expanded independently', async ({ page }) => {
  await page.goto('/');
  const root755 = page.locator('[data-event-id="755-1"]');
  const root756 = page.locator('[data-event-id="756-1"]');
  const laterTick = page.locator('[data-year-tick="907"]');
  const top = (locator: typeof laterTick) => locator.evaluate((node) => node.getBoundingClientRect().top + window.scrollY);

  await expect(root756).toContainText('同年 3 件');
  const before = await top(laterTick);
  await page.locator('[data-year-toggle="755"]').click();
  await page.waitForTimeout(320);
  const after755 = await top(laterTick);
  const root755AfterFirst = await root755.boundingBox();

  await page.locator('[data-year-toggle="756"]').click();
  await page.waitForTimeout(320);
  await expect(page.locator('[data-event-id="756-2"]')).toContainText('马嵬驿');
  await expect(page.locator('[data-event-id="756-3"]')).toContainText('灵武');
  await expect(page.locator('[data-mindmap-branch^="755-"]')).toHaveCount(3);
  await expect(page.locator('[data-mindmap-branch^="756-"]')).toHaveCount(2);
  expect(await top(laterTick)).toBeGreaterThan(after755);
  expect((await root755.boundingBox())?.y).toBeCloseTo(root755AfterFirst?.y ?? 0, 1);

  await page.locator('[data-year-toggle="755"]').click();
  await expect(page.locator('[data-event-id="755-2"]')).toBeHidden();
  await expect(page.locator('[data-event-id="756-2"]')).toBeVisible();
  expect(await top(laterTick)).toBeGreaterThan(before);
});
```

- [ ] **Step 2: 运行测试确认缺少 756 年第二、三事件**

Run: `npm.cmd run test:e2e -- --grep "adjacent 755 and 756" --reporter=line`

Expected: FAIL，756 年主卡片尚未显示“同年 3 件”。

- [ ] **Step 3: 提交测试基线**

```powershell
git add tests/e2e/spacetime-column.spec.ts
git commit -m "test: 覆盖相邻年份脑图展开"
```

### Task 2: 补充 756 年事件并验证搜索

**Files:**
- Modify: `src/eras/唐.md`
- Modify: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**
- Consumes: 既有“公元 756 年” Markdown 章节和 `parseEraDocument`。
- Produces: `756-2`“马嵬驿兵变”与 `756-3`“唐肃宗灵武即位”。

- [ ] **Step 1: 在 756 年现有 A 事件之后写入 B/C 内容**

```md
### 马嵬驿兵变

- 类型：政治、军事
- 人物：唐玄宗、杨国忠、杨贵妃、陈玄礼

#### 背景

潼关失守后，唐玄宗一行西行避乱，禁军与朝廷重臣之间的矛盾迅速激化。

#### 事件经过

行至马嵬驿时，随行禁军发动兵变，杨国忠被杀，杨贵妃随后遇害。

#### 历史影响

事件动摇了玄宗朝的权力基础，并加速了唐朝中枢的重组。

### 唐肃宗灵武即位

- 类型：政治、军事
- 人物：李亨、唐玄宗

#### 背景

马嵬驿事变后，太子李亨北上灵武，唐朝需要重新建立统筹平叛的政治与军事中心。

#### 事件经过

李亨在灵武即位，是为唐肃宗，改元至德，并尊唐玄宗为太上皇。

#### 历史影响

灵武政权为平定安史之乱重建了中央决策中心，也形成唐朝由玄宗朝转向肃宗朝的关键节点。
```

- [ ] **Step 2: 运行相邻年份测试确认通过**

Run: `npm.cmd run test:e2e -- --grep "adjacent 755 and 756" --reporter=line`

Expected: PASS，755 年出现三条、756 年出现两条曲线；收起 755 年后 756 年仍保持展开。

- [ ] **Step 3: 增加关键词搜索的行为断言**

```ts
await page.getByRole('button', { name: '搜索历史' }).click();
await page.getByLabel('搜索历史事件、人物或朝代').fill('灵武');
await page.getByRole('button', { name: '开始搜索' }).click();
await expect(page.getByRole('button', { name: '唐肃宗灵武即位' })).toBeVisible();
```

- [ ] **Step 4: 运行完整验证**

Run: `npm.cmd run verify`

Expected: PASS，单元测试、Astro 构建与桌面/手机端到端测试全部通过。

- [ ] **Step 5: 提交数据与测试**

```powershell
git add src/eras/唐.md
git add tests/e2e/spacetime-column.spec.ts
git commit -m "feat: 演示相邻年份多事件展开"
```

## Plan Self-Review

- Spec coverage: Task 1 覆盖相邻年份同时展开、累积位移和独立收起；Task 2 覆盖 756 年数据、搜索与完整回归。
- Placeholder scan: 未使用 TBD、TODO 或未定义后续工作。
- Type consistency: 新事件标识为 `756-2`、`756-3`；分支选择器沿用 `data-mindmap-branch`。

