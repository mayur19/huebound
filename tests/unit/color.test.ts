import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ciede2000 } from '../../src/color/ciede2000.js';
import { labToSrgb8, labToXyz, srgb8ToLab, xyzToLab } from '../../src/color/lab.js';
import { linearToSrgb, srgbToLinear } from '../../src/color/srgb.js';
import { CIEDE2000_PAIRS } from '../data/ciede2000-pairs.js';

describe('CIEDE2000 (published 34-pair test data)', () => {
  it('has all 34 published pairs', () => {
    assert.equal(CIEDE2000_PAIRS.length, 34);
  });
  CIEDE2000_PAIRS.forEach((row, i) => {
    it(`pair ${i + 1} matches to 4 decimals`, () => {
      const d = ciede2000([row[0], row[1], row[2]], [row[3], row[4], row[5]]);
      assert.ok(Math.abs(d - row[6]) < 5e-5, `pair ${i + 1}: got ${d.toFixed(6)}, expected ${row[6]}`);
    });
    it(`pair ${i + 1} is symmetric`, () => {
      const a = ciede2000([row[0], row[1], row[2]], [row[3], row[4], row[5]]);
      const b = ciede2000([row[3], row[4], row[5]], [row[0], row[1], row[2]]);
      assert.ok(Math.abs(a - b) < 1e-9);
    });
  });
  it('is zero for identical colours', () => {
    assert.equal(ciede2000([42, 10, -20], [42, 10, -20]), 0);
  });
});

describe('sRGB / XYZ / Lab conversions', () => {
  it('transfer functions round-trip', () => {
    for (let i = 0; i <= 100; i++) {
      const c = i / 100;
      assert.ok(Math.abs(linearToSrgb(srgbToLinear(c)) - c) < 1e-12);
    }
  });
  it('white maps to L*=100, a*=b*=0', () => {
    const [L, a, b] = srgb8ToLab([255, 255, 255]);
    assert.ok(Math.abs(L - 100) < 1e-3 && Math.abs(a) < 1e-2 && Math.abs(b) < 1e-2, `${L} ${a} ${b}`);
  });
  it('black maps to L*=0', () => {
    assert.deepEqual(srgb8ToLab([0, 0, 0]).map((v) => Math.abs(v) < 1e-9), [true, true, true]);
  });
  it('pure sRGB red matches the reference Lab value', () => {
    const [L, a, b] = srgb8ToLab([255, 0, 0]);
    assert.ok(Math.abs(L - 53.24) < 0.01 && Math.abs(a - 80.09) < 0.02 && Math.abs(b - 67.2) < 0.02, `${L} ${a} ${b}`);
  });
  it('mid grey 128 has L* ~ 53.585', () => {
    assert.ok(Math.abs(srgb8ToLab([128, 128, 128])[0] - 53.585) < 0.01);
  });
  it('Lab -> XYZ -> Lab round-trips', () => {
    const lab = [37.5, -12.25, 40] as const;
    const back = xyzToLab(labToXyz(lab));
    lab.forEach((v, i) => assert.ok(Math.abs(back[i]! - v) < 1e-9));
  });
  it('every 8-bit grey round-trips through Lab', () => {
    for (let g = 0; g < 256; g += 5) assert.deepEqual(labToSrgb8(srgb8ToLab([g, g, g])), [g, g, g]);
  });
});
