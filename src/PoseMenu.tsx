import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { longinusPoses } from './longinus';
import { type Pose, poses, relaxed } from './pose';
import { type Control, controls, type Options } from './poseControls';
import { type Spear, shaft } from './spear';

const names: Record<Control, string> = {
  spear: 'Move spear',
  rotateSpear: 'Rotate spear',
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
  pose,
  start,
  change,
  end,
}: Editor & { pose: Pose; start: (key: Control) => Drag | undefined }) {
  const active = useRef<
    { move: Drag; x: number; y: number; id: number } | undefined
  >(undefined);
  return (
    <div class="pose-handles">
      {controls(pose).map((key) => (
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

type Entry = { name: string; pose: Pose };
const builtIn = Object.entries(poses).map(([name, pose]) => ({ name, pose }));
const armed = Object.entries(longinusPoses).map(([name, pose]) => ({
  name,
  pose,
}));
export function PoseMenu({
  library,
  save,
  select,
  images,
  pose,
  editing,
  toggleEdit,
  options,
  setOptions,
  change,
  end,
}: Editor & {
  library: Entry[];
  save: (next: Entry[]) => Promise<boolean>;
  select: (pose: Pose) => void;
  images?: (poses: Pose[]) => string[];
  pose: Pose;
  editing: boolean;
  toggleEdit: () => void;
  options: Options;
  setOptions: (o: Options) => void;
}) {
  const [mine, setMine] = useState(false);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const s = pose.spear;
  const entries = mine ? library : s ? armed : builtIn;
  function adjust(patch: Partial<Spear>, group?: string) {
    if (!s) return;
    const spear = { ...s, ...patch };
    change(
      {
        ...pose,
        spear,
        curlR:
          (s.two || s.primary === 'R') === (spear.two || spear.primary === 'R')
            ? pose.curlR
            : spear.two || spear.primary === 'R'
              ? 0.87
              : 0.1,
      },
      group,
    );
  }
  useLayoutEffect(() => {
    setThumbs(images?.(entries.map((e) => e.pose)) ?? []);
  }, [entries, images]);
  async function saveAs() {
    const name = prompt('Pose name')?.trim();
    if (!name) return;
    if (library.some((e) => e.name === name) && !confirm(`Replace “${name}”?`))
      return;
    if (await save([{ name, pose }, ...library.filter((e) => e.name !== name)]))
      setMine(true);
  }
  return (
    <div class="popover pose-panel">
      <button type="button" class="primary" onClick={toggleEdit}>
        {editing ? 'Finish editing' : 'Edit Pose'}
      </button>
      <div class="pose-row">
        <button
          type="button"
          onClick={() => select(s ? longinusPoses.Sentinel : relaxed)}
        >
          Reset Pose
        </button>
        <button type="button" onClick={saveAs}>
          Save As…
        </button>
      </div>
      <div class="pose-row">
        <button
          type="button"
          aria-pressed={!mine}
          onClick={() => setMine(false)}
        >
          Presets
        </button>
        <button type="button" aria-pressed={mine} onClick={() => setMine(true)}>
          My Poses
        </button>
      </div>
      {!entries.length && <p>Use Save As… to keep your current pose here.</p>}
      <div class="pose-grid">
        {entries.map((entry, i) => (
          <div key={entry.name}>
            <button
              type="button"
              onClick={() => select(entry.pose)}
              aria-pressed={JSON.stringify(entry.pose) === JSON.stringify(pose)}
            >
              {thumbs[i] && <img src={thumbs[i]} alt="" />}
              {entry.name}
            </button>
            {mine && (
              <button
                class="remove-pose"
                type="button"
                aria-label={`Delete ${entry.name}`}
                onClick={() => {
                  if (confirm(`Delete “${entry.name}”?`))
                    save(library.filter((e) => e !== entry));
                }}
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
      {s && (
        <fieldset class="spear-controls">
          <legend>Longinus</legend>
          <label>
            Primary grip
            <select
              value={s.primary}
              onChange={(e) => {
                const primary = e.currentTarget.value === 'R' ? 'R' : 'L';
                e.currentTarget.value = s.primary;
                adjust({ primary });
              }}
            >
              <option value="R">Right</option>
              <option value="L">Left</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={s.two}
              onChange={(e) => {
                e.currentTarget.checked = s.two;
                adjust({ two: !s.two });
              }}
            />
            Two-handed
          </label>
          {s.two && (
            <label>
              Grip spacing
              <input
                type="range"
                min=".10"
                max=".55"
                step=".005"
                value={s.spacing}
                style={{ '--progress': `${((s.spacing - 0.1) / 0.45) * 100}%` }}
                onInput={(e) => {
                  // Keep the last accepted value if IK rejects this edit.
                  const spacing = e.currentTarget.valueAsNumber;
                  e.currentTarget.valueAsNumber = s.spacing;
                  adjust({ spacing }, 'spacing');
                }}
                onChange={end}
                onBlur={end}
                onPointerUp={end}
              />
            </label>
          )}
          <label>
            <input
              type="checkbox"
              checked={s.ground}
              onChange={(e) => {
                e.currentTarget.checked = s.ground;
                adjust({ ground: !s.ground, position: shaft(s).top.toArray() });
              }}
            />
            Ground lock
          </label>
          <p>
            Edit Pose: drag the red grip to move, or the diamond to rotate.
            Shift-drag for depth.
          </p>
        </fieldset>
      )}
      <details open={editing}>
        <summary>Pose controls</summary>
        <p>
          Drag joints to pose. Drag the background to rotate. Shift-drag for
          depth or tilt.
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
      </details>
    </div>
  );
}
