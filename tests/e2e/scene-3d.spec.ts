import { expect, test, type Page } from '@playwright/test';

// 立体模式需要 WebGL：无头 Chromium 默认禁用软件渲染的 WebGL。只在这个文件里打开，
// 软件渲染会拖慢整个浏览器，放在全局会让平面版里对时序敏感的动画测试不稳定。
// 这里不带「记住平面」的存储：桌面默认打开立体版。
test.use({
  launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] },
  storageState: { cookies: [], origins: [] },
});

const zoomStatus = (page: Page) => page.getByRole('status', { name: '时间轴缩放档位' });
const levelButton = (page: Page, label: '全景' | '朝代' | '年份') => page.getByRole('button', { name: `切换到${label}级` });
const centerY = (page: Page, selector: string) => page.locator(selector).evaluate((node) => {
  const box = node.getBoundingClientRect();
  return box.top + box.height / 2;
});
const CATEGORIES = ['政治', '军事', '经济', '文化', '科技', '社会', '外交'];

/** 打开页面并确保处于立体模式：桌面默认就是立体，手机、减少动效时默认平面，需要手动切换。 */
const open3D = async (page: Page) => {
  await page.goto('/');
  const toFlat = page.getByRole('button', { name: '切换到平面时空柱' });
  const toSolid = page.getByRole('button', { name: '切换到立体时空柱' });
  await expect(toFlat.or(toSolid)).toBeVisible();
  if (await toSolid.isVisible()) await toSolid.click({ force: true });
  await expect(page.locator('.scene-3d-canvas')).toBeVisible();
  await expect(toFlat).toHaveAttribute('aria-pressed', 'true');
};
/** 进入朝代级并用朝代簿把镜头移到唐代，等数据拉完、画面稳定。 */
const dynastyLevelAtTang = async (page: Page) => {
  await levelButton(page, '朝代').click();
  await expect(zoomStatus(page)).toHaveText('第 6 档');
  await page.locator('[data-dynasty-toggle]').click({ force: true });
  await page.getByRole('navigation', { name: '朝代索引' }).getByRole('button', { name: '唐', exact: true }).click();
  await expect(page.locator('.scene-3d-year')).toContainText('唐');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
};
/** 正对镜头那一面上、离屏幕上下边至少 margin 像素的碑片（CSS3D 用 display 控制显隐，所以用 checkVisibility）。 */
const frontPlaques = (page: Page, margin = 140) => page.locator('.plaque-3d[data-tone="front"]').evaluateAll((nodes, edge) => nodes
  .filter((node) => node.checkVisibility())
  .map((node) => {
    const box = node.getBoundingClientRect();
    const element = node as HTMLElement;
    return {
      id: element.dataset.eventId ?? '', primary: element.dataset.primary === 'true', importance: Number(element.dataset.importance),
      width: box.width, layoutWidth: element.offsetWidth, left: box.left, right: box.right, top: box.top, bottom: box.bottom,
    };
  })
  .filter((box) => box.top > edge && box.bottom < innerHeight - edge && box.left > 0 && box.right < innerWidth), margin);
/** 场景里一处没有碑片和工具栏遮挡、可以拖拽的点。 */
const emptyPoint = (page: Page) => page.evaluate(() => {
  for (let y = innerHeight * 0.35; y < innerHeight * 0.75; y += 24) {
    for (let x = 12; x < innerWidth - 12; x += 24) {
      if (document.elementFromPoint(x, y)?.classList.contains('scene-3d-canvas')) return { x, y };
    }
  }
  throw new Error('No empty point on the 3D scene');
});

test.describe('立体时空柱 · 默认视图与开场', () => {
  test('opens in 3D on desktop and in 2D on phones, and remembers the choice', async ({ page }) => {
    await page.goto('/');
    const narrow = await page.evaluate(() => innerWidth < 600);
    if (narrow) {
      await expect(page.locator('.column-scene')).toBeVisible();
      await expect(page.getByRole('button', { name: '切换到立体时空柱' })).toBeVisible();
      return;
    }
    // 桌面：直接打开立体版，停在唐代、朝代级，开场转到政治面。
    await expect(page.locator('.scene-3d-canvas')).toBeVisible();
    await expect(page.locator('.column-scene')).toBeHidden();
    await expect(zoomStatus(page)).toHaveText('第 6 档');
    await expect(page.locator('.scene-3d-year')).toContainText('唐');
    await expect(page.locator('[data-scene-3d]')).toHaveAttribute('data-front-face', '政治', { timeout: 6000 });
    await expect(page.locator('.scene-3d-live')).toHaveText('正面：政治', { timeout: 6000 });

    // 切到平面后刷新，记住平面。
    await page.getByRole('button', { name: '切换到平面时空柱' }).click({ force: true });
    await page.reload();
    await expect(page.locator('.column-scene')).toBeVisible();
    await expect(page.locator('.scene-3d')).toBeHidden();
  });
});

