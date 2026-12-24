import { expect, test, type Page } from '@playwright/test';

const LAYOUT_SETTLE = 400;
const zoomStatus = (page: Page) => page.getByRole('status', { name: '时间轴缩放档位' });
const levelButton = (page: Page, label: '全景' | '朝代' | '年份') => page.getByRole('button', { name: `切换到${label}级` });
const zoomInButton = (page: Page) => page.getByRole('button', { name: '放大时间轴' });
const card = (page: Page, id: string) => page.locator(`[data-event-id="${id}"]`);
const pageTop = (page: Page, selector: string) => page.locator(selector).evaluate((node) => node.getBoundingClientRect().top + window.scrollY);
const centerY = (page: Page, selector: string) => page.locator(selector).evaluate((node) => {
  const box = node.getBoundingClientRect();
  return box.top + box.height / 2;
});

/** 事件卡只在视口附近渲染，按卡片的年份坐标把它滚到屏幕中央。 */
const scrollToCard = async (page: Page, id: string) => {
  await page.evaluate((eventId) => {
    const node = document.querySelector<HTMLElement>(`[data-event-id="${eventId}"]`);
    const scene = document.querySelector<HTMLElement>('.column-scene');
    if (!node || !scene) throw new Error(`Expected card ${eventId}`);
    const top = parseFloat(node.style.getPropertyValue('--timeline-top'));
    window.scrollTo(0, scene.getBoundingClientRect().top + window.scrollY + top - window.innerHeight / 2);
  }, id);
  await expect(card(page, id)).toBeVisible();
};

const goToYearLevel = async (page: Page) => {
  await levelButton(page, '年份').click();
  await expect(zoomStatus(page)).toHaveText('第 12 档');
  await scrollToCard(page, '755-1');
  await page.waitForTimeout(LAYOUT_SETTLE);
};

