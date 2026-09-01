# Zoom Transaction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the same historical year at the viewport centre when the time-space column changes zoom level.

**Architecture:** Treat each zoom as a short transaction. Capture the nearest yearly tick and its viewport offset, freeze virtual tick-window replacement while the column-height transition is active, then restore the scroll position and render the window centred on the captured year after the transition ends.

**Tech Stack:** Astro, TypeScript in `src/pages/index.astro`, CSS transitions, Playwright.

**Spec:** User-approved 2026-08-31 zoom transaction discussion.

## Global Constraints

- Retain the current vertical time-space column and 280ms scale transition.
- Preserve the user's current viewport centre; do not jump to the document top or another year.
- Keep virtual annual tick rendering bounded.
- Verify on desktop and mobile with Playwright.

---

### Task 1: Atomic zoom transaction

**Files:**

- Modify: `src/pages/index.astro`
- Test: `tests/e2e/spacetime-column.spec.ts`

**Interfaces:**

- Consumes: `captureViewportAnchor`, `restoreViewportAnchor`, `renderAnnualTicks`, and `layoutTimeline`.
- Produces: `runZoomTransaction(anchor)` which restores the captured tick after the 280ms layout transition.

- [ ] **Step 1: Write the failing test**

```ts
test('keeps the current year in view when zooming the timeline', async ({ page }) => {
  // scroll the 350-year tick to the viewport centre, zoom once,
  // then require the same tick to remain within 80px of centre.
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd run test:e2e -- --grep "keeps the current year in view" --workers=1`

Expected: the annual virtual tick is replaced during the height transition or the viewport moves away from year 350.

- [ ] **Step 3: Write minimal implementation**

```ts
const finishZoomTransaction = (anchor) => {
  if (!anchor) return;
  renderAnnualTicks(anchor.year);
  restoreViewportAnchor(anchor);
};
```

Call the function after the `.column-scene` height transition; use a timeout fallback for reduced-motion and missing transition events. Prevent the scroll handler from replacing the anchored virtual tick window while the transaction is active.

- [ ] **Step 4: Run focused tests**

Run: `npm.cmd run test:e2e -- --grep "keeps the current year in view|keeps dynasty labels outside" --workers=1`

Expected: desktop and mobile passes for both centred zoom and non-projected dynasty labels.

- [ ] **Step 5: Run full verification**

Run: `npm.cmd run verify`

Expected: unit tests, production build, and all browser tests pass.
