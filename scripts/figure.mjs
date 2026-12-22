// Static studio figurine. Coordinates below are sculpting units, Y up, +Z forward.
import { writeFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const white = 0xf3f5f9,
  pearl = 0xd4dfec,
  ink = 0x141927,
  seam = 0x485367;
const red = 0xd62327,
  green = 0xb5ec41,
  orange = 0xff7424,
  skin = 0xffdeca;
const blue = 0x83bce3,
  lightBlue = 0x9fd5f1,
  darkBlue = 0x497ba6;
const body = new T.Group();
body.name = 'Rei Ayanami - White plugsuit';
const parts = new Map();
let part = 'Suit';
function add(color, g) {
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const rgb = new T.Color(color);
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) rgb.toArray(colors, i * 3);
  g.setAttribute('color', new T.BufferAttribute(colors, 3));
  if (!parts.has(part)) parts.set(part, []);
  parts.get(part).push(g);
}
function oval(c, x, y, z, w, h, d, tilt = 0) {
  add(
    c,
    new T.SphereGeometry(1, 20, 14)
      .scale(w, h, d)
      .rotateZ(tilt)
      .translate(x, y, z),
  );
}
function line(c, r, ...pts) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)));
  add(c, new T.TubeGeometry(curve, Math.max(6, pts.length * 3), r, 8, false));
}
// Horizontal elliptical cross sections from bottom to top: y, radius X/Z, center X/Z.
function loft(c, rows, steps = 32, sculpt) {
  const vertices = [],
    indices = [];
  for (const [j, [y, w, d, x = 0, z = 0]] of rows.entries()) {
    for (let i = 0; i < steps; i++) {
      const theta = (i * 2 * Math.PI) / steps;
      const p = [x + w * Math.sin(theta), y, z + d * Math.cos(theta)];
      vertices.push(...(sculpt ? sculpt(...p, theta) : p));
      const a = j * steps + i,
        b = j * steps + ((i + 1) % steps);
      if (j) indices.push(a - steps, b - steps, a, a, b - steps, b);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  add(c, g);
}
function band(c, y, w, d, x = 0, z = 0, h = 0.04) {
  loft(c, [
    [y - h, w * 0.97, d * 0.97, x, z],
    [y - h * 0.8, w, d, x, z],
    [y + h * 0.8, w, d, x, z],
    [y + h, w * 0.97, d * 0.97, x, z],
  ]);
}

// Joined torso shell, spinal harness and high collar.
loft(white, [
  [3.18, 0.1, 0.13],
  [3.23, 0.31, 0.23],
  [3.4, 0.51, 0.32],
  [3.6, 0.56, 0.35],
  [3.8, 0.53, 0.34],
  [4.05, 0.46, 0.31],
  [4.28, 0.425, 0.29],
  [4.5, 0.445, 0.31],
  [4.79, 0.52, 0.35],
  [5.07, 0.6, 0.4],
  [5.24, 0.62, 0.37],
  [5.44, 0.67, 0.3],
  [5.53, 0.59, 0.27],
  [5.63, 0.29, 0.23],
  [5.66, 0.18, 0.17],
]);
loft(ink, [
  [5.47, 0.37, 0.28],
  [5.61, 0.31, 0.26],
  [5.69, 0.244, 0.217],
  [5.83, 0.225, 0.21],
]);
band(red, 5.79, 0.233, 0.218, 0, 0, 0.023);
loft(skin, [
  [5.8, 0.193, 0.186],
  [5.99, 0.177, 0.18],
  [6.2, 0.226, 0.23],
]);
oval(ink, 0, 5.43, 0.3, 0.196, 0.15, 0.086);
oval(seam, 0, 5.43, 0.37, 0.128, 0.115, 0.044);
oval(red, 0, 5.43, 0.393, 0.102, 0.099, 0.049);
oval(ink, 0, 4.66, 0.318, 0.122, 0.116, 0.051);
oval(white, 0, 4.66, 0.354, 0.078, 0.074, 0.03);
oval(orange, 0, 4.66, 0.379, 0.041, 0.04, 0.019);
oval(ink, 0, 5.15, -0.34, 0.29, 0.47, 0.135);
oval(pearl, 0, 5.2, -0.415, 0.207, 0.356, 0.104);
band(ink, 3.98, 0.487, 0.332, 0, 0, 0.055);
band(pearl, 4, 0.49, 0.337, 0, 0, 0.027);
for (const s of [-1, 1]) {
  part = 'Suit';
  const m = (x, y, z) => [s * x, y, z];
  // Chest piping, identification digits and abdominal panels.
  line(
    ink,
    0.045,
    m(0.135, 5.448, 0.327),
    m(0.31, 5.42, 0.275),
    m(0.53, 5.49, 0.184),
    m(0.65, 5.52, 0.15),
  );
  line(
    green,
    0.024,
    m(0.218, 5.453, 0.33),
    m(0.35, 5.455, 0.284),
    m(0.48, 5.498, 0.221),
  );
  line(
    ink,
    0.023,
    m(0.09, 4.68, 0.323),
    m(0.335, 4.77, 0.271),
    m(0.498, 4.95, 0.198),
    m(0.57, 5.12, 0.127),
  );
  line(
    seam,
    0.013,
    m(0.09, 4.6, 0.312),
    m(0.28, 4.4, 0.233),
    m(0.334, 4.1, 0.218),
    m(0.3, 3.99, 0.252),
  );
  line(
    seam,
    0.012,
    m(0.08, 3.35, 0.302),
    m(0.23, 3.61, 0.33),
    m(0.426, 3.77, 0.207),
    m(0.5, 3.82, 0.108),
  );
  oval(ink, s * 0.447, 4.43, 0, 0.06, 0.34, 0.155, -s * 0.051);
  oval(orange, s * 0.465, 4.44, 0.079, 0.041, 0.215, 0.07, -s * 0.05);
  oval(ink, s * 0.475, 3.97, 0.018, 0.09, 0.128, 0.17);
  oval(green, s * 0.51, 3.98, 0.096, 0.051, 0.067, 0.096);
  const digit = Array.from({ length: 13 }, (_, i) =>
    m(
      0.052 + 0.034 * Math.cos((i * Math.PI) / 6),
      5.168 + 0.068 * Math.sin((i * Math.PI) / 6),
      0.397,
    ),
  );
  line(ink, 0.012, ...digit);
  for (let j = 0; j < 3; j++)
    line(
      ink,
      0.015,
      m(0.025, 5.06 - j * 0.073, -0.515),
      m(0.15, 5.06 - j * 0.073, -0.48),
    );
  // Shoulder housings, elbows, forearms and articulated gloves.
  loft(white, [
    [4.32, 0.12, 0.123, s * 0.85, -0.02],
    [4.52, 0.16, 0.167, s * 0.825],
    [4.88, 0.183, 0.188, s * 0.77],
    [5.18, 0.199, 0.21, s * 0.687],
    [5.39, 0.19, 0.19, s * 0.65],
    [5.5, 0.08, 0.08, s * 0.62],
  ]);
  oval(ink, s * 0.68, 5.365, 0, 0.248, 0.229, 0.26, -s * 0.23);
  oval(white, s * 0.706, 5.41, 0.008, 0.248, 0.225, 0.258, -s * 0.27);
  oval(ink, s * 0.817, 5.413, 0.21, 0.092, 0.068, 0.044, -s * 0.28);
  oval(green, s * 0.825, 5.419, 0.238, 0.064, 0.038, 0.028, -s * 0.28);
  line(
    red,
    0.018,
    m(0.666, 5.424, 0.264),
    m(0.712, 5.54, 0.214),
    m(0.75, 5.616, 0.086),
    m(0.75, 5.63, -0.06),
  );
  band(ink, 4.89, 0.198, 0.2, s * 0.77, 0, 0.036);
  oval(ink, s * 0.845, 4.345, -0.01, 0.152, 0.17, 0.164);
  oval(pearl, s * 0.945, 4.341, -0.012, 0.089, 0.126, 0.115);
  loft(white, [
    [3.47, 0.098, 0.105, s * 0.979, 0.129],
    [3.63, 0.11, 0.118, s * 0.958, 0.107],
    [3.97, 0.159, 0.166, s * 0.922, 0.054],
    [4.135, 0.174, 0.18, s * 0.89, 0.018],
    [4.254, 0.158, 0.173, s * 0.863],
    [4.3, 0.13, 0.146, s * 0.855],
  ]);
  band(ink, 3.634, 0.127, 0.133, s * 0.961, 0.108, 0.068);
  band(orange, 3.657, 0.13, 0.135, s * 0.96, 0.105, 0.018);
  line(
    seam,
    0.012,
    m(0.88, 4.254, 0.171),
    m(0.98, 4.12, 0.168),
    m(1.027, 3.928, 0.187),
    m(1.025, 3.704, 0.197),
  );
  oval(white, s * 0.984, 3.358, 0.143, 0.11, 0.199, 0.136, -s * 0.04);
  for (let i = 0; i < 4; i++) {
    const z = 0.049 + i * 0.061;
    const tip = [3.028, 2.984, 2.975, 3.008][i];
    line(
      pearl,
      0.037,
      m(0.991, 3.285, z),
      m(0.978, 3.135, z + 0.01),
      m(0.94, tip, z + 0.014),
    );
    oval(pearl, s * 0.94, tip, z + 0.014, 0.037, 0.038, 0.038);
  }
  line(
    white,
    0.051,
    m(0.971, 3.427, 0.227),
    m(0.912, 3.302, 0.286),
    m(0.895, 3.198, 0.284),
  );
  oval(white, s * 0.895, 3.198, 0.284, 0.05, 0.052, 0.05);
  // Legs and knee guards.
  loft(white, [
    [1.735, 0.156, 0.165, s * 0.336, 0.035],
    [1.91, 0.18, 0.19, s * 0.331, 0.038],
    [2.22, 0.203, 0.212, s * 0.319, 0.008],
    [2.69, 0.258, 0.263, s * 0.298],
    [3.04, 0.288, 0.304, s * 0.276],
    [3.32, 0.291, 0.312, s * 0.269],
    [3.51, 0.277, 0.284, s * 0.267],
    [3.675, 0.2, 0.195, s * 0.26],
    [3.73, 0.1, 0.1, s * 0.25],
  ]);
  line(
    seam,
    0.012,
    m(0.49, 3.45, 0.199),
    m(0.473, 3.1, 0.226),
    m(0.476, 2.67, 0.182),
    m(0.48, 2.14, 0.132),
    m(0.435, 1.94, 0.19),
  );
  oval(ink, s * 0.341, 1.783, 0.027, 0.18, 0.219, 0.189);
  oval(pearl, s * 0.339, 1.802, 0.148, 0.154, 0.215, 0.104);
  oval(white, s * 0.339, 1.829, 0.203, 0.129, 0.16, 0.068);
  oval(ink, s * 0.48, 1.818, 0.151, 0.053, 0.09, 0.073);
  oval(orange, s * 0.498, 1.83, 0.184, 0.037, 0.055, 0.046);
  loft(white, [
    [0.234, 0.145, 0.165, s * 0.408, -0.028],
    [0.42, 0.126, 0.146, s * 0.394, -0.045],
    [0.66, 0.137, 0.163, s * 0.387, -0.049],
    [1.05, 0.19, 0.209, s * 0.368, -0.062],
    [1.275, 0.203, 0.224, s * 0.356, -0.041],
    [1.5, 0.187, 0.197, s * 0.35, 0.002],
    [1.675, 0.162, 0.167, s * 0.345, 0.029],
    [1.735, 0.14, 0.154, s * 0.34, 0.04],
  ]);
  line(
    seam,
    0.011,
    m(0.443, 1.619, 0.177),
    m(0.475, 1.33, 0.137),
    m(0.476, 1.096, 0.119),
    m(0.448, 0.569, 0.092),
  );
  part = s === 1 ? 'Boot_L' : 'Boot_R';
  band(ink, 0.483, 0.142, 0.16, s * 0.394, -0.043, 0.057);
  band(red, 0.496, 0.146, 0.164, s * 0.394, -0.043, 0.018);
  loft(white, [
    [0.07, 0.173, 0.353, s * 0.424, 0.118],
    [0.132, 0.18, 0.348, s * 0.424, 0.116],
    [0.197, 0.173, 0.31, s * 0.423, 0.089],
    [0.235, 0.162, 0.239, s * 0.419, 0.03],
    [0.302, 0.153, 0.188, s * 0.404, -0.008],
    [0.43, 0.138, 0.165, s * 0.394, -0.046],
  ]);
  loft(ink, [
    [0, 0.001, 0.001, s * 0.424, 0.116],
    [0.002, 0.168, 0.339, s * 0.424, 0.116],
    [0.029, 0.183, 0.356, s * 0.424, 0.116],
    [0.098, 0.181, 0.356, s * 0.424, 0.116],
    [0.111, 0.172, 0.348, s * 0.424, 0.116],
  ]);
  band(red, 0.093, 0.182, 0.357, s * 0.424, 0.116, 0.014);
}

// Soft angular jaw, small nose and recessed eye sockets.
part = 'Face';
const profile = [
  [5.915, 0.014, 0.015, 0, 0.253],
  [5.95, 0.105, 0.129, 0, 0.205],
  [6.02, 0.219, 0.245, 0, 0.132],
  [6.12, 0.308, 0.334, 0, 0.069],
  [6.244, 0.379, 0.395, 0, 0.027],
  [6.388, 0.414, 0.427, 0, 0],
  [6.57, 0.429, 0.438, 0, -0.012],
  [6.731, 0.406, 0.416, 0, -0.02],
  [6.904, 0.31, 0.344, 0, -0.04],
  [7.04, 0.137, 0.17, 0, -0.065],
  [7.066, 0.01, 0.01, 0, -0.065],
];
function shape(y) {
  const i = profile.findIndex((p) => p[0] >= y);
  if (i <= 0) return profile[i === 0 ? 0 : profile.length - 1];
  const a = profile[i - 1],
    b = profile[i];
  return a.map((v, k) => T.MathUtils.lerp(v, b[k], (y - a[0]) / (b[0] - a[0])));
}
function face(x, y) {
  const [, w, d, , z] = shape(y);
  const nose =
    0.068 * Math.exp(-((x / 0.048) ** 2) - ((y - 6.191) / 0.104) ** 2);
  const eye =
    0.017 *
    Math.exp(
      -(((Math.abs(x) - 0.192) / 0.11) ** 2) - ((y - 6.345) / 0.08) ** 2,
    );
  return z + d * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) + nose - eye;
}
loft(
  skin,
  Array.from({ length: 73 }, (_, j) => shape(5.915 + (1.151 * j) / 72)),
  80,
  (x, y, z, a) => [x, y, Math.cos(a) > 0 ? face(x, y) : z],
);
for (const s of [-1, 1])
  oval(skin, s * 0.401, 6.273, -0.003, 0.075, 0.128, 0.067);
const lip = [
  [-0.077, 6.094],
  [-0.035, 6.097],
  [0, 6.095],
  [0.04, 6.098],
  [0.077, 6.095],
];
line(0x8c5457, 0.006, ...lip.map(([x, y]) => [x, y, face(x, y) + 0.004]));
part = 'Eyes';
for (const s of [-1, 1]) {
  const center = 0.184;
  function path(c, r, pts, depth = 0.015) {
    line(c, r, ...pts.map(([x, y]) => [x * s, y, face(x, y) + depth]));
  }
  // Inset almond-shaped sclera with concentric colored irises.
  const lid = [
    [0.068, 6.31],
    [0.117, 6.36],
    [0.185, 6.381],
    [0.252, 6.374],
    [0.299, 6.348],
    [0.329, 6.36],
  ];
  const lower = [
    [0.07, 6.308],
    [0.133, 6.274],
    [0.213, 6.27],
    [0.27, 6.293],
    [0.301, 6.343],
  ];
  function lens(c, x, y, w, h, depth) {
    const g = new T.SphereGeometry(1, 32, 20);
    const v = g.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const px = x + v.getX(i) * w,
        py = y + v.getY(i) * h;
      v.setXYZ(i, s * px, py, face(px, py) + depth + s * v.getZ(i) * 0.003);
    }
    g.computeVertexNormals();
    add(c, g);
  }
  lens(0xfffaf8, center, 6.324, 0.116, 0.055, 0.009);
  lens(0x461622, center, 6.328, 0.059, 0.059, 0.018);
  lens(0xb21532, center, 6.325, 0.052, 0.054, 0.026);
  lens(0xf14941, center, 6.3, 0.041, 0.026, 0.034);
  lens(ink, center, 6.336, 0.026, 0.038, 0.042);
  lens(0xffffff, center - s * 0.024, 6.352, 0.012, 0.011, 0.05);
  path(0x342638, 0.009, lid, 0.024);
  path(0x342638, 0.014, lid.slice(2, 5), 0.024);
  path(0x533241, 0.004, lower, 0.015);
  path(darkBlue, 0.009, [
    [0.081, 6.462],
    [0.175, 6.488],
    [0.255, 6.483],
    [0.301, 6.461],
  ]);
}

