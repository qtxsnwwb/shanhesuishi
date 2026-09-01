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

test('expands the 755 mind map from the card-side plus control', async ({ page }) => {
  await page.goto('/');
  const toggle = page.locator('[data-year-toggle="755"]');
  const primary = page.locator('[data-event-id="755-1"]');
  const sibling = page.locator('[data-event-id="755-2"]');
  await expect(sibling).toBeHidden();

  await expect(toggle).toHaveText('+');
  await toggle.click();
  await expect(toggle).toHaveText('−');
  await expect(sibling).toBeVisible();
  await expect(sibling).toContainText('颜真卿');
  await expect(sibling).toHaveClass(/is-year-expanded/);
  const [primaryBox, siblingBox] = await Promise.all([
    primary.boundingBox(),
    sibling.boundingBox(),
  ]);
  expect(siblingBox?.x).toBeGreaterThan(primaryBox?.x ?? 0);
});

test('keeps an expanded event root centered on its year tick', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-year-toggle="755"]').click();
  await page.waitForTimeout(350);

  const centers = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('[data-event-id="755-1"]');
    const tick = document.querySelector<HTMLElement>('[data-year-tick="755"]');
    if (!root || !tick) throw new Error('Expected the expanded 755 event and its tick');
    const rootBox = root.getBoundingClientRect();
    const tickBox = tick.getBoundingClientRect();
    return {
      root: rootBox.top + rootBox.height / 2,
      tick: tickBox.top + tickBox.height / 2,
    };
  });

  expect(Math.abs(centers.root - centers.tick)).toBeLessThan(2);
});
test('expands 755 into curved XMind branches without moving earlier years', async ({ page }) => {
  await page.goto('/');
  const primary = page.locator('[data-event-id="755-1"]');
  const sibling = page.locator('[data-event-id="755-2"]');
  const earlierTick = page.locator('[data-year-tick="589"]');
  const laterTick = page.locator('[data-year-tick="756"]');
  const top = (locator: typeof laterTick) => locator.evaluate((node) => node.getBoundingClientRect().top + window.scrollY);
  const [earlierBefore, laterBefore] = await Promise.all([top(earlierTick), top(laterTick)]);

  await page.locator('[data-year-toggle="755"]').click();
  await page.waitForTimeout(320);

  await expect(page.locator('[data-mindmap-layer]')).toBeVisible();
  await expect(page.locator('[data-mindmap-branch="755-2"]')).toHaveAttribute('d', /^M /);
  const [primaryBox, siblingBox, earlierAfter, laterAfter] = await Promise.all([
    primary.boundingBox(), sibling.boundingBox(), top(earlierTick), top(laterTick),
  ]);
  expect(siblingBox?.x).toBeGreaterThan(primaryBox?.x ?? 0);
  expect(siblingBox?.y).not.toBe(primaryBox?.y);
  expect(earlierAfter).toBeCloseTo(earlierBefore, 1);
  expect(laterAfter).toBeGreaterThan(laterBefore);

  await page.locator('[data-year-toggle="755"]').click();
  await page.waitForTimeout(320);
  await expect(sibling).toBeHidden();
  await expect.poll(() => top(laterTick)).toBeCloseTo(laterBefore, 1);
});

test('renders all four 755 events as three XMind branches', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-event-id="755-1"]')).toContainText('同年 4 件');

  await page.locator('[data-year-toggle="755"]').click();

  await expect(page.locator('[data-event-id="755-3"]')).toContainText('封常清');
  await expect(page.locator('[data-event-id="755-4"]')).toContainText('高仙芝');
  await expect(page.locator('[data-mindmap-branch^="755-"]')).toHaveCount(3);
});

