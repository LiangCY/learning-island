// Run with npm start and the same browser environment as tests/avatar-browser.mjs.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SKINS } from '../dist/skins.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] });
const base = 'http://127.0.0.1:' + (process.env.PORT || 4173) + '/';
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  page.setDefaultTimeout(16000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  const click = selector => page.locator(selector).first().click();
  const read = key => page.evaluate(k => JSON.parse(localStorage.getItem('math-island-v1:' + k)), key);
  const skin = async id => {
    await click('#choose-skin');
    await click('#skin-picker [data-skin="' + id + '"]');
    assert.equal(await page.getAttribute('html', 'data-skin'), id);
    assert.equal(await page.getAttribute('meta[name=theme-color]', 'content'), SKINS[id].main);
    assert.equal((await read('appearance')).skin, id);
  };
  const saved = () => page.waitForSelector('.dress-note a');
  await page.goto(base);
  for (const id of Object.keys(SKINS)) await skin(id);
  await click('[data-nav=avatar]');
  await page.waitForSelector('[data-save]:enabled');
  await click('[data-part=coat]');
  await click('[data-option-id="5"]');
  assert.ok(await page.isDisabled('[data-save]'));
  await click('[data-free]');
  await click('[data-part=eyes]');
  await click('[data-option-id="2"]');
  await click('[data-tune]');
  await page.locator('[data-fit="eyeSize"]').press('ArrowRight');
  await click('[data-undo]');
  await click('[data-save]');
  await saved();
  const first = await read('habitat');
  assert.equal(first.avatar.eyes, 2);
  assert.equal(first.avatar.eyeSize, 0);
  assert.deepEqual(first.purchases, []);
  await click('.dress-note a');
  await page.waitForSelector('.home-avatar img');
  await click('[data-count="20"]');
  await click('#start');
  await page.fill('#answer-0', '7');
  await skin('midnight');
  assert.equal(await page.inputValue('#answer-0'), '7');
  for (let i = 0; i < 20; i++) {
    await page.fill('#answer-' + i, '7');
    if (i % 10 === 9) await click('#next-page');
  }
  await click('#confirm-dialog');
  await page.waitForFunction(() => document.querySelector('#report-preview')?.naturalWidth === 1200);
  assert.equal((await read('history'))[0].skin, 'midnight');
  assert.deepEqual((await read('history'))[0].avatar, first.avatar);
  console.log('PASS skins, insufficient funds, face, undo, practice, report');
  await click('[data-nav=avatar]');
  await click('[data-part=coat]');
  await click('[data-option-id="5"]');
  await click('[data-save]');
  await click('#cancel-dialog');
  assert.deepEqual(await read('habitat'), first);
  await click('[data-save]');
  await click('#confirm-dialog');
  await saved();
  const bought = await read('habitat');
  assert.equal(bought.purchases.length, 1);
  assert.equal(bought.purchases[0].paid, 100);
  assert.match(await page.innerText('.dress-title strong'), /^20 /);
  await click('[data-tint="19"]');
  await click('[data-save]');
  await saved();
  const dyed = await read('habitat');
  assert.equal(dyed.avatar.coatColor, 19);
  assert.deepEqual(dyed.purchases, bought.purchases);
  assert.deepEqual(dyed.outfits, first.outfits);
  await page.reload();
  await click('[data-part=coat]');
  assert.equal(await page.getAttribute('[data-option-id="5"]', 'aria-pressed'), 'true');
  assert.equal(await page.getAttribute('[data-tint="19"]', 'aria-pressed'), 'true');
  await click('.pet-link');
  await click('.habitat-theme summary');
  await click('.habitat-theme [data-skin=newyear]');
  await click('[data-nav=home]');
  assert.match(await page.innerText('#welcome'), /新春/);
  await click('#device-tools');
  const downloading = page.waitForEvent('download');
  await click('#export-save');
  const file = await readFile(await (await downloading).path());
  await click('#close-device-tools');
  await skin('green');
  await click('#device-tools');
  await page.setInputFiles('#import-save', { name: 'test.json', mimeType: 'application/json', buffer: file });
  await click('#backup-before-import');
  await Promise.all([page.waitForEvent('load'), click('#confirm-import')]);
  assert.equal(await page.evaluate(() => scrollY), 0);
  await page.waitForSelector('.home-avatar img');
  assert.equal(await page.getAttribute('html', 'data-skin'), 'newyear');
  assert.deepEqual(await read('habitat'), dyed);
  assert.deepEqual((await read('history'))[0].avatar, first.avatar);
  console.log('PASS purchase, cancel, free recolor, separate wardrobes, backup and restore');

  // Complete collections in this isolated context, then simulate missing offline art.
  await page.evaluate(async () => {
    const { CARDS_BY_DECK } = await import('./cards.js');
    const record = JSON.parse(localStorage.getItem('math-island-v1:history'))[0];
    const draws = CARDS_BY_DECK.myths.map(({ id }, i) => ({
      roundId: String(i), cardId: id, date: record.date, intensity: 20,
    }));
    localStorage.setItem('math-island-v1:cards', JSON.stringify({ draws }));
    localStorage.setItem('math-island-v1:history', JSON.stringify(draws.map(({roundId}, k) => ({
      ...record, id: roundId, ...(k < 6 ? { fossil: { i: 0, k, installed: true } } : {}),
    }))));
  });
  await page.goto(base + '#/avatar?slot=pin');
  await click('[data-prize]:enabled');
  await click('[data-part=charm]');
  await click('[data-prize="0"]');
  await click('[data-save]');
  await saved();
  const decorated = (await read('habitat')).avatar;
  assert.equal(decorated.pin, 'myths');
  assert.equal(decorated.charm, 0);
  const missing = /assets\/(pins|dino\/portraits)\.webp$/;
  await page.route(missing, route => route.abort());
  await page.reload();
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.avatar-preview canvas');
    return canvas && canvas.getContext('2d').getImageData(0,0,800,1100).data.some((v,i) => i%4 === 3 && v);
  });
  await click('.dress-title a');
  const src = async () => (await page.waitForSelector('.home-avatar img')).getAttribute('src');
  const fallback = await src();
  await page.unroute(missing);
  await click('[data-nav=history]');
  await click('[data-nav=home]');
  assert.notEqual(await src(), fallback);
  assert.deepEqual((await read('habitat')).avatar, decorated);
  assert.deepEqual(errors, []);
  console.log('PASS badge, charm, missing textures, online recovery');
} finally {
  await browser.close();
}
