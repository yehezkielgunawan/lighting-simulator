import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

export type Spear = {
  position: [number, number, number];
  tilt: number;
  depth: number;
  primary: 'L' | 'R';
  two: boolean;
  spacing: number;
  ground: boolean;
  gripHeight?: number;
};

export function validSpear(s: Spear) {
  return (
    !!s &&
    Array.isArray(s.position) &&
    s.position.length === 3 &&
    s.position.every((n) => Number.isFinite(n) && Math.abs(n) <= 3) &&
    Number.isFinite(s.tilt) &&
    Math.abs(s.tilt) <= 85 &&
    Number.isFinite(s.depth) &&
    Math.abs(s.depth) <= 70 &&
    (s.primary === 'L' || s.primary === 'R') &&
    typeof s.two === 'boolean' &&
    typeof s.ground === 'boolean' &&
    (s.gripHeight === undefined ||
      (Number.isFinite(s.gripHeight) &&
        s.gripHeight >= 0.65 &&
        s.gripHeight <= 1.34)) &&
    Number.isFinite(s.spacing) &&
    s.spacing >= 0.1 &&
    s.spacing <= 0.55
  );
}

// In the supplied bind pose grip.L is 1.031 m up the haft, tilted 9°.
export function shaft(s: Spear) {
  const orientation = new Quaternion().setFromEuler(
    new Euler(MathUtils.degToRad(s.depth), 0, MathUtils.degToRad(s.tilt)),
  );
  const axis = new Vector3(0, 1, 0).applyQuaternion(orientation);
  const top = new Vector3(...s.position);
  const gripHeight = s.gripHeight ?? 1.031;
  if (s.ground) top.y = axis.y * gripHeight;
  const tip = top.clone().addScaledVector(axis, -gripHeight);
  return {
    gripHeight,
    mount: tip.clone().addScaledVector(axis, 1.031),
    top,
    axis,
    lower: top.clone().addScaledVector(axis, -s.spacing),
    tip,
    rotation: orientation.multiply(
      new Quaternion().setFromAxisAngle(
        new Vector3(0, 0, 1),
        MathUtils.degToRad(9),
      ),
    ),
  };
}
