import * as T from 'three';

export function createLimbo() {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  // Sweep a two-vertex row from the floor up the wall. Analytic normals
  // keep both tangents smooth despite the much longer flat sections.
  function row(y: number, z: number, ny: number, nz: number) {
    const i = positions.length / 3;
    positions.push(-12, y, z, 12, y, z);
    normals.push(0, ny, nz, 0, ny, nz);
    if (i) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
  }
  row(0, 19, 1, 0);
  const radius = 2;
  const segments = 32;
  for (let i = 0; i <= segments; i++) {
    const angle = ((i / segments) * Math.PI) / 2;
    const ny = Math.cos(angle);
    const nz = Math.sin(angle);
    row(radius * (1 - ny), -1 - radius * nz, ny, nz);
  }
  row(12, -1 - radius, 0, 1);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  // Front faces only: the orbit camera can see through the rear and underside.
  const material = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    metalness: 0,
  });
  const surface = new T.Mesh(geometry, material);
  surface.receiveShadow = true;
  const group = new T.Group();
  group.add(surface);
  return {
    group,
    setFloorHeight(y: number) {
      group.position.y = y;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
