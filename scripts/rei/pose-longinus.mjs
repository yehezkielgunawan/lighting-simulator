import { Matrix4, Quaternion } from 'three';
import { bend, rigid, transform, v } from './deform.mjs';

// The original shaft runs from lower left to upper right in front of Rei.
const axis = v(0.495, 1, 0).normalize();
const across = v(axis.y, -axis.x, 0);
const front = v(0, 0, 1);
const depth = 0.195;

function addSpear(doc, spear) {
  const source = spear.getRoot().listMeshes()[0].listPrimitives()[0];
  const buffer = doc.getRoot().listBuffers()[0];
  const copy = (a) =>
    doc
      .createAccessor()
      .setBuffer(buffer)
      .setType(a.getType())
      .setArray(a.getArray().slice());
  const finish = source.getMaterial();
  const material = doc
    .createMaterial('Longinus')
    .setMetallicFactor(finish.getMetallicFactor())
    .setRoughnessFactor(finish.getRoughnessFactor());
  const primitive = doc
    .createPrimitive()
    .setMaterial(material)
    .setIndices(copy(source.getIndices()));
  for (const key of source.listSemantics())
    primitive.setAttribute(key, copy(source.getAttribute(key)));
  const mesh = doc.createMesh('Longinus').addPrimitive(primitive);
  transform(mesh, (p) => {
    p.z += depth - 49 * 0.00278;
  });
  doc
    .getRoot()
    .listScenes()[0]
    .addChild(doc.createNode('Longinus').setMesh(mesh));
}

// Two-link inverse kinematics: choose the low, outward elbow on the
// intersection circle of the shoulder and wrist reach spheres.
function elbowFor(shoulder, wrist, upper, lower, side) {
  const line = wrist.clone().sub(shoulder);
  const length = line.length();
  line.normalize();
  const along = (upper ** 2 - lower ** 2 + length ** 2) / (2 * length);
  const outward = v(side * 0.65, -1, -0.2)
    .projectOnPlane(line)
    .normalize();
  return shoulder
    .clone()
    .addScaledVector(line, along)
    .addScaledVector(outward, Math.sqrt(upper ** 2 - along ** 2));
}

function arm(part, side) {
  const shoulder = v(side * 0.102, 1.27, 0);
  const elbow = v(side * 0.125, 1.055, -0.009);
  const wrist = v(side * 0.155, 0.83, 0.025);
  const y = side < 0 ? 1.27 : 0.99;
  const grip = v(0.495 * y - 0.542, y, depth);
  const target = grip
    .clone()
    .addScaledVector(across, side * 0.074)
    .addScaledVector(front, 0.021);
  const pivot = elbowFor(
    shoulder,
    target,
    shoulder.distanceTo(elbow),
    elbow.distanceTo(wrist),
    side,
  );
  const sleeve = bend(
    [shoulder, elbow, wrist],
    [shoulder, pivot, target],
    0.065,
  );
  for (const name of ['Arm', 'Cuff']) transform(part(name), sleeve);

  // Local fingers point down (-Y), with the thumb on the +Z edge.
  const basis = new Matrix4().makeBasis(
    front.clone().multiplyScalar(side),
    across.clone().multiplyScalar(side),
    axis,
  );
  const palm = rigid(
    wrist,
    target,
    new Quaternion().setFromRotationMatrix(basis),
  );
  transform(part('Glove'), palm);
  for (const name of ['Digit0', 'Digit1', 'Digit2', 'Digit3', 'Thumb']) {
    const thumb = name === 'Thumb';
    const curl = new Quaternion();
    const knuckle = v(
      side * (thumb ? 0.14 : 0.16),
      thumb ? 0.775 : 0.756,
      0.025,
    );
    const flex = rigid(knuckle, knuckle, curl);
    transform(part(name), (p, n) => {
      const t = Math.min(1, Math.max(0, (knuckle.y - p.y) / 0.055));
      curl.setFromAxisAngle(front, side * (thumb ? -0.38 : -1.48) * t);
      flex(p, n);
      palm(p, n);
    });
  }
}

function leg(part, side) {
  const hip = v(side * 0.061, 0.875, -0.01);
  const knee = v(side * 0.041, 0.502, 0.013);
  const ankle = v(side * 0.031, 0.13, -0.014);
  const bent = v(side * 0.03, 0.505, side * 0.064 + 0.02);
  const foot = side > 0 ? v(-0.018, 0.13, 0.063) : v(0.048, 0.16, -0.085);
  const pose = bend([hip, knee, ankle], [hip, bent, foot], 0.085);
  for (const name of ['Leg', 'Boot', 'Sole']) transform(part(name), pose);
}

export function poseLonginus(doc, spear) {
  const meshes = new Map(
    doc
      .getRoot()
      .listMeshes()
      .map((m) => [m.getName(), m]),
  );
  const neck = v(0, 1.37, 0);
  const tilt = rigid(
    neck,
    neck,
    new Quaternion().setFromAxisAngle(front, -0.27),
  );
  for (const [name, mesh] of meshes) {
    if (/^(Portrait|Crown|Bob|Lock|Fringe|Nape)/.test(name))
      transform(mesh, tilt);
  }
  for (const side of [-1, 1]) {
    const part = (name) => meshes.get(name + (side > 0 ? 'R' : 'L'));
    arm(part, side);
    leg(part, side);
  }
  addSpear(doc, spear);
}
