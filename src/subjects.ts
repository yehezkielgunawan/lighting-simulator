import {
  Box3,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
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
    m.geometry.dispose();
    for (const mat of [m.material].flat()) {
      for (const value of Object.values(mat))
        if (value instanceof Texture) value.dispose();
      mat.dispose();
    }
  });
}
export async function subject(data?: ArrayBuffer) {
  const bytes =
    data ?? (await (await fetch('/models/neutral.glb')).arrayBuffer());
  validateModel(bytes);
  const { scene } = await new GLTFLoader().parseAsync(bytes, '');
  const box = new Box3().setFromObject(scene);
  const size = box.getSize(new Vector3());
  if (!Number.isFinite(size.length()) || size.y < 1e-6) {
    dispose(scene);
    throw Error('Model has no visible geometry.');
  }
  const scale = 1 / size.y;
  const root = new Group();
  scene.traverse((m) => {
    if (m.type.endsWith('Light') || m.type.endsWith('Camera'))
      m.visible = false;
    if (m instanceof Mesh) {
      m.castShadow = m.receiveShadow = true;
      if (!data) {
        m.material.dispose();
        m.material = new MeshStandardMaterial({
          color: 0xd5d1ca,
          roughness: 0.57,
        });
      }
    }
  });
  scene.position.sub(box.getCenter(new Vector3()));
  root.add(scene);
  root.scale.setScalar(scale);
  root.position.y = -0.08;
  return root;
}
