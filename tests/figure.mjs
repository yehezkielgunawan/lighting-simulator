import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

test('Rei is a self-contained standing figure with both boots, suit and head', async () => {
  const bytes = await readFile('public/models/rei.glb');
  assert.ok(bytes.byteLength < 5 * 1024 * 1024);
  const { scene, animations } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
  assert.equal(animations.length, 0);
  const size = new Box3().setFromObject(scene).getSize(new Vector3());
  assert.ok(size.y > size.x * 2.5 && size.y < 1.8 && size.y > 1.5);
  for (const name of ['Boot_L', 'Boot_R', 'Suit', 'Hair', 'Face', 'Eyes']) {
    const mesh = scene.getObjectByName(name);
    assert.ok(mesh?.isMesh, name);
    assert.ok(
      [...mesh.geometry.attributes.position.array].every(Number.isFinite),
    );
  }
});
