# 山河岁时时空柱 UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the conventional vertical timeline presentation with an accessible, responsive CSS 2.5D Chinese-history spacetime column whose events are positioned by exact historical time.

**Architecture:** Astro renders validated event data as semantic buttons and sections. Pure TypeScript derives normalized date coordinates, visible scale ticks, same-year branches, and UI state. CSS owns the stone/bronze column illusion and never becomes the source of ordering or interaction logic; the reduced-motion layout uses the same DOM in a frontal layered presentation.

**Tech Stack:** Astro static site generation, TypeScript, Astro Content Collections, Vitest, Playwright, CSS transforms, Cloudflare Pages.

## Global Constraints

- This plan depends on Tasks 1–4 of `2026-08-10-shanhe-suishi-implementation.md`: the Astro project, event schema, catalog, and query functions must exist first.
- Deploy only static assets; add no SSR, Pages Functions, database, CMS, WebGL, or canvas dependency.
- Keep the time direction vertical on desktop and mobile. A dynasty band never substitutes for an exact year coordinate.
- Render all controls and event markers in the DOM with Simplified Chinese accessible names; do not make canvas-only or CSS-only interactive targets.
- Use `npm.cmd` for Windows commands. Honor `prefers-reduced-motion`; do not use `touch-action: none` on page-level content.
- Keep textual event details only: background, narrative, impact; no images, maps, sources, or person detail pages.

---

## File Structure

| Path | Responsibility |
|---|---|
| `src/lib/timeline/coordinates.ts` | Converts historical dates into deterministic normalized vertical coordinates and tick sets. |
| `src/lib/timeline/view-state.ts` | Holds scale, selected categories, active year/event, search layer, and rotation state. |
| `src/components/SpacetimeColumn.astro` | Semantic column, chronology spine, dynasty texture bands, year rings, and event branches. |
| `src/components/ColumnControls.astro` | Scale controls, rotation controls, and reduced-motion-safe labels. |
| `src/components/DynastyIndex.astro` | Full dynasty index for desktop and the mobile entry point. |
| `src/components/SearchOverlay.astro` | Submitted search form and result overlay that returns the user to a column coordinate. |
| `src/components/CategoryRing.astro` | OR-based multi-select category controls. |
| `src/components/EventReadingLayer.astro` | Desktop right reading layer and mobile full-screen reading layer. |
| `src/lib/timeline/client.ts` | DOM state transitions and restoration after reading/search. |
| `src/styles/global.css` | Column, scale, desktop/mobile, focus, touch, and reduced-motion styles. |
| `tests/unit/coordinates.test.ts` | Time-coordinate and tick-density behavior. |
| `tests/unit/view-state.test.ts` | State restoration and OR filter behavior. |
| `tests/e2e/spacetime-column.spec.ts` | Desktop and mobile accessibility/workflow tests. |

## Task 1: Establish deterministic chronology coordinates

**Files:**
- Create: `src/lib/timeline/coordinates.ts`
- Create: `tests/unit/coordinates.test.ts`

**Interfaces:**
- Produces `type ColumnScale = 'overview' | 'dynasty' | 'year'`, `normalizeDate(date, range)`, and `getTicks(range, scale)`.
- `normalizeDate()` returns a number in `[0, 1]`; `getTicks()` returns ordered `{ value, label, major }` records.

- [ ] **Step 1: Write failing unit tests**

```ts
import { expect, test } from 'vitest';
import { getTicks, normalizeDate } from '../../src/lib/timeline/coordinates';

test('keeps earlier historical dates higher on the column', () => {
  const range = { start: -1000, end: 1000 };
  expect(normalizeDate({ era: 'bce', year: 221, precision: 'year', approximate: false }, range))
    .toBeGreaterThan(normalizeDate({ era: 'ce', year: 755, precision: 'year', approximate: false }, range));
});

test('uses one-year ticks at year scale', () => {
  expect(getTicks({ start: 755, end: 763 }, 'year').map((tick) => tick.label))
    .toEqual(['755', '756', '757', '758', '759', '760', '761', '762', '763']);
});
```

- [ ] **Step 2: Verify the tests fail because the module does not exist**

Run: `npm.cmd run test:unit -- tests/unit/coordinates.test.ts`  
Expected: FAIL with a module-not-found error for `coordinates`.

- [ ] **Step 3: Implement the smallest pure coordinate module**

```ts
export type ColumnScale = 'overview' | 'dynasty' | 'year';
export type NumericRange = { start: number; end: number };

export function normalizeDate(date: HistoricDate, range: NumericRange): number {
  const value = toSortKey(date).year;
  return 1 - (value - range.start) / (range.end - range.start);
}
```

