# 山河岁时首版 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy a static, configurable Chinese-history timeline that supports vertical exploration, dynasty navigation, submitted search, multi-category filtering, and same-year mind-map expansion.

**Architecture:** Astro generates a static site from validated Markdown event files. A small TypeScript client module indexes the built event data and owns UI state for filters, submitted search, detail cards, and expanded year clusters. Cloudflare Pages serves the generated static `dist/` directory from GitHub `main`; no SSR, Pages Functions, database, account, or CMS is used.

**Tech Stack:** Astro static site generation, TypeScript, Zod via Astro Content Collections, Vitest, Playwright, Cloudflare Pages, GitHub.

## Global Constraints

- Deploy only static assets to Cloudflare Pages; do not add SSR, Pages Functions, D1, KV, R2, a database, or an online CMS.
- Use one Markdown file per event and schema-validate its date, relationships, categories, publication state, and three required body sections.
- Support historical display precision: era/century/year/month/day plus an approximate marker; use the earliest determinable time for sorting.
- Keep the timeline vertical on both desktop and mobile.
- Keep visible UI text in Simplified Chinese.
- Keep event cards text-only; do not display pictures or sources and do not create person profile pages.
- Search executes only after Enter or an explicit button click; category multi-select uses OR semantics.
- Do not promise stable mainland-China performance before manual multi-region and multi-carrier verification.
- On this Windows workspace, use `npm.cmd` in terminal commands.

---

## File Structure

| Path | Responsibility |
|---|---|
| `src/content.config.ts` | Registers and validates the event collection. |
| `src/content/events/*.md` | One publishable historical event per Markdown file. |
| `src/lib/timeline/types.ts` | Shared domain types and category constants. |
| `src/lib/timeline/date.ts` | Date normalization, comparison, and Chinese display formatting. |
| `src/lib/timeline/schema.ts` | Reusable Zod event frontmatter schema. |
| `src/lib/timeline/catalog.ts` | Complete dynasty/period catalog and navigation ordering. |
| `src/lib/timeline/validate.ts` | Content coverage and cross-reference validation. |
| `src/lib/timeline/query.ts` | Search, category filtering, same-year grouping, and branch ordering. |
| `src/lib/timeline/client.ts` | Browser UI state and DOM event wiring. |
| `src/layouts/BaseLayout.astro` | Shared page shell, metadata, and global assets. |
| `src/components/*.astro` | Header, dynasty navigation, filters, vertical timeline, year cluster, search results, and event detail markup. |
| `src/pages/index.astro` | Builds the home page from published collection entries. |
| `src/styles/global.css` | Responsive vertical-timeline, accessibility, and mind-map styles. |
| `tests/unit/*.test.ts` | Domain, validation, query, and ordering tests. |
| `tests/e2e/timeline.spec.ts` | Browser-level desktop and mobile workflow tests. |
| `playwright.config.ts`, `vitest.config.ts` | Test runners. |
| `README.md` | Local development, configuration, test, and Pages deployment instructions. |

## Task 1: Create the static Astro project and test harness

**Files:**
- Create: `package.json`
- Create: `astro.config.mjs`
- Create: `tsconfig.json`
- Create: `src/pages/index.astro`
- Create: `src/layouts/BaseLayout.astro`
- Create: `src/styles/global.css`
- Create: `vitest.config.ts`
- Create: `playwright.config.ts`
- Create: `tests/e2e/timeline.spec.ts`
- Modify: `README.md`

**Interfaces:**
- Produces an Astro static build at `dist/` through `npm.cmd run build`.
- Produces `npm.cmd run test:unit` and `npm.cmd run test:e2e` scripts for later tasks.

- [ ] **Step 1: Scaffold Astro with strict TypeScript and install the test tooling**

Run:

```powershell
npm.cmd create astro@latest . -- --template minimal --typescript strict --install --git false
npm.cmd install -D vitest @playwright/test
npx.cmd playwright install chromium
```

- [ ] **Step 2: Add failing smoke tests for the home page**

Create `tests/e2e/timeline.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('renders the 山河岁时 heading', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '山河岁时' })).toBeVisible();
});
```

- [ ] **Step 3: Run the smoke test to verify it fails before the page contract exists**

Run: `npm.cmd run test:e2e`

Expected: FAIL because the initial project has no `山河岁时` heading or test-server configuration.

- [ ] **Step 4: Implement the minimal static shell and test scripts**

