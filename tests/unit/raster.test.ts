import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { identity } from '../../src/math/mat4.js';
import { createBox, createQuad } from '../../src/mesh/primitives.js';
import { cameraMatrices } from '../../src/render/camera.js';
import { clearFramebuffer, countPixels, createFramebuffer, getDepth, getPixel } from '../../src/render/framebuffer.js';
import { drawMesh } from '../../src/render/pipeline.js';
import { rasterizeTriangle } from '../../src/render/raster.js';

const RED = [255, 0, 0] as const;
const GREEN = [0, 255, 0] as const;

describe('framebuffer', () => {
  it('rejects invalid sizes', () => {
    assert.throws(() => createFramebuffer(0, 10), RangeError);
    assert.throws(() => createFramebuffer(10.5, 10), RangeError);
  });
  it('clears color and depth', () => {
    const fb = createFramebuffer(4, 3);
    clearFramebuffer(fb, [1, 2, 3, 255]);
    assert.deepEqual(getPixel(fb, 3, 2), [1, 2, 3, 255]);
    assert.equal(getDepth(fb, 0, 0), 1);
  });
  it('getPixel bounds-checks', () => assert.throws(() => getPixel(createFramebuffer(2, 2), 2, 0), RangeError));
});

describe('rasterizeTriangle', () => {
  it('covers pixel centres inside an axis-aligned right triangle', () => {
    const fb = createFramebuffer(8, 8);
    const n = rasterizeTriangle(fb, { x: 0, y: 0, z: 0.5 }, { x: 8, y: 0, z: 0.5 }, { x: 0, y: 8, z: 0.5 }, RED);
    // Pixel (x, y) centre is inside iff x + y + 1 < 8, or == 8 on the hypotenuse (not top-left => excluded).
    assert.equal(n, 28);
    assert.deepEqual(getPixel(fb, 0, 0), [255, 0, 0, 255]);
    assert.deepEqual(getPixel(fb, 7, 7), [0, 0, 0, 0]);
  });
  it('is winding independent', () => {
    const a = createFramebuffer(8, 8);
    const b = createFramebuffer(8, 8);
    rasterizeTriangle(a, { x: 1, y: 1, z: 0 }, { x: 7, y: 2, z: 0 }, { x: 3, y: 7, z: 0 }, RED);
    rasterizeTriangle(b, { x: 1, y: 1, z: 0 }, { x: 3, y: 7, z: 0 }, { x: 7, y: 2, z: 0 }, RED);
    assert.deepEqual(Array.from(a.color), Array.from(b.color));
  });
  it('two triangles sharing a diagonal cover a square exactly once (top-left rule)', () => {
    const fb = createFramebuffer(16, 16);
    const p = [{ x: 2, y: 2, z: 0.5 }, { x: 14, y: 2, z: 0.5 }, { x: 14, y: 14, z: 0.5 }, { x: 2, y: 14, z: 0.5 }];
    const n1 = rasterizeTriangle(fb, p[0]!, p[1]!, p[2]!, RED);
    fb.depth.fill(1);
    const n2 = rasterizeTriangle(fb, p[0]!, p[2]!, p[3]!, GREEN);
    assert.equal(n1 + n2, 144);
    assert.equal(countPixels(fb, RED) + countPixels(fb, GREEN), 144);
  });
  it('depth test keeps the nearer triangle regardless of draw order', () => {
    const fb = createFramebuffer(8, 8);
    const tri = (z: number) => [{ x: 0, y: 0, z }, { x: 8, y: 0, z }, { x: 0, y: 8, z }] as const;
    rasterizeTriangle(fb, ...tri(0.3), RED);
    rasterizeTriangle(fb, ...tri(0.6), GREEN);
    assert.deepEqual(getPixel(fb, 1, 1), [255, 0, 0, 255]);
    assert.ok(Math.abs(getDepth(fb, 1, 1) - 0.3) < 1e-6);
  });
  it('degenerate triangles draw nothing', () => {
    const fb = createFramebuffer(8, 8);
    assert.equal(rasterizeTriangle(fb, { x: 0, y: 0, z: 0 }, { x: 4, y: 4, z: 0 }, { x: 8, y: 8, z: 0 }, RED), 0);
  });
  it('clamps to the viewport', () => {
    const fb = createFramebuffer(4, 4);
    assert.equal(rasterizeTriangle(fb, { x: -100, y: -100, z: 0.5 }, { x: 200, y: -100, z: 0.5 }, { x: -100, y: 200, z: 0.5 }, RED), 16);
  });
});

describe('drawMesh', () => {
  const cam = { eye: [0, 0, 3] as const, target: [0, 0, 0] as const, up: [0, 1, 0] as const, fovYRad: Math.PI / 2, near: 0.1, far: 10 };
  it('draws a front-facing quad and culls its back side', () => {
    const fb = createFramebuffer(32, 32);
    const m = cameraMatrices(cam, 1);
    const s = drawMesh(fb, createQuad(1, 1, RED), identity(), m, { lit: false });
    assert.equal(s.drawn, 2);
    assert.deepEqual(getPixel(fb, 16, 16), [255, 0, 0, 255]);
    const back = drawMesh(createFramebuffer(32, 32), createQuad(1, 1, RED), identity(), cameraMatrices({ ...cam, eye: [0, 0, -3] }, 1));
    assert.equal(back.culled, 2);
  });
  it('a quad of half-width 1 at distance 3 with 90deg fov covers the expected width', () => {
    const fb = createFramebuffer(60, 60);
    drawMesh(fb, createQuad(2, 2, RED), identity(), cameraMatrices(cam, 1), { lit: false });
    // Projected half-width = 1/3 of the half-viewport = 10px -> 20x20 pixels.
    assert.equal(countPixels(fb, RED), 400);
  });
  it('a closed box shows at most 3 faces and culls the rest', () => {
    const fb = createFramebuffer(64, 64);
    const s = drawMesh(fb, createBox([1, 1, 1], RED), identity(), cameraMatrices({ ...cam, eye: [2, 2, 2] }, 1));
    assert.equal(s.drawn, 6);
    assert.equal(s.culled, 6);
  });
  it('rejects triangles crossing the near plane (v0 behaviour)', () => {
    const fb = createFramebuffer(32, 32);
    const s = drawMesh(fb, createQuad(20, 20, RED), identity(), cameraMatrices({ ...cam, eye: [0, 0, 0.05] }, 1));
    assert.equal(s.nearRejected, 2);
  });
  it('applies Lambert flat shading', () => {
    const fb = createFramebuffer(16, 16);
    const light = { direction: [0, 0, -1] as const, ambient: 0.2, diffuse: 0.5 };
    drawMesh(fb, createQuad(4, 4, [200, 100, 50]), identity(), cameraMatrices(cam, 1), { lighting: light });
    assert.deepEqual(getPixel(fb, 8, 8), [140, 70, 35, 255]);
  });
});