test.describe('语义缩放', () => {
  test('opens at the overview level with only first-tier events', async ({ page }) => {
    await page.goto('/');

    await expect(zoomStatus(page)).toHaveText('第 1 档');
    await expect(levelButton(page, '全景')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.spacetime-app')).toHaveAttribute('data-level', 'overview');
    await expect(card(page, '755-1')).toBeVisible();
    await expect(card(page, '618-1')).toBeVisible();
    await expect(card(page, '756-1')).toBeHidden();
    await expect(card(page, '626-1')).toBeHidden();
    await expect(card(page, '875-1')).toBeHidden();
    await expect(page.locator('[data-year-toggle="755"]')).toBeHidden();
    await expect(page.locator('[data-dynasty-label] .dynasty-label')).toHaveCount(26);
  });

  test('reveals second-tier events at the dynasty level and keeps cards on their ticks', async ({ page }) => {
    await page.goto('/');
    await levelButton(page, '朝代').click();
    for (let click = 0; click < 5; click += 1) await zoomInButton(page).click();
    await expect(zoomStatus(page)).toHaveText('第 11 档');
    await expect(levelButton(page, '朝代')).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(LAYOUT_SETTLE);
    await scrollToCard(page, '960-1');

    // 哪张二级卡片能露出来取决于内容疏密，这里只要求朝代级能看到二级事件、看不到三级事件
    const shownSecondTier = page.locator('.event-node[data-importance="2"]:not(.is-folded):not(.is-level-hidden):not(.is-offscreen)');
    await expect.poll(() => shownSecondTier.count()).toBeGreaterThan(0);
    await expect(page.locator('.event-node[data-importance="3"]:visible')).toHaveCount(0);
    await expect(card(page, '1084-1')).toBeHidden();
    await expect(page.locator('[data-year-toggle="755"]')).toBeHidden();
    const [cardCenter, tickCenter] = await Promise.all([centerY(page, '[data-event-id="960-1"]'), centerY(page, '[data-year-tick="960"]')]);
    expect(Math.abs(cardCenter - tickCenter)).toBeLessThan(2);
  });

  test('shows third-tier events and same-year groups only at the year level', async ({ page }) => {
    await page.goto('/');
    await goToYearLevel(page);

    await expect(page.locator('.spacetime-app')).toHaveAttribute('data-level', 'year');
    await expect(card(page, '875-1')).toBeAttached();
    await expect(card(page, '755-1')).toContainText('同年 4 件');
    await expect(page.locator('[data-year-toggle="755"]')).toBeVisible();
  });

  test('folds crowded cards into +N and zooms in until they separate', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '选朝代' }).click({ force: true });
    await page.getByRole('navigation', { name: '朝代索引' }).getByRole('button', { name: '唐', exact: true }).click();
    await expect(zoomStatus(page)).toHaveText('第 6 档');

    const badge = card(page, '755-1').locator('[data-fold-badge]');
    await expect(badge).toBeVisible();
    await expect(badge).toHaveAttribute('aria-label', /玄宗离开长安/);
    await expect(card(page, '756-1')).toBeHidden();

    await badge.click();
    await expect(card(page, '756-1')).toBeVisible();
    await expect(card(page, '756-1')).toBeInViewport();
    const [first, second] = await Promise.all([card(page, '755-1').boundingBox(), card(page, '756-1').boundingBox()]);
    expect((second?.y ?? 0)).toBeGreaterThanOrEqual((first?.y ?? 0) + (first?.height ?? 0));
  });

  test('never overlaps two visible cards at any zoom step', async ({ page }) => {
    // 只检查最终布局，关闭过渡动画以免测到移动中的位置。
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    for (let step = 1; step <= 16; step += 1) {
      if (step > 1) await zoomInButton(page).click();
      await expect(zoomStatus(page)).toHaveText(`第 ${step} 档`);
      await page.waitForTimeout(LAYOUT_SETTLE);
      const overlaps = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll<HTMLElement>('.event-node.primary')]
          .filter((node) => getComputedStyle(node).display !== 'none')
          .map((node) => ({ id: node.dataset.eventId, box: node.getBoundingClientRect() }))
          .sort((left, right) => left.box.top - right.box.top);
        return boxes.slice(1)
          .filter((item, index) => item.box.top < boxes[index].box.bottom - 1)
          .map((item, index) => `${boxes[index].id} / ${item.id}`);
      });
      expect(overlaps, `第 ${step} 档`).toEqual([]);
    }
  });

  test('draws prehistory compressed with a break mark at the overview level', async ({ page }) => {
    await page.goto('/');
    const share = await page.locator('[data-dynasty-band]').evaluateAll((bands) => {
      const boxes = bands.map((band) => band.getBoundingClientRect());
      return boxes[0].height / (boxes[boxes.length - 1].bottom - boxes[0].top);
    });

    expect(share).toBeGreaterThan(.06);
    expect(share).toBeLessThan(.09);
    await expect(page.locator('[data-axis-break]')).toBeVisible();
    await expect(page.locator('[data-axis-break]')).toContainText('史前段按 1:20 绘制');
  });

  test('switches levels with the level bar and the keyboard', async ({ page }) => {
    await page.goto('/');
    await goToYearLevel(page);
    await expect(levelButton(page, '年份')).toHaveAttribute('aria-pressed', 'true');

    await page.locator('body').press('-');
    await expect(zoomStatus(page)).toHaveText('第 11 档');
    await expect(levelButton(page, '朝代')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('body').press('+');
    await expect(zoomStatus(page)).toHaveText('第 12 档');
  });

  test('zooms with ctrl and the mouse wheel on desktop', async ({ page, isMobile }) => {
    test.skip(isMobile, '手机不接管捏合与滚轮缩放');
    await page.goto('/');
    await page.mouse.move(400, 400);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -200);
    await page.keyboard.up('Control');
    await expect(zoomStatus(page)).toHaveText('第 2 档');
  });

  test('keeps the viewport-centre year in place while zooming', async ({ page }) => {
    await page.goto('/');
    const year350 = page.locator('[data-year-tick="350"]');
    await year350.evaluate((tick) => tick.scrollIntoView({ block: 'center' }));
    await page.waitForFunction(() => {
      const bounds = document.querySelector<HTMLElement>('[data-year-tick="350"]')?.getBoundingClientRect();
      return bounds ? Math.abs(bounds.top - window.innerHeight / 2) < 80 : false;
    });

    await zoomInButton(page).click();
    await page.waitForTimeout(LAYOUT_SETTLE + 300);
    const distance = await year350.evaluate((tick) => Math.abs(tick.getBoundingClientRect().top - window.innerHeight / 2));
    expect(distance).toBeLessThan(80);
  });

  test('shows events immediately when reduced motion is requested', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await levelButton(page, '朝代').click();
    // 二级事件按朝代按需拉取：到唐代附近，等第一张二级卡片真正显示出来，再立刻检查它没有淡入过程。
    await scrollToCard(page, '755-1');
    const shown = '.event-node.primary[data-importance="2"]:not(.is-level-hidden):not(.is-folded):not(.is-offscreen)';
    await page.waitForSelector(shown, { state: 'attached' });
    const revealed = await page.evaluate((selector) => [...document.querySelectorAll<HTMLElement>(selector)]
      .some((node) => getComputedStyle(node).visibility === 'visible' && getComputedStyle(node).opacity === '1'), shown);
    expect(revealed).toBe(true);
  });
});

