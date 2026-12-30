import {
  Box3,
  DataTexture,
  Group,
  Mesh,
  MeshStandardMaterial,
  MeshToonMaterial,
  NearestFilter,
  type Object3D,
  RedFormat,
  SkinnedMesh,
  Texture,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export function validateModel(data: ArrayBuffer) {
  const view = new DataView(data);
  if (
    data.byteLength < 20 ||
    data.byteLength > 50 * 1024 * 1024 ||
    view.getUint32(0, true) !== 0x46546c67 ||
    view.getUint32(4, true) !== 2 ||
    view.getUint32(8, true) !== data.byteLength
  )
    throw Error('Choose a GLB 2.0 model under 50 MB.');
  const json = JSON.parse(
    new TextDecoder().decode(
      new Uint8Array(data, 20, view.getUint32(12, true)),
    ),
  );
  if (
    !json.meshes?.length ||
    [...(json.buffers ?? []), ...(json.images ?? [])].some((r) => r.uri)
  )
    throw Error('Use a self-contained GLB with embedded assets.');
}
export function dispose(root: Object3D) {
  root.traverse((m) => {
    if (!(m instanceof Mesh)) return;
    if (m instanceof SkinnedMesh) m.skeleton.dispose();
    m.geometry.dispose();
    for (const mat of [m.material].flat()) {
      for (const value of Object.values(mat))
        if (value instanceof Texture) value.dispose();
      mat.dispose();
    }
  });
}
function celMaterial() {
  // The first half of the ramp faces away from the light. Short transitions
  // between plateaus soften the bands without flattening colored gels.
  const ramp = new Uint8Array(64);
  ramp.set([8, 16, 25, 35], 28);
  ramp.set(
    [
      48, 64, 78, 86, 89, 92, 95, 98, 102, 106, 116, 132, 149, 156, 159, 162,
      165, 168, 171, 174, 182, 196, 209, 215, 218, 221, 224, 227, 232, 238, 245,
      250,
    ],
    32,
  );
  const gradientMap = new DataTexture(ramp, ramp.length, 1, RedFormat);
  gradientMap.minFilter = gradientMap.magFilter = NearestFilter;
  gradientMap.needsUpdate = true;
  return new MeshToonMaterial({ vertexColors: true, gradientMap });
}

export async function subject(data?: ArrayBuffer, anime = false) {
  const bytes =
    data ?? (await (await fetch('/models/neutral.glb')).arrayBuffer());
  validateModel(bytes);
  const { scene } = await new GLTFLoader().parseAsync(bytes, '');
  scene.updateMatrixWorld(true);
  const root = centerFigure(scene, anime);
  scene.traverse((m) => {
    if (m.type.endsWith('Light') || m.type.endsWith('Camera'))
      m.visible = false;
    if (m instanceof Mesh) {
      if (anime && m instanceof SkinnedMesh) m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      if (anime && ['Hair', 'Face', 'Eyes'].includes(m.name)) {
        m.material.dispose();
        m.material = celMaterial();
      } else if (!data) {
        m.material.dispose();
        m.material = new MeshStandardMaterial({
          color: 0xd5d1ca,
          roughness: 0.57,
        });
      }
    }
  });
  return root;
}

export function centerFigure(scene: Group, anime: boolean) {
  const box = new Box3();
  let armed = false;
  if (anime) {
    // Keep portrait framing and rotation centered on the body in either pose.
    scene.traverse((m) => {
      if (!(m instanceof Mesh)) return;
      if (m.name.startsWith('Longinus')) armed = true;
      else box.expandByObject(m);
    });
  } else box.setFromObject(scene);
  const size = box.getSize(new Vector3());
  if (!Number.isFinite(size.length()) || size.y < 1e-6) {
    dispose(scene);
    throw Error('Model has no visible geometry.');
  }
  const scale = 1 / size.y;
  const root = new Group();
  const center = box.getCenter(new Vector3());
  // The extended grip shifts the bounds away from the authored torso axis.
  if (armed) center.x = center.z = 0;
  scene.position.sub(center);
  root.add(scene);
  root.scale.setScalar(scale);
  root.position.y = -0.08;
  return root;
}
