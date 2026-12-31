import { type Camera, MathUtils, type Object3D, Vector3 } from 'three';
import { type Handle, handles, type Pose } from './pose';
import { shaft } from './spear';

export type Control = Handle | 'spear' | 'rotateSpear';
export function controls(p: Pose | undefined): readonly Control[] {
  const s = p?.spear;
  if (!s) return handles;
  return [
    ...handles.filter(
      (k) => !k.startsWith('hand') || (!s.two && k !== `hand${s.primary}`),
    ),
    'spear',
    'rotateSpear',
  ];
}
function controlPoint(model: Object3D, key: Control, pose?: Pose) {
  if ((key === 'spear' || key === 'rotateSpear') && pose?.spear) {
    const { top, axis } = shaft(pose.spear);
    return model
      .getObjectByName('root')
      ?.localToWorld(top.addScaledVector(axis, key === 'spear' ? 0 : 0.38));
  }
  return model.getObjectByName(key)?.getWorldPosition(new Vector3());
}

export type Options = { mirror: boolean; lock: boolean; limits: boolean };
export function projectHandles(
  canvas: HTMLCanvasElement,
  model: Object3D,
  camera: Camera,
  pose?: Pose,
) {
  const parent = canvas.parentElement;
  if (!parent) return;
  for (const key of controls(pose)) {
    const el = parent.querySelector<HTMLElement>(`[data-joint="${key}"]`);
    const point = controlPoint(model, key, pose);
    if (!el || !point) continue;
    const v = point.project(camera);
    el.style.left = `${50 * (1 + v.x)}%`;
    el.style.top = `${50 * (1 - v.y)}%`;
    el.style.visibility =
      Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) > 1
        ? 'hidden'
        : 'visible';
  }
}

export function startDrag(
  model: Object3D,
  camera: Camera,
  canvas: HTMLCanvasElement,
  pose: Pose,
  key: Control,
  options: Options,
) {
  const root = model.getObjectByName('root');
  const point = controlPoint(model, key, pose);
  if (!root || !point) return;
  const origin = root.worldToLocal(point.clone());
  const ndc = point.project(camera);
  const { width, height } = canvas.getBoundingClientRect();
  return (dx: number, dy: number, depth: boolean): Pose => {
    const next = { ...pose };
    if (key === 'head' || key === 'chest') {
      const [pitch, yaw, roll] = pose[key];
      const limit = options.limits ? (key === 'head' ? 70 : 40) : 175;
      const angle = (a: number) => MathUtils.clamp(a, -limit, limit);
      next[key] = depth
        ? [pitch, yaw, angle(roll + dx * 0.5)]
        : [angle(pitch + dy * 0.5), angle(yaw + dx * 0.5), roll];
      return next;
    }
    const projected = ndc
      .clone()
      .add(new Vector3((dx * 2) / width, (-dy * 2) / height, 0));
    const delta = root.worldToLocal(projected.unproject(camera)).sub(origin);
    if (depth) delta.set(0, 0, (-dy * 1.6) / height);
    if (key === 'spear' || key === 'rotateSpear') {
      const s = pose.spear;
      if (!s) return pose;
      const { top, axis, tip, gripHeight } = shaft(s);
      if (key === 'spear') {
        if (s.ground) delta.y = 0;
        next.spear = { ...s, position: top.add(delta).toArray() };
      } else {
        const direction = axis
          .multiplyScalar(s.ground ? gripHeight + 0.38 : 0.38)
          .add(delta)
          .normalize();
        const tilt = MathUtils.clamp(
          MathUtils.radToDeg(-Math.asin(direction.x)),
          -85,
          85,
        );
        const pitch = MathUtils.clamp(
          MathUtils.radToDeg(Math.atan2(direction.z, direction.y)),
          -70,
          70,
        );
        const rotated = { ...s, tilt, depth: pitch };
        if (s.ground)
          rotated.position = tip
            .addScaledVector(shaft(rotated).axis, gripHeight)
            .toArray();
        next.spear = rotated;
      }
      return next;
    }
    const pole = key.startsWith('forearm') || key.startsWith('shin');
    const target = (pole ? new Vector3(...pose[key]) : origin.clone())
      .add(delta)
      .clampScalar(-2, 2);
    if (key === 'hips') {
      target.clamp(
        new Vector3(-0.35, 0.2, -0.35),
        new Vector3(0.35, 1.3, 0.35),
      );
      if (options.lock) {
        // Keep both ankles within the leg's reach when shifting weight.
        for (const side of ['L', 'R'] as const) {
          const thigh = model.getObjectByName(`thigh${side}`);
          if (!thigh) continue;
          const offset = root
            .worldToLocal(thigh.getWorldPosition(new Vector3()))
            .sub(origin);
          const center = new Vector3(...pose[`foot${side}`]).sub(offset);
          target.sub(center).clampLength(0, 0.7558).add(center);
        }
      }
      const shift = target.clone().sub(origin);
      for (const id of handles) {
        if (
          id === 'head' ||
          id === 'chest' ||
          id === 'hips' ||
          (options.lock && id.startsWith('foot'))
        )
          continue;
        next[id] = new Vector3(...pose[id])
          .add(shift)
          .clampScalar(-2, 2)
          .toArray();
      }
    } else {
      if (!pole) {
        const side = key.slice(-1);
        const arm = key.startsWith('hand');
        const base = model.getObjectByName((arm ? 'upperArm' : 'thigh') + side);
        if (base) {
          const pivot = root.worldToLocal(base.getWorldPosition(new Vector3()));
          target
            .sub(pivot)
            .clampLength(arm ? 0.105 : 0.19, arm ? 0.4306 : 0.7558)
            .add(pivot);
        }
      }
      if (options.mirror) {
        const other = (key.slice(0, -1) +
          (key.endsWith('L') ? 'R' : 'L')) as Handle;
        next[other] = [-target.x, target.y, target.z];
      }
    }
    next[key] = target.toArray();
    return next;
  };
}
