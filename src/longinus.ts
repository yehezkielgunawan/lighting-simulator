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
    [-0.345, 1.09, 0.25],
    { two: false, tilt: 3, gripHeight: 1.09 },
    {
      hips: [0, 0.85, 0],
      footL: [0.021, 0.137, 0.145],
      footR: [-0.042, 0.16, -0.14],
      shinL: [0.055, 0.52, 0.38],
      shinR: [-0.055, 0.54, 0.28],
      handL: [0.2, 0.845, -0.025],
      forearmL: [0.19, 1, -0.24],
      forearmR: [-0.17, 0.78, 0.02],
      chest: [0, 5, -1],
      head: [-3, 16, 1],
      angles: { hips: [0, -5, 0], footR: [11, -5, 0] },
    },
  ),
  Reverence: preset(
    [-0.173, 1.225, 0.245],
    { spacing: 0.193, gripHeight: 1.225 },
    {
      hips: [0, 0.849, 0],
      footL: [0.05, 0.137, 0.01],
      footR: [-0.055, 0.137, -0.01],
      forearmR: [-0.22, 0.8, 0.06],
      forearmL: [0.25, 0.84, 0.12],
      chest: [7, -8, 0],
      head: [29, -5, 5],
      angles: { hips: [0, -6, 0], neck: [5, 0, 0] },
    },
  ),
  Guardian: preset(
    [0.205, 1.22, 0.27],
    { primary: 'L', tilt: -45, spacing: 0.54, ground: false, gripHeight: 1.32 },
    {
      hips: [-0.03, 0.831, 0],
      footL: [0.231, 0.137, -0.06],
      footR: [-0.22, 0.137, 0.065],
      chest: [-4, 13, 3],
      head: [4, -17, -5],
      forearmL: [0.3, 0.87, 0.05],
      forearmR: [-0.37, 1, -0.05],
      angles: { hips: [0, 7, -3], footR: [0, -13, 0], footL: [0, 20, 0] },
    },
  ),
  Kneeling: preset(
    [-0.422, 0.91, 0.065],
    { two: false, gripHeight: 0.91 },
    {
      hips: [0, 0.376, 0],
      footL: [0.314, 0.139, -0.14],
      shinL: [-0.15, 0.03, 0.29],
      footR: [-0.29, 0.137, 0.08],
      shinR: [-0.49, 0.56, 0.16],
      handL: [-0.247, 0.533, 0.17],
      forearmL: [0.18, 0.54, 0.3],
      forearmR: [-0.35, 0.5, -0.04],
      chest: [23, -5, 0],
      head: [17, -5, 0],
      angles: { hips: [0, -50, 0], footL: [72, -50, 0], footR: [0, -50, 0] },
    },
  ),
  Contemplation: preset(
    [-0.16, 1.255, 0.245],
    { gripHeight: 1.255, spacing: 0.22, tilt: 3 },
    {
      chest: [2, -13, 0],
      head: [12, -9, 2],
      forearmR: [-0.19, 0.78, 0.085],
      forearmL: [0.26, 0.8, 0.1],
      footL: [0.1, 0.137, 0.05],
    },
  ),
  'Battle Ready': preset(
    [-0.363, 1.08, 0.24],
    { two: false, gripHeight: 1.08, tilt: 5 },
    {
      hips: [-0.015, 0.835, 0],
      footL: [0.251, 0.137, -0.088],
      footR: [-0.091, 0.137, 0.075],
      chest: [0, -11, 4],
      head: [0, 12, -2],
      handL: [0.208, 0.838, 0.045],
      forearmL: [0.18, 1, -0.24],
      forearmR: [-0.18, 0.82, 0.015],
      angles: { hips: [0, -9, -4], footL: [0, 6, 0], footR: [0, -18, 0] },
    },
  ),
};
