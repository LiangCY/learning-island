// Run against npm start using the same browser settings as avatar-browser.mjs.
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { math24 } from '../dist/twenty-four/logic.js';
import { suits } from '../dist/avatar/puzzles.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
const out = process.env.PUZZLE_SHOTS || 'outputs/puzzle-wardrobe/';
await mkdir(out, { recursive: true });
const page = await browser.newPage({ viewport: { width: 1170, height: 880 }, reducedMotion: 'reduce' });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const click = (selector) => page.locator(selector).first().click();
const read = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem('math-island-v1:' + k)), key);
const shot = (name) => page.screenshot({ path: out + name + '.png' });
const base = process.env.PUZZLE_BASE || 'http://127.0.0.1:' + (process.env.PORT || 4173) + '/';
const go = (view) => page.goto(base + '#/' + view);
page.setDefaultTimeout(30000);
try {
  await go('home');
  await click('[data-count="20"]');
  await click('#start');
  for (let i = 0; i < 2; i++) {
    await page.locator('.answer-input').first().waitFor();
    await page.locator('.answer-input').evaluateAll((nodes) => {
      const { questions } = JSON.parse(localStorage.getItem('math-island-v1:session'));
      for (const el of nodes) {
        el.value = String(questions[+el.dataset.index].answer);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    await click('#next-page');
  }
  await click('#confirm-dialog');
  async function verifyResult(count) {
    for (const selector of ['.round-card-reward', '#open-fossil', '.puzzle-reward a'])
      await page.locator(selector).waitFor();
    const history = await read('history');
    assert.equal(history.length, count);
    for (const r of history) assert.ok(r.cardTicket && r.fossilTicket && r.puzzle === '');
  }
  await verifyResult(1);
  await page.reload();
  await verifyResult(1);
  for (const [subject, start, next] of [
    ['poetry', '#pv-start', '#pv-next'],
    ['thinking', '[data-topic=all]', '#think-next'],
  ]) {
    await go(subject);
    await click(start);
    for (let i = 0; i < 20; i++) {
      await page.locator(next).waitFor();
      if (await page.locator('#think-number').count()) await page.fill('#think-number', '1');
      else if (await page.locator('[data-option]').count()) await click('[data-option]');
      else await page.locator('.pv-options.order button').first().press('ArrowDown');
      const last = (await page.locator(next).textContent()).includes('交卷');
      await click(next);
      if (last) break;
    }
    await verifyResult(subject === 'poetry' ? 2 : 3);
  }
  console.log('Three practice subjects and reload verified');
  await go('games');
  await click('[data-open-game=twentyfour]');
  await click('#gift');
  assert.match(await page.locator('#explain').innerText(), /每天最多 3 份/);
  await click('#actions button');
  for (let i = 0; i < 20; i++) {
    if (i) await click('[data-next]');
    await page.locator('[data-card="3"]').waitFor();
    const values = (await page.locator('[data-card] strong').allTextContents()).map(Number);
    for (const [l, op, r] of math24.solve(values, 'basic')) {
      await click('[data-card="' + l + '"]');
      await click('[data-op="' + math24.ops.indexOf(op) + '"]');
      await click('[data-card="' + r + '"]');
    }
    await page.locator('[data-next]').waitFor();
    if ((i + 1) % 5 !== 0) continue;
    const state = (await read('games')).modules.twentyfour;
    assert.equal(state.gifts.length, Math.min(3, (i + 1) / 5));
    assert.equal(state.progress, 0);
    assert.equal(state.free.basic.count, i + 1);
    if (i === 19) {
      assert.equal(await page.locator('#actions.gifts').isVisible(), false);
      assert.equal(await page.locator('#gift').innerText(), '今日已满');
      break;
    }
    await page.locator('#actions.gifts').waitFor();
    if (i === 4) {
      assert.deepEqual(await page.locator('#actions button').allTextContents(), [
        '抽卡一次',
        '化石一块',
        '拼图碎片',
        '稍后再选',
      ]);
      await shot('game-gifts');
      await click('#actions button:last-child');
    } else if (i === 9) {
      for (const gift of ['抽卡一次', '化石一块']) {
        await page.getByRole('button', { name: gift }).click();
        await click('#actions button:first-child');
      }
      await page.reload();
      await page.locator('[data-next]').waitFor();
    } else {
      await page.getByRole('button', { name: '拼图碎片' }).click();
      await click('#actions button:first-child');
    }
  }
  console.log('PASS daily gifts at 5/10/15 only, reload after two and cap at 20');
  await page.reload();
  await click('#gift');
  assert.match(await page.locator('#explain').innerText(), /今天的 3 份礼物都拿到/);
  await click('#actions button');
  await go('puzzles');
  await page.locator('[data-place]').waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  const gifts = (await read('games')).modules.twentyfour.gifts;
  assert.deepEqual(
    gifts.map((g) => g.choice),
    ['puzzle', 'fossil', 'card'],
  );
  const rewards = await page.evaluate(async () => (await import('./storage.js')).loadRewardHistory());
  const rows = rewards.filter((r) => r.mode === 'twentyfour' && !r.solved);
  assert.equal(rows.filter((r) => r.cardTicket).length, 1);
  assert.equal(rows.filter((r) => r.fossilTicket).length, 1);
  assert.equal(rows.filter((r) => r.puzzle === '').length, 1);
  assert.equal((await read('history')).length, 3);
  for (let i = 0; i < 4; i++) await click('[data-place]');
  await page.locator('[data-practice]').waitFor();
  await page.reload();
  await page.locator('[data-practice]').waitFor();
  assert.equal((await read('games')).modules.twentyfour.gifts[0].puzzle, 'wisteria');
  assert.equal(await page.locator('.found').count(), 4);
  await shot('mobile-progress');
  console.log('24 game, deferred gift, cross-source placement and reload verified');
  // Seed the remaining 32 tickets only in this isolated browser profile.
  await page.evaluate(() => {
    const k = 'math-island-v1:history',
      rows = JSON.parse(localStorage.getItem(k));
    const fresh = Array.from({ length: 32 }, () => ({ ...rows.at(-1), id: crypto.randomUUID(), puzzle: '' }));
    localStorage.setItem(k, JSON.stringify([...fresh, ...rows]));
  });
  await page.setViewportSize({ width: 1170, height: 880 });
  await page.reload();
  await go('avatar?slot=sets&suit=wisteria');
  await page.locator('[data-save]:enabled').waitFor();
  assert.equal(await page.locator('[data-uncover]:visible').count(), 0);
  for (const { id, name } of suits) {
    await go('puzzles?suit=' + id);
    await page.locator('.puzzle-room nav [aria-current][href$="' + id + '"]').waitFor();
    const n = await page.locator('.found').count();
    for (let i = n; i < 9; i++) {
      if (i === 7 && id === 'jelly') await shot('seven');
      await click('[data-place]');
      await page.waitForFunction((n) => document.querySelectorAll('.found').length === n, i + 1);
    }
    await click('.puzzle-info a');
    await page.locator('[data-save]:enabled').waitFor();
    assert.equal(await page.locator('.dress-note strong').textContent(), name);
    await click('[data-turn="1"]');
    await click('[data-turn="-1"]');
    await click('[data-save]');
    await page.locator('[data-dirty=false]').waitFor();
    const state = await read('habitat');
    assert.equal(state.avatar.suit, id);
    assert.deepEqual(state.purchases, []);
    await page.reload();
    await page.locator('[data-save]:enabled').waitFor();
    assert.equal(await page.locator('.dress-note strong').textContent(), name);
    await page.waitForFunction(() =>
      [...document.querySelectorAll('[data-set] canvas')].slice(0, 6).every((c) =>
        c
          .getContext('2d')
          .getImageData(0, 0, c.width, c.height)
          .data.some((v) => v),
      ),
    );
    if (id === 'bamboo') await shot('equipped');
    await click('[data-uncover]');
    await page.locator('[data-uncover][hidden]').waitFor({ state: 'attached' });
    await click('[data-undo]');
    await page.locator('[data-dirty=false]').waitFor();
    await go('home');
    await page.locator('.home-avatar img').waitFor();
    assert.ok((await page.locator('.home-avatar island-avatar').getAttribute('aria-label')).includes(name));
    console.log('Verified', id);
  }
  await go('puzzles?suit=berry');
  await page.locator('.puzzle-grid.complete').waitFor();
  await shot('unlocked');
  assert.deepEqual(errors, []);
} catch (e) {
  console.error(page.url(), errors);
  await shot('error');
  throw e;
} finally {
  await browser.close();
}
