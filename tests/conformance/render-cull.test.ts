/**
 * Conformance: frustum extraction and BVH culling (SPEC REN-060..REN-064).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cameraMatrices } from '../../src/render/camera.js';
import type { BvhItem, BvhNode } from '../../src/render/cull.js';
import { buildBvh, classifyAabb, frustumFromViewProj, queryFrustum, queryRay } from '../../src/render/cull.js';
import type { Aabb } from '../../src/rooms/room.js';
import { createRng } from '../../src/util/rng.js';
import { camAt } from '../helpers/scene.js';

const frustum = () => frustumFromViewProj(cameraMatrices(camAt([0, 0, 5], [0, 0, 0]), 1).viewProj);
const box = (cx: number, cy: number, cz: number, h = 0.5): Aabb => ({ min: [cx - h, cy - h, cz - h], max: [cx + h, cy + h, cz + h] });

function leaves(n: BvhNode): BvhNode[] {
  return n.kind === 'leaf' ? [n] : [...leaves(n.left), ...leaves(n.right)];
}

describe('REN frustum', () => {
  it('REN-060a six planes with unit normals', () => {
    const f = frustum();
    assert.equal(f.planes.length, 6);
    for (const p of f.planes) assert.ok(Math.abs(Math.hypot(...p.normal) - 1) < 1e-9);
  });
  it('REN-060b the look-at target is inside every plane', () => {
    for (const p of frustum().planes) assert.ok(p.normal[0] * 0 + p.normal[1] * 0 + p.normal[2] * 0 + p.d > 0);
  });
  it('REN-061a box at the target is inside', () => assert.equal(classifyAabb(frustum(), box(0, 0, 0)), 'inside'));
  it('REN-061b box behind the camera is outside', () => assert.equal(classifyAabb(frustum(), box(0, 0, 8)), 'outside'));
  it('REN-061c box straddling the left plane intersects', () => assert.equal(classifyAabb(frustum(), box(-5, 0, 0, 0.6)), 'intersect'));
  it('REN-061d box beyond the far plane is outside', () => assert.equal(classifyAabb(frustum(), box(0, 0, -60)), 'outside'));
});

describe('REN BVH', () => {
  const rng = createRng(99);
  const items: BvhItem[] = Array.from({ length: 1000 }, (_, i) => ({
    id: `obj-${String(i).padStart(4, '0')}`,
    aabb: box(rng.next() * 40 - 20, rng.next() * 10 - 5, rng.next() * 40 - 20, 0.1 + rng.next() * 0.5),
  }));
  it('REN-062a keeps every item and at most 4 per leaf', () => {
    const bvh = buildBvh(items);
    assert.equal(bvh.itemCount, 1000);
    const ls = leaves(bvh.root);
    assert.equal(ls.reduce((s, l) => s + (l.kind === 'leaf' ? l.items.length : 0), 0), 1000);
    for (const l of ls) assert.ok(l.kind === 'leaf' && l.items.length <= 4);
  });
  it('REN-062b node boxes contain their children', () => {
    const check = (n: BvhNode): void => {
      if (n.kind === 'leaf') return;
      for (const c of [n.left, n.right]) {
        for (let k = 0; k < 3; k++) assert.ok(n.aabb.min[k]! <= c.aabb.min[k]! && n.aabb.max[k]! >= c.aabb.max[k]!);
        check(c);
      }
    };
    check(buildBvh(items).root);
  });
  it('REN-063 frustum query equals brute force, sorted by id', () => {
    const f = frustum();
    const expected = items.filter((i) => classifyAabb(f, i.aabb) !== 'outside').map((i) => i.id).sort();
    assert.deepEqual(queryFrustum(buildBvh(items), f), expected);
  });
  it('REN-064a ray query is sorted by entry distance and respects maxDist', () => {
    const bvh = buildBvh([{ id: 'a', aabb: box(0, 0, -2) }, { id: 'b', aabb: box(0, 0, -6) }, { id: 'c', aabb: box(3, 0, -2) }]);
    const hits = queryRay(bvh, [0, 0, 0], [0, 0, -1], 100);
    assert.deepEqual(hits.map((h) => h.id), ['a', 'b']);
    assert.ok(Math.abs(hits[0]!.t - 1.5) < 1e-9);
    assert.deepEqual(queryRay(bvh, [0, 0, 0], [0, 0, -1], 3).map((h) => h.id), ['a']);
  });
  it('REN-064b ray starting inside a box reports t = 0', () => {
    const hits = queryRay(buildBvh([{ id: 'a', aabb: box(0, 0, 0) }]), [0, 0, 0], [1, 0, 0], 10);
    assert.deepEqual(hits, [{ id: 'a', t: 0 }]);
  });
  it('REN-064c empty input builds an empty tree', () => {
    assert.equal(buildBvh([]).itemCount, 0);
  });
});
