import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

const site = new URL(process.argv[2]);
const serviceWorker = readFileSync('dist/sw.js', 'utf8');

async function get(path) {
  const response = await fetch(new URL(path, site), {
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(response.status, 200, `${path}: HTTP ${response.status}`);
  return response;
}

async function verify() {
  const html = await (await get('/')).text();
  assert.match(html, /<title>Lumina/);
  const worker = await get('/sw.js');
  assert.match(worker.headers.get('content-type') ?? '', /javascript/);
  assert.ok(
    (await worker.text()) === serviceWorker,
    'Service worker differs from the tested build',
  );
  const manifest = await (await get('/manifest.webmanifest')).json();
  assert.equal(manifest.short_name, 'Lumina');
  for (const name of ['neutral', 'rei', 'rei-longinus']) {
    const model = await get(`/models/${name}.glb`);
    const bytes = Buffer.from(await model.arrayBuffer());
    assert.equal(
      bytes.toString('ascii', 0, 4),
      'glTF',
      `Invalid ${name} model`,
    );
    assert.equal(
      bytes.readUInt32LE(8),
      bytes.length,
      `Truncated ${name} model`,
    );
  }
}

// Allow for local startup and first-time DNS/certificate provisioning.
for (let attempt = 1; attempt <= 12; attempt++) {
  try {
    await verify();
    console.log(
      `Verified ${site.origin}: HTML, service worker, manifest and all models`,
    );
    break;
  } catch (error) {
    if (attempt === 12) throw error;
    console.warn(`Attempt ${attempt}: ${error.message}`);
    await delay(5000);
  }
}
