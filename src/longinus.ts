import { type Pose, relaxed } from './pose';
import type { Spear } from './spear';

function preset(
  position: Spear['position'],
  settings: Partial<Spear>,
  body: Partial<Pose>,
): Pose & { spear: Spear } {
  const spear: Spear = {
    position,
    primary: 'R',
    ground: true,
    two: true,
    spacing: 0.15,
    tilt: 0,
    depth: 0,
    ...settings,
  };
  return {
    ...relaxed,
    hips: [-0.014, 0.84, 0],
    angles: {},
    head: [0, 0, 0],
    chest: [0, 0, 0],
    forearmL: [0.32, 0.91, -0.1],
    forearmR: [-0.32, 0.91, -0.1],
    curlL: 0,
    curlR: spear.two || spear.primary === 'R' ? 0.87 : 0.1,
    ...body,
    spear,
  };
}

export const longinusPoses = {
  Sentinel: preset(
    [-0.36, 1.031, 0.23],
    { two: false },
    { handL: [0.19, 0.84, 0.04], head: [0, -4, 0] },
  ),
  Reverence: preset(
    [-0.19, 1.031, 0.21],
    { spacing: 0.105 },
    {
      hips: [0, 0.849, 0],
      footL: [0.05, 0.137, 0.01],
      footR: [-0.055, 0.137, -0.01],
      chest: [12, -20, 0],
      head: [26, -8, 0],
      angles: { hips: [0, -25, 0], footL: [0, -25, 0], footR: [0, -25, 0] },
    },
  ),
  Guardian: preset(
    [-0.22, 1.2, 0.26],
    { tilt: 38, spacing: 0.4, ground: false },
    {
      chest: [0, -8, 0],
      head: [-3, -6, 0],
    },
  ),
  Kneeling: preset(
    [-0.414, 1.031, 0.12],
    { two: false },
    {
      hips: [0, 0.39, 0],
      footL: [0.35, 0.145, -0.13],
      shinL: [-0.15, 0.03, 0.29],
      footR: [-0.38, 0.137, 0.11],
      shinR: [-0.49, 0.56, 0.16],
      handL: [-0.24, 0.55, 0.21],
      forearmL: [0.18, 0.54, 0.3],
      forearmR: [-0.24, 0.6, -0.22],
      chest: [18, -5, 0],
      head: [24, -10, 0],
      angles: { hips: [0, -50, 0], footL: [72, -50, 0], footR: [0, -50, 0] },
    },
  ),
  Contemplation: preset(
    [-0.165, 1.18, 0.26],
    { ground: false, spacing: 0.2, tilt: 5 },
    {
      chest: [3, -9, 0],
      head: [12, -12, 3],
      footL: [0.1, 0.137, 0.05],
    },
  ),
  'Battle Ready': preset(
    [0.24, 1.21, 0.3],
    { primary: 'L', ground: false, tilt: -46, spacing: 0.46 },
    {
      hips: [0, 0.83, 0],
      footL: [0.28, 0.137, 0.015],
      footR: [-0.28, 0.137, -0.015],
      angles: { footL: [0, 13, 0], footR: [0, -13, 0] },
    },
  ),
};
