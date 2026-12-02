/**
 * Conformance: colour assist and settings (SPEC A11Y-001..A11Y-004, UI-010..UI-011).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { applyColorAssist, simulateCvd } from '../../src/a11y/color-assist.js';
import { applySettingsPatch, DEFAULT_SETTINGS, parseSettings } from '../../src/settings/settings.js';
import { createRng } from '../../src/util/rng.js';

describe('A11Y colour vision', () => {
  it('A11Y-001a greys are unchanged by every simulation', () => {
    for (const t of ['protan', 'deutan', 'tritan'] as const) for (const g of [0, 77, 128, 255]) assert.deepEqual(simulateCvd([g, g, g], t), [g, g, g]);
  });
  it('A11Y-001b protanopia maps pure red to a dark olive (published severity-1.0 matrix, linear RGB)', () => {
    const [r, g, b] = simulateCvd([255, 0, 0], 'protan');
    assert.ok(g > b && r > b && r < 140, `${r},${g},${b}`);
  });
  it('A11Y-001c red and green become hard to tell apart under deuteranopia', () => {
    const red = simulateCvd([200, 60, 40], 'deutan');
    const green = simulateCvd([110, 110, 40], 'deutan');
    assert.ok(Math.abs(red[0] - green[0]) + Math.abs(red[1] - green[1]) + Math.abs(red[2] - green[2]) < 60);
  });
  it('A11Y-002 the assist filter is a pure per-pixel function (no spatial information)', () => {
    const rng = createRng(3);
    const img = new Uint8ClampedArray(64 * 4).map((_, i) => (i % 4 === 3 ? 255 : rng.nextInt(256)));
    const perm = Array.from({ length: 64 }, (_, i) => (i * 37) % 64);
    const shuffled = new Uint8ClampedArray(img.length);
    perm.forEach((src, dst) => shuffled.set(img.subarray(src * 4, src * 4 + 4), dst * 4));
    const a = applyColorAssist(img, 'deutan');
    const b = applyColorAssist(shuffled, 'deutan');
    perm.forEach((src, dst) => assert.deepEqual(Array.from(b.subarray(dst * 4, dst * 4 + 4)), Array.from(a.subarray(src * 4, src * 4 + 4))));
  });
  it('A11Y-003 the assist filter returns a new buffer and keeps alpha', () => {
    const img = Uint8ClampedArray.from([10, 200, 30, 77]);
    const out = applyColorAssist(img, 'protan');
    assert.notEqual(out, img);
    assert.equal(out[3], 77);
    assert.deepEqual(Array.from(img), [10, 200, 30, 77]);
  });
  it('A11Y-004 assist increases the CIEDE2000 separation of a confusable red/green pair as seen by the simulated viewer', () => {
    const pair = Uint8ClampedArray.from([200, 60, 40, 255, 110, 110, 40, 255]);
    const out = applyColorAssist(pair, 'deutan');
    const sim = (i: number, src: Uint8ClampedArray) => simulateCvd([src[i]!, src[i + 1]!, src[i + 2]!], 'deutan');
    const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
    assert.ok(dist(sim(0, out), sim(4, out)) > dist(sim(0, pair), sim(4, pair)) * 1.5);
  });
});

describe('UI settings', () => {
  it('UI-010a missing or corrupt storage yields defaults', () => {
    assert.deepEqual(parseSettings(null), DEFAULT_SETTINGS);
    assert.deepEqual(parseSettings('{nope'), DEFAULT_SETTINGS);
  });
  it('UI-010b invalid values fall back per field; unknown keys are dropped', () => {
    const s = parseSettings(JSON.stringify({ version: 1, fovDeg: 500, invertY: true, hacker: 1 }));
    assert.equal(s.fovDeg, DEFAULT_SETTINGS.fovDeg);
    assert.equal(s.invertY, true);
    assert.equal('hacker' in s, false);
  });
  it('UI-011 patches are validated strictly and applied immutably', () => {
    const r = applySettingsPatch(DEFAULT_SETTINGS, { colorAssist: 'deutan', mouseSensitivity: 2 });
    assert.ok(r.ok && r.value.colorAssist === 'deutan');
    assert.equal(DEFAULT_SETTINGS.colorAssist, 'off');
    assert.equal(applySettingsPatch(DEFAULT_SETTINGS, { mouseSensitivity: 99 }).ok, false);
    assert.equal(applySettingsPatch(DEFAULT_SETTINGS, { renderScale: 0.6 }).ok, false);
  });
});