test.describe('同年脑图', () => {
  test('expands 755 into curved branches from the card-side control', async ({ page }) => {
    await page.goto('/');
    await goToYearLevel(page);
    const toggle = page.locator('[data-year-toggle="755"]');
    await expect(card(page, '755-2')).toBeHidden();
    await expect(toggle).toHaveText('+');

    await toggle.click();
    await expect(toggle).toHaveText('−');
    await expect(card(page, '755-2')).toContainText('颜真卿');
    await expect(card(page, '755-4')).toContainText('高仙芝');
    await expect(page.locator('[data-mindmap-branch^="755-"]')).toHaveCount(3);
    await expect(page.locator('[data-mindmap-branch="755-2"]')).toHaveAttribute('d', /^M /);
    const [primaryBox, siblingBox] = await Promise.all([card(page, '755-1').boundingBox(), card(page, '755-2').boundingBox()]);
    expect(siblingBox?.x).toBeGreaterThan(primaryBox?.x ?? 0);
    expect(siblingBox?.y).not.toBe(primaryBox?.y);
  });

  test('keeps an expanded root centred on its year tick', async ({ page }) => {
    await page.goto('/');
    await goToYearLevel(page);
    await page.locator('[data-year-toggle="755"]').click();
    await page.waitForTimeout(LAYOUT_SETTLE);

    const [root, tick] = await Promise.all([centerY(page, '[data-event-id="755-1"]'), centerY(page, '[data-year-tick="755"]')]);
    expect(Math.abs(root - tick)).toBeLessThan(2);
  });

  test('moves only later years when a group expands and restores them on collapse', async ({ page }) => {
    await page.goto('/');
    await goToYearLevel(page);
    const [earlierBefore, laterBefore] = await Promise.all([pageTop(page, '[data-year-tick="589"]'), pageTop(page, '[data-year-tick="756"]')]);

    await page.locator('[data-year-toggle="755"]').click();
    await page.waitForTimeout(LAYOUT_SETTLE);
    expect(await pageTop(page, '[data-year-tick="589"]')).toBeCloseTo(earlierBefore, 1);
    expect(await pageTop(page, '[data-year-tick="756"]')).toBeGreaterThan(laterBefore);

    await page.locator('[data-year-toggle="755"]').click();
    await page.waitForTimeout(LAYOUT_SETTLE);
    await expect(card(page, '755-2')).toBeHidden();
    await expect.poll(() => pageTop(page, '[data-year-tick="756"]')).toBeCloseTo(laterBefore, 1);
  });

  test('keeps adjacent 755 and 756 groups expanded independently', async ({ page }) => {
    await page.goto('/');
    await goToYearLevel(page);
    await page.locator('[data-year-toggle="755"]').click();
    await page.waitForTimeout(LAYOUT_SETTLE);
    const root755 = await pageTop(page, '[data-event-id="755-1"]');

    await expect(card(page, '756-1')).toContainText('同年 3 件');
    await page.locator('[data-year-toggle="756"]').click();
    await page.waitForTimeout(LAYOUT_SETTLE);
    await expect(card(page, '756-2')).toContainText('马嵬驿');
    await expect(card(page, '756-3')).toContainText('灵武');
    await expect(page.locator('[data-mindmap-branch^="755-"]')).toHaveCount(3);
    await expect(page.locator('[data-mindmap-branch^="756-"]')).toHaveCount(2);
    expect(Math.abs((await pageTop(page, '[data-event-id="755-1"]')) - root755)).toBeLessThan(8);

    await page.locator('[data-year-toggle="755"]').click();
    await expect(card(page, '755-2')).toBeHidden();
    await expect(card(page, '756-2')).toBeVisible();
  });

  test('collapses expanded groups when leaving the year level', async ({ page }) => {
    await page.goto('/');
    await goToYearLevel(page);
    await page.locator('[data-year-toggle="755"]').click();
    await expect(card(page, '755-2')).toBeVisible();

    await levelButton(page, '朝代').click();
    await expect(card(page, '755-2')).toBeHidden();
    await expect(page.locator('[data-year-toggle="755"]')).toHaveAttribute('aria-expanded', 'false');
  });

  test('goes to 755 and expands it from the explore hint', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('同年 4 件事件 · 军事、政治、社会', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '前往并展开' }).click();
    await expect(card(page, '755-2')).toBeVisible();
    await expect(card(page, '755-1')).toBeInViewport();
  });
});

