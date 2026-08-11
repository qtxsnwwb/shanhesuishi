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

test('expands sibling events for whichever year is focused', async ({ page }) => {
  await page.goto('/');
  const sibling = page.locator('[data-event-id="755-2"]');
  await expect(sibling).toBeHidden();

  await page.locator('[data-year-ring]').click({ force: true });
  await expect(sibling).toBeVisible();
  await expect(sibling).toContainText('颜真卿');
  await expect(sibling).toHaveClass(/is-year-expanded/);
  const [primaryBox, siblingBox] = await Promise.all([
    page.locator('[data-event-id="755-1"]').boundingBox(),
    sibling.boundingBox(),
  ]);
  expect(siblingBox?.x).toBeGreaterThan(primaryBox?.x ?? 0);
});

test('makes a same-year group and all event categories discoverable', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '前往并展开' })).toBeVisible();
  await expect(page.getByText('同年 2 件事件 · 军事、政治、社会', { exact: true })).toBeVisible();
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
