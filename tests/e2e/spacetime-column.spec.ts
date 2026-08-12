import { expect, test } from '@playwright/test';

test('renders an accessible spacetime column with a chronology spine', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: '山河岁时' })).toBeVisible();
  await expect(page.locator('[data-column]')).toBeVisible();
  await expect(page.locator('[data-chronology-spine]')).toBeVisible();
  await expect(page.locator('[data-year-tick="755"]')).toHaveAttribute('style', /--tick-top:/);
  await expect(page.locator('[data-event-id="755-1"]')).toHaveAttribute('data-position');
});

test('opens an event reading layer from a column plaque', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /安史之乱爆发/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('heading', { name: '安史之乱爆发' })).toBeVisible();
});

test('expands the 755 mind map from the card-side plus control', async ({ page }) => {
  await page.goto('/');
  const toggle = page.locator('[data-year-toggle="755"]');
  const primary = page.locator('[data-event-id="755-1"]');
  const sibling = page.locator('[data-event-id="755-2"]');
  await expect(sibling).toBeHidden();

  await expect(toggle).toHaveText('+');
  await toggle.click();
  await expect(toggle).toHaveText('−');
  await expect(sibling).toBeVisible();
  await expect(sibling).toContainText('颜真卿');
  await expect(sibling).toHaveClass(/is-year-expanded/);
  const [primaryBox, siblingBox] = await Promise.all([
    primary.boundingBox(),
    sibling.boundingBox(),
  ]);
  expect(siblingBox?.x).toBeGreaterThan(primaryBox?.x ?? 0);
});

test('expands 755 into curved XMind branches without moving earlier years', async ({ page }) => {
  await page.goto('/');
  const primary = page.locator('[data-event-id="755-1"]');
  const sibling = page.locator('[data-event-id="755-2"]');
  const earlierTick = page.locator('[data-year-tick="589"]');
  const laterTick = page.locator('[data-year-tick="756"]');
  const top = (locator: typeof laterTick) => locator.evaluate((node) => node.getBoundingClientRect().top + window.scrollY);
  const [earlierBefore, laterBefore] = await Promise.all([top(earlierTick), top(laterTick)]);

  await page.locator('[data-year-toggle="755"]').click();
  await page.waitForTimeout(320);

  await expect(page.locator('[data-mindmap-layer]')).toBeVisible();
  await expect(page.locator('[data-mindmap-branch="755-2"]')).toHaveAttribute('d', /^M /);
  const [primaryBox, siblingBox, earlierAfter, laterAfter] = await Promise.all([
    primary.boundingBox(), sibling.boundingBox(), top(earlierTick), top(laterTick),
  ]);
  expect(siblingBox?.x).toBeGreaterThan(primaryBox?.x ?? 0);
  expect(siblingBox?.y).not.toBe(primaryBox?.y);
  expect(earlierAfter).toBeCloseTo(earlierBefore, 1);
  expect(laterAfter).toBeGreaterThan(laterBefore);

  await page.locator('[data-year-toggle="755"]').click();
  await page.waitForTimeout(320);
  await expect(sibling).toBeHidden();
  await expect.poll(() => top(laterTick)).toBeCloseTo(laterBefore, 1);
});

test('renders all four 755 events as three XMind branches', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-event-id="755-1"]')).toContainText('同年 4 件');

  await page.locator('[data-year-toggle="755"]').click();

  await expect(page.locator('[data-event-id="755-3"]')).toContainText('封常清');
  await expect(page.locator('[data-event-id="755-4"]')).toContainText('高仙芝');
  await expect(page.locator('[data-mindmap-branch^="755-"]')).toHaveCount(3);
});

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
  const root755AfterFirst = await top(root755);

  await page.locator('[data-year-toggle="756"]').click();
  await page.waitForTimeout(320);
  await expect(page.locator('[data-event-id="756-2"]')).toContainText('马嵬驿');
  await expect(page.locator('[data-event-id="756-3"]')).toContainText('灵武');
  await expect(page.locator('[data-mindmap-branch^="755-"]')).toHaveCount(3);
  await expect(page.locator('[data-mindmap-branch^="756-"]')).toHaveCount(2);
  expect(await top(laterTick)).toBeGreaterThan(after755);
  expect(Math.abs((await top(root755)) - root755AfterFirst)).toBeLessThan(8);

  await page.locator('[data-year-toggle="755"]').click();
  await page.waitForTimeout(320);
  await expect(page.locator('[data-event-id="755-2"]')).toBeHidden();
  await expect(page.locator('[data-event-id="756-2"]')).toBeVisible();
  expect(await top(laterTick)).toBeGreaterThan(before);
});

test('moves the following year together with its tick when a group expands', async ({ page }) => {
  await page.goto('/');
  const tick756 = page.locator('[data-year-tick="756"]');
  const card756 = page.locator('[data-event-id="756-1"]');
  const pageTop = (locator: typeof tick756) => locator.evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
  const before = await Promise.all([pageTop(tick756), pageTop(card756)]);

  await page.locator('[data-year-toggle="755"]').click();
  await page.waitForTimeout(350);
  const after = await Promise.all([pageTop(tick756), pageTop(card756)]);
  expect(after[0]).toBeGreaterThan(before[0]);
  expect(after[1]).toBeGreaterThan(before[1]);
});

test('makes a same-year group and all event categories discoverable', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '前往并展开' })).toBeVisible();
  await expect(page.getByText('同年 4 件事件 · 军事、政治、社会', { exact: true })).toBeVisible();
  await expect(page.locator('[data-event-id="755-1"]')).toContainText('军事、政治、社会');

  await page.getByRole('button', { name: '前往并展开' }).click();
  await expect(page.locator('[data-event-id="755-2"]')).toBeVisible();
});

test('filters plaques with multi-category OR semantics', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '类型筛选' }).click({ force: true });
  await page.getByRole('checkbox', { name: '军事' }).check();
  await expect(page.getByRole('button', { name: /安史之乱爆发/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /玄宗离开长安/ })).toBeVisible();
});

test('only searches after explicit submission', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '搜索历史' }).click();
  await page.getByLabel('搜索历史事件、人物或朝代').fill('安禄山');
  await expect(page.getByRole('button', { name: '安史之乱爆发' })).toHaveCount(1);
  await page.getByRole('button', { name: '开始搜索' }).click();
  await expect(page.getByRole('button', { name: '安史之乱爆发' })).toHaveCount(2);
});

test('exposes every confirmed dynasty in the navigation index', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '朝代' }).click({ force: true });
  await expect(page.getByRole('navigation', { name: '朝代索引' })).toBeVisible();
  await expect(page.getByRole('button', { name: '远古' })).toBeVisible();
  await expect(page.getByRole('button', { name: '中华人民共和国', exact: true })).toBeVisible();
});