test.describe('时间轴', () => {
  test('renders an accessible spacetime column with a chronology spine', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '山河岁时' })).toBeVisible();
    await expect(page.locator('[data-column]')).toBeVisible();
    await expect(page.locator('[data-chronology-spine]')).toBeVisible();
    await expect(page.locator('[data-year-tick="755"]')).toHaveCount(1);
  });

  test('shows every confirmed dynasty as a distinct spacetime-column segment', async ({ page }) => {
    await page.goto('/');
    const bands = page.locator('[data-dynasty-band]');
    const labels = page.locator('[data-dynasty-label] .dynasty-label');

    await expect(bands).toHaveCount(26);
    await expect(bands.first()).toHaveAttribute('data-dynasty-band', '远古');
    await expect(bands.last()).toHaveAttribute('data-dynasty-band', '中华人民共和国');
    await expect(labels.first()).toHaveText('远古');
    await expect(labels.last()).toHaveText('中华人民共和国');
    const heights = await bands.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height));
    expect(heights.every((height) => height >= 59)).toBe(true);
  });

  test('keeps dynasty names separate from the spacetime-column texture', async ({ page }) => {
    await page.goto('/');
    const label = page.locator('[data-dynasty-label="唐"] .dynasty-label');
    await expect(label).toHaveText('唐');
    const visualStyle = await label.evaluate((element) => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, fontWeight: Number(style.fontWeight) };
    });
    expect(visualStyle.background).not.toBe('rgba(0, 0, 0, 0)');
    expect(visualStyle.fontWeight).toBeGreaterThanOrEqual(600);
  });

  test('keeps dynasty labels outside the 3D column projection at high zoom', async ({ page }) => {
    await page.goto('/');
    for (let click = 0; click < 8; click += 1) await zoomInButton(page).click();
    const projection = await page.locator('[data-dynasty-label="北宋"]').evaluate((anchor) => {
      const label = anchor.querySelector<HTMLElement>('.dynasty-label');
      if (!label) throw new Error('Expected a dynasty label');
      return { isInside3DColumn: Boolean(anchor.closest('[data-column]')), ratio: label.getBoundingClientRect().width / label.offsetWidth };
    });
    expect(projection.isInside3DColumn).toBe(false);
    expect(projection.ratio).toBeGreaterThan(.9);
  });

  test('keeps a year tick aligned with its event card while zooming', async ({ page }) => {
    await page.goto('/');
    const offset = async () => (await centerY(page, '[data-event-id="755-1"]')) - (await centerY(page, '[data-year-tick="755"]'));
    expect(Math.abs(await offset())).toBeLessThan(2);
    await zoomInButton(page).click();
    await page.waitForTimeout(LAYOUT_SETTLE);
    expect(Math.abs(await offset())).toBeLessThan(2);
    await expect(zoomStatus(page)).toHaveText('第 2 档');
  });

  test('keeps the spacetime column covering the focused year at the highest zoom', async ({ page }) => {
    await page.goto('/');
    while (await zoomInButton(page).isEnabled()) await zoomInButton(page).click();
    await scrollToCard(page, '589-1');
    await page.waitForTimeout(LAYOUT_SETTLE);

    const columnContainsTick = await page.evaluate(() => {
      const column = document.querySelector<HTMLElement>('[data-column]');
      const tick = document.querySelector<HTMLElement>('[data-year-tick="589"]');
      if (!column || !tick) throw new Error('Expected a column and a 589-year tick');
      const columnBounds = column.getBoundingClientRect();
      const tickCenter = tick.getBoundingClientRect().top;
      const probe = document.elementFromPoint(columnBounds.left + columnBounds.width / 2, tickCenter);
      return columnBounds.top <= tickCenter && columnBounds.bottom >= tickCenter && probe?.closest('[data-column]') === column;
    });
    expect(columnContainsTick).toBe(true);
  });

  test('does not vertically scale the spacetime column on mobile layouts', async ({ page }) => {
    await page.goto('/');
    const scale = await page.locator('[data-column]').evaluate((column) => {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(column).transform);
      return { horizontal: matrix.m11, vertical: matrix.m22 };
    });
    expect(scale.horizontal).toBeGreaterThan(.9);
    expect(scale.vertical).toBeCloseTo(1, 3);
  });

  test('reveals an uneventful year label when the annual scale is fully expanded', async ({ page }) => {
    await page.goto('/');
    const label = page.locator('[data-year-tick="754"]').getByText('公元754年', { exact: true });
    await expect(label).toBeHidden();
    while (await zoomInButton(page).isEnabled()) await zoomInButton(page).click();
    await scrollToCard(page, '755-1');
    await expect(label).toBeVisible();
  });

  test('chooses label spacing from the local scale', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '选朝代' }).click({ force: true });
    await page.getByRole('navigation', { name: '朝代索引' }).getByRole('button', { name: '唐', exact: true }).click();
    await expect(page.locator('[data-year-tick="750"]').getByText('公元750年', { exact: true })).toBeVisible();
    await expect(page.locator('[data-year-tick="760"]').getByText('公元760年', { exact: true })).toBeHidden();
  });

  test('renders only the ticks near the viewport and follows scrolling', async ({ page }) => {
    await page.goto('/');
    while (await zoomInButton(page).isEnabled()) await zoomInButton(page).click();
    expect(await page.locator('[data-year-tick]').count()).toBeLessThan(1200);

    await scrollToCard(page, '1949-1');
    await expect(page.locator('[data-year-tick="1949"]')).toHaveCount(1);
    await expect(page.locator('[data-year-tick="1948"]').getByText('公元1948年', { exact: true })).toBeVisible();
    expect(await page.locator('[data-year-tick]').count()).toBeLessThan(1200);
  });

  test('keeps consecutive annual ticks and their event cards anchored together at yearly scale', async ({ page }) => {
    await page.goto('/');
    while (await zoomInButton(page).isEnabled()) await zoomInButton(page).click();
    await scrollToCard(page, '755-1');
    await page.waitForTimeout(LAYOUT_SETTLE);
    const [tick754, tick755, tick756, event755, event756] = await Promise.all([
      centerY(page, '[data-year-tick="754"]'), centerY(page, '[data-year-tick="755"]'), centerY(page, '[data-year-tick="756"]'),
      centerY(page, '[data-event-id="755-1"]'), centerY(page, '[data-event-id="756-1"]'),
    ]);
    expect(tick755 - tick754).toBeCloseTo(tick756 - tick755, 1);
    expect(event755 - tick755).toBeCloseTo(event756 - tick756, 0);
  });
});

