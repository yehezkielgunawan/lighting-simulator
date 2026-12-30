import { Euler, MathUtils, type Object3D, Quaternion, Vector3 } from 'three';

type XYZ = [number, number, number];
export const handles = [
  'handL',
  'handR',
  'footL',
  'footR',
  'forearmL',
  'forearmR',
  'shinL',
  'shinR',
  'hips',
  'head',
  'chest',
] as const;
export type Handle = (typeof handles)[number];
const articulated = [
  'hips',
  'neck',
  'clavicleL',
  'clavicleR',
  'handL',
  'handR',
  'footL',
  'footR',
] as const;
type Angles = Partial<
  Record<(typeof articulated)[number], readonly [number, number, number]>
>;
export type Pose = Record<Handle, XYZ> & {
  curlL: number;
  curlR: number;
  angles?: Angles;
};

// Model-space targets in metres. Elbows and knees are pole points;
// head and chest are XYZ angles in degrees.
const standing: Pose = {
  hips: [0, 0.87, 0],
  head: [0, 0, 0],
  chest: [0, 0, 0],
  handL: [0.17, 0.84, 0.025],
  handR: [-0.17, 0.84, 0.025],
  forearmL: [0.25, 1, -0.2],
  forearmR: [-0.25, 1, -0.2],
  footL: [0.036, 0.137, -0.016],
  footR: [-0.036, 0.137, -0.016],
  shinL: [0.06, 0.55, 0.32],
  shinR: [-0.06, 0.55, 0.32],
  curlL: 0.1,
  curlR: 0.1,
};
export const relaxed: Pose = {
  ...standing,
  handR: [-0.455, 1.055, 0.105],
  forearmR: [-0.31, 0.93, -0.12],
  handL: [0.23, 0.86, 0.035],
  head: [3, -18, 2],
};
export const poses: Record<string, Pose> = {
  Relaxed: relaxed,
  Reaching: {
    ...standing,
    handL: [0.32, 1.29, 0.12],
    forearmL: [0.32, 1.02, -0.04],
    head: [-3, 21, -3],
    footL: [0.095, 0.195, 0.16],
    curlL: 0.38,
  },
  'Quiet Standing': { ...standing, head: [10, 0, 0] },
  'Hands Behind Back': {
    ...standing,
    handL: [0.037, 0.94, -0.16],
    handR: [-0.037, 0.91, -0.16],
    head: [4, 12, -7],
  },
  'Looking Back': {
    ...standing,
    chest: [0, -36, 3],
    head: [0, -57, 0],
    handL: [0.14, 0.86, 0.105],
    handR: [-0.17, 0.84, -0.075],
  },
  Contemplation: {
    ...standing,
    head: [17, 10, 4],
    handL: [0.035, 1.17, 0.155],
    curlL: 0.3,
  },
  'Holding Arm': {
    ...standing,
    handR: [0.136, 1.04, 0.106],
    forearmR: [-0.17, 0.88, 0.18],
    handL: [0.16, 0.84, 0.072],
    curlR: 0.46,
    head: [7, -13, 4],
  },
  Walking: {
    ...standing,
    hips: [0, 0.835, 0],
    footL: [0.045, 0.137, 0.19],
    footR: [-0.045, 0.155, -0.21],
    handR: [-0.16, 0.9, 0.195],
    handL: [0.16, 0.89, -0.17],
    chest: [0, 11, 0],
  },
  Weightless: {
    ...standing,
    handL: [0.43, 1.13, 0.14],
    handR: [-0.42, 1.3, 0.16],
    footR: [-0.12, 0.25, -0.24],
    footL: [0.12, 0.19, 0.1],
    head: [-18, 14, 0],
    chest: [-8, 0, 7],
  },
  Pilot: {
    ...standing,
    handL: [0.18, 1.045, 0.32],
    handR: [-0.18, 1.045, 0.32],
    footL: [0.13, 0.51, 0.51],
    footR: [-0.13, 0.51, 0.51],
    shinL: [0.16, 0.95, 0.4],
    shinR: [-0.16, 0.95, 0.4],
    curlL: 0.85,
    curlR: 0.85,
    chest: [-9, 0, 0],
  },
};
export function validPose(value: unknown): value is Pose {
  const p = value as Pose;
  return (
    !!p &&
    (p.angles === undefined ||
      (p.angles !== null &&
        typeof p.angles === 'object' &&
        !Array.isArray(p.angles) &&
        Object.entries(p.angles).every(
          ([key, v]) =>
            articulated.some((k) => k === key) &&
            Array.isArray(v) &&
            v.length === 3 &&
            v.every((n) => Number.isFinite(n) && Math.abs(n) <= 180),
        ))) &&
    handles.every(
      (k) =>
        Array.isArray(p[k]) &&
        p[k].length === 3 &&
        p[k].every(
          (n) =>
            Number.isFinite(n) &&
            Math.abs(n) <= (k === 'head' || k === 'chest' ? 180 : 3),
        ),
    ) &&
    [p.curlL, p.curlR].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
  );
}

