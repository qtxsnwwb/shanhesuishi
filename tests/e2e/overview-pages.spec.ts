import { expect, test } from '@playwright/test';

const path = (prefix: string, name: string) => `/${prefix}/${encodeURIComponent(name)}/`;
const decodedHref = async (locator: import('@playwright/test').Locator) => decodeURIComponent((await locator.getAttribute('href')) ?? '');

test.describe('人物页', () => {
  test('shows a life, footprints and companions, with aliases merged', async ({ page }) => {
    await page.goto(path('p', '唐玄宗'));
    await expect(page.getByRole('heading', { level: 1, name: '唐玄宗' })).toBeVisible();
    await expect(page.locator('.ep-meta')).toContainText('李隆基');
    expect(await decodedHref(page.locator('.pp-life').getByRole('link', { name: '安史之乱爆发' }))).toBe('/e/755-安史之乱爆发/');
    await expect(page.locator('.pp-people')).toContainText('高力士');
    await expect(page.locator('.ep-map text', { hasText: '长安' }).first()).toBeVisible({ timeout: 15_000 });
  });

  test('is linked from the event page and from the person timeline in the column', async ({ page }) => {
    await page.goto(path('e', '755-安史之乱爆发'));
    expect(await decodedHref(page.locator('.ep-person-head').getByRole('link', { name: '安禄山', exact: true }))).toBe('/p/安禄山/');

    await page.goto('/');
    await page.getByRole('button', { name: /安史之乱爆发/ }).click();
    await page.getByRole('button', { name: '查看唐玄宗的人物线' }).click();
    const link = page.getByRole('dialog', { name: '人物线' }).getByRole('link', { name: '人物页 →' });
    await expect(link).toBeVisible();
    expect(await decodedHref(link)).toBe('/p/唐玄宗/');
  });
});

test.describe('人物页与时空柱联动', () => {
  test('person page opens the column filtered to that person, and the filter lives in the address', async ({ page }) => {
    await page.goto(path('p', '唐玄宗'));
    await page.getByRole('link', { name: '在时空柱上只看此人 →' }).click();
    await expect(page.locator('[data-person-filter]')).toContainText('只看：唐玄宗');
    await expect(page.locator('.event-node[data-title="安史之乱爆发"]')).not.toHaveClass(/is-filtered-out/);
    await expect(page.locator('[data-event-id="618-1"]')).toHaveClass(/is-filtered-out/);
    expect(decodeURIComponent(page.url())).toContain('person=唐玄宗');

    await page.getByRole('button', { name: '取消只看此人' }).click();
    await expect.poll(() => decodeURIComponent(page.url())).not.toContain('person=');
  });

  test('an alias in the address resolves to the same person', async ({ page }) => {
    await page.goto(`/?person=${encodeURIComponent('李世民')}`);
    await expect(page.locator('[data-person-filter]')).toContainText('只看：唐太宗');
  });
});

test.describe('朝代页', () => {
  test('shows the rhythm, key events, figures and neighbouring dynasties', async ({ page }) => {
    await page.goto(path('d', '唐'));
    await expect(page.getByRole('heading', { level: 1, name: '唐' })).toBeVisible();
    expect(await page.locator('.dp-bin').count()).toBeGreaterThan(20);
    await expect(page.locator('.pp-life').getByRole('link', { name: '安史之乱爆发' })).toBeVisible();
    expect(await decodedHref(page.locator('.pp-people').getByRole('link', { name: '唐玄宗' }).first())).toBe('/p/唐玄宗/');
    expect(await decodedHref(page.getByRole('link', { name: /下一朝：五代/ }))).toBe('/d/五代/');
    await expect(page.locator('.dp-maps svg text').first()).toBeVisible({ timeout: 15_000 });
  });

  test('is reachable from the dynasty index in the column', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '选朝代' }).click({ force: true });
    const index = page.getByRole('navigation', { name: '朝代索引' });
    const link = index.getByRole('link', { name: '唐朝代总览' });
    expect(await decodedHref(link)).toBe('/d/唐/');
    await expect(index.getByRole('link', { name: '看朝代长卷 →' })).toBeVisible();
    await link.click();
    await expect(page.getByRole('heading', { level: 1, name: '唐' })).toBeVisible();
  });
});