test.describe('导航、筛选与搜索', () => {
  test('exposes every confirmed dynasty in the navigation index', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '选朝代' }).click({ force: true });
    const index = page.getByRole('navigation', { name: '朝代索引' });
    await expect(index).toBeVisible();
    await expect(index.getByRole('button', { name: '远古' })).toBeVisible();
    await expect(index.getByRole('button', { name: '中华人民共和国', exact: true })).toBeVisible();
  });

  test('zooms to a dynasty without opening its reading layer', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '选朝代' }).click({ force: true });
    await page.getByRole('navigation', { name: '朝代索引' }).getByRole('button', { name: '唐', exact: true }).click();

    await expect(zoomStatus(page)).toHaveText('第 6 档');
    await expect(page.locator('[data-dynasty-label="唐"] .dynasty-label')).toBeInViewport();
    await expect(page.getByRole('navigation', { name: '朝代索引' })).toBeHidden();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('filters plaques with multi-category OR semantics', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /^选类型/ }).click({ force: true });
    await page.getByRole('checkbox', { name: '军事' }).check();
    await expect(page.getByRole('button', { name: /安史之乱爆发/ })).toBeVisible();
    await expect(card(page, '618-1')).toHaveClass(/is-filtered-out/);
    await page.getByRole('checkbox', { name: '政治' }).check();
    await expect(card(page, '618-1')).not.toHaveClass(/is-filtered-out/);
    // 面板收起后，按钮上仍写着选了几类
    await page.keyboard.press('Escape');
    await expect(page.locator('.category-filter')).toBeHidden();
    await expect(page.locator('[data-filter-count]')).toHaveText('2');
  });

  test('only searches after explicit submission', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '搜索历史' }).click();
    await expect(page.getByRole('heading', { name: '搜索史事' })).toBeVisible();
    await page.getByRole('textbox', { name: '关键词' }).fill('安禄山');
    await expect(page.getByRole('button', { name: '安史之乱爆发' })).toHaveCount(1);
    await page.getByRole('button', { name: '搜索', exact: true }).click();
    await expect(page.getByRole('button', { name: '安史之乱爆发' })).toHaveCount(2);
  });

  test('lists title and people matches before the body text arrives, then adds body-only matches', async ({ page }) => {
    let releaseBody = () => {};
    const bodyHeld = new Promise<void>((resolve) => { releaseBody = resolve; });
    await page.route('**/data/search-body.json', async (route) => { await bodyHeld; await route.continue(); });
    const eraRequests: string[] = [];
    page.on('request', (request) => { if (/\/data\/era-\d+-text-/.test(request.url())) eraRequests.push(request.url()); });
    await page.goto('/');
    await page.getByRole('button', { name: '搜索历史' }).click();
    const results = page.locator('[data-search-results]');

    // 人名命中不等正文。
    await page.getByRole('textbox', { name: '关键词' }).fill('孙传庭');
    await page.getByRole('textbox', { name: '关键词' }).press('Enter');
    await expect(results.getByRole('button', { name: '孙传庭兵败潼关' })).toBeVisible();
    await expect(results).toContainText('正在搜索正文…');

    // 只在正文里出现的人名，正文到了以后列在「正文提及」下面。
    await page.getByRole('textbox', { name: '关键词' }).fill('顾君恩');
    await page.getByRole('textbox', { name: '关键词' }).press('Enter');
    releaseBody();
    await expect(results).toContainText('正文提及');
    await expect(results.getByRole('button', { name: '孙传庭兵败潼关' })).toBeVisible();
    await expect(results).not.toContainText('正在搜索正文…');
    // 检索不再逐个拉取各朝代的正文包。
    expect(eraRequests).toHaveLength(0);
  });

  test('accepts traditional characters and pinyin', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '搜索历史' }).click();
    const results = page.locator('[data-search-results]');
    const box = page.getByRole('textbox', { name: '关键词' });
    // 繁体转成简体再检索。
    await box.fill('安祿山');
    await box.press('Enter');
    await expect(results).toContainText('已按简体「安禄山」搜索');
    await expect(results.getByRole('button', { name: '安史之乱爆发' })).toBeVisible();
    // 拼音首字母先提示中文，点了按中文检索。
    await box.fill('zgl');
    await box.press('Enter');
    await results.getByRole('button', { name: /诸葛亮/ }).click();
    await expect(box).toHaveValue('诸葛亮');
    await expect(results.getByRole('button', { name: '诸葛亮卒于五丈原' })).toBeVisible();
  });

  test('opens a random event from the header button and from /?random', async ({ page }) => {
    await page.goto('/');
    // 页面脚本挂好之前点了没有反应：没开就再点。
    await expect(async () => {
      if (!(await page.locator('.reading-layer').isVisible())) await page.getByRole('button', { name: '随机一事' }).click({ timeout: 1_000 });
      await expect(page.locator('.reading-layer')).toBeVisible({ timeout: 1_500 });
    }).toPass();
    await expect(page).toHaveURL(/#-?\d+-/);
    await page.goto('/?random');
    await expect(page.locator('.reading-layer')).toBeVisible();
    await expect(page).not.toHaveURL(/random/);
  });

  test('keyboard shortcuts open search, the shortcut sheet and a random event', async ({ page }) => {
    await page.goto('/');
    // 页面脚本挂好之前按键没有反应：按了没开就再按。
    await expect(async () => {
      await page.locator('body').press('/');
      await expect(page.getByRole('heading', { name: '搜索史事' })).toBeVisible({ timeout: 500 });
    }).toPass();
    await expect(page.getByRole('textbox', { name: '关键词' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: '搜索史事' })).toBeHidden();
    await page.locator('body').press('?');
    await expect(page.getByRole('heading', { name: '快捷键' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('body').press('r');
    // 随机一事要先拉全部事件卡片，机器忙时多等一会儿。
    await expect(page.locator('.reading-layer')).toBeVisible({ timeout: 15000 });
  });

  test('shows the reigning emperor and era name', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-hint-reign]')).toHaveText('唐玄宗 · 天宝十四载');
    await page.goto('/#755-安史之乱爆发');
    await expect(page.locator('[data-reading-date]')).toContainText('唐玄宗天宝十四载');
    await page.goto('/e/755-安史之乱爆发/');
    await expect(page.locator('.ep-kicker')).toContainText('唐玄宗天宝十四载');
  });

  test('embed mode hides the site controls, opens the linked event and links back to the full site', async ({ page }) => {
    await page.goto('/?embed=1#755-安史之乱爆发');
    await expect(page.locator('html')).toHaveClass(/embed/);
    await expect(page.getByRole('button', { name: '搜索历史' })).toBeHidden();
    await expect(page.locator('.explore-hint')).toBeHidden();
    await expect(page.getByRole('dialog', { name: '事件详情' })).toBeVisible();
    await page.keyboard.press('Escape');
    const open = page.getByRole('link', { name: '在山河岁时中打开 ↗' });
    await open.hover();
    // 关掉阅读层后地址里的事件标记随之去掉，链接回到首页；任何时候都不带 embed 参数。
    await expect(open).not.toHaveAttribute('href', /embed/);
    await expect(open).toHaveAttribute('target', '_blank');
  });

  test('battle sandboxes are reachable from the reading layer and from search', async ({ page }) => {
    await page.goto('/#208-赤壁之战');
    const reading = page.getByRole('dialog', { name: '事件详情' });
    await expect(reading).toBeVisible();
    await expect(reading.getByRole('link', { name: /沙盘推演/ })).toHaveAttribute('href', /\/b\//);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '搜索历史' }).click();
    const box = page.getByRole('textbox', { name: '关键词' });
    await box.fill('赤壁');
    await box.press('Enter');
    await expect(page.locator('[data-search-results] .search-pages a', { hasText: '赤壁之战' })).toHaveAttribute('href', /\/b\//);
  });

  test('opens a search result at the year level and clears the category filter', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /^选类型/ }).click({ force: true });
    await page.getByRole('checkbox', { name: '文化' }).check();
    await page.getByRole('button', { name: '搜索历史' }).click();
    await page.getByRole('textbox', { name: '关键词' }).fill('马嵬驿');
    await page.getByRole('textbox', { name: '关键词' }).press('Enter');
    await page.locator('[data-search-results]').getByRole('button', { name: '马嵬驿兵变' }).click();

    await expect(page.getByRole('dialog', { name: '事件详情' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '马嵬驿兵变' })).toBeVisible();
    await expect(page.locator('.spacetime-app')).toHaveAttribute('data-level', 'year');
    await expect(card(page, '756-2')).toHaveClass(/is-year-expanded/);
    // 点到别处时筛选面板已经收起：看勾选是否清空、按钮上的数字是否去掉
    await expect(page.locator('.category-filter input:checked')).toHaveCount(0);
    await expect(page.locator('[data-filter-count]')).toBeHidden();
  });
});

