import { expect, test } from '@rstest/core';
import { BoxGeometry, Group, Mesh } from 'three';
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
import { centerFigure, validateModel } from '../src/subjects';
import 'fake-indexeddb/auto';
import { store } from '../src/storage';

test('Longinus scales to body height and rotates around the authored body axis', () => {
  const scene = new Group();
  const body = new Mesh(new BoxGeometry(0.5, 1.6, 0.4));
  body.position.set(0.05, 0.8, 0.09);
  const spear = new Mesh(new BoxGeometry(0.1, 2.3, 0.1));
  spear.name = 'Longinus_|_Lance001';
  spear.position.set(0.4, 1.15, 0.25);
  scene.add(body, spear);
  const root = centerFigure(scene, true);
  expect(root.scale.y).toBeCloseTo(1 / 1.6);
  expect(scene.position.x).toBe(0);
  expect(scene.position.z).toBe(0);
  expect(scene.position.y).toBeCloseTo(-0.8);
});

test('environment survives sessions, presets and history', async () => {
  const s = initial();
  expect(s.environment).toBe('dark');
  const h = history(s);
  const limbo = h.edit({ ...s, environment: 'limbo' });
  expect(valid(limbo)).toBe(true);
  expect(applyPreset(limbo, presets[6]).environment).toBe('limbo');
  expect(
    applyPreset(limbo, { name: 'Custom', lights: s.lights }).environment,
  ).toBe('limbo');
  expect(h.undo()).toEqual(s);
  expect(h.redo()).toEqual(limbo);
  const db = await store();
  await db.put('sessions', limbo, 'last');
  db.close();
  const reopened = await store();
  expect(await reopened.get('sessions', 'last')).toEqual(limbo);
  await reopened.delete('sessions', 'last');
  reopened.close();
});

test('accepts legacy scenes but rejects unknown environments', () => {
  const { environment, ...legacy } = initial();
  expect(valid(legacy)).toBe(true);
  expect(valid({ ...legacy, environment: 'outdoors' })).toBe(false);
  expect(valid({ ...legacy, environment: null })).toBe(false);
});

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
