import { expect, test } from '@playwright/test';

// 繁体版由构建后的脚本生成（scripts/i18n/build-hant.mjs），这里检查转出来的网站能用。
test.describe('繁體中文版', () => {
  test('event pages are converted with Taiwan wording and link to each other', async ({ page }) => {
    await page.goto('/e/755-安史之乱爆发/');
    const toHant = page.locator('.lang-bar [data-lang-switch]');
    await expect(toHant).toHaveText('繁體中文');
    await toHant.click();
    await expect(page).toHaveURL(/\/zh-hant\/e\/755-%E5%AE%89%E5%8F%B2%E4%B9%8B%E4%BA%82%E7%88%86%E7%99%BC\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant-TW');
    await expect(page.locator('h1')).toHaveText('安史之亂爆發');
    await expect(page.locator('link[rel="alternate"][hreflang="zh-Hans"]')).toHaveCount(1);
    // 站内链接都留在繁体版里。
    const hrefs = await page.locator('main a[href^="/"]').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    expect(hrefs.length).toBeGreaterThan(5);
    for (const href of hrefs) expect(href).toMatch(/^\/(zh-hant\/|og\/)/);
    // 选过繁体后，打开简体网址会转到繁体版；切回简体后不再跳。
    await page.goto('/e/755-安史之乱爆发/');
    await expect(page).toHaveURL(/\/zh-hant\//);
    await page.locator('.lang-bar [data-lang-switch]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await page.goto('/e/755-安史之乱爆发/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  });

  test('search on the Traditional site finds events whether readers type Traditional or Simplified', async ({ page }) => {
    await page.goto('/zh-hant/');
    await expect(page.locator('.site-header [data-lang-switch]')).toHaveText('简');
    for (const query of ['安史之亂', '安史之乱']) {
      await page.locator('[data-search-toggle]').click();
      const box = page.locator('[data-search-form] input[name="query"]');
      await box.fill(query);
      await box.press('Enter');
      await expect(page.locator('[data-search-results] button', { hasText: '安史之亂爆發' }).first()).toBeVisible({ timeout: 15000 });
      await page.keyboard.press('Escape');
    }
  });
});