test.describe('人物线', () => {
  const byTitle = (page: Page, title: string) => page.locator(`.event-node[data-title="${title}"]`);

  test('opens a person timeline from the reading layer, jumps to an event and filters the column', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /安史之乱爆发/ }).click();
    await page.getByRole('button', { name: '查看唐玄宗的人物线' }).click();

    const timeline = page.getByRole('dialog', { name: '人物线' });
    await expect(timeline.getByRole('heading', { name: '唐玄宗' })).toBeVisible();
    await expect(timeline).toContainText(/共 \d+ 件 · 公元\d+年 至 公元\d+年/);
    await expect(timeline.getByRole('button', { name: /安史之乱爆发/ })).toHaveAttribute('aria-current', 'true');
    // 按时间排列：先天年间诛太平公主在安史之乱之前。
    const titles = await timeline.locator('.person-events button > span:last-child').allTextContents();
    expect(titles.indexOf('诛除太平公主')).toBeLessThan(titles.indexOf('安史之乱爆发'));

    await timeline.getByRole('button', { name: /诛除太平公主/ }).click();
    await expect(timeline).toBeHidden();
    await expect(page.getByRole('heading', { name: '诛除太平公主' })).toBeVisible();

    await page.getByRole('button', { name: '查看唐玄宗的人物线' }).click();
    await timeline.getByRole('button', { name: '在时空柱上只看此人' }).click();
    await expect(page.locator('[data-person-filter]')).toContainText('只看：唐玄宗');
    await expect(byTitle(page, '安史之乱爆发')).not.toHaveClass(/is-filtered-out/);
    await expect(page.locator('[data-event-id="618-1"]')).toHaveClass(/is-filtered-out/);

    await page.getByRole('button', { name: '取消只看此人' }).click();
    await expect(page.locator('[data-person-filter]')).toBeHidden();
    await expect(page.locator('[data-event-id="618-1"]')).not.toHaveClass(/is-filtered-out/);
  });
});