test.describe('立体时空柱', () => {
  test.beforeEach(async ({ page }) => {
    // 关掉开场转动和过渡，测试结果不受动画时序影响。
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('puts each category on its own face, crisp and in one non-overlapping column', async ({ page }) => {
    await open3D(page);
    await expect(page.locator('.face-title-3d')).toHaveCount(7);
    await dynastyLevelAtTang(page);
    await expect(page.locator('[data-scene-3d]')).toHaveAttribute('data-front-face', '政治');
    // 手机屏幕矮，一屏里正面的碑片少：取整屏里能看到的，等数据到齐。
    await expect.poll(async () => (await frontPlaques(page, 0)).length).toBeGreaterThan(1);
    const plaques = await frontPlaques(page, 0);
    const faces = await page.locator('.plaque-3d[data-tone="front"]').evaluateAll((nodes) => nodes
      .filter((node) => node.checkVisibility()).map((node) => node.getAttribute('aria-label') ?? ''));
    faces.forEach((label) => expect(label.split('，').at(-1)?.split('、')[0]).toBe('政治'));
    // 正面碑片按 1:1 像素显示，字不会被放大得发虚；窄屏为放下整根柱子会略小。
    const narrow = await page.evaluate(() => innerWidth < 600);
    plaques.forEach((plaque) => {
      const ratio = plaque.width / plaque.layoutWidth;
      if (narrow) expect(ratio).toBeLessThanOrEqual(1.02);
      else expect(Math.abs(ratio - 1)).toBeLessThan(0.04);
    });
    // 同一面上的碑片排成一列，互不重叠。
    plaques.forEach((a, index) => plaques.slice(index + 1).forEach((b) => {
      expect(a.bottom <= b.top || b.bottom <= a.top).toBe(true);
    }));
  });

  test('turns the whole column with its plaques, settles on a face and announces it', async ({ page }) => {
    await open3D(page);
    await dynastyLevelAtTang(page);
    const host = page.locator('[data-scene-3d]');
    await page.keyboard.press('ArrowRight');
    await expect(host).toHaveAttribute('data-front-face', '军事');
    await expect(page.locator('.scene-3d-live')).toHaveText('正面：军事');

    const start = await emptyPoint(page);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x - 150, start.y, { steps: 10 });
    await page.mouse.up();
    await expect.poll(() => host.getAttribute('data-front-face')).not.toBe('军事');
    expect(CATEGORIES).toContain(await host.getAttribute('data-front-face'));
  });

  test('zooms in from a +N badge until the folded events separate', async ({ page }) => {
    await open3D(page);
    await dynastyLevelAtTang(page);
    // 找一张显示着「+N」的正面碑片。
    const badge = page.locator('.fold-badge-3d:not([hidden])').filter({ visible: true }).first();
    await expect(badge).toBeVisible();
    const before = Number((await badge.textContent())?.slice(1));
    const id = await badge.evaluate((node) => node.parentElement?.querySelector<HTMLElement>('.plaque-3d')?.dataset.eventId ?? '');
    const status = await zoomStatus(page).textContent();
    await badge.click();
    await expect(zoomStatus(page)).not.toHaveText(status ?? '');
    // 放大后那张碑片上的「+N」消失或变少。
    const after = await page.locator(`.plaque-3d[data-event-id="${id}"]`).evaluate((node) => {
      const sibling = node.parentElement?.querySelector<HTMLElement>('.fold-badge-3d');
      return sibling && !sibling.hidden ? Number(sibling.textContent?.slice(1)) : 0;
    });
    expect(after).toBeLessThan(before);
  });

  test('shows third-tier events at the year level and expands a year down its face', async ({ page }) => {
    await open3D(page);
    await dynastyLevelAtTang(page);
    await levelButton(page, '年份').click();
    await expect(zoomStatus(page)).toHaveText('第 12 档');
    await page.waitForLoadState('networkidle');
    // 安史之乱（755 年，同年 4 件）在军事面上。
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('[data-scene-3d]')).toHaveAttribute('data-front-face', '军事');
    await expect.poll(() => page.locator('.plaque-3d[data-tone="front"][data-importance="3"]').evaluateAll((nodes) => nodes
      .some((node) => node.checkVisibility()))).toBe(true);

    const toggle = page.locator('[data-year-toggle-3d="755"]');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveText('同年 4 件 +');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const sibling = page.locator('.plaque-3d[data-event-id="755-2"]');
    await expect.poll(() => sibling.evaluate((node) => node.checkVisibility())).toBe(true);
    // 同年事件排在主事件下面，同一面上。
    expect(await centerY(page, '.plaque-3d[data-event-id="755-2"]')).toBeGreaterThan(await centerY(page, '.plaque-3d[data-event-id="755-1"]'));
    await toggle.click();
    await expect.poll(() => sibling.evaluate((node) => node.checkVisibility())).toBe(false);
  });

  test('opens a plaque in the reading drawer and returns to the same year in 2D', async ({ page }) => {
    await open3D(page);
    await dynastyLevelAtTang(page);
    const [plaque] = await frontPlaques(page);
    expect(plaque).toBeTruthy();
    const year = plaque.id.split('-').slice(0, -1).join('-');
    await page.locator(`.plaque-3d[data-event-id="${plaque.id}"]`).click();
    await expect(page.getByRole('dialog', { name: '事件详情' })).toBeVisible();
    await expect(page.locator('.scene-3d-year')).toContainText(`${year}年`);
    await page.getByRole('button', { name: '关闭事件详情' }).click();

    await page.getByRole('button', { name: '切换到平面时空柱' }).click({ force: true });
    await expect(page.locator('.scene-3d')).toBeHidden();
    await expect(page.locator('.column-scene')).toBeVisible();
    await expect(page.locator(`[data-year-tick="${year}"]`)).toBeAttached();
    expect(Math.abs(await centerY(page, `[data-year-tick="${year}"]`) - (await page.evaluate(() => innerHeight / 2)))).toBeLessThan(4);
  });
});
