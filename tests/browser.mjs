import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 860 },
  });
  page.setDefaultTimeout(process.env.CI ? 30000 : 8000);
  const errors = [];
  page.on('pageerror', (e) => {
    console.error(e);
    errors.push(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text());
  });
  await page.goto(process.env.BASE_URL || 'http://localhost:3012');
  const button = (name) => page.getByRole('button', { name, exact: true });
  await page.locator('canvas[data-ready=true]').waitFor();
  await page.waitForFunction(
    () => document.querySelectorAll('.preset img').length === 8,
  );
  const shot = async (name) => {
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done(true))),
        ),
    );
    if (process.env.SHOTS)
      await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
  };
  await shot('portrait');
  const canvas = page.locator('canvas');
  const darkPortrait = await canvas.screenshot();
  await button('White Limbo').click();
  await shot('limbo-portrait');
  assert.ok(
    !(await canvas.screenshot()).equals(darkPortrait),
    'Limbo changes the portrait',
  );
  await button('Studio').click();
  await shot('limbo-studio');
  const limboStudio = await canvas.screenshot();
  await button('Dark Studio').click();
  await shot('dark-studio');
  assert.ok(
    !(await canvas.screenshot()).equals(limboStudio),
    'Limbo changes the studio',
  );
  await button('Portrait').click();
  const preview = () => page.locator('.preset img').first().getAttribute('src');
  const neutralThumb = await preview();
  const choose = async (name) => {
    await page.locator('.subject-menu > button').click();
    await page
      .locator('.subjects')
      .getByRole('button', { name, exact: true })
      .click();
    await page.locator('canvas').filter({ visible: true }).waitFor();
    await page.waitForFunction(
      (expected) =>
        document.querySelector('canvas').dataset.subject === expected,
      name,
    );
  };
  await choose('Rei Ayanami');
  await shot('rei-full');
  assert.notEqual(
    (await preview()) === neutralThumb,
    true,
    'lighting thumbnails show the current built-in subject',
  );
  await page.getByLabel('Framing').selectOption('Headshot');
  await shot('rei-head');
  await choose('Rei Ayanami — Longinus');
  await shot('longinus-full');
  await button('Three-point').click();
  await page.getByLabel('Framing').selectOption('Half body');
  await shot('longinus-half');
  await page.getByLabel('Framing').selectOption('Headshot');
  await shot('longinus-head');
  await button('Rembrandt').click();
  await choose('Neutral');
  assert.equal((await preview()) === neutralThumb, true);
  const slider = (name) => page.getByRole('slider', { name, exact: true });
  await slider('Intensity').press('ArrowRight');
  assert.equal(await slider('Intensity').inputValue(), '86');
  await button('Undo').click();
  assert.equal(await slider('Intensity').inputValue(), '85');
  await button('Add light').click();
  assert.equal(await page.locator('.light-row').count(), 4);
  await button('Remove light').click();
  assert.equal(await page.locator('.light-row').count(), 3);
  await button('Saved').click();
  page.once('dialog', (d) => d.accept('Evening'));
  await button('Save current lighting').click();
  await button('Evening').click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'broken.glb',
    mimeType: 'model/gltf-binary',
    buffer: Buffer.from('invalid'),
  });
  await page.getByRole('status').filter({ hasText: 'Choose a GLB' }).waitFor();
  await button('Close').click();
  await page
    .locator('input[type=file]')
    .setInputFiles('public/models/neutral.glb');
  await button('neutral').click();
  await page.locator('.subjects').getByText('Neutral', { exact: true }).click();
  await page.locator('.status').waitFor({ state: 'hidden' });
  for (const name of [
    'Three-point',
    'Loop',
    'Butterfly',
    'Split',
    'Rim',
    'Silhouette',
    'Color gels',
  ]) {
    await button(name).click();
    await shot(name);
  }
  await button('Studio').click();
  await shot('studio');
  await page.mouse.move(307, 301);
  await page.mouse.down();
  await page.mouse.move(355, 270, { steps: 5 });
  await page.mouse.up();
  assert.notEqual(await slider('Horizontal').inputValue(), '-55');
  await button('Undo').click();
  assert.equal(await slider('Horizontal').inputValue(), '-55');
  await button('Portrait').click();
  await button('Color gels').click();
  await button('Swap colors').click();
  assert.equal(
    await page.getByLabel('Hex color').first().inputValue(),
    '#00E5FF',
  );
  await page.keyboard.press('Escape');
  await button('White Limbo').click();
  await shot('limbo-gels');
  const download = page.waitForEvent('download');
  await button('Export').click();
  assert.match((await download).suggestedFilename(), /\.png$/);
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('mobile');
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
  await button('Lights').click();
  await page
    .locator('aside')
    .evaluate(async (el) =>
      Promise.all(el.getAnimations().map((a) => a.finished)),
    );
  await shot('mobile-controls');
  assert.equal(
    await button('White Limbo').getAttribute('aria-pressed'),
    'true',
  );
  await button('Dark Studio').click();
  await button('White Limbo').click();
  await shot('mobile-limbo');
  await page.reload();
  await page.locator('canvas[data-ready=true]').waitFor();
  await button('Lights').click();
  assert.equal(
    await button('White Limbo').getAttribute('aria-pressed'),
    'true',
  );
  if (process.env.OFFLINE) {
    assert.equal(await page.locator('link[rel=manifest]').count(), 1);
    await page.evaluate(() => navigator.serviceWorker.ready);
    assert.equal(
      await page.evaluate(async () => (await caches.match('/'))?.redirected),
      false,
    );
    await page.context().setOffline(true);
    await page.reload();
    await page.locator('canvas[data-ready=true]').waitFor();
    await choose('Rei Ayanami — Longinus');
    await shot('longinus-offline');
    await choose('Rei Ayanami');
    await shot('rei-offline');
    const reset = await page.locator('.reset').boundingBox();
    assert.ok(
      (await page.locator('.toolbar').boundingBox()).x > reset.x + reset.width,
    );
    await page.reload();
    await page.waitForFunction(
      () => document.querySelector('canvas')?.dataset.subject === 'Rei Ayanami',
    );
    assert.equal(
      await button('Color gels').getAttribute('aria-pressed'),
      'true',
    );
  }
  assert.deepEqual(errors, []);
  console.log('Browser checks passed');
} finally {
  await browser.close();
}