Use `toSortKey()` from `date.ts`, clamp only values rendered outside the current range, and generate overview/ dynasty/year tick steps of century-or-greater, decade, and one year respectively.

- [ ] **Step 4: Verify green and build**

Run: `npm.cmd run test:unit -- tests/unit/coordinates.test.ts`  
Expected: PASS.

Run: `npm.cmd run build`  
Expected: exit code 0.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/timeline/coordinates.ts tests/unit/coordinates.test.ts
git commit -m "feat: 添加时空柱纪年坐标"
```

## Task 2: Render the semantic spacetime column

**Files:**
- Create: `src/components/SpacetimeColumn.astro`
- Create: `src/components/ColumnControls.astro`
- Modify: `src/pages/index.astro`
- Modify: `src/styles/global.css`
- Create: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**
- `SpacetimeColumn` receives `events`, `dynasties`, `range`, and `scale`.
- It emits `data-column`, `data-chronology-spine`, `data-year-ring`, `data-event-id`, and `data-year-key` DOM hooks.

- [ ] **Step 1: Write failing desktop semantics test**

```ts
test('renders an accessible spacetime column with exact time markers', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-column]')).toBeVisible();
  await expect(page.locator('[data-chronology-spine]')).toBeVisible();
  await expect(page.getByRole('button', { name: /安史之乱爆发/ })).toBeVisible();
  await expect(page.locator('[data-event-id="an-lushan-rebellion-755"]')).toHaveAttribute('data-year', '755');
});
```

- [ ] **Step 2: Verify red**

Run: `npm.cmd run test:e2e -- tests/e2e/spacetime-column.spec.ts`  
Expected: FAIL because the column hooks and semantic event button do not exist.

- [ ] **Step 3: Implement the Astro components**

Render dynasty texture bands as presentational children with `aria-hidden="true"`. Render the chronology spine as an ordered list of visible tick labels. Render each event as a real `<button type="button">` with `data-year` and CSS custom property `--event-position` derived from `normalizeDate()`. Render the current year as a named button with `aria-expanded` and year children A/B/C only when expanded. `ColumnControls` must provide Chinese buttons named “全景”、“朝代刻度”、“年份刻度”、“向左绕柱观察”、“向右绕柱观察”.

- [ ] **Step 4: Implement reduced-motion and touch CSS**

Use `@media (prefers-reduced-motion: reduce)` to remove transforms/transitions and show a frontal vertical layout. Give only the rotate handle `touch-action: pan-y pinch-zoom`; do not set `touch-action: none` on the page or column.

- [ ] **Step 5: Verify green at desktop and mobile**

Run: `npm.cmd run test:e2e -- tests/e2e/spacetime-column.spec.ts`  
Expected: PASS for configured desktop and mobile projects.

- [ ] **Step 6: Commit**

```powershell
git add src/components/SpacetimeColumn.astro src/components/ColumnControls.astro src/pages/index.astro src/styles/global.css tests/e2e/spacetime-column.spec.ts
git commit -m "feat: 渲染历史时空柱主场景"
```

## Task 3: Add column-native search, dynasty, and category controls

**Files:**
- Create: `src/components/DynastyIndex.astro`
- Create: `src/components/SearchOverlay.astro`
- Create: `src/components/CategoryRing.astro`
- Modify: `src/lib/timeline/client.ts`
- Modify: `src/pages/index.astro`
- Modify: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**
- `openSearchOverlay()`, `selectSearchResult(eventId)`, `toggleCategory(category)`, and `jumpToDynasty(dynastyId)` operate on the shared column state.
- Selecting a search result clears category selections, moves to its year, expands its year ring, and opens its detail layer.

- [ ] **Step 1: Write failing search-to-coordinate test**

```ts
test('returns a submitted search result to its precise column year', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '搜索历史' }).click();
  await page.getByLabel('搜索历史事件、人物或朝代').fill('安史之乱');
  await page.getByRole('button', { name: '搜索' }).click();
  await page.getByRole('button', { name: '安史之乱爆发' }).click();
  await expect(page.locator('[data-year-ring="755"]')).toHaveAttribute('aria-expanded', 'true');
});
```

- [ ] **Step 2: Verify red**

Run: `npm.cmd run test:e2e -- tests/e2e/spacetime-column.spec.ts`  
Expected: FAIL because the overlay and result-to-column transition do not exist.

- [ ] **Step 3: Implement controls using existing pure query functions**

`DynastyIndex` lists every catalog item and uses buttons, never filter links. `SearchOverlay` executes only on form submit and labels each result event/person/dynasty. `CategoryRing` is a checkbox group styled as a ring; selected categories use OR matching. The client must update `aria-pressed`, preserve the current year ring, and render the exact empty-filter text “当前条件下暂无事件” with a “清除筛选” button.

- [ ] **Step 4: Verify green**

Run: `npm.cmd run test:e2e -- tests/e2e/spacetime-column.spec.ts`  
Expected: PASS for submitted search, full dynasty navigation, OR category behavior, and empty-filter recovery.

- [ ] **Step 5: Commit**

```powershell
git add src/components/DynastyIndex.astro src/components/SearchOverlay.astro src/components/CategoryRing.astro src/lib/timeline/client.ts src/pages/index.astro tests/e2e/spacetime-column.spec.ts
git commit -m "feat: 添加时空柱探索工具"
```

## Task 4: Implement reading layers and state restoration

**Files:**
- Create: `src/components/EventReadingLayer.astro`
- Modify: `src/lib/timeline/view-state.ts`
- Modify: `src/lib/timeline/client.ts`
- Modify: `src/styles/global.css`
- Modify: `tests/unit/view-state.test.ts`
- Modify: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**
- `openEvent(eventId)` stores the current scale, year, expanded state, and rotation.
- `closeEvent()` restores that state exactly; the layer contains heading/sections “背景”、“事件经过”、“历史影响”.

- [ ] **Step 1: Write failing restoration tests**

```ts
test('restores the previous column state after closing an event', () => {
  const state = createViewState({ scale: 'year', activeYear: '755', rotation: 18, expandedYears: new Set(['755']) });
  const opened = openEvent(state, 'an-lushan-rebellion-755');
  expect(closeEvent(opened)).toMatchObject({ scale: 'year', activeYear: '755', rotation: 18 });
  expect(closeEvent(opened).expandedYears.has('755')).toBe(true);
});
```

- [ ] **Step 2: Verify red**

Run: `npm.cmd run test:unit -- tests/unit/view-state.test.ts`  
Expected: FAIL because the view-state API and snapshot restoration do not exist.

- [ ] **Step 3: Implement state snapshots and reading markup**

Use a snapshot stored on state when opening an event, not browser-history mutation. Desktop CSS displays an `aside` reading layer at the right edge while retaining the column. At the mobile breakpoint the same semantic layer fills the viewport. Include a close button with focus restoration to the original event button.

- [ ] **Step 4: Add and run browser detail test**

```ts
test('opens a text-only detail layer and returns focus to the event', async ({ page }) => {
  await page.goto('/');
  const event = page.getByRole('button', { name: /安史之乱爆发/ });
  await event.click();
  await expect(page.getByRole('heading', { name: '安史之乱爆发' })).toBeVisible();
  await page.getByRole('button', { name: '关闭事件详情' }).click();
  await expect(event).toBeFocused();
});
```

Run: `npm.cmd run test:unit -- tests/unit/view-state.test.ts`  
Expected: PASS.

Run: `npm.cmd run test:e2e -- tests/e2e/spacetime-column.spec.ts`  
Expected: PASS.

- [ ] **Step 5: Run full verification and commit**

Run: `npm.cmd run verify`  
Expected: exit code 0 with unit tests, production build, and browser tests passing.

```powershell
git add src/components/EventReadingLayer.astro src/lib/timeline/view-state.ts src/lib/timeline/client.ts src/styles/global.css tests/unit/view-state.test.ts tests/e2e/spacetime-column.spec.ts
git commit -m "feat: 添加时空柱事件阅读层"
```

## Plan Self-Review

### Spec coverage

- Column material, dynasty texture bands, chronology spine, year ring, exact event height, and same-year branches: Tasks 1–2.
- Hybrid navigation, scales, full dynasty access, submitted search, and OR filters: Tasks 2–3.
- Desktop/mobile reading layers, restoration, keyboard semantics, reduced motion, and touch constraints: Tasks 2 and 4.
- Static-only deployment and text-only event scope: Global Constraints and all tasks.

### Placeholder scan

Every task names the production/test files, interfaces, a failing test, a focused command, passing evidence, and a commit boundary. No implementation placeholders remain.

### Type consistency

`normalizeDate()` is the sole source of CSS event coordinates. `view-state.ts` owns UI snapshots; `client.ts` invokes it and never duplicates date calculations. Astro components consume serialized data and expose stable `data-*` hooks for Playwright.
