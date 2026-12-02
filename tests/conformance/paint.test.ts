/**
 * Conformance: painting (SPEC PAINT-001..PAINT-033).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { identity } from '../../src/math/mat4.js';
import type { Mesh } from '../../src/mesh/mesh.js';
import { createBox, createQuad } from '../../src/mesh/primitives.js';
import { paintStroke, texelSurfacePoint } from '../../src/paint/brush.js';
import { eyedropColor, eyedropPattern } from '../../src/paint/eyedropper.js';
import { createHistory, historyBytes, pushEdit, redo, undo } from '../../src/paint/history.js';
import { applyStencil, computeUvIslands, fillIsland } from '../../src/paint/islands.js';
import { createFramebuffer } from '../../src/render/framebuffer.js';
import { getTexel, textureFromFn } from '../../src/render/texture.js';
import { countColor, FRONT_VIEW, quadTarget, seamStrip, WHITE_TEX } from '../helpers/paint.js';
import { camAt } from '../helpers/scene.js';

const RED = [255, 0, 0] as const;
const A = [10, 20, 30] as const;
const B = [200, 210, 220] as const;

describe('PAINT brush projection', () => {
  it('PAINT-001 a dab of radius 4 at the centre paints exactly 52 texels', () => {
    const out = paintStroke(quadTarget(), FRONT_VIEW, { points: [[32, 32]], radiusPx: 4, color: RED });
    assert.equal(countColor(out, RED), 52);
  });
  it('PAINT-002 a horizontal stroke paints a capsule of 140 texels', () => {
    const out = paintStroke(quadTarget(), FRONT_VIEW, { points: [[16, 32], [48, 32]], radiusPx: 2, color: RED });
    assert.equal(countColor(out, RED), 140);
  });
  it('PAINT-003 painting returns a new texture and leaves the input untouched', () => {
    const target = quadTarget();
    const before = Array.from(target.texture.data);
    const out = paintStroke(target, FRONT_VIEW, { points: [[32, 32]], radiusPx: 6, color: RED });
    assert.notEqual(out, target.texture);
    assert.deepEqual(Array.from(target.texture.data), before);
  });
  it('PAINT-004 back-facing surfaces are not painted', () => {
    const out = paintStroke(quadTarget(), { ...FRONT_VIEW, camera: camAt([0, 0, -1], [0, 0, 0]) }, { points: [[32, 32]], radiusPx: 20, color: RED });
    assert.equal(countColor(out, RED), 0);
  });
  it('PAINT-005 self-occluded texels are not painted', () => {
    const mesh: Mesh = {
      positions: Float32Array.from([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0, -1, -1, -0.5, 1, -1, -0.5, 1, 1, -0.5, -1, 1, -0.5]),
      uvs: Float32Array.from([0, 1, 0.5, 1, 0.5, 0, 0, 0, 0.5, 1, 1, 1, 1, 0, 0.5, 0]),
      indices: Uint32Array.from([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]),
      faceColors: new Uint8Array(12).fill(255),
    };
    const out = paintStroke({ mesh, model: identity(), texture: WHITE_TEX() }, { ...FRONT_VIEW, camera: camAt([0, 0, 1.5], [0, 0, 0]) }, { points: [[32, 32]], radiusPx: 200, color: RED });
    assert.deepEqual(getTexel(out, 16, 32).slice(0, 3), [...RED]);
    assert.deepEqual(getTexel(out, 48, 32).slice(0, 3), [255, 255, 255], 'centre of the back quad is hidden');
    assert.deepEqual(getTexel(out, 33, 1).slice(0, 3), [...RED], 'corner of the back quad is visible');
  });
  it('PAINT-006 a stroke across a UV seam paints both islands', () => {
    const target = { mesh: seamStrip(), model: identity(), texture: WHITE_TEX() };
    const view = { camera: camAt([0, 0, 1], [0, 0, 0]), width: 64, height: 64 };
    const out = paintStroke(target, view, { points: [[32, 20], [32, 44]], radiusPx: 3, color: RED });
    assert.deepEqual(getTexel(out, 31, 32).slice(0, 3), [...RED], 'left island edge u~0.5');
    assert.deepEqual(getTexel(out, 63, 32).slice(0, 3), [...RED], 'right island edge u~1');
    assert.deepEqual(getTexel(out, 40, 32).slice(0, 3), [255, 255, 255]);
  });
  it('PAINT-007 texelSurfacePoint returns barycentrics summing to 1, null outside UV coverage', () => {
    const p = texelSurfacePoint(quadTarget(), 10, 50);
    assert.ok(p !== null && Math.abs(p.bary[0] + p.bary[1] + p.bary[2] - 1) < 1e-9);
    const half = { mesh: { ...createQuad(2, 2, [255, 255, 255]), uvs: Float32Array.from([0, 0.5, 0.5, 0.5, 0.5, 0, 0, 0]) }, model: identity(), texture: WHITE_TEX() };
    assert.equal(texelSurfacePoint(half, 60, 60), null);
  });
});

describe('PAINT islands, fill, stencils', () => {
  it('PAINT-010a a quad is one island; the seam strip is two', () => {
    assert.deepEqual(Array.from(computeUvIslands(createQuad(1, 1, [0, 0, 0]))), [0, 0]);
    assert.deepEqual(Array.from(computeUvIslands(seamStrip())), [0, 0, 1, 1]);
  });
  it('PAINT-010b every face of a box is its own island', () => {
    assert.equal(new Set(computeUvIslands(createBox([1, 1, 1], [0, 0, 0]))).size, 6);
  });
  it('PAINT-011a fill paints the island without crossing into the neighbouring island', () => {
    const out = fillIsland({ mesh: seamStrip(), model: identity(), texture: WHITE_TEX() }, 0, RED);
    assert.equal(countColor(out, RED), 2048);
    assert.deepEqual(getTexel(out, 32, 10).slice(0, 3), [255, 255, 255]);
  });
  it('PAINT-011b fill adds a 2-texel gutter around a free-standing island', () => {
    const mesh = { ...createQuad(2, 2, [255, 255, 255]), uvs: Float32Array.from([0.25, 0.75, 0.75, 0.75, 0.75, 0.25, 0.25, 0.25]) };
    const out = fillIsland({ mesh, model: identity(), texture: WHITE_TEX() }, 1, RED);
    assert.equal(countColor(out, RED), 36 * 36);
  });
  it('PAINT-012a checker stencil with 4-texel cells', () => {
    const out = applyStencil(quadTarget(), 0, { kind: 'checker', cell: 4 }, [A, B]);
    assert.deepEqual(getTexel(out, 0, 0).slice(0, 3), [...A]);
    assert.deepEqual(getTexel(out, 4, 0).slice(0, 3), [...B]);
    assert.deepEqual(getTexel(out, 4, 4).slice(0, 3), [...A]);
    assert.equal(countColor(out, A), 2048);
  });
  it('PAINT-012b horizontal stripes (angle 90) with period 8', () => {
    const out = applyStencil(quadTarget(), 0, { kind: 'stripes', period: 8, angleDeg: 90 }, [A, B]);
    assert.deepEqual(getTexel(out, 9, 3).slice(0, 3), [...A]);
    assert.deepEqual(getTexel(out, 9, 4).slice(0, 3), [...B]);
  });
  it('PAINT-012c dots of radius 2 on an 8-texel lattice', () => {
    const out = applyStencil(quadTarget(), 0, { kind: 'dots', spacing: 8, radius: 2 }, [A, B]);
    assert.deepEqual(getTexel(out, 4, 4).slice(0, 3), [...A]);
    assert.deepEqual(getTexel(out, 0, 0).slice(0, 3), [...B]);
  });
  it('PAINT-012d stencils only touch the chosen island', () => {
    const out = applyStencil({ mesh: seamStrip(), model: identity(), texture: WHITE_TEX() }, 2, { kind: 'checker', cell: 2 }, [A, B]);
    assert.deepEqual(getTexel(out, 5, 5).slice(0, 3), [255, 255, 255]);
  });
});

describe('PAINT eyedropper', () => {
  const fb = createFramebuffer(4, 4);
  for (let i = 0; i < 16; i++) fb.color.set([i * 10, 0, 255 - i * 10, 255], i * 4);
  it('PAINT-020a radius 0 returns the pixel', () => assert.deepEqual(eyedropColor(fb, 2, 1, 0), [60, 0, 195]));
  it('PAINT-020b radius 1 averages the 3x3 window (rounded)', () => assert.deepEqual(eyedropColor(fb, 1, 1, 1), [50, 0, 205]));
  it('PAINT-020c the window is clipped at the corner', () => assert.deepEqual(eyedropColor(fb, 0, 0, 1), [25, 0, 230]));
  it('PAINT-021 pattern copies a clamped size x size patch', () => {
    const p = eyedropPattern(fb, 0, 0, 2);
    assert.equal(p.width, 2);
    assert.deepEqual(Array.from(p.data.subarray(0, 4)), [0, 0, 255, 255]);
    assert.deepEqual(Array.from(eyedropPattern(fb, 3, 3, 2).data.subarray(0, 4)), [100, 0, 155, 255]);
  });
});

describe('PAINT undo/redo', () => {
  const t0 = WHITE_TEX(16);
  const edit = (i: number) => textureFromFn(16, 16, (x, y) => (x === i && y === i ? [i, 0, 0, 255] : [255, 255, 255, 255]));
  it('PAINT-030 undo restores the exact previous texture', () => {
    let h = createHistory(t0);
    h = pushEdit(h, edit(1));
    h = pushEdit(h, edit(2));
    h = undo(h);
    assert.deepEqual(Array.from(h.current.data), Array.from(edit(1).data));
    h = undo(h);
    assert.deepEqual(Array.from(h.current.data), Array.from(t0.data));
  });
  it('PAINT-031 redo re-applies and a new edit clears the redo stack', () => {
    let h = pushEdit(createHistory(t0), edit(3));
    h = redo(undo(h));
    assert.deepEqual(Array.from(h.current.data), Array.from(edit(3).data));
    h = pushEdit(undo(h), edit(4));
    assert.equal(h.redoDepth, 0);
  });
  it('PAINT-032 depth is capped at 50 and undo past the end is a no-op', () => {
    let h = createHistory(t0);
    for (let i = 0; i < 60; i++) h = pushEdit(h, edit(i % 16));
    assert.equal(h.undoDepth, 50);
    for (let i = 0; i < 55; i++) h = undo(h);
    assert.equal(h.undoDepth, 0);
  });
  it('PAINT-033 history stores diffs, not full copies', () => {
    const big = textureFromFn(256, 256, () => [255, 255, 255, 255]);
    let h = createHistory(big);
    for (let i = 0; i < 40; i++) {
      h = pushEdit(h, textureFromFn(256, 256, (x, y) => (x >= i && x < i + 8 && y < 8 ? [0, 0, 0, 255] : [255, 255, 255, 255])));
    }
    assert.ok(historyBytes(h) < 256 * 256 * 4, `${historyBytes(h)} bytes`);
  });
});