test.describe('人物别名', () => {
  test('merges a personal name and a temple name into one person timeline', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '搜索历史' }).click();
    await page.getByRole('textbox', { name: '关键词' }).fill('虎牢之战');
    await page.getByRole('textbox', { name: '关键词' }).press('Enter');
    await page.locator('[data-search-results]').getByRole('button', { name: '虎牢之战', exact: true }).click();
    await page.getByRole('button', { name: '查看李世民的人物线' }).click();

    const timeline = page.getByRole('dialog', { name: '人物线' });
    await expect(timeline.getByRole('heading', { name: '唐太宗' })).toBeVisible();
    await expect(timeline).toContainText('又作李世民');
    // 写作「李世民」的虎牢之战和写作「唐太宗」的太宗并省州县都在同一条人物线上。
    await expect(timeline.getByRole('button', { name: /虎牢之战/ })).toBeVisible();
    await expect(timeline.getByRole('button', { name: /太宗并省州县分十道/ })).toBeVisible();

    await timeline.getByRole('button', { name: '在时空柱上只看此人' }).click();
    await expect(page.locator('[data-person-filter]')).toContainText('只看：唐太宗');
  });
});

test.describe('每件事一个链接', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('opens the event named in the address and keeps the address in step with the reading layer', async ({ page }) => {
    await page.goto(`/#${encodeURIComponent('1911-武昌起义')}`);
    await expect(page.getByRole('heading', { name: '武昌起义' })).toBeVisible();
    await expect(page).toHaveTitle('武昌起义 · 山河岁时');
    await expect(page.locator('[data-hint-title]')).toHaveText('当前：清·1911 年');

    // 每件事都有单独页面：显示「查看全貌」，复制的是事件页地址。
    await expect(page.getByRole('link', { name: '查看全貌 →' })).toBeVisible();
    await page.getByRole('button', { name: '复制本事链接' }).click();
    await expect(page.locator('[data-reading-share-status]')).toHaveText('链接已复制');
    expect(decodeURIComponent(await page.evaluate(() => navigator.clipboard.readText()))).toMatch(/\/e\/1911-武昌起义\/$/);

    await page.getByRole('button', { name: '关闭事件详情' }).click();
    await expect(page.getByRole('dialog', { name: '事件详情' })).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
    await expect(page).toHaveTitle('山河岁时 · 中国历史时间轴与历史地图');

    // 从时空柱上再打开它，地址又带上事件 id。
    await page.locator('[data-event-id="1911-1"] [data-event-action]').click();
    await expect.poll(() => decodeURIComponent(page.url())).toMatch(/#1911-武昌起义$/);
  });

  test('records each opened event in the browser history so back and forward walk through them', async ({ page }) => {
    const heading = (name: string) => page.getByRole('dialog', { name: '事件详情' }).getByRole('heading', { name });
    // 前进、后退后要重新拉数据、排版，整套测试一起跑时手机模拟较慢，放宽等待。
    const settled = { timeout: 12_000 };
    const address = () => decodeURIComponent(page.url());
    await page.goto('/');
    await page.getByRole('button', { name: /安史之乱爆发/ }).click();
    await expect.poll(address).toMatch(/#755-安史之乱爆发$/);
    // 从前因跳到另一件事：中间那一下关闭不记历史。
    await page.locator('[data-reading-links]').getByRole('button', { name: /李林甫去世/ }).click();
    await expect(heading('李林甫去世')).toBeVisible(settled);
    await expect.poll(address).toMatch(/#752-李林甫去世$/);

    await page.goBack();
    await expect(heading('安史之乱爆发')).toBeVisible(settled);
    await expect.poll(address).toMatch(/#755-安史之乱爆发$/);
    await page.goBack();
    await expect(page.getByRole('dialog', { name: '事件详情' })).toBeHidden(settled);
    await expect.poll(address).toMatch(/\/$/);
    await page.goForward();
    await expect(heading('安史之乱爆发')).toBeVisible(settled);
  });

  test('pages through same-year events without adding history entries', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /安史之乱爆发/ }).click();
    await page.getByRole('button', { name: '下一件同年同类事件' }).click();
    await expect.poll(() => decodeURIComponent(page.url())).not.toMatch(/#755-安史之乱爆发$/);
    // 翻页只替换地址：返回一次就回到打开事件之前。
    await page.goBack();
    await expect(page.getByRole('dialog', { name: '事件详情' })).toBeHidden();
  });

  test('still opens old links that use the year and order, and upgrades the address', async ({ page }) => {
    await page.goto('/#755-1');
    await expect(page.getByRole('heading', { name: '安史之乱爆发' })).toBeVisible();
    await expect.poll(() => decodeURIComponent(page.url())).toMatch(/#755-安史之乱爆发$/);
  });
});

test.describe('前因后果', () => {
  test('lists causes and effects in the reading layer and jumps between them', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /安史之乱爆发/ }).click();
    const links = page.locator('[data-reading-links]');
    await expect(links).toBeVisible();
    const causes = links.locator('.reading-link-row').filter({ hasText: '前因' });
    await expect(causes.getByRole('button', { name: /李林甫去世/ })).toBeVisible();
    await expect(links.locator('.reading-link-row').filter({ hasText: '后果' }).getByRole('button', { name: /玄宗离开长安/ })).toBeVisible();

    // 跳到前因；它的「后果」由前因反推，指回安史之乱。
    await causes.getByRole('button', { name: /李林甫去世/ }).click();
    await expect(page.getByRole('heading', { name: '李林甫去世' })).toBeVisible();
    await links.getByRole('button', { name: /安史之乱爆发/ }).click();
    await expect(page.getByRole('heading', { name: '安史之乱爆发' })).toBeVisible();
  });
});