Add the `dev`, `build`, `preview`, `test:unit`, and `test:e2e` scripts. Configure Playwright to start `npm.cmd run dev -- --host 127.0.0.1` and use the matching local URL. Render this minimum semantic page contract:

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
---
<BaseLayout title="山河岁时">
  <main>
    <h1>山河岁时</h1>
  </main>
</BaseLayout>
```

- [ ] **Step 5: Run the smoke test and production build**

Run: `npm.cmd run test:e2e`

Expected: PASS with one visible heading test.

Run: `npm.cmd run build`

Expected: exit code 0 and a `dist/` directory.

- [ ] **Step 6: Commit the scaffold**

```powershell
git add package.json package-lock.json astro.config.mjs tsconfig.json vitest.config.ts playwright.config.ts src tests README.md
git commit -m "feat: 初始化历史时间轴静态站点"
```

## Task 2: Define validated event dates, relationships, and content schema

**Files:**
- Create: `src/lib/timeline/types.ts`
- Create: `src/lib/timeline/date.ts`
- Create: `src/lib/timeline/schema.ts`
- Create: `tests/unit/date.test.ts`
- Create: `tests/unit/schema.test.ts`

**Interfaces:**
- Produces `HistoricDate`, `DatePrecision`, `EventCategory`, `TimelineEventFrontmatter`, `toSortKey()`, `compareHistoricDate()`, `formatHistoricDate()`, and `eventFrontmatterSchema`.
- Consumed by the Astro content collection, content validation, and browser query layer.

- [ ] **Step 1: Write failing date and schema tests**

Create `tests/unit/date.test.ts`:

```ts
import { expect, test } from 'vitest';
import { compareHistoricDate, formatHistoricDate } from '../../src/lib/timeline/date';

test('orders BCE before CE and formats approximate centuries', () => {
  expect(compareHistoricDate(
    { era: 'bce', year: 221, precision: 'year', approximate: false },
    { era: 'ce', year: 1, precision: 'year', approximate: false },
  )).toBeLessThan(0);
  expect(formatHistoricDate({ era: 'bce', year: 2100, precision: 'century', approximate: true }))
    .toBe('约公元前21世纪');
});
```

Create `tests/unit/schema.test.ts` with a fixture missing `impact` and assert `eventFrontmatterSchema.safeParse()` returns `success: false`.

- [ ] **Step 2: Run the focused unit tests to verify they fail**

Run: `npm.cmd run test:unit -- tests/unit/date.test.ts tests/unit/schema.test.ts`

Expected: FAIL because the timeline modules do not exist.

- [ ] **Step 3: Implement the shared types and schema**

Use these exact category values:

```ts
export const eventCategories = ['politics', 'military', 'economy', 'culture', 'technology', 'society', 'diplomacy'] as const;
export type DatePrecision = 'era' | 'century' | 'year' | 'month' | 'day';
export type HistoricDate = {
  era: 'bce' | 'ce';
  year: number;
  month?: number;
  day?: number;
  precision: DatePrecision;
  approximate: boolean;
};
```

`toSortKey()` must map BCE years to negative chronological values, use `month ?? 1` and `day ?? 1`, and leave no year zero in input. The schema must require `id`, `date`, non-empty `dynastyIds`, non-empty `categories`, a `people` array that may be empty, integer `displayOrder`, boolean `published`, `title`, `background`, `narrative`, and `impact`.

- [ ] **Step 4: Run the focused unit tests to verify they pass**

Run: `npm.cmd run test:unit -- tests/unit/date.test.ts tests/unit/schema.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit the content contract**

```powershell
git add src/lib/timeline/types.ts src/lib/timeline/date.ts src/lib/timeline/schema.ts tests/unit/date.test.ts tests/unit/schema.test.ts
git commit -m "feat: 定义历史事件内容模型"
```

## Task 3: Register Markdown content and enforce the initial coverage baseline

**Files:**
- Create: `src/content.config.ts`
- Create: `src/lib/timeline/catalog.ts`
- Create: `src/lib/timeline/validate.ts`
- Create: `src/content/events/`
- Create: `tests/unit/validate.test.ts`

**Interfaces:**
- Produces `dynastyCatalog`, `validatePublishedCoverage(events)`, and the Astro `events` collection.
- Consumes `eventFrontmatterSchema` and produces only validated, published event entries for `src/pages/index.astro`.

