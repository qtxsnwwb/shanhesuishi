import { expect, test, type Locator } from '@playwright/test';

const CHANGAN = `/c/${encodeURIComponent('长安')}/`;
// 立体模型要 WebGL，无头浏览器默认不开软件渲染。
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] } });

/** 街景右上角：点开一格，选一项。年代直接摆在线上，不用点开。 */
const choose = async (walk: Locator, name: string, option: string | RegExp) => {
  if (name !== '年代') await walk.getByRole('button', { name: new RegExp(`^${name}：`) }).click();
  await walk.getByRole('group', { name }).getByRole('button', { name: option }).click();
};

test.describe('都城布局', () => {
  test('从目录进长安，逐步看，点地方出说明，叠今天的城墙', async ({ page }) => {
    await page.goto('/c/');
    await page.getByRole('link', { name: /^长安城/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: '长安城' })).toBeVisible();
    const map = page.getByRole('group', { name: '隋唐长安城平面图' });
    await expect(page.getByRole('button', { name: '上一步' })).toBeDisabled();
    // 跨到新城：先看小地图，再看新城的平面图。
    await page.locator('.cp-seg-name').filter({ hasText: '隋唐城' }).click();
    await expect(page).toHaveURL(/#7$/);
    await expect(page.getByText('城搬到了东南边，约 10 公里外')).toBeVisible();
    await page.getByRole('button', { name: '看隋唐城平面图' }).click();
    await expect(map.getByRole('button', { name: /^大明宫/ })).toBeHidden();
    await page.getByRole('button', { name: '下一步' }).click();
    await expect(page).toHaveURL(/#8$/);
    await map.getByRole('button', { name: /^大明宫/ }).click();
    await expect(page.locator('[data-spot-box]')).toContainText('龙首原');
    await page.getByLabel('叠上今天的西安城墙').check();
    await expect(map.getByText('今西安城墙')).toBeVisible();
    // 名单里点还没出现的地方，会先翻到它出现的那一步。
    await page.getByRole('button', { name: '兴庆宫', exact: true }).last().click();
    await expect(page).toHaveURL(/#9$/);
    await expect(page.locator('[data-spot-box]')).toContainText('唐玄宗');
  });

  test('立体模型能打开、翻步、回到平面', async ({ page }) => {
    test.slow();
    await page.goto(`${CHANGAN}#7`);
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
    await page.goto(`${CHANGAN}#7`);
    await page.getByRole('button', { name: '立体模型' }).click();
    await expect(page.getByRole('button', { name: '没下载成功，刷新页面再试' })).toBeVisible();
    await expect(page.getByRole('group', { name: '隋唐长安城平面图' })).toBeVisible();
  });

  test('走进城里：方向键能走，换视角、换年代，离开后回到页面', async ({ page }) => {
    test.slow();
    await page.goto(`${CHANGAN}#8`);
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
    await expect(page).toHaveURL(/#8$/);
    await choose(walk, '视角', '第一视角');
    await expect(walk.getByRole('button', { name: '视角：第一视角' })).toBeVisible();
    // 点开的菜单按 Esc 只收菜单，不离开街景。
    await walk.getByRole('button', { name: /^视角：/ }).click();
    await page.keyboard.press('Escape');
    await expect(walk.getByRole('group', { name: '视角' })).toBeHidden();
    await choose(walk, '年代', /三处宫/);
    await expect(walk.locator('.cw-wait')).toBeHidden({ timeout: 40_000 });
    await walk.getByRole('button', { name: '离开，回到都城页面' }).click();
    await expect(walk).toHaveCount(0);
    await expect(page).toHaveURL(/#9$/);
    await expect(enter).toBeFocused();
  });

  test('走进城里：等的时候说明正在做什么，只有「离开」能点；好了就解开', async ({ page }) => {
    test.slow();
    await page.goto(`${CHANGAN}#8`);
    await page.getByRole('button', { name: '走进城里' }).click();
    const walk = page.getByRole('dialog', { name: '走进隋唐长安城' }); const wait = walk.locator('.cw-wait'); const ready = () => page.waitForFunction(() => (window as any).cityWalk?.state().ready, null, { timeout: 40_000 });
    await ready(); await expect(wait).toBeHidden();
    // 换年代：一点就盖上，年代、右上角、地图、摇杆都锁住。
    const seen = await page.evaluate(() => {
      const one = (name: string) => document.querySelector<HTMLElement>(`dialog.cw ${name}`)!;
      [...document.querySelectorAll<HTMLElement>('.cw-seg.is-here .cw-year')].find((item) => item.getAttribute('aria-pressed') !== 'true')!.click();
      return { said: one('.cw-wait p').textContent, up: !one('.cw-wait').hidden, locked: ['.cw-years', '.cw-tools', '.cw-corner', '.cw-stick'].every((name) => one(name).inert), leave: Boolean(one('.cw-leave').closest('[inert]')) };
    });
    expect(seen).toMatchObject({ up: true, locked: true, leave: false }); expect(seen.said).toMatch(/^正在.+…$/);
    await ready(); await expect(wait).toBeHidden(); expect(await page.evaluate(() => document.querySelectorAll('dialog.cw [inert]').length)).toBe(0);
    // 飞起来也要等一下，等完能接着用。
    await choose(walk, '视角', '飞起来看'); await expect(walk.getByRole('button', { name: '视角：飞起来看' })).toBeVisible(); await ready();
    // 正等着也能走；走的时候盖着「正在离开」。
    const bye = await page.evaluate(() => { [...document.querySelectorAll<HTMLElement>('.cw-seg.is-here .cw-year')].find((item) => item.getAttribute('aria-pressed') !== 'true')!.click(); document.querySelector<HTMLElement>('dialog.cw .cw-leave')!.click(); const veil = document.querySelector<HTMLElement>('dialog.cw .cw-wait')!; return veil.hidden ? '' : veil.querySelector('p')!.textContent; });
    expect(bye).toMatch(/^正在离开.+…$/); await expect(walk).toHaveCount(0);
  });

  test('走进城里：能换早晚，夜里说明当时的规矩；声音默认不响', async ({ page }) => {
    test.slow();
    await page.goto(`${CHANGAN}#8`);
    await page.getByRole('button', { name: '走进城里' }).click();
    const walk = page.getByRole('dialog', { name: '走进隋唐长安城' });
    await expect(walk.locator('.cw-wait')).toBeHidden({ timeout: 40_000 });
    await expect(walk.getByText(/入夜敲过街鼓/)).toBeHidden();
    await choose(walk, '天色', '夜里');
    await expect(walk.getByRole('button', { name: '天色：夜里' })).toBeVisible();
    await expect(walk.getByText(/入夜敲过街鼓/)).toBeVisible();
    const sound = walk.getByRole('button', { name: '声音' });
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await sound.click();
    // 顶上放得下，和地图、说明不叠在一起。
    const boxes = await Promise.all(['.cw-leave', '.cw-years', '.cw-modes', '.cw-hours', '.cw-loud', '.cw-snap', '.cw-help', '.cw-corner', '.cw-card'].map(async (name) => ({ name, box: (await walk.locator(name).boundingBox())! })));
    const hit = boxes.flatMap(({ name, box: a }, i) => boxes.slice(i + 1).filter(({ box: b }) => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1).map((other) => `${name} 压着 ${other.name}`));
    expect(hit).toEqual([]);
    expect(boxes.filter(({ box }) => box.x < 0 || box.x + box.width > page.viewportSize()!.width + 1).map(({ name }) => name)).toEqual([]);
  });

  test('走进城里：能跳，朝门走能推开，民居进得去，大殿的台阶上得去，走进水里会游泳', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('/c/长安/#walk-9'); const walk = page.getByRole('dialog', { name: '走进隋唐长安城' });
    await expect(walk.locator('.cw-wait')).toBeHidden({ timeout: 40_000 });
    await page.waitForFunction(() => (window as any).cityWalk?.state().ready, null, { timeout: 40_000 });
    const state = () => page.evaluate(() => (window as any).cityWalk.state());
    // 盯着每一帧记下最高跳到哪，慢机器上也不会错过。
    const top = page.evaluate(() => new Promise<number>((done) => { const { cityWalk } = window as any; let [best, flown] = [0, false]; const look = () => { const now = cityWalk.state(); best = Math.max(best, now.y); flown ||= now.air; if (flown && !now.air) done(best); else requestAnimationFrame(look); }; look(); }));
    await page.keyboard.press('Space'); expect(await top).toBeGreaterThan(.3);
    // 站到一户人家的正房门前，朝门走，直到进屋。
    await page.evaluate(() => { const walk1 = (window as any).cityWalk; const house = walk1.world().rooms.sites.find((site: any) => site.houses.length > 1).houses[0]; const out = house.d / 2 + 1.6; walk1.put(house.x + Math.sin(house.turn) * out, house.z + Math.cos(house.turn) * out); walk1.look(house.turn + Math.PI, .1); });
    await page.waitForFunction(() => { const { rooms } = (window as any).cityWalk.world(); return rooms.doorsOf(rooms.sites.find((site: any) => site.houses.length > 1)).length > 0; }); // 等这处院子换成能进的
    await page.keyboard.down('ArrowUp'); await expect.poll(async () => (await state()).room, { timeout: 20_000 }).toBe('home'); await page.keyboard.up('ArrowUp');
    await expect(walk.getByRole('heading', { name: /民居/ })).toBeVisible();
    // 台阶：从地面走到台基上。
    await page.evaluate(() => { const walk1 = (window as any).cityWalk; const door = walk1.world().blocks.doors.find((item: any) => item.y > .7 && item.y < 1.9); const out = 6; walk1.put(door.x + door.sin * out, door.z + door.cos * out); walk1.look(Math.atan2(door.sin, door.cos) + Math.PI, .1); });
    await page.keyboard.down('ArrowUp'); await expect.poll(async () => (await state()).y, { timeout: 20_000 }).toBeGreaterThan(.6); await page.keyboard.up('ArrowUp');
    // 走进曲江池就游起来。
    await page.evaluate(() => { const walk1 = (window as any).cityWalk; const world = walk1.world(); const ring: Array<[number, number]> = world.lakes[0]; const cx = ring.reduce((sum, [x]) => sum + x / ring.length, 0); const cz = ring.reduce((sum, [, z]) => sum + z / ring.length, 0); for (const [x, z] of ring) { const long = Math.hypot(x - cx, z - cz); const at = (d: number) => [x + ((x - cx) / long) * d, z + ((z - cz) / long) * d]; if (world.water(...at(1.5)) || ![1.5, .5, -1, -3].every((d) => world.blocks.free(...at(d), .6))) continue; const [ox, oz] = at(1.5); walk1.put(ox, oz); walk1.look(Math.atan2(cx - x, cz - z), .2); return; } });
    await page.keyboard.down('ArrowUp'); await expect.poll(async () => (await state()).afloat, { timeout: 20_000 }).toBe(true); await page.keyboard.up('ArrowUp');
    await expect(walk.getByRole('button', { name: '跳', exact: true })).toBeVisible({ visible: test.info().project.name === 'mobile' });
  });

  test('走进城里：水边的小船能上去，划得动、转得了弯，靠岸能下来；离开街景很快', async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto('/c/临安/#walk-3'); await page.waitForFunction(() => (window as any).cityWalk?.state().ready, null, { timeout: 60_000 }); const walk = page.getByRole('dialog'); await walk.getByRole('button', { name: /书生/ }).click({ timeout: 5000 }).catch(() => {});
    const boat = () => page.evaluate(() => (window as any).cityWalk.state().boat);
    // 站到一条小船跟前的岸上。
    await page.evaluate(() => { const { cityWalk } = window as any; const punts = cityWalk.punts(); const world = cityWalk.world(); for (const one of punts.list) for (let r = 1.2; r < 3; r += .3) for (let a = 0; a < 6.28; a += .3) { const [x, z] = [one.x + Math.sin(a) * r, one.z + Math.cos(a) * r]; if (!world.water(x, z) && world.blocks.free(x, z, .45) && punts.near(x, z, world.height(x, z))) { cityWalk.put(x, z, world.height(x, z)); return; } } });
    await walk.getByRole('button', { name: /上船/ }).click({ timeout: 20_000 }); await expect.poll(boat, { timeout: 20_000 }).not.toBeNull(); const from = await boat();
    await page.evaluate(() => (document.querySelector('dialog.cw') as HTMLElement).focus()); await page.keyboard.down('ArrowUp'); await expect.poll(async () => { const now = await boat(); return Math.hypot(now.x - from.x, now.z - from.z); }, { timeout: 40_000 }).toBeGreaterThan(1.5); await page.keyboard.up('ArrowUp');
    await page.keyboard.down('ArrowRight'); await expect.poll(async () => Math.abs((await boat()).turn - from.turn), { timeout: 30_000 }).toBeGreaterThan(.1); await page.keyboard.up('ArrowRight');
    await walk.getByRole('button', { name: /上岸/ }).click({ timeout: 20_000 }); await expect.poll(boat, { timeout: 20_000 }).toBeNull(); await expect.poll(() => page.evaluate(() => { const { cityWalk } = window as any; const { x, z } = cityWalk.state(); return cityWalk.world().water(x, z); }), { timeout: 20_000 }).toBe(false);
    await walk.getByRole('button', { name: '离开' }).click(); await expect(walk).toBeHidden({ timeout: 5000 });
  });

  test('走进城里：连按几下空格翻过城墙，沿着马道走上城头，城楼的门推得开', async ({ page }) => {
    // 云端没有显卡，一秒只画几帧，人走得慢：等的时间放宽些。
    test.setTimeout(240_000);
    await page.goto('/c/长安/#walk-8'); await page.waitForFunction(() => (window as any).cityWalk?.state().ready, null, { timeout: 40_000 });
    const state = () => page.evaluate(() => (window as any).cityWalk.state());
    // 城里贴着外城墙站好，面朝城外。
    const start = () => page.evaluate(() => {
      const walk = (window as any).cityWalk; const world = walk.world(); const long = (run: any) => Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1]); const run = world.runs.filter((item: any) => item.kind === 'outer').sort((p: any, q: any) => long(q) - long(p))[0]; const [ux, uz] = [(run.b[0] - run.a[0]) / long(run), (run.b[1] - run.a[1]) / long(run)];
      for (let s = long(run) * .3; s < long(run) * .9; s += 3) for (const f of [1, -1]) { const at = (d: number) => [run.a[0] + ux * s - uz * d * f, run.a[1] + uz * s + ux * d * f] as const; if (world.inside(...at(7)) && world.blocks.free(...at(7), 1.5) && world.blocks.free(...at(-7), 2)) { walk.put(...at(5)); walk.look(Math.atan2(uz * f, -ux * f), .2); return { x: at(0)[0], z: at(0)[1], nx: -uz * f, nz: ux * f }; } }
      throw new Error('找不到能翻的城墙');
    });
    await expect(async () => {
      // 逐帧盯着：人越过墙的中线就算翻过去了，走是走不过去的。
      const wall = await start(); const over = page.evaluate(({ x, z, nx, nz }) => new Promise<boolean>((done) => { const { cityWalk } = window as any; const from = performance.now(); const look = () => { const now = cityWalk.state(); if ((now.x - x) * nx + (now.z - z) * nz < 0 && now.y > 6) done(true); else if (performance.now() - from > 15_000) done(false); else requestAnimationFrame(look); }; look(); }), wall);
      await page.keyboard.down('ArrowUp'); for (let i = 0; i < 6; i += 1) { await page.keyboard.press('Space'); await page.waitForTimeout(170); }
      const done = await over; await page.keyboard.up('ArrowUp'); expect(done).toBe(true);
    }).toPass({ timeout: 50_000 });
    // 马道：不用跳，从地面走到城头。
    const high = await page.evaluate(() => { const walk = (window as any).cityWalk; const way = walk.world().ways[0]; walk.put(...way.foot); walk.look(Math.atan2(way.top[0] - way.foot[0], way.top[1] - way.foot[1]), .2); return way.high; });
    await page.keyboard.down('ArrowUp'); await expect.poll(async () => (await state()).y, { timeout: 50_000 }).toBeGreaterThan(high - .1); await page.keyboard.up('ArrowUp');
    // 城楼：站在门外朝门走，走到门里面。
    const door = await page.evaluate(() => { const walk = (window as any).cityWalk; const door1 = walk.world().blocks.doors.find((item: any) => item.y > 7); walk.put(door1.x + door1.sin * 2.2, door1.z + door1.cos * 2.2, door1.y); walk.look(Math.atan2(-door1.sin, -door1.cos), .1); return { x: door1.x, z: door1.z, sin: door1.sin, cos: door1.cos }; });
    await page.keyboard.down('ArrowUp'); await expect.poll(async () => { const now = await state(); return (now.x - door.x) * door.sin + (now.z - door.z) * door.cos; }, { timeout: 50_000 }).toBeLessThan(-.6); await page.keyboard.up('ArrowUp'); expect((await state()).y).toBeGreaterThan(7);
  });

  test('走进城里：先教基本键，做过就消；走到城墙跟前才提示翻墙；「操作」里随时能查', async ({ page }) => {
    test.setTimeout(90_000); const phone = test.info().project.name === 'mobile';
    const enter = async () => { await page.goto('/c/长安/#walk-8'); await page.waitForFunction(() => (window as any).cityWalk?.state().ready, null, { timeout: 40_000 }); };
    await enter(); const walk = page.getByRole('dialog', { name: '走进隋唐长安城' });
    const steps = phone ? ['拖这里走', '拖画面转头', '连按跳得更高'] : ['走', '拖动转头', '跳', '按住快跑']; const lesson = (text: string) => walk.locator('.cw-learn > div, .cw-learn-spot').filter({ hasText: new RegExp(`${text}$`) }); for (const text of steps) await expect(lesson(text)).toBeVisible();
    // 走几步、跳一下，这两样就消掉；转头还留着。
    await page.keyboard.down('ArrowUp'); await expect(lesson(steps[0])).toHaveCount(0, { timeout: 20_000 }); await page.keyboard.up('ArrowUp');
    await page.keyboard.press('Space'); await expect(lesson(steps[2])).toHaveCount(0); await expect(lesson(steps[1])).toBeVisible();
    // 走到城墙跟前，提示能翻过去；离开就收起来。
    const tip = walk.getByRole('status').filter({ hasText: '翻过城墙' }); await expect(tip).toBeHidden();
    await page.evaluate(() => {
      const city = (window as any).cityWalk; const world = city.world(); const long = (run: any) => Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1]);
      for (const run of world.runs.filter((item: any) => item.kind === 'outer')) for (let s = 30; s < long(run) - 30; s += 3) for (const f of [1, -1]) { const [ux, uz] = [(run.b[0] - run.a[0]) / long(run), (run.b[1] - run.a[1]) / long(run)]; const at = (d: number) => [run.a[0] + ux * s - uz * d * f, run.a[1] + uz * s + ux * d * f] as const; const [x, z] = at(5.5); if (!world.inside(...at(8)) || !world.blocks.free(x, z, .9) || run.openings.some((opening: any) => Math.abs(opening.at - s) < 25) || world.ways.some((way: any) => Math.hypot(way.foot[0] - x, way.foot[1] - z) < 25)) continue; city.put(x, z); city.look(Math.atan2(uz * f, -ux * f), .2); return; }
      throw new Error('找不到城墙');
    });
    await expect(tip).toBeVisible({ timeout: 15_000 }); await expect(tip).toContainText(phone ? '连按「跳」' : '空格');
    await page.evaluate(() => { const city = (window as any).cityWalk; city.look(city.state().yaw + Math.PI, .2); }); await expect(tip).toBeHidden({ timeout: 15_000 });
    // 「操作」：点开、按 Esc 收起；键盘上按「?」也能打开。
    const open = walk.getByRole('button', { name: '操作', exact: true }); const book = walk.getByRole('group', { name: '操作说明' }); await expect(book).toBeHidden(); await open.click(); await expect(book).toBeVisible(); await expect(book).toContainText(phone ? '左边圆盘' : 'Shift'); await expect(book).toContainText('上城楼');
    const [box, size] = [(await book.boundingBox())!, page.viewportSize()!]; expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(size.width); expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    await page.keyboard.press('Escape'); await expect(book).toBeHidden(); await expect(walk).toBeVisible(); await page.keyboard.press('Shift+Slash'); await expect(book).toBeVisible();
    // 下次再来，会了的不重复教。
    await page.goto('about:blank'); await enter(); await expect(lesson(steps[1])).toBeVisible(); await expect(walk.locator('.cw-learn > div, .cw-learn-spot')).toHaveCount(phone ? 1 : 2);
  });

  test('走进城里：城名长、年代多的城，窗口窄一些右上角的按钮也不出屏', async ({ page }) => {
    test.skip(test.info().project.name === 'mobile', '手机另有排法');
    await page.goto('/c/洛阳/#walk-9'); const more = page.getByRole('dialog', { name: /^走进.*洛阳/ }).getByRole('button', { name: '操作' }).first(); await expect(more).toBeVisible({ timeout: 40_000 });
    // 只量按钮，先把画面停下，免得电脑忙不过来；各家电脑的字宽窄不一，要留出余量。
    await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
    for (const width of [1600, 1536, 1440, 1366, 1280, 1024, 900, 800, 390, 360]) { await page.setViewportSize({ width, height: 760 }); await expect.poll(() => more.evaluate((one) => innerWidth - one.getBoundingClientRect().right), { message: `${width} 宽，「操作」右边的余量`, timeout: 20_000 }).toBeGreaterThan(width > 760 ? 8 : 1); const narrow = await more.evaluate(() => Math.min(...[...document.querySelectorAll('.cw-seg.is-here .cw-year, .cw-seg:not(.is-here) .cw-door')].map((one) => one.getBoundingClientRect().width))); expect(narrow, `${width} 宽，最窄的一格年代`).toBeGreaterThan(44); }
  });

  test('走进城里：名胜能带路、能直接到，到过的打勾；走到人跟前能说话，说的话带出处', async ({ page }) => {
    test.slow();
    await page.goto('/c/临安/#walk-3'); const walk = page.getByRole('dialog', { name: /^走进.*临安/ });
    const ready = () => page.waitForFunction(() => (window as any).cityWalk?.state().ready, null, { timeout: 40_000 }); await ready();
    const open = walk.locator('.cw-sights'); await expect(open).toContainText('名胜'); await open.click();
    const panel = walk.getByRole('region', { name: '名胜', exact: true }); await expect(panel).toContainText('去过 0 /', { timeout: 15_000 }); // 测试里画面靠处理器硬算，点了要过几秒才出
    await panel.getByRole('button', { name: /^西湖/ }).click(); await expect(panel.getByRole('heading', { level: 3 })).toContainText('西湖');
    // 带路：清单收起，画面里有标，地图上画出路线，不想去了能取消。
    await panel.getByRole('button', { name: '带我走过去' }).click(); await expect(panel).toBeHidden(); await expect(walk.locator('.cw-mark')).toContainText('西湖');
    await expect(walk.locator('.cw-sheet .is-way')).toHaveCount(1, { timeout: 60_000 }); await expect(open).toContainText(/西湖.*米/);
    await walk.getByRole('button', { name: '不去了' }).click(); await expect(walk.locator('.cw-mark')).toBeHidden(); await expect(open).toContainText('名胜');
    // 直接到，到了就打勾；Esc 先收清单，不离开街景。
    await open.click(); await panel.getByRole('button', { name: /^雷峰塔/ }).click(); await panel.getByRole('button', { name: '直接到' }).click();
    await expect(open).toContainText(/[1-9]\d* \//, { timeout: 15_000 }); await open.click(); await expect(panel.getByRole('button', { name: '雷峰塔，去过' })).toBeVisible();
    await page.keyboard.press('Escape'); await expect(panel).toBeHidden(); await expect(walk).toBeVisible();
    // 站到守门的兵跟前。
    await page.evaluate(() => { const city = (window as any).cityWalk; const post = city.world().posts[0]; city.put(post[0] + Math.sin(post[2]) * 2, post[1] + Math.cos(post[2]) * 2, 0); city.look(post[2] + Math.PI, .1); });
    const call = walk.getByRole('button', { name: /和守门的兵说话/ }); await expect(call).toBeVisible({ timeout: 15_000 });
    const said = walk.locator('.cw-say'); if (page.viewportSize()!.width < 760) await call.dispatchEvent('click'); else await page.keyboard.press('e');
    await expect(said).toContainText('守门的兵'); await expect(said).toContainText('《梦粱录》'); await expect(said).toContainText('不是原话');
    // 再问同一个人，还是他，说的是另一句。
    const first = await said.innerText(); await page.evaluate(() => (window as any).cityWalk.talk()); await expect(said).toContainText('守门的兵'); expect(await said.innerText()).not.toBe(first);
    await page.evaluate(() => (window as any).cityWalk.goTo(200, 300)); await expect(said).toBeHidden({ timeout: 15_000 });
  });

  test('走进城里：拍照能存图、能复制链接，链接点开站在同一处；平面图上点一处能走进去看', async ({ page }) => {
    test.slow(); const ready = () => page.waitForFunction(() => (window as any).cityWalk?.state().ready, null, { timeout: 40_000 });
    await page.goto('/c/长安/#walk-8'); await ready(); await page.evaluate(() => { const city = (window as any).cityWalk; city.goTo(620, 700); city.look(1, .1); city.setHour('dusk'); });
    const walk = page.getByRole('dialog', { name: '走进隋唐长安城' }); await walk.getByRole('button', { name: '拍照' }).click(); const shot = walk.getByRole('region', { name: '拍好的照片' });
    await expect(shot.getByRole('img', { name: /^长安/ })).toHaveAttribute('src', /^blob:/, { timeout: 15_000 }); await expect(shot.getByRole('link', { name: '存成图片' })).toHaveAttribute('download', /^山河岁时-长安-.+年\.jpg$/);
    // 剪贴板不让用的时候，把链接摆出来让人自己复制。
    await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('不让')) } }); });
    await shot.getByRole('button', { name: '复制链接' }).click(); const link = await shot.getByRole('textbox', { name: '这个位置的链接' }).inputValue(); expect(link).toMatch(/#walk-8@.+,dusk$/);
    const was = await page.evaluate(() => (window as any).cityWalk.state()); await page.keyboard.press('Escape'); await expect(shot).toBeHidden(); await expect(walk).toBeVisible();
    await page.goto('about:blank'); await page.goto(link); await ready(); const now = await page.evaluate(() => (window as any).cityWalk.state()); expect(Math.hypot(now.x - was.x, now.z - was.z)).toBeLessThan(.3); expect(Math.cos(now.yaw - was.yaw)).toBeGreaterThan(.99); await expect(walk.getByRole('button', { name: '天色：黄昏' })).toBeVisible();
    // 平面图上看中一处，从那里进城。
    await page.goto('about:blank'); await page.goto(`${CHANGAN}#8`); await page.locator('.cp-places').getByRole('button', { name: '大明宫' }).click(); await page.getByRole('button', { name: '走进去看' }).click(); await ready();
    await expect(walk.getByRole('heading', { level: 2 })).not.toContainText('城外'); await expect(walk.locator('.cw-sights')).toContainText(/[1-9]\d* \//, { timeout: 15_000 });
    await walk.getByRole('button', { name: '离开，回到都城页面' }).click(); await expect(page.getByRole('button', { name: '走进去看' })).toBeFocused();
  });

  test('首页「走进都城」列出七座城，点一座直接站进去', async ({ page }) => {
    test.slow();
    await page.goto('/');
    const toggle = page.locator('[data-walk-toggle]');
    await expect(toggle).toBeVisible();
    await toggle.click();
    const panel = page.getByRole('navigation', { name: '走进都城' });
    await expect(panel.locator('li a')).toHaveCount(7);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await toggle.click();
    await panel.getByRole('link', { name: /北京/ }).click();
    const walk = page.getByRole('dialog', { name: /^走进.*北京/ });
    await expect(walk).toBeVisible({ timeout: 30_000 }); // 先等城的程序下载好，不然下一句一上来就算过
    await expect(walk.locator('.cw-wait')).toBeHidden({ timeout: 40_000 });
    await expect(walk.getByRole('button', { name: /加筑外城/ })).toHaveAttribute('aria-pressed', 'true');
    await walk.getByRole('button', { name: '离开，回到都城页面' }).click();
    await expect(page).toHaveURL(/#4$/);
  });

  test('圆明园归在北京：不和都城并排，从北京页进去，旧网址照样能开', async ({ page }) => {
    await page.goto('/c/北京/'); const pick = page.getByRole('navigation', { name: '换一座城' });
    await expect(pick.getByRole('link')).toHaveText(['长安', '洛阳', '邺城', '建康', '汴京', '临安', '北京']);
    await expect(page.locator('#garden').getByRole('link', { name: '走进圆明园', exact: true })).toHaveAttribute('href', /\/c\/圆明园\/#walk-\d+$/);
    await page.locator('#garden').getByRole('link', { name: '看圆明园的平面图和来历' }).click();
    await expect.poll(() => decodeURIComponent(page.url())).toContain('/c/圆明园/'); await expect(pick.getByRole('link', { name: '北京' })).toHaveAttribute('aria-current', 'true');
    await expect(page.getByRole('button', { name: '走进园里' })).toBeVisible(); await expect(page.getByRole('navigation', { name: '当前位置' }).getByRole('link', { name: '北京', exact: true })).toBeVisible();
  });

  test('旧网址带着步数、位置跳到新页；汉长安、汉魏洛阳的步数不变', async ({ page }) => {
    for (const [from, to] of [['隋唐长安/#2', '长安/#8'], ['隋唐洛阳/', '洛阳/#7'], ['汉长安/#6', '长安/#6'], ['汉魏洛阳/', '洛阳/#1']]) {
      await page.goto(`/c/${from}`);
      await expect.poll(() => decodeURIComponent(page.url())).toContain(`/c/${to}`);
      await expect(page.locator('[data-step-now]')).toHaveText(to.split('#')[1]);
    }
  });

  test('走进城里：旧的分享链接站到同一处；跨到另一处城址，说明搬去哪里，再站到新城起点', async ({ page }) => {
    test.setTimeout(150_000);
    const ready = () => page.waitForFunction(() => (window as any).cityWalk?.state().ready, null, { timeout: 60_000 }); const state = () => page.evaluate(() => (window as any).cityWalk.state());
    await page.goto('/c/隋唐洛阳/#walk-1@315.0,1036.0,0.0,180,9,dusk'); await expect.poll(() => decodeURIComponent(page.url())).toContain('/c/洛阳/#walk-7@315.0'); await ready();
    expect(await state()).toMatchObject({ city: '隋唐洛阳', step: 0 }); const walk = page.getByRole('dialog', { name: /^走进.*洛阳/ }); const trip = walk.locator('.cw-trip');
    // 往回：旧城在东边；名胜、标题都换成旧城的。
    await walk.getByRole('button', { name: '汉魏城，东边的旧址' }).click(); await expect(trip).toContainText('回到东边的旧城'); await expect(trip).toContainText('两座城不相连'); await ready();
    await trip.getByRole('button', { name: '走进汉魏城' }).click(); await expect(trip).toBeHidden(); expect((await state()).city).toBe('汉魏洛阳'); await expect(walk.getByRole('button', { name: '493 北魏盛时' })).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => (window as any).cityWalk.goTo(100, 100));
    // 往后：不管刚才走到哪，都从新城起点开始。
    await walk.getByRole('button', { name: '隋唐城，迁到西边的新址' }).click(); await expect(trip).toContainText('城搬到了西边，约 16 公里外'); await ready(); await trip.getByRole('button', { name: '走进隋唐城' }).click();
    const now = await state(); expect(now).toMatchObject({ city: '隋唐洛阳', step: 0 }); expect(Math.hypot(now.x - 2279 / 7, now.z - 7362 / 7)).toBeLessThan(6); // 起点见 隋唐洛阳.json 的 start
    await walk.getByRole('button', { name: '离开，回到都城页面' }).click(); await expect(page).toHaveURL(/#7$/);
  });

  test('街景没下载成功要说明白', async ({ page }) => {
    await page.route(/city-walk\.ts/, (route) => route.abort());
    await page.goto(CHANGAN);
    await page.getByRole('button', { name: '走进城里' }).click();
    await expect(page.getByRole('button', { name: '没下载成功，刷新页面再试' })).toBeVisible();
  });

  test('窄屏不横向溢出，带步数的网址直接打开那一步', async ({ page }) => {
    await page.goto(`${CHANGAN}#10`);
    await expect(page.getByRole('heading', { level: 2, name: /朱温拆城/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('首页搜宫殿名能走到那座城的那一步', async ({ page }) => {
    await page.goto(`/?q=${encodeURIComponent('大明宫')}`);
    await expect(page.locator('.search-pages').getByRole('link', { name: /长安 · 隋唐城/ })).toHaveAttribute('href', /\/c\/.+#8$/);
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
