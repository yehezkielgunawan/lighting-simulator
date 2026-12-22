import { expect, test } from '@rstest/core';
import {
  applyPreset,
  dimensions,
  gels,
  history,
  initial,
  polar,
  position,
  presets,
  valid,
} from '../src/scene';
import { validateModel } from '../src/subjects';
import 'fake-indexeddb/auto';
import { store } from '../src/storage';

test('switching presets never mutates originals or loses framing', () => {
  expect(presets).toHaveLength(8);
  expect(gels).toHaveLength(7);
  let s = initial();
  for (const p of presets) {
    s = applyPreset(s, p);
    expect(valid(s)).toBe(true);
    expect(s.camera).toEqual(initial().camera);
    s.lights[0].intensity = 0;
    expect(p.lights[0].intensity).toBeGreaterThan(0);
  }
  expect(valid({ ...s, lights: [{ ...s.lights[0], color: 'invalid' }] })).toBe(
    false,
  );
});
test('light drag coordinates round trip', () => {
  for (const l of presets.flatMap((p) => p.lights)) {
    const v = polar(position(l));
    expect(v.distance).toBeCloseTo(l.distance);
    expect(v.elevation).toBeCloseTo(l.elevation);
    expect(v.azimuth).toBeCloseTo(l.azimuth);
  }
});
test('one gesture is one undo and a new edit clears redo', () => {
  const h = history(initial());
  h.edit({ ...h.now, rotation: 2 }, 'rotate');
  h.edit({ ...h.now, rotation: 5 }, 'rotate');
  expect(h.undo().rotation).toBe(0);
  expect(h.redo().rotation).toBe(5);
  h.undo();
  h.edit({ ...h.now, rotation: 3 });
  expect(h.redo().rotation).toBe(3);
});
test('export keeps crop ratio', () => {
  expect(dimensions('4:5')).toEqual([1080, 1350]);
  expect(dimensions('16:9')).toEqual([1920, 1080]);
});
test('rejects malformed assets', () => {
  expect(() => validateModel(new ArrayBuffer(100))).toThrow();
});
test('local configurations survive reload and deletion', async () => {
  const db = await store();
  await db.put('presets', initial(), 'A');
  expect(await db.get('presets', 'A')).toEqual(initial());
  await db.delete('presets', 'A');
  expect(await db.get('presets', 'A')).toBeUndefined();
  db.close();
});
