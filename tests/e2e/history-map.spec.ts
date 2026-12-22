import { expect, test, type Page } from '@playwright/test';

// 其他测试默认把舆图关掉（减轻负担）；这里只记住「平面」，舆图按屏宽走默认（宽屏打开）。
test.use({
  storageState: { cookies: [], origins: [{ origin: 'http://127.0.0.1:4321', localStorage: [{ name: 'shanhesuishi:view', value: 'flat' }] }] },
});

/** 平面版一开始在远古；点探索提示「前往并展开」，到唐 755 年（安史之乱）。 */
const gotoTang755 = async (page: Page) => {
  await page.goto('/');
  await page.getByRole('button', { name: /前往并展开/ }).click();
  await expect(page.locator('.event-node:visible', { hasText: '安史之乱爆发' }).first()).toBeInViewport({ timeout: 12_000 });
};

/* 历史舆图一期：宽屏左柱右图，指向碑片连线到地点，点地点跳到那件事，阅读卷里有小地图。 */
test.describe('历史舆图', () => {
  test('宽屏默认打开右侧舆图，标出视野里事件的地点，可收起并记住', async ({ page, isMobile }) => {
    test.skip(isMobile, '手机一期不提供右侧舆图');
    await gotoTang755(page);
    const map = page.locator('[data-history-map]');
    await expect(map).toBeVisible();
    await expect(map.locator('.map-land')).toHaveCount(1);
    await expect.poll(() => map.locator('.map-point').count()).toBeGreaterThan(3);
    // 柱子让到左边：柱子中心在地图左边。
    const column = await page.locator('.column-scene').boundingBox();
    const mapBox = await map.boundingBox();
    expect(column!.x + column!.width).toBeLessThanOrEqual(mapBox!.x + 1);

    const toggle = page.locator('[data-map-toggle]');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(map).toBeHidden();
    await page.reload();
    await expect(page.locator('[data-history-map]')).toBeHidden();
    await expect(page.locator('[data-map-toggle]')).toHaveAttribute('aria-pressed', 'false');
  });

  test('指向时空柱上的事件，地图上对应地点高亮并连线', async ({ page, isMobile }) => {
    test.skip(isMobile, '手机一期不提供右侧舆图');
    await gotoTang755(page);
    await expect.poll(() => page.locator('.map-point').count()).toBeGreaterThan(3);
    const card = page.locator('.event-node:visible', { hasText: '安史之乱爆发' }).first();
    await card.hover();
    await expect(page.locator('.map-point.is-active')).toHaveCount(1);
    await expect(page.locator('.map-point.is-active')).toHaveAttribute('data-place', /范阳/);
    await expect.poll(() => page.locator('[data-map-link] path').getAttribute('d')).toMatch(/^M/);
    await page.mouse.move(5, 400);
    await expect(page.locator('.map-point.is-active')).toHaveCount(0);
    await expect.poll(() => page.locator('[data-map-link] path').getAttribute('d')).toBe('');
  });

  test('点地图上的地点，跳到那件事并打开阅读卷，阅读卷里有小地图', async ({ page, isMobile }) => {
    test.skip(isMobile, '手机一期不提供右侧舆图');
    await gotoTang755(page);
    await page.keyboard.press('Escape');
    const point = page.locator('.map-point[data-place="范阳"]');
    await expect(point).toHaveCount(1);
    await point.locator('circle').click();
    const dialog = page.locator('.reading-layer');
    await expect(dialog).toBeVisible();
    await expect(page.locator('[data-reading-title]')).toHaveText('安史之乱爆发');
    const mini = page.locator('[data-reading-map]');
    await expect(mini).toBeVisible();
    await expect(mini.locator('.map-point text').first()).toContainText('范阳（今');
  });

  test('键盘可以在地图上选地点', async ({ page, isMobile }) => {
    test.skip(isMobile, '手机一期不提供右侧舆图');
    await gotoTang755(page);
    const point = page.locator('.map-point[data-place="范阳"]');
    await expect(point).toHaveAttribute('aria-label', /范阳（今.+）：.*安史之乱爆发/);
    await point.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-reading-title]')).toHaveText('安史之乱爆发');
  });

  test('手机上舆图默认收起，阅读卷里有小地图', async ({ page, isMobile }) => {
    test.skip(!isMobile, '只测手机');
    await page.goto('/');
    await expect(page.locator('[data-map-toggle]')).toBeVisible();
    await expect(page.locator('[data-history-map]')).toBeHidden();
    await page.getByRole('button', { name: /安史之乱爆发/ }).click();
    await expect(page.locator('[data-reading-map]')).toBeVisible();
  });
});

