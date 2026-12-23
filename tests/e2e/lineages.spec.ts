import { expect, test } from '@playwright/test';

const TANG = `/s/${encodeURIComponent('唐')}/`;

test.describe('帝王世系', () => {
  test('从目录进唐朝，一位一位往下看，点卡片能换人', async ({ page }) => {
    await page.goto('/s/');
    await page.getByRole('link', { name: /^唐\s*618/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: '唐朝世系' })).toBeVisible();
    const side = page.getByRole('complementary', { name: '这一位的情况' });
    await expect(side.getByRole('heading', { level: 2 })).toHaveText(/宣宗/);
    await expect(side.locator('.ln-by:visible')).toHaveText('侄传叔');
    await side.getByRole('button', { name: '下一位' }).click();
    await expect(side.getByRole('heading', { level: 2 })).toHaveText(/懿宗/);
    await expect(page).toHaveURL(/#21$/);
    // 中宗做过两次皇帝：点一下是第一次，再点是第二次
    const zhongzong = page.locator('.ln-card', { hasText: '中宗' });
    await zhongzong.click();
    await expect(page).toHaveURL(/#4$/);
    await zhongzong.click();
    await expect(page).toHaveURL(/#7$/);
  });

  test('窄屏不横向溢出，说明固定在底部，可以收起', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${TANG}#2`);
    const side = page.getByRole('complementary', { name: '这一位的情况' });
    await expect(side.getByRole('heading', { level: 2 })).toHaveText(/太宗/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await side.getByRole('button', { name: '收起' }).click();
    await expect(side.getByRole('button', { name: '展开' })).toBeVisible();
    expect((await side.boundingBox())!.height).toBeLessThan(80);
  });

  test('人物页、朝代页和首页检索都能走到世系图', async ({ page }) => {
    await page.goto(`/p/${encodeURIComponent('唐太宗')}/`);
    await expect(page.getByRole('link', { name: /看唐朝世系/ })).toHaveAttribute('href', '/s/唐/#2');
    await page.goto(`/d/${encodeURIComponent('唐')}/`);
    await expect(page.getByRole('link', { name: '唐朝世系' })).toBeVisible();
    await page.goto(`/?q=${encodeURIComponent('唐宣宗')}`);
    await expect(page.locator('.search-pages').getByRole('link', { name: /唐朝世系/ }).first()).toHaveAttribute('href', /\/s\/.+#20$/);
  });

  test('「到时空柱看某年」把首页移到那一年', async ({ page }) => {
    await page.goto('/?year=846');
    await expect(page).not.toHaveURL(/year=/);
    await expect(page.locator('body')).toContainText('846');
  });
});
