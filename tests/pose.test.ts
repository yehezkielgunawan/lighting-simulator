import { readFileSync } from 'node:fs';
import { expect, test } from '@rstest/core';
import { Bone, Group, Vector3 } from 'three';
import { createRig, poses, relaxed } from '../src/pose';
import { initial, valid } from '../src/scene';

test('presets solve from rest, including after unreachable targets', () => {
  const root = rig();
  const apply = createRig(root);
  const point = (id: string) =>
    root.getObjectByName(id)?.getWorldPosition(new Vector3()) as Vector3;
  expect(Object.keys(poses)).toHaveLength(10);
  for (const pose of Object.values(poses)) {
    expect(valid({ ...initial(), pose })).toBe(true);
    apply(pose);
    expect(point('handL').distanceTo(point('forearmL'))).toBeCloseTo(0.2266, 3);
  }
  apply({ ...relaxed, handL: [2, 2, 2] });
  expect(point('handL').distanceTo(point('upperArmL'))).toBeLessThan(0.431);
  apply(relaxed);
  expect(point('handL').distanceTo(new Vector3(...relaxed.handL))).toBeLessThan(
    0.001,
  );
  apply(poses.Reaching);
  expect(point('handL').y).toBeGreaterThan(point('forearmL').y);
});

test('legacy scenes load but malformed joint targets are rejected', () => {
  expect(valid(initial())).toBe(true);
  expect(valid({ ...initial(), pose: { handL: [NaN] } })).toBe(false);
  expect(valid({ ...initial(), pose: { ...relaxed, curlR: 1.1 } })).toBe(false);
});

// Exercise the shipped bone hierarchy without needing an image decoder.
function rig() {
  const bytes = readFileSync('public/models/rei.glb');
  const data = JSON.parse(
    bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
  );
  const root = new Group();
  const bones: Bone[] = data.nodes.map(() => new Bone());
  bones.forEach((bone, i) => {
    const n = data.nodes[i];
    bone.name = n.name.replaceAll('.', '');
    if (n.translation) bone.position.fromArray(n.translation);
    if (n.rotation) bone.quaternion.fromArray(n.rotation);
    for (const child of n.children ?? []) bone.add(bones[child]);
  });
  root.add(bones[data.scenes[0].nodes[0]]);
  return root;
}
