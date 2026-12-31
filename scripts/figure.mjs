import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';

const io = new NodeIO();
const path = (name) =>
  fileURLToPath(new URL(`../${name}.glb`, import.meta.url));
async function prepare(source, output) {
  const figure = await io.read(path(`assets/models/${source}`));
  const root = figure.getRoot();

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
  await io.write(path(`public/models/${output}`), figure);
}

await prepare('Rei_White_Rigged', 'rei');
await prepare('Rei_Longinus_Rigged', 'rei-longinus');