- [ ] **Step 1: Write failing catalog coverage tests**

Create `tests/unit/validate.test.ts`:

```ts
import { expect, test } from 'vitest';
import { validatePublishedCoverage } from '../../src/lib/timeline/validate';

test('rejects a published catalog with no Qing event', () => {
  expect(() => validatePublishedCoverage([])).toThrow('qing');
});
```

- [ ] **Step 2: Run the coverage test to verify it fails**

Run: `npm.cmd run test:unit -- tests/unit/validate.test.ts`

Expected: FAIL because the catalog and validator do not exist.

- [ ] **Step 3: Implement the complete navigation catalog and Astro collection**

Define ordered IDs for `prehistory`, `xia`, `shang`, `zhou`, `qin`, `han`, `three-kingdoms`, `jin`, `northern-and-southern`, `sui`, `tang`, `five-dynasties-and-ten-kingdoms`, `song`, `liao`, `western-xia`, `jin-dynasty`, `yuan`, `ming`, `qing`, `republic-of-china`, and `peoples-republic-of-china`. Split individual sub-dynasties into catalog children where their period must be directly navigable, and keep the parent navigation item explicit.

Configure Astro with a glob loader for `src/content/events/**/*.md` and reuse `eventFrontmatterSchema`. `validatePublishedCoverage()` must reject any catalog ID with no published event relationship.

- [ ] **Step 4: Add one complete, fact-checked published Markdown event for every required catalog ID**

Each file must use frontmatter matching this shape and the three required text sections in frontmatter:

```md
---
id: qin-unification-221-bce
date: { era: bce, year: 221, precision: year, approximate: false }
dynastyIds: [qin]
categories: [politics, military]
people: [秦始皇, 嬴政]
displayOrder: 1
published: true
title: 秦统一六国
background: 战国后期各国长期竞争。
narrative: 秦先后灭六国，完成统一。
impact: 建立统一的中央集权王朝格局。
---
```

Use only historically reviewed text. The public card must not show citations, but the author must verify each fact against reliable historical references before setting `published: true`.

- [ ] **Step 5: Run coverage and content validation**

Run: `npm.cmd run test:unit -- tests/unit/validate.test.ts`

Expected: PASS with all required catalog IDs covered by at least one complete published event.

Run: `npm.cmd run build`

Expected: exit code 0; Astro accepts every event Markdown file.

- [ ] **Step 6: Commit the catalog and initial event corpus**

```powershell
git add src/content.config.ts src/lib/timeline/catalog.ts src/lib/timeline/validate.ts src/content/events tests/unit/validate.test.ts
git commit -m "feat: 添加可配置历史事件内容"
```

## Task 4: Implement deterministic querying, filtering, and same-year grouping

**Files:**
- Create: `src/lib/timeline/query.ts`
- Create: `tests/unit/query.test.ts`

**Interfaces:**
- Produces `searchEvents(events, query)`, `filterEventsByCategories(events, categories)`, `groupEventsByYear(events)`, and `selectPrimaryEvent(events)`.
- Consumed by `src/lib/timeline/client.ts` and the rendered vertical timeline.

- [ ] **Step 1: Write failing query tests**

Create `tests/unit/query.test.ts`:

```ts
import { expect, test } from 'vitest';
import { filterEventsByCategories, selectPrimaryEvent } from '../../src/lib/timeline/query';

test('uses OR semantics for selected categories', () => {
  expect(filterEventsByCategories(fixtures, new Set(['military', 'culture']))).toHaveLength(2);
});

test('uses the earliest event and displayOrder as same-year tie breaker', () => {
  expect(selectPrimaryEvent(sameYearFixtures).id).toBe('event-a');
});
```

- [ ] **Step 2: Run the query test to verify it fails**

Run: `npm.cmd run test:unit -- tests/unit/query.test.ts`

Expected: FAIL because the query module does not exist.

- [ ] **Step 3: Implement pure query functions**

Normalize search input with `trim().toLocaleLowerCase('zh-CN')`. Match against title, dynasty display names, person names, and person aliases. Return match metadata with `kind: 'event' | 'person' | 'dynasty'` so the UI can label results. Filtering must return all events when no category is selected and must retain an event if any selected category is present. Grouping must use the displayed year bucket while ordering branches by full normalized date then `displayOrder`.

- [ ] **Step 4: Run the query test to verify it passes**

