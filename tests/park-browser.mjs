// Run against npm start in a fresh isolated browser context.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const url = process.env.PARK_URL || 'http://127.0.0.1:4173/';
try {
  await mkdir('outputs/park', { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const page = await context.newPage();
  page.on('pageerror', console.error);
  page.on('console', (m) => console.log(m.text()));
  page.setDefaultTimeout(9000);
  const shot = async (name) => {
      await page.waitForTimeout(460);
      await page.screenshot({ path: 'outputs/park/' + name + '.png' });
    },
    tap = (s) => page.tap(s),
    act = (cmd) => tap(`[data-do^="${cmd}"]`),
    txt = (t) => page.getByRole('button', { name: t, exact: true }).tap();

  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const read = async () => {
    await page.waitForTimeout(220);
    return page.evaluate(() => JSON.parse(localStorage.getItem('math-island-v1:games'))?.modules?.park);
  };
  const goto = async () => {
    await page.goto(url + '#/games');
    await tap('[data-open-game=park]');
    await page.locator('#expand').waitFor();
  };
  const drag = async (a, b) => {
    await page.waitForTimeout(120);
    const { x, y } = await page.locator('#map').boundingBox(),
      s = parseFloat(await page.locator('#percent').innerText()) / 100;
    const xy = ([i, j]) => [x + (i - j) * 38 * s, y + (i + j + 1) * 23 * s];
    await page.mouse.move(...xy(a));
    await page.mouse.down();
    await page.mouse.move(...xy(b), { steps: 8 });
    await page.mouse.up();
    console.log('preview', await page.locator('#placement').innerText());
  };
  const visibleWeather = () =>
    page.locator('#weatherLayer i').evaluateAll(
      (nodes) =>
        nodes.filter((n) => {
          const { x, y, width } = n.getBoundingClientRect();
          return width && x > 0 && y > 0 && x < innerWidth && y < innerHeight;
        }).length > 10
    );
  // A slow unrelated image must not leave every cabin stacked in the hub.
  const cold = await context.newPage();
  let unblock;
  const held = new Promise((resolve) => {
    unblock = resolve;
  });
  await cold.route('**/slow-image.png', async (r) => {
    await held;
    await r.abort();
  });
  await cold.addInitScript(() => {
    const image = new Image();
    image.src = './slow-image.png';
    window.pendingImage = image;
  });
  await cold.goto(url + '#/games?game=park', { waitUntil: 'domcontentloaded' });
  await cold.locator('.cabin').first().waitFor();
  const cabinPositions = () =>
    cold.locator('.cabin').evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return [Math.round(rect.x), Math.round(rect.y)];
      })
    );
  const firstFrame = await cabinPositions();
  assert.equal(new Set(firstFrame.map(String)).size, 9);
  await cold.waitForTimeout(510);
  assert.notDeepEqual(await cabinPositions(), firstFrame);
  assert.notEqual(await cold.evaluate(() => document.readyState), 'complete');
  unblock();
  await cold.close();
  console.log('PASS wheel positioned and running before load');
  await goto();
  await page.locator('.building').first().waitFor();
  assert.equal(await page.locator('.building').count(), 5);
  assert.equal(await page.locator('[data-train]').count(), 0);
  await tap('#climate');
  await act('time 1');
  await act('season 3');
  await act('weather 3');
  await shot('weather');
  assert.ok(await visibleWeather());
  await act('apply');
  await shot('winter');
  assert.deepEqual((await read()).climate, { time: 1, season: 3, weather: 3 });
  await page.reload();
  await page.locator('#lines').waitFor();
  assert.equal(await page.locator('#park').getAttribute('data-time'), '1');
  await tap('#climate');
  await act('time 0');
  await act('season 2');
  await act('weather 2');
  await shot('rain');
  assert.ok(await visibleWeather());
  await act('cancel');
  assert.equal(await page.locator('#park').getAttribute('data-time'), '1');
  await tap('#climate');
  await act('time 0');
  await act('season 0');
  await act('weather 1');
  await act('apply');
  await shot('spring');
  await tap('#climate');
  await act('season 1');
  await act('weather 0');
  await act('apply');
  await shot('home');
  const feet = () =>
    page.locator('.walker').evaluateAll((guests) =>
      guests.map((g) => {
        const { x, y } = g.getBoundingClientRect();
        return { x, y };
      })
    );
  const before = await feet();
  await page.waitForTimeout(1150);
  const after = await feet();
  assert.ok(
    before.filter((pos, i) => Math.hypot(pos.x - after[i].x, pos.y - after[i].y) > 20).length >= 2,
    'Guests should move across tiles'
  );
  await tap('#expand');
  await drag([94, 9], [96, 11]);
  await act('land');
  let state = await read();
  assert.equal(state.land.length, 405);
  assert.equal(state.cash, 942);
  await tap('#percent');
  await tap('#lines');
  await drag([105, 14], [109, 14]);
  await act('undo');
  assert.ok(await page.locator('[data-do=pave]').isDisabled());
  await drag([105, 14], [109, 14]);
  await act('pave');
  assert.equal((await read()).cash, 932);
  await tap('#lines');
  await tap('[data-do="tool 1"]');
  await drag([106, 13], [106, 16]);
  await shot('bridge-preview');
  await act('pave');
  await shot('bridge');
  state = await read();
  assert.equal(state.paths[14 * 216 + 106], 3);
  assert.equal(state.cash, 928);
  assert.equal(await page.locator('[data-train]').count(), 1);
  const train = await page.locator('[data-train]').elementHandle();
  const carriage = () =>
    train.evaluate((el) => {
      const rect = el.querySelector('rect').getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width };
    });
  await tap('#out');
  await tap('#out');
  await tap('#out');
  assert.ok((await carriage()).width > 5);
  await tap('#percent');
  await tap('#overview');
  await shot('park-overview');
  const first = await carriage();
  let distance = 0;
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(210);
    const next = await carriage();
    assert.ok(next.width > 5);
    distance = Math.max(distance, Math.hypot(next.x - first.x, next.y - first.y));
  }
  assert.ok(distance > 8, 'Train should move in overview, including at turnarounds');
  assert.equal(await page.locator('#overview').innerText(), '全景');
  const fitZoom = await page.locator('#percent').innerText();
  assert.notEqual(fitZoom, '100%');
  assert.ok(await page.locator('#lines').isVisible());
  await tap('#overview');
  assert.equal(await page.locator('#percent').innerText(), fitZoom);
  await page.locator('[aria-label="彩虹摩天轮"]').tap();
  await page.locator('.stage').waitFor();
  await tap('.close');
  await tap('#in');
  assert.ok(parseInt(await page.locator('#percent').innerText()) > parseInt(fitZoom));
  const map = page.locator('#map');
  const painted = () =>
    page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    );
  await painted();
  const oldLeft = (await map.boundingBox()).x;
  await page.mouse.move(350, 320);
  await page.mouse.down();
  await page.mouse.move(430, 320, { steps: 6 });
  await page.mouse.up();
  await painted();
  const shift = (await map.boundingBox()).x - oldLeft;
  assert.ok(Math.abs(shift - 80) < 1, 'pan measured ' + shift + 'px');
  await tap('#percent');
  const pave = async (tool, from, to) => {
    await tap('#lines');
    await tap(`[data-do="tool ${tool}"]`);
    await drag(from, to);
    await act('pave');
    await page.locator('#lines').waitFor();
  };
  await pave(4, [102, 16], [106, 16]);
  assert.equal((await read()).paths[16 * 216 + 106], 5);
  await pave(8, [104, 17], [108, 17]);
  await pave(12, [109, 12], [109, 13]);
  await pave(16, [112, 11], [112, 13]);
  await pave(20, [109, 16], [113, 16]);
  assert.equal(await page.locator('[data-fence]').count(), 5);
  await shot('fence-instant');
  await pave(24, [110, 16], [113, 16]);
  await pave(24, [112, 16], [113, 16]);
  const paved = await read();
  assert.deepEqual(
    [109, 110, 112].map((i) => paved.paths[16 * 216 + i]),
    [20, 24, 28]
  );
  assert.ok(await train.evaluate((el) => el.isConnected));
  await shot('roads');
  await tap('#lines');
  await shot('tools');
  await act('cancel');
  await tap('#percent');
  console.log('built roads, fences, bridges, trains');
  await page.reload();
  await page.locator('#lines').waitFor();
  assert.deepEqual((await read()).paths, paved.paths);
  assert.equal(await page.locator('[data-fence]').count(), 5);
  await page.evaluate(() => localStorage.removeItem('math-island-v1:games'));
  await page.reload();
  await page.locator('#lines').waitFor();
  const wheel = Object.keys(state.lots).find((k) => state.lots[k].id === 'wheel');
  await tap(`[data-k="${wheel}"]`);
  await act('play');
  await act('upgradePreview');
  await shot('upgrade-preview');
  await act('upgrade ');
  await act('move');
  await act('place');
  await tap('#percent');
  assert.equal((await read()).lots[wheel].up, true);
  await tap('#newRide');
  await txt('建筑');
  await shot('hotels');
  await page.locator('.good').filter({ hasText: '海湾大酒店' }).tap();
  await shot('resort');
  await act('place');
  await shot('built');
  state = await read();
  assert.ok(Object.values(state.lots).some((i) => i.id === 'resort'));
  console.log('resort', state.cash);
  await tap('#leave');
  await tap('[data-open-game=park]');
  await page.reload();
  await page.locator('#lines').waitFor();
  const reloaded = await read();
  assert.ok(reloaded.lastActiveAt >= state.lastActiveAt);
  assert.deepEqual(reloaded, { ...state, lastActiveAt: reloaded.lastActiveAt });
  assert.equal(await page.locator('#cash').innerText(), String(state.cash));
  console.log('save/reenter/reload OK');
  await tap('#newRide');
  await txt('建筑');
  await page.locator('.good').filter({ hasText: '海景自助餐厅' }).tap();
  await act('turn');
  if (await page.locator('[data-do="place"]').isDisabled()) {
    // Drag the rotated restaurant to an open location.
    const ghost = page.locator('.ghost.flipped');
    const from = Number(await ghost.getAttribute('data-k'));
    const dx = 97 - (from % 216),
      dy = 8 - Math.floor(from / 216);
    const box = await ghost.boundingBox(),
      scale = box.width / (38 * 9);
    const x = box.x + box.width / 2,
      y = box.y + box.height * 0.72;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + (dx - dy) * 38 * scale, y + (dx + dy) * 23 * scale, { steps: 8 });
    await page.mouse.up();
    await page.locator('.ghost[data-k="1825"]').waitFor();
    console.log(
      'rotated',
      await page.locator('.ghost').getAttribute('data-k'),
      await page.locator('#placement').innerText()
    );
  }
  await act('place');
  await shot('restaurant');
  assert.ok(Object.values((await read()).lots).some((i) => i.id === 'buffet' && i.flip));
  await page.evaluate(() => localStorage.removeItem('math-island-v1:games'));
  await page.reload();
  await tap('#newRide');
  await txt('过山车');
  await page.locator('.good').filter({ hasText: '极光天际线' }).tap();
  await act('place');
  await shot('mega-built');
  assert.ok(Object.values((await read()).lots).some((i) => i.id === 'aurora'));
  await tap('#percent');
  await tap('#night');
  await tap('#night');
  await tap('#overview');
  await shot('far');
  await tap('#percent');
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('phone');
  await tap('#climate');
  await act('weather 3');
  await shot('phone-weather');
  await act('cancel');
  await tap('#lines');
  await shot('phone-rails');
  await act('cancel');
  await tap('#newRide');
  await txt('建筑');
  await shot('phone-store');
  await tap('.close');
  // Verify the upgrade controls and the actual models in a separate test layout.
  await page.setViewportSize({ width: 1180, height: 820 });
  const { index, newPark, upgrades } = await import('../dist/park/state.js');
  const layout = newPark();
  layout.lots = Object.fromEntries(
    [
      [100, 9, 'resort'],
      [110, 9, 'wheel'],
      [114, 10, 'tower'],
      [111, 14, 'carousel'],
      [105, 16, 'pool'],
      [110, 17, 'ship']
    ].map(([i, j, id]) => [index(i, j), { id }])
  );
  await page.evaluate((park) => {
    const key = 'math-island-v1:games',
      save = JSON.parse(localStorage.getItem(key));
    save.modules.park = park;
    localStorage.setItem(key, JSON.stringify(save));
  }, layout);
  await page.reload();
  await tap('#overview');
  await shot('before-upgrades');
  for (const [k, { id }] of Object.entries(layout.lots)) {
    const building = page.locator('[data-k="' + k + '"]');
    await building.press('Enter');
    await page.locator('.stage').waitFor();
    const preview = page.locator('[data-do^="upgradePreview"]');
    if (id !== 'ship') {
      await preview.tap();
      assert.equal(await page.locator('.comparison svg').count(), 2);
      assert.ok(!(await read()).lots[k].up);
      await act('upgrade ');
      await page.locator('.stage').waitFor();
      assert.equal(await building.getAttribute('aria-label'), upgrades[id][0]);
      await act('play');
    }
    assert.equal(await preview.count(), 0);
    await tap('.close');
  }
  await shot('after-upgrades');
  await page.reload();
  await page.locator('#lines').waitFor();
  const saved = await read();
  assert.equal(Object.values(saved.lots).filter((it) => it.up).length, 5);
  await tap('#overview');
  await shot('upgrades-reloaded');
  await tap('#percent');
  const tower = index(114, 10);
  await page.locator('[data-k="' + tower + '"]').press('Enter');
  await act('move');
  const ghost = page.locator('.ghost');
  const box = await ghost.boundingBox();
  const scale = parseFloat(await page.locator('#percent').innerText()) / 100;
  const x = box.x + box.width / 2,
    y = box.y + box.height * 0.2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 38 * scale, y + 23 * scale, { steps: 6 });
  await page.mouse.up();
  await page.locator('.ghost[data-k="' + (tower + 1) + '"]').waitFor();
  // A concurrent payout must keep the preview, position, and upgrade intact.
  const second = await page.context().newPage();
  await second.goto(url + '#/games');
  await second.evaluate(async () => {
    const { applyAction } = await import('./park/state.js');
    const key = 'math-island-v1:games',
      save = JSON.parse(localStorage.getItem(key));
    const park = save.modules.park;
    save.modules.park = applyAction(park, { type: 'collect', rev: park.revision });
    localStorage.setItem(key, JSON.stringify(save));
  });
  await second.close();
  const paid = await read();
  assert.ok(paid.cash > saved.cash);
  assert.equal(await page.locator('#cash').innerText(), String(paid.cash));
  await act('place');
  assert.equal((await read()).lots[tower + 1].up, true);
  await page.setViewportSize({ width: 390, height: 844 });
  await tap('#percent');
  for (let i = 0; i < 8; i++) await tap('#out');
  await page.locator('[aria-label="双塔跳楼机"]').waitFor();
  await shot('phone-min-zoom');
  assert.equal(await page.locator('.building').count(), 6);
  const beforeExit = await read();
  await tap('#leave');
  await page.locator('[data-open-game=park]').waitFor();
  await page.clock.setFixedTime(beforeExit.lastActiveAt + 24 * 3600000);
  await tap('[data-open-game=park]');
  await page.locator('#notice').filter({ hasText: '120 枚乐园币' }).waitFor();
  assert.equal((await read()).cash, beforeExit.cash + 120);
  await page.reload();
  await page.locator('#cash').waitFor();
  assert.equal((await read()).cash, beforeExit.cash + 120);
  assert.deepEqual(errors, []);
  console.log('PASS');
} finally {
  await browser.close();
}
