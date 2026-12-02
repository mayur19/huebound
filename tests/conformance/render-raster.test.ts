/**
 * Conformance: rasterizer core (SPEC REN-001..REN-015).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { identity, translation } from '../../src/math/mat4.js';
import { createBox, createQuad } from '../../src/mesh/primitives.js';
import { cameraMatrices } from '../../src/render/camera.js';
import { countPixels, createFramebuffer, getDepth, getPixel } from '../../src/render/framebuffer.js';
import { drawMesh } from '../../src/render/pipeline.js';
import { rasterizeTriangle } from '../../src/render/raster.js';
import { camAt } from '../helpers/scene.js';

const R = [255, 0, 0] as const;
const G = [0, 255, 0] as const;
const v = (x: number, y: number, z = 0.5) => ({ x, y, z });

describe('REN raster coverage', () => {
  it('REN-001 pixel centre exactly on a left edge is covered', () => {
    const fb = createFramebuffer(8, 8);
    rasterizeTriangle(fb, v(2.5, 0), v(2.5, 8), v(8, 4), R);
    assert.deepEqual(getPixel(fb, 2, 4), [255, 0, 0, 255]);
  });
  it('REN-002 pixel centre exactly on a right edge is not covered', () => {
    const fb = createFramebuffer(8, 8);
    rasterizeTriangle(fb, v(5.5, 0), v(0, 4), v(5.5, 8), R);
    assert.deepEqual(getPixel(fb, 5, 4), [0, 0, 0, 0]);
    assert.deepEqual(getPixel(fb, 4, 4), [255, 0, 0, 255]);
  });
  it('REN-003 pixel centre on a flat top edge is covered, on a flat bottom edge is not', () => {
    const fb = createFramebuffer(8, 8);
    rasterizeTriangle(fb, v(0, 2.5), v(8, 2.5), v(0, 6.5), R);
    assert.deepEqual(getPixel(fb, 1, 2), [255, 0, 0, 255]);
    const fb2 = createFramebuffer(8, 8);
    rasterizeTriangle(fb2, v(0, 1.5), v(8, 5.5), v(0, 5.5), R);
    assert.deepEqual(getPixel(fb2, 0, 5), [0, 0, 0, 0]);
  });
  it('REN-004 a 4x4 fan of 8 triangles covers a 16x16 square exactly once', () => {
    const fb = createFramebuffer(16, 16);
    let total = 0;
    const c = v(8, 8);
    const ring = [v(0, 0), v(8, 0), v(16, 0), v(16, 8), v(16, 16), v(8, 16), v(0, 16), v(0, 8)];
    ring.forEach((p, i) => {
      fb.depth.fill(1);
      total += rasterizeTriangle(fb, c, p, ring[(i + 1) % ring.length]!, i % 2 ? R : G);
    });
    assert.equal(total, 256);
  });
  it('REN-005 sub-pixel triangle missing every centre writes nothing', () => {
    const fb = createFramebuffer(4, 4);
    assert.equal(rasterizeTriangle(fb, v(1.1, 1.1), v(1.4, 1.1), v(1.1, 1.4), R), 0);
  });
  it('REN-006 depth is interpolated linearly in screen space', () => {
    const fb = createFramebuffer(16, 16);
    rasterizeTriangle(fb, v(0, 0, 0), v(16, 0, 1), v(0, 16, 0), R);
    assert.ok(Math.abs(getDepth(fb, 7, 0) - 7.5 / 16) < 1e-6);
  });
  it('REN-007 equal depth: first writer wins (strict less-than)', () => {
    const fb = createFramebuffer(8, 8);
    rasterizeTriangle(fb, v(0, 0), v(8, 0), v(0, 8), R);
    rasterizeTriangle(fb, v(0, 0), v(8, 0), v(0, 8), G);
    assert.deepEqual(getPixel(fb, 1, 1), [255, 0, 0, 255]);
  });
  it('REN-008 fragments with depth outside [0, 1] are discarded', () => {
    const fb = createFramebuffer(8, 8);
    assert.equal(rasterizeTriangle(fb, v(0, 0, 1.5), v(8, 0, 1.5), v(0, 8, 1.5), R), 0);
  });
});

describe('REN pipeline', () => {
  const cam = camAt([0, 0, 3], [0, 0, 0]);
  it('REN-010 viewport maps NDC (0,0) to the image centre', () => {
    const fb = createFramebuffer(64, 32);
    drawMesh(fb, createQuad(0.5, 0.5, R), identity(), cameraMatrices(cam, 2), { lit: false });
    assert.deepEqual(getPixel(fb, 32, 16), [255, 0, 0, 255]);
    assert.deepEqual(getPixel(fb, 0, 0), [0, 0, 0, 0]);
  });
  it('REN-011 +Y world is up on screen (row 0 is the top)', () => {
    const fb = createFramebuffer(32, 32);
    drawMesh(fb, createQuad(0.5, 0.5, R), translation([0, 1.5, 0]), cameraMatrices(cam, 1), { lit: false });
    assert.ok(countPixels(fb, R) > 0);
    assert.deepEqual(getPixel(fb, 16, 8), [255, 0, 0, 255]);
    assert.deepEqual(getPixel(fb, 16, 24), [0, 0, 0, 0]);
  });
  it('REN-012 back faces are culled by default and drawn with cullBackFaces=false', () => {
    const back = cameraMatrices(camAt([0, 0, -3], [0, 0, 0]), 1);
    const fb = createFramebuffer(16, 16);
    assert.equal(drawMesh(fb, createQuad(1, 1, R), identity(), back).drawn, 0);
    assert.equal(drawMesh(fb, createQuad(1, 1, R), identity(), back, { cullBackFaces: false }).drawn, 2);
  });
  it('REN-013 nearer box occludes farther box regardless of draw order', () => {
    const m = cameraMatrices(cam, 1);
    for (const order of [0, 1]) {
      const fb = createFramebuffer(32, 32);
      const near = () => drawMesh(fb, createBox([1, 1, 1], R), translation([0, 0, 0.5]), m, { lit: false });
      const far = () => drawMesh(fb, createBox([2, 2, 1], G), translation([0, 0, -1]), m, { lit: false });
      if (order) { far(); near(); } else { near(); far(); }
      assert.deepEqual(getPixel(fb, 16, 16), [255, 0, 0, 255]);
    }
  });
  it('REN-014 flat shading uses the world-space face normal', () => {
    const fb = createFramebuffer(16, 16);
    const light = { direction: [0, -1, 0] as const, ambient: 0.25, diffuse: 0.75 };
    drawMesh(fb, createQuad(4, 4, [200, 200, 200]), identity(), cameraMatrices(cam, 1), { lighting: light });
    assert.deepEqual(getPixel(fb, 8, 8), [50, 50, 50, 255]);
  });
  it('REN-015 rendering is deterministic', () => {
    const run = () => {
      const fb = createFramebuffer(32, 32);
      drawMesh(fb, createBox([1, 1, 1], R), identity(), cameraMatrices(camAt([2, 1.5, 2.5], [0, 0, 0]), 1));
      return Array.from(fb.color);
    };
    assert.deepEqual(run(), run());
  });
});
