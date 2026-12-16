import { expect, test } from '@playwright/test';

const page755 = `/e/${encodeURIComponent('755-安史之乱爆发')}/`;

test.describe('事件页', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('opens from the reading layer, and the copied link points to the event page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /安史之乱爆发/ }).click();
    const full = page.getByRole('link', { name: '查看全貌 →' });
    await expect(full).toBeVisible();
    expect(decodeURIComponent((await full.getAttribute('href')) ?? '')).toBe('/e/755-安史之乱爆发/');

    await page.getByRole('button', { name: '复制本事链接' }).click();
    await expect(page.locator('[data-reading-share-status]')).toHaveText('链接已复制');
    expect(decodeURIComponent(await page.evaluate(() => navigator.clipboard.readText()))).toMatch(/\/e\/755-安史之乱爆发\/$/);

    await full.click();
    await expect(page.getByRole('heading', { level: 1, name: '安史之乱爆发' })).toBeVisible();
    await expect(page.locator('.ep-chain')).toBeVisible();
  });

  test('copies a citation from the reading layer and from the event page', async ({ page, isMobile }) => {
    test.skip(isMobile, '手机上另测系统分享');
    const citation = /^安史之乱爆发（唐，公元755年）。出处：《资治通鉴》卷二百一十七。引自「山河岁时」：http.+\/e\/755-安史之乱爆发\/$/;
    await page.goto('/');
    await page.getByRole('button', { name: /安史之乱爆发/ }).click();
    await page.getByRole('button', { name: '复制引用' }).click();
    await expect(page.locator('[data-reading-share-status]')).toHaveText('引用已复制');
    expect(decodeURIComponent(await page.evaluate(() => navigator.clipboard.readText()))).toMatch(citation);

    await page.goto(page755);
    await page.getByRole('button', { name: '复制引用' }).click();
    await expect(page.locator('[data-ep-share-status]')).toHaveText('引用已复制');
    expect(decodeURIComponent(await page.evaluate(() => navigator.clipboard.readText()))).toMatch(citation);
    await page.getByRole('button', { name: '复制链接' }).click();
    await expect(page.locator('[data-ep-share-status]')).toHaveText('链接已复制');
  });

  test('uses the system share sheet on touch devices', async ({ page, isMobile }) => {
    test.skip(!isMobile, '只有触屏设备用系统分享');
    // 无头浏览器没有系统分享菜单：换成一个记下参数的替身。
    await page.addInitScript(() => {
      const calls: ShareData[] = [];
      (window as unknown as { __shares: ShareData[] }).__shares = calls;
      Object.defineProperty(navigator, 'share', { configurable: true, value: async (data: ShareData) => { calls.push(data); } });
    });
    await page.goto('/');
    await page.getByRole('button', { name: /安史之乱爆发/ }).click();
    await page.getByRole('button', { name: '分享', exact: true }).click();
    const shared = await page.evaluate(() => (window as unknown as { __shares: ShareData[] }).__shares);
    expect(shared).toHaveLength(1);
    expect(shared[0].title).toBe('安史之乱爆发 · 山河岁时');
    expect(decodeURIComponent(shared[0].url ?? '')).toMatch(/\/e\/755-安史之乱爆发\/$/);

    await page.goto(page755);
    await page.getByRole('button', { name: '分享', exact: true }).click();
    expect(await page.evaluate(() => (window as unknown as { __shares: ShareData[] }).__shares.length)).toBe(1);
  });

  test('shows the event in its historical context and links back to the column', async ({ page }) => {
    await page.goto(page755);
    await expect(page).toHaveTitle('安史之乱爆发 · 山河岁时');
    await expect(page.getByRole('heading', { level: 1, name: '安史之乱爆发' })).toBeVisible();
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', '安史之乱爆发 · 山河岁时');

    // 因果：前因链到前因的事件页，第二层的后果也在。
    const chain = page.locator('.ep-chain');
    await expect(chain.getByRole('link', { name: /李林甫去世/ })).toHaveAttribute('href', `/e/752-李林甫去世/`);
    await expect(chain.getByRole('link', { name: /唐肃宗灵武即位/ })).toBeVisible();

    // 同时、人物、此地。
    await expect(page.locator('.ep-era-list').getByRole('link', { name: /马嵬驿兵变|玄宗离开长安/ }).first()).toBeVisible();
    await expect(page.locator('.ep-people')).toContainText('安禄山');
    await expect(page.locator('.ep-people')).toContainText('又作李隆基');
    await expect(page.locator('.ep-place')).toContainText('安史之乱爆发');

    // 舆图在浏览器里画出起点和终点。
    await expect(page.locator('.ep-map text', { hasText: '范阳' })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.ep-map text', { hasText: '洛阳' })).toBeVisible();

    // 正文收起，展开后能读到三段。
    const text = page.locator('.ep-text');
    await expect(text.getByRole('heading', { name: '背景' })).toBeHidden();
    await text.locator('summary').click();
    await expect(text.getByRole('heading', { name: '背景' })).toBeVisible();

    // 回到时空柱，打开同一件事。
    await page.getByRole('link', { name: '在时空柱上查看 →' }).click();
    await expect(page.getByRole('dialog', { name: '事件详情' }).getByRole('heading', { name: '安史之乱爆发' })).toBeVisible();
  });

  test('links related events across dynasties to their own pages', async ({ page }) => {
    await page.goto(page755);
    // 此地往事跨越多个朝代，每一件都链到自己的事件页。
    const hrefs = await page.locator('.ep-place a').evaluateAll((links) => links.map((link) => decodeURIComponent(link.getAttribute('href') ?? '')));
    expect(hrefs.length).toBeGreaterThan(5);
    expect(hrefs.every((href) => /^\/e\/-?\d+-.+\/$/.test(href))).toBe(true);
    await page.goto(`/e/${encodeURIComponent('-221-秦统一六国')}/`);
    await expect(page.getByRole('heading', { level: 1, name: '秦统一六国' })).toBeVisible();
  });
});