test.describe('专题与目录', () => {
  test('theme page strings events across dynasties and links back to them', async ({ page }) => {
    await page.goto(path('t', '科举与选官'));
    await expect(page.getByRole('heading', { level: 1, name: '科举与选官' })).toBeVisible();
    expect(await decodedHref(page.locator('.tp-events').getByRole('link', { name: '废除科举制度' }))).toBe('/e/1905-废除科举制度/');
    expect(await decodedHref(page.locator('.tp-group h3').getByRole('link', { name: '北宋' }))).toBe('/d/北宋/');
  });

  test('the catalog opens on the home page and leads straight to each section', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: '目录', exact: true });
    const panel = page.getByRole('navigation', { name: '目录' });
    await expect(panel).toBeHidden();
    await toggle.click();
    await expect(panel).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const links: Array<[string, string]> = [['军事', '/military/'], ['人物', '/gallery/'], ['朝代', '/catalog/#dynasties'], ['山河变迁', '/r/'], ['专题', '/catalog/#themes'], ['地点', '/catalog/#places'], ['人物对比', '/compare/'], ['舆图小试', '/quiz/']];
    for (const [name, href] of links) await expect(panel.locator('li a').filter({ has: page.getByText(name, { exact: true }) })).toHaveAttribute('href', href);
    // 按 Esc 收起，焦点回到按钮；开别的面板时目录让开
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(toggle).toBeFocused();
    await toggle.click();
    await page.getByRole('button', { name: '选朝代' }).click();
    await expect(panel).toBeHidden();
    await expect(page.getByRole('navigation', { name: '朝代索引' })).toBeVisible();
    // 点空白处收起
    await page.locator('.site-header h1').click();
    await expect(page.getByRole('navigation', { name: '朝代索引' })).toBeHidden();
    await toggle.click();
    await panel.getByRole('link', { name: /山河变迁/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: '山河变迁' })).toBeVisible();
  });

  test('event pages name their themes, and the catalog is reachable from the column', async ({ page }) => {
    await page.goto(path('e', '1905-废除科举制度'));
    expect(await decodedHref(page.locator('.ep-meta').getByRole('link', { name: '科举与选官' }))).toBe('/t/科举与选官/');

    await page.goto('/');
    await page.getByRole('button', { name: '目录', exact: true }).click();
    await page.getByRole('link', { name: '查看完整目录 →' }).click();
    await expect(page.getByRole('heading', { level: 1, name: '目录' })).toBeVisible();
    expect(await page.locator('.cat-theme-grid li').count()).toBeGreaterThanOrEqual(8);
    expect(await page.locator('.cat-ribbon li').count()).toBeGreaterThan(20);
    // 朝代长卷的色块进朝代页
    expect(await decodedHref(page.locator('.cat-ribbon').getByRole('link', { name: /^唐，/ }))).toBe('/d/唐/');
    // 目录页的检索框跳到首页并直接检索
    await page.getByRole('textbox', { name: '检索' }).fill('安禄山');
    await page.getByRole('button', { name: '检索' }).click();
    await expect(page.getByRole('heading', { name: '检索史事' })).toBeVisible();
    await expect(page.locator('[data-search-results]').getByRole('button', { name: '安史之乱爆发' }).first()).toBeVisible();
    await expect(page).not.toHaveURL(/[?&]q=/);
  });
});

