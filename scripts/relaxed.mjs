// Rings are [x, y, z, width, depth, angle]. Positive angles turn a
// downward limb toward screen left. Rotate the rings through the bend so
// the sleeve, forearm and wrist all meet on the same cross-section.
export function relaxedArms({
  surface,
  sample,
  oval,
  line,
  white,
  pearl,
  ink,
  gold,
  seam,
  gloves,
}) {
  function sweep(color, rings, cols = 28) {
    surface(
      color,
      cols,
      (rings.length - 1) * 6,
      (u, v) => {
        const [x, y, z, w, d, angle] = sample(rings, v);
        const a = u * Math.PI * 2;
        const r = Math.sin(a) * w;
        return [
          x + r * Math.cos(angle),
          y + r * Math.sin(angle),
          z + d * Math.cos(a),
        ];
      },
      true,
    );
  }

  for (const near of [false, true]) {
    const x = near ? 348 : 270;
    const y = near ? 461 : 457;
    const z = near ? 10 : -12;
    const edge = [x - 3, y + 21, z, 13, 14, 0.19];
    sweep(white, [
      [x - 3, y - 16, z, 0.1, 0.1, 0],
      [x - 2, y - 13, z, 10, 10, 0],
      [x, y - 5, z, 15, 15, 0.04],
      [x, y + 6, z, 15, 16, 0.12],
      edge,
    ]);
    oval(seam, x + 2, y + 10, z + 15, 4.5, 5, 1.6);
    oval(pearl, x + 2, y + 10, z + 16, 3, 3.6, 1.3);
    oval(ink, x + 2, y + 10, z + 17, 1.6, 2, 1);
    if (near) {
      const bend = [331, 535, 36, 10.5, 11, 1.05];
      sweep(ink, [
        edge,
        [341, 501, 14, 11.7, 13, 0.23],
        [337, 520, 26, 10.4, 11, 0.32],
        [335, 529, 32, 10.4, 11, 0.59],
        bend,
      ]);
      const cuff = [282, 546, 46, 7.4, 7.7, 1.55];
      sweep(white, [
        bend,
        [323, 540, 40, 10.8, 11, 1.18],
        [312, 544, 44, 11.3, 11, 1.39],
        [297, 546, 46, 9, 9, 1.54],
        cuff,
      ]);
      sweep(pearl, [
        cuff,
        [280, 546, 46, 9, 9, 1.55],
        [274, 546, 46, 9, 9, 1.47],
        [272, 546, 46, 7, 7, 1.39],
      ]);
    } else {
      const bend = [253, 527, 3, 10.4, 11, 0.25];
      sweep(ink, [edge, [260, 503, -7, 12, 13, 0.27], bend]);
      sweep(white, [
        bend,
        [249, 545, 13, 11, 12, 0.16],
        [248, 566, 16, 9, 10, 0.03],
        [248, 595, 15, 7.3, 8, 0],
      ]);
      sweep(gold, [
        [248, 594, 15, 8, 9, 0],
        [248, 597, 15, 8.5, 9, 0],
        [248, 602, 15, 8, 8, 0],
      ]);
    }
  }
  gloves();
  // The far hand hangs by the hip; the near fingers curl over the sleeve.
  sweep(white, [
    [248, 601, 15, 7, 7, 0],
    [248, 613, 16, 8.6, 6, 0],
    [249, 623, 16, 8, 5, -0.14],
  ]);
  sweep(white, [
    [273, 546, 46, 7.4, 7.5, 1.4],
    [264, 548, 43, 9, 6, 1.2],
    [254, 553, 35, 10, 5, 0.9],
    [250, 557, 28, 9, 4, 0.75],
  ]);
  for (let i = 0; i < 4; i++) {
    const x = 243 + i * 4,
      end = 640 - Math.abs(i - 1.6) * 3;
    sweep(
      white,
      [
        [x, 620, 16, 2.2, 4, 0],
        [x + 1, 629, 16, 2, 3, -0.13],
        [x + 3, end, 13, 1.6, 2, -0.28],
        [x + 3, end + 1.6, 12, 0.1, 0.1, -0.28],
      ],
      12,
    );
    const offset = (i - 1.5) * 4.3;
    const tip = 571 - Math.abs(i - 1.5) * 3;
    sweep(
      white,
      [
        [253 + offset * 0.7, 553 + offset * 0.7, 33, 2.45, 4, 0.8],
        [247 + offset * 0.76, 560 + offset * 0.6, 26, 2.3, 3, 0.65],
        [242 + offset * 0.9, tip + offset * 0.5, 23, 1.9, 2.4, 0.34],
        [242 + offset * 0.9, tip + offset * 0.5 + 2, 21, 0.1, 0.1, 0.2],
      ],
      12,
    );
  }
  line(white, 2.7, [252, 611, 19], [258, 617, 18], [259, 625, 16]);
  line(white, 2.8, [267, 544, 43], [258, 542, 36], [250, 546, 28]);
}
