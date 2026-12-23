import { expect, test } from '@playwright/test';

const CHANGAN = `/c/${encodeURIComponent('隋唐长安')}/`;
// 立体模型要 WebGL，无头浏览器默认不开软件渲染。
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] } });

test.describe('都城布局', () => {
  test('从目录进长安，逐步看，点地方出说明，叠今天的城墙', async ({ page }) => {
    await page.goto('/c/');
    await page.getByRole('link', { name: /^隋唐长安城/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: '隋唐长安城' })).toBeVisible();
    const map = page.getByRole('group', { name: '隋唐长安城平面图' });
    await expect(page.getByRole('button', { name: '上一步' })).toBeDisabled();
    await expect(map.getByRole('button', { name: /^大明宫/ })).toBeHidden();
    await page.getByRole('button', { name: '下一步' }).click();
    await expect(page).toHaveURL(/#2$/);
    await map.getByRole('button', { name: /^大明宫/ }).click();
    await expect(page.locator('[data-spot-box]')).toContainText('龙首原');
    await page.getByLabel('叠上今天的西安城墙').check();
    await expect(map.getByText('今西安城墙')).toBeVisible();
    // 名单里点还没出现的地方，会先翻到它出现的那一步。
    await page.getByRole('button', { name: '兴庆宫', exact: true }).last().click();
    await expect(page).toHaveURL(/#3$/);
    await expect(page.locator('[data-spot-box]')).toContainText('唐玄宗');
  });

  test('立体模型能打开、翻步、回到平面', async ({ page }) => {
    test.slow();
    await page.goto(CHANGAN);
    await page.getByRole('button', { name: '立体模型' }).click();
    await expect(page.getByRole('img', { name: '隋唐长安城立体模型' })).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.cp-tags').getByRole('button', { name: '太极宫' })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: '下一步' }).click();
    await expect(page.locator('.cp-tags').getByRole('button', { name: '大明宫' })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: '平面图' }).click();
    await expect(page.locator('.cp-model canvas')).toHaveCount(0);
    await expect(page.getByRole('group', { name: '隋唐长安城平面图' })).toBeVisible();
  });

  test('立体模型没下载成功要说明白，不能点了没反应', async ({ page }) => {
    await page.route(/city3d/, (route) => route.abort());
    await page.goto(CHANGAN);
    await page.getByRole('button', { name: '立体模型' }).click();
    await expect(page.getByRole('button', { name: '没下载成功，刷新页面再试' })).toBeVisible();
    await expect(page.getByRole('group', { name: '隋唐长安城平面图' })).toBeVisible();
  });

  test('走进城里：方向键能走，换视角、换年代，离开后回到页面', async ({ page }) => {
    test.slow();
    await page.goto(`${CHANGAN}#2`);
    const enter = page.getByRole('button', { name: '走进城里' });
    await enter.click();
    const walk = page.getByRole('dialog', { name: '走进隋唐长安城' });
    await expect(walk.getByRole('heading', { level: 2 })).toContainText('城外', { timeout: 40_000 });
    await expect(walk.locator('.cw-wait')).toBeHidden({ timeout: 40_000 });
    const me = walk.locator('[data-me]');
    const before = await me.getAttribute('transform');
    await page.keyboard.down('ArrowUp');
    await expect(me).not.toHaveAttribute('transform', before!, { timeout: 20_000 });
    await page.keyboard.up('ArrowUp');
    // 方向键在城里是走路，不能把外面的页面翻到下一步。
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/#2$/);
    await walk.getByRole('button', { name: '第一视角' }).click();
    await expect(walk.getByRole('button', { name: '第一视角' })).toHaveAttribute('aria-pressed', 'true');
    // 小屏上年代平时只露出当前这个，先点开。
    if (!(await walk.getByRole('button', { name: /三处宫/ }).isVisible())) await walk.getByRole('button', { name: /改名长安/ }).click();
    await walk.getByRole('button', { name: /三处宫/ }).click();
    await expect(walk.locator('.cw-wait')).toBeHidden({ timeout: 40_000 });
    await walk.getByRole('button', { name: '离开，回到都城页面' }).click();
    await expect(walk).toHaveCount(0);
    await expect(page).toHaveURL(/#3$/);
    await expect(enter).toBeFocused();
  });

  test('走进城里：能换早晚，夜里说明当时的规矩；声音默认不响', async ({ page }) => {
    test.slow();
    await page.goto(`${CHANGAN}#2`);
    await page.getByRole('button', { name: '走进城里' }).click();
    const walk = page.getByRole('dialog', { name: '走进隋唐长安城' });
    await expect(walk.locator('.cw-wait')).toBeHidden({ timeout: 40_000 });
    await expect(walk.getByText(/入夜敲过街鼓/)).toBeHidden();
    const hours = walk.getByRole('group', { name: '什么时候' });
    // 小屏上早晚平时只露出当前这个，先点开。
    if (!(await hours.getByRole('button', { name: '夜里' }).isVisible())) await hours.getByRole('button', { name: '白天' }).click();
    await hours.getByRole('button', { name: '夜里' }).click();
    await expect(hours.getByRole('button', { name: '夜里' })).toHaveAttribute('aria-pressed', 'true');
    await expect(walk.getByText(/入夜敲过街鼓/)).toBeVisible();
    await walk.getByRole('button', { name: '打开声音' }).click();
    await walk.getByRole('button', { name: '关掉声音' }).click();
    await expect(walk.getByRole('button', { name: '打开声音' })).toBeVisible();
    // 几组按钮不能叠在一起。
    const boxes = await Promise.all(['.cw-leave', '.cw-years', '.cw-modes', '.cw-hours', '.cw-loud', '.cw-map', '.cw-card'].map(async (name) => ({ name, box: (await walk.locator(name).boundingBox())! })));
    const hit = boxes.flatMap(({ name, box: a }, i) => boxes.slice(i + 1).filter(({ box: b }) => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1).map((other) => `${name} 压着 ${other.name}`));
    expect(hit).toEqual([]);
  });

  test('首页「走进都城」列出九座城，点一座直接站进去', async ({ page }) => {
    test.slow();
    await page.goto('/');
    const toggle = page.locator('[data-walk-toggle]');
    await expect(toggle).toBeVisible();
    await toggle.click();
    const panel = page.getByRole('navigation', { name: '走进都城' });
    await expect(panel.locator('li a')).toHaveCount(9);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await toggle.click();
    await panel.getByRole('link', { name: /北京/ }).click();
    const walk = page.getByRole('dialog', { name: /^走进.*北京/ });
    await expect(walk.locator('.cw-wait')).toBeHidden({ timeout: 40_000 });
    await expect(walk.getByRole('button', { name: /加筑外城/ })).toHaveAttribute('aria-pressed', 'true');
    // 年代按钮和视角按钮不能叠在一起。
    const [years, modes] = [await walk.locator('.cw-years').boundingBox(), await walk.locator('.cw-modes').boundingBox()];
    expect(years!.x + years!.width <= modes!.x || years!.y >= modes!.y + modes!.height).toBe(true);
    await walk.getByRole('button', { name: '离开，回到都城页面' }).click();
    await expect(page).toHaveURL(/#4$/);
  });

  test('街景没下载成功要说明白', async ({ page }) => {
    await page.route(/city-walk\.ts/, (route) => route.abort());
    await page.goto(CHANGAN);
    await page.getByRole('button', { name: '走进城里' }).click();
    await expect(page.getByRole('button', { name: '没下载成功，刷新页面再试' })).toBeVisible();
  });

  test('窄屏不横向溢出，带步数的网址直接打开那一步', async ({ page }) => {
    await page.goto(`${CHANGAN}#4`);
    await expect(page.getByRole('heading', { level: 2, name: /朱温拆城/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('首页搜宫殿名能走到那座城的那一步', async ({ page }) => {
    await page.goto(`/?q=${encodeURIComponent('大明宫')}`);
    await expect(page.locator('.search-pages').getByRole('link', { name: /隋唐长安城/ })).toHaveAttribute('href', /\/c\/.+#2$/);
  });
});

test('首页立体版没下载成功，给提示和刷新按钮', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route(/timeline\/scene3d/, (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: '立体时空柱' }).click();
  await expect(page.getByRole('alert')).toContainText('没有下载成功');
  await expect(page.getByRole('button', { name: '刷新页面' })).toBeVisible();
  await expect(page.getByRole('button', { name: '立体时空柱' })).toHaveText('立体');
});
