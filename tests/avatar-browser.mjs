// Optional visual sweep. Run against npm start with PLAYWRIGHT_CORE and CHROMIUM_PATH as in update-browser.mjs.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /WebGL|shader/i.test(m.text())) errors.push(m.text().slice(0, 400));
  });
  await page.goto('http://127.0.0.1:' + (process.env.PORT || 4173) + '/#/avatar');
  await page.waitForSelector('.avatar-preview canvas');
  await mkdir('outputs/avatar/fits', { recursive: true });
  // Exercise the full-size depth pass, including a resize after drawing tiles.
  await page.evaluate(async () => {
    const { look } = await import('./avatar/catalog.js');
    const { draw } = await import('./avatar/studio.js');
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d', { willReadFrequently: true });
    function render(width, height, angle, slot, small = false, options) {
      canvas.width = width;
      canvas.height = height;
      draw(canvas, look(options), angle, !!slot, slot, small);
      const bytes = ctx.getImageData(0, 0, width, height).data;
      let visible = 0;
      for (let i = 3; i < bytes.length; i += 4) if (bytes[i] > 192) visible++;
      if (visible < width * height * 0.1 || visible > width * height * 0.98) throw Error('异常的形象轮廓 ' + slot);
      return canvas.toDataURL();
    }
    const front = render(436, 600, 0, 'portrait');
    render(436, 600, 0, 'portrait', false, { hair: 12, hat: 14, width: 5 });
    if (ctx.getImageData(0, 0, 436, 1).data.some((v, i) => i % 4 === 3 && v)) throw Error('帽顶超出预览');
    render(218, 192, 0, 'coat', true);
    render(264, 352, 0, '');
    if (render(436, 600, -0.62, 'portrait') === front) throw Error('侧面视角没有更新');
  });
  const keys = await page.evaluate(async () => Object.keys((await import('./avatar/catalog.js')).slots));
  let tested = 0;
  for (const key of [...keys, 'rewards', 'layers']) {
    const { picture, count, problems } = await page.evaluate(async (key) => {
      const { slots, pins, look, canDye } = await import('./avatar/catalog.js');
      const { draw, prepare } = await import('./avatar/studio.js');
      const s = slots[key],
        width = 172,
        height = s ? 172 : 224;
      const cases = [];
      if (s)
        for (const [i, name] of s.options.entries()) {
          if (name === '无') continue;
          cases.push({
            a: look({
              hair: ['earring', 'ears'].includes(key) ? 9 : 1,
              coat: ['top', 'bottom', 'neck'].includes(key) ? 0 : 2,
              [key]: i,
            }),
            name,
          });
        }
      if (key === 'rewards')
        for (let i = 0; i < pins.length; i++)
          cases.push({ a: { ...look(), pin: pins[i], charm: i % 8 }, name: pins[i] });
      if (key === 'layers')
        for (let i = 0; i < 24; i++)
          for (const angle of [0, -1.19, 2.857]) {
            const a = look({
              hair: i,
              bang: i % 10,
              face: i % slots.face.options.length,
              faceColor: i % 10,
              eyes: i % slots.eyes.options.length,
              nose: i % slots.nose.options.length,
              mouth: i % slots.mouth.options.length,
              eyeGap: i % 2 ? 5 : -5,
              eyeSize: 5,
              eyeY: i % 3 ? 5 : -5,
              body: i % 4,
              hat: (i % 19) + 1,
              coat: i % 16,
              coatColor: i % 20,
              bag: i % 12,
              hand: i % 12,
              neck: i % 12,
              earring: (i % 8) + 1,
              glasses: (i % 11) + 1,
              bottom: i % 16,
              shoes: i % 12,
              socks: i % 10,
            });
            cases.push({ a, name: String(i), angle });
          }
      const canvas = document.createElement('canvas'),
        sheet = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true }),
        out = sheet.getContext('2d');
      canvas.width = width;
      canvas.height = height;
      const columns = key === 'layers' ? 9 : 8;
      sheet.width = columns * width;
      sheet.height = Math.ceil(cases.length / columns) * (height + 21);
      out.fillStyle = '#f4f7ed';
      out.fillRect(0, 0, sheet.width, sheet.height);
      out.fillStyle = '#184332';
      out.font = '14px sans-serif';
      const seen = new Set(),
        problems = [];
      for (const [i, { a, name, angle = 0 }] of cases.entries()) {
        const x = (i % columns) * width,
          y = Math.floor(i / columns) * (height + 21);
        await prepare(a);
        draw(canvas, a, angle, !!s, key);
        out.drawImage(canvas, x, y);
        out.fillText(name, x + 10, y + height + 15);
        const data = ctx.getImageData(0, 0, width, height).data;
        if (!data.some((v, j) => j % 4 === 3 && v)) problems.push(name + ' 空白');
        if (s) {
          const pixels = canvas.toDataURL();
          if (seen.has(pixels)) problems.push(name + ' 重复');
          seen.add(pixels);
          if (canDye(key, a[key])) {
            const color = key + 'Color';
            draw(canvas, { ...a, [color]: (a[color] + 7) % s.colors.length }, angle, true, key);
            if (canvas.toDataURL() === pixels) problems.push(name + ' 配色不可见');
          }
          // The picker isolates clothing on a transparent canvas. Also check that path.
          draw(canvas, a, 0, true, key, true);
          if (!ctx.getImageData(0, 0, width, height).data.some((v, j) => j % 4 === 3 && v))
            problems.push(name + ' 缩略图空白');
        } else if (
          data.some(
            (v, j) =>
              v &&
              j % 4 === 3 &&
              (j < width * 4 ||
                j >= data.length - width * 4 ||
                j % (width * 4) === 3 ||
                j % (width * 4) === width * 4 - 1),
          )
        )
          problems.push(name + ' 超出画布');
      }
      return { picture: sheet.toDataURL().split(',')[1], count: cases.length, problems };
    }, key);
    await writeFile('outputs/avatar/fits/' + key + '.png', Buffer.from(picture, 'base64'));
    if (keys.includes(key)) tested += count;
    console.log(key, count, problems);
    errors.push(...problems);
  }
  assert.ok(tested > 1000);
  assert.deepEqual(errors, []);
  console.log(tested, 'styles checked, see outputs/avatar/fits');
} finally {
  await browser.close();
}
