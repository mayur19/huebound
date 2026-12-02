/**
 * Conformance: texture sampling and mipmapping (SPEC REN-030..REN-035).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildMipChain, createTexture, sampleBilinear, sampleNearest, sampleTrilinear, selectLod, textureFromFn } from '../../src/render/texture.js';

// 2x2: red, green / blue, white.
const QUAD = createTexture(2, 2, Uint8ClampedArray.from([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]));
const RED = [255, 0, 0, 255];
const GREEN = [0, 255, 0, 255];
const BLUE = [0, 0, 255, 255];

describe('REN nearest sampling', () => {
  it('REN-030a texel centres return exact texels', () => {
    assert.deepEqual(sampleNearest(QUAD, 0.25, 0.25, 'clamp'), RED);
    assert.deepEqual(sampleNearest(QUAD, 0.75, 0.25, 'clamp'), GREEN);
    assert.deepEqual(sampleNearest(QUAD, 0.25, 0.75, 'clamp'), BLUE);
  });
  it('REN-030b repeat wraps', () => {
    assert.deepEqual(sampleNearest(QUAD, 1.25, 0.25, 'repeat'), RED);
    assert.deepEqual(sampleNearest(QUAD, -0.25, 0.25, 'repeat'), GREEN);
    assert.deepEqual(sampleNearest(QUAD, 0.25, -0.25, 'repeat'), BLUE);
  });
  it('REN-030c clamp clamps', () => {
    assert.deepEqual(sampleNearest(QUAD, 1.25, 0.25, 'clamp'), GREEN);
    assert.deepEqual(sampleNearest(QUAD, -0.25, 0.25, 'clamp'), RED);
  });
  it('REN-030d u = 1 with clamp is the last column', () => {
    assert.deepEqual(sampleNearest(QUAD, 1, 0, 'clamp'), GREEN);
  });
});

describe('REN bilinear sampling', () => {
  it('REN-031a centre of a 2x2 averages all four texels (rounded)', () => {
    assert.deepEqual(sampleBilinear(QUAD, 0.5, 0.5, 'clamp'), [128, 128, 128, 255]);
  });
  it('REN-031b texel centre is exact', () => assert.deepEqual(sampleBilinear(QUAD, 0.25, 0.25, 'clamp'), RED));
  it('REN-031c halfway between two texels', () => assert.deepEqual(sampleBilinear(QUAD, 0.5, 0.25, 'clamp'), [128, 128, 0, 255]));
  it('REN-031d clamp at the corner returns the corner texel', () => assert.deepEqual(sampleBilinear(QUAD, 0, 0, 'clamp'), RED));
  it('REN-031e repeat blends across the wrap edge', () => assert.deepEqual(sampleBilinear(QUAD, 0, 0.25, 'repeat'), [128, 128, 0, 255]));
  it('REN-031f quarter weights', () => {
    const t = createTexture(2, 1, Uint8ClampedArray.from([0, 0, 0, 255, 200, 100, 40, 255]));
    assert.deepEqual(sampleBilinear(t, 0.375, 0.5, 'clamp'), [50, 25, 10, 255]);
  });
  it('REN-031g bilinear of a solid texture is that colour everywhere', () => {
    const t = textureFromFn(4, 4, () => [10, 20, 30, 255]);
    for (const [u, v] of [[0, 0], [0.13, 0.77], [0.999, 0.5], [-3.2, 7.1]] as const) {
      assert.deepEqual(sampleBilinear(t, u, v, 'repeat'), [10, 20, 30, 255]);
    }
  });
});

describe('REN mipmaps', () => {
  it('REN-033a chain sizes for 8x8 are 8,4,2,1', () => {
    assert.deepEqual(buildMipChain(textureFromFn(8, 8, () => [0, 0, 0, 255])).map((t) => t.width), [8, 4, 2, 1]);
  });
  it('REN-033b non-square 4x1 goes 4x1, 2x1, 1x1', () => {
    assert.deepEqual(buildMipChain(textureFromFn(4, 1, () => [0, 0, 0, 255])).map((t) => [t.width, t.height]), [[4, 1], [2, 1], [1, 1]]);
  });
  it('REN-033c each level is the rounded 2x2 box average', () => {
    const chain = buildMipChain(QUAD);
    assert.deepEqual(Array.from(chain[1]!.data), [128, 128, 128, 255]);
  });
  it('REN-033d level 0 is a copy of the input', () => {
    assert.deepEqual(Array.from(buildMipChain(QUAD)[0]!.data), Array.from(QUAD.data));
  });
  it('REN-034a lod 0 when one texel maps to one pixel', () => assert.equal(selectLod(1 / 64, 0, 0, 1 / 64, 64, 64, 7), 0));
  it('REN-034b lod 2 when 4 texels map to one pixel', () => assert.ok(Math.abs(selectLod(4 / 64, 0, 0, 4 / 64, 64, 64, 7) - 2) < 1e-9));
  it('REN-034c lod uses the larger derivative and clamps to the chain', () => {
    assert.ok(Math.abs(selectLod(1 / 64, 0, 0, 8 / 64, 64, 64, 7) - 3) < 1e-9);
    assert.equal(selectLod(1000, 0, 0, 0, 64, 64, 7), 6);
    assert.equal(selectLod(1e-6, 0, 0, 1e-6, 64, 64, 7), 0);
  });
  it('REN-035a trilinear at lod 0 equals bilinear on level 0', () => {
    const chain = buildMipChain(QUAD);
    assert.deepEqual(sampleTrilinear(chain, 0.4, 0.3, 0, 'clamp'), sampleBilinear(QUAD, 0.4, 0.3, 'clamp'));
  });
  it('REN-035b trilinear at lod 0.5 blends levels before rounding', () => {
    const chain = buildMipChain(QUAD);
    // level0 at the texel centre = red; level1 = stored 128s -> r = (255 + 128) / 2 = 191.5 -> 192.
    assert.deepEqual(sampleTrilinear(chain, 0.25, 0.25, 0.5, 'clamp'), [192, 64, 64, 255]);
  });
});