// Bob cap and individual curved, tapered locks.
part = 'Hair';
oval(darkBlue, 0, 6.505, -0.189, 0.508, 0.617, 0.381);
oval(blue, 0, 6.705, -0.051, 0.508, 0.481, 0.518);
function lock(c, points) {
  const rows = points.map(([x, y, z, w, d]) => [y, w, d, x, z]).reverse();
  const smooth = [];
  for (let j = 0; j < rows.length - 1; j++) {
    for (let k = 0; k < 5; k++) {
      const t = k / 5;
      smooth.push(
        rows[j].map((b, n) => {
          const a = (rows[j - 1] ?? rows[j])[n],
            d = (rows[j + 2] ?? rows[j + 1])[n],
            v = rows[j + 1][n];
          return (
            b +
            0.5 *
              t *
              (v -
                a +
                t * (2 * a - 5 * b + 4 * v - d + t * (3 * (b - v) + d - a)))
          );
        }),
      );
    }
  }
  loft(c, [...smooth, rows.at(-1)], 20);
}
for (const s of [-1, 1]) {
  for (let i = 0; i < 8; i++) {
    const a = i * 0.232 - 0.26,
      x = s * 0.476 * Math.cos(a),
      z = -0.44 * Math.sin(a) - 0.043;
    lock(i % 2 ? blue : 0x70aeda, [
      [x * 0.62, 7.035, z * 0.55, 0.065, 0.062],
      [x * 0.89, 6.822, z * 0.94, 0.104, 0.12],
      [x, 6.49, z, 0.105, 0.121],
      [x * 0.995, 6.21, z - 0.013, 0.097, 0.111],
      [x * 1.076, 5.92 + 0.073 * Math.cos(i * 4), z + 0.05, 0.001, 0.001],
    ]);
  }
  lock(blue, [
    [0.23 * s, 7.056, 0.113, 0.042, 0.034],
    [0.393 * s, 6.831, 0.227, 0.112, 0.132],
    [0.431 * s, 6.558, 0.259, 0.098, 0.103],
    [0.418 * s, 6.268, 0.242, 0.066, 0.067],
    [0.362 * s, 6.002, 0.242, 0.001, 0.001],
  ]);
  lock(lightBlue, [
    [0.255 * s, 6.992, 0.243, 0.077, 0.069],
    [0.367 * s, 6.783, 0.307, 0.085, 0.098],
    [0.378 * s, 6.53, 0.323, 0.055, 0.072],
    [0.314 * s, 6.232, 0.315, 0.001, 0.001],
  ]);
  lock(blue, [
    [0.078 * s, 7.107, 0.163, 0.075, 0.062],
    [0.178 * s, 6.933, 0.348, 0.153, 0.101],
    [0.26 * s, 6.72, 0.404, 0.124, 0.079],
    [0.301 * s, 6.488, 0.385, 0.053, 0.042],
    [0.334 * s, 6.345, 0.337, 0.001, 0.001],
  ]);
  lock(lightBlue, [
    [0.012 * s, 7.09, 0.196, 0.047, 0.045],
    [0.095 * s, 6.933, 0.392, 0.122, 0.08],
    [0.154 * s, 6.725, 0.455, 0.103, 0.06],
    [0.191 * s, 6.54, 0.448, 0.053, 0.036],
    [0.238 * s, 6.423, 0.396, 0.001, 0.001],
  ]);
  lock(0x79b7df, [
    [0.021 * s, 7.066, 0.183, 0.03, 0.04],
    [0.034 * s, 6.908, 0.408, 0.107, 0.093],
    [0.061 * s, 6.708, 0.475, 0.09, 0.069],
    [0.063 * s, 6.535, 0.486, 0.052, 0.046],
    [0.105 * s, 6.39, 0.441, 0.001, 0.001],
  ]);
}
lock(0x90caed, [
  [0.02, 7.063, 0.233, 0.064, 0.04],
  [0.01, 6.87, 0.46, 0.094, 0.06],
  [-0.021, 6.673, 0.518, 0.064, 0.049],
  [0.008, 6.329, 0.464, 0.001, 0.001],
]);
part = 'Interface';
for (const s of [-1, 1]) {
  oval(ink, 0.366 * s, 7.013, 0.025, 0.128, 0.09, 0.193, -s * 0.68);
  oval(white, 0.384 * s, 7.051, 0.037, 0.123, 0.105, 0.186, -s * 0.68);
  oval(ink, 0.422 * s, 7.064, 0.163, 0.049, 0.029, 0.057, -s * 0.68);
  oval(red, 0.423 * s, 7.072, 0.178, 0.029, 0.018, 0.044, -s * 0.68);
}

for (const [name, list] of parts) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: name === 'Suit' ? 0.38 : 0.64,
  });
  const g = mergeGeometries(list);
  if (!g.attributes.position.array.every(Number.isFinite))
    throw Error(`Invalid vertices in ${name}`);
  g.scale(0.225, 0.225, 0.225);
  const mesh = new T.Mesh(g, mat);
  mesh.name = name;
  body.add(mesh);
}
// GLTFExporter uses this browser interface for binary blob reads.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const glb = await new GLTFExporter().parseAsync(body, { binary: true });
await writeFile(
  new URL('../public/models/rei.glb', import.meta.url),
  new Uint8Array(glb),
);