Run: `npm.cmd run test:unit -- tests/unit/query.test.ts`

Expected: PASS, including BCE/CE ordering, category OR semantics, person search, dynasty search, and tie-breaking.

- [ ] **Step 5: Commit the timeline query layer**

```powershell
git add src/lib/timeline/query.ts tests/unit/query.test.ts
git commit -m "feat: 添加时间轴搜索与筛选逻辑"
```

## Task 5: Render the responsive vertical timeline and accessible content components

**Files:**
- Create: `src/components/Header.astro`
- Create: `src/components/DynastyNav.astro`
- Create: `src/components/CategoryFilter.astro`
- Create: `src/components/Timeline.astro`
- Create: `src/components/YearCluster.astro`
- Create: `src/components/EventDetail.astro`
- Modify: `src/pages/index.astro`
- Modify: `src/styles/global.css`
- Modify: `tests/e2e/timeline.spec.ts`

**Interfaces:**
- Consumes published event data, `dynastyCatalog`, and `groupEventsByYear()` output.
- Produces semantic controls with `data-*` hooks: `data-dynasty-id`, `data-category`, `data-year-key`, `data-event-id`, and `data-search-form`.

- [ ] **Step 1: Add failing semantic UI tests**

Extend `tests/e2e/timeline.spec.ts`:

```ts
test('shows dynasty navigation, category controls, and a vertical timeline', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: '朝代导航' })).toBeVisible();
  await expect(page.getByRole('group', { name: '事件分类筛选' })).toBeVisible();
  await expect(page.locator('[data-timeline-orientation="vertical"]')).toBeVisible();
});
```

- [ ] **Step 2: Run the UI test to verify it fails**

Run: `npm.cmd run test:e2e -- tests/e2e/timeline.spec.ts`

Expected: FAIL because the components and data hooks do not exist.

- [ ] **Step 3: Implement server-rendered page composition**

Render a semantic header with an explicit submit button, a sticky all-dynasty navigation, a seven-checkbox filter group, and a vertical `<ol>` timeline. Render one primary event per year in the collapsed server HTML. `YearCluster.astro` must render a neutral year root node and A/B/C sibling branch buttons when expanded by the client; letters encode display order only. `EventDetail.astro` must render the three confirmed sections and no image or citation UI.

- [ ] **Step 4: Implement responsive styles without changing orientation**

Keep the main time rail vertical at every breakpoint. At narrow widths, allow the dynasty navigation to scroll horizontally while remaining reachable, stack controls, and make brain-map child branches fit beneath the year root. Use visible focus styles, button labels, and `aria-expanded` on year-root controls.

- [ ] **Step 5: Run UI tests at desktop and mobile viewport sizes**

Run: `npm.cmd run test:e2e -- tests/e2e/timeline.spec.ts`

Expected: PASS at the Playwright desktop project and a mobile viewport project configured in `playwright.config.ts`.

- [ ] **Step 6: Commit the static visual timeline**

```powershell
git add src/components src/pages/index.astro src/styles/global.css tests/e2e/timeline.spec.ts playwright.config.ts
git commit -m "feat: 渲染纵向历史时间轴"
```

## Task 6: Add client-side search, category state, and mind-map interaction

**Files:**
- Create: `src/lib/timeline/client.ts`
- Modify: `src/pages/index.astro`
- Modify: `src/components/Header.astro`
- Modify: `src/components/CategoryFilter.astro`
- Modify: `src/components/YearCluster.astro`
- Modify: `src/components/EventDetail.astro`
- Modify: `tests/e2e/timeline.spec.ts`

**Interfaces:**
- Consumes serialized published event data and the pure functions from `src/lib/timeline/query.ts`.
- Produces browser actions `submitSearch()`, `applyCategoryFilter()`, `openSearchResult(eventId)`, and `toggleYearCluster(yearKey)`.

- [ ] **Step 1: Add failing browser interaction tests**

Add these tests:

```ts
test('search waits for explicit submission then opens the matching event', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('搜索历史事件').fill('赤壁');
  await expect(page.getByText('赤壁之战', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '搜索' }).click();
  await page.getByRole('button', { name: '赤壁之战' }).click();
  await expect(page.getByRole('heading', { name: '历史影响' })).toBeVisible();
});
```

- [ ] **Step 2: Run the interaction tests to verify they fail**

Run: `npm.cmd run test:e2e -- tests/e2e/timeline.spec.ts`

