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

test('production cache includes the HTML, build chunks and both subjects', () => {
  const worker = readFileSync('dist/sw.js', 'utf8');
  const html = readFileSync('dist/index.html', 'utf8');
  for (const file of [
    '/index.html',
    '/models/neutral.glb',
    '/models/rei.glb',
    '/manifest.webmanifest',
    ...Array.from(
      html.matchAll(/(?:src|href)="([^"]+)"/g),
      (match) => match[1],
    ),
  ]) {
    assert.ok(worker.includes(file), file);
  }
});
