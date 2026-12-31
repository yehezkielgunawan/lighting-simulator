import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { NodeIO } from '@gltf-transform/core';

const io = new NodeIO();
const mesh = (root, name) =>
  root
    .listMeshes()
    .find((m) => m.getName() === name)
    ?.listPrimitives()[0];

for (const armed of [false, true]) {
  const path = `public/models/rei${armed ? '-longinus' : ''}.glb`;
  test(`${path} preserves its authored pose, materials and textures`, async () => {
    const source = (
      await io.read(
        `assets/models/Rei_${armed ? 'Longinus' : 'White'}_Rigged.glb`,
      )
    ).getRoot();
    const bytes = await readFile(path);
    const root = (await io.readBinary(bytes)).getRoot();
    assert.ok(mesh(root, 'Portrait'));
    assert.equal(root.listAnimations().length, 0);
    assert.equal(root.listSkins().length, 1);
    {
      const joints = root
        .listSkins()[0]
        .listJoints()
        .map((n) => n.getName());
      assert.equal(joints.length, 53);
      assert.ok(joints.includes('grip.L') && joints.includes('grip.R'));
      assert.ok(joints.includes('hand.L') && joints.includes('foot.R'));
    }
    assert.equal(root.listTextures().length, 13);
    // Allow the eight additional skinned spear meshes in Longinus.
    assert.ok(bytes.length < (armed ? 9 : 8) * 1024 * 1024);
    assert.equal(!!mesh(root, 'Longinus | Haft'), armed);
    assert.equal(!!mesh(root, 'Longinus | Lance.001'), armed);
    assert.equal(root.listMeshes().length, source.listMeshes().length);
    for (const original of source.listMeshes()) {
      const name = original.getName();
      const a = mesh(source, name),
        b = mesh(root, name);
      assert.ok(b, name);
      assert.deepEqual(b.getIndices().getArray(), a.getIndices().getArray());
      for (const attr of a.listSemantics()) {
        const values = b.getAttribute(attr).getArray();
        assert.ok(values.every(Number.isFinite), name);
        assert.deepEqual(values, a.getAttribute(attr).getArray());
      }
      const mat = b.getMaterial(),
        ref = a.getMaterial();
      assert.equal(mat.getRoughnessFactor(), ref.getRoughnessFactor());
      assert.equal(mat.getMetallicFactor(), ref.getMetallicFactor());
      assert.deepEqual(
        mat.getBaseColorTexture()?.getImage(),
        ref.getBaseColorTexture()?.getImage(),
      );
    }
  });
}