Expected: FAIL because no browser state module or result panel exists.

- [ ] **Step 3: Implement the browser state contract**

Initialize the client with a serialized event array. On category checkbox changes, recalculate the OR-filtered set and replace each year’s visible primary event with the earliest remaining branch. On form submit, run global search regardless of active categories and render results labelled as event, person, or dynasty matches. When a result is chosen, clear category checkboxes, scroll the matching year root into view, set `aria-expanded="true"`, and open the selected detail card.

- [ ] **Step 4: Implement empty and invalid-result states**

Render the exact texts `未找到相关事件` for zero search results and `当前条件下暂无事件` with a `清除筛选` button for zero filtered events. Do not silently hide all timeline content. A browser route or hash referencing an absent event ID must show `未找到相关事件` and leave existing event content intact.

- [ ] **Step 5: Run the interaction suite to verify it passes**

Run: `npm.cmd run test:e2e -- tests/e2e/timeline.spec.ts`

Expected: PASS for explicit search, person result navigation, category OR semantics, empty states, brain-map expansion, details, and filter clearing on result selection.

- [ ] **Step 6: Commit the interactive exploration layer**

```powershell
git add src/lib/timeline/client.ts src/pages/index.astro src/components tests/e2e/timeline.spec.ts
git commit -m "feat: 完成历史自由探索交互"
```

## Task 7: Verify production behavior and document Cloudflare Pages delivery

**Files:**
- Modify: `README.md`
- Modify: `.gitignore`
- Create: `docs/operations/cloudflare-pages-verification.md`

**Interfaces:**
- Produces reproducible local commands and a manual production verification record template.
- Keeps `.superpowers/`, `node_modules/`, `dist/`, Playwright output, and local environment files out of Git.

- [ ] **Step 1: Add failing build and documentation checks**

Add a package script:

```json
"verify": "npm run test:unit && npm run build && npm run test:e2e"
```

Run: `npm.cmd run verify`

Expected: FAIL until every preceding command and script is wired correctly.

- [ ] **Step 2: Document the exact Cloudflare Pages setup**

In `README.md`, document `main` as the production branch, `npm run build` as the build command, and `dist` as the output directory. Document that Cloudflare Pages Git integration generates preview deployments for non-production branches. In `docs/operations/cloudflare-pages-verification.md`, provide a checklist for preview URL verification and manual mainland tests across at least two locations and two carriers, recording date, network, page load, dynasty navigation, submitted search, category filtering, and year-tree expansion.

- [ ] **Step 3: Add safe ignore rules**

Add these exact ignore entries:

```gitignore
node_modules/
dist/
.astro/
playwright-report/
test-results/
.superpowers/
.env*
```

- [ ] **Step 4: Run the full verification command**

Run: `npm.cmd run verify`

Expected: exit code 0 with all unit tests, production build, and browser tests passing.

- [ ] **Step 5: Create a Pages preview and complete the manual checklist**

Connect the GitHub repository to Cloudflare Pages using the documented build settings. Verify the generated preview URL before merging feature work. After `main` is deployed, complete the mainland network checklist; record actual results and failures without claiming untested carrier coverage.

- [ ] **Step 6: Commit documentation and deployment safeguards**

```powershell
git add README.md .gitignore docs/operations/cloudflare-pages-verification.md package.json
git commit -m "docs: 补充部署与验证说明"
```

## Plan Self-Review

### Spec coverage

- Static Astro + Cloudflare Pages delivery: Tasks 1 and 7.
- Markdown event configuration, schema validation, historical precision, and every-period baseline: Tasks 2 and 3.
- Vertical desktop/mobile timeline, all-dynasty navigation, text-only detail card, and same-year brain-map expansion: Task 5.
- Submitted global search, people/era results, category OR filtering, result targeting, and empty states: Tasks 4 and 6.
- Build failure containment, automated validation, preview deployment, and mainland manual verification: Tasks 3 and 7.

### Placeholder scan

The plan contains no unresolved implementation markers. Every task names its files, interfaces, commands, failure expectation, passing verification, and commit boundary.

### Type consistency

`HistoricDate`, `eventFrontmatterSchema`, `dynastyCatalog`, `validatePublishedCoverage`, `searchEvents`, `filterEventsByCategories`, `groupEventsByYear`, and `selectPrimaryEvent` are introduced before their consumers. The browser client only consumes serialized output from the validated published collection.
