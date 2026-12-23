import { expect, test } from '@playwright/test';

const KEJU = `/z/${encodeURIComponent('科举')}/`;

test.describe('制度图解', () => {
  test('从目录进专题，逐期翻看，对照表能跳回那一期', async ({ page }) => {
    await page.goto('/z/');
    await page.getByRole('link', { name: /^科举/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: '科举' })).toBeVisible();
    const phase = page.locator('.sy-phase:visible');
    await expect(phase).toHaveCount(1);
    await expect(page.getByRole('button', { name: '上一个时期' })).toBeDisabled();
    await page.getByRole('button', { name: '下一个时期' }).click();
    await expect(phase.getByRole('heading', { level: 2 })).toHaveText('军功与客卿');
    await expect(page).toHaveURL(/#2$/);
    await page.getByRole('row', { name: /从生员到进士/ }).getByRole('link').click();
    await expect(phase.getByRole('heading', { level: 2 })).toHaveText('从生员到进士');
    await expect(phase.getByText('乡试', { exact: true })).toBeVisible();
  });

  test('窄屏不横向溢出，带期数的网址直接打开那一期', async ({ page }) => {
    await page.goto(`${KEJU}#5`);
    await expect(page.locator('.sy-phase:visible').getByRole('heading', { level: 2 })).toHaveText('科举初立');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('史事页和首页检索都能走到制度图解', async ({ page }) => {
    await page.goto(`/?q=${encodeURIComponent('庶吉士')}`);
    await expect(page.locator('.search-pages').getByRole('link', { name: /科举/ }).first()).toHaveAttribute('href', /\/z\/.+#\d+$/);
  });
});
