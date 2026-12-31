import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createLimbo } from './environment';
import { longinusPoses } from './longinus';
import { createRig, type Pose, relaxed } from './pose';
import {
  type Control,
  type Options,
  projectHandles,
  startDrag,
} from './poseControls';
import {
  applyPreset,
  builtIns,
  clamp,
  dimensions,
  framing,
  initial,
  isRei,
  type Light,
  longinus,
  longinusFraming,
  polar,
  position,
  presets,
  rei,
  type SceneConfig,
} from './scene';
import { shaft } from './spear';
import { dispose, subject } from './subjects';

export interface View {
  posing?: boolean;
  config: SceneConfig;
  studio: boolean;
  selected: number;
  grid: boolean;
  guides: boolean;
  preview: boolean;
}
type Events = {
  change: (patch: Partial<SceneConfig>, group?: string) => void;
  select: (index: number) => void;
  end: () => void;
  ready: (images: string[]) => void;
  error: (message: string) => void;
};

function backdrop() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  let last = '';
  return {
    map,
    paint(color: string) {
      if (color === last) return;
      last = color;
      const c = new T.Color(color);
      const gradient = ctx.createRadialGradient(238, 218, 0, 238, 218, 324);
      gradient.addColorStop(
        0,
        `#${c.clone().multiplyScalar(1.65).getHexString()}`,
      );
      gradient.addColorStop(
        1,
        `#${c.clone().multiplyScalar(0.22).getHexString()}`,
      );
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 512, 512);
      map.needsUpdate = true;
    },
  };
}

function lamp(small: boolean) {
  const spot = new T.SpotLight();
  spot.angle = 0.65;
  spot.penumbra = 0.45;
  spot.shadow.mapSize.setScalar(small ? 512 : 1024);
  spot.shadow.camera.near = 0.05;
  spot.shadow.normalBias = 0.002;
  spot.shadow.bias = -0.0001;
  const marker = new T.Mesh(
    new T.BoxGeometry(0.46, 0.35, 0.07),
    new T.MeshBasicMaterial(),
  );
  const edge = new T.LineSegments(
    new T.EdgesGeometry(marker.geometry),
    new T.LineBasicMaterial(),
  );
  marker.add(edge);
  const line = new T.Line(
    new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
    new T.LineBasicMaterial({ transparent: true, opacity: 0.45 }),
  );
  return {
    spot,
    marker,
    line,
    update(l: Light, selected: boolean, shadow: boolean, targetY: number) {
      const pos = position(l);
      spot.position.copy(pos);
      spot.target.position.y = targetY;
      spot.target.updateMatrixWorld();
      spot.color.set(l.color);
      spot.intensity = l.enabled ? l.intensity * 0.165 : 0;
      spot.angle = Math.atan2(1.45, l.distance);
      spot.shadow.radius = 0.45 + l.softness * (small ? 0.018 : 0.036);
      spot.castShadow = shadow;
      marker.position.copy(pos);
      marker.lookAt(0, targetY, 0);
      marker.material.color.set(l.enabled ? l.color : '#444448');
      edge.material.color.set(selected ? '#ffad44' : '#777777');
      edge.scale.setScalar(selected ? 1.1 : 1);
      line.geometry.attributes.position.setXYZ(0, 0, targetY, 0);
      line.geometry.attributes.position.setXYZ(1, pos.x, pos.y, pos.z);
      line.geometry.attributes.position.needsUpdate = true;
      line.frustumCulled = false;
      line.material.color.copy(edge.material.color);
    },
    dispose() {
      spot.dispose();
      dispose(marker);
      edge.geometry.dispose();
      edge.material.dispose();
      line.geometry.dispose();
      line.material.dispose();
    },
  };
}

