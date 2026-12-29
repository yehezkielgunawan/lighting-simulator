import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { NodeIO } from '@gltf-transform/core';

const io = new NodeIO();
const source = (await io.read('assets/models/Rei_Studio_v2.glb')).getRoot();
const mesh = (root, name) =>
  root
    .listMeshes()
    .find((m) => m.getName() === name)
    ?.listPrimitives()[0];
const positions = (root, name) => mesh(root, name).getAttribute('POSITION');

for (const armed of [false, true]) {
  const path = `public/models/rei${armed ? '-longinus' : ''}.glb`;
  test(`${path} is static and retains Studio v2 materials, topology and textures`, async () => {
    const bytes = await readFile(path);
    const root = (await io.readBinary(bytes)).getRoot();
    assert.ok(mesh(root, 'Portrait'));
    assert.equal(root.listAnimations().length + root.listSkins().length, 0);
    assert.equal(root.listTextures().length, 13);
    assert.ok(bytes.length < (armed ? 8 : 7) * 1024 * 1024);
    assert.equal(!!mesh(root, 'Longinus'), armed);
    for (const original of source.listMeshes()) {
      const name = original.getName();
      const a = mesh(source, name),
        b = mesh(root, name);
      assert.ok(b, name);
      assert.deepEqual(b.getIndices().getArray(), a.getIndices().getArray());
      for (const attr of a.listSemantics()) {
        const values = b.getAttribute(attr).getArray();
        assert.ok(values.every(Number.isFinite), name);
        if (!armed || attr === 'TEXCOORD_0' || name === 'Suit')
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

test('Longinus has crossed boots, a tilted head and both hands on the shaft', async () => {
  const root = (await io.read('public/models/rei-longinus.glb')).getRoot();
  assert.ok(mesh(root, 'GloveL'));
  const box = (name) => {
    const p = positions(root, name);
    return { min: p.getMin([]), max: p.getMax([]) };
  };
  assert.ok(box('BootL').max[0] > box('BootR').max[0]);
  assert.ok(box('BootR').max[2] > box('BootL').max[2]);
  assert.ok(box('Longinus').max[1] > box('Crown').max[1] * 1.35);
  assert.ok(box('GloveL').min[1] > box('GloveR').max[1] + 0.1);
  assert.ok(box('Portrait').max[0] > 0.09);
  const shaft = positions(root, 'Longinus');
  for (const side of ['L', 'R']) {
    const hand = box(`Glove${side}`);
    let contact = false;
    for (let i = 0; i < shaft.getCount(); i++) {
      if (
        shaft
          .getElement(i, [])
          .every((v, j) => v >= hand.min[j] && v <= hand.max[j])
      )
        contact = true;
    }
    assert.ok(contact, `shaft reaches ${side} hand`);
    for (let finger = 0; finger < 4; finger++) {
      const digit = box(`Digit${finger}${side}`);
      assert.ok(
        digit.min[2] < 0.18 && digit.max[2] > 0.21,
        `finger ${finger}${side} wraps around shaft`,
      );
    }
  }
});
