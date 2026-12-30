import { useRef } from 'preact/hooks';
import { type Handle, handles, type Pose } from './pose';
import type { Options } from './poseControls';

const names: Record<Handle, string> = {
  head: 'Head',
  hips: 'Hips',
  chest: 'Torso',
  handL: 'Left hand',
  handR: 'Right hand',
  forearmL: 'Left elbow',
  forearmR: 'Right elbow',
  shinL: 'Left knee',
  shinR: 'Right knee',
  footL: 'Left foot',
  footR: 'Right foot',
};
type Drag = (x: number, y: number, depth: boolean) => Pose;
type Editor = { change: (pose: Pose, group?: string) => void; end: () => void };
export function PoseHandles({
  start,
  change,
  end,
}: Editor & { start: (key: Handle) => Drag | undefined }) {
  const active = useRef<
    { move: Drag; x: number; y: number; id: number } | undefined
  >(undefined);
  return (
    <div class="pose-handles">
      {handles.map((key) => (
        <button
          key={key}
          type="button"
          data-joint={key}
          title={names[key]}
          aria-label={names[key]}
          onPointerDown={(e) => {
            if (active.current || e.button !== 0) return;
            const move = start(key);
            if (!move) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            active.current = {
              move,
              x: e.clientX,
              y: e.clientY,
              id: e.pointerId,
            };
          }}
          onPointerMove={(e) => {
            const drag = active.current;
            if (drag?.id === e.pointerId)
              change(
                drag.move(e.clientX - drag.x, e.clientY - drag.y, e.shiftKey),
                'pose',
              );
          }}
          onLostPointerCapture={(e) => {
            if (active.current?.id === e.pointerId) {
              active.current = undefined;
              end();
            }
          }}
          onKeyDown={(e) => {
            if (
              !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
                e.key,
              )
            )
              return;
            e.preventDefault();
            const move = start(key);
            if (move)
              change(
                move(
                  e.key === 'ArrowLeft' ? -5 : e.key === 'ArrowRight' ? 5 : 0,
                  e.key === 'ArrowUp' ? -5 : e.key === 'ArrowDown' ? 5 : 0,
                  e.shiftKey,
                ),
              );
          }}
        />
      ))}
    </div>
  );
}

export function PoseMenu({
  pose,
  editing,
  toggleEdit,
  options,
  setOptions,
  change,
  end,
}: Editor & {
  pose: Pose;
  editing: boolean;
  toggleEdit: () => void;
  options: Options;
  setOptions: (o: Options) => void;
}) {
  return (
    <div class="popover subjects pose-panel">
      <button type="button" class="primary" onClick={toggleEdit}>
        {editing ? 'Finish editing' : 'Edit Pose'}
      </button>
      <p>
        Drag joints to pose. Drag the background to rotate. Shift-drag for depth
        or tilt.
      </p>
      {(['lock', 'mirror', 'limits'] as const).map((key) => (
        <label key={key}>
          <input
            type="checkbox"
            checked={options[key]}
            onChange={() => setOptions({ ...options, [key]: !options[key] })}
          />
          {
            {
              lock: 'Lock feet on hip moves',
              mirror: 'Mirror limbs',
              limits: 'Limit head & torso',
            }[key]
          }
        </label>
      ))}
      {(['L', 'R'] as const).map((side) => (
        <label key={side}>
          {side === 'L' ? 'Left' : 'Right'} grip
          <input
            type="range"
            min="0"
            max="1"
            step=".01"
            value={pose[`curl${side}`]}
            style={{ '--progress': `${pose[`curl${side}`] * 100}%` }}
            onInput={(e) => {
              const value = e.currentTarget.valueAsNumber;
              change(
                {
                  ...pose,
                  ...(options.mirror
                    ? { curlL: value, curlR: value }
                    : { [`curl${side}`]: value }),
                },
                `grip${side}`,
              );
            }}
            onChange={end}
            onPointerUp={end}
            onBlur={end}
          />
        </label>
      ))}
    </div>
  );
}