export function createEngine(canvas: HTMLCanvasElement, events: Events) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  const small = matchMedia('(max-width: 768px)').matches;
  const ratio = Math.min(devicePixelRatio, small ? 1.5 : 2);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const bg = backdrop();
  const limbo = createLimbo();
  scene.add(limbo.group);
  const camera = new T.PerspectiveCamera(30, 1, 0.01, 100);
  const studio = new T.PerspectiveCamera(42, 1, 0.01, 100);
  studio.position.set(3.5, 2.6, 5.6);
  const orbit = new OrbitControls(studio, canvas);
  orbit.minDistance = 0.8;
  orbit.maxDistance = 18;
  orbit.enabled = false;
  const helpers = new T.Group();
  const grid = new T.GridHelper(16, 32, 0x66666a, 0x35353a);
  helpers.add(grid);
  scene.add(helpers);
  const lamps: ReturnType<typeof lamp>[] = [];
  const ambient = new T.AmbientLight(0xffffff, 0.045);
  scene.add(ambient);
  let model: T.Group | undefined;
  let applyPose: ReturnType<typeof createRig> | undefined;
  let currentPose: Pose | undefined;
  let armed = false;
  let view: View = {
    config: initial(),
    studio: false,
    selected: 0,
    grid: true,
    guides: true,
    preview: true,
  };
  let width = 1,
    height = 1,
    frame = 0,
    dead = false;
  function configure(s: SceneConfig) {
    if (model) model.rotation.y = T.MathUtils.degToRad(s.rotation);
    const pose = armed
      ? (s.longinusPose ?? longinusPoses.Sentinel)
      : (s.pose ?? relaxed);
    if (applyPose && currentPose !== pose) {
      applyPose(pose);
      currentPose = pose;
    }
    const [x, y] = dimensions(s.camera.ratio);
    camera.aspect = x / y;
    camera.setFocalLength(s.camera.focal);
    const crop = s.camera.framing ?? 'Full body';
    const frame =
      s.subject === longinus
        ? longinusFraming[crop]
        : isRei(s.subject)
          ? framing[crop]
          : undefined;
    let center = frame?.center ?? -0.08;
    let distance = frame
      ? (s.camera.focal / 35) * frame.height * Math.max(1, camera.aspect) + 0.05
      : (s.camera.focal / 35) * 1.28 + 0.12;
    const root = armed ? model?.getObjectByName('root') : undefined;
    if (root && pose.spear) {
      if (crop === 'Full body') {
        // Account for both forks and perspective in narrow portrait crops.
        const { tip, top, axis } = shaft(pose.spear);
        const fork = top.clone().addScaledVector(axis, 1.28);
        for (const point of [tip, fork]) {
          const { x, y, z } = root.localToWorld(point);
          const half = Math.max(
            Math.abs(x) / camera.aspect,
            Math.abs(y - center),
          );
          distance = Math.max(
            distance,
            z +
              (half + 0.065 / Math.min(1, camera.aspect)) /
                Math.tan(T.MathUtils.degToRad(camera.fov / 2)),
          );
        }
      } else {
        center +=
          root.localToWorld(new T.Vector3(0, pose.hips[1] - 0.84, 0)).y -
          root.localToWorld(new T.Vector3()).y;
      }
    }
    camera.position.set(0, center, distance / s.camera.zoom);
    camera.updateProjectionMatrix();
    limbo.group.visible = s.environment === 'limbo';
    grid.position.y = limbo.group.visible
      ? limbo.group.position.y + 0.001
      : -0.58;
    if (!limbo.group.visible) bg.paint(s.background);
    ambient.intensity = s.lights.every(
      (l) => !l.enabled || Math.abs(l.azimuth) >= 165,
    )
      ? 0
      : 0.04;
    while (lamps.length > s.lights.length) {
      const l = lamps.pop();
      if (!l) break;
      scene.remove(l.spot);
      helpers.remove(l.line, l.marker);
      l.dispose();
    }
    let shadows = small ? 1 : 3;
    s.lights.forEach((l, i) => {
      if (!lamps[i]) {
        const next = lamp(small);
        scene.add(next.spot);
        helpers.add(next.marker, next.line);
        lamps.push(next);
      }
      lamps[i].update(
        l,
        view.selected === i,
        l.enabled && shadows-- > 0,
        frame?.center ?? 0,
      );
      lamps[i].line.visible = view.guides;
    });
  }
  function portrait(w: number, h: number, x = 0, y = 0) {
    helpers.visible = false;
    scene.background = limbo.group.visible ? null : bg.map;
    renderer.setViewport(x, y, w, h);
    renderer.render(scene, camera);
  }
  function getPreviewRect() {
    const h = Math.min(height * 0.33, 190, (width * 0.38) / camera.aspect);
    return { x: 16, y: 60, w: h * camera.aspect, h };
  }
  function inPreview(e: MouseEvent) {
    if (!view.studio || !view.preview) return false;
    const bounds = canvas.getBoundingClientRect();
    const { x, y, w, h } = getPreviewRect();
    const dx = e.clientX - bounds.left - x;
    // The renderer measures the inset from the bottom of the canvas.
    const dy = bounds.bottom - e.clientY - y;
    return dx >= 0 && dx < w && dy >= 0 && dy < h;
  }
  function draw() {
    if (!model || dead) return;
    renderer.setScissorTest(false);
    if (!view.studio) {
      portrait(width, height);
      if (view.posing && applyPose)
        projectHandles(canvas, model, camera, currentPose);
      return;
    }
    helpers.visible = true;
    grid.visible = view.grid;
    scene.background = new T.Color(0x19191c);
    studio.aspect = width / height;
    studio.fov = T.MathUtils.radToDeg(
      2 *
        Math.atan(
          Math.tan(T.MathUtils.degToRad(21)) / Math.min(1, studio.aspect),
        ),
    );
    studio.updateProjectionMatrix();
    renderer.setViewport(0, 0, width, height);
    renderer.render(scene, studio);
    if (view.preview) {
      const { x, y, w, h } = getPreviewRect();
      renderer.setScissor(x, y, w, h);
      renderer.setScissorTest(true);
      portrait(w, h, x, y);
      renderer.setScissorTest(false);
    }
  }
  function invalidate() {
    if (!frame && !dead)
      frame = requestAnimationFrame(() => {
        frame = 0;
        draw();
      });
  }
  orbit.addEventListener('change', invalidate);
  function resize() {
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  function capture(w: number, h: number) {
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    portrait(w, h);
  }
  const gallery = new Map<string, string[]>();
  const thumbnails = new WeakMap<Pose, string>();
  function replace(next: T.Group, name: string) {
    if (dead) {
      dispose(next);
      return;
    }
    if (model) {
      scene.remove(model);
      dispose(model);
    }
    model = next;
    armed = name === longinus;
    applyPose = isRei(name) ? createRig(model) : undefined;
    currentPose = undefined;
    scene.add(model);
    model.updateMatrixWorld(true);
    limbo.setFloorHeight(new T.Box3().setFromObject(model, true).min.y);
    let thumbs = gallery.get(name);
    if (!thumbs) {
      const base = initial();
      base.subject = name;
      if (isRei(name)) base.camera.framing = 'Headshot';
      thumbs = presets.map((p) => {
        configure(applyPreset(base, p));
        capture(144, 144);
        return canvas.toDataURL('image/webp', 0.88);
      });
      if (builtIns.includes(name)) gallery.set(name, thumbs);
    }
    configure(view.config);
    resize();
    events.ready(thumbs);
  }
  subject()
    .then((next) => {
      if (dead) {
        dispose(next);
        return;
      }
      replace(next, 'Neutral');
    })
    .catch(() =>
      events.error('Could not load the neutral model. Reload to retry.'),
    );

  const ray = new T.Raycaster();
  const plane = new T.Plane();
  const offset = new T.Vector3();
  const pointers = new Map<number, T.Vector2>();
  let drag = -1;
  function point(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        1 - ((e.clientY - r.top) / r.height) * 2,
      ),
      studio,
    );
  }
  function down(e: PointerEvent) {
    if (e.button !== 0 || drag >= 0) return;
    if (view.studio && (pointers.size || (e.isPrimary && inPreview(e)))) {
      // Keep the entire pinch with the camera that received the first touch.
      e.stopImmediatePropagation();
    } else if (view.studio) {
      if (!e.isPrimary) return;
      point(e);
      const markers = lamps.map((l) => l.marker);
      const hit = ray.intersectObjects(markers, false)[0];
      if (!hit) return;
      drag = markers.indexOf(hit.object as (typeof markers)[number]);
      orbit.enabled = false;
      plane.setFromNormalAndCoplanarPoint(
        studio.getWorldDirection(new T.Vector3()),
        hit.point,
      );
      offset.copy(hit.object.position).sub(hit.point);
      events.select(drag);
    }
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
  }
  function zoom(factor: number) {
    const c = view.config.camera;
    events.change(
      { camera: { ...c, zoom: clamp(c.zoom * factor, 0.45, 2.5) } },
      'zoom',
    );
  }
  function move(e: PointerEvent) {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const next = new T.Vector2(e.clientX, e.clientY);
    if (drag >= 0) {
      point(e);
      const pos = ray.ray.intersectPlane(plane, new T.Vector3());
      if (pos)
        events.change(
          {
            lights: view.config.lights.map((l, i) =>
              i === drag ? { ...l, ...polar(pos.add(offset)) } : l,
            ),
          },
          'drag',
        );
    } else {
      const other = [...pointers.values()].find((p) => p !== old);
      if (other)
        zoom(next.distanceTo(other) / Math.max(1, old.distanceTo(other)));
      else if (!view.studio)
        events.change(
          { rotation: view.config.rotation + (next.x - old.x) * 0.5 },
          'rotate',
        );
    }
    pointers.set(e.pointerId, next);
  }
  function end(e?: PointerEvent) {
    if (e && view.studio && drag < 0 && pointers.has(e.pointerId)) {
      pointers.delete(e.pointerId);
      if (pointers.size) return;
    }
    pointers.clear();
    drag = -1;
    orbit.enabled = view.studio;
    events.end();
  }
  let wheelTimer: number;
  function wheel(e: WheelEvent) {
    if (!view.studio || inPreview(e)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      zoom(Math.exp(-e.deltaY * 0.001));
      clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(events.end, 200);
    }
  }
  const controller = new AbortController();
  const opts = { signal: controller.signal, capture: true };
  canvas.addEventListener('pointerdown', down, opts);
  canvas.addEventListener('pointermove', move, opts);
  canvas.addEventListener('pointerup', end, opts);
  canvas.addEventListener('pointercancel', end, opts);
  canvas.addEventListener('wheel', wheel, { ...opts, passive: false });
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      events.error('Graphics interrupted. Waiting for recovery…');
    },
    opts,
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      events.error('');
      invalidate();
    },
    opts,
  );
  return {
    replace,
    poseImages(poses: Pose[]) {
      if (!applyPose) return [];
      const base = initial();
      base.subject = armed ? longinus : rei;
      base.camera.ratio = '4:5';
      base.rotation = -18;
      let changed = false;
      try {
        return poses.map((pose) => {
          const cached = thumbnails.get(pose);
          if (cached) return cached;
          changed = true;
          configure({
            ...applyPreset(base, presets[1]),
            [armed ? 'longinusPose' : 'pose']: pose,
          });
          capture(160, 200);
          const url = canvas.toDataURL('image/webp', 0.86);
          thumbnails.set(pose, url);
          return url;
        });
      } finally {
        if (changed) {
          configure(view.config);
          resize();
        }
      }
    },
    reachable(pose: Pose) {
      if (!applyPose || !currentPose) return false;
      const ok = applyPose(pose);
      applyPose(currentPose);
      return ok;
    },
    dragJoint(key: Control, options: Options) {
      if (model && applyPose && currentPose)
        return startDrag(model, camera, canvas, currentPose, key, options);
    },
    update(next: View) {
      const switched =
        next.studio !== view.studio || (view.preview && !next.preview);
      view = next;
      if (switched) end();
      configure(view.config);
      invalidate();
    },
    reset: () => orbit.reset(),
    async exportPNG() {
      const [w, h] = dimensions(view.config.camera.ratio);
      try {
        capture(w, h);
        return await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((blob) =>
            blob ? resolve(blob) : reject(Error('PNG export failed')),
          ),
        );
      } finally {
        resize();
      }
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(frame);
      clearTimeout(wheelTimer);
      controller.abort();
      observer.disconnect();
      orbit.dispose();
      if (model) dispose(model);
      for (const l of lamps) l.dispose();
      grid.dispose();
      limbo.dispose();
      bg.map.dispose();
      renderer.dispose();
    },
  };
}