test('keeps adjacent 755 and 756 groups expanded independently', async ({ page }) => {
  await page.goto('/');
  const root755 = page.locator('[data-event-id="755-1"]');
  const root756 = page.locator('[data-event-id="756-1"]');
  const laterTick = page.locator('[data-year-tick="907"]');
  const top = (locator: typeof laterTick) => locator.evaluate((node) => node.getBoundingClientRect().top + window.scrollY);

  await expect(root756).toContainText('同年 3 件');
  const before = await top(laterTick);
  await page.locator('[data-year-toggle="755"]').click();
  await page.waitForTimeout(320);
  const after755 = await top(laterTick);
  const root755AfterFirst = await top(root755);

  await page.locator('[data-year-toggle="756"]').click();
  await page.waitForTimeout(320);
  await expect(page.locator('[data-event-id="756-2"]')).toContainText('马嵬驿');
  await expect(page.locator('[data-event-id="756-3"]')).toContainText('灵武');
  await expect(page.locator('[data-mindmap-branch^="755-"]')).toHaveCount(3);
  await expect(page.locator('[data-mindmap-branch^="756-"]')).toHaveCount(2);
  expect(await top(laterTick)).toBeGreaterThan(after755);
  expect(Math.abs((await top(root755)) - root755AfterFirst)).toBeLessThan(8);

  await page.locator('[data-year-toggle="755"]').click();
  await page.waitForTimeout(320);
  await expect(page.locator('[data-event-id="755-2"]')).toBeHidden();
  await expect(page.locator('[data-event-id="756-2"]')).toBeVisible();
  expect(await top(laterTick)).toBeGreaterThan(before);
});

test('moves the following year together with its tick when a group expands', async ({ page }) => {
  await page.goto('/');
  const tick756 = page.locator('[data-year-tick="756"]');
  const card756 = page.locator('[data-event-id="756-1"]');
  const pageTop = (locator: typeof tick756) => locator.evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
  const before = await Promise.all([pageTop(tick756), pageTop(card756)]);

  await page.locator('[data-year-toggle="755"]').click();
  await page.waitForTimeout(350);
  const after = await Promise.all([pageTop(tick756), pageTop(card756)]);
  expect(after[0]).toBeGreaterThan(before[0]);
  expect(after[1]).toBeGreaterThan(before[1]);
});

test('makes a same-year group and all event categories discoverable', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '前往并展开' })).toBeVisible();
  await expect(page.getByText('同年 4 件事件 · 军事、政治、社会', { exact: true })).toBeVisible();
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
  await expect(page.getByRole('heading', { name: '检索史事' })).toBeVisible();
  await expect(page.getByText('事件、人物与朝代，均可检索。', { exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: '关键词' }).fill('安禄山');
  await expect(page.getByRole('button', { name: '安史之乱爆发' })).toHaveCount(1);
  await page.getByRole('button', { name: '检索' }).click();
  await expect(page.getByRole('button', { name: '安史之乱爆发' })).toHaveCount(2);
});
test('shows every confirmed dynasty as a distinct spacetime-column segment', async ({ page }) => {
  await page.goto('/');
  const bands = page.locator('[data-dynasty-band]');

  await expect(bands).toHaveCount(26);
  await expect(bands.first()).toHaveText('远古');
  await expect(bands.last()).toHaveText('中华人民共和国');
  const bounds = await bands.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect()));
  expect(bounds.every((band) => band.height > 0)).toBe(true);
});

test('keeps dynasty names separate from the spacetime-column texture', async ({ page }) => {
  await page.goto('/');
  const label = page.locator('[data-dynasty-label="唐"] .dynasty-label');

  await expect(label).toHaveText('唐');
  await expect(label).toBeVisible();
  const visualStyle = await label.evaluate((element) => {
    const style = getComputedStyle(element);
    return { background: style.backgroundColor, color: style.color, fontWeight: Number(style.fontWeight) };
  });

  expect(visualStyle.background).not.toBe('rgba(0, 0, 0, 0)');
  expect(visualStyle.color).not.toBe('rgba(0, 0, 0, 0)');
  expect(visualStyle.fontWeight).toBeGreaterThanOrEqual(600);
});

test('keeps dynasty labels outside the 3D column projection at high zoom', async ({ page }) => {
  await page.goto('/');
  const zoomIn = page.getByRole('button', { name: '放大时间轴' });

  for (let click = 0; click < 8; click += 1) await zoomIn.click();

  const projection = await page.locator('[data-dynasty-label="北宋"]').evaluate((anchor) => {
    const label = anchor.querySelector<HTMLElement>('.dynasty-label');
    if (!label) throw new Error('Expected a dynasty label');
    const bounds = label.getBoundingClientRect();
    return {
      isInside3DColumn: Boolean(anchor.closest('[data-column]')),
      projectedWidthRatio: bounds.width / label.offsetWidth,
    };
  });

  expect(projection.isInside3DColumn).toBe(false);
  expect(projection.projectedWidthRatio).toBeGreaterThan(.9);
});

