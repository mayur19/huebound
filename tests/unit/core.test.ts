import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createFrame, firstDifference, frameHash, framePixel, DEPTH_MAX } from '../../src/core/frame.js';
import { blendChannel, refRender, snapVertex, type ScreenTriangle } from '../../src/core/ref-raster.js';
import { sha256Hex, sha256Text } from '../../src/core/sha256.js';
import { ciede2000 } from '../../src/color/ciede2000.js';
import { srgb8ToLab } from '../../src/color/lab.js';
import { DE_0_128, DE_255_128, DE_64_192 } from '../reference/camo-cases.js';
import { REFERENCE_CASES } from '../reference/cases.js';
import { loadExpected, renderWithReference } from '../reference/render.js';

const R = [255, 0, 0, 255] as const;
const G = [0, 255, 0, 255] as const;
const BLUE = [0, 0, 255, 255] as const;

function t(xy: readonly [number, number][], rgba: readonly [number, number, number, number], z = 0.5, blend: 'opaque' | 'over' = 'opaque'): ScreenTriangle {
  const [a, b, c] = xy as [[number, number], [number, number], [number, number]];
  return { v: [{ x: a[0], y: a[1], z }, { x: b[0], y: b[1], z }, { x: c[0], y: c[1], z }], rgba, blend };
}

/** One character per pixel: the first letter of the colour name, '.' for the clear colour. */
function ascii(f: ReturnType<typeof createFrame>): string[] {
  const rows: string[] = [];
  for (let y = 0; y < f.height; y++) {
    let s = '';
    for (let x = 0; x < f.width; x++) {
      const [r, g, b] = framePixel(f, x, y);
      s += r === 255 && g === 0 ? 'R' : g === 255 && r === 0 ? 'G' : b === 255 && r === 0 && g === 0 ? 'B' : r === 0 && g === 0 && b === 0 ? '.' : '?';
    }
    rows.push(s);
  }
  return rows;
}

