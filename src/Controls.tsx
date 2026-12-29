import {
  Blend,
  ChevronDown,
  Eye,
  EyeOff,
  Lightbulb,
  MoveDiagonal,
  MoveHorizontal,
  MoveVertical,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
} from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { clamp, type Light, light, type SceneConfig } from './scene';

export function Select({
  value,
  onChange,
  children,
  options,
  label,
}: {
  value: string;
  onChange: (s: string) => void;
  children?: ComponentChildren;
  options: string[];
  label: string;
}) {
  return (
    <label class="select">
      {children}
      {value}
      <ChevronDown size={14} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

function Color({ value, set }: { value: string; set: (v: string) => void }) {
  return (
    <div class="hex">
      <input
        aria-label="Choose color"
        type="color"
        value={value}
        onInput={(e) => set(e.currentTarget.value)}
      />
      <input
        aria-label="Hex color"
        key={value}
        defaultValue={value.toUpperCase()}
        maxLength={7}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const next = e.currentTarget.value;
          if (/^#[a-f0-9]{6}$/i.test(next) && next !== value.toUpperCase())
            set(next);
          else e.currentTarget.value = value.toUpperCase();
        }}
      />
    </div>
  );
}

const fields = [
  ['intensity', 'Intensity', 0, 200, '%', Sun],
  ['softness', 'Softness', 0, 100, '%', Blend],
  ['azimuth', 'Horizontal', -180, 180, '°', MoveHorizontal],
  ['elevation', 'Vertical', -80, 90, '°', MoveVertical],
  ['distance', 'Distance', 0.5, 6, ' m', MoveDiagonal],
] as const;

export function Inspector({
  s,
  index,
  select,
  edit,
  end,
}: {
  s: SceneConfig;
  index: number;
  select: (n: number) => void;
  edit: (patch: Partial<SceneConfig>, group?: string) => void;
  end: () => void;
}) {
  const current = s.lights[index];
  const update = (patch: Partial<Light>, group?: string, i = index) =>
    edit(
      { lights: s.lights.map((l, n) => (n === i ? { ...l, ...patch } : l)) },
      group,
    );
  const drag = useRef(false);
  return (
    <div
      class="inspector"
      onPointerUp={() => {
        drag.current = false;
        end();
      }}
    >
      <section class="light-list">
        <div class="section-title">
          <h2>Lights</h2>
          <button
            type="button"
            class="small"
            disabled={s.lights.length >= 6}
            onClick={() => {
              edit({
                lights: [
                  ...s.lights,
                  light(`Light ${s.lights.length + 1}`, 25, 20, 40),
                ],
              });
              select(s.lights.length);
            }}
          >
            <Plus /> Add light
          </button>
        </div>
        {s.lights.map((l, i) => (
          <div
            class={`light-row ${i === index ? 'chosen' : ''} ${l.enabled ? '' : 'off'}`}
            key={`${i}-${l.name}`}
          >
            <button
              type="button"
              aria-pressed={i === index}
              onClick={() => select(i)}
            >
              <span class="dot" style={{ background: l.color }} />
              {l.name}
            </button>
            <button
              type="button"
              title={`${l.enabled ? 'Hide' : 'Show'} ${l.name}`}
              onClick={() => update({ enabled: !l.enabled }, undefined, i)}
            >
              {l.enabled ? <Eye /> : <EyeOff />}
            </button>
          </div>
        ))}
      </section>
      <section class="settings">
        <div class="section-title">
          <h2>
            <Lightbulb />
            {current.name}
          </h2>
          <button
            type="button"
            title="Remove light"
            disabled={s.lights.length === 1}
            onClick={() => {
              edit({ lights: s.lights.filter((_, i) => i !== index) });
              select(0);
            }}
          >
            <Trash2 />
          </button>
        </div>
        <div class="field">
          Color
          <Color
            value={current.color}
            set={(color) => update({ color }, 'color')}
          />
        </div>
        {fields.map(([key, name, min, max, unit, Icon]) => {
          const value = current[key];
          return (
            <div class="control" key={key}>
              {key === 'azimuth' && (
                <div class="section-title">
                  <h3>Position</h3>
                  <button
                    title="Center light"
                    type="button"
                    onClick={() =>
                      update({ azimuth: 0, elevation: 0, distance: 2 })
                    }
                  >
                    <RotateCcw />
                  </button>
                </div>
              )}
              <label class="field">
                <span>
                  <Icon />
                  {name}
                </span>
                <output>
                  {key === 'distance' ? value.toFixed(1) : Math.round(value)}
                  {unit}
                </output>
                <input
                  aria-label={name}
                  type="range"
                  min={min}
                  max={max}
                  step={key === 'distance' ? 0.1 : 1}
                  value={value}
                  style={{
                    '--progress': `${(100 * (value - min)) / (max - min)}%`,
                  }}
                  onPointerDown={() => {
                    drag.current = true;
                  }}
                  onInput={(e) =>
                    update(
                      { [key]: clamp(e.currentTarget.valueAsNumber, min, max) },
                      drag.current ? key : undefined,
                    )
                  }
                />
              </label>
            </div>
          );
        })}
      </section>
      <section class="environment" aria-label="Environment">
        <h2>Environment</h2>
        <div class="switch">
          {(['dark', 'limbo'] as const).map((environment) => (
            <button
              key={environment}
              type="button"
              aria-pressed={s.environment === environment}
              onClick={() => {
                if (s.environment !== environment) edit({ environment });
              }}
            >
              {environment === 'dark' ? 'Dark Studio' : 'White Limbo'}
            </button>
          ))}
        </div>
        {s.environment === 'limbo' ? (
          <span>Matte white cyclorama</span>
        ) : (
          <div class="field">
            Background
            <Color
              value={s.background}
              set={(background) => edit({ background }, 'background')}
            />
          </div>
        )}
      </section>
    </div>
  );
}
