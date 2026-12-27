import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('Workers control files stay out of the service worker cache', () => {
  const worker = readFileSync('dist/sw.js', 'utf8');
  assert.doesNotMatch(worker, /"\/_(headers|redirects)"/);
  const headers = readFileSync('dist/_headers', 'utf8');
  assert.match(headers, /\/sw\.js\s+Cache-Control: no-cache/);
  assert.match(
    headers,
    /\/static\/\*\s+Cache-Control: public, max-age=31536000, immutable/,
  );
});

test('production cache includes the HTML, branding, build chunks and all subjects', () => {
  const worker = readFileSync('dist/sw.js', 'utf8');
  const html = readFileSync('dist/index.html', 'utf8');
  assert.match(html, /og:image"/);
  assert.match(html, /summary_large_image/);
  assert.ok(html.includes('https://lumina.yehezgun.com/og-image.png'));
  const card = readFileSync('dist/og-image.png');
  assert.equal(card.readUInt32BE(16), 1200);
  assert.equal(card.readUInt32BE(20), 630);
  for (const file of [
    '/index.html',
    '/models/neutral.glb',
    '/models/rei.glb',
    '/models/rei-longinus.glb',
    '/logo.svg',
    '/wordmark.svg',
    '/og-image.png',
    '/apple-touch-icon.png',
    '/manifest.webmanifest',
    ...Array.from(
      html.matchAll(/(?:src|href)="([^"]+)"/g),
      (match) => match[1],
    ),
  ]) {
    assert.ok(worker.includes(file), file);
  }
});