// Solve the triangle in the upper bone's parent space. The pole selects
// the bend plane, including when a target is outside the reachable shell.
function solve(
  upper: Object3D,
  mid: Object3D,
  end: Object3D,
  target: Vector3,
  pole: Vector3,
) {
  const a = mid.position.length(),
    b = end.position.length();
  const axis = target.sub(upper.position);
  const d = MathUtils.clamp(
    axis.length(),
    Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(2.65)),
    a + b - 0.00001,
  );
  if (axis.lengthSq() < 1e-10) axis.set(0, -1, 0);
  axis.normalize();
  const bend = pole.sub(upper.position);
  bend.addScaledVector(axis, -bend.dot(axis));
  if (bend.lengthSq() < 1e-10)
    bend.crossVectors(
      axis,
      Math.abs(axis.x) < 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0),
    );
  const along = (a * a - b * b + d * d) / (2 * d);
  const joint = bend
    .setLength(Math.sqrt(Math.max(0, a * a - along * along)))
    .addScaledVector(axis, along);
  function aim(bone: Object3D, child: Object3D, direction: Vector3) {
    const rest = child.position
      .clone()
      .normalize()
      .applyQuaternion(bone.quaternion);
    bone.quaternion.premultiply(
      new Quaternion().setFromUnitVectors(rest, direction.normalize()),
    );
  }
  const lower = axis.multiplyScalar(d).sub(joint);
  aim(upper, mid, joint);
  aim(mid, end, lower.applyQuaternion(upper.quaternion.clone().invert()));
}

export function createRig(model: Object3D) {
  const root = model.getObjectByName('root');
  if (!root) throw Error('Missing Rei skeleton');
  const bones = new Map<string, Object3D>();
  root.traverse((b) => bones.set(b.name.replace('.', ''), b));
  function bone(name: string) {
    const b = bones.get(name);
    if (!b) throw Error(`Missing joint ${name}`);
    return b;
  }
  const rest = Array.from(bones.values(), (b) => ({
    b,
    q: b.quaternion.clone(),
  }));
  // End orientations are relative to the bind pose in model space, so
  // elbow bends and the user's view rotation cannot twist a planted hand.
  const bind = new Map(
    ['footL', 'footR', 'handL', 'handR'].map((name) => [
      name,
      bone(name)
        .getWorldQuaternion(new Quaternion())
        .premultiply(root.getWorldQuaternion(new Quaternion()).invert()),
    ]),
  );
  function rotation([x, y, z]: readonly number[]) {
    return new Quaternion().setFromEuler(
      new Euler(
        MathUtils.degToRad(x),
        MathUtils.degToRad(y),
        MathUtils.degToRad(z),
        'YXZ',
      ),
    );
  }
  return (p: Pose) => {
    for (const { b, q } of rest) b.quaternion.copy(q);
    bone('hips').position.fromArray(p.hips);
    for (const name of ['hips', 'neck', 'clavicleL', 'clavicleR'] as const) {
      const angles = p.angles?.[name];
      if (angles) bone(name).quaternion.premultiply(rotation(angles));
    }
    for (const key of ['head', 'chest'] as const) {
      const [x, y, z] = p[key].map(MathUtils.degToRad);
      bone(key).rotation.set(x, y, z, 'YXZ');
    }
    for (const side of ['L', 'R'] as const) {
      for (const arm of [true, false]) {
        const upper = bone((arm ? 'upperArm' : 'thigh') + side);
        const mid = arm
          ? (`forearm${side}` as const)
          : (`shin${side}` as const);
        const end = arm ? (`hand${side}` as const) : (`foot${side}` as const);
        const parent = upper.parent;
        if (!parent) continue;
        const local = (v: XYZ) =>
          parent.worldToLocal(root.localToWorld(new Vector3(...v)));
        solve(upper, bone(mid), bone(end), local(p[end]), local(p[mid]));
        const angles = p.angles?.[end];
        const reference = bind.get(end);
        if (reference && (!arm || angles)) {
          const q = bone(mid).getWorldQuaternion(new Quaternion()).invert();
          q.multiply(root.getWorldQuaternion(new Quaternion()));
          if (angles) q.multiply(rotation(angles));
          bone(end).quaternion.copy(q.multiply(reference));
        }
      }
      const hand = bone(`hand${side}`);
      const axis = new Vector3(0, 0, side === 'L' ? -1 : 1).applyQuaternion(
        hand.quaternion.clone().invert(),
      );
      for (const digit of ['index', 'middle', 'ring', 'little', 'thumb']) {
        for (let i = 1; i <= (digit === 'thumb' ? 2 : 3); i++) {
          const b = bone(`${digit}${i}${side}`);
          const parent = b.parent;
          if (!parent) continue;
          const local = axis
            .clone()
            .applyQuaternion(hand.getWorldQuaternion(new Quaternion()))
            .applyQuaternion(
              parent.getWorldQuaternion(new Quaternion()).invert(),
            );
          b.quaternion.premultiply(
            new Quaternion().setFromAxisAngle(
              local,
              p[`curl${side}`] * (digit === 'thumb' ? 0.4 : 1),
            ),
          );
        }
      }
    }
  };
}
