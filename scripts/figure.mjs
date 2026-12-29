import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { poseLonginus } from './rei/pose-longinus.mjs';

const io = new NodeIO();
const path = (name) =>
  fileURLToPath(new URL(`../${name}.glb`, import.meta.url));
const studio = await io.read(path('assets/models/Rei_Studio_v2'));
const root = studio.getRoot();

// Several left/right material pairs embed identical PNGs. Keep each
// material's finish and UV settings, sharing just the matching texture.
const unique = [];
for (const texture of root.listTextures()) {
  const image = Buffer.from(texture.getImage());
  const match = unique.find((t) => image.equals(t.getImage()));
  if (!match) {
    unique.push(texture);
    continue;
  }
  for (const material of root.listMaterials()) {
    if (material.getBaseColorTexture() === texture)
      material.setBaseColorTexture(match);
  }
  texture.dispose();
}
await io.write(path('public/models/rei'), studio);

const spear = await io.read(path('assets/models/Longinus'));
poseLonginus(studio, spear);
await io.write(path('public/models/rei-longinus'), studio);
