import { expect, test, type Page } from '@playwright/test';

// 立体模式需要 WebGL：无头 Chromium 默认禁用软件渲染的 WebGL。只在这个文件里打开，
// 软件渲染会拖慢整个浏览器，放在全局会让平面版里对时序敏感的动画测试不稳定。
// 这里不带「记住平面」的存储：桌面默认打开立体版。舆图先关着（软件渲染下负担重），只在舆图相关的测试里打开。
const withMap = (on: boolean) => ({
  cookies: [],
  origins: [{ origin: 'http://127.0.0.1:4321', localStorage: [{ name: 'shanhesuishi:map', value: on ? 'on' : 'off' }] }],
});
test.use({
  launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] },
  storageState: withMap(false),
});

const zoomStatus = (page: Page) => page.getByRole('status', { name: '时间轴缩放档位' });
const levelButton = (page: Page, label: '全景' | '朝代' | '年份') => page.getByRole('button', { name: `切换到${label}级` });
const centerY = (page: Page, selector: string) => page.locator(selector).evaluate((node) => {
  const box = node.getBoundingClientRect();
  return box.top + box.height / 2;
});
const CATEGORIES = ['政治', '军事', '经济', '文化', '科技', '社会', '外交'];

/** 「立体」开关：亮着是立体版，不亮是平面版。 */
const viewToggle = (page: Page) => page.getByRole('button', { name: '立体时空柱' });

