import '@fontsource-variable/inter';
import './App.css';
import {
  ArrowLeftRight,
  Bookmark,
  Box,
  Camera,
  Check,
  ChevronDown,
  Download,
  Grid2X2,
  Layers,
  Lightbulb,
  Maximize,
  Minimize,
  Palette,
  Pencil,
  Ratio,
  Redo2,
  RotateCcw,
  ScanLine,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Upload,
  UserRound,
  X,
} from 'lucide-preact';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'preact/hooks';
import { Inspector, Select } from './Controls';
import { createEngine } from './engine';
import { longinusPoses } from './longinus';
import { PoseHandles, PoseMenu } from './PoseMenu';
import { type Pose, relaxed, validPose } from './pose';
import {
  applyPreset,
  builtIns,
  focalLengths,
  framing,
  gelPreset,
  gels,
  history,
  initial,
  isRei,
  longinus,
  type Preset,
  presets,
  ratios,
  type SceneConfig,
  valid,
} from './scene';
import { store } from './storage';
import { dispose, subject } from './subjects';

function App() {
  const [h] = useState(() => history(initial()));
  const [s, setScene] = useState(h.now);
  const [selected, select] = useState(0);
  const [studio, setStudio] = useState(false);
  const [editing, setEditing] = useState(false);
  const [options, setOptions] = useState({
    mirror: false,
    lock: true,
    limits: true,
  });
  const armed = s.subject === longinus;
  const canPose = isRei(s.subject) && !studio;
  const activePose = armed
    ? (s.longinusPose ?? longinusPoses.Sentinel)
    : (s.pose ?? relaxed);
  const [grid, setGrid] = useState(true);
  const [guides, setGuides] = useState(true);
  const [preview, setPreview] = useState(true);
  const [focus, setFocus] = useState(false);
  const [sheet, setSheet] = useState(0);
  const [menu, setMenu] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [message, notify] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<Preset[]>([]);
  const [library, setLibrary] = useState<{ name: string; pose: Pose }[]>([]);
  const visibleLibrary = useMemo(
    () => library.filter((e) => !!e.pose.spear === armed),
    [library, armed],
  );
  const [models, setModels] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const posing = editing && canPose && !busy && !focus;
  const [update, setUpdate] = useState<ServiceWorker>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof createEngine>>(undefined);
  const db = useRef<Awaited<ReturnType<typeof store>>>(undefined);
  const file = useRef<HTMLInputElement>(null);
  const drag = useRef({ y: 0, time: 0 });
  const active = Math.min(selected, s.lights.length - 1);
  const toggle = (name: string) => setMenu((m) => (m === name ? '' : name));
  const edit = (patch: Partial<SceneConfig>, group?: string) =>
    setScene(h.edit({ ...h.now, ...patch }, group));
  const changePose = (pose: Pose, group?: string) => {
    if (!armed) return edit({ pose }, group);
    if (!pose.spear || !validPose(pose)) return;
    if (engine.current?.reachable(pose))
      return edit({ longinusPose: pose }, group);
    // A new grip may put the opposite wrist out of range. Bring the
    // shaft toward the body in small steps, leaving normal drags bounded.
    const previous = activePose.spear;
    const spear = pose.spear;
    if (
      previous &&
      (previous.primary !== spear.primary ||
        previous.two !== spear.two ||
        previous.ground !== spear.ground)
    ) {
      for (let i = 1; i <= 20; i++) {
        const t = i / 20;
        const [x, y, z] = spear.position;
        const candidate: Pose = {
          ...pose,
          spear: {
            ...spear,
            position: [
              x * (1 - t),
              y * (1 - t) + (pose.hips[1] + 0.3) * t,
              z * (1 - t) + 0.24 * t,
            ],
            spacing: spear.spacing * (1 - t) + 0.12 * t,
            tilt: spear.tilt * (1 - t),
            depth: spear.depth * (1 - t),
          },
        };
        if (engine.current?.reachable(candidate))
          return edit({ longinusPose: candidate }, group);
      }
    }
  };
  useEffect(() => {
    if (!canPose) setEditing(false);
  }, [canPose]);
  const apply = (p: Preset) => {
    edit(applyPreset(h.now, p));
    select(0);
    setMenu('');
  };
  const storageError = () =>
    notify('Local storage unavailable. Changes may not persist.');
  const saveSession = () =>
    db.current?.put('sessions', h.now, 'last').catch(storageError);
  const showLights = () => {
    setSheet(1);
    setMenu('');
  };

  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => notify(''), 3500);
    return () => clearTimeout(id);
  }, [message]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    try {
      if (!window.WebGL2RenderingContext) throw Error();
      engine.current = createEngine(el, {
        change: edit,
        select,
        end: h.end,
        ready: setImages,
        error: setError,
      });
    } catch {
      setError(
        'WebGL 2 is unavailable. Enable hardware acceleration and reload.',
      );
    }
    let closed = false;
    store()
      .then(async (connection) => {
        if (closed) {
          connection.close();
          return;
        }
        db.current = connection;
        const [last, custom, keys, poses] = await Promise.all([
          connection.get('sessions', 'last'),
          connection.getAll('presets'),
          connection.getAllKeys('models'),
          connection.get('sessions', 'rei-poses'),
        ]);
        if (Array.isArray(poses))
          setLibrary(
            poses.filter(
              (p) => typeof p?.name === 'string' && validPose(p.pose),
            ),
          );
        setModels(keys.map(String));
        setSaved(
          custom.filter(valid).map((x) => ({
            name: x.preset,
            lights: x.lights,
            background: x.background,
          })),
        );
        if (valid(last) && !h.canUndo) {
          last.environment ??= 'dark';
          if (!builtIns.includes(last.subject) && !keys.includes(last.subject))
            last.subject = 'Neutral';
          Object.assign(h.now, last);
          setScene({ ...last });
        }
      })
      .catch(storageError)
      .finally(() => setReady(true));
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          if (reg.waiting) setUpdate(reg.waiting);
          reg.onupdatefound = () => {
            const w = reg.installing;
            if (w)
              w.onstatechange = () => {
                if (
                  w.state === 'installed' &&
                  navigator.serviceWorker.controller
                )
                  setUpdate(w);
              };
          };
        })
        .catch(() => notify('Offline setup unavailable.'));
    }
    return () => {
      closed = true;
      engine.current?.dispose();
      db.current?.close();
    };
  }, [h]);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(saveSession, 500);
    window.addEventListener('pagehide', saveSession);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', saveSession);
    };
  }, [ready, h, s]);

  const loaded = useRef('Neutral');
  useEffect(() => {
    if (!images.length || s.subject === loaded.current) {
      setBusy(false);
      return;
    }
    let cancelled = false;
    setBusy(true);
    async function load() {
      const bytes =
        s.subject === 'Neutral'
          ? undefined
          : isRei(s.subject)
            ? await (
                await fetch(
                  s.subject === longinus
                    ? '/models/rei-longinus.glb'
                    : '/models/rei.glb',
                )
              ).arrayBuffer()
            : await db.current?.get('models', s.subject);
      if (!bytes && s.subject !== 'Neutral') throw Error();
      const next = await subject(bytes, isRei(s.subject));
      if (cancelled) {
        dispose(next);
        return;
      }
      engine.current?.replace(next, s.subject);
      loaded.current = s.subject;
      // A reload can follow a subject switch before the edit debounce fires.
      if (ready && h.now.subject === s.subject) saveSession();
    }
    load()
      .catch(() => {
        if (!cancelled) {
          edit({ subject: loaded.current });
          notify('Could not open this subject.');
        }
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [s.subject, images]);

  useLayoutEffect(() => {
    engine.current?.update({
      posing,
      config: s,
      studio,
      selected: active,
      grid,
      guides,
      preview,
    });
  }, [s, studio, active, grid, guides, preview, images, focus, posing]);
  useEffect(() => {
    function closeMenu(e: PointerEvent) {
      if (
        e.target instanceof Element &&
        !e.target.closest(
          '.popover,.subject-menu,.pose-menu,.preset,footer .section-title,nav',
        )
      )
        setMenu('');
    }
    window.addEventListener('pointerdown', closeMenu);
    return () => window.removeEventListener('pointerdown', closeMenu);
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setEditing(false);
        setMenu('');
        setFocus(false);
        setSheet(0);
      }
      if (e.target instanceof HTMLInputElement) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setScene(e.shiftKey ? h.redo() : h.undo());
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [h]);

  async function importFile(f: File) {
    setMenu('');
    setBusy(true);
    try {
      if (!db.current) throw Error('Local storage required for imports.');
      if (f.size > 50 * 1024 * 1024) throw Error('Choose a GLB under 50 MB.');
      const bytes = await f.arrayBuffer();
      const next = await subject(bytes);
      const name = f.name.replace(/\.glb$/i, '') || 'Model';
      let id = name,
        n = 2;
      while (builtIns.includes(id) || models.includes(id))
        id = `${name} (${n++})`;
      try {
        await db.current.put('models', bytes, id);
      } catch {
        dispose(next);
        throw Error('Could not save this model. Check device storage.');
      }
      setModels([...models, id]);
      engine.current?.replace(next, id);
      loaded.current = id;
      edit({
        subject: id,
        rotation: 0,
        camera: { ...h.now.camera, zoom: 1, framing: undefined },
      });
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Invalid GLB.');
    } finally {
      setBusy(false);
    }
  }
  async function savePreset(old?: Preset) {
    const name = prompt('Preset name', old?.name ?? '')?.trim();
    if (!name || name === old?.name) return;
    if (
      [...presets, ...saved].some((p) => p.name === name) ||
      gels.some((g) => g[0] === name)
    ) {
      notify('Choose a different preset name.');
      return;
    }
    if (!db.current) return storageError();
    const p = {
      name,
      lights: old?.lights ?? s.lights,
      background: old?.background ?? s.background,
    };
    try {
      const tx = db.current.transaction('presets', 'readwrite');
      await tx.store.put({ ...s, ...p, preset: name }, name);
      if (old) await tx.store.delete(old.name);
      await tx.done;
      setSaved([...saved.filter((x) => x !== old), p]);
      if (!old || old.name === s.preset) edit({ preset: name });
    } catch {
      storageError();
    }
  }
  async function exportImage() {
    try {
      const blob = await engine.current?.exportPNG();
      if (!blob) throw Error();
      const a = document.createElement('a');
      a.download = 'lumina.png';
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch {
      notify('Unable to export PNG.');
    }
  }
  const picker = (
    <div class="popover subjects">
      <h3>Subject</h3>
      {[...builtIns, ...models].map((m) => (
        <button
          type="button"
          key={m}
          onClick={() => {
            edit({
              subject: m,
              rotation: 0,
              camera: { ...s.camera, zoom: 1, framing: undefined },
            });
            setMenu('');
          }}
        >
          {m}
          {s.subject === m && <Check />}
        </button>
      ))}
      <button
        type="button"
        disabled={busy}
        onClick={() => file.current?.click()}
      >
        <Upload /> Import GLB
      </button>
      <a href="/models/LICENSE.md" target="_blank" rel="noreferrer">
        Head scan · Lee Perry-Smith · CC BY 3.0
      </a>
    </div>
  );
  const gelActive =
    s.preset === 'Color gels' || gels.some((g) => s.preset === g[0]);
  const source = [...presets, ...saved, ...gels.map(gelPreset)].find(
    (p) => p.name === s.preset,
  );
  const modified =
    !source ||
    JSON.stringify(source.lights) !== JSON.stringify(s.lights) ||
    (source.background ?? '#363638') !== s.background;
  return (
    <main class={`${focus ? 'focus' : ''} sheet-${focus ? 0 : sheet}`}>
      <header>
        <div class="brand">
          <img src="/logo.svg" alt="" />
          Lumina
        </div>
        <div class="switch">
          {['Portrait', 'Studio'].map((name, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={studio === !!i}
              onClick={() => {
                setStudio(!!i);
                setMenu('');
              }}
            >
              {i ? <Box /> : <Camera />}
              {name}
            </button>
          ))}
        </div>
        <div class="actions">
          <button
            type="button"
            title="Undo"
            disabled={!h.canUndo}
            onClick={() => setScene(h.undo())}
          >
            <Undo2 />
          </button>
          <button
            type="button"
            title="Redo"
            disabled={!h.canRedo}
            onClick={() => setScene(h.redo())}
          >
            <Redo2 />
          </button>
          <button
            type="button"
            class="primary"
            aria-label="Export"
            disabled={!images.length || busy}
            onClick={exportImage}
          >
            <Download />
            <span>Export</span>
          </button>
        </div>
      </header>
      <div class={`stage ${studio ? 'studio' : ''}`}>
        <div
          class="frame"
          style={
            studio
              ? {}
              : {
                  aspectRatio: s.camera.ratio.replace(':', '/'),
                  width: `min(100%, calc(100cqh * ${s.camera.ratio.replace(':', ' / ')}))`,
                }
          }
        >
          <canvas
            ref={canvas}
            data-ready={!!images.length}
            data-subject={loaded.current}
            aria-label="Lighting preview"
          />
          {!studio && !focus && <div class="corners" />}
          {posing && (
            <PoseHandles
              pose={activePose}
              start={(key) => engine.current?.dragJoint(key, options)}
              change={changePose}
              end={h.end}
            />
          )}
        </div>
        {(!images.length || busy || error) && (
          <div class="status">{error || 'Loading subject…'}</div>
        )}
        <div class="subject-menu">
          <button type="button" class="glass" onClick={() => toggle('subject')}>
            <UserRound />
            {s.subject === longinus ? 'Rei — Longinus' : s.subject}
            <ChevronDown size={14} />
          </button>
          {menu === 'subject' && picker}
        </div>
        {canPose && loaded.current === s.subject && !busy && !focus && (
          <div class="pose-menu">
            <button
              type="button"
              class="glass"
              aria-expanded={menu === 'pose'}
              onClick={() => toggle('pose')}
            >
              Pose <ChevronDown size={14} />
            </button>
            {posing && (
              <button
                type="button"
                class="primary"
                onClick={() => {
                  setEditing(false);
                  setMenu('');
                }}
              >
                Done
              </button>
            )}
            {menu === 'pose' && (
              <PoseMenu
                key={s.subject}
                library={visibleLibrary}
                images={engine.current?.poseImages}
                save={async (next) => {
                  try {
                    if (!db.current) throw Error();
                    const combined = [
                      ...next,
                      ...library.filter((e) => !!e.pose.spear !== armed),
                    ];
                    await db.current.put('sessions', combined, 'rei-poses');
                    setLibrary(combined);
                    return true;
                  } catch {
                    storageError();
                    return false;
                  }
                }}
                select={(pose) => {
                  changePose(pose);
                  setMenu('');
                }}
                pose={activePose}
                editing={posing}
                toggleEdit={() => {
                  setEditing(!posing);
                  setMenu('');
                }}
                options={options}
                setOptions={setOptions}
                change={changePose}
                end={h.end}
              />
            )}
          </div>
        )}
        <input
          ref={file}
          hidden
          type="file"
          accept=".glb"
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            if (f) importFile(f);
            e.currentTarget.value = '';
          }}
        />
        <button
          type="button"
          title={focus ? 'Exit focus mode' : 'Focus mode'}
          class="glass expand"
          onClick={() => setFocus(!focus)}
        >
          {focus ? <Minimize /> : <Maximize />}
        </button>
        <button
          type="button"
          title="Reset view"
          class="glass reset"
          onClick={() =>
            studio
              ? engine.current?.reset()
              : edit({ rotation: 0, camera: initial().camera })
          }
        >
          <RotateCcw />
        </button>
        <div
          class={`toolbar glass ${!studio && isRei(s.subject) ? 'framing' : ''}`}
        >
          {studio ? (
            <>
              <button
                type="button"
                title="Grid"
                aria-pressed={grid}
                onClick={() => setGrid(!grid)}
              >
                <Grid2X2 />
                Grid
              </button>
              <button
                type="button"
                title="Guides"
                aria-pressed={guides}
                onClick={() => setGuides(!guides)}
              >
                <ScanLine />
                Guides
              </button>
              <button
                type="button"
                title="Preview"
                aria-pressed={preview}
                onClick={() => setPreview(!preview)}
              >
                <Camera />
                Preview
              </button>
            </>
          ) : (
            <>
              {isRei(s.subject) && (
                <Select
                  label="Framing"
                  value={s.camera.framing ?? 'Full body'}
                  options={Object.keys(framing)}
                  onChange={(v) =>
                    edit({
                      camera: {
                        ...s.camera,
                        zoom: 1,
                        framing: v as keyof typeof framing,
                      },
                    })
                  }
                />
              )}
              <Select
                label="Lens"
                value={`${s.camera.focal} mm`}
                options={focalLengths.map((f) => `${f} mm`)}
                onChange={(v) =>
                  edit({ camera: { ...s.camera, focal: parseInt(v, 10) } })
                }
              >
                <Camera />
              </Select>
              <Select
                label="Aspect ratio"
                value={s.camera.ratio}
                options={ratios}
                onChange={(ratio) => edit({ camera: { ...s.camera, ratio } })}
              >
                <Ratio />
              </Select>
            </>
          )}
        </div>
      </div>
      <aside>
        <button
          type="button"
          aria-label="Resize lights panel"
          class="handle"
          onClick={(e) => {
            if (!e.detail) setSheet(sheet === 1 ? 2 : 1);
          }}
          onPointerDown={(e) => {
            drag.current = { y: e.clientY, time: Date.now() };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={(e) => {
            const dy = e.clientY - drag.current.y;
            setSheet(
              Math.abs(dy) > 40 ||
                Math.abs(dy) / (Date.now() - drag.current.time) > 0.3
                ? dy > 0
                  ? 0
                  : 2
                : sheet === 1
                  ? 2
                  : 1,
            );
          }}
        />
        <Inspector
          s={s}
          index={active}
          select={select}
          edit={edit}
          end={h.end}
        />
      </aside>
      <footer>
        <div class="section-title">
          <h2>
            <Layers />
            Lighting presets
            {modified && <small>Edited</small>}
          </h2>
          <button type="button" onClick={() => toggle('saved')}>
            <Bookmark />
            Saved
            <ChevronDown size={13} />
          </button>
        </div>
        <div class="presets">
          {presets.map((p, i) => (
            <button
              type="button"
              class="preset"
              key={p.name}
              aria-pressed={i === 7 ? gelActive : s.preset === p.name}
              onClick={() => {
                if (i === 7) {
                  if (!gelActive) apply(p);
                  toggle('gels');
                } else apply(p);
              }}
            >
              <span>{images[i] && <img alt="" src={images[i]} />}</span>
              {p.name}
            </button>
          ))}
        </div>
        {menu === 'gels' && (
          <div class="popover gels">
            <h3>Color gels</h3>
            <button
              type="button"
              disabled={s.lights.length < 2}
              onClick={() => {
                const [a, b] = s.lights;
                edit({
                  lights: s.lights.map((l) => ({
                    ...l,
                    color:
                      l.color === a.color
                        ? b.color
                        : l.color === b.color
                          ? a.color
                          : l.color,
                  })),
                });
              }}
            >
              <ArrowLeftRight />
              Swap colors
            </button>
            {gels.map((g) => (
              <button
                type="button"
                key={g[0]}
                onClick={() => apply(gelPreset(g))}
              >
                <i
                  style={{
                    background: `linear-gradient(110deg,${g[1]} 50%,${g[2]} 50%)`,
                  }}
                />
                {g[0]}
                {s.preset === g[0] && <Check />}
              </button>
            ))}
          </div>
        )}
        {menu === 'saved' && (
          <div class="popover saved">
            <button type="button" onClick={() => savePreset()}>
              <Bookmark />
              Save current lighting
            </button>
            {saved.map((p) => (
              <div class="saved-row" key={p.name}>
                <button type="button" onClick={() => apply(p)}>
                  {p.name}
                </button>
                <button
                  type="button"
                  title="Rename"
                  onClick={() => savePreset(p)}
                >
                  <Pencil />
                </button>
                <button
                  type="button"
                  title="Delete"
                  onClick={async () => {
                    if (confirm(`Delete ${p.name}?`)) {
                      try {
                        await db.current?.delete('presets', p.name);
                        setSaved(saved.filter((x) => x !== p));
                      } catch {
                        storageError();
                      }
                    }
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
          </div>
        )}
      </footer>
      <nav>
        <button
          type="button"
          aria-pressed={!sheet && !menu}
          onClick={() => setSheet(0)}
        >
          <Palette />
          Presets
        </button>
        <button
          type="button"
          aria-pressed={sheet > 0}
          onClick={() => (sheet ? setSheet(0) : showLights())}
        >
          <Lightbulb />
          Lights
        </button>
        <button
          type="button"
          onClick={() => {
            setSheet(0);
            toggle('subject');
          }}
        >
          <UserRound />
          Subject
        </button>
        <button type="button" onClick={() => toggle('more')}>
          <SlidersHorizontal />
          More
        </button>
        {menu === 'more' && (
          <div class="popover">
            <button
              type="button"
              disabled={!h.canUndo}
              onClick={() => setScene(h.undo())}
            >
              <Undo2 />
              Undo
            </button>
            <button
              type="button"
              disabled={!h.canRedo}
              onClick={() => setScene(h.redo())}
            >
              <Redo2 />
              Redo
            </button>
          </div>
        )}
      </nav>
      {message && (
        <div class="toast" role="status">
          {message}
          <button type="button" title="Close" onClick={() => notify('')}>
            <X />
          </button>
        </div>
      )}
      {update && (
        <div class="toast">
          Update available
          <button
            type="button"
            onClick={async () => {
              await db.current?.put('sessions', s, 'last');
              navigator.serviceWorker.addEventListener(
                'controllerchange',
                () => location.reload(),
                { once: true },
              );
              update.postMessage('activate');
            }}
          >
            Reload
          </button>
          <button
            type="button"
            title="Later"
            onClick={() => setUpdate(undefined)}
          >
            <X />
          </button>
        </div>
      )}
    </main>
  );
}
export default App;