test('zooms the time axis while keeping a year tick aligned with its event', async ({ page }) => {
  await page.goto('/');
  const positions = async () => page.evaluate(() => {
    const tick = document.querySelector<HTMLElement>('[data-year-tick="755"]');
    const event = document.querySelector<HTMLElement>('[data-event-id="755-1"]');
    if (!tick || !event) throw new Error('Expected 755 timeline markers');
    return { tick: tick.getBoundingClientRect().top, event: event.getBoundingClientRect().top };
  });

  const before = await positions();
  await page.getByRole('button', { name: '放大时间轴' }).click();
  await page.waitForTimeout(350);
  const after = await positions();

  expect(after.event).toBeGreaterThan(before.event + 10);
  expect(after.tick - after.event).toBeCloseTo(before.tick - before.event, 1);
  await expect(page.getByRole('status', { name: '时间轴缩放比例' })).toHaveText('105%');
});
test('keeps the current year in view when zooming the timeline', async ({ page }) => {
  await page.goto('/');
  const zoomIn = page.getByRole('button', { name: '放大时间轴' });
  const year350 = page.locator('[data-year-tick="350"]');

  await year350.evaluate((tick) => tick.scrollIntoView({ block: 'center' }));
  await page.waitForFunction(() => {
    const tick = document.querySelector<HTMLElement>('[data-year-tick="350"]');
    if (!tick) return false;
    const bounds = tick.getBoundingClientRect();
    return Math.abs(bounds.top + bounds.height / 2 - window.innerHeight / 2) < 80;
  });

  await zoomIn.click();
  await page.waitForTimeout(350);

  const distanceFromViewportCenter = await year350.evaluate((tick) => {
    const bounds = tick.getBoundingClientRect();
    return Math.abs(bounds.top + bounds.height / 2 - window.innerHeight / 2);
  });
  expect(distanceFromViewportCenter).toBeLessThan(80);
});

test('keeps the spacetime column covering the focused year at the highest zoom', async ({ page }) => {
  await page.goto('/');
  const zoomIn = page.getByRole('button', { name: '放大时间轴' });

  while (await zoomIn.isEnabled()) await zoomIn.click();
  await page.locator('[data-year-tick="350"]').evaluate((tick) => tick.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(350);

  const columnContainsTick = await page.evaluate(() => {
    const column = document.querySelector<HTMLElement>('[data-column]');
    const tick = document.querySelector<HTMLElement>('[data-year-tick="350"]');
    if (!column || !tick) throw new Error('Expected a column and a 350-year tick');
    const columnBounds = column.getBoundingClientRect();
    const tickBounds = tick.getBoundingClientRect();
    const tickCenter = tickBounds.top + tickBounds.height / 2;
    const visualProbe = document.elementFromPoint(columnBounds.left + columnBounds.width / 2, tickCenter);
    return columnBounds.top <= tickCenter
      && columnBounds.bottom >= tickCenter
      && visualProbe?.closest('[data-column]') === column;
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
  const year754 = page.locator('[data-year-tick="754"]');

  await expect(year754).toHaveCount(1);
  await expect(year754.getByText('公元754年', { exact: true })).toBeHidden();
  const zoomIn = page.getByRole('button', { name: '放大时间轴' });
  while (await zoomIn.isEnabled()) await zoomIn.click();
  await expect(year754.getByText('公元754年', { exact: true })).toBeVisible();
});

test('keeps annual labels readable at the intermediate zoom level', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: '放大时间轴' }).click();

  await expect(page.locator('[data-year-tick="760"]').getByText('公元760年', { exact: true })).toBeHidden();
  await expect(page.locator('[data-year-tick="800"]').getByText('公元800年', { exact: true })).toBeVisible();
});

test('updates the annual tick window while manually exploring later years', async ({ page }) => {
  await page.goto('/');

  await page.locator('[data-event-id="1949-1"]').evaluate((event) => {
    event.scrollIntoView({ block: 'center' });
  });

  await expect(page.locator('[data-year-tick="1949"]')).toHaveCount(1);
});

