import { readFileSync } from 'node:fs';
import { expect, test } from '@rstest/core';
import { Bone, Group, Vector3 } from 'three';
import { longinusPoses } from '../src/longinus';
import { createRig, poses, relaxed } from '../src/pose';
import { initial, valid } from '../src/scene';
import { shaft } from '../src/spear';

test('reference stances distinguish the step, bowed holds, diagonal guard and planted flank', () => {
  const {
    Sentinel,
    Reverence,
    Guardian,
    Kneeling,
    Contemplation,
    'Battle Ready': flank,
  } = longinusPoses;
  expect(Sentinel.footL[2] - Sentinel.footR[2]).toBeGreaterThan(0.22);
  expect(Sentinel.head[1]).toBeGreaterThan(10);
  for (const p of [Reverence, Contemplation]) {
    expect(shaft(p.spear).top.y).toBeGreaterThan(1.18);
    expect(p.spear.spacing).toBeGreaterThan(0.17);
    expect(p.spear.ground).toBe(true);
  }
  expect(Reverence.head[0]).toBeGreaterThan(Contemplation.head[0]);
  expect(Guardian.spear.primary).toBe('L');
  expect(shaft(Guardian.spear).lower.x).toBeLessThan(-0.15);
  expect(shaft(Kneeling.spear).top.y).toBeLessThan(0.95);
  expect(flank.spear.two).toBe(false);
  expect(shaft(flank.spear).tip.y).toBeCloseTo(0);
  expect(flank.footL[0] - flank.footR[0]).toBeGreaterThan(0.3);
});

test('Longinus grips meet the shaft and planted tips stay on the floor', () => {
  const model = rig('rei-longinus');
  const apply = createRig(model);
  const point = (name: string) =>
    model.getObjectByName(name)?.getWorldPosition(new Vector3()) as Vector3;
  const palmOffset = model
    .getObjectByName('gripL')
    ?.position.clone() as Vector3;
  expect(Object.keys(longinusPoses)).toEqual([
    'Sentinel',
    'Reverence',
    'Guardian',
    'Kneeling',
    'Contemplation',
    'Battle Ready',
  ]);
  for (const [name, pose] of Object.entries(longinusPoses)) {
    expect(valid({ ...initial(), longinusPose: pose })).toBe(true);
    const s = pose.spear;
    const { top, lower, tip } = shaft(s);
    if (name === 'Reverence' || name === 'Contemplation')
      expect(top.x).toBeLessThan(-0.14);
    if (s.ground) expect(tip.y).toBeCloseTo(0, 5);
    expect(apply(pose), name).toBe(true);
    if (s.two || s.primary === 'L') {
      const palm = model
        .getObjectByName('handL')
        ?.localToWorld(palmOffset.clone()) as Vector3;
      expect(
        palm.distanceTo(s.primary === 'L' ? top : lower),
        name,
      ).toBeLessThan(0.001);
    } else {
      expect(point('index3L').distanceTo(point('handL')), name).toBeGreaterThan(
        0.11,
      );
    }
    expect(point('gripL').distanceTo(tip), name).toBeCloseTo(1.031, 4);
    if (s.primary === 'R' || s.two)
      expect(
        point('gripR').distanceTo(s.primary === 'R' ? top : lower),
        name,
      ).toBeLessThan(0.001);
    for (const foot of ['footR', 'footL'] as const)
      expect(
        point(foot).distanceTo(new Vector3(...pose[foot])),
        name,
      ).toBeLessThan(0.001);
  }
  const p = longinusPoses.Sentinel;
  expect(apply({ ...p, spear: { ...p.spear, position: [2, 1, 0] } })).toBe(
    false,
  );
  apply(p);
  const grip = point('gripL');
  apply({ ...p, handL: [0.32, 0.95, 0.15] });
  expect(point('gripL').distanceTo(grip)).toBeLessThan(0.0001);
  expect(
    valid({
      ...initial(),
      longinusPose: { ...p, spear: { ...p.spear, spacing: NaN } },
    }),
  ).toBe(false);
});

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
function rig(name = 'rei') {
  const bytes = readFileSync(`public/models/${name}.glb`);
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
