import { MathUtils, Vector3 } from 'three';
import { type Pose, validPose } from './pose';

export const ratios = ['1:1', '4:5', '3:2', '16:9', '9:16'];
export const focalLengths = [35, 50, 85, 135];
export function dimensions(ratio: string) {
  const [x, y] = ratio.split(':').map(Number);
  return [x, y].map((n) => Math.round((1080 * n) / Math.min(x, y)));
}
export const gels = [
  ['Cyberpunk', '#ff20b7', '#00e5ff'],
  ['Neon Tokyo', '#ff1744', '#245bff'],
  ['Golden Hour', '#ffaa54', '#fff1cf'],
  ['Moonlight', '#4169e1', '#d6e6ff'],
  ['Villain', '#dc143c', '#8b33ff'],
  ['Ethereal', '#ffb3d9', '#99e9ff'],
  ['Ice', '#84f4ff', '#153dad'],
];
export function light(
  name: string,
  azimuth: number,
  elevation: number,
  intensity: number,
  color = '#ffffff',
  softness = 50,
) {
  return {
    name,
    azimuth,
    elevation,
    intensity,
    color,
    softness,
    distance: 2,
    enabled: true,
  };
}
export type Light = ReturnType<typeof light>;
export type Preset = { name: string; lights: Light[]; background?: string };
export const gelPreset = ([name, a, b]: string[]): Preset => ({
  name,
  lights: [
    light('Key light', -55, 20, 105, a),
    light('Fill light', 65, 5, 95, b),
    light('Rim light', 145, 25, 125, b),
  ],
});
const key = (a: number, e: number) =>
  light('Key light', a, e, 85, '#fff2df', 65);
const fill = (i: number) => light('Fill light', 40, 5, i, '#e4edff', 80);
const rim = () => light('Rim light', 140, 25, 100);
export const presets: Preset[] = [
  {
    name: 'Rembrandt',
    lights: [key(-45, 35), fill(6), { ...rim(), enabled: false }],
  },
  { name: 'Three-point', lights: [key(-45, 30), fill(32), rim()] },
  { name: 'Loop', lights: [key(-30, 25), fill(12)] },
  { name: 'Butterfly', lights: [key(0, 40), light('Fill light', 0, -35, 13)] },
  { name: 'Split', lights: [key(-90, 10)] },
  { name: 'Rim', lights: [rim(), light('Edge light', -140, 15, 80)] },
  {
    name: 'Silhouette',
    lights: [light('Backlight', 180, 10, 35)],
    background: '#dedbd5',
  },
  { ...gelPreset(gels[0]), name: 'Color gels' },
];
export const rei = 'Rei Ayanami';
export const longinus = 'Rei Ayanami — Longinus';
export const builtIns = ['Neutral', rei, longinus];
export const isRei = (name: string) => name === rei || name === longinus;
export const framing = {
  'Full body': { center: -0.08, height: 1.32 },
  'Three-quarter': { center: 0.045, height: 0.86 },
  'Half body': { center: 0.163, height: 0.6 },
  Headshot: { center: 0.278, height: 0.338 },
};
// With body height normalized to 1, the lance extends from -0.58 to 0.86.
// Allow for its forward tilt at 35 mm and center close crops on the face.
export const longinusFraming = {
  ...framing,
  'Full body': { center: 0.14, height: 1.82 },
  Headshot: { center: 0.335, height: 0.338 },
};
export type Environment = 'dark' | 'limbo';
export interface SceneConfig {
  pose?: Pose;
  longinusPose?: Pose;
  environment: Environment;
  subject: string;
  rotation: number;
  camera: {
    focal: number;
    ratio: string;
    zoom: number;
    framing?: keyof typeof framing;
  };
  lights: Light[];
  background: string;
  preset: string;
}
export function applyPreset(s: SceneConfig, p: Preset): SceneConfig {
  return {
    ...s,
    lights: p.lights.map((l) => ({ ...l })),
    preset: p.name,
    background: p.background ?? '#363638',
  };
}
export function initial(): SceneConfig {
  return applyPreset(
    {
      subject: 'Neutral',
      environment: 'dark',
      rotation: 0,
      camera: { focal: 85, ratio: '4:5', zoom: 1 },
      lights: [],
      background: '',
      preset: '',
    },
    presets[0],
  );
}
export const clamp = MathUtils.clamp;
export function position(l: Light) {
  return new Vector3().setFromSphericalCoords(
    l.distance,
    MathUtils.degToRad(90 - l.elevation),
    MathUtils.degToRad(l.azimuth),
  );
}
export function polar(v: Vector3) {
  return {
    distance: clamp(v.length(), 0.5, 6),
    azimuth: MathUtils.radToDeg(Math.atan2(v.x, v.z)),
    elevation: clamp(
      MathUtils.radToDeg(Math.asin(clamp(v.y / (v.length() || 1), -1, 1))),
      -80,
      90,
    ),
  };
}
const hex = (x: string) => /^#[\da-f]{6}$/i.test(x);
const range = (n: number, min: number, max: number) =>
  Number.isFinite(n) && n >= min && n <= max;
export function valid(
  s: Omit<SceneConfig, 'environment' | 'pose'> & {
    environment?: unknown;
    pose?: unknown;
  },
) {
  return (
    !!s &&
    (s.pose === undefined || (validPose(s.pose) && !s.pose.spear)) &&
    (s.longinusPose === undefined ||
      (validPose(s.longinusPose) && !!s.longinusPose.spear)) &&
    (s.environment === undefined ||
      s.environment === 'dark' ||
      s.environment === 'limbo') &&
    typeof s.subject === 'string' &&
    typeof s.preset === 'string' &&
    Number.isFinite(s.rotation) &&
    hex(s.background) &&
    ratios.includes(s.camera?.ratio) &&
    (s.camera.framing === undefined ||
      Object.keys(framing).includes(s.camera.framing)) &&
    focalLengths.includes(s.camera.focal) &&
    range(s.camera.zoom, 0.45, 2.5) &&
    Array.isArray(s.lights) &&
    s.lights.length >= 1 &&
    s.lights.length <= 6 &&
    s.lights.every(
      (l) =>
        l &&
        typeof l.name === 'string' &&
        typeof l.enabled === 'boolean' &&
        hex(l.color) &&
        range(l.azimuth, -180, 180) &&
        range(l.elevation, -80, 90) &&
        range(l.distance, 0.5, 6) &&
        range(l.softness, 0, 100) &&
        range(l.intensity, 0, 200),
    )
  );
}
export function history(start: SceneConfig) {
  const past: SceneConfig[] = [],
    future: SceneConfig[] = [];
  let gesture = '',
    now = start;
  return {
    get now() {
      return now;
    },
    get canUndo() {
      return !!past.length;
    },
    get canRedo() {
      return !!future.length;
    },
    end() {
      gesture = '';
    },
    edit(next: SceneConfig, group = '') {
      if (!group || gesture !== group) past.push(now);
      if (past.length > 50) past.shift();
      gesture = group;
      future.length = 0;
      now = next;
      return now;
    },
    undo() {
      gesture = '';
      if (past.length) {
        future.push(now);
        now = past.pop() as SceneConfig;
      }
      return now;
    },
    redo() {
      gesture = '';
      if (future.length) {
        past.push(now);
        now = future.pop() as SceneConfig;
      }
      return now;
    },
  };
}