/** 打开页面并确保处于立体模式：桌面默认就是立体，手机、减少动效时默认平面，需要手动切换。 */
const open3D = async (page: Page) => {
  await page.goto('/');
  const solid = viewToggle(page);
  await expect(solid).toBeVisible();
  // 桌面打开时会自己进入立体版（<html> 上挂着 view-3d-pending，直到立体版建好），这期间「立体」按钮还没亮。
  // 这时不能再点：底栏还在重排，强制点击会点到旁边的「地图」把地图关掉；立体模块载入慢时也会白等。
  const entering = await page.evaluate(() => document.documentElement.classList.contains('view-3d-pending'));
  // 直接把点击派发给按钮：不按屏幕坐标点，底栏挪位时也不会点偏；软件渲染很慢时也不用等画面空下来。
  if (!entering && await solid.getAttribute('aria-pressed') === 'false') await solid.dispatchEvent('click');
  // 软件渲染的 WebGL 加上开发服务器现编译 three.js，第一次进入可能要好几秒。
  await expect(page.locator('.scene-3d-canvas')).toBeVisible({ timeout: 20_000 });
  await expect(solid).toHaveAttribute('aria-pressed', 'true');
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
      await expect(viewToggle(page)).toHaveAttribute('aria-pressed', 'false');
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
    await viewToggle(page).click({ force: true });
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
    // 角标的说明里写着收起了哪几件。
    const foldedTitles = (label: string | null) => (label?.match(/件事件：(.*)。放大查看$/)?.[1] ?? '').split('、').filter(Boolean);
    const before = foldedTitles(await badge.getAttribute('aria-label'));
    expect(before.length).toBeGreaterThan(0);
    const id = await badge.evaluate((node) => node.parentElement?.querySelector<HTMLElement>('.plaque-3d')?.dataset.eventId ?? '');
    const status = await zoomStatus(page).textContent();
    await badge.click();
    await expect(zoomStatus(page)).not.toHaveText(status ?? '');
    // 放大后原来收起的那几件都展开了；更细的档位会有新的次要史事出现、再收进来，所以不比「+N」的数目。
    const after = foldedTitles(await page.locator(`.plaque-3d[data-event-id="${id}"]`).evaluate((node) => {
      const sibling = node.parentElement?.querySelector<HTMLElement>('.fold-badge-3d');
      return sibling && !sibling.hidden ? sibling.getAttribute('aria-label') : null;
    }));
    expect(after.filter((title) => before.includes(title))).toEqual([]);
  });

  test('layers same-year events of one face like a deck of cards, each floating with a shadow', async ({ page }) => {
    await open3D(page);
    await dynastyLevelAtTang(page);
    await levelButton(page, '年份').click();
    await expect(zoomStatus(page)).toHaveText('第 12 档');
    await page.waitForLoadState('networkidle');
    // 755 年的四件事都属军事，在军事面上叠成一叠；年份级也出现三级事件。
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('[data-scene-3d]')).toHaveAttribute('data-front-face', '军事');
    await expect.poll(() => page.locator('.plaque-3d[data-tone="front"][data-importance="3"]').evaluateAll((nodes) => nodes
      .some((node) => node.checkVisibility()))).toBe(true);
    const ids = ['755-1', '755-2', '755-3', '755-4'];
    await expect.poll(() => page.evaluate((list) => list
      .every((id) => document.querySelector(`.plaque-3d[data-event-id="${id}"]`)?.checkVisibility() ?? false), ids)).toBe(true);
    await page.waitForTimeout(300); // 等量到实际高度后的那次重排
    const layout = await page.evaluate((list) => list.map((id) => {
      const card = document.querySelector<HTMLElement>(`.plaque-3d[data-event-id="${id}"]`)!;
      const box = card.getBoundingClientRect();
      const shadow = document.querySelector<HTMLElement>(`[data-shadow-for="${id}"]`);
      return {
        layer: card.dataset.layer, left: box.left, right: box.right, top: box.top, bottom: box.bottom,
        shadow: Boolean(shadow?.checkVisibility()),
      };
    }), ids);
    // 最重要的一张在最外层（第 0 层），其余依次往里。
    expect(layout.map((box) => box.layer)).toEqual(['0', '1', '2', '3']);
    layout.slice(1).forEach((box, index) => {
      const front = layout[index];
      // 往里一层就往右上错开一点，但仍和外层大部分重叠（叠在一起，而不是往下排开）。
      expect(box.left).toBeGreaterThan(front.left);
      expect(box.top).toBeLessThan(front.top);
      expect(box.bottom).toBeGreaterThan(front.top + (front.bottom - front.top) / 2);
    });
    // 最外层压在最上面：它中心那一点点到的是它自己。
    const lead = layout[0];
    const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest<HTMLElement>('.plaque-3d')?.dataset.eventId, {
      x: (lead.left + lead.right) / 2, y: (lead.top + lead.bottom) / 2,
    });
    expect(hit).toBe('755-1');
    layout.forEach((box) => expect(box.shadow).toBe(true));
  });

  test('fans a stack out on hover or tap, and pages through it in the reading drawer', async ({ page, isMobile }) => {
    await open3D(page);
    await dynastyLevelAtTang(page);
    await levelButton(page, '年份').click();
    await page.waitForLoadState('networkidle');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('[data-scene-3d]')).toHaveAttribute('data-front-face', '军事');
    const ids = ['755-1', '755-2', '755-3', '755-4'];
    await expect.poll(() => page.evaluate((list) => list
      .every((id) => document.querySelector(`.plaque-3d[data-event-id="${id}"]`)?.checkVisibility() ?? false), ids)).toBe(true);
    await expect(page.locator('.plaque-3d[data-event-id="755-1"] ~ .stack-count-3d')).toHaveText('同年 4 件');
    const tops = () => page.evaluate((list) => list.map((id) => document.querySelector(`.plaque-3d[data-event-id="${id}"]`)!.getBoundingClientRect().top), ids);
    const touch = isMobile;

    if (touch) {
      // 手机：第一次点只展开，不打开阅读卷。按屏幕坐标点：locator.tap 会先滚动元素所在的容器，
      // 而立体场景的图层是 overflow: hidden 的，滚动它会让整组碑片错位。
      const lead = (await page.locator('.plaque-3d[data-event-id="755-1"]').boundingBox())!;
      await page.touchscreen.tap(lead.x + lead.width / 2, lead.y + lead.height / 2);
      await expect(page.getByRole('dialog', { name: '事件详情' })).toBeHidden();
    } else {
      // 同理按坐标移过去，不用 locator.hover（它也会先滚动容器）。
      const lead = (await page.locator('.plaque-3d[data-event-id="755-1"]').boundingBox())!;
      await page.mouse.move(lead.x + lead.width / 2, lead.y + lead.height / 2);
    }
    // 展开后在原地往下排成一列，后一张在前一张下面。
    await expect.poll(async () => {
      const values = await tops();
      return values.slice(1).every((top, index) => top > values[index] + 20);
    }).toBe(true);

    if (!touch) {
      // 指针移开后收回成一叠：往里各层又压回第一张后面、略高一点。
      await page.mouse.move(5, 5);
      await expect.poll(async () => {
        const values = await tops();
        return values.slice(1).every((top) => top < values[0]);
      }).toBe(true);
      const lead = (await page.locator('.plaque-3d[data-event-id="755-1"]').boundingBox())!;
      await page.mouse.move(lead.x + lead.width / 2, lead.y + lead.height / 2);
      await expect.poll(async () => (await tops())[2] > (await tops())[1]).toBe(true);
    }

    // 打开第三张，阅读卷里可以在这一叠的四件之间前后翻。
    const third = (await page.locator('.plaque-3d[data-event-id="755-3"]').boundingBox())!;
    if (touch) await page.touchscreen.tap(third.x + third.width / 2, third.y + third.height / 2);
    else await page.mouse.click(third.x + third.width / 2, third.y + third.height / 2);
    const dialog = page.getByRole('dialog', { name: '事件详情' });
    await expect(dialog).toBeVisible();
    await expect(page.locator('[data-reading-position]')).toHaveText('同年同类 3 / 4');
    await page.getByRole('button', { name: '下一件同年同类事件' }).click();
    await expect(page.locator('[data-reading-position]')).toHaveText('同年同类 4 / 4');
    await expect(page.locator('[data-reading-title]')).toHaveText('高仙芝率新募兵东出应战');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('[data-reading-position]')).toHaveText('同年同类 1 / 4');
    await expect(page.locator('[data-reading-title]')).toHaveText('安史之乱爆发');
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

    await viewToggle(page).click({ force: true });
    await expect(page.locator('.scene-3d')).toBeHidden();
    await expect(page.locator('.column-scene')).toBeVisible();
    await expect(page.locator(`[data-year-tick="${year}"]`)).toBeAttached();
    expect(Math.abs(await centerY(page, `[data-year-tick="${year}"]`) - (await page.evaluate(() => innerHeight / 2)))).toBeLessThan(4);
  });
});

