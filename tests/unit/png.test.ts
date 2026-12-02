import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { crc32, decodePng, encodePng } from '../../src/render/png.js';

describe('png', () => {
  it('crc32 matches the standard check value', () => {
    assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  });
  it('round-trips RGBA pixels', () => {
    const w = 7, h = 5;
    const px = new Uint8Array(w * h * 4).map((_, i) => (i * 37) & 0xff);
    const img = decodePng(encodePng(w, h, px));
    assert.equal(img.width, w);
    assert.equal(img.height, h);
    assert.deepEqual(Array.from(img.data), Array.from(px));
  });
  it('starts with the PNG signature', () => {
    assert.deepEqual(Array.from(encodePng(1, 1, new Uint8Array(4)).subarray(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
  });
  it('rejects mismatched buffers and corrupt data', () => {
    assert.throws(() => encodePng(2, 2, new Uint8Array(3)), RangeError);
    const bytes = encodePng(2, 2, new Uint8Array(16));
    const bad = bytes.slice();
    bad[20] = bad[20]! ^ 0xff;
    assert.throws(() => decodePng(bad), /CRC/);
    assert.throws(() => decodePng(new Uint8Array(10)), /signature/);
  });
});