test('keeps every annual tick mounted while zooming the timeline', async ({ page }) => {
  await page.goto('/');
  const scene = page.locator('.column-scene');
  const expectedTickCount = await scene.evaluate((element) => {
    return Number(element.dataset.timelineEnd) - Number(element.dataset.timelineStart) + 1;
  });
  const year350 = page.locator('[data-year-tick="350"]');

  await expect(page.locator('[data-year-tick]')).toHaveCount(expectedTickCount);
  await page.getByRole('button', { name: '放大时间轴' }).click();
  await expect(year350).toHaveCount(1);
  await expect(page.locator('[data-year-tick]')).toHaveCount(expectedTickCount);
});
test('keeps consecutive annual ticks and their event cards anchored together at yearly scale', async ({ page }) => {
  await page.goto('/');
  const zoomIn = page.getByRole('button', { name: '放大时间轴' });
  while (await zoomIn.isEnabled()) await zoomIn.click();
  await page.waitForTimeout(350);
  const positions = await page.evaluate(() => {
    const top = (selector: string) => {
      const element = document.querySelector<HTMLElement>(selector);
      if (!element) throw new Error(`Expected ${selector}`);
      return element.getBoundingClientRect().top;
    };
    return {
      tick754: top('[data-year-tick="754"]'), tick755: top('[data-year-tick="755"]'), tick756: top('[data-year-tick="756"]'),
      event755: top('[data-event-id="755-1"]'), event756: top('[data-event-id="756-1"]'),
    };
  });

  expect(positions.tick755 - positions.tick754).toBeCloseTo(positions.tick756 - positions.tick755, 1);
  expect(positions.event755 - positions.tick755).toBeCloseTo(positions.event756 - positions.tick756, 1);
});

test('exposes every confirmed dynasty in the navigation index', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '朝代' }).click({ force: true });
  await expect(page.getByRole('navigation', { name: '朝代索引' })).toBeVisible();
  await expect(page.getByRole('button', { name: '远古' })).toBeVisible();
  await expect(page.getByRole('button', { name: '中华人民共和国', exact: true })).toBeVisible();
});

test('scrolls to a dynasty first event without opening its reading layer', async ({ page }) => {
  await page.goto('/');
  const firstTangEvent = page.locator('[data-event-id][data-dynasty="唐"]').first();

  await page.getByRole('button', { name: '朝代' }).click({ force: true });
  await page.getByRole('button', { name: '唐', exact: true }).click();

  await page.waitForFunction(() => {
    const target = document.querySelector<HTMLElement>('[data-event-id][data-dynasty="唐"]');
    if (!target) return false;
    const bounds = target.getBoundingClientRect();
    return Math.abs(bounds.top + bounds.height / 2 - window.innerHeight / 2) < 100;
  });
  await expect(firstTangEvent).toBeVisible();
  await expect(page.getByRole('navigation', { name: '朝代索引' })).toBeHidden();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('slides an event detail drawer in and out from the right', async ({ page }) => {
  await page.goto('/');
  const drawer = page.getByRole('dialog');
  const translateX = () => drawer.evaluate((element) => new DOMMatrixReadOnly(getComputedStyle(element).transform).m41);

  await page.getByRole('button', { name: /安史之乱爆发/ }).click();
  await page.waitForTimeout(40);
  expect(await translateX()).toBeGreaterThan(10);
  await page.waitForTimeout(320);
  expect(Math.abs(await translateX())).toBeLessThan(1);

  await page.getByRole('button', { name: '关闭事件详情' }).click();
  await page.waitForTimeout(40);
  await expect(drawer).toBeVisible();
  expect(await translateX()).toBeGreaterThan(10);
  await page.waitForTimeout(320);
  await expect(drawer).toBeHidden();
});
test('rests the event detail drawer against the right viewport edge', async ({ page }) => {
  await page.goto('/');
  const drawer = page.getByRole('dialog');

  await page.getByRole('button', { name: /安史之乱爆发/ }).click();
  await page.waitForTimeout(320);
  const rightOffset = await drawer.evaluate((element) => window.innerWidth - element.getBoundingClientRect().right);

  expect(Math.abs(rightOffset)).toBeLessThan(1);
});
test('uses a half-screen desktop drawer and a full-screen mobile drawer', async ({ page }) => {
  await page.goto('/');
  const drawer = page.getByRole('dialog');

  await page.getByRole('button', { name: /安史之乱爆发/ }).click();
  await page.waitForTimeout(320);
  const dimensions = await drawer.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return { width: bounds.width, height: bounds.height, viewportWidth: window.innerWidth, viewportHeight: window.innerHeight };
  });
  const expectedWidth = dimensions.viewportWidth <= 600 ? dimensions.viewportWidth : dimensions.viewportWidth / 2;

  expect(Math.abs(dimensions.width - expectedWidth)).toBeLessThan(1);
  expect(Math.abs(dimensions.height - dimensions.viewportHeight)).toBeLessThan(1);
});