/* 二期、三期：年份与并立政权、路线、按地区筛选、手机抽屉、柱立山河。 */
test.describe('历史舆图 · 年份、路线、地区', () => {
  test('左上角写柱子当前的年份和并立政权，政权只标名字与淡晕，不画边界', async ({ page, isMobile }) => {
    test.skip(isMobile, '桌面');
    await gotoTang755(page);
    const caption = page.locator('.history-map-caption');
    await expect(caption.locator('strong')).toHaveText(/公元 7\d\d 年/);
    await expect(caption.locator('span')).toContainText('唐');
    await expect(caption.locator('span')).toContainText('吐蕃');
    await expect(page.locator('.map-polity.kind-central')).toHaveCount(1);
    // 势力范围是软边淡彩：每个政权一块，不描边（没有边界线）。
    await expect.poll(() => page.locator('.history-map .map-territory').count()).toBeGreaterThan(2);
    const strokes = await page.locator('.history-map .map-territory').evaluateAll((paths) => paths.map((path) => getComputedStyle(path).stroke));
    strokes.forEach((stroke) => expect(stroke).toBe('none'));
    await expect(page.locator('.history-map .map-territories')).toHaveAttribute('filter', /blur/);
    // 除了陆地、河流、势力范围、路线、迁都，地图上没有别的线或面。
    await expect(page.locator('.history-map path:not(.map-land):not(.map-river):not(.map-route):not(.map-capital-move):not(.map-territory):not(.map-land-clip)')).toHaveCount(0);
  });

  test('指向有路线的事件，路线高亮', async ({ page, isMobile }) => {
    test.skip(isMobile, '桌面');
    await gotoTang755(page);
    await expect.poll(() => page.locator('.map-route').count()).toBeGreaterThan(0);
    await page.locator('.event-node:visible', { hasText: '安史之乱爆发' }).first().hover();
    await expect(page.locator('.map-route.is-active title')).toContainText('范阳 → 定州');
  });

  test('按地区筛选：时空柱只留那一带的事件，选回全部地区后恢复', async ({ page, isMobile }) => {
    test.skip(isMobile, '桌面');
    await gotoTang755(page);
    const filteredOut = () => page.locator('.event-node.is-filtered-out').count();
    expect(await filteredOut()).toBe(0);
    await page.getByRole('combobox', { name: '按地区筛选事件' }).selectOption('关中');
    await expect.poll(filteredOut).toBeGreaterThan(10);
    await expect(page.locator('.map-region-halo')).toHaveCount(1);
    const kept = await page.locator('.event-node:not(.is-filtered-out)').evaluateAll((nodes) => nodes.map((node) => node.textContent ?? ''));
    expect(kept.some((text) => text.includes('马嵬'))).toBe(true);
    await page.getByRole('combobox', { name: '按地区筛选事件' }).selectOption('');
    await expect.poll(filteredOut).toBe(0);
  });

  test('打开事件时舆图飞到它的地点，「全图」回到全图', async ({ page, isMobile }) => {
    test.skip(isMobile, '桌面');
    await gotoTang755(page);
    const zoom = () => page.locator('.map-world').getAttribute('transform');
    const before = await zoom();
    await page.getByRole('button', { name: /安史之乱爆发/ }).first().click();
    await expect(page.locator('.reading-layer')).toBeVisible();
    await expect.poll(zoom).not.toBe(before);
    await expect(page.locator('[data-reading-map] .map-route')).toHaveCount(1);
    await expect(page.locator('[data-reading-map] .map-polity-mini').first()).toBeAttached();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '地图回到全图' }).click();
    await expect.poll(zoom).toBe('translate(0 0) scale(1)');
  });

  test('手机上「舆图」是底部抽屉，标出视野里的事件', async ({ page, isMobile }) => {
    test.skip(!isMobile, '只测手机');
    await page.goto('/');
    await page.getByRole('button', { name: /前往并展开/ }).click();
    await page.locator('[data-map-toggle]').click();
    const map = page.locator('[data-history-map]');
    await expect(map).toBeVisible();
    const box = await map.boundingBox();
    const viewport = page.viewportSize()!;
    expect(box!.y).toBeGreaterThan(viewport.height * 0.3);
    await expect(page.locator('.history-map-caption span')).toContainText('唐');
    await expect.poll(() => map.locator('.map-point').count()).toBeGreaterThan(0);
  });
  test('按年播放：年份往前走、势力随之推移，暂停后时空柱跳到那一年', async ({ page, isMobile }) => {
    test.skip(isMobile, '桌面');
    await gotoTang755(page);
    const play = page.getByRole('button', { name: /按年播放地图/ });
    await page.getByRole('combobox', { name: '播放速度' }).selectOption({ label: '快速' });
    await play.click();
    await expect(page.getByRole('button', { name: '暂停按年播放' })).toHaveAttribute('aria-pressed', 'true');
    const yearOf = async () => Number((await page.locator('.history-map-caption strong').textContent())?.match(/\d+/)?.[0]);
    // 唐亡（907）以后，并立政权里换成五代十国的政权。
    await expect.poll(yearOf, { timeout: 15_000 }).toBeGreaterThan(910);
    await page.getByRole('button', { name: '暂停按年播放' }).click();
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    const stopped = await yearOf();
    await expect(page.locator('.history-map-caption span')).not.toContainText(/^唐/);
    // 暂停后地图回到跟着时空柱走：柱子已经跳到停下的那一年附近。
    await expect.poll(yearOf, { timeout: 5_000 }).toBeGreaterThanOrEqual(stopped - 30);
  });
  test('山川地势：陆地上压着地形阴影，全图标大山脉，放大后再标其余山脉和地形区', async ({ page, isMobile }) => {
    test.skip(isMobile, '桌面');
    await gotoTang755(page);
    const map = page.locator('[data-history-map]');
    const relief = map.locator('.map-base image.map-relief');
    await expect(relief).toHaveCount(1);
    await expect(relief).toHaveAttribute('clip-path', /url\(#.+-land\)/);
    await expect(map.locator('.map-terrain-label', { hasText: '秦岭' })).toBeVisible();
    await expect(map.locator('.map-terrain-label', { hasText: '四川盆地' })).toBeHidden();
    const box = (await map.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5);
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -300);
    await expect(map.locator('.map-terrain-label', { hasText: '四川盆地' })).toBeVisible();
  });
});
