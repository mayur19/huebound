/**
 * Conformance: multi-view camouflage score on real rooms (SPEC CAMO-008..CAMO-010).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { camouflageScore, CAMO_VIEW_COUNT, standardViewpoints } from '../../src/camo/metric.js';
import { compose, translation } from '../../src/math/mat4.js';
import { createMannequin } from '../../src/mesh/mannequin.js';
import { recolorMesh, transformMesh } from '../../src/mesh/mesh.js';
import { createBox } from '../../src/mesh/primitives.js';
import { KITCHEN } from '../../src/rooms/kitchen.js';

const whiteHider = () => transformMesh(createMannequin().mesh, translation([0, 0, 2]));

describe('CAMO viewpoints', () => {
  it('CAMO-008a there are 8 viewpoints at 1.6 m height', () => {
    const v = standardViewpoints(KITCHEN, [0, 0.9, 2]);
    assert.equal(v.length, CAMO_VIEW_COUNT);
    for (const p of v) assert.equal(p[1], 1.6);
  });
  it('CAMO-008b unclamped viewpoints lie 3 m from the focus horizontally, k=0 on +Z', () => {
    const v = standardViewpoints({ ...KITCHEN, size: [20, 3, 20] }, [0, 0.9, 0]);
    assert.ok(Math.abs(v[0]![0]) < 1e-9 && Math.abs(v[0]![2] - 3) < 1e-9);
    assert.ok(Math.abs(v[2]![0] - 3) < 1e-9 && Math.abs(v[2]![2]) < 1e-9);
    for (const p of v) assert.ok(Math.abs(Math.hypot(p[0], p[2]) - 3) < 1e-9);
  });
  it('CAMO-008c viewpoints are clamped 0.3 m inside the walls', () => {
    for (const p of standardViewpoints(KITCHEN, [3.5, 0.9, 3.5])) {
      assert.ok(p[0] <= 3.7 + 1e-9 && p[0] >= -3.7 - 1e-9 && p[2] <= 3.7 + 1e-9 && p[2] >= -3.7 - 1e-9);
    }
  });
});

describe('CAMO scene scores', () => {
  it('CAMO-009a a white mannequin in the open kitchen scores below 40', () => {
    const r = camouflageScore({ room: KITCHEN, hider: whiteHider(), focus: [0, 0.9, 2] });
    assert.equal(r.views.length, 8);
    assert.ok(r.score < 40, `score ${r.score}`);
  });
  it('CAMO-009b the final score is 0.5 * mean + 0.5 * min', () => {
    const r = camouflageScore({ room: KITCHEN, hider: whiteHider(), focus: [0, 0.9, 2] });
    const s = r.views.map((v) => v.score);
    const expected = 0.5 * (s.reduce((a, b) => a + b, 0) / s.length) + 0.5 * Math.min(...s);
    assert.ok(Math.abs(r.score - expected) < 1e-9);
  });
  it('CAMO-009c a hider painted the floor colour lying flat scores higher than a white one', () => {
    const flat = transformMesh(recolorMesh(createBox([0.6, 0.05, 1.7], KITCHEN.floorColor), KITCHEN.floorColor), translation([0, 0.026, 2]));
    const white = transformMesh(createBox([0.6, 0.05, 1.7], [255, 255, 255]), translation([0, 0.026, 2]));
    const a = camouflageScore({ room: KITCHEN, hider: flat, focus: [0, 0.05, 2] }).score;
    const b = camouflageScore({ room: KITCHEN, hider: white, focus: [0, 0.05, 2] }).score;
    assert.ok(a > b + 20, `${a} vs ${b}`);
  });
  it('CAMO-010a a hider entirely inside a solid prop is occluded from every view (score 100)', () => {
    const hidden = transformMesh(createBox([0.2, 0.2, 0.2], [255, 0, 0]), compose(translation([-3.4, 1, -3.5])));
    const r = camouflageScore({ room: KITCHEN, hider: hidden, focus: [-3.4, 1, -3.5] });
    assert.ok(r.views.every((v) => v.occluded));
    assert.equal(r.score, 100);
  });
  it('CAMO-010b the metric is deterministic', () => {
    const a = camouflageScore({ room: KITCHEN, hider: whiteHider(), focus: [0, 0.9, 2] });
    const b = camouflageScore({ room: KITCHEN, hider: whiteHider(), focus: [0, 0.9, 2] });
    assert.deepEqual(a, b);
  });
});
