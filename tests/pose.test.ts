import { readFileSync } from 'node:fs';
import { expect, test } from '@rstest/core';
import { Bone, Group, Vector3 } from 'three';
import { createRig, poses, relaxed } from '../src/pose';
import { initial, valid } from '../src/scene';

test('articulation changes orientation without moving targets or leaking into legacy poses', () => {
  const root = rig();
  const apply = createRig(root);
  const legacy = poses.Reaching;
  const point = (name: string) =>
    root.getObjectByName(name)?.getWorldPosition(new Vector3()) as Vector3;
  apply(legacy);
  const joints = ['toeL', 'index1R', 'upperArmL', 'thighL', 'head'];
  const rest = joints.map(point);
  const wrist = point('handR');
  const angles = {
    footL: [0, 12, 0],
    handR: [12, 0, 0],
    clavicleL: [0, 0, 5],
    hips: [0, 9, 0],
    neck: [6, 0, 0],
  } as const;
  apply({ ...legacy, angles });
  for (const [i, name] of joints.entries())
    expect(point(name).distanceTo(rest[i])).toBeGreaterThan(0.001);
  expect(point('handR').distanceTo(wrist)).toBeLessThan(0.001);
  apply(legacy);
  expect(joints.map(point)).toEqual(rest);
  expect(
    valid({ ...initial(), pose: { ...legacy, angles: { neck: [0, NaN, 0] } } }),
  ).toBe(false);
});

test('presets solve from rest, including after unreachable targets', () => {
  const root = rig();
  const apply = createRig(root);
  const point = (id: string) =>
    root.getObjectByName(id)?.getWorldPosition(new Vector3()) as Vector3;
  expect(Object.keys(poses)).toHaveLength(13);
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

test('Relaxed has a wide stance with lowered hands and retains the previous pose separately', () => {
  expect(relaxed.footL[0] - relaxed.footR[0]).toBeGreaterThan(0.32);
  expect(Math.max(relaxed.handL[1], relaxed.handR[1])).toBeLessThan(0.9);
  expect(poses['Extended Arm'].handR).toEqual([-0.455, 1.055, 0.105]);
});

test('the reference poses reach their planted ankles and wrist targets', () => {
  const model = rig(),
    apply = createRig(model);
  for (const name of [
    'Relaxed',
    'Walking',
    'Looking Back',
    'Hands Clasped',
    'Contemplation',
    'Three-Quarter',
  ]) {
    const pose = poses[name];
    apply(pose);
    for (const joint of ['footL', 'footR', 'handL', 'handR'] as const) {
      const p = model
        .getObjectByName(joint)
        ?.getWorldPosition(new Vector3()) as Vector3;
      expect(
        p.distanceTo(new Vector3(...pose[joint])),
        `${name}: ${joint}`,
      ).toBeLessThan(0.001);
    }
  }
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
