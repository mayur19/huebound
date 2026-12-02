/**
 * Conformance: camouflage metric on synthetic images (SPEC CAMO-001..CAMO-007).
 * Reference values are listed in SPEC CAMO-REF; tolerance 1e-4 on components, 0.01 on scores.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { borderBand, countMask, dilateMask } from '../../src/camo/mask.js';
import type { CamoBreakdown } from '../../src/camo/metric.js';
import { camouflageFromImages } from '../../src/camo/metric.js';
import { meanSsim, ssimAt } from '../../src/camo/ssim.js';
import type { Rgb } from '../../src/render/framebuffer.js';
import { imageFromFn, paintMask, paintMaskFn, rectMask, solidImage } from '../helpers/images.js';

const W = 64, H = 64;
const GREY: Rgb = [128, 128, 128];
const BG = solidImage(W, H, GREY);
const SQ = rectMask(W, H, 22, 22, 42, 42);
const STRIPES = imageFromFn(W, H, (x) => (x % 8 < 4 ? [40, 90, 160] : [220, 200, 120]));

function expectBreakdown(got: CamoBreakdown, exp: { color: number; structure: number; edge: number; score: number }): void {
  assert.ok(Math.abs(got.color - exp.color) < 1e-4, `color ${got.color} vs ${exp.color}`);
  assert.ok(Math.abs(got.structure - exp.structure) < 1e-4, `structure ${got.structure} vs ${exp.structure}`);
  assert.ok(Math.abs(got.edge - exp.edge) < 1e-4, `edge ${got.edge} vs ${exp.edge}`);
  assert.ok(Math.abs(got.score - exp.score) < 0.01, `score ${got.score} vs ${exp.score}`);
}

const run = (full: Uint8ClampedArray, mask = SQ, background = BG) => camouflageFromImages({ width: W, height: H, full, background, mask });

describe('CAMO masks', () => {
  it('CAMO-002a single pixel dilated by r=1 is a plus of 5', () => {
    const m = new Uint8Array(81); m[40] = 1;
    assert.equal(countMask(dilateMask(m, 9, 9, 1)), 5);
  });
  it('CAMO-002b r=1.5 gives 3x3, r=3 gives 29 pixels', () => {
    const m = new Uint8Array(81); m[40] = 1;
    assert.equal(countMask(dilateMask(m, 9, 9, 1.5)), 9);
    assert.equal(countMask(dilateMask(m, 9, 9, 3)), 29);
  });
  it('CAMO-002c dilation is clipped at the image border', () => {
    const m = new Uint8Array(81); m[0] = 1;
    assert.equal(countMask(dilateMask(m, 9, 9, 3)), 11);
  });
  it('CAMO-002d band of a 20x20 square with r=3 has 256 pixels and excludes the square', () => {
    const band = borderBand(SQ, W, H, 3);
    assert.equal(countMask(band), 256);
    SQ.forEach((v, i) => { if (v) assert.equal(band[i], 0); });
  });
  it('CAMO-002e dilateMask does not mutate its input', () => {
    const copy = Uint8Array.from(SQ);
    dilateMask(SQ, W, H, 3);
    assert.deepEqual(Array.from(SQ), Array.from(copy));
  });
});

describe('CAMO SSIM', () => {
  it('CAMO-004a identical images give 1 everywhere', () => {
    assert.ok(Math.abs(ssimAt(STRIPES, STRIPES, W, H, 10, 10) - 1) < 1e-12);
    assert.ok(Math.abs(meanSsim(STRIPES, STRIPES, W, H) - 1) < 1e-12);
  });
  it('CAMO-004b two flat images: (2ab + C1) / (a^2 + b^2 + C1)', () => {
    const a = solidImage(16, 16, [255, 255, 255]);
    const b = solidImage(16, 16, GREY);
    const c1 = (0.01 * 255) ** 2;
    const expected = (2 * 255 * 128 + c1) / (255 * 255 + 128 * 128 + c1);
    assert.ok(Math.abs(ssimAt(a, b, 16, 16, 8, 8) - expected) < 1e-9);
  });
  it('CAMO-004c windows are clipped at the border (corner window has 16 pixels)', () => {
    const a = imageFromFn(8, 8, (x, y) => (x + y < 2 ? [255, 255, 255] : [0, 0, 0]));
    const b = imageFromFn(8, 8, (x, y) => (x + y < 2 ? [0, 0, 0] : [0, 0, 0]));
    // Clipped 4x4 window: a has 3 white pixels of 16 -> luma mean 47.8125; b is flat black.
    const ma = (3 * 255) / 16;
    const c1 = (0.01 * 255) ** 2;
    const c2 = (0.03 * 255) ** 2;
    const va = (3 * (255 - ma) ** 2 + 13 * ma * ma) / 16;
    const expected = (c1 * c2) / ((ma * ma + c1) * (va + c2));
    assert.ok(Math.abs(ssimAt(a, b, 8, 8, 0, 0) - expected) < 1e-9);
  });
  it('CAMO-004d meanSsim honours the region mask', () => {
    const a = solidImage(16, 16, GREY);
    const b = paintMask(a, rectMask(16, 16, 0, 0, 4, 16), [0, 0, 0]);
    assert.ok(Math.abs(meanSsim(a, b, 16, 16, rectMask(16, 16, 12, 0, 16, 16)) - 1) < 1e-12);
    assert.ok(meanSsim(a, b, 16, 16) < 1);
  });
});

describe('CAMO single-view reference scenarios (SPEC CAMO-REF)', () => {
  it('CAMO-REF-A perfect match scores 100', () => expectBreakdown(run(BG), { color: 1, structure: 1, edge: 1, score: 100 }));
  it('CAMO-REF-B white square on grey', () => expectBreakdown(run(paintMask(BG, SQ, [255, 255, 255])), { color: 0.036012, structure: 0.253545, edge: 0.036012, score: 10.127206 }));
  it('CAMO-REF-C black square on grey', () => expectBreakdown(run(paintMask(BG, SQ, [0, 0, 0])), { color: 0.018436, structure: 0.011491, edge: 0.018436, score: 1.63526 }));
  it('CAMO-REF-D near-match grey 138', () => expectBreakdown(run(paintMask(BG, SQ, [138, 138, 138])), { color: 0.693725, structure: 0.832679, edge: 0.693725, score: 73.541076 }));
  it('CAMO-REF-E red square', () => expectBreakdown(run(paintMask(BG, SQ, [200, 40, 40])), { color: 0.053261, structure: 0.400058, edge: 0.053261, score: 15.729995 }));
  it('CAMO-REF-F half matched, half white', () => {
    const full = paintMaskFn(BG, SQ, W, (x) => (x < 32 ? GREY : [255, 255, 255]));
    expectBreakdown(run(full), { color: 0.189769, structure: 0.461446, edge: 0.189769, score: 27.127225 });
  });
  it('CAMO-REF-G matched stripes score 100', () => expectBreakdown(run(STRIPES, SQ, STRIPES), { color: 1, structure: 1, edge: 1, score: 100 }));
  it('CAMO-REF-H flat average colour over stripes', () => {
    expectBreakdown(run(paintMask(STRIPES, SQ, [130, 145, 140]), SQ, STRIPES), { color: 0.049746, structure: 0.4885, edge: 0.049746, score: 18.137216 });
  });
  it('CAMO-REF-I stripes with the wrong phase', () => {
    const full = paintMaskFn(STRIPES, SQ, W, (x) => ((x + 4) % 8 < 4 ? [40, 90, 160] : [220, 200, 120]));
    expectBreakdown(run(full, SQ, STRIPES), { color: 0.002118, structure: 0, edge: 0.002118, score: 0.148288 });
  });
  it('CAMO-REF-J fewer than 16 visible pixels counts as occluded (score 100)', () => {
    const m = rectMask(W, H, 0, 0, 3, 5);
    const r = run(paintMask(BG, m, [255, 255, 255]), m);
    assert.equal(r.occluded, true);
    assert.equal(r.maskPixels, 15);
    assert.equal(r.score, 100);
  });
  it('CAMO-REF-K square touching the image corner', () => {
    const m = rectMask(W, H, 0, 0, 20, 20);
    expectBreakdown(run(paintMask(BG, m, [255, 255, 255]), m), { color: 0.036012, structure: 0.450898, edge: 0.036012, score: 16.047795 });
  });
  it('CAMO-REF-L black outline only', () => {
    const full = paintMaskFn(BG, SQ, W, (x, y) => (x === 22 || x === 41 || y === 22 || y === 41 ? [0, 0, 0] : GREY));
    expectBreakdown(run(full), { color: 0.468249, structure: 0.241628, edge: 0.018436, score: 31.03 });
  });
});

describe('CAMO properties', () => {
  it('CAMO-006 closer colours never score lower (monotone in grey level)', () => {
    let prev = -1;
    for (const g of [255, 220, 190, 160, 140, 130, 128]) {
      const s = run(paintMask(BG, SQ, [g, g, g])).score;
      assert.ok(s >= prev, `grey ${g}: ${s} < ${prev}`);
      prev = s;
    }
  });
  it('CAMO-007 translation invariance on a uniform background', () => {
    const a = run(paintMask(BG, SQ, [200, 40, 40])).score;
    const m = rectMask(W, H, 30, 10, 50, 30);
    const b = run(paintMask(BG, m, [200, 40, 40]), m).score;
    assert.ok(Math.abs(a - b) < 1e-9);
  });
  it('CAMO-007b scores are within [0, 100] and inputs are not mutated', () => {
    const full = paintMask(BG, SQ, [12, 250, 3]);
    const copy = Uint8ClampedArray.from(full);
    const r = run(full);
    assert.ok(r.score >= 0 && r.score <= 100);
    assert.deepEqual(Array.from(full), Array.from(copy));
  });
});