test.describe('检索里的页面入口', () => {
  test('lists dynasty, person and theme pages above the matching events', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '搜索历史' }).click();
    const box = page.getByRole('textbox', { name: '关键词' });
    const pages = page.locator('.search-pages');

    await box.fill('李世民');
    await box.press('Enter');
    const person = pages.getByRole('link', { name: /唐太宗/ });
    await expect(person).toContainText('又作李世民');
    expect(await decodedHref(person)).toBe('/p/唐太宗/');
    await expect(page.locator('[data-search-results] > button').first()).toBeVisible();

    await box.fill('科举');
    await box.press('Enter');
    expect(await decodedHref(pages.getByRole('link', { name: /科举与选官/ }))).toBe('/t/科举与选官/');

    await box.fill('唐朝');
    await box.press('Enter');
    await pages.getByRole('link', { name: /朝代总览/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: '唐' })).toBeVisible();
  });
});

test.describe('地点页', () => {
  test('lists events by dynasty, people, other names and a map', async ({ page }) => {
    await page.goto(path('l', '开封'));
    await expect(page.getByRole('heading', { level: 1, name: '开封' })).toBeVisible();
    await expect(page.locator('.ep-kicker')).toContainText('今');
    await expect(page.locator('.ep-meta')).toContainText('汴梁');
    await expect(page.locator('.lp-dynasty').first()).toBeVisible();
    await expect(page.locator('.pp-people li').first()).toBeVisible();
    await expect(page.locator('.ep-map text', { hasText: '开封' }).first()).toBeVisible({ timeout: 15_000 });
  });

  test('is linked from event pages, person footprints, the catalog and search', async ({ page }) => {
    await page.goto(path('e', '626-玄武门之变'));
    const placeLink = page.locator('.ep-meta').getByRole('link', { name: '长安', exact: true });
    await expect(placeLink).toBeVisible();
    expect(await decodedHref(placeLink)).toBe('/l/长安/');

    await page.goto(path('p', '唐玄宗'));
    await expect(page.locator('.ep-map figcaption a[href^="/l/"]').first()).toBeVisible();

    await page.goto('/catalog/');
    expect(await decodedHref(page.locator('#places .cat-hot').getByRole('link', { name: /^长安/ }))).toBe('/l/长安/');

    await page.goto('/');
    await page.getByRole('button', { name: '搜索历史' }).click();
    const box = page.getByRole('textbox', { name: '关键词' });
    await box.fill('洛阳');
    await box.press('Enter');
    const hit = page.locator('.search-pages').getByRole('link', { name: /洛阳/ }).first();
    await expect(hit).toBeVisible();
    expect(await decodedHref(hit)).toBe('/l/洛阳/');
  });
});

test.describe('人物关系网', () => {
  test('person page draws a relation graph whose names link to their pages', async ({ page }) => {
    await page.goto(path('p', '唐玄宗'));
    const graph = page.getByRole('group', { name: '唐玄宗的关系网' });
    await expect(graph).toBeVisible();
    await expect(graph.locator('.pp-graph-node.is-center')).toContainText('唐玄宗');
    const link = graph.getByRole('link', { name: /^高力士，同场/ });
    expect(await decodedHref(link)).toBe('/p/高力士/');
    await link.locator(".pp-graph-node > circle").click();
    await expect(page.getByRole('heading', { level: 1, name: '高力士' })).toBeVisible();
  });
});

