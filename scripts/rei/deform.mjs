import { MathUtils, Quaternion, Vector3 } from 'three';

// Studio v2 stores each part in the same standing, Y-up coordinate space.
export const v = (x, y, z) => new Vector3(x, y, z);
export function transform(mesh, pose) {
  const point = v(),
    normal = v();
  for (const primitive of mesh.listPrimitives()) {
    const positions = primitive.getAttribute('POSITION').getArray();
    const normals = primitive.getAttribute('NORMAL').getArray();
    for (let i = 0; i < positions.length; i += 3) {
      point.fromArray(positions, i);
      normal.fromArray(normals, i);
      pose(point, normal);
      point.toArray(positions, i);
      normal.normalize().toArray(normals, i);
    }
  }
}

export function rigid(origin, target, rotation) {
  return (p, n) => {
    p.sub(origin).applyQuaternion(rotation).add(target);
    n.applyQuaternion(rotation);
  };
}

// Blend rotations around the shared joint so bent elbows retain volume.
export function bend([start, joint, end], [newStart, newJoint, newEnd], width) {
  const direction = (a, b) => b.clone().sub(a).normalize();
  const upper = new Quaternion().setFromUnitVectors(
    direction(start, joint),
    direction(newStart, newJoint),
  );
  const lower = new Quaternion().setFromUnitVectors(
    direction(joint, end),
    direction(newJoint, newEnd),
  );
  const rotation = new Quaternion();
  const apply = rigid(joint, newJoint, rotation);
  return (p, n) => {
    rotation.slerpQuaternions(
      lower,
      upper,
      MathUtils.smoothstep(p.y, joint.y - width, joint.y + width),
    );
    apply(p, n);
  };
}