describe('sha256', () => {
  it('matches the standard test vectors', () => {
    assert.equal(sha256Text(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    assert.equal(sha256Text('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    assert.equal(sha256Text('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'), '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
  });
  it('handles a million bytes', () => {
    const a = new Uint8Array(1_000_000).fill(0x61);
    assert.equal(sha256Hex(a), 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0');
  });
});

describe('reference rasteriser (hand-worked, SPEC FX)', () => {
  it('FX-001/FX-002 snaps to 1/256 px and quantises depth', () => {
    assert.deepEqual(snapVertex({ x: 0.501, y: 1.25, z: 0.5 }), { X: 128, Y: 320, Z: 8388608 });
    assert.deepEqual(snapVertex({ x: 0.503, y: -2, z: 2 }), { X: 129, Y: -512, Z: DEPTH_MAX });
  });
  it('FX-004/FX-005 covers centres strictly inside, excludes the bottom-right hypotenuse', () => {
    const f = createFrame(4, 4, [0, 0, 0, 255]);
    assert.equal(refRender(f, [t([[0, 0], [4, 0], [0, 4]], R)]), 6);
    assert.deepEqual(ascii(f), ['RRR.', 'RR..', 'R...', '....']);
  });
  it('FX-005 the complementary triangle takes the shared edge: no gaps, no overlap', () => {
    const f = createFrame(4, 4, [0, 0, 0, 255]);
    assert.equal(refRender(f, [t([[0, 0], [4, 0], [0, 4]], R), t([[4, 0], [4, 4], [0, 4]], G)]), 16);
    assert.deepEqual(ascii(f), ['RRRG', 'RRGG', 'RGGG', 'GGGG']);
  });
  it('FX-005 a left edge through pixel centres is included, a right edge is not', () => {
    const f = createFrame(4, 4, [0, 0, 0, 255]);
    refRender(f, [t([[0.5, 0], [2.5, 0], [0.5, 4]], R), t([[2.5, 0], [2.5, 4], [0.5, 4]], R)]);
    assert.deepEqual(ascii(f), ['RR..', 'RR..', 'RR..', 'RR..']);
  });
  it('FX-001 snapping decides coverage: 0.501 snaps onto the centre, 0.503 past it', () => {
    const a = createFrame(4, 4, [0, 0, 0, 255]);
    refRender(a, [t([[0.501, 0], [2.5, 0], [0.501, 4]], R), t([[2.5, 0], [2.5, 4], [0.501, 4]], R)]);
    assert.deepEqual(ascii(a), ['RR..', 'RR..', 'RR..', 'RR..']);
    const b = createFrame(4, 4, [0, 0, 0, 255]);
    refRender(b, [t([[0.503, 0], [2.5, 0], [0.503, 4]], R), t([[2.5, 0], [2.5, 4], [0.503, 4]], R)]);
    assert.deepEqual(ascii(b), ['.R..', '.R..', '.R..', '.R..']);
  });
  it('FX-007 nearer wins regardless of order; equal depth keeps the first', () => {
    const near = t([[0, 0], [4, 0], [0, 4]], G, 0.25);
    const far = t([[0, 0], [4, 0], [0, 4]], R, 0.5);
    for (const order of [[near, far], [far, near]]) {
      const f = createFrame(4, 4, [0, 0, 0, 255]);
      refRender(f, order);
      assert.deepEqual(framePixel(f, 0, 0), [0, 255, 0, 255]);
    }
    const f = createFrame(4, 4, [0, 0, 0, 255]);
    refRender(f, [t([[0, 0], [4, 0], [0, 4]], R), t([[0, 0], [4, 0], [0, 4]], G)]);
    assert.deepEqual(framePixel(f, 0, 0), [255, 0, 0, 255]);
    assert.equal(f.depth[0], 8388608);
  });
  it('FX-008 blends red at alpha 128 over blue to (128, 0, 127, 255) without writing depth', () => {
    assert.equal(blendChannel(255, 0, 128), 128);
    assert.equal(blendChannel(0, 255, 128), 127);
    assert.equal(blendChannel(255, 255, 128), 255);
    const f = createFrame(4, 4, BLUE);
    refRender(f, [t([[0, 0], [4, 0], [0, 4]], [255, 0, 0, 128], 0.5, 'over')]);
    assert.deepEqual(framePixel(f, 0, 0), [128, 0, 127, 255]);
    assert.equal(f.depth[0], DEPTH_MAX);
  });
  it('FX-003 rejects triangles outside the guard band', () => {
    const f = createFrame(4, 4, [0, 0, 0, 255]);
    assert.equal(refRender(f, [t([[0, 0], [9000, 0], [0, 4]], R)]), 0);
  });
});

describe('frames', () => {
  it('DET-002 a single differing byte is found and located', () => {
    const a = createFrame(8, 8);
    const b = createFrame(8, 8);
    assert.equal(firstDifference(a, b), null);
    assert.equal(frameHash(a), frameHash(b));
    b.color[(3 * 8 + 5) * 4 + 2] = 1;
    const d = firstDifference(a, b);
    assert.deepEqual(d && { x: d.x, y: d.y, n: d.differingPixels }, { x: 5, y: 3, n: 1 });
    assert.notEqual(frameHash(a), frameHash(b));
  });
  it('FREP-004 the hash covers the size', () => {
    assert.notEqual(frameHash(createFrame(4, 2)), frameHash(createFrame(2, 4)));
  });
});

describe('reference image suite', () => {
  it('RIMG-001 the reference renders match the pinned hashes', () => {
    const expected = loadExpected();
    assert.equal(Object.keys(expected).length, REFERENCE_CASES.length);
    for (const c of REFERENCE_CASES) assert.equal(frameHash(renderWithReference(c)), expected[c.id], c.id);
  });
  it('RIMG-002 jittered grids cover every pixel exactly once', () => {
    for (const c of REFERENCE_CASES.filter((x) => x.id.startsWith('RIMG-002-grid'))) {
      const f = createFrame(c.width, c.height, c.clear);
      const written = refRender(f, c.triangles.map((tr) => ({ ...tr, v: [{ ...tr.v[0], z: 0.5 }, { ...tr.v[1], z: 0.5 }, { ...tr.v[2], z: 0.5 }] as const })));
      assert.equal(written, c.width * c.height, c.id);
    }
  });
});

describe('camouflage reference constants (SPEC 5.5)', () => {
  // The sRGB->XYZ matrix leaves |a|, |b| below 2e-5 for greys, so the
  // implementation lands within 1e-5 of the exact neutral-axis values; the
  // camouflage terms built from them agree to well under CAMO_TOLERANCE.
  it('agree with the CIEDE2000 implementation', () => {
    const de = (a: number, b: number): number => ciede2000(srgb8ToLab([a, a, a]), srgb8ToLab([b, b, b]));
    assert.ok(Math.abs(de(255, 128) - DE_255_128) < 1e-5);
    assert.ok(Math.abs(de(0, 128) - DE_0_128) < 1e-5);
    assert.ok(Math.abs(de(64, 192) - DE_64_192) < 1e-5);
  });
});
