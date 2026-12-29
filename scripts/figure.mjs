// Static studio figurines. Author in the 700 × 980 reference's coordinates:
// X right, Y down, Z toward the camera. Convert to metres at export.
import { writeFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { relaxedArms } from './relaxed.mjs';

const white = 0xf7f8fb,
  pearl = 0xdce4ee,
  ink = 0x252d54,
  seam = 0x657087;
const red = 0xc71d3b,
  gold = 0xf6b053,
  green = 0x087451,
  skin = 0xffdfd2;
const { sin, cos, PI, sqrt, exp } = Math;
const mix = T.MathUtils.lerp;
const point = ([x, y, z]) => new T.Vector3(x, -y, z);

// Interpolate centers and radii together, through non-uniformly spaced rings.
function sample(rows, u) {
  const p = Math.max(0, Math.min(1, u)) * (rows.length - 1);
  const i = Math.min(Math.floor(p), rows.length - 2);
  const t = p - i;
  return rows[i].map((b, k) => {
    const a = (rows[i - 1] ?? rows[i])[k],
      c = rows[i + 1][k],
      d = (rows[i + 2] ?? rows[i + 1])[k];
    return (
      b +
      t *
        0.5 *
        (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
    );
  });
}

function figure(armed) {
  const parts = new Map();
  let part = 'Suit';
  function add(color, g) {
    g.deleteAttribute('uv');
    const rgb = new T.Color(color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    if (!parts.has(part)) parts.set(part, []);
    parts.get(part).push(g);
  }
  function oval(color, x, y, z, w, h, d, angle = 0) {
    add(
      color,
      new T.SphereGeometry(1, 24, 16)
        .scale(w, h, d)
        .rotateZ(-angle)
        .translate(x, -y, z),
    );
  }
  function line(color, r, ...points) {
    const path = new T.CatmullRomCurve3(points.map(point));
    add(color, new T.TubeGeometry(path, points.length * 4, r, 8, false));
  }
  // Parametric patches share vertices along the seam when wrapped.
  function surface(color, cols, rows, at, wrap = false) {
    const positions = [],
      indices = [];
    const stride = wrap ? cols : cols + 1;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < stride; i++) {
        const [x, y, z] = at(i / cols, j / rows);
        positions.push(x, -y, z);
        if (j && i < cols) {
          const a = j * stride + i,
            b = j * stride + ((i + 1) % stride);
          indices.push(a - stride, a, b - stride, b - stride, a, b);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    add(color, g);
  }
  // Each section is [x,y,z,half width,half depth]. Return a sampler so
  // piping and inlaid panels follow exactly the same surface as the shell.
  function shell(color, sections, cols = 40) {
    function at(a, t, lift = 0) {
      const [x, y, z, w, d] = sample(sections, t);
      return [
        x + (Math.max(0.04, w) + lift) * sin(a),
        y,
        z + (Math.max(0.04, d) + lift) * cos(a),
      ];
    }
    surface(
      color,
      cols,
      5 * (sections.length - 1),
      (u, v) => at(2 * PI * u, v),
      true,
    );
    return at;
  }
  // Cross sections perpendicular to a limb's axis, tapering toward the wrist.
  function limb(color, start, end, radii) {
    const [x, y, z] = start;
    const dx = end[0] - x,
      dy = end[1] - y,
      dz = end[2] - z;
    const xy = Math.hypot(dx, dy),
      len = Math.hypot(xy, dz);
    surface(
      color,
      28,
      24,
      (u, t) => {
        const [r] = sample(radii, t);
        const a = 2 * PI * u,
          b = r * sin(a),
          c = r * cos(a);
        return [
          x + t * dx + (dy * b - (dx * dz * c) / len) / xy,
          y + t * dy - (dx * b + (dy * dz * c) / len) / xy,
          z + t * dz + (c * xy) / len,
        ];
      },
      true,
    );
  }
  function strip(color, at, rows) {
    surface(color, 12, 24, (u, v) => {
      const [left, right, t1, t2] = sample(rows, v);
      return at(
        mix(left, right, u),
        mix(t1, t2, u),
        color === green ? 0.75 : 0.34,
      );
    });
  }

  // One uninterrupted white shell, with the shoulder line tipped to the right.
  const torso = shell(
    white,
    [
      [306, 435, 0, 12, 12],
      [304, 440, 0, 28, 17],
      [303, 445, 0, 40, 19],
      [302, 454, 0, 44, 22],
      [301, 465, 1, 40, 24],
      [299, 480, 3, 39, 27],
      [297, 495, 2, 35, 24],
      [295, 511, 0, 29, 21],
      [294, 532, -1, 24, 18],
      [295, 548, -2, 26, 20],
      [299, 567, -2, 36, 25],
      [303, 584, -2, 42, 28],
      [304, 595, -2, 40, 25],
      [304, 602, -2, 26, 16],
      [303, 610, -2, 3, 3],
    ],
    64,
  );
  shell(skin, [
    [311, 407, 0, 14, 13],
    [307, 425, 0, 13, 12],
    [304, 443, 0, 14, 14],
  ]);
  shell(red, [
    [307, 425, 0, 13.4, 13],
    [306, 429, 0, 14.5, 14],
    [305, 434, 0, 16, 15],
    [304, 438, 0, 17, 16],
  ]);
  shell(white, [
    [306, 429, 0, 15.2, 14.7],
    [305.4, 432, 0, 16.2, 15.4],
    [305, 434, 0, 16.7, 15.8],
  ]);
  oval(red, 305, 434, 15, 5, 3.7, 1.7);
  oval(pearl, 305, 434, 16.5, 2.6, 1.6, 1);
  line(
    seam,
    0.48,
    ...Array.from({ length: 23 }, (_, i) =>
      torso(-0.2, 0.44 + i * 0.018, 0.25),
    ),
  );
  // Interpolate in surface coordinates to keep piping on the shell even
  // where the waist curves sharply between the design landmarks.
  function piping(side, rows, back = false) {
    const points = Array.from({ length: 33 }, (_, i) => {
      const [a, t] = sample(rows, i / 32);
      return torso((back ? PI : 0) + side * a, t, 0.35);
    });
    line(seam, 0.43, ...points);
  }
  for (const s of [-1, 1]) {
    // Clavicle fasteners, small 00 insignia, and green rib inserts.
    part = 'Panels';
    const band = (color, rows) =>
      strip(
        color,
        torso,
        s > 0 ? rows : rows.map(([a, b, c, d]) => [-b, -a, d, c]),
      );
    band(ink, [
      [0.56, 1.16, 0.08, 0.11],
      [0.74, 1.35, 0.19, 0.22],
      [1.03, 1.65, 0.28, 0.29],
      [0.97, 1.82, 0.39, 0.38],
      [0.68, 1.75, 0.49, 0.47],
      [0.59, 1.41, 0.54, 0.52],
    ]);
    band(green, [
      [0.24, 0.75, 0.49, 0.47],
      [0.25, 0.67, 0.535, 0.52],
    ]);
    part = 'Fittings';
    surface(gold, 8, 12, (u, v) =>
      torso(
        s * (0.65 + 0.23 * (s > 0 ? u : 1 - u) + v * 0.19),
        0.091 + v * 0.115,
        0.85,
      ),
    );
    part = 'Suit';
    const digit = Array.from({ length: 25 }, (_, i) => {
      const a = (i * PI) / 12;
      const y = 461 + 4.6 * sin(a);
      return [
        298 + 3.3 * s + 2.35 * cos(a) - 0.17 * (y - 461),
        y,
        24.7 + 0.22 * (y - 461),
      ];
    });
    line(ink, 0.57, ...digit);
    piping(s, [
      [0.42, 0.54],
      [0.52, 0.61],
      [0.61, 0.68],
      [0.42, 0.78],
      [0.13, 0.94],
    ]);
    piping(s, [
      [0.1, 0.06],
      [0.19, 0.14],
      [0.42, 0.18],
      [0.7, 0.2],
    ]);
    piping(
      s,
      [
        [0.53, 0.1],
        [0.36, 0.25],
        [0.36, 0.48],
        [0.51, 0.64],
        [0.85, 0.78],
      ],
      true,
    );
  }

  part = 'Fittings';
  oval(ink, 302, 459, -21, 10, 14, 3);
  oval(pearl, 302, 459, -23, 8, 12, 2);
  oval(red, 302, 456, -25, 4, 4, 1);
  oval(ink, 291, 492, 27, 7.6, 8.6, 3.5);
  oval(red, 291, 492, 29.4, 5.8, 6.4, 3);
  oval(pearl, 289, 490, 32, 1.6, 1.7, 0.6);
  part = 'Suit';
  if (!armed) {
    relaxedArms({
      surface,
      sample,
      oval,
      line,
      white,
      pearl,
      ink,
      gold,
      seam,
      gloves: () => {
        part = 'Gloves';
      },
    });
  } else
    for (const s of [-1, 1]) {
      const front = s > 0;
      const shoulder = [303 + s * 39, 458 + 3 * s, 0];
      const elbow = front ? [360, 532, 5] : [247, 509, 17];
      const wrist = front ? [322, 553, 44] : [317, 481, 48];
      oval(white, ...shoulder, 14, 15, 15);
      const sleeve = shoulder.map((v, i) => mix(v, elbow[i], 0.4));
      limb(ink, sleeve, elbow, [[12.8], [12.2], [11.1], [10.6], [10.9]]);
      oval(ink, ...elbow, 11, 11, 11);
      limb(white, shoulder, sleeve, [[14.5], [14.6], [14.1], [13.6], [12.8]]);
      limb(white, elbow, wrist, [[10.7], [11.6], [10], [8.2], [7.5]]);
      oval(white, ...elbow, 10.7, 10.8, 10.9);
      const cuff = elbow.map((v, i) => mix(v, wrist[i], 0.91));
      limb(gold, cuff, wrist, [[8.6], [8.4], [8.1]]);
      part = 'Gloves';
      oval(white, ...wrist, 7.95, 7.95, 7.95);
      if (!front) {
        oval(white, 330, 474, 54, 17, 9, 7.6, -0.51);
        oval(pearl, 332, 473, 61, 6.8, 3.5, 1.7, -0.51);
        for (let j = 0; j < 4; j++) {
          const y = 459 + j * 4.6,
            x = shaftX(y);
          line(
            white,
            2.35,
            [x - 13, y + 6, 59],
            [x, y, 58],
            [x + 5, y - 1, 52],
            [x + 4, y, 45],
          );
          oval(white, x + 4, y, 45, 2.3, 2.3, 2.3);
        }
        line(white, 3.1, [320, 477, 47], [331, 464, 45], [344, 460, 44]);
      } else {
        oval(white, 311, 563, 50, 8.8, 18, 7.9, 0.76);
        oval(white, 305, 567, 54, 10.5, 18, 8.4, 0.76);
        oval(pearl, 306, 566, 61, 5.1, 8, 1.4, 0.76);
        for (let j = 0; j < 4; j++) {
          const x = 290 + 5 * j,
            y = 593 - [8, 2, 0, 4][j];
          line(white, 2.4, [x + 6, 574, 56], [x, 581, 57], [x - 2, y, 50]);
          oval(white, x - 2, y, 50, 2.4, 2.4, 2.4);
        }
        line(white, 3, [310, 561, 50], [295, 563, 45], [285, 574, 45]);
      }
      part = 'Suit';
    }

  for (const s of [-1, 1]) {
    part = 'Legs';
    const front = s > 0;
    const knee = armed ? (front ? 319 : 301) : front ? 304 : 288;
    const ankle = armed ? (front ? 317 : 330) : front ? 309 : 319;
    const depth = s * 19,
      heel = !front ? 38 : 0;
    const leg = shell(white, [
      [304 + s * 20, 561, -2, 5, 6],
      [304 + s * 20, 580, -2, 20, 22],
      [304 + s * 21, 602, depth * 0.24, 23.4, 26],
      [304 + s * 21, 626, depth * 0.56, 23, 26],
      [armed ? 304 + s * 20 : 298 + s * 17, 653, depth * 0.8, 20, 23],
      [knee + 3 * s, 681, depth, 16, 18],
      [knee, 705, depth + 3, 13, 15],
      [knee, 720, depth + 3, 13.6, 14.9],
      [mix(knee, ankle, 0.22) + 4, 746, depth - 2, 14.8, 16],
      [mix(knee, ankle, 0.52) + s * 2 + 5, 774, depth - 5, 15, 17],
      [mix(knee, ankle, 0.79) + 2, 810 - heel * 0.4, depth - 7, 11.8, 13],
      [ankle, 850 - heel * 0.75, depth - 6, 9.6, 10.7],
      [ankle, 891 - heel, depth - 5, 10.1, 11],
    ]);
    // Swept outer thigh bands and the fine, angular knee seams.
    for (const t of [0.19, 0.282]) {
      if (armed && !front) continue;
      const a = s > 0 ? 0.16 : -2.8,
        b = s > 0 ? 2.8 : -0.16;
      const l = s > 0 ? t + 0.106 : t - 0.107,
        r = s > 0 ? t - 0.107 : t + 0.106;
      strip(ink, leg, [
        [a, b, l, r],
        [a, b, l + 0.033, r + 0.033],
      ]);
    }
    for (const side of [-1, 1]) {
      line(
        seam,
        0.39,
        ...[
          [0.31, 0.404],
          [0.28, 0.461],
          [0.13, 0.514],
          [0.42, 0.594],
          [0.93, 0.68],
        ].map(([a, v]) => leg(a * side, v, 0.23)),
      );
    }
    line(
      ink,
      0.92,
      leg(-0.32, 0.404, 0.3),
      leg(0, 0.404, 0.3),
      leg(0.32, 0.404, 0.3),
    );
    part = front ? 'Boot_L' : 'Boot_R';
    const y = 935 - heel,
      x = ankle + (armed ? (front ? -3 : 4) : front ? -7 : -2);
    if (!armed) {
      const boot = shell(white, [
        [ankle, y - 54, depth - 5, 9.8, 10.8],
        [ankle, y - 43, depth - 5, 10.3, 11.3],
        [ankle - 1, y - 32, depth, 11, 16],
        [x + 2, y - 22, depth + 8, 11.6, 22],
        [x, y - 12, depth + 16, 11.2, 24],
        [x - 2, y - 6, depth + 19, 10, 22],
        [x - 4, y - 3, depth + 20, 8, 19],
      ]);
      strip(ink, boot, [
        [0.62, 2.65, 0.18, 0.04],
        [0.96, 2.76, 0.55, 0.51],
        [0.12, 2.84, 0.95, 0.91],
      ]);
      shell(ink, [
        [x - 2, y - 7, depth + 19, 10.5, 22.5],
        [x - 3, y - 4, depth + 19, 10, 22],
        [x - 4, y - 1, depth + 19, 8, 19],
        [x - 4, y, depth + 19, 0.1, 0.1],
      ]);
      continue;
    }
    shell(white, [
      [ankle, y - 55, depth - 5, 10, 11],
      [ankle, y - 40, depth - 4, 10.6, 12],
      [ankle, y - 28, depth, 11.2, 16],
      [x, y - 15, depth + 10, 13, 26],
      [x, y - 6, depth + 13, 13.8, 30],
      [x, y - 3, depth + 13, 13.5, 29],
    ]);
    shell(ink, [
      [x, y - 6, depth + 13, 13.9, 30.2],
      [x, y - 2, depth + 13, 14, 30],
      [x, y, depth + 13, 13, 29],
      [x, y + 0.1, depth + 13, 0.1, 0.1],
    ]);
  }

  function shaftX(y) {
    return 147 + (861 - y) * 0.495;
  }
  if (armed) {
    part = 'Longinus';
    for (const s of [-1, 1]) {
      const rows = Array.from({ length: 261 }, (_, i) => {
        const y = 384 + (477 * i) / 260,
          twist = (y - 384) * 0.139 + Math.max(0, y - 435) * 0.121;
        const r =
          (2.62 + 2.7 * Math.max(0, 1 - i / 34)) * Math.min(1, (260 - i) / 16);
        return [
          shaftX(y) + s * r * cos(twist),
          y,
          49 + s * r * sin(twist),
          r,
          r,
        ];
      });
      const blade =
        s < 0
          ? [
              [528, 41, 49, 0.05, 0.05],
              [495, 103, 49, 3.6, 2],
              [440, 222, 49, 5, 2.8],
              [396, 299, 49, 5.6, 3],
              [378, 329, 49, 7.2, 4],
              [380, 349, 49, 4.9, 3],
              [386, 370, 49, 4.4, 4],
              [381, 378, 49, 5, 5],
            ]
          : [
              [570, 61, 49, 0.05, 0.05],
              [544, 117, 49, 3.7, 2],
              [483, 241, 49, 5.2, 2.8],
              [442, 324, 49, 5.8, 3],
              [433, 354, 49, 7, 4],
              [426, 360, 49, 12, 4],
              [406, 365, 49, 18, 4],
              [388, 370, 49, 11, 4],
              [387, 376, 49, 6, 4],
            ];
      shell(0xb50d32, [...blade, ...rows.slice(0, 3)], 12);
      surface(
        0xb50d32,
        12,
        260,
        (u, v) => {
          const [x, y, z, r] = rows[Math.round(v * 260)];
          return [
            x + Math.max(0.05, r) * sin(u * 2 * PI),
            y,
            z + Math.max(0.05, r) * cos(u * 2 * PI),
          ];
        },
        true,
      );
    }
  }

  sculptHead();
  function sculptHead() {
    part = 'Face';
    const profile = [
      [319, 359, -2, 2, 2],
      [319, 369, -2, 23, 22],
      [319, 384, 0, 31, 29],
      [319, 396, 0, 30.4, 29.6],
      [319, 406, 1, 28.6, 27],
      [319, 415, 3, 23, 22.5],
      [319, 423, 7, 13.5, 14],
      [319, 427, 11, 6, 7],
      [319, 428, 13, 0.3, 1],
    ];
    const contours = Array.from({ length: 73 }, (_, i) =>
      sample(profile, i / 72),
    );
    function face(x, y) {
      let i = 1;
      while (i < contours.length - 1 && contours[i][1] < y) i++;
      const a = contours[i - 1],
        b = contours[i];
      const t = (y - a[1]) / (b[1] - a[1]);
      const d = x - 319;
      const nose = 2.6 * exp(-((d / 3.3) ** 2) - ((y - 407) / 5.6) ** 2);
      const eyes =
        0.64 * exp(-(((Math.abs(d) - 13) / 8) ** 2) - ((y - 398) / 5) ** 2);
      return (
        mix(a[2], b[2], t) +
        mix(a[4], b[4], t) *
          sqrt(Math.max(0, 1 - (d / mix(a[3], b[3], t)) ** 2)) +
        nose -
        eyes
      );
    }
    surface(
      skin,
      80,
      72,
      (u, v) => {
        const [cx, y, z, w, d] = sample(profile, v);
        const a = 2 * PI * u,
          x = cx + w * sin(a);
        return [x, y, cos(a) > 0 ? face(x, y) : z + d * cos(a)];
      },
      true,
    );
    function detail(color, width, xy, lift = 0.3) {
      line(color, width, ...xy.map(([x, y]) => [x, y, face(x, y) + lift]));
    }
    detail(0xa16b69, 0.29, [
      [314.6, 415],
      [317, 414.9],
      [319, 415.2],
      [321, 414.95],
      [323.4, 415],
    ]);
    oval(0xffc1b6, 319, 416.3, face(319, 416.3), 2.6, 0.44, 0.31);
    part = 'Eyes';
    for (const s of [-1, 1]) {
      const cx = 319 + s * 12.75;
      const lid = (u) =>
        397.4 + 0.85 * (s < 0 ? u : 1 - u) - 2.85 * sin(PI * u);
      const eyeX = (u) => cx + 16 * (u - 0.5);
      surface(0xfff6f3, 32, 10, (u, v) => {
        const x = eyeX(u),
          y = lid(u) + 7.65 * sin(PI * u) ** 0.78 * v;
        return [x, y, face(x, y) + 0.5];
      });
      function iris(color, x, y, w, h, lift) {
        surface(color, 24, 12, (u, v) => {
          const px = x + w * (2 * u - 1),
            py = y + h * (2 * v - 1) * sqrt(4 * u * (1 - u));
          return [px, py, face(px, py) + lift];
        });
      }
      iris(0x3d1a2a, cx, 398.5, 3.9, 3.8, 0.69);
      iris(0xa6233a, cx, 398.8, 3.42, 3.12, 0.84);
      iris(0xe46358, cx, 400.45, 2.65, 1.18, 0.97);
      iris(0x251b30, cx, 397.85, 1.87, 2.53, 1.11);
      iris(white, cx - 1.7, 397.1, 0.8, 0.75, 1.3);
      iris(0xffd6c3, cx + 1.9, 399.7, 0.37, 0.36, 1.3);
      detail(
        0x322338,
        0.75,
        Array.from({ length: 13 }, (_, i) => [eyeX(i / 12), lid(i / 12)]),
        1.12,
      );
      detail(
        0x322338,
        0.47,
        [
          [cx + s * 5, 396.2],
          [cx + s * 8, 397.2],
          [cx + s * 10, 396.1],
        ],
        1,
      );
      detail(
        0x865564,
        0.25,
        [
          [cx + s * 7.8, 397],
          [cx + s * 6, 399.5],
          [cx + s * 3.4, 401.5],
        ],
        0.65,
      );
      detail(
        0x58718b,
        0.55,
        [
          [cx - 7 * s, 389.7],
          [cx, 388],
          [cx + 7 * s, 389],
        ],
        0.6,
      );
    }

    part = 'Hair';
    oval(0x40598b, 319, 393, -9, 34, 33, 26);
    oval(0x799bca, 319, 381, -3, 35, 28, 31);
    // A rounded bob with an underlayer and finer tapered strands at the cheeks.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 14; i++) {
        const a = i * 0.15 - 0.39,
          x = s * cos(a),
          z = -sin(a);
        const length = 422 + 5 * sin(2 * i + s) + 2 * z;
        shell(
          [0x658cc7, 0x7d9dd0, 0x597ab4][i % 3],
          [
            [321 + 8 * x, 354, 11 * z, 2, 2],
            [320 + 24 * x, 364, 26 * z, 5.5, 5.5],
            [319 + 33 * x, 381, 35 * z, 6, 6],
            [319 + 32 * x, 399, 36 * z, 5, 5],
            [319 + (22 + 4 * sin(i)) * x, length, 26 * z + 2, 0.08, 0.08],
          ],
          14,
        );
      }
      for (let i = 0; i < 4; i++) {
        const x = 319 + s * (27 + i * 2.2);
        shell(
          [0x6387bd, 0x91b4e4, 0x769cd2, 0x5479ac][i],
          [
            [319 + s * 17, 362, 17, 2, 1],
            [x, 378, 23 - i, 4, 3],
            [x + s * 2, 395, 21 - i, 4.5, 3],
            [x - s * 3, 404 + i, 21 - i, 2.8, 2],
            [x - s * (11 - i), 412 + i * 4 + s, 19, 0.05, 0.05],
          ],
          12,
        );
      }
    }
    // Each fringe lock has its own parting, sweep, tip and thickness.
    for (const [x, tip, end, w, color] of [
      [-26, -31, 400, 4, 0x5478ac],
      [-21, -24, 395, 6, 0x779aca],
      [-17, -12, 391, 6, 0x8fb1df],
      [-10, -16, 394, 5, 0x759bce],
      [-6, -2, 398, 5.8, 0x6387be],
      [2, 5, 393, 6, 0x95b8e2],
      [7, 3, 399, 4.2, 0x80a6d5],
      [12, 17, 390, 6, 0x7094ca],
      [18, 25, 396, 6, 0x89aedb],
      [24, 29, 399, 4, 0x587ab0],
    ]) {
      const z = 34 - 0.016 * x * x;
      shell(
        color,
        [
          [322 + x * 0.28, 354 + 0.004 * x * x, 4, 2, 1.6],
          [321 + x * 0.65, 362, z * 0.64, w, 3],
          [319 + x, 376, z * 0.96, w, 3.2],
          [319 + mix(x, tip, 0.25), 385, z, w * 0.7, 2.6],
          [319 + tip, end, 32 - 0.014 * tip * tip, 0.08, 0.08],
        ],
        16,
      );
      // Fine secondary locks break up the broad silhouette of the bangs.
      const side = x < 0 ? -1 : 1;
      shell(
        0x9cbde6,
        [
          [321 + x * 0.55, 361, z * 0.55, 0.1, 0.1],
          [319 + x * 0.88, 371, z * 0.91 + 2, 1.3, 0.9],
          [319 + x + side * w * 0.29, 381, z + 2.7, 1.6, 0.85],
          [319 + mix(x, tip, 0.5) + side * w * 0.44, 388, z + 1.8, 0.9, 0.55],
          [319 + tip + side * 2, end - 1, 32.5 - 0.014 * tip * tip, 0.05, 0.05],
        ],
        10,
      );
    }
    part = 'Interface';
    for (const s of [-1, 1]) {
      const x = 319 + s * 27;
      oval(ink, x, 371, 23, 5, 10, 3.6, -s * 0.78);
      oval(white, x, 370.5, 24, 4.4, 9.5, 3.4, -s * 0.78);
      oval(ink, x, 371, 27, 2.3, 4.7, 1, -s * 0.78);
      oval(red, x, 371, 27.8, 1.5, 1.9, 0.6, -s * 0.78);
    }
  }

  const body = new T.Group();
  body.name = armed ? 'Rei Ayanami - Longinus' : 'Rei Ayanami';
  for (const [name, list] of parts) {
    const g = mergeGeometries(list);
    if (!g.attributes.position.array.every(Number.isFinite))
      throw Error(`Invalid vertices in ${name}`);
    const head = ['Face', 'Eyes', 'Hair', 'Interface'].includes(name);
    const unit = 0.00278;
    if (head) g.translate(-319, 393, 0);
    else g.translate(-305, 935, 0);
    g.scale(unit, unit, unit);
    const normals = g.attributes.normal;
    for (let i = 0; i < normals.count; i++) {
      if (!normals.getX(i) && !normals.getY(i) && !normals.getZ(i))
        normals.setXYZ(i, 0, 1, 0);
    }
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness:
        { Longinus: 0.24, Fittings: 0.28, Panels: 0.46, Gloves: 0.5 }[name] ??
        0.36,
      metalness: name === 'Longinus' || name === 'Fittings' ? 0.27 : 0,
    });
    const mesh = new T.Mesh(g, material);
    if (head) {
      mesh.position.set((armed ? 14 : 9) * unit, 542 * unit, 0);
      mesh.rotation.z = armed ? -0.32 : 0.13;
      if (!armed) mesh.rotation.y = -0.14;
    }
    mesh.name = name;
    body.add(mesh);
  }
  return body;
}

// GLTFExporter uses this browser interface for binary blob reads.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
for (const armed of [false, true]) {
  const glb = await new GLTFExporter().parseAsync(figure(armed), {
    binary: true,
  });
  await writeFile(
    new URL(
      `../public/models/rei${armed ? '-longinus' : ''}.glb`,
      import.meta.url,
    ),
    new Uint8Array(glb),
  );
}