test.describe('立体版键盘操作', () => {
  test('keeps every plaque reached with Tab inside the view', async ({ page, isMobile }) => {
    test.skip(isMobile, '手机默认平面版');
    test.setTimeout(90_000);
    await open3D(page);
    await page.waitForTimeout(1500);
    // 用真实的 Tab 键走一遍：立体柱不能滚动，焦点落到画面外的碑片时要靠挪镜头把它带进视野。
    let plaquesSeen = 0;
    for (let i = 0; i < 26; i += 1) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(700);
      const state = await page.evaluate(() => {
        const node = document.activeElement as HTMLElement | null;
        if (!node?.closest('.plaque-3d-wrap')) return null;
        const box = node.getBoundingClientRect();
        return { label: node.getAttribute('aria-label') ?? '', inView: box.bottom > 0 && box.top < innerHeight };
      });
      if (!state) continue;
      plaquesSeen += 1;
      expect(state.inView, state.label).toBe(true);
    }
    expect(plaquesSeen).toBeGreaterThan(5);
  });
});

test.describe('立体版按链接打开事件', () => {
  test('waits for the 3D view to start, then opens the linked event at its year', async ({ page, isMobile }) => {
    test.skip(isMobile, '手机默认平面版，平面版的链接另有测试');
    await page.goto(`/#${encodeURIComponent('1911-武昌起义')}`);
    await expect(page.locator('.scene-3d-canvas')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { name: '武昌起义' })).toBeVisible({ timeout: 20_000 });
    // 立体版建好后不会把镜头带回默认的 755 年。
    await expect(page.locator('[data-hint-title]')).toHaveText('当前：清·1911 年');
  });
});

test.describe('立体版与历史舆图', () => {
  test.use({ storageState: withMap(true) });
  // 立体柱加舆图是最重的组合：软件渲染的 GPU 在并行跑测试时偶尔建不出 WebGL、或出点较慢，放宽等待并允许重试一次。
  test.describe.configure({ retries: 1 });
  // 设了 CI 环境变量时，这一组在无 GPU 的浏览器里建不出立体画布（本地不设 CI 时稳定通过），CI 上先跳过，改动立体版或舆图时请在本地跑。
  test.skip(!!process.env.CI, 'CI 环境没有可用的 WebGL');

  test('立体版旁的舆图标出正面与侧面的事件，正面突出', async ({ page, isMobile }) => {
    test.skip(isMobile, '手机上舆图是底部抽屉');
    await open3D(page);
    await expect(page.locator('[data-history-map]')).toBeVisible();
    await expect.poll(() => page.locator('.map-point').count(), { timeout: 15000 }).toBeGreaterThan(3);
    await expect.poll(() => page.locator('.map-point:not(.is-dim)').count(), { timeout: 15000 }).toBeGreaterThan(0);
  });

  test('柱立山河：舆图铺到柱脚下，右侧面板收起，再点恢复；回到平面版自动收起', async ({ page, isMobile }) => {
    test.skip(isMobile, '手机上不提供');
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await open3D(page);
    const ground = page.getByRole('button', { name: '铺地图' });
    await expect(ground).toBeVisible();
    await ground.dispatchEvent('click');
    await expect(page.locator('[data-ground-toggle]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-history-map]')).toBeHidden();
    await expect(page.locator('.spacetime-app')).toHaveClass(/is-ground/);
    await page.waitForTimeout(800);
    await page.locator('[data-ground-toggle]').dispatchEvent('click');
    await expect(page.locator('[data-ground-toggle]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-history-map]')).toBeVisible();
    await page.locator('[data-ground-toggle]').dispatchEvent('click');
    await expect(page.locator('[data-ground-toggle]')).toHaveAttribute('aria-pressed', 'true');
    // 柱脚铺着舆图时软件渲染每帧都很慢，普通点击要等画面响应、可能超时；强制点击按坐标点，底栏挪位时会点到旁边的按钮。直接派发点击。
    await viewToggle(page).dispatchEvent('click');
    await expect(page.locator('[data-ground-toggle]')).toBeHidden();
    await expect(page.locator('.spacetime-app')).not.toHaveClass(/is-ground/);
    expect(errors).toEqual([]);
  });
});
