import { expect, test } from '@rstest/core';
import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { createLimbo } from '../src/environment';

test('white sweep has smooth inward normals and receives shadows', () => {
  const { group, dispose } = createLimbo();
  const surface = group.children[0];
  if (!(surface instanceof Mesh)) throw Error('Missing cyclorama mesh');
  expect(surface.receiveShadow).toBe(true);
  expect(surface.castShadow).toBe(false);
  expect(surface.material.color.getHex()).toBe(0xffffff);
  expect(surface.material.roughness).toBe(1);
  const { normal, position } = surface.geometry.attributes;
  expect(position.array.every(Number.isFinite)).toBe(true);
  let previous = new Vector3(0, 1, 0);
  for (let i = 0; i < normal.count; i++) {
    const n = new Vector3().fromBufferAttribute(normal, i);
    expect(previous.dot(n)).toBeGreaterThan(0.998);
    previous = n;
  }
  expect(previous.z).toBeCloseTo(1);
  const released: string[] = [];
  surface.geometry.addEventListener('dispose', () => released.push('geometry'));
  surface.material.addEventListener('dispose', () => released.push('material'));
  dispose();
  expect(released).toEqual(['geometry', 'material']);
});

test('camera rays meet the floor and wall from inside but can orbit behind them', () => {
  const { group, setFloorHeight, dispose } = createLimbo();
  setFloorHeight(-0.58);
  const bounds = new Box3().setFromObject(group);
  expect(bounds.min.y).toBeCloseTo(-0.58);
  expect(bounds.max.x - bounds.min.x).toBe(24);
  const hit = (from: Vector3, direction: Vector3) =>
    new Raycaster(from, direction.normalize()).intersectObject(group)[0];
  expect(hit(new Vector3(), new Vector3(0, -1, 0)).distance).toBeCloseTo(0.58);
  expect(hit(new Vector3(0, 0, -10), new Vector3(0, 0, 1))).toBeUndefined();
  expect(hit(new Vector3(0, -2, 0), new Vector3(0, 1, 0))).toBeUndefined();
  for (const x of [-0.5, 0, 0.5]) {
    for (const y of [-0.5, 0, 0.5]) {
      expect(hit(new Vector3(0, 0, 8), new Vector3(x, y, -1))).toBeDefined();
    }
  }
  dispose();
});
