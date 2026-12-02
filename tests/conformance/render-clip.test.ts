/**
 * Conformance: near-plane and frustum clipping (SPEC REN-020..REN-025).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ClipTriangle, ClipVertex } from '../../src/render/clip.js';
import { clipPolygonFrustum, clipTriangleNear } from '../../src/render/clip.js';

const cv = (x: number, y: number, z: number, w: number, attrs: number[] = []): ClipVertex => ({ pos: [x, y, z, w], attrs });
const d = (p: ClipVertex) => p.pos[2] + p.pos[3];
const area = (t: ClipTriangle) => {
  const [a, b, c] = t.map((p) => [p.pos[0] / p.pos[3], p.pos[1] / p.pos[3]] as const);
  return (b![0] - a![0]) * (c![1] - a![1]) - (c![0] - a![0]) * (b![1] - a![1]);
};

describe('REN near clipping', () => {
  it('REN-020 triangle fully in front is returned unchanged', () => {
    const t: ClipTriangle = [cv(0, 0, 0, 1), cv(1, 0, 0, 1), cv(0, 1, 0, 1)];
    assert.deepEqual(clipTriangleNear(t), [t]);
  });
  it('REN-021 triangle fully behind the near plane is removed', () => {
    assert.equal(clipTriangleNear([cv(0, 0, -3, 1), cv(1, 0, -3, 1), cv(0, 1, -3, 1)]).length, 0);
  });
  it('REN-022 one vertex behind yields two triangles', () => {
    const out = clipTriangleNear([cv(0, 0, -3, 1), cv(1, 0, 0, 1), cv(0, 1, 0, 1)]);
    assert.equal(out.length, 2);
    for (const t of out) for (const p of t) assert.ok(d(p) >= -1e-9);
  });
  it('REN-023 two vertices behind yield one triangle', () => {
    assert.equal(clipTriangleNear([cv(0, 0, -3, 1), cv(1, 0, -3, 1), cv(0, 1, 0, 1)]).length, 1);
  });
  it('REN-024 intersection vertices lie exactly on z = -w', () => {
    const out = clipTriangleNear([cv(0, 0, -3, 1), cv(1, 0, -3, 1), cv(0, 1, 0, 1)]);
    const onPlane = out[0]!.filter((p) => Math.abs(d(p)) < 1e-9);
    assert.equal(onPlane.length, 2);
  });
  it('REN-024b attributes are interpolated at t = d0 / (d0 - d1)', () => {
    const out = clipTriangleNear([cv(0, 0, -2, 1, [0, 10]), cv(0, 1, 0, 1, [1, 20]), cv(1, 0, 0, 1, [1, 20])]);
    const cut = out.flat().filter((p) => Math.abs(d(p)) < 1e-9);
    assert.ok(cut.length >= 2);
    for (const p of cut) {
      assert.ok(Math.abs(p.attrs[0]! - 0.5) < 1e-9);
      assert.ok(Math.abs(p.attrs[1]! - 15) < 1e-9);
    }
  });
  it('REN-025 winding is preserved', () => {
    const tri: ClipTriangle = [cv(-1, -1, 0.5, 1), cv(1, -1, 0.5, 1), cv(0, 1, -5, 1)];
    for (const t of clipTriangleNear(tri)) assert.ok(area(t) > 0);
  });
  it('REN-025b a vertex exactly on the plane counts as inside', () => {
    assert.equal(clipTriangleNear([cv(0, 0, -1, 1), cv(1, 0, 0, 1), cv(0, 1, 0, 1)]).length, 1);
  });
  it('REN-025c the output covers the same in-front area for a symmetric case', () => {
    const out = clipTriangleNear([cv(-1, 0, -3, 1), cv(1, 0, -3, 1), cv(0, 0, 1, 1)]);
    assert.equal(out.length, 1);
    const zs = out[0]!.map((p) => p.pos[2]).sort((a, b) => a - b);
    assert.deepEqual(zs.map((z) => Math.round(z * 1e9) / 1e9), [-1, -1, 1]);
  });
});

describe('REN frustum polygon clipping', () => {
  it('REN-026 polygon inside the frustum is unchanged', () => {
    const p = [cv(-0.5, -0.5, 0, 1), cv(0.5, -0.5, 0, 1), cv(0, 0.5, 0, 1)];
    assert.deepEqual(clipPolygonFrustum(p), p);
  });
  it('REN-027 polygon outside one plane is removed', () => {
    assert.equal(clipPolygonFrustum([cv(2, 0, 0, 1), cv(3, 0, 0, 1), cv(2, 1, 0, 1)]).length, 0);
  });
  it('REN-028 oversized quad is clipped to |x|,|y| <= w', () => {
    const out = clipPolygonFrustum([cv(-3, -3, 0, 1), cv(3, -3, 0, 1), cv(3, 3, 0, 1), cv(-3, 3, 0, 1)]);
    assert.equal(out.length, 4);
    for (const p of out) {
      assert.ok(Math.abs(Math.abs(p.pos[0]) - 1) < 1e-9 && Math.abs(Math.abs(p.pos[1]) - 1) < 1e-9);
    }
  });
  it('REN-029 a triangle clipped by all six planes has at most 9 vertices', () => {
    const out = clipPolygonFrustum([cv(-9, -9, -9, 1), cv(9, -9, 9, 1), cv(0, 9, 0, 1)]);
    assert.ok(out.length >= 3 && out.length <= 9);
    for (const p of out) for (let k = 0; k < 3; k++) assert.ok(Math.abs(p.pos[k]!) <= p.pos[3] + 1e-9);
  });
});
