import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
  async function exportPhoto() {
    const pending = page.waitForEvent('download');
    await button('Export').click();
    return readFile(await (await pending).path());
  }
  const original = await exportPhoto();
  await button('Studio').click();
  const bounds = await canvas.boundingBox();
  await page.mouse.move(bounds.x + 60, bounds.y + bounds.height - 100);
  await page.mouse.wheel(0, -300);
  await page.waitForFunction(
    () => !document.querySelector('[title="Undo"]').disabled,
  );
  const zoomed = await exportPhoto();
  assert.ok(!zoomed.equals(original), 'Studio preview zoom changes export');
  await button('Portrait').click();
  assert.ok((await exportPhoto()).equals(zoomed));
  await button('Undo').click();
  assert.ok((await exportPhoto()).equals(original));
  await button('Redo').click();
  assert.ok((await exportPhoto()).equals(zoomed));
  await button('Undo').click();
  await button('Studio').click();
  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await canvas.boundingBox();
  const touch = await page.context().newCDPSession(page);
  const pinch = (type, offsets) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: offsets.map((offset, id) => ({
        id,
        x: mobile.x + offset,
        y: mobile.y + mobile.height - 110,
      })),
    });
  await pinch('touchStart', [45, 115]);
  await pinch('touchMove', [35, 180]);
  await pinch('touchEnd', []);
  await touch.detach();
  assert.ok(
    !(await exportPhoto()).equals(original),
    'Pinch stays with the preview across its edge',
  );
  await button('Portrait').click();
  await page.setViewportSize({ width: 1366, height: 860 });
  await button('Undo').click();
  assert.ok((await exportPhoto()).equals(original));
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
  await button('Pose').click();
  await button('Edit Pose').click();
  const hand = page.getByLabel('Left hand', { exact: true });
  await hand.waitFor({ state: 'visible' });
  const before = await hand.boundingBox();
  assert.ok(before);
  const x = before.x + before.width / 2,
    y = before.y + before.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 25, y - 38, { steps: 5 });
  await page.mouse.up();
  await shot('rei-edit');
  assert.ok((await hand.boundingBox()).y < before.y - 30);
  await page.getByTitle('Undo', { exact: true }).click();
  await shot('rei-undo');
  assert.ok(Math.abs((await hand.boundingBox()).y - before.y) < 1);
  await button('Done').click();
  assert.equal(await hand.count(), 0);
  await button('Pose').click();
  await button('Reaching').click();
  await shot('rei-reaching');
  await button('Pose').click();
  assert.equal(await page.locator('.pose-grid img').count(), 13);
  await shot('rei-library');
  page.once('dialog', (dialog) => dialog.accept('Reach study'));
  await button('Save As…').click();
  await button('Reach study').waitFor();
  await button('Reset Pose').click();
  await button('Pose').click();
  await button('My Poses').click();
  await button('Reach study').click();
  await button('Pose').click();
  assert.equal(await button('Reaching').getAttribute('aria-pressed'), 'true');
  await button('Reset Pose').click();
  await button('Pose').click();
  assert.equal(await button('Relaxed').getAttribute('aria-pressed'), 'true');
  await button('Extended Arm').click();
  await button('Pose').click();
  assert.equal(
    await button('Extended Arm').getAttribute('aria-pressed'),
    'true',
  );
  await button('Reset Pose').click();
  assert.notEqual(
    (await preview()) === neutralThumb,
    true,
    'lighting thumbnails show the current built-in subject',
  );
  await page.getByLabel('Framing').selectOption('Headshot');
  await shot('rei-head');
  await choose('Rei Ayanami — Longinus');
  await button('Pose').click();
  assert.equal(await page.locator('.pose-grid img').count(), 6);
  assert.equal(await button('Sentinel').getAttribute('aria-pressed'), 'true');
  await button('My Poses').click();
  assert.equal(await button('Reach study').count(), 0);
  await button('Presets').click();
  for (const name of [
    'Reverence',
    'Guardian',
    'Kneeling',
    'Contemplation',
    'Battle Ready',
  ]) {
    await button(name).click();
    await shot(name);
    await button('Pose').click();
  }
  await button('Reset Pose').click();
  await button('Pose').click();
  await page.getByLabel('Two-handed').check();
  const spacing = page.getByLabel('Grip spacing');
  await spacing.press('End');
  assert.ok(
    Number(await spacing.inputValue()) < 0.55,
    'unreachable spacing is constrained',
  );
  await page.getByLabel('Primary grip').selectOption('L');
  assert.equal(await page.getByLabel('Primary grip').inputValue(), 'L');
  await button('Edit Pose').click();
  for (const name of ['Move spear', 'Rotate spear']) {
    const handle = button(name);
    await handle.waitFor({ state: 'visible' });
    const start = await handle.boundingBox();
    await handle.press('ArrowRight');
    await shot(name);
    assert.ok((await handle.boundingBox()).x > start.x);
    await page.getByTitle('Undo', { exact: true }).click();
    await shot(`${name}-undo`);
    assert.ok(Math.abs((await handle.boundingBox()).x - start.x) < 1);
  }
  await button('Done').click();
  await button('Pose').click();
  await page.getByLabel('Ground lock').uncheck();
  page.once('dialog', (dialog) => dialog.accept('Spear study'));
  await button('Save As…').click();
  await button('Spear study').waitFor();
  await button('Reset Pose').click();
  await button('Pose').click();
  await button('My Poses').click();
  await button('Spear study').click();
  await button('Pose').click();
  assert.equal(await page.getByLabel('Ground lock').isChecked(), false);
  assert.equal(await page.getByLabel('Primary grip').inputValue(), 'L');
  await button('Reset Pose').click();
  await shot('longinus-full');
  if (process.env.SHOTS) {
    for (const ratio of ['1:1', '3:2', '16:9', '9:16', '4:5']) {
      await page.getByLabel('Aspect ratio').selectOption(ratio);
      for (const crop of [
        'Headshot',
        'Half body',
        'Three-quarter',
        'Full body',
      ]) {
        await page.getByLabel('Framing').selectOption(crop);
        await shot(`lance-${ratio.replace(':', '-')}-${crop}`);
      }
    }
  }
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
    await button('Pose').click();
    await button('My Poses').click();
    await button('Reach study').click();
    await shot('mobile-saved-pose');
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
