import { Euler, MathUtils, type Object3D, Quaternion, Vector3 } from 'three';
import { type Spear, shaft, validSpear } from './spear';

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
  spear?: Spear;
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
  hips: [-0.014, 0.846, 0],
  footR: [-0.103, 0.137, -0.012],
  footL: [0.253, 0.137, 0.025],
  shinL: [0.21, 0.51, 0.32],
  shinR: [-0.145, 0.54, 0.31],
  handR: [-0.222, 0.827, 0.025],
  handL: [0.192, 0.821, 0.03],
  forearmL: [0.152, 1, -0.26],
  forearmR: [-0.175, 1, -0.26],
  head: [-5, -8, 1],
  chest: [0, 1, 4],
  angles: {
    hips: [0, -4, -4],
    clavicleL: [0, 0, -3],
    clavicleR: [0, 0, 3],
    footL: [0, 10, 0],
    footR: [0, -12, 0],
    handL: [0, 0, -2],
    handR: [0, 0, 2],
  },
};
const extendedArm: Pose = {
  ...standing,
  handR: [-0.455, 1.055, 0.105],
  forearmR: [-0.31, 0.93, -0.12],
  handL: [0.23, 0.86, 0.035],
  head: [3, -18, 2],
};
export const poses: Record<string, Pose> = {
  Relaxed: relaxed,
  Walking: {
    ...standing,
    hips: [0, 0.853, 0],
    footR: [-0.018, 0.137, 0.145],
    footL: [0.027, 0.16, -0.17],
    handR: [-0.216, 0.847, -0.06],
    handL: [0.214, 0.855, 0.099],
    forearmL: [0.17, 1, -0.26],
    forearmR: [-0.17, 1, -0.26],
    chest: [2, -13, 2],
    head: [0, 14, -2],
    angles: {
      hips: [0, 7, -2],
      footL: [12, 0, 0],
      handL: [-5, 0, 5],
      handR: [4, 0, -3],
    },
  },
  'Looking Back': {
    ...standing,
    hips: [-0.009, 0.857, 0],
    chest: [0, 29, 0],
    head: [3, 58, 1],
    footL: [-0.13, 0.137, 0.05],
    footR: [0.16, 0.137, -0.005],
    shinL: [-0.34, 0.54, -0.07],
    shinR: [-0.19, 0.54, -0.24],
    handL: [-0.158, 0.856, 0.159],
    handR: [0.065, 0.854, -0.195],
    forearmL: [0.09, 1.04, 0.17],
    forearmR: [0.19, 1.04, -0.12],
    angles: {
      hips: [0, -128, 0],
      neck: [1, 20, 0],
      footL: [0, -98, 0],
      footR: [0, -129, 0],
      handL: [0, -89, -6],
      handR: [0, -99, 0],
    },
  },
  'Hands Clasped': {
    ...standing,
    head: [5, -8, 5],
    handL: [0.083, 0.937, 0.155],
    handR: [-0.083, 0.939, 0.174],
    forearmL: [0.228, 1, -0.11],
    forearmR: [-0.228, 1, -0.11],
    angles: {
      clavicleL: [0, -8, -3],
      clavicleR: [0, 8, 3],
      handL: [0, -18, -35],
      handR: [0, 18, 35],
    },
    curlL: 0.42,
    curlR: 0.42,
  },
  Contemplation: {
    ...standing,
    hips: [0.025, 0.859, 0],
    head: [7, 11, 7],
    chest: [-3, -10, 4],
    handR: [-0.145, 1.233, 0.143],
    forearmR: [-0.23, 0.95, 0.18],
    handL: [0.216, 0.853, 0.043],
    footL: [0.048, 0.137, 0.09],
    footR: [-0.07, 0.137, -0.08],
    angles: {
      hips: [0, -7, 0],
      clavicleR: [0, 13, -6],
      handL: [0, 0, 3],
      handR: [0, 10, 110],
    },
  },
  'Three-Quarter': {
    ...standing,
    hips: [0.029, 0.863, 0],
    head: [1, 28, 0],
    chest: [1, 9, 3],
    footL: [0.092, 0.137, 0.071],
    footR: [-0.055, 0.137, -0.08],
    shinL: [-0.16, 0.54, 0.31],
    shinR: [-0.28, 0.52, 0.21],
    handL: [0.056, 0.924, 0.198],
    handR: [-0.17, 0.85, -0.025],
    forearmL: [0.29, 1.04, -0.09],
    forearmR: [-0.11, 1, -0.25],
    angles: {
      hips: [0, -45, -2],
      neck: [0, 4, 0],
      footL: [0, -37, 0],
      footR: [0, -46, 0],
      handL: [0, -35, -21],
      handR: [0, -28, -5],
    },
  },
  'Extended Arm': extendedArm,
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
  'Holding Arm': {
    ...standing,
    handR: [0.136, 1.04, 0.106],
    forearmR: [-0.17, 0.88, 0.18],
    handL: [0.16, 0.84, 0.072],
    curlR: 0.46,
    head: [7, -13, 4],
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
    (p.spear === undefined || validSpear(p.spear)) &&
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
  // All spear vertices are weighted to grip.L. Keep its bind orientation
  // and palm offsets so either wrist can drive the same rigid prop.
  const grips = {
    L: bone('gripL').position.clone(),
    R: bone('gripR').position.clone(),
  };
  const mount = bone('gripL');
  const mountBind = root
    .getWorldQuaternion(new Quaternion())
    .invert()
    .multiply(mount.getWorldQuaternion(new Quaternion()));
  return (p: Pose) => {
    const s = p.spear;
    const prop = s && shaft(s);
    let reachable = true;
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
        const held = arm && s && prop && (s.two || s.primary === side);
        const wrist =
          held && prop && s
            ? prop.rotation
                .clone()
                .multiply(
                  side === 'L'
                    ? new Quaternion()
                    : rotation([0, 0, -9]).multiply(rotation([-90, 0, 0])),
                )
                .multiply(bind.get(end) as Quaternion)
            : undefined;
        const target =
          wrist && prop && s
            ? (side === s.primary ? prop.top : prop.lower)
                .clone()
                .sub(grips[side].clone().applyQuaternion(wrist))
                .toArray()
            : p[end];
        solve(upper, bone(mid), bone(end), local(target), local(p[mid]));
        if (
          wrist &&
          root
            .worldToLocal(bone(end).getWorldPosition(new Vector3()))
            .distanceTo(new Vector3(...target)) > 0.001
        )
          reachable = false;
        const angles = p.angles?.[end];
        const reference = bind.get(end);
        if (reference && (!arm || angles || wrist)) {
          const q = bone(mid).getWorldQuaternion(new Quaternion()).invert();
          q.multiply(root.getWorldQuaternion(new Quaternion()));
          if (wrist) q.multiply(wrist);
          else {
            if (angles) q.multiply(rotation(angles));
            q.multiply(reference);
          }
          bone(end).quaternion.copy(q);
        }
      }
      const hand = bone(`hand${side}`);
      const axis = new Vector3(0, 0, side === 'L' ? -1 : 1).applyQuaternion(
        hand.quaternion.clone().invert(),
      );
      for (const digit of ['index', 'middle', 'ring', 'little', 'thumb']) {
        for (let i = 1; i <= (digit === 'thumb' ? 2 : 3); i++) {
          const b = bone(`${digit}${i}${side}`);
          // The Longinus left hand is already closed in the bind pose.
          // Open the fingers on release, preserving the thumb's opposition.
          if (s && side === 'L' && !s.two && s.primary === 'R') {
            const release = digit === 'thumb' ? 0.22 : 0.82;
            b.quaternion.slerp(new Quaternion(), release * (1 - p.curlL));
            continue;
          }
          const parent = b.parent;
          if (!parent) continue;
          const curlAxis =
            prop && s && side === 'R' && (s.primary === 'R' || s.two)
              ? prop.axis
                  .clone()
                  .applyQuaternion(root.getWorldQuaternion(new Quaternion()))
              : axis
                  .clone()
                  .applyQuaternion(hand.getWorldQuaternion(new Quaternion()));
          const local = curlAxis.applyQuaternion(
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
    if (prop) {
      if (mount.parent !== root) root.add(mount);
      mount.position.copy(prop.mount);
      mount.quaternion.copy(prop.rotation).multiply(mountBind);
    }
    return reachable;
  };
}
