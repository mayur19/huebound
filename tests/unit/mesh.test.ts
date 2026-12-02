import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { translation } from '../../src/math/mat4.js';
import { BONE_NAMES, createMannequin } from '../../src/mesh/mannequin.js';
import { meshBounds, mergeMeshes, transformMesh, triangleCount, validateMesh, vertexCount } from '../../src/mesh/mesh.js';
import { createBox, createCylinder, createQuad } from '../../src/mesh/primitives.js';
import { KITCHEN } from '../../src/rooms/kitchen.js';
import { buildRoomMesh, collisionAabbs, objectAabb } from '../../src/rooms/room.js';

describe('primitives', () => {
  it('box has 24 vertices, 12 triangles and valid buffers', () => {
    const b = createBox([1, 2, 3], [1, 2, 3]);
    validateMesh(b);
    assert.equal(vertexCount(b), 24);
    assert.equal(triangleCount(b), 12);
    assert.deepEqual(meshBounds(b), { min: [-0.5, -1, -1.5], max: [0.5, 1, 1.5] });
  });
  it('cylinder triangle count is 4 per segment', () => {
    const c = createCylinder(1, 2, 10, [0, 0, 0]);
    validateMesh(c);
    assert.equal(triangleCount(c), 40);
  });
  it('rejects bad parameters', () => {
    assert.throws(() => createBox([0, 1, 1], [0, 0, 0]), RangeError);
    assert.throws(() => createCylinder(1, 1, 2, [0, 0, 0]), RangeError);
    assert.throws(() => createQuad(-1, 1, [0, 0, 0]), RangeError);
  });
  it('box outward faces have outward normals', () => {
    const b = createBox([2, 2, 2], [0, 0, 0]);
    for (let t = 0; t < triangleCount(b); t++) {
      const p = (k: number) => [0, 1, 2].map((j) => b.positions[b.indices[t * 3 + k]! * 3 + j]!);
      const [a, c, d] = [p(0), p(1), p(2)];
      const e1 = c.map((v, j) => v - a[j]!), e2 = d.map((v, j) => v - a[j]!);
      const n = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
      const centre = [0, 1, 2].map((j) => (a[j]! + c[j]! + d[j]!) / 3);
      assert.ok(n[0]! * centre[0]! + n[1]! * centre[1]! + n[2]! * centre[2]! > 0, `triangle ${t} faces inward`);
    }
  });
});

describe('mesh helpers', () => {
  it('merge offsets indices and keeps colors', () => {
    const a = createQuad(1, 1, [1, 1, 1]);
    const b = createQuad(1, 1, [2, 2, 2]);
    const m = mergeMeshes([a, b]);
    validateMesh(m);
    assert.equal(m.indices[6], 4);
    assert.equal(m.faceColors[6], 2);
  });
  it('transform returns a new mesh and leaves the input untouched', () => {
    const a = createQuad(1, 1, [1, 1, 1]);
    const before = Array.from(a.positions);
    const moved = transformMesh(a, translation([5, 0, 0]));
    assert.deepEqual(Array.from(a.positions), before);
    assert.equal(moved.positions[0], -0.5 + 5);
  });
});

describe('mannequin', () => {
  it('stands on y = 0 and is about 1.8 m tall', () => {
    const m = createMannequin();
    validateMesh(m.mesh);
    const b = meshBounds(m.mesh);
    assert.ok(Math.abs(b.min[1]) < 1e-6);
    assert.ok(b.max[1] > 1.75 && b.max[1] < 1.85);
  });
  it('has one part per bone covering every triangle', () => {
    const m = createMannequin();
    assert.deepEqual(m.parts.map((p) => p.bone), [...BONE_NAMES]);
    assert.equal(m.parts.reduce((s, p) => s + p.triangleCount, 0), triangleCount(m.mesh));
  });
});

describe('kitchen room', () => {
  it('builds a valid mesh', () => {
    const m = buildRoomMesh(KITCHEN);
    validateMesh(m);
    assert.ok(triangleCount(m) > 100);
  });
  it('every object lies inside the room bounds', () => {
    const [sx, sy, sz] = KITCHEN.size;
    for (const o of KITCHEN.objects) {
      const b = objectAabb(o);
      assert.ok(b.min[0] >= -sx / 2 && b.max[0] <= sx / 2 && b.min[2] >= -sz / 2 && b.max[2] <= sz / 2 && b.max[1] <= sy, o.id);
    }
  });
  it('object ids are unique and collision boxes exist', () => {
    assert.equal(new Set(KITCHEN.objects.map((o) => o.id)).size, KITCHEN.objects.length);
    assert.equal(collisionAabbs(KITCHEN).length, KITCHEN.objects.filter((o) => o.collide).length);
  });
});