test.describe('详情抽屉', () => {
  test('opens an event reading layer from a column plaque', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /安史之乱爆发/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('heading', { name: '安史之乱爆发' })).toBeVisible();
  });

  test('slides an event detail drawer in and out from the right', async ({ page }) => {
    await page.goto('/');
    const drawer = page.getByRole('dialog');
    const translateX = () => drawer.evaluate((element) => new DOMMatrixReadOnly(getComputedStyle(element).transform).m41);
    // 在页面里逐帧记下抽屉的横向位移：不依赖测试端的等待时长，只看动画确实滑过。
    const recordSlide = () => page.evaluate(() => {
      const element = document.querySelector('.reading-layer') as HTMLElement;
      const samples: number[] = [];
      (window as unknown as { __slide: number[] }).__slide = samples;
      const started = performance.now();
      const tick = () => {
        if (element.matches('[open]')) samples.push(new DOMMatrixReadOnly(getComputedStyle(element).transform).m41);
        if (performance.now() - started < 600) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const maxSlide = () => page.evaluate(() => Math.max(0, ...(window as unknown as { __slide: number[] }).__slide));

    await recordSlide();
    await page.getByRole('button', { name: /安史之乱爆发/ }).click();
    await page.waitForTimeout(650);
    expect(await maxSlide()).toBeGreaterThan(10);
    expect(Math.abs(await translateX())).toBeLessThan(1);

    await recordSlide();
    await page.getByRole('button', { name: '关闭事件详情' }).click();
    await page.waitForTimeout(40);
    await expect(drawer).toBeVisible();
    await page.waitForTimeout(610);
    await expect(drawer).toBeHidden();
    expect(await maxSlide()).toBeGreaterThan(10);
  });

  test('uses a half-screen desktop drawer and a full-screen mobile drawer against the right edge', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /安史之乱爆发/ }).click();
    await page.waitForTimeout(320);
    const dimensions = await page.getByRole('dialog').evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return { width: bounds.width, height: bounds.height, right: bounds.right, viewportWidth: window.innerWidth, viewportHeight: window.innerHeight };
    });
    const expectedWidth = dimensions.viewportWidth <= 600 ? dimensions.viewportWidth : dimensions.viewportWidth / 2;
    expect(Math.abs(dimensions.width - expectedWidth)).toBeLessThan(1);
    expect(Math.abs(dimensions.height - dimensions.viewportHeight)).toBeLessThan(1);
    expect(Math.abs(dimensions.viewportWidth - dimensions.right)).toBeLessThan(1);
  });
});

test.describe('探索提示', () => {
  test('keeps the explore hint in step with the focused year', async ({ page }) => {
    await page.goto('/');
    const hint = page.getByRole('complementary', { name: '探索提示' });
    await expect(hint).toContainText('从唐·755 年开始');

    await page.locator('[data-dynasty-toggle]').click({ force: true });
    await page.getByRole('navigation', { name: '朝代索引' }).getByRole('button', { name: '唐', exact: true }).click();
    await expect(page.locator('.year-tick.current')).toHaveAttribute('data-year-tick', '618');
    await expect(hint).toContainText('当前：唐·618 年');
    await expect(hint).not.toContainText('755');
  });
});
