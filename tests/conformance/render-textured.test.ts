/**
 * Conformance: textured pipeline, perspective correctness, Gouraud (SPEC REN-040..REN-048, REN-070).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { identity } from '../../src/math/mat4.js';
import { createBox, createCylinder, createQuad } from '../../src/mesh/primitives.js';
import { computeVertexNormals } from '../../src/mesh/normals.js';
import type { Mesh } from '../../src/mesh/mesh.js';
import { cameraMatrices } from '../../src/render/camera.js';
import { createFramebuffer, getPixel } from '../../src/render/framebuffer.js';
import { renderRoomFrame } from '../../src/render/room-renderer.js';
import { drawTexturedMesh } from '../../src/render/textured.js';
import { createTexture, textureFromFn } from '../../src/render/texture.js';
import { KITCHEN } from '../../src/rooms/kitchen.js';
import { camAt } from '../helpers/scene.js';
import { floorQuad, pixelRay } from '../helpers/floor.js';

const CELL = textureFromFn(8, 8, (x, y) => [x * 32 + 16, y * 32 + 16, 128, 255]);
const WHITE = createTexture(1, 1, Uint8ClampedArray.from([255, 255, 255, 255]));
const base = { filter: 'nearest', wrap: 'clamp', shading: 'unlit' } as const;

describe('REN textured pipeline', () => {
  it('REN-040 a screen-filling quad shows an 8x8 texture as 8x8-pixel blocks', () => {
    const fb = createFramebuffer(64, 64);
    drawTexturedMesh(fb, createQuad(2, 2, [255, 255, 255]), identity(), cameraMatrices(camAt([0, 0, 1], [0, 0, 0]), 1), { ...base, texture: CELL });
    for (const [x, y] of [[0, 0], [9, 3], [63, 63], [20, 50], [40, 12]] as const) {
      assert.deepEqual(getPixel(fb, x, y), [Math.floor(x / 8) * 32 + 16, Math.floor(y / 8) * 32 + 16, 128, 255], `pixel ${x},${y}`);
    }
  });
  it('REN-041 texel colour is modulated by the face colour', () => {
    const fb = createFramebuffer(16, 16);
    drawTexturedMesh(fb, createQuad(2, 2, [200, 100, 50]), identity(), cameraMatrices(camAt([0, 0, 1], [0, 0, 0]), 1), { ...base, texture: WHITE });
    assert.deepEqual(getPixel(fb, 8, 8), [200, 100, 50, 255]);
  });
  it('REN-042 UVs are perspective-correct on a receding floor (>= 98% of sampled pixels)', () => {
    const cam = camAt([0, 1.2, 5.5], [0, 0, -2], Math.PI / 3);
    const W = 96, H = 64;
    const fb = createFramebuffer(W, H);
    drawTexturedMesh(fb, floorQuad(), identity(), cameraMatrices(cam, W / H), { ...base, texture: CELL });
    let checked = 0, good = 0;
    for (let py = 0; py < H; py += 3) for (let px = 0; px < W; px += 3) {
      const r = pixelRay(cam, W, H, px, py);
      if (r.dir[1] >= 0) continue;
      const t = -r.origin[1] / r.dir[1];
      const x = r.origin[0] + t * r.dir[0], z = r.origin[2] + t * r.dir[2];
      const u = (x + 4) / 8 * 8, v = (z + 4) / 8 * 8;
      if (u < 0 || u >= 8 || v < 0 || v >= 8) continue;
      if (Math.abs(u - Math.round(u)) < 0.05 || Math.abs(v - Math.round(v)) < 0.05) continue;
      checked++;
      const p = getPixel(fb, px, py);
      if (p[0] === Math.floor(u) * 32 + 16 && p[1] === Math.floor(v) * 32 + 16) good++;
    }
    assert.ok(checked > 200, `only ${checked} samples`);
    assert.ok(good / checked >= 0.98, `${good}/${checked} perspective-correct`);
  });
  it('REN-043 a floor crossing the near plane is clipped, not dropped (no holes at the bottom row)', () => {
    const W = 64, H = 48;
    const fb = createFramebuffer(W, H);
    drawTexturedMesh(fb, floorQuad(), identity(), cameraMatrices(camAt([0, 0.3, 0], [0, 0.3, -1], Math.PI / 2), W / H), { ...base, texture: WHITE });
    for (let x = 0; x < W; x++) assert.equal(getPixel(fb, x, H - 1)[3], 255, `hole at x=${x}`);
  });
  it('REN-044 back faces are culled in the textured pipeline too', () => {
    const fb = createFramebuffer(16, 16);
    const s = drawTexturedMesh(fb, createQuad(2, 2, [255, 255, 255]), identity(), cameraMatrices(camAt([0, 0, -1], [0, 0, 0]), 1), { ...base, texture: WHITE });
    assert.equal(s.drawn, 0);
  });
  it('REN-045 flat shading is constant across one face', () => {
    const fb = createFramebuffer(64, 64);
    drawTexturedMesh(fb, createBox([1, 1, 1], [255, 255, 255]), identity(), cameraMatrices(camAt([0, 0, 2], [0, 0, 0]), 1), { ...base, texture: WHITE, shading: 'flat' });
    assert.deepEqual(getPixel(fb, 28, 32), getPixel(fb, 36, 32));
  });
  it('REN-046 Gouraud shading varies smoothly across a cylinder face row', () => {
    const fb = createFramebuffer(96, 96);
    drawTexturedMesh(fb, createCylinder(1, 2, 12, [255, 255, 255]), identity(), cameraMatrices(camAt([0, 0, 3], [0, 0, 0]), 1), {
      ...base, texture: WHITE, shading: 'gouraud', lighting: { direction: [-1, 0, 0], ambient: 0.1, diffuse: 0.9 },
    });
    const row = Array.from({ length: 96 }, (_, x) => getPixel(fb, x, 48)).filter((p) => p[3] === 255).map((p) => p[0]);
    assert.ok(new Set(row).size > 20, `only ${new Set(row).size} distinct shades`);
  });
});

describe('REN vertex normals', () => {
  it('REN-047 vertices at the same position are welded: a box corner gets the 3-face average', () => {
    const n = computeVertexNormals(createBox([1, 1, 1], [0, 0, 0]));
    const s = 1 / Math.sqrt(3);
    // Vertex 0 of createBox is (-0.5, -0.5, 0.5).
    [-s, -s, s].forEach((e, i) => assert.ok(Math.abs(n[i]! - e) < 1e-6, `component ${i}: ${n[i]}`));
  });
  it('REN-048 a vertex shared by two perpendicular equal-area faces averages them', () => {
    const m: Mesh = {
      positions: Float32Array.from([0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 1, 0]),
      indices: Uint32Array.from([0, 1, 2, 0, 1, 3]),
      faceColors: new Uint8Array(6),
      uvs: new Float32Array(8),
    };
    const n = computeVertexNormals(m);
    const s = Math.SQRT1_2;
    [0, s, s].forEach((e, i) => assert.ok(Math.abs(n[i]! - e) < 1e-6, `component ${i}: ${n[i]}`));
  });
});

describe('REN performance', () => {
  it('REN-070 kitchen at 640x360 renders in <= 33 ms per frame (mean of 30)', () => {
    const fb = createFramebuffer(640, 360);
    const cam = camAt([3, 1.6, 3], [0, 1, 0], Math.PI / 3);
    renderRoomFrame(fb, KITCHEN, cam);
    const t0 = performance.now();
    for (let i = 0; i < 30; i++) renderRoomFrame(fb, KITCHEN, cam);
    const ms = (performance.now() - t0) / 30;
    assert.ok(ms <= 33, `${ms.toFixed(1)} ms per frame`);
  });
  it('REN-071 culling skips objects behind the camera', () => {
    const fb = createFramebuffer(160, 90);
    const s = renderRoomFrame(fb, KITCHEN, camAt([0, 1.6, 3.5], [0, 1.6, 6]));
    assert.ok(s.objectsVisible < s.objectsTotal);
  });
});