test.describe('人物形象', () => {
  test('person pages show an old portrait with its source, or a name seal', async ({ page }) => {
    await page.goto(path('p', '唐太宗'));
    const portrait = page.locator('.pp-portrait');
    await expect(portrait.locator('img')).toHaveAttribute('src', /\/portraits\/.+\.jpg$/);
    await expect(portrait.locator('a')).toHaveAttribute('href', /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    await expect(portrait.locator('figcaption')).toContainText('后世所绘');
    await page.goto(path('p', '张俭'));
    await expect(page.locator('.pp-portrait img')).toHaveCount(0);
    await expect(page.getByRole('img', { name: '张俭的名章' })).toBeVisible();
    await expect(page.locator('.pp-portrait figcaption')).toHaveText('暂无可用的古画');
  });
});

test.describe('人物画廊', () => {
  test('gallery lists portraits by dynasty and links to person pages', async ({ page }) => {
    await page.goto('/gallery/');
    await expect(page.getByRole('heading', { level: 1, name: '人物画廊' })).toBeVisible();
    const tang = page.locator('section#唐');
    await expect(tang.getByRole('heading', { level: 2 })).toContainText('唐');
    const card = tang.getByRole('link', { name: /唐太宗/ });
    await expect(card.locator('img')).toHaveAttribute('src', '/portraits/唐太宗.jpg');
    expect(await decodedHref(card)).toBe('/p/唐太宗/');
  });
});

test.describe('分享卡片图', () => {
  test('event and person pages point to their own share image, which is served as JPEG', async ({ page, request }) => {
    await page.goto(path('p', '唐太宗'));
    const personImage = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(decodeURI(personImage ?? '')).toMatch(/\/og\/p\/唐太宗\.jpg$/);
    await page.goto('/e/755-安史之乱爆发/');
    const eventImage = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(decodeURI(eventImage ?? '')).toMatch(/\/og\/e\/755-安史之乱爆发\.jpg$/);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    const response = await request.get(encodeURI('/og/e/755-安史之乱爆发.jpg'));
    expect(response.status()).toBe(200);
    expect((await response.body()).subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
  });
});

test.describe('人物对比', () => {
  test('compares two people side by side and keeps the pair in the address', async ({ page }) => {
    await page.goto(path('p', '刘备'));
    await page.getByRole('link', { name: '与曹操对比' }).click();
    await expect(page).toHaveURL(/\/compare\/\?a=/);
    await expect(page.locator('.cmp-heads')).toContainText('曹操');
    await expect(page.locator('.cmp-heads')).toContainText('刘备');
    await expect(page.locator('h2', { hasText: '年代' })).toContainText('同世交集');
    await expect(page.locator('.cmp-shared').getByRole('link', { name: '赤壁之战' })).toBeVisible();
    await expect(page.locator('.cmp-row.is-shared')).not.toHaveCount(0);
    // 别名也认，归到规范名；换一对后地址跟着变。
    await page.getByRole('combobox', { name: '甲' }).fill('李世民');
    await page.getByRole('combobox', { name: '乙' }).fill('魏徵');
    await page.getByRole('button', { name: '对比' }).click();
    await expect(page.locator('.cmp-heads')).toContainText('唐太宗');
    expect(decodeURIComponent(page.url())).toContain('a=李世民&b=魏徵');
    await page.getByRole('combobox', { name: '乙' }).fill('不存在的人');
    await page.getByRole('button', { name: '对比' }).click();
    await expect(page.locator('.cmp-message')).toContainText('没有找到「不存在的人」');
  });
});

test.describe('地点的历代名称', () => {
  test('place page lists the names the place was recorded under, ending with the modern name', async ({ page }) => {
    await page.goto(path('l', '扬州'));
    const names = page.locator('.lp-names');
    await expect(names).toContainText('广陵');
    await expect(names).toContainText('江都');
    await expect(names.locator('.lp-names-now')).toContainText('今江苏');
  });

  test('a city with its own maps lists its names by period and links to them', async ({ page }) => {
    await page.goto(path('l', '开封'));
    const names = page.locator('.lp-names');
    await expect(names).toContainText('大梁');
    await expect(names).toContainText('汴京');
    expect(await decodedHref(names.getByRole('link', { name: '东京' }))).toBe('/r/开封/#3');
  });
});

test.describe('舆图小试', () => {
  test('era quiz runs five questions and ends with a score and a title', async ({ page }) => {
    await page.goto('/quiz/?mode=era');
    for (let i = 1; i <= 5; i += 1) {
      await expect(page.locator('[data-quiz-progress]')).toContainText(`第 ${i} / 5 题`);
      await page.locator('[data-quiz-options] button').first().click();
      await page.getByRole('button', { name: '确认' }).click();
      await expect(page.locator('[data-quiz-feedback]')).not.toBeEmpty();
      await page.locator('[data-quiz-next]').click();
    }
    await expect(page.locator('[data-quiz-total]')).toContainText('5 题共得');
    await expect(page.locator('[data-quiz-title]')).not.toBeEmpty();
    await expect(page.locator('[data-quiz-review] li')).toHaveCount(5);
  });

  test('locate quiz scores a click on the blank map by distance', async ({ page }) => {
    await page.goto('/quiz/?mode=locate');
    const map = page.locator('[data-quiz-svg]');
    await expect(map.locator('.quiz-land')).toHaveCount(1);
    const box = (await map.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.55);
    await page.getByRole('button', { name: '确认' }).click();
    await expect(page.locator('[data-quiz-feedback]')).toContainText(/差了约 \d+ 公里，得 \d+ 分/);
    await expect(map.locator('.quiz-truth')).toHaveCount(1);
  });
});

test.describe('战役沙盘', () => {
  test('the event page links to the sandbox, which steps through phases on the map', async ({ page }) => {
    await page.goto('/e/208-赤壁之战/');
    await page.getByRole('link', { name: /沙盘推演/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('赤壁之战');
    const map = page.locator('[data-battle-map]');
    await expect(map.locator('.bt-move').first()).toBeAttached();
    await expect(page.locator('[data-phase="0"]')).toBeVisible();
    await page.getByRole('button', { name: '下一步' }).click();
    await expect(page.locator('[data-phase="1"]')).toBeVisible();
    await expect(page.locator('[data-phase="0"]')).toBeHidden();
    await expect(map.locator('.bt-trail')).not.toHaveCount(0); // 上一步的路线淡淡留着
    await page.getByRole('button', { name: /黄盖火攻/ }).click();
    await expect(map.locator('.bt-mark-fire')).toHaveCount(1);
    await expect(page).toHaveURL(/#5$/);
    await expect(page.locator('.bt-side')).toHaveCount(2);
  });
});

test.describe('军事栏目', () => {
  test('the catalog leads to the military page with sandboxes, generals and wars by dynasty', async ({ page }) => {
    await page.goto('/catalog/');
    await page.locator('.cat-tile.is-military').click();
    await expect(page.getByRole('heading', { level: 1, name: '军事' })).toBeVisible();
    await expect(page.locator('#battles').getByRole('link', { name: /赤壁之战/ })).toHaveAttribute('href', /\/b\//);
    await expect(page.locator('.mil-generals li')).not.toHaveCount(0);
    await expect(page.locator('.mil-dynasty').first()).toBeVisible();
    await expect(page.locator('#wars .mil-battle-link').first()).toBeAttached();
    await expect(page.locator('#systems li')).not.toHaveCount(0);
  });
});

test.describe('立体沙盘', () => {
  test('the 3D sandbox opens on the current step and switches back to the flat map', async ({ page }) => {
    await page.goto('/b/赤壁之战/#5');
    await expect(page.locator('[data-battle-map] .bt-land')).toBeAttached();
    const toggle = page.locator('[data-battle-3d-toggle]');
    await toggle.click();
    // 能开立体的设备画出画布；开不了的（没有 WebGL）给出提示，不报错。
    await expect(toggle).toHaveText(/回到平面|这台设备打不开立体/, { timeout: 30000 });
    if ((await toggle.textContent()) === '回到平面') {
      await expect(page.locator('[data-battle-3d] canvas')).toBeVisible();
      await toggle.click();
      await expect(toggle).toHaveText('立体沙盘');
      await expect(page.locator('[data-battle-3d]')).toBeHidden();
    }
  });
});

test.describe('找不到页面', () => {
  test('unknown addresses show a 404 page with ways back', async ({ page }) => {
    const response = await page.goto('/e/0-不存在的事件/');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: '找不到这一页' })).toBeVisible();
    await expect(page.locator('.ep-section').getByRole('link', { name: '目录' })).toHaveAttribute('href', '/catalog/');
  });
});
