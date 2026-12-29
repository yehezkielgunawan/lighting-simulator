import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

test('Longinus has a raised grip, shared head and a spear extending above it', async () => {
  const load = async (name) => {
    const bytes = await readFile(`public/models/${name}.glb`);
    return (await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, ''))
      .scene;
  };
  const plain = await load('rei');
  assert.ok(plain.getObjectByName('Gloves'));
  assert.ok(!plain.getObjectByName('Longinus'));
  const armed = await load('rei-longinus');
  const bounds = (model, name) =>
    new Box3().setFromObject(model.getObjectByName(name), true);
  assert.deepEqual(
    plain.getObjectByName('Face').geometry.attributes.position.array,
    armed.getObjectByName('Face').geometry.attributes.position.array,
  );
  // Reference: 80px bob on a 580px figure, crossed ankles and offset tips.
  const hair = bounds(armed, 'Hair');
  assert.ok(hair.max.y - hair.min.y < 0.255);
  const front = bounds(armed, 'Boot_L');
  const back = bounds(armed, 'Boot_R');
  assert.ok(front.max.x > back.min.x && front.min.x < back.min.x);
  assert.ok(front.max.z > back.max.z);
  const spear = bounds(armed, 'Longinus');
  assert.ok((spear.max.x - spear.min.x) / (spear.max.y - spear.min.y) > 0.49);
  assert.ok(bounds(armed, 'Gloves').max.y > bounds(plain, 'Gloves').max.y);
  assert.ok(
    bounds(armed, 'Longinus').max.y > bounds(armed, 'Hair').max.y * 1.35,
  );
});

test('relaxed pose crosses the ankles and rests one hand across the opposite arm', async () => {
  const bytes = await readFile('public/models/rei.glb');
  const { scene } = await new GLTFLoader().parseAsync(
    new Uint8Array(bytes).buffer,
    '',
  );
  const box = (name) => new Box3().setFromObject(scene.getObjectByName(name));
  const front = box('Boot_L'),
    back = box('Boot_R');
  assert.ok(front.min.x < back.min.x && front.max.x > back.min.x);
  assert.ok(front.max.z > back.max.z && front.min.y < back.min.y);
  const hands = box('Gloves');
  assert.ok(hands.max.x < 0 && hands.max.y > 1.05 && hands.min.y < 0.99);
  // The glove reaches forward past the torso; the cuff in Suit is deeper still.
  assert.ok(hands.max.z > 0.11);
  const face = scene.getObjectByName('Face');
  assert.ok(face.rotation.z > 0.08 && face.rotation.z < 0.18);
  for (const name of ['Hair', 'Eyes', 'Interface']) {
    assert.ok(
      face.quaternion.angleTo(scene.getObjectByName(name).quaternion) < 1e-6,
    );
  }
});

test('suit fittings, flexible panels and gloves have distinct finishes', async () => {
  const bytes = await readFile('public/models/rei.glb');
  const { scene } = await new GLTFLoader().parseAsync(
    new Uint8Array(bytes).buffer,
    '',
  );
  const material = (name) => scene.getObjectByName(name)?.material;
  assert.ok(material('Fittings')?.metalness > 0.2);
  assert.ok(material('Panels')?.roughness > material('Suit').roughness);
  assert.ok(material('Gloves').roughness > material('Suit').roughness);
});

test('the fringe falls between the eyes while leaving both pupils clear', async () => {
  const bytes = await readFile('public/models/rei.glb');
  const { scene } = await new GLTFLoader().parseAsync(
    new Uint8Array(bytes).buffer,
    '',
  );
  const hair = scene.getObjectByName('Hair').geometry.attributes.position;
  let center = Infinity;
  for (let i = 0; i < hair.count; i++) {
    if (hair.getZ(i) < 0.079) continue;
    const x = Math.abs(hair.getX(i));
    if (x < 0.016) center = Math.min(center, hair.getY(i));
    if (x > 0.031 && x < 0.043) assert.ok(hair.getY(i) > -0.009);
  }
  assert.ok(center < -0.012);
});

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
